/**
 * scripts/spritekiln/generate_resources_ui.js
 * Phase 7: Generates:
 *   - All 10 harvestable world resources (with 4 visual states: available, harvesting, depleted, respawning)
 *   - All inventory icons (canonical + expanded resources)
 *   - Complete medieval fantasy pixel-art UI kit (bars, inventory slot, equipment frame, skill icons,
 *     quest journal, world map/minimap frame, dialogue panel, badge banner, battle arena BG)
 *   - Ambient VFX sprites (leaf, butterfly, bird)
 */

const fs = require('fs');
const path = require('path');
const { buildSpriteWorkflow, buildFullImageWorkflow, queueAndFetch, MASTER_HEX } = require('./comfy_client');
const { decodePNG, alignToFootAnchor, alignCentered, scaleNearest, writePNG, packHorizontalStrip, createImage, blit } = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const itemsDir = path.join(rootDir, 'assets/items');
const resDir = path.join(rootDir, 'assets/props/resources');
const uiDir = path.join(rootDir, 'assets/ui');
const propsDir = path.join(rootDir, 'assets/props');
const force = process.argv.includes('--force');

function makeDepletedTint(img, factor = 0.55) {
    const out = { width: img.width, height: img.height, data: Buffer.from(img.data) };
    for (let i = 0; i < out.data.length; i += 4) {
        if (out.data[i + 3] === 0) continue;
        const avg = (out.data[i] + out.data[i + 1] + out.data[i + 2]) / 3;
        out.data[i] = Math.round((out.data[i] * 0.4 + avg * 0.6) * factor);
        out.data[i + 1] = Math.round((out.data[i + 1] * 0.4 + avg * 0.6) * factor);
        out.data[i + 2] = Math.round((out.data[i + 2] * 0.4 + avg * 0.6) * factor);
    }
    return out;
}

function makeShakenFrame(img, dx = 2) {
    const out = createImage(img.width, img.height);
    blit(out, img, dx, -1);
    return out;
}

function makeRespawnSprout(img) {
    const small = scaleNearest(img, Math.round(img.width * 0.65), Math.round(img.height * 0.65));
    return alignToFootAnchor(small, img.width, img.height, { footMarginBottom: 3, preserveScale: true });
}

