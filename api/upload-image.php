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
        '[TOPQ upload-image] ' . $exception->getMessage()
    );

    json_response(500, [
        'error' => 'Unerwarteter Serverfehler.',
    ]);
});

require_once __DIR__ . '/admin-auth.php';

require __DIR__ . '/db-config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_response(405, [
        'error' => 'Nur POST wird unterstuetzt.',
    ]);
}

$db = topq_db();

$adminToken = trim(
    (string)($_POST['adminToken'] ?? '')
);

admin_auth_require_pdo(
    $db,
    ['adminToken' => $adminToken]
);

$deckId = preg_replace(
    '/[^a-z0-9\-]/i',
    '-',
    (string)($_POST['deckId'] ?? '')
);

$deckId = trim((string)$deckId, '-');

if ($deckId === '') {
    $deckId = 'custom-deck';
}

if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
    json_response(400, [
        'error' => 'Keine Datei empfangen.',
    ]);
}

$file = $_FILES['image'];

if (
    ($file['error'] ?? UPLOAD_ERR_NO_FILE)
    !== UPLOAD_ERR_OK
) {
    json_response(400, [
        'error' => 'Upload fehlgeschlagen.',
    ]);
}

$fileSize = (int)($file['size'] ?? 0);

if ($fileSize <= 0 || $fileSize > 10 * 1024 * 1024) {
    json_response(400, [
        'error' => 'Bild darf maximal 10 MB gross sein.',
    ]);
}

$tmpPath = (string)$file['tmp_name'];

if (
    $tmpPath === ''
    || !is_uploaded_file($tmpPath)
) {
    json_response(400, [
        'error' => 'Ungueltige Upload-Datei.',
    ]);
}

$finfo = new finfo(FILEINFO_MIME_TYPE);

$mimeType = $finfo->file($tmpPath);

$mimeMap = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
];

if (
    $mimeType === false
    || !isset($mimeMap[$mimeType])
) {
    json_response(400, [
        'error' => 'Nur JPG, PNG und WEBP erlaubt.',
    ]);
}

/*
 * Zusätzlich prüfen, ob PHP die Datei tatsächlich
 * als Bild lesen kann.
 */
$imageInfo = @getimagesize($tmpPath);

if ($imageInfo === false) {
    json_response(400, [
        'error' => 'Die hochgeladene Datei ist kein gueltiges Bild.',
    ]);
}

$extension = $mimeMap[$mimeType];

$rootDir = dirname(__DIR__);

$targetDir =
    $rootDir
    . DIRECTORY_SEPARATOR
    . 'deck-images'
    . DIRECTORY_SEPARATOR
    . $deckId;

if (
    !is_dir($targetDir)
    && !mkdir($targetDir, 0775, true)
    && !is_dir($targetDir)
) {
    json_response(500, [
        'error' => 'Upload-Verzeichnis konnte nicht erstellt werden.',
    ]);
}

$originalName = (string)(
    $file['name'] ?? 'card-image'
);

$baseName = pathinfo(
    $originalName,
    PATHINFO_FILENAME
);

$baseName = preg_replace(
    '/[^a-z0-9\-]/i',
    '-',
    $baseName
);

$baseName = trim(
    (string)$baseName,
    '-'
);

if ($baseName === '') {
    $baseName = 'card-image';
}

$filename =
    $baseName
    . '-'
    . bin2hex(random_bytes(6))
    . '.'
    . $extension;

$targetPath =
    $targetDir
    . DIRECTORY_SEPARATOR
    . $filename;

if (!move_uploaded_file($tmpPath, $targetPath)) {
    json_response(500, [
        'error' => 'Datei konnte nicht gespeichert werden.',
    ]);
}

@chmod($targetPath, 0664);

$webPath =
    'deck-images/'
    . $deckId
    . '/'
    . $filename;

json_response(200, [
    'ok' => true,
    'path' => $webPath,
]);
