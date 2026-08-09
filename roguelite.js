// ── TOPQ Roguelite-Modus ──────────────────────────────────────────────────────
// Isolierte Datei: Zum Entfernen des Modus einfach diesen Script-Tag aus
// index.html auskommentieren und window.TOPQ_ROGUELITE_ENABLED = false setzen.

if (!window.TOPQ_ROGUELITE_ENABLED) {
    // Modus deaktiviert – nichts tun
} else {

const ROGUELITE_SAVE_KEY = "topq-roguelite-run";
const ROGUELITE_SHOP_ROUND_INTERVAL_KEY = "topq-roguelite-shop-round-interval";
const ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT = 3;
const ROGUELITE_SHOP_ROUND_INTERVAL_MIN = 1;
const ROGUELITE_SHOP_ROUND_INTERVAL_MAX = 12;

// Upgrade-Typen (pro Karte max. 1 aktiv)
const UPGRADE_TYPES = [
    {
        id: "boost",
        label: "Boost",
        description: "Erhöht den besten Kategoriewert dieser Karte um 15%.",
        icon: "⬆️"
    },
    {
        id: "shield",
        label: "Schild",
        description: "Beim ersten Verlust dieser Karte wird das Upgrade nicht an den Gegner übertragen.",
        icon: "🛡️"
    },
    {
        id: "magnet",
        label: "Magnet",
        description: "Gewinnt man mit dieser Karte, zieht man zusätzlich eine zufällige Gegnerkarte.",
        icon: "🧲"
    }
];

// Joker-Typen
const JOKER_TYPES = [
    {
        id: "underdog",
        label: "Underdog",
        description: "Liegt man mehr als 8 Karten zurück, darf man die Kategoriewerte sehen bevor man wählt.",
        icon: "🐕"
    },
    {
        id: "greed",
        label: "Gier",
        description: "Gewinnt man 3 Runden in Folge, bekommt man beim nächsten Sieg 2 zusätzliche Karten aus dem Gegnerstapel.",
        icon: "💰"
    },
    {
        id: "saboteur",
        label: "Saboteur",
        description: "Einmal pro Match: Sperrt die beste Kategorie der aktuellen Gegnerkarte für eine Runde.",
        icon: "🔧"
    },
    {
        id: "lucky",
        label: "Glückspilz",
        description: "10% Chance pro Runde, dass ein Gleichstand zu deinen Gunsten entschieden wird.",
        icon: "🍀"
    },
    {
        id: "trainer",
        label: "Trainer",
        description: "Nach jedem gewonnenen Checkpoint erhältst du ein kostenloses zufälliges Upgrade.",
        icon: "🏆"
    }
];

// Checkpoints: [Runde, mind. eigene Karten]
const CHECKPOINTS = {
    easy:   [{ round: 8, minCards: 14 }, { round: 16, minCards: 16 }, { round: 24, minCards: 18 }],
    normal: [{ round: 8, minCards: 16 }, { round: 16, minCards: 18 }, { round: 24, minCards: 20 }],
    hard:   [{ round: 8, minCards: 17 }, { round: 16, minCards: 20 }, { round: 24, minCards: 23 }]
};

// Shop-Preise in gewonnenen Duellen
const SHOP_PRICES = {
    upgrade: 3,
    joker: 5,
    repair: 2   // Schild-Reparatur (Upgrade auf verlorener Karte zurückholen)
};

// ── Roguelite State ───────────────────────────────────────────────────────────
const rogueliteState = {
    active: false,
    difficulty: "normal",   // "easy" | "normal" | "hard"
    coins: 0,               // gewonnene Duelle im aktuellen Abschnitt
    totalCoins: 0,          // Gesamtwährung (über alle Abschnitte)
    jokers: [],             // bis zu 3 aktive Joker-IDs
    cardUpgrades: {},       // { cardName: { type: upgradeId, shieldUsed: false } }
    consecutiveWins: 0,     // für Gier-Joker
    saboteurUsed: false,    // einmal pro Match
    checkpointsPassed: 0,   // 0-3
    shopRoundInterval: ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT,
    nextShopRound: ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT,
    cardPickerSort: "name",
    shopOpen: false,
    shopOffers: []
};

// ── Einstiegspunkt: wird von script.js nach Deck-Wahl aufgerufen ──────────────
window.rogueliteShowModeChoice = function(deckId) {
    const overlay = document.getElementById("rl-mode-choice-overlay");
    if (!overlay) return;
    overlay.dataset.deckId = deckId;
    overlay.classList.remove("is-hidden");
};

window.rogueliteHideModeChoice = function() {
    const overlay = document.getElementById("rl-mode-choice-overlay");
    if (overlay) overlay.classList.add("is-hidden");
};

// ── UI-Events ────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
    setupModeChoiceEvents();
    setupShopEvents();
    setupCheckpointEvents();
});

