/**
 * scripts/v3_chars/animate_sprite_hd.js
 * Zero-flicker 2D Pixel-Art Skeletal Part Animator + HD Weapon/Tool/Spell/Equipment Compositor.
 * Preserves 100% of ComfyUI-SpriteKiln's rich hand-pixelated faces, hair locks & outfits across frames
 * while producing fluid 4-to-8 frame animations and crisp 1x1 HD weapons, tools & spell effects.
 */

const fs = require('fs');
const path = require('path');
const {
    RAMPS,
    HDPx,
    createImage,
    writePNG,
    decodePNG,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet
} = require('./pixel_rig_hd');
const { getOpaqueBounds } = require('../spritekiln/png_utils');

const FW = 64, FH = 96, FOOT_Y = 91;

/**
 * Articulates a 64x96 SpriteKiln character frame without distorting facial or clothing pixel clusters.
 */
function articulateHumanoid(baseImg, dir, pose = {}) {
    const b = getOpaqueBounds(baseImg);
    if (!b) return createImage(FW, FH);

    const out = createImage(FW, FH);
    const w = baseImg.width, h = baseImg.height;
    const midX = Math.round((b.minX + b.maxX) / 2);
    const charH = b.maxY - b.minY + 1;
    const neckY = b.minY + Math.round(charH * 0.39);
    const hipY  = b.maxY - Math.round(charH * 0.25);
    const armBand = Math.max(5, Math.round((b.maxX - b.minX + 1) * 0.22));

    const headBob = pose.headBob || 0;
    const bodyBob = pose.bodyBob || 0;
    const leanX   = pose.leanX || 0;
    const crouch  = pose.crouch || 0;
    const liftL   = pose.liftL || 0;
    const liftR   = pose.liftR || 0;
    const stride  = pose.stride || 0;
    const armL    = pose.armL || 0;
    const armR    = pose.armR || 0;
    const tintHit = Boolean(pose.hurtTint);
    const afterimage = Boolean(pose.afterimage);

    const isSide = (dir === 'E' || dir === 'W' || dir === 'SE' || dir === 'SW' || dir === 'NE' || dir === 'NW');
    const faceSign = (dir === 'W' || dir === 'SW' || dir === 'NW') ? -1 : (dir === 'E' || dir === 'SE' || dir === 'NE') ? 1 : 0;

    if (afterimage) {
        const gxOff = -faceSign * 5 || -4;
        for (let y = b.minY; y <= b.maxY; y++) {
            for (let x = b.minX; x <= b.maxX; x++) {
                const si = (y * w + x) * 4;
                if (baseImg.data[si + 3] === 0 || ((x + y) & 1) !== 0) continue;
                const dx = x + gxOff, dy = y;
                if (dx >= 0 && dx < w && dy >= 0 && dy <= FOOT_Y) {
                    const di = (dy * w + dx) * 4;
                    out.data[di] = 130; out.data[di + 1] = 215; out.data[di + 2] = 235; out.data[di + 3] = 255;
                }
            }
        }
    }

    const copyPixel = (sx, sy, dx, dy) => {
        if (dx < 0 || dx >= w || dy < 0 || dy > FOOT_Y) return;
        const si = (sy * w + sx) * 4;
        if (baseImg.data[si + 3] === 0) return;
        const di = (dy * w + dx) * 4;
        if (tintHit) {
            out.data[di]     = Math.min(255, Math.round(baseImg.data[si] * 0.65 + 110));
            out.data[di + 1] = Math.round(baseImg.data[si + 1] * 0.45);
            out.data[di + 2] = Math.round(baseImg.data[si + 2] * 0.45);
        } else {
            out.data[di]     = baseImg.data[si];
            out.data[di + 1] = baseImg.data[si + 1];
            out.data[di + 2] = baseImg.data[si + 2];
        }
        out.data[di + 3] = 255;
    };

    // Pass 1: Legs & Boots (y > hipY) — stance foot locked strictly at FOOT_Y!
    for (let y = hipY + 1; y <= b.maxY; y++) {
        const legT = (y - hipY) / Math.max(1, b.maxY - hipY);
        for (let x = b.minX; x <= b.maxX; x++) {
            const isLeftHalf = x < midX;
            const lift = isLeftHalf ? liftL : liftR;
            const legStride = isSide
                ? Math.round((isLeftHalf ? -stride : stride) * legT)
                : 0;
            const dy = Math.min(FOOT_Y, y - Math.round(lift * legT));
            const dx = x + legStride;
            copyPixel(x, y, dx, dy);
        }
    }

    // Pass 2: Core Torso & Capelet (extends +2px into hip & neck underlap so bobbing never creates 1px slits!)
    for (let y = Math.max(b.minY, neckY - 2); y <= Math.min(b.maxY, hipY + 2); y++) {
        for (let x = b.minX; x <= b.maxX; x++) {
            const isLeftArm  = x < b.minX + armBand && y > neckY + 3 && y <= hipY;
            const isRightArm = x > b.maxX - armBand && y > neckY + 3 && y <= hipY;
            if (isLeftArm || isRightArm) continue;
            const dx = x + Math.round(leanX * 0.7);
            const dy = Math.min(FOOT_Y - 4, y + bodyBob + crouch);
            copyPixel(x, y, dx, dy);
            if (bodyBob + crouch < 0 && y >= hipY) {
                copyPixel(x, y, dx, Math.min(FOOT_Y - 3, y));
            }
        }
    }

    // Pass 3: Articulated Left & Right Arms
    for (let y = neckY + 3; y <= hipY + 2; y++) {
        for (let x = b.minX; x <= b.maxX; x++) {
            const isLeftArm  = x < b.minX + armBand && y <= hipY;
            const isRightArm = x > b.maxX - armBand && y <= hipY;
            if (!isLeftArm && !isRightArm) continue;
            const swingY = isLeftArm ? armL : armR;
            const swingX = isSide ? Math.round((isLeftArm ? -armL : -armR) * 0.5) : 0;
            const dx = x + Math.round(leanX * 0.7) + swingX;
            const dy = Math.min(FOOT_Y - 4, y + bodyBob + crouch + swingY);
            copyPixel(x, y, dx, dy);
        }
    }

    // Pass 4: Head & Hair (y <= neckY)
    for (let y = b.minY; y <= neckY; y++) {
        for (let x = b.minX; x <= b.maxX; x++) {
            const dx = x + leanX;
            const dy = y + headBob + crouch;
            copyPixel(x, y, dx, dy);
        }
    }

    // Pass 5: Close any stray 1px horizontal internal articulation slit (never affects silhouette edges)
    const snap = new Uint8Array(out.data);
    for (let y = Math.max(1, b.minY); y < Math.min(FOOT_Y, b.maxY); y++) {
        for (let x = Math.max(1, b.minX); x < w - 1; x++) {
            const idx = (y * w + x) * 4;
            if (snap[idx + 3] !== 0) continue;
            const up = ((y - 1) * w + x) * 4;
            const dn = ((y + 1) * w + x) * 4;
            if (snap[up + 3] === 255 && snap[dn + 3] === 255) {
                out.data[idx]     = snap[up];
                out.data[idx + 1] = snap[up + 1];
                out.data[idx + 2] = snap[up + 2];
                out.data[idx + 3] = 255;
            }
        }
    }

    return out;
}

