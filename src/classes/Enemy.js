const ENEMY_AI_PROFILES = {
    slime: {
        role: 'charger', moveSpeed: 75, chargeSpeed: 165, telegraphMs: 420, lungeMs: 450,
        retreatMs: 300, retreatSpeed: 45, aggroRadius: 185, leashRadius: 280, chargeRadius: 180,
        contactDamage: 10, xp: 20, gold: 5
    },
    wolf: {
        role: 'flanker', moveSpeed: 118, chargeSpeed: 225, telegraphMs: 280, lungeMs: 320,
        retreatMs: 360, retreatSpeed: 88, aggroRadius: 235, leashRadius: 340, chargeRadius: 155,
        contactDamage: 12, xp: 28, gold: 8
    },
    boar: {
        role: 'juggernaut', moveSpeed: 74, chargeSpeed: 245, telegraphMs: 580, lungeMs: 540,
        retreatMs: 560, retreatSpeed: 0, aggroRadius: 220, leashRadius: 340, chargeRadius: 205,
        contactDamage: 15, xp: 34, gold: 10
    },
    skeleton: {
        role: 'duelist', moveSpeed: 92, chargeSpeed: 195, telegraphMs: 340, lungeMs: 340,
        retreatMs: 400, retreatSpeed: 55, aggroRadius: 215, leashRadius: 300, chargeRadius: 138,
        contactDamage: 14, xp: 35, gold: 12
    },
    golem: {
        role: 'juggernaut', moveSpeed: 56, chargeSpeed: 185, telegraphMs: 650, lungeMs: 480,
        retreatMs: 650, retreatSpeed: 0, aggroRadius: 200, leashRadius: 290, chargeRadius: 170,
        contactDamage: 18, xp: 50, gold: 18
    },
    shooter: {
        role: 'shooter', moveSpeed: 84, kiteRadius: 115, aggroRadius: 400, leashRadius: 450,
        shootCooldownMs: 2600, telegraphMs: 360, projectileSpeed: 250, projectileDamage: 11,
        contactDamage: 8, xp: 30, gold: 9
    },
    ancient_spirit: {
        role: 'shooter', moveSpeed: 70, kiteRadius: 125, aggroRadius: 340, leashRadius: 380,
        shootCooldownMs: 2700, telegraphMs: 400, projectileSpeed: 215, projectileDamage: 13,
        contactDamage: 10, xp: 40, gold: 14
    }
};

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

        // Enregistrement centralisé des 7 états d'animation monstre (idle, move/prowl, detect, telegraph, attack, recovery, hurt)
        this.animProfile = (typeof AnimationRegistry !== 'undefined' && typeof AnimationRegistry.getMonsterProfile === 'function')
            ? AnimationRegistry.getMonsterProfile(type)
            : { idleFps: 4, moveFps: 8, baseSpeed: 80 };
        this.animFsm = (typeof AnimationStateMachine !== 'undefined')
            ? new AnimationStateMachine('idle')
            : null;
        this._hasDetectedPlayer = false;
        this.isStunned = false;
        this._stunTimer = null;
        this._isCulled = false;
        this._phaseSeed = Math.abs(Math.floor((x || 0) * 0.13 + (y || 0) * 0.17));
        if (this._hasAnimSheet && scene && scene.anims && typeof scene.anims.exists === 'function') {
            if (typeof AnimationRegistry !== 'undefined' && typeof AnimationRegistry.ensureMonsterAnimations === 'function') {
                AnimationRegistry.ensureMonsterAnimations(scene, texture, type);
            } else {
                const idleAnimKey = `enemy-idle-${texture}`;
                if (!scene.anims.exists(idleAnimKey) && typeof scene.anims.create === 'function') {
                    scene.anims.create({
                        key: idleAnimKey,
                        frames: scene.anims.generateFrameNumbers(texture, { start: 0, end: 1 }),
                        frameRate: 3,
                        repeat: -1
                    });
                }
            }
            const idleAnimKey = `enemy-idle-${texture}`;
            if (scene.anims.exists(idleAnimKey)) {
                if (typeof this.play === 'function') {
                    this.play({ key: idleAnimKey, startFrame: this._phaseSeed % 2 });
                } else if (this.anims && typeof this.anims.play === 'function') {
                    this.anims.play({ key: idleAnimKey, startFrame: this._phaseSeed % 2 });
                }
                if (this.anims) this.anims.timeScale = 0.90 + ((this._phaseSeed % 5) * 0.05);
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

        // Profil d'IA comportementale par archétype d'ennemi
        const isShooter = (type === 'shooter' || type === 'goblin_shooter' || type === 'ancient_spirit');
        const profileKey = (type === 'goblin_shooter' || type === 'shooter')
            ? 'shooter'
            : (ENEMY_AI_PROFILES[type] ? type : 'slime');
        this.aiProfile = Object.assign({}, ENEMY_AI_PROFILES[profileKey]);
        this.aiRole = this.aiProfile.role;

        // Bornes d'aggro et de laisse (bounded aggro / leash AI)
        this.homeX = (typeof cfg.homeX === 'number' && Number.isFinite(cfg.homeX)) ? cfg.homeX : x;
        this.homeY = (typeof cfg.homeY === 'number' && Number.isFinite(cfg.homeY)) ? cfg.homeY : y;
        this.aggroRadius = (typeof cfg.aggroRadius === 'number' && Number.isFinite(cfg.aggroRadius)) ? cfg.aggroRadius : this.aiProfile.aggroRadius;
        this.leashRadius = (typeof cfg.leashRadius === 'number' && Number.isFinite(cfg.leashRadius)) ? cfg.leashRadius : this.aiProfile.leashRadius;
        this.chargeRadius = (typeof cfg.chargeRadius === 'number' && Number.isFinite(cfg.chargeRadius)) ? cfg.chargeRadius : (this.aiProfile.chargeRadius || 180);
        this.aiState = 'idle';
        this._flankSign = (Math.floor(x + y) % 2 === 0) ? 1 : -1;
        this._hitstopTimer = null;
        this._shootTelegraphTimer = null;

        this.contactDamage = (typeof cfg.contactDamage === 'number' && Number.isFinite(cfg.contactDamage)) ? cfg.contactDamage : (this.aiProfile.contactDamage || 10);
        this.projectileDamage = (typeof cfg.projectileDamage === 'number' && Number.isFinite(cfg.projectileDamage)) ? cfg.projectileDamage : (this.aiProfile.projectileDamage || 10);
        this.xpReward = (typeof cfg.xp === 'number' && Number.isFinite(cfg.xp)) ? cfg.xp : (this.aiProfile.xp || 20);
        this.goldReward = (typeof cfg.gold === 'number' && Number.isFinite(cfg.gold)) ? cfg.gold : (this.aiProfile.gold || 5);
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

        // Mouvement / patrouille active pour TOUS les ennemis non-boss (corrige l'IA figée des loups/sangliers)
        if (this.enemyType !== 'major') {
            this.moveEvent = scene.time.addEvent({
                delay: this.aiRole === 'flanker' ? 1400 : 2000,
                callback: this.randomWander,
                callbackScope: this,
                loop: true
            });
        }

        // Tir à distance pour les tirailleurs & esprits (tint cyan uniquement sur texture legacy 'enemy')
        if (isShooter) {
            if (texture === 'enemy') {
                this.setTint(0x00ffff);
            }
            this.shootEvent = scene.time.addEvent({
                delay: this.aiProfile.shootCooldownMs || 2800,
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
        const vx = (dx / dist) * speed;
        const vy = (dy / dist) * speed;
        this.setVelocity(vx, vy);
        if (Math.abs(vx) > 8 && typeof this.setFlipX === 'function') {
            this.setFlipX(vx < 0);
        }
    }

    _cancelCombatAction(fromScene = false) {
        if (this._telegraphTimer && typeof this._telegraphTimer.remove === 'function') {
            this._telegraphTimer.remove();
            this._telegraphTimer = null;
        }
        if (this._shootTelegraphTimer && typeof this._shootTelegraphTimer.remove === 'function') {
            this._shootTelegraphTimer.remove();
            this._shootTelegraphTimer = null;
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
            if ((this.enemyType === 'shooter' || this.enemyType === 'goblin_shooter') && this.texture && this.texture.key === 'enemy') {
                this.setTint(0x00ffff);
            }
            this._resumeIdleAnim();
        }
    }

    _playMonsterAnim(stateName, animSuffix, timeScale = 1.0, restart = false) {
        if (!this._hasAnimSheet || !this.scene || !this.scene.anims) return false;
        const texKey = this.texture && this.texture.key;
        if (!texKey) return false;
        const animKey = `enemy-${animSuffix}-${texKey}`;
        if (!this.scene.anims.exists(animKey)) return false;
        const cur = this.anims && this.anims.currentAnim;
        const curKey = typeof cur === 'string' ? cur : (cur && cur.key);
        const startFrameMap = { idle: 0, move: 4, detect: 1, telegraph: 2, attack: 3, recovery: 1, hurt: 5 };
        if (!restart && curKey === animKey && this.anims && this.anims.isPlaying) {
            if (this.anims) this.anims.timeScale = timeScale;
            return false;
        }
        if (this.anims) this.anims.timeScale = timeScale;
        if (typeof this.play === 'function') {
            this.play(animKey, !restart);
        } else if (this.anims && typeof this.anims.play === 'function') {
            this.anims.play(animKey, !restart);
        }
        if (typeof this.setFrame === 'function' && startFrameMap[animSuffix] !== undefined) {
            this.setFrame(startFrameMap[animSuffix]);
        }
        if (this.animFsm) {
            const nowMs = (this.scene.time && typeof this.scene.time.now === 'number') ? this.scene.time.now : 0;
            this.animFsm.transition(stateName, animKey, nowMs, { force: true, restart });
        }
        return true;
    }

    _resumeIdleAnim() {
        this._playMonsterAnim('idle', 'idle', 0.92 + ((this._phaseSeed % 5) * 0.04), false);
    }

    _setActionFrame(frameIdx) {
        if (!this._hasAnimSheet) return;
        if (frameIdx === 2 && this._playMonsterAnim('attack', 'telegraph', 1.0, true)) return;
        if (frameIdx === 3 && this._playMonsterAnim('attack', 'attack', 1.0, true)) return;
        if (frameIdx === 5 && this._playMonsterAnim('hurt', 'hurt', 1.0, true)) return;
        if (this.anims && typeof this.anims.stop === 'function') this.anims.stop();
        if (typeof this.setFrame === 'function') this.setFrame(frameIdx);
    }

    _triggerDetectAlert() {
        if (this._hasDetectedPlayer) return;
        this._hasDetectedPlayer = true;
        this._playMonsterAnim('action', 'detect', 1.0, true);
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reduced = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        if (!reduced && this.scene && this.scene.add && typeof this.scene.add.text === 'function' && !this.telegraphMarker) {
            const oy = Math.round((this.displayHeight || 64) * 0.90) + 18;
            const alertTxt = this.scene.add.text(this.x, this.y - oy, '!', {
                fontSize: '13px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#fff59d',
                stroke: '#1a1418',
                strokeThickness: 3
            });
            if (alertTxt && typeof alertTxt.setOrigin === 'function') alertTxt.setOrigin(0.5);
            if (alertTxt && typeof alertTxt.setDepth === 'function') alertTxt.setDepth(Math.floor(this.y) + 20);
            if (this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: alertTxt,
                    y: alertTxt.y - 10,
                    alpha: 0,
                    duration: 380,
                    ease: 'Cubic.easeOut',
                    onComplete: () => { if (alertTxt && typeof alertTxt.destroy === 'function') alertTxt.destroy(); }
                });
            } else if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(340, () => { if (alertTxt && typeof alertTxt.destroy === 'function') alertTxt.destroy(); });
            } else if (alertTxt && typeof alertTxt.destroy === 'function') {
                alertTxt.destroy();
            }
        }
    }

    updateAI(allowWander = false) {
        if (this.isDead || this.active === false || this.isFlashing || this.isStunned) return;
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
                if (!this._hasDetectedPlayer) {
                    this._triggerDetectAlert();
                }
                const role = this.aiRole || 'charger';
                if (role === 'shooter') {
                    // Tirailleur / Esprit : maintient ses distances (kiting) si Toya s'approche trop près
                    const kiteRadius = (this.aiProfile && this.aiProfile.kiteRadius) || 115;
                    if (distToPlayer < kiteRadius && distToPlayer > 0.001) {
                        this.aiState = 'kite';
                        const awayX = this.x - (dx / distToPlayer) * 80;
                        const awayY = this.y - (dy / distToPlayer) * 80;
                        this._steerToward(awayX, awayY, (this.aiProfile && this.aiProfile.moveSpeed) || 84);
                    } else {
                        this.aiState = 'aggro';
                        if (Math.abs(dx) > 6 && typeof this.setFlipX === 'function') {
                            this.setFlipX(dx < 0);
                        }
                        if (allowWander && distFromHome > 90) {
                            this._steerToward(this.homeX, this.homeY, 52);
                        } else if (allowWander) {
                            // Petit pas latéral de strafe pour rester vivant
                            const nx = -dy / Math.max(1, distToPlayer);
                            const ny = dx / Math.max(1, distToPlayer);
                            this.setVelocity(nx * 42 * this._flankSign, ny * 42 * this._flankSign);
                            this._flankSign = -this._flankSign;
                        }
                    }
                    return;
                }

                // Archétypes mêlée distincts : charger (Slime), flanker (Loup), juggernaut (Sanglier/Golem), duelist (Squelette)
                if (distToPlayer <= this.chargeRadius && distToPlayer > 0.001) {
                    if (allowWander || this.aiState === 'idle' || this.aiState === 'approach') {
                        this.startTelegraphedCharge(player.x, player.y);
                        return;
                    }
                } else {
                    this.aiState = 'approach';
                    const moveSpd = (this.aiProfile && this.aiProfile.moveSpeed) || 75;
                    if (role === 'flanker' && distToPlayer > 70) {
                        // Le loup approche en arc latéral pour contourner Toya
                        const nx = dx / distToPlayer;
                        const ny = dy / distToPlayer;
                        const perpX = -ny * this._flankSign * 0.42;
                        const perpY = nx * this._flankSign * 0.42;
                        const blendLen = Math.hypot(nx + perpX, ny + perpY) || 1;
                        const vx = ((nx + perpX) / blendLen) * moveSpd;
                        const vy = ((ny + perpY) / blendLen) * moveSpd;
                        this.setVelocity(vx, vy);
                        if (Math.abs(vx) > 8 && typeof this.setFlipX === 'function') this.setFlipX(vx < 0);
                    } else {
                        this._steerToward(player.x, player.y, moveSpd);
                    }
                    return;
                }
            }
        }

        // Hors portée d'aggro : retour doux vers le camp si trop éloigné, sinon patrouille locale
        this._hasDetectedPlayer = false;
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
        const prof = this.aiProfile || ENEMY_AI_PROFILES.slime;
        const isJuggernaut = this.aiRole === 'juggernaut';
        this.aiState = 'telegraph';
        this.isTelegraphing = true;
        this.isLunging = false;
        this.isRetreating = false;
        this.setVelocity(0, 0);
        if (typeof this.setFlipX === 'function' && Math.abs(targetX - this.x) > 4) {
            this.setFlipX(targetX < this.x);
        }
        this.setTint(isJuggernaut ? 0xff7043 : 0xffb74d); // Lueur ambre / rouge-braise d'anticipation
        this._setActionFrame(2); // Frame 2 = télégraphe / préparation d'attaque

        // Marqueur visuel "!" (ou "!!" pour charge lourde Sanglier/Golem) positionné au-dessus de la tête
        if (this.scene && this.scene.add && typeof this.scene.add.text === 'function') {
            const markerOffsetY = Math.round((this.displayHeight || 64) * 0.90) + 22;
            this.telegraphMarker = this.scene.add.text(this.x, this.y - markerOffsetY, isJuggernaut ? "!!" : "!", {
                fontSize: '16px',
                fontFamily: '"Press Start 2P", monospace',
                color: isJuggernaut ? '#ff8a65' : '#ffeb3b',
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

        // Nuage de poussière au sol pour le Sanglier / Golem qui gratte le sol avant sa charge
        if (isJuggernaut && this.scene && this.scene.textures && typeof this.scene.textures.exists === 'function' && this.scene.textures.exists('vfx_dust') && this.scene.add && typeof this.scene.add.sprite === 'function') {
            const dust = this.scene.add.sprite(Math.round(this.x), Math.round(this.y - 4), 'vfx_dust', 0);
            if (typeof dust.setDepth === 'function') dust.setDepth(Math.floor(this.y) + 2);
            if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(260, () => { if (dust && typeof dust.destroy === 'function') dust.destroy(); });
            } else if (typeof dust.destroy === 'function') {
                dust.destroy();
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
                const chargeSpd = prof.chargeSpeed || 165;
                const vec = new Phaser.Math.Vector2(dx, dy).normalize().scale(chargeSpd);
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
                    const retSpeed = (typeof prof.retreatSpeed === 'number') ? prof.retreatSpeed : 45;
                    if (!this.isFlashing) {
                        const player = this.scene && this.scene.player;
                        if (retSpeed > 0 && player && player.active !== false) {
                            const rdx = this.x - player.x;
                            const rdy = this.y - player.y;
                            const rdist = Math.hypot(rdx, rdy);
                            if (rdist > 0.001) {
                                this.setVelocity((rdx / rdist) * retSpeed, (rdy / rdist) * retSpeed);
                            } else {
                                this.setVelocity(0, 0);
                            }
                        } else {
                            // Essoufflement vulnérable après une charge lourde (Sanglier / Golem)
                            this.setVelocity(0, 0);
                        }
                    }
                    const finishRetreat = () => {
                        this._retreatTimer = null;
                        this.isRetreating = false;
                        this._flankSign = -this._flankSign;
                        if (this.active && !this.isDead) {
                            this.aiState = 'idle';
                            if (!this.isFlashing) this.setVelocity(0, 0);
                            this._resumeIdleAnim();
                        }
                    };
                    if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                        this._retreatTimer = this.scene.time.delayedCall(prof.retreatMs || 300, finishRetreat);
                    } else {
                        finishRetreat();
                    }
                };
                if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                    this._lungeTimer = this.scene.time.delayedCall(prof.lungeMs || 450, finishLunge);
                } else {
                    finishLunge();
                }
            } else {
                this.aiState = 'idle';
            }
        };

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            this._telegraphTimer = this.scene.time.delayedCall(prof.telegraphMs || 420, executeLunge);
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
        const cam = this.scene.cameras && this.scene.cameras.main;
        if (cam && cam.worldView && cam.worldView.width > 0) {
            const v = cam.worldView;
            const pad = 160;
            const onScreen = this.x >= v.x - pad && this.x <= v.x + v.width + pad &&
                this.y >= v.y - pad && this.y <= v.y + v.height + pad;
            if (!onScreen) {
                if (!this._isCulled) {
                    this._isCulled = true;
                    if (this.anims && typeof this.anims.pause === 'function') this.anims.pause();
                }
                return;
            } else if (this._isCulled) {
                this._isCulled = false;
                if (this.anims && typeof this.anims.resume === 'function') this.anims.resume();
            }
        }

        if (this._hasAnimSheet) {
            if (this.isDead) return;
            if (this.isFlashing || this.isStunned) {
                this._playMonsterAnim('hurt', 'hurt', 1.0, false);
                return;
            }
            if (this.isTelegraphing) {
                this._playMonsterAnim('attack', 'telegraph', 1.0, false);
                return;
            }
            if (this.isLunging) {
                this._playMonsterAnim('attack', 'attack', 1.0, false);
                return;
            }
            if (this.isRetreating) {
                this._playMonsterAnim('action', 'recovery', 1.0, false);
                return;
            }
            const vx = (this.body && this.body.velocity) ? this.body.velocity.x : 0;
            const vy = (this.body && this.body.velocity) ? this.body.velocity.y : 0;
            const speed = Math.hypot(vx, vy);
            if (speed > 8) {
                const refSpd = (this.animProfile && this.animProfile.baseSpeed) || 80;
                const ts = Math.max(0.65, Math.min(1.5, speed / refSpd));
                this._playMonsterAnim('move', 'move', ts, false);
            } else {
                this._resumeIdleAnim();
            }
            return;
        }

        const baseKey = this._baseTextureKey || (this.texture && this.texture.key) || null;
        if (!baseKey || baseKey.endsWith('_sheet')) return;
        this._baseTextureKey = baseKey;
        const sheetKey = `${baseKey}_sheet`;
        if (!this.scene.textures.exists(sheetKey)) return;
        if (typeof this.setTexture !== 'function') return;

        // Fallback si texture de base passée sans suffixe _sheet : bascule vers le spritesheet animé
        this._hasAnimSheet = true;
        const initFrame = this.isTelegraphing ? 2 : (this.isLunging ? 3 : ((this.isFlashing || this.isStunned) ? 5 : (Math.floor((time || 0) / 360) % 2)));
        this.setTexture(sheetKey, initFrame);
        if (typeof AnimationRegistry !== 'undefined' && typeof AnimationRegistry.ensureMonsterAnimations === 'function') {
            AnimationRegistry.ensureMonsterAnimations(this.scene, sheetKey, this.enemyType);
        }
        if (this.isTelegraphing) this._playMonsterAnim('attack', 'telegraph', 1.0, true);
        else if (this.isLunging) this._playMonsterAnim('attack', 'attack', 1.0, true);
        else if (this.isFlashing || this.isStunned) this._playMonsterAnim('hurt', 'hurt', 1.0, true);
        else {
            this._resumeIdleAnim();
            if (typeof this.setFrame === 'function') this.setFrame(initFrame);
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

        const projSpeed = (this.aiProfile && this.aiProfile.projectileSpeed) || 250;
        const vec = new Phaser.Math.Vector2(dx, dy).normalize().scale(projSpeed);
        if (Math.abs(dx) > 4 && typeof this.setFlipX === 'function') {
            this.setFlipX(dx < 0);
        }
        const isSpirit = this.enemyType === 'ancient_spirit';
        const hasFireVfx = Boolean(
            this.scene.textures && typeof this.scene.textures.exists === 'function' &&
            this.scene.textures.exists(isSpirit ? 'vfx_magic' : 'vfx_fire') &&
            typeof this.scene.add.sprite === 'function'
        );
        let bullet;
        if (hasFireVfx) {
            const vfxKey = isSpirit ? 'vfx_magic' : 'vfx_fire';
            bullet = this.scene.add.sprite(this.x, this.y - 24, vfxKey, 0);
            if (typeof bullet.setScale === 'function') bullet.setScale(0.75);
            if (this.scene.anims && typeof this.scene.anims.exists === 'function' && typeof bullet.play === 'function') {
                const animKey = `proj-${vfxKey}`;
                if (!this.scene.anims.exists(animKey) && typeof this.scene.anims.create === 'function') {
                    this.scene.anims.create({
                        key: animKey,
                        frames: this.scene.anims.generateFrameNumbers(vfxKey, { start: 0, end: 3 }),
                        frameRate: 14,
                        repeat: -1
                    });
                }
                if (this.scene.anims.exists(animKey)) bullet.play(animKey);
            }
        } else {
            bullet = this.scene.add.circle(this.x, this.y - 20, 8, isSpirit ? 0x64d8ff : 0xff6d24);
        }
        this.scene.physics.add.existing(bullet);
        if (bullet.body && typeof bullet.body.setSize === 'function') {
            bullet.body.setSize(16, 16);
        }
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

    takeDamage(amount, hitInfo = null) {
        if (this.isFlashing || this.isDead || this.active === false) return; // Invincibilité temporaire ou déjà mort

        const info = (hitInfo && typeof hitInfo === 'object') ? hitInfo : {};
        const isHeavy = Boolean(info.heavy);
        this.hp -= amount;
        this.isFlashing = true;

        // Effet de dégât + frame recoil (frame 5) + barre de vie + nombre de dégâts + étincelle d'impact + hitstop
        const gsDmg = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedDmg = Boolean(gsDmg && gsDmg.accessibility && gsDmg.accessibility.reducedMotion === true);
        const hitstopMs = (!reducedDmg && typeof info.hitstopMs === 'number' && info.hitstopMs > 0) ? info.hitstopMs : 0;

        if (hitstopMs > 0 && typeof this.setTintFill === 'function') {
            this.setTintFill(0xffffff); // Flash blanc d'impact pendant le hitstop
        } else {
            this.setTint(0xff0000);
        }
        this._setActionFrame(5);
        this._syncHealthBar();
        if (this.scene && this.scene.add && typeof this.scene.add.text === 'function' && amount > 0) {
            const dmgLabel = isHeavy ? `-${Math.round(amount)}!` : `-${Math.round(amount)}`;
            const dmgTxt = this.scene.add.text(this.x, this.y - Math.round((this.displayHeight || 64) * 0.72), dmgLabel, {
                fontSize: isHeavy ? '14px' : '12px',
                fontFamily: '"Press Start 2P", monospace',
                color: isHeavy ? '#ff9e40' : '#ffe37d',
                stroke: '#1a1418',
                strokeThickness: 3
            });
            if (dmgTxt && typeof dmgTxt.setOrigin === 'function') dmgTxt.setOrigin(0.5);
            if (dmgTxt && typeof dmgTxt.setDepth === 'function') dmgTxt.setDepth(9003);
            if (!reducedDmg && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: dmgTxt,
                    y: dmgTxt.y - (isHeavy ? 34 : 26),
                    alpha: 0,
                    duration: isHeavy ? 720 : 620,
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
            if (spark && isHeavy && typeof spark.setScale === 'function') spark.setScale(1.35);
            if (spark && spark.anims && typeof spark.play === 'function' && this.scene.anims.exists('fx-impact-hit')) {
                spark.play('fx-impact-hit');
            }
            if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(220, () => { if (spark && typeof spark.destroy === 'function') spark.destroy(); });
            } else if (spark && typeof spark.destroy === 'function') {
                spark.destroy();
            }
        }

        const applyKnockback = () => {
            if (!this.active || this.isDead) return;
            const kbForce = isHeavy ? 265 : 200;
            if (typeof info.dirX === 'number' && typeof info.dirY === 'number' && (Math.abs(info.dirX) > 0.01 || Math.abs(info.dirY) > 0.01)) {
                const len = Math.hypot(info.dirX, info.dirY) || 1;
                this.setVelocity((info.dirX / len) * kbForce, (info.dirY / len) * kbForce);
            } else if (this.scene && this.scene.player) {
                const dx = this.x - this.scene.player.x;
                const dy = this.y - this.scene.player.y;
                const vec = new Phaser.Math.Vector2(dx, dy).normalize().scale(kbForce);
                this.setVelocity(vec.x, vec.y);
            } else if (this.body && this.body.velocity) {
                this.setVelocity(-this.body.velocity.x * 2, -this.body.velocity.y * 2);
            }
        };

        applyKnockback();
        if (hitstopMs > 0 && this.hp > 0 && this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            this.isInHitstop = true;
            if (this.anims && typeof this.anims.pause === 'function') this.anims.pause();
            if (this._hitstopTimer && typeof this._hitstopTimer.remove === 'function') {
                this._hitstopTimer.remove();
            }
            this._hitstopTimer = this.scene.time.delayedCall(hitstopMs, () => {
                this._hitstopTimer = null;
                this.isInHitstop = false;
                if (this.active && !this.isDead) {
                    if (this.anims && typeof this.anims.resume === 'function') this.anims.resume();
                    this.clearTint();
                    this.setTint(0xff0000);
                }
            });
        }

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            if (this._hurtTintTimer && typeof this._hurtTintTimer.remove === 'function') {
                this._hurtTintTimer.remove();
            }
            this._hurtTintTimer = this.scene.time.delayedCall(300, () => {
                this._hurtTintTimer = null;
                if (this.active && !this.isDead) {
                    this.clearTint();
                    if ((this.enemyType === 'shooter' || this.enemyType === 'goblin_shooter') && this.texture && this.texture.key === 'enemy') {
                        this.setTint(0x00ffff);
                    }
                    this.isFlashing = false;
                    if (isHeavy && this.hp > 0) {
                        this.isStunned = true;
                        this.setVelocity(0, 0);
                        if (this._stunTimer && typeof this._stunTimer.remove === 'function') this._stunTimer.remove();
                        this._stunTimer = this.scene.time.delayedCall(260, () => {
                            this._stunTimer = null;
                            this.isStunned = false;
                            if (this.active && !this.isDead && !this.isTelegraphing && !this.isLunging) {
                                this._resumeIdleAnim();
                            }
                        });
                    } else if (!this.isTelegraphing && !this.isLunging) {
                        this._resumeIdleAnim();
                    }
                }
            });
        } else {
            this.isFlashing = false;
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

        // Gain XP et Gold proportionnels à l'archétype
        if (this.scene && gs && gs.player) {
            const xpGain = this.xpReward || 20;
            const goldGain = this.goldReward || 5;
            gs.player.xp += xpGain;
            gs.player.gold += goldGain;
            let leveledUp = false;
            if (typeof gs.checkLevelUp === 'function') {
                while (gs.checkLevelUp()) {
                    leveledUp = true;
                }
            }
            if (typeof gs.save === 'function') gs.save();

            // Textes flottants pour XP et Gold
            if (this.scene.add && typeof this.scene.add.text === 'function') {
                const xpText = this.scene.add.text(this.x, this.y - 40, `+${xpGain} XP\n+${goldGain} Gold`, { fontSize: '14px', fontFamily: '"Press Start 2P"', color: '#ffff00', align: 'center' });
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

        // Animation visuelle de mort (chute + dissipation pixel-art non bloquante) avant destruction immédiate
        if (!reducedMotion && this._hasAnimSheet && this.scene && this.scene.add && typeof this.scene.add.sprite === 'function' && this.texture && this.texture.key) {
            const ghost = this.scene.add.sprite(Math.round(this.x), Math.round(this.y), this.texture.key, 5);
            if (typeof ghost.setOrigin === 'function') ghost.setOrigin(0.5, 0.95);
            if (typeof ghost.setScale === 'function') ghost.setScale(this.scaleX || 1, this.scaleY || 1);
            if (typeof ghost.setFlipX === 'function') ghost.setFlipX(Boolean(this.flipX));
            if (typeof ghost.setDepth === 'function') ghost.setDepth(Math.floor(this.y));
            if (typeof ghost.setTint === 'function') ghost.setTint(0xff8a80);
            if (this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: ghost,
                    y: ghost.y + 8,
                    alpha: 0,
                    duration: 320,
                    ease: 'Cubic.easeIn',
                    onComplete: () => { if (ghost && typeof ghost.destroy === 'function') ghost.destroy(); }
                });
            } else if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(240, () => { if (ghost && typeof ghost.destroy === 'function') ghost.destroy(); });
            } else if (typeof ghost.destroy === 'function') {
                ghost.destroy();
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
        if (this._hitstopTimer && typeof this._hitstopTimer.remove === 'function') {
            this._hitstopTimer.remove();
            this._hitstopTimer = null;
        }
        if (this._stunTimer && typeof this._stunTimer.remove === 'function') {
            this._stunTimer.remove();
            this._stunTimer = null;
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
