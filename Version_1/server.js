const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const express = require("express");
const WebSocket = require("ws");
const {
    listCustomDecks,
    upsertCustomDeck,
    deleteCustomDeck,
    clearCustomDecks
} = require("./deck-store");

const PORT = Number(process.env.PORT || 8787);

// Optional TLS support: set SSL_CERT and SSL_KEY env vars to enable HTTPS/WSS
const SSL_CERT = process.env.SSL_CERT || "";
const SSL_KEY = process.env.SSL_KEY || "";

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname)));

app.get("/api/decks", (_req, res) => {
    try {
        res.json({ decks: listCustomDecks() });
    } catch (error) {
        res.status(500).json({ error: "Decks konnten nicht geladen werden." });
    }
});

app.post("/api/decks", (req, res) => {
    const action = String(req.body?.action || "").trim().toLowerCase();

    try {
        if (action === "upsert") {
            const deck = req.body?.deck;
            if (!deck || typeof deck !== "object" || typeof deck.id !== "string" || !deck.id.trim()) {
                res.status(400).json({ error: "Ungueltige Deck-Daten." });
                return;
            }
            upsertCustomDeck(deck);
            res.json({ ok: true });
            return;
        }

        if (action === "delete") {
            const deckId = String(req.body?.id || "").trim();
            if (!deckId) {
                res.status(400).json({ error: "Deck-ID fehlt." });
                return;
            }
            deleteCustomDeck(deckId);
            res.json({ ok: true });
            return;
        }

        if (action === "clear") {
            clearCustomDecks();
            res.json({ ok: true });
            return;
        }

        res.status(400).json({ error: "Unbekannte Aktion." });
    } catch {
        res.status(500).json({ error: "Deck-Aktion fehlgeschlagen." });
    }
});

app.put("/api/decks/:id", (req, res) => {
    const deckId = String(req.params.id || "").trim();
    const deck = req.body && typeof req.body === "object" ? req.body : null;
    if (!deckId || !deck || typeof deck.id !== "string" || deck.id !== deckId) {
        res.status(400).json({ error: "Ungueltige Deck-Daten." });
        return;
    }

    try {
        upsertCustomDeck(deck);
        res.json({ ok: true });
    } catch {
        res.status(500).json({ error: "Deck konnte nicht gespeichert werden." });
    }
});

app.delete("/api/decks/:id", (req, res) => {
    const deckId = String(req.params.id || "").trim();
    if (!deckId) {
        res.status(400).json({ error: "Deck-ID fehlt." });
        return;
    }

    try {
        deleteCustomDeck(deckId);
        res.json({ ok: true });
    } catch {
        res.status(500).json({ error: "Deck konnte nicht geloescht werden." });
    }
});

app.delete("/api/decks", (_req, res) => {
    try {
        clearCustomDecks();
        res.json({ ok: true });
    } catch {
        res.status(500).json({ error: "Decks konnten nicht geloescht werden." });
    }
});

let server;
if (SSL_CERT && SSL_KEY) {
    try {
        const tlsOptions = {
            cert: fs.readFileSync(SSL_CERT),
            key: fs.readFileSync(SSL_KEY)
        };
        server = https.createServer(tlsOptions, app);
        console.log("TLS enabled: using HTTPS/WSS");
    } catch (e) {
        console.error("SSL cert load failed, falling back to HTTP:", e.message);
        server = http.createServer(app);
    }
} else {
    server = http.createServer(app);
}
const wss = new WebSocket.Server({ server });

const sessionsBySocket = new Map();
const socketsByUser = new Map();
const lobbies = new Map();
const matchmakingQueue = [];
const pendingChallenges = new Map(); // key: challenger username, value: target username

const HEARTBEAT_INTERVAL_MS = 15000;

function buildPresenceList() {
    const users = [];
    socketsByUser.forEach((socket, username) => {
        const session = sessionsBySocket.get(socket);
        const status = session && session.lobbyId
            ? "in-match"
            : session && session.queueing
                ? "searching"
                : "online";
        users.push({ username, status });
    });
    return users.sort((a, b) => a.username.localeCompare(b.username, "de"));
}

function sendJson(socket, payload) {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
        return;
    }
    socket.send(JSON.stringify(payload));
}

