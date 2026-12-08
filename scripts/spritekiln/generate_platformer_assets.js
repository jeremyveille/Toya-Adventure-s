/**
 * scripts/spritekiln/generate_platformer_assets.js
 * Pure-Node pixel-art generator for PlatformerScene & « Les Profondeurs Oubliées » (Milestone M4 Part 1).
 * Uses scripts/spritekiln/png_utils.js & scripts/spritekiln/art_direction.json (no external dependencies).
 */

const fs = require('fs');
const path = require('path');
const {
    createImage,
    decodePNG,
    writePNG,
    scaleNearest,
    hardAlpha,
    getOpaqueBounds,
    blit,
    cropRect,
    packHorizontalStrip,
    packGridSheet
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const artDirection = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'art_direction.json'), 'utf8')
);

const OUTLINE = parseInt((artDirection.masterPalette.outlineHex || '#1a1418').replace('#', ''), 16);

// ============================================================================
// PIXEL-ART CANVAS & NOISE PRIMITIVES
// ============================================================================

class PxCanvas {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.img = createImage(w, h);
    }

    px(x, y, hex, a = 255) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
        const i = (iy * this.w + ix) * 4;
        if (a === 0) {
            this.img.data[i] = 0;
            this.img.data[i + 1] = 0;
            this.img.data[i + 2] = 0;
            this.img.data[i + 3] = 0;
            return;
        }
        this.img.data[i] = (hex >> 16) & 255;
        this.img.data[i + 1] = (hex >> 8) & 255;
        this.img.data[i + 2] = hex & 255;
        this.img.data[i + 3] = 255;
    }

    has(x, y) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return false;
        return this.img.data[(iy * this.w + ix) * 4 + 3] >= 128;
    }

    fill(hex, a = 255) {
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) this.px(x, y, hex, a);
        }
    }

    rect(x, y, w, h, hex, a = 255) {
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        const x1 = Math.floor(x + w);
        const y1 = Math.floor(y + h);
        for (let yy = y0; yy < y1; yy++) {
            for (let xx = x0; xx < x1; xx++) this.px(xx, yy, hex, a);
        }
    }

    line(x0, y0, x1, y1, hex, thickness = 1) {
        let ax = Math.round(x0);
        let ay = Math.round(y0);
        const bx = Math.round(x1);
        const by = Math.round(y1);
        const dx = Math.abs(bx - ax);
        const dy = Math.abs(by - ay);
        const sx = ax < bx ? 1 : -1;
        const sy = ay < by ? 1 : -1;
        let err = dx - dy;
        while (true) {
            if (thickness <= 1) {
                this.px(ax, ay, hex);
            } else {
                const r = Math.floor(thickness / 2);
                this.rect(ax - r, ay - r, thickness, thickness, hex);
            }
            if (ax === bx && ay === by) break;
            const e2 = 2 * err;
            if (e2 > -dy) { err -= dy; ax += sx; }
            if (e2 < dx) { err += dx; ay += sy; }
        }
    }

    ellipse(cx, cy, rx, ry, hex, a = 255) {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
            for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
                const dx = (x + 0.5 - cx) / rx;
                const dy = (y + 0.5 - cy) / ry;
                if (dx * dx + dy * dy <= 1.0) this.px(x, y, hex, a);
            }
        }
    }

    tri(x0, y0, x1, y1, x2, y2, hex) {
        const minX = Math.floor(Math.min(x0, x1, x2));
        const maxX = Math.ceil(Math.max(x0, x1, x2));
        const minY = Math.floor(Math.min(y0, y1, y2));
        const maxY = Math.ceil(Math.max(y0, y1, y2));
        const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
        if (Math.abs(area) < 1e-5) return;
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const px = x + 0.5;
                const py = y + 0.5;
                const w0 = (x1 - x0) * (py - y0) - (y1 - y0) * (px - x0);
                const w1 = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
                const w2 = (x0 - x2) * (py - y2) - (y0 - y2) * (px - x2);
                if (area > 0 ? (w0 >= 0 && w1 >= 0 && w2 >= 0) : (w0 <= 0 && w1 <= 0 && w2 <= 0)) {
                    this.px(x, y, hex);
                }
            }
        }
    }

    outline(hex = OUTLINE, diag = false) {
        const copy = Buffer.from(this.img.data);
        const has = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h && copy[(y * this.w + x) * 4 + 3] >= 128);
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (has(x, y)) continue;
                const card = has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1);
                const d = diag && (has(x - 1, y - 1) || has(x + 1, y - 1) || has(x - 1, y + 1) || has(x + 1, y + 1));
                if (card || d) this.px(x, y, hex, 255);
            }
        }
    }

    scale2x() {
        return scaleNearest(hardAlpha(this.img, 128), this.w * 2, this.h * 2);
    }
}

function hash2d(x, y, seed = 0) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) ^ 0x5bf03635;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function periodicNoise2d(x, y, w, h, cellsX, cellsY, seed) {
    const u = (((x % w) + w) % w) / w * cellsX;
    const v = (((y % h) + h) % h) / h * cellsY;
    const x0 = Math.floor(u) % cellsX;
    const y0 = Math.floor(v) % cellsY;
    const x1 = (x0 + 1) % cellsX;
    const y1 = (y0 + 1) % cellsY;
    const tx = u - Math.floor(u);
    const ty = v - Math.floor(v);
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const v00 = hash2d(x0, y0, seed);
    const v10 = hash2d(x1, y0, seed);
    const v01 = hash2d(x0, y1, seed);
    const v11 = hash2d(x1, y1, seed);
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
}

function shiftFrame(img, dx, dy) {
    const out = createImage(img.width, img.height);
    blit(out, img, Math.round(dx), Math.round(dy));
    return hardAlpha(out, 128);
}

function alignFootExact(img, targetFootY) {
    const clean = hardAlpha(img, 128);
    const b = getOpaqueBounds(clean);
    if (!b) return clean;
    const dy = targetFootY - b.maxY;
    if (dy === 0) return clean;
    return shiftFrame(clean, 0, dy);
}

function cleanStrayWhitePixels(img) {
    const out = { width: img.width, height: img.height, data: Buffer.from(img.data) };
    const w = out.width;
    const h = out.height;
    const isNearWhite = (i) => out.data[i + 3] > 0 && out.data[i] >= 232 && out.data[i + 1] >= 232 && out.data[i + 2] >= 232;
    const isEmpty = (x, y) => (x < 0 || y < 0 || x >= w || y >= h || out.data[(y * w + x) * 4 + 3] < 128);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (!isNearWhite(i)) continue;
            if (isEmpty(x - 1, y) || isEmpty(x + 1, y) || isEmpty(x, y - 1) || isEmpty(x, y + 1)) {
                out.data[i] = 0;
                out.data[i + 1] = 0;
                out.data[i + 2] = 0;
                out.data[i + 3] = 0;
            }
        }
    }
    return out;
}

function drawOnImage(dst, drawFn) {
    const c = new PxCanvas(dst.width, dst.height);
    dst.data.copy(c.img.data);
    drawFn(c);
    return hardAlpha(c.img, 128);
}

// ============================================================================
// 1. TOYA PLATFORMER SPRITESHEET (384x384, 64x96 frames, 6 cols x 4 rows)
//    Row 0: Idle (0..1), Walk (2..5)
//    Row 1: Jump launch (6), Jump rise (7), Apex (8), Fall (9..10), Land squash (11)
//    Row 2: Climb (12..15), Dodge roll/dash (16..17)
//    Row 3: Sword Attack (18..21), Hurt (22), Defeat/Kneel (23)
// ============================================================================