/**
 * Draws crisp 1x1 HD pixel-art weapons, tools, smear arcs & arcane VFX onto an articulated frame!
 */
function overlayActionVFX(frameImg, dir, kind, stepIdx, totalSteps) {
    if (dir === 'W') {
        const flippedBase = flipHorizontal(frameImg);
        const drawn = overlayActionVFX(flippedBase, 'E', kind, stepIdx, totalSteps);
        return flipHorizontal(drawn);
    }

    const px = new HDPx(FW, FH);
    px.img.data.set(frameImg.data);

    const hx = dir === 'E' ? 40 : dir === 'N' ? 42 : 42;
    const hy = dir === 'N' ? 56 : 60;

    if (kind === 'sword_light') {
        if (stepIdx === 0 || stepIdx === 1) {
            const raise = stepIdx === 1 ? -16 : -10;
            px.capsule(hx - 2, hy - 2, 1.4, hx + 8, hy + raise - 12, 0.9, RAMPS.STEEL);
            px.line(hx - 4, hy - 1, hx + 2, hy - 5, RAMPS.GOLD[1]);
        } else if (stepIdx === 2 || stepIdx === 3) {
            const ext = stepIdx === 2 ? 18 : 16;
            const tipY = dir === 'S' ? hy + 12 : dir === 'N' ? hy - 16 : hy + 1;
            px.capsule(hx, hy, 1.6, hx + (dir === 'S' ? 8 : ext), tipY, 0.8, RAMPS.STEEL);
            px.line(hx - 1, hy - 3, hx - 1, hy + 3, RAMPS.GOLD[1]);
            if (stepIdx === 2) {
                for (let a = -0.9; a <= 0.7; a += 0.08) {
                    const sx = hx + Math.cos(a) * 18;
                    const sy = hy + Math.sin(a) * 14;
                    px.px(sx, sy, a > 0.1 ? 0xffffff : RAMPS.GOLD[0]);
                    px.px(sx - 1, sy, RAMPS.AZURE[0]);
                }
            }
        } else if (stepIdx === 4) {
            px.capsule(hx - 1, hy + 2, 1.4, hx + 10, hy + 13, 0.8, RAMPS.STEEL);
            px.line(hx - 2, hy + 1, hx + 2, hy + 4, RAMPS.GOLD[2]);
        }
    } else if (kind === 'sword_heavy') {
        if (stepIdx <= 2) {
            const ang = -14 - stepIdx * 4;
            px.capsule(hx - 6, hy - 4, 2.0, hx - 14, hy + ang, 1.3, RAMPS.STEEL);
            px.rect(hx - 8, hy - 5, 6, 2, RAMPS.GOLD[1]);
            if (stepIdx === 2) {
                px.px(hx - 14, hy + ang - 1, 0xffffff);
                px.px(hx - 15, hy + ang, RAMPS.GOLD[0]);
            }
        } else if (stepIdx >= 3 && stepIdx <= 5) {
            const reach = 20;
            const sy = stepIdx === 3 ? hy - 4 : hy + 8;
            px.capsule(hx - 2, hy, 2.2, hx + reach, sy, 1.4, RAMPS.STEEL);
            px.rect(hx - 3, hy - 3, 3, 6, RAMPS.GOLD[1]);
            if (stepIdx === 3 || stepIdx === 4) {
                for (let a = -1.2; a <= 0.9; a += 0.06) {
                    const rx = hx + Math.cos(a) * 21;
                    const ry = hy + Math.sin(a) * 18;
                    px.px(rx, ry, stepIdx === 3 ? 0xffffff : RAMPS.FIRE[0]);
                    px.px(rx - 1, ry + 1, RAMPS.FIRE[1]);
                }
            }
            if (stepIdx === 4) {
                for (const dx of [8, 13, 18, 22]) {
                    px.px(32 + dx, 89, RAMPS.FIRE[0]);
                    px.px(32 + dx, 90, RAMPS.FIRE[2]);
                }
            }
        } else {
            px.capsule(hx, hy + 3, 1.8, hx + 11, hy + 12, 1.1, RAMPS.STEEL);
        }
    } else if (kind === 'cast') {
        px.capsule(hx + 2, hy + 18, 1.2, hx + 2, hy - 18, 1.3, RAMPS.WOOD);
        const orbR = stepIdx >= 3 && stepIdx <= 5 ? 4.2 : 2.8;
        px.sphere(hx + 2, hy - 20, orbR, orbR, stepIdx >= 4 && stepIdx <= 5 ? RAMPS.GOLD : RAMPS.TEAL, 0.25);
        const moteCount = stepIdx + 2;
        for (let m = 0; m < moteCount; m++) {
            const ang = (m / moteCount) * Math.PI * 2 + stepIdx * 0.7;
            const mx = 32 + Math.cos(ang) * (14 + (stepIdx % 3) * 2);
            const my = 56 + Math.sin(ang) * 10 - stepIdx * 1.5;
            px.px(mx, my, m % 2 === 0 ? 0xffffff : RAMPS.TEAL[0]);
            px.px(mx, my + 1, RAMPS.TEAL[1]);
        }
    } else if (kind === 'bow') {
        const bx = hx + 3;
        for (let t = -10; t <= 10; t++) {
            const curve = Math.round(4 - (t * t) / 26);
            px.px(bx + curve, hy + t, RAMPS.WOOD[1]);
            px.px(bx + curve - 1, hy + t, RAMPS.WOOD[0]);
        }
        const pull = stepIdx === 1 ? -2 : stepIdx === 2 ? -5 : 0;
        px.line(bx, hy - 10, bx + pull, hy, 0xfff8e6);
        px.line(bx + pull, hy, bx, hy + 10, 0xfff8e6);
        if (stepIdx >= 1 && stepIdx <= 3) {
            const ax = stepIdx === 3 ? bx + 8 : bx + pull;
            px.line(ax, hy, ax + 13, hy, RAMPS.WOOD[0]);
            px.px(ax + 14, hy, RAMPS.STEEL[0]);
        }
    } else if (kind === 'axe' || kind === 'pickaxe' || kind === 'hammer') {
        const angles = [-1.2, -1.5, -0.2, 0.55, 0.7, 0.2];
        const a = angles[Math.min(stepIdx, angles.length - 1)];
        const tx = hx + Math.cos(a) * 14;
        const ty = hy + Math.sin(a) * 14;
        px.capsule(hx - 1, hy + 1, 1.2, tx, ty, 1.1, RAMPS.WOOD);
        if (kind === 'axe') {
            px.poly([[tx - 2, ty - 3], [tx + 4, ty - 4], [tx + 5, ty + 3], [tx - 1, ty + 2]], RAMPS.STEEL);
        } else if (kind === 'pickaxe') {
            px.line(tx - 4, ty - 4, tx + 5, ty + 4, RAMPS.STEEL[0]);
            px.line(tx - 3, ty - 4, tx + 5, ty + 3, RAMPS.DARK_IRON[1]);
        } else {
            px.shadedRect(tx - 3, ty - 3, 6, 5, RAMPS.DARK_IRON);
        }
        if (stepIdx === 3) {
            px.px(tx + 5, ty - 2, 0xffffff);
            px.px(tx + 7, ty + 1, RAMPS.FIRE[0]);
            px.px(tx + 4, ty + 3, RAMPS.GOLD[1]);
        }
    } else if (kind === 'fish') {
        const tipY = hy - 22 + (stepIdx === 4 ? 5 : 0);
        px.line(hx, hy, hx + 18, tipY, RAMPS.WOOD[0]);
        px.line(hx + 18, tipY, hx + 19, hy + 20, 0xeef4f7);
        const bobY = hy + 20 + (stepIdx % 2);
        px.sphere(hx + 19, bobY, 2.2, 2.2, RAMPS.CRIMSON);
        if (stepIdx >= 4) {
            px.px(hx + 16, bobY - 2, RAMPS.AZURE[0]);
            px.px(hx + 22, bobY - 2, 0xffffff);
        }
    } else if (kind === 'shield') {
        const sx = dir === 'E' ? hx + 3 : 24;
        px.shadedRect(sx - 5, hy - 7, 10, 13, RAMPS.WOOD);
        px.rect(sx - 5, hy - 7, 10, 2, RAMPS.GOLD[1]);
        px.rect(sx - 5, hy + 4, 10, 2, RAMPS.GOLD[2]);
        px.sphere(sx, hy - 1, 2.2, 2.2, RAMPS.GOLD);
    } else if (kind === 'potion') {
        px.sphere(36, 48 - (stepIdx === 1 ? 6 : 0), 3.2, 3.5, RAMPS.CRIMSON);
        px.rect(35, 43 - (stepIdx === 1 ? 6 : 0), 3, 2, RAMPS.CREAM[0]);
        if (stepIdx >= 2) {
            for (const [dx, dy] of [[-10, -14], [11, -18], [-7, -24], [8, -8]]) {
                px.px(32 + dx, 54 + dy, RAMPS.OLIVE[0]);
                px.px(32 + dx, 53 + dy, 0xffffff);
            }
        }
    } else if (kind === 'victory') {
        if (stepIdx >= 2) {
            for (const [dx, dy] of [[-14, 18], [15, 16], [-11, 30], [13, 28]]) {
                px.px(32 + dx, dy, 0xffffff);
                px.px(32 + dx - 1, dy, RAMPS.GOLD[0]);
                px.px(32 + dx + 1, dy, RAMPS.GOLD[1]);
            }
        }
    }

    return px.img;
}

