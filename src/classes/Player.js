const TOYA_DIRS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
const TOYA_CARD4_TO_ROW = { down: 0, left: 1, right: 2, up: 3 };
const TOYA_EQUIP_TEXTURE_MAP = {
    sword_iron: 'equip_layer_sword_iron',
    sword_upgrade: 'equip_layer_sword_iron',
    hatchet: 'equip_layer_axe_woodcutter',
    axe_woodcutter: 'equip_layer_axe_woodcutter',
    pickaxe_miner: 'equip_layer_pickaxe_miner',
    bow_hunter: 'equip_layer_bow_hunter',
    reinforced_staff: 'equip_layer_staff_arcane',
    staff_arcane: 'equip_layer_staff_arcane',
    shield_oak: 'equip_layer_shield_oak',
    helmet_iron: 'equip_layer_helmet_iron',
    armor_leather: 'equip_layer_armor_leather',
    boots_traveler: 'equip_layer_boots_traveler',
    cape_crimson: 'equip_layer_cape_crimson',
    bag_adventurer: 'equip_layer_bag_adventurer',
    amulet_sun: 'equip_layer_amulet_sun'
};

class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture) {
        const hasSpriteKilnToya = Boolean(
            scene && scene.textures && typeof scene.textures.exists === 'function' &&
            scene.textures.exists('toya_walk_8dir')
        );

        super(scene, x, y, texture);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.useSpriteKilnToya = hasSpriteKilnToya && (texture === 'hero' || texture === 'toya_walk_8dir' || !texture);
        if (this.useSpriteKilnToya) {
            this.setScale(1.0); // Pixel-art natif 64x96 aligné 1:1 sur la grille orthogonale
            this.setOrigin(0.5, 0.95); // Point d'ancrage verrouillé aux pieds (y=91)
            this.body.setSize(22, 14);
            this.body.setOffset(21, 78);
        } else {
            this.setScale(0.21); // Proportions harmonisées avec les PNJ et décors 64px (~54px)
            this.setOrigin(0.5, 0.95); // Ancrage 2.5D au sol (aux pieds)
            // Hitbox 2.5D restreinte strictement à l'empreinte au sol des pieds (~18x10 px monde)
            this.body.setSize(86, 48);
            this.body.setOffset(115, 160);
        }
        this.setCollideWorldBounds(true);

        // Statistiques (synchronisées avec window.gameState.player si disponible)
        const gsPlayer = (typeof window !== 'undefined' && window.gameState && window.gameState.player) ? window.gameState.player : null;
        this.maxHp = (gsPlayer && typeof gsPlayer.maxHp === 'number' && gsPlayer.maxHp > 0) ? gsPlayer.maxHp : 100;
        this.hp = (gsPlayer && typeof gsPlayer.hp === 'number') ? Math.max(0, Math.min(this.maxHp, gsPlayer.hp)) : this.maxHp;
        this.maxMp = (gsPlayer && typeof gsPlayer.maxMp === 'number' && gsPlayer.maxMp > 0) ? gsPlayer.maxMp : 50;
        this.mp = (gsPlayer && typeof gsPlayer.mp === 'number') ? Math.max(0, Math.min(this.maxMp, gsPlayer.mp)) : this.maxMp;
        this.maxStamina = (gsPlayer && typeof gsPlayer.maxStamina === 'number' && gsPlayer.maxStamina > 0) ? gsPlayer.maxStamina : 100;
        this.stamina = (gsPlayer && typeof gsPlayer.stamina === 'number') ? Math.max(0, Math.min(this.maxStamina, gsPlayer.stamina)) : this.maxStamina;
        this._staminaExhausted = false;
        this._footstepAccumMs = 0;
        this.speed = 250;
        this.isAttacking = false;
        this.isDodging = false;
        this.canDodge = true;
        this.dodgeCost = 24;
        this.dodgeSpeed = 430;
        this.dodgeDurationMs = 240;
        this.dodgeCooldownMs = 520;
        this._dodgeDir = { x: 0, y: 1 };
        this._dodgeTimer = null;
        this._dodgeCooldownTimer = null;
        this.isInvulnerable = false;
        this._hurtInvulnActive = false;
        this.canAttack = true;
        this.attackWindowMs = 150;
        this.attackCooldownMs = 360;
        this.comboStep = 0;
        this.attackDamageMultiplier = 1.0;
        this.isHeavySwing = false;
        this.lastAttackDir = { x: 0, y: 1 };
        this._lastAttackEndAt = 0;
        this._comboResetWindowMs = 750;
        this._bufferedAction = null;
        this._bufferExpiresAt = 0;
        this._lungeUntil = 0;
        this._attackWindowTimer = null;
        this._attackCooldownTimer = null;
        this._hurtTintTimer = null;
        this._invulnTimer = null;
        this._actionAnimTimer = null;
        this._isPlayingActionAnim = false;
        this._knockbackUntil = 0;
        this._isSprintingNow = false;
        this.equipmentLayers = {};
        this.animController = (typeof CharacterAnimationController !== 'undefined')
            ? new CharacterAnimationController(this, { kind: 'player' })
            : null;

        // Navigation Click-to-Move (A* waypoints)
        this.movePath = [];
        this.moveTarget = null;
        this._autoSprint = false;
        this._stuckMs = 0;
        this._lastProgressPos = null;

        // Direction actuelle (4 cardinaux canoniques + 8 directions SpriteKiln)
        this.facing = 'down';
        this.facing8 = 'S';

