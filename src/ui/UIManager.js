/**
 * src/ui/UIManager.js
 * Coordinateur central de l'interface :
 * - Isolation stricte des clics UI vs clics Monde (un clic sur l'UI ne déclenche JAMAIS une action monde)
 * - Registre des zones interactives HUD (Portrait, Minimap, ActionBar, Toolbar, Objectifs, Boutons)
 * - Pile de modales / focus (Main Menu, Dialogues, Menus, Écran de défaite, Menu contextuel)
 * - Application centralisée des réglages d'accessibilité (zoom caméra, vitesse caméra, échelles UI/texte, volumes)
 * Compatible Browser (window.UIManager) & Node.js (CommonJS).
 */

class UIManager {
    constructor() {
        this._regions = new Map();
        this._hudScene = null;
        this._worldScene = null;
        this._platformerScene = null;
        this._consumedUntilMs = 0;
        this._modalStack = [];
    }

    attachHUDScene(scene) {
        this._hudScene = scene || null;
        this._regions.clear();
        if (typeof window !== 'undefined') {
            if (window.tooltipManager && typeof window.tooltipManager.attachScene === 'function') {
                window.tooltipManager.attachScene(scene);
            }
            if (window.notificationManager && typeof window.notificationManager.attachScene === 'function') {
                window.notificationManager.attachScene(scene);
            }
            if (window.contextMenuManager && typeof window.contextMenuManager.attachScene === 'function') {
                window.contextMenuManager.attachScene(scene);
            }
            if (window.cursorManager && typeof window.cursorManager.attachCanvas === 'function') {
                window.cursorManager.attachCanvas(scene);
            }
            if (window.inputContextController && typeof window.inputContextController.attach === 'function') {
                window.inputContextController.attach({
                    uiManager: this,
                    inputManager: window.inputManager,
                    hybridUI: window.hybridUI,
                    contextMenuController: window.contextMenuController,
                    hudScene: this._hudScene,
                    worldScene: this._worldScene,
                    platformerScene: this._platformerScene
                });
            }
        }
    }

    attachWorldScene(scene) {
        this._worldScene = scene || null;
        if (scene) {
            this._platformerScene = null;
        }
        if (typeof window !== 'undefined' && window.cursorManager && typeof window.cursorManager.attachCanvas === 'function') {
            window.cursorManager.attachCanvas(scene);
        }
        if (typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.attach === 'function') {
            window.inputContextController.attach({
                uiManager: this,
                inputManager: window.inputManager,
                hybridUI: window.hybridUI,
                contextMenuController: window.contextMenuController,
                hudScene: this._hudScene,
                worldScene: this._worldScene,
                platformerScene: this._platformerScene
            });
        }
        this.applyAccessibility(scene);
    }

    attachPlatformerScene(scene) {
        this._platformerScene = scene || null;
        if (typeof window !== 'undefined' && window.cursorManager && typeof window.cursorManager.attachCanvas === 'function') {
            window.cursorManager.attachCanvas(scene);
        }
        if (typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.attach === 'function') {
            window.inputContextController.attach({
                uiManager: this,
                inputManager: window.inputManager,
                hybridUI: window.hybridUI,
                contextMenuController: window.contextMenuController,
                hudScene: this._hudScene,
                worldScene: this._worldScene,
                platformerScene: this._platformerScene
            });
        }
        if (scene) {
            this.applyAccessibility(scene);
        }
    }

    registerRegion(id, rectOrGetter) {
        if (!id || !rectOrGetter) return;
        this._regions.set(id, rectOrGetter);
    }

    unregisterRegion(id) {
        this._regions.delete(id);
    }

    clearRegions() {
        this._regions.clear();
    }

    pushModal(name) {
        if (!name) return;
        this._modalStack = this._modalStack.filter(m => m !== name);
        this._modalStack.push(name);
    }

    popModal(name = null) {
        if (!name) {
            this._modalStack.pop();
            return;
        }
        this._modalStack = this._modalStack.filter(m => m !== name);
    }

