/**
 * src/ui/CursorManager.js
 * Gestionnaire de curseurs pixel-art dynamiques (12 états) et surlignage discret
 * des objets interactifs dans le monde.
 * - Zéro flou / zéro anti-aliasing (SVG pixel-art shape-rendering="crispEdges")
 * - 12 états : normal, move, attack, wood, mine, gather, talk, pickup, open, invalid, skill, aoe
 * Compatible Browser (window.CursorManager) & Node.js (CommonJS).
 */

const CURSOR_TYPES = {
    NORMAL: 'normal',
    MOVE: 'move',
    ATTACK: 'attack',
    WOOD: 'wood',
    MINE: 'mine',
    GATHER: 'gather',
    TALK: 'talk',
    PICKUP: 'pickup',
    OPEN: 'open',
    INVALID: 'invalid',
    SKILL: 'skill',
    AOE: 'aoe'
};

function _svgCursor(rectsSvg, hotX = 2, hotY = 2) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 16 16" shape-rendering="crispEdges">${rectsSvg}</svg>`;
    const encoded = encodeURIComponent(svg);
    return `url("data:image/svg+xml,${encoded}") ${hotX} ${hotY}, pointer`;
}

const PIXEL_CURSORS = {
    // 1. Normal : flèche fantasy bronze/crème
    normal: _svgCursor(
        '<path d="M1 1h2v2h2v2h2v2h2v2h2v2H7v2H5v-2H3v-2H1V1z" fill="#120b10"/>' +
        '<rect x="2" y="2" width="1" height="9" fill="#ffe37d"/>' +
        '<rect x="3" y="3" width="1" height="7" fill="#f5ebd6"/>' +
        '<rect x="4" y="4" width="1" height="6" fill="#e6d6b5"/>' +
        '<rect x="5" y="5" width="1" height="6" fill="#d4a438"/>' +
        '<rect x="6" y="6" width="1" height="4" fill="#d4a438"/>' +
        '<rect x="7" y="7" width="2" height="2" fill="#b87b2c"/>' +
        '<rect x="5" y="11" width="2" height="2" fill="#b87b2c"/>',
        2, 2
    ),
    // 2. Déplacement : chevron vert forêt lumineux
    move: _svgCursor(
        '<rect x="6" y="1" width="4" height="2" fill="#120b10"/>' +
        '<rect x="4" y="3" width="8" height="2" fill="#120b10"/>' +
        '<rect x="2" y="5" width="12" height="3" fill="#120b10"/>' +
        '<rect x="5" y="8" width="6" height="6" fill="#120b10"/>' +
        '<rect x="7" y="2" width="2" height="1" fill="#8ae645"/>' +
        '<rect x="5" y="3" width="6" height="2" fill="#8ae645"/>' +
        '<rect x="3" y="5" width="10" height="2" fill="#4f9e34"/>' +
        '<rect x="6" y="7" width="4" height="6" fill="#4f9e34"/>' +
        '<rect x="7" y="7" width="2" height="5" fill="#8ae645"/>',
        12, 12
    ),
    // 3. Attaque : épée pixel-art rouge/acier
    attack: _svgCursor(
        '<rect x="11" y="1" width="4" height="4" fill="#120b10"/>' +
        '<rect x="9" y="3" width="4" height="4" fill="#120b10"/>' +
        '<rect x="7" y="5" width="4" height="4" fill="#120b10"/>' +
        '<rect x="4" y="7" width="5" height="5" fill="#120b10"/>' +
        '<rect x="1" y="11" width="5" height="4" fill="#120b10"/>' +
        '<rect x="12" y="2" width="2" height="2" fill="#fff"/>' +
        '<rect x="10" y="4" width="2" height="2" fill="#e0e7ef"/>' +
        '<rect x="8" y="6" width="2" height="2" fill="#c0cbd6"/>' +
        '<rect x="6" y="8" width="2" height="2" fill="#e53935"/>' +
        '<rect x="4" y="8" width="2" height="1" fill="#ffe37d"/>' +
        '<rect x="7" y="11" width="1" height="2" fill="#ffe37d"/>' +
        '<rect x="3" y="11" width="2" height="2" fill="#7a4826"/>' +
        '<rect x="2" y="13" width="2" height="1" fill="#ffe37d"/>',
        18, 4
    ),
    // 4. Récolte de bois : hachette de bûcheron
    wood: _svgCursor(
        '<rect x="7" y="1" width="7" height="6" fill="#120b10"/>' +
        '<rect x="5" y="5" width="4" height="4" fill="#120b10"/>' +
        '<rect x="2" y="9" width="5" height="6" fill="#120b10"/>' +
        '<rect x="8" y="2" width="5" height="4" fill="#cfd8dc"/>' +
        '<rect x="11" y="2" width="2" height="4" fill="#ffffff"/>' +
        '<rect x="7" y="6" width="2" height="2" fill="#8d5524"/>' +
        '<rect x="5" y="8" width="2" height="2" fill="#a36838"/>' +
        '<rect x="3" y="10" width="2" height="4" fill="#7a4826"/>',
        14, 6
    ),
    // 5. Minage : pioche de mineur
    mine: _svgCursor(
        '<rect x="4" y="1" width="9" height="4" fill="#120b10"/>' +
        '<rect x="11" y="4" width="4" height="5" fill="#120b10"/>' +
        '<rect x="2" y="7" width="8" height="8" fill="#120b10"/>' +
        '<rect x="5" y="2" width="7" height="2" fill="#b0bec5"/>' +
        '<rect x="12" y="4" width="2" height="4" fill="#eceff1"/>' +
        '<rect x="8" y="5" width="2" height="2" fill="#a36838"/>' +
        '<rect x="6" y="7" width="2" height="2" fill="#8d5524"/>' +
        '<rect x="4" y="9" width="2" height="2" fill="#7a4826"/>' +
        '<rect x="3" y="11" width="2" height="3" fill="#5c3419"/>',
        16, 6
    ),
    // 6. Cueillette : feuille/faucille herboriste
    gather: _svgCursor(
        '<rect x="5" y="1" width="8" height="8" fill="#120b10"/>' +
        '<rect x="2" y="8" width="6" height="6" fill="#120b10"/>' +
        '<rect x="7" y="2" width="5" height="5" fill="#4caf50"/>' +
        '<rect x="9" y="3" width="2" height="2" fill="#aeea00"/>' +
        '<rect x="6" y="5" width="3" height="3" fill="#2e7d32"/>' +
        '<rect x="4" y="9" width="3" height="2" fill="#8d5524"/>' +
        '<rect x="3" y="11" width="2" height="2" fill="#ffe37d"/>',
        12, 8
    ),
    // 7. Dialogue : bulle parchemin
    talk: _svgCursor(
        '<rect x="1" y="2" width="14" height="9" fill="#120b10"/>' +
        '<rect x="3" y="11" width="4" height="3" fill="#120b10"/>' +
        '<rect x="2" y="3" width="12" height="7" fill="#f5ebd6"/>' +
        '<rect x="4" y="10" width="2" height="3" fill="#f5ebd6"/>' +
        '<rect x="4" y="5" width="2" height="2" fill="#7a4826"/>' +
        '<rect x="7" y="5" width="2" height="2" fill="#7a4826"/>' +
        '<rect x="10" y="5" width="2" height="2" fill="#7a4826"/>',
        6, 12
    ),
    // 8. Ramassage : bourse / main dorée
    pickup: _svgCursor(
        '<rect x="5" y="2" width="6" height="3" fill="#120b10"/>' +
        '<rect x="3" y="5" width="10" height="9" fill="#120b10"/>' +
        '<rect x="6" y="3" width="4" height="2" fill="#d4a438"/>' +
        '<rect x="4" y="6" width="8" height="7" fill="#a36838"/>' +
        '<rect x="6" y="7" width="4" height="4" fill="#ffe37d"/>' +
        '<rect x="7" y="8" width="2" height="2" fill="#fff8d6"/>',
        12, 12
    ),
    // 9. Ouverture : clé bronze doré
    open: _svgCursor(
        '<rect x="2" y="3" width="7" height="7" fill="#120b10"/>' +
        '<rect x="8" y="6" width="7" height="4" fill="#120b10"/>' +
        '<rect x="11" y="9" width="3" height="3" fill="#120b10"/>' +
        '<rect x="3" y="4" width="5" height="5" fill="#d4a438"/>' +
        '<rect x="4" y="5" width="3" height="3" fill="#120b10"/>' +
        '<rect x="8" y="7" width="6" height="2" fill="#ffe37d"/>' +
        '<rect x="12" y="9" width="1" height="2" fill="#ffe37d"/>',
        12, 10
    ),
    // 10. Action impossible : croix rouge cerclée
    invalid: _svgCursor(
        '<rect x="2" y="2" width="12" height="12" fill="#120b10"/>' +
        '<rect x="3" y="3" width="10" height="10" fill="#5c141c"/>' +
        '<rect x="4" y="4" width="2" height="2" fill="#ff6b6b"/>' +
        '<rect x="6" y="6" width="4" height="4" fill="#ff6b6b"/>' +
        '<rect x="10" y="4" width="2" height="2" fill="#ff6b6b"/>' +
        '<rect x="4" y="10" width="2" height="2" fill="#ff6b6b"/>' +
        '<rect x="10" y="10" width="2" height="2" fill="#ff6b6b"/>',
        12, 12
    ),
    // 11. Sélection de compétence : étoile runique cyan/or
    skill: _svgCursor(
        '<rect x="6" y="1" width="4" height="14" fill="#120b10"/>' +
        '<rect x="1" y="6" width="14" height="4" fill="#120b10"/>' +
        '<rect x="7" y="2" width="2" height="12" fill="#8be3f7"/>' +
        '<rect x="2" y="7" width="12" height="2" fill="#8be3f7"/>' +
        '<rect x="6" y="6" width="4" height="4" fill="#ffe37d"/>',
        12, 12
    ),
    // 12. Ciblage de zone (AoE) : réticule runique circulaire
    aoe: _svgCursor(
        '<rect x="4" y="1" width="8" height="2" fill="#ffe37d"/>' +
        '<rect x="4" y="13" width="8" height="2" fill="#ffe37d"/>' +
        '<rect x="1" y="4" width="2" height="8" fill="#ffe37d"/>' +
        '<rect x="13" y="4" width="2" height="8" fill="#ffe37d"/>' +
        '<rect x="7" y="3" width="2" height="10" fill="#8be3f7"/>' +
        '<rect x="3" y="7" width="10" height="2" fill="#8be3f7"/>' +
        '<rect x="7" y="7" width="2" height="2" fill="#ff5252"/>',
        12, 12
    )
};

