/**
 * @typedef {Object} PlayerState
 * @property {number} level
 * @property {number} xp
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} mp
 * @property {number} maxMp
 * @property {number} gold
 * @property {number} damage
 */

/**
 * @typedef {Object} InventoryItem
 * @property {string} id
 * @property {string} name
 * @property {number} qty
 */

/**
 * @typedef {Object} Quest
 * @property {string} id
 * @property {string} title
 * @property {string} desc
 * @property {string} status - "not_started" | "active" | "completed"
 * @property {string} goalType
 * @property {string} goalTarget
 */

class GameManager {
    /**
     * @param {Object} config - The global game configuration
     */
    constructor(config) {
        this.config = config || (typeof GameConfig !== 'undefined' ? GameConfig : {});
        this.reset();
    }

    /**
     * Reset the game state to default
     */
    reset() {
        // Deep copy from config to avoid mutating the original config
        this.player = JSON.parse(JSON.stringify(this.config.initialPlayerState || {}));
        /** @type {InventoryItem[]} */
        this.inventory = [];
        /** @type {Quest[]} */
        this.quests = JSON.parse(JSON.stringify(this.config.initialQuests || []));
        /** @type {{weapon: Object|null, armor: Object|null, tool: Object|null, accessory: Object|null}} */
        this.equipment = JSON.parse(JSON.stringify(this.config.initialEquipment || {
            weapon: null, armor: null, tool: null, accessory: null
        }));
        /** @type {Object|null} */
        this.discoveryData = null;

        const recipes = this.config.recipes || {};
        this.unlockedRecipes = Array.isArray(this.config.initialUnlockedRecipes)
            ? [...this.config.initialUnlockedRecipes]
            : Object.keys(recipes).filter(id => recipes[id] && recipes[id].unlockedByDefault !== false);
        this.tutorialState = {
            completed: false,
            dismissedSteps: [],
            completedCues: [],
            attackRevealed: false,
            hintsDisabled: false,
            firstActionAt: null
        };
        this.worldFlags = {};
        this.storyFlags = {};
        this.accessibility = JSON.parse(JSON.stringify(this.config.initialAccessibility || {
            cameraShakeEnabled: true,
            reducedMotion: false,
            uiScale: 1.0,
            textScale: 1.0,
            cameraZoom: 1.0,
            cameraSpeed: 0.14,
            musicVolume: 0.55,
            sfxVolume: 0.85,
            jumpAssistEnabled: false
        }));
        if (typeof this.accessibility.jumpAssistEnabled !== 'boolean') {
            this.accessibility.jumpAssistEnabled = false;
        }
        this.platformerProgress = {
            clearedDungeons: [],
            checkpoints: {},
            bestTimesMs: {}
        };
        this.activePlatformerContext = null;
        this.skillPoints = 1;
        this.unlockedSkills = [];
        this.pinnedQuestId = null;
        this.currentMap = this.config.startMap || null;
        this.lastCraftResult = null;
    }

    /**
     * Ensures tutorialState always contains all expected R2 fields.
     * @returns {Object}
     */
    _ensureTutorialState() {
        if (!this.tutorialState || typeof this.tutorialState !== 'object' || Array.isArray(this.tutorialState)) {
            this.tutorialState = {};
        }
        this.tutorialState.completed = Boolean(this.tutorialState.completed);
        this.tutorialState.dismissedSteps = Array.isArray(this.tutorialState.dismissedSteps)
            ? this.tutorialState.dismissedSteps.filter(s => typeof s === 'string')
            : [];
        this.tutorialState.completedCues = Array.isArray(this.tutorialState.completedCues)
            ? this.tutorialState.completedCues.filter(s => typeof s === 'string')
            : [];
        this.tutorialState.attackRevealed = Boolean(this.tutorialState.attackRevealed);
        this.tutorialState.hintsDisabled = Boolean(this.tutorialState.hintsDisabled);
        if (typeof this.tutorialState.firstActionAt !== 'number' || !Number.isFinite(this.tutorialState.firstActionAt)) {
            this.tutorialState.firstActionAt = null;
        }
        return this.tutorialState;
    }

    /**
     * Marks an adaptive tutorial cue as completed by player action (idempotent).
     * @param {string} cueId
     * @returns {boolean}
     */
    markTutorialCueDone(cueId) {
        if (!cueId || typeof cueId !== 'string') return false;
        const ts = this._ensureTutorialState();
        if (ts.firstActionAt === null) {
            ts.firstActionAt = Date.now();
        }
        if (ts.completedCues.includes(cueId)) return false;
        ts.completedCues.push(cueId);
        this.save();
        return true;
    }

    /**
     * Dismisses an adaptive tutorial cue via user [x] click (idempotent).
     * @param {string} cueId
     * @returns {boolean}
     */
    dismissTutorialCue(cueId) {
        if (!cueId || typeof cueId !== 'string') return false;
        const ts = this._ensureTutorialState();
        if (ts.dismissedSteps.includes(cueId)) return false;
        ts.dismissedSteps.push(cueId);
        this.save();
        return true;
    }