// Fallback falls DOMContentLoaded schon gefeuert hat
if (document.readyState !== "loading") {
    setupModeChoiceEvents();
    setupShopEvents();
    setupCheckpointEvents();
}

function setupModeChoiceEvents() {
    const btnNormal = document.getElementById("rl-choose-normal");
    const btnRogue  = document.getElementById("rl-choose-roguelite");
    if (btnNormal) {
        btnNormal.addEventListener("click", () => {
            const deckId = document.getElementById("rl-mode-choice-overlay")?.dataset.deckId;
            window.rogueliteHideModeChoice();
            if (deckId && window.rogueliteStartNormal) {
                window.rogueliteStartNormal(deckId);
            }
        });
    }
    if (btnRogue) {
        btnRogue.addEventListener("click", () => {
            const overlay = document.getElementById("rl-mode-choice-overlay");
            const deckId = overlay?.dataset.deckId;
            window.rogueliteHideModeChoice();
            if (deckId) {
                showDifficultyChoice(deckId);
            }
        });
    }

    // Schwierigkeitsgrad-Buttons
    ["easy", "normal", "hard"].forEach((diff) => {
        const btn = document.getElementById(`rl-diff-${diff}`);
        if (btn) {
            btn.addEventListener("click", () => {
                const deckId = document.getElementById("rl-difficulty-overlay")?.dataset.deckId;
                hideDifficultyChoice();
                if (deckId) startRogueliteRun(deckId, diff);
            });
        }
    });

    const btnDiffBack = document.getElementById("rl-diff-back");
    if (btnDiffBack) {
        btnDiffBack.addEventListener("click", () => {
            const deckId = document.getElementById("rl-difficulty-overlay")?.dataset.deckId;
            hideDifficultyChoice();
            if (deckId) window.rogueliteShowModeChoice(deckId);
        });
    }
}

function setupShopEvents() {
    const btnClose = document.getElementById("rl-shop-close");
    if (btnClose) {
        btnClose.addEventListener("click", closeShop);
    }
    const btnSave = document.getElementById("rl-shop-save");
    if (btnSave) {
        btnSave.addEventListener("click", saveRogueliteRun);
    }

    const cardPickerSortSelect = document.getElementById("rl-card-picker-sort");
    if (cardPickerSortSelect) {
        cardPickerSortSelect.addEventListener("change", () => {
            rogueliteState.cardPickerSort = String(cardPickerSortSelect.value || "name");
            renderCardPickerForActiveOffer();
        });
    }
}

function setupCheckpointEvents() {
    const btnContinue = document.getElementById("rl-checkpoint-continue");
    if (btnContinue) {
        btnContinue.addEventListener("click", () => {
            document.getElementById("rl-checkpoint-overlay")?.classList.add("is-hidden");
            openShop();
        });
    }
    const btnFailed = document.getElementById("rl-checkpoint-failed-ok");
    if (btnFailed) {
        btnFailed.addEventListener("click", () => {
            document.getElementById("rl-checkpoint-failed-overlay")?.classList.add("is-hidden");
            rogueliteState.active = false;
            clearRogueliteRun();
            if (window.rogueliteOnRunEnd) window.rogueliteOnRunEnd();
        });
    }
    const btnWon = document.getElementById("rl-run-won-ok");
    if (btnWon) {
        btnWon.addEventListener("click", () => {
            document.getElementById("rl-run-won-overlay")?.classList.add("is-hidden");
            rogueliteState.active = false;
            clearRogueliteRun();
            if (window.rogueliteOnRunEnd) window.rogueliteOnRunEnd();
        });
    }
}

