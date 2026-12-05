class BattleScene extends Phaser.Scene {
    constructor() {
        super('BattleScene');
    }

    preload() {
        this.load.image('battle_bg', 'assets/ui/battle_bg.png');
        this.load.image('monster_boss', 'assets/monsters/boss_guardian.png');
        if (!this.textures || !this.textures.exists || !this.textures.exists('toya_idle_8dir')) {
            this.load.spritesheet('toya_idle_8dir', 'assets/characters/toya_idle_8dir.png', { frameWidth: 64, frameHeight: 96 });
        }
        if (!this.textures || !this.textures.exists || !this.textures.exists('toya_attack_sword')) {
            this.load.spritesheet('toya_attack_sword', 'assets/characters/toya_actions/toya_attack_sword.png', { frameWidth: 64, frameHeight: 96 });
        }
        if (!this.textures || !this.textures.exists || !this.textures.exists('toya_cast')) {
            this.load.spritesheet('toya_cast', 'assets/characters/toya_actions/toya_cast.png', { frameWidth: 64, frameHeight: 96 });
        }
        if (!this.textures || !this.textures.exists || !this.textures.exists('toya_block')) {
            this.load.spritesheet('toya_block', 'assets/characters/toya_actions/toya_block.png', { frameWidth: 64, frameHeight: 96 });
        }
        [
            ['vfx_slash', 'assets/effects/vfx_slash.png'],
            ['vfx_impact', 'assets/effects/vfx_impact.png'],
            ['vfx_magic', 'assets/effects/vfx_magic.png'],
            ['vfx_heal', 'assets/effects/vfx_heal.png'],
            ['vfx_fire', 'assets/effects/vfx_fire.png']
        ].forEach(([k, p]) => {
            if (!this.textures || !this.textures.exists || !this.textures.exists(k)) {
                this.load.spritesheet(k, p, { frameWidth: 64, frameHeight: 64 });
            }
        });
        if (!this.textures || !this.textures.exists || !this.textures.exists('hero')) {
            this.load.spritesheet('hero', 'assets/hero_spritesheet.png', { frameWidth: 341, frameHeight: 256 });
        }
    }

    create() {
        // Fond de combat pixel-art fantasy (800x600 plein écran, net nearest-neighbor)
        if (this.cameras && this.cameras.main) {
            this.cameras.main.roundPixels = true;
        }
        // Filtrage nearest-neighbor strict pour tous les sprites de combat
        if (this.textures && this.textures.list && typeof Phaser !== 'undefined' && Phaser.Textures && Phaser.Textures.FilterMode) {
            ['battle_bg', 'monster_boss', 'toya_idle_8dir', 'toya_attack_sword', 'toya_cast', 'toya_block', 'vfx_slash', 'vfx_impact', 'vfx_magic', 'vfx_heal', 'vfx_fire'].forEach(k => {
                const t = this.textures.list[k];
                if (t && typeof t.setFilter === 'function') t.setFilter(Phaser.Textures.FilterMode.NEAREST);
            });
        }
        this.bgImage = this.add.image(0, 0, 'battle_bg').setOrigin(0, 0);
        this.cameras.main.fadeIn(500, 255, 255, 255); // Le flash de transition

        // Ombres au sol pixel-art harmonisées sous Toya et le Gardien (alignées sur y=427)
        const arenaFootY = 427;
        if (this.add && typeof this.add.ellipse === 'function') {
            this.add.ellipse(150, arenaFootY, 96, 24, 0x1a1418, 0.42);
            this.add.ellipse(650, arenaFootY, 210, 40, 0x1a1418, 0.48);
        }

        // Joueur : Toya 64x96 (direction Est = ligne 6 * 4 cols = frame 24, échelle entière 2x = 128x192, pieds exacts sur y=427)
        const hasToyaBattle = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('toya_idle_8dir'));
        this.useToyaBattleSprite = hasToyaBattle;
        if (hasToyaBattle) {
            this.playerSprite = this.add.sprite(150, 350, 'toya_idle_8dir', 24);
            this.playerSprite.setOrigin(0.5, 0.55);
            this.playerSprite.setScale(2);
            if (this.anims && typeof this.anims.exists === 'function' && typeof this.playerSprite.play === 'function') {
                if (!this.anims.exists('battle-toya-idle-E') && typeof this.anims.create === 'function') {
                    this.anims.create({ key: 'battle-toya-idle-E', frames: this.anims.generateFrameNumbers('toya_idle_8dir', { start: 24, end: 27 }), frameRate: 5, repeat: -1 });
                }
                if (this.anims.exists('battle-toya-idle-E')) this.playerSprite.play('battle-toya-idle-E');
            }
        } else {
            this.playerSprite = this.add.sprite(150, 350, 'hero', 7);
            this.playerSprite.setOrigin(0.5, 0.5);
            this.playerSprite.setScale(0.8);
        }

        // Ennemi (Le boss) : 192x192 à échelle entière 2x (ou 1x) — 2x offre la même densité de pixels 2x2 que Toya !
        const hasBossTex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('monster_boss'));
        this.isBossSliced = hasBossTex;
        const bossTex = hasBossTex ? 'monster_boss' : 'enemy';
        this.enemySprite = this.add.sprite(650, 350, bossTex);
        if (hasBossTex) {
            this.enemySprite.setOrigin(0.5, 0.75);
            this.enemySprite.setScale(2);
        } else {
            this.enemySprite.setOrigin(0.5, 0.5);
            this.enemySprite.setScale(0.5);
            this.enemySprite.setTint(0xff00ff);
        }

        // Endormir le HUD d'exploration afin qu'il ne masque jamais l'interface de combat
        if (this.scene && typeof this.scene.sleep === 'function') {
            if (typeof this.scene.isActive !== 'function' || this.scene.isActive('HUDScene')) {
                this.scene.sleep('HUDScene');
            }
        }

        // Stats du combat
        let p = (window.gameState && window.gameState.player) ? window.gameState.player : { hp: 100, maxHp: 100, mp: 30, maxMp: 50, damage: 15 };
        this.playerHp = p.hp;
        this.playerMaxHp = p.maxHp || 100;
        this.playerMp = p.mp; // Points de magie
        this.playerMaxMp = p.maxMp || 50;
        this.enemyHp = 200;
        this.enemyMaxHp = 200;
        this.isDefending = false;
        this.bossPhase = 1;
        this.bossTurnCount = 0;
        this.bossCharged = false;
        this.bossIntent = '';

        // Émission initiale des stats vers l'UI
        this.time.delayedCall(10, () => {
            this.updateUIBars();
        });

        // Lancer la scène d'interface par-dessus !
        this.scene.launch('UIScene');
        this.events.emit('Message', `Le Gardien des Lieux attaque !`);

        // Bande originale adaptative : thème du Gardien / Boss
        this._battleVictory = false;
        this._victoryMusicPlayed = false;
        this._worldMusicResumed = false;
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.playMusic === 'function') {
            window.audioManager.playMusic('boss');
        }
        if (this.events && typeof this.events.once === 'function') {
            this.events.once('shutdown', this._onBattleShutdown, this);
        }
    }

    _onBattleShutdown() {
        if (this._battleVictory || this._worldMusicResumed) return;
        this._worldMusicResumed = true;
        const ws = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('WorldScene') : null;
        if (ws && typeof ws._syncWorldMusic === 'function') {
            ws._syncWorldMusic();
        }
    }

    _shakeCamera(duration, intensity) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const acc = gs && gs.accessibility ? gs.accessibility : null;
        const shakeEnabled = acc ? (acc.cameraShakeEnabled !== false) : true;
        const reducedMotion = Boolean(acc && acc.reducedMotion === true);
        if (shakeEnabled && !reducedMotion && this.cameras && this.cameras.main && typeof this.cameras.main.shake === 'function') {
            this.cameras.main.shake(duration, intensity);
        }
    }

    _spawnBattleVfx(texKey, x, y, scale = 1.6, durationMs = 360) {
        if (!this.add || !this.textures || typeof this.textures.exists !== 'function' || !this.textures.exists(texKey)) {
            return false;
        }
        const spr = this.add.sprite(x, y, texKey, 0);
        if (typeof spr.setScale === 'function') spr.setScale(scale);
        if (typeof spr.setDepth === 'function') spr.setDepth(20);
        const animKey = `battle-vfx-${texKey}`;
        if (this.anims && typeof this.anims.exists === 'function' && typeof spr.play === 'function') {
            if (!this.anims.exists(animKey) && typeof this.anims.create === 'function') {
                this.anims.create({
                    key: animKey,
                    frames: this.anims.generateFrameNumbers(texKey, { start: 0, end: 3 }),
                    frameRate: 14,
                    repeat: 0
                });
            }
            if (this.anims.exists(animKey)) spr.play(animKey);
        }
        if (this.time && typeof this.time.delayedCall === 'function') {
            this.time.delayedCall(durationMs, () => {
                if (spr && typeof spr.destroy === 'function') spr.destroy();
            });
        }
        return true;
    }

    _restoreBossVisualTint() {
        if (!this.enemySprite) return;
        if (!this.isBossSliced) {
            this.enemySprite.setTint(0xff00ff);
        } else if (this.bossCharged) {
            this.enemySprite.setTint(0xffcc66);
        } else if (this.bossPhase >= 2) {
            this.enemySprite.setTint(0xc8e6ff);
        } else {
            this.enemySprite.clearTint();
        }
    }

    updateUIBars() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const potionQty = (gs && typeof gs.getItemCount === 'function') ? gs.getItemCount('potion') : 0;
        this.events.emit('UpdateStats', {
            php: this.playerHp, pmax: this.playerMaxHp,
            pmp: this.playerMp, pmaxMp: this.playerMaxMp || 50,
            ehp: this.enemyHp, emax: this.enemyMaxHp,
            potionQty,
            bossPhase: this.bossPhase || 1,
            bossCharged: Boolean(this.bossCharged),
            bossIntent: this.bossIntent || ''
        });
    }

    // Fonction appelée par la scène UI quand on clique sur une action
    receivePlayerSelection(action) {
        if(action === 'attack') {
            this.events.emit('Message', `Attaque physique !`);
            const hasAttackTex = this.useToyaBattleSprite && this.textures && typeof this.textures.exists === 'function' && this.textures.exists('toya_attack_sword');
            if (hasAttackTex && typeof this.playerSprite.setTexture === 'function') {
                this.playerSprite.setTexture('toya_attack_sword', 14); // Frappe vers la droite (ligne 2 * 6 cols + 2)
                if (this.anims && typeof this.anims.exists === 'function' && typeof this.playerSprite.play === 'function') {
                    if (!this.anims.exists('battle-toya-slash-E') && typeof this.anims.create === 'function') {
                        this.anims.create({ key: 'battle-toya-slash-E', frames: this.anims.generateFrameNumbers('toya_attack_sword', { start: 12, end: 17 }), frameRate: 18, repeat: 0 });
                    }
                    if (this.anims.exists('battle-toya-slash-E')) this.playerSprite.play('battle-toya-slash-E');
                }
            }
            
            // Tween d'attaque : le perso saute vers l'avant !
            this.tweens.add({
                targets: this.playerSprite,
                x: 485,
                duration: 200,
                yoyo: true, // Revient à sa place
                onYoyo: () => {
                    // Au moment d'impacter : flash blanc hitstop + VFX slash/impact pixel-art
                    if (typeof this.enemySprite.setTintFill === 'function') {
                        this.enemySprite.setTintFill(0xffffff);
                    } else {
                        this.enemySprite.setTint(0xff0000);
                    }
                    this._spawnBattleVfx('vfx_slash', this.enemySprite.x - 42, this.enemySprite.y - 16, 2.0, 260);
                    this._spawnBattleVfx('vfx_impact', this.enemySprite.x - 18, this.enemySprite.y - 24, 1.8, 280);
                    this._shakeCamera(110, 0.011);
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('heavy_hit');
                    }
                    const baseDmg = (window.gameState && typeof window.gameState.getEffectiveDamage === 'function')
                        ? window.gameState.getEffectiveDamage()
                        : ((window.gameState && window.gameState.player) ? window.gameState.player.damage : 20);
                    let dmg = baseDmg + Phaser.Math.Between(-4, 6);
                    this.enemyHp = Math.max(0, this.enemyHp - dmg);
                    this.showFloatingText(this.enemySprite.x, this.enemySprite.y - 50, `-${dmg}`, 0xffe37d);
                    this.updateUIBars();

                    this.time.delayedCall(90, () => {
                        if (this.enemySprite) this.enemySprite.setTint(0xff4444);
                    });
                    this.time.delayedCall(220, () => {
                        this._restoreBossVisualTint();
                    });
                },
                onComplete: () => {
                    if (hasAttackTex && this.playerSprite && typeof this.playerSprite.setTexture === 'function') {
                        this.playerSprite.setTexture('toya_idle_8dir', 24);
                        if (this.anims && this.anims.exists && this.anims.exists('battle-toya-idle-E') && typeof this.playerSprite.play === 'function') {
                            this.playerSprite.play('battle-toya-idle-E');
                        }
                    }
                    this.time.delayedCall(1000, this.enemyTurn, [], this);
                }
            });

        } else if (action === 'magic') {
            if (this.playerMp >= 15) {
                this.playerMp -= 15;
                this.updateUIBars();
                this.events.emit('Message', `Magie Explosive !`);

                // Animation d'incantation Toya V3 (ligne 2 = Est, 8 frames)
                const hasCastTex = this.useToyaBattleSprite && this.textures && typeof this.textures.exists === 'function' && this.textures.exists('toya_cast');
                if (hasCastTex && typeof this.playerSprite.setTexture === 'function') {
                    this.playerSprite.setTexture('toya_cast', 16);
                    if (this.anims && typeof this.anims.exists === 'function' && typeof this.playerSprite.play === 'function') {
                        if (!this.anims.exists('battle-toya-cast-E') && typeof this.anims.create === 'function') {
                            this.anims.create({ key: 'battle-toya-cast-E', frames: this.anims.generateFrameNumbers('toya_cast', { start: 16, end: 23 }), frameRate: 14, repeat: 0 });
                        }
                        if (this.anims.exists('battle-toya-cast-E')) this.playerSprite.play('battle-toya-cast-E');
                    }
                }

                // Effet pixel-art vfx_magic (fallback cercles si texture absente)
                const usedPixelMagic = this._spawnBattleVfx('vfx_magic', 640, 325, 2.4, 480);
                if (!usedPixelMagic) {
                    for (let i = 0; i < 8; i++) {
                        let spark = this.add.circle(650, 350, 14, 0x00ffff);
                        this.tweens.add({
                            targets: spark, x: 650 + Phaser.Math.Between(-90, 90), y: 350 + Phaser.Math.Between(-90, 90),
                            alpha: 0, scale: 0.1, duration: 700, onComplete: () => spark.destroy()
                        });
                    }
                }

                this.time.delayedCall(400, () => {
                    let dmg = 58 + Phaser.Math.Between(-8, 10);
                    this.enemyHp = Math.max(0, this.enemyHp - dmg);
                    this.showFloatingText(this.enemySprite.x, this.enemySprite.y - 50, `-${dmg}`, 0x8be3f7);
                    this._spawnBattleVfx('vfx_impact', 645, 340, 2.0, 300);
                    this.updateUIBars();
                    if (typeof this.enemySprite.setTintFill === 'function') this.enemySprite.setTintFill(0xffffff);
                    this._shakeCamera(240, 0.016);
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('heavy_hit');
                    }
                    this.time.delayedCall(220, () => {
                        this._restoreBossVisualTint();
                        if (hasCastTex && this.playerSprite && typeof this.playerSprite.setTexture === 'function') {
                            this.playerSprite.setTexture('toya_idle_8dir', 24);
                            if (this.anims && this.anims.exists && this.anims.exists('battle-toya-idle-E') && typeof this.playerSprite.play === 'function') {
                                this.playerSprite.play('battle-toya-idle-E');
                            }
                        }
                    });

                    this.time.delayedCall(900, this.enemyTurn, [], this);
                });
            } else {
                this.events.emit('Message', `Plus assez de Magie !`);
                this.events.emit('EnableMenu'); // Redonne la main
            }
        } else if (action === 'heal') {
            if (this.playerMp >= 10) {
                this.playerMp -= 10;
                let healAmount = 42;
                this.playerHp = Phaser.Math.Clamp(this.playerHp + healAmount, 0, this.playerMaxHp);
                this.updateUIBars();

                this.events.emit('Message', `Soin de Lumière (+${healAmount} PV) !`);
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                    window.audioManager.play('collect');
                }
                const usedHeal = this._spawnBattleVfx('vfx_heal', 150, 355, 2.0, 520);
                if (!usedHeal) {
                    for (let i = 0; i < 10; i++) {
                        let spark = this.add.circle(150 + Phaser.Math.Between(-30, 30), 350 + Phaser.Math.Between(0, 50), 8, 0x8ae645);
                        this.tweens.add({
                            targets: spark, y: spark.y - 90, alpha: 0, scale: 0.1, duration: 850, onComplete: () => spark.destroy()
                        });
                    }
                }
                this.showFloatingText(150, 340, `+${healAmount}`, 0x8ae645);

                this.time.delayedCall(1100, this.enemyTurn, [], this);
            } else {
                this.events.emit('Message', `Plus assez de Magie !`);
                this.events.emit('EnableMenu');
            }
        } else if (action === 'defend') {
            this.isDefending = true;
            this.playerMp = Math.min(this.playerMaxMp || 50, this.playerMp + 6);
            this.updateUIBars();
            if (this.useToyaBattleSprite && this.textures && typeof this.textures.exists === 'function' && this.textures.exists('toya_block') && typeof this.playerSprite.setTexture === 'function') {
                this.playerSprite.setTexture('toya_block', 8); // Garde vers l'Est
            }
            this.events.emit('Message', this.bossCharged
                ? `Garde parfaite préparée (+6 PM) ! Prêt à contrer !`
                : `Posture défensive (+6 PM) !`);
            this.time.delayedCall(850, this.enemyTurn, [], this);
        } else if (action === 'item' || action === 'potion') {
            if (window.gameState && typeof window.gameState.useItem === 'function') {
                const used = window.gameState.useItem('potion');
                if (used) {
                    this.playerHp = window.gameState.player.hp;
                    this.updateUIBars();
                    this.events.emit('Message', `Potion utilisée (+30 PV) !`);
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('collect');
                    }
                    const usedHeal = this._spawnBattleVfx('vfx_heal', 150, 355, 1.8, 480);
                    if (!usedHeal) {
                        for (let i = 0; i < 10; i++) {
                            let spark = this.add.circle(150 + Phaser.Math.Between(-30, 30), 350 + Phaser.Math.Between(0, 50), 8, 0x8ae645);
                            this.tweens.add({
                                targets: spark, y: spark.y - 90, alpha: 0, scale: 0.1, duration: 850, onComplete: () => spark.destroy()
                            });
                        }
                    }
                    this.showFloatingText(150, 340, `+30`, 0x8ae645);
                    this.time.delayedCall(1100, this.enemyTurn, [], this);
                } else {
                    this.events.emit('Message', `Aucune Potion dans l'inventaire !`);
                    this.events.emit('EnableMenu');
                }
            } else {
                this.events.emit('Message', `Inventaire indisponible !`);
                this.events.emit('EnableMenu');
            }
        } else if (action === 'flee') {
            if (Math.random() > 0.5) {
                this.events.emit('Message', `Vous avez fui le combat !`);
                this.time.delayedCall(1500, this.endBattle, [], this);
            } else {
                this.events.emit('Message', `La fuite a échoué !`);
                this.time.delayedCall(1500, this.enemyTurn, [], this);
            }
        }
    }

    showFloatingText(x, y, message, color) {
        let txt = this.add.text(x, y, message, {
            fontSize: '24px', fontFamily: '"Press Start 2P", Courier', color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        });
        txt.setTint(color);
        txt.setOrigin(0.5);
        this.tweens.add({
            targets: txt,
            y: y - 50,
            alpha: 0,
            duration: 1000,
            onComplete: () => txt.destroy()
        });
    }

    enemyTurn() {
        if (this.enemyHp <= 0) {
            this._battleVictory = true;
            if (!this._victoryMusicPlayed) {
                this._victoryMusicPlayed = true;
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.playMusic === 'function') {
                    window.audioManager.playMusic('victory');
                }
            }
            this.events.emit('Message', `Le Gardien est vaincu !`);

            // Animation de mort du boss
            this.tweens.add({
                targets: this.enemySprite, alpha: 0, y: 400, duration: 1000,
                onComplete: () => this.time.delayedCall(1000, this.endBattle, [], this)
            });
            return;
        }

        // Passage en Phase 2 (Éveil du Gardien sous 50% PV)
        if (this.bossPhase === 1 && this.enemyHp <= this.enemyMaxHp * 0.5) {
            this.bossPhase = 2;
            this.bossCharged = true;
            this.bossIntent = 'CHARGE : Lame Sismique !';
            this.isDefending = false;
            this._restoreBossVisualTint();
            this._shakeCamera(220, 0.015);
            this._spawnBattleVfx('vfx_magic', 650, 330, 2.5, 500);
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('boss_charge');
            }
            this.updateUIBars();
            this.events.emit('Message', `PHASE 2 — Le Gardien brise son sceau et charge Lame Sismique ! [Défendre] conseillé !`);
            this.time.delayedCall(1400, () => this.events.emit('EnableMenu'));
            return;
        }

        this.bossTurnCount = (this.bossTurnCount || 0) + 1;

        // Pattern tactique : tous les 2 tours (hors charge en cours), le Gardien télégraphe une Lame Sismique
        if (!this.bossCharged && this.bossTurnCount % 2 === 0) {
            this.bossCharged = true;
            this.bossIntent = 'CHARGE : Lame Sismique !';
            this.isDefending = false;
            this._restoreBossVisualTint();
            this._spawnBattleVfx('vfx_magic', 645, 335, 2.0, 420);
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('boss_charge');
            }
            this.updateUIBars();
            this.events.emit('Message', `Le Gardien concentre une Lame Sismique ! Choisissez [Défendre] pour parer et contrer !`);
            this.time.delayedCall(1200, () => this.events.emit('EnableMenu'));
            return;
        }

        const wasCharged = Boolean(this.bossCharged);
        this.bossCharged = false;
        this.bossIntent = this.bossPhase >= 2 ? 'Phase 2 : Furie Runique' : '';
        this._restoreBossVisualTint();

        const attackLabel = wasCharged
            ? 'Le Gardien déchaîne LAME SISMIQUE !'
            : (this.bossPhase >= 2 ? 'Le Gardien lance Onde Tellurique !' : 'Le Gardien lance Frappe Runique !');
        this.events.emit('Message', attackLabel);

        const projTex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists(wasCharged ? 'vfx_fire' : 'vfx_magic'))
            ? (wasCharged ? 'vfx_fire' : 'vfx_magic')
            : null;
        let nrg = projTex
            ? this.add.sprite(610, 345, projTex, 0).setScale(wasCharged ? 2.2 : 1.5)
            : this.add.circle(610, 345, wasCharged ? 28 : 20, wasCharged ? 0xff7043 : 0x58c2e0);

        this.tweens.add({
            targets: nrg, x: 165, duration: wasCharged ? 360 : 420,
            onComplete: () => {
                if (nrg && typeof nrg.destroy === 'function') nrg.destroy();
                const effDef = (window.gameState && typeof window.gameState.getEffectiveDefense === 'function')
                    ? window.gameState.getEffectiveDefense()
                    : 0;
                const rawPower = wasCharged ? (this.bossPhase >= 2 ? 54 : 46) : (this.bossPhase >= 2 ? 34 : 28);
                let baseDmg = Math.max(1, rawPower - effDef + Phaser.Math.Between(-4, 4));
                const parriedHeavy = Boolean(wasCharged && this.isDefending);
                let dmg = parriedHeavy
                    ? Math.max(1, Math.floor(baseDmg * 0.3))
                    : (this.isDefending ? Math.max(1, Math.floor(baseDmg * 0.5)) : baseDmg);
                this.isDefending = false;

                if (this.useToyaBattleSprite && this.playerSprite && typeof this.playerSprite.setTexture === 'function') {
                    this.playerSprite.setTexture('toya_idle_8dir', 24);
                    if (this.anims && this.anims.exists && this.anims.exists('battle-toya-idle-E') && typeof this.playerSprite.play === 'function') {
                        this.playerSprite.play('battle-toya-idle-E');
                    }
                }

                this._shakeCamera(parriedHeavy ? 110 : (wasCharged ? 240 : 160), parriedHeavy ? 0.008 : (wasCharged ? 0.02 : 0.014));
                this._spawnBattleVfx('vfx_impact', 155, 350, parriedHeavy ? 1.4 : 1.9, 280);
                this.playerSprite.setTint(parriedHeavy ? 0xffe37d : 0xff0000);
                this.time.delayedCall(200, () => this.playerSprite.clearTint());

                this.playerHp = Math.max(0, this.playerHp - dmg);
                this.showFloatingText(this.playerSprite.x, this.playerSprite.y - 50, `-${dmg}`, parriedHeavy ? 0xffe37d : 0xff5252);

                if (parriedHeavy && this.playerHp > 0) {
                    // Parade parfaite : récupère +12 PM et riposte automatiquement sur le Gardien !
                    const counterDmg = 22;
                    this.playerMp = Math.min(this.playerMaxMp || 50, this.playerMp + 12);
                    this.enemyHp = Math.max(0, this.enemyHp - counterDmg);
                    this._spawnBattleVfx('vfx_slash', this.enemySprite.x - 36, this.enemySprite.y - 16, 2.0, 280);
                    this.showFloatingText(this.enemySprite.x, this.enemySprite.y - 60, `CONTRE -${counterDmg}!`, 0x8be3f7);
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('parry');
                    }
                    this.events.emit('Message', `PARADE PARFAITE ! +12 PM et Contre-Éclair (-${counterDmg} PV au Gardien) !`);
                } else if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                    window.audioManager.play('hurt');
                }
                this.updateUIBars();

                if (this.playerHp <= 0) {
                    this.playerHp = 0;
                    this.updateUIBars();
                    this.events.emit('Message', `Vous êtes vaincu... Retour au village !`);
                    this.time.delayedCall(1800, () => {
                        this.playerHp = Math.max(1, Math.round(this.playerMaxHp * 0.5));
                        this.playerMp = Math.max(0, this.playerMaxMp || 50);
                        this.endBattle({ victory: false, defeated: true });
                    });
                } else if (this.enemyHp <= 0) {
                    this.time.delayedCall(850, this.enemyTurn, [], this);
                } else {
                    // Redonne la main au joueur
                    this.time.delayedCall(950, () => this.events.emit('EnableMenu'));
                }
            }
        });
    }

    endBattle(outcome = {}) {
        const victory = this.enemyHp <= 0;
        this._battleVictory = victory;
        if (victory && !this._victoryMusicPlayed) {
            this._victoryMusicPlayed = true;
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.playMusic === 'function') {
                window.audioManager.playMusic('victory');
            }
        }
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (victory && gs) {
            if (typeof gs.addItem === 'function') {
                gs.addItem({
                    id: 'boss_trophy',
                    name: 'Trophée Ancien',
                    qty: 1,
                    iconKey: 'item_trophy'
                });
            }
            if (!gs.storyFlags) gs.storyFlags = {};
            gs.storyFlags.boss_guardian_defeated = true;
            if (typeof gs.completeQuestGoal === 'function') {
                gs.completeQuestGoal('defeat', 'boss_guardian');
            }
            if (gs.player) {
                gs.player.xp = (gs.player.xp || 0) + 150;
                gs.player.gold = (gs.player.gold || 0) + 80;
                if (typeof gs.checkLevelUp === 'function') {
                    while (gs.checkLevelUp()) {}
                }
            }
        }

        // Sauvegarder les HPs restants (toujours >= 1 en cas de défaite)
        if (gs && gs.player) {
            gs.player.hp = Math.max(1, Math.min(this.playerMaxHp || gs.player.maxHp || 100, this.playerHp));
            gs.player.mp = Math.max(0, Math.min(this.playerMaxMp || gs.player.maxMp || 50, this.playerMp));
            if (typeof gs.save === 'function') {
                gs.save();
            }
        }

        // Redonner le contrôle de la scène principale et réveiller le HUD d'exploration
        this.scene.stop('UIScene');
        this.scene.wake('WorldScene');
        const ws = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('WorldScene') : null;
        if (ws && typeof ws.onBossBattleEnd === 'function') {
            this._worldMusicResumed = true;
            ws.onBossBattleEnd({ victory, defeated: Boolean(outcome && outcome.defeated) });
        } else if (this.scene && typeof this.scene.wake === 'function') {
            this.scene.wake('HUDScene');
        }
        this.scene.stop();
    }
}
