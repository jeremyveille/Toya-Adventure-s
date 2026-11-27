/**
 * src/systems/DepthSortSystem.js
 * Système centralisé de tri en profondeur 2.5D (Y-sorting) et d'empreintes de collision au sol.
 * Compatible navigateur (global window.DepthSortSystem) et Node.js (CommonJS + new Function).
 */
class DepthSortSystem {
    /**
     * @param {Phaser.Scene|null} scene
     */
    constructor(scene = null) {
        this.scene = scene;
        this.tracked = [];
    }

    /**
     * Calcule la profondeur Y standardisée : Math.floor(y) + offset.
     * Gère proprement les valeurs négatives, fractionnaires ou non finies.
     * @param {number} y
     * @param {number} offset
     * @returns {number}
     */
    static computeYDepth(y, offset = 0) {
        const numY = (typeof y === 'number' && Number.isFinite(y)) ? y : 0;
        const numOff = (typeof offset === 'number' && Number.isFinite(offset)) ? offset : 0;
        return Math.floor(numY) + numOff;
    }

    /**
     * Applique la profondeur Y sur un objet Phaser (Sprite, Image, Text, Graphics, Container)
     * ou un objet mock minimal ({ y, setDepth } / { y, depth }).
     * @param {Object} target
     * @param {number} offset
     * @param {Object|null} options - { baseY, shadow, shadowOffset, shadowX }
     * @returns {number}
     */
    static applyYDepth(target, offset = 0, options = null) {
        if (!target) return 0;

        const baseY = (options && typeof options.baseY === 'number' && Number.isFinite(options.baseY))
            ? options.baseY
            : (typeof target.y === 'number' && Number.isFinite(target.y) ? target.y : 0);

        const depth = DepthSortSystem.computeYDepth(baseY, offset);

        if (typeof target.setDepth === 'function') {
            target.setDepth(depth);
        } else {
            target.depth = depth;
        }

        if (options && options.shadow) {
            const shadowOffset = (typeof options.shadowOffset === 'number' && Number.isFinite(options.shadowOffset))
                ? options.shadowOffset
                : -0.5;
            const shadowX = (typeof options.shadowX === 'number' && Number.isFinite(options.shadowX))
                ? options.shadowX
                : null;
            DepthSortSystem.applyShadowDepth(options.shadow, baseY, shadowOffset, shadowX);
        }

        return depth;
    }

    /**
     * Synchronise la profondeur (et optionnellement la position) d'une ombre portée au sol.
     * @param {Object} shadow
     * @param {number} baseY
     * @param {number} shadowOffset
     * @param {number|null} shadowX
     * @returns {number}
     */
    static applyShadowDepth(shadow, baseY, shadowOffset = -0.5, shadowX = null) {
        if (!shadow) return 0;
        const depth = DepthSortSystem.computeYDepth(baseY, shadowOffset);
        if (typeof shadow.setDepth === 'function') {
            shadow.setDepth(depth);
        } else {
            shadow.depth = depth;
        }
        if (typeof shadowX === 'number' && Number.isFinite(shadowX) && typeof baseY === 'number' && Number.isFinite(baseY)) {
            if (typeof shadow.setPosition === 'function') {
                shadow.setPosition(shadowX, baseY);
            } else {
                shadow.x = shadowX;
                shadow.y = baseY;
            }
        }
        return depth;
    }

    /**
     * Applique simultanément la profondeur Y à une entité et à son ombre associée.
     * @param {Object} entity
     * @param {Object|null} shadow
     * @param {number} offset
     * @param {number} shadowOffset
     * @returns {number}
     */
    static applyEntityWithShadow(entity, shadow, offset = 0, shadowOffset = -0.5) {
        if (!entity) return 0;
        const shadowX = (typeof entity.x === 'number' && Number.isFinite(entity.x)) ? entity.x : null;
        return DepthSortSystem.applyYDepth(entity, offset, {
            shadow,
            shadowOffset,
            shadowX
        });
    }

