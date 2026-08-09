<?php
/**
 * Initial Setup Script für TOPQ Admin User
 * Aufruf: https://topq.1977.de/api/init-setup.php
 * 
 * Dieser Script erstellt den Standard-Admin-Benutzer, wenn die app_users Tabelle leer ist.
 * Aus Sicherheitsgründen sollte dieser Script nach der Einrichtung gelöscht werden.
 */

header('Content-Type: application/json; charset=utf-8');

$config = require __DIR__ . '/db-config.php';

$host = isset($config['host']) ? $config['host'] : 'localhost';
$port = isset($config['port']) ? (int)$config['port'] : 3306;
$socket = isset($config['socket']) ? $config['socket'] : null;
$database = isset($config['database']) ? $config['database'] : '';
$username = isset($config['username']) ? $config['username'] : '';
$password = isset($config['password']) ? $config['password'] : '';
$usersTable = isset($config['users_table']) ? $config['users_table'] : 'app_users';

if ($database === '' || $username === '') {
    http_response_code(500);
    echo json_encode(['error' => 'Datenbank-Konfiguration ist unvollständig.']);
    exit;
}

$mysqli = mysqli_init();
if ($mysqli === false) {
    http_response_code(500);
    echo json_encode(['error' => 'mysqli konnte nicht initialisiert werden.']);
    exit;
}

@$mysqli->real_connect($host, $username, $password, $database, $port, $socket ?: null);
if ($mysqli->connect_errno) {
    http_response_code(500);
    echo json_encode([
        'error' => 'Datenbank-Verbindung fehlgeschlagen.',
        'detail' => $mysqli->connect_error,
    ]);
    exit;
}

$mysqli->set_charset('utf8mb4');

// Check if users table exists and is empty
$checkStmt = $mysqli->prepare("SELECT COUNT(*) AS cnt FROM {$usersTable} WHERE deleted_at IS NULL");
if (!$checkStmt) {
    http_response_code(500);
    echo json_encode(['error' => 'Datenbankfehler: ' . $mysqli->error]);
    exit;
}

$checkStmt->execute();
$result = $checkStmt->get_result();
$row = $result ? $result->fetch_assoc() : null;
$userCount = (int)($row['cnt'] ?? 0);

if ($userCount > 0) {
    http_response_code(200);
    echo json_encode([
        'ok' => false,
        'message' => 'Es existieren bereits ' . $userCount . ' Benutzer in der Datenbank. Setup nicht nötig.'
    ]);
    exit;
}

// Create default admin user
$adminUsername = 'Itschi';
$adminPassword = 'Itschi';
$adminHash = password_hash($adminPassword, PASSWORD_DEFAULT);

$insertStmt = $mysqli->prepare("INSERT INTO {$usersTable} (username, password_hash, role) VALUES (?, ?, 'admin')");
if (!$insertStmt) {
    http_response_code(500);
    echo json_encode(['error' => 'Insert-Statement konnte nicht vorbereitet werden: ' . $mysqli->error]);
    exit;
}

$insertStmt->bind_param('ss', $adminUsername, $adminHash);
if (!$insertStmt->execute()) {
    http_response_code(500);
    echo json_encode(['error' => 'Admin-Benutzer konnte nicht erstellt werden: ' . $insertStmt->error]);
    exit;
}

http_response_code(200);
echo json_encode([
    'ok' => true,
    'message' => 'Admin-Benutzer erfolgreich erstellt!',
    'username' => $adminUsername,
    'password' => $adminPassword,
    'note' => 'Bitte ändern Sie das Passwort nach dem ersten Login!'
]);
