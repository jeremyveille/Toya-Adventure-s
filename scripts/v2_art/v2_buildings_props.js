/**
 * scripts/v2_art/v2_buildings_props.js
 * Batch 3: Complete V2 Orthogonal 3/4 Architecture, Buildings & World/Interior Props.
 * Fixes ALL isometric 45-deg violations (inn, craft_atelier, warehouse, crate),
 * upgrades all programmer-art flat buildings (forge, merchant_stall, dungeon_entrance, altar, sign, fence, workbench),
 * guarantees clean archway alpha on well.png, and adds new interior/world props (campfire, table, chair, bookshelf, rug).
 */

const fs = require('fs');
const path = require('path');
const {
    PAL,
    PxArt,
    hash2d
} = require('./palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const propsDir = path.join(rootDir, 'assets/props');
const bldDir = path.join(propsDir, 'buildings');
const decoDir = path.join(propsDir, 'decorations');

const WOOD_RAMP  = [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK];
const ROOF_TERRA = [PAL.ROOF_HI, PAL.ROOF_LT, PAL.ROOF_BASE, PAL.ROOF_SH, PAL.ROOF_DARK];
const ROOF_SLATE = [PAL.SLATE_HI, PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK];
const STONE_RAMP = [PAL.STONE_HI, PAL.STONE_LT, PAL.STONE_BASE, PAL.STONE_SH, PAL.STONE_DARK];
const ROCK_RAMP  = [PAL.ROCK_HI, PAL.ROCK_LT, PAL.ROCK_BASE, PAL.ROCK_SH, PAL.ROCK_DARK];
const GREEN_RAMP = [PAL.GRASS_HI, PAL.GRASS_LT, PAL.GRASS_BASE, PAL.GRASS_SH, PAL.GRASS_DARK];
const WILD_RAMP  = [PAL.WILD_HI, PAL.WILD_LT, PAL.WILD_BASE, PAL.WILD_SH, PAL.WILD_DARK];

// ============================================================================
// SHARED ARCHITECTURAL PIXEL-ART PRIMITIVES (Strict Orthogonal 3/4!)
// ============================================================================

function drawShingleRoof(c, x0, y0, w, h, ramp, slantLeft = 0, slantRight = 0, seed = 11) {
    const [hi, lt, base, sh, dark] = ramp;
    for (let dy = 0; dy < h; dy++) {
        const t = dy / Math.max(1, h - 1);
        const leftX = Math.round(x0 + slantLeft * (1 - t));
        const rightX = Math.round(x0 + w - slantRight * (1 - t));
        const row = Math.floor(dy / 4);
        const rowY = dy % 4;
        for (let x = leftX; x < rightX; x++) {
            const tileW = 5;
            const off = (row % 2) * 2;
            const tx = (x - x0 + off) % tileW;
            const tIdx = Math.floor((x - x0 + off) / tileW);
            const hval = hash2d(tIdx, row, seed);
            // Directional warm sunlight from top-left across roof slope
            const lightBias = ((x - leftX) / Math.max(1, rightX - leftX)) * -0.5 + (1 - t) * 0.45;
            let col = base;
            if (rowY === 3) col = dark; // deep scalloped shingle overhang
            else if (tx === 0) col = sh; // shingle vertical seam
            else if (rowY === 0) col = lightBias > 0 ? hi : lt;
            else if (lightBias + (hval - 0.5) * 0.35 > 0.22) col = lt;
            else if (lightBias + (hval - 0.5) * 0.35 < -0.22) col = sh;
            if (dy === 0 || dy === 1) col = hi; // ridge beam highlight
            c.px(x, y0 + dy, col);
        }
    }
    // Bottom eave overhang trim & shadow lip
    c.rect(x0 - 1, y0 + h, w + 2, 2, PAL.WOOD_DARK);
    c.rect(x0, y0 + h, w, 1, PAL.WOOD_LT);
}

function drawGlowingWindow(c, x, y, w, h, withFlowers = false) {
    // Timber frame
    c.rect(x - 1, y - 1, w + 2, h + 2, PAL.WOOD_DARK);
    c.rect(x, y, w, h, PAL.GOLD_SH);
    // Warm sunlit candlelight glass gradient
    c.rect(x + 1, y + 1, w - 2, h - 2, PAL.GOLD_BASE);
    c.rect(x + 1, y + 1, Math.max(1, Math.floor((w - 2) * 0.65)), Math.max(1, Math.floor((h - 2) * 0.65)), PAL.GOLD_HI);
    c.px(x + 1, y + 1, PAL.GOLD_WHITE);
    // Mullion crossbars
    const mx = x + Math.floor(w / 2);
    const my = y + Math.floor(h / 2);
    c.rect(mx, y, 1, h, PAL.WOOD_SH);
    c.rect(x, my, w, 1, PAL.WOOD_SH);
    // Wooden sill
    c.rect(x - 2, y + h + 1, w + 4, 2, PAL.WOOD_BASE);
    c.rect(x - 2, y + h + 1, w + 4, 1, PAL.WOOD_HI);
    if (withFlowers) {
        c.rect(x - 1, y + h - 1, w + 2, 2, PAL.GRASS_SH);
        c.px(x, y + h - 1, PAL.RED_HI);
        c.px(x + Math.floor(w / 2), y + h - 2, PAL.GOLD_HI);
        c.px(x + w - 1, y + h - 1, PAL.CREAM_HI);
    }
}

function drawArchedDoor(c, cx, bottomY, w, h) {
    const x0 = Math.round(cx - w / 2);
    const y0 = bottomY - h;
    // Stone/timber arch surround
    c.rect(x0 - 2, y0 + 2, w + 4, h - 2, PAL.WOOD_DARK);
    c.ellipse(cx, y0 + 3, w / 2 + 2, 4, PAL.WOOD_DARK);
    c.ellipse(cx, y0 + 3, w / 2 + 1, 3, PAL.WOOD_SH);
    // Plank door body
    c.woodRect(x0, y0 + 3, w, h - 3, WOOD_RAMP, false, 3, 44);
    c.ellipse(cx, y0 + 3, w / 2, 2.5, PAL.WOOD_BASE);
    // Iron strap hinges & gold ring handle
    c.rect(x0 + 1, y0 + 6, 4, 1, PAL.SLATE_DARK);
    c.rect(x0 + 1, bottomY - 5, 4, 1, PAL.SLATE_DARK);
    c.rect(x0 + w - 4, y0 + Math.floor(h * 0.55), 2, 2, PAL.GOLD_HI);
    // Stone doorstep
    c.rect(x0 - 2, bottomY, w + 4, 2, PAL.STONE_BASE);
    c.rect(x0 - 2, bottomY, w + 4, 1, PAL.STONE_HI);
}

// ============================================================================
// 1. BUILDINGS (ALL STRICT ORTHOGONAL 3/4)
// ============================================================================

function makeHouse(altSlate = false) {
    // Native 96x120 -> 192x240
    const c = new PxArt(96, 120);
    const roofRamp = altSlate ? ROOF_SLATE : ROOF_TERRA;

    // Stone chimney (top right)
    c.stoneWallRect(66, 18, 12, 24, STONE_RAMP, 5, 4, 17);
    c.rect(65, 16, 14, 3, PAL.STONE_DARK);
    c.rect(66, 16, 12, 1, PAL.STONE_HI);
    // Soft smoke wisps
    c.ellipse(72, 12, 3, 2, PAL.CREAM_SH);
    c.ellipse(74, 8, 2.5, 1.5, PAL.CREAM_HI);

    // Lower story walls (y=68..116, x=12..84)
    c.rect(12, 68, 72, 48, PAL.CREAM_BASE);
    // Wall shadow directly under roof eave
    c.rect(12, 68, 72, 5, PAL.CREAM_SH);
    // Stone foundation plinth
    c.stoneWallRect(11, 108, 74, 9, STONE_RAMP, 7, 4, 23);
    // Half-timber vertical & horizontal beams
    c.rect(12, 68, 5, 40, PAL.WOOD_SH);
    c.rect(13, 68, 2, 40, PAL.WOOD_LT);
    c.rect(79, 68, 5, 40, PAL.WOOD_DARK);
    c.rect(79, 68, 2, 40, PAL.WOOD_SH);
    c.rect(12, 68, 72, 3, PAL.WOOD_SH);
    c.rect(12, 105, 72, 3, PAL.WOOD_SH);

    // Pitched roof (y=32..68)
    drawShingleRoof(c, 8, 32, 80, 36, roofRamp, 10, 10, altSlate ? 55 : 22);

    // Center half-timber gable triangle protruding forward (Minish Cap style!)
    const gTopX = 48, gTopY = 24, gBaseY = 66;
    const gablePts = [[gTopX, gTopY], [22, gBaseY], [74, gBaseY]];
    c.polygon(gablePts, PAL.CREAM_BASE);
    // Timber cross-bracing inside gable
    c.rect(46, 30, 4, 36, PAL.WOOD_SH);
    c.rect(47, 30, 1, 36, PAL.WOOD_LT);
    c.rect(28, 52, 40, 3, PAL.WOOD_SH);
    c.line(32, 52, 46, 36, PAL.WOOD_SH);
    c.line(64, 52, 50, 36, PAL.WOOD_SH);
    // Gable roof verge boards
    c.thickLine(gTopX, gTopY - 1, 19, gBaseY + 1, 2.5, roofRamp[2]);
    c.thickLine(gTopX, gTopY - 1, 77, gBaseY + 1, 2.5, roofRamp[3]);
    c.line(gTopX, gTopY - 3, 18, gBaseY, roofRamp[0]);
    c.line(gTopX, gTopY - 3, 78, gBaseY, roofRamp[1]);
    // Gable dormer window
    drawGlowingWindow(c, 42, 42, 12, 13, false);

    // Ground floor arched oak door & glowing flower-box windows
    drawArchedDoor(c, 48, 115, 18, 28);
    drawGlowingWindow(c, 21, 79, 13, 14, true);
    drawGlowingWindow(c, 62, 79, 13, 14, true);

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeInn() {
    // Native 128x128 -> 256x256 (STRICT ORTHOGONAL 3/4 TWO-STORY TAVERN!)
    const c = new PxArt(128, 128);
    // Tall stone chimney left
    c.stoneWallRect(22, 10, 13, 28, STONE_RAMP, 5, 4, 31);
    c.rect(21, 8, 15, 3, PAL.STONE_DARK);
    c.rect(22, 8, 13, 1, PAL.STONE_HI);

    // Ground floor stone & timber tavern base (y=86..124)
    c.stoneWallRect(12, 86, 104, 38, ROCK_RAMP, 8, 5, 41);
    c.rect(12, 86, 104, 4, PAL.WOOD_DARK);
    // Upper story overhanging cream plaster & half-timbered bay (y=56..86)
    c.rect(8, 56, 112, 30, PAL.CREAM_BASE);
    c.rect(8, 56, 112, 4, PAL.CREAM_SH);
    // Timber posts across upper story
    [8, 34, 62, 90, 116].forEach((bx) => {
        c.rect(bx, 56, 4, 30, PAL.WOOD_SH);
        c.rect(bx + 1, 56, 1, 30, PAL.WOOD_LT);
    });
    c.rect(8, 83, 112, 4, PAL.WOOD_BASE);
    c.rect(8, 83, 112, 1, PAL.WOOD_HI);

    // Grand warm terracotta hip roof (y=18..56)
    drawShingleRoof(c, 6, 18, 116, 38, ROOF_TERRA, 14, 14, 63);
    // Center roof crest beam
    c.rect(20, 16, 88, 3, PAL.WOOD_DARK);
    c.rect(21, 16, 86, 1, PAL.GOLD_BASE);

    // 3 glowing upper inn windows
    drawGlowingWindow(c, 16, 63, 14, 14, true);
    drawGlowingWindow(c, 57, 63, 14, 14, true);
    drawGlowingWindow(c, 98, 63, 14, 14, true);

    // Ground floor grand double door + twin lantern windows
    drawArchedDoor(c, 64, 122, 22, 30);
    drawGlowingWindow(c, 22, 94, 16, 14, false);
    drawGlowingWindow(c, 90, 94, 16, 14, false);

    // Hanging golden tavern signboard on iron bracket
    c.rect(42, 88, 10, 2, PAL.SLATE_DARK);
    c.rect(43, 90, 10, 9, PAL.WOOD_SH);
    c.strokeRect(43, 90, 10, 9, PAL.GOLD_BASE);
    c.rect(46, 92, 4, 5, PAL.GOLD_HI); // golden mug emblem

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeForge() {
    // Native 96x96 -> 192x192 (RICH PIXEL-ART SMITHY — NO MORE FLAT BOXES!)
    const c = new PxArt(96, 96);

    // Tall smoky stone forge chimney (right)
    c.stoneWallRect(62, 6, 18, 28, STONE_RAMP, 6, 4, 71);
    c.rect(60, 4, 22, 3, PAL.STONE_DARK);
    c.rect(61, 4, 20, 1, PAL.STONE_HI);
    // Warm rising chimney smoke puffs
    c.ellipse(72, 2, 4, 2, PAL.STONE_LT);

    // Open stone-and-timber smithy bay (y=52..92)
    c.stoneWallRect(10, 52, 76, 40, STONE_RAMP, 7, 5, 79);
    // Deep recessed smithy interior shadow
    c.rect(16, 56, 64, 33, PAL.INK_SOFT);
    // Heavy oak support pillars
    [10, 46, 81].forEach((px) => {
        c.woodRect(px, 52, 5, 40, WOOD_RAMP, false, 3, 83);
    });
    // Stone hearth floor lip
    c.rect(9, 89, 78, 4, PAL.STONE_BASE);
    c.rect(9, 89, 78, 1, PAL.STONE_HI);

    // Blazing brick forge furnace (left bay x=18..43)
    c.stoneWallRect(18, 59, 25, 30, ROCK_RAMP, 6, 4, 88);
    // Furnace firebox arch with glowing layered flames!
    c.ellipse(30, 81, 9, 8, PAL.INK_DEEP);
    c.rect(21, 80, 18, 9, PAL.INK_DEEP);
    c.ellipse(30, 83, 8, 6, PAL.FIRE_DARK);
    c.ellipse(30, 84, 6.5, 5, PAL.FIRE_MID);
    c.ellipse(30, 85, 4.5, 3.5, PAL.FIRE_LT);
    c.ellipse(30, 86, 2.5, 2, PAL.FIRE_HOT);
    // Flying ember sparks
    c.px(26, 75, PAL.FIRE_LT);
    c.px(34, 74, PAL.GOLD_HI);
    c.px(31, 72, PAL.FIRE_HOT);

    // Right smithy bay (x=52..79): Weapon rack, quench barrel & iron anvil!
    // Oak shelf + hanging freshly forged iron blade
    c.rect(53, 60, 25, 3, PAL.WOOD_BASE);
    c.rect(53, 60, 25, 1, PAL.WOOD_HI);
    c.rect(58, 63, 2, 11, PAL.STONE_HI);
    c.px(58, 64, PAL.WHITE);
    c.rect(56, 65, 6, 2, PAL.GOLD_BASE);
    // Iron tongs hanging next to blade
    c.line(68, 63, 66, 72, PAL.SLATE_LT);
    c.line(70, 63, 72, 72, PAL.SLATE_LT);

    // Quench water barrel
    c.woodRect(53, 77, 10, 12, WOOD_RAMP, false, 3, 92);
    c.rect(53, 80, 10, 1, PAL.SLATE_DARK);
    c.rect(53, 86, 10, 1, PAL.SLATE_DARK);
    c.ellipse(58, 77, 4.5, 1.8, PAL.WATER_LT);
    c.px(57, 76, PAL.WATER_FOAM);

    // Forged heavy steel anvil on solid oak stump
    c.woodRect(67, 81, 10, 8, WOOD_RAMP, false, 3, 95);
    c.rect(66, 76, 13, 3, PAL.SLATE_LT);
    c.rect(65, 75, 15, 2, PAL.STONE_HI);
    c.rect(68, 79, 8, 3, PAL.SLATE_SH);
    c.px(64, 76, PAL.STONE_HI); // anvil horn!

    // Steep blue-slate shingle roof (y=18..52)
    drawShingleRoof(c, 6, 18, 84, 34, ROOF_SLATE, 9, 9, 99);
    // Heavy ridge beam
    c.rect(15, 16, 66, 4, PAL.WOOD_SH);
    c.rect(16, 16, 64, 2, PAL.WOOD_LT);

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeCraftAtelier() {
    // Native 96x96 -> 192x192 (STRICT ORTHOGONAL 3/4 CRAFT WORKSHOP!)
    const c = new PxArt(96, 96);
    // Timber-framed open workshop bay (y=48..92)
    c.rect(12, 48, 72, 44, PAL.CREAM_SH);
    c.rect(16, 54, 64, 34, PAL.WOOD_DEEP);
    // Oak corner & center beams
    [10, 81].forEach((px) => c.woodRect(px, 48, 5, 44, WOOD_RAMP, false, 3, 102));
    c.rect(10, 88, 76, 4, PAL.WOOD_SH);
    c.rect(10, 88, 76, 1, PAL.WOOD_HI);

    // Interior lumber stack (left) & crafting workbench (right)
    c.woodRect(18, 72, 22, 16, WOOD_RAMP, true, 4, 105);
    // Workbench with blueprint & golden tools
    c.woodRect(46, 73, 32, 6, WOOD_RAMP, true, 3, 108);
    c.rect(48, 79, 4, 10, PAL.WOOD_SH);
    c.rect(72, 79, 4, 10, PAL.WOOD_DARK);
    c.rect(52, 74, 10, 4, PAL.BLUE_HI); // blueprint scroll
    c.rect(53, 75, 8, 2, PAL.CREAM_HI);
    c.rect(66, 73, 6, 2, PAL.STONE_HI); // hand saw

    // Warm sunlit golden-oak shingled gable roof (y=14..48)
    drawShingleRoof(c, 6, 16, 84, 32, [PAL.GOLD_HI, PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH], 12, 12, 111);
    c.rect(18, 14, 60, 3, PAL.WOOD_SH);
    c.rect(19, 14, 58, 1, PAL.GOLD_HI);

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeMerchantStall() {
    // Native 64x64 -> 128x128 (RICH PIXEL-ART MARKET STALL!)
    const c = new PxArt(64, 64);

    // Timber corner posts & warm shadowed stall interior
    c.rect(9, 24, 46, 34, PAL.WOOD_DEEP);
    c.woodRect(7, 22, 4, 38, WOOD_RAMP, false, 3, 120);
    c.woodRect(53, 22, 4, 38, WOOD_RAMP, false, 3, 121);

    // Wooden merchant counter (y=40..60)
    c.woodRect(8, 41, 48, 18, WOOD_RAMP, false, 6, 123);
    // Countertop ledge (top-left sunlit!)
    c.rect(6, 38, 52, 4, PAL.WOOD_BASE);
    c.rect(6, 38, 52, 2, PAL.WOOD_HI);
    c.rect(6, 42, 52, 1, PAL.WOOD_DARK);

    // Detailed RPG wares displayed on counter!
    // 1. Ruby Health Potion bottle
    c.ellipse(16, 35, 3, 3.2, PAL.RED_BASE);
    c.px(15, 34, PAL.RED_HI);
    c.rect(15, 30, 2, 2, PAL.CREAM_BASE);
    // 2. Sapphire Mana Potion bottle
    c.ellipse(24, 35, 3, 3.2, PAL.WATER_BASE);
    c.px(23, 34, PAL.WATER_FOAM);
    c.rect(23, 30, 2, 2, PAL.CREAM_BASE);
    // 3. Basket of fresh medicinal herbs & berries
    c.rect(31, 34, 9, 4, PAL.WOOD_SH);
    c.ellipse(35, 33, 4.5, 2.5, PAL.GRASS_BASE);
    c.px(33, 32, PAL.GRASS_HI);
    c.px(37, 32, PAL.RED_LT);
    // 4. Bulging leather gold coin pouch
    c.ellipse(46, 35, 3.8, 3, PAL.GOLD_SH);
    c.ellipse(45, 34, 2.2, 2, PAL.GOLD_HI);
    c.rect(45, 31, 3, 2, PAL.GOLD_BASE);

    // Hanging warm brass lantern under awning right
    c.line(51, 24, 51, 27, PAL.SLATE_DARK);
    c.rect(49, 27, 4, 5, PAL.GOLD_BASE);
    c.rect(50, 28, 2, 3, PAL.GOLD_WHITE);

    // Striped crimson & cream canvas awning (y=6..26) with shaded folds & scalloped fringe!
    const stripeW = 7;
    for (let y = 6; y < 25; y++) {
        const t = (y - 6) / 18;
        const xLeft = Math.round(7 - t * 3);
        const xRight = Math.round(57 + t * 3);
        for (let x = xLeft; x < xRight; x++) {
            const sIdx = Math.floor((x - 4) / stripeW);
            const isRed = (sIdx % 2) === 0;
            const sx = (x - 4) % stripeW;
            let col;
            if (isRed) {
                col = y < 10 ? PAL.RED_LT : y > 20 ? PAL.RED_SH : PAL.RED_BASE;
                if (sx === 0) col = PAL.RED_LT;
                if (sx === stripeW - 1) col = PAL.RED_SH;
            } else {
                col = y < 10 ? PAL.CREAM_HI : y > 20 ? PAL.CREAM_DARK : PAL.CREAM_BASE;
                if (sx === 0) col = PAL.CREAM_HI;
                if (sx === stripeW - 1) col = PAL.CREAM_SH;
            }
            c.px(x, y, col);
        }
    }
    // Scalloped hanging awning valance
    for (let x = 4; x < 60; x++) {
        const sIdx = Math.floor((x - 4) / stripeW);
        const sx = (x - 4) % stripeW;
        const drop = (sx >= 1 && sx <= stripeW - 2) ? ((sx >= 2 && sx <= stripeW - 3) ? 3 : 2) : 1;
        const col = (sIdx % 2 === 0) ? PAL.RED_DARK : PAL.CREAM_DARK;
        for (let dy = 0; dy < drop; dy++) c.px(x, 25 + dy, col);
    }

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeWarehouse() {
    // Native 112x112 -> 224x224 (STRICT ORTHOGONAL 3/4 STOREHOUSE!)
    const c = new PxArt(112, 112);
    // Heavy stone foundation & timber-plank barn facade
    c.woodRect(12, 52, 88, 54, WOOD_RAMP, false, 6, 130);
    c.stoneWallRect(10, 96, 92, 12, STONE_RAMP, 8, 5, 131);
    // Double barn doors with X-bracing & iron hinges
    c.woodRect(38, 68, 36, 38, [PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK, PAL.WOOD_DEEP], false, 5, 132);
    c.rect(55, 68, 2, 38, PAL.INK);
    c.line(40, 70, 54, 104, PAL.WOOD_LT);
    c.line(54, 70, 40, 104, PAL.WOOD_LT);
    c.line(58, 70, 72, 104, PAL.WOOD_LT);
    c.line(72, 70, 58, 104, PAL.WOOD_LT);
    // Steep slate storehouse roof
    drawShingleRoof(c, 6, 14, 100, 40, ROOF_SLATE, 16, 16, 135);
    // Loft hoist beam protruding at top
    c.rect(53, 18, 6, 14, PAL.WOOD_DARK);
    c.rect(54, 19, 4, 12, PAL.WOOD_HI);
    c.line(56, 32, 56, 46, PAL.CREAM_DARK);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeWell() {
    // Native 48x48 -> 96x96 (CLEAN ARCHWAY ALPHA, 0 WHITE PIXELS, CRISP MASONRY!)
    const c = new PxArt(48, 48);
    // Timber support posts (left & right — open transparent archway in the middle!)
    c.woodRect(11, 16, 4, 18, WOOD_RAMP, false, 2, 140);
    c.woodRect(33, 16, 4, 18, WOOD_RAMP, false, 2, 141);
    // Iron crank & wooden winch bar with hanging rope & bucket
    c.rect(14, 21, 20, 2, PAL.WOOD_SH);
    c.rect(14, 21, 20, 1, PAL.WOOD_HI);
    c.rect(37, 20, 2, 4, PAL.SLATE_LT);
    c.line(24, 23, 24, 29, PAL.CREAM_DARK);
    c.rect(22, 28, 5, 4, PAL.WOOD_BASE);
    c.rect(22, 28, 5, 1, PAL.SLATE_LT);

    // Curved stone well basin (y=30..44)
    c.ellipse(24, 42, 13, 4, PAL.STONE_DARK);
    c.stoneWallRect(11, 31, 26, 11, STONE_RAMP, 6, 4, 143);
    // Clean elliptical stone rim + shimmering turquoise well water inside!
    c.ellipse(24, 31, 13, 4.5, PAL.STONE_BASE);
    c.ellipse(24, 30.5, 12, 3.8, PAL.STONE_HI);
    c.ellipse(24, 31.2, 9.5, 2.7, PAL.WATER_SH);
    c.ellipse(23.5, 31, 7, 1.8, PAL.WATER_LT);
    c.px(21, 30, PAL.WATER_FOAM);
    c.px(22, 30, PAL.WATER_FOAM);

    // Pitched sunlit shingle roof over well (y=4..17)
    drawShingleRoof(c, 6, 5, 36, 13, ROOF_TERRA, 6, 6, 145);
    c.rect(12, 4, 24, 2, PAL.WOOD_SH);
    c.rect(13, 4, 22, 1, PAL.WOOD_HI);

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeDungeonEntrance() {
    // Native 96x80 -> 192x160 (ANCIENT MOSSY RUNESTONE MONOLITH PORTAL!)
    const c = new PxArt(96, 80);

    // Outer stepped ancient monolith stonework
    c.stoneWallRect(8, 12, 80, 64, STONE_RAMP, 10, 7, 150);
    // Carved top cornice & beveled lintel
    c.rect(5, 8, 86, 6, PAL.STONE_BASE);
    c.rect(5, 8, 86, 2, PAL.STONE_HI);
    c.rect(5, 13, 86, 2, PAL.STONE_DARK);
    // Flanking heavy carved stone pilasters
    c.stoneWallRect(10, 14, 14, 62, ROCK_RAMP, 7, 6, 151);
    c.stoneWallRect(72, 14, 14, 62, ROCK_RAMP, 7, 6, 152);

    // Deep arched portal cavity descending into shadow
    c.ellipse(48, 38, 19, 14, PAL.STONE_DARK);
    c.rect(29, 38, 38, 38, PAL.INK_DEEP);
    c.ellipse(48, 39, 17, 12, PAL.INK_DEEP);
    // Carved keystone & glowing ancient cyan rune seal above arch
    c.rect(45, 20, 6, 6, PAL.STONE_HI);
    c.px(47, 22, PAL.WATER_HI);
    c.px(48, 22, PAL.WATER_FOAM);
    c.px(48, 23, PAL.WATER_LT);
    // Descending weathered stone steps at threshold
    c.rect(31, 66, 34, 4, PAL.STONE_SH);
    c.rect(31, 66, 34, 1, PAL.STONE_LT);
    c.rect(29, 70, 38, 4, PAL.STONE_BASE);
    c.rect(29, 70, 38, 1, PAL.STONE_HI);
    c.rect(27, 74, 42, 4, PAL.STONE_LT);
    c.rect(27, 74, 42, 1, PAL.CREAM_BASE);

    // Twin carved stone braziers with flickering arcane cyan flames!
    [17, 79].forEach((bx) => {
        c.rect(bx - 5, 50, 10, 12, PAL.SLATE_SH);
        c.rect(bx - 6, 48, 12, 3, PAL.SLATE_LT);
        c.ellipse(bx, 44, 4.5, 5, PAL.WATER_BASE);
        c.ellipse(bx, 44, 3, 3.8, PAL.WATER_HI);
        c.ellipse(bx, 45, 1.5, 2, PAL.WATER_FOAM);
        c.px(bx, 38, PAL.WATER_FOAM);
    });

    // Lush creeping forest moss & hanging vines draping the top cornice!
    c.foliagePuff(20, 10, 10, 4, GREEN_RAMP, 155);
    c.foliagePuff(74, 11, 12, 4.5, WILD_RAMP, 156);
    c.line(15, 14, 14, 24, PAL.WILD_SH);
    c.line(82, 14, 83, 27, PAL.WILD_SH);

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeCaveEntrance() {
    // Native 80x64 -> 160x128
    const c = new PxArt(80, 64);
    c.litEllipse(40, 42, 34, 22, ROCK_RAMP, 160);
    c.litEllipse(24, 34, 18, 16, ROCK_RAMP, 161);
    c.litEllipse(56, 34, 18, 16, ROCK_RAMP, 162);
    c.litEllipse(40, 24, 22, 14, ROCK_RAMP, 163);
    // Dark cavern mouth
    c.ellipse(40, 46, 16, 14, PAL.INK_DEEP);
    c.rect(24, 46, 32, 16, PAL.INK_DEEP);
    // Mine timber arch supports
    c.woodRect(22, 34, 4, 28, WOOD_RAMP, false, 2, 164);
    c.woodRect(54, 34, 4, 28, WOOD_RAMP, false, 2, 165);
    c.woodRect(20, 31, 40, 4, WOOD_RAMP, true, 2, 166);
    // Moss cap
    c.foliagePuff(34, 15, 14, 5, GREEN_RAMP, 167);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeAltar() {
    // Native 48x48 -> 96x96 (SCULPTED RUNIC ALTAR WITH FLOATING CRYSTAL!)
    const c = new PxArt(48, 48);
    // Two-tier carved stone dais
    c.rect(8, 37, 32, 7, PAL.STONE_SH);
    c.rect(8, 37, 32, 2, PAL.STONE_HI);
    c.rect(12, 31, 24, 7, PAL.STONE_BASE);
    c.rect(12, 31, 24, 2, PAL.STONE_HI);
    // Central carved runestone pedestal
    c.stoneWallRect(15, 17, 18, 15, STONE_RAMP, 6, 5, 170);
    c.rect(13, 15, 22, 3, PAL.STONE_HI);
    c.rect(13, 17, 22, 1, PAL.STONE_DARK);
    // Glowing etched cyan rune emblem on front face
    c.line(24, 20, 24, 29, PAL.WATER_HI);
    c.line(20, 24, 28, 24, PAL.WATER_HI);
    c.px(24, 24, PAL.WATER_FOAM);
    c.px(21, 21, PAL.WATER_LT);
    c.px(27, 21, PAL.WATER_LT);
    // Floating levitating arcane crystal diamond above altar!
    const pts = [[24, 3], [29, 9], [24, 14], [19, 9]];
    c.polygon(pts, PAL.WATER_BASE);
    c.polygon([[24, 3], [24, 14], [19, 9]], PAL.WATER_HI);
    c.px(23, 6, PAL.WATER_FOAM);
    c.px(22, 8, PAL.WHITE);
    // Subtle moss on base corners
    c.rect(9, 36, 4, 2, PAL.WILD_LT);
    c.rect(35, 36, 4, 2, PAL.WILD_SH);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeStatue() {
    // Native 32x48 -> 64x96
    const c = new PxArt(32, 48);
    // Pedestal
    c.rect(7, 36, 18, 9, PAL.STONE_BASE);
    c.rect(7, 36, 18, 2, PAL.STONE_HI);
    c.rect(9, 32, 14, 5, PAL.STONE_LT);
    // Hooded robed guardian statue
    c.polygon([[16, 8], [23, 18], [22, 33], [10, 33], [9, 18]], PAL.STONE_BASE);
    c.polygon([[16, 8], [16, 33], [10, 33], [9, 18]], PAL.STONE_LT);
    c.ellipse(16, 12, 5, 5, PAL.STONE_HI);
    c.ellipse(16, 13, 3, 3, PAL.STONE_DARK); // hood shadow
    c.rect(15, 19, 2, 12, PAL.STONE_HI); // carved sword held vertically
    c.rect(12, 22, 8, 2, PAL.STONE_HI);
    c.foliagePuff(11, 35, 4, 2, WILD_RAMP, 175);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeRuinPillar() {
    // Native 32x40 -> 64x80
    const c = new PxArt(32, 40);
    // Base block
    c.rect(7, 31, 18, 6, PAL.ROCK_BASE);
    c.rect(7, 31, 18, 2, PAL.ROCK_HI);
    // Fluted broken marble/limestone column
    c.rect(10, 10, 12, 22, PAL.ROCK_BASE);
    c.rect(10, 10, 4, 22, PAL.ROCK_LT);
    c.rect(11, 11, 2, 20, PAL.ROCK_HI);
    c.rect(19, 10, 3, 22, PAL.ROCK_SH);
    // Jagged broken top
    c.polygon([[10, 11], [13, 6], [17, 9], [22, 7], [22, 12], [10, 12]], PAL.ROCK_HI);
    // Fluting grooves
    c.line(14, 12, 14, 30, PAL.ROCK_SH);
    c.line(18, 12, 18, 30, PAL.ROCK_DARK);
    // Draped emerald ivy vine
    c.foliagePuff(19, 13, 5, 3, GREEN_RAMP, 180);
    c.foliagePuff(13, 24, 4, 2.5, WILD_RAMP, 181);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// 2. WORLD & INTERIOR PROPS (ALL STRICT ORTHOGONAL 3/4)
// ============================================================================

function makeBridgeProp(stone = false) {
    // Native 64x32 -> 128x64
    const c = new PxArt(64, 32);
    if (stone) {
        c.stoneWallRect(2, 6, 60, 20, STONE_RAMP, 8, 5, 190);
        c.rect(2, 4, 60, 4, PAL.STONE_HI);
        c.rect(2, 24, 60, 4, PAL.STONE_SH);
    } else {
        c.woodRect(2, 6, 60, 20, WOOD_RAMP, false, 5, 191);
        c.rect(2, 4, 60, 3, PAL.WOOD_SH);
        c.rect(2, 4, 60, 1, PAL.WOOD_HI);
        c.rect(2, 25, 60, 3, PAL.WOOD_SH);
        for (let x = 6; x < 60; x += 12) {
            c.rect(x, 2, 4, 6, PAL.WOOD_BASE);
            c.rect(x, 24, 4, 6, PAL.WOOD_BASE);
        }
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeCliffProp() {
    // Native 32x32 -> 64x64 (100% rocky stratified cliff, zero green border!)
    const c = new PxArt(32, 32);
    c.fill(PAL.ROCK_SH);
    const strata = [
        [0, 6, PAL.ROCK_LT, PAL.ROCK_HI],
        [6, 15, PAL.ROCK_BASE, PAL.ROCK_LT],
        [15, 24, PAL.ROCK_SH, PAL.ROCK_BASE],
        [24, 32, PAL.ROCK_DARK, PAL.ROCK_SH]
    ];
    for (const [y0, y1, main, hi] of strata) {
        for (let y = y0; y < y1; y++) {
            for (let x = 0; x < 32; x++) {
                const wav = Math.round(Math.sin(x * 0.35 + y0) * 1.1);
                c.px(x, y, y === y0 + Math.max(0, wav) ? hi : main);
            }
        }
    }
    [6, 16, 25].forEach((fx, i) => {
        c.line(fx, 2, fx + (i % 2 ? 1 : -1), 30, PAL.ROCK_DARK);
        c.line(fx + 1, 2, fx + 1 + (i % 2 ? 1 : -1), 29, PAL.ROCK_HI);
    });
    return c;
}

function makeWorkbench() {
    const c = new PxArt(32, 32);
    // Sturdy shaded oak table legs & bottom shelf
    c.rect(5, 19, 4, 9, PAL.WOOD_SH);
    c.rect(23, 19, 4, 9, PAL.WOOD_DARK);
    c.rect(8, 23, 16, 3, PAL.WOOD_SH);
    // Thick bevelled oak tabletop
    c.woodRect(3, 11, 26, 9, WOOD_RAMP, true, 3, 200);
    c.rect(3, 11, 26, 1, PAL.WOOD_HI);
    c.rect(3, 19, 26, 2, PAL.WOOD_DARK);
    // Blueprint parchment scroll + blacksmith hammer + nails
    c.rect(6, 12, 9, 6, PAL.CREAM_HI);
    c.line(7, 14, 13, 14, PAL.BLUE_BASE);
    c.line(7, 16, 12, 16, PAL.BLUE_BASE);
    // Hammer
    c.line(18, 17, 23, 13, PAL.WOOD_DARK);
    c.rect(22, 12, 4, 3, PAL.SLATE_LT);
    c.px(22, 12, PAL.STONE_HI);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeSign() {
    const c = new PxArt(32, 32);
    // Sturdy post
    c.woodRect(14, 18, 4, 10, WOOD_RAMP, false, 2, 205);
    // Bevelled wooden notice board
    c.woodRect(6, 8, 20, 11, WOOD_RAMP, true, 3, 206);
    c.rect(6, 8, 20, 1, PAL.WOOD_HI);
    // Painted/carved arrow & lines on board
    c.rect(9, 11, 12, 1, PAL.WOOD_DEEP);
    c.rect(9, 14, 9, 1, PAL.WOOD_DEEP);
    c.px(22, 11, PAL.GOLD_HI);
    // Tiny grass tuft at post base
    c.px(12, 27, PAL.GRASS_SH);
    c.px(13, 26, PAL.GRASS_LT);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeFence() {
    const c = new PxArt(32, 32);
    // Two horizontal oak rails
    c.woodRect(2, 13, 28, 3, WOOD_RAMP, true, 3, 210);
    c.woodRect(2, 20, 28, 3, WOOD_RAMP, true, 3, 211);
    // Left & right bevelled posts
    [5, 22].forEach((px) => {
        c.woodRect(px, 9, 5, 19, WOOD_RAMP, false, 2, 212);
        c.rect(px, 9, 5, 2, PAL.WOOD_HI);
    });
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeGate(open = false) {
    const c = new PxArt(32, 32);
    // Heavy outer stone-footed timber gateposts
    c.woodRect(2, 6, 6, 22, WOOD_RAMP, false, 3, 215);
    c.woodRect(24, 6, 6, 22, WOOD_RAMP, false, 3, 216);
    c.rect(2, 6, 6, 2, PAL.WOOD_HI);
    c.rect(24, 6, 6, 2, PAL.WOOD_HI);
    if (!open) {
        // Closed heavy iron-banded timber gate
        c.woodRect(8, 10, 16, 16, WOOD_RAMP, false, 4, 217);
        c.rect(8, 13, 16, 2, PAL.SLATE_DARK);
        c.rect(8, 21, 16, 2, PAL.SLATE_DARK);
        c.rect(15, 16, 3, 3, PAL.GOLD_BASE); // brass lock!
        c.px(15, 16, PAL.GOLD_HI);
    } else {
        // Open gate leaves folded outward
        c.woodRect(7, 10, 4, 15, WOOD_RAMP, false, 2, 218);
        c.woodRect(21, 10, 4, 15, WOOD_RAMP, false, 2, 219);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeChest(opened = false) {
    const c = new PxArt(32, 32);
    if (!opened) {
        // Closed oak & burnished gold treasure chest
        c.woodRect(7, 14, 18, 13, WOOD_RAMP, true, 4, 220);
        // Domed top lid
        c.rect(8, 11, 16, 4, PAL.WOOD_LT);
        c.rect(9, 10, 14, 2, PAL.WOOD_HI);
        // Gold corner bands & central lock clasp
        c.rect(7, 11, 2, 16, PAL.GOLD_BASE);
        c.rect(23, 11, 2, 16, PAL.GOLD_SH);
        c.rect(7, 16, 18, 2, PAL.GOLD_BASE);
        c.rect(14, 15, 4, 5, PAL.GOLD_HI);
        c.rect(15, 17, 2, 2, PAL.INK);
    } else {
        // Open chest with raised lid & warm golden interior glint!
        c.rect(7, 7, 18, 8, PAL.WOOD_DARK);
        c.rect(8, 8, 16, 6, PAL.WOOD_SH);
        c.rect(7, 7, 18, 2, PAL.GOLD_BASE);
        c.woodRect(7, 15, 18, 12, WOOD_RAMP, true, 4, 221);
        c.rect(9, 15, 14, 4, PAL.INK_DEEP);
        c.rect(11, 16, 10, 2, PAL.GOLD_BASE); // remaining gold glint
        c.px(14, 16, PAL.GOLD_WHITE);
        c.rect(7, 15, 2, 12, PAL.GOLD_BASE);
        c.rect(23, 15, 2, 12, PAL.GOLD_SH);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeBarrel() {
    const c = new PxArt(32, 32);
    c.ellipse(16, 25, 7, 3, PAL.WOOD_DARK);
    c.woodRect(9, 11, 14, 15, WOOD_RAMP, false, 3, 225);
    // Curved belly bulge
    c.rect(8, 14, 1, 9, PAL.WOOD_LT);
    c.rect(23, 14, 1, 9, PAL.WOOD_DARK);
    // Top rim ellipse
    c.ellipse(16, 11, 7, 3, PAL.WOOD_SH);
    c.ellipse(16, 11, 5.5, 2, PAL.WOOD_HI);
    // Iron hoops
    c.rect(8, 15, 16, 2, PAL.SLATE_SH);
    c.rect(9, 15, 7, 1, PAL.SLATE_HI);
    c.rect(8, 22, 16, 2, PAL.SLATE_DARK);
    c.rect(9, 22, 7, 1, PAL.SLATE_LT);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeCrate() {
    // STRICT ORTHOGONAL 3/4 CARGO CRATE (FIXED FROM ISOMETRIC!)
    const c = new PxArt(32, 32);
    // Top lid face (3/4 top-down depth)
    c.woodRect(7, 9, 18, 6, [PAL.WOOD_HI, PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH], true, 3, 230);
    // Front face
    c.woodRect(7, 15, 18, 13, WOOD_RAMP, true, 4, 231);
    // Outer reinforced oak frame & diagonal brace
    c.strokeRect(7, 15, 18, 13, PAL.WOOD_SH);
    c.strokeRect(8, 16, 16, 11, PAL.WOOD_LT);
    c.thickLine(9, 25, 22, 17, 1.1, PAL.WOOD_BASE);
    c.line(9, 24, 21, 16, PAL.WOOD_HI);
    // Corner iron nails
    [[8, 16], [23, 16], [8, 26], [23, 26]].forEach(([nx, ny]) => c.px(nx, ny, PAL.SLATE_HI));
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeLantern() {
    const c = new PxArt(32, 32);
    // Stone base & wrought-iron pole
    c.rect(12, 25, 8, 4, PAL.STONE_SH);
    c.rect(13, 25, 6, 1, PAL.STONE_HI);
    c.rect(15, 8, 2, 18, PAL.SLATE_DARK);
    c.rect(15, 8, 1, 17, PAL.SLATE_LT);
    // Curved hanging bracket
    c.rect(15, 7, 8, 2, PAL.SLATE_DARK);
    c.rect(21, 9, 2, 2, PAL.SLATE_SH);
    // Glowing brass & warm firelight lantern cage
    c.rect(19, 11, 6, 2, PAL.SLATE_DARK);
    c.rect(19, 13, 6, 6, PAL.GOLD_BASE);
    c.rect(20, 14, 4, 4, PAL.GOLD_HI);
    c.rect(21, 15, 2, 2, PAL.GOLD_WHITE);
    c.rect(19, 19, 6, 2, PAL.SLATE_DARK);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// 3. NEW V2 INTERIOR & WORLD DECORATION PROPS
// ============================================================================

function makeCampfire() {
    const c = new PxArt(32, 32);
    // Ring of hearth stones
    [[10, 23], [14, 25], [19, 25], [22, 22], [11, 19], [21, 19]].forEach(([sx, sy]) => {
        c.ellipse(sx, sy, 2.6, 2, PAL.STONE_SH);
        c.px(sx - 1, sy - 1, PAL.STONE_HI);
    });
    // Crossed charred firewood logs
    c.thickLine(10, 22, 22, 18, 1.5, PAL.WOOD_DARK);
    c.thickLine(10, 18, 22, 22, 1.5, PAL.WOOD_SH);
    // Layered cozy blazing flames!
    c.ellipse(16, 17, 5, 6, PAL.FIRE_DARK);
    c.ellipse(16, 17, 4, 5, PAL.FIRE_MID);
    c.polygon([[16, 8], [20, 16], [12, 16]], PAL.FIRE_MID);
    c.ellipse(16, 18, 2.8, 3.5, PAL.FIRE_LT);
    c.ellipse(16, 19, 1.6, 2, PAL.FIRE_HOT);
    c.px(14, 9, PAL.GOLD_HI);
    c.px(19, 11, PAL.FIRE_LT);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeTable() {
    const c = new PxArt(32, 32);
    // 4 oak legs
    c.rect(6, 20, 3, 8, PAL.WOOD_SH);
    c.rect(23, 20, 3, 8, PAL.WOOD_DARK);
    // Thick oak tabletop (3/4 view)
    c.woodRect(4, 11, 24, 10, WOOD_RAMP, true, 3, 240);
    c.rect(4, 11, 24, 1, PAL.WOOD_HI);
    c.rect(4, 20, 24, 2, PAL.WOOD_DARK);
    // Warm ceramic mug & parchment letter on table
    c.rect(8, 13, 8, 5, PAL.CREAM_HI);
    c.line(9, 15, 14, 15, PAL.WOOD_SH);
    c.rect(20, 12, 4, 5, PAL.ROOF_BASE);
    c.rect(20, 12, 4, 1, PAL.CREAM_HI);
    c.px(24, 14, PAL.ROOF_SH); // mug handle
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeChair() {
    const c = new PxArt(32, 32);
    // Cozy carved oak backrest & seat
    c.woodRect(11, 9, 10, 9, WOOD_RAMP, false, 3, 244);
    c.rect(10, 17, 12, 5, PAL.WOOD_LT);
    c.rect(10, 17, 12, 1, PAL.WOOD_HI);
    c.rect(10, 21, 12, 2, PAL.WOOD_DARK);
    c.rect(11, 22, 2, 6, PAL.WOOD_SH);
    c.rect(19, 22, 2, 6, PAL.WOOD_DARK);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeBookshelf() {
    const c = new PxArt(32, 32);
    // Carved timber bookcase frame
    c.woodRect(5, 5, 22, 24, WOOD_RAMP, false, 4, 248);
    // 3 shelves packed with colorful leather-bound tomes!
    const bookColors = [PAL.RED_BASE, PAL.BLUE_BASE, PAL.GRASS_SH, PAL.GOLD_SH, PAL.MAGIC_BASE, PAL.ROOF_BASE];
    [8, 15, 22].forEach((sy, row) => {
        c.rect(7, sy, 18, 5, PAL.WOOD_DEEP);
        for (let bx = 8; bx < 24; bx += 3) {
            const col = bookColors[(bx + row * 3) % bookColors.length];
            const h = (bx + row) % 2 === 0 ? 5 : 4;
            c.rect(bx, sy + (5 - h), 2, h, col);
            c.px(bx, sy + (5 - h) + 1, PAL.GOLD_HI); // spine gilt band
        }
        c.rect(6, sy + 5, 20, 2, PAL.WOOD_BASE);
        c.rect(6, sy + 5, 20, 1, PAL.WOOD_HI);
    });
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function makeRug() {
    // Native 48x32 -> 96x64
    const c = new PxArt(48, 32);
    c.rect(4, 4, 40, 24, PAL.RED_SH);
    c.rect(5, 5, 38, 22, PAL.RED_BASE);
    c.strokeRect(7, 7, 34, 18, PAL.GOLD_BASE);
    c.strokeRect(9, 9, 30, 14, PAL.RED_DARK);
    // Ornate diamond medallion center
    c.polygon([[24, 10], [32, 16], [24, 22], [16, 16]], PAL.GOLD_BASE);
    c.polygon([[24, 12], [29, 16], [24, 20], [19, 16]], PAL.RED_SH);
    c.rect(23, 15, 2, 2, PAL.GOLD_HI);
    // Golden fringe tassels left & right
    for (let y = 5; y < 27; y += 2) {
        c.rect(2, y, 2, 1, PAL.GOLD_HI);
        c.rect(44, y, 2, 1, PAL.GOLD_BASE);
    }
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// RUN BATCH 3
// ============================================================================

function generateAllBuildingsAndPropsV2() {
    fs.mkdirSync(propsDir, { recursive: true });
    fs.mkdirSync(bldDir, { recursive: true });
    fs.mkdirSync(decoDir, { recursive: true });

    // Buildings
    makeHouse(false).save(path.join(propsDir, 'house.png'), 2);
    makeHouse(true).save(path.join(bldDir, 'house_alt.png'), 2);
    makeInn().save(path.join(bldDir, 'inn.png'), 2);
    makeForge().save(path.join(bldDir, 'forge.png'), 2);
    makeCraftAtelier().save(path.join(bldDir, 'craft_atelier.png'), 2);
    makeMerchantStall().save(path.join(bldDir, 'merchant_stall.png'), 2);
    makeWarehouse().save(path.join(bldDir, 'warehouse.png'), 2);
    makeWell().save(path.join(bldDir, 'well.png'), 2);
    makeBridgeProp(false).save(path.join(bldDir, 'bridge_wood.png'), 2);
    makeBridgeProp(true).save(path.join(bldDir, 'bridge_stone.png'), 2);
    makeCaveEntrance().save(path.join(bldDir, 'cave_entrance.png'), 2);
    makeDungeonEntrance().save(path.join(bldDir, 'dungeon_entrance.png'), 2);
    makeAltar().save(path.join(bldDir, 'altar.png'), 2);
    makeStatue().save(path.join(bldDir, 'statue.png'), 2);
    makeRuinPillar().save(path.join(propsDir, 'ruin.png'), 2);

    // Core world props
    makeCliffProp().save(path.join(propsDir, 'cliff.png'), 2);
    // Interior wall matches tileset interior_wall
    const wallArt = new PxArt(32, 32);
    wallArt.rect(0, 0, 32, 4, PAL.WOOD_DARK);
    wallArt.rect(0, 1, 32, 2, PAL.WOOD_BASE);
    wallArt.rect(0, 4, 32, 17, PAL.CREAM_BASE);
    wallArt.rect(0, 4, 32, 2, PAL.CREAM_SH);
    [0, 15, 29].forEach(x => { wallArt.rect(x, 4, 3, 17, PAL.WOOD_SH); wallArt.rect(x + 1, 4, 1, 17, PAL.WOOD_LT); });
    wallArt.woodRect(0, 21, 32, 11, WOOD_RAMP, false, 4, 21);
    wallArt.save(path.join(propsDir, 'wall.png'), 2);

    makeWorkbench().save(path.join(propsDir, 'workbench.png'), 2);
    makeSign().save(path.join(propsDir, 'sign.png'), 2);
    makeFence().save(path.join(propsDir, 'fence.png'), 2);
    makeGate(false).save(path.join(propsDir, 'gate_closed.png'), 2);
    makeGate(true).save(path.join(propsDir, 'gate_open.png'), 2);
    makeChest(false).save(path.join(propsDir, 'chest_closed.png'), 2);
    makeChest(true).save(path.join(propsDir, 'chest_opened.png'), 2);
    makeBarrel().save(path.join(bldDir, 'barrel.png'), 2);
    makeCrate().save(path.join(bldDir, 'crate.png'), 2);
    makeLantern().save(path.join(bldDir, 'lantern.png'), 2);

    // New V2 interior & world decoration props
    makeCampfire().save(path.join(decoDir, 'campfire.png'), 2);
    makeTable().save(path.join(decoDir, 'table.png'), 2);
    makeChair().save(path.join(decoDir, 'chair.png'), 2);
    makeBookshelf().save(path.join(decoDir, 'bookshelf.png'), 2);
    makeRug().save(path.join(decoDir, 'rug.png'), 2);

    console.log('[V2 Buildings & Props] Generated 27 overhauled orthogonal buildings/props + 5 new interior/world decorations.');
}

if (require.main === module) {
    generateAllBuildingsAndPropsV2();
}

module.exports = { generateAllBuildingsAndPropsV2 };
