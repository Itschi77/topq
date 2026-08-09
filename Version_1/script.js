const CUSTOM_DECKS_KEY = "topq-custom-decks";
const DECK_API_ENDPOINT = window.TOP_TRUMP_DECK_API_URL || "api/decks.php";
const GAME_DATA_API_ENDPOINT = window.TOP_TRUMP_GAME_DATA_API_URL || "api/game-data.php";
const AUTH_API_ENDPOINT = window.TOP_TRUMP_AUTH_API_URL || "api/auth.php";
const LAST_DECK_KEY = "topq-last-deck-id";
const SAVED_GAMES_KEY = "topq-saved-games";
const MAX_SAVED_GAMES = 5;
const AUTOSAVE_PREFIX = "autosave-";
const ONLINE_HOST_AUTOSAVE_PREFIX = "online-host-autosave-";
const AUTH_SESSION_KEY = "topq-auth-session";
const REGISTERED_USERS_KEY = "topq-auth-users";
const PLAYER_STATS_KEY = "topq-player-stats";
const GAME_MODE_KEY = "topq-game-mode";
const CPU_TURN_SPEED_KEY = "topq-cpu-turn-speed-ms";
const CPU_TURN_SPEED_DEFAULT = 1500;
const CPU_TURN_SPEED_MIN = 600;
const CPU_TURN_SPEED_MAX = 5000;
const ONLINE_DUEL_DELAY_KEY = "topq-online-duel-delay-ms";
const ONLINE_DUEL_DELAY_DEFAULT = 3000;
const ONLINE_DUEL_DELAY_MIN = 600;
const ONLINE_DUEL_DELAY_MAX = 9000;
const PUNCH_STRENGTH_KEY = "topq-punch-strength";
const PUNCH_STRENGTH_DEFAULT = 1;
const PUNCH_STRENGTH_MIN = 0.4;
const PUNCH_STRENGTH_MAX = 3;
const GAME_SESSION_API_ENDPOINT = window.TOP_TRUMP_GAME_SESSION_URL || "api/game-session.php";
const POLL_INTERVAL_MS = 1200;
const DECK_RANKING_MIN_VOTES = 5;
const HIDDEN_CARD_ARTWORK = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 500'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%23251914'/><stop offset='1' stop-color='%23412a1d'/></linearGradient></defs><rect width='800' height='500' fill='url(%23g)'/><g fill='none' stroke='%23f3c89f' stroke-width='4' opacity='0.22'><circle cx='400' cy='250' r='170'/><circle cx='400' cy='250' r='120'/></g><text x='400' y='272' text-anchor='middle' fill='%23ffe6cc' font-size='72' font-family='Arial, sans-serif'>TOPQ</text></svg>";

const artPalettes = [
    { sky: "#f7c58a", glow: "#f39c48", road: "#34251e", body: "#b83b2d", detail: "#fff3e2" },
    { sky: "#bcd9ff", glow: "#79a9ff", road: "#22354d", body: "#1c6dd0", detail: "#eaf4ff" },
    { sky: "#f8b7c0", glow: "#ef6f88", road: "#402332", body: "#b81f4f", detail: "#fff1f4" },
    { sky: "#d7efb0", glow: "#95cc54", road: "#24361b", body: "#2e9441", detail: "#f3ffe8" },
    { sky: "#eed6ff", glow: "#c18cff", road: "#332345", body: "#7440b8", detail: "#faf2ff" },
    { sky: "#ffe0b8", glow: "#ff9d5c", road: "#442716", body: "#d35a18", detail: "#fff7ec" }
];

const bodyStyles = ["hyper", "coupe", "sedan", "track"];

const state = {
    availableDecks: [],
    serverCustomDecks: [],
    savedGames: [],
    currentDeck: null,
    playerDeck: [],
    cpuDeck: [],
    tiePool: [],
    chooser: "player",
    round: 0,
    selectedCategory: null,
    history: [],
    resolving: false,
    resolvingCards: null,
    statsRecordedForGame: false,
    cpuThinking: false,
    gameOver: false,
    lastOutcome: null,
    statExtremes: {},
    selectionOpen: true,
    saveFeedback: "",
    authUser: null,
    authUsers: [],
    gameMode: "cpu",
    modeConfirmed: false,
    currentMatchId: "",
    deckPopularity: {},
    deckRankingWindow: "all",
    deckStartRecordedForGame: false,
    deckCompletionRecordedForGame: false,
    deckVoteAskedForGame: false,
    online: {
        role: "none",
        connected: false,
        status: "Verbinde...",
        serverConnected: false,
        pollTimerId: null,
        gameStarted: false,
        users: [],
        queueing: false,
        lobby: null,
        syncToken: "",
        lastSyncPayloadHash: "",
        lastSyncSentAt: 0,
        remoteUsername: "",
        lastHostAutosaveAt: 0,
        lastPendingMove: null,
        incomingChallenge: null,
        outgoingChallenge: null
    }
};

let cpuTimerId = null;
let roundTimerId = null;
let gameOverTimerId = null;
let audioContext = null;
let animationTimerIds = [];

const elements = {
    appContent: document.getElementById("app-content"),
    loginGate: document.getElementById("login-gate"),
    heroPanel: document.getElementById("app-content")?.querySelector(".hero-panel"),
    loginForm: document.getElementById("login-form"),
    registerForm: document.getElementById("register-form"),
    loginUsername: document.getElementById("login-username"),
    loginPassword: document.getElementById("login-password"),
    loginMessage: document.getElementById("login-message"),
    registerUsername: document.getElementById("register-username"),
    registerPassword: document.getElementById("register-password"),
    registerPasswordRepeat: document.getElementById("register-password-repeat"),
    registerMessage: document.getElementById("register-message"),
    modeCpuButton: document.getElementById("mode-cpu-button"),
    modeOnlineButton: document.getElementById("mode-online-button"),
    gameModeCpuButton: document.getElementById("game-mode-cpu-button"),
    gameModeOnlineButton: document.getElementById("game-mode-online-button"),
    userPill: document.getElementById("user-pill"),
    gameUserPill: document.getElementById("game-user-pill"),
    adminLink: document.getElementById("admin-link"),
    gameAdminLink: document.getElementById("game-admin-link"),
    logoutButton: document.getElementById("logout-button"),
    gameLogoutButton: document.getElementById("game-logout-button"),
    playerScoreLabel: document.getElementById("player-score-label"),
    cpuScoreLabel: document.getElementById("cpu-score-label"),
    playerOwnerLabel: document.getElementById("player-owner-label"),
    cpuOwnerLabel: document.getElementById("cpu-owner-label"),
    playerCount: document.getElementById("player-count"),
    cpuCount: document.getElementById("cpu-count"),
    turnIndicator: document.getElementById("turn-indicator"),
    statusText: document.getElementById("status-text"),
    resultText: document.getElementById("result-text"),
    roundCounter: document.getElementById("round-counter"),
    categoryPill: document.getElementById("category-pill"),
    historyList: document.getElementById("history-list"),
    newGameButton: document.getElementById("new-game-button"),
    saveGameButton: document.getElementById("save-game-button"),
    soundToggleButton: document.getElementById("sound-toggle-button"),
    gameSoundToggleButton: document.getElementById("game-sound-toggle-button"),
    changeDeckButton: document.getElementById("change-deck-button"),
    saveFeedback: document.getElementById("save-feedback"),
    heroCopy: document.getElementById("hero-copy"),
    deckTitleLine: document.getElementById("deck-title-line"),
    startPanel: document.getElementById("start-panel"),
    startPanelCopy: document.getElementById("start-panel-copy"),
    onlinePanel: document.getElementById("online-panel"),
    onlineUsersList: document.getElementById("online-users-list"),
    onlineChallengeNotification: document.getElementById("online-challenge-notification"),
    onlineLobbyText: document.getElementById("online-lobby-text"),
    onlineFeedback: document.getElementById("online-feedback"),
    onlineReadyButton: document.getElementById("online-ready-button"),
    onlineLeaveLobbyButton: document.getElementById("online-leave-lobby-button"),
    onlineHostRecoveryButton: document.getElementById("online-host-recovery-button"),
    onlineStartLobbyButton: document.getElementById("online-start-lobby-button"),
    deckCountPill: document.getElementById("deck-count-pill"),
    deckRankingPanel: document.getElementById("deck-ranking-panel"),
    deckRankingWindowSelect: document.getElementById("deck-ranking-window"),
    deckRankingTopLiked: document.getElementById("deck-ranking-top-liked"),
    deckRankingMostPlayed: document.getElementById("deck-ranking-most-played"),
    deckList: document.getElementById("deck-list"),
    saveCountPill: document.getElementById("save-count-pill"),
    savedGamesList: document.getElementById("saved-games-list"),
    gameArea: document.getElementById("game-area"),
    playerName: document.getElementById("player-name"),
    playerCard: document.getElementById("player-card"),
    playerArchetype: document.getElementById("player-archetype"),
    playerStats: document.getElementById("player-stats"),
    playerImage: document.getElementById("player-image"),
    playerVisualBadge: document.getElementById("player-visual-badge"),
    cpuName: document.getElementById("cpu-name"),
    cpuCard: document.getElementById("cpu-card"),
    cpuArchetype: document.getElementById("cpu-archetype"),
    cpuStats: document.getElementById("cpu-stats"),
    cpuImage: document.getElementById("cpu-image"),
    cpuVisualBadge: document.getElementById("cpu-visual-badge"),
    versusMark: document.getElementById("versus-mark"),
    gameDeckTitle: document.getElementById("game-deck-title"),
    gameDeckDescription: document.getElementById("game-deck-description"),
    gameSaveButton: document.getElementById("game-save-button"),
    gameDeckSelectButton: document.getElementById("game-deck-select-button"),
    gameMainMenuButton: document.getElementById("game-main-menu-button"),
    gamePlayerLabel: document.getElementById("game-player-label"),
    gamePlayerCount: document.getElementById("game-player-count"),
    gameTurnIndicator: document.getElementById("game-turn-indicator"),
    gameCpuLabel: document.getElementById("game-cpu-label"),
    gameCpuCount: document.getElementById("game-cpu-count"),
    gameStatusText: document.getElementById("game-status-text"),
    gameResultText: document.getElementById("game-result-text"),
    rogueliteNextShopInfo: document.getElementById("rl-next-shop-info"),
    rogueliteJokerPanel: document.getElementById("roguelite-joker-panel"),
    rogueliteJokerList: document.getElementById("roguelite-joker-list"),
    gameOverOverlay: document.getElementById("game-over-overlay"),
    gameOverBanner: document.getElementById("game-over-banner"),
    gameOverText: document.getElementById("game-over-text"),
    gameOverVoteControls: document.getElementById("game-over-vote-controls"),
    gameOverVoteUpButton: document.getElementById("game-over-vote-up"),
    gameOverVoteDownButton: document.getElementById("game-over-vote-down"),
    gameOverVoteSkipButton: document.getElementById("game-over-vote-skip"),
    playerStatsPanel: document.getElementById("player-stats-panel"),
    playerStatsGlobal: document.getElementById("player-stats-global"),
    playerStatsOpponents: document.getElementById("player-stats-opponents")
};

const BUILTIN_AUTH_USERS = [
    {
        username: "Itschi",
        password: window.TOP_TRUMP_ADMIN_PASSWORD || "topq-admin",
        role: "admin"
    }
];

elements.newGameButton.addEventListener("click", () => {
    if (state.currentDeck) {
        startGame();
    }
});
if (elements.gameMainMenuButton) {
    elements.gameMainMenuButton.addEventListener("click", () => {
        hideGameOverOverlay();
        state.selectionOpen = true;
        state.modeConfirmed = false;
        render();
    });
}
elements.saveGameButton.addEventListener("click", saveCurrentGame);
elements.gameSaveButton.addEventListener("click", saveCurrentGame);
elements.soundToggleButton.addEventListener("click", toggleSound);
elements.gameSoundToggleButton.addEventListener("click", toggleSound);
elements.loginForm.addEventListener("submit", handleLogin);
elements.registerForm.addEventListener("submit", handleRegister);
elements.logoutButton.addEventListener("click", handleLogout);
if (elements.gameLogoutButton) {
    elements.gameLogoutButton.addEventListener("click", handleLogout);
}
if (elements.modeCpuButton) {
    elements.modeCpuButton.addEventListener("click", () => setGameMode("cpu"));
}
if (elements.modeOnlineButton) {
    elements.modeOnlineButton.addEventListener("click", () => setGameMode("online"));
}
if (elements.gameModeCpuButton) {
    elements.gameModeCpuButton.addEventListener("click", () => setGameMode("cpu"));
}
if (elements.gameModeOnlineButton) {
    elements.gameModeOnlineButton.addEventListener("click", () => setGameMode("online"));
}
elements.changeDeckButton.addEventListener("click", () => {
    loadDeckCatalog().finally(() => {
        state.selectionOpen = true;
        render();
    });
});
if (elements.gameDeckSelectButton) {
    elements.gameDeckSelectButton.addEventListener("click", () => {
        loadDeckCatalog().finally(() => {
            state.selectionOpen = true;
            render();
        });
    });
}
elements.onlineReadyButton.addEventListener("click", toggleLobbyReady);
elements.onlineLeaveLobbyButton.addEventListener("click", leaveLobby);
elements.onlineStartLobbyButton.addEventListener("click", startLobbyGame);
if (elements.onlineHostRecoveryButton) {
    elements.onlineHostRecoveryButton.addEventListener("click", loadLatestOnlineHostRecovery);
}
if (elements.deckRankingWindowSelect) {
    elements.deckRankingWindowSelect.addEventListener("change", () => {
        const raw = String(elements.deckRankingWindowSelect.value || "all");
        state.deckRankingWindow = ["today", "week", "all"].includes(raw) ? raw : "all";
        void loadDeckPopularityStatsFromStore();
        render();
    });
}
if (elements.gameOverVoteUpButton) {
    elements.gameOverVoteUpButton.addEventListener("click", () => voteDeckAtGameEnd(1));
}
if (elements.gameOverVoteDownButton) {
    elements.gameOverVoteDownButton.addEventListener("click", () => voteDeckAtGameEnd(-1));
}
if (elements.gameOverVoteSkipButton) {
    elements.gameOverVoteSkipButton.addEventListener("click", () => skipDeckVoteAtGameEnd());
}

initialize();

window.addEventListener("storage", (event) => {
    if (event.key === PUNCH_STRENGTH_KEY) {
        applyPunchStrengthSetting();
    }
});

async function initialize() {
    loadAuthUsers();
    applyPunchStrengthSetting();
    restoreAuthSession();
    restoreGameMode();
    state.modeConfirmed = false;
    if (!state.authUser) {
        showLoginGate();
        return;
    }

    showApp();
    applyAuthenticatedUserUi();
    connectOnlineServer();
    await loadDeckCatalog();
    await loadDeckPopularityStatsFromStore();
    if (elements.deckRankingWindowSelect) {
        elements.deckRankingWindowSelect.value = state.deckRankingWindow;
    }
    await loadSavedGamesFromStore();
    const rememberedDeck = window.localStorage.getItem(LAST_DECK_KEY);
    const deckExists = state.availableDecks.some((deck) => deck.id === rememberedDeck);
    if (deckExists) {
        elements.deckTitleLine.textContent = `Zuletzt gespielt: ${findDeckById(rememberedDeck).title}`;
    }
    render();
}

async function loadDeckCatalog() {
    state.serverCustomDecks = await readCustomDecks();
    refreshAvailableDecks();
}

function refreshAvailableDecks() {
    const builtinDecks = Array.isArray(window.TOP_TRUMP_BUILTIN_DECKS) ? window.TOP_TRUMP_BUILTIN_DECKS : [];
    const customDecks = state.serverCustomDecks;
    const deckMap = new Map();

    // Start with built-ins, then let custom decks override identical IDs.
    builtinDecks.forEach((deck) => {
        deckMap.set(deck.id, { ...deck, source: "builtin" });
    });

    customDecks.forEach((deck) => {
        deckMap.set(deck.id, { ...deck, source: "custom" });
    });

    state.availableDecks = Array.from(deckMap.values()).map(enrichDeck);
}

async function readCustomDecks() {
    try {
        const response = await fetch(DECK_API_ENDPOINT, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        if (response.ok) {
            const payload = await response.json();
            if (Array.isArray(payload?.decks)) {
                const validDecks = payload.decks.filter(isValidDeckStructure);
                window.localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(validDecks));
                return validDecks;
            }
        }
    } catch {
        // Fallback to local cache when the API is unavailable.
    }

    try {
        const rawValue = window.localStorage.getItem(CUSTOM_DECKS_KEY);
        if (!rawValue) {
            return [];
        }

        const parsed = JSON.parse(rawValue);
        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed.filter(isValidDeckStructure);
    } catch {
        return [];
    }
}

