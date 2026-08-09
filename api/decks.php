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
        sprintf(
            '[TOPQ decks] %s in %s:%d',
            $exception->getMessage(),
            $exception->getFile(),
            $exception->getLine()
        )
    );

    json_response(500, [
        'error' => 'Unerwarteter Serverfehler.',
    ]);
});

set_error_handler(
    function (
        int $severity,
        string $message,
        string $file,
        int $line
    ): never {
        throw new ErrorException(
            $message,
            0,
            $severity,
            $file,
            $line
        );
    }
);

require_once __DIR__ . '/admin-auth.php';

$config = require __DIR__ . '/db-config.php';

$table = (string)($config['table'] ?? 'custom_decks');
$versionsTable = (string)(
    $config['versions_table'] ?? 'custom_decks_versions'
);

foreach ([$table, $versionsTable] as $tableName) {
    if (!preg_match('/^[A-Za-z0-9_]+$/', $tableName)) {
        json_response(500, [
            'error' => 'Tabellenkonfiguration ist ungueltig.',
        ]);
    }
}

$db = topq_db();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

/*
 * Oeffentliche Deck-Liste
 */
if ($method === 'GET') {
    $stmt = $db->query(
        "SELECT payload
         FROM {$table}
         WHERE deleted_at IS NULL
         ORDER BY updated_at DESC"
    );

    $decks = [];

    while ($row = $stmt->fetch()) {
        $decoded = json_decode(
            (string)$row['payload'],
            true
        );

        if (is_array($decoded)) {
            $decks[] = $decoded;
        }
    }

    json_response(200, [
        'decks' => $decks,
    ]);
}

if ($method !== 'POST') {
    json_response(405, [
        'error' => 'Nur GET und POST werden unterstuetzt.',
    ]);
}

$raw = file_get_contents('php://input');

$input = json_decode(
    $raw !== false && $raw !== ''
        ? $raw
        : '{}',
    true
);

if (!is_array($input)) {
    json_response(400, [
        'error' => 'Ungueltiges JSON.',
    ]);
}

$action = strtolower(
    trim((string)($input['action'] ?? ''))
);

/*
 * Deck anlegen oder aktualisieren
 */
if ($action === 'upsert') {
    $admin = admin_auth_require_pdo($db, $input);

    $deck = $input['deck'] ?? null;

    if (
        !is_array($deck)
        || !isset($deck['id'])
        || !is_string($deck['id'])
    ) {
        json_response(400, [
            'error' => 'Ungueltige Deck-Daten.',
        ]);
    }

    $deckId = trim($deck['id']);

    if ($deckId === '') {
        json_response(400, [
            'error' => 'Deck-ID fehlt.',
        ]);
    }

    if (mb_strlen($deckId) > 191) {
        json_response(400, [
            'error' => 'Deck-ID ist zu lang.',
        ]);
    }

    $payload = json_encode(
        $deck,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );

    if ($payload === false) {
        json_response(400, [
            'error' => 'Deck konnte nicht serialisiert werden.',
        ]);
    }

    $note = trim(
        (string)($input['note'] ?? '')
    );

    if (mb_strlen($note) > 191) {
        $note = mb_substr($note, 0, 191);
    }

    try {
        $db->beginTransaction();

        $stmt = $db->prepare(
            "INSERT INTO {$table}
                (
                    id,
                    payload,
                    deleted_at,
                    updated_at
                )
             VALUES
                (
                    :id,
                    :payload,
                    NULL,
                    CURRENT_TIMESTAMP
                )
             ON CONFLICT (id)
             DO UPDATE SET
                payload = EXCLUDED.payload,
                deleted_at = NULL,
                updated_at = CURRENT_TIMESTAMP"
        );

        $stmt->execute([
            ':id' => $deckId,
            ':payload' => $payload,
        ]);

        $stmt = $db->prepare(
            "INSERT INTO {$versionsTable}
                (
                    deck_id,
                    payload,
                    edited_by,
                    note
                )
             VALUES
                (
                    :deck_id,
                    :payload,
                    :edited_by,
                    :note
                )"
        );

        $stmt->execute([
            ':deck_id' => $deckId,
            ':payload' => $payload,
            ':edited_by' => $admin['username'],
            ':note' => $note !== '' ? $note : null,
        ]);

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }

    json_response(200, [
        'ok' => true,
    ]);
}

/*
 * Deck in Papierkorb verschieben
 */
if ($action === 'delete') {
    admin_auth_require_pdo($db, $input);

    $deckId = trim(
        (string)($input['id'] ?? '')
    );

    if ($deckId === '') {
        json_response(400, [
            'error' => 'Deck-ID fehlt.',
        ]);
    }

    $stmt = $db->prepare(
        "UPDATE {$table}
         SET deleted_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id
           AND deleted_at IS NULL"
    );

    $stmt->execute([
        ':id' => $deckId,
    ]);

    json_response(200, [
        'ok' => true,
    ]);
}

/*
 * Alle aktiven Decks in Papierkorb verschieben
 */
if ($action === 'clear') {
    admin_auth_require_pdo($db, $input);

    $db->exec(
        "UPDATE {$table}
         SET deleted_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE deleted_at IS NULL"
    );

    json_response(200, [
        'ok' => true,
    ]);
}

/*
 * Papierkorb anzeigen
 */
