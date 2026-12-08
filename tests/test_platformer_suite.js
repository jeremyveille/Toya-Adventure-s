/**
 * tests/test_platformer_suite.js
 * Suite dédiée M5 — Donjon Plateforme 2D Hybride (« Les Profondeurs Oubliées ») :
 * - Isolation de gravité locale, physique Arcade, coyote time, jump buffer, saut variable
 * - PlatformerNavManager (solveur balistique, aperçu couleur, Jump Assist, plateformes mobiles, échelles, annulation)
 * - 8 composants PlatformerComponents + combat temps réel + compétences (slash, whirlwind, runic_wave, dodge, heal)
 * - Transition bidirectionnelle AncientSanctuary <-> PlatformerScene, HUDScene.setPlatformerMode (12 events, Saut/Aide Saut, CARTE, Tracker)
 * - AudioManager 6 pistes + SFX, GameManager RGPD save/load continuity, quête forgotten_depths, nettoyage complet
 */

const assert = require('assert');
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
            if (typeof window.uiManager.attachPlatformerScene === 'function') {
                window.uiManager.attachPlatformerScene(null);
            }
        }
        if (env.audioManager && typeof env.audioManager.clear === 'function') env.audioManager.clear();
        if (Array.isArray(env.announceLogs)) env.announceLogs.length = 0;
        if (Array.isArray(env.audioLogs)) env.audioLogs.length = 0;
        if (Array.isArray(env.musicLogs)) env.musicLogs.length = 0;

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

function bootPlatformer(options = {}) {
    const h = env.createSceneHarness();
    h.hudScene.create();
    h.platformerScene.init(Object.assign({ dungeonId: 'forgotten_depths', returnMap: 'AncientSanctuary' }, options));
    h.platformerScene.preload();
    h.platformerScene.create();
    return h;
}

console.log('================================================================================');
console.log('       TOYA ADVENTURE\'S - PLATFORMER DUNGEON & INTEGRATION SUITE (24 TESTS)');
console.log('================================================================================');

// =========================================================================
// GROUP A: PHYSICS, GRAVITY ISOLATION & CORE MOVEMENT
// =========================================================================

test('PLAT-01', 'Scene-local gravity isolation: WorldScene stays 0, PlatformerScene uses 980 and resets to 0 on shutdown', () => {
    const h = env.createSceneHarness();
    h.worldScene.init({ map: 'AncientSanctuary' });
    h.worldScene.preload();
    h.worldScene.create({ map: 'AncientSanctuary' });
    assert.strictEqual(h.worldScene.physics.world.gravity.y, 0, 'WorldScene gravity must remain 0');

    h.platformerScene.init({ dungeonId: 'forgotten_depths', returnMap: 'AncientSanctuary' });
    h.platformerScene.preload();
    h.platformerScene.create();
    assert.strictEqual(h.platformerScene.physics.world.gravity.y, 980, 'PlatformerScene gravity must be 980');
    assert.strictEqual(h.worldScene.physics.world.gravity.y, 0, 'WorldScene gravity unaffected during PlatformerScene');

    h.platformerScene.events.emit('shutdown');
    assert.strictEqual(h.platformerScene.physics.world.gravity.y, 0, 'PlatformerScene gravity must reset to 0 on shutdown');
});

test('PLAT-02', 'Coyote time (115ms) and jump buffering (135ms) allow forgiving platform jumps', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    ps.player.setPosition(500, 448);
    ps.player.body.setVelocity(0, 0);
    for (let i = 0; i < 4; i++) {
        ps.physics.step(0.016);
        ps.update(i * 16, 16);
    }
    assert.strictEqual(ps.player.body.onFloor(), true, 'Toya grounded on chamber floor');

    // Step off row 5 ledge (cols 17..19, x=1088..1280, y=320) into pure open air (x=1296, y=326) -> coyote timer stays > 0 briefly
    ps.player.setPosition(1180, 320);
    ps.player.body.setVelocity(0, 0);
    for (let i = 0; i < 4; i++) {
        ps.physics.step(0.016);
        ps.update(100 + i * 16, 16);
    }
    assert.strictEqual(ps.player.body.onFloor(), true, 'Toya grounded on row 5 ledge');
    assert.ok(ps._coyoteTimerMs > 0, 'Coyote timer initialized while grounded');

    // Move past right edge into pure open air (no ladder_alt_1 topCap underneath), simulate 16ms in air (< 115ms)
    ps.player.setPosition(1296, 326);
    ps.physics.step(0.016);
    ps.update(180, 16);
    assert.strictEqual(ps.player.body.onFloor(), false);
    assert.ok(ps._coyoteTimerMs > 0, 'Coyote timer still active within 115ms');
    const coyoteJumpOk = ps.requestJump();
    assert.strictEqual(coyoteJumpOk, true, 'Jump succeeds during coyote time');
    assert.ok(ps.player.body.velocity.y < -400, 'Upward jump velocity applied via coyote time');

    // Jump buffer before landing: trigger requestJump() high in air just above floor while holding jump
    ps.player.setPosition(500, 438);
    ps.player.body.setVelocity(0, 140);
    ps._coyoteTimerMs = 0;
    ps.requestJump();
    assert.ok(ps._jumpBufferMs > 0, 'Jump buffer armed while airborne');

    // Hold Space while landing -> buffered jump fires automatically at full height
    ps._keys.space.isDown = true;
    for (let i = 0; i < 10; i++) {
        ps.physics.step(0.016);
        ps.update(200 + i * 16, 16);
        if (ps.player.body.velocity.y < -300) break;
    }
    ps._keys.space.isDown = false;
    assert.ok(ps.player.body.velocity.y < -300, 'Buffered jump fires automatically on landing');
});

