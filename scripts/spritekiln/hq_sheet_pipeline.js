/**
 * scripts/spritekiln/hq_sheet_pipeline.js
 * High-Quality local SpriteKiln CLI (Qwen-Image 2.1 Base Int8, 1280px/1408px, 32-step Euler+Simple CFG 2.8,
 * dual Subject+Style ref, native RGBA, multi-seed curation & connected-component SpriteKiln sheet post-processing).
 *
 * Usage examples:
 *   node scripts/spritekiln/hq_sheet_pipeline.js --mode=sprite --profile=hq_base --prompt="..." --out=tmp/hero.png
 *   node scripts/spritekiln/hq_sheet_pipeline.js --mode=sheet --profile=hq_base --rows=4 --cols=6 --subject=assets/characters/toya_master_ref.png --prompt="..." --out=tmp/sheet.png
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    checkServer,
    uploadImage,
    resolveQualityProfile,
    buildHQSpriteWorkflow,
    buildHQSpriteSheetWorkflow,
    generateBestOfSeeds
} = require('./comfy_client');

function parseArgs(argv) {
    const out = {
        mode: 'sprite',
        profile: 'hq_base',
        prompt: '',
        subject: null,
        style: null,
        paletteRef: null,
        rows: 4,
        cols: 6,
        frameW: 64,
        frameH: 96,
        pixelW: 64,
        pixelH: 96,
        seeds: '8101,8202',
        view: 'sprite34',
        out: 'tmp/hq_output.png',
        steps: null,
        cfg: null
    };
    for (const arg of argv.slice(2)) {
        const m = arg.match(/^--([^=]+)=(.*)$/);
        if (m) out[m[1]] = m[2];
    }
    out.rows = Number(out.rows);
    out.cols = Number(out.cols);
    out.frameW = Number(out.frameW);
    out.frameH = Number(out.frameH);
    out.pixelW = Number(out.pixelW);
    out.pixelH = Number(out.pixelH);
    out.steps = out.steps ? Number(out.steps) : null;
    out.cfg = out.cfg ? Number(out.cfg) : null;
    out.seedList = String(out.seeds).split(',').map(s => Number(s.trim())).filter(Number.isFinite);
    return out;
}

async function run() {
    const args = parseArgs(process.argv);
    if (!args.prompt) {
        console.error('Missing --prompt="..." argument.');
        process.exit(1);
    }

    await checkServer();
    const profile = resolveQualityProfile(args.profile);
    console.log(`[SpriteKiln HQ] Mode=${args.mode} Profile=${profile.name} (${profile.unet}, ${args.steps || profile.steps} steps, CFG ${args.cfg !== null ? args.cfg : profile.cfg})`);

    let subjectRemote = null;
    if (args.subject && fs.existsSync(args.subject)) {
        subjectRemote = await uploadImage(args.subject, `hq_subj_${path.basename(args.subject)}`);
        console.log(`[SpriteKiln HQ] Uploaded subject ref: ${subjectRemote}`);
    }
    let styleRemote = null;
    if (args.style && fs.existsSync(args.style)) {
        styleRemote = await uploadImage(args.style, `hq_style_${path.basename(args.style)}`);
        console.log(`[SpriteKiln HQ] Uploaded style ref: ${styleRemote}`);
    }

    const outAbs = path.resolve(args.out);
    const outDir = path.dirname(outAbs);
    const outStem = path.basename(outAbs, path.extname(outAbs));
    fs.mkdirSync(outDir, { recursive: true });

    const builder = args.mode === 'sheet' ? buildHQSpriteSheetWorkflow : buildHQSpriteWorkflow;
    const baseOpts = {
        prompt: args.prompt,
        profileName: args.profile,
        rows: args.rows,
        cols: args.cols,
        pixelWidth: args.pixelW,
        pixelHeight: args.pixelH,
        subjectRefName: subjectRemote,
        styleRefName: styleRemote,
        viewType: args.view,
        steps: args.steps,
        cfg: args.cfg,
        prefix: outStem
    };

    const candidates = await generateBestOfSeeds(builder, args.seedList, baseOpts, 600000);
    for (const cand of candidates) {
        const candPath = path.join(outDir, `${outStem}_s${cand.seed}${args.mode === 'sheet' ? '_raw' : ''}.png`);
        fs.writeFileSync(candPath, cand.buffer);
        console.log(`  [Seed ${cand.seed}] Saved ${candPath} (${cand.elapsedSec}s)`);

        if (args.mode === 'sheet') {
            const pyExe = process.env.COMFY_PYTHON || 'C:\\Users\\jerem\\AppData\\Local\\Comfy-Desktop\\ComfyUI-Installs\\ComfyUI\\ComfyUI\\.venv\\Scripts\\python.exe';
            const refinedPath = path.join(outDir, `${outStem}_s${cand.seed}_refined.png`);
            const previewPath = path.join(outDir, `${outStem}_s${cand.seed}_preview2x.png`);
            const pyArgs = [
                path.join(__dirname, 'refine_sheet_sk.py'),
                '--input', candPath,
                '--output', refinedPath,
                '--preview', previewPath,
                '--rows', String(args.rows),
                '--cols', String(args.cols),
                '--frame-w', String(args.frameW),
                '--frame-h', String(args.frameH)
            ];
            if (args.paletteRef && fs.existsSync(args.paletteRef)) {
                pyArgs.push('--palette-ref', path.resolve(args.paletteRef));
            }
            const res = spawnSync(pyExe, pyArgs, { stdio: 'inherit' });
            if (res.status !== 0) {
                console.warn(`  [Seed ${cand.seed}] refine_sheet_sk.py exited with status ${res.status}`);
            }
        }
    }

    // Copy first candidate as primary output convenience path
    if (candidates.length > 0) {
        const firstSrc = args.mode === 'sheet'
            ? path.join(outDir, `${outStem}_s${candidates[0].seed}_refined.png`)
            : path.join(outDir, `${outStem}_s${candidates[0].seed}.png`);
        if (fs.existsSync(firstSrc)) {
            fs.copyFileSync(firstSrc, outAbs);
            console.log(`[SpriteKiln HQ] Primary output ready: ${outAbs}`);
        }
    }
}

run().catch(err => {
    console.error('[SpriteKiln HQ] FAILED:', err);
    process.exit(1);
});
