<?php
header('Content-Type: application/json; charset=utf-8');

function json_response($statusCode, $payload)
{
    http_response_code($statusCode);
    echo json_encode($payload);
    exit;
}

set_exception_handler(function ($exception) {
    json_response(500, ['error' => 'Unerwarteter Serverfehler.', 'detail' => $exception->getMessage()]);
});

set_error_handler(function ($severity, $message, $file, $line) {
    throw new ErrorException($message, 0, $severity, $file, $line);
});

require_once __DIR__ . '/admin-auth.php';

$config = require __DIR__ . '/db-config.php';
$host = isset($config['host']) ? $config['host'] : 'localhost';
$port = isset($config['port']) ? (int)$config['port'] : 3306;
$socket = isset($config['socket']) ? $config['socket'] : null;
$database = isset($config['database']) ? $config['database'] : '';
$username = isset($config['username']) ? $config['username'] : '';
$password = isset($config['password']) ? $config['password'] : '';
$usersTable = isset($config['users_table']) ? $config['users_table'] : 'app_users';
$decksTable = isset($config['table']) ? $config['table'] : 'custom_decks';
$savesTable = isset($config['saves_table']) ? $config['saves_table'] : 'saved_games';
$logsTable = isset($config['logs_table']) ? $config['logs_table'] : 'game_logs';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(405, ['error' => 'Nur POST wird unterstuetzt.']);
}

$raw = file_get_contents('php://input');
$input = json_decode($raw ? $raw : '{}', true);
if (!is_array($input)) {
    json_response(400, ['error' => 'Ungueltiges JSON.']);
}

$mysqli = mysqli_init();
if ($mysqli === false) {
    json_response(500, ['error' => 'mysqli konnte nicht initialisiert werden.']);
}
@$mysqli->real_connect($host, $username, $password, $database, $port, $socket ?: null);
if ($mysqli->connect_errno) {
    json_response(500, ['error' => 'Datenbank-Verbindung fehlgeschlagen.', 'detail' => $mysqli->connect_error]);
}
$mysqli->set_charset('utf8mb4');

admin_auth_require_mysqli($mysqli, $input);

// Migrate existing decks table if deleted_at column is missing
$checkCol = $mysqli->query(
    "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = '{$decksTable}'
       AND COLUMN_NAME = 'deleted_at'
     LIMIT 1"
);
if ($checkCol && $checkCol->num_rows === 0) {
    $mysqli->query("ALTER TABLE {$decksTable} ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL");
}

$users = 0;
$decks = 0;
$saves = 0;
$logs = 0;

$r = $mysqli->query("SELECT COUNT(*) AS c FROM {$usersTable}");
if ($r) { $users = (int)($r->fetch_assoc()['c'] ?? 0); }
$r = $mysqli->query("SELECT COUNT(*) AS c FROM {$decksTable} WHERE deleted_at IS NULL");
if ($r) { $decks = (int)($r->fetch_assoc()['c'] ?? 0); }
$r = $mysqli->query("SELECT COUNT(*) AS c FROM {$savesTable}");
if ($r) { $saves = (int)($r->fetch_assoc()['c'] ?? 0); }
$r = $mysqli->query("SELECT COUNT(*) AS c FROM {$logsTable}");
if ($r) { $logs = (int)($r->fetch_assoc()['c'] ?? 0); }

$topDecks = [];
$topDeckStmt = $mysqli->query(
    "SELECT JSON_UNQUOTE(JSON_EXTRACT(payload, '$.deckId')) AS deck_id, COUNT(*) AS cnt
     FROM {$logsTable}
     WHERE event_type = 'game-finished'
     GROUP BY deck_id
     ORDER BY cnt DESC
     LIMIT 5"
);
if ($topDeckStmt) {
    while ($row = $topDeckStmt->fetch_assoc()) {
        $topDecks[] = [
            'deckId' => (string)($row['deck_id'] ?? ''),
            'count' => (int)($row['cnt'] ?? 0),
        ];
    }
}

json_response(200, [
    'ok' => true,
    'metrics' => [
        'users' => $users,
        'decks' => $decks,
        'saveEntries' => $saves,
        'logEntries' => $logs,
        'topDecks' => $topDecks,
    ],
]);
