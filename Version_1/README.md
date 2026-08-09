# TOPQ

Browser-Spiel im Stil von TOPQ: Du spielst mit einem Auto-Deck gegen die CPU.

## Features

- Login mit lokaler Registrierung (Benutzer werden im Browser gespeichert).
- Startauswahl fuer verfuegbare Decks.
- Spielmodus umschaltbar: gegen CPU, lokal 2-Spieler (Hot-Seat) oder online 1vs1.
- Mehrere lokale Spielstaende zum Speichern und spaeteren Fortsetzen.
- Standard-Deck mit genau 32 Karten.
- CPU-Karte bleibt in deinem Zug verdeckt und wird erst beim Vergleich aufgedeckt.
- Generierte Kartenbilder direkt im Browser, ohne externe Assets.
- Soundeffekte und Kartenanimationen.
- Separate lokale Admin-Seite mit Tabellen-Editor fuer eigene Zusatzdecks.

## Start

Installiere zuerst die Server-Abhaengigkeiten:

```bash
npm install
```

Danach den Server starten:

```bash
npm start
```

Anschliessend im Browser oeffnen:

- `http://localhost:8787`

## Online spielen

- Wechsle im Spiel auf `2 Spieler online`.
- Klicke auf `Online verbinden`.
- Klicke auf `Match suchen`.
- Sobald zwei Spieler suchen, entsteht automatisch ein gemeinsames Match.
- Im Match waehlt einer der Spieler ein Deck, beide setzen `Bereit`, dann kann das Match gestartet werden.

Hinweise:

- Der Online-Modus nutzt jetzt ein Server-Backend fuer Praesenz, automatische Warteschlange, Match-Lobby und Signalisierung.
- Der eigentliche Spielkanal bleibt WebRTC Peer-to-Peer.
- In restriktiven Netzwerken kann eine direkte Peer-to-Peer-Verbindung scheitern, wenn kein TURN-Server hinterlegt ist.
- Optional kannst du TURN-Zugangsdaten in `admin-config.js` ueber `window.TOP_TRUMP_ICE_SERVERS` eintragen.
- Standardmaessig nimmt der Client fuer das Signaling automatisch dieselbe Domain wie die geoeffnete Seite.
- Optional kannst du die Signaling-URL in `admin-config.js` ueber `window.TOP_TRUMP_SIGNALING_URL` explizit setzen.

## Spielstaende

- Ueber `Spielstand speichern` kannst du waehrend einer Partie einen neuen Save anlegen.
- Zusaetzlich wird der aktuelle Stand nach einem neuen Spiel und nach jeder beendeten Runde automatisch als Auto-Save aktualisiert.
- Im Startbereich werden alle gespeicherten Spielstaende aufgelistet.
- Jeder Spielstand kann spaeter fortgesetzt oder geloescht werden.
- Es werden maximal 5 Spielstaende insgesamt gespeichert.
- Die Spielstaende werden lokal im Browser gespeichert.

## Decks verwalten

Oeffne `admin.html`, wenn du eigene Decks lokal speichern willst.

- Das Admin-Passwort steht in `admin-config.js` und kann dort geaendert werden.
- Eigene Decks werden ohne JSON in einer Tabellenansicht gepflegt und danach in der Deck-Auswahl angezeigt.
- Pro Karte kannst du Name, Typ, Bild und Zahlenwerte direkt in der Zeile eintragen.
- Im Admin-Bereich kannst du das aktuelle Deck oder alle Custom Decks als JSON-Datei exportieren und spaeter wieder importieren.
- Auch eingebaute Standard-Decks lassen sich im Admin-Bereich als JSON exportieren.
- Jedes Deck braucht genau 32 Karten.

### Bilder manuell zuordnen

Empfohlener Ablauf:

1. Bilder lokal im Projektordner ablegen, z. B. unter `deck-images/dein-deck/`.
2. In `admin.html` pro Karte das Feld `Bild` setzen.
3. Als Wert entweder eine absolute URL (`https://...`) oder einen relativen Pfad nutzen (z. B. `deck-images/dein-deck/porsche-911.jpg`).

Relative Pfade werden im Spiel automatisch gegen die aktuelle Seite aufgeloest.

## Wichtiger Hinweis

Die Admin-Seite ist in dieser lokalen Browser-Version nur durch eine einfache Passwort-Huerde geschuetzt. Ohne Server-Backend ist das keine echte Sicherheitsgrenze, sondern nur eine praktische Trennung.

## Regeln

- Du und die CPU erhalten jeweils die Haelfte des 32-Karten-Decks.
- In jeder Runde wird die oberste Karte beider Stapel verglichen.
- Wer am Zug ist, waehlt eine Kategorie.
- Ob ein hoeherer oder niedrigerer Wert gewinnt, steht direkt auf der Karte.
- Der Sieger der Runde legt beide Karten unter seinen Stapel.
- Bei Gleichstand wandern beide Karten in einen Pool.
- Der Sieger des naechsten entschiedenen Duells bekommt die beiden aktuellen Karten und den gesamten Pool.
- Wer alle Karten besitzt, gewinnt das Spiel.