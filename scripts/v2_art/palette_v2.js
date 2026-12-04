/**
 * scripts/v2_art/palette_v2.js
 * Toya Adventure's V2 — Master Pixel-Art Palette ("Hearth & Ruin 56") & Crafting Engine.
 * Zero external dependencies — pure Node.js RGBA buffer craft over png_utils.js.
 * Rule of thumb: 1 artistic texel = 2x2 screen pixels on 64x64 grid (nearest-neighbor).
 */

const path = require('path');
const {
    createImage,
    scaleNearest,
    writePNG,
    decodePNG,
    blit,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet
} = require('../spritekiln/png_utils');

const PAL = {
    // Ink & Outlines (warm charcoal-plum matching Toya Reference Hearth & Emerald 56)
    INK_DEEP:     0x120d14,
    INK:          0x1a1418,
    INK_SOFT:     0x33262e,
    INK_WARM:     0x4a3533,

    // Lush Meadow Grass & Foliage (hue-shifted yellow-green -> emerald -> deep forest)
    GRASS_HI:     0xc5e063,
    GRASS_LT:     0x95cc52,
    GRASS_BASE:   0x6fb043,
    GRASS_MID:    0x56963a,
    GRASS_SH:     0x3e7532,
    GRASS_DARK:   0x284f29,
    GRASS_DEEP:   0x1b3622,

    // Wild Forest / Pine Foliage (cooler richer greens)
    WILD_HI:      0x8ab84b,
    WILD_LT:      0x689c3d,
    WILD_BASE:    0x538435,
    WILD_SH:      0x39612a,
    WILD_DARK:    0x244222,
    WILD_DEEP:    0x162b1c,

    // Warm Ochre Dirt, Path & Sand
    SAND_HI:      0xf7e7be,
    SAND_BASE:    0xe6ca91,
    SAND_SH:      0xc9a56b,
    DIRT_HI:      0xebd09d,
    DIRT_LT:      0xd9b378,
    DIRT_BASE:    0xc7985d,
    DIRT_SH:      0xa37141,
    DIRT_DARK:    0x784d2c,
    DIRT_DEEP:    0x4f301d,

    // Warm Oak & Timber Wood
    WOOD_HI:      0xe0ae72,
    WOOD_LT:      0xc4884d,
    WOOD_BASE:    0xa36838,
    WOOD_SH:      0x7a4826,
    WOOD_DARK:    0x522d1b,
    WOOD_DEEP:    0x331b14,

    // Terracotta Roof Tiles
    ROOF_HI:      0xf5a65b,
    ROOF_LT:      0xe37c42,
    ROOF_BASE:    0xc95a30,
    ROOF_SH:      0x993a24,
    ROOF_DARK:    0x69221c,

    // Blue-Slate Roof & Forge Stone
    SLATE_HI:     0xa8b8c7,
    SLATE_LT:     0x7f91a3,
    SLATE_BASE:   0x5d6e80,
    SLATE_SH:     0x414e5e,
    SLATE_DARK:   0x2b3340,

    // Cream Plaster, Bone & Parchment
    CREAM_HI:     0xfff8e6,
    CREAM_BASE:   0xf2e2be,
    CREAM_SH:     0xd6bf94,
    CREAM_DARK:   0xad9268,
    CREAM_DEEP:   0x7d6546,

    // Stone, Cobble, Cliff & Steel
    STONE_HI:     0xdbe2e8,
    STONE_LT:     0xb3bec7,
    STONE_BASE:   0x8a96a3,
    STONE_SH:     0x646f7d,
    STONE_DARK:   0x454d59,
    STONE_DEEP:   0x2c323d,

    // Warm Cliff / Ruin Limestone
    ROCK_HI:      0xc7baa6,
    ROCK_LT:      0xa89984,
    ROCK_BASE:    0x877866,
    ROCK_SH:      0x66594b,
    ROCK_DARK:    0x473d36,

    // Water & Arcane Crystal
    WATER_FOAM:   0xd9faff,
    WATER_HI:     0x8be3f7,
    WATER_LT:     0x53bfe3,
    WATER_BASE:   0x2e8fc2,
    WATER_SH:     0x1f6496,
    WATER_DARK:   0x17426b,

    // Gold, Amber & Fire
    GOLD_WHITE:   0xfffbe0,
    GOLD_HI:      0xffe37d,
    GOLD_BASE:    0xf2bd3f,
    GOLD_SH:      0xd48424,
    GOLD_DARK:    0x994a18,
    FIRE_HOT:     0xfff5b8,
    FIRE_LT:      0xffbd42,
    FIRE_MID:     0xeb6d24,
    FIRE_DARK:    0xb32d1e,

    // Copper & Bronze
    COPPER_HI:    0xf5ad76,
    COPPER_BASE:  0xd6743c,
    COPPER_SH:    0x9e4522,
    COPPER_DARK:  0x632618,

    // Crimson, Ruby & Berry
    RED_HI:       0xf79999,
    RED_LT:       0xe65c5c,
    RED_BASE:     0xc93842,
    RED_SH:       0x942031,
    RED_DARK:     0x5e1324,

    // Arcane Amethyst & Magic
    MAGIC_HI:     0xecd1ff,
    MAGIC_LT:     0xc48ef2,
    MAGIC_BASE:   0x9658cf,
    MAGIC_SH:     0x663699,
    MAGIC_DARK:   0x3e1f66,

    // Royal Blue / Tunic Accents
    BLUE_HI:      0x99ccf7,
    BLUE_BASE:    0x4a82cc,
    BLUE_SH:      0x2e5694,
    BLUE_DARK:    0x1d3461,

    // Skin Tones (warm anime/RPG)
    SKIN_HI:      0xffe8cf,
    SKIN_BASE:    0xf2c299,
    SKIN_SH:      0xd1946b,
    SKIN_DARK:    0x9c6244,

    // Hair Chestnut (Toya)
    HAIR_HI:      0xc47e47,
    HAIR_BASE:    0x8c502b,
    HAIR_SH:      0x61331d,
    HAIR_DARK:    0x3d1e15,

    // Pure White (specular glints only)
    WHITE:        0xffffff
};

