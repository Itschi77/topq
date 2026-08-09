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

$config = require __DIR__ . '/db-config.php';

$host = isset($config['host']) ? $config['host'] : 'localhost';
$port = isset($config['port']) ? (int)$config['port'] : 3306;
$socket = isset($config['socket']) ? $config['socket'] : null;
$database = isset($config['database']) ? $config['database'] : '';
$username = isset($config['username']) ? $config['username'] : '';
$password = isset($config['password']) ? $config['password'] : '';
$usersTable = isset($config['users_table']) ? $config['users_table'] : 'app_users';
$sessionsTable = 'app_sessions';

if ($database === '' || $username === '') {
    json_response(500, ['error' => 'Datenbank-Konfiguration ist unvollstaendig.']);
}
if (!preg_match('/^[A-Za-z0-9_]+$/', $usersTable)) {
    json_response(500, ['error' => 'Tabellenname ist ungueltig.']);
}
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

$mysqli->query("ALTER TABLE {$usersTable} ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL");

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(405, ['error' => 'Nur POST wird unterstuetzt.']);
}

$raw = file_get_contents('php://input');
$input = json_decode($raw ? $raw : '{}', true);
if (!is_array($input)) {
    json_response(400, ['error' => 'Ungueltiges JSON.']);
}

$adminSession = admin_auth_require_mysqli($mysqli, $input);
$adminUsername = $adminSession['username'];
$action = strtolower(trim((string)($input['action'] ?? '')));

if ($action === 'list-users') {
    $result = $mysqli->query(
        "SELECT username, role, created_at, updated_at FROM {$usersTable} WHERE deleted_at IS NULL ORDER BY created_at ASC"
    );
    $users = [];
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $users[] = [
                'username' => $row['username'],
                'role' => $row['role'],
                'createdAt' => $row['created_at'],
                'updatedAt' => $row['updated_at'],
            ];
        }
    }
    json_response(200, ['ok' => true, 'users' => $users]);
}

if ($action === 'list-deleted-users') {
    $result = $mysqli->query(
        "SELECT username, role, created_at, updated_at, deleted_at FROM {$usersTable} WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC"
    );
    $users = [];
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $users[] = [
                'username' => $row['username'],
                'role' => $row['role'],
                'createdAt' => $row['created_at'],
                'updatedAt' => $row['updated_at'],
                'deletedAt' => $row['deleted_at'],
            ];
        }
    }
    json_response(200, ['ok' => true, 'users' => $users]);
}

