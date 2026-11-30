/**
 * scripts/spritekiln/png_utils.js
 * Pure Node.js PNG RGBA codec, pixel-art nearest-neighbor scaling,
 * foot-anchor alignment, dual-grid/spritesheet assembly, and QA metrics.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
}

function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
}

function encodePNG(width, height, rgba) {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    const stride = width * 4 + 1;
    const raw = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        raw[y * stride] = 0;
        rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
    }
    const idat = zlib.deflateSync(raw, { level: 9 });
    return Buffer.concat([PNG_SIG, makeChunk('IHDR', ihdr), makeChunk('IDAT', idat), makeChunk('IEND', Buffer.alloc(0))]);
}

function decodePNG(bufferOrPath) {
    const buf = Buffer.isBuffer(bufferOrPath) ? bufferOrPath : fs.readFileSync(bufferOrPath);
    if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIG)) {
        throw new Error('Invalid PNG signature');
    }
    let width = 0, height = 0, bitDepth = 8, colorType = 6;
    let palette = null;
    let trns = null;
    const idats = [];
    let pos = 8;
    while (pos + 12 <= buf.length) {
        const len = buf.readUInt32BE(pos);
        const type = buf.subarray(pos + 4, pos + 8).toString('ascii');
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') {
            width = data.readUInt32BE(0);
            height = data.readUInt32BE(4);
            bitDepth = data[8];
            colorType = data[9];
        } else if (type === 'PLTE') {
            palette = data;
        } else if (type === 'tRNS') {
            trns = data;
        } else if (type === 'IDAT') {
            idats.push(data);
        } else if (type === 'IEND') {
            break;
        }
        pos += 12 + len;
    }
    if (bitDepth !== 8) {
        throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);
    }
    const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : 1;
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const stride = width * channels;
    const scan = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        const rowIn = y * (stride + 1) + 1;
        const rowOut = y * stride;
        for (let i = 0; i < stride; i++) {
            const x = raw[rowIn + i];
            const a = i >= channels ? scan[rowOut + i - channels] : 0;
            const b = y > 0 ? scan[(y - 1) * stride + i] : 0;
            const c = (y > 0 && i >= channels) ? scan[(y - 1) * stride + i - channels] : 0;
            let v = x;
            if (filter === 1) v = (x + a) & 0xff;
            else if (filter === 2) v = (x + b) & 0xff;
            else if (filter === 3) v = (x + ((a + b) >> 1)) & 0xff;
            else if (filter === 4) {
                const p = a + b - c;
                const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
                const pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
                v = (x + pr) & 0xff;
            }
            scan[rowOut + i] = v;
        }
    }

    const rgba = Buffer.alloc(width * height * 4);
    if (colorType === 6) {
        scan.copy(rgba);
    } else if (colorType === 2) {
        for (let i = 0, j = 0; i < scan.length; i += 3, j += 4) {
            rgba[j] = scan[i];
            rgba[j + 1] = scan[i + 1];
            rgba[j + 2] = scan[i + 2];
            rgba[j + 3] = 255;
        }
    } else if (colorType === 3 && palette) {
        for (let i = 0, j = 0; i < scan.length; i++, j += 4) {
            const idx = scan[i];
            rgba[j] = palette[idx * 3] || 0;
            rgba[j + 1] = palette[idx * 3 + 1] || 0;
            rgba[j + 2] = palette[idx * 3 + 2] || 0;
            rgba[j + 3] = (trns && idx < trns.length) ? trns[idx] : 255;
        }
    } else if (colorType === 4) {
        for (let i = 0, j = 0; i < scan.length; i += 2, j += 4) {
            rgba[j] = rgba[j + 1] = rgba[j + 2] = scan[i];
            rgba[j + 3] = scan[i + 1];
        }
    } else {
        for (let i = 0, j = 0; i < scan.length; i++, j += 4) {
            rgba[j] = rgba[j + 1] = rgba[j + 2] = scan[i];
            rgba[j + 3] = 255;
        }
    }
    return { width, height, data: rgba };
}

function writePNG(filePath, img) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, encodePNG(img.width, img.height, img.data));
}

function createImage(width, height) {
    return { width, height, data: Buffer.alloc(width * height * 4, 0) };
}

function scaleNearest(img, targetW, targetH) {
    if (img.width === targetW && img.height === targetH) {
        return { width: img.width, height: img.height, data: Buffer.from(img.data) };
    }
    const out = createImage(targetW, targetH);
    for (let y = 0; y < targetH; y++) {
        const sy = Math.min(img.height - 1, Math.floor((y * img.height) / targetH));
        for (let x = 0; x < targetW; x++) {
            const sx = Math.min(img.width - 1, Math.floor((x * img.width) / targetW));
            const si = (sy * img.width + sx) * 4;
            const di = (y * targetW + x) * 4;
            out.data[di] = img.data[si];
            out.data[di + 1] = img.data[si + 1];
            out.data[di + 2] = img.data[si + 2];
            out.data[di + 3] = img.data[si + 3];
        }
    }
    return out;
}

function hardAlpha(img, threshold = 128) {
    const out = { width: img.width, height: img.height, data: Buffer.from(img.data) };
    for (let i = 0; i < out.data.length; i += 4) {
        if (out.data[i + 3] < threshold) {
            out.data[i] = 0;
            out.data[i + 1] = 0;
            out.data[i + 2] = 0;
            out.data[i + 3] = 0;
        } else {
            out.data[i + 3] = 255;
        }
    }
    return out;
}

function flipHorizontal(img) {
    const out = createImage(img.width, img.height);
    for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
            const si = (y * img.width + (img.width - 1 - x)) * 4;
            const di = (y * img.width + x) * 4;
            out.data[di] = img.data[si];
            out.data[di + 1] = img.data[si + 1];
            out.data[di + 2] = img.data[si + 2];
            out.data[di + 3] = img.data[si + 3];
        }
    }
    return out;
}

function getOpaqueBounds(img, alphaThreshold = 16) {
    let minX = img.width, minY = img.height, maxX = -1, maxY = -1, count = 0;
    for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
            const a = img.data[(y * img.width + x) * 4 + 3];
            if (a >= alphaThreshold) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
                count++;
            }
        }
    }
    if (count === 0) return null;
    return { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1, count };
}

/**
 * Aligns a sprite cleanly into (targetW x targetH) with bottom-center foot anchor.
 * Guarantees consistent silhouette scale and zero vertical foot jitter across frames.
 */
