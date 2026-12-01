/**
 * scripts/spritekiln/polish_world_tiles_and_props.js
 * High-craft 16/32-bit pixel-art polish pass (1 texel = 2x2 px on 64x64 grid, Toya Master Palette)
 * Eliminates all AI tile-seam blotches, '+' dirt seams, noisy water blobs, isometric fence tilt,
 * and enhances visual cohesion across Clairiere & Village maps.
 */

const fs = require('fs');
const path = require('path');
const {
    createImage,
    scaleNearest,
    writePNG,
    packHorizontalStrip,
    blit,
    decodePNG
} = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const tilesetDir = path.join(rootDir, 'assets/tilesets');
const biomesDir = path.join(tilesetDir, 'biomes');
const propsDir = path.join(rootDir, 'assets/props');
const buildingsDir = path.join(propsDir, 'buildings');
const monDir = path.join(rootDir, 'assets/monsters');

// 32x32 native pixel-art canvas (1 texel = 2x2 screen pixels -> crisp 64x64 tile matching Toya & trees!)
class PxCanvas {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.img = createImage(w, h);
    }
    px(x, y, hex, a = 255) {
        x = Math.floor(x); y = Math.floor(y);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = (y * this.w + x) * 4;
        this.img.data[i] = (hex >> 16) & 255;
        this.img.data[i + 1] = (hex >> 8) & 255;
        this.img.data[i + 2] = hex & 255;
        this.img.data[i + 3] = a;
    }
    getAlpha(x, y) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
        return this.img.data[(y * this.w + x) * 4 + 3];
    }
    fill(hex, a = 255) {
        for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.px(x, y, hex, a);
    }
    rect(x, y, w, h, hex, a = 255) {
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, hex, a);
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
    outline(hex = 0x1b151a) {
        const copy = Buffer.from(this.img.data);
        const has = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h && copy[(y * this.w + x) * 4 + 3] > 0);
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (has(x, y)) continue;
                if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
                    this.px(x, y, hex, 255);
                }
            }
        }
    }
    to64() {
        return scaleNearest(this.img, this.w * 2, this.h * 2);
    }
}

function hash2d(x, y, seed = 0) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) ^ 0x5bf03635;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothPeriodicNoise(x, y, size, cells, seed) {
    const u = ((x + 0.5) / size) * cells;
    const v = ((y + 0.5) / size) * cells;
    const x0 = Math.floor(u) % cells;
    const y0 = Math.floor(v) % cells;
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

// ============================================================================
// 1. SEAMLESS ZERO-GRID-SEAM VELVETY RPG TERRAIN TILES (32x32 -> 64x64)
// ============================================================================

function makeMeadowGrass(variant = 0, wild = false, flowery = false) {
    const c = new PxCanvas(32, 32);
    // 100% uniform velvety Minish Cap / Stardew base — ZERO tile-border frames, ZERO blotches!
    const base = wild ? 0x558538 : 0x6ea844;
    const softLight = wild ? 0x629640 : 0x7cb84e;
    const softDark = wild ? 0x47732e : 0x5e963a;
    const bladeLight = wild ? 0x7db34d : 0x95cc5a;
    const bladeDark = wild ? 0x3b6127 : 0x4b8031;

    c.fill(base);

    // Subtle handcrafted organic grass blades & tiny clover clusters (varying cleanly per variant!)
    const tuftsByVariant = [
        [[5, 9], [20, 14], [11, 25]],
        [[14, 6], [25, 20], [7, 19]],
        [[9, 13], [22, 8], [16, 26], [4, 24]],
        [[19, 17], [8, 7], [24, 25]]
    ];
    const tufts = tuftsByVariant[variant % tuftsByVariant.length];
    for (const [tx, ty] of tufts) {
        c.px(tx, ty, bladeDark);
        c.px(tx + 1, ty, softDark);
        c.px(tx + 2, ty, bladeDark);
        c.px(tx, ty - 1, bladeLight);
        c.px(tx + 1, ty - 1, softLight);
        c.px(tx + 2, ty - 1, softLight);
        if (wild) {
            c.px(tx + 1, ty - 2, bladeLight);
        }
    }

    // Subtle micro grass specks (2-3 pixels, never forming a repeating blob!)
    const specksByVariant = [
        [[13, 5], [27, 11], [3, 21], [23, 28]],
        [[4, 11], [19, 25], [28, 6], [12, 16]],
        [[16, 4], [28, 22], [6, 28], [18, 17]],
        [[11, 13], [26, 9], [5, 19], [15, 28]]
    ];
    for (const [sx, sy] of specksByVariant[variant % specksByVariant.length]) {
        c.px(sx, sy, softLight);
        c.px(sx + 1, sy + 1, softDark);
    }

    if (wild) {
        const extra = variant % 2 === 0
            ? [[4, 15], [26, 12], [15, 27]]
            : [[7, 25], [22, 6], [12, 14]];
        for (const [tx, ty] of extra) {
            c.px(tx, ty, bladeDark);
            c.px(tx + 1, ty, bladeDark);
            c.px(tx, ty - 1, bladeLight);
            c.px(tx + 1, ty - 2, bladeLight);
        }
    }

    if (flowery) {
        const flowers = [
            { x: 8, y: 10, petal: 0xfff2c9, center: 0xf2cc5c },
            { x: 22, y: 17, petal: 0xf5b5c0, center: 0xfff2c9 },
            { x: 14, y: 24, petal: 0xffffff, center: 0xf2cc5c },
            { x: 24, y: 7, petal: 0xf2cc5c, center: 0xde9733 }
        ];
        for (const f of flowers) {
            c.px(f.x, f.y + 1, bladeDark);
            c.px(f.x - 1, f.y, f.petal);
            c.px(f.x + 1, f.y, f.petal);
            c.px(f.x, f.y - 1, f.petal);
            c.px(f.x, f.y, f.center);
        }
    }
    return c.to64();
}

function makeDirtTile(seed = 200, pebbled = false) {
    const c = new PxCanvas(32, 32);
    // Warm sunlit sandy-earth trail — ZERO '+' lines, ZERO bathroom tile grid!
    const base = 0xc99c63;
    const light = 0xd6ad74;
    const softDark = 0xba8b54;
    const pebbleDark = 0x996d3d;
    const pebbleLight = 0xe6c794;

    c.fill(base);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = smoothPeriodicNoise(x, y, 32, 5, seed);
            if (n > 0.66) c.px(x, y, light);
            else if (n < 0.34) c.px(x, y, softDark);
        }
    }
    // Delicate natural tiny pebbles & subtle packed-earth grain
    const pebbles = pebbled
        ? [[6, 7], [18, 5], [25, 13], [10, 17], [22, 24], [7, 26], [15, 11]]
        : [[8, 9], [22, 19], [13, 25], [24, 7]];
    for (const [px, py] of pebbles) {
        c.px(px, py, pebbleLight);
        c.px(px + 1, py, softDark);
        c.px(px, py + 1, pebbleDark);
        c.px(px + 1, py + 1, pebbleDark);
    }
    return c.to64();
}