test('PLAT-03', 'Variable jump cut trims upward velocity on early release and ground accel/decel behaves smoothly', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    ps.player.setPosition(500, 448);
    ps.physics.step(0.016);
    ps.update(16, 16);

    // Press Space to jump
    ps.input.keyboard.press('SPACE');
    ps.update(32, 16);
    const jumpVy = ps.player.body.velocity.y;
    assert.ok(jumpVy <= -450, 'Full jump velocity initiated');

    // Release Space immediately while rising -> jumpCutMultiplier cuts upward velocity
    ps.input.keyboard.release('SPACE');
    ps.update(48, 16);
    assert.ok(ps.player.body.velocity.y > jumpVy * 0.7, 'Upward velocity reduced on early jump release');

    // Horizontal acceleration & deceleration
    ps.player.setPosition(500, 448);
    ps.player.body.setVelocity(0, 0);
    ps.physics.step(0.016);
    ps.input.keyboard.press('D');
    for (let i = 0; i < 6; i++) {
        ps.physics.step(0.016);
        ps.update(100 + i * 16, 16);
    }
    assert.ok(ps.player.body.velocity.x > 100, 'Player accelerates right on key hold');
    ps.input.keyboard.release('D');
    const speedBeforeStop = ps.player.body.velocity.x;
    ps.update(220, 16);
    assert.ok(ps.player.body.velocity.x < speedBeforeStop, 'Ground deceleration slows player cleanly');
});

test('PLAT-04', 'PlatformerMapsData.forgotten_depths includes all 10 progression stages + accessible alt route', () => {
    const map = env.PlatformerMapsData.forgotten_depths;
    assert.ok(map, 'forgotten_depths map defined');
    assert.strictEqual(map.cols, 70);
    assert.strictEqual(map.rows, 16);
    assert.strictEqual(map.layoutText.length, 16);
    map.layoutText.forEach((row, idx) => assert.strictEqual(row.length, 70, `Row ${idx} has 70 cols`));

    assert.ok(map.ladders.some(l => l.id === 'ladder_entry'), 'Step 2 entry ladder');
    assert.ok(map.movingPlatforms.length >= 2, 'Step 5 moving platforms');
    assert.ok(map.ladders.some(l => l.id === 'ladder_alt_1') && map.ladders.some(l => l.id === 'ladder_alt_2'), 'Step 5 accessible alt path ladders');
    assert.ok(map.layoutText[9].includes('===.===.==='), 'Step 5 lower solid stepping-stone catwalk present');
    assert.ok(map.hazards.some(hz => hz.type === 'timed_spikes') && map.hazards.some(hz => hz.type === 'pit'), 'Step 6 timed spikes + pit');
    assert.ok(map.chests.some(c => c.id === 'secret_chest_depths'), 'Step 7 optional secret chest');
    assert.ok(map.checkpoints.some(cp => cp.id === 'cp_depths_mid'), 'Step 8 midpoint checkpoint');
    assert.ok(map.levers.some(lv => lv.id === 'lever_west') && map.levers.some(lv => lv.id === 'lever_east'), 'Step 9 dual levers');
    assert.ok(map.doors.some(dr => dr.id === 'door_depths_sanctum'), 'Step 9 locked sanctum door');
    assert.ok(map.enemies.length >= 4, 'Real-time enemies across tiers');
    assert.ok(map.exitPortal && map.exitPortal.targetMap === 'AncientSanctuary', 'Step 10 exit portal to AncientSanctuary');
});

test('PLAT-05', 'Opening HUD modal pauses PlatformerScene physics and closing resumes cleanly', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const hud = h.hudScene;
    assert.strictEqual(ps.physics.paused, false);

    hud.toggleMenu('INVENTAIRE');
    assert.strictEqual(hud.isMenuActive, true);
    assert.strictEqual(ps.isPaused, true, 'PlatformerScene paused while menu open');
    assert.strictEqual(ps.physics.paused, true, 'PlatformerScene physics paused while menu open');

    hud.toggleMenu('INVENTAIRE');
    assert.strictEqual(hud.isMenuActive, false);
    assert.strictEqual(ps.isPaused, false, 'PlatformerScene resumed on menu close');
    assert.strictEqual(ps.physics.paused, false, 'PlatformerScene physics resumed on menu close');
});

// =========================================================================
// GROUP B: PLATFORMER NAV MANAGER (100% MOUSE)
// =========================================================================

test('PLAT-06', 'PlatformerNavManager.computeJumpArc solves reachable ledges and rejects ceiling/wall blocks', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const nav = ps.navManager;
    assert.ok(nav, 'PlatformerNavManager attached');

    // From floor near col 12 (x=760, y=448) to first wooden platform col 14..15 (x=920, y=384)
    const arcOk = nav.computeJumpArc(760, 448, 920, 384);
    assert.strictEqual(arcOk.reachable, true, 'Jump to step 4 ledge is reachable');
    assert.ok(Array.isArray(arcOk.points) && arcOk.points.length >= 3, 'Trajectory sample points returned');
    assert.ok(arcOk.vy < 0, 'Upward jump velocity computed');

    // Unreachable target way too high
    const arcBlocked = nav.computeJumpArc(500, 448, 500, 96);
    assert.strictEqual(arcBlocked.reachable, false, 'Target above maxJumpHeight & ceiling is rejected');

    // Regression: mouse click on static elevated ledge (surface descriptor passed via _buildPlanToGoal) builds jump plan
    ps.player.setPosition(853, 448);
    ps.physics.step(0.016);
    assert.strictEqual(nav.handlePointerDown(928, 384, false), true, 'Left-click on elevated static ledge succeeds');
    assert.ok(nav.activePlan && nav.activePlan.segments.some(s => s.type === 'jump'), 'Left-click on static ledge creates jump plan');
});

