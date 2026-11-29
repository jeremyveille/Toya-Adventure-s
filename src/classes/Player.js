class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture) {
        super(scene, x, y, texture);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setScale(0.21); // Proportions harmonisées avec les PNJ et décors 64px (~54px)
        this.setOrigin(0.5, 0.95); // Ancrage 2.5D au sol (aux pieds)
        this.setCollideWorldBounds(true);

        // Hitbox 2.5D restreinte strictement à l'empreinte au sol des pieds (~18x10 px monde)
        this.body.setSize(86, 48);
        this.body.setOffset(115, 160);

        // Statistiques
        this.hp = 100;
        this.maxHp = 100;
        this.mp = 50;
        this.maxMp = 50;
        this.speed = 250;
        this.isAttacking = false;
        this.isInvulnerable = false;
        this.canAttack = true;
        this.attackWindowMs = 150;
        this.attackCooldownMs = 400;
        this._attackWindowTimer = null;
        this._attackCooldownTimer = null;
        this._hurtTintTimer = null;
        this._invulnTimer = null;

        // Direction actuelle pour savoir où lancer l'attaque
        this.facing = 'down';

        // Contrôles (ZQSD + Flèches, conservés pour compatibilité + InputManager multi-périphérique)
        this.cursors = scene.input.keyboard.createCursorKeys();
        this.keys = scene.input.keyboard.addKeys('Z,Q,S,D');
        this.spaceBar = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.shiftKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);

        // Zone d'interaction (pour parler, ouvrir des coffres)
        this.interactionHitbox = scene.add.zone(0, 0, 40, 40);
        scene.physics.add.existing(this.interactionHitbox);

        // Création de l'arme (Zone de dégat invisible)
        this.weaponHitbox = scene.add.zone(0, 0, 80, 80);
        scene.physics.add.existing(this.weaponHitbox);
        this.weaponHitbox.body.setEnable(false); // Désactivée par défaut

        this.createAnimations();
    }

    get facingDir() {
        return this.facing;
    }

    set facingDir(dir) {
        this.facing = dir;
    }

    createAnimations() {
        // Définition des animations (basé sur 3 colonnes, 4 lignes)
        // Ligne 1: Down (0,1,2), Ligne 2: Left (3,4,5), Ligne 3: Right (6,7,8), Ligne 4: Up (9,10,11)
        const anims = this.scene.anims;
        if(!anims.exists('walk-down')) {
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

    _applyIdleFrame() {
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
        if (!this.isAttacking && (!this.anims || !this.anims.isPlaying)) {
            this._applyIdleFrame();
        }
        this._updateInteractionHitbox();
        return this.facing;
    }

    update() {
        // Garde 2.5D : bloque les mouvements pendant les dialogues ou la mort
        if (!this.active) {
            this.setVelocity(0);
            return;
        }

        if (this.isAttacking) {
            this.setVelocity(0); // On ne bouge pas pendant qu'on donne un coup d'épée
            return;
        }

        this.setVelocity(0);
        let isMoving = false;
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        const isSprinting = Boolean(this.shiftKey.isDown || (im && im.isDown('SPRINT')));
        let currentSpeed = isSprinting ? this.speed * 1.6 : this.speed;

        let left = this.cursors.left.isDown || this.keys.Q.isDown;
        let right = this.cursors.right.isDown || this.keys.D.isDown;
        let up = this.cursors.up.isDown || this.keys.Z.isDown;
        let down = this.cursors.down.isDown || this.keys.S.isDown;

        // Mouvement unifié : clavier direct (compat tests) ou InputManager (WASD / Stick gauche / D-Pad)
        if (left || right || up || down) {
            if (left) {
                this.setVelocityX(-currentSpeed);
                this.anims.play('walk-left', true);
                this.facing = 'left';
                isMoving = true;
            } else if (right) {
                this.setVelocityX(currentSpeed);
                this.anims.play('walk-right', true);
                this.facing = 'right';
                isMoving = true;
            }

            if (up) {
                this.setVelocityY(-currentSpeed);
                this.anims.play('walk-up', true);
                this.facing = 'up';
                isMoving = true;
            } else if (down) {
                this.setVelocityY(currentSpeed);
                this.anims.play('walk-down', true);
                this.facing = 'down';
                isMoving = true;
            }

            if (this.body.velocity.x !== 0 && this.body.velocity.y !== 0) {
                this.body.velocity.normalize().scale(currentSpeed);
            }
        } else if (im) {
            const move = im.getMovementVector();
            if (move.magnitude > 0) {
                const vx = move.x * currentSpeed;
                const vy = move.y * currentSpeed;
                this.setVelocity(vx, vy);
                if (Math.abs(move.x) >= Math.abs(move.y)) {
                    this.facing = move.x < 0 ? 'left' : 'right';
                } else {
                    this.facing = move.y < 0 ? 'up' : 'down';
                }
                this.anims.play(`walk-${this.facing}`, true);
                isMoving = true;
            }
        }

        if (!isMoving) {
            this.anims.stop();
            // Retour au frame de repos
            this._applyIdleFrame();
        }

        // Mise à jour de la zone d'interaction (calibrée sur les pieds 2.5D)
        this._updateInteractionHitbox();

        // Gestion de l'attaque (Espace, Clic gauche ou Bouton manette X/Carré)
        const attackTriggered = Phaser.Input.Keyboard.JustDown(this.spaceBar) || (im && im.justDown('ATTACK'));
        if (attackTriggered) {
            let aimDir = null;
            if (im) {
                const targets = (this.scene && this.scene.enemies && typeof this.scene.enemies.getChildren === 'function')
                    ? this.scene.enemies.getChildren()
                    : [];
                aimDir = im.getAimDirection(this.x, this.y - 12, this.facing, targets);
            }
            this.performActionAttack(aimDir);
        }

        // Depth sorting unifié 2.5D au point de contact au sol (pieds)
        this.setDepth(Math.floor(this.y));
    }

    takeDamage(amount, sourceX = null, sourceY = null) {
        if (!this.active || this.isInvulnerable) return false;
        this.isInvulnerable = true;

        const dmg = (typeof amount === 'number' && Number.isFinite(amount)) ? Math.max(0, amount) : 0;
        if (typeof window !== 'undefined' && window.gameState && window.gameState.player) {
            window.gameState.player.hp = Math.max(0, window.gameState.player.hp - dmg);
            this.hp = window.gameState.player.hp;
        } else {
            this.hp = Math.max(0, this.hp - dmg);
        }

        this.setTint(0xff4444);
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

        // Knockback modéré depuis la source
        if (sourceX !== null && sourceY !== null && typeof Phaser !== 'undefined' && Phaser.Math && Phaser.Math.Vector2) {
            const vec = new Phaser.Math.Vector2(this.x - sourceX, this.y - sourceY).normalize().scale(160);
            this.setVelocity(vec.x, vec.y);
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
                if (this.active) this.isInvulnerable = false;
            });
        } else {
            this.isInvulnerable = false;
        }
        return true;
    }

    performActionAttack(aimDir = null) {
        if (!this.active || this.isAttacking || !this.canAttack) return false;

        this.isAttacking = true;
        this.canAttack = false;
        this.setVelocity(0);

        if (aimDir && (aimDir.source === 'mouse' || aimDir.source === 'rightStick') && aimDir.facing) {
            this.facing = aimDir.facing;
        }

        if (this.anims && typeof this.anims.play === 'function') {
            this.anims.play(`attack-${this.facing}`, true);
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('attack');
        }

        // On positionne la hitbox devant le joueur selon sa direction (ou l'orientation souris/stick droit)
        const offset = 40;
        let dirX = this.facing === 'right' ? 1 : this.facing === 'left' ? -1 : 0;
        let dirY = this.facing === 'down' ? 1 : this.facing === 'up' ? -1 : 0;
        if (aimDir && (aimDir.source === 'mouse' || aimDir.source === 'rightStick')) {
            dirX = aimDir.x;
            dirY = aimDir.y;
        }
        if (this.weaponHitbox) {
            this.weaponHitbox.x = this.x + dirX * offset;
            this.weaponHitbox.y = (this.y - 12) + dirY * offset;
            if (this.weaponHitbox.body && typeof this.weaponHitbox.body.setEnable === 'function') {
                this.weaponHitbox.body.setEnable(true);
            }
        }

        const endActiveWindow = () => {
            this.isAttacking = false;
            if (this.weaponHitbox && this.weaponHitbox.body && typeof this.weaponHitbox.body.setEnable === 'function') {
                this.weaponHitbox.body.setEnable(false); // Désactive la hitbox
            }
            if (this.active && this.anims && typeof this.anims.stop === 'function') {
                this.anims.stop();
                this._applyIdleFrame();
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
            this._attackWindowTimer = this.scene.time.delayedCall(this.attackWindowMs, endActiveWindow);
            this._attackCooldownTimer = this.scene.time.delayedCall(this.attackCooldownMs, endCooldown);
        } else {
            endActiveWindow();
            endCooldown();
        }

        // Effet visuel d'épée (Arc graphique) — purement cosmétique, ne contrôle jamais isAttacking / weaponHitbox
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        const slash = (this.scene && this.scene.add && typeof this.scene.add.graphics === 'function')
            ? this.scene.add.graphics()
            : null;
        if (slash) {
            slash.lineStyle(4, 0xffffff); // Bordure blanche
            slash.fillStyle(0x00ffff, 0.8); // Remplissage cyan
            slash.beginPath();
            slash.arc(0, 0, 40, Phaser.Math.DegToRad(-45), Phaser.Math.DegToRad(45), false);
            slash.lineTo(0, 0);
            slash.fillPath();
            slash.strokePath();

            slash.setPosition(this.weaponHitbox ? this.weaponHitbox.x : this.x, this.weaponHitbox ? this.weaponHitbox.y : (this.y - 12));
            slash.setDepth(this.depth + 1);

            // Orientation de base selon la direction ou l'angle de visée
            let baseRotation = 0;
            if (aimDir && (aimDir.source === 'mouse' || aimDir.source === 'rightStick')) {
                baseRotation = (aimDir.angle * 180) / Math.PI;
            } else {
                if (this.facing === 'left') baseRotation = 180;
                if (this.facing === 'up') baseRotation = -90;
                if (this.facing === 'down') baseRotation = 90;
            }
            slash.rotation = Phaser.Math.DegToRad(baseRotation - 45); // Démarre un peu en arrière

            if (!reducedMotion && this.scene && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: slash,
                    alpha: { from: 1, to: 0 },
                    scale: { from: 0.8, to: 1.5 },
                    rotation: Phaser.Math.DegToRad(baseRotation + 45), // Balayage vers l'avant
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

    destroy(...args) {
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
        if (typeof super.destroy === 'function') {
            super.destroy(...args);
        }
    }
}
