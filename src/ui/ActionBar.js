/**
 * src/ui/ActionBar.js
 * Barre de compétences cliquable (bas-centre) 100 % souris avec :
 * - 5 emplacements (Frappe, Tourbillon, Onde AoE, Esquive, Soin)
 * - Icônes SpriteKiln homogènes + fallback lisible
 * - Temps de recharge visibles (voile sombre + minuteur numérique)
 * - Indicateur visuel de ciblage actif (AoE) et compteur de potions
 * - Infobulles au survol + isolation stricte des clics UI
 * Compatible Browser (window.ActionBar) & Node.js (CommonJS).
 */

const ACTION_BAR_SLOTS = [
    { id: 'slash', keyHint: '1', iconKey: 'skill_slash', fallback: 'ATQ' },
    { id: 'whirlwind', keyHint: '2', iconKey: 'skill_shield', fallback: 'TRB' },
    { id: 'runic_wave', keyHint: '3', iconKey: 'skill_bow', fallback: 'AoE' },
    { id: 'dodge', keyHint: '4', iconKey: 'skill_dodge', fallback: 'ESQ' },
    { id: 'heal', keyHint: '5', iconKey: 'skill_heal', fallback: 'SOIN' }
];

class ActionBar {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.slotSize = 38;
        this.gap = 6;
        this.padX = 8;
        this.padY = 6;
        this.count = ACTION_BAR_SLOTS.length;
        this.width = this.padX * 2 + this.count * this.slotSize + (this.count - 1) * this.gap;
        this.height = this.slotSize + this.padY * 2 + 8;
        this.x = Math.round((800 - this.width) / 2);
        this.y = options.y !== undefined ? options.y : 542;
        this.depth = options.depth !== undefined ? options.depth : 14;
        this.visible = true;

