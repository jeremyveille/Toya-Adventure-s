/**
 * scripts/v2_art/v2_terrains.js
 * Batch 1: Complete V2 Terrains, 24 Seamless Biome Tiles, 20-Frame Biomes Atlas,
 * Meadow/Dirt Sheet & All 5 Dual-Grid 15-Piece wang16 Transitions.
 * Native 32x32 pixel-art scaled 2x nearest-neighbor to 64x64 (zero grid seams, zero AI noise).
 */

const fs = require('fs');
const path = require('path');
const {
    PAL,
    PxArt,
    hash2d,
    periodicNoise,
    packHorizontalStrip,
    writePNG
} = require('./palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const tilesetDir = path.join(rootDir, 'assets/tilesets');
const biomesDir = path.join(tilesetDir, 'biomes');

// ============================================================================
// 1. SEAMLESS 32x32 -> 64x64 BIOME TILES
// ============================================================================

function makeGrassTile(variant = 0, wild = false, flowers = false) {
    const c = new PxArt(32, 32);
    // Velvety Minish Cap harmonious grass values (subtle, never blotchy!)
    const base = wild ? 0x548536 : 0x6fb043;
    const lt   = wild ? 0x5d913b : 0x79ba4a;
    const hi   = wild ? PAL.WILD_HI : PAL.GRASS_HI;
    const sh   = wild ? 0x4b7830 : 0x64a33d;
    const dk   = wild ? PAL.WILD_DARK : PAL.GRASS_SH;

    // Velvety organic sunlight dappled base (seamless wrap!)
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, 100 + variant * 17 + (wild ? 500 : 0));
            const n2 = periodicNoise(x, y, 32, 8, 200 + variant * 29);
            const v = n * 0.72 + n2 * 0.28;
            let col = base;
            if (v > 0.68) col = lt;
            else if (v < 0.28) col = sh;
            c.px(x, y, col);
        }
    }

    // Subtle handcrafted organic grass blades & clover clusters (non-grid!)
    const tuftSets = [
        [[5, 7], [21, 13], [11, 25]],
        [[15, 5], [26, 19], [6, 22]],
        [[9, 11], [24, 7], [17, 26]],
        [[4, 16], [19, 9], [27, 27]]
    ];
    const tufts = tuftSets[variant % tuftSets.length];
    tufts.forEach(([tx, ty], i) => {
        // Soft shadow under blade cluster
        c.px(tx, ty + 1, dk);
        c.px(tx + 1, ty + 1, dk);
        c.px(tx + 2, ty + 1, sh);
        // Sunlit grass blades
        c.px(tx, ty, lt);
        c.px(tx + 1, ty - 1, i === 0 ? hi : lt);
        c.px(tx + 2, ty, lt);
        if (i % 2 === 0) c.px(tx - 1, ty, sh);
    });

    if (flowers) {
        const blossoms = [
            [7, 9, PAL.CREAM_HI, PAL.GOLD_BASE],
            [22, 7, PAL.GOLD_HI, PAL.ROOF_LT],
            [15, 22, PAL.RED_HI, PAL.GOLD_HI],
            [25, 24, PAL.CREAM_HI, PAL.GOLD_BASE]
        ];
        for (const [fx, fy, petal, center] of blossoms) {
            c.px(fx, fy + 2, dk);
            c.px(fx - 1, fy + 1, sh);
            c.px(fx + 1, fy + 1, sh);
            c.px(fx, fy - 1, petal);
            c.px(fx - 1, fy, petal);
            c.px(fx + 1, fy, petal);
            c.px(fx, fy + 1, petal);
            c.px(fx, fy, center);
        }
    }
    return c;
}

