/**
 * src/ui/dom/InventoryController.js
 * Contrôleur DOM de l'inventaire et de l'équipement (Architecture hybride R2) :
 * - Vue split Sac à dos (grille scrollable) + Équipement (4 emplacements) + Zone de dépôt
 * - Indexation stricte sur l'index réel dans gameState.inventory (même sous filtre/recherche)
 * - Double-clic (consommer, équiper, déséquiper)
 * - Glisser-déposer unifié via Pointer Events uniquement (jamais draggable="true") + API programmatique
 * - Infobulles au survol & focus clavier, menu contextuel, accessibilité ARIA complète
 * Compatible Browser (window.InventoryController / window.inventoryController) & Node.js (CommonJS).
 */

const INV_SLOT_DEFS = [
    { slot: 'weapon', label: 'Arme' },
    { slot: 'armor', label: 'Armure' },
    { slot: 'tool', label: 'Outil' },
    { slot: 'accessory', label: 'Accessoire' }
];

const INV_SLOT_LABELS = {
    weapon: 'Arme',
    armor: 'Armure',
    tool: 'Outil',
    accessory: 'Accessoire'
};

const INV_FILTERS = [
    { id: 'all', label: 'Tout' },
    { id: 'resource', label: 'Ress.' },
    { id: 'equip', label: 'Équip.' },
    { id: 'consumable', label: 'Soin' }
];

const INV_CONSUMABLE_IDS = ['potion', 'berry', 'food_stew', 'sword_upgrade'];

const INV_LEGACY_KEY_MAP = {
    wood: 'item_wood',
    stone: 'item_stone',
    potion: 'item_potion',
    bridge: 'item_bridge',
    coins: 'item_coins',
    sword_upgrade: 'item_sword_upgrade',
    trophy: 'item_trophy',
    boss_trophy: 'item_trophy',
    herb: 'item_herb',
    hatchet: 'item_hatchet',
    fiber: 'item_fiber',
    berry: 'item_berry',
    reinforced_staff: 'item_reinforced_staff',
    copper: 'item_copper',
    iron: 'item_iron',
    crystal: 'item_crystal',
    mushroom: 'item_mushroom',
    rare_ore: 'item_rare_ore',
    magic_essence: 'item_magic_essence',
    dagger_iron: 'item_dagger_iron',
    fishing_rod: 'item_fishing_rod',
    food_stew: 'item_food_stew',
    sword_iron: 'equip_icon_sword_iron',
    pickaxe_miner: 'equip_icon_pickaxe_miner',
    armor_leather: 'equip_icon_armor_leather',
    amulet_sun: 'equip_icon_amulet_sun',
    axe_woodcutter: 'equip_icon_axe_woodcutter',
    bow_hunter: 'equip_icon_bow_hunter',
    staff_arcane: 'equip_icon_staff_arcane',
    shield_oak: 'equip_icon_shield_oak',
    helmet_iron: 'equip_icon_helmet_iron',
    boots_traveler: 'equip_icon_boots_traveler',
    cape_crimson: 'equip_icon_cape_crimson',
    bag_adventurer: 'equip_icon_bag_adventurer'
};

const INV_FALLBACK_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='2' fill='%232e1f1a' stroke='%23d4af37' stroke-width='1.5'/%3E%3Crect x='5' y='5' width='6' height='6' fill='%23f5ebd6'/%3E%3C/svg%3E";

class InventoryController {
    constructor() {
        this.filter = 'all';
        this.searchQuery = '';
        this.selectedBagIndex = null;
        this.dragPayload = null;

        this._containerEl = null;
        this._context = {};
        this._bagGridHostEl = null;
        this._equipColHostEl = null;
        this._searchInputEl = null;
        this._dragGhostEl = null;
        this._dragSourceEl = null;
        this._pendingDrag = null;
        this._suppressClickUntil = 0;
        this._pointerListenersBound = false;
        this._boundPointerMove = null;
        this._boundPointerUp = null;
        this._boundPointerCancel = null;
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
        } else if (typeof window !== 'undefined' && window.tooltipManager && typeof window.tooltipManager.show === 'function') {
            const rect = el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
            const x = rect ? rect.left + rect.width / 2 : 300;
            const y = rect ? rect.top + rect.height / 2 : 240;
            window.tooltipManager.show(x, y, payload);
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

    _inferItemSlot(item) {
        if (!item) return null;
        if (item.slot) return item.slot;
        if (item.id === 'hatchet' || item.id === 'pickaxe_miner' || item.id === 'axe_woodcutter' || item.id === 'fishing_rod') return 'tool';
        if (item.id === 'reinforced_staff' || item.id === 'sword_iron' || item.id === 'bow_hunter' || item.id === 'staff_arcane' || item.id === 'dagger_iron') return 'weapon';
        if (item.id === 'armor_leather') return 'armor';
        if (item.id === 'amulet_sun') return 'accessory';
        return null;
    }

    _isConsumable(item) {
        if (!item) return false;
        return INV_CONSUMABLE_IDS.includes(item.id);
    }

    _getItemCategory(item) {
        if (!item) return 'resource';
        if (this._inferItemSlot(item)) return 'equip';
        if (this._isConsumable(item)) return 'consumable';
        return 'resource';
    }

    _resolveIconPath(itemOrKey) {
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.resolveItemIconPath === 'function') {
            return window.hybridUI.resolveItemIconPath(itemOrKey);
        }
        if (!itemOrKey) return INV_FALLBACK_SVG;
        const rawKey = typeof itemOrKey === 'object' ? (itemOrKey.iconKey || itemOrKey.id) : itemOrKey;
        if (!rawKey) return INV_FALLBACK_SVG;

        const manifest = (typeof ASSET_MANIFEST !== 'undefined' && ASSET_MANIFEST)
            ? ASSET_MANIFEST
            : (typeof window !== 'undefined' && window.ASSET_MANIFEST ? window.ASSET_MANIFEST : null);
        const getAssetFn = (typeof getAsset === 'function')
            ? getAsset
            : (typeof window !== 'undefined' && typeof window.getAsset === 'function' ? window.getAsset : null);

        if (getAssetFn) {
            const direct = getAssetFn(rawKey);
            if (direct && direct.path) return direct.path;
        }
        const mappedKey = INV_LEGACY_KEY_MAP[rawKey] || (typeof rawKey === 'string' && rawKey.startsWith('item_') ? rawKey : `item_${rawKey}`);
        if (getAssetFn) {
            const mapped = getAssetFn(mappedKey);
            if (mapped && mapped.path) return mapped.path;
        }
        if (manifest && manifest[mappedKey] && manifest[mappedKey].path) {
            return manifest[mappedKey].path;
        }
        return INV_FALLBACK_SVG;
    }

