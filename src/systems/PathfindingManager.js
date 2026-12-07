/**
 * src/systems/PathfindingManager.js
 * Pathfinding A* sur grille sous-tuile (32 px, 2x2 par tuile 64 px) synchronisée
 * avec les vraies collisions 2.5D (murs, eau, falaises, troncs, portails, ressources).
 * - Évitement automatique des obstacles sans coupe diagonale de coins
 * - Lissage par ligne de vue (string-pulling) pour un déplacement naturel
 * - Rejet explicite des zones interdites (eau, falaises, hors carte)
 * - Recherche du point libre adjacent pour interagir avec une cible solide (arbre, minerai, PNJ, coffre, établi)
 * - Recalcul bridé (throttling) pour le déplacement continu et les cibles mobiles
 * Compatible Browser (window.PathfindingManager) & Node.js (CommonJS).
 */

class _MinHeap {
    constructor() {
        this.data = [];
    }
    get length() {
        return this.data.length;
    }
    push(node) {
        this.data.push(node);
        let idx = this.data.length - 1;
        while (idx > 0) {
            const parent = (idx - 1) >> 1;
            if (this.data[parent].f <= this.data[idx].f) break;
            const tmp = this.data[parent];
            this.data[parent] = this.data[idx];
            this.data[idx] = tmp;
            idx = parent;
        }
    }
    pop() {
        if (this.data.length === 0) return null;
        const top = this.data[0];
        const last = this.data.pop();
        if (this.data.length > 0) {
            this.data[0] = last;
            let idx = 0;
            const n = this.data.length;
            while (true) {
                let smallest = idx;
                const l = idx * 2 + 1;
                const r = l + 1;
                if (l < n && this.data[l].f < this.data[smallest].f) smallest = l;
                if (r < n && this.data[r].f < this.data[smallest].f) smallest = r;
                if (smallest === idx) break;
                const tmp = this.data[idx];
                this.data[idx] = this.data[smallest];
                this.data[smallest] = tmp;
                idx = smallest;
            }
        }
        return top;
    }
}

class PathfindingManager {
    constructor(scene = null, options = {}) {
        this.scene = scene;
        this.cellSize = options.cellSize || 32;
        this.agentPad = options.agentPad !== undefined ? options.agentPad : 8;
        this.cols = 0;
        this.rows = 0;
        this.worldWidth = 0;
        this.worldHeight = 0;
        this.grid = new Uint8Array(0); // 0 = libre, 1 = bloqué
        this._lastRecalcAt = 0;
        if (scene) {
            this.rebuildFromScene(scene);
        }
    }

