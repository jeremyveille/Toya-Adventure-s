class HUDScene extends Phaser.Scene {
    constructor() {
        super({ key: 'HUDScene' });
    }

    preload() {
        let _preloadAssets = (typeof preloadSceneAssets === 'function')
            ? preloadSceneAssets
            : (typeof window !== 'undefined' && typeof window.preloadSceneAssets === 'function')
                ? window.preloadSceneAssets
                : null;
        if (!_preloadAssets && typeof require === 'function') {
            try {
                _preloadAssets = require('../data/assets.js').preloadSceneAssets;
            } catch (e1) {
                try {
                    _preloadAssets = require('./src/data/assets.js').preloadSceneAssets;
                } catch (e2) {
                    try {
                        _preloadAssets = require('../src/data/assets.js').preloadSceneAssets;
                    } catch (e3) {
                        _preloadAssets = null;
                    }
                }
            }
        }
        if (_preloadAssets) {
            _preloadAssets(this, ['item', 'ui', 'equipment']);
        }
    }

    create() {
        if (this.cameras && this.cameras.main) {
            this.cameras.main.roundPixels = true;
        }

        // UI Container principal
        this.uiGroup = this.add.group();
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.attachHUDScene === 'function') {
            window.uiManager.attachHUDScene(this);
        }

        // Helper de tracé de cadre Fantasy Bois Sculpté & Bronze Doré (via ThemeManager partagé)
        this._drawFantasyBox = (g, x, y, w, h, alpha = 0.94, variant = 'wood') => {
            if (typeof window !== 'undefined' && window.themeManager && typeof window.themeManager.drawPanel === 'function') {
                window.themeManager.drawPanel(g, x, y, w, h, { alpha, variant, rivets: true });
                return;
            }
            g.fillStyle(0x161018, alpha);
            g.fillRect(x - 2, y - 2, w + 4, h + 4);
            g.fillStyle(0x7a4826, alpha);
            g.fillRect(x, y, w, h);
            g.fillStyle(0x1e1513, alpha);
            g.fillRect(x + 4, y + 4, w - 8, h - 8);
            g.lineStyle(2, 0xd4a438);
            g.strokeRect(x + 4, y + 4, w - 8, h - 8);
        };

        // 1. Barre de dialogue cliquable 100 % souris (profondeur 20)
        this.dialogueBox = this.add.graphics().setDepth(20);
        this._drawFantasyBox(this.dialogueBox, 100, 408, 600, 126, 0.96);

        // Boîte du nom
        this.dialogueNameBox = this.add.graphics().setDepth(20);
        this._drawFantasyBox(this.dialogueNameBox, 120, 386, 200, 34, 1);

        this.dialogueName = this.add.text(132, 395, "", { fontSize: '12px', fontFamily: '"Press Start 2P", monospace', color: '#ffe37d', stroke: '#161018', strokeThickness: 2 }).setDepth(21);
        this.dialogueText = this.add.text(124, 430, "", { fontSize: '11px', fontFamily: '"Press Start 2P", monospace', color: '#fff8e6', wordWrap: { width: 552 }, lineSpacing: 7, stroke: '#161018', strokeThickness: 2 }).setDepth(21);

        // Triangle clignotant + bouton cliquable [Continuer ▸]
        this.dialogueIndicator = this.add.triangle(674, 514, 0, 0, 12, 0, 6, 9, 0xffe37d).setDepth(21);
        this.tweens.add({ targets: this.dialogueIndicator, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
        this.dialogueContinueText = this.add.text(566, 508, 'Continuer ▸', {
            fontSize: '8px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d',
            stroke: '#120b10',
            strokeThickness: 2
        }).setDepth(21);
        this.dialogueClickZone = (typeof this.add.zone === 'function')
            ? this.add.zone(400, 471, 600, 126).setDepth(22)
            : null;
        if (this.dialogueClickZone && typeof this.dialogueClickZone.setInteractive === 'function') {
            this.dialogueClickZone.setInteractive({ useHandCursor: true });
            this.dialogueClickZone.on('pointerdown', (ptr, lx, ly, evt) => {
                if (this._isDomPointerBlocked()) return;
                if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
                if (typeof window !== 'undefined' && window.uiManager) window.uiManager.consumePointerClick(180);
                if (this.isDialogueActive) {
                    this._advanceOrEndDialogue();
                }
            });
        }

        const dlgItems = [this.dialogueBox, this.dialogueNameBox, this.dialogueName, this.dialogueText, this.dialogueIndicator, this.dialogueContinueText];
        if (this.dialogueClickZone) dlgItems.push(this.dialogueClickZone);
        this.dialogueGroup = this.add.group(dlgItems);
        this.dialogueGroup.setVisible(false);

        const tmDlg = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        if (tmDlg && typeof tmDlg.createButton === 'function') {
            this.dialogueLoreBtn = tmDlg.createButton(this, 124, 505, 134, 20, 'En savoir plus', () => {
                this._openDialogueOptionalTopic();
            }, { depth: 23, fontSize: 7, variant: 'wood' });
            this.dialogueSkipBtn = tmDlg.createButton(this, 472, 505, 80, 20, 'Passer', () => {
                this.endDialogue();
            }, { depth: 23, fontSize: 7, variant: 'close' });
            if (this.dialogueLoreBtn) this.dialogueLoreBtn.setVisible(false);
            if (this.dialogueSkipBtn) this.dialogueSkipBtn.setVisible(false);
        } else {
            this.dialogueLoreBtn = null;
            this.dialogueSkipBtn = null;
        }

        this.isDialogueActive = false;
        this._dialogueFullText = '';
        this._dialoguePages = [];
        this._dialoguePageIdx = 0;
        this._dialogueOptionalTopic = null;
        this._dialogueSkippable = true;
        this._dialogueEndedAtMs = 0;

        // 2. Écran d'inventaire / Quêtes / Craft / Atelier / Talents / Carte / Options / Pause (profondeur 30)
        // Voile plein écran pour masquer proprement le HUD d'exploration derrière le menu
        this.menuBox = this.add.graphics().setDepth(30);
        this.menuBox.fillStyle(0x120c0a, 0.78);
        this.menuBox.fillRect(0, 0, 800, 600);
        this._drawFantasyBox(this.menuBox, 46, 36, 708, 524, 0.98);

        this.menuTitle = this.add.text(64, 52, "MENU", { fontSize: '15px', fontFamily: '"Press Start 2P", monospace', color: '#ffd54f', stroke: '#000', strokeThickness: 3 }).setDepth(31);
        this.menuContent = this.add.text(64, 114, "", { fontSize: '11px', fontFamily: '"Press Start 2P", monospace', color: '#f0ead6', lineSpacing: 5 }).setDepth(31);
        this.menuFooter = this.add.text(400, 542, "100% Souris : Cliquer onglets, glisser-déposer ou clic droit  |  [X] / [Échap] Fermer", {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#b0a28c',
            stroke: '#000',
            strokeThickness: 2
        }).setOrigin(0.5, 0.5).setDepth(31);

        this.itemIcons = [];
        this.extendedIcons = [];
        this.menuInteractiveWidgets = [];
        this.workbenchRecipes = [];
        this.workbenchOptions = {};
        this._craftFeedback = null;
        this._lastCraftedEquipCandidate = null;
        this.activeMenuType = null;
        this._inventoryFilter = 'all';
        this._questFilter = 'all';
        this._craftPageOffset = 0;
        this._dragState = null;
        this._dragGhost = null;
        this._equipDropRects = {};
        this._bagDropRect = { x: 58, y: 146, w: 388, h: 332 };
        this._lastMapMarkerTile = null;
        this._objectiveCollapsed = false;
        this.isMainMenuActive = false;
        this.isDefeatModalActive = false;
        this._mainMenuObjects = [];
        this._defeatModalObjects = [];
        this._hudToolbarButtons = [];
        this._hudTopButtons = [];
        this._platformerMode = false;
        this._platformerScene = null;
        this._boundGameplayScene = null;
        this._platformerStatusBg = null;
        this._platformerStatusTitle = null;
        this._platformerCheckpointText = null;
        this._platformerAssistBtn = null;
        this._platformerJumpBtn = null;

        this.mapOverlayGraphics = this.add.graphics().setDepth(31);
        this.mapOverlayGraphics.setVisible(false);
        this.menuGroup = this.add.group([this.menuBox, this.menuTitle, this.menuContent, this.menuFooter, this.mapOverlayGraphics]);
        this.menuGroup.setVisible(false);
        this.isMenuActive = false;
        this.menuSelectionIndex = 0;

        // 3. HUD fantasy compact & lisible avec Portrait animé de Toya (profondeur 10)
        this.hudBarGraphics = this.add.graphics().setDepth(10);
        this.hudPortrait = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('ui_toya_portrait') && typeof this.add.image === 'function')
            ? this.add.image(44, 44, 'ui_toya_portrait').setOrigin(0.5, 0.5).setDisplaySize(52, 52).setDepth(11)
            : null;
        if (this.hudPortrait) {
            if (!this._isReducedMotion() && this.tweens && typeof this.tweens.add === 'function') {
                this.tweens.add({
                    targets: this.hudPortrait,
                    y: 42.5,
                    duration: 1200,
                    yoyo: true,
                    repeat: -1,
                    ease: 'Sine.easeInOut'
                });
            }
            if (typeof this.hudPortrait.setInteractive === 'function') {
                this.hudPortrait.setInteractive({ useHandCursor: true });
                this.hudPortrait.on('pointerdown', (p, lx, ly, evt) => {
                    if (this._isDomPointerBlocked()) return;
                    if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
                    if (typeof window !== 'undefined' && window.uiManager) window.uiManager.consumePointerClick(160);
                    this.toggleMenu('PERSONNAGE');
                });
                this.hudPortrait.on('pointerover', (p) => {
                    if (this._isDomPointerBlocked()) return;
                    if (typeof window !== 'undefined' && window.tooltipManager) {
                        window.tooltipManager.show(p ? p.x : 60, p ? p.y + 12 : 80, {
                            title: 'Toya — Fiche Héros',
                            lines: ['Cliquer pour ouvrir la fiche', 'et vos statistiques (C).']
                        });
                    }
                });
                this.hudPortrait.on('pointerout', () => {
                    if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
                });
            }
        }
        this.hudHpText = this.add.text(80, 18, "PV 100/100", { fontSize: '8px', fontFamily: '"Press Start 2P", monospace', color: '#ffffff', stroke: '#000', strokeThickness: 2 }).setDepth(11);
        this.hudLevelGoldText = this.add.text(286, 18, "Nv.1  0G", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#ffd54f', stroke: '#000', strokeThickness: 2 }).setOrigin(1, 0).setDepth(11);
        this.hudMpText = this.add.text(81, 35, "PM 50/50", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#e1f5fe', stroke: '#000', strokeThickness: 2 }).setDepth(11);
        this.hudStaminaText = this.add.text(190, 35, "END 100", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#fff8d6', stroke: '#000', strokeThickness: 2 }).setDepth(11);
        this.hudZoneText = this.add.text(78, 52, "● Zone Paisible", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#8ae645', stroke: '#000', strokeThickness: 2 }).setDepth(11);
        this.hudToolText = this.add.text(18, 74, "Outil: Mains", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#f5d061', stroke: '#000', strokeThickness: 2 }).setDepth(11);
        this.hudWeaponText = this.add.text(154, 74, "Arme: Aucune", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#ffe082', stroke: '#000', strokeThickness: 2 }).setDepth(11);

        // 3-res. Bandeau compact Ressources & Monnaie sous le panneau portrait (y=106)
        this.hudResourceBg = this.add.graphics().setDepth(10);
        this.hudResourceText = this.add.text(18, 113, "Bois:0  Pierre:0  Herbe:0", {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#e6d6b5',
            stroke: '#120b10',
            strokeThickness: 2
        }).setDepth(11);

        // 3-tgt. Cartouche de cible sélectionnée (haut-centre, masqué hors combat)
        this.targetFrameBg = this.add.graphics().setDepth(12);
        this.targetNameText = this.add.text(324, 17, '', {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ff8a80',
            stroke: '#120b10',
            strokeThickness: 2
        }).setDepth(13);
        this.targetHpText = this.add.text(414, 34, '', {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffffff',
            stroke: '#120b10',
            strokeThickness: 2
        }).setOrigin(0.5, 0).setDepth(13);
        this.targetCloseBtn = (typeof window !== 'undefined' && window.themeManager)
            ? window.themeManager.createButton(this, 502, 14, 16, 16, 'X', () => {
                const gsScene = this._getActiveGameplayScene();
                if (gsScene && typeof gsScene.cancelPendingAction === 'function') gsScene.cancelPendingAction('ground_click');
                if (gsScene && typeof gsScene.selectCombatTarget === 'function') gsScene.selectCombatTarget(null);
            }, { depth: 14, fontSize: 7, variant: 'close', tooltip: { title: 'Désengager', lines: ['Annule le ciblage en cours.'] } })
            : null;
        this._setTargetFrameVisible(false);

        // 3a. Emplacements rapides conservés en propriété (remplacés visuellement par ActionBar + Toolbar 100% souris)
        this._hudQuickSlots = { frames: [], icons: {}, labels: {} };
        this.hudHotkeysHint = this.add.text(10, 588, "[I]Sac [J]Quêtes [K]Craft [C]Perso [M]Carte", {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#d6bf94'
        }).setOrigin(0, 1).setDepth(10).setVisible(false);

        // Barre de compétences cliquable (ActionBar bas-centre) & Minicarte interactive (haut-droite)
        this.actionBar = (typeof ActionBar !== 'undefined') ? new ActionBar(this, { y: 540, depth: 14 }) : null;
        this.minimap = (typeof Minimap !== 'undefined') ? new Minimap(this, { x: 654, y: 10, width: 136, height: 96, depth: 12 }) : null;

        // Boutons Pause & Paramètres sous la minicarte + Barre de menus cliquables bas-gauche
        this._initMouseHudButtons();

        // 3b. ObjectiveTracker repliable sous les boutons haut-droite (profondeur 10, zéro chevauchement minicarte)
        this.objectiveBox = this.add.graphics().setDepth(10);
        this.objectiveHeaderText = this.add.text(566, 144, "", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#ffd54f', stroke: '#000', strokeThickness: 2, wordWrap: { width: 196 }, lineSpacing: 3 }).setDepth(11);
        this.objectiveBodyText = this.add.text(566, 162, "", { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#f0ead6', stroke: '#000', strokeThickness: 2, wordWrap: { width: 214 }, lineSpacing: 4 }).setDepth(11);
        this.objectiveText = this.objectiveBodyText;
        this.objectiveToggleBtn = (typeof window !== 'undefined' && window.themeManager)
            ? window.themeManager.createButton(this, 768, 140, 18, 15, '-', () => {
                this._objectiveCollapsed = !this._objectiveCollapsed;
                if (this.objectiveToggleBtn) this.objectiveToggleBtn.setLabel(this._objectiveCollapsed ? '+' : '-');
                this._objectiveDirty = true;
                this.updateObjectiveTracker(true);
            }, { depth: 12, fontSize: 7, tooltip: { title: 'Suivi mission', lines: ['Replier / déplier le suivi'] } })
            : null;
        this.objectiveGroup = this.add.group([this.objectiveBox, this.objectiveHeaderText, this.objectiveBodyText]);
        this.objectiveGroup.setVisible(false);
        if (this.objectiveToggleBtn) this.objectiveToggleBtn.setVisible(false);

        // 3c. Prompt contextuel bas (au-dessus d'ActionBar) & Bannière découverte
        this.contextPromptText = this.add.text(400, 524, "", { fontSize: '9px', fontFamily: '"Press Start 2P", monospace', color: '#fff59d', backgroundColor: '#161018dd', padding: { x: 8, y: 4 }, stroke: '#000', strokeThickness: 2 }).setOrigin(0.5).setDepth(15);
        this.contextPromptText.setVisible(false);
        this.mouseTutorialPillBg = this.add.graphics().setDepth(14.8);
        this.mouseTutorialPillBg.setVisible(false);
        this.mouseTutorialPill = this.add.text(400, 504, "", {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#e6d6b5',
            padding: { x: 8, y: 4 },
            stroke: '#120b10',
            strokeThickness: 2
        }).setOrigin(0.5).setDepth(15);
        this.mouseTutorialPill.setVisible(false);
        this._activeTutorialCueId = null;
        this._mouseTutorialOpenedBag = false;
        this._mouseTutorialMoved = false;
        this._mouseTutorialTalked = false;
        this._mouseTutorialDismissed = false;
        const tmCoach = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        if (tmCoach && typeof tmCoach.createButton === 'function') {
            this.mouseTutorialDismissBtn = tmCoach.createButton(this, 0, 495, 18, 17, '×', () => {
                const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
                if (gs && typeof gs.dismissTutorialCue === 'function' && this._activeTutorialCueId) {
                    gs.dismissTutorialCue(this._activeTutorialCueId);
                } else {
                    this._mouseTutorialDismissed = true;
                }
                this._updateMouseTutorialCoach();
            }, { depth: 15.5, fontSize: 8, variant: 'close', tooltip: { title: 'Fermer ce conseil', lines: ['Masque uniquement cette astuce.'] } });
            this.mouseTutorialHideAllBtn = tmCoach.createButton(this, 0, 495, 62, 17, 'Masquer', () => {
                const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
                if (gs && typeof gs.setTutorialHintsDisabled === 'function') {
                    gs.setTutorialHintsDisabled(true);
                } else {
                    this._mouseTutorialDismissed = true;
                }
                this._updateMouseTutorialCoach();
            }, { depth: 15.5, fontSize: 6, variant: 'wood', tooltip: { title: "Passer l'aide", lines: ['Masque les conseils contextuels.'] } });
            if (this.mouseTutorialDismissBtn) this.mouseTutorialDismissBtn.setVisible(false);
            if (this.mouseTutorialHideAllBtn) this.mouseTutorialHideAllBtn.setVisible(false);
        } else {
            this.mouseTutorialDismissBtn = null;
            this.mouseTutorialHideAllBtn = null;
        }
        this.discoveryBannerText = this.add.text(468, 66, "", { fontSize: '8px', fontFamily: '"Press Start 2P", monospace', color: '#ffd54f', backgroundColor: '#161018ee', padding: { x: 10, y: 5 }, stroke: '#000', strokeThickness: 2 }).setOrigin(0.5).setDepth(16);
        this.discoveryBannerText.setVisible(false);
        this._pendingDiscoveryBanner = null;

        // 3d. Indicateur audio discret en bas à droite (touche [N], 100% cliquable)
        this.hudAudioText = this.add.text(790, 588, "SON:ON [N]", {
            fontSize: '8px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d',
            backgroundColor: '#161018cc',
            padding: { x: 6, y: 3 },
            stroke: '#000',
            strokeThickness: 2
        }).setOrigin(1, 1).setDepth(12);
        if (typeof this.hudAudioText.setInteractive === 'function') {
            this.hudAudioText.setInteractive({ useHandCursor: true });
        }
        if (typeof this.hudAudioText.on === 'function') {
            this.hudAudioText.on('pointerdown', (p, lx, ly, evt) => {
                if (this._isDomPointerBlocked()) return;
                if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
                if (typeof window !== 'undefined' && window.uiManager) window.uiManager.consumePointerClick(160);
                this.toggleAudioMute();
            });
        }
        this._updateAudioMuteIndicator();

        // Enregistrement de toutes les zones HUD dans UIManager (zéro clic traversant vers WorldScene)
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.registerRegion === 'function') {
            window.uiManager.registerRegion('portrait', { x: 10, y: 10, w: 286, h: 122 });
            window.uiManager.registerRegion('top_buttons', { x: 654, y: 108, w: 136, h: 26 });
            window.uiManager.registerRegion('toolbar', { x: 8, y: 562, w: 278, h: 32 });
            window.uiManager.registerRegion('audio', { x: 700, y: 568, w: 94, h: 24 });
            window.uiManager.registerRegion('objective', () => ({
                x: 556,
                y: 136,
                w: 234,
                h: this._objectiveBoxHeight || 60,
                visible: Boolean(this.objectiveGroup && this.objectiveBox && this.objectiveBox.visible)
            }));
            window.uiManager.registerRegion('target_frame', () => ({
                x: 314,
                y: 10,
                w: 210,
                h: 44,
                visible: Boolean(this.targetFrameBg && this.targetFrameBg.visible)
            }));
            window.uiManager.registerRegion('tutorial_pill', () => ({
                x: this._tutorialChipBounds ? this._tutorialChipBounds.x : 160,
                y: 492,
                w: this._tutorialChipBounds ? this._tutorialChipBounds.w : 540,
                h: 24,
                visible: Boolean(this.mouseTutorialPill && this.mouseTutorialPill.visible)
            }));
        }

        // Synchronise immédiatement le badge de zone avec la carte active (ex: AncientSanctuary = Zone Sauvage dès la frame 0)
        const initWorld = this.scene && typeof this.scene.get === 'function' ? this.scene.get('WorldScene') : null;
        const initZone = (initWorld && initWorld.mapDiscovery && initWorld.mapDiscovery.currentZone) ? initWorld.mapDiscovery.currentZone : null;
        const initMapDanger = (initWorld && initWorld.currentMapData && initWorld.currentMapData.dangerLevel) || 'peaceful';
        this._currentZoneLabel = (initZone && initZone.dangerLabel) || (initMapDanger === 'wild' ? 'Zone Sauvage' : 'Zone Paisible');
        this._currentZoneColor = (initZone && initZone.color) || (initMapDanger === 'wild' ? '#ff9800' : '#8ae645');
        this._currentZoneDangerLevel = (initZone && initZone.dangerLevel) || initMapDanger;
        this._contextPromptPayload = null;
        this._hudDirty = true;
        this._lastHudSignature = null;
        this._objectiveDirty = true;
        this._lastObjectiveKey = null;
        this._lastAnnouncedObjectiveKey = null;
        this._isFirstObjectiveRender = true;
        this._ignoreConfirmThisFrame = false;
        this._openedInputTimestamp = null;

        this.drawMinimalHUD();
        this.updateObjectiveTracker(true);
        this._isFirstObjectiveRender = false;
        this._syncReducedMotionDomClass();

        // Montage sûr de la couche DOM Hybride (uniquement si #ui-overlay existe dans le DOM)
        const overlayEl = (typeof document !== 'undefined' && typeof document.getElementById === 'function')
            ? document.getElementById('ui-overlay')
            : null;
        if (overlayEl && typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.mount === 'function') {
            window.hybridUI.mount(overlayEl);
            if (window.gameState && window.gameState.accessibility && typeof window.hybridUI.applyAccessibility === 'function') {
                window.hybridUI.applyAccessibility(window.gameState.accessibility);
            }
        }
        if (typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.attach === 'function') {
            window.inputContextController.attach({
                uiManager: window.uiManager,
                inputManager: this._getInputManager(),
                hybridUI: window.hybridUI,
                contextMenuController: window.contextMenuController,
                hudScene: this,
                worldScene: this.scene && typeof this.scene.get === 'function' ? this.scene.get('WorldScene') : null
            });
        }

        // Centralisation InputManager + touches conservées pour compatibilité tests
        const im = this._getInputManager();
        if (im && typeof im.attachScene === 'function') {
            im.attachScene(this);
        }
        if (im && typeof im.onInputModeChange === 'function') {
            this._unsubInputMode = im.onInputModeChange(() => {
                this._renderContextPrompt();
                if (this.isMenuActive) {
                    this.refreshActiveMenu();
                }
            });
        }

        // Écouteurs globaux WorldScene / PlatformerScene (12 événements)
        const worldScene = this.scene.get('WorldScene');
        this._bindGameplayEvents(worldScene);

        const activePs = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('PlatformerScene') : null;
        const isPsActive = Boolean(
            activePs && (
                (typeof this.scene.isActive === 'function' && this.scene.isActive('PlatformerScene')) ||
                (activePs.sys && typeof activePs.sys.isActive === 'function' && activePs.sys.isActive()) ||
                (typeof window !== 'undefined' && window.uiManager && window.uiManager._platformerScene === activePs && activePs.active !== false)
            )
        );
        if (isPsActive) {
            this.setPlatformerMode(true, activePs);
        }

        if (this.events && typeof this.events.once === 'function') {
            this.events.once('shutdown', this._onShutdown, this);
        }

        this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
        this.iKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.I);
        this.jKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J);
        this.kKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.K);
        this.cKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C);
        this.mKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
        this.eKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
        this.hKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H);
        this.nKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.N);
        this.escKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
        this.upKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
        this.downKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
        this.num1Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE);
        this.num2Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO);
        this.num3Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE);
        this.num4Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR);
        this.num5Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE);
        this.num6Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SIX);
        this.num7Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SEVEN);
        this.num8Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.EIGHT);
        this.num9Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.NINE);

        // Placement d'un repère personnel à la souris lorsque la carte est ouverte + gestion glisser-déposer & menu contextuel
        if (this.input && typeof this.input.on === 'function') {
            this.input.on('pointerdown', (pointer) => {
                if (typeof window !== 'undefined' && window.contextMenuManager && window.contextMenuManager.isOpen) {
                    if (!window.contextMenuManager.containsPoint(pointer.x, pointer.y)) {
                        window.contextMenuManager.close();
                    }
                }
                if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen) {
                    if (typeof window.contextMenuController.containsPhaserPoint !== 'function' ||
                        !window.contextMenuController.containsPhaserPoint(pointer.x, pointer.y)) {
                        window.contextMenuController.close();
                    }
                }
                const hybridOpen = Boolean(typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen());
                const clickConsumed = Boolean(typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.wasClickConsumed === 'function' && window.uiManager.wasClickConsumed());
                if (this.isMenuActive && this.menuTitle.text === "CARTE" && !hybridOpen && !clickConsumed) {
                    this.handleMapClick(pointer.x, pointer.y);
                }
            });
            this.input.on('pointermove', (pointer) => {
                if (this._dragState && this._dragGhost && pointer) {
                    this._dragGhost.setPosition(Math.round(pointer.x), Math.round(pointer.y));
                }
            });
            this.input.on('pointerup', (pointer) => {
                if (this._dragState && pointer) {
                    this._finishInventoryDrag(pointer.x, pointer.y);
                }
            });
        }

        // Afficher le Menu Principal uniquement au premier lancement navigateur (jamais en tests headless Node)
        // Si la modale RGPD est ouverte au premier lancement, suspendre l'affichage du Menu Principal jusqu'à la réponse RGPD
        if (typeof window !== 'undefined' && window.__BROWSER_BOOT_MAP__ && !window.__MAIN_MENU_DISMISSED__) {
            if (window.__RGPD_DIALOG_OPEN__) {
                this._showRgpdWaitingBackdrop();
                window.__onRgpdResolved = () => {
                    this._closeRgpdWaitingBackdrop();
                    if (!window.__MAIN_MENU_DISMISSED__) {
                        this.showMainMenu();
                    }
                };
            } else {
                this.showMainMenu();
            }
        }
    }

    _recordOpenConfirmGuard() {
        const im = this._getInputManager();
        const openedWithGamepadConfirm = Boolean(
            im && (
                (im._justDownGamepad && (
                    im._justDownGamepad[0] ||
                    (typeof GAMEPAD_BUTTONS !== 'undefined' && im._justDownGamepad[GAMEPAD_BUTTONS.A_CROSS])
                )) ||
                im.isDown('INTERACT') ||
                im.isDown('CONFIRM')
            )
        );
        let openedWithSceneKey = false;
        if (im && im._sceneContexts && typeof im._sceneContexts.values === 'function') {
            const bindings = (im.preferences && im.preferences.bindings) || {};
            const guardKeys = []
                .concat(bindings.INTERACT || [])
                .concat(bindings.CONFIRM || []);
            for (const ctx of im._sceneContexts.values()) {
                if (!ctx || !ctx.keyObjects) continue;
                for (let i = 0; i < guardKeys.length; i++) {
                    const kObj = ctx.keyObjects[guardKeys[i]];
                    if (kObj && (kObj.isDown || kObj.isJustDown)) {
                        openedWithSceneKey = true;
                        break;
                    }
                }
                if (openedWithSceneKey) break;
            }
        }
        const openedWithConfirmKey = Boolean(
            openedWithSceneKey ||
            (this.spaceKey && (this.spaceKey.isDown || this.spaceKey.isJustDown)) ||
            (this.enterKey && (this.enterKey.isDown || this.enterKey.isJustDown)) ||
            (this.eKey && (this.eKey.isDown || this.eKey.isJustDown))
        );
        if (openedWithGamepadConfirm || openedWithConfirmKey) {
            this._openedInputTimestamp = im && typeof im._lastUpdateTime === 'number' ? im._lastUpdateTime : null;
            this._ignoreConfirmThisFrame = true;
        } else {
            this._openedInputTimestamp = null;
            this._ignoreConfirmThisFrame = false;
        }
    }

    _getInputManager() {
        return (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
    }

    _isDomPointerBlocked() {
        const icc = (typeof window !== 'undefined' && window.inputContextController) ? window.inputContextController : null;
        if (!icc) return false;
        const blocking = typeof icc.isDomBlockingWorldInput === 'function' && icc.isDomBlockingWorldInput();
        const consumed = typeof icc.wasDomClickConsumed === 'function' && icc.wasDomClickConsumed();
        return Boolean(blocking || consumed);
    }

    _isReducedMotion() {
        return Boolean(typeof window !== 'undefined' && window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
    }

    _syncReducedMotionDomClass() {
        if (typeof document !== 'undefined' && document.body && document.body.classList && typeof document.body.classList.toggle === 'function') {
            document.body.classList.toggle('reduced-motion', this._isReducedMotion());
        }
    }

    _isKeyJustDown(keyObj) {
        const im = this._getInputManager();
        if (im && typeof im.isKeyJustDown === 'function') {
            return im.isKeyJustDown(keyObj, this);
        }
        return Boolean(keyObj && keyObj.isJustDown);
    }

    _markHudAndObjectiveDirty() {
        this._hudDirty = true;
        this._objectiveDirty = true;
    }

    _getActiveGameplayScene() {
        if (this._platformerMode && this._platformerScene) {
            return this._platformerScene;
        }
        if (this.scene && typeof this.scene.get === 'function') {
            const ps = this.scene.get('PlatformerScene');
            const psActive = ps && (
                (typeof this.scene.isActive === 'function' && this.scene.isActive('PlatformerScene')) ||
                (ps.sys && typeof ps.sys.isActive === 'function' && ps.sys.isActive())
            );
            if (psActive) return ps;
            return this.scene.get('WorldScene');
        }
        return null;
    }

    _unbindGameplayEvents() {
        const scenes = [];
        if (this._boundGameplayScene) scenes.push(this._boundGameplayScene);
        if (this._boundWorldScene && this._boundWorldScene !== this._boundGameplayScene) {
            scenes.push(this._boundWorldScene);
        }
        scenes.forEach((sc) => {
            if (!sc || !sc.events || typeof sc.events.off !== 'function') return;
            sc.events.off('StartDialogue', this.showDialogue, this);
            sc.events.off('DiscoveryBanner', this.showDiscoveryBanner, this);
            sc.events.off('ZoneChanged', this.onZoneChanged, this);
            sc.events.off('PromptUpdate', this.updateContextPrompt, this);
            sc.events.off('InventoryUpdated', this._markHudAndObjectiveDirty, this);
            sc.events.off('QuestUpdated', this._markHudAndObjectiveDirty, this);
            sc.events.off('EquipmentUpdated', this._markHudAndObjectiveDirty, this);
            sc.events.off('HudDirty', this._markHudAndObjectiveDirty, this);
            sc.events.off('OpenWorkbench', this.openWorkbench, this);
            sc.events.off('OpenShop', this.openShop, this);
            sc.events.off('TargetSelected', this._onTargetSelected, this);
            sc.events.off('PlayerDefeated', this.showDefeatModal, this);
        });
        this._boundGameplayScene = null;
        this._boundWorldScene = null;
    }

    _bindGameplayEvents(scene) {
        this._unbindGameplayEvents();
        if (!scene || !scene.events || typeof scene.events.on !== 'function') return;
        this._boundGameplayScene = scene;
        this._boundWorldScene = scene;
        scene.events.on('StartDialogue', this.showDialogue, this);
        scene.events.on('DiscoveryBanner', this.showDiscoveryBanner, this);
        scene.events.on('ZoneChanged', this.onZoneChanged, this);
        scene.events.on('PromptUpdate', this.updateContextPrompt, this);
        scene.events.on('InventoryUpdated', this._markHudAndObjectiveDirty, this);
        scene.events.on('QuestUpdated', this._markHudAndObjectiveDirty, this);
        scene.events.on('EquipmentUpdated', this._markHudAndObjectiveDirty, this);
        scene.events.on('HudDirty', this._markHudAndObjectiveDirty, this);
        scene.events.on('OpenWorkbench', this.openWorkbench, this);
        scene.events.on('OpenShop', this.openShop, this);
        scene.events.on('TargetSelected', this._onTargetSelected, this);
        scene.events.on('PlayerDefeated', this.showDefeatModal, this);
    }

    _ensurePlatformerHudElements() {
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const assistOn = Boolean(
            (gs && gs.accessibility && gs.accessibility.jumpAssistEnabled) ||
            (this._platformerScene && this._platformerScene.jumpAssistEnabled)
        );
        const cpName = (this._platformerScene && this._platformerScene.activeCheckpoint && this._platformerScene.activeCheckpoint.name) || 'Départ';

        if (!this._platformerStatusBg && this.add && typeof this.add.graphics === 'function') {
            this._platformerStatusBg = this.add.graphics().setDepth(12);
            this._drawFantasyBox(this._platformerStatusBg, 654, 10, 136, 96, 0.94);
        }
        if (!this._platformerStatusTitle && this.add && typeof this.add.text === 'function') {
            this._platformerStatusTitle = this.add.text(664, 18, 'Profondeurs', {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffe37d',
                stroke: '#120b10',
                strokeThickness: 2
            }).setDepth(13);
        }
        if (!this._platformerCheckpointText && this.add && typeof this.add.text === 'function') {
            const shortCp = cpName.length > 13 ? `${cpName.slice(0, 12)}…` : cpName;
            this._platformerCheckpointText = this.add.text(664, 38, `Pt: ${shortCp}`, {
                fontSize: '7px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#8ae645',
                stroke: '#120b10',
                strokeThickness: 2
            }).setDepth(13);
        }
        if (!this._platformerAssistBtn && tm && typeof tm.createButton === 'function') {
            this._platformerAssistBtn = tm.createButton(
                this,
                662,
                66,
                120,
                26,
                `Aide Saut: ${assistOn ? 'ON' : 'OFF'}`,
                () => this._togglePlatformerJumpAssist(),
                {
                    depth: 13,
                    fontSize: 6,
                    variant: assistOn ? 'forest' : 'wood',
                    tooltip: { title: 'Assistance au saut', lines: ['Facilite les sauts et', 'l\'accroche aux rebords.'] }
                }
            );
        }
        if (!this._platformerJumpBtn && tm && typeof tm.createButton === 'function') {
            this._platformerJumpBtn = tm.createButton(
                this,
                526,
                544,
                68,
                42,
                'Saut',
                () => {
                    const ps = this._platformerScene || this._getActiveGameplayScene();
                    if (ps && typeof ps.triggerManualJump === 'function') {
                        ps.triggerManualJump();
                    }
                },
                {
                    depth: 14,
                    fontSize: 8,
                    variant: 'forest',
                    tooltip: { title: 'Sauter [Espace]', lines: ['Saut manuel immédiat', 'ou grimpe sur échelle.'] }
                }
            );
        }

        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.registerRegion === 'function') {
            window.uiManager.registerRegion('platformer_status', { x: 654, y: 10, w: 136, h: 96 });
            window.uiManager.registerRegion('platformer_assist', { x: 662, y: 66, w: 120, h: 26 });
            window.uiManager.registerRegion('platformer_jump', { x: 526, y: 544, w: 68, h: 42 });
        }
        this._syncPlatformerHudElements();
    }

    _destroyPlatformerHudElements() {
        if (this._platformerStatusBg && typeof this._platformerStatusBg.destroy === 'function') {
            this._platformerStatusBg.destroy();
        }
        if (this._platformerStatusTitle && typeof this._platformerStatusTitle.destroy === 'function') {
            this._platformerStatusTitle.destroy();
        }
        if (this._platformerCheckpointText && typeof this._platformerCheckpointText.destroy === 'function') {
            this._platformerCheckpointText.destroy();
        }
        if (this._platformerAssistBtn && typeof this._platformerAssistBtn.destroy === 'function') {
            this._platformerAssistBtn.destroy();
        }
        if (this._platformerJumpBtn && typeof this._platformerJumpBtn.destroy === 'function') {
            this._platformerJumpBtn.destroy();
        }
        this._platformerStatusBg = null;
        this._platformerStatusTitle = null;
        this._platformerCheckpointText = null;
        this._platformerAssistBtn = null;
        this._platformerJumpBtn = null;
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.unregisterRegion === 'function') {
            window.uiManager.unregisterRegion('platformer_jump');
            window.uiManager.unregisterRegion('platformer_assist');
            window.uiManager.unregisterRegion('platformer_status');
        }
    }

    _syncPlatformerHudElements() {
        if (!this._platformerMode) return;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const ps = this._platformerScene;
        const assistOn = Boolean(
            (gs && gs.accessibility && gs.accessibility.jumpAssistEnabled) ||
            (ps && ps.jumpAssistEnabled)
        );
        if (this._platformerAssistBtn && typeof this._platformerAssistBtn.setLabel === 'function') {
            const label = `Aide Saut: ${assistOn ? 'ON' : 'OFF'}`;
            if (this._platformerAssistBtn.text && this._platformerAssistBtn.text.text !== label) {
                this._platformerAssistBtn.setLabel(label);
            }
        }
        if (this._platformerCheckpointText && typeof this._platformerCheckpointText.setText === 'function') {
            const cpName = (ps && ps.activeCheckpoint && ps.activeCheckpoint.name) || 'Départ';
            const shortCp = cpName.length > 13 ? `${cpName.slice(0, 12)}…` : cpName;
            const text = `Pt: ${shortCp}`;
            if (this._platformerCheckpointText.text !== text) {
                this._platformerCheckpointText.setText(text);
            }
        }
    }

    _togglePlatformerJumpAssist() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        let next = false;
        if (gs) {
            if (!gs.accessibility) gs.accessibility = {};
            next = !Boolean(gs.accessibility.jumpAssistEnabled);
            gs.accessibility.jumpAssistEnabled = next;
            if (typeof gs.save === 'function') gs.save();
        } else if (this._platformerScene) {
            next = !Boolean(this._platformerScene.jumpAssistEnabled);
        }
        if (this._platformerScene) {
            this._platformerScene.jumpAssistEnabled = next;
        }
        this._syncPlatformerHudElements();
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('collect');
        }
        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(next ? 'Assistance au saut activée.' : 'Assistance au saut désactivée.');
        }
        this._hudDirty = true;
    }

    setPlatformerMode(enabled, platformerScene = null) {
        const isEnabled = Boolean(enabled);
        this._platformerMode = isEnabled;
        this._platformerScene = isEnabled
            ? (platformerScene || (this.scene && typeof this.scene.get === 'function' ? this.scene.get('PlatformerScene') : null))
            : null;

        const worldScene = this.scene && typeof this.scene.get === 'function' ? this.scene.get('WorldScene') : null;
        this._bindGameplayEvents(isEnabled ? this._platformerScene : worldScene);

        if (typeof window !== 'undefined') {
            if (window.uiManager && typeof window.uiManager.attachPlatformerScene === 'function') {
                window.uiManager.attachPlatformerScene(this._platformerScene);
            }
            if (window.inputContextController && typeof window.inputContextController.attach === 'function') {
                window.inputContextController.attach({
                    uiManager: window.uiManager,
                    inputManager: this._getInputManager(),
                    hybridUI: window.hybridUI,
                    contextMenuController: window.contextMenuController,
                    hudScene: this,
                    worldScene,
                    platformerScene: this._platformerScene
                });
            }
        }

        this._selectedWorldTarget = null;
        this._setTargetFrameVisible(false);
        this._contextPromptPayload = null;
        this._renderContextPrompt();
        this._pendingDiscoveryBanner = null;
        if (this._discoveryBannerTimer && typeof this._discoveryBannerTimer.remove === 'function') {
            this._discoveryBannerTimer.remove();
            this._discoveryBannerTimer = null;
        }
        if (this.discoveryBannerText && typeof this.discoveryBannerText.setVisible === 'function') {
            this.discoveryBannerText.setVisible(false);
        }

        if (isEnabled) {
            if (this.minimap && typeof this.minimap.setVisible === 'function') {
                this.minimap.setVisible(false);
            }
            this._ensurePlatformerHudElements();
            this._currentZoneLabel = 'Vue Latérale';
            this._currentZoneColor = '#8be3f7';
            this._currentZoneDangerLevel = 'hostile';
        } else {
            this._destroyPlatformerHudElements();
            if (this.minimap && typeof this.minimap.setVisible === 'function') {
                this.minimap.setVisible(true);
            }
            const initZone = (worldScene && worldScene.mapDiscovery && worldScene.mapDiscovery.currentZone)
                ? worldScene.mapDiscovery.currentZone
                : null;
            const initMapDanger = (worldScene && worldScene.currentMapData && worldScene.currentMapData.dangerLevel) || 'peaceful';
            this._currentZoneLabel = (initZone && initZone.dangerLabel) || (initMapDanger === 'wild' ? 'Zone Sauvage' : 'Zone Paisible');
            this._currentZoneColor = (initZone && initZone.color) || (initMapDanger === 'wild' ? '#ff9800' : '#8ae645');
            this._currentZoneDangerLevel = (initZone && initZone.dangerLevel) || initMapDanger;
        }

        this._hudDirty = true;
        this._objectiveDirty = true;
        this.drawMinimalHUD();
        this.updateObjectiveTracker(true);
    }

    _pauseActiveGameplayScene() {
        const activeScene = this._getActiveGameplayScene();
        if (this._platformerMode) {
            if (activeScene && activeScene.physics && typeof activeScene.physics.pause === 'function') {
                activeScene.physics.pause();
            }
            if (this.scene && typeof this.scene.pause === 'function') {
                this.scene.pause('PlatformerScene');
            }
        } else if (this.scene && typeof this.scene.pause === 'function') {
            this.scene.pause('WorldScene');
        }
    }

    _resumeActiveGameplayScene() {
        const activeScene = this._getActiveGameplayScene();
        if (this._platformerMode) {
            if (this.scene && typeof this.scene.resume === 'function') {
                this.scene.resume('PlatformerScene');
            }
            if (activeScene && activeScene.physics && typeof activeScene.physics.resume === 'function') {
                activeScene.physics.resume();
            }
        } else if (this.scene && typeof this.scene.resume === 'function') {
            this.scene.resume('WorldScene');
        }
    }

    _onShutdown() {
        this._unbindGameplayEvents();
        this._destroyPlatformerHudElements();
        this._platformerMode = false;
        this._platformerScene = null;
        if (this.actionBar && typeof this.actionBar.destroy === 'function') this.actionBar.destroy();
        if (this.minimap && typeof this.minimap.destroy === 'function') this.minimap.destroy();
        if (this.objectiveToggleBtn && typeof this.objectiveToggleBtn.destroy === 'function') this.objectiveToggleBtn.destroy();
        if (this.targetCloseBtn && typeof this.targetCloseBtn.destroy === 'function') this.targetCloseBtn.destroy();
        if (this.dialogueLoreBtn && typeof this.dialogueLoreBtn.destroy === 'function') this.dialogueLoreBtn.destroy();
        if (this.dialogueSkipBtn && typeof this.dialogueSkipBtn.destroy === 'function') this.dialogueSkipBtn.destroy();
        if (this.mouseTutorialDismissBtn && typeof this.mouseTutorialDismissBtn.destroy === 'function') this.mouseTutorialDismissBtn.destroy();
        if (this.mouseTutorialHideAllBtn && typeof this.mouseTutorialHideAllBtn.destroy === 'function') this.mouseTutorialHideAllBtn.destroy();
        (this._hudToolbarButtons || []).forEach(b => b && b.destroy && b.destroy());
        (this._hudTopButtons || []).forEach(b => b && b.destroy && b.destroy());
        this._closeRgpdWaitingBackdrop();
        if (typeof window !== 'undefined' && window.__onRgpdResolved) {
            window.__onRgpdResolved = null;
        }
        this._closeMainMenu(true);
        this._closeDefeatModal();
        if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
        if (typeof window !== 'undefined' && window.contextMenuManager) window.contextMenuManager.close();
        if (typeof window !== 'undefined' && window.tooltipController && typeof window.tooltipController.hide === 'function') {
            window.tooltipController.hide();
        }
        if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen &&
            typeof window.contextMenuController.close === 'function') {
            window.contextMenuController.close({ restoreFocus: false });
        }
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' &&
            window.hybridUI.isOpen() && typeof window.hybridUI.closeMenu === 'function') {
            window.hybridUI.closeMenu({ fromHud: true });
        }
        if (typeof this._unsubInputMode === 'function') {
            this._unsubInputMode();
            this._unsubInputMode = null;
        }
        if (this.typewriterEvent && typeof this.typewriterEvent.remove === 'function') {
            this.typewriterEvent.remove();
            this.typewriterEvent = null;
        }
        this.hudBarGraphics = null;
    }

    _getHudSignature() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const p = gs && gs.player ? gs.player : null;
        if (!p) return null;
        const eq = gs.equipment || {};
        const acc = gs.accessibility || {};
        const inv = Array.isArray(gs.inventory) ? gs.inventory : [];
        const potionQty = (inv.find(i => i && i.id === 'potion') || {}).qty || 0;
        const berryQty = (inv.find(i => i && i.id === 'berry') || {}).qty || 0;
        const woodQty = (inv.find(i => i && i.id === 'wood') || {}).qty || 0;
        const stoneQty = (inv.find(i => i && i.id === 'stone') || {}).qty || 0;
        const herbQty = (inv.find(i => i && i.id === 'herb') || {}).qty || 0;
        const copperQty = (inv.find(i => i && i.id === 'copper') || {}).qty || 0;
        const fiberQty = (inv.find(i => i && i.id === 'fiber') || {}).qty || 0;
        const audioMuted = Boolean(
            typeof window !== 'undefined' &&
            window.audioManager &&
            typeof window.audioManager.isMuted === 'function' &&
            window.audioManager.isMuted()
        );
        return [
            Math.ceil(p.hp !== undefined ? p.hp : (p.maxHp || 100)),
            p.maxHp || 100,
            Math.ceil(p.mp !== undefined ? p.mp : (p.maxMp || 50)),
            p.maxMp || 50,
            p.level || 1,
            p.xp || 0,
            p.gold || 0,
            p.stamina !== undefined ? Math.ceil(p.stamina) : -1,
            p.maxStamina !== undefined ? p.maxStamina : -1,
            eq.tool ? eq.tool.id : '',
            eq.weapon ? eq.weapon.id : '',
            eq.weapon ? (eq.weapon.damageBonus || 0) : 0,
            potionQty,
            berryQty,
            woodQty,
            stoneQty,
            herbQty,
            copperQty,
            fiberQty,
            gs.skillPoints || 0,
            acc.cameraShakeEnabled !== false ? 1 : 0,
            acc.reducedMotion ? 1 : 0,
            this._currentZoneLabel,
            this._currentZoneColor,
            this._currentZoneDangerLevel || 'peaceful',
            audioMuted ? 1 : 0
        ].join('|');
    }

    _getZoneDangerSymbol(level) {
        if (level === 'wild') return '▲';
        if (level === 'hostile') return '◆';
        if (level === 'cursed') return '✖';
        return '●';
    }

    drawMinimalHUD() {
        if (!this.hudBarGraphics || !window.gameState || !window.gameState.player) return;
        const p = window.gameState.player;
        const maxHp = Math.max(1, p.maxHp || 100);
        const curHp = Phaser.Math.Clamp(p.hp !== undefined ? p.hp : maxHp, 0, maxHp);
        const maxMp = Math.max(1, p.maxMp || 50);
        const curMp = Phaser.Math.Clamp(p.mp !== undefined ? p.mp : maxMp, 0, maxMp);
        const hpRatio = curHp / maxHp;
        const mpRatio = curMp / maxMp;
        const hasStamina = typeof p.stamina === 'number';
        const maxStam = Math.max(1, p.maxStamina || 100);
        const stamRatio = hasStamina ? Phaser.Math.Clamp(p.stamina / maxStam, 0, 1) : 0;

        this.hudBarGraphics.clear();
        // Cadre fantasy compact avec Portrait de Toya, PV, PM, Endurance & XP dorée
        if (typeof this._drawFantasyBox === 'function') {
            this._drawFantasyBox(this.hudBarGraphics, 10, 10, 286, 92, 0.94);
        } else {
            this.hudBarGraphics.fillStyle(0x1e1513, 0.94);
            this.hudBarGraphics.lineStyle(2, 0xd4a438);
            this.hudBarGraphics.fillRoundedRect(10, 10, 286, 92, 6);
            this.hudBarGraphics.strokeRoundedRect(10, 10, 286, 92, 6);
        }

        // Emplacement médaillon portrait si la texture est présente
        this.hudBarGraphics.fillStyle(0x140d0c, 1);
        this.hudBarGraphics.fillRect(17, 17, 54, 54);
        this.hudBarGraphics.lineStyle(1, 0xd4a438);
        this.hudBarGraphics.strokeRect(17, 17, 54, 54);

        // Barre HP avec reflet lumineux haut
        const barX = 78;
        const hpBarW = 210;
        this.hudBarGraphics.fillStyle(0x140d0c);
        this.hudBarGraphics.fillRect(barX, 17, hpBarW, 13);
        const hpW = Math.floor(hpBarW * hpRatio);
        if (hpW > 0) {
            this.hudBarGraphics.fillStyle(hpRatio > 0.3 ? 0x56963a : 0xc93842);
            this.hudBarGraphics.fillRect(barX, 17, hpW, 13);
            this.hudBarGraphics.fillStyle(hpRatio > 0.3 ? 0x95cc52 : 0xf79999);
            this.hudBarGraphics.fillRect(barX, 17, hpW, 4);
        }

        // Barre MP + Barre Endurance (côte à côte)
        const mpBarW = hasStamina ? 102 : hpBarW;
        this.hudBarGraphics.fillStyle(0x140d0c);
        this.hudBarGraphics.fillRect(barX, 34, mpBarW, 12);
        const mpW = Math.floor(mpBarW * mpRatio);
        if (mpW > 0) {
            this.hudBarGraphics.fillStyle(0x2e8fc2);
            this.hudBarGraphics.fillRect(barX, 34, mpW, 12);
            this.hudBarGraphics.fillStyle(0x8be3f7);
            this.hudBarGraphics.fillRect(barX, 34, mpW, 4);
        }
        if (hasStamina) {
            const stX = barX + 108;
            const stWMax = 102;
            this.hudBarGraphics.fillStyle(0x140d0c);
            this.hudBarGraphics.fillRect(stX, 34, stWMax, 12);
            const stamW = Math.floor(stWMax * stamRatio);
            if (stamW > 0) {
                this.hudBarGraphics.fillStyle(stamRatio > 0.25 ? 0xd48424 : 0xc93842);
                this.hudBarGraphics.fillRect(stX, 34, stamW, 12);
                this.hudBarGraphics.fillStyle(stamRatio > 0.25 ? 0xffe37d : 0xf79999);
                this.hudBarGraphics.fillRect(stX, 34, stamW, 4);
            }
        }

        // Barre fine XP dorée (4 px) en pied du cadre HUD
        const curLvl = Math.max(1, p.level || 1);
        const xpRatio = Phaser.Math.Clamp((p.xp || 0) / (curLvl * 100), 0, 1);
        this.hudBarGraphics.fillStyle(0x140d0c);
        this.hudBarGraphics.fillRect(18, 92, 270, 4);
        const xpW = Math.floor(270 * xpRatio);
        if (xpW > 0) {
            this.hudBarGraphics.fillStyle(0xffe37d);
            this.hudBarGraphics.fillRect(18, 92, xpW, 4);
        }

        const lowHpPrefix = hpRatio <= 0.3 ? '[!] ' : '';
        if (this.hudHpText) this.hudHpText.setText(`${lowHpPrefix}PV ${Math.ceil(curHp)}/${maxHp}`);
        if (this.hudLevelGoldText) this.hudLevelGoldText.setText(`Nv.${curLvl}  ${p.gold || 0}G`);
        if (this.hudMpText) {
            this.hudMpText.setText(`PM ${Math.ceil(curMp)}/${maxMp}`);
        }
        if (this.hudStaminaText) {
            if (hasStamina) {
                this.hudStaminaText.setText(`END ${Math.ceil(p.stamina)}`);
                if (typeof this.hudStaminaText.setVisible === 'function') this.hudStaminaText.setVisible(true);
            } else if (typeof this.hudStaminaText.setVisible === 'function') {
                this.hudStaminaText.setVisible(false);
            }
        }
        if (this.hudZoneText) {
            const symbol = this._getZoneDangerSymbol(this._currentZoneDangerLevel);
            this.hudZoneText.setText(`${symbol} ${this._currentZoneLabel}`);
            this.hudZoneText.setColor(this._currentZoneColor);
        }
        const eq = window.gameState.equipment || {};
        const shortName = (n, maxLen = 11) => (n && n.length > maxLen ? `${n.slice(0, maxLen - 1)}…` : n);
        if (this.hudToolText) {
            const tool = eq.tool;
            this.hudToolText.setText(tool ? `OUT:${shortName(tool.name)}` : "Outil: Mains");
        }
        if (this.hudWeaponText) {
            const weapon = eq.weapon;
            this.hudWeaponText.setText(weapon ? `Arme: ${shortName(weapon.name, 9)} +${weapon.damageBonus || 0}` : "Arme: Aucune");
        }
        this._syncHudQuickSlots();
        this._updateResourceStrip();
        this._updateAudioMuteIndicator();

        this._lastHudSignature = this._getHudSignature();
        this._hudDirty = false;
    }

    _updateResourceStrip() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !this.hudResourceBg || !this.hudResourceText) return;
        const getQty = (id) => (typeof gs.getItemCount === 'function' ? gs.getItemCount(id) : 0);
        const wood = getQty('wood');
        const stone = getQty('stone');
        const herb = getQty('herb');
        const copper = getQty('copper');
        const fiber = getQty('fiber');
        const extra = copper > 0 ? `Cu:${copper}` : `Fib:${fiber}`;
        this.hudResourceText.setText(`B:${wood}  P:${stone}  H:${herb}  ${extra}  ${(gs.player && gs.player.gold) || 0}G`);
        this.hudResourceBg.clear();
        if (typeof window !== 'undefined' && window.themeManager && typeof window.themeManager.drawPanel === 'function') {
            window.themeManager.drawPanel(this.hudResourceBg, 10, 106, 286, 22, { alpha: 0.9, rivets: false });
        } else {
            this.hudResourceBg.fillStyle(0x1e1513, 0.9);
            this.hudResourceBg.fillRect(10, 106, 286, 22);
        }
    }

    _initMouseHudButtons() {
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        if (!tm || typeof tm.createButton !== 'function') return;

        // Boutons Pause & Paramètres sous la minicarte (haut-droite)
        const btnPause = tm.createButton(this, 654, 110, 66, 22, 'Pause', () => this.toggleMenu('PAUSE'), {
            depth: 13,
            fontSize: 7,
            tooltip: { title: 'Pause (Échap)', lines: ['Mettre en pause ou', 'accéder au menu principal.'] }
        });
        const btnOpt = tm.createButton(this, 724, 110, 66, 22, 'Opt.', () => this.toggleMenu('OPTIONS'), {
            depth: 13,
            fontSize: 7,
            tooltip: { title: 'Paramètres & Accessibilité', lines: ['Volumes, zoom, taille UI,', 'sauvegarde et chargement.'] }
        });
        this._hudTopButtons = [btnPause, btnOpt].filter(Boolean);

        // Barre de menus cliquables bas-gauche (100 % souris)
        const tabs = [
            { id: 'INVENTAIRE', label: 'Sac', tip: 'Inventaire & Équipement (I)' },
            { id: 'QUETES', label: 'Quêt', tip: 'Journal des Missions (J)' },
            { id: 'CRAFTING', label: 'Crft', tip: 'Artisanat & Recettes (K)' },
            { id: 'TALENTS', label: 'Tal.', tip: 'Arbre de Compétences' },
            { id: 'PERSONNAGE', label: 'Héro', tip: 'Fiche de Toya (C)' },
            { id: 'CARTE', label: 'Cart', tip: 'Carte du Monde (M)' }
        ];
        this._hudToolbarButtons = [];
        let bx = 10;
        const bw = 43;
        const gap = 3;
        tabs.forEach((t) => {
            const btn = tm.createButton(this, bx, 566, bw, 24, t.label, () => this.toggleMenu(t.id), {
                depth: 14,
                fontSize: 7,
                tooltip: { title: t.tip, lines: ['Clic gauche pour ouvrir'] }
            });
            if (btn) this._hudToolbarButtons.push(btn);
            bx += bw + gap;
        });
    }

    _setTargetFrameVisible(visible) {
        if (this.targetFrameBg) this.targetFrameBg.setVisible(Boolean(visible));
        if (this.targetNameText) this.targetNameText.setVisible(Boolean(visible));
        if (this.targetHpText) this.targetHpText.setVisible(Boolean(visible));
        if (this.targetCloseBtn && typeof this.targetCloseBtn.setVisible === 'function') {
            this.targetCloseBtn.setVisible(Boolean(visible));
        }
    }

    _onTargetSelected(target) {
        this._selectedWorldTarget = target || null;
        this._updateTargetFrame();
    }

    _updateTargetFrame() {
        const tgt = this._selectedWorldTarget;
        const tgtActive = Boolean(tgt && (tgt.active || (tgt.sprite && tgt.sprite.active)));
        if (!tgtActive || tgt.isDead || (typeof tgt.hp === 'number' && tgt.hp <= 0) || this.isMenuActive || this.isDialogueActive) {
            this._setTargetFrameVisible(false);
            return;
        }
        this._setTargetFrameVisible(true);
        const maxHp = Math.max(1, tgt.maxHp || 30);
        const curHp = Math.max(0, Math.min(maxHp, Math.ceil(tgt.hp || 0)));
        const ratio = curHp / maxHp;
        const nameMap = {
            minor: 'Slime Forestier',
            slime: 'Slime Forestier',
            spider: 'Araignée des Cavernes',
            wolf: 'Loup des Bois',
            boar: 'Sanglier Cuirassé',
            goblin: 'Gobelin',
            shooter: 'Archer Gobelin',
            goblin_shooter: 'Archer Gobelin',
            skeleton: 'Squelette',
            ancient_spirit: 'Esprit Ancien',
            major: 'Gardien des Lieux'
        };
        const label = tgt.displayName || nameMap[tgt.enemyType] || 'Cible';
        this.targetNameText.setText(label.slice(0, 18));
        this.targetHpText.setText(`PV ${curHp}/${maxHp}`);

        this.targetFrameBg.clear();
        this._drawFantasyBox(this.targetFrameBg, 314, 10, 210, 42, 0.94, 'danger');
        this.targetFrameBg.fillStyle(0x140d0c, 1);
        this.targetFrameBg.fillRect(324, 31, 180, 13);
        const fillW = Math.floor(180 * ratio);
        if (fillW > 0) {
            this.targetFrameBg.fillStyle(0xc93842, 1);
            this.targetFrameBg.fillRect(324, 31, fillW, 13);
            this.targetFrameBg.fillStyle(0xf79999, 1);
            this.targetFrameBg.fillRect(324, 31, fillW, 4);
        }
    }

    toggleAudioMute() {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.toggleMute === 'function') {
            const muted = window.audioManager.toggleMute();
            this._updateAudioMuteIndicator();
            if (typeof window.announce === 'function') {
                window.announce(muted ? 'Son coupé (muet).' : 'Son activé.');
            }
            this._hudDirty = true;
            return muted;
        }
        return false;
    }

    _updateAudioMuteIndicator() {
        if (!this.hudAudioText) return;
        const muted = Boolean(
            typeof window !== 'undefined' &&
            window.audioManager &&
            typeof window.audioManager.isMuted === 'function' &&
            window.audioManager.isMuted()
        );
        this.hudAudioText.setText(muted ? 'SON:OFF [N]' : 'SON:ON [N]');
        this.hudAudioText.setColor(muted ? '#ef9a9a' : '#ffe37d');
    }

    _initHudQuickSlots() {
        if (!this.add || typeof this.add.image !== 'function') return;
        const hasFrame = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('ui_equip_frame'));
        if (!hasFrame) return;

        const defs = [
            { id: 'tool', x: 10, tag: 'OUT' },
            { id: 'weapon', x: 52, tag: 'ARM' },
            { id: 'heal', x: 94, tag: '[H]' }
        ];
        defs.forEach((slot) => {
            const frame = this.add.image(slot.x, 114, 'ui_equip_frame').setOrigin(0, 0).setDisplaySize(36, 36).setDepth(10);
            this._hudQuickSlots.frames.push(frame);
            const tag = this.add.text(slot.x + 18, 152, slot.tag, {
                fontSize: '6px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#d4af37',
                stroke: '#000',
                strokeThickness: 2
            }).setOrigin(0.5, 0).setDepth(11);
            this._hudQuickSlots.labels[slot.id] = tag;
        });
        this._hudQuickSlots.healCount = this.add.text(127, 140, '', {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffffff',
            stroke: '#000',
            strokeThickness: 2
        }).setOrigin(1, 0).setDepth(12);
    }

    _syncHudQuickSlots() {
        if (!this._hudQuickSlots || !this._hudQuickSlots.frames || this._hudQuickSlots.frames.length === 0) return;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return;
        const eq = gs.equipment || {};
        const inv = Array.isArray(gs.inventory) ? gs.inventory : [];
        const potion = inv.find(i => i && i.id === 'potion' && i.qty > 0);
        const stew = inv.find(i => i && i.id === 'food_stew' && i.qty > 0);
        const berry = inv.find(i => i && i.id === 'berry' && i.qty > 0);
        const healEntry = potion || stew || berry || null;

        const targets = [
            { id: 'tool', x: 10, item: eq.tool || null },
            { id: 'weapon', x: 52, item: eq.weapon || null },
            { id: 'heal', x: 94, item: healEntry }
        ];
        targets.forEach((t) => {
            const texKey = t.item ? this.getItemTextureKey(t.item) : null;
            const hasTex = Boolean(texKey && this.textures && typeof this.textures.exists === 'function' && this.textures.exists(texKey));
            let spr = this._hudQuickSlots.icons[t.id];
            if (!hasTex) {
                if (spr && typeof spr.setVisible === 'function') spr.setVisible(false);
                return;
            }
            if (!spr) {
                spr = this.add.image(t.x + 18, 132, texKey).setOrigin(0.5, 0.5).setDisplaySize(24, 24).setDepth(11);
                this._hudQuickSlots.icons[t.id] = spr;
            } else {
                if (spr.texture && spr.texture.key !== texKey && typeof spr.setTexture === 'function') {
                    spr.setTexture(texKey);
                }
                if (typeof spr.setDisplaySize === 'function') spr.setDisplaySize(24, 24);
                if (typeof spr.setVisible === 'function') spr.setVisible(true);
            }
        });

        if (this._hudQuickSlots.healCount) {
            const totalHeal = (potion ? potion.qty : 0) + (stew ? stew.qty : 0) + (berry ? berry.qty : 0);
            this._hudQuickSlots.healCount.setText(totalHeal > 0 ? `x${totalHeal}` : '');
        }
    }

    updateObjectiveTracker(force = false) {
        if (!this.objectiveGroup || !this.objectiveBox) return;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        let obj = null;
        if (this._platformerMode && gs && Array.isArray(gs.quests)) {
            const targetQuestId = (this._platformerScene && this._platformerScene.dungeonId) || 'forgotten_depths';
            const dungeonQuest = gs.quests.find(q => q && q.id === targetQuestId && q.status === 'active')
                || gs.quests.find(q => q && q.id === 'forgotten_depths' && q.status === 'active');
            if (dungeonQuest) {
                if (Array.isArray(dungeonQuest.steps) && dungeonQuest.steps.length > 0) {
                    const stepIndex = dungeonQuest.stepIndex || 0;
                    const step = dungeonQuest.steps[stepIndex] || dungeonQuest.steps[dungeonQuest.steps.length - 1];
                    let counters = [];
                    if (step.type === 'collect' && Array.isArray(step.requirements) && typeof gs.getItemCount === 'function') {
                        counters = step.requirements.map(req => ({
                            label: req.label || req.id,
                            current: Math.min(req.qty, gs.getItemCount(req.id)),
                            target: req.qty
                        }));
                    } else if (step.countNeeded) {
                        counters = [{
                            label: step.counterLabel || step.title || 'Progression',
                            current: Math.min(step.countNeeded, dungeonQuest.stepProgress || 0),
                            target: step.countNeeded
                        }];
                    }
                    obj = {
                        questId: dungeonQuest.id,
                        title: dungeonQuest.title,
                        objectiveText: step.objectiveText || step.title || dungeonQuest.desc || '',
                        stepIndex,
                        totalSteps: dungeonQuest.steps.length,
                        counters
                    };
                } else {
                    obj = {
                        questId: dungeonQuest.id,
                        title: dungeonQuest.title,
                        objectiveText: dungeonQuest.desc || '',
                        stepIndex: 0,
                        totalSteps: 1,
                        counters: []
                    };
                }
            }
        }
        if (!obj) {
            obj = (gs && typeof gs.getActiveObjective === 'function') ? gs.getActiveObjective() : null;
        }

        let objKey = 'NONE';
        if (obj) {
            const countersKey = Array.isArray(obj.counters)
                ? obj.counters.map(c => `${c.label}:${c.current}/${c.target}`).join(',')
                : '';
            objKey = `${obj.questId || ''}|${obj.stepIndex || 0}|${obj.objectiveText || ''}|${countersKey}`;
        }

        if (!force && !this._objectiveDirty && objKey === this._lastObjectiveKey) {
            return;
        }
        this._lastObjectiveKey = objKey;
        this._objectiveDirty = false;

        if (!obj) {
            this.objectiveGroup.setVisible(false);
            if (this.objectiveToggleBtn) this.objectiveToggleBtn.setVisible(false);
            this._objectiveBoxHeight = 0;
            return;
        }

        this.objectiveGroup.setVisible(true);
        if (this.objectiveToggleBtn) this.objectiveToggleBtn.setVisible(!this.isMenuActive && !this.isMainMenuActive);
        const stepSuffix = obj.totalSteps > 1 ? ` (${(obj.stepIndex || 0) + 1}/${obj.totalSteps})` : '';
        const headerStr = `◈ ${obj.title || 'Objectif'}${stepSuffix}`;
        this.objectiveHeaderText.setText(headerStr);

        if (this._objectiveCollapsed) {
            this.objectiveBodyText.setText('');
            this.objectiveBodyText.setVisible(false);
            this._objectiveBoxHeight = 28;
            this.objectiveBox.clear();
            this._drawFantasyBox(this.objectiveBox, 556, 136, 234, 28, 0.9);
            return;
        }

        this.objectiveBodyText.setVisible(true);
        const lines = [obj.objectiveText || ''];
        if (Array.isArray(obj.counters)) {
            obj.counters.forEach(c => {
                const done = c.current >= c.target;
                lines.push(` ${done ? '[✓]' : '[ ]'} ${c.label}: ${c.current}/${c.target}`);
            });
        }
        const bodyText = lines.filter(Boolean).join('\n');
        this.objectiveBodyText.setText(bodyText);

        const estHeaderLines = Math.max(1, Math.ceil(headerStr.length / 22));
        const headerH = (typeof this.objectiveHeaderText.height === 'number' && this.objectiveHeaderText.height > 0)
            ? this.objectiveHeaderText.height
            : estHeaderLines * 10;
        const bodyY = Math.round(144 + headerH + 5);
        if (typeof this.objectiveBodyText.setY === 'function') {
            this.objectiveBodyText.setY(bodyY);
        } else {
            this.objectiveBodyText.y = bodyY;
        }
        const estBodyLines = lines.reduce((sum, l) => sum + Math.max(1, Math.ceil(String(l).length / 24)), 0);
        const bodyH = (typeof this.objectiveBodyText.height === 'number' && this.objectiveBodyText.height > 0)
            ? this.objectiveBodyText.height
            : estBodyLines * 11;
        const boxH = Math.min(118, Math.max(54, (bodyY - 136) + bodyH + 10));
        this._objectiveBoxHeight = boxH;
        this.objectiveBox.clear();
        this._drawFantasyBox(this.objectiveBox, 556, 136, 234, boxH, 0.92);

        const stepKey = `${obj.questId || ''}:${obj.stepIndex || 0}`;
        if (!this._isFirstObjectiveRender && stepKey !== this._lastAnnouncedObjectiveKey) {
            this._lastAnnouncedObjectiveKey = stepKey;
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(`Nouvel objectif : ${obj.objectiveText}`);
            }
        } else if (this._isFirstObjectiveRender) {
            this._lastAnnouncedObjectiveKey = stepKey;
        }
    }

    onZoneChanged(zoneInfo) {
        if (!zoneInfo) return;
        this._currentZoneLabel = zoneInfo.dangerLabel || zoneInfo.zoneName || "Zone Paisible";
        this._currentZoneColor = zoneInfo.color || "#8ae645";
        this._currentZoneDangerLevel = zoneInfo.dangerLevel || "peaceful";
        this._hudDirty = true;
        this.drawMinimalHUD();
    }

    showPrompt(actionOrText, verb = '') {
        if (!actionOrText) {
            this._contextPromptPayload = null;
        } else if (typeof actionOrText === 'object') {
            this._contextPromptPayload = {
                action: actionOrText.action || 'INTERACT',
                verb: actionOrText.verb || ''
            };
        } else if (verb) {
            this._contextPromptPayload = { action: String(actionOrText), verb: String(verb) };
        } else {
            this._contextPromptPayload = String(actionOrText);
        }
        this._renderContextPrompt();
    }

    updateContextPrompt(payload) {
        this.showPrompt(payload);
    }

    _renderContextPrompt() {
        if (!this.contextPromptText) return;
        if (this.isMenuActive || this.isDialogueActive || !this._contextPromptPayload) {
            this.contextPromptText.setVisible(false);
            return;
        }
        const im = this._getInputManager();
        let resolved = '';
        if (typeof this._contextPromptPayload === 'object') {
            resolved = im
                ? im.getPrompt(this._contextPromptPayload.action, this._contextPromptPayload.verb)
                : `[E] ${this._contextPromptPayload.verb}`;
        } else {
            resolved = String(this._contextPromptPayload);
        }
        if (!resolved.trim()) {
            this.contextPromptText.setVisible(false);
            return;
        }
        const badged = resolved.startsWith('▸') ? resolved : `▸ ${resolved}`;
        this.contextPromptText.setText(badged);
        this.contextPromptText.setVisible(true);
    }

    showDiscoveryBanner(message, color = '#ffd54f') {
        if (!this.discoveryBannerText) return;
        const hybridOpen = Boolean(typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen());
        if (hybridOpen || this.isMenuActive || this.isMainMenuActive) {
            this._pendingDiscoveryBanner = { message, color };
            return;
        }
        this.discoveryBannerText.setText(message);
        this.discoveryBannerText.setColor(color);
        this.discoveryBannerText.setAlpha(1);
        this.discoveryBannerText.setVisible(true);
        const fadeDuration = this._isReducedMotion() ? 0 : 400;
        if (this._discoveryBannerTimer && typeof this._discoveryBannerTimer.remove === 'function') {
            this._discoveryBannerTimer.remove();
        }
        this._discoveryBannerTimer = this.time.delayedCall(2600, () => {
            this._discoveryBannerTimer = null;
            if (this.discoveryBannerText) {
                this.tweens.add({
                    targets: this.discoveryBannerText,
                    alpha: 0,
                    duration: fadeDuration,
                    onComplete: () => {
                        if (this.discoveryBannerText) this.discoveryBannerText.setVisible(false);
                    }
                });
            }
        });
    }

    update(time, delta) {
        const sig = this._getHudSignature();
        if (this._hudDirty || sig !== this._lastHudSignature) {
            this.drawMinimalHUD();
        }
        this.updateObjectiveTracker();
        if (this.actionBar && typeof this.actionBar.update === 'function') {
            this.actionBar.update();
        }
        if (this.minimap && typeof this.minimap.update === 'function') {
            this.minimap.update(time);
        }
        if (this._platformerMode) {
            this._syncPlatformerHudElements();
        }
        this._updateTargetFrame();
        this._updateMouseTutorialCoach();

        const hybridOpenBannerCheck = Boolean(typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen());
        if (this._pendingDiscoveryBanner && !hybridOpenBannerCheck && !this.isMenuActive && !this.isMainMenuActive && !this.isDefeatModalActive && !this.isDialogueActive) {
            const pendingBanner = this._pendingDiscoveryBanner;
            this._pendingDiscoveryBanner = null;
            this.showDiscoveryBanner(pendingBanner.message, pendingBanner.color);
        }

        if (this.isMainMenuActive || this.isDefeatModalActive) {
            return;
        }

        const im = this._getInputManager();
        const gameplayScene = this._getActiveGameplayScene();
        const gsActive = gameplayScene
            ? (gameplayScene.sys && typeof gameplayScene.sys.isActive === 'function'
                ? (gameplayScene.sys.isActive() && !gameplayScene.sys.isPaused() && !gameplayScene.sys.isSleeping())
                : (gameplayScene.active !== false && !gameplayScene.isPaused && !gameplayScene.isSleeping))
            : false;
        const gameplayActive = Boolean(gameplayScene && gameplayScene.player && gsActive);
        if (im && typeof im.update === 'function' && (this.isMenuActive || this.isDialogueActive || !gameplayActive)) {
            im.update(time);
        }

        let suppressConfirmThisFrame = false;
        if (this._ignoreConfirmThisFrame) {
            const sameFrameAsOpen = Boolean(!im || im._lastUpdateTime === this._openedInputTimestamp);
            this._ignoreConfirmThisFrame = false;
            this._openedInputTimestamp = null;
            if (sameFrameAsOpen) {
                suppressConfirmThisFrame = true;
            }
        }

        // Ne consommer CONFIRM / [Espace] dans HUDScene QUE lorsqu'un dialogue ou un menu est actif,
        // sinon im.justDown('CONFIRM') consomme Phaser.Keyboard.JustDown(SPACE) de WorldScene avant Player.update() !
        const needsConfirmPoll = Boolean(this.isDialogueActive || this.isMenuActive);
        const confirmJustDown = (!needsConfirmPoll || suppressConfirmThisFrame)
            ? false
            : Boolean(im
                ? (im.justDown('CONFIRM') || this._isKeyJustDown(this.spaceKey) || this._isKeyJustDown(this.enterKey))
                : (this._isKeyJustDown(this.spaceKey) || this._isKeyJustDown(this.enterKey)));

        const hybridOpen = Boolean(typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen());
        const ctxMenuOpen = Boolean(typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen);
        const domCaptured = Boolean(typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.isDomInputCaptured === 'function' && window.inputContextController.isDomInputCaptured());

        // Bascule muet audio globale [N] (sans conflit avec les touches de jeu ni la saisie DOM)
        if (!domCaptured && this._isKeyJustDown(this.nKey)) {
            this.toggleAudioMute();
        }

        if (this.isDialogueActive) {
            const cancelJustDown = Boolean(im
                ? (im.justDown('CANCEL') || im.justDown('PAUSE') || this._isKeyJustDown(this.escKey))
                : this._isKeyJustDown(this.escKey));
            if (cancelJustDown) {
                this.endDialogue();
                return;
            }
            if (confirmJustDown) {
                if (Array.isArray(this._dialoguePages) && this._dialoguePageIdx + 1 < this._dialoguePages.length) {
                    this._advanceOrEndDialogue();
                } else {
                    this.endDialogue();
                }
            }
            return;
        }

        if (this.isMenuActive) {
            const closePressed = Boolean(im
                ? (im.justDown('CANCEL') || im.justDown('PAUSE') || im.justDown('MENU') || this._isKeyJustDown(this.escKey))
                : this._isKeyJustDown(this.escKey));
            if (closePressed) {
                if (ctxMenuOpen && window.contextMenuController && typeof window.contextMenuController.close === 'function') {
                    window.contextMenuController.close({ restoreFocus: true });
                    return;
                }
                this.toggleMenu(this.activeMenuType || this.menuTitle.text);
                return;
            }
        } else {
            const pausePressed = Boolean(im
                ? (im.justDown('PAUSE') || this._isKeyJustDown(this.escKey))
                : this._isKeyJustDown(this.escKey));
            if (pausePressed) {
                if (ctxMenuOpen && window.contextMenuController && typeof window.contextMenuController.close === 'function') {
                    window.contextMenuController.close({ restoreFocus: true });
                    return;
                }
                if (gameplayScene && gameplayScene.activeTargetingSkill && typeof gameplayScene.cancelSkillTargeting === 'function') {
                    gameplayScene.cancelSkillTargeting(true);
                    return;
                }
                this.togglePauseMenu();
                return;
            }
            if (!ctxMenuOpen && !hybridOpen && !domCaptured) {
                // Raccourcis compétences clavier facultatifs 1-5 (miroir de la ActionBar cliquable)
                if (this._isKeyJustDown(this.num1Key) && this.actionBar) this.actionBar.activateSlot('slash');
                if (this._isKeyJustDown(this.num2Key) && this.actionBar) this.actionBar.activateSlot('whirlwind');
                if (this._isKeyJustDown(this.num3Key) && this.actionBar) this.actionBar.activateSlot('runic_wave');
                if (this._isKeyJustDown(this.num4Key) && this.actionBar) this.actionBar.activateSlot('dodge');
                if (this._isKeyJustDown(this.num5Key) && this.actionBar) this.actionBar.activateSlot('heal');

                // Raccourci rapide de soin [H] en exploration (Ragoût si PV <= 55%, sinon Potion, puis Baie)
                if (this._isKeyJustDown(this.hKey)) {
                    this._tryUseBestHeal();
                }
            }
        }

        if (!domCaptured) {
            const invPressed = Boolean(im ? im.justDown('INVENTORY') : this._isKeyJustDown(this.iKey));
            if (invPressed) {
                this.toggleMenu("INVENTAIRE");
                return;
            }
            const questsPressed = Boolean(im ? im.justDown('QUESTS') : this._isKeyJustDown(this.jKey));
            if (questsPressed) {
                this.toggleMenu("QUETES");
                return;
            }
            const craftPressed = Boolean(im ? im.justDown('CRAFT') : this._isKeyJustDown(this.kKey));
            if (craftPressed) {
                this.toggleMenu("CRAFTING");
                return;
            }
            const charPressed = Boolean(im ? im.justDown('CHARACTER') : this._isKeyJustDown(this.cKey));
            if (charPressed) {
                this.toggleMenu("PERSONNAGE");
                return;
            }
            const mapPressed = Boolean(im ? im.justDown('MAP') : this._isKeyJustDown(this.mKey));
            if (mapPressed) {
                this.toggleMenu("CARTE");
                return;
            }
        }

        if (!this.isMenuActive || hybridOpen || ctxMenuOpen) return;

        const menuKind = this.activeMenuType || this.menuTitle.text;
        const nav = im ? im.getMenuNavigationJustPressed() : { x: 0, y: 0 };
        const navY = nav.y !== 0 ? nav.y : (this._isKeyJustDown(this.upKey) ? -1 : (this._isKeyJustDown(this.downKey) ? 1 : 0));

        if (menuKind === "CRAFTING" || menuKind === "WORKBENCH") {
            const recipes = this.workbenchRecipes && this.workbenchRecipes.length > 0 ? this.workbenchRecipes : this._getAvailableRecipes();
            const maxItems = Math.max(1, recipes.length);
            if (navY !== 0) {
                this.menuSelectionIndex = (this.menuSelectionIndex + navY + maxItems) % maxItems;
                this._lastCraftedEquipCandidate = null;
                this.refreshActiveMenu();
            }
            const interactJustDown = suppressConfirmThisFrame
                ? false
                : Boolean(im
                    ? (im.justDown('INTERACT') || this._isKeyJustDown(this.eKey))
                    : this._isKeyJustDown(this.eKey));
            if (this._lastCraftedEquipCandidate && interactJustDown) {
                this._equipItem(this._lastCraftedEquipCandidate);
                return;
            }
            if (confirmJustDown && recipes[this.menuSelectionIndex]) {
                this._tryCraft(recipes[this.menuSelectionIndex].id);
                return;
            }
            if (this._isKeyJustDown(this.num1Key) && recipes[0]) this._tryCraft(recipes[0].id);
            if (this._isKeyJustDown(this.num2Key) && recipes[1]) this._tryCraft(recipes[1].id);
            if (this._isKeyJustDown(this.num3Key) && recipes[2]) this._tryCraft(recipes[2].id);
            if (this._isKeyJustDown(this.num4Key) && recipes[3]) this._tryCraft(recipes[3].id);
            if (this._isKeyJustDown(this.num5Key) && recipes[4]) this._tryCraft(recipes[4].id);
            if (this._isKeyJustDown(this.num6Key) && recipes[5]) this._tryCraft(recipes[5].id);
            if (this._isKeyJustDown(this.num7Key) && recipes[6]) this._tryCraft(recipes[6].id);
            if (this._isKeyJustDown(this.num8Key) && recipes[7]) this._tryCraft(recipes[7].id);
            if (this._isKeyJustDown(this.num9Key) && recipes[8]) this._tryCraft(recipes[8].id);
        } else if (menuKind === "SHOP") {
            const offers = this._getShopOffers();
            const maxItems = Math.max(1, offers.length);
            if (navY !== 0) {
                this.menuSelectionIndex = (this.menuSelectionIndex + navY + maxItems) % maxItems;
                this.refreshActiveMenu();
            }
            if (confirmJustDown && offers[this.menuSelectionIndex]) {
                this._tryShopOffer(this.menuSelectionIndex);
                return;
            }
            if (this._isKeyJustDown(this.num1Key)) this._tryShopOffer(0);
            if (this._isKeyJustDown(this.num2Key)) this._tryShopOffer(1);
            if (this._isKeyJustDown(this.num3Key)) this._tryShopOffer(2);
            if (this._isKeyJustDown(this.num4Key)) this._tryShopOffer(3);
            if (this._isKeyJustDown(this.num5Key)) this._tryShopOffer(4);
        } else if (menuKind === "INVENTAIRE") {
            if (navY !== 0) {
                this.menuSelectionIndex = (this.menuSelectionIndex + navY + 2) % 2;
                this.refreshActiveMenu();
            }
            if (confirmJustDown) {
                this._tryUseConsumable(this.menuSelectionIndex === 1 ? 'berry' : 'potion');
                return;
            }
            if (this._isKeyJustDown(this.num1Key)) this._tryUseConsumable('potion');
            if (this._isKeyJustDown(this.num2Key)) this._tryUseConsumable('berry');
        } else if (menuKind === "PAUSE") {
            const maxItems = 4;
            if (navY !== 0) {
                this.menuSelectionIndex = (this.menuSelectionIndex + navY + maxItems) % maxItems;
                this.refreshActiveMenu();
            }
            if (confirmJustDown) {
                this._triggerPauseOption(this.menuSelectionIndex);
                return;
            }
            if (this._isKeyJustDown(this.num1Key)) this._triggerPauseOption(0);
            if (this._isKeyJustDown(this.num2Key)) this._triggerPauseOption(1);
            if (this._isKeyJustDown(this.num3Key)) this._triggerPauseOption(2);
            if (this._isKeyJustDown(this.num4Key)) this._triggerPauseOption(3);
        } else if (menuKind === "PERSONNAGE" || menuKind === "STATS") {
            const maxItems = 2;
            if (navY !== 0) {
                this.menuSelectionIndex = (this.menuSelectionIndex + navY + maxItems) % maxItems;
                this.refreshActiveMenu();
            }
            if (confirmJustDown) {
                this._toggleAccessibility(this.menuSelectionIndex === 0 ? 'cameraShakeEnabled' : 'reducedMotion');
                return;
            }
            if (this._isKeyJustDown(this.num1Key)) this._toggleAccessibility('cameraShakeEnabled');
            if (this._isKeyJustDown(this.num2Key)) this._toggleAccessibility('reducedMotion');
        }
    }

    _getAvailableRecipes() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const rawRecipes = (gs && gs.config && gs.config.recipes)
            ? gs.config.recipes
            : (typeof GameConfig !== 'undefined' && GameConfig.recipes ? GameConfig.recipes : {});
        const out = [];
        Object.keys(rawRecipes).forEach(id => {
            if (!gs || typeof gs.isRecipeUnlocked !== 'function' || gs.isRecipeUnlocked(id)) {
                out.push(Object.assign({ id }, rawRecipes[id]));
            }
        });
        return out;
    }

    _canCraftRecipe(recipe) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !recipe || !Array.isArray(recipe.cost)) return false;
        return recipe.cost.every(c => {
            const owned = gs.inventory ? gs.inventory.find(i => i.id === c.id) : null;
            return (owned ? owned.qty : 0) >= c.qty;
        });
    }

    _tryCraft(recipeId) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return { success: false };
        const result = (typeof gs.craftItemDetailed === 'function')
            ? gs.craftItemDetailed(recipeId)
            : gs.craftItem(recipeId, { detailed: true });
        const success = Boolean(result && (result === true || result.success));

        if (success) {
            const item = (result && result.item) || { id: recipeId, name: recipeId };
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('craft');
            }
            let msg = `${item.name} fabriqué !`;
            if (result && result.autoEquipped) {
                msg += ' Équipé automatiquement !';
                if (item.slot === 'weapon') {
                    const im = this._getInputManager();
                    const atkLabel = im ? im.getActionLabel('ATTACK') : 'Espace / Clic';
                    msg += ` [${atkLabel}] Attaquer !`;
                    if (gs.tutorialState) {
                        gs.tutorialState.attackRevealed = true;
                    }
                    this.showPrompt('ATTACK', 'Attaquer');
                }
                this._lastCraftedEquipCandidate = null;
            } else if (result && result.canEquip) {
                this._lastCraftedEquipCandidate = item;
                msg += ' (Emplacement occupé — utilisez Équiper)';
            } else {
                this._lastCraftedEquipCandidate = null;
            }
            this._craftFeedback = msg;
            const ws = this._getActiveGameplayScene();
            if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') {
                ws.player.syncEquipmentLayers();
            }
            if (recipeId === 'reinforced_staff') {
                if (typeof gs.markTutorialCueDone === 'function') {
                    gs.markTutorialCueDone('craft');
                    gs.markTutorialCueDone('equip');
                }
                if (ws && ws.targetMapName === 'Clairiere' && ws.gate && !ws.gate.isOpen && typeof ws.openClearingGate === 'function') {
                    ws.openClearingGate({ celebratory: true });
                }
            }
            if (ws && typeof ws._resetTutorialStuckTimer === 'function') {
                ws._resetTutorialStuckTimer();
            }
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(msg);
            }
        } else {
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('hit');
            }
            const failMsg = (result && result.reason === 'recipe_locked')
                ? 'Recette verrouillée !'
                : 'Ressources insuffisantes !';
            this._craftFeedback = failMsg;
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(failMsg);
            }
        }
        this._hudDirty = true;
        this._objectiveDirty = true;
        this.refreshActiveMenu();
        return result;
    }

    _equipItem(item) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !item || typeof gs.equipItem !== 'function') return false;
        const ok = gs.equipItem(item.id, item.slot || null);
        if (ok) {
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('collect');
            }
            const msg = `${item.name} équipé !`;
            this._craftFeedback = msg;
            this._lastCraftedEquipCandidate = null;
            if (item.slot === 'weapon' && gs.tutorialState) {
                gs.tutorialState.attackRevealed = true;
            }
            const ws = this._getActiveGameplayScene();
            if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') {
                ws.player.syncEquipmentLayers();
            }
            if (item.id === 'reinforced_staff') {
                if (typeof gs.markTutorialCueDone === 'function') {
                    gs.markTutorialCueDone('craft');
                    gs.markTutorialCueDone('equip');
                }
                if (ws && ws.targetMapName === 'Clairiere' && ws.gate && !ws.gate.isOpen && typeof ws.openClearingGate === 'function') {
                    ws.openClearingGate({ celebratory: true });
                }
            }
            if (ws && typeof ws._resetTutorialStuckTimer === 'function') {
                ws._resetTutorialStuckTimer();
            }
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(msg);
            }
            this._hudDirty = true;
            this.refreshActiveMenu();
        }
        return ok;
    }

    _tryUseBestHeal() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !Array.isArray(gs.inventory)) return false;
        const hasStew = gs.inventory.some(i => i && i.id === 'food_stew' && i.qty > 0);
        const hasPot = gs.inventory.some(i => i && i.id === 'potion' && i.qty > 0);
        const hasBerry = gs.inventory.some(i => i && i.id === 'berry' && i.qty > 0);
        const lowHp = gs.player && gs.player.hp <= (gs.player.maxHp || 100) * 0.55;
        let used = false;
        if (lowHp && hasStew) used = this._tryUseConsumable('food_stew');
        else if (hasPot) used = this._tryUseConsumable('potion');
        else if (hasStew) used = this._tryUseConsumable('food_stew');
        else if (hasBerry) used = this._tryUseConsumable('berry');
        if (!used && typeof window !== 'undefined' && window.notificationManager) {
            window.notificationManager.show('Aucun soin disponible dans votre sac !', 'warn', 1500);
        }
        return used;
    }

    _tryUsePotion() {
        return this._tryUseConsumable('potion');
    }

    _tryUseConsumable(itemId = 'potion') {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return false;
        if (gs.useItem(itemId)) {
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('collect');
            }
            const label = itemId === 'berry'
                ? 'Baie sauvage utilisée !'
                : (itemId === 'food_stew' ? 'Ragoût du Voyageur consommé (+50 PV/END) !' : 'Potion de Soin utilisée !');
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(label);
            }
            this._hudDirty = true;
            this.refreshActiveMenu();
            return true;
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('hit');
        }
        this.refreshActiveMenu();
        return false;
    }

    _toggleAccessibility(key) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return;
        if (!gs.accessibility) {
            gs.accessibility = { cameraShakeEnabled: true, reducedMotion: false, jumpAssistEnabled: false };
        }
        gs.accessibility[key] = !Boolean(gs.accessibility[key]);
        if (typeof gs.save === 'function') {
            gs.save();
        }
        if (key === 'reducedMotion') {
            this._syncReducedMotionDomClass();
        }
        if (key === 'jumpAssistEnabled') {
            if (this._platformerScene) {
                this._platformerScene.jumpAssistEnabled = Boolean(gs.accessibility[key]);
            }
            this._syncPlatformerHudElements();
        }
        const label = key === 'cameraShakeEnabled'
            ? 'Secousses caméra'
            : (key === 'jumpAssistEnabled' ? 'Aide au saut' : 'Animations réduites');
        const stateLabel = gs.accessibility[key] ? 'activée(s)' : 'désactivée(s)';
        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(`${label} ${stateLabel}.`);
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('collect');
        }
        this._hudDirty = true;
        this.refreshActiveMenu();
    }

    _triggerPauseOption(index) {
        if (index === 0 || index === 3) {
            this.togglePauseMenu();
        } else if (index === 1) {
            this._toggleAccessibility('cameraShakeEnabled');
        } else if (index === 2) {
            this._toggleAccessibility('reducedMotion');
        }
    }

    _isHybridActive() {
        return Boolean(
            typeof window !== 'undefined' &&
            window.hybridUI &&
            typeof window.hybridUI.isActive === 'function' &&
            window.hybridUI.isActive()
        );
    }

    _hideCanvasModalVisuals() {
        if (this.menuGroup && typeof this.menuGroup.setVisible === 'function') {
            this.menuGroup.setVisible(false);
        }
        if (this.mapOverlayGraphics && typeof this.mapOverlayGraphics.setVisible === 'function') {
            this.mapOverlayGraphics.setVisible(false);
        }
        const hideList = (arr) => {
            if (!Array.isArray(arr)) return;
            arr.forEach(o => {
                if (o && typeof o.setVisible === 'function') o.setVisible(false);
            });
        };
        hideList(this.itemIcons);
        hideList(this.extendedIcons);
        hideList(this.menuInteractiveWidgets);
    }

    refreshActiveMenu() {
        if (!this.isMenuActive) return;
        const current = this.activeMenuType || this.menuTitle.text;
        this.clearItemIcons();
        this._renderMenuContent(current);
        if (this._isHybridActive()) {
            this._hideCanvasModalVisuals();
            const ctx = { preserveFocus: true, silentAnnounce: true };
            if (current === 'WORKBENCH' && this._pendingHighlightRecipeId) {
                ctx.highlightRecipeId = this._pendingHighlightRecipeId;
                this._pendingHighlightRecipeId = null;
            }
            window.hybridUI.openMenu(current, ctx);
        }
    }

    _addMenuButton(x, y, label, onClick, style = {}) {
        const txt = this.add.text(x, y, label, Object.assign({
            fontSize: '10px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffd54f'
        }, style)).setDepth(31);
        if (typeof txt.setInteractive === 'function') {
            txt.setInteractive({ useHandCursor: true });
        }
        if (typeof txt.on === 'function' && typeof onClick === 'function') {
            txt.on('pointerdown', onClick);
        }
        if (this.menuGroup && typeof this.menuGroup.add === 'function') {
            this.menuGroup.add(txt);
        }
        this.menuInteractiveWidgets.push(txt);
        return txt;
    }

    clearItemIcons() {
        if (this.itemIcons && this.itemIcons.length > 0) {
            this.itemIcons.forEach(icon => {
                if (icon) {
                    if (this.menuGroup && typeof this.menuGroup.remove === 'function') {
                        this.menuGroup.remove(icon);
                    }
                    if (typeof icon.destroy === 'function') {
                        icon.destroy();
                    }
                }
            });
            this.itemIcons = [];
        }
        if (this.extendedIcons && this.extendedIcons.length > 0) {
            this.extendedIcons.forEach(icon => {
                if (icon) {
                    if (this.menuGroup && typeof this.menuGroup.remove === 'function') {
                        this.menuGroup.remove(icon);
                    }
                    if (typeof icon.destroy === 'function') {
                        icon.destroy();
                    }
                }
            });
            this.extendedIcons = [];
        }
        if (this.menuInteractiveWidgets && this.menuInteractiveWidgets.length > 0) {
            this.menuInteractiveWidgets.forEach(w => {
                if (w) {
                    if (this.menuGroup && typeof this.menuGroup.remove === 'function') {
                        this.menuGroup.remove(w);
                    }
                    if (typeof w.destroy === 'function') {
                        w.destroy();
                    }
                }
            });
            this.menuInteractiveWidgets = [];
        }
        if (this.mapOverlayGraphics) {
            this.mapOverlayGraphics.clear();
            this.mapOverlayGraphics.setVisible(false);
        }
    }

    getItemTextureKey(itemOrKey) {
        if (!itemOrKey) return null;
        const rawKey = (typeof itemOrKey === 'object') ? (itemOrKey.iconKey || itemOrKey.id) : itemOrKey;
        if (!rawKey) return null;

        // 1. Check getAsset from assets.js
        let _getAsset = (typeof getAsset === 'function')
            ? getAsset
            : (typeof window !== 'undefined' && typeof window.getAsset === 'function')
                ? window.getAsset
                : null;
        if (!_getAsset && typeof require === 'function') {
            try {
                _getAsset = require('../data/assets.js').getAsset;
            } catch (e1) {
                try {
                    _getAsset = require('./src/data/assets.js').getAsset;
                } catch (e2) {
                    _getAsset = null;
                }
            }
        }
        if (_getAsset) {
            const asset = _getAsset(rawKey);
            if (asset && asset.key) return asset.key;
        }

        // 2. Direct key aliases map
        const keyMap = {
            'wood': 'item_wood',
            'stone': 'item_stone',
            'potion': 'item_potion',
            'bridge': 'item_bridge',
            'coins': 'item_coins',
            'sword_upgrade': 'item_sword_upgrade',
            'trophy': 'item_trophy',
            'boss_trophy': 'item_trophy',
            'herb': 'item_herb',
            'hatchet': 'item_hatchet',
            'fiber': 'item_fiber',
            'berry': 'item_berry',
            'reinforced_staff': 'item_reinforced_staff',
            'copper': 'item_copper',
            'crystal': 'item_crystal',
            'sword_iron': 'equip_icon_sword_iron',
            'pickaxe_miner': 'equip_icon_pickaxe_miner',
            'armor_leather': 'equip_icon_armor_leather',
            'amulet_sun': 'equip_icon_amulet_sun',
            'food_stew': 'item_food_stew'
        };
        if (keyMap[rawKey]) return keyMap[rawKey];
        if (typeof rawKey === 'string' && rawKey.startsWith('item_')) return rawKey;

        return null;
    }

    createItemIcon(x, y, itemOrKey) {
        const texKey = this.getItemTextureKey(itemOrKey);
        if (!texKey) return null;

        const icon = this.add.image(x, y, texKey);
        if (icon) {
            if (typeof icon.setDepth === 'function') icon.setDepth(32.2);
            if (typeof icon.setOrigin === 'function') icon.setOrigin(0, 0);
            if (typeof icon.setDisplaySize === 'function') icon.setDisplaySize(32, 32);
            if (this.menuGroup && typeof this.menuGroup.add === 'function') {
                this.menuGroup.add(icon);
            }
            if (!this.itemIcons) this.itemIcons = [];
            this.itemIcons.push(icon);
        }
        return icon;
    }

    createExtendedIcon(x, y, itemOrKey) {
        const texKey = this.getItemTextureKey(itemOrKey);
        if (!texKey) return null;
        const icon = this.add.image(x, y, texKey);
        if (icon) {
            if (typeof icon.setDepth === 'function') icon.setDepth(32.2);
            if (typeof icon.setOrigin === 'function') icon.setOrigin(0, 0);
            if (typeof icon.setDisplaySize === 'function') icon.setDisplaySize(28, 28);
            if (this.menuGroup && typeof this.menuGroup.add === 'function') {
                this.menuGroup.add(icon);
            }
            if (!this.extendedIcons) this.extendedIcons = [];
            this.extendedIcons.push(icon);
        }
        return icon;
    }

    renderDiscoveryMap() {
        if (!this.mapOverlayGraphics) return;
        if (this._platformerMode) {
            const pCatalog = (typeof PlatformerMapsData !== 'undefined')
                ? PlatformerMapsData
                : (typeof window !== 'undefined' && window.PlatformerMapsData ? window.PlatformerMapsData : {});
            const ps = this._platformerScene || this._getActiveGameplayScene();
            const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
            const dungeonId = (ps && ps.dungeonId) || (gs && gs.activePlatformerContext && gs.activePlatformerContext.dungeonId) || 'forgotten_depths';
            const mapData = (ps && ps.mapData) || pCatalog[dungeonId] || null;
            this._mapRenderRect = null;
            if (!mapData || !Array.isArray(mapData.layoutText) || mapData.layoutText.length === 0) return;

            const layout = mapData.layoutText;
            const rows = layout.length;
            const cols = layout[0].length;
            const cellSize = Math.max(4, Math.min(6, Math.floor(390 / cols), Math.floor(235 / rows)));
            const mapW = cols * cellSize;
            const mapH = rows * cellSize;
            const ox = 76;
            const oy = 128;

            this.mapOverlayGraphics.clear();
            this.mapOverlayGraphics.setVisible(true);
            this.mapOverlayGraphics.lineStyle(2, 0xc9a24b, 0.9);
            this.mapOverlayGraphics.strokeRect(ox - 2, oy - 2, mapW + 4, mapH + 4);

            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const ch = layout[y][x];
                    let col = 0x14101c;
                    if (ch === '#' || ch === '_') col = 0x2b2738;
                    else if (ch === '=') col = 0x5f6f85;
                    else if (ch === '-') col = 0xa67c52;
                    else if (ch === '~') col = 0x9e2a3b;
                    this.mapOverlayGraphics.fillStyle(col, 1);
                    this.mapOverlayGraphics.fillRect(ox + x * cellSize, oy + y * cellSize, cellSize, cellSize);
                }
            }
            const ts = mapData.tileSize || 64;
            if (ps && ps.activeCheckpoint) {
                this.mapOverlayGraphics.fillStyle(0xffd54f, 1);
                this.mapOverlayGraphics.fillCircle(ox + (ps.activeCheckpoint.x / ts) * cellSize, oy + ((ps.activeCheckpoint.y - 16) / ts) * cellSize, 3);
            }
            if (ps && ps.player) {
                this.mapOverlayGraphics.fillStyle(0xffffff, 1);
                this.mapOverlayGraphics.fillCircle(ox + (ps.player.x / ts) * cellSize, oy + (ps.player.y / ts) * cellSize, 4);
            }
            return;
        }
        const worldScene = this.scene.get('WorldScene');
        const mapName = (worldScene && worldScene.targetMapName) || 'Village';
        const mapData = (typeof MapsData !== 'undefined' && MapsData[mapName]) ? MapsData[mapName] : null;
        const discovery = worldScene && worldScene.mapDiscovery;
        if (!mapData || !mapData.layoutText) return;

        const layout = mapData.layoutText;
        const rows = layout.length;
        const cols = layout[0].length;
        const cellSize = Math.max(8, Math.min(13, Math.floor(390 / cols), Math.floor(235 / rows)));
        const mapW = cols * cellSize;
        const mapH = rows * cellSize;
        const ox = 76;
        const oy = 118;
        this._mapRenderRect = { ox, oy, cellSize, cols, rows, mapName, mapW, mapH };

        this.mapOverlayGraphics.clear();
        this.mapOverlayGraphics.setVisible(true);
        // Cadre doré propre autour de la minicarte (zéro débordement sur la légende)
        this.mapOverlayGraphics.lineStyle(2, 0xc9a24b, 0.9);
        this.mapOverlayGraphics.strokeRect(ox - 2, oy - 2, mapW + 4, mapH + 4);

        const isWildMapTile = (x, y) => {
            if (Array.isArray(mapData.zones) && mapData.zones.length > 0) {
                for (let i = 0; i < mapData.zones.length; i++) {
                    const z = mapData.zones[i];
                    const minX = z.minX !== undefined ? z.minX : -Infinity;
                    const maxX = z.maxX !== undefined ? z.maxX : Infinity;
                    const minY = z.minY !== undefined ? z.minY : -Infinity;
                    const maxY = z.maxY !== undefined ? z.maxY : Infinity;
                    if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
                        return (Boolean(z.dangerLevel) && z.dangerLevel !== 'peaceful') ||
                            z.terrainStyle === 'wild' ||
                            z.terrainStyle === 'combat';
                    }
                }
            }
            if (mapData.wildStartRow !== undefined) {
                return y >= mapData.wildStartRow;
            }
            return mapName === 'Village' ? y >= 17 : Boolean(mapData.dangerLevel === 'wild');
        };

        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const visited = !discovery || discovery.isTileVisited(mapName, x, y);
                const ch = layout[y][x];
                let col = 0x1b2631;
                if (visited) {
                    if (ch === 'W') col = 0x256588;
                    else if (ch === 'B') col = 0xa0713c;
                    else if (ch === 'd') col = 0xc49a62;
                    else if (ch === 'H') col = 0xc0392b;
                    else if (ch === 'T' || ch === 't') col = 0x245724;
                    else if (ch === 'C' || ch === 'R') col = 0x616161;
                    else col = isWildMapTile(x, y) ? 0x4b8526 : 0x5c9e2b;
                }
                this.mapOverlayGraphics.fillStyle(col, visited ? 1 : 0.75);
                this.mapOverlayGraphics.fillRect(ox + x * cellSize, oy + y * cellSize, cellSize, cellSize);
            }
        }

        // Landmarks découverts
        if (discovery) {
            const lms = discovery.getDiscoveredLandmarks(mapName);
            lms.forEach(lm => {
                this.mapOverlayGraphics.fillStyle(0xffd54f, 1);
                this.mapOverlayGraphics.fillCircle(ox + lm.tileX * cellSize + cellSize / 2, oy + lm.tileY * cellSize + cellSize / 2, 4);
            });
            // Marqueurs personnels
            discovery.getPersonalMarkers(mapName).forEach(mk => {
                this.mapOverlayGraphics.fillStyle(0x00e5ff, 1);
                this.mapOverlayGraphics.fillRect(ox + mk.tileX * cellSize + 2, oy + mk.tileY * cellSize + 2, 6, 6);
            });
        }

        // Position joueur
        if (worldScene && worldScene.player) {
            const ts = mapData.tileSize || 64;
            const px = ox + (worldScene.player.x / ts) * cellSize;
            const py = oy + (worldScene.player.y / ts) * cellSize;
            this.mapOverlayGraphics.fillStyle(0xffffff, 1);
            this.mapOverlayGraphics.fillCircle(px, py, 4);
        }
    }

    handleMapClick(pointerX, pointerY) {
        if (this._platformerMode) return;
        if (!this._mapRenderRect) return;
        const { ox, oy, cellSize, cols, rows, mapName } = this._mapRenderRect;
        const tx = Math.floor((pointerX - ox) / cellSize);
        const ty = Math.floor((pointerY - oy) / cellSize);
        if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return;
        const worldScene = this.scene.get('WorldScene');
        if (worldScene && worldScene.mapDiscovery) {
            worldScene.mapDiscovery.setPersonalMarker(mapName, tx, ty, 'Repère');
            this._lastMapMarkerTile = { tx, ty, mapName };
            if (typeof worldScene._syncDiscoveryPersistence === 'function') {
                worldScene._syncDiscoveryPersistence();
            }
            this.renderDiscoveryMap();
        }
    }

    _getNowMs() {
        return (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
    }

    _startDialoguePage(pageText) {
        const safeText = (pageText === undefined || pageText === null) ? '' : String(pageText);
        this._dialogueFullText = safeText;
        if (this.typewriterEvent && typeof this.typewriterEvent.remove === 'function') {
            this.typewriterEvent.remove();
            this.typewriterEvent = null;
        }
        this.dialogueText.setText("");
        if (safeText.length > 0 && this.time && typeof this.time.addEvent === 'function') {
            let i = 0;
            this.typewriterEvent = this.time.addEvent({
                delay: 24,
                callback: () => {
                    this.dialogueText.setText(this.dialogueText.text + safeText[i]);
                    i++;
                    if (i >= safeText.length && this.typewriterEvent) {
                        this.typewriterEvent.remove();
                        this.typewriterEvent = null;
                    }
                },
                repeat: safeText.length - 1
            });
        }
        if (this.dialogueContinueText && typeof this.dialogueContinueText.setText === 'function') {
            const hasMore = Array.isArray(this._dialoguePages) && this._dialoguePageIdx + 1 < this._dialoguePages.length;
            this.dialogueContinueText.setText(hasMore ? 'Suite ▸' : 'Continuer ▸');
        }
    }

    _openDialogueOptionalTopic() {
        if (!this.isDialogueActive || !this._dialogueOptionalTopic || !this._dialogueOptionalTopic.text) return;
        const topicText = String(this._dialogueOptionalTopic.text);
        this._dialogueOptionalTopic = null;
        if (this.dialogueLoreBtn && typeof this.dialogueLoreBtn.setVisible === 'function') {
            this.dialogueLoreBtn.setVisible(false);
        }
        this._dialoguePages = [topicText];
        this._dialoguePageIdx = 0;
        this._startDialoguePage(topicText);
    }

    _advanceOrEndDialogue() {
        if (!this.isDialogueActive) return;
        if (this.typewriterEvent && this._dialogueFullText && this.dialogueText && this.dialogueText.text.length < this._dialogueFullText.length) {
            if (typeof this.typewriterEvent.remove === 'function') this.typewriterEvent.remove();
            this.typewriterEvent = null;
            this.dialogueText.setText(this._dialogueFullText);
            return;
        }
        if (Array.isArray(this._dialoguePages) && this._dialoguePageIdx + 1 < this._dialoguePages.length) {
            this._dialoguePageIdx++;
            this._startDialoguePage(this._dialoguePages[this._dialoguePageIdx]);
            return;
        }
        this.endDialogue();
    }

    showDialogue(npcName, textOrPages, callback, options = {}) {
        this._recordOpenConfirmGuard();

        const opts = (options && typeof options === 'object') ? options : {};
        let pages;
        if (Array.isArray(textOrPages) && textOrPages.length > 0) {
            pages = textOrPages.map(p => (p === undefined || p === null) ? '' : String(p));
        } else if (Array.isArray(opts.pages) && opts.pages.length > 0) {
            pages = opts.pages.map(p => (p === undefined || p === null) ? '' : String(p));
        } else {
            const safeText = (textOrPages === undefined || textOrPages === null) ? '' : String(textOrPages);
            pages = [safeText];
        }

        this._dialoguePages = pages;
        this._dialoguePageIdx = 0;
        this._dialogueOptionalTopic = (opts.optionalTopic && opts.optionalTopic.text) ? opts.optionalTopic : null;
        this._dialogueSkippable = opts.skippable !== false;

        if (this.tweens && typeof this.tweens.killTweensOf === 'function' && this.dialogueGroup) {
            this.tweens.killTweensOf(this.dialogueGroup.getChildren());
        }
        this.dialogueGroup.setAlpha(1);
        this.dialogueGroup.setVisible(true);
        this.dialogueName.setText(npcName || '');
        this.isDialogueActive = true;
        this._mouseTutorialTalked = true;
        this.dialogueCallback = callback;
        if (this.contextPromptText) this.contextPromptText.setVisible(false);
        if (this.mouseTutorialPill) this.mouseTutorialPill.setVisible(false);
        if (this.mouseTutorialDismissBtn) this.mouseTutorialDismissBtn.setVisible(false);
        if (this.mouseTutorialHideAllBtn) this.mouseTutorialHideAllBtn.setVisible(false);

        if (this.dialogueSkipBtn && typeof this.dialogueSkipBtn.setVisible === 'function') {
            this.dialogueSkipBtn.setVisible(Boolean(this._dialogueSkippable));
        }
        if (this.dialogueLoreBtn && typeof this.dialogueLoreBtn.setVisible === 'function') {
            if (this._dialogueOptionalTopic && typeof this.dialogueLoreBtn.setLabel === 'function') {
                this.dialogueLoreBtn.setLabel(this._dialogueOptionalTopic.label || 'En savoir plus');
            }
            this.dialogueLoreBtn.setVisible(Boolean(this._dialogueOptionalTopic));
        }

        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('ui_open');
        }
        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(`${npcName} dit : ${pages.join(' ')}. Appuyez sur Espace pour continuer.`);
        }

        this._startDialoguePage(pages[0]);

        // On bloque le joueur
        const activeScene = this._getActiveGameplayScene();
        if (activeScene && activeScene.player) {
            activeScene.player.active = false;
            if (typeof activeScene.player.setVelocity === 'function') {
                activeScene.player.setVelocity(0);
            }
        }
        if (this._platformerMode && activeScene && activeScene.physics && typeof activeScene.physics.pause === 'function') {
            activeScene.physics.pause();
        }
    }

    endDialogue() {
        if (this.typewriterEvent && typeof this.typewriterEvent.remove === 'function') {
            this.typewriterEvent.remove();
            this.typewriterEvent = null;
        }
        this.isDialogueActive = false;
        this._dialogueEndedAtMs = this._getNowMs();
        this._dialoguePages = [];
        this._dialoguePageIdx = 0;
        this._dialogueOptionalTopic = null;

        if (this.dialogueSkipBtn && typeof this.dialogueSkipBtn.setVisible === 'function') {
            this.dialogueSkipBtn.setVisible(false);
        }
        if (this.dialogueLoreBtn && typeof this.dialogueLoreBtn.setVisible === 'function') {
            this.dialogueLoreBtn.setVisible(false);
        }

        const duration = this._isReducedMotion() ? 0 : 200;
        if (this.tweens && typeof this.tweens.killTweensOf === 'function' && this.dialogueGroup) {
            this.tweens.killTweensOf(this.dialogueGroup.getChildren());
        }
        this.tweens.add({
            targets: this.dialogueGroup.getChildren(),
            alpha: 0,
            duration,
            onComplete: () => {
                if (!this.isDialogueActive) {
                    this.dialogueGroup.setVisible(false);
                }
            }
        });

        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('ui_close');
        }

        // On libère le joueur
        const activeScene = this._getActiveGameplayScene();
        if (this._platformerMode && activeScene && activeScene.physics && typeof activeScene.physics.resume === 'function') {
            activeScene.physics.resume();
        }
        if (activeScene && activeScene.player) {
            activeScene.player.active = true;
            if (typeof activeScene._resetTutorialStuckTimer === 'function') {
                activeScene._resetTutorialStuckTimer();
            }
        }
        this._renderContextPrompt();

        if (this.dialogueCallback) {
            const cb = this.dialogueCallback;
            this.dialogueCallback = null;
            cb();
        }
    }

    openShop(npc = null) {
        if (this.isDialogueActive) return;
        this._recordOpenConfirmGuard();
        this._shopNpc = npc || { name: 'Lyra la Marchande' };
        this._shopFeedback = null;
        this.menuSelectionIndex = 0;
        if (this.isMenuActive && this.activeMenuType === 'SHOP') {
            this.refreshActiveMenu();
        } else {
            this.toggleMenu('SHOP');
        }
    }

    _getShopOffers() {
        return [
            { id: 'buy_potion', kind: 'buy', label: 'Acheter Potion de Soin (+30 PV)', icon: 'potion', price: 15, item: { id: 'potion', name: 'Potion de Soin', qty: 1, iconKey: 'item_potion' } },
            { id: 'buy_stew', kind: 'buy', label: 'Acheter Ragoût du Voyageur (+50 PV/END)', icon: 'food_stew', price: 25, item: { id: 'food_stew', name: 'Ragoût du Voyageur', qty: 1, iconKey: 'item_food_stew' } },
            { id: 'sell_wood', kind: 'sell', label: 'Vendre Bois (x3)', icon: 'wood', itemId: 'wood', qty: 3, rewardGold: 10 },
            { id: 'sell_fiber', kind: 'sell', label: 'Vendre Fibre sauvage (x3)', icon: 'fiber', itemId: 'fiber', qty: 3, rewardGold: 10 },
            { id: 'sell_copper', kind: 'sell', label: 'Vendre Minerai de Cuivre (x1)', icon: 'copper', itemId: 'copper', qty: 1, rewardGold: 15 }
        ];
    }

    _tryShopOffer(index) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const offers = this._getShopOffers();
        const offer = offers[index];
        if (!gs || !gs.player || !offer) return false;
        let ok = false;
        if (offer.kind === 'buy') {
            if ((gs.player.gold || 0) >= offer.price) {
                gs.player.gold -= offer.price;
                gs.addItem(Object.assign({}, offer.item));
                if (typeof gs.save === 'function') gs.save();
                this._shopFeedback = `Acheté : ${offer.item.name} (-${offer.price} Or) !`;
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') window.audioManager.play('collect');
                ok = true;
            } else {
                this._shopFeedback = `Or insuffisant (${gs.player.gold || 0}/${offer.price} Or) !`;
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') window.audioManager.play('hit');
            }
        } else if (offer.kind === 'sell') {
            if (typeof gs.hasItem === 'function' ? gs.hasItem(offer.itemId, offer.qty) : (gs.getItemCount(offer.itemId) >= offer.qty)) {
                gs.removeItem(offer.itemId, offer.qty);
                gs.player.gold = (gs.player.gold || 0) + offer.rewardGold;
                if (typeof gs.save === 'function') gs.save();
                this._shopFeedback = `Vendu ! +${offer.rewardGold} Or (Total : ${gs.player.gold} G)`;
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') window.audioManager.play('loot');
                ok = true;
            } else {
                this._shopFeedback = `Ressources insuffisantes dans votre sac !`;
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') window.audioManager.play('hit');
            }
        }
        if (typeof window !== 'undefined' && typeof window.announce === 'function' && this._shopFeedback) {
            window.announce(this._shopFeedback);
        }
        this._hudDirty = true;
        this.refreshActiveMenu();
        return ok;
    }

    openWorkbench(optionsOrScene = {}) {
        if (this.isDialogueActive) return;
        this._recordOpenConfirmGuard();
        const isScene = Boolean(optionsOrScene && (optionsOrScene.scene || optionsOrScene.events || optionsOrScene.key));
        this.workbenchOptions = isScene ? {} : (optionsOrScene || {});
        this._craftFeedback = null;
        this._lastCraftedEquipCandidate = null;
        this.workbenchRecipes = this._getAvailableRecipes();

        let highlightId = this.workbenchOptions.highlightRecipeId || null;
        if (!highlightId && typeof window !== 'undefined' && window.gameState && typeof window.gameState.getActiveObjective === 'function') {
            const obj = window.gameState.getActiveObjective();
            if (obj && /b[âa]ton|staff|établi|craft/i.test(obj.objectiveText || '')) {
                highlightId = 'reinforced_staff';
            }
        }
        const idx = highlightId ? this.workbenchRecipes.findIndex(r => r.id === highlightId) : -1;
        this.menuSelectionIndex = idx >= 0 ? idx : 0;
        this._pendingHighlightRecipeId = highlightId || null;

        if (this.isMenuActive && this.activeMenuType === 'WORKBENCH') {
            this.refreshActiveMenu();
        } else {
            this.toggleMenu('WORKBENCH');
        }
    }

    craftSelectedRecipe(recipeId = null) {
        const recipes = (this.workbenchRecipes && this.workbenchRecipes.length > 0)
            ? this.workbenchRecipes
            : this._getAvailableRecipes();
        const targetId = recipeId || (recipes[this.menuSelectionIndex] && recipes[this.menuSelectionIndex].id);
        if (!targetId) return false;
        const res = this._tryCraft(targetId);
        return Boolean(res && (res === true || res.success));
    }

    togglePauseMenu() {
        this.toggleMenu('PAUSE');
    }

    toggleMenu(type) {
        if (this.isDialogueActive) return;

        if (this.isMenuActive && (this.activeMenuType === type || this.menuTitle.text === type)) {
            this.isMenuActive = false;
            this.activeMenuType = null;
            this._craftFeedback = null;
            this._lastCraftedEquipCandidate = null;
            this._pendingHighlightRecipeId = null;
            this._cancelInventoryDrag();
            if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
            if (typeof window !== 'undefined' && window.contextMenuManager) window.contextMenuManager.close();
            if (typeof window !== 'undefined' && window.tooltipController && typeof window.tooltipController.hide === 'function') {
                window.tooltipController.hide();
            }
            if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen &&
                typeof window.contextMenuController.close === 'function') {
                window.contextMenuController.close({ restoreFocus: false });
            }
            if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' &&
                window.hybridUI.isOpen() && typeof window.hybridUI.closeMenu === 'function') {
                window.hybridUI.closeMenu({ fromHud: true });
            }
            if (typeof window !== 'undefined' && window.uiManager) window.uiManager.consumePointerClick(180);
            this.clearItemIcons();
            const menuTargets = this.menuGroup ? this.menuGroup.getChildren() : [];
            if (this.tweens && typeof this.tweens.killTweensOf === 'function') {
                this.tweens.killTweensOf(menuTargets);
            }
            if (this._isHybridActive()) {
                this.menuGroup.setVisible(false);
            } else {
                const duration = this._isReducedMotion() ? 0 : 180;
                this.tweens.add({
                    targets: menuTargets,
                    alpha: 0,
                    duration,
                    onComplete: () => {
                        if (!this.isMenuActive) {
                            this.menuGroup.setVisible(false);
                            this.clearItemIcons();
                        }
                    }
                });
            }
            // Empêcher le clic souris sur un bouton de menu de déclencher une action monde à la reprise de WorldScene
            const imClose = this._getInputManager();
            if (imClose && imClose._mouseState) {
                imClose._mouseState.leftJustDown = false;
                imClose._mouseState.rightJustDown = false;
            }
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('ui_close');
            }
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce('Menu fermé.');
            }
            this._resumeActiveGameplayScene();
            this._renderContextPrompt();
            return;
        }

        // Clean up previous icons & kill any in-flight close tween before opening new tab
        this._recordOpenConfirmGuard();
        this._cancelInventoryDrag();
        if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
        if (typeof window !== 'undefined' && window.contextMenuManager) window.contextMenuManager.close();
        if (typeof window !== 'undefined' && window.tooltipController && typeof window.tooltipController.hide === 'function') {
            window.tooltipController.hide();
        }
        if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen &&
            typeof window.contextMenuController.close === 'function') {
            window.contextMenuController.close({ restoreFocus: false });
        }
        if (this.tweens && typeof this.tweens.killTweensOf === 'function' && this.menuGroup) {
            this.tweens.killTweensOf(this.menuGroup.getChildren());
        }

        this.clearItemIcons();
        if (this.contextPromptText) this.contextPromptText.setVisible(false);

        this.isMenuActive = true;
        this.activeMenuType = type;
        if (type === 'INVENTAIRE') {
            this._mouseTutorialOpenedBag = true;
        }
        if (type === 'PAUSE' || type === 'PERSONNAGE' || type === 'STATS' || type === 'INVENTAIRE') {
            this.menuSelectionIndex = 0;
        } else if (type === 'CRAFTING') {
            this.workbenchRecipes = this._getAvailableRecipes();
            if (this.menuSelectionIndex >= this.workbenchRecipes.length) {
                this.menuSelectionIndex = 0;
            }
        }
        const hybridActive = this._isHybridActive();
        if (hybridActive) {
            this.menuGroup.setVisible(false);
        } else {
            this.menuGroup.setAlpha(0);
            this.menuGroup.setVisible(true);
            const duration = this._isReducedMotion() ? 0 : 180;
            this.tweens.add({ targets: this.menuGroup.getChildren(), alpha: 1, duration, ease: 'Power2' });
        }

        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('ui_open');
        }
        this._pauseActiveGameplayScene(); // Met le jeu en pause en fond
        this._renderMenuContent(type);

        if (hybridActive) {
            this._hideCanvasModalVisuals();
            const ctx = {};
            if (type === 'WORKBENCH' && this._pendingHighlightRecipeId) {
                ctx.highlightRecipeId = this._pendingHighlightRecipeId;
                this._pendingHighlightRecipeId = null;
            }
            window.hybridUI.openMenu(type, ctx);
        } else if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(`Menu ${this.menuTitle.text} ouvert.`);
        }
    }

    _registerMenuWidget(objOrBtn) {
        if (!objOrBtn) return objOrBtn;
        if (Array.isArray(objOrBtn.objects)) {
            objOrBtn.objects.forEach(o => {
                if (o) {
                    if (this.menuGroup && typeof this.menuGroup.add === 'function') this.menuGroup.add(o);
                    this.menuInteractiveWidgets.push(o);
                }
            });
        } else {
            if (this.menuGroup && typeof this.menuGroup.add === 'function') this.menuGroup.add(objOrBtn);
            this.menuInteractiveWidgets.push(objOrBtn);
        }
        return objOrBtn;
    }

    _renderMenuChrome(type) {
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        if (!tm || typeof tm.createButton !== 'function') return;

        // Bouton de fermeture [X] en haut à droite du panneau modal
        this._registerMenuWidget(tm.createButton(
            this,
            716,
            46,
            26,
            22,
            'X',
            () => this.toggleMenu(this.activeMenuType || type),
            { depth: 33, fontSize: 9, variant: 'close', tooltip: { title: 'Fermer (Échap)', lines: ['Revenir au jeu'] } }
        ));

        // Barre d'onglets cliquables (100 % souris)
        const navTabs = [
            { id: 'INVENTAIRE', label: 'Sac' },
            { id: 'CRAFTING', label: 'Craft' },
            { id: 'QUETES', label: 'Quêtes' },
            { id: 'TALENTS', label: 'Talents' },
            { id: 'PERSONNAGE', label: 'Héro' },
            { id: 'CARTE', label: 'Carte' },
            { id: 'OPTIONS', label: 'Opt.' },
            { id: 'PAUSE', label: 'Pause' }
        ];
        let tx = 60;
        const tabW = 82;
        const gap = 4;
        navTabs.forEach((tab) => {
            const isSel = (type === tab.id) || (type === 'WORKBENCH' && tab.id === 'CRAFTING') || (type === 'STATS' && tab.id === 'PERSONNAGE');
            this._registerMenuWidget(tm.createButton(
                this,
                tx,
                76,
                tabW,
                22,
                tab.label,
                () => {
                    if (this.activeMenuType !== tab.id) {
                        this._craftFeedback = null;
                        this._shopFeedback = null;
                        this.activeMenuType = tab.id;
                        this.menuSelectionIndex = 0;
                        this.refreshActiveMenu();
                    }
                },
                { depth: 33, fontSize: 7, variant: 'tab', selected: isSel }
            ));
            tx += tabW + gap;
        });
    }

    _renderMenuContent(type) {
        const gs = window.gameState;
        const im = this._getInputManager();
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        const titleMap = {
            WORKBENCH: 'ATELIER DE CRAFT',
            SHOP: 'BOUTIQUE DE LYRA',
            TALENTS: 'ARBRE DE TALENTS',
            OPTIONS: 'PARAMÈTRES & ACCESSIBILITÉ'
        };
        const displayTitle = titleMap[type] || type;
        this.menuTitle.setText(displayTitle);
        this._renderMenuChrome(type);

        if (this.menuContent && typeof this.menuContent.setVisible === 'function') {
            this.menuContent.setVisible(type !== 'INVENTAIRE' && type !== 'TALENTS' && type !== 'OPTIONS' && type !== 'CARTE');
        }
        if (this.menuContent && typeof this.menuContent.setPosition === 'function') {
            this.menuContent.setPosition(64, 110);
        }
        if (this.menuContent && typeof this.menuContent.setFontSize === 'function') {
            this.menuContent.setFontSize((type === 'CRAFTING' || type === 'WORKBENCH' || type === 'SHOP') ? '9px' : '10px');
        }
        if (this.menuContent && typeof this.menuContent.setLineSpacing === 'function') {
            this.menuContent.setLineSpacing(5);
        }

        let content = "";
        if (type === "INVENTAIRE") {
            content = this._renderInventoryAndEquipment(gs, tm);
        } else if (type === "QUETES") {
            content = this._renderQuestsMenu(gs, tm);
        } else if (type === "TALENTS") {
            content = this._renderSkillTreeMenu(gs, tm);
        } else if (type === "OPTIONS") {
            content = this._renderOptionsMenu(gs, tm);
        } else if (type === "CRAFTING" || type === "WORKBENCH") {
            const recipes = this._getAvailableRecipes();
            this.workbenchRecipes = recipes;
            if (this.menuSelectionIndex >= recipes.length) this.menuSelectionIndex = 0;

            const isWorkbench = (type === "WORKBENCH");
            const maxVisible = 6;
            const maxStart = Math.max(0, recipes.length - maxVisible);
            const startIdx = recipes.length > maxVisible
                ? Math.max(0, Math.min(Math.max(this._craftPageOffset || 0, this.menuSelectionIndex - (maxVisible - 1)), maxStart))
                : 0;
            this._craftPageOffset = startIdx;
            const visibleRecipes = recipes.slice(startIdx, startIdx + maxVisible);
            const scrollHint = recipes.length > maxVisible ? ` (${startIdx + 1}-${startIdx + visibleRecipes.length}/${recipes.length})` : '';
            content += (isWorkbench
                ? `Atelier : cliquez une recette pour fabriquer${scrollHint}\n\n`
                : `Artisanat : cliquez une recette pour fabriquer${scrollHint}\n\n`);

            if (recipes.length > maxVisible && tm && typeof tm.createButton === 'function') {
                this._registerMenuWidget(tm.createButton(this, 566, 108, 76, 19, '< Préc.', () => {
                    this._craftPageOffset = Math.max(0, startIdx - 1);
                    this.menuSelectionIndex = this._craftPageOffset;
                    this.refreshActiveMenu();
                }, { depth: 33, fontSize: 7, disabled: startIdx <= 0 }));
                this._registerMenuWidget(tm.createButton(this, 648, 108, 76, 19, 'Suiv. >', () => {
                    this._craftPageOffset = Math.min(maxStart, startIdx + 1);
                    this.menuSelectionIndex = Math.min(recipes.length - 1, this._craftPageOffset + maxVisible - 1);
                    this.refreshActiveMenu();
                }, { depth: 33, fontSize: 7, disabled: startIdx >= maxStart }));
            }

            const getOwned = (id) => {
                const f = gs.inventory.find(i => i.id === id);
                return f ? f.qty : 0;
            };
            const resNames = { wood: 'Bois', stone: 'Pierre', herb: 'Herbe', fiber: 'Fibre', berry: 'Baie', copper: 'Cuivre', crystal: 'Cristal' };

            const compactMode = visibleRecipes.length >= 6;
            const rowStep = compactMode ? 42 : 48;
            const rowBaseY = 136;
            if (this.menuContent && typeof this.menuContent.setFontSize === 'function') {
                this.menuContent.setFontSize('9px');
            }
            if (this.menuContent && typeof this.menuContent.setLineSpacing === 'function') {
                this.menuContent.setLineSpacing(4);
            }

            visibleRecipes.forEach((recipe, localIdx) => {
                const idx = startIdx + localIdx;
                const rowY = rowBaseY + localIdx * rowStep;
                const sel = this.menuSelectionIndex === idx ? "> " : "  ";
                const canCraft = this._canCraftRecipe(recipe);
                const statusTag = canCraft ? "[PRÊT]" : "[MANQUE]";
                const costStr = (recipe.cost || []).map(c => `${c.qty} ${resNames[c.id] || c.id}`).join(', ');
                let statHint = '';
                if (recipe.result) {
                    if (recipe.result.damageBonus && recipe.result.defenseBonus) {
                        statHint = ` (+${recipe.result.damageBonus} ATQ, +${recipe.result.defenseBonus} DÉF)`;
                    } else if (recipe.result.damageBonus) {
                        statHint = ` (+${recipe.result.damageBonus} ATQ)`;
                    } else if (recipe.result.defenseBonus) {
                        statHint = ` (+${recipe.result.defenseBonus} DÉF)`;
                    } else if (recipe.result.harvestBonus) {
                        statHint = ' (+1 Récolte)';
                    } else if (recipe.id === 'food_stew') {
                        statHint = ' (+50 PV/END)';
                    }
                }

                if (!isWorkbench && (recipe.id === 'bridge' || recipe.id === 'potion')) {
                    this.createItemIcon(68, rowY, recipe.id);
                } else {
                    this.createExtendedIcon(68, rowY, recipe.id);
                }
                content += `    ${sel}[${idx + 1}] ${recipe.name}${statHint}\n`;
                content += `        Coût : ${costStr}  ${statusTag}\n\n`;

                if (tm && typeof tm.createButton === 'function') {
                    const tip = (typeof window !== 'undefined' && window.tooltipManager && recipe.result)
                        ? window.tooltipManager.buildItemTooltip(recipe.result, gs)
                        : null;
                    this._registerMenuWidget(tm.createButton(
                        this,
                        612,
                        rowY + 2,
                        114,
                        24,
                        canCraft ? 'Fabriquer' : 'Manque',
                        () => {
                            this.menuSelectionIndex = idx;
                            this._tryCraft(recipe.id);
                        },
                        {
                            depth: 33,
                            fontSize: 7,
                            variant: canCraft ? 'forest' : 'wood',
                            disabled: !canCraft,
                            disabledReason: 'Ressources insuffisantes pour fabriquer cet objet.',
                            tooltip: tip
                        }
                    ));
                } else {
                    this._addMenuButton(606, rowY + 6, canCraft ? '[Fabriquer]' : '[Manque]', () => {
                        this.menuSelectionIndex = idx;
                        this._tryCraft(recipe.id);
                    }, { color: canCraft ? '#8ae645' : '#90a4ae', fontSize: '9px' });
                }
            });

            const woodQty = getOwned('wood');
            const stoneQty = getOwned('stone');
            const herbQty = getOwned('herb');
            const fiberQty = getOwned('fiber');
            const berryQty = getOwned('berry');
            const copperQty = getOwned('copper');
            const showCopper = copperQty > 0 || (Array.isArray(gs.unlockedRecipes) && gs.unlockedRecipes.includes('sword_iron'));

            const resY = Math.min(486, rowBaseY + visibleRecipes.length * rowStep + 46);
            content += "\nRessources disponibles :";
            if (this._craftFeedback) {
                content += `  >> ${this._craftFeedback}`;
            }
            content += "\n";
            const resItems = showCopper
                ? [
                    { id: 'wood', label: `${woodQty} Bois`, x: 64 },
                    { id: 'stone', label: `${stoneQty} Pierre`, x: 194 },
                    { id: 'herb', label: `${herbQty} Herbe`, x: 334 },
                    { id: 'copper', label: `${copperQty} Cuivre`, x: 466 },
                    { id: 'berry', label: `${berryQty} Baie`, x: 602 }
                ]
                : [
                    { id: 'wood', label: `${woodQty} Bois`, x: 70 },
                    { id: 'stone', label: `${stoneQty} Pierre`, x: 226 },
                    { id: 'herb', label: `${herbQty} Herbe`, x: 392 },
                    { id: 'fiber', label: `${fiberQty} Fibre`, x: 552 }
                ];
            resItems.forEach((res) => {
                if (!isWorkbench && (res.id === 'wood' || res.id === 'stone')) {
                    this.createItemIcon(res.x, resY, res.id);
                } else {
                    this.createExtendedIcon(res.x, resY, res.id);
                }
                const lbl = this.add.text(res.x + (showCopper ? 30 : 36), resY + 8, res.label, {
                    fontSize: showCopper ? '8px' : '9px',
                    fontFamily: '"Press Start 2P", monospace',
                    color: res.id === 'copper' ? '#ffb74d' : '#f0ead6'
                }).setDepth(32);
                this._registerMenuWidget(lbl);
            });

            if (this._lastCraftedEquipCandidate) {
                const candidate = this._lastCraftedEquipCandidate;
                if (tm && typeof tm.createButton === 'function') {
                    this._registerMenuWidget(tm.createButton(
                        this,
                        460,
                        422,
                        260,
                        24,
                        `Équiper ${candidate.name}`,
                        () => this._equipItem(candidate),
                        { depth: 33, fontSize: 8, variant: 'forest' }
                    ));
                } else {
                    this._addMenuButton(440, 422, `[Équiper ${candidate.name}]`, () => this._equipItem(candidate), { color: '#4fc3f7', fontSize: '9px' });
                }
            }
        } else if (type === "SHOP") {
            const offers = this._getShopOffers();
            const gold = (gs && gs.player && gs.player.gold) || 0;
            content = `Bienvenue à l'étal de Lyra !   Bourse : ${gold} Or\n\n`;
            offers.forEach((offer, idx) => {
                const rowY = 148 + idx * 46;
                const sel = this.menuSelectionIndex === idx ? "> " : "  ";
                this.createExtendedIcon(70, rowY, offer.icon);
                let canDo = false;
                let priceLabel = '';
                if (offer.kind === 'buy') {
                    canDo = gold >= offer.price;
                    priceLabel = `-${offer.price} Or`;
                } else {
                    const owned = gs.getItemCount ? gs.getItemCount(offer.itemId) : 0;
                    canDo = owned >= offer.qty;
                    priceLabel = `+${offer.rewardGold} Or (Sac: ${owned})`;
                }
                content += `    ${sel}[${idx + 1}] ${offer.label}\n`;
                content += `        ${priceLabel}\n\n`;
                if (tm && typeof tm.createButton === 'function') {
                    this._registerMenuWidget(tm.createButton(
                        this,
                        598,
                        rowY + 4,
                        124,
                        24,
                        offer.kind === 'buy' ? (canDo ? 'Acheter' : 'Or bas') : (canDo ? 'Vendre' : 'Manque'),
                        () => {
                            this.menuSelectionIndex = idx;
                            this._tryShopOffer(idx);
                        },
                        {
                            depth: 33,
                            fontSize: 8,
                            variant: canDo ? 'forest' : 'wood',
                            disabled: !canDo,
                            tooltip: offer.item && typeof window !== 'undefined' && window.tooltipManager
                                ? window.tooltipManager.buildItemTooltip(offer.item, gs)
                                : { title: offer.label, lines: [priceLabel] }
                        }
                    ));
                } else {
                    this._addMenuButton(588, rowY + 8, offer.kind === 'buy' ? (canDo ? '[Acheter]' : '[Or bas]') : (canDo ? '[Vendre]' : '[Manque]'), () => {
                        this.menuSelectionIndex = idx;
                        this._tryShopOffer(idx);
                    }, { color: canDo ? '#8ae645' : '#90a4ae', fontSize: '9px' });
                }
            });
            if (this._shopFeedback) {
                content += `\n>> ${this._shopFeedback}`;
            }
        } else if (type === "PERSONNAGE" || type === "STATS") {
            const p = gs.player;
            const eq = gs.equipment || {};
            const acc = gs.accessibility || { cameraShakeEnabled: true, reducedMotion: false };
            const effDmg = typeof gs.getEffectiveDamage === 'function' ? gs.getEffectiveDamage() : (p.damage || 20);
            const effDef = typeof gs.getEffectiveDefense === 'function' ? gs.getEffectiveDefense() : 0;

            content = "--- FICHE DU PERSONNAGE ---\n\n";
            content += "Niveau           : " + p.level + "\n";
            content += "Points de Vie    : " + p.hp + " / " + p.maxHp + " HP\n";
            content += "Magie            : " + (p.mp || 0) + " / " + (p.maxMp || 50) + " MP\n";
            content += "Expérience       : " + (p.xp || 0) + " / " + (p.level * 100) + " XP\n";
            content += "Or               : " + (p.gold || 0) + " G\n";
            content += "Attaque / Défense: " + effDmg + " ATQ / " + effDef + " DÉF\n";
            content += "Points de Talent : " + (gs.skillPoints || 0) + "\n\n";
            content += "Outil équipé     : " + (eq.tool ? `${eq.tool.name} (+1 récolte)` : "Aucun") + "\n";
            content += "Arme équipée     : " + (eq.weapon ? `${eq.weapon.name} (+${eq.weapon.damageBonus || 0} ATQ)` : "Aucune") + "\n";
            content += "Armure équipée   : " + (eq.armor ? `${eq.armor.name} (+${eq.armor.defenseBonus || 0} DÉF)` : "Aucune") + "\n";
            content += "Accessoire       : " + (eq.accessory ? `${eq.accessory.name} (+${eq.accessory.damageBonus || 0} ATQ/+${eq.accessory.defenseBonus || 0} DÉF)` : "Aucun") + "\n\n";
            const sel0 = this.menuSelectionIndex === 0 ? '> ' : '  ';
            const sel1 = this.menuSelectionIndex === 1 ? '> ' : '  ';
            const shakeStr = acc.cameraShakeEnabled !== false ? '[ACTIF]' : '[INACTIF]';
            const motionStr = acc.reducedMotion ? '[ACTIF]' : '[INACTIF]';
            content += `${sel0}[1] Secousses caméra : ${shakeStr}\n`;
            content += `${sel1}[2] Animations réduites : ${motionStr}`;

            if (tm && typeof tm.createButton === 'function') {
                this._registerMenuWidget(tm.createButton(this, 560, 344, 152, 22, 'Secousses ON/OFF', () => this._toggleAccessibility('cameraShakeEnabled'), { depth: 33, fontSize: 7 }));
                this._registerMenuWidget(tm.createButton(this, 560, 372, 152, 22, 'Effets ON/OFF', () => this._toggleAccessibility('reducedMotion'), { depth: 33, fontSize: 7 }));
                this._registerMenuWidget(tm.createButton(this, 560, 412, 152, 24, 'Arbre de Talents', () => {
                    this.activeMenuType = 'TALENTS';
                    this.refreshActiveMenu();
                }, { depth: 33, fontSize: 7, variant: 'forest' }));
            } else {
                this._addMenuButton(560, 344, '[Basculer 1]', () => this._toggleAccessibility('cameraShakeEnabled'), { fontSize: '9px' });
                this._addMenuButton(560, 362, '[Basculer 2]', () => this._toggleAccessibility('reducedMotion'), { fontSize: '9px' });
            }
        } else if (type === "PAUSE") {
            const acc = gs.accessibility || { cameraShakeEnabled: true, reducedMotion: false };
            const sel = (idx) => (this.menuSelectionIndex === idx ? "> " : "  ");
            const shakeStr = acc.cameraShakeEnabled !== false ? '[ACTIVÉ ✓]' : '[DÉSACTIVÉ X]';
            const motionStr = acc.reducedMotion ? '[ACTIVÉ ✓]' : '[DÉSACTIVÉ X]';
            content = "Jeu en pause — Options rapides :\n\n";
            content += `${sel(0)}[1] Reprendre la partie\n\n`;
            content += `${sel(1)}[2] Secousses caméra : ${shakeStr}\n\n`;
            content += `${sel(2)}[3] Animations réduites : ${motionStr}\n\n`;
            content += `${sel(3)}[4] Fermer le menu\n`;

            if (tm && typeof tm.createButton === 'function') {
                this._registerMenuWidget(tm.createButton(this, 514, 140, 198, 26, 'Reprendre', () => this._triggerPauseOption(0), { depth: 33, fontSize: 8, variant: 'forest' }));
                this._registerMenuWidget(tm.createButton(this, 514, 176, 198, 26, 'Secousses ON/OFF', () => this._triggerPauseOption(1), { depth: 33, fontSize: 8 }));
                this._registerMenuWidget(tm.createButton(this, 514, 212, 198, 26, 'Animations ON/OFF', () => this._triggerPauseOption(2), { depth: 33, fontSize: 8 }));
                this._registerMenuWidget(tm.createButton(this, 514, 248, 198, 26, 'Options complètes', () => {
                    this.activeMenuType = 'OPTIONS';
                    this.refreshActiveMenu();
                }, { depth: 33, fontSize: 8 }));
                this._registerMenuWidget(tm.createButton(this, 514, 286, 198, 26, 'Sauvegarder', () => this._handleManualSave(), { depth: 33, fontSize: 8, variant: 'forest' }));
                this._registerMenuWidget(tm.createButton(this, 514, 322, 198, 26, 'Menu Principal', () => {
                    this.toggleMenu('PAUSE');
                    this.showMainMenu();
                }, { depth: 33, fontSize: 8, variant: 'danger' }));
            } else {
                this._addMenuButton(520, 154, '[Reprendre]', () => this._triggerPauseOption(0), { color: '#8ae645', fontSize: '10px' });
                this._addMenuButton(520, 190, '[Basculer]', () => this._triggerPauseOption(1), { fontSize: '10px' });
                this._addMenuButton(520, 226, '[Basculer]', () => this._triggerPauseOption(2), { fontSize: '10px' });
                this._addMenuButton(520, 262, '[Fermer]', () => this._triggerPauseOption(3), { color: '#ffab91', fontSize: '10px' });
            }
        } else if (type === "CARTE") {
            if (this._platformerMode) {
                const pCatalog = (typeof PlatformerMapsData !== 'undefined')
                    ? PlatformerMapsData
                    : (typeof window !== 'undefined' && window.PlatformerMapsData ? window.PlatformerMapsData : {});
                const ps = this._platformerScene || this._getActiveGameplayScene();
                const dungeonId = (ps && ps.dungeonId) || 'forgotten_depths';
                const mapData = (ps && ps.mapData) || pCatalog[dungeonId] || null;
                const flags = (gs && gs.worldFlags) ? gs.worldFlags : {};
                this.renderDiscoveryMap();

                const leversDone = (flags.depths_lever_west ? 1 : 0) + (flags.depths_lever_east ? 1 : 0);
                const doorOpen = Boolean(flags.depths_door_sanctum_open || leversDone >= 2);
                const chestOpened = Boolean(flags.depths_secret_chest_opened);
                const cpName = (ps && ps.activeCheckpoint && ps.activeCheckpoint.name) || 'Départ';
                const sidebarLines = [
                    (mapData && mapData.name) || 'Les Profondeurs Oubliées',
                    '',
                    'Mode : Vue Latérale 2D',
                    `Point sûr : ${cpName}`,
                    `Leviers   : ${leversDone}/2`,
                    `Porte     : ${doorOpen ? 'Ouverte' : 'Verrouillée'}`,
                    `Coffre    : ${chestOpened ? 'Ouvert' : 'Caché'}`,
                    '',
                    '● Blanc : Toya',
                    '● Or    : Brasero'
                ];
                const sidebarTxt = this.add.text(486, 118, sidebarLines.join('\n'), {
                    fontSize: '8px',
                    fontFamily: '"Press Start 2P", monospace',
                    color: '#f0ead6',
                    lineSpacing: 6,
                    wordWrap: { width: 250 }
                }).setDepth(32);
                this._registerMenuWidget(sidebarTxt);
                content = "";
            } else {
            const worldScene = this.scene.get('WorldScene');
            const mapName = (worldScene && worldScene.targetMapName) || "Village";
            const discovery = worldScene && worldScene.mapDiscovery;
            const discovered = discovery ? discovery.getDiscoveredLandmarks(mapName) : [];
            const zoneLabel = (discovery && discovery.currentZone && discovery.currentZone.dangerLabel) || "Zone Paisible";
            this.renderDiscoveryMap();

            const rect = this._mapRenderRect || { ox: 76, oy: 118, mapW: 340, mapH: 230 };
            const infoX = Math.max(486, rect.ox + rect.mapW + 20);
            const mapLabel = (typeof MapsData !== 'undefined' && MapsData[mapName] && MapsData[mapName].displayName) || mapName;
            const sidebarLines = [
                mapLabel,
                '',
                `Zone : ${zoneLabel}`,
                `Découverts : ${discovered.length}`,
                '',
                'Légende :',
                '● Blanc : Toya',
                '● Or    : Lieu',
                '■ Cyan  : Repère',
                '',
                'Clic carte : repère'
            ];
            const sidebarTxt = this.add.text(infoX, rect.oy, sidebarLines.join('\n'), {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#f0ead6',
                lineSpacing: 6,
                wordWrap: { width: Math.max(150, 736 - infoX) }
            }).setDepth(32);
            this._registerMenuWidget(sidebarTxt);

            if (tm && typeof tm.createButton === 'function') {
                this._registerMenuWidget(tm.createButton(
                    this,
                    infoX,
                    rect.oy + 190,
                    196,
                    26,
                    "Aller au repère",
                    () => {
                        const markers = discovery ? discovery.getPersonalMarkers(mapName) : [];
                        const targetMk = this._lastMapMarkerTile && this._lastMapMarkerTile.mapName === mapName
                            ? this._lastMapMarkerTile
                            : (markers.length > 0 ? { tx: markers[markers.length - 1].tileX, ty: markers[markers.length - 1].tileY } : null);
                        if (!targetMk) {
                            if (typeof window !== 'undefined' && window.notificationManager) {
                                window.notificationManager.show('Cliquez d\'abord sur la carte pour poser un repère.', 'warn', 1800);
                            }
                            return;
                        }
                        const ts = (worldScene && worldScene.currentMapData && worldScene.currentMapData.tileSize) || 64;
                        this.toggleMenu('CARTE');
                        if (worldScene && typeof worldScene.navigateToWorldPoint === 'function') {
                            worldScene.navigateToWorldPoint(targetMk.tx * ts + ts / 2, targetMk.ty * ts + ts / 2, { allowAdjacentGoal: true, showMarker: true });
                        }
                    },
                    { depth: 33, fontSize: 8, variant: 'forest' }
                ));
            }

            const footerY = Math.min(416, rect.oy + rect.mapH + 16);
            const footerStr = discovered.length > 0
                ? `Lieux : ${discovered.map(l => l.name).join(' · ')}`
                : "Explorez les environs pour révéler la carte.";
            const footerTxt = this.add.text(76, footerY, footerStr, {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffd54f',
                wordWrap: { width: 640 },
                lineSpacing: 4
            }).setDepth(32);
            this._registerMenuWidget(footerTxt);
            content = "";
            }
        }

        this.menuContent.setText(content);
    }

    // =========================================================================
    // VUES 100 % SOURIS : INVENTAIRE/DRAG-DROP, QUÊTES, TALENTS, OPTIONS, MAIN MENU, DÉFAITE
    // =========================================================================

    _inferItemSlot(item) {
        if (!item) return null;
        if (item.slot) return item.slot;
        if (item.id === 'hatchet' || item.id === 'pickaxe_miner') return 'tool';
        if (item.id === 'reinforced_staff' || item.id === 'sword_iron') return 'weapon';
        if (item.id === 'armor_leather') return 'armor';
        if (item.id === 'amulet_sun') return 'accessory';
        return null;
    }

    _getItemCategory(item) {
        if (!item) return 'resource';
        if (this._inferItemSlot(item)) return 'equip';
        if (item.id === 'potion' || item.id === 'berry' || item.id === 'food_stew' || item.id === 'sword_upgrade') return 'consumable';
        return 'resource';
    }

    _renderInventoryAndEquipment(gs, tm) {
        const eq = gs.equipment || {};
        const getOwnedQty = (id) => {
            const found = (gs.inventory || []).find(i => i && i.id === id);
            return found ? found.qty : 0;
        };

        // Filtres de catégories cliquables (100 % souris)
        const filters = [
            { id: 'all', label: 'Tout' },
            { id: 'resource', label: 'Ress.' },
            { id: 'equip', label: 'Équip.' },
            { id: 'consumable', label: 'Soin' }
        ];
        if (tm && typeof tm.createButton === 'function') {
            let fx = 64;
            filters.forEach((f) => {
                this._registerMenuWidget(tm.createButton(
                    this,
                    fx,
                    108,
                    78,
                    20,
                    f.label,
                    () => {
                        this._inventoryFilter = f.id;
                        this.refreshActiveMenu();
                    },
                    { depth: 33, fontSize: 7, variant: 'tab', selected: this._inventoryFilter === f.id }
                ));
                fx += 82;
            });
        }

        // Panneau Équipement à droite (4 emplacements visuels cibles de Glisser-Déposer)
        const eqPanelX = 468;
        const eqPanelY = 108;
        const eqBg = this.add.graphics().setDepth(31);
        this._drawFantasyBox(eqBg, eqPanelX, eqPanelY, 268, 398, 0.94);
        this._registerMenuWidget(eqBg);

        const eqHeader = this.add.text(eqPanelX + 14, eqPanelY + 12, 'ÉQUIPEMENT (Glisser)', {
            fontSize: '8px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d',
            stroke: '#000',
            strokeThickness: 2
        }).setDepth(32);
        this._registerMenuWidget(eqHeader);

        const slotDefs = [
            { slot: 'weapon', label: 'Arme', y: 142 },
            { slot: 'armor', label: 'Armure', y: 204 },
            { slot: 'tool', label: 'Outil', y: 266 },
            { slot: 'accessory', label: 'Access.', y: 328 }
        ];
        this._equipDropRects = {};

        slotDefs.forEach((sd) => {
            const sx = eqPanelX + 12;
            const sy = sd.y;
            const sw = 244;
            const sh = 52;
            this._equipDropRects[sd.slot] = { x: sx, y: sy, w: sw, h: sh };
            const equipped = eq[sd.slot] || null;

            const slotG = this.add.graphics().setDepth(32);
            if (tm && typeof tm.drawPanel === 'function') {
                tm.drawPanel(slotG, sx, sy, sw, sh, { variant: 'slot', selected: Boolean(equipped) });
            }
            this._registerMenuWidget(slotG);

            if (equipped) {
                this.createExtendedIcon(sx + 8, sy + 12, equipped);
            }
            const lbl = this.add.text(sx + 44, sy + 10, `${sd.label}:`, {
                fontSize: '7px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#d4a438'
            }).setDepth(32);
            const val = this.add.text(sx + 44, sy + 26, equipped ? equipped.name.slice(0, 18) : '(Vide — glisser ici)', {
                fontSize: '7px',
                fontFamily: '"Press Start 2P", monospace',
                color: equipped ? '#8ae645' : '#8c8278'
            }).setDepth(32);
            this._registerMenuWidget(lbl);
            this._registerMenuWidget(val);

            // Zone interactive sur l'emplacement d'équipement (infobulle + glisser pour déséquiper + clic droit)
            if (typeof this.add.zone === 'function') {
                const sz = this.add.zone(sx + sw / 2, sy + sh / 2, sw, sh).setDepth(33);
                if (typeof sz.setInteractive === 'function') {
                    sz.setInteractive({ useHandCursor: Boolean(equipped) });
                    sz.on('pointerover', (ptr) => {
                        if (equipped && typeof window !== 'undefined' && window.tooltipManager) {
                            window.tooltipManager.show(ptr ? ptr.x : sx, ptr ? ptr.y : sy, window.tooltipManager.buildItemTooltip(equipped, gs));
                        }
                    });
                    sz.on('pointerout', () => {
                        if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
                    });
                    sz.on('pointerdown', (ptr, lx, ly, evt) => {
                        if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
                        if (!equipped) return;
                        const isRight = Boolean((typeof ptr.rightButtonDown === 'function' && ptr.rightButtonDown()) || ptr.button === 2);
                        if (isRight) {
                            this._openEquipSlotContextMenu(ptr.x, ptr.y, sd.slot, equipped);
                        } else {
                            this._startInventoryDrag({ source: 'equip', slot: sd.slot, item: equipped }, ptr.x, ptr.y);
                        }
                    });
                }
                this._registerMenuWidget(sz);
            }
        });

        // Résumé statistiques en bas du panneau équipement
        const effDmg = typeof gs.getEffectiveDamage === 'function' ? gs.getEffectiveDamage() : (gs.player.damage || 20);
        const effDef = typeof gs.getEffectiveDefense === 'function' ? gs.getEffectiveDefense() : 0;
        const statsTxt = this.add.text(
            eqPanelX + 14,
            396,
            `Or: ${gs.player.gold} G   Nv.${gs.player.level}\nPV: ${gs.player.hp}/${gs.player.maxHp}  PM: ${gs.player.mp || 0}/${gs.player.maxMp || 50}\nATQ: ${effDmg}   DÉF: ${effDef}\n\nGlissez un objet vers\nun emplacement ou clic D`,
            { fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#e6d6b5', lineSpacing: 5 }
        ).setDepth(32);
        this._registerMenuWidget(statsTxt);

        // Liste filtrée des objets du sac (colonne gauche)
        const filtered = (gs.inventory || []).filter(it => {
            if (!it) return false;
            if (this._inventoryFilter === 'all') return true;
            return this._getItemCategory(it) === this._inventoryFilter;
        });

        const bagBg = this.add.graphics().setDepth(31);
        this._drawFantasyBox(bagBg, 60, 134, 396, 326, 0.9);
        this._registerMenuWidget(bagBg);
        this._bagDropRect = { x: 60, y: 134, w: 396, h: 326 };

        if (filtered.length === 0) {
            const emptyTxt = this.add.text(74, 160, '(Aucun objet dans cette catégorie)', {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#b0a28c'
            }).setDepth(32);
            this._registerMenuWidget(emptyTxt);
        } else {
            const visibleItems = filtered.slice(0, 7);
            const startY = 144;
            const rowHeight = 44;
            visibleItems.forEach((item, index) => {
                const rowY = startY + index * rowHeight;
                const slot = this._inferItemSlot(item);
                const isEq = Boolean(slot && eq[slot] && eq[slot].id === item.id);

                const rowG = this.add.graphics().setDepth(31.5);
                if (tm && typeof tm.drawPanel === 'function') {
                    tm.drawPanel(rowG, 68, rowY, 380, 38, { variant: 'slot', selected: isEq });
                }
                this._registerMenuWidget(rowG);

                this.createItemIcon(74, rowY + 3, item);
                const nameTxt = this.add.text(112, rowY + 8, `${item.name.slice(0, 18)} x${item.qty}`, {
                    fontSize: '8px',
                    fontFamily: '"Press Start 2P", monospace',
                    color: isEq ? '#8ae645' : '#f5ebd6'
                }).setDepth(32);
                const subStr = slot ? (isEq ? 'Équipé [✓]' : 'Glisser -> Équip.') : (item.id === 'potion' ? '+30 PV' : (item.id === 'food_stew' ? '+50 PV/END' : (item.id === 'berry' ? '+15 PV' : 'Ressource')));
                const subTxt = this.add.text(112, rowY + 23, subStr, {
                    fontSize: '6px',
                    fontFamily: '"Press Start 2P", monospace',
                    color: '#b0a28c'
                }).setDepth(32);
                this._registerMenuWidget(nameTxt);
                this._registerMenuWidget(subTxt);

                // Zone interactive de ligne (survol = tooltip comparaison, clic G = drag, clic D = menu contextuel)
                if (typeof this.add.zone === 'function') {
                    const rowZone = this.add.zone(206, rowY + 19, 270, 36).setDepth(32.5);
                    if (typeof rowZone.setInteractive === 'function') {
                        rowZone.setInteractive({ useHandCursor: true });
                        rowZone.on('pointerover', (ptr) => {
                            if (typeof window !== 'undefined' && window.tooltipManager) {
                                window.tooltipManager.show(ptr ? ptr.x : 220, ptr ? ptr.y : rowY, window.tooltipManager.buildItemTooltip(item, gs));
                            }
                        });
                        rowZone.on('pointerout', () => {
                            if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
                        });
                        rowZone.on('pointerdown', (ptr, lx, ly, evt) => {
                            if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
                            const isRight = Boolean((typeof ptr.rightButtonDown === 'function' && ptr.rightButtonDown()) || ptr.button === 2);
                            if (isRight) {
                                this._openItemContextMenu(ptr.x, ptr.y, item, slot, isEq);
                            } else if (slot) {
                                this._startInventoryDrag({ source: 'bag', slot, item }, ptr.x, ptr.y);
                            }
                        });
                    }
                    this._registerMenuWidget(rowZone);
                }

                // Bouton d'action directe cliquable à droite de la ligne
                if (slot && tm && typeof tm.createButton === 'function') {
                    this._registerMenuWidget(tm.createButton(
                        this,
                        356,
                        rowY + 7,
                        84,
                        24,
                        isEq ? 'Retirer' : 'Équiper',
                        () => {
                            if (isEq && typeof gs.unequipItem === 'function') {
                                gs.unequipItem(slot);
                                const ws = this._getActiveGameplayScene();
                                if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') ws.player.syncEquipmentLayers();
                                this._hudDirty = true;
                                this.refreshActiveMenu();
                            } else {
                                this._equipItem(Object.assign({ slot }, item));
                            }
                        },
                        { depth: 33, fontSize: 7, variant: isEq ? 'wood' : 'forest' }
                    ));
                } else if ((item.id === 'potion' || item.id === 'berry' || item.id === 'food_stew' || item.id === 'sword_upgrade') && tm && typeof tm.createButton === 'function') {
                    this._registerMenuWidget(tm.createButton(
                        this,
                        356,
                        rowY + 7,
                        84,
                        24,
                        'Utiliser',
                        () => this._tryUseConsumable(item.id),
                        { depth: 33, fontSize: 7, variant: 'forest' }
                    ));
                }
            });
        }

        // Boutons rapides Soin en bas de la colonne Sac (100 % souris + compat [1]/[2])
        const potQty = getOwnedQty('potion');
        const berryQty = getOwnedQty('berry');
        if (tm && typeof tm.createButton === 'function') {
            this._registerMenuWidget(tm.createButton(this, 60, 470, 194, 26, `Potion +30PV (x${potQty})`, () => this._tryUseConsumable('potion'), { depth: 33, fontSize: 7, variant: 'forest', disabled: potQty <= 0 }));
            this._registerMenuWidget(tm.createButton(this, 262, 470, 194, 26, `Baie +15PV (x${berryQty})`, () => this._tryUseConsumable('berry'), { depth: 33, fontSize: 7, variant: 'forest', disabled: berryQty <= 0 }));
        }

        // Résumé sémantique dans menuContent (invisible visuellement car le rendu split-panel est dédié)
        let semanticSummary = `Or : ${gs.player.gold} G | HP : ${gs.player.hp}/${gs.player.maxHp} | Nv. ${gs.player.level}\n`;
        (gs.inventory || []).forEach(it => {
            if (it) semanticSummary += `- ${it.name} (x${it.qty})\n`;
        });
        semanticSummary += `[1] Potion de Soin [x${potQty}]\n[2] Baie sauvage [x${berryQty}]`;
        return semanticSummary;
    }

    _startInventoryDrag(payload, x, y) {
        this._cancelInventoryDrag();
        this._dragState = payload;
        const texKey = this.getItemTextureKey(payload.item);
        if (texKey && this.textures && this.textures.exists && this.textures.exists(texKey) && typeof this.add.image === 'function') {
            this._dragGhost = this.add.image(x, y, texKey).setDisplaySize(32, 32).setDepth(9700).setAlpha(0.85);
        } else if (this.add && typeof this.add.text === 'function') {
            this._dragGhost = this.add.text(x, y, payload.item.name, {
                fontSize: '8px', fontFamily: '"Press Start 2P", monospace', color: '#ffe37d', backgroundColor: '#1e1513ee', padding: { x: 4, y: 2 }
            }).setOrigin(0.5).setDepth(9700);
        }
    }

    _finishInventoryDrag(dropX, dropY) {
        const drag = this._dragState;
        this._cancelInventoryDrag();
        if (!drag || !window.gameState) return false;

        const inRect = (r, x, y) => Boolean(r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);

        if (drag.source === 'bag' && drag.slot) {
            // Vérifier si déposé sur l'un des emplacements d'équipement
            for (const [slotName, rect] of Object.entries(this._equipDropRects || {})) {
                if (inRect(rect, dropX, dropY)) {
                    if (slotName === drag.slot) {
                        const ok = this._equipItem(Object.assign({ slot: drag.slot }, drag.item));
                        if (ok && typeof window !== 'undefined' && window.notificationManager) {
                            window.notificationManager.show(`${drag.item.name} équipé par glisser-déposer !`, 'success', 1600);
                        }
                        return ok;
                    }
                    if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('hit');
                    if (typeof window !== 'undefined' && window.notificationManager) {
                        window.notificationManager.show(`Cet objet va dans l'emplacement : ${drag.slot}.`, 'error', 1600);
                    }
                    return false;
                }
            }
        } else if (drag.source === 'equip' && drag.slot) {
            // Déposer sur le sac -> déséquiper !
            if (inRect(this._bagDropRect, dropX, dropY)) {
                const ok = window.gameState.unequipItem(drag.slot);
                if (ok) {
                    const ws = this._getActiveGameplayScene();
                    if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') ws.player.syncEquipmentLayers();
                    if (typeof window !== 'undefined' && window.notificationManager) {
                        window.notificationManager.show(`${drag.item.name} remis dans le sac.`, 'info', 1400);
                    }
                    this._hudDirty = true;
                    this.refreshActiveMenu();
                }
                return ok;
            }
        }
        return false;
    }

    _cancelInventoryDrag() {
        this._dragState = null;
        if (this._dragGhost && typeof this._dragGhost.destroy === 'function') {
            this._dragGhost.destroy();
        }
        this._dragGhost = null;
        if (typeof window !== 'undefined' && window.inventoryController && typeof window.inventoryController.cancelDrag === 'function') {
            window.inventoryController.cancelDrag();
        }
    }

    _openItemContextMenu(x, y, item, slot, isEq) {
        if (typeof window === 'undefined' || !window.contextMenuManager) return;
        const gs = window.gameState;
        const opts = [];
        if (slot) {
            if (isEq) {
                opts.push({
                    label: 'Déséquiper',
                    onClick: () => {
                        gs.unequipItem(slot);
                        const ws = this._getActiveGameplayScene();
                        if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') ws.player.syncEquipmentLayers();
                        this._hudDirty = true;
                        this.refreshActiveMenu();
                    }
                });
            } else {
                opts.push({
                    label: 'Équiper',
                    variant: 'forest',
                    onClick: () => this._equipItem(Object.assign({ slot }, item))
                });
            }
        }
        if (item.id === 'potion' || item.id === 'berry' || item.id === 'food_stew' || item.id === 'sword_upgrade') {
            opts.push({
                label: 'Utiliser',
                variant: 'forest',
                onClick: () => this._tryUseConsumable(item.id)
            });
        }
        opts.push({ label: 'Fermer', variant: 'close', onClick: () => {} });
        window.contextMenuManager.open(x, y, opts);
    }

    _openEquipSlotContextMenu(x, y, slot, equipped) {
        if (typeof window === 'undefined' || !window.contextMenuManager) return;
        window.contextMenuManager.open(x, y, [
            {
                label: `Retirer ${equipped.name.slice(0, 10)}`,
                onClick: () => {
                    window.gameState.unequipItem(slot);
                    const ws = this._getActiveGameplayScene();
                    if (ws && ws.player && typeof ws.player.syncEquipmentLayers === 'function') ws.player.syncEquipmentLayers();
                    this._hudDirty = true;
                    this.refreshActiveMenu();
                }
            },
            { label: 'Fermer', variant: 'close', onClick: () => {} }
        ]);
    }

    _renderQuestsMenu(gs, tm) {
        const worldScene = this.scene.get('WorldScene');
        const activeMap = (worldScene && worldScene.targetMapName) || 'Village';

        if (tm && typeof tm.createButton === 'function') {
            const filters = [
                { id: 'all', label: 'Toutes' },
                { id: 'active', label: 'Actives' },
                { id: 'completed', label: 'Terminées' }
            ];
            let fx = 64;
            filters.forEach(f => {
                this._registerMenuWidget(tm.createButton(
                    this, fx, 108, 104, 20, f.label,
                    () => { this._questFilter = f.id; this.refreshActiveMenu(); },
                    { depth: 33, fontSize: 7, variant: 'tab', selected: this._questFilter === f.id }
                ));
                fx += 110;
            });
        }

        const filtered = (gs.quests || []).filter(q => {
            if (this._questFilter === 'active') return q.status === 'active';
            if (this._questFilter === 'completed') return q.status === 'completed';
            return true;
        });

        const sortedQuests = [...filtered].sort((a, b) => {
            const isPlatformer = Boolean(this._platformerMode);
            const score = (q) => {
                const isClearingQuest = q.id === 'first_steps' || q.id === 'leave_clearing';
                const matchesMap = isPlatformer
                    ? (q.id === 'forgotten_depths')
                    : ((activeMap === 'Clairiere' || activeMap === 'ClearingCabin') ? isClearingQuest : !isClearingQuest);
                const activeBoost = q.status === 'active' ? 10 : 0;
                const pinBoost = gs.pinnedQuestId === q.id ? 200 : 0;
                return pinBoost + (matchesMap ? 100 : 0) + activeBoost;
            };
            return score(b) - score(a);
        });

        let content = "\n\n";
        if (sortedQuests.length === 0) {
            content += "(Aucune mission dans cette catégorie)";
            return content;
        }

        const visible = sortedQuests.slice(0, 6);
        visible.forEach((q, idx) => {
            const statusIcon = q.status === "completed"
                ? "[✓]"
                : (q.status === "not_started" ? "[À venir]" : (gs.pinnedQuestId === q.id ? "[★]" : "[ ]"));
            const horizonMap = { short: '[Court]', medium: '[Moyen]', long: '[Long]' };
            const horizonTag = horizonMap[q.horizon] ? `${horizonMap[q.horizon]} ` : '';
            let stepTag = "";
            let desc = q.desc || '';
            if (q.status === 'active' && Array.isArray(q.steps) && q.steps.length > 0) {
                const st = q.steps[q.stepIndex || 0];
                stepTag = ` (${(q.stepIndex || 0) + 1}/${q.steps.length})`;
                if (st && st.objectiveText) desc = st.objectiveText;
            }
            content += `${statusIcon} ${horizonTag}${q.title}${stepTag}\n    ${desc}\n\n`;

            if (q.status === 'active' && tm && typeof tm.createButton === 'function') {
                const isPinned = gs.pinnedQuestId === q.id;
                this._registerMenuWidget(tm.createButton(
                    this,
                    616,
                    138 + idx * 46,
                    112,
                    22,
                    isPinned ? 'Suivie ★' : 'Suivre',
                    () => {
                        gs.pinnedQuestId = q.id;
                        if (typeof gs.save === 'function') gs.save();
                        this._objectiveDirty = true;
                        this.updateObjectiveTracker(true);
                        this.refreshActiveMenu();
                    },
                    { depth: 33, fontSize: 7, variant: isPinned ? 'forest' : 'wood' }
                ));
            }
        });
        return content;
    }

    _renderSkillTreeMenu(gs, tm) {
        const tree = (gs && gs.config && Array.isArray(gs.config.skillTree))
            ? gs.config.skillTree
            : ((typeof GameConfig !== 'undefined' && Array.isArray(GameConfig.skillTree)) ? GameConfig.skillTree : []);
        const pts = (gs && typeof gs.skillPoints === 'number') ? gs.skillPoints : 0;

        const header = this.add.text(64, 110, `Points de Talent disponibles : ${pts}   (1 pt par niveau)`, {
            fontSize: '9px',
            fontFamily: '"Press Start 2P", monospace',
            color: pts > 0 ? '#8ae645' : '#e6d6b5',
            stroke: '#000',
            strokeThickness: 2
        }).setDepth(32);
        this._registerMenuWidget(header);

        const gLines = this.add.graphics().setDepth(31);
        gLines.lineStyle(2, 0xd4a438, 0.8);
        // Ligne de connexion Maîtrise Lame -> Tourbillon Étendu
        gLines.beginPath();
        gLines.moveTo(276, 186);
        gLines.lineTo(394, 186);
        gLines.strokePath();
        this._registerMenuWidget(gLines);

        tree.forEach((node, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const nx = 64 + col * 336;
            const ny = 140 + row * 124;
            const nw = 320;
            const nh = 108;

            const unlocked = Boolean(gs && typeof gs.hasSkill === 'function' && gs.hasSkill(node.id));
            const reqMet = !node.requires || Boolean(gs && typeof gs.hasSkill === 'function' && gs.hasSkill(node.requires));
            const canUnlock = !unlocked && reqMet && pts >= (node.cost || 1);

            const card = this.add.graphics().setDepth(31.5);
            this._drawFantasyBox(card, nx, ny, nw, nh, 0.94, unlocked ? 'forest' : 'wood');
            this._registerMenuWidget(card);

            const title = this.add.text(nx + 14, ny + 14, `${unlocked ? '[✓] ' : ''}${node.name}`, {
                fontSize: '9px',
                fontFamily: '"Press Start 2P", monospace',
                color: unlocked ? '#8ae645' : '#ffe37d'
            }).setDepth(32);
            const bonus = this.add.text(nx + 14, ny + 36, node.bonus || '', {
                fontSize: '7px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#f5ebd6',
                wordWrap: { width: nw - 28 }
            }).setDepth(32);
            const reqNode = node.requires ? tree.find(t => t.id === node.requires) : null;
            const reqStr = node.requires ? `Prérequis : ${reqNode ? reqNode.name : node.requires}` : 'Prérequis : Aucun';
            const reqTxt = this.add.text(nx + 14, ny + 56, reqStr, {
                fontSize: '6px',
                fontFamily: '"Press Start 2P", monospace',
                color: reqMet ? '#b0a28c' : '#ff8a80'
            }).setDepth(32);
            this._registerMenuWidget(title);
            this._registerMenuWidget(bonus);
            this._registerMenuWidget(reqTxt);

            if (tm && typeof tm.createButton === 'function') {
                const btnLabel = unlocked ? 'Acquis ✓' : (canUnlock ? `Débloquer (${node.cost || 1} pt)` : (!reqMet ? 'Verrouillé' : 'Points bas'));
                this._registerMenuWidget(tm.createButton(
                    this,
                    nx + 14,
                    ny + 74,
                    nw - 28,
                    22,
                    btnLabel,
                    () => {
                        const res = gs.unlockSkill(node.id);
                        if (res && res.success) {
                            if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('quest');
                            if (typeof window !== 'undefined' && window.notificationManager) {
                                window.notificationManager.show(`Talent débloqué : ${node.name} !`, 'success', 2000);
                            }
                            this._hudDirty = true;
                            this.refreshActiveMenu();
                        }
                    },
                    {
                        depth: 33,
                        fontSize: 7,
                        variant: unlocked ? 'tab' : (canUnlock ? 'forest' : 'wood'),
                        disabled: !canUnlock,
                        disabledReason: unlocked ? 'Déjà acquis.' : (!reqMet ? 'Débloquez d\'abord le talent précédent.' : 'Aucun point de talent disponible.')
                    }
                ));
            }
        });
        return "";
    }

    _adjustAccessibility(key, delta, min, max, step = 0.05) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return;
        if (!gs.accessibility) gs.accessibility = {};
        const cur = typeof gs.accessibility[key] === 'number' ? gs.accessibility[key] : min;
        const next = Math.round(Math.max(min, Math.min(max, cur + delta)) / step) * step;
        gs.accessibility[key] = Number(next.toFixed(2));
        if (typeof gs.save === 'function') gs.save();
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.applyAccessibility === 'function') {
            window.uiManager.applyAccessibility(this._getActiveGameplayScene());
        }
        this._hudDirty = true;
        this.refreshActiveMenu();
    }

    _handleManualSave() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return false;
        const hasConsent = typeof localStorage !== 'undefined' && localStorage.getItem('rpg_save_consent') === 'true';
        if (!hasConsent) {
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show('Autorisez la sauvegarde locale (RGPD) en bas de page.', 'warn', 2600);
            }
            return false;
        }
        gs.save();
        if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('collect');
        if (typeof window !== 'undefined' && window.notificationManager) {
            window.notificationManager.show('Partie sauvegardée localement !', 'save', 2000);
        }
        return true;
    }

    _handleManualLoad() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || typeof gs.load !== 'function') return false;
        const ok = gs.load();
        if (ok) {
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show('Sauvegarde chargée !', 'save', 1800);
            }
            this._hudDirty = true;
            this._objectiveDirty = true;
            if (this.isMenuActive) this.toggleMenu(this.activeMenuType);
            if (this._platformerMode) {
                this.setPlatformerMode(false);
            }
            const ps = this.scene && this.scene.get('PlatformerScene');
            const ws = this.scene && this.scene.get('WorldScene');
            if (this.scene && typeof this.scene.stop === 'function') {
                if (ps) this.scene.stop('PlatformerScene');
                this.scene.stop('HUDScene');
            }
            const ctx = gs.activePlatformerContext;
            if (ctx && typeof ctx.dungeonId === 'string' && ctx.dungeonId && this.scene && typeof this.scene.start === 'function') {
                if (ws && typeof this.scene.stop === 'function') {
                    this.scene.stop('WorldScene');
                }
                this.scene.start('PlatformerScene', {
                    dungeonId: ctx.dungeonId,
                    returnMap: ctx.returnMap || 'AncientSanctuary',
                    returnSpawn: ctx.returnSpawn || { x: 4.0, y: 3.1 },
                    checkpointId: ctx.checkpointId || null,
                    checkpointX: ctx.checkpointX,
                    checkpointY: ctx.checkpointY
                });
            } else if (this.scene && typeof this.scene.start === 'function') {
                this.scene.start('WorldScene', { map: gs.currentMap || (ws && ws.targetMapName) || 'Clairiere' });
            } else if (ws && ws.scene && typeof ws.scene.restart === 'function') {
                ws.scene.restart({ map: gs.currentMap || ws.targetMapName });
            }
        } else if (typeof window !== 'undefined' && window.notificationManager) {
            window.notificationManager.show('Aucune sauvegarde locale trouvée.', 'warn', 1800);
        }
        return ok;
    }

    _renderOptionsMenu(gs, tm) {
        const acc = (gs && gs.accessibility) ? gs.accessibility : {};
        const rows = [
            { label: 'Taille interface', val: `${Math.round((acc.uiScale || 1) * 100)}%`, minus: () => this._adjustAccessibility('uiScale', -0.05, 0.85, 1.2, 0.05), plus: () => this._adjustAccessibility('uiScale', 0.05, 0.85, 1.2, 0.05) },
            { label: 'Taille des textes', val: `${Math.round((acc.textScale || 1) * 100)}%`, minus: () => this._adjustAccessibility('textScale', -0.05, 0.9, 1.25, 0.05), plus: () => this._adjustAccessibility('textScale', 0.05, 0.9, 1.25, 0.05) },
            { label: 'Zoom caméra', val: `${(acc.cameraZoom || 1).toFixed(2)}x`, minus: () => this._adjustAccessibility('cameraZoom', -0.1, 1.0, 1.5, 0.05), plus: () => this._adjustAccessibility('cameraZoom', 0.1, 1.0, 1.5, 0.05) },
            { label: 'Vitesse caméra', val: `${Math.round((acc.cameraSpeed || 0.14) * 100)}%`, minus: () => this._adjustAccessibility('cameraSpeed', -0.05, 0.05, 0.45, 0.05), plus: () => this._adjustAccessibility('cameraSpeed', 0.05, 0.05, 0.45, 0.05) },
            { label: 'Volume musique', val: `${Math.round((acc.musicVolume !== undefined ? acc.musicVolume : 0.55) * 100)}%`, minus: () => this._adjustAccessibility('musicVolume', -0.1, 0, 1, 0.05), plus: () => this._adjustAccessibility('musicVolume', 0.1, 0, 1, 0.05) },
            { label: 'Volume effets SFX', val: `${Math.round((acc.sfxVolume !== undefined ? acc.sfxVolume : 0.85) * 100)}%`, minus: () => this._adjustAccessibility('sfxVolume', -0.1, 0, 1, 0.05), plus: () => this._adjustAccessibility('sfxVolume', 0.1, 0, 1, 0.05) }
        ];

        rows.forEach((r, idx) => {
            const ry = 118 + idx * 36;
            const lbl = this.add.text(68, ry + 6, r.label, {
                fontSize: '9px', fontFamily: '"Press Start 2P", monospace', color: '#f5ebd6'
            }).setDepth(32);
            const val = this.add.text(536, ry + 6, r.val, {
                fontSize: '9px', fontFamily: '"Press Start 2P", monospace', color: '#ffe37d'
            }).setOrigin(0.5, 0).setDepth(32);
            this._registerMenuWidget(lbl);
            this._registerMenuWidget(val);
            if (tm && typeof tm.createButton === 'function') {
                this._registerMenuWidget(tm.createButton(this, 444, ry, 40, 24, '-', r.minus, { depth: 33, fontSize: 10 }));
                this._registerMenuWidget(tm.createButton(this, 588, ry, 40, 24, '+', r.plus, { depth: 33, fontSize: 10 }));
            }
        });

        // Toggles Secousses & Effets réduits
        const shakeOn = acc.cameraShakeEnabled !== false;
        const motionOn = Boolean(acc.reducedMotion);
        if (tm && typeof tm.createButton === 'function') {
            this._registerMenuWidget(tm.createButton(
                this, 68, 352, 316, 28,
                `Secousses caméra : ${shakeOn ? '[ON ✓]' : '[OFF X]'}`,
                () => this._toggleAccessibility('cameraShakeEnabled'),
                { depth: 33, fontSize: 8, variant: shakeOn ? 'forest' : 'wood' }
            ));
            this._registerMenuWidget(tm.createButton(
                this, 404, 352, 316, 28,
                `Effets réduits : ${motionOn ? '[ON ✓]' : '[OFF X]'}`,
                () => this._toggleAccessibility('reducedMotion'),
                { depth: 33, fontSize: 8, variant: motionOn ? 'forest' : 'wood' }
            ));

            // Sauvegarde / Chargement 100 % souris
            this._registerMenuWidget(tm.createButton(this, 68, 406, 316, 32, 'Sauvegarder la partie', () => this._handleManualSave(), { depth: 33, fontSize: 8, variant: 'forest' }));
            this._registerMenuWidget(tm.createButton(this, 404, 406, 316, 32, 'Charger la sauvegarde', () => this._handleManualLoad(), { depth: 33, fontSize: 8 }));
        }

        const rgpdHint = this.add.text(68, 456, 'Les réglages et la progression sont sauvegardés en local\nuniquement si vous avez accepté le bandeau RGPD.', {
            fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#b0a28c', lineSpacing: 5
        }).setDepth(32);
        this._registerMenuWidget(rgpdHint);
        return "";
    }

    // =========================================================================
    // MENU PRINCIPAL & ÉCRAN DE DÉFAITE (100 % SOURIS)
    // =========================================================================

    _showRgpdWaitingBackdrop() {
        this._closeRgpdWaitingBackdrop();
        this.isMainMenuActive = true;
        this._pauseActiveGameplayScene();
        if (this.add && typeof this.add.graphics === 'function') {
            const bg = this.add.graphics().setDepth(89);
            bg.fillStyle(0x100a0d, 0.92);
            bg.fillRect(0, 0, 800, 600);
            this._rgpdWaitingBackdrop = bg;
        }
    }

    _closeRgpdWaitingBackdrop() {
        if (this._rgpdWaitingBackdrop && typeof this._rgpdWaitingBackdrop.destroy === 'function') {
            this._rgpdWaitingBackdrop.destroy();
        }
        this._rgpdWaitingBackdrop = null;
    }

    showMainMenu() {
        this._closeRgpdWaitingBackdrop();
        if (this._isHybridActive() && window.hybridUI.isOpen()) {
            window.hybridUI.closeMenu({ fromHud: true });
            this.isMenuActive = false;
            this.activeMenuType = null;
        }
        this._closeMainMenu(true);
        this.isMainMenuActive = true;
        this._pauseActiveGameplayScene();
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        const hasSave = Boolean(typeof localStorage !== 'undefined' && localStorage.getItem('rpg_save_v1'));

        const bg = this.add.graphics().setDepth(90);
        bg.fillStyle(0x100a0d, 0.86);
        bg.fillRect(0, 0, 800, 600);
        this._drawFantasyBox(bg, 160, 88, 480, 424, 0.98);
        this._mainMenuObjects.push(bg);

        if (this.textures && this.textures.exists && this.textures.exists('ui_toya_portrait')) {
            const p = this.add.image(400, 168, 'ui_toya_portrait').setOrigin(0.5).setDisplaySize(76, 76).setDepth(92);
            this._mainMenuObjects.push(p);
        }

        const title = this.add.text(400, 224, "TOYA ADVENTURE'S", {
            fontSize: '18px', fontFamily: '"Press Start 2P", monospace', color: '#ffe37d', stroke: '#120b10', strokeThickness: 4
        }).setOrigin(0.5).setDepth(92);
        const sub = this.add.text(400, 250, "L'Éveil — 100% Jouable à la Souris", {
            fontSize: '8px', fontFamily: '"Press Start 2P", monospace', color: '#e6d6b5', stroke: '#120b10', strokeThickness: 2
        }).setOrigin(0.5).setDepth(92);
        this._mainMenuObjects.push(title, sub);

        if (tm && typeof tm.createButton === 'function') {
            const bPlay = tm.createButton(this, 248, 286, 304, 38, hasSave ? 'Continuer l\'aventure' : 'Jouer (Clairière)', () => {
                const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
                const ctx = hasSave && gs ? gs.activePlatformerContext : null;
                if (ctx && typeof ctx.dungeonId === 'string' && ctx.dungeonId && this.scene && typeof this.scene.start === 'function') {
                    if (typeof window !== 'undefined') {
                        window.__MAIN_MENU_DISMISSED__ = true;
                        if (window.uiManager) window.uiManager.consumePointerClick(220);
                    }
                    this._closeMainMenu(true);
                    if (this._platformerMode) {
                        this.setPlatformerMode(false);
                    }
                    if (typeof this.scene.stop === 'function') {
                        this.scene.stop('WorldScene');
                        this.scene.stop('HUDScene');
                    }
                    this.scene.start('PlatformerScene', {
                        dungeonId: ctx.dungeonId,
                        returnMap: ctx.returnMap || 'AncientSanctuary',
                        returnSpawn: ctx.returnSpawn || { x: 4.0, y: 3.1 },
                        checkpointId: ctx.checkpointId || null,
                        checkpointX: ctx.checkpointX,
                        checkpointY: ctx.checkpointY
                    });
                    return;
                }
                this._closeMainMenu(false);
            }, { depth: 93, fontSize: 10, variant: 'forest' });
            const bNew = tm.createButton(this, 248, 336, 304, 34, 'Nouvelle Partie', () => {
                if (window.gameState && typeof window.gameState.reset === 'function') {
                    window.gameState.reset();
                }
                const ps = this.scene && typeof this.scene.get === 'function' ? this.scene.get('PlatformerScene') : null;
                const psActive = Boolean(
                    this._platformerMode ||
                    (ps && (
                        (typeof this.scene.isActive === 'function' && this.scene.isActive('PlatformerScene')) ||
                        (ps.sys && typeof ps.sys.isActive === 'function' && ps.sys.isActive())
                    ))
                );
                if (psActive && this.scene && typeof this.scene.start === 'function') {
                    if (typeof window !== 'undefined') {
                        window.__MAIN_MENU_DISMISSED__ = true;
                        if (window.uiManager) window.uiManager.consumePointerClick(220);
                    }
                    this._closeMainMenu(true);
                    if (this._platformerMode) {
                        this.setPlatformerMode(false);
                    }
                    if (typeof this.scene.stop === 'function') {
                        this.scene.stop('PlatformerScene');
                        this.scene.stop('HUDScene');
                    }
                    this.scene.start('WorldScene', {
                        map: (window.gameState && window.gameState.currentMap) || 'Clairiere'
                    });
                    return;
                }
                this._closeMainMenu(false);
            }, { depth: 93, fontSize: 9 });
            const bOpt = tm.createButton(this, 248, 382, 304, 34, 'Paramètres & Accessibilité', () => {
                this._closeMainMenu(false);
                this.toggleMenu('OPTIONS');
            }, { depth: 93, fontSize: 8 });
            this._mainMenuObjects.push(bPlay, bNew, bOpt);
        }

        const hint = this.add.text(400, 456, "Clic gauche : marcher, récolter, parler, attaquer\nClic droit : esquiver vers le curseur / annuler", {
            fontSize: '7px', fontFamily: '"Press Start 2P", monospace', color: '#b0a28c', align: 'center', lineSpacing: 6
        }).setOrigin(0.5).setDepth(92);
        this._mainMenuObjects.push(hint);
    }

    _closeMainMenu(silent = false) {
        if (!this.isMainMenuActive && (!this._mainMenuObjects || this._mainMenuObjects.length === 0)) return;
        this.isMainMenuActive = false;
        if (typeof window !== 'undefined' && !silent) {
            window.__MAIN_MENU_DISMISSED__ = true;
            if (window.uiManager) window.uiManager.consumePointerClick(220);
        }
        (this._mainMenuObjects || []).forEach(o => { if (o && typeof o.destroy === 'function') o.destroy(); });
        this._mainMenuObjects = [];
        if (!silent) {
            this._resumeActiveGameplayScene();
        }
    }

    showDefeatModal() {
        if (this._isHybridActive() && window.hybridUI.isOpen()) {
            window.hybridUI.closeMenu({ fromHud: true });
            this.isMenuActive = false;
            this.activeMenuType = null;
        }
        this._closeDefeatModal();
        this.isDefeatModalActive = true;
        if (this._platformerMode && this._platformerScene && this._platformerScene.physics && typeof this._platformerScene.physics.pause === 'function') {
            this._platformerScene.physics.pause();
        }
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        const hasSave = Boolean(typeof localStorage !== 'undefined' && localStorage.getItem('rpg_save_v1'));

        const bg = this.add.graphics().setDepth(95);
        bg.fillStyle(0x16070a, 0.84);
        bg.fillRect(0, 0, 800, 600);
        this._drawFantasyBox(bg, 180, 150, 440, 290, 0.98, 'danger');
        this._defeatModalObjects.push(bg);

        const title = this.add.text(400, 196, 'TOYA EST VAINCU', {
            fontSize: '16px', fontFamily: '"Press Start 2P", monospace', color: '#ff8a80', stroke: '#120b10', strokeThickness: 4
        }).setOrigin(0.5).setDepth(96);
        const desc = this.add.text(400, 240, 'Votre équipement et votre progression\nsont préservés. Choisissez comment repartir :', {
            fontSize: '8px', fontFamily: '"Press Start 2P", monospace', color: '#f5ebd6', align: 'center', lineSpacing: 6
        }).setOrigin(0.5).setDepth(96);
        this._defeatModalObjects.push(title, desc);

        if (tm && typeof tm.createButton === 'function') {
            const bRespawn = tm.createButton(this, 232, 292, 336, 36, 'Réapparaître au point sûr', () => {
                this._closeDefeatModal();
                const activeScene = this._getActiveGameplayScene();
                if (activeScene && typeof activeScene._respawnPlayerSafely === 'function') activeScene._respawnPlayerSafely();
            }, { depth: 97, fontSize: 9, variant: 'forest' });
            const bLoad = tm.createButton(this, 232, 342, 336, 34, 'Charger la sauvegarde', () => {
                this._closeDefeatModal();
                this._handleManualLoad();
            }, { depth: 97, fontSize: 8, disabled: !hasSave });
            this._defeatModalObjects.push(bRespawn, bLoad);
        }
    }

    _closeDefeatModal() {
        this.isDefeatModalActive = false;
        (this._defeatModalObjects || []).forEach(o => { if (o && typeof o.destroy === 'function') o.destroy(); });
        this._defeatModalObjects = [];
        if (this._platformerMode && this._platformerScene && this._platformerScene.physics && typeof this._platformerScene.physics.resume === 'function') {
            this._platformerScene.physics.resume();
        }
    }

    /**
     * Puce adaptative non-intrusive (1 conseil contextuel à la fois, masquable via [×] / Masquer).
     */
    _updateMouseTutorialCoach() {
        if (!this.mouseTutorialPill) return;
        const hideCoach = () => {
            this.mouseTutorialPill.setVisible(false);
            if (this.mouseTutorialPillBg && typeof this.mouseTutorialPillBg.setVisible === 'function') {
                this.mouseTutorialPillBg.setVisible(false);
            }
            if (this.mouseTutorialDismissBtn && typeof this.mouseTutorialDismissBtn.setVisible === 'function') {
                this.mouseTutorialDismissBtn.setVisible(false);
            }
            if (this.mouseTutorialHideAllBtn && typeof this.mouseTutorialHideAllBtn.setVisible === 'function') {
                this.mouseTutorialHideAllBtn.setVisible(false);
            }
            this._activeTutorialCueId = null;
        };

        if (this._platformerMode) {
            hideCoach();
            return;
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const ws = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('WorldScene') : null;
        if (!gs || !ws || ws.targetMapName !== 'Clairiere' || this._mouseTutorialDismissed ||
            (gs.tutorialState && (gs.tutorialState.completed || gs.tutorialState.hintsDisabled))) {
            hideCoach();
            return;
        }

        const hybridOpen = Boolean(typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen());
        const modalOpen = Boolean(typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.hasActiveModal === 'function' && window.uiManager.hasActiveModal());
        const nowMs = this._getNowMs();
        const postDialogueSuppress = Boolean(this._dialogueEndedAtMs > 0 && (nowMs - this._dialogueEndedAtMs) < 600);
        if (this.isMenuActive || this.isDialogueActive || this.isMainMenuActive || this.isDefeatModalActive || hybridOpen || modalOpen || postDialogueSuppress) {
            hideCoach();
            return;
        }

        if (ws.player && ws.player.body && ws.player.body.velocity && ws.player.body.velocity.length() > 10) {
            this._mouseTutorialMoved = true;
        }

        const q = Array.isArray(gs.quests) ? gs.quests.find(x => x && x.id === 'first_steps') : null;
        const leaveQ = Array.isArray(gs.quests) ? gs.quests.find(x => x && x.id === 'leave_clearing') : null;
        const wood = typeof gs.getItemCount === 'function' ? gs.getItemCount('wood') : 0;
        const stone = typeof gs.getItemCount === 'function' ? gs.getItemCount('stone') : 0;
        const hasStaff = Boolean(
            (typeof gs._hasReinforcedStaff === 'function' && gs._hasReinforcedStaff()) ||
            (typeof gs.hasItem === 'function' && gs.hasItem('reinforced_staff', 1)) ||
            (gs.equipment && gs.equipment.weapon && gs.equipment.weapon.id === 'reinforced_staff')
        );
        const hasUsedSkill = Boolean(ws.hasUsedSkill);
        const stepIdx = q ? (q.stepIndex || 0) : 0;
        const curStep = (q && Array.isArray(q.steps)) ? q.steps[stepIdx] : null;
        const curStepId = curStep ? curStep.id : null;
        const isCueVisible = (id) => (typeof gs.isTutorialCueVisible === 'function' ? gs.isTutorialCueVisible(id) : true);

        // Auto-nettoyage des repères si le joueur a déjà progressé
        if ((this._mouseTutorialMoved || stepIdx >= 1 || hasStaff) && typeof gs.markTutorialCueDone === 'function') {
            this._mouseTutorialMoved = true;
            gs.markTutorialCueDone('move');
        }
        if (hasStaff && typeof gs.markTutorialCueDone === 'function') {
            gs.markTutorialCueDone('craft');
            gs.markTutorialCueDone('equip');
        }
        if ((hasUsedSkill || (gs.skillPoints || 0) === 0 || Boolean(ws.selectedTarget)) && typeof gs.markTutorialCueDone === 'function') {
            if (hasStaff) gs.markTutorialCueDone('skill_ready');
        }

        let cueId = null;
        let msg = '';
        if (!this._mouseTutorialMoved && isCueVisible('move')) {
            cueId = 'move';
            msg = 'Clic gauche : marcher (double-clic : courir)';
        } else if (q && q.status === 'active' && curStepId === 'talk_guide' && !this._mouseTutorialTalked && isCueVisible('talk_guide')) {
            cueId = 'talk_guide';
            msg = 'Clique sur Eldrin sur le sentier pour lui parler';
        } else if (q && q.status === 'active' && !hasStaff && (curStepId === 'explore_clearing' || curStepId === 'gather_materials') && !(wood >= 3 && stone >= 2) && isCueVisible('gather')) {
            cueId = 'gather';
            msg = `Clic souche/rocher : récolter (Bois ${Math.min(3, wood)}/3, Pierre ${Math.min(2, stone)}/2)`;
        } else if (!hasStaff && ((q && q.status === 'active' && curStepId === 'craft_reinforced_staff') || (wood >= 2 && stone >= 1)) && isCueVisible('craft')) {
            cueId = 'craft';
            msg = "Clique sur l'Établi central : forger Bâton renforcé";
        } else if (hasStaff && !hasUsedSkill && (gs.skillPoints || 0) > 0 && !ws.selectedTarget && isCueVisible('skill_ready')) {
            cueId = 'skill_ready';
            msg = 'Barre bas : sorts | [Tal.] : 1 pt | [H] : soin';
        } else if (q && q.status === 'active' && curStepId === 'defeat_trail_enemies' && isCueVisible('combat')) {
            cueId = 'combat';
            msg = 'Vieux Sentier : clic ennemi attaquer, clic D esquive';
        } else if (((q && q.status === 'active' && curStepId === 'inspect_clearing_stele') || (leaveQ && leaveQ.status === 'active')) && isCueVisible('stele_exit')) {
            cueId = 'stele_exit';
            msg = (leaveQ && leaveQ.status === 'active')
                ? "Suis le sentier à l'est vers le Village"
                : 'Examine la Stèle Runique au bout du Vieux Sentier';
        }

        if (!cueId || !msg) {
            hideCoach();
            return;
        }

        this._activeTutorialCueId = cueId;
        const stuckEmphasized = Boolean(ws._tutorialCueLevel >= 1);
        this.mouseTutorialPill.setText(msg);
        if (typeof this.mouseTutorialPill.setColor === 'function') {
            this.mouseTutorialPill.setColor(stuckEmphasized ? '#ffe37d' : '#e6d6b5');
        }
        const rawTextW = (this.mouseTutorialPill.width && this.mouseTutorialPill.width > 40)
            ? this.mouseTutorialPill.width
            : (msg.length * 7 + 16);
        const pillW = Math.max(160, Math.min(540, Math.round(rawTextW + 6)));
        const gap = 4;
        const dismissW = this.mouseTutorialDismissBtn ? 18 : 0;
        const hideAllW = this.mouseTutorialHideAllBtn ? 62 : 0;
        const totalW = pillW + (dismissW ? gap + dismissW : 0) + (hideAllW ? gap + hideAllW : 0);
        const clusterLeft = Math.max(12, Math.round(400 - totalW / 2));
        const pillCenterX = Math.round(clusterLeft + pillW / 2);
        const dismissX = clusterLeft + pillW + gap;
        const hideAllX = dismissX + dismissW + gap;

        if (this.mouseTutorialPillBg) {
            this.mouseTutorialPillBg.clear();
            this.mouseTutorialPillBg.fillStyle(0x1b1311, 0.94);
            if (typeof this.mouseTutorialPillBg.fillRoundedRect === 'function') {
                this.mouseTutorialPillBg.fillRoundedRect(clusterLeft, 494, pillW, 20, 4);
            } else {
                this.mouseTutorialPillBg.fillRect(clusterLeft, 494, pillW, 20);
            }
            this.mouseTutorialPillBg.lineStyle(1, stuckEmphasized ? 0xffe37d : 0xc9a24b, 0.88);
            if (typeof this.mouseTutorialPillBg.strokeRoundedRect === 'function') {
                this.mouseTutorialPillBg.strokeRoundedRect(clusterLeft, 494, pillW, 20, 4);
            } else {
                this.mouseTutorialPillBg.strokeRect(clusterLeft, 494, pillW, 20);
            }
            this.mouseTutorialPillBg.setVisible(true);
        }

        this.mouseTutorialPill.setPosition(pillCenterX, 504);
        this.mouseTutorialPill.setVisible(true);

        const positionTutorialBtn = (btn, targetX, btnW) => {
            if (!btn) return;
            if (btn.bg && typeof btn.bg.setPosition === 'function') btn.bg.setPosition(targetX, 0);
            const cx = targetX + Math.floor(btnW / 2);
            const cy = 495 + Math.floor(17 / 2);
            if (btn.text && typeof btn.text.setPosition === 'function') btn.text.setPosition(cx, cy);
            if (btn.hitZone && typeof btn.hitZone.setPosition === 'function') btn.hitZone.setPosition(cx, cy);
            if (btn.bounds) btn.bounds.x = targetX;
            if (typeof btn.setVisible === 'function') btn.setVisible(true);
        };
        positionTutorialBtn(this.mouseTutorialDismissBtn, dismissX, 18);
        positionTutorialBtn(this.mouseTutorialHideAllBtn, hideAllX, 62);
        this._tutorialChipBounds = { x: clusterLeft, w: totalW };
    }
}