function scaleAndAlignCharacter(srcFrame, targetH = 74, footY = 91, cxTarget = 31) {
    const clean = cleanStrayWhitePixels(hardAlpha(srcFrame, 128));
    const b = getOpaqueBounds(clean);
    if (!b) return createImage(64, 96);
    const cropped = cropRect(clean, b.minX, b.minY, b.width, b.height);
    const factor = targetH / b.height;
    const nw = Math.max(1, Math.round(b.width * factor));
    const nh = Math.max(1, Math.round(b.height * factor));
    const scaled = scaleNearest(cropped, nw, nh);
    const out = createImage(64, 96);
    const dx = Math.round(cxTarget - nw / 2);
    const dy = footY - nh + 1;
    blit(out, scaled, dx, dy);
    return hardAlpha(out, 128);
}

function makeSquashedToya(baseFrame, squashRows = 5, footY = 91) {
    const clean = hardAlpha(baseFrame, 128);
    const b = getOpaqueBounds(clean);
    if (!b) return clean;
    const splitY = Math.round(b.minY + b.height * 0.56);
    const upper = cropRect(clean, 0, b.minY, 64, splitY - b.minY);
    const lowerH = b.maxY - splitY + 1;
    const lower = cropRect(clean, 0, splitY, 64, lowerH);
    const newLowerH = Math.max(8, lowerH - squashRows);
    const squashedLower = scaleNearest(lower, 64, newLowerH);
    const out = createImage(64, 96);
    const lowerY = footY - newLowerH + 1;
    blit(out, squashedLower, 0, lowerY);
    blit(out, upper, 1, lowerY - upper.height + 1);
    return alignFootExact(out, footY);
}

function makeAirborneToya(baseFrame, walkStrideA, walkStrideB, opts = {}) {
    const mode = opts.mode || 'rise';
    const liftY = opts.liftY || -7;
    const leanX = opts.leanX || 0;

    const clean = hardAlpha(baseFrame, 128);
    const b = getOpaqueBounds(clean);
    if (!b) return clean;

    const splitY = Math.round(b.minY + b.height * 0.65);
    const upper = cropRect(clean, 0, b.minY, 64, splitY - b.minY);
    const lowerSrc = hardAlpha(mode === 'rise' || mode === 'fall0' ? walkStrideA : walkStrideB, 128);
    const lowerB = getOpaqueBounds(lowerSrc);
    const lowerRaw = cropRect(lowerSrc, 0, splitY, 64, lowerB.maxY - splitY + 1);
    const lower = mode === 'apex'
        ? scaleNearest(lowerRaw, 64, Math.max(12, lowerRaw.height - 6))
        : (mode === 'rise' ? scaleNearest(lowerRaw, 64, Math.max(14, lowerRaw.height - 3)) : lowerRaw);

    const out = createImage(64, 96);
    const topY = b.minY + liftY;
    const legDx = mode === 'rise' ? leanX + 1 : (mode === 'apex' ? leanX : leanX);
    const legDy = mode === 'apex' ? topY + upper.height - 3 : topY + upper.height - 1;
    blit(out, lower, legDx, legDy);
    blit(out, upper, leanX, topY);

    return drawOnImage(out, (c) => {
        if (mode === 'rise') {
            // Subtle raised forward hand/bracer & wind-swept hair tuft
            c.line(35 + leanX, topY + 29, 41 + leanX, topY + 22, OUTLINE, 4);
            c.line(35 + leanX, topY + 29, 40 + leanX, topY + 24, 0x8c8322, 2);
            c.rect(39 + leanX, topY + 20, 3, 3, 0xfdcb91);
            c.px(19 + leanX, topY + 13, 0x663a22);
        } else if (mode === 'apex' || mode === 'fall0' || mode === 'fall1') {
            // Subtle trailing balance arm & hair flutter
            c.line(23 + leanX, topY + 28, 18 + leanX, topY + 22, OUTLINE, 4);
            c.line(23 + leanX, topY + 28, 19 + leanX, topY + 23, 0x8c8322, 2);
            c.rect(17 + leanX, topY + 21, 3, 3, 0xfdcb91);
            c.px(19 + leanX, topY + 12, 0x663a22);
        }
    });
}

function makeClimbToya(walkNorthSheet, stepIndex) {
    const base = cleanStrayWhitePixels(cropRect(walkNorthSheet, (stepIndex % 2) * 64, 4 * 96, 64, 96));
    const aligned = alignFootExact(base, 91);
    const armLeftUp = (stepIndex === 0 || stepIndex === 1);
    const armRightUp = (stepIndex === 2 || stepIndex === 3);
    const bob = (stepIndex % 2 === 1) ? -2 : 0;

    let out = shiftFrame(aligned, 0, bob);
    out = drawOnImage(out, (c) => {
        if (armLeftUp) {
            c.line(23, 44 + bob, 21, 29 + bob, OUTLINE, 4);
            c.line(23, 44 + bob, 22, 35 + bob, 0x77721e, 2);
            c.line(22, 35 + bob, 21, 30 + bob, 0x4c2c1b, 2);
            c.rect(20, 26 + bob, 3, 3, 0xfdcb91);
            c.rect(33, 72 + bob, 7, 10, OUTLINE);
            c.rect(34, 73 + bob, 5, 8, 0x663a22);
        } else if (armRightUp) {
            c.line(40, 44 + bob, 42, 29 + bob, OUTLINE, 4);
            c.line(40, 44 + bob, 41, 35 + bob, 0x8c8322, 2);
            c.line(41, 35 + bob, 42, 30 + bob, 0x4c2c1b, 2);
            c.rect(41, 26 + bob, 3, 3, 0xfdcb91);
            c.rect(24, 72 + bob, 7, 10, OUTLINE);
            c.rect(25, 73 + bob, 5, 8, 0x663a22);
        }
    });
    return alignFootExact(out, 91);
}

function makeDodgeToya(walk2Frame, idx) {
    // Clean crouching forward dash derived from solid walk stride (zero leg slits!)
    const squashed = makeSquashedToya(walk2Frame, idx === 0 ? 5 : 7, 91);
    const shifted = shiftFrame(squashed, idx === 0 ? 2 : 4, 0);
    return drawOnImage(shifted, (c) => {
        const yOff = idx === 0 ? 0 : 3;
        c.line(4, 42 + yOff, 17, 42 + yOff, 0x99d4de, 2);
        c.line(2, 56 + yOff, 16, 56 + yOff, 0xd1f2f5, 1);
        c.line(6, 70 + yOff, 19, 70 + yOff, 0x66abbd, 2);
        c.px(15, 42 + yOff, 0xd1f2f5);
    });
}

function makeAttackToya(atkSheet, step) {
    // Source cols from row 2 (East): 0 (windup), 2 (swing start), 3 (slash peak), 5 (follow-through)
    const srcCols = [0, 2, 3, 5];
    const raw = cropRect(atkSheet, srcCols[step] * 64, 2 * 96, 64, 96);
    const scaled = scaleAndAlignCharacter(raw, 74, 91, step >= 2 ? 31 : 30);

    return drawOnImage(scaled, (c) => {
        if (step === 0) {
            c.px(44, 38, 0xfff5cf);
            c.px(45, 37, 0xf2cb6d);
        } else if (step === 1) {
            // Crisp cyan-gold crescent slash arc cleanly in front of Toya's existing blade
            for (let a = -0.75; a <= 0.45; a += 0.08) {
                const ax = Math.round(35 + Math.cos(a) * 24);
                const ay = Math.round(52 + Math.sin(a) * 20);
                c.rect(ax, ay, 3, 2, 0x99d4de);
                c.px(ax + 1, ay, 0xd1f2f5);
            }
        } else if (step === 2) {
            // Peak heroic crescent slash wave
            for (let a = -0.95; a <= 0.65; a += 0.06) {
                const ax = Math.round(34 + Math.cos(a) * 27);
                const ay = Math.round(54 + Math.sin(a) * 24);
                c.rect(ax - 1, ay - 1, 3, 3, 0x66abbd);
                c.rect(ax, ay, 2, 2, 0xd1f2f5);
                if (Math.abs(a) < 0.3) c.px(ax + 1, ay, 0xfff5cf);
            }
        } else if (step === 3) {
            c.px(56, 58, 0x99d4de);
            c.px(59, 55, 0xd1f2f5);
        }
    });
}

