/**
 * src/ui/dom/CraftingController.js
 * Contrôleur DOM de l'artisanat / établi (Architecture hybride R2) :
 * - Vue split 2 colonnes (empilée sur mobile) : liste scrollable des recettes + aperçu & ingrédients
 * - Recherche textuelle ([data-capture-keys="true"]), filtre "Fabricables uniquement", présélection contextuelle
 * - Aperçu de l'objet avec comparaison directe contre l'objet équipé dans le même emplacement
 * - Fabrication par quantités de 1, 5 ou 10 (GameManager.craftItemBatch) + bouton contextuel Équiper
 * - Menu contextuel (Fabriquer ×1 / ×5 / ×10 / Sélectionner) et infobulles au survol/focus
 * Compatible Browser (window.CraftingController / window.craftingController) & Node.js (CommonJS).
 */

const CRAFT_QUANTITIES = [1, 5, 10];

const CRAFT_SLOT_LABELS = {
    weapon: 'Arme',
    armor: 'Armure',
    tool: 'Outil',
    accessory: 'Accessoire'
};

const CRAFT_RES_NAMES = {
    wood: 'Bois',
    stone: 'Pierre',
    herb: 'Herbe Médicinale',
    fiber: 'Fibre sauvage',
    berry: 'Baie sauvage',
    copper: 'Minerai de Cuivre',
    iron: 'Minerai de Fer',
    crystal: 'Cristal Runique',
    mushroom: 'Champignon des Bois',
    rare_ore: 'Minerai Rare',
    magic_essence: 'Essence Magique'
};

const CRAFT_FALLBACK_DESC = {
    bridge: 'Permet de traverser la rivière vers les terres sauvages.',
    potion: 'Restaure jusqu\'à 30 points de vie.',
    hatchet: 'Outil léger qui double la récolte de bois et d\'herbes.',
    reinforced_staff: 'Bâton de chêne cerclé de pierre et de fer (+10 dégâts).',
    pickaxe_miner: 'Pioche robuste augmentant le rendement de minage (+1).',
    armor_leather: 'Armure souple offrant +5 DÉF contre les attaques ennemies.',
    food_stew: 'Plat chaud nourrissant restaurant +50 PV et +50 Endurance.',
    sword_iron: 'Lame forgée équilibrée conférant +18 ATQ en combat.',
    amulet_sun: 'Relique solaire bénie offrant +5 ATQ et +4 DÉF.'
};

class CraftingController {
    constructor() {
        this.selectedRecipeId = null;
        this.quantity = 1;
        this.searchQuery = '';
        this.onlyCraftable = false;
        this.mode = 'CRAFTING';

        this._containerEl = null;
        this._context = {};
        this._listHostEl = null;
        this._detailHostEl = null;
        this._searchInputEl = null;
        this._lastCraftedEquipCandidate = null;
        this._craftFeedback = null;
    }

    _getGameState() {
        return (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
    }

    _getHudScene() {
        if (this._context && this._context.hudScene) return this._context.hudScene;
        if (typeof window !== 'undefined' && window.uiManager && window.uiManager._hudScene) {
            return window.uiManager._hudScene;
        }
        return null;
    }

    _getWorldScene() {
        if (this._context && this._context.worldScene) return this._context.worldScene;
        if (typeof window !== 'undefined' && window.uiManager && window.uiManager._worldScene) {
            return window.uiManager._worldScene;
        }
        const hud = this._getHudScene();
        if (hud && hud.scene && typeof hud.scene.get === 'function') {
            return hud.scene.get('WorldScene');
        }
        return null;
    }

    _getInputManager() {
        if (typeof window !== 'undefined' && window.inputManager) return window.inputManager;
        return null;
    }

    _notifyDomPointer() {
        if (typeof window !== 'undefined' && window.inputContextController &&
            typeof window.inputContextController.notifyDomPointerInteraction === 'function') {
            window.inputContextController.notifyDomPointerInteraction();
        } else if (typeof window !== 'undefined' && window.uiManager &&
            typeof window.uiManager.consumePointerClick === 'function') {
            window.uiManager.consumePointerClick(180);
        }
    }

    _playSfx(key) {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play(key);
        }
    }

    _notify(message, type = 'info', duration = 1800) {
        if (typeof window !== 'undefined' && window.notificationManager && typeof window.notificationManager.show === 'function') {
            window.notificationManager.show(message, type, duration);
        }
    }

    _announce(message) {
        if (typeof window !== 'undefined' && typeof window.announce === 'function' && message) {
            window.announce(message);
        }
    }

    _hideTooltip() {
        if (typeof window !== 'undefined' && window.tooltipController && typeof window.tooltipController.hide === 'function') {
            window.tooltipController.hide();
        } else if (typeof window !== 'undefined' && window.tooltipManager && typeof window.tooltipManager.hide === 'function') {
            window.tooltipManager.hide();
        }
    }

