class UIScene extends Phaser.Scene {
    constructor() {
        super('UIScene');
    }

    create() {
        if (this.cameras && this.cameras.main) {
            this.cameras.main.roundPixels = true;
        }

        // Dessin du cadre bas (design system ThemeManager)
        this.graphics = this.add.graphics();
        this._drawFantasyBox = (g, x, y, w, h, alpha = 0.96) => {
            if (typeof window !== 'undefined' && window.themeManager && typeof window.themeManager.drawPanel === 'function') {
                window.themeManager.drawPanel(g, x, y, w, h, { alpha, rivets: true });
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
        this._drawFantasyBox(this.graphics, 10, 450, 780, 140, 0.96);
        if (typeof window !== 'undefined' && window.cursorManager && typeof window.cursorManager.setCursor === 'function') {
            window.cursorManager.attachCanvas(this);
            window.cursorManager.setCursor('normal');
        }
        if (typeof window !== 'undefined' && window.tooltipManager && typeof window.tooltipManager.attachScene === 'function') {
            window.tooltipManager.attachScene(this);
        }

        // Zone de message (police pixel-art harmonisée avec HUDScene, strictement au-dessus de la barre PV y=520)
        this.messageText = this.add.text(28, 464, "", {
            color: '#f5ead0',
            fontSize: '10px',
            fontFamily: '"Press Start 2P", monospace',
            wordWrap: { width: 365 },
            lineSpacing: 4,
            stroke: '#000',
            strokeThickness: 2
        });

        // Menu d'actions (2 colonnes x 3 lignes alignées à droite du cadre bas)
        this.menus = [];
        this.menuActions = ['attack', 'magic', 'defend', 'heal', 'potion', 'flee'];
        this.selectedIndex = 0;
        this.menuEnabled = true;
        const initPotions = (typeof window !== 'undefined' && window.gameState && typeof window.gameState.getItemCount === 'function')
            ? window.gameState.getItemCount('potion')
            : 0;
        this.createMenuItem(408, 470, "▸ Attaquer", 'attack', 0);
        this.createMenuItem(408, 506, "▸ Magie (15)", 'magic', 1);
        this.createMenuItem(408, 542, "▸ Défendre", 'defend', 2);
        this.createMenuItem(592, 470, "▸ Soin (10)", 'heal', 3);
        this.potionMenuItem = this.createMenuItem(592, 506, `▸ Potion (${initPotions})`, 'potion', 4);
        this.createMenuItem(592, 542, "▸ Fuir", 'flee', 5);
        this.updateSelectionHighlight();

        // Navigation clavier / manette centralisée via InputManager (touches conservées pour compatibilité)
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        if (im && typeof im.attachScene === 'function') {
            im.attachScene(this);
        }
        this.upKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
        this.downKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
        this.leftKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
        this.rightKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
        this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
        this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

        // Créer les graphiques pour les Barres de vie
        this.hpGraphics = this.add.graphics();
        this.barTexts = []; // Pour stocker et mettre à jour les textes des barres
        this.battleScene = this.scene.get('BattleScene');
        if (this.battleScene && this.battleScene.events) {
            this.battleScene.events.on('Message', this.updateMessage, this);
            this.battleScene.events.on('EnableMenu', this.enableMenu, this);
            this.battleScene.events.on('UpdateStats', this.drawBars, this);
        }
        if (this.events && typeof this.events.once === 'function') {
            this.events.once('shutdown', () => {
                if (this.battleScene && this.battleScene.events) {
                    this.battleScene.events.off('Message', this.updateMessage, this);
                    this.battleScene.events.off('EnableMenu', this.enableMenu, this);
                    this.battleScene.events.off('UpdateStats', this.drawBars, this);
                }
            });
        }
    }

    createMenuItem(x, y, text, id, index) {
        const battleHints = {
            attack: { title: 'Attaquer', lines: ['Frappe physique directe.', '0 PM — dégâts selon arme équipée.'] },
            magic: { title: 'Magie (15 PM)', lines: ['Déchaîne un sort puissant', 'qui perce la garde du Gardien.'] },
            defend: { title: 'Défendre', lines: ['Réduit fortement les dégâts.', 'Pare la Lame Sismique pour contrer !'] },
            heal: { title: 'Soin (10 PM)', lines: ['Restaure immédiatement vos PV', 'grâce à votre magie runique.'] },
            potion: { title: 'Potion de Soin', lines: ['Consomme une Potion du sac', 'pour récupérer +30 PV sans PM.'] },
            flee: { title: 'Fuir', lines: ['Se replie prudemment dans', 'le sanctuaire pour se préparer.'] }
        };
        let txt = this.add.text(x, y, text, {
            color: '#f0ead6',
            fontSize: '11px',
            fontFamily: '"Press Start 2P", monospace',
            stroke: '#000',
            strokeThickness: 2
        })
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
                this.selectAction(id);
            })
            .on('pointerover', (ptr) => {
                this.selectedIndex = index;
                this.updateSelectionHighlight();
                if (typeof window !== 'undefined' && window.tooltipManager && battleHints[id]) {
                    window.tooltipManager.show(ptr ? ptr.x : x, (ptr ? ptr.y : y) - 70, battleHints[id]);
                }
            })
            .on('pointerout', () => {
                this.updateSelectionHighlight();
                if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
            });
        
        this.menus.push(txt);
        return txt;
    }

