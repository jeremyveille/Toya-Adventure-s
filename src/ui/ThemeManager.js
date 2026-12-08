/**
 * src/ui/ThemeManager.js
 * Design System partagé pour Toya Adventure's :
 * - Palette Fantasy Pixel-Art (bois sculpté, parchemin, vert forêt, beige, bronze doré)
 * - Panneaux extensibles style Nine-Slice pixel-art nets (zéro flou / anti-aliasing)
 * - Boutons unifiés avec états normal / hover / pressed / disabled + SFX discrets
 * - Échelle d'interface & échelle de texte réglables (Accessibilité)
 * Compatible Browser (window.ThemeManager) & Node.js (CommonJS).
 */

const TOYA_PALETTE = {
    outline: 0x120b10,
    panelBg: 0x1e1513,
    panelDeep: 0x140d0c,
    panelOverlay: 0x100a0d,
    woodDark: 0x4a2918,
    woodMid: 0x7a4826,
    woodLight: 0xa36838,
    parchment: 0xf0e4c8,
    parchmentMid: 0xd9c7a0,
    parchmentDark: 0xb69c72,
    parchmentInk: '#261812',
    forestDark: 0x1e3f1d,
    forestMid: 0x3f7a2d,
    forestLight: 0x8ae645,
    beige: 0xe6d6b5,
    bronzeDark: 0x8a5b1e,
    bronze: 0xb87b2c,
    bronzeLight: 0xd4a438,
    gold: 0xffe37d,
    dangerDark: 0x7a1c26,
    danger: 0xc93842,
    dangerLight: 0xf79999,
    manaDark: 0x1a4f70,
    mana: 0x2e8fc2,
    manaLight: 0x8be3f7,
    stamina: 0xd48424,
    disabledBg: 0x262120,
    disabledBorder: 0x5c534c,
    // Couleurs CSS
    css: {
        gold: '#ffe37d',
        bronze: '#d4a438',
        cream: '#f5ebd6',
        beige: '#e6d6b5',
        muted: '#b0a28c',
        forest: '#8ae645',
        danger: '#ff7a7a',
        mana: '#8be3f7',
        disabled: '#7d756d',
        ink: '#261812',
        stroke: '#120b10'
    }
};

class ThemeManager {
    constructor() {
        this.palette = TOYA_PALETTE;
        this.fontFamily = '"Press Start 2P", monospace';
    }

