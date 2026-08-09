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

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(405, ['error' => 'Nur POST wird unterstuetzt.']);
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

$adminToken = trim((string)($_POST['adminToken'] ?? ''));
admin_auth_require_mysqli($mysqli, ['adminToken' => $adminToken]);

$deckId = preg_replace('/[^a-z0-9\-]/i', '-', (string)($_POST['deckId'] ?? ''));
if ($deckId === '') {
    $deckId = 'custom-deck';
}

if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
    json_response(400, ['error' => 'Keine Datei empfangen.']);
}

$file = $_FILES['image'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    json_response(400, ['error' => 'Upload fehlgeschlagen.']);
}

$tmpPath = (string)$file['tmp_name'];
$originalName = (string)$file['name'];
$ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
$allowed = ['jpg', 'jpeg', 'png', 'webp'];
if (!in_array($ext, $allowed, true)) {
    json_response(400, ['error' => 'Nur JPG, PNG und WEBP erlaubt.']);
}

$rootDir = dirname(__DIR__);
$targetDir = $rootDir . DIRECTORY_SEPARATOR . 'deck-images' . DIRECTORY_SEPARATOR . $deckId;
if (!is_dir($targetDir)) {
    mkdir($targetDir, 0775, true);
}

$baseName = pathinfo($originalName, PATHINFO_FILENAME);
$baseName = preg_replace('/[^a-z0-9\-]/i', '-', $baseName);
$baseName = trim($baseName, '-');
if ($baseName === '') {
    $baseName = 'card-image';
}

$filename = $baseName . '-' . time() . '.' . $ext;
$targetPath = $targetDir . DIRECTORY_SEPARATOR . $filename;

if (!move_uploaded_file($tmpPath, $targetPath)) {
    json_response(500, ['error' => 'Datei konnte nicht gespeichert werden.']);
}

$webPath = 'deck-images/' . $deckId . '/' . $filename;
json_response(200, ['ok' => true, 'path' => $webPath]);