    /**
     * Applique la profondeur basée sur le pied du tronc (ex. arbres 2.5D).
     * @param {Object} sprite
     * @param {number|null} trunkBaseY
     * @param {number} offset
     * @returns {number}
     */
    static applyTrunkDepth(sprite, trunkBaseY = null, offset = 0) {
        if (!sprite) return 0;
        const y = (typeof trunkBaseY === 'number' && Number.isFinite(trunkBaseY))
            ? trunkBaseY
            : sprite.y;
        return DepthSortSystem.applyYDepth(sprite, offset, { baseY: y });
    }

    /**
     * Crée un collider statique compact centré sur l'empreinte au sol logique (Zone Arcade Physics).
     * Signatures supportées :
     *   - createFootprintCollider(scene, x, footY, width, height, wallsGroup = null)
     *   - createFootprintCollider(scene, wallsGroup, x, footY, width, height)
     * @returns {Phaser.GameObjects.Zone|null}
     */
    static createFootprintCollider(scene, arg1, arg2, arg3, arg4, arg5 = null) {
        if (!scene || !scene.add || typeof scene.add.zone !== 'function') return null;

        let x;
        let footY;
        let width;
        let height;
        let wallsGroup;

        if (typeof arg1 === 'object' && arg1 !== null) {
            // Surcharge (scene, wallsGroup, x, footY, width, height)
            wallsGroup = arg1;
            x = arg2;
            footY = arg3;
            width = arg4;
            height = arg5;
        } else {
            // Signature principale (scene, x, footY, width, height, wallsGroup)
            x = arg1;
            footY = arg2;
            width = arg3;
            height = arg4;
            wallsGroup = arg5;
        }

        const w = Math.max(4, (typeof width === 'number' && Number.isFinite(width)) ? width : 24);
        const h = Math.max(4, (typeof height === 'number' && Number.isFinite(height)) ? height : 16);
        const cx = (typeof x === 'number' && Number.isFinite(x)) ? x : 0;
        const cy = (typeof footY === 'number' && Number.isFinite(footY)) ? footY : 0;

        const zone = scene.add.zone(cx, cy, w, h);
        if (scene.physics && scene.physics.add && typeof scene.physics.add.existing === 'function') {
            scene.physics.add.existing(zone, true);
            if (zone.body) {
                if (typeof zone.body.setSize === 'function') {
                    zone.body.setSize(w, h);
                }
                if (typeof zone.body.updateFromGameObject === 'function') {
                    zone.body.updateFromGameObject();
                }
            }
        }
        if (wallsGroup && typeof wallsGroup.add === 'function') {
            wallsGroup.add(zone);
        }
        return zone;
    }

    /**
     * Alias de createFootprintCollider pour compatibilité de nommage.
     */
    static createFootprintBody(scene, arg1, arg2, arg3, arg4, arg5 = null) {
        return DepthSortSystem.createFootprintCollider(scene, arg1, arg2, arg3, arg4, arg5);
    }