function makeDefeatKneelToya(idleEast) {
    // Seamless heroic kneel on one knee matching Toya's exact colors & footY=91
    const clean = hardAlpha(idleEast, 128);
    const b = getOpaqueBounds(clean);
    const upperBody = cropRect(clean, 0, b.minY, 64, 52); // includes head, tunic, and belt!
    const out = createImage(64, 96);
    blit(out, upperBody, -1, 28); // belt ends around y=79
    return drawOnImage(out, (c) => {
        // Tunic hem extension connecting cleanly to kneeling legs
        c.rect(22, 74, 17, 6, 0x4b4919);
        c.rect(24, 74, 13, 5, 0x77721e);
        c.rect(23, 78, 15, 2, 0xedbf72);
        // Back knee planted on ground (y=91)
        c.rect(19, 79, 10, 12, 0x382418);
        c.rect(20, 80, 7, 10, 0x4c2c1b);
        c.rect(20, 88, 9, 3, 0x663a22);
        // Front bent leg planted flat
        c.rect(31, 77, 10, 14, 0x4c2c1b);
        c.rect(32, 78, 8, 6, 0x663a22);
        c.rect(32, 84, 10, 7, 0x7c4729);
        // Sword planted downward as support
        c.rect(42, 60, 2, 31, 0x8c9eab);
        c.px(42, 62, 0xd8e0e6);
        c.rect(39, 59, 8, 2, 0xcc8d45);
        c.rect(42, 55, 2, 4, 0x663c22);
        c.outline(OUTLINE);
    });
}

function buildToyaPlatformerSheet() {
    const idleImg = decodePNG(path.join(rootDir, 'assets/characters/toya_idle_8dir.png'));
    const walkImg = decodePNG(path.join(rootDir, 'assets/characters/toya_walk_8dir.png'));
    const atkImg = decodePNG(path.join(rootDir, 'assets/characters/toya_actions/toya_attack_sword.png'));
    const hurtImg = decodePNG(path.join(rootDir, 'assets/characters/toya_actions/toya_hurt.png'));

    const idle0 = alignFootExact(cropRect(idleImg, 0 * 64, 6 * 96, 64, 96), 91);
    const idle1 = alignFootExact(cropRect(idleImg, 1 * 64, 6 * 96, 64, 96), 91);

    // Use the 4 cleanest solid stride frames from walk East row (cols 0, 1, 2, 5)
    const walk0 = alignFootExact(cleanStrayWhitePixels(cropRect(walkImg, 0 * 64, 6 * 96, 64, 96)), 91);
    const walk1 = alignFootExact(cleanStrayWhitePixels(cropRect(walkImg, 1 * 64, 6 * 96, 64, 96)), 91);
    const walk2 = alignFootExact(cleanStrayWhitePixels(cropRect(walkImg, 2 * 64, 6 * 96, 64, 96)), 91);
    const walk3 = alignFootExact(cleanStrayWhitePixels(cropRect(walkImg, 5 * 64, 6 * 96, 64, 96)), 91);

    // Row 1: Jump launch (6), Jump rise (7), Apex (8), Fall (9..10), Land squash (11)
    const jumpLaunch = makeSquashedToya(idle0, 5, 91);
    const jumpRise = makeAirborneToya(idle0, walk2, walk3, { mode: 'rise', liftY: -7, leanX: 2 });
    const jumpApex = makeAirborneToya(idle0, walk2, walk3, { mode: 'apex', liftY: -9, leanX: 1 });
    const fall0 = makeAirborneToya(idle0, walk2, walk3, { mode: 'fall0', liftY: -4, leanX: 0 });
    const fall1 = makeAirborneToya(idle0, walk2, walk3, { mode: 'fall1', liftY: -2, leanX: -1 });
    const landSquash = makeSquashedToya(idle0, 7, 91);

    // Row 2: Climb (12..15), Dodge roll/dash (16..17)
    const climb0 = makeClimbToya(walkImg, 0);
    const climb1 = makeClimbToya(walkImg, 1);
    const climb2 = makeClimbToya(walkImg, 2);
    const climb3 = makeClimbToya(walkImg, 3);
    const dodge0 = makeDodgeToya(walk2, 0);
    const dodge1 = makeDodgeToya(walk2, 1);

    // Row 3: Sword Attack (18..21), Hurt (22), Defeat/Kneel (23)
    const atk0 = makeAttackToya(atkImg, 0);
    const atk1 = makeAttackToya(atkImg, 1);
    const atk2 = makeAttackToya(atkImg, 2);
    const atk3 = makeAttackToya(atkImg, 3);
    const hurt0 = alignFootExact(cleanStrayWhitePixels(cropRect(hurtImg, 0 * 64, 2 * 96, 64, 96)), 91);
    const defeat0 = makeDefeatKneelToya(idle0);

    return packGridSheet([
        [idle0, idle1, walk0, walk1, walk2, walk3],
        [jumpLaunch, jumpRise, jumpApex, fall0, fall1, landSquash],
        [climb0, climb1, climb2, climb3, dodge0, dodge1],
        [atk0, atk1, atk2, atk3, hurt0, defeat0]
    ]);
}

// ============================================================================
// 2. SIDE-VIEW ENEMY SPRITESHEETS (6 frames x 1 row)
//    Frames: 0: idle, 1: walk0, 2: walk1, 3: telegraph, 4: attack, 5: hurt
// ============================================================================

function buildSlimeSideSheet() {
    const frames = [];
    const specs = [
        { rx: 8.5, ry: 6.5, cy: 16.5, dx: 0, lunge: false, tele: false, hurt: false },
        { rx: 7.5, ry: 7.5, cy: 15.5, dx: 0, lunge: false, tele: false, hurt: false },
        { rx: 9.5, ry: 5.5, cy: 17.5, dx: 0, lunge: false, tele: false, hurt: false },
        { rx: 8.0, ry: 7.0, cy: 16.0, dx: -1, lunge: false, tele: true, hurt: false },
        { rx: 9.5, ry: 6.5, cy: 16.5, dx: 2, lunge: true, tele: false, hurt: false },
        { rx: 8.5, ry: 6.0, cy: 17.0, dx: -1, lunge: false, tele: false, hurt: true }
    ];

    for (const sp of specs) {
        const c = new PxCanvas(24, 24);
        const dark = sp.hurt ? 0x5c1f1a : 0x00853a;
        const mid = sp.hurt ? 0xba4d2b : 0x11b037;
        const bright = sp.hurt ? 0xe86b6b : 0x49db32;
        const hi = sp.hurt ? 0xffb74d : 0x62e635;
        const spec = sp.hurt ? 0xfff5cf : 0xd9ff9e;

        const cx = 11 + sp.dx;
        for (let y = 4; y <= 22; y++) {
            for (let x = 2; x <= 21; x++) {
                const nx = (x + 0.5 - cx) / sp.rx;
                const ny = (y + 0.5 - sp.cy) / sp.ry;
                if (y <= sp.cy ? (nx * nx + ny * ny <= 1.0) : (Math.abs(nx) <= 1.0 && y <= 22)) {
                    const r2 = nx * nx + ny * ny;
                    let col = mid;
                    if (y >= 20 || (nx > 0.35 && r2 > 0.45)) col = dark;
                    else if (nx < 0.05 && ny < 0.25) col = bright;
                    if (nx < -0.18 && ny < -0.15 && r2 < 0.65) col = hi;
                    c.px(x, y, col);
                }
            }
        }
        if (sp.lunge) {
            c.tri(18, 13, 23, 15, 18, 19, bright);
            c.px(22, 15, spec);
        }
        c.rect(cx - 4, Math.round(sp.cy - sp.ry + 2), 2, 2, spec);
        c.px(cx - 2, Math.round(sp.cy - sp.ry + 4), spec);

        const ex = cx + 4;
        const ey = Math.round(sp.cy - 1);
        c.rect(ex - 2, ey, 2, 3, OUTLINE);
        c.rect(ex + 2, ey, 2, 3, OUTLINE);
        c.px(ex - 2, ey, sp.tele ? 0xffe37d : 0xffffff);
        c.px(ex + 2, ey, sp.tele ? 0xffe37d : 0xffffff);

        c.outline(sp.tele ? 0xf0a246 : OUTLINE);
        frames.push(alignFootExact(c.scale2x(), 45));
    }
    return packHorizontalStrip(frames);
}

