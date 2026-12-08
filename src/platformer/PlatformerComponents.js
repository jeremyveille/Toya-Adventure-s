/**
 * src/platformer/PlatformerComponents.js
 * Composants réutilisables de donjon plateforme en vue latérale 2D.
 * Script classique compatible Navigateur (window.PlatformerComponents) et Node CommonJS.
 */

function _getGameState() {
    return (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
}

function _playSfx(name) {
    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
        window.audioManager.play(name);
    }
}

function _getBodyBounds(obj) {
    if (!obj) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0, centerX: 0, centerY: 0 };
    if (obj.body) {
        const b = obj.body;
        if (typeof b.left === 'number' && typeof b.top === 'number' && typeof b.right === 'number' && typeof b.bottom === 'number') {
            const width = b.right - b.left;
            const height = b.bottom - b.top;
            return {
                left: b.left,
                right: b.right,
                top: b.top,
                bottom: b.bottom,
                width,
                height,
                centerX: (b.left + b.right) * 0.5,
                centerY: (b.top + b.bottom) * 0.5
            };
        }
        if (typeof b.getBounds === 'function') {
            const gb = b.getBounds({});
            if (gb) {
                const left = typeof gb.left === 'number' ? gb.left : (gb.x || 0);
                const top = typeof gb.top === 'number' ? gb.top : (gb.y || 0);
                const right = typeof gb.right === 'number' ? gb.right : left + (b.width || obj.width || 32);
                const bottom = typeof gb.bottom === 'number' ? gb.bottom : top + (b.height || obj.height || 32);
                return {
                    left,
                    right,
                    top,
                    bottom,
                    width: right - left,
                    height: bottom - top,
                    centerX: (left + right) * 0.5,
                    centerY: (top + bottom) * 0.5
                };
            }
        }
        if (typeof b.x === 'number' && typeof b.y === 'number') {
            const w = b.width || obj.width || 32;
            const h = b.height || obj.height || 32;
            return {
                left: b.x,
                right: b.x + w,
                top: b.y,
                bottom: b.y + h,
                width: w,
                height: h,
                centerX: b.x + w * 0.5,
                centerY: b.y + h * 0.5
            };
        }
    }
    const ox = obj.originX !== undefined ? obj.originX : 0.5;
    const oy = obj.originY !== undefined ? obj.originY : 0.5;
    const sx = obj.scaleX !== undefined ? obj.scaleX : 1;
    const sy = obj.scaleY !== undefined ? obj.scaleY : 1;
    const w = (obj.displayWidth || (obj.width || 32) * sx);
    const h = (obj.displayHeight || (obj.height || 32) * sy);
    const left = obj.x - w * ox;
    const top = obj.y - h * oy;
    return {
        left,
        right: left + w,
        top,
        bottom: top + h,
        width: w,
        height: h,
        centerX: left + w * 0.5,
        centerY: top + h * 0.5
    };
}

function _setBodyImmovable(body, immovable = true) {
    if (!body) return;
    if (typeof body.setImmovable === 'function') {
        body.setImmovable(Boolean(immovable));
    }
    body.immovable = Boolean(immovable);
}

function _setBodyCollideWorldBounds(body, collide = true) {
    if (!body) return;
    if (typeof body.setCollideWorldBounds === 'function') {
        body.setCollideWorldBounds(Boolean(collide));
    }
    body.collideWorldBounds = Boolean(collide);
}

function _setBodyGravityEnabled(body, enabled) {
    if (!body) return;
    if (typeof body.setAllowGravity === 'function') {
        body.setAllowGravity(Boolean(enabled));
    }
    body.allowGravity = Boolean(enabled);
}

function _setBodyEnable(body, enabled) {
    if (!body) return;
    if (typeof body.setEnable === 'function') {
        body.setEnable(Boolean(enabled));
    }
    body.enable = Boolean(enabled);
}

function _setBodyVelocity(body, vx, vy) {
    if (!body) return;
    if (typeof body.setVelocity === 'function') {
        body.setVelocity(vx, vy);
    } else if (body.velocity) {
        body.velocity.x = vx;
        body.velocity.y = vy !== undefined ? vy : vx;
    }
}

function _setBodyMaxVelocity(body, vx, vy) {
    if (!body) return;
    if (typeof body.setMaxVelocity === 'function') {
        body.setMaxVelocity(vx, vy);
    } else if (body.maxVelocity) {
        body.maxVelocity.x = vx;
        body.maxVelocity.y = vy !== undefined ? vy : vx;
    }
}

function _setBodyBounce(body, bx, by) {
    if (!body) return;
    if (typeof body.setBounce === 'function') {
        body.setBounce(bx, by);
    } else if (body.bounce) {
        body.bounce.x = bx;
        body.bounce.y = by !== undefined ? by : bx;
    }
}

function _syncDynamicBodyPosition(sprite) {
    if (!sprite || !sprite.body) return;
    const b = sprite.body;
    if (b.position && typeof b.position.set === 'function') {
        const halfW = (typeof b.halfWidth === 'number') ? b.halfWidth : (b.width || 0) * 0.5;
        const halfH = (typeof b.halfHeight === 'number') ? b.halfHeight : (b.height || 0) * 0.5;
        const ox = sprite.originX !== undefined ? sprite.originX : 0.5;
        const oy = sprite.originY !== undefined ? sprite.originY : 0.5;
        const sx = sprite.scaleX !== undefined ? sprite.scaleX : 1;
        const sy = sprite.scaleY !== undefined ? sprite.scaleY : 1;
        const w = sprite.displayWidth || (sprite.width || b.width || 32) * sx;
        const h = sprite.displayHeight || (sprite.height || b.height || 32) * sy;
        const left = sprite.x - w * ox + ((b.offset && b.offset.x) || 0) * sx;
        const top = sprite.y - h * oy + ((b.offset && b.offset.y) || 0) * sy;
        if (typeof b.updateFromGameObject === 'function' && b.isStatic) {
            b.updateFromGameObject();
        } else {
            b.position.set(left, top);
            if (typeof b.center === 'object' && typeof b.center.set === 'function') {
                b.center.set(left + halfW, top + halfH);
            }
        }
    }
}

function _ensureFallbackTexture(scene, key, width, height, drawFn) {
    if (!scene || !scene.textures || typeof scene.textures.exists !== 'function') return false;
    if (scene.textures.exists(key)) return true;
    if (!scene.make || typeof scene.make.graphics !== 'function') return false;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    if (!g) return false;
    try {
        drawFn(g, width, height);
        if (typeof g.generateTexture === 'function') {
            g.generateTexture(key, width, height);
        }
    } finally {
        if (typeof g.destroy === 'function') g.destroy();
    }
    return scene.textures.exists(key);
}

class PlatformerMovingPlatform {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'moving_platform';
        this.baseX = config.x || 0;
        this.baseY = config.y || 0;
        this.width = config.width || 128;
        this.height = config.height || 24;
        this.axis = config.axis === 'y' ? 'y' : 'x';
        this.range = typeof config.range === 'number' ? config.range : 80;
        this.speed = typeof config.speed === 'number' ? config.speed : 1.4;
        this.startOffset = typeof config.startOffset === 'number' ? config.startOffset : 0;
        this.oneWay = config.oneWay !== false;
        this.elapsed = 0;
        this.dx = 0;
        this.dy = 0;

