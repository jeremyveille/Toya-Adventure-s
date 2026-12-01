/**
 * src/objects/ResourceNode.js
 * Nœud de ressource récoltable (bois, pierre, fibre, baie, herbe) avec quantité,
 * rendement outillé, feedback flottant, particules pixel-art, audio, quête et réapparition.
 * Compatible navigateur (window.ResourceNode) et Node.js (CommonJS + new Function).
 */

const RESOURCE_NODE_FALLBACKS = {
    wood: { id: 'wood', name: 'Bois', iconKey: 'item_wood', color: 0x6d4c41 },
    stone: { id: 'stone', name: 'Pierre', iconKey: 'item_stone', color: 0x8d99ae },
    copper: { id: 'copper', name: 'Cuivre', iconKey: 'item_copper', color: 0xc96228 },
    iron: { id: 'iron', name: 'Fer', iconKey: 'item_iron', color: 0x808c96 },
    crystal: { id: 'crystal', name: 'Cristal', iconKey: 'item_crystal', color: 0x58c2e0 },
    fiber: { id: 'fiber', name: 'Fibre sauvage', iconKey: 'item_fiber', color: 0x7cb342 },
    berry: { id: 'berry', name: 'Baie sauvage', iconKey: 'item_berry', color: 0xd81b60 },
    herb: { id: 'herb', name: 'Herbe Médicinale', iconKey: 'item_herb', color: 0x9ccc65 },
    mushroom: { id: 'mushroom', name: 'Champignon', iconKey: 'item_mushroom', color: 0xde9733 },
    rare_ore: { id: 'rare_ore', name: 'Minerai Rare', iconKey: 'item_rare_ore', color: 0xf2cc5c },
    magic_essence: { id: 'magic_essence', name: 'Essence Magique', iconKey: 'item_magic_essence', color: 0xa972db }
};

const RESOURCE_VISUAL_STATE_FRAME = {
    available: 0,
    harvesting: 1,
    depleted: 2,
    respawning: 3
};