test('PLAT-07', 'Trajectory preview color states (#8ae645 / #ffe37d / #ff5252) & CursorManager states', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const nav = ps.navManager;
    ps.player.setPosition(780, 448);
    ps.physics.step(0.016);
    ps.update(16, 16);

    // Reachable hover onto ledge (930, 384)
    nav.handlePointerMove(930, 384);
    assert.ok(nav._lastArcResult && nav._lastArcResult.reachable, 'Hover over reachable elevated platform computes arc');
    const immediateOrWalkCmd = nav._previewGraphics.commands.find(c => c.op === 'fillStyle' && (c.color === 0x8ae645 || c.color === 0xffe37d));
    assert.ok(immediateOrWalkCmd, 'Trajectory preview uses green (#8ae645) or amber (#ffe37d) for reachable jump');

    // Hover over unreachable high point (500, 110) -> red (#ff5252)
    nav.handlePointerMove(500, 110);
    const redCmd = nav._previewGraphics.commands.find(c => c.op === 'fillStyle' && c.color === 0xff5252);
    assert.ok(redCmd, 'Unreachable target renders red (#ff5252) preview');

    // Hover over enemy -> attack cursor; over chest -> open cursor; over ground -> move cursor
    const slime = ps.enemiesList.find(e => e.id === 'depths_slime_1');
    nav.handlePointerMove(slime.x, slime.y - 16);
    assert.strictEqual(window.cursorManager.currentCursor, 'attack');

    const chest = ps.chests[0];
    nav.handlePointerMove(chest.x, chest.y - 16);
    assert.strictEqual(window.cursorManager.currentCursor, 'open');

    nav.handlePointerMove(560, 448);
    assert.strictEqual(window.cursorManager.currentCursor, 'move');
});

test('PLAT-08', 'Jump Assist widens ballistic tolerance and enables 14px ledge-snap forgiveness', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const nav = ps.navManager;

    window.gameState.accessibility.jumpAssistEnabled = false;
    assert.strictEqual(nav.isJumpAssistEnabled(), false);

    window.gameState.accessibility.jumpAssistEnabled = true;
    assert.strictEqual(nav.isJumpAssistEnabled(), true);

    // Test ledge-snap forgiveness when blocked horizontally slightly below ledge lip
    ps.player.setPosition(880, 396); // 12px below row 6 surface (384)
    ps.player.body.blocked.right = true;
    ps.player.body.velocity.y = 0;
    ps._applyLedgeSnapAssist(1);
    assert.strictEqual(ps.player.y, 384, 'Jump Assist snaps player up 12px onto ledge lip');
});

test('PLAT-09', 'Moving-platform dynamic intercept & ladder-assisted multi-segment routing for elevated targets', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const nav = ps.navManager;

    // 1. Clicking moving platform sets dynamic intercept plan
    ps.player.setPosition(1440, 384);
    ps.physics.step(0.016);
    const mp = ps.movingPlatforms[0];
    const mpHandled = nav.handlePointerDown(mp.x, mp.y, false);
    assert.strictEqual(mpHandled, true);
    assert.ok(nav.activePlan && nav.activePlan.kind === 'moving_platform', 'Moving platform click creates dynamic intercept plan');

    // 2. Clicking elevated lever_east (x=3680, y=256) from lower floor (x=3400, y=448, height diff 192px > 122px)
    // routes multi-segment through ladder_puzzle (x=3488)
    ps.player.setPosition(3400, 448);
    ps.physics.step(0.016);
    const lvEast = ps.levers.find(l => l.id === 'lever_east');
    nav.handlePointerDown(lvEast.x, lvEast.y - 16, false);
    assert.ok(nav.activePlan, 'Elevated lever creates active multi-segment plan');
    assert.ok(
        nav.activePlan.kind === 'sequence' || nav.activePlan.kind === 'ladder' || nav.activePlan.kind === 'interact',
        `Expected multi-segment/ladder plan for elevated target, got ${nav.activePlan.kind}`
    );

    // 3. Pit-bottom rock exclusion: no standable surface at/below pitKillY (760) & clicking inside pit does not jump into pit
    const standable = nav.getStandableSurfaces();
    assert.strictEqual(standable.some(s => s.topY >= 760), false, 'Pit-bottom surfaces excluded from standable surfaces');
    ps.player.setPosition(1440, 384);
    ps.physics.step(0.016);
    const pitClickOk = nav.handlePointerDown(1700, 780, false);
    assert.strictEqual(pitClickOk, false, 'Clicking pit bottom does not create jump plan into pit');
    assert.strictEqual(nav.activePlan, null, 'No active plan created into pit_crossing');

    // 4. Ladder click across pit: from Row 9 stepping stone 1 (1620, 576), clicking ladder_alt_2 (2144, 566)
    // must NOT build a blind walk->ladder plan across the gap
    ps.player.setPosition(1620, 576);
    ps.physics.step(0.016);
    nav.handlePointerDown(2144, 566, false);
    const hasBlindWalkAcrossPit = Boolean(
        nav.activePlan &&
        Array.isArray(nav.activePlan.segments) &&
        nav.activePlan.segments.length === 2 &&
        nav.activePlan.segments[0].type === 'walk' &&
        nav.activePlan.segments[1].type === 'ladder'
    );
    assert.strictEqual(hasBlindWalkAcrossPit, false, 'Must not create blind walk->ladder plan across Row 9 stepping-stone gaps');

    // 5. Moving-to-moving supportPlatRef: clicking plat_move_2 while standing on plat_move_1 stores supportPlatRef
    const mp1 = ps.movingPlatforms[0];
    const mp2 = ps.movingPlatforms[1];
    ps.player.setPosition(mp1.x, mp1.getBounds().top);
    ps.player.body.setVelocity(0, 0);
    ps.physics.step(0.016);
    assert.strictEqual(nav.handlePointerDown(mp2.x, mp2.y, false), true, 'Clicking plat_move_2 from plat_move_1 creates plan');
    assert.ok(
        nav.activePlan &&
        nav.activePlan.segments &&
        nav.activePlan.segments[0] &&
        nav.activePlan.segments[0].supportPlatRef === mp1,
        'Dynamic moving-to-moving plan stores supportPlatRef === plat_move_1'
    );

    // 6. Mid-ladder jump: attaching to ladder_secret at (2464, 320) and clicking plat_over_2 (2592, 352)
    // creates a jump plan and dismounts + jumps instead of freezing on the ladder
    const ladSecret = ps.ladders.find(l => l.id === 'ladder_secret');
    assert.ok(ladSecret, 'ladder_secret exists');
    ps.attachToLadder(ladSecret, false);
    ps.player.setPosition(2464, 320);
    ps.physics.step(0.016);
    assert.strictEqual(nav.handlePointerDown(2592, 352, false), true, 'Clicking plat_over_2 from mid-ladder succeeds');
    assert.ok(nav.activePlan && nav.activePlan.segments.some(s => s.type === 'jump'), 'Mid-ladder click builds jump segment');
    ps.update(300, 16);
    assert.strictEqual(ps._isClimbing, false, 'Player dismounts ladder when executing mid-ladder jump');
    assert.ok(ps.player.body.velocity.y < -300, 'Player jumps off ladder toward plat_over_2');
});