function buildSpiderSideSheet() {
    const frames = [];
    for (let f = 0; f < 6; f++) {
        const c = new PxCanvas(24, 24);
        const hurt = f === 5;
        const tele = f === 3;
        const atk = f === 4;
        const bodyDark = hurt ? 0x5c1f1a : 0x15091a;
        const bodyMid = hurt ? 0x8a3122 : 0x29162c;
        const bodyHi = hurt ? 0xba4d2b : 0x5e435d;
        const mark = hurt ? 0xfff5cf : (tele ? 0xffe37d : 0xc93b3b);

        const bodyY = f === 2 ? 15 : (tele ? 12 : 14);
        const bodyX = atk ? 13 : (tele ? 9 : 11);

        // Distinct 4-leg stride without clumping
        const legPairs = f === 1
            ? [[-6, 22, -4, 15], [-2, 20, -1, 15], [3, 22, 3, 15], [7, 20, 6, 15]]
            : f === 2
                ? [[-5, 20, -4, 15], [-1, 22, -1, 15], [2, 20, 3, 15], [8, 22, 6, 15]]
                : [[-6, 22, -4, 15], [-2, 22, -1, 15], [3, 22, 3, 15], [7, 22, 6, 15]];

        for (const [fx, fy, kx, ky] of legPairs) {
            const jx = bodyX + kx;
            const jy = bodyY - 2;
            c.line(bodyX + Math.sign(kx), bodyY, jx, jy, bodyHi, 1);
            c.line(jx, jy, bodyX + fx, atk ? Math.min(22, fy - 1) : fy, bodyMid, 1);
            c.px(jx, jy, bodyHi);
        }

        // Rear abdomen (left)
        c.ellipse(bodyX - 4, bodyY - 1, 4.5, 3.8, bodyMid);
        c.ellipse(bodyX - 5, bodyY - 2, 2.5, 2.0, bodyHi);
        c.px(bodyX - 4, bodyY - 2, mark);
        c.px(bodyX - 3, bodyY - 1, mark);

        // Cephalothorax (right)
        c.ellipse(bodyX + 2, bodyY + 1, 3.3, 2.8, bodyMid);
        c.px(bodyX + 1, bodyY - 1, bodyHi);

        // Glowing eyes & sharp fangs
        c.px(bodyX + 4, bodyY, 0xe86b6b);
        c.px(bodyX + 5, bodyY + 1, 0xfff5cf);
        c.px(bodyX + 5, bodyY + 3, atk ? 0xf2ebd9 : bodyDark);
        if (atk) c.line(bodyX + 6, bodyY + 2, bodyX + 9, bodyY + 1, 0xfff5cf, 1);

        c.outline(tele ? 0xf0a246 : OUTLINE);
        frames.push(alignFootExact(c.scale2x(), 45));
    }
    return packHorizontalStrip(frames);
}

function buildSkeletonSideSheet() {
    const frames = [];
    for (let f = 0; f < 6; f++) {
        const c = new PxCanvas(48, 48);
        const hurt = f === 5;
        const tele = f === 3;
        const atk = f === 4;

        const bone = hurt ? 0xe86b6b : 0xe0d6be;
        const boneSh = hurt ? 0xba4d2b : 0xa3927a;
        const cape = hurt ? 0xc93b3b : 0x8a3122;
        const capeSh = hurt ? 0x8a3122 : 0x5c1f1a;
        const iron = hurt ? 0x8a3122 : 0x4d6070;
        const ironHi = hurt ? 0xf0a246 : 0x8c9eab;
        const eyeCol = tele ? 0xffe37d : 0x66abbd;

        const cx = atk ? 25 : (hurt ? 21 : 23);
        const bob = (f === 1 || f === 2) ? -1 : 0;

        // Tattered crimson cape
        c.tri(cx - 2, 16 + bob, cx - 10, 34 + bob, cx - 1, 32 + bob, capeSh);
        c.tri(cx - 2, 16 + bob, cx - 8, 30 + bob, cx, 28 + bob, cape);

        // Stride legs
        const stride = f === 1 ? 3 : (f === 2 ? -3 : (atk ? 4 : 0));
        c.line(cx - 1, 31 + bob, cx - 2 - stride, 38, boneSh, 2);
        c.line(cx - 2 - stride, 38, cx - 2 - stride, 44, boneSh, 2);
        c.rect(cx - 3 - stride, 44, 4, 2, boneSh);

        c.line(cx + 1, 31 + bob, cx + 2 + stride, 38, bone, 2);
        c.line(cx + 2 + stride, 38, cx + 2 + stride, 44, bone, 2);
        c.rect(cx + 1 + stride, 44, 5, 2, bone);

        // Ribcage & armor
        c.rect(cx - 3, 18 + bob, 7, 13, iron);
        c.rect(cx - 1, 20 + bob, 4, 8, boneSh);
        c.px(cx + 1, 20 + bob, bone);
        c.px(cx + 1, 23 + bob, bone);
        c.px(cx + 1, 26 + bob, bone);
        c.rect(cx - 2, 17 + bob, 6, 4, ironHi);
        c.rect(cx - 3, 29 + bob, 7, 2, 0x663c22);

        // Side-profile Skull
        c.ellipse(cx + 1, 12 + bob, 4.5, 4.5, bone);
        c.px(cx - 1, 9 + bob, 0xf2ebd9);
        c.rect(cx + 1, 14 + bob, 4, 3, boneSh);
        c.px(cx + 4, 15 + bob, bone);
        c.px(cx + 2, 15 + bob, bone);
        c.rect(cx + 3, 11 + bob, 2, 2, OUTLINE);
        c.px(cx + 4, 11 + bob, eyeCol);

        // Buckler shield
        c.ellipse(cx + 4, 24 + bob, 3.5, 4.5, 0x663c22);
        c.ellipse(cx + 4, 24 + bob, 2.0, 2.5, ironHi);

        // Broadsword
        if (tele) {
            c.line(cx - 1, 19 + bob, cx - 6, 4 + bob, 0xd8e0e6, 2);
            c.px(cx - 6, 4 + bob, 0xffe37d);
        } else if (atk) {
            c.line(cx + 4, 22, cx + 19, 22, 0xd8e0e6, 2);
            c.line(cx + 6, 21, cx + 19, 21, 0xffffff, 1);
            for (let a = -0.7; a <= 0.7; a += 0.12) {
                c.px(Math.round(cx + 11 + Math.cos(a) * 9), Math.round(22 + Math.sin(a) * 10), 0xf2cb6d);
            }
        } else {
            c.line(cx + 3, 24 + bob, cx + 12, 14 + bob, 0xb3c0c9, 2);
            c.line(cx + 4, 23 + bob, cx + 12, 14 + bob, 0xd8e0e6, 1);
        }

        c.outline(tele ? 0xf0a246 : OUTLINE);
        frames.push(alignFootExact(c.scale2x(), 91));
    }
    return packHorizontalStrip(frames);
}

