/**
 * src/ui/TooltipManager.js
 * Infobulles flottantes pixel-art avec comparaison d'objets équipés (+/- deltas non-uniquement colorés),
 * description des compétences, coûts et prérequis, bornées dans la fenêtre 800x600.
 * Compatible Browser (window.TooltipManager) & Node.js (CommonJS).
 */

class TooltipManager {
    constructor() {
        this.scene = null;
        this.visible = false;
        this.lastPayload = null;
        this._bg = null;
        this._titleText = null;
        this._bodyText = null;
        this._depth = 9500;
    }

    attachScene(scene) {
        if (!scene || !scene.add) return;
        if (this.scene === scene && this._bg && this._bg.scene) return;
        this.destroy();
        this.scene = scene;
        this._bg = scene.add.graphics();
        if (typeof this._bg.setDepth === 'function') this._bg.setDepth(this._depth);
        this._titleText = scene.add.text(0, 0, '', {
            fontSize: '9px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d',
            stroke: '#120b10',
            strokeThickness: 2,
            wordWrap: { width: 220 }
        });
        if (typeof this._titleText.setDepth === 'function') this._titleText.setDepth(this._depth + 1);
        this._bodyText = scene.add.text(0, 0, '', {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#f5ebd6',
            stroke: '#120b10',
            strokeThickness: 2,
            lineSpacing: 5,
            wordWrap: { width: 220 }
        });
        if (typeof this._bodyText.setDepth === 'function') this._bodyText.setDepth(this._depth + 1);
        this.hide();
    }

    /**
     * Construit une infobulle enrichie avec comparaison face à l'objet actuellement équipé.
     */
    buildItemTooltip(item, gameState = null) {
        if (!item) return null;
        const gs = gameState || (typeof window !== 'undefined' ? window.gameState : null);
        const eq = (gs && gs.equipment) ? gs.equipment : {};
        const lines = [];

        const slotLabels = {
            weapon: 'Arme',
            armor: 'Armure',
            tool: 'Outil',
            accessory: 'Accessoire'
        };

        let slot = item.slot || null;
        if (!slot) {
            if (item.id === 'hatchet' || item.id === 'pickaxe_miner') slot = 'tool';
            else if (item.id === 'reinforced_staff' || item.id === 'sword_iron') slot = 'weapon';
            else if (item.id === 'armor_leather') slot = 'armor';
            else if (item.id === 'amulet_sun') slot = 'accessory';
        }

        if (slot) {
            lines.push(`Type : ${slotLabels[slot] || slot}`);
        } else if (item.id === 'potion' || item.id === 'berry' || item.id === 'food_stew') {
            lines.push('Type : Consommable');
        } else {
            lines.push('Type : Ressource / Objet');
        }

        if (typeof item.damageBonus === 'number' && item.damageBonus > 0) {
            lines.push(`Attaque : +${item.damageBonus} ATQ`);
        }
        if (typeof item.defenseBonus === 'number' && item.defenseBonus > 0) {
            lines.push(`Défense : +${item.defenseBonus} DÉF`);
        }
        if (typeof item.harvestBonus === 'number' && item.harvestBonus > 0) {
            lines.push(`Récolte : +${item.harvestBonus} rendement`);
        }

        if (item.id === 'potion') lines.push('Effet : Restaure +30 PV');
        else if (item.id === 'berry') lines.push('Effet : Restaure +15 PV');
        else if (item.id === 'food_stew') lines.push('Effet : +50 PV & +50 END');
        else if (item.id === 'sword_upgrade') lines.push('Effet : +4 ATQ permanent');
        else if (item.id === 'bridge') lines.push('Effet : Répare un pont');

        // Comparaison directe avec l'objet équipé dans le même emplacement
        if (slot) {
            const current = eq[slot];
            if (current && current.id === item.id) {
                lines.push('[✓] Actuellement équipé');
            } else if (current) {
                const atkDiff = (item.damageBonus || 0) - (current.damageBonus || 0);
                const defDiff = (item.defenseBonus || 0) - (current.defenseBonus || 0);
                const harvDiff = (item.harvestBonus || 0) - (current.harvestBonus || 0);
                const diffs = [];
                if (atkDiff !== 0) diffs.push(`${atkDiff > 0 ? '▲ +' : '▼ '}${atkDiff} ATQ`);
                if (defDiff !== 0) diffs.push(`${defDiff > 0 ? '▲ +' : '▼ '}${defDiff} DÉF`);
                if (harvDiff !== 0) diffs.push(`${harvDiff > 0 ? '▲ +' : '▼ '}${harvDiff} Réc.`);
                lines.push(`vs ${current.name} :`);
                lines.push(diffs.length > 0 ? `  ${diffs.join('  ')}` : '  = Stats équivalentes');
            } else {
                lines.push('Emplacement libre (▲ bonus)');
            }
            lines.push('Glisser ou clic droit');
        }

        return {
            title: item.name || item.id,
            lines
        };
    }

