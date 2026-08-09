-- SQL-Script um den initial Admin User zu erstellen
-- Benutzername: Itschi
-- Passwort: Itschi
-- 
-- Führe dieses Script in phpMyAdmin aus oder per: mysql -u c33quart -p c33topq < init-admin-user.sql

INSERT INTO `app_users` (`username`, `password_hash`, `role`) VALUES 
('Itschi', '$2y$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcg7b3XeKeUxWdeS86E36P4/KFm', 'admin');
