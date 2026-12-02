/**
 * scripts/v2_art/v2_vegetation_resources.js
 * Batch 2: Complete V2 Vegetation (21 sprites + shadows + canopy wall) &
 * All 10 Harvestable 4-State Resource Node Spritesheets (256x64).
 * Zero white canopy holes, zero isometric dirt slabs, crisp 16/32-bit Minish Cap craft.
 */

const fs = require('fs');
const path = require('path');
const {
    PAL,
    PxArt,
    hash2d,
    packHorizontalStrip,
    writePNG,
    saveContactSheet
} = require('./palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const propsDir = path.join(rootDir, 'assets/props');
const vegDir = path.join(propsDir, 'vegetation');
const resDir = path.join(propsDir, 'resources');

const GREEN_RAMP = [PAL.GRASS_HI, PAL.GRASS_LT, PAL.GRASS_BASE, PAL.GRASS_SH, PAL.GRASS_DARK];
const WILD_RAMP  = [PAL.WILD_HI, PAL.WILD_LT, PAL.WILD_BASE, PAL.WILD_SH, PAL.WILD_DARK];
const GOLD_LEAF_RAMP = [PAL.GOLD_HI, PAL.GRASS_HI, PAL.GRASS_LT, PAL.GRASS_BASE, PAL.GRASS_SH];

// ============================================================================
// 1. TREES (NO WHITE HOLES, LAYERED FOLIAGE DOMES, TEXTURED TRUNKS)
// ============================================================================

function drawTrunkAndRoots(c, cx, baseY, trunkW, trunkH, barkRamp = [PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK]) {
    const [hi, base, sh, dk] = barkRamp;
    const topY = baseY - trunkH;
    // Trunk shaft with slight taper
    for (let y = topY; y <= baseY; y++) {
        const t = (y - topY) / Math.max(1, trunkH);
        const halfW = trunkW * (0.45 + 0.22 * t * t);
        for (let x = Math.floor(cx - halfW); x <= Math.ceil(cx + halfW); x++) {
            const nx = (x - cx) / Math.max(1, halfW);
            let col = base;
            if (nx < -0.45) col = hi;
            else if (nx > 0.35) col = dk;
            else if (nx > 0.05) col = sh;
            // Vertical bark ridges
            if ((Math.abs(x - cx) % 3 === 1) && y % 4 !== 0 && nx > -0.3 && nx < 0.35) col = sh;
            c.px(x, y, col);
        }
    }
    // Spreading roots gripping the ground
    const roots = [
        [cx - trunkW * 0.5, baseY - 2, cx - trunkW * 1.15, baseY + 2],
        [cx + trunkW * 0.5, baseY - 2, cx + trunkW * 1.15, baseY + 2],
        [cx - trunkW * 0.25, baseY - 1, cx - trunkW * 0.55, baseY + 3],
        [cx + trunkW * 0.25, baseY - 1, cx + trunkW * 0.55, baseY + 3]
    ];
    for (const [x0, y0, x1, y1] of roots) {
        c.thickLine(x0, y0, x1, y1, 1.3, x1 < cx ? base : dk);
        c.line(x0, y0 - 1, x1, y1 - 1, x1 < cx ? hi : sh);
    }
}

function makeOakTree(variant = 0) {
    // Native 64x80 -> 128x160
    const c = new PxArt(64, 80);
    const ramp = variant === 1 ? GOLD_LEAF_RAMP : variant === 2 ? WILD_RAMP : GREEN_RAMP;
    const underShadow = variant === 2 ? PAL.WILD_DEEP : PAL.GRASS_DEEP;

    // 1. Trunk anchored near bottom (baseY = 72 -> 144/160 = 0.90..0.95)
    drawTrunkAndRoots(c, 32, 72, 11, 28);

    // Cast shadow from canopy onto top of trunk (2.5D depth!)
    c.rect(26, 48, 12, 4, PAL.WOOD_DARK);
    c.rect(27, 52, 10, 2, PAL.WOOD_SH);

    // 2. Deep canopy under-shadow bowl (guarantees ZERO gaps between trunk & crown!)
    c.ellipse(32, 42, 23, 14, underShadow);
    c.ellipse(22, 45, 13, 9, ramp[4]);
    c.ellipse(42, 45, 13, 9, underShadow);

    // 3. Layered sunlit Minish Cap leaf-dome puffs (back -> mid -> front -> crown)
    const puffs = variant === 1
        ? [
            [17, 37, 13, 12], [47, 38, 13, 11],
            [24, 24, 14, 13], [41, 25, 13, 12],
            [32, 17, 13, 12], [22, 34, 12, 11],
            [41, 35, 12, 10], [32, 31, 14, 12]
        ]
        : [
            [16, 38, 13, 12], [48, 39, 13, 11],
            [23, 25, 14, 13], [42, 26, 13, 12],
            [32, 16, 14, 12], [23, 36, 12, 11],
            [41, 37, 12, 11], [32, 32, 14, 12]
        ];
    puffs.forEach(([px, py, rx, ry], i) => {
        c.foliagePuff(px, py, rx, ry, ramp, 31 + variant * 19 + i * 7);
    });

    // Subtle hanging leaf tips along canopy bottom edge
    for (let x = 14; x <= 50; x += 4) {
        const y = 47 + ((x * 7) % 3);
        c.px(x, y, ramp[4]);
        c.px(x + 1, y, ramp[3]);
    }

    // Extra blossom specks on variant 1
    if (variant === 1) {
        [[22, 21], [35, 15], [44, 29], [28, 34], [18, 36]].forEach(([fx, fy]) => {
            c.px(fx, fy, PAL.CREAM_HI);
            c.px(fx + 1, fy, PAL.GOLD_HI);
        });
    }

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeSmallTree(flowering = false) {
    // Native 32x48 -> 64x96
    const c = new PxArt(32, 48);
    drawTrunkAndRoots(c, 16, 43, 5, 16);
    c.ellipse(16, 26, 11, 7, PAL.GRASS_DEEP);
    const puffs = [
        [10, 24, 7, 7], [22, 24, 7, 7],
        [13, 16, 7, 7], [19, 17, 7, 6],
        [16, 12, 7, 6], [16, 21, 8, 7]
    ];
    puffs.forEach(([px, py, rx, ry], i) => {
        c.foliagePuff(px, py, rx, ry, GREEN_RAMP, 80 + i * 11 + (flowering ? 100 : 0));
    });
    if (flowering) {
        [[11, 16], [17, 11], [21, 21], [14, 24]].forEach(([fx, fy]) => {
            c.px(fx, fy, PAL.RED_HI);
            c.px(fx + 1, fy, PAL.CREAM_HI);
        });
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makePineTree(variant = 0) {
    // Native 48x72 -> 96x144
    const c = new PxArt(48, 72);
    const ramp = variant === 1
        ? [PAL.GRASS_LT, PAL.WILD_HI, PAL.WILD_BASE, PAL.WILD_SH, PAL.WILD_DARK]
        : WILD_RAMP;
    drawTrunkAndRoots(c, 24, 67, 7, 16, [PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK, PAL.WOOD_DEEP]);

    // 4 overlapping tiered conical pine boughs (bottom to top)
    const tiers = [
        { yTop: 34, yBot: 56, halfW: 19 },
        { yTop: 22, yBot: 43, halfW: 16 },
        { yTop: 12, yBot: 31, halfW: 12 },
        { yTop: 4,  yBot: 20, halfW: 8 }
    ];
    tiers.forEach((tier, ti) => {
        for (let y = tier.yTop; y <= tier.yBot; y++) {
            const t = (y - tier.yTop) / Math.max(1, tier.yBot - tier.yTop);
            const hw = Math.max(1, tier.halfW * t);
            for (let x = Math.floor(24 - hw); x <= Math.ceil(24 + hw); x++) {
                // Scalloped hanging pine tips along bottom of each tier
                const distBot = tier.yBot - y;
                const scallop = Math.abs(((x - 24) % 5)) === 2 ? 1 : 0;
                if (distBot === 0 && scallop === 0 && Math.abs(x - 24) < hw - 1) continue;
                const nx = (x - 24) / Math.max(1, hw);
                const light = -nx * 0.65 - (t - 0.5) * 0.55 + (ti * 0.08);
                let col = ramp[2];
                if (light > 0.52) col = ramp[0];
                else if (light > 0.22) col = ramp[1];
                else if (light > -0.18) col = ramp[2];
                else if (light > -0.45) col = ramp[3];
                else col = ramp[4];
                if (distBot <= 1) col = ramp[4];
                c.px(x, y, col);
            }
        }
    });
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeDeadTree() {
    // Native 48x64 -> 96x128
    const c = new PxArt(48, 64);
    const deadBark = [PAL.ROCK_LT, PAL.ROCK_BASE, PAL.ROCK_SH, PAL.WOOD_DARK];
    drawTrunkAndRoots(c, 24, 59, 8, 28, deadBark);
    // Gnarled reaching bare branches
    const branches = [
        [23, 36, 11, 22, 2.2], [11, 22, 6, 14, 1.3], [14, 26, 15, 16, 1.1],
        [25, 34, 37, 20, 2.0], [37, 20, 42, 12, 1.2], [32, 26, 36, 13, 1.1],
        [24, 32, 22, 14, 1.7], [22, 14, 18, 8, 1.0], [23, 18, 28, 10, 1.0]
    ];
    for (const [x0, y0, x1, y1, r] of branches) {
        c.thickLine(x0, y0, x1, y1, r, PAL.ROCK_SH);
        c.line(x0 - 1, y0 - 1, x1 - 1, y1 - 1, PAL.ROCK_LT);
    }
    // Little orange shelf fungus on trunk
    c.ellipse(27, 46, 3, 1.5, PAL.ROOF_LT);
    c.px(26, 45, PAL.GOLD_HI);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeHarvestableTree() {
    // Native 48x64 -> 96x128 (distinct warm birch-oak with timber mark)
    const c = new PxArt(48, 64);
    drawTrunkAndRoots(c, 24, 59, 8, 24, [PAL.CREAM_BASE, PAL.CREAM_SH, PAL.ROCK_BASE, PAL.WOOD_SH]);
    // Dark birch bark horizontal dashes
    [[22, 42], [25, 46], [21, 50], [26, 53]].forEach(([bx, by]) => {
        c.rect(bx, by, 3, 1, PAL.WOOD_DARK);
    });
    // Axe chop notch hint
    c.rect(20, 49, 3, 2, PAL.GOLD_HI);
    c.ellipse(24, 32, 17, 11, PAL.GRASS_DEEP);
    [[14, 28, 10, 9], [34, 28, 10, 9], [20, 19, 10, 9], [29, 20, 9, 9], [24, 14, 10, 8], [24, 26, 11, 9]].forEach(([px, py, rx, ry], i) => {
        c.foliagePuff(px, py, rx, ry, GOLD_LEAF_RAMP, 140 + i * 9);
    });
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeCanopyWall() {
    // Exact manifest dimensions: 564x138 (native 282x69 scaled 2x!)
    const c = new PxArt(282, 69);
    // Solid deep forest backing so zero sky/white pokes through
    c.rect(4, 18, 274, 46, PAL.WILD_DEEP);
    // Row of trunks across bottom
    for (let x = 18; x < 270; x += 28) {
        drawTrunkAndRoots(c, x, 65, 8, 20, [PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK, PAL.WOOD_DEEP]);
    }
    // Lush rolling canopy domes along entire span
    for (let x = 16; x <= 266; x += 22) {
        const yOff = (x % 44 === 16) ? 0 : 4;
        const ramp = ((x / 22) % 3 === 0) ? WILD_RAMP : GREEN_RAMP;
        c.foliagePuff(x, 38 + yOff, 17, 15, ramp, 200 + x);
        c.foliagePuff(x + 8, 22 + (yOff % 3), 16, 14, ramp, 300 + x);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// 2. BUSHES, FLOWERS, MUSHROOMS, STUMPS, ROCKS & SHADOWS
// ============================================================================

function makeBush(withBerries = false) {
    const c = new PxArt(32, 32);
    c.ellipse(16, 22, 11, 7, PAL.GRASS_DEEP);
    [[11, 19, 7, 6], [21, 19, 7, 6], [16, 15, 8, 7], [16, 20, 8, 6]].forEach(([px, py, rx, ry], i) => {
        c.foliagePuff(px, py, rx, ry, withBerries ? WILD_RAMP : GREEN_RAMP, 410 + i * 13);
    });
    if (withBerries) {
        [[11, 17], [16, 14], [21, 18], [14, 21], [19, 22]].forEach(([bx, by]) => {
            c.rect(bx, by, 2, 2, PAL.RED_BASE);
            c.px(bx, by, PAL.RED_HI);
            c.px(bx + 1, by + 1, PAL.RED_DARK);
        });
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeFern() {
    const c = new PxArt(32, 32);
    const fronds = [
        [16, 24, 6, 14], [16, 24, 26, 14],
        [16, 24, 9, 8],  [16, 24, 23, 8],
        [16, 24, 16, 6], [16, 24, 7, 22], [16, 24, 25, 22]
    ];
    for (const [x0, y0, x1, y1] of fronds) {
        c.thickLine(x0, y0, x1, y1, 1.4, PAL.WILD_SH);
        c.line(x0, y0 - 1, x1, y1 - 1, PAL.GRASS_LT);
        c.px(x1, y1, PAL.GRASS_HI);
    }
    c.ellipse(16, 24, 3, 2, PAL.WILD_DARK);
    c.outline(PAL.INK, PAL.GRASS_DARK);
    return c;
}

function makeHerbPatch(rare = false) {
    const c = new PxArt(32, 32);
    const leafRamp = rare ? [PAL.WATER_HI, PAL.WATER_LT, PAL.GRASS_LT, PAL.WILD_SH] : [PAL.GRASS_HI, PAL.GRASS_LT, PAL.GRASS_BASE, PAL.GRASS_SH];
    const stems = [[10, 24, 7, 13], [14, 25, 13, 11], [18, 25, 20, 12], [22, 24, 25, 14], [16, 25, 16, 9]];
    for (const [x0, y0, x1, y1] of stems) {
        c.thickLine(x0, y0, x1, y1, 1.3, leafRamp[3]);
        c.line(x0, y0 - 1, x1, y1 - 1, leafRamp[1]);
        // Blossom tip
        const bCol = rare ? PAL.MAGIC_HI : PAL.GOLD_HI;
        const bCore = rare ? PAL.WATER_FOAM : PAL.CREAM_HI;
        c.ellipse(x1, y1, 2, 2, bCol);
        c.px(x1, y1, bCore);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeFlowerPatch(wildStyle = false) {
    const c = new PxArt(32, 32);
    // Leafy cushion base
    c.foliagePuff(16, 22, 10, 5, GREEN_RAMP, wildStyle ? 555 : 512);
    const flowers = wildStyle
        ? [[10, 17, PAL.BLUE_HI, PAL.GOLD_HI], [16, 13, PAL.MAGIC_HI, PAL.GOLD_WHITE], [22, 16, PAL.BLUE_HI, PAL.GOLD_HI], [14, 20, PAL.GOLD_HI, PAL.ROOF_LT], [20, 21, PAL.CREAM_HI, PAL.GOLD_BASE]]
        : [[10, 16, PAL.CREAM_HI, PAL.GOLD_BASE], [16, 13, PAL.RED_HI, PAL.GOLD_HI], [22, 17, PAL.GOLD_HI, PAL.ROOF_LT], [13, 21, PAL.CREAM_HI, PAL.GOLD_BASE], [19, 20, PAL.RED_HI, PAL.GOLD_HI]];
    for (const [fx, fy, petal, center] of flowers) {
        c.line(fx, fy + 1, fx, fy + 4, PAL.GRASS_SH);
        c.px(fx, fy - 2, petal);
        c.px(fx, fy + 2, petal);
        c.px(fx - 2, fy, petal);
        c.px(fx + 2, fy, petal);
        c.rect(fx - 1, fy - 1, 3, 3, petal);
        c.px(fx, fy, center);
    }
    c.outline(PAL.INK, PAL.GRASS_DARK);
    return c;
}

function makeMushroomPatch() {
    const c = new PxArt(32, 32);
    const shrooms = [
        { x: 15, y: 24, rx: 6, ry: 4, stemH: 7, cap: PAL.RED_BASE, hi: PAL.RED_HI, sh: PAL.RED_SH },
        { x: 9,  y: 26, rx: 4, ry: 3, stemH: 5, cap: PAL.ROOF_LT, hi: PAL.GOLD_HI, sh: PAL.ROOF_SH },
        { x: 22, y: 26, rx: 4, ry: 3, stemH: 5, cap: PAL.RED_BASE, hi: PAL.RED_HI, sh: PAL.RED_SH }
    ];
    for (const m of shrooms) {
        // Cream stem
        c.rect(m.x - 2, m.y - m.stemH, 4, m.stemH, PAL.CREAM_BASE);
        c.rect(m.x + 1, m.y - m.stemH, 1, m.stemH, PAL.CREAM_SH);
        // Cap dome
        c.ellipse(m.x, m.y - m.stemH, m.rx, m.ry, m.cap);
        c.ellipse(m.x - 1, m.y - m.stemH - 1, Math.max(1, m.rx - 2), Math.max(1, m.ry - 2), m.hi);
        // Cap underside shadow
        c.rect(m.x - m.rx + 1, m.y - m.stemH + 2, m.rx * 2 - 2, 1, m.sh);
        // Cream spots
        c.px(m.x - 2, m.y - m.stemH - 1, PAL.CREAM_HI);
        c.px(m.x + 2, m.y - m.stemH, PAL.CREAM_HI);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeRoots() {
    const c = new PxArt(32, 32);
    const paths = [
        [6, 22, 14, 17, 25, 23],
        [8, 16, 17, 19, 26, 16],
        [12, 25, 19, 21, 27, 25]
    ];
    for (const [x0, y0, x1, y1, x2, y2] of paths) {
        c.thickLine(x0, y0, x1, y1, 1.8, PAL.WOOD_SH);
        c.thickLine(x1, y1, x2, y2, 1.5, PAL.WOOD_DARK);
        c.line(x0, y0 - 1, x1, y1 - 1, PAL.WOOD_LT);
        c.line(x1, y1 - 1, x2, y2 - 1, PAL.WOOD_BASE);
    }
    // Tiny moss patches on roots
    c.rect(13, 16, 3, 2, PAL.GRASS_BASE);
    c.px(13, 16, PAL.GRASS_HI);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeVines() {
    const c = new PxArt(32, 32);
    c.thickLine(7, 10, 16, 17, 1.2, PAL.WILD_DARK);
    c.thickLine(16, 17, 25, 24, 1.2, PAL.WILD_DARK);
    c.thickLine(24, 10, 15, 19, 1.1, PAL.WILD_SH);
    [[9, 11], [13, 15], [19, 19], [23, 23], [22, 12], [12, 22]].forEach(([lx, ly]) => {
        c.ellipse(lx, ly, 2.2, 1.6, PAL.GRASS_BASE);
        c.px(lx - 1, ly - 1, PAL.GRASS_HI);
    });
    c.outline(PAL.INK, PAL.WILD_DARK);
    return c;
}

function makeStump(mossy = false) {
    const c = new PxArt(32, 32);
    // Bark cylinder
    c.rect(9, 15, 14, 10, PAL.WOOD_BASE);
    c.rect(9, 15, 4, 10, PAL.WOOD_LT);
    c.rect(19, 15, 4, 10, PAL.WOOD_DARK);
    // Root flares
    c.thickLine(10, 23, 6, 26, 1.5, PAL.WOOD_BASE);
    c.thickLine(22, 23, 26, 26, 1.5, PAL.WOOD_DARK);
    c.thickLine(14, 24, 13, 27, 1.2, PAL.WOOD_SH);
    // Cut wood face top ellipse with rings
    c.ellipse(16, 15, 7, 4, PAL.WOOD_SH);
    c.ellipse(16, 15, 6, 3.2, PAL.CREAM_BASE);
    c.ellipse(16, 15, 3.6, 1.8, PAL.WOOD_HI);
    c.ellipse(16, 15, 1.6, 0.9, PAL.WOOD_LT);
    if (mossy) {
        c.foliagePuff(11, 17, 4, 2.5, GREEN_RAMP, 610);
        c.foliagePuff(20, 23, 4, 2.2, WILD_RAMP, 620);
        // Tiny golden toadstool
        c.rect(22, 18, 2, 3, PAL.CREAM_HI);
        c.ellipse(23, 17, 2.5, 1.5, PAL.ROOF_LT);
        c.px(22, 16, PAL.GOLD_HI);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeRock(wNative, hNative, large = false) {
    const c = new PxArt(wNative, hNative);
    const cx = wNative / 2;
    const cy = hNative * 0.62;
    const rx = wNative * 0.36;
    const ry = hNative * 0.30;
    const ramp = [PAL.STONE_HI, PAL.STONE_LT, PAL.STONE_BASE, PAL.STONE_SH, PAL.STONE_DARK];
    c.litEllipse(cx, cy, rx, ry, ramp, large ? 711 : 703);
    c.litEllipse(cx - rx * 0.35, cy + ry * 0.15, rx * 0.55, ry * 0.55, ramp, 725);
    c.litEllipse(cx + rx * 0.38, cy + ry * 0.22, rx * 0.45, ry * 0.48, ramp, 739);
    // Facet chisel line & moss cap
    c.line(cx - rx * 0.2, cy - ry * 0.2, cx + rx * 0.3, cy + ry * 0.1, PAL.STONE_DARK);
    c.line(cx - rx * 0.2, cy - ry * 0.3, cx + rx * 0.25, cy, PAL.STONE_HI);
    c.foliagePuff(cx - rx * 0.25, cy - ry * 0.55, rx * 0.38, ry * 0.28, GREEN_RAMP, 750);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// 3. ALL 10 HARVESTABLE 4-STATE RESOURCE NODES (256x64 = 4 x 64x64)
//    ZERO ground slabs! Distinct Available / Harvesting / Depleted / Respawning
// ============================================================================

function buildResourceStatesSheet(drawFn) {
    const frames = [];
    for (let state = 0; state < 4; state++) {
        const f = new PxArt(32, 32);
        drawFn(f, state); // 0=available, 1=harvesting, 2=depleted, 3=respawning
        f.outline(PAL.INK, PAL.INK_SOFT);
        frames.push(f.scale(2));
    }
    return packHorizontalStrip(frames);
}

function drawOreNode(c, state, rockRamp, veinRamp, seed) {
    if (state === 2) {
        // Depleted: low broken rubble pile
        c.litEllipse(11, 24, 4.5, 3, rockRamp, seed + 1);
        c.litEllipse(20, 24, 5, 3.2, rockRamp, seed + 2);
        c.litEllipse(15, 25, 4, 2.5, rockRamp, seed + 3);
        return;
    }
    if (state === 3) {
        // Respawning: smaller half-grown node with bright fresh mineral sparkle
        c.litEllipse(16, 22, 7, 5, rockRamp, seed + 4);
        c.rect(13, 19, 3, 2, veinRamp[1]);
        c.px(13, 19, veinRamp[0]);
        c.rect(18, 21, 2, 2, veinRamp[1]);
        c.px(18, 21, veinRamp[0]);
        return;
    }
    const shiftX = state === 1 ? 1 : 0; // slight shake offset on harvesting!
    // Sculpted boulder outcrop (ZERO dirt slab underneath!)
    c.litEllipse(16 + shiftX, 20, 10, 8, rockRamp, seed);
    c.litEllipse(10 + shiftX, 23, 6, 4.5, rockRamp, seed + 10);
    c.litEllipse(22 + shiftX, 23, 5.5, 4.5, rockRamp, seed + 20);

    // Rich gleaming angular mineral ore veins embedded into the rock
    const veins = [
        [[10, 17], [13, 14], [15, 17], [12, 19]],
        [[18, 16], [22, 15], [23, 19], [19, 20]],
        [[13, 22], [17, 21], [18, 24], [14, 25]]
    ];
    for (const poly of veins) {
        const shifted = poly.map(([vx, vy]) => [vx + shiftX, vy]);
        c.polygon(shifted, veinRamp[2]);
        const inner = poly.map(([vx, vy]) => [vx + shiftX, vy - 0.4]);
        c.polygon(inner, veinRamp[1]);
        c.px(shifted[0][0] + 1, shifted[0][1], veinRamp[0]);
        c.px(shifted[1][0], shifted[1][1] + 1, veinRamp[0]);
    }
    if (state === 1) {
        // Harvesting cracks & flying glint chips!
        c.line(13, 14, 17, 21, PAL.INK);
        c.px(7, 11, veinRamp[0]);
        c.px(25, 12, PAL.WHITE);
        c.px(16, 9, veinRamp[0]);
    }
}

function drawCrystalNode(c, state) {
    // ZERO isometric dirt slab! Pure faceted arcane crystal spires rising cleanly!
    const drawSpire = (cx, baseY, w, h, tilt = 0) => {
        const pts = [
            [cx - w, baseY],
            [cx - w * 0.8 + tilt * 0.4, baseY - h * 0.65],
            [cx + tilt, baseY - h],
            [cx + w * 0.8 + tilt * 0.4, baseY - h * 0.65],
            [cx + w, baseY]
        ];
        c.polygon(pts, PAL.WATER_BASE);
        // Bright left facet (top-left sun!)
        c.polygon([
            [cx - w, baseY],
            [cx - w * 0.8 + tilt * 0.4, baseY - h * 0.65],
            [cx + tilt, baseY - h],
            [cx, baseY]
        ], PAL.WATER_HI);
        // Specular edge highlight
        c.line(cx - w * 0.7 + tilt * 0.3, baseY - h * 0.65, cx + tilt, baseY - h, PAL.WATER_FOAM);
        // Deep right shadow facet
        c.line(cx + w * 0.7 + tilt * 0.3, baseY - h * 0.65, cx + w * 0.8, baseY - 1, PAL.WATER_SH);
    };

    if (state === 2) {
        // Depleted: shattered crystal base stubs
        drawSpire(12, 26, 3, 5, -1);
        drawSpire(19, 26, 3, 6, 1);
        c.px(15, 25, PAL.STONE_SH);
        return;
    }
    if (state === 3) {
        // Respawning: glowing young crystal buds
        drawSpire(16, 26, 3.5, 11, 0);
        drawSpire(11, 26, 2.5, 7, -2);
        drawSpire(21, 26, 2.5, 7, 2);
        return;
    }
    const dx = state === 1 ? 1 : 0;
    drawSpire(10 + dx, 25, 3.5, 13, -3);
    drawSpire(22 + dx, 25, 3.5, 12, 3);
    drawSpire(16 + dx, 26, 4.5, 20, 0);
    // Tiny dark stone anchor pebbles (NOT a floating slab!)
    c.ellipse(16 + dx, 26, 7, 2, PAL.SLATE_DARK);
    c.ellipse(15 + dx, 25.5, 5, 1.3, PAL.SLATE_SH);
    if (state === 1) {
        c.px(8, 9, PAL.WATER_FOAM);
        c.px(24, 10, PAL.WHITE);
        c.px(16, 4, PAL.WATER_FOAM);
    }
}

function drawWoodNode(c, state) {
    if (state === 2) {
        // Depleted: low flat cut stump
        c.rect(11, 22, 10, 4, PAL.WOOD_SH);
        c.ellipse(16, 22, 5, 2.5, PAL.CREAM_BASE);
        c.ellipse(16, 22, 2.5, 1.2, PAL.WOOD_LT);
        return;
    }
    if (state === 3) {
        // Respawning: stump with tender green sapling shoot
        c.rect(11, 21, 10, 5, PAL.WOOD_BASE);
        c.ellipse(16, 21, 5, 2.5, PAL.CREAM_BASE);
        c.line(16, 20, 16, 13, PAL.GRASS_SH);
        c.ellipse(14, 14, 2.5, 1.5, PAL.GRASS_LT);
        c.ellipse(19, 15, 2.5, 1.5, PAL.GRASS_BASE);
        return;
    }
    const dx = state === 1 ? 1 : 0;
    // Stacked timber logs + sturdy stump
    c.rect(9 + dx, 14, 14, 12, PAL.WOOD_BASE);
    c.rect(9 + dx, 14, 4, 12, PAL.WOOD_LT);
    c.rect(19 + dx, 14, 4, 12, PAL.WOOD_DARK);
    c.ellipse(16 + dx, 14, 7, 4, PAL.CREAM_BASE);
    c.ellipse(16 + dx, 14, 4, 2, PAL.WOOD_HI);
    // Resting chopped log beside it
    c.rect(6 + dx, 21, 12, 5, PAL.WOOD_SH);
    c.rect(6 + dx, 21, 12, 2, PAL.WOOD_LT);
    c.ellipse(18 + dx, 23.5, 2.2, 2.5, PAL.CREAM_BASE);
    if (state === 1) {
        c.px(8, 10, PAL.WOOD_HI);
        c.px(24, 11, PAL.CREAM_HI);
        c.px(19, 9, PAL.WOOD_HI);
    }
}

function drawFiberNode(c, state) {
    if (state === 2) {
        // Depleted: clipped short stubble
        for (let x = 10; x <= 22; x += 3) {
            c.line(x, 26, x + ((x % 2) ? 1 : -1), 22, PAL.WILD_SH);
        }
        return;
    }
    if (state === 3) {
        // Respawning: short fresh sprouts
        for (let x = 10; x <= 22; x += 3) {
            c.line(x, 26, x, 18, PAL.GRASS_BASE);
            c.px(x, 17, PAL.GRASS_HI);
        }
        return;
    }
    const dx = state === 1 ? 1 : 0;
    const stalks = [[10, 26, 7, 10], [13, 26, 12, 7], [16, 26, 17, 6], [19, 26, 22, 8], [22, 26, 25, 11]];
    for (const [x0, y0, x1, y1] of stalks) {
        c.thickLine(x0 + dx, y0, x1 + dx, y1, 1.1, PAL.WILD_SH);
        c.line(x0 + dx, y0 - 1, x1 + dx, y1, PAL.GRASS_LT);
        // Golden flax tassel tips
        c.rect(x1 + dx - 1, y1 - 1, 2, 3, PAL.GOLD_BASE);
        c.px(x1 + dx - 1, y1 - 1, PAL.GOLD_HI);
    }
    if (state === 1) {
        c.px(7, 7, PAL.GOLD_HI);
        c.px(25, 8, PAL.GRASS_HI);
    }
}

function drawHerbNode(c, state) {
    if (state === 2) {
        c.ellipse(16, 25, 6, 2.5, PAL.WILD_DARK);
        c.px(14, 24, PAL.GRASS_SH);
        return;
    }
    if (state === 3) {
        c.foliagePuff(16, 23, 6, 3.5, GREEN_RAMP, 811);
        c.px(16, 20, PAL.GOLD_HI);
        return;
    }
    const dx = state === 1 ? 1 : 0;
    c.foliagePuff(16 + dx, 22, 9, 5.5, GREEN_RAMP, 822);
    [[11, 15], [16, 12], [21, 15], [14, 19], [19, 19]].forEach(([bx, by]) => {
        c.line(bx + dx, by + 2, bx + dx, by + 5, PAL.GRASS_SH);
        c.rect(bx + dx - 1, by - 1, 3, 3, PAL.GOLD_HI);
        c.px(bx + dx, by, PAL.CREAM_HI);
    });
    if (state === 1) {
        c.px(9, 10, PAL.GRASS_HI);
        c.px(24, 10, PAL.GOLD_WHITE);
    }
}

function drawMushroomNode(c, state) {
    if (state === 2) {
        c.rect(12, 23, 3, 3, PAL.CREAM_SH);
        c.rect(18, 24, 3, 2, PAL.CREAM_SH);
        return;
    }
    if (state === 3) {
        c.rect(15, 22, 3, 4, PAL.CREAM_BASE);
        c.ellipse(16, 21, 4, 2.5, PAL.RED_BASE);
        c.px(15, 20, PAL.CREAM_HI);
        return;
    }
    const dx = state === 1 ? 1 : 0;
    const base = makeMushroomPatch();
    c.paste(base, dx, 0);
    if (state === 1) {
        c.px(9, 11, PAL.CREAM_HI);
        c.px(23, 12, PAL.GOLD_HI);
    }
}

function drawMagicEssenceNode(c, state) {
    // Carved ancient mini stone plinth (no dirt slab!)
    c.rect(11, 22, 10, 5, PAL.SLATE_SH);
    c.rect(12, 22, 8, 2, PAL.SLATE_LT);
    if (state === 2) return; // Depleted: dormant plinth
    if (state === 3) {
        // Respawning: tiny nascent amethyst spark
        c.ellipse(16, 17, 2.5, 2.5, PAL.MAGIC_BASE);
        c.px(16, 16, PAL.MAGIC_HI);
        return;
    }
    const bob = state === 1 ? -2 : 0;
    // Floating luminous amethyst-gold arcane orb + orbiting runes
    c.ellipse(16, 14 + bob, 6, 6, PAL.MAGIC_SH);
    c.ellipse(16, 14 + bob, 4.5, 4.5, PAL.MAGIC_BASE);
    c.ellipse(15, 13 + bob, 2.8, 2.8, PAL.MAGIC_LT);
    c.rect(14, 12 + bob, 2, 2, PAL.WHITE);
    // Orbiting wisps
    c.px(8, 12 + bob, PAL.MAGIC_HI);
    c.px(24, 15 + bob, PAL.WATER_HI);
    c.px(16, 6 + bob, PAL.GOLD_HI);
}

// ============================================================================
// RUN BATCH 2
// ============================================================================

function generateAllVegetationAndResourcesV2() {
    fs.mkdirSync(propsDir, { recursive: true });
    fs.mkdirSync(vegDir, { recursive: true });
    fs.mkdirSync(resDir, { recursive: true });

    // Trees
    makeOakTree(0).save(path.join(propsDir, 'tree_large.png'), 2);
    makeOakTree(1).save(path.join(vegDir, 'tree_oak_var1.png'), 2);
    makeOakTree(2).save(path.join(vegDir, 'tree_oak_var2.png'), 2);
    makeSmallTree(false).save(path.join(propsDir, 'tree_small.png'), 2);
    makeSmallTree(true).save(path.join(vegDir, 'tree_small_var1.png'), 2);
    makePineTree(0).save(path.join(vegDir, 'tree_pine.png'), 2);
    makePineTree(1).save(path.join(vegDir, 'tree_pine_var1.png'), 2);
    makeDeadTree().save(path.join(vegDir, 'tree_dead.png'), 2);
    makeHarvestableTree().save(path.join(vegDir, 'tree_harvestable.png'), 2);
    makeCanopyWall().save(path.join(propsDir, 'canopy_wall.png'), 2);

    // Bushes, herbs, flowers, mushrooms, stumps, rocks
    makeBush(false).save(path.join(propsDir, 'bush.png'), 2);
    makeBush(true).save(path.join(vegDir, 'bush_berry.png'), 2);
    makeFern().save(path.join(vegDir, 'fern.png'), 2);
    makeHerbPatch(false).save(path.join(propsDir, 'herb_patch.png'), 2);
    makeFlowerPatch(false).save(path.join(propsDir, 'flower_patch.png'), 2);
    makeFlowerPatch(true).save(path.join(vegDir, 'flower_wild.png'), 2);
    makeMushroomPatch().save(path.join(vegDir, 'mushroom_patch.png'), 2);
    makeRoots().save(path.join(vegDir, 'roots.png'), 2);
    makeVines().save(path.join(vegDir, 'vines.png'), 2);
    makeHerbPatch(true).save(path.join(vegDir, 'rare_plant.png'), 2);
    makeStump(false).save(path.join(propsDir, 'stump.png'), 2);
    makeStump(true).save(path.join(vegDir, 'stump_mossy.png'), 2);
    makeRock(32, 24, false).save(path.join(propsDir, 'rock.png'), 2);
    makeRock(32, 32, false).save(path.join(propsDir, 'rock_small.png'), 2);
    makeRock(48, 40, true).save(path.join(propsDir, 'rock_large.png'), 2);

    // Contact shadows (pixel-art crisp semi-transparent)
    const shSmall = new PxArt(32, 16);
    shSmall.contactShadow(16, 8, 12, 5.5, 115);
    shSmall.save(path.join(propsDir, 'shadow.png'), 2);

    const shLarge = new PxArt(64, 24);
    shLarge.contactShadow(32, 12, 26, 9, 115);
    shLarge.save(path.join(vegDir, 'shadow_large.png'), 2);

    // All 10 Harvestable 4-state resource sheets (256x64)
    const stoneRamp = [PAL.STONE_HI, PAL.STONE_LT, PAL.STONE_BASE, PAL.STONE_SH, PAL.STONE_DARK];
    const darkRockRamp = [PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK, PAL.INK_SOFT];

    writePNG(path.join(resDir, 'res_wood_states.png'), buildResourceStatesSheet(drawWoodNode));
    writePNG(path.join(resDir, 'res_stone_states.png'), buildResourceStatesSheet((c, s) => drawOreNode(c, s, stoneRamp, [PAL.STONE_HI, PAL.STONE_LT, PAL.STONE_BASE], 901)));
    writePNG(path.join(resDir, 'res_copper_states.png'), buildResourceStatesSheet((c, s) => drawOreNode(c, s, stoneRamp, [PAL.COPPER_HI, PAL.COPPER_BASE, PAL.COPPER_SH], 902)));
    writePNG(path.join(resDir, 'res_iron_states.png'), buildResourceStatesSheet((c, s) => drawOreNode(c, s, darkRockRamp, [PAL.STONE_HI, PAL.SLATE_HI, PAL.SLATE_LT], 903)));
    writePNG(path.join(resDir, 'res_crystal_states.png'), buildResourceStatesSheet(drawCrystalNode));
    writePNG(path.join(resDir, 'res_fiber_states.png'), buildResourceStatesSheet(drawFiberNode));
    writePNG(path.join(resDir, 'res_herb_states.png'), buildResourceStatesSheet(drawHerbNode));
    writePNG(path.join(resDir, 'res_mushroom_states.png'), buildResourceStatesSheet(drawMushroomNode));
    writePNG(path.join(resDir, 'res_rare_ore_states.png'), buildResourceStatesSheet((c, s) => drawOreNode(c, s, darkRockRamp, [PAL.GOLD_WHITE, PAL.GOLD_HI, PAL.GOLD_BASE], 909)));
    writePNG(path.join(resDir, 'res_magic_essence_states.png'), buildResourceStatesSheet(drawMagicEssenceNode));

    console.log('[V2 Vegetation & Resources] Generated 27 vegetation/rock/shadow sprites + 10 4-state resource sheets.');
}

if (require.main === module) {
    generateAllVegetationAndResourcesV2();
}

module.exports = { generateAllVegetationAndResourcesV2 };