function enrichDeck(deck) {
    const normalizedCategories = Array.isArray(deck.categories)
        ? deck.categories.map((category) => {
            if (!category) {
                return category;
            }

            const normalizedHigherWins = normalizeHigherWins(category.higherWins, category.key);
            const normalizedHint = normalizeCategoryHint(category.hint, normalizedHigherWins);

            if (category.key === "price") {
                return {
                    ...category,
                    higherWins: false,
                    unit: category.unit || "EUR",
                    hint: "Niedriger gewinnt"
                };
            }

            return {
                ...category,
                higherWins: normalizedHigherWins,
                hint: normalizedHint
            };
        })
        : [];

    return {
        ...deck,
        categories: normalizedCategories,
        visualStyle: deck.visualStyle || "generic",
        cards: deck.cards.map((card, index) => ({
            ...card,
            artwork: card.artwork || {
                palette: artPalettes[index % artPalettes.length],
                bodyStyle: bodyStyles[index % bodyStyles.length]
            }
        }))
    };
}

function normalizeHigherWins(value, categoryKey) {
    if (typeof value === "boolean") {
        return value;
    }

    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["true", "1", "yes", "ja"].includes(normalized)) {
            return true;
        }
        if (["false", "0", "no", "nein"].includes(normalized)) {
            return false;
        }
    }

    if (typeof value === "number") {
        return value !== 0;
    }

    // Preis bleibt immer "niedriger gewinnt", unbekannte Felder standardmaessig "hoeher gewinnt".
    return categoryKey === "price" ? false : true;
}

function normalizeCategoryHint(hint, higherWins) {
    const normalizedHint = String(hint || "").trim();
    if (normalizedHint) {
        return normalizedHint;
    }
    return higherWins ? "Hoeher gewinnt" : "Niedriger gewinnt";
}

function chooseDeck(deckId) {
    const canPickInOnlineLobby = state.gameMode === "online" && Boolean(state.online.lobby);
    if (!state.modeConfirmed && !canPickInOnlineLobby) {
        state.saveFeedback = "Bitte zuerst den Spielmodus auswaehlen.";
        render();
        return;
    }

    if (state.gameMode === "online") {
        if (!state.online.lobby) {
            state.saveFeedback = "Bitte zuerst einen Gegner finden.";
            render();
            return;
        }

        const lobbyDeck = findDeckById(deckId);
        if (!lobbyDeck) {
            return;
        }
        state.currentDeck = lobbyDeck;
        if (isOnlineHost()) {
            state.online.lobby.hostDeckId = deckId;
        } else {
            state.online.lobby.guestDeckId = deckId;
        }
        state.online.lobby.selectedDeckId = deckId;
        state.selectionOpen = true;
        state.saveFeedback = `Deck ${lobbyDeck.title} fuer das Match ausgewaehlt.`;
        void sendAction({ action: "lobby-select-deck", deckId });
        render();
        return;
    }

    const nextDeck = findDeckById(deckId);
    if (!nextDeck) {
        return;
    }

    state.currentDeck = nextDeck;
    state.selectionOpen = false;
    window.localStorage.setItem(LAST_DECK_KEY, deckId);

    // ── Roguelite-Hook ────────────────────────────────────────────────────
    if (window.TOPQ_ROGUELITE_ENABLED && window.rogueliteShowModeChoice) {
        // roguelite.js übernimmt; es ruft rogueliteStartNormal(deckId) oder
        // startRogueliteRun(deckId, diff) auf, welches dann startGame() triggert.
        window.rogueliteStartNormal = function(id) {
            const d = findDeckById(id);
            if (d) { state.currentDeck = d; }
            startGame();
        };
        window.rogueliteGetCurrentRound = function() {
            return state.round || 0;
        };
        window.rogueliteGetPlayerCards = function() {
            return state.playerDeck ? [...state.playerDeck] : [];
        };
        window.rogueliteGetDeckCategories = function() {
            return state.currentDeck && Array.isArray(state.currentDeck.categories)
                ? state.currentDeck.categories.map((category) => ({
                    key: category.key,
                    label: category.label,
                    unit: category.unit || "",
                    hint: category.hint || ""
                }))
                : [];
        };
        window.rogueliteGetCardImageUrl = function(card) {
            return card ? buildCardArtwork(card) : "";
        };
        window.rogueliteStealExtraCard = function() {
            if (state.cpuDeck && state.cpuDeck.length > 0) {
                const stolen = state.cpuDeck.splice(0, 1)[0];
                state.playerDeck.push(stolen);
            }
        };
        window.rogueliteOnRunEnd = function() {
            state.selectionOpen = true;
            render();
        };
        window.rogueliteShowModeChoice(deckId);
        return;
    }
    // ── Ende Roguelite-Hook ───────────────────────────────────────────────

    startGame();
}

function startGame() {
    if (!state.currentDeck) {
        return;
    }

    if (state.gameMode === "online") {
        if (!state.online.lobby) {
            state.saveFeedback = "Bitte zuerst ein Match finden.";
            render();
            return;
        }
    }

    clearScheduledActions();

    const shuffledCards = shuffle([...state.currentDeck.cards]);
    const midpoint = Math.ceil(shuffledCards.length / 2);

    state.playerDeck = shuffledCards.slice(0, midpoint);
    state.cpuDeck = shuffledCards.slice(midpoint);
    state.tiePool = [];
    state.chooser = Math.random() < 0.5 ? "player" : "cpu";
    state.round = 1;
    state.selectedCategory = null;
    state.history = [];
    state.resolving = false;
    state.statsRecordedForGame = false;
    state.deckStartRecordedForGame = false;
    state.deckCompletionRecordedForGame = false;
    state.deckVoteAskedForGame = false;
    state.currentMatchId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    state.gameOver = false;
    state.lastOutcome = null;
    state.statExtremes = buildStatExtremes(state.currentDeck.cards, state.currentDeck.categories);
    state.saveFeedback = "";

    unlockAudio();
    playSound("newGame");
    addHistory(`Neues Spiel gestartet mit ${state.currentDeck.title}. ${getSideLabel(state.chooser)} ${getChooseVerb(state.chooser)} in Runde 1.`);
    render();
    triggerRevealAnimations();
    saveGameSnapshot({
        id: buildAutosaveId(state.currentDeck.id),
        name: `Auto-Save - ${state.currentDeck.title}`,
        silent: true
    });
    recordDeckStartForCurrentGame();

    if (state.gameMode === "cpu" && state.chooser === "cpu") {
        scheduleCpuTurn();
    }

    if (state.gameMode === "online") {
        sendOnlineState("game-started");
        saveOnlineHostAutosave("start", { force: true });
    }
}

function render() {
    renderDeckSelection();
    renderSavedGames();
    renderOnlinePanel();
    renderPlayerStatsPanel();

    const currentDeck = state.currentDeck;
    const playerCard = (state.resolving && state.resolvingCards) ? state.resolvingCards.player : state.playerDeck[0];
    const cpuCard = (state.resolving && state.resolvingCards) ? state.resolvingCards.cpu : state.cpuDeck[0];
    const playerCardHidden = shouldHideCard("player");
    const cpuCardHidden = shouldHideCard("cpu");

    elements.playerScoreLabel.textContent = getSideLabel("player");
    elements.cpuScoreLabel.textContent = getSideLabel("cpu");
    elements.playerOwnerLabel.textContent = getSideLabel("player");
    elements.cpuOwnerLabel.textContent = getSideLabel("cpu");
    elements.gamePlayerLabel.textContent = getSideLabel("player");
    elements.gameCpuLabel.textContent = getSideLabel("cpu");
    const cpuModeActive = state.modeConfirmed && state.gameMode === "cpu";
    const onlineModeActive = state.modeConfirmed && state.gameMode === "online";
    elements.modeCpuButton.classList.toggle("is-active", cpuModeActive);
    elements.modeOnlineButton.classList.toggle("is-active", onlineModeActive);
    elements.modeCpuButton.setAttribute("aria-pressed", String(cpuModeActive));
    elements.modeOnlineButton.setAttribute("aria-pressed", String(onlineModeActive));
    if (elements.gameModeCpuButton) {
        elements.gameModeCpuButton.classList.toggle("is-active", cpuModeActive);
        elements.gameModeCpuButton.setAttribute("aria-pressed", String(cpuModeActive));
    }
    if (elements.gameModeOnlineButton) {
        elements.gameModeOnlineButton.classList.toggle("is-active", onlineModeActive);
        elements.gameModeOnlineButton.setAttribute("aria-pressed", String(onlineModeActive));
    }

    elements.newGameButton.disabled = !currentDeck || state.gameMode === "online";
    elements.saveGameButton.disabled = !currentDeck || state.resolving || state.gameOver || state.gameMode === "online";
    // game-new-game-button removed from sidebar
    elements.gameSaveButton.disabled = !currentDeck || state.resolving || state.gameOver || state.gameMode === "online";
    elements.gameArea.classList.toggle("is-hidden", !currentDeck || state.selectionOpen);
    elements.startPanel.classList.toggle("is-hidden", !state.selectionOpen);
    elements.soundToggleButton.textContent = soundEnabled() ? "Sound an" : "Sound aus";
    elements.soundToggleButton.setAttribute("aria-pressed", String(soundEnabled()));
    elements.gameSoundToggleButton.textContent = soundEnabled() ? "Sound an" : "Sound aus";
    elements.gameSoundToggleButton.setAttribute("aria-pressed", String(soundEnabled()));
    elements.saveFeedback.textContent = state.saveFeedback;
    renderRogueliteShopInfo();
    renderRogueliteJokerPanel();

    if (!currentDeck) {
        elements.deckTitleLine.textContent = "Waehle zuerst ein Deck fuer die Partie.";
        elements.heroCopy.textContent = state.gameMode === "online"
            ? "Stelle zuerst die Online-Verbindung her, suche ein Match und waehle dann ein Deck fuer beide Spieler."
            : "Suche dir ein 32-Karten-Deck aus und spiele danach gegen die CPU oder lokal zu zweit.";
        elements.playerCount.textContent = "0";
        elements.cpuCount.textContent = "0";
        elements.turnIndicator.textContent = "-";
        elements.statusText.textContent = "Waehle ein Deck, um zu starten.";
        elements.resultText.textContent = "Noch keine Runde gespielt.";
        elements.categoryPill.textContent = "Noch keine Kategorie gewaehlt";
        elements.gameDeckTitle.textContent = "-";
        elements.gameDeckDescription.textContent = "-";
        elements.gamePlayerCount.textContent = "0";
        elements.gameCpuCount.textContent = "0";
        elements.gameTurnIndicator.textContent = "-";
        if (elements.roundCounter) {
            elements.roundCounter.textContent = "-";
        }
        elements.saveFeedback.textContent = state.saveFeedback;
        renderCard(elements.playerName, elements.playerArchetype, elements.playerStats, elements.playerImage, elements.playerVisualBadge, null, canSideInteract("player"), "player", playerCardHidden);
        renderCard(elements.cpuName, elements.cpuArchetype, elements.cpuStats, elements.cpuImage, elements.cpuVisualBadge, null, canSideInteract("cpu"), "cpu", cpuCardHidden);
        elements.historyList.innerHTML = "";
        return;
    }

    elements.deckTitleLine.textContent = `${currentDeck.title} - ${currentDeck.cards.length} Karten`;
    elements.heroCopy.textContent = currentDeck.description;
    elements.playerCount.textContent = state.playerDeck.length;
    elements.cpuCount.textContent = state.cpuDeck.length;
    elements.turnIndicator.textContent = state.gameOver ? "Ende" : getSideLabel(state.chooser);
    elements.statusText.textContent = buildStatusText();
    elements.resultText.textContent = buildResultText();
    elements.gameDeckTitle.textContent = `${currentDeck.title}`;
    elements.gameDeckDescription.textContent = currentDeck.description;
    elements.gamePlayerCount.textContent = state.playerDeck.length;
    elements.gameCpuCount.textContent = state.cpuDeck.length;
    elements.gameTurnIndicator.textContent = state.gameOver ? "Ende" : getSideLabel(state.chooser);
    if (elements.roundCounter) {
        elements.roundCounter.textContent = String(state.round || 0);
    }
    elements.categoryPill.textContent = state.selectedCategory
        ? `${getCategory(state.selectedCategory).label} - ${getCategory(state.selectedCategory).hint}`
        : state.tiePool.length > 0
            ? `Pool: ${state.tiePool.length} Karten warten auf den Sieger`
            : "Noch keine Kategorie gewaehlt";

    renderCard(elements.playerName, elements.playerArchetype, elements.playerStats, elements.playerImage, elements.playerVisualBadge, playerCard, canSideInteract("player"), "player", playerCardHidden);
    renderCard(elements.cpuName, elements.cpuArchetype, elements.cpuStats, elements.cpuImage, elements.cpuVisualBadge, cpuCard, canSideInteract("cpu"), "cpu", cpuCardHidden);
    renderHistory();

    elements.playerStats.parentElement.classList.toggle("pulse-turn", !state.gameOver && state.chooser === "player" && !state.resolving);
    elements.cpuStats.parentElement.classList.toggle("pulse-turn", !state.gameOver && state.chooser === "cpu" && !state.resolving);
}

function renderRogueliteJokerPanel() {
    const panel = elements.rogueliteJokerPanel;
    const list = elements.rogueliteJokerList;
    if (!panel || !list) {
        return;
    }

    const isRogueliteActive = Boolean(window.rogueliteIsActive && window.rogueliteIsActive());
    panel.classList.toggle("is-hidden", !isRogueliteActive);
    if (!isRogueliteActive) {
        list.innerHTML = "";
        return;
    }

    const jokers = window.rogueliteGetActiveJokers ? window.rogueliteGetActiveJokers() : [];
    if (!jokers.length) {
        list.innerHTML = '<div class="game-roguelite-joker-item"><span class="game-roguelite-joker-icon">-</span><div><span class="game-roguelite-joker-title">Noch kein Joker</span><span class="game-roguelite-joker-desc">Du kannst Joker im Shop kaufen.</span></div></div>';
        return;
    }

    list.innerHTML = jokers
        .map((joker) => {
            const icon = escapeHtml(joker.icon || "*");
            const label = escapeHtml(joker.label || joker.id || "Joker");
            const description = escapeHtml(joker.description || "");
            return `<div class="game-roguelite-joker-item"><span class="game-roguelite-joker-icon">${icon}</span><div><span class="game-roguelite-joker-title">${label}</span><span class="game-roguelite-joker-desc">${description}</span></div></div>`;
        })
        .join("");
}

function renderDeckSelection() {
    const waitingForMode = !state.modeConfirmed && !(state.gameMode === "online" && state.online.lobby);

    elements.deckList.innerHTML = "";
    elements.deckCountPill.textContent = `${state.availableDecks.length} Deck${state.availableDecks.length === 1 ? "" : "s"}`;
    if (waitingForMode) {
        elements.startPanelCopy.textContent = "Waehle zuerst den Spielmodus. Danach kannst du ein Deck auswaehlen.";
    } else if (state.gameMode === "online") {
        elements.startPanelCopy.textContent = state.online.lobby
            ? "Beide Spieler sehen dieselbe Match-Lobby. Jeder waehlt ein Deck. Bei gleicher Wahl wird dieses gespielt, sonst entscheidet der Zufall zwischen beiden Decks."
            : "Im Online-Modus wird erst nach erfolgreichem Matchmaking ein gemeinsames Match erstellt.";
    } else {
        elements.startPanelCopy.textContent = state.availableDecks.length > 1
            ? "Verfuegbar sind Standard-Decks und deine serverseitig hinterlegten Zusatzdecks."
            : "Aktuell ist ein Standard-Deck verfuegbar. Weitere Decks kannst du ueber die Admin-Seite speichern.";
    }

    state.availableDecks.forEach((deck) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "deck-card";
        button.disabled = waitingForMode || (state.gameMode === "online" && !state.online.lobby);

        const coverSrc = deck.coverImage || (deck.cards[0]?.image) || "";
        const imageHtml = coverSrc
            ? `<div class="deck-card-cover" style="background-image: url('${coverSrc}')"></div>`
            : `<div class="deck-card-cover deck-card-cover--placeholder"><span>${escapeHtml(deck.title.charAt(0))}</span></div>`;

        const popularityLine = buildDeckPopularityLine(deck.id);
        button.innerHTML = `
            ${imageHtml}
            <div class="deck-card-footer">
                <strong class="deck-card-title">${escapeHtml(deck.title)}</strong>
                <span class="deck-card-meta">${deck.cards.length} Karten · ${deck.categories.length} Kat.</span>
                <span class="deck-card-rating">${escapeHtml(popularityLine)}</span>
            </div>
        `;
        button.addEventListener("click", () => chooseDeck(deck.id));
        elements.deckList.appendChild(button);
    });

    renderDeckRanking();
}