        // Contrôles (ZQSD + Flèches, conservés pour compatibilité + InputManager multi-périphérique)
        this.cursors = scene.input.keyboard.createCursorKeys();
        this.keys = scene.input.keyboard.addKeys('Z,Q,S,D');
        this.spaceBar = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.shiftKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
        this.ctrlKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.CTRL);
        this.vKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.V);

        // Zone d'interaction (pour parler, ouvrir des coffres)
        this.interactionHitbox = scene.add.zone(0, 0, 40, 40);
        scene.physics.add.existing(this.interactionHitbox);

        // Création de l'arme (Zone de dégat invisible)
        this.weaponHitbox = scene.add.zone(0, 0, 80, 80);
        scene.physics.add.existing(this.weaponHitbox);
        this.weaponHitbox.body.setEnable(false); // Désactivée par défaut

        this.createAnimations();
        if (this.useSpriteKilnToya) {
            // Démarre immédiatement sur le sprite Toya 64x96 dès la frame 0 (évite tout flash du spritesheet legacy 341px)
            this._applyIdleFrame();
            this.body.setSize(22, 14);
            this.body.setOffset(21, 78);
        }
    }

    get facingDir() {
        return this.facing;
    }

    set facingDir(dir) {
        this.facing = dir;
    }

    setMovePath(waypoints, opts = {}) {
        if (!Array.isArray(waypoints) || waypoints.length === 0) {
            this.clearMovePath();
            return false;
        }
        this.movePath = waypoints.map(pt => ({ x: pt.x, y: pt.y }));
        this.moveTarget = Object.assign({}, this.movePath[this.movePath.length - 1]);
        this._autoSprint = Boolean(opts && opts.sprint);
        this._stuckMs = 0;
        this._lastProgressPos = { x: this.x, y: this.y };
        return true;
    }

    clearMovePath() {
        this.movePath = [];
        this.moveTarget = null;
        this._autoSprint = false;
        this._stuckMs = 0;
        this._lastProgressPos = null;
    }

    isFollowingPath() {
        return Array.isArray(this.movePath) && this.movePath.length > 0;
    }

    createAnimations() {
        const anims = this.scene.anims;
        const hasTex = (k) => Boolean(this.scene && this.scene.textures && typeof this.scene.textures.exists === 'function' && this.scene.textures.exists(k));

        if (this.useSpriteKilnToya) {
            if (typeof AnimationRegistry !== 'undefined' && typeof AnimationRegistry.ensureToyaAnimations === 'function') {
                AnimationRegistry.ensureToyaAnimations(this.scene);
                return;
            }
            // 8 directions : Idle (4 frames), Walk (6 frames), Run (6 frames)
            TOYA_DIRS_8.forEach((dir, row) => {
                if (hasTex('toya_idle_8dir') && !anims.exists(`toya-idle-${dir}`)) {
                    anims.create({
                        key: `toya-idle-${dir}`,
                        frames: anims.generateFrameNumbers('toya_idle_8dir', { start: row * 4, end: row * 4 + 3 }),
                        frameRate: 5,
                        repeat: -1
                    });
                }
                if (hasTex('toya_walk_8dir') && !anims.exists(`toya-walk-${dir}`)) {
                    anims.create({
                        key: `toya-walk-${dir}`,
                        frames: anims.generateFrameNumbers('toya_walk_8dir', { start: row * 6, end: row * 6 + 5 }),
                        frameRate: 10,
                        repeat: -1
                    });
                }
                if (hasTex('toya_run_8dir') && !anims.exists(`toya-run-${dir}`)) {
                    anims.create({
                        key: `toya-run-${dir}`,
                        frames: anims.generateFrameNumbers('toya_run_8dir', { start: row * 6, end: row * 6 + 5 }),
                        frameRate: 14,
                        repeat: -1
                    });
                }
            });

            // 17 animations d'action fluides (4 directions ou séquence dédiée)
            const dirActions = [
                { key: 'attack_sword', cols: 6, fps: 18 },
                { key: 'attack_heavy', cols: 8, fps: 16 },
                { key: 'cast', cols: 8, fps: 14 },
                { key: 'attack_ranged', cols: 6, fps: 14 },
                { key: 'dodge', cols: 6, fps: 16 },
                { key: 'block', cols: 4, fps: 10 },
                { key: 'hurt', cols: 4, fps: 12 },
                { key: 'harvest_wood', cols: 6, fps: 14 },
                { key: 'harvest_mine', cols: 6, fps: 14 },
                { key: 'harvest_herb', cols: 6, fps: 12 },
                { key: 'interact', cols: 4, fps: 10 },
                { key: 'tool', cols: 4, fps: 12 }
            ];
            dirActions.forEach(({ key, cols, fps }) => {
                const texKey = `toya_${key}`;
                if (!hasTex(texKey)) return;
                Object.entries(TOYA_CARD4_TO_ROW).forEach(([card, row]) => {
                    const animKey = `toya-${key}-${card}`;
                    if (!anims.exists(animKey)) {
                        anims.create({
                            key: animKey,
                            frames: anims.generateFrameNumbers(texKey, { start: row * cols, end: row * cols + cols - 1 }),
                            frameRate: fps,
                            repeat: 0
                        });
                    }
                });
            });
            [
                { key: 'death', cols: 8, fps: 10 },
                { key: 'craft', cols: 6, fps: 12 },
                { key: 'potion', cols: 4, fps: 10 },
                { key: 'fish', cols: 6, fps: 8 },
                { key: 'victory', cols: 6, fps: 10 }
            ].forEach(({ key, cols, fps }) => {
                const texKey = `toya_${key}`;
                if (hasTex(texKey) && !anims.exists(`toya-${key}`)) {
                    anims.create({
                        key: `toya-${key}`,
                        frames: anims.generateFrameNumbers(texKey, { start: 0, end: cols - 1 }),
                        frameRate: fps,
                        repeat: 0
                    });
                }
            });

            // Alias compatibles walk-*/attack-* pointant vers Toya 64x96
            if (!anims.exists('walk-down')) {
                anims.create({ key: 'walk-down', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 0, end: 5 }), frameRate: 10, repeat: -1 });
                anims.create({ key: 'walk-left', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 12, end: 17 }), frameRate: 10, repeat: -1 });
                anims.create({ key: 'walk-right', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 36, end: 41 }), frameRate: 10, repeat: -1 });
                anims.create({ key: 'walk-up', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 24, end: 29 }), frameRate: 10, repeat: -1 });
            }
            if (!anims.exists('attack-down')) {
                const atkTex = hasTex('toya_attack_sword') ? 'toya_attack_sword' : 'toya_walk_8dir';
                const cols = 6;
                Object.entries(TOYA_CARD4_TO_ROW).forEach(([card, row]) => {
                    const start = atkTex === 'toya_attack_sword' ? row * cols : (card === 'down' ? 0 : card === 'left' ? 12 : card === 'right' ? 36 : 24);
                    anims.create({ key: `attack-${card}`, frames: anims.generateFrameNumbers(atkTex, { start, end: start + cols - 1 }), frameRate: 18, repeat: 0 });
                });
            }
            return;
        }

        // Mode legacy / tests headless (3 colonnes, 4 lignes)
        if (!anims.exists('walk-down')) {
            anims.create({ key: 'walk-down', frames: anims.generateFrameNumbers(this.texture.key, { start: 0, end: 2 }), frameRate: 8, repeat: -1 });
            anims.create({ key: 'walk-left', frames: anims.generateFrameNumbers(this.texture.key, { start: 3, end: 5 }), frameRate: 8, repeat: -1 });
            anims.create({ key: 'walk-right', frames: anims.generateFrameNumbers(this.texture.key, { start: 6, end: 8 }), frameRate: 8, repeat: -1 });
            anims.create({ key: 'walk-up', frames: anims.generateFrameNumbers(this.texture.key, { start: 9, end: 11 }), frameRate: 8, repeat: -1 });
        }
        if (!anims.exists('attack-down')) {
            anims.create({ key: 'attack-down', frames: anims.generateFrameNumbers(this.texture.key, { start: 0, end: 2 }), frameRate: 16, repeat: 0 });
            anims.create({ key: 'attack-left', frames: anims.generateFrameNumbers(this.texture.key, { start: 3, end: 5 }), frameRate: 16, repeat: 0 });
            anims.create({ key: 'attack-right', frames: anims.generateFrameNumbers(this.texture.key, { start: 6, end: 8 }), frameRate: 16, repeat: 0 });
            anims.create({ key: 'attack-up', frames: anims.generateFrameNumbers(this.texture.key, { start: 9, end: 11 }), frameRate: 16, repeat: 0 });
        }
    }

    static resolveFacing8(vx, vy, fallback = 'S') {
        if (Math.abs(vx) < 1e-3 && Math.abs(vy) < 1e-3) return fallback;
        const angle = Math.atan2(vy, vx); // 0 = E, PI/2 = S, PI = W, -PI/2 = N
        const octant = Math.round(angle / (Math.PI / 4));
        const map = { 0: 'E', 1: 'SE', 2: 'S', 3: 'SW', 4: 'W', '-4': 'W', '-3': 'NW', '-2': 'N', '-1': 'NE' };
        return map[octant] || fallback;
    }

    static facing4To8(facing4) {
        if (facing4 === 'left') return 'W';
        if (facing4 === 'right') return 'E';
        if (facing4 === 'up') return 'N';
        return 'S';
    }

    playActionAnimation(actionName, durationMs = 260) {
        if (!this.useSpriteKilnToya || !this.anims || typeof this.anims.play !== 'function') return false;
        const dirKey = `toya-${actionName}-${this.facing}`;
        const singleKey = `toya-${actionName}`;
        const targetKey = this.scene.anims.exists(dirKey) ? dirKey : (this.scene.anims.exists(singleKey) ? singleKey : null);
        if (!targetKey) return false;
        const nowMs = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
            ? this.scene.time.now
            : Date.now();
        const stateName = actionName === 'death'
            ? 'death'
            : (actionName === 'hurt'
                ? 'hurt'
                : (actionName === 'dodge'
                    ? 'dodge'
                    : (actionName === 'interact' ? 'interact' : 'action')));
        this._isPlayingActionAnim = true;
        if (this.animController) {
            this.animController.playState(stateName, targetKey, nowMs, {
                restart: true,
                lockMs: durationMs,
                actionName,
                force: stateName === 'death' || stateName === 'hurt'
            });
        } else {
            this.anims.play(targetKey, true);
        }
        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            if (this._actionAnimTimer && typeof this._actionAnimTimer.remove === 'function') {
                this._actionAnimTimer.remove();
            }
            this._actionAnimTimer = this.scene.time.delayedCall(durationMs, () => {
                this._isPlayingActionAnim = false;
                if (this.animController && stateName !== 'death') {
                    this.animController.fsm.releaseLock(stateName);
                    this.animController._activeActionName = null;
                }
                if (this.active && !this.isAttacking && stateName !== 'death') this._applyIdleFrame();
            });
        } else {
            this._isPlayingActionAnim = false;
        }
        return true;
    }

    syncEquipmentLayers() {
        if (!this.useSpriteKilnToya || !this.scene || !this.scene.add || typeof this.scene.add.sprite !== 'function') return;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const equip = (gs && gs.equipment) ? gs.equipment : null;
        const hasTex = (k) => Boolean(this.scene.textures && typeof this.scene.textures.exists === 'function' && this.scene.textures.exists(k));
        const frameIdx = TOYA_CARD4_TO_ROW[this.facing] !== undefined ? TOYA_CARD4_TO_ROW[this.facing] : 0;

        const desired = {};
        if (equip) {
            Object.entries(equip).forEach(([slot, entry]) => {
                if (!entry || !entry.id) return;
                const texKey = TOYA_EQUIP_TEXTURE_MAP[entry.id];
                if (texKey && hasTex(texKey)) {
                    desired[slot] = texKey;
                }
            });
        }

        // Remove unequipped layers
        Object.keys(this.equipmentLayers).forEach(slot => {
            if (!desired[slot]) {
                const spr = this.equipmentLayers[slot];
                if (spr && typeof spr.destroy === 'function') spr.destroy();
                delete this.equipmentLayers[slot];
            }
        });

        // Create or update active equipment layers locked to Toya's foot anchor, Y-depth & live animation kinematics
        Object.entries(desired).forEach(([slot, texKey]) => {
            let spr = this.equipmentLayers[slot];
            if (!spr || spr.texture.key !== texKey) {
                if (spr && typeof spr.destroy === 'function') spr.destroy();
                spr = this.scene.add.sprite(this.x, this.y, texKey, frameIdx);
                spr.setOrigin(0.5, 0.95);
                this.equipmentLayers[slot] = spr;
            }
            const kin = this.animController
                ? this.animController.getEquipmentKinematics(slot, this.facing, this._isSprintingNow, this.lastAttackDir)
                : { dx: 0, dy: 0, rot: 0, alpha: this.alpha, hideWeapon: false };
            spr.setPosition(Math.round(this.x + kin.dx), Math.round(this.y + kin.dy));
            spr.setScale(this.scaleX, this.scaleY);
            if (typeof spr.setRotation === 'function') spr.setRotation(kin.rot);
            if (typeof spr.setAlpha === 'function') spr.setAlpha(kin.alpha);
            if (typeof spr.setFrame === 'function') spr.setFrame(frameIdx);
            const isBackLayer = (slot === 'back' || slot === 'bag');
            const depthDelta = isBackLayer
                ? (this.facing === 'up' ? 0.15 : -0.15)
                : (slot === 'weapon' || slot === 'tool' ? 0.35 : 0.25);
            const baseDepth = Math.floor(this.y);
            spr.setDepth(baseDepth + depthDelta);
            spr.setVisible(this.visible && this.active && !kin.hideWeapon);
        });
    }

    _applyIdleFrame() {
        if (this.useSpriteKilnToya) {
            const idleAnim = `toya-idle-${this.facing8 || Player.facing4To8(this.facing)}`;
            if (this.animController) {
                const nowMs = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
                    ? this.scene.time.now
                    : Date.now();
                this.animController.playState('idle', idleAnim, nowMs, { timeScale: 1.0 });
                return;
            }
            if (this.anims && this.scene && this.scene.anims && this.scene.anims.exists(idleAnim)) {
                this.anims.play(idleAnim, true);
                return;
            }
            if (typeof this.setFrame === 'function') {
                const idx8 = Math.max(0, TOYA_DIRS_8.indexOf(this.facing8 || Player.facing4To8(this.facing)));
                this.setFrame(idx8 * 4);
            }
            return;
        }
        if (typeof this.setFrame !== 'function') return;
        if (this.facing === 'down') this.setFrame(1);
        else if (this.facing === 'left') this.setFrame(4);
        else if (this.facing === 'right') this.setFrame(7);
        else if (this.facing === 'up') this.setFrame(10);
    }

    _updateInteractionHitbox() {
        if (!this.interactionHitbox) return;
        const offset = 35;
        this.interactionHitbox.x = this.x + (this.facing === 'right' ? offset : this.facing === 'left' ? -offset : 0);
        this.interactionHitbox.y = (this.y - 12) + (this.facing === 'down' ? offset : this.facing === 'up' ? -offset : 0);
    }

    faceToward(targetX, targetY) {
        if (typeof targetX !== 'number' || typeof targetY !== 'number' || !Number.isFinite(targetX) || !Number.isFinite(targetY)) {
            return this.facing;
        }
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
            return this.facing;
        }
        if (Math.abs(dx) >= Math.abs(dy)) {
            this.facing = dx >= 0 ? 'right' : 'left';
        } else {
            this.facing = dy >= 0 ? 'down' : 'up';
        }
        this.facing8 = Player.resolveFacing8(dx, dy, Player.facing4To8(this.facing));
        if (!this.isAttacking && !this._isPlayingActionAnim && (!this.anims || !this.anims.isPlaying)) {
            this._applyIdleFrame();
        }
        this._updateInteractionHitbox();
        return this.facing;
    }

    update(deltaMs = 16) {
        // Garde 2.5D : bloque les mouvements pendant les dialogues ou la mort
        if (!this.active) {
            this.setVelocity(0);
            return;
        }

        const dtSec = Math.min(0.1, Math.max(0.001, (typeof deltaMs === 'number' && Number.isFinite(deltaMs) ? deltaMs : 16) / 1000));
        const nowMs = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
            ? this.scene.time.now
            : Date.now();
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;

        // Détection esquive (Ctrl / V / Manette B-Rond) — autorisée même en fin d'attaque (annulation fluide)
        const dodgeJustPressed = Boolean(
            Phaser.Input.Keyboard.JustDown(this.ctrlKey) ||
            Phaser.Input.Keyboard.JustDown(this.vKey) ||
            (im && typeof im.justDown === 'function' && im.justDown('DODGE'))
        );

        // Pendant une roulade / esquive active : maintient la vélocité d'esquive et la mise à jour profondeur
        if (this.isDodging) {
            this.setVelocity(this._dodgeDir.x * this.dodgeSpeed, this._dodgeDir.y * this.dodgeSpeed);
            this._updateInteractionHitbox();
            this.setDepth(Math.floor(this.y));
            this.syncEquipmentLayers();
            // Input buffering : mémoriser une attaque pressée pendant les dernières frames d'esquive
            const bufAtk = Phaser.Input.Keyboard.JustDown(this.spaceBar) || Boolean(im && im.justDown('ATTACK'));
            if (bufAtk) {
                this._bufferedAction = { type: 'attack', aimDir: null };
                this._bufferExpiresAt = nowMs + 160;
            }
            return;
        }

        if (this.isAttacking) {
            if (dodgeJustPressed && this.canDodge && this.stamina >= this.dodgeCost) {
                if (this.performDodge()) return;
            }
            // Conserve le micro-élan avant de 65ms au début du coup, puis stabilise Toya
            if (!this._lungeUntil || nowMs >= this._lungeUntil) {
                this.setVelocity(0);
            }
            // Maintient la hitbox d'arme synchronisée avec le déplacement de Toya pendant l'élan
            if (this.weaponHitbox && this.lastAttackDir) {
                const atkOff = this.isHeavySwing ? 44 : 38;
                this.weaponHitbox.x = this.x + this.lastAttackDir.x * atkOff;
                this.weaponHitbox.y = (this.y - 12) + this.lastAttackDir.y * atkOff;
            }
            // Input buffering pour enchaîner le combo de façon fluide
            const bufAtk = Phaser.Input.Keyboard.JustDown(this.spaceBar) || Boolean(im && im.justDown('ATTACK'));
            if (bufAtk) {
                this._bufferedAction = { type: 'attack', aimDir: null };
                this._bufferExpiresAt = nowMs + 150;
            }
            this.setDepth(Math.floor(this.y));
            this.syncEquipmentLayers();
            return;
        }

        // Laisser le recul (knockback) s'exprimer sur une courte fenêtre (~140ms) sans l'écraser dès la frame suivante
        if (this._knockbackUntil && nowMs < this._knockbackUntil) {
            this._updateInteractionHitbox();
            this.setDepth(Math.floor(this.y));
            this.syncEquipmentLayers();
            return;
        }
        this._knockbackUntil = 0;

        // Déclenche une action mise en buffer dès que Toya redevient disponible
        if (this._bufferedAction && nowMs <= this._bufferExpiresAt) {
            const pending = this._bufferedAction;
            if (pending.type === 'attack' && this.canAttack) {
                this._bufferedAction = null;
                this.performActionAttack(pending.aimDir);
                return;
            }
        } else if (this._bufferedAction && nowMs > this._bufferExpiresAt) {
            this._bufferedAction = null;
        }

        this.setVelocity(0);
        let isMoving = false;
        const wantsSprint = Boolean(this.shiftKey.isDown || (im && im.isDown('SPRINT')));
        const canSprint = !this._staminaExhausted && this.stamina > 1;
        const isSprinting = wantsSprint && canSprint;
        let currentSpeed = isSprinting ? this.speed * 1.6 : this.speed;

        let left = this.cursors.left.isDown || this.keys.Q.isDown;
        let right = this.cursors.right.isDown || this.keys.D.isDown;
        let up = this.cursors.up.isDown || this.keys.Z.isDown;
        let down = this.cursors.down.isDown || this.keys.S.isDown;

        // Mouvement unifié : fusionne clavier direct (ZQSD/Flèches) ET InputManager (WASD/Manette)
        // afin que les diagonales QWERTY (ex: W+D, A+S) fonctionnent sans jamais s'exclure mutuellement
        let moveX = (right ? 1 : 0) - (left ? 1 : 0);
        let moveY = (down ? 1 : 0) - (up ? 1 : 0);
        if (im && typeof im.getMovementVector === 'function') {
            const imMove = im.getMovementVector();
            if (imMove && imMove.magnitude > 0) {
                if (moveX === 0 && imMove.x !== 0) moveX = imMove.x;
                if (moveY === 0 && imMove.y !== 0) moveY = imMove.y;
            }
        }

        const hasManualMove = (moveX !== 0 || moveY !== 0);
        if (hasManualMove) {
            // Le joueur reprend instantanément la main : annule tout déplacement automatique en cours
            if (this.isFollowingPath()) {
                this.clearMovePath();
            }
            if (this.scene && typeof this.scene.cancelPendingAction === 'function') {
                this.scene.cancelPendingAction('manual_move');
            }
        } else if (this.isFollowingPath()) {
            // Suivi fluide des points A* (Click-to-Move / Hold-to-Move)
            while (this.movePath.length > 0) {
                const wp = this.movePath[0];
                const dx = wp.x - this.x;
                const dy = wp.y - this.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= 12) {
                    this.movePath.shift();
                    if (this.movePath.length === 0) {
                        this.moveTarget = null;
                        this._autoSprint = false;
                    }
                    continue;
                }
                moveX = dx / dist;
                moveY = dy / dist;
                if (this._autoSprint && canSprint) {
                    currentSpeed = this.speed * 1.45;
                }
                // Détection blocage (stuck) pour ne jamais frotter contre un obstacle
                if (this._lastProgressPos) {
                    const moved = Math.hypot(this.x - this._lastProgressPos.x, this.y - this._lastProgressPos.y);
                    if (moved < 1.2) {
                        this._stuckMs += dtSec * 1000;
                        if (this._stuckMs >= 360) {
                            this._stuckMs = 0;
                            if (this.scene && typeof this.scene._onAutoMoveStuck === 'function') {
                                this.scene._onAutoMoveStuck();
                            } else {
                                this.clearMovePath();
                            }
                            moveX = 0;
                            moveY = 0;
                        }
                    } else {
                        this._stuckMs = 0;
                        this._lastProgressPos = { x: this.x, y: this.y };
                    }
                } else {
                    this._lastProgressPos = { x: this.x, y: this.y };
                }
                break;
            }
        }

        if (dodgeJustPressed && this.performDodge(moveX, moveY)) {
            this.clearMovePath();
            return;
        }

        if (moveX !== 0 || moveY !== 0) {
            const mag = Math.hypot(moveX, moveY);
            const normX = mag > 0 ? moveX / mag : 0;
            const normY = mag > 0 ? moveY / mag : 0;
            // Si source purement analogique (<1), respecter l'amplitude ; si clavier/combiné, vitesse pleine
            const scale = (mag > 0 && mag < 0.99 && !(left || right || up || down)) ? currentSpeed * mag : currentSpeed;
            const vx = normX * scale;
            const vy = normY * scale;
            this.setVelocity(vx, vy);
            if (up || down || left || right) {
                if (left) this.facing = 'left';
                else if (right) this.facing = 'right';
                if (up) this.facing = 'up';
                else if (down) this.facing = 'down';
                else if (moveY < -0.25 && Math.abs(moveY) > Math.abs(moveX)) this.facing = 'up';
                else if (moveY > 0.25 && Math.abs(moveY) > Math.abs(moveX)) this.facing = 'down';
            } else if (Math.abs(moveX) >= Math.abs(moveY)) {
                this.facing = moveX < 0 ? 'left' : 'right';
            } else {
                this.facing = moveY < 0 ? 'up' : 'down';
            }
            this.facing8 = Player.resolveFacing8(vx, vy, Player.facing4To8(this.facing));
            this._isSprintingNow = Boolean(isSprinting || (this._autoSprint && canSprint));
            if (this.animController) {
                this.animController.syncLocomotion(vx, vy, this._isSprintingNow, this.facing8, this.facing, nowMs, this.speed);
            } else if (this.useSpriteKilnToya) {
                const locoKey = this._isSprintingNow && this.scene.anims.exists(`toya-run-${this.facing8}`)
                    ? `toya-run-${this.facing8}`
                    : `toya-walk-${this.facing8}`;
                this.anims.play(locoKey, true);
            } else {
                this.anims.play(`walk-${this.facing}`, true);
            }
            isMoving = true;
        }

        if (!isMoving && !this._isPlayingActionAnim) {
            this._isSprintingNow = false;
            if (!this.useSpriteKilnToya) {
                this.anims.stop();
                this._applyIdleFrame();
            } else if (this.animController) {
                this.animController.updateIdle(dtSec * 1000, this.facing8 || Player.facing4To8(this.facing), this.facing, nowMs);
            } else {
                // Retour au frame / animation de repos
                this._applyIdleFrame();
            }
        }

        // Gestion de l'endurance (course Maj / RB) et bruits de pas adaptatifs selon le terrain
        if (isMoving && isSprinting) {
            this.stamina = Math.max(0, this.stamina - 22 * dtSec);
            if (this.stamina <= 0.5) this._staminaExhausted = true;
        } else {
            const regenRate = isMoving ? 14 : 28;
            this.stamina = Math.min(this.maxStamina, this.stamina + regenRate * dtSec);
            if (this._staminaExhausted && this.stamina >= 16) this._staminaExhausted = false;
        }
        if (typeof window !== 'undefined' && window.gameState && window.gameState.player) {
            window.gameState.player.stamina = Math.round(this.stamina);
            window.gameState.player.maxStamina = this.maxStamina;
        }

        if (isMoving) {
            this._footstepAccumMs += dtSec * 1000;
            const stepInterval = isSprinting ? 215 : 330;
            if (this._footstepAccumMs >= stepInterval) {
                this._footstepAccumMs = 0;
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                    const surface = (this.scene && typeof this.scene.getTerrainSurfaceAt === 'function')
                        ? this.scene.getTerrainSurfaceAt(this.x, this.y)
                        : 'grass';
                    window.audioManager.play(`step_${surface}`);
                }
            }
        } else {
            this._footstepAccumMs = 160;
        }

        // Mise à jour de la zone d'interaction (calibrée sur les pieds 2.5D)
        this._updateInteractionHitbox();

        // Gestion de l'attaque (Espace, Manette X/Carré ; les clics souris monde sont gérés par WorldScene Click-to-Move / Combat)
        const spaceAttack = Phaser.Input.Keyboard.JustDown(this.spaceBar);
        const mouseAttack = Boolean(im && im._mouseState && im._mouseState.leftJustDown);
        const worldHandlesMouse = Boolean(this.scene && this.scene._clickToMoveEnabled);
        const imAttack = Boolean(im && (!worldHandlesMouse || !mouseAttack) && im.justDown('ATTACK'));
        if (spaceAttack || imAttack) {
            let aimDir = null;
            if (im) {
                const targets = (this.scene && this.scene.enemies && typeof this.scene.enemies.getChildren === 'function')
                    ? this.scene.enemies.getChildren()
                    : [];
                const candidate = im.getAimDirection(this.x, this.y - 12, this.facing, targets);
                // Ne jamais détourner une frappe clavier [Espace] vers une ancienne position souris immobile
                if (candidate && (candidate.source !== 'mouse' || (mouseAttack && !worldHandlesMouse))) {
                    aimDir = candidate;
                }
            }
            this.performActionAttack(aimDir);
        }

        // Depth sorting unifié 2.5D au point de contact au sol (pieds)
        this.setDepth(Math.floor(this.y));
        this.syncEquipmentLayers();
    }

    takeDamage(amount, sourceX = null, sourceY = null) {
        if (!this.active || this.isInvulnerable || this.isDodging) return false;
        this.isInvulnerable = true;
        this._hurtInvulnActive = true;

        const rawDmg = (typeof amount === 'number' && Number.isFinite(amount)) ? Math.max(0, amount) : 0;
        const gsRef = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const effDef = (gsRef && typeof gsRef.getEffectiveDefense === 'function') ? gsRef.getEffectiveDefense() : 0;
        const dmg = rawDmg > 0 ? Math.max(1, rawDmg - effDef) : 0;
        if (gsRef && gsRef.player) {
            gsRef.player.hp = Math.max(0, gsRef.player.hp - dmg);
            this.hp = gsRef.player.hp;
        } else {
            this.hp = Math.max(0, this.hp - dmg);
        }

        this.setTint(0xff4444);
        if (this.hp <= 0) {
            this.playActionAnimation('death', 600);
        } else {
            this.playActionAnimation('hurt', 220);
        }
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const shakeEnabled = (gs && gs.accessibility) ? (gs.accessibility.cameraShakeEnabled !== false) : true;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion);
        if (shakeEnabled && !reducedMotion && this.scene && this.scene.cameras && this.scene.cameras.main && typeof this.scene.cameras.main.shake === 'function') {
            this.scene.cameras.main.shake(120, 0.012);
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('hurt');
        }
        if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.vibrate === 'function') {
            window.inputManager.vibrate('medium');
        }

        // Knockback modéré depuis la source (maintenu 140ms)
        if (sourceX !== null && sourceY !== null && typeof Phaser !== 'undefined' && Phaser.Math && Phaser.Math.Vector2) {
            const vec = new Phaser.Math.Vector2(this.x - sourceX, this.y - sourceY).normalize().scale(160);
            this.setVelocity(vec.x, vec.y);
            const nowMs = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
                ? this.scene.time.now
                : Date.now();
            this._knockbackUntil = nowMs + 140;
        }

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            if (this._hurtTintTimer && typeof this._hurtTintTimer.remove === 'function') {
                this._hurtTintTimer.remove();
            }
            if (this._invulnTimer && typeof this._invulnTimer.remove === 'function') {
                this._invulnTimer.remove();
            }
            this._hurtTintTimer = this.scene.time.delayedCall(220, () => {
                if (this.active) this.clearTint();
            });
            this._invulnTimer = this.scene.time.delayedCall(600, () => {
                this._hurtInvulnActive = false;
                if (this.active && !this.isDodging) this.isInvulnerable = false;
            });
        } else {
            this._hurtInvulnActive = false;
            this.isInvulnerable = false;
        }
        return true;
    }

    /**
     * Esquive équilibrée avec i-frames, consommation d'endurance, nuage de poussière et cooldown.
     */
    performDodge(inputX = 0, inputY = 0) {
        if (!this.active || this.isDodging || !this.canDodge) return false;
        const gsDodge = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const effectiveDodgeCost = (gsDodge && typeof gsDodge.hasSkill === 'function' && gsDodge.hasSkill('light_step'))
            ? Math.max(8, this.dodgeCost - 8)
            : this.dodgeCost;
        if (this.stamina < effectiveDodgeCost) return false;

        // Annule proprement une attaque en cours pour un game feel ultra-réactif
        if (this.isAttacking) {
            this.isAttacking = false;
            if (this.weaponHitbox && this.weaponHitbox.body && typeof this.weaponHitbox.body.setEnable === 'function') {
                this.weaponHitbox.body.setEnable(false);
            }
            if (this._attackWindowTimer && typeof this._attackWindowTimer.remove === 'function') {
                this._attackWindowTimer.remove();
                this._attackWindowTimer = null;
            }
        }

        let dx = (typeof inputX === 'number' && Number.isFinite(inputX)) ? inputX : 0;
        let dy = (typeof inputY === 'number' && Number.isFinite(inputY)) ? inputY : 0;
        if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) {
            dx = this.facing === 'right' ? 1 : (this.facing === 'left' ? -1 : 0);
            dy = this.facing === 'down' ? 1 : (this.facing === 'up' ? -1 : 0);
        }
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;

        this._dodgeDir = { x: dx, y: dy };
        if (Math.abs(dx) >= Math.abs(dy)) {
            this.facing = dx >= 0 ? 'right' : 'left';
        } else {
            this.facing = dy >= 0 ? 'down' : 'up';
        }
        this.facing8 = Player.resolveFacing8(dx, dy, Player.facing4To8(this.facing));

        this.stamina = Math.max(0, this.stamina - effectiveDodgeCost);
        if (this.stamina <= 0.5) this._staminaExhausted = true;
        if (typeof window !== 'undefined' && window.gameState && window.gameState.player) {
            window.gameState.player.stamina = Math.round(this.stamina);
        }

        this.isDodging = true;
        this.canDodge = false;
        this.isInvulnerable = true;
        this.setVelocity(dx * this.dodgeSpeed, dy * this.dodgeSpeed);
        if (typeof this.setAlpha === 'function') this.setAlpha(0.78);

        if (this.useSpriteKilnToya && this.anims && this.scene && this.scene.anims && this.scene.anims.exists(`toya-dodge-${this.facing}`)) {
            const nowMs = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
                ? this.scene.time.now
                : Date.now();
            if (this.animController) {
                this.animController.playState('dodge', `toya-dodge-${this.facing}`, nowMs, {
                    restart: true,
                    lockMs: this.dodgeDurationMs,
                    actionName: 'dodge'
                });
            } else {
                this.anims.play(`toya-dodge-${this.facing}`, true);
            }
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('dodge');
        }
        if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.vibrate === 'function') {
            window.inputManager.vibrate('light');
        }

        // Nuage de poussière pixel-art au départ de l'esquive (respecte reducedMotion)
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        if (!reducedMotion && this.scene && this.scene.add) {
            const hasDust = Boolean(this.scene.textures && typeof this.scene.textures.exists === 'function' && this.scene.textures.exists('vfx_dust'));
            if (hasDust && typeof this.scene.add.sprite === 'function') {
                if (this.scene.anims && typeof this.scene.anims.exists === 'function' && !this.scene.anims.exists('fx-dust-play') && typeof this.scene.anims.create === 'function') {
                    this.scene.anims.create({
                        key: 'fx-dust-play',
                        frames: this.scene.anims.generateFrameNumbers('vfx_dust', { start: 0, end: 3 }),
                        frameRate: 18,
                        repeat: 0
                    });
                }
                const dust = this.scene.add.sprite(Math.round(this.x), Math.round(this.y - 4), 'vfx_dust', 0);
                if (typeof dust.setDepth === 'function') dust.setDepth(Math.floor(this.y) - 0.2);
                if (dust.anims && typeof dust.play === 'function' && this.scene.anims.exists('fx-dust-play')) {
                    dust.play('fx-dust-play');
                }
                if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                    this.scene.time.delayedCall(220, () => { if (dust && typeof dust.destroy === 'function') dust.destroy(); });
                } else if (typeof dust.destroy === 'function') {
                    dust.destroy();
                }
            }
        }

        const finishDodge = () => {
            this._dodgeTimer = null;
            this.isDodging = false;
            if (!this._hurtInvulnActive) this.isInvulnerable = false;
            if (this.animController) this.animController.fsm.releaseLock('dodge');
            if (this.active) {
                if (typeof this.setAlpha === 'function') this.setAlpha(1);
                this.setVelocity(0);
                this._applyIdleFrame();
            }
        };
        const finishCooldown = () => {
            this._dodgeCooldownTimer = null;
            this.canDodge = true;
        };

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            if (this._dodgeTimer && typeof this._dodgeTimer.remove === 'function') this._dodgeTimer.remove();
            if (this._dodgeCooldownTimer && typeof this._dodgeCooldownTimer.remove === 'function') this._dodgeCooldownTimer.remove();
            this._dodgeTimer = this.scene.time.delayedCall(this.dodgeDurationMs, finishDodge);
            this._dodgeCooldownTimer = this.scene.time.delayedCall(this.dodgeCooldownMs, finishCooldown);
        } else {
            finishDodge();
            finishCooldown();
        }
        return true;
    }

    performActionAttack(aimDir = null) {
        if (!this.active || this.isAttacking || this.isDodging || !this.canAttack) return false;

        const nowMs = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
            ? this.scene.time.now
            : Date.now();
        if (this._lastAttackEndAt && (nowMs - this._lastAttackEndAt) <= this._comboResetWindowMs) {
            this.comboStep = (this.comboStep % 3) + 1;
        } else {
            this.comboStep = 1;
        }
        const isHeavy = this.comboStep === 3;
        this.isHeavySwing = isHeavy;
        this.attackDamageMultiplier = isHeavy ? 1.35 : 1.0;

        this.isAttacking = true;
        this.canAttack = false;

        if (aimDir && (aimDir.source === 'mouse' || aimDir.source === 'rightStick') && aimDir.facing) {
            this.facing = aimDir.facing;
        }

        let dirX = this.facing === 'right' ? 1 : this.facing === 'left' ? -1 : 0;
        let dirY = this.facing === 'down' ? 1 : this.facing === 'up' ? -1 : 0;
        if (aimDir && (aimDir.source === 'mouse' || aimDir.source === 'rightStick')) {
            dirX = aimDir.x;
            dirY = aimDir.y;
        }
        const dLen = Math.hypot(dirX, dirY) || 1;
        dirX /= dLen;
        dirY /= dLen;
        this.lastAttackDir = { x: dirX, y: dirY };
        this.facing8 = Player.resolveFacing8(dirX, dirY, Player.facing4To8(this.facing));

        // Micro-élan vers l'avant (65ms) pour donner de l'allonge et du poids à la frappe
        const lungeSpeed = isHeavy ? 115 : 80;
        this.setVelocity(dirX * lungeSpeed, dirY * lungeSpeed);
        this._lungeUntil = nowMs + 65;

        const heavyAnimKey = `toya-attack_heavy-${this.facing}`;
        const chosenAtkKey = (isHeavy && this.useSpriteKilnToya && this.scene && this.scene.anims && this.scene.anims.exists(heavyAnimKey))
            ? heavyAnimKey
            : `attack-${this.facing}`;
        if (this.animController) {
            this.animController.playState('attack', chosenAtkKey, nowMs, {
                restart: true,
                allowSelfInterrupt: true,
                lockMs: isHeavy ? 340 : 240,
                actionName: isHeavy ? 'attack_heavy' : 'attack_sword'
            });
        } else if (this.anims && typeof this.anims.play === 'function') {
            this.anims.play(chosenAtkKey, true);
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('attack');
        }

        // Hitbox directionnelle calibrée (horizontale ou verticale, élargie sur la 3e frappe lourde)
        const offset = isHeavy ? 44 : 38;
        const isHoriz = Math.abs(dirX) >= Math.abs(dirY);
        const hbW = isHoriz ? (isHeavy ? 88 : 74) : (isHeavy ? 64 : 54);
        const hbH = isHoriz ? (isHeavy ? 64 : 54) : (isHeavy ? 88 : 74);
        if (this.weaponHitbox) {
            if (typeof this.weaponHitbox.setSize === 'function') {
                this.weaponHitbox.setSize(hbW, hbH);
            } else {
                this.weaponHitbox.width = hbW;
                this.weaponHitbox.height = hbH;
            }
            this.weaponHitbox.x = this.x + dirX * offset;
            this.weaponHitbox.y = (this.y - 12) + dirY * offset;
            if (this.weaponHitbox.body) {
                if (typeof this.weaponHitbox.body.setSize === 'function') {
                    this.weaponHitbox.body.setSize(hbW, hbH);
                }
                if (typeof this.weaponHitbox.body.setEnable === 'function') {
                    this.weaponHitbox.body.setEnable(true);
                }
            }
        }

        const activeMs = isHeavy ? Math.max(this.attackWindowMs, 195) : this.attackWindowMs;
        const cooldownMs = isHeavy ? Math.max(this.attackCooldownMs, 420) : Math.min(this.attackCooldownMs, 340);

        const endActiveWindow = () => {
            this.isAttacking = false;
            this._lungeUntil = 0;
            this._lastAttackEndAt = (this.scene && this.scene.time && typeof this.scene.time.now === 'number' && this.scene.time.now > 0)
                ? this.scene.time.now
                : Date.now();
            if (this.weaponHitbox && this.weaponHitbox.body && typeof this.weaponHitbox.body.setEnable === 'function') {
                this.weaponHitbox.body.setEnable(false); // Désactive la hitbox
            }
            if (this.active && !this.isDodging) {
                this.setVelocity(0);
                if (this.animController && this.useSpriteKilnToya) {
                    // Laisse le geste d'accompagnement (follow-through) se terminer naturellement sans coupure brusque
                    this.animController.fsm.releaseLock('attack');
                } else if (this.anims && typeof this.anims.stop === 'function') {
                    this.anims.stop();
                    this._applyIdleFrame();
                }
            }
        };
        const endCooldown = () => {
            this.canAttack = true;
        };

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            if (this._attackWindowTimer && typeof this._attackWindowTimer.remove === 'function') {
                this._attackWindowTimer.remove();
            }
            if (this._attackCooldownTimer && typeof this._attackCooldownTimer.remove === 'function') {
                this._attackCooldownTimer.remove();
            }
            this._attackWindowTimer = this.scene.time.delayedCall(activeMs, endActiveWindow);
            this._attackCooldownTimer = this.scene.time.delayedCall(cooldownMs, endCooldown);
        } else {
            endActiveWindow();
            endCooldown();
        }

        // Effet visuel d'épée V2 (Spritesheet pixel-art vfx_slash si chargé, sinon arc graphique fallback)
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        let baseRotation = 0;
        if (aimDir && (aimDir.source === 'mouse' || aimDir.source === 'rightStick')) {
            baseRotation = (aimDir.angle * 180) / Math.PI;
        } else {
            if (this.facing === 'left') baseRotation = 180;
            if (this.facing === 'up') baseRotation = -90;
            if (this.facing === 'down') baseRotation = 90;
        }
        const fxX = this.weaponHitbox ? this.weaponHitbox.x : this.x;
        const fxY = this.weaponHitbox ? this.weaponHitbox.y : (this.y - 12);
        const hasPixelSlash = Boolean(
            this.scene && this.scene.textures && typeof this.scene.textures.exists === 'function' &&
            this.scene.textures.exists('vfx_slash') && this.scene.add && typeof this.scene.add.sprite === 'function'
        );

        if (hasPixelSlash) {
            if (this.scene.anims && typeof this.scene.anims.exists === 'function' && !this.scene.anims.exists('fx-slash-play')) {
                this.scene.anims.create({
                    key: 'fx-slash-play',
                    frames: this.scene.anims.generateFrameNumbers('vfx_slash', { start: 0, end: 3 }),
                    frameRate: 24,
                    repeat: 0
                });
            }
            const slashSpr = this.scene.add.sprite(fxX, fxY, 'vfx_slash', 0);
            if (typeof slashSpr.setDepth === 'function') slashSpr.setDepth(this.depth + 2);
            else slashSpr.depth = this.depth + 2;
            if (this.isHeavySwing) {
                if (typeof slashSpr.setScale === 'function') slashSpr.setScale(1.25);
                if (typeof slashSpr.setTint === 'function') slashSpr.setTint(0xffe37d);
            } else if (this.comboStep === 2 && typeof slashSpr.setFlipY === 'function') {
                slashSpr.setFlipY(true);
            }
            const slashRot = Phaser.Math.DegToRad(baseRotation);
            if (typeof slashSpr.setRotation === 'function') slashSpr.setRotation(slashRot);
            else slashSpr.rotation = slashRot;
            if (slashSpr.anims && typeof slashSpr.play === 'function') {
                slashSpr.play('fx-slash-play');
            }
            if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(this.attackWindowMs + 40, () => {
                    if (slashSpr && typeof slashSpr.destroy === 'function') slashSpr.destroy();
                });
            } else if (typeof slashSpr.destroy === 'function') {
                slashSpr.destroy();
            }
            return true;
        }

        const slash = (this.scene && this.scene.add && typeof this.scene.add.graphics === 'function')
            ? this.scene.add.graphics()
            : null;
        if (slash) {
            slash.lineStyle(4, 0xffffff);
            slash.fillStyle(0xffe37d, 0.75);
            slash.beginPath();
            slash.arc(0, 0, 40, Phaser.Math.DegToRad(-45), Phaser.Math.DegToRad(45), false);
            slash.lineTo(0, 0);
            slash.fillPath();
            slash.strokePath();

            slash.setPosition(fxX, fxY);
            slash.setDepth(this.depth + 1);
            slash.rotation = Phaser.Math.DegToRad(baseRotation - 45);

            if (!reducedMotion && this.scene && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: slash,
                    alpha: { from: 1, to: 0 },
                    scale: { from: 0.8, to: 1.5 },
                    rotation: Phaser.Math.DegToRad(baseRotation + 45),
                    duration: this.attackWindowMs,
                    ease: 'Cubic.easeOut',
                    onComplete: () => {
                        if (slash && typeof slash.destroy === 'function') slash.destroy();
                    }
                });
            } else if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(this.attackWindowMs, () => {
                    if (slash && typeof slash.destroy === 'function') slash.destroy();
                });
            } else if (typeof slash.destroy === 'function') {
                slash.destroy();
            }
        }

        return true;
    }

    destroy(fromScene, ...args) {
        if (this._attackWindowTimer && typeof this._attackWindowTimer.remove === 'function') {
            this._attackWindowTimer.remove();
            this._attackWindowTimer = null;
        }
        if (this._attackCooldownTimer && typeof this._attackCooldownTimer.remove === 'function') {
            this._attackCooldownTimer.remove();
            this._attackCooldownTimer = null;
        }
        if (this._hurtTintTimer && typeof this._hurtTintTimer.remove === 'function') {
            this._hurtTintTimer.remove();
            this._hurtTintTimer = null;
        }
        if (this._invulnTimer && typeof this._invulnTimer.remove === 'function') {
            this._invulnTimer.remove();
            this._invulnTimer = null;
        }
        if (this._actionAnimTimer && typeof this._actionAnimTimer.remove === 'function') {
            this._actionAnimTimer.remove();
            this._actionAnimTimer = null;
        }
        if (this._dodgeTimer && typeof this._dodgeTimer.remove === 'function') {
            this._dodgeTimer.remove();
            this._dodgeTimer = null;
        }
        if (this._dodgeCooldownTimer && typeof this._dodgeCooldownTimer.remove === 'function') {
            this._dodgeCooldownTimer.remove();
            this._dodgeCooldownTimer = null;
        }
        if (this.equipmentLayers) {
            if (!fromScene) {
                Object.values(this.equipmentLayers).forEach(spr => {
                    if (spr && typeof spr.destroy === 'function') spr.destroy();
                });
            }
            this.equipmentLayers = {};
        }
        if (typeof super.destroy === 'function') {
            super.destroy(fromScene, ...args);
        }
    }
}
