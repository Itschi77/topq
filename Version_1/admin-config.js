// Roguelite-Modus aktivieren oder deaktivieren.
// Auf false setzen um den Modus vollstaendig auszublenden.
window.TOPQ_ROGUELITE_ENABLED = true;

// DEPRECATED: Wird nicht mehr verwendet. Der Admin-Zugang laeuft jetzt ueber
// DB-Authentifizierung (api/auth.php). Benutzer mit Rolle "admin" erforderlich.
// window.TOP_TRUMP_ADMIN_PASSWORD = "topq-admin";

// Optional: URL der Game-Session-API (Long-Polling, ersetzt WebSocket-Server).
// Ohne Eintrag wird standardmaessig api/game-session.php verwendet.
// window.TOP_TRUMP_GAME_SESSION_URL = "api/game-session.php";

// Optional: URL der Deck-API (z. B. PHP/MySQL auf Shared Hosting).
// Ohne Eintrag wird standardmaessig api/decks.php verwendet.
// window.TOP_TRUMP_DECK_API_URL = "api/decks.php";

// Optional: URL der Game-Daten-API fuer Saves und Spiellogs.
// Ohne Eintrag wird standardmaessig api/game-data.php verwendet.
// window.TOP_TRUMP_GAME_DATA_API_URL = "api/game-data.php";

// Optional: URL der Auth-API fuer Login und Registrierung.
// Ohne Eintrag wird standardmaessig api/auth.php verwendet.
// window.TOP_TRUMP_AUTH_API_URL = "api/auth.php";

// Optional: URL der Upload-API fuer Kartenbilder (Admin).
// Ohne Eintrag wird standardmaessig api/upload-image.php verwendet.
// window.TOP_TRUMP_UPLOAD_API_URL = "api/upload-image.php";

// Optional: URL der Analytics-API (Admin).
// Ohne Eintrag wird standardmaessig api/admin-analytics.php verwendet.
// window.TOP_TRUMP_ANALYTICS_API_URL = "api/admin-analytics.php";

// Optional: URL der Backup-API (Admin).
// Ohne Eintrag wird standardmaessig api/admin-backup.php verwendet.
// window.TOP_TRUMP_BACKUP_API_URL = "api/admin-backup.php";

// Optional: URL der User-Admin-API.
// Ohne Eintrag wird standardmaessig api/users-admin.php verwendet.
// window.TOP_TRUMP_USERS_ADMIN_API_URL = "api/users-admin.php";

// Optional: eigene ICE-Server fuer den Online-Modus (z. B. TURN) hinterlegen.
// Ohne Eintrag nutzt das Spiel nur die eingebauten Google-STUN-Server.
// window.TOP_TRUMP_ICE_SERVERS = [
//     { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
//     {
//         urls: ["turn:dein-turn-server:3478?transport=udp", "turn:dein-turn-server:3478?transport=tcp"],
//         username: "deinUser",
//         credential: "deinPasswort"
//     }
// ];