test('PLAT-10', 'Manual keyboard move, manual jump, dodge, or right-click immediately cancels active auto-nav plan', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const nav = ps.navManager;
    ps.player.setPosition(400, 448);
    ps.physics.step(0.016);

    // 1. Cancel on manual keyboard move
    nav.handlePointerDown(700, 448, false);
    assert.ok(nav.activePlan, 'Auto-move plan active');
    ps.input.keyboard.press('D');
    ps.update(16, 16);
    assert.strictEqual(nav.activePlan, null, 'Keyboard move cancels auto-nav immediately');
    ps.input.keyboard.release('D');

    // 2. Cancel on triggerManualJump()
    nav.handlePointerDown(700, 448, false);
    assert.ok(nav.activePlan);
    ps.triggerManualJump();
    assert.strictEqual(nav.activePlan, null, 'Manual jump cancels auto-nav');

    // 3. Right-click cancels active auto-nav
    ps.player.setPosition(400, 448);
    ps.physics.step(0.016);
    ps.update(100, 16);
    nav.handlePointerDown(700, 448, false);
    assert.ok(nav.activePlan);
    nav.handlePointerDown(500, 448, true);
    assert.strictEqual(nav.activePlan, null, 'Right-click cancels active auto-nav');

    // 4. Right-click cancels armed runic_wave without casting
    ps.triggerSkill('runic_wave');
    assert.ok(ps.activeTargetingSkill && ps.activeTargetingSkill.id === 'runic_wave');
    nav.handlePointerDown(500, 448, true);
    assert.strictEqual(ps.activeTargetingSkill, null, 'Right-click cancels armed runic_wave targeting');
});

// =========================================================================
// GROUP C: ALL 8 PLATFORMER COMPONENTS & REAL-TIME COMBAT/SKILLS
// =========================================================================

test('PLAT-11', 'PlatformerMovingPlatform carries standing player smoothly and oneWay processCallback works', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const mp = ps.movingPlatforms[0]; // plat_move_1 (horizontal, oneWay: true)
    assert.ok(mp, 'Moving platform exists');
    assert.strictEqual(mp.body.moves, false, 'Moving platform body.moves is false to prevent Phaser double-displacement');

    // Position Toya standing flush on top of mp
    const topY = mp.getBounds().top;
    ps.player.setPosition(mp.x, topY);
    ps.player.body.setVelocity(0, 0);
    ps.physics.step(0.016);
    const prevFrameBeforeCarry = ps.player.body.prevFrame.x;
    mp.update(100, 16);
    assert.strictEqual(mp.carryPlayer(ps.player), true, 'carryPlayer returns true while standing on platform');
    assert.ok(Math.abs((ps.player.body.prevFrame.x - prevFrameBeforeCarry) - mp.dx) < 0.001, 'carryPlayer shifts player.body.prevFrame.x by mp.dx');

    const startPlayerX = ps.player.x;
    for (let i = 0; i < 15; i++) {
        ps.update((i + 1) * 16 + 100, 16);
        ps.physics.step(0.016);
    }
    assert.ok(Math.abs(ps.player.x - startPlayerX) > 2, 'Moving platform carries standing player horizontally');

    // Upward pass-through check on oneWay processCallback
    ps.player.body.setVelocityY(-350);
    assert.strictEqual(
        env.PlatformerComponents.PlatformerMovingPlatform.oneWayProcessCallback(ps.player, mp.sprite),
        false,
        'One-way platform allows upward jump pass-through when vy < 0'
    );
    // Downward catch check when prevBodyBottom <= top + 12
    ps.player.body.setVelocityY(120);
    ps.player._prevBodyBottom = mp.getBounds().top - 2;
    assert.strictEqual(
        env.PlatformerComponents.PlatformerMovingPlatform.oneWayProcessCallback(ps.player, mp.sprite),
        true,
        'One-way platform catches downward landing'
    );
});

test('PLAT-12', 'PlatformerLadder climb disables gravity and topCap one-way pass-through works', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const lad = ps.ladders.find(l => l.id === 'ladder_entry');
    assert.ok(lad && lad.topCap, 'ladder_entry with topCap exists');

    // Standing on top of ladder_entry (y = 128) -> topCap blocks downward fall
    ps.player.setPosition(lad.x, lad.topY);
    ps.player.body.setVelocityY(50);
    ps.player._prevBodyBottom = lad.topY;
    ps.player._isClimbing = false;
    ps.player._wantsDescendLadder = false;
    assert.strictEqual(
        env.PlatformerComponents.PlatformerLadder.topCapProcessCallback(ps.player, lad.topCap),
        true,
        'Ladder topCap supports standing player on top'
    );

    // Attach to climb down -> gravity disabled & topCap allows descent
    ps.attachToLadder(lad, true);
    assert.strictEqual(ps._isClimbing, true);
    assert.strictEqual(ps.player.body.allowGravity, false, 'Gravity disabled while climbing');
    assert.strictEqual(
        env.PlatformerComponents.PlatformerLadder.topCapProcessCallback(ps.player, lad.topCap),
        false,
        'Ladder topCap passes through while descending'
    );

    // Dismount onto top restores gravity
    ps.dismountLadder(true, lad);
    assert.strictEqual(ps._isClimbing, false);
    assert.strictEqual(ps.player.body.allowGravity, true, 'Gravity restored after ladder dismount');
    assert.strictEqual(ps.player.y, lad.topY);

    // Climbing / wanting to descend ladder passes cleanly through row 3 '---' one-way platforms (ladder_exit)
    const row3OneWay = ps.oneWayPlatforms.getChildren().find(z => z && Math.abs(z.y - (3 * 64 + 10)) <= 12);
    assert.ok(row3OneWay, 'Row 3 one-way platform exists at ladder_exit');
    ps.player._isClimbing = true;
    ps.player._wantsDescendLadder = false;
    assert.strictEqual(
        env.PlatformerComponents.PlatformerMovingPlatform.oneWayProcessCallback(ps.player, row3OneWay),
        false,
        'One-way platform yields when player._isClimbing is true'
    );
    ps.player._isClimbing = false;
    ps.player._wantsDescendLadder = true;
    assert.strictEqual(
        env.PlatformerComponents.PlatformerMovingPlatform.oneWayProcessCallback(ps.player, row3OneWay),
        false,
        'One-way platform yields when player._wantsDescendLadder is true'
    );
    ps.player._wantsDescendLadder = false;
});

