/**
 * scripts/v2_art/v2_enemies.js
 * Batch 4B: Complete V2 Overhaul of ALL 11 Original Enemy & Boss Families
 * + 4-Frame Animation Sheets (0=idle, 1=step/bob, 2=telegraph/windup, 3=attack/lunge).
 * Zero trapped grey/white pockets, readable silhouettes in multi-entity combat.
 */

const fs = require('fs');
const path = require('path');
const {
    PAL,
    PxArt,
    packHorizontalStrip,
    writePNG
} = require('./palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const monDir = path.join(rootDir, 'assets/monsters');

const GREEN_RAMP = [PAL.GRASS_HI, PAL.GRASS_LT, PAL.GRASS_BASE, PAL.GRASS_SH, PAL.GRASS_DARK];
const WILD_RAMP  = [PAL.WILD_HI, PAL.WILD_LT, PAL.WILD_BASE, PAL.WILD_SH, PAL.WILD_DARK];
const STONE_RAMP = [PAL.STONE_HI, PAL.STONE_LT, PAL.STONE_BASE, PAL.STONE_SH, PAL.STONE_DARK];
const ROCK_RAMP  = [PAL.ROCK_HI, PAL.ROCK_LT, PAL.ROCK_BASE, PAL.ROCK_SH, PAL.ROCK_DARK];
const FIRE_RAMP  = [PAL.FIRE_HOT, PAL.FIRE_LT, PAL.FIRE_MID, PAL.FIRE_DARK, PAL.RED_DARK];

function buildEnemySheet(nativeW, nativeH, drawFn) {
    const frames = [0, 1, 2, 3].map((f) => {
        const c = new PxArt(nativeW, nativeH);
        drawFn(c, f);
        c.outline(PAL.INK, PAL.INK_SOFT);
        return c.scale(2);
    });
    return {
        idle: frames[0],
        sheet: packHorizontalStrip(frames)
    };
}

// 1. Emerald Forest Slime (64x64) — glossy translucent jelly, grounded strictly at y=29, fiery orange telegraph!
function drawSlime(c, f) {
    const isTele = f === 2;
    const isLunge = f === 3;
    const ramp = isTele ? FIRE_RAMP : [PAL.GRASS_HI, PAL.GRASS_LT, PAL.GRASS_BASE, PAL.GRASS_SH, PAL.GRASS_DARK];
    const rx = f === 1 ? 10 : isTele ? 11 : isLunge ? 8.5 : 9.5;
    const ry = f === 1 ? 7.8 : isTele ? 6.5 : isLunge ? 9.0 : 7.5;
    // Anchor bottom edge strictly at native y=29 across all 4 frames!
    const cy = Math.round(29 - ry);

    c.litEllipse(16, cy, rx, ry, ramp, 10 + f);
    // Flat gooey base gripping exact ground line y=27..29
    c.rect(Math.round(16 - rx + 1), 26, Math.round(rx * 2 - 2), 3, ramp[4]);
    // Glossy jelly highlight crescent top-left!
    c.ellipse(12, cy - ry * 0.35, 3, 1.8, isTele ? PAL.GOLD_WHITE : PAL.CREAM_HI);
    c.px(10, cy - ry * 0.1, PAL.WHITE);
    // Cute-fierce expressive eyes matching Toya's eye glint language
    const ey = cy;
    c.rect(12, ey, 2, 3, PAL.INK_DEEP);
    c.rect(18, ey, 2, 3, PAL.INK_DEEP);
    c.px(12, ey, isTele ? PAL.FIRE_HOT : PAL.WHITE);
    c.px(18, ey, isTele ? PAL.FIRE_HOT : PAL.WHITE);
    if (isTele || isLunge) {
        c.line(11, ey - 1, 14, ey, PAL.INK_DEEP);
        c.line(20, ey - 1, 17, ey, PAL.INK_DEEP);
    }
}

// 2. Goblin Shooter / Forest Archer (64x64) — mischievous pointed ears, tattered hood & recurve bow!
function drawGoblinShooter(c, f) {
    const bob = f === 1 ? -1 : f === 2 ? 1 : 0;
    const lunge = f === 3 ? 2 : 0;
    const cx = 15 + lunge;
    // Boots
    c.rect(cx - 4, 26, 3, 3, PAL.WOOD_DARK);
    c.rect(cx + 1, 26, 3, 3, PAL.WOOD_DARK);
    // Leather jerkin
    c.rect(cx - 4, 18 + bob, 8, 8, PAL.WOOD_BASE);
    c.rect(cx - 4, 18 + bob, 4, 7, PAL.WOOD_LT);
    c.rect(cx - 4, 23 + bob, 8, 2, PAL.WOOD_DARK);
    c.px(cx, 23 + bob, PAL.GOLD_BASE);
    // Pointed goblin ears & green head
    c.polygon([[cx - 9, 12 + bob], [cx - 4, 11 + bob], [cx - 4, 15 + bob]], PAL.WILD_LT);
    c.polygon([[cx + 9, 12 + bob], [cx + 4, 11 + bob], [cx + 4, 15 + bob]], PAL.WILD_SH);
    c.litEllipse(cx, 13 + bob, 4.8, 4.2, WILD_RAMP, 21);
    // Hood/cap
    c.ellipse(cx, 9 + bob, 5, 2.5, PAL.WOOD_SH);
    // Glowing amber eyes
    c.rect(cx - 3, 13 + bob, 2, 2, f === 2 ? PAL.FIRE_LT : PAL.GOLD_HI);
    c.rect(cx + 1, 13 + bob, 2, 2, f === 2 ? PAL.FIRE_LT : PAL.GOLD_HI);
    // Wooden hunting bow held right + arrow drawn on telegraph!
    c.line(cx + 6, 13 + bob, cx + 9, 19 + bob, PAL.WOOD_LT);
    c.line(cx + 9, 19 + bob, cx + 6, 25 + bob, PAL.WOOD_SH);
    c.line(cx + 6, 13 + bob, cx + 6, 25 + bob, PAL.CREAM_HI);
    if (f === 2 || f === 3) {
        c.line(cx + 4, 19 + bob, cx + 13, 19 + bob, PAL.CREAM_HI);
        c.px(cx + 13, 19 + bob, PAL.FIRE_LT);
    }
}

// 3. Forest Creature / Mossy Spriggan (64x64)
function drawForestCreature(c, f) {
    const bob = f === 1 ? -1 : 0;
    const dx = f === 3 ? 2 : 0;
    // Root legs
    c.rect(11 + dx, 24, 3, 5, PAL.WOOD_SH);
    c.rect(18 + dx, 24, 3, 5, PAL.WOOD_DARK);
    // Bark body
    c.woodRect(10 + dx, 14 + bob, 12, 11, [PAL.WOOD_HI, PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK], false, 3, 33);
    // Leafy crown & shoulders
    c.foliagePuff(16 + dx, 11 + bob, 8, 5, GREEN_RAMP, 34);
    c.foliagePuff(9 + dx, 16 + bob, 4, 4, WILD_RAMP, 35);
    c.foliagePuff(23 + dx, 16 + bob, 4, 4, WILD_RAMP, 36);
    // Glowing golden eyes inside dark bark hollow
    c.rect(12 + dx, 16 + bob, 8, 3, PAL.WOOD_DEEP);
    const eyeCol = f === 2 ? PAL.FIRE_HOT : PAL.GOLD_HI;
    c.rect(13 + dx, 17 + bob, 2, 2, eyeCol);
    c.rect(17 + dx, 17 + bob, 2, 2, eyeCol);
}

// 4. Timber Wolf (64x64) — ACTUAL QUADRUPED WOLF IN 3/4 STANCE!
function drawWolf(c, f) {
    const step = f === 1 ? 1 : f === 3 ? 2 : 0;
    const crouch = f === 2 ? 2 : 0;
    // Bushy silver-brown tail left
    c.thickLine(6, 18 + crouch, 11, 20 + crouch, 2.2, PAL.SLATE_SH);
    c.line(6, 17 + crouch, 10, 19 + crouch, PAL.SLATE_HI);
    // 4 quadruped legs
    c.rect(10 - step, 23, 2, 6, PAL.SLATE_DARK);
    c.rect(13 + step, 23, 2, 6, PAL.SLATE_SH);
    c.rect(18 - step, 23, 2, 6, PAL.SLATE_SH);
    c.rect(21 + step, 23, 2, 6, PAL.SLATE_LT);
    // Sleek furred torso + pale chest ruff
    c.litEllipse(16, 20 + crouch, 7.5, 4.5, [PAL.SLATE_HI, PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK], 41);
    c.ellipse(21, 20 + crouch, 3.5, 3, PAL.CREAM_SH);
    // Wolf head & snout right + pointed ears
    c.polygon([[19, 13 + crouch], [21, 9 + crouch], [23, 13 + crouch]], PAL.SLATE_BASE);
    c.polygon([[23, 13 + crouch], [25, 9 + crouch], [26, 13 + crouch]], PAL.SLATE_SH);
    c.ellipse(23, 16 + crouch, 4.5, 3.8, PAL.SLATE_BASE);
    c.ellipse(22, 15 + crouch, 2.5, 2, PAL.SLATE_HI);
    // Snout & snarling fangs
    c.rect(25, 16 + crouch, 4, 3, PAL.SLATE_LT);
    c.px(28, 16 + crouch, PAL.INK_DEEP); // nose
    if (f === 2 || f === 3) {
        c.rect(26, 18 + crouch, 3, 2, PAL.RED_BASE);
        c.px(27, 18 + crouch, PAL.WHITE); // fang!
    }
    // Fierce amber eye
    c.px(23, 15 + crouch, f === 2 ? PAL.FIRE_HOT : PAL.GOLD_HI);
}

// 5. Giant Forest Spider (64x64) — 8 articulated legs, banded abdomen & glowing crimson eyes!
function drawSpider(c, f) {
    const bob = f === 1 ? -1 : f === 2 ? 1 : 0;
    const s = f === 1 ? 1 : f === 3 ? -1 : 0;
    // 8 articulated spider legs (4 left, 4 right — bottom tips strictly locked at footY=59!)
    [-1, 1].forEach((side) => {
        [[14, 18, 5, 14 + s], [14, 20, 4, 20 - s], [14, 22, 5, 25 + s], [15, 24, 8, 28]].forEach(([x0, y0, x1, y1]) => {
            const sx0 = 16 + (x0 - 16) * side;
            const sx1 = 16 + (x1 - 16) * side;
            const mx = (sx0 + sx1) / 2;
            const my = Math.min(y0, y1) - 3;
            c.line(sx0, y0 + bob, mx, my + bob, PAL.INK_SOFT);
            c.line(mx, my + bob, sx1, y1, PAL.SLATE_DARK);
        });
    });
    // Bulky striped abdomen (top-back)
    c.litEllipse(16, 16 + bob, 6.5, 5.5, [PAL.MAGIC_LT, PAL.MAGIC_SH, PAL.INK_SOFT, PAL.INK_DEEP, PAL.INK_DEEP], 51);
    c.rect(13, 14 + bob, 6, 1, PAL.RED_BASE);
    c.rect(14, 17 + bob, 4, 1, PAL.RED_SH);
    // Cephalothorax + 4 glowing red eyes + fangs
    c.ellipse(16, 22 + bob, 4.5, 3.5, PAL.SLATE_DARK);
    const ec = f === 2 ? PAL.FIRE_HOT : PAL.RED_LT;
    c.px(14, 22 + bob, ec); c.px(18, 22 + bob, ec);
    c.px(15, 21 + bob, ec); c.px(17, 21 + bob, ec);
    c.px(14, 25 + bob, PAL.CREAM_HI);
    c.px(18, 25 + bob, PAL.CREAM_HI);
}

// 6. Highway Bandit (64x64) — masked rogue with crimson bandana & twin daggers!
function drawBandit(c, f) {
    const bob = f === 1 ? -1 : 0;
    const dx = f === 3 ? 2 : 0;
    c.rect(12 + dx, 25, 3, 4, PAL.INK_SOFT);
    c.rect(17 + dx, 25, 3, 4, PAL.INK_SOFT);
    c.rect(11 + dx, 17 + bob, 10, 8, PAL.SLATE_DARK);
    c.rect(11 + dx, 17 + bob, 5, 7, PAL.SLATE_SH);
    c.rect(11 + dx, 22 + bob, 10, 2, PAL.WOOD_BASE);
    // Crimson rogue scarf / face mask
    c.rect(11 + dx, 15 + bob, 10, 3, PAL.RED_BASE);
    c.rect(12 + dx, 15 + bob, 7, 1, PAL.RED_LT);
    // Head + dark hood
    c.ellipse(16 + dx, 12 + bob, 4.5, 4, PAL.SKIN_BASE);
    c.rect(12 + dx, 13 + bob, 8, 3, PAL.RED_SH); // mask
    c.ellipse(16 + dx, 8 + bob, 5, 3, PAL.SLATE_DARK);
    c.rect(13 + dx, 11 + bob, 2, 2, PAL.INK_DEEP);
    c.rect(17 + dx, 11 + bob, 2, 2, PAL.INK_DEEP);
    // Twin curved steel daggers!
    const sw = f === 2 ? -3 : f === 3 ? 4 : 0;
    c.line(8 + dx, 20 + bob + sw, 5 + dx, 15 + bob + sw, PAL.STONE_HI);
    c.line(23 + dx, 20 + bob - sw, 27 + dx, 15 + bob - sw, PAL.STONE_HI);
}

// 7. Skeleton Warrior (64x64) — crisp ivory skull, ribcage, rusted shield & notched blade!
function drawSkeleton(c, f) {
    const bob = f === 1 ? -1 : 0;
    const dx = f === 3 ? 2 : 0;
    // Bone legs
    c.rect(13 + dx, 24, 2, 5, PAL.CREAM_BASE);
    c.rect(17 + dx, 24, 2, 5, PAL.CREAM_SH);
    // Ribcage & tattered crimson waistcloth
    c.rect(12 + dx, 17 + bob, 8, 6, PAL.INK_DEEP);
    for (let ry = 17; ry <= 21; ry += 2) c.rect(12 + dx, ry + bob, 8, 1, PAL.CREAM_BASE);
    c.rect(15 + dx, 17 + bob, 2, 6, PAL.CREAM_HI); // spine
    c.rect(12 + dx, 22 + bob, 8, 3, PAL.RED_SH);
    // Crisp ivory skull!
    c.ellipse(16 + dx, 11 + bob, 4.5, 4.2, PAL.CREAM_BASE);
    c.ellipse(15 + dx, 10 + bob, 3, 2.5, PAL.CREAM_HI);
    c.rect(13 + dx, 11 + bob, 2, 2, PAL.INK_DEEP);
    c.rect(17 + dx, 11 + bob, 2, 2, PAL.INK_DEEP);
    if (f === 2) {
        c.px(14 + dx, 11 + bob, PAL.WATER_HI);
        c.px(18 + dx, 11 + bob, PAL.WATER_HI);
    }
    // Round wooden-iron shield (left) & notched sword (right)
    c.ellipse(9 + dx, 20 + bob, 3.5, 4.5, PAL.WOOD_SH);
    c.ellipse(9 + dx, 20 + bob, 2, 3, PAL.WOOD_BASE);
    c.px(9 + dx, 20 + bob, PAL.SLATE_HI);
    const sy = f === 2 ? -5 : f === 3 ? 3 : 0;
    c.line(22 + dx, 20 + bob + sy, 27 + dx, 12 + bob + sy, PAL.STONE_HI);
    c.rect(21 + dx, 19 + bob + sy, 3, 2, PAL.GOLD_SH);
}

// 8. Ancient Spirit (64x64) — floating ethereal cyan-amethyst wisp mage!
function drawAncientSpirit(c, f) {
    const bob = f === 1 ? -2 : f === 2 ? -1 : 0;
    // Floating wispy cloak tail (no legs — ethereal!)
    c.polygon([[16, 28 + bob], [10, 21 + bob], [11, 13 + bob], [21, 13 + bob], [22, 21 + bob]], PAL.WATER_SH);
    c.polygon([[16, 26 + bob], [11, 20 + bob], [12, 13 + bob], [19, 13 + bob]], PAL.WATER_BASE);
    // Glowing arcane mantle & hood
    c.ellipse(16, 11 + bob, 5.5, 5, PAL.MAGIC_BASE);
    c.ellipse(15, 10 + bob, 3.5, 3, PAL.MAGIC_LT);
    c.ellipse(16, 12 + bob, 3.5, 3, PAL.INK_DEEP);
    // Blazing cyan eyes & floating rune orb
    c.rect(14, 11 + bob, 1, 2, PAL.WATER_FOAM);
    c.rect(17, 11 + bob, 1, 2, PAL.WATER_FOAM);
    const orbX = f === 3 ? 25 : 23;
    c.ellipse(orbX, 16 + bob, f === 2 ? 3.5 : 2.5, f === 2 ? 3.5 : 2.5, PAL.WATER_HI);
    c.px(orbX, 16 + bob, PAL.WHITE);
}

// 9. Stone Golem (96x96 -> native 48x48) — rugged weathered slate-limestone colossus with glowing amber rune core!
function drawGolem(c, f) {
    const bob = f === 1 ? -1 : f === 2 ? 1 : 0;
    const slam = f === 3 ? 3 : f === 2 ? -3 : 0;
    const darkStone = [PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK, PAL.STONE_DEEP];
    // Heavy carved pillar legs grounded at y=44
    c.stoneWallRect(13, 33, 9, 12, darkStone, 5, 4, 61);
    c.stoneWallRect(26, 33, 9, 12, darkStone, 5, 4, 62);
    // Angular carved stone chest & boulder shoulders (not a smooth snowball!)
    c.stoneWallRect(12, 16 + bob, 24, 18, darkStone, 8, 6, 63);
    c.rect(14, 16 + bob, 20, 3, PAL.STONE_LT); // sunlit upper shoulder ridge
    c.rect(12, 31 + bob, 24, 3, PAL.STONE_DEEP); // dark underside bevel
    // Creeping sanctuary moss draped over shoulders
    c.foliagePuff(15, 15 + bob, 7, 3.5, GREEN_RAMP, 64);
    c.foliagePuff(33, 16 + bob, 6, 3, WILD_RAMP, 65);
    // Massive angular stone fists
    c.stoneWallRect(4, 21 + bob + slam, 9, 13, ROCK_RAMP, 5, 5, 66);
    c.stoneWallRect(35, 21 + bob + slam, 9, 13, ROCK_RAMP, 5, 5, 67);
    // Glowing amber runic core & recessed head visor
    const coreCol = f === 2 ? PAL.FIRE_HOT : PAL.GOLD_HI;
    c.polygon([[24, 19 + bob], [29, 24 + bob], [24, 29 + bob], [19, 24 + bob]], PAL.WOOD_DEEP);
    c.polygon([[24, 20 + bob], [28, 24 + bob], [24, 28 + bob], [20, 24 + bob]], PAL.FIRE_MID);
    c.rect(23, 23 + bob, 2, 3, coreCol);
    c.stoneWallRect(18, 10 + bob, 12, 7, darkStone, 6, 4, 68);
    c.rect(20, 13 + bob, 8, 3, PAL.INK_DEEP);
    c.rect(21, 14 + bob, 2, 2, coreCol);
    c.rect(25, 14 + bob, 2, 2, coreCol);
}

// 10. Mini-Boss Bramble Warden (96x96 -> native 48x48) — dark carved oak-iron forest sentinel with branched antlers!
function drawMiniBossWarden(c, f) {
    const bob = f === 1 ? -1 : 0;
    const atk = f === 3 ? 3 : f === 2 ? -3 : 0;
    const barkRamp = [PAL.WOOD_LT, PAL.WOOD_BASE, PAL.WOOD_SH, PAL.WOOD_DARK, PAL.WOOD_DEEP];
    // Grounded root-armored legs at y=44
    c.woodRect(14, 33, 8, 12, barkRamp, false, 3, 71);
    c.woodRect(26, 33, 8, 12, barkRamp, false, 3, 72);
    // Broad oak-bark cuirass with bronze belt
    c.woodRect(13, 16 + bob, 22, 18, barkRamp, false, 4, 73);
    c.rect(14, 29 + bob, 20, 3, PAL.GOLD_SH);
    c.rect(15, 29 + bob, 18, 1, PAL.GOLD_HI);
    // Branched curved ancient oak antlers with forest moss tufts!
    c.thickLine(18, 12 + bob, 11, 7 + bob, 2.0, PAL.WOOD_BASE);
    c.thickLine(11, 7 + bob, 8, 3 + bob, 1.4, PAL.WOOD_LT);
    c.thickLine(13, 8 + bob, 14, 3 + bob, 1.2, PAL.WOOD_HI);
    c.thickLine(30, 12 + bob, 37, 7 + bob, 2.0, PAL.WOOD_SH);
    c.thickLine(37, 7 + bob, 40, 3 + bob, 1.4, PAL.WOOD_BASE);
    c.thickLine(35, 8 + bob, 34, 3 + bob, 1.2, PAL.WOOD_LT);
    c.foliagePuff(24, 14 + bob, 12, 4.5, WILD_RAMP, 74);
    // Heavy mossy vine gauntlets
    c.litEllipse(9, 25 + bob + atk, 5.5, 6.5, WILD_RAMP, 75);
    c.litEllipse(39, 25 + bob + atk, 5.5, 6.5, WILD_RAMP, 76);
    // Crimson-gold forest heart rune & deep shadowed mask eyes
    const glow = f === 2 ? PAL.FIRE_HOT : PAL.RED_LT;
    c.polygon([[24, 20 + bob], [28, 24 + bob], [24, 28 + bob], [20, 24 + bob]], PAL.RED_DARK);
    c.rect(23, 23 + bob, 2, 2, glow);
    c.rect(18, 13 + bob, 12, 5, PAL.WOOD_DEEP);
    c.rect(20, 15 + bob, 3, 2, glow);
    c.rect(25, 15 + bob, 3, 2, glow);
}

// 11. BOSS: Ancient Guardian of the Ruins (128x128 -> native 64x64, 100% 2x2 pixel-art!)
//     Legendary Moss-Armored Stone Sentinel with sweeping oak antlers, carved slate-bronze plates,
//     blazing cyan runic heart crystal, and a grounded ancient runic greatsword!
function drawBossGuardian(c, f) {
    const bob = f === 1 ? -1 : f === 2 ? 1 : 0;
    const armY = f === 2 ? -4 : f === 3 ? 4 : 0;
    const armorRamp = [PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK, PAL.STONE_DEEP];
    const plateRamp = [PAL.STONE_LT, PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK];

    // 1. Massive carved dark-slate armored greaves & bronze-trimmed sabatons (grounded at y=60!)
    c.stoneWallRect(18, 43, 11, 16, armorRamp, 5, 5, 81);
    c.stoneWallRect(35, 43, 11, 16, armorRamp, 5, 5, 82);
    c.rect(16, 56, 14, 5, PAL.STONE_DEEP);
    c.rect(17, 56, 12, 2, PAL.SLATE_LT);
    c.rect(17, 58, 12, 1, PAL.GOLD_SH);
    c.rect(34, 56, 14, 5, PAL.STONE_DEEP);
    c.rect(35, 56, 12, 2, PAL.SLATE_LT);
    c.rect(35, 58, 12, 1, PAL.GOLD_SH);

    // 2. Sculpted weathered stone-and-bronze breastplate cuirass (architectural angular plates!)
    c.stoneWallRect(17, 21 + bob, 30, 22, armorRamp, 8, 6, 83);
    // Beveled angled chest armor plates framing the cyan crystal
    c.polygon([[18, 22 + bob], [32, 20 + bob], [46, 22 + bob], [44, 38 + bob], [20, 38 + bob]], PAL.SLATE_SH);
    c.polygon([[19, 22 + bob], [32, 20 + bob], [32, 37 + bob], [21, 37 + bob]], PAL.SLATE_BASE);
    c.rect(20, 21 + bob, 24, 2, PAL.STONE_LT); // top chest rim sunlight
    c.rect(21, 37 + bob, 22, 2, PAL.STONE_DEEP); // under-plate shadow
    // Creeping emerald moss vines across armor seams
    c.foliagePuff(23, 24 + bob, 5, 2.5, WILD_RAMP, 83);
    c.foliagePuff(41, 35 + bob, 4.5, 2.5, WILD_RAMP, 84);

    // Engraved bronze-gold ancient waist belt & emerald guardian tabard
    c.rect(18, 40 + bob, 28, 4, PAL.GOLD_DARK);
    c.rect(19, 40 + bob, 26, 2, PAL.GOLD_BASE);
    c.rect(20, 40 + bob, 14, 1, PAL.GOLD_HI);
    c.rect(27, 43 + bob, 10, 11, PAL.WILD_DARK);
    c.rect(28, 44 + bob, 8, 9, PAL.GRASS_SH);
    c.rect(29, 44 + bob, 4, 8, PAL.GRASS_BASE);
    c.strokeRect(27, 43 + bob, 10, 11, PAL.GOLD_BASE);
    c.rect(30, 46 + bob, 4, 5, PAL.GOLD_HI); // runic tabard emblem

    // 3. Monumental mossy stone shoulder pauldrons with bronze rims
    c.litEllipse(15, 24 + bob, 8.5, 6.5, plateRamp, 84);
    c.rect(9, 28 + bob, 12, 2, PAL.GOLD_SH);
    c.foliagePuff(14, 19 + bob, 7.5, 4, GREEN_RAMP, 85);
    c.litEllipse(49, 24 + bob, 8.5, 6.5, plateRamp, 86);
    c.rect(43, 28 + bob, 12, 2, PAL.GOLD_DARK);
    c.foliagePuff(50, 19 + bob, 7.5, 4, WILD_RAMP, 87);

    // 4. Heavy stone-armored forearms & bronze-knuckled gauntlets
    c.stoneWallRect(7, 29 + bob + armY, 9, 14, armorRamp, 4, 4, 88);
    c.litEllipse(11, 44 + bob + armY, 5.5, 4.5, plateRamp, 89);
    c.rect(8, 41 + bob + armY, 7, 2, PAL.GOLD_BASE);
    c.stoneWallRect(48, 29 + bob + armY, 9, 14, armorRamp, 4, 4, 90);
    c.litEllipse(53, 44 + bob + armY, 5.5, 4.5, plateRamp, 91);
    c.rect(49, 41 + bob + armY, 7, 2, PAL.GOLD_SH);

    // 5. Ancient Runic Greatsword gripped cleanly in left gauntlet (pommel at grip, blade rising upright!)
    const gripY = Math.min(46, 44 + bob + armY);
    const bladeTop = Math.max(10, gripY - 30);
    // Blade (broad forged steel + sunlit left bevel + glowing cyan runic fuller)
    c.rect(6, bladeTop + 4, 6, gripY - bladeTop - 6, PAL.SLATE_BASE);
    c.rect(6, bladeTop + 4, 3, gripY - bladeTop - 6, PAL.STONE_HI);
    c.rect(8, bladeTop + 8, 2, Math.max(8, gripY - bladeTop - 14), f === 2 ? PAL.FIRE_HOT : PAL.WATER_HI);
    c.polygon([[6, bladeTop + 4], [9, bladeTop], [12, bladeTop + 4]], PAL.STONE_HI);
    // Heavy bronze crossguard & pommel firmly inside gauntlet!
    c.rect(3, gripY - 3, 12, 3, PAL.GOLD_SH);
    c.rect(4, gripY - 3, 10, 1, PAL.GOLD_HI);
    c.rect(7, gripY, 4, 6, PAL.WOOD_DARK);
    c.rect(6, gripY + 5, 6, 3, PAL.GOLD_BASE);
    // Re-draw gauntlet fingers wrapping OVER hilt for real 3D grip!
    c.rect(7, gripY, 5, 4, PAL.STONE_LT);
    c.rect(7, gripY, 2, 4, PAL.STONE_HI);

    // 6. Sweeping Carved Oak Antlers with forest leaf tufts
    c.thickLine(25, 14 + bob, 16, 8 + bob, 2.4, PAL.WOOD_BASE);
    c.thickLine(16, 8 + bob, 19, 3 + bob, 1.6, PAL.WOOD_HI);
    c.thickLine(18, 9 + bob, 12, 12 + bob, 1.4, PAL.WOOD_SH);
    c.foliagePuff(15, 7 + bob, 3, 2, GREEN_RAMP, 95);

    c.thickLine(39, 14 + bob, 48, 8 + bob, 2.4, PAL.WOOD_SH);
    c.thickLine(48, 8 + bob, 45, 3 + bob, 1.6, PAL.WOOD_LT);
    c.thickLine(46, 9 + bob, 52, 12 + bob, 1.4, PAL.WOOD_DARK);
    c.foliagePuff(49, 7 + bob, 3, 2, WILD_RAMP, 96);

    // 7. Crowned Stone Sentinel Helm & Blazing Visor Eyes
    c.stoneWallRect(25, 10 + bob, 14, 11, armorRamp, 5, 4, 92);
    c.rect(26, 10 + bob, 12, 2, PAL.GOLD_BASE); // ancient bronze brow crown
    c.rect(31, 9 + bob, 2, 3, PAL.WATER_HI);    // crown rune gem
    c.rect(26, 14 + bob, 12, 4, PAL.INK_DEEP);
    const eyeGlow = f === 2 ? PAL.FIRE_HOT : PAL.WATER_FOAM;
    c.rect(28, 15 + bob, 3, 2, eyeGlow);
    c.rect(33, 15 + bob, 3, 2, eyeGlow);

    // 8. Blazing Faceted Cyan Runic Heart Crystal inset in bronze chest socket!
    c.polygon([[32, 23 + bob], [39, 30 + bob], [32, 37 + bob], [25, 30 + bob]], PAL.GOLD_SH);
    c.polygon([[32, 24 + bob], [37, 30 + bob], [32, 36 + bob], [27, 30 + bob]], f === 2 ? PAL.FIRE_MID : PAL.WATER_BASE);
    c.polygon([[32, 24 + bob], [32, 36 + bob], [27, 30 + bob]], f === 2 ? PAL.FIRE_LT : PAL.WATER_HI);
    c.rect(30, 28 + bob, 3, 4, f === 2 ? PAL.GOLD_WHITE : PAL.WATER_FOAM);
    c.px(31, 29 + bob, PAL.WHITE);
}

// ============================================================================
// RUN BATCH 4B
// ============================================================================

function generateEnemiesV2() {
    fs.mkdirSync(monDir, { recursive: true });
    const specs = [
        ['slime_charger', 32, 32, drawSlime],
        ['goblin_shooter', 32, 32, drawGoblinShooter],
        ['forest_creature', 32, 32, drawForestCreature],
        ['wolf', 32, 32, drawWolf],
        ['spider', 32, 32, drawSpider],
        ['bandit', 32, 32, drawBandit],
        ['skeleton', 32, 32, drawSkeleton],
        ['ancient_spirit', 32, 32, drawAncientSpirit],
        ['golem', 48, 48, drawGolem],
        ['mini_boss_warden', 48, 48, drawMiniBossWarden],
        ['boss_guardian', 64, 64, drawBossGuardian]
    ];

    for (const [id, w, h, fn] of specs) {
        const { idle, sheet } = buildEnemySheet(w, h, fn);
        writePNG(path.join(monDir, `${id}.png`), idle);
        writePNG(path.join(monDir, `${id}_sheet.png`), sheet);
    }
    console.log(`[V2 Enemies] Generated all ${specs.length} original enemy/boss sprites + 4-frame telegraph animation sheets.`);
}

if (require.main === module) {
    generateEnemiesV2();
}

module.exports = { generateEnemiesV2 };
