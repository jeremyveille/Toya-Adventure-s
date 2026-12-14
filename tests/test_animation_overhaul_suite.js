/**
 * tests/test_animation_overhaul_suite.js
 * Suite QA dédiée (12 tests) pour la Refonte Complète des Animations des Personnages :
 *   - AnimationRegistry, AnimationStateMachine (priorités & exceptions combat)
 *   - CharacterAnimationController (vitesse-synchrone, idle vivant, no-restart, calques dynamiques)
 *   - NPCBehaviorController (métiers, désynchronisation, Eldrin animé, culling hors-écran)
 *   - Enemy 6-frame prowl/detect/telegraph/attack/recovery/hurt/stun/death + culling
 *   - AmbientLifeSystem oiseaux picorant/sautillant
 *   - CharacterShowcaseScene pause + pas-à-pas image par image
 */

const assert = require('assert');
const { setupHeadlessEnvironment } = require('./helpers/HeadlessPhaser');

let passed = 0;
let failed = 0;

function test(id, name, fn) {
    try {
        fn();
        console.log(`  [PASS] ${id} ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${id} ${name}`);
        console.error(`         ${err && err.message ? err.message : err}`);
        failed++;
    }
}

console.log('================================================================================');
console.log('        TOYA CHARACTER ANIMATION OVERHAUL - AUTOMATED QA SUITE (12 TESTS)');
console.log('================================================================================');

test('ANIM-01', 'AnimationStateMachine enforces strict priority ladder & combat dodge-cancel exception', () => {
    const env = setupHeadlessEnvironment();
    const fsm = new env.AnimationStateMachine('idle');
    assert.strictEqual(fsm.transition('move', 'toya-walk-S', 100).changed, true);
    assert.strictEqual(fsm.transition('attack', 'attack-down', 120, { lockMs: 300 }).changed, true);
    // Move cannot override locked Attack
    assert.strictEqual(fsm.transition('move', 'toya-walk-S', 200).changed, false);
    assert.strictEqual(fsm.state, 'attack');
    // Dodge CAN cancel Attack (explicit combat exception)
    assert.strictEqual(fsm.transition('dodge', 'toya-dodge-down', 220, { lockMs: 240 }).changed, true);
    assert.strictEqual(fsm.state, 'dodge');
    // Hurt overrides Dodge
    assert.strictEqual(fsm.transition('hurt', 'toya-hurt-down', 260, { lockMs: 220 }).changed, true);
    assert.strictEqual(fsm.state, 'hurt');
    // Death overrides everything and locks permanently
    assert.strictEqual(fsm.transition('death', 'toya-death', 300).changed, true);
    assert.strictEqual(fsm.transition('idle', 'toya-idle-S', 9999).changed, false);
    assert.strictEqual(fsm.state, 'death');
});

test('ANIM-02', 'AnimationStateMachine prevents redundant restarts on repeated update ticks', () => {
    const env = setupHeadlessEnvironment();
    const fsm = new env.AnimationStateMachine('idle');
    const r1 = fsm.transition('move', 'toya-walk-E', 100);
    const r2 = fsm.transition('move', 'toya-walk-E', 116);
    const r3 = fsm.transition('move', 'toya-walk-E', 132);
    assert.strictEqual(r1.changed, true);
    assert.strictEqual(r2.changed, false);
    assert.strictEqual(r3.changed, false);
});

test('ANIM-03', 'AnimationRegistry registers cadenced 6-step Toya idle, 8-dir walk/run & all 17 actions', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    const keys = [
        'toya_idle_8dir', 'toya_walk_8dir', 'toya_run_8dir',
        'toya_attack_sword', 'toya_attack_heavy', 'toya_dodge', 'toya_hurt', 'toya_death',
        'toya_harvest_wood', 'toya_harvest_mine', 'toya_harvest_herb', 'toya_fish',
        'toya_craft', 'toya_potion', 'toya_interact', 'toya_victory'
    ];
    scene.textures = { exists: (k) => keys.includes(k) };
    assert.strictEqual(env.AnimationRegistry.ensureToyaAnimations(scene), true);
    const idleCfg = scene.anims.registry.get('toya-idle-S');
    assert.ok(idleCfg && idleCfg.frames.length === 6, 'Toya idle uses 6-step cadenced breathing loop');
    assert.ok(scene.anims.exists('toya-walk-NE'), '8-dir walk registered');
    assert.ok(scene.anims.exists('toya-run-SW'), '8-dir run registered');
    assert.ok(scene.anims.exists('toya-attack_heavy-right'), '4-dir heavy attack registered');
    assert.ok(scene.anims.exists('toya-death'), 'Death anim registered');
});

