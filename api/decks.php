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

$host = isset($config['host']) ? $config['host'] : '127.0.0.1';
$port = isset($config['port']) ? (int)$config['port'] : 3306;
$socket = isset($config['socket']) ? $config['socket'] : null;
$database = isset($config['database']) ? $config['database'] : '';
$username = isset($config['username']) ? $config['username'] : '';
$password = isset($config['password']) ? $config['password'] : '';
$table = isset($config['table']) ? $config['table'] : 'custom_decks';
$versionsTable = $table . '_versions';

if ($database === '' || $username === '') {
    json_response(500, ['error' => 'Datenbank-Konfiguration ist unvollstaendig.']);
}
if (!preg_match('/^[A-Za-z0-9_]+$/', $table) || !preg_match('/^[A-Za-z0-9_]+$/', $versionsTable)) {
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

$createSql = "
CREATE TABLE IF NOT EXISTS {$table} (
    id VARCHAR(191) PRIMARY KEY,
    payload LONGTEXT NOT NULL,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_deleted (deleted_at),
    KEY idx_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

$createVersionsSql = "
CREATE TABLE IF NOT EXISTS {$versionsTable} (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    deck_id VARCHAR(191) NOT NULL,
    payload LONGTEXT NOT NULL,
    edited_by VARCHAR(191) NOT NULL,
    note VARCHAR(191) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_deck_created (deck_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";

if (!$mysqli->query($createSql) || !$mysqli->query($createVersionsSql)) {
    json_response(500, [
        'error' => 'Tabellen konnten nicht vorbereitet werden.',
        'detail' => $mysqli->error,
    ]);
}

// Migrate existing tables created without deleted_at
$checkDecksCol = $mysqli->query(
    "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = '{$table}'
       AND COLUMN_NAME = 'deleted_at'
     LIMIT 1"
);
if ($checkDecksCol && $checkDecksCol->num_rows === 0) {
    $mysqli->query("ALTER TABLE {$table} ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL");
}

$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';

if ($method === 'GET') {
    $result = $mysqli->query("SELECT payload FROM {$table} WHERE deleted_at IS NULL ORDER BY updated_at DESC");
    if (!$result) {
        json_response(500, ['error' => 'Decks konnten nicht geladen werden.', 'detail' => $mysqli->error]);
    }

    $decks = [];
    while ($row = $result->fetch_assoc()) {
        $decoded = json_decode($row['payload'], true);
        if (is_array($decoded)) {
            $decks[] = $decoded;
        }
    }

    json_response(200, ['decks' => $decks]);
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

if ($action === 'upsert') {
    $admin = admin_auth_require_mysqli($mysqli, $input);
    $deck = isset($input['deck']) ? $input['deck'] : null;
    if (!is_array($deck) || !isset($deck['id']) || !is_string($deck['id'])) {
        json_response(400, ['error' => 'Ungueltige Deck-Daten.']);
    }

    $deckId = trim($deck['id']);
    if ($deckId === '') {
        json_response(400, ['error' => 'Deck-ID fehlt.']);
    }

    $payload = json_encode($deck, JSON_UNESCAPED_UNICODE);
    if ($payload === false) {
        json_response(400, ['error' => 'Deck konnte nicht serialisiert werden.']);
    }

    $sql = "
        INSERT INTO {$table} (id, payload, deleted_at, updated_at)
        VALUES (?, ?, NULL, NOW())
        ON DUPLICATE KEY UPDATE
            payload = VALUES(payload),
            deleted_at = NULL,
            updated_at = NOW()
    ";

    $stmt = $mysqli->prepare($sql);
    if (!$stmt) {
        json_response(500, ['error' => 'Deck konnte nicht gespeichert werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('ss', $deckId, $payload);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Deck konnte nicht gespeichert werden.', 'detail' => $stmt->error]);
    }

    $note = trim((string)($input['note'] ?? ''));
    $versionStmt = $mysqli->prepare(
        "INSERT INTO {$versionsTable} (deck_id, payload, edited_by, note) VALUES (?, ?, ?, ?)"
    );
    if ($versionStmt) {
        $editedBy = $admin['username'];
        $versionStmt->bind_param('ssss', $deckId, $payload, $editedBy, $note);
        $versionStmt->execute();
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'delete') {
    admin_auth_require_mysqli($mysqli, $input);
    $deckId = trim((string)($input['id'] ?? ''));
    if ($deckId === '') {
        json_response(400, ['error' => 'Deck-ID fehlt.']);
    }

    $stmt = $mysqli->prepare("UPDATE {$table} SET deleted_at = NOW(), updated_at = NOW() WHERE id = ? AND deleted_at IS NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Deck konnte nicht geloescht werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $deckId);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Deck konnte nicht geloescht werden.', 'detail' => $stmt->error]);
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'clear') {
    admin_auth_require_mysqli($mysqli, $input);
    if (!$mysqli->query("UPDATE {$table} SET deleted_at = NOW(), updated_at = NOW() WHERE deleted_at IS NULL")) {
        json_response(500, ['error' => 'Decks konnten nicht geloescht werden.', 'detail' => $mysqli->error]);
    }
    json_response(200, ['ok' => true]);
}

if ($action === 'list-trash') {
    admin_auth_require_mysqli($mysqli, $input);
    $result = $mysqli->query("SELECT id, payload, deleted_at FROM {$table} WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC");
    if (!$result) {
        json_response(500, ['error' => 'Papierkorb konnte nicht geladen werden.', 'detail' => $mysqli->error]);
    }

    $decks = [];
    while ($row = $result->fetch_assoc()) {
        $decoded = json_decode($row['payload'], true);
        if (is_array($decoded)) {
            $decks[] = [
                'id' => $row['id'],
                'deletedAt' => $row['deleted_at'],
                'title' => (string)($decoded['title'] ?? $row['id']),
                'description' => (string)($decoded['description'] ?? ''),
            ];
        }
    }

    json_response(200, ['ok' => true, 'decks' => $decks]);
}

if ($action === 'restore') {
    admin_auth_require_mysqli($mysqli, $input);
    $deckId = trim((string)($input['id'] ?? ''));
    if ($deckId === '') {
        json_response(400, ['error' => 'Deck-ID fehlt.']);
    }

    $stmt = $mysqli->prepare("UPDATE {$table} SET deleted_at = NULL, updated_at = NOW() WHERE id = ? AND deleted_at IS NOT NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Deck konnte nicht wiederhergestellt werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $deckId);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Deck konnte nicht wiederhergestellt werden.', 'detail' => $stmt->error]);
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'purge') {
    admin_auth_require_mysqli($mysqli, $input);
    $deckId = trim((string)($input['id'] ?? ''));
    if ($deckId === '') {
        json_response(400, ['error' => 'Deck-ID fehlt.']);
    }

    $stmt = $mysqli->prepare("DELETE FROM {$table} WHERE id = ? AND deleted_at IS NOT NULL");
    if (!$stmt) {
        json_response(500, ['error' => 'Deck konnte nicht endgueltig geloescht werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('s', $deckId);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Deck konnte nicht endgueltig geloescht werden.', 'detail' => $stmt->error]);
    }

    json_response(200, ['ok' => true]);
}

if ($action === 'list-versions') {
    admin_auth_require_mysqli($mysqli, $input);
    $deckId = trim((string)($input['id'] ?? ''));
    if ($deckId === '') {
        json_response(400, ['error' => 'Deck-ID fehlt.']);
    }

    $limit = (int)($input['limit'] ?? 20);
    $limit = max(1, min($limit, 100));

    $stmt = $mysqli->prepare("SELECT id, edited_by, note, created_at FROM {$versionsTable} WHERE deck_id = ? ORDER BY id DESC LIMIT ?");
    if (!$stmt) {
        json_response(500, ['error' => 'Versionen konnten nicht geladen werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('si', $deckId, $limit);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Versionen konnten nicht geladen werden.', 'detail' => $stmt->error]);
    }

    $result = $stmt->get_result();
    $versions = [];
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $versions[] = [
                'versionId' => (int)$row['id'],
                'editedBy' => $row['edited_by'],
                'note' => $row['note'],
                'createdAt' => $row['created_at'],
            ];
        }
    }

    json_response(200, ['ok' => true, 'versions' => $versions]);
}

if ($action === 'restore-version') {
    $admin = admin_auth_require_mysqli($mysqli, $input);
    $versionId = (int)($input['versionId'] ?? 0);
    if ($versionId <= 0) {
        json_response(400, ['error' => 'versionId fehlt oder ist ungueltig.']);
    }

    $stmt = $mysqli->prepare("SELECT deck_id, payload FROM {$versionsTable} WHERE id = ? LIMIT 1");
    if (!$stmt) {
        json_response(500, ['error' => 'Version konnte nicht geladen werden.', 'detail' => $mysqli->error]);
    }
    $stmt->bind_param('i', $versionId);
    if (!$stmt->execute()) {
        json_response(500, ['error' => 'Version konnte nicht geladen werden.', 'detail' => $stmt->error]);
    }

    $result = $stmt->get_result();
    $row = $result ? $result->fetch_assoc() : null;
    if (!$row) {
        json_response(404, ['error' => 'Version nicht gefunden.']);
    }

    $deckId = $row['deck_id'];
    $payload = $row['payload'];

    $upsert = $mysqli->prepare(
        "INSERT INTO {$table} (id, payload, deleted_at, updated_at)
         VALUES (?, ?, NULL, NOW())
         ON DUPLICATE KEY UPDATE payload = VALUES(payload), deleted_at = NULL, updated_at = NOW()"
    );
    if (!$upsert) {
        json_response(500, ['error' => 'Version konnte nicht wiederhergestellt werden.', 'detail' => $mysqli->error]);
    }
    $upsert->bind_param('ss', $deckId, $payload);
    if (!$upsert->execute()) {
        json_response(500, ['error' => 'Version konnte nicht wiederhergestellt werden.', 'detail' => $upsert->error]);
    }

    $note = 'Restore from version #' . $versionId;
    $versionStmt = $mysqli->prepare(
        "INSERT INTO {$versionsTable} (deck_id, payload, edited_by, note) VALUES (?, ?, ?, ?)"
    );
    if ($versionStmt) {
        $editedBy = $admin['username'];
        $versionStmt->bind_param('ssss', $deckId, $payload, $editedBy, $note);
        $versionStmt->execute();
    }

    json_response(200, ['ok' => true, 'deckId' => $deckId]);
}

json_response(400, ['error' => 'Unbekannte Aktion.']);
