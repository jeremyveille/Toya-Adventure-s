/**
 * HeadlessPhaser.js
 * Lightweight, high-fidelity headless runtime mock for Phaser 3.55.2 in Node.js.
 * Provides Scene lifecycle, ScenePlugin concurrency, 2D AABB arcade physics,
 * EventEmitter, synthetic keyboard input, and GameObject stubs.
 */

const fs = require('fs');
const path = require('path');

// --- EVENT EMITTER ---
class EventEmitter {
    constructor() {
        this._listeners = new Map();
    }

    on(event, fn, context) {
        if (!this._listeners.has(event)) {
            this._listeners.set(event, []);
        }
        this._listeners.get(event).push({ fn, context, once: false });
        return this;
    }

    once(event, fn, context) {
        if (!this._listeners.has(event)) {
            this._listeners.set(event, []);
        }
        this._listeners.get(event).push({ fn, context, once: true });
        return this;
    }

    emit(event, ...args) {
        if (!this._listeners.has(event)) return false;
        const list = this._listeners.get(event).slice();
        for (const item of list) {
            item.fn.apply(item.context || this, args);
            if (item.once) {
                this.off(event, item.fn, item.context);
            }
        }
        return true;
    }

    off(event, fn, context) {
        if (!this._listeners.has(event)) return this;
        if (!fn) {
            this._listeners.delete(event);
            return this;
        }
        const filtered = this._listeners.get(event).filter(item => {
            return !(item.fn === fn && (!context || item.context === context));
        });
        if (filtered.length > 0) {
            this._listeners.set(event, filtered);
        } else {
            this._listeners.delete(event);
        }
        return this;
    }

    removeAllListeners(event) {
        if (event) {
            this._listeners.delete(event);
        } else {
            this._listeners.clear();
        }
        return this;
    }
}

// --- MATH UTILITIES ---
class Vector2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }
    set(x, y) {
        this.x = x;
        this.y = y;
        return this;
    }
    normalize() {
        const len = Math.hypot(this.x, this.y) || 1;
        this.x /= len;
        this.y /= len;
        return this;
    }
    scale(s) {
        this.x *= s;
        this.y *= s;
        return this;
    }
    length() {
        return Math.hypot(this.x, this.y);
    }
}

const PhaserMath = {
    Between: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
    DegToRad: (deg) => (deg * Math.PI) / 180,
    Clamp: (val, min, max) => Math.max(min, Math.min(max, val)),
    Linear: (p0, p1, t) => p0 + (p1 - p0) * t,
    Distance: {
        Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1)
    },
    Vector2
};

const BlendModes = {
    NORMAL: 0,
    ADD: 1,
    MULTIPLY: 2,
    SCREEN: 3
};

// --- KEYBOARD & INPUT ---
const KeyCodes = {
    BACKSPACE: 8, TAB: 9, ENTER: 13, SHIFT: 16, CTRL: 17, ALT: 18,
    PAUSE: 19, CAPS_LOCK: 20, ESC: 27, SPACE: 32, PAGE_UP: 33, PAGE_DOWN: 34,
    END: 35, HOME: 36, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40,
    ZERO: 48, ONE: 49, TWO: 50, THREE: 51, FOUR: 52, FIVE: 53, SIX: 54, SEVEN: 55, EIGHT: 56, NINE: 57,
    A: 65, B: 66, C: 67, D: 68, E: 69, F: 70, G: 71, H: 72, I: 73,
    J: 74, K: 75, L: 76, M: 77, N: 78, O: 79, P: 80, Q: 81, R: 82,
    S: 83, T: 84, U: 85, V: 86, W: 87, X: 88, Y: 89, Z: 90
};

class Key {
    constructor(keyCode) {
        this.keyCode = keyCode;
        this.isDown = false;
        this.isUp = true;
        this.isJustDown = false;
        this.isJustUp = false;
        this.timeDown = 0;
        this.duration = 0;
    }

    setDown(down = true) {
        if (down) {
            this.isJustDown = !this.isDown;
            this.isDown = true;
            this.isUp = false;
        } else {
            this.isJustUp = this.isDown;
            this.isDown = false;
            this.isUp = true;
        }
    }

    reset() {
        this.isDown = false;
        this.isUp = true;
        this.isJustDown = false;
        this.isJustUp = false;
    }
}

class KeyboardPlugin extends EventEmitter {
    constructor() {
        super();
        this.keys = new Map();
    }

    addKey(keyCode) {
        if (typeof keyCode === 'string') {
            keyCode = KeyCodes[keyCode.toUpperCase()] || keyCode.charCodeAt(0);
        }
        if (!this.keys.has(keyCode)) {
            this.keys.set(keyCode, new Key(keyCode));
        }
        return this.keys.get(keyCode);
    }

    addKeys(keysStringOrObj) {
        const res = {};
        if (typeof keysStringOrObj === 'string') {
            const parts = keysStringOrObj.split(',').map(s => s.trim());
            for (const keyName of parts) {
                res[keyName] = this.addKey(keyName);
            }
        } else if (typeof keysStringOrObj === 'object') {
            for (const key of Object.keys(keysStringOrObj)) {
                res[key] = this.addKey(keysStringOrObj[key]);
            }
        }
        return res;
    }

    createCursorKeys() {
        return {
            up: this.addKey(KeyCodes.UP),
            down: this.addKey(KeyCodes.DOWN),
            left: this.addKey(KeyCodes.LEFT),
            right: this.addKey(KeyCodes.RIGHT),
            space: this.addKey(KeyCodes.SPACE),
            shift: this.addKey(KeyCodes.SHIFT)
        };
    }

    press(keyIdentifier) {
        const key = typeof keyIdentifier === 'object' ? keyIdentifier : this.addKey(keyIdentifier);
        key.setDown(true);
        // Find key name
        let name = Object.keys(KeyCodes).find(k => KeyCodes[k] === key.keyCode);
        if (name) {
            this.emit(`keydown-${name}`, { keyCode: key.keyCode, key: name });
        }
        this.emit('keydown', { keyCode: key.keyCode, key: name });
        return key;
    }

    release(keyIdentifier) {
        const key = typeof keyIdentifier === 'object' ? keyIdentifier : this.addKey(keyIdentifier);
        key.setDown(false);
        let name = Object.keys(KeyCodes).find(k => KeyCodes[k] === key.keyCode);
        if (name) {
            this.emit(`keyup-${name}`, { keyCode: key.keyCode, key: name });
        }
        this.emit('keyup', { keyCode: key.keyCode, key: name });
        return key;
    }

    clearJustDown() {
        for (const key of this.keys.values()) {
            key.isJustDown = false;
            key.isJustUp = false;
        }
    }
}

// --- ARCADE PHYSICS BODY ---
class ArcadeBody {
    constructor(parent, isStatic = false) {
        this.parent = parent;
        this.isStatic = isStatic;
        this.enable = true;
        this.immovable = isStatic;
        this.collideWorldBounds = false;
        this.width = parent.width || 32;
        this.height = parent.height || 32;
        this.offset = { x: 0, y: 0 };
        this.velocity = new Vector2(0, 0);
        this.gravity = { x: 0, y: 0 };
        this.allowGravity = true;
        this.acceleration = { x: 0, y: 0 };
        this.drag = { x: 0, y: 0 };
        this.maxVelocity = { x: 10000, y: 10000 };
        this.blocked = { up: false, down: false, left: false, right: false, none: true };
        this.touching = { up: false, down: false, left: false, right: false, none: true };
        this.checkCollision = { up: true, down: true, left: true, right: true };
        const initBounds = this.getBounds();
        this.x = initBounds.left;
        this.y = initBounds.top;
        this.prev = { x: initBounds.left, y: initBounds.top };
        this.prevFrame = { x: initBounds.left, y: initBounds.top };
    }

    get left() {
        return this.getBounds().left;
    }

    get right() {
        return this.getBounds().right;
    }

    get top() {
        return this.getBounds().top;
    }

    get bottom() {
        return this.getBounds().bottom;
    }

    get center() {
        const b = this.getBounds();
        return { x: (b.left + b.right) * 0.5, y: (b.top + b.bottom) * 0.5 };
    }

    setSize(w, h) {
        this.width = w;
        this.height = h;
        return this;
    }

    setOffset(x, y) {
        this.offset.x = x;
        this.offset.y = y;
        return this;
    }

    setVelocity(vx, vy) {
        this.velocity.x = vx;
        this.velocity.y = vy !== undefined ? vy : vx;
        return this;
    }

    setVelocityX(vx) {
        this.velocity.x = vx;
        return this;
    }

    setVelocityY(vy) {
        this.velocity.y = vy;
        return this;
    }

    setAllowGravity(v) {
        this.allowGravity = Boolean(v);
        return this;
    }

    setGravity(x, y = x) {
        this.gravity.x = x;
        this.gravity.y = y;
        return this;
    }

    setGravityX(x) {
        this.gravity.x = x;
        return this;
    }

    setGravityY(y) {
        this.gravity.y = y;
        return this;
    }

    setAcceleration(ax, ay = ax) {
        this.acceleration.x = ax;
        this.acceleration.y = ay;
        return this;
    }

    setAccelerationX(ax) {
        this.acceleration.x = ax;
        return this;
    }

    setAccelerationY(ay) {
        this.acceleration.y = ay;
        return this;
    }

    setDrag(dx, dy = dx) {
        this.drag.x = dx;
        this.drag.y = dy;
        return this;
    }

    setDragX(dx) {
        this.drag.x = dx;
        return this;
    }

    setDragY(dy) {
        this.drag.y = dy;
        return this;
    }

    setMaxVelocity(vx, vy = vx) {
        this.maxVelocity.x = vx;
        this.maxVelocity.y = vy;
        return this;
    }

    setMaxVelocityX(vx) {
        this.maxVelocity.x = vx;
        return this;
    }

    setMaxVelocityY(vy) {
        this.maxVelocity.y = vy;
        return this;
    }

    onFloor() {
        return Boolean(this.blocked.down);
    }

    onCeiling() {
        return Boolean(this.blocked.up);
    }

    onWall() {
        return Boolean(this.blocked.left || this.blocked.right);
    }

    setEnable(val) {
        this.enable = Boolean(val);
        return this;
    }

    reset(x, y) {
        if (this.parent) {
            this.parent.x = x;
            this.parent.y = y;
        }
        this.velocity.set(0, 0);
        this.acceleration.x = 0;
        this.acceleration.y = 0;
        this.blocked = { up: false, down: false, left: false, right: false, none: true };
        this.touching = { up: false, down: false, left: false, right: false, none: true };
        const b = this.getBounds();
        this.x = b.left;
        this.y = b.top;
        this.prev = { x: b.left, y: b.top };
        this.prevFrame = { x: b.left, y: b.top };
        return this;
    }

    updateFromGameObject() {
        if (this.parent) {
            if (typeof this.parent.displayWidth === 'number' && Number.isFinite(this.parent.displayWidth)) {
                this.width = this.parent.displayWidth;
            }
            if (typeof this.parent.displayHeight === 'number' && Number.isFinite(this.parent.displayHeight)) {
                this.height = this.parent.displayHeight;
            }
            const b = this.getBounds();
            this.x = b.left;
            this.y = b.top;
            this.prev = { x: b.left, y: b.top };
            this.prevFrame = { x: b.left, y: b.top };
        }
        return this;
    }

    getBounds() {
        const p = this.parent;
        const originX = p.originX !== undefined ? p.originX : 0.5;
        const originY = p.originY !== undefined ? p.originY : 0.5;
        const scaleX = p.scaleX !== undefined ? p.scaleX : 1;
        const scaleY = p.scaleY !== undefined ? p.scaleY : 1;

        // Visual position top-left
        const visualLeft = p.x - (p.width * scaleX) * originX;
        const visualTop = p.y - (p.height * scaleY) * originY;

        // Scaled body position
        const left = visualLeft + this.offset.x * scaleX;
        const top = visualTop + this.offset.y * scaleY;
        const right = left + this.width * scaleX;
        const bottom = top + this.height * scaleY;

        return { left, right, top, bottom, width: right - left, height: bottom - top };
    }
}