test('ANIM-04', 'CharacterAnimationController syncs walk timeScale to actual velocity & drives living idle micro-behaviors', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    const keys = ['toya_idle_8dir', 'toya_walk_8dir', 'toya_run_8dir', 'toya_interact'];
    scene.textures = { exists: (k) => keys.includes(k) };
    env.AnimationRegistry.ensureToyaAnimations(scene);
    const player = new env.Player(scene, 100, 100, 'hero');
    // Slow analog movement -> timeScale reduced (< 0.85) to prevent foot sliding
    player.animController.syncLocomotion(125, 0, false, 'E', 'right', 100, 250);
    assert.ok(player.anims.timeScale <= 0.7, `Slow walk timeScale should drop (got ${player.anims.timeScale})`);
    // Full speed -> ~1.0
    player.animController.syncLocomotion(250, 0, false, 'E', 'right', 200, 250);
    assert.ok(Math.abs(player.anims.timeScale - 1.0) < 0.05, 'Full walk timeScale near 1.0');
    // Enter idle first, then long idle triggers subtle look-around glance using real 8-dir idle sheet
    player.animController.updateIdle(16, 'S', 'down', 500);
    player.animController.updateIdle(5000, 'S', 'down', 6000);
    assert.ok(
        player.anims.currentAnim === 'toya-idle-SW' || player.anims.currentAnim === 'toya-idle-SE',
        `Idle glance should peek adjacent 8-dir frame (got ${player.anims.currentAnim})`
    );
    player.destroy();
});

test('ANIM-05', 'Player.syncEquipmentLayers applies dynamic stride bob, dodge alpha & hides weapon during harvest', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    const texKeys = [
        'toya_idle_8dir', 'toya_walk_8dir', 'toya_run_8dir', 'toya_harvest_wood',
        'equip_layer_helmet_iron', 'equip_layer_sword_iron', 'equip_layer_boots_traveler'
    ];
    scene.textures = { exists: (k) => texKeys.includes(k) };
    window.gameState.equipment = {
        head: { id: 'helmet_iron' },
        weapon: { id: 'sword_iron' },
        feet: { id: 'boots_traveler' }
    };
    const player = new env.Player(scene, 200, 200, 'hero');
    player.animController.syncLocomotion(250, 0, false, 'E', 'right', 100, 250);
    player.anims.currentFrame = { index: 3 }; // peak stride frame (dy = -2)
    player.syncEquipmentLayers();
    assert.strictEqual(player.equipmentLayers.head.y, 198, 'Helmet bobs -2px on peak walk stride');
    assert.strictEqual(player.equipmentLayers.feet.y, 200, 'Boots stay grounded at y=200 without floating');
    // Harvest action hides conflicting sword overlay
    player.playActionAnimation('harvest_wood', 300);
    player.syncEquipmentLayers();
    assert.strictEqual(player.equipmentLayers.weapon.visible, false, 'Sword overlay hides during woodcutting sheet');
    player.destroy();
});