    /**
     * Configure la hitbox physique d'un Sprite sur son empreinte au sol.
     * @param {Object} sprite
     * @param {number} footprintWidth
     * @param {number} footprintHeight
     * @param {number|null} offsetX
     * @param {number|null} offsetY
     * @returns {boolean}
     */
    static applySpriteFootprint(sprite, footprintWidth, footprintHeight, offsetX = null, offsetY = null) {
        if (!sprite || !sprite.body || typeof sprite.body.setSize !== 'function') return false;

        const fw = Math.max(1, (typeof footprintWidth === 'number' && Number.isFinite(footprintWidth)) ? footprintWidth : 16);
        const fh = Math.max(1, (typeof footprintHeight === 'number' && Number.isFinite(footprintHeight)) ? footprintHeight : 16);

        sprite.body.setSize(fw, fh);

        if (typeof sprite.body.setOffset === 'function') {
            const baseW = (typeof sprite.width === 'number' && Number.isFinite(sprite.width) && sprite.width > 0) ? sprite.width : 64;
            const baseH = (typeof sprite.height === 'number' && Number.isFinite(sprite.height) && sprite.height > 0) ? sprite.height : 64;
            const originX = (typeof sprite.originX === 'number' && Number.isFinite(sprite.originX)) ? sprite.originX : 0.5;
            const originY = (typeof sprite.originY === 'number' && Number.isFinite(sprite.originY)) ? sprite.originY : 0.95;

            const ox = (typeof offsetX === 'number' && Number.isFinite(offsetX))
                ? offsetX
                : Math.round((baseW * originX) - (fw / 2));
            const oy = (typeof offsetY === 'number' && Number.isFinite(offsetY))
                ? offsetY
                : Math.round((baseH * originY) - fh);

            sprite.body.setOffset(ox, oy);
        }

        return true;
    }

    /**
     * Enregistre une entité dynamique pour un tri continu dans update().
     * @param {Object} entity
     * @param {Object} options - { offset, shadow, shadowOffset, syncShadowPosition, baseY }
     * @returns {Object|null}
     */
    register(entity, options = {}) {
        if (!entity) return null;
        const opts = options && typeof options === 'object' ? Object.assign({}, options) : {};
        const existing = this.tracked.find(entry => entry.entity === entity);
        if (existing) {
            existing.options = opts;
        } else {
            this.tracked.push({ entity, options: opts });
        }
        this.applyYDepth(entity, opts.offset || 0, this._buildEntityOptions(entity, opts));
        return entity;
    }

    /**
     * Retire une entité du suivi continu.
     * @param {Object} entity
     */
    unregister(entity) {
        if (!entity) return;
        this.tracked = this.tracked.filter(entry => entry.entity !== entity);
    }

    /**
     * Délègue le calcul et l'application de profondeur Y.
     */
    applyYDepth(target, offset = 0, options = null) {
        return DepthSortSystem.applyYDepth(target, offset, options);
    }

    /**
     * Trie une liste donnée ou les entités suivies.
     * @param {Array<Object>|null} targets
     * @param {number} offset
     */
    sort(targets = null, offset = 0) {
        if (Array.isArray(targets)) {
            for (let i = 0; i < targets.length; i++) {
                const t = targets[i];
                if (t && t.active !== false) {
                    DepthSortSystem.applyYDepth(t, offset);
                }
            }
            return;
        }
        this.update();
    }

    _buildEntityOptions(entity, opts) {
        if (!opts || !opts.shadow) return opts || null;
        const out = Object.assign({}, opts);
        if (opts.syncShadowPosition !== false && typeof entity.x === 'number' && Number.isFinite(entity.x)) {
            out.shadowX = entity.x;
        }
        return out;
    }

    /**
     * Met à jour la profondeur des entités enregistrées et élague les objets détruits/inactifs.
     */
    update() {
        if (this.tracked.length === 0) return;
        const remaining = [];
        for (let i = 0; i < this.tracked.length; i++) {
            const entry = this.tracked[i];
            if (!entry || !entry.entity || entry.entity.active === false || entry.entity._destroyed === true) {
                continue;
            }
            const opts = this._buildEntityOptions(entry.entity, entry.options);
            DepthSortSystem.applyYDepth(entry.entity, (entry.options && entry.options.offset) || 0, opts);
            remaining.push(entry);
        }
        this.tracked = remaining;
    }

    /**
     * Vide les entités suivies.
     */
    clear() {
        this.tracked = [];
    }

    /**
     * Nettoie le système.
     */
    destroy() {
        this.clear();
        this.scene = null;
    }
}

if (typeof window !== 'undefined') {
    window.DepthSortSystem = DepthSortSystem;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DepthSortSystem;
}