function makeTallGrassTile(variant = 0) {
    const c = makeGrassTile(variant, true, false);
    const clusters = variant === 0
        ? [[4, 8], [16, 6], [25, 14], [9, 22], [21, 26]]
        : [[7, 6], [22, 9], [5, 19], [16, 17], [26, 25]];
    for (const [tx, ty] of clusters) {
        c.px(tx - 1, ty + 1, PAL.WILD_DARK);
        c.px(tx, ty + 1, PAL.WILD_DARK);
        c.px(tx + 1, ty + 1, PAL.WILD_DARK);
        c.px(tx - 1, ty, PAL.WILD_SH);
        c.px(tx, ty, PAL.WILD_LT);
        c.px(tx + 1, ty, PAL.WILD_SH);
        c.px(tx - 1, ty - 1, PAL.WILD_LT);
        c.px(tx, ty - 2, PAL.WILD_HI);
        c.px(tx + 2, ty - 1, PAL.WILD_LT);
    }
    return c;
}

function makeDirtTile(pebbled = false, seed = 42) {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, seed);
            const n2 = periodicNoise(x, y, 32, 8, seed + 31);
            const v = n * 0.68 + n2 * 0.32;
            let col = PAL.DIRT_BASE;
            if (v > 0.72) col = PAL.DIRT_LT;
            else if (v < 0.27) col = PAL.DIRT_SH;
            c.px(x, y, col);
        }
    }
    const pebbles = pebbled
        ? [[5, 6], [19, 8], [26, 16], [11, 20], [22, 26], [6, 27]]
        : [[8, 9], [23, 18], [13, 26]];
    for (const [px, py] of pebbles) {
        c.px(px, py, PAL.DIRT_HI);
        c.px(px + 1, py, PAL.DIRT_LT);
        c.px(px + 1, py + 1, PAL.DIRT_DARK);
        c.px(px, py + 1, PAL.DIRT_SH);
    }
    return c;
}

function makeSandTile() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            // Soft wind-rippled beach dunes (seamless)
            const wave = Math.sin((x / 32) * Math.PI * 2 + Math.sin((y / 32) * Math.PI * 2) * 1.4);
            const n = periodicNoise(x, y, 32, 4, 303);
            const v = wave * 0.35 + (n - 0.5) * 0.9;
            let col = PAL.SAND_BASE;
            if (v > 0.24) col = PAL.SAND_HI;
            else if (v < -0.26) col = PAL.SAND_SH;
            c.px(x, y, col);
        }
    }
    // Tiny sunlit shells & sand specks
    [[7, 10], [22, 23]].forEach(([sx, sy]) => {
        c.px(sx, sy, PAL.CREAM_HI);
        c.px(sx + 1, sy + 1, PAL.DIRT_SH);
    });
    return c;
}

function makeMudTile() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, 412);
            const n2 = periodicNoise(x, y, 32, 8, 449);
            const v = n * 0.7 + n2 * 0.3;
            let col = PAL.DIRT_DARK;
            if (v > 0.68) col = PAL.DIRT_SH;
            else if (v < 0.26) col = PAL.DIRT_DEEP;
            c.px(x, y, col);
        }
    }
    // Damp puddle glint
    c.ellipse(15, 16, 5, 3, PAL.WATER_DARK);
    c.ellipse(14, 15, 3, 2, PAL.WATER_SH);
    c.px(13, 14, PAL.WATER_HI);
    c.px(14, 14, PAL.WATER_LT);
    return c;
}

function makeRockGroundTile() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, 515);
            const n2 = periodicNoise(x, y, 32, 8, 577);
            const v = n * 0.65 + n2 * 0.35;
            let col = PAL.ROCK_BASE;
            if (v > 0.72) col = PAL.ROCK_LT;
            else if (v < 0.28) col = PAL.ROCK_SH;
            c.px(x, y, col);
        }
    }
    // Layered rocky ledges & pebble seams
    c.line(4, 10, 14, 9, PAL.ROCK_DARK);
    c.line(4, 9, 13, 8, PAL.ROCK_HI);
    c.line(17, 23, 28, 22, PAL.ROCK_DARK);
    c.line(18, 22, 27, 21, PAL.ROCK_HI);
    return c;
}

