/**
 * src/platformer/PlatformerNavManager.js
 * Navigation 100 % souris dédiée à la vue latérale 2D (PlatformerScene) :
 * - Solveur balistique tenant compte de la gravité, vitesse, hauteur de saut et obstacles réels
 * - Prévisualisation visuelle pixel-art de la trajectoire + réticule d'atterrissage
 * - Intercept dynamique des plateformes mobiles au moment du décollage
 * - Routage multi-segments via échelles et paliers intermédiaires pour cibles élevées
 * - Suivi continu au clic maintenu, annulation immédiate sur action manuelle
 * Script classique compatible Navigateur (window.PlatformerNavManager) et Node CommonJS.
 */

class PlatformerNavManager {
    constructor(scene = null) {
        this.scene = scene;
        this.activePlan = null;
        this._isHoldingMove = false;
        this._autoMoveDir = 0;
        this._autoClimbDir = 0;
        this._previewGraphics = null;
        this._destMarkerGraphics = null;
        this._destMarkerState = null;
        this._lastHoverPoint = null;
        this._lastArcResult = null;
        this._staticSurfaces = null;
        this._lastTileMapRef = null;
    }

    _getGameState() {
        return (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
    }

    isJumpAssistEnabled() {
        if (this.scene && typeof this.scene.jumpAssistEnabled === 'boolean') {
            return this.scene.jumpAssistEnabled;
        }
        const gs = this._getGameState();
        return Boolean(gs && gs.accessibility && gs.accessibility.jumpAssistEnabled);
    }

    _ensureGraphics() {
        if (!this.scene || !this.scene.add || typeof this.scene.add.graphics !== 'function') return;
        if (!this._previewGraphics || !this._previewGraphics.scene) {
            this._previewGraphics = this.scene.add.graphics().setDepth(8920);
        }
        if (!this._destMarkerGraphics || !this._destMarkerGraphics.scene) {
            this._destMarkerGraphics = this.scene.add.graphics().setDepth(8925);
        }
    }

    clearPreview() {
        if (this._previewGraphics && typeof this._previewGraphics.clear === 'function') {
            this._previewGraphics.clear();
        }
        this._lastArcResult = null;
    }

    _getMapData() {
        if (!this.scene) return null;
        return this.scene.mapData || this.scene.currentMapData || null;
    }

    isSolidAt(wx, wy) {
        const mapData = this._getMapData();
        if (!mapData || !Array.isArray(mapData.layoutText)) return false;
        const ts = mapData.tileSize || 64;
        const rows = mapData.layoutText.length;
        const cols = mapData.layoutText[0] ? mapData.layoutText[0].length : 0;
        const worldW = mapData.width || cols * ts;
        const worldH = mapData.height || rows * ts;
        if (wx < 0 || wy < 0 || wx >= worldW || wy >= worldH) return true;

        const tx = Math.floor(wx / ts);
        const ty = Math.floor(wy / ts);
        const rowStr = mapData.layoutText[ty] || '';
        const ch = rowStr[tx];
        if (ch === '#' || ch === '=' || ch === '_') {
            return true;
        }

        const doors = (this.scene && Array.isArray(this.scene.doors)) ? this.scene.doors : [];
        for (let i = 0; i < doors.length; i++) {
            const d = doors[i];
            if (!d || d.isOpen) continue;
            const b = typeof d.getBounds === 'function' ? d.getBounds() : null;
            if (b && wx >= b.left && wx <= b.right && wy >= b.top && wy <= b.bottom) {
                return true;
            }
        }
        return false;
    }

    _isSolidTileChar(ch) {
        return ch === '#' || ch === '=' || ch === '_';
    }

    _buildStaticSurfaces() {
        const mapData = this._getMapData();
        if (!mapData || !Array.isArray(mapData.layoutText)) return [];
        if (this._staticSurfaces && this._lastTileMapRef === mapData) {
            return this._staticSurfaces;
        }
        const layout = mapData.layoutText;
        const ts = mapData.tileSize || 64;
        const rows = layout.length;
        const cols = layout[0] ? layout[0].length : 0;
        const surfaces = [];
        const pitKillY = mapData.pitKillY || 760;

        // 1. Solid terrain top surfaces (merged horizontal spans)
        for (let r = 0; r < rows; r++) {
            const rowStr = layout[r] || '';
            const prevRow = r > 0 ? (layout[r - 1] || '') : '';
            const rowTopY = r * ts;
            let spanStart = -1;
            for (let c = 0; c <= cols; c++) {
                const ch = c < cols ? rowStr[c] : '.';
                const above = c < cols ? prevRow[c] : '#';
                const isStandableSolid = (rowTopY < pitKillY) && this._isSolidTileChar(ch) && !this._isSolidTileChar(above) && above !== '~';
                if (isStandableSolid && spanStart === -1) {
                    spanStart = c;
                } else if (!isStandableSolid && spanStart !== -1) {
                    surfaces.push({
                        id: `solid_${r}_${spanStart}`,
                        kind: 'ground',
                        left: spanStart * ts,
                        right: c * ts,
                        topY: r * ts,
                        oneWay: false
                    });
                    spanStart = -1;
                }
            }

            // 2. Layout '-' one-way platforms (merged horizontal spans)
            let owStart = -1;
            for (let c = 0; c <= cols; c++) {
                const ch = c < cols ? rowStr[c] : '.';
                if (ch === '-' && owStart === -1) {
                    owStart = c;
                } else if (ch !== '-' && owStart !== -1) {
                    surfaces.push({
                        id: `ow_tile_${r}_${owStart}`,
                        kind: 'oneway',
                        left: owStart * ts,
                        right: c * ts,
                        topY: r * ts,
                        oneWay: true
                    });
                    owStart = -1;
                }
            }
        }

        // 3. Explicit oneWayPlatforms from mapData
        if (Array.isArray(mapData.oneWayPlatforms)) {
            mapData.oneWayPlatforms.forEach((p, idx) => {
                const pw = p.width || 128;
                const ph = p.height || 20;
                surfaces.push({
                    id: p.id || `ow_${idx}`,
                    kind: 'oneway',
                    left: p.x - pw * 0.5,
                    right: p.x + pw * 0.5,
                    topY: p.y - ph * 0.5,
                    oneWay: true
                });
            });
        }

        // 4. Ladder top caps
        const ladders = (this.scene && Array.isArray(this.scene.ladders))
            ? this.scene.ladders
            : (Array.isArray(mapData.ladders) ? mapData.ladders : []);
        ladders.forEach((l, idx) => {
            if (l.hasTopCap === false) return;
            const lw = l.width || 44;
            surfaces.push({
                id: l.id ? `${l.id}_cap` : `ladder_cap_${idx}`,
                kind: 'ladder_cap',
                left: l.x - lw * 0.5 - 6,
                right: l.x + lw * 0.5 + 6,
                topY: l.topY,
                oneWay: true,
                ladderRef: l
            });
        });

        this._staticSurfaces = surfaces;
        this._lastTileMapRef = mapData;
        return surfaces;
    }

    _surfaceFromPlatform(plat) {
        if (!plat) return null;
        if (typeof plat.getBounds === 'function') {
            const b = plat.getBounds();
            return {
                id: plat.id || 'moving_plat',
                kind: 'moving',
                left: b.left,
                right: b.right,
                topY: b.top,
                oneWay: plat.oneWay !== false,
                ref: plat
            };
        }
        if (typeof plat.left === 'number' && Number.isFinite(plat.left) &&
            typeof plat.right === 'number' && Number.isFinite(plat.right) &&
            typeof plat.topY === 'number' && Number.isFinite(plat.topY)) {
            return {
                id: plat.id || 'surface',
                kind: plat.kind || (plat.oneWay === false ? 'ground' : 'oneway'),
                left: plat.left,
                right: plat.right,
                topY: plat.topY,
                oneWay: plat.oneWay !== false,
                ref: plat.ref || null,
                ladderRef: plat.ladderRef || null
            };
        }
        const pw = plat.width || 128;
        const ph = plat.height || 24;
        return {
            id: plat.id || 'plat',
            kind: 'oneway',
            left: plat.x - pw * 0.5,
            right: plat.x + pw * 0.5,
            topY: plat.y - ph * 0.5,
            oneWay: plat.oneWay !== false,
            ref: plat
        };
    }

    getStandableSurfaces() {
        const list = this._buildStaticSurfaces().slice();
        const moving = (this.scene && Array.isArray(this.scene.movingPlatforms)) ? this.scene.movingPlatforms : [];
        for (let i = 0; i < moving.length; i++) {
            const s = this._surfaceFromPlatform(moving[i]);
            if (s) list.push(s);
        }
        return list;
    }

    findSupportingSurface(wx, footY, tolerance = 16) {
        const surfaces = this.getStandableSurfaces();
        let best = null;
        let bestDy = Infinity;
        for (let i = 0; i < surfaces.length; i++) {
            const s = surfaces[i];
            if (wx < s.left - 10 || wx > s.right + 10) continue;
            const dy = Math.abs(s.topY - footY);
            if (dy <= tolerance && dy < bestDy) {
                bestDy = dy;
                best = s;
            }
        }
        return best;
    }

    findSurfaceAtTarget(targetX, targetY, maxDistY = 72) {
        const surfaces = this.getStandableSurfaces();
        let best = null;
        let bestScore = Infinity;
        for (let i = 0; i < surfaces.length; i++) {
            const s = surfaces[i];
            const horizDist = targetX < s.left ? (s.left - targetX) : (targetX > s.right ? (targetX - s.right) : 0);
            if (horizDist > 26) continue;
            const dy = s.topY - targetY; // positive if surface is below click
            if (dy < -42 || dy > maxDistY) continue;
            const score = Math.abs(dy) + horizDist * 2.5 + (s.kind === 'ladder_cap' ? 8 : 0);
            if (score < bestScore) {
                bestScore = score;
                best = s;
            }
        }
        return best;
    }

    _hasHorizontalWalkClearance(x0, x1, footY) {
        if (Math.abs(x1 - x0) <= 4) return true;
        const step = 16;
        const dir = x1 > x0 ? 1 : -1;
        const dist = Math.abs(x1 - x0);
        for (let d = step; d <= dist; d += step) {
            const wx = x0 + dir * d;
            if (this.isSolidAt(wx, footY - 12) || this.isSolidAt(wx, footY - 40)) {
                return false;
            }
        }
        return true;
    }

    /**
     * Solveur balistique tenant compte de la gravité de la scène, vitesse horizontale,
     * impulsion de saut, obstacles/plafonds et assistance aux sauts.
     */
    computeJumpArc(startX, startY, targetX, targetY, opts = {}) {
        const gravityY = (typeof opts.gravityY === 'number' && opts.gravityY > 0)
            ? opts.gravityY
            : ((this.scene && this.scene.physics && this.scene.physics.world && this.scene.physics.world.gravity && this.scene.physics.world.gravity.y > 0)
                ? this.scene.physics.world.gravity.y
                : ((this.scene && this.scene.gravityY) || 980));
        const jumpVelocity = (typeof opts.jumpVelocity === 'number' && opts.jumpVelocity < 0)
            ? opts.jumpVelocity
            : ((this.scene && typeof this.scene.jumpVelocity === 'number') ? this.scene.jumpVelocity : -490);
        const baseMoveSpeed = (typeof opts.moveSpeed === 'number' && opts.moveSpeed > 0)
            ? opts.moveSpeed
            : ((this.scene && typeof this.scene.moveSpeed === 'number') ? this.scene.moveSpeed : 230);
        const jumpAssist = opts.jumpAssist !== undefined ? Boolean(opts.jumpAssist) : this.isJumpAssistEnabled();

        const assistScale = jumpAssist ? 1.18 : 1.0;
        const maxVx = baseMoveSpeed * assistScale;
        const tolY = jumpAssist ? Math.round(16 * 1.18) : 14;
        const ledgePad = jumpAssist ? 14 : 6;

        let targetSurf = opts.targetPlatform
            ? this._surfaceFromPlatform(opts.targetPlatform)
            : this.findSurfaceAtTarget(targetX, targetY);

        if (!targetSurf && opts.allowSyntheticTarget) {
            targetSurf = {
                id: 'synthetic',
                kind: 'ground',
                left: targetX - 24,
                right: targetX + 24,
                topY: targetY,
                oneWay: false
            };
        }

        if (!targetSurf && this.isSolidAt(targetX, targetY)) {
            return {
                reachable: false,
                reason: 'solid_target',
                takeoffX: startX,
                vx: 0,
                vy: jumpVelocity,
                points: [],
                targetPlatform: null,
                flightTime: 0,
                landingX: targetX,
                landingY: targetY
            };
        }

        const landSurface = targetSurf || {
            id: 'point',
            kind: 'ground',
            left: targetX - 22,
            right: targetX + 22,
            topY: targetY,
            oneWay: false
        };
        const landingY = landSurface.topY;
        const desiredLandX = Math.max(landSurface.left + 8, Math.min(landSurface.right - 8, targetX));
        const mapData = this._getMapData();
        const pitKillY = (mapData && typeof mapData.pitKillY === 'number') ? mapData.pitKillY : 760;
        if (landingY >= pitKillY) {
            return {
                reachable: false,
                reason: 'hazard_pit',
                takeoffX: startX,
                vx: 0,
                vy: jumpVelocity,
                points: [],
                targetPlatform: null,
                flightTime: 0,
                landingX: desiredLandX,
                landingY
            };
        }

        const maxJumpHeight = (jumpVelocity * jumpVelocity) / (2 * gravityY);
        const heightGain = startY - landingY;
        if (heightGain > maxJumpHeight + (jumpAssist ? 14 : 4)) {
            return {
                reachable: false,
                reason: 'above_max_jump_height',
                takeoffX: startX,
                vx: 0,
                vy: jumpVelocity,
                points: [],
                targetPlatform: landSurface.ref || landSurface,
                flightTime: 0,
                landingX: desiredLandX,
                landingY
            };
        }

        // Candidate takeoff positions along current supporting surface
        const support = this.findSupportingSurface(startX, startY, 18);
        const takeoffCandidates = [startX];
        if (!opts.takeoffOnlyAtCurrentX && support) {
            const minTx = Math.max(support.left + 10, startX - 280);
            const maxTx = Math.min(support.right - 10, startX + 280);
            const dir = desiredLandX >= startX ? 1 : -1;
            for (let dist = 16; dist <= 280; dist += 16) {
                const cx = startX + dir * dist;
                if (cx >= minTx && cx <= maxTx) {
                    if (this._hasHorizontalWalkClearance(startX, cx, support.topY)) {
                        takeoffCandidates.push(cx);
                    } else {
                        break;
                    }
                }
            }
            // Also check edge nearest target if slightly offset
            const edgeX = dir > 0 ? support.right - 10 : support.left + 10;
            if (Math.abs(edgeX - startX) <= 280 && this._hasHorizontalWalkClearance(startX, edgeX, support.topY)) {
                takeoffCandidates.push(edgeX);
            }
        }

        const vyOptions = [jumpVelocity];
        if (landingY > startY - 30) {
            vyOptions.push(jumpVelocity * 0.85);
        }

        let bestArc = null;
        let bestScore = Infinity;

        for (let ci = 0; ci < takeoffCandidates.length; ci++) {
            const tx = takeoffCandidates[ci];
            const walkDist = Math.abs(tx - startX);

            for (let vi = 0; vi < vyOptions.length; vi++) {
                const vy0 = vyOptions[vi];
                const disc = vy0 * vy0 - 2 * gravityY * (startY - landingY);
                if (disc < 0) continue;

                const tLand = (-vy0 + Math.sqrt(disc)) / gravityY;
                if (tLand <= 0.05 || tLand > 1.65) continue;

                const exactVx = (desiredLandX - tx) / tLand;
                const vxCandidates = [];
                if (Math.abs(exactVx) <= maxVx) {
                    vxCandidates.push(exactVx);
                }
                const dirSign = desiredLandX >= tx ? 1 : -1;
                [1.0, 0.85, 0.65, 0.4, 0.2].forEach((f) => {
                    const v = dirSign * maxVx * f;
                    if (!vxCandidates.some(e => Math.abs(e - v) < 10)) vxCandidates.push(v);
                });

                for (let xi = 0; xi < vxCandidates.length; xi++) {
                    const vx = vxCandidates[xi];
                    const sim = this._simulateTrajectory(tx, startY, vx, vy0, gravityY, landSurface, tolY, ledgePad);
                    if (!sim.hit) continue;

                    const immediateBonus = walkDist <= 12 ? -1000 : 0;
                    const score = immediateBonus + walkDist + Math.abs(sim.landingX - desiredLandX) * 0.6 + sim.flightTime * 20;
                    if (score < bestScore) {
                        bestScore = score;
                        bestArc = {
                            reachable: true,
                            reason: walkDist <= 12 ? 'direct_jump' : 'walk_then_jump',
                            takeoffX: tx,
                            vx,
                            vy: vy0,
                            points: sim.points,
                            targetPlatform: landSurface.ref || landSurface,
                            flightTime: sim.flightTime,
                            landingX: sim.landingX,
                            landingY: landSurface.topY,
                            needsWalk: walkDist > 12
                        };
                    }
                }
            }
            // Early exit if direct jump from current X already found
            if (bestArc && !bestArc.needsWalk) break;
        }

        if (bestArc) return bestArc;

        // Return diagnostic preview arc for red visual feedback
        const fallbackDir = desiredLandX >= startX ? 1 : -1;
        const previewVx = Math.max(-maxVx, Math.min(maxVx, (desiredLandX - startX) / 0.7 || fallbackDir * maxVx * 0.7));
        const previewPts = [];
        for (let t = 0; t <= 0.85; t += 0.04) {
            previewPts.push({
                x: startX + previewVx * t,
                y: startY + jumpVelocity * t + 0.5 * gravityY * t * t
            });
        }
        return {
            reachable: false,
            reason: 'obstructed_or_out_of_range',
            takeoffX: startX,
            vx: previewVx,
            vy: jumpVelocity,
            points: previewPts,
            targetPlatform: landSurface.ref || landSurface,
            flightTime: 0,
            landingX: desiredLandX,
            landingY
        };
    }

    _simulateTrajectory(startX, startY, vx, vy0, gravityY, targetSurf, tolY, ledgePad) {
        const dt = 0.03;
        const tMax = 1.6;
        const points = [];
        let prevX = startX;
        let prevY = startY;

        for (let t = 0; t <= tMax; t += dt) {
            const x = startX + vx * t;
            const y = startY + vy0 * t + 0.5 * gravityY * t * t;
            const vy = vy0 + gravityY * t;
            points.push({ x, y });

            if (t > 0.05) {
                // Check head, torso, and horizontal body clearance
                if (this.isSolidAt(x, y - 46) || this.isSolidAt(x, y - 24)) {
                    return { hit: false, points };
                }
                const edgeOffset = vx >= 0 ? 10 : -10;
                if (this.isSolidAt(x + edgeOffset, y - 28)) {
                    return { hit: false, points };
                }

                // Descending landing test on target surface
                if (vy > 0) {
                    const crossedTop = prevY <= targetSurf.topY + tolY && y >= targetSurf.topY - 4;
                    const nearTop = Math.abs(y - targetSurf.topY) <= tolY;
                    if ((crossedTop || nearTop) && x >= targetSurf.left - ledgePad && x <= targetSurf.right + ledgePad) {
                        const clampedX = Math.max(targetSurf.left + 4, Math.min(targetSurf.right - 4, x));
                        points[points.length - 1] = { x: clampedX, y: targetSurf.topY };
                        return {
                            hit: true,
                            points,
                            flightTime: t,
                            landingX: clampedX
                        };
                    }
                    // Hit unrelated solid floor before reaching target
                    if (!targetSurf.oneWay || Math.abs(y - targetSurf.topY) > tolY) {
                        if (this.isSolidAt(x, y - 2)) {
                            return { hit: false, points };
                        }
                    }
                }
            }
            prevX = x;
            prevY = y;
        }
        return { hit: false, points };
    }

    /**
     * Construit un plan multi-segments (marche -> échelle -> marche/saut) pour atteindre
     * des cibles en hauteur ou sur une autre terrasse sans blocage.
     */
    _findMultiSegmentRoute(startX, startY, goalX, goalY, goalSurface = null) {
        const ladders = (this.scene && Array.isArray(this.scene.ladders)) ? this.scene.ladders : [];
        const targetSurf = goalSurface || this.findSurfaceAtTarget(goalX, goalY);
        const resolvedGoalY = targetSurf ? targetSurf.topY : goalY;
        const resolvedGoalX = targetSurf ? Math.max(targetSurf.left + 8, Math.min(targetSurf.right - 8, goalX)) : goalX;

        // 1. If player is already climbing a ladder, route directly from that ladder
        if (this.scene && this.scene.player && this.scene.player._isClimbing && this.scene._activeLadder) {
            const curLadder = this.scene._activeLadder;
            if (Math.abs(resolvedGoalY - curLadder.topY) <= 28 && targetSurf &&
                this._hasHorizontalWalkClearance(curLadder.x, resolvedGoalX, curLadder.topY)) {
                return [
                    { type: 'ladder', ladderRef: curLadder, goalY: curLadder.topY },
                    { type: 'walk', goalX: resolvedGoalX, goalY: curLadder.topY }
                ];
            }
            if (Math.abs(resolvedGoalY - curLadder.bottomY) <= 28 &&
                this._hasHorizontalWalkClearance(curLadder.x, resolvedGoalX, curLadder.bottomY)) {
                return [
                    { type: 'ladder', ladderRef: curLadder, goalY: curLadder.bottomY },
                    { type: 'walk', goalX: resolvedGoalX, goalY: curLadder.bottomY }
                ];
            }
        }

        // 2. Single-ladder route: walk -> ladder -> walk (or jump)
        let bestPlan = null;
        let bestCost = Infinity;

        for (let i = 0; i < ladders.length; i++) {
            const lad = ladders[i];
            if (!lad) continue;
            const entryChoices = [
                { ey: lad.bottomY, dy: lad.topY },
                { ey: lad.topY, dy: lad.bottomY }
            ];
            for (let ei = 0; ei < entryChoices.length; ei++) {
                const { ey, dy } = entryChoices[ei];
                if (Math.abs(startY - ey) > 36) continue;
                if (!this._hasHorizontalWalkClearance(startX, lad.x, ey)) continue;
                const entrySurf = this.findSupportingSurface(lad.x, ey, 22);
                const startSurf = this.findSupportingSurface(startX, startY, 22);
                if (startSurf && entrySurf && Math.abs(startSurf.topY - entrySurf.topY) <= 24) {
                    if (!this._canWalkBetween(startX, lad.x, startSurf.topY)) continue;
                } else if (Math.abs(startY - ey) > 28) {
                    continue;
                }

                // From ladder exit (lad.x, dy) to goal:
                if (Math.abs(dy - resolvedGoalY) <= 28 && this._canWalkBetween(lad.x, resolvedGoalX, dy)) {
                    const cost = Math.abs(lad.x - startX) + Math.abs(dy - ey) + Math.abs(resolvedGoalX - lad.x);
                    if (cost < bestCost) {
                        bestCost = cost;
                        bestPlan = [
                            { type: 'walk', goalX: lad.x, goalY: ey },
                            { type: 'ladder', ladderRef: lad, goalY: dy },
                            { type: 'walk', goalX: resolvedGoalX, goalY: dy }
                        ];
                    }
                } else {
                    const arcAfter = this.computeJumpArc(lad.x, dy, resolvedGoalX, resolvedGoalY, { targetPlatform: targetSurf });
                    if (arcAfter && arcAfter.reachable) {
                        const cost = Math.abs(lad.x - startX) + Math.abs(dy - ey) + Math.abs(arcAfter.takeoffX - lad.x) + 120;
                        if (cost < bestCost) {
                            bestCost = cost;
                            const segs = [
                                { type: 'walk', goalX: lad.x, goalY: ey },
                                { type: 'ladder', ladderRef: lad, goalY: dy }
                            ];
                            if (Math.abs(arcAfter.takeoffX - lad.x) > 12) {
                                segs.push({ type: 'walk', goalX: arcAfter.takeoffX, goalY: dy });
                            }
                            segs.push({
                                type: 'jump',
                                takeoffX: arcAfter.takeoffX,
                                vx: arcAfter.vx,
                                vy: arcAfter.vy,
                                landingX: arcAfter.landingX,
                                landingY: arcAfter.landingY,
                                points: arcAfter.points
                            });
                            bestPlan = segs;
                        }
                    }
                }
            }
        }

        if (bestPlan) return bestPlan;

        // 3. BFS over surfaces & ladders (handles 2-step ladders or jump + ladder chains)
        const nodes = [];
        const addNode = (x, y, surf = null, ladder = null) => {
            nodes.push({ id: nodes.length, x, y, surf, ladder });
            return nodes[nodes.length - 1];
        };
        const startSurf = this.findSupportingSurface(startX, startY, 22);
        const startNode = addNode(startX, startSurf ? startSurf.topY : startY, startSurf, null);
        const goalNode = addNode(resolvedGoalX, resolvedGoalY, targetSurf, null);

        ladders.forEach((lad) => {
            if (!lad) return;
            const bSurf = this.findSupportingSurface(lad.x, lad.bottomY, 22);
            const tSurf = this.findSupportingSurface(lad.x, lad.topY, 22);
            addNode(lad.x, lad.bottomY, bSurf, lad);
            addNode(lad.x, lad.topY, tSurf, lad);
        });

        const surfaces = this._buildStaticSurfaces();
        surfaces.forEach((s) => {
            if (s.kind === 'ladder_cap') return;
            const midX = (s.left + s.right) * 0.5;
            addNode(midX, s.topY, s, null);
        });

        const dist = new Array(nodes.length).fill(Infinity);
        const prev = new Array(nodes.length).fill(null);
        dist[0] = 0;
        const visited = new Array(nodes.length).fill(false);

        for (let iter = 0; iter < nodes.length; iter++) {
            let u = -1;
            for (let k = 0; k < nodes.length; k++) {
                if (!visited[k] && (u === -1 || dist[k] < dist[u])) u = k;
            }
            if (u === -1 || dist[u] === Infinity || u === 1) break;
            visited[u] = true;
            const nu = nodes[u];

            for (let v = 0; v < nodes.length; v++) {
                if (u === v || visited[v]) continue;
                const nv = nodes[v];
                let edgeCost = Infinity;
                let segs = null;

                if (nu.ladder && nv.ladder && nu.ladder === nv.ladder) {
                    edgeCost = Math.abs(nv.y - nu.y);
                    segs = [{ type: 'ladder', ladderRef: nu.ladder, goalY: nv.y }];
                } else if (Math.abs(nu.y - nv.y) <= 20 && this._canWalkBetween(nu.x, nv.x, nu.y)) {
                    edgeCost = Math.abs(nv.x - nu.x);
                    segs = [{ type: 'walk', goalX: nv.x, goalY: nv.y }];
                } else if (Math.abs(nu.x - nv.x) <= 320 && Math.abs(nu.y - nv.y) <= 150) {
                    const arc = this.computeJumpArc(nu.x, nu.y, nv.x, nv.y, { targetPlatform: nv.surf });
                    if (arc && arc.reachable) {
                        edgeCost = Math.abs(arc.takeoffX - nu.x) + Math.hypot(nv.x - arc.takeoffX, nv.y - nu.y) + 90;
                        segs = [];
                        if (Math.abs(arc.takeoffX - nu.x) > 12) {
                            segs.push({ type: 'walk', goalX: arc.takeoffX, goalY: nu.y });
                        }
                        segs.push({
                            type: 'jump',
                            takeoffX: arc.takeoffX,
                            vx: arc.vx,
                            vy: arc.vy,
                            landingX: arc.landingX,
                            landingY: arc.landingY,
                            points: arc.points
                        });
                    }
                }

                if (segs && dist[u] + edgeCost < dist[v]) {
                    dist[v] = dist[u] + edgeCost;
                    prev[v] = { from: u, segs };
                }
            }
        }

        if (!prev[1]) return null;
        const outSegs = [];
        let cur = 1;
        while (cur !== 0 && prev[cur]) {
            outSegs.unshift(...prev[cur].segs);
            cur = prev[cur].from;
        }
        return outSegs.length > 0 ? outSegs : null;
    }

    _canWalkBetween(x0, x1, y) {
        if (!this._hasHorizontalWalkClearance(x0, x1, y)) return false;
        const dist = Math.abs(x1 - x0);
        if (dist <= 16) return true;
        const step = 24;
        const dir = x1 > x0 ? 1 : -1;
        for (let d = 0; d <= dist; d += step) {
            const wx = x0 + dir * d;
            if (!this.findSupportingSurface(wx, y, 24)) {
                return false;
            }
        }
        return Boolean(this.findSupportingSurface(x1, y, 24));
    }

    pickTarget(worldX, worldY) {
        if (!this.scene) return null;

        // 1. Enemies (radius 46px)
        const enemies = Array.isArray(this.scene.enemiesList) ? this.scene.enemiesList : [];
        let bestEnemy = null;
        let bestEnemyDist = 48;
        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e || e.isDead || !e.sprite || !e.sprite.active) continue;
            const ey = e.y - ((e.profile && e.profile.height) ? e.profile.height * 0.5 : 18);
            const d = Math.hypot(worldX - e.x, worldY - ey);
            if (d <= bestEnemyDist) {
                bestEnemyDist = d;
                bestEnemy = e;
            }
        }
        if (bestEnemy) {
            return {
                kind: 'enemy',
                target: bestEnemy,
                x: bestEnemy.x,
                y: bestEnemy.y,
                cursor: 'attack',
                label: bestEnemy.enemyType || 'Ennemi',
                interactRange: 58
            };
        }

