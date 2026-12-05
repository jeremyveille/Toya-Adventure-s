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
            ['battle_bg', 'monster_boss', 'toya_idle_8dir', 'toya_attack_sword'].forEach(k => {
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

    updateUIBars() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const potionQty = (gs && typeof gs.getItemCount === 'function') ? gs.getItemCount('potion') : 0;
        this.events.emit('UpdateStats', {
            php: this.playerHp, pmax: this.playerMaxHp,
            pmp: this.playerMp, pmaxMp: this.playerMaxMp || 50,
            ehp: this.enemyHp, emax: this.enemyMaxHp,
            potionQty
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
                    // Au moment d'impacter
                    this.enemySprite.setTint(0xff0000);
                    this._shakeCamera(100, 0.01);
                    const baseDmg = (window.gameState && typeof window.gameState.getEffectiveDamage === 'function')
                        ? window.gameState.getEffectiveDamage()
                        : ((window.gameState && window.gameState.player) ? window.gameState.player.damage : 20);
                    let dmg = baseDmg + Phaser.Math.Between(-5, 5);
                    this.enemyHp -= dmg;
                    this.showFloatingText(this.enemySprite.x, this.enemySprite.y - 50, `-${dmg}`, 0xffffff);
                    this.updateUIBars();
                    
                    this.time.delayedCall(200, () => {
                        if (this.isBossSliced) {
                            this.enemySprite.clearTint();
                        } else {
                            this.enemySprite.setTint(0xff00ff);
                        }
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
                
                // Effet visuel simple avec des formes géométriques
                for(let i=0; i<10; i++){
                    let spark = this.add.circle(650, 350, 20, 0x00ffff);
                    this.tweens.add({
                        targets: spark, x: 650 + Phaser.Math.Between(-100,100), y: 350 + Phaser.Math.Between(-100,100),
                        alpha: 0, scale: 0.1, duration: 800, onComplete: () => spark.destroy()
                    });
                }

                this.time.delayedCall(400, () => {
                     let dmg = 60 + Phaser.Math.Between(-10, 10);
                     this.enemyHp -= dmg;
                     this.showFloatingText(this.enemySprite.x, this.enemySprite.y - 50, `-${dmg}`, 0x00ffff);
                     this.updateUIBars();
                     this.enemySprite.setTintFill(0xffffff);
                     this._shakeCamera(300, 0.02);
                     this.time.delayedCall(200, () => {
                         if (this.isBossSliced) {
                             this.enemySprite.clearTint();
                         } else {
                             this.enemySprite.setTint(0xff00ff);
                         }
                     });
                     
                     this.time.delayedCall(1000, this.enemyTurn, [], this);
                });
            } else {
                this.events.emit('Message', `Plus assez de Magie !`);
                this.events.emit('EnableMenu'); // Redonne la main
            }
        } else if (action === 'heal') {
            if (this.playerMp >= 10) {
                this.playerMp -= 10;
                let healAmount = 40;
                this.playerHp = Phaser.Math.Clamp(this.playerHp + healAmount, 0, this.playerMaxHp);
                this.updateUIBars();
                
                this.events.emit('Message', `Soin de Lumière !`);
                
                // Effet visuel de soin
                for(let i=0; i<15; i++){
                    let spark = this.add.circle(150 + Phaser.Math.Between(-30,30), 350 + Phaser.Math.Between(0, 50), 10, 0x00ff00);
                    this.tweens.add({
                        targets: spark, y: spark.y - 100, alpha: 0, scale: 0.1, duration: 1000, onComplete: () => spark.destroy()
                    });
                }
                this.showFloatingText(150, 350, `+${healAmount}`, 0x00ff00);

                this.time.delayedCall(1500, this.enemyTurn, [], this);
            } else {
                this.events.emit('Message', `Plus assez de Magie !`);
                this.events.emit('EnableMenu');
            }
        } else if (action === 'defend') {
            this.isDefending = true;
            this.events.emit('Message', `Posture défensive !`);
            this.time.delayedCall(1000, this.enemyTurn, [], this);
        } else if (action === 'item' || action === 'potion') {
            if (window.gameState && typeof window.gameState.useItem === 'function') {
                const used = window.gameState.useItem('potion');
                if (used) {
                    this.playerHp = window.gameState.player.hp;
                    this.updateUIBars();
                    this.events.emit('Message', `Potion utilisée (+30 PV) !`);
                    for (let i = 0; i < 15; i++) {
                        let spark = this.add.circle(150 + Phaser.Math.Between(-30, 30), 350 + Phaser.Math.Between(0, 50), 10, 0x00ff00);
                        this.tweens.add({
                            targets: spark, y: spark.y - 100, alpha: 0, scale: 0.1, duration: 1000, onComplete: () => spark.destroy()
                        });
                    }
                    this.showFloatingText(150, 350, `+30`, 0x00ff00);
                    this.time.delayedCall(1500, this.enemyTurn, [], this);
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
        if(this.enemyHp <= 0) {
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

        this.events.emit('Message', `Le Gardien riposte !`);
        
        // Le boss attaque (grosse boule rouge)
        let nrg = this.add.circle(650, 350, 30, 0xff0000);
        this.tweens.add({
            targets: nrg, x: 150, duration: 400,
            onComplete: () => {
                nrg.destroy();
                this._shakeCamera(200, 0.02);
                this.playerSprite.setTint(0xff0000);
                this.time.delayedCall(200, () => this.playerSprite.clearTint());

                const effDef = (window.gameState && typeof window.gameState.getEffectiveDefense === 'function')
                    ? window.gameState.getEffectiveDefense()
                    : 0;
                let baseDmg = Math.max(1, 30 - effDef + Phaser.Math.Between(-5, 5));
                let dmg = this.isDefending ? Math.floor(baseDmg / 2) : baseDmg;
                this.isDefending = false;
                this.playerHp -= dmg;
                this.showFloatingText(this.playerSprite.x, this.playerSprite.y - 50, `-${dmg}`, 0xff0000);
                this.updateUIBars();

                if(this.playerHp <= 0) {
                    this.playerHp = 0;
                    this.updateUIBars();
                    this.events.emit('Message', `Vous êtes vaincu... Retour au village !`);
                    this.time.delayedCall(1800, () => {
                        this.playerHp = Math.max(1, Math.round(this.playerMaxHp * 0.5));
                        this.playerMp = Math.max(0, this.playerMaxMp || 50);
                        this.endBattle({ victory: false, defeated: true });
                    });
                } else {
                    // Redonne la main au joueur
                    this.time.delayedCall(1000, () => this.events.emit('EnableMenu'));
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