    updateSelectionHighlight() {
        for (let i = 0; i < this.menus.length; i++) {
            if (this.menus[i] && typeof this.menus[i].setColor === 'function') {
                this.menus[i].setColor(i === this.selectedIndex ? '#ffd54f' : '#f0ead6');
            }
        }
    }

    update(time) {
        if (!this.menuEnabled) return;
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        if (im && typeof im.update === 'function') im.update(time);

        let moved = false;
        const nav = im ? im.getMenuNavigationJustPressed() : { x: 0, y: 0 };
        const navUp = nav.y < 0 || Boolean(im && typeof im.isKeyJustDown === 'function' && im.isKeyJustDown(this.upKey));
        const navDown = nav.y > 0 || Boolean(im && typeof im.isKeyJustDown === 'function' && im.isKeyJustDown(this.downKey));
        const navHoriz = nav.x !== 0 || Boolean(im && typeof im.isKeyJustDown === 'function' && (im.isKeyJustDown(this.leftKey) || im.isKeyJustDown(this.rightKey)));

        const total = this.menuActions.length;
        const rowsPerCol = 3;
        if (navUp) {
            const col = Math.floor(this.selectedIndex / rowsPerCol);
            const row = (this.selectedIndex % rowsPerCol + rowsPerCol - 1) % rowsPerCol;
            this.selectedIndex = col * rowsPerCol + row;
            moved = true;
        } else if (navDown) {
            const col = Math.floor(this.selectedIndex / rowsPerCol);
            const row = (this.selectedIndex % rowsPerCol + 1) % rowsPerCol;
            this.selectedIndex = col * rowsPerCol + row;
            moved = true;
        } else if (navHoriz) {
            this.selectedIndex = (this.selectedIndex + rowsPerCol) % total;
            moved = true;
        }
        if (moved) this.updateSelectionHighlight();

        const confirm = Boolean(im && (
            im.justDown('CONFIRM') ||
            (typeof im.isKeyJustDown === 'function' && (im.isKeyJustDown(this.enterKey) || im.isKeyJustDown(this.spaceKey)))
        ));
        if (confirm) {
            this.selectAction(this.menuActions[this.selectedIndex] || 'attack');
        }
    }