function renderDeckRanking() {
    const panel = elements.deckRankingPanel;
    const topLikedList = elements.deckRankingTopLiked;
    const mostPlayedList = elements.deckRankingMostPlayed;
    if (!panel || !topLikedList || !mostPlayedList) {
        return;
    }

    const rankingRows = state.availableDecks.map((deck) => {
        const stats = getDeckPopularity(deck.id);
        const votes = stats.up + stats.down;
        const approval = votes > 0 ? Math.round((stats.up / votes) * 100) : 0;
        return {
            deckId: deck.id,
            title: deck.title,
            started: stats.started,
            completed: stats.completed,
            open: stats.open,
            up: stats.up,
            down: stats.down,
            votes,
            approval
        };
    });

    const hasAnyData = rankingRows.some((row) => row.started > 0 || row.votes > 0);
    panel.classList.toggle("is-hidden", !hasAnyData);
    if (!hasAnyData) {
        topLikedList.innerHTML = "";
        mostPlayedList.innerHTML = "";
        return;
    }

    const topLiked = rankingRows
        .filter((row) => row.votes >= DECK_RANKING_MIN_VOTES)
        .sort((a, b) => b.approval - a.approval || b.votes - a.votes || b.started - a.started)
        .slice(0, 3);

    const mostPlayed = rankingRows
        .filter((row) => row.started > 0)
        .sort((a, b) => b.started - a.started || b.completed - a.completed || b.votes - a.votes)
        .slice(0, 3);

    if (!topLiked.length) {
        topLikedList.innerHTML = `<li>Noch keine Bewertungen (mindestens ${DECK_RANKING_MIN_VOTES} Votes noetig).</li>`;
    } else {
        topLikedList.innerHTML = topLiked
            .map((row) => `<li>${escapeHtml(row.title)} - ${row.approval}% positiv (${row.votes} Votes)</li>`)
            .join("");
    }

    if (!mostPlayed.length) {
        mostPlayedList.innerHTML = "<li>Noch keine Starts vorhanden.</li>";
    } else {
        mostPlayedList.innerHTML = mostPlayed
            .map((row) => `<li>${escapeHtml(row.title)} - ${row.started} Starts (${row.open} offen)</li>`)
            .join("");
    }
}

function renderSavedGames() {
    const saves = normalizeSavedGames(state.savedGames);
    elements.savedGamesList.innerHTML = "";
    elements.saveCountPill.textContent = `${saves.length} Save${saves.length === 1 ? "" : "s"}`;

    if (!saves.length) {
        const empty = document.createElement("p");
        empty.className = "saved-game-empty";
        empty.textContent = "Noch keine Spielstaende gespeichert.";
        elements.savedGamesList.appendChild(empty);
        return;
    }

    saves.forEach((saveGame) => {
        const deck = findDeckById(saveGame.deckId);
        const isOnlineHostRecovery = saveGame.gameMode === "online-host";
        const saveMode = isOnlineHostRecovery ? "online" : (saveGame.gameMode === "pvp" ? "pvp" : "cpu");
        const savePlayerLabel = saveMode === "pvp" ? "Spieler 1" : "Du";
        const saveCpuLabel = saveMode === "pvp" ? "Spieler 2" : "CPU";
        const loadDisabled = !deck
            || (state.gameMode === "online" && !isOnlineHostRecovery)
            || (state.gameMode === "online" && isOnlineHostRecovery && (!state.online.lobby || !isOnlineHost()));
        const item = document.createElement("article");
        item.className = "saved-game-card";
        const autosaveBadge = saveGame.isAutosave ? ' <span class="saved-game-badge">Auto</span>' : "";
        const modeBadge = isOnlineHostRecovery
            ? ' <span class="saved-game-badge">Online-Host</span>'
            : (saveMode === "pvp" ? ' <span class="saved-game-badge">2P</span>' : ' <span class="saved-game-badge">CPU</span>');
        const warning = !deck
            ? '<p class="saved-game-warning">Dieses Deck ist nicht mehr verfuegbar. Der Spielstand kann aktuell nicht geladen werden.</p>'
            : state.gameMode === "online" && !isOnlineHostRecovery
                ? '<p class="saved-game-warning">Lokale Saves koennen nicht direkt in eine laufende Online-Verbindung geladen werden.</p>'
                : state.gameMode === "online" && isOnlineHostRecovery && (!state.online.lobby || !isOnlineHost())
                    ? '<p class="saved-game-warning">Host-Recovery kann im Online-Modus nur als Host in einer Lobby geladen werden.</p>'
                : "";
        item.innerHTML = `
            <div class="saved-game-topline">
                <strong class="saved-game-name">${escapeHtml(saveGame.name)}${autosaveBadge}${modeBadge}</strong>
                <span class="saved-game-meta">${escapeHtml(formatSaveTimestamp(saveGame.savedAt))}</span>
            </div>
            <div class="saved-game-meta">Slot ${escapeHtml(saveGame.slot || "-")} · ${escapeHtml(saveGame.deckTitle)} · Runde ${saveGame.round} · ${savePlayerLabel} ${saveGame.playerCount} / ${saveCpuLabel} ${saveGame.cpuCount}${saveGame.tiePoolCount ? ` · Pool ${saveGame.tiePoolCount}` : ""}</div>
            ${warning}
            <div class="saved-game-actions">
                <button type="button" ${loadDisabled ? "disabled" : ""} data-action="load">Fortsetzen</button>
                <button type="button" class="saved-game-delete" data-action="delete">Loeschen</button>
            </div>
        `;

        item.querySelector('[data-action="load"]').addEventListener("click", () => loadSavedGame(saveGame.id));
        item.querySelector('[data-action="delete"]').addEventListener("click", () => deleteSavedGame(saveGame.id));
        elements.savedGamesList.appendChild(item);
    });
}

function renderOnlinePanel() {
    const isOnlineMode = state.gameMode === "online";
    elements.onlinePanel.classList.toggle("is-hidden", !isOnlineMode);
    if (!isOnlineMode) {
        return;
    }

    if (elements.onlineFeedback) {
        elements.onlineFeedback.textContent = state.saveFeedback || state.online.status || "";
    }

    // Incoming challenge notification
    const challengeNotif = elements.onlineChallengeNotification;
    const incoming = state.online.incomingChallenge;
    if (incoming && !state.online.lobby) {
        challengeNotif.classList.remove("is-hidden");
        challengeNotif.innerHTML = `
            <strong>${escapeHtml(incoming)}</strong> fordert dich heraus!
            <button type="button" class="action-button" id="challenge-accept-btn">Annehmen</button>
            <button type="button" class="ghost-button" id="challenge-decline-btn">Ablehnen</button>
        `;
        document.getElementById("challenge-accept-btn").addEventListener("click", acceptChallenge);
        document.getElementById("challenge-decline-btn").addEventListener("click", declineChallenge);
    } else {
        challengeNotif.classList.add("is-hidden");
        challengeNotif.innerHTML = "";
    }

    // Users list with challenge buttons
    elements.onlineUsersList.innerHTML = "";
    if (!state.online.serverConnected) {
        const item = document.createElement("li");
        item.className = "online-user-item";
        item.textContent = "Verbinde...";
        elements.onlineUsersList.appendChild(item);
    } else if (!state.online.users.length) {
        const item = document.createElement("li");
        item.className = "online-user-item";
        item.textContent = "Aktuell ist niemand sonst online.";
        elements.onlineUsersList.appendChild(item);
    } else {
        state.online.users.filter((user) => user.username !== state.authUser.username).forEach((user) => {
            const item = document.createElement("li");
            item.className = "online-user-item";
            const canChallenge = user.status === "online" && !state.online.lobby && state.online.serverConnected;
            const isOutgoing = state.online.outgoingChallenge === user.username;
            let actionHtml = "";
            if (isOutgoing) {
                actionHtml = `<button type="button" class="ghost-button challenge-btn" data-username="${escapeHtml(user.username)}" data-action="cancel">Anfrage zurückziehen</button>`;
            } else if (canChallenge) {
                actionHtml = `<button type="button" class="secondary-button challenge-btn" data-username="${escapeHtml(user.username)}" data-action="send">Herausfordern</button>`;
            }
            item.innerHTML = `<span>${escapeHtml(user.username)}</span><span class="online-user-tag">${escapeHtml(formatPresenceStatus(user.status))}</span>${actionHtml}`;
            const btn = item.querySelector(".challenge-btn");
            if (btn) {
                btn.addEventListener("click", () => {
                    if (btn.dataset.action === "send") {
                        sendChallenge(user.username);
                    } else {
                        cancelChallenge();
                    }
                });
            }
            elements.onlineUsersList.appendChild(item);
        });
    }

    const lobby = state.online.lobby;
    const inLobby = Boolean(lobby);
    const hostRecovery = getLatestOnlineHostRecoverySave();
    if (!inLobby) {
        elements.onlineLobbyText.textContent = "Noch kein Match aktiv.";
        elements.onlineReadyButton.disabled = true;
        elements.onlineReadyButton.textContent = "Bereit";
        elements.onlineLeaveLobbyButton.disabled = true;
        elements.onlineStartLobbyButton.disabled = true;
        if (elements.onlineHostRecoveryButton) {
            elements.onlineHostRecoveryButton.disabled = true;
            elements.onlineHostRecoveryButton.textContent = "Host-Recovery laden";
        }
        return;
    }

    const localNameKey = normalizeUsername(state.authUser.username);
    const isLocalHost = normalizeUsername(lobby.host) === localNameKey;
    const localKey = isLocalHost ? "host" : "guest";
    const localReady = Boolean(lobby.ready[localKey]);
    const hostReady = Boolean(lobby.ready.host);
    const guestReady = Boolean(lobby.ready.guest);
    const hostDeckId = lobby.hostDeckId || "";
    const guestDeckId = lobby.guestDeckId || "";
    const legacyDeckId = lobby.selectedDeckId || "";
    const hostDeck = hostDeckId ? findDeckById(hostDeckId) : (legacyDeckId ? findDeckById(legacyDeckId) : null);
    const guestDeck = guestDeckId ? findDeckById(guestDeckId) : (legacyDeckId ? findDeckById(legacyDeckId) : null);
    const bothDecksChosen = Boolean((hostDeckId && guestDeckId) || legacyDeckId);
    const sameDeckChosen = Boolean(legacyDeckId) || (Boolean(hostDeckId && guestDeckId) && hostDeckId === guestDeckId);
    const finalDeckText = bothDecksChosen
        ? (sameDeckChosen
            ? (hostDeck ? hostDeck.title : "gleiches Deck")
            : `Zufall aus ${hostDeck ? hostDeck.title : "Deck 1"} / ${guestDeck ? guestDeck.title : "Deck 2"}`)
        : "noch nicht festgelegt";
    const opponentName = getRemoteOnlineUsername();
    elements.onlineLobbyText.textContent = `Du spielst gegen ${opponentName}. ${lobby.host} waehlt: ${hostDeck ? hostDeck.title : "-"} (${hostReady ? "bereit" : "nicht bereit"}). ${lobby.guest} waehlt: ${guestDeck ? guestDeck.title : "-"} (${guestReady ? "bereit" : "nicht bereit"}). Match-Deck: ${finalDeckText}.`;
    elements.onlineReadyButton.disabled = false;
    elements.onlineReadyButton.textContent = localReady ? "Bereit zuruecknehmen" : "Bereit setzen";
    elements.onlineLeaveLobbyButton.disabled = false;
    elements.onlineStartLobbyButton.disabled = false;
    if (elements.onlineHostRecoveryButton) {
        const recoveryAvailable = Boolean(hostRecovery);
        elements.onlineHostRecoveryButton.disabled = !(recoveryAvailable && isLocalHost);
        elements.onlineHostRecoveryButton.textContent = recoveryAvailable
            ? `Host-Recovery laden (${formatSaveTimestamp(hostRecovery.savedAt)})`
            : "Host-Recovery laden";
    }
}

function renderCard(nameElement, archetypeElement, listElement, imageElement, badgeElement, card, interactive, side, hidden = false) {
    listElement.innerHTML = "";
    const cardVisualElement = imageElement.parentElement;
    cardVisualElement.classList.toggle("card-hidden", hidden);
    listElement.classList.toggle("stats-hidden", hidden);

    if (!card) {
        nameElement.textContent = "Kein Eintrag";
        archetypeElement.textContent = state.currentDeck ? "Stapel leer" : "Noch kein Deck";
        imageElement.src = buildGarageImage();
        badgeElement.textContent = "Keine Karte";
        renderRogueliteUpgradeBadge(cardVisualElement, null, hidden);
        return;
    }

    nameElement.textContent = hidden ? "Unbekannte Karte" : card.name;
    archetypeElement.textContent = hidden ? `${getSideLabel(side)} verdeckt` : card.archetype;
    imageElement.src = hidden ? HIDDEN_CARD_ARTWORK : buildCardArtwork(card);
    badgeElement.textContent = hidden ? "Wird beim Vergleich gezeigt" : buildVisualBadge(card);
    renderRogueliteUpgradeBadge(cardVisualElement, card, hidden);

    state.currentDeck.categories.forEach((category) => {
        const item = document.createElement("li");
        item.className = "stat-item";
        const isSelected = state.selectedCategory === category.key;
        const outcomeClass = getOutcomeClass(category.key, side);
        const classNames = [interactive ? "stat-button" : "stat-display"];
        classNames.push(side === "player" ? "stat-side-player" : "stat-side-cpu");

        if (isSelected) {
            classNames.push("stat-selected");
        }
        if (outcomeClass) {
            classNames.push(outcomeClass);
        }

        if (interactive) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = classNames.join(" ");
            button.disabled = state.chooser !== side || state.resolving || state.gameOver;
            button.innerHTML = buildStatMarkup(category.label, category.hint, formatValue(category.key, card.stats[category.key]));
            button.addEventListener("click", () => {
                unlockAudio();
                playSound("click");
                playRound(category.key, side);
            });
            item.appendChild(button);
        } else {
            const display = document.createElement("div");
            display.className = classNames.join(" ");
            display.innerHTML = hidden
                ? buildStatMarkup(category.label, "Verdeckt", "???")
                : buildStatMarkup(category.label, category.hint, formatValue(category.key, card.stats[category.key]));
            item.appendChild(display);
        }

        listElement.appendChild(item);
    });
}

function renderRogueliteUpgradeBadge(cardVisualElement, card, hidden) {
    if (!cardVisualElement) {
        return;
    }

    let badge = cardVisualElement.querySelector(".rl-upgrade-badge");
    const hideBadge = !card
        || hidden
        || !window.rogueliteIsActive
        || !window.rogueliteIsActive()
        || !window.rogueliteGetCardUpgrade;

    if (hideBadge) {
        if (badge) {
            badge.remove();
        }
        return;
    }

    const upgrade = window.rogueliteGetCardUpgrade(card.name);
    const badgeData = getRogueliteUpgradeBadgeData(upgrade);
    if (!badgeData) {
        if (badge) {
            badge.remove();
        }
        return;
    }

    if (!badge) {
        badge = document.createElement("div");
        badge.className = "rl-upgrade-badge";
        cardVisualElement.appendChild(badge);
    }

    badge.className = `rl-upgrade-badge ${badgeData.className || "rl-upgrade-badge-generic"}`;
    badge.textContent = `${badgeData.icon} ${badgeData.label}`;
    badge.setAttribute("title", badgeData.title);
}

function getRogueliteUpgradeBadgeData(upgrade) {
    if (!upgrade || !upgrade.type) {
        return null;
    }

    if (upgrade.type === "boost") {
        return { icon: "⬆", label: "Boost", title: "Upgrade: Boost", className: "rl-upgrade-badge-boost" };
    }
    if (upgrade.type === "magnet") {
        return { icon: "🧲", label: "Magnet", title: "Upgrade: Magnet", className: "rl-upgrade-badge-magnet" };
    }
    if (upgrade.type === "shield") {
        if (upgrade.shieldUsed) {
            return { icon: "🛡", label: "Schild leer", title: "Upgrade: Schild (bereits verbraucht)", className: "rl-upgrade-badge-shield-used" };
        }
        return { icon: "🛡", label: "Schild", title: "Upgrade: Schild", className: "rl-upgrade-badge-shield" };
    }

    return { icon: "★", label: String(upgrade.type), title: `Upgrade: ${String(upgrade.type)}`, className: "rl-upgrade-badge-generic" };
}