    hasActiveModal() {
        if (this._modalStack.length > 0) return true;
        if (this._hudScene && (this._hudScene.isMenuActive || this._hudScene.isDialogueActive || this._hudScene.isMainMenuActive || this._hudScene.isDefeatModalActive)) {
            return true;
        }
        if (typeof window !== 'undefined' && window.contextMenuManager && window.contextMenuManager.isOpen) {
            return true;
        }
        if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen) {
            return true;
        }
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen()) {
            return true;
        }
        return false;
    }

    consumePointerClick(durationMs = 140) {
        this._consumedUntilMs = Date.now() + Math.max(40, durationMs);
    }

    wasClickConsumed() {
        return Date.now() <= this._consumedUntilMs;
    }

    /**
     * Vérifie si un pointeur (coordonnées écran 800x600) survole un élément UI ou une modale active.
     */
    isPointerOverUI(pointerOrX, optY = null) {
        if (this.hasActiveModal()) return true;

        let x = 0;
        let y = 0;
        if (pointerOrX && typeof pointerOrX === 'object') {
            x = typeof pointerOrX.x === 'number' ? pointerOrX.x : 0;
            y = typeof pointerOrX.y === 'number' ? pointerOrX.y : 0;
        } else {
            x = typeof pointerOrX === 'number' ? pointerOrX : 0;
            y = typeof optY === 'number' ? optY : 0;
        }

        if (typeof window !== 'undefined' && window.contextMenuManager && window.contextMenuManager.containsPoint(x, y)) {
            return true;
        }
        if (typeof window !== 'undefined' && window.contextMenuController &&
            typeof window.contextMenuController.containsPhaserPoint === 'function' &&
            window.contextMenuController.containsPhaserPoint(x, y)) {
            return true;
        }
        if (typeof window !== 'undefined' && window.hybridUI &&
            typeof window.hybridUI.isPointerOverDomUI === 'function' &&
            window.hybridUI.isPointerOverDomUI(x, y)) {
            return true;
        }

        for (const entry of this._regions.values()) {
            const rect = typeof entry === 'function' ? entry() : entry;
            if (!rect || rect.visible === false) continue;
            if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
                return true;
            }
        }
        return false;
    }

    /**
     * Applique les préférences d'accessibilité (zoom, vitesse de caméra, reduced-motion, volumes).
     */
    applyAccessibility(worldScene = null) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !gs.accessibility) return;
        const acc = gs.accessibility;

        const activeDefault = (this._hudScene && this._hudScene._platformerMode && this._platformerScene)
            ? this._platformerScene
            : this._worldScene;
        const ws = worldScene || activeDefault;
        if (ws && ws.cameras && ws.cameras.main) {
            const cam = ws.cameras.main;
            const zoom = typeof acc.cameraZoom === 'number' && Number.isFinite(acc.cameraZoom)
                ? Math.max(1.0, Math.min(1.5, acc.cameraZoom))
                : 1.0;
            if (typeof cam.setZoom === 'function') {
                cam.setZoom(zoom);
            }
            const camSpeed = typeof acc.cameraSpeed === 'number' && Number.isFinite(acc.cameraSpeed)
                ? Math.max(0.05, Math.min(0.45, acc.cameraSpeed))
                : 0.14;
            if (typeof cam.setLerp === 'function') {
                cam.setLerp(camSpeed, camSpeed);
            }
        }

        if (typeof window !== 'undefined' && window.audioManager) {
            if (typeof acc.musicVolume === 'number' && typeof window.audioManager.setMusicVolume === 'function') {
                window.audioManager.setMusicVolume(acc.musicVolume);
            }
            if (typeof acc.sfxVolume === 'number' && typeof window.audioManager.setSfxVolume === 'function') {
                window.audioManager.setSfxVolume(acc.sfxVolume);
            }
        }

        if (typeof document !== 'undefined' && document.body && document.body.classList && typeof document.body.classList.toggle === 'function') {
            document.body.classList.toggle('reduced-motion', Boolean(acc.reducedMotion));
        }

        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.applyAccessibility === 'function') {
            window.hybridUI.applyAccessibility(acc);
        }
    }
}

const uiManagerInstance = new UIManager();

if (typeof window !== 'undefined') {
    window.UIManager = UIManager;
    window.uiManager = uiManagerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { UIManager, uiManager: uiManagerInstance };
}