        // 2. Interactive components: Lever, Chest, Checkpoint, Exit Portal
        const interactables = [];
        (this.scene.levers || []).forEach(lv => {
            if (lv && !lv.activated) {
                interactables.push({
                    kind: 'interact',
                    subKind: 'lever',
                    target: lv,
                    x: lv.x,
                    y: lv.y,
                    cy: lv.y - 24,
                    label: lv.label || 'Levier Runique',
                    interactRange: 56
                });
            }
        });
        (this.scene.chests || []).forEach(ch => {
            if (ch && !ch.opened) {
                interactables.push({
                    kind: 'interact',
                    subKind: 'chest',
                    target: ch,
                    x: ch.x,
                    y: ch.y,
                    cy: ch.y - 22,
                    label: 'Coffre secret',
                    interactRange: 56
                });
            }
        });
        (this.scene.checkpoints || []).forEach(cp => {
            if (cp) {
                interactables.push({
                    kind: 'interact',
                    subKind: 'checkpoint',
                    target: cp,
                    x: cp.x,
                    y: cp.y,
                    cy: cp.y - 28,
                    label: cp.name || 'Point de contrôle',
                    interactRange: 56
                });
            }
        });
        if (this.scene.exitPortal) {
            const ep = this.scene.exitPortal;
            interactables.push({
                kind: 'interact',
                subKind: 'exit',
                target: ep,
                x: ep.x,
                y: ep.y,
                cy: ep.y - 32,
                label: ep.name || 'Remonter au Sanctuaire',
                interactRange: 62
            });
        }