function playRound(categoryKey, pickedBy, options = {}) {
    if (state.resolving || state.gameOver || !state.currentDeck) {
        return;
    }

    if (state.gameMode === "online" && !state.online.gameStarted) {
        state.saveFeedback = "Die Online-Verbindung ist aktuell nicht aktiv.";
        render();
        return;
    }

    if (state.gameMode === "online" && !options.fromRemote && !isOnlineHost()) {
        if (pickedBy !== getLocalOnlineSeat()) {
            return;
        }
        void sendAction({ action: "game-move", categoryKey });
        state.saveFeedback = `Kategorie ${getCategory(categoryKey).label} an den Gegenspieler gesendet.`;
        render();
        return;
    }

    const playerCard = state.playerDeck[0];
    const cpuCard = state.cpuDeck[0];

    if (!playerCard || !cpuCard) {
        finishGame();
        return;
    }

    state.resolving = true;
    state.resolvingCards = { player: playerCard, cpu: cpuCard };
    state.selectedCategory = categoryKey;
    triggerDuelAnimations();

    const playerValue = playerCard.stats[categoryKey];
    const cpuValue = cpuCard.stats[categoryKey];
    const comparison = compareValues(categoryKey, playerValue, cpuValue);
    const roundWinner = comparison > 0 ? "player" : comparison < 0 ? "cpu" : "draw";
    const pickedByLabel = getSideLabel(pickedBy);
    const category = getCategory(categoryKey);
    const categoryLabel = category.label;
    const winRuleLabel = category.higherWins ? "Höher gewinnt" : "Niedriger gewinnt";
    const resultLine = `${pickedByLabel} ${getChooseVerb(pickedBy)} ${categoryLabel} (${winRuleLabel}): ${getSideLabel("player")} ${formatValue(categoryKey, playerValue)} vs ${getSideLabel("cpu")} ${formatValue(categoryKey, cpuValue)}.`;
    const stakedCards = [state.playerDeck.shift(), state.cpuDeck.shift()];
    const pooledCards = [...state.tiePool];

    if (comparison > 0) {
        state.lastOutcome = { winner: "player", category: categoryKey };
        state.tiePool = [];
        state.playerDeck.push(...stakedCards, ...pooledCards);
        state.chooser = "player";
        playSound("roundWin");
        addHistory(`${resultLine} ${getSideLabel("player")} ${getTakeVerb("player")} ${stakedCards.length + pooledCards.length} Karten${pooledCards.length ? " inklusive Pool." : "."}`, getHistoryToneForWinner("player"));
    } else if (comparison < 0) {
        state.lastOutcome = { winner: "cpu", category: categoryKey };
        state.tiePool = [];
        state.cpuDeck.push(...stakedCards, ...pooledCards);
        state.chooser = "cpu";
        playSound(state.gameMode === "cpu" ? "roundLose" : "roundWin");
        addHistory(`${resultLine} ${getSideLabel("cpu")} ${getTakeVerb("cpu")} ${stakedCards.length + pooledCards.length} Karten${pooledCards.length ? " inklusive Pool." : "."}`, getHistoryToneForWinner("cpu"));
    } else {
        state.lastOutcome = { winner: "draw", category: categoryKey };
        state.tiePool.push(...stakedCards);
        playSound("draw");
        addHistory(`${resultLine} Gleichstand. ${state.tiePool.length} Karten liegen jetzt im Pool.`, "draw");
    }

    render();
    triggerOutcomeAnimations(state.lastOutcome.winner);

    if (state.gameMode === "online") {
        sendOnlineState("round-resolved");
    }

    const roundResolveDelayMs = state.gameMode === "online" ? getOnlineDuelDelayMs() : 3000;
    roundTimerId = window.setTimeout(() => {
        if (window.rogueliteOnRoundResult && state.gameMode === "cpu") {
            window.rogueliteOnRoundResult(
                roundWinner,
                playerCard ? playerCard.name : "",
                cpuCard ? cpuCard.name : "",
                state.playerDeck.length,
                state.cpuDeck.length
            );
        }

        state.resolving = false;
        state.resolvingCards = null;
        if (resolvePoolByExhaustion()) {
            finishGame();
            return;
        }

        if (state.playerDeck.length === 0 || state.cpuDeck.length === 0) {
            finishGame();
            return;
        }

        state.round += 1;
        state.selectedCategory = null;
        state.lastOutcome = null;
        saveGameSnapshot({
            id: buildAutosaveId(state.currentDeck.id),
            name: `Auto-Save - ${state.currentDeck.title}`,
            slot: "autosave",
            silent: true
        });
        render();
        triggerRevealAnimations();

        if (state.gameMode === "online") {
            sendOnlineState("round-ready");
        }

        if (state.gameMode === "cpu" && state.chooser === "cpu") {
            scheduleCpuTurn();
        }
    }, roundResolveDelayMs);
}

function scheduleCpuTurn() {
    if (state.gameMode !== "cpu" || state.gameOver || state.resolving || state.chooser !== "cpu") {
        return;
    }

    const cpuTurnSpeedMs = getCpuTurnSpeedMs();
    const preThinkDelayMs = Math.max(220, Math.round(cpuTurnSpeedMs * 0.35));
    const showCategoryDelayMs = Math.max(320, cpuTurnSpeedMs - preThinkDelayMs);

    cpuTimerId = window.setTimeout(() => {
        const cpuCard = state.cpuDeck[0];
        if (!cpuCard || state.gameOver || state.resolving || state.chooser !== "cpu") {
            return;
        }

        // Phase 1: zeige gewaehlte Kategorie fuer 1100ms bevor die Runde ausgeloest wird
        const categoryKey = chooseCpuCategory(cpuCard);
        state.cpuThinking = true;
        state.selectedCategory = categoryKey;
        playSound("cpuThink");
        applyTemporaryClass(elements.cpuCard, "cpu-thinking", Math.max(280, showCategoryDelayMs - 40));
        render();

        // Phase 2: Runde ausloesen
        cpuTimerId = window.setTimeout(() => {
            state.cpuThinking = false;
            if (!state.gameOver && !state.resolving && state.chooser === "cpu") {
                playRound(categoryKey, "cpu");
            }
        }, showCategoryDelayMs);
    }, preThinkDelayMs);
}

function getCpuTurnSpeedMs() {
    const rawValue = Number(window.localStorage.getItem(CPU_TURN_SPEED_KEY));
    if (!Number.isFinite(rawValue)) {
        return CPU_TURN_SPEED_DEFAULT;
    }
    return Math.min(CPU_TURN_SPEED_MAX, Math.max(CPU_TURN_SPEED_MIN, Math.round(rawValue)));
}

function chooseCpuCategory(card) {
    const categories = state.currentDeck.categories;

    // Score jede Kategorie 0–1: wie stark ist dieser Stat relativ zu allen Karten im Deck?
    const scores = categories.map((category) => {
        const extremes = state.statExtremes[category.key];
        const span = extremes.max - extremes.min || 1;
        const score = category.higherWins
            ? (card.stats[category.key] - extremes.min) / span
            : (extremes.max - card.stats[category.key]) / span;
        return { key: category.key, score };
    });

    // Risikobereitschaft anhand des aktuellen Spielstands bestimmen
    const total = state.cpuDeck.length + state.playerDeck.length;
    const advantage = total > 0 ? (state.cpuDeck.length - state.playerDeck.length) / total : 0;
    // advantage: +1 = CPU gewinnt haushoch, -1 = CPU liegt stark zurueck

    // Temperatur steuert Zufaelligkeit (Softmax):
    //   niedrig → fast deterministisch (spielt besten Stat)
    //   hoch    → fast zufaellig (unberechenbar)
    let temperature;
    if (advantage > 0.25) {
        temperature = 0.3;   // Komfortabler Vorsprung → sicher und berechenbar spielen
    } else if (advantage < -0.25) {
        temperature = 1.4;   // Deutlich hinten → riskant und unberechenbar
    } else {
        temperature = 0.75;  // Ausgeglichenes Spiel → gemischte Strategie
    }

    // 8% Chance auf spontanen Zufallszug (Bauchgefuehl / Versehen)
    if (Math.random() < 0.08) {
        return categories[Math.floor(Math.random() * categories.length)].key;
    }

    // Softmax-gewichtete Zufallsauswahl: bessere Stats wahrscheinlicher, aber nicht garantiert
    const weights = scores.map((s) => ({ key: s.key, w: Math.exp(s.score / temperature) }));
    const totalWeight = weights.reduce((sum, s) => sum + s.w, 0);
    let rand = Math.random() * totalWeight;
    for (const item of weights) {
        rand -= item.w;
        if (rand <= 0) {
            return item.key;
        }
    }

    // Fallback: besten Stat nehmen
    return scores.reduce((best, s) => s.score > best.score ? s : best).key;
}

function showGameOverOverlay() {
    const { gameOverOverlay, gameOverBanner, gameOverText } = elements;
    if (!gameOverOverlay || !gameOverBanner || !gameOverText) {
        return;
    }

    const playerWon = state.playerDeck.length > state.cpuDeck.length;
    const cpuWon = state.cpuDeck.length > state.playerDeck.length;
    gameOverText.textContent = playerWon ? "GEWONNEN!" : cpuWon ? "VERLOREN!" : "UNENTSCHIEDEN!";
    gameOverBanner.className = `game-over-banner ${playerWon ? "is-win" : cpuWon ? "is-lose" : "is-draw"}`;
    gameOverOverlay.classList.remove("is-hidden");
    setGameOverVoteControls(state.deckVoteAskedForGame);

    gameOverTimerId = window.setTimeout(() => {
        gameOverTimerId = null;
        hideGameOverOverlay();
        state.selectionOpen = true;
        state.modeConfirmed = false;
        render();
    }, 7000);
}

function hideGameOverOverlay() {
    if (gameOverTimerId !== null) {
        window.clearTimeout(gameOverTimerId);
        gameOverTimerId = null;
    }
    if (elements.gameOverOverlay) {
        elements.gameOverOverlay.classList.add("is-hidden");
    }
    setGameOverVoteControls(false);
}

function readPlayerStatsStore() {
    try {
        const rawValue = window.localStorage.getItem(PLAYER_STATS_KEY);
        if (!rawValue) {
            return {};
        }

        const parsed = JSON.parse(rawValue);
        if (!parsed || typeof parsed !== "object") {
            return {};
        }

        return parsed;
    } catch {
        return {};
    }
}

function writePlayerStatsStore(store) {
    window.localStorage.setItem(PLAYER_STATS_KEY, JSON.stringify(store));
}

function normalizePlayerStatsEntry(entry, fallbackUsername) {
    const username = String(entry?.username || fallbackUsername || "").trim();
    const normalizedGlobalWon = Number(entry?.global?.won);
    const normalizedGlobalLost = Number(entry?.global?.lost);
    const sourceOpponents = entry?.opponents && typeof entry.opponents === "object" ? entry.opponents : {};
    const opponents = {};

    Object.entries(sourceOpponents).forEach(([key, value]) => {
        const opponentKey = normalizeUsername(key);
        if (!opponentKey) {
            return;
        }

        opponents[opponentKey] = {
            name: String(value?.name || key || "Gegner").trim() || "Gegner",
            won: Number.isFinite(Number(value?.won)) ? Math.max(0, Number(value.won)) : 0,
            lost: Number.isFinite(Number(value?.lost)) ? Math.max(0, Number(value.lost)) : 0
        };
    });

    return {
        username,
        global: {
            won: Number.isFinite(normalizedGlobalWon) ? Math.max(0, normalizedGlobalWon) : 0,
            lost: Number.isFinite(normalizedGlobalLost) ? Math.max(0, normalizedGlobalLost) : 0
        },
        opponents
    };
}

function getCurrentPlayerStats(options = {}) {
    const createIfMissing = Boolean(options.createIfMissing);
    if (!state.authUser) {
        return null;
    }

    const username = String(state.authUser.username || "").trim();
    const userKey = normalizeUsername(username);
    if (!userKey) {
        return null;
    }

    const store = readPlayerStatsStore();
    const current = store[userKey];
    if (!current && !createIfMissing) {
        return {
            username,
            global: { won: 0, lost: 0 },
            opponents: {}
        };
    }

    const normalizedEntry = normalizePlayerStatsEntry(current, username);
    store[userKey] = normalizedEntry;
    writePlayerStatsStore(store);
    return normalizedEntry;
}

function saveCurrentPlayerStats(entry) {
    if (!state.authUser || !entry) {
        return;
    }

    const userKey = normalizeUsername(state.authUser.username);
    if (!userKey) {
        return;
    }

    const store = readPlayerStatsStore();
    store[userKey] = normalizePlayerStatsEntry(entry, state.authUser.username);
    writePlayerStatsStore(store);
}

function getStatsOpponentLabel() {
    if (state.gameMode === "online") {
        return getRemoteOnlineUsername() || "Gegner";
    }
    if (state.gameMode === "pvp") {
        return "Spieler 2";
    }
    return "CPU";
}

function getLocalMatchOutcome(winnerSide) {
    if (winnerSide === "draw") {
        return "draw";
    }

    if (state.gameMode === "online") {
        const localSeat = getLocalOnlineSeat();
        if (localSeat === "cpu") {
            return winnerSide === "cpu" ? "win" : "loss";
        }
        return winnerSide === "player" ? "win" : "loss";
    }

    return winnerSide === "player" ? "win" : "loss";
}

function recordFinishedMatchStats() {
    if (!state.authUser || state.statsRecordedForGame) {
        return;
    }

    const winnerSide = state.playerDeck.length > state.cpuDeck.length
        ? "player"
        : state.cpuDeck.length > state.playerDeck.length
            ? "cpu"
            : "draw";

    const outcome = getLocalMatchOutcome(winnerSide);
    state.statsRecordedForGame = true;

    if (outcome === "draw") {
        renderPlayerStatsPanel();
        return;
    }

    const stats = getCurrentPlayerStats({ createIfMissing: true });
    if (!stats) {
        return;
    }

    if (outcome === "win") {
        stats.global.won += 1;
    } else {
        stats.global.lost += 1;
    }

    const opponentLabel = getStatsOpponentLabel();
    const opponentKey = normalizeUsername(opponentLabel) || "gegner";
    if (!stats.opponents[opponentKey]) {
        stats.opponents[opponentKey] = {
            name: opponentLabel,
            won: 0,
            lost: 0
        };
    }

    if (outcome === "win") {
        stats.opponents[opponentKey].won += 1;
    } else {
        stats.opponents[opponentKey].lost += 1;
    }

    saveCurrentPlayerStats(stats);
    renderPlayerStatsPanel();
}

function renderPlayerStatsPanel() {
    const panel = elements.playerStatsPanel;
    const globalLine = elements.playerStatsGlobal;
    const opponentsList = elements.playerStatsOpponents;
    if (!panel || !globalLine || !opponentsList) {
        return;
    }

    if (!state.authUser) {
        panel.classList.add("is-hidden");
        globalLine.textContent = "Gesamt: 0 gewonnen / 0 verloren";
        opponentsList.innerHTML = "";
        return;
    }

    panel.classList.remove("is-hidden");

    const stats = getCurrentPlayerStats({ createIfMissing: false }) || {
        global: { won: 0, lost: 0 },
        opponents: {}
    };
    globalLine.textContent = `Gesamt: ${stats.global.won} gewonnen / ${stats.global.lost} verloren`;

    const opponentRows = Object.values(stats.opponents || {})
        .sort((left, right) => (right.won + right.lost) - (left.won + left.lost) || right.won - left.won)
        .slice(0, 6);

    if (opponentRows.length === 0) {
        opponentsList.innerHTML = '<li class="player-stats-empty">Noch keine Gegnerstatistik vorhanden.</li>';
        return;
    }

    opponentsList.innerHTML = opponentRows
        .map((row) => `<li><span>${escapeHtml(row.name)}</span><strong>${row.won} / ${row.lost}</strong></li>`)
        .join("");
}

function finishGame() {
    clearScheduledActions();
    state.gameOver = true;
    state.resolving = false;
    const playerWonGame = state.playerDeck.length > state.cpuDeck.length;

    if (state.playerDeck.length > state.cpuDeck.length) {
        playSound("gameWin");
        addHistory(`Spielende: ${getSideLabel("player")} hat alle Karten gewonnen.`, getHistoryToneForWinner("player"));
    } else if (state.cpuDeck.length > state.playerDeck.length) {
        playSound(state.gameMode === "cpu" ? "gameLose" : "gameWin");
        addHistory(`Spielende: ${getSideLabel("cpu")} hat alle Karten gewonnen.`, getHistoryToneForWinner("cpu"));
    } else {
        playSound("draw");
        addHistory("Spielende: Gleichstand.", "draw");
    }

    recordFinishedMatchStats();
    recordDeckCompletionAndAskVote({ source: "local-finish" });
    deleteAutosaveForDeckId(state.currentDeck ? state.currentDeck.id : "");

    render();

    showGameOverOverlay();

    persistGameLog("game-finished", {
        deckId: state.currentDeck ? state.currentDeck.id : null,
        round: state.round,
        winner: state.playerDeck.length > state.cpuDeck.length ? "player" : state.cpuDeck.length > state.playerDeck.length ? "cpu" : "draw",
        history: state.history.slice(0, 30)
    });

    if (window.rogueliteOnRunFinished && state.gameMode === "cpu") {
        window.rogueliteOnRunFinished(playerWonGame);
    }

    if (state.gameMode === "online") {
        sendOnlineState("game-over");
    }
}

