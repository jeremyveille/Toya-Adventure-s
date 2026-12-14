/**
 * src/scenes/CharacterShowcaseScene.js
 * Scène de développement dédiée : Galerie de Validation Graphique (V4 — Refonte SpriteKiln Intégrale).
 *
 * 6 modes accessibles via [TAB] ou touches [1]-[6] (ou ?showcase=inspector|characters|bestiary|sandbox|tilesets|items) :
 *   1. 'inspector' : Outil interactif complet (sélection parmi 34 personnages/monstres [←/→],
 *                    sélection d'animation [↑/↓], 8 directions [D], vitesse 0.25x..2x [-/+],
 *                    équipements Toya [E], zoom pixel-perfect 1x..4x [Z], aperçu spritesheet [S],
 *                    comparaison avant/après [B], hitbox [H], ancre pieds [A], ombre [O], dimensions réelles).
 *   2. 'humanoids' : Alignement comparatif Toya + les 19 PNJ (Habitants, Artisans, Aventuriers, Quêtes) en 64x96.
 *   3. 'bestiary'  : Alignement comparatif Toya + les 14 Monstres & Boss (48x48, 96x96, 128x128, 192x192).
 *   4. 'sandbox'   : Test comportemental 2.5D en temps réel (arbres, bâtiment, PNJ, monstres, tri Y & occlusion).
 *   5. 'tilesets'  : Galerie des tilesets (prairie, biomes, dual-grid, falaises, donjon plateforme) & décors 2.5D.
 *   6. 'items'     : Galerie des équipements, objets, ressources 4 états, icônes UI/compétences & VFX animés.
 *
 * Compatible Navigateur (Phaser 3.55.2) et Node.js headless (HeadlessPhaser).
 */

const SHOWCASE_DIRS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
const SHOWCASE_SPEEDS = [0.25, 0.5, 1.0, 1.5, 2.0];

