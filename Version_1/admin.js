const CUSTOM_DECKS_KEY = "topq-custom-decks";
const AUTH_SESSION_KEY = "topq-auth-session";
const DECK_API_ENDPOINT = window.TOP_TRUMP_DECK_API_URL || "api/decks.php";
const AUTH_API_ENDPOINT = window.TOP_TRUMP_AUTH_API_URL || "api/auth.php";
const USERS_ADMIN_ENDPOINT = window.TOP_TRUMP_USERS_ADMIN_API_URL || "api/users-admin.php";
const GAME_DATA_ADMIN_ENDPOINT = window.TOP_TRUMP_GAME_DATA_API_URL || "api/game-data.php";
const UPLOAD_API_ENDPOINT = window.TOP_TRUMP_UPLOAD_API_URL || "api/upload-image.php";
const ANALYTICS_API_ENDPOINT = window.TOP_TRUMP_ANALYTICS_API_URL || "api/admin-analytics.php";
const BACKUP_API_ENDPOINT = window.TOP_TRUMP_BACKUP_API_URL || "api/admin-backup.php";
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
const PUNCH_STRENGTH_PERCENT_DEFAULT = 100;
const PUNCH_STRENGTH_PERCENT_MIN = 40;
const PUNCH_STRENGTH_PERCENT_MAX = 300;
const ROGUELITE_SHOP_ROUND_INTERVAL_KEY = "topq-roguelite-shop-round-interval";
const ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT = 3;
const ROGUELITE_SHOP_ROUND_INTERVAL_MIN = 1;
const ROGUELITE_SHOP_ROUND_INTERVAL_MAX = 12;
const DEFAULT_CATEGORY_HINT = "Hoeher gewinnt";
const DEFAULT_DECK_STYLE = "cars";
const DEFAULT_CATEGORY_COUNT = 4;
const REQUIRED_CARD_COUNT = 32;

const adminState = {
    customDecks: [],
    selectedDeckId: null,
    unlocked: false,
    currentDraft: null,
    cardFilter: ""
};

const adminElements = {
    loginPanel: document.getElementById("login-panel"),
    editorPanel: document.getElementById("editor-panel"),
    loginForm: document.getElementById("login-form"),
    loginUsernameInput: document.getElementById("login-username-input"),
    passwordInput: document.getElementById("password-input"),
    loginMessage: document.getElementById("login-message"),
    saveMessage: document.getElementById("save-message"),
    customDeckList: document.getElementById("custom-deck-list"),
    newDeckButton: document.getElementById("new-deck-button"),
    deleteDeckButton: document.getElementById("delete-deck-button"),
    clearButton: document.getElementById("clear-button"),
    saveButton: document.getElementById("save-button"),
    exportDeckButton: document.getElementById("export-deck-button"),
    exportAllButton: document.getElementById("export-all-button"),
    importButton: document.getElementById("import-button"),
    importFileInput: document.getElementById("import-file-input"),
    fillRowsButton: document.getElementById("fill-rows-button"),
    addCategoryButton: document.getElementById("add-category-button"),
    deckIdInput: document.getElementById("deck-id-input"),
    deckTitleInput: document.getElementById("deck-title-input"),
    deckDescriptionInput: document.getElementById("deck-description-input"),
    deckStyleSelect: document.getElementById("deck-style-select"),
    deckCoverInput: document.getElementById("deck-cover-input"),
    deckCoverUploadBtn: document.getElementById("deck-cover-upload-btn"),
    deckCoverFileInput: document.getElementById("deck-cover-file-input"),
    deckCoverPreview: document.getElementById("deck-cover-preview"),
    deckCoverPreviewImg: document.getElementById("deck-cover-preview-img"),
    categoryTableBody: document.getElementById("category-table-body"),
    cardsTableHead: document.getElementById("cards-table-head"),
    cardsTableBody: document.getElementById("cards-table-body"),
    builtinDeckList: document.getElementById("builtin-deck-list"),
    adminMainNav: document.getElementById("admin-main-nav"),
    navDecksBtn: document.getElementById("nav-decks-btn"),
    navUsersBtn: document.getElementById("nav-users-btn"),
    navLogsBtn: document.getElementById("nav-logs-btn"),
    navAnalyticsBtn: document.getElementById("nav-analytics-btn"),
    navDashboardBtn: document.getElementById("nav-dashboard-btn"),
    navLogoutBtn: document.getElementById("nav-logout-btn"),
    userManagementPanel: document.getElementById("user-management-panel"),
    logViewerPanel: document.getElementById("log-viewer-panel"),
    analyticsPanel: document.getElementById("analytics-panel"),
    usersTableBody: document.getElementById("users-table-body"),
    usersTrashTableBody: document.getElementById("users-trash-table-body"),
    usersMessage: document.getElementById("users-message"),
    createUserForm: document.getElementById("create-user-form"),
    newUserUsername: document.getElementById("new-user-username"),
    newUserPassword: document.getElementById("new-user-password"),
    newUserRole: document.getElementById("new-user-role"),
    loadUsersTrashBtn: document.getElementById("load-users-trash-btn"),
    backupExportBtn: document.getElementById("backup-export-btn"),
    backupImportBtn: document.getElementById("backup-import-btn"),
    backupImportFile: document.getElementById("backup-import-file"),
    logQueryForm: document.getElementById("log-query-form"),
    logUsernameInput: document.getElementById("log-username-input"),
    logsTableBody: document.getElementById("logs-table-body"),
    logsMessage: document.getElementById("logs-message"),
    changePasswordForm: document.getElementById("change-password-form"),
    changePwCurrent: document.getElementById("change-pw-current"),
    changePwNew: document.getElementById("change-pw-new"),
    changePwRepeat: document.getElementById("change-pw-repeat"),
    changePwMessage: document.getElementById("change-pw-message"),
    cardFilterInput: document.getElementById("card-filter-input"),
    batchImagePrefixInput: document.getElementById("batch-image-prefix-input"),
    applyImagePrefixBtn: document.getElementById("apply-image-prefix-btn"),
    loadVersionsBtn: document.getElementById("load-versions-btn"),
    loadDeckTrashBtn: document.getElementById("load-deck-trash-btn"),
    deckVersionsList: document.getElementById("deck-versions-list"),
    deckTrashList: document.getElementById("deck-trash-list"),
    versionMessage: document.getElementById("version-message"),
    refreshAnalyticsBtn: document.getElementById("refresh-analytics-btn"),
    analyticsMessage: document.getElementById("analytics-message"),
    analyticsMetrics: document.getElementById("analytics-metrics"),
    analyticsDeckInsightsBody: document.getElementById("analytics-deck-insights-body"),
    cpuSpeedInput: document.getElementById("cpu-speed-input"),
    saveCpuSpeedButton: document.getElementById("save-cpu-speed-button"),
    cpuSpeedMessage: document.getElementById("cpu-speed-message"),
    onlineDuelDelayInput: document.getElementById("online-duel-delay-input"),
    saveOnlineDuelDelayButton: document.getElementById("save-online-duel-delay-button"),
    onlineDuelDelayMessage: document.getElementById("online-duel-delay-message"),
    punchStrengthInput: document.getElementById("punch-strength-input"),
    savePunchStrengthButton: document.getElementById("save-punch-strength-button"),
    punchStrengthMessage: document.getElementById("punch-strength-message"),
    rogueliteShopRoundIntervalInput: document.getElementById("roguelite-shop-round-interval-input"),
    saveRogueliteShopRoundIntervalButton: document.getElementById("save-roguelite-shop-round-interval-button"),
    rogueliteShopRoundIntervalMessage: document.getElementById("roguelite-shop-round-interval-message")
};

renderBuiltinDecks();
initializeAdmin();

async function initializeAdmin() {
    await loadCustomDecks();
    await restoreAdminSession();
}

adminElements.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = String(adminElements.loginUsernameInput.value || "").trim();
    const password = String(adminElements.passwordInput.value || "");

    if (!username || !password) {
        adminElements.loginMessage.textContent = "Bitte Benutzername und Passwort eingeben.";
        return;
    }

    try {
        const user = await loginAdminViaApi(username, password);
        window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
            username: user.username,
            role: user.role,
            sessionToken: user.sessionToken || ""
        }));
        unlockEditor(`Freigeschaltet als ${user.username}.`);
    } catch (error) {
        adminElements.loginMessage.textContent = error && error.message
            ? error.message
            : "Login fehlgeschlagen.";
        return;
    }

    adminElements.loginUsernameInput.value = "";
    adminElements.passwordInput.value = "";
});

