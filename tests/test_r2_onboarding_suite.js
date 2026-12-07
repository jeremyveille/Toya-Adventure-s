/**
 * tests/test_r2_onboarding_suite.js
 * Suite dédiée R2 / R3 / R4 / R5 (« Les 15 Premières Minutes ») :
 * - Parcours 6 étapes first_steps -> leave_clearing sans retour forcé + ordre libre
 * - Tolérance actions précoces (récolte, craft/équipement, éliminations sans double-comptage + garde anti-blocage)
 * - Accessibilité 100 % souris & géométrie Clairiere (respawn >= 15s, >= 5 pierres ouest, 0 rocher est > col 18,
 *   porte ClearingCabin atteignable, coffre secret (16,2) atteignable, couloir barrière (36..37,24..25) débloqué)
 * - Migration déterministe des sauvegardes legacy 8 étapes (stepIndex 0..7)
 * - Tutoriel adaptatif (tutorialState, puce [×]/Masquer, escalade 12s/25s, dialogues [Passer]/[En savoir plus])
 * - Séparation RGPD / Menu Principal, badge q1 [ ] À venir, SON:ON [N], Minimap Clairière, Village (3,13), intégrité R0
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const { setupHeadlessEnvironment } = require('./helpers/HeadlessPhaser.js');

const env = setupHeadlessEnvironment(rootDir);

let passed = 0;
let failed = 0;

function test(id, name, fn) {
    try {
        if (typeof env.unmountHybridDOM === 'function') env.unmountHybridDOM();
        global.localStorage.clear();
        window.gameState = new env.GameManager(env.GameConfig);
        window.inputManager = new env.InputManager();
        if (window.notificationManager) window.notificationManager.clear();
        if (window.contextMenuManager) window.contextMenuManager.close();
        if (window.tooltipManager) window.tooltipManager.hide();
        if (window.uiManager) {
            window.uiManager.clearRegions();
            window.uiManager._modalStack = [];
            window.uiManager._consumedUntilMs = 0;
            window.uiManager._hudScene = null;
            window.uiManager._worldScene = null;
        }
        if (env.audioManager && typeof env.audioManager.clear === 'function') env.audioManager.clear();
        if (Array.isArray(env.announceLogs)) env.announceLogs.length = 0;
        if (Array.isArray(env.audioLogs)) env.audioLogs.length = 0;

        fn();
        console.log(`  [PASS] ${id} ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${id} ${name}`);
        console.error(`         ${err && err.stack ? err.stack : err}`);
        failed++;
    } finally {
        if (typeof env.unmountHybridDOM === 'function') env.unmountHybridDOM();
    }
}

function bootMap(mapName = 'Clairiere', options = {}) {
    if (options.hybrid) {
        const dom = env.mountHybridDOM();
        const h = env.createSceneHarness();
        h.worldScene.init({ map: mapName, spawn: options.spawn });
        h.worldScene.preload();
        h.worldScene.create();
        h.hudScene.create();
        return Object.assign(h, dom);
    }
    const h = env.createSceneHarness();
    h.worldScene.init({ map: mapName, spawn: options.spawn });
    h.worldScene.preload();
    h.worldScene.create();
    h.hudScene.create();
    return h;
}

console.log('================================================================================');
console.log('       TOYA ADVENTURE\'S - R2 ONBOARDING OVERHAUL TEST SUITE (12 TESTS)');
console.log('================================================================================');

test('R2-01', '6-step first_steps flow completes from spawn to leave_clearing with 0 forced Guide returns', () => {
    const qDef = env.QuestsData.first_steps;
    assert.ok(qDef && Array.isArray(qDef.steps) && qDef.steps.length === 6, 'first_steps has 6 streamlined steps');
    assert.deepStrictEqual(
        qDef.steps.map(s => s.id),
        ['talk_guide', 'explore_clearing', 'gather_materials', 'craft_reinforced_staff', 'defeat_trail_enemies', 'inspect_clearing_stele']
    );
    assert.strictEqual(qDef.steps[3].id, 'craft_reinforced_staff', 'stepIndex === 3 preserved for HU-05A');
    assert.strictEqual(qDef.steps[3].target, 'reinforced_staff');

    const h = bootMap('Clairiere');
    const gs = window.gameState;
    const qFs = gs.quests.find(q => q.id === 'first_steps');
    const q1 = gs.quests.find(q => q.id === 'q1');
    assert.ok(qFs && qFs.status === 'active' && qFs.stepIndex === 0);
    assert.ok(q1 && q1.status === 'not_started', 'q1 stays not_started in Clairiere');

    // Step 0: Initial talk to Eldrin (only talk step)
    const guideZone = h.worldScene.interactiveZones.getChildren().find(z => z.npcData && z.npcData.id === 'npc_guide_intro');
    assert.ok(guideZone, 'Eldrin guide zone exists');
    h.worldScene.handleInteraction(h.worldScene.player.interactionHitbox, guideZone);
    if (h.hudScene.isDialogueActive) h.hudScene.endDialogue();
    assert.strictEqual(qFs.stepIndex, 1, 'Initial Eldrin briefing advances to explore_clearing');

    // Step 1: Explore peaceful clearing -> step 2
    gs.fastForwardFirstStepsFromAction('explore_peaceful');
    assert.strictEqual(qFs.stepIndex, 2, 'explore_clearing advances to gather_materials');

    // Step 2: Gather Wood x3 & Stone x2 -> auto-advances directly to craft_reinforced_staff (0 return to Eldrin)
    const xpBeforeGather = gs.player.xp;
    gs.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    assert.strictEqual(qFs.stepIndex, 3, 'Gather advances directly to craft_reinforced_staff without NPC return');
    assert.strictEqual(gs.player.xp, xpBeforeGather + 25, 'Gather intermediate reward grants +25 XP');
    assert.strictEqual(gs.getItemCount('berry'), 2, 'Gather intermediate reward grants 2 berries');

    // Step 3: Craft reinforced_staff -> opens gate automatically & advances to defeat_trail_enemies
    const crafted = h.hudScene.openWorkbench ? (h.hudScene.openWorkbench(h.worldScene), h.hudScene.craftSelectedRecipe('reinforced_staff')) : gs.craftItem('reinforced_staff');
    assert.strictEqual(crafted, true);
    assert.strictEqual(qFs.stepIndex, 4, 'Craft advances directly to defeat_trail_enemies');
    assert.strictEqual(gs.worldFlags.clearing_gate_open, true, 'clearing_gate_open flag set on craft');
    assert.strictEqual(h.worldScene.gate.isOpen, true, 'Physical gate opened automatically');

    // Step 4: Defeat 2 trail enemies -> intermediate reward + advances to inspect_clearing_stele
    const enemies = h.worldScene.enemies.getChildren();
    assert.strictEqual(enemies.length, 2);
    enemies.forEach(e => {
        h.worldScene.events.emit('EnemyDefeated', e, { questTarget: e.questTarget || 'clearing_enemy' });
    });
    assert.strictEqual(qFs.stepIndex, 5, 'Defeating 2 trail enemies advances to inspect_clearing_stele');
    assert.strictEqual(gs.player.gold, 15, 'Combat intermediate reward grants +15 Gold');

    // Step 5: Inspect clearing_stele -> completes first_steps on the trail & unlocks leave_clearing
    const steleZone = h.worldScene.interactiveZones.getChildren().find(z => z.steleData && z.steleData.id === 'clearing_stele');
    assert.ok(steleZone, 'clearing_stele zone exists');
    h.worldScene.handleInteraction(h.worldScene.player.interactionHitbox, steleZone);
    if (h.hudScene.isDialogueActive) h.hudScene.endDialogue();

    assert.strictEqual(qFs.status, 'completed', 'first_steps completed on the trail without trekking back West');
    assert.strictEqual(gs.tutorialState.completed, true);
    assert.ok(gs.hasItem('potion', 1), 'Completion grants Potion x1');
    const leaveQ = gs.quests.find(q => q.id === 'leave_clearing');
    assert.ok(leaveQ && leaveQ.status === 'active', 'leave_clearing unlocked and active');
    assert.strictEqual(q1.status, 'not_started', 'q1 still deferred until Village entry');
});

test('R2-02', 'Free-order fast-forward if talk_guide skipped, Eldrin never regresses, and Village entry activates q1', () => {
    const h = bootMap('Clairiere');
    const gs = window.gameState;
    const qFs = gs.quests.find(q => q.id === 'first_steps');
    assert.strictEqual(qFs.stepIndex, 0);

    // Skip talking to Eldrin completely: gather & craft reinforced_staff directly
    gs.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    assert.strictEqual(gs.craftItem('reinforced_staff'), true);
    assert.strictEqual(qFs.stepIndex, 4, 'Skipping talk_guide fast-forwards monotonically to step 4 on craft');
    assert.strictEqual(gs.worldFlags.clearing_gate_open, true);

    // Now talk to Eldrin: must never regress stepIndex and opens gate if needed
    const guideZone = h.worldScene.interactiveZones.getChildren().find(z => z.npcData && z.npcData.id === 'npc_guide_intro');
    h.worldScene.handleInteraction(h.worldScene.player.interactionHitbox, guideZone);
    if (h.hudScene.isDialogueActive) h.hudScene.endDialogue();
    assert.strictEqual(qFs.stepIndex, 4, 'Talking to Eldrin after fast-forward never regresses stepIndex');
    assert.strictEqual(h.worldScene.gate.isOpen, true);

    // Defeat 2 enemies & inspect stele -> complete first_steps
    h.worldScene.enemies.getChildren().forEach(e => {
        h.worldScene.events.emit('EnemyDefeated', e, { questTarget: 'clearing_enemy' });
    });
    gs.fastForwardFirstStepsFromAction('stele');
    assert.strictEqual(qFs.status, 'completed');

    // Optional farewell gift from Eldrin granted exactly once
    const berriesBefore = gs.getItemCount('berry');
    h.worldScene.handleInteraction(h.worldScene.player.interactionHitbox, guideZone);
    if (h.hudScene.isDialogueActive) h.hudScene.endDialogue();
    assert.strictEqual(gs.getItemCount('berry'), berriesBefore + 1, 'Optional Eldrin farewell gifts 1 berry');
    h.worldScene.handleInteraction(h.worldScene.player.interactionHitbox, guideZone);
    if (h.hudScene.isDialogueActive) h.hudScene.endDialogue();
    assert.strictEqual(gs.getItemCount('berry'), berriesBefore + 1, 'Farewell berry is one-time only');

    // Enter Village via exit door -> leave_clearing completes & q1 activates
    gs.completeQuestGoal('explore', 'clearing_exit');
    assert.strictEqual(gs.quests.find(q => q.id === 'leave_clearing').status, 'completed');
    const hVillage = bootMap('Village', { spawn: { x: 3, y: 13 } });
    assert.strictEqual(window.gameState.quests.find(q => q.id === 'q1').status, 'active', 'q1 activates on Village entry');
    assert.ok(hVillage.worldScene.player.x > 0);
});

test('R2-03', 'Early-gather & early-craft (before step 3) resolve retroactively without soft-lock', () => {
    const h = bootMap('Clairiere');
    const gs = window.gameState;
    const qFs = gs.quests.find(q => q.id === 'first_steps');

    // Early gather before talk_guide
    gs.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 2 });
    // Early craft with autoEquip:false, then equip manually (testing both craft & equip paths)
    assert.strictEqual(gs.craftItem('reinforced_staff', { autoEquip: false }), true);
    assert.strictEqual(qFs.stepIndex, 4, 'Early craft advances past step 3');
    assert.strictEqual(gs.worldFlags.clearing_gate_open, true);

    // Also test retroactive syncQuestProgress when reinforced_staff is already equipped at step 1..3
    const gs2 = new env.GameManager(env.GameConfig);
    gs2.startQuest('first_steps');
    gs2.addItem({ id: 'reinforced_staff', name: 'Bâton renforcé', qty: 1, slot: 'weapon', damageBonus: 10 });
    gs2.equipItem('reinforced_staff', 'weapon');
    gs2.advanceQuestStep('first_steps', 1);
    gs2.syncQuestProgress();
    const q2 = gs2.quests.find(q => q.id === 'first_steps');
    assert.strictEqual(q2.stepIndex, 4, 'Owning/equipping reinforced_staff auto-resolves explore, gather & craft steps');
    assert.strictEqual(gs2.worldFlags.clearing_gate_open, true);
    assert.strictEqual(h.worldScene.targetMapName, 'Clairiere');
});

test('R2-04', 'Early-kill (before step 4) gives retroactive credit with 0 double-counting & anti-soft-lock respawn', () => {
    const h = bootMap('Clairiere');
    const gs = window.gameState;
    const qFs = gs.quests.find(q => q.id === 'first_steps');
    assert.strictEqual(qFs.stepIndex, 0);

    // Kill 1 slime BEFORE step 4 is active
    const enemies = h.worldScene.enemies.getChildren();
    assert.strictEqual(enemies.length, 2);
    const e0 = enemies[0];
    e0.hp = 0;
    e0.isDead = true;
    e0.active = false;
    h.worldScene.events.emit('EnemyDefeated', e0, { questTarget: 'clearing_enemy' });
    assert.strictEqual(gs.worldFlags.clairiere_slimes_defeated, 1);

    // Advance to step 4 (defeat_trail_enemies): retroactive credit must be exactly 1 (never 2!)
    gs.advanceQuestStep('first_steps', 4);
    gs.syncQuestProgress();
    assert.strictEqual(qFs.stepIndex, 4, 'Must stay on step 4 with 1/2 kills');
    assert.strictEqual(qFs.stepProgress, 1, 'Retroactive kill credit is exactly 1 (zero double-counting)');

    // Kill 2nd slime while on step 4: must advance cleanly by +1 to 2/2 -> step 5 (not double-counted)
    const e1 = enemies[1];
    e1.hp = 0;
    e1.isDead = true;
    e1.active = false;
    h.worldScene.events.emit('EnemyDefeated', e1, { questTarget: 'clearing_enemy' });
    assert.strictEqual(gs.worldFlags.clairiere_slimes_defeated, 2);
    assert.strictEqual(qFs.stepIndex, 5, 'Defeating 2nd slime completes step 4 -> step 5');

    // Anti-soft-lock replacement spawn if aliveEnemies === 0 && defeats < 2 && defeatStepActive
    const h2 = bootMap('Clairiere');
    const gs2 = window.gameState;
    gs2.advanceQuestStep('first_steps', 4);
    gs2.worldFlags.clairiere_slimes_defeated = 0;
    const list2 = h2.worldScene.enemies.getChildren();
    list2.forEach(en => {
        en.hp = 0;
        en.isDead = true;
        en.active = false;
    });
    // Trigger EnemyDefeated when 0 enemies remain and defeats < 2 (e.g. despawned/1 kill scenario)
    h2.worldScene.events.emit('EnemyDefeated', list2[0], { questTarget: 'clearing_enemy' });
    h2.worldScene.time.tick(1000);
    const aliveAfter = h2.worldScene.enemies.getChildren().filter(en => en && en.active && !en.isDead && en.hp > 0);
    assert.ok(aliveAfter.length >= 1, 'Anti-soft-lock spawns replacement clearing_enemy if 0 alive while defeats < 2');
});

test('R2-05', 'Clairiere geometry & PathfindingManager: respawnMs >= 15000, >= 5 west stones, 0 east rocks, cabin/chest/gate reachable', () => {
    const h = bootMap('Clairiere');
    const ws = h.worldScene;
    const pf = ws.pathfinding;
    assert.ok(pf, 'PathfindingManager initialized');

    // 1. All Clairiere ResourceNodes have respawnMs >= 15000
    assert.ok(Array.isArray(ws.resourceNodes) && ws.resourceNodes.length > 0);
    ws.resourceNodes.forEach((node) => {
        assert.ok(node.respawnMs >= 15000, `ResourceNode ${node.type} (${node.x},${node.y}) must have respawnMs >= 15000`);
    });

    // 2. Stone surplus >= 5 in peaceful west half (x <= 16) and ZERO east rocks beyond column 18
    const layout = env.MapsData.Clairiere.layoutText;
    const stones = [];
    for (let y = 0; y < layout.length; y++) {
        for (let x = 0; x < layout[y].length; x++) {
            if (layout[y][x] === 'r') stones.push({ x, y });
        }
    }
    assert.ok(stones.length >= 5, `Clairiere must have >= 5 stones (found ${stones.length})`);
    assert.strictEqual(stones.filter(s => s.x > 18).length, 0, 'Zero east rocks beyond column 18');
    assert.ok(stones.every(s => s.x <= 16), 'All starter stones in reachable west/central glade (x <= 16)');

    // 3. ClearingCabin door (352, 361.6) reachable from spawn
    const spawnX = ws.player.x;
    const spawnY = ws.player.y;
    const cabinPath = pf.findPath(spawnX, spawnY, 352, 361.6, { allowAdjacentGoal: true, adjacentRadius: 4 });
    assert.strictEqual(cabinPath.found, true, 'ClearingCabin door (352, 361.6) must be reachable from spawn');

    // 4. Secret chest_clairiere_secret (16, 2) reachable from spawn without harvesting berries first
    const chestWorldX = 16 * 64 + 32;
    const chestWorldY = 2 * 64 + 32;
    const chestPath = pf.findPath(spawnX, spawnY, chestWorldX, chestWorldY, { allowAdjacentGoal: true, adjacentRadius: 4 });
    assert.strictEqual(chestPath.found, true, 'chest_clairiere_secret (16, 2) must be reachable from spawn');

    // 5. Gate corridor (36..37, 24..25) blocked before openClearingGate(), walkable after
    const trailGoalX = 21 * 64 + 32;
    const trailGoalY = 12 * 64 + 32;
    assert.strictEqual(pf.findPath(spawnX, spawnY, trailGoalX, trailGoalY).found, false, 'Old Trail unreachable while gate closed');

    assert.strictEqual(ws.openClearingGate(), true);
    assert.strictEqual(pf.isCellWalkable(36, 24), true, 'Gate cell (36,24) walkable');
    assert.strictEqual(pf.isCellWalkable(36, 25), true, 'Gate cell (36,25) walkable');
    assert.strictEqual(pf.isCellWalkable(37, 24), true, 'Gate cell (37,24) walkable');
    assert.strictEqual(pf.isCellWalkable(37, 25), true, 'Gate cell (37,25) walkable');
    assert.strictEqual(pf.findPath(spawnX, spawnY, trailGoalX, trailGoalY).found, true, 'Old Trail reachable from spawn after openClearingGate()');
});

test('R2-06', 'Deterministic legacy 8-step rpg_save_v1 migration for every stepIndex 0..7 without soft-lock', () => {
    const legacyStepsTemplate = Array.from({ length: 8 }, (_, idx) => ({
        id: `legacy_${idx}`,
        title: `Legacy ${idx}`,
        objectiveText: `Legacy step ${idx}`,
        type: 'talk',
        target: 'npc_guide_intro'
    }));
    const expectedMap = [0, 0, 2, 3, 3, 4, 4, 5];

    for (let oldIdx = 0; oldIdx <= 7; oldIdx++) {
        global.localStorage.clear();
        const inv = [];
        if (oldIdx === 3 || oldIdx >= 5) {
            inv.push({ id: 'reinforced_staff', name: 'Bâton renforcé', qty: 1, slot: 'weapon', damageBonus: 10 });
        }
        const savePayload = {
            player: { level: 1, xp: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50, gold: 0, damage: 20 },
            inventory: inv,
            quests: [{
                id: 'first_steps',
                horizon: 'short',
                title: 'Premiers Pas',
                desc: `Legacy ${oldIdx}`,
                status: 'active',
                stepIndex: oldIdx,
                stepProgress: oldIdx === 6 ? 1 : 0,
                steps: legacyStepsTemplate
            }],
            equipment: { weapon: null, armor: null, tool: null, accessory: null },
            worldFlags: {},
            currentMap: 'Clairiere'
        };
        global.localStorage.setItem('rpg_save_v1', JSON.stringify(savePayload));

        const gm = new env.GameManager(env.GameConfig);
        assert.strictEqual(gm.load(), true, `Legacy save oldIdx=${oldIdx} loads`);
        const q = gm.quests.find(x => x.id === 'first_steps');
        assert.strictEqual(q._r2Migrated, true, `oldIdx=${oldIdx} marked _r2Migrated`);
        assert.strictEqual(q.steps.length, 6, `oldIdx=${oldIdx} migrated to 6 steps`);

        if (oldIdx === 3) {
            // With reinforced_staff in inventory, step 3 advances straight to 4 and opens gate
            assert.strictEqual(q.stepIndex, 4, 'Legacy step 3 with staff advances to step 4');
            assert.strictEqual(gm.worldFlags.clearing_gate_open, true);
        } else {
            assert.strictEqual(q.stepIndex, expectedMap[oldIdx], `Legacy step ${oldIdx} maps deterministically`);
        }
        if (oldIdx >= 5) {
            assert.strictEqual(gm.worldFlags.clearing_gate_open, true, `Legacy step ${oldIdx} unlocks gate`);
        }
        if (oldIdx === 6) {
            assert.strictEqual(q.stepProgress, 1, 'Legacy step 6 preserves stepProgress');
        }
    }

    // Legacy step 7 with clearing_exit_discovered completes first_steps cleanly
    global.localStorage.setItem('rpg_save_v1', JSON.stringify({
        player: { level: 1, xp: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50, gold: 0, damage: 20 },
        inventory: [],
        quests: [{ id: 'first_steps', status: 'active', stepIndex: 7, stepProgress: 0, steps: legacyStepsTemplate }],
        worldFlags: { clearing_exit_discovered: true },
        currentMap: 'Clairiere'
    }));
    const gmEnd = new env.GameManager(env.GameConfig);
    assert.strictEqual(gmEnd.load(), true);
    assert.strictEqual(gmEnd.quests.find(x => x.id === 'first_steps').status, 'completed');
    assert.strictEqual(gmEnd.quests.find(x => x.id === 'leave_clearing').status, 'active');

    // Already completed first_steps + active leave_clearing remains untouched
    global.localStorage.setItem('rpg_save_v1', JSON.stringify({
        player: { level: 1, xp: 60, hp: 100, maxHp: 100, mp: 50, maxMp: 50, gold: 25, damage: 20 },
        inventory: [],
        quests: [
            { id: 'first_steps', status: 'completed', stepIndex: 8, steps: legacyStepsTemplate },
            { id: 'leave_clearing', status: 'active', stepIndex: 0 }
        ],
        worldFlags: { clearing_gate_open: true },
        currentMap: 'Clairiere'
    }));
    const gmDone = new env.GameManager(env.GameConfig);
    assert.strictEqual(gmDone.load(), true);
    assert.strictEqual(gmDone.quests.find(x => x.id === 'first_steps').status, 'completed');
    assert.strictEqual(gmDone.quests.find(x => x.id === 'leave_clearing').status, 'active');

    // 1. 6-step _r2Migrated: true save with out-of-bounds / non-integer stepIndex
    const r2Steps = JSON.parse(JSON.stringify(env.QuestsData.first_steps.steps));
    const edgeCases = [
        { rawStep: -1, expected: 0 },
        { rawStep: 99, expected: 5 },
        { rawStep: '3', expected: 3 },
        { rawStep: null, expected: 0 },
        { rawStep: true, expected: 0 }
    ];
    edgeCases.forEach(({ rawStep, expected }) => {
        global.localStorage.clear();
        global.localStorage.setItem('rpg_save_v1', JSON.stringify({
            player: { level: 1, xp: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50, gold: 0, damage: 20 },
            inventory: rawStep === '3'
                ? [{ id: 'wood', name: 'Bois', qty: 2 }, { id: 'stone', name: 'Pierre', qty: 1 }]
                : [],
            quests: [{
                id: 'first_steps',
                status: 'active',
                _r2Migrated: true,
                stepIndex: rawStep,
                stepProgress: 0,
                steps: r2Steps
            }],
            worldFlags: {},
            currentMap: 'Clairiere'
        }));
        const gmEdge = new env.GameManager(env.GameConfig);
        assert.strictEqual(gmEdge.load(), true, `6-step save with stepIndex=${JSON.stringify(rawStep)} loads`);
        const qEdge = gmEdge.quests.find(x => x.id === 'first_steps');
        assert.strictEqual(qEdge.stepIndex, expected, `stepIndex=${JSON.stringify(rawStep)} normalizes to ${expected}`);
        if (rawStep === '3') {
            assert.strictEqual(gmEdge.craftItem('reinforced_staff'), true);
            assert.strictEqual(qEdge.stepIndex, 4, 'Coerced stepIndex "3" advances cleanly to 4 on craftItem("reinforced_staff")');
        }
    });

    // 2. Partial first_steps save missing steps array hydrates 6 steps & completes step 3 cleanly
    global.localStorage.clear();
    global.localStorage.setItem('rpg_save_v1', JSON.stringify({
        player: { level: 1, xp: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50, gold: 0, damage: 20 },
        inventory: [{ id: 'wood', name: 'Bois', qty: 2 }, { id: 'stone', name: 'Pierre', qty: 1 }],
        quests: [{ id: 'first_steps', status: 'active', stepIndex: 3 }],
        worldFlags: {},
        currentMap: 'Clairiere'
    }));
    const gmPartial = new env.GameManager(env.GameConfig);
    assert.strictEqual(gmPartial.load(), true, 'Partial first_steps save without steps array loads');
    const qPartial = gmPartial.quests.find(x => x.id === 'first_steps');
    assert.ok(Array.isArray(qPartial.steps) && qPartial.steps.length === 6, 'Hydrates missing 6-step array');
    assert.strictEqual(qPartial.stepIndex, 3, 'Preserves stepIndex 3 on partial save');
    assert.strictEqual(gmPartial.craftItem('reinforced_staff'), true);
    assert.strictEqual(qPartial.stepIndex, 4, 'Completes craft_reinforced_staff cleanly without soft-lock');
});

test('R2-07', 'tutorialState cues, adaptive mouseTutorialPill [x]/Masquer, and dialogue+600ms/modal suppression', () => {
    global.localStorage.setItem('rpg_save_consent', 'true');
    const h = bootMap('Clairiere');
    const gs = window.gameState;

    assert.strictEqual(gs.isTutorialCueVisible('move'), true);
    h.hudScene.update(100, 16);
    assert.strictEqual(h.hudScene.mouseTutorialPill.visible, true);
    assert.strictEqual(h.hudScene._activeTutorialCueId, 'move');

    // Click [x] dismiss button -> dismisses current cue ('move') & shows next applicable cue ('talk_guide')
    assert.ok(h.hudScene.mouseTutorialDismissBtn, 'Dismiss [x] button exists');
    h.hudScene.mouseTutorialDismissBtn.trigger();
    assert.strictEqual(gs.isTutorialCueVisible('move'), false);
    assert.ok(gs.tutorialState.dismissedSteps.includes('move'));
    assert.strictEqual(h.hudScene._activeTutorialCueId, 'talk_guide');

    // Dialogue active + 600ms post-endDialogue suppression
    h.hudScene.showDialogue('Eldrin', 'Bonjour !', () => {
        gs.fastForwardFirstStepsFromAction('talk');
    });
    h.hudScene.update(200, 16);
    assert.strictEqual(h.hudScene.mouseTutorialPill.visible, false, 'Pill hidden during dialogue');

    h.hudScene.endDialogue();
    h.hudScene._dialogueEndedAtMs = Date.now();
    h.hudScene.update(220, 16);
    assert.strictEqual(h.hudScene.mouseTutorialPill.visible, false, 'Pill suppressed during 600ms post-dialogue');

    // Simulate > 600ms after dialogue ended -> next cue ('gather') appears cleanly
    h.hudScene._dialogueEndedAtMs = Date.now() - 800;
    h.hudScene.update(1000, 16);
    assert.strictEqual(h.hudScene.mouseTutorialPill.visible, true, 'Pill reappears after 600ms post-dialogue');
    assert.strictEqual(h.hudScene._activeTutorialCueId, 'gather');

    // Click [Masquer] -> disables all tutorial hints and persists under RGPD
    env.announceLogs.length = 0;
    assert.ok(h.hudScene.mouseTutorialHideAllBtn, 'Hide all [Masquer] button exists');
    h.hudScene.mouseTutorialHideAllBtn.trigger();
    assert.strictEqual(gs.tutorialState.hintsDisabled, true);
    assert.strictEqual(gs.isTutorialCueVisible('gather'), false);
    assert.strictEqual(h.hudScene.mouseTutorialPill.visible, false);
    assert.ok(env.announceLogs.some(m => /masquée/i.test(m)), 'window.announce notified on hintsDisabled');

    const gsReload = new env.GameManager(env.GameConfig);
    assert.strictEqual(gsReload.load(), true);
    assert.strictEqual(gsReload.tutorialState.hintsDisabled, true);
    assert.ok(gsReload.tutorialState.dismissedSteps.includes('move'));
});

test('R2-08', 'Adaptive 12s/25s stuck-player escalation pauses in modals and resets on progress', () => {
    const h = bootMap('Clairiere');
    const ws = h.worldScene;

    assert.strictEqual(ws._tutorialCueLevel, 0);

    // Pausing when dialogue/menu is active must not increment stuck timer
    h.hudScene.isDialogueActive = true;
    for (let i = 0; i < 80; i++) ws._updateAdaptiveClearingTutorial(200);
    assert.strictEqual(ws._tutorialCueLevel, 0, 'Stuck timer paused during dialogue/modal');
    h.hudScene.isDialogueActive = false;

    // 12s idle -> level 1
    for (let i = 0; i < 65; i++) ws._updateAdaptiveClearingTutorial(200);
    assert.strictEqual(ws._tutorialCueLevel, 1, '12s idle escalates cue level to 1');

    // 25s idle -> level 2 directional ping
    for (let i = 0; i < 70; i++) ws._updateAdaptiveClearingTutorial(200);
    assert.strictEqual(ws._tutorialCueLevel, 2, '25s idle escalates cue level to 2');

    // Progress resets stuck timer cleanly
    ws._resetTutorialStuckTimer();
    assert.strictEqual(ws._tutorialCueLevel, 0);
    assert.strictEqual(ws._tutorialStuckTimerMs, 0);
});

test('R2-09', 'q1 [ ] À venir badge in HybridUIManager & HUDScene, SON:ON [N], and Minimap Clairière header', () => {
    const h = bootMap('Clairiere', { hybrid: true });

    // 1. SON:ON [N] & SON:OFF [N]
    assert.strictEqual(h.hudScene.hudAudioText.text, 'SON:ON [N]');
    h.hudScene.toggleAudioMute();
    assert.strictEqual(h.hudScene.hudAudioText.text, 'SON:OFF [N]');

    // 2. Minimap header reads 'Clairière' without truncation
    h.hudScene.minimap.update(500);
    assert.strictEqual(h.hudScene.minimap._titleText.text, 'Clairière');

    // 3. HybridUIManager QUETES renders q1 with '[ ] À venir' (not '[ ] Active')
    h.hudScene.toggleMenu('QUETES');
    const badgeTexts = Array.from(document.querySelectorAll('.hybrid-badge')).map(b => b.textContent);
    assert.ok(badgeTexts.includes('[ ] À venir'), 'HybridUIManager renders [ ] À venir for not_started q1');

    // 4. HUDScene._renderQuestsMenu also renders '[À venir]' for not_started q1
    const gs = window.gameState;
    const canvasText = h.hudScene._renderQuestsMenu(gs, window.themeManager);
    assert.ok(canvasText.includes('[À venir]'), 'HUDScene._renderQuestsMenu renders [À venir] for not_started q1');
});

test('R2-10', 'showDialogue [Passer]/[En savoir plus] options & RGPD/MainMenu boot separation', () => {
    const h = bootMap('Clairiere');

    // 1. Backward-compatible 3-arg showDialogue still works
    let cb1 = false;
    h.hudScene.showDialogue('Eldrin', 'Message simple.', () => { cb1 = true; });
    assert.strictEqual(h.hudScene.isDialogueActive, true);
    h.hudScene.endDialogue();
    assert.strictEqual(cb1, true);

    // 2. 4-arg showDialogue with optionalTopic & skippable
    let cb2 = false;
    h.hudScene.showDialogue('Eldrin', ['Page 1', 'Page 2'], () => { cb2 = true; }, {
        skippable: true,
        optionalTopic: { label: 'En savoir plus', text: 'Lore secret du Sanctuaire.' }
    });
    assert.strictEqual(h.hudScene.dialogueSkipBtn.text.visible, true);
    assert.strictEqual(h.hudScene.dialogueLoreBtn.text.visible, true);

    h.hudScene.dialogueLoreBtn.trigger();
    assert.strictEqual(h.hudScene._dialogueFullText, 'Lore secret du Sanctuaire.');
    assert.strictEqual(h.hudScene.dialogueLoreBtn.text.visible, false);

    h.hudScene.dialogueSkipBtn.trigger();
    assert.strictEqual(h.hudScene.isDialogueActive, false);
    assert.strictEqual(cb2, true);

    // 3. RGPD / MainMenu separation on clean browser boot
    const hBoot = env.createSceneHarness();
    hBoot.worldScene.init({ map: 'Clairiere' });
    hBoot.worldScene.preload();
    hBoot.worldScene.create();

    const prevBootMap = window.__BROWSER_BOOT_MAP__;
    const prevDismissed = window.__MAIN_MENU_DISMISSED__;
    const prevRgpd = window.__RGPD_DIALOG_OPEN__;
    const prevOnResolved = window.__onRgpdResolved;
    try {
        window.__BROWSER_BOOT_MAP__ = 'Clairiere';
        window.__MAIN_MENU_DISMISSED__ = false;
        window.__RGPD_DIALOG_OPEN__ = true;

        hBoot.hudScene.create();
        assert.ok(hBoot.hudScene._rgpdWaitingBackdrop, 'RGPD waiting backdrop displayed while RGPD modal open');
        assert.strictEqual(hBoot.hudScene._mainMenuObjects.length, 0, 'Main menu buttons deferred until RGPD resolved');
        assert.strictEqual(typeof window.__onRgpdResolved, 'function', 'RGPD resolution hook registered');

        window.__RGPD_DIALOG_OPEN__ = false;
        window.__onRgpdResolved();
        assert.strictEqual(hBoot.hudScene._rgpdWaitingBackdrop, null, 'Backdrop cleared after RGPD resolved');
        assert.ok(hBoot.hudScene._mainMenuObjects.length > 0, 'Main menu buttons revealed cleanly after RGPD');
    } finally {
        window.__BROWSER_BOOT_MAP__ = prevBootMap;
        window.__MAIN_MENU_DISMISSED__ = prevDismissed;
        window.__RGPD_DIALOG_OPEN__ = prevRgpd;
        window.__onRgpdResolved = prevOnResolved;
    }
});

test('R2-11', 'Cabin journal lore, clearing_stele, Village (3,13) arrival alignment & village_welcome_sign', () => {
    // 1. ClearingCabin cabin_journal + chest_clearing_cabin + f_door (288, 416) reachability
    const hCabin = bootMap('ClearingCabin');
    assert.ok(hCabin.worldScene.pathfinding && hCabin.worldScene.pathfinding.rebuildFromScene(hCabin.worldScene), 'ClearingCabin PathfindingManager rebuilds cleanly');
    assert.strictEqual(hCabin.worldScene.pathfinding.findPath(288, 352, 288, 416).found, true, 'ClearingCabin exit door f_door (288, 416) reachable from (288, 352)');
    assert.strictEqual(hCabin.worldScene.pathfinding.findPath(160, 200, 288, 416).found, true, 'ClearingCabin exit door f_door (288, 416) reachable from (160, 200)');
    const cabinZones = hCabin.worldScene.interactiveZones.getChildren();
    const journalZone = cabinZones.find(z => z.examineData && z.examineData.id === 'cabin_journal');
    assert.ok(journalZone && /Sanctuaire Ancien/i.test(journalZone.examineData.text), 'ClearingCabin exposes cabin_journal lore');
    const cabinChest = cabinZones.find(z => z.chestData && z.chestData.id === 'chest_clearing_cabin');
    assert.ok(cabinChest && cabinChest.chestData.item.id === 'potion', 'ClearingCabin preserves potion chest');

    // 2. Clairiere clearing_stele + clairiere_to_village_door -> Village (3, 13)
    const clearingDoors = env.MapsData.Clairiere.extraDoors || [];
    const exitDoor = clearingDoors.find(d => d.id === 'clairiere_to_village_door');
    assert.ok(exitDoor && exitDoor.targetMap === 'Village');
    assert.deepStrictEqual(exitDoor.targetSpawn, { x: 3, y: 13 }, 'clairiere_to_village_door targets Village (3, 13)');

    // 3. Village village_welcome_sign & Village test_25d locks preserved
    const hVillage = bootMap('Village', { spawn: { x: 3, y: 13 } });
    const signZone = hVillage.worldScene.interactiveZones.getChildren().find(z => z.examineData && z.examineData.id === 'village_welcome_sign');
    assert.ok(signZone && /Borin|Lyra/i.test(signZone.examineData.text), 'Village exposes village_welcome_sign');
    assert.strictEqual(env.MapsData.Village.npcsData.N.name, 'Guide');
});

test('R2-12', 'R0 naming integrity: zero "toya" leaks in new landmarks, stele, journal, quests, or storage keys', () => {
    const scanText = (label, value) => {
        if (typeof value === 'string') {
            assert.strictEqual(/toya/i.test(value), false, `R0 violation: "toya" found in ${label}: "${value}"`);
        }
    };

    const clairiere = env.MapsData.Clairiere;
    scanText('Clairiere.displayName', clairiere.displayName);
    (clairiere.zones || []).forEach((z, i) => { scanText(`Clairiere.zones[${i}].id`, z.id); scanText(`Clairiere.zones[${i}].name`, z.name); });
    (clairiere.landmarks || []).forEach((l, i) => { scanText(`Clairiere.landmarks[${i}].id`, l.id); scanText(`Clairiere.landmarks[${i}].name`, l.name); });
    if (clairiere.stele) {
        scanText('Clairiere.stele.id', clairiere.stele.id);
        scanText('Clairiere.stele.name', clairiere.stele.name);
        scanText('Clairiere.stele.loreText', clairiere.stele.loreText);
    }
    if (clairiere.npcsData && clairiere.npcsData.N) {
        scanText('Clairiere.npcsData.N.id', clairiere.npcsData.N.id);
        scanText('Clairiere.npcsData.N.name', clairiere.npcsData.N.name);
    }

    const cabin = env.MapsData.ClearingCabin;
    scanText('ClearingCabin.displayName', cabin.displayName);
    if (cabin.journal) {
        scanText('ClearingCabin.journal.id', cabin.journal.id);
        scanText('ClearingCabin.journal.title', cabin.journal.title);
        scanText('ClearingCabin.journal.text', cabin.journal.text);
    }

    const welcomeSign = (env.MapsData.Village.extraProps || []).find(p => p.id === 'village_welcome_sign');
    assert.ok(welcomeSign);
    scanText('village_welcome_sign.id', welcomeSign.id);
    scanText('village_welcome_sign.signTitle', welcomeSign.signTitle);
    scanText('village_welcome_sign.signText', welcomeSign.signText);

    ['first_steps', 'leave_clearing'].forEach((qid) => {
        const q = env.QuestsData[qid];
        scanText(`QuestsData.${qid}.id`, q.id);
        scanText(`QuestsData.${qid}.title`, q.title);
        scanText(`QuestsData.${qid}.desc`, q.desc);
        (q.steps || []).forEach((st, idx) => {
            scanText(`QuestsData.${qid}.steps[${idx}].id`, st.id);
            scanText(`QuestsData.${qid}.steps[${idx}].target`, Array.isArray(st.target) ? st.target.join(',') : st.target);
        });
    });

    global.localStorage.setItem('rpg_save_consent', 'true');
    window.gameState.save();
    Object.keys(global.localStorage._data || {}).forEach((k) => {
        scanText('localStorage key', k);
    });
});

console.log('================================================================================');
console.log(`  R2 ONBOARDING OVERHAUL SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
console.log('================================================================================');
process.exit(failed > 0 ? 1 : 0);
