/**
 * src/ui/dom/HybridUIManager.js
 * Shell DOM principal de l'architecture hybride Phaser / HTML-CSS pour Toya Adventure's.
 * - Monte #ui-overlay au-dessus du <canvas> sans altérer le rendu pixel-art 800x600
 * - Conversions bidirectionnelles phaserToViewport / viewportToPhaser & hit-test isPointerOverDomUI
 * - Résolution d'icônes & descriptions avec fallback SVG inline (zéro 404)
 * - Piège de focus Tab/Shift+Tab, restauration du focus, annonces ARIA window.announce()
 * - Délégation INVENTAIRE -> InventoryController, CRAFTING/WORKBENCH -> CraftingController
 * - Rendus riches scrollables pour QUETES, TALENTS, PERSONNAGE, CARTE, OPTIONS, SHOP, PAUSE
 * Compatible Browser (window.HybridUIManager / window.hybridUI) & Node.js (CommonJS).
 */

const HYBRID_ITEM_KEY_MAP = {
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
    axe_woodcutter: 'equip_icon_axe_woodcutter',
    pickaxe_miner: 'equip_icon_pickaxe_miner',
    bow_hunter: 'equip_icon_bow_hunter',
    staff_arcane: 'equip_icon_staff_arcane',
    shield_oak: 'equip_icon_shield_oak',
    helmet_iron: 'equip_icon_helmet_iron',
    armor_leather: 'equip_icon_armor_leather',
    boots_traveler: 'equip_icon_boots_traveler',
    cape_crimson: 'equip_icon_cape_crimson',
    bag_adventurer: 'equip_icon_bag_adventurer',
    amulet_sun: 'equip_icon_amulet_sun'
};

const HYBRID_ITEM_DESC_FALLBACK = {
    sword_iron: 'Épée forgée en fer solide offrant un net bonus d\'attaque en mêlée.',
    axe_woodcutter: 'Hache robuste conçue pour abattre et récolter le bois plus efficacement.',
    pickaxe_miner: 'Pioche renforcée augmentant le rendement de récolte sur pierre, cuivre et cristaux.',
    bow_hunter: 'Arc léger et précis adapté aux tirs à distance.',
    staff_arcane: 'Bâton arcanique canalisant l\'énergie runique.',
    shield_oak: 'Bouclier de chêne cerclé offrant une protection fiable.',
    helmet_iron: 'Casque en fer protégeant des coups violents.',
    armor_leather: 'Armure souple en cuir tanné (+5 DÉF).',
    boots_traveler: 'Bottes légères taillées pour les longues marches.',
    cape_crimson: 'Cape pourpre d\'aventurier protégeant des intempéries.',
    bag_adventurer: 'Sac de voyage renforcé.',
    amulet_sun: 'Amulette solaire imprégnée d\'énergie (+5 ATQ, +4 DÉF).'
};

const HYBRID_FALLBACK_SVG = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='2' y='2' width='28' height='28' rx='4' fill='%231e1513' stroke='%23d4a438' stroke-width='2'/%3E%3Crect x='9' y='9' width='14' height='14' fill='%23a36838'/%3E%3Crect x='13' y='13' width='6' height='6' fill='%23ffe37d'/%3E%3C/svg%3E";

const HYBRID_TABS = [
    { id: 'INVENTAIRE', label: 'Sac', title: 'INVENTAIRE & ÉQUIPEMENT' },
    { id: 'CRAFTING', label: 'Craft', title: 'ARTISANAT' },
    { id: 'QUETES', label: 'Quêtes', title: 'JOURNAL DES QUÊTES' },
    { id: 'TALENTS', label: 'Talents', title: 'ARBRE DE TALENTS' },
    { id: 'PERSONNAGE', label: 'Héro', title: 'FICHE DE PERSONNAGE' },
    { id: 'CARTE', label: 'Carte', title: 'CARTE DU MONDE' },
    { id: 'OPTIONS', label: 'Opt.', title: 'PARAMÈTRES & ACCESSIBILITÉ' },
    { id: 'PAUSE', label: 'Pause', title: 'PAUSE' }
];

class HybridUIManager {
    constructor() {
        this._mounted = false;
        this._overlayEl = null;
        this._backdropEl = null;
        this._modalEl = null;
        this._titleEl = null;
        this._goldPillEl = null;
        this._closeBtnEl = null;
        this._tabsEl = null;
        this._bodyEl = null;
        this._footerEl = null;

        this._isOpen = false;
        this._activeType = null;
        this._context = {};
        this._previouslyFocusedElement = null;
        this._questFilter = 'all';
        this._shopFeedback = null;
        this._globalBound = false;

        this._onKeyDown = (e) => this._handleKeyDown(e);
    }

