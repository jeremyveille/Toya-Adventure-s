/**
 * scripts/v2_art/v2_items_vfx.js
 * Batch 5: Complete V2 Overhaul of ALL 30+ Item/Equipment Icons (32x32),
 * ALL 12 Modular Toya Equipment Overlay Sheets (256x64),
 * Ambient VFX (leaf, butterfly, bird) & 8 NEW 4-Frame Pixel-Art Combat/World VFX Sheets (assets/effects/).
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
const itemsDir = path.join(rootDir, 'assets/items');
const equipIconDir = path.join(itemsDir, 'equipment');
const equipLayerDir = path.join(rootDir, 'assets/characters/equipment');
const propsDir = path.join(rootDir, 'assets/props');
const fxDir = path.join(rootDir, 'assets/effects');

function makeIcon(drawFn) {
    // 16x16 native pixel-art scaled 2x -> crisp 32x32 RPG inventory icon!
    const c = new PxArt(16, 16);
    drawFn(c);
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// 1. ALL 18 BASE ITEM ICONS (32x32)
// ============================================================================

function generateBaseItems() {
    // wood.png — bundled oak logs
    makeIcon((c) => {
        c.rect(3, 8, 9, 5, PAL.WOOD_BASE);
        c.rect(3, 8, 9, 2, PAL.WOOD_LT);
        c.rect(4, 4, 8, 5, PAL.WOOD_SH);
        c.rect(4, 4, 8, 2, PAL.WOOD_HI);
        c.rect(11, 5, 2, 3, PAL.CREAM_BASE);
        c.rect(11, 9, 2, 3, PAL.CREAM_HI);
        c.rect(6, 4, 2, 9, PAL.GOLD_SH); // rope binding
    }).save(path.join(itemsDir, 'wood.png'), 2);

    // stone.png — chiseled granite stone
    makeIcon((c) => {
        c.litEllipse(8, 9, 5.5, 4.5, [PAL.STONE_HI, PAL.STONE_LT, PAL.STONE_BASE, PAL.STONE_SH, PAL.STONE_DARK], 11);
        c.line(5, 7, 10, 10, PAL.STONE_DARK);
        c.line(5, 6, 9, 9, PAL.STONE_HI);
    }).save(path.join(itemsDir, 'stone.png'), 2);

    // potion.png — gleaming ruby health potion
    makeIcon((c) => {
        c.rect(6, 2, 4, 2, PAL.WOOD_LT); // cork
        c.rect(6, 4, 4, 2, PAL.STONE_HI); // glass neck
        c.ellipse(8, 10, 4.5, 4.2, PAL.RED_BASE);
        c.ellipse(7, 9, 3, 2.8, PAL.RED_LT);
        c.rect(6, 8, 2, 2, PAL.RED_HI);
        c.px(6, 8, PAL.WHITE);
        c.rect(5, 13, 6, 1, PAL.RED_DARK);
    }).save(path.join(itemsDir, 'potion.png'), 2);

    // bridge.png — miniature timber plank bridge kit
    makeIcon((c) => {
        c.rect(2, 5, 12, 7, PAL.WOOD_BASE);
        for (let x = 3; x <= 12; x += 3) {
            c.rect(x, 5, 2, 7, PAL.WOOD_LT);
            c.px(x, 5, PAL.WOOD_HI);
        }
        c.rect(2, 4, 12, 2, PAL.WOOD_SH);
        c.rect(2, 11, 12, 2, PAL.WOOD_DARK);
    }).save(path.join(itemsDir, 'bridge.png'), 2);

    // coins.png — gleaming stack of gold pieces
    makeIcon((c) => {
        c.ellipse(6, 10, 4, 3.5, PAL.GOLD_SH);
        c.ellipse(6, 10, 3, 2.5, PAL.GOLD_BASE);
        c.ellipse(10, 8, 4, 3.8, PAL.GOLD_BASE);
        c.ellipse(9, 7, 2.5, 2.5, PAL.GOLD_HI);
        c.px(9, 6, PAL.GOLD_WHITE);
    }).save(path.join(itemsDir, 'coins.png'), 2);

    // sword_upgrade.png — glowing whetstone with golden spark
    makeIcon((c) => {
        c.polygon([[3, 10], [9, 4], [13, 7], [7, 13]], PAL.SLATE_BASE);
        c.polygon([[3, 10], [9, 4], [11, 6], [5, 11]], PAL.STONE_HI);
        c.px(11, 3, PAL.GOLD_WHITE);
        c.px(12, 4, PAL.GOLD_HI);
        c.px(10, 4, PAL.GOLD_HI);
    }).save(path.join(itemsDir, 'sword_upgrade.png'), 2);

    // trophy.png — golden ancient chalice relic
    makeIcon((c) => {
        c.rect(5, 12, 6, 2, PAL.GOLD_SH);
        c.rect(7, 9, 2, 3, PAL.GOLD_BASE);
        c.polygon([[4, 3], [12, 3], [10, 9], [6, 9]], PAL.GOLD_BASE);
        c.rect(5, 3, 3, 5, PAL.GOLD_HI);
        c.px(5, 4, PAL.GOLD_WHITE);
        c.px(3, 5, PAL.GOLD_SH);
        c.px(12, 5, PAL.GOLD_SH);
        c.rect(7, 5, 2, 2, PAL.WATER_HI); // runic gem
    }).save(path.join(itemsDir, 'trophy.png'), 2);

    // herb.png — medicinal emerald & gold sprigs
    makeIcon((c) => {
        c.line(8, 13, 8, 5, PAL.GRASS_SH);
        c.line(8, 11, 4, 7, PAL.GRASS_BASE);
        c.line(8, 10, 12, 6, PAL.GRASS_BASE);
        c.ellipse(5, 6, 2.2, 2, PAL.GRASS_LT);
        c.ellipse(11, 6, 2.2, 2, PAL.GRASS_BASE);
        c.ellipse(8, 4, 2.5, 2.2, PAL.GOLD_HI);
        c.px(8, 4, PAL.CREAM_HI);
    }).save(path.join(itemsDir, 'herb.png'), 2);

    // hatchet.png — woodcutter's curved harvesting hatchet
    makeIcon((c) => {
        c.thickLine(4, 13, 11, 5, 1.0, PAL.WOOD_BASE);
        c.line(4, 12, 10, 5, PAL.WOOD_HI);
        c.polygon([[8, 4], [13, 3], [13, 8], [9, 8]], PAL.STONE_BASE);
        c.line(12, 3, 13, 8, PAL.WHITE);
        c.rect(9, 4, 3, 3, PAL.STONE_HI);
    }).save(path.join(itemsDir, 'hatchet.png'), 2);

    // fiber.png — tied golden-green flax sheaf
    makeIcon((c) => {
        c.thickLine(5, 13, 11, 3, 1.2, PAL.GRASS_BASE);
        c.thickLine(4, 11, 10, 3, 1.0, PAL.GRASS_LT);
        c.thickLine(7, 13, 12, 5, 1.0, PAL.GOLD_BASE);
        c.rect(6, 7, 4, 2, PAL.WOOD_BASE);
    }).save(path.join(itemsDir, 'fiber.png'), 2);

    // berry.png — cluster of plump ruby wild berries
    makeIcon((c) => {
        c.ellipse(8, 5, 4, 2, PAL.GRASS_BASE);
        c.px(7, 4, PAL.GRASS_HI);
        [[6, 9], [10, 9], [8, 11]].forEach(([bx, by]) => {
            c.ellipse(bx, by, 2.5, 2.5, PAL.RED_BASE);
            c.px(bx - 1, by - 1, PAL.RED_HI);
        });
    }).save(path.join(itemsDir, 'berry.png'), 2);

    // reinforced_staff.png — oak battle staff with iron bands & crystal tip
    makeIcon((c) => {
        c.thickLine(3, 13, 12, 4, 1.0, PAL.WOOD_BASE);
        c.line(3, 12, 11, 4, PAL.WOOD_HI);
        c.rect(6, 9, 2, 2, PAL.SLATE_HI);
        c.rect(9, 6, 2, 2, PAL.SLATE_HI);
        c.ellipse(12, 4, 2.2, 2.2, PAL.GOLD_BASE);
        c.px(11, 3, PAL.GOLD_WHITE);
    }).save(path.join(itemsDir, 'reinforced_staff.png'), 2);

    // copper.png — raw gleaming copper ore nugget
    makeIcon((c) => {
        c.litEllipse(8, 9, 5, 4.5, [PAL.STONE_LT, PAL.STONE_BASE, PAL.STONE_SH, PAL.STONE_DARK, PAL.INK_SOFT], 21);
        c.rect(5, 6, 3, 3, PAL.COPPER_BASE); c.px(5, 6, PAL.COPPER_HI);
        c.rect(9, 8, 3, 3, PAL.COPPER_BASE); c.px(9, 8, PAL.COPPER_HI);
    }).save(path.join(itemsDir, 'copper.png'), 2);

    // iron.png — gleaming steel-blue iron ingot/ore
    makeIcon((c) => {
        c.polygon([[3, 10], [7, 5], [13, 6], [11, 12]], PAL.SLATE_BASE);
        c.polygon([[3, 10], [7, 5], [11, 6], [7, 10]], PAL.STONE_HI);
        c.px(7, 6, PAL.WHITE);
    }).save(path.join(itemsDir, 'iron.png'), 2);

    // crystal.png — faceted arcane cyan crystal shard
    makeIcon((c) => {
        c.polygon([[8, 2], [12, 7], [9, 14], [5, 12], [4, 6]], PAL.WATER_BASE);
        c.polygon([[8, 2], [8, 13], [5, 12], [4, 6]], PAL.WATER_HI);
        c.line(7, 3, 6, 8, PAL.WATER_FOAM);
        c.px(7, 4, PAL.WHITE);
    }).save(path.join(itemsDir, 'crystal.png'), 2);

    // mushroom.png — spotted crimson forest mushroom
    makeIcon((c) => {
        c.rect(6, 8, 4, 6, PAL.CREAM_BASE);
        c.rect(9, 8, 1, 6, PAL.CREAM_SH);
        c.ellipse(8, 7, 5.5, 3.8, PAL.RED_BASE);
        c.ellipse(7, 6, 3.5, 2, PAL.RED_LT);
        c.px(6, 5, PAL.CREAM_HI);
        c.px(10, 6, PAL.CREAM_HI);
    }).save(path.join(itemsDir, 'mushroom.png'), 2);

    // rare_ore.png — mythril-gold rare ore chunk
    makeIcon((c) => {
        c.litEllipse(8, 9, 5, 4.5, [PAL.SLATE_LT, PAL.SLATE_BASE, PAL.SLATE_SH, PAL.SLATE_DARK, PAL.INK_DEEP], 25);
        c.rect(5, 6, 3, 3, PAL.GOLD_BASE); c.px(5, 6, PAL.GOLD_WHITE);
        c.rect(9, 8, 3, 3, PAL.GOLD_HI);   c.px(9, 8, PAL.WHITE);
    }).save(path.join(itemsDir, 'rare_ore.png'), 2);

    // magic_essence.png — luminous amethyst arcane orb
    makeIcon((c) => {
        c.ellipse(8, 8, 5, 5, PAL.MAGIC_SH);
        c.ellipse(8, 8, 3.8, 3.8, PAL.MAGIC_BASE);
        c.ellipse(7, 7, 2.2, 2.2, PAL.MAGIC_HI);
        c.px(6, 6, PAL.WHITE);
        c.px(12, 3, PAL.GOLD_HI);
    }).save(path.join(itemsDir, 'magic_essence.png'), 2);

    // NEW V2 icons: dagger_iron, fishing_rod, food_stew
    makeIcon((c) => {
        c.line(4, 12, 7, 9, PAL.WOOD_BASE);
        c.line(5, 8, 9, 12, PAL.GOLD_BASE);
        c.thickLine(8, 8, 13, 3, 1.0, PAL.STONE_LT);
        c.line(8, 7, 13, 3, PAL.WHITE);
    }).save(path.join(itemsDir, 'dagger_iron.png'), 2);

    makeIcon((c) => {
        c.line(3, 13, 12, 3, PAL.WOOD_LT);
        c.line(12, 3, 12, 11, PAL.CREAM_HI);
        c.rect(11, 10, 3, 3, PAL.RED_LT);
        c.px(11, 10, PAL.WHITE);
    }).save(path.join(itemsDir, 'fishing_rod.png'), 2);

    makeIcon((c) => {
        c.ellipse(8, 10, 5.5, 3.8, PAL.WOOD_SH);
        c.ellipse(8, 9, 4.5, 2.5, PAL.ROOF_LT);
        c.px(6, 9, PAL.GOLD_HI);
        c.px(9, 8, PAL.GRASS_LT);
        c.px(7, 5, PAL.CREAM_HI); // steam wisp
        c.px(10, 4, PAL.CREAM_SH);
    }).save(path.join(itemsDir, 'food_stew.png'), 2);
}

// ============================================================================
// 2. ALL 12 MODULAR EQUIPMENT ICONS (32x32)
// ============================================================================

function generateEquipmentIcons() {
    // sword_iron.png — ICONIC GLEAMING STEEL LONGSWORD WITH GOLD CROSSGUARD!
    makeIcon((c) => {
        c.line(3, 13, 6, 10, PAL.WOOD_SH); // hilt
        c.px(2, 13, PAL.GOLD_HI);          // pommel
        c.line(4, 8, 8, 12, PAL.GOLD_BASE);// crossguard
        c.px(5, 9, PAL.GOLD_HI);
        c.thickLine(7, 9, 13, 3, 1.1, PAL.STONE_BASE); // forged steel blade
        c.line(7, 8, 13, 2, PAL.STONE_HI);
        c.line(8, 7, 13, 2, PAL.WHITE);
    }).save(path.join(equipIconDir, 'sword_iron.png'), 2);

    // axe_woodcutter.png
    makeIcon((c) => {
        c.thickLine(3, 13, 11, 4, 1.0, PAL.WOOD_BASE);
        c.line(3, 12, 10, 4, PAL.WOOD_HI);
        c.polygon([[8, 3], [14, 3], [13, 9], [8, 7]], PAL.STONE_BASE);
        c.line(13, 3, 13, 9, PAL.WHITE);
        c.rect(9, 4, 3, 3, PAL.STONE_HI);
    }).save(path.join(equipIconDir, 'axe_woodcutter.png'), 2);

    // pickaxe_miner.png
    makeIcon((c) => {
        c.thickLine(3, 13, 11, 5, 1.0, PAL.WOOD_BASE);
        c.line(5, 3, 11, 4, PAL.SLATE_LT);
        c.line(11, 4, 13, 10, PAL.SLATE_LT);
        c.px(5, 3, PAL.WHITE);
        c.px(13, 10, PAL.WHITE);
        c.rect(9, 4, 3, 3, PAL.STONE_HI);
    }).save(path.join(equipIconDir, 'pickaxe_miner.png'), 2);

    // bow_hunter.png
    makeIcon((c) => {
        c.line(5, 2, 11, 5, PAL.WOOD_LT);
        c.line(11, 5, 12, 10, PAL.WOOD_BASE);
        c.line(12, 10, 7, 13, PAL.WOOD_SH);
        c.line(5, 2, 7, 13, PAL.CREAM_HI);
        c.line(3, 11, 13, 4, PAL.GOLD_HI); // notched arrow
    }).save(path.join(equipIconDir, 'bow_hunter.png'), 2);

    // staff_arcane.png
    makeIcon((c) => {
        c.thickLine(3, 13, 10, 6, 1.0, PAL.WOOD_BASE);
        c.ellipse(11, 4, 3, 3, PAL.WATER_BASE);
        c.ellipse(11, 4, 2, 2, PAL.WATER_HI);
        c.px(10, 3, PAL.WHITE);
    }).save(path.join(equipIconDir, 'staff_arcane.png'), 2);

    // shield_oak.png
    makeIcon((c) => {
        c.polygon([[3, 3], [13, 3], [12, 10], [8, 14], [4, 10]], PAL.WOOD_BASE);
        c.polygon([[4, 4], [8, 4], [8, 13], [5, 10]], PAL.WOOD_LT);
        c.line(3, 3, 13, 3, PAL.GOLD_BASE);
        c.rect(7, 6, 2, 4, PAL.GOLD_HI);
    }).save(path.join(equipIconDir, 'shield_oak.png'), 2);

    // helmet_iron.png
    makeIcon((c) => {
        c.ellipse(8, 8, 5, 5, PAL.STONE_BASE);
        c.ellipse(7, 6, 3, 3, PAL.STONE_HI);
        c.rect(4, 9, 8, 4, PAL.SLATE_BASE);
        c.rect(5, 9, 6, 2, PAL.INK_DEEP); // visor slit
        c.rect(7, 2, 2, 3, PAL.RED_BASE); // crest
    }).save(path.join(equipIconDir, 'helmet_iron.png'), 2);

    // armor_leather.png
    makeIcon((c) => {
        c.rect(4, 3, 8, 10, PAL.WOOD_BASE);
        c.rect(3, 4, 2, 4, PAL.WOOD_LT);
        c.rect(11, 4, 2, 4, PAL.WOOD_SH);
        c.rect(5, 4, 3, 8, PAL.WOOD_LT);
        c.rect(4, 9, 8, 2, PAL.WOOD_DARK);
        c.rect(7, 9, 2, 2, PAL.GOLD_HI);
    }).save(path.join(equipIconDir, 'armor_leather.png'), 2);

    // boots_traveler.png
    makeIcon((c) => {
        c.rect(4, 4, 4, 9, PAL.WOOD_BASE);
        c.rect(4, 10, 8, 3, PAL.WOOD_BASE);
        c.rect(4, 4, 4, 2, PAL.WOOD_HI);
        c.rect(4, 12, 8, 1, PAL.WOOD_DARK);
    }).save(path.join(equipIconDir, 'boots_traveler.png'), 2);

    // cape_crimson.png
    makeIcon((c) => {
        c.polygon([[5, 3], [11, 3], [13, 13], [3, 13]], PAL.RED_BASE);
        c.polygon([[5, 3], [8, 3], [7, 13], [3, 13]], PAL.RED_LT);
        c.rect(6, 3, 4, 2, PAL.GOLD_HI);
    }).save(path.join(equipIconDir, 'cape_crimson.png'), 2);

    // bag_adventurer.png
    makeIcon((c) => {
        c.rect(4, 5, 8, 8, PAL.WOOD_BASE);
        c.rect(4, 5, 8, 3, PAL.WOOD_LT);
        c.rect(6, 3, 4, 2, PAL.WOOD_SH);
        c.rect(7, 8, 2, 2, PAL.GOLD_HI);
    }).save(path.join(equipIconDir, 'bag_adventurer.png'), 2);

    // amulet_sun.png
    makeIcon((c) => {
        c.line(5, 3, 8, 7, PAL.GOLD_BASE);
        c.line(11, 3, 8, 7, PAL.GOLD_BASE);
        c.ellipse(8, 10, 3.5, 3.5, PAL.GOLD_BASE);
        c.ellipse(8, 10, 2, 2, PAL.FIRE_LT);
        c.px(7, 9, PAL.GOLD_WHITE);
    }).save(path.join(equipIconDir, 'amulet_sun.png'), 2);
}

// ============================================================================
// 3. ALL 12 MODULAR TOYA EQUIPMENT OVERLAY SHEETS (256x64 = 4 dirs x 64x64)
//    Frame order: 0=down, 1=left, 2=right, 3=up
// ============================================================================

function buildEquipLayerSheet(drawDirFn) {
    const frames = [0, 1, 2, 3].map((dirIdx) => {
        const c = new PxArt(32, 32);
        drawDirFn(c, dirIdx); // 0=S, 1=W, 2=E, 3=N
        c.outline(PAL.INK);
        return c.scale(2);
    });
    return packHorizontalStrip(frames);
}

function generateEquipmentLayers() {
    const handPos = (d) => (d === 0 ? [22, 22] : d === 1 ? [10, 22] : d === 2 ? [21, 22] : [22, 21]);
    const offPos  = (d) => (d === 0 ? [9, 21]  : d === 1 ? [18, 21] : d === 2 ? [11, 21] : [9, 21]);

    // Sword Iron
    writePNG(path.join(equipLayerDir, 'layer_sword_iron.png'), buildEquipLayerSheet((c, d) => {
        const [hx, hy] = handPos(d);
        const dirX = d === 1 ? -1 : 1;
        c.line(hx, hy, hx + dirX * 5, hy - 6, PAL.STONE_HI);
        c.line(hx, hy + 1, hx + dirX * 5, hy - 5, PAL.STONE_BASE);
        c.rect(hx - 1, hy - 1, 3, 2, PAL.GOLD_HI);
    }));

    // Axe Woodcutter
    writePNG(path.join(equipLayerDir, 'layer_axe_woodcutter.png'), buildEquipLayerSheet((c, d) => {
        const [hx, hy] = handPos(d);
        const dirX = d === 1 ? -1 : 1;
        c.line(hx, hy + 2, hx + dirX * 4, hy - 4, PAL.WOOD_LT);
        c.rect(hx + dirX * 3 - 1, hy - 6, 4, 4, PAL.STONE_HI);
    }));

    // Pickaxe Miner
    writePNG(path.join(equipLayerDir, 'layer_pickaxe_miner.png'), buildEquipLayerSheet((c, d) => {
        const [hx, hy] = handPos(d);
        const dirX = d === 1 ? -1 : 1;
        c.line(hx, hy + 2, hx + dirX * 4, hy - 4, PAL.WOOD_BASE);
        c.line(hx + dirX * 2, hy - 6, hx + dirX * 6, hy - 2, PAL.SLATE_HI);
    }));

    // Bow Hunter
    writePNG(path.join(equipLayerDir, 'layer_bow_hunter.png'), buildEquipLayerSheet((c, d) => {
        const [hx, hy] = handPos(d);
        const dirX = d === 1 ? -1 : 1;
        c.line(hx + dirX * 2, hy - 5, hx + dirX * 4, hy, PAL.WOOD_LT);
        c.line(hx + dirX * 4, hy, hx + dirX * 2, hy + 5, PAL.WOOD_SH);
        c.line(hx + dirX * 2, hy - 5, hx + dirX * 2, hy + 5, PAL.CREAM_HI);
    }));

    // Staff Arcane
    writePNG(path.join(equipLayerDir, 'layer_staff_arcane.png'), buildEquipLayerSheet((c, d) => {
        const [hx, hy] = handPos(d);
        c.rect(hx, hy - 7, 2, 13, PAL.WOOD_BASE);
        c.ellipse(hx + 1, hy - 8, 2, 2, PAL.WATER_HI);
        c.px(hx + 1, hy - 8, PAL.WHITE);
    }));

    // Shield Oak
    writePNG(path.join(equipLayerDir, 'layer_shield_oak.png'), buildEquipLayerSheet((c, d) => {
        const [sx, sy] = offPos(d);
        c.rect(sx - 2, sy - 3, 5, 6, PAL.WOOD_BASE);
        c.strokeRect(sx - 2, sy - 3, 5, 6, PAL.GOLD_BASE);
        c.px(sx, sy, PAL.GOLD_HI);
    }));

    // Helmet Iron (snugly fitted to Toya's crown at y=9..10 with gold rim & crimson crest)
    writePNG(path.join(equipLayerDir, 'layer_helmet_iron.png'), buildEquipLayerSheet((c, d) => {
        c.ellipse(16, 9, 5.4, 2.8, PAL.STONE_BASE);
        c.ellipse(15, 8, 3.6, 1.6, PAL.STONE_HI);
        c.rect(11, 10, 10, 1, PAL.GOLD_HI);
        if (d === 0) {
            c.rect(11, 10, 1, 3, PAL.STONE_SH);
            c.rect(20, 10, 1, 3, PAL.STONE_DARK);
        }
        c.rect(15, 5, 2, 2, PAL.RED_BASE);
        c.px(15, 5, PAL.RED_HI);
    }));

    // Armor Leather
    writePNG(path.join(equipLayerDir, 'layer_armor_leather.png'), buildEquipLayerSheet((c) => {
        c.rect(12, 18, 8, 6, PAL.WOOD_BASE);
        c.rect(12, 18, 4, 5, PAL.WOOD_LT);
        c.rect(12, 22, 8, 2, PAL.WOOD_DARK);
        c.rect(15, 22, 2, 2, PAL.GOLD_HI);
    }));

    // Boots Traveler
    writePNG(path.join(equipLayerDir, 'layer_boots_traveler.png'), buildEquipLayerSheet((c) => {
        c.rect(12, 26, 3, 3, PAL.GOLD_SH);
        c.rect(17, 26, 3, 3, PAL.GOLD_SH);
        c.px(12, 26, PAL.GOLD_HI);
        c.px(17, 26, PAL.GOLD_HI);
    }));

    // Cape Crimson
    writePNG(path.join(equipLayerDir, 'layer_cape_crimson.png'), buildEquipLayerSheet((c, d) => {
        if (d === 3) {
            c.polygon([[12, 17], [20, 17], [22, 26], [10, 26]], PAL.RED_BASE);
            c.rect(12, 17, 4, 8, PAL.RED_LT);
        } else if (d === 1) {
            c.polygon([[18, 17], [23, 25], [17, 25]], PAL.RED_BASE);
        } else if (d === 2) {
            c.polygon([[14, 17], [9, 25], [15, 25]], PAL.RED_BASE);
        } else {
            c.rect(11, 17, 2, 8, PAL.RED_BASE);
            c.rect(19, 17, 2, 8, PAL.RED_SH);
        }
    }));

    // Bag Adventurer
    writePNG(path.join(equipLayerDir, 'layer_bag_adventurer.png'), buildEquipLayerSheet((c, d) => {
        const bx = d === 1 ? 18 : d === 2 ? 10 : 13;
        c.rect(bx, 18, 6, 6, PAL.WOOD_BASE);
        c.rect(bx, 18, 5, 2, PAL.WOOD_HI);
        c.rect(bx + 2, 20, 2, 2, PAL.GOLD_HI);
    }));

    // Amulet Sun
    writePNG(path.join(equipLayerDir, 'layer_amulet_sun.png'), buildEquipLayerSheet((c, d) => {
        if (d !== 3) {
            c.rect(15, 19, 2, 2, PAL.GOLD_HI);
            c.px(15, 19, PAL.GOLD_WHITE);
        } else {
            c.rect(15, 17, 2, 1, PAL.GOLD_BASE);
        }
    }));
}

// ============================================================================
// 4. AMBIENT VFX + 8 NEW 4-FRAME PIXEL-ART VFX SPRITESHEETS (assets/effects/)
// ============================================================================

function generateVFX() {
    // Existing ambient VFX with exact manifest dimensions
    const leaf = new PxArt(6, 6);
    leaf.ellipse(3, 3, 2.5, 1.5, PAL.GRASS_LT);
    leaf.px(2, 2, PAL.GRASS_HI);
    leaf.px(4, 3, PAL.GRASS_SH);
    leaf.save(path.join(propsDir, 'leaf.png'), 1);

    const bfly = new PxArt(16, 16);
    bfly.ellipse(5, 7, 3.5, 4, PAL.GOLD_HI);
    bfly.ellipse(11, 7, 3.5, 4, PAL.GOLD_BASE);
    bfly.px(5, 6, PAL.CREAM_HI);
    bfly.rect(7, 5, 2, 6, PAL.INK);
    bfly.outline(PAL.INK);
    bfly.save(path.join(propsDir, 'butterfly.png'), 1);

    const bird = new PxArt(24, 24);
    bird.polygon([[2, 12], [10, 9], [12, 13], [8, 14]], PAL.CREAM_HI);
    bird.polygon([[22, 12], [14, 9], [12, 13], [16, 14]], PAL.CREAM_BASE);
    bird.ellipse(12, 12, 3, 2, PAL.WOOD_LT);
    bird.px(15, 12, PAL.GOLD_HI); // beak
    bird.outline(PAL.INK);
    bird.save(path.join(propsDir, 'bird.png'), 1);

    // Helper for 4-frame 256x64 VFX sheets (native 32x32 scaled 2x)
    const makeFxSheet = (name, drawFrameFn) => {
        const frames = [0, 1, 2, 3].map((f) => {
            const c = new PxArt(32, 32);
            drawFrameFn(c, f);
            return c.scale(2);
        });
        writePNG(path.join(fxDir, `${name}.png`), packHorizontalStrip(frames));
    };

    // 1. vfx_slash.png — sweeping curved steel & gold sword arc
    makeFxSheet('vfx_slash', (c, f) => {
        const startA = -1.3 + f * 0.45;
        const endA = startA + 1.9 - f * 0.25;
        for (let a = startA; a <= endA; a += 0.05) {
            const r = 11 + (f === 1 ? 1 : 0);
            const x = 16 + Math.cos(a) * r;
            const y = 16 + Math.sin(a) * r;
            const t = (a - startA) / Math.max(0.01, endA - startA);
            const col = t > 0.72 ? PAL.WHITE : t > 0.4 ? PAL.GOLD_HI : PAL.WATER_HI;
            c.ellipse(x, y, f < 2 ? 1.8 : 1.1, f < 2 ? 1.8 : 1.1, col);
        }
    });

    // 2. vfx_impact.png — radiant hit star & flying sparks
    makeFxSheet('vfx_impact', (c, f) => {
        const r = 4 + f * 3;
        if (f < 2) {
            c.ellipse(16, 16, 4 - f, 4 - f, PAL.WHITE);
            c.line(16 - r, 16, 16 + r, 16, PAL.GOLD_HI);
            c.line(16, 16 - r, 16, 16 + r, PAL.GOLD_HI);
        }
        for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + f * 0.2;
            const px = Math.round(16 + Math.cos(ang) * (r + 2));
            const py = Math.round(16 + Math.sin(ang) * (r + 2));
            c.rect(px, py, f < 2 ? 2 : 1, f < 2 ? 2 : 1, i % 2 ? PAL.GOLD_WHITE : PAL.FIRE_LT);
        }
    });

    // 3. vfx_magic.png — pulsing arcane cyan-amethyst projectile/burst
    makeFxSheet('vfx_magic', (c, f) => {
        const r = 4 + (f % 2) * 1.5;
        c.ellipse(16, 16, r + 2, r + 2, PAL.MAGIC_BASE);
        c.ellipse(16, 16, r, r, PAL.WATER_HI);
        c.ellipse(16, 16, Math.max(1, r - 2), Math.max(1, r - 2), PAL.WHITE);
        for (let i = 0; i < 4; i++) {
            const ang = f * 0.8 + i * (Math.PI / 2);
            c.px(Math.round(16 + Math.cos(ang) * 9), Math.round(16 + Math.sin(ang) * 9), PAL.MAGIC_HI);
        }
    });

    // 4. vfx_heal.png — rising emerald & gold healing crosses/sparkles
    makeFxSheet('vfx_heal', (c, f) => {
        const rise = f * 3;
        [[10, 22 - rise], [16, 18 - rise], [22, 23 - rise]].forEach(([x, y], i) => {
            const col = i === 1 ? PAL.GOLD_HI : PAL.GRASS_HI;
            c.rect(x - 1, y, 3, 1, col);
            c.rect(x, y - 1, 1, 3, col);
            c.px(x, y, PAL.WHITE);
        });
    });

    // 5. vfx_dust.png — expanding warm footstep/dodge dust cloud
    makeFxSheet('vfx_dust', (c, f) => {
        const spread = 2 + f * 3;
        const rad = Math.max(1.2, 4 - f * 0.8);
        c.ellipse(16 - spread, 20 - f, rad, rad * 0.8, PAL.CREAM_SH);
        c.ellipse(16 + spread, 20 - f, rad, rad * 0.8, PAL.CREAM_BASE);
        if (f < 3) c.ellipse(16, 18 - f * 1.5, rad * 1.1, rad * 0.9, PAL.CREAM_HI);
    });

    // 6. vfx_harvest.png — bursting wood/ore chips & sparkles
    makeFxSheet('vfx_harvest', (c, f) => {
        const d = 2 + f * 3;
        [[16 - d, 16 - d], [16 + d, 15 - d], [16 - d, 19 + f], [16 + d, 19 + f]].forEach(([x, y], i) => {
            c.rect(x, y, 2, 2, i % 2 ? PAL.GOLD_HI : PAL.WOOD_HI);
            c.px(x, y, PAL.CREAM_HI);
        });
    });

    // 7. vfx_fire.png — flickering ember & flame wisp
    makeFxSheet('vfx_fire', (c, f) => {
        const sway = (f % 2 === 0) ? -1 : 1;
        c.ellipse(16, 20, 4.5, 5, PAL.FIRE_DARK);
        c.ellipse(16 + sway, 19, 3.5, 4.5, PAL.FIRE_MID);
        c.ellipse(16, 20, 2.2, 3, PAL.FIRE_LT);
        c.rect(15, 20, 2, 2, PAL.FIRE_HOT);
        c.px(16 + sway * 2, 11 - f, PAL.GOLD_HI);
    });

    // 8. vfx_levelup.png — ascending golden radiant aura pillar!
    makeFxSheet('vfx_levelup', (c, f) => {
        const w = 10 - f * 2;
        c.rect(16 - Math.floor(w / 2), 4, w, 24, PAL.GOLD_BASE, 160);
        c.rect(15, 3, 2, 25, PAL.GOLD_WHITE, 230);
        const yStar = 24 - f * 5;
        [[9, yStar], [23, yStar - 2], [16, yStar - 4]].forEach(([sx, sy]) => {
            c.rect(sx - 1, sy, 3, 1, PAL.GOLD_HI);
            c.rect(sx, sy - 1, 1, 3, PAL.GOLD_HI);
            c.px(sx, sy, PAL.WHITE);
        });
    });
}

function generateAllItemsAndVFXV2() {
    fs.mkdirSync(itemsDir, { recursive: true });
    fs.mkdirSync(equipIconDir, { recursive: true });
    fs.mkdirSync(equipLayerDir, { recursive: true });
    fs.mkdirSync(fxDir, { recursive: true });

    generateBaseItems();
    generateEquipmentIcons();
    generateEquipmentLayers();
    generateVFX();

    console.log('[V2 Items & VFX] Generated 33 item/equipment icons + 12 modular Toya equipment layers + 11 VFX assets.');
}

if (require.main === module) {
    generateAllItemsAndVFXV2();
}

module.exports = { generateAllItemsAndVFXV2, generateEquipmentLayers };
