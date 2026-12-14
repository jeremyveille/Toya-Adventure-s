/**
 * scripts/spritekiln/generate_equipment_layers_hq.js
 * Génère les 12 calques d'équipement haute fidélité (256x96 = 4 frames 64x96 : S, W, E, N)
 * via ComfyUI + SpriteKiln HQ (pièces isolées 3 vues cardinales solides sans trous + refine_sheet_sk.py),
 * montées sur les repères anatomiques exacts mesurés sur le nouveau Toya harmonisé.
 *
 * Usage :
 *   node scripts/spritekiln/generate_equipment_layers_hq.js [--subset=helmet_iron,armor_leather,...] [--remount-only]
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    checkServer,
    queueAndFetch,
    buildHQSpriteWorkflow
} = require('./comfy_client');
const {
    decodePNG,
    writePNG,
    createImage,
    cropRect,
    hardAlpha,
    flipHorizontal,
    scaleNearest,
    packHorizontalStrip,
    getOpaqueBounds
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const outDir = path.join(rootDir, 'assets/characters/equipment');
const workDir = 'C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/equip_layers';
const refDir = path.join(workDir, 'refs');
const backupDir = 'C:/Users/jerem/.gemini/antigravity-cli/brain/74e8fa12-eeb9-416f-b25b-1f3ae92748a9/scratch/before_backup/assets/characters/equipment';
const logPath = path.join(workDir, 'equip_layers_log.json');
const pyExe = process.env.COMFY_PYTHON || 'C:\\Users\\jerem\\AppData\\Local\\Comfy-Desktop\\ComfyUI-Installs\\ComfyUI\\ComfyUI\\.venv\\Scripts\\python.exe';

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(refDir, { recursive: true });
fs.mkdirSync(backupDir, { recursive: true });

// Exact measured Toya 64x96 anatomical sockets (cx, topY, maxW, maxH) for S, E, N (W = exact mirror of E)
const SOCKETS = {
    helmet_iron: {
        slot: 'head', seed: 6201,
        prompt: 'A single horizontal row of 3 isolated pixel-art medieval knight steel open-face helmets with golden-bronze brow band and small crimson crest plume (HELMET OBJECT ONLY, NO head, NO face, NO person): Left: front view; Center: right-facing side profile view; Right: back view.',
        S: { cx: 30, topY: 4, maxW: 34, maxH: 34, allowUpscale: true },
        E: { cx: 33, topY: 4, maxW: 32, maxH: 34, allowUpscale: true },
        N: { cx: 32, topY: 5, maxW: 34, maxH: 34, allowUpscale: true }
    },
    armor_leather: {
        slot: 'chest', seed: 6202,
        prompt: 'A single horizontal row of 3 isolated pixel-art medieval reinforced brown leather chestplate cuirasses with iron shoulder pauldrons and bronze chest buckle (ARMOR TORSO PIECE ONLY, NO head, NO arms, NO legs, NO person): Left: front view; Center: right-facing side profile view; Right: back view.',
        S: { cx: 29, topY: 45, maxW: 26, maxH: 24 },
        E: { cx: 32, topY: 45, maxW: 20, maxH: 24 },
        N: { cx: 31, topY: 45, maxW: 26, maxH: 24 }
    },
    shield_oak: {
        slot: 'offhand', seed: 6203,
        prompt: 'A single horizontal row of 3 isolated pixel-art medieval round oak wooden shields reinforced with bronze iron rim and glowing golden central boss (SHIELD OBJECT ONLY, NO person, NO arm): Left: front face view; Center: angled three-quarter side profile view; Right: wooden back grip view.',
        S: { cx: 17, topY: 50, maxW: 17, maxH: 21 },
        E: { cx: 39, topY: 50, maxW: 15, maxH: 21 },
        N: { cx: 17, topY: 50, maxW: 16, maxH: 21 }
    },
    cape_crimson: {
        slot: 'back', seed: 6204,
        prompt: 'A single horizontal row of 3 isolated pixel-art flowing medieval crimson-red traveler cloak capes with warm golden-bronze trim and shoulder clasp (CAPE GARMENT ONLY, NO person, NO head, NO body): Left: front drape edges visible behind shoulders; Center: flowing side profile trailing to the left; Right: full back drape view.',
        S: { cx: 29, topY: 44, maxW: 34, maxH: 41 },
        E: { cx: 23, topY: 44, maxW: 24, maxH: 41 },
        N: { cx: 31, topY: 44, maxW: 32, maxH: 42 }
    },
    bag_adventurer: {
        slot: 'bag', seed: 6205,
        prompt: 'A single horizontal row of 3 isolated pixel-art medieval brown leather adventurer backpack satchels with rolled cream bedroll on top and brass buckles (BACKPACK OBJECT ONLY, NO person, NO body): Left: front shoulder strap view; Center: side profile strapped on left side; Right: full back view of backpack.',
        S: { cx: 29, topY: 42, maxW: 28, maxH: 25 },
        E: { cx: 21, topY: 43, maxW: 19, maxH: 26 },
        N: { cx: 31, topY: 43, maxW: 24, maxH: 27 }
    },
    boots_traveler: {
        slot: 'feet', seed: 6206, pairBoots: true,
        prompt: 'A single horizontal row of 3 isolated pixel-art pairs of sturdy reinforced russet-brown leather medieval adventurer boots with cuffed tops and golden bronze buckles (BOOTS ONLY, NO legs, NO body, NO person): Left: front view pair of boots slightly apart; Center: side profile pair facing right; Right: back heel view pair.',
        S: { cx: 30, topY: 75, maxW: 11, maxH: 17, leftCx: 23, rightCx: 36 },
        E: { cx: 32, topY: 75, maxW: 15, maxH: 17 },
        N: { cx: 30, topY: 75, maxW: 11, maxH: 17, leftCx: 24, rightCx: 36 }
    },
    amulet_sun: {
        slot: 'accessory', seed: 6207,
        prompt: 'A single horizontal row of 3 isolated pixel-art ornate golden sun medallion amulet necklaces with bright glowing amber center gem (NECKLACE AMULET ONLY, NO person, NO body): Left: front pendant view; Center: side angle necklace view; Right: thin golden back clasp chain.',
        S: { cx: 29, topY: 42, maxW: 14, maxH: 13 },
        E: { cx: 36, topY: 43, maxW: 10, maxH: 13 },
        N: { cx: 31, topY: 44, maxW: 14, maxH: 8 }
    },
    sword_iron: {
        slot: 'weapon', seed: 6208,
        prompt: 'A single horizontal row of 3 isolated pixel-art medieval silver steel knight shortswords with golden-bronze crossguard and brown leather hilt (SWORD WEAPON ONLY, NO hand, NO person): Left: diagonal blade pointing down-right; Center: sword pointing forward-right; Right: blade pointing up-right.',
        S: { cx: 41, topY: 48, maxW: 23, maxH: 28 },
        E: { cx: 40, topY: 43, maxW: 25, maxH: 29, allowUpscale: true },
        N: { cx: 41, topY: 41, maxW: 22, maxH: 29, allowUpscale: true }
    },
    axe_woodcutter: {
        slot: 'weapon', seed: 6209,
        prompt: 'A single horizontal row of 3 isolated pixel-art sturdy medieval forged steel woodcutting axes with carved oak wooden handle (AXE TOOL ONLY, NO hand, NO person): Left: diagonal axe blade angled right; Center: axe held pointing right; Right: axe upright angled right.',
        S: { cx: 45, topY: 42, maxW: 22, maxH: 30 },
        E: { cx: 47, topY: 42, maxW: 24, maxH: 30 },
        N: { cx: 45, topY: 40, maxW: 22, maxH: 30 }
    },
    pickaxe_miner: {
        slot: 'weapon', seed: 6210,
        prompt: 'A single horizontal row of 3 isolated pixel-art heavy forged steel mining pickaxes with sturdy oak wooden shaft (PICKAXE TOOL ONLY, NO hand, NO person): Left: diagonal pickaxe angled right; Center: pickaxe pointing forward-right; Right: upright pickaxe angled right.',
        S: { cx: 45, topY: 42, maxW: 23, maxH: 30 },
        E: { cx: 47, topY: 42, maxW: 24, maxH: 30 },
        N: { cx: 45, topY: 40, maxW: 22, maxH: 30 }
    },
    bow_hunter: {
        slot: 'weapon', seed: 6211, useSForN: true,
        prompt: 'A single horizontal row of 3 isolated pixel-art curved medieval oak recurve hunting bows with taut bowstring (BOW WEAPON ONLY, NO hand, NO person): Left: bow curved vertical angled left; Center: bow curved facing right side profile; Right: bow angled across back.',
        S: { cx: 17, topY: 42, maxW: 18, maxH: 34 },
        E: { cx: 46, topY: 42, maxW: 18, maxH: 34 },
        N: { cx: 16, topY: 42, maxW: 18, maxH: 34 }
    },
    staff_arcane: {
        slot: 'weapon', seed: 6212,
        prompt: 'A single horizontal row of 3 isolated pixel-art tall carved oak wizard magic staves topped with a glowing bright cyan crystal orb (MAGIC STAFF ONLY, NO hand, NO person): Left: vertical staff slightly tilted right; Center: staff angled forward-right; Right: upright staff on right side.',
        S: { cx: 46, topY: 26, maxW: 18, maxH: 54 },
        E: { cx: 48, topY: 26, maxW: 20, maxH: 54 },
        N: { cx: 46, topY: 26, maxW: 18, maxH: 54 }
    }
};

function appendLog(entry) {
    let arr = [];
    if (fs.existsSync(logPath)) {
        try { arr = JSON.parse(fs.readFileSync(logPath, 'utf8')); } catch (e) { arr = []; }
    }
    arr.push({ timestamp: new Date().toISOString(), ...entry });
    fs.writeFileSync(logPath, JSON.stringify(arr, null, 2) + '\n', 'utf8');
}

function removeSmallSpecks(img, minPx = 10) {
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
    comps.sort((a, b) => b.length - a.length);
    const out = createImage(w, h);
    comps.forEach((pts, idx) => {
        if (idx === 0 || pts.length >= minPx) {
            for (const [px, py] of pts) {
                const i = (py * w + px) * 4;
                out.data[i] = img.data[i];
                out.data[i + 1] = img.data[i + 1];
                out.data[i + 2] = img.data[i + 2];
                out.data[i + 3] = 255;
            }
        }
    });
    return out;
}

function fitIntoSocket(cellImg, sock, dst = null) {
    const clean = removeSmallSpecks(hardAlpha(cellImg, 128), 10);
    const b = getOpaqueBounds(clean);
    const out = dst || createImage(64, 96);
    if (!b) return out;
    const maxScale = sock.allowUpscale ? 1.35 : 1.0;
    const scale = Math.min(sock.maxW / b.width, sock.maxH / b.height, maxScale);
    const dw = Math.max(1, Math.round(b.width * scale));
    const dh = Math.max(1, Math.round(b.height * scale));
    const ox = Math.max(0, Math.min(64 - dw, Math.round(sock.cx - dw / 2)));
    const oy = Math.max(0, Math.min(96 - dh, Math.round(sock.topY + (sock.maxH - dh) / 2)));
    for (let dy = 0; dy < dh; dy++) {
        const sy = b.minY + Math.min(b.height - 1, Math.floor(dy / scale));
        for (let dx = 0; dx < dw; dx++) {
            const sx = b.minX + Math.min(b.width - 1, Math.floor(dx / scale));
            const si = (sy * clean.width + sx) * 4;
            if (clean.data[si + 3] < 128) continue;
            const di = ((oy + dy) * 64 + (ox + dx)) * 4;
            out.data[di] = clean.data[si];
            out.data[di + 1] = clean.data[si + 1];
            out.data[di + 2] = clean.data[si + 2];
            out.data[di + 3] = 255;
        }
    }
    return out;
}

function compositeWornPreview(baseFrames, layerFrames, isBackSlot) {
    const dirs = ['S', 'W', 'E', 'N'];
    const compFrames = dirs.map((d, idx) => {
        const out = createImage(64, 96);
        const base = baseFrames[d];
        const layer = layerFrames[idx];
        const drawLayerFirst = isBackSlot && d !== 'N';
        const order = drawLayerFirst ? [layer, base] : [base, layer];
        for (const src of order) {
            for (let i = 0; i < src.data.length; i += 4) {
                if (src.data[i + 3] >= 128) {
                    out.data[i] = src.data[i];
                    out.data[i + 1] = src.data[i + 1];
                    out.data[i + 2] = src.data[i + 2];
                    out.data[i + 3] = 255;
                }
            }
        }
        return out;
    });
    const strip = packHorizontalStrip(compFrames);
    const scaled = scaleNearest(strip, strip.width * 2, strip.height * 2);
    const bg = createImage(scaled.width, scaled.height);
    for (let y = 0; y < bg.height; y++) {
        for (let x = 0; x < bg.width; x++) {
            const chk = ((Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0);
            const i = (y * bg.width + x) * 4;
            if (scaled.data[i + 3] >= 128) {
                bg.data[i] = scaled.data[i];
                bg.data[i + 1] = scaled.data[i + 1];
                bg.data[i + 2] = scaled.data[i + 2];
                bg.data[i + 3] = 255;
            } else {
                bg.data[i] = chk ? 45 : 36;
                bg.data[i + 1] = chk ? 64 : 52;
                bg.data[i + 2] = chk ? 42 : 34;
                bg.data[i + 3] = 255;
            }
        }
    }
    return bg;
}

async function run() {
    const remountOnly = process.argv.includes('--remount-only');
    if (!remountOnly) await checkServer();

    const idle = decodePNG(path.join(rootDir, 'assets/characters/toya_idle_8dir.png'));
    const dirRows = { S: 0, W: 2, E: 6, N: 4 };
    const baseFrames = {};
    for (const [d, row] of Object.entries(dirRows)) {
        baseFrames[d] = cropRect(idle, 0, row * 96, 64, 96);
    }

    const subsetArg = process.argv.find(a => a.startsWith('--subset='));
    const subset = subsetArg ? subsetArg.split('=')[1].split(',') : null;
    const keys = subset ? Object.keys(SOCKETS).filter(k => subset.includes(k)) : Object.keys(SOCKETS);

    for (const id of keys) {
        const spec = SOCKETS[id];
        const t0 = Date.now();
        const rawPath = path.join(workDir, `piece_${id}_1x3_raw.png`);
        const refPath = path.join(workDir, `piece_${id}_1x3_refined.png`);
        const prevSlicePath = path.join(workDir, `piece_${id}_1x3_slice2x.png`);

        if (!remountOnly || !fs.existsSync(refPath)) {
            const wf = buildHQSpriteWorkflow({
                prompt: `${spec.prompt} Arrange strictly as 1 horizontal row by 3 evenly spaced isolated pixel-art objects with generous pure transparent empty margin between them, crisp 1px dark warm outline (#1a1418), sunlit from top-left, warm medieval fantasy 16/32-bit RPG palette, NO character, NO mannequin, NO borders, NO text, NO shadow.`,
                profileName: 'hq_turbo_2k',
                seed: spec.seed,
                genWidth: 768,
                genHeight: 256,
                nativeAlpha: true,
                viewType: 'sprite34',
                rawOnly: true,
                prefix: `eqpiece_${id}`
            });
            const fetched = await queueAndFetch(wf, 'save', 300000);
            fs.writeFileSync(rawPath, fetched[0].buffer);

            const res = spawnSync(pyExe, [
                path.join(__dirname, 'refine_sheet_sk.py'),
                '--input', rawPath,
                '--output', refPath,
                '--preview', prevSlicePath,
                '--rows', '1',
                '--cols', '3',
                '--frame-w', '48',
                '--frame-h', '48',
                '--colors', '40'
            ], { stdio: 'inherit' });
            if (res.status !== 0) throw new Error(`refine_sheet_sk.py failed for ${id}`);
        }

        const pieceStrip = decodePNG(refPath); // 144x48 (3 cells of 48x48: Front, Right, Back)
        const cellS = cropRect(pieceStrip, 0, 0, 48, 48);
        const cellE = cropRect(pieceStrip, 48, 0, 48, 48);
        const cellN = spec.useSForN ? cellS : cropRect(pieceStrip, 96, 0, 48, 48);

        let frameS, frameE, frameW, frameN;
        if (spec.pairBoots) {
            frameS = fitIntoSocket(flipHorizontal(cellS), { ...spec.S, cx: spec.S.leftCx });
            fitIntoSocket(cellS, { ...spec.S, cx: spec.S.rightCx }, frameS);
            frameE = fitIntoSocket(cellE, spec.E);
            frameW = flipHorizontal(frameE);
            frameN = fitIntoSocket(flipHorizontal(cellS), { ...spec.N, cx: spec.N.leftCx });
            fitIntoSocket(cellS, { ...spec.N, cx: spec.N.rightCx }, frameN);
        } else {
            frameS = fitIntoSocket(cellS, spec.S);
            frameE = fitIntoSocket(cellE, spec.E);
            frameW = flipHorizontal(frameE);
            frameN = fitIntoSocket(cellN, spec.N);
        }

        const frames = [frameS, frameW, frameE, frameN];
        const strip = packHorizontalStrip(frames); // Exact 256x96
        const targetPath = path.join(outDir, `layer_${id}.png`);
        const bkPath = path.join(backupDir, `layer_${id}.png`);
        if (fs.existsSync(targetPath) && !fs.existsSync(bkPath)) {
            fs.copyFileSync(targetPath, bkPath);
        }
        writePNG(targetPath, strip);

        const isBack = (spec.slot === 'back' || spec.slot === 'bag');
        const preview = compositeWornPreview(baseFrames, frames, isBack);
        const prevPath = path.join(workDir, `preview_worn_${id}.png`);
        writePNG(prevPath, preview);

        const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(1));
        const pxCounts = frames.map(f => (getOpaqueBounds(f) || { count: 0 }).count);
        console.log(`[EquipLayer HQ] layer_${id}.png (256x96) done in ${elapsedSec}s | px/dir=${pxCounts.join(',')} | preview=${prevPath}`);
        appendLog({ id, slot: spec.slot, seed: spec.seed, elapsedSec, pxCounts, targetPath, prevPath });
    }
}

run().catch(err => {
    console.error('[EquipLayer HQ] FAILED:', err);
    process.exit(1);
});
