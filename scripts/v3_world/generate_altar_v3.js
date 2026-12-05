/**
 * scripts/v3_world/generate_altar_v3.js
 * Redraws assets/props/buildings/altar.png (96x96) in strict 3/4 orthogonal perspective
 * harmonized with AncientSanctuary slate stonework, burnished bronze trim and glowing cyan runes.
 * Native 48x48 pixel-art upscaled 2x nearest-neighbor (exact 2x2 texels, binary alpha).
 */

const path = require('path');
const { PxArt, hash2d, writePNG } = require('../v2_art/palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const outPath = path.join(rootDir, 'assets/props/buildings/altar.png');

const APAL = {
    OUT:    0x141720,
    DEEP:   0x212736,
    DARK:   0x313a4d,
    SH:     0x465269,
    BASE:   0x606f87,
    LT:     0x8192ab,
    HI:     0xa8b8cf,
    BRONZE_D: 0x6b451c,
    BRONZE: 0xa6742e,
    GOLD:   0xdfb045,
    GOLD_HI: 0xffe68a,
    RUNE_D: 0x1e5c78,
    RUNE:   0x4bc2e3,
    RUNE_HI: 0xbef5ff,
    WHITE:  0xf2fcff,
    MOSS_D: 0x2a4f2d,
    MOSS:   0x45783a
};

function drawAltar48() {
    const c = new PxArt(48, 48);

    const fillRect = (x0, y0, w, h, fn) => {
        for (let y = y0; y < y0 + h; y++) {
            for (let x = x0; x < x0 + w; x++) {
                const col = typeof fn === 'function' ? fn(x - x0, y - y0, w, h) : fn;
                if (col !== null && col !== undefined) c.px(x, y, col);
            }
        }
    };

    // --- 1. Lower 3/4 Stone Dais (steps visible on front face) ---
    // Top surface of lower dais (y=31..39, x=4..43)
    fillRect(4, 31, 40, 14, (lx, ly, w, h) => {
        // Chamfered corners
        if ((lx === 0 || lx === w - 1) && (ly === 0 || ly === h - 1)) return null;
        if (lx === 0 || lx === w - 1 || ly === 0 || ly === h - 1) return APAL.OUT;
        if (ly < 8) {
            // Top horizontal face (lit top-left)
            if (ly === 1) return lx < 28 ? APAL.HI : APAL.LT;
            if (lx === 1) return APAL.LT;
            if (lx === w - 2) return APAL.DARK;
            if (ly === 7) return APAL.DEEP;
            if (lx === 13 || lx === 26) return APAL.DARK;
            return hash2d(lx, ly, 11) > 0.72 ? APAL.LT : APAL.BASE;
        }
        // Front vertical riser (y=39..43)
        if (ly === 8) return APAL.SH;
        if (ly === h - 2) return APAL.DEEP;
        if (lx === 10 || lx === 20 || lx === 30) return APAL.DEEP;
        return lx < 18 ? APAL.SH : APAL.DARK;
    });

    // --- 2. Upper Step Pedestal (x=9..38, y=25..37) ---
    fillRect(9, 25, 30, 13, (lx, ly, w, h) => {
        if ((lx === 0 || lx === w - 1) && ly === 0) return null;
        if (lx === 0 || lx === w - 1 || ly === 0 || ly === h - 1) return APAL.OUT;
        if (ly < 6) {
            if (ly === 1) return APAL.HI;
            if (lx === 1) return APAL.LT;
            if (lx === w - 2) return APAL.DARK;
            if (ly === 5) return APAL.DEEP;
            return APAL.BASE;
        }
        // Front face of upper step with carved groove
        if (ly === 6) return APAL.LT;
        if (ly === h - 2) return APAL.DEEP;
        if (lx === 14 || lx === 15) return APAL.RUNE_D;
        return lx < 14 ? APAL.SH : APAL.DARK;
    });

    // --- 3. Central 3/4 Carved Monolith Altar Table (x=13..34, y=13..31) ---
    fillRect(13, 13, 22, 19, (lx, ly, w, h) => {
        if (lx === 0 || lx === w - 1 || ly === 0 || ly === h - 1) return APAL.OUT;
        // Bronze/gold cornice cap (ly=1..4)
        if (ly <= 4) {
            if (ly === 1) return lx < 16 ? APAL.GOLD_HI : APAL.GOLD;
            if (ly === 2) return lx < 14 ? APAL.GOLD : APAL.BRONZE;
            if (ly === 3) return APAL.BRONZE;
            return APAL.BRONZE_D;
        }
        // Top recessed ritual table ledge (ly=5..7)
        if (ly <= 7) {
            if (lx >= 4 && lx <= w - 5) return APAL.DEEP;
            return lx < 11 ? APAL.LT : APAL.SH;
        }
        // Front vertical altar stone body (ly=8..17)
        if (lx === 1 || lx === 2) return APAL.LT;
        if (lx === w - 2 || lx === w - 3) return APAL.DARK;
        if (ly === h - 2) return APAL.DEEP;
        // Carved bronze border inlays
        if ((lx === 4 || lx === w - 5) && ly >= 9 && ly <= 15) return APAL.BRONZE;
        return lx < 11 ? APAL.BASE : APAL.SH;
    });

    // --- 4. Glowing Carved Runes on Front Face ---
    const runePixels = [
        [23, 23], [24, 23],
        [22, 24], [25, 24],
        [23, 25], [24, 25],
        [23, 26], [24, 26],
        [21, 27], [23, 27], [24, 27], [26, 27],
        [22, 28], [25, 28]
    ];
    for (const [rx, ry] of runePixels) {
        c.px(rx, ry, APAL.RUNE);
    }
    c.px(23, 24, APAL.RUNE_HI);
    c.px(24, 24, APAL.RUNE_HI);
    c.px(23, 25, APAL.WHITE);

    // --- 5. Floating / Cradled Arcane Crystal Spire above the Altar (y=4..17) ---
    const spire = [
        [23, 4, APAL.OUT], [24, 4, APAL.OUT],
        [22, 5, APAL.OUT], [23, 5, APAL.WHITE], [24, 5, APAL.RUNE_HI], [25, 5, APAL.OUT],
        [21, 6, APAL.OUT], [22, 6, APAL.WHITE], [23, 6, APAL.RUNE_HI], [24, 6, APAL.RUNE], [25, 6, APAL.RUNE_D], [26, 6, APAL.OUT],
        [20, 7, APAL.OUT], [21, 7, APAL.RUNE_HI], [22, 7, APAL.WHITE], [23, 7, APAL.RUNE_HI], [24, 7, APAL.RUNE], [25, 7, APAL.RUNE], [26, 7, APAL.RUNE_D], [27, 7, APAL.OUT],
        [20, 8, APAL.OUT], [21, 8, APAL.RUNE_HI], [22, 8, APAL.RUNE_HI], [23, 8, APAL.WHITE], [24, 8, APAL.RUNE], [25, 8, APAL.RUNE], [26, 8, APAL.RUNE_D], [27, 8, APAL.OUT],
        [20, 9, APAL.OUT], [21, 9, APAL.RUNE], [22, 9, APAL.RUNE_HI], [23, 9, APAL.RUNE_HI], [24, 9, APAL.RUNE], [25, 9, APAL.RUNE_D], [26, 9, APAL.RUNE_D], [27, 9, APAL.OUT],
        [21, 10, APAL.OUT], [22, 10, APAL.RUNE], [23, 10, APAL.RUNE_HI], [24, 10, APAL.RUNE], [25, 10, APAL.RUNE_D], [26, 10, APAL.OUT],
        [21, 11, APAL.OUT], [22, 11, APAL.RUNE_D], [23, 11, APAL.RUNE], [24, 11, APAL.RUNE_D], [25, 11, APAL.RUNE_D], [26, 11, APAL.OUT],
        [22, 12, APAL.OUT], [23, 12, APAL.RUNE], [24, 12, APAL.RUNE_D], [25, 12, APAL.OUT],
        [23, 13, APAL.OUT], [24, 13, APAL.OUT]
    ];
    for (const [x, y, col] of spire) c.px(x, y, col);

    // Side bronze prongs cradling the crystal (y=10..15)
    for (let y = 10; y <= 14; y++) {
        c.px(16, y, APAL.OUT);
        c.px(17, y, y < 12 ? APAL.GOLD_HI : APAL.GOLD);
        c.px(18, y, APAL.BRONZE_D);
        c.px(29, y, APAL.BRONZE_D);
        c.px(30, y, y < 12 ? APAL.GOLD : APAL.BRONZE);
        c.px(31, y, APAL.OUT);
    }
    c.px(17, 9, APAL.OUT);
    c.px(30, 9, APAL.OUT);

    // --- 6. Subtle Ancient Moss Tufts at Lower Stone Corners ---
    [[6, 40, APAL.MOSS], [7, 40, APAL.MOSS_D], [6, 41, APAL.MOSS_D], [40, 41, APAL.MOSS_D], [41, 40, APAL.MOSS]].forEach(([x, y, col]) => {
        c.px(x, y, col);
    });

    return c;
}

function generateAltar() {
    const img96 = drawAltar48().scale(2);
    writePNG(outPath, img96);
    console.log('[V3 Altar] Generated 3/4 orthogonal Runic Altar -> assets/props/buildings/altar.png (96x96).');
}

if (require.main === module) {
    generateAltar();
}

module.exports = { generateAltar };