        this.slots = [];
        this.frameBg = null;
        this.cooldownGraphics = null;
        this._build();
    }

    getBounds() {
        return { x: this.x, y: this.y, w: this.width, h: this.height, visible: this.visible };
    }

    _build() {
        if (!this.scene || !this.scene.add) return;
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;

        this.frameBg = this.scene.add.graphics().setDepth(this.depth);
        if (tm && typeof tm.drawPanel === 'function') {
            tm.drawPanel(this.frameBg, this.x, this.y, this.width, this.height, { alpha: 0.94, rivets: true });
        } else {
            this.frameBg.fillStyle(0x1e1513, 0.94);
            this.frameBg.fillRect(this.x, this.y, this.width, this.height);
        }

        this.cooldownGraphics = this.scene.add.graphics().setDepth(this.depth + 2);

        ACTION_BAR_SLOTS.forEach((def, idx) => {
            const sx = this.x + this.padX + idx * (this.slotSize + this.gap);
            const sy = this.y + this.padY;

            const slotBg = this.scene.add.graphics().setDepth(this.depth + 0.5);
            const hasTex = Boolean(
                this.scene.textures &&
                typeof this.scene.textures.exists === 'function' &&
                this.scene.textures.exists(def.iconKey)
            );
            let icon = null;
            if (hasTex && typeof this.scene.add.image === 'function') {
                icon = this.scene.add.image(sx + this.slotSize / 2, sy + this.slotSize / 2, def.iconKey)
                    .setOrigin(0.5, 0.5)
                    .setDisplaySize(28, 28)
                    .setDepth(this.depth + 1);
            } else {
                icon = this.scene.add.text(sx + this.slotSize / 2, sy + this.slotSize / 2, def.fallback, {
                    fontSize: '7px',
                    fontFamily: '"Press Start 2P", monospace',
                    color: '#ffe37d',
                    stroke: '#000',
                    strokeThickness: 2
                }).setOrigin(0.5, 0.5).setDepth(this.depth + 1);
            }

            const keyText = this.scene.add.text(sx + 3, sy + 2, def.keyHint, {
                fontSize: '6px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#d4a438',
                stroke: '#000',
                strokeThickness: 2
            }).setDepth(this.depth + 3);

            const badgeText = this.scene.add.text(sx + this.slotSize - 2, sy + this.slotSize - 2, '', {
                fontSize: '6px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#8be3f7',
                stroke: '#000',
                strokeThickness: 2
            }).setOrigin(1, 1).setDepth(this.depth + 3);

            const cdText = this.scene.add.text(sx + this.slotSize / 2, sy + this.slotSize / 2, '', {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffffff',
                stroke: '#000',
                strokeThickness: 3
            }).setOrigin(0.5, 0.5).setDepth(this.depth + 3.5);

            const hitZone = (typeof this.scene.add.zone === 'function')
                ? this.scene.add.zone(sx + this.slotSize / 2, sy + this.slotSize / 2, this.slotSize, this.slotSize).setDepth(this.depth + 4)
                : null;

            const slotEntry = {
                id: def.id,
                def,
                x: sx,
                y: sy,
                size: this.slotSize,
                hovered: false,
                slotBg,
                icon,
                keyText,
                badgeText,
                cdText,
                hitZone
            };

            const isBlockedByDom = () => {
                if (typeof window === 'undefined' || !window.inputContextController) return false;
                const icc = window.inputContextController;
                const blocking = typeof icc.isDomBlockingWorldInput === 'function' && icc.isDomBlockingWorldInput();
                const consumed = typeof icc.wasDomClickConsumed === 'function' && icc.wasDomClickConsumed();
                return Boolean(blocking || consumed);
            };

            if (hitZone && typeof hitZone.setInteractive === 'function') {
                hitZone.setInteractive({ useHandCursor: true });
                hitZone.on('pointerover', (pointer) => {
                    if (isBlockedByDom()) return;
                    slotEntry.hovered = true;
                    this._drawSlotBg(slotEntry, false);
                    if (typeof window !== 'undefined' && window.tooltipManager) {
                        window.tooltipManager.show(
                            pointer ? pointer.x : sx,
                            pointer ? pointer.y - 60 : sy - 60,
                            this._buildSkillTooltip(def.id)
                        );
                    }
                });
                hitZone.on('pointerout', () => {
                    slotEntry.hovered = false;
                    this._drawSlotBg(slotEntry, false);
                    if (typeof window !== 'undefined' && window.tooltipManager) {
                        window.tooltipManager.hide();
                    }
                });
                hitZone.on('pointerdown', (pointer, lx, ly, event) => {
                    if (isBlockedByDom()) return;
                    if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
                    if (typeof window !== 'undefined' && window.uiManager) {
                        window.uiManager.consumePointerClick(160);
                    }
                    this.activateSlot(def.id);
                });
            }

            this._drawSlotBg(slotEntry, false);
            this.slots.push(slotEntry);
        });

        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.registerRegion === 'function') {
            window.uiManager.registerRegion('actionbar', () => this.getBounds());
        }
    }

    _drawSlotBg(slot, isArmed = false) {
        if (!slot || !slot.slotBg) return;
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        slot.slotBg.clear();
        if (tm && typeof tm.drawPanel === 'function') {
            tm.drawPanel(slot.slotBg, slot.x, slot.y, slot.size, slot.size, {
                variant: 'slot',
                hovered: slot.hovered,
                selected: isArmed
            });
        } else {
            slot.slotBg.fillStyle(isArmed ? 0x244a22 : 0x140d0c, 0.95);
            slot.slotBg.fillRect(slot.x, slot.y, slot.size, slot.size);
        }
    }

    _buildSkillTooltip(skillId) {
        const cfg = (typeof GameConfig !== 'undefined' && GameConfig.skills && GameConfig.skills[skillId])
            ? GameConfig.skills[skillId]
            : null;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!cfg) return { title: skillId, lines: [] };
        const lines = [];
        let mpCost = cfg.mpCost || 0;
        let stamCost = cfg.staminaCost || 0;
        if (skillId === 'runic_wave' && gs && typeof gs.hasSkill === 'function' && gs.hasSkill('runic_power')) {
            mpCost = Math.max(4, mpCost - 3);
        }
        if (skillId === 'dodge' && gs && typeof gs.hasSkill === 'function' && gs.hasSkill('light_step')) {
            stamCost = Math.max(8, stamCost - 8);
        }
        const meta = [];
        if (mpCost > 0) meta.push(`${mpCost} PM`);
        if (stamCost > 0) meta.push(`${stamCost} END`);
        if (cfg.cooldownMs >= 1000) meta.push(`Recharge ${(cfg.cooldownMs / 1000).toFixed(1)}s`);
        if (meta.length > 0) lines.push(meta.join('  |  '));
        if (cfg.desc) lines.push(cfg.desc);
        return { title: cfg.name, lines };
    }

    _getActiveGameplayScene() {
        if (this.scene && this.scene._platformerMode && this.scene._platformerScene) {
            return this.scene._platformerScene;
        }
        const ui = (typeof window !== 'undefined' && window.uiManager) ? window.uiManager : null;
        if (this.scene && this.scene.scene && typeof this.scene.scene.get === 'function') {
            const ps = this.scene.scene.get('PlatformerScene');
            const psActive = ps && (
                (typeof this.scene.scene.isActive === 'function' && this.scene.scene.isActive('PlatformerScene')) ||
                (ps.sys && typeof ps.sys.isActive === 'function' && ps.sys.isActive())
            );
            if (psActive) return ps;
        }
        if (ui && ui._platformerScene && (!this.scene || this.scene._platformerMode)) {
            const ps = ui._platformerScene;
            const psActive = ps.sys && typeof ps.sys.isActive === 'function' ? ps.sys.isActive() : (ps.active !== false);
            if (psActive) return ps;
        }
        if (this.scene && this.scene.scene && typeof this.scene.scene.get === 'function') {
            return this.scene.scene.get('WorldScene');
        }
        return (ui && ui._worldScene) || null;
    }

    activateSlot(skillId) {
        const ws = this._getActiveGameplayScene();
        if (skillId === 'heal') {
            if (this.scene && typeof this.scene._tryUseBestHeal === 'function') {
                return this.scene._tryUseBestHeal();
            }
            return false;
        }
        if (ws && typeof ws.triggerSkill === 'function') {
            return ws.triggerSkill(skillId);
        }
        return false;
    }

    update() {
        if (!this.visible || !this.cooldownGraphics) return;
        const ws = this._getActiveGameplayScene();
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const inv = (gs && Array.isArray(gs.inventory)) ? gs.inventory : [];

        this.cooldownGraphics.clear();

        for (let i = 0; i < this.slots.length; i++) {
            const slot = this.slots[i];
            const isArmed = Boolean(ws && ws.activeTargetingSkill && ws.activeTargetingSkill.id === slot.id);
            if (isArmed !== slot._lastArmed) {
                slot._lastArmed = isArmed;
                this._drawSlotBg(slot, isArmed);
            }

            // Badge bas-droit (coût PM / nombre de soins)
            if (slot.id === 'heal') {
                const count = inv.reduce((sum, it) => (it && (it.id === 'potion' || it.id === 'food_stew' || it.id === 'berry') ? sum + (it.qty || 0) : sum), 0);
                slot.badgeText.setText(count > 0 ? `x${count}` : '0');
                slot.badgeText.setColor(count > 0 ? '#8ae645' : '#ff8a80');
            } else {
                const cfg = (typeof GameConfig !== 'undefined' && GameConfig.skills) ? GameConfig.skills[slot.id] : null;
                if (cfg && cfg.mpCost > 0) {
                    const cost = (slot.id === 'runic_wave' && gs && gs.hasSkill && gs.hasSkill('runic_power')) ? Math.max(4, cfg.mpCost - 3) : cfg.mpCost;
                    const enough = Boolean(gs && gs.player && (gs.player.mp || 0) >= cost);
                    slot.badgeText.setText(`${cost}`);
                    slot.badgeText.setColor(enough ? '#8be3f7' : '#ff8a80');
                } else {
                    slot.badgeText.setText('');
                }
            }

            // Cooldown visible (voile proportionnel + secondes restantes)
            const cd = (ws && typeof ws.getSkillCooldownState === 'function')
                ? ws.getSkillCooldownState(slot.id)
                : { remainingMs: 0, ratio: 0 };
            if (cd.remainingMs > 60) {
                const h = Math.max(2, Math.round((slot.size - 4) * cd.ratio));
                this.cooldownGraphics.fillStyle(0x0c080a, 0.72);
                this.cooldownGraphics.fillRect(slot.x + 2, slot.y + slot.size - 2 - h, slot.size - 4, h);
                slot.cdText.setText((cd.remainingMs / 1000).toFixed(1));
                slot.cdText.setVisible(true);
            } else {
                slot.cdText.setText('');
                slot.cdText.setVisible(false);
            }
        }
    }

    setVisible(v) {
        this.visible = Boolean(v);
        if (this.frameBg) this.frameBg.setVisible(this.visible);
        if (this.cooldownGraphics) this.cooldownGraphics.setVisible(this.visible);
        this.slots.forEach(s => {
            [s.slotBg, s.icon, s.keyText, s.badgeText, s.cdText, s.hitZone].forEach(o => {
                if (o && typeof o.setVisible === 'function') o.setVisible(this.visible);
            });
        });
    }

    destroy() {
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.unregisterRegion === 'function') {
            window.uiManager.unregisterRegion('actionbar');
        }
        if (this.frameBg && typeof this.frameBg.destroy === 'function') this.frameBg.destroy();
        if (this.cooldownGraphics && typeof this.cooldownGraphics.destroy === 'function') this.cooldownGraphics.destroy();
        this.slots.forEach(s => {
            [s.slotBg, s.icon, s.keyText, s.badgeText, s.cdText, s.hitZone].forEach(o => {
                if (o && typeof o.destroy === 'function') o.destroy();
            });
        });
        this.slots = [];
    }
}

if (typeof window !== 'undefined') {
    window.ACTION_BAR_SLOTS = ACTION_BAR_SLOTS;
    window.ActionBar = ActionBar;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ActionBar, ACTION_BAR_SLOTS };
}