    /**
     * Reconstruit la grille de navigabilité à partir de la carte et des colliders statiques de WorldScene.
     */
    rebuildFromScene(scene = this.scene) {
        if (!scene || !scene.currentMapData || !Array.isArray(scene.currentMapData.layoutText)) {
            return false;
        }
        this.scene = scene;
        const layout = scene.currentMapData.layoutText;
        const ts = scene.currentMapData.tileSize || 64;
        const mapRows = layout.length;
        const mapCols = layout[0] ? layout[0].length : 0;
        this.worldWidth = mapCols * ts;
        this.worldHeight = mapRows * ts;
        this.cols = Math.max(1, Math.ceil(this.worldWidth / this.cellSize));
        this.rows = Math.max(1, Math.ceil(this.worldHeight / this.cellSize));
        this.grid = new Uint8Array(this.cols * this.rows);

        // 1. Tuiles intrinsèquement infranchissables dans layoutText (Eau, Falaises, Murs intérieurs)
        // Padding à 0 pour éviter tout débordement dans les couloirs étroits de 1 tuile (ex: barrière 18,12)
        for (let ty = 0; ty < mapRows; ty++) {
            const rowStr = layout[ty] || '';
            for (let tx = 0; tx < mapCols; tx++) {
                const ch = rowStr[tx];
                if (ch === 'W' || ch === 'w' || ch === 'C') {
                    this._markRectBlocked(tx * ts, ty * ts, ts, ts, 0);
                }
            }
        }

        // 2. Tous les murs & obstacles réels présents dans scene.walls
        const walls = (scene.walls && typeof scene.walls.getChildren === 'function')
            ? scene.walls.getChildren()
            : [];
        for (let i = 0; i < walls.length; i++) {
            const w = walls[i];
            if (!w || w.active === false) continue;
            if (w.isDestroyed === true || w.isDepleted === true) continue;
            if (w.body && w.body.enable === false) continue;

            let minX, minY, bw, bh;
            if (w.body && typeof w.body.width === 'number' && typeof w.body.height === 'number') {
                bw = w.body.width;
                bh = w.body.height;
                if (typeof w.body.x === 'number' && typeof w.body.y === 'number' && (w.body.x !== 0 || w.body.y !== 0)) {
                    minX = w.body.x;
                    minY = w.body.y;
                } else {
                    const ox = typeof w.originX === 'number' ? w.originX : 0.5;
                    const oy = typeof w.originY === 'number' ? w.originY : 0.5;
                    const dispW = typeof w.displayWidth === 'number' ? w.displayWidth : bw;
                    const dispH = typeof w.displayHeight === 'number' ? w.displayHeight : bh;
                    const offX = (w.body.offset && w.body.offset.x) || 0;
                    const offY = (w.body.offset && w.body.offset.y) || 0;
                    minX = (w.x || 0) - dispW * ox + offX;
                    minY = (w.y || 0) - dispH * oy + offY;
                }
            } else {
                bw = w.width || 32;
                bh = w.height || 20;
                minX = (w.x || 0) - bw / 2;
                minY = (w.y || 0) - bh / 2;
            }
            if (bw > 0 && bh > 0) {
                this._markRectBlocked(minX, minY, bw, bh, this.agentPad);
            }
        }

        // 3. Portes actives : toujours garantir leur seuil et leur approche sud praticables pour qu'un clic porte puisse y entrer
        const isSolidTerrainCell = (cx, cy) => {
            if (!this.inBounds(cx, cy)) return true;
            const wx = cx * this.cellSize + this.cellSize * 0.5;
            const wy = cy * this.cellSize + this.cellSize * 0.5;
            const tx = Math.floor(wx / ts);
            const ty = Math.floor(wy / ts);
            const rowStr = layout[ty] || '';
            const ch = rowStr[tx];
            return ch === 'W' || ch === 'w' || ch === 'C';
        };
        const clearWalkableCell = (cx, cy) => {
            if (this.inBounds(cx, cy) && !isSolidTerrainCell(cx, cy)) {
                this.grid[cy * this.cols + cx] = 0;
            }
        };

        const doors = (scene.doorGroup && typeof scene.doorGroup.getChildren === 'function')
            ? scene.doorGroup.getChildren()
            : [];
        for (let i = 0; i < doors.length; i++) {
            const d = doors[i];
            if (!d || d.active === false) continue;
            const c = this.worldToCell(d.x, d.y);
            if (this.inBounds(c.cx, c.cy)) {
                this.grid[c.cy * this.cols + c.cx] = 0;
            }
            // Approches sud et nord de toute porte (ex: ClearingCabin entrée (352, 361.6) et sortie (288, 416))
            clearWalkableCell(c.cx, c.cy + 1);
            clearWalkableCell(c.cx, c.cy - 1);
            const isIndoorFloorCell = (cx, cy) => {
                if (!this.inBounds(cx, cy)) return false;
                const tx = Math.floor((cx * this.cellSize + this.cellSize * 0.5) / ts);
                const ty = Math.floor((cy * this.cellSize + this.cellSize * 0.5) / ts);
                return ((layout[ty] || '')[tx]) === 'f';
            };
            if (isIndoorFloorCell(c.cx, c.cy - 2)) {
                clearWalkableCell(c.cx, c.cy - 2);
            }
            if (Math.abs(d.x % this.cellSize) < 1e-3) {
                clearWalkableCell(c.cx - 1, c.cy);
                clearWalkableCell(c.cx - 1, c.cy + 1);
                clearWalkableCell(c.cx - 1, c.cy - 1);
                if (isIndoorFloorCell(c.cx - 1, c.cy - 2)) {
                    clearWalkableCell(c.cx - 1, c.cy - 2);
                }
            }
        }

        // 3b. Barrière de passage ouverte : déverrouiller explicitement les cellules du couloir (ex: 36..37, 24..25)
        if (scene.gate && scene.gate.isOpen && typeof scene.gate.x === 'number' && typeof scene.gate.y === 'number') {
            const minCx = Math.max(0, Math.floor((scene.gate.x - ts * 0.75) / this.cellSize));
            const maxCx = Math.min(this.cols - 1, Math.floor((scene.gate.x + ts * 0.75 - 1) / this.cellSize));
            const minCy = Math.max(0, Math.floor((scene.gate.y - ts * 0.5) / this.cellSize));
            const maxCy = Math.min(this.rows - 1, Math.floor((scene.gate.y + ts * 0.5 - 1) / this.cellSize));
            for (let cy = minCy; cy <= maxCy; cy++) {
                for (let cx = minCx; cx <= maxCx; cx++) {
                    clearWalkableCell(cx, cy);
                }
            }
        }

        return true;
    }

