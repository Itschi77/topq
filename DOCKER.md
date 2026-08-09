# TOPQ – Docker-Betrieb

## Architektur

Die produktive Anwendung besteht aus:

- `topq`: Apache + PHP 8.3 + mysqli, liefert Frontend und PHP-API aus.
- `db`: MariaDB 11.8 für Benutzer, Sessions, Decks, Saves, Statistiken und Online-Lobbys.
- `topq_db`: persistentes Datenbank-Volume.
- `topq_images`: persistentes Volume für hochgeladene Deck-Bilder.

Der ältere Node/SQLite-Zweig (`server.js`, `deck-store.js`, `data/topq.sqlite`) wird nicht in das Image kopiert, weil das aktuelle Frontend die PHP-API verwendet.

## Start

```bash
cp .env.example .env
nano .env
sudo docker compose up -d --build
sudo docker compose ps
curl http://127.0.0.1:8787/health.php
```

Die Anwendung ist lokal unter `http://127.0.0.1:8787` erreichbar. Für den öffentlichen Betrieb sollte der vorhandene Reverse Proxy (z. B. Caddy) auf `127.0.0.1:8787` zeigen und TLS übernehmen.

## Bestehende Daten übernehmen

Das ZIP enthält keine Sicherung der aktuell genutzten MySQL/MariaDB-Datenbank. Vor dem Umzug deshalb auf dem bisherigen Server einen SQL-Dump der vorhandenen TOPQ-Datenbank erstellen und in den neuen DB-Container importieren.

Beispiel Import:

```bash
cat topq.sql | sudo docker compose exec -T db mariadb -u root -p"$TOPQ_DB_ROOT_PASSWORD" "$TOPQ_DB_NAME"
```

Alternativ können Decks und Spielstände teilweise über den vorhandenen Admin-Backup-Export übertragen werden. Benutzer-Passwörter werden von diesem JSON-Backup absichtlich nicht exportiert.

## Sicherheit

Datenbank-Zugangsdaten stehen nicht mehr in `api/db-config.php`, sondern ausschließlich in `.env`/Container-Umgebungsvariablen. `.env` gehört nicht ins Git-Repository.