adminElements.newDeckButton.addEventListener("click", () => {
    adminState.selectedDeckId = null;
    adminState.currentDraft = createEmptyDeck();
    adminElements.saveMessage.textContent = "Neues leeres Deck erstellt.";
    renderEditor();
});

adminElements.deleteDeckButton.addEventListener("click", async () => {
    if (!adminState.selectedDeckId) {
        adminElements.saveMessage.textContent = "Es ist kein bestehendes Custom Deck ausgewaehlt.";
        return;
    }

    const deckId = adminState.selectedDeckId;
    try {
        await deleteCustomDeck(deckId);
        adminState.customDecks = adminState.customDecks.filter((deck) => deck.id !== deckId);
        writeCustomDecksLocalCache();
        adminState.selectedDeckId = null;
        adminState.currentDraft = createEmptyDeck();
        adminElements.saveMessage.textContent = "Deck geloescht.";
        renderEditor();
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    }
});

adminElements.clearButton.addEventListener("click", async () => {
    try {
        await clearCustomDecks();
        adminState.customDecks = [];
        adminState.selectedDeckId = null;
        adminState.currentDraft = createEmptyDeck();
        writeCustomDecksLocalCache();
        adminElements.saveMessage.textContent = "Alle Custom Decks wurden entfernt.";
        renderEditor();
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    }
});

adminElements.saveButton.addEventListener("click", async () => {
    try {
        syncDraftFromForm();
        const normalizedDeck = normalizeDeck(adminState.currentDraft);
        validateDeck(normalizedDeck);

        const existingIndex = adminState.customDecks.findIndex((deck) => deck.id === normalizedDeck.id);
        if (existingIndex >= 0) {
            adminState.customDecks.splice(existingIndex, 1, normalizedDeck);
        } else {
            adminState.customDecks.unshift(normalizedDeck);
        }

        adminState.selectedDeckId = normalizedDeck.id;
        adminState.currentDraft = structuredClone(normalizedDeck);
        await writeCustomDeck(normalizedDeck);
        writeCustomDecksLocalCache();
        adminElements.saveMessage.textContent = `Deck \"${normalizedDeck.title}\" gespeichert.`;
        renderEditor();
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    }
});

adminElements.exportDeckButton.addEventListener("click", () => {
    try {
        syncDraftFromForm();
        const normalizedDeck = normalizeDeck(adminState.currentDraft);

        downloadJsonFile(normalizedDeck, `${normalizedDeck.id || "deck"}.json`);
        adminElements.saveMessage.textContent = `Deck \"${normalizedDeck.title}\" exportiert.`;
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    }
});

adminElements.exportAllButton.addEventListener("click", () => {
    if (!adminState.customDecks.length) {
        adminElements.saveMessage.textContent = "Es sind keine Custom Decks zum Export vorhanden.";
        return;
    }

    downloadJsonFile(adminState.customDecks, "topq-custom-decks.json");
    adminElements.saveMessage.textContent = `${adminState.customDecks.length} Custom Deck(s) exportiert.`;
});

adminElements.importButton.addEventListener("click", () => {
    adminElements.importFileInput.click();
});

adminElements.importFileInput.addEventListener("change", async (event) => {
    const [file] = Array.from(event.target.files || []);
    if (!file) {
        return;
    }

    try {
        const importedCount = await importDeckFile(file);
        adminElements.saveMessage.textContent = `${importedCount} Deck(s) importiert.`;
        renderEditor();
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    } finally {
        adminElements.importFileInput.value = "";
    }
});

adminElements.addCategoryButton.addEventListener("click", () => {
    syncDraftFromForm();
    adminState.currentDraft.categories.push(createEmptyCategory(adminState.currentDraft.categories.length + 1));
    ensureCardStatsForCategories(adminState.currentDraft.cards, adminState.currentDraft.categories);
    renderEditor();
});

adminElements.fillRowsButton.addEventListener("click", () => {
    syncDraftFromForm();
    while (adminState.currentDraft.cards.length < REQUIRED_CARD_COUNT) {
        adminState.currentDraft.cards.push(createEmptyCard(adminState.currentDraft.cards.length + 1, adminState.currentDraft.categories));
    }
    adminElements.saveMessage.textContent = "Leere Kartenzeilen wurden bis 32 aufgefuellt.";
    renderEditor();
});

if (adminElements.cardFilterInput) {
    adminElements.cardFilterInput.addEventListener("input", () => {
        adminState.cardFilter = String(adminElements.cardFilterInput.value || "").trim().toLowerCase();
        applyCardFilter();
    });
}

if (adminElements.applyImagePrefixBtn) {
    adminElements.applyImagePrefixBtn.addEventListener("click", () => {
        syncDraftFromForm();
        const prefix = String(adminElements.batchImagePrefixInput?.value || "").trim();
        if (!prefix) {
            adminElements.versionMessage.textContent = "Bitte zuerst einen Bild-Prefix eintragen.";
            return;
        }
        adminState.currentDraft.cards.forEach((card, index) => {
            if (!String(card.image || "").trim()) {
                card.image = `${prefix}${String(index + 1).padStart(2, "0")}.jpg`;
            }
        });
        adminElements.versionMessage.textContent = "Prefix auf leere Bildfelder angewendet.";
        renderEditor();
    });
}

if (adminElements.loadVersionsBtn) {
    adminElements.loadVersionsBtn.addEventListener("click", () => loadDeckVersions());
}

if (adminElements.loadDeckTrashBtn) {
    adminElements.loadDeckTrashBtn.addEventListener("click", () => loadDeckTrash());
}

if (adminElements.refreshAnalyticsBtn) {
    adminElements.refreshAnalyticsBtn.addEventListener("click", () => loadAnalytics());
}

if (adminElements.saveCpuSpeedButton) {
    adminElements.saveCpuSpeedButton.addEventListener("click", () => {
        const rawValue = Number(adminElements.cpuSpeedInput?.value || CPU_TURN_SPEED_DEFAULT);
        if (!Number.isFinite(rawValue)) {
            adminElements.cpuSpeedMessage.textContent = "Bitte einen gueltigen Zahlenwert eintragen.";
            return;
        }

        const clampedValue = clampCpuTurnSpeed(rawValue);
        window.localStorage.setItem(CPU_TURN_SPEED_KEY, String(clampedValue));
        if (adminElements.cpuSpeedInput) {
            adminElements.cpuSpeedInput.value = String(clampedValue);
        }
        adminElements.cpuSpeedMessage.textContent = `Gespeichert: ${clampedValue} ms.`;
    });
}

if (adminElements.saveOnlineDuelDelayButton) {
    adminElements.saveOnlineDuelDelayButton.addEventListener("click", () => {
        const rawValue = Number(adminElements.onlineDuelDelayInput?.value || ONLINE_DUEL_DELAY_DEFAULT);
        if (!Number.isFinite(rawValue)) {
            adminElements.onlineDuelDelayMessage.textContent = "Bitte einen gueltigen Zahlenwert eintragen.";
            return;
        }

        const clampedValue = clampOnlineDuelDelay(rawValue);
        window.localStorage.setItem(ONLINE_DUEL_DELAY_KEY, String(clampedValue));
        if (adminElements.onlineDuelDelayInput) {
            adminElements.onlineDuelDelayInput.value = String(clampedValue);
        }
        adminElements.onlineDuelDelayMessage.textContent = `Gespeichert: ${clampedValue} ms.`;
    });
}

if (adminElements.savePunchStrengthButton) {
    adminElements.savePunchStrengthButton.addEventListener("click", () => {
        const rawValue = Number(adminElements.punchStrengthInput?.value || PUNCH_STRENGTH_PERCENT_DEFAULT);
        if (!Number.isFinite(rawValue)) {
            adminElements.punchStrengthMessage.textContent = "Bitte einen gueltigen Zahlenwert eintragen.";
            return;
        }

        const clampedPercent = clampPunchStrengthPercent(rawValue);
        const strengthFactor = clampPunchStrength(clampedPercent / 100);
        window.localStorage.setItem(PUNCH_STRENGTH_KEY, String(strengthFactor));
        if (adminElements.punchStrengthInput) {
            adminElements.punchStrengthInput.value = String(clampedPercent);
        }
        adminElements.punchStrengthMessage.textContent = `Gespeichert: ${clampedPercent}%.`;
    });
}