// ── Schwierigkeitsgrad-Auswahl ────────────────────────────────────────────────
function showDifficultyChoice(deckId) {
    const overlay = document.getElementById("rl-difficulty-overlay");
    if (!overlay) return;
    overlay.dataset.deckId = deckId;
    overlay.classList.remove("is-hidden");
}

function hideDifficultyChoice() {
    document.getElementById("rl-difficulty-overlay")?.classList.add("is-hidden");
}

// ── Run starten ───────────────────────────────────────────────────────────────
function startRogueliteRun(deckId, difficulty) {
    const interval = getShopRoundInterval();
    rogueliteState.active = true;
    rogueliteState.difficulty = difficulty;
    rogueliteState.coins = 0;
    rogueliteState.totalCoins = 0;
    rogueliteState.jokers = [];
    rogueliteState.cardUpgrades = {};
    rogueliteState.consecutiveWins = 0;
    rogueliteState.saboteurUsed = false;
    rogueliteState.checkpointsPassed = 0;
    rogueliteState.shopRoundInterval = interval;
    rogueliteState.nextShopRound = interval;
    rogueliteState.shopOpen = false;
    rogueliteState.shopOffers = [];

    updateRogueliteHUD();
    if (window.rogueliteStartNormal) {
        window.rogueliteStartNormal(deckId);
    }
}

// ── Nach jeder Runde aufrufen ─────────────────────────────────────────────────
window.rogueliteOnRoundResult = function(winner, playerCardName, cpuCardName, playerDeckSize, cpuDeckSize) {
    if (!rogueliteState.active) return;

    if (winner === "player") {
        rogueliteState.coins += 1;
        rogueliteState.totalCoins += 1;
        rogueliteState.consecutiveWins += 1;

        // Magnet-Joker: extra Karte bei Magnet-Upgrade
        const upgrade = rogueliteState.cardUpgrades[playerCardName];
        if (upgrade && upgrade.type === "magnet" && window.rogueliteStealExtraCard) {
            window.rogueliteStealExtraCard();
        }

        // Gier-Joker: nach 3 Siegen in Folge → nächster Sieg gibt 2 extra
        if (rogueliteState.jokers.includes("greed") && rogueliteState.consecutiveWins >= 3) {
            if (window.rogueliteStealExtraCard) {
                window.rogueliteStealExtraCard();
                window.rogueliteStealExtraCard();
            }
            rogueliteState.consecutiveWins = 0;
        }
    } else if (winner === "cpu") {
        rogueliteState.consecutiveWins = 0;

        // Schild: Upgrade-Übertrag verhindern wenn Schild noch aktiv
        if (playerCardName) {
            const upgrade = rogueliteState.cardUpgrades[playerCardName];
            if (upgrade && upgrade.type === "shield" && !upgrade.shieldUsed) {
                upgrade.shieldUsed = true;
                // Upgrade bleibt beim Spieler – Karte wandert ohne Upgrade zum Gegner
                rogueliteState.cardUpgrades[playerCardName] = null;
            }
        }
    }

    updateRogueliteHUD();

    if (playerDeckSize > 0 && cpuDeckSize > 0) {
        checkShopTrigger();
    }
};

function checkShopTrigger() {
    if (!window.rogueliteGetCurrentRound) return;
    const currentRound = window.rogueliteGetCurrentRound();
    const configuredInterval = getShopRoundInterval();

    if (configuredInterval !== rogueliteState.shopRoundInterval) {
        rogueliteState.shopRoundInterval = configuredInterval;
        rogueliteState.nextShopRound = Math.ceil((currentRound + 1) / configuredInterval) * configuredInterval;
    }

    if (rogueliteState.shopOpen) {
        return;
    }

    if (currentRound >= rogueliteState.nextShopRound) {
        openShop();
        rogueliteState.nextShopRound += rogueliteState.shopRoundInterval;
    }
}

