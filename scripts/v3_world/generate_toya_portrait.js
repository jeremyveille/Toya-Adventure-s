/**
 * scripts/v3_world/generate_toya_portrait.js
 * Creates a crisp 48x48 pixel-art HUD portrait of Toya extracted directly from Toya V3 HD
 * (assets/characters/toya_idle_8dir.png frame 0), framed against a warm emerald-amber meadow vignette.
 */

const path = require('path');
const { PAL, PxArt, decodePNG, writePNG } = require('../v2_art/palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const srcPath = path.join(rootDir, 'assets/characters/toya_idle_8dir.png');
const outPath = path.join(rootDir, 'assets/ui/toya_portrait.png');

function generateToyaPortrait() {
    const sheet = decodePNG(srcPath);
    const out = new PxArt(48, 48);

    // 1. Warm RPG portrait backdrop (deep sunlit forest emerald vignette)
    for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
            const dx = (x - 24) / 24;
            const dy = (y - 18) / 26;
            const d = Math.hypot(dx, dy);
            let col = 0x263d2c;
            if (d < 0.45) col = 0x456e43;
            else if (d < 0.78) col = 0x335436;
            else if (d > 1.05) col = 0x1b2922;
            out.px(x, y, col, 255);
        }
    }

    // 2. Find head/shoulder crop of Toya frame 0 (64x96 top-left cell)
    let minY = 96;
    for (let y = 0; y < 96; y++) {
        for (let x = 0; x < 64; x++) {
            if (sheet.data[(y * sheet.width + x) * 4 + 3] > 200) {
                minY = y;
                break;
            }
        }
        if (minY < 96) break;
    }

    // Blit upper bust (46x46 region centered on x=32, starting 2px above crown)
    const cropX = 9;
    const cropY = Math.max(0, minY - 3);
    for (let dy = 0; dy < 44; dy++) {
        for (let dx = 0; dx < 44; dx++) {
            const sx = cropX + dx;
            const sy = cropY + dy;
            if (sx < 0 || sx >= 64 || sy < 0 || sy >= 96) continue;
            const idx = (sy * sheet.width + sx) * 4;
            const a = sheet.data[idx + 3];
            if (a > 128) {
                const hex = ((sheet.data[idx] << 16) | (sheet.data[idx + 1] << 8) | sheet.data[idx + 2]) >>> 0;
                out.px(dx + 2, dy + 2, hex, 255);
            }
        }
    }

    // 3. Crisp carved-gold & dark-ink inner bevel frame (matches HUDScene fantasy boxes)
    out.strokeRect(0, 0, 48, 48, PAL.INK);
    out.strokeRect(1, 1, 46, 46, PAL.GOLD_BASE);
    out.rect(1, 1, 46, 1, PAL.GOLD_HI);
    out.rect(1, 1, 1, 46, PAL.GOLD_HI);
    out.rect(1, 46, 46, 1, PAL.GOLD_DARK);
    out.rect(46, 1, 1, 46, PAL.GOLD_DARK);

    writePNG(outPath, out.img);
    console.log('[V3 UI] Generated assets/ui/toya_portrait.png (48x48).');
}

if (require.main === module) {
    generateToyaPortrait();
}

module.exports = { generateToyaPortrait };