if (adminElements.saveRogueliteShopRoundIntervalButton) {
    adminElements.saveRogueliteShopRoundIntervalButton.addEventListener("click", () => {
        const rawValue = Number(adminElements.rogueliteShopRoundIntervalInput?.value || ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT);
        if (!Number.isFinite(rawValue)) {
            adminElements.rogueliteShopRoundIntervalMessage.textContent = "Bitte einen gueltigen Zahlenwert eintragen.";
            return;
        }

        const clampedValue = clampRogueliteShopRoundInterval(rawValue);
        window.localStorage.setItem(ROGUELITE_SHOP_ROUND_INTERVAL_KEY, String(clampedValue));
        if (adminElements.rogueliteShopRoundIntervalInput) {
            adminElements.rogueliteShopRoundIntervalInput.value = String(clampedValue);
        }
        adminElements.rogueliteShopRoundIntervalMessage.textContent = `Gespeichert: Shop alle ${clampedValue} Runde${clampedValue === 1 ? "" : "n"}.`;
    });
}

adminElements.cardsTableBody.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
        return;
    }
    if (target.dataset.action === "upload-image") {
        const cardIndex = String(target.dataset.cardIndex || "");
        const fileInput = adminElements.cardsTableBody.querySelector(`[data-upload-input="${cardIndex}"]`);
        if (fileInput instanceof HTMLInputElement) {
            fileInput.click();
        }
    }
});

adminElements.cardsTableBody.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
        return;
    }
    const cardIndex = target.dataset.uploadInput;
    if (!cardIndex) {
        return;
    }
    const file = (target.files || [])[0];
    if (!file) {
        return;
    }
    uploadCardImage(Number(cardIndex), file)
        .finally(() => {
            target.value = "";
        });
});

adminElements.deckTitleInput.addEventListener("input", () => {
    if (!adminElements.deckIdInput.value.trim()) {
        adminElements.deckIdInput.value = slugify(adminElements.deckTitleInput.value);
    }
});

adminElements.deckCoverInput.addEventListener("input", () => {
    const src = adminElements.deckCoverInput.value.trim();
    adminElements.deckCoverPreviewImg.src = src;
    adminElements.deckCoverPreview.style.display = src ? "block" : "none";
});

adminElements.deckCoverUploadBtn.addEventListener("click", () => {
    adminElements.deckCoverFileInput.click();
});

adminElements.deckCoverFileInput.addEventListener("change", (event) => {
    const file = (event.target.files || [])[0];
    if (!file) { return; }
    uploadCoverImage(file).finally(() => {
        adminElements.deckCoverFileInput.value = "";
    });
});

async function uploadCoverImage(file) {
    syncDraftFromForm();
    const deckId = String(adminState.currentDraft?.id || "").trim() || "custom-deck";
    const adminToken = getAdminToken();
    const formData = new FormData();
    formData.append("adminToken", adminToken);
    formData.append("deckId", deckId);
    formData.append("image", file);

    adminElements.saveMessage.textContent = "Deckblatt wird hochgeladen...";
    try {
        const response = await fetch(UPLOAD_API_ENDPOINT, { method: "POST", body: formData });
        let payload = null;
        try { payload = await response.json(); } catch {}
        if (!response.ok || !payload || payload.ok !== true || !payload.path) {
            throw new Error(payload?.error || "Bild-Upload fehlgeschlagen.");
        }
        adminState.currentDraft.coverImage = payload.path;
        adminElements.deckCoverInput.value = payload.path;
        adminElements.deckCoverPreviewImg.src = payload.path;
        adminElements.deckCoverPreview.style.display = "block";
        adminElements.saveMessage.textContent = "Deckblatt gesetzt.";
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    }
}

async function restoreAdminSession() {
    try {
        const rawValue = window.localStorage.getItem(AUTH_SESSION_KEY);
        if (!rawValue) {
            return;
        }

        const session = JSON.parse(rawValue);
        if (!session || session.role !== "admin") {
            return;
        }

        if (session.sessionToken) {
            try {
                const validatedUser = await validateSessionViaApi(session.sessionToken);
                if (validatedUser && validatedUser.role === "admin") {
                    unlockEditor("Admin-Session erkannt.");
                } else {
                    window.localStorage.removeItem(AUTH_SESSION_KEY);
                }
            } catch {
                window.localStorage.removeItem(AUTH_SESSION_KEY);
            }
        } else {
            // Legacy session without token
            unlockEditor("Admin-Session erkannt.");
        }
    } catch {
        // Ignore invalid session values.
    }
}

function unlockEditor(message) {
    adminState.unlocked = true;
    adminElements.loginMessage.textContent = message;
    adminElements.loginPanel.classList.add("is-hidden");
    adminElements.adminMainNav.classList.remove("is-hidden");
    initializeGameplaySettings();
    showAdminView("decks");
    ensureSelectedDeck();
    renderEditor();
}

function initializeGameplaySettings() {
    initializeCpuSpeedSetting();
    initializeOnlineDuelDelaySetting();
    initializePunchStrengthSetting();
    initializeRogueliteShopRoundIntervalSetting();
}

function initializeCpuSpeedSetting() {
    const currentValue = readCpuTurnSpeed();
    if (adminElements.cpuSpeedInput) {
        adminElements.cpuSpeedInput.value = String(currentValue);
    }
    if (adminElements.cpuSpeedMessage) {
        adminElements.cpuSpeedMessage.textContent = `Aktueller Wert: ${currentValue} ms.`;
    }
}

function initializeOnlineDuelDelaySetting() {
    const currentValue = readOnlineDuelDelay();
    if (adminElements.onlineDuelDelayInput) {
        adminElements.onlineDuelDelayInput.value = String(currentValue);
    }
    if (adminElements.onlineDuelDelayMessage) {
        adminElements.onlineDuelDelayMessage.textContent = `Aktueller Wert: ${currentValue} ms.`;
    }
}

function initializePunchStrengthSetting() {
    const currentValue = toPunchStrengthPercent(readPunchStrength());
    if (adminElements.punchStrengthInput) {
        adminElements.punchStrengthInput.value = String(currentValue);
    }
    if (adminElements.punchStrengthMessage) {
        adminElements.punchStrengthMessage.textContent = `Aktueller Wert: ${currentValue}%.`;
    }
}

function initializeRogueliteShopRoundIntervalSetting() {
    const currentValue = readRogueliteShopRoundInterval();
    if (adminElements.rogueliteShopRoundIntervalInput) {
        adminElements.rogueliteShopRoundIntervalInput.value = String(currentValue);
    }
    if (adminElements.rogueliteShopRoundIntervalMessage) {
        adminElements.rogueliteShopRoundIntervalMessage.textContent = `Aktueller Wert: Shop alle ${currentValue} Runde${currentValue === 1 ? "" : "n"}.`;
    }
}

function readCpuTurnSpeed() {
    const rawValue = Number(window.localStorage.getItem(CPU_TURN_SPEED_KEY));
    if (!Number.isFinite(rawValue)) {
        return CPU_TURN_SPEED_DEFAULT;
    }
    return clampCpuTurnSpeed(rawValue);
}

function clampCpuTurnSpeed(value) {
    return Math.min(CPU_TURN_SPEED_MAX, Math.max(CPU_TURN_SPEED_MIN, Math.round(value)));
}

function readOnlineDuelDelay() {
    const rawValue = Number(window.localStorage.getItem(ONLINE_DUEL_DELAY_KEY));
    if (!Number.isFinite(rawValue)) {
        return ONLINE_DUEL_DELAY_DEFAULT;
    }
    return clampOnlineDuelDelay(rawValue);
}

function clampOnlineDuelDelay(value) {
    return Math.min(ONLINE_DUEL_DELAY_MAX, Math.max(ONLINE_DUEL_DELAY_MIN, Math.round(value)));
}

function readPunchStrength() {
    const rawValue = Number(window.localStorage.getItem(PUNCH_STRENGTH_KEY));
    if (!Number.isFinite(rawValue)) {
        return PUNCH_STRENGTH_DEFAULT;
    }
    // Backward/forward compatibility: values > 3 are treated as percent (e.g. 150 => 1.5x)
    return clampPunchStrength(rawValue > PUNCH_STRENGTH_MAX ? rawValue / 100 : rawValue);
}