function makeWaterTile(frame = 0, current = false) {
    const c = new PxCanvas(32, 32);
    // Crystal-clear tranquil RPG river/pond water — ZERO dark spider blobs!
    const base = 0x3b9cc2;
    const mid = 0x49add1;
    const deep = 0x2e85ab;
    const highlight = 0x8be0f2;
    const glint = 0xd9f9ff;

    c.fill(base);
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = smoothPeriodicNoise((x + frame * 5) % 32, y, 32, 4, 301);
            if (n > 0.62) c.px(x, y, mid);
            else if (n < 0.33) c.px(x, y, deep);
        }
    }
    // Crisp horizontal sunlight ripple streaks (classic 16/32-bit RPG water!)
    const shift = frame * 6;
    const ripples = current
        ? [[2, 5, 8], [16, 10, 9], [6, 17, 7], [19, 23, 8], [4, 28, 6]]
        : [[5, 7, 6], [18, 13, 5], [9, 21, 6], [21, 26, 4]];
    for (const [rx, ry, len] of ripples) {
        for (let k = 0; k < len; k++) {
            const x = (rx + shift + k) % 32;
            c.px(x, ry, k >= 1 && k <= 2 ? glint : highlight);
            c.px(x, (ry + 1) % 32, deep);
        }
    }
    return c.to64();
}

function makeBridgeDeck() {
    const c = new PxCanvas(32, 32);
    // Crisp horizontal oak bridge planks with warm wood grain & iron rivets
    const woodMid = 0xa87544;
    const woodLight = 0xc4915c;
    const woodDark = 0x7d512c;
    const seam = 0x45291a;
    const nail = 0x3d3036;

    for (let y = 0; y < 32; y++) {
        const plank = Math.floor(y / 8);
        const ly = y % 8;
        for (let x = 0; x < 32; x++) {
            if (ly === 0) c.px(x, y, seam);
            else if (ly === 1) c.px(x, y, woodLight);
            else if (ly === 7) c.px(x, y, woodDark);
            else {
                const grain = ((x + plank * 7) % 11 === 0) ? woodDark : (((x + plank * 3) % 9 === 0) ? woodLight : woodMid);
                c.px(x, y, grain);
            }
        }
        if (ly === 4) {
            c.px(3, y, nail);
            c.px(28, y, nail);
        }
    }
    return c.to64();
}

function makeInteriorWoodFloor() {
    const c = new PxCanvas(32, 32);
    // Warm cozy cottage honey-oak floorboards (staggered planks!)
    const light = 0xcfa26b;
    const mid = 0xb8864f;
    const dark = 0x996b3b;
    const seam = 0x5c3a21;
    for (let y = 0; y < 32; y++) {
        const row = Math.floor(y / 8);
        const ly = y % 8;
        const jointX = (row % 2 === 0) ? 16 : 6;
        for (let x = 0; x < 32; x++) {
            if (ly === 0 || x === jointX) c.px(x, y, seam);
            else if (ly === 1) c.px(x, y, light);
            else if (ly === 7) c.px(x, y, dark);
            else c.px(x, y, ((x + row * 5) % 13 === 0) ? dark : mid);
        }
    }
    return c.to64();
}

