/**
 * scripts/spritekiln/generate_terrains.js
 * Phase 1: Generates all 19 seamless 64x64 terrain tilesets & Dual-Grid wang16 transitions
 * via local ComfyUI + ComfyUI-SpriteKiln (Qwen Image 2.1 Turbo Int8 + SK_SeamlessTiling + SK_SeamlessVAEDecode).
 */

const fs = require('fs');
const path = require('path');
const { buildSeamlessTileWorkflow, queueAndFetch } = require('./comfy_client');
const { decodePNG, scaleNearest, writePNG, packHorizontalStrip, buildDualGridOverlayStrip } = require('./png_utils');

const rootDir = path.resolve(__dirname, '../..');
const rawDir = path.join(rootDir, 'assets/tilesets/biomes');
const tilesetDir = path.join(rootDir, 'assets/tilesets');
const force = process.argv.includes('--force');

const PAL = {
    grass: 'c7e371 a8d55e 8ec752 74b548 5da340 498c39 3a7a34 2f642f',
    grassFlowers: 'c7e371 a8d55e 8ec752 74b548 5da340 3a7a34 fff2c9 f2cc5c e8969e d94646 ffffff',
    grassTall: 'a7b854 8da146 758c3b 5e7535 4b6131 324227 3a7a34 26542b',
    dirt: 'e6cfa3 d9bb8a cfa974 bf9460 b0804e 9c6d42 8a5b36 633e26',
    sand: 'fff2c9 f2e2ba e6cfa3 dec28c bd9b66 9c6d42',
    mud: '8a5b36 754b2d 633e26 45291a 3d3036 2b2126 5e7535',
    rock: 'd8dde0 aeb8bf 808c96 5a646e 3e454f 2b2126',
    cobble: 'd8dde0 aeb8bf 808c96 5a646e 3e454f 2b2126 b0804e 8a5b36',
    water: 'ffffff 9ee8f5 58c2e0 3492bf 226391 1a4166',
    swamp: '758c3b 5e7535 4b6131 324227 26542b 1a3924 633e26 226391',
    forest: '5da340 498c39 3a7a34 2f642f 26542b 1a3924 8a5b36 633e26 45291a',
    mine: '808c96 5a646e 3e454f 2b2126 1b151a 754b2d 633e26 45291a',
    dungeon: 'aeb8bf 808c96 5a646e 3e454f 2b2126 1b151a 324227',
    wood: 'e6cfa3 cfa974 b0804e 9c6d42 8a5b36 754b2d 633e26 45291a 2b2126'
};