function clampPunchStrength(value) {
    return Math.min(PUNCH_STRENGTH_MAX, Math.max(PUNCH_STRENGTH_MIN, Math.round(value * 10) / 10));
}

function toPunchStrengthPercent(value) {
    return clampPunchStrengthPercent(Math.round(clampPunchStrength(value) * 100));
}

function clampPunchStrengthPercent(value) {
    return Math.min(PUNCH_STRENGTH_PERCENT_MAX, Math.max(PUNCH_STRENGTH_PERCENT_MIN, Math.round(value)));
}

function readRogueliteShopRoundInterval() {
    const rawValue = Number(window.localStorage.getItem(ROGUELITE_SHOP_ROUND_INTERVAL_KEY));
    if (!Number.isFinite(rawValue)) {
        return ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT;
    }
    return clampRogueliteShopRoundInterval(rawValue);
}

function clampRogueliteShopRoundInterval(value) {
    return Math.min(
        ROGUELITE_SHOP_ROUND_INTERVAL_MAX,
        Math.max(ROGUELITE_SHOP_ROUND_INTERVAL_MIN, Math.round(value))
    );
}

async function loginAdminViaApi(username, password) {
    const response = await fetch(AUTH_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        credentials: "include",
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
        throw new Error(payload?.error || "Login fehlgeschlagen. Bitte Zugangsdaten pruefen.");
    }

    const user = {
        username: String(payload.user.username || "").trim(),
        role: payload.user.role === "admin" ? "admin" : "player",
        sessionToken: String(payload.sessionToken || "")
    };

    if (user.role !== "admin") {
        throw new Error("Kein Adminzugriff: Benutzer hat nicht die Rolle admin.");
    }

    return user;
}

async function loadCustomDecks() {
    adminState.customDecks = await readCustomDecks();
    adminState.currentDraft = createEmptyDeck();
}

function ensureSelectedDeck() {
    if (adminState.selectedDeckId) {
        const selectedDeck = adminState.customDecks.find((deck) => deck.id === adminState.selectedDeckId);
        if (selectedDeck) {
            adminState.currentDraft = structuredClone(selectedDeck);
            return;
        }
    }

    if (adminState.customDecks.length > 0) {
        adminState.selectedDeckId = adminState.customDecks[0].id;
        adminState.currentDraft = structuredClone(adminState.customDecks[0]);
    } else {
        adminState.currentDraft = createEmptyDeck();
    }
}

function renderEditor() {
    if (!adminState.unlocked) {
        return;
    }

    renderCustomDeckList();
    renderDeckMeta();
    renderCategoryTable();
    renderCardsTable();
    adminElements.deleteDeckButton.disabled = !adminState.selectedDeckId;
    adminElements.exportDeckButton.disabled = false;
    adminElements.exportAllButton.disabled = adminState.customDecks.length === 0;
}

function renderCustomDeckList() {
    adminElements.customDeckList.innerHTML = "";

    if (!adminState.customDecks.length) {
        const empty = document.createElement("p");
        empty.className = "custom-deck-meta";
        empty.textContent = "Noch keine Custom Decks angelegt.";
        adminElements.customDeckList.appendChild(empty);
        return;
    }

    adminState.customDecks.forEach((deck) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `custom-deck-item${deck.id === adminState.selectedDeckId ? " active" : ""}`;
        button.innerHTML = `
            <strong>${escapeHtml(deck.title)}</strong>
            <div class="custom-deck-meta">${escapeHtml(deck.description)}</div>
            <div class="custom-deck-meta">${deck.cards.length} Karten · ${deck.categories.length} Kategorien</div>
        `;
        button.addEventListener("click", () => {
            adminState.selectedDeckId = deck.id;
            adminState.currentDraft = structuredClone(deck);
            adminElements.saveMessage.textContent = "";
            renderEditor();
        });
        adminElements.customDeckList.appendChild(button);
    });
}

function renderDeckMeta() {
    const draft = adminState.currentDraft;
    adminElements.deckIdInput.value = draft.id || "";
    adminElements.deckTitleInput.value = draft.title || "";
    adminElements.deckDescriptionInput.value = draft.description || "";
    adminElements.deckStyleSelect.value = draft.visualStyle || DEFAULT_DECK_STYLE;
    adminElements.deckCoverInput.value = draft.coverImage || "";
    const coverSrc = draft.coverImage || "";
    adminElements.deckCoverPreviewImg.src = coverSrc;
    adminElements.deckCoverPreview.style.display = coverSrc ? "block" : "none";
}