function alignToFootAnchor(img, targetW, targetH, options = {}) {
    const footMarginBottom = options.footMarginBottom !== undefined ? options.footMarginBottom : Math.max(2, Math.round(targetH * 0.05));
    const maxHeightRatio = options.maxHeightRatio !== undefined ? options.maxHeightRatio : 0.86;
    const maxWidthRatio = options.maxWidthRatio !== undefined ? options.maxWidthRatio : 0.88;
    const preserveScale = Boolean(options.preserveScale);

    const clean = hardAlpha(img);
    const bounds = getOpaqueBounds(clean);
    if (!bounds) return createImage(targetW, targetH);

    // Crop to tight opaque content
    const cropped = createImage(bounds.width, bounds.height);
    for (let y = 0; y < bounds.height; y++) {
        for (let x = 0; x < bounds.width; x++) {
            const si = ((bounds.minY + y) * clean.width + (bounds.minX + x)) * 4;
            const di = (y * bounds.width + x) * 4;
            cropped.data[di] = clean.data[si];
            cropped.data[di + 1] = clean.data[si + 1];
            cropped.data[di + 2] = clean.data[si + 2];
            cropped.data[di + 3] = clean.data[si + 3];
        }
    }

    let scaled = cropped;
    if (!preserveScale) {
        const maxW = Math.floor(targetW * maxWidthRatio);
        const maxH = Math.floor(targetH * maxHeightRatio);
        const factor = Math.min(maxW / cropped.width, maxH / cropped.height);
        const newW = Math.max(1, Math.round(cropped.width * factor));
        const newH = Math.max(1, Math.round(cropped.height * factor));
        scaled = scaleNearest(cropped, newW, newH);
    }

    const out = createImage(targetW, targetH);
    const dx = Math.floor((targetW - scaled.width) / 2);
    const dy = Math.max(0, targetH - footMarginBottom - scaled.height);
    blit(out, scaled, dx, dy);
    return out;
}

