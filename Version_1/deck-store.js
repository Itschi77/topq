const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const dataDir = path.join(__dirname, "data");
const dbPath = path.join(dataDir, "topq.sqlite");

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new DatabaseSync(dbPath);

db.exec(`
CREATE TABLE IF NOT EXISTS custom_decks (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
`);

function listCustomDecks() {
    const rows = db.prepare("SELECT payload FROM custom_decks ORDER BY updated_at DESC").all();
    return rows.map((row) => JSON.parse(row.payload));
}

function upsertCustomDeck(deck) {
    const now = new Date().toISOString();
    const payload = JSON.stringify(deck);
    db.prepare(`
        INSERT INTO custom_decks (id, payload, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            payload = excluded.payload,
            updated_at = excluded.updated_at
    `).run(deck.id, payload, now);
}

function deleteCustomDeck(deckId) {
    db.prepare("DELETE FROM custom_decks WHERE id = ?").run(deckId);
}

function clearCustomDecks() {
    db.prepare("DELETE FROM custom_decks").run();
}

module.exports = {
    listCustomDecks,
    upsertCustomDeck,
    deleteCustomDeck,
    clearCustomDecks
};