// --- GAMEOBJECTS ---
class GameObject extends EventEmitter {
    constructor(scene, x = 0, y = 0, type = 'GameObject') {
        super();
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.type = type;
        this.active = true;
        this.visible = true;
        this.depth = 0;
        this.alpha = 1;
        this.originX = 0.5;
        this.originY = 0.5;
        this.scaleX = 1;
        this.scaleY = 1;
        this.scrollFactorX = 1;
        this.scrollFactorY = 1;
        this.flipX = false;
        this.flipY = false;
        this.width = 32;
        this.height = 32;
        this.tint = 0xffffff;
        this.isTinted = false;
        this.blendMode = BlendModes.NORMAL;
        this.body = null;
        if (this.scene && this.scene.children && typeof this.scene.children.add === 'function') {
            this.scene.children.add(this);
        }
    }

    get displayWidth() {
        return this.width * this.scaleX;
    }

    set displayWidth(val) {
        this.scaleX = val / (this.width || 1);
    }

    get displayHeight() {
        return this.height * this.scaleY;
    }

    set displayHeight(val) {
        this.scaleY = val / (this.height || 1);
    }

    setPosition(x, y) {
        this.x = x;
        this.y = y;
        return this;
    }

    setDepth(d) {
        this.depth = d;
        return this;
    }

    setAlpha(a) {
        this.alpha = a;
        return this;
    }

    setVisible(v) {
        this.visible = Boolean(v);
        return this;
    }

    setActive(a) {
        this.active = Boolean(a);
        return this;
    }

    setOrigin(ox = 0.5, oy = ox) {
        this.originX = ox;
        this.originY = oy;
        return this;
    }

    setScale(sx = 1, sy = sx) {
        this.scaleX = sx;
        this.scaleY = sy;
        return this;
    }

    setScrollFactor(x = 1, y = x) {
        this.scrollFactorX = x;
        this.scrollFactorY = y;
        return this;
    }

    setFlipX(value) {
        this.flipX = Boolean(value);
        return this;
    }

    setFlipY(value) {
        this.flipY = Boolean(value);
        return this;
    }

    setFlip(x, y = x) {
        this.flipX = Boolean(x);
        this.flipY = Boolean(y);
        return this;
    }

    setDisplaySize(w, h) {
        this.displayWidth = w;
        this.displayHeight = h;
        return this;
    }

    setTint(color) {
        this.tint = color;
        this.isTinted = true;
        return this;
    }

    setTintFill(color) {
        this.tint = color;
        this.isTinted = true;
        return this;
    }

    clearTint() {
        this.tint = 0xffffff;
        this.isTinted = false;
        return this;
    }

    setBlendMode(bm) {
        this.blendMode = bm;
        return this;
    }

    setCollideWorldBounds(b) {
        if (this.body) this.body.collideWorldBounds = Boolean(b);
        return this;
    }

    setImmovable(b) {
        if (this.body) this.body.immovable = Boolean(b);
        return this;
    }

    setVelocity(vx, vy) {
        if (this.body) this.body.setVelocity(vx, vy);
        return this;
    }

    setVelocityX(vx) {
        if (this.body) this.body.setVelocityX(vx);
        return this;
    }

    setVelocityY(vy) {
        if (this.body) this.body.setVelocityY(vy);
        return this;
    }

    destroy() {
        this.active = false;
        this.visible = false;
        if (this.body) this.body.enable = false;
        if (this.scene && this.scene.children && typeof this.scene.children.remove === 'function') {
            this.scene.children.remove(this);
        }
        this.emit('destroy', this);
        this.removeAllListeners();
    }
}

class Sprite extends GameObject {
    constructor(scene, x, y, texture = '', frame = 0) {
        super(scene, x, y, 'Sprite');
        this.texture = { key: texture };
        this.frame = { name: frame };
        this.width = 64;
        this.height = 64;
        this.anims = {
            isPlaying: false,
            isPaused: false,
            timeScale: 1,
            currentAnim: null,
            currentFrame: { index: 1 },
            play: (key, ignoreIfPlaying = false) => {
                const resolvedKey = (key && typeof key === 'object') ? key.key : key;
                if (ignoreIfPlaying && this.anims.isPlaying && this.anims.currentAnim === resolvedKey) {
                    return this;
                }
                this.anims.isPlaying = true;
                this.anims.isPaused = false;
                this.anims.currentAnim = resolvedKey;
                return this;
            },
            stop: () => {
                this.anims.isPlaying = false;
                this.anims.isPaused = false;
                return this;
            },
            pause: () => {
                this.anims.isPaused = true;
                return this;
            },
            resume: () => {
                this.anims.isPaused = false;
                return this;
            }
        };
    }

    play(key, ignoreIfPlaying = false) {
        return this.anims.play(key, ignoreIfPlaying);
    }

    setTexture(key, frame) {
        this.texture.key = key;
        if (frame !== undefined) this.frame.name = frame;
        return this;
    }

    setFrame(f) {
        this.frame.name = f;
        return this;
    }

    preUpdate(time, delta) {
        // Lifecycle hook
    }
}

class Image extends GameObject {
    constructor(scene, x, y, texture = '', frame = 0) {
        super(scene, x, y, 'Image');
        this.texture = { key: texture };
        this.frame = { name: frame };
    }
}

class TileSprite extends Sprite {
    constructor(scene, x, y, width = 32, height = 32, texture = '', frame = 0) {
        super(scene, x, y, texture, frame);
        this.type = 'TileSprite';
        this.width = width;
        this.height = height;
        this.tilePositionX = 0;
        this.tilePositionY = 0;
        this.tileScaleX = 1;
        this.tileScaleY = 1;
    }

    setTilePosition(x = 0, y = 0) {
        this.tilePositionX = x;
        this.tilePositionY = y;
        return this;
    }

    setTileScale(x = 1, y = x) {
        this.tileScaleX = x;
        this.tileScaleY = y;
        return this;
    }
}

class Zone extends GameObject {
    constructor(scene, x, y, width = 32, height = 32) {
        super(scene, x, y, 'Zone');
        this.width = width;
        this.height = height;
    }

    setInteractive() {
        return this;
    }
}

class Group extends EventEmitter {
    constructor(scene, children = []) {
        super();
        this.scene = scene;
        this.children = [];
        if (Array.isArray(children)) {
            for (const c of children) this.add(c);
        }
    }

    add(child) {
        if (child && !this.children.includes(child)) {
            this.children.push(child);
        }
        return this;
    }

    remove(child) {
        const idx = this.children.indexOf(child);
        if (idx !== -1) {
            this.children.splice(idx, 1);
        }
        return this;
    }

    getChildren() {
        return this.children.slice();
    }

    clear(destroyChildren = false) {
        if (destroyChildren) {
            for (const child of this.children) {
                if (child && child.destroy) child.destroy();
            }
        }
        this.children = [];
        return this;
    }

    setVisible(v) {
        for (const child of this.children) {
            if (child && child.setVisible) child.setVisible(v);
        }
        return this;
    }

    setAlpha(a) {
        for (const child of this.children) {
            if (child && child.setAlpha) child.setAlpha(a);
        }
        return this;
    }

    setDepth(d) {
        for (const child of this.children) {
            if (child && child.setDepth) child.setDepth(d);
        }
        return this;
    }

    setPosition(x, y) {
        for (const child of this.children) {
            if (child && child.setPosition) child.setPosition(x, y);
        }
        return this;
    }

    countActive(value = true) {
        const expected = Boolean(value);
        let count = 0;
        for (const child of this.children) {
            if (child && Boolean(child.active) === expected) {
                count++;
            }
        }
        return count;
    }
}

class Graphics extends GameObject {
    constructor(scene, options) {
        super(scene, 0, 0, 'Graphics');
        this.commands = [];
    }

    clear() {
        this.commands = [];
        return this;
    }

    fillStyle(color, alpha = 1) {
        this.commands.push({ op: 'fillStyle', color, alpha });
        return this;
    }

    lineStyle(width, color, alpha = 1) {
        this.commands.push({ op: 'lineStyle', width, color, alpha });
        return this;
    }

    fillRect(x, y, w, h) {
        this.commands.push({ op: 'fillRect', x, y, w, h });
        return this;
    }

    strokeRect(x, y, w, h) {
        this.commands.push({ op: 'strokeRect', x, y, w, h });
        return this;
    }

    fillRoundedRect(x, y, w, h, radius = 0) {
        this.commands.push({ op: 'fillRoundedRect', x, y, w, h, radius });
        return this;
    }

    fillEllipse(x, y, w, h) {
        this.commands.push({ op: 'fillEllipse', x, y, w, h });
        return this;
    }

    strokeEllipse(x, y, w, h) {
        this.commands.push({ op: 'strokeEllipse', x, y, w, h });
        return this;
    }

    fillCircle(x, y, radius) {
        this.commands.push({ op: 'fillCircle', x, y, radius });
        return this;
    }

    strokeCircle(x, y, radius) {
        this.commands.push({ op: 'strokeCircle', x, y, radius });
        return this;
    }

    generateTexture(key, width, height) {
        if (this.scene && this.scene.textures) {
            this.scene.textures.add(key, width, height);
        }
        return this;
    }

    strokeRoundedRect(x, y, w, h, radius = 0) {
        this.commands.push({ op: 'strokeRoundedRect', x, y, w, h, radius });
        return this;
    }

    beginPath() {
        this.commands.push({ op: 'beginPath' });
        return this;
    }

    arc(x, y, radius, startAngle, endAngle, anticlockwise = false) {
        this.commands.push({ op: 'arc', x, y, radius, startAngle, endAngle, anticlockwise });
        return this;
    }

    moveTo(x, y) {
        this.commands.push({ op: 'moveTo', x, y });
        return this;
    }

    lineTo(x, y) {
        this.commands.push({ op: 'lineTo', x, y });
        return this;
    }

    closePath() {
        this.commands.push({ op: 'closePath' });
        return this;
    }

    slice(x, y, radius, startAngle, endAngle, anticlockwise = false) {
        this.commands.push({ op: 'slice', x, y, radius, startAngle, endAngle, anticlockwise });
        return this;
    }

    fillPath() {
        this.commands.push({ op: 'fillPath' });
        return this;
    }

    strokePath() {
        this.commands.push({ op: 'strokePath' });
        return this;
    }
}

class Text extends GameObject {
    constructor(scene, x, y, text = '', style = {}) {
        super(scene, x, y, 'Text');
        this.text = String(text);
        this.style = style;
        this.originX = 0;
        this.originY = 0;
    }

    setText(t) {
        this.text = String(t);
        return this;
    }

    setColor(c) {
        this.style.color = c;
        return this;
    }

    setFontSize(sz) {
        this.style.fontSize = sz;
        return this;
    }

    setInteractive() {
        return this;
    }
}

class Shape extends GameObject {
    constructor(scene, x, y, type = 'Shape') {
        super(scene, x, y, type);
    }
}

class Rectangle extends Shape {
    constructor(scene, x, y, width = 16, height = 16, fillColor = 0xffffff) {
        super(scene, x, y, 'Rectangle');
        this.width = width;
        this.height = height;
        this.fillColor = fillColor;
    }
}

class Circle extends Shape {
    constructor(scene, x, y, radius = 8, fillColor = 0xffffff) {
        super(scene, x, y, 'Circle');
        this.radius = radius;
        this.width = radius * 2;
        this.height = radius * 2;
        this.fillColor = fillColor;
    }
}

