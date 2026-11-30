/**
 * src/objects/Pickup.js
 * Objet ramassable au sol (butin, ressources, pièces d'or) avec corps physique Arcade,
 * animation d'apparition douce et collecte sécurisée par chevauchement (overlap).
 * Compatible navigateur (window.Pickup) et Node.js (CommonJS + new Function).
 */

class Pickup extends Phaser.Physics.Arcade.Sprite {
    /**
     * @param {Phaser.Scene} scene
     * @param {number} x
     * @param {number} y
     * @param {Object} config - { itemId, name, qty, gold, iconKey }
     */
    constructor(scene, x, y, config = {}) {
        const cfg = (config && typeof config === 'object') ? config : {};
        const itemId = cfg.itemId || cfg.id || null;

        const rawQty = cfg.qty !== undefined ? cfg.qty : (itemId ? 1 : 0);
        const qty = (typeof rawQty === 'number' && Number.isFinite(rawQty) && rawQty > 0)
            ? Math.floor(rawQty)
            : 0;

        const rawGold = cfg.gold !== undefined ? cfg.gold : 0;
        const gold = (typeof rawGold === 'number' && Number.isFinite(rawGold) && rawGold > 0)
            ? Math.floor(rawGold)
            : 0;

        const posX = (typeof x === 'number' && Number.isFinite(x)) ? x : 0;
        const posY = (typeof y === 'number' && Number.isFinite(y)) ? y : 0;

        const iconKey = Pickup._resolveIconKey(scene, itemId, gold, cfg.iconKey);

        super(scene, posX, posY, iconKey);

        this.itemId = itemId;
        this.qty = qty;
        this.gold = gold;
        this.iconKey = iconKey;
        this.name = cfg.name || Pickup._resolveItemName(itemId, gold);
        this.collected = false;

        if (scene && scene.add && typeof scene.add.existing === 'function') {
            scene.add.existing(this);
        }
        if (scene && scene.physics && scene.physics.add && typeof scene.physics.add.existing === 'function') {
            scene.physics.add.existing(this, false);
        }

        if (typeof this.setOrigin === 'function') {
            this.setOrigin(0.5, 0.5);
        }

        if (this.body && typeof this.body.setSize === 'function') {
            const boxSize = 28;
            this.body.setSize(boxSize, boxSize);
            if (typeof this.body.setOffset === 'function') {
                const w = (typeof this.width === 'number' && this.width > 0) ? this.width : 64;
                const h = (typeof this.height === 'number' && this.height > 0) ? this.height : 64;
                this.body.setOffset((w - boxSize) / 2, (h - boxSize) / 2);
            }
        }

        if (typeof DepthSortSystem !== 'undefined' && DepthSortSystem) {
            DepthSortSystem.applyYDepth(this);
        } else {
            this.setDepth(Math.floor(posY));
        }

        if (scene && scene.pickupGroup && typeof scene.pickupGroup.add === 'function') {
            scene.pickupGroup.add(this);
        }
        if (scene && Array.isArray(scene.pickups) && !scene.pickups.includes(this)) {
            scene.pickups.push(this);
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        if (!reducedMotion && scene && scene.tweens && typeof scene.tweens.add === 'function') {
            scene.tweens.add({
                targets: this,
                scale: { from: 1.25, to: 1 },
                alpha: { from: 0.7, to: 1 },
                duration: 240,
                ease: 'Bounce.easeOut'
            });
        }
    }

    static _resolveIconKey(scene, itemId, gold, explicitIcon) {
        const candidates = [];
        if (explicitIcon) candidates.push(explicitIcon);
        if (itemId && typeof LEGACY_ALIASES !== 'undefined' && LEGACY_ALIASES && LEGACY_ALIASES[itemId]) {
            candidates.push(LEGACY_ALIASES[itemId]);
        }
        if (itemId) {
            candidates.push(`item_${itemId}`, itemId);
        }
        if (gold > 0) {
            candidates.push('item_coins', 'coins');
        }
        candidates.push('item_fiber', 'item_wood');

        if (scene && scene.textures && typeof scene.textures.exists === 'function') {
            for (let i = 0; i < candidates.length; i++) {
                if (scene.textures.exists(candidates[i])) {
                    return candidates[i];
                }
            }
        }
        return candidates[0];
    }

    static _resolveItemName(itemId, gold) {
        if (itemId && typeof GameConfig !== 'undefined' && GameConfig && GameConfig.resources && GameConfig.resources[itemId]) {
            return GameConfig.resources[itemId].name || itemId;
        }
        const names = {
            fiber: 'Fibre sauvage',
            berry: 'Baie sauvage',
            wood: 'Bois',
            stone: 'Pierre',
            herb: 'Herbe Médicinale',
            potion: 'Potion de Soin',
            reinforced_staff: 'Bâton renforcé'
        };
        if (itemId && names[itemId]) return names[itemId];
        if (gold > 0 && !itemId) return "Pièces d'Or";
        return itemId || 'Objet';
    }

    /**
     * Collecte l'objet au sol au contact d'un joueur actif et vivant.
     * Protégé contre la double collecte lors de multiples steps physiques.
     * @param {Object} player
     * @param {Phaser.Scene} scene
     * @returns {boolean}
     */
    collect(player, scene = this.scene) {
        if (this.collected || !this.active) return false;
        if (!player || player.active === false) return false;

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && gs.player && typeof gs.player.hp === 'number' && gs.player.hp <= 0) {
            return false;
        }

        // Verrou immédiat pour éviter toute double collecte
        this.collected = true;
        if (this.body && typeof this.body.setEnable === 'function') {
            this.body.setEnable(false);
        }
        if (typeof this.setActive === 'function') this.setActive(false);
        if (typeof this.setVisible === 'function') this.setVisible(false);

        if (this.itemId && this.qty > 0 && gs && typeof gs.addItem === 'function') {
            gs.addItem({
                id: this.itemId,
                name: this.name,
                qty: this.qty,
                iconKey: this.iconKey
            });
        }

        if (this.gold > 0 && gs && gs.player) {
            const currentGold = (typeof gs.player.gold === 'number' && Number.isFinite(gs.player.gold))
                ? gs.player.gold
                : 0;
            gs.player.gold = currentGold + this.gold;
            if (typeof gs.save === 'function') {
                gs.save();
            }
        }

        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('loot');
        }

