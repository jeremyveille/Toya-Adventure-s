/**
 * src/ui/dom/InputContextController.js
 * Arbitre d'entrées et de contexte entre le monde Phaser et la couche DOM HTML/CSS :
 * - Capture clavier DOM (inputs/textareas/[data-capture-keys="true"]) désactivant Phaser KeyboardPlugin
 * - Blocage des entrées monde quand un modal DOM, menu contextuel ou champ texte est actif
 * - Consommation propre des clics DOM (uiManager.consumePointerClick, _isHoldingMove, _mouseState)
 * - Menus contextuels monde style Kaetram (ennemi, boss, PNJ, ressource, établi, coffre, porte, terrain libre)
 * Compatible Browser (window.InputContextController / window.inputContextController) & Node.js (CommonJS).
 */

const INPUT_CTX_CAPTURE_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

class InputContextController {
    constructor() {
        this._deps = {};
        this._listenersBound = false;
        this._lastKeyboardCaptured = null;
        this._lastDomPointerDownAt = 0;
        this._boundFocusIn = null;
        this._boundFocusOut = null;
        this._boundWindowBlur = null;
        this._boundOverlayPointerDown = null;
    }

    _getUiManager() {
        return this._deps.uiManager || (typeof window !== 'undefined' ? window.uiManager : null);
    }

    _getInputManager() {
        return this._deps.inputManager || (typeof window !== 'undefined' ? window.inputManager : null);
    }

    _getHybridUI() {
        return this._deps.hybridUI || (typeof window !== 'undefined' ? window.hybridUI : null);
    }

    _getContextMenuController() {
        return this._deps.contextMenuController || (typeof window !== 'undefined' ? window.contextMenuController : null);
    }

    _getHudScene() {
        const ui = this._getUiManager();
        return this._deps.hudScene || (ui && ui._hudScene) || null;
    }

    _getWorldScene() {
        const ui = this._getUiManager();
        const hud = this._getHudScene();
        if (hud && hud._platformerMode && hud._platformerScene) {
            return hud._platformerScene;
        }
        if (this._deps.platformerScene) {
            const ps = this._deps.platformerScene;
            const psActive = ps.sys && typeof ps.sys.isActive === 'function'
                ? ps.sys.isActive()
                : Boolean(hud && hud._platformerMode);
            if (psActive) return ps;
        }
        if (ui && ui._platformerScene && hud && hud._platformerMode) {
            return ui._platformerScene;
        }
        if (hud && hud.scene && typeof hud.scene.get === 'function') {
            const ps = hud.scene.get('PlatformerScene');
            if (ps && typeof hud.scene.isActive === 'function' && hud.scene.isActive('PlatformerScene')) {
                return ps;
            }
        }
        if (this._deps.worldScene) return this._deps.worldScene;
        if (ui && ui._worldScene) return ui._worldScene;
        if (hud && hud.scene && typeof hud.scene.get === 'function') {
            return hud.scene.get('WorldScene');
        }
        return null;
    }

    _collectScenes() {
        const scenes = [];
        const addScene = (s) => {
            if (s && !scenes.includes(s)) scenes.push(s);
        };
        addScene(this._getWorldScene());
        addScene(this._getHudScene());
        addScene(this._deps.worldScene);
        addScene(this._deps.platformerScene);
        const ui = this._getUiManager();
        if (ui) {
            addScene(ui._worldScene);
            addScene(ui._platformerScene);
            addScene(ui._hudScene);
        }
        if (typeof window !== 'undefined' && window.Phaser && Array.isArray(window.Phaser.GAMES)) {
            window.Phaser.GAMES.forEach((g) => {
                if (g && g.scene && Array.isArray(g.scene.scenes)) {
                    g.scene.scenes.forEach(addScene);
                }
            });
        }
        return scenes;
    }

    _isCaptureElement(el) {
        if (!el || typeof el !== 'object') return false;
        const tag = el.tagName ? String(el.tagName).toUpperCase() : '';
        if (INPUT_CTX_CAPTURE_TAGS.includes(tag)) return true;
        if (el.isContentEditable === true) return true;
        if (typeof el.getAttribute === 'function' && el.getAttribute('data-capture-keys') === 'true') {
            return true;
        }
        if (el.dataset && el.dataset.captureKeys === 'true') {
            return true;
        }
        if (typeof el.closest === 'function' && el.closest('[data-capture-keys="true"]')) {
            return true;
        }
        return false;
    }