/**
 * Aligns an icon centered inside (targetW x targetH) with padding.
 */
function alignCentered(img, targetW, targetH, paddingRatio = 0.08) {
    const clean = hardAlpha(img);
    const bounds = getOpaqueBounds(clean);
    if (!bounds) return createImage(targetW, targetH);

    const cropped = createImage(bounds.width, bounds.height);
    for (let y = 0; y < bounds.height; y++) {
        for (let x = 0; x < bounds.width; x++) {
            const si = ((bounds.minY + y) * clean.width + (bounds.minX + x)) * 4;
            const di = (y * bounds.width + x) * 4;
            cropped.data[di] = clean.data[si];
            cropped.data[di + 1] = clean.data[si + 1];
            cropped.data[di + 2] = clean.data[si + 2];
            cropped.data[di + 3] = clean.data[si + 3];
        }
    }

    const maxW = Math.floor(targetW * (1 - paddingRatio * 2));
    const maxH = Math.floor(targetH * (1 - paddingRatio * 2));
    const factor = Math.min(maxW / cropped.width, maxH / cropped.height);
    const newW = Math.max(1, Math.round(cropped.width * factor));
    const newH = Math.max(1, Math.round(cropped.height * factor));
    const scaled = scaleNearest(cropped, newW, newH);

    const out = createImage(targetW, targetH);
    const dx = Math.floor((targetW - scaled.width) / 2);
    const dy = Math.floor((targetH - scaled.height) / 2);
    blit(out, scaled, dx, dy);
    return out;
}

function blit(dst, src, dx, dy) {
    for (let y = 0; y < src.height; y++) {
        const ty = dy + y;
        if (ty < 0 || ty >= dst.height) continue;
        for (let x = 0; x < src.width; x++) {
            const tx = dx + x;
            if (tx < 0 || tx >= dst.width) continue;
            const si = (y * src.width + x) * 4;
            const sa = src.data[si + 3];
            if (sa === 0) continue;
            const di = (ty * dst.width + tx) * 4;
            if (sa === 255) {
                dst.data[di] = src.data[si];
                dst.data[di + 1] = src.data[si + 1];
                dst.data[di + 2] = src.data[si + 2];
                dst.data[di + 3] = 255;
            } else {
                const a = sa / 255;
                const inv = 1 - a;
                dst.data[di] = Math.round(src.data[si] * a + dst.data[di] * inv);
                dst.data[di + 1] = Math.round(src.data[si + 1] * a + dst.data[di + 1] * inv);
                dst.data[di + 2] = Math.round(src.data[si + 2] * a + dst.data[di + 2] * inv);
                dst.data[di + 3] = Math.min(255, Math.round(sa + dst.data[di + 3] * inv));
            }
        }
    }
}

function cropRect(img, sx, sy, sw, sh) {
    const out = createImage(sw, sh);
    for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
            const si = ((sy + y) * img.width + (sx + x)) * 4;
            const di = (y * sw + x) * 4;
            out.data[di] = img.data[si];
            out.data[di + 1] = img.data[si + 1];
            out.data[di + 2] = img.data[si + 2];
            out.data[di + 3] = img.data[si + 3];
        }
    }
    return out;
}

