<?php

/**
 * TOPQ Multiplayer Signaling API
 * PostgreSQL/PDO-Version
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

$allowedOrigins = [
    'https://topq.1977.de',
    'http://localhost',
    'http://localhost:8080',
];

if (in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Credentials: true');
}

header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header(
    'Access-Control-Allow-Headers: Content-Type, X-Requested-With'
);

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function jsonOut(array $data, int $code = 200): never
{
    http_response_code($code);

    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    exit;
}

function makeId(string $prefix): string
{
    return $prefix
        . '-'
        . time()
        . '-'
        . bin2hex(random_bytes(4));
}

set_exception_handler(function (Throwable $exception): void {
    error_log(
        sprintf(
            '[TOPQ game-session] %s in %s:%d',
            $exception->getMessage(),
            $exception->getFile(),
            $exception->getLine()
        )
    );

    jsonOut([
        'ok' => false,
        'error' => 'Unerwarteter Serverfehler.',
    ], 500);
});

set_error_handler(
    function (
        int $severity,
        string $message,
        string $file,
        int $line
    ): never {
        throw new ErrorException(
            $message,
            0,
            $severity,
            $file,
            $line
        );
    }
);

$config = require __DIR__ . '/db-config.php';
$db = topq_db();

$now = time();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $action = (string)($_GET['action'] ?? '');
    $username = trim((string)($_GET['u'] ?? ''));
    $body = [];
} elseif ($method === 'POST') {
    $raw = (string)file_get_contents('php://input');
    $decoded = json_decode($raw, true);

    if (!is_array($decoded)) {
        jsonOut([
            'ok' => false,
            'error' => 'Ungueltiges JSON.',
        ], 400);
    }

    $body = $decoded;
    $action = (string)($body['action'] ?? '');
    $username = trim((string)($body['u'] ?? ''));
} else {
    jsonOut([
        'ok' => false,
        'error' => 'Nur GET und POST werden unterstuetzt.',
    ], 405);
}

if ($username === '' || mb_strlen($username) > 100) {
    jsonOut([
        'ok' => false,
        'error' => 'Username fehlt oder ist zu lang.',
    ], 400);
}

/*
 * Existierende Schreibweise des Benutzernamens übernehmen,
 * falls der User bereits online ist.
 */
$stmt = $db->prepare(
    "SELECT username
     FROM game_online_users
     WHERE LOWER(username) = LOWER(:username)
     LIMIT 1"
);

$stmt->execute([
    ':username' => $username,
]);

$existingUsername = $stmt->fetchColumn();

if ($existingUsername !== false) {
    $username = (string)$existingUsername;
}

/*
 * Präsenz aktualisieren.
 *
 * Das PostgreSQL-Schema besitzt username als Primärschlüssel.
 * Vorher haben wir vorhandene Namen case-insensitiv gesucht,
 * damit Itschi/itschi nicht parallel entstehen.
 */
$stmt = $db->prepare(
    "INSERT INTO game_online_users
        (
            username,
            last_seen
        )
     VALUES
        (
            :username,
            :last_seen
        )
     ON CONFLICT (username)
     DO UPDATE SET
        last_seen = EXCLUDED.last_seen"
);

$stmt->execute([
    ':username' => $username,
    ':last_seen' => $now,
]);

/*
 * Nutzer entfernen, die länger als 12 Sekunden
 * keinen Heartbeat gesendet haben.
 */
$cutoff = $now - 30;

$stmt = $db->prepare(
    "SELECT username, lobby_id
     FROM game_online_users
     WHERE last_seen < :cutoff"
);

$stmt->execute([
    ':cutoff' => $cutoff,
]);

$staleRows = $stmt->fetchAll();

foreach ($staleRows as $stale) {
    $staleUsername = (string)$stale['username'];
    $staleLobbyId = $stale['lobby_id'];

    $stmt = $db->prepare(
        "DELETE FROM game_challenges
         WHERE LOWER(from_user) = LOWER(:username1)
            OR LOWER(to_user) = LOWER(:username2)"
    );

    $stmt->execute([
        ':username1' => $staleUsername,
        ':username2' => $staleUsername,
    ]);

    if ($staleLobbyId) {
        $stmt = $db->prepare(
            "DELETE FROM game_lobbies
             WHERE id = :id"
        );

        $stmt->execute([
            ':id' => $staleLobbyId,
        ]);

        $stmt = $db->prepare(
            "UPDATE game_online_users
             SET lobby_id = NULL
             WHERE lobby_id = :lobby_id"
        );

        $stmt->execute([
            ':lobby_id' => $staleLobbyId,
        ]);
    }

    $stmt = $db->prepare(
        "DELETE FROM game_online_users
         WHERE LOWER(username) = LOWER(:username)"
    );

    $stmt->execute([
        ':username' => $staleUsername,
    ]);
}