function broadcastPresence() {
    const users = buildPresenceList();
    socketsByUser.forEach((socket) => {
        sendJson(socket, { type: "presence", users });
    });
}

function makeId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getLobbyForUser(username) {
    for (const lobby of lobbies.values()) {
        if (lobby.host === username || lobby.guest === username) {
            return lobby;
        }
    }
    return null;
}

function getSocketByUsername(username) {
    return socketsByUser.get(username) || null;
}

function removeUserFromMatchmaking(username) {
    if (!username) {
        return false;
    }

    let removed = false;
    for (let index = matchmakingQueue.length - 1; index >= 0; index -= 1) {
        if (matchmakingQueue[index] !== username) {
            continue;
        }
        matchmakingQueue.splice(index, 1);
        removed = true;
    }

    const socket = getSocketByUsername(username);
    const session = socket ? sessionsBySocket.get(socket) : null;
    if (session) {
        session.queueing = false;
    }

    return removed;
}

function pruneMatchmakingQueue() {
    const nextQueue = [];
    const seenUsers = new Set();

    for (const username of matchmakingQueue) {
        if (seenUsers.has(username)) {
            continue;
        }

        const socket = getSocketByUsername(username);
        const session = socket ? sessionsBySocket.get(socket) : null;
        if (!socket || !session || session.lobbyId) {
            if (session) {
                session.queueing = false;
            }
            continue;
        }

        seenUsers.add(username);
        nextQueue.push(username);
    }

    matchmakingQueue.splice(0, matchmakingQueue.length, ...nextQueue);
}

function createLobby(playerOne, playerTwo) {
    const playerOneSocket = getSocketByUsername(playerOne);
    const playerTwoSocket = getSocketByUsername(playerTwo);
    const playerOneSession = playerOneSocket ? sessionsBySocket.get(playerOneSocket) : null;
    const playerTwoSession = playerTwoSocket ? sessionsBySocket.get(playerTwoSocket) : null;

    if (!playerOneSession || !playerTwoSession || playerOneSession.lobbyId || playerTwoSession.lobbyId) {
        return false;
    }

    const lobbyId = makeId("lobby");
    const lobby = {
        id: lobbyId,
        host: playerOne,
        guest: playerTwo,
        selectedDeckId: null,
        ready: {
            host: false,
            guest: false
        }
    };

    lobbies.set(lobbyId, lobby);
    playerOneSession.lobbyId = lobbyId;
    playerOneSession.queueing = false;
    playerTwoSession.lobbyId = lobbyId;
    playerTwoSession.queueing = false;
    sendLobbyUpdate(lobby);
    return true;
}

function attemptMatchmaking() {
    pruneMatchmakingQueue();

    let matchedAny = false;
    while (matchmakingQueue.length >= 2) {
        const playerOne = matchmakingQueue.shift();
        const playerTwo = matchmakingQueue.shift();
        matchedAny = createLobby(playerOne, playerTwo) || matchedAny;
    }

    broadcastPresence();
    return matchedAny;
}

function sendLobbyUpdate(lobby) {
    const hostSocket = getSocketByUsername(lobby.host);
    const guestSocket = getSocketByUsername(lobby.guest);
    const payload = {
        type: "lobby-update",
        lobby: {
            id: lobby.id,
            host: lobby.host,
            guest: lobby.guest,
            selectedDeckId: lobby.selectedDeckId,
            ready: lobby.ready
        }
    };
    sendJson(hostSocket, payload);
    sendJson(guestSocket, payload);
}

function dissolveLobby(lobbyId, reason) {
    const lobby = lobbies.get(lobbyId);
    if (!lobby) {
        return;
    }

    const hostSocket = getSocketByUsername(lobby.host);
    const guestSocket = getSocketByUsername(lobby.guest);
    sendJson(hostSocket, { type: "error", message: reason || "Match wurde geschlossen." });
    sendJson(guestSocket, { type: "error", message: reason || "Match wurde geschlossen." });
    sendJson(hostSocket, { type: "lobby-update", lobby: null });
    sendJson(guestSocket, { type: "lobby-update", lobby: null });

    const hostSession = hostSocket ? sessionsBySocket.get(hostSocket) : null;
    const guestSession = guestSocket ? sessionsBySocket.get(guestSocket) : null;
    if (hostSession) {
        hostSession.lobbyId = null;
        hostSession.queueing = false;
    }
    if (guestSession) {
        guestSession.lobbyId = null;
        guestSession.queueing = false;
    }

    lobbies.delete(lobbyId);
}