        this.chainSprites = [];
        const preferredKey = config.texture || 'platformer_moving_platform';
        const fallbackKey = 'platformer_moving_platform_fb';
        let texKey = preferredKey;
        if (!scene.textures || !scene.textures.exists(preferredKey)) {
            _ensureFallbackTexture(scene, fallbackKey, this.width, this.height, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(0, 0, w, h);
                g.fillStyle(0x4a5568, 1);
                g.fillRect(2, 2, w - 4, h - 4);
                g.fillStyle(0x6b7b93, 1);
                g.fillRect(2, 2, w - 4, 6);
                g.fillStyle(0x7ae582, 1);
                g.fillRect(6, 3, Math.max(8, w - 12), 2);
                g.fillStyle(0x2d3748, 1);
                g.fillRect(2, h - 6, w - 4, 4);
            });
            texKey = fallbackKey;
        }

        const startPos = Math.sin(this.startOffset) * this.range;
        const initX = this.axis === 'x' ? this.baseX + startPos : this.baseX;
        const initY = this.axis === 'y' ? this.baseY + startPos : this.baseY;
        this.prevX = initX;
        this.prevY = initY;

        if (scene.textures && scene.textures.exists('platformer_chain_tile')) {
            const chainOffsets = [-Math.round(this.width * 0.36), Math.round(this.width * 0.36)];
            chainOffsets.forEach((ox) => {
                const chain = scene.add.sprite(initX + ox, initY - this.height * 0.5 - 64, 'platformer_chain_tile');
                chain.setOrigin(0.5, 0.5);
                chain.setDepth(3);
                chain._offsetX = ox;
                this.chainSprites.push(chain);
            });
        }

        this.sprite = scene.add.sprite(initX, initY, texKey);
        this.sprite.setOrigin(0.5, 0.5);
        this.sprite.setDisplaySize(this.width, this.height);
        this.sprite.setDepth(5);
        this.sprite._platformerComponent = this;
        this.sprite._oneWay = this.oneWay;

        scene.physics.add.existing(this.sprite, false);
        this.body = this.sprite.body;
        if (this.body) {
            const sx = this.sprite.scaleX || 1;
            const sy = this.sprite.scaleY || 1;
            this.body.moves = false;
            _setBodyImmovable(this.body, true);
            _setBodyGravityEnabled(this.body, false);
            if (typeof this.body.setSize === 'function') {
                this.body.setSize(this.width / sx, this.height / sy);
            }
            if (this.oneWay && this.body.checkCollision) {
                this.body.checkCollision.down = false;
                this.body.checkCollision.left = false;
                this.body.checkCollision.right = false;
            }
        }
    }

    get x() { return this.sprite ? this.sprite.x : this.baseX; }
    get y() { return this.sprite ? this.sprite.y : this.baseY; }

    getBounds() {
        return {
            left: this.x - this.width * 0.5,
            right: this.x + this.width * 0.5,
            top: this.y - this.height * 0.5,
            bottom: this.y + this.height * 0.5,
            width: this.width,
            height: this.height
        };
    }

    update(time, deltaMs = 16) {
        if (!this.sprite || !this.sprite.active) return;
        this.prevX = this.sprite.x;
        this.prevY = this.sprite.y;
        this.elapsed += (deltaMs || 16) / 1000;
        const wave = Math.sin(this.elapsed * this.speed + this.startOffset) * this.range;
        const nextX = this.axis === 'x' ? this.baseX + wave : this.baseX;
        const nextY = this.axis === 'y' ? this.baseY + wave : this.baseY;
        this.sprite.setPosition(nextX, nextY);
        this.dx = nextX - this.prevX;
        this.dy = nextY - this.prevY;
        if (this.chainSprites && this.chainSprites.length > 0) {
            this.chainSprites.forEach((chain) => {
                if (chain && chain.active) {
                    chain.setPosition(nextX + (chain._offsetX || 0), nextY - this.height * 0.5 - 64);
                }
            });
        }
        _syncDynamicBodyPosition(this.sprite);
    }

    isPlayerStandingOn(player) {
        if (!player || !player.active || !player.body || player._isClimbing) return false;
        const pb = _getBodyBounds(player);
        const plat = this.getBounds();
        const playerCenterX = (pb.left + pb.right) * 0.5;
        const horizontallyOver = playerCenterX >= plat.left - 8 && playerCenterX <= plat.right + 8;
        const verticallyFlush = Math.abs(pb.bottom - plat.top) <= 12;
        const notJumpingUp = (player.body.velocity ? player.body.velocity.y : 0) >= -8;
        return horizontallyOver && verticallyFlush && notJumpingUp;
    }

    carryPlayer(player) {
        if (!this.isPlayerStandingOn(player)) return false;
        player.x += this.dx;
        player.y += this.dy;
        _syncDynamicBodyPosition(player);
        if (player.body && player.body.prevFrame) {
            if (typeof player.body.prevFrame.x === 'number') player.body.prevFrame.x += this.dx;
            if (typeof player.body.prevFrame.y === 'number') player.body.prevFrame.y += this.dy;
        }
        return true;
    }

    processOneWay(player, platSprite) {
        return PlatformerMovingPlatform.oneWayProcessCallback(player, platSprite);
    }

    static oneWayProcessCallback(player, platSprite) {
        if (!player || !player.body || !platSprite) return false;
        if (player._isClimbing || player._wantsDescendLadder) return false;
        const comp = platSprite._platformerComponent;
        const isOneWay = comp ? comp.oneWay : Boolean(platSprite._oneWay);
        if (!isOneWay) return true;
        if (player._dropThroughPlatformUntil && Date.now() < player._dropThroughPlatformUntil) {
            return false;
        }
        const vy = player.body.velocity ? player.body.velocity.y : 0;
        if (vy < 0) return false;
        const pb = _getBodyBounds(player);
        const platTop = comp ? comp.getBounds().top : _getBodyBounds(platSprite).top;
        const prevBottom = typeof player._prevBodyBottom === 'number' ? player._prevBodyBottom : pb.bottom;
        return prevBottom <= platTop + 12;
    }

    destroy() {
        if (this.chainSprites && this.chainSprites.length > 0) {
            this.chainSprites.forEach((chain) => {
                if (chain && typeof chain.destroy === 'function') chain.destroy();
            });
            this.chainSprites = [];
        }
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        }
        this.sprite = null;
        this.body = null;
    }
}

class PlatformerLadder {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'ladder';
        this.x = config.x || 0;
        this.topY = typeof config.topY === 'number' ? config.topY : 0;
        this.bottomY = typeof config.bottomY === 'number' ? config.bottomY : (this.topY + 128);
        this.width = config.width || 44;
        this.height = Math.max(32, this.bottomY - this.topY);
        this.hasTopCap = config.hasTopCap !== false;
        this.visuals = [];