if ($action === 'create-user') {
    $newUsername = trim((string)($input['username'] ?? ''));
    $newPassword = (string)($input['password'] ?? '');
    $newRole = strtolower(trim((string)($input['role'] ?? 'player')));
    if (!in_array($newRole, ['admin', 'player'], true)) {
        $newRole = 'player';
    }
    if (mb_strlen($newUsername) < 3) {
        json_response(400, ['error' => 'Benutzername muss mindestens 3 Zeichen haben.']);
    }
    if (mb_strlen($newPassword) < 4) {
        json_response(400, ['error' => 'Passwort muss mindestens 4 Zeichen haben.']);
    }

    $checkStmt = $mysqli->prepare("SELECT id FROM {$usersTable} WHERE LOWER(username) = LOWER(?) LIMIT 1");
    if (!$checkStmt) {
        json_response(500, ['error' => 'Benutzer konnte nicht erstellt werden.', 'detail' => $mysqli->error]);
    }
    $checkStmt->bind_param('s', $newUsername);
    $checkStmt->execute();
    $existing = $checkStmt->get_result();
    if ($existing && $existing->fetch_assoc()) {
        json_response(409, ['error' => 'Der Benutzername ist bereits vergeben.']);
    }

    $hash = password_hash($newPassword, PASSWORD_DEFAULT);
    $insertStmt = $mysqli->prepare("INSERT INTO {$usersTable} (username, password_hash, role, deleted_at) VALUES (?, ?, ?, NULL)");
    if (!$insertStmt) {
        json_response(500, ['error' => 'Benutzer konnte nicht erstellt werden.', 'detail' => $mysqli->error]);
    }
    $insertStmt->bind_param('sss', $newUsername, $hash, $newRole);
    if (!$insertStmt->execute()) {
        json_response(500, ['error' => 'Benutzer konnte nicht erstellt werden.', 'detail' => $insertStmt->error]);
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'set-role') {
    $targetUser = trim((string)($input['username'] ?? ''));
    $newRole = strtolower(trim((string)($input['role'] ?? '')));
    if ($targetUser === '') {
        json_response(400, ['error' => 'Benutzername fehlt.']);
    }
    if (!in_array($newRole, ['admin', 'player'], true)) {
        json_response(400, ['error' => 'Ungueltige Rolle. Erlaubt: admin, player.']);
    }
    if (strtolower($targetUser) === strtolower($adminUsername)) {
        json_response(400, ['error' => 'Die eigene Rolle kann nicht veraendert werden.']);
    }

    $stmt = $mysqli->prepare("UPDATE {$usersTable} SET role = ? WHERE LOWER(username) = LOWER(?) AND deleted_at IS NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Rolle konnte nicht geaendert werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('ss', $newRole, $targetUser);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Rolle konnte nicht geaendert werden.', 'detail' => $stmt->error]);
    }
    if ($mysqli->affected_rows === 0) {
        json_response(404, ['error' => 'Benutzer nicht gefunden.']);
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'delete-user') {
    $targetUser = trim((string)($input['username'] ?? ''));
    if ($targetUser === '') {
        json_response(400, ['error' => 'Benutzername fehlt.']);
    }
    if (strtolower($targetUser) === strtolower($adminUsername)) {
        json_response(400, ['error' => 'Der eigene Account kann nicht geloescht werden.']);
    }

    $stmt = $mysqli->prepare("UPDATE {$usersTable} SET deleted_at = NOW() WHERE LOWER(username) = LOWER(?) AND deleted_at IS NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Benutzer konnte nicht geloescht werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $targetUser);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Benutzer konnte nicht geloescht werden.', 'detail' => $stmt->error]);
    }
    if ($mysqli->affected_rows === 0) {
        json_response(404, ['error' => 'Benutzer nicht gefunden oder bereits geloescht.']);
    }

    $delSess = $mysqli->prepare("DELETE FROM {$sessionsTable} WHERE LOWER(username) = LOWER(?)");
    if ($delSess) {
        $delSess->bind_param('s', $targetUser);
        $delSess->execute();
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'restore-user') {
    $targetUser = trim((string)($input['username'] ?? ''));
    if ($targetUser === '') {
        json_response(400, ['error' => 'Benutzername fehlt.']);
    }

    $stmt = $mysqli->prepare("UPDATE {$usersTable} SET deleted_at = NULL WHERE LOWER(username) = LOWER(?) AND deleted_at IS NOT NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Benutzer konnte nicht wiederhergestellt werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $targetUser);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Benutzer konnte nicht wiederhergestellt werden.', 'detail' => $stmt->error]);
    }
    if ($mysqli->affected_rows === 0) {
        json_response(404, ['error' => 'Benutzer nicht im Papierkorb gefunden.']);
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'purge-user') {
    $targetUser = trim((string)($input['username'] ?? ''));
    if ($targetUser === '') {
        json_response(400, ['error' => 'Benutzername fehlt.']);
    }

    $delSess = $mysqli->prepare("DELETE FROM {$sessionsTable} WHERE LOWER(username) = LOWER(?)");
    if ($delSess) {
        $delSess->bind_param('s', $targetUser);
        $delSess->execute();
    }

    $stmt = $mysqli->prepare("DELETE FROM {$usersTable} WHERE LOWER(username) = LOWER(?) AND deleted_at IS NOT NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Benutzer konnte nicht endgueltig geloescht werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $targetUser);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Benutzer konnte nicht endgueltig geloescht werden.', 'detail' => $stmt->error]);
    }
    if ($mysqli->affected_rows === 0) {
        json_response(404, ['error' => 'Benutzer nicht im Papierkorb gefunden.']);
    }

    json_response(200, ['ok' => true]);
}

json_response(400, ['error' => 'Unbekannte Aktion.']);