    _markRectBlocked(x, y, w, h, pad = 0) {
        const minCx = Math.max(0, Math.floor((x - pad) / this.cellSize));
        const maxCx = Math.min(this.cols - 1, Math.floor((x + w + pad - 1) / this.cellSize));
        const minCy = Math.max(0, Math.floor((y - pad) / this.cellSize));
        const maxCy = Math.min(this.rows - 1, Math.floor((y + h + pad - 1) / this.cellSize));
        for (let cy = minCy; cy <= maxCy; cy++) {
            const rowOff = cy * this.cols;
            for (let cx = minCx; cx <= maxCx; cx++) {
                this.grid[rowOff + cx] = 1;
            }
        }
    }

    inBounds(cx, cy) {
        return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows;
    }

    isCellWalkable(cx, cy) {
        if (!this.inBounds(cx, cy)) return false;
        return this.grid[cy * this.cols + cx] === 0;
    }

    worldToCell(wx, wy) {
        return {
            cx: Math.floor(wx / this.cellSize),
            cy: Math.floor(wy / this.cellSize)
        };
    }

    cellToWorld(cx, cy) {
        return {
            x: cx * this.cellSize + this.cellSize * 0.5,
            y: cy * this.cellSize + this.cellSize * 0.5
        };
    }

    isWalkableWorld(wx, wy) {
        if (typeof wx !== 'number' || typeof wy !== 'number' || !Number.isFinite(wx) || !Number.isFinite(wy)) {
            return false;
        }
        if (wx < 8 || wy < 8 || wx > this.worldWidth - 8 || wy > this.worldHeight - 8) {
            return false;
        }
        const c = this.worldToCell(wx, wy);
        return this.isCellWalkable(c.cx, c.cy);
    }

    shouldRecalculate(nowMs, minIntervalMs = 120) {
        const now = typeof nowMs === 'number' ? nowMs : Date.now();
        if (now - this._lastRecalcAt >= minIntervalMs) {
            this._lastRecalcAt = now;
            return true;
        }
        return false;
    }