        const preferredKey = config.texture || 'platformer_ladder';
        const fallbackKey = 'platformer_ladder_fb';
        let texKey = preferredKey;
        if (!scene.textures || !scene.textures.exists(preferredKey)) {
            _ensureFallbackTexture(scene, fallbackKey, 48, 64, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(6, 0, 8, h);
                g.fillRect(w - 14, 0, 8, h);
                g.fillStyle(0x8c5a32, 1);
                g.fillRect(8, 0, 4, h);
                g.fillRect(w - 12, 0, 4, h);
                for (let ry = 8; ry < h; ry += 16) {
                    g.fillStyle(0x1a1418, 1);
                    g.fillRect(8, ry - 1, w - 16, 7);
                    g.fillStyle(0xc68b59, 1);
                    g.fillRect(10, ry, w - 20, 4);
                }
            });
            texKey = fallbackKey;
        }

        const segH = 64;
        for (let y = this.topY; y < this.bottomY; y += segH) {
            const sliceH = Math.min(segH, this.bottomY - y);
            const seg = scene.add.sprite(this.x, y + sliceH * 0.5, texKey);
            seg.setOrigin(0.5, 0.5);
            seg.setDisplaySize(this.width, sliceH);
            seg.setDepth(3);
            this.visuals.push(seg);
        }

        const midY = (this.topY + this.bottomY) * 0.5;
        this.zone = scene.add.zone(this.x, midY, this.width, this.height + 16);
        this.zone._platformerLadder = this;
        scene.physics.add.existing(this.zone, true);

        this.topCap = null;
        if (this.hasTopCap) {
            this.topCap = scene.add.zone(this.x, this.topY + 6, this.width + 12, 12);
            this.topCap._platformerLadder = this;
            scene.physics.add.existing(this.topCap, true);
            if (this.topCap.body) {
                _setBodyImmovable(this.topCap.body, true);
                _setBodyGravityEnabled(this.topCap.body, false);
                if (this.topCap.body.checkCollision) {
                    this.topCap.body.checkCollision.down = false;
                    this.topCap.body.checkCollision.left = false;
                    this.topCap.body.checkCollision.right = false;
                }
            }
        }
    }

    getBounds() {
        return {
            left: this.x - this.width * 0.5,
            right: this.x + this.width * 0.5,
            top: this.topY,
            bottom: this.bottomY,
            width: this.width,
            height: this.height
        };
    }

    containsPoint(wx, wy, padX = 12, padY = 14) {
        return (
            wx >= this.x - this.width * 0.5 - padX &&
            wx <= this.x + this.width * 0.5 + padX &&
            wy >= this.topY - padY &&
            wy <= this.bottomY + padY
        );
    }

    canClimb(player) {
        if (!player || !player.active) return false;
        const pb = _getBodyBounds(player);
        const cx = (pb.left + pb.right) * 0.5;
        return (
            Math.abs(cx - this.x) <= (this.width * 0.5 + 14) &&
            pb.bottom >= this.topY - 8 &&
            pb.top <= this.bottomY + 8
        );
    }

    processTopCap(player, capSprite) {
        return PlatformerLadder.topCapProcessCallback(player, capSprite, this);
    }

    static topCapProcessCallback(player, capSprite, ladderRef = null) {
        if (!player || !player.body) return false;
        if (player._isClimbing || player._wantsDescendLadder) return false;
        const vy = player.body.velocity ? player.body.velocity.y : 0;
        if (vy < 0) return false;
        const ladder = ladderRef || (capSprite && capSprite._platformerLadder) || null;
        const topY = ladder ? ladder.topY : _getBodyBounds(capSprite).top;
        const pb = _getBodyBounds(player);
        const prevBottom = typeof player._prevBodyBottom === 'number' ? player._prevBodyBottom : pb.bottom;
        return prevBottom <= topY + 12;
    }

    update(time, deltaMs = 16) {}

    destroy() {
        this.visuals.forEach(v => { if (v && typeof v.destroy === 'function') v.destroy(); });
        this.visuals = [];
        if (this.zone && typeof this.zone.destroy === 'function') this.zone.destroy();
        if (this.topCap && typeof this.topCap.destroy === 'function') this.topCap.destroy();
        this.zone = null;
        this.topCap = null;
    }
}

class PlatformerHazard {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'hazard';
        this.type = config.type || 'spikes';
        this.x = config.x || 0;
        this.y = config.y || 0;
        this.width = config.width || 56;
        this.height = config.height || 20;
        this.periodMs = Math.max(600, config.periodMs || 2800);
        this.activeMs = Math.max(200, config.activeMs || 1050);
        this.telegraphMs = Math.max(150, config.telegraphMs || 600);
        this.phaseOffsetMs = config.phaseOffsetMs || 0;
        this.damage = typeof config.damage === 'number' ? config.damage : 15;
        this.elapsed = 0;

        this.state = this.type === 'pit' ? 'pit' : (this.type === 'timed_spikes' ? 'retracted' : 'active');
        this.isDangerous = this.type !== 'timed_spikes';
        this.sprite = null;
        this.zone = null;

        if (this.type === 'pit') {
            this.zone = scene.add.zone(this.x, this.y, this.width, this.height);
            this.zone._platformerHazard = this;
            scene.physics.add.existing(this.zone, true);
        } else {
            const sheetKey = 'platformer_spikes_sheet';
            this._hasSheet = Boolean(scene.textures && scene.textures.exists(sheetKey));
            if (this._hasSheet) {
                this.sprite = scene.add.sprite(this.x, this.y, sheetKey, this.isDangerous ? 2 : 0);
            } else {
                this._fbKeys = ['platformer_spikes_0', 'platformer_spikes_1', 'platformer_spikes_2'];
                _ensureFallbackTexture(scene, this._fbKeys[0], 64, 32, (g, w, h) => {
                    g.fillStyle(0x1a1418, 1);
                    g.fillRect(2, h - 8, w - 4, 8);
                    g.fillStyle(0x4b5563, 1);
                    g.fillRect(4, h - 6, w - 8, 4);
                });
                _ensureFallbackTexture(scene, this._fbKeys[1], 64, 32, (g, w, h) => {
                    g.fillStyle(0x1a1418, 1);
                    g.fillRect(2, h - 8, w - 4, 8);
                    g.fillStyle(0xffb74d, 1);
                    for (let sx = 8; sx < w - 8; sx += 12) {
                        g.fillRect(sx, h - 14, 6, 8);
                    }
                });
                _ensureFallbackTexture(scene, this._fbKeys[2], 64, 32, (g, w, h) => {
                    g.fillStyle(0x1a1418, 1);
                    g.fillRect(2, h - 8, w - 4, 8);
                    for (let sx = 6; sx < w - 8; sx += 12) {
                        g.fillStyle(0x1a1418, 1);
                        g.fillRect(sx, h - 14, 10, 8);
                        g.fillRect(sx + 2, h - 22, 6, 8);
                        g.fillRect(sx + 4, h - 27, 2, 5);
                        g.fillStyle(0xd1d5db, 1);
                        g.fillRect(sx + 2, h - 13, 6, 7);
                        g.fillRect(sx + 3, h - 20, 4, 7);
                        g.fillStyle(0xffffff, 1);
                        g.fillRect(sx + 4, h - 24, 2, 4);
                    }
                });
                this.sprite = scene.add.sprite(this.x, this.y, this._fbKeys[this.isDangerous ? 2 : 0]);
            }
            this.sprite.setOrigin(0.5, 0.5);
            this.sprite.setDisplaySize(this.width, this.height);
            this.sprite.setDepth(6);
            this.sprite._platformerHazard = this;
            scene.physics.add.existing(this.sprite, true);
            this.zone = this.sprite;
        }
        this._syncVisual();
    }

    getBounds() {
        return {
            left: this.x - this.width * 0.5,
            right: this.x + this.width * 0.5,
            top: this.y - this.height * 0.5,
            bottom: this.y + this.height * 0.5,
            width: this.width,
            height: this.height
        };
    }

    _syncVisual() {
        if (!this.sprite) return;
        const frameIdx = this.state === 'active' ? 2 : (this.state === 'telegraph' ? 1 : 0);
        if (this._hasSheet) {
            if (typeof this.sprite.setFrame === 'function') this.sprite.setFrame(frameIdx);
            if (typeof this.sprite.clearTint === 'function') this.sprite.clearTint();
        } else {
            if (this._fbKeys && this.sprite.texture && this.sprite.texture.key !== this._fbKeys[frameIdx]) {
                if (typeof this.sprite.setTexture === 'function') this.sprite.setTexture(this._fbKeys[frameIdx]);
            }
            if (this.state === 'telegraph' && typeof this.sprite.setTint === 'function') {
                this.sprite.setTint(0xffb74d);
            } else if (typeof this.sprite.clearTint === 'function') {
                this.sprite.clearTint();
            }
        }
    }

    update(time, deltaMs = 16) {
        if (this.type !== 'timed_spikes') return;
        const dt = Math.max(0, typeof deltaMs === 'number' && Number.isFinite(deltaMs) ? deltaMs : 16);
        this.elapsed += dt;
        const cyclePos = (this.elapsed + this.phaseOffsetMs) % this.periodMs;
        const activeStart = Math.max(0, this.periodMs - this.activeMs);
        const telegraphStart = Math.max(0, activeStart - this.telegraphMs);

        let nextState = 'retracted';
        if (cyclePos >= activeStart) {
            nextState = 'active';
        } else if (cyclePos >= telegraphStart) {
            nextState = 'telegraph';
        }
        if (nextState !== this.state) {
            this.state = nextState;
            this.isDangerous = (nextState === 'active');
            this._syncVisual();
        }
    }

    applyToPlayer(player, scene) {
        if (!this.isDangerous || !player || !player.active) return false;
        const targetScene = scene || this.scene;
        if (this.type === 'pit') {
            if (targetScene && typeof targetScene.handlePitFall === 'function') {
                targetScene.handlePitFall(this);
            }
            return true;
        }
        if (targetScene && typeof targetScene.damagePlayer === 'function') {
            return targetScene.damagePlayer(this.damage, this.x, this.y, {
                source: 'hazard',
                hazardId: this.id,
                upwardKnockback: true
            });
        }
        return false;
    }

    destroy() {
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        } else if (this.zone && typeof this.zone.destroy === 'function') {
            this.zone.destroy();
        }
        this.sprite = null;
        this.zone = null;
    }
}