// ── Checkpoint prüfen ─────────────────────────────────────────────────────────
function checkCheckpoint(playerDeckSize) {
    const checkpoints = CHECKPOINTS[rogueliteState.difficulty];
    if (!checkpoints) return;

    const nextIndex = rogueliteState.checkpointsPassed;
    if (nextIndex >= checkpoints.length) return;

    const cp = checkpoints[nextIndex];
    if (!window.rogueliteGetCurrentRound) return;
    const currentRound = window.rogueliteGetCurrentRound();
    if (currentRound < cp.round) return;

    rogueliteState.checkpointsPassed += 1;

    if (playerDeckSize >= cp.minCards) {
        // Checkpoint bestanden
        showCheckpointSuccess(cp, playerDeckSize);

        // Trainer-Joker: kostenloses Upgrade nach jedem Checkpoint
        if (rogueliteState.jokers.includes("trainer")) {
            grantFreeUpgrade();
        }
    } else {
        // Checkpoint nicht bestanden → Run verloren
        showCheckpointFailed(cp, playerDeckSize);
    }
}

function showCheckpointSuccess(cp, playerDeckSize) {
    const overlay = document.getElementById("rl-checkpoint-overlay");
    if (!overlay) return;
    const text = overlay.querySelector("#rl-checkpoint-text");
    if (text) {
        text.textContent = `Checkpoint ${rogueliteState.checkpointsPassed} bestanden! Du hast ${playerDeckSize} Karten (Ziel: ${cp.minCards}). Deine Belohnung: Shop-Phase!`;
    }
    overlay.classList.remove("is-hidden");
}

function showCheckpointFailed(cp, playerDeckSize) {
    const overlay = document.getElementById("rl-checkpoint-failed-overlay");
    if (!overlay) return;
    const text = overlay.querySelector("#rl-checkpoint-failed-text");
    if (text) {
        text.textContent = `Run beendet! Checkpoint ${rogueliteState.checkpointsPassed} nicht erreicht: Du hast nur ${playerDeckSize} Karten (Ziel: ${cp.minCards}).`;
    }
    overlay.classList.remove("is-hidden");
}

// ── Lauf-Ende (alle 32 Karten) ────────────────────────────────────────────────
window.rogueliteOnRunFinished = function(playerWon) {
    if (!rogueliteState.active) return;
    rogueliteState.active = false;
    clearRogueliteRun();

    if (playerWon) {
        document.getElementById("rl-run-won-overlay")?.classList.remove("is-hidden");
    }
    // Verloren: normales Spielende reicht
};

// ── CPU-KI: Kategorie-Gewichtung nach Schwierigkeit ──────────────────────────
window.rogueliteGetCpuCategoryBonus = function(cardName, categoryKey) {
    if (!rogueliteState.active) return 0;

    const diff = rogueliteState.difficulty;

    // Normal: CPU bevorzugt eigene geupgradete Karten
    if (diff === "normal" || diff === "hard") {
        const upgrade = rogueliteState.cardUpgrades[cardName];
        if (upgrade && upgrade.type === "boost") {
            return 0.25; // Bonus auf Score-Gewichtung
        }
    }

    return 0;
};

window.rogueliteIsCategoryBlockedForCpu = function(categoryKey) {
    // Hard: CPU kennt Spieler-Upgrades → meidet Boost-Kategorien des Spielers
    // (wird in chooseCpuCategory eingebaut, hier als Hook)
    return false;
};

// ── Underdog-Joker: Kategorien vor Wahl sichtbar? ────────────────────────────
window.rogueliteCanSeeOpponentStats = function(playerDeckSize, cpuDeckSize) {
    if (!rogueliteState.active) return false;
    if (!rogueliteState.jokers.includes("underdog")) return false;
    return (cpuDeckSize - playerDeckSize) >= 8;
};

// ── Saboteur-Joker ────────────────────────────────────────────────────────────
window.rogueliteCanUseSaboteur = function() {
    return rogueliteState.active && rogueliteState.jokers.includes("saboteur") && !rogueliteState.saboteurUsed;
};

window.rogueliteUseSaboteur = function() {
    if (!window.rogueliteCanUseSaboteur()) return;
    rogueliteState.saboteurUsed = true;
    updateRogueliteHUD();
};

window.rogueliteResetSaboteurPerMatch = function() {
    rogueliteState.saboteurUsed = false;
};

// ── Glückspilz-Joker ─────────────────────────────────────────────────────────
window.rogueliteLuckyDrawOverride = function() {
    if (!rogueliteState.active) return false;
    if (!rogueliteState.jokers.includes("lucky")) return false;
    return Math.random() < 0.10;
};

