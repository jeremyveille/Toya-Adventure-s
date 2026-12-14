/**
 * src/ui/Minimap.js
 * Minicarte interactive pixel-art (haut-droite) :
 * - Affiche le terrain exploré (brouillard de guerre), Toya, PNJ, ennemis, portes et lieux découverts
 * - Clic gauche sur la minicarte : déplace Toya vers le point cliqué via PathfindingManager
 * - Bouton [+] intégré pour ouvrir la Carte du Monde complète
 * - Enregistrée dans UIManager pour bloquer tout clic traversant vers le monde
 * Compatible Browser (window.Minimap) & Node.js (CommonJS).
 */

class Minimap {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.x = options.x !== undefined ? options.x : 654;
        this.y = options.y !== undefined ? options.y : 10;
        this.width = options.width !== undefined ? options.width : 136;
        this.height = options.height !== undefined ? options.height : 96;
        this.depth = options.depth !== undefined ? options.depth : 12;
        this.visible = true;

        this._frameBg = null;
        this._mapGraphics = null;
        this._titleText = null;
        this._expandBtn = null;
        this._hitZone = null;
        this._renderMeta = null;
        this._lastDrawAt = 0;

        this._build();
    }

    getBounds() {
        return { x: this.x, y: this.y, w: this.width, h: this.height, visible: this.visible };
    }

    _build() {
        if (!this.scene || !this.scene.add) return;
        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;

        this._frameBg = this.scene.add.graphics().setDepth(this.depth);
        if (tm && typeof tm.drawPanel === 'function') {
            tm.drawPanel(this._frameBg, this.x, this.y, this.width, this.height, { alpha: 0.94, rivets: true });
        } else {
            this._frameBg.fillStyle(0x1e1513, 0.94);
            this._frameBg.fillRect(this.x, this.y, this.width, this.height);
        }

        this._titleText = this.scene.add.text(this.x + 8, this.y + 7, 'CARTE', {
            fontSize: '6px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d',
            stroke: '#120b10',
            strokeThickness: 2
        }).setDepth(this.depth + 2);

        this._mapGraphics = this.scene.add.graphics().setDepth(this.depth + 1);

        // Zone interactive sur la surface de carte (clic -> navigation click-to-move)
        const innerX = this.x + 6;
        const innerY = this.y + 18;
        const innerW = this.width - 12;
        const innerH = this.height - 24;
        if (typeof this.scene.add.zone === 'function') {
            this._hitZone = this.scene.add.zone(innerX + innerW / 2, innerY + innerH / 2, innerW, innerH).setDepth(this.depth + 2.5);
            if (typeof this._hitZone.setInteractive === 'function') {
                this._hitZone.setInteractive({ useHandCursor: true });
                this._hitZone.on('pointerover', (ptr) => {
                    if (typeof window !== 'undefined' && window.tooltipManager) {
                        window.tooltipManager.show(ptr ? ptr.x - 160 : this.x - 140, ptr ? ptr.y + 12 : this.y + 20, {
                            title: 'Minicarte interactive',
                            lines: ['Clic gauche : déplacer Toya', 'Bouton [+] : grande carte']
                        });
                    }
                });
                this._hitZone.on('pointerout', () => {
                    if (typeof window !== 'undefined' && window.tooltipManager) window.tooltipManager.hide();
                });
                this._hitZone.on('pointerdown', (pointer, lx, ly, event) => {
                    if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
                    if (typeof window !== 'undefined' && window.uiManager) window.uiManager.consumePointerClick(160);
                    this.handleClick(pointer.x, pointer.y);
                });
            }
        }

        // Petit bouton [+] en haut à droite du cadre minicarte pour ouvrir la Carte du Monde
        if (tm && typeof tm.createButton === 'function') {
            this._expandBtn = tm.createButton(
                this.scene,
                this.x + this.width - 22,
                this.y + 4,
                17,
                13,
                '+',
                () => {
                    if (this.scene && typeof this.scene.toggleMenu === 'function') {
                        this.scene.toggleMenu('CARTE');
                    }
                },
                {
                    depth: this.depth + 3,
                    fontSize: 7,
                    tooltip: { title: 'Carte du monde', lines: ['Ouvrir la grande carte (M)'] }
                }
            );
        }

        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.registerRegion === 'function') {
            window.uiManager.registerRegion('minimap', () => this.getBounds());
        }
    }

    handleClick(screenX, screenY) {
        if (!this._renderMeta || !this.scene || !this.scene.scene) return false;
        const ws = this.scene.scene.get('WorldScene');
        if (!ws || !ws.player || !ws.player.active || typeof ws.navigateToWorldPoint !== 'function') return false;
        const m = this._renderMeta;
        const tileX = (screenX - m.ox) / m.cellW;
        const tileY = (screenY - m.oy) / m.cellH;
        if (tileX < 0 || tileY < 0 || tileX >= m.cols || tileY >= m.rows) return false;
        const worldX = tileX * m.tileSize;
        const worldY = tileY * m.tileSize;
        const ok = ws.navigateToWorldPoint(worldX, worldY, { allowAdjacentGoal: true, showMarker: true });
        if (ok && typeof window !== 'undefined' && window.notificationManager) {
            window.notificationManager.show('Cap fixé depuis la minicarte.', 'info', 1200);
        }
        return ok;
    }

    update(time = 0) {
        if (!this.visible || !this._mapGraphics || !this.scene || !this.scene.scene) return;
        const now = typeof time === 'number' && time > 0 ? time : Date.now();
        if (now - this._lastDrawAt < 180) return;
        this._lastDrawAt = now;

        const ws = this.scene.scene.get('WorldScene');
        if (!ws || !ws.currentMapData || !Array.isArray(ws.currentMapData.layoutText)) return;

        const mapData = ws.currentMapData;
        const mapName = ws.targetMapName || 'Village';
        const layout = mapData.layoutText;
        const rows = layout.length;
        const cols = layout[0] ? layout[0].length : 1;
        const ts = mapData.tileSize || 64;
        const discovery = ws.mapDiscovery;

        const areaX = this.x + 7;
        const areaY = this.y + 19;
        const areaW = this.width - 14;
        const areaH = this.height - 25;
        const cellW = areaW / cols;
        const cellH = areaH / rows;
        this._renderMeta = { ox: areaX, oy: areaY, cellW, cellH, cols, rows, tileSize: ts };

        if (this._titleText) {
            const shortTitles = {
                Clairiere: 'Clairière',
                ClearingCabin: 'Cabane',
                AncientSanctuary: 'Sanctuaire',
                House1: 'Chalet',
                Village: 'Village'
            };
            const rawTitle = shortTitles[mapName] || mapData.displayName || mapName;
            const label = rawTitle.length > 15 ? `${rawTitle.slice(0, 14)}…` : rawTitle;
            this._titleText.setText(label);
        }

        const g = this._mapGraphics;
        g.clear();
        g.fillStyle(0x11171f, 1);
        g.fillRect(areaX, areaY, areaW, areaH);

        for (let y = 0; y < rows; y++) {
            const rowStr = layout[y] || '';
            for (let x = 0; x < cols; x++) {
                const visited = !discovery || discovery.isTileVisited(mapName, x, y);
                if (!visited) continue;
                const ch = rowStr[x];
                let col = 0x3b6e2c;
                if (ch === 'W') col = 0x26658c;
                else if (ch === 'B' || ch === 'd') col = 0xa88454;
                else if (ch === 'T' || ch === 't') col = 0x1e471e;
                else if (ch === 'C' || ch === 'R' || ch === 'r' || ch === 'w') col = 0x5c5c66;
                else if (ch === 'H') col = 0xb55336;
                else if (ch === 'f') col = 0x6e4b30;
                g.fillStyle(col, 1);
                g.fillRect(areaX + x * cellW, areaY + y * cellH, Math.ceil(cellW), Math.ceil(cellH));
            }
        }

        const safeGroupChildren = (grp) => {
            if (!grp) return [];
            if (grp.children && Array.isArray(grp.children.entries)) return grp.children.entries;
            if (typeof grp.getChildren === 'function') {
                try { return grp.getChildren() || []; } catch (e) { return []; }
            }
            return [];
        };

        // Portes (cyan)
        const doors = safeGroupChildren(ws.doorGroup);
        if (doors.length > 0) {
            g.fillStyle(0x8be3f7, 1);
            doors.forEach(d => {
                if (!d || !d.active) return;
                const dx = areaX + (d.x / ts) * cellW;
                const dy = areaY + (d.y / ts) * cellH;
                g.fillRect(Math.round(dx) - 1, Math.round(dy) - 1, 3, 3);
            });
        }

        // PNJ (doré)
        const zones = safeGroupChildren(ws.interactiveZones);
        if (zones.length > 0) {
            g.fillStyle(0xffe37d, 1);
            zones.forEach(z => {
                if (!z || !z.active || !z.npcData) return;
                const nx = areaX + (z.x / ts) * cellW;
                const ny = areaY + (z.y / ts) * cellH;
                g.fillRect(Math.round(nx) - 1, Math.round(ny) - 1, 3, 3);
            });
        }

        // Ennemis actifs (rouge)
        const enemies = safeGroupChildren(ws.enemies);
        if (enemies.length > 0) {
            g.fillStyle(0xff5252, 1);
            enemies.forEach(e => {
                if (!e || !e.active || e.isDead) return;
                const ex = areaX + (e.x / ts) * cellW;
                const ey = areaY + (e.y / ts) * cellH;
                g.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 3);
            });
        }

        // Toya (point blanc cerclé noir bien visible)
        if (ws.player) {
            const px = Math.round(areaX + (ws.player.x / ts) * cellW);
            const py = Math.round(areaY + (ws.player.y / ts) * cellH);
            g.fillStyle(0x000000, 1);
            g.fillRect(px - 2, py - 2, 5, 5);
            g.fillStyle(0xffffff, 1);
            g.fillRect(px - 1, py - 1, 3, 3);
        }
    }

    setVisible(v) {
        this.visible = Boolean(v);
        if (this._frameBg) this._frameBg.setVisible(this.visible);
        if (this._mapGraphics) this._mapGraphics.setVisible(this.visible);
        if (this._titleText) this._titleText.setVisible(this.visible);
        if (this._hitZone && typeof this._hitZone.setVisible === 'function') this._hitZone.setVisible(this.visible);
        if (this._expandBtn && typeof this._expandBtn.setVisible === 'function') this._expandBtn.setVisible(this.visible);
    }

    destroy() {
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.unregisterRegion === 'function') {
            window.uiManager.unregisterRegion('minimap');
        }
        [this._frameBg, this._mapGraphics, this._titleText, this._hitZone, this._expandBtn].forEach(o => {
            if (o && typeof o.destroy === 'function') o.destroy();
        });
    }
}

if (typeof window !== 'undefined') {
    window.Minimap = Minimap;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Minimap };
}