function makeWaterTile(frame = 0, current = false) {
    const c = new PxArt(32, 32);
    const shiftX = frame * 8;
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const sx = (x + shiftX) % 32;
            const n = periodicNoise(sx, y, 32, 4, current ? 733 : 701);
            const wave = Math.sin((sx / 32) * Math.PI * 2 + (y / 32) * Math.PI * 4) * 0.22;
            const v = n + wave;
            let col = PAL.WATER_BASE;
            if (v > 0.74) col = PAL.WATER_LT;
            else if (v < 0.28) col = PAL.WATER_SH;
            c.px(x, y, col);
        }
    }
    // Crisp horizontal sunlit ripples (Minish Cap / Sea of Stars style)
    const ripples = current
        ? [[(3 + shiftX) % 32, 6, 7], [(17 + shiftX) % 32, 14, 8], [(9 + shiftX) % 32, 23, 7], [(22 + shiftX) % 32, 28, 6]]
        : [[(5 + shiftX) % 32, 8, 5], [(19 + shiftX) % 32, 19, 6], [(10 + shiftX) % 32, 27, 4]];
    for (const [rx, ry, len] of ripples) {
        for (let i = 0; i < len; i++) {
            const xx = (rx + i) % 32;
            c.px(xx, ry, i === 0 || i === len - 1 ? PAL.WATER_LT : PAL.WATER_HI);
            if (i === 1 || i === 2) c.px(xx, ry, PAL.WATER_FOAM);
            c.px(xx, (ry + 1) % 32, PAL.WATER_SH);
        }
    }
    return c;
}

function makeCobblestoneTile(mossy = true) {
    const c = new PxArt(32, 32);
    c.fill(PAL.ROCK_DARK);
    // Warm rounded village cobblestones (4 staggered rows wrapping cleanly!)
    const rows = [
        { y: 0, h: 8, stones: [[0, 10], [10, 11], [21, 11]] },
        { y: 8, h: 8, stones: [[0, 6], [6, 12], [18, 10], [28, 4]] },
        { y: 16, h: 8, stones: [[0, 11], [11, 10], [21, 11]] },
        { y: 24, h: 8, stones: [[0, 5], [5, 11], [16, 11], [27, 5]] }
    ];
    rows.forEach((row, ri) => {
        row.stones.forEach(([sx, sw], si) => {
            const tone = hash2d(si, ri, 811);
            const body = tone > 0.65 ? PAL.ROCK_LT : tone < 0.3 ? PAL.ROCK_SH : PAL.ROCK_BASE;
            const hi = tone > 0.5 ? PAL.ROCK_HI : PAL.ROCK_LT;
            const sh = PAL.ROCK_SH;
            for (let dy = 1; dy < row.h; dy++) {
                for (let dx = 1; dx < sw; dx++) {
                    // Round off corners for cobble feel
                    if ((dx === 1 || dx === sw - 1) && (dy === 1 || dy === row.h - 1)) continue;
                    let col = body;
                    if (dy === 1 || dx === 1) col = hi;
                    else if (dy === row.h - 1 || dx === sw - 1) col = sh;
                    c.px((sx + dx) % 32, (row.y + dy) % 32, col);
                }
            }
        });
    });
    if (mossy) {
        [[10, 8], [11, 8], [21, 16], [5, 24], [6, 24]].forEach(([mx, my]) => {
            c.px(mx, my, PAL.GRASS_SH);
            c.px((mx + 1) % 32, my, PAL.GRASS_BASE);
        });
    }
    return c;
}

function makeSwampTile() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, 909);
            let col = PAL.WILD_DARK;
            if (n > 0.66) col = PAL.WILD_SH;
            else if (n < 0.30) col = PAL.WILD_DEEP;
            c.px(x, y, col);
        }
    }
    // Murky green-teal swamp pool with lily pad
    c.ellipse(16, 17, 7, 5, PAL.WATER_DARK);
    c.ellipse(15, 16, 5, 3, PAL.WILD_SH);
    c.ellipse(14, 15, 3, 2, PAL.GRASS_MID);
    c.px(16, 15, PAL.WATER_DARK); // lily notch
    c.px(13, 14, PAL.GRASS_LT);
    return c;
}

