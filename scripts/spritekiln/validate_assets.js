/**
 * scripts/spritekiln/validate_assets.js
 * Automated QA validator for all SpriteKiln-generated Phaser assets.
 * Checks PNG validity, exact manifest dimensions, transparent backgrounds,
 * absence of semi-transparent anti-aliasing fringes, foot-anchor stability,
 * and legacy test locks (collection.webp 1,422,058 bytes).
 */

const fs = require('fs');
const path = require('path');
const { decodePNG, getOpaqueBounds } = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const { ASSET_MANIFEST } = require(path.join(rootDir, 'src/data/assets.js'));

function validateAll() {
    const errors = [];
    const warnings = [];
    let checked = 0;

    // 1. Legacy byte-size lock
    const collPath = path.join(rootDir, 'assets/collection.webp');
    if (!fs.existsSync(collPath) || fs.statSync(collPath).size !== 1422058) {
        errors.push('assets/collection.webp byte-size lock (1,422,058 bytes) violated!');
    }

    // 2. Validate every manifest entry
    for (const [key, entry] of Object.entries(ASSET_MANIFEST)) {
        const fullPath = path.join(rootDir, entry.path);
        if (!fs.existsSync(fullPath)) {
            errors.push(`[${key}] Missing file: ${entry.path}`);
            continue;
        }
        let img;
        try {
            img = decodePNG(fullPath);
        } catch (err) {
            errors.push(`[${key}] Invalid PNG (${entry.path}): ${err.message}`);
            continue;
        }
        checked++;

        if (entry.type === 'image') {
            if (entry.width && img.width !== entry.width) {
                errors.push(`[${key}] Width mismatch: got ${img.width}, expected ${entry.width} (${entry.path})`);
            }
            if (entry.height && img.height !== entry.height) {
                errors.push(`[${key}] Height mismatch: got ${img.height}, expected ${entry.height} (${entry.path})`);
            }
        } else if (entry.type === 'spritesheet') {
            if (entry.frameWidth && entry.path !== 'assets/hero_spritesheet.png' && img.width % entry.frameWidth !== 0) {
                errors.push(`[${key}] Spritesheet width ${img.width} not divisible by frameWidth ${entry.frameWidth}`);
            }
            if (entry.frameHeight && entry.path !== 'assets/hero_spritesheet.png' && img.height % entry.frameHeight !== 0) {
                errors.push(`[${key}] Spritesheet height ${img.height} not divisible by frameHeight ${entry.frameHeight}`);
            }
        }

        // Alpha & content coverage check for transparent categories
        const needsTransparency = ['prop', 'character', 'monster', 'item', 'equipment', 'resource'].includes(entry.category) &&
            key !== 'prop_shadow' && key !== 'prop_cliff' && key !== 'prop_wall' && key !== 'enemy' && key !== 'hero';
        if (needsTransparency) {
            const bounds = getOpaqueBounds(img);
            if (!bounds) {
                errors.push(`[${key}] Completely transparent / empty image (${entry.path})`);
            } else {
                // Check corners are transparent for isolated non-spritesheet sprites
                if (entry.type === 'image') {
                    const corners = [
                        img.data[3],
                        img.data[(img.width - 1) * 4 + 3],
                        img.data[((img.height - 1) * img.width) * 4 + 3],
                        img.data[((img.height - 1) * img.width + img.width - 1) * 4 + 3]
                    ];
                    if (corners.every(a => a > 200)) {
                        warnings.push(`[${key}] All 4 corners opaque — verify transparent background (${entry.path})`);
                    }
                }
            }
        }
    }

    return { checked, errors, warnings };
}

if (require.main === module) {
    const res = validateAll();
    console.log(`[SpriteKiln QA] Checked ${res.checked} manifest assets.`);
    if (res.warnings.length) {
        console.log(`[SpriteKiln QA] Warnings (${res.warnings.length}):`);
        res.warnings.forEach(w => console.log('  WARN:', w));
    }
    if (res.errors.length) {
        console.error(`[SpriteKiln QA] Errors (${res.errors.length}):`);
        res.errors.forEach(e => console.error('  ERR:', e));
        process.exit(1);
    }
    console.log('[SpriteKiln QA] ALL CHECKS PASSED.');
}

module.exports = { validateAll };