function hash2d(x, y, seed = 0) {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) ^ 0x5bf03635;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function periodicNoise(x, y, size, cells, seed) {
    const u = ((x + 0.5) / size) * cells;
    const v = ((y + 0.5) / size) * cells;
    const x0 = ((Math.floor(u) % cells) + cells) % cells;
    const y0 = ((Math.floor(v) % cells) + cells) % cells;
    const x1 = (x0 + 1) % cells;
    const y1 = (y0 + 1) % cells;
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

function hexToRgb(hex) {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function rgbToHex(r, g, b) {
    return ((Math.max(0, Math.min(255, Math.round(r))) << 16) |
            (Math.max(0, Math.min(255, Math.round(g))) << 8) |
            Math.max(0, Math.min(255, Math.round(b)))) >>> 0;
}

function mixHex(c1, c2, t) {
    const [r1, g1, b1] = hexToRgb(c1);
    const [r2, g2, b2] = hexToRgb(c2);
    return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

class PxArt {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.img = createImage(w, h);
    }

    static fromImage(img) {
        const p = new PxArt(img.width, img.height);
        img.data.copy(p.img.data);
        return p;
    }

    clone() {
        return PxArt.fromImage(this.img);
    }

    px(x, y, hex, a = 255) {
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = (y * this.w + x) * 4;
        if (a === 0) {
            this.img.data[i] = 0;
            this.img.data[i + 1] = 0;
            this.img.data[i + 2] = 0;
            this.img.data[i + 3] = 0;
            return;
        }
        const r = (hex >> 16) & 255;
        const g = (hex >> 8) & 255;
        const b = hex & 255;
        if (a >= 255 || this.img.data[i + 3] === 0) {
            this.img.data[i] = r;
            this.img.data[i + 1] = g;
            this.img.data[i + 2] = b;
            this.img.data[i + 3] = a;
        } else {
            const sa = a / 255;
            const da = this.img.data[i + 3] / 255;
            const oa = sa + da * (1 - sa);
            this.img.data[i] = Math.round((r * sa + this.img.data[i] * da * (1 - sa)) / oa);
            this.img.data[i + 1] = Math.round((g * sa + this.img.data[i + 1] * da * (1 - sa)) / oa);
            this.img.data[i + 2] = Math.round((b * sa + this.img.data[i + 2] * da * (1 - sa)) / oa);
            this.img.data[i + 3] = Math.round(oa * 255);
        }
    }

    clearPx(x, y) {
        this.px(x, y, 0, 0);
    }

    getAlpha(x, y) {
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
        return this.img.data[(y * this.w + x) * 4 + 3];
    }

    getHex(x, y) {
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
        const i = (y * this.w + x) * 4;
        return ((this.img.data[i] << 16) | (this.img.data[i + 1] << 8) | this.img.data[i + 2]) >>> 0;
    }

    fill(hex, a = 255) {
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) this.px(x, y, hex, a);
        }
    }

    rect(x, y, w, h, hex, a = 255) {
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const x1 = Math.floor(x + w), y1 = Math.floor(y + h);
        for (let yy = y0; yy < y1; yy++) {
            for (let xx = x0; xx < x1; xx++) this.px(xx, yy, hex, a);
        }
    }

    strokeRect(x, y, w, h, hex, a = 255) {
        this.rect(x, y, w, 1, hex, a);
        this.rect(x, y + h - 1, w, 1, hex, a);
        this.rect(x, y, 1, h, hex, a);
        this.rect(x + w - 1, y, 1, h, hex, a);
    }

    line(x0, y0, x1, y1, hex, a = 255) {
        x0 = Math.round(x0); y0 = Math.round(y0);
        x1 = Math.round(x1); y1 = Math.round(y1);
        const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
        const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
        let err = dx + dy;
        while (true) {
            this.px(x0, y0, hex, a);
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
    }

    thickLine(x0, y0, x1, y1, r, hex, a = 255) {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const cx = x0 + (x1 - x0) * t;
            const cy = y0 + (y1 - y0) * t;
            this.ellipse(cx, cy, r, r, hex, a);
        }
    }

    ellipse(cx, cy, rx, ry, hex, a = 255) {
        if (rx <= 0 || ry <= 0) return;
        for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
            for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
                const dx = (x + 0.5 - cx) / rx;
                const dy = (y + 0.5 - cy) / ry;
                if (dx * dx + dy * dy <= 1.0) this.px(x, y, hex, a);
            }
        }
    }

    /**
     * Directional top-left lit sphere/cluster (4-tone ramp: [hi, lt, base, sh, dark])
     */
    litEllipse(cx, cy, rx, ry, ramp, seed = 1) {
        if (rx <= 0 || ry <= 0) return;
        const [hi, lt, base, sh, dark] = ramp;
        for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
            for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
                const nx = (x + 0.5 - cx) / rx;
                const ny = (y + 0.5 - cy) / ry;
                const r2 = nx * nx + ny * ny;
                if (r2 > 1.0) continue;
                const nz = Math.sqrt(Math.max(0, 1 - r2));
                // Light vector from top-left-front (-0.58, -0.62, 0.53)
                const dot = nx * -0.58 + ny * -0.62 + nz * 0.53;
                // Subtle ordered pixel-cluster dither (Bayer 2x2)
                const bayer = (((x & 1) * 2 + (y & 1)) / 4 - 0.375) * 0.14;
                const n = (hash2d(x, y, seed) - 0.5) * 0.08;
                const v = dot + bayer + n;
                let col = base;
                if (v > 0.70) col = hi;
                else if (v > 0.42) col = lt;
                else if (v > 0.05) col = base;
                else if (v > -0.28) col = sh;
                else col = dark || sh;
                this.px(x, y, col, 255);
            }
        }
    }

    /**
     * Organic foliage puff with leaf-cluster texture (Minish Cap / Sea of Stars look)
     */
    foliagePuff(cx, cy, rx, ry, ramp, seed = 7) {
        const [hi, lt, base, sh, dark] = ramp;
        for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) {
            for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
                const dx = (x + 0.5 - cx) / rx;
                const dy = (y + 0.5 - cy) / ry;
                const ang = Math.atan2(dy, dx);
                const wobble = 0.09 * Math.sin(ang * 5 + seed) + 0.06 * Math.cos(ang * 3 - seed * 1.7);
                const r2 = dx * dx + dy * dy;
                if (r2 > (1.0 + wobble) * (1.0 + wobble)) continue;
                const nz = Math.sqrt(Math.max(0, 1.08 - r2));
                const dot = dx * -0.55 + dy * -0.65 + nz * 0.52;
                // Leaf cluster wave (2px clusters, never noisy sand)
                const cl = hash2d(Math.floor(x / 2), Math.floor(y / 2), seed + 13) * 0.24 - 0.12;
                const v = dot + cl;
                let col = base;
                if (v > 0.78) col = hi;
                else if (v > 0.48) col = lt;
                else if (v > 0.08) col = base;
                else if (v > -0.26) col = sh;
                else col = dark;
                this.px(x, y, col, 255);
            }
        }
    }

    /**
     * Fill polygon (scanline)
     */
    polygon(points, hex, a = 255) {
        if (!points || points.length < 3) return;
        let minY = Infinity, maxY = -Infinity;
        for (const [, py] of points) {
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
        }
        minY = Math.max(0, Math.floor(minY));
        maxY = Math.min(this.h - 1, Math.ceil(maxY));
        for (let y = minY; y <= maxY; y++) {
            const xs = [];
            const sy = y + 0.5;
            for (let i = 0; i < points.length; i++) {
                const [x1, y1] = points[i];
                const [x2, y2] = points[(i + 1) % points.length];
                if ((y1 <= sy && y2 > sy) || (y2 <= sy && y1 > sy)) {
                    xs.push(x1 + ((sy - y1) / (y2 - y1)) * (x2 - x1));
                }
            }
            xs.sort((a1, b1) => a1 - b1);
            for (let i = 0; i < xs.length; i += 2) {
                const startX = Math.max(0, Math.ceil(xs[i] - 0.5));
                const endX = Math.min(this.w - 1, Math.floor((xs[i + 1] ?? xs[i]) - 0.5));
                for (let x = startX; x <= endX; x++) this.px(x, y, hex, a);
            }
        }
    }

    /**
     * Draw an ASCII pixel-art sprite template at (ox, oy) using a char->hex map.
     * '.' or ' ' = transparent.
     */
    drawGrid(ox, oy, rows, colorMap, flipX = false) {
        for (let r = 0; r < rows.length; r++) {
            const line = rows[r];
            const len = line.length;
            for (let c = 0; c < len; c++) {
                const ch = line[c];
                if (ch === '.' || ch === ' ') continue;
                const hex = colorMap[ch];
                if (hex === undefined) continue;
                const px = flipX ? (ox + len - 1 - c) : (ox + c);
                this.px(px, oy + r, hex, 255);
            }
        }
    }

    /**
     * Draw textured wood planks inside rectangle (horizontal or vertical)
     */
    woodRect(x, y, w, h, ramp, horizontal = true, plankSize = 4, seed = 3) {
        const [hi, lt, base, sh, dark] = ramp;
        for (let yy = y; yy < y + h; yy++) {
            for (let xx = x; xx < x + w; xx++) {
                const lx = xx - x, ly = yy - y;
                const seam = horizontal ? (ly % plankSize === 0) : (lx % plankSize === 0);
                const plankIdx = horizontal ? Math.floor(ly / plankSize) : Math.floor(lx / plankSize);
                const jointPos = Math.floor(hash2d(plankIdx, 7, seed) * (horizontal ? w : h));
                const isJoint = horizontal ? (xx - x === jointPos && plankIdx > 0) : (yy - y === jointPos && plankIdx > 0);
                const topLit = horizontal ? (ly % plankSize === 1) : (lx % plankSize === 1);
                const grain = hash2d(horizontal ? Math.floor(lx / 3) : lx, horizontal ? ly : Math.floor(ly / 3), seed + plankIdx);
                let col = base;
                if (seam || isJoint) col = dark;
                else if (topLit && grain > 0.35) col = lt;
                else if (grain > 0.78) col = lt;
                else if (grain < 0.22) col = sh;
                if (lx === 0 && !seam) col = hi;
                if (lx === w - 1 || ly === h - 1) col = sh;
                this.px(xx, yy, col, 255);
            }
        }
    }

    /**
     * Draw masonry/brick wall inside rectangle
     */
    stoneWallRect(x, y, w, h, ramp, brickW = 6, brickH = 4, seed = 5) {
        const [hi, lt, base, sh, dark] = ramp;
        for (let yy = y; yy < y + h; yy++) {
            for (let xx = x; xx < x + w; xx++) {
                const lx = xx - x, ly = yy - y;
                const row = Math.floor(ly / brickH);
                const offX = (row % 2) * Math.floor(brickW / 2);
                const bx = (lx + offX) % brickW;
                const by = ly % brickH;
                const bIdx = Math.floor((lx + offX) / brickW);
                const hval = hash2d(bIdx, row, seed);
                let col = base;
                if (by === 0 || bx === 0) col = dark;
                else if (by === 1 && bx > 0) col = hval > 0.65 ? hi : lt;
                else if (by === brickH - 1) col = sh;
                else if (hval > 0.72) col = lt;
                else if (hval < 0.25) col = sh;
                this.px(xx, yy, col, 255);
            }
        }
    }

    /**
     * Add crisp 1px outer outline with optional warm top-left selective shading.
     */
    outline(inkHex = PAL.INK, topLeftInkHex = null) {
        const copy = Buffer.from(this.img.data);
        const has = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h && copy[(y * this.w + x) * 4 + 3] > 200);
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (has(x, y)) continue;
                const l = has(x - 1, y), r = has(x + 1, y), u = has(x, y - 1), d = has(x, y + 1);
                if (l || r || u || d) {
                    // Top-left exterior edge touches pixel to its right or below
                    const isTopLeftEdge = (r || d) && !l && !u;
                    this.px(x, y, (topLeftInkHex && isTopLeftEdge) ? topLeftInkHex : inkHex, 255);
                }
            }
        }
    }

    /**
     * Draw crisp pixel-art bevelled shadow ellipse (only for dedicated shadow assets)
     */
    contactShadow(cx, cy, rx, ry, maxAlpha = 110) {
        for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
            for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
                const dx = (x + 0.5 - cx) / rx;
                const dy = (y + 0.5 - cy) / ry;
                const d2 = dx * dx + dy * dy;
                if (d2 <= 0.58) this.px(x, y, PAL.INK_DEEP, maxAlpha);
                else if (d2 <= 1.0) this.px(x, y, PAL.INK_DEEP, Math.round(maxAlpha * 0.55));
            }
        }
    }

    /**
     * Blit another PxArt onto this one
     */
    paste(other, dx, dy, flipX = false) {
        const src = flipX ? flipHorizontal(other.img) : other.img;
        blit(this.img, src, Math.round(dx), Math.round(dy));
    }

    /**
     * Upscale by integer factor using pure nearest-neighbor (default 2x)
     */
    scale(factor = 2) {
        if (factor === 1) return this.img;
        return scaleNearest(this.img, this.w * factor, this.h * factor);
    }

    save(filePath, factor = 2) {
        writePNG(filePath, this.scale(factor));
    }
}

