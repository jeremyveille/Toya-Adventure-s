/**
 * scripts/spritekiln/generate_items_ui_hq.js
 * Régénère les 19 icônes d'objets secondaires (32x32) et les 4 éléments UI (barres HP/MP 160x24,
 * slot 48x48, cadre équipement 64x64) via ComfyUI + ComfyUI-SpriteKiln HQ (Qwen-Image 2.1 Turbo Int8).
 *
 * Usage :
 *   node scripts/spritekiln/generate_items_ui_hq.js [--subset=items_nature,items_minerals,items_gear,item_bridge,ui_frames,ui_bars] [--remount-only]
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    checkServer,
    uploadImage,
    queueAndFetch,
    buildHQSpriteWorkflow
} = require('./comfy_client');
const {
    decodePNG,
    writePNG,
    createImage,
    cropRect,
    hardAlpha,
    scaleNearest,
    getOpaqueBounds
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const workDir = 'C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/items_ui_hq';
const backupDir = 'C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/before_backup';
const logPath = path.join(workDir, 'items_ui_log.json');
const pyExe = process.env.COMFY_PYTHON || 'C:\\Users\\jerem\\AppData\\Local\\Comfy-Desktop\\ComfyUI-Installs\\ComfyUI\\ComfyUI\\.venv\\Scripts\\python.exe';

fs.mkdirSync(workDir, { recursive: true });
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

function removeSmallSpecks(img, minPx = 6) {
    const w = img.width, h = img.height;
    const vis = new Uint8Array(w * h);
    const comps = [];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (vis[y * w + x] || img.data[(y * w + x) * 4 + 3] < 128) continue;
            const q = [[x, y]], pts = [];
            vis[y * w + x] = 1;
            while (q.length) {
                const [cx, cy] = q.pop();
                pts.push([cx, cy]);
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nx = cx + dx, ny = cy + dy;
                    if (nx >= 0 && nx < w && ny >= 0 && ny < h && !vis[ny * w + nx] && img.data[(ny * w + nx) * 4 + 3] >= 128) {
                        vis[ny * w + nx] = 1;
                        q.push([nx, ny]);
                    }
                }
            }
            comps.push(pts);
        }
    }
    if (comps.length <= 1) return img;
    const maxLen = Math.max(...comps.map(c => c.length));
    for (const c of comps) {
        if (c.length < minPx && c.length < maxLen * 0.15) {
            for (const [px, py] of c) {
                const idx = (py * w + px) * 4;
                img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = img.data[idx + 3] = 0;
            }
        }
    }
    return img;
}

function centerCropToIcon(cellImg, targetW, targetH, margin = 2) {
    hardAlpha(cellImg, 128);
    removeSmallSpecks(cellImg, 6);
    const b = getOpaqueBounds(cellImg);
    if (!b) return createImage(targetW, targetH);
    const cropped = cropRect(cellImg, b.minX, b.minY, b.width, b.height);
    const availW = targetW - margin * 2;
    const availH = targetH - margin * 2;
    const scale = Math.min(availW / cropped.width, availH / cropped.height);
    const dstW = Math.max(1, Math.round(cropped.width * scale));
    const dstH = Math.max(1, Math.round(cropped.height * scale));
    const scaled = scaleNearest(cropped, dstW, dstH);
    const out = createImage(targetW, targetH);
    const ox = Math.floor((targetW - dstW) / 2);
    const oy = Math.floor((targetH - dstH) / 2);
    for (let y = 0; y < dstH; y++) {
        for (let x = 0; x < dstW; x++) {
            const si = (y * dstW + x) * 4;
            if (scaled.data[si + 3] < 128) continue;
            const di = ((oy + y) * targetW + (ox + x)) * 4;
            out.data[di] = scaled.data[si];
            out.data[di + 1] = scaled.data[si + 1];
            out.data[di + 2] = scaled.data[si + 2];
            out.data[di + 3] = 255;
        }
    }
    return out;
}

function stretchCropToUI(cellImg, targetW, targetH, keepCornerAlpha = false) {
    hardAlpha(cellImg, 128);
    const b = getOpaqueBounds(cellImg);
    if (!b) return createImage(targetW, targetH);
    const cropped = cropRect(cellImg, b.minX, b.minY, b.width, b.height);
    const out = scaleNearest(cropped, targetW, targetH);
    if (!keepCornerAlpha) {
        // Fill any stray transparent interior/edge pixels with warm obsidian #1e191d so opaque UI slots stay solid
        for (let i = 0; i < out.data.length; i += 4) {
            if (out.data[i + 3] < 128) {
                out.data[i] = 30;
                out.data[i + 1] = 25;
                out.data[i + 2] = 29;
                out.data[i + 3] = 255;
            } else {
                out.data[i + 3] = 255;
            }
        }
    } else {
        hardAlpha(out, 128);
    }
    return out;
}

function refineGrid(rawPath, refPath, prevPath, { rows, cols, frameW, frameH, colors = 48, paletteRef = null }) {
    const args = [
        path.join(__dirname, 'refine_sheet_sk.py'),
        '--input', rawPath,
        '--output', refPath,
        '--preview', prevPath,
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

function makeContactSheet(entries, outPath, zoom = 3) {
    const pad = 8;
    const maxH = Math.max(...entries.map(e => e.img.height * zoom));
    const totalW = entries.reduce((acc, e) => acc + e.img.width * zoom + pad, pad);
    const totalH = maxH + pad * 2;
    const canvas = createImage(totalW, totalH);
    for (let y = 0; y < totalH; y++) {
        for (let x = 0; x < totalW; x++) {
            const c = ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0) ? 46 : 58;
            const i = (y * totalW + x) * 4;
            canvas.data[i] = c; canvas.data[i + 1] = c + 12; canvas.data[i + 2] = c + 4; canvas.data[i + 3] = 255;
        }
    }
    let curX = pad;
    for (const e of entries) {
        const up = scaleNearest(e.img, e.img.width * zoom, e.img.height * zoom);
        const oy = Math.floor((totalH - up.height) / 2);
        for (let y = 0; y < up.height; y++) {
            for (let x = 0; x < up.width; x++) {
                const si = (y * up.width + x) * 4;
                if (up.data[si + 3] < 128) continue;
                const di = ((oy + y) * totalW + (curX + x)) * 4;
                canvas.data[di] = up.data[si];
                canvas.data[di + 1] = up.data[si + 1];
                canvas.data[di + 2] = up.data[si + 2];
                canvas.data[di + 3] = 255;
            }
        }
        curX += up.width + pad;
    }
    writePNG(outPath, canvas);
}

const BATCHES = {
    items_nature: {
        kind: 'icons',
        rows: 2, cols: 3, genW: 640, genH: 448, seed: 7101,
        cellW: 48, cellH: 48, colors: 48,
        prompt: 'A clean 2x3 grid of 6 isolated fantasy RPG 16-bit pixel-art inventory item icons (OBJECTS ONLY, NO characters, NO frames, NO boxes, crisp dark outlines, vibrant warm colors, top-left lighting): Row 1 Left: bundle of cut oak firewood logs tied with rope; Row 1 Center: fresh green healing herb sprig with leaves and tiny white flowers; Row 1 Right: coil of woven golden-green wild plant fiber twine; Row 2 Left: cluster of plump bright ruby-red forest berries with two green leaves; Row 2 Center: classic spotted red-cap fantasy woodland mushroom with cream stem; Row 2 Right: steaming rustic wooden bowl filled with hearty golden-brown stew, diced carrots and herbs',
        targets: [
            { r: 0, c: 0, path: 'assets/items/wood.png', w: 32, h: 32 },
            { r: 0, c: 1, path: 'assets/items/herb.png', w: 32, h: 32 },
            { r: 0, c: 2, path: 'assets/items/fiber.png', w: 32, h: 32 },
            { r: 1, c: 0, path: 'assets/items/berry.png', w: 32, h: 32 },
            { r: 1, c: 1, path: 'assets/items/mushroom.png', w: 32, h: 32 },
            { r: 1, c: 2, path: 'assets/items/food_stew.png', w: 32, h: 32 }
        ]
    },
    items_minerals: {
        kind: 'icons',
        rows: 2, cols: 3, genW: 640, genH: 448, seed: 7102,
        cellW: 48, cellH: 48, colors: 48,
        prompt: 'A clean 2x3 grid of 6 isolated fantasy RPG 16-bit pixel-art mineral, ore and crystal item icons (MINERAL OBJECTS ONLY, NO characters, NO frames, NO boxes, crisp dark outlines, top-left lighting): Row 1 Left: faceted grey cobblestone rock chunk; Row 1 Center: dark rock chunk rich with warm gleaming orange-copper metal veins; Row 1 Right: raw bluish-slate iron ore chunk with silver metallic facets; Row 2 Left: dark granite rock chunk studded with sparkling bright golden-amber rare ore nuggets; Row 2 Center: pointed multifaceted glowing sky-blue arcane crystal shard; Row 2 Right: glowing swirling violet-and-cyan arcane magic essence energy orb with tiny light sparks',
        targets: [
            { r: 0, c: 0, path: 'assets/items/stone.png', w: 32, h: 32 },
            { r: 0, c: 1, path: 'assets/items/copper.png', w: 32, h: 32 },
            { r: 0, c: 2, path: 'assets/items/iron.png', w: 32, h: 32 },
            { r: 1, c: 0, path: 'assets/items/rare_ore.png', w: 32, h: 32 },
            { r: 1, c: 1, path: 'assets/items/crystal.png', w: 32, h: 32 },
            { r: 1, c: 2, path: 'assets/items/magic_essence.png', w: 32, h: 32 }
        ]
    },
    items_gear: {
        kind: 'icons',
        rows: 2, cols: 3, genW: 640, genH: 448, seed: 7103,
        cellW: 48, cellH: 48, colors: 48,
        prompt: 'A clean 2x3 grid of 6 isolated fantasy RPG 16-bit pixel-art adventurer item icons (OBJECTS ONLY, NO characters, NO hands, NO frames, NO boxes, crisp dark outlines, warm colors, top-left lighting): Row 1 Left: round glass flask filled with glowing ruby-red healing potion and cork stopper; Row 1 Center: neat gleaming stack of medieval golden coins; Row 1 Right: ornate polished golden chalice trophy cup with red gem; Row 2 Left: diagonal gleaming silver-steel adventurer dagger with bronze crossguard and leather hilt; Row 2 Center: diagonal radiant upgraded silver-steel knight sword blade with golden runes and emerald pommel; Row 2 Right: curved wooden adventurer fishing rod with line, red-white bobber and iron hook',
        targets: [
            { r: 0, c: 0, path: 'assets/items/potion.png', w: 32, h: 32 },
            { r: 0, c: 1, path: 'assets/items/coins.png', w: 32, h: 32 },
            { r: 0, c: 2, path: 'assets/items/trophy.png', w: 32, h: 32 },
            { r: 1, c: 0, path: 'assets/items/dagger_iron.png', w: 32, h: 32 },
            { r: 1, c: 1, path: 'assets/items/sword_upgrade.png', w: 32, h: 32 },
            { r: 1, c: 2, path: 'assets/items/fishing_rod.png', w: 32, h: 32 }
        ]
    },
    item_bridge: {
        kind: 'icons',
        rows: 1, cols: 1, genW: 448, genH: 448, seed: 7104,
        cellW: 48, cellH: 48, colors: 40,
        prompt: 'A single isolated fantasy RPG 16-bit pixel-art inventory item icon of a small sturdy arched oak wooden plank footbridge kit with four corner posts and side rope railings, three-quarter top-down view (OBJECT ONLY, NO water, NO grass, NO terrain, NO characters, crisp dark outline, warm oak colors, top-left lighting)',
        targets: [
            { r: 0, c: 0, path: 'assets/items/bridge.png', w: 32, h: 32 }
        ]
    },
    ui_frames: {
        kind: 'ui',
        rows: 1, cols: 2, genW: 640, genH: 320, seed: 7105,
        cellW: 96, cellH: 96, colors: 32,
        prompt: 'A clean horizontal row of 2 isolated flat front-facing medieval fantasy 16-bit pixel-art RPG UI square inventory slot frames (EMPTY DARK OBSIDIAN #1e191d SQUARE CENTER, NO items inside, NO characters, NO text): Left: sturdy beveled square bronze-and-dark-oak inventory slot border with four small golden corner rivets; Right: ornate double-beveled square bronze-and-gold hero equipment slot frame with sculpted golden corner ornaments and embossed inner trim',
        targets: [
            { r: 0, c: 0, path: 'assets/ui/ui_slot.png', w: 48, h: 48, keepCornerAlpha: false },
            { r: 0, c: 1, path: 'assets/ui/ui_equip_frame.png', w: 64, h: 64, keepCornerAlpha: false }
        ]
    },
    ui_bars: {
        kind: 'ui',
        rows: 2, cols: 1, genW: 576, genH: 256, seed: 7106,
        cellW: 160, cellH: 32, colors: 32,
        prompt: 'Two stacked horizontal wide medieval fantasy 16-bit pixel-art RPG HUD status bars separated vertically by generous transparent space (FLAT FRONT VIEW UI BARS ONLY, NO text, NO numbers, NO icons, NO characters): Top bar: wide rectangular beveled forged bronze-and-gold framed health bar filled completely with vibrant glossy ruby-red liquid and warm top highlight; Bottom bar: matching wide rectangular beveled forged bronze-and-gold framed mana bar filled completely with vibrant glossy sapphire-cyan arcane liquid and bright top highlight',
        targets: [
            { r: 0, c: 0, path: 'assets/ui/ui_bar_hp.png', w: 160, h: 24, keepCornerAlpha: true },
            { r: 1, c: 0, path: 'assets/ui/ui_bar_mp.png', w: 160, h: 24, keepCornerAlpha: true }
        ]
    }
};

async function runBatch(name, cfg, remountOnly) {
    const t0 = Date.now();
    const rawPath = path.join(workDir, `${name}_raw.png`);
    const refPath = path.join(workDir, `${name}_refined.png`);
    const prevPath = path.join(workDir, `${name}_refine_preview.png`);

    if (!remountOnly || !fs.existsSync(rawPath)) {
        let styleRemote = null;
        if (cfg.styleRef && fs.existsSync(path.join(rootDir, cfg.styleRef))) {
            styleRemote = await uploadImage(path.join(rootDir, cfg.styleRef), `items_ui_style_${path.basename(cfg.styleRef)}`);
        }
        const wf = buildHQSpriteWorkflow({
            prompt: `${cfg.prompt}. Arrange strictly in ${cfg.rows} horizontal row(s) by ${cfg.cols} evenly spaced column(s) with generous transparent empty margin between every element, zero grid lines, zero text.`,
            profileName: 'hq_turbo_2k',
            seed: cfg.seed,
            genWidth: cfg.genW,
            genHeight: cfg.genH,
            styleRefName: styleRemote,
            nativeAlpha: true,
            viewType: 'sprite34',
            rawOnly: true,
            prefix: `items_ui_${name}`
        });
        const fetched = await queueAndFetch(wf, 'save', 420000);
        fs.writeFileSync(rawPath, fetched[0].buffer);
    }

    refineGrid(rawPath, refPath, prevPath, {
        rows: cfg.rows,
        cols: cfg.cols,
        frameW: cfg.cellW,
        frameH: cfg.cellH,
        colors: cfg.colors
    });

    const sheet = decodePNG(refPath);
    const contactEntries = [];
    const results = [];

    for (const t of cfg.targets) {
        backupFile(t.path);
        const cell = cropRect(sheet, t.c * cfg.cellW, t.r * cfg.cellH, cfg.cellW, cfg.cellH);
        const finalImg = cfg.kind === 'icons'
            ? centerCropToIcon(cell, t.w, t.h, 2)
            : stretchCropToUI(cell, t.w, t.h, Boolean(t.keepCornerAlpha));
        const absOut = path.join(rootDir, t.path);
        writePNG(absOut, finalImg);
        const b = getOpaqueBounds(finalImg);
        const bytes = fs.statSync(absOut).size;
        contactEntries.push({ name: path.basename(t.path), img: finalImg });
        results.push({ path: t.path, w: t.w, h: t.h, bytes, bbox: b ? `${b.width}x${b.height}` : 'empty' });
    }

    const contactPath = path.join(workDir, `contact_${name}.png`);
    makeContactSheet(contactEntries, contactPath, cfg.kind === 'icons' ? 4 : 2);

    const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(1));
    console.log(`[ItemsUI HQ] ${name} done in ${elapsedSec}s | contact=${contactPath}`);
    for (const r of results) {
        console.log(`  -> ${r.path} (${r.w}x${r.h}, ${r.bytes}B, bbox=${r.bbox})`);
    }
    appendLog({ batch: name, elapsedSec, seed: cfg.seed, results, rawPath, contactPath });
}

async function main() {
    const args = process.argv.slice(2);
    const remountOnly = args.includes('--remount-only');
    const subsetArg = args.find(a => a.startsWith('--subset='));
    const keys = subsetArg
        ? subsetArg.split('=')[1].split(',').map(s => s.trim()).filter(Boolean)
        : Object.keys(BATCHES);

    if (!remountOnly) {
        await checkServer();
    }
    for (const k of keys) {
        if (!BATCHES[k]) throw new Error(`Unknown batch: ${k}`);
        await runBatch(k, BATCHES[k], remountOnly);
    }
}

main().catch(err => {
    console.error('[ItemsUI HQ] ERROR:', err);
    process.exit(1);
});