function makeForestFloorTile() {
    const c = makeGrassTile(2, true, false);
    // Rich mossy undergrowth & warm fallen leaves
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, 619);
            if (n < 0.32) c.px(x, y, PAL.WILD_DARK);
            else if (n > 0.76) c.px(x, y, PAL.WILD_SH);
        }
    }
    [[6, 8, PAL.ROOF_LT], [19, 12, PAL.DIRT_BASE], [11, 23, PAL.ROOF_BASE], [25, 21, PAL.GOLD_SH]].forEach(([lx, ly, col]) => {
        c.px(lx, ly, col);
        c.px(lx + 1, ly, PAL.DIRT_DARK);
    });
    return c;
}

function makeMineFloorTile() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 4, 717);
            const n2 = periodicNoise(x, y, 32, 8, 751);
            const v = n * 0.65 + n2 * 0.35;
            let col = PAL.SLATE_DARK;
            if (v > 0.68) col = PAL.SLATE_SH;
            else if (v < 0.25) col = PAL.INK_SOFT;
            c.px(x, y, col);
        }
    }
    // Pebble & metallic glint flecks
    [[8, 9], [22, 14], [12, 25]].forEach(([px, py]) => {
        c.px(px, py, PAL.SLATE_LT);
        c.px(px + 1, py + 1, PAL.INK);
    });
    return c;
}

/**
 * Varied Ancient Dungeon Flagstones (variants 0..3 eliminate grid repetition!)
 * variant 0: clean carved warm-slate flagstones
 * variant 1: cracked & weathered flagstones with stone chips
 * variant 2: mossy ancient flagstones (emerald tufts in seams)
 * variant 3: ancient rune-inlaid flagstone (faint glowing cyan glyph)
 */
function makeDungeonFloorTile(variant = 0) {
    const c = new PxArt(32, 32);
    // Subtle dark mortar base
    c.fill(PAL.STONE_DEEP);

    // 2x2 asymmetric organic slab layout (no harsh 1x1 boxy grid!)
    const slabs = variant % 2 === 0
        ? [[0, 0, 17, 15], [17, 0, 15, 15], [0, 15, 13, 17], [13, 15, 19, 17]]
        : [[0, 0, 14, 17], [14, 0, 18, 17], [0, 17, 19, 15], [19, 17, 13, 15]];

    slabs.forEach(([sx, sy, sw, sh], idx) => {
        const tone = hash2d(idx + variant * 5, variant, 1201);
        const body = tone > 0.66 ? PAL.SLATE_BASE : tone < 0.32 ? PAL.SLATE_SH : PAL.STONE_SH;
        const hi = PAL.SLATE_LT;
        const dk = PAL.SLATE_DARK;
        for (let dy = 1; dy < sh; dy++) {
            for (let dx = 1; dx < sw; dx++) {
                let col = body;
                if (dy === 1 || dx === 1) col = hi;
                else if (dy === sh - 1 || dx === sw - 1) col = dk;
                else if (dy === 2 && dx === 2) col = hi;
                else {
                    // Subtle carved stone clouding (2x2 smooth clusters, zero salt-and-pepper)
                    const m = hash2d(Math.floor((sx + dx) / 3), Math.floor((sy + dy) / 3), 1300 + variant * 13);
                    if (m > 0.80 && dy < sh / 2) col = PAL.SLATE_BASE;
                    else if (m < 0.20 && dy > sh / 2) col = dk;
                }
                c.px(sx + dx, sy + dy, col);
            }
        }
    });

    if (variant === 1) {
        // Organic crack & loose rubble chip
        c.line(5, 4, 11, 10, PAL.STONE_DEEP);
        c.line(11, 10, 14, 9, PAL.STONE_DEEP);
        c.px(6, 4, PAL.STONE_LT);
        c.line(19, 20, 25, 26, PAL.STONE_DEEP);
        c.px(20, 20, PAL.STONE_LT);
    } else if (variant === 2) {
        // Creeping emerald dungeon moss along mortar lines
        [[16, 4], [17, 5], [17, 6], [16, 15], [17, 15], [18, 16], [13, 16], [12, 15], [13, 24], [14, 25]].forEach(([mx, my], i) => {
            c.px(mx, my, i % 3 === 0 ? PAL.WILD_LT : PAL.WILD_SH);
        });
    } else if (variant === 3) {
        // Subtle ancient carved cyan-slate rune diamond in center
        const cx = 16, cy = 16;
        c.line(cx, cy - 5, cx + 5, cy, PAL.WATER_DARK);
        c.line(cx + 5, cy, cx, cy + 5, PAL.WATER_DARK);
        c.line(cx, cy + 5, cx - 5, cy, PAL.WATER_DARK);
        c.line(cx - 5, cy, cx, cy - 5, PAL.WATER_DARK);
        c.px(cx, cy - 3, PAL.WATER_BASE);
        c.px(cx, cy + 3, PAL.WATER_BASE);
        c.px(cx - 3, cy, PAL.WATER_BASE);
        c.px(cx + 3, cy, PAL.WATER_BASE);
        c.px(cx, cy, PAL.WATER_LT);
    }
    return c;
}