class Triangle extends Shape {
    constructor(scene, x, y, x1, y1, x2, y2, x3, y3, fillColor = 0xffffff) {
        super(scene, x, y, 'Triangle');
        this.points = [x1, y1, x2, y2, x3, y3];
        this.fillColor = fillColor;
    }
}

// --- GAMEOBJECT FACTORY ---
class GameObjectFactory {
    constructor(scene) {
        this.scene = scene;
    }

    existing(child) {
        if (!child.scene) child.scene = this.scene;
        if (this.scene && this.scene.children && typeof this.scene.children.add === 'function') {
            this.scene.children.add(child);
        }
        return child;
    }

    sprite(x, y, texture, frame) {
        const s = new Sprite(this.scene, x, y, texture, frame);
        return s;
    }

    image(x, y, texture, frame) {
        const img = new Image(this.scene, x, y, texture, frame);
        return img;
    }

    tileSprite(x, y, width, height, texture, frame) {
        const ts = new TileSprite(this.scene, x, y, width, height, texture, frame);
        return ts;
    }

    zone(x, y, w, h) {
        const z = new Zone(this.scene, x, y, w, h);
        return z;
    }

    group(children) {
        const g = new Group(this.scene, children);
        return g;
    }

    graphics(options) {
        const gr = new Graphics(this.scene, options);
        return gr;
    }

    text(x, y, text, style) {
        const t = new Text(this.scene, x, y, text, style);
        return t;
    }

    rectangle(x, y, w, h, color) {
        const r = new Rectangle(this.scene, x, y, w, h, color);
        return r;
    }

    circle(x, y, radius, color) {
        const c = new Circle(this.scene, x, y, radius, color);
        return c;
    }

    particles(texture) {
        return {
            texture,
            depth: 0,
            setDepth(d) { this.depth = d; return this; },
            createEmitter(config) {
                return {
                    config,
                    stop() { return this; },
                    start() { return this; },
                    setPosition(x, y) { return this; }
                };
            }
        };
    }

    triangle(x, y, x1, y1, x2, y2, x3, y3, color) {
        const t = new Triangle(this.scene, x, y, x1, y1, x2, y2, x3, y3, color);
        return t;
    }
}

// --- AABB OVERLAP RESOLVER ---
function getAABB(obj) {
    if (!obj || !obj.active) return null;
    if (obj.body) {
        return obj.body.enable ? obj.body.getBounds() : null;
    }
    const originX = obj.originX !== undefined ? obj.originX : 0.5;
    const originY = obj.originY !== undefined ? obj.originY : 0.5;
    const scaleX = obj.scaleX !== undefined ? obj.scaleX : 1;
    const scaleY = obj.scaleY !== undefined ? obj.scaleY : 1;
    const w = (obj.width || 32) * scaleX;
    const h = (obj.height || 32) * scaleY;
    const left = obj.x - w * originX;
    const top = obj.y - h * originY;
    return { left, right: left + w, top, bottom: top + h, width: w, height: h };
}