function ensureLobbyState(senderName) {
    const lobby = getLobbyForUser(senderName);
    if (!lobby) {
        return null;
    }
    return lobby;
}

wss.on("connection", (socket) => {
    socket.isAlive = true;
    sessionsBySocket.set(socket, {
        username: null,
        lobbyId: null,
        queueing: false,
        lastSeenAt: Date.now()
    });

    socket.on("pong", () => {
        socket.isAlive = true;
        const session = sessionsBySocket.get(socket);
        if (session) {
            session.lastSeenAt = Date.now();
        }
    });

    socket.on("message", (rawData) => {
        let message;
        try {
            message = JSON.parse(String(rawData));
        } catch {
            sendJson(socket, { type: "error", message: "Ungueltige Nachricht." });
            return;
        }

        const session = sessionsBySocket.get(socket);
        if (!session) {
            return;
        }
        session.lastSeenAt = Date.now();

        if (message.type === "hello") {
            const username = String(message.username || "").trim();
            if (!username) {
                sendJson(socket, { type: "error", message: "Benutzername fehlt." });
                return;
            }
            if (socketsByUser.has(username)) {
                sendJson(socket, { type: "error", message: "Benutzername ist bereits online." });
                return;
            }
            session.username = username;
            socketsByUser.set(username, socket);
            broadcastPresence();
            return;
        }

        if (!session.username) {
            sendJson(socket, { type: "error", message: "Nicht authentifiziert." });
            return;
        }

        if (message.type === "matchmaking-join") {
            if (session.lobbyId) {
                sendJson(socket, { type: "error", message: "Du bist bereits in einem Match." });
                return;
            }
            removeUserFromMatchmaking(session.username);
            matchmakingQueue.push(session.username);
            session.queueing = true;
            sendJson(socket, { type: "matchmaking-queued" });
            attemptMatchmaking();
            return;
        }

        if (message.type === "matchmaking-leave") {
            const wasQueued = removeUserFromMatchmaking(session.username);
            if (wasQueued) {
                sendJson(socket, { type: "matchmaking-cancelled" });
                broadcastPresence();
            }
            return;
        }

        if (message.type === "challenge-send") {
            const target = String(message.target || "").trim();
            if (!target || target === session.username) {
                sendJson(socket, { type: "error", message: "Ungültiges Herausforderungsziel." });
                return;
            }
            const targetSocket = getSocketByUsername(target);
            if (!targetSocket) {
                sendJson(socket, { type: "error", message: `${target} ist nicht online.` });
                return;
            }
            const targetSession = sessionsBySocket.get(targetSocket);
            if (targetSession && targetSession.lobbyId) {
                sendJson(socket, { type: "error", message: `${target} ist bereits in einem Match.` });
                return;
            }
            if (session.lobbyId) {
                sendJson(socket, { type: "error", message: "Du bist bereits in einem Match." });
                return;
            }
            // Cancel any existing challenge by this user
            const existingTarget = pendingChallenges.get(session.username);
            if (existingTarget) {
                const existingSocket = getSocketByUsername(existingTarget);
                sendJson(existingSocket, { type: "challenge-cancelled", from: session.username });
                pendingChallenges.delete(session.username);
            }
            pendingChallenges.set(session.username, target);
            sendJson(targetSocket, { type: "challenge-received", from: session.username });
            sendJson(socket, { type: "challenge-sent", to: target });
            return;
        }

        if (message.type === "challenge-respond") {
            const challenger = String(message.from || "").trim();
            const accepted = Boolean(message.accepted);
            if (!challenger) {
                return;
            }
            const challengerSocket = getSocketByUsername(challenger);
            // Verify the challenge is still pending
            if (pendingChallenges.get(challenger) !== session.username) {
                sendJson(socket, { type: "error", message: "Diese Herausforderung ist nicht mehr gültig." });
                return;
            }
            pendingChallenges.delete(challenger);
            if (!accepted) {
                sendJson(challengerSocket, { type: "challenge-declined", from: session.username });
                return;
            }
            const challengerSession = challengerSocket ? sessionsBySocket.get(challengerSocket) : null;
            if (!challengerSession || challengerSession.lobbyId || session.lobbyId) {
                sendJson(socket, { type: "error", message: "Herausforderung kann nicht mehr angenommen werden." });
                sendJson(challengerSocket, { type: "challenge-declined", from: session.username });
                return;
            }
            // Create lobby: challenger = host, acceptor = guest
            createLobby(challenger, session.username);
            broadcastPresence();
            return;
        }

        if (message.type === "challenge-cancel") {
            const target = pendingChallenges.get(session.username);
            if (target) {
                const targetSocket = getSocketByUsername(target);
                sendJson(targetSocket, { type: "challenge-cancelled", from: session.username });
                pendingChallenges.delete(session.username);
            }
            return;
        }

        if (message.type === "lobby-ready") {
            const lobby = ensureLobbyState(session.username);
            if (!lobby) {
                return;
            }
            if (lobby.host === session.username) {
                lobby.ready.host = Boolean(message.ready);
            } else {
                lobby.ready.guest = Boolean(message.ready);
            }
            sendLobbyUpdate(lobby);
            return;
        }

        if (message.type === "lobby-select-deck") {
            const lobby = ensureLobbyState(session.username);
            if (!lobby) {
                return;
            }
            lobby.selectedDeckId = String(message.deckId || "").trim() || null;
            lobby.ready.host = false;
            lobby.ready.guest = false;
            sendLobbyUpdate(lobby);
            return;
        }

        if (message.type === "lobby-start") {
            const lobby = ensureLobbyState(session.username);
            if (!lobby) {
                return;
            }
            if (!lobby.selectedDeckId || !lobby.ready.host || !lobby.ready.guest) {
                sendJson(socket, { type: "error", message: "Match ist noch nicht startbereit." });
                return;
            }
            const hostSocket = getSocketByUsername(lobby.host);
            const guestSocket = getSocketByUsername(lobby.guest);
            sendJson(hostSocket, { type: "lobby-start", deckId: lobby.selectedDeckId });
            sendJson(guestSocket, { type: "lobby-start", deckId: lobby.selectedDeckId });
            return;
        }

        if (message.type === "lobby-leave") {
            const lobby = ensureLobbyState(session.username);
            if (!lobby) {
                return;
            }
            dissolveLobby(lobby.id, `${session.username} hat das Match verlassen.`);
            broadcastPresence();
            return;
        }

        if (message.type === "signal") {
            const lobby = ensureLobbyState(session.username);
            if (!lobby) {
                return;
            }
            const targetUser = lobby.host === session.username ? lobby.guest : lobby.host;
            const targetSocket = getSocketByUsername(targetUser);
            sendJson(targetSocket, {
                type: "signal",
                from: session.username,
                payload: message.payload || {}
            });
            return;
        }
    });

    socket.on("close", () => {
        const session = sessionsBySocket.get(socket);
        sessionsBySocket.delete(socket);
        if (!session || !session.username) {
            return;
        }

        socketsByUser.delete(session.username);
        removeUserFromMatchmaking(session.username);

        // Cancel any outgoing challenge
        const challengeTarget = pendingChallenges.get(session.username);
        if (challengeTarget) {
            const targetSocket = getSocketByUsername(challengeTarget);
            sendJson(targetSocket, { type: "challenge-cancelled", from: session.username });
            pendingChallenges.delete(session.username);
        }
        // Cancel any incoming challenge directed at this user
        pendingChallenges.forEach((target, challenger) => {
            if (target === session.username) {
                const challengerSocket = getSocketByUsername(challenger);
                sendJson(challengerSocket, { type: "challenge-declined", from: session.username });
                pendingChallenges.delete(challenger);
            }
        });

        if (session.lobbyId) {
            dissolveLobby(session.lobbyId, `${session.username} ist offline gegangen.`);
        }

        broadcastPresence();
    });
});

server.listen(PORT, () => {
    const protocol = SSL_CERT && SSL_KEY ? "https" : "http";
    console.log(`TopQ server running on ${protocol}://localhost:${PORT}`);
});

setInterval(() => {
    wss.clients.forEach((socket) => {
        if (socket.isAlive === false) {
            socket.terminate();
            return;
        }
        socket.isAlive = false;
        socket.ping();
    });

    pruneMatchmakingQueue();
    broadcastPresence();
}, HEARTBEAT_INTERVAL_MS);