function makeInteriorWoodFloor(runner = false) {
    const c = new PxArt(32, 32);
    c.woodRect(0, 0, 32, 32, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], true, 8, 91);
    if (runner) {
        // Cozy crimson & gold hearth rug accent
        c.rect(4, 4, 24, 24, PAL.RED_SH);
        c.rect(5, 5, 22, 22, PAL.RED_BASE);
        c.strokeRect(6, 6, 20, 20, PAL.GOLD_BASE);
        c.strokeRect(8, 8, 16, 16, PAL.RED_DARK);
        c.rect(13, 13, 6, 6, PAL.GOLD_HI);
        c.rect(14, 14, 4, 4, PAL.RED_SH);
    }
    return c;
}

function makeBridgeDeckTile() {
    const c = new PxArt(32, 32);
    // Vertical sunlit oak bridge planks with iron nail heads & shadow bevels
    c.woodRect(0, 0, 32, 32, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], false, 6, 77);
    // Horizontal support beams top & bottom with iron bolts
    c.rect(0, 2, 32, 3, PAL.WOOD_SH);
    c.rect(0, 2, 32, 1, PAL.WOOD_LT);
    c.rect(0, 27, 32, 3, PAL.WOOD_SH);
    c.rect(0, 29, 32, 1, PAL.WOOD_DARK);
    for (let x = 3; x < 32; x += 6) {
        c.px(x, 3, PAL.SLATE_LT);
        c.px(x, 28, PAL.SLATE_LT);
    }
    return c;
}

function makeCliffFaceTile() {
    const c = new PxArt(32, 32);
    c.fill(PAL.ROCK_SH);
    // Stratified organic limestone cliff bands (top-left sunlit, vertical striations)
    const bands = [
        [0, 6, PAL.ROCK_LT, PAL.ROCK_HI],
        [6, 14, PAL.ROCK_BASE, PAL.ROCK_LT],
        [14, 24, PAL.ROCK_SH, PAL.ROCK_BASE],
        [24, 32, PAL.ROCK_DARK, PAL.ROCK_SH]
    ];
    for (const [y0, y1, main, hi] of bands) {
        for (let y = y0; y < y1; y++) {
            for (let x = 0; x < 32; x++) {
                const wav = Math.round(Math.sin(x * 0.4 + y0) * 1.1);
                const col = (y === y0 + Math.max(0, wav)) ? hi : main;
                c.px(x, y, col);
            }
        }
    }
    // Vertical fissures & rock facets
    [7, 18, 27].forEach((fx, i) => {
        c.line(fx, 2 + i * 2, fx + (i % 2 ? 1 : -1), 30, PAL.ROCK_DARK);
        c.line(fx + 1, 3 + i * 2, fx + 1 + (i % 2 ? 1 : -1), 29, PAL.ROCK_HI);
    });
    return c;
}

