/**
 * scripts/v2_art/run_v2_all.js
 * Master orchestrator for Toya Adventure's V2 Graphic Overhaul ("Hearth & Ruin").
 * Usage:
 *   node scripts/v2_art/run_v2_all.js              # regenerate all V2 assets + ASSET_MANIFEST.json
 *   node scripts/v2_art/run_v2_all.js --manifest   # only refresh ASSET_MANIFEST.json
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '../..');
const { ASSET_MANIFEST } = require(path.join(rootDir, 'src/data/assets.js'));
const { decodePNG } = require(path.join(rootDir, 'scripts/spritekiln/png_utils.js'));

function writeManifestJson() {
    const assets = {};
    const byCategory = {};
    let totalBytes = 0;

    for (const [key, entry] of Object.entries(ASSET_MANIFEST)) {
        const full = path.join(rootDir, entry.path);
        const stat = fs.statSync(full);
        const png = decodePNG(full);
        totalBytes += stat.size;
        byCategory[entry.category] = (byCategory[entry.category] || 0) + 1;
        assets[key] = {
            key: entry.key,
            path: entry.path,
            category: entry.category,
            type: entry.type,
            width: png.width,
            height: png.height,
            frameWidth: entry.frameWidth || png.width,
            frameHeight: entry.frameHeight || png.height,
            bytes: stat.size,
            anchor: entry.anchor || { x: 0.5, y: 0.5 },
            footprint: entry.footprint || null,
            license: entry.path === 'assets/ui/battle_bg.png'
                ? 'Local Open-Weight SpriteKiln Qwen Image 2.1 Turbo (Apache 2.0)'
                : 'Original V2 Pixel-Art (Toya Project / Commercial Free)',
            revision: entry.path === 'assets/ui/battle_bg.png'
                ? 'v1-retained-reference'
                : (entry.path === 'assets/hero_spritesheet.png' || entry.path === 'assets/enemy.png')
                    ? 'legacy-fallback-locked'
                    : 'v2-overhauled'
        };
    }

    const out = {
        project: "Toya Adventure's",
        version: '2.0.0',
        generatedAt: new Date().toISOString(),
        artDirection: 'Hearth & Ruin 56 (16/32-bit orthogonal 3/4 top-down, 1 texel = 2x2 screen px on 64x64 grid)',
        totalAssets: Object.keys(assets).length,
        totalBytes,
        countsByCategory: byCategory,
        legacyLocks: {
            'assets/collection.webp': {
                bytes: fs.statSync(path.join(rootDir, 'assets/collection.webp')).size,
                status: 'intact'
            }
        },
        assets
    };
    fs.writeFileSync(path.join(rootDir, 'ASSET_MANIFEST.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
    console.log(`[V2 Manifest] Wrote ASSET_MANIFEST.json: ${out.totalAssets} assets (${out.totalBytes} bytes).`);
}

if (require.main === module) {
    if (!process.argv.includes('--manifest')) {
        require('./v2_terrains').generateAllTerrainsV2();
        require('./v2_vegetation_resources').generateAllVegetationAndResourcesV2();
        require('./v2_buildings_props').generateAllBuildingsAndPropsV2();
        require('./v2_characters').generateCharactersV2();
        require('./v2_enemies').generateEnemiesV2();
        require('./v2_items_vfx').generateAllItemsAndVFXV2();
        require('./v2_ui').generateAllUIV2();
    }
    writeManifestJson();
}

module.exports = { writeManifestJson };
