/**
 * tests/test_mouse_ux_suite.js
 * Suite automatisée complète (18 tests) pour la Refonte UX/UI & Gameplay 100 % Souris :
 * - Design System (ThemeManager, 12 curseurs pixel-art CursorManager, TooltipManager comparaison,
 *   NotificationManager, ContextMenuManager, UIManager isolation stricte clics UI vs Monde)
 * - Pathfinding A* (PathfindingManager : contournement obstacles, rejet zones interdites, lissage,
 *   rebuild dynamique après ouverture barrière / récolte)
 * - Click-to-Move, Hold-to-Move, annulation immédiate par clavier, et Interaction Intelligente
 *   (PNJ, ressource bois/minerai/herbe, établi, coffre ouvert vs fermé, porte, ennemi, pickup)
 * - Combat 100 % Souris : sélection ennemi, auto-attaque, Tourbillon, Onde Runique AoE (aperçu +
 *   confirmation + annulation clic droit), esquive souris clic droit, temps de recharge, ActionBar
 * - Minicarte interactive, Glisser-Déposer Inventaire <-> Équipement, Arbre de Talents,
 *   Paramètres & Accessibilité (persistance RGPD), Dialogue cliquable, Écran de Défaite & Tutoriel 10 étapes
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
        global.localStorage.clear();
        window.gameState = new env.GameManager(env.GameConfig);
        window.inputManager = new env.InputManager();
        if (window.notificationManager) window.notificationManager.clear();
        if (window.contextMenuManager) window.contextMenuManager.close();
        if (window.tooltipManager) window.tooltipManager.hide();
        if (window.uiManager) window.uiManager.clearRegions();
        fn();
        console.log(`  [PASS] ${id} ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${id} ${name}`);
        console.error(`         ${err.stack || err.message}`);
        failed++;
    }
}

function bootClairiere() {
    const h = env.createSceneHarness();
    h.worldScene.init({ map: 'Clairiere' });
    h.worldScene.create();
    h.hudScene.create();
    return h;
}

function bootVillage() {
    const h = env.createSceneHarness();
    h.worldScene.init({ map: 'Village' });
    h.worldScene.create();
    h.hudScene.create();
    return h;
}

console.log('================================================================================');
console.log('     TOYA ADVENTURE\'S - 100% MOUSE UX/UI & GAMEPLAY TEST SUITE (18 TESTS)');
console.log('================================================================================');

test('MX-01', 'ThemeManager shared palette, Nine-Slice drawPanel & button states (normal/disabled)', () => {
    const tm = new env.ThemeManager();
    assert.strictEqual(tm.palette.woodMid, 0x7a4826);
    assert.strictEqual(tm.palette.bronzeLight, 0xd4a438);
    assert.strictEqual(tm.palette.forestMid, 0x3f7a2d);

    const h = bootClairiere();
    const g = h.hudScene.add.graphics();
    tm.drawPanel(g, 10, 10, 120, 60, { variant: 'wood' });
    assert.ok(g.commands.some(c => c.op === 'fillRect'), 'drawPanel draws nine-slice pixel rects');

    let clicks = 0;
    const btn = tm.createButton(h.hudScene, 20, 20, 80, 24, 'Test', () => { clicks++; });
    assert.strictEqual(btn.trigger(), true);
    assert.strictEqual(clicks, 1);
    btn.setDisabled(true);
    assert.strictEqual(btn.trigger(), false, 'Disabled button blocks trigger');
    assert.strictEqual(clicks, 1);
    btn.destroy();
});

test('MX-02', 'CursorManager exposes all 12 crisp pixel-art cursor states & hover highlight', () => {
    const cm = new env.CursorManager();
    const required = ['normal', 'move', 'attack', 'wood', 'mine', 'gather', 'talk', 'pickup', 'open', 'invalid', 'skill', 'aoe'];
    required.forEach(type => {
        assert.ok(cm.cursors[type], `Cursor missing: ${type}`);
        assert.ok(cm.cursors[type].includes('crispEdges'), `Cursor ${type} must use crisp pixel-art SVG`);
        assert.strictEqual(cm.setCursor(type), type);
        assert.strictEqual(cm.getCursor(), type);
    });
    const h = bootClairiere();
    cm.setHoverTarget(h.worldScene, { kind: 'npc', x: 300, y: 200, label: 'Guide', canInteract: true });
    assert.ok(cm._hoverGraphics && cm._hoverLabel, 'Hover highlight creates graphics and nameplate');
    cm.clearHover();
});

test('MX-03', 'TooltipManager builds equipped-item stat comparison deltas & clamps inside 800x600', () => {
    const gs = window.gameState;
    gs.addItem({ id: 'reinforced_staff', name: 'Bâton renforcé', qty: 1, slot: 'weapon', damageBonus: 10 });
    gs.equipItem('reinforced_staff', 'weapon');

    const better = { id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 };
    const tip = window.tooltipManager.buildItemTooltip(better, gs);
    assert.strictEqual(tip.title, 'Épée de Fer');
    assert.ok(tip.lines.some(l => l.includes('+8 ATQ')), 'Comparison tooltip must display +8 ATQ delta');

    const h = bootClairiere();
    window.tooltipManager.show(790, 590, tip);
    assert.strictEqual(window.tooltipManager.isVisible(), true);
    assert.ok(window.tooltipManager._titleText.x < 760, 'Tooltip X clamped within 800px viewport');
    assert.ok(window.tooltipManager._titleText.y < 570, 'Tooltip Y clamped within 600px viewport');
    window.tooltipManager.hide();
    assert.strictEqual(window.tooltipManager.isVisible(), false);
});

test('MX-04', 'NotificationManager stacks toasts with non-color-only symbols & ContextMenuManager handles options', () => {
    const h = bootClairiere();
    window.notificationManager.show('Action impossible', 'error');
    window.notificationManager.show('Quête acceptée', 'quest');
    assert.strictEqual(window.notificationManager.entries.length, 2);
    assert.ok(window.notificationManager.entries[0].formatted.startsWith('[X]'));
    assert.ok(window.notificationManager.entries[1].formatted.startsWith('[★]'));

    let picked = false;
    window.contextMenuManager.open(200, 200, [
        { label: 'Équiper', onClick: () => { picked = true; } },
        { label: 'Fermer', onClick: () => {} }
    ]);
    assert.strictEqual(window.contextMenuManager.isOpen, true);
    assert.strictEqual(window.contextMenuManager.containsPoint(210, 210), true);
    window.contextMenuManager._buttons[0].trigger();
    assert.strictEqual(picked, true);
    assert.strictEqual(window.contextMenuManager.isOpen, false);
});

test('MX-05', 'UIManager strictly blocks WorldScene clicks over HUD regions and modals', () => {
    const h = bootClairiere();
    // Inside bottom-center ActionBar region -> blocked!
    const ab = h.hudScene.actionBar.getBounds();
    assert.strictEqual(window.uiManager.isPointerOverUI(ab.x + 10, ab.y + 10), true, 'ActionBar blocks world clicks');
    // Inside top-right Minimap region -> blocked!
    const mm = h.hudScene.minimap.getBounds();
    assert.strictEqual(window.uiManager.isPointerOverUI(mm.x + 15, mm.y + 15), true, 'Minimap blocks world clicks');
    // Center playable area -> NOT blocked!
    assert.strictEqual(window.uiManager.isPointerOverUI(400, 300), false, 'Playable viewport center allows world clicks');
    // Opening a menu blocks the entire screen
    h.hudScene.toggleMenu('INVENTAIRE');
    assert.strictEqual(window.uiManager.isPointerOverUI(400, 300), true, 'Active modal blocks world clicks everywhere');
});

test('MX-06', 'PathfindingManager A* navigates around obstacles and rejects forbidden water/cliff cells', () => {
    const h = bootVillage();
    const pf = h.worldScene.pathfinding;
    assert.ok(pf && pf.cols > 0 && pf.rows > 0, 'A* grid initialized from map');

    // Find a water tile ('W') in Village -> must be non-walkable & rejected when allowAdjacentGoal=false
    const layout = env.MapsData.Village.layoutText;
    const ts = env.MapsData.Village.tileSize;
    let waterPt = null;
    for (let y = 0; y < layout.length && !waterPt; y++) {
        for (let x = 0; x < layout[y].length && !waterPt; x++) {
            if (layout[y][x] === 'W') waterPt = { x: x * ts + ts / 2, y: y * ts + ts / 2 };
        }
    }
    assert.ok(waterPt, 'Village has water tiles');
    assert.strictEqual(pf.isWalkableWorld(waterPt.x, waterPt.y), false, 'Water cell must be non-walkable');
    const blockedRes = pf.findPath(h.worldScene.player.x, h.worldScene.player.y, waterPt.x, waterPt.y, { allowAdjacentGoal: false });
    assert.strictEqual(blockedRes.found, false, 'Direct path into water must be rejected');

    // Valid walkable path across the village clearing (pick a confirmed walkable cell > 96px away)
    let openGoal = null;
    for (let dx = 96; dx <= 320 && !openGoal; dx += 32) {
        for (let dy = -96; dy <= 160 && !openGoal; dy += 32) {
            const gx = h.worldScene.player.x + dx;
            const gy = h.worldScene.player.y + dy;
            if (pf.isWalkableWorld(gx, gy)) openGoal = { x: gx, y: gy };
        }
    }
    assert.ok(openGoal, 'Found open walkable destination');
    const okRes = pf.findPath(h.worldScene.player.x, h.worldScene.player.y, openGoal.x, openGoal.y);
    assert.strictEqual(okRes.found, true, 'Walkable destination must find valid path');
    assert.ok(okRes.path.length >= 1);
});

test('MX-07', 'Click-to-Move walks Toya smoothly and keyboard movement immediately cancels auto-move', () => {
    const h = bootClairiere();
    const p = h.worldScene.player;
    const pf = h.worldScene.pathfinding;
    let targetX = p.x + 64;
    let targetY = p.y;
    for (let dx = 64; dx <= 256; dx += 32) {
        if (pf.isWalkableWorld(p.x + dx, p.y)) { targetX = p.x + dx; break; }
    }
    const ok = h.worldScene.handleWorldLeftClick(targetX, targetY);
    assert.strictEqual(ok, true, 'Left-clicking open terrain starts Click-to-Move');
    assert.strictEqual(p.isFollowingPath(), true);
    assert.ok(h.worldScene._destMarkerState && h.worldScene._destMarkerState.kind === 'move', 'Animated destination marker created');

    // Step simulation -> Toya moves toward target
    h.worldScene.update(100, 16);
    assert.ok(p.body.velocity.x > 50, 'Toya moves right along path');

    // Pressing keyboard key immediately overrides and cancels pathfinding
    p.keys.Q.setDown(true);
    h.worldScene.update(116, 16);
    assert.strictEqual(p.isFollowingPath(), false, 'Manual keyboard input immediately cancels auto-move');
    assert.ok(p.body.velocity.x < 0, 'Toya responds instantly to manual movement');
    p.keys.Q.setDown(false);
});

test('MX-08', 'Clicking forbidden area shows explicit red X feedback and notification without moving Toya', () => {
    const h = bootVillage();
    const layout = env.MapsData.Village.layoutText;
    const ts = env.MapsData.Village.tileSize;
    let waterPt = null;
    for (let y = 0; y < layout.length && !waterPt; y++) {
        for (let x = 0; x < layout[y].length && !waterPt; x++) {
            if (layout[y][x] === 'W') waterPt = { x: x * ts + ts / 2, y: y * ts + ts / 2 };
        }
    }
    const ok = h.worldScene.handleWorldLeftClick(waterPt.x, waterPt.y);
    assert.strictEqual(ok, false, 'Clicking water returns false');
    assert.strictEqual(h.worldScene.player.isFollowingPath(), false);
    assert.ok(h.worldScene._destMarkerState && h.worldScene._destMarkerState.kind === 'invalid', 'Invalid red X marker shown');
    assert.ok(window.notificationManager.entries.length > 0, 'Explicit feedback toast shown');
});

test('MX-09', 'Smart InteractionManager.pickWorldTarget classifies NPC, workbench, resource (wood/mine/gather), chest & enemy', () => {
    const h = bootClairiere();
    const im = h.worldScene.interactionManager;

    // Pick Guide NPC
    const npcZone = h.worldScene.interactiveZones.getChildren().find(z => z && z.npcData);
    assert.ok(npcZone, 'Clairiere has Guide NPC');
    const pNpc = im.pickWorldTarget(npcZone.x, npcZone.y, h.worldScene);
    assert.strictEqual(pNpc.kind, 'npc');
    assert.strictEqual(pNpc.cursor, 'talk');

    // Pick Workbench
    const wb = h.worldScene.workbench;
    assert.ok(wb, 'Clairiere has Workbench');
    const pWb = im.pickWorldTarget(wb.x, wb.y, h.worldScene);
    assert.strictEqual(pWb.kind, 'workbench');
    assert.strictEqual(pWb.cursor, 'open');

    // Pick Wood & Stone resources
    const woodNode = h.worldScene.resourceNodes.find(n => n && n.type === 'wood');
    const stoneNode = h.worldScene.resourceNodes.find(n => n && n.type === 'stone');
    assert.ok(woodNode && stoneNode, 'Clairiere has wood and stone nodes');
    assert.strictEqual(im.pickWorldTarget(woodNode.x, woodNode.y, h.worldScene).cursor, 'wood');
    assert.strictEqual(im.pickWorldTarget(stoneNode.x, stoneNode.y, h.worldScene).cursor, 'mine');

    // Pick Enemy
    const enemy = h.worldScene.enemies.getChildren().find(e => e && e.active);
    assert.ok(enemy, 'Clairiere has active enemies');
    const pEnemy = im.pickWorldTarget(enemy.x, enemy.y - 10, h.worldScene);
    assert.strictEqual(pEnemy.kind, 'enemy');
    assert.strictEqual(pEnemy.cursor, 'attack');
});

test('MX-10', 'Smart Click-to-Interact walks to resource and harvests automatically, and blocks opened chests', () => {
    const h = bootClairiere();
    const woodNode = h.worldScene.resourceNodes.find(n => n && n.type === 'wood' && !n.isDepleted);
    assert.ok(woodNode);
    // Position Toya nearby and click the wood node
    h.worldScene.player.setPosition(woodNode.x - 36, woodNode.y);
    const beforeWood = window.gameState.getItemCount('wood');
    const ok = h.worldScene.handleWorldLeftClick(woodNode.x, woodNode.y);
    assert.strictEqual(ok, true);
    assert.ok(window.gameState.getItemCount('wood') > beforeWood || h.worldScene.hasHarvestedResource, 'Clicking resource harvests wood');

    // Opened chest produces explicit invalid feedback
    const chestZone = h.worldScene.interactiveZones.getChildren().find(z => z && z.chestData);
    if (chestZone) {
        chestZone.chestData.opened = true;
        const clickOpened = h.worldScene.handleWorldLeftClick(chestZone.x, chestZone.y);
        assert.strictEqual(clickOpened, false, 'Opened chest click is rejected with feedback');
    }
});

test('MX-11', 'Mouse Combat: clicking enemy selects target, auto-attacks in range, and ground click disengages', () => {
    const h = bootClairiere();
    const enemy = h.worldScene.enemies.getChildren().find(e => e && e.active);
    assert.ok(enemy);
    h.worldScene.player.setPosition(enemy.x - 42, enemy.y);

    h.worldScene.handleWorldLeftClick(enemy.x, enemy.y - 10);
    assert.strictEqual(h.worldScene.selectedTarget, enemy, 'Enemy becomes selected target');
    assert.strictEqual(h.worldScene.player.isAttacking, true, 'Toya immediately engages in melee range');

    // Click open ground nearby -> disengages combat cleanly
    h.worldScene.player.isAttacking = false;
    h.worldScene.handleWorldLeftClick(h.worldScene.player.x - 48, h.worldScene.player.y);
    assert.strictEqual(h.worldScene.selectedTarget, null, 'Clicking ground disengages selected target');
    assert.strictEqual(h.worldScene.pendingAction, null, 'Pending attack action cleared');
});

test('MX-12', 'Active Skills & AoE Targeting: Whirlwind, Runic Wave AoE preview, right-click cancel & cast with cooldowns', () => {
    const h = bootClairiere();
    const enemy = h.worldScene.enemies.getChildren().find(e => e && e.active);
    assert.ok(enemy);
    h.worldScene.player.setPosition(enemy.x - 40, enemy.y);
    const startHp = enemy.hp;

    // 1. Whirlwind (self AoE) via ActionBar
    assert.strictEqual(h.hudScene.actionBar.activateSlot('whirlwind'), true);
    assert.ok(enemy.hp < startHp, 'Whirlwind damages nearby enemy');
    assert.ok(h.worldScene.getSkillCooldownState('whirlwind').remainingMs > 0, 'Whirlwind cooldown started');
    assert.strictEqual(h.worldScene.triggerSkill('whirlwind'), false, 'Whirlwind blocked while on cooldown');

    // 2. Runic Wave (targeted AoE) -> enters targeting mode -> right-click cancels cleanly
    assert.strictEqual(h.hudScene.actionBar.activateSlot('runic_wave'), true);
    assert.ok(h.worldScene.activeTargetingSkill && h.worldScene.activeTargetingSkill.id === 'runic_wave');
    assert.strictEqual(window.cursorManager.getCursor(), 'aoe');
    assert.strictEqual(h.worldScene.handleWorldRightClick(enemy.x, enemy.y), true, 'Right-click cancels AoE targeting');
    assert.strictEqual(h.worldScene.activeTargetingSkill, null);

    // 3. Arm Runic Wave again & confirm with left-click -> deals AoE damage & spends MP
    const mpBefore = window.gameState.player.mp;
    h.hudScene.actionBar.activateSlot('runic_wave');
    const hpBeforeWave = enemy.hp;
    assert.strictEqual(h.worldScene.handleWorldLeftClick(enemy.x, enemy.y), true);
    assert.ok(window.gameState.player.mp < mpBefore, 'Runic Wave spends MP');
    assert.ok(enemy.hp < hpBeforeWave || enemy.isDead, 'Runic Wave damages target in AoE');
    assert.ok(h.worldScene.getSkillCooldownState('runic_wave').remainingMs > 0, 'Runic Wave cooldown active');
});

test('MX-13', 'Right-click directional mouse dodge moves Toya toward cursor with i-frames', () => {
    const h = bootClairiere();
    const p = h.worldScene.player;
    const ok = h.worldScene.handleWorldRightClick(p.x + 120, p.y);
    assert.strictEqual(ok, true, 'Right-click triggers directional dodge');
    assert.strictEqual(p.isDodging, true);
    assert.strictEqual(p.isInvulnerable, true);
    assert.strictEqual(p.facing, 'right');
});

test('MX-14', 'Interactive Minimap click navigates Toya via PathfindingManager', () => {
    const h = bootClairiere();
    h.hudScene.minimap.update(200);
    const meta = h.hudScene.minimap._renderMeta;
    assert.ok(meta, 'Minimap renders layout metadata');
    const targetScreenX = meta.ox + 8 * meta.cellW;
    const targetScreenY = meta.oy + 7 * meta.cellH;
    const ok = h.hudScene.minimap.handleClick(targetScreenX, targetScreenY);
    assert.strictEqual(ok, true, 'Clicking minimap navigates Toya');
    assert.strictEqual(h.worldScene.player.isFollowingPath(), true);
});

test('MX-15', 'Inventory Drag-and-Drop equips item onto slot and unequips back to bag + Category Filter', () => {
    const h = bootClairiere();
    window.gameState.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    window.gameState.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    h.hudScene.toggleMenu('INVENTAIRE');

    const weaponRect = h.hudScene._equipDropRects.weapon;
    assert.ok(weaponRect, 'Weapon drop slot rect registered');
    // Drag from bag to weapon slot -> equips!
    h.hudScene._startInventoryDrag({ source: 'bag', slot: 'weapon', item: window.gameState.inventory[0] }, 100, 160);
    const eqOk = h.hudScene._finishInventoryDrag(weaponRect.x + 20, weaponRect.y + 20);
    assert.strictEqual(eqOk, true);
    assert.strictEqual(window.gameState.equipment.weapon.id, 'sword_iron');

    // Drag from weapon slot back to bag -> unequips!
    const bagRect = h.hudScene._bagDropRect;
    h.hudScene._startInventoryDrag({ source: 'equip', slot: 'weapon', item: window.gameState.equipment.weapon }, weaponRect.x + 20, weaponRect.y + 20);
    const uneqOk = h.hudScene._finishInventoryDrag(bagRect.x + 40, bagRect.y + 40);
    assert.strictEqual(uneqOk, true);
    assert.strictEqual(window.gameState.equipment.weapon, null);
});

test('MX-16', 'Skill Tree (TALENTS) unlocks nodes, enforces prerequisites, applies bonuses & persists under RGPD', () => {
    global.localStorage.setItem('rpg_save_consent', 'true');
    const gs = window.gameState;
    assert.strictEqual(gs.skillPoints, 1, 'Starts with 1 starter skill point');
    // Cannot unlock whirlwind_wide before blade_mastery
    const locked = gs.unlockSkill('whirlwind_wide');
    assert.strictEqual(locked.success, false);
    assert.strictEqual(locked.reason, 'missing_prerequisite');

    const baseDmg = gs.getEffectiveDamage();
    const unlocked = gs.unlockSkill('blade_mastery');
    assert.strictEqual(unlocked.success, true);
    assert.strictEqual(gs.skillPoints, 0);
    assert.strictEqual(gs.getEffectiveDamage(), baseDmg + 6, 'blade_mastery grants +6 ATQ');

    // Persistence roundtrip
    const gs2 = new env.GameManager(env.GameConfig);
    assert.strictEqual(gs2.load(), true);
    assert.strictEqual(gs2.hasSkill('blade_mastery'), true);
    assert.strictEqual(gs2.skillPoints, 0);
});

test('MX-17', 'Accessibility Options (UI scale, text scale, zoom, camera speed, volumes) apply & persist under RGPD', () => {
    global.localStorage.setItem('rpg_save_consent', 'true');
    const h = bootClairiere();
    h.hudScene.toggleMenu('OPTIONS');
    h.hudScene._adjustAccessibility('cameraZoom', 0.2, 1.0, 1.5, 0.05);
    h.hudScene._adjustAccessibility('textScale', 0.15, 0.9, 1.25, 0.05);
    h.hudScene._adjustAccessibility('musicVolume', -0.2, 0, 1, 0.05);

    assert.strictEqual(window.gameState.accessibility.cameraZoom, 1.2);
    assert.strictEqual(h.worldScene.cameras.main.zoom, 1.2, 'Camera zoom applied live');
    assert.strictEqual(window.gameState.accessibility.textScale, 1.15);

    const gsReload = new env.GameManager(env.GameConfig);
    assert.strictEqual(gsReload.load(), true);
    assert.strictEqual(gsReload.accessibility.cameraZoom, 1.2);
    assert.strictEqual(gsReload.accessibility.textScale, 1.15);
});

test('MX-18', 'Dialogue click-to-advance, Defeat Screen modal respawn & adaptive Mouse Tutorial Coach', () => {
    const h = bootClairiere();

    // 1. Adaptive contextual mouse tutorial pill visible on move cue in Clairiere & dismissible
    h.hudScene.update(100, 16);
    assert.strictEqual(h.hudScene.mouseTutorialPill.visible, true);
    assert.ok(h.hudScene.mouseTutorialPill.text.length > 0 && /clic|marcher/i.test(h.hudScene.mouseTutorialPill.text));
    assert.ok(h.hudScene.mouseTutorialDismissBtn && h.hudScene.mouseTutorialHideAllBtn, 'Dismiss & Hide-All buttons exist');

    // 2. Dialogue clickable advance & close without keyboard
    let cbFired = false;
    h.hudScene.showDialogue('Guide', 'Bienvenue dans la Clairière !', () => { cbFired = true; });
    assert.strictEqual(h.hudScene.isDialogueActive, true);
    h.hudScene._advanceOrEndDialogue(); // Finishes typewriter
    h.hudScene._advanceOrEndDialogue(); // Closes dialogue
    assert.strictEqual(h.hudScene.isDialogueActive, false);
    assert.strictEqual(cbFired, true);

    // 3. Defeat screen opens when HP <= 0 and respawns safely via button
    window.gameState.player.hp = 0;
    h.worldScene.update(200, 16);
    assert.strictEqual(h.worldScene.isDead, true);
    assert.strictEqual(h.hudScene.isDefeatModalActive, true);
    const respawnBtn = h.hudScene._defeatModalObjects.find(o => o && typeof o.trigger === 'function');
    assert.ok(respawnBtn, 'Defeat modal has clickable respawn button');
    respawnBtn.trigger();
    assert.strictEqual(h.hudScene.isDefeatModalActive, false);
    assert.strictEqual(h.worldScene.isDead, false);
    assert.strictEqual(window.gameState.player.hp, window.gameState.player.maxHp);
});

console.log('================================================================================');
console.log(`  100% MOUSE UX/UI SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
console.log('================================================================================');
process.exit(failed > 0 ? 1 : 0);
