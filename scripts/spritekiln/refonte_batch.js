/**
 * scripts/spritekiln/refonte_batch.js
 * Orchestrateur de refonte graphique intégrale via ComfyUI + ComfyUI-SpriteKiln (Qwen-Image 2.1 Turbo HQ).
 * Génère de véritables planches multi-frames cohérentes découpées par refine_sheet_sk.py (composantes connexes,
 * palette Toya Hearth & Emerald 56, alpha binaire net, ancrage pieds verrouillé 0.5 / 0.95).
 *
 * Usage :
 *   node scripts/spritekiln/refonte_batch.js --family=<ui_skills|equip_icons|vfx|bestiary|toya_actions|npcs|env_cleanup> [--subset=...]
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    checkServer,
    uploadImage,
    queueAndFetch,
    buildHQSpriteWorkflow,
    buildHQSpriteSheetWorkflow
} = require('./comfy_client');
const {
    decodePNG,
    writePNG,
    createImage,
    cropRect,
    hardAlpha,
    flipHorizontal,
    packGridSheet
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const tmpDir = path.join('C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/sk_gen');
const backupDir = path.join('C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/before_backup');
const logPath = path.join('C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/generation_log.json');
const pyExe = process.env.COMFY_PYTHON || 'C:\\Users\\jerem\\AppData\\Local\\Comfy-Desktop\\ComfyUI-Installs\\ComfyUI\\ComfyUI\\.venv\\Scripts\\python.exe';

fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(backupDir, { recursive: true });

function appendLog(entry) {
    let arr = [];
    if (fs.existsSync(logPath)) {
        try { arr = JSON.parse(fs.readFileSync(logPath, 'utf8')); } catch (e) { arr = []; }
    }
    arr.push({ timestamp: new Date().toISOString(), ...entry });
    fs.writeFileSync(logPath, JSON.stringify(arr, null, 2) + '\n', 'utf8');
}

function backupFile(relPath) {
    const abs = path.join(rootDir, relPath);
    const dest = path.join(backupDir, relPath);
    if (fs.existsSync(abs) && !fs.existsSync(dest)) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(abs, dest);
    }
}

function refineSheet(rawPath, outPath, previewPath, { rows, cols, frameW, frameH, paletteRef = null, colors = 48 }) {
    const args = [
        path.join(__dirname, 'refine_sheet_sk.py'),
        '--input', rawPath,
        '--output', outPath,
        '--preview', previewPath,
        '--rows', String(rows),
        '--cols', String(cols),
        '--frame-w', String(frameW),
        '--frame-h', String(frameH),
        '--colors', String(colors)
    ];
    if (paletteRef && fs.existsSync(paletteRef)) {
        args.push('--palette-ref', path.resolve(paletteRef));
    }
    const res = spawnSync(pyExe, args, { stdio: 'inherit' });
    if (res.status !== 0) {
        throw new Error(`refine_sheet_sk.py failed (exit ${res.status}) for ${rawPath}`);
    }
}

async function generateGridSheet({ id, prompt, rows, cols, frameW, frameH, genW = 1024, genH = 1024, seed = 9101, subjectRef = null, styleRef = null, paletteRef = null, colors = 48, profile = 'hq_turbo_2k', is4DirChar = false }) {
    const t0 = Date.now();
    let subjRemote = null;
    let styleRemote = null;
    if (subjectRef && fs.existsSync(subjectRef)) {
        subjRemote = await uploadImage(subjectRef, `refonte_subj_${path.basename(subjectRef)}`);
    }
    if (styleRef && fs.existsSync(styleRef)) {
        styleRemote = await uploadImage(styleRef, `refonte_style_${path.basename(styleRef)}`);
    }
    const wf = is4DirChar
        ? buildHQSpriteSheetWorkflow({
            prompt,
            rows,
            cols,
            profileName: profile,
            seed,
            genWidth: genW,
            genHeight: genH,
            subjectRefName: subjRemote,
            styleRefName: styleRemote,
            nativeAlpha: true,
            prefix: `refonte_${id}`
        })
        : buildHQSpriteWorkflow({
            prompt: `${prompt}. Arrange strictly in ${rows} horizontal row(s) by ${cols} evenly spaced column(s) with generous transparent empty margin between every element, zero grid lines, zero boxes, zero characters unless explicitly requested.`,
            profileName: profile,
            seed,
            genWidth: genW,
            genHeight: genH,
            subjectRefName: subjRemote,
            styleRefName: styleRemote,
            nativeAlpha: true,
            viewType: 'sprite34',
            rawOnly: true,
            prefix: `refonte_${id}`
        });
    const fetched = await queueAndFetch(wf, 'save', 420000);
    const rawPath = path.join(tmpDir, `${id}_raw.png`);
    const refPath = path.join(tmpDir, `${id}_refined.png`);
    const prevPath = path.join(tmpDir, `${id}_preview2x.png`);
    fs.writeFileSync(rawPath, fetched[0].buffer);
    refineSheet(rawPath, refPath, prevPath, { rows, cols, frameW, frameH, paletteRef, colors });
    const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(1));
    console.log(`[Refonte] ${id} (${rows}x${cols} @ ${frameW}x${frameH}) completed in ${elapsedSec}s -> ${refPath}`);
    appendLog({ id, rows, cols, frameW, frameH, genW, genH, seed, profile, subjectRef, styleRef, elapsedSec, rawPath, refPath, prevPath });
    return { rawPath, refPath, prevPath, elapsedSec };
}

function centerCropToSquare(cellImg, targetW, targetH, margin = 2) {
    // Re-center opaque sprite nicely in icon box (for icons/VFX instead of bottom foot-anchor)
    let minX = cellImg.width, minY = cellImg.height, maxX = -1, maxY = -1;
    for (let y = 0; y < cellImg.height; y++) {
        for (let x = 0; x < cellImg.width; x++) {
            if (cellImg.data[(y * cellImg.width + x) * 4 + 3] >= 128) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (maxX < minX) return createImage(targetW, targetH);
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const out = createImage(targetW, targetH);
    const availW = targetW - margin * 2;
    const availH = targetH - margin * 2;
    const scale = Math.min(availW / cw, availH / ch, 1.0);
    const dstW = Math.max(1, Math.round(cw * scale));
    const dstH = Math.max(1, Math.round(ch * scale));
    const ox = Math.floor((targetW - dstW) / 2);
    const oy = Math.floor((targetH - dstH) / 2);
    for (let dy = 0; dy < dstH; dy++) {
        const sy = minY + Math.min(ch - 1, Math.floor(dy / scale));
        for (let dx = 0; dx < dstW; dx++) {
            const sx = minX + Math.min(cw - 1, Math.floor(dx / scale));
            const si = (sy * cellImg.width + sx) * 4;
            const di = ((oy + dy) * targetW + (ox + dx)) * 4;
            out.data[di] = cellImg.data[si];
            out.data[di + 1] = cellImg.data[si + 1];
            out.data[di + 2] = cellImg.data[si + 2];
            out.data[di + 3] = cellImg.data[si + 3] >= 128 ? 255 : 0;
        }
    }
    return out;
}

async function runUiSkills() {
    const targets = [
        'assets/ui/skill_slash.png',
        'assets/ui/skill_bow.png',
        'assets/ui/skill_dodge.png',
        'assets/ui/skill_shield.png',
        'assets/ui/skill_gather.png',
        'assets/ui/skill_heal.png'
    ];
    const prompt = [
        'A 2-row by 3-column set of 6 medieval fantasy RPG skill icon medallions (icons only, NO human, NO person, NO character) in crisp 16-bit/32-bit pixel art, each inside a square dark aged bronze border with golden corner rivets:',
        'Row 1 Col 1: glowing silver steel sword blade slashing in a bright cyan crescent arc;',
        'Row 1 Col 2: wooden recurve bow shooting a glowing golden-cyan arrow;',
        'Row 1 Col 3: leather winged boot emblem surrounded by swirling wind dash lines;',
        'Row 2 Col 1: sturdy oak and bronze kite shield emblem glowing gold;',
        'Row 2 Col 2: crossed steel woodcutter axe and iron miner pickaxe emblem;',
        'Row 2 Col 3: glowing emerald healing leaf and sparkling red potion heart emblem.',
        'Crisp 1px dark outline, rich warm fantasy palette, zero people, zero text, zero blur.'
    ].join(' ');

    const { refPath } = await generateGridSheet({
        id: 'ui_skills_2x3_v2',
        prompt,
        rows: 2,
        cols: 3,
        frameW: 32,
        frameH: 32,
        genW: 768,
        genH: 512,
        seed: 9211,
        colors: 44
    });

    const sheet = decodePNG(refPath);
    for (let i = 0; i < targets.length; i++) {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const cell = cropRect(sheet, c * 32, r * 32, 32, 32);
        const centered = centerCropToSquare(cell, 32, 32, 1);
        backupFile(targets[i]);
        writePNG(path.join(rootDir, targets[i]), centered);
        console.log(`  -> Exported ${targets[i]} (32x32)`);
    }
}

async function runEquipIcons(subset) {
    if (subset === 'fix3') {
        const targets = [
            { file: 'assets/items/equipment/pickaxe_miner.png' },
            { file: 'assets/items/equipment/staff_arcane.png', mirror: 'assets/items/reinforced_staff.png' },
            { file: 'assets/items/equipment/amulet_sun.png' }
        ];
        const prompt = [
            'A single horizontal row of 3 isolated medieval fantasy RPG inventory equipment item icons (objects only, NO human, NO person, NO character) in crisp 16-bit/32-bit pixel art, sunlit from top-left, crisp 1px dark warm outline:',
            'Left (Col 1): forged steel miner pickaxe with sturdy oak wooden handle diagonal;',
            'Center (Col 2): carved oak wizard magic staff topped with a glowing bright cyan crystal orb;',
            'Right (Col 3): ornate golden sun medallion amulet pendant necklace with glowing amber center gem.',
            'Pure transparent background, zero borders, zero text, zero ground.'
        ].join(' ');
        const { refPath } = await generateGridSheet({
            id: 'equip_icons_fix3_1x3',
            prompt,
            rows: 1,
            cols: 3,
            frameW: 32,
            frameH: 32,
            genW: 768,
            genH: 256,
            seed: 9311,
            colors: 44
        });
        const sheet = decodePNG(refPath);
        for (let i = 0; i < targets.length; i++) {
            const cell = cropRect(sheet, i * 32, 0, 32, 32);
            const centered = centerCropToSquare(cell, 32, 32, 1);
            backupFile(targets[i].file);
            writePNG(path.join(rootDir, targets[i].file), centered);
            console.log(`  -> Exported ${targets[i].file} (32x32)`);
            if (targets[i].mirror) {
                backupFile(targets[i].mirror);
                writePNG(path.join(rootDir, targets[i].mirror), centered);
            }
        }
        return;
    }
    const targets = [
        { file: 'assets/items/equipment/axe_woodcutter.png', mirror: 'assets/items/hatchet.png' },
        { file: 'assets/items/equipment/pickaxe_miner.png' },
        { file: 'assets/items/equipment/staff_arcane.png', mirror: 'assets/items/reinforced_staff.png' },
        { file: 'assets/items/equipment/shield_oak.png' },
        { file: 'assets/items/equipment/helmet_iron.png' },
        { file: 'assets/items/equipment/armor_leather.png' },
        { file: 'assets/items/equipment/cape_crimson.png' },
        { file: 'assets/items/equipment/bag_adventurer.png' },
        { file: 'assets/items/equipment/amulet_sun.png' }
    ];
    const prompt = [
        'A 3-row by 3-column set of 9 isolated medieval fantasy RPG inventory equipment icons in crisp modern 16-bit/32-bit pixel art matching warm golden-hour lighting from top-left and crisp dark warm 1px outlines:',
        'Row 1 Col 1: sturdy iron woodcutter axe with oak handle diagonal;',
        'Row 1 Col 2: forged steel miner pickaxe with wooden shaft diagonal;',
        'Row 1 Col 3: carved oak wizard magic staff topped with glowing cyan runic crystal orb;',
        'Row 2 Col 1: round oak wooden shield with bronze rim and central boss;',
        'Row 2 Col 2: polished steel medieval adventurer helmet with bronze trim;',
        'Row 2 Col 3: reinforced brown leather chestplate cuirass with shoulder pauldrons;',
        'Row 3 Col 1: flowing crimson red traveler cloak cape with golden clasp;',
        'Row 3 Col 2: brown leather adventurer backpack satchel with rolled bedroll and brass buckles;',
        'Row 3 Col 3: ornate golden sun pendant amulet necklace with glowing amber gem.',
        'Isolated floating icons on pure transparent background, zero frames, zero text, zero drop shadow, generous empty margin between every icon.'
    ].join(' ');

    const { refPath } = await generateGridSheet({
        id: 'equip_icons_3x3',
        prompt,
        rows: 3,
        cols: 3,
        frameW: 32,
        frameH: 32,
        genW: 768,
        genH: 768,
        seed: 9301,
        colors: 44
    });

    const sheet = decodePNG(refPath);
    for (let i = 0; i < targets.length; i++) {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const cell = cropRect(sheet, c * 32, r * 32, 32, 32);
        const centered = centerCropToSquare(cell, 32, 32, 2);
        backupFile(targets[i].file);
        writePNG(path.join(rootDir, targets[i].file), centered);
        console.log(`  -> Exported ${targets[i].file} (32x32)`);
        if (targets[i].mirror) {
            backupFile(targets[i].mirror);
            writePNG(path.join(rootDir, targets[i].mirror), centered);
            console.log(`  -> Mirrored ${targets[i].mirror} (32x32)`);
        }
    }
}

async function runVfx() {
    // Check exact manifest dimensions for each VFX sheet first
    const { ASSET_MANIFEST } = require(path.join(rootDir, 'src/data/assets.js'));
    const batches = [
        {
            id: 'vfx_batch_a_4x4',
            seed: 9401,
            items: [
                { key: 'vfx_slash', desc: 'Row 1: 4 sequential animation frames of a sweeping bright silver-cyan crescent sword slash arc expanding and fading' },
                { key: 'vfx_impact', desc: 'Row 2: 4 sequential animation frames of a golden-white kinetic starburst impact spark explosion radiating outward' },
                { key: 'vfx_magic', desc: 'Row 3: 4 sequential animation frames of swirling turquoise and violet arcane runic magic energy burst rings' },
                { key: 'vfx_heal', desc: 'Row 4: 4 sequential animation frames of rising emerald green healing sparkles and soft golden light cross motes' }
            ]
        },
        {
            id: 'vfx_batch_b_4x4',
            seed: 9402,
            items: [
                { key: 'vfx_dust', desc: 'Row 1: 4 sequential animation frames of a warm beige-ochre pixel-art footstep dust puff cloud expanding and dissipating' },
                { key: 'vfx_harvest', desc: 'Row 2: 4 sequential animation frames of flying wood splinters, golden leaves and mineral sparks bursting from gathering' },
                { key: 'vfx_fire', desc: 'Row 3: 4 sequential animation frames of vibrant orange, crimson and golden pixel-art fantasy campfire flame burst flickering' },
                { key: 'vfx_levelup', desc: 'Row 4: 4 sequential animation frames of a radiant golden vertical pillar of heroic level-up light rays and shimmering stars' }
            ]
        }
    ];

    for (const b of batches) {
        const prompt = [
            'A 4-row by 4-column sprite sheet of PURE ABSTRACT VISUAL EFFECTS ONLY (NO person, NO human, NO warrior, NO character, ONLY floating magical/combat energy effects) in crisp 16-bit/32-bit fantasy pixel art on pure transparent background:',
            ...b.items.map(it => it.desc + ';'),
            'Pure floating pixel-art energy effects only, NO characters anywhere, sharp pixel clusters, generous empty transparent space between every frame.'
        ].join(' ');

        const { refPath } = await generateGridSheet({
            id: b.id + '_v2',
            prompt,
            rows: 4,
            cols: 4,
            frameW: 48,
            frameH: 48,
            genW: 768,
            genH: 768,
            seed: b.seed + 10,
            colors: 40
        });

        const gridImg = decodePNG(refPath);
        for (let r = 0; r < b.items.length; r++) {
            const entry = ASSET_MANIFEST[b.items[r].key];
            const fw = entry.frameWidth;
            const fh = entry.frameHeight;
            const frames = [];
            for (let c = 0; c < 4; c++) {
                const cell = cropRect(gridImg, c * 48, r * 48, 48, 48);
                frames.push(centerCropToSquare(cell, fw, fh, 1));
            }
            const strip = packGridSheet([frames]);
            backupFile(entry.path);
            writePNG(path.join(rootDir, entry.path), strip);
            console.log(`  -> Exported ${entry.path} (${strip.width}x${strip.height})`);
        }
    }
}

async function runBestiary(subset) {
    // 14 monsters, EACH generated in its own dedicated 2x3 (768x512) 6-frame sheet:
    // Zero cross-species bleed, 256x256 raw pixels per frame, ~45-60s each on RX 6700 XT!
    // Frames: [0: idle A, 1: idle B breathing, 2: attack telegraph wind-up, 3: dynamic lunge strike, 4: walk/prowl step, 5: hurt recoil]
    const monsters = [
        { id: 'slime_charger', w: 48, h: 48, seed: 9511, desc: 'bouncy translucent emerald-green woodland dew slime monster with bright amber eyes and tiny sprouting oak leaf on top' },
        { id: 'spider', w: 48, h: 48, seed: 9512, desc: 'giant cavern weaver spider monster with dark obsidian-purple carapace, warm amber abdomen markings and glowing crimson eyes' },
        { id: 'goblin_shooter', w: 96, h: 96, seed: 9513, desc: 'mischievous green-skinned woodland goblin archer wearing hooded brown tunic and holding a curved oak bow and arrow' },
        { id: 'wolf', w: 96, h: 96, seed: 9514, desc: 'fierce slate-grey timber dire wolf predator with shaggy fur ruff, bright amber eyes and sharp white fangs' },
        { id: 'boar', w: 96, h: 96, seed: 9515, desc: 'muscular bristling wild forest boar with dark russet fur, mossy shoulder ridge and curved ivory tusks' },
        { id: 'forest_creature', w: 96, h: 96, seed: 9516, desc: 'mystical woodland mossy bark beast treant-hound with leafy emerald mane, glowing amber eyes and gnarled claws' },
        { id: 'skeleton', w: 96, h: 96, seed: 9517, desc: 'ancient dungeon skeleton warrior with ivory bones, weathered rusted bronze round shield and notched curved sword' },
        { id: 'bandit', w: 96, h: 96, seed: 9518, desc: 'rugged medieval forest highwayman rogue bandit wearing crimson scarf mask, dark leather cloak and twin iron daggers' },
        { id: 'fire_elemental', w: 96, h: 96, seed: 9519, desc: 'floating fiery ember elemental spirit composed of swirling golden-orange flames, glowing eyes and floating charred stone rings' },
        { id: 'whelp_dragon', w: 96, h: 96, seed: 9520, desc: 'winged crimson-amber young whelp dragon with golden belly scales, horned head and curled spiky tail' },
        { id: 'ancient_spirit', w: 96, h: 96, seed: 9521, desc: 'ethereal floating forest wisp spirit wearing a carved wooden owl mask with glowing cyan-turquoise spectral robes' },
        { id: 'golem', w: 128, h: 128, seed: 9522, desc: 'massive heavy carved mossy granite and copper ore mine golem construct with glowing amber furnace core and huge boulder fists' },
        { id: 'mini_boss_warden', w: 128, h: 128, seed: 9523, desc: 'towering armored briar-knight mini-boss in weathered dark iron plate draped with emerald thorny vines wielding a forged greatsword' },
        { id: 'boss_guardian', w: 192, h: 192, seed: 9524, desc: 'colossal ancient forest sanctuary guardian knight boss in mossy obsidian plate armor, majestic golden stag antlers crown, glowing turquoise runic chest core and giant runic greatsword' }
    ];

    const list = subset
        ? monsters.filter(m => subset.split(',').includes(m.id))
        : monsters;

    for (const mon of list) {
        const prompt = [
            `A 2-row by 3-column (6-frame) 16/32-bit pixel-art fantasy RPG animation spritesheet of ONE SINGLE monster: ${mon.desc}.`,
            'Orthogonal three-quarter top-down view facing front-right, warm sunlight from top-left, crisp 1px dark warm outline (#1a1418), pure transparent background with zero ground shadow.',
            'All 6 frames show the EXACT SAME monster identity and colors in 6 smooth distinct animation poses:',
            'Row 1 Col 1: standing idle neutral; Row 1 Col 2: idle breathing subtle bounce; Row 1 Col 3: attack wind-up telegraph coiled tense;',
            'Row 2 Col 1: dynamic forward lunge attack strike; Row 2 Col 2: prowling forward walk step; Row 2 Col 3: hit recoil stagger backward.',
            'Zero blur, zero tearing, zero grid lines, generous transparent spacing between every frame.'
        ].join(' ');

        const { refPath } = await generateGridSheet({
            id: `mon_${mon.id}_2x3`,
            prompt,
            rows: 2,
            cols: 3,
            frameW: mon.w,
            frameH: mon.h,
            genW: 768,
            genH: 512,
            seed: mon.seed,
            colors: 48
        });

        const gridImg = decodePNG(refPath);
        const frames = [];
        for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 3; c++) {
                frames.push(hardAlpha(cropRect(gridImg, c * mon.w, r * mon.h, mon.w, mon.h)));
            }
        }
        const strip = packGridSheet([frames]);
        const baseRel = `assets/monsters/${mon.id}.png`;
        const sheetRel = `assets/monsters/${mon.id}_sheet.png`;
        backupFile(baseRel);
        backupFile(sheetRel);
        writePNG(path.join(rootDir, baseRel), frames[0]);
        writePNG(path.join(rootDir, sheetRel), strip);
        console.log(`  -> Exported ${baseRel} (${mon.w}x${mon.h}) & ${sheetRel} (${strip.width}x${strip.height})`);
    }
}

async function runNpcs(subset) {
    // 15 remaining NPCs (elder, guide, blacksmith, merchant already imported from origin/sprites)
    // EACH generated in its own dedicated 2x2 (512x640) 4-frame expressive animated idle sheet:
    // Zero cross-NPC bleed, ~35-50s each, crisp 64x96 frames matching origin/sprites!
    const npcs = [
        { id: 'npc_villager', seed: 9611, desc: 'friendly young village herbalist woman Elen with braided auburn hair, sage-green dress, cream apron and woven herb basket' },
        { id: 'npc_artisan', seed: 9612, desc: 'cheerful medieval carpenter artisan Milo with short sandy hair, olive canvas work apron, leather tool belt and wooden mallet' },
        { id: 'npc_guard', seed: 9613, desc: 'steadfast medieval village knight guard Roland with silver hair, polished steel armor pauldrons, royal blue tabard cape and sword at hip' },
        { id: 'npc_explorer', seed: 9614, desc: 'daring ranger archer explorer woman with chestnut ponytail, forest-green hooded mantle, leather quiver and recurve bow' },
        { id: 'npc_alchemist', seed: 9615, desc: 'wise medieval mage alchemist wearing deep teal hooded robe with golden trim, brass spectacles and holding a glowing cyan potion flask' },
        { id: 'npc_healer', seed: 9616, desc: 'gentle village healer Clara with golden blonde hair, cream-and-emerald clerical cloak and carrying a carved oak healing staff' },
        { id: 'npc_farmer', seed: 9617, desc: 'warm-hearted medieval village farmer wearing wide woven straw hat, cream linen shirt, brown vest and holding a wooden pitchfork' },
        { id: 'npc_lumberjack', seed: 9618, desc: 'sturdy bearded village lumberjack in russet wool tunic, leather suspenders and resting a woodcutting axe over his shoulder' },
        { id: 'npc_miner', seed: 9619, desc: 'stout medieval village miner with bronze lantern helmet, soot-dusted leather vest, thick gloves and holding an iron pickaxe' },
        { id: 'npc_fisher', seed: 9620, desc: 'relaxed lakeside village fisher Marius in weathered blue wool cap, patched linen tunic, wader boots and bamboo fishing rod' },
        { id: 'npc_child', seed: 9621, desc: 'energetic young village child adventurer wearing oversized brown cap, bright ochre vest, shorts and carrying a wooden toy sword (shorter child stature)' },
        { id: 'npc_cook', seed: 9622, desc: 'jolly rotund village tavern cook Gustave wearing tall white chef hat, cream apron over red shirt and holding a wooden soup ladle' },
        { id: 'npc_warrior', seed: 9623, desc: 'seasoned mercenary warrior woman in bronze-trimmed leather cuirass, crimson shoulder scarf and holding a broadsword' },
        { id: 'npc_rogue', seed: 9624, desc: 'nimble cloaked scout rogue wearing dark forest hood, amber neckerchief, belt pouches and iron dagger at waist' },
        { id: 'npc_druid', seed: 9625, desc: 'serene woodland druid sage with leaf-crowned silver-brown hair, mossy emerald robes and gnarled living oak staff' }
    ];

    const list = subset
        ? npcs.filter(n => subset.split(',').includes(n.id))
        : npcs;

    for (const npc of list) {
        const prompt = [
            `A 2-row by 2-column (4-frame) modern 16-bit/32-bit pixel-art medieval fantasy RPG NPC idle animation spritesheet of ONE SINGLE character: ${npc.desc}.`,
            'Strictly front-facing orthogonal three-quarter top-down view, warm golden sunlight from top-left, crisp 1px dark warm outline (#1a1418), chibi-heroic proportions matching Toya Adventure\'s, pure transparent background with zero ground shadow.',
            'All 4 frames show the EXACT SAME NPC standing in place: Row 1 Col 1 neutral friendly stance, Row 1 Col 2 gentle breath looking slightly up smiling, Row 2 Col 1 warm closed-eye blink and subtle hand gesture, Row 2 Col 2 relaxed return to neutral.',
            'Locked consistent height and foot baseline across all 4 frames, zero blur, zero dividing lines, generous transparent margin between frames.'
        ].join(' ');

        const { refPath } = await generateGridSheet({
            id: `${npc.id}_2x2`,
            prompt,
            rows: 2,
            cols: 2,
            frameW: 64,
            frameH: 96,
            genW: 512,
            genH: 640,
            seed: npc.seed,
            colors: 48
        });

        const gridImg = decodePNG(refPath);
        const frames = [
            hardAlpha(cropRect(gridImg, 0, 0, 64, 96)),
            hardAlpha(cropRect(gridImg, 64, 0, 64, 96)),
            hardAlpha(cropRect(gridImg, 0, 96, 64, 96)),
            hardAlpha(cropRect(gridImg, 64, 96, 64, 96))
        ];
        const strip = packGridSheet([frames]);
        const baseRel = `assets/characters/npcs/${npc.id}.png`;
        const sheetRel = `assets/characters/npcs/${npc.id}_sheet.png`;
        backupFile(baseRel);
        backupFile(sheetRel);
        writePNG(path.join(rootDir, baseRel), frames[0]);
        writePNG(path.join(rootDir, sheetRel), strip);
        console.log(`  -> Exported ${baseRel} (64x96) & ${sheetRel} (256x96)`);
    }
}

async function runToyaActions(subset) {
    // 1. Sync toya_spritesheet.png (192x384 = 3x4) cleanly from harmonized toya_walk_8dir.png
    const walkImg = decodePNG(path.join(rootDir, 'assets/characters/toya_walk_8dir.png'));
    const cardRows = [0, 2, 6, 4]; // S, W, E, N
    const walkCols = [0, 1, 4];
    const fallbackRows = cardRows.map(r => walkCols.map(c => cropRect(walkImg, c * 64, r * 96, 64, 96)));
    backupFile('assets/characters/toya_spritesheet.png');
    writePNG(path.join(rootDir, 'assets/characters/toya_spritesheet.png'), packGridSheet(fallbackRows));
    console.log('  -> Synced assets/characters/toya_spritesheet.png (192x384) from harmonized toya_walk_8dir.png');

    // 2. Generate remaining 10 Toya action sheets anchored to Toya's exact identity!
    // Text-locked to exact Toya visual design (+ optional subjectRef) in fast 768x512 / 768x768 grids!
    const toyaIdentity = 'the young fantasy hero Toya: tousled warm chestnut-brown hair, expressive dark eyes, forest-green cloth tunic with cream trim, brown leather traveler belt and bracers, dark brown boots, compact heroic chibi-RPG proportions, crisp 1px dark warm outline (#1a1418)';
    const singleActions = [
        { id: 'toya_fish', file: 'assets/characters/toya_actions/toya_fish.png', gridR: 2, gridC: 3, outCols: 6, genW: 768, genH: 512, seed: 9701, desc: '6 sequential animation frames of Toya facing front-right fishing with a wooden fishing rod: casting line, waiting alert, rod bending on bite, tugging back, reeling in, lifting a sparkling fish' },
        { id: 'toya_craft', file: 'assets/characters/toya_actions/toya_craft.png', gridR: 2, gridC: 3, outCols: 6, genW: 768, genH: 512, seed: 9702, desc: '6 sequential animation frames of Toya facing front crafting with a small iron hammer: inspecting material, raising hammer, striking downward with golden spark, second strike, wiping brow, admiring finished craft' },
        { id: 'toya_victory', file: 'assets/characters/toya_actions/toya_victory.png', gridR: 2, gridC: 3, outCols: 6, genW: 768, genH: 512, seed: 9703, desc: '6 sequential animation frames of Toya facing front celebrating victory: sheathing ready, hopping joyfully, raising silver sword triumphantly overhead, shining golden sparkle glint, confident heroic grin, proud victory pose' },
        { id: 'toya_potion', file: 'assets/characters/toya_actions/toya_potion.png', gridR: 2, gridC: 2, outCols: 4, genW: 512, genH: 640, seed: 9704, desc: '4 sequential animation frames of Toya facing front using a ruby red glass healing potion flask: pulling out red potion bottle, uncorking and tilting to drink, glowing emerald recovery sparkles around him, refreshed ready stance' },
        { id: 'toya_death', file: 'assets/characters/toya_actions/toya_death.png', gridR: 2, gridC: 4, outCols: 8, genW: 768, genH: 512, seed: 9705, desc: '8 sequential animation frames of Toya facing front defeated: hit stagger back, clutching chest, stumbling, dropping to one knee, sinking forward, falling gently on side, resting knocked out on ground, motionless defeated' }
    ];

    const dirActions = [
        { id: 'toya_harvest_wood', file: 'assets/characters/toya_actions/toya_harvest_wood.png', rows: 4, cols: 6, genW: 768, genH: 768, seed: 9711, desc: 'Toya swinging a sturdy woodcutter iron axe in a 6-frame wood-chopping animation (ready axe, wind-up back, raise overhead, heavy chop strike, wood splinter spark, recover)' },
        { id: 'toya_harvest_mine', file: 'assets/characters/toya_actions/toya_harvest_mine.png', rows: 4, cols: 6, genW: 768, genH: 768, seed: 9712, desc: 'Toya swinging a forged iron mining pickaxe in a 6-frame rock-mining strike (ready pickaxe, lift overhead, brace, heavy downward strike, mineral spark, recover)' },
        { id: 'toya_harvest_herb', file: 'assets/characters/toya_actions/toya_harvest_herb.png', rows: 4, cols: 6, genW: 768, genH: 768, seed: 9713, desc: 'Toya crouching and harvesting medicinal green herbs with both hands in a 6-frame animation (bend down, kneel, reach forward, pluck bright herbs, lift gathered bundle, stand up)' },
        { id: 'toya_interact', file: 'assets/characters/toya_actions/toya_interact.png', rows: 4, cols: 4, genW: 640, genH: 768, seed: 9714, desc: 'Toya performing a 4-frame interaction gesture (step forward, extend hand opening chest or gesturing, friendly nod, return to ready)' },
        { id: 'toya_tool', file: 'assets/characters/toya_actions/toya_tool.png', rows: 4, cols: 4, genW: 640, genH: 768, seed: 9715, desc: 'Toya activating an adventurer lantern/utility tool in a 4-frame action (draw lantern tool, hold forward emitting warm golden glow, follow-through, stow)' }
    ];

    const wantAll = !subset;
    const wantList = subset ? subset.split(',') : [];

    for (const act of singleActions) {
        if (!wantAll && subset !== 'singles' && !wantList.includes(act.id)) continue;
        const prompt = [
            `A ${act.gridR}-row by ${act.gridC}-column modern 16-bit/32-bit pixel-art RPG animation spritesheet of ${toyaIdentity}.`,
            act.desc + '.',
            'Pure transparent background with zero ground shadow, locked consistent foot baseline, zero blur, zero grid lines, generous transparent spacing between frames.'
        ].join(' ');
        const { refPath } = await generateGridSheet({
            id: act.id,
            prompt,
            rows: act.gridR,
            cols: act.gridC,
            frameW: 64,
            frameH: 96,
            genW: act.genW,
            genH: act.genH,
            seed: act.seed,
            colors: 48
        });
        const grid = decodePNG(refPath);
        const frames = [];
        for (let r = 0; r < act.gridR; r++) {
            for (let c = 0; c < act.gridC; c++) {
                if (frames.length < act.outCols) {
                    frames.push(hardAlpha(cropRect(grid, c * 64, r * 96, 64, 96)));
                }
            }
        }
        const strip = packGridSheet([frames]);
        backupFile(act.file);
        writePNG(path.join(rootDir, act.file), strip);
        console.log(`  -> Exported ${act.file} (${strip.width}x${strip.height})`);
    }

    for (const act of dirActions) {
        if (!wantAll && subset !== 'dirs' && !wantList.includes(act.id)) continue;
        // Generate 3 clean cardinal views (down, right, up) in fast <=330K px grids (zero waist-slicing, zero VRAM swap),
        // and mirror right -> left for exact horizontal symmetry!
        const gridR = 2;
        const gridC = act.cols === 6 ? 3 : 2;
        const genW = act.cols === 6 ? 640 : 512;
        const genH = act.cols === 6 ? 512 : 640;
        const dirSpecs = [
            { dir: 'down', viewDesc: 'facing directly DOWN (front three-quarter view toward camera)' },
            { dir: 'right', viewDesc: 'facing RIGHT (clean right-facing side profile view)' },
            { dir: 'up', viewDesc: 'facing UP (back three-quarter view away from camera)' }
        ];
        const byDir = {};
        let sOff = 0;
        for (const ds of dirSpecs) {
            const prompt = [
                `A ${gridR}-row by ${gridC}-column (${act.cols}-frame) modern 16-bit/32-bit pixel-art RPG animation spritesheet of ${toyaIdentity}, strictly ${ds.viewDesc}.`,
                act.desc + '.',
                'Every frame shows full body from head to boots with locked consistent foot baseline, pure transparent background, zero blur, zero grid lines, generous margin between frames.'
            ].join(' ');
            const { refPath } = await generateGridSheet({
                id: `${act.id}_${ds.dir}`,
                prompt,
                rows: gridR,
                cols: gridC,
                frameW: 64,
                frameH: 96,
                genW,
                genH,
                seed: act.seed + (sOff++) * 10,
                colors: 48
            });
            const grid = decodePNG(refPath);
            const rowFrames = [];
            for (let r = 0; r < gridR; r++) {
                for (let c = 0; c < gridC; c++) {
                    if (rowFrames.length < act.cols) {
                        rowFrames.push(hardAlpha(cropRect(grid, c * 64, r * 96, 64, 96)));
                    }
                }
            }
            byDir[ds.dir] = rowFrames;
        }
        byDir.left = byDir.right.map(f => flipHorizontal(f));
        const fullSheet = packGridSheet([byDir.down, byDir.left, byDir.right, byDir.up]);
        backupFile(act.file);
        writePNG(path.join(rootDir, act.file), fullSheet);
        console.log(`  -> Exported ${act.file} (${fullSheet.width}x${fullSheet.height})`);
    }
}

function runEnvCleanup() {
    // Clean semi-transparent AA pixels on assets/props/waterfall_sheet.png -> crisp pixel-art binary alpha
    const rel = 'assets/props/waterfall_sheet.png';
    backupFile(rel);
    const img = decodePNG(path.join(rootDir, rel));
    const cleaned = hardAlpha(img, 128);
    writePNG(path.join(rootDir, rel), cleaned);
    console.log(`  -> Cleaned binary alpha on ${rel} (${cleaned.width}x${cleaned.height})`);
    appendLog({ id: 'env_waterfall_alpha_cleanup', file: rel, width: cleaned.width, height: cleaned.height, elapsedSec: 0.1 });
}

async function main() {
    const familyArg = process.argv.find(a => a.startsWith('--family='));
    const subsetArg = process.argv.find(a => a.startsWith('--subset='));
    const family = familyArg ? familyArg.split('=')[1] : '';
    const subset = subsetArg ? subsetArg.split('=')[1] : null;

    if (!family) {
        console.error('Usage: node scripts/spritekiln/refonte_batch.js --family=<ui_skills|equip_icons|vfx|bestiary|toya_actions|npcs|env_cleanup>');
        process.exit(1);
    }

    if (family === 'env_cleanup') {
        runEnvCleanup();
        return;
    }

    await checkServer();
    if (family === 'ui_skills') await runUiSkills();
    else if (family === 'equip_icons') await runEquipIcons(subset);
    else if (family === 'vfx') await runVfx();
    else if (family === 'bestiary') await runBestiary(subset);
    else if (family === 'toya_actions') await runToyaActions(subset);
    else if (family === 'npcs') await runNpcs(subset);
    else throw new Error(`Unknown family: ${family}`);
}

main().catch(err => {
    console.error('[Refonte Batch] FAILED:', err);
    process.exit(1);
});