    getAccessibility() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        return (gs && gs.accessibility) ? gs.accessibility : {};
    }

    getUiScale() {
        const acc = this.getAccessibility();
        const raw = typeof acc.uiScale === 'number' && Number.isFinite(acc.uiScale) ? acc.uiScale : 1.0;
        return Math.max(0.85, Math.min(1.2, raw));
    }

    getTextScale() {
        const acc = this.getAccessibility();
        const raw = typeof acc.textScale === 'number' && Number.isFinite(acc.textScale) ? acc.textScale : 1.0;
        return Math.max(0.9, Math.min(1.25, raw));
    }

    isReducedMotion() {
        const acc = this.getAccessibility();
        return Boolean(acc.reducedMotion);
    }

    scaledFontSize(basePx) {
        const s = this.getTextScale();
        const px = Math.max(6, Math.round(basePx * s));
        return `${px}px`;
    }

    textStyle(basePx = 9, color = TOYA_PALETTE.css.cream, extra = {}) {
        return Object.assign({
            fontSize: this.scaledFontSize(basePx),
            fontFamily: this.fontFamily,
            color,
            stroke: TOYA_PALETTE.css.stroke,
            strokeThickness: basePx >= 12 ? 3 : 2
        }, extra);
    }

    /**
     * Dessine un panneau extensible style Nine-Slice pixel-art net.
     * Variantes : 'wood' (défaut), 'parchment', 'slot', 'tooltip', 'header', 'danger'
     */
    drawPanel(g, x, y, w, h, options = {}) {
        if (!g) return;
        const rx = Math.round(x);
        const ry = Math.round(y);
        const rw = Math.max(12, Math.round(w));
        const rh = Math.max(12, Math.round(h));
        const alpha = options.alpha !== undefined ? options.alpha : 0.95;
        const variant = options.variant || 'wood';
        const p = this.palette;

        // Ombre/contour externe pixel-art net
        g.fillStyle(p.outline, Math.min(1, alpha + 0.04));
        g.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);

        if (variant === 'slot') {
            const bg = options.selected ? p.forestDark : (options.hovered ? 0x35251d : p.panelDeep);
            const border = options.selected ? p.gold : (options.hovered ? p.bronzeLight : p.woodLight);
            g.fillStyle(p.woodDark, alpha);
            g.fillRect(rx, ry, rw, rh);
            g.fillStyle(bg, alpha);
            g.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
            g.lineStyle(1, border, 1);
            g.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
            return;
        }

        if (variant === 'tooltip') {
            g.fillStyle(p.woodMid, alpha);
            g.fillRect(rx, ry, rw, rh);
            g.fillStyle(0x1a1210, alpha);
            g.fillRect(rx + 3, ry + 3, rw - 6, rh - 6);
            g.lineStyle(1, p.bronzeLight, 1);
            g.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);
            // Petits coins dorés
            g.fillStyle(p.gold, 1);
            g.fillRect(rx + 1, ry + 1, 3, 3);
            g.fillRect(rx + rw - 4, ry + 1, 3, 3);
            g.fillRect(rx + 1, ry + rh - 4, 3, 3);
            g.fillRect(rx + rw - 4, ry + rh - 4, 3, 3);
            return;
        }

        const frameColor = variant === 'danger' ? p.dangerDark : (variant === 'forest' ? p.forestDark : p.woodMid);
        const hiColor = variant === 'danger' ? p.danger : (variant === 'forest' ? p.forestMid : p.woodLight);
        const shColor = variant === 'danger' ? 0x450d14 : p.woodDark;
        const innerBg = variant === 'parchment' ? p.parchment : (options.fillColor !== undefined ? options.fillColor : p.panelBg);
        const innerBorder = variant === 'parchment' ? p.bronzeDark : (options.borderColor !== undefined ? options.borderColor : p.bronzeLight);

        // Cadre bois biseauté (lumière haut-gauche)
        g.fillStyle(frameColor, alpha);
        g.fillRect(rx, ry, rw, rh);
        g.fillStyle(hiColor, alpha);
        g.fillRect(rx + 2, ry + 2, rw - 4, 2);
        g.fillRect(rx + 2, ry + 2, 2, rh - 4);
        g.fillStyle(shColor, alpha);
        g.fillRect(rx + 2, ry + rh - 4, rw - 4, 2);
        g.fillRect(rx + rw - 4, ry + 2, 2, rh - 4);

        // Fond intérieur
        g.fillStyle(innerBg, alpha);
        g.fillRect(rx + 4, ry + 4, rw - 8, rh - 8);
        g.lineStyle(2, innerBorder, 1);
        g.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);

        // Rivets bronze doré aux 4 coins (sauf si désactivés)
        if (options.rivets !== false && rw >= 24 && rh >= 24) {
            const rivets = [
                [rx + 1, ry + 1],
                [rx + rw - 6, ry + 1],
                [rx + 1, ry + rh - 6],
                [rx + rw - 6, ry + rh - 6]
            ];
            for (let i = 0; i < rivets.length; i++) {
                const [vx, vy] = rivets[i];
                g.fillStyle(p.bronze, 1);
                g.fillRect(vx, vy, 5, 5);
                g.fillStyle(p.gold, 1);
                g.fillRect(vx + 1, vy + 1, 2, 2);
            }
        }
    }

    /**
     * Crée un bouton interactif pixel-art avec états : normal, hover, pressed, disabled.
     */
    createButton(scene, x, y, w, h, label, onClick, options = {}) {
        if (!scene || !scene.add) return null;
        const rx = Math.round(x);
        const ry = Math.round(y);
        const rw = Math.max(20, Math.round(w));
        const rh = Math.max(16, Math.round(h));
        const depth = options.depth !== undefined ? options.depth : 32;
        const fontSize = options.fontSize || 8;
        const variant = options.variant || 'wood'; // 'wood' | 'forest' | 'danger' | 'tab' | 'close'
        const p = this.palette;

        const state = {
            hovered: false,
            pressed: false,
            disabled: Boolean(options.disabled),
            selected: Boolean(options.selected),
            label: String(label || '')
        };

        const bg = scene.add.graphics();
        if (typeof bg.setDepth === 'function') bg.setDepth(depth);

        const textObj = scene.add.text(
            rx + Math.floor(rw / 2),
            ry + Math.floor(rh / 2),
            state.label,
            this.textStyle(fontSize, options.color || p.css.cream, { align: 'center' })
        );
        if (typeof textObj.setOrigin === 'function') textObj.setOrigin(0.5, 0.5);
        if (typeof textObj.setDepth === 'function') textObj.setDepth(depth + 0.2);

        const draw = () => {
            if (!bg || typeof bg.clear !== 'function') return;
            bg.clear();
            const dy = state.pressed && !state.disabled ? 1 : 0;

            let outer = p.outline;
            let frame = p.woodMid;
            let hi = p.woodLight;
            let fill = 0x2b1d18;
            let border = p.bronze;
            let txtColor = options.color || p.css.cream;

            if (variant === 'forest') {
                frame = p.forestDark;
                hi = p.forestMid;
                fill = 0x223b1e;
                border = p.forestLight;
                txtColor = p.css.forest;
            } else if (variant === 'danger' || variant === 'close') {
                frame = p.dangerDark;
                hi = p.danger;
                fill = 0x3b1318;
                border = p.dangerLight;
                txtColor = '#ffd6d6';
            } else if (variant === 'tab') {
                fill = state.selected ? 0x3a2618 : 0x1b1311;
                border = state.selected ? p.gold : p.woodLight;
                txtColor = state.selected ? p.css.gold : p.css.beige;
            }

            if (state.disabled) {
                frame = p.disabledBg;
                hi = 0x38322e;
                fill = 0x1c1918;
                border = p.disabledBorder;
                txtColor = p.css.disabled;
            } else if (state.pressed) {
                fill = p.panelDeep;
                border = p.gold;
                txtColor = p.css.gold;
            } else if (state.hovered || state.selected) {
                fill = variant === 'danger' || variant === 'close' ? 0x5c1a22 : (variant === 'forest' ? 0x2e5426 : 0x3d291d);
                border = p.gold;
                txtColor = p.css.gold;
            }

            bg.fillStyle(outer, 0.96);
            bg.fillRect(rx - 1, ry - 1 + dy, rw + 2, rh + 2);
            bg.fillStyle(frame, 0.96);
            bg.fillRect(rx, ry + dy, rw, rh);
            bg.fillStyle(hi, 0.96);
            bg.fillRect(rx + 1, ry + 1 + dy, rw - 2, 2);
            bg.fillStyle(fill, 0.98);
            bg.fillRect(rx + 2, ry + 2 + dy, rw - 4, rh - 4);
            bg.lineStyle(1, border, 1);
            bg.strokeRect(rx + 1, ry + 1 + dy, rw - 2, rh - 2);

            if (textObj) {
                if (typeof textObj.setY === 'function') textObj.setY(ry + Math.floor(rh / 2) + dy);
                if (typeof textObj.setColor === 'function') textObj.setColor(txtColor);
            }
        };

        // Zone interactive dédiée couvrant exactement la surface du bouton
        const hitZone = (typeof scene.add.zone === 'function')
            ? scene.add.zone(rx + rw / 2, ry + rh / 2, rw, rh)
            : textObj;
        if (hitZone && typeof hitZone.setDepth === 'function') hitZone.setDepth(depth + 0.4);
        if (hitZone && typeof hitZone.setInteractive === 'function') {
            hitZone.setInteractive({ useHandCursor: !state.disabled });
        }

        const playUiSfx = (key) => {
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play(key);
            }
        };

        const isBlockedByDom = () => {
            if (typeof window === 'undefined' || !window.inputContextController) return false;
            const icc = window.inputContextController;
            const blocking = typeof icc.isDomBlockingWorldInput === 'function' && icc.isDomBlockingWorldInput();
            const consumed = typeof icc.wasDomClickConsumed === 'function' && icc.wasDomClickConsumed();
            return Boolean(blocking || consumed);
        };

        if (hitZone && typeof hitZone.on === 'function') {
            hitZone.on('pointerover', (pointer) => {
                if (state.disabled || isBlockedByDom()) return;
                state.hovered = true;
                draw();
                if (options.tooltip && typeof window !== 'undefined' && window.tooltipManager) {
                    const px = pointer ? pointer.x : (rx + rw / 2);
                    const py = pointer ? pointer.y : ry;
                    window.tooltipManager.show(px, py, typeof options.tooltip === 'function' ? options.tooltip() : options.tooltip);
                }
            });
            hitZone.on('pointerout', () => {
                state.hovered = false;
                state.pressed = false;
                draw();
                if (options.tooltip && typeof window !== 'undefined' && window.tooltipManager) {
                    window.tooltipManager.hide();
                }
            });
            hitZone.on('pointerdown', (pointer, lx, ly, event) => {
                if (isBlockedByDom()) {
                    return;
                }
                if (event && typeof event.stopPropagation === 'function') {
                    event.stopPropagation();
                }
                if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.consumePointerClick === 'function') {
                    window.uiManager.consumePointerClick();
                }
                if (state.disabled) {
                    playUiSfx('hit');
                    if (options.disabledReason && typeof window !== 'undefined' && window.notificationManager) {
                        window.notificationManager.show(options.disabledReason, 'error');
                    }
                    return;
                }
                state.pressed = true;
                draw();
                playUiSfx(options.sfx || 'ui_open');
                if (typeof onClick === 'function') {
                    onClick(pointer);
                }
            });
            hitZone.on('pointerup', () => {
                if (state.pressed) {
                    state.pressed = false;
                    draw();
                }
            });
        }

        draw();

        const objects = hitZone === textObj ? [bg, textObj] : [bg, textObj, hitZone];
        const btn = {
            bg,
            text: textObj,
            hitZone,
            objects,
            bounds: { x: rx, y: ry, w: rw, h: rh },
            getState: () => Object.assign({}, state),
            setDisabled(v) {
                state.disabled = Boolean(v);
                draw();
            },
            setSelected(v) {
                state.selected = Boolean(v);
                draw();
            },
            setLabel(newLabel) {
                state.label = String(newLabel || '');
                if (textObj && typeof textObj.setText === 'function') textObj.setText(state.label);
            },
            setVisible(v) {
                objects.forEach(o => { if (o && typeof o.setVisible === 'function') o.setVisible(v); });
            },
            trigger() {
                if (state.disabled) return false;
                if (typeof onClick === 'function') onClick();
                return true;
            },
            destroy() {
                objects.forEach(o => { if (o && typeof o.destroy === 'function') o.destroy(); });
            }
        };

        if (options.group && typeof options.group.add === 'function') {
            objects.forEach(o => options.group.add(o));
        }
        return btn;
    }
}

const themeManagerInstance = new ThemeManager();

if (typeof window !== 'undefined') {
    window.TOYA_PALETTE = TOYA_PALETTE;
    window.ThemeManager = ThemeManager;
    window.themeManager = themeManagerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ThemeManager, TOYA_PALETTE, themeManager: themeManagerInstance };
}