        let bestInter = null;
        let bestInterDist = 46;
        for (let i = 0; i < interactables.length; i++) {
            const it = interactables[i];
            const d = Math.hypot(worldX - it.x, worldY - it.cy);
            if (d <= bestInterDist) {
                bestInterDist = d;
                bestInter = it;
            }
        }
        if (bestInter) {
            return Object.assign(bestInter, { cursor: 'open' });
        }

        // 3. Ladders
        const ladders = Array.isArray(this.scene.ladders) ? this.scene.ladders : [];
        for (let i = 0; i < ladders.length; i++) {
            const lad = ladders[i];
            if (lad && typeof lad.containsPoint === 'function' && lad.containsPoint(worldX, worldY, 16, 16)) {
                return {
                    kind: 'ladder',
                    target: lad,
                    x: lad.x,
                    y: Math.max(lad.topY, Math.min(lad.bottomY, worldY)),
                    cursor: 'move',
                    label: 'Échelle'
                };
            }
        }

        // 4. Moving platforms
        const moving = Array.isArray(this.scene.movingPlatforms) ? this.scene.movingPlatforms : [];
        for (let i = 0; i < moving.length; i++) {
            const mp = moving[i];
            if (!mp) continue;
            const b = mp.getBounds();
            if (worldX >= b.left - 16 && worldX <= b.right + 16 && worldY >= b.top - 22 && worldY <= b.bottom + 18) {
                return {
                    kind: 'moving_platform',
                    target: mp,
                    x: Math.max(b.left + 8, Math.min(b.right - 8, worldX)),
                    y: b.top,
                    cursor: 'move'
                };
            }
        }

