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
        '[TOPQ admin-backup] ' . $exception->getMessage()
    );

    json_response(500, [
        'error' => 'Unerwarteter Serverfehler.',
    ]);
});

require_once __DIR__ . '/admin-auth.php';

$config = require __DIR__ . '/db-config.php';

$usersTable = (string)(
    $config['users_table'] ?? 'app_users'
);

$decksTable = (string)(
    $config['table'] ?? 'custom_decks'
);

$savesTable = (string)(
    $config['saves_table'] ?? 'saved_games'
);

$logsTable = (string)(
    $config['logs_table'] ?? 'game_logs'
);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_response(405, [
        'error' => 'Nur POST wird unterstuetzt.',
    ]);
}

$raw = file_get_contents('php://input');

$input = json_decode(
    $raw !== false && $raw !== '' ? $raw : '{}',
    true
);

if (!is_array($input)) {
    json_response(400, [
        'error' => 'Ungueltiges JSON.',
    ]);
}

$db = topq_db();

admin_auth_require_pdo($db, $input);

$action = strtolower(
    trim((string)($input['action'] ?? 'export'))
);

if ($action === 'export') {
    $backup = [
        'exportedAt' => date('c'),
        'users' => [],
        'decks' => [],
        'saves' => [],
        'logs' => [],
    ];

    $stmt = $db->query(
        "SELECT
            username,
            role,
            created_at,
            updated_at,
            deleted_at
         FROM {$usersTable}"
    );

    $backup['users'] = $stmt->fetchAll();

    $stmt = $db->query(
        "SELECT
            id,
            payload,
            deleted_at,
            updated_at
         FROM {$decksTable}"
    );

    while ($row = $stmt->fetch()) {
        $decoded = json_decode(
            (string)$row['payload'],
            true
        );

        $backup['decks'][] = [
            'id' => $row['id'],
            'payload' => is_array($decoded) ? $decoded : null,
            'deleted_at' => $row['deleted_at'],
            'updated_at' => $row['updated_at'],
        ];
    }

    $stmt = $db->query(
        "SELECT
            user_key,
            payload,
            updated_at
         FROM {$savesTable}"
    );

    while ($row = $stmt->fetch()) {
        $decoded = json_decode(
            (string)$row['payload'],
            true
        );

        $backup['saves'][] = [
            'user_key' => $row['user_key'],
            'payload' => is_array($decoded) ? $decoded : [],
            'updated_at' => $row['updated_at'],
        ];
    }

    $stmt = $db->query(
        "SELECT
            user_key,
            event_type,
            payload,
            created_at
         FROM {$logsTable}
         ORDER BY id DESC
         LIMIT 5000"
    );

    while ($row = $stmt->fetch()) {
        $decoded = json_decode(
            (string)$row['payload'],
            true
        );

        $backup['logs'][] = [
            'user_key' => $row['user_key'],
            'event_type' => $row['event_type'],
            'payload' => is_array($decoded) ? $decoded : null,
            'created_at' => $row['created_at'],
        ];
    }

    json_response(200, [
        'ok' => true,
        'backup' => $backup,
    ]);
}

if ($action === 'import') {
    $backup = $input['backup'] ?? null;

    if (!is_array($backup)) {
        json_response(400, [
            'error' => 'backup fehlt oder ist ungueltig.',
        ]);
    }

    try {
        $db->beginTransaction();

        if (
            isset($backup['decks'])
            && is_array($backup['decks'])
        ) {
            $stmt = $db->prepare(
                "INSERT INTO {$decksTable}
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

            foreach ($backup['decks'] as $deckRow) {
                if (!is_array($deckRow)) {
                    continue;
                }

                $id = trim(
                    (string)($deckRow['id'] ?? '')
                );

                $payload =
                    $deckRow['payload'] ?? null;

                if (
                    $id === ''
                    || !is_array($payload)
                ) {
                    continue;
                }

                $payloadJson = json_encode(
                    $payload,
                    JSON_UNESCAPED_UNICODE
                    | JSON_UNESCAPED_SLASHES
                );

                if ($payloadJson === false) {
                    continue;
                }

                $stmt->execute([
                    ':id' => $id,
                    ':payload' => $payloadJson,
                ]);
            }
        }

        if (
            isset($backup['saves'])
            && is_array($backup['saves'])
        ) {
            $stmt = $db->prepare(
                "INSERT INTO {$savesTable}
                    (
                        user_key,
                        payload,
                        updated_at
                    )
                 VALUES
                    (
                        :user_key,
                        :payload,
                        CURRENT_TIMESTAMP
                    )
                 ON CONFLICT (user_key)
                 DO UPDATE SET
                    payload = EXCLUDED.payload,
                    updated_at = CURRENT_TIMESTAMP"
            );

            foreach ($backup['saves'] as $saveRow) {
                if (!is_array($saveRow)) {
                    continue;
                }

                $userKey = mb_strtolower(
                    trim(
                        (string)($saveRow['user_key'] ?? '')
                    ),
                    'UTF-8'
                );

                $payload =
                    $saveRow['payload'] ?? [];

                if (
                    $userKey === ''
                    || !is_array($payload)
                ) {
                    continue;
                }

                $payloadJson = json_encode(
                    $payload,
                    JSON_UNESCAPED_UNICODE
                    | JSON_UNESCAPED_SLASHES
                );

                if ($payloadJson === false) {
                    continue;
                }

                $stmt->execute([
                    ':user_key' => $userKey,
                    ':payload' => $payloadJson,
                ]);
            }
        }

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

json_response(400, [
    'error' => 'Unbekannte Aktion.',
]);