function packHorizontalStrip(frames) {
    if (!frames.length) throw new Error('Empty frame list');
    const fw = frames[0].width;
    const fh = frames[0].height;
    const out = createImage(fw * frames.length, fh);
    frames.forEach((f, i) => blit(out, f, i * fw, 0));
    return out;
}

function packGridSheet(rows) {
    if (!rows.length || !rows[0].length) throw new Error('Empty grid');
    const fw = rows[0][0].width;
    const fh = rows[0][0].height;
    const cols = rows[0].length;
    const out = createImage(fw * cols, fh * rows.length);
    for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
            blit(out, rows[r][c], c * fw, r * fh);
        }
    }
    return out;
}

/**
 * Removes a chroma-key color (used to turn SK_Tileset wang16 lower terrain into alpha=0
 * so the dual-grid overlay renders cleanly over any grass variant in TerrainRenderer).
 */
function keyColorToTransparent(img, r, g, b, tolerance = 28) {
    const out = { width: img.width, height: img.height, data: Buffer.from(img.data) };
    for (let i = 0; i < out.data.length; i += 4) {
        const dr = Math.abs(out.data[i] - r);
        const dg = Math.abs(out.data[i + 1] - g);
        const db = Math.abs(out.data[i + 2] - b);
        if (dr <= tolerance && dg <= tolerance && db <= tolerance) {
            out.data[i] = 0;
            out.data[i + 1] = 0;
            out.data[i + 2] = 0;
            out.data[i + 3] = 0;
        }
    }
    return out;
}

/**
 * Generates a pure 15-piece Dual-Grid (16 frames, 1024x64) RGBA overlay strip from a
 * seamless 64x64 overlay tile (e.g. dirt, water, sand, cobble) with organic pixel-art
 * edges and dark/highlight rim shading matching top-left sunlight.
 */