class ResourceNode extends Phaser.Physics.Arcade.Sprite {
    /**
     * @param {Phaser.Scene} scene
     * @param {number} x
     * @param {number} y
     * @param {Object|string} configOrTexture
     * @param {Object|null} maybeConfig
     */
    constructor(scene, x, y, configOrTexture = {}, maybeConfig = null) {
        const cfg = (typeof configOrTexture === 'string')
            ? (maybeConfig && typeof maybeConfig === 'object' ? maybeConfig : {})
            : (configOrTexture && typeof configOrTexture === 'object' ? configOrTexture : {});

        const rawType = cfg.type || 'wood';
        const normalizedType = ResourceNode.normalizeType(rawType);

        const posX = (typeof x === 'number' && Number.isFinite(x))
            ? x
            : (cfg.position && typeof cfg.position.x === 'number' ? cfg.position.x : 0);
        const posY = (typeof y === 'number' && Number.isFinite(y))
            ? y
            : (cfg.position && typeof cfg.position.y === 'number' ? cfg.position.y : 0);

        const textureOverride = (typeof configOrTexture === 'string') ? configOrTexture : (cfg.texture || null);
        const textureKey = textureOverride || ResourceNode._resolveTextureKey(scene, rawType, normalizedType);

        super(scene, posX, posY, textureKey);

        if (scene && scene.add && typeof scene.add.existing === 'function') {
            scene.add.existing(this);
        }
        if (scene && scene.physics && scene.physics.add && typeof scene.physics.add.existing === 'function') {
            scene.physics.add.existing(this, true);
        }

        if (typeof this.setOrigin === 'function') {
            this.setOrigin(0.5, 0.85);
        }
        if (typeof this.setImmovable === 'function') {
            this.setImmovable(true);
        }

        this.nodeId = cfg.id || null;
        this.rawType = rawType;
        this.type = normalizedType;
        this.resData = { type: rawType || normalizedType, yields: normalizedType };

        const defaultQty = (typeof cfg.quantity === 'number' && Number.isFinite(cfg.quantity))
            ? Math.max(0, Math.floor(cfg.quantity))
            : 1;
        this.maxQuantity = (typeof cfg.maxQuantity === 'number' && Number.isFinite(cfg.maxQuantity) && cfg.maxQuantity > 0)
            ? Math.floor(cfg.maxQuantity)
            : Math.max(1, defaultQty);
        this.quantity = defaultQty;

        const rawRespawn = cfg.respawnMs !== undefined ? cfg.respawnMs : cfg.respawn;
        this.respawnMs = (typeof rawRespawn === 'number' && Number.isFinite(rawRespawn) && rawRespawn > 0)
            ? rawRespawn
            : 0;

        this.position = { x: posX, y: posY };
        this.interactionRadius = (typeof cfg.interactionRadius === 'number' && Number.isFinite(cfg.interactionRadius) && cfg.interactionRadius > 0)
            ? cfg.interactionRadius
            : 72;

        this.shadow = cfg.shadow || null;
        this._respawnTimer = null;
        this._destroyed = false;

        const meta = ResourceNode._resolveResourceMeta(normalizedType);
        this.itemName = cfg.name || meta.name;
        this.iconKey = cfg.iconKey || meta.iconKey;
        this.particleColor = (typeof cfg.particleColor === 'number') ? cfg.particleColor : meta.color;

        const fw = (typeof cfg.footprintWidth === 'number' && Number.isFinite(cfg.footprintWidth))
            ? cfg.footprintWidth
            : (normalizedType === 'stone' ? 32 : 28);
        const fh = (typeof cfg.footprintHeight === 'number' && Number.isFinite(cfg.footprintHeight))
            ? cfg.footprintHeight
            : 18;

        if (typeof DepthSortSystem !== 'undefined' && DepthSortSystem) {
            DepthSortSystem.applyYDepth(this, 0, { shadow: this.shadow, shadowX: posX });
            DepthSortSystem.applySpriteFootprint(this, fw, fh);
        } else {
            this.setDepth(Math.floor(posY));
            if (this.shadow) {
                if (typeof this.shadow.setDepth === 'function') this.shadow.setDepth(Math.floor(posY) - 0.5);
                else this.shadow.depth = Math.floor(posY) - 0.5;
            }
            if (this.body && typeof this.body.setSize === 'function') {
                this.body.setSize(fw, fh);
            }
        }

        this.isDepleted = this.quantity <= 0;
        this.isDestroyed = this.isDepleted;
        if (this.isDepleted) {
            if (typeof this.setVisible === 'function') this.setVisible(false);
            if (this.body && typeof this.body.setEnable === 'function') this.body.setEnable(false);
        }
    }

    /**
     * Normalise les alias de type ('bush'|'stump'->'wood', 'rock'->'stone', 'plant'->'herb').
     * @param {string} rawType
     * @returns {string}
     */
    static normalizeType(rawType) {
        const key = String(rawType || 'wood').toLowerCase();
        if (key === 'bush' || key === 'stump') return 'wood';
        if (key === 'rock') return 'stone';
        if (key === 'plant') return 'herb';
        if (RESOURCE_NODE_FALLBACKS[key]) return key;
        return 'wood';
    }

    static _resolveResourceMeta(type) {
        const cfgRes = (typeof GameConfig !== 'undefined' && GameConfig && GameConfig.resources)
            ? GameConfig.resources[type]
            : null;
        const fb = RESOURCE_NODE_FALLBACKS[type] || RESOURCE_NODE_FALLBACKS.wood;
        return {
            id: (cfgRes && cfgRes.id) || fb.id,
            name: (cfgRes && cfgRes.name) || fb.name,
            iconKey: (cfgRes && cfgRes.iconKey) || fb.iconKey,
            color: fb.color
        };
    }