function renderCategoryTable() {
    const draft = adminState.currentDraft;
    adminElements.categoryTableBody.innerHTML = "";

    draft.categories.forEach((category, index) => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td><input type="text" data-field="key" data-index="${index}" value="${escapeAttribute(category.key)}"></td>
            <td><input type="text" data-field="label" data-index="${index}" value="${escapeAttribute(category.label)}"></td>
            <td><input type="text" data-field="unit" data-index="${index}" value="${escapeAttribute(category.unit)}"></td>
            <td>
                <select data-field="higherWins" data-index="${index}">
                    <option value="true" ${category.higherWins ? "selected" : ""}>Hoeher</option>
                    <option value="false" ${!category.higherWins ? "selected" : ""}>Niedriger</option>
                </select>
            </td>
            <td><input type="text" data-field="hint" data-index="${index}" value="${escapeAttribute(category.hint)}"></td>
            <td><button type="button" class="secondary-button" data-action="remove-category" data-index="${index}">Loeschen</button></td>
        `;
        adminElements.categoryTableBody.appendChild(row);
    });

    adminElements.categoryTableBody.querySelectorAll('[data-action="remove-category"]').forEach((button) => {
        button.addEventListener("click", () => {
            syncDraftFromForm();
            if (adminState.currentDraft.categories.length <= 1) {
                adminElements.saveMessage.textContent = "Mindestens eine Kategorie muss erhalten bleiben.";
                return;
            }
            const index = Number(button.dataset.index);
            const removedCategory = adminState.currentDraft.categories[index];
            adminState.currentDraft.categories.splice(index, 1);
            adminState.currentDraft.cards.forEach((card) => {
                delete card.stats[removedCategory.key];
            });
            renderEditor();
        });
    });
}

function renderCardsTable() {
    const draft = adminState.currentDraft;
    const statHeaders = draft.categories.map((category) => `<th>${escapeHtml(category.label || category.key || "Kategorie")}</th>`).join("");
    adminElements.cardsTableHead.innerHTML = `
        <tr>
            <th>#</th>
            <th>Name</th>
            <th>Bild</th>
            ${statHeaders}
        </tr>
    `;

    adminElements.cardsTableBody.innerHTML = "";

    draft.cards.forEach((card, cardIndex) => {
        const statCells = draft.categories.map((category) => `
            <td><input type="number" step="any" class="stat-input" data-card-index="${cardIndex}" data-category-index="${draft.categories.indexOf(category)}" value="${escapeAttribute(card.stats[category.key] ?? "")}"></td>
        `).join("");

        const row = document.createElement("tr");
        row.dataset.cardName = String(card.name || "").toLowerCase();
        row.innerHTML = `
            <td class="row-index">${cardIndex + 1}</td>
            <td><input type="text" data-card-field="name" data-card-index="${cardIndex}" value="${escapeAttribute(card.name)}"></td>
            <td>
                <input type="text" class="image-input" data-card-field="image" data-card-index="${cardIndex}" value="${escapeAttribute(card.image || "")}" placeholder="URL oder Pfad">
                <div style="display:flex;gap:0.4rem;margin-top:0.35rem">
                    <button type="button" class="secondary-button small" data-action="upload-image" data-card-index="${cardIndex}">Bild hochladen</button>
                    <input type="file" accept="image/*" class="visually-hidden" data-upload-input="${cardIndex}">
                </div>
            </td>
            ${statCells}
        `;
        adminElements.cardsTableBody.appendChild(row);
    });

    applyCardFilter();
}

function syncDraftFromForm() {
    const draft = adminState.currentDraft;
    draft.id = adminElements.deckIdInput.value.trim();
    draft.title = adminElements.deckTitleInput.value.trim();
    draft.description = adminElements.deckDescriptionInput.value.trim();
    draft.visualStyle = adminElements.deckStyleSelect.value;
    draft.coverImage = adminElements.deckCoverInput.value.trim();

    draft.categories = Array.from(adminElements.categoryTableBody.querySelectorAll("tr")).map((row) => ({
        key: row.querySelector('[data-field="key"]').value.trim(),
        label: row.querySelector('[data-field="label"]').value.trim(),
        unit: row.querySelector('[data-field="unit"]').value.trim(),
        higherWins: row.querySelector('[data-field="higherWins"]').value === "true",
        hint: row.querySelector('[data-field="hint"]').value.trim()
    }));

    draft.cards = Array.from(adminElements.cardsTableBody.querySelectorAll("tr")).map((row) => {
        const name = row.querySelector('[data-card-field="name"]').value.trim();
        const card = {
            name,
            archetype: name || "Fahrzeug",
            image: row.querySelector('[data-card-field="image"]').value.trim(),
            stats: {}
        };

        draft.categories.forEach((category) => {
            const categoryIndex = draft.categories.indexOf(category);
            const input = row.querySelector(`[data-category-index="${categoryIndex}"]`);
            const rawValue = input ? input.value.trim() : "";
            card.stats[category.key] = rawValue === "" ? "" : Number(rawValue);
        });

        return card;
    });
}

function normalizeDeck(deck) {
    const normalizedId = deck.id.trim() || slugify(deck.title);
    if (!normalizedId) {
        throw new Error("Bitte eine Deck-ID oder einen Titel angeben.");
    }

    const normalizedCategories = deck.categories.map((category, index) => {
        const higherWins = parseHigherWinsValue(category.higherWins, category.key);
        return {
            key: category.key.trim() || slugify(category.label) || `category-${index + 1}`,
            label: category.label.trim() || `Kategorie ${index + 1}`,
            unit: category.unit.trim() || "Punkte",
            higherWins,
            hint: category.hint.trim() || (higherWins ? "Hoeher gewinnt" : "Niedriger gewinnt")
        };
    });

    const normalizedCards = deck.cards.map((card, index) => {
        const stats = {};
        normalizedCategories.forEach((category) => {
            stats[category.key] = card.stats[category.key];
        });

        const normalizedName = card.name.trim();
        return {
            name: normalizedName,
            archetype: card.archetype.trim() || normalizedName || `Karte ${index + 1}`,
            image: card.image.trim(),
            stats
        };
    });

    return {
        id: normalizedId,
        title: deck.title.trim() || normalizedId,
        description: deck.description.trim() || `Custom Deck ${normalizedId}`,
        visualStyle: deck.visualStyle || DEFAULT_DECK_STYLE,
        ...(deck.coverImage ? { coverImage: deck.coverImage.trim() } : {}),
        categories: normalizedCategories,
        cards: normalizedCards
    };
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
                const normalizedDecks = payload.decks.filter((deck) => deck && typeof deck === "object");
                window.localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(normalizedDecks));
                return normalizedDecks;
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
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

async function writeCustomDeck(deck) {
    const adminToken = getAdminToken();
    const adminUsername = getAdminUsername();
    const response = await fetch(DECK_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({ action: "upsert", deck, adminToken, editedBy: adminUsername })
    });

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || `Deck konnte nicht auf dem Server gespeichert werden. API: ${DECK_API_ENDPOINT}`);
    }
}

async function deleteCustomDeck(deckId) {
    const adminToken = getAdminToken();
    const response = await fetch(DECK_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({ action: "delete", id: deckId, adminToken })
    });

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || `Deck konnte nicht auf dem Server geloescht werden. API: ${DECK_API_ENDPOINT}`);
    }
}

async function clearCustomDecks() {
    const adminToken = getAdminToken();
    const response = await fetch(DECK_API_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({ action: "clear", adminToken })
    });

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || `Custom Decks konnten nicht auf dem Server geloescht werden. API: ${DECK_API_ENDPOINT}`);
    }
}

function writeCustomDecksLocalCache() {
    window.localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(adminState.customDecks));
}

async function importDeckFile(file) {
    const fileText = await file.text();

    let parsed;
    try {
        parsed = JSON.parse(fileText);
    } catch {
        throw new Error("Die Import-Datei ist kein gueltiges JSON.");
    }

    const deckCandidates = Array.isArray(parsed) ? parsed : [parsed];
    if (!deckCandidates.length) {
        throw new Error("Die Import-Datei enthaelt keine Decks.");
    }

    const importedDecks = deckCandidates.map((deck) => {
        const normalizedDeck = normalizeImportedDeck(deck);
        validateDeck(normalizedDeck);
        return normalizedDeck;
    });

    const mergedDecks = [...adminState.customDecks];
    importedDecks.forEach((deck) => {
        const existingIndex = mergedDecks.findIndex((entry) => entry.id === deck.id);
        if (existingIndex >= 0) {
            mergedDecks.splice(existingIndex, 1, deck);
        } else {
            mergedDecks.unshift(deck);
        }
    });

    adminState.customDecks = mergedDecks;
    adminState.selectedDeckId = importedDecks[0].id;
    adminState.currentDraft = structuredClone(importedDecks[0]);
    const persistedDecks = [];
    for (const deck of mergedDecks) {
        await writeCustomDeck(deck);
        persistedDecks.push(deck);
    }

    adminState.customDecks = persistedDecks;
    writeCustomDecksLocalCache();
    return importedDecks.length;
}

function normalizeImportedDeck(deck) {
    if (!deck || typeof deck !== "object") {
        throw new Error("Ein importiertes Deck hat ein ungueltiges Format.");
    }

    return normalizeDeck({
        id: String(deck.id || ""),
        title: String(deck.title || ""),
        description: String(deck.description || ""),
        visualStyle: String(deck.visualStyle || DEFAULT_DECK_STYLE),
        categories: Array.isArray(deck.categories) ? deck.categories.map((category) => ({
            key: String(category?.key || ""),
            label: String(category?.label || ""),
            unit: String(category?.unit || ""),
            higherWins: parseHigherWinsValue(category?.higherWins, category?.key),
            hint: String(category?.hint || "")
        })) : [],
        cards: Array.isArray(deck.cards) ? deck.cards.map((card) => ({
            name: String(card?.name || ""),
            archetype: String(card?.archetype || ""),
            image: String(card?.image || ""),
            stats: card && typeof card.stats === "object" && card.stats !== null ? card.stats : {}
        })) : []
    });
}

function parseHigherWinsValue(value, categoryKey) {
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

    return String(categoryKey || "").trim() === "price" ? false : true;
}

function downloadJsonFile(value, filename) {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(objectUrl);
}

function renderBuiltinDecks() {
    adminElements.builtinDeckList.innerHTML = "";
    window.TOP_TRUMP_BUILTIN_DECKS.forEach((deck) => {
        const item = document.createElement("article");
        item.innerHTML = `
            <strong>${escapeHtml(deck.title)}</strong>
            <div class="builtin-deck-meta">${escapeHtml(deck.description)}</div>
            <div class="builtin-deck-meta">${deck.cards.length} Karten · ${deck.categories.length} Kategorien</div>
            <div class="builtin-deck-actions">
                <button type="button" class="secondary-button" data-action="export-builtin">Standard-Deck exportieren</button>
            </div>
        `;

        const exportButton = item.querySelector('[data-action="export-builtin"]');
        exportButton.addEventListener("click", () => {
            const normalizedDeck = normalizeImportedDeck(deck);
            downloadJsonFile(normalizedDeck, `${normalizedDeck.id || "standard-deck"}.json`);
        });

        adminElements.builtinDeckList.appendChild(item);
    });
}

function createEmptyDeck() {
    const categories = Array.from({ length: DEFAULT_CATEGORY_COUNT }, (_, index) => createEmptyCategory(index + 1));
    return {
        id: "",
        title: "",
        description: "",
        visualStyle: DEFAULT_DECK_STYLE,
        categories,
        cards: Array.from({ length: REQUIRED_CARD_COUNT }, (_, index) => createEmptyCard(index + 1, categories))
    };
}

function createEmptyCategory(index) {
    return {
        key: `stat${index}`,
        label: `Kategorie ${index}`,
        unit: "Punkte",
        higherWins: true,
        hint: DEFAULT_CATEGORY_HINT
    };
}

function createEmptyCard(index, categories) {
    const stats = {};
    categories.forEach((category) => {
        stats[category.key] = "";
    });

    return {
        name: "",
        archetype: `Karte ${index}`,
        image: "",
        stats
    };
}

function ensureCardStatsForCategories(cards, categories) {
    cards.forEach((card) => {
        const nextStats = {};
        categories.forEach((category) => {
            nextStats[category.key] = Object.prototype.hasOwnProperty.call(card.stats, category.key) ? card.stats[category.key] : "";
        });
        card.stats = nextStats;
    });
}

function validateDeck(deck) {
    if (!deck.id || !deck.title || !deck.description) {
        throw new Error("Bitte Deck-ID, Titel und Beschreibung ausfuellen.");
    }
    if (!Array.isArray(deck.categories) || deck.categories.length < 1) {
        throw new Error("Bitte mindestens eine Kategorie anlegen.");
    }
    if (!Array.isArray(deck.cards) || deck.cards.length !== REQUIRED_CARD_COUNT) {
        throw new Error(`Ein Deck braucht genau ${REQUIRED_CARD_COUNT} Karten.`);
    }

    const categoryKeys = new Set();
    deck.categories.forEach((category) => {
        if (!category.key || !category.label) {
            throw new Error("Jede Kategorie braucht Key und Label.");
        }
        if (categoryKeys.has(category.key)) {
            throw new Error(`Der Kategorie-Key \"${category.key}\" ist doppelt.`);
        }
        categoryKeys.add(category.key);
    });

    const cardNames = new Set();

    deck.cards.forEach((card, index) => {
        if (!card.name) {
            throw new Error(`Karte ${index + 1} braucht einen Namen.`);
        }
        const normalizedName = card.name.toLowerCase();
        if (cardNames.has(normalizedName)) {
            throw new Error(`Kartenname doppelt: "${card.name}" (Karte ${index + 1}).`);
        }
        cardNames.add(normalizedName);

        if (!String(card.image || "").trim()) {
            throw new Error(`Karte ${index + 1} hat kein Bild gesetzt.`);
        }

        deck.categories.forEach((category) => {
            if (typeof card.stats[category.key] !== "number" || Number.isNaN(card.stats[category.key])) {
                throw new Error(`Karte ${index + 1} hat keinen gueltigen Zahlenwert fuer ${category.label}.`);
            }
            if (!Number.isFinite(card.stats[category.key])) {
                throw new Error(`Karte ${index + 1} hat einen unendlichen Zahlenwert fuer ${category.label}.`);
            }
        });
    });
}

