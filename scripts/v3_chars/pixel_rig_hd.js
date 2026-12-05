/**
 * scripts/v3_chars/pixel_rig_hd.js
 * High-Definition 16/32-bit 1x1 Native Pixel-Art Sculpting & Animation Engine for Toya Adventure's V3.
 * Inspired by modern 32-bit fantasy RPG pixel art (3-head semi-chibi 64x96 humanoids, 48x48..192x192 creatures).
 *
 * Guarantees:
 * - True 1x1 native pixel density across ALL humanoids (64x96) and monsters (48x48, 96x96, 128x128, 192x192)
 * - Strict binary alpha (0 or 255 — zero anti-aliasing, zero semi-transparent halos, zero blur)
 * - Directional top-left sunlight normal-mapped cel-cluster shading (4-tone hue-shifted ramps)
 * - Selective outlining (sel-out): warm sepia-plum on lit upper-left edges, deep ink on lower-right shadow edges
 * - Deterministic foot-anchor locking (origin 0.5, 0.95 -> exact foot ground row, zero frame jitter)
 */

const fs = require('fs');
const path = require('path');
const {
    createImage,
    writePNG,
    decodePNG,
    scaleNearest,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet,
    blit
} = require('../spritekiln/png_utils');

// Unified Warm Fantasy Master Ramps ([Highlight, Light/Mid, Shadow, DeepShadow])
const RAMPS = {
    INK_LIT:    0x3b2428,
    INK_DARK:   0x211418,
    INK_EYE:    0x1f1317,

    SKIN_WARM:  [0xffe8cf, 0xf3c39b, 0xd4956c, 0x9e5f43],
    SKIN_TAN:   [0xf5d2b0, 0xdfa87e, 0xb87b56, 0x824e35],
    SKIN_PALE:  [0xfff1e0, 0xf7d5b7, 0xd9a482, 0xa36c52],

    HAIR_BROWN: [0xc7864e, 0x945931, 0x63361d, 0x3d1f14], // Toya signature chestnut
    HAIR_DARK:  [0x6e5046, 0x4a332d, 0x2e1e1c, 0x1c1213],
    HAIR_BLONDE:[0xf7da88, 0xdba953, 0xa8742d, 0x6e4519],
    HAIR_AUBURN:[0xd97348, 0xa8472a, 0x73291b, 0x471713],
    HAIR_SILVER:[0xf2f5f7, 0xcbd4de, 0x93a1b2, 0x5d6a7a],
    HAIR_BLACK: [0x595666, 0x383545, 0x221f2b, 0x14121a],

    OLIVE:      [0x9ec256, 0x749c3d, 0x4f732b, 0x314a1d], // Toya olive-emerald tunic/capelet
    SAGE:       [0xa8c987, 0x799e60, 0x527542, 0x334d2b],
    FOREST:     [0x6eb352, 0x488a38, 0x2e6127, 0x1c3d1b],
    CREAM:      [0xfff7e3, 0xebd8b5, 0xc7ad84, 0x917754], // Fur collar & beige tunic trim
    BEIGE:      [0xf2dec0, 0xd6b88d, 0xad8a5e, 0x785b3a],
    LEATHER:    [0xb87846, 0x8c532b, 0x61351b, 0x3d1f12], // Belts, pouches & boots
    DARK_LEATH: [0x7d543e, 0x573728, 0x3b231a, 0x241410],

    GOLD:       [0xfff099, 0xf2be46, 0xc48223, 0x824c14],
    CRIMSON:    [0xed6b64, 0xc23c3c, 0x8c222a, 0x57131d],
    BURGUNDY:   [0xb85662, 0x8a3442, 0x5e1f2d, 0x3b121d],
    ROYAL_BLUE: [0x78a8e8, 0x4674b8, 0x2c4b82, 0x1b2d54],
    NAVY:       [0x62789e, 0x415375, 0x293652, 0x182033],
    AMETHYST:   [0xc794eb, 0x945bbf, 0x65388c, 0x3e2059],
    WAYFARER:   [0x8c6978, 0x664957, 0x47303d, 0x2b1b26],
    TEAL:       [0x7ce6e0, 0x42b5b8, 0x267d8a, 0x174d5c],

    STEEL:      [0xeef4f7, 0xc2cfd9, 0x8696a6, 0x515e6e],
    DARK_IRON:  [0x9aa8b8, 0x6c7a8c, 0x465161, 0x2a313d],
    WOOD:       [0xd4985d, 0xa36938, 0x734422, 0x472815],
    STONE_MOSS: [0xb8c4ba, 0x87968c, 0x5b6961, 0x38423d],
    FIRE:       [0xfff7bd, 0xffbd42, 0xe66022, 0x9e241b],
    DRAGON_VIO: [0xe682c4, 0xb84794, 0x802669, 0x4d1442],
    AZURE:      [0x82dcff, 0x3b9be0, 0x2264a8, 0x153b6e],
    BONE:       [0xfff9eb, 0xe6d8be, 0xb8a588, 0x7d6d58]
};

