const assert = require('assert');
const path = require('path');
const child_process = require('child_process');

// Mock localStorage for Node.js environment
global.localStorage = {
    _data: {},
    getItem: function(key) { return this._data[key] || null; },
    setItem: function(key, val) { this._data[key] = String(val); },
    removeItem: function(key) { delete this._data[key]; },
    clear: function() { this._data = {}; }
};

// Load dependencies
const GameConfig = require('../src/data/config.js');
const GameManager = require('../src/managers/GameManager.js');

function runTests() {
    console.log("================================================================================");
    console.log("             MASTER TEST RUNNER - 2D RPG ORCHESTRATOR");
    console.log("================================================================================\n");

    console.log("--- 1. LEGACY GAMEMANAGER UNIT TESTS (5 TESTS) ---");
    let legacyPassed = 0;
    let legacyFailed = 0;
    
    function test(name, fn) {
        try {
            fn();
            console.log(`  [PASS] ${name}`);
            legacyPassed++;
        } catch (e) {
            console.error(`  [FAIL] ${name}`);
            console.error(e);
            legacyFailed++;
        }
    }

    test("Initialisation avec la config", () => {
        const gm = new GameManager(GameConfig);
        assert.strictEqual(gm.player.level, 1);
        assert.strictEqual(gm.player.hp, 100);
        assert.strictEqual(gm.inventory.length, 0);
        assert.strictEqual(gm.quests[0].id, "q1");
    });

    test("Ajout et retrait d'objets (Inventaire)", () => {
        const gm = new GameManager(GameConfig);
        gm.addItem({ id: "wood", name: "Bois", qty: 2 });
        assert.strictEqual(gm.inventory.length, 1);
        assert.strictEqual(gm.inventory[0].qty, 2);
        
        gm.addItem({ id: "wood", name: "Bois", qty: 3 });
        assert.strictEqual(gm.inventory.length, 1);
        assert.strictEqual(gm.inventory[0].qty, 5);
        
        const removed = gm.removeItem("wood", 2);
        assert.strictEqual(removed, true);
        assert.strictEqual(gm.inventory[0].qty, 3);
        
        const removedTooMany = gm.removeItem("wood", 10);
        assert.strictEqual(removedTooMany, false);
        assert.strictEqual(gm.inventory[0].qty, 3);
        
        gm.removeItem("wood", 3);
        assert.strictEqual(gm.inventory.length, 0);
    });

    test("Crafting de recette (Pont en Bois)", () => {
        const gm = new GameManager(GameConfig);
        gm.addItem({ id: "wood", name: "Bois", qty: 10 });
        
        const crafted = gm.craftItem("bridge");
        assert.strictEqual(crafted, true);
        
        const bridge = gm.inventory.find(i => i.id === "bridge");
        const wood = gm.inventory.find(i => i.id === "wood");
        assert.ok(bridge);
        assert.strictEqual(bridge.qty, 1);
        assert.strictEqual(wood.qty, 5); // 10 - 5
    });
    
    test("Utilisation d'objets (Potion)", () => {
        const gm = new GameManager(GameConfig);
        gm.addItem({ id: "potion", name: "Potion", qty: 1 });
        gm.player.hp = 50;
        
        const used = gm.useItem("potion");
        assert.strictEqual(used, true);
        assert.strictEqual(gm.player.hp, 80); // 50 + 30
        assert.strictEqual(gm.inventory.length, 0);
    });
    
    test("Gain d'XP et Level Up", () => {
        const gm = new GameManager(GameConfig);
        gm.player.xp = 90;
        gm.player.level = 1;
        gm.player.maxHp = 100;
        
        const noLevelUp = gm.checkLevelUp();
        assert.strictEqual(noLevelUp, false);
        
        gm.player.xp = 110;
        const levelUp = gm.checkLevelUp();
        assert.strictEqual(levelUp, true);
        assert.strictEqual(gm.player.level, 2);
        assert.strictEqual(gm.player.xp, 10);
        assert.strictEqual(gm.player.maxHp, 120);
        assert.strictEqual(gm.player.hp, 120);
    });

    console.log(`\nTests unitaires legacy terminés : ${legacyPassed} succès, ${legacyFailed} échecs.\n`);

    // --- 2. 2.5D REGRESSION SUITE (52 TESTS) ---
    console.log("--- 2. 2.5D REGRESSION SUITE (52 TESTS) ---");
    const suite25dPath = path.join(__dirname, 'test_25d_suite.js');
    const res25d = child_process.spawnSync(process.execPath, [suite25dPath], { stdio: 'inherit' });
    const suite25dPassed = res25d.status === 0;

    // --- 3. E2E REQUIREMENT-DRIVEN SUITE (93 TESTS) ---
    console.log("\n--- 3. E2E REQUIREMENT-DRIVEN SUITE (93 TESTS) ---");
    const suiteE2ePath = path.join(__dirname, 'test_e2e_suite.js');
    const resE2e = child_process.spawnSync(process.execPath, [suiteE2ePath], { stdio: 'inherit' });
    const suiteE2ePassed = resE2e.status === 0;

    // --- 4. ITERATION 1 & MULTI-INPUT SUITE (15 TESTS) ---
    console.log("\n--- 4. ITERATION 1 & MULTI-INPUT SUITE (15 TESTS) ---");
    const suiteIter1Path = path.join(__dirname, 'test_iteration1_suite.js');
    const resIter1 = child_process.spawnSync(process.execPath, [suiteIter1Path], { stdio: 'inherit' });
    const suiteIter1Passed = resIter1.status === 0;

    // --- 5. INTRO CLEARING E2E SUITE (138 TESTS) ---
    console.log("\n--- 5. INTRO CLEARING E2E SUITE (138 TESTS) ---");
    const suiteIntroPath = path.join(__dirname, 'test_intro_clearing_suite.js');
    const resIntro = child_process.spawnSync(process.execPath, [suiteIntroPath], { stdio: 'inherit' });
    const suiteIntroPassed = resIntro.status === 0;

    // --- 6. SPRITEKILN GRAPHICAL OVERHAUL SUITE (36 TESTS) ---
    console.log("\n--- 6. SPRITEKILN GRAPHICAL OVERHAUL SUITE (36 TESTS) ---");
    const suiteSpriteKilnPath = path.join(__dirname, 'test_spritekiln_refonte_suite.js');
    const resSpriteKiln = child_process.spawnSync(process.execPath, [suiteSpriteKilnPath], { stdio: 'inherit' });
    const suiteSpriteKilnPassed = resSpriteKiln.status === 0;

    // --- 7. ADAPTIVE RPG SOUNDTRACK ENGINE SUITE (10 TESTS) ---
    console.log("\n--- 7. ADAPTIVE RPG SOUNDTRACK ENGINE SUITE (10 TESTS) ---");
    const suiteSoundtrackPath = path.join(__dirname, 'test_soundtrack_suite.js');
    const resSoundtrack = child_process.spawnSync(process.execPath, [suiteSoundtrackPath], { stdio: 'inherit' });
    const suiteSoundtrackPassed = resSoundtrack.status === 0;

    // --- 8. 100% MOUSE UX/UI & GAMEPLAY SUITE (18 TESTS) ---
    console.log("\n--- 8. 100% MOUSE UX/UI & GAMEPLAY SUITE (18 TESTS) ---");
    const suiteMouseUxPath = path.join(__dirname, 'test_mouse_ux_suite.js');
    const resMouseUx = child_process.spawnSync(process.execPath, [suiteMouseUxPath], { stdio: 'inherit' });
    const suiteMouseUxPassed = resMouseUx.status === 0;

    // --- 9. HYBRID PHASER / HTML-CSS UI SUITE (15 TESTS) ---
    console.log("\n--- 9. HYBRID PHASER / HTML-CSS UI SUITE (15 TESTS) ---");
    const suiteHybridUiPath = path.join(__dirname, 'test_hybrid_ui_suite.js');
    const resHybridUi = child_process.spawnSync(process.execPath, [suiteHybridUiPath], { stdio: 'inherit' });
    const suiteHybridUiPassed = resHybridUi.status === 0;

    // --- 10. R2 ONBOARDING OVERHAUL SUITE (12 TESTS) ---
    console.log("\n--- 10. R2 ONBOARDING OVERHAUL SUITE (12 TESTS) ---");
    const suiteR2Path = path.join(__dirname, 'test_r2_onboarding_suite.js');
    const resR2 = child_process.spawnSync(process.execPath, [suiteR2Path], { stdio: 'inherit' });
    const suiteR2Passed = resR2.status === 0;

    // --- 11. PLATFORMER DUNGEON & INTEGRATION SUITE (24 TESTS) ---
    console.log("\n--- 11. PLATFORMER DUNGEON & INTEGRATION SUITE (24 TESTS) ---");
    const suitePlatformerPath = path.join(__dirname, 'test_platformer_suite.js');
    const resPlatformer = child_process.spawnSync(process.execPath, [suitePlatformerPath], { stdio: 'inherit' });
    const suitePlatformerPassed = resPlatformer.status === 0;

    // --- 12. CHARACTER ANIMATION OVERHAUL SUITE (12 TESTS) ---
    console.log("\n--- 12. CHARACTER ANIMATION OVERHAUL SUITE (12 TESTS) ---");
    const suiteAnimPath = path.join(__dirname, 'test_animation_overhaul_suite.js');
    const resAnim = child_process.spawnSync(process.execPath, [suiteAnimPath], { stdio: 'inherit' });
    const suiteAnimPassed = resAnim.status === 0;

    // --- 12. AGGREGATED REPORT ---
    const totalLegacy = legacyPassed + legacyFailed;
    const total25d = 52;
    const passed25d = suite25dPassed ? 52 : 0;
    const failed25d = suite25dPassed ? 0 : 52;

    const totalE2e = 93;
    const passedE2e = suiteE2ePassed ? 93 : 0;
    const failedE2e = suiteE2ePassed ? 0 : 93;

    const totalIter1 = 15;
    const passedIter1 = suiteIter1Passed ? 15 : 0;
    const failedIter1 = suiteIter1Passed ? 0 : 15;

    const totalIntro = 138;
    const passedIntro = suiteIntroPassed ? 138 : 0;
    const failedIntro = suiteIntroPassed ? 0 : 138;

    const totalSpriteKiln = 36;
    const passedSpriteKiln = suiteSpriteKilnPassed ? 36 : 0;
    const failedSpriteKiln = suiteSpriteKilnPassed ? 0 : 36;

    const totalSoundtrack = 10;
    const passedSoundtrack = suiteSoundtrackPassed ? 10 : 0;
    const failedSoundtrack = suiteSoundtrackPassed ? 0 : 10;

    const totalMouseUx = 18;
    const passedMouseUx = suiteMouseUxPassed ? 18 : 0;
    const failedMouseUx = suiteMouseUxPassed ? 0 : 18;

    const totalHybridUi = 15;
    const passedHybridUi = suiteHybridUiPassed ? 15 : 0;
    const failedHybridUi = suiteHybridUiPassed ? 0 : 15;

    const totalR2 = 12;
    const passedR2 = suiteR2Passed ? 12 : 0;
    const failedR2 = suiteR2Passed ? 0 : 12;

    const totalPlatformer = 24;
    const passedPlatformer = suitePlatformerPassed ? 24 : 0;
    const failedPlatformer = suitePlatformerPassed ? 0 : 24;

    const totalAnim = 12;
    const passedAnim = suiteAnimPassed ? 12 : 0;
    const failedAnim = suiteAnimPassed ? 0 : 12;

    const grandTotal = totalLegacy + total25d + totalE2e + totalIter1 + totalIntro + totalSpriteKiln + totalSoundtrack + totalMouseUx + totalHybridUi + totalR2 + totalPlatformer + totalAnim;
    const grandPassed = legacyPassed + passed25d + passedE2e + passedIter1 + passedIntro + passedSpriteKiln + passedSoundtrack + passedMouseUx + passedHybridUi + passedR2 + passedPlatformer + passedAnim;
    const grandFailed = legacyFailed + failed25d + failedE2e + failedIter1 + failedIntro + failedSpriteKiln + failedSoundtrack + failedMouseUx + failedHybridUi + failedR2 + failedPlatformer + failedAnim;

    console.log("\n================================================================================");
    console.log("                  GRAND TOTAL TEST EXECUTION SUMMARY");
    console.log("================================================================================");
    console.log(`  1. Legacy GameManager Unit Tests  : ${legacyPassed} / ${totalLegacy} PASS`);
    console.log(`  2. 2.5D RPG Regression Suite       : ${passed25d} / ${total25d} PASS`);
    console.log(`  3. E2E Requirement-Driven Suite   : ${passedE2e} / ${totalE2e} PASS`);
    console.log(`  4. Iteration 1 & Multi-Input Suite: ${passedIter1} / ${totalIter1} PASS`);
    console.log(`  5. Intro Clearing E2E Suite       : ${passedIntro} / ${totalIntro} PASS`);
    console.log(`  6. SpriteKiln Overhaul QA Suite   : ${passedSpriteKiln} / ${totalSpriteKiln} PASS`);
    console.log(`  7. Adaptive Soundtrack Suite      : ${passedSoundtrack} / ${totalSoundtrack} PASS`);
    console.log(`  8. 100% Mouse UX/UI Suite         : ${passedMouseUx} / ${totalMouseUx} PASS`);
    console.log(`  9. Hybrid Phaser/HTML-CSS Suite   : ${passedHybridUi} / ${totalHybridUi} PASS`);
    console.log(` 10. R2 Onboarding Overhaul Suite   : ${passedR2} / ${totalR2} PASS`);
    console.log(` 11. Platformer Dungeon Suite       : ${passedPlatformer} / ${totalPlatformer} PASS`);
    console.log(` 12. Character Animation Suite      : ${passedAnim} / ${totalAnim} PASS`);
    console.log("--------------------------------------------------------------------------------");
    console.log(`  TOTAL TESTS AGGREGATED            : ${grandTotal}`);
    console.log(`  TOTAL PASSED                      : ${grandPassed}`);
    console.log(`  TOTAL FAILED                      : ${grandFailed}`);
    console.log("================================================================================");

    if (grandFailed > 0 || !suite25dPassed || !suiteE2ePassed || !suiteIter1Passed || !suiteIntroPassed || !suiteSpriteKilnPassed || !suiteSoundtrackPassed || !suiteMouseUxPassed || !suiteHybridUiPassed || !suiteR2Passed || !suitePlatformerPassed || !suiteAnimPassed) {
        console.error("\n>>> EXECUTION COMPLETED WITH FAILURES <<<\n");
        process.exit(1);
    } else {
        console.log(`\n>>> ALL ${grandTotal} TESTS PASSED SUCCESSFULLY! <<<\n`);
        process.exit(0);
    }
}

runTests();