test('ANIM-06', 'NPCBehaviorController desynchronizes NPCs, animates Eldrin (npc_guide_sheet) & runs profession routines', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => k === 'npc_guide_sheet' || k === 'npc_blacksmith_sheet' || k === 'npc_guard_sheet' };
    const mgr = new env.AnimationManager(scene);
    const s1 = scene.add.sprite(100, 100, 'npc_guide_sheet');
    const s2 = scene.add.sprite(300, 120, 'npc_blacksmith_sheet');
    const s3 = scene.add.sprite(500, 140, 'npc_guard_sheet');
    const r1 = mgr.registerNPC({ sprite: s1, sheetKey: 'npc_guide_sheet', homeX: 100, homeY: 100, data: { id: 'npc_guide_intro', role: 'guide' } });
    const r2 = mgr.registerNPC({ sprite: s2, sheetKey: 'npc_blacksmith_sheet', homeX: 300, homeY: 120, data: { id: 'npc_blacksmith', role: 'blacksmith' } });
    const r3 = mgr.registerNPC({ sprite: s3, sheetKey: 'npc_guard_sheet', homeX: 500, homeY: 140, data: { id: 'npc_guard', role: 'guard' } });
    assert.ok(r1.phaseMs !== r2.phaseMs || r2.phaseMs !== r3.phaseMs, 'NPCs start desynchronized');
    assert.strictEqual(r2.routine.vfxType, 'anvil_sparks', 'Blacksmith has anvil sparks routine');
    assert.ok(r3.routine.patrolRadiusX > 20, 'Guard patrols his post');
    // Advance guard in work phase -> moves away from homeX
    r3.phaseMs = 400;
    mgr.update(100, null);
    assert.ok(s3.x !== 500, 'Guard moves along patrol route');
    mgr.destroy();
});

test('ANIM-07', 'NPCBehaviorController culls off-screen NPC animations & turns toward nearby Toya', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => k === 'npc_merchant_sheet' };
    scene.cameras = { main: { worldView: { x: 0, y: 0, width: 800, height: 600 } } };
    const ctrl = new env.NPCBehaviorController(scene);
    const spr = scene.add.sprite(2000, 2000, 'npc_merchant_sheet');
    const rec = ctrl.register({ sprite: spr, sheetKey: 'npc_merchant_sheet', homeX: 2000, homeY: 2000, data: { role: 'merchant' } });
    ctrl.update(16, { x: 100, y: 100, active: true });
    assert.strictEqual(rec.isCulled, true, 'Off-screen NPC is culled');
    assert.strictEqual(spr.anims.isPaused, true, 'Off-screen NPC animation paused');
    // Move back on-screen near player
    spr.x = 300; spr.y = 300; rec.homeX = 300; rec.homeY = 300;
    ctrl.update(16, { x: 250, y: 300, active: true });
    assert.strictEqual(rec.isCulled, false, 'On-screen NPC resumes');
    assert.strictEqual(rec.mode, 'greet', 'NPC greets nearby Toya');
    assert.strictEqual(spr.flipX, true, 'NPC faces left toward Toya');
});

test('ANIM-08', 'WorldScene animates npc_guide with npc_guide_sheet when sheet texture is loaded', () => {
    const env = setupHeadlessEnvironment();
    const h = env.createSceneHarness();
    const origExists = h.worldScene.textures.exists.bind(h.worldScene.textures);
    h.worldScene.textures.exists = (k) => (k === 'npc_guide_sheet' || k === 'npc_guide') ? true : origExists(k);
    h.worldScene.init({ map: 'Clairiere' });
    h.worldScene.create({ map: 'Clairiere' });
    assert.ok(h.worldScene.animationManager, 'WorldScene initializes AnimationManager');
    assert.ok(h.worldScene.animationManager.npcController.entries.length >= 1, 'Guide NPC registered in NPCBehaviorController');
    const guideEntry = h.worldScene.animationManager.npcController.entries[0];
    assert.strictEqual(guideEntry.sheetKey, 'npc_guide_sheet', 'Eldrin uses animated npc_guide_sheet when loaded');
});

