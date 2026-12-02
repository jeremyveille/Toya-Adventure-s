/**
 * scripts/v2_art/v2_ui.js
 * Batch 6: Complete V2 Fantasy RPG Pixel-Art UI Kit (Carved Oak + Burnished Bronze + Parchment/Umber)
 * + All 6 Crisp 32x32 Skill Icons.
 * Preserves battle_bg.png as our North Star quality reference.
 */

const fs = require('fs');
const path = require('path');
const {
    PAL,
    PxArt,
    writePNG
} = require('./palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const uiDir = path.join(rootDir, 'assets/ui');

/**
 * Draws an authentic 16/32-bit RPG carved oak & burnished gold ornamental frame.
 */
function drawFantasyFrame(w, h, innerBg = 0x1f1715, parchment = false, scale = 1) {
    const c = new PxArt(w, h);
    const fillCol = parchment ? PAL.CREAM_BASE : innerBg;
    const innerEdge = parchment ? PAL.CREAM_SH : 0x2e211c;
    const innerHi = parchment ? PAL.CREAM_HI : 0x3b2a22;

    // Outer ink border
    c.rect(1, 0, w - 2, h, PAL.INK_DEEP);
    c.rect(0, 1, w, h - 2, PAL.INK_DEEP);

    // Carved oak wood bezel (3px thick)
    c.rect(1, 1, w - 2, h - 2, PAL.WOOD_SH);
    c.rect(2, 2, w - 4, h - 4, PAL.WOOD_BASE);
    // Top-left sunlit bevel & bottom-right shadow bevel
    c.rect(2, 2, w - 4, 1, PAL.WOOD_HI);
    c.rect(2, 2, 1, h - 4, PAL.WOOD_HI);
    c.rect(2, h - 3, w - 4, 1, PAL.WOOD_DARK);
    c.rect(w - 3, 2, 1, h - 4, PAL.WOOD_DARK);

    // Burnished gold inner trim line
    c.strokeRect(4, 4, w - 8, h - 8, PAL.GOLD_SH);
    c.rect(4, 4, w - 8, 1, PAL.GOLD_HI);
    c.rect(4, 4, 1, h - 8, PAL.GOLD_BASE);

    // Inner backdrop panel
    c.rect(5, 5, w - 10, h - 10, fillCol);
    c.strokeRect(5, 5, w - 10, h - 10, innerEdge);
    if (parchment) {
        // Subtle aged parchment vignette
        c.rect(6, 6, w - 12, 2, PAL.CREAM_HI);
        c.rect(6, h - 8, w - 12, 2, PAL.CREAM_SH);
    } else {
        c.rect(6, 6, w - 12, 1, innerHi);
    }

    // Ornate corner bronze brackets + gold rivets!
    const drawCorner = (cx, cy) => {
        c.rect(cx, cy, 5, 5, PAL.GOLD_SH);
        c.rect(cx + 1, cy + 1, 3, 3, PAL.GOLD_BASE);
        c.px(cx + 1, cy + 1, PAL.GOLD_WHITE);
        c.px(cx + 3, cy + 3, PAL.WOOD_DARK);
    };
    drawCorner(1, 1);
    drawCorner(w - 6, 1);
    drawCorner(1, h - 6);
    drawCorner(w - 6, h - 6);

    return c.scale(scale);
}

function makeSkillIcon(drawFn) {
    const c = new PxArt(16, 16);
    // Warm recessed medallion backdrop
    c.rect(1, 1, 14, 14, 0x261d1c);
    c.strokeRect(0, 0, 16, 16, PAL.INK_DEEP);
    c.strokeRect(1, 1, 14, 14, PAL.GOLD_SH);
    c.rect(1, 1, 14, 1, PAL.GOLD_HI);
    drawFn(c);
    return c;
}

function generateAllUIV2() {
    fs.mkdirSync(uiDir, { recursive: true });

    // 1. panel_frame.png (128x128 — 64x64 native scaled 2x!)
    writePNG(path.join(uiDir, 'panel_frame.png'), drawFantasyFrame(64, 64, 0x201715, true, 2));

    // 2. ui_frame.png (298x153 — exact manifest dimensions!)
    writePNG(path.join(uiDir, 'ui_frame.png'), drawFantasyFrame(298, 153, 0x1e1614, false, 1));

    // 3. badge_banner.png (273x83 — ornate crimson-gold RPG scroll ribbon banner!)
    {
        const w = 273, h = 83;
        const c = new PxArt(w, h);
        // Ribbon tails left & right
        c.polygon([[2, 20], [28, 20], [28, 66], [2, 66], [14, 43]], PAL.RED_DARK);
        c.polygon([[w - 3, 20], [w - 29, 20], [w - 29, 66], [w - 3, 66], [w - 15, 43]], PAL.RED_DARK);
        // Central gilded parchment plaque
        const main = drawFantasyFrame(w - 36, h - 10, 0x241916, false, 1);
        c.paste(PxArt.fromImage(main), 18, 5);
        // Top & bottom gold crest gems
        c.rect(Math.floor(w / 2) - 8, 2, 16, 8, PAL.GOLD_BASE);
        c.rect(Math.floor(w / 2) - 6, 4, 12, 4, PAL.GOLD_HI);
        writePNG(path.join(uiDir, 'badge_banner.png'), c.img);
    }

    // 4. ui_slot.png (48x48 — 24x24 native x2 recessed inventory slot)
    {
        const c = new PxArt(24, 24);
        c.rect(0, 0, 24, 24, PAL.INK_DEEP);
        c.rect(1, 1, 22, 22, PAL.WOOD_SH);
        c.rect(1, 1, 22, 1, PAL.WOOD_HI);
        c.rect(1, 1, 1, 22, PAL.WOOD_HI);
        c.rect(2, 2, 20, 20, 0x1b1413);
        c.rect(2, 2, 20, 1, PAL.INK_DEEP);
        c.rect(2, 2, 1, 20, PAL.INK_DEEP);
        c.rect(2, 21, 20, 1, PAL.WOOD_DARK);
        c.rect(21, 2, 1, 20, PAL.WOOD_DARK);
        // Tiny corner bronze studs
        [[1, 1], [22, 1], [1, 22], [22, 22]].forEach(([x, y]) => c.px(x, y, PAL.GOLD_HI));
        c.save(path.join(uiDir, 'ui_slot.png'), 2);
    }

    // 5. ui_equip_frame.png (64x64 — 32x32 native x2 gilded quick-slot frame!)
    {
        const c = new PxArt(32, 32);
        c.rect(1, 0, 30, 32, PAL.INK_DEEP);
        c.rect(0, 1, 32, 30, PAL.INK_DEEP);
        c.rect(1, 1, 30, 30, PAL.WOOD_SH);
        c.rect(2, 2, 28, 28, PAL.GOLD_SH);
        c.rect(2, 2, 28, 1, PAL.GOLD_HI);
        c.rect(2, 2, 1, 28, PAL.GOLD_BASE);
        c.rect(3, 3, 26, 26, 0x1a1312);
        c.strokeRect(3, 3, 26, 26, PAL.WOOD_DARK);
        c.rect(4, 4, 24, 1, PAL.INK_DEEP);
        // Ornate corner gold rivets
        [[1, 1], [29, 1], [1, 29], [29, 29]].forEach(([x, y]) => {
            c.rect(x, y, 2, 2, PAL.GOLD_BASE);
            c.px(x, y, PAL.GOLD_WHITE);
        });
        c.save(path.join(uiDir, 'ui_equip_frame.png'), 2);
    }

    // 6. ui_bar_hp.png & ui_bar_mp.png (160x24 — clean 80x12 native x2 bevelled glass bars!)
    const makeBar = (hi, base, sh, outName) => {
        const c = new PxArt(80, 12);
        c.rect(1, 0, 78, 12, PAL.INK_DEEP);
        c.rect(0, 1, 80, 10, PAL.INK_DEEP);
        c.rect(1, 1, 78, 10, PAL.WOOD_SH);
        c.strokeRect(2, 2, 76, 8, PAL.GOLD_SH);
        c.rect(3, 3, 74, 6, base);
        c.rect(3, 3, 74, 2, hi);
        c.rect(3, 7, 74, 2, sh);
        c.save(path.join(uiDir, outName), 2);
    };
    makeBar(PAL.GRASS_HI, PAL.GRASS_BASE, PAL.GRASS_SH, 'ui_bar_hp.png');
    makeBar(PAL.WATER_HI, PAL.WATER_BASE, PAL.WATER_SH, 'ui_bar_mp.png');

    // 7. ui_quest_journal.png (256x192), ui_worldmap_frame.png (256x192), ui_minimap_frame.png (128x128)
    writePNG(path.join(uiDir, 'ui_quest_journal.png'), drawFantasyFrame(128, 96, 0x221815, true, 2));
    writePNG(path.join(uiDir, 'ui_worldmap_frame.png'), drawFantasyFrame(128, 96, 0x201815, true, 2));
    writePNG(path.join(uiDir, 'ui_minimap_frame.png'), drawFantasyFrame(64, 64, 0x1a1413, false, 2));

    // 8. NEW V2 HUD & Dialogue Fantasy Frames
    writePNG(path.join(uiDir, 'ui_hud_frame.png'), drawFantasyFrame(124, 52, 0x1c1412, false, 2));
    writePNG(path.join(uiDir, 'ui_dialogue_frame.png'), drawFantasyFrame(304, 68, 0x1c1412, false, 2));

    // 9. ALL 6 Crisp 32x32 Skill Icons
    makeSkillIcon((c) => {
        // skill_slash
        c.line(4, 12, 12, 4, PAL.STONE_HI);
        c.line(5, 12, 12, 5, PAL.WATER_HI);
        c.line(3, 8, 8, 3, PAL.GOLD_HI);
        c.px(12, 4, PAL.WHITE);
    }).save(path.join(uiDir, 'skill_slash.png'), 2);

    makeSkillIcon((c) => {
        // skill_bow
        c.line(5, 3, 10, 6, PAL.WOOD_HI);
        c.line(10, 6, 10, 10, PAL.WOOD_BASE);
        c.line(10, 10, 5, 13, PAL.WOOD_SH);
        c.line(5, 3, 5, 13, PAL.CREAM_HI);
        c.line(4, 8, 13, 8, PAL.GOLD_HI);
        c.px(13, 8, PAL.WHITE);
    }).save(path.join(uiDir, 'skill_bow.png'), 2);

    makeSkillIcon((c) => {
        // skill_dodge (wind swoosh)
        c.line(3, 6, 12, 6, PAL.WATER_HI);
        c.line(5, 9, 13, 9, PAL.WATER_FOAM);
        c.line(3, 12, 10, 12, PAL.WATER_LT);
    }).save(path.join(uiDir, 'skill_dodge.png'), 2);

    makeSkillIcon((c) => {
        // skill_shield
        c.polygon([[4, 4], [12, 4], [11, 10], [8, 13], [5, 10]], PAL.WOOD_LT);
        c.rect(7, 6, 2, 5, PAL.GOLD_HI);
        c.line(4, 4, 12, 4, PAL.GOLD_BASE);
    }).save(path.join(uiDir, 'skill_shield.png'), 2);

    makeSkillIcon((c) => {
        // skill_gather (crossed hatchet/pick)
        c.line(4, 12, 11, 5, PAL.WOOD_HI);
        c.rect(9, 3, 4, 4, PAL.STONE_HI);
        c.px(12, 4, PAL.WHITE);
    }).save(path.join(uiDir, 'skill_gather.png'), 2);

    makeSkillIcon((c) => {
        // skill_heal (radiant emerald-gold cross)
        c.rect(7, 3, 2, 10, PAL.GRASS_HI);
        c.rect(3, 7, 10, 2, PAL.GRASS_HI);
        c.rect(7, 7, 2, 2, PAL.GOLD_WHITE);
    }).save(path.join(uiDir, 'skill_heal.png'), 2);

    console.log('[V2 UI] Generated complete carved-oak & gold RPG UI kit (18 PNGs, preserving battle_bg.png).');
}

if (require.main === module) {
    generateAllUIV2();
}

module.exports = { generateAllUIV2 };
