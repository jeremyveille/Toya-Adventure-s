/**
 * scripts/v3_world/generate_terrains_v3.js
 * Studio-grade 16/32-bit pixel-art terrain overhaul (Minish Cap / Sea of Stars warmth):
 *  - Low-noise velvety meadow grass (main, sunlit light, rich shaded, micro-clover/flowers, wild, tall tufts)
 *  - Smooth warm packed-earth dirt paths (zero TV-static speckle!) with soft organic grass-blade edges
 *  - Luminous azure-turquoise water with soft caustics and 2.5D earthen/grass banks (zero polka-dots!)
 *  - Carved warm-slate sanctuary flagstones (clean, cracked, mossy, subtle etched rune — zero neon blobs!)
 *  - Warm oak bridge planks with iron bolts and top-left directional sunlight
 * Native 32x32 art upscaled 2x nearest-neighbor -> exact 64x64 tiles (2x2 crisp texels).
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
} = require('../v2_art/palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const tilesetDir = path.join(rootDir, 'assets/tilesets');
const biomesDir = path.join(tilesetDir, 'biomes');

// ============================================================================
// 1. VELVETY SEAMLESS GRASS VARIANTS (Main, Sunlit Light, Shaded, Clover, Wild)
// ============================================================================

function makeGrassTileV3(style = 'main', seed = 100) {
    const c = new PxArt(32, 32);

    // Every variant in the same biome shares the EXACT same velvety base hue + seamless wrapping periodic noise
    // (zero tile-boundary jumps AND zero cushion/waffle edge framing!)
    const palettes = {
        main:   { base: 0x67a842, lt: 0x72b349, hi: 0x9cd461, sh: 0x5c9c3c, dk: 0x437a2e },
        light:  { base: 0x67a842, lt: 0x74b54a, hi: 0xa4db67, sh: 0x5e9e3d, dk: 0x457d2f },
        dark:   { base: 0x67a842, lt: 0x70b047, hi: 0x8ec957, sh: 0x589639, dk: 0x3e732b },
        clover: { base: 0x67a842, lt: 0x72b349, hi: 0x9cd461, sh: 0x5c9c3c, dk: 0x437a2e },
        wild0:  { base: 0x4e8238, lt: 0x588f3f, hi: 0x7eb352, sh: 0x447531, dk: 0x2e5423 },
        wild1:  { base: 0x4e8238, lt: 0x568c3d, hi: 0x77ab4e, sh: 0x42702f, dk: 0x2b5021 }
    };
    const p = palettes[style] || palettes.main;

    // Seamless tileable velvety ground (subtle sunlit/shaded periodic dapples using exact same base across borders)
    const ltThresh = style === 'light' ? 0.67 : (style === 'dark' ? 0.78 : 0.73);
    const shThresh = style === 'dark' ? 0.30 : (style === 'light' ? 0.20 : 0.24);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, seed);
            const n2 = periodicNoise(x, y, 32, 6, seed + 41);
            const v = n * 0.78 + n2 * 0.22;
            let col = p.base;
            if (v > ltThresh) col = p.lt;
            else if (v < shThresh) col = p.sh;
            c.px(x, y, col);
        }
    }

    // Subtle organic grass blade accents (sparse & delicate, never repetitive grids)
    const tuftsByStyle = {
        main:   [[6, 8], [21, 14], [11, 26]],
        light:  [[14, 6], [26, 20], [5, 23]],
        dark:   [[9, 12], [24, 9], [18, 27]],
        clover: [[4, 15], [19, 8], [26, 25]],
        wild0:  [[5, 9], [17, 6], [25, 17], [10, 24]],
        wild1:  [[8, 7], [22, 11], [6, 21], [19, 26]]
    };
    const tufts = tuftsByStyle[style] || tuftsByStyle.main;
    tufts.forEach(([tx, ty], i) => {
        // Gentle crescent blade tuft (3px wide, top-left sunlit)
        c.px(tx, ty + 1, p.dk);
        c.px(tx + 1, ty + 1, p.sh);
        c.px(tx, ty, p.lt);
        c.px(tx + 1, ty - 1, (i === 0 && style !== 'dark') ? p.hi : p.lt);
        c.px(tx + 2, ty, p.sh);
        if (style === 'wild0' || style === 'wild1') {
            c.px(tx - 1, ty, p.dk);
            c.px(tx + 1, ty - 2, p.hi);
        }
    });

    // Delicate clover / tiny meadow blossoms on clover style
    if (style === 'clover') {
        const clovers = [[8, 9], [23, 18], [13, 25]];
        clovers.forEach(([cx, cy]) => {
            c.px(cx, cy, p.dk);
            c.px(cx - 1, cy - 1, p.hi);
            c.px(cx + 1, cy - 1, p.lt);
            c.px(cx, cy - 2, p.lt);
        });
        // Two tiny sunlit wildflowers
        c.px(25, 7, PAL.CREAM_HI);
        c.px(26, 7, PAL.GOLD_HI);
        c.px(25, 8, p.dk);
        c.px(6, 26, PAL.GOLD_HI);
        c.px(7, 26, PAL.CREAM_HI);
        c.px(6, 27, p.dk);
    }

    return c;
}

function makeFlowerMeadowTile() {
    const c = makeGrassTileV3('main', 100);
    const blossoms = [
        [7, 9, PAL.CREAM_HI, PAL.GOLD_BASE],
        [21, 8, PAL.GOLD_HI, PAL.ROOF_LT],
        [14, 21, PAL.RED_HI, PAL.GOLD_HI],
        [25, 23, PAL.CREAM_HI, PAL.GOLD_BASE]
    ];
    for (const [fx, fy, petal, center] of blossoms) {
        c.px(fx, fy + 2, 0x3b6e29);
        c.px(fx - 1, fy + 1, 0x4b8232);
        c.px(fx + 1, fy + 1, 0x4b8232);
        c.px(fx, fy - 1, petal);
        c.px(fx - 1, fy, petal);
        c.px(fx + 1, fy, petal);
        c.px(fx, fy + 1, petal);
        c.px(fx, fy, center);
    }
    return c;
}

function makeTallGrassTileV3(variant = 0) {
    const c = makeGrassTileV3(variant === 0 ? 'wild0' : 'wild1', 220 + variant * 31);
    const clusters = variant === 0
        ? [[5, 9], [18, 7], [26, 16], [10, 23], [22, 27]]
        : [[8, 7], [23, 10], [6, 20], [16, 18], [26, 26]];
    for (const [tx, ty] of clusters) {
        c.px(tx - 1, ty + 1, 0x294d20);
        c.px(tx, ty + 1, 0x294d20);
        c.px(tx + 1, ty + 1, 0x3b662b);
        c.px(tx - 1, ty, 0x406e2e);
        c.px(tx, ty, 0x67a842);
        c.px(tx + 1, ty, 0x4e8238);
        c.px(tx - 1, ty - 1, 0x67a842);
        c.px(tx, ty - 2, 0x8bc454);
        c.px(tx + 2, ty - 1, 0x5c9441);
    }
    return c;
}

// ============================================================================
// 2. LOW-NOISE WARM PACKED-EARTH DIRT PATHS (ZERO SPECKLE!)
// ============================================================================

function makeDirtTileV3(pebbled = false, seed = 42) {
    const c = new PxArt(32, 32);
    // Warm, calm ochre-terracotta earth (tight tonal range so characters & props pop!)
    const D_HI   = 0xdfc08e;
    const D_LT   = 0xd1ad77;
    const D_BASE = 0xc29963;
    const D_SH   = 0xb08652;
    const D_DARK = 0x8f683d;

    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, seed);
            const n2 = periodicNoise(x, y, 32, 6, seed + 37);
            const v = n * 0.78 + n2 * 0.22;
            let col = D_BASE;
            if (v > 0.68) col = D_LT;
            else if (v < 0.27) col = D_SH;
            c.px(x, y, col);
        }
    }

    // Subtle soft worn foot-tracks / gentle earth patches (never noisy!)
    const pebbles = pebbled
        ? [[6, 7], [20, 9], [26, 18], [11, 21], [22, 27]]
        : [[9, 10], [23, 21]];
    for (const [px, py] of pebbles) {
        c.px(px, py, D_HI);
        c.px(px + 1, py, D_LT);
        c.px(px, py + 1, D_SH);
        c.px(px + 1, py + 1, D_DARK);
    }
    return c;
}

function makeSandTileV3() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const wave = Math.sin((x / 32) * Math.PI * 2 + Math.sin((y / 32) * Math.PI * 2) * 1.1);
            const n = periodicNoise(x, y, 32, 3, 303);
            const v = wave * 0.30 + (n - 0.5) * 0.75;
            let col = PAL.SAND_BASE;
            if (v > 0.26) col = PAL.SAND_HI;
            else if (v < -0.26) col = PAL.SAND_SH;
            c.px(x, y, col);
        }
    }
    [[8, 11], [22, 23]].forEach(([sx, sy]) => {
        c.px(sx, sy, PAL.CREAM_HI);
        c.px(sx + 1, sy + 1, PAL.SAND_SH);
    });
    return c;
}

function makeMudTileV3() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, 412);
            let col = 0x7a5434;
            if (n > 0.67) col = 0x8f6640;
            else if (n < 0.28) col = 0x614026;
            c.px(x, y, col);
        }
    }
    c.ellipse(15, 16, 5, 3, 0x3b6378);
    c.ellipse(14, 15, 3, 2, 0x5288a3);
    c.px(13, 14, 0x9bdbf0);
    return c;
}

function makeRockGroundTileV3() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, 515);
            let col = PAL.ROCK_BASE;
            if (n > 0.68) col = PAL.ROCK_LT;
            else if (n < 0.28) col = PAL.ROCK_SH;
            c.px(x, y, col);
        }
    }
    c.line(5, 11, 14, 10, PAL.ROCK_DARK);
    c.line(5, 10, 13, 9, PAL.ROCK_HI);
    c.line(18, 23, 27, 22, PAL.ROCK_DARK);
    c.line(19, 22, 26, 21, PAL.ROCK_HI);
    return c;
}

// ============================================================================
// 3. LUMINOUS TURQUOISE-AZURE WATER (ZERO POLKA-DOTS!)
// ============================================================================

function makeWaterTileV3(frame = 0, current = false) {
    const c = new PxArt(32, 32);
    const shiftX = frame * 6;
    const W_DEEP = 0x206896;
    const W_BASE = 0x2d84b8;
    const W_LT   = 0x45a3d1;
    const W_HI   = 0x7ccce8;
    const W_FOAM = 0xc9f2fc;

    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const sx = (x + shiftX) % 32;
            // Calm glassy horizontal flowing current bands (zero spots/polka-dots!)
            const bend = Math.sin((sx / 32) * Math.PI * 2) * 1.6;
            const band = Math.sin(((y + bend) / 32) * Math.PI * 6);
            const n = (periodicNoise(sx, y, 32, 3, current ? 733 : 701) - 0.5) * 0.35;
            const v = band * 0.55 + n;
            let col = W_BASE;
            if (v > 0.36) col = W_LT;
            else if (v < -0.38) col = W_DEEP;
            c.px(x, y, col);
        }
    }

    // Soft staggered sunlit shimmer ripples (Minish Cap / Sea of Stars style)
    const ripples = current
        ? [[(2 + shiftX) % 32, 7, 6], [(18 + shiftX) % 32, 15, 7], [(8 + shiftX) % 32, 24, 6]]
        : [[(5 + shiftX) % 32, 9, 5], [(19 + shiftX) % 32, 21, 5]];
    for (const [rx, ry, len] of ripples) {
        for (let i = 0; i < len; i++) {
            const xx = (rx + i) % 32;
            const col = (i === 1 || i === 2) ? W_FOAM : (i === 0 || i === len - 1 ? W_LT : W_HI);
            c.px(xx, ry, col);
            if (i > 0 && i < len - 1) c.px(xx, (ry + 1) % 32, W_DEEP);
        }
    }
    return c;
}

function makeCobblestoneTileV3(mossy = true) {
    const c = new PxArt(32, 32);
    c.fill(PAL.ROCK_DARK);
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
            for (let dy = 1; dy < row.h; dy++) {
                for (let dx = 1; dx < sw; dx++) {
                    if ((dx === 1 || dx === sw - 1) && (dy === 1 || dy === row.h - 1)) continue;
                    let col = body;
                    if (dy === 1 || dx === 1) col = hi;
                    else if (dy === row.h - 1 || dx === sw - 1) col = PAL.ROCK_SH;
                    c.px((sx + dx) % 32, (row.y + dy) % 32, col);
                }
            }
        });
    });
    if (mossy) {
        [[10, 8], [21, 16], [5, 24]].forEach(([mx, my]) => {
            c.px(mx, my, 0x4b8232);
            c.px((mx + 1) % 32, my, 0x67a842);
        });
    }
    return c;
}

function makeSwampTileV3() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, 909);
            let col = PAL.WILD_DARK;
            if (n > 0.66) col = PAL.WILD_SH;
            else if (n < 0.30) col = PAL.WILD_DEEP;
            c.px(x, y, col);
        }
    }
    c.ellipse(16, 17, 7, 5, PAL.WATER_DARK);
    c.ellipse(15, 16, 5, 3, PAL.WILD_SH);
    c.ellipse(14, 15, 3, 2, PAL.GRASS_MID);
    c.px(16, 15, PAL.WATER_DARK);
    c.px(13, 14, PAL.GRASS_LT);
    return c;
}

function makeForestFloorTileV3() {
    const c = makeGrassTileV3('wild1', 619);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, 629);
            if (n < 0.30) c.px(x, y, 0x355c27);
            else if (n > 0.74) c.px(x, y, 0x528238);
        }
    }
    [[7, 9, 0xb86f3b], [20, 14, 0xa37141], [12, 24, 0xc78946]].forEach(([lx, ly, col]) => {
        c.px(lx, ly, col);
        c.px(lx + 1, ly, 0x6b4226);
    });
    return c;
}

function makeMineFloorTileV3() {
    const c = new PxArt(32, 32);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = periodicNoise(x, y, 32, 3, 717);
            let col = PAL.SLATE_DARK;
            if (n > 0.68) col = PAL.SLATE_SH;
            else if (n < 0.26) col = PAL.INK_SOFT;
            c.px(x, y, col);
        }
    }
    [[8, 9], [22, 14], [12, 25]].forEach(([px, py]) => {
        c.px(px, py, PAL.SLATE_LT);
        c.px(px + 1, py + 1, PAL.INK);
    });
    return c;
}

// ============================================================================
// 4. REFINED ANCIENT SANCTUARY FLAGSTONES (Clean, Cracked, Subtle Moss, Carved Rune)
// ============================================================================

function makeDungeonFloorTileV3(variant = 0) {
    const c = new PxArt(32, 32);
    const M_MORTAR = 0x242a38;
    const S_DARK   = 0x363f52;
    const S_SH     = 0x455066;
    const S_BASE   = 0x546178;
    const S_LT     = 0x6b7a94;
    const S_HI     = 0x8393ad;

    c.fill(M_MORTAR);
    const slabs = variant % 2 === 0
        ? [[0, 0, 17, 15], [17, 0, 15, 15], [0, 15, 13, 17], [13, 15, 19, 17]]
        : [[0, 0, 14, 17], [14, 0, 18, 17], [0, 17, 19, 15], [19, 17, 13, 15]];

    slabs.forEach(([sx, sy, sw, sh], idx) => {
        const tone = hash2d(idx + variant * 5, variant, 1201);
        const body = tone > 0.65 ? S_BASE : tone < 0.30 ? S_DARK : S_SH;
        for (let dy = 1; dy < sh; dy++) {
            for (let dx = 1; dx < sw; dx++) {
                let col = body;
                if (dy === 1 || dx === 1) col = S_LT;
                else if (dy === sh - 1 || dx === sw - 1) col = S_DARK;
                else if (dy === 2 && dx === 2) col = S_HI;
                else {
                    const n = periodicNoise(sx + dx, sy + dy, 32, 4, 1300 + variant * 17);
                    if (n > 0.72) col = S_BASE;
                    else if (n < 0.24) col = S_DARK;
                }
                c.px(sx + dx, sy + dy, col);
            }
        }
    });

    if (variant === 1) {
        // Fine hairline fracture (subtle, not noisy!)
        c.line(5, 5, 10, 9, M_MORTAR);
        c.line(10, 9, 12, 8, M_MORTAR);
        c.px(6, 5, S_LT);
        c.line(20, 21, 25, 25, M_MORTAR);
        c.px(21, 21, S_LT);
    } else if (variant === 2) {
        // Subtle dark-emerald damp moss creeping ONLY along mortar lines (no neon blotches!)
        [[16, 4], [17, 5], [17, 15], [18, 15], [13, 16], [13, 22], [14, 23]].forEach(([mx, my], i) => {
            c.px(mx, my, i % 2 === 0 ? 0x3b6938 : 0x2d522e);
        });
    } else if (variant === 3) {
        // Understated carved runic diamond etched INTO the flagstone (glows gently without looking pasted!)
        const cx = 16, cy = 16;
        c.line(cx, cy - 5, cx + 5, cy, M_MORTAR);
        c.line(cx + 5, cy, cx, cy + 5, M_MORTAR);
        c.line(cx, cy + 5, cx - 5, cy, M_MORTAR);
        c.line(cx - 5, cy, cx, cy - 5, M_MORTAR);
        c.px(cx, cy - 3, 0x3d82a3);
        c.px(cx, cy + 3, 0x3d82a3);
        c.px(cx - 3, cy, 0x3d82a3);
        c.px(cx + 3, cy, 0x3d82a3);
        c.px(cx, cy, 0x7ccce8);
    }
    return c;
}

function makeInteriorWoodFloorV3(runner = false) {
    const c = new PxArt(32, 32);
    c.woodRect(0, 0, 32, 32, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], true, 8, 91);
    if (runner) {
        c.rect(4, 4, 24, 24, PAL.RED_SH);
        c.rect(5, 5, 22, 22, PAL.RED_BASE);
        c.strokeRect(6, 6, 20, 20, PAL.GOLD_BASE);
        c.strokeRect(8, 8, 16, 16, PAL.RED_DARK);
        c.rect(13, 13, 6, 6, PAL.GOLD_HI);
        c.rect(14, 14, 4, 4, PAL.RED_SH);
    }
    return c;
}

function makeBridgeDeckTileV3() {
    const c = new PxArt(32, 32);
    // Warm sunlit horizontal/vertical oak planks with gentle grain variation (no repetitive blotches!)
    c.woodRect(0, 0, 32, 32, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], true, 8, 77);
    // Side vertical runner beams with iron rivets
    c.rect(2, 0, 3, 32, PAL.WOOD_SH);
    c.rect(2, 0, 1, 32, PAL.WOOD_LT);
    c.rect(27, 0, 3, 32, PAL.WOOD_SH);
    c.rect(29, 0, 1, 32, PAL.WOOD_DARK);
    for (let y = 3; y < 32; y += 8) {
        c.px(3, y, PAL.SLATE_LT);
        c.px(28, y, PAL.SLATE_LT);
    }
    return c;
}

function makeInteriorWallTileV3() {
    const c = new PxArt(32, 32);
    c.rect(0, 0, 32, 4, PAL.WOOD_DARK);
    c.rect(0, 1, 32, 2, PAL.WOOD_BASE);
    c.rect(0, 4, 32, 17, PAL.CREAM_BASE);
    c.rect(0, 4, 32, 2, PAL.CREAM_SH);
    c.rect(0, 4, 3, 17, PAL.WOOD_SH);
    c.rect(1, 4, 1, 17, PAL.WOOD_LT);
    c.rect(15, 4, 3, 17, PAL.WOOD_SH);
    c.rect(16, 4, 1, 17, PAL.WOOD_LT);
    c.rect(29, 4, 3, 17, PAL.WOOD_SH);
    c.woodRect(0, 21, 32, 11, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], false, 4, 21);
    c.rect(0, 21, 32, 1, PAL.WOOD_HI);
    c.rect(0, 31, 32, 1, PAL.WOOD_DEEP);
    return c;
}

// ============================================================================
// 5. DUAL-GRID 15-PIECE WANG16 GENERATOR (Smooth Organic Edges!)
// ============================================================================

function buildDualGridSheetV3(fillTileArt, borderStyle = 'dirt') {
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

        const inside = (x, y) => {
            const u = (x + 0.5) / 32;
            const v = (y + 0.5) / 32;
            const dTL = Math.hypot(u, v);
            const dTR = Math.hypot(1 - u, v);
            const dBL = Math.hypot(u, 1 - v);
            const dBR = Math.hypot(1 - u, 1 - v);
            // Smooth natural meander fading to 0 at tile edges -> 100% seamless joins!
            const borderFade = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
            const w = borderFade * 0.038 * Math.sin((x + y) * 0.42);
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
                const upOut  = !isIn(x, y - 1);
                const up2Out = !isIn(x, y - 2);
                const up3Out = !isIn(x, y - 3);
                const dnOut  = !isIn(x, y + 1);
                const lfOut  = !isIn(x - 1, y);
                const rtOut  = !isIn(x + 1, y);
                const isEdge = upOut || dnOut || lfOut || rtOut;

                const baseHex = fillTileArt.getHex(x, y);

                if (borderStyle === 'water') {
                    // Clean 2.5D recessed bank: mossy grass lip -> warm earth bank -> luminous shallow foam
                    if (upOut) {
                        f.px(x, y, 0x4b8232);
                    } else if (up2Out) {
                        f.px(x, y, (x % 3 === 0) ? 0x7d5836 : 0x9c7248);
                    } else if (up3Out) {
                        f.px(x, y, (x % 2 === 0) ? 0xc9f2fc : 0x7ccce8);
                    } else if (dnOut || lfOut || rtOut) {
                        f.px(x, y, 0x8f683d);
                    } else if (!isIn(x, y + 2) || !isIn(x - 2, y) || !isIn(x + 2, y)) {
                        f.px(x, y, 0x7ccce8);
                    } else {
                        f.px(x, y, baseHex);
                    }
                } else if (borderStyle === 'dirt' || borderStyle === 'forest_dirt') {
                    // Soft organic grass-to-earth blend (gentle warm lip, subtle grass blades)
                    const edgeGrass = borderStyle === 'forest_dirt' ? 0x406e2e : 0x589639;
                    const edgeDirt = 0xa67c4b;
                    const softLip = 0xb58b57;
                    if (upOut) {
                        f.px(x, y, (x % 3 === 0) ? edgeGrass : edgeDirt);
                    } else if (up2Out && x % 4 === 1) {
                        f.px(x, y, softLip);
                    } else if (dnOut || lfOut || rtOut) {
                        f.px(x, y, (x + y) % 4 === 0 ? edgeGrass : edgeDirt);
                    } else if (isEdge) {
                        f.px(x, y, softLip);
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

function generateTerrainsV3() {
    fs.mkdirSync(tilesetDir, { recursive: true });
    fs.mkdirSync(biomesDir, { recursive: true });

    const grass0 = makeGrassTileV3('main', 100);
    const grass1 = makeGrassTileV3('light', 100);
    const grass2 = makeGrassTileV3('dark', 100);
    const grass3 = makeGrassTileV3('clover', 100);
    const grassFlowers = makeFlowerMeadowTile();
    const wild0 = makeGrassTileV3('wild0', 500);
    const wild1 = makeGrassTileV3('wild1', 500);
    const tall0 = makeTallGrassTileV3(0);
    const tall1 = makeTallGrassTileV3(1);
    const dirt = makeDirtTileV3(false, 42);
    const pathPebble = makeDirtTileV3(true, 88);
    const sand = makeSandTileV3();
    const mud = makeMudTileV3();
    const rockGround = makeRockGroundTileV3();
    const water0 = makeWaterTileV3(0, false);
    const water1 = makeWaterTileV3(1, false);
    const riverCurrent = makeWaterTileV3(0, true);
    const cobble = makeCobblestoneTileV3(true);
    const swamp = makeSwampTileV3();
    const forestFloor = makeForestFloorTileV3();
    const mineFloor = makeMineFloorTileV3();
    const dungeon0 = makeDungeonFloorTileV3(0);
    const dungeon1 = makeDungeonFloorTileV3(1);
    const dungeon2 = makeDungeonFloorTileV3(2);
    const dungeon3 = makeDungeonFloorTileV3(3);
    const interiorWood = makeInteriorWoodFloorV3(false);
    const interiorRunner = makeInteriorWoodFloorV3(true);
    const bridgeDeck = makeBridgeDeckTileV3();
    const interiorWall = makeInteriorWallTileV3();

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
        'bridge_deck.png': bridgeDeck
    };
    for (const [name, art] of Object.entries(biomeFiles)) {
        art.save(path.join(biomesDir, name), 2);
    }

    // 1. meadow_dirt_64.png (8 frames: 0=main, 1=light, 2=dark, 3=clover, 4=wild0, 5=wild1, 6=dirt, 7=bridge)
    writePNG(path.join(tilesetDir, 'meadow_dirt_64.png'), packHorizontalStrip([
        grass0.scale(2), grass1.scale(2), grass2.scale(2), grass3.scale(2),
        wild0.scale(2), wild1.scale(2), dirt.scale(2), bridgeDeck.scale(2)
    ]));

    // 2. biomes_atlas_64.png (20 frames)
    writePNG(path.join(tilesetDir, 'biomes_atlas_64.png'), packHorizontalStrip([
        grassFlowers.scale(2), // 0
        tall0.scale(2),        // 1
        pathPebble.scale(2),   // 2
        sand.scale(2),         // 3
        mud.scale(2),          // 4
        rockGround.scale(2),   // 5
        cobble.scale(2),       // 6
        water0.scale(2),       // 7
        water1.scale(2),       // 8
        riverCurrent.scale(2), // 9
        cobble.scale(2),       // 10
        swamp.scale(2),        // 11
        forestFloor.scale(2),  // 12
        mineFloor.scale(2),    // 13
        dungeon0.scale(2),     // 14
        interiorWood.scale(2), // 15
        dungeon1.scale(2),     // 16
        dungeon2.scale(2),     // 17
        dungeon3.scale(2),     // 18
        interiorRunner.scale(2)// 19
    ]));

    // 3. All 5 Dual-Grid 15-piece wang16 transitions (1024x64)
    writePNG(path.join(tilesetDir, 'grass_dirt_dualgrid_64.png'), buildDualGridSheetV3(dirt, 'dirt'));
    writePNG(path.join(tilesetDir, 'water_bank_dualgrid_64.png'), buildDualGridSheetV3(water0, 'water'));
    writePNG(path.join(tilesetDir, 'grass_sand_dualgrid_64.png'), buildDualGridSheetV3(sand, 'sand'));
    writePNG(path.join(tilesetDir, 'grass_cobble_dualgrid_64.png'), buildDualGridSheetV3(cobble, 'cobble'));
    writePNG(path.join(tilesetDir, 'forest_dirt_dualgrid_64.png'), buildDualGridSheetV3(dirt, 'forest_dirt'));

    console.log(`[V3 Terrains] Generated ${Object.keys(biomeFiles).length} biome tiles + 7 compiled tileset/Dual-Grid sheets.`);
}

if (require.main === module) {
    generateTerrainsV3();
}

module.exports = { generateTerrainsV3 };