function slugify(value) {
    return String(value)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
    return escapeHtml(value ?? "");
}

// ---- Session helpers ----

function getAdminToken() {
    try {
        const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
        if (!raw) return "";
        const session = JSON.parse(raw);
        return session ? String(session.sessionToken || "") : "";
    } catch {
        return "";
    }
}

function getAdminUsername() {
    try {
        const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
        if (!raw) return "";
        const session = JSON.parse(raw);
        return session ? String(session.username || "") : "";
    } catch {
        return "";
    }
}

async function validateSessionViaApi(token) {
    const response = await fetch(AUTH_API_ENDPOINT, {
        method: "POST",
        headers: { 
            "Content-Type": "application/json", 
            "Accept": "application/json" 
        },
        credentials: "include",
        body: JSON.stringify({ action: "validate-session", token })
    });
    let payload = null;
    try { 
        payload = await response.json(); 
    } catch {
    }
    if (!response.ok || !payload || payload.ok !== true || !payload.user) {
        throw new Error("Session ungueltig.");
    }
    return {
        username: String(payload.user.username || "").trim(),
        role: payload.user.role === "admin" ? "admin" : "player"
    };
}

// ---- Navigation tabs ----

function showAdminView(view) {
    const views = {
        decks: adminElements.editorPanel,
        users: adminElements.userManagementPanel,
        logs: adminElements.logViewerPanel,
        analytics: adminElements.analyticsPanel
    };
    const btns = {
        decks: adminElements.navDecksBtn,
        users: adminElements.navUsersBtn,
        logs: adminElements.navLogsBtn,
        analytics: adminElements.navAnalyticsBtn
    };

    Object.keys(views).forEach((key) => {
        if (key === view) {
            views[key].classList.remove("is-hidden");
            btns[key].classList.add("active");
        } else {
            views[key].classList.add("is-hidden");
            btns[key].classList.remove("active");
        }
    });

    if (view === "users") {
        loadUsers();
    }
    if (view === "analytics") {
        loadAnalytics();
    }
}

adminElements.navDecksBtn.addEventListener("click", () => showAdminView("decks"));
adminElements.navUsersBtn.addEventListener("click", () => showAdminView("users"));
adminElements.navLogsBtn.addEventListener("click", () => showAdminView("logs"));
adminElements.navAnalyticsBtn.addEventListener("click", () => showAdminView("analytics"));
adminElements.navDashboardBtn.addEventListener("click", () => {
    window.location.href = "index.html";
});

adminElements.navLogoutBtn.addEventListener("click", async () => {
    const token = getAdminToken();
    if (token) {
        try {
            await fetch(AUTH_API_ENDPOINT, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "logout", token })
            });
        } catch {}
    }
    window.localStorage.removeItem(AUTH_SESSION_KEY);
    window.location.reload();
});

// ---- User management ----

async function callUsersAdmin(action, extra) {
    const adminToken = getAdminToken();
    const response = await fetch(USERS_ADMIN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ action, adminToken, ...extra })
    });
    let payload = null;
    try { payload = await response.json(); } catch {}
    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || `Anfrage fehlgeschlagen (${action}).`);
    }
    return payload;
}

async function loadUsers() {
    adminElements.usersMessage.textContent = "Wird geladen...";
    try {
        const data = await callUsersAdmin("list-users", {});
        renderUsersTable(data.users || []);
        await loadUsersTrash();
        adminElements.usersMessage.textContent = "";
    } catch (error) {
        adminElements.usersMessage.textContent = error.message;
    }
}