    /**
     * Trouve la cellule praticable la plus proche d'une cible (utile pour interagir avec un arbre/coffre/PNJ).
     */
    findNearestWalkableCell(cx, cy, maxRadius = 4, refX = null, refY = null) {
        if (this.isCellWalkable(cx, cy)) return { cx, cy };
        let best = null;
        let bestScore = Infinity;
        for (let r = 1; r <= maxRadius; r++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
                    const nx = cx + dx;
                    const ny = cy + dy;
                    if (!this.isCellWalkable(nx, ny)) continue;
                    let score = Math.hypot(dx, dy);
                    if (refX !== null && refY !== null) {
                        const wpos = this.cellToWorld(nx, ny);
                        score += Math.hypot(wpos.x - refX, wpos.y - refY) * 0.002;
                    }
                    if (score < bestScore) {
                        bestScore = score;
                        best = { cx: nx, cy: ny };
                    }
                }
            }
            if (best) return best;
        }
        return null;
    }

    /**
     * Vérifie si le segment entre deux points monde est dégagé sur la grille.
     */
    hasLineOfSight(x0, y0, x1, y1) {
        const dist = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(1, Math.ceil(dist / (this.cellSize * 0.4)));
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const px = x0 + (x1 - x0) * t;
            const py = y0 + (y1 - y0) * t;
            if (!this.isWalkableWorld(px, py)) return false;
        }
        return true;
    }

    /**
     * Calcule un chemin A* lissé de (startX, startY) vers (goalX, goalY).
     * @returns {{ found: boolean, path: Array<{x:number, y:number}>, reason: string }}
     */
    findPath(startX, startY, goalX, goalY, options = {}) {
        if (this.cols === 0 || this.rows === 0) {
            return { found: false, path: [], reason: 'no_grid' };
        }
        if (goalX < 4 || goalY < 4 || goalX > this.worldWidth - 4 || goalY > this.worldHeight - 4) {
            return { found: false, path: [], reason: 'out_of_bounds' };
        }

        const allowAdjacentGoal = Boolean(options.allowAdjacentGoal);
        const maxNodes = options.maxNodes || 2600;

        let startCell = this.worldToCell(startX, startY);
        if (!this.isCellWalkable(startCell.cx, startCell.cy)) {
            startCell = this.findNearestWalkableCell(startCell.cx, startCell.cy, 3, startX, startY);
            if (!startCell) {
                return { found: false, path: [], reason: 'start_blocked' };
            }
        }

        let goalCell = this.worldToCell(goalX, goalY);
        let exactGoalWalkable = this.isCellWalkable(goalCell.cx, goalCell.cy);
        if (!exactGoalWalkable) {
            if (!allowAdjacentGoal) {
                return { found: false, path: [], reason: 'blocked' };
            }
            goalCell = this.findNearestWalkableCell(goalCell.cx, goalCell.cy, options.adjacentRadius || 4, startX, startY);
            if (!goalCell) {
                return { found: false, path: [], reason: 'unreachable' };
            }
        }

        // Déjà sur la cellule cible
        if (startCell.cx === goalCell.cx && startCell.cy === goalCell.cy) {
            const endPt = exactGoalWalkable
                ? { x: Math.round(goalX), y: Math.round(goalY) }
                : this.cellToWorld(goalCell.cx, goalCell.cy);
            return { found: true, path: [endPt], reason: 'ok' };
        }

        // Raccourci ligne de vue directe si le chemin est parfaitement dégagé
        const finalTarget = exactGoalWalkable
            ? { x: Math.round(goalX), y: Math.round(goalY) }
            : this.cellToWorld(goalCell.cx, goalCell.cy);
        if (this.hasLineOfSight(startX, startY, finalTarget.x, finalTarget.y)) {
            return { found: true, path: [finalTarget], reason: 'ok' };
        }

        const total = this.cols * this.rows;
        const gScore = new Float32Array(total);
        gScore.fill(Infinity);
        const cameFrom = new Int32Array(total);
        cameFrom.fill(-1);
        const closed = new Uint8Array(total);

        const startIdx = startCell.cy * this.cols + startCell.cx;
        const goalIdx = goalCell.cy * this.cols + goalCell.cx;
        const heuristic = (ax, ay, bx, by) => {
            const dx = Math.abs(ax - bx);
            const dy = Math.abs(ay - by);
            return (dx + dy) + (1.41421356 - 2) * Math.min(dx, dy);
        };

        gScore[startIdx] = 0;
        const open = new _MinHeap();
        open.push({ idx: startIdx, cx: startCell.cx, cy: startCell.cy, f: heuristic(startCell.cx, startCell.cy, goalCell.cx, goalCell.cy) });

        const dirs = [
            [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
            [1, 1, 1.4142], [-1, 1, 1.4142], [1, -1, 1.4142], [-1, -1, 1.4142]
        ];

        let expanded = 0;
        let found = false;

        while (open.length > 0 && expanded < maxNodes) {
            const cur = open.pop();
            if (closed[cur.idx]) continue;
            closed[cur.idx] = 1;
            expanded++;

            if (cur.idx === goalIdx) {
                found = true;
                break;
            }

            for (let i = 0; i < dirs.length; i++) {
                const [dx, dy, cost] = dirs[i];
                const nx = cur.cx + dx;
                const ny = cur.cy + dy;
                if (!this.isCellWalkable(nx, ny)) continue;
                // Empêcher le passage en diagonale à travers un coin bloqué
                if (dx !== 0 && dy !== 0) {
                    if (!this.isCellWalkable(cur.cx + dx, cur.cy) || !this.isCellWalkable(cur.cx, cur.cy + dy)) {
                        continue;
                    }
                }
                const nIdx = ny * this.cols + nx;
                if (closed[nIdx]) continue;
                const tentativeG = gScore[cur.idx] + cost;
                if (tentativeG < gScore[nIdx]) {
                    cameFrom[nIdx] = cur.idx;
                    gScore[nIdx] = tentativeG;
                    const f = tentativeG + heuristic(nx, ny, goalCell.cx, goalCell.cy);
                    open.push({ idx: nIdx, cx: nx, cy: ny, f });
                }
            }
        }

        if (!found) {
            return { found: false, path: [], reason: 'unreachable' };
        }

        // Reconstruction du chemin
        const rawPoints = [];
        let trace = goalIdx;
        while (trace !== -1 && trace !== startIdx) {
            const cy = Math.floor(trace / this.cols);
            const cx = trace - cy * this.cols;
            rawPoints.push(this.cellToWorld(cx, cy));
            trace = cameFrom[trace];
        }
        rawPoints.reverse();
        if (rawPoints.length > 0 && exactGoalWalkable) {
            rawPoints[rawPoints.length - 1] = finalTarget;
        }

        // Lissage par ligne de vue (string-pulling)
        const smoothed = this._smoothPath(startX, startY, rawPoints);
        return { found: true, path: smoothed, reason: 'ok' };
    }

    _smoothPath(startX, startY, rawPoints) {
        if (!Array.isArray(rawPoints) || rawPoints.length <= 1) return rawPoints || [];
        const out = [];
        let anchorX = startX;
        let anchorY = startY;
        let i = 0;
        while (i < rawPoints.length) {
            let farthest = i;
            for (let j = rawPoints.length - 1; j > i; j--) {
                if (this.hasLineOfSight(anchorX, anchorY, rawPoints[j].x, rawPoints[j].y)) {
                    farthest = j;
                    break;
                }
            }
            out.push(rawPoints[farthest]);
            anchorX = rawPoints[farthest].x;
            anchorY = rawPoints[farthest].y;
            i = farthest + 1;
        }
        return out;
    }
}

if (typeof window !== 'undefined') {
    window.PathfindingManager = PathfindingManager;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PathfindingManager };
}
