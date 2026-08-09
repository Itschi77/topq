<?php

function admin_auth_require_pdo(PDO $db, array $input): array
{
    $sessionsTable = 'app_sessions';

    $adminToken = trim((string)($input['adminToken'] ?? ''));

    if ($adminToken === '' || !preg_match('/^[0-9a-f]{64}$/', $adminToken)) {
        json_response(401, [
            'error' => 'Kein gueltiger Admin-Token.',
        ]);
    }

    $db->exec(
        "DELETE FROM {$sessionsTable}
         WHERE expires_at < CURRENT_TIMESTAMP"
    );

    $stmt = $db->prepare(
        "SELECT username, role
         FROM {$sessionsTable}
         WHERE token = :token
           AND expires_at > CURRENT_TIMESTAMP
         LIMIT 1"
    );

    $stmt->execute([
        ':token' => $adminToken,
    ]);

    $session = $stmt->fetch();

    if (!$session || ($session['role'] ?? '') !== 'admin') {
        json_response(403, [
            'error' => 'Kein Adminzugriff.',
        ]);
    }

    return [
        'username' => (string)$session['username'],
        'token' => $adminToken,
    ];
}