function saveCurrentGame() {
    if (!state.currentDeck || state.resolving || state.gameOver || state.gameMode === "online") {
        if (state.gameMode === "online") {
            state.saveFeedback = "Online-Partien werden nicht als lokaler Save gespeichert.";
            render();
        } else if (state.gameOver) {
            state.saveFeedback = "Beendete Partien werden nicht gespeichert.";
            render();
        }
        return;
    }

    const defaultName = `${state.currentDeck.title} - Runde ${state.round}`;
    const inputName = window.prompt("Name fuer den Spielstand:", defaultName);
    if (inputName === null) {
        return;
    }

    const saveName = inputName.trim() || defaultName;
    saveGameSnapshot({ name: saveName });
    render();
}

function loadSavedGame(saveId) {
    const saves = state.savedGames;
    const snapshot = saves.find((entry) => entry.id === saveId);
    if (!snapshot) {
        state.saveFeedback = "Spielstand wurde nicht gefunden.";
        render();
        return;
    }

    const deck = findDeckById(snapshot.deckId);
    if (!deck) {
        state.saveFeedback = "Das zugehoerige Deck ist nicht mehr verfuegbar.";
        render();
        return;
    }

    const applySnapshotToBoard = () => {
        clearScheduledActions();
        state.currentDeck = deck;
        state.currentMatchId = String(snapshot.matchId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
        state.selectionOpen = false;
        state.playerDeck = Array.isArray(snapshot.playerDeck) ? snapshot.playerDeck : [];
        state.cpuDeck = Array.isArray(snapshot.cpuDeck) ? snapshot.cpuDeck : [];
        state.tiePool = Array.isArray(snapshot.tiePool) ? snapshot.tiePool : [];
        state.chooser = snapshot.chooser === "cpu" ? "cpu" : "player";
        state.round = Number(snapshot.round || 0);
        state.selectedCategory = null;
        state.history = Array.isArray(snapshot.history) ? snapshot.history : [];
        state.resolving = false;
        state.gameOver = Boolean(snapshot.gameOver);
        state.lastOutcome = null;
        state.statsRecordedForGame = false;
        state.deckStartRecordedForGame = false;
        state.deckCompletionRecordedForGame = false;
        state.deckVoteAskedForGame = false;
        state.statExtremes = buildStatExtremes(state.currentDeck.cards, state.currentDeck.categories);
        window.localStorage.setItem(LAST_DECK_KEY, deck.id);
    };

    if (snapshot.gameMode === "online-host") {
        if (state.gameMode === "online" && state.online.lobby && isOnlineHost()) {
            applySnapshotToBoard();
            state.online.gameStarted = true;
            state.online.connected = true;
            state.saveFeedback = `Host-Recovery \"${snapshot.name}\" geladen.`;
            sendOnlineState("host-recovery-load");
            render();
            triggerRevealAnimations();
            return;
        }

        // Fallback: host recovery can also be continued locally when no online lobby exists.
        state.gameMode = "cpu";
        window.localStorage.setItem(GAME_MODE_KEY, state.gameMode);
        applySnapshotToBoard();
        state.saveFeedback = `Host-Recovery \"${snapshot.name}\" offline geladen.`;
        render();
        triggerRevealAnimations();
        if (!state.gameOver && state.chooser === "cpu") {
            scheduleCpuTurn();
        }
        return;
    }

    applySnapshotToBoard();
    state.gameMode = snapshot.gameMode === "pvp" ? "pvp" : "cpu";
    window.localStorage.setItem(GAME_MODE_KEY, state.gameMode);
    state.saveFeedback = `Spielstand \"${snapshot.name}\" geladen.`;
    render();
    triggerRevealAnimations();

    if (!state.gameOver && state.gameMode === "cpu" && state.chooser === "cpu") {
        scheduleCpuTurn();
    }
}

function deleteSavedGame(saveId) {
    const saves = state.savedGames;
    const nextSaves = saves.filter((entry) => entry.id !== saveId);
    writeSavedGames(nextSaves);
    state.saveFeedback = "Spielstand geloescht.";
    render();
}

function createSaveSnapshot(name) {
    return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        slot: "manual",
        name,
        deckId: state.currentDeck.id,
        deckTitle: state.currentDeck.title,
        savedAt: new Date().toISOString(),
        round: state.round,
        chooser: state.chooser,
        gameMode: state.gameMode,
        matchId: state.currentMatchId,
        gameOver: state.gameOver,
        playerCount: state.playerDeck.length,
        cpuCount: state.cpuDeck.length,
        tiePoolCount: state.tiePool.length,
        playerDeck: structuredClone(state.playerDeck),
        cpuDeck: structuredClone(state.cpuDeck),
        tiePool: structuredClone(state.tiePool),
        history: structuredClone(state.history)
    };
}

function saveGameSnapshot(options = {}) {
    if (!state.currentDeck || (state.gameMode === "online" && !options.forceOnline)) {
        return;
    }

    const snapshot = createSaveSnapshot(options.name || `${state.currentDeck.title} - Runde ${state.round}`);
    if (options.id) {
        snapshot.id = options.id;
    }
    if (options.slot) {
        snapshot.slot = options.slot;
    }
    if (options.gameModeOverride) {
        snapshot.gameMode = String(options.gameModeOverride);
    }
    snapshot.isAutosave = Boolean(
        options.slot === "online-host"
        || (options.id && options.id.startsWith(AUTOSAVE_PREFIX))
        || (options.id && options.id.startsWith(ONLINE_HOST_AUTOSAVE_PREFIX))
    );

    const existingSaves = state.savedGames.filter((entry) => entry.id !== snapshot.id);
    const nextSaves = [snapshot, ...existingSaves]
        .sort((left, right) => new Date(right.savedAt).getTime() - new Date(left.savedAt).getTime())
        .slice(0, MAX_SAVED_GAMES);

    writeSavedGames(nextSaves);

    if (!options.silent) {
        state.saveFeedback = `Spielstand "${snapshot.name}" gespeichert.`;
    }
}

function readSavedGames() {
    if (Array.isArray(state.savedGames) && state.savedGames.length) {
        return normalizeSavedGames(state.savedGames);
    }

    try {
        const rawValue = window.localStorage.getItem(SAVED_GAMES_KEY);
        if (!rawValue) {
            return [];
        }

        const parsed = JSON.parse(rawValue);
        return Array.isArray(parsed) ? normalizeSavedGames(parsed) : [];
    } catch {
        return [];
    }
}

function writeSavedGames(saves) {
    state.savedGames = normalizeSavedGames(Array.isArray(saves) ? saves : []);
    window.localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(state.savedGames));
    persistSavedGamesToStore().catch(() => {
        // Keep local fallback if API is unavailable.
    });
}

async function loadSavedGamesFromStore() {
    if (!state.authUser) {
        state.savedGames = readSavedGames();
        return;
    }

    const userKey = normalizeUsername(state.authUser.username);
    if (!userKey) {
        state.savedGames = readSavedGames();
        return;
    }

    try {
        const response = await fetch(`${GAME_DATA_API_ENDPOINT}?type=saves&user=${encodeURIComponent(userKey)}`, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        if (response.ok) {
            const payload = await response.json();
            if (Array.isArray(payload?.saves)) {
                state.savedGames = normalizeSavedGames(payload.saves);
                window.localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(state.savedGames));
                return;
            }
        }
    } catch {
        // Ignore and fallback to local cache.
    }

    state.savedGames = readSavedGames();
}

async function persistSavedGamesToStore() {
    if (!state.authUser) {
        return;
    }

    const userKey = normalizeUsername(state.authUser.username);
    if (!userKey) {
        return;
    }

    const response = await fetch(GAME_DATA_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            action: "set-saves",
            user: userKey,
            saves: state.savedGames
        })
    });

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || "Saves konnten nicht in der Datenbank gespeichert werden.");
    }
}

function persistGameLog(eventType, payload) {
    if (!state.authUser) {
        return;
    }

    const userKey = normalizeUsername(state.authUser.username);
    if (!userKey) {
        return;
    }

    fetch(GAME_DATA_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            action: "append-log",
            user: userKey,
            eventType,
            payload
        })
    }).catch(() => {
        // Ignore log write failures.
    });
}

function buildAutosaveId(deckId) {
    return `${AUTOSAVE_PREFIX}${deckId}`;
}

function buildOnlineHostAutosaveId(deckId) {
    return `${ONLINE_HOST_AUTOSAVE_PREFIX}${deckId}`;
}

function saveOnlineHostAutosave(reason = "", options = {}) {
    if (state.gameMode !== "online" || !isOnlineHost() || !state.currentDeck || state.gameOver) {
        return;
    }

    const force = Boolean(options.force);
    const now = Date.now();
    if (!force && state.online.lastHostAutosaveAt && now - state.online.lastHostAutosaveAt < 2000) {
        return;
    }
    state.online.lastHostAutosaveAt = now;

    const suffix = reason ? ` (${reason})` : "";
    saveGameSnapshot({
        id: buildOnlineHostAutosaveId(state.currentDeck.id),
        slot: "online-host",
        name: `Online Host Autosave - ${state.currentDeck.title}${suffix}`,
        silent: true,
        forceOnline: true,
        gameModeOverride: "online-host"
    });
}

function deleteAutosaveForDeckId(deckId) {
    const normalizedDeckId = String(deckId || "").trim();
    if (!normalizedDeckId) {
        return;
    }

    const autosaveId = buildAutosaveId(normalizedDeckId);
    if (!Array.isArray(state.savedGames) || state.savedGames.length === 0) {
        return;
    }

    const nextSaves = state.savedGames.filter((entry) => entry.id !== autosaveId);
    if (nextSaves.length === state.savedGames.length) {
        return;
    }

    writeSavedGames(nextSaves);
}

function normalizeSavedGames(saves) {
    if (!Array.isArray(saves)) {
        return [];
    }

    return saves
        .filter((entry) => entry && typeof entry === "object")
        .map((entry, index) => {
            const id = String(entry.id || `${Date.now()}-${index}`);
            const slot = String(entry.slot || (String(id).startsWith(AUTOSAVE_PREFIX) ? "autosave" : `manual-${index + 1}`));
            const name = String(entry.name || `Spielstand ${index + 1}`);
            const savedAt = String(entry.savedAt || new Date().toISOString());
            const metadata = {
                deckId: String(entry.deckId || ""),
                deckTitle: String(entry.deckTitle || ""),
                round: Number(entry.round || 0),
                gameMode: String(entry.gameMode || "cpu"),
                playerCount: Number(entry.playerCount || 0),
                cpuCount: Number(entry.cpuCount || 0)
            };
            return { ...entry, id, slot, name, savedAt, metadata };
        })
        .sort((left, right) => new Date(right.savedAt).getTime() - new Date(left.savedAt).getTime());
}

function renderHistory() {
    elements.historyList.innerHTML = "";
    state.history.slice(0, 6).forEach((entry) => {
        const item = document.createElement("li");
        const tone = ["win", "loss", "draw"].includes(entry.tone) ? entry.tone : "neutral";
        item.classList.add(`history-${tone}`);
        item.innerHTML = `<span>${escapeHtml(entry.meta)}</span><strong>${escapeHtml(entry.text)}</strong>`;
        elements.historyList.appendChild(item);
    });
}

function addHistory(text, tone = "neutral") {
    state.history.unshift({ meta: `Runde ${state.round}`, text, tone });
}

function getHistoryToneForWinner(winner) {
    if (winner === "draw") {
        return "draw";
    }

    if (state.gameMode === "online") {
        const localSeat = getLocalOnlineSeat();
        if (!localSeat) {
            return "neutral";
        }
        return localSeat === winner ? "win" : "loss";
    }

    return winner === "player" ? "win" : "loss";
}

function buildStatusText() {
    if (!state.currentDeck) {
        return state.gameMode === "online"
            ? state.online.status
            : "Waehle ein Deck, um zu starten.";
    }
    if (state.gameMode === "online" && !state.online.gameStarted) {
        return state.online.status;
    }
    if (state.gameOver) {
        if (state.playerDeck.length > state.cpuDeck.length) {
            return `Spiel beendet. ${getSideLabel("player")} hat ${getSideLabel("cpu")} geschlagen.`;
        }
        if (state.cpuDeck.length > state.playerDeck.length) {
            return `Spiel beendet. ${getSideLabel("cpu")} hat dieses Match gewonnen.`;
        }
        return "Spiel beendet. Das Match endet unentschieden.";
    }

    if (state.tiePool.length > 0) {
        return `${getSideLabel(state.chooser)} ist am Zug. Im Pool liegen ${state.tiePool.length} Karten, die der naechste Sieger bekommt.`;
    }

    if (state.cpuThinking && state.selectedCategory) {
        const pickedCat = getCategory(state.selectedCategory);
        return `CPU wählt: ${pickedCat.label} - mal sehen ob das reicht!`;
    }

    if (state.chooser === "player") {
        return `${getSideLabel("player")} ist am Zug. Waehle eine Kategorie auf der obersten Karte.`;
    }

    return state.gameMode === "cpu"
        ? "Die CPU analysiert ihre Karte und wählt gleich eine Kategorie."
        : `${getSideLabel("cpu")} ist am Zug. Waehle eine Kategorie auf der obersten Karte.`;
}

function buildResultText() {
    if (!state.currentDeck) {
        return "Noch keine Runde gespielt.";
    }
    if (state.gameOver) {
        return "Waehle ein Deck oder starte dieselbe Partie erneut.";
    }
    return state.history.length ? state.history[0].text : "Noch keine Runde gespielt.";
}

function buildStatMarkup(label, hint, value) {
    return `
        <div class="stat-label-row">
            <span class="stat-name">${escapeHtml(label)}</span>
            <span class="stat-hint">${escapeHtml(hint)}</span>
        </div>
        <div class="stat-value-row">
            <span class="stat-value">${escapeHtml(String(value))}</span>
        </div>
    `;
}

function getOutcomeClass(categoryKey, side) {
    if (!state.lastOutcome || state.lastOutcome.category !== categoryKey) {
        return "";
    }
    if (state.lastOutcome.winner === "draw") {
        return "";
    }
    return state.lastOutcome.winner === side ? "stat-win" : "stat-lose";
}

function compareValues(categoryKey, leftValue, rightValue) {
    const leftNumeric = Number(leftValue);
    const rightNumeric = Number(rightValue);
    if (!Number.isFinite(leftNumeric) || !Number.isFinite(rightNumeric)) {
        return 0;
    }

    const comparableLeft = leftNumeric;
    const comparableRight = rightNumeric;

    if (comparableLeft === comparableRight) {
        return 0;
    }

    return getCategory(categoryKey).higherWins
        ? (comparableLeft > comparableRight ? 1 : -1)
        : (comparableLeft < comparableRight ? 1 : -1);
}

function formatValue(categoryKey, value) {
    const category = getCategory(categoryKey);
    if (categoryKey === "price") {
        const numericPrice = Number(value);
        if (!Number.isFinite(numericPrice)) {
            return `${value} ${category.unit}`;
        }
        const formattedPrice = Math.round(numericPrice).toLocaleString("de-DE");
        return `${formattedPrice} ${category.unit}`;
    }
    return Number.isInteger(value) ? `${value} ${category.unit}` : `${value.toFixed(1)} ${category.unit}`;
}

function getCategory(categoryKey) {
    return state.currentDeck.categories.find((category) => category.key === categoryKey);
}

function buildStatExtremes(cards, categories) {
    return categories.reduce((accumulator, category) => {
        const values = cards.map((card) => card.stats[category.key]);
        accumulator[category.key] = {
            min: Math.min(...values),
            max: Math.max(...values)
        };
        return accumulator;
    }, {});
}

function shouldHideCard(side) {
    if (state.gameOver) {
        return false;
    }

    if (state.gameMode === "online") {
        const localSeat = getLocalOnlineSeat();
        if (!localSeat) {
            return true;
        }
        if (side === localSeat) {
            return false;
        }
        return !(state.resolving && Boolean(state.resolvingCards));
    }

    if (state.resolving || state.selectedCategory !== null) {
        return false;
    }

    if (state.gameMode === "cpu") {
        return side === "cpu" && state.chooser === "player";
    }

    return side !== state.chooser;
}

function resolvePoolByExhaustion() {
    if (state.tiePool.length === 0) {
        return false;
    }

    if (state.playerDeck.length === 0 && state.cpuDeck.length > 0) {
        const poolSize = state.tiePool.length;
        state.cpuDeck.push(...state.tiePool);
        state.tiePool = [];
        addHistory(`${getSideLabel("player")} hat keine Karte mehr fuer das naechste Duell. ${getSideLabel("cpu")} bekommt den Pool mit ${poolSize} Karten.`);
        return true;
    }

    if (state.cpuDeck.length === 0 && state.playerDeck.length > 0) {
        const poolSize = state.tiePool.length;
        state.playerDeck.push(...state.tiePool);
        state.tiePool = [];
        addHistory(`${getSideLabel("cpu")} hat keine Karte mehr fuer das naechste Duell. ${getSideLabel("player")} bekommt den Pool mit ${poolSize} Karten.`);
        return true;
    }

    if (state.playerDeck.length === 0 && state.cpuDeck.length === 0) {
        const poolSize = state.tiePool.length;
        state.tiePool = [];
        addHistory(`Beide Stapel sind leer. Der Pool mit ${poolSize} Karten bleibt unentschieden.`);
        return true;
    }

    return false;
}