// 10 Section 11 Harvestable Resource Families (World Node + Matching Inventory Icon)
const RESOURCES = [
    {
        id: 'wood', canonicalIcon: 'wood.png', seed: 7101,
        nodePrompt: 'stacked bundle of freshly chopped oak timber logs beside a sturdy woodland stump, RPG harvestable wood node',
        iconPrompt: 'neatly tied bundle of three warm oak firewood logs, medieval RPG inventory icon'
    },
    {
        id: 'stone', canonicalIcon: 'stone.png', seed: 7102,
        nodePrompt: 'jagged cluster of harvestable grey quarry limestone boulders with cracks, RPG mining node',
        iconPrompt: 'chunky faceted grey quarry stone rock material, medieval RPG inventory icon'
    },
    {
        id: 'copper', canonicalIcon: 'copper.png', seed: 7103,
        nodePrompt: 'rocky ore vein outcrop sparkling with bright warm orange-brown copper mineral seams, RPG mining node',
        iconPrompt: 'glinting raw orange-bronze copper ore nugget chunk, medieval RPG inventory icon'
    },
    {
        id: 'iron', canonicalIcon: 'iron.png', seed: 7104,
        nodePrompt: 'dark slate rock vein streaked with metallic blue-grey iron ore seams, RPG mining node',
        iconPrompt: 'heavy dark metallic silver-grey raw iron ore chunk, medieval RPG inventory icon'
    },
    {
        id: 'crystal', canonicalIcon: 'crystal.png', seed: 7105,
        nodePrompt: 'cluster of tall luminous turquoise-cyan arcane crystals jutting from stone base, RPG harvestable crystal node',
        iconPrompt: 'faceted glowing turquoise magic crystal shard gem, medieval RPG inventory icon'
    },
    {
        id: 'fiber', canonicalIcon: 'fiber.png', seed: 7106,
        nodePrompt: 'tall golden-green wild flax and hemp fiber stalks swaying in a dense tuft, RPG harvestable plant node',
        iconPrompt: 'braided golden-beige bundle of woven wild plant fibers, medieval RPG inventory icon'
    },
    {
        id: 'herb', canonicalIcon: 'herb.png', seed: 7107,
        nodePrompt: 'lush medicinal herb cluster with emerald leaves and pale yellow soothing blossoms, RPG gathering node',
        iconPrompt: 'fresh sprig of green medicinal healing herb leaves with tiny golden flower, medieval RPG inventory icon'
    },
    {
        id: 'mushroom', canonicalIcon: 'mushroom.png', seed: 7108,
        nodePrompt: 'forest patch of plump amber and crimson spotted edible woodland mushrooms, RPG gathering node',
        iconPrompt: 'plump fantasy woodland mushroom with warm red-orange spotted cap, medieval RPG inventory icon'
    },
    {
        id: 'rare_ore', canonicalIcon: 'rare_ore.png', seed: 7109,
        nodePrompt: 'ancient dark volcanic rock outcrop gleaming with rare golden mythril ore veins, RPG rare mining node',
        iconPrompt: 'shimmering golden-violet rare mythril ore ingot nugget, medieval RPG inventory icon'
    },
    {
        id: 'magic_essence', canonicalIcon: 'magic_essence.png', seed: 7110,
        nodePrompt: 'ancient mossy runestone pedestal radiating swirling violet and cyan magical essence motes, RPG magic node',
        iconPrompt: 'glowing violet-cyan crystalline arcane essence orb wisp, medieval RPG inventory icon'
    }
];

// Canonical remaining item icons in assets/items/
const EXTRA_ITEMS = [
    { id: 'potion', file: 'potion.png', seed: 7201, prompt: 'medieval round glass healing potion flask filled with bright ruby red liquid and cork stopper' },
    { id: 'bridge', file: 'bridge.png', seed: 7202, prompt: 'miniature crafted wooden plank bridge kit tied with rope' },
    { id: 'coins', file: 'coins.png', seed: 7203, prompt: 'gleaming stack of medieval stamped gold coins' },
    { id: 'sword_upgrade', file: 'sword_upgrade.png', seed: 7204, prompt: 'medieval blacksmith whetstone sharpening block with sparkling golden glint' },
    { id: 'trophy', file: 'trophy.png', seed: 7205, prompt: 'ornate ancient golden chalice guardian trophy relic inlaid with emerald gem' },
    { id: 'berry', file: 'berry.png', seed: 7206, prompt: 'juicy bunch of bright crimson wild forest berries with two green leaves' }
];

// Skill icons (Section 12 UI)
const SKILL_ICONS = [
    { id: 'skill_slash', seed: 7301, prompt: 'glowing silver crescent sword slash emblem on dark bronze medallion' },
    { id: 'skill_bow', seed: 7302, prompt: 'glowing golden arrow bow shot emblem on dark bronze medallion' },
    { id: 'skill_dodge', seed: 7303, prompt: 'swirling wind dash boot agility emblem on dark bronze medallion' },
    { id: 'skill_shield', seed: 7304, prompt: 'radiant golden oak shield guard emblem on dark bronze medallion' },
    { id: 'skill_gather', seed: 7305, prompt: 'crossed hatchet and pickaxe gathering craft emblem on dark bronze medallion' },
    { id: 'skill_heal', seed: 7306, prompt: 'glowing emerald leaf and warm amber heart healing emblem on dark bronze medallion' }
];