    _resolveDescription(itemOrKey) {
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.resolveItemDescription === 'function') {
            return window.hybridUI.resolveItemDescription(itemOrKey);
        }
        if (!itemOrKey) return '';
        if (typeof itemOrKey === 'object' && itemOrKey.desc) return itemOrKey.desc;
        const rawKey = typeof itemOrKey === 'object' ? (itemOrKey.iconKey || itemOrKey.id) : itemOrKey;
        const idKey = typeof itemOrKey === 'object' ? itemOrKey.id : itemOrKey;
        const manifest = (typeof ASSET_MANIFEST !== 'undefined' && ASSET_MANIFEST)
            ? ASSET_MANIFEST
            : (typeof window !== 'undefined' && window.ASSET_MANIFEST ? window.ASSET_MANIFEST : null);
        const mappedKey = INV_LEGACY_KEY_MAP[rawKey] || INV_LEGACY_KEY_MAP[idKey] || `item_${idKey}`;
        if (manifest && manifest[mappedKey] && manifest[mappedKey].desc) {
            return manifest[mappedKey].desc;
        }
        return '';
    }

    _buildTooltipPayload(item, gs) {
        if (!item) return null;
        if (typeof window !== 'undefined' && window.tooltipManager && typeof window.tooltipManager.buildItemTooltip === 'function') {
            return window.tooltipManager.buildItemTooltip(item, gs);
        }
        const slot = this._inferItemSlot(item);
        const lines = [];
        if (slot) lines.push(`Type : ${INV_SLOT_LABELS[slot] || slot}`);
        else if (this._isConsumable(item)) lines.push('Type : Consommable');
        else lines.push('Type : Ressource / Objet');

        if (item.damageBonus) lines.push(`Attaque : +${item.damageBonus} ATQ`);
        if (item.defenseBonus) lines.push(`Défense : +${item.defenseBonus} DÉF`);
        if (item.harvestBonus) lines.push(`Récolte : +${item.harvestBonus} rendement`);
        if (item.id === 'potion') lines.push('Effet : Restaure +30 PV');
        else if (item.id === 'berry') lines.push('Effet : Restaure +15 PV');
        else if (item.id === 'food_stew') lines.push('Effet : +50 PV & +50 END');
        else if (item.id === 'sword_upgrade') lines.push('Effet : +4 ATQ permanent');
        return { title: item.name || item.id, lines };
    }

    _getItemSubLabel(item, slot, isEquipped) {
        if (slot) {
            if (isEquipped) return 'Équipé [✓]';
            const parts = [];
            if (item.damageBonus) parts.push(`+${item.damageBonus} ATQ`);
            if (item.defenseBonus) parts.push(`+${item.defenseBonus} DÉF`);
            if (item.harvestBonus) parts.push(`+${item.harvestBonus} Réc.`);
            return parts.length > 0 ? parts.join(' ') : (INV_SLOT_LABELS[slot] || 'Équip.');
        }
        if (item.id === 'potion') return '+30 PV';
        if (item.id === 'berry') return '+15 PV';
        if (item.id === 'food_stew') return '+50 PV/END';
        if (item.id === 'sword_upgrade') return '+4 ATQ perm.';
        return 'Ressource';
    }

    _syncWorldAndHud({ syncLayers = false, hudDirty = true, objectiveDirty = false } = {}) {
        if (syncLayers) {
            const ws = this._getWorldScene();
            if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') {
                ws.player.syncEquipmentLayers();
            }
        }
        const hud = this._getHudScene();
        if (hud) {
            if (hudDirty) hud._hudDirty = true;
            if (objectiveDirty) hud._objectiveDirty = true;
            if (typeof hud.refreshActiveMenu === 'function' && hud.isMenuActive &&
                !(typeof window !== 'undefined' && window.hybridUI && window.hybridUI.isActive())) {
                hud.refreshActiveMenu();
            }
        }
    }

    refresh() {
        if (this._containerEl) {
            this.render(this._containerEl, this._context);
        } else if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.refresh === 'function' && window.hybridUI.isOpen()) {
            window.hybridUI.refresh();
        }
    }

    setFilter(filterId) {
        if (!INV_FILTERS.some(f => f.id === filterId)) return false;
        this.filter = filterId;
        this.refresh();
        return true;
    }

    setSearchQuery(query) {
        this.searchQuery = String(query || '');
        if (this._bagGridHostEl) {
            this._renderBagGrid(this._bagGridHostEl);
        } else {
            this.refresh();
        }
    }

    _bindGlobalPointerListeners() {
        if (this._pointerListenersBound) return;
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

        this._boundPointerMove = (e) => this._handleGlobalPointerMove(e);
        this._boundPointerUp = (e) => this._handleGlobalPointerUp(e);
        this._boundPointerCancel = () => {
            this._pendingDrag = null;
            this.cancelDrag();
        };

        window.addEventListener('pointermove', this._boundPointerMove);
        window.addEventListener('pointerup', this._boundPointerUp);
        window.addEventListener('pointercancel', this._boundPointerCancel);
        this._pointerListenersBound = true;
    }

    _handleGlobalPointerMove(e) {
        if (!e) return;
        const cx = typeof e.clientX === 'number' ? e.clientX : 0;
        const cy = typeof e.clientY === 'number' ? e.clientY : 0;

        if (this._pendingDrag && !this.dragPayload) {
            const dist = Math.hypot(cx - this._pendingDrag.startX, cy - this._pendingDrag.startY);
            if (dist >= 5) {
                const payload = this._pendingDrag.payload;
                this._pendingDrag = null;
                this.startDrag(payload, { clientX: cx, clientY: cy });
            }
            return;
        }

        if (this.dragPayload) {
            this._updateDragGhostPosition(cx, cy);
            this._highlightDropTargetAtPoint(cx, cy);
        }
    }

    _handleGlobalPointerUp(e) {
        const hadPending = Boolean(this._pendingDrag);
        this._pendingDrag = null;

        if (!this.dragPayload) {
            if (hadPending) this._clearDropHighlights();
            return;
        }

        this._suppressClickUntil = Date.now() + 140;
        const cx = e && typeof e.clientX === 'number' ? e.clientX : 0;
        const cy = e && typeof e.clientY === 'number' ? e.clientY : 0;
        const target = this._resolveDropTargetFromPoint(cx, cy);
        if (target) {
            this.handleDrop(target);
        } else {
            this.cancelDrag();
        }
    }

    _getOverlayHost() {
        if (typeof document === 'undefined') return null;
        return document.getElementById('ui-overlay') || document.body || null;
    }

    _updateDragGhostPosition(clientX, clientY) {
        if (!this._dragGhostEl || !this._dragGhostEl.style) return;
        this._dragGhostEl.style.left = `${Math.round(clientX - 18)}px`;
        this._dragGhostEl.style.top = `${Math.round(clientY - 18)}px`;
    }

    _clearDropHighlights() {
        if (!this._containerEl || typeof this._containerEl.querySelectorAll !== 'function') return;
        const targets = this._containerEl.querySelectorAll('.is-drag-over');
        for (let i = 0; i < targets.length; i++) {
            if (targets[i].classList) targets[i].classList.remove('is-drag-over');
        }
    }

    _highlightDropTargetAtPoint(clientX, clientY) {
        this._clearDropHighlights();
        const el = this._findDropElementFromPoint(clientX, clientY);
        if (el && el.classList) {
            el.classList.add('is-drag-over');
        }
    }

    _findDropElementFromPoint(clientX, clientY) {
        if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'function') {
            const hit = document.elementFromPoint(clientX, clientY);
            if (hit && typeof hit.closest === 'function') {
                const closest = hit.closest('[data-drop-kind]');
                if (closest) return closest;
            }
        }
        if (this._containerEl && typeof this._containerEl.querySelectorAll === 'function') {
            const candidates = this._containerEl.querySelectorAll('[data-drop-kind]');
            let best = null;
            let bestArea = Infinity;
            for (let i = 0; i < candidates.length; i++) {
                const node = candidates[i];
                if (!node || typeof node.getBoundingClientRect !== 'function') continue;
                const r = node.getBoundingClientRect();
                if (!r || r.width <= 0 || r.height <= 0) continue;
                if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
                    const area = r.width * r.height;
                    if (area <= bestArea) {
                        bestArea = area;
                        best = node;
                    }
                }
            }
            return best;
        }
        return null;
    }

    _resolveDropTargetFromPoint(clientX, clientY) {
        const el = this._findDropElementFromPoint(clientX, clientY);
        if (!el) return null;
        const kind = el.getAttribute ? el.getAttribute('data-drop-kind') : (el.dataset && el.dataset.dropKind);
        if (!kind) return null;
        if (kind === 'bag') {
            const rawIdx = el.getAttribute ? el.getAttribute('data-bag-index') : (el.dataset && el.dataset.bagIndex);
            const idx = (rawIdx !== null && rawIdx !== undefined && rawIdx !== '') ? Number(rawIdx) : null;
            return Number.isInteger(idx) ? { kind: 'bag', index: idx } : { kind: 'bag' };
        }
        if (kind === 'equip') {
            const slot = el.getAttribute ? el.getAttribute('data-equip-slot') : (el.dataset && el.dataset.equipSlot);
            return { kind: 'equip', slot };
        }
        if (kind === 'discard') {
            return { kind: 'discard' };
        }
        return { kind };
    }

    /**
     * Démarre un glisser-déposer (appelé par Pointer Events ou programmatiquement en test).
     */
    startDrag(payload, coords = {}) {
        if (!payload || !payload.source) return false;
        this.cancelDrag();

        const item = payload.item || null;
        const slot = payload.slot || (item ? this._inferItemSlot(item) : null);
        this.dragPayload = {
            source: payload.source,
            index: Number.isInteger(payload.index) ? payload.index : null,
            slot: slot || null,
            item
        };

        this._hideTooltip();
        this._notifyDomPointer();

        const host = this._getOverlayHost();
        if (host && typeof document !== 'undefined' && typeof document.createElement === 'function') {
            const ghost = document.createElement('div');
            ghost.className = 'hybrid-drag-ghost';
            ghost.setAttribute('aria-hidden', 'true');

            const img = document.createElement('img');
            img.className = 'hybrid-pixel-icon';
            img.src = this._resolveIconPath(item || slot);
            img.alt = '';
            img.draggable = false;
            ghost.appendChild(img);

            if (item && item.name) {
                const lbl = document.createElement('span');
                lbl.className = 'hybrid-drag-ghost-label';
                lbl.textContent = item.name;
                ghost.appendChild(lbl);
            }

            host.appendChild(ghost);
            this._dragGhostEl = ghost;
            const cx = typeof coords.clientX === 'number' ? coords.clientX : (typeof coords.x === 'number' ? coords.x : 0);
            const cy = typeof coords.clientY === 'number' ? coords.clientY : (typeof coords.y === 'number' ? coords.y : 0);
            this._updateDragGhostPosition(cx, cy);
        }

        if (this._containerEl && this._containerEl.classList) {
            this._containerEl.classList.add('is-dragging');
        }
        let sourceEl = payload.sourceEl || null;
        if (!sourceEl && this._containerEl && typeof this._containerEl.querySelector === 'function') {
            if (payload.source === 'bag' && Number.isInteger(payload.index)) {
                sourceEl = this._containerEl.querySelector(`[data-bag-index="${payload.index}"]`);
            } else if (payload.source === 'equip' && slot) {
                sourceEl = this._containerEl.querySelector(`[data-equip-slot="${slot}"]`);
            }
        }
        if (sourceEl && sourceEl.classList) {
            sourceEl.classList.add('is-dragging');
            this._dragSourceEl = sourceEl;
        }
        return true;
    }

    cancelDrag() {
        this.dragPayload = null;
        this._pendingDrag = null;
        if (this._dragGhostEl && this._dragGhostEl.parentNode) {
            this._dragGhostEl.parentNode.removeChild(this._dragGhostEl);
        }
        this._dragGhostEl = null;
        if (this._dragSourceEl && this._dragSourceEl.classList) {
            this._dragSourceEl.classList.remove('is-dragging');
        }
        this._dragSourceEl = null;
        this._clearDropHighlights();
        if (this._containerEl) {
            if (this._containerEl.classList) {
                this._containerEl.classList.remove('is-dragging');
            }
            if (typeof this._containerEl.querySelectorAll === 'function') {
                const draggingEls = this._containerEl.querySelectorAll('.is-dragging');
                for (let i = 0; i < draggingEls.length; i++) {
                    if (draggingEls[i].classList) draggingEls[i].classList.remove('is-dragging');
                }
            }
        }
    }

    /**
     * Traite un dépôt sur une cible ('bag' | 'equip' | 'discard').
     */
    handleDrop(target) {
        const drag = this.dragPayload;
        this.cancelDrag();
        if (!drag || !target || !target.kind) return false;

        const gs = this._getGameState();
        if (!gs) return false;

        this._notifyDomPointer();

        // 1. Sac -> Sac (réordonnancement réel)
        if (drag.source === 'bag' && target.kind === 'bag') {
            const fromIdx = drag.index;
            const toIdx = target.index;
            if (!Number.isInteger(fromIdx) || !Number.isInteger(toIdx) || fromIdx === toIdx) {
                return false;
            }
            let ok = false;
            if (typeof gs.reorderInventory === 'function') {
                ok = gs.reorderInventory(fromIdx, toIdx);
            } else if (Array.isArray(gs.inventory) && fromIdx >= 0 && toIdx >= 0 && fromIdx < gs.inventory.length && toIdx < gs.inventory.length) {
                const moved = gs.inventory.splice(fromIdx, 1)[0];
                gs.inventory.splice(toIdx, 0, moved);
                if (typeof gs.save === 'function') gs.save();
                ok = true;
            }
            if (ok) {
                this.selectedBagIndex = toIdx;
                this._playSfx('collect');
                this._syncWorldAndHud({ syncLayers: false, hudDirty: true, objectiveDirty: false });
                this._announce(`Objet déplacé à l'emplacement ${toIdx + 1}.`);
                this.refresh();
            }
            return ok;
        }

        // 2. Sac -> Équipement
        if (drag.source === 'bag' && target.kind === 'equip') {
            const invItem = (Number.isInteger(drag.index) && Array.isArray(gs.inventory))
                ? gs.inventory[drag.index]
                : null;
            const item = drag.item || invItem;
            if (!item) return false;

            const itemSlot = drag.slot || this._inferItemSlot(item);
            if (!itemSlot || itemSlot !== target.slot) {
                this._playSfx('hit');
                const expectedLabel = itemSlot ? (INV_SLOT_LABELS[itemSlot] || itemSlot) : 'aucun (non équipable)';
                const errMsg = itemSlot
                    ? `Cet objet va dans l'emplacement : ${itemSlot}.`
                    : `${item.name} ne peut pas être équipé.`;
                this._notify(errMsg, 'error', 1800);
                this._announce(itemSlot ? `Emplacement incompatible. Emplacement attendu : ${expectedLabel}.` : errMsg);
                return false;
            }

            const ok = typeof gs.equipItem === 'function' ? gs.equipItem(item.id, target.slot) : false;
            if (ok) {
                if (target.slot === 'weapon' && gs.tutorialState) {
                    gs.tutorialState.attackRevealed = true;
                }
                this._playSfx('collect');
                this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true });
                this._notify(`${item.name} équipé !`, 'success', 1600);
                this._announce(`${item.name} équipé dans ${INV_SLOT_LABELS[target.slot] || target.slot}.`);
                this.refresh();
            }
            return ok;
        }

        // 3. Équipement -> Sac (déséquiper)
        if (drag.source === 'equip' && target.kind === 'bag') {
            if (!drag.slot || typeof gs.unequipItem !== 'function') return false;
            const itemName = (drag.item && drag.item.name) || 'Objet';
            const ok = gs.unequipItem(drag.slot);
            if (ok) {
                this._playSfx('collect');
                this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true });
                this._notify(`${itemName} remis dans le sac.`, 'info', 1400);
                this._announce(`${itemName} déséquipé et remis dans le sac.`);
                this.refresh();
            }
            return ok;
        }

        // 4. Sac -> Zone de dépôt (jeter 1 unité)
        if (drag.source === 'bag' && target.kind === 'discard') {
            const invItem = (Number.isInteger(drag.index) && Array.isArray(gs.inventory))
                ? gs.inventory[drag.index]
                : null;
            const item = drag.item || invItem;
            if (!item) return false;
            return this._dropSingleItem(item);
        }

        return false;
    }

    _dropSingleItem(item) {
        const gs = this._getGameState();
        if (!gs || !item) return false;
        let ok = false;
        if (typeof gs.dropItem === 'function') {
            ok = gs.dropItem(item.id, 1);
        } else if (typeof gs.removeItem === 'function') {
            ok = gs.removeItem(item.id, 1);
            if (ok && gs.getItemCount && gs.getItemCount(item.id) <= 0 && gs.equipment) {
                ['weapon', 'armor', 'tool', 'accessory'].forEach(s => {
                    if (gs.equipment[s] && gs.equipment[s].id === item.id && typeof gs.unequipItem === 'function') {
                        gs.unequipItem(s);
                    }
                });
            }
        }
        if (ok) {
            this._playSfx('collect');
            this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true });
            this._notify(`1 × ${item.name} jeté du sac.`, 'info', 1400);
            this._announce(`1 ${item.name} retiré du sac.`);
            this.refresh();
        } else {
            this._playSfx('hit');
        }
        return ok;
    }

    /**
     * Double-clic sur un objet du sac : utilise un consommable, ou équipe/déséquipe un équipable.
     */
    handleItemDoubleClick(item, realIndex = null) {
        const gs = this._getGameState();
        if (!gs || !item) return false;

        this._notifyDomPointer();
        const targetItem = (Number.isInteger(realIndex) && Array.isArray(gs.inventory) && gs.inventory[realIndex])
            ? gs.inventory[realIndex]
            : item;

        // 1. Consommables
        if (this._isConsumable(targetItem)) {
            const ok = typeof gs.useItem === 'function' ? gs.useItem(targetItem.id) : false;
            if (ok) {
                this._playSfx('collect');
                const msg = targetItem.id === 'berry'
                    ? 'Baie sauvage utilisée (+15 PV) !'
                    : (targetItem.id === 'food_stew'
                        ? 'Ragoût du Voyageur consommé (+50 PV/END) !'
                        : (targetItem.id === 'sword_upgrade'
                            ? 'Pierre à Aiguiser utilisée (+4 ATQ permanent) !'
                            : 'Potion de Soin utilisée (+30 PV) !'));
                this._notify(msg, 'success', 1500);
                this._announce(msg);
                this._syncWorldAndHud({ syncLayers: false, hudDirty: true, objectiveDirty: true });
                this.refresh();
            } else {
                this._playSfx('hit');
            }
            return ok;
        }

        // 2. Équipables
        const slot = this._inferItemSlot(targetItem);
        if (!slot) return false;

        const eq = gs.equipment || {};
        const isEquipped = Boolean(eq[slot] && eq[slot].id === targetItem.id);

        if (isEquipped) {
            const ok = typeof gs.unequipItem === 'function' ? gs.unequipItem(slot) : false;
            if (ok) {
                this._playSfx('collect');
                this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true });
                this._notify(`${targetItem.name} déséquipé.`, 'info', 1400);
                this._announce(`${targetItem.name} déséquipé.`);
                this.refresh();
            }
            return ok;
        }

        const ok = typeof gs.equipItem === 'function' ? gs.equipItem(targetItem.id, slot) : false;
        if (ok) {
            if (slot === 'weapon' && gs.tutorialState) {
                gs.tutorialState.attackRevealed = true;
            }
            this._playSfx('collect');
            this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true });
            this._notify(`${targetItem.name} équipé !`, 'success', 1500);
            this._announce(`${targetItem.name} équipé dans ${INV_SLOT_LABELS[slot] || slot}.`);
            this.refresh();
        }
        return ok;
    }

    handleEquipSlotDoubleClick(slot) {
        const gs = this._getGameState();
        if (!gs || !slot || !gs.equipment || !gs.equipment[slot]) return false;
        const equipped = gs.equipment[slot];
        this._notifyDomPointer();
        const ok = typeof gs.unequipItem === 'function' ? gs.unequipItem(slot) : false;
        if (ok) {
            this._playSfx('collect');
            this._syncWorldAndHud({ syncLayers: true, hudDirty: true, objectiveDirty: true });
            this._notify(`${equipped.name} remis dans le sac.`, 'info', 1400);
            this._announce(`${equipped.name} déséquipé.`);
            this.refresh();
        }
        return ok;
    }

    _openBagItemContextMenu(clientX, clientY, item, realIndex, slot, isEquipped) {
        const gs = this._getGameState();
        if (!gs || !item) return;
        const opts = [];

        if (this._isConsumable(item)) {
            opts.push({
                label: 'Utiliser',
                variant: 'forest',
                onClick: () => this.handleItemDoubleClick(item, realIndex)
            });
        }
        if (slot) {
            if (isEquipped) {
                opts.push({
                    label: 'Déséquiper',
                    onClick: () => this.handleItemDoubleClick(item, realIndex)
                });
            } else {
                opts.push({
                    label: 'Équiper',
                    variant: 'forest',
                    onClick: () => this.handleItemDoubleClick(item, realIndex)
                });
            }
        }
        opts.push({
            label: 'Examiner',
            onClick: () => {
                const desc = this._resolveDescription(item) || `${item.name} (x${item.qty})`;
                this._notify(`${item.name} : ${desc}`, 'info', 2400);
                this._announce(`${item.name} : ${desc}`);
            }
        });
        opts.push({
            label: 'Jeter 1',
            variant: 'danger',
            onClick: () => this._dropSingleItem(item)
        });

        this._openContextMenu(clientX, clientY, opts);
    }

    _openEquipSlotContextMenu(clientX, clientY, slot, equipped) {
        if (!equipped) return;
        this._openContextMenu(clientX, clientY, [
            {
                label: 'Déséquiper',
                onClick: () => this.handleEquipSlotDoubleClick(slot)
            },
            {
                label: 'Examiner',
                onClick: () => {
                    const desc = this._resolveDescription(equipped) || equipped.name;
                    this._notify(`${equipped.name} : ${desc}`, 'info', 2400);
                    this._announce(`${equipped.name} : ${desc}`);
                }
            }
        ]);
    }

    render(containerEl, context = {}) {
        if (!containerEl) return;
        this._containerEl = containerEl;
        this._context = context || {};
        this._bindGlobalPointerListeners();

        // Préserver le focus/curseur de recherche si le re-rendu complet survient pendant la saisie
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
        root.className = 'hybrid-inventory-view';
        root.addEventListener('dragstart', (e) => e.preventDefault());

        // --- COLONNE GAUCHE : SAC À DOS ---
        const bagCol = document.createElement('section');
        bagCol.className = 'hybrid-inv-bag-col';
        bagCol.setAttribute('aria-label', 'Sac à dos');

        const toolbar = document.createElement('div');
        toolbar.className = 'hybrid-inv-toolbar';

        const filterGroup = document.createElement('div');
        filterGroup.className = 'hybrid-filter-group';
        filterGroup.setAttribute('role', 'group');
        filterGroup.setAttribute('aria-label', 'Filtres de catégorie');

        INV_FILTERS.forEach((f) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'hybrid-btn hybrid-btn-filter' + (this.filter === f.id ? ' is-active' : '');
            btn.textContent = f.label;
            btn.setAttribute('aria-pressed', this.filter === f.id ? 'true' : 'false');
            btn.dataset.filter = f.id;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this._notifyDomPointer();
                this.filter = f.id;
                // Mettre à jour les boutons sans détruire la recherche
                const allFilterBtns = filterGroup.querySelectorAll('.hybrid-btn-filter');
                for (let i = 0; i < allFilterBtns.length; i++) {
                    const b = allFilterBtns[i];
                    const active = b.dataset.filter === this.filter;
                    if (b.classList) b.classList.toggle('is-active', active);
                    b.setAttribute('aria-pressed', active ? 'true' : 'false');
                }
                this._renderBagGrid(gridHost);
            });
            filterGroup.appendChild(btn);
        });
        toolbar.appendChild(filterGroup);

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.id = 'hybrid-inv-search';
        searchInput.className = 'hybrid-search-input';
        searchInput.value = this.searchQuery;
        searchInput.placeholder = 'Rechercher...';
        searchInput.setAttribute('data-capture-keys', 'true');
        searchInput.setAttribute('aria-label', 'Rechercher dans le sac à dos');
        searchInput.addEventListener('input', (e) => {
            this.searchQuery = e && e.target ? String(e.target.value || '') : '';
            this._renderBagGrid(gridHost);
        });
        searchInput.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            this._notifyDomPointer();
        });
        this._searchInputEl = searchInput;
        toolbar.appendChild(searchInput);
        bagCol.appendChild(toolbar);

        const gridHost = document.createElement('div');
        gridHost.className = 'hybrid-inv-grid-host';
        gridHost.setAttribute('data-drop-kind', 'bag');
        this._bagGridHostEl = gridHost;
        this._renderBagGrid(gridHost);
        bagCol.appendChild(gridHost);

        // Barre rapide de soin (parité 100% souris)
        const gs = this._getGameState();
        const potQty = gs && typeof gs.getItemCount === 'function' ? gs.getItemCount('potion') : 0;
        const berryQty = gs && typeof gs.getItemCount === 'function' ? gs.getItemCount('berry') : 0;
        const quickHealBar = document.createElement('div');
        quickHealBar.className = 'hybrid-inv-quick-heal';

        const btnPot = document.createElement('button');
        btnPot.type = 'button';
        btnPot.className = 'hybrid-btn hybrid-btn-forest';
        btnPot.textContent = `Potion +30 PV (×${potQty})`;
        btnPot.disabled = potQty <= 0;
        btnPot.setAttribute('aria-disabled', potQty <= 0 ? 'true' : 'false');
        btnPot.addEventListener('click', (e) => {
            e.stopPropagation();
            if (potQty > 0) this.handleItemDoubleClick({ id: 'potion', name: 'Potion de Soin' });
        });

        const btnBerry = document.createElement('button');
        btnBerry.type = 'button';
        btnBerry.className = 'hybrid-btn hybrid-btn-forest';
        btnBerry.textContent = `Baie +15 PV (×${berryQty})`;
        btnBerry.disabled = berryQty <= 0;
        btnBerry.setAttribute('aria-disabled', berryQty <= 0 ? 'true' : 'false');
        btnBerry.addEventListener('click', (e) => {
            e.stopPropagation();
            if (berryQty > 0) this.handleItemDoubleClick({ id: 'berry', name: 'Baie sauvage' });
        });

        quickHealBar.appendChild(btnPot);
        quickHealBar.appendChild(btnBerry);
        bagCol.appendChild(quickHealBar);
        root.appendChild(bagCol);

        // --- COLONNE DROITE : ÉQUIPEMENT, STATS & ZONE DE DÉPÔT ---
        const equipCol = document.createElement('aside');
        equipCol.className = 'hybrid-inv-equip-col';
        equipCol.setAttribute('aria-label', 'Équipement et statistiques');
        this._equipColHostEl = equipCol;
        this._renderEquipColumn(equipCol);
        root.appendChild(equipCol);

        containerEl.appendChild(root);

        if (wasSearchFocused && this._searchInputEl && typeof this._searchInputEl.focus === 'function') {
            this._searchInputEl.focus();
            if (selStart !== null && typeof this._searchInputEl.setSelectionRange === 'function') {
                try {
                    this._searchInputEl.setSelectionRange(selStart, selEnd);
                } catch (_) {}
            }
        }
    }

    _renderBagGrid(gridHost) {
        if (!gridHost) return;
        if (typeof gridHost.replaceChildren === 'function') {
            gridHost.replaceChildren();
        } else {
            gridHost.innerHTML = '';
        }

        const gs = this._getGameState();
        const eq = (gs && gs.equipment) ? gs.equipment : {};
        const rawInv = (gs && Array.isArray(gs.inventory)) ? gs.inventory : [];
        const q = this.searchQuery.trim().toLowerCase();

        // Associer CHAQUE objet à son index réel dans gameState.inventory AVANT tout filtrage
        const filteredEntries = [];
        for (let realIndex = 0; realIndex < rawInv.length; realIndex++) {
            const item = rawInv[realIndex];
            if (!item) continue;
            if (this.filter !== 'all' && this._getItemCategory(item) !== this.filter) {
                continue;
            }
            if (q) {
                const nameMatch = String(item.name || '').toLowerCase().includes(q);
                const idMatch = String(item.id || '').toLowerCase().includes(q);
                const descMatch = this._resolveDescription(item).toLowerCase().includes(q);
                if (!nameMatch && !idMatch && !descMatch) continue;
            }
            filteredEntries.push({ item, realIndex });
        }

        const grid = document.createElement('div');
        grid.className = 'hybrid-inv-grid';
        grid.setAttribute('role', 'grid');
        grid.setAttribute('aria-label', 'Objets du sac à dos');
        grid.setAttribute('data-drop-kind', 'bag');

        if (filteredEntries.length === 0) {
            const emptyEl = document.createElement('div');
            emptyEl.className = 'hybrid-empty-state';
            emptyEl.textContent = q
                ? `Aucun objet trouvé pour "${this.searchQuery.trim()}".`
                : 'Aucun objet dans cette catégorie.';
            grid.appendChild(emptyEl);
            gridHost.appendChild(grid);
            return;
        }

        const cellRefs = [];

        filteredEntries.forEach(({ item, realIndex }, visualIdx) => {
            const slot = this._inferItemSlot(item);
            const isEquipped = Boolean(slot && eq[slot] && eq[slot].id === item.id);
            const isSelected = this.selectedBagIndex === realIndex;

            const cell = document.createElement('div');
            cell.className = 'hybrid-inv-cell' +
                (isEquipped ? ' is-equipped' : '') +
                (isSelected ? ' is-selected' : '');
            cell.setAttribute('role', 'gridcell');
            cell.setAttribute('data-drop-kind', 'bag');
            cell.setAttribute('data-bag-index', String(realIndex));
            cell.setAttribute('data-item-id', String(item.id));
            cell.tabIndex = (isSelected || (this.selectedBagIndex === null && visualIdx === 0)) ? 0 : -1;

            const slotLabel = slot ? (INV_SLOT_LABELS[slot] || slot) : '';
            const ariaParts = [
                `${item.name || item.id}`,
                `quantité ${item.qty || 1}`,
                isEquipped ? 'équipé' : (slotLabel ? `emplacement ${slotLabel}` : (this._isConsumable(item) ? 'consommable' : 'ressource'))
            ];
            cell.setAttribute('aria-label', ariaParts.join(', '));
            cell.setAttribute('aria-selected', isSelected ? 'true' : 'false');

            const iconWrap = document.createElement('div');
            iconWrap.className = 'hybrid-inv-cell-icon-wrap';
            const img = document.createElement('img');
            img.className = 'hybrid-pixel-icon';
            img.src = this._resolveIconPath(item);
            img.alt = '';
            img.draggable = false;
            iconWrap.appendChild(img);

            const qtyBadge = document.createElement('span');
            qtyBadge.className = 'hybrid-inv-qty';
            qtyBadge.textContent = `×${item.qty || 1}`;
            iconWrap.appendChild(qtyBadge);
            cell.appendChild(iconWrap);

            const meta = document.createElement('div');
            meta.className = 'hybrid-inv-cell-meta';
            const nameEl = document.createElement('span');
            nameEl.className = 'hybrid-inv-cell-name';
            nameEl.textContent = item.name || item.id;
            const subEl = document.createElement('span');
            subEl.className = 'hybrid-inv-cell-sub';
            subEl.textContent = this._getItemSubLabel(item, slot, isEquipped);
            meta.appendChild(nameEl);
            meta.appendChild(subEl);
            cell.appendChild(meta);

            if (slot || this._isConsumable(item)) {
                const actionBtn = document.createElement('button');
                actionBtn.type = 'button';
                actionBtn.className = 'hybrid-btn hybrid-btn-mini ' + (isEquipped ? 'hybrid-btn-wood' : 'hybrid-btn-forest');
                actionBtn.textContent = slot ? (isEquipped ? 'Retirer' : 'Équiper') : 'Utiliser';
                actionBtn.setAttribute('aria-label', `${actionBtn.textContent} ${item.name || item.id}`);
                actionBtn.addEventListener('pointerdown', (e) => {
                    e.stopPropagation();
                    this._notifyDomPointer();
                });
                actionBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.handleItemDoubleClick(item, realIndex);
                });
                cell.appendChild(actionBtn);
            }

            // Interactions souris, pointeur, focus, tooltip, contextmenu, clavier
            cell.addEventListener('pointerdown', (e) => {
                if (e.button !== undefined && e.button !== 0) return;
                this._notifyDomPointer();
                this._pendingDrag = {
                    startX: typeof e.clientX === 'number' ? e.clientX : 0,
                    startY: typeof e.clientY === 'number' ? e.clientY : 0,
                    payload: { source: 'bag', index: realIndex, slot, item, sourceEl: cell }
                };
            });

            cell.addEventListener('click', (e) => {
                e.stopPropagation();
                if (Date.now() < this._suppressClickUntil) return;
                this._notifyDomPointer();
                this.selectedBagIndex = realIndex;
                cellRefs.forEach(c => {
                    const sel = Number(c.getAttribute('data-bag-index')) === realIndex;
                    if (c.classList) c.classList.toggle('is-selected', sel);
                    c.tabIndex = sel ? 0 : -1;
                    c.setAttribute('aria-selected', sel ? 'true' : 'false');
                });
            });

            cell.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                this.handleItemDoubleClick(item, realIndex);
            });

            cell.addEventListener('mouseenter', () => {
                this._showTooltipForElement(cell, this._buildTooltipPayload(item, gs));
            });
            cell.addEventListener('focusin', () => {
                this.selectedBagIndex = realIndex;
                this._showTooltipForElement(cell, this._buildTooltipPayload(item, gs));
            });
            cell.addEventListener('mouseleave', () => this._hideTooltip());
            cell.addEventListener('focusout', () => this._hideTooltip());

            cell.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const rect = typeof cell.getBoundingClientRect === 'function' ? cell.getBoundingClientRect() : null;
                const cx = (typeof e.clientX === 'number' && e.clientX > 0) ? e.clientX : (rect ? rect.left + rect.width / 2 : 240);
                const cy = (typeof e.clientY === 'number' && e.clientY > 0) ? e.clientY : (rect ? rect.top + rect.height / 2 : 240);
                this._openBagItemContextMenu(cx, cy, item, realIndex, slot, isEquipped);
            });

            cell.addEventListener('keydown', (e) => {
                if (!e) return;
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = typeof cell.getBoundingClientRect === 'function' ? cell.getBoundingClientRect() : null;
                    const cx = rect ? rect.left + rect.width / 2 : 240;
                    const cy = rect ? rect.bottom : 240;
                    this._openBagItemContextMenu(cx, cy, item, realIndex, slot, isEquipped);
                    return;
                }
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.handleItemDoubleClick(item, realIndex);
                    return;
                }
                let nextIdx = null;
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = Math.min(cellRefs.length - 1, visualIdx + 1);
                else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = Math.max(0, visualIdx - 1);
                else if (e.key === 'Home') nextIdx = 0;
                else if (e.key === 'End') nextIdx = cellRefs.length - 1;
                if (nextIdx !== null && cellRefs[nextIdx]) {
                    e.preventDefault();
                    cellRefs.forEach((c, idx) => { c.tabIndex = idx === nextIdx ? 0 : -1; });
                    if (typeof cellRefs[nextIdx].focus === 'function') cellRefs[nextIdx].focus();
                }
            });

            cellRefs.push(cell);
            grid.appendChild(cell);
        });

        gridHost.appendChild(grid);
    }

    _renderEquipColumn(equipCol) {
        if (!equipCol) return;
        const gs = this._getGameState();
        const eq = (gs && gs.equipment) ? gs.equipment : {};

        const header = document.createElement('h3');
        header.className = 'hybrid-section-title';
        header.textContent = 'ÉQUIPEMENT';
        equipCol.appendChild(header);

        const slotList = document.createElement('div');
        slotList.className = 'hybrid-equip-slots';

        INV_SLOT_DEFS.forEach((sd) => {
            const equipped = eq[sd.slot] || null;
            const slotEl = document.createElement('div');
            slotEl.className = 'hybrid-equip-slot' + (equipped ? ' is-occupied' : ' is-empty');
            slotEl.setAttribute('role', 'button');
            slotEl.setAttribute('tabindex', '0');
            slotEl.setAttribute('data-drop-kind', 'equip');
            slotEl.setAttribute('data-equip-slot', sd.slot);
            slotEl.setAttribute('aria-label', `Emplacement ${sd.label} : ${equipped ? equipped.name : 'Vide'}`);

            const iconBox = document.createElement('div');
            iconBox.className = 'hybrid-equip-slot-icon';
            if (equipped) {
                const img = document.createElement('img');
                img.className = 'hybrid-pixel-icon';
                img.src = this._resolveIconPath(equipped);
                img.alt = '';
                img.draggable = false;
                iconBox.appendChild(img);
            } else {
                const ph = document.createElement('span');
                ph.className = 'hybrid-equip-placeholder';
                ph.textContent = '+';
                iconBox.appendChild(ph);
            }
            slotEl.appendChild(iconBox);

            const info = document.createElement('div');
            info.className = 'hybrid-equip-slot-info';
            const lbl = document.createElement('span');
            lbl.className = 'hybrid-equip-slot-label';
            lbl.textContent = sd.label;
            const val = document.createElement('span');
            val.className = 'hybrid-equip-slot-value';
            val.textContent = equipped ? equipped.name : '(Vide — glisser ici)';
            info.appendChild(lbl);
            info.appendChild(val);
            slotEl.appendChild(info);

            if (equipped) {
                slotEl.addEventListener('pointerdown', (e) => {
                    if (e.button !== undefined && e.button !== 0) return;
                    this._notifyDomPointer();
                    this._pendingDrag = {
                        startX: typeof e.clientX === 'number' ? e.clientX : 0,
                        startY: typeof e.clientY === 'number' ? e.clientY : 0,
                        payload: { source: 'equip', slot: sd.slot, item: equipped, sourceEl: slotEl }
                    };
                });
                slotEl.addEventListener('dblclick', (e) => {
                    e.stopPropagation();
                    this.handleEquipSlotDoubleClick(sd.slot);
                });
                slotEl.addEventListener('mouseenter', () => {
                    this._showTooltipForElement(slotEl, this._buildTooltipPayload(equipped, gs));
                });
                slotEl.addEventListener('focusin', () => {
                    this._showTooltipForElement(slotEl, this._buildTooltipPayload(equipped, gs));
                });
                slotEl.addEventListener('mouseleave', () => this._hideTooltip());
                slotEl.addEventListener('focusout', () => this._hideTooltip());
                slotEl.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = typeof slotEl.getBoundingClientRect === 'function' ? slotEl.getBoundingClientRect() : null;
                    const cx = (typeof e.clientX === 'number' && e.clientX > 0) ? e.clientX : (rect ? rect.left + rect.width / 2 : 520);
                    const cy = (typeof e.clientY === 'number' && e.clientY > 0) ? e.clientY : (rect ? rect.top + rect.height / 2 : 240);
                    this._openEquipSlotContextMenu(cx, cy, sd.slot, equipped);
                });
                slotEl.addEventListener('keydown', (e) => {
                    if (!e) return;
                    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                        e.preventDefault();
                        e.stopPropagation();
                        const rect = typeof slotEl.getBoundingClientRect === 'function' ? slotEl.getBoundingClientRect() : null;
                        this._openEquipSlotContextMenu(rect ? rect.left + rect.width / 2 : 520, rect ? rect.bottom : 240, sd.slot, equipped);
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.handleEquipSlotDoubleClick(sd.slot);
                    }
                });
            }

            slotList.appendChild(slotEl);
        });
        equipCol.appendChild(slotList);

        // Stats effectives
        const effDmg = gs && typeof gs.getEffectiveDamage === 'function' ? gs.getEffectiveDamage() : (gs && gs.player ? (gs.player.damage || 20) : 20);
        const effDef = gs && typeof gs.getEffectiveDefense === 'function' ? gs.getEffectiveDefense() : 0;
        const p = (gs && gs.player) ? gs.player : { gold: 0, level: 1, hp: 100, maxHp: 100, mp: 50, maxMp: 50 };

        const statsBox = document.createElement('div');
        statsBox.className = 'hybrid-inv-stats';
        statsBox.setAttribute('aria-label', 'Statistiques effectives');

        const statPairs = [
            ['ATQ', String(effDmg)],
            ['DÉF', String(effDef)],
            ['Or', `${p.gold || 0} G`],
            ['Niveau', String(p.level || 1)],
            ['PV', `${p.hp || 0}/${p.maxHp || 100}`],
            ['PM', `${p.mp || 0}/${p.maxMp || 50}`]
        ];
        statPairs.forEach(([k, v]) => {
            const row = document.createElement('div');
            row.className = 'hybrid-stat-pill';
            const kEl = document.createElement('span');
            kEl.className = 'hybrid-stat-key';
            kEl.textContent = k;
            const vEl = document.createElement('span');
            vEl.className = 'hybrid-stat-val';
            vEl.textContent = v;
            row.appendChild(kEl);
            row.appendChild(vEl);
            statsBox.appendChild(row);
        });
        equipCol.appendChild(statsBox);

        // Zone de dépôt / suppression (1 unité)
        const discardZone = document.createElement('div');
        discardZone.className = 'hybrid-discard-zone';
        discardZone.setAttribute('data-drop-kind', 'discard');
        discardZone.setAttribute('role', 'region');
        discardZone.setAttribute('aria-label', 'Zone de dépôt : glisser un objet ici pour en jeter une unité');
        discardZone.textContent = 'Déposer ici pour jeter (×1)';
        equipCol.appendChild(discardZone);
    }
}

const inventoryControllerInstance = new InventoryController();

if (typeof window !== 'undefined') {
    window.InventoryController = InventoryController;
    window.inventoryController = inventoryControllerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { InventoryController, inventoryController: inventoryControllerInstance };
}