function intersectsAABB(a, b) {
    if (!a || !b) return false;
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

// --- ARCADE PHYSICS SYSTEM ---
class ArcadePhysics {
    constructor(scene) {
        this.scene = scene;
        this.paused = false;
        this._bodies = new Set();
        this.world = {
            gravity: { x: 0, y: 0 },
            setGravity: (x = 0, y = 0) => {
                this.world.gravity.x = x;
                this.world.gravity.y = y;
                return this.world;
            },
            bounds: { x: 0, y: 0, width: 2560, height: 1600 },
            setBounds: (x, y, w, h) => {
                this.world.bounds = { x, y, width: w, height: h };
                return this.world;
            },
            paused: false,
            collide: (obj1, obj2, callback, process, scope) => this.collide(obj1, obj2, callback, process, scope),
            overlap: (obj1, obj2, callback, process, scope) => this.overlap(obj1, obj2, callback, process, scope)
        };
        this.colliders = [];
        this.add = {
            existing: (obj, isStatic = false) => {
                if (!obj.body) {
                    obj.body = new ArcadeBody(obj, isStatic);
                }
                this._bodies.add(obj.body);
                return obj;
            },
            collider: (obj1, obj2, callback, process, scope) => {
                const entry = { obj1, obj2, callback, process, scope, type: 'collider' };
                this.colliders.push(entry);
                return entry;
            },
            overlap: (obj1, obj2, callback, process, scope) => {
                const entry = { obj1, obj2, callback, process, scope, type: 'overlap' };
                this.colliders.push(entry);
                return entry;
            },
            group: (config) => {
                return new Group(this.scene);
            },
            staticGroup: (config) => {
                return new Group(this.scene);
            }
        };
    }

    pause() {
        this.paused = true;
        this.world.paused = true;
        return this;
    }

    resume() {
        this.paused = false;
        this.world.paused = false;
        return this;
    }

    overlap(obj1, obj2, callback, processCallback, callbackContext) {
        const listA = this._resolveTargets(obj1);
        const listB = this._resolveTargets(obj2);
        let anyOverlap = false;

        for (const a of listA) {
            if (!a.active) continue;
            const boundsA = getAABB(a);
            if (!boundsA) continue;

            for (const b of listB) {
                if (!b.active || a === b) continue;
                const boundsB = getAABB(b);
                if (!boundsB) continue;

                if (intersectsAABB(boundsA, boundsB)) {
                    if (!processCallback || processCallback.call(callbackContext || this.scene, a, b)) {
                        anyOverlap = true;
                        if (callback) {
                            callback.call(callbackContext || this.scene, a, b);
                        }
                    }
                }
            }
        }
        return anyOverlap;
    }

    collide(obj1, obj2, callback, processCallback, callbackContext) {
        const listA = this._resolveTargets(obj1);
        const listB = this._resolveTargets(obj2);
        let anyCollide = false;

        for (const a of listA) {
            if (!a || !a.active) continue;
            const bodyA = a.body;
            if (bodyA && !bodyA.enable) continue;

            for (const b of listB) {
                if (!b || !b.active || a === b) continue;
                const bodyB = b.body;
                if (bodyB && !bodyB.enable) continue;

                const boundsA = getAABB(a);
                const boundsB = getAABB(b);
                if (!boundsA || !boundsB || !intersectsAABB(boundsA, boundsB)) continue;

                if (processCallback && !processCallback.call(callbackContext || this.scene, a, b)) {
                    continue;
                }

                anyCollide = true;

                if (bodyA && bodyB) {
                    const aImmovable = Boolean(bodyA.immovable || bodyA.isStatic);
                    const bImmovable = Boolean(bodyB.immovable || bodyB.isStatic);

                    if (!aImmovable || !bImmovable) {
                        const chkA = bodyA.checkCollision || { up: true, down: true, left: true, right: true };
                        const chkB = bodyB.checkCollision || { up: true, down: true, left: true, right: true };

                        const overlapTop = boundsA.bottom - boundsB.top;
                        const overlapBottom = boundsB.bottom - boundsA.top;
                        const overlapLeft = boundsA.right - boundsB.left;
                        const overlapRight = boundsB.right - boundsA.left;

                        const prevA = bodyA.prev || { x: boundsA.left, y: boundsA.top };
                        const prevABottom = prevA.y + boundsA.height;
                        const prevATop = prevA.y;

                        let axis = null;
                        // Prioritize landing on top if A was above B in previous step
                        if (chkA.down && chkB.up && prevABottom <= boundsB.top + 8 && overlapTop > 0 && overlapTop <= Math.max(24, boundsA.height * 0.6)) {
                            axis = 'top';
                        } else if (chkA.up && chkB.down && prevATop >= boundsB.bottom - 8 && overlapBottom > 0 && overlapBottom <= Math.max(24, boundsA.height * 0.6)) {
                            axis = 'bottom';
                        } else {
                            const candidates = [];
                            if (chkA.down && chkB.up) candidates.push({ axis: 'top', dist: overlapTop });
                            if (chkA.up && chkB.down) candidates.push({ axis: 'bottom', dist: overlapBottom });
                            if (chkA.right && chkB.left) candidates.push({ axis: 'left', dist: overlapLeft });
                            if (chkA.left && chkB.right) candidates.push({ axis: 'right', dist: overlapRight });
                            candidates.sort((c1, c2) => c1.dist - c2.dist);
                            if (candidates.length > 0) axis = candidates[0].axis;
                        }

                        if (axis === 'top') {
                            if (!aImmovable && bImmovable) {
                                a.y -= overlapTop;
                                if (bodyA.velocity.y > 0) bodyA.velocity.y = 0;
                                bodyA.blocked.down = true;
                                bodyA.blocked.none = false;
                            } else if (aImmovable && !bImmovable) {
                                b.y += overlapTop;
                                if (bodyB.velocity.y < 0) bodyB.velocity.y = 0;
                                bodyB.blocked.up = true;
                                bodyB.blocked.none = false;
                            } else {
                                a.y -= overlapTop * 0.5;
                                b.y += overlapTop * 0.5;
                                if (bodyA.velocity.y > 0) bodyA.velocity.y = 0;
                                if (bodyB.velocity.y < 0) bodyB.velocity.y = 0;
                            }
                            bodyA.touching.down = true;
                            bodyA.touching.none = false;
                            bodyB.touching.up = true;
                            bodyB.touching.none = false;
                        } else if (axis === 'bottom') {
                            if (!aImmovable && bImmovable) {
                                a.y += overlapBottom;
                                if (bodyA.velocity.y < 0) bodyA.velocity.y = 0;
                                bodyA.blocked.up = true;
                                bodyA.blocked.none = false;
                            } else if (aImmovable && !bImmovable) {
                                b.y -= overlapBottom;
                                if (bodyB.velocity.y > 0) bodyB.velocity.y = 0;
                                bodyB.blocked.down = true;
                                bodyB.blocked.none = false;
                            } else {
                                a.y += overlapBottom * 0.5;
                                b.y -= overlapBottom * 0.5;
                                if (bodyA.velocity.y < 0) bodyA.velocity.y = 0;
                                if (bodyB.velocity.y > 0) bodyB.velocity.y = 0;
                            }
                            bodyA.touching.up = true;
                            bodyA.touching.none = false;
                            bodyB.touching.down = true;
                            bodyB.touching.none = false;
                        } else if (axis === 'left') {
                            if (!aImmovable && bImmovable) {
                                a.x -= overlapLeft;
                                if (bodyA.velocity.x > 0) bodyA.velocity.x = 0;
                                bodyA.blocked.right = true;
                                bodyA.blocked.none = false;
                            } else if (aImmovable && !bImmovable) {
                                b.x += overlapLeft;
                                if (bodyB.velocity.x < 0) bodyB.velocity.x = 0;
                                bodyB.blocked.left = true;
                                bodyB.blocked.none = false;
                            } else {
                                a.x -= overlapLeft * 0.5;
                                b.x += overlapLeft * 0.5;
                                if (bodyA.velocity.x > 0) bodyA.velocity.x = 0;
                                if (bodyB.velocity.x < 0) bodyB.velocity.x = 0;
                            }
                            bodyA.touching.right = true;
                            bodyA.touching.none = false;
                            bodyB.touching.left = true;
                            bodyB.touching.none = false;
                        } else if (axis === 'right') {
                            if (!aImmovable && bImmovable) {
                                a.x += overlapRight;
                                if (bodyA.velocity.x < 0) bodyA.velocity.x = 0;
                                bodyA.blocked.left = true;
                                bodyA.blocked.none = false;
                            } else if (aImmovable && !bImmovable) {
                                b.x -= overlapRight;
                                if (bodyB.velocity.x > 0) bodyB.velocity.x = 0;
                                bodyB.blocked.right = true;
                                bodyB.blocked.none = false;
                            } else {
                                a.x += overlapRight * 0.5;
                                b.x -= overlapRight * 0.5;
                                if (bodyA.velocity.x < 0) bodyA.velocity.x = 0;
                                if (bodyB.velocity.x > 0) bodyB.velocity.x = 0;
                            }
                            bodyA.touching.left = true;
                            bodyA.touching.none = false;
                            bodyB.touching.right = true;
                            bodyB.touching.none = false;
                        }

                        const nextA = bodyA.getBounds();
                        bodyA.x = nextA.left;
                        bodyA.y = nextA.top;
                        const nextB = bodyB.getBounds();
                        bodyB.x = nextB.left;
                        bodyB.y = nextB.top;
                    }
                }

                if (callback) {
                    callback.call(callbackContext || this.scene, a, b);
                }
            }
        }
        return anyCollide;
    }

    _resolveTargets(target) {
        if (!target) return [];
        if (target.getChildren) return target.getChildren();
        if (Array.isArray(target)) return target;
        return [target];
    }

    _collectActiveBodies() {
        const set = new Set();
        for (const b of this._bodies) {
            if (b && b.parent && b.parent.active && b.enable) {
                set.add(b);
            }
        }
        if (this.scene && this.scene.children && Array.isArray(this.scene.children.list)) {
            for (const obj of this.scene.children.list) {
                if (obj && obj.active && obj.body && obj.body.enable) {
                    set.add(obj.body);
                }
            }
        }
        return set;
    }

    step(dtSec = 1 / 60) {
        if (this.paused || (this.world && this.world.paused)) return;
        const dt = (typeof dtSec === 'number' && Number.isFinite(dtSec) && dtSec >= 0) ? dtSec : (1 / 60);

        const bodies = this._collectActiveBodies();
        for (const b of bodies) {
            b.blocked = { up: false, down: false, left: false, right: false, none: true };
            b.touching = { up: false, down: false, left: false, right: false, none: true };

            const preBounds = b.getBounds();
            b.prev = { x: preBounds.left, y: preBounds.top };
            b.prevFrame = { x: preBounds.left, y: preBounds.top };
            b.x = preBounds.left;
            b.y = preBounds.top;

            if (b.isStatic || dt <= 0) continue;

            if (b.allowGravity) {
                const gx = (this.world.gravity ? this.world.gravity.x : 0) + (b.gravity ? b.gravity.x : 0);
                const gy = (this.world.gravity ? this.world.gravity.y : 0) + (b.gravity ? b.gravity.y : 0);
                b.velocity.x += gx * dt;
                b.velocity.y += gy * dt;
            }

            if (b.acceleration) {
                if (b.acceleration.x !== 0) b.velocity.x += b.acceleration.x * dt;
                if (b.acceleration.y !== 0) b.velocity.y += b.acceleration.y * dt;
            }

            if (b.drag) {
                if ((!b.acceleration || b.acceleration.x === 0) && b.drag.x > 0) {
                    const decelX = b.drag.x * dt;
                    if (Math.abs(b.velocity.x) <= decelX) b.velocity.x = 0;
                    else b.velocity.x -= Math.sign(b.velocity.x) * decelX;
                }
                if ((!b.acceleration || b.acceleration.y === 0) && b.drag.y > 0) {
                    const decelY = b.drag.y * dt;
                    if (Math.abs(b.velocity.y) <= decelY) b.velocity.y = 0;
                    else b.velocity.y -= Math.sign(b.velocity.y) * decelY;
                }
            }

            if (b.maxVelocity) {
                if (Number.isFinite(b.maxVelocity.x) && Math.abs(b.velocity.x) > b.maxVelocity.x) {
                    b.velocity.x = Math.sign(b.velocity.x) * b.maxVelocity.x;
                }
                if (Number.isFinite(b.maxVelocity.y) && Math.abs(b.velocity.y) > b.maxVelocity.y) {
                    b.velocity.y = Math.sign(b.velocity.y) * b.maxVelocity.y;
                }
            }

            b.parent.x += b.velocity.x * dt;
            b.parent.y += b.velocity.y * dt;

            if (b.collideWorldBounds && this.world && this.world.bounds && (b.velocity.x !== 0 || b.velocity.y !== 0)) {
                const wb = this.world.bounds;
                const cur = b.getBounds();
                if (b.velocity.x < 0 && cur.left < wb.x) {
                    b.parent.x += (wb.x - cur.left);
                    b.velocity.x = 0;
                    b.blocked.left = true;
                    b.blocked.none = false;
                } else if (b.velocity.x > 0 && cur.right > wb.x + wb.width) {
                    b.parent.x -= (cur.right - (wb.x + wb.width));
                    b.velocity.x = 0;
                    b.blocked.right = true;
                    b.blocked.none = false;
                }
                const cur2 = b.getBounds();
                if (b.velocity.y < 0 && cur2.top < wb.y) {
                    b.parent.y += (wb.y - cur2.top);
                    b.velocity.y = 0;
                    b.blocked.up = true;
                    b.blocked.none = false;
                } else if (b.velocity.y > 0 && cur2.bottom > wb.y + wb.height) {
                    b.parent.y -= (cur2.bottom - (wb.y + wb.height));
                    b.velocity.y = 0;
                    b.blocked.down = true;
                    b.blocked.none = false;
                }
            }

            const post = b.getBounds();
            b.x = post.left;
            b.y = post.top;
        }

        for (const entry of this.colliders) {
            if (entry.type === 'collider') {
                this.collide(entry.obj1, entry.obj2, entry.callback, entry.process, entry.scope);
            } else {
                this.overlap(entry.obj1, entry.obj2, entry.callback, entry.process, entry.scope);
            }
        }
    }
}

// --- TWEENS & TIME ---
class TweenManager {
    constructor(scene) {
        this.scene = scene;
        this.activeTweens = [];
    }

    add(config) {
        const tween = {
            config,
            targets: Array.isArray(config.targets) ? config.targets : [config.targets],
            elapsed: 0,
            duration: config.duration || 200,
            yoyo: Boolean(config.yoyo),
            yoyoDone: false,
            complete: false,
            stop() {
                this.complete = true;
            }
        };

        // Immediately apply property changes if simple targets
        for (const t of tween.targets) {
            if (!t) continue;
            if (config.alpha !== undefined) {
                t.alpha = typeof config.alpha === 'object' ? config.alpha.to : config.alpha;
            }
            if (config.x !== undefined) t.x = config.x;
            if (config.y !== undefined) t.y = config.y;
            if (config.scale !== undefined) {
                t.scaleX = typeof config.scale === 'object' ? config.scale.to : config.scale;
                t.scaleY = t.scaleX;
            }
        }

        // Trigger onYoyo or onComplete synchronously or on step
        if (config.onYoyo) {
            try { config.onYoyo.call(config.callbackScope || this.scene); } catch (e) {}
        }
        if (config.onComplete) {
            try { config.onComplete.call(config.callbackScope || this.scene); } catch (e) {}
        }

        this.activeTweens.push(tween);
        return tween;
    }

    killTweensOf(target) {
        this.activeTweens = this.activeTweens.filter(tw => !tw.targets.includes(target));
    }
}

class TimeManager {
    constructor(scene) {
        this.scene = scene;
        this.events = [];
    }

    addEvent(config) {
        const evt = {
            delay: config.delay || 0,
            callback: config.callback,
            callbackScope: config.callbackScope || this.scene,
            args: config.args || [],
            loop: Boolean(config.loop),
            repeat: config.repeat !== undefined ? config.repeat : 0,
            elapsed: 0,
            removed: false,
            remove: () => { evt.removed = true; }
        };
        this.events.push(evt);
        return evt;
    }

    delayedCall(delay, callback, args = [], scope = null) {
        return this.addEvent({
            delay,
            callback,
            callbackScope: scope,
            args
        });
    }

    tick(deltaMs = 16) {
        const toRun = this.events.slice();
        for (const evt of toRun) {
            if (evt.removed) continue;
            evt.elapsed += deltaMs;
            if (evt.elapsed >= evt.delay) {
                evt.elapsed = 0;
                if (evt.callback) {
                    evt.callback.apply(evt.callbackScope, evt.args);
                }
                if (!evt.loop && evt.repeat <= 0) {
                    evt.remove();
                } else if (evt.repeat > 0) {
                    evt.repeat--;
                }
            }
        }
        this.events = this.events.filter(e => !e.removed);
    }

    flush() {
        for (const evt of this.events) {
            if (!evt.removed && evt.callback) {
                evt.callback.apply(evt.callbackScope, evt.args);
                evt.remove();
            }
        }
        this.events = [];
    }
}

// --- CAMERAS & ANIMATIONS ---
class CameraMock {
    constructor() {
        this.scrollX = 0;
        this.scrollY = 0;
        this.zoom = 1;
        this.roundPixels = true;
        this.deadzone = null;
        this.shaking = false;
        this.flashing = false;
        this.followTarget = null;
        this.followRoundPixels = null;
        this.followOffset = { x: 0, y: 0 };
        this.lerp = { x: 1, y: 1 };
        this.bounds = null;
    }
    setBounds(x, y, w, h) {
        this.bounds = { x, y, width: w, height: h };
        return this;
    }
    startFollow(target, roundPixels = false, lerpX = 1, lerpY = lerpX) {
        this.followTarget = target;
        this.followRoundPixels = roundPixels;
        this.roundPixels = Boolean(roundPixels);
        this.lerp = { x: lerpX, y: lerpY };
        return this;
    }
    setDeadzone(width, height) { this.deadzone = { width, height }; return this; }
    setZoom(z) { this.zoom = z; return this; }
    setFollowOffset(x = 0, y = 0) { this.followOffset = { x, y }; return this; }
    setLerp(lx, ly = lx) { this.lerp = { x: lx, y: ly }; return this; }
    getWorldPoint(x, y) {
        const z = this.zoom || 1;
        return {
            x: (x - 400) / z + this.scrollX + 400,
            y: (y - 300) / z + this.scrollY + 300
        };
    }
    fadeIn(duration = 500, r = 255, g = 255, b = 255) { return this; }
    fadeOut(duration = 500, r = 0, g = 0, b = 0) { return this; }
    shake(duration = 100, intensity = 0.01) { this.shaking = true; return this; }
    flash(duration = 500, r = 255, g = 255, b = 255) { this.flashing = true; return this; }
}

class AnimsMock {
    constructor() {
        this.registry = new Map();
    }
    exists(key) {
        return this.registry.has(key);
    }
    create(config) {
        this.registry.set(config.key, config);
        return config;
    }
    generateFrameNumbers(key, config) {
        const frames = [];
        const start = config.start || 0;
        const end = config.end || 0;
        for (let i = start; i <= end; i++) {
            frames.push({ key, frame: i });
        }
        return frames;
    }
}

// --- LOADER MOCK ---
class LoaderMock {
    constructor(scene) {
        this.scene = scene;
        this.queue = new Map();
    }
    image(key, url) {
        this.queue.set(key, { type: 'image', key, url });
        if (this.scene && this.scene.textures) {
            this.scene.textures.add(key, 32, 32);
        }
        return this;
    }
    spritesheet(key, url, frameConfig) {
        this.queue.set(key, { type: 'spritesheet', key, url, frameConfig });
        if (this.scene && this.scene.textures) {
            this.scene.textures.add(key, 32, 32);
        }
        return this;
    }
}

// --- UNIFIED SCENE & SCENE PLUGIN ---
class SceneRegistry {
    constructor() {
        this.scenes = new Map();
    }

    register(key, scene) {
        this.scenes.set(key, scene);
    }

    get(key) {
        return this.scenes.get(key) || null;
    }

    clear() {
        this.scenes.clear();
    }
}

class ScenePlugin {
    constructor(scene, registry) {
        this.currentScene = scene;
        this.registry = registry;
    }

    get(key) {
        return this.registry.get(key);
    }

    launch(key, data = {}) {
        const target = this.registry.get(key);
        if (target) {
            target.active = true;
            target.visible = true;
            if (target.init) target.init(data);
            if (target.preload) target.preload();
            if (target.create) target.create(data);
        }
        return this;
    }

    run(key, data = {}) {
        const target = this.registry.get(key);
        if (target) {
            if (!target.isInitialized) {
                this.launch(key, data);
                target.isInitialized = true;
            } else {
                target.active = true;
                target.visible = true;
                target.isSleeping = false;
                target.isPaused = false;
                if (target.wake) target.wake();
            }
        }
        return this;
    }

    pause(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        if (target) {
            target.isPaused = true;
            target.events.emit('pause');
        }
        return this;
    }

    resume(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        if (target) {
            target.isPaused = false;
            target.events.emit('resume');
        }
        return this;
    }

    sleep(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        if (target) {
            target.isSleeping = true;
            target.active = false;
            target.events.emit('sleep');
        }
        return this;
    }

    wake(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        if (target) {
            target.isSleeping = false;
            target.active = true;
            target.events.emit('wake');
        }
        return this;
    }

    stop(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        if (target) {
            target.active = false;
            target.visible = false;
            target.events.emit('shutdown');
        }
        return this;
    }

    restart(keyOrData = {}, data = {}) {
        const isKey = typeof keyOrData === 'string';
        const target = isKey ? this.registry.get(keyOrData) : this.currentScene;
        const payload = isKey ? data : keyOrData;
        if (!target) return this;
        if (target.stop) target.stop();
        target.active = true;
        target.visible = true;
        if (target.init) target.init(payload);
        if (target.preload) target.preload();
        if (target.create) target.create(payload);
        return this;
    }

    start(key, data = {}) {
        this.stop();
        return this.launch(key, data);
    }

    isActive(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        return Boolean(target && target.active);
    }

    isPaused(key) {
        const target = key ? this.registry.get(key) : this.currentScene;
        return Boolean(target && target.isPaused);
    }
}

// --- DISPLAY LIST ---
class DisplayList {
    constructor(scene) {
        this.scene = scene;
        this.list = [];
    }
    add(child) {
        if (child && !this.list.includes(child)) {
            this.list.push(child);
        }
        return child;
    }
    remove(child) {
        const idx = this.list.indexOf(child);
        if (idx !== -1) {
            this.list.splice(idx, 1);
        }
        return child;
    }
    getChildren() {
        return this.list.slice();
    }
    each(fn, scope) {
        for (const child of this.list.slice()) {
            fn.call(scope || child, child);
        }
    }
}

// --- BASE PHASER SCENE ---
class PhaserScene {
    constructor(config) {
        const key = typeof config === 'string' ? config : (config && config.key ? config.key : this.constructor.name);
        this.key = key;
        this.active = true;
        this.visible = true;
        this.isPaused = false;
        this.isSleeping = false;
        this.isInitialized = false;

        this.children = new DisplayList(this);
        this.sys = { scene: this, displayList: this.children, isPaused: () => Boolean(this.isPaused) };
        this.events = new EventEmitter();
        this.add = new GameObjectFactory(this);
        this.make = {
            graphics: (opts) => this.add.graphics(opts)
        };
        this.textures = {
            _textures: new Map(),
            exists(key) { return this._textures.has(key); },
            get(key) { return this._textures.get(key) || { key }; },
            add(key, width, height) { this._textures.set(key, { key, width, height }); }
        };
        this.physics = new ArcadePhysics(this);
        const inputEmitter = new EventEmitter();
        const gamepadEmitter = new EventEmitter();
        gamepadEmitter.pad1 = null;
        this.input = {
            keyboard: new KeyboardPlugin(),
            gamepad: gamepadEmitter,
            mouse: { disableContextMenu() {} },
            on: (evt, fn, ctx) => inputEmitter.on(evt, fn, ctx),
            off: (evt, fn, ctx) => inputEmitter.off(evt, fn, ctx),
            emit: (evt, ...args) => inputEmitter.emit(evt, ...args)
        };
        this.tweens = new TweenManager(this);
        this.time = new TimeManager(this);
        this.cameras = {
            main: new CameraMock()
        };
        this.anims = new AnimsMock();
        this.load = new LoaderMock(this);

        // ScenePlugin will be attached by SceneRegistry runner
        this.scene = null;
    }

    init(data) {}
    preload() {}
    create(data) {}
    update(time, delta) {}
}

// --- ROOT PHASER OBJECT ---
const Phaser = {
    Scene: PhaserScene,
    Math: PhaserMath,
    BlendModes,
    Utils: {
        Array: {
            GetRandom: (arr) => (arr && arr.length > 0 ? arr[0] : null)
        }
    },
    Input: {
        Keyboard: {
            KeyCodes,
            Key,
            JustDown: (k) => Boolean(k && k.isJustDown)
        }
    },
    Physics: {
        Arcade: {
            Sprite,
            Body: ArcadeBody
        }
    },
    GameObjects: {
        GameObject,
        Sprite,
        Image,
        TileSprite,
        Zone,
        Group,
        Graphics,
        Text,
        Rectangle,
        Circle,
        Triangle
    }
};

// --- LIGHTWEIGHT NODE DOM MOCK (for Hybrid UI Controllers without external deps) ---
function createHeadlessDOM(win) {
    const docListeners = new Map();
    const winListeners = new Map();

    function addListenerToMap(map, type, fn, options) {
        if (typeof fn !== 'function') return;
        const capture = typeof options === 'boolean' ? options : Boolean(options && options.capture);
        if (!map.has(type)) map.set(type, []);
        const list = map.get(type);
        if (!list.some(e => e.fn === fn && e.capture === capture)) {
            list.push({ fn, capture });
        }
    }

    function removeListenerFromMap(map, type, fn, options) {
        if (!map.has(type)) return;
        const capture = typeof options === 'boolean' ? options : Boolean(options && options.capture);
        const filtered = map.get(type).filter(e => !(e.fn === fn && e.capture === capture));
        if (filtered.length > 0) map.set(type, filtered);
        else map.delete(type);
    }

    function parsePx(val) {
        if (typeof val === 'number' && Number.isFinite(val)) return val;
        if (typeof val === 'string') {
            const m = val.match(/^(-?\d+(?:\.\d+)?)px$/i);
            if (m) return parseFloat(m[1]);
        }
        return null;
    }

    function toCamelCase(str) {
        return String(str).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    }

    function toKebabCase(str) {
        return String(str).replace(/([A-Z])/g, (m) => `-${m.toLowerCase()}`);
    }

    function matchesSingleSelector(el, rawSel) {
        if (!el || el.nodeType !== 1) return false;
        let sel = rawSel.trim();
        if (!sel) return false;
        if (sel === '*') return true;

        // Extract attribute selectors [attr] or [attr="val"]
        const attrChecks = [];
        sel = sel.replace(/\[([^\]]+)\]/g, (_, inner) => {
            const eqIdx = inner.indexOf('=');
            if (eqIdx === -1) {
                attrChecks.push({ name: inner.trim(), hasVal: false });
            } else {
                const name = inner.slice(0, eqIdx).trim();
                let val = inner.slice(eqIdx + 1).trim();
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.slice(1, -1);
                }
                attrChecks.push({ name, hasVal: true, val });
            }
            return '';
        });

        // Extract #id and .class tokens and optional leading tag
        let tag = null;
        let id = null;
        const classes = [];
        const tokenRegex = /([#.][A-Za-z0-9_-]+)|([A-Za-z0-9_-]+)/g;
        let match;
        while ((match = tokenRegex.exec(sel)) !== null) {
            const tok = match[0];
            if (tok.startsWith('#')) id = tok.slice(1);
            else if (tok.startsWith('.')) classes.push(tok.slice(1));
            else tag = tok.toUpperCase();
        }

        if (tag && el.tagName !== tag) return false;
        if (id && el.id !== id) return false;
        for (let i = 0; i < classes.length; i++) {
            if (!el.classList.contains(classes[i])) return false;
        }
        for (let i = 0; i < attrChecks.length; i++) {
            const ac = attrChecks[i];
            if (!el.hasAttribute(ac.name)) return false;
            if (ac.hasVal && String(el.getAttribute(ac.name)) !== ac.val) return false;
        }
        return true;
    }

    function matchesSelector(el, selector) {
        if (!selector || typeof selector !== 'string') return false;
        const groups = selector.split(',');
        for (let g = 0; g < groups.length; g++) {
            const parts = groups[g].trim().split(/\s+/).filter(Boolean);
            if (parts.length === 0) continue;
            if (!matchesSingleSelector(el, parts[parts.length - 1])) continue;
            if (parts.length === 1) return true;
            let cur = el.parentNode;
            let idx = parts.length - 2;
            while (cur && idx >= 0) {
                if (matchesSingleSelector(cur, parts[idx])) idx--;
                cur = cur.parentNode;
            }
            if (idx < 0) return true;
        }
        return false;
    }

    class MockClassList {
        constructor(el) {
            this._el = el;
            this._set = new Set();
        }
        _syncFromString(str) {
            this._set.clear();
            String(str || '').split(/\s+/).filter(Boolean).forEach(c => this._set.add(c));
        }
        _toString() {
            return Array.from(this._set).join(' ');
        }
        add(...tokens) {
            tokens.forEach(t => { if (t) this._set.add(String(t)); });
            this._el._className = this._toString();
        }
        remove(...tokens) {
            tokens.forEach(t => this._set.delete(String(t)));
            this._el._className = this._toString();
        }
        toggle(token, force) {
            const key = String(token);
            if (force === undefined) {
                if (this._set.has(key)) {
                    this._set.delete(key);
                    this._el._className = this._toString();
                    return false;
                }
                this._set.add(key);
                this._el._className = this._toString();
                return true;
            }
            if (force) this._set.add(key);
            else this._set.delete(key);
            this._el._className = this._toString();
            return Boolean(force);
        }
        contains(token) {
            return this._set.has(String(token));
        }
    }

    class MockStyle {
        constructor() {
            this._props = new Map();
        }
        setProperty(k, v) {
            const val = v === undefined || v === null ? '' : String(v);
            this._props.set(String(k), val);
            this[k] = val;
        }
        getPropertyValue(k) {
            if (this._props.has(String(k))) return this._props.get(String(k));
            return this[k] !== undefined ? String(this[k]) : '';
        }
        removeProperty(k) {
            this._props.delete(String(k));
            delete this[k];
        }
    }

    class MockDOMElement {
        constructor(tagName = 'div') {
            this.nodeType = 1;
            this.tagName = String(tagName).toUpperCase();
            this._id = '';
            this._className = '';
            this.classList = new MockClassList(this);
            this.style = new MockStyle();
            this.attributes = new Map();
            const self = this;
            this.dataset = new Proxy({}, {
                get(target, prop) {
                    if (typeof prop !== 'string') return undefined;
                    return target[prop];
                },
                set(target, prop, val) {
                    if (typeof prop === 'string') {
                        target[prop] = String(val);
                        self.attributes.set(`data-${toKebabCase(prop)}`, String(val));
                    }
                    return true;
                },
                deleteProperty(target, prop) {
                    if (typeof prop === 'string') {
                        delete target[prop];
                        self.attributes.delete(`data-${toKebabCase(prop)}`);
                    }
                    return true;
                }
            });
            this.children = [];
            this.parentNode = null;
            this._textContent = '';
            this._hidden = false;
            this._disabled = false;
            this.checked = false;
            this.type = '';
            this.value = '';
            this.tabIndex = -1;
            this.draggable = false;
            this.src = '';
            this.alt = '';
            this.width = 0;
            this.height = 0;
            this.title = '';
            this.selectionStart = 0;
            this.selectionEnd = 0;
            this._listeners = new Map();
            this._mockRect = null;
        }

        get id() { return this._id; }
        set id(v) {
            this._id = String(v || '');
            if (this._id) this.attributes.set('id', this._id);
            else this.attributes.delete('id');
        }

        get className() { return this._className; }
        set className(v) {
            this._className = String(v || '');
            this.classList._syncFromString(this._className);
            if (this._className) this.attributes.set('class', this._className);
            else this.attributes.delete('class');
        }

        get hidden() { return this._hidden; }
        set hidden(v) {
            this._hidden = Boolean(v);
            if (this._hidden) this.attributes.set('hidden', '');
            else this.attributes.delete('hidden');
        }

        get disabled() { return this._disabled; }
        set disabled(v) {
            this._disabled = Boolean(v);
            if (this._disabled) this.attributes.set('disabled', '');
            else this.attributes.delete('disabled');
        }

        get innerHTML() {
            return this._textContent;
        }
        set innerHTML(val) {
            for (let i = 0; i < this.children.length; i++) {
                this.children[i].parentNode = null;
            }
            this.children = [];
            this._textContent = val === undefined || val === null ? '' : String(val);
        }

        get textContent() {
            if (this.children.length === 0) return this._textContent;
            return this.children.map(c => c.textContent).join('');
        }
        set textContent(val) {
            for (let i = 0; i < this.children.length; i++) {
                this.children[i].parentNode = null;
            }
            this.children = [];
            this._textContent = val === undefined || val === null ? '' : String(val);
        }

        get innerText() { return this.textContent; }
        set innerText(val) { this.textContent = val; }

        setAttribute(name, value) {
            const k = String(name).toLowerCase();
            const v = value === undefined || value === null ? '' : String(value);
            this.attributes.set(k, v);
            if (k === 'id') this._id = v;
            else if (k === 'class') { this._className = v; this.classList._syncFromString(v); }
            else if (k === 'hidden') this._hidden = true;
            else if (k === 'disabled') this._disabled = true;
            else if (k === 'tabindex') this.tabIndex = Number(v);
            else if (k === 'type') this.type = v;
            else if (k === 'value') this.value = v;
            else if (k.startsWith('data-')) this.dataset[toCamelCase(k.slice(5))] = v;
        }

        getAttribute(name) {
            const k = String(name).toLowerCase();
            if (k === 'id') return this._id || null;
            if (k === 'class') return this._className || null;
            if (k === 'tabindex') return this.attributes.has('tabindex') ? this.attributes.get('tabindex') : null;
            return this.attributes.has(k) ? this.attributes.get(k) : null;
        }

        removeAttribute(name) {
            const k = String(name).toLowerCase();
            this.attributes.delete(k);
            if (k === 'id') this._id = '';
            else if (k === 'class') { this._className = ''; this.classList._syncFromString(''); }
            else if (k === 'hidden') this._hidden = false;
            else if (k === 'disabled') this._disabled = false;
            else if (k === 'tabindex') this.tabIndex = -1;
            else if (k.startsWith('data-')) delete this.dataset[toCamelCase(k.slice(5))];
        }

        hasAttribute(name) {
            const k = String(name).toLowerCase();
            if (k === 'hidden') return this._hidden;
            if (k === 'disabled') return this._disabled;
            return this.attributes.has(k);
        }

        appendChild(child) {
            if (!child) return child;
            if (child.parentNode && typeof child.parentNode.removeChild === 'function') {
                child.parentNode.removeChild(child);
            }
            child.parentNode = this;
            this.children.push(child);
            return child;
        }

        removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx !== -1) {
                this.children.splice(idx, 1);
                child.parentNode = null;
            }
            return child;
        }

        replaceChildren(...nodes) {
            for (let i = 0; i < this.children.length; i++) {
                this.children[i].parentNode = null;
            }
            this.children = [];
            this._textContent = '';
            for (let i = 0; i < nodes.length; i++) {
                if (nodes[i] && typeof nodes[i] === 'object') this.appendChild(nodes[i]);
            }
        }

        contains(node) {
            let cur = node;
            while (cur) {
                if (cur === this) return true;
                cur = cur.parentNode;
            }
            return false;
        }

        setSelectionRange(start, end) {
            this.selectionStart = start;
            this.selectionEnd = end;
        }

        matches(selector) {
            return matchesSelector(this, selector);
        }

        closest(selector) {
            let cur = this;
            while (cur && cur.nodeType === 1) {
                if (matchesSelector(cur, selector)) return cur;
                cur = cur.parentNode;
            }
            return null;
        }

        querySelectorAll(selector) {
            const out = [];
            const walk = (node) => {
                for (let i = 0; i < node.children.length; i++) {
                    const ch = node.children[i];
                    if (matchesSelector(ch, selector)) out.push(ch);
                    walk(ch);
                }
            };
            walk(this);
            return out;
        }

        querySelector(selector) {
            const walk = (node) => {
                for (let i = 0; i < node.children.length; i++) {
                    const ch = node.children[i];
                    if (matchesSelector(ch, selector)) return ch;
                    const found = walk(ch);
                    if (found) return found;
                }
                return null;
            };
            return walk(this);
        }

        addEventListener(type, fn, options) {
            addListenerToMap(this._listeners, type, fn, options);
        }

        removeEventListener(type, fn, options) {
            removeListenerFromMap(this._listeners, type, fn, options);
        }

        dispatchEvent(rawEvt) {
            const evt = Object.assign({
                type: '',
                bubbles: true,
                cancelable: true,
                defaultPrevented: false,
                target: this,
                currentTarget: this,
                _stopped: false,
                _immStopped: false,
                preventDefault() { if (this.cancelable !== false) this.defaultPrevented = true; },
                stopPropagation() { this._stopped = true; },
                stopImmediatePropagation() { this._stopped = true; this._immStopped = true; }
            }, rawEvt || {});
            evt.target = evt.target || this;

            const path = [];
            let cur = this;
            while (cur) {
                path.push(cur);
                cur = cur.parentNode;
            }
            const ancestorsTopDown = path.slice().reverse();

            // 1. Capture phase (document -> ancestors)
            const docCap = (docListeners.get(evt.type) || []).filter(l => l.capture);
            for (let i = 0; i < docCap.length && !evt._stopped; i++) {
                evt.currentTarget = doc;
                docCap[i].fn.call(doc, evt);
                if (evt._immStopped) break;
            }
            for (let a = 0; a < ancestorsTopDown.length - 1 && !evt._stopped; a++) {
                const node = ancestorsTopDown[a];
                const caps = (node._listeners.get(evt.type) || []).filter(l => l.capture);
                for (let i = 0; i < caps.length; i++) {
                    evt.currentTarget = node;
                    caps[i].fn.call(node, evt);
                    if (evt._immStopped) break;
                }
            }

            // 2. Target & Bubble phases
            for (let p = 0; p < path.length && !evt._stopped; p++) {
                const node = path[p];
                const isTarget = p === 0;
                const list = (node._listeners.get(evt.type) || []).filter(l => isTarget || !l.capture);
                for (let i = 0; i < list.length; i++) {
                    evt.currentTarget = node;
                    list[i].fn.call(node, evt);
                    if (evt._immStopped) break;
                }
                if (evt.bubbles === false) break;
            }

            if (!evt._stopped && evt.bubbles !== false) {
                const docBub = (docListeners.get(evt.type) || []).filter(l => !l.capture);
                for (let i = 0; i < docBub.length; i++) {
                    evt.currentTarget = doc;
                    docBub[i].fn.call(doc, evt);
                    if (evt._immStopped) break;
                }
            }
            return !evt.defaultPrevented;
        }

        focus() {
            const prev = doc.activeElement;
            if (prev === this) return;
            doc.activeElement = this;
            if (prev && typeof prev.dispatchEvent === 'function') {
                prev.dispatchEvent({ type: 'blur', bubbles: false, relatedTarget: this });
                prev.dispatchEvent({ type: 'focusout', bubbles: true, relatedTarget: this });
            }
            this.dispatchEvent({ type: 'focus', bubbles: false, relatedTarget: prev });
            this.dispatchEvent({ type: 'focusin', bubbles: true, relatedTarget: prev });
        }

        blur() {
            if (doc.activeElement !== this) return;
            doc.activeElement = doc.body;
            this.dispatchEvent({ type: 'blur', bubbles: false, relatedTarget: doc.body });
            this.dispatchEvent({ type: 'focusout', bubbles: true, relatedTarget: doc.body });
        }

        click() {
            if (this._disabled) return;
            this.dispatchEvent({ type: 'click', bubbles: true, cancelable: true, button: 0 });
        }

        _isVisiblyHidden() {
            let cur = this;
            while (cur && cur.nodeType === 1) {
                if (cur._hidden || cur.classList.contains('is-hidden') || cur.style.display === 'none') {
                    return true;
                }
                cur = cur.parentNode;
            }
            return !doc.documentElement.contains(this);
        }

        getBoundingClientRect() {
            if (this._mockRect) {
                return Object.assign({}, this._mockRect);
            }
            if (this._isVisiblyHidden()) {
                return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
            }
            const sx = parsePx(this.style.left);
            const sy = parsePx(this.style.top);
            const sw = parsePx(this.style.width);
            const sh = parsePx(this.style.height);
            if (sx !== null || sy !== null || sw !== null || sh !== null) {
                const l = sx !== null ? sx : 0;
                const t = sy !== null ? sy : 0;
                const w = sw !== null ? sw : 160;
                const h = sh !== null ? sh : 40;
                return { left: l, top: t, right: l + w, bottom: t + h, width: w, height: h };
            }
            if (this.id === 'game-container' || this.id === 'ui-overlay' || this.tagName === 'CANVAS' || this.classList.contains('hybrid-modal-backdrop')) {
                return { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };
            }
            if (this.classList.contains('hybrid-modal')) {
                return { left: 32, top: 24, right: 768, bottom: 576, width: 736, height: 552 };
            }
            if (this.classList.contains('hybrid-equip-slot') && this.parentNode) {
                const idx = Math.max(0, this.parentNode.children.indexOf(this));
                const top = 130 + idx * 54;
                return { left: 480, top, right: 740, bottom: top + 46, width: 260, height: 46 };
            }
            if (this.classList.contains('hybrid-inv-cell') && this.parentNode) {
                const idx = Math.max(0, this.parentNode.children.indexOf(this));
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const left = 56 + col * 116;
                const top = 160 + row * 86;
                return { left, top, right: left + 108, bottom: top + 78, width: 108, height: 78 };
            }
            if (this.classList.contains('hybrid-discard-zone')) {
                return { left: 480, top: 470, right: 740, bottom: 510, width: 260, height: 40 };
            }
            return { left: 48, top: 48, right: 208, bottom: 88, width: 160, height: 40 };
        }
    }

    const htmlEl = new MockDOMElement('html');
    const bodyEl = new MockDOMElement('body');
    htmlEl.appendChild(bodyEl);
    const liveRegion = new MockDOMElement('div');
    liveRegion.id = 'aria-live-region';
    bodyEl.appendChild(liveRegion);

    const doc = {
        documentElement: htmlEl,
        body: bodyEl,
        activeElement: bodyEl,
        createElement(tag) {
            return new MockDOMElement(tag);
        },
        getElementById(id) {
            if (!id) return null;
            const walk = (node) => {
                if (node.id === id) return node;
                for (let i = 0; i < node.children.length; i++) {
                    const found = walk(node.children[i]);
                    if (found) return found;
                }
                return null;
            };
            return walk(htmlEl);
        },
        querySelector(sel) {
            return htmlEl.querySelector(sel);
        },
        querySelectorAll(sel) {
            return htmlEl.querySelectorAll(sel);
        },
        elementsFromPoint(x, y) {
            const hits = [];
            const walk = (node) => {
                for (let i = node.children.length - 1; i >= 0; i--) {
                    const ch = node.children[i];
                    walk(ch);
                    const r = ch.getBoundingClientRect();
                    if (r.width > 0 && r.height > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
                        hits.push(ch);
                    }
                }
            };
            walk(bodyEl);
            return hits;
        },
        elementFromPoint(x, y) {
            const hits = this.elementsFromPoint(x, y);
            for (let i = 0; i < hits.length; i++) {
                if (hits[i].style.pointerEvents !== 'none') return hits[i];
            }
            return null;
        },
        addEventListener(type, fn, options) {
            addListenerToMap(docListeners, type, fn, options);
        },
        removeEventListener(type, fn, options) {
            removeListenerFromMap(docListeners, type, fn, options);
        },
        dispatchEvent(evt) {
            const e = Object.assign({
                type: '',
                target: doc,
                currentTarget: doc,
                defaultPrevented: false,
                _stopped: false,
                preventDefault() { this.defaultPrevented = true; },
                stopPropagation() { this._stopped = true; }
            }, evt || {});
            const list = (docListeners.get(e.type) || []).slice();
            for (let i = 0; i < list.length && !e._stopped; i++) {
                list[i].fn.call(doc, e);
            }
            return !e.defaultPrevented;
        }
    };

    win.innerWidth = 800;
    win.innerHeight = 600;
    win.addEventListener = (type, fn, options) => addListenerToMap(winListeners, type, fn, options);
    win.removeEventListener = (type, fn, options) => removeListenerFromMap(winListeners, type, fn, options);
    win.dispatchEvent = (evt) => {
        const e = Object.assign({
            type: '',
            target: win,
            currentTarget: win,
            defaultPrevented: false,
            _stopped: false,
            preventDefault() { this.defaultPrevented = true; },
            stopPropagation() { this._stopped = true; }
        }, evt || {});
        const list = (winListeners.get(e.type) || []).slice();
        for (let i = 0; i < list.length && !e._stopped; i++) {
            list[i].fn.call(win, e);
        }
        return !e.defaultPrevented;
    };

    return doc;
}