function makeCliffTile() {
    const c = new PxCanvas(32, 32);
    // Warm earthy-slate 2.5D Zelda cliff rock — staggered organic rock faces, ZERO vertical ladders!
    const rockHi = 0xb0a089;
    const rockSun = 0x998975;
    const rockMid = 0x7a6c5b;
    const rockDark = 0x594d41;
    const rockCrevice = 0x342c24;
    const moss = 0x5f943c;
    const mossDark = 0x3e6626;

    c.fill(rockMid);
    // Base faceted rock grain (strictly periodic across 32x32)
    for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
            const n = smoothPeriodicNoise(x, y, 32, 5, 412);
            const n2 = smoothPeriodicNoise(x, y, 32, 9, 439);
            if (n > 0.64) c.px(x, y, rockSun);
            else if (n < 0.34) c.px(x, y, rockDark);
            else if (n2 < 0.16) c.px(x, y, rockDark);
        }
    }

    // Staggered interlocking boulder/strata courses (seamless periodic wrap)
    const rows = [
        { y: 0, h: 10, splits: [3, 19] },
        { y: 10, h: 11, splits: [11, 26] },
        { y: 21, h: 11, splits: [5, 18] }
    ];
    for (const row of rows) {
        // Organic wavy horizontal fracture between rock strata
        for (let x = 0; x < 32; x++) {
            const wave = Math.round(Math.sin((x / 32) * Math.PI * 4 + row.y) * 0.9);
            const fy = (row.y + wave + 32) % 32;
            c.px(x, fy, rockCrevice);
            c.px(x, (fy + 1) % 32, rockHi);
            c.px(x, (fy + 2) % 32, rockSun);
            c.px(x, (fy + 31) % 32, rockDark);
        }
        // Short staggered vertical fissures inside each stratum (never continuous across rows!)
        for (const sx of row.splits) {
            for (let dy = 2; dy < row.h - 1; dy++) {
                const jx = (sx + Math.round(Math.sin(dy * 0.9) * 0.8) + 32) % 32;
                const py = (row.y + dy) % 32;
                c.px(jx, py, dy === 2 ? rockDark : rockCrevice);
                c.px((jx + 1) % 32, py, rockSun);
                c.px((jx + 31) % 32, py, rockDark);
            }
        }
    }
    // Subtle organic moss pockets tucked into rock ledges
    const mossSpots = [[5, 2], [22, 12], [10, 23], [27, 22]];
    for (const [mx, my] of mossSpots) {
        c.px(mx, my, moss);
        c.px((mx + 1) % 32, my, moss);
        c.px((mx + 1) % 32, (my + 1) % 32, mossDark);
    }
    return c.to64();
}

// ============================================================================
// 2. TRUE SCALLOPED 15-PIECE DUAL-GRID OVERLAYS (DIRT TRAIL + 2.5D WATER BANK!)
// ============================================================================

function buildScallopedDualGrid(tileImg, options = {}) {
    const ts = 64;
    const grid = 32; // 1 texel = 2x2 px
    const isWater = Boolean(options.isWater);
    const seed = options.seed || 11;

    // Colors for warm dirt border OR 2.5D recessed riverbank
    const edgeOutline = isWater ? 0x3b6127 : 0x5c8f38;     // overhanging grass lip!
    const bankTop = isWater ? 0x7d5533 : 0xa37444;         // recessed earth cliff / shadow lip
    const bankLight = isWater ? 0x9e7044 : 0xdcb882;       // sunlit lower rim
    const foam = 0xb8f0fa;                                  // water shoreline foam
    const deepEdge = 0x22638a;                              // deep shadow water under north bank

    const frames = [];
    for (let mask = 0; mask < 16; mask++) {
        const frame = createImage(ts, ts);
        if (mask === 0) {
            frames.push(frame);
            continue;
        }
        const tl = (mask & 1) ? 1 : 0;
        const tr = (mask & 2) ? 1 : 0;
        const bl = (mask & 4) ? 1 : 0;
        const br = (mask & 8) ? 1 : 0;

        // Compute smooth rounded distance field in 32x32 texel space
        const inside = new Uint8Array(grid * grid);
        for (let gy = 0; gy < grid; gy++) {
            const v = (gy + 0.5) / grid;
            for (let gx = 0; gx < grid; gx++) {
                const u = (gx + 0.5) / grid;
                const val = (tl * (1 - u) + tr * u) * (1 - v) + (bl * (1 - u) + br * u) * v;
                const n = (smoothPeriodicNoise(gx, gy, grid, 4, seed) - 0.5) * 0.14;
                if (mask === 15 || val + n >= 0.46) {
                    inside[gy * grid + gx] = 1;
                }
            }
        }

        const isIn = (gx, gy) => {
            if (gx < 0) return gy < grid / 2 ? Boolean(tl) : Boolean(bl);
            if (gx >= grid) return gy < grid / 2 ? Boolean(tr) : Boolean(br);
            if (gy < 0) return gx < grid / 2 ? Boolean(tl) : Boolean(tr);
            if (gy >= grid) return gx < grid / 2 ? Boolean(bl) : Boolean(br);
            return inside[gy * grid + gx] === 1;
        };

        for (let gy = 0; gy < grid; gy++) {
            for (let gx = 0; gx < grid; gx++) {
                if (!inside[gy * grid + gx]) continue;
                const up1 = !isIn(gx, gy - 1);
                const up2 = !isIn(gx, gy - 2);
                const up3 = !isIn(gx, gy - 3);
                const dn1 = !isIn(gx, gy + 1);
                const lt1 = !isIn(gx - 1, gy);
                const rt1 = !isIn(gx + 1, gy);
                const isOuterBorder = up1 || dn1 || lt1 || rt1;

                // Pick texel color from tileImg or shoreline/bevel shading
                const srcIdx = ((gy * 2) * ts + (gx * 2)) * 4;
                let r = tileImg.data[srcIdx], g = tileImg.data[srcIdx + 1], b = tileImg.data[srcIdx + 2];

                const setHex = (hex) => {
                    r = (hex >> 16) & 255;
                    g = (hex >> 8) & 255;
                    b = hex & 255;
                };

                if (isWater) {
                    // True 2.5D Zelda-style recessed pond/river bank!
                    if (up1) setHex(edgeOutline);              // green grass overhang shadow
                    else if (up2) setHex(bankTop);             // brown vertical earth bank wall!
                    else if (up3) setHex(deepEdge);            // water shadow under bank
                    else if (lt1 || rt1 || dn1) setHex(bankLight); // sandy shoreline lip
                    else if (!isIn(gx, gy + 2) || !isIn(gx - 2, gy) || !isIn(gx + 2, gy)) {
                        // Delicate shoreline foam sparkle
                        if ((gx + gy) % 3 === 0) setHex(foam);
                    }
                } else {
                    // Soft organic grass-edge & bevelled dirt footpath border!
                    if (up1 || lt1) {
                        setHex(bankTop); // subtle recessed earth lip under grass
                    } else if (dn1 || rt1) {
                        setHex(bankLight); // warm sunlit lower edge
                    } else if (!isIn(gx, gy - 2) && (gx % 2 === 0)) {
                        // Tiny grass overhang shadow pixels on north edge
                        setHex(edgeOutline);
                    } else if (isOuterBorder) {
                        setHex(bankTop);
                    }
                }

                // Write 2x2 crisp pixel block
                for (let py = 0; py < 2; py++) {
                    for (let px = 0; px < 2; px++) {
                        const di = ((gy * 2 + py) * ts + (gx * 2 + px)) * 4;
                        frame.data[di] = r;
                        frame.data[di + 1] = g;
                        frame.data[di + 2] = b;
                        frame.data[di + 3] = 255;
                    }
                }
            }
        }
        frames.push(frame);
    }
    return packHorizontalStrip(frames);
}

