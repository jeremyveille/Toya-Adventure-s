/**
 * tests/test_hybrid_ui_suite.js
 * Suite automatisée d'acceptation & d'intégration (15 tests : HU-00..HU-09B)
 * pour l'architecture hybride Phaser (monde/pixel-art) + HTML/CSS DOM (interfaces complexes) :
 * - HU-00 : Garde-fous dépôt (collection.webp, HUDScene sans JustDown, localStorage sans "toya", zéro ESM, zéro draggable="true")
 * - HU-01 : Montage #ui-overlay dans #game-container, canvas 800x600 / pixel-art, --ui-scale / --text-scale / reduced-motion
 * - HU-02 : Synchronisation HUDScene.toggleMenu <-> HybridUIManager, piège & restauration du focus, Échap/[X], annonces ARIA
 * - HU-03 : InventoryController — filtres par catégorie, recherche, double-clic (consommer, équiper, déséquiper, sync)
 * - HU-04 : InventoryController — glisser-déposer Pointer Events (index réel sous filtre, reorder splice, equip/swap/mismatch, dropItem)
 * - HU-05 : CraftingController — aperçu, deltas vs équipé, ingrédients [✓]/[!], scroll/filtre, openWorkbench highlight, lots 1/5/10 atomiques
 * - HU-06 : TooltipController — survol & focusin, comparaison d'équipement, phaserToViewport, bornage viewport & sync TooltipManager
 * - HU-07 : ContextMenuController — menus inventaire/équipement/craft (×1/×5/×10), navigation clavier, clic extérieur & sync ContextMenuManager
 * - HU-08 : InputContextController — arbitrage strict clics DOM vs WorldScene/CARTE, capture clavier & KeyboardPlugin, menu contextuel monde vs esquive
 * - HU-09 : Vues secondaires (QUETES, TALENTS, PERSONNAGE, CARTE, OPTIONS, SHOP, PAUSE) fonctionnelles dans le shell DOM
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
        env.unmountHybridDOM();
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

        fn();
        console.log(`  [PASS] ${id} ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${id} ${name}`);
        console.error(`         ${err.stack || err.message}`);
        failed++;
    } finally {
        env.unmountHybridDOM();
    }
}

function bootClairiereHybrid() {
    const dom = env.mountHybridDOM();
    const h = env.createSceneHarness();
    h.worldScene.init({ map: 'Clairiere' });
    h.worldScene.create();
    h.hudScene.create();
    return Object.assign(h, dom);
}

function getCenter(el) {
    assert.ok(el, 'Expected DOM element for rect lookup');
    const r = el.getBoundingClientRect();
    return {
        x: Math.round(r.left + r.width / 2),
        y: Math.round(r.top + r.height / 2)
    };
}

function pointerDragElementToElement(srcEl, dstEl) {
    const start = getCenter(srcEl);
    const end = getCenter(dstEl);
    srcEl.dispatchEvent({
        type: 'pointerdown',
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: start.x,
        clientY: start.y
    });
    window.dispatchEvent({
        type: 'pointermove',
        clientX: start.x + 12,
        clientY: start.y + 8
    });
    window.dispatchEvent({
        type: 'pointermove',
        clientX: end.x,
        clientY: end.y
    });
    window.dispatchEvent({
        type: 'pointerup',
        button: 0,
        clientX: end.x,
        clientY: end.y
    });
}

console.log('================================================================================');
console.log('       TOYA ADVENTURE\'S - HYBRID PHASER / HTML-CSS UI TEST SUITE (15 TESTS)');
console.log('================================================================================');

test('HU-00', 'Repository guardrails: asset lock, no JustDown in HUDScene, no "toya" storage key, no ESM/draggable', () => {
    // 1. collection.webp exact byte size lock
    const collStat = fs.statSync(path.join(rootDir, 'assets/collection.webp'));
    assert.strictEqual(collStat.size, 1422058, 'assets/collection.webp size must stay 1,422,058 bytes');

    // 2. HUDScene must never use Phaser.Input.Keyboard.JustDown directly
    const hudSrc = fs.readFileSync(path.join(rootDir, 'src/scenes/HUDScene.js'), 'utf8');
    assert.strictEqual(/Phaser\.Input\.Keyboard\.JustDown/.test(hudSrc), false, 'HUDScene.js must not call Phaser.Input.Keyboard.JustDown');

    // 3. index.html contains #game-container > #ui-overlay, hybrid-ui.css, and DOM scripts before main.js
    const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('href="src/ui/dom/hybrid-ui.css"'), 'index.html loads hybrid-ui.css');
    assert.ok(/willReadFrequently:\s*true[\s\S]*phaser@3\.55\.2\/dist\/phaser\.min\.js/.test(indexHtml), 'Canvas2D willReadFrequently shim is loaded before Phaser 3.55.2');
    assert.ok(/id="game-container"[\s\S]*id="ui-overlay"/.test(indexHtml), '#ui-overlay mounted inside #game-container');
    assert.ok(/image-rendering:\s*pixelated/.test(indexHtml), 'canvas retains image-rendering: pixelated');
    assert.ok(/aspect-ratio:\s*4\s*\/\s*3/.test(indexHtml), 'canvas retains 4 / 3 aspect ratio');

    const mainPos = indexHtml.indexOf('src="main.js"');
    assert.ok(mainPos > 0, 'index.html loads main.js');
    const domScripts = [
        'src/ui/dom/HybridUIManager.js',
        'src/ui/dom/TooltipController.js',
        'src/ui/dom/ContextMenuController.js',
        'src/ui/dom/InventoryController.js',
        'src/ui/dom/CraftingController.js',
        'src/ui/dom/InputContextController.js'
    ];
    domScripts.forEach((scriptPath) => {
        const pos = indexHtml.indexOf(scriptPath);
        assert.ok(pos > 0 && pos < mainPos, `${scriptPath} must be loaded before src/main.js`);
        const src = fs.readFileSync(path.join(rootDir, scriptPath), 'utf8');
        assert.strictEqual(/^\s*(import|export)\s+/m.test(src), false, `${scriptPath} must not use ESM import/export`);
    });

    // 4. InventoryController uses Pointer Events only (no native HTML5 draggable="true")
    const invSrc = fs.readFileSync(path.join(rootDir, 'src/ui/dom/InventoryController.js'), 'utf8');
    assert.strictEqual(/draggable\s*=\s*true/.test(invSrc), false, 'InventoryController must not use draggable=true');
    assert.strictEqual(/setAttribute\s*\(\s*['"]draggable['"]\s*,\s*['"]true['"]/.test(invSrc), false, 'InventoryController must not set draggable="true"');

    // 5. localStorage keys never contain "toya"
    global.localStorage.setItem('rpg_save_consent', 'true');
    const h = bootClairiereHybrid();
    h.hudScene.toggleMenu('OPTIONS');
    h.hudScene._adjustAccessibility('uiScale', 0.1, 0.85, 1.2, 0.05);
    window.gameState.save();
    Object.keys(global.localStorage._data).forEach((k) => {
        assert.strictEqual(k.toLowerCase().includes('toya'), false, `Forbidden localStorage key containing "toya": ${k}`);
    });
});

test('HU-01', 'DOM overlay mounts in #game-container, preserves 800x600 pixel-art canvas & syncs CSS accessibility vars', () => {
    // Headless default: #ui-overlay not mounted -> legacy tests unaffected
    assert.strictEqual(window.hybridUI.isActive(), false, 'HybridUIManager inactive before mountHybridDOM');

    const { gameContainer, canvas, overlay } = env.mountHybridDOM();
    assert.strictEqual(window.hybridUI.isActive(), true, 'HybridUIManager active after mount');
    assert.strictEqual(overlay.parentNode, gameContainer, '#ui-overlay lives inside #game-container');
    assert.strictEqual(canvas.width, 800, 'Canvas width preserved at 800');
    assert.strictEqual(canvas.height, 600, 'Canvas height preserved at 600');
    assert.strictEqual(canvas.style.imageRendering, 'pixelated');
    assert.strictEqual(canvas.style.aspectRatio, '4 / 3');
    assert.strictEqual(overlay.style.pointerEvents, 'none', '#ui-overlay passes clicks through when modal closed');

    // Apply & clamp accessibility CSS variables + body.reduced-motion
    window.hybridUI.applyAccessibility({ uiScale: 1.15, textScale: 1.2, reducedMotion: true });
    assert.strictEqual(overlay.style.getPropertyValue('--ui-scale'), '1.15');
    assert.strictEqual(overlay.style.getPropertyValue('--text-scale'), '1.2');
    assert.strictEqual(document.body.classList.contains('reduced-motion'), true);

    window.hybridUI.applyAccessibility({ uiScale: 0.4, textScale: 2.5, reducedMotion: false });
    assert.strictEqual(overlay.style.getPropertyValue('--ui-scale'), '0.85', 'uiScale clamped at min 0.85');
    assert.strictEqual(overlay.style.getPropertyValue('--text-scale'), '1.25', 'textScale clamped at max 1.25');
    assert.strictEqual(document.body.classList.contains('reduced-motion'), false);

    // CSS safeguards: responsive mobile query, reduced motion & zero transform:scale on modal
    const cssSrc = fs.readFileSync(path.join(rootDir, 'src/ui/dom/hybrid-ui.css'), 'utf8');
    assert.ok(/@media\s*\(max-width:\s*680px\)/.test(cssSrc), 'Responsive mobile breakpoint present in hybrid-ui.css');
    assert.ok(/prefers-reduced-motion:\s*reduce/.test(cssSrc), 'prefers-reduced-motion rule present');
    assert.strictEqual(/\.hybrid-modal[\s\S]{0,400}transform:\s*scale\(/m.test(cssSrc), false, 'Modal never uses transform:scale()');
});

test('HU-02', 'HUDScene.toggleMenu <-> HybridUIManager sync, focus trap, Escape/[X] close & ARIA announcements', () => {
    const h = bootClairiereHybrid();

    // External focus target to verify focus restoration on close
    const externalBtn = document.createElement('button');
    externalBtn.id = 'external-focus-anchor';
    externalBtn.textContent = 'Focus Anchor';
    document.body.appendChild(externalBtn);
    externalBtn.focus();
    assert.strictEqual(document.activeElement, externalBtn);

    // Open INVENTAIRE via HUDScene -> mounts DOM shell, hides Phaser modal visuals, preserves state fields
    h.hudScene.toggleMenu('INVENTAIRE');
    assert.strictEqual(h.hudScene.isMenuActive, true);
    assert.strictEqual(h.hudScene.activeMenuType, 'INVENTAIRE');
    assert.strictEqual(h.hudScene.menuGroup.getChildren().every(c => c.visible === false), true, 'Canvas modal visuals stay hidden when hybrid DOM is active');
    assert.strictEqual(h.worldScene.isPaused, true, 'WorldScene paused while modal is open');
    assert.strictEqual(window.hybridUI.isOpen(), true);
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'INVENTAIRE');
    assert.ok(env.announceLogs.some(m => /inventaire/i.test(m)), 'Opening menu announces via window.announce');

    const modal = document.querySelector('.hybrid-modal');
    assert.ok(modal, 'Modal element rendered');
    assert.strictEqual(modal.getAttribute('role'), 'dialog');
    assert.strictEqual(modal.getAttribute('aria-modal'), 'true');

    // Tab switching via DOM tab button updates both HybridUIManager & HUDScene
    const craftTab = document.querySelector('.hybrid-tab[data-tab-id="CRAFTING"]');
    assert.ok(craftTab, 'CRAFTING tab rendered');
    craftTab.click();
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'CRAFTING');
    assert.strictEqual(h.hudScene.activeMenuType, 'CRAFTING');

    // Focus trap (Tab wraps last->first, Shift+Tab wraps first->last)
    const focusables = window.hybridUI._getFocusableElements();
    assert.ok(focusables.length >= 3, 'Modal has multiple focusable controls');
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    last.focus();
    document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: false });
    assert.strictEqual(document.activeElement, first, 'Tab at last focusable wraps to first');
    document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: true });
    assert.strictEqual(document.activeElement, last, 'Shift+Tab at first focusable wraps to last');

    // Close via Escape -> closes DOM, resumes WorldScene, restores focus, announces close
    document.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.strictEqual(window.hybridUI.isOpen(), false);
    assert.strictEqual(h.hudScene.isMenuActive, false);
    assert.strictEqual(h.worldScene.isPaused, false);
    assert.strictEqual(document.activeElement, externalBtn, 'Focus restored to previouslyFocusedElement');
    assert.strictEqual(window.uiManager.wasClickConsumed(), true, 'Closing menu consumes pointer click');
    assert.ok(env.announceLogs.some(m => /fermé/i.test(m)));

    // Open again & close via DOM [X] button (verify focus is released BEFORE aria-hidden="true")
    h.hudScene.toggleMenu('QUETES');
    assert.strictEqual(window.hybridUI.isOpen(), true);
    const closeBtn = document.querySelector('.hybrid-close-btn');
    const backdrop = document.querySelector('.hybrid-modal-backdrop');
    assert.ok(closeBtn && backdrop);
    closeBtn.focus();
    let focusInsideAtAriaHidden = false;
    const origSetAttr = backdrop.setAttribute.bind(backdrop);
    backdrop.setAttribute = function(k, v) {
        if (k === 'aria-hidden' && v === 'true') {
            const act = document.activeElement;
            if (act && (act === backdrop || backdrop.contains(act))) {
                focusInsideAtAriaHidden = true;
            }
        }
        return origSetAttr(k, v);
    };
    closeBtn.click();
    backdrop.setAttribute = origSetAttr;
    assert.strictEqual(focusInsideAtAriaHidden, false, 'Focus must be released before setting aria-hidden="true" on modal backdrop');
    assert.strictEqual(backdrop.inert, true, 'Closed modal backdrop is marked inert');
    assert.strictEqual(window.hybridUI.isOpen(), false);
    assert.strictEqual(h.hudScene.isMenuActive, false);
    assert.strictEqual(h.worldScene.isPaused, false);

    if (externalBtn.parentNode) externalBtn.parentNode.removeChild(externalBtn);
});

test('HU-03A', 'InventoryController category filters, search query & real gameState.inventory index preservation', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.addItem({ id: 'wood', name: 'Bois', qty: 4 });
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 3 });
    gs.addItem({ id: 'potion', name: 'Potion de Soin', qty: 2 });
    gs.addItem({ id: 'food_stew', name: 'Ragoût du Voyageur', qty: 1 });
    gs.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    gs.addItem({ id: 'pickaxe_miner', name: 'Pioche de Mineur', qty: 1, slot: 'tool', harvestBonus: 1 });

    h.hudScene.toggleMenu('INVENTAIRE');

    let cells = document.querySelectorAll('.hybrid-inv-cell');
    assert.strictEqual(cells.length, 6, 'All 6 items displayed initially');
    assert.strictEqual(cells[4].getAttribute('data-bag-index'), '4');
    assert.strictEqual(cells[4].draggable, false, 'Cells never set draggable=true');

    // Category filter: Équip. -> preserves REAL indices 4 and 5 (not 0 and 1)
    document.querySelector('.hybrid-btn-filter[data-filter="equip"]').click();
    cells = document.querySelectorAll('.hybrid-inv-cell');
    assert.strictEqual(cells.length, 2, 'Only 2 equippable items visible under Équip. filter');
    assert.strictEqual(cells[0].getAttribute('data-item-id'), 'sword_iron');
    assert.strictEqual(cells[0].getAttribute('data-bag-index'), '4', 'Real inventory index preserved under filter');
    assert.strictEqual(cells[1].getAttribute('data-item-id'), 'pickaxe_miner');
    assert.strictEqual(cells[1].getAttribute('data-bag-index'), '5', 'Real inventory index preserved under filter');

    // Category filter: Soin -> real indices 2 and 3
    document.querySelector('.hybrid-btn-filter[data-filter="consumable"]').click();
    cells = document.querySelectorAll('.hybrid-inv-cell');
    assert.strictEqual(cells.length, 2);
    assert.strictEqual(cells[0].getAttribute('data-bag-index'), '2');
    assert.strictEqual(cells[1].getAttribute('data-bag-index'), '3');

    // Reset to Tout + text search
    document.querySelector('.hybrid-btn-filter[data-filter="all"]').click();
    const search = document.getElementById('hybrid-inv-search');
    assert.ok(search);
    search.value = 'fer';
    search.dispatchEvent({ type: 'input', target: search });
    cells = document.querySelectorAll('.hybrid-inv-cell');
    assert.strictEqual(cells.length, 1);
    assert.strictEqual(cells[0].getAttribute('data-item-id'), 'sword_iron');
    assert.strictEqual(cells[0].getAttribute('data-bag-index'), '4', 'Real index preserved during text search');

    // Empty search result
    search.value = 'zzzz_introuvable';
    search.dispatchEvent({ type: 'input', target: search });
    assert.strictEqual(document.querySelectorAll('.hybrid-inv-cell').length, 0);
    assert.ok(document.querySelector('.hybrid-empty-state'));
});

test('HU-03B', 'InventoryController double-click consumes potion/stew, equips/unequips gear & syncs layers/dirty flags', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.player.hp = 40;
    gs.player.stamina = 30;
    gs.addItem({ id: 'potion', name: 'Potion de Soin', qty: 1 });
    gs.addItem({ id: 'food_stew', name: 'Ragoût du Voyageur', qty: 1 });
    gs.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    gs.addItem({ id: 'pickaxe_miner', name: 'Pioche de Mineur', qty: 1, slot: 'tool', harvestBonus: 1 });

    let syncCalls = 0;
    const origSync = h.worldScene.player.syncEquipmentLayers.bind(h.worldScene.player);
    h.worldScene.player.syncEquipmentLayers = () => {
        syncCalls++;
        return origSync();
    };

    h.hudScene.toggleMenu('INVENTAIRE');
    h.hudScene._hudDirty = false;
    h.hudScene._objectiveDirty = false;

    // 1. Double-click potion -> +30 HP (40 -> 70)
    document.querySelector('.hybrid-inv-cell[data-item-id="potion"]').dispatchEvent({ type: 'dblclick', bubbles: true });
    assert.strictEqual(gs.player.hp, 70);
    assert.strictEqual(gs.getItemCount('potion'), 0);
    assert.strictEqual(h.hudScene._hudDirty, true);
    assert.strictEqual(h.hudScene._objectiveDirty, true);

    // 2. Double-click food_stew -> +50 HP (70 -> 100 capped) & +50 stamina (30 -> 80)
    document.querySelector('.hybrid-inv-cell[data-item-id="food_stew"]').dispatchEvent({ type: 'dblclick', bubbles: true });
    assert.strictEqual(gs.player.hp, 100);
    assert.strictEqual(gs.player.stamina, 80);
    assert.strictEqual(gs.getItemCount('food_stew'), 0);

    // 3. Double-click sword_iron -> equips weapon, reveals attack, calls syncEquipmentLayers
    document.querySelector('.hybrid-inv-cell[data-item-id="sword_iron"]').dispatchEvent({ type: 'dblclick', bubbles: true });
    assert.strictEqual(gs.equipment.weapon.id, 'sword_iron');
    assert.strictEqual(gs.tutorialState.attackRevealed, true);
    assert.ok(syncCalls >= 1, 'syncEquipmentLayers called on equip');
    assert.strictEqual(gs.getEffectiveDamage(), 38);

    // 4. Double-click pickaxe_miner -> equips tool
    document.querySelector('.hybrid-inv-cell[data-item-id="pickaxe_miner"]').dispatchEvent({ type: 'dblclick', bubbles: true });
    assert.strictEqual(gs.equipment.tool.id, 'pickaxe_miner');

    // 5. Double-click occupied equip slot -> unequips weapon back to bag
    const prevSyncCalls = syncCalls;
    h.hudScene._hudDirty = false;
    h.hudScene._objectiveDirty = false;
    document.querySelector('.hybrid-equip-slot[data-equip-slot="weapon"]').dispatchEvent({ type: 'dblclick', bubbles: true });
    assert.strictEqual(gs.equipment.weapon, null);
    assert.strictEqual(gs.getItemCount('sword_iron'), 1);
    assert.ok(syncCalls > prevSyncCalls, 'syncEquipmentLayers called on unequip');
    assert.strictEqual(h.hudScene._hudDirty, true);
    assert.strictEqual(h.hudScene._objectiveDirty, true);
});

test('HU-04A', 'InventoryController Pointer Events DnD: reorderInventory under filter, bag->equip & mismatch rejection', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    gs.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    gs.addItem({ id: 'armor_leather', name: 'Armure de Cuir', qty: 1, slot: 'armor', defenseBonus: 5 });
    gs.addItem({ id: 'potion', name: 'Potion de Soin', qty: 2 });

    h.hudScene.toggleMenu('INVENTAIRE');

    // Assert zero draggable="true" elements anywhere inside #ui-overlay
    const overlay = document.getElementById('ui-overlay');
    const allEls = overlay.querySelectorAll('*');
    allEls.forEach((el) => {
        assert.notStrictEqual(el.draggable, true, 'No element inside #ui-overlay may have draggable=true');
        assert.notStrictEqual(el.getAttribute('draggable'), 'true');
    });

    // 1. Bag -> Bag real pointerdown -> pointermove -> pointerup reorder (3 -> 0) + .is-dragging / .is-drag-over lifecycle
    const potionCell = document.querySelector('.hybrid-inv-cell[data-item-id="potion"]');
    const woodCell = document.querySelector('.hybrid-inv-cell[data-item-id="wood"]');
    const pStart = getCenter(potionCell);
    const pEnd = getCenter(woodCell);
    potionCell.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, clientX: pStart.x, clientY: pStart.y });
    window.dispatchEvent({ type: 'pointermove', clientX: pStart.x + 12, clientY: pStart.y + 8 });
    assert.strictEqual(potionCell.classList.contains('is-dragging'), true, 'Dragged cell receives .is-dragging');
    window.dispatchEvent({ type: 'pointermove', clientX: pEnd.x, clientY: pEnd.y });
    assert.strictEqual(woodCell.classList.contains('is-drag-over'), true, 'Hovered drop target receives .is-drag-over');
    window.dispatchEvent({ type: 'pointerup', button: 0, clientX: pEnd.x, clientY: pEnd.y });
    assert.strictEqual(potionCell.classList.contains('is-dragging'), false, '.is-dragging cleared after pointerup');
    assert.strictEqual(woodCell.classList.contains('is-drag-over'), false, '.is-drag-over cleared after pointerup');
    assert.deepStrictEqual(
        gs.inventory.map(i => i.id),
        ['potion', 'wood', 'sword_iron', 'armor_leather'],
        'reorderInventory spliced index 3 to index 0'
    );

    // 2. Reorder while Équip. filter is active (real indices 2 & 3, visual indices 0 & 1)
    document.querySelector('.hybrid-btn-filter[data-filter="equip"]').click();
    const armorFiltered = document.querySelector('.hybrid-inv-cell[data-item-id="armor_leather"]');
    const swordFiltered = document.querySelector('.hybrid-inv-cell[data-item-id="sword_iron"]');
    assert.strictEqual(armorFiltered.getAttribute('data-bag-index'), '3');
    assert.strictEqual(swordFiltered.getAttribute('data-bag-index'), '2');
    pointerDragElementToElement(armorFiltered, swordFiltered);
    assert.deepStrictEqual(
        gs.inventory.map(i => i.id),
        ['potion', 'wood', 'armor_leather', 'sword_iron'],
        'Filtered DnD reordered real inventory indices (3 -> 2)'
    );

    // 3. Bag -> Equip valid slot (sword_iron -> weapon)
    const swordCell2 = document.querySelector('.hybrid-inv-cell[data-item-id="sword_iron"]');
    const weaponSlot = document.querySelector('.hybrid-equip-slot[data-equip-slot="weapon"]');
    pointerDragElementToElement(swordCell2, weaponSlot);
    assert.strictEqual(gs.equipment.weapon.id, 'sword_iron');

    // 4. Bag -> Equip mismatched slot (armor_leather -> weapon) must reject with error notification, hit SFX & ARIA
    window.notificationManager.clear();
    env.audioManager.clear();
    env.announceLogs.length = 0;
    const armorCell2 = document.querySelector('.hybrid-inv-cell[data-item-id="armor_leather"]');
    const weaponSlot2 = document.querySelector('.hybrid-equip-slot[data-equip-slot="weapon"]');
    pointerDragElementToElement(armorCell2, weaponSlot2);
    assert.strictEqual(gs.equipment.weapon.id, 'sword_iron', 'Mismatched drop must not overwrite weapon slot');
    assert.strictEqual(gs.equipment.armor, null);
    assert.ok(window.notificationManager.entries.some(e => e.type === 'error' && e.formatted.startsWith('[X]')));
    assert.ok(env.audioLogs.includes('hit'));
    assert.ok(env.announceLogs.some(m => /incompatible/i.test(m)));

    // 5. Canceling active drag on tab switch and modal close (no dangling dragPayload or .hybrid-drag-ghost)
    document.querySelector('.hybrid-btn-filter[data-filter="all"]').click();
    const woodDragSrc = document.querySelector('.hybrid-inv-cell[data-item-id="wood"]');
    assert.ok(woodDragSrc);
    window.inventoryController.startDrag({ source: 'bag', index: 1, item: gs.inventory[1], sourceEl: woodDragSrc }, { clientX: 100, clientY: 160 });
    assert.notStrictEqual(window.inventoryController.dragPayload, null);
    assert.strictEqual(document.querySelectorAll('.hybrid-drag-ghost').length, 1);
    window.hybridUI.switchTab('CRAFTING');
    assert.strictEqual(window.inventoryController.dragPayload, null, 'switchTab cancels active drag');
    assert.strictEqual(document.querySelectorAll('.hybrid-drag-ghost').length, 0, 'No orphaned drag ghost after switchTab');

    window.hybridUI.switchTab('INVENTAIRE');
    const woodDragSrc2 = document.querySelector('.hybrid-inv-cell[data-item-id="wood"]');
    window.inventoryController.startDrag({ source: 'bag', index: 1, item: gs.inventory[1], sourceEl: woodDragSrc2 }, { clientX: 100, clientY: 160 });
    assert.notStrictEqual(window.inventoryController.dragPayload, null);
    assert.strictEqual(document.querySelectorAll('.hybrid-drag-ghost').length, 1);
    window.hybridUI.closeMenu();
    assert.strictEqual(window.inventoryController.dragPayload, null, 'closeMenu cancels active drag');
    assert.strictEqual(document.querySelectorAll('.hybrid-drag-ghost').length, 0, 'No orphaned drag ghost after closeMenu');
});

test('HU-04B', 'InventoryController DnD: weapon swap, equip->bag unequip & bag->discard dropItem auto-unequip at 0', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.addItem({ id: 'reinforced_staff', name: 'Bâton renforcé', qty: 1, slot: 'weapon', damageBonus: 10 });
    gs.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    gs.addItem({ id: 'wood', name: 'Bois', qty: 2 });
    gs.equipItem('reinforced_staff', 'weapon');

    let syncCalls = 0;
    const origSync = h.worldScene.player.syncEquipmentLayers.bind(h.worldScene.player);
    h.worldScene.player.syncEquipmentLayers = () => {
        syncCalls++;
        return origSync();
    };

    h.hudScene.toggleMenu('INVENTAIRE');

    // 1. Weapon swap: drag sword_iron onto occupied weapon slot -> replaces reinforced_staff, keeps both in bag
    pointerDragElementToElement(
        document.querySelector('.hybrid-inv-cell[data-item-id="sword_iron"]'),
        document.querySelector('.hybrid-equip-slot[data-equip-slot="weapon"]')
    );
    assert.strictEqual(gs.equipment.weapon.id, 'sword_iron');
    assert.strictEqual(gs.getItemCount('reinforced_staff'), 1, 'Previous weapon remains safely in bag');
    assert.strictEqual(gs.getEffectiveDamage(), 38);

    // 2. Equip -> Bag unequip
    const bagHost = document.querySelector('.hybrid-inv-grid-host');
    pointerDragElementToElement(
        document.querySelector('.hybrid-equip-slot[data-equip-slot="weapon"]'),
        bagHost
    );
    assert.strictEqual(gs.equipment.weapon, null);
    assert.strictEqual(gs.getItemCount('sword_iron'), 1);

    // 3. Re-equip sword_iron, then drag to discard zone -> dropItem(1) removes item AND unequips weapon slot
    gs.equipItem('sword_iron', 'weapon');
    window.hybridUI.refresh();
    const prevSync = syncCalls;
    h.hudScene._hudDirty = false;
    h.hudScene._objectiveDirty = false;

    const discardZone = document.querySelector('.hybrid-discard-zone[data-drop-kind="discard"]');
    assert.ok(discardZone);
    pointerDragElementToElement(
        document.querySelector('.hybrid-inv-cell[data-item-id="sword_iron"]'),
        discardZone
    );
    assert.strictEqual(gs.getItemCount('sword_iron'), 0, 'Dropped single item removed from inventory');
    assert.strictEqual(gs.equipment.weapon, null, 'dropItem auto-unequips slot when remaining qty reaches 0');
    assert.ok(syncCalls > prevSync, 'syncEquipmentLayers called after drop unequip');
    assert.strictEqual(h.hudScene._hudDirty, true);
    assert.strictEqual(h.hudScene._objectiveDirty, true);

    // 4. Drop 1 of stacked wood (2 -> 1)
    pointerDragElementToElement(
        document.querySelector('.hybrid-inv-cell[data-item-id="wood"]'),
        document.querySelector('.hybrid-discard-zone[data-drop-kind="discard"]')
    );
    assert.strictEqual(gs.getItemCount('wood'), 1);
});

test('HU-05A', 'CraftingController preview, comparison deltas, [✓]/[!] ingredients, search/filter & openWorkbench highlight', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.unlockRecipe('sword_iron');
    gs.addItem({ id: 'reinforced_staff', name: 'Bâton renforcé', qty: 1, slot: 'weapon', damageBonus: 10 });
    gs.equipItem('reinforced_staff', 'weapon');
    // Enough wood for sword_iron (needs wood: 1, copper: 2), missing copper (only 1 owned)
    gs.addItem({ id: 'wood', name: 'Bois', qty: 5 });
    gs.addItem({ id: 'copper', name: 'Minerai de Cuivre', qty: 1 });

    h.hudScene.openWorkbench({ highlightRecipeId: 'sword_iron' });
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'WORKBENCH');
    assert.strictEqual(window.craftingController.selectedRecipeId, 'sword_iron', 'openWorkbench highlightRecipeId preselects recipe');

    // Preview title, description, stats & equip comparison delta
    const previewTitle = document.querySelector('.hybrid-craft-preview-title');
    assert.ok(previewTitle && previewTitle.textContent.includes('Épée de Fer'));
    const previewDesc = document.querySelector('.hybrid-craft-preview-desc');
    assert.ok(previewDesc && previewDesc.textContent.trim().length > 5);
    const compareEl = document.querySelector('.hybrid-craft-compare');
    assert.ok(compareEl && compareEl.textContent.includes('+8 ATQ'), 'Preview compares +18 ATQ vs equipped +10 ATQ (+8 ATQ)');

    // Ingredients list with owned/required & [✓] / [!]
    const copperIng = document.querySelector('.hybrid-craft-ing-item[data-ingredient-id="copper"]');
    const woodIng = document.querySelector('.hybrid-craft-ing-item[data-ingredient-id="wood"]');
    assert.ok(copperIng && copperIng.classList.contains('is-missing'));
    assert.ok(copperIng.textContent.includes('1 / 2') && copperIng.textContent.includes('[!]'));
    assert.ok(woodIng && woodIng.classList.contains('is-ok'));
    assert.ok(woodIng.textContent.includes('5 / 1') && woodIng.textContent.includes('[✓]'));

    // Scrollable listbox + "Fabricables uniquement" filter + search
    const listbox = document.querySelector('.hybrid-craft-listbox[role="listbox"]');
    assert.ok(listbox, 'Recipe listbox present');
    const allRowsCount = document.querySelectorAll('.hybrid-craft-row').length;
    assert.ok(allRowsCount >= 7);

    const filterBtn = document.querySelector('.hybrid-craft-toolbar .hybrid-btn-filter');
    filterBtn.click();
    const craftableRows = document.querySelectorAll('.hybrid-craft-row');
    assert.strictEqual(craftableRows.length, 1, 'Only bridge (5 wood) is craftable');
    assert.strictEqual(craftableRows[0].getAttribute('data-recipe-id'), 'bridge');
    filterBtn.click();

    const search = document.getElementById('hybrid-craft-search');
    search.value = 'ragoût';
    search.dispatchEvent({ type: 'input', target: search });
    const searchRows = document.querySelectorAll('.hybrid-craft-row');
    assert.strictEqual(searchRows.length, 1);
    assert.strictEqual(searchRows[0].getAttribute('data-recipe-id'), 'food_stew');

    // Reset search & close, then verify first_steps step 3 active objective auto-highlights reinforced_staff on openWorkbench()
    search.value = '';
    search.dispatchEvent({ type: 'input', target: search });
    h.hudScene.toggleMenu('WORKBENCH');
    const firstSteps = gs.quests.find(q => q.id === 'first_steps');
    assert.ok(firstSteps, 'first_steps quest exists');
    firstSteps.status = 'active';
    firstSteps.stepIndex = 3;
    gs.pinnedQuestId = 'first_steps';
    h.hudScene.openWorkbench();
    assert.strictEqual(window.craftingController.selectedRecipeId, 'reinforced_staff');
});

test('HU-05B', 'CraftingController & GameManager batch crafting (1, 5, 10), atomicity & attackRevealed on weapon', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;

    // potion costs wood: 2, stone: 1 -> 14 wood + 10 stone = max 7 potions
    gs.addItem({ id: 'wood', name: 'Bois', qty: 14 });
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 10 });
    assert.strictEqual(gs.getMaxCraftable('potion'), 7);

    h.hudScene.toggleMenu('CRAFTING');
    assert.strictEqual(window.craftingController.selectRecipe('potion'), true);

    // Check ×5 scaling & submit
    document.querySelector('.hybrid-btn-qty[data-craft-qty="5"]').click();
    const stoneIng5 = document.querySelector('.hybrid-craft-ing-item[data-ingredient-id="stone"]');
    assert.ok(stoneIng5.textContent.includes('10 / 5') && stoneIng5.textContent.includes('[✓]'));
    const submit5 = document.querySelector('.hybrid-craft-submit-btn');
    assert.strictEqual(submit5.textContent, 'Fabriquer ×5');
    assert.strictEqual(submit5.disabled, false);
    submit5.click();

    assert.strictEqual(gs.getItemCount('potion'), 5);
    assert.strictEqual(gs.getItemCount('wood'), 4);
    assert.strictEqual(gs.getItemCount('stone'), 5);
    assert.strictEqual(gs.getMaxCraftable('potion'), 2);

    // Check ×10 disabled & atomic rejection (zero partial resource deduction!)
    document.querySelector('.hybrid-btn-qty[data-craft-qty="10"]').click();
    const submit10Disabled = document.querySelector('.hybrid-craft-submit-btn');
    assert.strictEqual(submit10Disabled.disabled, true);
    assert.strictEqual(submit10Disabled.getAttribute('aria-disabled'), 'true');
    const failRes = window.craftingController.craftSelected(10);
    assert.strictEqual(failRes.success, false);
    assert.strictEqual(failRes.reason, 'missing_ingredients');
    assert.strictEqual(gs.getItemCount('wood'), 4, 'Atomic failure leaves wood untouched');
    assert.strictEqual(gs.getItemCount('stone'), 5, 'Atomic failure leaves stone untouched');
    assert.strictEqual(gs.getItemCount('potion'), 5, 'Atomic failure adds 0 potions');

    // Give enough for ×10 and craft ×10
    gs.addItem({ id: 'wood', name: 'Bois', qty: 20 }); // 24 total
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 10 }); // 15 total
    window.hybridUI.refresh();
    document.querySelector('.hybrid-btn-qty[data-craft-qty="10"]').click();
    document.querySelector('.hybrid-craft-submit-btn').click();
    assert.strictEqual(gs.getItemCount('potion'), 15);
    assert.strictEqual(gs.getItemCount('wood'), 4);
    assert.strictEqual(gs.getItemCount('stone'), 5);

    // Non-integer / invalid quantity validation in craftItem() -> invalid_quantity, 0 crafted
    const potBeforeInvalid = gs.getItemCount('potion');
    const badStrRes = gs.craftItem('potion', { quantity: '5', detailed: true });
    assert.strictEqual(badStrRes.success, false);
    assert.strictEqual(badStrRes.reason, 'invalid_quantity');
    assert.strictEqual(badStrRes.craftedQty, 0);
    const badNullRes = gs.craftItem('potion', { quantity: null, detailed: true });
    assert.strictEqual(badNullRes.success, false);
    assert.strictEqual(badNullRes.reason, 'invalid_quantity');
    assert.strictEqual(badNullRes.craftedQty, 0);
    assert.strictEqual(gs.getItemCount('potion'), potBeforeInvalid);

    // Duplicate ingredient IDs aggregated consistently between getMaxCraftable and craftItemBatch
    gs.config.recipes._dup_test = {
        name: 'Dup Test',
        cost: [{ id: 'wood', qty: 2 }, { id: 'wood', qty: 2 }],
        result: { id: 'bridge', name: 'Pont en Bois', qty: 1 }
    };
    gs.unlockedRecipes.push('_dup_test');
    gs.addItem({ id: 'wood', name: 'Bois', qty: 2 }); // 6 wood total -> needs 4 per craft -> max 1
    assert.strictEqual(gs.getMaxCraftable('_dup_test'), 1, 'getMaxCraftable aggregates duplicate ingredient IDs (6 / 4 = 1)');
    const dupFail2 = gs.craftItemBatch('_dup_test', 2);
    assert.strictEqual(dupFail2.success, false);
    assert.strictEqual(dupFail2.reason, 'missing_ingredients');
    const dupOk1 = gs.craftItemBatch('_dup_test', 1);
    assert.strictEqual(dupOk1.success, true);
    assert.strictEqual(gs.getItemCount('wood'), 2);
    delete gs.config.recipes._dup_test;
    gs.unlockedRecipes = gs.unlockedRecipes.filter(r => r !== '_dup_test');
    gs.removeItem('bridge', 1);

    // Craft ×1 reinforced_staff -> auto-equips empty weapon slot & activates attackRevealed + ATTACK prompt
    gs.tutorialState.attackRevealed = false;
    window.craftingController.selectRecipe('reinforced_staff');
    document.querySelector('.hybrid-btn-qty[data-craft-qty="1"]').click();
    document.querySelector('.hybrid-craft-submit-btn').click();
    assert.strictEqual(gs.equipment.weapon.id, 'reinforced_staff');
    assert.strictEqual(gs.tutorialState.attackRevealed, true, 'Auto-equipped weapon reveals attack prompt');
    assert.deepStrictEqual(h.hudScene._contextPromptPayload, { action: 'ATTACK', verb: 'Attaquer' });
    window.hybridUI.closeMenu();
    assert.ok(h.hudScene.contextPromptText.text.includes('Attaquer'));
});

test('HU-06', 'TooltipController hover & keyboard focusin, equip deltas, phaserToViewport, viewport clamping & TooltipManager sync', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.addItem({ id: 'reinforced_staff', name: 'Bâton renforcé', qty: 1, slot: 'weapon', damageBonus: 10 });
    gs.equipItem('reinforced_staff', 'weapon');
    gs.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });

    h.hudScene.toggleMenu('INVENTAIRE');
    const swordCell = document.querySelector('.hybrid-inv-cell[data-item-id="sword_iron"]');
    assert.ok(swordCell);

    // 1. Hover mouseenter -> shows tooltip with comparison delta + syncs TooltipManager
    swordCell.dispatchEvent({ type: 'mouseenter', bubbles: false });
    assert.strictEqual(window.tooltipController.isVisible(), true);
    assert.strictEqual(window.tooltipManager.visible, true);
    const tipEl = document.getElementById('hybrid-tooltip');
    assert.ok(tipEl && !tipEl.hidden);
    assert.strictEqual(tipEl.getAttribute('role'), 'tooltip');
    assert.ok(tipEl.textContent.includes('Épée de Fer'));
    assert.ok(tipEl.textContent.includes('+8 ATQ'));
    assert.ok(tipEl.querySelector('.hybrid-delta-pos'), 'Positive delta styled with .hybrid-delta-pos');

    // mouseleave hides
    swordCell.dispatchEvent({ type: 'mouseleave', bubbles: false });
    assert.strictEqual(window.tooltipController.isVisible(), false);
    assert.strictEqual(window.tooltipManager.visible, false);

    // 2. Keyboard focusin -> shows tooltip; focusout -> hides
    swordCell.focus();
    assert.strictEqual(window.tooltipController.isVisible(), true);
    swordCell.blur();
    assert.strictEqual(window.tooltipController.isVisible(), false);

    // 3. phaserToViewport / viewportToPhaser conversion with scaled canvas rect
    h.canvas._mockRect = { left: 100, top: 50, width: 400, height: 300, right: 500, bottom: 350 };
    const vp = window.hybridUI.phaserToViewport(400, 300);
    assert.deepStrictEqual(vp, { x: 300, y: 200 });
    const ph = window.hybridUI.viewportToPhaser(300, 200);
    assert.deepStrictEqual(ph, { x: 400, y: 300 });
    h.canvas._mockRect = { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 };

    // 4. TooltipManager.show near bottom-right corner delegates to TooltipController & clamps inside 800x600
    window.tooltipManager.show(795, 595, window.tooltipManager.buildItemTooltip({
        id: 'sword_iron', name: 'Épée de Fer', slot: 'weapon', damageBonus: 18
    }, gs));
    assert.strictEqual(window.tooltipController.isVisible(), true);
    assert.ok(window.tooltipController._position.x >= 8 && window.tooltipController._position.x < 700, 'Tooltip X clamped in viewport');
    assert.ok(window.tooltipController._position.y >= 8 && window.tooltipController._position.y < 560, 'Tooltip Y clamped in viewport');
});

test('HU-07', 'ContextMenuController inventory/equip/craft menus, keyboard nav, outside click & ContextMenuManager sync', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;
    gs.addItem({ id: 'potion', name: 'Potion de Soin', qty: 1 });
    gs.addItem({ id: 'sword_iron', name: 'Épée de Fer', qty: 1, slot: 'weapon', damageBonus: 18 });
    gs.equipItem('sword_iron', 'weapon');
    gs.player.hp = 55;

    h.hudScene.toggleMenu('INVENTAIRE');

    // 1. Bag item contextmenu -> role="menu", keyboard nav & Enter executes action
    const potionCell = document.querySelector('.hybrid-inv-cell[data-item-id="potion"]');
    potionCell.dispatchEvent({ type: 'contextmenu', bubbles: true, clientX: 120, clientY: 180 });
    assert.strictEqual(window.contextMenuController.isOpen, true);
    assert.strictEqual(window.contextMenuManager.isOpen, true, 'Syncs ContextMenuManager.isOpen');
    const menuEl = document.getElementById('hybrid-context-menu');
    assert.strictEqual(menuEl.getAttribute('role'), 'menu');
    const items = menuEl.querySelectorAll('[role="menuitem"]');
    assert.deepStrictEqual(items.map(i => i.textContent), ['Utiliser', 'Examiner', 'Jeter 1']);

    // ArrowDown -> ArrowUp -> Enter on 'Utiliser'
    menuEl.dispatchEvent({ type: 'keydown', key: 'ArrowDown' });
    assert.strictEqual(document.activeElement, items[1]);
    menuEl.dispatchEvent({ type: 'keydown', key: 'ArrowUp' });
    assert.strictEqual(document.activeElement, items[0]);
    menuEl.dispatchEvent({ type: 'keydown', key: 'Enter' });
    assert.strictEqual(window.contextMenuController.isOpen, false);
    assert.strictEqual(window.contextMenuManager.isOpen, false);
    assert.strictEqual(gs.player.hp, 85, 'Enter on Utiliser consumed potion (+30 HP)');

    // 2. Equip slot contextmenu -> outside pointerdown closes cleanly
    const weaponSlot = document.querySelector('.hybrid-equip-slot[data-equip-slot="weapon"]');
    weaponSlot.dispatchEvent({ type: 'contextmenu', bubbles: true, clientX: 520, clientY: 150 });
    assert.strictEqual(window.contextMenuController.isOpen, true);
    document.dispatchEvent({ type: 'pointerdown', target: document.body, clientX: 10, clientY: 10 });
    assert.strictEqual(window.contextMenuController.isOpen, false, 'Outside pointerdown closes context menu');

    // Escape closes & restores focus
    weaponSlot.focus();
    weaponSlot.dispatchEvent({ type: 'contextmenu', bubbles: true, clientX: 520, clientY: 150 });
    assert.strictEqual(window.contextMenuController.isOpen, true);
    document.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.strictEqual(window.contextMenuController.isOpen, false);
    assert.strictEqual(document.activeElement, weaponSlot, 'Escape restores focus to opener');

    // 3. Crafting contextmenu -> Fabriquer ×1 / ×5 / ×10 (×10 disabled when max=6)
    gs.addItem({ id: 'wood', name: 'Bois', qty: 12 });
    gs.addItem({ id: 'stone', name: 'Pierre', qty: 6 }); // max 6 potions
    document.querySelector('.hybrid-tab[data-tab-id="CRAFTING"]').click();
    const potionRow = document.querySelector('.hybrid-craft-row[data-recipe-id="potion"]');
    assert.ok(potionRow);
    potionRow.dispatchEvent({ type: 'contextmenu', bubbles: true, clientX: 160, clientY: 220 });
    const craftMenuItems = document.querySelectorAll('#hybrid-context-menu [role="menuitem"]');
    assert.deepStrictEqual(
        craftMenuItems.map(i => i.textContent),
        ['Fabriquer ×1', 'Fabriquer ×5', 'Fabriquer ×10', 'Sélectionner']
    );
    assert.strictEqual(craftMenuItems[1].disabled, false);
    assert.strictEqual(craftMenuItems[2].disabled, true, 'Fabriquer ×10 disabled when maxCraftable < 10');
    assert.strictEqual(craftMenuItems[2].getAttribute('aria-disabled'), 'true');
    craftMenuItems[1].click();
    assert.strictEqual(gs.getItemCount('potion'), 5, 'Context menu Fabriquer ×5 crafted 5 potions');
});

test('HU-08A', 'InputContextController DOM vs WorldScene click arbitration, CARTE marker guard & post-close click consumption', () => {
    const h = bootClairiereHybrid();
    const p = h.worldScene.player;
    const startX = p.x;
    const startY = p.y;

    h.hudScene.toggleMenu('INVENTAIRE');
    assert.strictEqual(window.uiManager.isPointerOverUI(400, 300), true);
    assert.strictEqual(window.inputContextController.isDomBlockingWorldInput(), true);

    // Regression: focusout with relatedTarget: null restores Phaser KeyboardPlugin capture
    h.worldScene.input.keyboard.enabled = true;
    h.hudScene.input.keyboard.enabled = true;
    const invSearch = document.getElementById('hybrid-inv-search');
    assert.ok(invSearch);
    invSearch.focus();
    assert.strictEqual(h.worldScene.input.keyboard.enabled, false);
    assert.strictEqual(h.hudScene.input.keyboard.enabled, false);
    document.activeElement = document.body;
    invSearch.dispatchEvent({ type: 'focusout', bubbles: true, relatedTarget: null });
    assert.strictEqual(h.worldScene.input.keyboard.enabled, true, 'focusout with relatedTarget:null restores WorldScene KeyboardPlugin');
    assert.strictEqual(h.hudScene.input.keyboard.enabled, true, 'focusout with relatedTarget:null restores HUDScene KeyboardPlugin');

    // Pointer down on DOM modal & simulated world pointerdown -> never moves/attacks/holds move
    const modal = document.querySelector('.hybrid-modal');
    modal.dispatchEvent({ type: 'pointerdown', bubbles: true, clientX: 400, clientY: 300 });
    h.worldScene._onWorldPointerDown({ x: 400, y: 300, worldX: p.x + 96, worldY: p.y, button: 0 });
    assert.strictEqual(p.isFollowingPath(), false);
    assert.strictEqual(p.isAttacking, false);
    assert.strictEqual(h.worldScene._isHoldingMove, false);
    assert.strictEqual(h.worldScene.handleWorldLeftClick(p.x + 96, p.y), false);

    // Switch to CARTE -> Phaser pointerdown on map coordinates must NOT drop spurious marker while hybridUI is open
    document.querySelector('.hybrid-tab[data-tab-id="CARTE"]').click();
    const markersBefore = h.worldScene.mapDiscovery.getPersonalMarkers('Clairiere').length;
    h.hudScene.input.emit('pointerdown', { x: 110, y: 150, button: 0 });
    assert.strictEqual(h.worldScene.mapDiscovery.getPersonalMarkers('Clairiere').length, markersBefore, 'CARTE Phaser listener blocked when hybridUI is open');

    // Close modal -> immediate world click blocked during 180ms consumption window
    window.hybridUI.closeMenu();
    assert.strictEqual(window.uiManager.wasClickConsumed(), true);
    assert.strictEqual(h.worldScene._isPointerBlockedByUI({ x: 400, y: 300 }), true);

    // Once consumption window expires, world click works normally
    window.uiManager._consumedUntilMs = 0;
    assert.strictEqual(window.uiManager.isPointerOverUI(400, 300), false);
    const moved = h.worldScene.handleWorldLeftClick(startX + 64, startY);
    assert.strictEqual(moved, true, 'World click moves Toya after DOM closes and consumption expires');
    assert.strictEqual(p.isFollowingPath(), true);
});

test('HU-08B', 'InputContextController DOM input capture, KeyboardPlugin disable/restore, _onKeyDownE guard & world context menu vs dodge', () => {
    const h = bootClairiereHybrid();
    const p = h.worldScene.player;

    // Expose Phaser KeyboardPlugin capture properties present in real browser Phaser
    [h.worldScene.input.keyboard, h.hudScene.input.keyboard].forEach((kb) => {
        kb.enabled = true;
        kb.manager = { preventDefault: true };
        kb._globalDisabledCount = 0;
        kb.disableGlobalCapture = () => { kb._globalDisabledCount++; };
        kb.enableGlobalCapture = () => {};
    });

    h.hudScene.toggleMenu('INVENTAIRE');
    const search = document.getElementById('hybrid-inv-search');
    assert.ok(search);

    // Focus search input -> captures DOM keys, disables Phaser KeyboardPlugin & blocks InputManager hotkeys
    search.focus();
    assert.strictEqual(window.inputContextController.isDomInputCaptured(), true);
    assert.strictEqual(h.worldScene.input.keyboard.enabled, false, 'WorldScene KeyboardPlugin disabled during DOM input');
    assert.strictEqual(h.hudScene.input.keyboard.enabled, false, 'HUDScene KeyboardPlugin disabled during DOM input');
    assert.strictEqual(h.worldScene.input.keyboard.manager.preventDefault, false);
    assert.ok(h.worldScene.input.keyboard._globalDisabledCount >= 1);

    h.hudScene.iKey.setDown(true);
    assert.strictEqual(window.inputManager.isKeyActionJustDown('INVENTORY'), false, 'Inventory hotkey blocked while typing in DOM search');
    assert.strictEqual(window.inputManager.isKeyJustDown(h.hudScene.iKey, h.hudScene), false);
    h.hudScene.iKey.setDown(false);

    // _onKeyDownE blocked while DOM blocks world input
    const npcZone = h.worldScene.interactiveZones.getChildren().find(z => z && z.npcData);
    assert.ok(npcZone);
    p.setPosition(npcZone.x, npcZone.y);
    h.worldScene._onKeyDownE();
    assert.strictEqual(h.hudScene.isDialogueActive, false, '_onKeyDownE ignored while DOM blocks world input');

    // Blur search input -> restores Phaser KeyboardPlugin
    search.blur();
    assert.strictEqual(window.inputContextController.isDomInputCaptured(), false);
    assert.strictEqual(h.worldScene.input.keyboard.enabled, true, 'WorldScene KeyboardPlugin restored on blur');
    assert.strictEqual(h.hudScene.input.keyboard.enabled, true, 'HUDScene KeyboardPlugin restored on blur');
    assert.strictEqual(h.worldScene.input.keyboard.manager.preventDefault, true);

    // Close modal & expire click consumption
    window.hybridUI.closeMenu();
    window.uiManager._consumedUntilMs = 0;

    // 1. Plain right-click on open ground (MX-13 compat) -> directional dodge
    const dodged = h.worldScene.handleWorldRightClick(p.x + 120, p.y);
    assert.strictEqual(dodged, true, 'Plain right-click without pointer event still triggers directional dodge (MX-13)');
    assert.strictEqual(p.isDodging, true);
    p.isDodging = false;
    p.isInvulnerable = false;

    // 2. Shift+RightClick on open ground -> Kaetram-style world context menu
    const ctxOpened = h.worldScene.handleWorldRightClick(p.x + 80, p.y, { x: 420, y: 300, button: 2, event: { shiftKey: true } });
    assert.strictEqual(ctxOpened, true);
    assert.strictEqual(window.contextMenuController.isOpen, true);
    const groundMenuLabels = Array.from(document.querySelectorAll('#hybrid-context-menu [role="menuitem"]')).map(el => el.textContent);
    assert.deepStrictEqual(groundMenuLabels, ['Marcher ici', 'Esquiver ici', 'Poser un repère']);
    window.contextMenuController.close();

    // 3. Right-click with pointer.event on peaceful interactive entity (Guide NPC) -> NPC context menu
    window.uiManager._consumedUntilMs = 0;
    const npcCtxOpened = h.worldScene.handleWorldRightClick(npcZone.x, npcZone.y, { x: 350, y: 260, button: 2, event: {} });
    assert.strictEqual(npcCtxOpened, true);
    assert.strictEqual(window.contextMenuController.isOpen, true);
    const npcMenuLabels = Array.from(document.querySelectorAll('#hybrid-context-menu [role="menuitem"]')).map(el => el.textContent);
    assert.ok(npcMenuLabels.some(l => /parler/i.test(l)), 'NPC context menu has talk option');
    assert.ok(npcMenuLabels.includes('Examiner'), 'NPC context menu has Examiner option');
});

test('HU-09A', 'Secondary DOM panels: QUETES, TALENTS & PERSONNAGE render and execute interactions', () => {
    const h = bootClairiereHybrid();
    const gs = window.gameState;

    // 1. QUETES: filter & pin/follow quest
    h.hudScene.toggleMenu('QUETES');
    const questCards = document.querySelectorAll('.hybrid-quest-card');
    assert.ok(questCards.length >= 1, 'Quests rendered');
    const questButtons = Array.from(document.querySelectorAll('.hybrid-quest-card button'));
    const unfollowedBtn = questButtons.find(b => b.textContent === 'Suivre') || questButtons[0];
    if (unfollowedBtn) {
        unfollowedBtn.click();
        assert.ok(gs.pinnedQuestId, 'Follow button pins quest');
        assert.ok(h.hudScene.objectiveText.text.length > 0, 'ObjectiveTracker updated synchronously');
    }

    // 2. TALENTS: prerequisite check & unlock blade_mastery (+6 ATQ)
    document.querySelector('.hybrid-tab[data-tab-id="TALENTS"]').click();
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'TALENTS');
    const talentCards = document.querySelectorAll('.hybrid-talent-card');
    assert.strictEqual(talentCards.length, env.GameConfig.skillTree.length);
    const baseDmg = gs.getEffectiveDamage();
    const firstUnlockBtn = talentCards[0].querySelector('button');
    assert.strictEqual(firstUnlockBtn.disabled, false);
    firstUnlockBtn.click();
    assert.strictEqual(gs.hasSkill('blade_mastery'), true);
    assert.strictEqual(gs.getEffectiveDamage(), baseDmg + 6);

    // 3. PERSONNAGE: portrait, effective ATQ/DEF, equipped slot summary & quick nav links
    document.querySelector('.hybrid-tab[data-tab-id="PERSONNAGE"]').click();
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'PERSONNAGE');
    const bodyText = document.getElementById('hybrid-modal-body').textContent;
    assert.ok(bodyText.includes('Toya — Niveau 1'));
    assert.ok(bodyText.includes(`${baseDmg + 6} ATQ`));
    assert.strictEqual(document.querySelectorAll('#hybrid-modal-body .hybrid-equip-slot').length, 4);
    const toBagBtn = Array.from(document.querySelectorAll('#hybrid-modal-body button')).find(b => b.textContent === 'Gérer le Sac');
    assert.ok(toBagBtn);
    toBagBtn.click();
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'INVENTAIRE');
});

test('HU-09B', 'Secondary DOM panels: CARTE, OPTIONS, SHOP & PAUSE render and function cleanly', () => {
    global.localStorage.setItem('rpg_save_consent', 'true');
    const h = bootClairiereHybrid();
    const gs = window.gameState;

    // 1. CARTE: tile grid click places personal marker, "Aller au repère" navigates & closes
    h.hudScene.toggleMenu('CARTE');
    const mapCells = document.querySelectorAll('.hybrid-map-cell');
    assert.ok(mapCells.length > 0, 'Map grid cells rendered');
    mapCells[0].click();
    assert.strictEqual(h.worldScene.mapDiscovery.getPersonalMarkers('Clairiere').length, 1);
    const goMarkerBtn = Array.from(document.querySelectorAll('#hybrid-modal-body button')).find(b => b.textContent === 'Aller au repère');
    assert.ok(goMarkerBtn);
    goMarkerBtn.click();
    assert.strictEqual(window.hybridUI.isOpen(), false, 'Aller au repère closes map modal');

    // 2. OPTIONS: UI scale, text scale, reduced motion live CSS sync & RGPD persistence
    h.hudScene.toggleMenu('OPTIONS');
    const optButtons = Array.from(document.querySelectorAll('#hybrid-modal-body button'));
    const plusUiBtn = optButtons.find(b => b.getAttribute('aria-label') === 'Augmenter Taille interface');
    const plusTextBtn = optButtons.find(b => b.getAttribute('aria-label') === 'Augmenter Taille des textes');
    assert.ok(plusUiBtn && plusTextBtn);
    plusUiBtn.click();
    plusTextBtn.click();
    assert.strictEqual(gs.accessibility.uiScale, 1.05);
    assert.strictEqual(gs.accessibility.textScale, 1.05);
    const overlay = document.getElementById('ui-overlay');
    assert.strictEqual(overlay.style.getPropertyValue('--ui-scale'), '1.05');
    assert.strictEqual(overlay.style.getPropertyValue('--text-scale'), '1.05');

    const motionToggle = Array.from(document.querySelectorAll('#hybrid-modal-body button')).find(b => b.textContent.startsWith('Animations réduites'));
    motionToggle.click();
    assert.strictEqual(gs.accessibility.reducedMotion, true);
    assert.strictEqual(document.body.classList.contains('reduced-motion'), true);

    const gsReload = new env.GameManager(env.GameConfig);
    assert.strictEqual(gsReload.load(), true);
    assert.strictEqual(gsReload.accessibility.uiScale, 1.05);
    assert.strictEqual(gsReload.accessibility.reducedMotion, true);

    // 3. SHOP: buy potion & sell wood
    gs.player.gold = 30;
    gs.addItem({ id: 'wood', name: 'Bois', qty: 3 });
    h.hudScene.openShop({ name: 'Lyra la Marchande' });
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'SHOP');
    const buyBtn = document.querySelectorAll('.hybrid-shop-row button')[0];
    assert.strictEqual(buyBtn.textContent, 'Acheter');
    buyBtn.click();
    assert.strictEqual(gs.player.gold, 15);
    assert.strictEqual(gs.getItemCount('potion'), 1);
    const sellWoodBtn = document.querySelectorAll('.hybrid-shop-row button')[2];
    assert.strictEqual(sellWoodBtn.textContent, 'Vendre');
    sellWoodBtn.click();
    assert.strictEqual(gs.player.gold, 25);
    assert.strictEqual(gs.getItemCount('wood'), 0);

    // 4. PAUSE: resume & main menu action
    document.querySelector('.hybrid-tab[data-tab-id="PAUSE"]').click();
    assert.strictEqual(window.hybridUI.getActiveMenuType(), 'PAUSE');
    const resumeBtn = Array.from(document.querySelectorAll('#hybrid-modal-body button')).find(b => b.textContent === 'Reprendre la partie');
    assert.ok(resumeBtn);
    resumeBtn.click();
    assert.strictEqual(window.hybridUI.isOpen(), false);
    assert.strictEqual(h.worldScene.isPaused, false);
});

console.log('================================================================================');
console.log(`  HYBRID PHASER / HTML-CSS UI SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
console.log('================================================================================');
process.exit(failed > 0 ? 1 : 0);