const TILES = [
    // Meadow grass 4 seamless variants
    { id: 'grass_main_0', seed: 1101, palette: PAL.grass, colors: 7, prompt: 'lush sunlit green meadow grass top-down RPG ground tile, gentle pixel blades and soft clover patches, clean readable 16-bit SNES RPG grass' },
    { id: 'grass_main_1', seed: 1102, palette: PAL.grass, colors: 7, prompt: 'sunlit green meadow grass top-down RPG ground tile, soft warm green grass tufts with subtle darker green depth, clean 16-bit RPG grass' },
    { id: 'grass_main_2', seed: 1103, palette: PAL.grass, colors: 7, prompt: 'vibrant green meadow grass top-down RPG floor tile, gentle breeze grass clusters, clean sunlit medieval fantasy RPG grass' },
    { id: 'grass_main_3', seed: 1104, palette: PAL.grass, colors: 7, prompt: 'lush meadow grass top-down RPG floor tile, varied tiny sunlit blades and soft emerald shadows, clean 16-bit RPG tile' },
    // Wild / tall grass (2 variants)
    { id: 'grass_tall_0', seed: 1110, palette: PAL.grassTall, colors: 7, prompt: 'tall wild untamed olive green prairie grass top-down RPG ground tile, thick swaying grass blades, warm frontier wilderness grass' },
    { id: 'grass_tall_1', seed: 1111, palette: PAL.grassTall, colors: 7, prompt: 'dense tall wild grass meadow top-down RPG tile, layered deep olive and moss green grass tufts, fantasy adventure wilderness floor' },
    // Flowery grass
    { id: 'grass_flowers', seed: 1115, palette: PAL.grassFlowers, colors: 10, prompt: 'lush green meadow grass dotted with tiny yellow white and pink wildflowers top-down RPG floor tile, charming sunlit medieval meadow' },
    // Dirt & path
    { id: 'dirt', seed: 1120, palette: PAL.dirt, colors: 7, prompt: 'warm packed earthen dirt soil top-down RPG ground tile, smooth ochre and warm brown terrain with tiny pebbles, clean 16-bit RPG dirt' },
    { id: 'path_pebble', seed: 1125, palette: PAL.dirt, colors: 8, prompt: 'worn medieval village dirt footpath with scattered warm tan flagstones and tiny pebbles top-down RPG ground tile' },
    // Bridge deck wood
    { id: 'bridge_deck', seed: 1130, palette: PAL.wood, colors: 8, prompt: 'sturdy horizontal oak wood bridge planks with dark iron nail studs top-down RPG tile, warm carved timber boards' },
    // Sand, Mud, Rock, Cobblestone
    { id: 'sand', seed: 1135, palette: PAL.sand, colors: 6, prompt: 'warm golden beach and riverbank sand top-down RPG ground tile, gentle wind ripples and fine sunlit grains' },
    { id: 'mud', seed: 1140, palette: PAL.mud, colors: 7, prompt: 'damp dark brown forest mud ground top-down RPG tile, soft wet soil patches and tiny puddles' },
    { id: 'rock_ground', seed: 1145, palette: PAL.rock, colors: 6, prompt: 'natural cracked grey mountain stone floor top-down RPG ground tile, layered slate rock texture, top-left sunlit highlights' },
    { id: 'cobblestone', seed: 1150, palette: PAL.cobble, colors: 8, prompt: 'medieval fantasy village cobblestone street top-down RPG tile, rounded weathered grey stones set in warm earth mortar' },
    // Water & river (2 seamless frames for gentle animation)
    { id: 'water_0', seed: 1155, palette: PAL.water, colors: 6, prompt: 'clear sunlit fantasy river water top-down RPG tile, shimmering turquoise ripples and soft white light glints' },
    { id: 'water_1', seed: 1156, palette: PAL.water, colors: 6, prompt: 'clear sunlit fantasy river water top-down RPG tile, gently shifted azure ripples and bright sparkling highlights' },
    { id: 'river_current', seed: 1160, palette: PAL.water, colors: 6, prompt: 'flowing fantasy stream current water top-down RPG tile, directional sunlit foam streaks over deep blue water' },
    // Cliff, Swamp, Forest floor, Mine floor, Dungeon floor, Interior wood floor
    { id: 'cliff_face', seed: 1165, palette: PAL.rock, colors: 6, prompt: 'three-quarter top-down fantasy rocky cliff wall face, craggy layered grey mountain stone blocks with sunlit top edge and deep crevices' },
    { id: 'swamp', seed: 1170, palette: PAL.swamp, colors: 8, prompt: 'murky fantasy marshland swamp ground top-down RPG tile, mossy peat bog with shallow dark green-blue stagnant water pools' },
    { id: 'forest_floor', seed: 1175, palette: PAL.forest, colors: 8, prompt: 'deep woodland forest floor top-down RPG ground tile, mossy dark green earth with fallen brown oak leaves and pine needles' },
    { id: 'mine_floor', seed: 1180, palette: PAL.mine, colors: 7, prompt: 'underground fantasy mine cavern floor top-down RPG tile, rough dark stone gravel and dusty brown ore tracks' },
    { id: 'dungeon_floor', seed: 1185, palette: PAL.dungeon, colors: 7, prompt: 'ancient medieval stone dungeon floor tiles top-down RPG texture, carved weathered grey stone slabs with subtle moss in cracks' },
    { id: 'interior_wood_floor', seed: 1190, palette: PAL.wood, colors: 7, prompt: 'cozy medieval cottage wooden floorboards top-down RPG interior floor tile, warm polished honey-oak planks with clean seams' },
    { id: 'interior_wall', seed: 1195, palette: PAL.wood, colors: 8, prompt: 'medieval cottage interior timber-framed plaster and dark oak beam wall top-down 2.5D RPG wall tile' }
];

