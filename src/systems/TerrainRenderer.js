/**
 * src/systems/TerrainRenderer.js
 * Composant dédié au rendu du terrain 2.5D (grille orthogonale 64x64).
 * - Support natif Dual-Grid 15-piece (masque 4 bits TL/TR/BL/BR = 15 transitions + vide)
 *   pour les transitions organiques herbe/terre et eau/rive (format wang16 SpriteKiln ComfyUI)
 * - Support 17-piece (masque cardinal + coins intérieurs) pour chemins/structures spéciales
 * - Fallback automatique vers le tileset 4-frames puis Phaser Graphics sans régression
 * - Séparation 2.5D BACK (tablier du pont) / FRONT (garde-corps et bornes triés en Y)
 * Compatible Browser (global window) & Node.js (CommonJS).
 */

// Mapping 4-bit Dual-Grid (TL=1, TR=2, BL=4, BR=8) -> index de frame (0..15)
// Frame 0 = vide, Frames 1..15 = les 15 pièces du dual-grid
const DUAL_GRID_FRAME_MAP = [
    0,  // 0000: aucun coin
    1,  // 0001: TL
    2,  // 0010: TR
    3,  // 0011: TL+TR (bord haut)
    4,  // 0100: BL
    5,  // 0101: TL+BL (bord gauche)
    6,  // 0110: TR+BL (diagonale)
    7,  // 0111: TL+TR+BL (coin intérieur BR)
    8,  // 1000: BR
    9,  // 1001: TL+BR (diagonale)
    10, // 1010: TR+BR (bord droit)
    11, // 1011: TL+TR+BR (coin intérieur BL)
    12, // 1100: BL+BR (bord bas)
    13, // 1101: TL+BL+BR (coin intérieur TR)
    14, // 1110: TR+BL+BR (coin intérieur TL)
    15  // 1111: plein
];

// Mapping cardinal 4-bit (N=1, E=2, S=4, W=8) + centre plein (16) pour tilesets 17-piece
const AUTOTILE_17_MAP = {
    0: 0,   // isolé
    1: 1,   // N
    2: 2,   // E
    3: 3,   // N+E
    4: 4,   // S
    5: 5,   // N+S (vertical)
    6: 6,   // E+S
    7: 7,   // N+E+S
    8: 8,   // W
    9: 9,   // N+W
    10: 10, // E+W (horizontal)
    11: 11, // N+E+W
    12: 12, // S+W
    13: 13, // N+S+W
    14: 14, // E+S+W
    15: 15, // N+E+S+W (croix/intérieur)
    16: 16  // plein entouré (4 voisins + 4 diagonales)
};

class TerrainRenderer {
    constructor(scene) {
        this.scene = scene;
        this.usedTileset = false;
        this.usedDualGrid = false;
        this.tilesetKey = 'tileset_meadow_dirt';
        this.biomesAtlasKey = 'tileset_biomes_atlas';
        this.dualGridDirtKey = 'tileset_grass_dirt_dualgrid';
        this.dualGridWaterKey = 'tileset_water_bank_dualgrid';
        this.dualGridSandKey = 'tileset_grass_sand_dualgrid';
        this.dualGridCobbleKey = 'tileset_grass_cobble_dualgrid';
        this.dualGridForestKey = 'tileset_forest_dirt_dualgrid';
    }

    /**
     * Calcule le masque 4 bits dual-grid (TL=1, TR=2, BL=4, BR=8) pour un sommet (gx, gy)
     * décalé de (-0.5, -0.5) par rapport à la grille de tuiles.
     */
    static computeDualGridMask(gx, gy, width, height, predicate) {
        const check = (tx, ty) => {
            if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false;
            return Boolean(predicate(tx, ty));
        };
        let mask = 0;
        if (check(gx - 1, gy - 1)) mask |= 1; // TL
        if (check(gx, gy - 1))     mask |= 2; // TR
        if (check(gx - 1, gy))     mask |= 4; // BL
        if (check(gx, gy))         mask |= 8; // BR
        return mask;
    }

