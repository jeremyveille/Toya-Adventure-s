/**
 * tests/test_intro_clearing_suite.js
 * Opaque-box 4-tier E2E Test Suite for Toya-Adventure-s: Introduction « Clairière des Premiers Pas »
 *
 * Structure (138 tests total = 11*12 + max(5, 12/2)):
 *   - Tier 1: 60 feature tests (T1-F1-01..T1-F12-05, 5 per feature F1..F12)
 *   - Tier 2: 60 boundary/error tests (T2-F1-01..T2-F12-05, 5 per feature F1..F12)
 *   - Tier 3: 12 pairwise cross-feature tests (T3-01..T3-12)
 *   - Tier 4: 6 realistic end-to-end intro scenarios (T4-01..T4-06)
 *   - Labels all 22 mandatory functional checks [CHECK-01]..[CHECK-22].
 *
 * Execution Modes:
 *   - Strict mode (default): `node tests/test_intro_clearing_suite.js`
 *     Exits 1 if ANY test fails OR is pending M1-M4 integration.
 *   - Diagnostic mode: `node tests/test_intro_clearing_suite.js --allow-pending`
 *     Separates PENDING_M1_M4 from FAIL (TEST_ERROR); exits 0 iff TEST_ERROR === 0 and total === 138.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const { setupHeadlessEnvironment } = require('./helpers/HeadlessPhaser.js');

const ALLOW_PENDING = process.argv.includes('--allow-pending');

// ============================================================================
// SAFE PRE-M4 ENVIRONMENT & MODULE PROBE
// ============================================================================
const env = setupHeadlessEnvironment(rootDir);

function probeClassicOrCommonJS(relPath, symbolNames) {
    const fullPath = path.join(rootDir, relPath);
    if (!fs.existsSync(fullPath)) return null;
    const src = fs.readFileSync(fullPath, 'utf8');
    if (/\bmodule\.exports\b/.test(src)) {
        const mod = require(fullPath);
        if (symbolNames.length === 1 && typeof mod !== 'object') {
            global[symbolNames[0]] = mod;
            env[symbolNames[0]] = mod;
            return { [symbolNames[0]]: mod };
        }
        if (mod && typeof mod === 'object') {
            for (const name of symbolNames) {
                if (mod[name] !== undefined) {
                    global[name] = mod[name];
                    env[name] = mod[name];
                } else if (symbolNames.length === 1 && Object.keys(mod).length > 0 && !mod[name]) {
                    global[name] = mod;
                    env[name] = mod;
                }
            }
            if (symbolNames.length === 1 && !env[symbolNames[0]]) {
                global[symbolNames[0]] = mod;
                env[symbolNames[0]] = mod;
            }
            return mod;
        }
    }
    const retObj = symbolNames.map(n => `${n}: (typeof ${n} !== 'undefined' ? ${n} : undefined)`).join(', ');
    const fn = new Function(src + `\n; return { ${retObj} };`);
    const result = fn();
    for (const name of symbolNames) {
        if (result[name] !== undefined) {
            global[name] = result[name];
            env[name] = result[name];
        }
    }
    return result;
}

// Probe M1-M4 modules only if they exist on disk (pre-M4 safe)
probeClassicOrCommonJS('src/data/assets.js', ['ASSET_KEYS', 'ASSET_MANIFEST', 'LEGACY_ALIASES', 'preloadSceneAssets']);
probeClassicOrCommonJS('src/data/quests.js', ['QuestsData']);
probeClassicOrCommonJS('src/systems/DepthSortSystem.js', ['DepthSortSystem']);
probeClassicOrCommonJS('src/systems/InteractionManager.js', ['InteractionManager', 'Interactable']);
probeClassicOrCommonJS('src/systems/AmbientLifeSystem.js', ['AmbientLifeSystem']);
probeClassicOrCommonJS('src/objects/ResourceNode.js', ['ResourceNode']);
probeClassicOrCommonJS('src/objects/Pickup.js', ['Pickup']);

function loadIsolatedAudioManager(audioCtxFactory) {
    const audioPath = path.join(rootDir, 'src/managers/AudioManager.js');
    if (!fs.existsSync(audioPath)) return null;
    const src = fs.readFileSync(audioPath, 'utf8');
    const mockWin = {
        AudioContext: audioCtxFactory,
        webkitAudioContext: audioCtxFactory
    };
    const fn = new Function(
        'window',
        'AudioContext',
        'webkitAudioContext',
        src + '\n; return { AudioManager: (typeof AudioManager !== "undefined" ? AudioManager : window.AudioManager), instance: window.audioManager };'
    );
    return fn(mockWin, audioCtxFactory, audioCtxFactory);
}

function parseMainJsBoot() {
    const mainSrc = fs.readFileSync(path.join(rootDir, 'main.js'), 'utf8');
    const fakeWindow = {
        gameState: { load() {} },
        __BROWSER_BOOT_MAP__: undefined,
        __CAPTURED_CONFIG__: null
    };
    const fakePhaser = {
        AUTO: 'AUTO',
        Game: function(cfg) {
            fakeWindow.__CAPTURED_CONFIG__ = cfg;
            this.config = cfg;
        }
    };
    const fn = new Function(
        'Phaser',
        'window',
        'WorldScene',
        'BattleScene',
        'UIScene',
        'HUDScene',
        mainSrc + '\n; return { capturedConfig: window.__CAPTURED_CONFIG__, bootMap: window.__BROWSER_BOOT_MAP__ };'
    );
    return fn(
        fakePhaser,
        fakeWindow,
        env.WorldScene,
        env.BattleScene,
        env.UIScene,
        env.HUDScene
    );
}

// ============================================================================
// PENDING vs TEST_ERROR RUNNER
// ============================================================================
class PendingM1M4Error extends Error {
    constructor(message) {
        super(message);
        this.name = 'PendingM1M4Error';
    }
}

function requireM1M4(condition, message) {
    if (!condition) {
        throw new PendingM1M4Error(message);
    }
}

let totalTests = 0;
let passedTests = 0;
let pendingTests = 0;
let testErrorTests = 0;
const pendingList = [];
const errorList = [];

function runTest(tier, id, title, fn) {
    totalTests++;
    try {
        global.localStorage.clear();
        env.audioLogs.length = 0;
        env.announceLogs.length = 0;
        window.gameState = new env.GameManager(env.GameConfig);
        window.inputManager = new env.InputManager();
        fn();
        console.log(`  [PASS] [${tier}] ${id} — ${title}`);
        passedTests++;
    } catch (err) {
        if (err instanceof PendingM1M4Error) {
            console.log(`  [PENDING_M1_M4] [${tier}] ${id} — ${title} :: ${err.message}`);
            pendingTests++;
            pendingList.push({ tier, id, title, reason: err.message });
        } else {
            console.error(`  [FAIL] [${tier}] ${id} — ${title}`);
            console.error(`         ${err.name}: ${err.message}`);
            testErrorTests++;
            errorList.push({ tier, id, title, error: err });
        }
    }
}

// ============================================================================
// TEST HELPERS (No business logic mocks — only Phaser runtime spies & inputs)
// ============================================================================
function createMockPad(id = 'Xbox Wireless Controller', index = 0) {
    const buttons = [];
    for (let i = 0; i < 16; i++) buttons.push({ pressed: false, value: 0 });
    return {
        id,
        index,
        connected: true,
        axes: [0, 0, 0, 0],
        buttons,
        vibrationCalls: [],
        vibrationActuator: {
            playEffect(type, params) {
                this._calls = this._calls || [];
                this._calls.push({ type, params });
            }
        }
    };
}

function instrumentCamera(scene) {
    const cam = scene.cameras.main;
    // Non-tautological preset: force false before create() so WorldScene must explicitly enable it
    cam.roundPixels = false;
    cam._followTarget = null;
    cam._followRoundPixels = null;
    cam._lerpX = null;
    cam._lerpY = null;
    cam._shakeCalls = [];
    const origStartFollow = cam.startFollow.bind(cam);
    cam.startFollow = function(target, roundPixels = false, lerpX = 1, lerpY = lerpX) {
        cam._followTarget = target;
        cam._followRoundPixels = roundPixels;
        cam._lerpX = lerpX;
        cam._lerpY = lerpY;
        return origStartFollow(target, roundPixels, lerpX, lerpY);
    };
    const origShake = cam.shake.bind(cam);
    cam.shake = function(duration, intensity) {
        cam._shakeCalls.push({ duration, intensity });
        return origShake(duration, intensity);
    };
    return cam;
}

function createClairiereHarness(options = {}) {
    requireM1M4(env.MapsData && env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    const harness = env.createSceneHarness();
    const cam = instrumentCamera(harness.worldScene);
    const initData = Object.assign({ map: 'Clairiere' }, options.initData || {});
    harness.worldScene.init(initData);
    harness.worldScene.preload();
    harness.worldScene.create(initData);
    return { harness, cam, worldScene: harness.worldScene, hudScene: harness.hudScene, battleScene: harness.battleScene, uiScene: harness.uiScene };
}

function findMapTiles(mapData, symbol) {
    const hits = [];
    const ts = mapData.tileSize || 64;
    for (let y = 0; y < mapData.layoutText.length; y++) {
        const row = mapData.layoutText[y];
        for (let x = 0; x < row.length; x++) {
            if (row[x] === symbol) {
                hits.push({ tileX: x, tileY: y, cx: x * ts + ts / 2, cy: y * ts + ts / 2 });
            }
        }
    }
    return hits;
}

function getAllSourceFiles(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...getAllSourceFiles(full));
        else if (entry.name.endsWith('.js')) out.push(full);
    }
    return out;
}

function advancePlayerByVelocity(player, dtSec = 0.016) {
    player.x += player.body.velocity.x * dtSec;
    player.y += player.body.velocity.y * dtSec;
}

function alignPlayerBodyCenter(player, targetX, targetY) {
    if (!player || !player.body || typeof player.body.getBounds !== 'function') {
        player.setPosition(targetX, targetY);
        return;
    }
    const b = player.body.getBounds();
    const curCx = (b.left + b.right) / 2;
    const curCy = (b.top + b.bottom) / 2;
    player.setPosition(player.x + (targetX - curCx), player.y + (targetY - curCy));
}

function alignPlayerToEntityBounds(player, target) {
    if (!target) return;
    if (target.body && typeof target.body.getBounds === 'function') {
        const tb = target.body.getBounds();
        alignPlayerBodyCenter(player, (tb.left + tb.right) / 2, (tb.top + tb.bottom) / 2);
        return;
    }
    alignPlayerBodyCenter(player, target.x, target.y);
}

function readPngIHDR(filePath) {
    const buf = fs.readFileSync(filePath);
    assert.ok(buf.length > 33, `${filePath} must be > 33 bytes`);
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.ok(buf.subarray(0, 8).equals(sig), `${filePath} must have valid PNG signature`);
    const ihdrTag = buf.subarray(12, 16).toString('ascii');
    assert.strictEqual(ihdrTag, 'IHDR', `${filePath} must start with IHDR chunk`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const bitDepth = buf[24];
    const colorType = buf[25];
    return { size: buf.length, width, height, bitDepth, colorType };
}

function getTreeSprites(scene) {
    return scene.children.getChildren().filter(obj =>
        obj && obj.texture && (
            obj.texture.key === 'tex_tree' ||
            obj.texture.key === 'tex_tree_small' ||
            obj.texture.key === 'prop_tree_large' ||
            obj.texture.key === 'prop_tree_small'
        )
    );
}

function getResourceNodes(scene) {
    if (Array.isArray(scene.resourceNodes) && scene.resourceNodes.length > 0) return scene.resourceNodes;
    if (scene.resourceGroup && typeof scene.resourceGroup.getChildren === 'function') {
        return scene.resourceGroup.getChildren();
    }
    return [];
}

function getPickups(scene) {
    if (Array.isArray(scene.pickups)) return scene.pickups;
    if (scene.pickupGroup && typeof scene.pickupGroup.getChildren === 'function') {
        return scene.pickupGroup.getChildren();
    }
    return scene.children.getChildren().filter(c => env.Pickup && c instanceof env.Pickup);
}

function openWorkbenchOrCraft(hudScene, worldScene, recipeId = 'reinforced_staff') {
    if (hudScene && typeof hudScene.openWorkbench === 'function') {
        hudScene.openWorkbench(worldScene);
        if (typeof hudScene.craftSelectedRecipe === 'function') {
            return hudScene.craftSelectedRecipe(recipeId);
        }
    }
    if (typeof window.gameState.craftItem === 'function') {
        return window.gameState.craftItem(recipeId);
    }
    return false;
}

function getWorkbenchRecipes(hudScene) {
    if (hudScene && Array.isArray(hudScene.workbenchRecipes)) return hudScene.workbenchRecipes;
    const recipes = env.GameConfig.recipes || {};
    return Object.keys(recipes).map(id => Object.assign({ id }, recipes[id]));
}

function requireFirstStepsQuestData() {
    requireM1M4(env.QuestsData && env.QuestsData.first_steps, 'QuestsData.first_steps not yet implemented (M1)');
    requireM1M4(typeof window.gameState.startQuest === 'function', 'GameManager.startQuest not yet implemented (M1)');
    return env.QuestsData.first_steps;
}

function getQuestStepIndex(questDef, typeOrId) {
    const idx = questDef.steps.findIndex(s => s.id === typeOrId || s.type === typeOrId);
    if (idx < 0) {
        throw new Error(`Quest step "${typeOrId}" not found in "${questDef && questDef.id}"`);
    }
    return idx;
}

function requireClairiereAndCoreM4() {
    requireM1M4(env.MapsData && env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    requireM1M4(env.QuestsData && env.QuestsData.first_steps, 'QuestsData.first_steps not yet implemented (M1)');
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    requireM1M4(env.InteractionManager, 'InteractionManager not yet implemented (M3)');
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
}

console.log("================================================================================");
console.log("  TOYA-ADVENTURE-S — INTRODUCTION « CLAIRIÈRE DES PREMIERS PAS » E2E SUITE (138)");
console.log(`  Mode: ${ALLOW_PENDING ? 'DIAGNOSTIC (--allow-pending)' : 'STRICT'}`);
console.log("================================================================================\n");

// ============================================================================
// TIER 1: FEATURE COVERAGE (60 Tests: 5 per Feature F1..F12)
// ============================================================================
console.log("--- TIER 1: FEATURE COVERAGE (60 TESTS) ---");

// --- F1: R0 Naming Integrity & Placeholder Assets (5) ---
runTest('T1', 'T1-F1-01', 'R0 Naming Integrity source scan across src/, index.html, main.js', () => {
    // Check index.html, main.js, MapsData, and QuestsData BEFORE pending M2/M4 gates
    // so any R0 violation in M1 data or entry files fails immediately even in --allow-pending mode.
    const entryFiles = [path.join(rootDir, 'index.html'), path.join(rootDir, 'main.js')];
    for (const file of entryFiles) {
        const content = fs.readFileSync(file, 'utf8');
        assert.ok(!/bienvenue\s+[àa]\s+toya/i.test(content), `Forbidden place name "Bienvenue à Toya" found in ${file}`);
        assert.ok(!/toya_input_prefs/i.test(content), `Forbidden system key "toya_input_prefs" found in ${file}`);
    }

    // Verify MapsData, NPCs, and QuestsData never use "Toya" as zone/village/kingdom/NPC name
    Object.keys(env.MapsData || {}).forEach(mapKey => {
        assert.ok(!/toya/i.test(mapKey), `Map key "${mapKey}" must not contain Toya`);
        const m = env.MapsData[mapKey];
        assert.ok(!/toya/i.test(m.displayName || ''), `Map displayName "${m.displayName}" must not contain Toya`);
        (m.zones || []).forEach(z => assert.ok(!/toya/i.test(z.name || ''), `Zone "${z.name}" must not contain Toya`));
        (m.landmarks || []).forEach(l => assert.ok(!/toya/i.test(l.name || ''), `Landmark "${l.name}" must not contain Toya`));
        Object.values(m.npcsData || {}).forEach(n => assert.ok(!/toya/i.test(n.name || ''), `NPC "${n.name}" must not contain Toya`));
    });
    if (env.QuestsData) {
        const scanQuestNode = (node, keyName = '') => {
            if (typeof node === 'string') {
                if (/^(id|target|unlockQuest|goalTarget)$/i.test(keyName)) {
                    assert.ok(!/toya/i.test(node), `QuestsData identifier "${keyName}=${node}" must not contain Toya`);
                }
                assert.ok(!/bienvenue\s+[àa]\s+toya/i.test(node), `QuestsData must not use "Bienvenue à Toya": "${node}"`);
                assert.ok(
                    !/(?:village|royaume|r[ée]gion|clairi[èe]re|terres|monde|contr[ée]e|for[êe]t|zone|pays|cit[ée]|ville|bourg|hameau|guide|pnj|ancien|marchand|syst[èe]me)\s+(?:de\s+|du\s+|des\s+|d['’]|l['’])?toya/i.test(node),
                    `QuestsData must not use Toya as a non-hero place/NPC/system name: "${node}"`
                );
                assert.ok(
                    !/(?:\b(?:[àa]|de|du|des|vers|dans|chez|en)\s+)toya\b/i.test(node),
                    `QuestsData must not use Toya as a destination/place name: "${node}"`
                );
                assert.ok(
                    !/\btoya\b\s+(?:village|royaume|r[ée]gion|clairi[èe]re|terres|monde|guide|pnj|system)/i.test(node),
                    `QuestsData must not attach Toya to a non-hero noun: "${node}"`
                );
            } else if (Array.isArray(node)) {
                node.forEach(item => scanQuestNode(item, keyName));
            } else if (node && typeof node === 'object') {
                Object.keys(node).forEach(k => {
                    assert.ok(!/toya/i.test(k), `QuestsData key "${k}" must not contain Toya`);
                    scanQuestNode(node[k], k);
                });
            }
        };
        scanQuestNode(env.QuestsData);
    }

    const worldSrc = fs.readFileSync(path.join(rootDir, 'src/scenes/WorldScene.js'), 'utf8');
    const inputSrc = fs.readFileSync(path.join(rootDir, 'src/managers/InputManager.js'), 'utf8');
    requireM1M4(!/Bienvenue\s+[àa]\s+Toya/i.test(worldSrc), 'WorldScene.js still contains "Bienvenue à Toya" (R0 pending M4)');
    requireM1M4(!/toya_input_prefs_v1/i.test(inputSrc), 'InputManager.js still uses "toya_input_prefs_v1" (R0 pending M2)');

    const srcFiles = getAllSourceFiles(path.join(rootDir, 'src'));
    for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        assert.ok(!/bienvenue\s+[àa]\s+toya/i.test(content), `Forbidden place name "Bienvenue à Toya" found in ${file}`);
        assert.ok(!/toya_input_prefs/i.test(content), `Forbidden system key "toya_input_prefs" found in ${file}`);
    }
});

runTest('T1', 'T1-F1-02', 'localStorage keys audit (rpg_input_prefs_v1, rpg_save_v1, zero toya_* keys)', () => {
    const inputSrc = fs.readFileSync(path.join(rootDir, 'src/managers/InputManager.js'), 'utf8');
    requireM1M4(!/toya_input_prefs_v1/i.test(inputSrc), 'InputManager.js still references toya_input_prefs_v1 (pending M2)');

    global.localStorage.setItem('rpg_save_consent', 'true');
    const im = new env.InputManager();
    im.rebindAction(env.InputActions.INTERACT, ['F']);
    window.gameState.save();

    const keys = Object.keys(global.localStorage._data);
    assert.ok(keys.includes('rpg_input_prefs_v1'), 'InputManager must persist under rpg_input_prefs_v1');
    assert.ok(keys.includes('rpg_save_v1'), 'GameManager must persist under rpg_save_v1');
    for (const k of keys) {
        assert.ok(!k.toLowerCase().includes('toya'), `Forbidden localStorage key containing "toya": ${k}`);
    }
});

runTest('T1', 'T1-F1-03', 'assets/collection.webp byte-size lock (1,422,058 B) & base assets intact', () => {
    const collPath = path.join(rootDir, 'assets/collection.webp');
    assert.ok(fs.existsSync(collPath), 'assets/collection.webp must exist');
    assert.strictEqual(fs.statSync(collPath).size, 1422058, 'assets/collection.webp size must remain exactly 1,422,058 bytes');
    for (const rel of ['assets/hero_spritesheet.png', 'assets/enemy.png', 'assets/tileset.png', 'assets/hero.png']) {
        const full = path.join(rootDir, rel);
        assert.ok(fs.existsSync(full), `Required asset ${rel} missing`);
        assert.ok(fs.statSync(full).size > 0, `Required asset ${rel} is empty`);
    }
});

runTest('T1', 'T1-F1-04', 'Placeholder PNG existence & valid RGBA/RGB PNG headers for intro assets', () => {
    requireM1M4(env.ASSET_MANIFEST, 'ASSET_MANIFEST not loaded');
    const requiredPlaceholderKeys = [
        'item_fiber', 'item_berry', 'item_reinforced_staff',
        'prop_stump', 'prop_workbench', 'prop_gate_closed', 'prop_gate_open',
        'vfx_butterfly', 'vfx_bird'
    ];
    for (const key of requiredPlaceholderKeys) {
        requireM1M4(Boolean(env.ASSET_MANIFEST[key]), `Placeholder manifest entry "${key}" not yet added (M1)`);
        const entry = env.ASSET_MANIFEST[key];
        const fullPath = path.join(rootDir, entry.path);
        assert.ok(fs.existsSync(fullPath), `Placeholder PNG file missing on disk: ${entry.path}`);
        const ihdr = readPngIHDR(fullPath);
        assert.ok(ihdr.width >= 8 && ihdr.height >= 8, `Placeholder ${key} has invalid dimensions ${ihdr.width}x${ihdr.height}`);
        assert.strictEqual(ihdr.bitDepth, 8, `Placeholder ${key} bitDepth must be 8`);
        assert.ok(ihdr.colorType === 6 || ihdr.colorType === 2, `Placeholder ${key} must be RGB/RGBA PNG`);
    }
});

runTest('T1', 'T1-F1-05', 'ASSET_MANIFEST schema & ASSET_KEYS registration for intro keys', () => {
    requireM1M4(env.ASSET_MANIFEST && env.ASSET_KEYS, 'ASSET_MANIFEST/ASSET_KEYS missing');
    const keys = [
        'item_fiber', 'item_berry', 'item_reinforced_staff',
        'prop_stump', 'prop_workbench', 'prop_gate_closed', 'prop_gate_open',
        'vfx_butterfly', 'vfx_bird'
    ];
    for (const k of keys) {
        requireM1M4(Boolean(env.ASSET_MANIFEST[k]), `ASSET_MANIFEST["${k}"] pending M1`);
        const entry = env.ASSET_MANIFEST[k];
        assert.strictEqual(entry.key, k);
        assert.ok(typeof entry.path === 'string' && entry.path.startsWith('assets/'));
        assert.ok(['item', 'prop', 'vfx', 'terrain', 'monster', 'character', 'ui'].includes(entry.category));
        if (entry.category === 'prop') {
            assert.ok(entry.anchor && typeof entry.anchor.x === 'number' && typeof entry.anchor.y === 'number', `Prop ${k} requires anchor`);
        }
        assert.ok(Object.values(env.ASSET_KEYS).includes(k), `ASSET_KEYS must expose ${k}`);
    }
});

// --- F2: Clairière des Premiers Pas Map Layout, Elements & Non-Blocking Secret (5) ---
runTest('T1', 'T1-F2-01', 'MapsData.Clairiere & ClearingCabin structure + editable displayName', () => {
    requireM1M4(env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    requireM1M4(env.MapsData.ClearingCabin, 'MapsData.ClearingCabin not yet implemented (M4)');
    const c = env.MapsData.Clairiere;
    assert.strictEqual(c.tileSize, 64);
    assert.ok(typeof c.displayName === 'string' && c.displayName.includes('Clairière des Premiers Pas'), 'Clairiere displayName must default to Clairière des Premiers Pas');
    assert.ok(Array.isArray(c.layoutText) && c.layoutText.length >= 16, 'Clairiere must be a multi-path clearing, not a tiny corridor');
    const rowLen = c.layoutText[0].length;
    assert.ok(rowLen >= 20, 'Clairiere width must accommodate clearing exploration');
    c.layoutText.forEach((row, idx) => assert.strictEqual(row.length, rowLen, `Row ${idx} length mismatch`));
    assert.ok(Array.isArray(env.MapsData.ClearingCabin.layoutText) && env.MapsData.ClearingCabin.layoutText.length >= 5);
});

runTest('T1', 'T1-F2-02', 'Clairiere includes cabin, paths, pond, stumps, workbench, intro NPC, gated passage', () => {
    const { worldScene } = createClairiereHarness();
    const map = env.MapsData.Clairiere;
    const flat = map.layoutText.join('');
    assert.ok(flat.includes('H'), 'Cabin (H) required in Clairiere');
    assert.ok(flat.includes('W'), 'Small pond (W) required in Clairiere');
    assert.ok(flat.includes('d'), 'Main & secondary paths (d) required in Clairiere');
    assert.ok(flat.includes('T') || flat.includes('t'), 'Trees required in Clairiere');
    assert.ok(flat.includes('N'), 'Intro NPC (N) required in Clairiere');
    assert.ok(flat.includes('S'), 'Spawn (S) required in Clairiere');

    // Secondary paths check: path tiles spread across multiple distinct rows/columns (non-corridor)
    const pathTiles = findMapTiles(map, 'd');
    const distinctRows = new Set(pathTiles.map(t => t.tileY));
    const distinctCols = new Set(pathTiles.map(t => t.tileX));
    assert.ok(distinctRows.size >= 5 && distinctCols.size >= 6, 'Clairiere must have branching paths, not a single linear corridor');

    // Stumps, workbench, gated passage & harvestables instantiated in scene
    const nodes = getResourceNodes(worldScene);
    assert.ok(nodes.some(n => (n.type || n.resData?.type || n.resData?.yields) === 'wood'), 'Wood resource/stump required');
    assert.ok(nodes.some(n => (n.type || n.resData?.type || n.resData?.yields) === 'stone'), 'Stone resource required');
    assert.ok(worldScene.workbench || (worldScene.interactionManager && worldScene.interactionManager.interactables?.some(i => i.id === 'workbench' || i.type === 'use')), 'Workbench interactable required in Clairiere');
    assert.ok(worldScene.gate || worldScene.passageGate || (worldScene.interactionManager && worldScene.interactionManager.interactables?.some(i => /gate|passage/i.test(i.id || ''))), 'Gated passage required in Clairiere');
});

runTest('T1', 'T1-F2-03', 'Clairiere has visually distinct combat zone with <= 2 minor enemies', () => {
    const { worldScene } = createClairiereHarness();
    const map = env.MapsData.Clairiere;
    const enemies = worldScene.enemies.getChildren();
    assert.ok(enemies.length >= 1 && enemies.length <= 2, `Clairiere combat zone must have 1..2 enemies, found ${enemies.length}`);
    enemies.forEach(e => {
        assert.notStrictEqual(e.enemyType, 'major', 'Clairiere intro enemies must not be boss/major');
    });
    const combatZone = (map.zones || []).find(z => z.dangerLevel === 'wild' || /combat|sentier|ombre/i.test(z.id + ' ' + z.name));
    assert.ok(combatZone, 'Clairiere must define a distinct combat zone in zones metadata');
});

runTest('T1', 'T1-F2-04', 'Clairiere optional secret reachable & non-blocking for first_steps', () => {
    requireClairiereAndCoreM4();
    const map = env.MapsData.Clairiere;
    const secretLm = (map.landmarks || []).find(l => l.optional === true || /secret|cache|clairiere_secret/i.test(l.id));
    assert.ok(secretLm, 'Clairiere must include an optional secret landmark');
    const q = env.QuestsData.first_steps;
    const qJson = JSON.stringify(q);
    assert.ok(!qJson.includes(secretLm.id), 'Optional secret landmark must not be required by first_steps');
    const hasSecretLoot = findMapTiles(map, 'o').length > 0 || (map.extraResources || []).some(r => r.type === 'berry' || r.secret);
    assert.ok(hasSecretLoot, 'Optional secret must reward berries/chest/coins');
});

runTest('T1', 'T1-F2-05', 'Browser boot defaults to Clairiere while Village & House1 contracts stay intact', () => {
    requireM1M4(env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    const boot = parseMainJsBoot();
    requireM1M4(boot.bootMap === 'Clairiere', 'main.js __BROWSER_BOOT_MAP__ not yet set to Clairiere (M4)');
    assert.strictEqual(boot.bootMap, 'Clairiere');
    assert.strictEqual(env.MapsData.Village.layoutText.length, 25);
    assert.strictEqual(env.MapsData.Village.layoutText[0].length, 40);
    assert.strictEqual(env.MapsData.House1.layoutText.length, 7);
    assert.strictEqual(env.MapsData.House1.layoutText[0].length, 9);
});

// --- F3: Pixel-Art Camera (5) ---
runTest('T1', 'T1-F3-01', '[CHECK-08] pixelArt: true in main.js Phaser config & crisp pixel scaling', () => {
    const boot = parseMainJsBoot();
    assert.ok(boot.capturedConfig, 'main.js must instantiate Phaser.Game with config');
    assert.strictEqual(boot.capturedConfig.pixelArt, true, '[CHECK-08] main.js config.pixelArt must be true');
    assert.notStrictEqual(boot.capturedConfig.render && boot.capturedConfig.render.antialias, true, 'antialias must not be enabled');
    const zoom = (boot.capturedConfig.scale && boot.capturedConfig.scale.zoom) || 1;
    assert.ok(Number.isFinite(zoom) && zoom >= 1, 'Scale zoom must be >= 1');
});

runTest('T1', 'T1-F3-02', '[CHECK-07] cameras.main.roundPixels = true explicitly set in Clairiere WorldScene', () => {
    const { cam } = createClairiereHarness();
    assert.strictEqual(cam.roundPixels, true, '[CHECK-07] cameras.main.roundPixels must be set to true');
    assert.strictEqual(cam._followRoundPixels, true, '[CHECK-07] startFollow roundPixels arg must be true');
});

runTest('T1', 'T1-F3-03', '[CHECK-05] cameras.main.startFollow targets player with smooth lerp 0.10..0.18', () => {
    const { cam, worldScene } = createClairiereHarness();
    assert.strictEqual(cam._followTarget, worldScene.player, '[CHECK-05] Camera must follow Toya (worldScene.player)');
    assert.ok(cam._lerpX >= 0.10 && cam._lerpX <= 0.18, `[CHECK-05] lerpX (${cam._lerpX}) must be in [0.10, 0.18]`);
    assert.ok(cam._lerpY >= 0.10 && cam._lerpY <= 0.18, `[CHECK-05] lerpY (${cam._lerpY}) must be in [0.10, 0.18]`);
});

runTest('T1', 'T1-F3-04', '[CHECK-06] cameras.main.deadzone configured with small non-zero dimensions', () => {
    const { cam } = createClairiereHarness();
    assert.ok(cam.deadzone && typeof cam.deadzone === 'object', '[CHECK-06] Camera deadzone must be configured');
    assert.ok(cam.deadzone.width > 0 && cam.deadzone.width <= 120, `[CHECK-06] deadzone.width (${cam.deadzone.width}) must be small > 0`);
    assert.ok(cam.deadzone.height > 0 && cam.deadzone.height <= 90, `[CHECK-06] deadzone.height (${cam.deadzone.height}) must be small > 0`);
});

runTest('T1', 'T1-F3-05', 'Pixel-safe zoom & world bounds match Clairiere tile dimensions', () => {
    const { cam, worldScene } = createClairiereHarness();
    const map = env.MapsData.Clairiere;
    const expectedW = map.layoutText[0].length * map.tileSize;
    const expectedH = map.layoutText.length * map.tileSize;
    assert.ok(Number.isFinite(cam.zoom) && cam.zoom >= 1 && cam.zoom <= 3, `Zoom (${cam.zoom}) must be pixel-safe`);
    assert.strictEqual(worldScene.physics.world.bounds.width, expectedW);
    assert.strictEqual(worldScene.physics.world.bounds.height, expectedH);
});

// --- F4: Centralized Multi-Device InputManager & Toya Spawn/Movement (5) ---
runTest('T1', 'T1-F4-01', '[CHECK-01] Apparition de Toya at S spawn tile in Clairiere', () => {
    const { worldScene } = createClairiereHarness();
    const spawns = findMapTiles(env.MapsData.Clairiere, 'S');
    assert.strictEqual(spawns.length, 1, 'Clairiere must define exactly one S spawn tile');
    const p = worldScene.player;
    assert.ok(p, '[CHECK-01] worldScene.player must exist');
    assert.ok(p instanceof env.Player, '[CHECK-01] player must be instance of Player');
    assert.strictEqual(p.active, true);
    assert.strictEqual(p.visible, true);
    assert.strictEqual(p.texture.key, 'hero');
    assert.strictEqual(p.x, spawns[0].cx, '[CHECK-01] Toya X must match S tile center');
    assert.strictEqual(p.y, spawns[0].cy, '[CHECK-01] Toya Y must match S tile center');
    assert.strictEqual(p.hp, 100);
});

runTest('T1', 'T1-F4-02', '[CHECK-02] Déplacement ZQSD & diagonal normalization', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const kb = worldScene.input.keyboard;
    const startX = p.x;

    kb.press('D');
    worldScene.update(0, 16);
    assert.strictEqual(p.body.velocity.x, 250, '[CHECK-02] D moves right at 250 px/s');
    assert.strictEqual(p.body.velocity.y, 0);
    assert.strictEqual(p.facing, 'right');
    advancePlayerByVelocity(p, 0.1);
    assert.ok(p.x > startX, '[CHECK-02] Toya advances right');

    kb.release('D');
    kb.press('Z');
    kb.press('Q');
    worldScene.update(0, 16);
    assert.ok(p.body.velocity.x < 0 && p.body.velocity.y < 0, '[CHECK-02] Z+Q moves North-West');
    assert.ok(Math.abs(Math.hypot(p.body.velocity.x, p.body.velocity.y) - 250) < 0.05, '[CHECK-02] Diagonal speed normalized to 250');
});

runTest('T1', 'T1-F4-03', '[CHECK-03] Déplacement flèches directionnelles & diagonal', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const kb = worldScene.input.keyboard;

    kb.press('RIGHT');
    worldScene.update(0, 16);
    assert.strictEqual(p.body.velocity.x, 250, '[CHECK-03] RIGHT arrow moves right');
    assert.strictEqual(p.facing, 'right');

    kb.release('RIGHT');
    kb.press('DOWN');
    kb.press('LEFT');
    worldScene.update(0, 16);
    assert.ok(p.body.velocity.x < 0 && p.body.velocity.y > 0, '[CHECK-03] DOWN+LEFT moves South-West');
    assert.ok(Math.hypot(p.body.velocity.x, p.body.velocity.y) <= 250.05);
});

runTest('T1', 'T1-F4-04', '[CHECK-04] Déplacement manette (Left Stick + D-Pad)', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const pad = createMockPad('Xbox Wireless Controller');
    window.inputManager.handleGamepadConnected(pad);

    pad.axes[0] = 0.85;
    pad.axes[1] = 0;
    worldScene.update(0, 16);
    assert.strictEqual(window.inputManager.inputMode, 'gamepad');
    assert.ok(p.body.velocity.x > 0, '[CHECK-04] Left stick X moves Toya right');
    assert.strictEqual(p.facing, 'right');

    pad.axes[0] = 0;
    pad.buttons[env.GAMEPAD_BUTTONS.DPAD_UP].pressed = true;
    worldScene.update(0, 16);
    assert.ok(p.body.velocity.y < 0, '[CHECK-04] D-Pad UP moves Toya up');
    assert.strictEqual(p.facing, 'up');
});

runTest('T1', 'T1-F4-05', 'Centralized InputManager PAUSE action, gamepad CHARACTER & zero HUD/UI bypasses', () => {
    requireM1M4(env.InputActions && env.InputActions.PAUSE, 'InputActions.PAUSE not yet added (M2)');
    const im = new env.InputManager();
    const harness = env.createSceneHarness();
    im.attachScene(harness.worldScene);
    assert.ok(im.preferences.bindings.PAUSE.includes('ESC'), 'PAUSE must bind ESC');

    const pad = createMockPad('Xbox Controller');
    im.handleGamepadConnected(pad);
    pad.buttons[env.GAMEPAD_BUTTONS.START_OPTIONS].pressed = true;
    im.update();
    assert.strictEqual(im.justDown('PAUSE'), true, 'Gamepad Start triggers PAUSE');

    const hudSrc = fs.readFileSync(path.join(rootDir, 'src/scenes/HUDScene.js'), 'utf8');
    const uiSrc = fs.readFileSync(path.join(rootDir, 'src/scenes/UIScene.js'), 'utf8');
    assert.ok(!/Phaser\.Input\.Keyboard\.JustDown/.test(hudSrc), 'HUDScene must route inputs through InputManager');
    assert.ok(!/Phaser\.Input\.Keyboard\.JustDown/.test(uiSrc), 'UIScene must route inputs through InputManager');
});

// --- F5: DepthSortSystem, Trunk-Base Collisions & AmbientLifeSystem (5) ---
runTest('T1', 'T1-F5-01', '[CHECK-09] Y-sorting devant les arbres (player south of trunk)', () => {
    const { worldScene } = createClairiereHarness();
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    const trees = getTreeSprites(worldScene);
    assert.ok(trees.length > 0, 'Clairiere must contain trees');
    const tree = trees[0];
    const treeBaseY = tree.y;
    const p = worldScene.player;
    p.setPosition(tree.x, treeBaseY + 24);
    worldScene.update(0, 16);
    assert.strictEqual(p.depth, Math.floor(p.y), '[CHECK-09] Player depth must equal Math.floor(player.y)');
    assert.ok(p.depth > tree.depth, `[CHECK-09] Player south of trunk (${p.depth}) must render in front of tree (${tree.depth})`);
});

runTest('T1', 'T1-F5-02', '[CHECK-10] Y-sorting derrière les arbres (player north of trunk)', () => {
    const { worldScene } = createClairiereHarness();
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    const tree = getTreeSprites(worldScene)[0];
    assert.ok(tree, 'Tree sprite required');
    const p = worldScene.player;
    p.setPosition(tree.x, tree.y - 24);
    worldScene.update(0, 16);
    assert.strictEqual(p.depth, Math.floor(p.y), '[CHECK-10] Player depth must equal Math.floor(player.y)');
    assert.ok(p.depth < tree.depth, `[CHECK-10] Player north of trunk (${p.depth}) must render behind tree (${tree.depth})`);
});

runTest('T1', 'T1-F5-03', '[CHECK-11] Collision sur le tronc strictly on trunk footprint (canopy passable)', () => {
    const { worldScene } = createClairiereHarness();
    const trees = getTreeSprites(worldScene);
    assert.ok(trees.length > 0, 'Tree sprite required');
    const walls = worldScene.walls.getChildren();
    let tree = null;
    let nearbyWall = null;
    for (const candidate of trees) {
        const w = walls.find(wall =>
            Math.abs(wall.x - candidate.x) <= 20 &&
            Math.abs(wall.y - candidate.y) <= 20 &&
            wall.body && wall.body.width <= 48 && wall.body.height <= 28
        );
        if (w) {
            tree = candidate;
            nearbyWall = w;
            break;
        }
    }
    assert.ok(tree && nearbyWall, '[CHECK-11] Trunk collider must be compact ground footprint');
    const p = worldScene.player;

    // Trunk base position (aligned on player.body bounds) -> must collide with nearbyWall
    alignPlayerToEntityBounds(p, nearbyWall);
    assert.strictEqual(worldScene.physics.overlap(p, nearbyWall), true, '[CHECK-11] Player must collide with tree trunk base');

    // Canopy area north of trunk (behind trunk) -> walkable (no overlap with nearbyWall)
    alignPlayerBodyCenter(p, nearbyWall.x, nearbyWall.y - 40);
    assert.strictEqual(worldScene.physics.overlap(p, nearbyWall), false, '[CHECK-11] Canopy overhead must NOT block player movement');
});

runTest('T1', 'T1-F5-04', 'DepthSortSystem.applyYDepth sorts Toya, NPC, enemy, stump, workbench consistently', () => {
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const dummy = worldScene.add.sprite(100, 312.8, 'tex_tree');
    env.DepthSortSystem.applyYDepth(dummy, 5);
    assert.strictEqual(dummy.depth, 317, 'applyYDepth(sprite, 5) must set Math.floor(y) + 5');
    env.DepthSortSystem.applyYDepth(dummy, 0);
    assert.strictEqual(dummy.depth, 312);
});

runTest('T1', 'T1-F5-05', 'AmbientLifeSystem spawns butterflies/pollen/grass/birds with zero physics colliders', () => {
    requireM1M4(env.AmbientLifeSystem, 'AmbientLifeSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    assert.ok(worldScene.ambientLife, 'WorldScene must initialize AmbientLifeSystem in Clairiere');
    const wallCountBefore = worldScene.walls.getChildren().length;
    for (let i = 0; i < 10; i++) worldScene.update(i * 16, 16);
    assert.strictEqual(worldScene.walls.getChildren().length, wallCountBefore, 'Ambient life must never add physics walls');
    const entities = worldScene.ambientLife.entities || worldScene.ambientLife.particles || [];
    assert.ok(entities.length > 0, 'AmbientLifeSystem must spawn light ambient life elements');
    entities.forEach(e => {
        if (e.sprite) assert.ok(!e.sprite.body || !e.sprite.body.immovable, 'Ambient sprites must not block player');
    });
});

// --- F6: InteractionManager, Interactable & Lightweight HUD (5) ---
runTest('T1', 'T1-F6-01', 'InteractionManager selects single best interactable by distance, radius & facing', () => {
    requireM1M4(env.InteractionManager, 'InteractionManager not yet implemented (M3)');
    const harness = env.createSceneHarness();
    const im = new env.InteractionManager(harness.worldScene);
    const player = { x: 200, y: 200, facing: 'right', active: true };
    const tBehind = { x: 170, y: 200 };
    const tAhead = { x: 235, y: 200 };
    let triggered = null;

    im.register(tBehind, { id: 'behind', type: 'examine', radius: 60, facingRequired: true, onInteract: () => { triggered = 'behind'; } });
    im.register(tAhead, { id: 'ahead', type: 'talk', radius: 60, facingRequired: true, onInteract: () => { triggered = 'ahead'; } });

    const best = im.getBestTarget(player);
    assert.ok(best && best.id === 'ahead', 'Facing target ahead must beat target behind');
    im.triggerBest(player, harness.worldScene);
    assert.strictEqual(triggered, 'ahead');
});

runTest('T1', 'T1-F6-02', 'Dynamic bottom context prompt switches [E] <-> [A] on device change', () => {
    const { worldScene, hudScene } = createClairiereHarness();
    const prompts = [];
    worldScene.events.on('PromptUpdate', p => prompts.push(p));

    // Move player next to intro NPC
    const npcTile = findMapTiles(env.MapsData.Clairiere, 'N')[0];
    worldScene.player.setPosition(npcTile.cx, npcTile.cy + 36);
    worldScene.player.facing = 'up';
    worldScene.update(0, 16);
    assert.ok(prompts.some(p => p.includes('[E]') || p.includes('E')), 'Keyboard mode must prompt [E]');

    const pad = createMockPad('Xbox Controller');
    window.inputManager.handleGamepadConnected(pad);
    pad.axes[0] = 0.3;
    worldScene.update(0, 16);
    assert.ok(prompts.some(p => p.includes('[A]')), 'Xbox gamepad mode must switch prompt to [A]');
    if (hudScene && hudScene.contextPromptText) {
        assert.ok(hudScene.contextPromptText.text.includes('[A]'));
    }
});

runTest('T1', 'T1-F6-03', 'Lightweight HUD top-left displays HP/stamina/zone & uses dirty flag', () => {
    requireM1M4(env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    const { hudScene } = createClairiereHarness();
    assert.ok(hudScene.hudHpText && hudScene.hudHpText.text.includes('100/100'));
    assert.ok(hudScene.hudZoneText && hudScene.hudZoneText.text.length > 0);
    // Dirty flag: verify HUD tracks cached state or _hudDirty so it does not redraw redundantly every frame
    requireM1M4(
        typeof hudScene._lastHudSignature === 'string' || typeof hudScene._hudDirty === 'boolean' || typeof hudScene._dirty === 'boolean',
        'HUDScene dirty-flag optimization not yet implemented (M2)'
    );
});

runTest('T1', 'T1-F6-04', 'Top-right ObjectiveTracker syncs automatically with GameManager.getActiveObjective()', () => {
    requireFirstStepsQuestData();
    requireM1M4(env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    const { hudScene } = createClairiereHarness();
    window.gameState.startQuest('first_steps');
    const obj = window.gameState.getActiveObjective();
    assert.ok(obj && obj.questId === 'first_steps' && obj.objectiveText.length > 0);
    hudScene.update(0, 16);
    requireM1M4(hudScene.objectiveText || hudScene.objectiveTrackerText, 'HUDScene ObjectiveTracker not yet implemented (M2)');
    const tracker = hudScene.objectiveText || hudScene.objectiveTrackerText;
    assert.ok(tracker.text.includes(obj.objectiveText) || tracker.text.includes(obj.title), 'ObjectiveTracker must display active quest objective');
});

runTest('T1', 'T1-F6-05', 'Clairiere intro flow avoids intrusive blocking tutorial popups', () => {
    const { worldScene, hudScene } = createClairiereHarness();
    assert.strictEqual(hudScene.isDialogueActive, false, 'Spawning in Clairiere must NOT auto-open a blocking dialogue popup');
    assert.strictEqual(hudScene.isMenuActive, false, 'Spawning in Clairiere must NOT auto-open a modal menu');
    assert.strictEqual(worldScene.player.active, true, 'Toya must be immediately free to explore on wake');
});

// --- F7: ResourceNode Harvesting, Inventory Addition & Quest Counter Sync (5) ---
runTest('T1', 'T1-F7-01', '[CHECK-12] Récolte d un ResourceNode (wood/stone)', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const woodNode = getResourceNodes(worldScene).find(n => n instanceof env.ResourceNode && n.type === 'wood');
    assert.ok(woodNode, '[CHECK-12] Clairiere must contain a wood ResourceNode');
    const beforeQty = woodNode.quantity;
    worldScene.player.setPosition(woodNode.x, woodNode.y + 32);
    const ok = woodNode.harvest(worldScene.player, worldScene);
    assert.strictEqual(ok, true, '[CHECK-12] ResourceNode.harvest must return true');
    assert.strictEqual(woodNode.quantity, beforeQty - 1, '[CHECK-12] ResourceNode quantity must decrement by 1');
});

runTest('T1', 'T1-F7-02', '[CHECK-13] Ajout immédiat à l inventaire & stacking on ResourceNode harvest', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const woodNodes = getResourceNodes(worldScene).filter(n => n instanceof env.ResourceNode && n.type === 'wood');
    const stoneNode = getResourceNodes(worldScene).find(n => n instanceof env.ResourceNode && n.type === 'stone');
    assert.ok(woodNodes.length >= 2 && stoneNode, '[CHECK-13] Need >=2 wood nodes and >=1 stone node');

    woodNodes[0].harvest(worldScene.player, worldScene);
    assert.strictEqual(window.gameState.hasItem('wood', 1), true, '[CHECK-13] 1 wood added to inventory');
    woodNodes[1].harvest(worldScene.player, worldScene);
    assert.strictEqual(window.gameState.hasItem('wood', 2), true, '[CHECK-13] 2nd wood stacks to qty 2');
    stoneNode.harvest(worldScene.player, worldScene);
    assert.strictEqual(window.gameState.hasItem('stone', 1), true, '[CHECK-13] 1 stone added to inventory');
});

runTest('T1', 'T1-F7-03', '[CHECK-14] Mise à jour du compteur de quête on ResourceNode harvest', () => {
    const qDef = requireFirstStepsQuestData();
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect')); // collect Wood x3, Stone x2

    const woodNodes = getResourceNodes(worldScene).filter(n => n instanceof env.ResourceNode && n.type === 'wood');
    const stoneNode = getResourceNodes(worldScene).find(n => n instanceof env.ResourceNode && n.type === 'stone');
    woodNodes[0].harvest(worldScene.player, worldScene);
    woodNodes[1].harvest(worldScene.player, worldScene);
    stoneNode.harvest(worldScene.player, worldScene);

    const obj = window.gameState.getActiveObjective();
    const woodCounter = obj.counters.find(c => /bois|wood/i.test(c.label));
    const stoneCounter = obj.counters.find(c => /pierre|stone/i.test(c.label));
    assert.strictEqual(woodCounter.current, 2, '[CHECK-14] Wood counter must be 2/3');
    assert.strictEqual(woodCounter.target, 3);
    assert.strictEqual(stoneCounter.current, 1, '[CHECK-14] Stone counter must be 1/2');
    assert.strictEqual(stoneCounter.target, 2);
});

runTest('T1', 'T1-F7-04', 'ResourceNode harvest faces node, spawns floating text/particles & logs harvest audio', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const node = getResourceNodes(worldScene).find(n => n instanceof env.ResourceNode);
    worldScene.player.setPosition(node.x - 32, node.y);
    worldScene.player.facing = 'down';
    const childrenBefore = worldScene.children.getChildren().length;

    node.harvest(worldScene.player, worldScene);
    assert.strictEqual(worldScene.player.facing, 'right', 'Player must face toward ResourceNode on harvest');
    assert.ok(env.audioLogs.includes('harvest') || env.audioLogs.includes('collect'), 'AudioManager must receive harvest hook');
    assert.ok(worldScene.children.getChildren().length >= childrenBefore, 'Harvest feedback must execute cleanly');
});

runTest('T1', 'T1-F7-05', 'ResourceNode supports fiber & berry types from GameConfig', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    requireM1M4(env.GameConfig.resources.fiber && env.GameConfig.resources.berry, 'fiber/berry resources not yet in GameConfig (M1)');
    const { worldScene } = createClairiereHarness();
    const fiberNode = new env.ResourceNode(worldScene, 300, 300, { type: 'fiber', quantity: 1 });
    const berryNode = new env.ResourceNode(worldScene, 360, 300, { type: 'berry', quantity: 1 });
    assert.strictEqual(fiberNode.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(berryNode.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(window.gameState.hasItem('fiber', 1), true);
    assert.strictEqual(window.gameState.hasItem('berry', 1), true);
});

// --- F8: Data-Driven first_steps Quest Chain & Completion (5) ---
runTest('T1', 'T1-F8-01', 'QuestsData.first_steps data-driven multi-step schema', () => {
    const q = requireFirstStepsQuestData();
    assert.strictEqual(q.id, 'first_steps');
    assert.ok(Array.isArray(q.steps) && q.steps.length >= 6, 'first_steps must define >= 6 ordered steps');
    const types = new Set(q.steps.map(s => s.type));
    for (const reqType of ['explore', 'collect', 'talk', 'craft', 'defeat']) {
        assert.ok(types.has(reqType), `first_steps must include a "${reqType}" step`);
    }
    q.steps.forEach((step, idx) => {
        assert.ok(step.id && step.objectiveText && step.type, `Step ${idx} missing id/objectiveText/type`);
    });
    assert.ok(env.QuestsData.leave_clearing, 'QuestsData must define leave_clearing follow-up quest');
});

runTest('T1', 'T1-F8-02', '[CHECK-14] first_steps talk->explore->gather->craft transition preserves craft resources without forced return', () => {
    const qDef = requireFirstStepsQuestData();
    window.gameState.startQuest('first_steps');
    let obj = window.gameState.getActiveObjective();
    assert.ok(/eldrin|parler/i.test(obj.objectiveText), 'Step 0 objective must invite talking to Eldrin');

    // Talk to Eldrin -> explore_clearing
    window.gameState.completeQuestGoal('talk', 'npc_guide_intro', 'first_steps');
    obj = window.gameState.getActiveObjective();
    assert.ok(/explorer|bosquet/i.test(obj.objectiveText), 'Step 1 objective must invite exploration');

    // Explore -> gather_materials (Wood x3 & Stone x2) -> auto-advances directly to craft_reinforced_staff
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    window.gameState.syncQuestProgress();

    obj = window.gameState.getActiveObjective();
    assert.ok(/[ée]tabli|b[âa]ton/i.test(obj.objectiveText), '[CHECK-14] Gathering 3 Wood + 2 Stone advances directly to craft_reinforced_staff');
    assert.strictEqual(window.gameState.hasItem('wood', 2), true, 'Advancing to craft step must NOT consume wood needed for crafting');
    assert.strictEqual(window.gameState.hasItem('stone', 1), true, 'Advancing to craft step must NOT consume stone needed for crafting');
});

runTest('T1', 'T1-F8-03', 'first_steps step 3->4: craft reinforced_staff advances to combat & opens clearing gate', () => {
    const qDef = requireFirstStepsQuestData();
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff recipe missing (M1)');
    window.gameState.startQuest('first_steps');
    const craftIdx = getQuestStepIndex(qDef, 'craft');
    window.gameState.advanceQuestStep('first_steps', craftIdx);
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    assert.strictEqual(window.gameState.craftItem('reinforced_staff'), true);
    window.gameState.syncQuestProgress();

    const qState = window.gameState.quests.find(q => q.id === 'first_steps');
    assert.ok((qState.stepIndex ?? qState.currentStep ?? 0) > craftIdx, 'Crafting reinforced_staff must advance quest to defeat_trail_enemies');
    assert.strictEqual(window.gameState.worldFlags.clearing_gate_open, true, 'Crafting reinforced_staff must automatically open clearing_gate');
});

runTest('T1', 'T1-F8-04', '[CHECK-21] Complétion de quête first_steps grants reward & unlocks leave_clearing', () => {
    const qDef = requireFirstStepsQuestData();
    window.gameState.startQuest('first_steps');
    const lastIdx = qDef.steps.length - 1;
    const finalStep = qDef.steps[lastIdx];
    window.gameState.advanceQuestStep('first_steps', lastIdx);
    const goldBefore = window.gameState.player.gold;
    const xpBefore = window.gameState.player.xp;

    window.gameState.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    const q = window.gameState.quests.find(item => item.id === 'first_steps');
    assert.strictEqual(q.status, 'completed', '[CHECK-21] first_steps status must become completed');
    assert.ok(window.gameState.player.gold > goldBefore || window.gameState.player.xp > xpBefore, '[CHECK-21] Reward granted');

    const nextQ = window.gameState.quests.find(item => item.id === 'leave_clearing');
    assert.ok(nextQ && nextQ.status === 'active', '[CHECK-21] leave_clearing ("Quitter la Clairière des Premiers Pas") unlocked and active');

    requireM1M4(env.MapsData.Clairiere, 'WorldScene Clairiere stele quest completion audio hook pending M4');
    // Complete final step via WorldScene Stèle Runique inspection on Clairiere to verify 'quest' audio hook
    window.gameState = new env.GameManager(env.GameConfig);
    env.audioLogs.length = 0;
    const { worldScene, hudScene } = createClairiereHarness();
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', lastIdx);
    const steleCfg = env.MapsData.Clairiere.stele;
    assert.ok(steleCfg && worldScene.stele, 'Clairiere must define interactive clearing_stele');
    worldScene.player.setPosition(worldScene.stele.x, worldScene.stele.y + 40);
    worldScene.player.facing = 'up';
    worldScene.player.update();
    if (typeof worldScene.triggerContextInteraction === 'function') {
        worldScene.triggerContextInteraction();
    }
    if (hudScene && hudScene.isDialogueActive && typeof hudScene.endDialogue === 'function') {
        hudScene.endDialogue();
    }
    const qAfterStele = window.gameState.quests.find(item => item.id === 'first_steps');
    if (qAfterStele && qAfterStele.status !== 'completed') {
        const steleZone = worldScene.interactiveZones && worldScene.interactiveZones.getChildren().find(z => z.steleData);
        if (steleZone && typeof worldScene.handleInteraction === 'function') {
            worldScene.handleInteraction(worldScene.player.interactionHitbox, steleZone);
            if (hudScene && hudScene.isDialogueActive && typeof hudScene.endDialogue === 'function') {
                hudScene.endDialogue();
            }
        }
    }
    assert.strictEqual(window.gameState.quests.find(item => item.id === 'first_steps').status, 'completed', '[CHECK-21] WorldScene Stèle Runique inspection completes first_steps');
    assert.ok(env.audioLogs.includes('quest'), '[CHECK-21] Quest completion via WorldScene Stèle Runique logs quest audio hook');
});

runTest('T1', 'T1-F8-05', 'Legacy GameConfig.initialQuests q1 unit-test compatibility preserved', () => {
    assert.ok(Array.isArray(env.GameConfig.initialQuests) && env.GameConfig.initialQuests[0].id === 'q1');
    const updated = window.gameState.completeQuestGoal('talk', 'npc1');
    assert.strictEqual(updated, true);
    assert.strictEqual(window.gameState.quests[0].status, 'completed');
});

// --- F9: Workbench Crafting UI, Resource Consumption & Auto-Equip (5) ---
runTest('T1', 'T1-F9-01', 'reinforced_staff recipe data-driven schema (Bois x2, Pierre x1, weapon, +10 dmg)', () => {
    const r = env.GameConfig.recipes && env.GameConfig.recipes.reinforced_staff;
    requireM1M4(r, 'GameConfig.recipes.reinforced_staff not yet implemented (M1)');
    assert.deepStrictEqual(r.cost, [{ id: 'wood', qty: 2 }, { id: 'stone', qty: 1 }]);
    assert.strictEqual(r.result.id, 'reinforced_staff');
    assert.strictEqual(r.result.slot, 'weapon');
    assert.strictEqual(r.result.damageBonus, 10);
});

runTest('T1', 'T1-F9-02', '[CHECK-15] Craft consommant les ressources exactes (Bois -2, Pierre -1)', () => {
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff recipe not yet implemented (M1)');
    requireM1M4(Array.isArray(window.gameState.unlockedRecipes), 'GameManager M1 craft/equipment updates not yet implemented (M1)');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    const crafted = window.gameState.craftItem('reinforced_staff');
    assert.ok(crafted, '[CHECK-15] craftItem("reinforced_staff") must succeed');
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'wood').qty, 1, '[CHECK-15] Wood reduced 3 -> 1');
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'stone').qty, 1, '[CHECK-15] Stone reduced 2 -> 1');

    const harness = env.createSceneHarness();
    requireM1M4(typeof harness.hudScene.openWorkbench === 'function', 'HUDScene Workbench craft audio hook pending M2');
    window.gameState = new env.GameManager(env.GameConfig);
    env.audioLogs.length = 0;
    harness.worldScene.init({ map: 'Village' });
    harness.worldScene.preload();
    harness.worldScene.create({ map: 'Village' });
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    const uiCrafted = openWorkbenchOrCraft(harness.hudScene, harness.worldScene, 'reinforced_staff');
    assert.ok(uiCrafted, '[CHECK-15] Workbench craft of reinforced_staff must succeed');
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'wood').qty, 1, '[CHECK-15] Workbench Wood reduced 3 -> 1');
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'stone').qty, 1, '[CHECK-15] Workbench Stone reduced 2 -> 1');
    assert.ok(env.audioLogs.includes('craft') || env.audioLogs.includes('levelup'), '[CHECK-15] Craft audio hook fired');
});

runTest('T1', 'T1-F9-03', '[CHECK-16] Ajout et équipement de l objet reinforced_staff & getEffectiveDamage()', () => {
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff recipe not yet implemented (M1)');
    requireM1M4(typeof window.gameState.getEffectiveDamage === 'function', 'GameManager.getEffectiveDamage not yet implemented (M1)');
    const baseDmg = window.gameState.player.damage;
    assert.strictEqual(window.gameState.equipment.weapon, null);
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });

    window.gameState.craftItem('reinforced_staff');
    assert.strictEqual(window.gameState.hasItem('reinforced_staff', 1), true, '[CHECK-16] reinforced_staff added to inventory');
    assert.ok(window.gameState.equipment.weapon && window.gameState.equipment.weapon.id === 'reinforced_staff', '[CHECK-16] Auto-equipped in empty weapon slot');
    assert.strictEqual(window.gameState.equipment.weapon.damageBonus, 10);
    assert.strictEqual(window.gameState.getEffectiveDamage(), baseDmg + 10, '[CHECK-16] Effective damage reflects +10 weapon bonus');
});

runTest('T1', 'T1-F9-04', 'Workbench UI navigable via mouse click, keyboard, and gamepad D-pad/Confirm', () => {
    const { hudScene, worldScene } = createClairiereHarness();
    requireM1M4(typeof hudScene.openWorkbench === 'function', 'HUDScene.openWorkbench not yet implemented (M2)');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });

    hudScene.openWorkbench(worldScene);
    assert.strictEqual(hudScene.isMenuActive, true);
    const recipes = getWorkbenchRecipes(hudScene);
    const staffIdx = recipes.findIndex(r => r.id === 'reinforced_staff');
    assert.ok(staffIdx >= 0, 'Workbench UI must list reinforced_staff');

    const pad = createMockPad('Xbox Controller');
    window.inputManager.handleGamepadConnected(pad);
    hudScene.menuSelectionIndex = staffIdx;
    pad.buttons[env.GAMEPAD_BUTTONS.A_CROSS].pressed = true;
    hudScene.update(0, 16);
    assert.strictEqual(window.gameState.hasItem('reinforced_staff', 1), true, 'Gamepad Confirm in Workbench crafts selected recipe');
});

runTest('T1', 'T1-F9-05', 'Craft feedback message ("Bâton renforcé fabriqué !") & attack hint revealed', () => {
    const { hudScene, worldScene } = createClairiereHarness();
    requireM1M4(typeof hudScene.openWorkbench === 'function', 'HUDScene.openWorkbench not yet implemented (M2)');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });

    openWorkbenchOrCraft(hudScene, worldScene, 'reinforced_staff');
    const combinedLogs = env.announceLogs.join(' | ');
    assert.ok(/b[âa]ton renforc[ée]/i.test(combinedLogs), 'Craft must announce Bâton renforcé feedback');
    const attackHintRevealed = Boolean(
        (window.gameState.tutorialState && window.gameState.tutorialState.attackRevealed === true) ||
        /attaqu|espace/i.test(combinedLogs) ||
        (hudScene.contextPromptText && hudScene.contextPromptText.visible && /attaqu|espace/i.test(hudScene.contextPromptText.text || ''))
    );
    assert.ok(attackHintRevealed, 'Crafting reinforced_staff must set tutorialState.attackRevealed === true or display attack hint');
});

// --- F10: Real-Time Combat, Bounded AI & Boss-Only BattleScene (5) ---
runTest('T1', 'T1-F10-01', '[CHECK-17] Attaque directionnelle (fenêtre active uniquement) & cooldown', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const playerSrc = fs.readFileSync(path.join(rootDir, 'src/classes/Player.js'), 'utf8');
    requireM1M4(/delayedCall|attackCooldown/i.test(playerSrc), 'Timed active weaponHitbox window & cooldown not yet implemented in Player.js (M4)');

    assert.strictEqual(p.weaponHitbox.body.enable, false, '[CHECK-17] weaponHitbox disabled at rest');
    const enemyAhead = new env.Enemy(worldScene, p.x + 42, p.y - 12, 'monster_slime', 'minor');
    const enemyBehind = new env.Enemy(worldScene, p.x - 42, p.y - 12, 'monster_slime', 'minor');
    worldScene.enemies.add(enemyAhead);
    worldScene.enemies.add(enemyBehind);

    p.facing = 'right';
    worldScene.input.keyboard.press('SPACE');
    worldScene.update(0, 16);

    assert.ok(p.weaponHitbox.x > p.x, '[CHECK-17] weaponHitbox positioned in front of facing direction');
    assert.strictEqual(p.weaponHitbox.body.enable, true, '[CHECK-17] weaponHitbox active during attack window');
    worldScene.physics.step();
    assert.ok(enemyAhead.hp < 30, '[CHECK-17] Enemy in front takes damage');
    assert.strictEqual(enemyBehind.hp, 30, '[CHECK-17] Enemy behind Toya takes 0 damage');

    // Advance past active window -> hitbox disables
    worldScene.time.tick(220);
    assert.strictEqual(p.weaponHitbox.body.enable, false, '[CHECK-17] weaponHitbox disabled after active window');
    const hpAfterWindow = enemyAhead.hp;
    worldScene.physics.step();
    assert.strictEqual(enemyAhead.hp, hpAfterWindow, '[CHECK-17] No damage dealt outside active window');
});

runTest('T1', 'T1-F10-02', '[CHECK-18] Dégâts sur ennemi match getEffectiveDamage() + knockback/flash/hit audio', () => {
    const { worldScene } = createClairiereHarness();
    requireM1M4(typeof window.gameState.getEffectiveDamage === 'function', 'GameManager.getEffectiveDamage not yet implemented (M1)');
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff missing (M1)');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    window.gameState.craftItem('reinforced_staff');
    const expectedDmg = window.gameState.getEffectiveDamage();
    assert.ok(expectedDmg >= 30, 'Effective damage with reinforced_staff must include +10 bonus');

    const p = worldScene.player;
    const enemy = new env.Enemy(worldScene, p.x + 40, p.y - 12, 'monster_slime', 'minor');
    enemy.hp = 50;
    worldScene.enemies.add(enemy);
    p.facing = 'right';
    p.performActionAttack();
    worldScene.physics.step();

    assert.strictEqual(enemy.hp, 50 - expectedDmg, '[CHECK-18] Enemy HP reduced by exact getEffectiveDamage()');
    assert.strictEqual(enemy.isFlashing, true, '[CHECK-18] Enemy flashes on hit');
    assert.ok(enemy.body.velocity.x > 0, '[CHECK-18] Enemy knocked back away from player');
    assert.ok(env.audioLogs.includes('hit'), '[CHECK-18] Hit audio hook logged');
});

runTest('T1', 'T1-F10-03', '[CHECK-19] Mort d ennemi (hp <= 0, isDead, active=false, EnemyDefeated, cleanup)', () => {
    const { worldScene } = createClairiereHarness();
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const p = worldScene.player;
    const enemy = worldScene.createEnemy(p.x + 40, p.y - 12, 'minor');
    assert.ok(enemy.shadow, '[CHECK-19] Enemy shadow must exist before die()');
    enemy.hp = 15;
    let defeatedEvents = 0;
    worldScene.events.on('EnemyDefeated', () => { defeatedEvents++; });

    p.facing = 'right';
    p.performActionAttack();
    worldScene.physics.step();

    assert.ok(enemy.hp <= 0, '[CHECK-19] Enemy HP <= 0');
    assert.strictEqual(enemy.isDead, true, '[CHECK-19] enemy.isDead === true');
    assert.strictEqual(enemy.active, false, '[CHECK-19] enemy.active === false');
    assert.strictEqual(defeatedEvents, 1, '[CHECK-19] EnemyDefeated emitted once');
    assert.strictEqual(enemy.shadow, null, '[CHECK-19] Enemy shadow cleaned up');
});

runTest('T1', 'T1-F10-04', 'Bounded-aggro leash AI & Enemy.shootAtPlayer uses player.takeDamage', () => {
    const enemySrc = fs.readFileSync(path.join(rootDir, 'src/classes/Enemy.js'), 'utf8');
    requireM1M4(/leash|aggroRadius|homeX/i.test(enemySrc), 'Enemy bounded-aggro/leash AI not yet implemented (M4)');
    requireM1M4(!/window\.gameState\.player\.hp\s*-=/.test(enemySrc), 'Enemy.shootAtPlayer still mutates gameState.player.hp directly instead of player.takeDamage (M4)');

    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const shooter = new env.Enemy(worldScene, p.x + 100, p.y, 'monster_shooter', 'shooter');
    shooter.shootAtPlayer();
    p.isInvulnerable = true;
    worldScene.physics.step();
    assert.strictEqual(window.gameState.player.hp, 100, 'shootAtPlayer must respect player.takeDamage i-frames');
});

runTest('T1', 'T1-F10-05', 'BattleScene strictly boss-only vs WorldScene real-time combat separation', () => {
    const { worldScene, battleScene } = createClairiereHarness();
    const p = worldScene.player;
    const minor = worldScene.enemies.getChildren()[0];
    assert.ok(minor, 'Clairiere must have minor enemy');
    alignPlayerToEntityBounds(p, minor);
    worldScene.physics.step();
    assert.strictEqual(battleScene.isInitialized, false, 'Minor enemy contact must NEVER launch BattleScene');
    assert.strictEqual(worldScene.isSleeping, false, 'WorldScene must stay active during minor combat');

    // Boss on Village/ruins still launches BattleScene
    const bossHarness = env.createSceneHarness();
    bossHarness.worldScene.init({ map: 'Village' });
    bossHarness.worldScene.preload();
    bossHarness.worldScene.create({ map: 'Village' });
    const boss = bossHarness.worldScene.bossGroup.getChildren()[0];
    assert.ok(boss, 'Village boss must exist');
    alignPlayerToEntityBounds(bossHarness.worldScene.player, boss);
    bossHarness.worldScene.physics.step();
    bossHarness.worldScene.time.tick(600);
    assert.strictEqual(bossHarness.worldScene.isSleeping, true, 'Boss trigger puts WorldScene to sleep');
    assert.strictEqual(bossHarness.battleScene.active, true, 'Boss trigger launches BattleScene');
});

// --- F11: Pickup Ground Loot Drops & Overlap Collection (5) ---
runTest('T1', 'T1-F11-01', 'Enemy defeat drops Pickup (Fibre sauvage / coins) with bounce tween', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const enemy = worldScene.enemies.getChildren()[0];
    assert.ok(enemy, 'Enemy required');
    const beforePickups = getPickups(worldScene).length;
    enemy.takeDamage(999);
    const afterPickups = getPickups(worldScene);
    assert.ok(afterPickups.length > beforePickups, 'Enemy death must spawn a Pickup loot drop');
});

runTest('T1', 'T1-F11-02', '[CHECK-20] Ramassage de loot par overlap collects Pickup, plays loot audio & announces', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, 400, 400, { itemId: 'fiber', name: 'Fibre sauvage', qty: 2, iconKey: 'item_fiber' });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);

    alignPlayerBodyCenter(worldScene.player, pickup.x + 120, pickup.y);
    worldScene.physics.step();
    assert.strictEqual(window.gameState.hasItem('fiber', 1), false, '[CHECK-20] Separated player does not collect Pickup');

    alignPlayerToEntityBounds(worldScene.player, pickup);
    worldScene.physics.step();
    assert.strictEqual(window.gameState.hasItem('fiber', 2), true, '[CHECK-20] Overlapping player collects Fibre sauvage x2');
    assert.strictEqual(pickup.active, false, '[CHECK-20] Collected Pickup is deactivated/destroyed');
    assert.ok(env.audioLogs.includes('loot') || env.audioLogs.includes('collect'), '[CHECK-20] Loot audio hook played');
    assert.ok(env.announceLogs.length > 0, '[CHECK-20] window.announce called on loot pickup');
});

runTest('T1', 'T1-F11-03', 'Non-overlapping Pickup remains active on ground across update ticks', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, worldScene.player.x + 160, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 1 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    for (let i = 0; i < 5; i++) worldScene.physics.step();
    assert.strictEqual(pickup.active, true);
    assert.strictEqual(window.gameState.hasItem('fiber', 1), false);
});

runTest('T1', 'T1-F11-04', 'Gold Pickup increments gameState.player.gold on overlap', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const goldBefore = window.gameState.player.gold;
    const coinPickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { gold: 15, name: "Pièces d'Or" });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(coinPickup);
    alignPlayerToEntityBounds(worldScene.player, coinPickup);
    worldScene.physics.step();
    assert.strictEqual(window.gameState.player.gold, goldBefore + 15);
});

runTest('T1', 'T1-F11-05', 'Pickup depth sorted via DepthSortSystem / Math.floor(y)', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, 250, 333.7, { itemId: 'fiber', name: 'Fibre sauvage', qty: 1 });
    assert.strictEqual(pickup.depth, 333, 'Pickup depth must use Math.floor(y)');
});

// --- F12: Save/Tutorial Persistence, AudioManager & Accessibility (5) ---
runTest('T1', 'T1-F12-01', '[CHECK-22] Persistance sauvegarde & progression tutoriel au rechargement', () => {
    const qDef = requireFirstStepsQuestData();
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff recipe missing (M1)');
    global.localStorage.setItem('rpg_save_consent', 'true');

    window.gameState.startQuest('first_steps');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    window.gameState.craftItem('reinforced_staff');
    const lastIdx = qDef.steps.length - 1;
    const finalStep = qDef.steps[lastIdx];
    window.gameState.advanceQuestStep('first_steps', lastIdx);
    window.gameState.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    window.gameState.tutorialState = Object.assign(window.gameState.tutorialState || {}, { completed: true });
    window.gameState.currentMap = 'Clairiere';
    window.gameState.save();

    // Fresh reload of GameManager + WorldScene
    const reloadedState = new env.GameManager(env.GameConfig);
    assert.strictEqual(reloadedState.load(), true, '[CHECK-22] Save must load cleanly');
    window.gameState = reloadedState;

    assert.strictEqual(reloadedState.equipment.weapon.id, 'reinforced_staff', '[CHECK-22] Equipped weapon persists');
    assert.strictEqual(reloadedState.quests.find(q => q.id === 'first_steps').status, 'completed', '[CHECK-22] Completed quest persists');
    assert.strictEqual(reloadedState.quests.find(q => q.id === 'leave_clearing').status, 'active', '[CHECK-22] Follow-up quest persists');
    assert.strictEqual(reloadedState.tutorialState.completed, true, '[CHECK-22] tutorialState.completed persists');
    assert.strictEqual(reloadedState.currentMap, 'Clairiere', '[CHECK-22] currentMap persists');

    const { worldScene } = createClairiereHarness();
    const activeTutorials = (worldScene.tutorialTexts || []).filter(t => !t.done && t.active);
    assert.strictEqual(activeTutorials.length, 0, '[CHECK-22] Completed tutorial must NOT restart on reload');
});

runTest('T1', 'T1-F12-02', 'AudioManager try/catch safe without AudioContext & supports all intro hooks', () => {
    const audioPath = path.join(rootDir, 'src/managers/AudioManager.js');
    assert.ok(fs.existsSync(audioPath), 'src/managers/AudioManager.js must exist');
    const audioSrc = fs.readFileSync(audioPath, 'utf8');
    assert.ok(/try\s*\{/.test(audioSrc), 'AudioManager must guard Web Audio calls with try/catch');
    assert.ok(/harvest/.test(audioSrc), 'AudioManager must support harvest intro audio hook');

    // Unavailable AudioContext -> no throw, ctx null, play() safe
    const throwingFactory = function() { throw new Error('AudioContext blocked'); };
    const degraded = loadIsolatedAudioManager(throwingFactory);
    assert.ok(degraded && degraded.instance, 'AudioManager must instantiate safely when AudioContext throws');
    assert.strictEqual(degraded.instance.ctx, null);
    for (const hook of ['harvest', 'craft', 'attack', 'hurt', 'hit', 'loot', 'quest', 'ui_open', 'ui_close']) {
        assert.doesNotThrow(() => degraded.instance.play(hook), `AudioManager.play("${hook}") must not throw when ctx is null`);
    }
});

runTest('T1', 'T1-F12-03', 'cameraShakeEnabled = false suppresses cameras.main.shake', () => {
    requireM1M4(window.gameState.accessibility !== undefined, 'GameManager.accessibility not yet implemented (M1)');
    const { worldScene, cam } = createClairiereHarness();
    window.gameState.accessibility.cameraShakeEnabled = false;
    cam._shakeCalls.length = 0;

    worldScene.player.takeDamage(5, worldScene.player.x - 10, worldScene.player.y);
    assert.strictEqual(cam._shakeCalls.length, 0, 'Camera shake must be suppressed when cameraShakeEnabled === false');
});

runTest('T1', 'T1-F12-04', 'reducedMotion = true pauses/skips AmbientLifeSystem animations', () => {
    requireM1M4(env.AmbientLifeSystem, 'AmbientLifeSystem not yet implemented (M3)');
    requireM1M4(window.gameState.accessibility !== undefined, 'GameManager.accessibility not yet implemented (M1)');
    const { worldScene } = createClairiereHarness();
    window.gameState.accessibility.reducedMotion = true;
    const entities = worldScene.ambientLife.entities || [];
    const beforePositions = entities.map(e => ({ x: e.x ?? e.sprite?.x, y: e.y ?? e.sprite?.y }));
    for (let i = 0; i < 5; i++) worldScene.ambientLife.update(16);
    const afterPositions = entities.map(e => ({ x: e.x ?? e.sprite?.x, y: e.y ?? e.sprite?.y }));
    assert.deepStrictEqual(afterPositions, beforePositions, 'AmbientLifeSystem must halt motion when reducedMotion is true');
});

runTest('T1', 'T1-F12-05', 'window.announce() & non-color cue indicators across HUD/Workbench/Loot', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene, hudScene } = createClairiereHarness();
    assert.ok(hudScene.hudZoneText && typeof hudScene.hudZoneText.text === 'string' && hudScene.hudZoneText.text.length > 0, 'Zone cue uses explicit text label, not color alone');
    const pickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 1 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    alignPlayerToEntityBounds(worldScene.player, pickup);
    worldScene.physics.step();
    assert.ok(env.announceLogs.some(m => /fibre|ramass|obtenu/i.test(m)), 'window.announce must announce loot in French');
});

// ============================================================================
// TIER 2: BOUNDARY & CORNER CASES (60 Tests: 5 per Feature F1..F12)
// ============================================================================
console.log("\n--- TIER 2: BOUNDARY & CORNER CASES (60 TESTS) ---");

// --- F1 Boundary (5) ---
runTest('T2', 'T2-F1-01', 'R0 allowlist: "Toya" allowed only as hero reference, never in zone/NPC/key identifiers', () => {
    const worldSrc = fs.readFileSync(path.join(rootDir, 'src/scenes/WorldScene.js'), 'utf8');
    requireM1M4(!/Bienvenue\s+[àa]\s+Toya/i.test(worldSrc), 'R0 WorldScene place name still pending cleanup (M4)');
    requireM1M4(env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    assert.ok(!/toya/i.test(env.MapsData.Clairiere.displayName));
    Object.values(env.MapsData.Clairiere.npcsData || {}).forEach(n => {
        assert.ok(!/toya/i.test(n.name), `NPC ${n.name} violates R0`);
    });
});

runTest('T2', 'T2-F1-02', 'Placeholder PNG validator detects corrupt/empty files cleanly', () => {
    assert.throws(() => {
        const fakePath = path.join(rootDir, 'package.json'); // Not a PNG
        readPngIHDR(fakePath);
    }, /PNG signature/, 'Validator must reject non-PNG buffers');
});

runTest('T2', 'T2-F1-03', 'Legacy ASSET_KEYS & LEGACY_ALIASES preserved without breaking existing textures', () => {
    assert.ok(env.ASSET_KEYS && env.ASSET_MANIFEST && env.LEGACY_ALIASES);
    for (const k of ['ITEM_WOOD', 'ITEM_STONE', 'ITEM_POTION', 'ITEM_HERB', 'ITEM_HATCHET', 'PROP_TREE_LARGE', 'MONSTER_BOSS']) {
        assert.ok(env.ASSET_KEYS[k], `Legacy ASSET_KEYS.${k} missing`);
        assert.ok(env.ASSET_MANIFEST[env.ASSET_KEYS[k]], `Legacy manifest entry for ${k} missing`);
    }
});

runTest('T2', 'T2-F1-04', 'Clairiere displayName data editability does not break map/quest IDs', () => {
    requireM1M4(env.MapsData.Clairiere, 'MapsData.Clairiere not yet implemented (M4)');
    const orig = env.MapsData.Clairiere.displayName;
    try {
        env.MapsData.Clairiere.displayName = 'Clairière Renommée Test';
        const { worldScene } = createClairiereHarness();
        assert.strictEqual(worldScene.targetMapName, 'Clairiere');
        assert.strictEqual(worldScene.currentMapData.displayName, 'Clairière Renommée Test');
    } finally {
        env.MapsData.Clairiere.displayName = orig;
    }
});

runTest('T2', 'T2-F1-05', 'Zero toya_* localStorage keys written even after rebind + save + reload', () => {
    const inputSrc = fs.readFileSync(path.join(rootDir, 'src/managers/InputManager.js'), 'utf8');
    requireM1M4(!/toya_input_prefs_v1/i.test(inputSrc), 'InputManager still uses toya_input_prefs_v1 (M2)');
    global.localStorage.setItem('rpg_save_consent', 'true');
    const im = new env.InputManager();
    im.updatePreferences({ deadzone: 0.22, vibrationEnabled: false }, true);
    window.gameState.save();
    for (const key of Object.keys(global.localStorage._data)) {
        assert.ok(!/toya/i.test(key), `Key ${key} must not contain "toya"`);
    }
});

// --- F2 Boundary (5) ---
runTest('T2', 'T2-F2-01', 'Clairiere pond (W) and cabin foundation (H) block player movement', () => {
    const { worldScene } = createClairiereHarness();
    const map = env.MapsData.Clairiere;
    const ts = map.tileSize || 64;
    const waterTile = findMapTiles(map, 'W')[0];
    const cabinTiles = findMapTiles(map, 'H');
    assert.ok(waterTile && cabinTiles.length > 0);

    alignPlayerBodyCenter(worldScene.player, waterTile.cx, waterTile.cy);
    assert.strictEqual(worldScene.physics.overlap(worldScene.player, worldScene.walls), true, 'Pond W must block player');

    const bottomCabinY = Math.max(...cabinTiles.map(t => t.tileY));
    const foundationTile = cabinTiles.find(t => t.tileY === bottomCabinY) || cabinTiles[0];
    alignPlayerBodyCenter(worldScene.player, foundationTile.cx, foundationTile.tileY * ts + ts * 0.75);
    assert.strictEqual(worldScene.physics.overlap(worldScene.player, worldScene.walls), true, 'Cabin foundation H must block player');
});

runTest('T2', 'T2-F2-02', 'Closed gate blocks passage before quest step 5 and opens after NPC unlocks it', () => {
    const { worldScene } = createClairiereHarness();
    requireFirstStepsQuestData();
    const gate = worldScene.gate || worldScene.passageGate;
    requireM1M4(gate, 'Clairiere gated passage object not yet implemented (M4)');

    const gateTarget = gate.wall || gate;
    const gateOverlapTarget = gateTarget.body ? gateTarget : worldScene.walls;
    alignPlayerToEntityBounds(worldScene.player, gateTarget);
    assert.strictEqual(worldScene.physics.overlap(worldScene.player, gateOverlapTarget), true, 'Closed gate must block player before step 5');

    if (typeof worldScene.openClearingGate === 'function') worldScene.openClearingGate();
    else if (typeof gate.open === 'function') gate.open();
    assert.strictEqual(worldScene.physics.overlap(worldScene.player, gateOverlapTarget), false, 'Opened gate must allow passage');
});

runTest('T2', 'T2-F2-03', 'ClearingCabin door enter & return spawn coordinates roundtrip', () => {
    const { worldScene } = createClairiereHarness();
    const door = worldScene.doorGroup.getChildren().find(d => d.doorData && d.doorData.targetMap === 'ClearingCabin');
    assert.ok(door, 'Clairiere cabin door to ClearingCabin must exist');
    worldScene.enterDoor(worldScene.player, door);
    worldScene.time.tick(400);
    assert.strictEqual(worldScene.targetMapName, 'ClearingCabin', 'Door must transition into ClearingCabin');

    const exitDoor = worldScene.doorGroup.getChildren().find(d => d.doorData && d.doorData.targetMap === 'Clairiere');
    assert.ok(exitDoor, 'ClearingCabin must have exit door back to Clairiere');
    worldScene.enterDoor(worldScene.player, exitDoor);
    worldScene.time.tick(400);
    assert.strictEqual(worldScene.targetMapName, 'Clairiere', 'Exit door must return to Clairiere');
});

runTest('T2', 'T2-F2-04', 'Skipping optional secret allows 100% completion of first_steps', () => {
    const qDef = requireFirstStepsQuestData();
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff missing (M1)');
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    window.gameState.syncQuestProgress();
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'craft'));
    window.gameState.craftItem('reinforced_staff');
    const lastIdx = qDef.steps.length - 1;
    const finalStep = qDef.steps[lastIdx];
    window.gameState.advanceQuestStep('first_steps', lastIdx);
    window.gameState.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    assert.strictEqual(window.gameState.quests.find(q => q.id === 'first_steps').status, 'completed');
});

runTest('T2', 'T2-F2-05', 'Legacy WorldScene.init({}) fallback still resolves Village map', () => {
    const harness = env.createSceneHarness();
    harness.worldScene.init({});
    harness.worldScene.create({});
    assert.strictEqual(harness.worldScene.targetMapName, 'Village');
    assert.ok(harness.worldScene.player);
});

// --- F3 Boundary (5) ---
runTest('T2', 'T2-F3-01', 'Camera bounds match Clairiere world edge limits (0,0,w*64,h*64)', () => {
    const { worldScene } = createClairiereHarness();
    const map = env.MapsData.Clairiere;
    assert.strictEqual(worldScene.physics.world.bounds.x, 0);
    assert.strictEqual(worldScene.physics.world.bounds.y, 0);
    assert.strictEqual(worldScene.physics.world.bounds.width, map.layoutText[0].length * 64);
    assert.strictEqual(worldScene.physics.world.bounds.height, map.layoutText.length * 64);
});

runTest('T2', 'T2-F3-02', 'Deadzone dimensions strictly positive & smaller than viewport (800x600)', () => {
    const { cam } = createClairiereHarness();
    assert.ok(cam.deadzone.width > 0 && cam.deadzone.width < 200);
    assert.ok(cam.deadzone.height > 0 && cam.deadzone.height < 200);
});

runTest('T2', 'T2-F3-03', 'Camera follow lerp strictly within [0.10, 0.18] (rejects 0 or 1)', () => {
    const { cam } = createClairiereHarness();
    assert.ok(cam._lerpX >= 0.10 && cam._lerpX <= 0.18, `lerpX=${cam._lerpX} out of [0.10,0.18]`);
    assert.ok(cam._lerpY >= 0.10 && cam._lerpY <= 0.18, `lerpY=${cam._lerpY} out of [0.10,0.18]`);
});

runTest('T2', 'T2-F3-04', 'ClearingCabin interior zoom remains pixel-safe with roundPixels: true', () => {
    requireM1M4(env.MapsData.ClearingCabin, 'MapsData.ClearingCabin not yet implemented (M4)');
    const harness = env.createSceneHarness();
    const cam = instrumentCamera(harness.worldScene);
    harness.worldScene.init({ map: 'ClearingCabin' });
    harness.worldScene.create({ map: 'ClearingCabin' });
    assert.strictEqual(cam.roundPixels, true);
    assert.ok(cam.zoom >= 1 && cam.zoom <= 3);
});

runTest('T2', 'T2-F3-05', 'cameraShakeEnabled: false prevents camera shake during combat and harvest', () => {
    requireM1M4(window.gameState.accessibility !== undefined, 'accessibility settings missing (M1)');
    requireM1M4(env.ResourceNode, 'ResourceNode missing (M3)');
    const { worldScene, cam } = createClairiereHarness();
    window.gameState.accessibility.cameraShakeEnabled = false;
    cam._shakeCalls.length = 0;

    const enemy = worldScene.enemies.getChildren()[0];
    enemy.setPosition(worldScene.player.x + 36, worldScene.player.y - 12);
    worldScene.player.facing = 'right';
    worldScene.player.performActionAttack();
    worldScene.physics.step();
    assert.strictEqual(cam._shakeCalls.length, 0, 'No camera shake allowed when disabled');
});

// --- F4 Boundary (5) ---
runTest('T2', 'T2-F4-01', 'Diagonal movement clamping across ZQSD + Arrows + Gamepad stick never exceeds speed', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const pad = createMockPad();
    window.inputManager.handleGamepadConnected(pad);
    pad.axes[0] = 1.0;
    pad.axes[1] = 1.0;
    worldScene.update(0, 16);
    assert.ok(Math.hypot(p.body.velocity.x, p.body.velocity.y) <= p.speed + 0.05, 'Gamepad diagonal must clamp to speed');
});

runTest('T2', 'T2-F4-02', 'Gamepad stick drift inside deadzone (<= 0.18) yields zero velocity', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const pad = createMockPad();
    window.inputManager.handleGamepadConnected(pad);
    pad.axes[0] = 0.10;
    pad.axes[1] = -0.12;
    worldScene.update(0, 16);
    assert.strictEqual(p.body.velocity.x, 0);
    assert.strictEqual(p.body.velocity.y, 0);
});

runTest('T2', 'T2-F4-03', 'Movement frozen when player.active === false (dialogue/death)', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    p.active = false;
    worldScene.input.keyboard.press('D');
    p.update();
    assert.strictEqual(p.body.velocity.x, 0);
    assert.strictEqual(p.body.velocity.y, 0);
});

runTest('T2', 'T2-F4-04', 'PAUSE action toggles cleanly without triggering ATTACK', () => {
    requireM1M4(env.InputActions && env.InputActions.PAUSE, 'InputActions.PAUSE missing (M2)');
    const { worldScene, hudScene } = createClairiereHarness();
    worldScene.input.keyboard.press('ESC');
    window.inputManager.update();
    assert.strictEqual(window.inputManager.justDown('PAUSE'), true);
    assert.strictEqual(window.inputManager.justDown('ATTACK'), false);
    assert.strictEqual(worldScene.player.isAttacking, false);
    hudScene.update(0, 16);
    assert.strictEqual(hudScene.isMenuActive, true, 'PAUSE action must open pause menu');
    assert.strictEqual(typeof hudScene.togglePauseMenu, 'function', 'HUDScene.togglePauseMenu must be defined (M2)');
    hudScene.togglePauseMenu();
    assert.strictEqual(hudScene.isMenuActive, false, 'Second pause toggle must resume game');
});

runTest('T2', 'T2-F4-05', 'Gamepad hot-plug disconnect mid-movement falls back cleanly to keyboardMouse', () => {
    const { worldScene } = createClairiereHarness();
    const pad = createMockPad();
    window.inputManager.handleGamepadConnected(pad);
    pad.axes[0] = 0.9;
    worldScene.update(0, 16);
    assert.strictEqual(window.inputManager.inputMode, 'gamepad');

    window.inputManager.handleGamepadDisconnected(pad);
    worldScene.update(0, 16);
    assert.strictEqual(window.inputManager.inputMode, 'keyboardMouse');
    assert.strictEqual(worldScene.player.body.velocity.x, 0);
});

// --- F5 Boundary (5) ---
runTest('T2', 'T2-F5-01', 'Exact boundary player.y === treeBaseY deterministic depth tie-break', () => {
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const tree = getTreeSprites(worldScene)[0];
    worldScene.player.setPosition(tree.x, tree.y);
    worldScene.update(0, 16);
    assert.strictEqual(worldScene.player.depth, Math.floor(tree.y));
    assert.ok(Number.isFinite(tree.depth));
});

runTest('T2', 'T2-F5-02', 'Tree trunk collider width/height strictly smaller than canopy display dimensions', () => {
    const { worldScene } = createClairiereHarness();
    const tree = getTreeSprites(worldScene)[0];
    const wall = worldScene.walls.getChildren().find(w => Math.abs(w.x - tree.x) <= 20 && Math.abs(w.y - tree.y) <= 20);
    assert.ok(wall, 'Tree must have trunk wall');
    assert.ok(wall.body.width < 64 && wall.body.height < 32);
});

runTest('T2', 'T2-F5-03', 'DepthSortSystem handles negative & fractional y via Math.floor(y)', () => {
    requireM1M4(env.DepthSortSystem, 'DepthSortSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const spr = worldScene.add.sprite(50, -12.3, 'tex_tree');
    env.DepthSortSystem.applyYDepth(spr, 0);
    assert.strictEqual(spr.depth, -13);
});

runTest('T2', 'T2-F5-04', 'AmbientLifeSystem caps active ambient entities without unbounded growth', () => {
    requireM1M4(env.AmbientLifeSystem, 'AmbientLifeSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    for (let i = 0; i < 120; i++) worldScene.ambientLife.update(16);
    const entities = worldScene.ambientLife.entities || [];
    const maxCap = worldScene.ambientLife.maxEntities || 40;
    assert.ok(entities.length <= maxCap, `Ambient count (${entities.length}) must not exceed cap (${maxCap})`);
});

runTest('T2', 'T2-F5-05', 'AmbientLifeSystem cleans up cleanly on scene shutdown/restart', () => {
    requireM1M4(env.AmbientLifeSystem, 'AmbientLifeSystem not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const als = worldScene.ambientLife;
    if (typeof als.destroy === 'function') als.destroy();
    else worldScene.events.emit('shutdown');
    assert.strictEqual((als.entities || []).filter(e => e.active !== false).length, 0);
});

// --- F6 Boundary (5) ---
runTest('T2', 'T2-F6-01', 'Out-of-radius interactables return null and hide bottom prompt', () => {
    requireM1M4(env.InteractionManager, 'InteractionManager not yet implemented (M3)');
    const harness = env.createSceneHarness();
    const im = new env.InteractionManager(harness.worldScene);
    im.register({ x: 500, y: 500 }, { id: 'far', type: 'examine', radius: 50, onInteract: () => {} });
    const best = im.getBestTarget({ x: 100, y: 100, facing: 'down', active: true });
    assert.strictEqual(best, null);
});

runTest('T2', 'T2-F6-02', 'Facing-required interactable behind player loses priority', () => {
    requireM1M4(env.InteractionManager, 'InteractionManager not yet implemented (M3)');
    const harness = env.createSceneHarness();
    const im = new env.InteractionManager(harness.worldScene);
    im.register({ x: 80, y: 100 }, { id: 'behind', type: 'talk', radius: 60, facingRequired: true, onInteract: () => {} });
    const best = im.getBestTarget({ x: 100, y: 100, facing: 'right', active: true });
    assert.strictEqual(best, null, 'Target strictly behind player with facingRequired=true should not select');
});

runTest('T2', 'T2-F6-03', 'canInteract() === false excludes depleted or locked interactables', () => {
    requireM1M4(env.InteractionManager, 'InteractionManager not yet implemented (M3)');
    const harness = env.createSceneHarness();
    const im = new env.InteractionManager(harness.worldScene);
    im.register({ x: 110, y: 100 }, { id: 'locked', type: 'open', radius: 60, canInteract: () => false, onInteract: () => {} });
    assert.strictEqual(im.getBestTarget({ x: 100, y: 100, facing: 'right', active: true }), null);
});

runTest('T2', 'T2-F6-04', 'Triggering INTERACT while dialogue or menu is active is safely ignored', () => {
    const { worldScene, hudScene } = createClairiereHarness();
    const node = getResourceNodes(worldScene)[0];
    const npcTiles = findMapTiles(env.MapsData.Clairiere, 'N');
    assert.ok(node || npcTiles.length > 0, 'Clairiere must have an interactable ResourceNode or NPC');
    if (node) {
        worldScene.player.setPosition(node.x, node.y + 32);
        worldScene.player.facing = 'up';
    } else {
        worldScene.player.setPosition(npcTiles[0].cx, npcTiles[0].cy + 36);
        worldScene.player.facing = 'up';
    }
    worldScene.player.update();
    hudScene.isDialogueActive = true;
    const invBefore = JSON.stringify(window.gameState.inventory);
    const nodeQtyBefore = node ? node.quantity : null;
    let dialogueStarted = false;
    worldScene.events.on('StartDialogue', () => { dialogueStarted = true; });
    worldScene.triggerContextInteraction();
    assert.strictEqual(JSON.stringify(window.gameState.inventory), invBefore);
    if (node) assert.strictEqual(node.quantity, nodeQtyBefore);
    assert.strictEqual(dialogueStarted, false, 'Dialogue guard must ignore INTERACT while dialogue is active');
});

runTest('T2', 'T2-F6-05', 'ObjectiveTracker handles null active quest gracefully without throwing', () => {
    requireM1M4(typeof window.gameState.getActiveObjective === 'function', 'getActiveObjective not yet implemented (M1)');
    window.gameState.quests = [];
    const obj = window.gameState.getActiveObjective();
    assert.strictEqual(obj, null);
    const { hudScene } = createClairiereHarness();
    assert.doesNotThrow(() => hudScene.update(0, 16));
});

// --- F7 Boundary (5) ---
runTest('T2', 'T2-F7-01', 'Depleted ResourceNode (quantity === 0) rejects subsequent harvest', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const node = new env.ResourceNode(worldScene, 200, 200, { type: 'wood', quantity: 1 });
    assert.strictEqual(node.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(node.quantity, 0);
    assert.strictEqual(node.harvest(worldScene.player, worldScene), false);
});

runTest('T2', 'T2-F7-02', 'ResourceNode with respawnMs > 0 regenerates after timer ticks', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const node = new env.ResourceNode(worldScene, 220, 220, { type: 'berry', quantity: 1, respawnMs: 2000 });
    assert.strictEqual(node.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(node.quantity, 0);
    worldScene.time.tick(2100);
    assert.strictEqual(node.quantity, 1, 'Node must respawn after respawnMs');
});

runTest('T2', 'T2-F7-03', 'Multi-quantity ResourceNode (quantity: 3) yields 3 harvests before depleting', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const node = new env.ResourceNode(worldScene, 240, 240, { type: 'stone', quantity: 3 });
    assert.strictEqual(node.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(node.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(node.harvest(worldScene.player, worldScene), true);
    assert.strictEqual(node.harvest(worldScene.player, worldScene), false);
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'stone').qty, 3);
});

runTest('T2', 'T2-F7-04', 'Harvest blocked while player.active === false or player.isAttacking === true', () => {
    requireM1M4(env.ResourceNode, 'ResourceNode not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const node = new env.ResourceNode(worldScene, 240, 240, { type: 'wood', quantity: 2 });
    worldScene.player.active = false;
    assert.strictEqual(node.harvest(worldScene.player, worldScene), false);
    worldScene.player.active = true;
    worldScene.player.isAttacking = true;
    assert.strictEqual(node.harvest(worldScene.player, worldScene), false);
});

runTest('T2', 'T2-F7-05', 'Quest counter caps display at target (never 4/3 overflow)', () => {
    const qDef = requireFirstStepsQuestData();
    const collectIdx = getQuestStepIndex(qDef, 'collect');
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', collectIdx);
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 5 });
    window.gameState.syncQuestProgress();
    const q = window.gameState.quests.find(item => item.id === 'first_steps');
    const stepCollect = q.steps ? q.steps[collectIdx] : env.QuestsData.first_steps.steps[collectIdx];
    const woodReq = (stepCollect.requirements || []).find(r => r.id === 'wood');
    const obj = window.gameState.getActiveObjective();
    assert.ok(obj && Array.isArray(obj.counters), 'getActiveObjective() must return counters array');
    const wc = obj.counters.find(c => /bois|wood/i.test(c.label));
    assert.ok(wc, 'Wood counter must exist in active objective counters');
    assert.ok(wc.current <= (woodReq ? woodReq.qty : 3));
});

// --- F8 Boundary (5) ---
runTest('T2', 'T2-F8-01', 'Completed first_steps cannot re-complete or double-grant rewards', () => {
    const qDef = requireFirstStepsQuestData();
    window.gameState.startQuest('first_steps');
    const lastIdx = qDef.steps.length - 1;
    const finalStep = qDef.steps[lastIdx];
    window.gameState.advanceQuestStep('first_steps', lastIdx);
    window.gameState.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    const goldAfterFirst = window.gameState.player.gold;
    const second = window.gameState.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    assert.strictEqual(second, false);
    assert.strictEqual(window.gameState.player.gold, goldAfterFirst);
});

runTest('T2', 'T2-F8-02', 'Gather -> craft_reinforced_staff transition preserves Wood x2 + Stone x1 for crafting', () => {
    const qDef = requireFirstStepsQuestData();
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    window.gameState.syncQuestProgress();
    const q = window.gameState.quests.find(item => item.id === 'first_steps');
    assert.strictEqual(q.stepIndex, getQuestStepIndex(qDef, 'craft'));
    assert.ok(window.gameState.hasItem('wood', 2));
    assert.ok(window.gameState.hasItem('stone', 1));
});

runTest('T2', 'T2-F8-03', 'Pre-harvesting Wood/Stone before talking to NPC still counts once gather_materials activates', () => {
    const qDef = requireFirstStepsQuestData();
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));
    window.gameState.syncQuestProgress();
    const obj = window.gameState.getActiveObjective();
    assert.ok(/[ée]tabli|b[âa]ton/i.test(obj.objectiveText), 'Pre-harvested materials must auto-satisfy gather_materials and advance to craft_reinforced_staff');
});

runTest('T2', 'T2-F8-04', 'advanceQuestStep rejects invalid or out-of-bounds step indices', () => {
    requireFirstStepsQuestData();
    window.gameState.startQuest('first_steps');
    const q = window.gameState.quests.find(item => item.id === 'first_steps');
    const negRes = window.gameState.advanceQuestStep('first_steps', -1);
    assert.ok(!negRes, 'advanceQuestStep must reject negative step index (-1)');
    assert.ok(q.stepIndex >= 0, 'Quest stepIndex must never become negative');
    const oobRes = window.gameState.advanceQuestStep('first_steps', 999);
    assert.ok(!oobRes, 'advanceQuestStep must reject wildly out-of-bounds step index (999)');
    assert.strictEqual(q.status, 'active', 'Out-of-bounds step index (999) must not prematurely complete quest');
    assert.strictEqual(window.gameState.advanceQuestStep('unknown_quest', 1), null);
});

runTest('T2', 'T2-F8-05', 'leave_clearing remains locked until first_steps completes', () => {
    requireFirstStepsQuestData();
    window.gameState.startQuest('first_steps');
    const leave = window.gameState.quests.find(q => q.id === 'leave_clearing');
    assert.ok(!leave || leave.status !== 'active', 'leave_clearing must not be active before first_steps completes');
});

// --- F9 Boundary (5) ---
runTest('T2', 'T2-F9-01', 'Craft fails cleanly when missing 1 Wood or 1 Stone with zero partial deduction', () => {
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff missing (M1)');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 1 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    assert.strictEqual(Boolean(window.gameState.craftItem('reinforced_staff')), false);
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'wood').qty, 1);
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'stone').qty, 1);
});

runTest('T2', 'T2-F9-02', 'Locked recipe rejected even when inventory has required materials', () => {
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff missing (M1)');
    requireM1M4(Array.isArray(window.gameState.unlockedRecipes), 'unlockedRecipes tracking not yet implemented (M1)');
    window.gameState.unlockedRecipes = [];
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 5 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 5 });
    assert.strictEqual(Boolean(window.gameState.craftItem('reinforced_staff')), false);
});

runTest('T2', 'T2-F9-03', 'Occupied weapon slot is NOT silently overwritten when crafting another weapon', () => {
    requireM1M4(env.GameConfig.recipes.reinforced_staff, 'reinforced_staff missing (M1)');
    window.gameState.addItem({ id: 'old_sword', name: 'Vieille Épée', qty: 1, slot: 'weapon', damageBonus: 4 });
    window.gameState.equipItem('old_sword', 'weapon');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    window.gameState.craftItem('reinforced_staff');
    assert.strictEqual(window.gameState.equipment.weapon.id, 'old_sword', 'Existing equipped weapon must not be silently overwritten');
});

runTest('T2', 'T2-F9-04', 'equipItem with unowned itemId or invalid slot returns false', () => {
    assert.strictEqual(window.gameState.equipItem('nonexistent_item', 'weapon'), false);
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 1 });
    assert.strictEqual(window.gameState.equipItem('wood', 'invalid_slot'), false);
});

runTest('T2', 'T2-F9-05', 'getEffectiveDamage() falls back to base player.damage when weapon is null', () => {
    requireM1M4(typeof window.gameState.getEffectiveDamage === 'function', 'getEffectiveDamage not yet implemented (M1)');
    assert.strictEqual(window.gameState.equipment.weapon, null);
    assert.strictEqual(window.gameState.getEffectiveDamage(), window.gameState.player.damage);
});

// --- F10 Boundary (5) ---
runTest('T2', 'T2-F10-01', 'Enemy overlapping inactive weaponHitbox outside attack window takes 0 damage', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    const enemy = new env.Enemy(worldScene, p.x + 20, p.y - 12, 'monster_slime', 'minor');
    worldScene.enemies.add(enemy);
    p.weaponHitbox.setPosition(enemy.x, enemy.y);
    p.weaponHitbox.body.setEnable(false);
    worldScene.physics.step();
    assert.strictEqual(enemy.hp, 30);
});

runTest('T2', 'T2-F10-02', 'Attack cooldown rejects rapid consecutive attacks before cooldown expires', () => {
    const playerSrc = fs.readFileSync(path.join(rootDir, 'src/classes/Player.js'), 'utf8');
    requireM1M4(/cooldown|canAttack/i.test(playerSrc), 'Player attack cooldown not yet implemented (M4)');
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    p.performActionAttack();
    worldScene.time.tick(200);
    // Immediately after active window but before cooldown ends
    const prevAttacking = p.isAttacking;
    p.performActionAttack();
    assert.strictEqual(prevAttacking, false);
    assert.strictEqual(p.weaponHitbox.body.enable, false, 'Rapid re-attack during cooldown must be rejected');
});

runTest('T2', 'T2-F10-03', 'Enemy beyond leash / outside aggro radius stops chasing & returns/idles', () => {
    const enemySrc = fs.readFileSync(path.join(rootDir, 'src/classes/Enemy.js'), 'utf8');
    requireM1M4(/leash|aggroRadius|homeX/i.test(enemySrc), 'Enemy bounded leash AI not yet implemented (M4)');
    const { worldScene } = createClairiereHarness();
    const enemy = worldScene.enemies.getChildren()[0];
    worldScene.player.setPosition(enemy.x + 800, enemy.y + 800);
    enemy.randomWander();
    assert.strictEqual(enemy.isTelegraphing, false, 'Distant player outside aggro must not trigger charge');
});

runTest('T2', 'T2-F10-04', 'Player invulnerability i-frames block repeated hits within 600ms', () => {
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    assert.strictEqual(p.takeDamage(10, p.x - 10, p.y), true);
    assert.strictEqual(window.gameState.player.hp, 90);
    assert.strictEqual(p.takeDamage(10, p.x - 10, p.y), false, 'Second hit during i-frames must be ignored');
    assert.strictEqual(window.gameState.player.hp, 90);
    worldScene.time.tick(650);
    assert.strictEqual(p.isInvulnerable, false);
});

runTest('T2', 'T2-F10-05', 'Defeating 1 of 2 enemies does not trigger BattleScene or complete 2-enemy step early', () => {
    requireFirstStepsQuestData();
    const { worldScene, battleScene } = createClairiereHarness();
    window.gameState.startQuest('first_steps');
    const defeatIdx = getQuestStepIndex(env.QuestsData.first_steps, 'defeat');
    window.gameState.advanceQuestStep('first_steps', defeatIdx);
    const enemies = worldScene.enemies.getChildren();
    assert.ok(enemies.length === 2, 'Clairiere combat zone must have 2 enemies');
    enemies[0].takeDamage(999);
    assert.strictEqual(battleScene.isInitialized, false);
    const q = window.gameState.quests.find(i => i.id === 'first_steps');
    assert.strictEqual(q.status, 'active', 'Quest must remain active after defeating 1 of 2 enemies');
    assert.ok((q.stepProgress || 0) < 2, '2-enemy defeat counter must remain < 2 after defeating 1 enemy');
});

// --- F11 Boundary (5) ---
runTest('T2', 'T2-F11-01', 'Repeated physics.step() on same Pickup does not double-collect', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 2 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    alignPlayerToEntityBounds(worldScene.player, pickup);
    worldScene.physics.step();
    worldScene.physics.step();
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'fiber').qty, 2);
});

runTest('T2', 'T2-F11-02', 'Inactive/dead player cannot collect Pickup', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 2 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    alignPlayerToEntityBounds(worldScene.player, pickup);
    worldScene.player.active = false;
    worldScene.physics.step();
    assert.strictEqual(window.gameState.hasItem('fiber', 1), false);
    assert.strictEqual(pickup.active, true);
});

runTest('T2', 'T2-F11-03', 'Pickup with qty: 0 and gold: 0 handled safely without NaN', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre', qty: 0, gold: 0 });
    alignPlayerToEntityBounds(worldScene.player, pickup);
    assert.doesNotThrow(() => {
        if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
        worldScene.physics.step();
    });
    assert.ok(Number.isFinite(window.gameState.player.gold));
});

runTest('T2', 'T2-F11-04', 'Multiple stacked Pickups collected cleanly in single physics step', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const p1 = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 1 });
    const p2 = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 1, gold: 5 });
    if (worldScene.pickupGroup) { worldScene.pickupGroup.add(p1); worldScene.pickupGroup.add(p2); }
    alignPlayerToEntityBounds(worldScene.player, p1);
    worldScene.physics.step();
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'fiber').qty, 2);
    assert.strictEqual(window.gameState.player.gold, 5);
});

runTest('T2', 'T2-F11-05', 'Pickup destroyed cleanly on scene transition without dangling overlaps', () => {
    requireM1M4(env.Pickup, 'Pickup not yet implemented (M3)');
    const { worldScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, 300, 300, { itemId: 'fiber', name: 'Fibre', qty: 1 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    pickup.destroy();
    assert.strictEqual(pickup.active, false);
    assert.doesNotThrow(() => worldScene.physics.step());
});

// --- F12 Boundary (5) ---
runTest('T2', 'T2-F12-01', 'Without RGPD consent (rpg_save_consent !== true), save() writes nothing', () => {
    global.localStorage.setItem('rpg_save_consent', 'false');
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.save();
    assert.strictEqual(global.localStorage.getItem('rpg_save_v1'), null);
});

runTest('T2', 'T2-F12-02', 'Corrupted JSON in rpg_save_v1 returns false without throwing', () => {
    global.localStorage.setItem('rpg_save_v1', '{invalid-json:::');
    assert.strictEqual(window.gameState.load(), false);
});

runTest('T2', 'T2-F12-03', 'Unknown sound key in AudioManager.play("unknown_sfx") is a safe no-op', () => {
    const audioPath = path.join(rootDir, 'src/managers/AudioManager.js');
    assert.ok(fs.existsSync(audioPath), 'src/managers/AudioManager.js must exist');
    const audioSrc = fs.readFileSync(audioPath, 'utf8');
    assert.ok(/try\s*\{/.test(audioSrc), 'AudioManager must guard Web Audio calls with try/catch');
    const loaded = loadIsolatedAudioManager(undefined);
    assert.ok(loaded && loaded.instance, 'AudioManager must instantiate safely when AudioContext is undefined');
    assert.doesNotThrow(() => loaded.instance.play('unknown_sfx'));
});

runTest('T2', 'T2-F12-04', 'tutorialState.completed remains true after multiple save/load cycles', () => {
    requireM1M4(window.gameState.tutorialState !== undefined, 'GameManager.tutorialState not yet implemented (M1)');
    global.localStorage.setItem('rpg_save_consent', 'true');
    window.gameState.tutorialState.completed = true;
    window.gameState.save();
    const g2 = new env.GameManager(env.GameConfig);
    assert.strictEqual(g2.load(), true);
    g2.save();
    const g3 = new env.GameManager(env.GameConfig);
    assert.strictEqual(g3.load(), true);
    assert.strictEqual(g3.tutorialState.completed, true);
});

runTest('T2', 'T2-F12-05', 'Accessibility preferences (cameraShakeEnabled, reducedMotion) persist across save/load', () => {
    requireM1M4(window.gameState.accessibility !== undefined, 'GameManager.accessibility not yet implemented (M1)');
    global.localStorage.setItem('rpg_save_consent', 'true');
    window.gameState.accessibility.cameraShakeEnabled = false;
    window.gameState.accessibility.reducedMotion = true;
    window.gameState.save();
    const reloaded = new env.GameManager(env.GameConfig);
    assert.strictEqual(reloaded.load(), true);
    assert.strictEqual(reloaded.accessibility.cameraShakeEnabled, false);
    assert.strictEqual(reloaded.accessibility.reducedMotion, true);
});

// ============================================================================
// TIER 3: CROSS-FEATURE PAIRWISE COMBINATIONS (12 Tests)
// ============================================================================
console.log("\n--- TIER 3: PAIRWISE CROSS-FEATURE COMBINATIONS (12 TESTS) ---");

runTest('T3', 'T3-01', 'InputManager + InteractionManager + Dynamic Prompt ([E] <-> [A] & A-button trigger)', () => {
    requireClairiereAndCoreM4();
    const { worldScene, hudScene } = createClairiereHarness();
    const npcTile = findMapTiles(env.MapsData.Clairiere, 'N')[0];
    worldScene.player.setPosition(npcTile.cx, npcTile.cy + 36);
    worldScene.player.facing = 'up';
    const prompts = [];
    worldScene.events.on('PromptUpdate', p => prompts.push(p));

    worldScene.update(0, 16);
    assert.ok(prompts.some(p => p.includes('[E]')), 'Keyboard prompt should include [E]');

    const pad = createMockPad('Xbox Controller');
    window.inputManager.handleGamepadConnected(pad);
    pad.axes[0] = 0.3;
    worldScene.update(0, 16);
    pad.axes[0] = 0;
    worldScene.player.setPosition(npcTile.cx, npcTile.cy + 36);
    worldScene.player.facing = 'up';
    worldScene.update(0, 16);
    assert.ok(prompts.some(p => p.includes('[A]')), 'Gamepad prompt should include [A] before pressing A_CROSS');

    pad.buttons[env.GAMEPAD_BUTTONS.A_CROSS].pressed = true;
    worldScene.update(0, 16);
    assert.strictEqual(hudScene.isDialogueActive, true, 'Pressing A_CROSS should trigger NPC dialogue');
});

runTest('T3', 'T3-02', 'ResourceNode + GameManager Inventory + ObjectiveTracker HUD sync', () => {
    requireClairiereAndCoreM4();
    const qDef = requireFirstStepsQuestData();
    const { worldScene, hudScene } = createClairiereHarness();
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));

    const woods = getResourceNodes(worldScene).filter(n => n.type === 'wood');
    const stones = getResourceNodes(worldScene).filter(n => n.type === 'stone');
    assert.ok(woods.length >= 3 && stones.length >= 2);
    woods.slice(0, 3).forEach(w => w.harvest(worldScene.player, worldScene));
    stones.slice(0, 2).forEach(s => s.harvest(worldScene.player, worldScene));

    hudScene.update(0, 16);
    const obj = window.gameState.getActiveObjective();
    assert.ok(/[ée]tabli|b[âa]ton/i.test(obj.objectiveText));
});

runTest('T3', 'T3-03', 'DepthSortSystem + OcclusionManager + AmbientLifeSystem cohesion', () => {
    requireClairiereAndCoreM4();
    requireM1M4(env.AmbientLifeSystem, 'AmbientLifeSystem missing (M3)');
    const { worldScene } = createClairiereHarness();
    const tree = getTreeSprites(worldScene)[0];
    worldScene.player.setPosition(tree.x, tree.y - 30);
    worldScene.update(0, 16);
    assert.ok(worldScene.player.depth < tree.depth);
    assert.ok(tree.alpha <= 0.4, 'Canopy should fade behind tree via OcclusionManager');
});

runTest('T3', 'T3-04', 'Workbench UI + GameManager Craft + Auto-Equip + Effective Damage', () => {
    requireClairiereAndCoreM4();
    const { hudScene, worldScene } = createClairiereHarness();
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    const base = window.gameState.getEffectiveDamage();
    assert.ok(openWorkbenchOrCraft(hudScene, worldScene, 'reinforced_staff'));
    assert.strictEqual(window.gameState.equipment.weapon.id, 'reinforced_staff');
    assert.strictEqual(window.gameState.getEffectiveDamage(), base + 10);
});

runTest('T3', 'T3-05', 'Equipped reinforced_staff + Directional weaponHitbox + Enemy Death + Pickup Drop', () => {
    requireClairiereAndCoreM4();
    const { worldScene } = createClairiereHarness();
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    window.gameState.craftItem('reinforced_staff');

    const enemy = worldScene.enemies.getChildren()[0];
    enemy.hp = 30;
    worldScene.player.setPosition(enemy.x - 40, enemy.y + 12);
    worldScene.player.facing = 'right';
    worldScene.player.performActionAttack();
    worldScene.physics.step();
    assert.strictEqual(enemy.isDead, true);
    assert.ok(getPickups(worldScene).length > 0);
});

runTest('T3', 'T3-06', 'Gated Passage (worldFlags) + Quest Progression + Combat Zone Entry', () => {
    requireClairiereAndCoreM4();
    const { worldScene } = createClairiereHarness();
    const gate = worldScene.gate || worldScene.passageGate;
    requireM1M4(gate, 'Gated passage object missing (M4)');
    const gateTarget = gate.wall || gate;
    const gateOverlapTarget = gateTarget.body ? gateTarget : worldScene.walls;
    alignPlayerToEntityBounds(worldScene.player, gateTarget);
    assert.strictEqual(worldScene.physics.overlap(worldScene.player, gateOverlapTarget), true);
    if (typeof worldScene.openClearingGate === 'function') worldScene.openClearingGate();
    else if (typeof gate.open === 'function') gate.open();
    assert.strictEqual(worldScene.physics.overlap(worldScene.player, gateOverlapTarget), false);
});

runTest('T3', 'T3-07', 'Bounded Enemy AI + Shooter takeDamage + Player I-Frames + Camera Shake Toggle', () => {
    requireClairiereAndCoreM4();
    const { worldScene, cam } = createClairiereHarness();
    window.gameState.accessibility.cameraShakeEnabled = false;
    cam._shakeCalls.length = 0;
    const p = worldScene.player;
    assert.strictEqual(p.takeDamage(10, p.x - 20, p.y), true);
    assert.strictEqual(p.isInvulnerable, true);
    assert.strictEqual(cam._shakeCalls.length, 0);
    assert.strictEqual(window.gameState.player.hp, 90);
});

runTest('T3', 'T3-08', 'Pickup Overlap + AudioManager + window.announce() + HUD Refresh', () => {
    requireClairiereAndCoreM4();
    const { worldScene, hudScene } = createClairiereHarness();
    const pickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 2 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    alignPlayerToEntityBounds(worldScene.player, pickup);
    worldScene.physics.step();
    hudScene.update(0, 16);
    assert.ok(env.audioLogs.includes('loot') || env.audioLogs.includes('collect'));
    assert.ok(env.announceLogs.length > 0);
    assert.strictEqual(window.gameState.hasItem('fiber', 2), true);
});

runTest('T3', 'T3-09', 'WorldScene Real-Time Combat vs BattleScene Boss-Only Separation', () => {
    requireClairiereAndCoreM4();
    const { worldScene, battleScene } = createClairiereHarness();
    const enemies = worldScene.enemies.getChildren();
    enemies.forEach(e => {
        worldScene.player.setPosition(e.x - 36, e.y + 12);
        worldScene.player.facing = 'right';
        worldScene.player.performActionAttack();
        worldScene.physics.step();
        worldScene.time.tick(500);
    });
    assert.strictEqual(battleScene.isInitialized, false);
});

runTest('T3', 'T3-10', 'Optional Secret + MapDiscoverySystem + Non-Blocking first_steps', () => {
    requireClairiereAndCoreM4();
    const { worldScene } = createClairiereHarness();
    const secretLm = (env.MapsData.Clairiere.landmarks || []).find(l => l.optional === true || /secret/i.test(l.id));
    assert.ok(secretLm, 'Optional secret landmark required');
    const ts = env.MapsData.Clairiere.tileSize;
    worldScene.player.setPosition(secretLm.tileX * ts + ts / 2, secretLm.tileY * ts + ts / 2);
    worldScene.updateDiscovery();
    assert.ok(worldScene.mapDiscovery.isLandmarkDiscovered('Clairiere', secretLm.id));
});

runTest('T3', 'T3-11', 'RGPD Save + Clairiere currentMap + unlockedRecipes + Reload', () => {
    requireClairiereAndCoreM4();
    global.localStorage.setItem('rpg_save_consent', 'true');
    window.gameState.currentMap = 'Clairiere';
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.addItem({ id: 'stone', name: 'Pierre', qty: 1 });
    window.gameState.craftItem('reinforced_staff');
    window.gameState.save();

    const fresh = new env.GameManager(env.GameConfig);
    assert.strictEqual(fresh.load(), true);
    assert.strictEqual(fresh.currentMap, 'Clairiere');
    assert.strictEqual(fresh.equipment.weapon.id, 'reinforced_staff');
});

runTest('T3', 'T3-12', 'reducedMotion Accessibility + AmbientLifeSystem + HUD Pause (InputActions.PAUSE)', () => {
    requireClairiereAndCoreM4();
    requireM1M4(env.AmbientLifeSystem, 'AmbientLifeSystem missing (M3)');
    requireM1M4(env.InputActions.PAUSE, 'InputActions.PAUSE missing (M2)');
    const { worldScene, hudScene } = createClairiereHarness();
    window.gameState.accessibility.reducedMotion = true;
    worldScene.ambientLife.update(16);
    assert.strictEqual(typeof hudScene.togglePauseMenu, 'function', 'HUDScene.togglePauseMenu must be implemented (M2)');
    hudScene.togglePauseMenu();
    assert.strictEqual(hudScene.isMenuActive, true);
    hudScene.togglePauseMenu();
    assert.strictEqual(hudScene.isMenuActive, false);
});

// ============================================================================
// TIER 4: REAL-WORLD END-TO-END INTRO SCENARIOS (6 Scenarios)
// ============================================================================
console.log("\n--- TIER 4: REAL-WORLD END-TO-END INTRO SCENARIOS (6 SCENARIOS) ---");

runTest('T4', 'T4-01', 'Full Golden Path Intro Playthrough (Keyboard/Mouse)', () => {
    requireClairiereAndCoreM4();
    const qDef = env.QuestsData.first_steps;
    const { worldScene, hudScene, battleScene } = createClairiereHarness();

    // 1. Wake up in Clairiere, walk with ZQSD
    worldScene.input.keyboard.press('D');
    worldScene.update(0, 16);
    assert.strictEqual(worldScene.player.body.velocity.x, 250);
    worldScene.input.keyboard.release('D');

    // 2. Start first_steps & talk to intro NPC -> step 2 (Wood x3, Stone x2)
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));

    // 3. Harvest Wood x3 & Stone x2 from ResourceNodes
    const woods = getResourceNodes(worldScene).filter(n => n.type === 'wood');
    const stones = getResourceNodes(worldScene).filter(n => n.type === 'stone');
    woods.slice(0, 3).forEach(w => w.harvest(worldScene.player, worldScene));
    stones.slice(0, 2).forEach(s => s.harvest(worldScene.player, worldScene));
    window.gameState.syncQuestProgress();

    // 4. Craft & auto-equip reinforced_staff -> gate opens automatically (zero forced Guide return)
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'craft'));
    assert.ok(openWorkbenchOrCraft(hudScene, worldScene, 'reinforced_staff'));
    assert.strictEqual(window.gameState.equipment.weapon.id, 'reinforced_staff');
    assert.strictEqual(worldScene.gate.isOpen, true, 'Clearing gate must open automatically upon crafting reinforced_staff');

    // 5. Defeat 2 combat-zone enemies in real-time WorldScene
    worldScene.enemies.getChildren().forEach(e => {
        worldScene.player.setPosition(e.x - 36, e.y + 12);
        worldScene.player.facing = 'right';
        worldScene.player.performActionAttack();
        worldScene.physics.step();
        worldScene.time.tick(500);
    });
    assert.strictEqual(battleScene.isInitialized, false);

    // 6. Collect Pickup loot, inspect Stèle Runique -> complete first_steps & unlock leave_clearing
    getPickups(worldScene).forEach(pk => {
        if (pk.active) {
            alignPlayerToEntityBounds(worldScene.player, pk);
            worldScene.physics.step();
        }
    });
    const lastIdx = qDef.steps.length - 1;
    const finalStep = qDef.steps[lastIdx];
    window.gameState.advanceQuestStep('first_steps', lastIdx);
    window.gameState.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    assert.strictEqual(window.gameState.quests.find(q => q.id === 'first_steps').status, 'completed');
    assert.strictEqual(window.gameState.quests.find(q => q.id === 'leave_clearing').status, 'active');
});

runTest('T4', 'T4-02', 'Full Gamepad-Only Intro Loop (Xbox/PlayStation Pad)', () => {
    requireClairiereAndCoreM4();
    const qDef = requireFirstStepsQuestData();
    const { worldScene, hudScene } = createClairiereHarness();
    const pad = createMockPad('DualSense Wireless Controller');
    window.inputManager.handleGamepadConnected(pad);

    pad.axes[0] = 0.8;
    worldScene.update(0, 16);
    assert.strictEqual(window.inputManager.inputMode, 'gamepad');
    assert.strictEqual(window.inputManager.gamepadFamily, 'playstation');

    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));
    const woods = getResourceNodes(worldScene).filter(n => n.type === 'wood');
    const stones = getResourceNodes(worldScene).filter(n => n.type === 'stone');
    woods.slice(0, 3).forEach(w => w.harvest(worldScene.player, worldScene));
    stones.slice(0, 2).forEach(s => s.harvest(worldScene.player, worldScene));

    openWorkbenchOrCraft(hudScene, worldScene, 'reinforced_staff');
    pad.axes[0] = 0;
    pad.buttons[env.GAMEPAD_BUTTONS.X_SQUARE].pressed = true;
    worldScene.update(0, 16);
    assert.strictEqual(worldScene.player.isAttacking || env.audioLogs.includes('attack'), true);
});

runTest('T4', 'T4-03', 'Optional Secret Discovery + ClearingCabin Detour Mid-Quest', () => {
    requireClairiereAndCoreM4();
    const { worldScene } = createClairiereHarness();
    window.gameState.startQuest('first_steps');

    const secretLm = (env.MapsData.Clairiere.landmarks || []).find(l => l.optional === true || /secret/i.test(l.id));
    assert.ok(secretLm);
    const ts = env.MapsData.Clairiere.tileSize;
    worldScene.player.setPosition(secretLm.tileX * ts + ts / 2, secretLm.tileY * ts + ts / 2);
    worldScene.updateDiscovery();

    const door = worldScene.doorGroup.getChildren().find(d => d.doorData && d.doorData.targetMap === 'ClearingCabin');
    assert.ok(door);
    worldScene.enterDoor(worldScene.player, door);
    worldScene.time.tick(400);
    assert.strictEqual(worldScene.targetMapName, 'ClearingCabin');
});

runTest('T4', 'T4-04', 'Save Mid-Intro, Reload & Post-Tutorial Reload Idempotency', () => {
    requireClairiereAndCoreM4();
    const qDef = env.QuestsData.first_steps;
    global.localStorage.setItem('rpg_save_consent', 'true');
    window.gameState.startQuest('first_steps');
    window.gameState.advanceQuestStep('first_steps', getQuestStepIndex(qDef, 'collect'));
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    window.gameState.save();

    const midReload = new env.GameManager(env.GameConfig);
    assert.strictEqual(midReload.load(), true);
    assert.strictEqual(midReload.hasItem('wood', 2), true);

    midReload.tutorialState = Object.assign(midReload.tutorialState || {}, { completed: true });
    const lastIdx = qDef.steps.length - 1;
    const finalStep = qDef.steps[lastIdx];
    midReload.advanceQuestStep('first_steps', lastIdx);
    midReload.completeQuestGoal(finalStep.type, finalStep.target, 'first_steps');
    midReload.save();

    window.gameState = new env.GameManager(env.GameConfig);
    window.gameState.load();
    const { worldScene } = createClairiereHarness();
    assert.strictEqual(window.gameState.tutorialState.completed, true);
    assert.strictEqual((worldScene.tutorialTexts || []).filter(t => !t.done && t.active).length, 0);
});

runTest('T4', 'T4-05', 'Combat Tension, Bounded Leash AI, Player I-Frames & Recovery', () => {
    requireClairiereAndCoreM4();
    const { worldScene } = createClairiereHarness();
    const p = worldScene.player;
    assert.strictEqual(p.takeDamage(15, p.x - 10, p.y), true);
    assert.strictEqual(p.isInvulnerable, true);
    assert.strictEqual(window.gameState.player.hp, 85);

    // Use berry or potion to recover
    window.gameState.addItem({ id: 'potion', name: 'Potion de Soin', qty: 1 });
    assert.strictEqual(window.gameState.useItem('potion'), true);
    assert.strictEqual(window.gameState.player.hp, 100);
});

runTest('T4', 'T4-06', 'Accessibility-First (reducedMotion, no shake, announce()) & Degraded Audio Run', () => {
    requireClairiereAndCoreM4();
    const audio = loadIsolatedAudioManager(undefined);
    assert.doesNotThrow(() => audio.instance.play('harvest'));
    window.gameState.accessibility.cameraShakeEnabled = false;
    window.gameState.accessibility.reducedMotion = true;
    const { worldScene, cam } = createClairiereHarness();
    cam._shakeCalls.length = 0;
    worldScene.player.takeDamage(5, worldScene.player.x - 10, worldScene.player.y);
    assert.strictEqual(cam._shakeCalls.length, 0);

    const pickup = new env.Pickup(worldScene, worldScene.player.x, worldScene.player.y, { itemId: 'fiber', name: 'Fibre sauvage', qty: 1 });
    if (worldScene.pickupGroup) worldScene.pickupGroup.add(pickup);
    alignPlayerToEntityBounds(worldScene.player, pickup);
    worldScene.physics.step();
    assert.ok(env.announceLogs.length > 0);
});

// ============================================================================
// SUMMARY & EXIT CODE
// ============================================================================
console.log("\n================================================================================");
console.log("                  INTRO CLEARING E2E SUITE SUMMARY");
console.log("================================================================================");
console.log(`  TOTAL TESTS    : ${totalTests}`);
console.log(`  PASS           : ${passedTests}`);
console.log(`  PENDING_M1_M4  : ${pendingTests}`);
console.log(`  FAIL (ERROR)   : ${testErrorTests}`);
console.log("================================================================================");

if (totalTests !== 138) {
    console.error(`ERROR: Expected exactly 138 tests, got ${totalTests}`);
    process.exit(1);
}

if (ALLOW_PENDING) {
    if (testErrorTests > 0) {
        console.error(`\nDiagnostic mode FAILED: ${testErrorTests} TEST_ERROR(s) detected.`);
        process.exit(1);
    }
    console.log(`\nDiagnostic mode PASSED: 0 TEST_ERRORs (${passedTests} PASS, ${pendingTests} PENDING_M1_M4).`);
    process.exit(0);
} else {
    if (testErrorTests > 0 || pendingTests > 0) {
        console.error(`\nStrict mode FAILED: ${testErrorTests} error(s), ${pendingTests} pending M1-M4 requirement(s).`);
        process.exit(1);
    }
    console.log("\nStrict mode PASSED: 138 / 138 tests passing!");
    process.exit(0);
}