    _syncPhaserKeyboardCapture(captured) {
        const nextState = Boolean(captured);
        const scenes = this._collectScenes();
        scenes.forEach((sc) => {
            const kb = sc && sc.input && sc.input.keyboard;
            if (!kb) return;
            if (nextState) {
                if ('enabled' in kb) kb.enabled = false;
                if (kb.manager && 'preventDefault' in kb.manager) {
                    kb.manager.preventDefault = false;
                }
                if (typeof kb.disableGlobalCapture === 'function') {
                    kb.disableGlobalCapture();
                }
            } else {
                if ('enabled' in kb) kb.enabled = true;
                if (kb.manager && 'preventDefault' in kb.manager) {
                    kb.manager.preventDefault = true;
                }
                if (typeof kb.enableGlobalCapture === 'function') {
                    kb.enableGlobalCapture();
                }
            }
        });
        this._lastKeyboardCaptured = nextState;
    }

    /**
     * Relie les gestionnaires d'interface et écoute les événements focus/pointeur DOM.
     */
    attach(deps = {}) {
        if (deps && typeof deps === 'object') {
            Object.assign(this._deps, deps);
        }

        if (this._listenersBound && deps && deps.forceRebind) {
            this.detach();
        }

        if (!this._listenersBound && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            this._boundFocusIn = (e) => {
                const target = (e && e.target) ? e.target : document.activeElement;
                const captured = this._isCaptureElement(target) || this._isCaptureElement(document.activeElement);
                this._syncPhaserKeyboardCapture(captured);
            };
            this._boundFocusOut = (e) => {
                const nextTarget = (e && e.relatedTarget) ? e.relatedTarget : null;
                const captured = this._isCaptureElement(nextTarget);
                this._syncPhaserKeyboardCapture(captured);
                if (!nextTarget && typeof setTimeout === 'function' && typeof document !== 'undefined' &&
                    document.activeElement && this._isCaptureElement(document.activeElement)) {
                    setTimeout(() => {
                        this.isDomInputCaptured();
                    }, 0);
                }
            };
            this._boundWindowBlur = () => {
                this._syncPhaserKeyboardCapture(false);
            };
            this._boundOverlayPointerDown = (e) => {
                const overlay = document.getElementById('ui-overlay');
                if (!overlay) return;
                const t = e && e.target;
                if (t && (t === overlay || (typeof overlay.contains === 'function' && overlay.contains(t)))) {
                    if (t !== overlay || this.isDomBlockingWorldInput()) {
                        this.notifyDomPointerInteraction();
                    }
                }
            };

            document.addEventListener('focusin', this._boundFocusIn, true);
            document.addEventListener('focusout', this._boundFocusOut, true);
            document.addEventListener('pointerdown', this._boundOverlayPointerDown, true);
            document.addEventListener('mousedown', this._boundOverlayPointerDown, true);
            if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                window.addEventListener('blur', this._boundWindowBlur);
            }
            this._listenersBound = true;
        }