// ── Boost-Upgrade: Stat-Bonus berechnen ──────────────────────────────────────
window.rogueliteGetBoostMultiplier = function(cardName) {
    if (!rogueliteState.active) return 1;
    const upgrade = rogueliteState.cardUpgrades[cardName];
    if (upgrade && upgrade.type === "boost") return 1.15;
    return 1;
};

// ── Shop ──────────────────────────────────────────────────────────────────────
function openShop() {
    rogueliteState.shopOpen = true;
    rogueliteState.shopOffers = generateShopOffers();
    renderShop();
    document.getElementById("rl-shop-overlay")?.classList.remove("is-hidden");
}

function closeShop() {
    rogueliteState.shopOpen = false;
    document.getElementById("rl-shop-overlay")?.classList.add("is-hidden");
    updateRogueliteHUD();
}

function generateShopOffers() {
    const offers = [];

    // 2 zufällige Card-Upgrade-Angebote
    const upgradeTypes = shuffle([...UPGRADE_TYPES]);
    upgradeTypes.slice(0, 2).forEach((u) => {
        offers.push({ type: "upgrade", upgradeId: u.id, label: u.label, description: u.description, icon: u.icon, price: SHOP_PRICES.upgrade });
    });

    // 2 Joker-Angebote (nur wenn Slot frei oder tauschbar)
    const availableJokers = JOKER_TYPES.filter((j) => !rogueliteState.jokers.includes(j.id));
    const jokerOffers = shuffle([...availableJokers]);
    jokerOffers.slice(0, 2).forEach((j) => {
        offers.push({ type: "joker", jokerId: j.id, label: j.label, description: j.description, icon: j.icon, price: SHOP_PRICES.joker });
    });

    // Schild-Reparatur wenn nötig
    const hasShieldRepair = Object.values(rogueliteState.cardUpgrades).some(
        (u) => u && u.type === "shield" && u.shieldUsed
    );
    if (hasShieldRepair) {
        offers.push({ type: "repair", label: "Schild reparieren", description: "Stellt den Schild einer beliebigen Karte wieder her.", icon: "🔧", price: SHOP_PRICES.repair });
    }

    return offers;
}

function renderShop() {
    const container = document.getElementById("rl-shop-offers");
    const coinsEl = document.getElementById("rl-shop-coins");
    if (!container) return;

    if (coinsEl) coinsEl.textContent = `Verfügbare Duelle-Münzen: ${rogueliteState.coins}`;

    container.innerHTML = "";
    rogueliteState.shopOffers.forEach((offer, index) => {
        const card = document.createElement("div");
        card.className = "rl-shop-offer";
        const canAfford = rogueliteState.coins >= offer.price;
        card.innerHTML = `
            <div class="rl-shop-offer-icon">${offer.icon}</div>
            <div class="rl-shop-offer-body">
                <strong>${escapeHtmlRl(offer.label)}</strong>
                <p>${escapeHtmlRl(offer.description)}</p>
                <span class="rl-shop-price">${offer.price} Münzen</span>
            </div>
            <button type="button" class="secondary-button rl-buy-btn" data-offer-index="${index}" ${canAfford ? "" : "disabled"}>Kaufen</button>
        `;
        container.appendChild(card);
    });

    container.querySelectorAll(".rl-buy-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const idx = Number(btn.dataset.offerIndex);
            buyOffer(idx);
        });
    });

    // Joker-Slots rendern
    renderJokerSlots();
    renderCardUpgradeList();
}

function buyOffer(index) {
    const offer = rogueliteState.shopOffers[index];
    if (!offer || rogueliteState.coins < offer.price) return;

    if (offer.type === "upgrade") {
        showCardPickerForUpgrade(offer.upgradeId, index);
        return;
    }

    if (offer.type === "joker") {
        if (rogueliteState.jokers.length < 3) {
            rogueliteState.jokers.push(offer.jokerId);
            rogueliteState.coins -= offer.price;
            rogueliteState.shopOffers.splice(index, 1);
        } else {
            showJokerSwapPicker(offer.jokerId, offer.price, index);
            return;
        }
    }

    if (offer.type === "repair") {
        repairShields();
        rogueliteState.coins -= offer.price;
        rogueliteState.shopOffers.splice(index, 1);
    }

    renderShop();
}