        const parts = [];
        if (this.itemId && this.qty > 0) parts.push(`${this.name} x${this.qty}`);
        if (this.gold > 0) parts.push(`${this.gold} Or`);
        const announceDetail = parts.length > 0 ? parts.join(' et ') : this.name;

        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce(`Ramassé : ${announceDetail}`);
        }

        const activeScene = scene || this.scene;
        const reducedMotion = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion === true);
        if (activeScene && activeScene.add && typeof activeScene.add.text === 'function') {
            const labelParts = [];
            if (this.itemId && this.qty > 0) labelParts.push(`+${this.qty} ${this.name}`);
            if (this.gold > 0) labelParts.push(`+${this.gold} Or`);
            const labelText = labelParts.join(' ');
            if (labelText) {
                const txt = activeScene.add.text(this.x, this.y - 16, labelText, {
                    fontSize: '10px',
                    fontFamily: '"Press Start 2P"',
                    color: (this.gold > 0 && !this.itemId) ? '#ffd54f' : '#ffffff',
                    stroke: '#000',
                    strokeThickness: 2
                });
                if (txt && typeof txt.setOrigin === 'function') txt.setOrigin(0.5);
                if (txt && typeof txt.setDepth === 'function') txt.setDepth(9002);

                if (!reducedMotion && activeScene.tweens && typeof activeScene.tweens.add === 'function') {
                    activeScene.tweens.add({
                        targets: txt,
                        y: txt.y - 32,
                        alpha: 0,
                        duration: 900,
                        onComplete: () => {
                            if (txt && typeof txt.destroy === 'function') txt.destroy();
                        }
                    });
                } else if (activeScene.time && typeof activeScene.time.delayedCall === 'function') {
                    activeScene.time.delayedCall(800, () => {
                        if (txt && typeof txt.destroy === 'function') txt.destroy();
                    });
                }
            }
        }

        this.destroy();
        return true;
    }

    destroy(fromScene) {
        const activeScene = this.scene;
        if (activeScene && activeScene.tweens && typeof activeScene.tweens.killTweensOf === 'function') {
            activeScene.tweens.killTweensOf(this);
        }
        if (!fromScene && activeScene && activeScene.pickupGroup && typeof activeScene.pickupGroup.remove === 'function') {
            activeScene.pickupGroup.remove(this);
        }
        if (activeScene && Array.isArray(activeScene.pickups)) {
            activeScene.pickups = activeScene.pickups.filter(p => p !== this);
        }
        super.destroy(fromScene);
    }
}

if (typeof window !== 'undefined') {
    window.Pickup = Pickup;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Pickup;
}