// ============================================================================
// 3. CRISP ORTHOGONAL PROPS (STRAIGHT FENCE, SIGN, WORKBENCH, GATE, SLIME!)
// ============================================================================

function makeOrthogonalFence() {
    const c = new PxCanvas(32, 32);
    const woodDark = 0x5c381f;
    const woodMid = 0x8f5d36;
    const woodLight = 0xbf8a52;
    const topSun = 0xdcb37b;

    // Straight horizontal rails (100% orthogonal, NOT diagonal isometric!)
    c.rect(2, 13, 28, 4, woodMid);
    c.rect(2, 13, 28, 1, woodLight);
    c.rect(2, 16, 28, 1, woodDark);

    c.rect(2, 21, 28, 4, woodMid);
    c.rect(2, 21, 28, 1, woodLight);
    c.rect(2, 24, 28, 1, woodDark);

    // Two sturdy vertical oak posts (left x=4..8, right x=23..27)
    for (const px of [4, 23]) {
        c.rect(px, 8, 5, 20, woodMid);
        c.rect(px, 8, 2, 19, woodLight);
        c.rect(px + 4, 9, 1, 19, woodDark);
        c.rect(px, 8, 4, 2, topSun);
        c.rect(px, 26, 5, 2, woodDark);
    }
    c.outline(0x1b151a);
    return c.to64();
}

function makeOrthogonalSign() {
    const c = new PxCanvas(32, 32);
    const postDark = 0x5c381f;
    const postMid = 0x8a5b36;
    const boardMid = 0xb5814b;
    const boardLight = 0xd6a972;
    const textInk = 0x45291a;

    // Central post
    c.rect(14, 15, 4, 14, postMid);
    c.rect(14, 15, 1, 14, boardLight);
    c.rect(17, 15, 1, 14, postDark);
    // Straight front-facing signboard
    c.rect(5, 6, 22, 11, boardMid);
    c.rect(6, 7, 20, 2, boardLight);
    c.rect(6, 15, 20, 2, postDark);
    // Crisp engraved text lines
    c.rect(8, 10, 14, 1, textInk);
    c.rect(8, 12, 10, 1, textInk);
    c.px(22, 11, textInk);
    c.outline(0x1b151a);
    return c.to64();
}

function makeOrthogonalGate(open = false) {
    const c = new PxCanvas(32, 32);
    const postMid = 0x7d4f2d;
    const postLight = 0xb07c49;
    const postDark = 0x4a2c18;
    const iron = 0x4b535c;
    const ironLight = 0x808c96;

    // Sturdy left & right timber gateposts
    for (const px of [2, 25]) {
        c.rect(px, 5, 5, 24, postMid);
        c.rect(px, 5, 2, 23, postLight);
        c.rect(px + 4, 6, 1, 23, postDark);
        c.rect(px, 5, 5, 2, 0xd6a972);
    }

    if (!open) {
        // Horizontal wooden gate bars + wrought-iron lock latch across center
        c.rect(7, 11, 18, 3, postLight);
        c.rect(7, 13, 18, 1, postDark);
        c.rect(7, 19, 18, 3, postLight);
        c.rect(7, 21, 18, 1, postDark);
        // Vertical pickets
        for (const vx of [10, 15, 20]) {
            c.rect(vx, 9, 2, 16, postMid);
            c.px(vx, 9, 0xd6a972);
        }
        // Central iron latch
        c.rect(14, 14, 4, 4, iron);
        c.px(15, 15, ironLight);
    } else {
        // Swung-open half-doors tucked neatly beside each pillar, center path wide open!
        c.rect(7, 10, 3, 15, postMid);
        c.rect(7, 10, 1, 15, postLight);
        c.rect(22, 10, 3, 15, postMid);
        c.rect(24, 10, 1, 15, postDark);
    }
    c.outline(0x1b151a);
    return c.to64();
}

function makeOrthogonalWorkbench() {
    const c = new PxCanvas(32, 32);
    const topLight = 0xdcb37b;
    const topMid = 0xbf8c54;
    const woodMid = 0x8a5b36;
    const woodDark = 0x5c381f;
    const paper = 0xf7ebd2;
    const steel = 0xaeb8bf;

    // Sturdy straight orthogonal wooden legs
    c.rect(5, 18, 4, 10, woodDark);
    c.rect(5, 18, 2, 10, woodMid);
    c.rect(23, 18, 4, 10, woodDark);
    c.rect(23, 18, 2, 10, woodMid);
    // Crossbar shelf
    c.rect(9, 22, 14, 3, woodDark);
    c.rect(9, 22, 14, 1, woodMid);
    // Flat horizontal tabletop
    c.rect(3, 10, 26, 9, topMid);
    c.rect(3, 10, 26, 2, topLight);
    c.rect(3, 17, 26, 2, woodDark);
    // Blueprint parchment on right + hammer on left
    c.rect(16, 11, 10, 6, paper);
    c.rect(18, 13, 6, 1, 0x3492bf);
    c.rect(18, 15, 4, 1, 0x3492bf);
    c.rect(6, 12, 4, 2, steel);
    c.rect(7, 14, 2, 3, woodDark);
    c.outline(0x1b151a);
    return c.to64();
}

