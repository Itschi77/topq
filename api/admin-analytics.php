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
            '[TOPQ admin-analytics] %s',
            $exception->getMessage()
        )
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

foreach (
    [
        $usersTable,
        $decksTable,
        $savesTable,
        $logsTable,
    ] as $tableName
) {
    if (!preg_match('/^[A-Za-z0-9_]+$/', $tableName)) {
        json_response(500, [
            'error' => 'Tabellenkonfiguration ist ungueltig.',
        ]);
    }
}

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

$users = (int)$db
    ->query(
        "SELECT COUNT(*)
         FROM {$usersTable}
         WHERE deleted_at IS NULL"
    )
    ->fetchColumn();

$decks = (int)$db
    ->query(
        "SELECT COUNT(*)
         FROM {$decksTable}
         WHERE deleted_at IS NULL"
    )
    ->fetchColumn();

$saves = (int)$db
    ->query(
        "SELECT COUNT(*)
         FROM {$savesTable}"
    )
    ->fetchColumn();

$logs = (int)$db
    ->query(
        "SELECT COUNT(*)
         FROM {$logsTable}"
    )
    ->fetchColumn();

$stmt = $db->query(
    "SELECT
        payload::jsonb ->> 'deckId' AS deck_id,
        COUNT(*) AS cnt
     FROM {$logsTable}
     WHERE event_type = 'game-finished'
       AND payload IS NOT NULL
       AND payload <> ''
     GROUP BY payload::jsonb ->> 'deckId'
     ORDER BY cnt DESC
     LIMIT 5"
);

$topDecks = [];

while ($row = $stmt->fetch()) {
    $deckId = (string)($row['deck_id'] ?? '');

    if ($deckId === '') {
        continue;
    }

    $topDecks[] = [
        'deckId' => $deckId,
        'count' => (int)$row['cnt'],
    ];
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