// --- HARNESS BUILDER & ENVIRONMENT SETUP ---
function setupHeadlessEnvironment(rootDir = path.resolve(__dirname, '../..')) {
    // 1. Globals
    global.window = global;
    global.Phaser = Phaser;

    // LocalStorage mock
    global.localStorage = {
        _data: {},
        getItem(key) { return this._data.hasOwnProperty(key) ? this._data[key] : null; },
        setItem(key, val) { this._data[key] = String(val); },
        removeItem(key) { delete this._data[key]; },
        clear() { this._data = {}; }
    };

    // Lightweight Node DOM mock (#ui-overlay NOT mounted by default to preserve existing 367 tests)
    global.document = createHeadlessDOM(global.window);

    // Audio Manager mock (SFX + Bande originale adaptative)
    const AudioManager = require(path.join(rootDir, 'src/managers/AudioManager.js'));
    const AUDIO_TRACKS = AudioManager.AUDIO_TRACKS;
    global.AudioManager = AudioManager;
    global.AUDIO_TRACKS = AUDIO_TRACKS;

    const audioLogs = [];
    const musicLogs = [];
    global.audioManager = {
        logs: audioLogs,
        musicLogs,
        tracks: AUDIO_TRACKS,
        currentTrackId: null,
        currentVolumeScale: 1.0,
        musicVolume: 1.0,
        sfxVolume: 1.0,
        muted: false,
        play(sound) {
            audioLogs.push(sound);
        },
        playMusic(trackId, options = {}) {
            const opts = Object.assign({ volumeScale: 1.0 }, options || {});
            this.currentTrackId = trackId;
            this.currentVolumeScale = opts.volumeScale;
            musicLogs.push({ trackId, options: opts });
            return true;
        },
        stopMusic() {
            this.currentTrackId = null;
            this.currentVolumeScale = 1.0;
        },
        toggleMute() {
            this.muted = !this.muted;
            return this.muted;
        },
        isMuted() {
            return Boolean(this.muted);
        },
        setMusicVolume(v) {
            const n = Number(v);
            if (Number.isFinite(n)) this.musicVolume = Math.max(0, Math.min(1, n));
            return this.musicVolume;
        },
        setSfxVolume(v) {
            const n = Number(v);
            if (Number.isFinite(n)) this.sfxVolume = Math.max(0, Math.min(1, n));
            return this.sfxVolume;
        },
        resolveTrackForContext(mapName, zoneDangerLevel, isIndoor) {
            return AudioManager.resolveTrackForContext(mapName, zoneDangerLevel, isIndoor);
        },
        clear() {
            audioLogs.length = 0;
            musicLogs.length = 0;
        }
    };

    // Announce mock
    const announceLogs = [];
    global.announce = (msg) => {
        announceLogs.push(msg);
    };

    // 2. Load Core Modules
    const GameConfig = require(path.join(rootDir, 'src/data/config.js'));
    const QuestsData = require(path.join(rootDir, 'src/data/quests.js'));
    const {
        ASSET_KEYS,
        ASSET_MANIFEST,
        LEGACY_ALIASES,
        getAsset,
        preloadSceneAssets,
        applyAssetOrigin
    } = require(path.join(rootDir, 'src/data/assets.js'));
    const GameManager = require(path.join(rootDir, 'src/managers/GameManager.js'));
    const { InputManager, InputActions, GAMEPAD_BUTTONS } = require(path.join(rootDir, 'src/managers/InputManager.js'));
    const { MapDiscoverySystem, DANGER_LEVELS } = require(path.join(rootDir, 'src/systems/MapDiscoverySystem.js'));
    const DepthSortSystem = require(path.join(rootDir, 'src/systems/DepthSortSystem.js'));
    const { TerrainRenderer } = require(path.join(rootDir, 'src/systems/TerrainRenderer.js'));
    const { InteractionManager, Interactable } = require(path.join(rootDir, 'src/systems/InteractionManager.js'));
    const { PathfindingManager } = require(path.join(rootDir, 'src/systems/PathfindingManager.js'));
    const AmbientLifeSystem = require(path.join(rootDir, 'src/systems/AmbientLifeSystem.js'));
    const { ThemeManager, TOYA_PALETTE, themeManager } = require(path.join(rootDir, 'src/ui/ThemeManager.js'));
    const { CursorManager, CURSOR_TYPES, PIXEL_CURSORS, cursorManager } = require(path.join(rootDir, 'src/ui/CursorManager.js'));
    const { TooltipManager, tooltipManager } = require(path.join(rootDir, 'src/ui/TooltipManager.js'));
    const { NotificationManager, NOTIF_STYLES, notificationManager } = require(path.join(rootDir, 'src/ui/NotificationManager.js'));
    const { ContextMenuManager, contextMenuManager } = require(path.join(rootDir, 'src/ui/ContextMenuManager.js'));
    const { UIManager, uiManager } = require(path.join(rootDir, 'src/ui/UIManager.js'));
    const { ActionBar, ACTION_BAR_SLOTS } = require(path.join(rootDir, 'src/ui/ActionBar.js'));
    const { Minimap } = require(path.join(rootDir, 'src/ui/Minimap.js'));
    const { HybridUIManager, hybridUI } = require(path.join(rootDir, 'src/ui/dom/HybridUIManager.js'));
    const { TooltipController, tooltipController } = require(path.join(rootDir, 'src/ui/dom/TooltipController.js'));
    const { ContextMenuController, contextMenuController } = require(path.join(rootDir, 'src/ui/dom/ContextMenuController.js'));
    const { InventoryController, inventoryController } = require(path.join(rootDir, 'src/ui/dom/InventoryController.js'));
    const { CraftingController, craftingController } = require(path.join(rootDir, 'src/ui/dom/CraftingController.js'));
    const { InputContextController, inputContextController } = require(path.join(rootDir, 'src/ui/dom/InputContextController.js'));
    const ResourceNode = require(path.join(rootDir, 'src/objects/ResourceNode.js'));
    const Pickup = require(path.join(rootDir, 'src/objects/Pickup.js'));
    global.GameConfig = GameConfig;
    global.QuestsData = QuestsData;
    global.ASSET_KEYS = ASSET_KEYS;
    global.ASSET_MANIFEST = ASSET_MANIFEST;
    global.LEGACY_ALIASES = LEGACY_ALIASES;
    global.getAsset = getAsset;
    global.preloadSceneAssets = preloadSceneAssets;
    global.applyAssetOrigin = applyAssetOrigin;
    global.GameManager = GameManager;
    global.InputManager = InputManager;
    global.InputActions = InputActions;
    global.GAMEPAD_BUTTONS = GAMEPAD_BUTTONS;
    global.MapDiscoverySystem = MapDiscoverySystem;
    global.DANGER_LEVELS = DANGER_LEVELS;
    global.DepthSortSystem = DepthSortSystem;
    global.TerrainRenderer = TerrainRenderer;
    global.InteractionManager = InteractionManager;
    global.Interactable = Interactable;
    global.PathfindingManager = PathfindingManager;
    global.AmbientLifeSystem = AmbientLifeSystem;
    global.ThemeManager = ThemeManager;
    global.TOYA_PALETTE = TOYA_PALETTE;
    global.themeManager = themeManager;
    global.CursorManager = CursorManager;
    global.CURSOR_TYPES = CURSOR_TYPES;
    global.PIXEL_CURSORS = PIXEL_CURSORS;
    global.cursorManager = cursorManager;
    global.TooltipManager = TooltipManager;
    global.tooltipManager = tooltipManager;
    global.NotificationManager = NotificationManager;
    global.NOTIF_STYLES = NOTIF_STYLES;
    global.notificationManager = notificationManager;
    global.ContextMenuManager = ContextMenuManager;
    global.contextMenuManager = contextMenuManager;
    global.UIManager = UIManager;
    global.uiManager = uiManager;
    global.ActionBar = ActionBar;
    global.ACTION_BAR_SLOTS = ACTION_BAR_SLOTS;
    global.Minimap = Minimap;
    global.HybridUIManager = HybridUIManager;
    global.hybridUI = hybridUI;
    global.TooltipController = TooltipController;
    global.tooltipController = tooltipController;
    global.ContextMenuController = ContextMenuController;
    global.contextMenuController = contextMenuController;
    global.InventoryController = InventoryController;
    global.inventoryController = inventoryController;
    global.CraftingController = CraftingController;
    global.craftingController = craftingController;
    global.InputContextController = InputContextController;
    global.inputContextController = inputContextController;
    global.ResourceNode = ResourceNode;
    global.Pickup = Pickup;
    global.inputManager = new InputManager();

    function resetHybridControllers(unmountOnly = false) {
        if (hybridUI) {
            if (hybridUI._isOpen && typeof hybridUI.closeMenu === 'function') {
                hybridUI.closeMenu({ fromHud: true });
            }
            hybridUI._mounted = false;
            hybridUI._overlayEl = null;
            hybridUI._backdropEl = null;
            hybridUI._modalEl = null;
            hybridUI._isOpen = false;
            hybridUI._activeType = null;
            hybridUI._context = {};
            hybridUI._previouslyFocusedElement = null;
            hybridUI._globalBound = false;
        }
        if (tooltipController) {
            tooltipController.hide();
            tooltipController._el = null;
            tooltipController._globalBound = false;
        }
        if (contextMenuController) {
            contextMenuController.close({ silentSync: true });
            contextMenuController._el = null;
            contextMenuController._outsideBound = false;
        }
        if (inventoryController) {
            inventoryController.cancelDrag();
            inventoryController._containerEl = null;
            inventoryController._bagGridHostEl = null;
            inventoryController._equipColHostEl = null;
            inventoryController._searchInputEl = null;
            inventoryController._pointerListenersBound = false;
            if (!unmountOnly) {
                inventoryController.filter = 'all';
                inventoryController.searchQuery = '';
                inventoryController.selectedBagIndex = null;
            }
        }
        if (craftingController) {
            craftingController._containerEl = null;
            craftingController._listHostEl = null;
            craftingController._detailHostEl = null;
            craftingController._searchInputEl = null;
            craftingController._lastCraftedEquipCandidate = null;
            craftingController._craftFeedback = null;
            if (!unmountOnly) {
                craftingController.selectedRecipeId = null;
                craftingController.quantity = 1;
                craftingController.searchQuery = '';
                craftingController.onlyCraftable = false;
            }
        }
        if (inputContextController) {
            inputContextController._listenersBound = false;
            inputContextController._lastKeyboardCaptured = null;
            if (unmountOnly) {
                inputContextController._deps = {};
            }
        }
    }

    function unmountHybridDOM() {
        resetHybridControllers(true);
        ['game-container', 'hybrid-tooltip', 'hybrid-context-menu'].forEach((id) => {
            const node = global.document.getElementById(id);
            if (node && node.parentNode) {
                node.parentNode.removeChild(node);
            }
        });
        if (global.document && global.document.body) {
            global.document.activeElement = global.document.body;
        }
    }

    function mountHybridDOM() {
        unmountHybridDOM();
        resetHybridControllers(false);

        const gameContainer = global.document.createElement('div');
        gameContainer.id = 'game-container';
        gameContainer.setAttribute('aria-label', 'Zone de jeu interactive');
        gameContainer.setAttribute('role', 'application');
        gameContainer._mockRect = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };

        const canvas = global.document.createElement('canvas');
        canvas.width = 800;
        canvas.height = 600;
        canvas.style.imageRendering = 'pixelated';
        canvas.style.aspectRatio = '4 / 3';
        canvas._mockRect = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };
        gameContainer.appendChild(canvas);

        const overlay = global.document.createElement('div');
        overlay.id = 'ui-overlay';
        overlay.className = 'hybrid-ui-overlay';
        overlay.setAttribute('aria-live', 'off');
        overlay._mockRect = { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };
        gameContainer.appendChild(overlay);

        global.document.body.appendChild(gameContainer);
        hybridUI.mount(overlay);
        inputContextController.attach({
            uiManager: global.uiManager,
            inputManager: global.inputManager,
            hybridUI,
            contextMenuController
        });
        return { gameContainer, canvas, overlay };
    }

    resetHybridControllers(true);

    const mapsSource = fs.readFileSync(path.join(rootDir, 'src/maps/maps.js'), 'utf8');
    const MapsData = new Function(mapsSource + '; return MapsData;')();
    global.MapsData = MapsData;

    let PlatformerMapsData = null;
    const platformerMapsPath = path.join(rootDir, 'src/maps/platformer_maps.js');
    if (fs.existsSync(platformerMapsPath)) {
        const loadedMaps = require(platformerMapsPath);
        if (loadedMaps && loadedMaps.PlatformerMapsData) {
            PlatformerMapsData = loadedMaps.PlatformerMapsData;
        } else if (loadedMaps && typeof loadedMaps === 'object' && Object.keys(loadedMaps).length > 0) {
            PlatformerMapsData = loadedMaps;
        } else {
            const pMapsSource = fs.readFileSync(platformerMapsPath, 'utf8');
            PlatformerMapsData = new Function(pMapsSource + '; return typeof PlatformerMapsData !== "undefined" ? PlatformerMapsData : null;')();
        }
        if (PlatformerMapsData) global.PlatformerMapsData = PlatformerMapsData;
    }

    let PlatformerComponents = null;
    const platformerComponentsPath = path.join(rootDir, 'src/platformer/PlatformerComponents.js');
    if (fs.existsSync(platformerComponentsPath)) {
        PlatformerComponents = require(platformerComponentsPath);
        if (PlatformerComponents && typeof PlatformerComponents === 'object') {
            Object.keys(PlatformerComponents).forEach((exportKey) => {
                global[exportKey] = PlatformerComponents[exportKey];
            });
            global.PlatformerComponents = PlatformerComponents;
        }
    }

    let PlatformerNavManager = null;
    const platformerNavPath = path.join(rootDir, 'src/platformer/PlatformerNavManager.js');
    if (fs.existsSync(platformerNavPath)) {
        const navMod = require(platformerNavPath);
        PlatformerNavManager = typeof navMod === 'function'
            ? navMod
            : (navMod && navMod.PlatformerNavManager ? navMod.PlatformerNavManager : null);
        if (PlatformerNavManager) global.PlatformerNavManager = PlatformerNavManager;
    }

    let AnimationSystem = null;
    const animSysPath = path.join(rootDir, 'src/systems/AnimationSystem.js');
    if (fs.existsSync(animSysPath)) {
        AnimationSystem = require(animSysPath);
        if (AnimationSystem && typeof AnimationSystem === 'object') {
            Object.keys(AnimationSystem).forEach((exportKey) => {
                global[exportKey] = AnimationSystem[exportKey];
            });
            global.AnimationSystem = AnimationSystem;
        }
    }

    const playerSource = fs.readFileSync(path.join(rootDir, 'src/classes/Player.js'), 'utf8');
    const Player = new Function(playerSource + '; return Player;')();
    global.Player = Player;

    const enemySource = fs.readFileSync(path.join(rootDir, 'src/classes/Enemy.js'), 'utf8');
    const Enemy = new Function(enemySource + '; return Enemy;')();
    global.Enemy = Enemy;

    // Scenes
    const worldSceneSource = fs.readFileSync(path.join(rootDir, 'src/scenes/WorldScene.js'), 'utf8');
    const WorldSceneContext = new Function(worldSceneSource + '; return { WorldScene, OcclusionManager };')();
    const WorldScene = WorldSceneContext.WorldScene;
    const OcclusionManager = WorldSceneContext.OcclusionManager;
    global.WorldScene = WorldScene;
    global.OcclusionManager = OcclusionManager;

    let PlatformerScene = null;
    const platformerScenePath = path.join(rootDir, 'src/scenes/PlatformerScene.js');
    if (fs.existsSync(platformerScenePath)) {
        const platformerSceneSource = fs.readFileSync(platformerScenePath, 'utf8');
        PlatformerScene = new Function(platformerSceneSource + '; return PlatformerScene;')();
        global.PlatformerScene = PlatformerScene;
    }

    const battleSceneSource = fs.readFileSync(path.join(rootDir, 'src/scenes/BattleScene.js'), 'utf8');
    const BattleScene = new Function(battleSceneSource + '; return BattleScene;')();
    global.BattleScene = BattleScene;

    const uiSceneSource = fs.readFileSync(path.join(rootDir, 'src/scenes/UIScene.js'), 'utf8');
    const UIScene = new Function(uiSceneSource + '; return UIScene;')();
    global.UIScene = UIScene;

    const hudSceneSource = fs.readFileSync(path.join(rootDir, 'src/scenes/HUDScene.js'), 'utf8');
    const HUDScene = new Function(hudSceneSource + '; return HUDScene;')();
    global.HUDScene = HUDScene;

    const showcaseSceneSource = fs.readFileSync(path.join(rootDir, 'src/scenes/CharacterShowcaseScene.js'), 'utf8');
    const CharacterShowcaseScene = new Function(showcaseSceneSource + '; return CharacterShowcaseScene;')();
    global.CharacterShowcaseScene = CharacterShowcaseScene;

    // 3. Initialize Shared Game State
    window.gameState = new GameManager(GameConfig);

    // 4. Registry & Wiring Helper
    const registry = new SceneRegistry();

    function createSceneHarness() {
        const worldScene = new WorldScene();
        const hudScene = new HUDScene();
        const battleScene = new BattleScene();
        const uiScene = new UIScene();
        const showcaseScene = new CharacterShowcaseScene();
        const platformerScene = PlatformerScene ? new PlatformerScene() : null;

        const scenes = [worldScene, hudScene, battleScene, uiScene, showcaseScene];
        if (platformerScene) {
            platformerScene.active = false;
            platformerScene.visible = false;
            const origPsCreate = platformerScene.create.bind(platformerScene);
            platformerScene.create = function(...args) {
                this.active = true;
                this.visible = true;
                return origPsCreate(...args);
            };
            scenes.push(platformerScene);
        }
        for (const s of scenes) {
            s.scene = new ScenePlugin(s, registry);
            registry.register(s.key, s);
        }

        return {
            worldScene,
            hudScene,
            battleScene,
            uiScene,
            showcaseScene,
            platformerScene,
            registry,
            step(deltaMs = 16) {
                for (const s of scenes) {
                    if (s.active && !s.isPaused && !s.isSleeping) {
                        s.time.tick(deltaMs);
                        s.physics.step(deltaMs / 1000);
                        if (s.update) s.update(0, deltaMs);
                        if (s.input && s.input.keyboard) s.input.keyboard.clearJustDown();
                    }
                }
            }
        };
    }

    return {
        Phaser,
        GameConfig,
        QuestsData,
        ASSET_KEYS,
        ASSET_MANIFEST,
        LEGACY_ALIASES,
        getAsset,
        preloadSceneAssets,
        applyAssetOrigin,
        GameManager,
        AudioManager,
        AUDIO_TRACKS,
        InputManager,
        InputActions,
        GAMEPAD_BUTTONS,
        MapDiscoverySystem,
        DANGER_LEVELS,
        DepthSortSystem,
        TerrainRenderer,
        InteractionManager,
        Interactable,
        PathfindingManager,
        AmbientLifeSystem,
        AnimationRegistry: global.AnimationRegistry,
        AnimationStateMachine: global.AnimationStateMachine,
        CharacterAnimationController: global.CharacterAnimationController,
        NPCBehaviorController: global.NPCBehaviorController,
        AnimationManager: global.AnimationManager,
        ThemeManager,
        TOYA_PALETTE,
        themeManager,
        CursorManager,
        CURSOR_TYPES,
        PIXEL_CURSORS,
        cursorManager,
        TooltipManager,
        tooltipManager,
        NotificationManager,
        NOTIF_STYLES,
        notificationManager,
        ContextMenuManager,
        contextMenuManager,
        UIManager,
        uiManager,
        ActionBar,
        ACTION_BAR_SLOTS,
        Minimap,
        HybridUIManager,
        hybridUI,
        TooltipController,
        tooltipController,
        ContextMenuController,
        contextMenuController,
        InventoryController,
        inventoryController,
        CraftingController,
        craftingController,
        InputContextController,
        inputContextController,
        mountHybridDOM,
        unmountHybridDOM,
        ResourceNode,
        Pickup,
        MapsData,
        PlatformerMapsData,
        PlatformerComponents,
        PlatformerNavManager,
        Player,
        Enemy,
        WorldScene,
        OcclusionManager,
        PlatformerScene,
        BattleScene,
        UIScene,
        HUDScene,
        CharacterShowcaseScene,
        registry,
        createSceneHarness,
        audioManager: global.audioManager,
        audioLogs,
        musicLogs,
        announceLogs
    };
}

module.exports = {
    Phaser,
    EventEmitter,
    Vector2,
    KeyCodes,
    Key,
    KeyboardPlugin,
    ArcadeBody,
    GameObject,
    Sprite,
    Image,
    TileSprite,
    Zone,
    Group,
    Graphics,
    Text,
    Rectangle,
    Circle,
    Triangle,
    ArcadePhysics,
    SceneRegistry,
    ScenePlugin,
    PhaserScene,
    setupHeadlessEnvironment
};