function makeInteriorWallTile() {
    const c = new PxArt(32, 32);
    // Timber-framed cream plaster indoor wall with wooden wainscoting
    c.rect(0, 0, 32, 4, PAL.WOOD_DARK);
    c.rect(0, 1, 32, 2, PAL.WOOD_BASE);
    c.rect(0, 4, 32, 17, PAL.CREAM_BASE);
    c.rect(0, 4, 32, 2, PAL.CREAM_SH);
    // Vertical timber studs
    c.rect(0, 4, 3, 17, PAL.WOOD_SH);
    c.rect(1, 4, 1, 17, PAL.WOOD_LT);
    c.rect(15, 4, 3, 17, PAL.WOOD_SH);
    c.rect(16, 4, 1, 17, PAL.WOOD_LT);
    c.rect(29, 4, 3, 17, PAL.WOOD_SH);
    // Lower wainscoting planks
    c.woodRect(0, 21, 32, 11, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], false, 4, 21);
    c.rect(0, 21, 32, 1, PAL.WOOD_HI);
    c.rect(0, 31, 32, 1, PAL.WOOD_DEEP);
    return c;
}

// ============================================================================
// 2. DUAL-GRID 15-PIECE WANG16 GENERATOR (16 frames x 64x64 = 1024x64)
//    Mask bits: TL=1, TR=2, BL=4, BR=8
// ============================================================================

function buildDualGridSheet(fillTileArt, borderStyle = 'dirt') {
    const frames = [];
    for (let mask = 0; mask < 16; mask++) {
        const f = new PxArt(32, 32);
        if (mask === 0) {
            frames.push(f.scale(2));
            continue;
        }
        const tl = (mask & 1) !== 0;
        const tr = (mask & 2) !== 0;
        const bl = (mask & 4) !== 0;
        const br = (mask & 8) !== 0;

        // Clean Dual-Grid wang16 geometry: edges always meet tile borders at exact midpoint (16)
        // with smooth rounded quarter-circles so every neighbor tile joins seamlessly!
        const inside = (x, y) => {
            const u = (x + 0.5) / 32;
            const v = (y + 0.5) / 32;
            const dTL = Math.hypot(u, v);
            const dTR = Math.hypot(1 - u, v);
            const dBL = Math.hypot(u, 1 - v);
            const dBR = Math.hypot(1 - u, 1 - v);
            // Gentle wave that fades to 0 at tile borders (u=0,1 or v=0,1) to guarantee 100% seamless joins!
            const borderFade = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
            const w = borderFade * 0.03 * Math.sin((x + y) * 0.45);
            const R = 0.50;
            const count = (tl ? 1 : 0) + (tr ? 1 : 0) + (bl ? 1 : 0) + (br ? 1 : 0);
            if (count === 4) return true;
            if (count === 1) {
                if (tl) return dTL <= R + w;
                if (tr) return dTR <= R + w;
                if (bl) return dBL <= R + w;
                if (br) return dBR <= R + w;
            }
            if (count === 3) {
                if (!tl) return dTL >= R + w;
                if (!tr) return dTR >= R + w;
                if (!bl) return dBL >= R + w;
                if (!br) return dBR >= R + w;
            }
            // Count === 2 (straight edge or diagonal)
            if (tl && tr) return v <= R + w;
            if (bl && br) return v >= (1 - R) + w;
            if (tl && bl) return u <= R + w;
            if (tr && br) return u >= (1 - R) + w;
            if (tl && br) return (dTL <= R + w) || (dBR <= R + w);
            if (tr && bl) return (dTR <= R + w) || (dBL <= R + w);
            return false;
        };

        const grid = new Uint8Array(32 * 32);
        for (let y = 0; y < 32; y++) {
            for (let x = 0; x < 32; x++) {
                if (inside(x, y)) grid[y * 32 + x] = 1;
            }
        }

        const isIn = (x, y) => {
            if (x < 0 || y < 0 || x >= 32 || y >= 32) {
                const cx = x < 0 ? 0 : x >= 32 ? 31 : x;
                const cy = y < 0 ? 0 : y >= 32 ? 31 : y;
                return grid[cy * 32 + cx] === 1;
            }
            return grid[y * 32 + x] === 1;
        };

        for (let y = 0; y < 32; y++) {
            for (let x = 0; x < 32; x++) {
                if (!grid[y * 32 + x]) continue;
                const upOut = !isIn(x, y - 1);
                const up2Out = !isIn(x, y - 2);
                const dnOut = !isIn(x, y + 1);
                const lfOut = !isIn(x - 1, y);
                const rtOut = !isIn(x + 1, y);
                const isEdge = upOut || dnOut || lfOut || rtOut;

                const baseHex = fillTileArt.getHex(x, y);

                if (borderStyle === 'water') {
                    // Recessed 2.5D earthen bank + grass lip + white water foam!
                    if (upOut) {
                        f.px(x, y, PAL.GRASS_SH);
                    } else if (up2Out) {
                        f.px(x, y, (x % 3 === 0) ? PAL.DIRT_DARK : PAL.DIRT_SH);
                    } else if (!isIn(x, y - 3)) {
                        f.px(x, y, (x + y) % 2 === 0 ? PAL.WATER_FOAM : PAL.WATER_HI);
                    } else if (dnOut || lfOut || rtOut) {
                        f.px(x, y, PAL.DIRT_SH);
                    } else if (!isIn(x, y + 2) || !isIn(x - 2, y) || !isIn(x + 2, y)) {
                        f.px(x, y, PAL.WATER_HI);
                    } else {
                        f.px(x, y, baseHex);
                    }
                } else if (borderStyle === 'dirt' || borderStyle === 'forest_dirt') {
                    const edgeGrass = borderStyle === 'forest_dirt' ? PAL.WILD_SH : PAL.GRASS_SH;
                    const edgeLip = PAL.DIRT_SH;
                    if (upOut) {
                        // Subtle grass blade overhang along top border of dirt path
                        f.px(x, y, (x % 3 === 0) ? edgeGrass : edgeLip);
                    } else if (up2Out && x % 4 === 1) {
                        f.px(x, y, PAL.DIRT_SH);
                    } else if (dnOut || lfOut || rtOut) {
                        f.px(x, y, PAL.DIRT_SH);
                    } else if (isEdge) {
                        f.px(x, y, PAL.DIRT_LT);
                    } else {
                        f.px(x, y, baseHex);
                    }
                } else if (borderStyle === 'sand') {
                    if (isEdge) f.px(x, y, PAL.SAND_SH);
                    else f.px(x, y, baseHex);
                } else if (borderStyle === 'cobble') {
                    if (upOut || dnOut || lfOut || rtOut) f.px(x, y, PAL.ROCK_DARK);
                    else f.px(x, y, baseHex);
                } else {
                    f.px(x, y, baseHex);
                }
            }
        }
        frames.push(f.scale(2));
    }
    return packHorizontalStrip(frames);
}