function buildDeathStrip8(southImg) {
    const frames = [];
    frames.push(articulateHumanoid(southImg, 'S', { hurtTint: true, headBob: -1, leanX: -1 }));
    frames.push(articulateHumanoid(southImg, 'S', { hurtTint: true, headBob: 2, bodyBob: 2, leanX: 1 }));
    frames.push(articulateHumanoid(southImg, 'S', { crouch: 5, headBob: 3, bodyBob: 3 }));
    frames.push(articulateHumanoid(southImg, 'S', { crouch: 10, headBob: 5, bodyBob: 5 }));

    const b = getOpaqueBounds(southImg);
    for (let k = 0; k < 4; k++) {
        const out = createImage(FW, FH);
        const squash = k === 0 ? 0.65 : k === 1 ? 0.42 : 0.30;
        const spread = k === 0 ? 1.15 : k === 1 ? 1.32 : 1.42;
        const srcH = b.maxY - b.minY + 1;
        const srcW = b.maxX - b.minX + 1;
        const dstH = Math.max(14, Math.round(srcH * squash));
        const dstW = Math.min(FW - 6, Math.round(srcW * spread));
        const ox = Math.round((FW - dstW) / 2);
        const oy = FOOT_Y - dstH + 1;
        for (let dy = 0; dy < dstH; dy++) {
            const sy = b.minY + Math.min(srcH - 1, Math.floor((dy / dstH) * srcH));
            for (let dx = 0; dx < dstW; dx++) {
                const sx = b.minX + Math.min(srcW - 1, Math.floor((dx / dstW) * srcW));
                const si = (sy * FW + sx) * 4;
                if (southImg.data[si + 3] === 0) continue;
                const di = ((oy + dy) * FW + (ox + dx)) * 4;
                out.data[di] = southImg.data[si];
                out.data[di + 1] = southImg.data[si + 1];
                out.data[di + 2] = southImg.data[si + 2];
                out.data[di + 3] = 255;
            }
        }
        frames.push(out);
    }
    return packHorizontalStrip(frames);
}