    static _resolveTextureKey(scene, rawType, normalizedType) {
        const raw = String(rawType || '').toLowerCase();
        let candidates;
        if (raw === 'stump') {
            candidates = ['prop_stump', 'tex_stump', 'res_wood_states', 'prop_bush', 'tex_bush'];
        } else if (normalizedType === 'stone') {
            candidates = ['prop_rock', 'res_stone_states', 'tex_ruin_small', 'prop_rock_small'];
        } else if (['copper', 'iron', 'crystal', 'mushroom', 'rare_ore', 'magic_essence'].includes(normalizedType)) {
            candidates = [`res_${normalizedType}_states`, `res_${normalizedType}`, 'prop_rock', 'prop_herb_patch'];
        } else if (normalizedType === 'herb') {
            candidates = ['prop_herb_patch', 'res_herb_states', 'tex_herb', 'prop_bush', 'tex_bush'];
        } else if (normalizedType === 'fiber') {
            candidates = ['res_fiber_states', 'prop_herb_patch', 'tex_herb', 'prop_bush', 'tex_bush', 'item_fiber'];
        } else if (normalizedType === 'berry') {
            candidates = ['prop_bush_berry', 'prop_bush', 'tex_bush', 'item_berry'];
        } else {
            candidates = ['prop_bush', 'tex_bush', 'prop_stump', 'tex_stump'];
        }

        if (scene && scene.textures && typeof scene.textures.exists === 'function') {
            for (let i = 0; i < candidates.length; i++) {
                if (scene.textures.exists(candidates[i])) {
                    return candidates[i];
                }
            }
        }
        return candidates[0];
    }

    /**
     * Vérifie si le joueur peut récolter ce nœud maintenant.
     * @param {Object|null} player
     * @returns {boolean}
     */
    canHarvest(player = null) {
        if (!this.active || this.isDepleted || this.isDestroyed || this.quantity <= 0) {
            return false;
        }
        if (player && (player.active === false || player.isAttacking === true)) {
            return false;
        }
        return true;
    }

    _orientPlayerToward(player) {
        if (!player) return;
        if (typeof player.faceToward === 'function') {
            player.faceToward(this.x, this.y);
            return;
        }
        if (typeof player.x !== 'number' || typeof player.y !== 'number') return;
        const dx = this.x - player.x;
        const dy = this.y - player.y;
        if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return;
        if (Math.abs(dx) >= Math.abs(dy)) {
            player.facing = dx >= 0 ? 'right' : 'left';
        } else {
            player.facing = dy >= 0 ? 'down' : 'up';
        }
    }

    /**
     * Exécute la récolte : orientation, animation, rendement, inventaire, quête, feedback et épuisement.
     * @param {Object} player
     * @param {Phaser.Scene} scene
     * @returns {boolean}
     */
    setVisualState(stateName) {
        this.visualState = stateName;
        const frame = RESOURCE_VISUAL_STATE_FRAME[stateName];
        if (frame === undefined) return;
        const texKey = this.texture && this.texture.key;
        if (texKey && texKey.endsWith('_states') && typeof this.setFrame === 'function') {
            this.setFrame(frame);
        }
    }

