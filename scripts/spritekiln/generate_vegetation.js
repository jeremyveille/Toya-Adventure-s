/**
 * scripts/spritekiln/generate_vegetation.js
 * Phase 2: Generates all coherent vegetation sprites & variants via ComfyUI-SpriteKiln
 * (Qwen Image 2.1 Turbo Int8 + SK_PixelPerfect + SK_BackgroundRemove + Toya Master Palette + SK_Cleanup).
 * Separates pixel-art shadows cleanly and preserves exact manifest dimensions & canopy occlusion.
 */

const fs = require('fs');
const path = require('path');
const { buildSpriteWorkflow, queueAndFetch, MASTER_HEX } = require('./comfy_client');
const { decodePNG, alignToFootAnchor, writePNG, createImage, blit, buildPixelShadow, scaleNearest } = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const propsDir = path.join(rootDir, 'assets/props');
const vegDir = path.join(rootDir, 'assets/props/vegetation');
const force = process.argv.includes('--force');

const VEGETATION = [
    // Canonical existing manifest props (in-place upgrade)
    {
        id: 'tree_large',
        outPath: path.join(propsDir, 'tree_large.png'),
        w: 128, h: 160, genW: 512, genH: 640, pxW: 64, pxH: 80, seed: 2101, colors: 20,
        prompt: 'majestic large ancient medieval fantasy oak tree with lush layered round green leaf canopy and sturdy brown gnarled trunk with roots, three-quarter top-down RPG tree sprite'
    },
    {
        id: 'tree_small',
        outPath: path.join(propsDir, 'tree_small.png'),
        w: 64, h: 96, genW: 512, genH: 640, pxW: 32, pxH: 48, seed: 2102, colors: 16,
        prompt: 'young small lush green fantasy woodland tree with round sunlit leaf crown and slender brown trunk, three-quarter top-down RPG tree sprite'
    },
    {
        id: 'bush',
        outPath: path.join(propsDir, 'bush.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2103, colors: 14,
        prompt: 'lush round leafy green fantasy forest bush with sunlit top-left leaves, three-quarter top-down RPG shrub sprite'
    },
    {
        id: 'herb_patch',
        outPath: path.join(propsDir, 'herb_patch.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2104, colors: 14,
        prompt: 'cluster of bright green medicinal healing herbs with tiny glowing mint-cyan and pale yellow buds, RPG harvestable plant sprite'
    },
    {
        id: 'flower_patch',
        outPath: path.join(propsDir, 'flower_patch.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2105, colors: 16,
        prompt: 'charming cluster of blooming yellow pink and white meadow wildflowers with green leaves, top-down RPG decoration sprite'
    },
    {
        id: 'stump',
        outPath: path.join(propsDir, 'stump.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2106, colors: 14,
        prompt: 'cut oak tree stump with visible pale wood rings, rugged brown bark and small green moss tufts on roots, RPG harvestable wood prop'
    },

    // Expanded Section 6 vegetation catalog & variants (assets/props/vegetation/)
    {
        id: 'tree_oak_var1',
        outPath: path.join(vegDir, 'tree_oak_var1.png'),
        w: 128, h: 160, genW: 512, genH: 640, pxW: 64, pxH: 80, seed: 2110, colors: 20,
        prompt: 'grand sunlit broadleaf fantasy oak tree with warm golden-green sunlit canopy highlights and mossy roots, three-quarter top-down RPG sprite'
    },
    {
        id: 'tree_oak_var2',
        outPath: path.join(vegDir, 'tree_oak_var2.png'),
        w: 128, h: 160, genW: 512, genH: 640, pxW: 64, pxH: 80, seed: 2111, colors: 20,
        prompt: 'wide ancient woodland oak tree with deep emerald foliage clusters and thick twisted bark trunk, three-quarter top-down RPG sprite'
    },
    {
        id: 'tree_small_var1',
        outPath: path.join(vegDir, 'tree_small_var1.png'),
        w: 64, h: 96, genW: 512, genH: 640, pxW: 32, pxH: 48, seed: 2112, colors: 16,
        prompt: 'small blooming fantasy sapling tree with bright spring green foliage and a few pale blossoms, three-quarter top-down RPG sprite'
    },
    {
        id: 'tree_pine',
        outPath: path.join(vegDir, 'tree_pine.png'),
        w: 96, h: 144, genW: 512, genH: 768, pxW: 48, pxH: 72, seed: 2113, colors: 18,
        prompt: 'tall layered evergreen pine conifer tree with dark forest green needle tiers and reddish brown trunk, three-quarter top-down RPG sprite'
    },
    {
        id: 'tree_pine_var1',
        outPath: path.join(vegDir, 'tree_pine_var1.png'),
        w: 96, h: 144, genW: 512, genH: 768, pxW: 48, pxH: 72, seed: 2114, colors: 18,
        prompt: 'slender alpine spruce pine tree with lush stepped dark green boughs and sunlit top-left needles, three-quarter top-down RPG sprite'
    },
    {
        id: 'tree_dead',
        outPath: path.join(vegDir, 'tree_dead.png'),
        w: 96, h: 128, genW: 512, genH: 640, pxW: 48, pxH: 64, seed: 2115, colors: 14,
        prompt: 'weathered leafless dead fantasy tree with gnarled twisted grey-brown branches and cracked bark, three-quarter top-down RPG prop'
    },
    {
        id: 'tree_harvestable',
        outPath: path.join(vegDir, 'tree_harvestable.png'),
        w: 96, h: 128, genW: 512, genH: 640, pxW: 48, pxH: 64, seed: 2116, colors: 18,
        prompt: 'sturdy harvestable lumber birch-oak tree with distinct pale golden bark notch marks and vibrant round green leaf crown, RPG resource tree'
    },
    {
        id: 'stump_mossy',
        outPath: path.join(vegDir, 'stump_mossy.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2117, colors: 14,
        prompt: 'old mossy tree stump with two tiny red mushrooms growing on the side, top-down RPG forest prop'
    },
    {
        id: 'bush_berry',
        outPath: path.join(vegDir, 'bush_berry.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2118, colors: 16,
        prompt: 'plump leafy green wild berry bush covered in ripe bright crimson berries, three-quarter top-down RPG harvestable prop'
    },
    {
        id: 'fern',
        outPath: path.join(vegDir, 'fern.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2119, colors: 12,
        prompt: 'lush spreading woodland forest fern plant with fanning sunlit green fronds, top-down RPG foliage sprite'
    },
    {
        id: 'flower_wild',
        outPath: path.join(vegDir, 'flower_wild.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2120, colors: 16,
        prompt: 'tuft of wild violet lavender and golden sun-daisies in green meadow leaves, top-down RPG decoration sprite'
    },
    {
        id: 'mushroom_patch',
        outPath: path.join(vegDir, 'mushroom_patch.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2121, colors: 14,
        prompt: 'cluster of three fantasy woodland mushrooms with warm red-orange spotted caps and cream stems on small moss tuft, RPG prop'
    },
    {
        id: 'roots',
        outPath: path.join(vegDir, 'roots.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2122, colors: 14,
        prompt: 'gnarled exposed ancient tree roots twisting with patches of green woodland moss, three-quarter top-down RPG ground prop'
    },
    {
        id: 'vines',
        outPath: path.join(vegDir, 'vines.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2123, colors: 14,
        prompt: 'trailing cluster of hanging green ivy vines with tiny sunlit leaves and curling tendrils, pixel art RPG prop'
    },
    {
        id: 'rare_plant',
        outPath: path.join(vegDir, 'rare_plant.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 2124, colors: 16,
        prompt: 'rare magical glowing fantasy moonflower plant with crystal cyan and violet petals and emerald leaves, RPG rare alchemy herb'
    }
];

async function generateAllVegetation() {
    fs.mkdirSync(propsDir, { recursive: true });
    fs.mkdirSync(vegDir, { recursive: true });

    let idx = 0;
    for (const item of VEGETATION) {
        idx++;
        if (!force && fs.existsSync(item.outPath) && item.outPath.includes('vegetation')) {
            console.log(`[${idx}/${VEGETATION.length}] Cached ${item.id}`);
            continue;
        }
        const t0 = Date.now();
        const wf = buildSpriteWorkflow({
            prompt: item.prompt,
            seed: item.seed,
            genWidth: item.genW,
            genHeight: item.genH,
            pixelWidth: item.pxW,
            pixelHeight: item.pxH,
            colors: item.colors,
            paletteHex: MASTER_HEX,
            outline: 'outer_auto',
            prefix: `veg_${item.id}`
        });
        const res = await queueAndFetch(wf);
        const raw = decodePNG(res[0].buffer);
        const aligned = alignToFootAnchor(raw, item.w, item.h, {
            footMarginBottom: Math.max(2, Math.round(item.h * 0.04)),
            maxHeightRatio: 0.90,
            maxWidthRatio: 0.92
        });
        writePNG(item.outPath, aligned);
        console.log(`[${idx}/${VEGETATION.length}] Generated ${item.id} (${item.w}x${item.h}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }

    // Separate crisp pixel-art shadows (no blur, no anti-aliasing)
    writePNG(path.join(propsDir, 'shadow.png'), buildPixelShadow(64, 32));
    writePNG(path.join(vegDir, 'shadow_large.png'), buildPixelShadow(128, 48));

    // Rebuild canopy_wall.png (564x138) seamlessly from our newly generated oak trees!
    const oak0 = decodePNG(path.join(propsDir, 'tree_large.png'));
    const oak1 = decodePNG(path.join(vegDir, 'tree_oak_var1.png'));
    const oak2 = decodePNG(path.join(vegDir, 'tree_oak_var2.png'));
    const canopyWall = createImage(564, 138);
    const placements = [
        { img: oak0, x: -8, y: -18 },
        { img: oak1, x: 74, y: -12 },
        { img: oak2, x: 162, y: -20 },
        { img: oak0, x: 250, y: -14 },
        { img: oak1, x: 340, y: -18 },
        { img: oak2, x: 432, y: -12 }
    ];
    for (const pl of placements) {
        const scaled = scaleNearest(pl.img, 128, 160);
        blit(canopyWall, scaled, pl.x, pl.y);
    }
    writePNG(path.join(propsDir, 'canopy_wall.png'), canopyWall);

    console.log('[Phase 2 Vegetation] All 21 vegetation sprites + separated shadows + canopy_wall exported!');
}

generateAllVegetation().catch(err => {
    console.error('[Phase 2 Vegetation] FAILED:', err);
    process.exit(1);
});