if ($action === 'list-trash') {
    admin_auth_require_pdo($db, $input);

    $stmt = $db->query(
        "SELECT id, payload, deleted_at
         FROM {$table}
         WHERE deleted_at IS NOT NULL
         ORDER BY deleted_at DESC"
    );

    $decks = [];

    while ($row = $stmt->fetch()) {
        $decoded = json_decode(
            (string)$row['payload'],
            true
        );

        if (!is_array($decoded)) {
            continue;
        }

        $decks[] = [
            'id' => $row['id'],
            'deletedAt' => $row['deleted_at'],
            'title' => (string)(
                $decoded['title'] ?? $row['id']
            ),
            'description' => (string)(
                $decoded['description'] ?? ''
            ),
        ];
    }

    json_response(200, [
        'ok' => true,
        'decks' => $decks,
    ]);
}

/*
 * Deck aus Papierkorb wiederherstellen
 */
if ($action === 'restore') {
    admin_auth_require_pdo($db, $input);

    $deckId = trim(
        (string)($input['id'] ?? '')
    );

    if ($deckId === '') {
        json_response(400, [
            'error' => 'Deck-ID fehlt.',
        ]);
    }

    $stmt = $db->prepare(
        "UPDATE {$table}
         SET deleted_at = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id
           AND deleted_at IS NOT NULL"
    );

    $stmt->execute([
        ':id' => $deckId,
    ]);

    json_response(200, [
        'ok' => true,
    ]);
}

/*
 * Deck endgueltig loeschen
 */
if ($action === 'purge') {
    admin_auth_require_pdo($db, $input);

    $deckId = trim(
        (string)($input['id'] ?? '')
    );

    if ($deckId === '') {
        json_response(400, [
            'error' => 'Deck-ID fehlt.',
        ]);
    }

    $stmt = $db->prepare(
        "DELETE FROM {$table}
         WHERE id = :id
           AND deleted_at IS NOT NULL"
    );

    $stmt->execute([
        ':id' => $deckId,
    ]);

    json_response(200, [
        'ok' => true,
    ]);
}

/*
 * Versionshistorie eines Decks
 */
if ($action === 'list-versions') {
    admin_auth_require_pdo($db, $input);

    $deckId = trim(
        (string)($input['id'] ?? '')
    );

    if ($deckId === '') {
        json_response(400, [
            'error' => 'Deck-ID fehlt.',
        ]);
    }

    $limit = (int)($input['limit'] ?? 20);
    $limit = max(1, min($limit, 100));

    /*
     * LIMIT kann hier sicher direkt eingesetzt werden,
     * weil der Wert vorher in Integer umgewandelt
     * und auf 1..100 begrenzt wurde.
     */
    $stmt = $db->prepare(
        "SELECT id,
                edited_by,
                note,
                created_at
         FROM {$versionsTable}
         WHERE deck_id = :deck_id
         ORDER BY id DESC
         LIMIT {$limit}"
    );

    $stmt->execute([
        ':deck_id' => $deckId,
    ]);

    $versions = [];

    while ($row = $stmt->fetch()) {
        $versions[] = [
            'versionId' => (int)$row['id'],
            'editedBy' => $row['edited_by'],
            'note' => $row['note'],
            'createdAt' => $row['created_at'],
        ];
    }

    json_response(200, [
        'ok' => true,
        'versions' => $versions,
    ]);
}

/*
 * Alte Deck-Version wiederherstellen
 */
if ($action === 'restore-version') {
    $admin = admin_auth_require_pdo($db, $input);

    $versionId = (int)(
        $input['versionId'] ?? 0
    );

    if ($versionId <= 0) {
        json_response(400, [
            'error' => 'versionId fehlt oder ist ungueltig.',
        ]);
    }

    $stmt = $db->prepare(
        "SELECT deck_id, payload
         FROM {$versionsTable}
         WHERE id = :id
         LIMIT 1"
    );

    $stmt->execute([
        ':id' => $versionId,
    ]);

    $version = $stmt->fetch();

    if (!$version) {
        json_response(404, [
            'error' => 'Version nicht gefunden.',
        ]);
    }

    $deckId = (string)$version['deck_id'];
    $payload = (string)$version['payload'];

    try {
        $db->beginTransaction();

        $stmt = $db->prepare(
            "INSERT INTO {$table}
                (
                    id,
                    payload,
                    deleted_at,
                    updated_at
                )
             VALUES
                (
                    :id,
                    :payload,
                    NULL,
                    CURRENT_TIMESTAMP
                )
             ON CONFLICT (id)
             DO UPDATE SET
                payload = EXCLUDED.payload,
                deleted_at = NULL,
                updated_at = CURRENT_TIMESTAMP"
        );

        $stmt->execute([
            ':id' => $deckId,
            ':payload' => $payload,
        ]);

        $note = 'Restore from version #' . $versionId;

        $stmt = $db->prepare(
            "INSERT INTO {$versionsTable}
                (
                    deck_id,
                    payload,
                    edited_by,
                    note
                )
             VALUES
                (
                    :deck_id,
                    :payload,
                    :edited_by,
                    :note
                )"
        );

        $stmt->execute([
            ':deck_id' => $deckId,
            ':payload' => $payload,
            ':edited_by' => $admin['username'],
            ':note' => $note,
        ]);

        $db->commit();
    } catch (Throwable $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $exception;
    }

    json_response(200, [
        'ok' => true,
        'deckId' => $deckId,
    ]);
}

json_response(400, [
    'error' => 'Unbekannte Aktion.',
]);