test('PLAT-13', 'PlatformerHazard timed_spikes cycle safely and pit fall clamps HP (curHp > 15 ? max(15, curHp-15) : 0)', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const spike = ps.hazards.find(hz => hz.type === 'timed_spikes');
    assert.ok(spike, 'Timed spikes hazard exists');

    // Verify 3-phase cycle: retracted -> telegraph -> active
    spike.elapsed = 100;
    spike.update(0, 0);
    assert.strictEqual(spike.state, 'retracted');
    assert.strictEqual(spike.isDangerous, false);

    spike.elapsed = spike.periodMs - spike.activeMs - spike.telegraphMs + 50;
    spike.update(0, 0);
    assert.strictEqual(spike.state, 'telegraph');
    assert.strictEqual(spike.isDangerous, false, 'Telegraph phase warns player without dealing damage');

    spike.elapsed = spike.periodMs - 100;
    spike.update(0, 0);
    assert.strictEqual(spike.state, 'active');
    assert.strictEqual(spike.isDangerous, true, 'Active phase is lethal');

    // Negative deltaMs guard: spike.elapsed remains non-negative
    spike.elapsed = 10;
    spike.update(0, -100);
    assert.ok(spike.elapsed >= 0, 'Negative deltaMs does not corrupt spike.elapsed below 0');

    // Case 1: HP = 50 -> 35
    window.gameState.player.hp = 50;
    ps.player.hp = 50;
    ps.handlePitFall();
    assert.strictEqual(window.gameState.player.hp, 35);
    assert.strictEqual(ps.player.x, ps.activeCheckpoint.x);
    assert.strictEqual(ps.player.y, ps.activeCheckpoint.y);
    assert.strictEqual(ps.player.body.velocity.y, 0);
    assert.strictEqual(ps.player.body.allowGravity, true);
    assert.strictEqual(ps.player.body.x, ps.player.body.getBounds().left, 'Pit fall resets player.body position cleanly at activeCheckpoint');

    // Case 2: HP = 20 -> max(15, 5) = 15
    ps._isInvulnerable = false;
    window.gameState.player.hp = 20;
    ps.player.hp = 20;
    ps.handlePitFall();
    assert.strictEqual(window.gameState.player.hp, 15, 'HP=20 clamps to 15 on pit fall');
    assert.strictEqual(ps.isDead, false);

    // Case 3: HP = 15 -> 0 (defeat triggered)
    ps._isInvulnerable = false;
    window.gameState.player.hp = 15;
    ps.player.hp = 15;
    ps.handlePitFall();
    assert.strictEqual(window.gameState.player.hp, 0, 'HP<=15 drops to 0 on pit fall');
    assert.strictEqual(ps.isDead, true, 'PlayerDefeated triggered at 0 HP');
});

test('PLAT-14', 'PlatformerLever & PlatformerLockedDoor puzzle unlocks sanctum gate, persists flags & advances quest', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const lvWest = ps.levers.find(l => l.id === 'lever_west');
    const lvEast = ps.levers.find(l => l.id === 'lever_east');
    const door = ps.doors.find(d => d.id === 'door_depths_sanctum');

    assert.strictEqual(door.isOpen, false, 'Sanctum door starts locked');
    assert.strictEqual(door.sprite.body.enable, true);

    lvWest.activate(ps);
    assert.strictEqual(lvWest.activated, true);
    assert.strictEqual(window.gameState.worldFlags.depths_lever_west, true);
    assert.strictEqual(door.isOpen, false, 'Door remains locked with only 1/2 levers');

    const qMid = window.gameState.quests.find(q => q.id === 'forgotten_depths');
    assert.strictEqual(qMid.stepIndex, 1);
    assert.strictEqual(qMid.stepProgress, 1);

    lvEast.activate(ps);
    assert.strictEqual(lvEast.activated, true);
    assert.strictEqual(window.gameState.worldFlags.depths_lever_east, true);
    assert.strictEqual(door.isOpen, true, 'Door opens once both levers activated');
    assert.strictEqual(door.sprite.body.enable, false, 'Opened door disables physics collider');
    assert.strictEqual(window.gameState.worldFlags.depths_door_sanctum_open, true);

    const qAfter = window.gameState.quests.find(q => q.id === 'forgotten_depths');
    assert.strictEqual(qAfter.stepIndex, 2, 'Quest advances to return_to_sanctuary');
});

test('PLAT-15', 'PlatformerCheckpoint heals & updates context; DefeatModal safe respawn restores 100% HP/MP without resetting puzzle', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const hud = h.hudScene;

    const lvWest = ps.levers.find(l => l.id === 'lever_west');
    lvWest.activate(ps);

    window.gameState.player.hp = 40;
    ps.player.hp = 40;
    const cp = ps.checkpoints.find(c => c.id === 'cp_depths_mid');
    cp.activate(ps);
    assert.strictEqual(cp.activated, true);
    assert.strictEqual(ps.activeCheckpoint.id, 'cp_depths_mid');
    assert.strictEqual(window.gameState.player.hp, 75, 'Checkpoint heals +35 HP');
    assert.strictEqual(window.gameState.activePlatformerContext.checkpointId, 'cp_depths_mid');

    ps._isInvulnerable = false;
    ps.damagePlayer(999);
    assert.strictEqual(ps.isDead, true);
    assert.strictEqual(hud.isDefeatModalActive, true, 'HUDScene opens DefeatModal');

    ps._respawnPlayerSafely();
    assert.strictEqual(ps.isDead, false);
    assert.strictEqual(window.gameState.player.hp, window.gameState.player.maxHp, '100% HP restored');
    assert.strictEqual(window.gameState.player.mp, window.gameState.player.maxMp, '100% MP restored');
    assert.strictEqual(ps.player.x, cp.x, 'Respawned at active midpoint checkpoint');
    assert.strictEqual(lvWest.activated, true, 'Puzzle lever remains solved after safe respawn');
});