    /**
     * Convertit un masque 4 bits dual-grid (0..15) en index de frame spritesheet.
     */
    static resolveDualGridFrame(mask) {
        if (mask < 0 || mask >= DUAL_GRID_FRAME_MAP.length) return 0;
        return DUAL_GRID_FRAME_MAP[mask];
    }

    /**
     * Calcule l'index de frame d'un tileset 17-piece (N=1, E=2, S=4, W=8; 16 si plein avec 4 coins).
     */
    static resolve17PieceFrame(x, y, width, height, predicate) {
        const check = (tx, ty) => {
            if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false;
            return Boolean(predicate(tx, ty));
        };
        let mask = 0;
        if (check(x, y - 1)) mask |= 1; // N
        if (check(x + 1, y)) mask |= 2; // E
        if (check(x, y + 1)) mask |= 4; // S
        if (check(x - 1, y)) mask |= 8; // W
        if (mask === 15 &&
            check(x - 1, y - 1) && check(x + 1, y - 1) &&
            check(x - 1, y + 1) && check(x + 1, y + 1)) {
            return AUTOTILE_17_MAP[16];
        }
        return AUTOTILE_17_MAP[mask] !== undefined ? AUTOTILE_17_MAP[mask] : 0;
    }

    _hasTexture(key) {
        return Boolean(
            this.scene &&
            this.scene.textures &&
            typeof this.scene.textures.exists === 'function' &&
            this.scene.textures.exists(key)
        );
    }

    hasTileset() {
        return this._hasTexture(this.tilesetKey);
    }

    hasBiomesAtlas() {
        return this._hasTexture(this.biomesAtlasKey);
    }

    hasDualGridDirt() {
        return this._hasTexture(this.dualGridDirtKey);
    }

    hasDualGridWater() {
        return this._hasTexture(this.dualGridWaterKey);
    }