function makeForestSlime(state = 0) {
    // Classic iconic adorable translucent emerald-cyan woodland slime (ZERO humanoid arms/legs!)
    // state: 0=idle, 1=bounce, 2=telegraph (coiled & glowing amber-red!), 3=lunge!
    const c = new PxCanvas(32, 32);
    const isTele = state === 2 || state === 3;
    const bodyMid = isTele ? 0xe06d38 : 0x45b874;
    const bodyLight = isTele ? 0xf5a649 : 0x7be08a;
    const bodySpec = isTele ? 0xfff2c9 : 0xc7f7c9;
    const bodyDark = isTele ? 0x9e2835 : 0x26734b;
    const eyeCol = 0x1b151a;

    const cy = state === 1 ? 18 : state === 2 ? 22 : state === 3 ? 19 : 20;
    const rx = state === 2 ? 12 : state === 1 ? 9.5 : 10.5;
    const ry = state === 2 ? 7 : state === 1 ? 9.5 : 8.5;

    // Rounded bouncy slime dome
    c.ellipse(16, cy, rx, ry, bodyMid);
    // Flat bottom contact curve
    c.rect(Math.floor(16 - rx + 1), Math.floor(cy + ry - 3), Math.floor((rx - 1) * 2), 3, bodyDark);
    // Top-left sunlit translucent inner glow
    c.ellipse(13, cy - 3, rx * 0.55, ry * 0.45, bodyLight);
    // Crisp glossy pixel highlight
    c.rect(10, cy - Math.floor(ry * 0.6), 3, 2, bodySpec);
    c.px(9, cy - Math.floor(ry * 0.4), bodySpec);

    // Expressive cute/fierce slime eyes
    const ey = cy - 1;
    c.rect(12, ey, 2, 3, eyeCol);
    c.rect(18, ey, 2, 3, eyeCol);
    c.px(12, ey, 0xffffff);
    c.px(18, ey, 0xffffff);
    if (isTele) {
        // Fierce angled brows during telegraph!
        c.px(13, ey - 1, 0x1b151a);
        c.px(18, ey - 1, 0x1b151a);
    }

    c.outline(0x1b151a);
    return c.to64();
}

// ============================================================================
// 5. ORTHOGONAL VILLAGE HUB BUILDINGS & ANCIENT SANCTUARY DUNGEON ASSETS
// ============================================================================

function makeDungeonFloor() {
    const c = new PxCanvas(32, 32);
    // Clean ancient carved slate flagstones (100% seamless, readable contrast for enemies & runes)
    const base = 0x3b424d;
    const mid = 0x47505c;
    const hi = 0x596473;
    const seam = 0x262b33;
    const moss = 0x486e37;

    c.fill(mid);
    for (let y = 0; y < 32; y++) {
        const row = Math.floor(y / 16);
        const ly = y % 16;
        const jointX = row === 0 ? 16 : 8;
        for (let x = 0; x < 32; x++) {
            const lx = (x - jointX + 32) % 16;
            if (ly === 0 || lx === 0) c.px(x, y, seam);
            else if (ly === 1 || lx === 1) c.px(x, y, hi);
            else if (ly === 15 || lx === 15) c.px(x, y, base);
            else {
                const r = hash2d(x, y, 711);
                if (r > 0.88) c.px(x, y, base);
                else if (r < 0.06) c.px(x, y, hi);
            }
        }
    }
    // Subtle moss flecks in corners
    c.px(1, 15, moss); c.px(2, 15, moss);
    c.px(24, 31, moss); c.px(25, 30, moss);
    return c.to64();
}