        this._syncPhaserKeyboardCapture(this.isDomInputCaptured());
        return this;
    }

    /**
     * Détache proprement les écouteurs DOM/fenêtre.
     */
    detach() {
        if (!this._listenersBound) return this;
        if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            if (this._boundFocusIn) document.removeEventListener('focusin', this._boundFocusIn, true);
            if (this._boundFocusOut) document.removeEventListener('focusout', this._boundFocusOut, true);
            if (this._boundOverlayPointerDown) {
                document.removeEventListener('pointerdown', this._boundOverlayPointerDown, true);
                document.removeEventListener('mousedown', this._boundOverlayPointerDown, true);
            }
        }
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function' && this._boundWindowBlur) {
            window.removeEventListener('blur', this._boundWindowBlur);
        }
        this._boundFocusIn = null;
        this._boundFocusOut = null;
        this._boundWindowBlur = null;
        this._boundOverlayPointerDown = null;
        this._listenersBound = false;
        this._lastDomPointerDownAt = 0;
        return this;
    }

    /**
     * Indique si le focus clavier est actuellement capturé par un champ DOM.
     * Synchronise aussi la capture clavier Phaser.
     */
    isDomInputCaptured() {
        const active = (typeof document !== 'undefined') ? document.activeElement : null;
        const captured = this._isCaptureElement(active);
        if (this._lastKeyboardCaptured !== captured) {
            this._syncPhaserKeyboardCapture(captured);
        }
        return captured;
    }

    /**
     * Indique si l'interface DOM bloque les entrées monde (modal ouvert, menu contextuel ou saisie texte).
     */
    isDomBlockingWorldInput() {
        const hybridUI = this._getHybridUI();
        if (hybridUI && typeof hybridUI.isOpen === 'function' && hybridUI.isOpen()) {
            return true;
        }
        const cmc = this._getContextMenuController();
        if (cmc && cmc.isOpen) {
            return true;
        }
        if (typeof window !== 'undefined' && window.contextMenuManager && window.contextMenuManager.isOpen) {
            return true;
        }
        return this.isDomInputCaptured();
    }

    /**
     * Indique si un clic DOM récent sur l'overlay a déjà consommé le pointeur.
     */
    wasDomClickConsumed(windowMs = 180) {
        return Boolean(this._lastDomPointerDownAt > 0 && (Date.now() - this._lastDomPointerDownAt) < windowMs);
    }

    /**
     * Empêche un clic ou glisser DOM de fuiter vers WorldScene ou InputManager.
     */
    notifyDomPointerInteraction() {
        this._lastDomPointerDownAt = Date.now();
        const ui = this._getUiManager();
        if (ui && typeof ui.consumePointerClick === 'function') {
            ui.consumePointerClick(180);
        }
        [
            this._getWorldScene(),
            this._deps.worldScene,
            this._deps.platformerScene,
            ui && ui._worldScene,
            ui && ui._platformerScene
        ].forEach((sc) => {
            if (sc) sc._isHoldingMove = false;
        });
        const im = this._getInputManager();
        if (im && im._mouseState) {
            im._mouseState.leftJustDown = false;
            im._mouseState.rightJustDown = false;
        }
    }

    _notify(message, type = 'info', duration = 2000) {
        if (typeof window !== 'undefined' && window.notificationManager && typeof window.notificationManager.show === 'function') {
            window.notificationManager.show(message, type, duration);
        }
    }

    _announce(message) {
        if (typeof window !== 'undefined' && typeof window.announce === 'function' && message) {
            window.announce(message);
        }
    }

    _examineWorldTarget(picked) {
        if (!picked) return;
        let msg = picked.label || 'Élément du monde';
        if (picked.kind === 'npc' && picked.target && picked.target.npcData) {
            const npc = picked.target.npcData;
            msg = `${npc.name || 'Habitant'} — Prêt à discuter.`;
        } else if (picked.kind === 'enemy' || picked.kind === 'boss') {
            const t = picked.target;
            const hpStr = (t && typeof t.hp === 'number') ? ` (${Math.max(0, Math.ceil(t.hp))}/${t.maxHp || t.hp} PV)` : '';
            msg = `${picked.label || 'Créature hostile'}${hpStr}.`;
        } else if (picked.kind === 'resource') {
            msg = `Ressource : ${picked.label || picked.resourceType || 'Matériau'}.`;
        } else if (picked.kind === 'workbench') {
            msg = "Établi d'artisanat : permet de forger armes, outils et potions.";
        } else if (picked.kind === 'chest') {
            msg = picked.canInteract === false ? 'Ce coffre a déjà été pillé.' : 'Un coffre scellé contenant peut-être un trésor.';
        } else if (picked.kind === 'altar') {
            msg = "Autel runique ancien vibrant d'énergie.";
        } else if (picked.kind === 'platformer_entrance') {
            msg = `${picked.label || 'Passage souterrain'} — Descente vers le donjon en vue latérale.`;
        }
        this._notify(msg, 'info', 2200);
        this._announce(msg);
    }

    _placeWorldMarker(worldX, worldY, ws) {
        if (!ws || !ws.mapDiscovery || typeof ws.mapDiscovery.setPersonalMarker !== 'function') return null;
        const mapName = ws.targetMapName || (ws.currentMapData && ws.currentMapData.name) || 'Village';
        const ts = (ws.currentMapData && ws.currentMapData.tileSize) || 64;
        const tx = Math.floor(worldX / ts);
        const ty = Math.floor(worldY / ts);
        const marker = ws.mapDiscovery.setPersonalMarker(mapName, tx, ty, 'Repère');
        if (typeof ws._syncDiscoveryPersistence === 'function') {
            ws._syncDiscoveryPersistence();
        }
        const hud = this._getHudScene();
        if (hud) hud._hudDirty = true;
        if (marker) {
            this._notify(`Repère posé en (${tx}, ${ty}).`, 'info', 1600);
            this._announce(`Repère posé sur la carte en ${tx}, ${ty}.`);
        } else {
            this._notify(`Repère retiré en (${tx}, ${ty}).`, 'info', 1400);
            this._announce(`Repère retiré en ${tx}, ${ty}.`);
        }
        return marker;
    }

    /**
     * Génère les options contextuelles style Kaetram pour une position monde.
     */
    buildWorldContextOptions(worldX, worldY, worldScene = null) {
        const ws = worldScene || this._getWorldScene();
        const picked = (ws && ws.interactionManager && typeof ws.interactionManager.pickWorldTarget === 'function')
            ? ws.interactionManager.pickWorldTarget(worldX, worldY, ws)
            : null;

        if (picked) {
            const opts = [];
            const kind = picked.kind;

            if (kind === 'enemy' || kind === 'boss') {
                opts.push({
                    label: `Attaquer ${picked.label || 'la cible'}`,
                    variant: 'danger',
                    onClick: () => {
                        if (ws && typeof ws.startSmartInteraction === 'function') {
                            ws.startSmartInteraction(picked);
                        }
                    }
                });
            } else if (kind === 'npc') {
                const npcName = (picked.target && picked.target.npcData && picked.target.npcData.name) || '';
                const talkLabel = (picked.label && /^parler/i.test(picked.label))
                    ? picked.label
                    : `Parler à ${npcName || 'habitant'}`;
                opts.push({
                    label: talkLabel,
                    variant: 'forest',
                    onClick: () => {
                        if (ws && typeof ws.startSmartInteraction === 'function') {
                            ws.startSmartInteraction(picked);
                        }
                    }
                });
            } else if (kind === 'resource') {
                opts.push({
                    label: picked.label || 'Récolter',
                    variant: 'forest',
                    onClick: () => {
                        if (ws && typeof ws.startSmartInteraction === 'function') {
                            ws.startSmartInteraction(picked);
                        }
                    }
                });
            } else if (kind === 'workbench') {
                opts.push({
                    label: "Utiliser l'établi",
                    variant: 'forest',
                    onClick: () => {
                        if (ws && typeof ws.startSmartInteraction === 'function') {
                            ws.startSmartInteraction(picked);
                        }
                    }
                });
            } else if (kind === 'chest') {
                const isOpened = picked.canInteract === false || Boolean(picked.target && picked.target.chestData && picked.target.chestData.opened);
                if (!isOpened) {
                    opts.push({
                        label: 'Ouvrir le coffre',
                        variant: 'forest',
                        onClick: () => {
                            if (ws && typeof ws.startSmartInteraction === 'function') {
                                ws.startSmartInteraction(picked);
                            }
                        }
                    });
                }
            } else if (kind === 'platformer_entrance') {
                opts.push({
                    label: 'Descendre',
                    variant: 'forest',
                    onClick: () => {
                        if (ws && typeof ws.startSmartInteraction === 'function') {
                            ws.startSmartInteraction(picked);
                        }
                    }
                });
            } else {
                // door | altar | gate | pickup | sign
                if (picked.canInteract !== false) {
                    opts.push({
                        label: picked.label || 'Interagir',
                        variant: 'forest',
                        onClick: () => {
                            if (ws && typeof ws.startSmartInteraction === 'function') {
                                ws.startSmartInteraction(picked);
                            }
                        }
                    });
                }
            }

            opts.push({
                label: 'Examiner',
                onClick: () => this._examineWorldTarget(picked)
            });
            return opts;
        }

        // Terrain libre
        return [
            {
                label: 'Marcher ici',
                variant: 'forest',
                onClick: () => {
                    if (ws && typeof ws.navigateToWorldPoint === 'function') {
                        if (typeof ws.cancelPendingAction === 'function') ws.cancelPendingAction('ground_click');
                        ws.navigateToWorldPoint(worldX, worldY, { showMarker: true });
                    }
                }
            },
            {
                label: 'Esquiver ici',
                onClick: () => {
                    if (ws && ws.player && typeof ws.player.performDodge === 'function') {
                        if (typeof ws.cancelPendingAction === 'function') ws.cancelPendingAction('dodge');
                        if (typeof ws.player.clearMovePath === 'function') ws.player.clearMovePath();
                        ws.player.performDodge(worldX - ws.player.x, worldY - ws.player.y);
                    }
                }
            },
            {
                label: 'Poser un repère',
                onClick: () => this._placeWorldMarker(worldX, worldY, ws)
            }
        ];
    }

    /**
     * Ouvre le menu contextuel monde aux coordonnées écran Phaser converties en viewport CSS.
     */
    openWorldContextMenu(worldX, worldY, phaserScreenX, phaserScreenY, worldScene = null) {
        const ws = worldScene || this._getWorldScene();
        const options = this.buildWorldContextOptions(worldX, worldY, ws);
        if (!Array.isArray(options) || options.length === 0) return false;

        this.notifyDomPointerInteraction();

        const hybridUI = this._getHybridUI();
        const vp = (hybridUI && typeof hybridUI.phaserToViewport === 'function')
            ? hybridUI.phaserToViewport(phaserScreenX, phaserScreenY)
            : { x: phaserScreenX, y: phaserScreenY };

        const cmc = this._getContextMenuController();
        if (cmc && typeof cmc.open === 'function') {
            return Boolean(cmc.open(vp.x, vp.y, options));
        }
        if (typeof window !== 'undefined' && window.contextMenuManager && typeof window.contextMenuManager.open === 'function') {
            return Boolean(window.contextMenuManager.open(phaserScreenX, phaserScreenY, options));
        }
        return false;
    }
}

const inputContextControllerInstance = new InputContextController();

if (typeof window !== 'undefined') {
    window.InputContextController = InputContextController;
    window.inputContextController = inputContextControllerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { InputContextController, inputContextController: inputContextControllerInstance };
}