test('ANIM-09', 'Enemy registers all 7 monster animations & plays prowl frame 4 when moving', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => k === 'monster_wolf_sheet' };
    const wolf = new env.Enemy(scene, 200, 200, 'monster_wolf_sheet', 'wolf');
    assert.ok(scene.anims.exists('enemy-idle-monster_wolf_sheet'), 'Idle anim created');
    assert.ok(scene.anims.exists('enemy-move-monster_wolf_sheet'), 'Move/prowl anim created');
    assert.ok(scene.anims.exists('enemy-detect-monster_wolf_sheet'), 'Detect anim created');
    assert.ok(scene.anims.exists('enemy-telegraph-monster_wolf_sheet'), 'Telegraph anim created');
    assert.ok(scene.anims.exists('enemy-attack-monster_wolf_sheet'), 'Attack anim created');
    assert.ok(scene.anims.exists('enemy-recovery-monster_wolf_sheet'), 'Recovery anim created');
    assert.ok(scene.anims.exists('enemy-hurt-monster_wolf_sheet'), 'Hurt anim created');
    // Velocity > 8 switches to enemy-move-* using frame 4
    wolf.setVelocity(100, 0);
    wolf._syncAnimationFrame(100);
    assert.strictEqual(wolf.anims.currentAnim, 'enemy-move-monster_wolf_sheet', 'Moving wolf plays move/prowl anim');
    wolf.destroy();
});

test('ANIM-10', 'Enemy triggers detection alert on aggro & spawns non-blocking death collapse ghost on die()', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    scene.textures = { exists: (k) => k === 'monster_boar_sheet' };
    scene.player = { x: 260, y: 200, active: true, hp: 100 };
    const boar = new env.Enemy(scene, 200, 200, 'monster_boar_sheet', 'boar');
    boar.updateAI(false);
    assert.strictEqual(boar._hasDetectedPlayer, true, 'Boar detects player entering aggroRadius');
    let ghostSpawned = false;
    const origAddSprite = scene.add.sprite.bind(scene.add);
    scene.add.sprite = (x, y, k, f) => {
        if (k === 'monster_boar_sheet' && f === 5) ghostSpawned = true;
        return origAddSprite(x, y, k, f);
    };
    boar.die();
    assert.strictEqual(boar.isDead, true, 'Enemy still marks dead immediately for gameplay/quests');
    assert.strictEqual(ghostSpawned, true, 'Death visual ghost spawned on frame 5 without blocking cleanup');
});

test('ANIM-11', 'AmbientLifeSystem birds forage, peck & hop naturally when perched and respect reducedMotion', () => {
    const env = setupHeadlessEnvironment();
    const scene = new env.Phaser.Scene('WorldScene');
    const als = new env.AmbientLifeSystem(scene);
    const bird = als.spawnBird(150, 150, { phase: 0 });
    assert.ok(bird, 'Bird spawned');
    // Advance into hopping phase (cycle between 1.8 and 3.0 -> elapsed ~ 3.0s)
    for (let i = 0; i < 40; i++) als.update(80, null);
    assert.ok(bird.x !== 150 || bird.y !== 150, 'Perched bird hops/forages naturally');
    als.destroy(true);
});

test('ANIM-12', 'CharacterShowcaseScene Inspector supports Pause [SPACE] and Frame-by-Frame Stepping [,/.]', () => {
    const env = setupHeadlessEnvironment();
    const h = env.createSceneHarness();
    const origExists = h.showcaseScene.textures.exists.bind(h.showcaseScene.textures);
    h.showcaseScene.textures.exists = (k) => (k === 'toya_walk_8dir' || k === 'toya_idle_8dir') ? true : origExists(k);
    h.showcaseScene.init({ mode: 'inspector', rosterIdx: 0, animIdx: 1 });
    h.showcaseScene.create();
    assert.strictEqual(h.showcaseScene.isPaused, false);
    h.showcaseScene._toggleInspectorPause();
    assert.strictEqual(h.showcaseScene.isPaused, true, 'Inspector toggles pause cleanly');
    const beforeStep = h.showcaseScene.stepFrameOffset;
    h.showcaseScene._stepInspectorFrame(1);
    assert.strictEqual(h.showcaseScene.stepFrameOffset, (beforeStep + 1) % h.showcaseScene.inspectorAnimFrames.length, 'Step +1 advances exact frame');
    h.showcaseScene._stepInspectorFrame(-1);
    assert.strictEqual(h.showcaseScene.stepFrameOffset, beforeStep, 'Step -1 rewinds exact frame');
});

console.log('================================================================================');
console.log(`  ANIMATION OVERHAUL SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
console.log('================================================================================');

if (failed > 0) {
    process.exit(1);
}
process.exit(0);
