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
            '[TOPQ users-admin] %s in %s:%d',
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

$usersTable = (string)(
    $config['users_table'] ?? 'app_users'
);

$sessionsTable = (string)(
    $config['sessions_table'] ?? 'app_sessions'
);

foreach ([$usersTable, $sessionsTable] as $tableName) {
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

$adminSession = admin_auth_require_pdo(
    $db,
    $input
);

$adminUsername = (string)$adminSession['username'];

$action = strtolower(
    trim((string)($input['action'] ?? ''))
);

if ($action === 'list-users') {
    $stmt = $db->query(
        "SELECT
            username,
            role,
            created_at,
            updated_at
         FROM {$usersTable}
         WHERE deleted_at IS NULL
         ORDER BY created_at ASC"
    );

    $users = [];

    while ($row = $stmt->fetch()) {
        $users[] = [
            'username' => $row['username'],
            'role' => $row['role'],
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }

    json_response(200, [
        'ok' => true,
        'users' => $users,
    ]);
}

if ($action === 'list-deleted-users') {
    $stmt = $db->query(
        "SELECT
            username,
            role,
            created_at,
            updated_at,
            deleted_at
         FROM {$usersTable}
         WHERE deleted_at IS NOT NULL
         ORDER BY deleted_at DESC"
    );

    $users = [];

    while ($row = $stmt->fetch()) {
        $users[] = [
            'username' => $row['username'],
            'role' => $row['role'],
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
            'deletedAt' => $row['deleted_at'],
        ];
    }

    json_response(200, [
        'ok' => true,
        'users' => $users,
    ]);
}

if ($action === 'create-user') {
    $newUsername = trim(
        (string)($input['username'] ?? '')
    );

    $newPassword = (string)(
        $input['password'] ?? ''
    );

    $newRole = strtolower(
        trim((string)($input['role'] ?? 'player'))
    );

    if (!in_array($newRole, ['admin', 'player'], true)) {
        $newRole = 'player';
    }

    if (
        mb_strlen($newUsername) < 3
        || mb_strlen($newUsername) > 191
    ) {
        json_response(400, [
            'error' => 'Benutzername muss 3 bis 191 Zeichen haben.',
        ]);
    }

    if (mb_strlen($newPassword) < 4) {
        json_response(400, [
            'error' => 'Passwort muss mindestens 4 Zeichen haben.',
        ]);
    }

    $stmt = $db->prepare(
        "SELECT id
         FROM {$usersTable}
         WHERE LOWER(username) = LOWER(:username)
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $newUsername,
    ]);

    if ($stmt->fetch()) {
        json_response(409, [
            'error' => 'Der Benutzername ist bereits vergeben.',
        ]);
    }

    $hash = password_hash(
        $newPassword,
        PASSWORD_DEFAULT
    );

    if ($hash === false) {
        json_response(500, [
            'error' => 'Passwort konnte nicht gesichert werden.',
        ]);
    }

    try {
        $stmt = $db->prepare(
            "INSERT INTO {$usersTable}
                (
                    username,
                    password_hash,
                    role,
                    deleted_at
                )
             VALUES
                (
                    :username,
                    :password_hash,
                    :role,
                    NULL
                )"
        );

        $stmt->execute([
            ':username' => $newUsername,
            ':password_hash' => $hash,
            ':role' => $newRole,
        ]);
    } catch (PDOException $exception) {
        if ($exception->getCode() === '23505') {
            json_response(409, [
                'error' => 'Der Benutzername ist bereits vergeben.',
            ]);
        }

        throw $exception;
    }

    json_response(200, [
        'ok' => true,
    ]);
}

if ($action === 'set-role') {
    $targetUser = trim(
        (string)($input['username'] ?? '')
    );

    $newRole = strtolower(
        trim((string)($input['role'] ?? ''))
    );

    if ($targetUser === '') {
        json_response(400, [
            'error' => 'Benutzername fehlt.',
        ]);
    }

    if (!in_array($newRole, ['admin', 'player'], true)) {
        json_response(400, [
            'error' => 'Ungueltige Rolle. Erlaubt: admin, player.',
        ]);
    }

    if (
        mb_strtolower($targetUser, 'UTF-8')
        === mb_strtolower($adminUsername, 'UTF-8')
    ) {
        json_response(400, [
            'error' => 'Die eigene Rolle kann nicht veraendert werden.',
        ]);
    }

    $stmt = $db->prepare(
        "UPDATE {$usersTable}
         SET role = :role,
             updated_at = CURRENT_TIMESTAMP
         WHERE LOWER(username) = LOWER(:username)
           AND deleted_at IS NULL"
    );

    $stmt->execute([
        ':role' => $newRole,
        ':username' => $targetUser,
    ]);

    if ($stmt->rowCount() === 0) {
        json_response(404, [
            'error' => 'Benutzer nicht gefunden.',
        ]);
    }

    json_response(200, [
        'ok' => true,
    ]);
}

if ($action === 'delete-user') {
    $targetUser = trim(
        (string)($input['username'] ?? '')
    );

    if ($targetUser === '') {
        json_response(400, [
            'error' => 'Benutzername fehlt.',
        ]);
    }

    if (
        mb_strtolower($targetUser, 'UTF-8')
        === mb_strtolower($adminUsername, 'UTF-8')
    ) {
        json_response(400, [
            'error' => 'Der eigene Account kann nicht geloescht werden.',
        ]);
    }

    try {
        $db->beginTransaction();

        $stmt = $db->prepare(
            "UPDATE {$usersTable}
             SET deleted_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE LOWER(username) = LOWER(:username)
               AND deleted_at IS NULL"
        );

        $stmt->execute([
            ':username' => $targetUser,
        ]);

        if ($stmt->rowCount() === 0) {
            $db->rollBack();

            json_response(404, [
                'error' =>
                    'Benutzer nicht gefunden oder bereits geloescht.',
            ]);
        }

        $stmt = $db->prepare(
            "DELETE FROM {$sessionsTable}
             WHERE LOWER(username) = LOWER(:username)"
        );

        $stmt->execute([
            ':username' => $targetUser,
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

if ($action === 'restore-user') {
    $targetUser = trim(
        (string)($input['username'] ?? '')
    );

    if ($targetUser === '') {
        json_response(400, [
            'error' => 'Benutzername fehlt.',
        ]);
    }

    $stmt = $db->prepare(
        "UPDATE {$usersTable}
         SET deleted_at = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE LOWER(username) = LOWER(:username)
           AND deleted_at IS NOT NULL"
    );

    $stmt->execute([
        ':username' => $targetUser,
    ]);

    if ($stmt->rowCount() === 0) {
        json_response(404, [
            'error' => 'Benutzer nicht im Papierkorb gefunden.',
        ]);
    }

    json_response(200, [
        'ok' => true,
    ]);
}

if ($action === 'purge-user') {
    $targetUser = trim(
        (string)($input['username'] ?? '')
    );

    if ($targetUser === '') {
        json_response(400, [
            'error' => 'Benutzername fehlt.',
        ]);
    }

    if (
        mb_strtolower($targetUser, 'UTF-8')
        === mb_strtolower($adminUsername, 'UTF-8')
    ) {
        json_response(400, [
            'error' => 'Der eigene Account kann nicht geloescht werden.',
        ]);
    }

    try {
        $db->beginTransaction();

        $stmt = $db->prepare(
            "DELETE FROM {$sessionsTable}
             WHERE LOWER(username) = LOWER(:username)"
        );

        $stmt->execute([
            ':username' => $targetUser,
        ]);

        $stmt = $db->prepare(
            "DELETE FROM {$usersTable}
             WHERE LOWER(username) = LOWER(:username)
               AND deleted_at IS NOT NULL"
        );

        $stmt->execute([
            ':username' => $targetUser,
        ]);

        if ($stmt->rowCount() === 0) {
            $db->rollBack();

            json_response(404, [
                'error' => 'Benutzer nicht im Papierkorb gefunden.',
            ]);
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