    _showTooltipForElement(el, payload) {
        if (!payload) return;
        if (typeof window !== 'undefined' && window.tooltipController && typeof window.tooltipController.showForElement === 'function') {
            window.tooltipController.showForElement(el, payload);
        }
    }

    _openContextMenu(clientX, clientY, options) {
        this._notifyDomPointer();
        if (typeof window !== 'undefined' && window.contextMenuController && typeof window.contextMenuController.open === 'function') {
            return window.contextMenuController.open(clientX, clientY, options);
        }
        if (typeof window !== 'undefined' && window.contextMenuManager && typeof window.contextMenuManager.open === 'function') {
            let px = clientX;
            let py = clientY;
            if (typeof window.hybridUI !== 'undefined' && window.hybridUI && typeof window.hybridUI.viewportToPhaser === 'function') {
                const pt = window.hybridUI.viewportToPhaser(clientX, clientY);
                px = pt.x;
                py = pt.y;
            }
            return window.contextMenuManager.open(px, py, options);
        }
        return false;
    }

    _resolveIconPath(itemOrKey) {
        if (typeof window !== 'undefined' && window.inventoryController &&
            typeof window.inventoryController._resolveIconPath === 'function' &&
            !(typeof window.hybridUI !== 'undefined' && window.hybridUI && typeof window.hybridUI.resolveItemIconPath === 'function')) {
            return window.inventoryController._resolveIconPath(itemOrKey);
        }
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.resolveItemIconPath === 'function') {
            return window.hybridUI.resolveItemIconPath(itemOrKey);
        }
        if (typeof window !== 'undefined' && window.inventoryController && typeof window.inventoryController._resolveIconPath === 'function') {
            return window.inventoryController._resolveIconPath(itemOrKey);
        }
        return "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='2' fill='%232e1f1a' stroke='%23d4af37' stroke-width='1.5'/%3E%3Crect x='5' y='5' width='6' height='6' fill='%23f5ebd6'/%3E%3C/svg%3E";
    }

    _resolveDescription(itemOrKey) {
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.resolveItemDescription === 'function') {
            const resolved = window.hybridUI.resolveItemDescription(itemOrKey);
            if (resolved) return resolved;
        }
        const id = typeof itemOrKey === 'object' && itemOrKey ? itemOrKey.id : itemOrKey;
        if (typeof window !== 'undefined' && window.inventoryController && typeof window.inventoryController._resolveDescription === 'function') {
            const desc = window.inventoryController._resolveDescription(itemOrKey);
            if (desc) return desc;
        }
        return CRAFT_FALLBACK_DESC[id] || '';
    }

    _resolveResourceName(resId, gs) {
        const resources = (gs && gs.config && gs.config.resources)
            ? gs.config.resources
            : (typeof GameConfig !== 'undefined' && GameConfig.resources ? GameConfig.resources : null);
        if (resources && resources[resId] && resources[resId].name) {
            return resources[resId].name;
        }
        return CRAFT_RES_NAMES[resId] || resId;
    }

    _getAvailableRecipes(gs) {
        const rawRecipes = (gs && gs.config && gs.config.recipes)
            ? gs.config.recipes
            : (typeof GameConfig !== 'undefined' && GameConfig.recipes ? GameConfig.recipes : {});
        const out = [];
        Object.keys(rawRecipes).forEach((id) => {
            if (!gs || typeof gs.isRecipeUnlocked !== 'function' || gs.isRecipeUnlocked(id)) {
                out.push(Object.assign({ id }, rawRecipes[id]));
            }
        });
        return out;
    }

    _getMaxCraftable(recipe, gs) {
        if (!recipe || !gs) return 0;
        if (typeof gs.getMaxCraftable === 'function') {
            return gs.getMaxCraftable(recipe.id);
        }
        if (!Array.isArray(recipe.cost) || recipe.cost.length === 0) return 0;
        return Math.min(...recipe.cost.map(c => {
            const owned = typeof gs.getItemCount === 'function'
                ? gs.getItemCount(c.id)
                : ((gs.inventory || []).find(i => i && i.id === c.id) || { qty: 0 }).qty;
            return Math.floor(owned / Math.max(1, c.qty || 1));
        }));
    }

    _getOwnedCount(itemId, gs) {
        if (!gs || !itemId) return 0;
        if (typeof gs.getItemCount === 'function') return gs.getItemCount(itemId);
        const found = (gs.inventory || []).find(i => i && i.id === itemId);
        return found && typeof found.qty === 'number' ? found.qty : 0;
    }

    _syncWorldAndHud({ syncLayers = false, hudDirty = true, objectiveDirty = true, refreshCoach = false } = {}) {
        const ws = this._getWorldScene();
        if (syncLayers && ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') {
            ws.player.syncEquipmentLayers();
        }
        if (ws && typeof ws._resetTutorialStuckTimer === 'function') {
            ws._resetTutorialStuckTimer();
        }
        const hud = this._getHudScene();
        if (hud) {
            if (hudDirty) hud._hudDirty = true;
            if (objectiveDirty) hud._objectiveDirty = true;
            if (refreshCoach && typeof hud.updateObjectiveTracker === 'function') {
                hud.updateObjectiveTracker(true);
            }
            if (refreshCoach && typeof hud._updateMouseTutorialCoach === 'function') {
                hud._updateMouseTutorialCoach();
            }
        }
    }

    setQuantity(qty) {
        const n = Number(qty);
        if (!CRAFT_QUANTITIES.includes(n)) return false;
        this.quantity = n;
        this._renderListAndDetails();
        return true;
    }

    selectRecipe(recipeId) {
        const gs = this._getGameState();
        const recipes = this._getAvailableRecipes(gs);
        const found = recipes.find(r => r.id === recipeId);
        if (!found) return false;
        if (this.selectedRecipeId !== recipeId) {
            this._lastCraftedEquipCandidate = null;
        }
        this.selectedRecipeId = recipeId;
        this._renderListAndDetails();
        return true;
    }

    craftSelected(qtyOverride = null) {
        const gs = this._getGameState();
        if (!gs || !this.selectedRecipeId) return { success: false, reason: 'no_recipe' };

        const qty = (qtyOverride !== null && qtyOverride !== undefined) ? Number(qtyOverride) : this.quantity;
        if (!Number.isInteger(qty) || qty < 1) {
            return { success: false, reason: 'invalid_quantity' };
        }

        this._notifyDomPointer();

        let result;
        if (typeof gs.craftItemBatch === 'function') {
            result = gs.craftItemBatch(this.selectedRecipeId, qty);
        } else if (qty === 1 && typeof gs.craftItemDetailed === 'function') {
            result = gs.craftItemDetailed(this.selectedRecipeId);
            if (result && result.success) result.craftedQty = 1;
        } else if (qty === 1 && typeof gs.craftItem === 'function') {
            result = gs.craftItem(this.selectedRecipeId, { detailed: true });
            if (result === true) result = { success: true, item: { id: this.selectedRecipeId, name: this.selectedRecipeId }, craftedQty: 1 };
        } else {
            result = { success: false, reason: 'missing_batch_api' };
        }

        const success = Boolean(result && result.success);
        if (success) {
            const item = result.item || { id: this.selectedRecipeId, name: this.selectedRecipeId };
            const craftedQty = result.craftedQty || qty;
            this._playSfx('craft');
            let msg = craftedQty > 1
                ? `${item.name} ×${craftedQty} fabriqué !`
                : `${item.name} fabriqué !`;

            if (result.autoEquipped) {
                msg += ' Équipé automatiquement !';
                this._lastCraftedEquipCandidate = null;
                if (item.slot === 'weapon') {
                    const im = this._getInputManager();
                    const atkLabel = (im && typeof im.getActionLabel === 'function') ? im.getActionLabel('ATTACK') : 'Espace / Clic';
                    msg += ` [${atkLabel}] Attaquer !`;
                    if (gs.tutorialState) {
                        gs.tutorialState.attackRevealed = true;
                    }
                    const hud = this._getHudScene();
                    if (hud && typeof hud.showPrompt === 'function') {
                        hud.showPrompt('ATTACK', 'Attaquer');
                    }
                }
            } else if (result.canEquip) {
                this._lastCraftedEquipCandidate = item;
                msg += ' (Emplacement occupé — utilisez Équiper)';
            } else {
                this._lastCraftedEquipCandidate = null;
            }

            if (this.selectedRecipeId === 'reinforced_staff') {
                if (typeof gs.markTutorialCueDone === 'function') {
                    gs.markTutorialCueDone('craft');
                    gs.markTutorialCueDone('equip');
                }
                const ws = this._getWorldScene();
                if (ws && ws.targetMapName === 'Clairiere' && ws.gate && !ws.gate.isOpen && typeof ws.openClearingGate === 'function') {
                    ws.openClearingGate({ celebratory: true });
                }
            }

            this._craftFeedback = { type: 'success', text: msg };
            this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true, refreshCoach: true });
            this._notify(msg, 'success', 1900);
            this._announce(msg);
        } else {
            this._playSfx('hit');
            const failMsg = (result && result.reason === 'recipe_locked')
                ? 'Recette verrouillée !'
                : (qty > 1 ? `Ressources insuffisantes pour ×${qty} !` : 'Ressources insuffisantes !');
            this._craftFeedback = { type: 'error', text: failMsg };
            this._notify(failMsg, 'error', 1600);
            this._announce(failMsg);
        }

        this._renderListAndDetails();
        return result;
    }

    _equipCandidate(item) {
        const gs = this._getGameState();
        if (!gs || !item || typeof gs.equipItem !== 'function') return false;
        this._notifyDomPointer();
        const ok = gs.equipItem(item.id, item.slot || null);
        if (ok) {
            this._playSfx('collect');
            if (item.slot === 'weapon' && gs.tutorialState) {
                gs.tutorialState.attackRevealed = true;
                const hud = this._getHudScene();
                if (hud && typeof hud.showPrompt === 'function') {
                    hud.showPrompt('ATTACK', 'Attaquer');
                }
            }
            if (item.id === 'reinforced_staff') {
                if (typeof gs.markTutorialCueDone === 'function') {
                    gs.markTutorialCueDone('craft');
                    gs.markTutorialCueDone('equip');
                }
                const ws = this._getWorldScene();
                if (ws && ws.targetMapName === 'Clairiere' && ws.gate && !ws.gate.isOpen && typeof ws.openClearingGate === 'function') {
                    ws.openClearingGate({ celebratory: true });
                }
            }
            const msg = `${item.name} équipé !`;
            this._craftFeedback = { type: 'success', text: msg };
            this._lastCraftedEquipCandidate = null;
            this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true, refreshCoach: true });
            this._notify(msg, 'success', 1500);
            this._announce(msg);
            this._renderListAndDetails();
        }
        return ok;
    }

    _openRecipeContextMenu(clientX, clientY, recipe, gs) {
        if (!recipe) return;
        const maxCraftable = this._getMaxCraftable(recipe, gs);
        const opts = [
            {
                label: 'Fabriquer ×1',
                variant: 'forest',
                disabled: maxCraftable < 1,
                onClick: () => {
                    this.selectedRecipeId = recipe.id;
                    this.craftSelected(1);
                }
            },
            {
                label: 'Fabriquer ×5',
                variant: 'forest',
                disabled: maxCraftable < 5,
                onClick: () => {
                    this.selectedRecipeId = recipe.id;
                    this.craftSelected(5);
                }
            },
            {
                label: 'Fabriquer ×10',
                variant: 'forest',
                disabled: maxCraftable < 10,
                onClick: () => {
                    this.selectedRecipeId = recipe.id;
                    this.craftSelected(10);
                }
            },
            {
                label: 'Sélectionner',
                onClick: () => this.selectRecipe(recipe.id)
            }
        ];
        this._openContextMenu(clientX, clientY, opts);
    }

    _renderListAndDetails() {
        if (this._listHostEl) this._renderRecipeList(this._listHostEl);
        if (this._detailHostEl) this._renderRecipeDetail(this._detailHostEl);
    }

    refresh() {
        if (this._containerEl) {
            this.render(this._containerEl, this._context);
        }
    }

    render(containerEl, context = {}) {
        if (!containerEl) return;
        this._containerEl = containerEl;
        this._context = context || {};

        const modeHint = this._context.mode || this._context.menuType;
        if (modeHint === 'WORKBENCH' || modeHint === 'CRAFTING') {
            this.mode = modeHint;
        }

        const gs = this._getGameState();
        const allRecipes = this._getAvailableRecipes(gs);
        if (this._context.highlightRecipeId && allRecipes.some(r => r.id === this._context.highlightRecipeId)) {
            this.selectedRecipeId = this._context.highlightRecipeId;
        } else if (!this.selectedRecipeId || !allRecipes.some(r => r.id === this.selectedRecipeId)) {
            this.selectedRecipeId = allRecipes.length > 0 ? allRecipes[0].id : null;
        }

        const activeEl = (typeof document !== 'undefined') ? document.activeElement : null;
        const wasSearchFocused = Boolean(this._searchInputEl && activeEl === this._searchInputEl);
        const selStart = wasSearchFocused && typeof this._searchInputEl.selectionStart === 'number' ? this._searchInputEl.selectionStart : null;
        const selEnd = wasSearchFocused && typeof this._searchInputEl.selectionEnd === 'number' ? this._searchInputEl.selectionEnd : null;

        if (typeof containerEl.replaceChildren === 'function') {
            containerEl.replaceChildren();
        } else {
            containerEl.innerHTML = '';
        }

        const root = document.createElement('div');
        root.className = 'hybrid-craft-view';
        root.setAttribute('data-craft-mode', this.mode);

        // --- COLONNE GAUCHE : RECHERCHE, FILTRE & LISTE DES RECETTES ---
        const listCol = document.createElement('section');
        listCol.className = 'hybrid-craft-list-col';
        listCol.setAttribute('aria-label', 'Catalogue des recettes');

        const toolbar = document.createElement('div');
        toolbar.className = 'hybrid-craft-toolbar';

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.id = 'hybrid-craft-search';
        searchInput.className = 'hybrid-search-input';
        searchInput.value = this.searchQuery;
        searchInput.placeholder = 'Rechercher une recette...';
        searchInput.setAttribute('data-capture-keys', 'true');
        searchInput.setAttribute('aria-label', 'Rechercher une recette');
        searchInput.addEventListener('input', (e) => {
            this.searchQuery = e && e.target ? String(e.target.value || '') : '';
            this._renderListAndDetails();
        });
        searchInput.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            this._notifyDomPointer();
        });
        this._searchInputEl = searchInput;
        toolbar.appendChild(searchInput);

        const craftableToggle = document.createElement('button');
        craftableToggle.type = 'button';
        craftableToggle.className = 'hybrid-btn hybrid-btn-filter' + (this.onlyCraftable ? ' is-active' : '');
        craftableToggle.textContent = 'Fabricables uniquement';
        craftableToggle.setAttribute('aria-pressed', this.onlyCraftable ? 'true' : 'false');
        craftableToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            this._notifyDomPointer();
            this.onlyCraftable = !this.onlyCraftable;
            if (craftableToggle.classList) craftableToggle.classList.toggle('is-active', this.onlyCraftable);
            craftableToggle.setAttribute('aria-pressed', this.onlyCraftable ? 'true' : 'false');
            this._renderListAndDetails();
        });
        toolbar.appendChild(craftableToggle);
        listCol.appendChild(toolbar);

        const listHost = document.createElement('div');
        listHost.className = 'hybrid-craft-list-host';
        this._listHostEl = listHost;
        listCol.appendChild(listHost);
        root.appendChild(listCol);

        // --- COLONNE DROITE : APERÇU, INGRÉDIENTS & QUANTITÉS 1 / 5 / 10 ---
        const detailCol = document.createElement('section');
        detailCol.className = 'hybrid-craft-detail-col';
        detailCol.setAttribute('aria-label', 'Détails et fabrication de la recette');
        this._detailHostEl = detailCol;
        root.appendChild(detailCol);

        containerEl.appendChild(root);

        this._renderListAndDetails();

        if (wasSearchFocused && this._searchInputEl && typeof this._searchInputEl.focus === 'function') {
            this._searchInputEl.focus();
            if (selStart !== null && typeof this._searchInputEl.setSelectionRange === 'function') {
                try {
                    this._searchInputEl.setSelectionRange(selStart, selEnd);
                } catch (_) {}
            }
        }
    }

    _getFilteredRecipes(gs) {
        const all = this._getAvailableRecipes(gs);
        const q = this.searchQuery.trim().toLowerCase();
        return all.filter((r) => {
            if (this.onlyCraftable && this._getMaxCraftable(r, gs) < 1) {
                return false;
            }
            if (q) {
                const nameMatch = String(r.name || '').toLowerCase().includes(q);
                const idMatch = String(r.id || '').toLowerCase().includes(q);
                const resNameMatch = r.result && String(r.result.name || '').toLowerCase().includes(q);
                if (!nameMatch && !idMatch && !resNameMatch) return false;
            }
            return true;
        });
    }

    _renderRecipeList(listHost) {
        if (!listHost) return;
        if (typeof listHost.replaceChildren === 'function') {
            listHost.replaceChildren();
        } else {
            listHost.innerHTML = '';
        }

        const gs = this._getGameState();
        const recipes = this._getFilteredRecipes(gs);

        const listbox = document.createElement('div');
        listbox.className = 'hybrid-craft-listbox';
        listbox.setAttribute('role', 'listbox');
        listbox.setAttribute('aria-label', 'Liste des recettes');

        if (recipes.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'hybrid-empty-state';
            empty.textContent = 'Aucune recette correspondante.';
            listbox.appendChild(empty);
            listHost.appendChild(listbox);
            return;
        }

        if (!recipes.some(r => r.id === this.selectedRecipeId)) {
            this.selectedRecipeId = recipes[0].id;
        }

        const rowRefs = [];

        recipes.forEach((recipe, idx) => {
            const maxCraft = this._getMaxCraftable(recipe, gs);
            const canCraftQty = maxCraft >= this.quantity;
            const isSelected = recipe.id === this.selectedRecipeId;
            const marker = canCraftQty ? '[✓]' : '[!]';

            const row = document.createElement('div');
            row.className = 'hybrid-craft-row' +
                (isSelected ? ' is-selected' : '') +
                (canCraftQty ? ' is-craftable' : ' is-missing');
            row.setAttribute('role', 'option');
            row.setAttribute('data-recipe-id', recipe.id);
            row.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            row.tabIndex = isSelected ? 0 : -1;
            row.setAttribute('aria-label', `${recipe.name}, ${canCraftQty ? 'fabricable' : 'ressources insuffisantes'}, maximum ${maxCraft}`);

            const img = document.createElement('img');
            img.className = 'hybrid-pixel-icon';
            img.src = this._resolveIconPath(recipe.result || recipe.id);
            img.alt = '';
            img.draggable = false;
            row.appendChild(img);

            const textWrap = document.createElement('div');
            textWrap.className = 'hybrid-craft-row-text';
            const nameEl = document.createElement('span');
            nameEl.className = 'hybrid-craft-row-name';
            nameEl.textContent = recipe.name;
            const metaEl = document.createElement('span');
            metaEl.className = 'hybrid-craft-row-meta';
            metaEl.textContent = `${marker} Max: ${maxCraft}`;
            textWrap.appendChild(nameEl);
            textWrap.appendChild(metaEl);
            row.appendChild(textWrap);

            row.addEventListener('click', (e) => {
                e.stopPropagation();
                this._notifyDomPointer();
                this.selectRecipe(recipe.id);
            });

            row.addEventListener('mouseenter', () => {
                if (typeof window !== 'undefined' && window.tooltipManager && typeof window.tooltipManager.buildItemTooltip === 'function' && recipe.result) {
                    this._showTooltipForElement(row, window.tooltipManager.buildItemTooltip(recipe.result, gs));
                }
            });
            row.addEventListener('focusin', () => {
                if (typeof window !== 'undefined' && window.tooltipManager && typeof window.tooltipManager.buildItemTooltip === 'function' && recipe.result) {
                    this._showTooltipForElement(row, window.tooltipManager.buildItemTooltip(recipe.result, gs));
                }
            });
            row.addEventListener('mouseleave', () => this._hideTooltip());
            row.addEventListener('focusout', () => this._hideTooltip());

            row.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const rect = typeof row.getBoundingClientRect === 'function' ? row.getBoundingClientRect() : null;
                const cx = (typeof e.clientX === 'number' && e.clientX > 0) ? e.clientX : (rect ? rect.left + rect.width / 2 : 240);
                const cy = (typeof e.clientY === 'number' && e.clientY > 0) ? e.clientY : (rect ? rect.top + rect.height / 2 : 240);
                this._openRecipeContextMenu(cx, cy, recipe, gs);
            });

            row.addEventListener('keydown', (e) => {
                if (!e) return;
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = typeof row.getBoundingClientRect === 'function' ? row.getBoundingClientRect() : null;
                    this._openRecipeContextMenu(rect ? rect.left + rect.width / 2 : 240, rect ? rect.bottom : 240, recipe, gs);
                    return;
                }
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (this.selectedRecipeId !== recipe.id) {
                        this.selectRecipe(recipe.id);
                    } else {
                        this.craftSelected();
                    }
                    return;
                }
                let nextIdx = null;
                if (e.key === 'ArrowDown') nextIdx = Math.min(recipes.length - 1, idx + 1);
                else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - 1);
                else if (e.key === 'Home') nextIdx = 0;
                else if (e.key === 'End') nextIdx = recipes.length - 1;
                if (nextIdx !== null && recipes[nextIdx]) {
                    e.preventDefault();
                    this.selectedRecipeId = recipes[nextIdx].id;
                    this._renderListAndDetails();
                    const focusTarget = this._listHostEl && typeof this._listHostEl.querySelector === 'function'
                        ? this._listHostEl.querySelector(`[data-recipe-id="${recipes[nextIdx].id}"]`)
                        : null;
                    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
                }
            });

            rowRefs.push(row);
            listbox.appendChild(row);
        });

        listHost.appendChild(listbox);
    }

    _buildComparisonSummary(resItem, gs) {
        if (!resItem || !resItem.slot) return null;
        const eq = (gs && gs.equipment) ? gs.equipment : {};
        const current = eq[resItem.slot] || null;
        if (current && current.id === resItem.id) {
            return { text: '[✓] Actuellement équipé', tone: 'neutral' };
        }
        if (!current) {
            return { text: 'Emplacement libre (▲ bonus direct)', tone: 'up' };
        }
        const atkDiff = (resItem.damageBonus || 0) - (current.damageBonus || 0);
        const defDiff = (resItem.defenseBonus || 0) - (current.defenseBonus || 0);
        const harvDiff = (resItem.harvestBonus || 0) - (current.harvestBonus || 0);
        const parts = [];
        if (atkDiff !== 0) parts.push(`${atkDiff > 0 ? '▲ +' : '▼ '}${atkDiff} ATQ`);
        if (defDiff !== 0) parts.push(`${defDiff > 0 ? '▲ +' : '▼ '}${defDiff} DÉF`);
        if (harvDiff !== 0) parts.push(`${harvDiff > 0 ? '▲ +' : '▼ '}${harvDiff} Réc.`);
        const deltaStr = parts.length > 0 ? parts.join('  ') : '= Stats équivalentes';
        const tone = (atkDiff > 0 || defDiff > 0 || harvDiff > 0) ? 'up' : ((atkDiff < 0 || defDiff < 0 || harvDiff < 0) ? 'down' : 'neutral');
        return { text: `vs ${current.name} : ${deltaStr}`, tone };
    }

    _renderRecipeDetail(detailHost) {
        if (!detailHost) return;
        if (typeof detailHost.replaceChildren === 'function') {
            detailHost.replaceChildren();
        } else {
            detailHost.innerHTML = '';
        }

        const gs = this._getGameState();
        const allRecipes = this._getAvailableRecipes(gs);
        const recipe = allRecipes.find(r => r.id === this.selectedRecipeId) || allRecipes[0] || null;

        if (!recipe) {
            const empty = document.createElement('div');
            empty.className = 'hybrid-empty-state';
            empty.textContent = 'Sélectionnez une recette pour voir son aperçu.';
            detailHost.appendChild(empty);
            return;
        }

        const resItem = recipe.result || { id: recipe.id, name: recipe.name, qty: 1 };
        const maxCraftable = this._getMaxCraftable(recipe, gs);
        const q = this.quantity;

        // 1. Aperçu de l'objet
        const preview = document.createElement('div');
        preview.className = 'hybrid-craft-preview';

        const iconBox = document.createElement('div');
        iconBox.className = 'hybrid-craft-preview-icon';
        const img = document.createElement('img');
        img.className = 'hybrid-pixel-icon hybrid-pixel-icon-lg';
        img.src = this._resolveIconPath(resItem);
        img.alt = resItem.name || recipe.name;
        img.draggable = false;
        iconBox.appendChild(img);
        preview.appendChild(iconBox);

        const previewBody = document.createElement('div');
        previewBody.className = 'hybrid-craft-preview-body';

        const titleRow = document.createElement('div');
        titleRow.className = 'hybrid-craft-preview-header';
        const titleEl = document.createElement('h3');
        titleEl.className = 'hybrid-craft-preview-title';
        titleEl.textContent = resItem.name || recipe.name;
        titleRow.appendChild(titleEl);

        const badge = document.createElement('span');
        badge.className = 'hybrid-badge';
        if (resItem.slot) {
            badge.textContent = CRAFT_SLOT_LABELS[resItem.slot] || resItem.slot;
        } else if (resItem.id === 'potion' || resItem.id === 'food_stew') {
            badge.textContent = 'Consommable';
        } else {
            badge.textContent = 'Objet';
        }
        titleRow.appendChild(badge);
        previewBody.appendChild(titleRow);

        const descStr = this._resolveDescription(resItem);
        if (descStr) {
            const descEl = document.createElement('p');
            descEl.className = 'hybrid-craft-preview-desc';
            descEl.textContent = descStr;
            previewBody.appendChild(descEl);
        }

        // Statistiques & effets
        const statsList = [];
        if (resItem.damageBonus) statsList.push(`+${resItem.damageBonus} ATQ`);
        if (resItem.defenseBonus) statsList.push(`+${resItem.defenseBonus} DÉF`);
        if (resItem.harvestBonus) statsList.push(`+${resItem.harvestBonus} Récolte`);
        if (resItem.id === 'potion') statsList.push('+30 PV');
        if (resItem.id === 'food_stew') statsList.push('+50 PV & +50 END');
        if (resItem.id === 'bridge') statsList.push('Répare un pont');
        if ((resItem.qty || 1) > 1) statsList.push(`Produit ×${resItem.qty}`);

        if (statsList.length > 0) {
            const statsEl = document.createElement('div');
            statsEl.className = 'hybrid-craft-stats';
            statsEl.textContent = statsList.join('  ·  ');
            previewBody.appendChild(statsEl);
        }

        const cmp = this._buildComparisonSummary(resItem, gs);
        if (cmp) {
            const cmpEl = document.createElement('div');
            cmpEl.className = `hybrid-craft-compare is-${cmp.tone}`;
            cmpEl.textContent = cmp.text;
            previewBody.appendChild(cmpEl);
        }

        preview.appendChild(previewBody);
        detailHost.appendChild(preview);

        // 2. Ingrédients requis (mis à l'échelle par quantité q)
        const ingSection = document.createElement('div');
        ingSection.className = 'hybrid-craft-ingredients';
        const ingHeader = document.createElement('h4');
        ingHeader.className = 'hybrid-subsection-title';
        ingHeader.textContent = `Ingrédients requis (pour ×${q})`;
        ingSection.appendChild(ingHeader);

        const ingList = document.createElement('ul');
        ingList.className = 'hybrid-craft-ing-list';

        (recipe.cost || []).forEach((cost) => {
            const required = (cost.qty || 1) * q;
            const owned = this._getOwnedCount(cost.id, gs);
            const ok = owned >= required;

            const li = document.createElement('li');
            li.className = 'hybrid-craft-ing-item ' + (ok ? 'is-ok' : 'is-missing');
            li.setAttribute('data-ingredient-id', cost.id);

            const ingImg = document.createElement('img');
            ingImg.className = 'hybrid-pixel-icon hybrid-pixel-icon-sm';
            ingImg.src = this._resolveIconPath(cost.id);
            ingImg.alt = '';
            ingImg.draggable = false;
            li.appendChild(ingImg);

            const ingName = document.createElement('span');
            ingName.className = 'hybrid-craft-ing-name';
            ingName.textContent = this._resolveResourceName(cost.id, gs);
            li.appendChild(ingName);

            const ingCount = document.createElement('span');
            ingCount.className = 'hybrid-craft-ing-count';
            ingCount.textContent = `${owned} / ${required} ${ok ? '[✓]' : '[!]'}`;
            li.appendChild(ingCount);

            ingList.appendChild(li);
        });
        ingSection.appendChild(ingList);
        detailHost.appendChild(ingSection);

        // 3. Sélecteur de quantité (1, 5, 10) + Max
        const qtyBar = document.createElement('div');
        qtyBar.className = 'hybrid-craft-qty-bar';
        qtyBar.setAttribute('role', 'group');
        qtyBar.setAttribute('aria-label', 'Quantité à fabriquer');

        CRAFT_QUANTITIES.forEach((qtyVal) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const active = this.quantity === qtyVal;
            btn.className = 'hybrid-btn hybrid-btn-qty' + (active ? ' is-active' : '');
            btn.setAttribute('data-craft-qty', String(qtyVal));
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            btn.textContent = `×${qtyVal}`;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this._notifyDomPointer();
                this.setQuantity(qtyVal);
            });
            qtyBar.appendChild(btn);
        });

        const maxBadge = document.createElement('span');
        maxBadge.className = 'hybrid-craft-max';
        maxBadge.textContent = `Max : ${maxCraftable}`;
        qtyBar.appendChild(maxBadge);
        detailHost.appendChild(qtyBar);

        // 4. Boutons d'action
        const actions = document.createElement('div');
        actions.className = 'hybrid-craft-actions';

        const canCraftSelectedQty = maxCraftable >= q;
        const craftBtn = document.createElement('button');
        craftBtn.type = 'button';
        craftBtn.className = 'hybrid-btn hybrid-btn-forest hybrid-craft-submit-btn';
        craftBtn.textContent = `Fabriquer ×${q}`;
        craftBtn.disabled = !canCraftSelectedQty;
        craftBtn.setAttribute('aria-disabled', canCraftSelectedQty ? 'false' : 'true');
        craftBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!canCraftSelectedQty) return;
            this.craftSelected();
        });
        actions.appendChild(craftBtn);

        // Bouton contextuel Équiper si applicable
        const eq = (gs && gs.equipment) ? gs.equipment : {};
        const candidateFromCraft = (this._lastCraftedEquipCandidate && this._lastCraftedEquipCandidate.id === resItem.id)
            ? this._lastCraftedEquipCandidate
            : null;
        const ownedEquippable = (resItem.slot && this._getOwnedCount(resItem.id, gs) > 0 &&
            (!eq[resItem.slot] || eq[resItem.slot].id !== resItem.id))
            ? resItem
            : null;
        const equipTarget = candidateFromCraft || ownedEquippable;
        if (equipTarget) {
            const equipBtn = document.createElement('button');
            equipBtn.type = 'button';
            equipBtn.className = 'hybrid-btn hybrid-btn-wood hybrid-craft-equip-btn';
            equipBtn.textContent = `Équiper ${equipTarget.name}`;
            equipBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this._equipCandidate(equipTarget);
            });
            actions.appendChild(equipBtn);
        }

        detailHost.appendChild(actions);

        if (this._craftFeedback && this._craftFeedback.text) {
            const fb = document.createElement('div');
            fb.className = `hybrid-craft-feedback is-${this._craftFeedback.type || 'info'}`;
            fb.setAttribute('role', 'status');
            fb.textContent = this._craftFeedback.text;
            detailHost.appendChild(fb);
        }
    }
}

const craftingControllerInstance = new CraftingController();

if (typeof window !== 'undefined') {
    window.CraftingController = CraftingController;
    window.craftingController = craftingControllerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CraftingController, craftingController: craftingControllerInstance };
}