function makeOrthogonalForge() {
    const c = new PxCanvas(96, 96); // -> 192x192 exact manifest dimensions!
    const roofDark = 0x3f4752;
    const roofMid = 0x576270;
    const roofLight = 0x738191;
    const timber = 0x6b4428;
    const timberDark = 0x422816;
    const timberHi = 0x91603b;
    const stoneDark = 0x524c48;
    const stoneMid = 0x736b64;
    const stoneHi = 0x968c82;
    const hearthOuter = 0xd9531e;
    const hearthMid = 0xff9429;
    const hearthCore = 0xffe478;
    const iron = 0x2c323b;
    const ironHi = 0x606c7d;

    // Stone chimney (top-right)
    // Stone chimney (right side) + gentle warm smoke puffs
    c.rect(62, 6, 16, 26, stoneMid);
    c.rect(62, 6, 16, 3, stoneHi);
    c.rect(62, 6, 3, 26, stoneHi);
    c.rect(75, 6, 3, 26, stoneDark);
    c.rect(64, 8, 12, 2, iron);
    c.rect(62, 14, 16, 1, stoneDark);
    c.rect(62, 21, 16, 1, stoneDark);
    c.ellipse(70, 3, 4, 2, 0xcfd8dc);
    c.ellipse(74, 1, 3, 1, 0xeceff1);

    // Pitched slate-terracotta forge roof with top-left light gradient matching house.png
    for (let y = 16; y < 52; y++) {
        const inset = Math.max(0, Math.floor((34 - y) * 0.45));
        const rx = 8 + inset;
        const rw = 80 - inset * 2;
        const rowMod = (y - 16) % 5;
        for (let x = rx; x < rx + rw; x++) {
            const leftLit = x < rx + rw * 0.45;
            let col = rowMod === 0 ? roofDark : (rowMod === 1 ? (leftLit ? 0x8fa1b5 : roofLight) : (leftLit ? roofLight : roofMid));
            if (y >= 46 && rowMod > 1) col = roofDark;
            c.px(x, y, col);
        }
        for (let sx = rx + ((Math.floor((y - 16) / 5) % 2) * 4); sx < rx + rw; sx += 8) {
            c.px(sx, y, roofDark);
        }
    }
    // Roof ridge beam, dormer trim & eaves
    c.rect(16, 16, 64, 3, timberHi);
    c.rect(16, 19, 64, 1, timberDark);
    c.rect(8, 50, 80, 4, timber);
    c.rect(8, 50, 80, 1, timberHi);
    c.rect(8, 53, 80, 2, timberDark);

    // Left enclosed stone workshop wall & right open-air smithy bay
    c.rect(12, 54, 72, 34, stoneMid);
    // Warm furnace light cast onto surrounding stonework + staggered ashlar highlights
    for (let y = 55; y < 86; y++) {
        for (let x = 13; x < 48; x++) {
            const blockRow = Math.floor((y - 54) / 6);
            if ((y - 54) % 6 === 1) c.px(x, y, stoneHi);
            else if ((x + blockRow * 7) % 13 === 0) c.px(x, y, stoneDark);
        }
    }
    // Stone courses
    for (let y = 60; y < 88; y += 6) {
        c.rect(12, y, 72, 1, stoneDark);
        for (let x = 16 + ((y % 12) ? 6 : 0); x < 82; x += 12) c.rect(x, y - 5, 1, 5, stoneDark);
    }
    // Timber framing posts with sunlit left bevel
    for (const tx of [12, 48, 79]) {
        const w = tx === 48 ? 4 : 5;
        c.rect(tx, 54, w, 34, timber);
        c.rect(tx, 54, 1, 34, timberHi);
        c.rect(tx + w - 1, 54, 1, 34, timberDark);
    }
    c.rect(12, 85, 72, 3, stoneDark);

    // Glowing furnace arch (left bay) with warm ember spill
    c.rect(19, 60, 24, 25, 0x3b2c26);
    c.rect(20, 62, 22, 23, iron);
    c.rect(21, 59, 20, 4, stoneHi);
    c.ellipse(31, 76, 9, 8, 0xb83814);
    c.ellipse(31, 76, 7, 6, hearthOuter);
    c.ellipse(31, 77, 5, 4, hearthMid);
    c.ellipse(31, 78, 3, 2, hearthCore);
    c.px(27, 68, hearthMid); c.px(35, 67, hearthCore);
    c.rect(20, 82, 22, 4, stoneDark);

    // Open-air smithy bay + Iron Anvil, hanging forged blade & water quench barrel (right bay)
    c.rect(53, 56, 25, 29, 0x241d1a);
    // Wooden tool rack + gleaming forged sword hanging on wall
    c.rect(55, 60, 21, 3, timberHi);
    c.rect(58, 63, 2, 7, 0xb0bec5); c.px(58, 63, 0xeceff1); c.rect(57, 65, 4, 1, 0xd4af37);
    // Water quench barrel (left of bay)
    c.rect(54, 75, 7, 10, timber);
    c.rect(54, 77, 7, 1, iron);
    c.rect(54, 82, 7, 1, iron);
    c.rect(55, 74, 5, 2, 0x4fc3f7);
    // Anvil on oak stump
    c.rect(65, 78, 8, 7, timber);
    c.rect(65, 78, 2, 7, timberHi);
    c.rect(62, 73, 14, 5, iron);
    c.rect(61, 72, 15, 2, ironHi);
    c.rect(66, 77, 6, 2, iron);

    c.outline(0x1b151a);
    return c.to64();
}

function makeOrthogonalMerchantStall() {
    const c = new PxCanvas(64, 64); // -> 128x128 exact manifest dimensions!
    const red = 0xc93b3b;
    const redDark = 0x8f2424;
    const cream = 0xf5ead0;
    const creamDark = 0xd6c39c;
    const wood = 0x996538;
    const woodLight = 0xbd8651;
    const woodDark = 0x5c3a1e;

    // Back canopy shadow
    c.rect(8, 24, 48, 22, 0x2e231c);

    // Striped red & cream awning (straight orthogonal front!)
    for (let y = 10; y < 28; y++) {
        for (let x = 6; x < 58; x++) {
            const stripe = Math.floor((x - 6) / 6) % 2 === 0;
            const isShade = y >= 25;
            c.px(x, y, stripe ? (isShade ? redDark : red) : (isShade ? creamDark : cream));
        }
    }
    // Scalloped awning valance
    for (let x = 6; x < 58; x++) {
        const sc = (x - 6) % 6;
        if (sc >= 1 && sc <= 4) c.px(x, 28, Math.floor((x - 6) / 6) % 2 === 0 ? redDark : creamDark);
        if (sc >= 2 && sc <= 3) c.px(x, 29, Math.floor((x - 6) / 6) % 2 === 0 ? redDark : creamDark);
    }

    // Support posts
    c.rect(8, 28, 4, 28, wood);
    c.rect(8, 28, 1, 28, woodLight);
    c.rect(52, 28, 4, 28, wood);
    c.rect(55, 28, 1, 28, woodDark);

    // Wooden counter
    c.rect(8, 40, 48, 4, woodLight);
    c.rect(8, 44, 48, 13, wood);
    c.rect(8, 55, 48, 2, woodDark);
    for (let x = 16; x < 52; x += 8) c.rect(x, 44, 1, 11, woodDark);

    // Wares displayed on counter (red potions, blue flask, golden coins, herbs!)
    c.rect(14, 35, 5, 5, 0xe53935); c.px(16, 34, 0xf5ead0); c.px(15, 36, 0xffcdd2);
    c.rect(21, 35, 5, 5, 0x2196f3); c.px(23, 34, 0xf5ead0); c.px(22, 36, 0xbbdefb);
    c.rect(30, 36, 8, 4, 0x6ea844); c.px(32, 35, 0xfff6a1); c.px(35, 35, 0xf7b2c4);
    c.rect(42, 36, 7, 4, 0xd4af37); c.rect(43, 35, 5, 1, 0xffe082);

    c.outline(0x1b151a);
    return c.to64();
}