class CursorManager {
    constructor() {
        this.currentCursor = CURSOR_TYPES.NORMAL;
        this.cursors = PIXEL_CURSORS;
        this._canvas = null;
        this._hoverGraphics = null;
        this._hoverLabel = null;
        this._hoverTarget = null;
        this._hoverScene = null;
    }

    attachCanvas(sceneOrCanvas) {
        if (!sceneOrCanvas) return;
        if (sceneOrCanvas.game && sceneOrCanvas.game.canvas) {
            this._canvas = sceneOrCanvas.game.canvas;
        } else if (sceneOrCanvas.sys && sceneOrCanvas.sys.game && sceneOrCanvas.sys.game.canvas) {
            this._canvas = sceneOrCanvas.sys.game.canvas;
        } else if (sceneOrCanvas.style) {
            this._canvas = sceneOrCanvas;
        }
        this.setCursor(this.currentCursor, true);
    }

    setCursor(type = CURSOR_TYPES.NORMAL, force = false) {
        const resolved = this.cursors[type] ? type : CURSOR_TYPES.NORMAL;
        if (!force && this.currentCursor === resolved) return resolved;
        this.currentCursor = resolved;
        if (this._canvas && this._canvas.style) {
            this._canvas.style.cursor = this.cursors[resolved];
        }
        return resolved;
    }

