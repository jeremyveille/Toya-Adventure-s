class Enemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture, type = 'minor', config = {}) {
        super(scene, x, y, texture);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        const cfg = (config && typeof config === 'object') ? config : {};

        // "minor" / "clearing_enemy" = Action RPG | "major" = Boss Tour-par-Tour
        this.enemyType = type;

        // Hitbox au sol indépendante des dimensions visuelles et échelle 1:1 pixel-art
        this._hasAnimSheet = Boolean(typeof texture === 'string' && texture.endsWith('_sheet'));
        if (texture === 'enemy') {
            this.setScale(0.12);
            this.body.setSize(300, 150);
            this.body.setOffset(362, 850);
        } else if (texture === 'monster_boss' || texture === 'monster_boss_sheet' || type === 'major') {
            // Boss 192x192 : empreinte au sol proportionnée aux pieds (y=182)
            this.setScale(1.0);
            this.body.setSize(84, 38);
            this.body.setOffset(54, 144);
        } else if (texture === 'monster_golem' || texture === 'monster_golem_sheet' || texture === 'monster_mini_boss' || texture === 'monster_mini_boss_sheet') {
            // Grands monstres 128x128 (y=121)
            this.setScale(1.0);
            this.body.setSize(54, 24);
            this.body.setOffset(37, 98);
        } else if (texture === 'monster_slime' || texture === 'monster_slime_sheet' || texture === 'monster_spider' || texture === 'monster_spider_sheet') {
            // Petites créatures 48x48 (y=45)
            this.setScale(1.0);
            this.body.setSize(24, 12);
            this.body.setOffset(12, 34);
        } else {
            // Monstres standards 96x96 (y=91)
            this.setScale(1.0);
            this.body.setSize(34, 16);
            this.body.setOffset(31, 75);
        }

        this.setOrigin(0.5, 0.95); // Ancrage 2.5D unifié au sol (aux pieds)
        this.setCollideWorldBounds(true);
        this.setImmovable(true);

        // Animation de respiration / déplacement (frames 0-1) si spritesheet 4 frames chargé
        if (this._hasAnimSheet && scene && scene.anims && typeof scene.anims.exists === 'function' && typeof this.play === 'function') {
            const idleAnimKey = `enemy-idle-${texture}`;
            if (!scene.anims.exists(idleAnimKey) && typeof scene.anims.create === 'function') {
                scene.anims.create({
                    key: idleAnimKey,
                    frames: scene.anims.generateFrameNumbers(texture, { start: 0, end: 1 }),
                    frameRate: 3,
                    repeat: -1
                });
            }
            if (scene.anims.exists(idleAnimKey)) {
                this.play(idleAnimKey);
            }
        }
        this._baseScale = (typeof this.scaleX === 'number' && this.scaleX > 0)
            ? this.scaleX
            : ((typeof this.scale === 'number' && this.scale > 0) ? this.scale : 1.0);

        this.hp = (typeof cfg.hp === 'number' && Number.isFinite(cfg.hp))
            ? cfg.hp
            : ((type === 'minor' || type === 'slime_charger' || type === 'clearing_enemy') ? 30 : 100);
        this.maxHp = Math.max(1, this.hp);
        this.hpBarGraphics = null;
        this.isFlashing = false;
        this.isDead = false;
        this.isTelegraphing = false;
        this.isLunging = false;
        this.isRetreating = false;
        this.telegraphMarker = null;

        // Bornes d'aggro et de laisse (bounded aggro / leash AI)
        this.homeX = (typeof cfg.homeX === 'number' && Number.isFinite(cfg.homeX)) ? cfg.homeX : x;
        this.homeY = (typeof cfg.homeY === 'number' && Number.isFinite(cfg.homeY)) ? cfg.homeY : y;
        const isShooter = (type === 'shooter' || type === 'goblin_shooter');
        this.aggroRadius = (typeof cfg.aggroRadius === 'number' && Number.isFinite(cfg.aggroRadius)) ? cfg.aggroRadius : (isShooter ? 400 : 180);
        this.leashRadius = (typeof cfg.leashRadius === 'number' && Number.isFinite(cfg.leashRadius)) ? cfg.leashRadius : (isShooter ? 450 : 280);
        this.chargeRadius = (typeof cfg.chargeRadius === 'number' && Number.isFinite(cfg.chargeRadius)) ? cfg.chargeRadius : 180;
        this.aiState = 'idle';

        this.contactDamage = (typeof cfg.contactDamage === 'number' && Number.isFinite(cfg.contactDamage)) ? cfg.contactDamage : 10;
        this.projectileDamage = (typeof cfg.projectileDamage === 'number' && Number.isFinite(cfg.projectileDamage)) ? cfg.projectileDamage : 10;
        this.enemyId = cfg.id || null;
        this.questTarget = cfg.questTarget || ((type === 'clearing_enemy' || (scene && scene.targetMapName === 'Clairiere' && type !== 'major')) ? 'clearing_enemy' : type);
        this.lootConfig = cfg.loot !== undefined
            ? cfg.loot
            : (type !== 'major' ? { itemId: 'fiber', name: 'Fibre sauvage', qty: 1, iconKey: 'item_fiber' } : null);

        this._telegraphTimer = null;
        this._lungeTimer = null;
        this._retreatTimer = null;
        this._hurtTintTimer = null;
        this._isDestroying = false;

        // Mouvement aléatoire / IA charger
        if (this.enemyType === 'minor' || this.enemyType === 'shooter' || this.enemyType === 'slime_charger' || this.enemyType === 'goblin_shooter' || this.enemyType === 'clearing_enemy') {
            this.moveEvent = scene.time.addEvent({
                delay: 2000,
                callback: this.randomWander,
                callbackScope: this,
                loop: true
            });
        }

        // Tir pour le shooter
        if (isShooter) {
            this.setTint(0x00ffff); // Cyan
            this.shootEvent = scene.time.addEvent({
                delay: 3000,
                callback: this.shootAtPlayer,
                callbackScope: this,
                loop: true
            });
        }
    }

    _steerToward(tx, ty, speed) {
        const dx = tx - this.x;
        const dy = ty - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.001) {
            this.setVelocity(0, 0);
            return;
        }
        this.setVelocity((dx / dist) * speed, (dy / dist) * speed);
    }

    _cancelCombatAction(fromScene = false) {
        if (this._telegraphTimer && typeof this._telegraphTimer.remove === 'function') {
            this._telegraphTimer.remove();
            this._telegraphTimer = null;
        }
        if (this._lungeTimer && typeof this._lungeTimer.remove === 'function') {
            this._lungeTimer.remove();
            this._lungeTimer = null;
        }
        if (this._retreatTimer && typeof this._retreatTimer.remove === 'function') {
            this._retreatTimer.remove();
            this._retreatTimer = null;
        }
        if (fromScene) {
            this.telegraphMarker = null;
        } else {
            this.clearTelegraphMarker();
        }
        this.isTelegraphing = false;
        this.isLunging = false;
        this.isRetreating = false;
        if (!fromScene && this.active && !this.isDead && !this.isFlashing) {
            this.clearTint();
            if (this.enemyType === 'shooter' || this.enemyType === 'goblin_shooter') {
                this.setTint(0x00ffff);
            }
            this._resumeIdleAnim();
        }
    }

    _resumeIdleAnim() {
        if (!this._hasAnimSheet || !this.scene || !this.scene.anims || typeof this.play !== 'function') return;
        const texKey = this.texture && this.texture.key;
        const idleAnimKey = texKey ? `enemy-idle-${texKey}` : null;
        if (idleAnimKey && this.scene.anims.exists(idleAnimKey)) {
            this.play(idleAnimKey, true);
        }
    }

    _setActionFrame(frameIdx) {
        if (!this._hasAnimSheet) return;
        if (this.anims && typeof this.anims.stop === 'function') this.anims.stop();
        if (typeof this.setFrame === 'function') this.setFrame(frameIdx);
    }

    updateAI(allowWander = false) {
        if (this.isDead || this.active === false || this.isFlashing) return;
        if (this.enemyType === 'major') return;

        const distFromHome = Math.hypot(this.x - this.homeX, this.y - this.homeY);
        this._syncHealthBar();
        const player = this.scene && this.scene.player;
        const isPlayerAlive = Boolean(
            player && player.active !== false &&
            (!window.gameState || !window.gameState.player || window.gameState.player.hp > 0) &&
            (player.hp === undefined || player.hp > 0)
        );
        const distPlayerToHome = isPlayerAlive ? Math.hypot(player.x - this.homeX, player.y - this.homeY) : Infinity;
        const chasingBeyondLeash = (this.aiState === 'approach' || this.aiState === 'telegraph' || this.aiState === 'lunge') &&
            isPlayerAlive && distPlayerToHome > this.leashRadius && distFromHome > 24;

        // Priorité absolue à la laisse (retour au point d'ancrage)
        if (distFromHome > this.leashRadius || chasingBeyondLeash) {
            this._cancelCombatAction();
            this.aiState = 'return';
            this._steerToward(this.homeX, this.homeY, 85);
            return;
        }

        if (this.isTelegraphing || this.isLunging || this.isRetreating) return;

        if (this.aiState === 'return') {
            if (distFromHome <= 16) {
                this.setVelocity(0, 0);
                this.aiState = 'idle';
            } else {
                this._steerToward(this.homeX, this.homeY, 85);
                return;
            }
        }

        if (isPlayerAlive) {
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const distToPlayer = Math.hypot(dx, dy);
            if (distToPlayer <= this.aggroRadius) {
                const isCharger = (this.enemyType === 'minor' || this.enemyType === 'slime_charger' || this.enemyType === 'clearing_enemy');
                if (isCharger) {
                    if (distToPlayer <= this.chargeRadius && distToPlayer > 0.001) {
                        if (allowWander || this.aiState === 'idle' || this.aiState === 'approach') {
                            this.startTelegraphedCharge(player.x, player.y);
                            return;
                        }
                    } else {
                        this.aiState = 'approach';
                        this._steerToward(player.x, player.y, 75);
                        return;
                    }
                } else {
                    this.aiState = 'aggro';
                    if (allowWander && distFromHome > 80) {
                        this._steerToward(this.homeX, this.homeY, 50);
                    }
                    return;
                }
            }
        }

        // Hors portée d'aggro : retour doux vers le camp si trop éloigné, sinon patrouille locale
        if (distFromHome > 80) {
            this.aiState = 'return';
            this._steerToward(this.homeX, this.homeY, 85);
            return;
        }

        this.aiState = 'idle';
        if (allowWander) {
            const directions = [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]];
            const dir = Phaser.Utils.Array.GetRandom(directions);
            this.setVelocity(dir[0] * 50, dir[1] * 50);
        }
    }

    randomWander() {
        if (this.isFlashing || this.isDead || this.isTelegraphing) return;
        this.updateAI(true);
    }

    /**
     * Phase d'anticipation lisible (télégraphe) avant l'attaque chargée de l'ennemi.
     */
    startTelegraphedCharge(targetX, targetY) {
        if (this.isDead || this.active === false || this.isTelegraphing) return;
        this.aiState = 'telegraph';
        this.isTelegraphing = true;
        this.isLunging = false;
        this.isRetreating = false;
        this.setVelocity(0, 0);
        this.setTint(0xffb74d); // Lueur ambre d'anticipation
        this._setActionFrame(2); // Frame 2 = télégraphe / préparation d'attaque

        // Marqueur visuel "!" positionné dynamiquement au-dessus de la tête de l'ennemi
        if (this.scene && this.scene.add && typeof this.scene.add.text === 'function') {
            const markerOffsetY = Math.round((this.displayHeight || 64) * 0.90) + 22;
            this.telegraphMarker = this.scene.add.text(this.x, this.y - markerOffsetY, "!", {
                fontSize: '16px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffeb3b',
                stroke: '#b71c1c',
                strokeThickness: 4
            });
            if (this.telegraphMarker && typeof this.telegraphMarker.setOrigin === 'function') {
                this.telegraphMarker.setOrigin(0.5);
            }
            if (this.telegraphMarker && typeof this.telegraphMarker.setDepth === 'function') {
                this.telegraphMarker.setDepth(Math.floor(this.y) + 20);
            }
        }

        const executeLunge = () => {
            this._telegraphTimer = null;
            this.clearTelegraphMarker();
            this.isTelegraphing = false;
            if (this.isDead || !this.active) return;
            if (!this.isFlashing) this.clearTint();

            const dx = targetX - this.x;
            const dy = targetY - this.y;
            if (dx * dx + dy * dy > 0.001) {
                const vec = new Phaser.Math.Vector2(dx, dy).normalize().scale(165);
                this.setVelocity(vec.x, vec.y);
                this.aiState = 'lunge';
                this.isLunging = true;
                this._setActionFrame(3); // Frame 3 = attaque / bond
                const finishLunge = () => {
                    this._lungeTimer = null;
                    this.isLunging = false;
                    if (!this.active || this.isDead) return;
                    this.aiState = 'retreat';
                    this.isRetreating = true;
                    if (!this.isFlashing) {
                        const player = this.scene && this.scene.player;
                        if (player && player.active !== false) {
                            const rdx = this.x - player.x;
                            const rdy = this.y - player.y;
                            const rdist = Math.hypot(rdx, rdy);
                            if (rdist > 0.001) {
                                this.setVelocity((rdx / rdist) * 45, (rdy / rdist) * 45);
                            } else {
                                this.setVelocity(0, 0);
                            }
                        } else {
                            this.setVelocity(0, 0);
                        }
                    }
                    const finishRetreat = () => {
                        this._retreatTimer = null;
                        this.isRetreating = false;
                        if (this.active && !this.isDead) {
                            this.aiState = 'idle';
                            if (!this.isFlashing) this.setVelocity(0, 0);
                            this._resumeIdleAnim();
                        }
                    };
                    if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                        this._retreatTimer = this.scene.time.delayedCall(300, finishRetreat);
                    } else {
                        finishRetreat();
                    }
                };
                if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                    this._lungeTimer = this.scene.time.delayedCall(450, finishLunge);
                } else {
                    finishLunge();
                }
            } else {
                this.aiState = 'idle';
            }
        };

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            this._telegraphTimer = this.scene.time.delayedCall(420, executeLunge);
        } else {
            executeLunge();
        }
    }

    clearTelegraphMarker() {
        if (this.telegraphMarker && typeof this.telegraphMarker.destroy === 'function') {
            this.telegraphMarker.destroy();
        }
        this.telegraphMarker = null;
    }

    _syncAnimationFrame(time = 0) {
        if (!this.scene || !this.scene.textures || typeof this.scene.textures.exists !== 'function') return;
        const baseKey = this._baseTextureKey || (this.texture && this.texture.key) || null;
        if (!baseKey || baseKey.endsWith('_sheet')) return;
        this._baseTextureKey = baseKey;
        const sheetKey = `${baseKey}_sheet`;
        if (!this.scene.textures.exists(sheetKey)) return;
        if (typeof this.setTexture !== 'function') return;

        // 4-frame SpriteKiln enemy sheet: 0=idle, 1=move/bob, 2=telegraph windup, 3=attack strike
        let frameIdx = 0;
        if (this.isTelegraphing) frameIdx = 2;
        else if (this.isLunging) frameIdx = 3;
        else frameIdx = (Math.floor((time || 0) / 360) % 2);

        if (this.texture.key !== sheetKey) {
            this.setTexture(sheetKey, frameIdx);
        } else if (typeof this.setFrame === 'function') {
            this.setFrame(frameIdx);
        }
    }

    preUpdate(time, delta) {
        if (typeof super.preUpdate === 'function') {
            super.preUpdate(time, delta);
        }
        // Depth sorting unifié 2.5D aux pieds
        this.setDepth(Math.floor(this.y));
        if (this.telegraphMarker && this.telegraphMarker.active) {
            const markerOffsetY = Math.round((this.displayHeight || 64) * 0.90) + 22;
            this.telegraphMarker.x = this.x;
            this.telegraphMarker.y = this.y - markerOffsetY;
            if (typeof this.telegraphMarker.setDepth === 'function') {
                this.telegraphMarker.setDepth(Math.floor(this.y) + 20);
            }
        }
        this.updateAI(false);
        this._syncAnimationFrame(time);
    }

    shootAtPlayer() {
        if (this.isDead || this.active === false || this.hp <= 0 || !this.scene || !this.scene.player) return;
        const player = this.scene.player;
        if (player.active === false) return;
        if (typeof window !== 'undefined' && window.gameState && window.gameState.player && window.gameState.player.hp <= 0) return;

        const dx = player.x - this.x;
        const dy = (player.y - 15) - (this.y - 20);
        const maxRange = (typeof this.aggroRadius === 'number' && Number.isFinite(this.aggroRadius)) ? this.aggroRadius : 400;

        // Tire seulement si dans le rayon d'aggro (400px par défaut)
        if (dx * dx + dy * dy > maxRange * maxRange) return;

        const vec = new Phaser.Math.Vector2(dx, dy).normalize().scale(250);
        const bullet = this.scene.add.circle(this.x, this.y - 20, 8, 0xff0000);
        this.scene.physics.add.existing(bullet);
        bullet.body.setVelocity(vec.x, vec.y);
        bullet.setDepth(Math.floor(this.y) + 10);
        bullet._projectileDamage = this.projectileDamage;

        this.scene.time.delayedCall(2000, () => {
            if (bullet && bullet.active) bullet.destroy();
        });

        const onBulletHitPlayer = (p, b) => {
            if (!b || !b.active || !p || p.active === false) return;
            const dmgVal = typeof b._projectileDamage === 'number' ? b._projectileDamage : this.projectileDamage;
            const sourceX = (typeof b.x === 'number') ? b.x : this.x;
            const sourceY = (typeof b.y === 'number') ? b.y : this.y;
            b.destroy();
            if (typeof p.takeDamage === 'function') {
                p.takeDamage(dmgVal, sourceX, sourceY);
            } else {
                const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
                if (gs && gs.player) {
                    gs.player.hp = Math.max(0, gs.player.hp - dmgVal);
                }
                const shakeEnabled = (gs && gs.accessibility) ? (gs.accessibility.cameraShakeEnabled !== false) : true;
                const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion);
                if (shakeEnabled && !reducedMotion && this.scene && this.scene.cameras && this.scene.cameras.main && typeof this.scene.cameras.main.shake === 'function') {
                    this.scene.cameras.main.shake(100, 0.01);
                }
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                    window.audioManager.play('hurt');
                }
                if (typeof p.setTint === 'function') p.setTint(0xff0000);
                if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                    this.scene.time.delayedCall(200, () => {
                        if (p && p.active && typeof p.clearTint === 'function') p.clearTint();
                    });
                }
            }
        };

        // Ajoute au groupe de projectiles pour collision avec les murs (initialisé dans WorldScene.create)
        if (this.scene.enemyBullets && typeof this.scene.enemyBullets.add === 'function') {
            this.scene.enemyBullets.add(bullet);
            if (bullet.body && typeof bullet.body.setVelocity === 'function') {
                bullet.body.setVelocity(vec.x, vec.y);
            }
        }
        const playerOverlap = this.scene.physics.add.overlap(this.scene.player, bullet, onBulletHitPlayer, null, this.scene);
        if (bullet && typeof bullet.once === 'function') {
            bullet.once('destroy', () => {
                if (playerOverlap && typeof playerOverlap.destroy === 'function') {
                    playerOverlap.destroy();
                }
            });
        }
    }

    takeDamage(amount) {
        if (this.isFlashing || this.isDead || this.active === false) return; // Invincibilité temporaire ou déjà mort

        this.hp -= amount;
        this.isFlashing = true;

        // Effet de dégat + frame recoil (frame 5 sur feuille 6 frames) + barre de vie + nombre de dégâts + étincelle d'impact
        this.setTint(0xff0000);
        this._setActionFrame(5);
        this._syncHealthBar();
        const gsDmg = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedDmg = Boolean(gsDmg && gsDmg.accessibility && gsDmg.accessibility.reducedMotion === true);
        if (this.scene && this.scene.add && typeof this.scene.add.text === 'function' && amount > 0) {
            const dmgTxt = this.scene.add.text(this.x, this.y - Math.round((this.displayHeight || 64) * 0.72), `-${Math.round(amount)}`, {
                fontSize: '12px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffe37d',
                stroke: '#1a1418',
                strokeThickness: 3
            });
            if (dmgTxt && typeof dmgTxt.setOrigin === 'function') dmgTxt.setOrigin(0.5);
            if (dmgTxt && typeof dmgTxt.setDepth === 'function') dmgTxt.setDepth(9003);
            if (!reducedDmg && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: dmgTxt,
                    y: dmgTxt.y - 26,
                    alpha: 0,
                    duration: 620,
                    ease: 'Cubic.easeOut',
                    onComplete: () => { if (dmgTxt && typeof dmgTxt.destroy === 'function') dmgTxt.destroy(); }
                });
            } else if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(450, () => { if (dmgTxt && typeof dmgTxt.destroy === 'function') dmgTxt.destroy(); });
            } else if (dmgTxt && typeof dmgTxt.destroy === 'function') {
                dmgTxt.destroy();
            }
        }
        if (!reducedDmg && this.scene && this.scene.textures && typeof this.scene.textures.exists === 'function' && this.scene.textures.exists('vfx_impact') && this.scene.add && typeof this.scene.add.sprite === 'function') {
            if (this.scene.anims && typeof this.scene.anims.exists === 'function' && !this.scene.anims.exists('fx-impact-hit') && typeof this.scene.anims.create === 'function') {
                this.scene.anims.create({
                    key: 'fx-impact-hit',
                    frames: this.scene.anims.generateFrameNumbers('vfx_impact', { start: 0, end: 3 }),
                    frameRate: 24,
                    repeat: 0
                });
            }
            const spark = this.scene.add.sprite(this.x, this.y - Math.round((this.displayHeight || 48) * 0.45), 'vfx_impact', 0);
            if (spark && typeof spark.setDepth === 'function') spark.setDepth(Math.floor(this.y) + 12);
            if (spark && spark.anims && typeof spark.play === 'function' && this.scene.anims.exists('fx-impact-hit')) {
                spark.play('fx-impact-hit');
            }
            if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(200, () => { if (spark && typeof spark.destroy === 'function') spark.destroy(); });
            } else if (spark && typeof spark.destroy === 'function') {
                spark.destroy();
            }
        }
        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            if (this._hurtTintTimer && typeof this._hurtTintTimer.remove === 'function') {
                this._hurtTintTimer.remove();
            }
            this._hurtTintTimer = this.scene.time.delayedCall(300, () => {
                this._hurtTintTimer = null;
                if (this.active && !this.isDead) {
                    this.clearTint();
                    if (this.enemyType === 'shooter' || this.enemyType === 'goblin_shooter') {
                        this.setTint(0x00ffff);
                    }
                    this.isFlashing = false;
                    if (!this.isTelegraphing && !this.isLunging) this._resumeIdleAnim();
                }
            });
        } else {
            this.isFlashing = false;
        }

        // Knockback (repousse en arrière depuis le joueur)
        if (this.scene && this.scene.player) {
            const dx = this.x - this.scene.player.x;
            const dy = this.y - this.scene.player.y;
            const vec = new Phaser.Math.Vector2(dx, dy).normalize().scale(200);
            this.setVelocity(vec.x, vec.y);
        } else if (this.body && this.body.velocity) {
            this.setVelocity(-this.body.velocity.x * 2, -this.body.velocity.y * 2);
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        if (!reducedMotion && this.hp > 0 && this.scene && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
            this.scene.tweens.add({
                targets: this,
                scale: { from: this._baseScale * 1.12, to: this._baseScale },
                alpha: { from: 0.75, to: 1 },
                duration: 120,
                ease: 'Sine.easeOut'
            });
        }

        if (this.hp <= 0) {
            this.die();
        }
    }

    die() {
        if (this.isDead) return;
        this.isDead = true;
        this._cancelCombatAction();

        if (this.moveEvent && typeof this.moveEvent.remove === 'function') {
            this.moveEvent.remove();
            this.moveEvent = null;
        }
        if (this.shootEvent && typeof this.shootEvent.remove === 'function') {
            this.shootEvent.remove();
            this.shootEvent = null;
        }
        if (this.shadow) {
            if (typeof this.shadow.destroy === 'function') this.shadow.destroy();
            this.shadow = null;
        }
        if (this.hpBarGraphics) {
            if (typeof this.hpBarGraphics.destroy === 'function') this.hpBarGraphics.destroy();
            this.hpBarGraphics = null;
        }
        if (this.scene && this.scene.events && typeof this.scene.events.emit === 'function') {
            this.scene.events.emit('EnemyDefeated', this, {
                enemyType: this.enemyType,
                questTarget: this.questTarget,
                enemyId: this.enemyId
            });
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);

        // Gain XP et Gold
        if (this.scene && gs && gs.player) {
            gs.player.xp += 20;
            gs.player.gold += 5;
            let leveledUp = false;
            if (typeof gs.checkLevelUp === 'function') {
                while (gs.checkLevelUp()) {
                    leveledUp = true;
                }
            }
            if (typeof gs.save === 'function') gs.save();

            // Textes flottants pour XP et Gold
            if (this.scene.add && typeof this.scene.add.text === 'function') {
                const xpText = this.scene.add.text(this.x, this.y - 40, "+20 XP\n+5 Gold", { fontSize: '14px', fontFamily: '"Press Start 2P"', color: '#ffff00', align: 'center' });
                if (xpText && typeof xpText.setOrigin === 'function') xpText.setOrigin(0.5);
                if (xpText && typeof xpText.setDepth === 'function') xpText.setDepth(9002);
                if (!reducedMotion && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                    this.scene.tweens.add({
                        targets: xpText,
                        y: this.y - 80,
                        alpha: 0,
                        duration: 1500,
                        onComplete: () => { if (xpText && typeof xpText.destroy === 'function') xpText.destroy(); }
                    });
                } else if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                    this.scene.time.delayedCall(1200, () => { if (xpText && typeof xpText.destroy === 'function') xpText.destroy(); });
                } else if (xpText && typeof xpText.destroy === 'function') {
                    xpText.destroy();
                }

                // Feedback Level Up
                if (leveledUp && this.scene.player) {
                    const lvlText = this.scene.add.text(this.scene.player.x, this.scene.player.y - 60, "LEVEL UP!", { fontSize: '20px', fontFamily: '"Press Start 2P"', color: '#00ff00', stroke: '#000', strokeThickness: 4 });
                    if (lvlText && typeof lvlText.setOrigin === 'function') lvlText.setOrigin(0.5);
                    if (lvlText && typeof lvlText.setDepth === 'function') lvlText.setDepth(9002);
                    if (!reducedMotion && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                        this.scene.tweens.add({
                            targets: lvlText,
                            y: this.scene.player.y - 110,
                            alpha: 0,
                            duration: 2500,
                            onComplete: () => { if (lvlText && typeof lvlText.destroy === 'function') lvlText.destroy(); }
                        });
                    } else if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                        this.scene.time.delayedCall(1500, () => { if (lvlText && typeof lvlText.destroy === 'function') lvlText.destroy(); });
                    }
                    if (!reducedMotion && this.scene.cameras && this.scene.cameras.main && typeof this.scene.cameras.main.flash === 'function') {
                        this.scene.cameras.main.flash(500, 255, 255, 255); // Flash blanc de niveau
                    }
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('levelup');
                    }
                }
            }
        }

        // Butin au sol (Pickup) pour les ennemis normaux
        const PickupClass = (typeof Pickup !== 'undefined')
            ? Pickup
            : ((typeof window !== 'undefined' && window.Pickup) ? window.Pickup : null);
        if (PickupClass && this.scene && this.lootConfig && this.enemyType !== 'major') {
            new PickupClass(this.scene, this.x, this.y, this.lootConfig);
        }

        // Petite explosion particule basique (respecte reducedMotion)
        if (!reducedMotion && this.scene && this.scene.add && typeof this.scene.add.rectangle === 'function') {
            for (let i = 0; i < 5; i++) {
                const p = this.scene.add.rectangle(this.x, this.y - 15, 10, 10, 0xff0000);
                if (p && typeof p.setDepth === 'function') p.setDepth(Math.floor(this.y) + 5);
                if (this.scene.physics && this.scene.physics.add && typeof this.scene.physics.add.existing === 'function') {
                    this.scene.physics.add.existing(p);
                }
                if (p && p.body && typeof p.body.setVelocity === 'function') {
                    p.body.setVelocity(Phaser.Math.Between(-100, 100), Phaser.Math.Between(-100, 100));
                }
                if (this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                    this.scene.tweens.add({
                        targets: p,
                        alpha: 0,
                        duration: 500,
                        onComplete: () => { if (p && typeof p.destroy === 'function') p.destroy(); }
                    });
                } else if (p && typeof p.destroy === 'function') {
                    p.destroy();
                }
            }
        }

        this.destroy();
    }

    destroy(fromScene) {
        if (this._isDestroying) return;
        this._isDestroying = true;
        this._cancelCombatAction(Boolean(fromScene));
        if (this._hurtTintTimer && typeof this._hurtTintTimer.remove === 'function') {
            this._hurtTintTimer.remove();
            this._hurtTintTimer = null;
        }
        if (this.moveEvent && typeof this.moveEvent.remove === 'function') {
            this.moveEvent.remove();
            this.moveEvent = null;
        }
        if (this.shootEvent && typeof this.shootEvent.remove === 'function') {
            this.shootEvent.remove();
            this.shootEvent = null;
        }
        if (this.shadow) {
            if (!fromScene && typeof this.shadow.destroy === 'function') this.shadow.destroy();
            this.shadow = null;
        }
        if (this.hpBarGraphics) {
            if (!fromScene && typeof this.hpBarGraphics.destroy === 'function') this.hpBarGraphics.destroy();
            this.hpBarGraphics = null;
        }
        if (typeof super.destroy === 'function') {
            super.destroy(fromScene);
        }
    }

    _syncHealthBar() {
        if (this.isDead || !this.active || this.enemyType === 'major' || this.hp >= this.maxHp || this.hp <= 0) {
            if (this.hpBarGraphics && typeof this.hpBarGraphics.clear === 'function') {
                this.hpBarGraphics.clear();
            }
            return;
        }
        if (!this.scene || !this.scene.add || typeof this.scene.add.graphics !== 'function') return;
        if (!this.hpBarGraphics) {
            this.hpBarGraphics = this.scene.add.graphics();
        }
        const g = this.hpBarGraphics;
        if (!g || typeof g.fillStyle !== 'function' || typeof g.fillRect !== 'function') return;
        if (typeof g.clear === 'function') g.clear();
        const barW = Math.max(26, Math.min(56, Math.round((this.displayWidth || 64) * 0.45)));
        const barH = 5;
        const bx = Math.round(this.x - barW / 2);
        const by = Math.round(this.y - (this.displayHeight || 64) * 0.88 - 8);
        const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));
        g.fillStyle(0x1a1418, 0.92);
        g.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
        g.fillStyle(0x4a1c1c, 1);
        g.fillRect(bx, by, barW, barH);
        g.fillStyle(ratio > 0.45 ? 0x62c44d : 0xe6533c, 1);
        g.fillRect(bx, by, Math.max(1, Math.round(barW * ratio)), barH);
        if (typeof g.setDepth === 'function') g.setDepth(Math.floor(this.y) + 18);
    }
}