function makeOrthogonalDungeonEntrance() {
    const c = new PxCanvas(96, 80); // -> 192x160 exact manifest dimensions!
    const stoneHi = 0x999082;
    const stoneMid = 0x736b60;
    const stoneDark = 0x4d4740;
    const stoneDeep = 0x2b2724;
    const moss = 0x5c9638;
    const mossHi = 0x7cb84e;
    const runeGlow = 0x4fc3f7;
    const runeCore = 0xe1f5fe;

    // Massive orthogonal carved stone lintel & pillars
    c.rect(10, 12, 76, 62, stoneMid);
    c.rect(10, 12, 76, 4, stoneHi);
    c.rect(14, 8, 68, 6, stoneMid);
    c.rect(14, 8, 68, 2, stoneHi);
    // Stone block joints
    for (let y = 20; y < 74; y += 8) {
        c.rect(10, y, 76, 1, stoneDark);
    }
    c.rect(10, 12, 4, 62, stoneHi);
    c.rect(82, 12, 4, 62, stoneDark);

    // Moss patches draped on top
    c.rect(16, 8, 16, 4, moss); c.rect(18, 8, 10, 2, mossHi);
    c.rect(60, 9, 18, 5, moss); c.rect(62, 9, 12, 2, mossHi);
    c.rect(12, 22, 6, 8, moss);

    // Deep dark arched doorway (center)
    c.rect(31, 30, 34, 44, 0x11131a);
    c.ellipse(48, 32, 17, 10, 0x11131a);
    // Carved stone arch trim
    for (let a = 0; a <= 180; a += 5) {
        const rad = (a * Math.PI) / 180;
        const ax = Math.round(48 + Math.cos(rad) * 18);
        const ay = Math.round(32 - Math.sin(rad) * 11);
        c.rect(ax - 1, ay - 1, 3, 3, stoneHi);
    }
    // Descending stone steps inside doorway
    c.rect(33, 62, 30, 4, stoneDark);
    c.rect(35, 67, 26, 4, stoneMid);
    c.rect(32, 71, 32, 4, stoneHi);

    // Twin glowing cyan rune braziers flanking the archway
    for (const bx of [19, 73]) {
        c.rect(bx - 3, 44, 10, 14, stoneDeep);
        c.rect(bx - 2, 46, 8, 4, stoneDark);
        c.ellipse(bx + 2, 42, 4, 5, runeGlow);
        c.ellipse(bx + 2, 42, 2, 3, runeCore);
    }

    c.outline(0x1b151a);
    return c.to64();
}

function makeOrthogonalAltar() {
    const c = new PxCanvas(48, 48); // -> 96x96 exact manifest dimensions!
    const stoneHi = 0xa39b8e;
    const stoneMid = 0x787166;
    const stoneDark = 0x4e4942;
    const rune = 0x4fc3f7;
    const runeCore = 0xe1f5fe;
    const moss = 0x5c9638;

    // Stepped stone dais
    c.rect(6, 36, 36, 8, stoneDark);
    c.rect(8, 34, 32, 4, stoneMid);
    // Main carved altar pedestal
    c.rect(11, 18, 26, 18, stoneMid);
    c.rect(11, 18, 26, 3, stoneHi);
    c.rect(11, 33, 26, 3, stoneDark);
    // Carved vertical pilasters
    c.rect(13, 21, 3, 12, stoneHi);
    c.rect(32, 21, 3, 12, stoneDark);
    // Glowing cyan rune basin on top + engraved glyph on front
    c.rect(15, 13, 18, 6, stoneHi);
    c.ellipse(24, 14, 7, 3, rune);
    c.ellipse(24, 14, 4, 2, runeCore);
    // Front rune glyph
    c.rect(23, 23, 2, 8, rune);
    c.rect(20, 26, 8, 2, rune);
    c.px(23, 26, runeCore);
    // Tiny moss accents
    c.rect(9, 34, 4, 2, moss);
    c.rect(35, 35, 3, 2, moss);

    c.outline(0x1b151a);
    return c.to64();
}

// ============================================================================
// RUN POLISH PASS
// ============================================================================

console.log('[Polish Pass] Upgrading seamless terrains, 2.5D Dual-Grid banks, orthogonal props, buildings & forest slime...');

const g0 = makeMeadowGrass(0, false, false);
const g1 = makeMeadowGrass(1, false, false);
const g2 = makeMeadowGrass(2, false, false);
const g3 = makeMeadowGrass(3, false, false);
const gw0 = makeMeadowGrass(0, true, false);
const gw1 = makeMeadowGrass(1, true, false);
const gfl = makeMeadowGrass(2, false, true);
const dirt = makeDirtTile(201, false);
const pathPeb = makeDirtTile(209, true);
const bridge = makeBridgeDeck();
const water0 = makeWaterTile(0, false);
const water1 = makeWaterTile(1, false);
const river = makeWaterTile(0, true);
const cliff = makeCliffTile();
const woodFloor = makeInteriorWoodFloor();
const dungeonFloor = makeDungeonFloor();