    _isWildOrCombatTile(mapData, targetMapName, x, y) {
        if (mapData && Array.isArray(mapData.zones) && mapData.zones.length > 0) {
            for (let i = 0; i < mapData.zones.length; i++) {
                const z = mapData.zones[i];
                const minX = z.minX !== undefined ? z.minX : -Infinity;
                const maxX = z.maxX !== undefined ? z.maxX : Infinity;
                const minY = z.minY !== undefined ? z.minY : -Infinity;
                const maxY = z.maxY !== undefined ? z.maxY : Infinity;
                if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
                    return (Boolean(z.dangerLevel) && z.dangerLevel !== 'peaceful') ||
                        z.terrainStyle === 'wild' ||
                        z.terrainStyle === 'combat';
                }
            }
        }
        if (mapData && mapData.wildStartRow !== undefined) {
            return y >= mapData.wildStartRow;
        }
        if (targetMapName === 'Village') {
            return y >= 17;
        }
        return Boolean(mapData && mapData.dangerLevel === 'wild');
    }

    /**
     * Rend la couche dual-grid 15-piece (offset -ts/2, -ts/2) pour une famille de terrain donnée.
     */
    renderDualGridLayer(textureKey, depth, width, height, ts, predicate) {
        if (!this._hasTexture(textureKey) || typeof this.scene.add.image !== 'function') {
            return 0;
        }
        let placed = 0;
        for (let gy = 0; gy <= height; gy++) {
            for (let gx = 0; gx <= width; gx++) {
                const mask = TerrainRenderer.computeDualGridMask(gx, gy, width, height, predicate);
                if (mask === 0) continue;
                const frameIdx = TerrainRenderer.resolveDualGridFrame(mask);
                const img = this.scene.add.image(gx * ts, gy * ts, textureKey, frameIdx);
                if (img && typeof img.setDepth === 'function') {
                    img.setDepth(depth);
                }
                placed++;
            }
        }
        return placed;
    }

    /**
     * Renders base ground, dirt paths (dual-grid 15-piece when available), water/banks,
     * bridge (with 2.5D threshold pillars & railings), and indoor floor.
     */
    renderMap(mapData, targetMapName, createWallFn, createIndoorWallFn, doorGroup) {
        const ts = mapData.tileSize || 64;
        const layout = mapData.layoutText;
        const height = layout.length;
        const width = layout[0].length;
        const useTileset = this.hasTileset();
        const useBiomesAtlas = this.hasBiomesAtlas();
        const useDualDirt = this.hasDualGridDirt();
        const useDualWater = this.hasDualGridWater();
        const useDualSand = this._hasTexture(this.dualGridSandKey);
        const useDualCobble = this._hasTexture(this.dualGridCobbleKey);
        this.usedTileset = useTileset || useBiomesAtlas || useDualDirt || useDualWater;
        this.usedDualGrid = useDualDirt || useDualWater;

        const terrainGraphics = this.scene.add.graphics();
        terrainGraphics.setDepth(0);
        const dirtGraphics = this.scene.add.graphics();
        dirtGraphics.setDepth(1);
        const bridgeDetailGraphics = this.scene.add.graphics();
        bridgeDetailGraphics.setDepth(2);

        const isIndoorMap = Boolean(mapData && (mapData.isIndoor || mapData.biome === 'interior' || targetMapName === 'House1'));
        const fDoor = mapData && mapData.doorsData && mapData.doorsData['f_door'];

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const cell = layout[y][x];
                const px = x * ts;
                const py = y * ts;
                const cx = px + ts / 2;
                const cy = py + ts / 2;
                const isWildTile = this._isWildOrCombatTile(mapData, targetMapName, x, y);

                // --- 1. Base Grass / Wild Grass / Biome Ground (uniquement en extérieur ; les intérieurs utilisent le plancher bois partout sauf 'w') ---
                if (!isIndoorMap && cell !== 'w' && cell !== 'f' && (useDualWater || (cell !== 'W' && cell !== 'B'))) {
                    const biome = mapData && mapData.biome;
                    if (useBiomesAtlas && typeof this.scene.add.image === 'function' && (biome === 'forest' || biome === 'dungeon' || biome === 'mine' || biome === 'swamp' || biome === 'beach')) {
                        let biomeFrame = biome === 'forest' ? 12 : biome === 'mine' ? 13 : biome === 'swamp' ? 11 : 3;
                        if (biome === 'dungeon') {
                            // Varied carved flagstones (clean, cracked, mossy, ceremonial runic center — never under pillars!)
                            const dh = ((x * 29 + y * 53 + x * y * 7) & 15);
                            const isCeremonialCenter = (x === 7 && (y === 4 || y === 5 || y === 6)) || ((x === 5 || x === 9) && y === 5);
                            if (isCeremonialCenter && cell === '.') biomeFrame = 18;
                            else if (dh === 0 || dh === 9) biomeFrame = 16; // hairline crack
                            else if (dh === 3 || dh === 12) biomeFrame = 17; // damp seam moss
                            else biomeFrame = 14;
                        }
                        const tileImg = this.scene.add.image(cx, cy, this.biomesAtlasKey, biomeFrame);
                        if (tileImg && typeof tileImg.setDepth === 'function') tileImg.setDepth(0);
                    } else if (useTileset && typeof this.scene.add.image === 'function') {
                        // Distribution déterministe organique par nappes (clairières ensoleillées, herbe ombrée près des arbres)
                        const adjTree = (y > 0 && (layout[y - 1][x] === 'T' || layout[y - 1][x] === 't')) ||
                            (y < height - 1 && (layout[y + 1][x] === 'T' || layout[y + 1][x] === 't')) ||
                            (x > 0 && (layout[y][x - 1] === 'T' || layout[y][x - 1] === 't')) ||
                            (x < width - 1 && (layout[y][x + 1] === 'T' || layout[y][x + 1] === 't'));
                        const h = (x * 37 + y * 17 + x * y * 5) & 31;
                        const macro = Math.sin(x * 0.48 + y * 0.31) + Math.cos(x * 0.27 - y * 0.52);
                        if (!isWildTile && useBiomesAtlas && cell === '.' && !adjTree && h === 29) {
                            const flowerTile = this.scene.add.image(cx, cy, this.biomesAtlasKey, 0);
                            if (flowerTile && typeof flowerTile.setDepth === 'function') flowerTile.setDepth(0);
                        } else if (isWildTile) {
                            const frameIdx = (macro > 0.25 || (h & 3) === 0) ? 4 : 5;
                            const tileImg = this.scene.add.image(cx, cy, this.tilesetKey, frameIdx);
                            if (tileImg && typeof tileImg.setDepth === 'function') tileImg.setDepth(0);
                        } else {
                            let frameIdx = 0;
                            if (adjTree || macro < -0.55) frameIdx = 2; // Herbe plus dense/ombrée sous couvert
                            else if (macro > 0.65) frameIdx = 1;        // Clairière ensoleillée
                            else if (cell === '.' && (h === 7 || h === 19)) frameIdx = 3; // Trèfles & micro-fleurs
                            const tileImg = this.scene.add.image(cx, cy, this.tilesetKey, frameIdx);
                            if (tileImg && typeof tileImg.setDepth === 'function') tileImg.setDepth(0);
                        }
                    } else {
                        this._drawProceduralGrass(terrainGraphics, px, py, ts, x, y, isWildTile);
                    }
                }

                // --- 2. Recessed 2.5D River Water (fallback plein si Dual-Grid eau absent) ---
                if (cell === 'W') {
                    if (!useDualWater) {
                        if (useBiomesAtlas && typeof this.scene.add.image === 'function') {
                            const waterFrame = ((x + y) & 1) === 0 ? 7 : 8;
                            const waterTile = this.scene.add.image(cx, cy, this.biomesAtlasKey, waterFrame);
                            if (waterTile && typeof waterTile.setDepth === 'function') waterTile.setDepth(0);
                        } else {
                            this._drawWaterTile(terrainGraphics, px, py, ts);
                        }
                    }
                    createWallFn(cx, cy, ts);
                }

                // --- 3. Elevated 2.5D Bridge (BACK deck depth=2, FRONT railings/pillars depth=baseY) ---
                if (cell === 'B') {
                    if (!useDualWater) {
                        if (useBiomesAtlas && typeof this.scene.add.image === 'function') {
                            const riverTile = this.scene.add.image(cx, cy, this.biomesAtlasKey, 9);
                            if (riverTile && typeof riverTile.setDepth === 'function') riverTile.setDepth(0);
                        } else {
                            this._drawWaterTile(terrainGraphics, px, py, ts);
                        }
                    }
                    if (useTileset && typeof this.scene.add.image === 'function') {
                        const deck = this.scene.add.image(cx, cy, this.tilesetKey, 7);
                        if (deck && typeof deck.setDepth === 'function') deck.setDepth(2);
                    } else {
                        this._drawProceduralBridgeDeck(bridgeDetailGraphics, px, py, ts);
                    }
                    this._buildBridgeRailingsAndPillars(x, y, px, py, cx, cy, ts, layout, width, height, createWallFn);
                }

                // --- 4. Indoor House Floor / Walls (couvre 'f' et les objets intérieurs comme 'o', 'S', etc.) ---
                if (cell === 'f' || cell === 'w' || isIndoorMap) {
                    terrainGraphics.fillStyle(0x151515);
                    terrainGraphics.fillRect(px, py, ts, ts);
                    if (cell !== 'w') {
                        if (useBiomesAtlas && typeof this.scene.add.image === 'function') {
                            const isCenterRug = (x === Math.floor(width / 2) && y === Math.floor(height / 2) + 1);
                            const floorTile = this.scene.add.image(cx, cy, this.biomesAtlasKey, isCenterRug ? 19 : 15);
                            if (floorTile && typeof floorTile.setDepth === 'function') floorTile.setDepth(1);
                        } else {
                            dirtGraphics.fillStyle(0x8a6b4e);
                            dirtGraphics.fillRect(px + 4, py + 4, ts - 8, ts - 8);
                            dirtGraphics.fillStyle(0x6d4c41);
                            dirtGraphics.fillRect(px + 4, py + ts / 2, ts - 8, 2);
                        }

                        if (isIndoorMap && (fDoor || targetMapName === 'House1') && y === height - 1 && doorGroup) {
                            const doorData = fDoor || { targetMap: 'Village', targetSpawn: { x: 35, y: 5 } };
                            const exitZone = this.scene.add.zone(cx, cy, ts, ts);
                            this.scene.physics.add.existing(exitZone, true);
                            exitZone.doorData = doorData;
                            doorGroup.add(exitZone);

                            const doorStep = this.scene.add.graphics();
                            doorStep.fillStyle(0x5e3a1f);
                            doorStep.fillRect(px + 8, py + ts - 12, ts - 16, 10);
                            doorStep.setDepth(3);
                        }
                    } else if (cell === 'w') {
                        createIndoorWallFn(cx, cy, ts);
                    }
                }

                // --- 5. Organic Dirt Path (fallback lorsque dual-grid absent) ---
                if (cell === 'd' && !useDualDirt) {
                    if (useTileset && typeof this.scene.add.image === 'function') {
                        const dirtTile = this.scene.add.image(cx, cy, this.tilesetKey, 6);
                        if (dirtTile && typeof dirtTile.setDepth === 'function') dirtTile.setDepth(1);
                    } else {
                        dirtGraphics.fillStyle(0xc49a62);
                        dirtGraphics.fillRect(px, py, ts, ts);
                        dirtGraphics.fillStyle(0xa37b4a);
                        dirtGraphics.fillRect(px + 16, py + 16, 4, 4);
                        dirtGraphics.fillRect(px + 44, py + 32, 6, 4);
                        dirtGraphics.fillStyle(0xdeb887);
                        dirtGraphics.fillRect(px + 28, py + 48, 8, 4);
                    }
                    this._drawDirtEdgeTransitions(bridgeDetailGraphics, x, y, px, py, ts, layout, width, height, isWildTile);
                }

                // --- 5b. Subtle ground traces / pebbles on wild/combat dirt trails ---
                if (cell === 'd' && isWildTile) {
                    this._drawWildTrailTraces(bridgeDetailGraphics, px, py, ts, x, y);
                }
            }
        }

        // --- 6. Passes Dual-Grid 15-piece (transitions organiques Herbe/Terre et Eau/Rive) ---
        let dualGridDirtCount = 0;
        let dualGridWaterCount = 0;
        if (useDualDirt) {
            const isDirtPathTile = (tx, ty) => {
                const ch = layout[ty][tx];
                if (ch === 'd') return true;
                if (ch === 'S' || ch === 'N') {
                    let adjD = 0;
                    if (ty > 0 && layout[ty - 1][tx] === 'd') adjD++;
                    if (ty < height - 1 && layout[ty + 1][tx] === 'd') adjD++;
                    if (tx > 0 && layout[ty][tx - 1] === 'd') adjD++;
                    if (tx < width - 1 && layout[ty][tx + 1] === 'd') adjD++;
                    return adjD >= 2;
                }
                return false;
            };
            dualGridDirtCount = this.renderDualGridLayer(
                this.dualGridDirtKey,
                1,
                width,
                height,
                ts,
                isDirtPathTile
            );
        }
        if (useDualWater) {
            dualGridWaterCount = this.renderDualGridLayer(
                this.dualGridWaterKey,
                1.5,
                width,
                height,
                ts,
                (tx, ty) => layout[ty][tx] === 'W' || layout[ty][tx] === 'B'
            );
        }
        if (useDualSand) {
            this.renderDualGridLayer(
                this.dualGridSandKey,
                1.1,
                width,
                height,
                ts,
                (tx, ty) => layout[ty][tx] === 's'
            );
        }
        if (useDualCobble) {
            this.renderDualGridLayer(
                this.dualGridCobbleKey,
                1.2,
                width,
                height,
                ts,
                (tx, ty) => layout[ty][tx] === 'p'
            );
        }

        return {
            terrainGraphics,
            dirtGraphics,
            bridgeDetailGraphics,
            usedTileset: this.usedTileset,
            usedDualGrid: this.usedDualGrid,
            dualGridDirtCount,
            dualGridWaterCount
        };
    }

    _drawProceduralGrass(g, px, py, ts, x, y, isWildRow) {
        const baseColor = isWildRow ? 0x4b8526 : 0x5c9e2b;
        const darkTuft = isWildRow ? 0x356918 : 0x46821a;
        const lightTuft = isWildRow ? 0x5ea32e : 0x6eb532;

        g.fillStyle(baseColor);
        g.fillRect(px, py, ts, ts);

        const rand = (x * 13 + y * 7) % 100;
        if (rand < 55) {
            g.fillStyle(darkTuft);
            g.fillRect(px + 8, py + 16, 8, 4);
            g.fillRect(px + 12, py + 12, 4, 4);
            g.fillRect(px + 40, py + 44, 12, 4);
            g.fillStyle(lightTuft);
            g.fillRect(px + 8, py + 14, 4, 2);
        }
        if (rand < 18) {
            const flowerColor = isWildRow
                ? ((rand % 2 === 0) ? 0xffb74d : 0xce93d8)
                : ((rand % 3 === 0) ? 0xffffff : (rand % 3 === 1) ? 0xffd54f : 0xe74c3c);
            g.fillStyle(flowerColor);
            g.fillRect(px + 32, py + 24, 4, 4);
            g.fillStyle(0xfff176);
            g.fillRect(px + 32, py + 26, 4, 2);
        }
        if (rand > 80 && rand < 90) {
            g.fillStyle(0x78909c);
            g.fillRect(px + 20, py + 36, 6, 4);
            g.fillStyle(0xb0bec5);
            g.fillRect(px + 20, py + 34, 4, 2);
        }
    }

    _drawWaterTile(g, px, py, ts) {
        g.fillStyle(0x1a4b66);
        g.fillRect(px, py, ts, ts);
        g.fillStyle(0x256588);
        g.fillRect(px, py + 8, ts, ts - 8);
        g.fillStyle(0xa8e6cf);
        g.fillRect(px + 12, py + 18, 20, 3);
        g.fillRect(px + 36, py + 42, 16, 3);
        g.fillStyle(0xffffff);
        g.fillRect(px + 24, py + 20, 6, 2);
    }

    _drawProceduralBridgeDeck(g, px, py, ts) {
        g.fillStyle(0x3e2723);
        g.fillRect(px, py + 14, ts, ts - 16);
        g.fillStyle(0x8a6235);
        g.fillRect(px, py + 10, ts, ts - 20);
        g.fillStyle(0x4e342e);
        g.fillRect(px, py + 18, ts, 2);
        g.fillRect(px, py + 32, ts, 2);
        g.fillRect(px, py + 46, ts, 2);
    }

    _buildBridgeRailingsAndPillars(x, y, px, py, cx, cy, ts, layout, width, height, createWallFn) {
        const isWestEdge = x > 0 && layout[y][x - 1] === 'W';
        const isEastEdge = x < width - 1 && layout[y][x + 1] === 'W';
        const isNorthEntry = y > 0 && layout[y - 1][x] !== 'B';
        const isSouthExit = y < height - 1 && layout[y + 1][x] !== 'B';
        const railDepth = Math.floor(cy + ts * 0.45);

        const drawTimberRail = (rx, isEast) => {
            const gRail = this.scene.add.graphics();
            // Poutre principale avec biseau pixel-art chêne (lumière haut-gauche)
            gRail.fillStyle(0x1a1418, 1);
            gRail.fillRect(rx - 1, py, 10, ts);
            gRail.fillStyle(0x522d1b, 1);
            gRail.fillRect(rx, py, 8, ts);
            gRail.fillStyle(0xa36838, 1);
            gRail.fillRect(rx + 1, py, 5, ts);
            gRail.fillStyle(0xe0ae72, 1);
            gRail.fillRect(rx + 1, py, 2, ts);
            // Balustres intermédiaires + clous en fer
            for (let by = 10; by < ts - 6; by += 18) {
                gRail.fillStyle(0x331b14, 1);
                gRail.fillRect(rx, py + by, 8, 4);
                gRail.fillStyle(0x7f91a3, 1);
                gRail.fillRect(rx + 3, py + by + 1, 2, 2);
            }
            gRail.setDepth(railDepth);

            // Poteaux sculptés aux extrémités Nord/Sud avec profondeur 2.5D indépendante
            if (isNorthEntry) {
                const gPostN = this.scene.add.graphics();
                const postX = isEast ? (rx - 2) : rx;
                gPostN.fillStyle(0x1a1418, 1);
                gPostN.fillRect(postX - 1, py - 12, 12, 18);
                gPostN.fillStyle(0x7a4826, 1);
                gPostN.fillRect(postX, py - 11, 10, 16);
                gPostN.fillStyle(0xc4884d, 1);
                gPostN.fillRect(postX + 1, py - 10, 6, 12);
                gPostN.fillStyle(0xffe37d, 1);
                gPostN.fillRect(postX + 2, py - 9, 6, 4);
                gPostN.setDepth(Math.floor(py + 6));
            }
            if (isSouthExit) {
                const gPostS = this.scene.add.graphics();
                const postX = isEast ? (rx - 2) : rx;
                gPostS.fillStyle(0x1a1418, 1);
                gPostS.fillRect(postX - 1, py + ts - 12, 12, 18);
                gPostS.fillStyle(0x7a4826, 1);
                gPostS.fillRect(postX, py + ts - 11, 10, 16);
                gPostS.fillStyle(0xc4884d, 1);
                gPostS.fillRect(postX + 1, py + ts - 10, 6, 12);
                gPostS.fillStyle(0xffbd42, 1);
                gPostS.fillRect(postX + 2, py + ts - 9, 6, 4);
                gPostS.setDepth(Math.floor(py + ts + 4));
            }
        };

        if (isWestEdge) {
            drawTimberRail(px + 1, false);
            createWallFn(px + 5, cy, 10, ts);
        }
        if (isEastEdge) {
            drawTimberRail(px + ts - 9, true);
            createWallFn(px + ts - 5, cy, 10, ts);
        }
    }

    _drawDirtEdgeTransitions(g, x, y, px, py, ts, layout, width, height, isWildRow) {
        const top = y > 0 ? layout[y - 1][x] : null;
        const bottom = y < height - 1 ? layout[y + 1][x] : null;
        const left = x > 0 ? layout[y][x - 1] : null;
        const right = x < width - 1 ? layout[y][x + 1] : null;
        const grassColor = isWildRow ? 0x4b8526 : 0x5c9e2b;

        g.fillStyle(grassColor);
        if (top !== 'd' && top !== 'B') {
            g.fillRect(px, py, ts, 8);
            g.fillRect(px + 12, py + 8, 16, 8);
            g.fillRect(px + 40, py + 8, 8, 4);
        }
        if (bottom !== 'd' && bottom !== 'B') {
            g.fillRect(px, py + ts - 8, ts, 8);
            g.fillRect(px + 20, py + ts - 16, 12, 8);
        }
        if (left !== 'd' && left !== 'B') {
            g.fillRect(px, py, 8, ts);
            g.fillRect(px + 8, py + 24, 8, 16);
        }
        if (right !== 'd' && right !== 'B') {
            g.fillRect(px + ts - 8, py, 8, ts);
            g.fillRect(px + ts - 16, py + 16, 8, 12);
        }
    }

    _drawWildTrailTraces(g, px, py, ts, x, y) {
        const h = (x * 19 + y * 31) % 7;
        // Petites traces de pas / ornières et cailloux sombres sur les sentiers sauvages
        g.fillStyle(0x6d4c41, 0.75);
        g.fillRect(px + 12 + h * 2, py + 20, 6, 2);
        g.fillRect(px + 28 + h, py + 38, 6, 2);
        g.fillStyle(0x5d4037, 0.8);
        g.fillRect(px + 18, py + 44 - h, 4, 3);
        g.fillRect(px + 42 - h, py + 18, 3, 3);
        if (h % 2 === 0) {
            g.fillStyle(0x8d6e63, 0.75);
            g.fillRect(px + 34, py + 26, 4, 2);
        }
    }
}

if (typeof window !== 'undefined') {
    window.DUAL_GRID_FRAME_MAP = DUAL_GRID_FRAME_MAP;
    window.AUTOTILE_17_MAP = AUTOTILE_17_MAP;
    window.TerrainRenderer = TerrainRenderer;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        DUAL_GRID_FRAME_MAP,
        AUTOTILE_17_MAP,
        TerrainRenderer
    };
}
