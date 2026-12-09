"""
scripts/spritekiln/refine_sheet_sk.py
Reusable SpriteKiln post-processor for high-res multi-frame spritesheets (Qwen-Image 2.1 HQ RGBA or white-bg).
Uses official ComfyUI-SpriteKiln nodes (SK_PixelPerfect, SK_Palette, SK_Cleanup) + connected-component
sprite grouping (no neighbor bleed, no clipped sword/VFX tips) + locked foot-anchor placement.
"""
import argparse
import importlib.util
import os
import sys
import types
from collections import deque

import numpy as np
from PIL import Image

COMFY_DIR = os.environ.get(
    "COMFY_DIR",
    r"C:\Users\jerem\AppData\Local\Comfy-Desktop\ComfyUI-Installs\ComfyUI\ComfyUI",
)
SK_DIR = os.path.join(COMFY_DIR, "custom_nodes")
sys.path.insert(0, COMFY_DIR)
sys.path.insert(0, SK_DIR)

pkg_dir = os.path.join(SK_DIR, "ComfyUI-SpriteKiln")
pkg = types.ModuleType("ComfyUI_SpriteKiln")
pkg.__path__ = [pkg_dir]
sys.modules["ComfyUI_SpriteKiln"] = pkg

for modname in ("sk_core", "palettes", "nodes_pixel"):
    spec = importlib.util.spec_from_file_location(
        f"ComfyUI_SpriteKiln.{modname}", os.path.join(pkg_dir, f"{modname}.py")
    )
    mod = importlib.util.module_from_spec(spec)
    sys.modules[f"ComfyUI_SpriteKiln.{modname}"] = mod
    spec.loader.exec_module(mod)

core = sys.modules["ComfyUI_SpriteKiln.sk_core"]
nodes_pixel = sys.modules["ComfyUI_SpriteKiln.nodes_pixel"]