    drawBars(stats) {
        this.hpGraphics.clear();
        this.barTexts.forEach(t => t.destroy());
        this.barTexts = [];

        // Cadre bois sculpté & bronze doré en haut pour la barre de vie du Boss
        if (typeof this._drawFantasyBox === 'function') {
            this._drawFantasyBox(this.hpGraphics, 216, 10, 368, 48, 0.94);
        } else {
            this.hpGraphics.fillStyle(0x1e1513, 0.92);
            this.hpGraphics.lineStyle(2, 0xd4a438);
            this.hpGraphics.fillRoundedRect(216, 12, 368, 44, 6);
            this.hpGraphics.strokeRoundedRect(216, 12, 368, 44, 6);
        }

        const drawBar = (x, y, width, height, val, max, fillCol, hiCol, labelText, labelX, labelY) => {
            this.hpGraphics.fillStyle(0x1b2229);
            this.hpGraphics.fillRect(x, y, width, height);
            let percent = Phaser.Math.Clamp(val / Math.max(1, max), 0, 1);
            let fw = Math.floor(width * percent);
            if (fw > 0) {
                this.hpGraphics.fillStyle(fillCol);
                this.hpGraphics.fillRect(x, y, fw, height);
                this.hpGraphics.fillStyle(hiCol);
                this.hpGraphics.fillRect(x, y, fw, Math.max(3, Math.floor(height / 3)));
            }
            this.hpGraphics.lineStyle(2, 0xc9a24b);
            this.hpGraphics.strokeRect(x, y, width, height);

            let txt = this.add.text(labelX, labelY, `${labelText} ${Math.max(0, Math.ceil(val))}/${max}`, {
                fontSize: '9px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffffff',
                stroke: '#000',
                strokeThickness: 2
            });
            this.barTexts.push(txt);
        };

        // Joueur : PV & PM dans le cadre bas gauche
        drawBar(28, 520, 200, 15, stats.php, stats.pmax, 0x4caf50, 0x81c784, "PV", 238, 523);
        drawBar(28, 550, 200, 15, stats.pmp, stats.pmaxMp || 50, 0x2196f3, 0x64b5f6, "PM", 238, 553);
        if (this.potionMenuItem && typeof this.potionMenuItem.setText === 'function' && typeof stats.potionQty === 'number') {
            this.potionMenuItem.setText(`▸ Potion (${stats.potionQty})`);
        }

        // Boss PV centré en haut dans son cartouche doré (+ badge Phase 2 / Intention télégraphiée)
        const phaseTag = (stats.bossPhase && stats.bossPhase >= 2) ? ' [PH.2]' : '';
        const bossTitle = this.add.text(230, 18, `GARDIEN DES LIEUX${phaseTag}`, {
            fontSize: '9px',
            fontFamily: '"Press Start 2P", monospace',
            color: (stats.bossPhase && stats.bossPhase >= 2) ? '#8be3f7' : '#ffd54f',
            stroke: '#000',
            strokeThickness: 2
        });
        this.barTexts.push(bossTitle);
        drawBar(230, 34, 224, 14, stats.ehp, stats.emax, 0xe53935, 0xff7961, "PV", 464, 37);

        if (stats.bossIntent) {
            const intentTxt = this.add.text(400, 68, stats.bossIntent, {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: stats.bossCharged ? '#ffeb3b' : '#8be3f7',
                backgroundColor: '#161018dd',
                padding: { x: 8, y: 4 },
                stroke: '#000',
                strokeThickness: 2
            }).setOrigin(0.5, 0);
            this.barTexts.push(intentTxt);
        }
    }

    updateMessage(text) {
        this.messageText.setText(text);
        // Cacher temporairement les options pendant une animation
        this.menuEnabled = false;
        this.menus.forEach(m => m.setVisible(false));
    }

    enableMenu() {
        this.menuEnabled = true;
        this.menus.forEach(m => m.setVisible(true));
        this.updateSelectionHighlight();
        this.messageText.setText("À l'attaque !");
    }

    selectAction(action) {
        this.menuEnabled = false;
        this.menus.forEach(m => m.setVisible(false));
        this.battleScene.receivePlayerSelection(action);
    }
}