function showCardPickerForUpgrade(upgradeId, offerIndex) {
    const overlay = document.getElementById("rl-card-picker-overlay");
    if (!overlay) return;

    const offer = rogueliteState.shopOffers[offerIndex];
    const titleEl = document.getElementById("rl-card-picker-title");
    if (titleEl) titleEl.textContent = `Welche Karte soll das Upgrade "${offer?.label}" erhalten?`;

    const sortSelect = document.getElementById("rl-card-picker-sort");
    if (sortSelect) {
        sortSelect.value = rogueliteState.cardPickerSort || "name";
    }

    overlay.dataset.offerIndex = String(offerIndex);
    overlay.dataset.upgradeId = String(upgradeId);
    renderCardPickerForActiveOffer();

    const btnCancel = document.getElementById("rl-card-picker-cancel");
    if (btnCancel) {
        btnCancel.onclick = () => overlay.classList.add("is-hidden");
    }
    overlay.classList.remove("is-hidden");
}

function renderCardPickerForActiveOffer() {
    if (!window.rogueliteGetPlayerCards) return;
    const cards = window.rogueliteGetPlayerCards();
    const categories = window.rogueliteGetDeckCategories ? window.rogueliteGetDeckCategories() : [];
    const container = document.getElementById("rl-card-picker-list");
    const overlay = document.getElementById("rl-card-picker-overlay");
    if (!container || !overlay) return;

    const offerIndex = Number(overlay.dataset.offerIndex);
    const upgradeId = String(overlay.dataset.upgradeId || "");
    const offer = rogueliteState.shopOffers[offerIndex];
    if (!offer || !upgradeId) {
        overlay.classList.add("is-hidden");
        return;
    }

    const sortedCards = sortCardsForPicker(cards, categories, rogueliteState.cardPickerSort);

    container.innerHTML = "";
    sortedCards.forEach((card) => {
        const current = rogueliteState.cardUpgrades[card.name];
        const cardButton = document.createElement("button");
        cardButton.type = "button";
        cardButton.className = "rl-card-pick-tile";

        const imageUrl = window.rogueliteGetCardImageUrl ? window.rogueliteGetCardImageUrl(card) : String(card.image || "");
        const upgradeHint = current ? `Aktuell: ${getUpgradeLabel(current.type)}` : "Noch kein Upgrade";
        const statsMarkup = buildCardPickerStatsMarkup(card, categories);

        cardButton.innerHTML = `
            <div class="rl-card-pick-image-wrap">
                ${imageUrl ? `<img class="rl-card-pick-image" src="${escapeHtmlRl(imageUrl)}" alt="${escapeHtmlRl(card.name)}">` : `<div class="rl-card-pick-image rl-card-pick-image-placeholder">Kein Bild</div>`}
            </div>
            <div class="rl-card-pick-content">
                <strong class="rl-card-pick-name">${escapeHtmlRl(card.name)}</strong>
                <span class="rl-card-pick-meta">${escapeHtmlRl(card.archetype || "")}</span>
                <span class="rl-card-pick-upgrade">${escapeHtmlRl(upgradeHint)}</span>
                <div class="rl-card-pick-stats">${statsMarkup}</div>
            </div>
        `;

        cardButton.addEventListener("click", () => {
            rogueliteState.cardUpgrades[card.name] = { type: upgradeId, shieldUsed: false };
            rogueliteState.coins -= offer.price;
            rogueliteState.shopOffers.splice(offerIndex, 1);
            overlay.classList.add("is-hidden");
            renderShop();
        });
        container.appendChild(cardButton);
    });
}

function sortCardsForPicker(cards, categories, mode) {
    const copy = [...cards];

    if (mode === "upgrade") {
        copy.sort((a, b) => {
            const aHasUpgrade = rogueliteState.cardUpgrades[a.name] ? 1 : 0;
            const bHasUpgrade = rogueliteState.cardUpgrades[b.name] ? 1 : 0;
            if (aHasUpgrade !== bHasUpgrade) {
                return bHasUpgrade - aHasUpgrade;
            }
            return String(a.name || "").localeCompare(String(b.name || ""), "de", { sensitivity: "base" });
        });
        return copy;
    }

    if (mode === "power") {
        copy.sort((a, b) => {
            const powerA = getCardPickerPowerScore(a, categories);
            const powerB = getCardPickerPowerScore(b, categories);
            if (powerA !== powerB) {
                return powerB - powerA;
            }
            return String(a.name || "").localeCompare(String(b.name || ""), "de", { sensitivity: "base" });
        });
        return copy;
    }

    copy.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "de", { sensitivity: "base" }));
    return copy;
}