    getCursor() {
        return this.currentCursor;
    }

    /**
     * Surlignage discret pixel-art autour de la cible survolée dans le monde.
     */
    setHoverTarget(scene, targetInfo = null) {
        if (!scene || !scene.add) {
            this._hoverTarget = targetInfo;
            return;
        }
        if (this._hoverScene !== scene) {
            this.clearHover();
            this._hoverScene = scene;
        }
        this._hoverTarget = targetInfo;

        if (!targetInfo || typeof targetInfo.x !== 'number' || typeof targetInfo.y !== 'number') {
            if (this._hoverGraphics) this._hoverGraphics.setVisible(false);
            if (this._hoverLabel) this._hoverLabel.setVisible(false);
            return;
        }

        if (!this._hoverGraphics || !this._hoverGraphics.scene) {
            this._hoverGraphics = scene.add.graphics();
            if (typeof this._hoverGraphics.setDepth === 'function') this._hoverGraphics.setDepth(8950);
        }
        if (!this._hoverLabel || !this._hoverLabel.scene) {
            this._hoverLabel = scene.add.text(0, 0, '', {
                fontSize: '8px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffe37d',
                backgroundColor: '#161018dd',
                padding: { x: 5, y: 3 },
                stroke: '#000',
                strokeThickness: 2
            });
            if (typeof this._hoverLabel.setOrigin === 'function') this._hoverLabel.setOrigin(0.5, 1);
            if (typeof this._hoverLabel.setDepth === 'function') this._hoverLabel.setDepth(8960);
        }

        const colorMap = {
            enemy: 0xff5252,
            boss: 0xff5252,
            npc: 0xffe37d,
            resource: 0x8ae645,
            tree: 0x8ae645,
            chest: 0xffd54f,
            door: 0x8be3f7,
            pickup: 0xffe37d,
            workbench: 0xffb74d,
            altar: 0x8be3f7,
            gate: 0xd4a438,
            invalid: 0xff5252
        };
        const col = targetInfo.canInteract === false
            ? 0xff5252
            : (colorMap[targetInfo.kind] || 0xffe37d);

        const rx = Math.round(targetInfo.x);
        const ry = Math.round(targetInfo.y);
        const rad = Math.max(18, Math.min(44, targetInfo.highlightRadius || 24));

        this._hoverGraphics.clear();
        this._hoverGraphics.setVisible(true);
        // Anneau discret au sol + 4 coins pixel-art
        this._hoverGraphics.lineStyle(2, col, 0.85);
        this._hoverGraphics.strokeEllipse(rx, ry + 4, rad * 2, Math.round(rad * 1.05));
        const b = Math.round(rad * 0.85);
        const c = 6;
        // Coins supérieurs & inférieurs discrets
        this._hoverGraphics.fillStyle(col, 0.9);
        this._hoverGraphics.fillRect(rx - b, ry - b, c, 2);
        this._hoverGraphics.fillRect(rx - b, ry - b, 2, c);
        this._hoverGraphics.fillRect(rx + b - c, ry - b, c, 2);
        this._hoverGraphics.fillRect(rx + b - 2, ry - b, 2, c);

        if (targetInfo.label) {
            const prefix = targetInfo.canInteract === false ? '[X] ' : '';
            this._hoverLabel.setText(`${prefix}${targetInfo.label}`);
            this._hoverLabel.setColor(targetInfo.canInteract === false ? '#ff8a80' : '#ffe37d');
            this._hoverLabel.setPosition(rx, ry - b - 6);
            this._hoverLabel.setVisible(true);
        } else {
            this._hoverLabel.setVisible(false);
        }
    }

    clearHover() {
        this._hoverTarget = null;
        if (this._hoverGraphics && typeof this._hoverGraphics.destroy === 'function') {
            this._hoverGraphics.destroy();
        }
        if (this._hoverLabel && typeof this._hoverLabel.destroy === 'function') {
            this._hoverLabel.destroy();
        }
        this._hoverGraphics = null;
        this._hoverLabel = null;
    }
}

const cursorManagerInstance = new CursorManager();

if (typeof window !== 'undefined') {
    window.CURSOR_TYPES = CURSOR_TYPES;
    window.PIXEL_CURSORS = PIXEL_CURSORS;
    window.CursorManager = CursorManager;
    window.cursorManager = cursorManagerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CursorManager, CURSOR_TYPES, PIXEL_CURSORS, cursorManager: cursorManagerInstance };
}
