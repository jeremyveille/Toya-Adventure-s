/**
 * scripts/v3_world/generate_cliffs.js
 * Generates natural 3/4 pixel-art 16-piece cardinal autotiled cliff sheets:
 *   - assets/tilesets/cliff_autotile_64.png (1024x64, 16 frames for mask N=1,E=2,S=4,W=8)
 *   - assets/tilesets/dungeon_cliff_64.png  (1024x64, 16 frames for AncientSanctuary stone walls)
 *   - assets/props/cliff.png                (64x64 canonical natural rock cliff face)
 * Native 32x32 art upscaled 2x nearest-neighbor (exact 2x2 texels, top-left light, Hearth & Ruin palette).
 */

const fs = require('fs');
const path = require('path');
const { PAL, PxArt, hash2d, periodicNoise, packHorizontalStrip, writePNG } = require('../v2_art/palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const tilesetDir = path.join(rootDir, 'assets/tilesets');
const propsDir = path.join(rootDir, 'assets/props');

// Warm organic cliff & plateau palette (harmonized with Toya meadow & trees)
const CPAL = {
    OUTLINE:    0x1e181c,
    ROCK_DEEP:  0x362d2b,
    ROCK_DARK:  0x4f433e,
    ROCK_SH:    0x6b5c52,
    ROCK_BASE:  0x8a796b,
    ROCK_LT:    0xab9a87,
    ROCK_HI:    0xcbc0ad,
    MOSS_DARK:  0x2d5428,
    MOSS_BASE:  0x4c8233,
    MOSS_LT:    0x7ab547,
    TOP_SH:     0x59963a,
    TOP_BASE:   0x67a842,
    TOP_LT:     0x7ec051,
    TOP_HI:     0xa6db67,
    // Dungeon carved slate-stone wall palette
    D_OUTLINE:  0x151821,
    D_DEEP:     0x232938,
    D_DARK:     0x333c4f,
    D_SH:       0x48546b,
    D_BASE:     0x616f87,
    D_LT:       0x8191ab,
    D_HI:       0xa7b7cf,
    D_RUNE:     0x4ea3c4,
    D_MOSS:     0x3b6938
};

/**
 * Draws organic stratified rock pixel at (x, y) inside a vertical cliff face.
 * Seamless across horizontal & vertical tile boundaries.
 */
function sampleCliffRock(x, y, faceTop, faceBot, hasLeft, hasRight, seed = 42) {
    const h = Math.max(1, faceBot - faceTop);
    const t = (y - faceTop) / h; // 0 = upper ledge, 1 = foot
    // Horizontal strata wave that wraps smoothly at x=0..31
    const strataWave = Math.sin((x / 32) * Math.PI * 2 + 0.6) * 1.4 + Math.cos((x / 32) * Math.PI * 4) * 0.6;
    const sy = y + strataWave;
    const band = Math.floor(sy / 7);
    const bandLocal = ((sy % 7) + 7) % 7;

    // Organic jagged diagonal/vertical rock crevices (soft, never thick black bars)
    const crackPhase = Math.sin((x / 32) * Math.PI * 2 * 2 + band * 2.1 + y * 0.22);
    const isCrack = (crackPhase > 0.94 && bandLocal > 1.2 && bandLocal < 5.6);
    const isCrackEdge = (crackPhase > 0.87 && crackPhase <= 0.94 && bandLocal > 1.2 && bandLocal < 5.6);
    const isLedgeShadow = bandLocal >= 5.9;
    const isLedgeLit = bandLocal <= 1.05;

    // Left/right side bevel (top-left light: left side brighter, right side shaded)
    let sideBias = 0;
    if (!hasLeft && x < 5) sideBias += (5 - x) * 0.12;
    if (!hasRight && x > 26) sideBias -= (x - 26) * 0.16;

    const n = periodicNoise(x, y, 32, 4, seed + band * 11) - 0.5;
    let light = (1.0 - t) * 0.52 + sideBias + n * 0.36;
    if (isLedgeLit) light += 0.22;
    if (isLedgeShadow) light -= 0.26;
    if (isCrackEdge) light += 0.14;

    if (isCrack) return CPAL.ROCK_DARK;
    if (t > 0.88) return light > 0.12 ? CPAL.ROCK_SH : CPAL.ROCK_DARK;
    if (light > 0.64) return CPAL.ROCK_HI;
    if (light > 0.38) return CPAL.ROCK_LT;
    if (light > 0.12) return CPAL.ROCK_BASE;
    if (light > -0.14) return CPAL.ROCK_SH;
    return CPAL.ROCK_DARK;
}

/**
 * Draws organic elevated grassy plateau surface (top of cliff)
 */
function samplePlateauGrass(x, y, seed = 101) {
    const n = periodicNoise(x, y, 32, 4, seed);
    const n2 = periodicNoise(x, y, 32, 8, seed + 23);
    const v = n * 0.7 + n2 * 0.3;
    if (v > 0.72) return CPAL.TOP_LT;
    if (v < 0.26) return CPAL.TOP_SH;
    return CPAL.TOP_BASE;
}

/**
 * Build one 32x32 frame of the outdoor natural cliff autotile (scaled 2x -> 64x64).
 * Mask bits: N=1, E=2, S=4, W=8
 */
function buildOutdoorCliffFrame(mask) {
    const c = new PxArt(32, 32);
    const hasN = (mask & 1) !== 0;
    const hasE = (mask & 2) !== 0;
    const hasS = (mask & 4) !== 0;
    const hasW = (mask & 8) !== 0;

    const isNarrowVerticalRidge = !hasW && !hasE && (hasN || hasS);

    // Compute organic left/right contour margin (rounded corners, natural taper)
    const getLeftEdge = (y) => {
        if (hasW) return 0;
        let edge = 2;
        if (!hasN && y < 6) edge += Math.round((6 - y) * 0.55);
        if (!hasS && y > 25) edge += Math.round((y - 25) * 0.45);
        // Subtle natural rocky wobble (0 at tile top/bottom if connected to guarantee seamless joins!)
        const fadeY = (hasN && y < 3) || (hasS && y > 28) ? 0 : 1;
        edge += Math.round(Math.sin(y * 0.42 + 1.1) * 0.8 * fadeY);
        return Math.max(1, Math.min(7, edge));
    };

    const getRightEdge = (y) => {
        if (hasE) return 31;
        let edge = 29;
        if (!hasN && y < 6) edge -= Math.round((6 - y) * 0.55);
        if (!hasS && y > 25) edge -= Math.round((y - 25) * 0.45);
        const fadeY = (hasN && y < 3) || (hasS && y > 28) ? 0 : 1;
        edge -= Math.round(Math.cos(y * 0.39 + 0.5) * 0.8 * fadeY);
        return Math.max(24, Math.min(30, edge));
    };

    if (!hasS) {
        // ============================================================
        // SOUTHERN EXPOSED CLIFF FACE (tall 3/4 rock wall + grassy lip)
        // ============================================================
        const topStart = hasN ? 0 : 2;
        for (let y = topStart; y < 31; y++) {
            const lx = getLeftEdge(y);
            const rx = getRightEdge(y);
            for (let x = lx; x <= rx; x++) {
                // Organic overhanging grass lip height at top of the rock face
                const overhangWav = Math.round(Math.sin((x / 32) * Math.PI * 4) * 1.4 + Math.cos((x / 32) * Math.PI * 2) * 0.9);
                const lipY = (hasN ? 5 : 9) + overhangWav;
                // Organic cliff foot curve at bottom
                const footWav = Math.round(Math.sin((x / 32) * Math.PI * 2 + 0.8) * 1.0);
                const footY = 29 + footWav;

                if (y > footY) continue;

                // Outer silhouette outline
                const isSideBorder = (!hasW && x === lx) || (!hasE && x === rx);
                const isTopBorder = (!hasN && y === topStart);
                const isBotBorder = (y === footY);

                if (isSideBorder || isBotBorder) {
                    c.px(x, y, CPAL.OUTLINE);
                    continue;
                }
                if (isTopBorder) {
                    c.px(x, y, CPAL.MOSS_DARK);
                    continue;
                }

                if (y < lipY) {
                    // Sunlit grassy cliff crest overhanging the rock
                    let gcol = samplePlateauGrass(x, y, 101);
                    if (y === lipY - 1) gcol = CPAL.MOSS_DARK;
                    else if (y === lipY - 2) gcol = (x % 3 === 0) ? CPAL.TOP_HI : CPAL.TOP_LT;
                    else if (!hasN && y === topStart + 1) gcol = CPAL.TOP_HI;
                    c.px(x, y, gcol);
                } else if (y === lipY) {
                    // Deep cast shadow directly under the overhanging grass turf
                    c.px(x, y, CPAL.ROCK_DEEP);
                } else {
                    // Stratified 3/4 vertical rock face
                    let col = sampleCliffRock(x, y, lipY + 1, footY, hasW, hasE, 73);
                    // Hanging organic moss tufts just below the grass lip
                    if (y <= lipY + 2 && hash2d(Math.floor(x / 2), y, 55) > 0.68) {
                        col = (y === lipY + 1) ? CPAL.MOSS_LT : CPAL.MOSS_BASE;
                    }
                    // Organic tufted moss pockets hugging the cliff foot
                    const footMoss = periodicNoise(x, y, 32, 6, 88);
                    if (y >= footY - 2 && footMoss > 0.72) {
                        col = (y === footY - 1) ? CPAL.MOSS_DARK : CPAL.MOSS_BASE;
                    }
                    c.px(x, y, col);
                }
            }
        }
        // Subtle talus stones at cliff base (breaks horizontal line completely!)
        const pebbles = hasW && hasE ? [5, 16, 25] : [10, 21];
        for (const px of pebbles) {
            if (px > getLeftEdge(28) + 2 && px < getRightEdge(28) - 2) {
                c.px(px, 28, CPAL.ROCK_LT);
                c.px(px + 1, 28, CPAL.ROCK_BASE);
                c.px(px, 29, CPAL.ROCK_DARK);
                c.px(px + 1, 29, CPAL.OUTLINE);
            }
        }
    } else if (isNarrowVerticalRidge) {
        // ============================================================
        // CONTINUOUS NARROW VERTICAL ROCKY RIDGE (e.g. Clairiere east cliff wall)
        // Solid 3/4 craggy stone ridge (lit top-left, shaded right) with subtle moss pockets —
        // zero artificial "green highway" stripe down the center!
        // ============================================================
        const topStart = hasN ? 0 : 2;
        for (let y = topStart; y < 32; y++) {
            const lx = getLeftEdge(y);
            const rx = getRightEdge(y);
            const mid = (lx + rx) * 0.5;
            const halfW = Math.max(4, (rx - lx) * 0.5);
            for (let x = lx; x <= rx; x++) {
                if (x === lx || x === rx) {
                    c.px(x, y, CPAL.OUTLINE);
                    continue;
                }
                if (!hasN && y === topStart) {
                    c.px(x, y, CPAL.OUTLINE);
                    continue;
                }
                // Natural craggy ridge spine shifted slightly toward top-left light source
                const spineX = mid - 1.5 + Math.sin((y / 32) * Math.PI * 2) * 1.4;
                const rel = (x - spineX) / halfW; // negative = lit west slope, positive = shaded east slope
                const strata = Math.sin((x * 0.35) + (y / 32) * Math.PI * 2) * 1.1;
                const bLoc = (((y + strata) % 8) + 8) % 8;
                const n = periodicNoise(x, y, 32, 4, 307) - 0.5;
                const mossPatch = periodicNoise(x, y, 32, 6, 419);

                let col;
                // Natural northern grassy cap only when top of ridge is exposed (!hasN)
                if (!hasN && y < topStart + 6 + Math.round(Math.sin(x * 0.45))) {
                    col = samplePlateauGrass(x, y, 211);
                    if (y === topStart + 1) col = CPAL.TOP_HI;
                    else if (y >= topStart + 5) col = CPAL.MOSS_DARK;
                } else if (rel < -0.58) {
                    // Western rim edge (light bevel)
                    col = (x === lx + 1) ? CPAL.ROCK_DARK : (bLoc <= 1.6 ? CPAL.ROCK_HI : CPAL.ROCK_LT);
                } else if (rel < 0.08) {
                    // Sunlit upper-left rocky crest with organic moss tufts (not a solid stripe!)
                    if (mossPatch > 0.72 && Math.abs(rel + 0.15) < 0.32) {
                        col = (mossPatch > 0.82) ? CPAL.MOSS_LT : CPAL.MOSS_BASE;
                    } else if (bLoc <= 1.2 || n > 0.22) {
                        col = CPAL.ROCK_HI;
                    } else if (bLoc >= 6.8) {
                        col = CPAL.ROCK_SH;
                    } else {
                        col = CPAL.ROCK_LT;
                    }
                } else if (rel < 0.58) {
                    // Mid shaded eastern rock slope
                    if (bLoc >= 6.4) col = CPAL.ROCK_DARK;
                    else if (bLoc <= 1.0 && n > 0.05) col = CPAL.ROCK_LT;
                    else if (n < -0.18) col = CPAL.ROCK_SH;
                    else col = CPAL.ROCK_BASE;
                } else {
                    // Deep eastern cliff shadow flank
                    if (x === rx - 1) col = CPAL.ROCK_DEEP;
                    else if (bLoc >= 5.8 || n < -0.05) col = CPAL.ROCK_DARK;
                    else col = CPAL.ROCK_SH;
                }
                c.px(x, y, col);
            }
        }
    } else {
        // ============================================================
        // ELEVATED GRASSY PLATEAU TOP (multi-column cliff summits in Village)
        // Seamless grass interior + organic curved rock/grass rims on exposed N/W/E edges!
        // ============================================================
        const topStart = hasN ? 0 : 2;
        for (let y = topStart; y < 32; y++) {
            const lx = getLeftEdge(y);
            const rx = getRightEdge(y);
            for (let x = lx; x <= rx; x++) {
                const isLeftWall = !hasW && x < lx + 5;
                const isRightWall = !hasE && x > rx - 5;
                const isTopRim = !hasN && y < topStart + 4;

                if ((!hasW && x === lx) || (!hasE && x === rx)) {
                    c.px(x, y, CPAL.OUTLINE);
                    continue;
                }
                if (!hasN && y === topStart) {
                    c.px(x, y, CPAL.MOSS_DARK);
                    continue;
                }

                if (isLeftWall) {
                    const d = x - lx;
                    if (d === 1) c.px(x, y, CPAL.ROCK_SH);
                    else if (d === 2) c.px(x, y, (y % 6 === 0) ? CPAL.ROCK_HI : CPAL.ROCK_LT);
                    else if (d === 3) c.px(x, y, CPAL.ROCK_BASE);
                    else c.px(x, y, CPAL.MOSS_DARK);
                } else if (isRightWall) {
                    const d = rx - x;
                    if (d === 1) c.px(x, y, CPAL.ROCK_DEEP);
                    else if (d === 2) c.px(x, y, (y % 7 === 0) ? CPAL.ROCK_BASE : CPAL.ROCK_DARK);
                    else if (d === 3) c.px(x, y, CPAL.ROCK_SH);
                    else c.px(x, y, CPAL.MOSS_DARK);
                } else if (isTopRim) {
                    const d = y - topStart;
                    if (d === 1) c.px(x, y, (x % 3 === 0) ? CPAL.TOP_HI : CPAL.TOP_LT);
                    else if (d === 2) c.px(x, y, CPAL.TOP_LT);
                    else c.px(x, y, samplePlateauGrass(x, y, 101));
                } else {
                    // Lush seamless grassy cliff plateau top with subtle tufts & pebbles
                    let col = samplePlateauGrass(x, y, 101);
                    if (hash2d(Math.floor(x / 4), Math.floor(y / 4), 409) > 0.90 && (x % 4 === 1) && (y % 4 === 1)) {
                        col = CPAL.TOP_HI;
                    }
                    c.px(x, y, col);
                }
            }
        }
    }

    return c;
}

/**
 * Build one 32x32 frame of the AncientSanctuary carved stone dungeon wall autotile (scaled 2x -> 64x64).
 */
function buildDungeonCliffFrame(mask) {
    const c = new PxArt(32, 32);
    const hasN = (mask & 1) !== 0;
    const hasE = (mask & 2) !== 0;
    const hasS = (mask & 4) !== 0;
    const hasW = (mask & 8) !== 0;

    if (!hasS) {
        // Southern carved ashlar wall face with beveled stone cap & recessed masonry blocks
        for (let y = 0; y < 32; y++) {
            for (let x = 0; x < 32; x++) {
                if (y === 31 || (!hasW && x === 0) || (!hasE && x === 31)) {
                    c.px(x, y, CPAL.D_OUTLINE);
                    continue;
                }
                if (y < 9) {
                    // Carved stone cap / parapet top
                    if (!hasN && y === 0) c.px(x, y, CPAL.D_OUTLINE);
                    else if (y === 8) c.px(x, y, CPAL.D_DEEP);
                    else if (y === 7) c.px(x, y, CPAL.D_HI);
                    else if (y === 1 && !hasN) c.px(x, y, CPAL.D_HI);
                    else if (x % 16 === 0) c.px(x, y, CPAL.D_DARK);
                    else c.px(x, y, CPAL.D_BASE);
                } else {
                    // Dressed stone block courses (2 rows of tall dungeon blocks)
                    const row = y < 20 ? 0 : 1;
                    const ly = row === 0 ? (y - 9) : (y - 20);
                    const offX = row * 8;
                    const bx = (x + offX) % 16;
                    let col = CPAL.D_SH;
                    if (ly === 0 || bx === 0) col = CPAL.D_DEEP;
                    else if (ly === 1) col = CPAL.D_LT;
                    else if (bx === 1) col = CPAL.D_BASE;
                    else if (ly >= 9 || bx === 15) col = CPAL.D_DARK;
                    else {
                        const n = periodicNoise(x, y, 32, 4, 809 + row * 19);
                        if (n > 0.68) col = CPAL.D_BASE;
                        else if (n < 0.25) col = CPAL.D_DARK;
                    }
                    // Subtle organic creeping moss along mortar corners (never a rectangular block)
                    const mossN = periodicNoise(x, y, 32, 6, 71);
                    if (y > 23 && bx <= 3 && mossN > 0.66) {
                        col = (mossN > 0.78) ? CPAL.MOSS_BASE : CPAL.D_MOSS;
                    }
                    c.px(x, y, col);
                }
            }
        }
    } else {
        // Wall top / side stone masonry
        for (let y = 0; y < 32; y++) {
            for (let x = 0; x < 32; x++) {
                if ((!hasW && x === 0) || (!hasE && x === 31) || (!hasN && y === 0)) {
                    c.px(x, y, CPAL.D_OUTLINE);
                    continue;
                }
                if ((!hasW && x === 1) || (!hasN && y === 1)) {
                    c.px(x, y, CPAL.D_HI);
                    continue;
                }
                if (!hasE && x === 30) {
                    c.px(x, y, CPAL.D_DEEP);
                    continue;
                }
                if (!hasE && x === 29) {
                    c.px(x, y, CPAL.D_DARK);
                    continue;
                }
                // Carved stone parapet top slabs
                const sx = x % 16;
                const sy = y % 16;
                let col = CPAL.D_DARK;
                if (sx === 0 || sy === 0) col = CPAL.D_DEEP;
                else if (sx === 1 || sy === 1) col = CPAL.D_BASE;
                else if (sx === 15 || sy === 15) col = CPAL.D_DEEP;
                else col = CPAL.D_SH;
                c.px(x, y, col);
            }
        }
    }
    return c;
}

function generateCliffs() {
    fs.mkdirSync(tilesetDir, { recursive: true });
    fs.mkdirSync(propsDir, { recursive: true });

    const outdoorFrames = [];
    const dungeonFrames = [];
    for (let mask = 0; mask < 16; mask++) {
        outdoorFrames.push(buildOutdoorCliffFrame(mask).scale(2));
        dungeonFrames.push(buildDungeonCliffFrame(mask).scale(2));
    }

    writePNG(path.join(tilesetDir, 'cliff_autotile_64.png'), packHorizontalStrip(outdoorFrames));
    writePNG(path.join(tilesetDir, 'dungeon_cliff_64.png'), packHorizontalStrip(dungeonFrames));

    // Also update canonical assets/props/cliff.png (64x64) to clean natural rock face (mask 10 = E+W)
    writePNG(path.join(propsDir, 'cliff.png'), outdoorFrames[10]);

    console.log('[V3 Cliffs] Generated cliff_autotile_64.png (16f), dungeon_cliff_64.png (16f), and updated props/cliff.png.');
}

if (require.main === module) {
    generateCliffs();
}

module.exports = { generateCliffs };