function unpack(hex) {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

// Top-left light vector normalized: L = (-0.55, -0.68, 0.48)
const LX = -0.55, LY = -0.68, LZ = 0.48;

function shadeFromNormal(nx, ny, nz, ramp, bias = 0) {
    const dot = nx * LX + ny * LY + nz * LZ + bias;
    if (dot > 0.56) return ramp[0];
    if (dot > 0.08) return ramp[1];
    if (dot > -0.34) return ramp[2];
    return ramp[3];
}

class HDPx {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.img = createImage(width, height);
        // Optional mask locking IDs so inner part boundaries can get subtle sel-out creases!
        this.partId = new Uint8Array(width * height);
        this._curPart = 1;
    }

    part(id) {
        this._curPart = id & 255;
        return this;
    }

    px(x, y, hex) {
        const ix = Math.round(x), iy = Math.round(y);
        if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height || hex === null || hex === undefined) return;
        const o = (iy * this.width + ix) * 4;
        const [r, g, b] = unpack(hex);
        this.img.data[o] = r;
        this.img.data[o + 1] = g;
        this.img.data[o + 2] = b;
        this.img.data[o + 3] = 255;
        this.partId[iy * this.width + ix] = this._curPart;
    }

    getAlpha(x, y) {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
        return this.img.data[(y * this.width + x) * 4 + 3];
    }

    rect(x, y, w, h, hex) {
        const x0 = Math.round(x), y0 = Math.round(y);
        const rw = Math.round(w), rh = Math.round(h);
        for (let dy = 0; dy < rh; dy++) {
            for (let dx = 0; dx < rw; dx++) {
                this.px(x0 + dx, y0 + dy, hex);
            }
        }
    }

    shadedRect(x, y, w, h, ramp, horizCylinder = true) {
        const x0 = Math.round(x), y0 = Math.round(y);
        const rw = Math.max(1, Math.round(w)), rh = Math.max(1, Math.round(h));
        for (let dy = 0; dy < rh; dy++) {
            for (let dx = 0; dx < rw; dx++) {
                const u = rw > 1 ? (dx / (rw - 1)) * 2 - 1 : 0;
                const v = rh > 1 ? (dy / (rh - 1)) * 2 - 1 : 0;
                const nx = horizCylinder ? u * 0.85 : u * 0.35;
                const ny = horizCylinder ? v * 0.35 : v * 0.85;
                const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
                this.px(x0 + dx, y0 + dy, shadeFromNormal(nx, ny, nz, ramp));
            }
        }
    }

    /**
     * Volumetric cel-shaded ellipsoid (heads, pauldrons, torsos, slimes, orbs).
     */
    sphere(cx, cy, rx, ry, ramp, bias = 0) {
        const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
        const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const ux = (x - cx) / rx;
                const uy = (y - cy) / ry;
                const d2 = ux * ux + uy * uy;
                if (d2 <= 1.0) {
                    const nz = Math.sqrt(Math.max(0.02, 1 - d2));
                    this.px(x, y, shadeFromNormal(ux * 0.9, uy * 0.9, nz, ramp, bias));
                }
            }
        }
    }

    /**
     * Tapered 3D-shaded capsule between (x0,y0,r0) and (x1,y1,r1) — ideal for arms, legs, tails, horns, capes, weapons!
     */
    capsule(x0, y0, r0, x1, y1, r1, ramp, bias = 0) {
        const minX = Math.floor(Math.min(x0 - r0, x1 - r1) - 1);
        const maxX = Math.ceil(Math.max(x0 + r0, x1 + r1) + 1);
        const minY = Math.floor(Math.min(y0 - r0, y1 - r1) - 1);
        const maxY = Math.ceil(Math.max(y0 + r0, y1 + r1) + 1);
        const vx = x1 - x0, vy = y1 - y0;
        const len2 = vx * vx + vy * vy;
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                let t = len2 > 1e-4 ? ((x - x0) * vx + (y - y0) * vy) / len2 : 0;
                t = Math.max(0, Math.min(1, t));
                const px = x0 + vx * t;
                const py = y0 + vy * t;
                const r = Math.max(0.6, r0 + (r1 - r0) * t);
                const dx = (x - px) / r;
                const dy = (y - py) / r;
                const d2 = dx * dx + dy * dy;
                if (d2 <= 1.0) {
                    const nz = Math.sqrt(Math.max(0.04, 1 - d2));
                    this.px(x, y, shadeFromNormal(dx * 0.88, dy * 0.88, nz, ramp, bias));
                }
            }
        }
    }

    /**
     * Filled polygon with directional top-left planar/curved cel shading!
     */
    poly(pts, rampOrHex, bias = 0) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of pts) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const rx = Math.max(1, (maxX - minX) * 0.55);
        const ry = Math.max(1, (maxY - minY) * 0.55);
        const isRamp = Array.isArray(rampOrHex);

        for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
            for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
                let inside = false;
                for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                    const xi = pts[i][0], yi = pts[i][1];
                    const xj = pts[j][0], yj = pts[j][1];
                    const intersect = ((yi > y) !== (yj > y)) &&
                        (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi);
                    if (intersect) inside = !inside;
                }
                if (inside) {
                    if (!isRamp) {
                        this.px(x, y, rampOrHex);
                    } else {
                        const ux = Math.max(-0.95, Math.min(0.95, (x - cx) / rx));
                        const uy = Math.max(-0.95, Math.min(0.95, (y - cy) / ry));
                        const nz = Math.sqrt(Math.max(0.08, 1 - ux * ux * 0.5 - uy * uy * 0.5));
                        this.px(x, y, shadeFromNormal(ux * 0.75, uy * 0.75, nz, rampOrHex, bias));
                    }
                }
            }
        }
    }

    line(x0, y0, x1, y1, hex) {
        let ix0 = Math.round(x0), iy0 = Math.round(y0);
        const ix1 = Math.round(x1), iy1 = Math.round(y1);
        const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
        const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
        let err = dx + dy;
        while (true) {
            this.px(ix0, iy0, hex);
            if (ix0 === ix1 && iy0 === iy1) break;
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; ix0 += sx; }
            if (e2 <= dx) { err += dx; iy0 += sy; }
        }
    }

    /**
     * Applies selective dark warm 1px outer outline (sel-out) without exceeding bottom foot bound maxFootY!
     */
    selOutline(litInk = RAMPS.INK_LIT, darkInk = RAMPS.INK_DARK, maxFootY = this.height - 1) {
        const snap = new Uint8Array(this.img.data);
        const w = this.width, h = this.height;
        const cx = w * 0.5, cy = h * 0.5;
        const hasOp = (x, y) => (x >= 0 && y >= 0 && x < w && y < h) && snap[(y * w + x) * 4 + 3] > 0;

        for (let y = 0; y <= Math.min(h - 1, maxFootY); y++) {
            for (let x = 0; x < w; x++) {
                if (hasOp(x, y)) continue;
                if (hasOp(x - 1, y) || hasOp(x + 1, y) || hasOp(x, y - 1) || hasOp(x, y + 1)) {
                    const isLitSide = (x < cx && y < cy + 8) || (y < cy - 10);
                    this.px(x, y, isLitSide ? litInk : darkInk);
                }
            }
        }
        return this;
    }

    /**
     * Shifts all opaque pixels vertically so the lowest opaque pixel lands on exact targetFootY!
     */
    lockFootY(targetFootY) {
        const w = this.width, h = this.height;
        let maxY = -1;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (this.img.data[(y * w + x) * 4 + 3] > 0 && y > maxY) maxY = y;
            }
        }
        if (maxY < 0 || maxY === targetFootY) return this;
        const dy = targetFootY - maxY;
        const next = createImage(w, h);
        for (let y = 0; y < h; y++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let x = 0; x < w; x++) {
                const si = (y * w + x) * 4;
                const di = (ny * w + x) * 4;
                next.data[di] = this.img.data[si];
                next.data[di + 1] = this.img.data[si + 1];
                next.data[di + 2] = this.img.data[si + 2];
                next.data[di + 3] = this.img.data[si + 3];
            }
        }
        this.img = next;
        return this;
    }
}

module.exports = {
    RAMPS,
    HDPx,
    unpack,
    shadeFromNormal,
    createImage,
    writePNG,
    decodePNG,
    scaleNearest,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet,
    blit
};