function getCardPickerPowerScore(card, categories) {
    if (!card || !card.stats || !Array.isArray(categories) || categories.length === 0) {
        return 0;
    }

    let best = Number.NEGATIVE_INFINITY;
    categories.forEach((category) => {
        const raw = Number(card.stats[category.key]);
        if (Number.isFinite(raw) && raw > best) {
            best = raw;
        }
    });

    return Number.isFinite(best) ? best : 0;
}

function buildCardPickerStatsMarkup(card, categories) {
    if (!card || !card.stats || !Array.isArray(categories) || categories.length === 0) {
        return "";
    }

    return categories.map((category) => {
        const value = card.stats[category.key];
        const valueText = value === undefined || value === null ? "-" : `${value}${category.unit ? ` ${category.unit}` : ""}`;
        return `<div class="rl-card-pick-stat-row"><span>${escapeHtmlRl(category.label)}</span><strong>${escapeHtmlRl(valueText)}</strong></div>`;
    }).join("");
}

function showJokerSwapPicker(newJokerId, price, offerIndex) {
    const container = document.getElementById("rl-joker-swap-list");
    const overlay = document.getElementById("rl-joker-swap-overlay");
    if (!container || !overlay) return;

    container.innerHTML = "";
    rogueliteState.jokers.forEach((existingId, slotIndex) => {
        const joker = JOKER_TYPES.find((j) => j.id === existingId);
        if (!joker) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rl-card-pick-btn secondary-button";
        btn.textContent = `${joker.icon} ${joker.label} ersetzen`;
        btn.addEventListener("click", () => {
            rogueliteState.jokers.splice(slotIndex, 1, newJokerId);
            rogueliteState.coins -= price;
            rogueliteState.shopOffers.splice(offerIndex, 1);
            overlay.classList.add("is-hidden");
            renderShop();
        });
        container.appendChild(btn);
    });

    const btnCancel = document.getElementById("rl-joker-swap-cancel");
    if (btnCancel) btnCancel.onclick = () => overlay.classList.add("is-hidden");
    overlay.classList.remove("is-hidden");
}

function repairShields() {
    Object.entries(rogueliteState.cardUpgrades).forEach(([cardName, upgrade]) => {
        if (upgrade && upgrade.type === "shield" && upgrade.shieldUsed) {
            rogueliteState.cardUpgrades[cardName] = { type: "shield", shieldUsed: false };
        }
    });
}

function grantFreeUpgrade() {
    const randomUpgrade = UPGRADE_TYPES[Math.floor(Math.random() * UPGRADE_TYPES.length)];
    if (!window.rogueliteGetPlayerCards) return;
    const cards = window.rogueliteGetPlayerCards();
    if (!cards.length) return;
    const card = cards[Math.floor(Math.random() * cards.length)];
    rogueliteState.cardUpgrades[card.name] = { type: randomUpgrade.id, shieldUsed: false };
}

function renderJokerSlots() {
    const container = document.getElementById("rl-joker-slots");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 3; i++) {
        const jokerId = rogueliteState.jokers[i];
        const joker = jokerId ? JOKER_TYPES.find((j) => j.id === jokerId) : null;
        const slot = document.createElement("div");
        slot.className = `rl-joker-slot${joker ? " is-filled" : ""}`;
        slot.innerHTML = joker
            ? `<span class="rl-joker-icon">${joker.icon}</span><span class="rl-joker-label">${escapeHtmlRl(joker.label)}</span>`
            : `<span class="rl-joker-empty">Leer</span>`;
        container.appendChild(slot);
    }
}

function renderCardUpgradeList() {
    const container = document.getElementById("rl-upgrade-list");
    if (!container) return;
    const entries = Object.entries(rogueliteState.cardUpgrades).filter(([, u]) => u);
    if (!entries.length) {
        container.innerHTML = "<p>Keine Upgrades aktiv.</p>";
        return;
    }
    container.innerHTML = entries.map(([name, u]) =>
        `<div class="rl-upgrade-entry">${escapeHtmlRl(name)}: ${getUpgradeLabel(u.type)}${u.shieldUsed ? " (Schild verwendet)" : ""}</div>`
    ).join("");
}