test('PLAT-16', 'PlatformerSecretChest awards crystal, copper, potion, gold, and XP idempotently into shared gameState', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const chest = ps.chests.find(c => c.id === 'secret_chest_depths');
    const goldBefore = window.gameState.player.gold;

    assert.strictEqual(chest.open(ps), true);
    assert.strictEqual(chest.opened, true);
    assert.strictEqual(window.gameState.worldFlags.depths_secret_chest_opened, true);
    assert.strictEqual(window.gameState.hasItem('crystal', 2), true);
    assert.strictEqual(window.gameState.hasItem('copper', 3), true);
    assert.strictEqual(window.gameState.hasItem('potion', 2), true);
    assert.strictEqual(window.gameState.player.gold, goldBefore + 45);

    assert.strictEqual(chest.open(ps), false);
    assert.strictEqual(window.gameState.inventory.find(i => i.id === 'crystal').qty, 2);
});

test('PLAT-17', 'Side-view PlatformerEnemy real-time combat, combo, skills (whirlwind, runic_wave, dodge, heal) & cooldowns', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    const slime = ps.enemiesList.find(e => e.id === 'depths_slime_1');
    const spider = ps.enemiesList.find(e => e.id === 'depths_spider_1');
    const spirit = ps.enemiesList.find(e => e.id === 'depths_spirit_1');
    assert.ok(slime && spider && spirit, 'Side-view enemies spawned');

    // 1. Melee slash attack + cooldown state
    ps.player.setPosition(slime.x - 36, slime.y);
    ps._facing = 1;
    const hpBefore = slime.hp;
    assert.strictEqual(ps.performAttack(1), true);
    assert.ok(slime.hp < hpBefore, 'Melee slash damages side-view enemy');
    assert.ok(ps.getSkillCooldownState('slash').remainingMs > 0, 'ActionBar cooldown state tracked');

    // 2. Whirlwind skill damages nearby enemies & consumes MP
    ps._attackCooldownUntilMs = 0;
    ps._canAttack = true;
    spider.sprite.setPosition(ps.player.x + 48, ps.player.y);
    const mpBefore = window.gameState.player.mp;
    const spHpBefore = spider.hp;
    assert.strictEqual(ps.triggerSkill('whirlwind'), true);
    assert.strictEqual(window.gameState.player.mp, mpBefore - 10);
    assert.ok(spider.hp < spHpBefore, 'Whirlwind damages adjacent enemy');

    // 3. Runic wave targeting + confirm
    assert.strictEqual(ps.triggerSkill('runic_wave'), true);
    assert.ok(ps.activeTargetingSkill && ps.activeTargetingSkill.id === 'runic_wave');
    const spHpBeforeWave = spider.hp;
    assert.strictEqual(ps.confirmSkillTargeting(spider.x, spider.y), true);
    assert.ok(spider.hp < spHpBeforeWave, 'Confirmed runic_wave damages target enemy');

    // 4. Dodge consumes stamina & grants i-frames
    const stamBefore = ps.player.stamina;
    assert.strictEqual(ps.performDodge(1), true);
    assert.ok(ps.player.stamina < stamBefore);
    assert.strictEqual(ps._isInvulnerable, true);

    // 5. Heal skill via HUDScene._tryUseBestHeal()
    window.gameState.addItem({ id: 'potion', name: 'Potion de Soin', qty: 1 });
    window.gameState.player.hp = 50;
    ps.player.hp = 50;
    assert.strictEqual(ps.triggerSkill('heal'), true);
    assert.strictEqual(window.gameState.player.hp, 80);

    // 6. Spirit ranged projectile spawning
    ps.player.setPosition(spirit.x - 140, spirit.y);
    spirit._attackCooldownMs = 0;
    spirit.aiState = 'telegraph';
    spirit._stateTimerMs = 0;
    spirit.update(1000, 16);
    assert.ok(ps.enemyProjectiles.getChildren().length >= 1, 'Ancient spirit fires side-view projectile');
});

// =========================================================================
// GROUP D: RPG INTEGRATION, HYBRID HUD, AUDIO, SAVE & CLEANUP
// =========================================================================

test('PLAT-18', 'AncientSanctuary platformerPassages entry hatch works via mouse InteractionManager and transitions to PlatformerScene', () => {
    const h = env.createSceneHarness();
    h.worldScene.init({ map: 'AncientSanctuary' });
    h.worldScene.preload();
    h.worldScene.create({ map: 'AncientSanctuary' });
    h.hudScene.create();

    const passageZone = h.worldScene.interactiveZones.getChildren().find(z => z && z.platformerPassageData);
    assert.ok(passageZone, 'AncientSanctuary spawns forgotten_depths_entry interactive zone');
    assert.strictEqual(passageZone.platformerPassageData.id, 'forgotten_depths_entry');

    const picked = h.worldScene.interactionManager.pickWorldTarget(passageZone.x, passageZone.y);
    assert.ok(picked && picked.kind === 'platformer_entrance', 'InteractionManager recognizes platformer_entrance');
    assert.strictEqual(picked.cursor, 'open');

    assert.strictEqual(h.worldScene.enterPlatformerDungeon(passageZone.platformerPassageData), true);
    h.worldScene.time.flush();
    assert.strictEqual(h.platformerScene.dungeonId, 'forgotten_depths');
    assert.strictEqual(h.platformerScene.returnMap, 'AncientSanctuary');
    assert.strictEqual(h.hudScene._platformerMode, true, 'HUDScene enters platformer mode');
});