function buildAncientSpiritSideSheet() {
    const frames = [];
    for (let f = 0; f < 6; f++) {
        const c = new PxCanvas(48, 48);
        const hurt = f === 5;
        const tele = f === 3;
        const atk = f === 4;

        const cloakDark = hurt ? 0x5c1f1a : 0x0c1843;
        const cloakMid = hurt ? 0x8a3122 : 0x162e60;
        const cloakHi = hurt ? 0xba4d2b : 0x26457a;
        const glow = hurt ? 0xe86b6b : (tele ? 0xffe37d : 0x25e6da);
        const glowBright = hurt ? 0xfff5cf : (tele ? 0xfff5cf : 0x5cfdf7);

        const hoverY = f === 1 ? -1 : (f === 2 ? 1 : 0);
        const cx = atk ? 25 : 23;
        const sway = f === 1 ? -2 : (f === 2 ? 2 : 0);

        // Spectral tail
        c.tri(cx - 4, 30 + hoverY, cx - 9 + sway, 41 + hoverY, cx + 2, 34 + hoverY, glow);
        c.tri(cx - 2, 32 + hoverY, cx - 5 + sway, 42 + hoverY, cx + 1, 35 + hoverY, glowBright);

        // Draped cloak + draped sleeve
        c.tri(cx, 13 + hoverY, cx - 7, 34 + hoverY, cx + 6, 33 + hoverY, cloakMid);
        c.tri(cx - 1, 14 + hoverY, cx - 7, 34 + hoverY, cx - 1, 33 + hoverY, cloakDark);
        c.line(cx + 1, 15 + hoverY, cx + 5, 31 + hoverY, cloakHi, 1);
        c.tri(cx + 1, 19 + hoverY, cx + 8, 22 + hoverY, cx + 3, 25 + hoverY, cloakHi);

        // Hooded head
        c.ellipse(cx + 1, 12 + hoverY, 5.0, 5.5, cloakMid);
        c.ellipse(cx - 1, 11 + hoverY, 3.0, 4.0, cloakHi);
        c.rect(cx + 2, 10 + hoverY, 4, 5, OUTLINE);
        c.rect(cx + 3, 11 + hoverY, 2, 2, glowBright);
        c.px(cx + 4, 13 + hoverY, glow);

        if (tele) {
            c.ellipse(cx + 11, 20 + hoverY, 3, 3, 0xf0a246);
            c.ellipse(cx + 11, 20 + hoverY, 1.5, 1.5, 0xfff5cf);
        } else if (atk) {
            c.ellipse(cx + 12, 20 + hoverY, 4, 4, glow);
            c.ellipse(cx + 12, 20 + hoverY, 2, 2, glowBright);
            c.line(cx + 6, 20 + hoverY, cx + 17, 20 + hoverY, glowBright, 1);
        } else {
            c.px(cx - 6, 18 + hoverY + (f % 2), glowBright);
            c.px(cx + 9, 25 + hoverY - (f % 2), glow);
        }

        c.outline(tele ? 0xf0a246 : OUTLINE);
        frames.push(c.scale2x());
    }
    return packHorizontalStrip(frames);
}

// ============================================================================
// 3. CAVERN TILESET (512x64, 8 seamless 64x64 tiles)
// ============================================================================

function buildCavernTileset() {
    const tiles = [];
    const stoneDark = 0x232c36;
    const stoneMid = 0x364452;
    const stoneLight = 0x4d6070;
    const stoneHi = 0x6a7e8f;
    const mossDark = 0x18291b;
    const mossMid = 0x253d23;
    const mossLight = 0x496e2d;
    const mossHi = 0x618a33;

    function fillStoneBlocks(c, startY, seedOffset, withMoss = false) {
        c.rect(0, startY, 32, 32 - startY, stoneMid);
        // Subtle weathered stone texture across blocks before mortar
        for (let y = startY; y < 32; y++) {
            for (let x = 0; x < 32; x++) {
                const n = periodicNoise2d(x, y, 32, 32, 8, 8, seedOffset + 3);
                if (n > 0.68) c.px(x, y, stoneLight);
                else if (n < 0.30) c.px(x, y, stoneDark);
            }
        }
        const rowH = 8;
        for (let r = 0; r * rowH + startY < 32; r++) {
            const by = startY + r * rowH;
            const stagger = (r % 2) * 8;
            c.rect(0, by, 32, 1, OUTLINE);
            for (let bx = 0; bx < 32; bx += 16) {
                const x = (bx + stagger) % 32;
                c.rect(x, by, 1, Math.min(rowH, 32 - by), OUTLINE);
                for (let px = 1; px < 15; px++) {
                    const wx = (x + px) % 32;
                    if (by + 1 < 32) c.px(wx, by + 1, stoneLight);
                }
                if (by + 2 < 32) c.px((x + 1) % 32, by + 2, stoneHi);
                if (by + rowH - 1 < 32) {
                    for (let px = 1; px < 15; px++) {
                        c.px((x + px) % 32, by + rowH - 1, stoneDark);
                    }
                }
                if (hash2d(bx, r, seedOffset) > 0.45 && by + 4 < 32) {
                    c.px((x + 5) % 32, by + 3, stoneDark);
                    c.px((x + 6) % 32, by + 4, stoneDark);
                    c.px((x + 11) % 32, by + 5, stoneHi);
                }
                if (withMoss && hash2d(bx + 7, r, seedOffset + 9) > 0.35 && by + 3 < 32) {
                    c.rect((x + 2) % 32, by + 1, 4, 2, mossMid);
                    c.px((x + 3) % 32, by + 1, mossLight);
                    c.px((x + 4) % 32, by + 3, mossDark);
                }
            }
        }
    }

    // 0: Cavern floor top
    {
        const c = new PxCanvas(32, 32);
        fillStoneBlocks(c, 7, 11, true);
        c.rect(0, 0, 32, 1, OUTLINE);
        c.rect(0, 1, 32, 2, mossHi);
        c.rect(0, 3, 32, 2, mossLight);
        c.rect(0, 5, 32, 2, mossMid);
        c.rect(0, 7, 32, 1, OUTLINE);
        for (let x = 0; x < 32; x++) {
            const drop = Math.floor(hash2d(x, 0, 17) * 3);
            if (drop > 0) c.rect(x, 6, 1, drop + 1, mossDark);
            if (x % 5 === 1) c.px(x, 1, 0x7ea63b);
        }
        tiles.push(c.scale2x());
    }

    // 1: Stone brick wall
    {
        const c = new PxCanvas(32, 32);
        fillStoneBlocks(c, 0, 23, false);
        tiles.push(c.scale2x());
    }

    // 2: Mossy stone
    {
        const c = new PxCanvas(32, 32);
        fillStoneBlocks(c, 0, 31, true);
        for (let x = 2; x < 32; x += 6) {
            const len = 4 + Math.floor(hash2d(x, 3, 41) * 8);
            c.rect(x, 0, 2, len, mossMid);
            c.px(x, 1, mossLight);
            c.px(x + 1, len, mossDark);
        }
        c.px(7, 14, 0x45859c);
        c.px(23, 24, 0x66abbd);
        tiles.push(c.scale2x());
    }

    // 3: Wooden bridge plank / one-way
    {
        const c = new PxCanvas(32, 32);
        c.rect(0, 0, 32, 2, OUTLINE);
        c.rect(0, 2, 32, 6, 0xcc8d45);
        c.rect(0, 8, 32, 14, 0x87522c);
        c.rect(0, 22, 32, 7, 0x663c22);
        c.rect(0, 29, 32, 3, OUTLINE);
        for (let x = 0; x < 32; x++) {
            if (x % 7 === 0) c.px(x, 4, 0xe3ad54);
            if (x % 5 === 2) c.rect(x, 11, 3, 2, 0x663c22);
            if (x % 9 === 4) c.rect(x, 17, 4, 2, 0xab6e38);
        }
        for (const bx of [4, 24]) {
            c.rect(bx, 1, 4, 29, OUTLINE);
            c.rect(bx + 1, 2, 2, 27, stoneLight);
            c.px(bx + 1, 5, 0xd8e0e6);
            c.px(bx + 1, 24, 0xd8e0e6);
        }
        tiles.push(c.scale2x());
    }

    // 4: Carved stone column
    {
        const c = new PxCanvas(32, 32);
        c.rect(4, 0, 24, 32, OUTLINE);
        c.rect(6, 0, 20, 32, stoneMid);
        c.rect(6, 0, 4, 32, stoneHi);
        c.rect(10, 0, 2, 32, stoneDark);
        c.rect(14, 0, 4, 32, stoneLight);
        c.rect(18, 0, 2, 32, stoneDark);
        c.rect(22, 0, 4, 32, stoneDark);
        c.rect(4, 12, 24, 7, OUTLINE);
        c.rect(5, 13, 22, 5, stoneLight);
        c.rect(10, 15, 12, 1, 0x66abbd);
        tiles.push(c.scale2x());
    }

    // 5: Cavern ceiling (organic irregular stalactite rock teeth)
    {
        const c = new PxCanvas(32, 32);
        fillStoneBlocks(c, 0, 53, false);
        c.rect(0, 20, 32, 12, 0, 0);
        const heights = [6, 9, 11, 8, 5, 4, 7, 10, 12, 9, 6, 4, 5, 8, 10, 7, 5, 4, 6, 9, 11, 10, 7, 4, 5, 8, 11, 9, 6, 4, 5, 6];
        for (let x = 0; x < 32; x++) {
            const tooth = 18 + heights[x];
            for (let y = 18; y < tooth; y++) {
                c.px(x, y, y >= tooth - 1 ? OUTLINE : (x % 4 === 0 ? stoneLight : (x % 3 === 0 ? stoneDark : stoneMid)));
            }
        }
        tiles.push(c.scale2x());
    }

    // 6: Deep underground fill
    {
        const c = new PxCanvas(32, 32);
        c.fill(OUTLINE);
        for (let y = 0; y < 32; y++) {
            for (let x = 0; x < 32; x++) {
                const n = periodicNoise2d(x, y, 32, 32, 4, 4, 71);
                if (n > 0.62) c.px(x, y, stoneDark);
                else if (n > 0.45) c.px(x, y, 0x261d21);
                if (hash2d(x, y, 79) > 0.96) c.px(x, y, stoneMid);
            }
        }
        tiles.push(c.scale2x());
    }

    // 7: Runic engraved wall (diamond sanctuary sigil)
    {
        const c = new PxCanvas(32, 32);
        fillStoneBlocks(c, 0, 91, false);
        c.rect(5, 5, 22, 22, OUTLINE);
        c.rect(6, 6, 20, 20, stoneDark);
        c.rect(7, 7, 18, 18, stoneMid);
        // Diamond outline + vertical sanctuary conduit
        c.line(16, 9, 22, 15, 0x45859c, 1);
        c.line(22, 15, 16, 21, 0x45859c, 1);
        c.line(16, 21, 10, 15, 0x45859c, 1);
        c.line(10, 15, 16, 9, 0x45859c, 1);
        c.line(16, 8, 16, 23, 0x66abbd, 1);
        c.rect(15, 14, 2, 3, 0xd1f2f5);
        c.px(15, 10, 0xf2cb6d);
        tiles.push(c.scale2x());
    }

    return packHorizontalStrip(tiles);
}

