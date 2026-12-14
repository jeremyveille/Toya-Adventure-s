/**
 * src/systems/AmbientLifeSystem.js
 * Système de vie ambiante non interactive (papillons, pollen, herbes oscillantes, oiseaux farouches).
 * Aucun collider physique ; respecte strictement accessibility.reducedMotion et le plafond maxEntities <= 40.
 * Compatible navigateur (window.AmbientLifeSystem) et Node.js (CommonJS + new Function).
 */

class AmbientLifeSystem {
    /**
     * @param {Phaser.Scene} scene
     * @param {Object} options - { maxEntities, worldWidth, worldHeight }
     */
    constructor(scene, options = {}) {
        const opts = (options && typeof options === 'object') ? options : {};
        this.scene = scene;
        const requestedMax = (typeof opts.maxEntities === 'number' && Number.isFinite(opts.maxEntities) && opts.maxEntities > 0)
            ? Math.floor(opts.maxEntities)
            : 38;
        this.maxEntities = Math.min(40, requestedMax);
        this.worldWidth = (typeof opts.worldWidth === 'number' && Number.isFinite(opts.worldWidth) && opts.worldWidth > 0)
            ? opts.worldWidth
            : 2560;
        this.worldHeight = (typeof opts.worldHeight === 'number' && Number.isFinite(opts.worldHeight) && opts.worldHeight > 0)
            ? opts.worldHeight
            : 1600;

        this.entities = [];
        this._elapsed = 0;
        this._destroyed = false;

        if (this.scene && this.scene.events && typeof this.scene.events.once === 'function') {
            this._onShutdown = () => this.destroy(true);
            this.scene.events.once('shutdown', this._onShutdown);
            this.scene.events.once('destroy', this._onShutdown);
        }
    }

    /**
     * Indique si l'option d'accessibilité reducedMotion est active.
     * @returns {boolean}
     */
    isReducedMotion() {
        return Boolean(
            typeof window !== 'undefined' &&
            window.gameState &&
            window.gameState.accessibility &&
            window.gameState.accessibility.reducedMotion === true
        );
    }

    _canSpawn() {
        return !this._destroyed && Boolean(this.scene && this.scene.add) && this.entities.length < this.maxEntities;
    }

    _hasTexture(key) {
        return Boolean(
            key &&
            this.scene &&
            this.scene.textures &&
            typeof this.scene.textures.exists === 'function' &&
            this.scene.textures.exists(key)
        );
    }

    _computeDepth(y, offset = 0) {
        if (typeof DepthSortSystem !== 'undefined' && DepthSortSystem) {
            return DepthSortSystem.computeYDepth(y, offset);
        }
        const ny = (typeof y === 'number' && Number.isFinite(y)) ? y : 0;
        return Math.floor(ny) + offset;
    }

    _setVisualDepth(sprite, depth) {
        if (!sprite) return;
        if (typeof sprite.setDepth === 'function') sprite.setDepth(depth);
        else sprite.depth = depth;
    }

