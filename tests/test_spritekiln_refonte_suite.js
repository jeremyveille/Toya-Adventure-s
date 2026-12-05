/**
 * tests/test_spritekiln_refonte_suite.js
 * Automated 20-test verification suite for the Toya Adventure's SpriteKiln Graphical Overhaul:
 * - Art direction, local open-weight licenses & QA validator
 * - Terrains (24 seamless tiles + 6 compiled 64x64 atlases/Dual-Grid wang16) & TerrainRenderer
 * - Vegetation (21 sprites + separated shadows + canopy wall)
 * - Buildings & world props (28 assets)
 * - Toya (master ref + 8-dir turnaround + 16 animations + foot-anchor stability + Player 8-dir)
 * - Modular Equipment (12 icons + 12 SK_LayerExtract overlay sheets + Player.syncEquipmentLayers)
 * - Original NPCs (9) & Enemies/Bosses (11 + telegraph sheets + Enemy._syncAnimationFrame)
 * - Harvestable Resources (10 4-state sheets + icons + ResourceNode states) & Complete UI Kit + VFX
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const { ASSET_KEYS, ASSET_MANIFEST } = require(path.join(rootDir, 'src/data/assets.js'));
const { decodePNG, cropRect, getOpaqueBounds } = require(path.join(rootDir, 'scripts/spritekiln/png_utils.js'));
const { validateAll } = require(path.join(rootDir, 'scripts/spritekiln/validate_assets.js'));
const { setupHeadlessEnvironment } = require(path.join(rootDir, 'tests/helpers/HeadlessPhaser.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`  [PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${name}`);
        console.error('        ', err.message || err);
        failed++;
    }
}

console.log('================================================================================');
console.log('        TOYA SPRITEKILN GRAPHICAL OVERHAUL - AUTOMATED QA SUITE (20 TESTS)');
console.log('================================================================================');

test('SK-01 Art direction bible & local open-weight license audit exist (zero paid APIs)', () => {
    const adPath = path.join(rootDir, 'scripts/spritekiln/art_direction.json');
    const licPath = path.join(rootDir, 'scripts/spritekiln/LICENSES.md');
    assert.ok(fs.existsSync(adPath), 'art_direction.json missing');
    assert.ok(fs.existsSync(licPath), 'LICENSES.md missing');
    const ad = JSON.parse(fs.readFileSync(adPath, 'utf8'));
    assert.strictEqual(ad.pipeline.unet, 'qwen_image_2.1_turbo_int8_convrot.safetensors');
    assert.strictEqual(ad.pipeline.clip, 'qwen3vl_8b_int8_convrot.safetensors');
    assert.strictEqual(ad.pipeline.clipType, 'qwen_image');
    assert.strictEqual(ad.pipeline.vae, 'qwen_image_2.1_vae_bf16.safetensors');
    assert.strictEqual(ad.pipeline.steps, 8);
    assert.ok(Array.isArray(ad.masterPalette.hexList) && ad.masterPalette.hexList.length >= 48);
    const lic = fs.readFileSync(licPath, 'utf8');
    assert.ok(lic.includes('Apache 2.0') && lic.includes('GNU GPL'));
    // Verify all 6 comfy_client workflow builders emit valid Qwen Image 2.1 graphs (no legacy Flux2 nodes)
    const cc = require(path.join(rootDir, 'scripts/spritekiln/comfy_client.js'));
    const graphs = [
        cc.buildSeamlessTileWorkflow({ prompt: 'meadow grass' }),
        cc.buildSpriteWorkflow({ prompt: 'wooden chest', subjectRefName: 'ref.png' }),
        cc.buildSpriteWorkflow({ prompt: 'heroic sword', nativeAlpha: true }),
        cc.buildRotate8DirWorkflow({ refImageName: 'toya.png' }),
        cc.buildPoseEditWorkflow({ refImageName: 'toya.png', editPrompt: 'walking forward' }),
        cc.buildEquipmentLayerWorkflow({ baseFrameName: 'toya.png', gearDescription: 'iron helmet' }),
        cc.buildFullImageWorkflow({ prompt: 'sunny clearing arena' })
    ];
    for (const g of graphs) {
        const types = Object.values(g).map(n => n.class_type);
        assert.ok(types.includes('TextEncodeQwenImage21'), 'Missing TextEncodeQwenImage21');
        assert.ok(types.includes('QwenImage21Cache'), 'Missing QwenImage21Cache');
        assert.ok(types.includes('ManualSigmas'), 'Missing ManualSigmas');
        assert.ok(!types.includes('Flux2Scheduler'), 'Legacy Flux2Scheduler must not be emitted');
        assert.ok(!types.includes('EmptyFlux2LatentImage'), 'Legacy EmptyFlux2LatentImage must not be emitted');
        assert.ok(!types.includes('LoraLoaderModelOnly'), 'FLUX.2 LoRA must not be loaded when pipeline.lora is null');
    }
});

test('SK-02 validate_assets.js QA passes with 0 errors across full catalog (>=180 assets)', () => {
    const res = validateAll();
    assert.ok(res.checked >= 180, `Expected >=180 manifest assets, got ${res.checked}`);
    assert.strictEqual(res.errors.length, 0, `QA errors: ${res.errors.join('; ')}`);
});

test('SK-03 Legacy collection.webp byte-size lock (1,422,058 B) & baseline files intact', () => {
    const coll = path.join(rootDir, 'assets/collection.webp');
    assert.strictEqual(fs.statSync(coll).size, 1422058);
    for (const rel of ['assets/hero_spritesheet.png', 'assets/enemy.png', 'assets/tileset.png', 'assets/hero.png']) {
        assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing legacy file ${rel}`);
    }
});

test('SK-04 All 24 seamless 64x64 biome tiles & 6 compiled tilesets/Dual-Grid wang16 exist', () => {
    const biomesDir = path.join(rootDir, 'assets/tilesets/biomes');
    const files = fs.readdirSync(biomesDir).filter(f => f.endsWith('.png'));
    assert.ok(files.length >= 24, `Expected >=24 seamless biome tiles, found ${files.length}`);
    for (const sheet of [
        'meadow_dirt_64.png',
        'biomes_atlas_64.png',
        'grass_dirt_dualgrid_64.png',
        'water_bank_dualgrid_64.png',
        'grass_sand_dualgrid_64.png',
        'grass_cobble_dualgrid_64.png',
        'forest_dirt_dualgrid_64.png'
    ]) {
        const img = decodePNG(path.join(rootDir, 'assets/tilesets', sheet));
        assert.strictEqual(img.height, 64, `${sheet} height must be 64`);
        assert.strictEqual(img.width % 64, 0, `${sheet} width must be divisible by 64`);
    }
});

test('SK-05 TerrainRenderer uses biomes_atlas pixel-art for water, interior floor & Dual-Grid layers', () => {
    const env = setupHeadlessEnvironment();
    const makeMockScene = (texList) => {
        const images = [];
        return {
            images,
            scene: {
                textures: { exists: (k) => texList.includes(k) },
                add: {
                    graphics: () => ({ setDepth() {}, fillStyle() {}, fillRect() {}, lineStyle() {}, strokeRect() {} }),
                    image: (x, y, key, frame) => { const o = { x, y, key, frame, depth: 0, setDepth(d) { this.depth = d; return this; } }; images.push(o); return o; },
                    zone: () => ({ body: { setEnable() {} } })
                },
                physics: { add: { existing() {} } }
            }
        };
    };

    // Mode Dual-Grid complet : berges arrondies 2.5D sans coins carrés + plancher intérieur biomes_atlas
    const full = makeMockScene(['tileset_meadow_dirt', 'tileset_biomes_atlas', 'tileset_grass_dirt_dualgrid', 'tileset_water_bank_dualgrid']);
    const trFull = new env.TerrainRenderer(full.scene);
    const outFull = trFull.renderMap({
        tileSize: 64,
        biome: 'meadow',
        layoutText: ['..dW', '..BW', 'wffw']
    }, 'TestMap', () => {}, () => {}, null);
    assert.strictEqual(outFull.usedTileset, true);
    assert.strictEqual(outFull.usedDualGrid, true);
    assert.ok(outFull.dualGridWaterCount > 0 && full.images.some(i => i.key === 'tileset_water_bank_dualgrid'), 'Dual-Grid 2.5D water bank layer should be rendered');
    assert.ok(full.images.some(i => i.key === 'tileset_biomes_atlas' && i.frame === 15), 'Interior wood floor pixel-art tile should be rendered');

    // Mode fallback sans Dual-Grid eau : tuiles eau biomes_atlas rendues directement
    const fb = makeMockScene(['tileset_meadow_dirt', 'tileset_biomes_atlas', 'tileset_grass_dirt_dualgrid']);
    const trFb = new env.TerrainRenderer(fb.scene);
    trFb.renderMap({
        tileSize: 64,
        biome: 'meadow',
        layoutText: ['..dW', '..BW', 'wffw']
    }, 'TestMap', () => {}, () => {}, null);
    assert.ok(fb.images.some(i => i.key === 'tileset_biomes_atlas' && (i.frame === 7 || i.frame === 8)), 'Water pixel-art fallback tile should be rendered');
});

test('SK-06 All 21 vegetation sprites, separated shadows & canopy_wall.png exist', () => {
    const vegKeys = [
        'PROP_TREE_LARGE', 'PROP_TREE_OAK_VAR1', 'PROP_TREE_OAK_VAR2', 'PROP_TREE_SMALL',
        'PROP_TREE_SMALL_VAR1', 'PROP_TREE_PINE', 'PROP_TREE_PINE_VAR1', 'PROP_TREE_DEAD',
        'PROP_TREE_HARVESTABLE', 'PROP_BUSH', 'PROP_BUSH_BERRY', 'PROP_FERN', 'PROP_HERB_PATCH',
        'PROP_FLOWER_PATCH', 'PROP_FLOWER_WILD', 'PROP_MUSHROOM_PATCH', 'PROP_ROOTS', 'PROP_VINES',
        'PROP_RARE_PLANT', 'PROP_STUMP', 'PROP_STUMP_MOSSY', 'PROP_SHADOW', 'PROP_SHADOW_LARGE',
        'PROP_CANOPY_WALL'
    ];
    for (const k of vegKeys) {
        const entry = ASSET_MANIFEST[ASSET_KEYS[k]];
        assert.ok(entry, `Missing manifest entry for ${k}`);
        assert.ok(fs.existsSync(path.join(rootDir, entry.path)), `Missing file ${entry.path}`);
    }
});

test('SK-07 All 28 medieval buildings, bridges, ruins, statues, altars & entrances exist', () => {
    const bldKeys = [
        'PROP_HOUSE', 'PROP_HOUSE_ALT', 'PROP_INN', 'PROP_FORGE', 'PROP_CRAFT_ATELIER',
        'PROP_MERCHANT_STALL', 'PROP_WAREHOUSE', 'PROP_BRIDGE_WOOD', 'PROP_BRIDGE_STONE',
        'PROP_WELL', 'PROP_BARREL', 'PROP_CRATE', 'PROP_LANTERN', 'PROP_STATUE', 'PROP_ALTAR',
        'PROP_CAVE_ENTRANCE', 'PROP_DUNGEON_ENTRANCE', 'PROP_WORKBENCH', 'PROP_CHEST_CLOSED',
        'PROP_CHEST_OPENED', 'PROP_SIGN', 'PROP_FENCE', 'PROP_GATE_CLOSED', 'PROP_GATE_OPEN',
        'PROP_RUIN', 'PROP_ROCK', 'PROP_ROCK_SMALL', 'PROP_ROCK_LARGE'
    ];
    for (const k of bldKeys) {
        const entry = ASSET_MANIFEST[ASSET_KEYS[k]];
        assert.ok(entry, `Missing manifest entry ${k}`);
        const img = decodePNG(path.join(rootDir, entry.path));
        assert.strictEqual(img.width, entry.width);
        assert.strictEqual(img.height, entry.height);
    }
});

test('SK-08 Toya master ref, 8-dir Idle/Walk/Run & all 16 action spritesheets exist with 64x96 HD frames', () => {
    const toyaSheets = [
        ['TOYA_IDLE_8DIR', 256, 768],
        ['TOYA_WALK_8DIR', 384, 768],
        ['TOYA_RUN_8DIR', 384, 768],
        ['TOYA_SPRITESHEET', 192, 384],
        ['TOYA_ATTACK_SWORD', 384, 384],
        ['TOYA_ATTACK_HEAVY', 512, 384],
        ['TOYA_CAST', 512, 384],
        ['TOYA_ATTACK_RANGED', 384, 384],
        ['TOYA_DODGE', 384, 384],
        ['TOYA_BLOCK', 256, 384],
        ['TOYA_HURT', 256, 384],
        ['TOYA_DEATH', 512, 96],
        ['TOYA_HARVEST_WOOD', 384, 384],
        ['TOYA_HARVEST_MINE', 384, 384],
        ['TOYA_HARVEST_HERB', 384, 384],
        ['TOYA_INTERACT', 256, 384],
        ['TOYA_CRAFT', 384, 96],
        ['TOYA_POTION', 256, 96],
        ['TOYA_TOOL', 256, 384],
        ['TOYA_VICTORY', 384, 96]
    ];
    const refEntry = ASSET_MANIFEST[ASSET_KEYS.TOYA_MASTER_REF];
    const refImg = decodePNG(path.join(rootDir, refEntry.path));
    assert.strictEqual(refImg.width, 64);
    assert.strictEqual(refImg.height, 96);
    for (const [k, ew, eh] of toyaSheets) {
        const entry = ASSET_MANIFEST[ASSET_KEYS[k]];
        assert.ok(entry, `Missing Toya manifest entry ${k}`);
        const img = decodePNG(path.join(rootDir, entry.path));
        assert.strictEqual(img.width, ew, `${k} width`);
        assert.strictEqual(img.height, eh, `${k} height`);
    }
});

test('SK-09 Toya foot-anchor stability locked within +/-2px across all 8 directions (64x96)', () => {
    const walkImg = decodePNG(path.join(rootDir, 'assets/characters/toya_walk_8dir.png'));
    const footRows = [];
    for (let row = 0; row < 8; row++) {
        const frame = cropRect(walkImg, 0, row * 96, 64, 96);
        const bounds = getOpaqueBounds(frame);
        assert.ok(bounds, `Direction row ${row} is empty`);
        footRows.push(bounds.maxY);
    }
    const minFoot = Math.min(...footRows);
    const maxFoot = Math.max(...footRows);
    assert.ok(maxFoot - minFoot <= 2, `Foot anchor drift too wide across 8 dirs: ${footRows.join(', ')}`);
});

test('SK-10 Player.resolveFacing8 resolves all 8 compass directions accurately', () => {
    const env = setupHeadlessEnvironment();
    assert.strictEqual(env.Player.resolveFacing8(0, 1), 'S');
    assert.strictEqual(env.Player.resolveFacing8(-1, 1), 'SW');
    assert.strictEqual(env.Player.resolveFacing8(-1, 0), 'W');
    assert.strictEqual(env.Player.resolveFacing8(-1, -1), 'NW');
    assert.strictEqual(env.Player.resolveFacing8(0, -1), 'N');
    assert.strictEqual(env.Player.resolveFacing8(1, -1), 'NE');
    assert.strictEqual(env.Player.resolveFacing8(1, 0), 'E');
    assert.strictEqual(env.Player.resolveFacing8(1, 1), 'SE');
});

test('SK-11 Player upgrades seamlessly to SpriteKiln 8-dir Toya mode when textures exist', () => {
    const env = setupHeadlessEnvironment();
    const createdAnims = new Set();
    const loadedTex = new Set(['hero', 'toya_walk_8dir', 'toya_idle_8dir', 'toya_run_8dir', 'toya_attack_sword', 'toya_harvest_wood', 'toya_potion']);
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => loadedTex.has(k) };
    scene.anims = {
        exists: (k) => createdAnims.has(k),
        create: (cfg) => createdAnims.add(cfg.key),
        generateFrameNumbers: (k, o) => [{ key: k, frame: o.start }]
    };
    const player = new env.Player(scene, 128, 128, 'hero');
    assert.strictEqual(player.useSpriteKilnToya, true);
    assert.strictEqual(player.texture.key, 'hero', 'Preserves hero key compatibility');
    assert.strictEqual(player.scaleX, 1.0, 'Uses native 1:1 64x64 pixel-art scale');
    assert.ok(createdAnims.has('toya-walk-SE') && createdAnims.has('toya-run-NW') && createdAnims.has('toya-idle-S'));
    assert.ok(createdAnims.has('toya-harvest_wood-down') && createdAnims.has('toya-potion'));
    player.destroy();
});

test('SK-12 All 12 modular equipment icons & SK_LayerExtract overlay sheets exist and are non-empty', () => {
    const eqList = [
        'SWORD_IRON', 'AXE_WOODCUTTER', 'PICKAXE_MINER', 'BOW_HUNTER', 'STAFF_ARCANE', 'SHIELD_OAK',
        'HELMET_IRON', 'ARMOR_LEATHER', 'BOOTS_TRAVELER', 'CAPE_CRIMSON', 'BAG_ADVENTURER', 'AMULET_SUN'
    ];
    for (const eq of eqList) {
        const iconEntry = ASSET_MANIFEST[ASSET_KEYS[`EQUIP_ICON_${eq}`]];
        const layerEntry = ASSET_MANIFEST[ASSET_KEYS[`EQUIP_LAYER_${eq}`]];
        assert.ok(iconEntry && layerEntry, `Missing manifest entries for ${eq}`);
        const iconImg = decodePNG(path.join(rootDir, iconEntry.path));
        assert.strictEqual(iconImg.width, 32);
        assert.strictEqual(iconImg.height, 32);
        const layerImg = decodePNG(path.join(rootDir, layerEntry.path));
        assert.strictEqual(layerImg.width, 256);
        assert.strictEqual(layerImg.height, 96);
        assert.ok(getOpaqueBounds(layerImg), `Equipment layer ${eq} has zero opaque pixels`);
    }
});

test('SK-13 Player.syncEquipmentLayers renders, aligns & cleans up equipped Toya overlays', () => {
    const env = setupHeadlessEnvironment();
    const loadedTex = new Set(['hero', 'toya_walk_8dir', 'equip_layer_sword_iron', 'equip_layer_cape_crimson']);
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => loadedTex.has(k) };
    const createdAnims = new Set();
    scene.anims = { exists: (k) => createdAnims.has(k), create: (c) => createdAnims.add(c.key), generateFrameNumbers: () => [] };
    global.window.gameState.equipment = {
        weapon: { id: 'sword_iron', name: 'Épée en Fer' },
        back: { id: 'cape_crimson', name: 'Cape Pourpre' }
    };
    const player = new env.Player(scene, 200, 300, 'hero');
    player.setDepth(300);
    player.facing = 'down';
    player.syncEquipmentLayers();
    assert.ok(player.equipmentLayers.weapon, 'Weapon overlay mounted');
    assert.ok(player.equipmentLayers.back, 'Cape overlay mounted');
    assert.strictEqual(player.equipmentLayers.weapon.x, 200);
    assert.strictEqual(player.equipmentLayers.weapon.y, 300);
    assert.ok(player.equipmentLayers.back.depth < player.depth, 'Cape renders behind Toya facing south');
    assert.ok(player.equipmentLayers.weapon.depth > player.depth, 'Weapon renders in front of Toya');
    player.destroy();
    assert.strictEqual(Object.keys(player.equipmentLayers).length, 0);
});

test('SK-14 All 19 original 64x96 NPCs & 4-frame idle sheets exist with exact manifest dimensions', () => {
    const npcs = [
        'NPC_GUIDE', 'NPC_ELDER', 'NPC_VILLAGER', 'NPC_BLACKSMITH', 'NPC_MERCHANT',
        'NPC_ARTISAN', 'NPC_GUARD', 'NPC_EXPLORER', 'NPC_ALCHEMIST',
        'NPC_FARMER', 'NPC_LUMBERJACK', 'NPC_MINER', 'NPC_FISHER', 'NPC_CHILD',
        'NPC_HEALER', 'NPC_COOK', 'NPC_WARRIOR', 'NPC_ROGUE', 'NPC_DRUID'
    ];
    for (const n of npcs) {
        const entry = ASSET_MANIFEST[ASSET_KEYS[n]];
        const sheet = ASSET_MANIFEST[ASSET_KEYS[`${n}_SHEET`]];
        assert.ok(entry && sheet, `Missing NPC or idle sheet ${n}`);
        const img = decodePNG(path.join(rootDir, entry.path));
        assert.strictEqual(img.width, 64, `${n} width`);
        assert.strictEqual(img.height, 96, `${n} height`);
        const sImg = decodePNG(path.join(rootDir, sheet.path));
        assert.strictEqual(sImg.width, 256, `${n}_SHEET width`);
        assert.strictEqual(sImg.height, 96, `${n}_SHEET height`);
    }
});

test('SK-15 All 14 original Enemies/Bosses & 6-frame animation sheets exist', () => {
    const mons = [
        'SLIME', 'SPIDER', 'SHOOTER', 'WOLF', 'BOAR', 'SKELETON', 'BANDIT',
        'FOREST_CREATURE', 'FIRE_ELEMENTAL', 'WHELP_DRAGON', 'ANCIENT_SPIRIT',
        'GOLEM', 'MINI_BOSS', 'BOSS'
    ];
    for (const m of mons) {
        const base = ASSET_MANIFEST[ASSET_KEYS[`MONSTER_${m}`]];
        const sheet = ASSET_MANIFEST[ASSET_KEYS[`MONSTER_${m}_SHEET`]];
        assert.ok(base && sheet, `Missing monster ${m}`);
        const bImg = decodePNG(path.join(rootDir, base.path));
        assert.strictEqual(bImg.width, base.width, `${m} width`);
        assert.strictEqual(bImg.height, base.height, `${m} height`);
        const sImg = decodePNG(path.join(rootDir, sheet.path));
        assert.strictEqual(sImg.width, sheet.frameWidth * 6, `${m} sheet must have 6 frames`);
        assert.strictEqual(sImg.height, sheet.frameHeight);
    }
});

test('SK-16 Enemy._syncAnimationFrame switches frames on idle, telegraph & lunge', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => k === 'monster_slime' || k === 'monster_slime_sheet' };
    const enemy = new env.Enemy(scene, 100, 100, 'monster_slime', 'minor');
    let lastFrame = null;
    enemy.setTexture = function (k, f) { this.texture = { key: k }; lastFrame = f; };
    enemy.setFrame = function (f) { lastFrame = f; };

    enemy.isTelegraphing = false;
    enemy.isLunging = false;
    enemy._syncAnimationFrame(0);
    assert.strictEqual(lastFrame, 0);

    enemy.isTelegraphing = true;
    enemy._syncAnimationFrame(100);
    assert.strictEqual(lastFrame, 2, 'Telegraph state uses frame 2');

    enemy.isTelegraphing = false;
    enemy.isLunging = true;
    enemy._syncAnimationFrame(200);
    assert.strictEqual(lastFrame, 3, 'Lunge state uses frame 3');
    enemy.destroy();
});

test('SK-17 All 10 harvestable world resources have 4-state sheets (256x64) & 32x32 icons', () => {
    const resIds = ['WOOD', 'STONE', 'COPPER', 'IRON', 'CRYSTAL', 'FIBER', 'HERB', 'MUSHROOM', 'RARE_ORE', 'MAGIC_ESSENCE'];
    for (const id of resIds) {
        const stateEntry = ASSET_MANIFEST[ASSET_KEYS[`RES_${id}_STATES`]];
        const iconEntry = ASSET_MANIFEST[ASSET_KEYS[`ITEM_${id}`]];
        assert.ok(stateEntry && iconEntry, `Missing resource or icon for ${id}`);
        const stImg = decodePNG(path.join(rootDir, stateEntry.path));
        assert.strictEqual(stImg.width, 256);
        assert.strictEqual(stImg.height, 64);
        const icImg = decodePNG(path.join(rootDir, iconEntry.path));
        assert.strictEqual(icImg.width, 32);
        assert.strictEqual(icImg.height, 32);
    }
});

test('SK-18 ResourceNode supports expanded ores/magic, visualState transitions & Toya harvest anim', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => k === 'res_crystal_states' };
    const node = new env.ResourceNode(scene, 200, 200, { type: 'crystal', quantity: 1, respawnMs: 1000 });
    assert.strictEqual(node.type, 'crystal');
    let playedAnim = null;
    const mockPlayer = {
        x: 190, y: 200, active: true, isAttacking: false,
        faceToward() {},
        playActionAnimation(name) { playedAnim = name; }
    };
    assert.strictEqual(node.harvest(mockPlayer, scene), true);
    assert.strictEqual(playedAnim, 'harvest_mine');
    assert.strictEqual(node.visualState, 'depleted');
    node.respawn();
    assert.strictEqual(node.visualState, 'available');
    node.destroy();
});

test('SK-19 Complete medieval pixel-art UI kit & 6 skill icons exist with exact dimensions', () => {
    const uiKeys = [
        'BATTLE_BG', 'UI_PANEL', 'UI_FRAME', 'UI_BADGE_BANNER', 'UI_SLOT', 'UI_EQUIP_FRAME',
        'UI_BAR_HP', 'UI_BAR_MP', 'UI_QUEST_JOURNAL', 'UI_WORLDMAP_FRAME', 'UI_MINIMAP_FRAME',
        'UI_SKILL_SLASH', 'UI_SKILL_BOW', 'UI_SKILL_DODGE', 'UI_SKILL_SHIELD', 'UI_SKILL_GATHER', 'UI_SKILL_HEAL'
    ];
    for (const k of uiKeys) {
        const entry = ASSET_MANIFEST[ASSET_KEYS[k]];
        assert.ok(entry, `Missing UI entry ${k}`);
        const img = decodePNG(path.join(rootDir, entry.path));
        assert.strictEqual(img.width, entry.width);
        assert.strictEqual(img.height, entry.height);
    }
});

test('SK-20 Ambient VFX sprites (leaf, butterfly, bird) exist with exact manifest dimensions', () => {
    for (const k of ['VFX_LEAF', 'VFX_BUTTERFLY', 'VFX_BIRD']) {
        const entry = ASSET_MANIFEST[ASSET_KEYS[k]];
        const img = decodePNG(path.join(rootDir, entry.path));
        assert.strictEqual(img.width, entry.width);
        assert.strictEqual(img.height, entry.height);
    }
});

test('SK-21 Village hub spawns Blacksmith, Merchant, Forge & Sanctuary portal with trade/recipe loops', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Village' });
    ws.create();
    const gs = window.gameState;
    const bsNpc = env.MapsData.Village.extraNPCs.find(n => n.role === 'blacksmith');
    const mNpc = env.MapsData.Village.extraNPCs.find(n => n.role === 'merchant');
    assert.ok(bsNpc && mNpc, 'Village must define Blacksmith and Merchant NPCs');

    // Blacksmith unlocks Tier-2 sword_iron recipe & starts sanctuary_forge quest
    ws._handleBlacksmithInteraction(bsNpc);
    assert.ok(gs.unlockedRecipes.includes('sword_iron'), 'Blacksmith must unlock sword_iron recipe');
    assert.ok(gs.quests.some(q => q.id === 'sanctuary_forge' && q.status === 'active'), 'Blacksmith starts sanctuary_forge quest');
    assert.ok(ws.doorGroup.getChildren().some(d => d && d.doorData && d.doorData.targetMap === 'AncientSanctuary'), 'Sanctuary entrance door must be registered in doorGroup');

    // Close Borin's dialogue before visiting Lyra
    const hud = harness.hudScene;
    if (hud.isDialogueActive) hud.endDialogue();
    if (hud.isMenuActive) hud.toggleMenu(hud.activeMenuType);

    // Merchant opens interactive BOUTIQUE DE LYRA (sell 3 wood for +10 gold, then buy Potion for 15 gold)
    gs.player.gold = 5;
    gs.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    ws._handleMerchantInteraction(mNpc);
    assert.strictEqual(hud.isMenuActive, true, 'Lyra should open interactive SHOP menu');
    assert.strictEqual(hud.activeMenuType, 'SHOP', 'Active menu type must be SHOP');
    assert.strictEqual(hud._tryShopOffer(2), true, 'Selling 3 wood should succeed');
    assert.strictEqual(gs.player.gold, 15, 'Merchant should pay 10 gold for 3 wood');
    assert.strictEqual(hud._tryShopOffer(0), true, 'Buying potion for 15 gold should succeed');
    assert.strictEqual(gs.player.gold, 0, 'Merchant should charge 15 gold for potion');
    assert.ok(gs.inventory.some(i => i.id === 'potion' && i.qty >= 1), 'Player should receive Potion de Soin');
});

test('SK-22 AncientSanctuary dungeon & Runic Altar Zelda x Albion puzzle grants & equips sword_iron', () => {
    const env = setupHeadlessEnvironment();
    assert.ok(env.MapsData.AncientSanctuary, 'AncientSanctuary map must exist');
    assert.strictEqual(env.MapsData.AncientSanctuary.biome, 'dungeon');

    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'AncientSanctuary' });
    ws.create();
    assert.ok(ws.altar, 'Sanctuary must spawn Runic Altar');

    const gs = window.gameState;
    assert.ok(ws.doorGroup.getChildren().some(d => d && d.doorData && d.doorData.targetMap === 'Village'), 'Sanctuary exit door must be registered in doorGroup');
    // Without crystal -> altar stays dormant
    assert.strictEqual(ws._handleAltarInteraction(env.MapsData.AncientSanctuary.altar, ws.altar.sprite), false);
    // With harvested crystal -> altar activates, consumes crystal, grants & equips sword_iron (+18 ATQ) & grants 80 XP
    gs.addItem({ id: 'crystal', name: 'Cristal Runique', qty: 1 });
    assert.strictEqual(ws._handleAltarInteraction(env.MapsData.AncientSanctuary.altar, ws.altar.sprite), true);
    assert.strictEqual(gs.storyFlags.sanctuary_altar_activated, true);
    assert.strictEqual(gs.player.xp, 80);
    assert.strictEqual(gs.equipment.weapon && gs.equipment.weapon.id, 'sword_iron');
    assert.strictEqual(gs.getEffectiveDamage(), (gs.player.damage || 20) + 18);
});

test('SK-23 BattleScene upgrades to SpriteKiln Toya when loaded and preserves fallback hero compatibility', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const bs = harness.battleScene;
    const origExists = bs.textures.exists.bind(bs.textures);
    bs.textures.exists = (k) => k === 'toya_idle_8dir' || k === 'toya_attack_sword' || origExists(k);
    bs.create();
    assert.strictEqual(bs.useToyaBattleSprite, true);
    assert.strictEqual(bs.playerSprite.texture.key, 'toya_idle_8dir');
});

test('SK-24 Clairiere east trail connects to Village via doorGroup & reactivates q1 on arrival', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Clairiere' });
    ws.create();
    const toVillage = ws.doorGroup.getChildren().find(d => d && d.doorData && d.doorData.targetMap === 'Village');
    assert.ok(toVillage, 'Clairiere must have an exit door leading to Village');
    const q1 = window.gameState.quests.find(q => q.id === 'q1');
    assert.strictEqual(q1.status, 'not_started', 'q1 deferred while in Clairiere');
    ws.init({ map: 'Village' });
    ws.create();
    assert.strictEqual(q1.status, 'active', 'q1 reactivated upon entering Village');
});

test('SK-25 GameManager persists storyFlags, clamps loaded hp >= 1, supports unequipItem & sword_upgrade', () => {
    const env = setupHeadlessEnvironment();
    global.localStorage.setItem('rpg_save_consent', 'true');
    const gm = window.gameState;
    gm.storyFlags.sanctuary_altar_activated = true;
    gm.player.hp = 0;
    gm.save();

    const gm2 = new env.GameManager(env.GameConfig);
    assert.strictEqual(gm2.load(), true);
    assert.strictEqual(gm2.storyFlags.sanctuary_altar_activated, true, 'storyFlags must persist across save/load');
    assert.ok(gm2.player.hp >= 1, 'Loaded HP must be clamped >= 1 to prevent death-reload loop');

    gm2.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    assert.strictEqual(gm2.equipItem('sword_iron', 'weapon'), true);
    assert.strictEqual(gm2.unequipItem('weapon'), true);
    assert.strictEqual(gm2.equipment.weapon, null);

    const baseDmg = gm2.player.damage;
    gm2.addItem({ id: 'sword_upgrade', name: 'Pierre à Aiguiser', qty: 1 });
    assert.strictEqual(gm2.useItem('sword_upgrade'), true);
    assert.strictEqual(gm2.player.damage, baseDmg + 4, 'Whetstone grants +4 permanent base ATK');
});

test('SK-26 Out-of-order sanctuary_forge completes cleanly when Altar activated before talking to Borin', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'AncientSanctuary' });
    ws.create();
    const gs = window.gameState;
    gs.addItem({ id: 'crystal', name: 'Cristal Runique', qty: 1 });
    assert.strictEqual(ws._handleAltarInteraction(env.MapsData.AncientSanctuary.altar, ws.altar.sprite), true);
    assert.strictEqual(gs.storyFlags.sanctuary_altar_activated, true);

    ws.init({ map: 'Village' });
    ws.create();
    const bsNpc = env.MapsData.Village.extraNPCs.find(n => n.role === 'blacksmith');
    const goldBefore = gs.player.gold;
    ws._handleBlacksmithInteraction(bsNpc);
    const sq = gs.quests.find(q => q.id === 'sanctuary_forge');
    assert.ok(sq && sq.status === 'completed', 'sanctuary_forge must advance step 0 and complete cleanly');
    assert.strictEqual(gs.player.gold, goldBefore + 40, 'Quest gold reward must actually be granted');
});

test('SK-27 Boss battle sleeps HUDScene, preserves boss on flee, grants XP/Gold on win & exposes 6 UI actions', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Village' });
    ws.create();
    harness.hudScene.create();
    const boss = new env.Enemy(ws, 500, 500, 'monster_boss', 'major');

    ws.startBossBattle(ws.player, boss);
    ws.time.flush();
    assert.strictEqual(harness.hudScene.isSleeping, true, 'HUDScene must sleep during boss battle');

    // Flee restores boss & wakes HUDScene
    ws.onBossBattleEnd({ victory: false });
    assert.strictEqual(harness.hudScene.isSleeping, false, 'HUDScene wakes after battle');
    assert.strictEqual(boss.active, true, 'Boss restored if player fled');
    assert.strictEqual(ws.isBossBattleTriggered, false);

    // UIScene exposes defend & potion alongside attack/magic/heal/flee
    harness.battleScene.create();
    harness.uiScene.create();
    assert.strictEqual(harness.uiScene.menuActions.length, 6);
    assert.ok(harness.uiScene.menuActions.includes('defend') && harness.uiScene.menuActions.includes('potion'));

    // Victory grants trophy + XP + Gold + storyFlag
    const goldBefore = window.gameState.player.gold;
    harness.battleScene.enemyHp = 0;
    harness.battleScene.endBattle({ victory: true });
    assert.strictEqual(window.gameState.storyFlags.boss_guardian_defeated, true);
    assert.strictEqual(window.gameState.player.gold, goldBefore + 80);
    assert.ok(window.gameState.inventory.some(i => i.id === 'boss_trophy'));
});

test('SK-28 Hatchet grants +1 harvest bonus on quantity=1 node & HUDScene.toggleMenu resists rapid tab switch', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Clairiere' });
    ws.create();
    const gs = window.gameState;
    gs.addItem({ id: 'hatchet', name: 'Hachette', qty: 1, slot: 'tool', harvestBonus: 1 });
    gs.equipItem('hatchet', 'tool');

    const node = new env.ResourceNode(ws, 200, 200, { type: 'wood', quantity: 1 });
    assert.strictEqual(node.harvest(ws.player, ws), true);
    assert.strictEqual(gs.getItemCount('wood'), 2, 'Hatchet must yield 2 wood on quantity=1 node');
    node.destroy();

    const hs = harness.hudScene;
    hs.create();
    hs.toggleMenu('INVENTAIRE');
    assert.strictEqual(hs.isMenuActive, true);
    hs.toggleMenu('INVENTAIRE'); // close
    hs.toggleMenu('QUETES'); // immediately open another tab
    assert.strictEqual(hs.isMenuActive, true);
    assert.strictEqual(hs.activeMenuType, 'QUETES');
    assert.strictEqual(hs.menuTitle.visible, true, 'Rapid tab switch must keep menu elements visible');
});

test('SK-29 well.png has clean archway alpha & Cabin/House1 interiors define distinct props', () => {
    const wellImg = decodePNG(path.join(rootDir, 'assets/props/buildings/well.png'));
    let whiteOpaque = 0;
    for (let y = 24; y < 58; y++) {
        for (let x = 24; x < 72; x++) {
            const i = (y * wellImg.width + x) * 4;
            if (wellImg.data[i + 3] > 0 && wellImg.data[i] >= 235 && wellImg.data[i + 1] >= 235 && wellImg.data[i + 2] >= 235) {
                whiteOpaque++;
            }
        }
    }
    assert.strictEqual(whiteOpaque, 0, 'well.png archway must have zero trapped opaque white pixels');
    const env = setupHeadlessEnvironment();
    assert.ok(Array.isArray(env.MapsData.ClearingCabin.extraProps) && env.MapsData.ClearingCabin.extraProps.length >= 2);
    assert.ok(Array.isArray(env.MapsData.House1.extraProps) && env.MapsData.House1.extraProps.length >= 2);
});

test('SK-30 All V3 HD characters (Toya, 19 NPCs, 14 monsters/bosses) enforce binary alpha & locked foot-anchor', () => {
    const checkBinaryAlphaAndFoot = (entry, expectFootY, tol = 2) => {
        const img = decodePNG(path.join(rootDir, entry.path));
        const fw = entry.frameWidth || img.width;
        const fh = entry.frameHeight || img.height;
        const cols = Math.floor(img.width / fw);
        const rowsN = Math.floor(img.height / fh);
        for (let r = 0; r < rowsN; r++) {
            for (let c = 0; c < cols; c++) {
                let maxY = -1;
                let opaqueCount = 0;
                for (let y = 0; y < fh; y++) {
                    for (let x = 0; x < fw; x++) {
                        const i0 = ((r * fh + y) * img.width + (c * fw + x)) * 4;
                        const a0 = img.data[i0 + 3];
                        assert.ok(a0 === 0 || a0 === 255, `${entry.key} must have crisp binary alpha (no anti-alias halo)`);
                        if (a0 === 255) {
                            opaqueCount++;
                            if (y > maxY) maxY = y;
                        }
                    }
                }
                assert.ok(opaqueCount > 20, `${entry.key} frame (${c},${r}) must not be blank`);
                if (expectFootY !== null && maxY >= 0) {
                    assert.ok(Math.abs(maxY - expectFootY) <= tol, `${entry.key} frame (${c},${r}) footY=${maxY} drifted from expected ${expectFootY} (+/-${tol})`);
                }
            }
        }
    };

    // All 19 NPCs standardized to 64x96 with anchor (0.5, 0.95) & footY=91
    const npcs = [
        'NPC_GUIDE', 'NPC_ELDER', 'NPC_VILLAGER', 'NPC_BLACKSMITH', 'NPC_MERCHANT',
        'NPC_ARTISAN', 'NPC_GUARD', 'NPC_EXPLORER', 'NPC_ALCHEMIST',
        'NPC_FARMER', 'NPC_LUMBERJACK', 'NPC_MINER', 'NPC_FISHER', 'NPC_CHILD',
        'NPC_HEALER', 'NPC_COOK', 'NPC_WARRIOR', 'NPC_ROGUE', 'NPC_DRUID'
    ];
    for (const k of npcs) {
        const e = ASSET_MANIFEST[ASSET_KEYS[k]];
        assert.strictEqual(e.width, 64, `${k} must be 64px wide`);
        assert.strictEqual(e.height, 96, `${k} must be 96px tall`);
        assert.strictEqual(e.anchor.y, 0.95, `${k} must use unified 0.95 foot anchor`);
        checkBinaryAlphaAndFoot(e, 91, 2);
    }

    // All Toya core & action sheets: 64x96 binary alpha and locked footY=91 (dodge/victory may lift up to 4px during jump)
    ['TOYA_MASTER_REF', 'TOYA_IDLE_8DIR', 'TOYA_WALK_8DIR', 'TOYA_RUN_8DIR', 'TOYA_ATTACK_SWORD', 'TOYA_ATTACK_HEAVY', 'TOYA_CAST', 'TOYA_HARVEST_WOOD'].forEach(k => {
        checkBinaryAlphaAndFoot(ASSET_MANIFEST[ASSET_KEYS[k]], 91, 3);
    });
    ['TOYA_DODGE', 'TOYA_VICTORY'].forEach(k => {
        checkBinaryAlphaAndFoot(ASSET_MANIFEST[ASSET_KEYS[k]], 91, 6);
    });

    // All 14 Monsters + Bosses (static & 6-frame sheets): binary alpha and locked footY (lunge/jump tol=5)
    const monsters = [
        ['MONSTER_SLIME', 45, 2], ['MONSTER_SLIME_SHEET', 45, 5],
        ['MONSTER_SPIDER', 45, 2], ['MONSTER_SPIDER_SHEET', 45, 5],
        ['MONSTER_SHOOTER', 91, 2], ['MONSTER_SHOOTER_SHEET', 91, 5],
        ['MONSTER_WOLF', 91, 2], ['MONSTER_WOLF_SHEET', 91, 5],
        ['MONSTER_BOAR', 91, 2], ['MONSTER_BOAR_SHEET', 91, 5],
        ['MONSTER_SKELETON', 91, 2], ['MONSTER_SKELETON_SHEET', 91, 5],
        ['MONSTER_BANDIT', 91, 2], ['MONSTER_BANDIT_SHEET', 91, 5],
        ['MONSTER_FOREST_CREATURE', 91, 2], ['MONSTER_FOREST_CREATURE_SHEET', 91, 5],
        ['MONSTER_FIRE_ELEMENTAL', 91, 2], ['MONSTER_FIRE_ELEMENTAL_SHEET', 91, 5],
        ['MONSTER_WHELP_DRAGON', 91, 2], ['MONSTER_WHELP_DRAGON_SHEET', 91, 5],
        ['MONSTER_ANCIENT_SPIRIT', null, 0], ['MONSTER_ANCIENT_SPIRIT_SHEET', null, 0],
        ['MONSTER_GOLEM', 121, 2], ['MONSTER_GOLEM_SHEET', 121, 5],
        ['MONSTER_MINI_BOSS', 121, 2], ['MONSTER_MINI_BOSS_SHEET', 121, 5],
        ['MONSTER_BOSS', 182, 2], ['MONSTER_BOSS_SHEET', 182, 6]
    ];
    for (const [k, fy, tol] of monsters) {
        checkBinaryAlphaAndFoot(ASSET_MANIFEST[ASSET_KEYS[k]], fy, tol);
    }
});

test('SK-31 Phaser V3 character integration (1.0 world, 2x battle, 0.95 foot origin, enemy HP bar & 4-mode Showcase)', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Village' });
    ws.create();

    // NPCs in WorldScene must have scale 1.0 and origin (0.5, 0.95)
    const npcZone = ws.interactiveZones.getChildren().find(z => z && z.npcData && z.sprite);
    assert.ok(npcZone && npcZone.sprite, 'Village NPC sprite must exist');
    assert.strictEqual(npcZone.sprite.scaleX, 1.0, 'NPC must render at native 1.0 scale');
    assert.strictEqual(npcZone.sprite.originY, 0.95, 'NPC must use unified 0.95 foot anchor');

    // Damaged enemy displays overhead pixel-art HP bar cleanly
    const enemy = ws.enemies.getChildren().find(e => e && e.active);
    assert.ok(enemy, 'Village must spawn wild enemies');
    enemy.takeDamage(1, 0, 0);
    assert.ok(enemy.hpBarGraphics, 'Damaged enemy must mount overhead HP bar graphics');

    // BattleScene must use integer scale 2 for both Toya and Boss Guardian
    const bs = harness.battleScene;
    bs.textures.add('toya_idle_8dir');
    bs.textures.add('monster_boss');
    bs.create();
    assert.strictEqual(bs.playerSprite.scaleX, 2, 'BattleScene Toya must use clean integer scale 2');
    assert.strictEqual(bs.enemySprite.scaleX, 2, 'BattleScene Boss must use clean integer scale 2');

    // CharacterShowcaseScene must boot cleanly in all 4 modes
    const sc = harness.showcaseScene;
    assert.doesNotThrow(() => {
        for (const mode of ['inspector', 'humanoids', 'bestiary', 'sandbox']) {
            sc.init({ mode });
            sc.create();
        }
    }, 'CharacterShowcaseScene must run all 4 modes cleanly');
});

test('SK-32 Global V3 Overhaul: autotiled cliffs, waterfall, stamina, armor/pickaxe recipes & Toya HUD portrait', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.textures.add('tileset_cliff_autotile');
    ws.textures.add('tileset_dungeon_cliff');
    ws.textures.add('prop_waterfall_sheet');
    ws.init({ map: 'Village' });
    ws.create();

    // 1. Autotiled cliffs used in Village (no rectangular fallback)
    const cliffSprs = ws.children.getChildren().filter(o => o && o.texture && o.texture.key === 'tileset_cliff_autotile');
    assert.ok(cliffSprs.length >= 10, `Expected autotiled cliff sprites in Village, got ${cliffSprs.length}`);

    // 2. Animated waterfall sprite mounted
    const wfSpr = ws.children.getChildren().find(o => o && o.texture && o.texture.key === 'prop_waterfall_sheet');
    assert.ok(wfSpr, 'Village waterfall must use animated prop_waterfall_sheet');

    // 3. Terrain surface detection for footsteps
    assert.strictEqual(ws.getTerrainSurfaceAt(27 * 64 + 32, 15 * 64 + 32), 'wood', 'Bridge tile must report wood surface');
    assert.strictEqual(ws.getTerrainSurfaceAt(10 * 64 + 32, 10 * 64 + 32), 'dirt', 'Dirt path must report dirt surface');

    // 4. Stamina drains on sprint and regenerates on idle
    const gs = window.gameState;
    assert.strictEqual(ws.player.stamina, 100, 'Player starts with 100 stamina');
    ws.player.shiftKey.isDown = true;
    ws.player.keys.D.isDown = true;
    ws.player.update(500);
    assert.ok(ws.player.stamina < 100, 'Sprinting must drain stamina');
    ws.player.shiftKey.isDown = false;
    ws.player.keys.D.isDown = false;
    const afterSprint = ws.player.stamina;
    ws.player.update(500);
    assert.ok(ws.player.stamina > afterSprint, 'Idle must regenerate stamina');

    // 5. Craftable Pickaxe (+1 mining yield) & Leather Armor (+5 DEF) + Food Stew (+50 HP)
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    gs.addItem({ id: 'wood', name: 'Bois', qty: 4 });
    gs.addItem({ id: 'fiber', name: 'Fibre sauvage', qty: 3 });
    assert.strictEqual(gs.craftItem('pickaxe_miner'), true, 'Pickaxe recipe must craft cleanly');
    assert.strictEqual(gs.getHarvestYield('copper'), 2, 'Pickaxe must grant +1 copper yield');
    assert.strictEqual(gs.craftItem('armor_leather'), true, 'Leather armor recipe must craft cleanly');
    assert.strictEqual(gs.getEffectiveDefense(), 5, 'Equipped Leather Armor must grant +5 DEF');
    gs.player.hp = 40;
    gs.addItem({ id: 'food_stew', name: 'Ragoût du Voyageur', qty: 1 });
    assert.strictEqual(gs.useItem('food_stew'), true, 'Food stew must be usable');
    assert.strictEqual(gs.player.hp, 90, 'Food stew must heal +50 HP');

    // 6. HUD Portrait texture mounted when loaded
    const hud = harness.hudScene;
    hud.textures.add('ui_toya_portrait');
    hud.create();
    assert.ok(hud.hudPortrait && hud.hudPortrait.texture.key === 'ui_toya_portrait', 'HUD must display Toya framed portrait');
});

test('SK-33 Combat Game Feel: Dodge roll i-frames, stamina cost, 3-hit directional combo & shaped hitbox', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Clairiere' });
    ws.create();
    const p = ws.player;

    // InputManager exposes DODGE action
    assert.strictEqual(window.InputActions.DODGE, 'DODGE', 'InputActions must expose DODGE');
    assert.ok(window.inputManager.getActionLabel('DODGE').includes('Ctrl'), 'Keyboard DODGE prompt must include Ctrl');

    // Dodge consumes stamina, activates i-frames (blocking takeDamage), and enforces cooldown
    const stamBefore = p.stamina;
    assert.strictEqual(p.performDodge(1, 0), true, 'Dodge must succeed with full stamina');
    assert.strictEqual(p.isDodging, true);
    assert.strictEqual(p.isInvulnerable, true);
    assert.strictEqual(p.stamina, stamBefore - p.dodgeCost, 'Dodge must consume dodgeCost stamina');
    assert.strictEqual(p.takeDamage(25, p.x + 20, p.y), false, 'Dodge i-frames must block incoming damage');
    assert.strictEqual(p.performDodge(1, 0), false, 'Cannot re-dodge while already dodging');

    ws.time.flush();
    assert.strictEqual(p.isDodging, false, 'Dodge ends cleanly');
    assert.strictEqual(p.canDodge, true, 'Dodge cooldown resets cleanly');

    // 3-hit directional combo with shaped hitbox and heavy 3rd-hit multiplier
    p.facing = 'right';
    assert.strictEqual(p.performActionAttack(), true);
    assert.strictEqual(p.comboStep, 1);
    assert.strictEqual(p.attackDamageMultiplier, 1.0);
    assert.ok(p.weaponHitbox.width > p.weaponHitbox.height, 'Horizontal slash hitbox must be wider than tall');
    ws.time.flush();

    assert.strictEqual(p.performActionAttack(), true);
    assert.strictEqual(p.comboStep, 2);
    ws.time.flush();

    p.facing = 'down';
    assert.strictEqual(p.performActionAttack(), true);
    assert.strictEqual(p.comboStep, 3, '3rd consecutive strike triggers Heavy Combo step');
    assert.strictEqual(p.isHeavySwing, true);
    assert.strictEqual(p.attackDamageMultiplier, 1.35, 'Heavy 3rd strike deals 1.35x damage');
    assert.ok(p.weaponHitbox.height > p.weaponHitbox.width, 'Vertical heavy slash hitbox must be taller than wide');
});

test('SK-34 Distinct Enemy AI (wolf flanker, boar juggernaut, goblin kiting without cyan tint) & Sanctuary guardians', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.textures.add('monster_shooter_sheet');
    ws.init({ map: 'Village' });
    ws.create();

    const wolf = ws.enemies.getChildren().find(e => e && e.enemyType === 'wolf');
    const boar = ws.enemies.getChildren().find(e => e && e.enemyType === 'boar');
    const goblin = ws.enemies.getChildren().find(e => e && e.enemyType === 'goblin_shooter');
    assert.ok(wolf && boar && goblin, 'Village must spawn wolf, boar, and goblin_shooter');
    assert.strictEqual(wolf.aiRole, 'flanker', 'Wolf uses flanker archetype');
    assert.strictEqual(boar.aiRole, 'juggernaut', 'Boar uses juggernaut archetype');
    assert.strictEqual(goblin.aiRole, 'shooter', 'Goblin uses shooter archetype');
    assert.ok(wolf.moveEvent && boar.moveEvent, 'Wolf and Boar must register active moveEvent (never frozen)');

    // Boar telegraphs & charges when Toya approaches
    ws.player.setPosition(boar.x - 90, boar.y);
    boar.updateAI(false);
    assert.strictEqual(boar.aiState, 'telegraph', 'Boar must telegraph charge when player is in range');

    // Goblin kites backward when Toya gets too close and has no cyan tint on pixel-art sheet
    assert.notStrictEqual(goblin.tint, 0x00ffff, 'SpriteKiln goblin must not be tinted ugly cyan');
    ws.player.setPosition(goblin.x - 50, goblin.y);
    goblin.updateAI(false);
    assert.strictEqual(goblin.aiState, 'kite', 'Goblin shooter must kite away at close range');
    assert.ok(goblin.body.velocity.x > 0, 'Goblin must move away from player on left');

    // Hitstop activates on heavy hit & restores cleanly
    wolf.takeDamage(10, { heavy: true, dirX: 1, dirY: 0, hitstopMs: 60 });
    assert.strictEqual(wolf.isInHitstop, true, 'Heavy hit triggers enemy hitstop state');
    assert.ok(wolf.body.velocity.x > 200, 'Directional heavy knockback applied cleanly');

    // AncientSanctuary spawns thematic skeleton & ancient_spirit instead of green meadow slimes
    ws.init({ map: 'AncientSanctuary' });
    ws.create();
    const sanctTypes = ws.enemies.getChildren().map(e => e.enemyType);
    assert.ok(sanctTypes.includes('skeleton') && sanctTypes.includes('ancient_spirit'), 'AncientSanctuary must spawn skeleton and ancient_spirit guardians');
});

test('SK-35 Tactical 2-Phase Boss Battle (Phase 2 awakening, Seismic Slash telegraph & Perfect Defend counter)', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const bs = harness.battleScene;
    bs.create();
    assert.strictEqual(bs.bossPhase, 1);

    // Trigger Phase 2 when HP <= 50%
    bs.enemyHp = 95;
    bs.enemyTurn();
    assert.strictEqual(bs.bossPhase, 2, 'Boss enters Phase 2 at <= 50% HP');
    assert.strictEqual(bs.bossCharged, true, 'Phase 2 awakens with telegraphed Seismic Slash charge');

    // Player selects Defend -> Perfect Parry reduces heavy damage, restores MP, and counter-hits Boss!
    bs.playerMp = 20;
    const bossHpBefore = bs.enemyHp;
    bs.receivePlayerSelection('defend');
    assert.strictEqual(bs.isDefending, true);
    bs.time.flush();
    assert.ok(bs.enemyHp < bossHpBefore, 'Perfect Defend must counter-attack the charging Boss');
    assert.ok(bs.playerMp > 20, 'Defend + Perfect Parry must restore MP');

    // Defeating Boss completes long-term guardian_trial quest
    window.gameState.startQuest('guardian_trial');
    bs.enemyHp = 0;
    bs.endBattle({ victory: true });
    const gt = window.gameState.quests.find(q => q.id === 'guardian_trial');
    assert.ok(gt && gt.status === 'completed', 'Victory over Guardian must complete long-term guardian_trial quest');
});

test('SK-36 Village resource yields, Stew/Sun Amulet recipes, accessory slot, Village->Clairiere door & 3/4 Altar', () => {
    const env = setupHeadlessEnvironment();
    const harness = env.createSceneHarness();
    const ws = harness.worldScene;
    ws.init({ map: 'Village' });
    ws.create();
    const gs = window.gameState;

    // 1. Village copper/fiber/berry extraResources drop their real resource (not wood!)
    const copperZone = ws.resourceGroup.getChildren().find(r => r && r.resData && r.resData.yields === 'copper');
    const berryZone = ws.resourceGroup.getChildren().find(r => r && r.resData && r.resData.yields === 'berry');
    assert.ok(copperZone && berryZone, 'Village must register real copper and berry yields');
    ws.hitResource(null, copperZone);
    ws.hitResource(null, berryZone);
    assert.strictEqual(gs.getItemCount('copper'), 1, 'Village copper vein must yield copper');
    assert.strictEqual(gs.getItemCount('berry'), 1, 'Village berry bush must yield berry');

    // 2. Return door Village -> Clairiere exists
    assert.ok(ws.doorGroup.getChildren().some(d => d && d.doorData && d.doorData.targetMap === 'Clairiere'), 'Village must have return portal to Clairiere');

    // 3. Completing q1 starts long-term guardian_trial quest
    const guideZone = ws.interactiveZones.getChildren().find(z => z && z.npcData && z.npcData.id === 'npc1');
    ws.handleInteraction(null, guideZone);
    assert.ok(gs.quests.some(q => q.id === 'guardian_trial' && q.status === 'active'), 'Completing Village q1 must unlock long-term guardian_trial quest');

    // 4. Food Stew & Sun Amulet craft cleanly and accessory bonuses apply to ATK & DEF
    gs.addItem({ id: 'berry', name: 'Baie sauvage', qty: 2 });
    gs.addItem({ id: 'herb', name: 'Herbe Médicinale', qty: 2 });
    gs.addItem({ id: 'crystal', name: 'Cristal Runique', qty: 1 });
    gs.unlockRecipe('amulet_sun');
    assert.strictEqual(gs.craftItem('food_stew'), true, 'Food Stew recipe must craft from berry + herb');
    assert.strictEqual(gs.craftItem('amulet_sun'), true, 'Sun Amulet recipe must craft from crystal + copper + herb');
    assert.strictEqual(gs.equipment.accessory && gs.equipment.accessory.id, 'amulet_sun', 'Sun Amulet auto-equips into accessory slot');
    assert.strictEqual(gs.getEffectiveDamage(), (gs.player.damage || 20) + 5, 'Sun Amulet grants +5 ATK');
    assert.strictEqual(gs.getEffectiveDefense(), 4, 'Sun Amulet grants +4 DEF');

    // 5. New 3/4 orthogonal Runic Altar is 96x96 with crisp binary alpha & slate/cyan palette (not flat green)
    const altarImg = decodePNG(path.join(rootDir, 'assets/props/buildings/altar.png'));
    assert.strictEqual(altarImg.width, 96);
    assert.strictEqual(altarImg.height, 96);
    let cyanRunes = 0;
    for (let i = 0; i < altarImg.data.length; i += 4) {
        const a = altarImg.data[i + 3];
        assert.ok(a === 0 || a === 255, 'altar.png must have binary alpha');
        if (a === 255 && altarImg.data[i + 2] > 180 && altarImg.data[i + 1] > 150) cyanRunes++;
    }
    assert.ok(cyanRunes >= 40, '3/4 Runic Altar must render glowing cyan runes/crystal');
});

console.log('================================================================================');
console.log(`  SPRITEKILN REFONTE SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
console.log('================================================================================');

if (failed > 0) {
    process.exit(1);
}
process.exit(0);