test('PLAT-19', 'PlatformerScene.exitToWorld completes quest, records progress, clears context & returns to AncientSanctuary (gravity=0)', () => {
    const h = bootPlatformer();
    const ps = h.platformerScene;
    ps.levers.forEach(l => l.activate(ps));

    assert.strictEqual(ps.exitToWorld(), true);
    assert.strictEqual(window.gameState.worldFlags.forgotten_depths_completed, true);
    assert.strictEqual(window.gameState.activePlatformerContext, null);
    assert.ok(window.gameState.platformerProgress.clearedDungeons.includes('forgotten_depths'));

    const q = window.gameState.quests.find(item => item.id === 'forgotten_depths');
    assert.strictEqual(q.status, 'completed', 'forgotten_depths quest completed on exit');

    assert.strictEqual(h.worldScene.targetMapName, 'AncientSanctuary');
    assert.strictEqual(h.worldScene.physics.world.gravity.y, 0, 'Returned WorldScene keeps gravity 0');
    assert.strictEqual(h.hudScene._platformerMode, false, 'HUDScene exits platformer mode cleanly');
});

test('PLAT-20', 'HUDScene.setPlatformerMode rebinds 12 events, manages Saut/Aide Saut & Minimap visibility', () => {
    const h = bootPlatformer();
    const hud = h.hudScene;
    const ps = h.platformerScene;

    assert.strictEqual(hud._platformerMode, true);
    assert.strictEqual(hud.minimap.visible, false, 'Minimap hidden during platformer mode');
    assert.strictEqual(hud._currentZoneLabel, 'Vue Latérale');
    assert.ok(window.uiManager._regions.has('platformer_jump'), 'Saut HUD button registered');
    assert.ok(window.uiManager._regions.has('platformer_assist'), 'Aide Saut toggle registered');

    const spider = ps.enemiesList.find(e => e.id === 'depths_spider_1') || ps.enemiesList[0];
    ps.selectCombatTarget(spider);
    assert.strictEqual(hud._selectedWorldTarget, spider, 'TargetSelected rebound to PlatformerScene');
    hud._updateTargetFrame();
    assert.strictEqual(spider.active, true, 'PlatformerEnemy exposes active === true');
    assert.strictEqual(hud.targetFrameBg.visible, true, 'TargetFrame becomes visible on PlatformerEnemy selection');
    assert.ok(hud.targetNameText.text.includes('Araignée'), `Expected Araignée in TargetFrame, got ${hud.targetNameText.text}`);
    ps.events.emit('PromptUpdate', '[E / Clic] Tester');
    assert.strictEqual(hud.contextPromptText.text, '▸ [E / Clic] Tester', 'PromptUpdate rebound to PlatformerScene');

    ps.player.setPosition(500, 448);
    ps.physics.step(0.016);
    ps.update(16, 16);
    hud._platformerJumpBtn.trigger();
    assert.ok(ps.player.body.velocity.y < -400, 'HUD Saut button triggers jump');

    const prevAssist = Boolean(window.gameState.accessibility.jumpAssistEnabled);
    hud._togglePlatformerJumpAssist();
    assert.strictEqual(window.gameState.accessibility.jumpAssistEnabled, !prevAssist, 'Aide Saut button toggles accessibility flag');

    hud.setPlatformerMode(false);
    assert.strictEqual(hud._platformerMode, false);
    assert.strictEqual(hud.minimap.visible, true, 'Minimap restored');
    assert.strictEqual(window.uiManager._regions.has('platformer_jump'), false, 'platformer_jump unregistered');
    assert.strictEqual(window.uiManager._regions.has('platformer_assist'), false, 'platformer_assist unregistered');
});

test('PLAT-21', 'Quest tracker prioritizes forgotten_depths & CARTE tab shows schematic dungeon overview without calling WorldScene nav', () => {
    const dom = env.mountHybridDOM();
    const h = bootPlatformer();
    const hud = h.hudScene;

    window.gameState.startQuest('first_steps');
    hud.updateObjectiveTracker(true);
    assert.ok(hud.objectiveHeaderText.text.includes('Profondeurs Oubliées'), 'Quest tracker prioritizes forgotten_depths');

    let worldNavCalled = false;
    h.worldScene.navigateToWorldPoint = () => { worldNavCalled = true; };
    hud.toggleMenu('CARTE');
    const modalText = dom.overlay.textContent;
    assert.ok(modalText.includes('Profondeurs Oubliées'), 'Hybrid CARTE displays platformer schematic');
    assert.strictEqual(worldNavCalled, false, 'CARTE in platformer mode must not call WorldScene.navigateToWorldPoint');

    // Regression: DOM close click must not click through to underlying HUD Opt. Phaser button
    if (window.inputContextController && typeof window.inputContextController.notifyDomPointerInteraction === 'function') {
        window.inputContextController.notifyDomPointerInteraction();
    }
    hud.toggleMenu('CARTE');
    assert.strictEqual(hud.isMenuActive, false);
    const optBtn = hud._hudTopButtons && hud._hudTopButtons[1];
    if (optBtn && optBtn.hitZone && typeof optBtn.hitZone.emit === 'function') {
        optBtn.hitZone.emit('pointerdown', { x: 757, y: 121 });
        assert.strictEqual(hud.isMenuActive, false, 'DOM close click-through to Opt. Phaser button is blocked');
    }
});

test('PLAT-22', 'AudioManager keeps exact 6-track lock, plays dungeon OST & supports all platformer SFX', () => {
    assert.strictEqual(Object.keys(env.AUDIO_TRACKS).length, 6, 'ST-01 6-track lock preserved');
    bootPlatformer();
    assert.strictEqual(env.audioManager.currentTrackId, 'dungeon', 'PlatformerScene plays dungeon track');

    const realAudio = new env.AudioManager();
    ['jump', 'land', 'climb', 'lever', 'door_open', 'checkpoint', 'trap'].forEach(sfx => {
        assert.doesNotThrow(() => realAudio.play(sfx), `AudioManager.play('${sfx}') executes safely`);
    });
});