const SHOWCASE_ROSTER = [
    { id: 'toya', name: 'Toya (Héros 64x96)', kind: 'toya', w: 64, h: 96, hbW: 22, hbH: 14 },
    // 19 PNJ (64x96)
    { id: 'npc_guide', name: 'Guide Voyageur', kind: 'npc', tex: 'npc_guide', sheet: 'npc_guide_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_elder', name: 'Ancien du Village', kind: 'npc', tex: 'npc_elder', sheet: 'npc_elder_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_villager', name: 'Elen (Herboriste)', kind: 'npc', tex: 'npc_villager', sheet: 'npc_villager_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_blacksmith', name: 'Borin (Forgeron)', kind: 'npc', tex: 'npc_blacksmith', sheet: 'npc_blacksmith_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_merchant', name: 'Lyra (Marchande)', kind: 'npc', tex: 'npc_merchant', sheet: 'npc_merchant_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_artisan', name: 'Milo (Artisan)', kind: 'npc', tex: 'npc_artisan', sheet: 'npc_artisan_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_guard', name: 'Roland (Chevalier)', kind: 'npc', tex: 'npc_guard', sheet: 'npc_guard_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_explorer', name: 'Archère Exploratrice', kind: 'npc', tex: 'npc_explorer', sheet: 'npc_explorer_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_alchemist', name: 'Mage Alchimiste', kind: 'npc', tex: 'npc_alchemist', sheet: 'npc_alchemist_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_healer', name: 'Clara (Guérisseuse)', kind: 'npc', tex: 'npc_healer', sheet: 'npc_healer_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_farmer', name: 'Fermier', kind: 'npc', tex: 'npc_farmer', sheet: 'npc_farmer_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_lumberjack', name: 'Bûcheron', kind: 'npc', tex: 'npc_lumberjack', sheet: 'npc_lumberjack_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_miner', name: 'Mineur', kind: 'npc', tex: 'npc_miner', sheet: 'npc_miner_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_fisher', name: 'Marius (Pêcheur)', kind: 'npc', tex: 'npc_fisher', sheet: 'npc_fisher_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_child', name: 'Enfant du Village', kind: 'npc', tex: 'npc_child', sheet: 'npc_child_sheet', w: 64, h: 96, hbW: 22, hbH: 14 },
    { id: 'npc_cook', name: 'Gustave (Cuisinier)', kind: 'npc', tex: 'npc_cook', sheet: 'npc_cook_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_warrior', name: 'Guerrier Mercenaire', kind: 'npc', tex: 'npc_warrior', sheet: 'npc_warrior_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_rogue', name: 'Voleur Éclaireur', kind: 'npc', tex: 'npc_rogue', sheet: 'npc_rogue_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    { id: 'npc_druid', name: 'Druide Sylvestre', kind: 'npc', tex: 'npc_druid', sheet: 'npc_druid_sheet', w: 64, h: 96, hbW: 28, hbH: 20 },
    // 14 Monstres & Boss (48..192px)
    { id: 'slime', name: 'Slime Émeraude (48px)', kind: 'monster', sheet: 'monster_slime_sheet', tex: 'monster_slime', w: 48, h: 48, hbW: 24, hbH: 12 },
    { id: 'spider', name: 'Araignée Caverne (48px)', kind: 'monster', sheet: 'monster_spider_sheet', tex: 'monster_spider', w: 48, h: 48, hbW: 24, hbH: 12 },
    { id: 'goblin', name: 'Gobelin Archer (96px)', kind: 'monster', sheet: 'monster_shooter_sheet', tex: 'monster_shooter', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'wolf', name: 'Loup Sauvage (96px)', kind: 'monster', sheet: 'monster_wolf_sheet', tex: 'monster_wolf', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'boar', name: 'Sanglier Forestier (96px)', kind: 'monster', sheet: 'monster_boar_sheet', tex: 'monster_boar', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'skeleton', name: 'Squelette Guerrier (96px)', kind: 'monster', sheet: 'monster_skeleton_sheet', tex: 'monster_skeleton', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'bandit', name: 'Bandit Masqué (96px)', kind: 'monster', sheet: 'monster_bandit_sheet', tex: 'monster_bandit', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'forest_creature', name: 'Bête Sylvestre (96px)', kind: 'monster', sheet: 'monster_forest_creature_sheet', tex: 'monster_forest_creature', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'fire_elemental', name: 'Élémentaire Feu (96px)', kind: 'monster', sheet: 'monster_fire_elemental_sheet', tex: 'monster_fire_elemental', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'whelp_dragon', name: 'Petit Dragon (96px)', kind: 'monster', sheet: 'monster_whelp_dragon_sheet', tex: 'monster_whelp_dragon', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'ancient_spirit', name: 'Esprit Ancien (96px)', kind: 'monster', sheet: 'monster_ancient_spirit_sheet', tex: 'monster_ancient_spirit', w: 96, h: 96, hbW: 34, hbH: 16 },
    { id: 'golem', name: 'Golem de Pierre (128px)', kind: 'monster', sheet: 'monster_golem_sheet', tex: 'monster_golem', w: 128, h: 128, hbW: 54, hbH: 24 },
    { id: 'mini_boss', name: 'Gardien Ronces (128px)', kind: 'monster', sheet: 'monster_mini_boss_sheet', tex: 'monster_mini_boss', w: 128, h: 128, hbW: 54, hbH: 24 },
    { id: 'boss_guardian', name: 'Gardien des Lieux (192px)', kind: 'monster', sheet: 'monster_boss_sheet', tex: 'monster_boss', w: 192, h: 192, hbW: 84, hbH: 38 }
];

const TOYA_ANIMS = [
    { id: 'idle', label: 'Idle (4f x 8-dir)', tex: 'toya_idle_8dir', cols: 4, dirs8: true, fps: 5 },
    { id: 'walk', label: 'Marche (6f x 8-dir)', tex: 'toya_walk_8dir', cols: 6, dirs8: true, fps: 10 },
    { id: 'run', label: 'Course (6f x 8-dir)', tex: 'toya_run_8dir', cols: 6, dirs8: true, fps: 14 },
    { id: 'attack_sword', label: 'Attaque Légère (6f)', tex: 'toya_attack_sword', cols: 6, dirs4: true, fps: 16 },
    { id: 'attack_heavy', label: 'Attaque Lourde (8f)', tex: 'toya_attack_heavy', cols: 8, dirs4: true, fps: 14 },
    { id: 'cast', label: 'Incantation (8f)', tex: 'toya_cast', cols: 8, dirs4: true, fps: 12 },
    { id: 'attack_ranged', label: 'Arc (6f)', tex: 'toya_attack_ranged', cols: 6, dirs4: true, fps: 12 },
    { id: 'harvest_wood', label: 'Coupe de Bois (6f)', tex: 'toya_harvest_wood', cols: 6, dirs4: true, fps: 12 },
    { id: 'harvest_mine', label: 'Minage (6f)', tex: 'toya_harvest_mine', cols: 6, dirs4: true, fps: 12 },
    { id: 'harvest_herb', label: 'Récolte Plantes (6f)', tex: 'toya_harvest_herb', cols: 6, dirs4: true, fps: 10 },
    { id: 'fish', label: 'Pêche (6f)', tex: 'toya_fish', cols: 6, single: true, fps: 8 },
    { id: 'craft', label: 'Artisanat (6f)', tex: 'toya_craft', cols: 6, single: true, fps: 10 },
    { id: 'dodge', label: 'Esquive (6f)', tex: 'toya_dodge', cols: 6, dirs4: true, fps: 14 },
    { id: 'interact', label: 'Interaction (4f)', tex: 'toya_interact', cols: 4, dirs4: true, fps: 8 },
    { id: 'block', label: 'Garde Bouclier (4f)', tex: 'toya_block', cols: 4, dirs4: true, fps: 8 },
    { id: 'hurt', label: 'Dégâts (4f)', tex: 'toya_hurt', cols: 4, dirs4: true, fps: 10 },
    { id: 'potion', label: 'Potion (4f)', tex: 'toya_potion', cols: 4, single: true, fps: 8 },
    { id: 'victory', label: 'Victoire (6f)', tex: 'toya_victory', cols: 6, single: true, fps: 10 },
    { id: 'death', label: 'Mort (8f)', tex: 'toya_death', cols: 8, single: true, fps: 8 }
];

const MONSTER_ANIMS = [
    { id: 'all6', label: 'Cycle Complet (6f)', frames: [0, 1, 4, 2, 3, 5], fps: 5 },
    { id: 'idle', label: 'Idle Respiration (2f)', frames: [0, 1], fps: 4 },
    { id: 'prowl', label: 'Deplacement / Prowl (4f)', frames: [0, 4, 1, 4], fps: 8 },
    { id: 'detect', label: 'Detection / Alerte (3f)', frames: [1, 2, 0], fps: 7 },
    { id: 'telegraph', label: 'Telegraphe / Charge (3f)', frames: [2, 1, 2], fps: 6 },
    { id: 'lunge', label: 'Attaque / Bond (3f)', frames: [2, 3, 4], fps: 10 },
    { id: 'recovery', label: 'Recuperation (2f)', frames: [1, 0], fps: 4 },
    { id: 'hurt', label: 'Degats / Etourdi (3f)', frames: [5, 1, 5], fps: 8 }
];

const EQUIP_PRESETS = [
    { name: 'Aucun', layers: [] },
    { name: 'Chevalier', layers: ['equip_layer_cape_crimson', 'equip_layer_armor_leather', 'equip_layer_helmet_iron', 'equip_layer_sword_iron', 'equip_layer_shield_oak'] },
    { name: 'Bûcheron', layers: ['equip_layer_bag_adventurer', 'equip_layer_axe_woodcutter', 'equip_layer_boots_traveler'] },
    { name: 'Mineur', layers: ['equip_layer_helmet_iron', 'equip_layer_pickaxe_miner', 'equip_layer_armor_leather'] },
    { name: 'Rôdeur', layers: ['equip_layer_bow_hunter', 'equip_layer_boots_traveler', 'equip_layer_bag_adventurer'] },
    { name: 'Archimage', layers: ['equip_layer_cape_crimson', 'equip_layer_staff_arcane', 'equip_layer_amulet_sun'] }
];

class CharacterShowcaseScene extends Phaser.Scene {
    constructor() {
        super('CharacterShowcaseScene');
    }

    init(data) {
        const search = (typeof window !== 'undefined' && window.location && window.location.search) || '';
        let defaultMode = 'humanoids';
        if (/[?&]showcase=bestiary/.test(search)) defaultMode = 'bestiary';
        else if (/[?&]showcase=inspector/.test(search)) defaultMode = 'inspector';
        else if (/[?&]showcase=sandbox/.test(search)) defaultMode = 'sandbox';
        else if (/[?&]showcase=tilesets/.test(search)) defaultMode = 'tilesets';
        else if (/[?&]showcase=items/.test(search)) defaultMode = 'items';

        this.showcaseMode = (data && data.mode) ? data.mode : defaultMode;
        this.showGuides = !(data && data.showGuides === false);
        this.showHitbox = (data && data.showHitbox !== undefined) ? Boolean(data.showHitbox) : true;
        this.showShadow = (data && data.showShadow !== undefined) ? Boolean(data.showShadow) : true;
        this.showSheet = Boolean(data && data.showSheet);
        this.compareMode = Boolean(data && data.compareMode);
        this.rosterIdx = (data && typeof data.rosterIdx === 'number') ? data.rosterIdx : 0;
        this.animIdx = (data && typeof data.animIdx === 'number') ? data.animIdx : 1;
        this.dirIdx = (data && typeof data.dirIdx === 'number') ? data.dirIdx : 0;
        this.speedIdx = (data && typeof data.speedIdx === 'number') ? data.speedIdx : 2;
        this.equipIdx = (data && typeof data.equipIdx === 'number') ? data.equipIdx : 0;
        this.previewZoom = (data && typeof data.previewZoom === 'number') ? data.previewZoom : 2;
        this.isPaused = Boolean(data && data.isPaused);
        this.stepFrameOffset = (data && typeof data.stepFrameOffset === 'number') ? data.stepFrameOffset : 0;
        this.inspectorMainSprite = null;
        this.inspectorEquipSprites = [];
        this.inspectorAnimFrames = [];
        this.inspectorAnimKind = 'idle';
        this.inspectorStagePos = { x: 535, y: 485 };
        this.inspectorFrameText = null;
        this.sandboxPlayer = null;
        this.sandboxOccluders = [];
        this.sandboxNpcController = null;
    }

    preload() {
        if (typeof preloadSceneAssets === 'function') {
            preloadSceneAssets(this, ['terrain', 'platformer', 'character', 'monster', 'equipment', 'prop', 'item', 'resource', 'ui', 'vfx']);
        }
    }

    create() {
        if (this.cameras && this.cameras.main) {
            this.cameras.main.roundPixels = true;
            this.cameras.main.setZoom(1);
        }

        if (this.textures && this.textures.list && typeof Phaser !== 'undefined' && Phaser.Textures && Phaser.Textures.FilterMode) {
            Object.values(this.textures.list).forEach(tex => {
                if (tex && typeof tex.setFilter === 'function' && tex.key !== '__DEFAULT' && tex.key !== '__MISSING') {
                    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
                }
            });
        }

        const hasTileset = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('tileset_meadow_dirt'));
        const bg = this.add.graphics().setDepth(0);
        if (hasTileset && typeof this.add.image === 'function') {
            for (let ty = 0; ty < 10; ty++) {
                for (let tx = 0; tx < 13; tx++) {
                    const frame = ((tx * 3 + ty * 5) % 4);
                    this.add.image(tx * 64 + 32, ty * 64 + 32, 'tileset_meadow_dirt', frame).setDepth(0);
                }
            }
        } else {
            bg.fillStyle(0x5c9e2b, 1);
            bg.fillRect(0, 0, 800, 600);
        }

        // Top Studio Header Bar
        const hdr = this.add.graphics().setDepth(2000);
        hdr.fillStyle(0x1a1418, 0.92);
        hdr.fillRect(0, 0, 800, 36);
        hdr.fillStyle(0xd4af37, 1);
        hdr.fillRect(0, 34, 800, 2);

        const titles = {
            inspector: '1. INSPECTEUR STUDIO (ANIM / 8-DIR / SHEET / AVANT-APRES)',
            humanoids: '2. ALIGNEMENT HUMANOIDES 64x96 (TOYA + 19 PNJ)',
            bestiary:  '3. BESTIAIRE & BOSS (14 CREATURES 48..192px vs TOYA)',
            sandbox:   '4. SANDBOX 2.5D TEMPS REEL (PROFONDEUR & OCCLUSION)',
            tilesets:  '5. GALERIE TILESETS, DECORS 2.5D & PLATEFORMES',
            items:     '6. GALERIE OBJETS, EQUIPEMENTS, UI & EFFETS VFX'
        };
        this.add.text(10, 11, titles[this.showcaseMode] || titles.humanoids, {
            fontSize: '8px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d'
        }).setDepth(2001);
        this.add.text(790, 11, '[1-6/TAB] Vue  [G] Guides  [ESC] Jeu', {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#cfd8dc'
        }).setOrigin(1, 0).setDepth(2001);

        this.guideGraphics = this.add.graphics().setDepth(1500);

        if (this.showcaseMode === 'inspector') this._renderInspectorPage();
        else if (this.showcaseMode === 'bestiary') this._renderBestiaryPage();
        else if (this.showcaseMode === 'sandbox') this._renderSandboxPage();
        else if (this.showcaseMode === 'tilesets') this._renderTilesetsPage();
        else if (this.showcaseMode === 'items') this._renderItemsPage();
        else this._renderHumanoidsPage();

        this._bindKeyboard();
    }

    _restartWith(patch) {
        this.scene.restart(Object.assign({
            mode: this.showcaseMode,
            showGuides: this.showGuides,
            showHitbox: this.showHitbox,
            showShadow: this.showShadow,
            showSheet: this.showSheet,
            compareMode: this.compareMode,
            rosterIdx: this.rosterIdx,
            animIdx: this.animIdx,
            dirIdx: this.dirIdx,
            speedIdx: this.speedIdx,
            equipIdx: this.equipIdx,
            previewZoom: this.previewZoom,
            isPaused: this.isPaused,
            stepFrameOffset: this.stepFrameOffset
        }, patch));
    }

    _bindKeyboard() {
        if (!this.input || !this.input.keyboard || typeof this.input.keyboard.on !== 'function') return;
        const modes = ['inspector', 'humanoids', 'bestiary', 'sandbox', 'tilesets', 'items'];
        this.input.keyboard.on('keydown-TAB', (ev) => {
            if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
            const next = modes[(modes.indexOf(this.showcaseMode) + 1) % modes.length];
            this._restartWith({ mode: next });
        });
        this.input.keyboard.on('keydown-ONE', () => this._restartWith({ mode: 'inspector' }));
        this.input.keyboard.on('keydown-TWO', () => this._restartWith({ mode: 'humanoids' }));
        this.input.keyboard.on('keydown-THREE', () => this._restartWith({ mode: 'bestiary' }));
        this.input.keyboard.on('keydown-FOUR', () => this._restartWith({ mode: 'sandbox' }));
        this.input.keyboard.on('keydown-FIVE', () => this._restartWith({ mode: 'tilesets' }));
        this.input.keyboard.on('keydown-SIX', () => this._restartWith({ mode: 'items' }));
        this.input.keyboard.on('keydown-G', () => this._restartWith({ showGuides: !this.showGuides }));
        this.input.keyboard.on('keydown-ESC', () => {
            this.scene.start('WorldScene', { map: (typeof window !== 'undefined' && window.__BROWSER_BOOT_MAP__) || 'Clairiere' });
        });

        if (this.showcaseMode === 'inspector') {
            this.input.keyboard.on('keydown-LEFT', () => this._restartWith({ rosterIdx: (this.rosterIdx - 1 + SHOWCASE_ROSTER.length) % SHOWCASE_ROSTER.length, animIdx: 0 }));
            this.input.keyboard.on('keydown-RIGHT', () => this._restartWith({ rosterIdx: (this.rosterIdx + 1) % SHOWCASE_ROSTER.length, animIdx: 0 }));
            this.input.keyboard.on('keydown-UP', () => this._restartWith({ animIdx: Math.max(0, this.animIdx - 1) }));
            this.input.keyboard.on('keydown-DOWN', () => this._restartWith({ animIdx: this.animIdx + 1 }));
            this.input.keyboard.on('keydown-D', () => this._restartWith({ dirIdx: (this.dirIdx + 1) % 8 }));
            this.input.keyboard.on('keydown-E', () => this._restartWith({ equipIdx: (this.equipIdx + 1) % EQUIP_PRESETS.length }));
            this.input.keyboard.on('keydown-Z', () => this._restartWith({ previewZoom: this.previewZoom >= 4 ? 1 : this.previewZoom + 1 }));
            this.input.keyboard.on('keydown-S', () => this._restartWith({ showSheet: !this.showSheet, compareMode: false }));
            this.input.keyboard.on('keydown-B', () => this._restartWith({ compareMode: !this.compareMode, showSheet: false }));
            this.input.keyboard.on('keydown-H', () => this._restartWith({ showHitbox: !this.showHitbox }));
            this.input.keyboard.on('keydown-A', () => this._restartWith({ showGuides: !this.showGuides }));
            this.input.keyboard.on('keydown-O', () => this._restartWith({ showShadow: !this.showShadow }));
            this.input.keyboard.on('keydown-PLUS', () => this._restartWith({ speedIdx: Math.min(SHOWCASE_SPEEDS.length - 1, this.speedIdx + 1) }));
            this.input.keyboard.on('keydown-MINUS', () => this._restartWith({ speedIdx: Math.max(0, this.speedIdx - 1) }));
            this.input.keyboard.on('keydown-SPACE', () => this._toggleInspectorPause());
            this.input.keyboard.on('keydown-COMMA', () => this._stepInspectorFrame(-1));
            this.input.keyboard.on('keydown-PERIOD', () => this._stepInspectorFrame(1));
            this.input.keyboard.on('keydown-OPEN_BRACKET', () => this._stepInspectorFrame(-1));
            this.input.keyboard.on('keydown-CLOSED_BRACKET', () => this._stepInspectorFrame(1));
        } else if (this.showcaseMode === 'tilesets' || this.showcaseMode === 'items') {
            this.input.keyboard.on('keydown-Z', () => this._restartWith({ previewZoom: this.previewZoom >= 3 ? 1 : this.previewZoom + 1 }));
        }
    }

    _getRealTextureDims(texKey) {
        try {
            if (this.textures && typeof this.textures.get === 'function' && this.textures.exists(texKey)) {
                const tex = this.textures.get(texKey);
                const src = tex && typeof tex.getSourceImage === 'function' ? tex.getSourceImage() : null;
                if (src && src.width && src.height) return { w: src.width, h: src.height };
            }
        } catch (e) { /* headless fallback */ }
        return null;
    }

    _drawBaseline(y, label, bandHeight = 84) {
        if (this.showGuides) {
            this.guideGraphics.fillStyle(0xffe082, 0.78);
            this.guideGraphics.fillRect(14, y, 772, 1);
            this.guideGraphics.fillStyle(0x80deea, 0.35);
            this.guideGraphics.fillRect(14, y - 74, 772, 1);
            this.guideGraphics.fillStyle(0x1a1418, 0.58);
            this.guideGraphics.fillRect(10, y - bandHeight - 16, 780, 14);
        }
        this.add.text(16, y - bandHeight - 13, label, {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#f5e5b8'
        }).setDepth(1600);
    }

    _placeShadow(x, y, sx = 0.90, sy = 0.55) {
        if (!this.showShadow) return null;
        const hasShadow = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_shadow'));
        if (hasShadow) {
            const sh = this.add.sprite(x, y, 'prop_shadow');
            sh.setScale(sx, sy);
            sh.setDepth(Math.floor(y) - 0.5);
            return sh;
        }
        if (typeof this.add.ellipse === 'function') {
            return this.add.ellipse(x, y, Math.round(32 * sx), Math.round(16 * sy), 0x1a1418, 0.45).setDepth(Math.floor(y) - 0.5);
        }
        return null;
    }

    _placeCaption(x, y, text) {
        this.add.text(x, y + 6, text, {
            fontSize: '6px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffffff',
            stroke: '#1a1418',
            strokeThickness: 3
        }).setOrigin(0.5, 0).setDepth(1600);
    }

    _ensureAnim(animKey, texKey, start, end, frameRate = 6) {
        if (!this.anims || typeof this.anims.exists !== 'function') return false;
        if (!this.textures || !this.textures.exists(texKey)) return false;
        if (!this.anims.exists(animKey)) {
            this.anims.create({
                key: animKey,
                frames: this.anims.generateFrameNumbers(texKey, { start, end }),
                frameRate,
                repeat: -1
            });
        }
        return true;
    }

    _renderInspectorPage() {
        const entry = SHOWCASE_ROSTER[this.rosterIdx % SHOWCASE_ROSTER.length];
        const speed = SHOWCASE_SPEEDS[this.speedIdx] || 1.0;
        const dir8  = SHOWCASE_DIRS_8[this.dirIdx % 8];
        const cardRow = (dir8 === 'W' || dir8 === 'SW' || dir8 === 'NW') ? 1
            : (dir8 === 'E' || dir8 === 'SE' || dir8 === 'NE') ? 2
            : (dir8 === 'N' ? 3 : 0);

        // Environmental 2.5D props behind & beside preview stage
        if (this.textures.exists('prop_house_alt')) {
            this.add.sprite(635, 290, 'prop_house_alt').setOrigin(0.5, 0.95).setDepth(290);
        }
        if (this.textures.exists('prop_tree_large')) {
            this.add.sprite(470, 270, 'prop_tree_large').setOrigin(0.5, 0.95).setDepth(270);
        }

        // Control Panel Left
        const panel = this.add.graphics().setDepth(1550);
        panel.fillStyle(0x1a1418, 0.88);
        panel.fillRect(14, 48, 330, 536);
        panel.fillStyle(0xd4af37, 1);
        panel.fillRect(14, 48, 330, 2);
        panel.fillRect(14, 582, 330, 2);

        let animLabel = 'Idle (4f)';
        let texKey = entry.tex || 'toya_idle_8dir';
        let startF = 0, endF = 3, fps = 6;
        let frameList = null;
        let animKind = 'idle';

        if (entry.kind === 'toya') {
            const a = TOYA_ANIMS[this.animIdx % TOYA_ANIMS.length];
            animLabel = a.label;
            texKey = a.tex;
            fps = a.fps;
            animKind = a.id.startsWith('attack') ? 'attack' : (a.id === 'run' ? 'run' : (a.id === 'walk' ? 'walk' : (a.id === 'dodge' ? 'dodge' : (a.id === 'hurt' ? 'hurt' : 'idle'))));
            const row = a.dirs8 ? this.dirIdx : (a.dirs4 ? cardRow : 0);
            startF = row * a.cols;
            endF = startF + a.cols - 1;
            frameList = [];
            for (let f = startF; f <= endF; f++) frameList.push(f);
        } else if (entry.kind === 'npc') {
            texKey = this.textures.exists(entry.sheet) ? entry.sheet : entry.tex;
            const isWork = (this.animIdx % 2 === 1) && texKey === entry.sheet;
            frameList = texKey === entry.sheet ? (isWork ? [0, 2, 3, 1] : [0, 1, 2, 3, 2, 1]) : [0];
            startF = frameList[0];
            endF = frameList[frameList.length - 1];
            fps = isWork ? 7 : 5;
            animLabel = isWork ? 'Activite Metier (4f)' : 'Idle Vivant (6t)';
        } else {
            const ma = MONSTER_ANIMS[this.animIdx % MONSTER_ANIMS.length];
            animLabel = ma.label;
            texKey = this.textures.exists(entry.sheet) ? entry.sheet : entry.tex;
            frameList = (texKey === entry.sheet && Array.isArray(ma.frames)) ? ma.frames.slice() : [0];
            startF = frameList[0];
            endF = frameList[frameList.length - 1];
            fps = ma.fps;
        }
        this.inspectorAnimFrames = frameList || [startF];
        this.inspectorAnimKind = animKind;

        const eqPreset = EQUIP_PRESETS[this.equipIdx % EQUIP_PRESETS.length];
        const realDims = this._getRealTextureDims(texKey);
        const realDimsStr = realDims ? `${realDims.w}x${realDims.h} px` : `${entry.w}x${entry.h} px`;
        const infoLines = [
            `[<-/->] SUJET (${this.rosterIdx + 1}/${SHOWCASE_ROSTER.length})`,
            `  ${entry.name}`,
            `  Frame: ${entry.w}x${entry.h} | Sheet: ${realDimsStr}`,
            `  Cle  : ${texKey}`,
            '',
            `[UP/DN] ANIMATION`,
            `  ${animLabel}`,
            `[SPACE] PAUSE  [,/.] PAS-A-PAS`,
            '',
            `[D] DIRECTION : ${dir8}   [-/+] VIT: ${speed.toFixed(2)}x`,
            `[Z] ZOOM PIXEL: ${this.previewZoom}x  [E] EQ: ${eqPreset.name}`,
            `[S] SPRITESHEET: ${this.showSheet ? 'ON' : 'OFF'}  [B] AV/AP: ${this.compareMode ? 'ON' : 'OFF'}`,
            '',
            `[H] Hitbox (${entry.hbW}x${entry.hbH}) : ${this.showHitbox ? 'ON' : 'OFF'}`,
            `[A] Ancre Pieds (0.5, 0.95) : ${this.showGuides ? 'ON' : 'OFF'}`,
            `[O] Ombre Portee : ${this.showShadow ? 'ON' : 'OFF'}`,
            '8 ORIENTATIONS TOYA (1x) :'
        ];
        this.add.text(24, 54, infoLines.join('\n'), {
            fontSize: '7px',
            lineSpacing: 5,
            fontFamily: '"Press Start 2P", monospace',
            color: '#f5e5b8'
        }).setDepth(1600);
        this.inspectorFrameText = this.add.text(535, 514, '', {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#80deea',
            stroke: '#1a1418',
            strokeThickness: 3
        }).setOrigin(0.5, 0).setDepth(1610);

        // Mini 8-dir strip inside bottom of left panel
        SHOWCASE_DIRS_8.forEach((d, idx) => {
            const mx = 36 + idx * 38;
            const my = 556;
            if (this.textures.exists('toya_walk_8dir')) {
                const ms = this.add.sprite(mx, my, 'toya_walk_8dir', idx * 6).setOrigin(0.5, 0.95).setScale(1).setDepth(1605);
                if (this._ensureAnim(`insp-mini-${d}`, 'toya_walk_8dir', idx * 6, idx * 6 + 5, 9)) ms.play(`insp-mini-${d}`);
            }
            this._placeCaption(mx, my, d);
        });

        // Main Stage Center-Right: Zoomed Selected Subject + 1x Toya Scale Reference beside it!
        const stageX = 535, stageY = 485;
        const refX   = 720, refY   = 485;

        if (this.showGuides) {
            this.guideGraphics.fillStyle(0xffe082, 0.85);
            this.guideGraphics.fillRect(370, stageY, 405, 1);
            // Crosshair on exact foot anchor (0.5, 0.95)
            this.guideGraphics.fillStyle(0x00e5ff, 1);
            this.guideGraphics.fillRect(stageX - 8, stageY, 17, 1);
            this.guideGraphics.fillRect(stageX, stageY - 8, 1, 17);
        }

        this._placeShadow(stageX, stageY, (entry.w / 64) * 0.90 * this.previewZoom, 0.55 * this.previewZoom);
        this.inspectorMainSprite = null;
        this.inspectorEquipSprites = [];
        this.inspectorStagePos = { x: stageX, y: stageY };
        if (this.textures.exists(texKey)) {
            const mainSp = this.add.sprite(stageX, stageY, texKey, startF);
            mainSp.setOrigin(0.5, 0.95).setScale(this.previewZoom).setDepth(stageY);
            this.inspectorMainSprite = mainSp;
            const ak = `insp-seq-${texKey}-${this.inspectorAnimFrames.join('_')}-${fps}`;
            if (this.inspectorAnimFrames.length > 1 && this.anims && typeof this.anims.exists === 'function') {
                if (!this.anims.exists(ak) && typeof this.anims.create === 'function') {
                    this.anims.create({
                        key: ak,
                        frames: this.inspectorAnimFrames.map(f => ({ key: texKey, frame: f })),
                        frameRate: fps,
                        repeat: -1
                    });
                }
                if (this.anims.exists(ak)) {
                    mainSp.play(ak);
                    if (mainSp.anims) mainSp.anims.timeScale = speed;
                    if (this.isPaused && mainSp.anims && typeof mainSp.anims.pause === 'function') {
                        mainSp.anims.pause();
                        const idx = ((this.stepFrameOffset % this.inspectorAnimFrames.length) + this.inspectorAnimFrames.length) % this.inspectorAnimFrames.length;
                        if (typeof mainSp.setFrame === 'function') mainSp.setFrame(this.inspectorAnimFrames[idx]);
                    }
                }
            }
            if (entry.kind === 'toya' && eqPreset.layers.length > 0) {
                eqPreset.layers.forEach((lk) => {
                    if (!this.textures.exists(lk)) return;
                    const isBack = lk.includes('cape') || lk.includes('bag');
                    const isWeapon = lk.includes('sword') || lk.includes('axe') || lk.includes('pickaxe') || lk.includes('bow') || lk.includes('staff');
                    const isBoots = lk.includes('boots');
                    const ov = this.add.sprite(stageX, stageY, lk, cardRow);
                    ov.setOrigin(0.5, 0.95).setScale(this.previewZoom).setDepth(stageY + (isBack ? -0.2 : 0.3));
                    this.inspectorEquipSprites.push({ sprite: ov, slot: isBack ? 'back' : (isWeapon ? 'weapon' : (isBoots ? 'feet' : 'body')) });
                });
            }
            this._refreshInspectorFrameReadout();
        }

        if (this.showHitbox) {
            const hbw = entry.hbW * this.previewZoom;
            const hbh = entry.hbH * this.previewZoom;
            this.guideGraphics.fillStyle(0xff1744, 0.28);
            this.guideGraphics.fillRect(Math.round(stageX - hbw / 2), stageY - hbh, hbw, hbh);
            this.guideGraphics.fillStyle(0xff5252, 0.95);
            this.guideGraphics.fillRect(Math.round(stageX - hbw / 2), stageY - hbh, hbw, 1);
            this.guideGraphics.fillRect(Math.round(stageX - hbw / 2), stageY - 1, hbw, 1);
            this.guideGraphics.fillRect(Math.round(stageX - hbw / 2), stageY - hbh, 1, hbh);
            this.guideGraphics.fillRect(Math.round(stageX + hbw / 2) - 1, stageY - hbh, 1, hbh);
        }

        // 1x Toya Scale Reference on exact same ground line
        this._placeShadow(refX, refY, 0.90, 0.55);
        if (this.textures.exists('toya_idle_8dir')) {
            const refSp = this.add.sprite(refX, refY, 'toya_idle_8dir', 0).setOrigin(0.5, 0.95).setScale(1).setDepth(refY);
            if (this._ensureAnim('insp-ref-toya', 'toya_idle_8dir', 0, 3, 5)) refSp.play('insp-ref-toya');
        }
        this._placeCaption(stageX, stageY + 6, `${entry.name} (${this.previewZoom}x)`);
        this._placeCaption(refX, refY + 6, 'Toya 1x (Monde)');

        // Optional Spritesheet Grid Preview Overlay [S]
        if (this.showSheet && this.textures.exists(texKey) && typeof this.add.image === 'function') {
            const box = this.add.graphics().setDepth(1700);
            box.fillStyle(0x141016, 0.94);
            box.fillRect(360, 52, 426, 225);
            box.lineStyle(2, 0xd4af37, 1);
            box.strokeRect(360, 52, 426, 225);
            this.add.text(370, 60, `APERCU SPRITESHEET : ${texKey} (${realDimsStr})`, {
                fontSize: '7px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#ffe37d'
            }).setDepth(1702);
            const rawImg = this.add.image(573, 172, texKey, '__BASE').setDepth(1701);
            if (realDims) {
                const fitScale = Math.min(400 / realDims.w, 185 / realDims.h, 1.5);
                rawImg.setScale(fitScale);
            }
        }

        // Optional Before / After Legacy Comparison Card [B]
        if (this.compareMode && typeof this.add.image === 'function') {
            const cmp = this.add.graphics().setDepth(1700);
            cmp.fillStyle(0x141016, 0.92);
            cmp.fillRect(360, 52, 426, 170);
            cmp.lineStyle(2, 0x80deea, 1);
            cmp.strokeRect(360, 52, 426, 170);
            this.add.text(370, 60, 'COMPARAISON AVANT (LEGACY) / APRES (SPRITEKILN)', {
                fontSize: '7px',
                fontFamily: '"Press Start 2P", monospace',
                color: '#80deea'
            }).setDepth(1702);
            const legacyKey = entry.kind === 'monster' ? 'enemy' : 'hero';
            if (this.textures.exists(legacyKey)) {
                const oldSp = this.add.sprite(465, 200, legacyKey, 0).setOrigin(0.5, 0.95).setDepth(1702);
                oldSp.setScale(legacyKey === 'enemy' ? 0.10 : 0.24);
                this._placeCaption(465, 202, `AVANT (${legacyKey})`);
            }
            if (this.textures.exists(texKey)) {
                const newSp = this.add.sprite(675, 200, texKey, startF).setOrigin(0.5, 0.95).setScale(1).setDepth(1702);
                this._placeCaption(675, 202, `APRES (${entry.w}x${entry.h})`);
            }
        }
    }

    _renderTilesetsPage() {
        // Row 1: Terrain Tilesets & Dual-Grid Samples
        const r1Y = 175;
        this._drawBaseline(r1Y, '1. TILESETS TERRAIN 64x64 (PRAIRIE, BIOMES, DUAL-GRID, FALAISES, DONJON)', 110);
        const tileSamples = [
            { label: 'Meadow 64', key: 'tileset_meadow_dirt', frame: 0 },
            { label: 'Dirt Path', key: 'tileset_meadow_dirt', frame: 6 },
            { label: 'Biomes H2O', key: 'tileset_biomes_atlas', frame: 7 },
            { label: 'Wood Floor', key: 'tileset_biomes_atlas', frame: 15 },
            { label: 'Dual Dirt', key: 'tileset_grass_dirt_dualgrid', frame: 5 },
            { label: 'Dual Bank', key: 'tileset_water_bank_dualgrid', frame: 5 },
            { label: 'Cliff Auto', key: 'tileset_cliff_autotile', frame: 4 },
            { label: 'Cavern 2D', key: 'platformer_cavern_64', frame: 1 }
        ];
        tileSamples.forEach((t, i) => {
            const x = 58 + i * 96;
            if (this.textures.exists(t.key) && typeof this.add.image === 'function') {
                this.add.image(x, r1Y - 40, t.key, t.frame).setScale(1).setDepth(100);
            }
            const dims = this._getRealTextureDims(t.key);
            this._placeCaption(x, r1Y - 2, t.label);
            if (dims) this._placeCaption(x, r1Y + 10, `${dims.w}x${dims.h}`);
        });

        // Row 2: Key 2.5D Props, Vegetation & Buildings
        const r2Y = 395;
        this._drawBaseline(r2Y, '2. DECORS, VEGETATION & ARCHITECTURE 2.5D (ANCRAGE PIEDS 0.5 / 0.95)', 165);
        const propSamples = [
            { label: 'Chene', key: 'prop_tree_large', scale: 0.65 },
            { label: 'Pin', key: 'prop_tree_pine', scale: 0.7 },
            { label: 'Maison', key: 'prop_house', scale: 0.52 },
            { label: 'Forge', key: 'prop_forge', scale: 0.52 },
            { label: 'Autel', key: 'prop_altar', scale: 0.85 },
            { label: 'Coffre', key: 'prop_chest_closed', scale: 1.0 },
            { label: 'Etabli', key: 'prop_workbench', scale: 0.9 },
            { label: 'Cascade', key: 'prop_waterfall_sheet', scale: 0.6, anim: true }
        ];
        propSamples.forEach((p, i) => {
            const x = 56 + i * 97;
            this._placeShadow(x, r2Y, 0.95, 0.55);
            if (this.textures.exists(p.key)) {
                const sp = this.add.sprite(x, r2Y, p.key, 0).setOrigin(0.5, 0.95).setScale(p.scale).setDepth(r2Y);
                if (p.anim && this._ensureAnim('tile-wf', p.key, 0, 3, 6)) sp.play('tile-wf');
            }
            const dims = this._getRealTextureDims(p.key);
            this._placeCaption(x, r2Y, dims ? `${p.label} ${dims.w}x${dims.h}` : p.label);
        });

        // Row 3: 4-State Harvestable Resources
        const r3Y = 555;
        this._drawBaseline(r3Y, '3. RESSOURCES RECOLTABLES (4 ETATS : DISPO / RECOLTE / EPUISE / REPOUSSE)', 92);
        const resList = ['res_wood_states', 'res_stone_states', 'res_copper_states', 'res_iron_states', 'res_crystal_states', 'res_fiber_states', 'res_herb_states', 'res_mushroom_states', 'res_rare_ore_states', 'res_magic_essence_states'];
        resList.forEach((rk, i) => {
            const x = 44 + i * 79;
            this._placeShadow(x, r3Y, 0.75, 0.45);
            if (this.textures.exists(rk)) {
                const sp = this.add.sprite(x, r3Y, rk, 0).setOrigin(0.5, 0.95).setScale(1).setDepth(r3Y);
                if (this._ensureAnim(`res-cycle-${i}`, rk, 0, 3, 2)) sp.play(`res-cycle-${i}`);
            }
            this._placeCaption(x, r3Y, rk.replace('res_', '').replace('_states', ''));
        });
    }

    _renderItemsPage() {
        const z = Math.min(2, this.previewZoom || 2);
        // Row 1: 12 Modular Equipment Icons
        const r1Y = 148;
        this._drawBaseline(r1Y, `1. EQUIPEMENTS MODULAIRES (12 ICONES 32x32, ZOOM ${z}x — [Z] ZOOM)`, 76);
        const eqKeys = [
            'equip_icon_sword_iron', 'equip_icon_axe_woodcutter', 'equip_icon_pickaxe_miner', 'equip_icon_bow_hunter',
            'equip_icon_staff_arcane', 'equip_icon_shield_oak', 'equip_icon_helmet_iron', 'equip_icon_armor_leather',
            'equip_icon_boots_traveler', 'equip_icon_cape_crimson', 'equip_icon_bag_adventurer', 'equip_icon_amulet_sun'
        ];
        eqKeys.forEach((k, i) => {
            const x = 42 + i * 65;
            if (this.textures.exists(k) && typeof this.add.image === 'function') {
                this.add.image(x, r1Y - 34, k).setScale(z).setDepth(100);
            }
            this._placeCaption(x, r1Y, k.replace('equip_icon_', '').split('_')[0]);
        });

        // Row 2: Inventory Items & Resources
        const r2Y = 278;
        this._drawBaseline(r2Y, `2. OBJETS D'INVENTAIRE, POTIONS & RESSOURCES (32x32, ZOOM ${z}x)`, 76);
        const itemKeys = [
            'item_potion', 'item_wood', 'item_stone', 'item_copper', 'item_iron', 'item_crystal',
            'item_herb', 'item_berry', 'item_mushroom', 'item_food_stew', 'item_coins', 'item_trophy'
        ];
        itemKeys.forEach((k, i) => {
            const x = 42 + i * 65;
            if (this.textures.exists(k) && typeof this.add.image === 'function') {
                this.add.image(x, r2Y - 34, k).setScale(z).setDepth(100);
            }
            this._placeCaption(x, r2Y, k.replace('item_', '').slice(0, 7));
        });

        // Row 3: UI Portrait + 6 Skill Icons + Bars
        const r3Y = 415;
        this._drawBaseline(r3Y, '3. INTERFACE, PORTRAIT TOYA (48x48) & ICONES DE COMPETENCES (32x32)', 84);
        const uiKeys = [
            { k: 'ui_toya_portrait', l: 'Toya 48', s: 1.4 },
            { k: 'skill_slash', l: 'Epee', s: z },
            { k: 'skill_bow', l: 'Arc', s: z },
            { k: 'skill_dodge', l: 'Esquive', s: z },
            { k: 'skill_shield', l: 'Garde', s: z },
            { k: 'skill_gather', l: 'Recolte', s: z },
            { k: 'skill_heal', l: 'Soin', s: z },
            { k: 'ui_slot', l: 'Slot', s: 1.4 },
            { k: 'ui_equip_frame', l: 'EquipUI', s: 1.2 }
        ];
        uiKeys.forEach((u, i) => {
            const x = 52 + i * 86;
            if (this.textures.exists(u.k) && typeof this.add.image === 'function') {
                this.add.image(x, r3Y - 36, u.k).setScale(u.s).setDepth(100);
            }
            this._placeCaption(x, r3Y, u.l);
        });

        // Row 4: Animated Pixel-Art VFX Gallery
        const r4Y = 556;
        this._drawBaseline(r4Y, '4. EFFETS VISUELS PIXEL-ART ANIMES (SLASH, IMPACT, MAGIE, SOIN, FEU, LEVELUP)', 88);
        const vfxList = [
            { k: 'vfx_slash', l: 'Slash', f: 3 },
            { k: 'vfx_impact', l: 'Impact', f: 3 },
            { k: 'vfx_magic', l: 'Magie', f: 3 },
            { k: 'vfx_heal', l: 'Soin', f: 3 },
            { k: 'vfx_dust', l: 'Poussiere', f: 3 },
            { k: 'vfx_harvest', l: 'Recolte', f: 3 },
            { k: 'vfx_fire', l: 'Feu', f: 3 },
            { k: 'vfx_levelup', l: 'LevelUp', f: 3 }
        ];
        vfxList.forEach((v, i) => {
            const x = 56 + i * 97;
            if (this.textures.exists(v.k)) {
                const sp = this.add.sprite(x, r4Y - 36, v.k, 0).setScale(1.5).setDepth(120);
                if (this._ensureAnim(`vfx-gal-${v.k}`, v.k, 0, v.f, 7)) sp.play(`vfx-gal-${v.k}`);
            }
            this._placeCaption(x, r4Y, v.l);
        });
    }

    _renderHumanoidsPage() {
        const allHumanoids = SHOWCASE_ROSTER.slice(0, 20); // Toya + 19 NPCs = 20 humanoids (2 rows of 10!)
        const rows = [
            { y: 182, title: '1. TOYA + HABITANTS & PERSONNAGES CLES (64x96, ECHELLE 1.0, ORIGIN 0.5 / 0.95)', items: allHumanoids.slice(0, 10) },
            { y: 362, title: '2. PROFESSIONNELS, ARTISANS & AVENTURIERS (64x96, IDLE ANIME 4 FRAMES)', items: allHumanoids.slice(10, 20) }
        ];

        rows.forEach((row) => {
            this._drawBaseline(row.y, row.title, 92);
            row.items.forEach((h, i) => {
                const x = 44 + i * 79;
                this._placeShadow(x, row.y, 0.90, 0.55);
                if (h.kind === 'toya') {
                    if (this.textures.exists('toya_idle_8dir')) {
                        const sp = this.add.sprite(x, row.y, 'toya_idle_8dir', 0).setOrigin(0.5, 0.95).setScale(1).setDepth(row.y);
                        if (this._ensureAnim('hum-toya-idle', 'toya_idle_8dir', 0, 3, 5)) sp.play('hum-toya-idle');
                    }
                    this._placeCaption(x, row.y, 'TOYA');
                } else {
                    const useSheet = this.textures.exists(h.sheet);
                    const tKey = useSheet ? h.sheet : h.tex;
                    if (this.textures.exists(tKey)) {
                        const sp = this.add.sprite(x, row.y, tKey, 0).setOrigin(0.5, 0.95).setScale(1).setDepth(row.y);
                        if (useSheet && this._ensureAnim(`hum-${h.id}`, tKey, 0, 3, 4)) sp.play(`hum-${h.id}`);
                    }
                    const NPC_LABELS = {
                        npc_guide: 'Guide', npc_elder: 'Ancien', npc_villager: 'Village',
                        npc_blacksmith: 'Forgeron', npc_merchant: 'Marchand', npc_artisan: 'Artisan',
                        npc_guard: 'Garde', npc_explorer: 'Eclaireur', npc_alchemist: 'Alchim.',
                        npc_healer: 'Soigneur', npc_farmer: 'Fermier', npc_lumberjack: 'Bucheron',
                        npc_miner: 'Mineur', npc_fisher: 'Pecheur', npc_child: 'Enfant',
                        npc_cook: 'Cuisinier', npc_warrior: 'Guerrier', npc_rogue: 'Voleur',
                        npc_druid: 'Druide'
                    };
                    this._placeCaption(x, row.y, NPC_LABELS[h.id] || h.id.replace('npc_', ''));
                }
            });
        });

        // Row 3: Toya 8 directions + Heavy Attack + Cast + Sword + Wood + Mine + Bow
        const r3Y = 556;
        this._drawBaseline(r3Y, '3. TOYA 64x96 — 8 DIRECTIONS & NOUVELLES ANIMATIONS (MARCHE 6f, LOURDE 8f, MAGIE 8f)', 92);
        const strip = [
            { label: 'Walk S', tex: 'toya_walk_8dir', s: 0, e: 5, fps: 10 },
            { label: 'Walk W', tex: 'toya_walk_8dir', s: 12, e: 17, fps: 10 },
            { label: 'Walk N', tex: 'toya_walk_8dir', s: 24, e: 29, fps: 10 },
            { label: 'Walk E', tex: 'toya_walk_8dir', s: 36, e: 41, fps: 10 },
            { label: 'Run SE', tex: 'toya_run_8dir', s: 42, e: 47, fps: 14 },
            { label: 'Sword 6f', tex: 'toya_attack_sword', s: 12, e: 17, fps: 14 },
            { label: 'Heavy 8f', tex: 'toya_attack_heavy', s: 16, e: 23, fps: 12 },
            { label: 'Cast 8f', tex: 'toya_cast', s: 0, e: 7, fps: 11 },
            { label: 'Bow 6f', tex: 'toya_attack_ranged', s: 12, e: 17, fps: 11 },
            { label: 'Fish 6f', tex: 'toya_fish', s: 0, e: 5, fps: 8 }
        ];
        strip.forEach((a, i) => {
            const x = 44 + i * 79;
            this._placeShadow(x, r3Y, 0.90, 0.55);
            if (this.textures.exists(a.tex)) {
                const sp = this.add.sprite(x, r3Y, a.tex, a.s).setOrigin(0.5, 0.95).setScale(1).setDepth(r3Y);
                if (this._ensureAnim(`hum-act-${i}`, a.tex, a.s, a.e, a.fps)) sp.play(`hum-act-${i}`);
            }
            this._placeCaption(x, r3Y, a.label);
        });
    }

    _renderBestiaryPage() {
        const monsters = SHOWCASE_ROSTER.filter(r => r.kind === 'monster');

        // Row 1: Toya + 8 Small/Standard Creatures (48x48 & 96x96)
        const r1Y = 205;
        this._drawBaseline(r1Y, '1. PETITES (48px) & STANDARDS (96px) vs TOYA (64x96) — ANIMATION 6 FRAMES', 96);
        const row1 = [{ kind: 'toya', id: 'toya', label: 'TOYA' }, ...monsters.slice(0, 8)];
        row1.forEach((m, i) => {
            const x = 46 + i * 88;
            if (m.kind === 'toya') {
                this._placeShadow(x, r1Y, 0.90, 0.55);
                if (this.textures.exists('toya_idle_8dir')) {
                    const sp = this.add.sprite(x, r1Y, 'toya_idle_8dir', 0).setOrigin(0.5, 0.95).setScale(1).setDepth(r1Y);
                    if (this._ensureAnim('best-toya-1', 'toya_idle_8dir', 0, 3, 5)) sp.play('best-toya-1');
                }
                this._placeCaption(x, r1Y, 'TOYA');
            } else {
                const sx = m.w <= 48 ? 0.75 : 1.05;
                this._placeShadow(x, r1Y, sx, 0.55);
                const tKey = this.textures.exists(m.sheet) ? m.sheet : m.tex;
                if (this.textures.exists(tKey)) {
                    const sp = this.add.sprite(x, r1Y, tKey, 0).setOrigin(0.5, 0.95).setScale(1).setDepth(r1Y);
                    if (tKey === m.sheet && this._ensureAnim(`best-${m.id}`, tKey, 0, 5, 5)) sp.play(`best-${m.id}`);
                }
                const MON_LABELS = {
                    slime: 'Slime', spider: 'Araignee', goblin: 'Gobelin', wolf: 'Loup',
                    boar: 'Sanglier', skeleton: 'Squelette', bandit: 'Bandit',
                    forest_creature: 'Creature', fire_elemental: 'Elem. Feu',
                    whelp_dragon: 'Dragonnet', ancient_spirit: 'Esprit',
                    golem: 'Golem', warden: 'Gardien', boss: 'BOSS 192'
                };
                this._placeCaption(x, r1Y, MON_LABELS[m.id] || m.id);
            }
        });

        // Row 2: Toya + Dragon/Elemental/Spirit + Large 128px + Colossal Boss 192px!
        const r2Y = 535;
        this._drawBaseline(r2Y, '2. DRAGONS, ELEMENTAIRES, GRANDS MONSTRES (128px) & BOSS COLOSSAL (192px)', 185);
        const row2 = [{ kind: 'toya', id: 'toya' }, ...monsters.slice(8)];
        const xs = [52, 145, 245, 345, 465, 595, 725];
        row2.forEach((m, i) => {
            const x = xs[i] || (60 + i * 110);
            if (m.kind === 'toya') {
                this._placeShadow(x, r2Y, 0.90, 0.55);
                if (this.textures.exists('toya_idle_8dir')) {
                    const sp = this.add.sprite(x, r2Y, 'toya_idle_8dir', 0).setOrigin(0.5, 0.95).setScale(1).setDepth(r2Y);
                    if (this._ensureAnim('best-toya-2', 'toya_idle_8dir', 0, 3, 5)) sp.play('best-toya-2');
                }
                this._placeCaption(x, r2Y, 'TOYA');
            } else {
                const sx = m.w >= 192 ? 2.25 : m.w >= 128 ? 1.50 : 1.05;
                const sy = m.w >= 192 ? 1.10 : m.w >= 128 ? 0.80 : 0.55;
                this._placeShadow(x, r2Y, sx, sy);
                const tKey = this.textures.exists(m.sheet) ? m.sheet : m.tex;
                if (this.textures.exists(tKey)) {
                    const sp = this.add.sprite(x, r2Y, tKey, 0).setOrigin(0.5, 0.95).setScale(1).setDepth(r2Y);
                    if (tKey === m.sheet && this._ensureAnim(`best2-${m.id}`, tKey, 0, 5, 5)) sp.play(`best2-${m.id}`);
                }
                const MON_LABELS_2 = {
                    fire_elemental: 'Elem. Feu', whelp_dragon: 'Dragonnet',
                    ancient_spirit: 'Esprit', golem: 'Golem',
                    mini_boss: 'Gardien', boss_guardian: 'BOSS 192'
                };
                this._placeCaption(x, r2Y, MON_LABELS_2[m.id] || m.id);
            }
        });
    }

    _renderSandboxPage() {
        this._drawBaseline(575, 'SANDBOX 2.5D — DEPLACEZ TOYA (ZQSD/FLECHES + MAJ + ESPACE) DERRIERE ARBRES, BATIMENTS & PNJ', 12);
        const walls = (this.physics && this.physics.add && typeof this.physics.add.staticGroup === 'function')
            ? this.physics.add.staticGroup()
            : null;

        const addOccluderProp = (x, y, tex, fw, fh) => {
            if (!this.textures.exists(tex)) return;
            this._placeShadow(x, y, fw / 28, 0.65);
            const sp = this.add.sprite(x, y, tex).setOrigin(0.5, 0.95).setDepth(y);
            this.sandboxOccluders.push({ sprite: sp, baseY: y });
            if (walls && this.add.zone) {
                const z = this.add.zone(x, y - fh / 2, fw, fh);
                this.physics.add.existing(z, true);
                walls.add(z);
            }
        };

        addOccluderProp(220, 280, 'prop_house_alt', 140, 44);
        addOccluderProp(560, 260, 'prop_tree_large', 34, 18);
        addOccluderProp(390, 430, 'prop_tree_oak_var1', 34, 18);

        // Place NPCs & Monsters at varied Y-depths to verify natural 2.5D sorting & living routines
        this.sandboxNpcController = (typeof NPCBehaviorController !== 'undefined') ? new NPCBehaviorController(this) : null;
        [
            { x: 310, y: 330, tex: 'npc_blacksmith_sheet', fallback: 'npc_blacksmith', role: 'blacksmith' },
            { x: 470, y: 360, tex: 'npc_guard_sheet', fallback: 'npc_guard', role: 'guard' },
            { x: 640, y: 410, tex: 'monster_whelp_dragon_sheet', fallback: 'monster_whelp_dragon', role: null }
        ].forEach((ent, idx) => {
            const sh = this._placeShadow(ent.x, ent.y, 0.95, 0.55);
            const k = this.textures.exists(ent.tex) ? ent.tex : ent.fallback;
            if (this.textures.exists(k)) {
                const sp = this.add.sprite(ent.x, ent.y, k, 0).setOrigin(0.5, 0.95).setDepth(ent.y);
                if (ent.role && this.sandboxNpcController) {
                    this.sandboxNpcController.register({
                        sprite: sp,
                        shadow: sh,
                        sheetKey: k === ent.tex ? k : null,
                        homeX: ent.x,
                        homeY: ent.y,
                        data: { id: `sb_npc_${idx}`, role: ent.role }
                    });
                } else if (k === ent.tex && this._ensureAnim(`sb-ent-${idx}`, k, 0, 5, 6)) {
                    sp.play(`sb-ent-${idx}`);
                }
            }
        });

        if (typeof Player !== 'undefined') {
            this.sandboxShadow = this._placeShadow(390, 350, 0.90, 0.55);
            this.sandboxPlayer = new Player(this, 390, 350, 'hero');
            if (walls && this.physics && this.physics.add && typeof this.physics.add.collider === 'function') {
                this.physics.add.collider(this.sandboxPlayer, walls);
            }
        }
    }

    _toggleInspectorPause() {
        const sp = this.inspectorMainSprite;
        this.isPaused = !this.isPaused;
        if (sp && sp.anims) {
            if (this.isPaused && typeof sp.anims.pause === 'function') sp.anims.pause();
            else if (!this.isPaused && typeof sp.anims.resume === 'function') sp.anims.resume();
        }
        this._refreshInspectorFrameReadout();
    }

    _stepInspectorFrame(deltaStep) {
        const frames = this.inspectorAnimFrames;
        if (!Array.isArray(frames) || frames.length === 0) return;
        const sp = this.inspectorMainSprite;
        this.isPaused = true;
        if (sp && sp.anims && typeof sp.anims.pause === 'function') sp.anims.pause();
        this.stepFrameOffset = ((this.stepFrameOffset + deltaStep) % frames.length + frames.length) % frames.length;
        if (sp && typeof sp.setFrame === 'function') {
            sp.setFrame(frames[this.stepFrameOffset]);
        }
        this._refreshInspectorFrameReadout();
    }

    _refreshInspectorFrameReadout() {
        if (!this.inspectorFrameText || typeof this.inspectorFrameText.setText !== 'function') return;
        const frames = this.inspectorAnimFrames;
        const total = Math.max(1, frames.length);
        let curIdx = this.stepFrameOffset % total;
        const sp = this.inspectorMainSprite;
        if (!this.isPaused && sp && sp.anims && sp.anims.currentFrame && typeof sp.anims.currentFrame.index === 'number') {
            curIdx = Math.max(0, (sp.anims.currentFrame.index - 1) % total);
            this.stepFrameOffset = curIdx;
        }
        const status = this.isPaused ? 'PAUSE' : 'PLAY';
        this.inspectorFrameText.setText(`FRAME ${curIdx + 1}/${total} [${status}]`);
    }

    update(time, delta) {
        if (this.showcaseMode === 'inspector' && this.inspectorMainSprite) {
            this._refreshInspectorFrameReadout();
            if (this.inspectorEquipSprites.length > 0) {
                const profiles = (typeof EQUIP_KINEMATIC_PROFILES !== 'undefined') ? EQUIP_KINEMATIC_PROFILES : null;
                const prof = (profiles && profiles[this.inspectorAnimKind]) || [{ dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 }];
                const k = prof[this.stepFrameOffset % prof.length] || prof[0];
                const z = this.previewZoom || 2;
                const sx = this.inspectorStagePos.x;
                const sy = this.inspectorStagePos.y;
                this.inspectorEquipSprites.forEach(({ sprite, slot }) => {
                    if (!sprite || !sprite.active) return;
                    const dy = slot === 'feet' ? 0 : (slot === 'weapon' ? k.weaponDy : k.dy);
                    const dx = slot === 'back' ? k.capeDx : (slot === 'weapon' ? k.dx : 0);
                    sprite.setPosition(Math.round(sx + dx * z), Math.round(sy + dy * z));
                    if (typeof sprite.setRotation === 'function') sprite.setRotation(slot === 'weapon' ? k.rot * 0.5 : 0);
                });
            }
        }
        if (this.showcaseMode === 'sandbox' && this.sandboxPlayer && typeof this.sandboxPlayer.update === 'function') {
            this.sandboxPlayer.update(typeof delta === 'number' ? delta : 16);
            if (this.sandboxNpcController && typeof this.sandboxNpcController.update === 'function') {
                this.sandboxNpcController.update(typeof delta === 'number' ? delta : 16, this.sandboxPlayer);
            }
            if (this.sandboxShadow) {
                this.sandboxShadow.setPosition(this.sandboxPlayer.x, this.sandboxPlayer.y);
                this.sandboxShadow.setDepth(Math.floor(this.sandboxPlayer.y) - 0.5);
            }
            const px = this.sandboxPlayer.x, py = this.sandboxPlayer.y - 24, fy = this.sandboxPlayer.y;
            this.sandboxOccluders.forEach((o) => {
                const s = o.sprite;
                const inX = Math.abs(px - s.x) < s.displayWidth * 0.45;
                const inY = py > (s.y - s.displayHeight) && fy < o.baseY;
                s.setAlpha(inX && inY ? 0.42 : 1.0);
            });
        }
    }
}

if (typeof window !== 'undefined') {
    window.CharacterShowcaseScene = CharacterShowcaseScene;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CharacterShowcaseScene;
}