// ============================================================================
// 4. PLATFORMER PROPS & MECHANISMS
// ============================================================================

function buildMovingPlatform() {
    const c = new PxCanvas(64, 16);
    c.rect(2, 1, 60, 14, 0x364452);
    c.rect(1, 3, 62, 10, 0x364452);
    c.rect(3, 1, 58, 3, 0x8c9eab);
    c.rect(2, 4, 60, 2, 0x4d6070);
    c.rect(3, 11, 58, 3, 0x87522c);
    c.rect(4, 12, 56, 1, 0xcc8d45);
    for (let x = 6; x < 60; x += 12) c.px(x, 12, 0xf2cb6d);
    c.rect(14, 7, 36, 2, 0x30647d);
    c.rect(18, 7, 28, 1, 0x99d4de);
    c.rect(29, 6, 6, 3, 0xd1f2f5);
    c.outline(OUTLINE);
    return c.scale2x();
}

function buildLadder64() {
    const c = new PxCanvas(32, 32);
    c.rect(7, 0, 3, 32, 0x663c22);
    c.rect(7, 0, 1, 32, 0xab6e38);
    c.rect(22, 0, 3, 32, 0x663c22);
    c.rect(22, 0, 1, 32, 0xab6e38);
    for (const ry of [3, 11, 19, 27]) {
        c.rect(10, ry, 12, 3, 0x87522c);
        c.rect(10, ry, 12, 1, 0xcc8d45);
        c.rect(10, ry + 2, 12, 1, 0x472919);
        c.rect(7, ry, 3, 3, 0x4d6070);
        c.px(8, ry + 1, 0xb3c0c9);
        c.rect(22, ry, 3, 3, 0x4d6070);
        c.px(23, ry + 1, 0xb3c0c9);
    }
    c.outline(OUTLINE);
    return c.scale2x();
}

function buildChainTile() {
    const c = new PxCanvas(16, 32);
    for (let y = 0; y < 32; y += 8) {
        c.rect(5, y, 6, 6, 0x364452);
        c.rect(7, y + 1, 2, 4, 0, 0);
        c.px(5, y + 1, 0x8c9eab);
        c.px(6, y, 0xb3c0c9);
        c.rect(7, y + 5, 2, 4, 0x4d6070);
        c.px(7, y + 6, 0xb3c0c9);
    }
    c.outline(OUTLINE);
    return c.scale2x();
}

function buildSpikesSheet() {
    const frames = [];
    for (let f = 0; f < 3; f++) {
        const c = new PxCanvas(32, 16);
        c.rect(2, 12, 28, 3, 0x364452);
        c.rect(3, 12, 26, 1, 0x6a7e8f);
        c.px(4, 13, 0xb3c0c9);
        c.px(27, 13, 0xb3c0c9);

        if (f === 1) {
            for (const sx of [5, 11, 17, 23]) {
                c.rect(sx, 10, 4, 2, 0xf0a246);
                c.tri(sx, 11, sx + 2, 8, sx + 4, 11, 0xfff5cf);
            }
        } else if (f === 2) {
            for (const sx of [4, 10, 16, 22]) {
                c.tri(sx, 12, sx + 2.5, 3, sx + 5, 12, 0x6a7e8f);
                c.tri(sx + 1, 12, sx + 2.5, 4, sx + 2.5, 12, 0xd8e0e6);
                c.px(sx + 2, 3, 0xffffff);
            }
        }
        c.outline(OUTLINE);
        frames.push(c.scale2x());
    }
    return packHorizontalStrip(frames);
}

function buildLeverSheet() {
    const frames = [];
    for (let f = 0; f < 2; f++) {
        const c = new PxCanvas(32, 32);
        c.rect(7, 25, 18, 6, 0x364452);
        c.rect(8, 25, 16, 2, 0x6a7e8f);
        c.rect(10, 21, 12, 4, 0x4d6070);
        c.rect(14, 27, 4, 2, f === 1 ? 0x99d4de : 0x8a3122);
        if (f === 1) c.px(15, 27, 0xd1f2f5);

        const tipX = f === 0 ? 7 : 24;
        const tipY = 8;
        c.line(16, 21, tipX, tipY, 0x87522c, 2);
        c.line(15, 21, tipX - 1, tipY, 0xcc8d45, 1);
        c.ellipse(tipX, tipY, 3, 3, f === 1 ? 0x45859c : 0xdb7435);
        c.ellipse(tipX - 1, tipY - 1, 1.5, 1.5, f === 1 ? 0xd1f2f5 : 0xfae396);

        c.outline(OUTLINE);
        frames.push(c.scale2x());
    }
    return packHorizontalStrip(frames);
}