// ── HUD Update ────────────────────────────────────────────────────────────────
function updateRogueliteHUD() {
    const hud = document.getElementById("rl-hud");
    if (!hud) return;
    hud.classList.toggle("is-hidden", !rogueliteState.active);
    if (!rogueliteState.active) return;

    const diffLabels = { easy: "Leicht", normal: "Normal", hard: "Hart" };
    const el = (id) => document.getElementById(id);
    if (el("rl-hud-coins")) el("rl-hud-coins").textContent = rogueliteState.coins;
    if (el("rl-hud-checkpoints")) el("rl-hud-checkpoints").textContent = `${rogueliteState.checkpointsPassed}/3`;
    if (el("rl-hud-diff")) el("rl-hud-diff").textContent = diffLabels[rogueliteState.difficulty] || "";

    // Joker-Icons im HUD
    const jokerEl = el("rl-hud-jokers");
    if (jokerEl) {
        jokerEl.textContent = rogueliteState.jokers
            .map((id) => JOKER_TYPES.find((j) => j.id === id)?.icon || "")
            .join(" ");
    }
}

// ── Speichern / Laden ─────────────────────────────────────────────────────────
function saveRogueliteRun() {
    window.localStorage.setItem(ROGUELITE_SAVE_KEY, JSON.stringify(rogueliteState));
    const msg = document.getElementById("rl-shop-save-msg");
    if (msg) { msg.textContent = "Run gespeichert!"; setTimeout(() => { msg.textContent = ""; }, 2000); }
}

function clearRogueliteRun() {
    window.localStorage.removeItem(ROGUELITE_SAVE_KEY);
}

window.rogueliteLoadSavedRun = function() {
    try {
        const raw = window.localStorage.getItem(ROGUELITE_SAVE_KEY);
        if (!raw) return false;
        const saved = JSON.parse(raw);
        Object.assign(rogueliteState, saved);
        updateRogueliteHUD();
        return true;
    } catch {
        return false;
    }
};

window.rogueliteIsActive = function() {
    return rogueliteState.active;
};

window.rogueliteGetCardUpgrade = function(cardName) {
    return rogueliteState.cardUpgrades[cardName] || null;
};

window.rogueliteGetNextShopInfo = function() {
    if (!rogueliteState.active || !window.rogueliteGetCurrentRound) {
        return null;
    }

    const currentRound = window.rogueliteGetCurrentRound();
    const interval = rogueliteState.shopRoundInterval || getShopRoundInterval();
    const nextRound = Math.max(currentRound, rogueliteState.nextShopRound || interval);
    const roundsLeft = Math.max(0, nextRound - currentRound);
    return {
        roundsLeft,
        nextRound,
        interval,
        text: roundsLeft === 0
            ? `Shop: jetzt`
            : `Shop in ${roundsLeft} Runde${roundsLeft === 1 ? "" : "n"} (Runde ${nextRound})`
    };
};

window.rogueliteGetActiveJokers = function() {
    if (!rogueliteState.active) {
        return [];
    }

    return rogueliteState.jokers
        .map((id) => JOKER_TYPES.find((j) => j.id === id))
        .filter(Boolean)
        .map((joker) => ({
            id: joker.id,
            label: joker.label,
            description: joker.description,
            icon: joker.icon
        }));
};

// ── Hilfsfunktionen ───────────────────────────────────────────────────────────
function getUpgradeLabel(typeId) {
    return UPGRADE_TYPES.find((u) => u.id === typeId)?.label || typeId;
}

function escapeHtmlRl(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function getShopRoundInterval() {
    const rawValue = Number(window.localStorage.getItem(ROGUELITE_SHOP_ROUND_INTERVAL_KEY));
    if (!Number.isFinite(rawValue)) {
        return ROGUELITE_SHOP_ROUND_INTERVAL_DEFAULT;
    }
    return clampShopRoundInterval(rawValue);
}

function clampShopRoundInterval(value) {
    return Math.min(
        ROGUELITE_SHOP_ROUND_INTERVAL_MAX,
        Math.max(ROGUELITE_SHOP_ROUND_INTERVAL_MIN, Math.round(value))
    );
}

} // end if TOPQ_ROGUELITE_ENABLED