class PlatformerLever {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'lever';
        this.x = config.x || 0;
        this.y = config.y || 0;
        this.targetDoorId = config.targetDoorId || null;
        this.label = config.label || 'Levier Runique';
        this.flag = config.flag || null;
        this.questGoal = config.questGoal || null;
        this.onActivate = typeof config.onActivate === 'function' ? config.onActivate : null;

        const gs = _getGameState();
        this.activated = Boolean(this.flag && gs && gs.worldFlags && gs.worldFlags[this.flag]);

        const sheetKey = 'platformer_lever_sheet';
        this._hasSheet = Boolean(scene.textures && scene.textures.exists(sheetKey));
        if (this._hasSheet) {
            this.sprite = scene.add.sprite(this.x, this.y, sheetKey, this.activated ? 1 : 0);
        } else {
            this._fbKeys = ['platformer_lever_0', 'platformer_lever_1'];
            _ensureFallbackTexture(scene, this._fbKeys[0], 48, 48, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(10, h - 12, w - 20, 12);
                g.fillStyle(0x526071, 1);
                g.fillRect(12, h - 10, w - 24, 8);
                g.fillStyle(0x1a1418, 1);
                g.fillRect(14, 14, 8, h - 22);
                g.fillStyle(0xd97706, 1);
                g.fillCircle(18, 14, 6);
            });
            _ensureFallbackTexture(scene, this._fbKeys[1], 48, 48, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(10, h - 12, w - 20, 12);
                g.fillStyle(0x526071, 1);
                g.fillRect(12, h - 10, w - 24, 8);
                g.fillStyle(0x1a1418, 1);
                g.fillRect(26, 14, 8, h - 22);
                g.fillStyle(0x38bdf8, 1);
                g.fillCircle(30, 14, 6);
            });
            this.sprite = scene.add.sprite(this.x, this.y, this._fbKeys[this.activated ? 1 : 0]);
        }
        this.sprite.setOrigin(0.5, 1.0);
        this.sprite.setDepth(6);
        this.sprite._platformerLever = this;
        scene.physics.add.existing(this.sprite, true);
    }

    getBounds() {
        return {
            left: this.x - 24,
            right: this.x + 24,
            top: this.y - 48,
            bottom: this.y,
            width: 48,
            height: 48
        };
    }

    _syncVisual() {
        if (!this.sprite) return;
        const f = this.activated ? 1 : 0;
        if (this._hasSheet) {
            if (typeof this.sprite.setFrame === 'function') this.sprite.setFrame(f);
        } else if (this._fbKeys && typeof this.sprite.setTexture === 'function') {
            this.sprite.setTexture(this._fbKeys[f]);
        }
    }

    activate(scene) {
        if (this.activated) return false;
        const targetScene = scene || this.scene;
        this.activated = true;
        this._syncVisual();

        const gs = _getGameState();
        if (this.flag && gs) {
            if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
            gs.worldFlags[this.flag] = true;
        }

        _playSfx('lever');

        if (this.questGoal && gs && typeof gs.completeQuestGoal === 'function') {
            gs.completeQuestGoal(this.questGoal.type || 'explore', this.questGoal.target);
        }

        if (targetScene) {
            const doorList = targetScene.doors || targetScene.platformerDoors || [];
            doorList.forEach(door => {
                if (door && (!this.targetDoorId || door.id === this.targetDoorId) && typeof door.notifyLever === 'function') {
                    door.notifyLever(this.id, targetScene);
                }
            });
            if (targetScene.events && typeof targetScene.events.emit === 'function') {
                targetScene.events.emit('LeverActivated', this);
                targetScene.events.emit('QuestUpdated');
                targetScene.events.emit('HudDirty');
            }
        }

        if (this.onActivate) {
            this.onActivate(this);
        }
        if (gs && typeof gs.save === 'function') {
            gs.save();
        }
        return true;
    }

    update(time, deltaMs = 16) {}

    destroy() {
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        }
        this.sprite = null;
    }
}

class PlatformerLockedDoor {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'locked_door';
        this.x = config.x || 0;
        this.y = config.y || 0;
        this.width = config.width || 48;
        this.height = config.height || 192;
        this.requiredLevers = Array.isArray(config.requiredLevers) ? config.requiredLevers.slice() : [];
        this.flag = config.flag || null;
        this.label = config.label || 'Porte Runique';
        this.activatedLevers = new Set();

        const gs = _getGameState();
        this.isOpen = Boolean(this.flag && gs && gs.worldFlags && gs.worldFlags[this.flag]);

        if (!this.isOpen && this.requiredLevers.length > 0 && scene && Array.isArray(scene.levers)) {
            scene.levers.forEach(lv => {
                if (lv && lv.activated && this.requiredLevers.includes(lv.id)) {
                    this.activatedLevers.add(lv.id);
                }
            });
            if (this.requiredLevers.every(id => this.activatedLevers.has(id))) {
                this.isOpen = true;
            }
        }