    /**
     * Enables or disables all adaptive tutorial hint chips.
     * @param {boolean} disabled
     * @returns {boolean}
     */
    setTutorialHintsDisabled(disabled) {
        const ts = this._ensureTutorialState();
        ts.hintsDisabled = Boolean(disabled);
        this.save();
        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(ts.hintsDisabled ? "Aide contextuelle masquée." : "Aide contextuelle réactivée.");
        }
        return ts.hintsDisabled;
    }

    /**
     * Returns true when a tutorial cue should be shown to the player.
     * @param {string} cueId
     * @returns {boolean}
     */
    isTutorialCueVisible(cueId) {
        if (!cueId || typeof cueId !== 'string') return false;
        const ts = this._ensureTutorialState();
        if (ts.hintsDisabled || ts.completed) return false;
        if (ts.completedCues.includes(cueId) || ts.dismissedSteps.includes(cueId)) return false;
        return true;
    }

    /**
     * Resolves the data-driven quest catalog across Browser & Node environments.
     * @returns {Object}
     */
    _getQuestsData() {
        if (this.config && this.config.questsData && typeof this.config.questsData === 'object') {
            return this.config.questsData;
        }
        if (typeof QuestsData !== 'undefined' && QuestsData) {
            return QuestsData;
        }
        if (typeof window !== 'undefined' && window.QuestsData) {
            return window.QuestsData;
        }
        if (typeof require === 'function') {
            try {
                return require('../data/quests.js');
            } catch (_) {
                try {
                    return require('./src/data/quests.js');
                } catch (_ignored) {}
            }
        }
        return (this.config && this.config.quests) || {};
    }

    _sanitizePlatformerProgress(raw) {
        const clean = { clearedDungeons: [], checkpoints: {}, bestTimesMs: {} };
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
            return clean;
        }
        if (Array.isArray(raw.clearedDungeons)) {
            const seen = new Set();
            raw.clearedDungeons.forEach((id) => {
                if (typeof id === 'string' && id.length > 0 && !seen.has(id)) {
                    seen.add(id);
                    clean.clearedDungeons.push(id);
                }
            });
        }
        if (raw.checkpoints && typeof raw.checkpoints === 'object' && !Array.isArray(raw.checkpoints)) {
            Object.keys(raw.checkpoints).forEach((k) => {
                const cp = raw.checkpoints[k];
                if (cp && typeof cp === 'object' && !Array.isArray(cp) &&
                    typeof cp.id === 'string' && cp.id.length > 0 &&
                    typeof cp.x === 'number' && Number.isFinite(cp.x) &&
                    typeof cp.y === 'number' && Number.isFinite(cp.y)) {
                    clean.checkpoints[k] = {
                        id: cp.id,
                        x: cp.x,
                        y: cp.y,
                        name: typeof cp.name === 'string' ? cp.name : cp.id
                    };
                }
            });
        }
        if (raw.bestTimesMs && typeof raw.bestTimesMs === 'object' && !Array.isArray(raw.bestTimesMs)) {
            Object.keys(raw.bestTimesMs).forEach((k) => {
                const t = raw.bestTimesMs[k];
                if (typeof t === 'number' && Number.isFinite(t) && t >= 0) {
                    clean.bestTimesMs[k] = t;
                }
            });
        }
        return clean;
    }

    _sanitizeActivePlatformerContext(raw) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
            return null;
        }
        if (typeof raw.dungeonId !== 'string' || raw.dungeonId.length === 0) {
            return null;
        }
        if (typeof raw.checkpointX !== 'number' || !Number.isFinite(raw.checkpointX) ||
            typeof raw.checkpointY !== 'number' || !Number.isFinite(raw.checkpointY)) {
            return null;
        }
        const rs = (raw.returnSpawn && typeof raw.returnSpawn === 'object' && !Array.isArray(raw.returnSpawn) &&
            typeof raw.returnSpawn.x === 'number' && Number.isFinite(raw.returnSpawn.x) &&
            typeof raw.returnSpawn.y === 'number' && Number.isFinite(raw.returnSpawn.y))
            ? { x: raw.returnSpawn.x, y: raw.returnSpawn.y }
            : { x: 4.0, y: 3.1 };
        return {
            dungeonId: raw.dungeonId,
            returnMap: (typeof raw.returnMap === 'string' && raw.returnMap.length > 0) ? raw.returnMap : 'AncientSanctuary',
            returnSpawn: rs,
            checkpointId: (typeof raw.checkpointId === 'string' && raw.checkpointId.length > 0) ? raw.checkpointId : null,
            checkpointX: raw.checkpointX,
            checkpointY: raw.checkpointY
        };
    }

    /**
     * Saves the current game state to localStorage if RGPD consent is given
     * @returns {boolean} True if saved successfully, false if skipped or failed
     */
    save() {
        if (typeof localStorage === 'undefined') {
            return false;
        }
        if (localStorage.getItem('rpg_save_consent') !== 'true') {
            console.log("Sauvegarde ignorée (pas de consentement RGPD)");
            return false;
        }
        
        const safePlayer = Object.assign({}, this.player);
        if (typeof safePlayer.hp === 'number' && safePlayer.hp <= 0) {
            // Ne jamais figer une sauvegarde à 0 PV (évite une boucle GAME OVER au rechargement)
            safePlayer.hp = Math.max(1, Math.round((safePlayer.maxHp || 100) * 0.5));
        }

        this._ensureTutorialState();
        if (!this.accessibility || typeof this.accessibility !== 'object') {
            this.accessibility = {};
        }
        this.accessibility.jumpAssistEnabled = Boolean(this.accessibility.jumpAssistEnabled);
        this.platformerProgress = this._sanitizePlatformerProgress(this.platformerProgress);
        this.activePlatformerContext = this._sanitizeActivePlatformerContext(this.activePlatformerContext);

        const data = {
            player: safePlayer,
            inventory: this.inventory,
            quests: this.quests,
            equipment: this.equipment,
            discoveryData: this.discoveryData,
            unlockedRecipes: this.unlockedRecipes,
            tutorialState: this.tutorialState,
            worldFlags: this.worldFlags,
            storyFlags: this.storyFlags,
            accessibility: this.accessibility,
            platformerProgress: this.platformerProgress,
            activePlatformerContext: this.activePlatformerContext,
            skillPoints: this.skillPoints,
            unlockedSkills: this.unlockedSkills,
            pinnedQuestId: this.pinnedQuestId,
            currentMap: this.currentMap
        };
        try {
            localStorage.setItem('rpg_save_v1', JSON.stringify(data));
            const now = Date.now();
            if (!this._lastSaveLogAt || (now - this._lastSaveLogAt) >= 15000) {
                this._lastSaveLogAt = now;
                console.log("Jeu sauvegardé !");
            }
            return true;
        } catch (e) {
            console.error("Erreur lors de la sauvegarde", e);
            return false;
        }
    }

    /**
     * Loads the game state from localStorage with basic validation
     * @returns {boolean} True if load was successful
     */
    load() {
        if (typeof localStorage === 'undefined') return false;
        
        const savedStr = localStorage.getItem('rpg_save_v1');
        if (savedStr) {
            try {
                const data = JSON.parse(savedStr);
                // Validation très basique pour des raisons de sécurité / RGPD (minimisation des données)
                // On s'assure que les types attendus sont présents.
                if (data && typeof data === 'object') {
                    if (data.player && typeof data.player.hp === 'number') {
                        this.player = Object.assign(
                            JSON.parse(JSON.stringify(this.config.initialPlayerState || {})),
                            data.player
                        );
                        const maxHp = (typeof this.player.maxHp === 'number' && this.player.maxHp > 0) ? this.player.maxHp : 100;
                        this.player.maxHp = maxHp;
                        this.player.hp = Math.max(1, Math.min(maxHp, this.player.hp));
                    }
                    if (Array.isArray(data.inventory)) {
                        this.inventory = data.inventory
                            .filter(item => item && typeof item === 'object' && !Array.isArray(item) && typeof item.id === 'string' && typeof item.qty === 'number' && Number.isFinite(item.qty))
                            .map(item => Object.assign({}, item));
                    }
                    if (Array.isArray(data.quests)) {
                        this.quests = data.quests
                            .filter(q => q && typeof q === 'object' && !Array.isArray(q) && typeof q.id === 'string' && typeof q.status === 'string')
                            .map(q => JSON.parse(JSON.stringify(q)));
                    }
                    if (data.equipment && typeof data.equipment === 'object' && !Array.isArray(data.equipment)) {
                        const sanitizedEquipment = { weapon: null, armor: null, tool: null, accessory: null };
                        ['weapon', 'armor', 'tool', 'accessory'].forEach(slot => {
                            const entry = data.equipment[slot];
                            if (entry && typeof entry === 'object' && !Array.isArray(entry) && typeof entry.id === 'string') {
                                sanitizedEquipment[slot] = Object.assign({}, entry);
                            }
                        });
                        this.equipment = sanitizedEquipment;
                    }
                    if (data.discoveryData && typeof data.discoveryData === 'object' && !Array.isArray(data.discoveryData)) {
                        this.discoveryData = data.discoveryData;
                    }
                    if (Array.isArray(data.unlockedRecipes)) {
                        this.unlockedRecipes = data.unlockedRecipes.filter(r => typeof r === 'string');
                    }
                    if (data.tutorialState && typeof data.tutorialState === 'object' && !Array.isArray(data.tutorialState)) {
                        this.tutorialState = {
                            completed: Boolean(data.tutorialState.completed),
                            dismissedSteps: Array.isArray(data.tutorialState.dismissedSteps)
                                ? data.tutorialState.dismissedSteps.filter(s => typeof s === 'string')
                                : [],
                            completedCues: Array.isArray(data.tutorialState.completedCues)
                                ? data.tutorialState.completedCues.filter(s => typeof s === 'string')
                                : [],
                            attackRevealed: Boolean(data.tutorialState.attackRevealed),
                            hintsDisabled: Boolean(data.tutorialState.hintsDisabled),
                            firstActionAt: (typeof data.tutorialState.firstActionAt === 'number' && Number.isFinite(data.tutorialState.firstActionAt))
                                ? data.tutorialState.firstActionAt
                                : null
                        };
                    }
                    this._ensureTutorialState();
                    if (data.worldFlags && typeof data.worldFlags === 'object' && !Array.isArray(data.worldFlags)) {
                        this.worldFlags = Object.assign({}, data.worldFlags);
                    }
                    if (data.storyFlags && typeof data.storyFlags === 'object' && !Array.isArray(data.storyFlags)) {
                        this.storyFlags = Object.assign({}, data.storyFlags);
                    }
                    if (data.accessibility && typeof data.accessibility === 'object' && !Array.isArray(data.accessibility)) {
                        const baseAcc = JSON.parse(JSON.stringify(this.config.initialAccessibility || {
                            cameraShakeEnabled: true,
                            reducedMotion: false,
                            uiScale: 1.0,
                            textScale: 1.0,
                            cameraZoom: 1.0,
                            cameraSpeed: 0.14,
                            musicVolume: 0.55,
                            sfxVolume: 0.85,
                            jumpAssistEnabled: false
                        }));
                        this.accessibility = Object.assign(baseAcc, {
                            cameraShakeEnabled: typeof data.accessibility.cameraShakeEnabled === 'boolean' ? data.accessibility.cameraShakeEnabled : baseAcc.cameraShakeEnabled,
                            reducedMotion: typeof data.accessibility.reducedMotion === 'boolean' ? data.accessibility.reducedMotion : baseAcc.reducedMotion,
                            uiScale: typeof data.accessibility.uiScale === 'number' ? Math.max(0.85, Math.min(1.2, data.accessibility.uiScale)) : baseAcc.uiScale,
                            textScale: typeof data.accessibility.textScale === 'number' ? Math.max(0.9, Math.min(1.25, data.accessibility.textScale)) : baseAcc.textScale,
                            cameraZoom: typeof data.accessibility.cameraZoom === 'number' ? Math.max(1.0, Math.min(1.5, data.accessibility.cameraZoom)) : baseAcc.cameraZoom,
                            cameraSpeed: typeof data.accessibility.cameraSpeed === 'number' ? Math.max(0.05, Math.min(0.45, data.accessibility.cameraSpeed)) : baseAcc.cameraSpeed,
                            musicVolume: typeof data.accessibility.musicVolume === 'number' ? Math.max(0, Math.min(1, data.accessibility.musicVolume)) : baseAcc.musicVolume,
                            sfxVolume: typeof data.accessibility.sfxVolume === 'number' ? Math.max(0, Math.min(1, data.accessibility.sfxVolume)) : baseAcc.sfxVolume,
                            jumpAssistEnabled: typeof data.accessibility.jumpAssistEnabled === 'boolean' ? data.accessibility.jumpAssistEnabled : Boolean(baseAcc.jumpAssistEnabled)
                        });
                    }
                    this.platformerProgress = this._sanitizePlatformerProgress(data.platformerProgress);
                    this.activePlatformerContext = this._sanitizeActivePlatformerContext(data.activePlatformerContext);
                    if (typeof data.skillPoints === 'number' && Number.isFinite(data.skillPoints)) {
                        this.skillPoints = Math.max(0, Math.floor(data.skillPoints));
                    }
                    if (Array.isArray(data.unlockedSkills)) {
                        this.unlockedSkills = data.unlockedSkills.filter(s => typeof s === 'string');
                    }
                    if (typeof data.pinnedQuestId === 'string') {
                        this.pinnedQuestId = data.pinnedQuestId;
                    }
                    if (typeof data.currentMap === 'string' && data.currentMap.length > 0) {
                        this.currentMap = data.currentMap;
                    }
                    this._migrateLegacyQuests();
                    this._normalizeLoadedQuests();
                    console.log("Partie chargée !");
                    return true;
                }
            } catch (e) {
                console.error("Erreur de chargement (données potentiellement corrompues)", e);
            }
        }
        return false;
    }

    /**
     * Returns the current inventory quantity for an item id
     * @param {string} itemId
     * @returns {number}
     */
    getItemCount(itemId) {
        if (!itemId) return 0;
        const existing = this.inventory.find(i => i.id === itemId);
        return existing && typeof existing.qty === 'number' ? existing.qty : 0;
    }

    /**
     * Adds an item to the inventory
     * @param {InventoryItem} item 
     */
    addItem(item) {
        if (!item || typeof item.id !== 'string') return;
        const addQty = typeof item.qty === 'number' ? item.qty : 1;

        let existing = this.inventory.find(i => i.id === item.id);
        if (existing) {
            existing.qty += addQty;
            if (item.iconKey && !existing.iconKey) existing.iconKey = item.iconKey;
            if (item.slot && !existing.slot) existing.slot = item.slot;
            if (typeof item.damageBonus === 'number' && typeof existing.damageBonus !== 'number') existing.damageBonus = item.damageBonus;
            if (typeof item.defenseBonus === 'number' && typeof existing.defenseBonus !== 'number') existing.defenseBonus = item.defenseBonus;
            if (typeof item.harvestBonus === 'number' && typeof existing.harvestBonus !== 'number') existing.harvestBonus = item.harvestBonus;
        } else {
            this.inventory.push(Object.assign({}, item, { qty: addQty }));
        }
        this.syncQuestProgress(null, { skipSave: true });
        this.save();
    }

    /**
     * Checks if the inventory contains at least qty of an item
     * @param {string} itemId 
     * @param {number} qty 
     * @returns {boolean}
     */
    hasItem(itemId, qty = 1) {
        if (!itemId) return false;
        const item = this.inventory.find(i => i.id === itemId);
        return Boolean(item && item.qty >= qty);
    }

    /**
     * Removes an item from the inventory
     * @param {string} itemId 
     * @param {number} qty 
     * @returns {boolean} True if successfully removed
     */
    removeItem(itemId, qty = 1) {
        let existing = this.inventory.find(i => i.id === itemId);
        if(existing && existing.qty >= qty) {
            existing.qty -= qty;
            if(existing.qty <= 0) {
                this.inventory = this.inventory.filter(i => i.id !== itemId);
            }
            this.save();
            return true;
        }
        return false;
    }

    /**
     * Checks whether reinforced_staff is owned in inventory or currently equipped.
     * @returns {boolean}
     */
    _hasReinforcedStaff() {
        return Boolean(
            this.hasItem('reinforced_staff', 1) ||
            (this.equipment && this.equipment.weapon && this.equipment.weapon.id === 'reinforced_staff')
        );
    }

    /**
     * Checks whether any Clairiere gathering material has already been collected.
     * @returns {boolean}
     */
    _hasAnyClearingResource() {
        return (
            this.getItemCount('wood') > 0 ||
            this.getItemCount('stone') > 0 ||
            this.getItemCount('fiber') > 0 ||
            this.getItemCount('berry') > 0 ||
            this.getItemCount('herb') > 0
        );
    }

    /**
     * Marks gate & combat tutorial state ready when reinforced_staff is crafted or owned.
     */
    _onReinforcedStaffReady() {
        if (!this.worldFlags || typeof this.worldFlags !== 'object') {
            this.worldFlags = {};
        }
        this.worldFlags.clearing_gate_open = true;
        this._ensureTutorialState();
        this.tutorialState.attackRevealed = true;
    }

    /**
     * Applies intermediate step milestone rewards idempotently using worldFlags.
     * @param {Object|null} stepReward
     * @returns {boolean}
     */
    _applyStepReward(stepReward) {
        if (!stepReward || typeof stepReward !== 'object') return false;
        if (!this.worldFlags || typeof this.worldFlags !== 'object') this.worldFlags = {};
        if (stepReward.flag && this.worldFlags[stepReward.flag]) return false;
        if (stepReward.flag) this.worldFlags[stepReward.flag] = true;
        if (typeof stepReward.xp === 'number') this.player.xp += stepReward.xp;
        if (typeof stepReward.gold === 'number') this.player.gold += stepReward.gold;
        if (Array.isArray(stepReward.items)) {
            stepReward.items.forEach(item => this.addItem(Object.assign({}, item)));
        }
        while (this.checkLevelUp()) {}
        return true;
    }

    /**
     * Migrates legacy 8-step first_steps saves into the streamlined R2 6-step schema.
     */
    _migrateLegacyQuests() {
        if (!Array.isArray(this.quests)) return false;
        const q = this.quests.find(item => item && item.id === 'first_steps');
        if (!q || q.status !== 'active' || q._r2Migrated || !Array.isArray(q.steps) || q.steps.length !== 8) {
            return false;
        }

        const oldIdx = Number.isInteger(q.stepIndex) ? q.stepIndex : 0;
        const oldProgress = (typeof q.stepProgress === 'number' && Number.isFinite(q.stepProgress)) ? q.stepProgress : 0;
        const hasStaff = this._hasReinforcedStaff();
        if (!this.worldFlags || typeof this.worldFlags !== 'object') this.worldFlags = {};

        let newIdx = 0;
        if (oldIdx <= 1) {
            newIdx = 0;
        } else if (oldIdx === 2) {
            newIdx = 2;
        } else if (oldIdx === 3) {
            if (hasStaff) {
                newIdx = 4;
                this._onReinforcedStaffReady();
            } else {
                newIdx = 3;
            }
        } else if (oldIdx === 4) {
            newIdx = 3;
        } else if (oldIdx === 5 || oldIdx === 6) {
            newIdx = 4;
            this.worldFlags.clearing_gate_open = true;
            if (hasStaff) this._ensureTutorialState().attackRevealed = true;
        } else {
            newIdx = 5;
            this.worldFlags.clearing_gate_open = true;
            if (hasStaff) this._ensureTutorialState().attackRevealed = true;
        }

        const catalog = this._getQuestsData();
        const template = catalog && catalog.first_steps;
        if (template && Array.isArray(template.steps) && template.steps.length > 0) {
            q.steps = JSON.parse(JSON.stringify(template.steps));
            if (template.stepRewards) {
                q.stepRewards = JSON.parse(JSON.stringify(template.stepRewards));
            }
            if (template.reward) {
                q.reward = JSON.parse(JSON.stringify(template.reward));
            }
        }

        q._r2Migrated = true;

        if (oldIdx >= 7 && this.worldFlags.clearing_exit_discovered) {
            q.stepIndex = Math.max(0, q.steps.length - 1);
            q.stepProgress = 0;
            this.advanceQuestStep('first_steps', q.steps.length);
            return true;
        }

        const clampedIdx = Math.max(0, Math.min(q.steps.length - 1, newIdx));
        q.stepIndex = clampedIdx;
        q.stepProgress = (oldIdx === 6) ? Math.max(0, Math.min(2, oldProgress)) : 0;
        const activeStep = q.steps[clampedIdx];
        if (activeStep) {
            q.desc = activeStep.objectiveText || activeStep.title || q.desc;
        }

        this.syncQuestProgress(null, { skipSave: true });
        return true;
    }

    /**
     * Normalizes loaded quests against QuestsData: hydrates missing steps arrays,
     * coerces/clamps stepIndex & stepProgress, refreshes active desc, and runs syncQuestProgress.
     */
    _normalizeLoadedQuests() {
        if (!Array.isArray(this.quests)) return false;
        const catalog = this._getQuestsData() || {};
        let hasActive = false;

        this.quests.forEach(q => {
            if (!q || typeof q !== 'object') return;
            const qDef = catalog[q.id];
            const isMultiDef = Boolean(qDef && Array.isArray(qDef.steps) && qDef.steps.length > 0);

            if (isMultiDef) {
                if (!Array.isArray(q.steps) || q.steps.length === 0) {
                    q.steps = JSON.parse(JSON.stringify(qDef.steps));
                    if (!q.stepRewards && qDef.stepRewards) {
                        q.stepRewards = JSON.parse(JSON.stringify(qDef.stepRewards));
                    }
                    if (!q.reward && qDef.reward) {
                        q.reward = JSON.parse(JSON.stringify(qDef.reward));
                    }
                }

                const rawIdx = q.stepIndex;
                const isNumericIdx = (typeof rawIdx === 'number' || (typeof rawIdx === 'string' && rawIdx.trim() !== '')) && Number.isFinite(Number(rawIdx));
                const coercedIdx = isNumericIdx ? Math.trunc(Number(rawIdx)) : 0;

                if (q.status === 'completed') {
                    q.stepIndex = Math.max(0, Math.min(q.steps.length, coercedIdx));
                } else {
                    q.stepIndex = Math.max(0, Math.min(q.steps.length - 1, coercedIdx));
                }

                const rawProg = q.stepProgress;
                const isNumericProg = (typeof rawProg === 'number' || (typeof rawProg === 'string' && rawProg.trim() !== '')) && Number.isFinite(Number(rawProg));
                q.stepProgress = isNumericProg ? Math.max(0, Math.trunc(Number(rawProg))) : 0;

                if (q.status === 'active') {
                    hasActive = true;
                    const activeStep = q.steps[q.stepIndex];
                    if (activeStep) {
                        q.desc = activeStep.objectiveText || activeStep.title || q.desc || '';
                    }
                    if (q.id === 'first_steps' && q.stepIndex >= 4) {
                        if (!this.worldFlags || typeof this.worldFlags !== 'object') this.worldFlags = {};
                        this.worldFlags.clearing_gate_open = true;
                    }
                }
            } else if (Array.isArray(q.steps) && q.steps.length > 0) {
                const rawIdx = q.stepIndex;
                const isNumericIdx = (typeof rawIdx === 'number' || (typeof rawIdx === 'string' && rawIdx.trim() !== '')) && Number.isFinite(Number(rawIdx));
                const coercedIdx = isNumericIdx ? Math.trunc(Number(rawIdx)) : 0;
                q.stepIndex = q.status === 'completed'
                    ? Math.max(0, Math.min(q.steps.length, coercedIdx))
                    : Math.max(0, Math.min(q.steps.length - 1, coercedIdx));
                const rawProg = q.stepProgress;
                const isNumericProg = (typeof rawProg === 'number' || (typeof rawProg === 'string' && rawProg.trim() !== '')) && Number.isFinite(Number(rawProg));
                q.stepProgress = isNumericProg ? Math.max(0, Math.trunc(Number(rawProg))) : 0;
                if (q.status === 'active') hasActive = true;
            }
        });

        if (hasActive) {
            this.syncQuestProgress(null, { skipSave: true });
        }
        return true;
    }

    /**
     * Monotonically fast-forwards first_steps when the player performs key actions out of order.
     * @param {string} actionType - 'talk' | 'explore_peaceful' | 'gather' | 'collect' | 'craft' | 'equip' | 'defeat' | 'stele'
     * @returns {boolean}
     */
    fastForwardFirstStepsFromAction(actionType) {
        const q = Array.isArray(this.quests) ? this.quests.find(item => item && item.id === 'first_steps') : null;
        if (!q || q.status !== 'active' || !Array.isArray(q.steps) || q.steps.length === 0) {
            return false;
        }
        if (!this.worldFlags || typeof this.worldFlags !== 'object') this.worldFlags = {};

        let changed = false;
        const hasStaff = this._hasReinforcedStaff();
        const curIdx = q.stepIndex || 0;

        if (actionType === 'explore_peaceful' || actionType === 'gather' || actionType === 'collect') {
            this.worldFlags.clearing_peaceful_visited = true;
            if (curIdx === 1) {
                this.advanceQuestStep('first_steps', 2);
                changed = true;
            }
        } else if (actionType === 'talk') {
            if (curIdx === 0) {
                this.advanceQuestStep('first_steps', 1);
                changed = true;
            }
        } else if (actionType === 'craft' || actionType === 'equip') {
            if (hasStaff) {
                this._onReinforcedStaffReady();
                while (q.status === 'active' && (q.stepIndex || 0) <= 3) {
                    const prev = q.stepIndex || 0;
                    if (!this.advanceQuestStep('first_steps', prev + 1)) break;
                    changed = true;
                }
            }
        } else if (actionType === 'defeat') {
            const kills = typeof this.worldFlags.clairiere_slimes_defeated === 'number'
                ? this.worldFlags.clairiere_slimes_defeated
                : 0;
            if (kills > 0 && curIdx < 4) {
                this.worldFlags.clearing_gate_open = true;
                while (q.status === 'active' && (q.stepIndex || 0) < 4) {
                    const prev = q.stepIndex || 0;
                    if (!this.advanceQuestStep('first_steps', prev + 1)) break;
                    changed = true;
                }
            }
        } else if (actionType === 'stele') {
            this.worldFlags.clearing_stele_inspected = true;
            this.worldFlags.clearing_gate_open = true;
            while (q.status === 'active' && (q.stepIndex || 0) < q.steps.length) {
                const prev = q.stepIndex || 0;
                if (!this.advanceQuestStep('first_steps', prev + 1)) break;
                changed = true;
            }
        }

        if (this.syncQuestProgress(null, { skipSave: true })) {
            changed = true;
        }
        if (changed) this.save();
        return changed;
    }

    /**
     * Applies quest completion rewards
     * @param {Object|null} reward
     */
    _applyQuestReward(reward) {
        if (!reward || typeof reward !== 'object') return;
        if (typeof reward.xp === 'number') this.player.xp += reward.xp;
        if (typeof reward.gold === 'number') this.player.gold += reward.gold;
        if (Array.isArray(reward.items)) {
            reward.items.forEach(item => this.addItem(Object.assign({}, item)));
        }
        if (Array.isArray(reward.unlockRecipes)) {
            reward.unlockRecipes.forEach(rid => this.unlockRecipe(rid));
        }
        while (this.checkLevelUp()) {}
        if (typeof reward.unlockQuest === 'string' && reward.unlockQuest) {
            this.startQuest(reward.unlockQuest);
        }
    }

    /**
     * Starts a data-driven quest from QuestsData or config.quests
     * @param {string} questId
     * @returns {Object|null}
     */
    startQuest(questId) {
        if (!questId) return null;
        const existingIndex = this.quests.findIndex(q => q.id === questId);
        if (existingIndex !== -1) {
            const existing = this.quests[existingIndex];
            if (existing.status === 'active' || existing.status === 'completed') {
                return existing;
            }
            existing.status = 'active';
            existing.stepIndex = 0;
            existing.stepProgress = 0;
            if (Array.isArray(existing.steps) && existing.steps.length > 0) {
                existing.desc = existing.steps[0].objectiveText || existing.steps[0].title || existing.desc;
            }
            this.syncQuestProgress(null, { skipSave: true });
            this.save();
            return existing;
        }

        const catalog = this._getQuestsData();
        const template = catalog && catalog[questId];
        if (!template) return null;

        const quest = JSON.parse(JSON.stringify(template));
        quest.status = 'active';
        quest.stepIndex = 0;
        quest.stepProgress = 0;
        if (Array.isArray(quest.steps) && quest.steps.length > 0) {
            quest.desc = quest.steps[0].objectiveText || quest.steps[0].title || quest.desc || '';
        }
        this.quests.push(quest);
        this.syncQuestProgress(null, { skipSave: true });
        this.save();
        return quest;
    }

    /**
     * Advances a multi-step quest to the next (or specified) step, completing it on the final step.
     * @param {string} questId
     * @param {number|null} nextStepIndex
     * @returns {Object|null}
     */
    advanceQuestStep(questId, nextStepIndex = null) {
        const quest = this.quests.find(q => q.id === questId);
        if (!quest || quest.status !== 'active') return null;

        if (!Array.isArray(quest.steps) || quest.steps.length === 0) {
            quest.status = 'completed';
            if (quest.reward) {
                this._applyQuestReward(quest.reward);
            } else {
                this.player.xp += 50;
                this.player.gold += 20;
                this.checkLevelUp();
            }
            this.save();
            return quest;
        }

        const rawPrev = quest.stepIndex;
        const isNumericPrev = (typeof rawPrev === 'number' || (typeof rawPrev === 'string' && rawPrev.trim() !== '')) && Number.isFinite(Number(rawPrev));
        const prevIdx = isNumericPrev ? Math.max(0, Math.min(quest.steps.length - 1, Math.trunc(Number(rawPrev)))) : 0;
        const targetIdx = (nextStepIndex !== undefined && nextStepIndex !== null)
            ? nextStepIndex
            : (prevIdx + 1);

        if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx > quest.steps.length) {
            return null;
        }

        let stepRewardToApply = null;
        if (targetIdx === prevIdx + 1 && prevIdx >= 0 && prevIdx < quest.steps.length) {
            const completedStep = quest.steps[prevIdx];
            if (completedStep) {
                if (completedStep.stepReward) {
                    stepRewardToApply = completedStep.stepReward;
                } else if (quest.stepRewards && quest.stepRewards[completedStep.id]) {
                    stepRewardToApply = quest.stepRewards[completedStep.id];
                } else {
                    const catalog = this._getQuestsData();
                    const tpl = catalog && catalog[questId];
                    if (tpl && tpl.stepRewards && tpl.stepRewards[completedStep.id]) {
                        stepRewardToApply = tpl.stepRewards[completedStep.id];
                    }
                }
            }
        }

        if (targetIdx === quest.steps.length) {
            quest.stepIndex = quest.steps.length;
            quest.stepProgress = 0;
            quest.status = 'completed';
            quest.desc = quest.completedDesc || 'Quête terminée !';
            if (stepRewardToApply) this._applyStepReward(stepRewardToApply);
            this._applyQuestReward(quest.reward);
            this.save();
            return quest;
        }

        quest.stepIndex = targetIdx;
        quest.stepProgress = 0;
        const step = quest.steps[quest.stepIndex];
        quest.desc = (step && (step.objectiveText || step.title)) || quest.desc;
        if (stepRewardToApply) this._applyStepReward(stepRewardToApply);
        this.save();
        return quest;
    }

    /**
     * Evaluates active multi-step quests against an optional event and current inventory state.
     * @param {{type: string, target?: string, amount?: number}|null} event
     * @param {{skipSave?: boolean}} options
     * @returns {boolean}
     */
    syncQuestProgress(event = null, options = {}) {
        let updated = false;

        if (event && event.type) {
            const activeMulti = this.quests.filter(q => q.status === 'active' && Array.isArray(q.steps) && q.steps.length > 0);
            activeMulti.forEach(q => {
                const step = q.steps[q.stepIndex || 0];
                if (!step) return;
                if (step.type === 'collect' && Array.isArray(step.requirements)) return;
                if (step.type === event.type && (!step.target || step.target === event.target)) {
                    if (step.countNeeded && step.countNeeded > 1) {
                        const inc = typeof event.amount === 'number' ? event.amount : 1;
                        q.stepProgress = Math.min(step.countNeeded, (q.stepProgress || 0) + inc);
                        updated = true;
                        if (q.stepProgress >= step.countNeeded) {
                            this.advanceQuestStep(q.id);
                        }
                    } else {
                        if (q.id === 'first_steps' && step.id === 'craft_reinforced_staff') {
                            this._onReinforcedStaffReady();
                        }
                        this.advanceQuestStep(q.id);
                        updated = true;
                    }
                }
            });
        }

        const skipRetroDefeat = Boolean(event && event.type === 'defeat');
        let changed = true;
        let guard = 0;
        while (changed && guard < 10) {
            changed = false;
            guard++;
            const activeMulti = this.quests.filter(q => q.status === 'active' && Array.isArray(q.steps) && q.steps.length > 0);
            for (const q of activeMulti) {
                const step = q.steps[q.stepIndex || 0];
                if (!step) continue;

                if (step.type === 'collect' && Array.isArray(step.requirements)) {
                    const met = step.requirements.every(req => this.hasItem(req.id, req.qty)) ||
                        (q.id === 'first_steps' && step.id === 'gather_materials' && this._hasReinforcedStaff());
                    if (met) {
                        this.advanceQuestStep(q.id);
                        changed = true;
                        updated = true;
                    }
                } else if (q.id === 'first_steps' && step.id === 'explore_clearing') {
                    const visited = Boolean(this.worldFlags && this.worldFlags.clearing_peaceful_visited);
                    if (visited || this._hasAnyClearingResource() || this._hasReinforcedStaff()) {
                        this.advanceQuestStep(q.id);
                        changed = true;
                        updated = true;
                    }
                } else if (step.type === 'craft' && step.target === 'reinforced_staff') {
                    if (this._hasReinforcedStaff()) {
                        this._onReinforcedStaffReady();
                        this.advanceQuestStep(q.id);
                        changed = true;
                        updated = true;
                    }
                } else if (q.id === 'first_steps' && step.id === 'defeat_trail_enemies' && !skipRetroDefeat) {
                    const flagKills = (this.worldFlags && typeof this.worldFlags.clairiere_slimes_defeated === 'number')
                        ? this.worldFlags.clairiere_slimes_defeated
                        : 0;
                    const needed = step.countNeeded || 2;
                    const nextProgress = Math.min(needed, Math.max(q.stepProgress || 0, flagKills));
                    if (nextProgress !== (q.stepProgress || 0)) {
                        q.stepProgress = nextProgress;
                        updated = true;
                    }
                    if ((q.stepProgress || 0) >= needed) {
                        this.advanceQuestStep(q.id);
                        changed = true;
                        updated = true;
                    }
                } else if (q.id === 'first_steps' && step.id === 'inspect_clearing_stele' && this.worldFlags && this.worldFlags.clearing_stele_inspected) {
                    this.advanceQuestStep(q.id);
                    changed = true;
                    updated = true;
                }
            }
        }

        if (updated && !(options && options.skipSave)) {
            this.save();
        }
        return updated;
    }

    /**
     * Returns the current active objective summary for HUD ObjectiveTracker.
     * @returns {{questId: string, title: string, objectiveText: string, stepIndex: number, totalSteps: number, counters: Array<{label: string, current: number, target: number}>}|null}
     */
    getActiveObjective() {
        const pinned = this.pinnedQuestId
            ? this.quests.find(q => q.id === this.pinnedQuestId && q.status === 'active')
            : null;
        const multiQuest = (pinned && Array.isArray(pinned.steps) && pinned.steps.length > 0)
            ? pinned
            : this.quests.find(q => q.status === 'active' && Array.isArray(q.steps) && q.steps.length > 0);
        if (multiQuest) {
            const stepIndex = multiQuest.stepIndex || 0;
            const step = multiQuest.steps[stepIndex] || multiQuest.steps[multiQuest.steps.length - 1];
            let counters = [];
            if (step.type === 'collect' && Array.isArray(step.requirements)) {
                counters = step.requirements.map(req => ({
                    label: req.label || req.id,
                    current: Math.min(req.qty, this.getItemCount(req.id)),
                    target: req.qty
                }));
            } else if (step.countNeeded) {
                counters = [{
                    label: step.counterLabel || step.title || 'Progression',
                    current: Math.min(step.countNeeded, multiQuest.stepProgress || 0),
                    target: step.countNeeded
                }];
            }
            return {
                questId: multiQuest.id,
                title: multiQuest.title,
                objectiveText: step.objectiveText || step.title || multiQuest.desc || '',
                stepIndex,
                totalSteps: multiQuest.steps.length,
                counters
            };
        }

        const flatQuest = pinned || this.quests.find(q => q.status === 'active');
        if (flatQuest) {
            return {
                questId: flatQuest.id,
                title: flatQuest.title,
                objectiveText: flatQuest.desc || '',
                stepIndex: 0,
                totalSteps: 1,
                counters: []
            };
        }
        return null;
    }

    /**
     * Completes a quest goal (supports legacy flat quests and active multi-step quests)
     * @param {string} goalType 
     * @param {string} goalTarget 
     * @returns {boolean} True if a quest was updated
     */
    completeQuestGoal(goalType, goalTarget) {
        let updated = false;
        this.quests.forEach(q => {
            if (q.status === "active" && !Array.isArray(q.steps) && q.goalType === goalType && q.goalTarget === goalTarget) {
                q.status = "completed";
                this.player.xp += 50;
                this.player.gold += 20;
                this.checkLevelUp();
                updated = true;
            }
        });
        if (this.syncQuestProgress({ type: goalType, target: goalTarget }, { skipSave: true })) {
            updated = true;
        }
        if (updated) this.save();
        return updated;
    }

    /**
     * Checks and applies level up if enough XP
     * @returns {boolean} True if the player leveled up
     */
    checkLevelUp() {
        let xpNeeded = this.player.level * 100;
        if(this.player.xp >= xpNeeded) {
            this.player.xp -= xpNeeded;
            this.player.level++;
            this.player.maxHp += 20;
            this.player.hp = this.player.maxHp;
            this.player.damage += 5;
            this.skillPoints = (typeof this.skillPoints === 'number' ? this.skillPoints : 0) + 1;
            return true;
        }
        return false;
    }

    hasSkill(skillId) {
        return Array.isArray(this.unlockedSkills) && this.unlockedSkills.includes(skillId);
    }

    unlockSkill(skillId) {
        if (!skillId) return { success: false, reason: 'invalid' };
        if (this.hasSkill(skillId)) return { success: false, reason: 'already_unlocked' };
        const tree = (this.config && Array.isArray(this.config.skillTree)) ? this.config.skillTree : [];
        const node = tree.find(n => n.id === skillId);
        if (!node) return { success: false, reason: 'unknown' };
        if (node.requires && !this.hasSkill(node.requires)) {
            return { success: false, reason: 'missing_prerequisite', requires: node.requires };
        }
        const cost = node.cost || 1;
        if ((this.skillPoints || 0) < cost) {
            return { success: false, reason: 'insufficient_points' };
        }
        this.skillPoints -= cost;
        this.unlockedSkills.push(skillId);
        if (skillId === 'vitality' && this.player) {
            this.player.maxHp = (this.player.maxHp || 100) + 25;
            this.player.hp = Math.min(this.player.maxHp, (this.player.hp || 100) + 25);
        }
        this.save();
        return { success: true, node };
    }

    /**
     * Unlocks a crafting recipe by id
     * @param {string} recipeId
     * @returns {boolean}
     */
    unlockRecipe(recipeId) {
        if (!recipeId) return false;
        if (!Array.isArray(this.unlockedRecipes)) this.unlockedRecipes = [];
        if (!this.unlockedRecipes.includes(recipeId)) {
            this.unlockedRecipes.push(recipeId);
            this.save();
            return true;
        }
        return false;
    }

    /**
     * Checks whether a crafting recipe is unlocked
     * @param {string} recipeId
     * @returns {boolean}
     */
    isRecipeUnlocked(recipeId) {
        if (!recipeId) return false;
        if (!Array.isArray(this.unlockedRecipes)) return true;
        return this.unlockedRecipes.includes(recipeId);
    }

    /**
     * Returns the maximum number of times a recipe can currently be crafted.
     * @param {string} recipeId
     * @returns {number}
     */
    getMaxCraftable(recipeId) {
        const recipes = (this.config && this.config.recipes) ? this.config.recipes : {};
        const recipe = recipeId ? recipes[recipeId] : null;
        if (!recipe) return 0;
        if (!this.isRecipeUnlocked(recipeId)) return 0;
        if (!Array.isArray(recipe.cost) || recipe.cost.length === 0) return 0;
        const requiredById = {};
        for (let i = 0; i < recipe.cost.length; i++) {
            const c = recipe.cost[i];
            if (!c || !c.id) return 0;
            const unitQty = Math.max(1, (typeof c.qty === 'number' && Number.isFinite(c.qty)) ? c.qty : 1);
            requiredById[c.id] = (requiredById[c.id] || 0) + unitQty;
        }
        const ids = Object.keys(requiredById);
        if (ids.length === 0) return 0;
        const counts = ids.map(id => Math.floor(this.getItemCount(id) / requiredById[id]));
        return Math.max(0, Math.min(...counts));
    }

    /**
     * Atomically crafts `quantity` batches of a recipe and returns a detailed outcome object.
     * @param {string} recipeId
     * @param {number} quantity
     * @param {{autoEquip?: boolean}} options
     * @returns {{success: boolean, reason: string|null, item: Object|null, craftedQty: number, requestedQty: number, autoEquipped: boolean, canEquip: boolean, maxCraftable: number}}
     */
    craftItemBatch(recipeId, quantity = 1, options = {}) {
        if (!Number.isInteger(quantity) || quantity < 1) {
            this.lastCraftResult = {
                success: false,
                reason: 'invalid_quantity',
                item: null,
                craftedQty: 0,
                requestedQty: quantity,
                autoEquipped: false,
                canEquip: false,
                maxCraftable: this.getMaxCraftable(recipeId)
            };
            return this.lastCraftResult;
        }

        const recipes = (this.config && this.config.recipes) ? this.config.recipes : {};
        const recipe = recipeId ? recipes[recipeId] : null;
        if (!recipe || !recipe.result) {
            this.lastCraftResult = {
                success: false,
                reason: 'unknown_recipe',
                item: null,
                craftedQty: 0,
                requestedQty: quantity,
                autoEquipped: false,
                canEquip: false,
                maxCraftable: 0
            };
            return this.lastCraftResult;
        }

        if (!this.isRecipeUnlocked(recipeId)) {
            this.lastCraftResult = {
                success: false,
                reason: 'recipe_locked',
                item: null,
                craftedQty: 0,
                requestedQty: quantity,
                autoEquipped: false,
                canEquip: false,
                maxCraftable: 0
            };
            return this.lastCraftResult;
        }

        if (!Array.isArray(recipe.cost) || recipe.cost.length === 0) {
            this.lastCraftResult = {
                success: false,
                reason: 'invalid_recipe',
                item: null,
                craftedQty: 0,
                requestedQty: quantity,
                autoEquipped: false,
                canEquip: false,
                maxCraftable: 0
            };
            return this.lastCraftResult;
        }

        const currentMax = this.getMaxCraftable(recipeId);
        const requiredById = {};
        let canCraftAll = true;
        for (let i = 0; i < recipe.cost.length; i++) {
            const c = recipe.cost[i];
            if (!c || !c.id) {
                canCraftAll = false;
                break;
            }
            const unitQty = (typeof c.qty === 'number' && Number.isFinite(c.qty)) ? c.qty : 1;
            const needed = unitQty * quantity;
            requiredById[c.id] = (requiredById[c.id] || 0) + needed;
            if (!this.hasItem(c.id, needed) || !this.hasItem(c.id, requiredById[c.id])) {
                canCraftAll = false;
                break;
            }
        }

        if (!canCraftAll) {
            this.lastCraftResult = {
                success: false,
                reason: 'missing_ingredients',
                item: null,
                craftedQty: 0,
                requestedQty: quantity,
                autoEquipped: false,
                canEquip: false,
                maxCraftable: currentMax
            };
            return this.lastCraftResult;
        }

        recipe.cost.forEach(c => {
            const unitQty = (typeof c.qty === 'number' && Number.isFinite(c.qty)) ? c.qty : 1;
            this.removeItem(c.id, unitQty * quantity);
        });

        const baseResultQty = (typeof recipe.result.qty === 'number' && Number.isFinite(recipe.result.qty) && recipe.result.qty > 0)
            ? recipe.result.qty
            : 1;
        const totalResultQty = baseResultQty * quantity;

        const craftedItem = {
            id: recipe.result.id,
            name: recipe.result.name,
            qty: totalResultQty
        };
        if (recipe.result.iconKey) craftedItem.iconKey = recipe.result.iconKey;
        if (recipe.result.slot) craftedItem.slot = recipe.result.slot;
        if (typeof recipe.result.harvestBonus === 'number') craftedItem.harvestBonus = recipe.result.harvestBonus;
        if (typeof recipe.result.damageBonus === 'number') craftedItem.damageBonus = recipe.result.damageBonus;
        if (typeof recipe.result.defenseBonus === 'number') craftedItem.defenseBonus = recipe.result.defenseBonus;

        this.addItem(craftedItem);

        const canEquip = Boolean(recipe.result.slot);
        const shouldAutoEquip = !options || options.autoEquip !== false;
        let autoEquipped = false;
        if (canEquip && shouldAutoEquip && this.equipment && !this.equipment[recipe.result.slot]) {
            autoEquipped = this.equipItem(recipe.result.id, recipe.result.slot);
        }

        if (recipeId === 'reinforced_staff') {
            this._onReinforcedStaffReady();
            this.fastForwardFirstStepsFromAction('craft');
        } else {
            this.syncQuestProgress({ type: 'craft', target: recipeId, amount: quantity });
        }
        this.save();

        this.lastCraftResult = {
            success: true,
            reason: null,
            item: craftedItem,
            craftedQty: totalResultQty,
            requestedQty: quantity,
            autoEquipped,
            canEquip,
            maxCraftable: this.getMaxCraftable(recipeId)
        };
        return this.lastCraftResult;
    }

    /**
     * Crafts an item based on recipeId.
     * Returns strict boolean by default for backward compatibility, or detailed result when options.detailed === true.
     * @param {string} recipeId 
     * @param {{detailed?: boolean, autoEquip?: boolean, quantity?: number}} options
     * @returns {boolean|Object}
     */
    craftItem(recipeId, options = {}) {
        const detailed = Boolean(options && options.detailed === true);
        const quantity = (options && Object.prototype.hasOwnProperty.call(options, 'quantity') && options.quantity !== undefined)
            ? options.quantity
            : 1;
        const result = this.craftItemBatch(recipeId, quantity, options);
        return detailed ? result : Boolean(result && result.success);
    }

    /**
     * Convenience helper returning detailed craft outcome object.
     * @param {string} recipeId
     * @param {Object} options
     * @returns {Object}
     */
    craftItemDetailed(recipeId, options = {}) {
        return this.craftItem(recipeId, Object.assign({}, options, { detailed: true }));
    }

    /**
     * Reorders an item inside the inventory from `fromIndex` to `toIndex`.
     * @param {number} fromIndex
     * @param {number} toIndex
     * @returns {boolean}
     */
    reorderInventory(fromIndex, toIndex) {
        if (!Array.isArray(this.inventory)) return false;
        if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return false;
        if (fromIndex < 0 || fromIndex >= this.inventory.length) return false;
        if (toIndex < 0 || toIndex >= this.inventory.length) return false;
        if (fromIndex === toIndex) return false;
        const [moved] = this.inventory.splice(fromIndex, 1);
        this.inventory.splice(toIndex, 0, moved);
        this.save();
        return true;
    }

    /**
     * Drops `qty` units of an inventory item, unequipping any slot if remaining quantity reaches 0.
     * @param {string} itemId
     * @param {number} qty
     * @returns {boolean}
     */
    dropItem(itemId, qty = 1) {
        if (!itemId || typeof itemId !== 'string') return false;
        if (!Number.isInteger(qty) || qty < 1) return false;
        if (!this.hasItem(itemId, qty)) return false;

        const remaining = this.getItemCount(itemId) - qty;
        if (remaining <= 0 && this.equipment) {
            ['weapon', 'armor', 'tool', 'accessory'].forEach(slot => {
                if (this.equipment[slot] && this.equipment[slot].id === itemId) {
                    this.unequipItem(slot);
                }
            });
        }

        const removed = this.removeItem(itemId, qty);
        return removed;
    }

    /**
     * Equips an owned item into an equipment slot ('weapon' | 'armor' | 'tool' | 'accessory')
     */
    equipItem(itemId, slot = null) {
        const owned = this.inventory.find(i => i.id === itemId);
        if (!owned) return false;
        const targetSlot = slot || owned.slot || 'tool';
        if (!this.equipment || !Object.prototype.hasOwnProperty.call(this.equipment, targetSlot)) return false;
        this.equipment[targetSlot] = {
            id: owned.id,
            name: owned.name,
            iconKey: owned.iconKey || null,
            slot: targetSlot,
            harvestBonus: owned.harvestBonus || (owned.id === 'hatchet' ? 1 : 0),
            damageBonus: owned.damageBonus || 0,
            defenseBonus: owned.defenseBonus || 0
        };
        if (owned.id === 'reinforced_staff') {
            this._onReinforcedStaffReady();
            this.markTutorialCueDone('equip');
            this.fastForwardFirstStepsFromAction('equip');
        }
        this.save();
        return true;
    }

    /**
     * Unequips an item from the given equipment slot ('weapon' | 'armor' | 'tool' | 'accessory')
     */
    unequipItem(slot) {
        if (!slot || !this.equipment || !Object.prototype.hasOwnProperty.call(this.equipment, slot)) return false;
        if (!this.equipment[slot]) return false;
        this.equipment[slot] = null;
        this.save();
        return true;
    }

    /**
     * Returns total effective attack damage (base damage + equipped weapon/accessory bonuses).
     * @returns {number}
     */
    getEffectiveDamage() {
        const toFinite = val => (typeof val === 'number' || (typeof val === 'string' && val.trim() !== '')) && Number.isFinite(Number(val)) ? Number(val) : 0;
        const base = this.player ? toFinite(this.player.damage) : 0;
        const weaponBonus = (this.equipment && this.equipment.weapon) ? toFinite(this.equipment.weapon.damageBonus) : 0;
        const accBonus = (this.equipment && this.equipment.accessory) ? toFinite(this.equipment.accessory.damageBonus) : 0;
        const skillBonus = this.hasSkill('blade_mastery') ? 6 : 0;
        return base + weaponBonus + accBonus + skillBonus;
    }

    /**
     * Returns total effective defense from equipped armor & accessory.
     * @returns {number}
     */
    getEffectiveDefense() {
        const toFinite = val => (typeof val === 'number' || (typeof val === 'string' && val.trim() !== '')) && Number.isFinite(Number(val)) ? Number(val) : 0;
        const armorBonus = (this.equipment && this.equipment.armor) ? toFinite(this.equipment.armor.defenseBonus) : 0;
        const accBonus = (this.equipment && this.equipment.accessory) ? toFinite(this.equipment.accessory.defenseBonus) : 0;
        return armorBonus + accBonus;
    }

    /**
     * Returns harvest yield quantity for a given resource id, applying equipped tool bonus.
     */
    getHarvestYield(resourceId) {
        let base = 1;
        const tool = this.equipment && this.equipment.tool;
        if (tool && tool.id === 'hatchet' && (resourceId === 'wood' || resourceId === 'herb')) {
            base += (tool.harvestBonus || 1);
        } else if (tool && tool.id === 'pickaxe_miner' && (resourceId === 'stone' || resourceId === 'copper' || resourceId === 'iron' || resourceId === 'crystal' || resourceId === 'rare_ore')) {
            base += (tool.harvestBonus || 1);
        }
        if (this.hasSkill('expert_gatherer')) {
            base += 1;
        }
        return base;
    }

    /**
     * Uses an item from the inventory
     * @param {string} itemId 
     * @returns {boolean} True if used successfully
     */
    useItem(itemId) {
        if (itemId === 'sword_upgrade') {
            if (this.removeItem('sword_upgrade', 1)) {
                this.player.damage = (this.player.damage || 20) + 4;
                this.save();
                return true;
            }
            return false;
        }
        if (itemId === 'food_stew') {
            if (this.removeItem('food_stew', 1)) {
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
                if (typeof this.player.stamina === 'number') {
                    this.player.stamina = Math.min(this.player.maxStamina || 100, this.player.stamina + 50);
                }
                this.save();
                return true;
            }
            return false;
        }
        if (itemId !== 'potion' && itemId !== 'berry') return false;
        if (this.removeItem(itemId, 1)) {
            const heal = itemId === 'potion' ? 30 : 15;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
            this.save();
            return true;
        }
        return false;
    }
}

// Permet l'import dans Node.js pour les tests, tout en fonctionnant dans le navigateur
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameManager;
} else {
    // Instance globale du manager de jeu dans le navigateur
    window.gameState = new GameManager();
}