function buildLockedDoorSheet() {
    const frames = [];
    for (let f = 0; f < 2; f++) {
        const c = new PxCanvas(32, 64);
        c.rect(2, 10, 28, 54, 0x364452);
        c.rect(4, 6, 24, 6, 0x364452);
        c.rect(7, 3, 18, 4, 0x4d6070);
        // Stone block detail lines on arch
        c.rect(3, 18, 4, 1, 0x232c36);
        c.rect(25, 30, 4, 1, 0x232c36);
        c.rect(3, 44, 4, 1, 0x232c36);

        if (f === 0) {
            c.rect(6, 12, 20, 52, 0x232c36);
            c.rect(7, 13, 18, 50, 0x364452);
            c.rect(6, 22, 20, 4, 0x4d6070);
            c.rect(6, 46, 20, 4, 0x4d6070);
            c.px(8, 23, 0xb3c0c9);
            c.px(23, 23, 0xb3c0c9);
            c.px(8, 47, 0xb3c0c9);
            c.px(23, 47, 0xb3c0c9);
            c.ellipse(16, 35, 5, 7, 0x30647d);
            c.ellipse(16, 35, 3, 5, 0x66abbd);
            c.rect(15, 31, 2, 8, 0xd1f2f5);
            c.rect(13, 34, 6, 2, 0xd1f2f5);
        } else {
            c.rect(7, 14, 18, 50, 0, 0);
            c.rect(2, 10, 5, 54, 0x4d6070);
            c.rect(25, 10, 5, 54, 0x232c36);
            c.rect(14, 6, 4, 4, 0x8ae645);
            c.px(15, 7, 0xd1f2f5);
        }
        c.outline(OUTLINE);
        frames.push(c.scale2x());
    }
    return packHorizontalStrip(frames);
}

function buildCheckpointBrazierSheet() {
    const frames = [];
    for (let f = 0; f < 3; f++) {
        const c = new PxCanvas(32, 32);
        c.rect(8, 25, 16, 6, 0x364452);
        c.rect(9, 25, 14, 2, 0x6a7e8f);
        c.rect(11, 21, 10, 4, 0x4d6070);
        c.rect(6, 16, 20, 5, 0x87522c);
        c.rect(8, 17, 16, 2, 0xcc8d45);
        c.rect(9, 15, 14, 2, 0x261d21);

        if (f === 0) {
            c.px(13, 15, 0x5c1f1a);
            c.px(17, 15, 0x8a3122);
        } else {
            const sway = f === 1 ? -1 : 1;
            c.tri(9, 16, 16 + sway, 4, 23, 16, 0xba4d2b);
            c.tri(11, 16, 16 + sway, 7, 21, 16, 0xf0a246);
            c.tri(13, 16, 16, 10, 19, 16, 0xf2cb6d);
            c.rect(15, 12, 2, 4, 0xfff5cf);
            c.px(12 + sway, 5, 0xffe37d);
            c.px(20 - sway, 7, 0xf0a246);
        }
        c.outline(OUTLINE);
        frames.push(c.scale2x());
    }
    return packHorizontalStrip(frames);
}

function buildCrystalCluster() {
    const c = new PxCanvas(24, 24);
    c.ellipse(12, 20, 8, 3, 0x364452);
    c.rect(6, 18, 4, 2, 0x355429);
    c.tri(5, 19, 7, 9, 10, 19, 0x30647d);
    c.tri(6, 19, 7, 10, 8, 19, 0x66abbd);
    c.tri(9, 19, 12, 3, 16, 19, 0x45859c);
    c.tri(10, 19, 12, 4, 13, 19, 0x99d4de);
    c.line(11, 7, 11, 15, 0xd1f2f5, 1);
    c.tri(14, 19, 17, 8, 19, 19, 0x30647d);
    c.tri(15, 19, 17, 9, 17, 19, 0x99d4de);
    c.outline(OUTLINE);
    return c.scale2x();
}

function buildLadderHatch(isUp = false) {
    const c = new PxCanvas(32, 32);
    c.rect(4, 3, 24, 26, 0x364452);
    c.rect(3, 4, 26, 24, 0x364452);
    c.rect(4, 3, 24, 3, 0x8c9eab);
    c.rect(3, 4, 3, 24, 0x6a7e8f);

    c.rect(7, 7, 18, 18, isUp ? 0x193042 : 0x100c14);
    if (isUp) {
        c.rect(9, 9, 14, 14, 0x23485e);
        c.rect(11, 11, 10, 10, 0x45859c);
    }

    c.rect(5, 6, 3, 3, 0x4d6070);
    c.rect(5, 22, 3, 3, 0x4d6070);

    c.rect(10, 8, 2, 16, 0x663c22);
    c.rect(20, 8, 2, 16, 0x663c22);
    for (let i = 0; i < 4; i++) {
        const sy = 10 + i * 4;
        const shade = isUp
            ? (i === 0 ? 0xd1f2f5 : 0xcc8d45)
            : (i < 2 ? 0xab6e38 : 0x663c22);
        c.rect(12, sy, 8, 2, shade);
    }
    c.outline(OUTLINE);
    return c.scale2x();
}

function buildExitPortal() {
    const c = new PxCanvas(32, 40);
    c.rect(3, 8, 26, 31, 0x364452);
    c.rect(5, 4, 22, 6, 0x4d6070);
    c.rect(9, 2, 14, 3, 0x6a7e8f);
    c.rect(4, 16, 3, 1, 0x232c36);
    c.rect(25, 24, 3, 1, 0x232c36);
    c.rect(8, 10, 16, 29, 0x193042);
    c.rect(10, 12, 12, 27, 0x30647d);
    c.rect(12, 14, 8, 25, 0x66abbd);
    c.ellipse(16, 20, 4, 5, 0xd1f2f5);
    c.px(16, 19, 0xffe37d);
    c.rect(11, 16, 2, 23, 0x663c22);
    c.rect(19, 16, 2, 23, 0x663c22);
    for (let y = 19; y <= 35; y += 5) c.rect(13, y, 6, 2, 0xcc8d45);
    c.outline(OUTLINE);
    return c.scale2x();
}

// ============================================================================
// 5. 3 MULTI-LAYER CAVERN PARALLAX BACKGROUNDS (800x600, seamless horizontally)
// ============================================================================

function buildParallaxFar() {
    const w = 400;
    const h = 300;
    const c = new PxCanvas(w, h);

    // 1. Opaque deep subterranean gradient bands
    for (let y = 0; y < h; y++) {
        let col = 0x0b0a14;
        if (y > 235) col = 0x17223a;
        else if (y > 175) col = 0x131b30;
        else if (y > 110) col = 0x101526;
        else if (y > 55) col = 0x0d101e;
        c.rect(0, y, w, 1, col);
    }

    // 2. Distant vaulted cavern ridge + ceiling silhouette
    for (let x = 0; x < w; x++) {
        const ang = (x / w) * Math.PI * 2;
        const ceilH = 32 + Math.round(Math.sin(ang * 2) * 12 + Math.cos(ang * 5) * 6);
        c.rect(x, 0, 1, ceilH, 0x14182b);
        const ridgeY = 212 + Math.round(Math.sin(ang * 3 + 0.8) * 18 + Math.cos(ang * 7) * 8);
        c.rect(x, ridgeY, 1, h - ridgeY, 0x151a2e);
    }

    // 3. Distant vaulted sanctuary stone arches spanning horizontally
    for (const px of [50, 180, 310]) {
        c.rect(px, 40, 22, 260, 0x182038);
        c.rect(px + 2, 40, 4, 260, 0x202a47);
        c.rect(px - 6, 48, 34, 8, 0x1e2640);
        // Vaulted stone arch ribs curving upward in center between columns (130px span)
        for (let dx = 0; dx < 130; dx++) {
            const u = (dx / 130) * 2 - 1;
            const archY = Math.round(32 + u * u * 36);
            c.rect((px + 16 + dx) % w, 0, 1, archY, 0x14182b);
            c.rect((px + 16 + dx) % w, archY - 6, 1, 6, 0x1a223b);
            c.px((px + 16 + dx) % w, archY, 0x232e4d);
        }
    }

    // 4. Distant bioluminescent crystal veins & spores
    for (let i = 0; i < 34; i++) {
        const sx = Math.floor(hash2d(i, 1, 101) * w);
        const sy = 55 + Math.floor(hash2d(i, 2, 103) * 190);
        c.px(sx, sy, i % 3 === 0 ? 0x66abbd : 0x30647d);
        if (i % 4 === 0) {
            c.px((sx + 1) % w, sy, 0x99d4de);
            c.px(sx, sy - 1, 0x23485e);
        }
    }

    return c.scale2x();
}

