/**
 * scripts/spritekiln/generate_npcs_enemies.js
 * Phase 6: Generates all original NPCs (Section 10) and original Enemies + Bosses (Section 10)
 * with readable silhouettes and attack-telegraph animation frames via ComfyUI-SpriteKiln.
 */

const fs = require('fs');
const path = require('path');
const { buildSpriteWorkflow, buildPoseEditWorkflow, uploadImage, queueAndFetch, MASTER_HEX } = require('./comfy_client');
const { decodePNG, alignToFootAnchor, writePNG, packHorizontalStrip, createImage, blit } = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const charDir = path.join(rootDir, 'assets/characters');
const npcDir = path.join(charDir, 'npcs');
const monDir = path.join(rootDir, 'assets/monsters');
const force = process.argv.includes('--force');

const NPCS = [
    // Canonical existing NPCs (upgraded in-place, exact manifest dimensions preserved)
    {
        id: 'npc_guide', outPath: path.join(charDir, 'npc_guide.png'), mirrorProp: path.join(rootDir, 'assets/props/npc_guide.png'),
        w: 48, h: 64, pxW: 24, pxH: 32, seed: 6101,
        prompt: 'friendly medieval village scout guide NPC wearing sage hooded cloak, leather satchel and holding a wooden walking staff, warm smile, original fantasy character'
    },
    {
        id: 'npc_elder', outPath: path.join(charDir, 'npc_elder.png'), mirrorProp: path.join(rootDir, 'assets/props/npc_elder.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6102,
        prompt: 'wise medieval village elder with long silver beard, warm ochre embroidered robe and carved oak cane, original fantasy RPG NPC'
    },
    // Expanded Section 10 NPC roster
    {
        id: 'npc_villager', outPath: path.join(npcDir, 'npc_villager.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6103,
        prompt: 'cheerful medieval village farmer peasant in cream linen shirt, brown vest and woven straw hat, original fantasy RPG NPC'
    },
    {
        id: 'npc_blacksmith', outPath: path.join(npcDir, 'npc_blacksmith.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6104,
        prompt: 'burly medieval village blacksmith wearing thick dark leather apron, rolled sleeves and holding a heavy forging hammer, original fantasy RPG NPC'
    },
    {
        id: 'npc_merchant', outPath: path.join(npcDir, 'npc_merchant.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6105,
        prompt: 'jolly medieval traveling merchant in plum-colored coat with golden buttons, coin pouch and feathered cap, original fantasy RPG NPC'
    },
    {
        id: 'npc_artisan', outPath: path.join(npcDir, 'npc_artisan.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6106,
        prompt: 'skilled medieval craftsperson woodworker wearing olive canvas work apron with tool belt and measuring square, original fantasy RPG NPC'
    },
    {
        id: 'npc_guard', outPath: path.join(npcDir, 'npc_guard.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6107,
        prompt: 'steadfast medieval town guard soldier in steel kettle helmet, forest-green surcoat over chainmail holding a halberd spear, original fantasy RPG NPC'
    },
    {
        id: 'npc_explorer', outPath: path.join(npcDir, 'npc_explorer.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6108,
        prompt: 'daring medieval frontier explorer ranger in weathered tan trench coat, compass belt, rolled map backpack and leather boots, original fantasy RPG NPC'
    },
    {
        id: 'npc_alchemist', outPath: path.join(npcDir, 'npc_alchemist.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6109,
        prompt: 'eccentric medieval herbalist alchemist wearing deep teal hooded robe, brass goggles and holding a glowing potion flask, original fantasy RPG NPC'
    }
];

const ENEMIES = [
    // Canonical existing monsters (upgraded in-place + animated 4-frame sheets with telegraph!)
    {
        id: 'slime_charger',
        outPath: path.join(monDir, 'slime_charger.png'),
        sheetPath: path.join(monDir, 'slime_charger_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6201,
        prompt: 'original translucent emerald-cyan forest dew slime monster with sparkling leaf core and mischievous bright amber eyes, bouncy silhouette, fantasy RPG enemy',
        telegraphPrompt: 'the slime monster squashing low and glowing bright amber-red coiled tightly ready to lunge forward'
    },
    {
        id: 'goblin_shooter',
        outPath: path.join(monDir, 'goblin_shooter.png'),
        sheetPath: path.join(monDir, 'goblin_shooter_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6202,
        prompt: 'original mischievous woodland thorn-imp spriggat skirmisher with mossy bark mask, leafy cloak and wooden blowgun sling, fantasy RPG ranged enemy',
        telegraphPrompt: 'the woodland skirmisher pulling back its wooden sling with a glowing cyan thorn dart aiming forward ready to fire'
    },
    {
        id: 'boss_guardian',
        outPath: path.join(monDir, 'boss_guardian.png'),
        sheetPath: path.join(monDir, 'boss_guardian_sheet.png'),
        w: 128, h: 128, pxW: 64, pxH: 64, seed: 6203,
        prompt: 'imposing original ancient moss-covered runic stone forest guardian colossus boss with glowing turquoise crystal core, carved stag antlers of stone and massive granite fists, fantasy RPG dungeon boss',
        telegraphPrompt: 'the ancient stone colossus raising both massive glowing runic fists high overhead charging a ground slam attack'
    },

    // Expanded Section 10 Original Enemy Roster
    {
        id: 'forest_creature',
        outPath: path.join(monDir, 'forest_creature.png'),
        sheetPath: path.join(monDir, 'forest_creature_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6204,
        prompt: 'original bristling wild bramble-boar forest beast with leafy mossy mane and curved ivory tusks, four-legged fantasy RPG creature',
        telegraphPrompt: 'the bramble-boar lowering its horned head pawing the ground ready to charge'
    },
    {
        id: 'wolf',
        outPath: path.join(monDir, 'wolf.png'),
        sheetPath: path.join(monDir, 'wolf_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6205,
        prompt: 'original fierce grey-brown timber dire wolf predator with shaggy ruff, amber eyes and sharp silhouette, fantasy RPG wild enemy',
        telegraphPrompt: 'the timber wolf crouching low baring fangs ready to pounce forward'
    },
    {
        id: 'spider',
        outPath: path.join(monDir, 'spider.png'),
        sheetPath: path.join(monDir, 'spider_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6206,
        prompt: 'original giant woodland weaver spider monster with dark obsidian carapace, amber markings on abdomen and glowing eyes, fantasy RPG enemy',
        telegraphPrompt: 'the giant spider rearing up its front legs spitting venom fangs gleaming ready to strike'
    },
    {
        id: 'bandit',
        outPath: path.join(monDir, 'bandit.png'),
        sheetPath: path.join(monDir, 'bandit_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6207,
        prompt: 'original rugged medieval highwayman rogue bandit wearing crimson scarf mask, dark leather cloak and holding twin iron daggers, fantasy RPG enemy',
        telegraphPrompt: 'the rogue bandit lunging forward raising twin steel daggers gleaming for a slash'
    },
    {
        id: 'skeleton',
        outPath: path.join(monDir, 'skeleton.png'),
        sheetPath: path.join(monDir, 'skeleton_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6208,
        prompt: 'original ancient animated crypt skeleton warrior with weathered bone ribs, rusted bronze shield and notched curved sword, fantasy RPG dungeon enemy',
        telegraphPrompt: 'the skeleton warrior raising its notched sword high overhead ready to cleave downward'
    },
    {
        id: 'golem',
        outPath: path.join(monDir, 'golem.png'),
        sheetPath: path.join(monDir, 'golem_sheet.png'),
        w: 96, h: 96, pxW: 48, pxH: 48, seed: 6209,
        prompt: 'original heavy carved sandstone and copper ore mine golem construct with glowing amber furnace core and chunky stone arms, fantasy RPG enemy',
        telegraphPrompt: 'the stone golem winding back a heavy boulder fist glowing hot amber ready to smash'
    },
    {
        id: 'ancient_spirit',
        outPath: path.join(monDir, 'ancient_spirit.png'),
        sheetPath: path.join(monDir, 'ancient_spirit_sheet.png'),
        w: 64, h: 64, pxW: 32, pxH: 32, seed: 6210,
        prompt: 'original floating ethereal woodland wisp spirit wearing a cracked wooden owl mask with swirling turquoise and violet spectral ribbons, fantasy RPG enemy',
        telegraphPrompt: 'the spectral spirit flaring bright cyan runic energy orbs around its raised hands casting a spell'
    },
    {
        id: 'mini_boss_warden',
        outPath: path.join(monDir, 'mini_boss_warden.png'),
        sheetPath: path.join(monDir, 'mini_boss_warden_sheet.png'),
        w: 96, h: 96, pxW: 48, pxH: 48, seed: 6211,
        prompt: 'original towering armored briar-knight mini-boss in weathered dark iron plate draped with thorny vines wielding a massive forged greatsword, fantasy RPG mini-boss',
        telegraphPrompt: 'the briar-knight mini-boss hoisting its huge greatsword behind its shoulder glowing with amber sparks ready for a sweeping cleave'
    }
];

function makeBob(img, dy) {
    const out = createImage(img.width, img.height);
    blit(out, img, 0, dy);
    return out;
}

async function generateAllNpcsAndEnemies() {
    fs.mkdirSync(charDir, { recursive: true });
    fs.mkdirSync(npcDir, { recursive: true });
    fs.mkdirSync(monDir, { recursive: true });

    console.log('[Phase 6] Generating 9 original NPCs...');
    for (let i = 0; i < NPCS.length; i++) {
        const npc = NPCS[i];
        if (!force && fs.existsSync(npc.outPath) && npc.outPath.includes('npcs')) {
            console.log(`  [NPC ${i + 1}/${NPCS.length}] Cached ${npc.id}`);
            continue;
        }
        const t0 = Date.now();
        const wf = buildSpriteWorkflow({
            prompt: `${npc.prompt}, standing idle facing forward, full body`,
            seed: npc.seed,
            genWidth: 512,
            genHeight: 512,
            pixelWidth: Math.min(64, Math.max(36, Math.round(npc.w * 0.75))),
            pixelHeight: Math.min(64, Math.max(48, Math.round(npc.h * 0.75))),
            colors: 24,
            bgTolerance: 0.08,
            suffixType: 'character',
            paletteHex: MASTER_HEX,
            outline: 'outer_auto',
            prefix: npc.id
        });
        const res = await queueAndFetch(wf);
        const aligned = alignToFootAnchor(decodePNG(res[0].buffer), npc.w, npc.h, {
            footMarginBottom: 3,
            maxHeightRatio: 0.86,
            maxWidthRatio: 0.86
        });
        writePNG(npc.outPath, aligned);
        if (npc.mirrorProp) writePNG(npc.mirrorProp, aligned);
        console.log(`  [NPC ${i + 1}/${NPCS.length}] Generated ${npc.id} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    console.log('[Phase 6] Generating 11 original Enemies & Bosses + attack telegraph sheets...');
    for (let i = 0; i < ENEMIES.length; i++) {
        const mon = ENEMIES[i];
        const t0 = Date.now();
        let baseImg;
        if (!force && fs.existsSync(mon.outPath) && fs.existsSync(mon.sheetPath)) {
            console.log(`  [Enemy ${i + 1}/${ENEMIES.length}] Cached ${mon.id}`);
            continue;
        }
        const wf = buildSpriteWorkflow({
            prompt: `${mon.prompt}, full body facing forward, clear readable silhouette`,
            seed: mon.seed,
            genWidth: mon.w >= 96 ? 640 : 512,
            genHeight: mon.h >= 96 ? 640 : 512,
            pixelWidth: Math.min(64, Math.max(48, Math.round(mon.w * 0.75))),
            pixelHeight: Math.min(64, Math.max(48, Math.round(mon.h * 0.75))),
            colors: 26,
            bgTolerance: 0.08,
            suffixType: 'character',
            paletteHex: MASTER_HEX,
            outline: 'outer_auto',
            prefix: `mon_${mon.id}`
        });
        const res = await queueAndFetch(wf);
        baseImg = alignToFootAnchor(decodePNG(res[0].buffer), mon.w, mon.h, {
            footMarginBottom: Math.max(3, Math.round(mon.h * 0.04)),
            maxHeightRatio: 0.86,
            maxWidthRatio: 0.88
        });
        writePNG(mon.outPath, baseImg);

        // Generate readable attack-telegraph / strike frame locked to the enemy's identity!
        const remoteRef = await uploadImage(mon.outPath, `mon_ref_${mon.id}.png`);
        const wfTele = buildPoseEditWorkflow({
            refImageName: remoteRef,
            editPrompt: mon.telegraphPrompt,
            seed: mon.seed + 50,
            loraStrength: 0.65,
            longSide: 512,
            prefix: `mon_tele_${mon.id}`
        });
        const resTele = await queueAndFetch(wfTele);
        const teleImg = alignToFootAnchor(decodePNG(resTele[0].buffer), mon.w, mon.h, {
            footMarginBottom: Math.max(3, Math.round(mon.h * 0.04)),
            maxHeightRatio: 0.88,
            maxWidthRatio: 0.90
        });

        // Pack 4-frame sheet: [0: idle, 1: move/bob, 2: telegraph windup, 3: attack lunge]
        writePNG(mon.sheetPath, packHorizontalStrip([
            baseImg,
            makeBob(baseImg, -2),
            teleImg,
            makeBob(teleImg, 2)
        ]));
        console.log(`  [Enemy ${i + 1}/${ENEMIES.length}] Generated ${mon.id} + telegraph sheet (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    console.log('[Phase 6 NPCs & Enemies] All 9 NPCs + 11 Enemies & Bosses exported!');
}

generateAllNpcsAndEnemies().catch(err => {
    console.error('[Phase 6 NPCs & Enemies] FAILED:', err);
    process.exit(1);
});