function buildDualGridOverlayStrip(tileImg, options = {}) {
    const ts = tileImg.width;
    const rimDarkHex = options.rimDarkHex !== undefined ? options.rimDarkHex : 0x3d3036;
    const rimLightHex = options.rimLightHex !== undefined ? options.rimLightHex : 0xdec28c;
    const edgeNoise = options.edgeNoise !== undefined ? options.edgeNoise : 0.18;
    const noiseCells = options.noiseCells || 4;
    const seed = options.seed || 7;
    const pixelStep = options.pixelStep || 2; // crisp 2px pixel-art clusters on 64x64

    const dr = (rimDarkHex >> 16) & 255, dg = (rimDarkHex >> 8) & 255, db = rimDarkHex & 255;
    const lr = (rimLightHex >> 16) & 255, lg = (rimLightHex >> 8) & 255, lb = rimLightHex & 255;

    function hashCell(cx, cy) {
        let n = (cx * 374761393 + cy * 668265263 + seed * 1442695041) ^ 0x5bf03635;
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    }

    // Smooth periodic bilinear value noise (identical to SpriteKiln SK_Tileset._periodic_noise)
    function periodicNoise(u, v) {
        const fx = u * noiseCells;
        const fy = v * noiseCells;
        const x0 = Math.floor(fx) % noiseCells;
        const y0 = Math.floor(fy) % noiseCells;
        const x1 = (x0 + 1) % noiseCells;
        const y1 = (y0 + 1) % noiseCells;
        const tx = fx - Math.floor(fx);
        const ty = fy - Math.floor(fy);
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const v00 = hashCell(x0, y0);
        const v10 = hashCell(x1, y0);
        const v01 = hashCell(x0, y1);
        const v11 = hashCell(x1, y1);
        const top = v00 * (1 - sx) + v10 * sx;
        const bot = v01 * (1 - sx) + v11 * sx;
        return top * (1 - sy) + bot * sy;
    }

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

        const gridW = Math.floor(ts / pixelStep);
        const gridH = Math.floor(ts / pixelStep);
        const inside = new Uint8Array(gridW * gridH);

        for (let gy = 0; gy < gridH; gy++) {
            const v = (gy + 0.5) / gridH;
            for (let gx = 0; gx < gridW; gx++) {
                const u = (gx + 0.5) / gridW;
                const top = tl * (1 - u) + tr * u;
                const bot = bl * (1 - u) + br * u;
                const val = top * (1 - v) + bot * v;
                const n = (periodicNoise(u, v) - 0.5) * edgeNoise;
                const threshold = (mask === 15) ? -1 : 0.48;
                if (val + n >= threshold) {
                    inside[gy * gridW + gx] = 1;
                }
            }
        }

        for (let gy = 0; gy < gridH; gy++) {
            for (let gx = 0; gx < gridW; gx++) {
                if (!inside[gy * gridW + gx]) continue;
                const upEmpty = gy > 0 && !inside[(gy - 1) * gridW + gx];
                const leftEmpty = gx > 0 && !inside[gy * gridW + (gx - 1)];
                const downEmpty = gy < gridH - 1 && !inside[(gy + 1) * gridW + gx];
                const rightEmpty = gx < gridW - 1 && !inside[gy * gridW + (gx + 1)];
                const isTopLeftRim = (upEmpty || leftEmpty);
                const isBotRightRim = (downEmpty || rightEmpty);

                for (let py = 0; py < pixelStep; py++) {
                    for (let px = 0; px < pixelStep; px++) {
                        const x = gx * pixelStep + px;
                        const y = gy * pixelStep + py;
                        const i = (y * ts + x) * 4;
                        let r = tileImg.data[i], g = tileImg.data[i + 1], b = tileImg.data[i + 2];
                        if (isTopLeftRim) {
                            r = Math.round(r * 0.55 + dr * 0.45);
                            g = Math.round(g * 0.55 + dg * 0.45);
                            b = Math.round(b * 0.55 + db * 0.45);
                        } else if (isBotRightRim) {
                            r = Math.round(r * 0.72 + lr * 0.28);
                            g = Math.round(g * 0.72 + lg * 0.28);
                            b = Math.round(b * 0.72 + lb * 0.28);
                        }
                        frame.data[i] = r;
                        frame.data[i + 1] = g;
                        frame.data[i + 2] = b;
                        frame.data[i + 3] = 255;
                    }
                }
            }
        }
        frames.push(frame);
    }
    return packHorizontalStrip(frames);
}

/**
 * Creates a crisp pixel-art contact shadow ellipse on transparent background.
 */
function buildPixelShadow(width = 64, height = 32) {
    const out = createImage(width, height);
    const step = 2;
    const cx = width / 2;
    const cy = height / 2;
    const rx = width * 0.42;
    const ry = height * 0.36;
    for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
            const dx = (x + 1 - cx) / rx;
            const dy = (y + 1 - cy) / ry;
            const d2 = dx * dx + dy * dy;
            if (d2 <= 1.0) {
                const alpha = d2 <= 0.55 ? 115 : 64;
                for (let py = 0; py < step; py++) {
                    for (let px = 0; px < step; px++) {
                        const i = ((y + py) * width + (x + px)) * 4;
                        out.data[i] = 27;
                        out.data[i + 1] = 21;
                        out.data[i + 2] = 26;
                        out.data[i + 3] = alpha;
                    }
                }
            }
        }
    }
    return out;
}

module.exports = {
    PNG_SIG,
    encodePNG,
    decodePNG,
    writePNG,
    createImage,
    scaleNearest,
    hardAlpha,
    flipHorizontal,
    getOpaqueBounds,
    alignToFootAnchor,
    alignCentered,
    blit,
    cropRect,
    packHorizontalStrip,
    packGridSheet,
    keyColorToTransparent,
    buildDualGridOverlayStrip,
    buildPixelShadow
};