function buildParallaxMid() {
    const w = 400;
    const h = 300;
    const c = new PxCanvas(w, h);

    const wrapRect = (rx, ry, rw, rh, hex) => {
        for (let yy = Math.floor(ry); yy < Math.floor(ry + rh); yy++) {
            if (yy < 0 || yy >= h) continue;
            for (let xx = Math.floor(rx); xx < Math.floor(rx + rw); xx++) {
                c.px(((xx % w) + w) % w, yy, hex);
            }
        }
    };

    // 1. Mid-ground cavern roof & organic stepped stalactites
    for (let x = 0; x < w; x++) {
        const ang = (x / w) * Math.PI * 2;
        const rim = 16 + Math.round(Math.sin(ang * 4) * 7 + Math.cos(ang * 9) * 4);
        c.rect(x, 0, 1, rim, 0x1e2436);
    }
    for (const [sx, sh] of [[28, 52], [96, 40], [164, 58], [244, 48], [316, 56], [376, 42]]) {
        for (let dy = 0; dy < sh; dy++) {
            const t = dy / sh;
            const halfW = Math.max(1, Math.round((1 - t) * (9 + Math.sin(dy * 0.4) * 1.5)));
            wrapRect(sx - halfW, 10 + dy, halfW * 2, 1, 0x232c36);
            wrapRect(sx - halfW, 10 + dy, Math.max(1, Math.floor(halfW * 0.5)), 1, 0x364452);
        }
    }

    // 2. Full-height carved sanctuary columns with stepped bases & arch lintels
    for (const px of [120, 280]) {
        wrapRect(px, 14, 24, 286, 0x232c36);
        wrapRect(px + 2, 14, 5, 286, 0x364452);
        wrapRect(px - 6, 38, 36, 8, 0x364452);
        wrapRect(px - 8, 280, 40, 20, 0x1f2633);
        wrapRect(px - 4, 276, 32, 6, 0x2d384a);
        // Cyan rune slot
        wrapRect(px + 10, 124, 4, 18, 0x30647d);
        wrapRect(px + 11, 127, 2, 12, 0x66abbd);
    }

    // 3. Chasm stalagmites with cyan crystal clusters
    for (const [bx, bh] of [[42, 46], [198, 54], [348, 44]]) {
        for (let dy = 0; dy < bh; dy++) {
            const halfW = Math.max(1, Math.round((dy / bh) * 14));
            wrapRect(bx - halfW, h - bh + dy, halfW * 2, 1, 0x1f2633);
            wrapRect(bx - halfW, h - bh + dy, Math.max(1, Math.floor(halfW * 0.5)), 1, 0x2d384a);
        }
        wrapRect(bx + 2, h - 18, 3, 10, 0x45859c);
        wrapRect(bx + 2, h - 17, 1, 6, 0x99d4de);
    }

    return c.scale2x();
}

function buildParallaxNear() {
    const w = 400;
    const h = 300;
    const c = new PxCanvas(w, h);

    const wrapRect = (rx, ry, rw, rh, hex) => {
        for (let yy = Math.floor(ry); yy < Math.floor(ry + rh); yy++) {
            if (yy < 0 || yy >= h) continue;
            for (let xx = Math.floor(rx); xx < Math.floor(rx + rw); xx++) {
                c.px(((xx % w) + w) % w, yy, hex);
            }
        }
    };

    // 1. Hanging iron chains
    for (const [cx, clen] of [[68, 92], [216, 76], [344, 104]]) {
        for (let y = 0; y < clen; y += 6) {
            wrapRect(cx, y, 4, 4, OUTLINE);
            wrapRect(cx + 1, y + 1, 2, 2, 0, 0);
            wrapRect(cx, y + 1, 1, 2, 0x364452);
            wrapRect(cx + 1, y + 4, 2, 2, 0x232c36);
        }
    }

    // 2. Hanging cavern vines & dark emerald foliage
    for (const [vx, vlen] of [[32, 70], [148, 56], [268, 74], [386, 60]]) {
        for (let y = 0; y < vlen; y++) {
            const sway = Math.round(Math.sin(y * 0.15) * 2);
            wrapRect(vx + sway, y, 2, 1, 0x18291b);
            if (y % 8 === 3) {
                wrapRect(vx + sway - 3, y, 5, 2, 0x253d23);
                wrapRect(vx + sway + 1, y + 2, 4, 2, 0x355429);
            }
        }
    }

    // 3. Foreground ceiling & bottom rocky crags
    for (let x = 0; x < w; x++) {
        const ang = (x / w) * Math.PI * 2;
        const topTip = 8 + Math.round(Math.max(0, Math.sin(ang * 3) * 10 + Math.cos(ang * 7) * 3));
        c.rect(x, 0, 1, topTip, OUTLINE);
        const botTip = 10 + Math.round(Math.max(0, Math.cos(ang * 2 + 1) * 14 + Math.sin(ang * 5) * 3));
        c.rect(x, h - botTip, 1, botTip, OUTLINE);
        if (botTip > 14) c.rect(x, h - botTip, 1, 2, 0x232c36);
    }

    return c.scale2x();
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

function run() {
    const outChars = path.join(rootDir, 'assets/characters');
    const outTiles = path.join(rootDir, 'assets/tilesets');
    const outPlat = path.join(rootDir, 'assets/platformer');
    fs.mkdirSync(outChars, { recursive: true });
    fs.mkdirSync(outTiles, { recursive: true });
    fs.mkdirSync(outPlat, { recursive: true });

    const outputs = [
        ['assets/characters/toya_platformer_sheet.png', buildToyaPlatformerSheet()],
        ['assets/platformer/enemy_slime_side_sheet.png', buildSlimeSideSheet()],
        ['assets/platformer/enemy_spider_side_sheet.png', buildSpiderSideSheet()],
        ['assets/platformer/enemy_skeleton_side_sheet.png', buildSkeletonSideSheet()],
        ['assets/platformer/enemy_ancient_spirit_side_sheet.png', buildAncientSpiritSideSheet()],
        ['assets/tilesets/platformer_cavern_64.png', buildCavernTileset()],
        ['assets/platformer/moving_platform.png', buildMovingPlatform()],
        ['assets/platformer/ladder_64.png', buildLadder64()],
        ['assets/platformer/chain_tile.png', buildChainTile()],
        ['assets/platformer/spikes_sheet.png', buildSpikesSheet()],
        ['assets/platformer/lever_sheet.png', buildLeverSheet()],
        ['assets/platformer/locked_door_sheet.png', buildLockedDoorSheet()],
        ['assets/platformer/checkpoint_brazier_sheet.png', buildCheckpointBrazierSheet()],
        ['assets/platformer/crystal_cluster.png', buildCrystalCluster()],
        ['assets/platformer/ladder_hatch_down.png', buildLadderHatch(false)],
        ['assets/platformer/ladder_hatch_up.png', buildLadderHatch(true)],
        ['assets/platformer/exit_portal.png', buildExitPortal()],
        ['assets/platformer/bg_cavern_far.png', buildParallaxFar()],
        ['assets/platformer/bg_cavern_mid.png', buildParallaxMid()],
        ['assets/platformer/bg_cavern_near.png', buildParallaxNear()]
    ];

    for (const [relPath, img] of outputs) {
        const fullPath = path.join(rootDir, relPath);
        writePNG(fullPath, img);
        console.log(`[SpriteKiln Platformer] Wrote ${relPath} (${img.width}x${img.height})`);
    }
    console.log(`[SpriteKiln Platformer] Generated ${outputs.length} assets successfully.`);
}

if (require.main === module) {
    run();
}

module.exports = { run };