function buildEquipmentLayers64x96(equipDir) {
    fs.mkdirSync(equipDir, { recursive: true });
    const makeSheet = (drawFn) => {
        const frames = [0, 1, 2, 3].map((d) => {
            if (d === 1) {
                const east = new HDPx(FW, FH);
                drawFn(east, 2);
                east.selOutline(RAMPS.INK_LIT, RAMPS.INK_DARK, FOOT_Y);
                return flipHorizontal(east.img);
            }
            const c = new HDPx(FW, FH);
            drawFn(c, d);
            c.selOutline(RAMPS.INK_LIT, RAMPS.INK_DARK, FOOT_Y);
            return c.img;
        });
        return packHorizontalStrip(frames);
    };

    const hand = (d) => (d === 2 ? [40, 62] : d === 3 ? [43, 59] : [43, 62]);
    const off  = (d) => (d === 2 ? [25, 61] : [21, 61]);

    writePNG(path.join(equipDir, 'layer_sword_iron.png'), makeSheet((c, d) => {
        const [hx, hy] = hand(d);
        c.capsule(hx, hy, 1.5, hx + 11, hy - 15, 0.9, RAMPS.STEEL);
        c.line(hx - 2, hy - 2, hx + 3, hy + 2, RAMPS.GOLD[1]);
    }));
    writePNG(path.join(equipDir, 'layer_axe_woodcutter.png'), makeSheet((c, d) => {
        const [hx, hy] = hand(d);
        c.capsule(hx - 1, hy + 3, 1.2, hx + 8, hy - 11, 1.1, RAMPS.WOOD);
        c.poly([[hx + 5, hy - 14], [hx + 13, hy - 12], [hx + 12, hy - 5], [hx + 5, hy - 8]], RAMPS.STEEL);
    }));
    writePNG(path.join(equipDir, 'layer_pickaxe_miner.png'), makeSheet((c, d) => {
        const [hx, hy] = hand(d);
        c.capsule(hx - 1, hy + 3, 1.2, hx + 8, hy - 11, 1.1, RAMPS.WOOD);
        c.capsule(hx + 3, hy - 14, 1.1, hx + 13, hy - 7, 1.0, RAMPS.DARK_IRON);
    }));
    writePNG(path.join(equipDir, 'layer_bow_hunter.png'), makeSheet((c, d) => {
        const [hx, hy] = hand(d);
        for (let t = -9; t <= 9; t++) {
            const cv = Math.round(4 - (t * t) / 22);
            c.px(hx + 2 + cv, hy + t, RAMPS.WOOD[1]);
        }
        c.line(hx + 2, hy - 9, hx + 2, hy + 9, 0xfff8e6);
    }));
    writePNG(path.join(equipDir, 'layer_staff_arcane.png'), makeSheet((c, d) => {
        const [hx, hy] = hand(d);
        c.capsule(hx + 1, hy + 14, 1.2, hx + 1, hy - 20, 1.3, RAMPS.WOOD);
        c.sphere(hx + 1, hy - 22, 3.2, 3.2, RAMPS.TEAL, 0.25);
    }));
    writePNG(path.join(equipDir, 'layer_shield_oak.png'), makeSheet((c, d) => {
        const [sx, sy] = off(d);
        c.shadedRect(sx - 5, sy - 7, 10, 13, RAMPS.WOOD);
        c.rect(sx - 5, sy - 7, 10, 2, RAMPS.GOLD[1]);
        c.sphere(sx, sy - 1, 2.0, 2.0, RAMPS.GOLD);
    }));
    writePNG(path.join(equipDir, 'layer_helmet_iron.png'), makeSheet((c, d) => {
        c.sphere(32, 23, 11.5, 7.5, RAMPS.STEEL);
        c.rect(21, 26, 22, 2, RAMPS.GOLD[1]);
        if (d === 0) {
            c.rect(21, 27, 3, 7, RAMPS.DARK_IRON[1]);
            c.rect(40, 27, 3, 7, RAMPS.DARK_IRON[2]);
        }
        c.capsule(32, 14, 2.2, 34, 10, 1.4, RAMPS.CRIMSON);
    }));
    writePNG(path.join(equipDir, 'layer_armor_leather.png'), makeSheet((c) => {
        c.shadedRect(23, 47, 18, 15, RAMPS.LEATHER);
        c.rect(23, 58, 18, 3, RAMPS.DARK_LEATH[2]);
        c.rect(30, 58, 4, 3, RAMPS.GOLD[0]);
    }));
    writePNG(path.join(equipDir, 'layer_boots_traveler.png'), makeSheet((c) => {
        c.shadedRect(22, 81, 8, 9, RAMPS.GOLD);
        c.shadedRect(34, 81, 8, 9, RAMPS.GOLD);
    }));
    writePNG(path.join(equipDir, 'layer_cape_crimson.png'), makeSheet((c, d) => {
        if (d === 3) {
            c.poly([[21, 44], [43, 44], [47, 78], [17, 78]], RAMPS.CRIMSON);
        } else if (d === 2) {
            c.poly([[25, 44], [32, 44], [24, 76], [16, 74]], RAMPS.CRIMSON);
        } else {
            c.shadedRect(19, 45, 4, 28, RAMPS.CRIMSON);
            c.shadedRect(41, 45, 4, 28, RAMPS.CRIMSON);
        }
    }));
    writePNG(path.join(equipDir, 'layer_bag_adventurer.png'), makeSheet((c, d) => {
        const bx = d === 2 ? 20 : 24;
        c.shadedRect(bx, 47, 15, 16, RAMPS.LEATHER);
        c.shadedRect(bx + 1, 45, 13, 5, RAMPS.CREAM);
        c.rect(bx + 6, 52, 3, 3, RAMPS.GOLD[0]);
    }));
    writePNG(path.join(equipDir, 'layer_amulet_sun.png'), makeSheet((c, d) => {
        if (d !== 3) {
            c.sphere(32, 50, 2.5, 2.5, RAMPS.GOLD, 0.3);
        } else {
            c.rect(29, 44, 6, 1, RAMPS.GOLD[1]);
        }
    }));
}

