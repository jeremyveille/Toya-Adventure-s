/**
 * scripts/v3_world/generate_ambient_sprites.js
 * Rebuilds crisp pixel-art ambient wildlife sprites matching Toya's 16/32-bit style:
 *   - assets/props/bird.png      (24x24, cute perched forest robin/sparrow — replaces flat white oval!)
 *   - assets/props/butterfly.png (16x16, delicate winged golden-azure butterfly)
 *   - assets/props/leaf.png      (6x6, crisp angled falling leaf)
 */

const path = require('path');
const { PAL, PxArt } = require('../v2_art/palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const propsDir = path.join(rootDir, 'assets/props');

function generateBird() {
    // Native 12x12 scaled 2x -> 24x24
    const c = new PxArt(12, 12);
    const grid = [
        '............',
        '.....kkk....',
        '....kBBBk...',
        '...kBWBbBk..',
        '..kYBBbBBk..',
        '...kOOBBBk..',
        '...kOOBWWk..',
        '....kOOBk...',
        '.....kBBkk..',
        '.....k.k.k..',
        '....kk.kk...',
        '............'
    ];
    const map = {
        k: PAL.INK,
        B: PAL.WOOD_BASE,   // chestnut back & crown
        b: PAL.WOOD_DARK,   // deep wing feather
        W: PAL.WOOD_HI,     // wing highlight / eye sparkle
        O: PAL.ROOF_LT,     // warm robin orange breast
        Y: PAL.GOLD_HI      // beak
    };
    c.drawGrid(0, 0, grid, map);
    // Crisp dark eye dot + bright highlight on crown
    c.px(5, 3, PAL.INK);
    c.px(6, 2, PAL.WOOD_HI);
    c.save(path.join(propsDir, 'bird.png'), 2);
}

function generateButterfly() {
    // Native 8x8 scaled 2x -> 16x16
    const c = new PxArt(8, 8);
    const grid = [
        '.kk..kk.',
        'kHHkkGGk',
        'kHHkBGGk',
        '.kkBkGk.',
        '.kGkBkG.',
        '..kkkk..',
        '........',
        '........'
    ];
    const map = {
        k: PAL.INK,
        H: PAL.GOLD_HI,
        G: PAL.GOLD_BASE,
        B: PAL.WATER_HI
    };
    c.drawGrid(0, 0, grid, map);
    c.save(path.join(propsDir, 'butterfly.png'), 2);
}

function generateLeaf() {
    // Crisp 6x6 falling leaf
    const c = new PxArt(6, 6);
    const grid = [
        '...kk.',
        '..kHLk',
        '.kHGLk',
        '.kGGk.',
        '..kk..',
        '.k....'
    ];
    const map = {
        k: PAL.GRASS_DARK,
        H: PAL.GRASS_HI,
        L: PAL.GRASS_LT,
        G: PAL.GRASS_MID
    };
    c.drawGrid(0, 0, grid, map);
    c.save(path.join(propsDir, 'leaf.png'), 1);
}

function generateAmbientSprites() {
    generateBird();
    generateButterfly();
    generateLeaf();
    console.log('[V3 Ambient] Generated bird.png (24x24), butterfly.png (16x16), leaf.png (6x6).');
}

if (require.main === module) {
    generateAmbientSprites();
}

module.exports = { generateAmbientSprites };
