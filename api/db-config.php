<?php

function topq_env(string $name, string $default = ''): string
{
    $value = getenv($name);
    return $value === false || $value === '' ? $default : $value;
}

function topq_db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = topq_env('TOPQ_DB_HOST', 'db');
    $port = topq_env('TOPQ_DB_PORT', '5432');
    $database = topq_env('TOPQ_DB_NAME', 'topq');
    $username = topq_env('TOPQ_DB_USER', 'topq');
    $password = topq_env('TOPQ_DB_PASSWORD');

    $dsn = sprintf(
        'pgsql:host=%s;port=%s;dbname=%s',
        $host,
        $port,
        $database
    );

    $pdo = new PDO(
        $dsn,
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );

    return $pdo;
}

return [
    'host' => topq_env('TOPQ_DB_HOST', 'db'),
    'port' => (int) topq_env('TOPQ_DB_PORT', '5432'),
    'database' => topq_env('TOPQ_DB_NAME', 'topq'),
    'username' => topq_env('TOPQ_DB_USER', 'topq'),
    'password' => topq_env('TOPQ_DB_PASSWORD'),

    'table' => 'custom_decks',
    'versions_table' => 'custom_decks_versions',
    'saves_table' => 'saved_games',
    'logs_table' => 'game_logs',
    'deck_stats_table' => 'deck_stats',
    'deck_feedback_events_table' => 'deck_feedback_events',
    'deck_feedback_votes_table' => 'deck_feedback_votes',
    'users_table' => 'app_users',
    'sessions_table' => 'app_sessions',
    'attempts_table' => 'login_attempts',
];