function renderUsersTable(users) {
    adminElements.usersTableBody.innerHTML = "";
    if (!users.length) {
        const row = document.createElement("tr");
        row.innerHTML = `<td colspan="4" style="color:var(--muted)">Keine Benutzer gefunden.</td>`;
        adminElements.usersTableBody.appendChild(row);
        return;
    }
    const myUsername = getAdminUsername();
    users.forEach((user) => {
        const isSelf = user.username.toLowerCase() === myUsername.toLowerCase();
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${escapeHtml(user.username)}${isSelf ? " <em style='color:var(--muted);font-size:0.8rem'>(du)</em>" : ""}</td>
            <td>${escapeHtml(user.role)}</td>
            <td style="font-size:0.8rem;color:var(--muted)">${escapeHtml(user.createdAt || "")}</td>
            <td>
                ${isSelf ? "" : `
                    <button type="button" class="secondary-button" data-action="toggle-role" data-username="${escapeAttribute(user.username)}" data-role="${escapeAttribute(user.role)}" style="font-size:0.8rem;padding:0.35rem 0.7rem">
                        ${user.role === "admin" ? "→ player" : "→ admin"}
                    </button>
                    <button type="button" class="secondary-button subtle-danger" data-action="delete-user" data-username="${escapeAttribute(user.username)}" style="font-size:0.8rem;padding:0.35rem 0.7rem;margin-left:0.4rem">
                        In Papierkorb
                    </button>
                `}
            </td>
        `;
        adminElements.usersTableBody.appendChild(row);
    });

    adminElements.usersTableBody.querySelectorAll("[data-action='toggle-role']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const targetUsername = btn.dataset.username;
            const newRole = btn.dataset.role === "admin" ? "player" : "admin";
            try {
                await callUsersAdmin("set-role", { username: targetUsername, role: newRole });
                await loadUsers();
            } catch (error) {
                adminElements.usersMessage.textContent = error.message;
            }
        });
    });

    adminElements.usersTableBody.querySelectorAll("[data-action='delete-user']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const targetUsername = btn.dataset.username;
            if (!window.confirm(`Benutzer "${targetUsername}" wirklich loeschen?`)) return;
            try {
                await callUsersAdmin("delete-user", { username: targetUsername });
                await loadUsers();
            } catch (error) {
                adminElements.usersMessage.textContent = error.message;
            }
        });
    });
}

adminElements.refreshUsersBtn = document.getElementById("refresh-users-btn");
if (adminElements.refreshUsersBtn) {
    adminElements.refreshUsersBtn.addEventListener("click", () => loadUsers());
}

adminElements.createUserForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = String(adminElements.newUserUsername.value || "").trim();
    const password = String(adminElements.newUserPassword.value || "");
    const role = adminElements.newUserRole.value;
    adminElements.usersMessage.textContent = "";

    try {
        await callUsersAdmin("create-user", { username, password, role });
        adminElements.newUserUsername.value = "";
        adminElements.newUserPassword.value = "";
        adminElements.usersMessage.textContent = `Benutzer "${username}" wurde erstellt.`;
        await loadUsers();
    } catch (error) {
        adminElements.usersMessage.textContent = error.message;
    }
});

// ---- Change password ----

adminElements.changePasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const currentPw = String(adminElements.changePwCurrent.value || "");
    const newPw     = String(adminElements.changePwNew.value || "");
    const repeatPw  = String(adminElements.changePwRepeat.value || "");
    adminElements.changePwMessage.textContent = "";

    if (newPw.length < 4) {
        adminElements.changePwMessage.textContent = "Neues Passwort muss mindestens 4 Zeichen haben.";
        return;
    }
    if (newPw !== repeatPw) {
        adminElements.changePwMessage.textContent = "Die neuen Passwoerter stimmen nicht ueberein.";
        return;
    }

    const myUsername = getAdminUsername();
    try {
        const response = await fetch(AUTH_API_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({ action: "change-password", username: myUsername, password: currentPw, newPassword: newPw })
        });
        let payload = null;
        try { payload = await response.json(); } catch {}
        if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(payload?.error || "Passwortaenderung fehlgeschlagen.");
        }
        adminElements.changePwCurrent.value = "";
        adminElements.changePwNew.value = "";
        adminElements.changePwRepeat.value = "";
        adminElements.changePwMessage.textContent = "Passwort erfolgreich geaendert.";
    } catch (error) {
        adminElements.changePwMessage.textContent = error.message;
    }
});

// ---- Game log viewer ----

adminElements.logQueryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const logUsername = String(adminElements.logUsernameInput.value || "").trim();
    adminElements.logsMessage.textContent = "";

    if (!logUsername) {
        adminElements.logsMessage.textContent = "Bitte einen Benutzernamen eingeben.";
        return;
    }

    adminElements.logsMessage.textContent = "Wird geladen...";
    try {
        const adminToken = getAdminToken();
        const url = `${GAME_DATA_ADMIN_ENDPOINT}?type=logs&user=${encodeURIComponent(logUsername)}&limit=100&adminToken=${encodeURIComponent(adminToken)}`;
        const response = await fetch(url, { headers: { "Accept": "application/json" } });
        let payload = null;
        try { payload = await response.json(); } catch {}
        if (!response.ok || !payload) {
            throw new Error(payload?.error || "Logs konnten nicht geladen werden.");
        }
        renderLogsTable(payload.logs || []);
        adminElements.logsMessage.textContent = payload.logs && payload.logs.length
            ? `${payload.logs.length} Log-Eintrag/Eintraege gefunden.`
            : "Keine Logs fuer diesen Benutzer.";
    } catch (error) {
        adminElements.logsMessage.textContent = error.message;
        renderLogsTable([]);
    }
});

function renderLogsTable(logs) {
    adminElements.logsTableBody.innerHTML = "";
    if (!logs.length) {
        return;
    }
    logs.forEach((entry) => {
        const row = document.createElement("tr");
        const details = entry.payload ? JSON.stringify(entry.payload) : "";
        row.innerHTML = `
            <td style="font-size:0.8rem;white-space:nowrap">${escapeHtml(entry.createdAt || "")}</td>
            <td>${escapeHtml(entry.eventType || "")}</td>
            <td style="font-size:0.78rem;color:var(--muted);max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escapeAttribute(details)}">${escapeHtml(details)}</td>
        `;
        adminElements.logsTableBody.appendChild(row);
    });
}

async function uploadCardImage(cardIndex, file) {
    if (!Number.isFinite(cardIndex) || cardIndex < 0) {
        return;
    }

    syncDraftFromForm();
    const deckId = String(adminState.currentDraft?.id || "").trim() || "custom-deck";
    const adminToken = getAdminToken();
    const formData = new FormData();
    formData.append("adminToken", adminToken);
    formData.append("deckId", deckId);
    formData.append("image", file);

    adminElements.saveMessage.textContent = "Bild wird hochgeladen...";
    try {
        const response = await fetch(UPLOAD_API_ENDPOINT, { method: "POST", body: formData });
        let payload = null;
        try { payload = await response.json(); } catch {}
        if (!response.ok || !payload || payload.ok !== true || !payload.path) {
            throw new Error(payload?.error || "Bild-Upload fehlgeschlagen.");
        }
        adminState.currentDraft.cards[cardIndex].image = payload.path;
        adminElements.saveMessage.textContent = `Bild fuer Karte ${cardIndex + 1} gesetzt.`;
        renderEditor();
    } catch (error) {
        adminElements.saveMessage.textContent = error.message;
    }
}

function applyCardFilter() {
    const query = String(adminState.cardFilter || "").trim().toLowerCase();
    Array.from(adminElements.cardsTableBody.querySelectorAll("tr")).forEach((row) => {
        if (!query) {
            row.style.display = "";
            return;
        }
        const name = String(row.dataset.cardName || "").toLowerCase();
        row.style.display = name.includes(query) ? "" : "none";
    });
}

async function callDeckAdmin(action, extra = {}) {
    const adminToken = getAdminToken();
    const response = await fetch(DECK_API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ action, adminToken, ...extra })
    });
    let payload = null;
    try { payload = await response.json(); } catch {}
    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || `Deck-Aktion fehlgeschlagen (${action}).`);
    }
    return payload;
}

async function loadDeckVersions() {
    const deckId = String(adminState.selectedDeckId || adminState.currentDraft?.id || "").trim();
    if (!deckId) {
        adminElements.versionMessage.textContent = "Bitte zuerst ein Deck auswaehlen.";
        return;
    }
    adminElements.versionMessage.textContent = "Versionen werden geladen...";
    try {
        const data = await callDeckAdmin("list-versions", { id: deckId, limit: 20 });
        renderDeckVersions(data.versions || []);
        adminElements.versionMessage.textContent = "";
    } catch (error) {
        adminElements.versionMessage.textContent = error.message;
    }
}

function renderDeckVersions(versions) {
    adminElements.deckVersionsList.innerHTML = "";
    if (!versions.length) {
        const empty = document.createElement("p");
        empty.className = "custom-deck-meta";
        empty.textContent = "Keine Versionen vorhanden.";
        adminElements.deckVersionsList.appendChild(empty);
        return;
    }

    versions.forEach((entry) => {
        const item = document.createElement("article");
        item.className = "builtin-deck-list";
        item.innerHTML = `
            <div class="custom-deck-item">
                <strong>#${entry.versionId}</strong>
                <div class="custom-deck-meta">${escapeHtml(entry.createdAt || "")}</div>
                <div class="custom-deck-meta">${escapeHtml(entry.editedBy || "")}${entry.note ? ` · ${escapeHtml(entry.note)}` : ""}</div>
                <div class="inline-actions">
                    <button type="button" class="secondary-button small" data-action="restore-version" data-version-id="${entry.versionId}">Wiederherstellen</button>
                </div>
            </div>
        `;
        adminElements.deckVersionsList.appendChild(item);
    });

    adminElements.deckVersionsList.querySelectorAll("[data-action='restore-version']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const versionId = Number(btn.dataset.versionId || 0);
            if (!versionId) return;
            try {
                await callDeckAdmin("restore-version", { versionId });
                await loadCustomDecks();
                ensureSelectedDeck();
                renderEditor();
                adminElements.versionMessage.textContent = `Version #${versionId} wurde wiederhergestellt.`;
            } catch (error) {
                adminElements.versionMessage.textContent = error.message;
            }
        });
    });
}

async function loadDeckTrash() {
    adminElements.versionMessage.textContent = "Deck-Papierkorb wird geladen...";
    try {
        const data = await callDeckAdmin("list-trash");
        renderDeckTrash(data.decks || []);
        adminElements.versionMessage.textContent = "";
    } catch (error) {
        adminElements.versionMessage.textContent = error.message;
    }
}

