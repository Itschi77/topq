<?php
header('Content-Type: application/json; charset=utf-8');

function json_response($statusCode, $payload)
{
    http_response_code($statusCode);
    echo json_encode($payload);
    exit;
}

set_exception_handler(function ($exception) {
    json_response(500, [
        'error' => 'Unerwarteter Serverfehler.',
        'detail' => $exception->getMessage(),
    ]);
});

set_error_handler(function ($severity, $message, $file, $line) {
    throw new ErrorException($message, 0, $severity, $file, $line);
});

require_once __DIR__ . '/admin-auth.php';

function normalize_saves_payload($saves)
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

        $slot = trim((string)($save['slot'] ?? 'slot-' . ($index + 1)));
        $name = trim((string)($save['name'] ?? 'Spielstand ' . ($index + 1)));
        $savedAt = trim((string)($save['savedAt'] ?? date('c')));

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

$host = isset($config['host']) ? $config['host'] : 'localhost';
$port = isset($config['port']) ? (int)$config['port'] : 3306;
$socket = isset($config['socket']) ? $config['socket'] : null;
$database = isset($config['database']) ? $config['database'] : '';
$username = isset($config['username']) ? $config['username'] : '';
$password = isset($config['password']) ? $config['password'] : '';
$savesTable = isset($config['saves_table']) ? $config['saves_table'] : 'saved_games';
$logsTable = isset($config['logs_table']) ? $config['logs_table'] : 'game_logs';
$deckStatsTable = isset($config['deck_stats_table']) ? $config['deck_stats_table'] : 'deck_stats';
$deckFeedbackEventsTable = isset($config['deck_feedback_events_table']) ? $config['deck_feedback_events_table'] : 'deck_feedback_events';
$deckFeedbackVotesTable = isset($config['deck_feedback_votes_table']) ? $config['deck_feedback_votes_table'] : 'deck_feedback_votes';

if ($database === '' || $username === '') {
    json_response(500, ['error' => 'Datenbank-Konfiguration ist unvollstaendig.']);
}

if (!preg_match('/^[A-Za-z0-9_]+$/', $savesTable)
    || !preg_match('/^[A-Za-z0-9_]+$/', $logsTable)
    || !preg_match('/^[A-Za-z0-9_]+$/', $deckStatsTable)
    || !preg_match('/^[A-Za-z0-9_]+$/', $deckFeedbackEventsTable)
    || !preg_match('/^[A-Za-z0-9_]+$/', $deckFeedbackVotesTable)) {
    json_response(500, ['error' => 'Tabellenname ist ungueltig.']);
}

$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';

if (!class_exists('mysqli')) {
    json_response(500, ['error' => 'mysqli ist auf diesem Server nicht verfuegbar.']);
}

$mysqli = mysqli_init();
if ($mysqli === false) {
    json_response(500, ['error' => 'mysqli konnte nicht initialisiert werden.']);
}

@$mysqli->real_connect($host, $username, $password, $database, $port, $socket ?: null);
if ($mysqli->connect_errno) {
    json_response(500, [
        'error' => 'Datenbank-Verbindung fehlgeschlagen.',
        'detail' => $mysqli->connect_error,
    ]);
}

$mysqli->set_charset('utf8mb4');