    harvest(player, scene = this.scene) {
        const activeScene = scene || this.scene;
        if (!this.canHarvest(player)) return false;

        this._orientPlayerToward(player);
        this.setVisualState('harvesting');
        if (player && typeof player.playActionAnimation === 'function') {
            const animName = ['stone', 'copper', 'iron', 'crystal', 'rare_ore'].includes(this.type)
                ? 'harvest_mine'
                : (this.type === 'wood' ? 'harvest_wood' : 'harvest_herb');
            player.playActionAnimation(animName, 260);
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        this._spawnHarvestFeedback(activeScene, reducedMotion);

        const rawYield = (gs && typeof gs.getHarvestYield === 'function')
            ? gs.getHarvestYield(this.type)
            : 1;
        const yieldCount = (typeof rawYield === 'number' && Number.isFinite(rawYield) && rawYield > 0)
            ? Math.floor(rawYield)
            : 1;
        // Le bonus d'outil (ex: Hachette +1) s'ajoute réellement au rendement au lieu d'être plafonné sur les nœuds quantity=1
        const baseConsume = Math.min(this.quantity, 1);
        const toolBonus = Math.max(0, yieldCount - 1);
        const qty = baseConsume + toolBonus;
        this.quantity = Math.max(0, this.quantity - baseConsume);

        if (!reducedMotion && activeScene && activeScene.tweens && typeof activeScene.tweens.add === 'function') {
            activeScene.tweens.add({
                targets: this,
                alpha: { from: 1, to: 0.75 },
                duration: 90,
                yoyo: true,
                onComplete: () => {
                    if (this && !this.isDepleted && typeof this.setAlpha === 'function') {
                        this.setAlpha(1);
                    }
                }
            });
        }

        if (gs) {
            if (typeof gs.addItem === 'function') {
                gs.addItem({
                    id: this.type,
                    name: this.itemName,
                    qty,
                    iconKey: this.iconKey
                });
            }
            if (typeof gs.syncQuestProgress === 'function') {
                gs.syncQuestProgress({ type: 'harvest', target: this.type, amount: qty });
            }
        }

        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('harvest');
        }
        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(`Récolté : ${this.itemName} x${qty}`);
        }

        if (activeScene && activeScene.cameras && activeScene.cameras.main && typeof activeScene.cameras.main.shake === 'function') {
            const shakeAllowed = !(gs && gs.accessibility && gs.accessibility.cameraShakeEnabled === false);
            if (shakeAllowed && !reducedMotion) {
                activeScene.cameras.main.shake(45, 0.004);
            }
        }

        this._spawnFeedback(activeScene, qty, reducedMotion);

        if (activeScene && activeScene.events && typeof activeScene.events.emit === 'function') {
            activeScene.events.emit('ResourceHarvested', { node: this, type: this.type, qty });
        }

        if (this.quantity <= 0) {
            this.isDepleted = true;
            this.isDestroyed = true;
            this.setVisualState('depleted');
            if (typeof this.setVisible === 'function') this.setVisible(false);
            if (this.shadow && typeof this.shadow.setVisible === 'function') this.shadow.setVisible(false);
            if (this.body && typeof this.body.setEnable === 'function') this.body.setEnable(false);

            if (this.respawnMs > 0 && activeScene && activeScene.time && typeof activeScene.time.delayedCall === 'function') {
                this._respawnTimer = activeScene.time.delayedCall(this.respawnMs, () => this.respawn());
            } else {
                if (typeof this.setActive === 'function') this.setActive(false);
            }
        } else {
            this.setVisualState('available');
        }