        const sheetKey = 'platformer_locked_door_sheet';
        this._hasSheet = Boolean(scene.textures && scene.textures.exists(sheetKey));
        if (this._hasSheet) {
            this.sprite = scene.add.sprite(this.x, this.y, sheetKey, this.isOpen ? 1 : 0);
        } else {
            this._fbKeys = ['platformer_door_0', 'platformer_door_1'];
            _ensureFallbackTexture(scene, this._fbKeys[0], 48, 128, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(0, 0, w, h);
                g.fillStyle(0x3b4252, 1);
                g.fillRect(3, 3, w - 6, h - 6);
                g.fillStyle(0x64d8ff, 1);
                g.fillRect(w * 0.5 - 3, 18, 6, h - 36);
                g.fillCircle(w * 0.5, h * 0.5, 8);
            });
            _ensureFallbackTexture(scene, this._fbKeys[1], 48, 128, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(0, 0, 8, h);
                g.fillRect(w - 8, 0, 8, h);
                g.fillStyle(0x8ae645, 0.5);
                g.fillRect(8, 0, w - 16, 10);
            });
            this.sprite = scene.add.sprite(this.x, this.y, this._fbKeys[this.isOpen ? 1 : 0]);
        }
        this.sprite.setOrigin(0.5, 0.5);
        this.sprite.setDisplaySize(this.width, this.height);
        this.sprite.setDepth(5);
        this.sprite._platformerDoor = this;
        scene.physics.add.existing(this.sprite, true);
        this.body = this.sprite.body;

        if (this.body) {
            _setBodyImmovable(this.body, true);
        }
        if (this.isOpen) {
            _setBodyEnable(this.body, false);
            if (!this._hasSheet) this.sprite.setAlpha(0.35);
        }
    }

    getBounds() {
        return {
            left: this.x - this.width * 0.5,
            right: this.x + this.width * 0.5,
            top: this.y - this.height * 0.5,
            bottom: this.y + this.height * 0.5,
            width: this.width,
            height: this.height
        };
    }

    notifyLever(leverId, scene) {
        if (!leverId) return false;
        this.activatedLevers.add(leverId);
        const allSatisfied = this.requiredLevers.length === 0 || this.requiredLevers.every(id => this.activatedLevers.has(id));
        if (allSatisfied && !this.isOpen) {
            return this.open(scene);
        }
        return false;
    }

    open(scene) {
        if (this.isOpen) return false;
        const targetScene = scene || this.scene;
        this.isOpen = true;
        _setBodyEnable(this.body, false);
        if (this.sprite) {
            if (this._hasSheet && typeof this.sprite.setFrame === 'function') {
                this.sprite.setFrame(1);
                this.sprite.setAlpha(1);
            } else if (this._fbKeys && typeof this.sprite.setTexture === 'function') {
                this.sprite.setTexture(this._fbKeys[1]);
                this.sprite.setAlpha(0.35);
            }
        }

        const gs = _getGameState();
        if (this.flag && gs) {
            if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
            gs.worldFlags[this.flag] = true;
        }
        _playSfx('door_open');
        if (targetScene && targetScene.events && typeof targetScene.events.emit === 'function') {
            targetScene.events.emit('DoorOpened', this);
            targetScene.events.emit('DiscoveryBanner', `${this.label} déverrouillée !`);
        }
        if (gs && typeof gs.save === 'function') gs.save();
        return true;
    }

    update(time, deltaMs = 16) {}

    destroy() {
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        }
        this.sprite = null;
        this.body = null;
    }
}

class PlatformerCheckpoint {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'checkpoint';
        this.name = config.name || 'Brasero Runique';
        this.x = config.x || 0;
        this.y = config.y || 0;
        this.healAmount = typeof config.healAmount === 'number' ? config.healAmount : 35;
        this._animElapsedMs = 0;

        const gs = _getGameState();
        const dungeonId = (scene && scene.dungeonId) || 'forgotten_depths';
        const savedCp = gs && gs.platformerProgress && gs.platformerProgress.checkpoints
            ? gs.platformerProgress.checkpoints[dungeonId]
            : null;
        this.activated = Boolean(savedCp && savedCp.id === this.id);

        const sheetKey = 'platformer_checkpoint_sheet';
        this._hasSheet = Boolean(scene.textures && scene.textures.exists(sheetKey));
        if (this._hasSheet) {
            this.sprite = scene.add.sprite(this.x, this.y, sheetKey, this.activated ? 1 : 0);
        } else {
            this._fbKeys = ['platformer_cp_0', 'platformer_cp_1'];
            _ensureFallbackTexture(scene, this._fbKeys[0], 48, 64, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(10, h - 22, w - 20, 22);
                g.fillStyle(0x6b7280, 1);
                g.fillRect(12, h - 20, w - 24, 18);
                g.fillStyle(0x374151, 1);
                g.fillRect(8, h - 28, w - 16, 8);
            });
            _ensureFallbackTexture(scene, this._fbKeys[1], 48, 64, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(10, h - 22, w - 20, 22);
                g.fillStyle(0x6b7280, 1);
                g.fillRect(12, h - 20, w - 24, 18);
                g.fillStyle(0xff9800, 1);
                g.fillCircle(w * 0.5, h - 34, 10);
                g.fillStyle(0xffe37d, 1);
                g.fillCircle(w * 0.5, h - 36, 5);
            });
            this.sprite = scene.add.sprite(this.x, this.y, this._fbKeys[this.activated ? 1 : 0]);
        }
        this.sprite.setOrigin(0.5, 1.0);
        this.sprite.setDepth(5);
        this.sprite._platformerCheckpoint = this;
        scene.physics.add.existing(this.sprite, true);
    }

    getBounds() {
        return {
            left: this.x - 24,
            right: this.x + 24,
            top: this.y - 64,
            bottom: this.y,
            width: 48,
            height: 64
        };
    }

    activate(scene, player) {
        const targetScene = scene || this.scene;
        const firstActivation = !this.activated;
        this.activated = true;
        if (this.sprite) {
            if (this._hasSheet && typeof this.sprite.setFrame === 'function') {
                this.sprite.setFrame(1);
            } else if (this._fbKeys && typeof this.sprite.setTexture === 'function') {
                this.sprite.setTexture(this._fbKeys[1]);
            }
        }

        if (targetScene) {
            targetScene.activeCheckpoint = { id: this.id, name: this.name, x: this.x, y: this.y };
        }

        const gs = _getGameState();
        if (gs) {
            if (!gs.platformerProgress || typeof gs.platformerProgress !== 'object') {
                gs.platformerProgress = { clearedDungeons: [], checkpoints: {}, bestTimesMs: {} };
            }
            if (!gs.platformerProgress.checkpoints || typeof gs.platformerProgress.checkpoints !== 'object') {
                gs.platformerProgress.checkpoints = {};
            }
            const dungeonId = (targetScene && targetScene.dungeonId) || 'forgotten_depths';
            gs.platformerProgress.checkpoints[dungeonId] = { id: this.id, x: this.x, y: this.y };
            if (gs.activePlatformerContext && typeof gs.activePlatformerContext === 'object') {
                gs.activePlatformerContext.checkpointId = this.id;
                gs.activePlatformerContext.checkpointX = this.x;
                gs.activePlatformerContext.checkpointY = this.y;
            }
            if (firstActivation && gs.player && this.healAmount > 0) {
                gs.player.hp = Math.min(gs.player.maxHp || 100, (gs.player.hp || 0) + this.healAmount);
                if (player) player.hp = gs.player.hp;
            }
        }

        if (firstActivation) {
            _playSfx('checkpoint');
            if (targetScene && targetScene.events && typeof targetScene.events.emit === 'function') {
                targetScene.events.emit('CheckpointActivated', { id: this.id, name: this.name, x: this.x, y: this.y });
                targetScene.events.emit('HudDirty');
                targetScene.events.emit('DiscoveryBanner', `Point de contrôle : ${this.name}`);
            }
            if (gs && typeof gs.save === 'function') gs.save();
            return true;
        }
        return false;
    }

    update(time, deltaMs = 16) {
        if (!this.activated || !this._hasSheet || !this.sprite || !this.sprite.active) return;
        const gs = _getGameState();
        const reduced = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion);
        if (reduced) {
            if (typeof this.sprite.setFrame === 'function') this.sprite.setFrame(1);
            return;
        }
        this._animElapsedMs += (deltaMs || 16);
        const frameIdx = (Math.floor(this._animElapsedMs / 220) % 2) + 1;
        if (typeof this.sprite.setFrame === 'function') {
            this.sprite.setFrame(frameIdx);
        }
    }

    destroy() {
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        }
        this.sprite = null;
    }
}

class PlatformerSecretChest {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || 'secret_chest';
        this.x = config.x || 0;
        this.y = config.y || 0;
        this.items = Array.isArray(config.items) ? config.items.map(i => Object.assign({}, i)) : [];
        this.gold = typeof config.gold === 'number' ? config.gold : 0;
        this.xp = typeof config.xp === 'number' ? config.xp : 0;
        this.flag = config.flag || null;