function getUserLobby(PDO $db, string $username): array|false
{
    $stmt = $db->prepare(
        "SELECT l.*
         FROM game_lobbies l
         JOIN game_online_users u
           ON LOWER(u.username) = LOWER(:username)
          AND u.lobby_id = l.id
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $username,
    ]);

    return $stmt->fetch();
}

function buildPresence(PDO $db): array
{
    $stmt = $db->query(
        "SELECT
            username,
            CASE
                WHEN lobby_id IS NOT NULL
                    THEN 'in-match'
                ELSE 'online'
            END AS status
         FROM game_online_users
         ORDER BY LOWER(username), username"
    );

    return $stmt->fetchAll();
}

function dissolveLobby(PDO $db, string $lobbyId): void
{
    try {
        $db->beginTransaction();

        $stmt = $db->prepare(
            "DELETE FROM game_lobbies
             WHERE id = :id"
        );

        $stmt->execute([
            ':id' => $lobbyId,
        ]);

        $stmt = $db->prepare(
            "UPDATE game_online_users
             SET lobby_id = NULL
             WHERE lobby_id = :lobby_id"
        );

        $stmt->execute([
            ':lobby_id' => $lobbyId,
        ]);

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }
}

function buildState(PDO $db, string $username): array
{
    $users = buildPresence($db);
    $lobby = getUserLobby($db, $username);

    $lobbyData = null;

    if ($lobby) {
        $gameState = null;

        if (!empty($lobby['game_state'])) {
            $decoded = json_decode(
                (string)$lobby['game_state'],
                true
            );

            if (is_array($decoded)) {
                $gameState = $decoded;
            }
        }

        $lobbyData = [
            'id' => $lobby['id'],
            'host' => $lobby['host'],
            'guest' => $lobby['guest'],
            'hostDeckId' => $lobby['host_deck_id'],
            'guestDeckId' => $lobby['guest_deck_id'],
            'selectedDeckId' => $lobby['selected_deck_id'],
            'ready' => [
                'host' => (bool)$lobby['host_ready'],
                'guest' => (bool)$lobby['guest_ready'],
            ],
            'gameState' => $gameState,
            'syncToken' => $lobby['sync_token'] ?? null,
            'pendingMove' => $lobby['pending_move'] ?? null,
        ];
    }

    $lobbyStarted =
        ($lobby && $lobby['started'])
            ? $lobby['selected_deck_id']
            : null;

    /*
     * Eingehende Herausforderung
     */
    $stmt = $db->prepare(
        "SELECT from_user
         FROM game_challenges
         WHERE LOWER(to_user) = LOWER(:username)
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $username,
    ]);

    $incomingChallenge = $stmt->fetchColumn();

    if ($incomingChallenge === false) {
        $incomingChallenge = null;
    }

    /*
     * Ausgehende Herausforderung
     */
    $stmt = $db->prepare(
        "SELECT to_user
         FROM game_challenges
         WHERE LOWER(from_user) = LOWER(:username)
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $username,
    ]);

    $outgoingChallenge = $stmt->fetchColumn();

    if ($outgoingChallenge === false) {
        $outgoingChallenge = null;
    }

    return [
        'ok' => true,
        'users' => $users,
        'lobby' => $lobbyData,
        'lobbyStarted' => $lobbyStarted,
        'incomingChallenge' => $incomingChallenge,
        'outgoingChallenge' => $outgoingChallenge,
    ];
}