        return true;
    }

    _spawnHarvestFeedback(activeScene, reducedMotion) {
        if (reducedMotion || !activeScene) return;
        const chipColors = {
            wood: 0x9e6b3b,
            stone: 0x9aa6b0,
            copper: 0xd97a36,
            iron: 0x7b8a99,
            crystal: 0x4fc3f7,
            rare_ore: 0xffd54f,
            magic_essence: 0xce93d8,
            herb: 0x6ea844,
            fiber: 0xb39ddb,
            berry: 0xe53935
        };
        const col = chipColors[this.type] || 0x8bc34a;
        if (activeScene.tweens && typeof activeScene.tweens.add === 'function') {
            const origX = this.x;
            activeScene.tweens.add({
                targets: this,
                x: origX + 3,
                duration: 45,
                yoyo: true,
                repeat: 1,
                onComplete: () => { if (this && this.active) this.x = origX; }
            });
        }
        if (activeScene.add && typeof activeScene.add.rectangle === 'function' && activeScene.tweens && typeof activeScene.tweens.add === 'function') {
            for (let i = 0; i < 4; i++) {
                const chip = activeScene.add.rectangle(this.x + (i - 1.5) * 4, this.y - 10, 4, 4, col);
                if (chip && typeof chip.setDepth === 'function') chip.setDepth(Math.floor(this.y) + 6);
                const angle = (-Math.PI * 0.85) + (i * Math.PI * 0.25);
                activeScene.tweens.add({
                    targets: chip,
                    x: chip.x + Math.cos(angle) * 20,
                    y: chip.y + Math.sin(angle) * 18,
                    alpha: 0,
                    duration: 280,
                    ease: 'Quad.easeOut',
                    onComplete: () => { if (chip && typeof chip.destroy === 'function') chip.destroy(); }
                });
            }
        }
    }

    _spawnFeedback(scene, qty, reducedMotion) {
        if (!scene || !scene.add) return;

        if (typeof scene.add.text === 'function') {
            const txt = scene.add.text(this.x, this.y - 20, `+${qty} ${this.itemName}`, {
                fontSize: '10px',
                fontFamily: '"Press Start 2P"',
                color: '#ffffff',
                stroke: '#000',
                strokeThickness: 2
            });
            if (txt && typeof txt.setOrigin === 'function') txt.setOrigin(0.5);
            if (txt && typeof txt.setDepth === 'function') txt.setDepth(9002);

            if (!reducedMotion && scene.tweens && typeof scene.tweens.add === 'function') {
                scene.tweens.add({
                    targets: txt,
                    y: txt.y - 40,
                    alpha: 0,
                    duration: 1200,
                    onComplete: () => {
                        if (txt && typeof txt.destroy === 'function') txt.destroy();
                    }
                });
            } else if (scene.time && typeof scene.time.delayedCall === 'function') {
                scene.time.delayedCall(900, () => {
                    if (txt && typeof txt.destroy === 'function') txt.destroy();
                });
            }
        }

        if (!reducedMotion && typeof scene.add.rectangle === 'function') {
            const particleDepth = Math.floor(this.y) + 10;
            for (let i = 0; i < 5; i++) {
                const p = scene.add.rectangle(this.x, this.y - 8, 6, 6, this.particleColor);
                if (p && typeof p.setDepth === 'function') p.setDepth(particleDepth);
                if (scene.physics && scene.physics.add && typeof scene.physics.add.existing === 'function') {
                    scene.physics.add.existing(p);
                    if (p.body && typeof p.body.setVelocity === 'function') {
                        const vx = (i - 2) * 28;
                        const vy = -55 - (i % 2) * 25;
                        p.body.setVelocity(vx, vy);
                    }
                }
                if (scene.tweens && typeof scene.tweens.add === 'function') {
                    scene.tweens.add({
                        targets: p,
                        alpha: 0,
                        duration: 500,
                        onComplete: () => {
                            if (p && typeof p.destroy === 'function') p.destroy();
                        }
                    });
                }
            }
        }
    }

    /**
     * Régénère le nœud après écoulement du délai de réapparition.
     */
    respawn() {
        if (this._destroyed) return;
        this.quantity = this.maxQuantity;
        this.isDepleted = false;
        this.isDestroyed = false;
        this._respawnTimer = null;
        this.setVisualState('available');
        if (typeof this.setActive === 'function') this.setActive(true);
        if (typeof this.setVisible === 'function') this.setVisible(true);
        if (typeof this.setAlpha === 'function') this.setAlpha(1);
        if (this.shadow && typeof this.shadow.setVisible === 'function') this.shadow.setVisible(true);
        if (this.body && typeof this.body.setEnable === 'function') this.body.setEnable(true);
    }

    destroy(fromScene) {
        this._destroyed = true;
        if (this._respawnTimer && typeof this._respawnTimer.remove === 'function') {
            this._respawnTimer.remove();
            this._respawnTimer = null;
        }
        if (!fromScene && this.shadow && typeof this.shadow.destroy === 'function') {
            this.shadow.destroy();
        }
        this.shadow = null;
        super.destroy(fromScene);
    }
}

if (typeof window !== 'undefined') {
    window.ResourceNode = ResourceNode;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ResourceNode;
}