function clearScheduledActions() {
    if (cpuTimerId !== null) {
        window.clearTimeout(cpuTimerId);
        cpuTimerId = null;
    }
    if (roundTimerId !== null) {
        window.clearTimeout(roundTimerId);
        roundTimerId = null;
    }
    if (gameOverTimerId !== null) {
        window.clearTimeout(gameOverTimerId);
        gameOverTimerId = null;
    }
    animationTimerIds.forEach((timerId) => window.clearTimeout(timerId));
    animationTimerIds = [];
    clearAnimationClasses();
}

function triggerRevealAnimations() {
    clearAnimationClasses();
    applyTemporaryClass(elements.playerCard, "card-reveal", 520);
    applyTemporaryClass(elements.cpuCard, "card-reveal", 520);
}

function triggerDuelAnimations() {
    clearAnimationClasses();
    applyTemporaryClass(elements.playerCard, "card-duel", 430);
    applyTemporaryClass(elements.cpuCard, "card-duel", 430);
    applyTemporaryClass(elements.versusMark, "duel-flash", 640);
}

function triggerOutcomeAnimations(winner) {
    const playerClass = winner === "player" ? "card-win" : winner === "cpu" ? "card-lose" : "card-draw";
    const cpuClass = winner === "cpu" ? "card-win" : winner === "player" ? "card-lose" : "card-draw";
    const versusClass = winner === "player" ? "outcome-win" : winner === "cpu" ? "outcome-lose" : "outcome-draw";

    applyTemporaryClass(elements.playerCard, playerClass, 2400);
    applyTemporaryClass(elements.cpuCard, cpuClass, 2400);
    applyTemporaryClass(elements.versusMark, versusClass, 2400);
}

function clearAnimationClasses() {
    [elements.playerCard, elements.cpuCard].forEach((element) => {
        element.classList.remove("card-reveal", "card-duel", "card-win", "card-lose", "card-draw", "cpu-thinking");
    });
    elements.versusMark.classList.remove("duel-flash", "outcome-win", "outcome-lose", "outcome-draw");
}

function applyTemporaryClass(element, className, duration) {
    if (!element) {
        return;
    }
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);

    const timerId = window.setTimeout(() => {
        element.classList.remove(className);
        animationTimerIds = animationTimerIds.filter((activeId) => activeId !== timerId);
    }, duration);

    animationTimerIds.push(timerId);
}

function buildVisualBadge(card) {
    const firstTwoCategories = state.currentDeck.categories.slice(0, 2);
    return firstTwoCategories
        .map((category) => `${card.stats[category.key]} ${category.unit}`)
        .join(" | ");
}

function buildCardArtwork(card) {
    if (card.image) {
        const imagePath = String(card.image).trim();
        if (!imagePath) {
            return state.currentDeck.visualStyle === "cars" ? buildCarArtwork(card) : buildGenericArtwork(card);
        }

        if (imagePath.startsWith("http") || imagePath.startsWith("data:") || imagePath.startsWith("/")) {
            return imagePath;
        }

        return new URL(imagePath, window.location.href).href;
    }

    return state.currentDeck.visualStyle === "cars" ? buildCarArtwork(card) : buildGenericArtwork(card);
}