switch ($action) {
    case 'heartbeat':
        jsonOut(
            buildState($db, $username)
        );

    case 'challenge-send':
        $target = trim(
            (string)($body['target'] ?? '')
        );

        if (
            $target === ''
            || mb_strlen($target) > 100
            || mb_strtolower($target, 'UTF-8')
                === mb_strtolower($username, 'UTF-8')
        ) {
            jsonOut([
                'ok' => false,
                'error' => 'Ungueltiges Ziel.',
            ], 400);
        }

        /*
         * Tatsächliche Schreibweise des Zielnamens
         * aus der Präsenzliste übernehmen.
         */
        $stmt = $db->prepare(
            "SELECT username, lobby_id
             FROM game_online_users
             WHERE LOWER(username) = LOWER(:target)
             LIMIT 1"
        );

        $stmt->execute([
            ':target' => $target,
        ]);

        $targetRow = $stmt->fetch();

        if (!$targetRow) {
            jsonOut([
                'ok' => false,
                'error' => "{$target} ist nicht online.",
            ], 404);
        }

        $target = (string)$targetRow['username'];

        if ($targetRow['lobby_id']) {
            jsonOut([
                'ok' => false,
                'error' => "{$target} ist bereits in einem Match.",
            ], 409);
        }

        $stmt = $db->prepare(
            "SELECT lobby_id
             FROM game_online_users
             WHERE LOWER(username) = LOWER(:username)
             LIMIT 1"
        );

        $stmt->execute([
            ':username' => $username,
        ]);

        $myLobby = $stmt->fetchColumn();

        if ($myLobby) {
            jsonOut([
                'ok' => false,
                'error' => 'Du bist bereits in einem Match.',
            ], 409);
        }

        try {
            $db->beginTransaction();

            $stmt = $db->prepare(
                "DELETE FROM game_challenges
                 WHERE LOWER(from_user) = LOWER(:username)"
            );

            $stmt->execute([
                ':username' => $username,
            ]);

            $stmt = $db->prepare(
                "INSERT INTO game_challenges
                    (
                        from_user,
                        to_user,
                        created_at
                    )
                 VALUES
                    (
                        :from_user,
                        :to_user,
                        :created_at
                    )"
            );

            $stmt->execute([
                ':from_user' => $username,
                ':to_user' => $target,
                ':created_at' => $now,
            ]);

            $db->commit();
        } catch (Throwable $exception) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }

            throw $exception;
        }

        jsonOut(
            buildState($db, $username)
        );

    case 'challenge-respond':
        $challenger = trim(
            (string)($body['from'] ?? '')
        );

        $accepted = !empty($body['accepted']);

        if ($challenger === '') {
            jsonOut([
                'ok' => false,
                'error' => 'Herausforderer fehlt.',
            ], 400);
        }

        $stmt = $db->prepare(
            "SELECT from_user
             FROM game_challenges
             WHERE LOWER(from_user) = LOWER(:challenger)
               AND LOWER(to_user) = LOWER(:username)
             LIMIT 1"
        );

        $stmt->execute([
            ':challenger' => $challenger,
            ':username' => $username,
        ]);

        $actualChallenger = $stmt->fetchColumn();

        if ($actualChallenger === false) {
            jsonOut([
                'ok' => false,
                'error' => 'Herausforderung nicht mehr gueltig.',
            ], 409);
        }

        $challenger = (string)$actualChallenger;

        try {
            $db->beginTransaction();

            $stmt = $db->prepare(
                "DELETE FROM game_challenges
                 WHERE LOWER(from_user) = LOWER(:challenger)"
            );

            $stmt->execute([
                ':challenger' => $challenger,
            ]);

            if (!$accepted) {
                $db->commit();

                jsonOut(
                    buildState($db, $username)
                );
            }

            $stmt = $db->prepare(
                "SELECT username, lobby_id
                 FROM game_online_users
                 WHERE LOWER(username) = LOWER(:username)
                 LIMIT 1"
            );

            $stmt->execute([
                ':username' => $challenger,
            ]);

            $challengerRow = $stmt->fetch();

            $stmt->execute([
                ':username' => $username,
            ]);

            $myRow = $stmt->fetch();

            if (
                !$challengerRow
                || !$myRow
                || $challengerRow['lobby_id']
                || $myRow['lobby_id']
            ) {
                $db->rollBack();

                jsonOut([
                    'ok' => false,
                    'error' => 'Match kann nicht erstellt werden.',
                ], 409);
            }

            /*
             * Originalschreibweisen übernehmen.
             */
            $challenger =
                (string)$challengerRow['username'];

            $username =
                (string)$myRow['username'];

            $lobbyId = makeId('lobby');

            $stmt = $db->prepare(
                "INSERT INTO game_lobbies
                    (
                        id,
                        host,
                        guest,
                        created_at
                    )
                 VALUES
                    (
                        :id,
                        :host,
                        :guest,
                        :created_at
                    )"
            );

            $stmt->execute([
                ':id' => $lobbyId,
                ':host' => $challenger,
                ':guest' => $username,
                ':created_at' => $now,
            ]);

            $stmt = $db->prepare(
                "UPDATE game_online_users
                 SET lobby_id = :lobby_id
                 WHERE LOWER(username) = LOWER(:host)
                    OR LOWER(username) = LOWER(:guest)"
            );

            $stmt->execute([
                ':lobby_id' => $lobbyId,
                ':host' => $challenger,
                ':guest' => $username,
            ]);

            $db->commit();
        } catch (Throwable $exception) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }

            throw $exception;
        }

        jsonOut(
            buildState($db, $username)
        );

    case 'challenge-cancel':
        $stmt = $db->prepare(
            "DELETE FROM game_challenges
             WHERE LOWER(from_user) = LOWER(:username)"
        );

        $stmt->execute([
            ':username' => $username,
        ]);

        jsonOut(
            buildState($db, $username)
        );

    case 'lobby-ready':
        $ready = empty($body['ready']) ? 0 : 1;

        $lobby = getUserLobby(
            $db,
            $username
        );

        if (!$lobby) {
            jsonOut([
                'ok' => false,
                'error' => 'Nicht in einer Lobby.',
            ], 409);
        }

        if (
            mb_strtolower(
                (string)$lobby['host'],
                'UTF-8'
            )
            === mb_strtolower(
                $username,
                'UTF-8'
            )
        ) {
            $stmt = $db->prepare(
                "UPDATE game_lobbies
                 SET host_ready = :ready
                 WHERE id = :id"
            );
        } else {
            $stmt = $db->prepare(
                "UPDATE game_lobbies
                 SET guest_ready = :ready
                 WHERE id = :id"
            );
        }

        $stmt->execute([
            ':ready' => $ready,
            ':id' => $lobby['id'],
        ]);

        jsonOut(
            buildState($db, $username)
        );

    case 'lobby-select-deck':
        $deckId = trim(
            (string)($body['deckId'] ?? '')
        );

        if ($deckId === '' || mb_strlen($deckId) > 200) {
            jsonOut([
                'ok' => false,
                'error' => 'Ungueltige Deck-ID.',
            ], 400);
        }

        $lobby = getUserLobby(
            $db,
            $username
        );

        if (!$lobby) {
            jsonOut([
                'ok' => false,
                'error' => 'Nicht in einer Lobby.',
            ], 409);
        }

        if (
            mb_strtolower(
                (string)$lobby['host'],
                'UTF-8'
            )
            === mb_strtolower(
                $username,
                'UTF-8'
            )
        ) {
            $stmt = $db->prepare(
                "UPDATE game_lobbies
                 SET host_deck_id = :deck_id,
                     selected_deck_id = NULL,
                     host_ready = 0,
                     guest_ready = 0,
                     started = 0,
                     game_state = NULL,
                     sync_token = NULL,
                     pending_move = NULL,
                     last_sync_ms = 0
                 WHERE id = :id"
            );
        } else {
            $stmt = $db->prepare(
                "UPDATE game_lobbies
                 SET guest_deck_id = :deck_id,
                     selected_deck_id = NULL,
                     host_ready = 0,
                     guest_ready = 0,
                     started = 0,
                     game_state = NULL,
                     sync_token = NULL,
                     pending_move = NULL,
                     last_sync_ms = 0
                 WHERE id = :id"
            );
        }

        $stmt->execute([
            ':deck_id' => $deckId,
            ':id' => $lobby['id'],
        ]);

        jsonOut(
            buildState($db, $username)
        );

    case 'lobby-leave':
        $lobby = getUserLobby(
            $db,
            $username
        );

        if ($lobby) {
            dissolveLobby(
                $db,
                (string)$lobby['id']
            );
        }

        jsonOut(
            buildState($db, $username)
        );

    case 'lobby-start':
        $lobby = getUserLobby(
            $db,
            $username
        );

        if (!$lobby) {
            jsonOut([
                'ok' => false,
                'error' => 'Nicht in einer Lobby.',
            ], 409);
        }

        $hostDeckId = trim(
            (string)($lobby['host_deck_id'] ?? '')
        );

        $guestDeckId = trim(
            (string)($lobby['guest_deck_id'] ?? '')
        );

        if (
            !$lobby['host_ready']
            || !$lobby['guest_ready']
            || $hostDeckId === ''
            || $guestDeckId === ''
        ) {
            jsonOut([
                'ok' => false,
                'error' => 'Match nicht startbereit.',
            ], 409);
        }

        $finalDeckId =
            $hostDeckId === $guestDeckId
                ? $hostDeckId
                : (
                    random_int(0, 1) === 0
                        ? $hostDeckId
                        : $guestDeckId
                );

        $stmt = $db->prepare(
            "UPDATE game_lobbies
             SET selected_deck_id = :deck_id,
                 started = 1,
                 game_state = NULL,
                 sync_token = NULL,
                 pending_move = NULL,
                 last_sync_ms = 0
             WHERE id = :id"
        );

        $stmt->execute([
            ':deck_id' => $finalDeckId,
            ':id' => $lobby['id'],
        ]);

        jsonOut(
            buildState($db, $username)
        );

    case 'game-sync':
        $snapshot = $body['snapshot'] ?? null;

        $syncToken = isset($body['syncToken'])
            ? trim((string)$body['syncToken'])
            : '';

        if (
            !is_array($snapshot)
            || $syncToken === ''
            || mb_strlen($syncToken) > 100
        ) {
            jsonOut([
                'ok' => false,
                'error' => 'Snapshot oder SyncToken fehlt.',
            ], 400);
        }

        $lobby = getUserLobby(
            $db,
            $username
        );

        if (
            !$lobby
            || mb_strtolower(
                (string)$lobby['host'],
                'UTF-8'
            )
            !== mb_strtolower(
                $username,
                'UTF-8'
            )
        ) {
            jsonOut([
                'ok' => false,
                'error' =>
                    'Nur Host darf Spielstand synchronisieren.',
            ], 403);
        }

        $nowMs = (int)round(
            microtime(true) * 1000
        );

        $lastSyncMs = (int)(
            $lobby['last_sync_ms'] ?? 0
        );

        if (
            $lastSyncMs > 0
            && ($nowMs - $lastSyncMs) < 350
        ) {
            jsonOut(
                buildState($db, $username)
            );
        }

        $gameStateJson = json_encode(
            $snapshot,
            JSON_UNESCAPED_UNICODE
            | JSON_UNESCAPED_SLASHES
        );

        if ($gameStateJson === false) {
            jsonOut([
                'ok' => false,
                'error' =>
                    'Spielstand konnte nicht serialisiert werden.',
            ], 400);
        }

        $stmt = $db->prepare(
            "UPDATE game_lobbies
             SET game_state = :game_state,
                 sync_token = :sync_token,
                 pending_move = NULL,
                 last_sync_ms = :last_sync_ms
             WHERE id = :id"
        );

        $stmt->execute([
            ':game_state' => $gameStateJson,
            ':sync_token' => $syncToken,
            ':last_sync_ms' => $nowMs,
            ':id' => $lobby['id'],
        ]);

        jsonOut(
            buildState($db, $username)
        );

    case 'game-move':
        $categoryKey = trim(
            (string)($body['categoryKey'] ?? '')
        );

        if ($categoryKey === '') {
            jsonOut([
                'ok' => false,
                'error' => 'categoryKey fehlt.',
            ], 400);
        }

        $categoryKey = substr(
            preg_replace(
                '/[^a-zA-Z0-9_\-]/',
                '',
                $categoryKey
            ),
            0,
            100
        );

        if ($categoryKey === '') {
            jsonOut([
                'ok' => false,
                'error' => 'categoryKey ist ungueltig.',
            ], 400);
        }

        $lobby = getUserLobby(
            $db,
            $username
        );

        if (
            !$lobby
            || mb_strtolower(
                (string)$lobby['guest'],
                'UTF-8'
            )
            !== mb_strtolower(
                $username,
                'UTF-8'
            )
        ) {
            jsonOut([
                'ok' => false,
                'error' =>
                    'Nur Gast darf einen Zug senden.',
            ], 403);
        }

        $stmt = $db->prepare(
            "UPDATE game_lobbies
             SET pending_move = :pending_move
             WHERE id = :id"
        );

        $stmt->execute([
            ':pending_move' => $categoryKey,
            ':id' => $lobby['id'],
        ]);

        jsonOut(
            buildState($db, $username)
        );

    case 'disconnect':
        $lobby = getUserLobby(
            $db,
            $username
        );

        if ($lobby) {
            dissolveLobby(
                $db,
                (string)$lobby['id']
            );
        }

        $stmt = $db->prepare(
            "DELETE FROM game_challenges
             WHERE LOWER(from_user) = LOWER(:username1)
                OR LOWER(to_user) = LOWER(:username2)"
        );

        $stmt->execute([
            ':username1' => $username,
            ':username2' => $username,
        ]);

        $stmt = $db->prepare(
            "DELETE FROM game_online_users
             WHERE LOWER(username) = LOWER(:username)"
        );

        $stmt->execute([
            ':username' => $username,
        ]);

        jsonOut([
            'ok' => true,
        ]);

    default:
        jsonOut([
            'ok' => false,
            'error' => 'Unbekannte Aktion.',
        ], 400);
}