function compileAllToyaSheets64x96(rootDir) {
    const charDir = path.join(rootDir, 'assets/characters');
    const refDir  = path.join(charDir, 'toya_refs');
    const actDir  = path.join(charDir, 'toya_actions');
    const eqDir   = path.join(charDir, 'equipment');
    fs.mkdirSync(actDir, { recursive: true });

    const DIRS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
    const CARD_4 = ['S', 'W', 'E', 'N'];
    const dirImgs = {};
    for (const d of DIRS_8) {
        dirImgs[d] = decodePNG(path.join(refDir, `dir_${d}.png`));
    }

    const idlePoses = [
        { headBob: 0, bodyBob: 0 },
        { headBob: -1, bodyBob: 0 },
        { headBob: -1, bodyBob: -1, armL: 1, armR: 1 },
        { headBob: 0, bodyBob: -1 }
    ];
    writePNG(path.join(charDir, 'toya_idle_8dir.png'),
        packGridSheet(DIRS_8.map(d => idlePoses.map(p => articulateHumanoid(dirImgs[d], d, p)))));

    const walkPoses = [
        { stride: -2, liftL: 0, liftR: 1, headBob: 0,  bodyBob: 0,  armL: -1, armR: 1 },
        { stride: -1, liftL: 0, liftR: 3, headBob: 1,  bodyBob: 1,  armL: -2, armR: 2 },
        { stride:  0, liftL: 0, liftR: 2, headBob: -1, bodyBob: 0,  armL: 0,  armR: 0 },
        { stride:  2, liftL: 1, liftR: 0, headBob: 0,  bodyBob: 0,  armL: 1,  armR: -1 },
        { stride:  1, liftL: 3, liftR: 0, headBob: 1,  bodyBob: 1,  armL: 2,  armR: -2 },
        { stride:  0, liftL: 2, liftR: 0, headBob: -1, bodyBob: 0,  armL: 0,  armR: 0 }
    ];
    writePNG(path.join(charDir, 'toya_walk_8dir.png'),
        packGridSheet(DIRS_8.map(d => walkPoses.map(p => articulateHumanoid(dirImgs[d], d, p)))));

    const runPoses = (d) => {
        const lx = (d === 'E' || d === 'SE' || d === 'NE') ? 2 : (d === 'W' || d === 'SW' || d === 'NW') ? -2 : 0;
        return [
            { stride: -4, liftL: 0, liftR: 3, headBob: 0,  bodyBob: 0,  leanX: lx, armL: -3, armR: 3 },
            { stride: -2, liftL: 0, liftR: 5, headBob: 1,  bodyBob: 1,  leanX: lx, armL: -4, armR: 4 },
            { stride:  0, liftL: 1, liftR: 3, headBob: -1, bodyBob: -1, leanX: lx, armL: -1, armR: 1 },
            { stride:  4, liftL: 3, liftR: 0, headBob: 0,  bodyBob: 0,  leanX: lx, armL: 3,  armR: -3 },
            { stride:  2, liftL: 5, liftR: 0, headBob: 1,  bodyBob: 1,  leanX: lx, armL: 4,  armR: -4 },
            { stride:  0, liftL: 3, liftR: 1, headBob: -1, bodyBob: -1, leanX: lx, armL: 1,  armR: -1 }
        ];
    };
    writePNG(path.join(charDir, 'toya_run_8dir.png'),
        packGridSheet(DIRS_8.map(d => runPoses(d).map(p => articulateHumanoid(dirImgs[d], d, p)))));

    writePNG(path.join(charDir, 'toya_spritesheet.png'),
        packGridSheet(CARD_4.map(d => [
            articulateHumanoid(dirImgs[d], d, walkPoses[0]),
            articulateHumanoid(dirImgs[d], d, walkPoses[1]),
            articulateHumanoid(dirImgs[d], d, walkPoses[4])
        ])));

    const build4DirAction = (count, kind, poseFn) => packGridSheet(
        CARD_4.map(d => Array.from({ length: count }, (_, i) => {
            const art = articulateHumanoid(dirImgs[d], d, poseFn(d, i));
            return kind ? overlayActionVFX(art, d, kind, i, count) : art;
        }))
    );

    const lungeX = (d, amt) => (d === 'E' ? amt : d === 'W' ? -amt : 0);

    writePNG(path.join(actDir, 'toya_attack_sword.png'), build4DirAction(6, 'sword_light', (d, i) => ({
        leanX: i === 2 || i === 3 ? lungeX(d, 2) : (i === 1 ? lungeX(d, -1) : 0),
        crouch: i === 1 ? 1 : 0,
        armR: i <= 1 ? -3 : i <= 3 ? 1 : 0,
        stride: i === 2 || i === 3 ? 2 : 0
    })));
    writePNG(path.join(actDir, 'toya_attack_heavy.png'), build4DirAction(8, 'sword_heavy', (d, i) => ({
        leanX: i >= 3 && i <= 5 ? lungeX(d, 3) : (i <= 2 ? lungeX(d, -2) : 0),
        crouch: i === 2 ? 2 : (i === 4 ? 2 : 0),
        headBob: i === 3 ? -2 : 0,
        armR: i <= 2 ? -4 : 2,
        stride: i >= 3 && i <= 5 ? 3 : 0
    })));
    writePNG(path.join(actDir, 'toya_cast.png'), build4DirAction(8, 'cast', (_d, i) => ({
        headBob: i >= 2 && i <= 5 ? -1 : 0,
        bodyBob: i >= 3 && i <= 5 ? -1 : 0,
        armL: i >= 1 && i <= 6 ? -3 : 0,
        armR: i >= 1 && i <= 6 ? -3 : 0
    })));
    writePNG(path.join(actDir, 'toya_attack_ranged.png'), build4DirAction(6, 'bow', (d, i) => ({
        leanX: i === 2 ? lungeX(d, -1) : 0,
        armR: -2,
        armL: i === 2 ? -2 : 0
    })));
    writePNG(path.join(actDir, 'toya_harvest_wood.png'), build4DirAction(6, 'axe', (d, i) => ({
        leanX: i === 3 ? lungeX(d, 2) : 0,
        crouch: i === 3 ? 1 : 0,
        armR: i <= 1 ? -4 : 2
    })));
    writePNG(path.join(actDir, 'toya_harvest_mine.png'), build4DirAction(6, 'pickaxe', (d, i) => ({
        leanX: i === 3 ? lungeX(d, 2) : 0,
        crouch: i === 3 ? 2 : 0,
        armR: i <= 1 ? -4 : 2
    })));
    writePNG(path.join(actDir, 'toya_harvest_herb.png'), build4DirAction(6, null, (_d, i) => ({
        crouch: [1, 3, 5, 5, 3, 1][i],
        headBob: [1, 2, 3, 3, 2, 0][i],
        armR: [1, 2, 3, 2, 1, 0][i]
    })));
    writePNG(path.join(actDir, 'toya_dodge.png'), build4DirAction(6, null, (d, i) => ({
        crouch: [2, 4, 4, 3, 2, 0][i],
        leanX: lungeX(d, [1, 3, 4, 3, 1, 0][i]),
        stride: [2, 4, 3, 2, 1, 0][i],
        afterimage: i >= 1 && i <= 3
    })));
    writePNG(path.join(actDir, 'toya_interact.png'), build4DirAction(4, null, (_d, i) => ({
        headBob: i === 1 || i === 2 ? -1 : 0,
        armR: [0, -3, -2, 0][i]
    })));
    writePNG(path.join(actDir, 'toya_block.png'), build4DirAction(4, 'shield', (_d, i) => ({
        crouch: i === 1 || i === 2 ? 1 : 0,
        armL: -2
    })));
    writePNG(path.join(actDir, 'toya_hurt.png'), build4DirAction(4, null, (d, i) => ({
        hurtTint: i <= 2,
        leanX: lungeX(d, [-2, -3, -1, 0][i]),
        headBob: [1, 2, 1, 0][i]
    })));
    writePNG(path.join(actDir, 'toya_tool.png'), build4DirAction(4, 'axe', (d, i) => ({
        leanX: i === 2 ? lungeX(d, 2) : 0,
        armR: [-3, -1, 2, 0][i]
    })));

    writePNG(path.join(actDir, 'toya_fish.png'), packHorizontalStrip(
        Array.from({ length: 6 }, (_, i) => overlayActionVFX(
            articulateHumanoid(dirImgs.E, 'E', { headBob: i === 4 ? 1 : 0, armR: i === 0 ? -3 : -1 }),
            'E', 'fish', i, 6
        ))
    ));
    writePNG(path.join(actDir, 'toya_craft.png'), packHorizontalStrip(
        Array.from({ length: 6 }, (_, i) => overlayActionVFX(
            articulateHumanoid(dirImgs.S, 'S', { crouch: i === 3 ? 1 : 0, armR: i <= 1 ? -3 : 2 }),
            'S', 'hammer', i, 6
        ))
    ));
    writePNG(path.join(actDir, 'toya_potion.png'), packHorizontalStrip(
        Array.from({ length: 4 }, (_, i) => overlayActionVFX(
            articulateHumanoid(dirImgs.S, 'S', { headBob: i === 1 ? -1 : 0, armR: -3 }),
            'S', 'potion', i, 4
        ))
    ));
    writePNG(path.join(actDir, 'toya_victory.png'), packHorizontalStrip(
        Array.from({ length: 6 }, (_, i) => overlayActionVFX(
            articulateHumanoid(dirImgs.S, 'S', {
                headBob: [0, -2, -4, -3, -1, 0][i],
                bodyBob: [0, -2, -3, -2, -1, 0][i],
                liftL: i >= 2 && i <= 3 ? 3 : 0,
                armL: i >= 1 && i <= 4 ? -4 : 0,
                armR: i >= 1 && i <= 4 ? -4 : 0
            }),
            'S', 'victory', i, 6
        ))
    ));
    writePNG(path.join(actDir, 'toya_death.png'), buildDeathStrip8(dirImgs.S));

    buildEquipmentLayers64x96(eqDir);
    console.log('[Toya V3 Animator] Compiled all 21 Toya 64x96 fluid animation sheets + 12 modular equipment layers!');
}