        const gs = _getGameState();
        this.opened = Boolean(this.flag && gs && gs.worldFlags && gs.worldFlags[this.flag]);

        const closedKey = (scene.textures && scene.textures.exists('prop_chest_closed')) ? 'prop_chest_closed' : 'platformer_chest_closed_fb';
        const openedKey = (scene.textures && scene.textures.exists('prop_chest_opened')) ? 'prop_chest_opened' : 'platformer_chest_opened_fb';
        if (closedKey === 'platformer_chest_closed_fb') {
            _ensureFallbackTexture(scene, closedKey, 48, 40, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(2, 4, w - 4, h - 4);
                g.fillStyle(0x8c5a32, 1);
                g.fillRect(4, 6, w - 8, h - 8);
                g.fillStyle(0xfbbf24, 1);
                g.fillRect(4, 16, w - 8, 4);
                g.fillRect(w * 0.5 - 3, 14, 6, 8);
            });
        }
        if (openedKey === 'platformer_chest_opened_fb') {
            _ensureFallbackTexture(scene, openedKey, 48, 40, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(2, 12, w - 4, h - 12);
                g.fillStyle(0x5c3a21, 1);
                g.fillRect(4, 14, w - 8, h - 16);
                g.fillStyle(0xfbbf24, 1);
                g.fillRect(4, 14, w - 8, 3);
            });
        }
        this._closedKey = closedKey;
        this._openedKey = openedKey;

        this.sprite = scene.add.sprite(this.x, this.y, this.opened ? openedKey : closedKey);
        this.sprite.setOrigin(0.5, 1.0);
        this.sprite.setDepth(6);
        this.sprite._platformerChest = this;
        scene.physics.add.existing(this.sprite, true);
    }

    getBounds() {
        return {
            left: this.x - 24,
            right: this.x + 24,
            top: this.y - 44,
            bottom: this.y,
            width: 48,
            height: 44
        };
    }

    open(scene) {
        if (this.opened) return false;
        const targetScene = scene || this.scene;
        this.opened = true;
        if (this.sprite && typeof this.sprite.setTexture === 'function') {
            this.sprite.setTexture(this._openedKey);
        }

        const gs = _getGameState();
        if (gs) {
            if (this.flag) {
                if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                gs.worldFlags[this.flag] = true;
            }
            this.items.forEach(item => {
                if (typeof gs.addItem === 'function') {
                    gs.addItem(Object.assign({}, item));
                }
            });
            if (gs.player) {
                if (this.gold > 0) gs.player.gold = (gs.player.gold || 0) + this.gold;
                if (this.xp > 0) gs.player.xp = (gs.player.xp || 0) + this.xp;
                if (typeof gs.checkLevelUp === 'function') {
                    while (gs.checkLevelUp()) {}
                }
            }
            if (typeof gs.save === 'function') gs.save();
        }

        _playSfx('collect');
        if (targetScene && targetScene.events && typeof targetScene.events.emit === 'function') {
            targetScene.events.emit('ChestOpened', this);
            targetScene.events.emit('InventoryUpdated');
            targetScene.events.emit('HudDirty');
            targetScene.events.emit('DiscoveryBanner', 'Coffre secret découvert !');
        }
        return true;
    }

    update(time, deltaMs = 16) {}

    destroy() {
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        }
        this.sprite = null;
    }
}

const PLATFORMER_ENEMY_PROFILES = {
    slime: {
        role: 'charger', moveSpeed: 72, lungeSpeed: 165, aggroRadius: 190, attackRange: 64,
        telegraphMs: 320, lungeMs: 360, cooldownMs: 900, width: 32, height: 28,
        hp: 30, damage: 8, xp: 20, gold: 8
    },
    spider: {
        role: 'skitter', moveSpeed: 105, lungeSpeed: 220, aggroRadius: 210, attackRange: 72,
        telegraphMs: 280, lungeMs: 320, cooldownMs: 850, width: 34, height: 26,
        hp: 36, damage: 10, xp: 28, gold: 12
    },
    skeleton: {
        role: 'duelist', moveSpeed: 88, lungeSpeed: 195, aggroRadius: 230, attackRange: 76,
        telegraphMs: 340, lungeMs: 340, cooldownMs: 950, width: 30, height: 52,
        hp: 55, damage: 14, xp: 40, gold: 15
    },
    ancient_spirit: {
        role: 'shooter', moveSpeed: 74, lungeSpeed: 0, aggroRadius: 340, attackRange: 300,
        telegraphMs: 360, shootCooldownMs: 2300, projectileSpeed: 225, width: 32, height: 52,
        hp: 50, damage: 12, xp: 45, gold: 18
    }
};

class PlatformerEnemy {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.id = config.id || `enemy_${config.type || 'slime'}`;
        this.enemyType = config.type || 'slime';
        const prof = PLATFORMER_ENEMY_PROFILES[this.enemyType] || PLATFORMER_ENEMY_PROFILES.slime;
        this.profile = Object.assign({}, prof);

        this.patrolMinX = typeof config.patrolMinX === 'number' ? config.patrolMinX : ((config.x || 0) - 96);
        this.patrolMaxX = typeof config.patrolMaxX === 'number' ? config.patrolMaxX : ((config.x || 0) + 96);
        this.hp = typeof config.hp === 'number' ? config.hp : prof.hp;
        this.maxHp = Math.max(1, this.hp);
        this.damage = typeof config.damage === 'number' ? config.damage : prof.damage;
        this.xpReward = typeof config.xp === 'number' ? config.xp : prof.xp;
        this.goldReward = typeof config.gold === 'number' ? config.gold : prof.gold;
        this.lootConfig = config.loot !== undefined ? config.loot : null;

        this.aiState = 'patrol';
        this.facing = 1;
        this.isDead = false;
        this.isFlashing = false;
        this.isTelegraphing = false;
        this.isAttacking = false;
        this._stateTimerMs = 0;
        this._attackCooldownMs = 0;
        this._flashTimerMs = 0;
        this._hitstopTimerMs = 0;
        this._hpBar = null;
        this._telegraphText = null;
        this._projectiles = [];

        const sideSheetKey = `enemy_${this.enemyType}_side_sheet`;
        const legacyKey = `monster_${this.enemyType}`;
        const fbKey = `platformer_enemy_${this.enemyType}_fb`;
        this._hasSideSheet = Boolean(scene.textures && scene.textures.exists(sideSheetKey));
        let texKey = sideSheetKey;
        if (!this._hasSideSheet) {
            if (scene.textures && scene.textures.exists(legacyKey)) {
                texKey = legacyKey;
            } else {
                const colorMap = {
                    slime: 0x4ade80,
                    spider: 0xa855f7,
                    skeleton: 0xe2e8f0,
                    ancient_spirit: 0x38bdf8
                };
                const fill = colorMap[this.enemyType] || 0xf87171;
                const w = prof.width <= 34 ? 48 : 64;
                const h = prof.height <= 30 ? 48 : 64;
                _ensureFallbackTexture(scene, fbKey, w, h, (g, tw, th) => {
                    g.fillStyle(0x1a1418, 1);
                    g.fillRoundedRect(6, 6, tw - 12, th - 8, 8);
                    g.fillStyle(fill, 1);
                    g.fillRoundedRect(8, 8, tw - 16, th - 12, 6);
                    g.fillStyle(0x1a1418, 1);
                    g.fillRect(tw * 0.5 + 2, 16, 4, 4);
                    g.fillRect(tw * 0.5 + 10, 16, 4, 4);
                });
                texKey = fbKey;
            }
        }