/**
 * Helper to create a labelled visual QA contact sheet for inspecting a batch of PNGs.
 */
function saveContactSheet(filePaths, outPath, cols = 6, cellSize = 96) {
    const imgs = filePaths.map((p) => decodePNG(p));
    const rows = Math.ceil(imgs.length / cols);
    const sheet = new PxArt(cols * cellSize, rows * cellSize);
    // Neutral mid-checkerboard background so both dark outlines and white highlights are obvious
    for (let y = 0; y < sheet.h; y++) {
        for (let x = 0; x < sheet.w; x++) {
            const chk = ((Math.floor(x / 8) + Math.floor(y / 8)) & 1) ? 0x3b424d : 0x2f353f;
            sheet.px(x, y, chk, 255);
        }
    }
    imgs.forEach((im, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const cx = c * cellSize;
        const cy = r * cellSize;
        sheet.strokeRect(cx, cy, cellSize, cellSize, 0x1b1f26);
        let drawImg = im;
        if (im.width > cellSize - 8 || im.height > cellSize - 8) {
            const sc = Math.min((cellSize - 8) / im.width, (cellSize - 8) / im.height);
            drawImg = scaleNearest(im, Math.max(1, Math.floor(im.width * sc)), Math.max(1, Math.floor(im.height * sc)));
        }
        const ox = cx + Math.floor((cellSize - drawImg.width) / 2);
        const oy = cy + Math.floor((cellSize - drawImg.height) / 2);
        blit(sheet.img, drawImg, ox, oy);
    });
    writePNG(outPath, sheet.img);
}

module.exports = {
    PAL,
    PxArt,
    hash2d,
    periodicNoise,
    hexToRgb,
    rgbToHex,
    mixHex,
    saveContactSheet,
    createImage,
    scaleNearest,
    writePNG,
    decodePNG,
    blit,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet
};