// Ambient VFX sprites (Section 6/12)
const VFX_SPRITES = [
    { id: 'leaf', outPath: path.join(propsDir, 'leaf.png'), w: 6, h: 6, pxW: 16, pxH: 16, seed: 7401, prompt: 'single small sunlit bright green oak leaf' },
    { id: 'butterfly', outPath: path.join(propsDir, 'butterfly.png'), w: 16, h: 16, pxW: 16, pxH: 16, seed: 7402, prompt: 'delicate golden yellow and cyan meadow butterfly with spread wings' },
    { id: 'bird', outPath: path.join(propsDir, 'bird.png'), w: 24, h: 24, pxW: 24, pxH: 24, seed: 7403, prompt: 'charming small blue-brown woodland songbird flying with spread wings' }
];

async function generateAllResourcesAndUI() {
    fs.mkdirSync(itemsDir, { recursive: true });
    fs.mkdirSync(resDir, { recursive: true });
    fs.mkdirSync(uiDir, { recursive: true });

    console.log('[Phase 7A] Generating 10 harvestable resources (4-state world sheets + icons)...');
    for (let i = 0; i < RESOURCES.length; i++) {
        const r = RESOURCES[i];
        const sheetPath = path.join(resDir, `res_${r.id}_states.png`);
        const singlePath = path.join(resDir, `res_${r.id}.png`);
        const iconPath = path.join(itemsDir, r.canonicalIcon);

        if (force || !fs.existsSync(sheetPath)) {
            const t0 = Date.now();
            const wfNode = buildSpriteWorkflow({
                prompt: r.nodePrompt,
                seed: r.seed,
                genWidth: 512,
                genHeight: 512,
                pixelWidth: 32,
                pixelHeight: 32,
                colors: 18,
                paletteHex: MASTER_HEX,
                outline: 'outer_auto',
                prefix: `res_node_${r.id}`
            });
            const resNode = await queueAndFetch(wfNode);
            const avail = alignToFootAnchor(decodePNG(resNode[0].buffer), 64, 64, { footMarginBottom: 3, maxHeightRatio: 0.86 });
            const harvesting = makeShakenFrame(avail, 2);
            const depleted = makeDepletedTint(alignToFootAnchor(scaleNearest(avail, 48, 36), 64, 64, { footMarginBottom: 3, preserveScale: true }), 0.52);
            const respawning = makeRespawnSprout(avail);

            writePNG(singlePath, avail);
            // 4-frame state sheet (256x64): [0: available, 1: harvesting, 2: depleted, 3: respawning]
            writePNG(sheetPath, packHorizontalStrip([avail, harvesting, depleted, respawning]));
            console.log(`  [Res ${i + 1}/10] Node ${r.id} (4 states) (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        }

        if (force || !fs.existsSync(iconPath) || ['wood', 'stone', 'fiber', 'herb'].includes(r.id)) {
            const t0 = Date.now();
            const wfIcon = buildSpriteWorkflow({
                prompt: r.iconPrompt,
                seed: r.seed + 100,
                genWidth: 512,
                genHeight: 512,
                pixelWidth: 32,
                pixelHeight: 32,
                colors: 16,
                paletteHex: MASTER_HEX,
                outline: 'outer_auto',
                suffixType: 'icon',
                prefix: `res_icon_${r.id}`
            });
            const resIcon = await queueAndFetch(wfIcon);
            writePNG(iconPath, alignCentered(decodePNG(resIcon[0].buffer), 32, 32, 0.08));
            console.log(`  [Res ${i + 1}/10] Icon ${r.canonicalIcon} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        }
    }

    console.log('[Phase 7B] Upgrading canonical item icons & skill icons...');
    for (const it of EXTRA_ITEMS) {
        const outPath = path.join(itemsDir, it.file);
        const t0 = Date.now();
        const wf = buildSpriteWorkflow({
            prompt: it.prompt,
            seed: it.seed,
            genWidth: 512,
            genHeight: 512,
            pixelWidth: 32,
            pixelHeight: 32,
            colors: 16,
            paletteHex: MASTER_HEX,
            outline: 'outer_auto',
            suffixType: 'icon',
            prefix: `item_${it.id}`
        });
        const res = await queueAndFetch(wf);
        writePNG(outPath, alignCentered(decodePNG(res[0].buffer), 32, 32, 0.08));
        console.log(`  [Item] ${it.file} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    for (const sk of SKILL_ICONS) {
        const outPath = path.join(uiDir, `${sk.id}.png`);
        if (!force && fs.existsSync(outPath)) continue;
        const t0 = Date.now();
        const wf = buildSpriteWorkflow({
            prompt: sk.prompt,
            seed: sk.seed,
            genWidth: 512,
            genHeight: 512,
            pixelWidth: 32,
            pixelHeight: 32,
            colors: 18,
            paletteHex: MASTER_HEX,
            outline: 'outer_auto',
            suffixType: 'icon',
            prefix: sk.id
        });
        const res = await queueAndFetch(wf);
        writePNG(outPath, alignCentered(decodePNG(res[0].buffer), 32, 32, 0.04));
        console.log(`  [Skill] ${sk.id}.png (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    console.log('[Phase 7C] Generating Medieval Fantasy Pixel-Art UI Kit & Battle Arena...');
    const UI_FULL_ASSETS = [
        {
            id: 'battle_bg', outPath: path.join(uiDir, 'battle_bg.png'),
            w: 800, h: 600, genW: 800, genH: 600, pxW: 200, pxH: 150, seed: 7501,
            prompt: 'modern 16-bit 32-bit pixel art medieval fantasy sunlit forest glade clearing with ancient mossy stone ruins and distant rolling hills under bright warm sky, RPG turn-based battle arena background, vibrant natural greens and warm stone, sunlit top-left, no characters, no text, crisp pixels'
        },
        {
            id: 'panel_frame', outPath: path.join(uiDir, 'panel_frame.png'),
            w: 128, h: 128, genW: 512, genH: 512, pxW: 64, pxH: 64, seed: 7502,
            prompt: 'modern 16-bit pixel art square medieval fantasy RPG inventory wooden panel box frame with aged bronze corner rivets and warm parchment center, crisp symmetrical border, no text, flat UI element'
        },
        {
            id: 'ui_frame', outPath: path.join(uiDir, 'ui_frame.png'),
            w: 298, h: 153, genW: 768, genH: 384, pxW: 149, pxH: 76, seed: 7503,
            prompt: 'modern 16-bit pixel art horizontal medieval fantasy RPG dialogue and HUD window frame made of warm carved oak wood, golden bronze corner ornaments and clean warm parchment center, no text, crisp pixel borders'
        },
        {
            id: 'badge_banner', outPath: path.join(uiDir, 'badge_banner.png'),
            w: 273, h: 83, genW: 768, genH: 256, pxW: 136, pxH: 41, seed: 7504,
            prompt: 'modern 16-bit pixel art medieval fantasy ribbon scroll title banner made of warm cream parchment with bronze end finials and crimson cloth trim, clean empty center, no text, crisp pixels'
        },
        {
            id: 'ui_slot', outPath: path.join(uiDir, 'ui_slot.png'),
            w: 48, h: 48, genW: 512, genH: 512, pxW: 24, pxH: 24, seed: 7505,
            prompt: 'modern 16-bit pixel art single square medieval RPG inventory item slot recessed dark wood interior with beveled bronze frame border, empty, no text'
        },
        {
            id: 'ui_equip_frame', outPath: path.join(uiDir, 'ui_equip_frame.png'),
            w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 7506,
            prompt: 'modern 16-bit pixel art ornate square medieval RPG equipment slot frame with golden bronze corner filigree and dark velvet recessed interior, empty, no text'
        },
        {
            id: 'ui_bar_hp', outPath: path.join(uiDir, 'ui_bar_hp.png'),
            w: 160, h: 24, genW: 640, genH: 128, pxW: 80, pxH: 12, seed: 7507,
            prompt: 'modern 16-bit pixel art horizontal medieval RPG health bar frame in aged bronze filled with gleaming ruby crimson vitality liquid, crisp pixel border, no text'
        },
        {
            id: 'ui_bar_mp', outPath: path.join(uiDir, 'ui_bar_mp.png'),
            w: 160, h: 24, genW: 640, genH: 128, pxW: 80, pxH: 12, seed: 7508,
            prompt: 'modern 16-bit pixel art horizontal medieval RPG mana bar frame in aged bronze filled with glowing azure cyan arcane liquid, crisp pixel border, no text'
        },
        {
            id: 'ui_quest_journal', outPath: path.join(uiDir, 'ui_quest_journal.png'),
            w: 256, h: 192, genW: 640, genH: 480, pxW: 128, pxH: 96, seed: 7509,
            prompt: 'modern 16-bit pixel art open medieval leather-bound quest journal book with blank warm cream parchment pages and crimson ribbon bookmark, top-down flat UI backdrop, no text'
        },
        {
            id: 'ui_worldmap_frame', outPath: path.join(uiDir, 'ui_worldmap_frame.png'),
            w: 256, h: 192, genW: 640, genH: 480, pxW: 128, pxH: 96, seed: 7510,
            prompt: 'modern 16-bit pixel art vintage medieval fantasy parchment world map scroll frame with bronze compass rose corner ornament and empty cream center, no text'
        },
        {
            id: 'ui_minimap_frame', outPath: path.join(uiDir, 'ui_minimap_frame.png'),
            w: 128, h: 128, genW: 512, genH: 512, pxW: 64, pxH: 64, seed: 7511,
            prompt: 'modern 16-bit pixel art square ornate bronze and oak medieval RPG minimap compass bezel frame with clean recessed center, no text'
        }
    ];

    for (const u of UI_FULL_ASSETS) {
        const t0 = Date.now();
        const wf = buildFullImageWorkflow({
            prompt: u.prompt,
            seed: u.seed,
            genWidth: u.genW,
            genHeight: u.genH,
            pixelWidth: u.pxW,
            pixelHeight: u.pxH,
            colors: 28,
            dither: 'none',
            paletteHex: MASTER_HEX,
            prefix: `ui_${u.id}`
        });
        const res = await queueAndFetch(wf);
        writePNG(u.outPath, scaleNearest(decodePNG(res[0].buffer), u.w, u.h));
        if (u.id === 'panel_frame') {
            fs.copyFileSync(u.outPath, path.join(uiDir, 'ui_panel.png'));
        }
        console.log(`  [UI] ${u.id} (${u.w}x${u.h}) (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    console.log('[Phase 7D] Generating ambient VFX sprites (leaf, butterfly, bird)...');
    for (const v of VFX_SPRITES) {
        const t0 = Date.now();
        const wf = buildSpriteWorkflow({
            prompt: v.prompt,
            seed: v.seed,
            genWidth: 512,
            genHeight: 512,
            pixelWidth: v.pxW,
            pixelHeight: v.pxH,
            colors: 10,
            paletteHex: MASTER_HEX,
            outline: v.w <= 8 ? 'none' : 'outer_auto',
            suffixType: 'icon',
            prefix: `vfx_${v.id}`
        });
        const res = await queueAndFetch(wf);
        writePNG(v.outPath, alignCentered(decodePNG(res[0].buffer), v.w, v.h, 0.04));
        console.log(`  [VFX] ${v.id} (${v.w}x${v.h}) (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    console.log('[Phase 7 Resources & UI] All resources, icons, UI kit & VFX exported!');
}

generateAllResourcesAndUI().catch(err => {
    console.error('[Phase 7 Resources & UI] FAILED:', err);
    process.exit(1);
});
