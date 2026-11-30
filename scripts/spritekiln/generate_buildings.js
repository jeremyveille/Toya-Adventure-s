/**
 * scripts/spritekiln/generate_buildings.js
 * Phase 3: Generates all medieval buildings, modular architectural props, bridges, ruins,
 * statues, altars, cave/dungeon entrances, rocks, and interactive props via ComfyUI-SpriteKiln.
 */

const fs = require('fs');
const path = require('path');
const { buildSpriteWorkflow, queueAndFetch, MASTER_HEX } = require('./comfy_client');
const { decodePNG, alignToFootAnchor, writePNG } = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const propsDir = path.join(rootDir, 'assets/props');
const bldDir = path.join(rootDir, 'assets/props/buildings');
const force = process.argv.includes('--force');

const BUILDINGS_AND_PROPS = [
    // Canonical existing props upgraded in-place (strictly preserving manifest dimensions)
    {
        id: 'house',
        outPath: path.join(propsDir, 'house.png'),
        w: 192, h: 240, genW: 640, genH: 768, pxW: 96, pxH: 120, seed: 3101, colors: 26,
        prompt: 'cozy medieval fantasy half-timbered cottage house with warm terracotta shingled pitched roof, stone foundation, wooden front door and warm glowing window, three-quarter top-down RPG building sprite'
    },
    {
        id: 'workbench',
        outPath: path.join(propsDir, 'workbench.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3102, colors: 18,
        prompt: 'sturdy medieval wooden crafting workbench table with carpenter tools, hammer, wood planks and parchment blueprint on top, three-quarter top-down RPG prop'
    },
    {
        id: 'chest_closed',
        outPath: path.join(propsDir, 'chest_closed.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3103, colors: 16,
        prompt: 'closed medieval wooden treasure chest with forged bronze iron bands and golden lock clasp, three-quarter top-down RPG prop'
    },
    {
        id: 'chest_opened',
        outPath: path.join(propsDir, 'chest_opened.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3104, colors: 18,
        prompt: 'open medieval wooden treasure chest with lid flipped back revealing sparkling golden coins and gems inside, three-quarter top-down RPG prop'
    },
    {
        id: 'sign',
        outPath: path.join(propsDir, 'sign.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3105, colors: 14,
        prompt: 'medieval wooden village signpost board on sturdy oak post with directional arrow plank, three-quarter top-down RPG prop'
    },
    {
        id: 'fence',
        outPath: path.join(propsDir, 'fence.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3106, colors: 14,
        prompt: 'horizontal rustic wooden village fence rail section with two weathered oak posts, three-quarter top-down RPG prop'
    },
    {
        id: 'gate_closed',
        outPath: path.join(propsDir, 'gate_closed.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3107, colors: 16,
        prompt: 'closed medieval timber and wrought iron village barrier gate between two sturdy wooden pillars, three-quarter top-down RPG prop'
    },
    {
        id: 'gate_open',
        outPath: path.join(propsDir, 'gate_open.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3108, colors: 16,
        prompt: 'open medieval timber village gate with double wooden doors swung wide open on left and right posts leaving clear center path, three-quarter top-down RPG prop'
    },
    {
        id: 'ruin',
        outPath: path.join(propsDir, 'ruin.png'),
        w: 64, h: 80, genW: 512, genH: 640, pxW: 32, pxH: 40, seed: 3109, colors: 16,
        prompt: 'broken ancient mossy carved stone pillar ruin with weathered runes and vines, three-quarter top-down fantasy RPG prop'
    },
    {
        id: 'rock',
        outPath: path.join(propsDir, 'rock.png'),
        w: 64, h: 48, genW: 512, genH: 384, pxW: 32, pxH: 24, seed: 3110, colors: 12,
        prompt: 'rounded mossy grey mountain boulder rock with top-left sunlight highlights and dark cracks, three-quarter top-down RPG prop'
    },
    {
        id: 'rock_small',
        outPath: path.join(propsDir, 'rock_small.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3111, colors: 12,
        prompt: 'small cluster of two natural grey stones and pebbles with tiny grass blades, three-quarter top-down RPG prop'
    },
    {
        id: 'rock_large',
        outPath: path.join(propsDir, 'rock_large.png'),
        w: 96, h: 80, genW: 640, genH: 512, pxW: 48, pxH: 40, seed: 3112, colors: 14,
        prompt: 'large rugged fantasy granite rock outcrop boulder with layered crags and green moss patch, three-quarter top-down RPG prop'
    },

    // Section 7 Expanded Medieval Buildings & World Props (assets/props/buildings/)
    {
        id: 'house_alt',
        outPath: path.join(bldDir, 'house_alt.png'),
        w: 192, h: 240, genW: 640, genH: 768, pxW: 96, pxH: 120, seed: 3120, colors: 26,
        prompt: 'medieval fantasy stone and timber village house with slate blue-grey shingled roof, brick chimney and flower window box, three-quarter top-down RPG building'
    },
    {
        id: 'inn',
        outPath: path.join(bldDir, 'inn.png'),
        w: 256, h: 256, genW: 768, genH: 768, pxW: 128, pxH: 128, seed: 3121, colors: 28,
        prompt: 'large welcoming two-story medieval fantasy tavern inn with warm amber shingled roof, hanging wooden mug sign, timber beams and warm glowing windows, three-quarter top-down RPG building'
    },
    {
        id: 'forge',
        outPath: path.join(bldDir, 'forge.png'),
        w: 192, h: 192, genW: 640, genH: 640, pxW: 96, pxH: 96, seed: 3122, colors: 24,
        prompt: 'medieval fantasy blacksmith forge workshop with stone chimney furnace glowing orange embers, wooden canopy roof, iron anvil and water trough, three-quarter top-down RPG building'
    },
    {
        id: 'craft_atelier',
        outPath: path.join(bldDir, 'craft_atelier.png'),
        w: 192, h: 192, genW: 640, genH: 640, pxW: 96, pxH: 96, seed: 3123, colors: 24,
        prompt: 'medieval artisan crafting workshop hut with open awning, stacked lumber, pottery shelf and wooden roof, three-quarter top-down RPG building'
    },
    {
        id: 'merchant_stall',
        outPath: path.join(bldDir, 'merchant_stall.png'),
        w: 128, h: 128, genW: 512, genH: 512, pxW: 64, pxH: 64, seed: 3124, colors: 22,
        prompt: 'medieval market merchant stall with red and cream striped cloth awning canopy, wooden counter displaying potions, bread and woven baskets, three-quarter top-down RPG prop'
    },
    {
        id: 'warehouse',
        outPath: path.join(bldDir, 'warehouse.png'),
        w: 224, h: 224, genW: 768, genH: 768, pxW: 112, pxH: 112, seed: 3125, colors: 24,
        prompt: 'sturdy medieval wooden guild storehouse barn with wide double cargo doors, iron hinges, pulley beam and pitched timber roof, three-quarter top-down RPG building'
    },
    {
        id: 'bridge_wood',
        outPath: path.join(bldDir, 'bridge_wood.png'),
        w: 128, h: 64, genW: 768, genH: 384, pxW: 64, pxH: 32, seed: 3126, colors: 18,
        prompt: 'medieval arched oak wooden river bridge with timber planks and sturdy side railings, three-quarter top-down RPG prop'
    },
    {
        id: 'bridge_stone',
        outPath: path.join(bldDir, 'bridge_stone.png'),
        w: 128, h: 64, genW: 768, genH: 384, pxW: 64, pxH: 32, seed: 3127, colors: 18,
        prompt: 'ancient medieval cobblestone arched stone bridge with weathered grey parapet walls and tiny moss tufts, three-quarter top-down RPG prop'
    },
    {
        id: 'well',
        outPath: path.join(bldDir, 'well.png'),
        w: 96, h: 96, genW: 512, genH: 512, pxW: 48, pxH: 48, seed: 3128, colors: 20,
        prompt: 'medieval village stone water well with shingled wooden mini roof, rope crank and hanging oak bucket, three-quarter top-down RPG prop'
    },
    {
        id: 'barrel',
        outPath: path.join(bldDir, 'barrel.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3129, colors: 14,
        prompt: 'sturdy medieval oak wood barrel with dark iron hoops, three-quarter top-down RPG prop'
    },
    {
        id: 'crate',
        outPath: path.join(bldDir, 'crate.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3130, colors: 14,
        prompt: 'medieval nailed wooden supply crate box with diagonal timber brace, three-quarter top-down RPG prop'
    },
    {
        id: 'lantern',
        outPath: path.join(bldDir, 'lantern.png'),
        w: 64, h: 64, genW: 512, genH: 512, pxW: 32, pxH: 32, seed: 3131, colors: 16,
        prompt: 'medieval wrought iron street lamp post with warm glowing golden glass lantern hanging on bracket, three-quarter top-down RPG prop'
    },
    {
        id: 'statue',
        outPath: path.join(bldDir, 'statue.png'),
        w: 64, h: 96, genW: 512, genH: 640, pxW: 32, pxH: 48, seed: 3132, colors: 16,
        prompt: 'weathered ancient stone guardian owl-knight statue on carved pedestal with moss accents, original fantasy RPG prop'
    },
    {
        id: 'altar',
        outPath: path.join(bldDir, 'altar.png'),
        w: 96, h: 96, genW: 512, genH: 512, pxW: 48, pxH: 48, seed: 3133, colors: 18,
        prompt: 'ancient stone sanctuary altar shrine with glowing cyan runic crystal basin and mossy steps, three-quarter top-down fantasy RPG prop'
    },
    {
        id: 'cave_entrance',
        outPath: path.join(bldDir, 'cave_entrance.png'),
        w: 160, h: 128, genW: 640, genH: 512, pxW: 80, pxH: 64, seed: 3134, colors: 20,
        prompt: 'rugged natural mountain rock cave entrance archway with dark shadowy cavern opening, timber support beams and moss, three-quarter top-down RPG prop'
    },
    {
        id: 'dungeon_entrance',
        outPath: path.join(bldDir, 'dungeon_entrance.png'),
        w: 192, h: 160, genW: 640, genH: 512, pxW: 96, pxH: 80, seed: 3135, colors: 22,
        prompt: 'imposing ancient stone dungeon portal entrance with carved weathered archway, stone steps descending into darkness, glowing blue rune stones and twin braziers, three-quarter top-down RPG prop'
    }
];

async function generateAllBuildings() {
    fs.mkdirSync(propsDir, { recursive: true });
    fs.mkdirSync(bldDir, { recursive: true });

    let idx = 0;
    for (const item of BUILDINGS_AND_PROPS) {
        idx++;
        if (!force && fs.existsSync(item.outPath) && item.outPath.includes('buildings')) {
            console.log(`[${idx}/${BUILDINGS_AND_PROPS.length}] Cached ${item.id}`);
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
            prefix: `bld_${item.id}`
        });
        const res = await queueAndFetch(wf);
        const raw = decodePNG(res[0].buffer);
        const aligned = alignToFootAnchor(raw, item.w, item.h, {
            footMarginBottom: Math.max(2, Math.round(item.h * 0.03)),
            maxHeightRatio: 0.92,
            maxWidthRatio: 0.94
        });
        writePNG(item.outPath, aligned);
        console.log(`[${idx}/${BUILDINGS_AND_PROPS.length}] Generated ${item.id} (${item.w}x${item.h}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }

    console.log('[Phase 3 Buildings & Props] All 28 building & prop sprites exported!');
}

generateAllBuildings().catch(err => {
    console.error('[Phase 3 Buildings & Props] FAILED:', err);
    process.exit(1);
});