    /**
     * Peuple la scène d'éléments de vie ambiante adaptés à la carte.
     * @param {Object|null} mapData
     * @param {string|Object|null} optionsOrName
     * @returns {Array<Object>}
     */
    populateForMap(mapData = null, optionsOrName = null) {
        if (this._destroyed || !this.scene) return this.entities;

        const mapName = typeof optionsOrName === 'string'
            ? optionsOrName
            : (optionsOrName && optionsOrName.mapName ? optionsOrName.mapName : '');
        const opts = (optionsOrName && typeof optionsOrName === 'object') ? optionsOrName : {};

        if (mapData && Array.isArray(mapData.layoutText) && mapData.layoutText.length > 0) {
            const ts = mapData.tileSize || 64;
            const rows = mapData.layoutText.length;
            const cols = mapData.layoutText[0].length || 1;
            this.worldWidth = cols * ts;
            this.worldHeight = rows * ts;

            if (mapData.isIndoor === true || mapName === 'House1' || mapName === 'ClearingCabin') {
                return this.entities;
            }

            const grassSpots = [];
            const waterSpots = [];
            for (let y = 1; y < rows - 1; y++) {
                const row = mapData.layoutText[y];
                for (let x = 1; x < cols - 1; x++) {
                    const ch = row[x];
                    if (ch === '.' || ch === ' ') {
                        grassSpots.push({ x: x * ts + ts * 0.5, y: y * ts + ts * 0.5 });
                    } else if (ch === 'W') {
                        waterSpots.push({ x: x * ts + ts * 0.5, y: y * ts + ts * 0.5 });
                    }
                }
            }

            if (grassSpots.length === 0 && !opts.force) {
                return this.entities;
            }

            const pickSpot = (idx, seedOffset = 0) => {
                if (grassSpots.length > 0) {
                    const pos = grassSpots[(idx * 17 + seedOffset) % grassSpots.length];
                    return {
                        x: pos.x + (((idx * 13) % 21) - 10),
                        y: pos.y + (((idx * 7) % 21) - 10)
                    };
                }
                return {
                    x: Math.round(((idx + 1) / 10) * (this.worldWidth - 128) + 64),
                    y: Math.round(((idx * 3 + 1) % 7) / 8 * (this.worldHeight - 128) + 64)
                };
            };

            const isDungeon = Boolean(mapData && mapData.biome === 'dungeon');
            if (isDungeon) {
                // Lucioles arcaniques bleutées & lanternes dans le Sanctuaire Ancien (zéro oiseaux/papillons)
                const ffCount = Math.min(8, this.maxEntities - this.entities.length);
                for (let i = 0; i < ffCount; i++) {
                    const s = pickSpot(i, 7);
                    this.spawnFirefly(s.x, s.y, { color: 0x8be3f7 });
                }
                if (mapData.altar) {
                    const ax = mapData.altar.tileX * ts + ts * 0.5;
                    const ay = mapData.altar.tileY * ts + ts * 0.25;
                    this.spawnLanternGlow(ax, ay, 0x58c2e0);
                    this.spawnCampfireEmber(ax - 8, ay + 4, 0xbef5ff);
                    this.spawnCampfireEmber(ax + 8, ay + 4, 0x58c2e0);
                }
                if (Array.isArray(mapData.extraProps)) {
                    mapData.extraProps.forEach((prp) => {
                        if (prp && prp.texture === 'prop_lantern') {
                            this.spawnLanternGlow(prp.tileX * ts + ts * 0.5, prp.tileY * ts + ts * 0.25);
                        }
                    });
                }
                return this.entities;
            }

            const grassCount = Math.min(7, this.maxEntities - this.entities.length);
            for (let i = 0; i < grassCount; i++) {
                const s = pickSpot(i, 3);
                this.spawnSwayingGrass(s.x, s.y);
            }

            const butterflyCount = Math.min(5, this.maxEntities - this.entities.length);
            for (let i = 0; i < butterflyCount; i++) {
                const s = pickSpot(i, 11);
                this.spawnButterfly(s.x, s.y);
            }

            const pollenCount = Math.min(5, this.maxEntities - this.entities.length);
            for (let i = 0; i < pollenCount; i++) {
                const px = Math.round(((i + 0.5) / Math.max(1, pollenCount)) * this.worldWidth);
                const py = Math.round((((i * 3) % Math.max(1, pollenCount)) + 0.5) / Math.max(1, pollenCount) * this.worldHeight);
                this.spawnPollen(px, py);
            }

            const birdCount = Math.min(4, this.maxEntities - this.entities.length);
            for (let i = 0; i < birdCount; i++) {
                const s = pickSpot(i, 29);
                this.spawnBird(s.x, s.y);
            }

            // Lucioles douces près des lisières boisées
            const fireflyCount = Math.min(4, this.maxEntities - this.entities.length);
            for (let i = 0; i < fireflyCount; i++) {
                const s = pickSpot(i, 43);
                this.spawnFirefly(s.x, s.y);
            }

            // Reflets animés sur la rivière et la mare
            const waterGlintCount = Math.min(5, waterSpots.length, this.maxEntities - this.entities.length);
            for (let i = 0; i < waterGlintCount; i++) {
                const ws = waterSpots[(i * 7 + 3) % waterSpots.length];
                this.spawnWaterGlint(ws.x, ws.y);
            }

            // Fumée subtile des cheminées (cabane, forge, auberge) & halos chaleureux des lanternes/feux de camp
            if (Array.isArray(mapData.extraBuildings)) {
                mapData.extraBuildings.forEach((bld) => {
                    if (!bld) return;
                    if (bld.texture === 'prop_forge' || bld.texture === 'prop_inn' || bld.texture === 'prop_house_alt') {
                        const sx = bld.tileX * ts + ts * 0.85;
                        const sy = bld.tileY * ts - (bld.height || 192) * 0.42;
                        this.spawnChimneySmoke(sx, sy);
                    }
                });
            }
            if (Array.isArray(mapData.extraProps)) {
                mapData.extraProps.forEach((prp) => {
                    if (!prp) return;
                    if (prp.texture === 'prop_lantern' || prp.texture === 'prop_campfire') {
                        const lx = prp.tileX * ts + ts * 0.5;
                        const ly = prp.tileY * ts + ts * 0.35;
                        this.spawnLanternGlow(
                            lx,
                            ly,
                            prp.texture === 'prop_campfire' ? 0xff9e3d : 0xffd56b
                        );
                        if (prp.texture === 'prop_campfire') {
                            this.spawnCampfireEmber(lx - 4, ly + 2, 0xffb74d);
                            this.spawnCampfireEmber(lx + 4, ly + 2, 0xff7043);
                        }
                    }
                });
            }

            return this.entities;
        }

        // Distribution par défaut si aucune grille n'est fournie
        const defaultTotal = Math.min(16, this.maxEntities - this.entities.length);
        for (let i = 0; i < defaultTotal; i++) {
            const px = Math.round(((i + 1) / (defaultTotal + 1)) * (this.worldWidth - 160) + 80);
            const py = Math.round((((i * 5) % defaultTotal) + 1) / (defaultTotal + 1) * (this.worldHeight - 160) + 80);
            if (i % 4 === 0) this.spawnButterfly(px, py);
            else if (i % 4 === 1) this.spawnPollen(px, py);
            else if (i % 4 === 2) this.spawnSwayingGrass(px, py);
            else this.spawnBird(px, py);
        }

        return this.entities;
    }