        return null;
    }

    handlePointerMove(worldX, worldY) {
        return this.updateHoverPreview(worldX, worldY);
    }

    updateHoverPreview(worldX, worldY) {
        if (!this.scene || !this.scene.player || !this.scene.player.active || this.scene.isDead) return;
        this._ensureGraphics();
        this._lastHoverPoint = { x: worldX, y: worldY };
        this.clearPreview();

        const cm = (typeof window !== 'undefined' && window.cursorManager) ? window.cursorManager : null;
        if (this.scene.activeTargetingSkill) {
            if (cm) {
                cm.setCursor(this.scene.activeTargetingSkill.mode === 'aoe' ? 'aoe' : 'skill');
                cm.setHoverTarget(this.scene, null);
            }
            return;
        }

        const picked = this.pickTarget(worldX, worldY);
        if (picked && (picked.kind === 'enemy' || picked.kind === 'interact')) {
            if (cm) {
                cm.setCursor(picked.cursor || 'open');
                cm.setHoverTarget(this.scene, {
                    kind: picked.kind === 'enemy' ? 'enemy' : (picked.subKind === 'chest' ? 'chest' : 'door'),
                    x: picked.x,
                    y: picked.y - 20,
                    label: picked.label,
                    highlightRadius: 24
                });
            }
            return;
        }

        if (cm) cm.setHoverTarget(this.scene, null);

        if (picked && picked.kind === 'ladder') {
            if (cm) cm.setCursor('move');
            this._drawReticle(picked.x, picked.y, 0xffe37d);
            return;
        }

        const p = this.scene.player;
        const targetPlat = picked && picked.kind === 'moving_platform' ? picked.target : null;
        const targetSurf = targetPlat ? this._surfaceFromPlatform(targetPlat) : this.findSurfaceAtTarget(worldX, worldY);
        const goalY = targetSurf ? targetSurf.topY : worldY;
        const goalX = targetSurf ? Math.max(targetSurf.left + 8, Math.min(targetSurf.right - 8, worldX)) : worldX;

        const sameFloor = Math.abs(goalY - p.y) <= 28 && this._canWalkBetween(p.x, goalX, p.y);
        if (sameFloor) {
            if (cm) cm.setCursor('move');
            return;
        }

        const mapData = this._getMapData();
        const pitKillY = (mapData && typeof mapData.pitKillY === 'number') ? mapData.pitKillY : 760;
        if ((!targetSurf && this.isSolidAt(worldX, worldY)) || goalY >= pitKillY) {
            if (cm) cm.setCursor('invalid');
            this._drawReticle(worldX, worldY, 0xff5252);
            return;
        }

        const arc = this.computeJumpArc(p.x, p.y, worldX, worldY, { targetPlatform: targetPlat });
        this._lastArcResult = arc;

        if (arc.reachable) {
            const color = !arc.needsWalk ? 0x8ae645 : 0xffe37d;
            this._drawArcPreview(arc.points, arc.landingX, arc.landingY, color);
            if (cm) cm.setCursor('move');
            return;
        }

        const multi = this._findMultiSegmentRoute(p.x, p.y, goalX, goalY, targetSurf);
        if (multi) {
            this._drawReticle(goalX, goalY, 0xffe37d);
            if (cm) cm.setCursor('move');
            return;
        }

        this._drawArcPreview(arc.points, arc.landingX, arc.landingY, 0xff5252);
        if (cm) cm.setCursor('invalid');
    }

    _drawArcPreview(points, landX, landY, colorHex) {
        if (!this._previewGraphics) return;
        this._previewGraphics.fillStyle(colorHex, 0.9);
        for (let i = 0; i < points.length; i += 2) {
            const pt = points[i];
            this._previewGraphics.fillRect(Math.round(pt.x - 1), Math.round(pt.y - 1), 3, 3);
        }
        this._drawReticle(landX, landY, colorHex);
    }

    _drawReticle(x, y, colorHex) {
        if (!this._previewGraphics) return;
        const rx = Math.round(x);
        const ry = Math.round(y);
        this._previewGraphics.lineStyle(2, colorHex, 0.95);
        this._previewGraphics.strokeCircle(rx, ry, 8);
        this._previewGraphics.fillStyle(colorHex, 0.95);
        this._previewGraphics.fillRect(rx - 2, ry - 2, 4, 4);
    }

    _showDestinationMarker(x, y, color = 0x8ae645, kind = 'move') {
        const nowMs = (this.scene && this.scene.time && this.scene.time.now > 0) ? this.scene.time.now : Date.now();
        this._destMarkerState = {
            kind,
            x: Math.round(x),
            y: Math.round(y),
            color,
            startedAt: nowMs,
            durationMs: kind === 'invalid' ? 500 : 620
        };
    }

    handlePointerDown(worldX, worldY, isRight = false, pointer = null) {
        if (!this.scene || !this.scene.player || !this.scene.player.active || this.scene.isDead) return false;
        this._ensureGraphics();

        if (isRight) {
            this._isHoldingMove = false;
            if (this.scene.activeTargetingSkill && typeof this.scene.cancelSkillTargeting === 'function') {
                this.scene.cancelSkillTargeting(true);
                return true;
            }
            if (this.activePlan) {
                this.cancelAutoAction('right_click');
                return true;
            }
            if (typeof this.scene.performDodge === 'function') {
                const dirX = worldX >= this.scene.player.x ? 1 : -1;
                return this.scene.performDodge(dirX);
            }
            return false;
        }

        // 1. Confirm armed runic_wave AoE
        if (this.scene.activeTargetingSkill && typeof this.scene.confirmSkillTargeting === 'function') {
            this._isHoldingMove = false;
            return this.scene.confirmSkillTargeting(worldX, worldY);
        }

        // Cancel previous plan cleanly
        this.cancelAutoAction('new_click');
        const p = this.scene.player;
        const picked = this.pickTarget(worldX, worldY);

        // 2. Enemy click -> approach (walk/jump/ladder) + attack
        if (picked && picked.kind === 'enemy') {
            this._isHoldingMove = false;
            if (typeof this.scene.selectCombatTarget === 'function') {
                this.scene.selectCombatTarget(picked.target);
            }
            const dist = Math.hypot(picked.x - p.x, picked.y - p.y);
            if (dist <= (picked.interactRange || 58)) {
                const dirX = picked.x >= p.x ? 1 : -1;
                if (typeof this.scene.performAttack === 'function') {
                    this.scene.performAttack(dirX);
                }
                return true;
            }
            const plan = this._buildPlanToGoal(picked.x, picked.y, 'enemy', picked.target, picked.interactRange || 58);
            if (plan) {
                this.activePlan = plan;
                this._showDestinationMarker(picked.x, picked.y, 0xff5252);
                return true;
            }
            this._showDestinationMarker(picked.x, picked.y, 0xff5252, 'invalid');
            return false;
        }

        // 3. Interactive component (Lever, Chest, Checkpoint, Exit) -> approach + activate
        if (picked && picked.kind === 'interact') {
            this._isHoldingMove = false;
            const dist = Math.hypot(picked.x - p.x, picked.y - p.y);
            if (dist <= (picked.interactRange || 58)) {
                if (typeof this.scene.activateComponent === 'function') {
                    return this.scene.activateComponent(picked.target);
                }
            }
            const plan = this._buildPlanToGoal(picked.x, picked.y, 'interact', picked.target, picked.interactRange || 58);
            if (plan) {
                this.activePlan = plan;
                this._showDestinationMarker(picked.x, picked.y, 0xffe37d);
                return true;
            }
            this._showDestinationMarker(picked.x, picked.y, 0xff5252, 'invalid');
            return false;
        }

        // 4. Ladder click -> approach ladder X, attach, climb to goalY, dismount
        if (picked && picked.kind === 'ladder') {
            this._isHoldingMove = false;
            const lad = picked.target;
            const goalY = Math.abs(picked.y - lad.topY) < 28
                ? lad.topY
                : (Math.abs(picked.y - lad.bottomY) < 28 ? lad.bottomY : picked.y);

            if (p._isClimbing && this.scene._activeLadder === lad) {
                this.activePlan = {
                    kind: 'ladder',
                    segments: [{ type: 'ladder', ladderRef: lad, goalY }],
                    segIndex: 0
                };
                this._showDestinationMarker(lad.x, goalY, 0xffe37d);
                return true;
            }

            const entryY = Math.abs(p.y - lad.topY) <= Math.abs(p.y - lad.bottomY) ? lad.topY : lad.bottomY;
            if (Math.abs(p.y - entryY) <= 44 && this._canWalkBetween(p.x, lad.x, p.y)) {
                const segs = [];
                if (Math.abs(p.x - lad.x) > 12) {
                    segs.push({ type: 'walk', goalX: lad.x, goalY: p.y });
                }
                segs.push({ type: 'ladder', ladderRef: lad, goalY });
                this.activePlan = { kind: 'ladder', segments: segs, segIndex: 0 };
                this._showDestinationMarker(lad.x, goalY, 0xffe37d);
                return true;
            }
            const plan = this._buildPlanToGoal(lad.x, goalY, 'ladder', lad, 24);
            if (plan) {
                this.activePlan = plan;
                this._showDestinationMarker(lad.x, goalY, 0xffe37d);
                return true;
            }
            return false;
        }

        // 5. Moving platform click -> dynamic intercept
        if (picked && picked.kind === 'moving_platform') {
            this._isHoldingMove = false;
            const plat = picked.target;
            const b = plat.getBounds();
            const support = this.findSupportingSurface(p.x, p.y, 20);
            const supportPlatRef = (support && support.kind === 'moving' && support.ref) ? support.ref : null;
            let takeoffX = p.x;
            if (support) {
                const rangeMin = plat.baseX - plat.range - plat.width * 0.5;
                const rangeMax = plat.baseX + plat.range + plat.width * 0.5;
                if (support.right < rangeMin) {
                    takeoffX = support.right - 12;
                } else if (support.left > rangeMax) {
                    takeoffX = support.left + 12;
                } else {
                    takeoffX = Math.max(support.left + 12, Math.min(support.right - 12, p.x));
                }
            }
            this.activePlan = {
                kind: 'moving_platform',
                targetPlatformRef: plat,
                segments: [{
                    type: 'wait_and_jump_moving',
                    takeoffX,
                    supportPlatRef,
                    targetPlatformRef: plat,
                    goalX: picked.x,
                    goalY: b.top
                }],
                segIndex: 0
            };
            this._showDestinationMarker(plat.x, b.top, 0xffe37d);
            return true;
        }

        // 6. Platform / Ground click
        const targetSurf = this.findSurfaceAtTarget(worldX, worldY);
        const goalY = targetSurf ? targetSurf.topY : worldY;
        const goalX = targetSurf ? Math.max(targetSurf.left + 8, Math.min(targetSurf.right - 8, worldX)) : worldX;

        // 6a. Same-floor ground walk (+ continuous hold-to-move)
        if (Math.abs(goalY - p.y) <= 28 && this._canWalkBetween(p.x, goalX, p.y)) {
            this.activePlan = {
                kind: 'move',
                goalX,
                goalY: p.y,
                segments: [{ type: 'walk', goalX, goalY: p.y }],
                segIndex: 0
            };
            this._isHoldingMove = Boolean(pointer && pointer.isDown !== false);
            this._showDestinationMarker(goalX, p.y, 0x8ae645);
            return true;
        }

        // 6b. Static jump or multi-segment routing
        const plan = this._buildPlanToGoal(goalX, goalY, 'move', null, 14, targetSurf);
        if (plan) {
            this.activePlan = plan;
            this._isHoldingMove = false;
            this._showDestinationMarker(goalX, goalY, 0x8ae645);
            return true;
        }

        this._isHoldingMove = false;
        this._showDestinationMarker(worldX, worldY, 0xff5252, 'invalid');
        return false;
    }

    _buildPlanToGoal(goalX, goalY, kind, targetObj = null, interactRange = 48, targetSurf = null) {
        const p = this.scene.player;
        const resolvedSurf = targetSurf || this.findSurfaceAtTarget(goalX, goalY);
        const destY = resolvedSurf ? resolvedSurf.topY : goalY;
        const destX = resolvedSurf ? Math.max(resolvedSurf.left + 8, Math.min(resolvedSurf.right - 8, goalX)) : goalX;
        const mapData = this._getMapData();
        const pitKillY = (mapData && typeof mapData.pitKillY === 'number') ? mapData.pitKillY : 760;
        if (destY >= pitKillY) {
            return null;
        }

        if (Math.abs(destY - p.y) <= 28 && this._canWalkBetween(p.x, destX, p.y)) {
            return {
                kind,
                target: targetObj,
                interactRange,
                segments: [{ type: 'walk', goalX: destX, goalY: p.y }],
                segIndex: 0
            };
        }

        const isClimbing = Boolean(p._isClimbing && this.scene._activeLadder);
        const arc = this.computeJumpArc(p.x, p.y, destX, destY, {
            targetPlatform: resolvedSurf,
            takeoffOnlyAtCurrentX: isClimbing
        });
        if (arc && arc.reachable) {
            const segs = [];
            if (arc.needsWalk && Math.abs(arc.takeoffX - p.x) > 12) {
                segs.push({ type: 'walk', goalX: arc.takeoffX, goalY: p.y });
            }
            segs.push({
                type: 'jump',
                takeoffX: arc.takeoffX,
                vx: arc.vx,
                vy: arc.vy,
                landingX: arc.landingX,
                landingY: arc.landingY,
                points: arc.points
            });
            if (Math.abs(destX - arc.landingX) > 14) {
                segs.push({ type: 'walk', goalX: destX, goalY: destY });
            }
            return {
                kind,
                target: targetObj,
                interactRange,
                segments: segs,
                segIndex: 0
            };
        }

        const multi = this._findMultiSegmentRoute(p.x, p.y, destX, destY, resolvedSurf);
        if (multi && multi.length > 0) {
            return {
                kind,
                target: targetObj,
                interactRange,
                segments: multi,
                segIndex: 0
            };
        }

        return null;
    }

    triggerManualJump() {
        this.cancelAutoAction('manual_jump');
        if (this.scene && typeof this.scene.requestJump === 'function') {
            return this.scene.requestJump();
        }
        return false;
    }

    cancelAutoAction(reason = '') {
        this.activePlan = null;
        this._autoMoveDir = 0;
        this._autoClimbDir = 0;
        if (reason !== 'hold_update') {
            this._isHoldingMove = false;
        }
        if (this.scene) {
            this.scene._isAutoJumping = false;
        }
        if (reason === 'ground_click' || reason === 'manual_move' || reason === 'manual_jump' || reason === 'dodge' || reason === 'right_click') {
            this.clearPreview();
        }
        if (reason === 'manual_move' || reason === 'dodge' || reason === 'respawn') {
            this._destMarkerState = null;
        }
    }

    getAutoControls() {
        return {
            moveX: this._autoMoveDir,
            climbY: this._autoClimbDir,
            hasPlan: Boolean(this.activePlan)
        };
    }

    update(time, deltaMs = 16) {
        if (!this.scene || !this.scene.player || !this.scene.player.active || this.scene.isDead) {
            this._autoMoveDir = 0;
            this._autoClimbDir = 0;
            return;
        }

        this._autoMoveDir = 0;
        this._autoClimbDir = 0;
        const p = this.scene.player;
        const nowMs = (typeof time === 'number' && time > 0)
            ? time
            : ((this.scene.time && this.scene.time.now > 0) ? this.scene.time.now : Date.now());

        // Continuous hold-to-move tracking on ground
        if (this._isHoldingMove && this.activePlan && this.activePlan.kind === 'move' && this.activePlan.segments.length === 1) {
            const ptr = this.scene.input && this.scene.input.activePointer;
            const blocked = Boolean(typeof this.scene._isPointerBlockedByUI === 'function' && this.scene._isPointerBlockedByUI(ptr));
            if (!ptr || !ptr.isDown || blocked) {
                this._isHoldingMove = false;
            } else if (typeof this.scene._screenToWorld === 'function') {
                const wp = this.scene._screenToWorld(ptr);
                if (this._canWalkBetween(p.x, wp.x, p.y)) {
                    this.activePlan.segments[0].goalX = wp.x;
                    this.activePlan.goalX = wp.x;
                }
            }
        }

        if (this.activePlan) {
            const plan = this.activePlan;

            // Dynamic pursuit if target is enemy and has moved/died
            if (plan.kind === 'enemy') {
                const enemy = plan.target;
                if (!enemy || enemy.isDead || !enemy.sprite || !enemy.sprite.active) {
                    this.cancelAutoAction('target_dead');
                } else {
                    const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
                    if (dist <= (plan.interactRange || 58)) {
                        const dirX = enemy.x >= p.x ? 1 : -1;
                        if (typeof this.scene.performAttack === 'function') {
                            this.scene.performAttack(dirX);
                        }
                        this.cancelAutoAction('arrived');
                        this._renderDestMarker(nowMs);
                        return;
                    }
                    // Update walk destination if on same level
                    const lastSeg = plan.segments[plan.segments.length - 1];
                    if (lastSeg && lastSeg.type === 'walk' && Math.abs(enemy.y - p.y) <= 28) {
                        lastSeg.goalX = enemy.x;
                    }
                }
            }

            if (this.activePlan && plan.segIndex < plan.segments.length) {
                const seg = plan.segments[plan.segIndex];

                if (seg.type === 'walk') {
                    const dx = seg.goalX - p.x;
                    if (Math.abs(dx) <= 10) {
                        plan.segIndex++;
                    } else {
                        this._autoMoveDir = dx > 0 ? 1 : -1;
                    }
                } else if (seg.type === 'jump') {
                    if (!seg.jumped) {
                        const onFloor = Boolean(p.body && (p.body.onFloor() || p.body.blocked.down)) || (this.scene._coyoteTimerMs > 0);
                        const onLadderReady = Boolean(this.scene._isClimbing && this.scene._activeLadder && Math.abs(seg.takeoffX - p.x) <= 28);
                        if (onLadderReady) {
                            seg.jumped = true;
                            if (typeof this.scene.executeAutoJump === 'function') {
                                this.scene.executeAutoJump(seg.vx, seg.vy);
                            }
                        } else if (Math.abs(seg.takeoffX - p.x) > 14 && onFloor) {
                            this._autoMoveDir = seg.takeoffX > p.x ? 1 : -1;
                        } else if (onFloor) {
                            seg.jumped = true;
                            if (typeof this.scene.executeAutoJump === 'function') {
                                this.scene.executeAutoJump(seg.vx, seg.vy);
                            }
                        }
                    } else {
                        // Gentle mid-air horizontal correction toward landingX
                        const dxAir = (seg.landingX || seg.takeoffX) - p.x;
                        if (Math.abs(dxAir) > 6) {
                            this._autoMoveDir = Math.max(-1, Math.min(1, dxAir / 36));
                        }
                        const landed = Boolean(p.body && (p.body.onFloor() || p.body.blocked.down)) && (p.body.velocity.y >= 0);
                        if (landed) {
                            if (p.y <= (seg.landingY + 24)) {
                                this.scene._isAutoJumping = false;
                                plan.segIndex++;
                            } else {
                                this.cancelAutoAction('missed_landing');
                            }
                        }
                    }
                } else if (seg.type === 'wait_and_jump_moving') {
                    const plat = seg.targetPlatformRef;
                    if (!plat || !plat.sprite || !plat.sprite.active) {
                        this.cancelAutoAction('invalid_platform');
                    } else if (!seg.jumped) {
                        if (seg.supportPlatRef && seg.supportPlatRef.sprite && seg.supportPlatRef.sprite.active) {
                            const sb = seg.supportPlatRef.getBounds();
                            if (plat.x > sb.right) {
                                seg.takeoffX = sb.right - 12;
                            } else if (plat.x < sb.left) {
                                seg.takeoffX = sb.left + 12;
                            } else {
                                seg.takeoffX = Math.max(sb.left + 12, Math.min(sb.right - 12, p.x));
                            }
                        }
                        const dxTakeoff = seg.takeoffX - p.x;
                        if (Math.abs(dxTakeoff) > 12) {
                            this._autoMoveDir = dxTakeoff > 0 ? 1 : -1;
                        } else {
                            // Dynamically re-solve computeJumpArc against live moving platform position!
                            const pb = plat.getBounds();
                            const dtSec = Math.max(0.008, (deltaMs || 16) / 1000);
                            const platVx = (plat.dx || 0) / dtSec;
                            const estFlight = 0.45;
                            const predX = plat.axis === 'x'
                                ? Math.max(plat.baseX - plat.range, Math.min(plat.baseX + plat.range, plat.x + platVx * estFlight * 0.5))
                                : plat.x;
                            const liveArc = this.computeJumpArc(p.x, p.y, predX, pb.top, {
                                targetPlatform: plat,
                                takeoffOnlyAtCurrentX: true
                            });
                            if (liveArc && liveArc.reachable && !liveArc.needsWalk) {
                                seg.jumped = true;
                                seg.landingX = liveArc.landingX;
                                seg.landingY = liveArc.landingY;
                                if (typeof this.scene.executeAutoJump === 'function') {
                                    this.scene.executeAutoJump(liveArc.vx, liveArc.vy);
                                }
                            } else {
                                // Wait patiently on ledge
                                this._autoMoveDir = 0;
                            }
                        }
                    } else {
                        const pb = plat.getBounds();
                        const dxAir = plat.x - p.x;
                        if (Math.abs(dxAir) > 6) {
                            this._autoMoveDir = Math.max(-1, Math.min(1, dxAir / 32));
                        }
                        if (plat.isPlayerStandingOn(p) || (p.body && p.body.onFloor() && Math.abs(p.y - pb.top) <= 18)) {
                            this.scene._isAutoJumping = false;
                            plan.segIndex++;
                        }
                    }
                } else if (seg.type === 'ladder') {
                    const lad = seg.ladderRef;
                    if (!lad) {
                        plan.segIndex++;
                    } else if (!p._isClimbing && Math.abs(p.x - lad.x) > 14) {
                        this._autoMoveDir = lad.x > p.x ? 1 : -1;
                    } else {
                        if (!p._isClimbing && typeof this.scene.attachToLadder === 'function') {
                            this.scene.attachToLadder(lad, seg.goalY > p.y);
                        }
                        const dy = seg.goalY - p.y;
                        if (Math.abs(dy) <= 8) {
                            const atTop = Math.abs(seg.goalY - lad.topY) <= 12;
                            if (typeof this.scene.dismountLadder === 'function') {
                                this.scene.dismountLadder(atTop, lad);
                            }
                            plan.segIndex++;
                        } else {
                            this._autoClimbDir = dy > 0 ? 1 : -1;
                        }
                    }
                }
            }

            if (this.activePlan && this.activePlan.segIndex >= this.activePlan.segments.length) {
                const finished = this.activePlan;
                this.activePlan = null;
                this._autoMoveDir = 0;
                this._autoClimbDir = 0;
                if (finished.kind === 'enemy' && finished.target && !finished.target.isDead) {
                    const dirX = finished.target.x >= p.x ? 1 : -1;
                    if (typeof this.scene.performAttack === 'function') {
                        this.scene.performAttack(dirX);
                    }
                } else if (finished.kind === 'interact' && finished.target) {
                    if (typeof this.scene.activateComponent === 'function') {
                        this.scene.activateComponent(finished.target);
                    }
                }
            }
        }

        this._renderDestMarker(nowMs);
    }

    _renderDestMarker(nowMs) {
        if (!this._destMarkerGraphics || typeof this._destMarkerGraphics.clear !== 'function') return;
        this._destMarkerGraphics.clear();
        const m = this._destMarkerState;
        if (!m) return;
        const elapsed = Math.max(0, nowMs - m.startedAt);
        const t = Math.min(1, elapsed / Math.max(1, m.durationMs));
        if (t >= 1) {
            this._destMarkerState = null;
            return;
        }
        const alpha = Math.max(0, 1 - t);
        if (m.kind === 'invalid') {
            const s = 8;
            this._destMarkerGraphics.lineStyle(3, 0xff5252, alpha);
            this._destMarkerGraphics.beginPath();
            this._destMarkerGraphics.moveTo(m.x - s, m.y - s);
            this._destMarkerGraphics.lineTo(m.x + s, m.y + s);
            this._destMarkerGraphics.moveTo(m.x + s, m.y - s);
            this._destMarkerGraphics.lineTo(m.x - s, m.y + s);
            this._destMarkerGraphics.strokePath();
        } else {
            const r = Math.round(5 + (1 - t) * 10);
            this._destMarkerGraphics.lineStyle(2, m.color, alpha);
            this._destMarkerGraphics.strokeCircle(m.x, m.y, r);
            this._destMarkerGraphics.fillStyle(m.color, alpha);
            this._destMarkerGraphics.fillRect(m.x - 2, m.y - 2, 4, 4);
        }
    }

    destroy() {
        this.cancelAutoAction('destroy');
        if (this._previewGraphics && typeof this._previewGraphics.destroy === 'function') {
            this._previewGraphics.destroy();
        }
        if (this._destMarkerGraphics && typeof this._destMarkerGraphics.destroy === 'function') {
            this._destMarkerGraphics.destroy();
        }
        this._previewGraphics = null;
        this._destMarkerGraphics = null;
        this._staticSurfaces = null;
        this._lastTileMapRef = null;
        this.scene = null;
    }
}

if (typeof window !== 'undefined') {
    window.PlatformerNavManager = PlatformerNavManager;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlatformerNavManager;
}
