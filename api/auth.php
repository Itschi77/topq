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

function get_client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';

    return filter_var($ip, FILTER_VALIDATE_IP)
        ? $ip
        : '0.0.0.0';
}

function generate_session_token(): string
{
    return bin2hex(random_bytes(32));
}

set_exception_handler(function (Throwable $exception): void {
    error_log(
        sprintf(
            '[TOPQ] %s in %s:%d',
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

$config = require __DIR__ . '/db-config.php';

$database = (string)($config['database'] ?? 'topq');
$usersTable = (string)($config['users_table'] ?? 'app_users');
$sessionsTable = (string)($config['sessions_table'] ?? 'app_sessions');
$attemptsTable = (string)($config['attempts_table'] ?? 'login_attempts');

foreach (
    [
        $usersTable,
        $sessionsTable,
        $attemptsTable,
    ] as $tableName
) {
    if (!preg_match('/^[A-Za-z0-9_]+$/', $tableName)) {
        json_response(500, [
            'error' => 'Tabellenkonfiguration ist ungueltig.',
        ]);
    }
}

$db = topq_db();

/*
 * GET ist nur fuer den internen Status-Endpunkt vorgesehen.
 */
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
    $debug = strtolower(
        trim((string)($_GET['debug'] ?? ''))
    );

    if ($debug === 'status') {
        $totalUsers = (int)$db
            ->query(
                "SELECT COUNT(*)
                 FROM {$usersTable}
                 WHERE deleted_at IS NULL"
            )
            ->fetchColumn();

        $activeSessions = (int)$db
            ->query(
                "SELECT COUNT(*)
                 FROM {$sessionsTable}
                 WHERE expires_at > CURRENT_TIMESTAMP"
            )
            ->fetchColumn();

        json_response(200, [
            'ok' => true,
            'database' => $database,
            'usersTable' => $usersTable,
            'totalUsers' => $totalUsers,
            'activeSessions' => $activeSessions,
        ]);
    }

    json_response(405, [
        'error' => 'Nur POST wird unterstuetzt.',
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_response(405, [
        'error' => 'Nur POST wird unterstuetzt.',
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
 * Abgelaufene Sessions gelegentlich bereinigen.
 */
$db->exec(
    "DELETE FROM {$sessionsTable}
     WHERE expires_at < CURRENT_TIMESTAMP"
);

/*
 * validate-session
 */
if ($action === 'validate-session') {
    $token = trim((string)($input['token'] ?? ''));

    if (
        $token === ''
        || !preg_match('/^[0-9a-f]{64}$/', $token)
    ) {
        json_response(401, [
            'error' => 'Ungueltige oder abgelaufene Sitzung.',
        ]);
    }

    $stmt = $db->prepare(
        "SELECT username, role
         FROM {$sessionsTable}
         WHERE token = :token
           AND expires_at > CURRENT_TIMESTAMP
         LIMIT 1"
    );

    $stmt->execute([
        ':token' => $token,
    ]);

    $session = $stmt->fetch();

    if (!$session) {
        json_response(401, [
            'error' => 'Ungueltige oder abgelaufene Sitzung.',
        ]);
    }

    json_response(200, [
        'ok' => true,
        'user' => [
            'username' => $session['username'],
            'role' => $session['role'],
        ],
    ]);
}

/*
 * logout
 */
if ($action === 'logout') {
    $token = trim((string)($input['token'] ?? ''));

    if (
        $token !== ''
        && preg_match('/^[0-9a-f]{64}$/', $token)
    ) {
        $stmt = $db->prepare(
            "DELETE FROM {$sessionsTable}
             WHERE token = :token"
        );

        $stmt->execute([
            ':token' => $token,
        ]);
    }

    json_response(200, [
        'ok' => true,
    ]);
}

$usernameInput = trim(
    (string)($input['username'] ?? '')
);

$passwordInput = (string)(
    $input['password'] ?? ''
);

/*
 * change-password
 */
if ($action === 'change-password') {
    $newPassword = (string)(
        $input['newPassword'] ?? ''
    );

    if (
        $usernameInput === ''
        || $passwordInput === ''
        || $newPassword === ''
    ) {
        json_response(400, [
            'error' =>
                'Benutzername, aktuelles Passwort und neues Passwort sind erforderlich.',
        ]);
    }

    if (mb_strlen($newPassword) < 4) {
        json_response(400, [
            'error' =>
                'Neues Passwort muss mindestens 4 Zeichen haben.',
        ]);
    }

    $stmt = $db->prepare(
        "SELECT password_hash
         FROM {$usersTable}
         WHERE LOWER(username) = LOWER(:username)
           AND deleted_at IS NULL
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $usernameInput,
    ]);

    $user = $stmt->fetch();

    if (
        !$user
        || !password_verify(
            $passwordInput,
            (string)$user['password_hash']
        )
    ) {
        json_response(401, [
            'error' => 'Aktuelles Passwort ist falsch.',
        ]);
    }

    $newHash = password_hash(
        $newPassword,
        PASSWORD_DEFAULT
    );

    if ($newHash === false) {
        json_response(500, [
            'error' =>
                'Passwort konnte nicht gesichert werden.',
        ]);
    }

    $stmt = $db->prepare(
        "UPDATE {$usersTable}
         SET password_hash = :password_hash,
             updated_at = CURRENT_TIMESTAMP
         WHERE LOWER(username) = LOWER(:username)
           AND deleted_at IS NULL"
    );

    $stmt->execute([
        ':password_hash' => $newHash,
        ':username' => $usernameInput,
    ]);

    json_response(200, [
        'ok' => true,
    ]);
}

if (
    $usernameInput === ''
    || $passwordInput === ''
) {
    json_response(400, [
        'error' =>
            'Benutzername und Passwort sind erforderlich.',
    ]);
}

/*
 * login
 */
if ($action === 'login') {
    $clientIp = get_client_ip();

    /*
     * Rate limit:
     * maximal 5 fehlgeschlagene Versuche innerhalb 15 Minuten.
     */
    $db->exec(
        "DELETE FROM {$attemptsTable}
         WHERE attempted_at <
               CURRENT_TIMESTAMP - INTERVAL '15 minutes'"
    );

    $stmt = $db->prepare(
        "SELECT COUNT(*)
         FROM {$attemptsTable}
         WHERE ip_address = :ip"
    );

    $stmt->execute([
        ':ip' => $clientIp,
    ]);

    $failedAttempts = (int)$stmt->fetchColumn();

    if ($failedAttempts >= 5) {
        json_response(429, [
            'error' =>
                'Zu viele fehlgeschlagene Login-Versuche. Bitte in 15 Minuten erneut versuchen.',
        ]);
    }

    $stmt = $db->prepare(
        "SELECT username,
                password_hash,
                role
         FROM {$usersTable}
         WHERE LOWER(username) = LOWER(:username)
           AND deleted_at IS NULL
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $usernameInput,
    ]);

    $user = $stmt->fetch();

    if (
        !$user
        || !password_verify(
            $passwordInput,
            (string)$user['password_hash']
        )
    ) {
        $stmt = $db->prepare(
            "INSERT INTO {$attemptsTable}
                (ip_address)
             VALUES
                (:ip)"
        );

        $stmt->execute([
            ':ip' => $clientIp,
        ]);

        json_response(401, [
            'error' =>
                'Login fehlgeschlagen. Bitte Benutzername und Passwort pruefen.',
        ]);
    }

    /*
     * Nach erfolgreichem Login Fehlversuche dieser IP loeschen.
     */
    $stmt = $db->prepare(
        "DELETE FROM {$attemptsTable}
         WHERE ip_address = :ip"
    );

    $stmt->execute([
        ':ip' => $clientIp,
    ]);

    $role =
        ($user['role'] ?? '') === 'admin'
            ? 'admin'
            : 'player';

    $loggedInUsername =
        (string)$user['username'];

    $sessionToken =
        generate_session_token();

    $stmt = $db->prepare(
        "INSERT INTO {$sessionsTable}
            (
                token,
                username,
                role,
                expires_at
            )
         VALUES
            (
                :token,
                :username,
                :role,
                CURRENT_TIMESTAMP
                    + INTERVAL '30 days'
            )"
    );

    $stmt->execute([
        ':token' => $sessionToken,
        ':username' => $loggedInUsername,
        ':role' => $role,
    ]);

    json_response(200, [
        'ok' => true,
        'user' => [
            'username' =>
                $loggedInUsername,
            'role' => $role,
        ],
        'sessionToken' =>
            $sessionToken,
    ]);
}

/*
 * register
 */
if ($action === 'register') {
    if (mb_strlen($usernameInput) < 3) {
        json_response(400, [
            'error' =>
                'Benutzername muss mindestens 3 Zeichen haben.',
        ]);
    }

    if (mb_strlen($usernameInput) > 191) {
        json_response(400, [
            'error' =>
                'Benutzername ist zu lang.',
        ]);
    }

    if (mb_strlen($passwordInput) < 4) {
        json_response(400, [
            'error' =>
                'Passwort muss mindestens 4 Zeichen haben.',
        ]);
    }

    $stmt = $db->prepare(
        "SELECT id
         FROM {$usersTable}
         WHERE LOWER(username) = LOWER(:username)
         LIMIT 1"
    );

    $stmt->execute([
        ':username' => $usernameInput,
    ]);

    if ($stmt->fetch()) {
        json_response(409, [
            'error' =>
                'Der Benutzername ist bereits vergeben.',
        ]);
    }

    $hash = password_hash(
        $passwordInput,
        PASSWORD_DEFAULT
    );

    if ($hash === false) {
        json_response(500, [
            'error' =>
                'Passwort konnte nicht gesichert werden.',
        ]);
    }

    try {
        $db->beginTransaction();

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
                    'player',
                    NULL
                )"
        );

        $stmt->execute([
            ':username' => $usernameInput,
            ':password_hash' => $hash,
        ]);

        $sessionToken =
            generate_session_token();

        $stmt = $db->prepare(
            "INSERT INTO {$sessionsTable}
                (
                    token,
                    username,
                    role,
                    expires_at
                )
             VALUES
                (
                    :token,
                    :username,
                    'player',
                    CURRENT_TIMESTAMP
                        + INTERVAL '30 days'
                )"
        );

        $stmt->execute([
            ':token' => $sessionToken,
            ':username' => $usernameInput,
        ]);

        $db->commit();
    } catch (PDOException $exception) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        /*
         * PostgreSQL unique_violation
         */
        if ($exception->getCode() === '23505') {
            json_response(409, [
                'error' =>
                    'Der Benutzername ist bereits vergeben.',
            ]);
        }

        throw $exception;
    }

    json_response(200, [
        'ok' => true,
        'user' => [
            'username' => $usernameInput,
            'role' => 'player',
        ],
        'sessionToken' =>
            $sessionToken,
    ]);
}

json_response(400, [
    'error' => 'Unbekannte Aktion.',
]);