        this.sprite = scene.add.sprite(config.x || 0, config.y || 0, texKey, 0);
        this.sprite.setOrigin(0.5, 0.95);
        this.sprite.setDepth(8);
        this.sprite._platformerEnemy = this;

        scene.physics.add.existing(this.sprite, false);
        this.body = this.sprite.body;
        if (this.body) {
            const fw = this.sprite.width || 48;
            const fh = this.sprite.height || 48;
            if (typeof this.body.setSize === 'function') {
                this.body.setSize(prof.width, prof.height);
            }
            if (typeof this.body.setOffset === 'function') {
                this.body.setOffset(Math.max(0, Math.round((fw - prof.width) * 0.5)), Math.max(0, Math.round(fh * 0.95 - prof.height)));
            }
            _setBodyCollideWorldBounds(this.body, true);
            _setBodyMaxVelocity(this.body, 320, 760);
            _setBodyBounce(this.body, 0, 0);
            if (this.enemyType === 'ancient_spirit') {
                _setBodyGravityEnabled(this.body, false);
            } else {
                _setBodyGravityEnabled(this.body, true);
            }
        }
    }

    get x() { return this.sprite ? this.sprite.x : 0; }
    get y() { return this.sprite ? this.sprite.y : 0; }
    get active() { return Boolean(!this.isDead && this.sprite && this.sprite.active); }

    getBounds() {
        return _getBodyBounds(this.sprite);
    }

    _syncHpBar() {
        if (this.isDead || !this.sprite || !this.sprite.active) return;
        if (!this._hpBar && this.scene && this.scene.add && typeof this.scene.add.graphics === 'function') {
            this._hpBar = this.scene.add.graphics();
            this._hpBar.setDepth(20);
        }
        if (!this._hpBar) return;
        this._hpBar.clear();
        if (this.hp >= this.maxHp) return;
        const w = 38;
        const h = 5;
        const bx = Math.round(this.x - w * 0.5);
        const by = Math.round(this.y - (this.profile.height || 40) - 18);
        this._hpBar.fillStyle(0x1a1418, 0.9);
        this._hpBar.fillRect(bx - 1, by - 1, w + 2, h + 2);
        const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));
        this._hpBar.fillStyle(ratio > 0.4 ? 0xef4444 : 0xf97316, 1);
        this._hpBar.fillRect(bx, by, Math.round(w * ratio), h);
    }

    _clearTelegraphMarker() {
        if (this._telegraphText && typeof this._telegraphText.destroy === 'function') {
            this._telegraphText.destroy();
        }
        this._telegraphText = null;
    }

    _fireSpiritProjectile(player) {
        if (!this.scene || !player || !player.active || this.isDead) return;
        const dx = player.x - this.x;
        const dy = (player.y - 24) - (this.y - 26);
        const dist = Math.hypot(dx, dy) || 1;
        const speed = this.profile.projectileSpeed || 225;
        const vx = (dx / dist) * speed;
        const vy = (dy / dist) * speed;

        let proj = null;
        if (this.scene.textures && this.scene.textures.exists('vfx_magic') && typeof this.scene.add.sprite === 'function') {
            proj = this.scene.add.sprite(this.x, this.y - 26, 'vfx_magic', 0);
            proj.setScale(0.7);
        } else {
            proj = this.scene.add.circle(this.x, this.y - 26, 7, 0x38bdf8);
        }
        proj.setDepth(12);
        this.scene.physics.add.existing(proj, false);
        if (proj.body) {
            _setBodyGravityEnabled(proj.body, false);
            if (typeof proj.body.setSize === 'function') {
                const psx = proj.scaleX || 1;
                const psy = proj.scaleY || 1;
                proj.body.setSize(14 / psx, 14 / psy);
            }
            _setBodyVelocity(proj.body, vx, vy);
        }
        proj._damage = this.damage;
        this._projectiles.push(proj);

        if (this.scene.enemyProjectiles && typeof this.scene.enemyProjectiles.add === 'function') {
            this.scene.enemyProjectiles.add(proj);
            if (proj.body) _setBodyVelocity(proj.body, vx, vy);
        }

        if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            this.scene.time.delayedCall(2200, () => {
                if (proj && proj.active) proj.destroy();
                this._projectiles = this._projectiles.filter(p => p && p.active);
            });
        }
    }

    _syncAnimFrame(time = 0) {
        if (!this._hasSideSheet || !this.sprite || typeof this.sprite.setFrame !== 'function') return;
        let frame = 0;
        if (this.isFlashing) {
            frame = 5;
        } else if (this.isTelegraphing) {
            frame = 3;
        } else if (this.isAttacking) {
            frame = 4;
        } else {
            const vx = this.body && this.body.velocity ? Math.abs(this.body.velocity.x) : 0;
            frame = vx > 8 ? ((Math.floor((time || 0) / 220) % 2) + 1) : 0;
        }
        this.sprite.setFrame(frame);
    }

    update(time, deltaMs = 16) {
        if (this.isDead || !this.sprite || !this.sprite.active) return;
        const dt = deltaMs || 16;

        if (this._hitstopTimerMs > 0) {
            this._hitstopTimerMs -= dt;
            if (this._hitstopTimerMs <= 0 && !this.isDead && this.sprite) {
                if (typeof this.sprite.clearTint === 'function') this.sprite.clearTint();
            }
            this._syncAnimFrame(time);
            return;
        }

        if (this._flashTimerMs > 0) {
            this._flashTimerMs -= dt;
            if (this._flashTimerMs <= 0) {
                this.isFlashing = false;
                if (typeof this.sprite.clearTint === 'function') this.sprite.clearTint();
            }
        }

        if (this._attackCooldownMs > 0) this._attackCooldownMs -= dt;
        this._syncHpBar();

        if (this._telegraphText && this._telegraphText.active) {
            this._telegraphText.setPosition(this.x, this.y - (this.profile.height || 40) - 26);
        }

        const player = this.scene && this.scene.player;
        const gs = _getGameState();
        const playerAlive = Boolean(player && player.active && (!gs || !gs.player || gs.player.hp > 0));
        const dx = playerAlive ? (player.x - this.x) : Infinity;
        const dy = playerAlive ? (player.y - this.y) : Infinity;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        if (this.aiState === 'telegraph') {
            this._stateTimerMs -= dt;
            if (this.body) this.body.setVelocityX(0);
            if (this._stateTimerMs <= 0) {
                this._clearTelegraphMarker();
                this.isTelegraphing = false;
                if (typeof this.sprite.clearTint === 'function' && !this.isFlashing) this.sprite.clearTint();
                if (this.profile.role === 'shooter') {
                    this.aiState = 'cooldown';
                    this._attackCooldownMs = this.profile.shootCooldownMs || 2300;
                    this._fireSpiritProjectile(player);
                } else {
                    this.aiState = 'lunge';
                    this.isAttacking = true;
                    this._stateTimerMs = this.profile.lungeMs || 340;
                    if (this.body) {
                        this.body.setVelocityX(this.facing * (this.profile.lungeSpeed || 180));
                    }
                }
            }
            this._syncAnimFrame(time);
            return;
        }

        if (this.aiState === 'lunge') {
            this._stateTimerMs -= dt;
            if (this.x <= this.patrolMinX && this.body && this.body.velocity.x < 0) {
                this.body.setVelocityX(0);
            } else if (this.x >= this.patrolMaxX && this.body && this.body.velocity.x > 0) {
                this.body.setVelocityX(0);
            }
            if (this._stateTimerMs <= 0) {
                this.isAttacking = false;
                this.aiState = 'cooldown';
                this._attackCooldownMs = this.profile.cooldownMs || 900;
                if (this.body) this.body.setVelocityX(0);
            }
            this._syncAnimFrame(time);
            return;
        }

        if (!this.isFlashing) {
            if (playerAlive && absDx <= this.profile.aggroRadius && absDy <= 108) {
                this.facing = dx >= 0 ? 1 : -1;
                if (typeof this.sprite.setFlipX === 'function') this.sprite.setFlipX(this.facing < 0);

                if (absDx <= this.profile.attackRange && this._attackCooldownMs <= 0) {
                    this.aiState = 'telegraph';
                    this.isTelegraphing = true;
                    this._stateTimerMs = this.profile.telegraphMs || 320;
                    if (this.body) this.body.setVelocityX(0);
                    if (typeof this.sprite.setTint === 'function') this.sprite.setTint(0xffb74d);
                    if (this.scene && this.scene.add && typeof this.scene.add.text === 'function') {
                        this._telegraphText = this.scene.add.text(this.x, this.y - (this.profile.height || 40) - 26, '!', {
                            fontSize: '14px',
                            fontFamily: '"Press Start 2P", monospace',
                            color: '#ffe37d',
                            stroke: '#1a1418',
                            strokeThickness: 3
                        });
                        if (this._telegraphText.setOrigin) this._telegraphText.setOrigin(0.5);
                        if (this._telegraphText.setDepth) this._telegraphText.setDepth(21);
                    }
                    this._syncAnimFrame(time);
                    return;
                }

                if (this.profile.role !== 'shooter') {
                    this.aiState = 'aggro';
                    let targetVx = this.facing * this.profile.moveSpeed;
                    if ((this.x <= this.patrolMinX && targetVx < 0) || (this.x >= this.patrolMaxX && targetVx > 0)) {
                        targetVx = 0;
                    }
                    if (this.body) this.body.setVelocityX(targetVx);
                    this._syncAnimFrame(time);
                    return;
                } else if (this.body) {
                    this.body.setVelocityX(0);
                    this._syncAnimFrame(time);
                    return;
                }
            }

            // Patrol inside [patrolMinX, patrolMaxX]
            this.aiState = 'patrol';
            if (this.x <= this.patrolMinX) this.facing = 1;
            else if (this.x >= this.patrolMaxX) this.facing = -1;
            if (typeof this.sprite.setFlipX === 'function') this.sprite.setFlipX(this.facing < 0);
            if (this.body) this.body.setVelocityX(this.facing * (this.profile.moveSpeed * 0.75));
        }

        this._syncAnimFrame(time);
    }

    takeDamage(amount, hitInfo = {}) {
        if (this.isDead || this.isFlashing || !this.sprite || !this.sprite.active) return false;
        const dmg = Math.max(1, Math.round(amount || 0));
        this.hp = Math.max(0, this.hp - dmg);
        this.isFlashing = true;
        this._flashTimerMs = 220;
        this._clearTelegraphMarker();
        this.isTelegraphing = false;
        this.isAttacking = false;
        this.aiState = 'patrol';

        const gs = _getGameState();
        const reduced = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion);
        if (!reduced && hitInfo.hitstopMs) {
            this._hitstopTimerMs = Math.min(90, hitInfo.hitstopMs);
            if (typeof this.sprite.setTintFill === 'function') this.sprite.setTintFill(0xffffff);
        } else if (typeof this.sprite.setTint === 'function') {
            this.sprite.setTint(0xff4444);
        }

        const dirX = (typeof hitInfo.dirX === 'number' && hitInfo.dirX !== 0)
            ? Math.sign(hitInfo.dirX)
            : (this.scene && this.scene.player ? Math.sign(this.x - this.scene.player.x) || 1 : 1);
        if (this.body) {
            this.body.setVelocityX(dirX * (hitInfo.heavy ? 220 : 165));
            if (this.enemyType !== 'ancient_spirit') {
                this.body.setVelocityY(-120);
            }
        }

        if (this.scene && this.scene.add && typeof this.scene.add.text === 'function') {
            const txt = this.scene.add.text(this.x, this.y - (this.profile.height || 40) - 16, `-${dmg}`, {
                fontSize: '12px',
                fontFamily: '"Press Start 2P", monospace',
                color: hitInfo.heavy ? '#ff9e40' : '#ffe37d',
                stroke: '#1a1418',
                strokeThickness: 3
            });
            if (txt.setOrigin) txt.setOrigin(0.5);
            if (txt.setDepth) txt.setDepth(25);
            if (!reduced && this.scene.tweens && typeof this.scene.tweens.add === 'function') {
                this.scene.tweens.add({
                    targets: txt,
                    y: txt.y - 24,
                    alpha: 0,
                    duration: 520,
                    onComplete: () => { if (txt && txt.destroy) txt.destroy(); }
                });
            } else if (this.scene.time && typeof this.scene.time.delayedCall === 'function') {
                this.scene.time.delayedCall(400, () => { if (txt && txt.destroy) txt.destroy(); });
            } else if (txt.destroy) {
                txt.destroy();
            }
        }

        this._syncHpBar();
        this._syncAnimFrame(0);
        if (this.hp <= 0) {
            this.die();
        }
        return true;
    }

    die() {
        if (this.isDead) return false;
        this.isDead = true;
        this._clearTelegraphMarker();
        if (this._hpBar && typeof this._hpBar.destroy === 'function') {
            this._hpBar.destroy();
            this._hpBar = null;
        }

        const gs = _getGameState();
        if (gs && gs.player) {
            gs.player.xp = (gs.player.xp || 0) + this.xpReward;
            gs.player.gold = (gs.player.gold || 0) + this.goldReward;
            if (typeof gs.checkLevelUp === 'function') {
                while (gs.checkLevelUp()) {}
            }
            if (this.lootConfig && this.lootConfig.id && typeof gs.addItem === 'function') {
                gs.addItem(Object.assign({}, this.lootConfig));
            }
            if (typeof gs.save === 'function') gs.save();
        }

        _playSfx('hit');
        if (this.scene && this.scene.events && typeof this.scene.events.emit === 'function') {
            this.scene.events.emit('EnemyDefeated', this, {
                enemyType: this.enemyType,
                enemyId: this.id
            });
            this.scene.events.emit('InventoryUpdated');
            this.scene.events.emit('HudDirty');
        }

        this.destroy();
        return true;
    }

    destroy() {
        this._clearTelegraphMarker();
        if (this._hpBar && typeof this._hpBar.destroy === 'function') {
            this._hpBar.destroy();
            this._hpBar = null;
        }
        this._projectiles.forEach(p => { if (p && typeof p.destroy === 'function') p.destroy(); });
        this._projectiles = [];
        if (this.sprite && typeof this.sprite.destroy === 'function') {
            this.sprite.destroy();
        }
        this.sprite = null;
        this.body = null;
    }
}

const PlatformerComponents = {
    PlatformerMovingPlatform,
    PlatformerLadder,
    PlatformerHazard,
    PlatformerLever,
    PlatformerLockedDoor,
    PlatformerCheckpoint,
    PlatformerSecretChest,
    PlatformerEnemy
};

if (typeof window !== 'undefined') {
    window.PlatformerComponents = PlatformerComponents;
    window.PlatformerMovingPlatform = PlatformerMovingPlatform;
    window.PlatformerLadder = PlatformerLadder;
    window.PlatformerHazard = PlatformerHazard;
    window.PlatformerLever = PlatformerLever;
    window.PlatformerLockedDoor = PlatformerLockedDoor;
    window.PlatformerCheckpoint = PlatformerCheckpoint;
    window.PlatformerSecretChest = PlatformerSecretChest;
    window.PlatformerEnemy = PlatformerEnemy;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlatformerComponents;
}