/**
 * Builds a 6-frame monster animation strip:
 * 0=idleA, 1=idleB(breath), 2=telegraph(glow/coil), 3=lunge(strike), 4=prowl(step), 5=hurt(recoil)
 * Frame 2 & 3 preserve 100% compatibility with Enemy._syncAnimationFrame!
 */
function buildMonsterSheet6(baseImg, targetFootY, opts = {}) {
    const w = baseImg.width, h = baseImg.height;
    const floating = Boolean(opts.floating);
    const b = getOpaqueBounds(baseImg);
    if (!b) return packHorizontalStrip(Array.from({ length: 6 }, () => createImage(w, h)));

    const midY = Math.round((b.minY + b.maxY) * 0.62);
    const makePose = (mode) => {
        const out = createImage(w, h);
        for (let y = b.minY; y <= b.maxY; y++) {
            const isUpper = y <= midY || floating;
            for (let x = b.minX; x <= b.maxX; x++) {
                const si = (y * w + x) * 4;
                if (baseImg.data[si + 3] === 0) continue;
                let dx = x, dy = y;
                if (mode === 'breath') {
                    if (isUpper) dy = y - 1;
                } else if (mode === 'prowl') {
                    dx = x + (isUpper ? -1 : ((x < w / 2) ? -1 : 1));
                    if (!isUpper && x >= w / 2) dy = Math.max(0, y - 2);
                } else if (mode === 'telegraph') {
                    if (isUpper) { dy = Math.min(targetFootY - 2, y + 2); dx = x + 1; }
                } else if (mode === 'lunge') {
                    dx = Math.max(1, x - (isUpper ? 3 : 1));
                    if (isUpper) dy = y - 1;
                } else if (mode === 'hurt') {
                    dx = Math.min(w - 2, x + 2);
                }
                if (dx < 0 || dx >= w || dy < 0 || dy > (floating ? h - 2 : targetFootY)) continue;
                const di = (dy * w + dx) * 4;
                let r = baseImg.data[si], g = baseImg.data[si + 1], bl = baseImg.data[si + 2];
                if (mode === 'telegraph') {
                    r = Math.min(255, Math.round(r * 1.18 + 28));
                    g = Math.min(255, Math.round(g * 1.04 + 10));
                    bl = Math.round(bl * 0.82);
                } else if (mode === 'hurt') {
                    r = Math.min(255, Math.round(r * 0.7 + 95));
                    g = Math.round(g * 0.5);
                    bl = Math.round(bl * 0.5);
                }
                out.data[di] = r; out.data[di + 1] = g; out.data[di + 2] = bl; out.data[di + 3] = 255;
            }
        }
        if (mode === 'lunge') {
            const px = new HDPx(w, h);
            px.img.data.set(out.data);
            const cy = Math.round((b.minY + b.maxY) * 0.52);
            const sx0 = Math.max(3, b.minX - 4);
            for (let t = -7; t <= 7; t++) {
                const cv = Math.round((t * t) / 14);
                px.px(sx0 + cv, cy + t, Math.abs(t) < 3 ? 0xffffff : RAMPS.FIRE[0]);
            }
            return px.img;
        }
        return out;
    };

    return packHorizontalStrip([
        baseImg,
        makePose('breath'),
        makePose('telegraph'),
        makePose('lunge'),
        makePose('prowl'),
        makePose('hurt')
    ]);
}

module.exports = {
    articulateHumanoid,
    overlayActionVFX,
    buildDeathStrip8,
    buildEquipmentLayers64x96,
    compileAllToyaSheets64x96,
    buildMonsterSheet6
};
