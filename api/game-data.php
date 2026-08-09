<?php

header('Content-Type: application/json; charset=utf-8');

function json_response(int $statusCode, array $payload): never
{
    http_response_code($statusCode);

    echo json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    exit;
}

set_exception_handler(function (Throwable $exception): void {
    error_log(
        sprintf(
            '[TOPQ game-data] %s in %s:%d',
            $exception->getMessage(),
            $exception->getFile(),
            $exception->getLine()
        )
    );

    json_response(500, [
        'error' => 'Unerwarteter Serverfehler.',
    ]);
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

require_once __DIR__ . '/admin-auth.php';

function normalize_saves_payload($saves): array
{
    $normalized = [];

    if (!is_array($saves)) {
        return $normalized;
    }

    foreach ($saves as $index => $save) {
        if (!is_array($save)) {
            continue;
        }

        $id = trim((string)($save['id'] ?? ''));

        if ($id === '') {
            $id = 'save-' . $index . '-' . time();
        }

        $slot = trim(
            (string)($save['slot'] ?? 'slot-' . ($index + 1))
        );

        $name = trim(
            (string)($save['name'] ?? 'Spielstand ' . ($index + 1))
        );

        $savedAt = trim(
            (string)($save['savedAt'] ?? date('c'))
        );

        $save['id'] = $id;
        $save['slot'] = $slot;
        $save['name'] = $name;
        $save['savedAt'] = $savedAt;

        $save['metadata'] = [
            'deckId' => (string)($save['deckId'] ?? ''),
            'deckTitle' => (string)($save['deckTitle'] ?? ''),
            'round' => (int)($save['round'] ?? 0),
            'gameMode' => (string)($save['gameMode'] ?? 'cpu'),
            'playerCount' => (int)($save['playerCount'] ?? 0),
            'cpuCount' => (int)($save['cpuCount'] ?? 0),
        ];

        $normalized[] = $save;
    }

    return $normalized;
}

$config = require __DIR__ . '/db-config.php';

$savesTable = (string)(
    $config['saves_table'] ?? 'saved_games'
);

$logsTable = (string)(
    $config['logs_table'] ?? 'game_logs'
);

$deckStatsTable = (string)(
    $config['deck_stats_table'] ?? 'deck_stats'
);

$deckFeedbackEventsTable = (string)(
    $config['deck_feedback_events_table']
        ?? 'deck_feedback_events'
);

$deckFeedbackVotesTable = (string)(
    $config['deck_feedback_votes_table']
        ?? 'deck_feedback_votes'
);

foreach (
    [
        $savesTable,
        $logsTable,
        $deckStatsTable,
        $deckFeedbackEventsTable,
        $deckFeedbackVotesTable,
    ] as $tableName
) {
    if (!preg_match('/^[A-Za-z0-9_]+$/', $tableName)) {
        json_response(500, [
            'error' => 'Tabellenname ist ungueltig.',
        ]);
    }
}

$db = topq_db();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

/*
 * GET
 */
if ($method === 'GET') {
    $type = strtolower(
        trim((string)($_GET['type'] ?? 'saves'))
    );

    /*
     * Deck-Statistiken
     */
    if ($type === 'deck-stats') {
        $window = strtolower(
            trim((string)($_GET['window'] ?? 'all'))
        );

        $limit = (int)($_GET['limit'] ?? 500);
        $limit = max(1, min($limit, 5000));

        if ($window === 'today') {
            $sql =
                "SELECT
                    deck_id,
                    COALESCE(SUM(started_delta), 0) AS started_count,
                    COALESCE(SUM(completed_delta), 0) AS completed_count,
                    COALESCE(SUM(abandoned_delta), 0) AS abandoned_count,
                    COALESCE(SUM(up_delta), 0) AS up_votes,
                    COALESCE(SUM(down_delta), 0) AS down_votes
                 FROM {$deckFeedbackEventsTable}
                 WHERE created_at >= CURRENT_DATE
                 GROUP BY deck_id
                 ORDER BY MAX(created_at) DESC
                 LIMIT {$limit}";
        } elseif ($window === 'week') {
            $sql =
                "SELECT
                    deck_id,
                    COALESCE(SUM(started_delta), 0) AS started_count,
                    COALESCE(SUM(completed_delta), 0) AS completed_count,
                    COALESCE(SUM(abandoned_delta), 0) AS abandoned_count,
                    COALESCE(SUM(up_delta), 0) AS up_votes,
                    COALESCE(SUM(down_delta), 0) AS down_votes
                 FROM {$deckFeedbackEventsTable}
                 WHERE created_at >=
                       CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY deck_id
                 ORDER BY MAX(created_at) DESC
                 LIMIT {$limit}";
        } else {
            $sql =
                "SELECT
                    deck_id,
                    started_count,
                    completed_count,
                    abandoned_count,
                    up_votes,
                    down_votes
                 FROM {$deckStatsTable}
                 ORDER BY updated_at DESC
                 LIMIT {$limit}";
        }

        $stmt = $db->query($sql);

        $deckStats = [];

        while ($row = $stmt->fetch()) {
            $started = (int)$row['started_count'];
            $completed = (int)$row['completed_count'];
            $abandoned = (int)$row['abandoned_count'];
            $up = (int)$row['up_votes'];
            $down = (int)$row['down_votes'];

            $deckStats[] = [
                'deckId' => (string)$row['deck_id'],
                'started' => $started,
                'completed' => $completed,
                'abandoned' => $abandoned,
                'open' => max(
                    0,
                    $started - $completed - $abandoned
                ),
                'up' => $up,
                'down' => $down,
            ];
        }

        json_response(200, [
            'deckStats' => $deckStats,
        ]);
    }

    /*
     * Admin-Insights
     */
    if ($type === 'deck-insights') {
        $adminToken = trim(
            (string)($_GET['adminToken'] ?? '')
        );

        admin_auth_require_pdo(
            $db,
            ['adminToken' => $adminToken]
        );

        $limit = (int)($_GET['limit'] ?? 30);
        $limit = max(1, min($limit, 100));

        $stmt = $db->query(
            "SELECT
                deck_id,
                started_count,
                completed_count,
                abandoned_count,
                up_votes,
                down_votes
             FROM {$deckStatsTable}
             ORDER BY started_count DESC,
                      updated_at DESC
             LIMIT {$limit}"
        );

        $rows = [];

        while ($row = $stmt->fetch()) {
            $started = (int)$row['started_count'];
            $completed = (int)$row['completed_count'];
            $abandoned = (int)$row['abandoned_count'];
            $up = (int)$row['up_votes'];
            $down = (int)$row['down_votes'];

            $votes = $up + $down;

            $rows[] = [
                'deckId' => (string)$row['deck_id'],
                'started' => $started,
                'completed' => $completed,
                'abandoned' => $abandoned,
                'open' => max(
                    0,
                    $started - $completed - $abandoned
                ),
                'completionRate' =>
                    $started > 0
                        ? round(($completed / $started) * 100, 1)
                        : 0,
                'abortRate' =>
                    $started > 0
                        ? round(($abandoned / $started) * 100, 1)
                        : 0,
                'up' => $up,
                'down' => $down,
                'approval' =>
                    $votes > 0
                        ? round(($up / $votes) * 100, 1)
                        : 0,
                'votes' => $votes,
            ];
        }

        json_response(200, [
            'rows' => $rows,
        ]);
    }

    $user = trim(
        (string)($_GET['user'] ?? '')
    );

    if ($user === '') {
        json_response(400, [
            'error' => 'Parameter user fehlt.',
        ]);
    }
    $user = mb_strtolower($user, 'UTF-8');

    /*
     * Spielstaende laden
     */
    if ($type === 'saves') {
        $stmt = $db->prepare(
            "SELECT payload
             FROM {$savesTable}
             WHERE user_key = :user
             LIMIT 1"
        );

        $stmt->execute([
            ':user' => $user,
        ]);

        $row = $stmt->fetch();

        $saves = [];

        if ($row && isset($row['payload'])) {
            $decoded = json_decode(
                (string)$row['payload'],
                true
            );

            if (is_array($decoded)) {
                $saves = normalize_saves_payload($decoded);
            }
        }

        json_response(200, [
            'saves' => $saves,
        ]);
    }

    /*
     * Logs laden, nur Admin
     */
    if ($type === 'logs') {
        $adminToken = trim(
            (string)($_GET['adminToken'] ?? '')
        );

        admin_auth_require_pdo(
            $db,
            ['adminToken' => $adminToken]
        );

        $limit = (int)($_GET['limit'] ?? 40);
        $limit = max(1, min($limit, 200));

        $stmt = $db->prepare(
            "SELECT
                event_type,
                payload,
                created_at
             FROM {$logsTable}
             WHERE user_key = :user
             ORDER BY id DESC
             LIMIT {$limit}"
        );

        $stmt->execute([
            ':user' => $user,
        ]);

        $logs = [];

        while ($row = $stmt->fetch()) {
            $decodedPayload = json_decode(
                (string)$row['payload'],
                true
            );

            $logs[] = [
                'eventType' => $row['event_type'],
                'payload' =>
                    is_array($decodedPayload)
                        ? $decodedPayload
                        : null,
                'createdAt' => $row['created_at'],
            ];
        }

        json_response(200, [
            'logs' => $logs,
        ]);
    }

    json_response(400, [
        'error' => 'Unbekannter type-Parameter.',
    ]);
}

if ($method !== 'POST') {
    json_response(405, [
        'error' => 'Nur GET und POST werden unterstuetzt.',
    ]);
}

$raw = file_get_contents('php://input');

$input = json_decode(
    $raw !== false && $raw !== ''
        ? $raw
        : '{}',
    true
);

if (!is_array($input)) {
    json_response(400, [
        'error' => 'Ungueltiges JSON.',
    ]);
}

$action = strtolower(
    trim((string)($input['action'] ?? ''))
);

$user = trim(
    (string)($input['user'] ?? '')
);

if ($user === '') {
    json_response(400, [
        'error' => 'Feld user fehlt.',
    ]);
}
$user = mb_strtolower($user, 'UTF-8');

/*
 * Deck-Feedback
 */
if ($action === 'deck-feedback') {
    $deckId = trim(
        (string)($input['deckId'] ?? '')
    );

    if ($deckId === '') {
        json_response(400, [
            'error' => 'Feld deckId fehlt.',
        ]);
    }

    $deckId = mb_substr($deckId, 0, 191);

    $startedDelta = max(
        0,
        (int)($input['startedDelta'] ?? 0)
    );

    $completedDelta = max(
        0,
        (int)($input['completedDelta'] ?? 0)
    );

    $abandonedDelta = max(
        0,
        (int)($input['abandonedDelta'] ?? 0)
    );

    $source = mb_substr(
        trim((string)($input['source'] ?? 'game')),
        0,
        64
    );

    $matchId = mb_substr(
        trim((string)($input['matchId'] ?? '')),
        0,
        191
    );

    $voteRaw = (int)($input['vote'] ?? 0);

    $vote =
        $voteRaw > 0
            ? 1
            : ($voteRaw < 0 ? -1 : 0);

    $upDelta = $vote > 0 ? 1 : 0;
    $downDelta = $vote < 0 ? 1 : 0;

    if (
        $startedDelta === 0
        && $completedDelta === 0
        && $abandonedDelta === 0
        && $upDelta === 0
        && $downDelta === 0
    ) {
        json_response(200, [
            'ok' => true,
        ]);
    }

    $voteAccepted = true;

    try {
        $db->beginTransaction();

        /*
         * Bewertung
         */
        if ($vote !== 0) {
            if ($matchId === '') {
                $db->rollBack();

                json_response(400, [
                    'error' =>
                        'Feld matchId fehlt fuer eine Bewertung.',
                ]);
            }

            $dailyLimit = 20;

            $stmt = $db->prepare(
                "SELECT COUNT(*)
                 FROM {$deckFeedbackVotesTable}
                 WHERE user_key = :user
                   AND deck_id = :deck_id
                   AND created_at >= CURRENT_DATE"
            );

            $stmt->execute([
                ':user' => $user,
                ':deck_id' => $deckId,
            ]);

            $currentVotesToday =
                (int)$stmt->fetchColumn();

            if ($currentVotesToday >= $dailyLimit) {
                $db->rollBack();

                json_response(429, [
                    'error' =>
                        'Tageslimit fuer Deck-Bewertungen erreicht.',
                ]);
            }

            /*
             * Doppelte Bewertung derselben Partie ignorieren.
             *
             * Die UNIQUE-Constraint auf
             * (user_key, deck_id, match_id)
             * wird vom PostgreSQL-Schema garantiert.
             */
            $stmt = $db->prepare(
                "INSERT INTO {$deckFeedbackVotesTable}
                    (
                        user_key,
                        deck_id,
                        match_id,
                        vote
                    )
                 VALUES
                    (
                        :user,
                        :deck_id,
                        :match_id,
                        :vote
                    )
                 ON CONFLICT
                    (user_key, deck_id, match_id)
                 DO NOTHING"
            );

            $stmt->execute([
                ':user' => $user,
                ':deck_id' => $deckId,
                ':match_id' => $matchId,
                ':vote' => $vote,
            ]);

            $voteAccepted =
                $stmt->rowCount() === 1;
        }

        $finalUpDelta =
            $voteAccepted ? $upDelta : 0;

        $finalDownDelta =
            $voteAccepted ? $downDelta : 0;

        /*
         * Einzelereignis speichern.
         */
        $stmt = $db->prepare(
            "INSERT INTO {$deckFeedbackEventsTable}
                (
                    user_key,
                    deck_id,
                    source,
                    match_id,
                    started_delta,
                    completed_delta,
                    abandoned_delta,
                    up_delta,
                    down_delta
                )
             VALUES
                (
                    :user,
                    :deck_id,
                    :source,
                    :match_id,
                    :started_delta,
                    :completed_delta,
                    :abandoned_delta,
                    :up_delta,
                    :down_delta
                )"
        );

        $stmt->execute([
            ':user' => $user,
            ':deck_id' => $deckId,
            ':source' => $source,
            ':match_id' =>
                $matchId !== '' ? $matchId : null,
            ':started_delta' => $startedDelta,
            ':completed_delta' => $completedDelta,
            ':abandoned_delta' => $abandonedDelta,
            ':up_delta' => $finalUpDelta,
            ':down_delta' => $finalDownDelta,
        ]);

        /*
         * Aggregierte Deck-Statistik aktualisieren.
         */
        $stmt = $db->prepare(
            "INSERT INTO {$deckStatsTable}
                (
                    deck_id,
                    started_count,
                    completed_count,
                    abandoned_count,
                    up_votes,
                    down_votes,
                    updated_at
                )
             VALUES
                (
                    :deck_id,
                    :started,
                    :completed,
                    :abandoned,
                    :up,
                    :down,
                    CURRENT_TIMESTAMP
                )
             ON CONFLICT (deck_id)
             DO UPDATE SET
                started_count =
                    {$deckStatsTable}.started_count
                    + EXCLUDED.started_count,
                completed_count =
                    {$deckStatsTable}.completed_count
                    + EXCLUDED.completed_count,
                abandoned_count =
                    {$deckStatsTable}.abandoned_count
                    + EXCLUDED.abandoned_count,
                up_votes =
                    {$deckStatsTable}.up_votes
                    + EXCLUDED.up_votes,
                down_votes =
                    {$deckStatsTable}.down_votes
                    + EXCLUDED.down_votes,
                updated_at = CURRENT_TIMESTAMP"
        );

        $stmt->execute([
            ':deck_id' => $deckId,
            ':started' => $startedDelta,
            ':completed' => $completedDelta,
            ':abandoned' => $abandonedDelta,
            ':up' => $finalUpDelta,
            ':down' => $finalDownDelta,
        ]);

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }

    json_response(200, [
        'ok' => true,
        'voteAccepted' => $voteAccepted,
    ]);
}

/*
 * Spielstaende speichern
 */
if ($action === 'set-saves') {
    $saves = $input['saves'] ?? [];

    if (!is_array($saves)) {
        json_response(400, [
            'error' => 'Feld saves muss ein Array sein.',
        ]);
    }

    $saves = normalize_saves_payload($saves);

    $payload = json_encode(
        $saves,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    if ($payload === false) {
        json_response(400, [
            'error' => 'Saves konnten nicht serialisiert werden.',
        ]);
    }

    $stmt = $db->prepare(
        "INSERT INTO {$savesTable}
            (
                user_key,
                payload,
                updated_at
            )
         VALUES
            (
                :user,
                :payload,
                CURRENT_TIMESTAMP
            )
         ON CONFLICT (user_key)
         DO UPDATE SET
            payload = EXCLUDED.payload,
            updated_at = CURRENT_TIMESTAMP"
    );

    $stmt->execute([
        ':user' => $user,
        ':payload' => $payload,
    ]);

    json_response(200, [
        'ok' => true,
    ]);
}

/*
 * Log-Eintrag anhaengen
 */
if ($action === 'append-log') {
    $eventType = trim(
        (string)($input['eventType'] ?? 'event')
    );

    $eventType = mb_substr(
        $eventType !== '' ? $eventType : 'event',
        0,
        64
    );

    $payloadValue = $input['payload'] ?? null;

    $payload = json_encode(
        $payloadValue,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    if ($payload === false) {
        json_response(400, [
            'error' => 'Log konnte nicht serialisiert werden.',
        ]);
    }

    $stmt = $db->prepare(
        "INSERT INTO {$logsTable}
            (
                user_key,
                event_type,
                payload
            )
         VALUES
            (
                :user,
                :event_type,
                :payload
            )"
    );

    $stmt->execute([
        ':user' => $user,
        ':event_type' => $eventType,
        ':payload' => $payload,
    ]);

    json_response(200, [
        'ok' => true,
    ]);
}

json_response(400, [
    'error' => 'Unbekannte Aktion.',
]);