// ============================================================================
// RUN BATCH 1
// ============================================================================

function generateAllTerrainsV2() {
    fs.mkdirSync(tilesetDir, { recursive: true });
    fs.mkdirSync(biomesDir, { recursive: true });

    const grass0 = makeGrassTile(0, false, false);
    const grass1 = makeGrassTile(1, false, false);
    const grass2 = makeGrassTile(2, false, false);
    const grass3 = makeGrassTile(3, false, false);
    const grassFlowers = makeGrassTile(0, false, true);
    const wild0 = makeGrassTile(0, true, false);
    const wild1 = makeGrassTile(1, true, false);
    const tall0 = makeTallGrassTile(0);
    const tall1 = makeTallGrassTile(1);
    const dirt = makeDirtTile(false, 42);
    const pathPebble = makeDirtTile(true, 88);
    const sand = makeSandTile();
    const mud = makeMudTile();
    const rockGround = makeRockGroundTile();
    const water0 = makeWaterTile(0, false);
    const water1 = makeWaterTile(1, false);
    const riverCurrent = makeWaterTile(0, true);
    const cobble = makeCobblestoneTile(true);
    const swamp = makeSwampTile();
    const forestFloor = makeForestFloorTile();
    const mineFloor = makeMineFloorTile();
    const dungeon0 = makeDungeonFloorTile(0);
    const dungeon1 = makeDungeonFloorTile(1);
    const dungeon2 = makeDungeonFloorTile(2);
    const dungeon3 = makeDungeonFloorTile(3);
    const interiorWood = makeInteriorWoodFloor(false);
    const interiorRunner = makeInteriorWoodFloor(true);
    const bridgeDeck = makeBridgeDeckTile();
    const cliffFace = makeCliffFaceTile();
    const interiorWall = makeInteriorWallTile();

    // Save all 24+ individual seamless biome tiles (64x64)
    const biomeFiles = {
        'grass_main_0.png': grass0,
        'grass_main_1.png': grass1,
        'grass_main_2.png': grass2,
        'grass_main_3.png': grass3,
        'grass_flowers.png': grassFlowers,
        'grass_tall_0.png': tall0,
        'grass_tall_1.png': tall1,
        'dirt.png': dirt,
        'path_pebble.png': pathPebble,
        'sand.png': sand,
        'mud.png': mud,
        'rock_ground.png': rockGround,
        'water_0.png': water0,
        'water_1.png': water1,
        'river_current.png': riverCurrent,
        'cobblestone.png': cobble,
        'swamp.png': swamp,
        'forest_floor.png': forestFloor,
        'mine_floor.png': mineFloor,
        'dungeon_floor.png': dungeon0,
        'dungeon_floor_cracked.png': dungeon1,
        'dungeon_floor_mossy.png': dungeon2,
        'dungeon_floor_rune.png': dungeon3,
        'interior_wood_floor.png': interiorWood,
        'interior_wall.png': interiorWall,
        'bridge_deck.png': bridgeDeck,
        'cliff_face.png': cliffFace
    };
    for (const [name, art] of Object.entries(biomeFiles)) {
        art.save(path.join(biomesDir, name), 2);
    }

    // 1. meadow_dirt_64.png (8 frames: 4 grass, 2 wild, 1 dirt, 1 bridge)
    const meadowSheet = packHorizontalStrip([
        grass0.scale(2), grass1.scale(2), grass2.scale(2), grass3.scale(2),
        wild0.scale(2), wild1.scale(2), dirt.scale(2), bridgeDeck.scale(2)
    ]);
    writePNG(path.join(tilesetDir, 'meadow_dirt_64.png'), meadowSheet);

    // 2. biomes_atlas_64.png (20 frames: 0..15 canonical + 16..19 extra dungeon/interior variants!)
    const biomesAtlas = packHorizontalStrip([
        grassFlowers.scale(2), // 0
        tall0.scale(2),        // 1
        pathPebble.scale(2),   // 2
        sand.scale(2),         // 3
        mud.scale(2),          // 4
        rockGround.scale(2),   // 5
        cobble.scale(2),       // 6 (ancient/village cobble)
        water0.scale(2),       // 7
        water1.scale(2),       // 8
        riverCurrent.scale(2), // 9
        cobble.scale(2),       // 10
        swamp.scale(2),        // 11
        forestFloor.scale(2),  // 12
        mineFloor.scale(2),    // 13
        dungeon0.scale(2),     // 14
        interiorWood.scale(2), // 15
        dungeon1.scale(2),     // 16 (cracked flagstone)
        dungeon2.scale(2),     // 17 (mossy flagstone)
        dungeon3.scale(2),     // 18 (runic flagstone)
        interiorRunner.scale(2)// 19 (warm hearth rug accent)
    ]);
    writePNG(path.join(tilesetDir, 'biomes_atlas_64.png'), biomesAtlas);

    // 3. All 5 Dual-Grid 15-piece wang16 transitions (1024x64)
    writePNG(path.join(tilesetDir, 'grass_dirt_dualgrid_64.png'), buildDualGridSheet(dirt, 'dirt'));
    writePNG(path.join(tilesetDir, 'water_bank_dualgrid_64.png'), buildDualGridSheet(water0, 'water'));
    writePNG(path.join(tilesetDir, 'grass_sand_dualgrid_64.png'), buildDualGridSheet(sand, 'sand'));
    writePNG(path.join(tilesetDir, 'grass_cobble_dualgrid_64.png'), buildDualGridSheet(cobble, 'cobble'));
    writePNG(path.join(tilesetDir, 'forest_dirt_dualgrid_64.png'), buildDualGridSheet(dirt, 'forest_dirt'));

    console.log(`[V2 Terrains] Generated ${Object.keys(biomeFiles).length} biome tiles + 7 compiled tileset/Dual-Grid sheets.`);
}

if (require.main === module) {
    generateAllTerrainsV2();
}

module.exports = { generateAllTerrainsV2 };
