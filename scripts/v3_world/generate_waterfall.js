/**
 * scripts/v3_world/generate_waterfall.js
 * Generates a 4-frame organic pixel-art animated waterfall (256x96 = 4 x 64x96, native 32x48 @2x)
 * framed by mossy limestone boulders, cascading turquoise/foam ribbons, and frothy splash pool.
 */

const fs = require('fs');
const path = require('path');
const { PAL, PxArt, hash2d, packHorizontalStrip, writePNG } = require('../v2_art/palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const outPath = path.join(rootDir, 'assets/props/waterfall_sheet.png');

function buildWaterfallFrame(frame) {
    // Native 32x48 -> scaled 2x = 64x96
    const c = new PxArt(32, 48);

    // 1. Curved mossy rock lip at top (y = 2..7)
    for (let x = 5; x <= 26; x++) {
        const arch = Math.round(Math.pow((x - 15.5) / 11, 2) * 2.5);
        const topY = 2 + arch;
        c.px(x, topY, PAL.GRASS_DARK);
        c.px(x, topY + 1, (x < 18) ? PAL.GRASS_LT : PAL.GRASS_BASE);
        c.px(x, topY + 2, PAL.GRASS_SH);
        c.px(x, topY + 3, PAL.ROCK_DARK);
    }

    // 2. Organic curved rock flanks tapering gently into the splash pool (zero straight box edges!)
    for (let y = 5; y <= 39; y++) {
        const t = (y - 5) / 34;
        const bulge = Math.sin(t * Math.PI) * 2.2;
        const outerL = Math.round(5 - bulge + Math.sin(y * 0.45) * 0.8);
        const outerR = Math.round(26 + bulge + Math.cos(y * 0.42) * 0.8);
        const innerL = Math.round(8 - t * 1.4 + Math.sin(y * 0.35) * 0.6);
        const innerR = Math.round(23 + t * 1.4 + Math.cos(y * 0.35) * 0.6);

        for (let x = Math.max(1, outerL); x <= innerL; x++) {
            const dx = x - outerL;
            let col = PAL.ROCK_BASE;
            if (dx === 0) col = PAL.INK;
            else if (dx === 1) col = PAL.ROCK_LT;
            else if (x === innerL) col = PAL.ROCK_DARK;
            if (y < 14 && dx >= 1 && dx <= 2 && hash2d(x, y, 17) > 0.5) col = PAL.GRASS_MID;
            c.px(x, y, col);
        }
        for (let x = innerR; x <= Math.min(30, outerR); x++) {
            const dx = outerR - x;
            let col = PAL.ROCK_SH;
            if (dx === 0) col = PAL.INK;
            else if (dx === 1) col = PAL.ROCK_DARK;
            else if (x === innerR) col = 0x362d2b;
            if (y < 13 && dx >= 1 && dx <= 2 && hash2d(x, y, 29) > 0.55) col = PAL.GRASS_SH;
            c.px(x, y, col);
        }
    }

    // 3. Cascading water body (curved crest, widening gently into the river pool)
    for (let y = 5; y <= 41; y++) {
        const t = (y - 5) / 36;
        const xMin = Math.round(8 - t * 1.4 + Math.sin(y * 0.35) * 0.6);
        const xMax = Math.round(23 + t * 1.4 + Math.cos(y * 0.35) * 0.6);
        for (let x = xMin; x <= xMax; x++) {
            const u = (x - xMin) / Math.max(1, xMax - xMin);
            let col = PAL.WATER_BASE;
            if (u < 0.14 || u > 0.86) col = PAL.WATER_SH;
            else if (u > 0.24 && u < 0.74) col = PAL.WATER_LT;

            // Staggered organic vertical water streaks scrolling smoothly with frame
            const colPhase = (x * 5) % 16;
            const shiftY = (y - frame * 4 + colPhase + 64) % 16;
            if (x % 3 === 1 && shiftY < 8 && u > 0.12 && u < 0.88) {
                col = (shiftY < 3) ? PAL.WATER_FOAM : PAL.WATER_HI;
            } else if (x % 4 === 2 && ((y - frame * 3 + colPhase + 64) % 12) < 5 && u > 0.18 && u < 0.82) {
                col = PAL.WATER_HI;
            }

            if (y <= 7) {
                const crestBob = ((x + frame) % 3 === 0) ? 1 : 0;
                if (y <= 6 + crestBob) col = (y === 5) ? PAL.WATER_HI : PAL.WATER_FOAM;
            }
            c.px(x, y, col);
        }
    }

    // 4. Frothy rounded splash basin & mist droplets at the bottom (y = 38..46)
    const puffOffsets = [
        [8, 42, 4, 2.5],
        [13, 43, 5, 3],
        [19, 43, 5, 3],
        [24, 42, 4, 2.5],
        [16, 41, 6, 2.5]
    ];
    puffOffsets.forEach(([px, py, rx, ry], idx) => {
        const bob = ((frame + idx) % 2 === 0) ? 0 : -1;
        c.ellipse(px, py + 1, rx + 1, ry + 0.6, PAL.WATER_LT, 210);
        c.ellipse(px, py + bob, rx, ry, PAL.WATER_HI, 240);
        c.ellipse(px, py + bob - 0.5, Math.max(1.5, rx - 1.5), Math.max(1, ry - 1), PAL.WATER_FOAM, 255);
    });

    // Animated spray droplets leaping around splash pool
    const drops = [
        [4 + (frame % 2), 39 - (frame % 3)],
        [27 - (frame % 2), 38 - ((frame + 1) % 3)],
        [10 + ((frame + 1) % 2), 37 - (frame % 2)],
        [21 - (frame % 2), 36 - ((frame + 2) % 2)],
        [6, 45 - (frame % 2)],
        [25, 45 - ((frame + 1) % 2)]
    ];
    drops.forEach(([dx, dy]) => {
        c.px(dx, dy, PAL.WATER_FOAM, 220);
    });

    return c;
}

function generateWaterfall() {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const frames = [];
    for (let f = 0; f < 4; f++) {
        frames.push(buildWaterfallFrame(f).scale(2));
    }
    writePNG(outPath, packHorizontalStrip(frames));
    console.log('[V3 Waterfall] Generated assets/props/waterfall_sheet.png (256x96, 4 frames).');
}

if (require.main === module) {
    generateWaterfall();
}

module.exports = { generateWaterfall };
