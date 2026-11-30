/**
 * scripts/spritekiln/generate_equipment.js
 * Phase 5: Generates all 12 modular equipment families (inventory icons + directional
 * transparent overlay layers extracted directly from Toya's reference frames via SpriteKiln's SK_LayerExtract).
 */

const fs = require('fs');
const path = require('path');
const {
    MASTER_HEX,
    uploadImage,
    queueAndFetch,
    buildSpriteWorkflow,
    buildEquipmentLayerWorkflow
} = require('./comfy_client');
const {
    decodePNG,
    writePNG,
    alignCentered,
    flipHorizontal,
    packHorizontalStrip,
    hardAlpha,
    scaleNearest
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const equipIconDir = path.join(rootDir, 'assets/items/equipment');
const equipLayerDir = path.join(rootDir, 'assets/characters/equipment');
const refDir = path.join(rootDir, 'assets/characters/toya_refs');
const force = process.argv.includes('--force');

const EQUIPMENT = [
    {
        id: 'sword_iron', slot: 'weapon', name: 'Épée en Fer',
        iconPrompt: 'medieval steel knight shortsword with bronze crossguard and leather grip, RPG weapon icon',
        layerDesc: 'a shining silver steel shortsword with bronze crossguard held ready in the right hand',
        seed: 5101
    },
    {
        id: 'axe_woodcutter', slot: 'weapon', name: 'Hache de Bûcheron',
        iconPrompt: 'sturdy medieval iron woodcutting axe with carved oak handle, RPG tool weapon icon',
        layerDesc: 'a sturdy iron woodcutting axe with oak handle held in the right hand',
        seed: 5102
    },
    {
        id: 'pickaxe_miner', slot: 'weapon', name: 'Pioche de Mineur',
        iconPrompt: 'forged iron mining pickaxe with sturdy wooden shaft, RPG gathering tool icon',
        layerDesc: 'an iron mining pickaxe with wooden shaft held in the right hand',
        seed: 5103
    },
    {
        id: 'bow_hunter', slot: 'weapon', name: 'Arc de Chasseur',
        iconPrompt: 'curved medieval oak recurve hunting bow with taut bowstring, RPG ranged weapon icon',
        layerDesc: 'a curved wooden hunting bow held in the left hand and a quiver on the back',
        seed: 5104
    },
    {
        id: 'staff_arcane', slot: 'weapon', name: 'Bâton Magique',
        iconPrompt: 'carved oak wizard magic staff topped with a glowing cyan runic crystal orb, RPG weapon icon',
        layerDesc: 'a tall oak magic staff topped with a glowing cyan crystal held in the right hand',
        seed: 5105
    },
    {
        id: 'shield_oak', slot: 'offhand', name: 'Bouclier de Chêne',
        iconPrompt: 'round medieval oak wooden kite shield reinforced with bronze iron rim and central boss, RPG offhand icon',
        layerDesc: 'a round oak wooden shield with iron rim strapped to the left arm',
        seed: 5106
    },
    {
        id: 'helmet_iron', slot: 'head', name: 'Casque en Fer',
        iconPrompt: 'medieval steel adventurer open-face helmet with bronze trim, RPG armor helmet icon',
        layerDesc: 'a polished steel medieval adventurer helmet with bronze trim worn on the head',
        seed: 5107
    },
    {
        id: 'armor_leather', slot: 'chest', name: 'Armure de Cuir Renforcé',
        iconPrompt: 'medieval reinforced brown leather chestplate cuirass with iron shoulder pauldrons, RPG armor icon',
        layerDesc: 'reinforced brown leather and iron plate shoulder pauldrons and chest armor worn over the tunic',
        seed: 5108
    },
    {
        id: 'boots_traveler', slot: 'feet', name: 'Bottes de Voyageur',
        iconPrompt: 'pair of sturdy medieval leather adventurer boots with bronze buckles and cuffs, RPG footwear icon',
        layerDesc: 'heavy reinforced dark leather adventurer boots with golden bronze buckles worn on the feet',
        seed: 5109
    },
    {
        id: 'cape_crimson', slot: 'back', name: 'Cape Pourpre',
        iconPrompt: 'flowing medieval crimson red traveler cloak cape with golden clasp brooch, RPG cape icon',
        layerDesc: 'a flowing crimson red medieval traveler cape fastened at the shoulders with a gold clasp',
        seed: 5110
    },
    {
        id: 'bag_adventurer', slot: 'bag', name: 'Sac d\'Aventurier',
        iconPrompt: 'medieval brown leather adventurer backpack satchel with rolled bedroll and brass buckles, RPG bag icon',
        layerDesc: 'a brown leather adventurer backpack satchel with rolled blanket strapped to the back',
        seed: 5111
    },
    {
        id: 'amulet_sun', slot: 'accessory', name: 'Amulette Solaire',
        iconPrompt: 'ornate medieval golden sun pendant amulet necklace with glowing amber gem, RPG accessory icon',
        layerDesc: 'a bright golden sun amulet pendant glowing warmly around the neck',
        seed: 5112
    }
];

async function generateAllEquipment() {
    fs.mkdirSync(equipIconDir, { recursive: true });
    fs.mkdirSync(equipLayerDir, { recursive: true });

    // Upload Toya's 3 unique cardinal direction references (S, E, N; W is cleanly mirrored from E)
    const dirRefs = {};
    for (const d of ['S', 'E', 'N']) {
        const refPath = path.join(refDir, `dir_${d}.png`);
        if (!fs.existsSync(refPath)) {
            throw new Error(`Missing Toya reference ${refPath}. Run generate_toya.js first!`);
        }
        dirRefs[d] = await uploadImage(refPath, `toya_equip_base_${d}.png`);
    }

    let idx = 0;
    for (const eq of EQUIPMENT) {
        idx++;
        // 1. Generate 32x32 Inventory Icon
        const iconPath = path.join(equipIconDir, `${eq.id}.png`);
        if (force || !fs.existsSync(iconPath)) {
            const t0 = Date.now();
            const wfIcon = buildSpriteWorkflow({
                prompt: eq.iconPrompt,
                seed: eq.seed,
                genWidth: 512,
                genHeight: 512,
                pixelWidth: 32,
                pixelHeight: 32,
                colors: 16,
                paletteHex: MASTER_HEX,
                outline: 'outer_auto',
                suffixType: 'icon',
                prefix: `eq_icon_${eq.id}`
            });
            const res = await queueAndFetch(wfIcon);
            writePNG(iconPath, alignCentered(decodePNG(res[0].buffer), 32, 32, 0.08));
            console.log(`[Equip ${idx}/${EQUIPMENT.length}] Icon ${eq.id} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        }

        // Also mirror key icons into canonical assets/items/ if applicable
        if (eq.id === 'axe_woodcutter') {
            fs.copyFileSync(iconPath, path.join(rootDir, 'assets/items/hatchet.png'));
        } else if (eq.id === 'staff_arcane') {
            fs.copyFileSync(iconPath, path.join(rootDir, 'assets/items/reinforced_staff.png'));
        }

        // 2. Extract 4-direction transparent equipment overlay sheet (256x64: S, W, E, N) via SpriteKiln SK_LayerExtract
        const layerPath = path.join(equipLayerDir, `layer_${eq.id}.png`);
        if (force || !fs.existsSync(layerPath)) {
            const t0 = Date.now();
            const extracted = {};
            let sOff = 0;
            for (const d of ['S', 'E', 'N']) {
                const wfLayer = buildEquipmentLayerWorkflow({
                    baseFrameName: dirRefs[d],
                    gearDescription: eq.layerDesc,
                    seed: eq.seed + 500 + sOff++,
                    loraStrength: 0.55,
                    longSide: 512,
                    tolerance: 0.08,
                    prefix: `eq_layer_${eq.id}_${d}`
                });
                const res = await queueAndFetch(wfLayer);
                const raw = hardAlpha(scaleNearest(decodePNG(res[0].buffer), 64, 64));
                extracted[d] = raw;
            }
            extracted.W = flipHorizontal(extracted.E);
            writePNG(layerPath, packHorizontalStrip([extracted.S, extracted.W, extracted.E, extracted.N]));
            console.log(`[Equip ${idx}/${EQUIPMENT.length}] Layer sheet ${eq.id} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        }
    }

    console.log('[Phase 5 Equipment] All 12 modular equipment icons + 4-dir SK_LayerExtract overlay sheets exported!');
}

generateAllEquipment().catch(err => {
    console.error('[Phase 5 Equipment] FAILED:', err);
    process.exit(1);
});
