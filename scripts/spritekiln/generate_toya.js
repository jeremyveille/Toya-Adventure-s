/**
 * scripts/spritekiln/generate_toya.js
 * Phase 4: Recreates the playable hero Toya from scratch using official ComfyUI-SpriteKiln workflows:
 *   1. Original Master Reference (front-facing South)
 *   2. 8-Direction Turnaround via SpriteKiln_06_rotate_8_directions (S, SW, W, NW, N, NE, E, SE)
 *   3. 8-Direction Idle, Walk & Run spritesheets with locked foot anchor (origin 0.5, 0.95)
 *   4. All 13 Gameplay Action spritesheets (sword, ranged, dodge, block, hurt, death, wood, mine, herb, interact, craft, potion, tool)
 */

const fs = require('fs');
const path = require('path');
const {
    ART,
    MASTER_HEX,
    uploadImage,
    queueAndFetch,
    buildSpriteWorkflow,
    buildRotate8DirWorkflow,
    buildPoseEditWorkflow
} = require('./comfy_client');
const {
    decodePNG,
    writePNG,
    alignToFootAnchor,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet,
    createImage,
    blit
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const charDir = path.join(rootDir, 'assets/characters');
const refDir = path.join(charDir, 'toya_refs');
const actDir = path.join(charDir, 'toya_actions');
const force = process.argv.includes('--force');
const masterOnly = process.argv.includes('--master-only');

const DIRS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
const UNIQUE_5 = ['S', 'SE', 'E', 'NE', 'N'];
const MIRROR_MAP = { SW: 'SE', W: 'E', NW: 'NE' };
const FRAME_W = 64;
const FRAME_H = 64;

function normalizeHeroFrame(img, opts = {}) {
    return alignToFootAnchor(img, FRAME_W, FRAME_H, {
        footMarginBottom: opts.footMarginBottom !== undefined ? opts.footMarginBottom : 3,
        maxHeightRatio: opts.maxHeightRatio !== undefined ? opts.maxHeightRatio : 0.84,
        maxWidthRatio: opts.maxWidthRatio !== undefined ? opts.maxWidthRatio : 0.84
    });
}

function makeSubtleBobFrame(baseFrame, dy = 1) {
    const out = createImage(FRAME_W, FRAME_H);
    blit(out, baseFrame, 0, dy);
    return out;
}

async function generatePoseCached(cachePath, refRemoteName, editPrompt, seed, alignOpts = {}) {
    if (!force && fs.existsSync(cachePath)) {
        return decodePNG(cachePath);
    }
    const t0 = Date.now();
    const wf = buildPoseEditWorkflow({
        refImageName: refRemoteName,
        editPrompt,
        seed,
        loraStrength: 0.65,
        longSide: 512,
        prefix: path.basename(cachePath, '.png')
    });
    const res = await queueAndFetch(wf);
    const frame = normalizeHeroFrame(decodePNG(res[0].buffer), alignOpts);
    writePNG(cachePath, frame);
    console.log(`  [Toya] ${path.basename(cachePath)} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    return frame;
}

async function generateAllToya() {
    fs.mkdirSync(charDir, { recursive: true });
    fs.mkdirSync(refDir, { recursive: true });
    fs.mkdirSync(actDir, { recursive: true });

    // -------------------------------------------------------------------------
    // 1. MASTER REFERENCE (South front-facing)
    // -------------------------------------------------------------------------
    const masterPath = path.join(charDir, 'toya_master_ref.png');
    if (force || !fs.existsSync(masterPath)) {
        console.log('[Toya 1/4] Generating Toya Master Reference...');
        const t0 = Date.now();
        const wf = buildSpriteWorkflow({
            prompt: `${ART.toyaCharacterIdentity.description}, standing idle facing directly forward toward camera, clear friendly face with dark expressive eyes, arms relaxed at sides, full body visible from head to boots, plain solid flat mid-gray #808080 background`,
            seed: 4107,
            genWidth: 512,
            genHeight: 512,
            pixelWidth: 48,
            pixelHeight: 48,
            colors: 28,
            bgTolerance: 0.08,
            suffixType: 'character',
            paletteHex: MASTER_HEX,
            outline: 'outer_auto',
            prefix: 'toya_master'
        });
        const res = await queueAndFetch(wf);
        const masterImg = normalizeHeroFrame(decodePNG(res[0].buffer));
        writePNG(masterPath, masterImg);
        console.log(`  [Toya] Master reference saved (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    } else {
        console.log('[Toya 1/4] Using cached Toya Master Reference');
    }

    if (masterOnly) {
        console.log('[Toya] --master-only finished.');
        return;
    }

    const masterRemote = await uploadImage(masterPath, 'toya_master_ref.png');

    // -------------------------------------------------------------------------
    // 2. 8-DIRECTION ROTATION (Official SpriteKiln_06_rotate_8_directions)
    // -------------------------------------------------------------------------
    const dirFrames = {};
    const allDirsCached = !force && DIRS_8.every(d => fs.existsSync(path.join(refDir, `dir_${d}.png`)));
    if (!allDirsCached) {
        console.log('[Toya 2/4] Running SpriteKiln 8-Direction Turnaround...');
        const t0 = Date.now();
        const wfRot = buildRotate8DirWorkflow({
            refImageName: masterRemote,
            seed: 4201,
            loraStrength: 0.65,
            longSide: 512,
            mirrorWest: true,
            prefix: 'toya_rot8'
        });
        const rotRes = await queueAndFetch(wfRot, 'save', 240000);
        // SK_DirectionAssemble outputs 8 images ordered S, SW, W, NW, N, NE, E, SE
        for (let i = 0; i < DIRS_8.length; i++) {
            const d = DIRS_8[i];
            const srcBuf = rotRes[i] ? rotRes[i].buffer : rotRes[0].buffer;
            const frame = normalizeHeroFrame(decodePNG(srcBuf));
            dirFrames[d] = frame;
            writePNG(path.join(refDir, `dir_${d}.png`), frame);
        }
        // Keep exact master South frame & guarantee crisp West mirror consistency
        dirFrames.S = decodePNG(masterPath);
        writePNG(path.join(refDir, 'dir_S.png'), dirFrames.S);
        for (const [westDir, eastDir] of Object.entries(MIRROR_MAP)) {
            dirFrames[westDir] = flipHorizontal(dirFrames[eastDir]);
            writePNG(path.join(refDir, `dir_${westDir}.png`), dirFrames[westDir]);
        }
        console.log(`  [Toya] 8 directions assembled (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    } else {
        console.log('[Toya 2/4] Using cached 8-direction references');
        for (const d of DIRS_8) dirFrames[d] = decodePNG(path.join(refDir, `dir_${d}.png`));
    }

    // Upload the 5 unique direction references for pose editing
    const dirRemote = {};
    for (const d of UNIQUE_5) {
        dirRemote[d] = await uploadImage(path.join(refDir, `dir_${d}.png`), `toya_dir_${d}.png`);
    }

    // Export 8-direction Idle sheet (8 rows x 2 cols = 128x512, row order: S, SW, W, NW, N, NE, E, SE)
    const idleRows = DIRS_8.map(d => [dirFrames[d], makeSubtleBobFrame(dirFrames[d], 1)]);
    writePNG(path.join(charDir, 'toya_idle_8dir.png'), packGridSheet(idleRows));

    // -------------------------------------------------------------------------
    // 3. 8-DIRECTION WALK & RUN SPRITESHEETS (4 frames/dir: idle, stepA, idle, stepB)
    // -------------------------------------------------------------------------
    console.log('[Toya 3/4] Generating 8-direction Walk & Run locomotion frames...');
    const walkSteps = {};
    const runSteps = {};
    let seed = 4300;

    for (const d of UNIQUE_5) {
        const wA = await generatePoseCached(
            path.join(refDir, `walk_${d}_a.png`),
            dirRemote[d],
            `Make the character walking forward facing ${d}: left foot stepping forward, right arm swinging forward, crisp RPG walk stride`,
            seed++
        );
        const wB = await generatePoseCached(
            path.join(refDir, `walk_${d}_b.png`),
            dirRemote[d],
            `Make the character walking forward facing ${d}: right foot stepping forward, left arm swinging forward, crisp RPG walk stride`,
            seed++
        );
        walkSteps[d] = [dirFrames[d], wA, dirFrames[d], wB];

        const rA = await generatePoseCached(
            path.join(refDir, `run_${d}_a.png`),
            dirRemote[d],
            `Make the character sprinting fast facing ${d}: leaning slightly forward, wide dynamic running stride left leg forward, scarf flowing behind`,
            seed++
        );
        const rB = await generatePoseCached(
            path.join(refDir, `run_${d}_b.png`),
            dirRemote[d],
            `Make the character sprinting fast facing ${d}: leaning slightly forward, wide dynamic running stride right leg forward, scarf flowing behind`,
            seed++
        );
        runSteps[d] = [rA, dirFrames[d], rB, makeSubtleBobFrame(dirFrames[d], -1)];
    }

    for (const [westDir, eastDir] of Object.entries(MIRROR_MAP)) {
        walkSteps[westDir] = walkSteps[eastDir].map(f => flipHorizontal(f));
        runSteps[westDir] = runSteps[eastDir].map(f => flipHorizontal(f));
    }

    // Save 8-dir walk (256x512) & 8-dir run (256x512)
    writePNG(path.join(charDir, 'toya_walk_8dir.png'), packGridSheet(DIRS_8.map(d => walkSteps[d])));
    writePNG(path.join(charDir, 'toya_run_8dir.png'), packGridSheet(DIRS_8.map(d => runSteps[d])));

    // Also save a clean 4-direction canonical sheet (3 cols x 4 rows = 192x256: Down, Left, Right, Up)
    // matching Player.js legacy animation indices (0..2 Down, 3..5 Left, 6..8 Right, 9..11 Up)
    const toya4Dir = packGridSheet([
        [walkSteps.S[1], dirFrames.S, walkSteps.S[3]],
        [walkSteps.W[1], dirFrames.W, walkSteps.W[3]],
        [walkSteps.E[1], dirFrames.E, walkSteps.E[3]],
        [walkSteps.N[1], dirFrames.N, walkSteps.N[3]]
    ]);
    writePNG(path.join(charDir, 'toya_spritesheet.png'), toya4Dir);

    // -------------------------------------------------------------------------
    // 4. ALL 13 GAMEPLAY ACTION ANIMATIONS (locked to Toya's exact identity)
    // -------------------------------------------------------------------------
    console.log('[Toya 4/4] Generating 13 Gameplay Action animations...');
    const CARD3 = ['S', 'E', 'N']; // W mirrored cleanly from E

    async function buildDirectionalAction(name, frameSpecs) {
        const rows = {};
        for (const d of CARD3) {
            rows[d] = [];
            for (let i = 0; i < frameSpecs.length; i++) {
                const spec = frameSpecs[i];
                if (spec === 'IDLE') {
                    rows[d].push(dirFrames[d]);
                } else {
                    const f = await generatePoseCached(
                        path.join(refDir, `act_${name}_${d}_${i}.png`),
                        dirRemote[d],
                        spec.replace('{dir}', d),
                        seed++
                    );
                    rows[d].push(f);
                }
            }
        }
        rows.W = rows.E.map(f => flipHorizontal(f));
        // Order: Down (S), Left (W), Right (E), Up (N)
        writePNG(path.join(actDir, `toya_${name}.png`), packGridSheet([rows.S, rows.W, rows.E, rows.N]));
    }

    await buildDirectionalAction('attack_sword', [
        'Character facing {dir} raising a steel shortsword back ready to strike, combat windup stance',
        'Character facing {dir} slashing a steel shortsword forward in a wide horizontal arc with bright silver slash trail',
        'IDLE'
    ]);
    await buildDirectionalAction('attack_ranged', [
        'Character facing {dir} drawing a wooden hunting bow with arrow pulled back, aiming intently',
        'Character facing {dir} releasing an arrow from a wooden hunting bow with follow-through arm pose',
        'IDLE'
    ]);
    await buildDirectionalAction('dodge', [
        'Character facing {dir} crouching low launching into a quick evasive dash dodge',
        'Character facing {dir} mid forward dodge roll tumble tucked tightly in motion',
        'IDLE'
    ]);
    await buildDirectionalAction('block', [
        'Character facing {dir} raising a round wooden iron-rimmed shield defensively in front of body',
        'Character facing {dir} braced firmly behind round wooden shield absorbing impact'
    ]);
    await buildDirectionalAction('hurt', [
        'Character facing {dir} recoiling backward in pain after taking a hit, arms flinching',
        'IDLE'
    ]);
    await buildDirectionalAction('harvest_wood', [
        'Character facing {dir} lifting a wooden-handled iron hatchet high overhead ready to chop wood',
        'Character facing {dir} swinging iron hatchet downward chopping wood firmly',
        'IDLE'
    ]);
    await buildDirectionalAction('harvest_mine', [
        'Character facing {dir} raising an iron mining pickaxe over shoulder ready to strike rock',
        'Character facing {dir} swinging iron pickaxe forward striking ore vein',
        'IDLE'
    ]);
    await buildDirectionalAction('harvest_herb', [
        'Character facing {dir} kneeling down reaching gently toward ground to gather medicinal herbs',
        'IDLE'
    ]);
    await buildDirectionalAction('interact', [
        'Character facing {dir} leaning slightly forward extending one hand to open chest or interact',
        'IDLE'
    ]);
    await buildDirectionalAction('tool', [
        'Character facing {dir} swinging a medieval adventure tool forward in action',
        'IDLE'
    ]);

    // Single-row special actions (Death, Craft, Potion)
    const death1 = await generatePoseCached(path.join(refDir, 'act_death_0.png'), dirRemote.S, 'Character staggering backwards losing balance defeated', seed++);
    const death2 = await generatePoseCached(path.join(refDir, 'act_death_1.png'), dirRemote.S, 'Character falling to one knee weakened defeated', seed++);
    const death3 = await generatePoseCached(path.join(refDir, 'act_death_2.png'), dirRemote.S, 'Character lying flat unconscious on ground defeated, top-down RPG knocked out pose', seed++, { maxHeightRatio: 0.60 });
    writePNG(path.join(actDir, 'toya_death.png'), packHorizontalStrip([dirFrames.S, death1, death2, death3]));

    const craft1 = await generatePoseCached(path.join(refDir, 'act_craft_0.png'), dirRemote.N, 'Character from behind raising a crafting hammer over workbench', seed++);
    const craft2 = await generatePoseCached(path.join(refDir, 'act_craft_1.png'), dirRemote.N, 'Character from behind hammering down crafting an item', seed++);
    writePNG(path.join(actDir, 'toya_craft.png'), packHorizontalStrip([dirFrames.N, craft1, craft2]));

    const pot1 = await generatePoseCached(path.join(refDir, 'act_potion_0.png'), dirRemote.S, 'Character facing front holding up a glowing red glass healing potion bottle', seed++);
    const pot2 = await generatePoseCached(path.join(refDir, 'act_potion_1.png'), dirRemote.S, 'Character facing front drinking a red healing potion bottle tilted to mouth', seed++);
    writePNG(path.join(actDir, 'toya_potion.png'), packHorizontalStrip([dirFrames.S, pot1, pot2]));

    console.log('[Phase 4 Toya] Master ref + 8-dir Idle/Walk/Run + all 13 action animations exported!');
}

generateAllToya().catch(err => {
    console.error('[Phase 4 Toya] FAILED:', err);
    process.exit(1);
});
