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

$action = strtolower(trim((string)($input['action'] ?? 'export')));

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

if ($action === 'export') {
    $backup = [
        'exportedAt' => date('c'),
        'users' => [],
        'decks' => [],
        'saves' => [],
        'logs' => [],
    ];

    $r = $mysqli->query("SELECT username, role, created_at, updated_at, deleted_at FROM {$usersTable}");
    if ($r) {
        while ($row = $r->fetch_assoc()) {
            $backup['users'][] = $row;
        }
    }

    $r = $mysqli->query("SELECT id, payload, deleted_at, updated_at FROM {$decksTable}");
    if ($r) {
        while ($row = $r->fetch_assoc()) {
            $decoded = json_decode((string)$row['payload'], true);
            $backup['decks'][] = [
                'id' => $row['id'],
                'payload' => is_array($decoded) ? $decoded : null,
                'deleted_at' => $row['deleted_at'],
                'updated_at' => $row['updated_at'],
            ];
        }
    }

    $r = $mysqli->query("SELECT user_key, payload, updated_at FROM {$savesTable}");
    if ($r) {
        while ($row = $r->fetch_assoc()) {
            $decoded = json_decode((string)$row['payload'], true);
            $backup['saves'][] = [
                'user_key' => $row['user_key'],
                'payload' => is_array($decoded) ? $decoded : [],
                'updated_at' => $row['updated_at'],
            ];
        }
    }

    $r = $mysqli->query("SELECT user_key, event_type, payload, created_at FROM {$logsTable} ORDER BY id DESC LIMIT 5000");
    if ($r) {
        while ($row = $r->fetch_assoc()) {
            $decoded = json_decode((string)$row['payload'], true);
            $backup['logs'][] = [
                'user_key' => $row['user_key'],
                'event_type' => $row['event_type'],
                'payload' => is_array($decoded) ? $decoded : null,
                'created_at' => $row['created_at'],
            ];
        }
    }

    json_response(200, ['ok' => true, 'backup' => $backup]);
}

if ($action === 'import') {
    $backup = $input['backup'] ?? null;
    if (!is_array($backup)) {
        json_response(400, ['error' => 'backup fehlt oder ist ungueltig.']);
    }

    if (isset($backup['decks']) && is_array($backup['decks'])) {
        foreach ($backup['decks'] as $deckRow) {
            if (!is_array($deckRow)) {
                continue;
            }
            $id = trim((string)($deckRow['id'] ?? ''));
            $payload = $deckRow['payload'] ?? null;
            if ($id === '' || !is_array($payload)) {
                continue;
            }
            $payloadJson = json_encode($payload, JSON_UNESCAPED_UNICODE);
            if ($payloadJson === false) {
                continue;
            }
            $stmt = $mysqli->prepare(
                "INSERT INTO {$decksTable} (id, payload, deleted_at, updated_at)
                 VALUES (?, ?, NULL, NOW())
                 ON DUPLICATE KEY UPDATE payload = VALUES(payload), deleted_at = NULL, updated_at = NOW()"
            );
            if ($stmt) {
                $stmt->bind_param('ss', $id, $payloadJson);
                $stmt->execute();
            }
        }
    }

    if (isset($backup['saves']) && is_array($backup['saves'])) {
        foreach ($backup['saves'] as $saveRow) {
            if (!is_array($saveRow)) {
                continue;
            }
            $userKey = trim((string)($saveRow['user_key'] ?? ''));
            $payload = $saveRow['payload'] ?? [];
            if ($userKey === '' || !is_array($payload)) {
                continue;
            }
            $payloadJson = json_encode($payload, JSON_UNESCAPED_UNICODE);
            if ($payloadJson === false) {
                continue;
            }
            $stmt = $mysqli->prepare(
                "INSERT INTO {$savesTable} (user_key, payload, updated_at)
                 VALUES (?, ?, NOW())
                 ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = NOW()"
            );
            if ($stmt) {
                $stmt->bind_param('ss', $userKey, $payloadJson);
                $stmt->execute();
            }
        }
    }

    json_response(200, ['ok' => true]);
}

json_response(400, ['error' => 'Unbekannte Aktion.']);