function renderDeckTrash(decks) {
    adminElements.deckTrashList.innerHTML = "";
    if (!decks.length) {
        const empty = document.createElement("p");
        empty.className = "custom-deck-meta";
        empty.textContent = "Deck-Papierkorb ist leer.";
        adminElements.deckTrashList.appendChild(empty);
        return;
    }

    decks.forEach((deck) => {
        const item = document.createElement("article");
        item.className = "custom-deck-item";
        item.innerHTML = `
            <strong>${escapeHtml(deck.title || deck.id)}</strong>
            <div class="custom-deck-meta">${escapeHtml(deck.description || "")}</div>
            <div class="custom-deck-meta">Geloescht: ${escapeHtml(deck.deletedAt || "")}</div>
            <div class="inline-actions">
                <button type="button" class="secondary-button small" data-action="restore-deck" data-deck-id="${escapeAttribute(deck.id)}">Restore</button>
                <button type="button" class="secondary-button subtle-danger small" data-action="purge-deck" data-deck-id="${escapeAttribute(deck.id)}">Endgueltig loeschen</button>
            </div>
        `;
        adminElements.deckTrashList.appendChild(item);
    });

    adminElements.deckTrashList.querySelectorAll("[data-action='restore-deck']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const deckId = String(btn.dataset.deckId || "");
            try {
                await callDeckAdmin("restore", { id: deckId });
                await loadCustomDecks();
                ensureSelectedDeck();
                renderEditor();
                await loadDeckTrash();
            } catch (error) {
                adminElements.versionMessage.textContent = error.message;
            }
        });
    });

    adminElements.deckTrashList.querySelectorAll("[data-action='purge-deck']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const deckId = String(btn.dataset.deckId || "");
            if (!window.confirm(`Deck "${deckId}" wirklich endgueltig loeschen?`)) return;
            try {
                await callDeckAdmin("purge", { id: deckId });
                await loadDeckTrash();
            } catch (error) {
                adminElements.versionMessage.textContent = error.message;
            }
        });
    });
}

async function loadUsersTrash() {
    try {
        const data = await callUsersAdmin("list-deleted-users", {});
        renderUsersTrashTable(data.users || []);
    } catch (error) {
        adminElements.usersMessage.textContent = error.message;
    }
}

function renderUsersTrashTable(users) {
    adminElements.usersTrashTableBody.innerHTML = "";
    if (!users.length) {
        return;
    }

    users.forEach((user) => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${escapeHtml(user.username)}</td>
            <td>${escapeHtml(user.role)}</td>
            <td style="font-size:0.8rem;color:var(--muted)">${escapeHtml(user.deletedAt || "")}</td>
            <td>
                <button type="button" class="secondary-button small" data-action="restore-user" data-username="${escapeAttribute(user.username)}">Restore</button>
                <button type="button" class="secondary-button subtle-danger small" data-action="purge-user" data-username="${escapeAttribute(user.username)}">Endgueltig loeschen</button>
            </td>
        `;
        adminElements.usersTrashTableBody.appendChild(row);
    });

    adminElements.usersTrashTableBody.querySelectorAll("[data-action='restore-user']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            try {
                await callUsersAdmin("restore-user", { username: btn.dataset.username });
                await loadUsers();
                await loadUsersTrash();
            } catch (error) {
                adminElements.usersMessage.textContent = error.message;
            }
        });
    });

    adminElements.usersTrashTableBody.querySelectorAll("[data-action='purge-user']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            try {
                await callUsersAdmin("purge-user", { username: btn.dataset.username });
                await loadUsersTrash();
            } catch (error) {
                adminElements.usersMessage.textContent = error.message;
            }
        });
    });
}

if (adminElements.loadUsersTrashBtn) {
    adminElements.loadUsersTrashBtn.addEventListener("click", () => loadUsersTrash());
}

async function callBackupAdmin(action, extra = {}) {
    const adminToken = getAdminToken();
    const response = await fetch(BACKUP_API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ action, adminToken, ...extra })
    });
    let payload = null;
    try { payload = await response.json(); } catch {}
    if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload?.error || `Backup-Aktion fehlgeschlagen (${action}).`);
    }
    return payload;
}

if (adminElements.backupExportBtn) {
    adminElements.backupExportBtn.addEventListener("click", async () => {
        try {
            const data = await callBackupAdmin("export");
            downloadJsonFile(data.backup, `topq-backup-${new Date().toISOString().slice(0, 10)}.json`);
            adminElements.usersMessage.textContent = "Backup exportiert.";
        } catch (error) {
            adminElements.usersMessage.textContent = error.message;
        }
    });
}

if (adminElements.backupImportBtn) {
    adminElements.backupImportBtn.addEventListener("click", () => {
        adminElements.backupImportFile?.click();
    });
}

if (adminElements.backupImportFile) {
    adminElements.backupImportFile.addEventListener("change", async (event) => {
        const file = (event.target.files || [])[0];
        if (!file) {
            return;
        }
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            await callBackupAdmin("import", { backup: parsed });
            adminElements.usersMessage.textContent = "Backup importiert.";
            await loadCustomDecks();
            ensureSelectedDeck();
            renderEditor();
            await loadUsers();
        } catch (error) {
            adminElements.usersMessage.textContent = error.message;
        } finally {
            adminElements.backupImportFile.value = "";
        }
    });
}

async function loadAnalytics() {
    adminElements.analyticsMessage.textContent = "Analytics werden geladen...";
    adminElements.analyticsMetrics.innerHTML = "";
    if (adminElements.analyticsDeckInsightsBody) {
        adminElements.analyticsDeckInsightsBody.innerHTML = "";
    }
    const adminToken = getAdminToken();
    try {
        const response = await fetch(ANALYTICS_API_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({ adminToken })
        });
        let payload = null;
        try { payload = await response.json(); } catch {}
        if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(payload?.error || "Analytics konnten nicht geladen werden.");
        }
        renderAnalytics(payload.metrics || {});
        await loadDeckInsights(adminToken);
        adminElements.analyticsMessage.textContent = "";
    } catch (error) {
        adminElements.analyticsMessage.textContent = error.message;
    }
}

async function loadDeckInsights(adminToken) {
    if (!adminElements.analyticsDeckInsightsBody) {
        return;
    }

    const response = await fetch(`${GAME_DATA_ADMIN_ENDPOINT}?type=deck-insights&adminToken=${encodeURIComponent(adminToken)}&limit=30`, {
        method: "GET",
        headers: { "Accept": "application/json" }
    });

    let payload = null;
    try { payload = await response.json(); } catch {}
    if (!response.ok || !payload || !Array.isArray(payload.rows)) {
        throw new Error(payload?.error || "Deck-Insights konnten nicht geladen werden.");
    }

    adminElements.analyticsDeckInsightsBody.innerHTML = "";
    payload.rows.forEach((row) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(String(row.deckId || "-"))}</td>
            <td>${escapeHtml(String(row.started || 0))}</td>
            <td>${escapeHtml(String(row.completed || 0))}</td>
            <td>${escapeHtml(String(row.abandoned || 0))}</td>
            <td>${escapeHtml(String(row.completionRate || 0))}</td>
            <td>${escapeHtml(String(row.approval || 0))}</td>
        `;
        adminElements.analyticsDeckInsightsBody.appendChild(tr);
    });
}

function renderAnalytics(metrics) {
    const cards = [
        { label: "Aktive Benutzer", value: metrics.users ?? 0 },
        { label: "Aktive Decks", value: metrics.decks ?? 0 },
        { label: "Save-Eintraege", value: metrics.saveEntries ?? 0 },
        { label: "Log-Eintraege", value: metrics.logEntries ?? 0 }
    ];

    cards.forEach((card) => {
        const item = document.createElement("article");
        item.innerHTML = `
            <strong>${escapeHtml(card.label)}</strong>
            <div class="builtin-deck-meta" style="font-size:1.2rem;color:var(--text)">${escapeHtml(String(card.value))}</div>
        `;
        adminElements.analyticsMetrics.appendChild(item);
    });

    const topDecks = Array.isArray(metrics.topDecks) ? metrics.topDecks : [];
    if (topDecks.length) {
        const heading = document.createElement("p");
        heading.className = "custom-deck-meta";
        heading.textContent = "Top-Decks (game-finished):";
        adminElements.analyticsMetrics.appendChild(heading);
        topDecks.forEach((row) => {
            const item = document.createElement("article");
            item.innerHTML = `<strong>${escapeHtml(row.deckId || "(leer)")}</strong><div class="builtin-deck-meta">${escapeHtml(String(row.count || 0))} Spiele</div>`;
            adminElements.analyticsMetrics.appendChild(item);
        });
    }
}