// Save updated source biome tiles
writePNG(path.join(biomesDir, 'grass_main_0.png'), g0);
writePNG(path.join(biomesDir, 'grass_main_1.png'), g1);
writePNG(path.join(biomesDir, 'grass_main_2.png'), g2);
writePNG(path.join(biomesDir, 'grass_main_3.png'), g3);
writePNG(path.join(biomesDir, 'grass_tall_0.png'), gw0);
writePNG(path.join(biomesDir, 'grass_tall_1.png'), gw1);
writePNG(path.join(biomesDir, 'grass_flowers.png'), gfl);
writePNG(path.join(biomesDir, 'dirt.png'), dirt);
writePNG(path.join(biomesDir, 'path_pebble.png'), pathPeb);
writePNG(path.join(biomesDir, 'bridge_deck.png'), bridge);
writePNG(path.join(biomesDir, 'water_0.png'), water0);
writePNG(path.join(biomesDir, 'water_1.png'), water1);
writePNG(path.join(biomesDir, 'river_current.png'), river);
writePNG(path.join(biomesDir, 'cliff_face.png'), cliff);
writePNG(path.join(biomesDir, 'interior_wood_floor.png'), woodFloor);
writePNG(path.join(biomesDir, 'dungeon_floor.png'), dungeonFloor);

// Recompile meadow_dirt_64.png (512x64, 8 frames)
writePNG(path.join(tilesetDir, 'meadow_dirt_64.png'), packHorizontalStrip([g0, g1, g2, g3, gw0, gw1, dirt, bridge]));

// Recompile biomes_atlas_64.png (1024x64, 16 frames)
const sand = decodePNG(path.join(biomesDir, 'sand.png'));
const mud = decodePNG(path.join(biomesDir, 'mud.png'));
const rockGround = decodePNG(path.join(biomesDir, 'rock_ground.png'));
const cobble = decodePNG(path.join(biomesDir, 'cobblestone.png'));
const swamp = decodePNG(path.join(biomesDir, 'swamp.png'));
const forestFloor = decodePNG(path.join(biomesDir, 'forest_floor.png'));
const mineFloor = decodePNG(path.join(biomesDir, 'mine_floor.png'));

writePNG(path.join(tilesetDir, 'biomes_atlas_64.png'), packHorizontalStrip([
    gfl, gw0, pathPeb, sand, mud, rockGround, cobble,
    water0, water1, river, cliff, swamp, forestFloor, mineFloor, dungeonFloor, woodFloor
]));

// Recompile crisp scalloped Dual-Grid 15-piece wang16 overlays!
writePNG(path.join(tilesetDir, 'grass_dirt_dualgrid_64.png'), buildScallopedDualGrid(dirt, { isWater: false, seed: 11 }));
writePNG(path.join(tilesetDir, 'water_bank_dualgrid_64.png'), buildScallopedDualGrid(water0, { isWater: true, seed: 22 }));
writePNG(path.join(tilesetDir, 'grass_sand_dualgrid_64.png'), buildScallopedDualGrid(sand, { isWater: false, seed: 33 }));
writePNG(path.join(tilesetDir, 'grass_cobble_dualgrid_64.png'), buildScallopedDualGrid(cobble, { isWater: false, seed: 44 }));
writePNG(path.join(tilesetDir, 'forest_dirt_dualgrid_64.png'), buildScallopedDualGrid(forestFloor, { isWater: false, seed: 55 }));

// Update orthogonal props, cliff & Village/Dungeon buildings
writePNG(path.join(propsDir, 'cliff.png'), cliff);
writePNG(path.join(propsDir, 'fence.png'), makeOrthogonalFence());
writePNG(path.join(propsDir, 'sign.png'), makeOrthogonalSign());
writePNG(path.join(propsDir, 'gate_closed.png'), makeOrthogonalGate(false));
writePNG(path.join(propsDir, 'gate_open.png'), makeOrthogonalGate(true));
writePNG(path.join(propsDir, 'workbench.png'), makeOrthogonalWorkbench());
writePNG(path.join(buildingsDir, 'forge.png'), makeOrthogonalForge());
writePNG(path.join(buildingsDir, 'merchant_stall.png'), makeOrthogonalMerchantStall());
writePNG(path.join(buildingsDir, 'dungeon_entrance.png'), makeOrthogonalDungeonEntrance());
writePNG(path.join(buildingsDir, 'altar.png'), makeOrthogonalAltar());

// Upgrade Slime enemy to iconic bouncy forest slime (+ 4-frame telegraph sheet)
const slime0 = makeForestSlime(0);
const slime1 = makeForestSlime(1);
const slime2 = makeForestSlime(2);
const slime3 = makeForestSlime(3);
writePNG(path.join(monDir, 'slime_charger.png'), slime0);
writePNG(path.join(monDir, 'slime_charger_sheet.png'), packHorizontalStrip([slime0, slime1, slime2, slime3]));

// Strip trapped interior white background island inside well.png archway
const wellPath = path.join(buildingsDir, 'well.png');
if (fs.existsSync(wellPath)) {
    const wellImg = decodePNG(wellPath);
    const { width: w, height: h, data } = wellImg;
    for (let y = Math.floor(h * 0.25); y < Math.floor(h * 0.68); y++) {
        for (let x = Math.floor(w * 0.25); x < Math.floor(w * 0.75); x++) {
            const idx = (y * w + x) * 4;
            const r = data[idx], g = data[idx + 1], b = data[idx + 2], a = data[idx + 3];
            // Pure trapped white/near-white background island inside the well roof arch
            if (a > 0 && r >= 235 && g >= 235 && b >= 235) {
                data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0; data[idx + 3] = 0;
            }
        }
    }
    writePNG(wellPath, wellImg);
}

console.log('[Polish Pass] Done! All terrains, Dual-Grid banks, orthogonal props, buildings & forest slime polished.');