    _getGameState() {
        return (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
    }

    _getHUDScene() {
        if (typeof window !== 'undefined') {
            if (window.uiManager && window.uiManager._hudScene) {
                return window.uiManager._hudScene;
            }
            const g = window.Phaser && window.Phaser.GAMES && window.Phaser.GAMES[0];
            if (g && g.scene && typeof g.scene.getScene === 'function') {
                return g.scene.getScene('HUDScene');
            }
        }
        return null;
    }

    _isPlatformerMode() {
        const hud = this._getHUDScene();
        if (hud && hud._platformerMode) return true;
        if (typeof window !== 'undefined' && window.uiManager && window.uiManager._platformerScene) {
            const ps = window.uiManager._platformerScene;
            if (ps.sys && typeof ps.sys.isActive === 'function' && ps.sys.isActive()) return true;
        }
        if (hud && hud.scene && typeof hud.scene.isActive === 'function' && hud.scene.isActive('PlatformerScene')) {
            return true;
        }
        return false;
    }

    _getWorldScene() {
        const hud = this._getHUDScene();
        if (hud && hud._platformerMode && hud._platformerScene) {
            return hud._platformerScene;
        }
        if (typeof window !== 'undefined') {
            if (window.uiManager && window.uiManager._platformerScene) {
                const ps = window.uiManager._platformerScene;
                const active = ps.sys && typeof ps.sys.isActive === 'function' ? ps.sys.isActive() : false;
                if (active) return ps;
            }
            if (hud && hud.scene && typeof hud.scene.get === 'function') {
                if (typeof hud.scene.isActive === 'function' && hud.scene.isActive('PlatformerScene')) {
                    return hud.scene.get('PlatformerScene');
                }
            }
            if (window.uiManager && window.uiManager._worldScene) {
                return window.uiManager._worldScene;
            }
            if (hud && hud.scene && typeof hud.scene.get === 'function') {
                return hud.scene.get('WorldScene');
            }
            const g = window.Phaser && window.Phaser.GAMES && window.Phaser.GAMES[0];
            if (g && g.scene && typeof g.scene.getScene === 'function') {
                return g.scene.getScene('WorldScene');
            }
        }
        return null;
    }

    _notifyDomInteraction() {
        if (typeof window === 'undefined') return;
        if (window.inputContextController && typeof window.inputContextController.notifyDomPointerInteraction === 'function') {
            window.inputContextController.notifyDomPointerInteraction();
            return;
        }
        if (window.uiManager && typeof window.uiManager.consumePointerClick === 'function') {
            window.uiManager.consumePointerClick(180);
        }
        if (window.inputManager && window.inputManager._mouseState) {
            window.inputManager._mouseState.leftJustDown = false;
            window.inputManager._mouseState.rightJustDown = false;
        }
    }

    mount(containerEl = null) {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
            return false;
        }

        let overlay = containerEl;
        if (!overlay && typeof document.getElementById === 'function') {
            overlay = document.getElementById('ui-overlay');
        }
        if (!overlay && typeof document.getElementById === 'function') {
            const gameContainer = document.getElementById('game-container');
            if (gameContainer && typeof gameContainer.appendChild === 'function') {
                overlay = document.createElement('div');
                overlay.id = 'ui-overlay';
                overlay.className = 'hybrid-ui-overlay';
                overlay.setAttribute('aria-live', 'off');
                gameContainer.appendChild(overlay);
            }
        }
        if (!overlay) return false;

        this._overlayEl = overlay;
        if (!overlay.id) overlay.id = 'ui-overlay';
        if (overlay.classList && typeof overlay.classList.add === 'function') {
            overlay.classList.add('hybrid-ui-overlay');
        } else {
            overlay.className = 'hybrid-ui-overlay';
        }
        overlay.style.pointerEvents = 'none';
        overlay.innerHTML = '';

        const backdrop = document.createElement('div');
        backdrop.className = 'hybrid-modal-backdrop is-hidden';
        backdrop.hidden = true;
        backdrop.setAttribute('aria-hidden', 'true');
        backdrop.inert = true;
        backdrop.addEventListener('pointerdown', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            this._notifyDomInteraction();
            if (e && e.target === backdrop) {
                this.closeMenu();
            }
        });
        backdrop.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        });

        const modal = document.createElement('div');
        modal.className = 'hybrid-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'hybrid-modal-title');
        modal.tabIndex = -1;
        modal.addEventListener('pointerdown', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            this._notifyDomInteraction();
        });
        modal.addEventListener('contextmenu', (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
        });

        // Header
        const header = document.createElement('header');
        header.className = 'hybrid-modal-header';

        const title = document.createElement('h2');
        title.id = 'hybrid-modal-title';
        title.className = 'hybrid-modal-title';
        title.textContent = 'MENU';

        const headerMeta = document.createElement('div');
        headerMeta.className = 'hybrid-header-meta';

        const goldPill = document.createElement('span');
        goldPill.className = 'hybrid-gold-pill';
        goldPill.textContent = '0 Or';

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'hybrid-close-btn';
        closeBtn.textContent = 'X';
        closeBtn.setAttribute('aria-label', 'Fermer le menu');
        closeBtn.title = 'Fermer (Échap)';
        closeBtn.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            this._notifyDomInteraction();
            this.closeMenu();
        });

        headerMeta.appendChild(goldPill);
        headerMeta.appendChild(closeBtn);
        header.appendChild(title);
        header.appendChild(headerMeta);

        // Tabs
        const tabs = document.createElement('nav');
        tabs.className = 'hybrid-tabs';
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Sections du menu');

        // Body
        const body = document.createElement('div');
        body.id = 'hybrid-modal-body';
        body.className = 'hybrid-modal-body';

        // Footer
        const footer = document.createElement('footer');
        footer.className = 'hybrid-modal-footer';
        footer.textContent = 'Souris, glisser-déposer ou Tab / Flèches · [Échap] Fermer';

        modal.appendChild(header);
        modal.appendChild(tabs);
        modal.appendChild(body);
        modal.appendChild(footer);
        backdrop.appendChild(modal);
        overlay.appendChild(backdrop);

        this._backdropEl = backdrop;
        this._modalEl = modal;
        this._titleEl = title;
        this._goldPillEl = goldPill;
        this._closeBtnEl = closeBtn;
        this._tabsEl = tabs;
        this._bodyEl = body;
        this._footerEl = footer;
        this._mounted = true;

        if (!this._globalBound && typeof document.addEventListener === 'function') {
            document.addEventListener('keydown', this._onKeyDown);
            this._globalBound = true;
        }

        const gs = this._getGameState();
        if (gs && gs.accessibility) {
            this.applyAccessibility(gs.accessibility);
        }

        return true;
    }

    isActive() {
        return Boolean(this._mounted && this._overlayEl && this._backdropEl && this._modalEl);
    }

    isOpen() {
        return Boolean(this.isActive() && this._isOpen);
    }

    getActiveMenuType() {
        return this._isOpen ? this._activeType : null;
    }

    _getReferenceRect() {
        if (typeof document !== 'undefined') {
            let canvas = null;
            const gc = typeof document.getElementById === 'function' ? document.getElementById('game-container') : null;
            if (gc && typeof gc.querySelector === 'function') {
                canvas = gc.querySelector('canvas');
            }
            if (!canvas && typeof document.querySelector === 'function') {
                canvas = document.querySelector('canvas');
            }
            if (canvas && typeof canvas.getBoundingClientRect === 'function') {
                const r = canvas.getBoundingClientRect();
                if (r && r.width > 0 && r.height > 0) return r;
            }
        }
        if (this._overlayEl && typeof this._overlayEl.getBoundingClientRect === 'function') {
            const r = this._overlayEl.getBoundingClientRect();
            if (r && r.width > 0 && r.height > 0) return r;
        }
        return null;
    }

    phaserToViewport(x, y) {
        const px = Number(x) || 0;
        const py = Number(y) || 0;
        const rect = this._getReferenceRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) {
            return { x: px, y: py };
        }
        return {
            x: rect.left + (px / 800) * rect.width,
            y: rect.top + (py / 600) * rect.height
        };
    }

    viewportToPhaser(clientX, clientY) {
        const vx = Number(clientX) || 0;
        const vy = Number(clientY) || 0;
        const rect = this._getReferenceRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) {
            return { x: vx, y: vy };
        }
        return {
            x: ((vx - rect.left) / rect.width) * 800,
            y: ((vy - rect.top) / rect.height) * 600
        };
    }

    isPointerOverDomUI(phaserX, phaserY) {
        if (!this.isActive()) return false;
        if (this.isOpen()) return true;
        if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen) {
            return true;
        }

        const vp = this.phaserToViewport(phaserX, phaserY);
        if (typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
            const hits = document.elementsFromPoint(vp.x, vp.y) || [];
            for (let i = 0; i < hits.length; i++) {
                const node = hits[i];
                if (!node || node === this._overlayEl) continue;
                if (this._overlayEl && typeof this._overlayEl.contains === 'function' && this._overlayEl.contains(node)) {
                    const pe = node.style && node.style.pointerEvents;
                    if (pe !== 'none' && !node.hidden) return true;
                }
                if (node.id === 'hybrid-context-menu' || (typeof node.closest === 'function' && node.closest('#hybrid-context-menu, #rgpd-dialog'))) {
                    return true;
                }
            }
        }

        if (this._overlayEl && Array.isArray(this._overlayEl.children)) {
            for (let i = 0; i < this._overlayEl.children.length; i++) {
                const child = this._overlayEl.children[i];
                if (!child || child.hidden || (child.classList && child.classList.contains('is-hidden'))) continue;
                if (child.style && child.style.pointerEvents === 'none') continue;
                if (typeof child.getBoundingClientRect === 'function') {
                    const r = child.getBoundingClientRect();
                    if (r && r.width > 0 && r.height > 0 && vp.x >= r.left && vp.x <= r.right && vp.y >= r.top && vp.y <= r.bottom) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    applyAccessibility(acc = null) {
        const gs = this._getGameState();
        const cfg = acc || (gs && gs.accessibility) || {};
        const uiScale = (typeof cfg.uiScale === 'number' && Number.isFinite(cfg.uiScale))
            ? Math.max(0.85, Math.min(1.2, cfg.uiScale))
            : 1.0;
        const textScale = (typeof cfg.textScale === 'number' && Number.isFinite(cfg.textScale))
            ? Math.max(0.9, Math.min(1.25, cfg.textScale))
            : 1.0;

        if (this._overlayEl && this._overlayEl.style) {
            if (typeof this._overlayEl.style.setProperty === 'function') {
                this._overlayEl.style.setProperty('--ui-scale', String(uiScale));
                this._overlayEl.style.setProperty('--text-scale', String(textScale));
            } else {
                this._overlayEl.style['--ui-scale'] = String(uiScale);
                this._overlayEl.style['--text-scale'] = String(textScale);
            }
        }

        if (typeof document !== 'undefined' && document.body && document.body.classList && typeof document.body.classList.toggle === 'function') {
            document.body.classList.toggle('reduced-motion', Boolean(cfg.reducedMotion));
        }
    }

    _resolveAssetEntry(itemOrKey) {
        if (!itemOrKey) return null;
        const rawKey = (typeof itemOrKey === 'object') ? (itemOrKey.iconKey || itemOrKey.id) : itemOrKey;
        if (!rawKey) return null;

        const _getAsset = (typeof getAsset === 'function')
            ? getAsset
            : (typeof window !== 'undefined' && typeof window.getAsset === 'function' ? window.getAsset : null);
        const manifest = (typeof ASSET_MANIFEST !== 'undefined')
            ? ASSET_MANIFEST
            : (typeof window !== 'undefined' && window.ASSET_MANIFEST ? window.ASSET_MANIFEST : {});

        if (_getAsset) {
            const direct = _getAsset(rawKey);
            if (direct) return direct;
        }
        if (manifest[rawKey]) return manifest[rawKey];

        const mappedKey = HYBRID_ITEM_KEY_MAP[rawKey];
        if (mappedKey) {
            if (_getAsset) {
                const viaMap = _getAsset(mappedKey);
                if (viaMap) return viaMap;
            }
            if (manifest[mappedKey]) return manifest[mappedKey];
        }

        if (typeof rawKey === 'string') {
            const itemPrefixed = rawKey.startsWith('item_') ? rawKey : `item_${rawKey}`;
            if (manifest[itemPrefixed]) return manifest[itemPrefixed];
            const equipPrefixed = rawKey.startsWith('equip_icon_') ? rawKey : `equip_icon_${rawKey}`;
            if (manifest[equipPrefixed]) return manifest[equipPrefixed];
        }

        // If item object had id distinct from iconKey, check id as well
        if (typeof itemOrKey === 'object' && itemOrKey.id && itemOrKey.id !== rawKey) {
            return this._resolveAssetEntry(itemOrKey.id);
        }

        return null;
    }

    resolveItemIconPath(itemOrKey) {
        const entry = this._resolveAssetEntry(itemOrKey);
        if (entry && entry.path) return entry.path;
        return HYBRID_FALLBACK_SVG;
    }

    resolveItemDescription(itemOrKey) {
        if (itemOrKey && typeof itemOrKey === 'object') {
            if (itemOrKey.desc) return String(itemOrKey.desc);
            if (itemOrKey.description) return String(itemOrKey.description);
        }
        const entry = this._resolveAssetEntry(itemOrKey);
        if (entry && entry.desc) return String(entry.desc);

        const rawId = (itemOrKey && typeof itemOrKey === 'object') ? (itemOrKey.id || itemOrKey.iconKey) : itemOrKey;
        if (rawId && HYBRID_ITEM_DESC_FALLBACK[rawId]) {
            return HYBRID_ITEM_DESC_FALLBACK[rawId];
        }
        return 'Objet d\'aventure ou ressource d\'artisanat.';
    }

    _resolveTitle(type) {
        const map = {
            INVENTAIRE: 'INVENTAIRE & ÉQUIPEMENT',
            CRAFTING: 'ARTISANAT',
            WORKBENCH: 'ATELIER DE CRAFT',
            QUETES: 'JOURNAL DES QUÊTES',
            TALENTS: 'ARBRE DE TALENTS',
            PERSONNAGE: 'FICHE DE TOYA',
            STATS: 'FICHE DE TOYA',
            CARTE: 'CARTE DU MONDE',
            OPTIONS: 'PARAMÈTRES & ACCESSIBILITÉ',
            SHOP: 'BOUTIQUE DE LYRA',
            PAUSE: 'PAUSE'
        };
        return map[type] || String(type || 'MENU');
    }

    _renderTabs(activeType) {
        if (!this._tabsEl) return;
        this._tabsEl.innerHTML = '';
        const list = activeType === 'SHOP'
            ? [...HYBRID_TABS, { id: 'SHOP', label: 'Boutique', title: 'BOUTIQUE DE LYRA' }]
            : HYBRID_TABS;

        list.forEach((tab) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const isSelected = (activeType === tab.id)
                || (activeType === 'WORKBENCH' && tab.id === 'CRAFTING')
                || (activeType === 'STATS' && tab.id === 'PERSONNAGE');
            btn.className = `hybrid-tab${isSelected ? ' is-active' : ''}`;
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            btn.dataset.tabId = tab.id;
            btn.textContent = tab.label;
            btn.addEventListener('click', (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                this._notifyDomInteraction();
                if (this._activeType !== tab.id) {
                    this.switchTab(tab.id);
                }
            });
            this._tabsEl.appendChild(btn);
        });
    }

    _cancelInventoryDrag() {
        if (typeof window !== 'undefined' && window.inventoryController && typeof window.inventoryController.cancelDrag === 'function') {
            window.inventoryController.cancelDrag();
        }
    }

    switchTab(tabId) {
        if (!tabId) return;
        this._cancelInventoryDrag();
        this._shopFeedback = null;
        this._activeType = tabId;
        this._context = {};

        const hud = this._getHUDScene();
        if (hud && hud.isMenuActive) {
            hud.activeMenuType = tabId;
            hud.menuSelectionIndex = 0;
            hud._craftFeedback = null;
            hud._shopFeedback = null;
            if (typeof hud.refreshActiveMenu === 'function') {
                hud.refreshActiveMenu();
                return;
            }
        }
        this.openMenu(tabId, {});
    }

    openMenu(type, context = {}) {
        if (!this.isActive() && typeof document !== 'undefined') {
            this.mount();
        }
        if (!this.isActive()) return false;

        const wasOpen = this._isOpen;
        if (!wasOpen && typeof document !== 'undefined') {
            this._previouslyFocusedElement = document.activeElement || null;
        }

        this._cancelInventoryDrag();

        this._isOpen = true;
        this._activeType = type || 'INVENTAIRE';
        this._context = Object.assign({}, context || {});

        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.pushModal === 'function') {
            window.uiManager.pushModal('hybrid_menu');
        }

        const gs = this._getGameState();
        if (gs && gs.accessibility) {
            this.applyAccessibility(gs.accessibility);
        }

        if (this._backdropEl) {
            this._backdropEl.inert = false;
            this._backdropEl.hidden = false;
            this._backdropEl.classList.remove('is-hidden');
            this._backdropEl.setAttribute('aria-hidden', 'false');
        }

        this.refresh();

        if (!wasOpen && !(context && context.preserveFocus)) {
            this._focusInitialElement();
        }
        if (!(context && context.silentAnnounce) && typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(`Menu ${this._resolveTitle(this._activeType)} ouvert.`);
        }
        return true;
    }

    closeMenu(options = {}) {
        if (!this._isOpen) return false;
        const closedType = this._activeType;

        if (typeof window !== 'undefined') {
            if (window.tooltipController && typeof window.tooltipController.hide === 'function') {
                window.tooltipController.hide();
            }
            if (window.contextMenuController && window.contextMenuController.isOpen) {
                window.contextMenuController.close({ restoreFocus: false });
            }
            this._cancelInventoryDrag();
        }

        this._isOpen = false;
        this._activeType = null;
        this._context = {};

        const prevFocus = this._previouslyFocusedElement;
        this._previouslyFocusedElement = null;

        // Déplace ou libère le focus hors de la modale AVANT aria-hidden="true" / hidden=true
        // pour respecter WAI-ARIA et éviter l'avertissement Chromium "Blocked aria-hidden".
        if (typeof document !== 'undefined') {
            const isInsideBackdrop = (el) => Boolean(
                el && this._backdropEl && (
                    el === this._backdropEl ||
                    (typeof this._backdropEl.contains === 'function' && this._backdropEl.contains(el))
                )
            );
            const canRestorePrev = Boolean(
                prevFocus &&
                prevFocus !== document.body &&
                prevFocus.isConnected !== false &&
                !isInsideBackdrop(prevFocus) &&
                typeof prevFocus.focus === 'function'
            );
            if (canRestorePrev) {
                try {
                    prevFocus.focus();
                } catch (_) {}
            }
            if (isInsideBackdrop(document.activeElement) && typeof document.activeElement.blur === 'function') {
                try {
                    document.activeElement.blur();
                } catch (_) {}
            }
        }

        if (this._backdropEl) {
            this._backdropEl.inert = true;
            this._backdropEl.hidden = true;
            this._backdropEl.classList.add('is-hidden');
            this._backdropEl.setAttribute('aria-hidden', 'true');
        }
        if (this._bodyEl) {
            this._bodyEl.innerHTML = '';
        }

        if (typeof window !== 'undefined' && window.uiManager) {
            if (typeof window.uiManager.popModal === 'function') {
                window.uiManager.popModal('hybrid_menu');
            }
            if (typeof window.uiManager.consumePointerClick === 'function') {
                window.uiManager.consumePointerClick(180);
            }
        }

        const hud = this._getHUDScene();
        if (!(options && options.fromHud) && hud) {
            if (hud.isMenuActive && typeof hud.toggleMenu === 'function') {
                hud.toggleMenu(hud.activeMenuType || closedType);
            } else {
                if (typeof hud._renderContextPrompt === 'function') hud._renderContextPrompt();
                if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                    window.announce('Menu fermé.');
                }
            }
        }
        return true;
    }

    refresh() {
        if (!this.isOpen()) return;
        const type = this._activeType;
        const gs = this._getGameState();

        if (this._titleEl) {
            this._titleEl.textContent = this._resolveTitle(type);
        }
        if (this._goldPillEl) {
            const gold = (gs && gs.player && typeof gs.player.gold === 'number') ? gs.player.gold : 0;
            this._goldPillEl.textContent = `${gold} Or`;
        }
        this._renderTabs(type);

        if (!this._bodyEl) return;
        this._bodyEl.innerHTML = '';

        const ctx = Object.assign({}, this._context, {
            menuType: type,
            hudScene: this._getHUDScene(),
            worldScene: this._getWorldScene(),
            gameState: gs
        });

        if (type === 'INVENTAIRE') {
            if (typeof window !== 'undefined' && window.inventoryController && typeof window.inventoryController.render === 'function') {
                window.inventoryController.render(this._bodyEl, ctx);
            } else {
                this._renderFallbackMessage('Chargement du contrôleur d\'inventaire...');
            }
        } else if (type === 'CRAFTING' || type === 'WORKBENCH') {
            if (typeof window !== 'undefined' && window.craftingController && typeof window.craftingController.render === 'function') {
                window.craftingController.render(this._bodyEl, ctx);
            } else {
                this._renderFallbackMessage('Chargement du contrôleur d\'artisanat...');
            }
        } else if (type === 'QUETES') {
            this._renderQuestsView(this._bodyEl, ctx);
        } else if (type === 'TALENTS') {
            this._renderTalentsView(this._bodyEl, ctx);
        } else if (type === 'PERSONNAGE' || type === 'STATS') {
            this._renderCharacterView(this._bodyEl, ctx);
        } else if (type === 'CARTE') {
            this._renderMapView(this._bodyEl, ctx);
        } else if (type === 'OPTIONS') {
            this._renderOptionsView(this._bodyEl, ctx);
        } else if (type === 'SHOP') {
            this._renderShopView(this._bodyEl, ctx);
        } else if (type === 'PAUSE') {
            this._renderPauseView(this._bodyEl, ctx);
        } else {
            this._renderFallbackMessage(`Section : ${type}`);
        }
    }

    _renderFallbackMessage(msg) {
        if (!this._bodyEl) return;
        const p = document.createElement('div');
        p.className = 'hybrid-empty-state';
        p.textContent = msg;
        this._bodyEl.appendChild(p);
    }

    _getFocusableElements() {
        if (!this._modalEl || typeof this._modalEl.querySelectorAll !== 'function') return [];
        const candidates = this._modalEl.querySelectorAll(
            'button, input, select, textarea, a[href], [tabindex]'
        );
        const list = [];
        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (!el) continue;
            if (el.disabled) continue;
            if (typeof el.getAttribute === 'function') {
                if (el.getAttribute('aria-disabled') === 'true') continue;
                if (el.getAttribute('tabindex') === '-1') continue;
            }
            if (el.hidden) continue;
            list.push(el);
        }
        return list;
    }

    _focusInitialElement() {
        const focusables = this._getFocusableElements();
        const activeTab = focusables.find(el => el.classList && el.classList.contains('is-active'));
        const target = activeTab || focusables[0] || this._modalEl;
        if (target && typeof target.focus === 'function') {
            try {
                target.focus();
            } catch (_) {}
        }
    }

    _handleKeyDown(e) {
        if (!e || !this.isOpen()) return;
        const isEsc = e.key === 'Escape' || e.key === 'Esc';
        if (isEsc) {
            if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
                window.contextMenuController.close({ restoreFocus: true });
                return;
            }
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
            this.closeMenu();
            return;
        }

        if (e.key === 'Tab') {
            const focusables = this._getFocusableElements();
            if (focusables.length === 0) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (this._modalEl && typeof this._modalEl.focus === 'function') this._modalEl.focus();
                return;
            }
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = (typeof document !== 'undefined') ? document.activeElement : null;
            const inModal = Boolean(active && this._modalEl && typeof this._modalEl.contains === 'function' && this._modalEl.contains(active));

            if (!inModal) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                (e.shiftKey ? last : first).focus();
                return;
            }
            if (e.shiftKey && active === first) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && active === last) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                first.focus();
            }
        }
    }

    // =========================================================================
    // VUES SECONDAIRES (QUETES, TALENTS, PERSONNAGE, CARTE, OPTIONS, SHOP, PAUSE)
    // =========================================================================

    _renderQuestsView(bodyEl, ctx) {
        const gs = ctx.gameState;
        const ws = ctx.worldScene;
        const hud = ctx.hudScene;
        const activeMap = (ws && ws.targetMapName) || 'Village';

        const filterBar = document.createElement('div');
        filterBar.className = 'hybrid-inv-filters';
        filterBar.style.marginBottom = '10px';
        [
            { id: 'all', label: 'Toutes' },
            { id: 'active', label: 'Actives' },
            { id: 'completed', label: 'Terminées' }
        ].forEach((f) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `hybrid-btn hybrid-btn--small${this._questFilter === f.id ? ' is-selected' : ''}`;
            btn.setAttribute('aria-pressed', this._questFilter === f.id ? 'true' : 'false');
            btn.textContent = f.label;
            btn.addEventListener('click', () => {
                this._questFilter = f.id;
                this.refresh();
            });
            filterBar.appendChild(btn);
        });
        bodyEl.appendChild(filterBar);

        const quests = (gs && Array.isArray(gs.quests)) ? gs.quests : [];
        const filtered = quests.filter((q) => {
            if (!q) return false;
            if (this._questFilter === 'active') return q.status === 'active';
            if (this._questFilter === 'completed') return q.status === 'completed';
            return true;
        });

        const sorted = filtered.slice().sort((a, b) => {
            const isPlatformer = this._isPlatformerMode();
            const score = (q) => {
                const isClearing = q.id === 'first_steps' || q.id === 'leave_clearing';
                const matchesMap = isPlatformer
                    ? (q.id === 'forgotten_depths')
                    : ((activeMap === 'Clairiere' || activeMap === 'ClearingCabin') ? isClearing : !isClearing);
                const activeBoost = q.status === 'active' ? 10 : 0;
                const pinBoost = (gs && gs.pinnedQuestId === q.id) ? 200 : 0;
                return pinBoost + (matchesMap ? 100 : 0) + activeBoost;
            };
            return score(b) - score(a);
        });

        if (sorted.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'hybrid-empty-state';
            empty.textContent = 'Aucune quête dans cette catégorie.';
            bodyEl.appendChild(empty);
            return;
        }

        const list = document.createElement('div');
        list.className = 'hybrid-quests-list';
        const horizonMap = { short: 'Court terme', medium: 'Moyen terme', long: 'Long terme' };

        sorted.forEach((q) => {
            const isPinned = Boolean(gs && gs.pinnedQuestId === q.id);
            const isCompleted = q.status === 'completed';
            const isNotStarted = q.status === 'not_started';
            const card = document.createElement('div');
            card.className = `hybrid-quest-card${isPinned ? ' is-pinned' : ''}${isCompleted ? ' is-completed' : ''}`;

            const info = document.createElement('div');
            info.style.flex = '1';

            const head = document.createElement('div');
            head.style.display = 'flex';
            head.style.flexWrap = 'wrap';
            head.style.alignItems = 'center';
            head.style.gap = '6px';
            head.style.marginBottom = '4px';

            const badge = document.createElement('span');
            badge.className = `hybrid-badge ${isCompleted ? 'hybrid-badge--ok' : (isPinned ? 'hybrid-badge--warn' : '')}`;
            badge.textContent = isCompleted ? '[✓] Terminée' : (isNotStarted ? '[ ] À venir' : (isPinned ? '[★] Suivie' : '[ ] Active'));
            head.appendChild(badge);

            if (q.horizon && horizonMap[q.horizon]) {
                const hBadge = document.createElement('span');
                hBadge.className = 'hybrid-badge';
                hBadge.textContent = horizonMap[q.horizon];
                head.appendChild(hBadge);
            }

            const title = document.createElement('strong');
            let stepTag = '';
            let desc = q.desc || '';
            if (q.status === 'active' && Array.isArray(q.steps) && q.steps.length > 0) {
                const idx = q.stepIndex || 0;
                const st = q.steps[idx];
                stepTag = ` (${idx + 1}/${q.steps.length})`;
                if (st && st.objectiveText) desc = st.objectiveText;
            }
            title.textContent = `${q.title}${stepTag}`;
            head.appendChild(title);
            info.appendChild(head);

            const descEl = document.createElement('div');
            descEl.style.color = '#e6d6b5';
            descEl.textContent = desc;
            info.appendChild(descEl);

            if (q.status === 'active' && Array.isArray(q.steps) && q.steps[q.stepIndex || 0]) {
                const st = q.steps[q.stepIndex || 0];
                if (st.type === 'collect' && Array.isArray(st.requirements) && gs) {
                    const reqLine = document.createElement('div');
                    reqLine.style.marginTop = '4px';
                    reqLine.style.color = '#b0a28c';
                    reqLine.textContent = st.requirements
                        .map(r => `${r.label || r.id}: ${Math.min(r.qty, gs.getItemCount(r.id))}/${r.qty}`)
                        .join(' · ');
                    info.appendChild(reqLine);
                } else if (st.countNeeded) {
                    const cntLine = document.createElement('div');
                    cntLine.style.marginTop = '4px';
                    cntLine.style.color = '#b0a28c';
                    cntLine.textContent = `${st.counterLabel || 'Progression'}: ${Math.min(st.countNeeded, q.stepProgress || 0)}/${st.countNeeded}`;
                    info.appendChild(cntLine);
                }
            }

            card.appendChild(info);

            if (q.status === 'active') {
                const followBtn = document.createElement('button');
                followBtn.type = 'button';
                followBtn.className = `hybrid-btn hybrid-btn--small${isPinned ? ' hybrid-btn--forest' : ''}`;
                followBtn.textContent = isPinned ? 'Suivie ★' : 'Suivre';
                followBtn.addEventListener('click', () => {
                    if (!gs) return;
                    gs.pinnedQuestId = q.id;
                    if (typeof gs.save === 'function') gs.save();
                    if (hud) {
                        hud._objectiveDirty = true;
                        if (typeof hud.updateObjectiveTracker === 'function') hud.updateObjectiveTracker(true);
                    }
                    if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                        window.announce(`Quête suivie : ${q.title}`);
                    }
                    this.refresh();
                });
                card.appendChild(followBtn);
            }

            list.appendChild(card);
        });

        bodyEl.appendChild(list);
    }

    _renderTalentsView(bodyEl, ctx) {
        const gs = ctx.gameState;
        const hud = ctx.hudScene;
        const tree = (gs && gs.config && Array.isArray(gs.config.skillTree))
            ? gs.config.skillTree
            : ((typeof GameConfig !== 'undefined' && Array.isArray(GameConfig.skillTree)) ? GameConfig.skillTree : []);
        const pts = (gs && typeof gs.skillPoints === 'number') ? gs.skillPoints : 0;

        const header = document.createElement('div');
        header.className = 'hybrid-card';
        header.style.marginBottom = '10px';
        header.style.display = 'flex';
        header.style.justifyContent = 'space-between';
        header.style.alignItems = 'center';
        const ptsSpan = document.createElement('strong');
        ptsSpan.style.color = pts > 0 ? '#8ae645' : '#ffe37d';
        ptsSpan.textContent = `Points de Talent disponibles : ${pts}`;
        const hintSpan = document.createElement('span');
        hintSpan.style.color = '#b0a28c';
        hintSpan.textContent = '1 point gagné par niveau';
        header.appendChild(ptsSpan);
        header.appendChild(hintSpan);
        bodyEl.appendChild(header);

        const grid = document.createElement('div');
        grid.className = 'hybrid-talents-grid';

        tree.forEach((node) => {
            const unlocked = Boolean(gs && typeof gs.hasSkill === 'function' && gs.hasSkill(node.id));
            const reqMet = !node.requires || Boolean(gs && typeof gs.hasSkill === 'function' && gs.hasSkill(node.requires));
            const canUnlock = !unlocked && reqMet && pts >= (node.cost || 1);

            const card = document.createElement('div');
            card.className = `hybrid-talent-card${unlocked ? ' is-unlocked' : ''}`;

            const top = document.createElement('div');
            const titleRow = document.createElement('div');
            titleRow.style.display = 'flex';
            titleRow.style.justifyContent = 'space-between';
            titleRow.style.alignItems = 'center';
            titleRow.style.gap = '6px';

            const nameEl = document.createElement('strong');
            nameEl.style.color = unlocked ? '#8ae645' : '#ffe37d';
            nameEl.textContent = `${unlocked ? '[✓] ' : ''}${node.name}`;
            titleRow.appendChild(nameEl);

            if (node.branch) {
                const branchEl = document.createElement('span');
                branchEl.className = 'hybrid-badge';
                branchEl.textContent = node.branch;
                titleRow.appendChild(branchEl);
            }
            top.appendChild(titleRow);

            const bonusEl = document.createElement('div');
            bonusEl.style.marginTop = '5px';
            bonusEl.textContent = node.bonus || '';
            top.appendChild(bonusEl);

            const reqNode = node.requires ? tree.find(t => t.id === node.requires) : null;
            const reqEl = document.createElement('div');
            reqEl.style.marginTop = '4px';
            reqEl.style.color = reqMet ? '#b0a28c' : '#ff8a80';
            reqEl.textContent = node.requires
                ? `Prérequis : ${reqNode ? reqNode.name : node.requires}`
                : 'Prérequis : Aucun';
            top.appendChild(reqEl);

            card.appendChild(top);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `hybrid-btn${canUnlock ? ' hybrid-btn--forest' : ''}`;
            btn.textContent = unlocked
                ? 'Acquis ✓'
                : (canUnlock ? `Débloquer (${node.cost || 1} pt)` : (!reqMet ? 'Verrouillé' : 'Points insuffisants'));
            if (!canUnlock) {
                btn.disabled = true;
                btn.setAttribute('aria-disabled', 'true');
            }
            btn.addEventListener('click', () => {
                if (!gs || typeof gs.unlockSkill !== 'function') return;
                const res = gs.unlockSkill(node.id);
                if (res && res.success) {
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('quest');
                    }
                    if (typeof window !== 'undefined' && window.notificationManager) {
                        window.notificationManager.show(`Talent débloqué : ${node.name} !`, 'success', 2000);
                    }
                    if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                        window.announce(`Talent débloqué : ${node.name}.`);
                    }
                    if (hud) hud._hudDirty = true;
                    this.refresh();
                }
            });
            card.appendChild(btn);

            grid.appendChild(card);
        });

        bodyEl.appendChild(grid);
    }

    _renderCharacterView(bodyEl, ctx) {
        const gs = ctx.gameState;
        const hud = ctx.hudScene;
        const p = (gs && gs.player) ? gs.player : { level: 1, hp: 100, maxHp: 100, mp: 50, maxMp: 50, xp: 0, gold: 0, damage: 20 };
        const eq = (gs && gs.equipment) ? gs.equipment : {};
        const acc = (gs && gs.accessibility) ? gs.accessibility : { cameraShakeEnabled: true, reducedMotion: false };
        const effDmg = (gs && typeof gs.getEffectiveDamage === 'function') ? gs.getEffectiveDamage() : (p.damage || 20);
        const effDef = (gs && typeof gs.getEffectiveDefense === 'function') ? gs.getEffectiveDefense() : 0;

        const grid = document.createElement('div');
        grid.className = 'hybrid-stats-grid';

        // Identity + core stats card
        const statsCard = document.createElement('div');
        statsCard.className = 'hybrid-card';

        const profileRow = document.createElement('div');
        profileRow.className = 'hybrid-preview-head';
        profileRow.style.marginBottom = '10px';

        const portrait = document.createElement('img');
        portrait.className = 'hybrid-preview-icon hybrid-pixel-icon';
        portrait.alt = 'Portrait de Toya';
        portrait.src = this.resolveItemIconPath('ui_toya_portrait');
        profileRow.appendChild(portrait);

        const nameCol = document.createElement('div');
        const heroName = document.createElement('div');
        heroName.className = 'hybrid-section-title';
        heroName.style.marginBottom = '3px';
        heroName.textContent = `Toya — Niveau ${p.level || 1}`;
        const xpLine = document.createElement('div');
        xpLine.style.color = '#ffe37d';
        xpLine.textContent = `XP : ${p.xp || 0} / ${(p.level || 1) * 100}  ·  ${p.gold || 0} Or`;
        nameCol.appendChild(heroName);
        nameCol.appendChild(xpLine);
        profileRow.appendChild(nameCol);
        statsCard.appendChild(profileRow);

        const statLines = [
            ['Points de Vie', `${Math.ceil(p.hp || 0)} / ${p.maxHp || 100} PV`],
            ['Magie', `${Math.ceil(p.mp || 0)} / ${p.maxMp || 50} PM`],
            ['Endurance', `${Math.ceil(p.stamina !== undefined ? p.stamina : 100)} / ${p.maxStamina || 100}`],
            ['Attaque effective', `${effDmg} ATQ`],
            ['Défense effective', `${effDef} DÉF`],
            ['Points de Talent', `${(gs && gs.skillPoints) || 0}`]
        ];
        const summary = document.createElement('div');
        summary.className = 'hybrid-stats-summary';
        statLines.forEach(([k, v]) => {
            const kEl = document.createElement('span');
            kEl.style.color = '#b0a28c';
            kEl.textContent = k;
            const vEl = document.createElement('strong');
            vEl.style.textAlign = 'right';
            vEl.textContent = v;
            summary.appendChild(kEl);
            summary.appendChild(vEl);
        });
        statsCard.appendChild(summary);

        // Quick accessibility toggles
        const toggleRow = document.createElement('div');
        toggleRow.style.display = 'flex';
        toggleRow.style.flexWrap = 'wrap';
        toggleRow.style.gap = '6px';
        toggleRow.style.marginTop = '10px';

        const shakeBtn = document.createElement('button');
        shakeBtn.type = 'button';
        shakeBtn.className = 'hybrid-btn hybrid-btn--small';
        shakeBtn.textContent = `Secousses : ${acc.cameraShakeEnabled !== false ? 'ON' : 'OFF'}`;
        shakeBtn.addEventListener('click', () => {
            this._toggleAccessibilityFlag('cameraShakeEnabled');
        });

        const motionBtn = document.createElement('button');
        motionBtn.type = 'button';
        motionBtn.className = 'hybrid-btn hybrid-btn--small';
        motionBtn.textContent = `Mouvement réduit : ${acc.reducedMotion ? 'ON' : 'OFF'}`;
        motionBtn.addEventListener('click', () => {
            this._toggleAccessibilityFlag('reducedMotion');
        });

        toggleRow.appendChild(shakeBtn);
        toggleRow.appendChild(motionBtn);
        statsCard.appendChild(toggleRow);
        grid.appendChild(statsCard);

        // Equipment summary card
        const eqCard = document.createElement('div');
        eqCard.className = 'hybrid-card';
        const eqTitle = document.createElement('h3');
        eqTitle.className = 'hybrid-section-title';
        eqTitle.textContent = 'Équipement actif';
        eqCard.appendChild(eqTitle);

        const eqList = document.createElement('div');
        eqList.className = 'hybrid-equip-list';
        [
            { slot: 'weapon', label: 'Arme' },
            { slot: 'armor', label: 'Armure' },
            { slot: 'tool', label: 'Outil' },
            { slot: 'accessory', label: 'Accessoire' }
        ].forEach((sd) => {
            const item = eq[sd.slot] || null;
            const row = document.createElement('div');
            row.className = `hybrid-equip-slot${item ? ' is-occupied' : ''}`;
            if (item) {
                const img = document.createElement('img');
                img.className = 'hybrid-pixel-icon';
                img.width = 28;
                img.height = 28;
                img.alt = item.name || sd.label;
                img.src = this.resolveItemIconPath(item);
                row.appendChild(img);
            }
            const textCol = document.createElement('div');
            const lbl = document.createElement('div');
            lbl.style.color = '#d4a438';
            lbl.style.fontSize = '11px';
            lbl.textContent = sd.label;
            const val = document.createElement('div');
            val.style.color = item ? '#8ae645' : '#8c8278';
            val.textContent = item ? item.name : '(Vide)';
            textCol.appendChild(lbl);
            textCol.appendChild(val);
            row.appendChild(textCol);
            eqList.appendChild(row);
        });
        eqCard.appendChild(eqList);

        const actionLinks = document.createElement('div');
        actionLinks.style.display = 'flex';
        actionLinks.style.gap = '6px';
        actionLinks.style.marginTop = '10px';
        const toBagBtn = document.createElement('button');
        toBagBtn.type = 'button';
        toBagBtn.className = 'hybrid-btn hybrid-btn--small';
        toBagBtn.textContent = 'Gérer le Sac';
        toBagBtn.addEventListener('click', () => this.switchTab('INVENTAIRE'));

        const toTalentsBtn = document.createElement('button');
        toTalentsBtn.type = 'button';
        toTalentsBtn.className = 'hybrid-btn hybrid-btn--small hybrid-btn--forest';
        toTalentsBtn.textContent = 'Arbre de Talents';
        toTalentsBtn.addEventListener('click', () => this.switchTab('TALENTS'));

        actionLinks.appendChild(toBagBtn);
        actionLinks.appendChild(toTalentsBtn);
        eqCard.appendChild(actionLinks);

        grid.appendChild(eqCard);
        bodyEl.appendChild(grid);

        if (hud && hud.menuContent) {
            hud.menuContent.setText(`Niveau : ${p.level} | ATQ : ${effDmg} | DÉF : ${effDef}`);
        }
    }

    _renderMapView(bodyEl, ctx) {
        const ws = ctx.worldScene;
        const hud = ctx.hudScene;
        const gs = ctx.gameState;
        const isPlatformer = this._isPlatformerMode() || Boolean(ws && (ws.dungeonId || (ws.scene && ws.scene.key === 'PlatformerScene')));
        if (isPlatformer) {
            this._renderPlatformerMapView(bodyEl, ws, gs);
            return;
        }
        const mapName = (ws && ws.targetMapName) || 'Village';
        const mapsCatalog = (typeof MapsData !== 'undefined') ? MapsData : (typeof window !== 'undefined' && window.MapsData ? window.MapsData : {});
        const mapData = mapsCatalog[mapName] || null;
        const discovery = ws && ws.mapDiscovery;

        const split = document.createElement('div');
        split.className = 'hybrid-map-split';

        // Left: Interactive map grid
        const boardCol = document.createElement('div');
        boardCol.className = 'hybrid-panel-col';
        const board = document.createElement('div');
        board.className = 'hybrid-map-board';

        if (mapData && Array.isArray(mapData.layoutText) && mapData.layoutText.length > 0) {
            const layout = mapData.layoutText;
            const rows = layout.length;
            const cols = layout[0].length;
            const ts = mapData.tileSize || 64;
            const cellPx = Math.max(7, Math.min(12, Math.floor(380 / cols)));

            const grid = document.createElement('div');
            grid.className = 'hybrid-map-grid';
            grid.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;

            const playerTileX = (ws && ws.player) ? Math.floor(ws.player.x / ts) : -1;
            const playerTileY = (ws && ws.player) ? Math.floor(ws.player.y / ts) : -1;
            const discovered = discovery ? discovery.getDiscoveredLandmarks(mapName) : [];
            const markers = discovery ? discovery.getPersonalMarkers(mapName) : [];

            const isWildTile = (tx, ty) => {
                if (Array.isArray(mapData.zones)) {
                    for (let i = 0; i < mapData.zones.length; i++) {
                        const z = mapData.zones[i];
                        const minX = z.minX !== undefined ? z.minX : -Infinity;
                        const maxX = z.maxX !== undefined ? z.maxX : Infinity;
                        const minY = z.minY !== undefined ? z.minY : -Infinity;
                        const maxY = z.maxY !== undefined ? z.maxY : Infinity;
                        if (tx >= minX && tx <= maxX && ty >= minY && ty <= maxY) {
                            return (Boolean(z.dangerLevel) && z.dangerLevel !== 'peaceful') || z.terrainStyle === 'wild' || z.terrainStyle === 'combat';
                        }
                    }
                }
                if (mapData.wildStartRow !== undefined) return ty >= mapData.wildStartRow;
                return mapName === 'Village' ? ty >= 17 : mapData.dangerLevel === 'wild';
            };

            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const visited = !discovery || discovery.isTileVisited(mapName, x, y);
                    const ch = layout[y][x];
                    let bg = '#1b2631';
                    if (visited) {
                        if (ch === 'W') bg = '#256588';
                        else if (ch === 'B') bg = '#a0713c';
                        else if (ch === 'd') bg = '#c49a62';
                        else if (ch === 'H') bg = '#c0392b';
                        else if (ch === 'T' || ch === 't') bg = '#245724';
                        else if (ch === 'C' || ch === 'R') bg = '#616161';
                        else bg = isWildTile(x, y) ? '#4b8526' : '#5c9e2b';
                    }

                    const cellBtn = document.createElement('button');
                    cellBtn.type = 'button';
                    cellBtn.className = 'hybrid-map-cell';
                    cellBtn.style.width = `${cellPx}px`;
                    cellBtn.style.height = `${cellPx}px`;
                    cellBtn.style.backgroundColor = bg;
                    cellBtn.style.opacity = visited ? '1' : '0.75';
                    cellBtn.setAttribute('aria-label', `Tuile ${x}, ${y}`);
                    cellBtn.title = `Cliquer pour poser/retirer un repère (${x}, ${y})`;

                    const hasLm = discovered.some(l => Math.round(l.tileX) === x && Math.round(l.tileY) === y);
                    const hasMk = markers.some(m => m.tileX === x && m.tileY === y);
                    const isPlayer = (playerTileX === x && playerTileY === y);

                    if (isPlayer || hasLm || hasMk) {
                        const dot = document.createElement('span');
                        dot.className = 'hybrid-map-marker-dot';
                        dot.style.backgroundColor = isPlayer ? '#ffffff' : (hasMk ? '#00e5ff' : '#ffd54f');
                        cellBtn.appendChild(dot);
                    }

                    cellBtn.addEventListener('click', (e) => {
                        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                        this._notifyDomInteraction();
                        if (discovery && typeof discovery.setPersonalMarker === 'function') {
                            discovery.setPersonalMarker(mapName, x, y, 'Repère');
                            if (hud) hud._lastMapMarkerTile = { tx: x, ty: y, mapName };
                            if (ws && typeof ws._syncDiscoveryPersistence === 'function') {
                                ws._syncDiscoveryPersistence();
                            }
                            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                                window.announce(`Repère mis à jour en ${x}, ${y}.`);
                            }
                            this.refresh();
                        }
                    });
                    grid.appendChild(cellBtn);
                }
            }
            board.appendChild(grid);
        } else {
            const empty = document.createElement('div');
            empty.className = 'hybrid-empty-state';
            empty.textContent = 'Données de carte indisponibles.';
            board.appendChild(empty);
        }
        boardCol.appendChild(board);
        split.appendChild(boardCol);

        // Right: Legend, Landmarks & Fast Navigation
        const sideCol = document.createElement('div');
        sideCol.className = 'hybrid-panel-col hybrid-card';
        const mapLabel = (mapData && mapData.displayName) || mapName;
        const zoneLabel = (discovery && discovery.currentZone && discovery.currentZone.dangerLabel) || 'Zone Paisible';
        const discovered = discovery ? discovery.getDiscoveredLandmarks(mapName) : [];
        const markers = discovery ? discovery.getPersonalMarkers(mapName) : [];

        const mapTitle = document.createElement('h3');
        mapTitle.className = 'hybrid-section-title';
        mapTitle.textContent = mapLabel;
        sideCol.appendChild(mapTitle);

        const zoneInfo = document.createElement('div');
        zoneInfo.textContent = `Zone : ${zoneLabel} · Lieux : ${discovered.length}`;
        sideCol.appendChild(zoneInfo);

        const legend = document.createElement('div');
        legend.style.fontSize = '11px';
        legend.style.color = '#e6d6b5';
        legend.textContent = 'Légende : ● Blanc = Toya · ● Or = Lieu · ■ Cyan = Repère';
        sideCol.appendChild(legend);

        const goMarkerBtn = document.createElement('button');
        goMarkerBtn.type = 'button';
        goMarkerBtn.className = 'hybrid-btn hybrid-btn--forest';
        goMarkerBtn.textContent = 'Aller au repère';
        goMarkerBtn.addEventListener('click', () => {
            const targetMk = (hud && hud._lastMapMarkerTile && hud._lastMapMarkerTile.mapName === mapName)
                ? hud._lastMapMarkerTile
                : (markers.length > 0 ? { tx: markers[markers.length - 1].tileX, ty: markers[markers.length - 1].tileY } : null);
            if (!targetMk) {
                if (typeof window !== 'undefined' && window.notificationManager) {
                    window.notificationManager.show('Cliquez d\'abord sur la carte pour poser un repère.', 'warn', 1800);
                }
                return;
            }
            const ts = (mapData && mapData.tileSize) || 64;
            this.closeMenu();
            if (ws && typeof ws.navigateToWorldPoint === 'function') {
                ws.navigateToWorldPoint(targetMk.tx * ts + ts / 2, targetMk.ty * ts + ts / 2, { allowAdjacentGoal: true, showMarker: true });
            }
        });
        sideCol.appendChild(goMarkerBtn);

        if (discovered.length > 0) {
            const lmHeader = document.createElement('div');
            lmHeader.style.color = '#ffe37d';
            lmHeader.style.marginTop = '4px';
            lmHeader.textContent = 'Lieux découverts (voyage rapide / guidage) :';
            sideCol.appendChild(lmHeader);

            const lmList = document.createElement('div');
            lmList.className = 'hybrid-map-landmarks';
            discovered.forEach((lm) => {
                const row = document.createElement('div');
                row.style.display = 'flex';
                row.style.justifyContent = 'space-between';
                row.style.alignItems = 'center';
                row.style.gap = '6px';
                const lbl = document.createElement('span');
                lbl.textContent = lm.name;
                const goBtn = document.createElement('button');
                goBtn.type = 'button';
                goBtn.className = 'hybrid-btn hybrid-btn--small';
                goBtn.textContent = 'Aller';
                goBtn.addEventListener('click', () => {
                    const ts = (mapData && mapData.tileSize) || 64;
                    this.closeMenu();
                    if (ws && typeof ws.navigateToWorldPoint === 'function') {
                        ws.navigateToWorldPoint(lm.tileX * ts + ts / 2, lm.tileY * ts + ts / 2, { allowAdjacentGoal: true, showMarker: true });
                    }
                });
                row.appendChild(lbl);
                row.appendChild(goBtn);
                lmList.appendChild(row);
            });
            sideCol.appendChild(lmList);
        }

        split.appendChild(sideCol);
        bodyEl.appendChild(split);
    }

    _renderPlatformerMapView(bodyEl, ps, gs) {
        const pCatalog = (typeof PlatformerMapsData !== 'undefined')
            ? PlatformerMapsData
            : (typeof window !== 'undefined' && window.PlatformerMapsData ? window.PlatformerMapsData : {});
        const dungeonId = (ps && ps.dungeonId) || (gs && gs.activePlatformerContext && gs.activePlatformerContext.dungeonId) || 'forgotten_depths';
        const mapData = (ps && ps.mapData) || pCatalog[dungeonId] || null;
        const flags = (gs && gs.worldFlags) ? gs.worldFlags : {};

        const split = document.createElement('div');
        split.className = 'hybrid-map-split';

        const boardCol = document.createElement('div');
        boardCol.className = 'hybrid-panel-col';
        const board = document.createElement('div');
        board.className = 'hybrid-map-board';

        const ts = (mapData && mapData.tileSize) || 64;
        const pTx = (ps && ps.player) ? Math.floor(ps.player.x / ts) : -1;
        const pTy = (ps && ps.player) ? Math.floor(ps.player.y / ts) : -1;
        const cp = (ps && ps.activeCheckpoint) || (mapData && mapData.initialCheckpoint) || null;
        const cpTx = cp ? Math.floor(cp.x / ts) : -1;
        const cpTy = cp ? Math.floor((cp.y - 16) / ts) : -1;
        const exitPortal = mapData && mapData.exitPortal ? mapData.exitPortal : null;
        const exitTx = exitPortal ? Math.floor(exitPortal.x / ts) : -1;
        const exitTy = exitPortal ? Math.floor(exitPortal.y / ts) : -1;

        if (mapData && Array.isArray(mapData.layoutText) && mapData.layoutText.length > 0) {
            const layout = mapData.layoutText;
            const rows = layout.length;
            const cols = layout[0].length;
            const cellPx = Math.max(4, Math.min(7, Math.floor(380 / cols)));

            const grid = document.createElement('div');
            grid.className = 'hybrid-map-grid';
            grid.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;

            const levers = Array.isArray(mapData.levers) ? mapData.levers : [];
            const chests = Array.isArray(mapData.chests) ? mapData.chests : [];

            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const ch = layout[y][x];
                    let bg = '#14101c';
                    if (ch === '#' || ch === '_') bg = '#2b2738';
                    else if (ch === '=') bg = '#5f6f85';
                    else if (ch === '-') bg = '#a67c52';
                    else if (ch === '~') bg = '#9e2a3b';

                    const cell = document.createElement('div');
                    cell.className = 'hybrid-map-cell';
                    cell.style.width = `${cellPx}px`;
                    cell.style.height = `${cellPx}px`;
                    cell.style.backgroundColor = bg;
                    cell.style.cursor = 'default';

                    const isPlayer = (pTx === x && pTy === y);
                    const isCp = (cpTx === x && cpTy === y);
                    const isExit = (exitTx === x && exitTy === y);
                    const hasLever = levers.some(lv => Math.floor(lv.x / ts) === x && Math.floor((lv.y - 16) / ts) === y);
                    const hasChest = chests.some(c => Math.floor(c.x / ts) === x && Math.floor((c.y - 16) / ts) === y);

                    if (isPlayer || isCp || isExit || hasLever || hasChest) {
                        const dot = document.createElement('span');
                        dot.className = 'hybrid-map-marker-dot';
                        dot.style.backgroundColor = isPlayer
                            ? '#ffffff'
                            : (isExit ? '#8ae645' : (hasLever ? '#00e5ff' : (isCp ? '#ffd54f' : '#ffab40')));
                        cell.appendChild(dot);
                    }
                    grid.appendChild(cell);
                }
            }
            board.appendChild(grid);
        } else {
            const empty = document.createElement('div');
            empty.className = 'hybrid-empty-state';
            empty.textContent = 'Schéma du donjon indisponible.';
            board.appendChild(empty);
        }
        boardCol.appendChild(board);
        split.appendChild(boardCol);

        const sideCol = document.createElement('div');
        sideCol.className = 'hybrid-panel-col hybrid-card';

        let zoneName = 'Donjon 2D';
        if (mapData && Array.isArray(mapData.zones) && pTx >= 0) {
            const z = mapData.zones.find(zn => pTx >= zn.minX && pTx <= zn.maxX && pTy >= zn.minY && pTy <= zn.maxY);
            if (z && z.name) zoneName = z.name;
        }
        const leverWest = Boolean(flags.depths_lever_west);
        const leverEast = Boolean(flags.depths_lever_east);
        const leversDone = (leverWest ? 1 : 0) + (leverEast ? 1 : 0);
        const doorOpen = Boolean(flags.depths_door_sanctum_open || leversDone >= 2);
        const chestOpened = Boolean(flags.depths_secret_chest_opened);

        const mapTitle = document.createElement('h3');
        mapTitle.className = 'hybrid-section-title';
        mapTitle.textContent = (mapData && mapData.name) || 'Les Profondeurs Oubliées';
        sideCol.appendChild(mapTitle);

        const infoLines = [
            `Mode : Vue Latérale 2D`,
            `Secteur : ${zoneName}`,
            `Point de contrôle : ${(cp && cp.name) || 'Départ'}`,
            `Leviers runiques : ${leversDone}/2`,
            `Porte du Sanctuaire : ${doorOpen ? 'Ouverte ✓' : 'Verrouillée'}`,
            `Coffre secret : ${chestOpened ? 'Ouvert ✓' : 'Non découvert'}`
        ];
        infoLines.forEach((line) => {
            const row = document.createElement('div');
            row.style.color = '#f5ebd6';
            row.textContent = line;
            sideCol.appendChild(row);
        });

        const legend = document.createElement('div');
        legend.style.fontSize = '11px';
        legend.style.color = '#e6d6b5';
        legend.style.marginTop = '6px';
        legend.textContent = 'Légende : ● Blanc = Toya · ● Or = Brasero · ■ Cyan = Levier · ● Vert = Sortie';
        sideCol.appendChild(legend);

        split.appendChild(sideCol);
        bodyEl.appendChild(split);
    }

    _adjustAccessibilitySetting(key, delta, min, max, step = 0.05) {
        const hud = this._getHUDScene();
        if (hud && typeof hud._adjustAccessibility === 'function') {
            hud._adjustAccessibility(key, delta, min, max, step);
            this.applyAccessibility();
            this.refresh();
            return;
        }
        const gs = this._getGameState();
        if (!gs) return;
        if (!gs.accessibility) gs.accessibility = {};
        const cur = typeof gs.accessibility[key] === 'number' ? gs.accessibility[key] : min;
        const next = Math.round(Math.max(min, Math.min(max, cur + delta)) / step) * step;
        gs.accessibility[key] = Number(next.toFixed(2));
        if (typeof gs.save === 'function') gs.save();
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.applyAccessibility === 'function') {
            window.uiManager.applyAccessibility(this._getWorldScene());
        }
        this.applyAccessibility(gs.accessibility);
        this.refresh();
    }

    _toggleAccessibilityFlag(key) {
        const hud = this._getHUDScene();
        if (hud && typeof hud._toggleAccessibility === 'function') {
            hud._toggleAccessibility(key);
            this.applyAccessibility();
            this.refresh();
            return;
        }
        const gs = this._getGameState();
        if (!gs) return;
        if (!gs.accessibility) gs.accessibility = { cameraShakeEnabled: true, reducedMotion: false, jumpAssistEnabled: false };
        gs.accessibility[key] = !Boolean(gs.accessibility[key]);
        if (key === 'jumpAssistEnabled') {
            const ws = this._getWorldScene();
            if (ws && 'jumpAssistEnabled' in ws) {
                ws.jumpAssistEnabled = Boolean(gs.accessibility[key]);
            }
        }
        if (typeof gs.save === 'function') gs.save();
        this.applyAccessibility(gs.accessibility);
        this.refresh();
    }

    _renderOptionsView(bodyEl, ctx) {
        const gs = ctx.gameState;
        const hud = ctx.hudScene;
        const acc = (gs && gs.accessibility) ? gs.accessibility : {};
        const list = document.createElement('div');
        list.className = 'hybrid-options-list';

        const sliders = [
            { label: 'Taille interface', val: `${Math.round((acc.uiScale || 1) * 100)}%`, minus: () => this._adjustAccessibilitySetting('uiScale', -0.05, 0.85, 1.2, 0.05), plus: () => this._adjustAccessibilitySetting('uiScale', 0.05, 0.85, 1.2, 0.05) },
            { label: 'Taille des textes', val: `${Math.round((acc.textScale || 1) * 100)}%`, minus: () => this._adjustAccessibilitySetting('textScale', -0.05, 0.9, 1.25, 0.05), plus: () => this._adjustAccessibilitySetting('textScale', 0.05, 0.9, 1.25, 0.05) },
            { label: 'Zoom caméra', val: `${(acc.cameraZoom || 1).toFixed(2)}x`, minus: () => this._adjustAccessibilitySetting('cameraZoom', -0.1, 1.0, 1.5, 0.05), plus: () => this._adjustAccessibilitySetting('cameraZoom', 0.1, 1.0, 1.5, 0.05) },
            { label: 'Vitesse caméra', val: `${Math.round((acc.cameraSpeed || 0.14) * 100)}%`, minus: () => this._adjustAccessibilitySetting('cameraSpeed', -0.05, 0.05, 0.45, 0.05), plus: () => this._adjustAccessibilitySetting('cameraSpeed', 0.05, 0.05, 0.45, 0.05) },
            { label: 'Volume musique', val: `${Math.round((acc.musicVolume !== undefined ? acc.musicVolume : 0.55) * 100)}%`, minus: () => this._adjustAccessibilitySetting('musicVolume', -0.1, 0, 1, 0.05), plus: () => this._adjustAccessibilitySetting('musicVolume', 0.1, 0, 1, 0.05) },
            { label: 'Volume effets SFX', val: `${Math.round((acc.sfxVolume !== undefined ? acc.sfxVolume : 0.85) * 100)}%`, minus: () => this._adjustAccessibilitySetting('sfxVolume', -0.1, 0, 1, 0.05), plus: () => this._adjustAccessibilitySetting('sfxVolume', 0.1, 0, 1, 0.05) }
        ];

        sliders.forEach((s) => {
            const row = document.createElement('div');
            row.className = 'hybrid-option-row';
            const lbl = document.createElement('span');
            lbl.textContent = s.label;

            const ctrl = document.createElement('div');
            ctrl.style.display = 'flex';
            ctrl.style.alignItems = 'center';
            ctrl.style.gap = '8px';

            const btnMinus = document.createElement('button');
            btnMinus.type = 'button';
            btnMinus.className = 'hybrid-btn hybrid-btn--small';
            btnMinus.textContent = '-';
            btnMinus.setAttribute('aria-label', `Diminuer ${s.label}`);
            btnMinus.addEventListener('click', s.minus);

            const valEl = document.createElement('strong');
            valEl.style.minWidth = '56px';
            valEl.style.textAlign = 'center';
            valEl.style.color = '#ffe37d';
            valEl.textContent = s.val;

            const btnPlus = document.createElement('button');
            btnPlus.type = 'button';
            btnPlus.className = 'hybrid-btn hybrid-btn--small';
            btnPlus.textContent = '+';
            btnPlus.setAttribute('aria-label', `Augmenter ${s.label}`);
            btnPlus.addEventListener('click', s.plus);

            ctrl.appendChild(btnMinus);
            ctrl.appendChild(valEl);
            ctrl.appendChild(btnPlus);
            row.appendChild(lbl);
            row.appendChild(ctrl);
            list.appendChild(row);
        });

        const togglesRow = document.createElement('div');
        togglesRow.className = 'hybrid-pause-actions';

        const shakeOn = acc.cameraShakeEnabled !== false;
        const btnShake = document.createElement('button');
        btnShake.type = 'button';
        btnShake.className = `hybrid-btn${shakeOn ? ' hybrid-btn--forest' : ''}`;
        btnShake.textContent = `Secousses caméra : ${shakeOn ? 'ON ✓' : 'OFF'}`;
        btnShake.addEventListener('click', () => this._toggleAccessibilityFlag('cameraShakeEnabled'));

        const motionOn = Boolean(acc.reducedMotion);
        const btnMotion = document.createElement('button');
        btnMotion.type = 'button';
        btnMotion.className = `hybrid-btn${motionOn ? ' hybrid-btn--forest' : ''}`;
        btnMotion.textContent = `Animations réduites : ${motionOn ? 'ON ✓' : 'OFF'}`;
        btnMotion.addEventListener('click', () => this._toggleAccessibilityFlag('reducedMotion'));

        const jumpAssistOn = Boolean(acc.jumpAssistEnabled);
        const btnJumpAssist = document.createElement('button');
        btnJumpAssist.type = 'button';
        btnJumpAssist.className = `hybrid-btn${jumpAssistOn ? ' hybrid-btn--forest' : ''}`;
        btnJumpAssist.textContent = `Aide au saut : ${jumpAssistOn ? 'ON ✓' : 'OFF'}`;
        btnJumpAssist.addEventListener('click', () => this._toggleAccessibilityFlag('jumpAssistEnabled'));

        const isMuted = Boolean(typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.isMuted === 'function' && window.audioManager.isMuted());
        const btnMute = document.createElement('button');
        btnMute.type = 'button';
        btnMute.className = `hybrid-btn${!isMuted ? ' hybrid-btn--forest' : ' hybrid-btn--danger'}`;
        btnMute.textContent = isMuted ? 'Audio : MUET [N]' : 'Audio : ACTIF [N]';
        btnMute.addEventListener('click', () => {
            if (hud && typeof hud.toggleAudioMute === 'function') {
                hud.toggleAudioMute();
            } else if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.toggleMute === 'function') {
                window.audioManager.toggleMute();
            }
            this.refresh();
        });

        const btnSave = document.createElement('button');
        btnSave.type = 'button';
        btnSave.className = 'hybrid-btn hybrid-btn--forest';
        btnSave.textContent = 'Sauvegarder la partie';
        btnSave.addEventListener('click', () => {
            if (hud && typeof hud._handleManualSave === 'function') {
                hud._handleManualSave();
            } else if (gs && typeof gs.save === 'function') {
                gs.save();
            }
        });

        const btnLoad = document.createElement('button');
        btnLoad.type = 'button';
        btnLoad.className = 'hybrid-btn';
        btnLoad.textContent = 'Charger la sauvegarde';
        btnLoad.addEventListener('click', () => {
            if (hud && typeof hud._handleManualLoad === 'function') {
                hud._handleManualLoad();
            } else if (gs && typeof gs.load === 'function') {
                gs.load();
                this.refresh();
            }
        });

        togglesRow.appendChild(btnShake);
        togglesRow.appendChild(btnMotion);
        togglesRow.appendChild(btnJumpAssist);
        togglesRow.appendChild(btnMute);
        togglesRow.appendChild(btnSave);
        togglesRow.appendChild(btnLoad);
        list.appendChild(togglesRow);

        const rgpdHint = document.createElement('div');
        rgpdHint.style.fontSize = '11px';
        rgpdHint.style.color = '#b0a28c';
        rgpdHint.textContent = 'Les réglages et la progression sont sauvegardés localement uniquement si vous avez accepté le bandeau RGPD.';
        list.appendChild(rgpdHint);

        bodyEl.appendChild(list);
    }

    _renderShopView(bodyEl, ctx) {
        const gs = ctx.gameState;
        const hud = ctx.hudScene;
        const offers = (hud && typeof hud._getShopOffers === 'function')
            ? hud._getShopOffers()
            : [
                { id: 'buy_potion', kind: 'buy', label: 'Acheter Potion de Soin (+30 PV)', icon: 'potion', price: 15, item: { id: 'potion', name: 'Potion de Soin', qty: 1, iconKey: 'item_potion' } },
                { id: 'buy_stew', kind: 'buy', label: 'Acheter Ragoût du Voyageur (+50 PV/END)', icon: 'food_stew', price: 25, item: { id: 'food_stew', name: 'Ragoût du Voyageur', qty: 1, iconKey: 'item_food_stew' } },
                { id: 'sell_wood', kind: 'sell', label: 'Vendre Bois (x3)', icon: 'wood', itemId: 'wood', qty: 3, rewardGold: 10 },
                { id: 'sell_fiber', kind: 'sell', label: 'Vendre Fibre sauvage (x3)', icon: 'fiber', itemId: 'fiber', qty: 3, rewardGold: 10 },
                { id: 'sell_copper', kind: 'sell', label: 'Vendre Minerai de Cuivre (x1)', icon: 'copper', itemId: 'copper', qty: 1, rewardGold: 15 }
            ];
        const gold = (gs && gs.player && gs.player.gold) || 0;

        const intro = document.createElement('div');
        intro.className = 'hybrid-card';
        intro.style.marginBottom = '8px';
        intro.textContent = `Bienvenue à l'étal de Lyra ! Bourse actuelle : ${gold} Or`;
        bodyEl.appendChild(intro);

        const feedbackText = (hud && hud._shopFeedback) || this._shopFeedback;
        if (feedbackText) {
            const fb = document.createElement('div');
            fb.className = 'hybrid-feedback';
            fb.style.marginBottom = '8px';
            fb.textContent = feedbackText;
            bodyEl.appendChild(fb);
        }

        const list = document.createElement('div');
        list.className = 'hybrid-shop-list';

        offers.forEach((offer, idx) => {
            const row = document.createElement('div');
            row.className = 'hybrid-shop-row';

            const left = document.createElement('div');
            left.style.display = 'flex';
            left.style.alignItems = 'center';
            left.style.gap = '10px';

            const img = document.createElement('img');
            img.className = 'hybrid-pixel-icon';
            img.width = 32;
            img.height = 32;
            img.alt = offer.label;
            img.src = this.resolveItemIconPath(offer.item || offer.icon || offer.itemId);
            left.appendChild(img);

            let canDo = false;
            let priceLabel = '';
            if (offer.kind === 'buy') {
                canDo = gold >= offer.price;
                priceLabel = `Coût : ${offer.price} Or`;
            } else {
                const owned = gs && typeof gs.getItemCount === 'function' ? gs.getItemCount(offer.itemId) : 0;
                canDo = owned >= offer.qty;
                priceLabel = `Gain : +${offer.rewardGold} Or (Sac : ${owned})`;
            }

            const textWrap = document.createElement('div');
            const lbl = document.createElement('div');
            lbl.style.fontWeight = '600';
            lbl.textContent = offer.label;
            const sub = document.createElement('div');
            sub.style.color = '#d4a438';
            sub.style.fontSize = '11px';
            sub.textContent = priceLabel;
            textWrap.appendChild(lbl);
            textWrap.appendChild(sub);
            left.appendChild(textWrap);
            row.appendChild(left);

            const actionBtn = document.createElement('button');
            actionBtn.type = 'button';
            actionBtn.className = `hybrid-btn${canDo ? ' hybrid-btn--forest' : ''}`;
            actionBtn.textContent = offer.kind === 'buy'
                ? (canDo ? 'Acheter' : 'Or insuffisant')
                : (canDo ? 'Vendre' : 'Stock bas');
            if (!canDo) {
                actionBtn.disabled = true;
                actionBtn.setAttribute('aria-disabled', 'true');
            }
            actionBtn.addEventListener('click', () => {
                if (hud && typeof hud._tryShopOffer === 'function') {
                    hud._tryShopOffer(idx);
                    this.refresh();
                    return;
                }
                if (!gs || !gs.player) return;
                if (offer.kind === 'buy' && gs.player.gold >= offer.price) {
                    gs.player.gold -= offer.price;
                    gs.addItem(Object.assign({}, offer.item));
                    this._shopFeedback = `Acheté : ${offer.item.name} (-${offer.price} Or) !`;
                } else if (offer.kind === 'sell' && gs.hasItem(offer.itemId, offer.qty)) {
                    gs.removeItem(offer.itemId, offer.qty);
                    gs.player.gold += offer.rewardGold;
                    this._shopFeedback = `Vendu ! +${offer.rewardGold} Or`;
                }
                this.refresh();
            });
            row.appendChild(actionBtn);
            list.appendChild(row);
        });

        bodyEl.appendChild(list);
    }

    _renderPauseView(bodyEl, ctx) {
        const gs = ctx.gameState;
        const hud = ctx.hudScene;
        const acc = (gs && gs.accessibility) ? gs.accessibility : { cameraShakeEnabled: true, reducedMotion: false };

        const card = document.createElement('div');
        card.className = 'hybrid-card';
        card.style.marginBottom = '10px';
        card.textContent = 'Jeu en pause — Sélectionnez une action ou ajustez vos préférences rapides.';
        bodyEl.appendChild(card);

        const actions = document.createElement('div');
        actions.className = 'hybrid-pause-actions';

        const btnResume = document.createElement('button');
        btnResume.type = 'button';
        btnResume.className = 'hybrid-btn hybrid-btn--forest';
        btnResume.textContent = 'Reprendre la partie';
        btnResume.addEventListener('click', () => this.closeMenu());

        const btnOptions = document.createElement('button');
        btnOptions.type = 'button';
        btnOptions.className = 'hybrid-btn';
        btnOptions.textContent = 'Options complètes';
        btnOptions.addEventListener('click', () => this.switchTab('OPTIONS'));

        const btnSave = document.createElement('button');
        btnSave.type = 'button';
        btnSave.className = 'hybrid-btn hybrid-btn--gold';
        btnSave.textContent = 'Sauvegarder';
        btnSave.addEventListener('click', () => {
            if (hud && typeof hud._handleManualSave === 'function') {
                hud._handleManualSave();
            } else if (gs && typeof gs.save === 'function') {
                gs.save();
            }
        });

        const btnShake = document.createElement('button');
        btnShake.type = 'button';
        btnShake.className = 'hybrid-btn';
        btnShake.textContent = `Secousses : ${acc.cameraShakeEnabled !== false ? 'ON ✓' : 'OFF'}`;
        btnShake.addEventListener('click', () => this._toggleAccessibilityFlag('cameraShakeEnabled'));

        const btnMotion = document.createElement('button');
        btnMotion.type = 'button';
        btnMotion.className = 'hybrid-btn';
        btnMotion.textContent = `Animations réduites : ${acc.reducedMotion ? 'ON ✓' : 'OFF'}`;
        btnMotion.addEventListener('click', () => this._toggleAccessibilityFlag('reducedMotion'));

        const btnMainMenu = document.createElement('button');
        btnMainMenu.type = 'button';
        btnMainMenu.className = 'hybrid-btn hybrid-btn--danger';
        btnMainMenu.textContent = 'Menu Principal';
        btnMainMenu.addEventListener('click', () => {
            this.closeMenu();
            if (hud && typeof hud.showMainMenu === 'function') {
                hud.showMainMenu();
            }
        });

        actions.appendChild(btnResume);
        actions.appendChild(btnOptions);
        actions.appendChild(btnSave);
        actions.appendChild(btnShake);
        actions.appendChild(btnMotion);
        actions.appendChild(btnMainMenu);
        bodyEl.appendChild(actions);
    }
}

const hybridUIInstance = new HybridUIManager();

if (typeof window !== 'undefined') {
    window.HybridUIManager = HybridUIManager;
    window.hybridUI = hybridUIInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        HybridUIManager,
        hybridUI: hybridUIInstance,
        HYBRID_ITEM_KEY_MAP,
        HYBRID_TABS
    };
}