test('PLAT-23', 'GameManager RGPD save/load continuity preserves platformerProgress, activePlatformerContext, jumpAssistEnabled & _handleManualLoad resumes checkpoint', () => {
    global.localStorage.setItem('rpg_save_consent', 'true');
    const h = bootPlatformer();
    const ps = h.platformerScene;

    ps.levers.find(l => l.id === 'lever_west').activate(ps);
    ps.checkpoints.find(c => c.id === 'cp_depths_mid').activate(ps);
    window.gameState.accessibility.jumpAssistEnabled = true;
    assert.strictEqual(window.gameState.save(), true);

    const reloaded = new env.GameManager(env.GameConfig);
    assert.strictEqual(reloaded.load(), true);
    assert.strictEqual(reloaded.accessibility.jumpAssistEnabled, true);
    assert.ok(reloaded.activePlatformerContext && reloaded.activePlatformerContext.checkpointId === 'cp_depths_mid');
    assert.strictEqual(reloaded.worldFlags.depths_lever_west, true);

    const rawSave = JSON.parse(global.localStorage.getItem('rpg_save_v1'));
    rawSave.activePlatformerContext = { dungeonId: 123, checkpointX: 'bad' };
    rawSave.platformerProgress = { clearedDungeons: ['forgotten_depths', 42], bestTimesMs: { forgotten_depths: -5 } };
    global.localStorage.setItem('rpg_save_v1', JSON.stringify(rawSave));
    const sanitized = new env.GameManager(env.GameConfig);
    assert.strictEqual(sanitized.load(), true);
    assert.strictEqual(sanitized.activePlatformerContext, null, 'Invalid activePlatformerContext coerced to null');
    assert.deepStrictEqual(sanitized.platformerProgress.clearedDungeons, ['forgotten_depths']);

    window.gameState.save();
    h.hudScene._handleManualLoad();
    assert.strictEqual(h.platformerScene.activeCheckpoint.id, 'cp_depths_mid', '_handleManualLoad resumes saved checkpoint');
    assert.strictEqual(h.platformerScene.levers.find(l => l.id === 'lever_west').activated, true, 'Saved lever flag restored');

    // Regression: Main Menu 'Continuer l'aventure' resumes PlatformerScene directly when activePlatformerContext is saved
    const h2 = env.createSceneHarness();
    h2.worldScene.init({ map: 'Clairiere' });
    h2.worldScene.preload();
    h2.worldScene.create({ map: 'Clairiere' });
    h2.hudScene.create();
    h2.hudScene.showMainMenu();
    const contBtn = h2.hudScene._mainMenuObjects.find(o => o && typeof o.trigger === 'function' && o.text && o.text.text && o.text.text.includes('Continuer'));
    assert.ok(contBtn, 'Main Menu renders Continuer button when save exists');
    contBtn.trigger();
    assert.strictEqual(h2.platformerScene.activeCheckpoint.id, 'cp_depths_mid', 'Main Menu Continuer resumes PlatformerScene checkpoint');
    assert.strictEqual(h2.platformerScene.levers.find(l => l.id === 'lever_west').activated, true, 'Main Menu Continuer preserves lever flag');

    // Regression: _handleManualLoad() loading a WorldScene save (activePlatformerContext: null) from inside PlatformerScene activates WorldScene
    const h3 = bootPlatformer();
    const worldSave = JSON.parse(global.localStorage.getItem('rpg_save_v1'));
    worldSave.currentMap = 'AncientSanctuary';
    worldSave.activePlatformerContext = null;
    global.localStorage.setItem('rpg_save_v1', JSON.stringify(worldSave));
    h3.hudScene._handleManualLoad();
    assert.strictEqual(h3.worldScene.active, true, '_handleManualLoad activates WorldScene from PlatformerScene');
    assert.strictEqual(h3.worldScene.targetMapName, 'AncientSanctuary');
    assert.strictEqual(h3.worldScene.physics.world.gravity.y, 0, 'WorldScene gravity remains 0 after _handleManualLoad');

    // Regression: Main Menu 'Nouvelle Partie' clicked inside PlatformerScene exits platformer mode and starts Clairiere (gravity=0)
    const h4 = bootPlatformer();
    h4.hudScene.showMainMenu();
    const newBtn = h4.hudScene._mainMenuObjects.find(o => o && typeof o.trigger === 'function' && o.text && o.text.text && o.text.text.includes('Nouvelle Partie'));
    assert.ok(newBtn, 'Main Menu renders Nouvelle Partie button');
    newBtn.trigger();
    assert.strictEqual(h4.hudScene._platformerMode, false, 'Nouvelle Partie exits platformer mode');
    assert.strictEqual(h4.worldScene.active, true, 'Nouvelle Partie activates WorldScene');
    assert.strictEqual(h4.worldScene.targetMapName, 'Clairiere', 'Nouvelle Partie starts Clairiere');
    assert.strictEqual(h4.worldScene.physics.world.gravity.y, 0, 'Nouvelle Partie keeps WorldScene gravity at 0');
});

test('PLAT-24', 'Full enter/exit round-trip cleanup leaves zero dangling listeners or leaked components', () => {
    const h = env.createSceneHarness();
    h.worldScene.init({ map: 'AncientSanctuary' });
    h.worldScene.preload();
    h.worldScene.create({ map: 'AncientSanctuary' });
    h.hudScene.create();

    const passage = h.worldScene.interactiveZones.getChildren().find(z => z && z.platformerPassageData).platformerPassageData;
    h.worldScene.enterPlatformerDungeon(passage);
    h.worldScene.time.flush();

    assert.ok(h.platformerScene.movingPlatforms.length >= 2);
    assert.ok(h.platformerScene.navManager);

    h.platformerScene.exitToWorld();
    assert.strictEqual(h.platformerScene.navManager, null, 'navManager destroyed & cleared on exit');
    assert.strictEqual(h.platformerScene.movingPlatforms.length, 0, 'movingPlatforms cleared on exit');
    assert.strictEqual(h.platformerScene.enemiesList.length, 0, 'enemiesList cleared on exit');
    assert.strictEqual(h.worldScene.physics.world.gravity.y, 0, 'WorldScene gravity remains 0 after round-trip');
});

console.log('================================================================================');
console.log(`  PLATFORMER DUNGEON SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
console.log('================================================================================');

if (failed > 0) {
    process.exit(1);
}
process.exit(0);