$createSavesSql = "
CREATE TABLE IF NOT EXISTS {$savesTable} (
    user_key VARCHAR(191) PRIMARY KEY,
    payload LONGTEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

$createLogsSql = "
CREATE TABLE IF NOT EXISTS {$logsTable} (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_key VARCHAR(191) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    payload LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_user_created (user_key, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

$createDeckStatsSql = "
CREATE TABLE IF NOT EXISTS {$deckStatsTable} (
    deck_id VARCHAR(191) PRIMARY KEY,
    started_count INT UNSIGNED NOT NULL DEFAULT 0,
    completed_count INT UNSIGNED NOT NULL DEFAULT 0,
    abandoned_count INT UNSIGNED NOT NULL DEFAULT 0,
    up_votes INT UNSIGNED NOT NULL DEFAULT 0,
    down_votes INT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

$createDeckFeedbackEventsSql = "
CREATE TABLE IF NOT EXISTS {$deckFeedbackEventsTable} (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_key VARCHAR(191) NOT NULL,
    deck_id VARCHAR(191) NOT NULL,
    source VARCHAR(64) NOT NULL,
    match_id VARCHAR(191) DEFAULT NULL,
    started_delta INT UNSIGNED NOT NULL DEFAULT 0,
    completed_delta INT UNSIGNED NOT NULL DEFAULT 0,
    abandoned_delta INT UNSIGNED NOT NULL DEFAULT 0,
    up_delta INT UNSIGNED NOT NULL DEFAULT 0,
    down_delta INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_deck_created (deck_id, created_at),
    KEY idx_user_created (user_key, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

$createDeckFeedbackVotesSql = "
CREATE TABLE IF NOT EXISTS {$deckFeedbackVotesTable} (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_key VARCHAR(191) NOT NULL,
    deck_id VARCHAR(191) NOT NULL,
    match_id VARCHAR(191) NOT NULL,
    vote TINYINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_user_deck_match (user_key, deck_id, match_id),
    KEY idx_user_deck_day (user_key, deck_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

if (!$mysqli->query($createSavesSql)
    || !$mysqli->query($createLogsSql)
    || !$mysqli->query($createDeckStatsSql)
    || !$mysqli->query($createDeckFeedbackEventsSql)
    || !$mysqli->query($createDeckFeedbackVotesSql)) {
    json_response(500, [
        'error' => 'Tabellen konnten nicht vorbereitet werden.',
        'detail' => $mysqli->error,
    ]);
}

$abandonedCol = $mysqli->query("SHOW COLUMNS FROM {$deckStatsTable} LIKE 'abandoned_count'");
if (!$abandonedCol || $abandonedCol->num_rows === 0) {
    @$mysqli->query("ALTER TABLE {$deckStatsTable} ADD COLUMN abandoned_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER completed_count");
}

// Migrate: ensure UNIQUE constraint on deck_feedback_votes exists (may be missing if table was created before constraint was added)
$voteUniqueKey = $mysqli->query(
    "SELECT COUNT(*) AS c FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = '{$deckFeedbackVotesTable}'
       AND CONSTRAINT_NAME = 'uniq_user_deck_match'
       AND CONSTRAINT_TYPE = 'UNIQUE'"
);
if ($voteUniqueKey) {
    $voteUniqueRow = $voteUniqueKey->fetch_assoc();
    if ((int)($voteUniqueRow['c'] ?? 0) === 0) {
        // Remove duplicate rows first (keep lowest id per combination), then add constraint
        @$mysqli->query(
            "DELETE v1 FROM {$deckFeedbackVotesTable} v1
             INNER JOIN {$deckFeedbackVotesTable} v2
             WHERE v1.id > v2.id
               AND v1.user_key = v2.user_key
               AND v1.deck_id  = v2.deck_id
               AND v1.match_id = v2.match_id"
        );
        @$mysqli->query(
            "ALTER TABLE {$deckFeedbackVotesTable}
             ADD UNIQUE KEY uniq_user_deck_match (user_key, deck_id, match_id)"
        );
    }
}

if ($method === 'GET') {
    $type = strtolower(trim((string)($_GET['type'] ?? 'saves')));

    if ($type === 'deck-stats') {
        $window = strtolower(trim((string)($_GET['window'] ?? 'all')));
        $limit = (int)($_GET['limit'] ?? 500);
        $limit = max(1, min($limit, 5000));

        if ($window === 'today' || $window === 'week') {
            $startExpr = $window === 'today' ? "DATE_SUB(CURRENT_DATE(), INTERVAL 0 DAY)" : "DATE_SUB(NOW(), INTERVAL 7 DAY)";
            $stmt = $mysqli->prepare(
                "SELECT
                    deck_id,
                    SUM(started_delta) AS started_count,
                    SUM(completed_delta) AS completed_count,
                    SUM(abandoned_delta) AS abandoned_count,
                    SUM(up_delta) AS up_votes,
                    SUM(down_delta) AS down_votes
                 FROM {$deckFeedbackEventsTable}
                 WHERE created_at >= {$startExpr}
                 GROUP BY deck_id
                 ORDER BY MAX(created_at) DESC
                 LIMIT ?"
            );
        } else {
            $stmt = $mysqli->prepare(
                "SELECT deck_id, started_count, completed_count, abandoned_count, up_votes, down_votes
                 FROM {$deckStatsTable}
                 ORDER BY updated_at DESC
                 LIMIT ?"
            );
        }
        if (!$stmt) {
            json_response(500, ['error' => 'Deck-Statistiken konnten nicht geladen werden.', 'detail' => $mysqli->error]);
        }
        $stmt->bind_param('i', $limit);
        if (!$stmt->execute()) {
            json_response(500, ['error' => 'Deck-Statistiken konnten nicht geladen werden.', 'detail' => $stmt->error]);
        }
        $result = $stmt->get_result();
        $deckStats = [];
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $started = (int)$row['started_count'];
                $completed = (int)$row['completed_count'];
                $abandoned = (int)($row['abandoned_count'] ?? 0);
                $up = (int)$row['up_votes'];
                $down = (int)$row['down_votes'];
                $deckStats[] = [
                    'deckId' => (string)$row['deck_id'],
                    'started' => $started,
                    'completed' => $completed,
                    'abandoned' => $abandoned,
                    'open' => max(0, $started - $completed - $abandoned),
                    'up' => $up,
                    'down' => $down,
                ];
            }
        }
        json_response(200, ['deckStats' => $deckStats]);
    }

    if ($type === 'deck-insights') {
        $adminToken = trim((string)($_GET['adminToken'] ?? ''));
        admin_auth_require_mysqli($mysqli, ['adminToken' => $adminToken]);
        $limit = (int)($_GET['limit'] ?? 30);
        $limit = max(1, min($limit, 100));

        $stmt = $mysqli->prepare(
            "SELECT deck_id, started_count, completed_count, abandoned_count, up_votes, down_votes
             FROM {$deckStatsTable}
             ORDER BY started_count DESC, updated_at DESC
             LIMIT ?"
        );
        if (!$stmt) {
            json_response(500, ['error' => 'Deck-Insights konnten nicht geladen werden.', 'detail' => $mysqli->error]);
        }
        $stmt->bind_param('i', $limit);
        if (!$stmt->execute()) {
            json_response(500, ['error' => 'Deck-Insights konnten nicht geladen werden.', 'detail' => $stmt->error]);
        }

        $result = $stmt->get_result();
        $rows = [];
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $started = (int)$row['started_count'];
                $completed = (int)$row['completed_count'];
                $abandoned = (int)($row['abandoned_count'] ?? 0);
                $up = (int)$row['up_votes'];
                $down = (int)$row['down_votes'];
                $votes = $up + $down;
                $rows[] = [
                    'deckId' => (string)$row['deck_id'],
                    'started' => $started,
                    'completed' => $completed,
                    'abandoned' => $abandoned,
                    'open' => max(0, $started - $completed - $abandoned),
                    'completionRate' => $started > 0 ? round(($completed / $started) * 100, 1) : 0,
                    'abortRate' => $started > 0 ? round(($abandoned / $started) * 100, 1) : 0,
                    'up' => $up,
                    'down' => $down,
                    'approval' => $votes > 0 ? round(($up / $votes) * 100, 1) : 0,
                    'votes' => $votes
                ];
            }
        }

        json_response(200, ['rows' => $rows]);
    }

    $user = trim((string)($_GET['user'] ?? ''));

    if ($user === '') {
        json_response(400, ['error' => 'Parameter user fehlt.']);
    }

    if ($type === 'saves') {
        $stmt = $mysqli->prepare("SELECT payload FROM {$savesTable} WHERE user_key = ? LIMIT 1");
        if (!$stmt) {
            json_response(500, ['error' => 'Saves konnten nicht geladen werden.', 'detail' => $mysqli->error]);
        }
        $stmt->bind_param('s', $user);
        if (!$stmt->execute()) {
            json_response(500, ['error' => 'Saves konnten nicht geladen werden.', 'detail' => $stmt->error]);
        }
        $result = $stmt->get_result();
        $row = $result ? $result->fetch_assoc() : null;
        $saves = [];
        if ($row && isset($row['payload'])) {
            $decoded = json_decode($row['payload'], true);
            if (is_array($decoded)) {
                $saves = normalize_saves_payload($decoded);
            }
        }
        json_response(200, ['saves' => $saves]);
    }

    if ($type === 'logs') {
        $adminToken = trim((string)($_GET['adminToken'] ?? ''));
        admin_auth_require_mysqli($mysqli, ['adminToken' => $adminToken]);

        $limit = (int)($_GET['limit'] ?? 40);
        $limit = max(1, min($limit, 200));
        $stmt = $mysqli->prepare("SELECT event_type, payload, created_at FROM {$logsTable} WHERE user_key = ? ORDER BY id DESC LIMIT ?");
        if (!$stmt) {
            json_response(500, ['error' => 'Logs konnten nicht geladen werden.', 'detail' => $mysqli->error]);
        }
        $stmt->bind_param('si', $user, $limit);
        if (!$stmt->execute()) {
            json_response(500, ['error' => 'Logs konnten nicht geladen werden.', 'detail' => $stmt->error]);
        }
        $result = $stmt->get_result();
        $logs = [];
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $decodedPayload = json_decode($row['payload'], true);
                $logs[] = [
                    'eventType' => $row['event_type'],
                    'payload' => is_array($decodedPayload) ? $decodedPayload : null,
                    'createdAt' => $row['created_at'],
                ];
            }
        }
        json_response(200, ['logs' => $logs]);
    }

    json_response(400, ['error' => 'Unbekannter type-Parameter.']);
}

if ($method !== 'POST') {
    json_response(405, ['error' => 'Nur GET und POST werden unterstuetzt.']);
}

$raw = file_get_contents('php://input');
$input = json_decode($raw ? $raw : '{}', true);
if (!is_array($input)) {
    json_response(400, ['error' => 'Ungueltiges JSON.']);
}

$action = strtolower(trim((string)($input['action'] ?? '')));
$user = trim((string)($input['user'] ?? ''));
if ($user === '') {
    json_response(400, ['error' => 'Feld user fehlt.']);
}

if ($action === 'deck-feedback') {
    $deckId = trim((string)($input['deckId'] ?? ''));
    if ($deckId === '') {
        json_response(400, ['error' => 'Feld deckId fehlt.']);
    }
    $deckId = substr($deckId, 0, 191);

    $startedDelta = max(0, (int)($input['startedDelta'] ?? 0));
    $completedDelta = max(0, (int)($input['completedDelta'] ?? 0));
    $abandonedDelta = max(0, (int)($input['abandonedDelta'] ?? 0));
    $source = substr(trim((string)($input['source'] ?? 'game')), 0, 64);
    $matchId = substr(trim((string)($input['matchId'] ?? '')), 0, 191);
    $voteRaw = (int)($input['vote'] ?? 0);
    $vote = $voteRaw > 0 ? 1 : ($voteRaw < 0 ? -1 : 0);
    $upDelta = $vote > 0 ? 1 : 0;
    $downDelta = $vote < 0 ? 1 : 0;

    if ($startedDelta === 0 && $completedDelta === 0 && $abandonedDelta === 0 && $upDelta === 0 && $downDelta === 0) {
        json_response(200, ['ok' => true]);
    }

    $voteAccepted = true;
    if ($vote !== 0) {
        if ($matchId === '') {
            json_response(400, ['error' => 'Feld matchId fehlt fuer eine Bewertung.']);
        }

        $dailyLimit = 20;
        $stmtLimit = $mysqli->prepare(
            "SELECT COUNT(*) AS c
             FROM {$deckFeedbackVotesTable}
             WHERE user_key = ? AND deck_id = ? AND created_at >= CURRENT_DATE()"
        );
        if (!$stmtLimit) {
            json_response(500, ['error' => 'Vote-Limit konnte nicht geprueft werden.', 'detail' => $mysqli->error]);
        }
        $stmtLimit->bind_param('ss', $user, $deckId);
        if (!$stmtLimit->execute()) {
            json_response(500, ['error' => 'Vote-Limit konnte nicht geprueft werden.', 'detail' => $stmtLimit->error]);
        }
        $limitRow = $stmtLimit->get_result()->fetch_assoc();
        $currentVotesToday = (int)($limitRow['c'] ?? 0);
        if ($currentVotesToday >= $dailyLimit) {
            json_response(429, ['error' => 'Tageslimit fuer Deck-Bewertungen erreicht.']);
        }

        $stmtVote = $mysqli->prepare(
            "INSERT INTO {$deckFeedbackVotesTable} (user_key, deck_id, match_id, vote)
             VALUES (?, ?, ?, ?)"
        );
        if (!$stmtVote) {
            json_response(500, ['error' => 'Vote konnte nicht gespeichert werden.', 'detail' => $mysqli->error]);
        }
        $stmtVote->bind_param('sssi', $user, $deckId, $matchId, $vote);
        if (!$stmtVote->execute()) {
            if ((int)$stmtVote->errno === 1062) {
                $voteAccepted = false;
            } else {
                json_response(500, ['error' => 'Vote konnte nicht gespeichert werden.', 'detail' => $stmtVote->error]);
            }
        }
    }

    $finalUpDelta = $voteAccepted ? $upDelta : 0;
    $finalDownDelta = $voteAccepted ? $downDelta : 0;

    $stmtEvent = $mysqli->prepare(
        "INSERT INTO {$deckFeedbackEventsTable}
         (user_key, deck_id, source, match_id, started_delta, completed_delta, abandoned_delta, up_delta, down_delta)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    if (!$stmtEvent) {
        json_response(500, ['error' => 'Deck-Feedback-Event konnte nicht gespeichert werden.', 'detail' => $mysqli->error]);
    }
    $stmtEvent->bind_param('ssssiiiii', $user, $deckId, $source, $matchId, $startedDelta, $completedDelta, $abandonedDelta, $finalUpDelta, $finalDownDelta);
    if (!$stmtEvent->execute()) {
        json_response(500, ['error' => 'Deck-Feedback-Event konnte nicht gespeichert werden.', 'detail' => $stmtEvent->error]);
    }

    $stmt = $mysqli->prepare(
        "INSERT INTO {$deckStatsTable} (deck_id, started_count, completed_count, abandoned_count, up_votes, down_votes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
            started_count = started_count + VALUES(started_count),
            completed_count = completed_count + VALUES(completed_count),
            abandoned_count = abandoned_count + VALUES(abandoned_count),
            up_votes = up_votes + VALUES(up_votes),
            down_votes = down_votes + VALUES(down_votes),
            updated_at = NOW()"
    );
    if (!$stmt) {
        json_response(500, ['error' => 'Deck-Feedback konnte nicht gespeichert werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('siiiii', $deckId, $startedDelta, $completedDelta, $abandonedDelta, $finalUpDelta, $finalDownDelta);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Deck-Feedback konnte nicht gespeichert werden.', 'detail' => $stmt->error]);
    }
    json_response(200, ['ok' => true, 'voteAccepted' => $voteAccepted]);
}

if ($action === 'set-saves') {
    $saves = $input['saves'] ?? [];
    if (!is_array($saves)) {
        json_response(400, ['error' => 'Feld saves muss ein Array sein.']);
    }
    $saves = normalize_saves_payload($saves);
    $payload = json_encode($saves, JSON_UNESCAPED_UNICODE);
    if ($payload === false) {
        json_response(400, ['error' => 'Saves konnten nicht serialisiert werden.']);
    }

    $stmt = $mysqli->prepare(
        "INSERT INTO {$savesTable} (user_key, payload, updated_at)
         VALUES (?, ?, NOW())
         ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = NOW()"
    );
    if (!$stmt) {
        json_response(500, ['error' => 'Saves konnten nicht gespeichert werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('ss', $user, $payload);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Saves konnten nicht gespeichert werden.', 'detail' => $stmt->error]);
    }
    json_response(200, ['ok' => true]);
}

if ($action === 'append-log') {
    $eventType = trim((string)($input['eventType'] ?? 'event'));
    $payloadValue = $input['payload'] ?? null;
    $payload = json_encode($payloadValue, JSON_UNESCAPED_UNICODE);
    if ($payload === false) {
        json_response(400, ['error' => 'Log konnte nicht serialisiert werden.']);
    }

    $stmt = $mysqli->prepare("INSERT INTO {$logsTable} (user_key, event_type, payload) VALUES (?, ?, ?)");
    if (!$stmt) {
        json_response(500, ['error' => 'Log konnte nicht gespeichert werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('sss', $user, $eventType, $payload);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Log konnte nicht gespeichert werden.', 'detail' => $stmt->error]);
    }
    json_response(200, ['ok' => true]);
}

json_response(400, ['error' => 'Unbekannte Aktion.']);