    show(x, y, payload) {
        if (!payload) {
            this.hide();
            return;
        }
        this.lastPayload = typeof payload === 'string'
            ? { title: payload, lines: [] }
            : {
                title: payload.title || '',
                lines: Array.isArray(payload.lines) ? payload.lines : (payload.body ? [payload.body] : [])
            };
        this.visible = true;

        if (typeof window !== 'undefined' &&
            window.hybridUI && typeof window.hybridUI.isActive === 'function' && window.hybridUI.isActive() &&
            window.tooltipController && typeof window.tooltipController.show === 'function') {
            if (this._bg && typeof this._bg.setVisible === 'function') this._bg.setVisible(false);
            if (this._titleText && typeof this._titleText.setVisible === 'function') this._titleText.setVisible(false);
            if (this._bodyText && typeof this._bodyText.setVisible === 'function') this._bodyText.setVisible(false);
            const px = typeof x === 'number' ? x : 400;
            const py = typeof y === 'number' ? y : 300;
            const vp = typeof window.hybridUI.phaserToViewport === 'function'
                ? window.hybridUI.phaserToViewport(px, py)
                : { x: px, y: py };
            window.tooltipController.show(vp.x, vp.y, payload);
            return;
        }

        if (!this.scene || !this._bg || !this._titleText || !this._bodyText) return;

        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        if (tm && typeof this._titleText.setFontSize === 'function') {
            this._titleText.setFontSize(tm.scaledFontSize(9));
            this._bodyText.setFontSize(tm.scaledFontSize(7));
        }

        this._titleText.setText(this.lastPayload.title);
        const bodyStr = this.lastPayload.lines.join('\n');
        this._bodyText.setText(bodyStr);

        const maxLineChars = Math.max(
            this.lastPayload.title.length,
            ...this.lastPayload.lines.map(l => String(l).length),
            12
        );
        const estW = Math.min(248, Math.max(132, maxLineChars * 7 + 22));
        const titleH = (typeof this._titleText.height === 'number' && this._titleText.height > 0) ? this._titleText.height : 12;
        const bodyH = bodyStr
            ? ((typeof this._bodyText.height === 'number' && this._bodyText.height > 0)
                ? this._bodyText.height
                : this.lastPayload.lines.length * 13)
            : 0;
        const boxW = Math.max(estW, (this._titleText.width || 0) + 18, (this._bodyText.width || 0) + 18);
        const boxH = Math.max(28, 14 + titleH + (bodyH > 0 ? bodyH + 6 : 0));

        // Position bornée dans 800x600
        let tx = Math.round((typeof x === 'number' ? x : 400) + 14);
        let ty = Math.round((typeof y === 'number' ? y : 300) + 14);
        if (tx + boxW > 792) tx = Math.max(8, Math.round((typeof x === 'number' ? x : 400) - boxW - 12));
        if (ty + boxH > 592) ty = Math.max(8, Math.round((typeof y === 'number' ? y : 300) - boxH - 12));

        this._bg.clear();
        if (tm && typeof tm.drawPanel === 'function') {
            tm.drawPanel(this._bg, tx, ty, boxW, boxH, { variant: 'tooltip', alpha: 0.97 });
        } else {
            this._bg.fillStyle(0x1a1210, 0.96);
            this._bg.fillRect(tx, ty, boxW, boxH);
            this._bg.lineStyle(1, 0xd4a438, 1);
            this._bg.strokeRect(tx, ty, boxW, boxH);
        }

        this._titleText.setPosition(tx + 9, ty + 7);
        this._bodyText.setPosition(tx + 9, ty + 7 + titleH + 5);

        this._bg.setVisible(true);
        this._titleText.setVisible(true);
        this._bodyText.setVisible(bodyStr.length > 0);
    }

    move(x, y) {
        if (this.visible && this.lastPayload) {
            if (typeof window !== 'undefined' &&
                window.hybridUI && typeof window.hybridUI.isActive === 'function' && window.hybridUI.isActive() &&
                window.tooltipController && typeof window.tooltipController.move === 'function') {
                const px = typeof x === 'number' ? x : 400;
                const py = typeof y === 'number' ? y : 300;
                const vp = typeof window.hybridUI.phaserToViewport === 'function'
                    ? window.hybridUI.phaserToViewport(px, py)
                    : { x: px, y: py };
                window.tooltipController.move(vp.x, vp.y);
                return;
            }
            this.show(x, y, this.lastPayload);
        }
    }

    hide() {
        this.visible = false;
        if (this._bg && typeof this._bg.setVisible === 'function') this._bg.setVisible(false);
        if (this._titleText && typeof this._titleText.setVisible === 'function') this._titleText.setVisible(false);
        if (this._bodyText && typeof this._bodyText.setVisible === 'function') this._bodyText.setVisible(false);
        if (typeof window !== 'undefined' &&
            window.tooltipController &&
            typeof window.tooltipController.isVisible === 'function' &&
            window.tooltipController.isVisible() &&
            typeof window.tooltipController.hide === 'function') {
            window.tooltipController.hide();
        }
    }

    isVisible() {
        return this.visible;
    }

    destroy() {
        [this._bg, this._titleText, this._bodyText].forEach(o => {
            if (o && typeof o.destroy === 'function') o.destroy();
        });
        this._bg = null;
        this._titleText = null;
        this._bodyText = null;
        this.scene = null;
        this.visible = false;
    }
}

const tooltipManagerInstance = new TooltipManager();

if (typeof window !== 'undefined') {
    window.TooltipManager = TooltipManager;
    window.tooltipManager = tooltipManagerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TooltipManager, tooltipManager: tooltipManagerInstance };
}
