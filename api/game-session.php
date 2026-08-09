<?php
/**
 * game-session.php – Long-polling signaling API (ersetzt Node.js WebSocket-Server)
 *
 * GET  ?action=heartbeat&u=USERNAME  – Präsenz aktualisieren, Zustand zurückgeben
 * POST JSON {"action":"…","u":"USERNAME",…}  – Aktion ausführen, Zustand zurückgeben
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
$allowedOrigins = ['https://topq.1977.de', 'http://localhost', 'http://localhost:8080'];
if (in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Requested-With');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function jsonOut($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function makeId($prefix) {
    return $prefix . '-' . time() . '-' . bin2hex(random_bytes(4));
}

// ── DB-Verbindung ──────────────────────────────────────────────────────────────
$config = require __DIR__ . '/db-config.php';
$dbHost = $config['host']     ?? '127.0.0.1';
$dbPort = (int)($config['port'] ?? 3306);
$dbSock = $config['socket']   ?? null;
$dbName = $config['database'] ?? '';
$dbUser = $config['username'] ?? '';
$dbPass = $config['password'] ?? '';

if (!$dbName || !$dbUser) {
    jsonOut(['ok' => false, 'error' => 'DB-Konfiguration fehlt'], 503);
}

$db = mysqli_init();
@$db->real_connect($dbHost, $dbUser, $dbPass, $dbName, $dbPort, $dbSock ?: null);
if ($db->connect_errno) {
    jsonOut(['ok' => false, 'error' => 'DB-Verbindung fehlgeschlagen: ' . $db->connect_error], 503);
}
$db->set_charset('utf8mb4');

// ── Tabellen anlegen ───────────────────────────────────────────────────────────
$db->query("CREATE TABLE IF NOT EXISTS game_online_users (
    username   VARCHAR(100) NOT NULL,
    last_seen  INT UNSIGNED NOT NULL,
    lobby_id   VARCHAR(100) DEFAULT NULL,
    PRIMARY KEY (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

$db->query("CREATE TABLE IF NOT EXISTS game_challenges (
    from_user  VARCHAR(100) NOT NULL,
    to_user    VARCHAR(100) NOT NULL,
    created_at INT UNSIGNED NOT NULL,
    PRIMARY KEY (from_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

$db->query("CREATE TABLE IF NOT EXISTS game_lobbies (
    id               VARCHAR(100) NOT NULL,
    host             VARCHAR(100) NOT NULL,
    guest            VARCHAR(100) NOT NULL,
    host_deck_id     VARCHAR(200)  DEFAULT NULL,
    guest_deck_id    VARCHAR(200)  DEFAULT NULL,
    selected_deck_id VARCHAR(200)  DEFAULT NULL,
    host_ready       TINYINT UNSIGNED NOT NULL DEFAULT 0,
    guest_ready      TINYINT UNSIGNED NOT NULL DEFAULT 0,
    started          TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at       INT UNSIGNED NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

$gameStateCol = $db->query("SHOW COLUMNS FROM game_lobbies LIKE 'game_state'");
if (!$gameStateCol || $gameStateCol->num_rows === 0) {
    @$db->query("ALTER TABLE game_lobbies ADD COLUMN game_state MEDIUMTEXT DEFAULT NULL");
}

$syncTokenCol = $db->query("SHOW COLUMNS FROM game_lobbies LIKE 'sync_token'");
if (!$syncTokenCol || $syncTokenCol->num_rows === 0) {
    @$db->query("ALTER TABLE game_lobbies ADD COLUMN sync_token VARCHAR(100) DEFAULT NULL");
}

$pendingMoveCol = $db->query("SHOW COLUMNS FROM game_lobbies LIKE 'pending_move'");
if (!$pendingMoveCol || $pendingMoveCol->num_rows === 0) {
    @$db->query("ALTER TABLE game_lobbies ADD COLUMN pending_move VARCHAR(200) DEFAULT NULL");
}

$lastSyncMsCol = $db->query("SHOW COLUMNS FROM game_lobbies LIKE 'last_sync_ms'");
if (!$lastSyncMsCol || $lastSyncMsCol->num_rows === 0) {
    @$db->query("ALTER TABLE game_lobbies ADD COLUMN last_sync_ms BIGINT UNSIGNED NOT NULL DEFAULT 0");
}

$hostDeckColumn = $db->query("SHOW COLUMNS FROM game_lobbies LIKE 'host_deck_id'");
if (!$hostDeckColumn || $hostDeckColumn->num_rows === 0) {
    @$db->query("ALTER TABLE game_lobbies ADD COLUMN host_deck_id VARCHAR(200) DEFAULT NULL AFTER guest");
}

$guestDeckColumn = $db->query("SHOW COLUMNS FROM game_lobbies LIKE 'guest_deck_id'");
if (!$guestDeckColumn || $guestDeckColumn->num_rows === 0) {
    @$db->query("ALTER TABLE game_lobbies ADD COLUMN guest_deck_id VARCHAR(200) DEFAULT NULL AFTER host_deck_id");
}

@$db->query("UPDATE game_lobbies
            SET host_deck_id = IFNULL(host_deck_id, selected_deck_id),
                guest_deck_id = IFNULL(guest_deck_id, selected_deck_id)
            WHERE selected_deck_id IS NOT NULL");

// ── Request parsen ─────────────────────────────────────────────────────────────
$now    = time();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $action   = isset($_GET['action']) ? (string)$_GET['action'] : '';
    $username = isset($_GET['u'])      ? trim((string)$_GET['u']) : '';
    $body     = [];
} else {
    $raw  = (string)file_get_contents('php://input');
    $decoded = json_decode($raw, true);
    $body = is_array($decoded) ? $decoded : [];
    $action   = isset($body['action']) ? (string)$body['action'] : '';
    $username = isset($body['u'])      ? trim((string)$body['u']) : '';
}

if ($username === '' || strlen($username) > 100) {
    jsonOut(['ok' => false, 'error' => 'Username fehlt oder zu lang'], 400);
}

// ── Präsenz des aktuellen Nutzers sofort aktualisieren ─────────────────────────
$stmt = $db->prepare(
    "INSERT INTO game_online_users (username, last_seen)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE last_seen = VALUES(last_seen)");
$stmt->bind_param('si', $username, $now);
$stmt->execute();

// ── Veraltete Nutzer entfernen (> 12 s kein Heartbeat) ────────────────────────
$cutoff     = $now - 12;
$staleQuery = $db->query("SELECT username, lobby_id FROM game_online_users WHERE last_seen < $cutoff");
$staleRows  = $staleQuery ? $staleQuery->fetch_all(MYSQLI_ASSOC) : [];

foreach ($staleRows as $stale) {
    $su       = $stale['username'];
    $sLobbyId = $stale['lobby_id'];

    $s1 = $db->prepare("DELETE FROM game_challenges WHERE from_user = ? OR to_user = ?");
    $s1->bind_param('ss', $su, $su);
    $s1->execute();

    if ($sLobbyId) {
        $s2 = $db->prepare("DELETE FROM game_lobbies WHERE id = ?");
        $s2->bind_param('s', $sLobbyId);
        $s2->execute();

        $s3 = $db->prepare("UPDATE game_online_users SET lobby_id = NULL WHERE lobby_id = ?");
        $s3->bind_param('s', $sLobbyId);
        $s3->execute();
    }

    $s5 = $db->prepare("DELETE FROM game_online_users WHERE username = ?");
    $s5->bind_param('s', $su);
    $s5->execute();
}

// ── Hilfsfunktionen ────────────────────────────────────────────────────────────
function getUserLobby($db, $username) {
    $s = $db->prepare(
        "SELECT l.* FROM game_lobbies l
         JOIN game_online_users u ON u.username = ? AND u.lobby_id = l.id
         LIMIT 1");
    $s->bind_param('s', $username);
    $s->execute();
    return $s->get_result()->fetch_assoc();
}

function buildPresence($db) {
    $r = $db->query(
        "SELECT username,
                IF(lobby_id IS NOT NULL, 'in-match', 'online') AS status
         FROM game_online_users
         ORDER BY username");
    return $r ? $r->fetch_all(MYSQLI_ASSOC) : [];
}

function dissolveLobby($db, $lobbyId) {
    $s1 = $db->prepare("DELETE FROM game_lobbies WHERE id = ?");
    $s1->bind_param('s', $lobbyId);
    $s1->execute();

    $s2 = $db->prepare("UPDATE game_online_users SET lobby_id = NULL WHERE lobby_id = ?");
    $s2->bind_param('s', $lobbyId);
    $s2->execute();
}

function buildState($db, $username) {
    $users     = buildPresence($db);
    $lobby     = getUserLobby($db, $username);
    $lobbyData = null;

    if ($lobby) {
        $lobbyData = [
            'id'             => $lobby['id'],
            'host'           => $lobby['host'],
            'guest'          => $lobby['guest'],
            'hostDeckId'     => $lobby['host_deck_id'],
            'guestDeckId'    => $lobby['guest_deck_id'],
            'selectedDeckId' => $lobby['selected_deck_id'],
            'ready'          => [
                'host'  => (bool)$lobby['host_ready'],
                'guest' => (bool)$lobby['guest_ready'],
            ],
            'gameState'      => isset($lobby['game_state']) && $lobby['game_state'] ? json_decode($lobby['game_state'], true) : null,
            'syncToken'      => $lobby['sync_token'] ?? null,
            'pendingMove'    => $lobby['pending_move'] ?? null,
        ];
    }

    $lobbyStarted = ($lobby && $lobby['started']) ? $lobby['selected_deck_id'] : null;

    // Eingehende Herausforderung
    $incomingChallenge = null;
    $s = $db->prepare("SELECT from_user FROM game_challenges WHERE to_user = ? LIMIT 1");
    $s->bind_param('s', $username);
    $s->execute();
    $cr = $s->get_result()->fetch_assoc();
    if ($cr) {
        $incomingChallenge = $cr['from_user'];
    }

    // Ausgehende Herausforderung
    $outgoingChallenge = null;
    $s2 = $db->prepare("SELECT to_user FROM game_challenges WHERE from_user = ? LIMIT 1");
    $s2->bind_param('s', $username);
    $s2->execute();
    $cr2 = $s2->get_result()->fetch_assoc();
    if ($cr2) {
        $outgoingChallenge = $cr2['to_user'];
    }

    return [
        'ok'                => true,
        'users'             => $users,
        'lobby'             => $lobbyData,
        'lobbyStarted'      => $lobbyStarted,
        'incomingChallenge' => $incomingChallenge,
        'outgoingChallenge' => $outgoingChallenge,
    ];
}

// ── Aktionen ───────────────────────────────────────────────────────────────────
switch ($action) {

    case 'heartbeat':
        jsonOut(buildState($db, $username));
        break;

    case 'challenge-send': {
        $target = trim((string)($body['target'] ?? ''));
        if ($target === '' || $target === $username) {
            jsonOut(['ok' => false, 'error' => 'Ungültiges Ziel']);
        }
        $s = $db->prepare("SELECT lobby_id FROM game_online_users WHERE username = ?");
        $s->bind_param('s', $target);
        $s->execute();
        $tRow = $s->get_result()->fetch_assoc();
        if (!$tRow) {
            jsonOut(['ok' => false, 'error' => "$target ist nicht online"]);
        }
        if ($tRow['lobby_id']) {
            jsonOut(['ok' => false, 'error' => "$target ist bereits in einem Match"]);
        }
        $sMe = $db->prepare("SELECT lobby_id FROM game_online_users WHERE username = ?");
        $sMe->bind_param('s', $username);
        $sMe->execute();
        $meRow = $sMe->get_result()->fetch_assoc();
        if ($meRow && $meRow['lobby_id']) {
            jsonOut(['ok' => false, 'error' => 'Du bist bereits in einem Match']);
        }
        $s2 = $db->prepare("DELETE FROM game_challenges WHERE from_user = ?");
        $s2->bind_param('s', $username);
        $s2->execute();
        $s3 = $db->prepare("INSERT INTO game_challenges (from_user, to_user, created_at) VALUES (?, ?, ?)");
        $s3->bind_param('ssi', $username, $target, $now);
        $s3->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'challenge-respond': {
        $challenger = trim((string)($body['from'] ?? ''));
        $accepted   = !empty($body['accepted']);
        if ($challenger === '') {
            jsonOut(['ok' => false, 'error' => 'Herausforderer fehlt']);
        }
        $s = $db->prepare("SELECT 1 FROM game_challenges WHERE from_user = ? AND to_user = ?");
        $s->bind_param('ss', $challenger, $username);
        $s->execute();
        if (!$s->get_result()->fetch_row()) {
            jsonOut(['ok' => false, 'error' => 'Herausforderung nicht mehr gültig']);
        }
        $s2 = $db->prepare("DELETE FROM game_challenges WHERE from_user = ?");
        $s2->bind_param('s', $challenger);
        $s2->execute();
        if (!$accepted) {
            jsonOut(buildState($db, $username));
        }
        $sC = $db->prepare("SELECT lobby_id FROM game_online_users WHERE username = ?");
        $sC->bind_param('s', $challenger);
        $sC->execute();
        $cRow = $sC->get_result()->fetch_assoc();
        $sM = $db->prepare("SELECT lobby_id FROM game_online_users WHERE username = ?");
        $sM->bind_param('s', $username);
        $sM->execute();
        $mRow = $sM->get_result()->fetch_assoc();
        if (!$cRow || !$mRow || $cRow['lobby_id'] || $mRow['lobby_id']) {
            jsonOut(['ok' => false, 'error' => 'Match kann nicht erstellt werden']);
        }
        $lobbyId = makeId('lobby');
        $s3 = $db->prepare("INSERT INTO game_lobbies (id, host, guest, created_at) VALUES (?, ?, ?, ?)");
        $s3->bind_param('sssi', $lobbyId, $challenger, $username, $now);
        $s3->execute();
        $s4 = $db->prepare("UPDATE game_online_users SET lobby_id = ? WHERE username = ? OR username = ?");
        $s4->bind_param('sss', $lobbyId, $challenger, $username);
        $s4->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'challenge-cancel': {
        $s = $db->prepare("DELETE FROM game_challenges WHERE from_user = ?");
        $s->bind_param('s', $username);
        $s->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'lobby-ready': {
        $ready = empty($body['ready']) ? 0 : 1;
        $lobby = getUserLobby($db, $username);
        if (!$lobby) {
            jsonOut(['ok' => false, 'error' => 'Nicht in einer Lobby']);
        }
        if ($lobby['host'] === $username) {
            $s = $db->prepare("UPDATE game_lobbies SET host_ready = ? WHERE id = ?");
        } else {
            $s = $db->prepare("UPDATE game_lobbies SET guest_ready = ? WHERE id = ?");
        }
        $s->bind_param('is', $ready, $lobby['id']);
        $s->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'lobby-select-deck': {
        $deckId = trim((string)($body['deckId'] ?? ''));
        $lobby  = getUserLobby($db, $username);
        if (!$lobby) {
            jsonOut(['ok' => false, 'error' => 'Nicht in einer Lobby']);
        }
        if ($lobby['host'] === $username) {
            $s = $db->prepare(
                "UPDATE game_lobbies
                 SET host_deck_id = ?, selected_deck_id = NULL, host_ready = 0, guest_ready = 0,
                     started = 0, game_state = NULL, sync_token = NULL, pending_move = NULL, last_sync_ms = 0
                 WHERE id = ?");
        } else {
            $s = $db->prepare(
                "UPDATE game_lobbies
                 SET guest_deck_id = ?, selected_deck_id = NULL, host_ready = 0, guest_ready = 0,
                     started = 0, game_state = NULL, sync_token = NULL, pending_move = NULL, last_sync_ms = 0
                 WHERE id = ?");
        }
        $s->bind_param('ss', $deckId, $lobby['id']);
        $s->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'lobby-leave': {
        $lobby = getUserLobby($db, $username);
        if ($lobby) {
            dissolveLobby($db, $lobby['id']);
        }
        jsonOut(buildState($db, $username));
        break;
    }

    case 'lobby-start': {
        $lobby = getUserLobby($db, $username);
        if (!$lobby) {
            jsonOut(['ok' => false, 'error' => 'Nicht in einer Lobby']);
        }
        $hostDeckId = trim((string)($lobby['host_deck_id'] ?? ''));
        $guestDeckId = trim((string)($lobby['guest_deck_id'] ?? ''));

        if (!$lobby['host_ready'] || !$lobby['guest_ready'] || $hostDeckId === '' || $guestDeckId === '') {
            jsonOut(['ok' => false, 'error' => 'Match nicht startbereit']);
        }

        $finalDeckId = ($hostDeckId === $guestDeckId)
            ? $hostDeckId
            : ((random_int(0, 1) === 0) ? $hostDeckId : $guestDeckId);

        $s = $db->prepare(
            "UPDATE game_lobbies
               SET selected_deck_id = ?, started = 1, game_state = NULL, sync_token = NULL, pending_move = NULL, last_sync_ms = 0
             WHERE id = ?");
        $s->bind_param('ss', $finalDeckId, $lobby['id']);
        $s->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'game-sync': {
        $snapshot  = $body['snapshot'] ?? null;
        $syncToken = isset($body['syncToken']) ? trim((string)$body['syncToken']) : null;
        if (!$snapshot || !$syncToken) {
            jsonOut(['ok' => false, 'error' => 'Snapshot oder SyncToken fehlt']);
        }
        $lobby = getUserLobby($db, $username);
        if (!$lobby || $lobby['host'] !== $username) {
            jsonOut(['ok' => false, 'error' => 'Nur Host darf Spielstand synchronisieren']);
        }
        $nowMs = (int)round(microtime(true) * 1000);
        $lastSyncMs = isset($lobby['last_sync_ms']) ? (int)$lobby['last_sync_ms'] : 0;
        if ($lastSyncMs > 0 && ($nowMs - $lastSyncMs) < 350) {
            jsonOut(buildState($db, $username));
        }
        $gameStateJson = json_encode($snapshot, JSON_UNESCAPED_UNICODE);
        $s = $db->prepare(
            "UPDATE game_lobbies
             SET game_state = ?, sync_token = ?, pending_move = NULL, last_sync_ms = ?
             WHERE id = ?");
        $s->bind_param('ssis', $gameStateJson, $syncToken, $nowMs, $lobby['id']);
        $s->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'game-move': {
        $categoryKey = isset($body['categoryKey']) ? trim((string)$body['categoryKey']) : '';
        if ($categoryKey === '') {
            jsonOut(['ok' => false, 'error' => 'categoryKey fehlt']);
        }
        // Sanitize: only alphanumeric, underscore, hyphen
        $categoryKey = substr(preg_replace('/[^a-zA-Z0-9_\-]/', '', $categoryKey), 0, 100);
        $lobby = getUserLobby($db, $username);
        if (!$lobby || $lobby['guest'] !== $username) {
            jsonOut(['ok' => false, 'error' => 'Nur Gast darf einen Zug senden']);
        }
        $s = $db->prepare("UPDATE game_lobbies SET pending_move = ? WHERE id = ?");
        $s->bind_param('ss', $categoryKey, $lobby['id']);
        $s->execute();
        jsonOut(buildState($db, $username));
        break;
    }

    case 'disconnect': {
        $lobby = getUserLobby($db, $username);
        if ($lobby) {
            dissolveLobby($db, $lobby['id']);
        }
        $s1 = $db->prepare("DELETE FROM game_challenges WHERE from_user = ? OR to_user = ?");
        $s1->bind_param('ss', $username, $username);
        $s1->execute();
        $s2 = $db->prepare("DELETE FROM game_online_users WHERE username = ?");
        $s2->bind_param('s', $username);
        $s2->execute();
        jsonOut(['ok' => true]);
        break;
    }

    default:
        jsonOut(['ok' => false, 'error' => 'Unbekannte Aktion'], 400);
}
