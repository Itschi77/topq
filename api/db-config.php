<?php

function topq_env($name, $default = '')
{
    $value = getenv($name);
    return $value === false || $value === '' ? $default : $value;
}

return [
    'host' => topq_env('TOPQ_DB_HOST', 'db'),
    'port' => (int) topq_env('TOPQ_DB_PORT', '3306'),
    'socket' => null,
    'database' => topq_env('TOPQ_DB_NAME', 'topq'),
    'username' => topq_env('TOPQ_DB_USER', 'topq'),
    'password' => topq_env('TOPQ_DB_PASSWORD'),
    'table' => 'custom_decks',
    'saves_table' => 'saved_games',
    'logs_table' => 'game_logs',
    'deck_stats_table' => 'deck_stats',
    'deck_feedback_events_table' => 'deck_feedback_events',
    'deck_feedback_votes_table' => 'deck_feedback_votes',
    'users_table' => 'app_users',
];