def extract_fg_mask(rgba):
    """Uses native RGBA alpha if present (>15% transparent), else border-floods flat background."""
    arr = rgba[..., :3]
    alpha = rgba[..., 3]
    if float((alpha < 128).mean()) > 0.15:
        return alpha >= 160

    H, W = arr.shape[:2]
    corner = arr[0, 0].astype(np.int16)
    diff = np.abs(arr.astype(np.int16) - corner[None, None, :]).max(axis=2)
    is_bg_cand = diff <= 26
    bg = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if is_bg_cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if is_bg_cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < H and 0 <= nx < W and not bg[ny, nx] and is_bg_cand[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    return ~bg


def segment_sprites(arr, fg, rows, cols):
    """Groups connected components into rows*cols sprites without clipping detached VFX/weapons."""
    H, W = fg.shape
    labels = np.zeros((H, W), dtype=np.int32)
    comps = []
    cur_id = 0
    for y in range(H):
        for x in range(W):
            if fg[y, x] and labels[y, x] == 0:
                cur_id += 1
                dq = deque([(y, x)])
                labels[y, x] = cur_id
                ys_l, xs_l = [], []
                while dq:
                    py, px = dq.popleft()
                    ys_l.append(py)
                    xs_l.append(px)
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if dy == 0 and dx == 0:
                                continue
                            ny, nx = py + dy, px + dx
                            if 0 <= ny < H and 0 <= nx < W and fg[ny, nx] and labels[ny, nx] == 0:
                                labels[ny, nx] = cur_id
                                dq.append((ny, nx))
                if len(ys_l) < 20:
                    continue
                ya = np.array(ys_l, dtype=np.int32)
                xa = np.array(xs_l, dtype=np.int32)
                comps.append({
                    "ys": ya, "xs": xa, "area": len(ya),
                    "cy": float(ya.mean()), "cx": float(xa.mean()),
                    "y0": int(ya.min()), "y1": int(ya.max()) + 1,
                    "x0": int(xa.min()), "x1": int(xa.max()) + 1,
                })

    expected = rows * cols
    if len(comps) < expected:
        # Fallback to uniform grid cells if fewer components detected than expected
        cells = []
        for r in range(rows):
            row_cells = []
            y0, y1 = round(r * H / rows), round((r + 1) * H / rows)
            for c in range(cols):
                x0, x1 = round(c * W / cols), round((c + 1) * W / cols)
                sub_fg = fg[y0:y1, x0:x1]
                ys, xs = np.where(sub_fg)
                if len(ys) == 0:
                    row_cells.append((np.zeros((8, 8, 3), np.uint8), np.zeros((8, 8), np.float32)))
                else:
                    by0, by1 = y0 + int(ys.min()), y0 + int(ys.max()) + 1
                    bx0, bx1 = x0 + int(xs.min()), x0 + int(xs.max()) + 1
                    row_cells.append((arr[by0:by1, bx0:bx1].copy(), fg[by0:by1, bx0:bx1].astype(np.float32)))
            cells.append(row_cells)
        return cells

    comps_sorted = sorted(comps, key=lambda c: -c["area"])
    bodies = sorted(comps_sorted[:expected], key=lambda b: b["cy"])
    extras = comps_sorted[expected:]
    grid_groups = []
    for r in range(rows):
        row_bodies = sorted(bodies[r * cols:(r + 1) * cols], key=lambda b: b["cx"])
        grid_groups.append([[b] for b in row_bodies])

    max_row_dy = H / max(1, rows) * 0.65
    for ex in extras:
        best_rc, best_dist = None, 1e9
        step_e = max(1, len(ex["ys"]) // 80)
        eys, exs = ex["ys"][::step_e], ex["xs"][::step_e]
        for r in range(rows):
            for c in range(cols):
                b = grid_groups[r][c][0]
                if abs(ex["cy"] - b["cy"]) > max_row_dy:
                    continue
                step_b = max(1, len(b["ys"]) // 250)
                bys, bxs = b["ys"][::step_b], b["xs"][::step_b]
                d2 = (eys[:, None] - bys[None, :]) ** 2 + (exs[:, None] - bxs[None, :]) ** 2
                md = float(np.sqrt(d2.min()))
                if md < best_dist:
                    best_dist = md
                    best_rc = (r, c)
        if best_rc is not None and best_dist <= max(95.0, W * 0.08):
            grid_groups[best_rc[0]][best_rc[1]].append(ex)

    cells = []
    for r in range(rows):
        row_cells = []
        for c in range(cols):
            grp = grid_groups[r][c]
            y0 = min(g["y0"] for g in grp)
            y1 = max(g["y1"] for g in grp)
            x0 = min(g["x0"] for g in grp)
            x1 = max(g["x1"] for g in grp)
            sub_rgb = np.zeros((y1 - y0, x1 - x0, 3), dtype=np.uint8)
            sub_a = np.zeros((y1 - y0, x1 - x0), dtype=np.float32)
            for g in grp:
                sub_rgb[g["ys"] - y0, g["xs"] - x0] = arr[g["ys"], g["xs"]]
                sub_a[g["ys"] - y0, g["xs"] - x0] = 1.0
            row_cells.append((sub_rgb, sub_a))
        cells.append(row_cells)
    return cells


def main():
    parser = argparse.ArgumentParser(description="Refine a high-res spritesheet via ComfyUI-SpriteKiln")
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--preview", default=None)
    parser.add_argument("--palette-ref", default=None)
    parser.add_argument("--rows", type=int, default=4)
    parser.add_argument("--cols", type=int, default=6)
    parser.add_argument("--frame-w", type=int, default=64)
    parser.add_argument("--frame-h", type=int, default=96)
    parser.add_argument("--foot-y", type=int, default=91)
    parser.add_argument("--target-body-h", type=int, default=68)
    parser.add_argument("--colors", type=int, default=48)
    parser.add_argument("--outline", default="none")
    args = parser.parse_args()

    rgba = np.array(Image.open(args.input).convert("RGBA"), dtype=np.uint8)
    arr = rgba[..., :3]
    fg = extract_fg_mask(rgba)
    cells = segment_sprites(arr, fg, args.rows, args.cols)

    col0_heights = [cells[r][0][0].shape[0] for r in range(args.rows) if cells[r][0][0].shape[0] > 8]
    ref_h = float(np.median(col0_heights)) if col0_heights else float(args.frame_h)
    uniform_scale = min(args.target_body_h / max(1.0, ref_h), (args.frame_h - 4) / max(1.0, ref_h))

    pixel_node = nodes_pixel.SK_PixelPerfect()
    pal_node = nodes_pixel.SK_Palette()
    clean_node = nodes_pixel.SK_Cleanup()

    pix_frames = []
    for r in range(args.rows):
        for c in range(args.cols):
            rgb, a = cells[r][c]
            sh, sw = rgb.shape[:2]
            tw = max(4, min(args.frame_w, int(round(sw * uniform_scale))))
            th = max(4, min(args.frame_h - 2, int(round(sh * uniform_scale))))
            t_in = core.join_tensor([(rgb, a)], force_alpha=True)
            t_pix, _, _ = pixel_node.run(
                t_in, mode="fixed_size", width=tw, height=th, scale=1, method="dominant", pre_colors=64
            )
            p_rgb, p_a = core.split_tensor(t_pix)[0]
            a_bin = p_a >= 0.5
            ys, xs = np.where(a_bin)
            canv_rgb = np.zeros((args.frame_h, args.frame_w, 3), dtype=np.uint8)
            canv_a = np.zeros((args.frame_h, args.frame_w), dtype=np.float32)
            if len(ys) > 0:
                bottom, top = int(ys.max()), int(ys.min())
                band = max(2, int(round((bottom - top + 1) * 0.14)))
                feet_xs = xs[ys > bottom - band]
                foot_cx = float(np.mean(feet_xs)) if len(feet_xs) else (tw / 2.0)
                dy = max(-top, min(args.frame_h - 1 - bottom, args.foot_y - bottom))
                dx = max(0, min(args.frame_w - tw, int(round(args.frame_w / 2.0 - foot_cx))))
                sy0 = max(0, -dy)
                dy0 = max(0, dy)
                bh_c = min(th - sy0, args.frame_h - dy0)
                canv_rgb[dy0:dy0 + bh_c, dx:dx + tw] = p_rgb[sy0:sy0 + bh_c, :]
                canv_a[dy0:dy0 + bh_c, dx:dx + tw] = p_a[sy0:sy0 + bh_c, :]
            pix_frames.append((canv_rgb, canv_a))

    batch = core.join_tensor(pix_frames, force_alpha=True)
    if args.palette_ref and os.path.exists(args.palette_ref):
        ref_np = np.array(Image.open(args.palette_ref).convert("RGBA"))
        ref_cols, _ = core.unique_colors([ref_np[..., :3]], [(ref_np[..., 3] > 128).astype(np.float32)])
        accent = core.parse_hex_palette("#ffffff #e8fbff #b8f2ff #6ce0ff #28b8e8 #1488c4 #d8e4ec #aebbc7 #7e8d9c #505d6b #1a1418")
        merged_hex = core.palette_to_hex(np.unique(np.concatenate([ref_cols, accent], axis=0), axis=0))
        batch_pal, _, _ = pal_node.run(
            batch, source="hex", colors=args.colors, preset="Endesga 32",
            dither="none", dither_strength=0.0, shared_palette=True, hex_palette=merged_hex,
        )
    else:
        batch_pal, _, _ = pal_node.run(
            batch, source="auto", colors=args.colors, preset="Endesga 32",
            dither="none", dither_strength=0.0, shared_palette=True,
        )

    (batch_clean,) = clean_node.run(
        batch_pal, speck_size=2, max_contrast=0.10,
        outline=args.outline, outline_color="#1a1418", outline_diagonal=False, darken=0.45,
    )

    out_frames = core.split_tensor(batch_clean)
    sheet_rgba = np.zeros((args.rows * args.frame_h, args.cols * args.frame_w, 4), dtype=np.uint8)
    for i, (frgb, fa) in enumerate(out_frames):
        r, c = divmod(i, args.cols)
        y0, x0 = r * args.frame_h, c * args.frame_w
        a_u8 = np.where(fa >= 0.5, 255, 0).astype(np.uint8)
        sheet_rgba[y0:y0 + args.frame_h, x0:x0 + args.frame_w, :3] = np.where(a_u8[..., None] > 0, frgb, 0)
        sheet_rgba[y0:y0 + args.frame_h, x0:x0 + args.frame_w, 3] = a_u8

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    Image.fromarray(sheet_rgba, "RGBA").save(args.output)
    print(f"[SpriteKiln Refine] Saved {args.output} ({sheet_rgba.shape[1]}x{sheet_rgba.shape[0]})")

    if args.preview:
        H2, W2 = sheet_rgba.shape[:2]
        bg = np.zeros((H2, W2, 3), dtype=np.uint8)
        yy, xx = np.indices((H2, W2))
        chk = ((yy // 8 + xx // 8) % 2) == 0
        bg[chk] = [56, 72, 54]
        bg[~chk] = [48, 64, 46]
        af = sheet_rgba[..., 3:4].astype(np.float32) / 255.0
        comp = (sheet_rgba[..., :3] * af + bg * (1.0 - af)).astype(np.uint8)
        Image.fromarray(comp, "RGB").resize((W2 * 2, H2 * 2), Image.NEAREST).save(args.preview)
        print(f"[SpriteKiln Refine] Preview saved {args.preview}")


if __name__ == "__main__":
    main()
