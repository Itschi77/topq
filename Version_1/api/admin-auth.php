<?php

function admin_auth_require_mysqli($mysqli, $input)
{
    $sessionsTable = 'app_sessions';
    $adminToken = trim((string)($input['adminToken'] ?? ''));
    if ($adminToken === '' || !preg_match('/^[0-9a-f]{64}$/', $adminToken)) {
        json_response(401, ['error' => 'Kein gueltiger Admin-Token.']);
    }

    $mysqli->query("DELETE FROM {$sessionsTable} WHERE expires_at < NOW()");

    $sessStmt = $mysqli->prepare(
        "SELECT username, role FROM {$sessionsTable} WHERE token = ? AND expires_at > NOW() LIMIT 1"
    );
    if (!$sessStmt) {
        json_response(500, ['error' => 'Session-Validierung fehlgeschlagen.']);
    }

    $sessStmt->bind_param('s', $adminToken);
    if (!$sessStmt->execute()) {
        json_response(500, ['error' => 'Session-Validierung fehlgeschlagen.', 'detail' => $sessStmt->error]);
    }

    $sessResult = $sessStmt->get_result();
    $sessionRow = $sessResult ? $sessResult->fetch_assoc() : null;

    if (!$sessionRow || ($sessionRow['role'] ?? '') !== 'admin') {
        json_response(403, ['error' => 'Kein Adminzugriff.']);
    }

    return [
        'username' => (string)$sessionRow['username'],
        'token' => $adminToken,
    ];
}