function buildCarArtwork(card) {
    const palette = card.artwork.palette;
    const speedCategoryKey = state.currentDeck.categories[0].key;
    const speedExtremes = state.statExtremes[speedCategoryKey];
    const speedRatio = clamp((card.stats[speedCategoryKey] - speedExtremes.min) / (speedExtremes.max - speedExtremes.min || 1), 0.1, 1);
    const wheelBase = card.artwork.bodyStyle === "sedan" ? 280 : card.artwork.bodyStyle === "track" ? 300 : 290;
    const bodyHeight = card.artwork.bodyStyle === "hyper" ? 106 : card.artwork.bodyStyle === "coupe" ? 112 : card.artwork.bodyStyle === "track" ? 102 : 118;
    const spoiler = card.artwork.bodyStyle === "track"
        ? `<rect x="528" y="166" width="28" height="7" rx="3.5" fill="${palette.detail}" opacity="0.92" />`
        : "";
    const roofCurve = card.artwork.bodyStyle === "sedan"
        ? "C 270 122, 350 110, 410 128"
        : card.artwork.bodyStyle === "track"
            ? "C 288 108, 342 96, 412 116"
            : "C 292 116, 350 92, 414 112";
    const glowWidth = 180 + speedRatio * 130;
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="${escapeHtml(card.name)} Illustration">
            <defs>
                <linearGradient id="sky" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0%" stop-color="${palette.sky}" />
                    <stop offset="100%" stop-color="#fff7eb" />
                </linearGradient>
                <linearGradient id="body" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0%" stop-color="${palette.body}" />
                    <stop offset="100%" stop-color="#311612" />
                </linearGradient>
                <linearGradient id="glass" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0%" stop-color="#f6fbff" stop-opacity="0.95" />
                    <stop offset="100%" stop-color="#a7c7e7" stop-opacity="0.7" />
                </linearGradient>
                <filter id="blurGlow">
                    <feGaussianBlur stdDeviation="18" />
                </filter>
            </defs>
            <rect width="640" height="400" fill="url(#sky)" />
            <circle cx="525" cy="82" r="58" fill="${palette.glow}" opacity="0.55" filter="url(#blurGlow)" />
            <path d="M0 280 C 150 220, 250 220, 640 280 L640 400 L0 400 Z" fill="${palette.glow}" opacity="0.18" />
            <rect x="0" y="282" width="640" height="118" fill="${palette.road}" />
            <rect x="0" y="298" width="640" height="6" fill="#fff1d0" opacity="0.42" />
            <rect x="35" y="312" width="${glowWidth}" height="10" rx="5" fill="#fff7d7" opacity="0.3" />
            <g transform="translate(40 28)">
                <text x="0" y="0" font-size="22" font-family="Bahnschrift, Trebuchet MS, sans-serif" fill="#3a2418" opacity="0.7">${escapeHtml(card.archetype)}</text>
            </g>
            <g transform="translate(54 92)">
                <path d="M80 178 L138 129 ${roofCurve} L480 141 L548 178 L566 223 L36 223 L52 192 Z" fill="url(#body)" />
                <path d="M172 139 C 236 98, 340 92, 407 128 L444 144 L218 144 Z" fill="url(#glass)" opacity="0.95" />
                <path d="M148 141 L202 141 L182 186 L122 186 Z" fill="#211512" opacity="0.36" />
                <path d="M428 146 L490 148 L516 185 L454 184 Z" fill="#211512" opacity="0.36" />
                <path d="M58 209 L565 209" stroke="#ffd6be" stroke-width="7" stroke-linecap="round" opacity="0.58" />
                <rect x="86" y="187" width="48" height="10" rx="5" fill="#fff6c7" />
                <rect x="474" y="190" width="38" height="9" rx="4.5" fill="#ff8e74" opacity="0.95" />
                ${spoiler}
                <circle cx="158" cy="227" r="41" fill="#1c1b1f" />
                <circle cx="158" cy="227" r="21" fill="#cfd4da" />
                <circle cx="${wheelBase}" cy="227" r="44" fill="#1c1b1f" />
                <circle cx="${wheelBase}" cy="227" r="23" fill="#cfd4da" />
                <circle cx="488" cy="227" r="41" fill="#1c1b1f" />
                <circle cx="488" cy="227" r="21" fill="#cfd4da" />
                <rect x="122" y="212" width="56" height="${bodyHeight}" rx="28" fill="#0e0d10" opacity="0.15" transform="translate(0 18)" />
                <rect x="460" y="212" width="56" height="${bodyHeight}" rx="28" fill="#0e0d10" opacity="0.15" transform="translate(0 18)" />
            </g>
        </svg>
    `;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function buildGenericArtwork(card) {
    const palette = card.artwork.palette;
    const valueRows = state.currentDeck.categories.slice(0, 3).map((category, index) => `
        <g transform="translate(72 ${160 + index * 52})">
            <text x="0" y="0" font-size="18" font-family="Bahnschrift, Trebuchet MS, sans-serif" fill="#4a3126" opacity="0.75">${escapeHtml(category.label)}</text>
            <text x="320" y="0" text-anchor="end" font-size="22" font-family="Bahnschrift, Trebuchet MS, sans-serif" fill="#2f1d15">${escapeHtml(formatValue(category.key, card.stats[category.key]))}</text>
        </g>
    `).join("");
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="${escapeHtml(card.name)} Illustration">
            <defs>
                <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0%" stop-color="${palette.sky}" />
                    <stop offset="100%" stop-color="#fff7eb" />
                </linearGradient>
            </defs>
            <rect width="640" height="400" fill="url(#bg)" />
            <circle cx="500" cy="84" r="74" fill="${palette.glow}" opacity="0.38" />
            <rect x="48" y="56" width="544" height="288" rx="32" fill="rgba(255,255,255,0.58)" stroke="rgba(78,45,28,0.12)" />
            <text x="72" y="106" font-size="30" font-family="Georgia, Times New Roman, serif" fill="#261710">${escapeHtml(card.name)}</text>
            <text x="72" y="134" font-size="18" font-family="Bahnschrift, Trebuchet MS, sans-serif" fill="#6d5444">${escapeHtml(card.archetype)}</text>
            ${valueRows}
        </svg>
    `;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function buildGarageImage() {
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="Leere Garage">
            <rect width="640" height="400" fill="#f3e3cc" />
            <rect x="0" y="262" width="640" height="138" fill="#3a2b24" />
            <rect x="94" y="84" width="452" height="184" rx="20" fill="#fff7ed" stroke="#d0baa0" stroke-width="8" />
            <path d="M176 250 L238 182 L402 182 L466 250" fill="none" stroke="#c56c3b" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="246" cy="254" r="22" fill="#c56c3b" />
            <circle cx="394" cy="254" r="22" fill="#c56c3b" />
            <text x="320" y="144" text-anchor="middle" font-size="36" font-family="Bahnschrift, Trebuchet MS, sans-serif" fill="#5f4636">Kein Eintrag</text>
        </svg>
    `;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function toggleSound() {
    const nextValue = !soundEnabled();
    window.localStorage.setItem("topq-sound-enabled", String(nextValue));
    unlockAudio();
    if (nextValue) {
        playSound("click");
    }
    render();
}

function soundEnabled() {
    return window.localStorage.getItem("topq-sound-enabled") !== "false";
}

function unlockAudio() {
    if (!soundEnabled()) {
        return null;
    }
    if (!audioContext) {
        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCtor) {
            return null;
        }
        audioContext = new AudioContextCtor();
    }
    if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
    }
    return audioContext;
}

function playSound(kind) {
    if (!soundEnabled()) {
        return;
    }
    const context = unlockAudio();
    if (!context || context.state !== "running") {
        return;
    }
    const now = context.currentTime;
    const patterns = {
        click: [
            { time: 0, duration: 0.06, frequency: 520, type: "triangle", gain: 0.028 },
            { time: 0.05, duration: 0.08, frequency: 680, type: "triangle", gain: 0.02 }
        ],
        cpuThink: [
            { time: 0, duration: 0.08, frequency: 260, type: "sine", gain: 0.018 },
            { time: 0.1, duration: 0.08, frequency: 320, type: "sine", gain: 0.016 }
        ],
        roundWin: [
            { time: 0, duration: 0.12, frequency: 480, type: "triangle", gain: 0.03 },
            { time: 0.12, duration: 0.12, frequency: 620, type: "triangle", gain: 0.03 },
            { time: 0.24, duration: 0.18, frequency: 820, type: "triangle", gain: 0.032 }
        ],
        roundLose: [
            { time: 0, duration: 0.14, frequency: 360, type: "sawtooth", gain: 0.024 },
            { time: 0.12, duration: 0.16, frequency: 260, type: "sawtooth", gain: 0.022 }
        ],
        draw: [
            { time: 0, duration: 0.1, frequency: 420, type: "sine", gain: 0.018 },
            { time: 0.1, duration: 0.1, frequency: 420, type: "sine", gain: 0.018 }
        ],
        gameWin: [
            { time: 0, duration: 0.14, frequency: 520, type: "triangle", gain: 0.034 },
            { time: 0.14, duration: 0.14, frequency: 660, type: "triangle", gain: 0.034 },
            { time: 0.28, duration: 0.16, frequency: 840, type: "triangle", gain: 0.034 },
            { time: 0.44, duration: 0.26, frequency: 1040, type: "triangle", gain: 0.036 }
        ],
        gameLose: [
            { time: 0, duration: 0.18, frequency: 340, type: "square", gain: 0.018 },
            { time: 0.18, duration: 0.2, frequency: 260, type: "square", gain: 0.016 },
            { time: 0.38, duration: 0.24, frequency: 190, type: "square", gain: 0.014 }
        ],
        newGame: [
            { time: 0, duration: 0.08, frequency: 390, type: "triangle", gain: 0.02 },
            { time: 0.08, duration: 0.1, frequency: 520, type: "triangle", gain: 0.022 },
            { time: 0.18, duration: 0.12, frequency: 700, type: "triangle", gain: 0.024 }
        ]
    };
    (patterns[kind] || []).forEach((note) => triggerNote(context, now + note.time, note));
}

function triggerNote(context, startTime, note) {
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    oscillator.type = note.type;
    oscillator.frequency.setValueAtTime(note.frequency, startTime);
    if (note.type === "sawtooth" || note.type === "square") {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(note.frequency * 0.92, 90), startTime + note.duration);
    }
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(note.gain, startTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration);
    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + note.duration + 0.03);
}

function isValidDeckStructure(deck) {
    if (!deck || typeof deck !== "object") {
        return false;
    }
    if (!deck.id || !deck.title || !deck.description) {
        return false;
    }
    if (!Array.isArray(deck.categories) || deck.categories.length < 3) {
        return false;
    }
    if (!Array.isArray(deck.cards) || deck.cards.length !== 32) {
        return false;
    }
    return deck.categories.every((category) => category.key && category.label && typeof category.higherWins === "boolean")
        && deck.cards.every((card) => card.name && card.archetype && card.stats && typeof card.stats === "object");
}

function findDeckById(deckId) {
    return state.availableDecks.find((deck) => deck.id === deckId) || null;
}

function formatSaveTimestamp(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) {
        return "Unbekannte Zeit";
    }

    return date.toLocaleString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    }
    return items;
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function normalizeUsername(value) {
    return String(value || "").trim().toLowerCase();
}

function getSideLabel(side) {
    if (state.gameMode === "online") {
        const localSeat = getLocalOnlineSeat();
        const localName = state.authUser ? state.authUser.username : "Du";
        const remoteName = getRemoteOnlineUsername();
        if (localSeat === "player") {
            return side === "player" ? localName : remoteName;
        }
        if (localSeat === "cpu") {
            return side === "player" ? remoteName : localName;
        }
        return side === "player" ? localName : remoteName;
    }
    if (side === "player") {
        return state.gameMode === "pvp" ? "Spieler 1" : "Du";
    }
    return state.gameMode === "pvp" ? "Spieler 2" : "CPU";
}

function getChooseVerb(side) {
    return getSideLabel(side) === "Du" ? "wählst" : "wählt";
}

function getTakeVerb(side) {
    return getSideLabel(side) === "Du" ? "nimmst" : "nimmt";
}

function getRemoteOnlineUsername() {
    if (!state.online.lobby || !state.authUser) {
        return state.online.remoteUsername || "Gegner";
    }

    const localNameKey = normalizeUsername(state.authUser.username);
    if (normalizeUsername(state.online.lobby.host) === localNameKey) {
        return state.online.lobby.guest;
    }
    if (normalizeUsername(state.online.lobby.guest) === localNameKey) {
        return state.online.lobby.host;
    }
    return state.online.remoteUsername || "Gegner";
}

function formatPresenceStatus(status) {
    if (status === "searching") {
        return "sucht Match";
    }
    if (status === "in-match" || status === "in-lobby") {
        return "im Match";
    }
    return "online";
}

function canSideInteract(side) {
    if (state.gameMode === "cpu") {
        return side === "player";
    }
    if (state.gameMode === "online") {
        return state.online.gameStarted && side === getLocalOnlineSeat();
    }
    return true;
}

function restoreGameMode() {
    const savedMode = window.localStorage.getItem(GAME_MODE_KEY);
    state.gameMode = savedMode === "pvp" || savedMode === "online" ? savedMode : "cpu";
}

function setGameMode(mode) {
    const nextMode = mode === "pvp" || mode === "online" ? mode : "cpu";
    if (state.gameMode === nextMode) {
        state.modeConfirmed = true;
        render();
        return;
    }

    const hadLiveGame = Boolean(state.currentDeck) && !state.selectionOpen;
    if (hadLiveGame) {
        const confirmed = window.confirm("Moduswechsel startet eine neue Partie mit dem aktuellen Deck. Fortfahren?");
        if (!confirmed) {
            render();
            return;
        }
    }

    clearScheduledActions();
    state.gameMode = nextMode;
    state.modeConfirmed = true;
    window.localStorage.setItem(GAME_MODE_KEY, state.gameMode);
    state.selectedCategory = null;
    state.lastOutcome = null;
    state.resolving = false;

    if (nextMode === "online") {
        state.saveFeedback = "";
        resetOnlineBoardState();
        connectOnlineServer();
    }

    if (hadLiveGame) {
        if (nextMode === "online") {
            render();
            return;
        }
        startGame();
        return;
    }

    render();
}

function isOnlineHost() {
    if (state.gameMode !== "online" || !state.online.lobby || !state.authUser) {
        return false;
    }
    return normalizeUsername(state.online.lobby.host) === normalizeUsername(state.authUser.username);
}

function getLocalOnlineSeat() {
    if (state.gameMode !== "online" || !state.authUser) {
        return null;
    }

    const lobby = state.online.lobby;
    if (!lobby) {
        return null;
    }
    const localNameKey = normalizeUsername(state.authUser.username);
    if (normalizeUsername(lobby.host) === localNameKey) {
        return "player";
    }
    if (normalizeUsername(lobby.guest) === localNameKey) {
        return "cpu";
    }
    return null;
}

function connectOnlineServer() {
    if (!state.authUser) {
        return;
    }
    if (state.online.pollTimerId !== null) {
        return;
    }

    state.online.status = "Verbinde...";
    render();
    void pollHeartbeat();
    state.online.pollTimerId = window.setInterval(() => {
        void pollHeartbeat();
    }, POLL_INTERVAL_MS);
}

async function pollHeartbeat() {
    if (!state.authUser) {
        return;
    }

    try {
        const response = await fetch(
            `${GAME_SESSION_API_ENDPOINT}?action=heartbeat&u=${encodeURIComponent(state.authUser.username)}`,
            { credentials: "include" }
        );
        if (!response.ok) {
            state.online.status = "Online-Status konnte nicht geladen werden.";
            render();
            return;
        }

        const data = await response.json();
        handleHeartbeatResponse(data);
    } catch {
        state.online.status = "Fehler bei der Verbindung zum Online-Server.";
        render();
    }
}

async function sendAction(payload) {
    if (!state.authUser) {
        return false;
    }

    try {
        const response = await fetch(GAME_SESSION_API_ENDPOINT, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, u: state.authUser.username })
        });
        if (!response.ok) {
            state.online.status = "Online-Aktion fehlgeschlagen.";
            state.saveFeedback = state.online.status;
            render();
            return false;
        }

        const data = await response.json();
        if (!data.ok) {
            state.online.status = String(data.error || "Online-Fehler");
            state.saveFeedback = state.online.status;
            render();
            return false;
        }

        handleHeartbeatResponse(data);
        return true;
    } catch {
        state.online.status = "Fehler bei der Verbindung zum Online-Server.";
        state.saveFeedback = state.online.status;
        render();
        return false;
    }
}

function handleHeartbeatResponse(data) {
    if (!data || !data.ok) {
        return;
    }

    const previousLobby = state.online.lobby || null;
    const previousLobbyId = previousLobby ? previousLobby.id : null;
    const nextLobby = data.lobby || null;
    const localUserKey = normalizeUsername(state.authUser ? state.authUser.username : "");
    const wasHostBeforeDrop = Boolean(previousLobby && normalizeUsername(previousLobby.host) === localUserKey);
    const hostGameDropped = Boolean(previousLobbyId && !nextLobby && wasHostBeforeDrop && state.online.gameStarted && !state.gameOver && state.currentDeck);

    if (hostGameDropped) {
        saveOnlineHostAutosave("disconnect", { force: true });
        void submitDeckFeedback({
            deckId: state.currentDeck ? state.currentDeck.id : "",
            abandonedDelta: 1,
            matchId: state.currentMatchId,
            source: "online-abort-disconnect"
        });
        state.saveFeedback = "Verbindung unterbrochen. Host-Autosave wurde gesichert.";
    }

    state.online.serverConnected = true;
    state.online.users = Array.isArray(data.users) ? data.users : [];
    state.online.incomingChallenge = data.incomingChallenge || null;
    state.online.outgoingChallenge = data.outgoingChallenge || null;
    state.online.lobby = nextLobby;

    if (nextLobby) {
        state.online.role = isOnlineHost() ? "host" : "guest";
        if (previousLobbyId !== nextLobby.id) {
            state.online.gameStarted = false;
            state.online.connected = false;
            state.online.lastSyncPayloadHash = "";
            state.online.lastSyncSentAt = 0;
            state.online.status = `Match gefunden: ${getRemoteOnlineUsername()}`;
        }
    } else {
        if (previousLobbyId) {
            resetPeerConnectionOnly();
            state.online.gameStarted = false;
            state.online.status = "Match beendet.";
        } else if (state.online.incomingChallenge) {
            state.online.status = `${state.online.incomingChallenge} fordert dich heraus!`;
        } else if (state.online.outgoingChallenge) {
            state.online.status = `Herausforderung an ${state.online.outgoingChallenge} gesendet...`;
        } else {
            state.online.status = "Online verbunden.";
        }
        state.online.role = "none";
    }

    // ── Lobby gestartet: Spiel beginnen ───────────────────────────────────────
    if (data.lobbyStarted && !state.online.gameStarted) {
        const deck = findDeckById(data.lobbyStarted);
        if (!deck) {
            state.online.status = "Match-Start fehlgeschlagen: Deck nicht verfuegbar.";
            state.saveFeedback = state.online.status;
            render();
            return;
        }
        state.online.gameStarted = true;
        state.online.connected = true;
        state.currentDeck = deck;
        state.selectionOpen = false;
        startGame();
        return;
    }

    // ── Spielzustand synchronisieren (Gast empfaengt Host-Snapshot) ──────────
    if (nextLobby && !isOnlineHost()) {
        const remoteToken = nextLobby.syncToken || null;
        const remoteState = nextLobby.gameState || null;
        if (remoteState && remoteToken && remoteToken !== state.online.syncToken) {
            if (!state.online.gameStarted) {
                state.online.gameStarted = true;
                state.online.connected = true;
                state.selectionOpen = false;
            }
            applyRemoteSnapshot(remoteState, remoteToken);
            return;
        }
    }

    // ── Zugeingabe verarbeiten (Host empfaengt Gast-Zug) ─────────────────────
    if (nextLobby && isOnlineHost() && state.online.gameStarted) {
        const pendingMove = nextLobby.pendingMove || null;
        if (pendingMove && pendingMove !== state.online.lastPendingMove && !state.resolving && !state.gameOver) {
            const moveChooser = state.chooser;
            if (moveChooser === "cpu") {
                state.online.lastPendingMove = pendingMove;
                const cat = getCategory(String(pendingMove));
                if (cat) {
                    playRound(cat.key, "cpu", { fromRemote: true });
                    return;
                }
            }
        }
        if (!pendingMove) {
            state.online.lastPendingMove = null;
        }
    }

    render();
}

function sendChallenge(username) {
    if (!state.online.serverConnected || !username) {
        return;
    }

    state.online.outgoingChallenge = username;
    state.online.status = `Herausforderung an ${username} gesendet...`;
    render();
    void sendAction({ action: "challenge-send", target: username });
}

function cancelChallenge() {
    if (!state.online.serverConnected) {
        return;
    }

    state.online.outgoingChallenge = null;
    state.online.status = "Herausforderung zurückgezogen.";
    render();
    void sendAction({ action: "challenge-cancel" });
}

function acceptChallenge() {
    if (!state.online.serverConnected || !state.online.incomingChallenge) {
        return;
    }

    const challenger = state.online.incomingChallenge;
    state.online.incomingChallenge = null;
    state.online.status = "Herausforderung angenommen – Match wird erstellt...";
    render();
    void sendAction({ action: "challenge-respond", from: challenger, accepted: true });
}

function declineChallenge() {
    if (!state.online.serverConnected || !state.online.incomingChallenge) {
        return;
    }

    const challenger = state.online.incomingChallenge;
    state.online.incomingChallenge = null;
    state.online.status = "Herausforderung abgelehnt.";
    render();
    void sendAction({ action: "challenge-respond", from: challenger, accepted: false });
}

function toggleLobbyReady() {
    if (!state.online.lobby || !state.authUser) {
        return;
    }

    const localKey = isOnlineHost() ? "host" : "guest";
    const nextReady = !Boolean(state.online.lobby.ready[localKey]);
    void sendAction({ action: "lobby-ready", ready: nextReady });
}

function leaveLobby() {
    if (!state.online.lobby) {
        return;
    }

    void sendAction({ action: "lobby-leave" });
    resetOnlineBoardState();
    render();
}

async function startLobbyGame() {
    if (!state.online.lobby) {
        return;
    }
    const hasDualDeckSelection = Boolean(state.online.lobby.hostDeckId && state.online.lobby.guestDeckId);
    const hasLegacyDeckSelection = Boolean(state.online.lobby.selectedDeckId);
    if (!hasDualDeckSelection && !hasLegacyDeckSelection) {
        state.saveFeedback = "Bitte waehlt zuerst Decks fuer das Match aus.";
        render();
        return;
    }

    state.saveFeedback = "Matchstart angefragt...";
    render();

    const started = await sendAction({ action: "lobby-start" });
    if (!started) {
        if (String(state.online.status || "").toLowerCase().includes("startbereit")) {
            state.saveFeedback = "Server meldet: nicht startbereit. Bitte klickt beide auf 'Bereit setzen' und wartet 1-2 Sekunden.";
        } else {
            state.saveFeedback = state.online.status || "Matchstart fehlgeschlagen.";
        }
        render();
        return;
    }

    state.saveFeedback = "Match wird gestartet...";
    render();
}

function resetOnlineConnection(options = {}) {
    const keepMode = Boolean(options.keepMode);
    const silent = Boolean(options.silent);

    if (state.online.pollTimerId !== null) {
        window.clearInterval(state.online.pollTimerId);
    }
    if (state.authUser) {
        navigator.sendBeacon(
            GAME_SESSION_API_ENDPOINT,
            JSON.stringify({ action: "disconnect", u: state.authUser.username })
        );
    }
    resetPeerConnectionOnly();

    state.online = {
        role: "none",
        connected: false,
        status: silent ? state.online.status : "Noch keine Online-Verbindung aktiv.",
        serverConnected: false,
        pollTimerId: null,
        gameStarted: false,
        users: [],
        queueing: false,
        lobby: null,
        syncToken: "",
        lastSyncPayloadHash: "",
        lastSyncSentAt: 0,
        remoteUsername: "",
        lastHostAutosaveAt: 0,
        lastPendingMove: null,
        incomingChallenge: null,
        outgoingChallenge: null
    };

    if (!keepMode && state.gameMode === "online") {
        state.gameMode = "cpu";
        window.localStorage.setItem(GAME_MODE_KEY, state.gameMode);
    }

    resetOnlineBoardState();
    render();
}

function resetPeerConnectionOnly() {
    state.online.connected = false;
}

function resetOnlineBoardState() {
    state.currentDeck = null;
    state.currentMatchId = "";
    state.playerDeck = [];
    state.cpuDeck = [];
    state.tiePool = [];
    state.history = [];
    state.round = 0;
    state.selectionOpen = true;
    state.gameOver = false;
    state.resolving = false;
    state.statsRecordedForGame = false;
    state.deckStartRecordedForGame = false;
    state.deckCompletionRecordedForGame = false;
    state.deckVoteAskedForGame = false;
    state.selectedCategory = null;
}

function sendOnlineMessage(_payload) {
    // No-op: game sync is now done via long-polling (sendOnlineState / sendAction)
    return false;
}

function createOnlineSnapshot() {
    return {
        currentDeck: state.currentDeck ? structuredClone(state.currentDeck) : null,
        matchId: state.currentMatchId,
        selectionOpen: state.selectionOpen,
        playerDeck: structuredClone(state.playerDeck),
        cpuDeck: structuredClone(state.cpuDeck),
        tiePool: structuredClone(state.tiePool),
        chooser: state.chooser,
        round: state.round,
        selectedCategory: state.selectedCategory,
        history: structuredClone(state.history),
        resolving: state.resolving,
        resolvingCards: structuredClone(state.resolvingCards),
        gameOver: state.gameOver,
        lastOutcome: structuredClone(state.lastOutcome)
    };
}

function sendOnlineState(reason) {
    if (!isOnlineHost() || !state.online.gameStarted) {
        return;
    }

    saveOnlineHostAutosave(reason);

    const snapshot = createOnlineSnapshot();
    const payloadHash = JSON.stringify(snapshot);
    const now = Date.now();
    const unchanged = payloadHash === state.online.lastSyncPayloadHash;
    const recentlySent = now - Number(state.online.lastSyncSentAt || 0) < 800;
    if (unchanged && recentlySent) {
        return;
    }

    const syncToken = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    state.online.syncToken = syncToken;
    state.online.lastSyncPayloadHash = payloadHash;
    state.online.lastSyncSentAt = now;
    void sendAction({
        action: "game-sync",
        snapshot,
        syncToken,
        reason
    });
}

function handleOnlineMessage(_rawMessage) {
    // Messages are now exchanged via long-polling (handleHeartbeatResponse).
}

function applyRemoteSnapshot(snapshot, syncToken) {
    if (!snapshot || state.online.syncToken === syncToken) {
        return;
    }

    const wasGameOver = state.gameOver;
    state.online.syncToken = syncToken;
    state.currentMatchId = String(snapshot.matchId || state.currentMatchId || "");
    state.selectionOpen = Boolean(snapshot.selectionOpen);
    state.currentDeck = snapshot.currentDeck ? enrichDeck(snapshot.currentDeck) : null;
    state.playerDeck = Array.isArray(snapshot.playerDeck) ? snapshot.playerDeck : [];
    state.cpuDeck = Array.isArray(snapshot.cpuDeck) ? snapshot.cpuDeck : [];
    state.tiePool = Array.isArray(snapshot.tiePool) ? snapshot.tiePool : [];
    state.chooser = snapshot.chooser === "cpu" ? "cpu" : "player";
    state.round = Number.isFinite(snapshot.round) ? snapshot.round : 0;
    state.selectedCategory = snapshot.selectedCategory || null;
    state.history = Array.isArray(snapshot.history) ? snapshot.history : [];
    // Remap history tones from host perspective to local (guest) perspective
    if (getLocalOnlineSeat() === "cpu") {
        state.history = state.history.map((entry) => {
            if (entry.tone === "win") return { ...entry, tone: "loss" };
            if (entry.tone === "loss") return { ...entry, tone: "win" };
            return entry;
        });
    }
    state.resolving = Boolean(snapshot.resolving);
    state.resolvingCards = snapshot.resolvingCards || null;
    state.gameOver = Boolean(snapshot.gameOver);
    state.lastOutcome = snapshot.lastOutcome || null;
    state.saveFeedback = "";
    state.statExtremes = state.currentDeck
        ? buildStatExtremes(state.currentDeck.cards, state.currentDeck.categories)
        : {};

    if (state.currentDeck) {
        const remoteDeck = { ...state.currentDeck, source: "remote" };
        const existingIndex = state.availableDecks.findIndex((deck) => deck.id === remoteDeck.id);
        if (existingIndex >= 0) {
            state.availableDecks.splice(existingIndex, 1, remoteDeck);
        } else {
            state.availableDecks.push(remoteDeck);
        }
    }

    if (!wasGameOver && state.gameOver) {
        recordFinishedMatchStats();
        recordDeckCompletionAndAskVote({ source: "remote-sync" });
        showGameOverOverlay();
    }

    render();
}

async function copyTextToClipboard(value, successMessage) {
    const text = String(value || "").trim();
    if (!text) {
        return;
    }

    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const activeElement = document.activeElement;
            const helper = document.createElement("textarea");
            helper.value = text;
            helper.setAttribute("readonly", "readonly");
            helper.style.position = "absolute";
            helper.style.left = "-9999px";
            document.body.appendChild(helper);
            helper.select();
            document.execCommand("copy");
            document.body.removeChild(helper);
            if (activeElement && typeof activeElement.focus === "function") {
                activeElement.focus();
            }
        }
        state.saveFeedback = successMessage;
    } catch {
        state.saveFeedback = "Kopieren ist in diesem Browser nicht automatisch verfuegbar. Bitte den Text manuell kopieren.";
    }
    render();
}

function readRegisteredUsers() {
    try {
        const rawValue = window.localStorage.getItem(REGISTERED_USERS_KEY);
        if (!rawValue) {
            return [];
        }

        const parsed = JSON.parse(rawValue);
        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed
            .filter((entry) => entry && typeof entry === "object")
            .map((entry) => ({
                username: String(entry.username || "").trim(),
                password: String(entry.password || ""),
                role: entry.role === "admin" ? "admin" : "player"
            }))
            .filter((entry) => entry.username && entry.password);
    } catch {
        return [];
    }
}

function writeRegisteredUsers(users) {
    window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
}

function loadAuthUsers() {
    state.authUsers = [...BUILTIN_AUTH_USERS, ...readRegisteredUsers()];
}

function findAuthUser(username, password) {
    return state.authUsers.find((entry) => normalizeUsername(entry.username) === normalizeUsername(username) && entry.password === password);
}

function restoreAuthSession() {
    try {
        const rawValue = window.localStorage.getItem(AUTH_SESSION_KEY);
        if (!rawValue) {
            state.authUser = null;
            return;
        }

        const saved = JSON.parse(rawValue);
        if (!saved || typeof saved !== "object") {
            state.authUser = null;
            return;
        }

        const savedUsername = String(saved.username || "").trim();
        if (!savedUsername) {
            state.authUser = null;
            return;
        }

        const localUser = state.authUsers.find((entry) => normalizeUsername(entry.username) === normalizeUsername(savedUsername));
        if (localUser) {
            state.authUser = localUser;
            return;
        }

        state.authUser = {
            username: savedUsername,
            role: saved.role === "admin" ? "admin" : "player"
        };
    } catch {
        state.authUser = null;
    }
}

function persistAuthSession(user) {
    window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
        username: user.username,
        role: user.role,
        sessionToken: user.sessionToken || ""
    }));
}

function clearAuthSession() {
    window.localStorage.removeItem(AUTH_SESSION_KEY);
}

function showLoginGate() {
    elements.appContent.classList.add("is-hidden");
    elements.loginGate.classList.remove("is-hidden");
    elements.loginMessage.textContent = "";
    elements.registerMessage.textContent = "";
}

function showApp() {
    elements.loginGate.classList.add("is-hidden");
    elements.appContent.classList.remove("is-hidden");
}

function applyAuthenticatedUserUi() {
    if (!state.authUser) {
        elements.userPill.textContent = "";
        if (elements.gameUserPill) {
            elements.gameUserPill.textContent = "";
        }
        elements.adminLink.classList.add("is-hidden");
        if (elements.gameAdminLink) {
            elements.gameAdminLink.classList.add("is-hidden");
        }
        renderPlayerStatsPanel();
        return;
    }

    elements.userPill.textContent = `Angemeldet: ${state.authUser.username}`;
    if (elements.gameUserPill) {
        elements.gameUserPill.textContent = `Angemeldet: ${state.authUser.username}`;
    }
    elements.adminLink.classList.toggle("is-hidden", state.authUser.role !== "admin");
    if (elements.gameAdminLink) {
        elements.gameAdminLink.classList.toggle("is-hidden", state.authUser.role !== "admin");
    }
    renderPlayerStatsPanel();
}

async function handleLogin(event) {
    event.preventDefault();
    const username = elements.loginUsername.value;
    const password = elements.loginPassword.value;
    elements.registerMessage.textContent = "";

    let user = null;

    try {
        user = await loginViaApi(username, password);
    } catch (error) {
        elements.loginMessage.textContent = error && error.message
            ? error.message
            : "Login fehlgeschlagen. Bitte Benutzername und Passwort pruefen.";
        return;
    }

    if (!user) {
        elements.loginMessage.textContent = "Auth-API nicht erreichbar. Bitte Server-Konfiguration pruefen.";
        return;
    }

    state.authUser = user;
    persistAuthSession(user);
    showApp();
    applyAuthenticatedUserUi();
    elements.loginUsername.value = "";
    elements.loginPassword.value = "";
    await initialize();
}

async function handleRegister(event) {
    event.preventDefault();
    const username = String(elements.registerUsername.value || "").trim();
    const password = String(elements.registerPassword.value || "");
    const passwordRepeat = String(elements.registerPasswordRepeat.value || "");
    elements.loginMessage.textContent = "";

    if (username.length < 3) {
        elements.registerMessage.textContent = "Benutzername muss mindestens 3 Zeichen haben.";
        return;
    }
    if (password.length < 4) {
        elements.registerMessage.textContent = "Passwort muss mindestens 4 Zeichen haben.";
        return;
    }
    if (password !== passwordRepeat) {
        elements.registerMessage.textContent = "Die Passwoerter stimmen nicht ueberein.";
        return;
    }

    let newUser = null;
    try {
        newUser = await registerViaApi(username, password);
    } catch (error) {
        const message = error && error.message ? error.message : "Registrierung fehlgeschlagen.";
        elements.registerMessage.textContent = message;
        return;
    }

    if (!newUser) {
        const usernameKey = normalizeUsername(username);
        if (state.authUsers.some((entry) => normalizeUsername(entry.username) === usernameKey)) {
            elements.registerMessage.textContent = "Der Benutzername ist bereits vergeben.";
            return;
        }

        const registeredUsers = readRegisteredUsers();
        newUser = {
            username,
            password,
            role: "player"
        };
        registeredUsers.push(newUser);
        writeRegisteredUsers(registeredUsers);
        loadAuthUsers();
    }

    state.authUser = newUser;
    persistAuthSession(newUser);
    showApp();
    applyAuthenticatedUserUi();
    elements.registerUsername.value = "";
    elements.registerPassword.value = "";
    elements.registerPasswordRepeat.value = "";
    elements.registerMessage.textContent = "Registrierung erfolgreich. Du bist jetzt angemeldet.";
    await initialize();
}

async function loginViaApi(username, password) {
    const response = await fetch(AUTH_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            action: "login",
            username,
            password
        })
    });

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok || !payload || payload.ok !== true || !payload.user) {
        if (response.status >= 500) {
            return null;
        }
        throw new Error(payload?.error || "Login fehlgeschlagen. Bitte Benutzername und Passwort pruefen.");
    }

    return {
        username: String(payload.user.username || "").trim(),
        role: payload.user.role === "admin" ? "admin" : "player",
        sessionToken: String(payload.sessionToken || "")
    };
}

async function registerViaApi(username, password) {
    const response = await fetch(AUTH_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            action: "register",
            username,
            password
        })
    });

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok || !payload || payload.ok !== true || !payload.user) {
        throw new Error(payload?.error || "Registrierung fehlgeschlagen.");
    }

    return {
        username: String(payload.user.username || "").trim(),
        role: payload.user.role === "admin" ? "admin" : "player",
        sessionToken: String(payload.sessionToken || "")
    };
}

function handleLogout() {
    clearScheduledActions();
    resetOnlineConnection({ keepMode: true, silent: true });
    clearAuthSession();
    state.authUser = null;
    state.modeConfirmed = false;
    state.currentDeck = null;
    state.playerDeck = [];
    state.cpuDeck = [];
    state.tiePool = [];
    state.history = [];
    state.currentMatchId = "";
    state.gameOver = false;
    state.resolving = false;
    state.deckStartRecordedForGame = false;
    state.deckCompletionRecordedForGame = false;
    state.deckVoteAskedForGame = false;
    state.selectionOpen = true;
    showLoginGate();
}

function normalizeDeckPopularityEntry(entry) {
    if (!entry || typeof entry !== "object") {
        return {
            started: 0,
            completed: 0,
            abandoned: 0,
            open: 0,
            up: 0,
            down: 0
        };
    }

    const started = Math.max(0, Number(entry.started || 0));
    const completed = Math.max(0, Number(entry.completed || 0));
    const abandoned = Math.max(0, Number(entry.abandoned || 0));
    const up = Math.max(0, Number(entry.up || 0));
    const down = Math.max(0, Number(entry.down || 0));
    return {
        started,
        completed,
        abandoned,
        open: Math.max(0, started - completed - abandoned),
        up,
        down
    };
}

function getDeckPopularity(deckId) {
    const key = String(deckId || "").trim();
    if (!key) {
        return normalizeDeckPopularityEntry(null);
    }
    return normalizeDeckPopularityEntry(state.deckPopularity[key]);
}

function buildDeckPopularityLine(deckId) {
    const stat = getDeckPopularity(deckId);
    const totalVotes = stat.up + stat.down;
    if (stat.started === 0 && totalVotes === 0) {
        return "Beliebtheit: noch keine Daten";
    }

    const approval = totalVotes > 0 ? Math.round((stat.up / totalVotes) * 100) : 0;
    return `Beliebtheit: ${approval}% positiv · +${stat.up}/-${stat.down} · Start ${stat.started} · Offen ${stat.open} · Abbruch ${stat.abandoned}`;
}

async function loadDeckPopularityStatsFromStore() {
    try {
        const response = await fetch(`${GAME_DATA_API_ENDPOINT}?type=deck-stats&window=${encodeURIComponent(state.deckRankingWindow)}`, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        if (!response.ok) {
            return;
        }

        const payload = await response.json();
        if (!payload || !Array.isArray(payload.deckStats)) {
            return;
        }

        const popularity = {};
        payload.deckStats.forEach((row) => {
            const deckId = String(row.deckId || "").trim();
            if (!deckId) {
                return;
            }
            popularity[deckId] = normalizeDeckPopularityEntry({
                started: row.started,
                completed: row.completed,
                abandoned: row.abandoned,
                up: row.up,
                down: row.down
            });
        });
        state.deckPopularity = popularity;
        render();
    } catch {
        // Ignore popularity loading failures.
    }
}

function applyDeckPopularityDeltas(deckId, deltas = {}) {
    const key = String(deckId || "").trim();
    if (!key) {
        return;
    }

    const current = getDeckPopularity(key);
    const started = Math.max(0, current.started + Number(deltas.started || 0));
    const completed = Math.max(0, current.completed + Number(deltas.completed || 0));
    const abandoned = Math.max(0, current.abandoned + Number(deltas.abandoned || 0));
    const up = Math.max(0, current.up + Number(deltas.up || 0));
    const down = Math.max(0, current.down + Number(deltas.down || 0));
    state.deckPopularity[key] = {
        started,
        completed,
        abandoned,
        open: Math.max(0, started - completed - abandoned),
        up,
        down
    };
}

async function submitDeckFeedback(options = {}) {
    if (!state.authUser) {
        return;
    }

    const deckId = String(options.deckId || "").trim();
    if (!deckId) {
        return;
    }

    const startedDelta = Math.max(0, Number(options.startedDelta || 0));
    const completedDelta = Math.max(0, Number(options.completedDelta || 0));
    const abandonedDelta = Math.max(0, Number(options.abandonedDelta || 0));
    const voteValue = Number(options.vote || 0);
    const vote = voteValue > 0 ? 1 : voteValue < 0 ? -1 : 0;
    const upDelta = vote > 0 ? 1 : 0;
    const downDelta = vote < 0 ? 1 : 0;

    if (!startedDelta && !completedDelta && !abandonedDelta && !upDelta && !downDelta) {
        return;
    }

    applyDeckPopularityDeltas(deckId, {
        started: startedDelta,
        completed: completedDelta,
        abandoned: abandonedDelta,
        up: upDelta,
        down: downDelta
    });
    render();

    const userKey = normalizeUsername(state.authUser.username);
    if (!userKey) {
        return;
    }

    try {
        const response = await fetch(GAME_DATA_API_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                action: "deck-feedback",
                user: userKey,
                deckId,
                startedDelta,
                completedDelta,
                abandonedDelta,
                vote,
                matchId: String(options.matchId || state.currentMatchId || ""),
                source: String(options.source || "game")
            })
        });

        let payload = null;
        try {
            payload = await response.json();
        } catch {
            payload = null;
        }

        if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(payload?.error || "Deck-Feedback konnte nicht gespeichert werden.");
        }

        if (vote !== 0 && payload.voteAccepted === false) {
            applyDeckPopularityDeltas(deckId, {
                up: upDelta ? -upDelta : 0,
                down: downDelta ? -downDelta : 0
            });
            state.saveFeedback = "Bewertung wurde bereits fuer dieses Match abgegeben.";
            render();
        }
    } catch {
        // Ignore server write failures; optimistic UI keeps local trend visible.
    }
}

function recordDeckStartForCurrentGame() {
    if (!state.currentDeck || state.deckStartRecordedForGame) {
        return;
    }
    state.deckStartRecordedForGame = true;
    void submitDeckFeedback({
        deckId: state.currentDeck.id,
        startedDelta: 1,
        matchId: state.currentMatchId,
        source: state.gameMode === "online" ? "online-start" : "local-start"
    });
}

function parseDeckVoteInput(input) {
    const value = String(input || "").trim().toLowerCase();
    if (!value) {
        return 0;
    }
    if (["+", "up", "plus", "like", "1", "hoch", "daumenhoch", "thumbsup"].includes(value)) {
        return 1;
    }
    if (["-", "down", "minus", "dislike", "-1", "runter", "daumenrunter", "thumbsdown"].includes(value)) {
        return -1;
    }
    return 0;
}

function setGameOverVoteControls(enabled) {
    const controls = elements.gameOverVoteControls;
    if (!controls) {
        return;
    }
    controls.classList.toggle("is-hidden", !enabled);
    if (elements.gameOverVoteUpButton) {
        elements.gameOverVoteUpButton.disabled = !enabled;
    }
    if (elements.gameOverVoteDownButton) {
        elements.gameOverVoteDownButton.disabled = !enabled;
    }
    if (elements.gameOverVoteSkipButton) {
        elements.gameOverVoteSkipButton.disabled = !enabled;
    }
}

function askDeckVoteAtGameEnd() {
    if (!state.currentDeck || state.deckVoteAskedForGame) {
        return;
    }
    state.deckVoteAskedForGame = true;
    setGameOverVoteControls(true);
}

function voteDeckAtGameEnd(vote) {
    if (!state.currentDeck) {
        return;
    }
    setGameOverVoteControls(false);
    void submitDeckFeedback({
        deckId: state.currentDeck.id,
        vote,
        matchId: state.currentMatchId,
        source: state.gameMode === "online" ? "online-finish-vote" : "local-finish-vote"
    });
    state.saveFeedback = vote > 0 ? "Danke fuer dein Daumen-hoch!" : "Danke fuer dein Feedback.";
    render();
}

function skipDeckVoteAtGameEnd() {
    setGameOverVoteControls(false);
}

function getLatestOnlineHostRecoverySave() {
    if (!Array.isArray(state.savedGames) || state.savedGames.length === 0) {
        return null;
    }
    const candidates = state.savedGames.filter((save) => String(save.gameMode || "") === "online-host");
    if (!candidates.length) {
        return null;
    }
    candidates.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
    return candidates[0] || null;
}

function loadLatestOnlineHostRecovery() {
    const latestSave = getLatestOnlineHostRecoverySave();
    if (!latestSave) {
        state.saveFeedback = "Kein Host-Recovery-Save vorhanden.";
        render();
        return;
    }
    loadSavedGame(latestSave.id);
}

function recordDeckCompletionAndAskVote(options = {}) {
    if (!state.currentDeck) {
        return;
    }

    if (!state.deckCompletionRecordedForGame) {
        state.deckCompletionRecordedForGame = true;
        void submitDeckFeedback({
            deckId: state.currentDeck.id,
            completedDelta: 1,
            matchId: state.currentMatchId,
            source: String(options.source || "game-finish")
        });
    }

    askDeckVoteAtGameEnd();
}

function getOnlineDuelDelayMs() {
    const rawValue = Number(window.localStorage.getItem(ONLINE_DUEL_DELAY_KEY));
    if (!Number.isFinite(rawValue)) {
        return ONLINE_DUEL_DELAY_DEFAULT;
    }
    return Math.min(ONLINE_DUEL_DELAY_MAX, Math.max(ONLINE_DUEL_DELAY_MIN, Math.round(rawValue)));
}

function getPunchStrength() {
    const rawValue = Number(window.localStorage.getItem(PUNCH_STRENGTH_KEY));
    if (!Number.isFinite(rawValue)) {
        return PUNCH_STRENGTH_DEFAULT;
    }
    return Math.min(PUNCH_STRENGTH_MAX, Math.max(PUNCH_STRENGTH_MIN, Math.round(rawValue * 10) / 10));
}

function applyPunchStrengthSetting() {
    const strength = getPunchStrength();
    document.documentElement.style.setProperty("--punch-strength", String(strength));
}

function renderRogueliteShopInfo() {
    const hint = elements.rogueliteNextShopInfo;
    if (!hint) {
        return;
    }

    const info = window.rogueliteGetNextShopInfo ? window.rogueliteGetNextShopInfo() : null;
    if (!info || !info.text) {
        hint.textContent = "";
        hint.classList.add("is-hidden");
        return;
    }

    hint.textContent = info.text;
    hint.classList.remove("is-hidden");
}