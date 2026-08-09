<?php
header('Content-Type: application/json; charset=utf-8');

function json_response($statusCode, $payload)
{
    http_response_code($statusCode);
    echo json_encode($payload);
    exit;
}

function get_client_ip()
{
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0.0.0.0';
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

function generate_session_token()
{
    return bin2hex(random_bytes(32));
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

$config = require __DIR__ . '/db-config.php';

$host = isset($config['host']) ? $config['host'] : 'localhost';
$port = isset($config['port']) ? (int)$config['port'] : 3306;
$socket = isset($config['socket']) ? $config['socket'] : null;
$database = isset($config['database']) ? $config['database'] : '';
$username = isset($config['username']) ? $config['username'] : '';
$password = isset($config['password']) ? $config['password'] : '';
$usersTable = isset($config['users_table']) ? $config['users_table'] : 'app_users';
$sessionsTable = 'app_sessions';
$attemptsTable = 'login_attempts';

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

$createUsersSql = "
CREATE TABLE IF NOT EXISTS {$usersTable} (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(191) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'player') NOT NULL DEFAULT 'player',
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

if (!$mysqli->query($createUsersSql)) {
    json_response(500, [
        'error' => 'Benutzer-Tabelle konnte nicht vorbereitet werden.',
        'detail' => $mysqli->error,
    ]);
}

// Migrate existing tables that were created without deleted_at
$checkCol = $mysqli->query(
    "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = '{$usersTable}'
       AND COLUMN_NAME = 'deleted_at'
     LIMIT 1"
);
if ($checkCol && $checkCol->num_rows === 0) {
    $mysqli->query("ALTER TABLE {$usersTable} ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL");
}

$createSessionsSql = "
CREATE TABLE IF NOT EXISTS {$sessionsTable} (
    token CHAR(64) PRIMARY KEY,
    username VARCHAR(191) NOT NULL,
    role ENUM('admin', 'player') NOT NULL DEFAULT 'player',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    KEY idx_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

$createAttemptsSql = "
CREATE TABLE IF NOT EXISTS {$attemptsTable} (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ip_address VARCHAR(45) NOT NULL,
    attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_ip_time (ip_address, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

if (!$mysqli->query($createSessionsSql)) {
    json_response(500, [
        'error' => 'Sessions-Tabelle konnte nicht vorbereitet werden.',
        'detail' => $mysqli->error,
    ]);
}

if (!$mysqli->query($createAttemptsSql)) {
    json_response(500, [
        'error' => 'Rate-Limiting-Tabelle konnte nicht vorbereitet werden.',
        'detail' => $mysqli->error,
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
    $debug = strtolower(trim((string)($_GET['debug'] ?? '')));
    if ($debug === 'status') {
        $countResult = $mysqli->query("SELECT COUNT(*) AS total FROM {$usersTable}");
        $totalUsers = 0;
        if ($countResult) {
            $countRow = $countResult->fetch_assoc();
            $totalUsers = (int)($countRow['total'] ?? 0);
        }
        $activeSessions = 0;
        $sessResult = $mysqli->query("SELECT COUNT(*) AS total FROM {$sessionsTable} WHERE expires_at > NOW()");
        if ($sessResult) {
            $sessRow = $sessResult->fetch_assoc();
            $activeSessions = (int)($sessRow['total'] ?? 0);
        }
        json_response(200, [
            'ok' => true,
            'database' => $database,
            'usersTable' => $usersTable,
            'totalUsers' => $totalUsers,
            'activeSessions' => $activeSessions,
        ]);
    }

    json_response(405, ['error' => 'Nur POST wird unterstuetzt.']);
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(405, ['error' => 'Nur POST wird unterstuetzt.']);
}

$raw = file_get_contents('php://input');
$input = json_decode($raw ? $raw : '{}', true);
if (!is_array($input)) {
    json_response(400, ['error' => 'Ungueltiges JSON.']);
}

$action = strtolower(trim((string)($input['action'] ?? '')));

// --- validate-session (no credentials required) ---
if ($action === 'validate-session') {
    $token = trim((string)($input['token'] ?? ''));
    if ($token === '' || !preg_match('/^[0-9a-f]{64}$/', $token)) {
        json_response(401, ['error' => 'Ungueltige oder abgelaufene Sitzung.']);
    }
    $mysqli->query("DELETE FROM {$sessionsTable} WHERE expires_at < NOW()");
    $sessStmt = $mysqli->prepare("SELECT username, role FROM {$sessionsTable} WHERE token = ? AND expires_at > NOW() LIMIT 1");
    if (!$sessStmt) {
        json_response(500, ['error' => 'Session-Validierung fehlgeschlagen.']);
    }
    $sessStmt->bind_param('s', $token);
    $sessStmt->execute();
    $sessResult = $sessStmt->get_result();
    $sessRow = $sessResult ? $sessResult->fetch_assoc() : null;
    if (!$sessRow) {
        json_response(401, ['error' => 'Ungueltige oder abgelaufene Sitzung.']);
    }
    json_response(200, [
        'ok' => true,
        'user' => [
            'username' => $sessRow['username'],
            'role' => $sessRow['role'],
        ],
    ]);
}

// --- logout ---
if ($action === 'logout') {
    $token = trim((string)($input['token'] ?? ''));
    if ($token !== '' && preg_match('/^[0-9a-f]{64}$/', $token)) {
        $delStmt = $mysqli->prepare("DELETE FROM {$sessionsTable} WHERE token = ?");
        if ($delStmt) {
            $delStmt->bind_param('s', $token);
            $delStmt->execute();
        }
    }
    json_response(200, ['ok' => true]);
}

$usernameInput = trim((string)($input['username'] ?? ''));
$passwordInput = (string)($input['password'] ?? '');

// --- change-password ---
if ($action === 'change-password') {
    $newPassword = (string)($input['newPassword'] ?? '');
    if ($usernameInput === '' || $passwordInput === '' || $newPassword === '') {
        json_response(400, ['error' => 'Benutzername, aktuelles Passwort und neues Passwort sind erforderlich.']);
    }
    if (mb_strlen($newPassword) < 4) {
        json_response(400, ['error' => 'Neues Passwort muss mindestens 4 Zeichen haben.']);
    }
    $stmt = $mysqli->prepare("SELECT password_hash FROM {$usersTable} WHERE LOWER(username) = LOWER(?) LIMIT 1");
    if (!$stmt) {
        json_response(500, ['error' => 'Passwortaenderung fehlgeschlagen.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $usernameInput);
    $stmt->execute();
    $result = $stmt->get_result();
    $row = $result ? $result->fetch_assoc() : null;
    if (!$row || !password_verify($passwordInput, $row['password_hash'])) {
        json_response(401, ['error' => 'Aktuelles Passwort ist falsch.']);
    }
    $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
    if ($newHash === false) {
        json_response(500, ['error' => 'Passwort konnte nicht gesichert werden.']);
    }
    $updateStmt = $mysqli->prepare("UPDATE {$usersTable} SET password_hash = ? WHERE LOWER(username) = LOWER(?)");
    if (!$updateStmt) {
        json_response(500, ['error' => 'Passwortaenderung fehlgeschlagen.', 'detail' => $mysqli->error]);
    }
    $updateStmt->bind_param('ss', $newHash, $usernameInput);
    if (!$updateStmt->execute()) {
        json_response(500, ['error' => 'Passwortaenderung fehlgeschlagen.', 'detail' => $updateStmt->error]);
    }
    json_response(200, ['ok' => true]);
}

if ($usernameInput === '' || $passwordInput === '') {
    json_response(400, ['error' => 'Benutzername und Passwort sind erforderlich.']);
}

// --- login ---
if ($action === 'login') {
    $clientIp = get_client_ip();

    // Rate limiting: max 5 failed attempts per IP per 15 minutes
    $mysqli->query("DELETE FROM {$attemptsTable} WHERE attempted_at < DATE_SUB(NOW(), INTERVAL 15 MINUTE)");
    $countStmt = $mysqli->prepare("SELECT COUNT(*) AS cnt FROM {$attemptsTable} WHERE ip_address = ?");
    if ($countStmt) {
        $countStmt->bind_param('s', $clientIp);
        $countStmt->execute();
        $countResult = $countStmt->get_result();
        $countRow = $countResult ? $countResult->fetch_assoc() : null;
        if ($countRow && (int)$countRow['cnt'] >= 5) {
            json_response(429, ['error' => 'Zu viele fehlgeschlagene Login-Versuche. Bitte in 15 Minuten erneut versuchen.']);
        }
    }

    $stmt = $mysqli->prepare("SELECT username, password_hash, role FROM {$usersTable} WHERE LOWER(username) = LOWER(?) AND deleted_at IS NULL LIMIT 1");
    if (!$stmt) {
        json_response(500, ['error' => 'Login fehlgeschlagen.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $usernameInput);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Login fehlgeschlagen.', 'detail' => $stmt->error]);
    }
    $result = $stmt->get_result();
    $row = $result ? $result->fetch_assoc() : null;

    if (!$row || !password_verify($passwordInput, $row['password_hash'])) {
        $insStmt = $mysqli->prepare("INSERT INTO {$attemptsTable} (ip_address) VALUES (?)");
        if ($insStmt) {
            $insStmt->bind_param('s', $clientIp);
            $insStmt->execute();
        }
        json_response(401, ['error' => 'Login fehlgeschlagen. Bitte Benutzername und Passwort pruefen.']);
    }

    $delAttempts = $mysqli->prepare("DELETE FROM {$attemptsTable} WHERE ip_address = ?");
    if ($delAttempts) {
        $delAttempts->bind_param('s', $clientIp);
        $delAttempts->execute();
    }

    $role = $row['role'] === 'admin' ? 'admin' : 'player';
    $loggedInUsername = $row['username'];
    $sessionToken = generate_session_token();
    $insertSess = $mysqli->prepare(
        "INSERT INTO {$sessionsTable} (token, username, role, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))"
    );
    if ($insertSess) {
        $insertSess->bind_param('sss', $sessionToken, $loggedInUsername, $role);
        $insertSess->execute();
    }

    json_response(200, [
        'ok' => true,
        'user' => [
            'username' => $loggedInUsername,
            'role' => $role,
        ],
        'sessionToken' => $sessionToken,
    ]);
}

// --- register ---
if ($action === 'register') {
    if (mb_strlen($usernameInput) < 3) {
        json_response(400, ['error' => 'Benutzername muss mindestens 3 Zeichen haben.']);
    }
    if (mb_strlen($passwordInput) < 4) {
        json_response(400, ['error' => 'Passwort muss mindestens 4 Zeichen haben.']);
    }

    $checkStmt = $mysqli->prepare("SELECT id FROM {$usersTable} WHERE LOWER(username) = LOWER(?) AND deleted_at IS NULL LIMIT 1");
    if (!$checkStmt) {
        json_response(500, ['error' => 'Registrierung fehlgeschlagen.', 'detail' => $mysqli->error]);
    }
    $checkStmt->bind_param('s', $usernameInput);
    if (!$checkStmt->execute()) {
        json_response(500, ['error' => 'Registrierung fehlgeschlagen.', 'detail' => $checkStmt->error]);
    }
    $existing = $checkStmt->get_result();
    if ($existing && $existing->fetch_assoc()) {
        json_response(409, ['error' => 'Der Benutzername ist bereits vergeben.']);
    }

    $hash = password_hash($passwordInput, PASSWORD_DEFAULT);
    if ($hash === false) {
        json_response(500, ['error' => 'Passwort konnte nicht gesichert werden.']);
    }

    $insertStmt = $mysqli->prepare("INSERT INTO {$usersTable} (username, password_hash, role, deleted_at) VALUES (?, ?, 'player', NULL)");
    if (!$insertStmt) {
        json_response(500, ['error' => 'Registrierung fehlgeschlagen.', 'detail' => $mysqli->error]);
    }
    $insertStmt->bind_param('ss', $usernameInput, $hash);
    if (!$insertStmt->execute()) {
        json_response(500, ['error' => 'Registrierung fehlgeschlagen.', 'detail' => $insertStmt->error]);
    }

    $sessionToken = generate_session_token();
    $insertSess = $mysqli->prepare(
        "INSERT INTO {$sessionsTable} (token, username, role, expires_at) VALUES (?, ?, 'player', DATE_ADD(NOW(), INTERVAL 30 DAY))"
    );
    if ($insertSess) {
        $insertSess->bind_param('ss', $sessionToken, $usernameInput);
        $insertSess->execute();
    }

    json_response(200, [
        'ok' => true,
        'user' => [
            'username' => $usernameInput,
            'role' => 'player',
        ],
        'sessionToken' => $sessionToken,
    ]);
}

json_response(400, ['error' => 'Unbekannte Aktion.']);