async function generateAllTerrains() {
    fs.mkdirSync(rawDir, { recursive: true });
    const loaded = {};
    let idx = 0;

    for (const t of TILES) {
        idx++;
        const outPath = path.join(rawDir, `${t.id}.png`);
        if (!force && fs.existsSync(outPath)) {
            console.log(`[${idx}/${TILES.length}] Cached ${t.id}`);
            loaded[t.id] = decodePNG(outPath);
            continue;
        }
        const t0 = Date.now();
        const wf = buildSeamlessTileWorkflow({
            prompt: t.prompt,
            seed: t.seed,
            genSize: 512,
            pixelSize: 32,
            dither: 'none',
            ditherStrength: 0.0,
            paletteHex: t.palette,
            colors: t.colors,
            prefix: `tile_${t.id}`
        });
        const res = await queueAndFetch(wf);
        const img64 = scaleNearest(decodePNG(res[0].buffer), 64, 64);
        writePNG(outPath, img64);
        loaded[t.id] = img64;
        console.log(`[${idx}/${TILES.length}] Generated ${t.id} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }

    // 1. Assemble canonical meadow_dirt_64.png (512x64, 8 frames)
    const meadowStrip = packHorizontalStrip([
        loaded.grass_main_0,
        loaded.grass_main_1,
        loaded.grass_main_2,
        loaded.grass_main_3,
        loaded.grass_tall_0,
        loaded.grass_tall_1,
        loaded.dirt,
        loaded.bridge_deck
    ]);
    writePNG(path.join(tilesetDir, 'meadow_dirt_64.png'), meadowStrip);

    // 2. Assemble biomes_atlas_64.png (1024x64, 16 frames covering all terrain families)
    const biomesAtlas = packHorizontalStrip([
        loaded.grass_flowers,       // 0
        loaded.grass_tall_0,        // 1
        loaded.path_pebble,         // 2
        loaded.sand,                // 3
        loaded.mud,                 // 4
        loaded.rock_ground,         // 5
        loaded.cobblestone,         // 6
        loaded.water_0,             // 7
        loaded.water_1,             // 8
        loaded.river_current,       // 9
        loaded.cliff_face,          // 10
        loaded.swamp,               // 11
        loaded.forest_floor,        // 12
        loaded.mine_floor,          // 13
        loaded.dungeon_floor,       // 14
        loaded.interior_wood_floor  // 15
    ]);
    writePNG(path.join(tilesetDir, 'biomes_atlas_64.png'), biomesAtlas);

    // 3. Assemble Dual-Grid 15-piece (wang16) RGBA overlay strips (1024x64)
    writePNG(
        path.join(tilesetDir, 'grass_dirt_dualgrid_64.png'),
        buildDualGridOverlayStrip(loaded.dirt, { rimDarkHex: 0x45291a, rimLightHex: 0xe6cfa3, edgeNoise: 0.24, seed: 11 })
    );
    writePNG(
        path.join(tilesetDir, 'water_bank_dualgrid_64.png'),
        buildDualGridOverlayStrip(loaded.water_0, { rimDarkHex: 0x3d3036, rimLightHex: 0xcfa974, edgeNoise: 0.20, seed: 22 })
    );
    writePNG(
        path.join(tilesetDir, 'grass_sand_dualgrid_64.png'),
        buildDualGridOverlayStrip(loaded.sand, { rimDarkHex: 0x8a5b36, rimLightHex: 0xfff2c9, edgeNoise: 0.24, seed: 33 })
    );
    writePNG(
        path.join(tilesetDir, 'grass_cobble_dualgrid_64.png'),
        buildDualGridOverlayStrip(loaded.cobblestone, { rimDarkHex: 0x2b2126, rimLightHex: 0xd8dde0, edgeNoise: 0.14, seed: 44 })
    );
    writePNG(
        path.join(tilesetDir, 'forest_dirt_dualgrid_64.png'),
        buildDualGridOverlayStrip(loaded.forest_floor, { rimDarkHex: 0x1a3924, rimLightHex: 0x8ec752, edgeNoise: 0.26, seed: 55 })
    );

    // 4. Export seamless cliff & interior wall tiles to assets/props/
    writePNG(path.join(rootDir, 'assets/props/cliff.png'), loaded.cliff_face);
    writePNG(path.join(rootDir, 'assets/props/wall.png'), loaded.interior_wall);

    console.log('[Phase 1 Terrains] All 24 seamless tiles + 6 compiled tilesets exported successfully!');
}

generateAllTerrains().catch(err => {
    console.error('[Phase 1 Terrains] FAILED:', err);
    process.exit(1);
});