    /**
     * Alias de populateForMap.
     */
    spawnForMap(mapData = null, optionsOrName = null) {
        return this.populateForMap(mapData, optionsOrName);
    }

    /**
     * Fait apparaître un papillon non interactif.
     */
    spawnButterfly(x, y, options = {}) {
        if (!this._canSpawn()) return null;
        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 100;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 100;

        let sprite = null;
        const texKey = this._hasTexture('vfx_butterfly')
            ? 'vfx_butterfly'
            : (this._hasTexture('tex_butterfly') ? 'tex_butterfly' : null);

        if (texKey && typeof this.scene.add.sprite === 'function') {
            sprite = this.scene.add.sprite(posX, posY, texKey);
        } else if (typeof this.scene.add.rectangle === 'function') {
            const palette = [0xffe082, 0x80deea, 0xf8bbd0];
            const color = palette[this.entities.length % palette.length];
            sprite = this.scene.add.rectangle(posX, posY, 6, 5, color);
        }

        if (!sprite) return null;
        this._setVisualDepth(sprite, this._computeDepth(posY, 18));

        const entity = {
            kind: 'butterfly',
            sprite,
            x: posX,
            y: posY,
            homeX: posX,
            homeY: posY,
            phase: (typeof options.phase === 'number') ? options.phase : (this.entities.length * 1.13),
            radiusX: options.radiusX || 28,
            radiusY: options.radiusY || 16,
            speed: options.speed || 1.35,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Fait apparaître une particule légère de pollen flottant.
     */
    spawnPollen(x, y, options = {}) {
        if (!this._canSpawn()) return null;
        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 100;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 100;

        let sprite = null;
        if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(posX, posY, 3, 3, 0xfff3b0);
        } else if (typeof this.scene.add.circle === 'function') {
            sprite = this.scene.add.circle(posX, posY, 2, 0xfff3b0);
        }
        if (!sprite) return null;

        if (typeof sprite.setAlpha === 'function') sprite.setAlpha(0.5);
        else sprite.alpha = 0.5;
        this._setVisualDepth(sprite, 9001);

        const idx = this.entities.length;
        const entity = {
            kind: 'pollen',
            sprite,
            x: posX,
            y: posY,
            vx: options.vx !== undefined ? options.vx : (10 + (idx % 3) * 4),
            vy: options.vy !== undefined ? options.vy : (-6 - (idx % 2) * 3),
            phase: idx * 0.9,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Fait apparaître une touffe d'herbe ou feuille oscillant doucement au vent.
     */
    spawnSwayingGrass(x, y, options = {}) {
        if (!this._canSpawn()) return null;
        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 100;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 100;

        let sprite = null;
        const texKey = this._hasTexture('vfx_leaf')
            ? 'vfx_leaf'
            : (this._hasTexture('tex_leaf') ? 'tex_leaf' : null);

        if (texKey && typeof this.scene.add.sprite === 'function') {
            sprite = this.scene.add.sprite(posX, posY, texKey);
        } else if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(posX, posY, 4, 6, 0x4e8c45);
        }
        if (!sprite) return null;

        if (typeof sprite.setOrigin === 'function') sprite.setOrigin(0.5, 1.0);
        this._setVisualDepth(sprite, this._computeDepth(posY, -1));

        const entity = {
            kind: 'grass',
            sprite,
            x: posX,
            y: posY,
            homeX: posX,
            homeY: posY,
            phase: (typeof options.phase === 'number') ? options.phase : (this.entities.length * 0.77),
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Fait apparaître un petit oiseau perché qui s'envole à l'approche du joueur.
     */
    spawnBird(x, y, options = {}) {
        if (!this._canSpawn()) return null;
        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 100;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 100;

        let sprite = null;
        const texKey = this._hasTexture('vfx_bird')
            ? 'vfx_bird'
            : (this._hasTexture('tex_bird') ? 'tex_bird' : null);

        if (texKey && typeof this.scene.add.sprite === 'function') {
            sprite = this.scene.add.sprite(posX, posY, texKey);
        } else if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(posX, posY, 8, 6, 0x8d6e63);
        }
        if (!sprite) return null;

        if (typeof sprite.setOrigin === 'function') sprite.setOrigin(0.5, 0.85);
        this._setVisualDepth(sprite, this._computeDepth(posY, 1));

        const entity = {
            kind: 'bird',
            sprite,
            x: posX,
            y: posY,
            homeX: posX,
            homeY: posY,
            state: 'perched', // 'perched' | 'fleeing' | 'resting'
            fleeRadius: (typeof options.fleeRadius === 'number' && options.fleeRadius > 0) ? options.fleeRadius : 96,
            vx: 0,
            vy: 0,
            restTimer: 0,
            phase: (typeof options.phase === 'number') ? options.phase : (this.entities.length * 1.41),
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Fait apparaître une luciole lumineuse subtile (forêt / sanctuaire).
     */
    spawnFirefly(x, y, options = {}) {
        if (!this._canSpawn()) return null;
        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 100;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 100;
        const col = options.color || 0xffe87d;
        let sprite = null;
        if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(posX, posY, 4, 4, col);
        } else if (typeof this.scene.add.circle === 'function') {
            sprite = this.scene.add.circle(posX, posY, 2, col);
        }
        if (!sprite) return null;
        if (typeof sprite.setAlpha === 'function') sprite.setAlpha(0.65);
        this._setVisualDepth(sprite, 9001);
        const entity = {
            kind: 'firefly',
            sprite,
            x: posX,
            y: posY,
            homeX: posX,
            homeY: posY,
            phase: this.entities.length * 1.37,
            radiusX: options.radiusX || 22,
            radiusY: options.radiusY || 14,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Fait apparaître un reflet scintillant sur l'eau.
     */
    spawnWaterGlint(x, y) {
        if (!this._canSpawn()) return null;
        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 100;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 100;
        let sprite = null;
        if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(posX, posY, 8, 2, 0xd9faff);
        }
        if (!sprite) return null;
        if (typeof sprite.setAlpha === 'function') sprite.setAlpha(0.55);
        this._setVisualDepth(sprite, 2.1);
        const entity = {
            kind: 'water_glint',
            sprite,
            x: posX,
            y: posY,
            homeX: posX,
            homeY: posY,
            phase: this.entities.length * 1.11,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Fait apparaître une volute de fumée de cheminée douce et non intrusive.
     */
    spawnChimneySmoke(x, y) {
        if (!this._canSpawn()) return null;
        let sprite = null;
        if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(x, y, 8, 6, 0xede3d2);
        }
        if (!sprite) return null;
        if (typeof sprite.setAlpha === 'function') sprite.setAlpha(0.35);
        this._setVisualDepth(sprite, 8990);
        const entity = {
            kind: 'smoke',
            sprite,
            x,
            y,
            homeX: x,
            homeY: y,
            cycle: (this.entities.length * 0.7) % 3.2,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Braise / étincelle ascendante animée au-dessus des feux de camp ou autels runiques.
     */
    spawnCampfireEmber(x, y, color = 0xffb74d) {
        if (!this._canSpawn()) return null;
        let sprite = null;
        if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(x, y, 4, 4, color);
        }
        if (!sprite) return null;
        if (typeof sprite.setAlpha === 'function') sprite.setAlpha(0.85);
        this._setVisualDepth(sprite, this._computeDepth(y, 16));
        const entity = {
            kind: 'ember',
            sprite,
            x,
            y,
            homeX: x,
            homeY: y,
            cycle: (this.entities.length * 0.53) % 1.8,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Halo chaleureux animé sur lanternes et feux de camp.
     */
    spawnLanternGlow(x, y, color = 0xffd56b) {
        if (!this._canSpawn()) return null;
        let sprite = null;
        if (typeof this.scene.add.circle === 'function') {
            sprite = this.scene.add.circle(x, y, 22, color, 0.14);
        } else if (typeof this.scene.add.rectangle === 'function') {
            sprite = this.scene.add.rectangle(x, y, 28, 28, color);
        }
        if (!sprite) return null;
        if (typeof sprite.setAlpha === 'function') sprite.setAlpha(0.16);
        if (typeof sprite.setBlendMode === 'function' && typeof Phaser !== 'undefined' && Phaser.BlendModes) {
            sprite.setBlendMode(Phaser.BlendModes.ADD);
        }
        this._setVisualDepth(sprite, this._computeDepth(y, 12));
        const entity = {
            kind: 'lantern_glow',
            sprite,
            x,
            y,
            homeX: x,
            homeY: y,
            phase: this.entities.length * 0.85,
            active: true
        };
        this.entities.push(entity);
        return entity;
    }

    /**
     * Met à jour les éléments d'ambiance (gelé immédiatement si reducedMotion === true).
     * @param {number} deltaMs
     * @param {Object|null} player
     */
    update(deltaMs = 16, player = null) {
        if (this._destroyed || !this.scene || this.scene.active === false) return;
        if (this.isReducedMotion()) return;

        const dt = Math.min(100, Math.max(0, Number.isFinite(deltaMs) ? deltaMs : 16)) / 1000;
        this._elapsed += dt;
        const targetPlayer = player || this.scene.player || null;

        for (let i = 0; i < this.entities.length; i++) {
            const ent = this.entities[i];
            if (!ent || ent.active === false || !ent.sprite || ent.sprite.active === false) continue;

            const spr = ent.sprite;
            if (ent.kind === 'butterfly') {
                const t = this._elapsed * ent.speed + ent.phase;
                ent.x = ent.homeX + Math.sin(t) * ent.radiusX;
                ent.y = ent.homeY + Math.sin(t * 2) * ent.radiusY;
                if (typeof spr.setPosition === 'function') spr.setPosition(ent.x, ent.y);
                else { spr.x = ent.x; spr.y = ent.y; }

                const wingScaleX = 0.6 + 0.4 * Math.abs(Math.sin(this._elapsed * 10 + ent.phase));
                if (typeof spr.setScale === 'function') spr.setScale(wingScaleX, 1);
                else spr.scaleX = wingScaleX;

                this._setVisualDepth(spr, this._computeDepth(ent.y, 18));
            } else if (ent.kind === 'pollen') {
                ent.x += ent.vx * dt;
                ent.y += ent.vy * dt;
                if (ent.x > this.worldWidth) ent.x -= this.worldWidth;
                if (ent.x < 0) ent.x += this.worldWidth;
                if (ent.y < 0) ent.y += this.worldHeight;
                if (ent.y > this.worldHeight) ent.y -= this.worldHeight;

                if (typeof spr.setPosition === 'function') spr.setPosition(ent.x, ent.y);
                else { spr.x = ent.x; spr.y = ent.y; }

                const alpha = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(this._elapsed * 2 + ent.phase));
                if (typeof spr.setAlpha === 'function') spr.setAlpha(alpha);
                else spr.alpha = alpha;
            } else if (ent.kind === 'grass') {
                const sway = Math.sin(this._elapsed * 2.4 + ent.phase);
                ent.x = ent.homeX + sway * 1.5;
                if (typeof spr.setPosition === 'function') spr.setPosition(ent.x, ent.homeY);
                else { spr.x = ent.x; spr.y = ent.homeY; }

                const sy = 0.92 + 0.08 * Math.abs(sway);
                if (typeof spr.setScale === 'function') spr.setScale(1, sy);
                else spr.scaleY = sy;
            } else if (ent.kind === 'bird') {
                if (ent.state === 'perched') {
                    // Comportement naturel d'oiseau au sol : picore, sautille brièvement, observe
                    const cycle = (this._elapsed * 0.75 + ent.phase) % 6.0;
                    let hopY = 0;
                    let offsetX = ent._forageX || 0;
                    let peckRot = 0;
                    if (cycle < 1.8) {
                        // Picorage rapide au sol (2 coups de bec)
                        const peck = Math.max(0, Math.sin(cycle * Math.PI * 3.5));
                        peckRot = (ent._facingDir || 1) * peck * 0.24;
                    } else if (cycle < 3.0) {
                        // Petit saut exploratoire
                        const hopProg = (cycle - 1.8) / 1.2;
                        hopY = Math.sin(hopProg * Math.PI) * 5;
                        const dir = (Math.floor(this._elapsed * 0.25 + ent.phase) % 2 === 0) ? 1 : -1;
                        ent._facingDir = dir;
                        offsetX = Math.max(-14, Math.min(14, offsetX + dir * dt * 10));
                        ent._forageX = offsetX;
                        if (typeof spr.setFlipX === 'function') spr.setFlipX(dir < 0);
                    } else {
                        // Observation calme / respiration
                        hopY = Math.max(0, Math.sin(this._elapsed * 3.2 + ent.phase)) * 1.2;
                    }
                    ent.x = ent.homeX + offsetX;
                    ent.y = ent.homeY - hopY;
                    if (typeof spr.setPosition === 'function') spr.setPosition(ent.x, ent.y);
                    else { spr.x = ent.x; spr.y = ent.y; }
                    if (typeof spr.setRotation === 'function') spr.setRotation(peckRot);

                    if (targetPlayer && targetPlayer.active !== false &&
                        typeof targetPlayer.x === 'number' && typeof targetPlayer.y === 'number') {
                        const dist = Math.hypot(targetPlayer.x - ent.x, targetPlayer.y - ent.y);
                        if (dist <= ent.fleeRadius) {
                            ent.state = 'fleeing';
                            const dirX = ent.x >= targetPlayer.x ? 1 : -1;
                            ent.vx = dirX * 85;
                            ent.vy = -105;
                            if (typeof spr.setFlipX === 'function') spr.setFlipX(dirX < 0);
                            if (typeof spr.setRotation === 'function') spr.setRotation(0);
                        }
                    }
                } else if (ent.state === 'fleeing') {
                    ent.x += ent.vx * dt;
                    ent.y += ent.vy * dt;
                    if (typeof spr.setPosition === 'function') spr.setPosition(ent.x, ent.y);
                    else { spr.x = ent.x; spr.y = ent.y; }

                    const wing = 0.65 + 0.35 * Math.sin(this._elapsed * 18 + ent.phase);
                    if (typeof spr.setScale === 'function') spr.setScale(wing, 1);
                    this._setVisualDepth(spr, this._computeDepth(ent.y, 24));

                    const nextAlpha = Math.max(0, (typeof spr.alpha === 'number' ? spr.alpha : 1) - dt * 0.75);
                    if (typeof spr.setAlpha === 'function') spr.setAlpha(nextAlpha);
                    else spr.alpha = nextAlpha;

                    if (nextAlpha <= 0.05 || ent.y < -40 || ent.x < -40 || ent.x > this.worldWidth + 40) {
                        ent.state = 'resting';
                        ent.restTimer = 6.0;
                        if (typeof spr.setVisible === 'function') spr.setVisible(false);
                        else spr.visible = false;
                    }
                } else if (ent.state === 'resting') {
                    ent.restTimer -= dt;
                    if (ent.restTimer <= 0) {
                        const playerFar = !targetPlayer ||
                            typeof targetPlayer.x !== 'number' ||
                            Math.hypot(targetPlayer.x - ent.homeX, targetPlayer.y - ent.homeY) > ent.fleeRadius * 2.2;
                        if (playerFar) {
                            ent.state = 'perched';
                            ent.x = ent.homeX;
                            ent.y = ent.homeY;
                            if (typeof spr.setPosition === 'function') spr.setPosition(ent.x, ent.y);
                            if (typeof spr.setAlpha === 'function') spr.setAlpha(1);
                            if (typeof spr.setVisible === 'function') spr.setVisible(true);
                            this._setVisualDepth(spr, this._computeDepth(ent.homeY, 1));
                        }
                    }
                }
            } else if (ent.kind === 'firefly') {
                const t = this._elapsed * 0.9 + ent.phase;
                ent.x = ent.homeX + Math.sin(t) * ent.radiusX;
                ent.y = ent.homeY + Math.cos(t * 1.4) * ent.radiusY;
                if (typeof spr.setPosition === 'function') spr.setPosition(Math.round(ent.x), Math.round(ent.y));
                else { spr.x = ent.x; spr.y = ent.y; }
                const glow = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(this._elapsed * 3.2 + ent.phase));
                if (typeof spr.setAlpha === 'function') spr.setAlpha(glow);
                else spr.alpha = glow;
            } else if (ent.kind === 'water_glint') {
                const t = this._elapsed * 1.6 + ent.phase;
                ent.x = ent.homeX + Math.sin(t) * 10;
                ent.y = ent.homeY;
                if (typeof spr.setPosition === 'function') spr.setPosition(Math.round(ent.x), Math.round(ent.y));
                else { spr.x = ent.x; spr.y = ent.y; }
                const shimmer = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.1));
                if (typeof spr.setAlpha === 'function') spr.setAlpha(shimmer);
                else spr.alpha = shimmer;
            } else if (ent.kind === 'smoke') {
                ent.cycle = (ent.cycle + dt) % 3.2;
                const progress = ent.cycle / 3.2;
                ent.x = ent.homeX + Math.sin(progress * Math.PI * 2) * 6 + progress * 10;
                ent.y = ent.homeY - progress * 38;
                if (typeof spr.setPosition === 'function') spr.setPosition(Math.round(ent.x), Math.round(ent.y));
                else { spr.x = ent.x; spr.y = ent.y; }
                const sc = 0.7 + progress * 1.1;
                if (typeof spr.setScale === 'function') spr.setScale(sc);
                const al = Math.sin(progress * Math.PI) * 0.34;
                if (typeof spr.setAlpha === 'function') spr.setAlpha(al);
                else spr.alpha = al;
            } else if (ent.kind === 'ember') {
                ent.cycle = (ent.cycle + dt) % 1.8;
                const progress = ent.cycle / 1.8;
                ent.x = ent.homeX + Math.sin(progress * Math.PI * 3 + ent.homeX) * 5;
                ent.y = ent.homeY - progress * 28;
                if (typeof spr.setPosition === 'function') spr.setPosition(Math.round(ent.x), Math.round(ent.y));
                else { spr.x = ent.x; spr.y = ent.y; }
                const al = Math.sin(progress * Math.PI) * 0.9;
                if (typeof spr.setAlpha === 'function') spr.setAlpha(al);
                else spr.alpha = al;
            } else if (ent.kind === 'lantern_glow') {
                const pulse = 0.11 + 0.07 * Math.sin(this._elapsed * 4.5 + ent.phase);
                if (typeof spr.setAlpha === 'function') spr.setAlpha(pulse);
                else spr.alpha = pulse;
            }
        }
    }

    /**
     * Détruit proprement tous les visuels ambiants et libère la mémoire.
     */
    destroy(fromScene = false) {
        if (this._destroyed) return;
        this._destroyed = true;

        if (this.scene && this.scene.events && typeof this.scene.events.off === 'function' && this._onShutdown) {
            this.scene.events.off('shutdown', this._onShutdown);
            this.scene.events.off('destroy', this._onShutdown);
        }

        for (let i = 0; i < this.entities.length; i++) {
            const ent = this.entities[i];
            if (!ent) continue;
            ent.active = false;
            if (ent.sprite) {
                ent.sprite.active = false;
                if (!fromScene && typeof ent.sprite.destroy === 'function') {
                    ent.sprite.destroy();
                }
            }
        }
        this.entities = [];
    }
}

if (typeof window !== 'undefined') {
    window.AmbientLifeSystem = AmbientLifeSystem;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AmbientLifeSystem;
}
