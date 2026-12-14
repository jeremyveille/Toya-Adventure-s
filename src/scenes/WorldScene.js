class OcclusionManager {
    constructor(scene) {
        this.scene = scene;
        this.occluders = [];
    }

    register(sprite, bounds, targetAlpha = 0.35, baseY = null) {
        let bY = baseY !== null ? baseY : (bounds ? bounds.maxY : sprite.y);
        this.occluders.push({
            sprite,
            bounds: bounds || {
                minX: sprite.x - sprite.displayWidth * sprite.originX,
                maxX: sprite.x + sprite.displayWidth * (1 - sprite.originX),
                minY: sprite.y - sprite.displayHeight * sprite.originY,
                maxY: sprite.y + sprite.displayHeight * (1 - sprite.originY)
            },
            targetAlpha,
            baseY: bY,
            isOccluding: false
        });
    }

    update(player) {
        if (!player || !player.active) return;
        const px = player.x;
        const py = player.y - 18; // Torse / tête du joueur
        const footY = player.y;

        for (let i = 0; i < this.occluders.length; i++) {
            const occ = this.occluders[i];
            if (!occ.sprite || !occ.sprite.active) continue;

            const b = occ.bounds;
            // Joueur est dans l'emprise horizontale et verticale du toit/feuillage
            // ET le joueur est au sol au nord de la base de l'élément (derrière)
            const inBounds = px >= b.minX && px <= b.maxX && py >= b.minY && py <= b.maxY;
            const isBehind = footY < occ.baseY;
            const shouldOcclude = inBounds && isBehind;

            if (shouldOcclude !== occ.isOccluding) {
                occ.isOccluding = shouldOcclude;
                this.scene.tweens.killTweensOf(occ.sprite);
                this.scene.tweens.add({
                    targets: occ.sprite,
                    alpha: shouldOcclude ? occ.targetAlpha : 1.0,
                    duration: 180,
                    ease: 'Linear'
                });
            }
        }
    }
}

class WorldScene extends Phaser.Scene {
    constructor() {
        super('WorldScene');
    }

    init(data) {
        const safeData = (data && typeof data === 'object') ? data : {};
        const savedMap = (typeof window !== 'undefined' && window.gameState && window.gameState.currentMap && typeof MapsData !== 'undefined' && MapsData[window.gameState.currentMap])
            ? window.gameState.currentMap
            : null;
        this.targetMapName = safeData.map || savedMap || (typeof window !== 'undefined' && window.__BROWSER_BOOT_MAP__) || "Village";
        this.spawnOverride = safeData.spawn || null;
        this._fromPlatformer = Boolean(safeData.fromPlatformer);
        this.isDead = false;
        this._isTransitioning = false;
    }

    _cleanupSceneSystems() {
        if (this.events && typeof this.events.off === 'function') {
            if (this._onEnemyDefeated) {
                this.events.off('EnemyDefeated', this._onEnemyDefeated, this);
                this._onEnemyDefeated = null;
            }
            if (this._onWake) {
                this.events.off('wake', this._onWake, this);
                this._onWake = null;
            }
            if (this._onScenePauseOrResume) {
                this.events.off('pause', this._onScenePauseOrResume, this);
                this.events.off('resume', this._onScenePauseOrResume, this);
                this._onScenePauseOrResume = null;
            }
            if (this._cleanupBound) {
                this.events.off('shutdown', this._cleanupSceneSystems, this);
                this.events.off('destroy', this._cleanupSceneSystems, this);
                this._cleanupBound = false;
            }
        }
        if (this.input && this.input.keyboard && typeof this.input.keyboard.off === 'function' && this._onKeyDownE) {
            this.input.keyboard.off('keydown-E', this._onKeyDownE, this);
            this._onKeyDownE = null;
        }
        if (this.input && typeof this.input.off === 'function') {
            if (this._onWorldPointerMove) {
                this.input.off('pointermove', this._onWorldPointerMove, this);
                this._onWorldPointerMove = null;
            }
            if (this._onWorldPointerDown) {
                this.input.off('pointerdown', this._onWorldPointerDown, this);
                this._onWorldPointerDown = null;
            }
            if (this._onWorldPointerUp) {
                this.input.off('pointerup', this._onWorldPointerUp, this);
                this._onWorldPointerUp = null;
            }
        }
        if (this._destMarkerGraphics && typeof this._destMarkerGraphics.destroy === 'function') {
            this._destMarkerGraphics.destroy();
        }
        this._destMarkerGraphics = null;
        if (this._targetRingGraphics && typeof this._targetRingGraphics.destroy === 'function') {
            this._targetRingGraphics.destroy();
        }
        this._targetRingGraphics = null;
        if (this._aoePreviewGraphics && typeof this._aoePreviewGraphics.destroy === 'function') {
            this._aoePreviewGraphics.destroy();
        }
        this._aoePreviewGraphics = null;
        if (this._tutorialAffordanceGraphics && typeof this._tutorialAffordanceGraphics.destroy === 'function') {
            this._tutorialAffordanceGraphics.destroy();
        }
        this._tutorialAffordanceGraphics = null;
        if (this._tutorialPingGraphics && typeof this._tutorialPingGraphics.destroy === 'function') {
            this._tutorialPingGraphics.destroy();
        }
        this._tutorialPingGraphics = null;
        this._activeTutorialTarget = null;
        this._tutorialPingTarget = null;
        this._tutorialCueLevel = 0;
        this._tutorialStuckTimerMs = 0;
        this.pathfinding = null;
        this.pendingAction = null;
        this.selectedTarget = null;
        this.activeTargetingSkill = null;
        this._isHoldingMove = false;
        this._destMarkerState = null;
        if (typeof window !== 'undefined' && window.cursorManager && typeof window.cursorManager.clearHover === 'function') {
            window.cursorManager.clearHover();
        }
        if (this.ambientLife && typeof this.ambientLife.destroy === 'function') {
            this.ambientLife.destroy(true);
        }
        this.ambientLife = null;
        if (this.animationManager && typeof this.animationManager.destroy === 'function') {
            this.animationManager.destroy();
        }
        this.animationManager = null;
        if (this.interactionManager && typeof this.interactionManager.clear === 'function') {
            this.interactionManager.clear();
        }
        this.interactionManager = null;
        if (this.depthSortSystem && typeof this.depthSortSystem.destroy === 'function') {
            this.depthSortSystem.destroy();
        }
        this.depthSortSystem = null;
        this.depthSort = null;
        this.workbench = null;
        this.gate = null;
        this.passageGate = null;
        this.stele = null;
        this.resourceNodes = [];
        this.pickups = [];
        this.ambientNPCs = [];
        this.tutorialTexts = [];
        this._interactHandledByKeyDown = false;
        this._swingHitNodes = new Set();
    }

    preload() {
        this.load.spritesheet('hero', 'assets/hero_spritesheet.png', { frameWidth: 341, frameHeight: 256 });
        this.load.image('enemy', 'assets/enemy.png');

        let _preloadAssets = (typeof preloadSceneAssets === 'function')
            ? preloadSceneAssets
            : (typeof window !== 'undefined' && typeof window.preloadSceneAssets === 'function')
                ? window.preloadSceneAssets
                : null;
        if (!_preloadAssets && typeof require === 'function') {
            try {
                _preloadAssets = require('../data/assets.js').preloadSceneAssets;
            } catch (e1) {
                try {
                    _preloadAssets = require('./src/data/assets.js').preloadSceneAssets;
                } catch (e2) {
                    try {
                        _preloadAssets = require('../src/data/assets.js').preloadSceneAssets;
                    } catch (e3) {
                        _preloadAssets = null;
                    }
                }
            }
        }
        if (_preloadAssets) {
            _preloadAssets(this, ['character', 'prop', 'vfx', 'monster', 'item', 'ui', 'terrain', 'equipment', 'resource']);
        }
    }

    create() {
        this._cleanupSceneSystems();

        this.currentMapData = MapsData[this.targetMapName];
        const ts = this.currentMapData.tileSize;
        this.isIndoorMap = Boolean(
            (this.currentMapData && (this.currentMapData.isIndoor || this.currentMapData.biome === 'interior')) ||
            this.targetMapName === "House1"
        );
        
        const layout = this.currentMapData.layoutText;
        const height = layout.length;
        const width = layout[0].length;

        this.physics.world.setBounds(0, 0, width * ts, height * ts);
        if (this.physics.world.gravity) {
            this.physics.world.gravity.y = 0;
        }

        this.walls = this.physics.add.staticGroup();
        this.interactiveZones = this.physics.add.staticGroup();
        this.enemies = this.physics.add.group();
        this.enemyBullets = this.physics.add.group();
        this.physics.add.collider(this.enemyBullets, this.walls, (b) => {
            if (b && b.active && typeof b.destroy === 'function') b.destroy();
        }, null, this);
        this.bossGroup = this.physics.add.group();
        this.resourceGroup = this.physics.add.staticGroup();
        this.doorGroup = this.physics.add.staticGroup();
        this.pickupGroup = this.physics.add.group();
        this.pickups = [];
        this.resourceNodes = [];
        this.ambientNPCs = [];
        this.workbench = null;
        this.gate = null;
        this.passageGate = null;
        this._lastContextPrompt = '';

        // Gestionnaire d'occlusion dynamique pour toits et feuillages
        this.occlusionManager = new OcclusionManager(this);

        // Systèmes 2.5D modulaires (protégés pour compatibilité harness Node)
        this.depthSortSystem = (typeof DepthSortSystem !== 'undefined') ? new DepthSortSystem(this) : null;
        this.depthSort = this.depthSortSystem;
        this.interactionManager = (typeof InteractionManager !== 'undefined') ? new InteractionManager(this) : null;
        if (this.interactionManager && typeof this.interactionManager.pickWorldTarget === 'function') {
            const origPickWorldTarget = this.interactionManager.pickWorldTarget.bind(this.interactionManager);
            this.interactionManager.pickWorldTarget = (wx, wy, sc = this.interactionManager.scene) => {
                const picked = origPickWorldTarget(wx, wy, sc);
                if (picked && picked.kind !== 'resource' && picked.kind !== 'door') {
                    return picked;
                }
                const targetScene = sc || this;
                if (targetScene && targetScene.interactiveZones && typeof targetScene.interactiveZones.getChildren === 'function') {
                    const zones = targetScene.interactiveZones.getChildren();
                    let bestPassageZone = null;
                    let bestDist = Infinity;
                    for (let i = 0; i < zones.length; i++) {
                        const z = zones[i];
                        if (!z || z.active === false || !z.platformerPassageData) continue;
                        const d = Math.hypot(wx - z.x, wy - (z.y - 12));
                        if (d <= 44 && d < bestDist) {
                            bestDist = d;
                            bestPassageZone = z;
                        }
                    }
                    if (bestPassageZone) {
                        const passage = bestPassageZone.platformerPassageData;
                        return {
                            kind: 'platformer_entrance',
                            target: bestPassageZone,
                            x: bestPassageZone.x,
                            y: bestPassageZone.y,
                            cursor: 'open',
                            interactRange: passage.interactionRadius || 76,
                            highlightRadius: 28,
                            label: passage.name || 'Descendre dans les profondeurs',
                            canInteract: true
                        };
                    }
                }
                return picked;
            };
        }
        this.ambientLife = (typeof AmbientLifeSystem !== 'undefined' && !this.isIndoorMap)
            ? new AmbientLifeSystem(this, { worldWidth: width * ts, worldHeight: height * ts })
            : null;
        this.animationManager = (typeof AnimationManager !== 'undefined')
            ? new AnimationManager(this)
            : null;
        if (this.animationManager) {
            this.animationManager.registerAll();
        }

        // 1. Génération des textures pixel-art volumétriques 2.5D (fallback si asset non chargé)
        this.generateTextures(ts);
        // Filtrage nearest-neighbor strict sur toutes les textures chargées (zéro flou / anti-aliasing)
        if (this.textures && this.textures.list && typeof Phaser !== 'undefined' && Phaser.Textures && Phaser.Textures.FilterMode) {
            Object.values(this.textures.list).forEach(tex => {
                if (tex && typeof tex.setFilter === 'function' && tex.key !== '__DEFAULT' && tex.key !== '__MISSING') {
                    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
                }
            });
        }

        // 1B. Système de découverte & zones de danger (MapDiscoverySystem)
        const savedDiscovery = (typeof window !== 'undefined' && window.gameState) ? window.gameState.discoveryData : null;
        if (typeof MapDiscoverySystem !== 'undefined') {
            this.mapDiscovery = new MapDiscoverySystem(savedDiscovery);
        } else {
            this.mapDiscovery = null;
        }
        this.hasCrossedBridge = false;
        this.hasHarvestedResource = false;

        // 2. Rendu du terrain 2.5D via TerrainRenderer (tileset 64px ou fallback Graphics)
        if (typeof TerrainRenderer !== 'undefined') {
            this.terrainRenderer = new TerrainRenderer(this);
            this.terrainRenderer.renderMap(
                this.currentMapData,
                this.targetMapName,
                (cx, cy, w, h) => this.createWall(cx, cy, w, h),
                (cx, cy, size) => this.createIndoorWall(cx, cy, size),
                this.doorGroup
            );
        } else {
            let terrainGraphics = this.add.graphics();
            terrainGraphics.setDepth(0);
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const cell = layout[y][x];
                    const px = x * ts, py = y * ts, cx = px + ts / 2, cy = py + ts / 2;
                    if (cell === 'W') { this.createWall(cx, cy, ts); }
                    else if (cell === 'w') { this.createIndoorWall(cx, cy, ts); }
                }
            }
        }
        
        let spawnX = ts * 5 + ts/2, spawnY = ts * 3 + ts/2;
        let houseCells = [];

        // 3. Placement des objets 2.5D, PNJ, ressources et ennemis (Depth Y-sorting unifié)
        for(let y = 0; y < height; y++) {
            for(let x = 0; x < width; x++) {
                let cell = layout[y][x];
                let px = x * ts;
                let py = y * ts;
                let cx = px + ts/2;
                let cy = py + ts/2;

                if (cell === 'T') {
                    this.createTree(cx, cy, ts, false, x, y, layout, width, height);
                } else if (cell === 't') {
                    this.createTree(cx, cy, ts, true, x, y, layout, width, height);
                } else if (cell === 'C') {
                    this.createCliff(cx, cy, ts, x, y, layout, width, height);
                } else if (cell === 'H') {
                    houseCells.push({x, y});
                } else if (cell === 'R') {
                    this.createRuin(cx, cy, ts, false);
                } else if (cell === 'r') {
                    this.createResource(cx, cy, ts, 'rock');
                } else if (cell === 'S') {
                    spawnX = cx;
                    spawnY = cy;
                } else if (cell === 'N') {
                    this.createNPC(cx, cy, ts, this.currentMapData.npcsData['N']);
                } else if (cell === 'E') {
                    if (this.targetMapName === 'AncientSanctuary') {
                        const isWest = x < Math.floor(width / 2);
                        this.createEnemy(cx, cy, isWest ? 'skeleton' : 'ancient_spirit', {
                            hp: isWest ? 55 : 45,
                            loot: isWest
                                ? { itemId: 'copper', name: 'Minerai de Cuivre', qty: 1, iconKey: 'item_copper' }
                                : { itemId: 'crystal', name: 'Cristal Runique', qty: 1, iconKey: 'item_crystal' }
                        });
                    } else {
                        this.createEnemy(cx, cy, 'minor');
                    }
                } else if (cell === 'b') {
                    // Correctif Bug M4 : 'b' minuscule pour buisson récoltable
                    this.createResource(cx, cy, ts, 'bush');
                } else if (cell === 'o') {
                    const chestTemplate = this.currentMapData.chestsData && this.currentMapData.chestsData['o'];
                    if (chestTemplate) {
                        const chestClone = Object.assign({}, chestTemplate);
                        this.createChest(cx, cy, ts, chestClone);
                    }
                } else if (cell === '>') {
                    const signSprite = this.createProp(cx, cy, ts, 'tex_sign');
                    this.createWall(cx, cy + ts * 0.28, 14, 10);
                    if (this.interactionManager && signSprite) {
                        const signText = this.targetMapName === 'Clairiere'
                            ? (x > 18
                                ? "Sortie de la Clairière  |  Vers la suite de l'aventure"
                                : "Est : Le Vieux Sentier  |  Nord : Cabane & Établi")
                            : "Sud : Pont des Frontières & Terres Sauvages";
                        this.interactionManager.register(signSprite, {
                            id: `sign_${x}_${y}`,
                            type: 'examine',
                            radius: 68,
                            priority: 0,
                            label: 'Lire le panneau',
                            onInteract: () => {
                                this.events.emit('StartDialogue', 'Panneau', signText, () => {});
                            }
                        });
                    }
                } else if (cell === 'x') {
                    this.createProp(cx, cy, ts, 'tex_fence');
                    this.createWall(cx, cy + ts * 0.2, 44, ts * 0.4);
                }
            }
        }

        // Ressources supplémentaires définies par métadonnées (ex: souches, fibres, herbes, baies)
        if (Array.isArray(this.currentMapData.extraResources)) {
            this.currentMapData.extraResources.forEach(res => {
                const rcx = res.tileX * ts + ts / 2;
                const rcy = res.tileY * ts + ts / 2;
                this.createResource(rcx, rcy, ts, res.type || 'herb', res);
            });
        }

        // Établi de craft et barrière de passage (Clairière des Premiers Pas)
        if (this.currentMapData.workbench) {
            this.createWorkbench(this.currentMapData.workbench, ts);
        }
        if (this.currentMapData.gate) {
            this.createClearingGate(this.currentMapData.gate, ts);
        }
        if (this.currentMapData.altar) {
            this.createAltar(this.currentMapData.altar, ts);
        }
        if (this.currentMapData.stele) {
            this.createStele(this.currentMapData.stele, ts);
        }

        // Détails naturels déterministes au sol (fleurs, fougères, racines, champignons — zéro répétition aléatoire)
        if (!this.isIndoorMap && (this.targetMapName === "Village" || this.targetMapName === "Clairiere") &&
            this.textures && typeof this.textures.exists === 'function') {
            const hasTex = (k) => this.textures.exists(k);
            for (let y = 1; y < height - 1; y++) {
                for (let x = 1; x < width - 1; x++) {
                    if (layout[y][x] !== '.') continue;
                    // Éviter l'encombrement directement autour du spawn, des bâtiments ou des chemins
                    const nearPathOrBld = layout[y - 1][x] === 'H' || layout[y + 1][x] === 'H' ||
                        layout[y][x - 1] === 'S' || layout[y][x + 1] === 'S' || layout[y - 1][x] === 'S';
                    if (nearPathOrBld) continue;

                    const adjTree = layout[y - 1][x] === 'T' || layout[y + 1][x] === 'T' ||
                        layout[y][x - 1] === 'T' || layout[y][x + 1] === 'T' ||
                        layout[y - 1][x] === 't' || layout[y + 1][x] === 't';
                    const h = Math.abs((x * 73 + y * 139 + x * y * 19)) % 97;
                    const ox = ((x * 23 + y * 11) % 21) - 10;
                    const oy = ((x * 13 + y * 29) % 17) - 8;
                    const dx = x * ts + ts / 2 + ox;
                    const dy = y * ts + ts * 0.65 + oy;

                    if (adjTree && h < 8 && hasTex('prop_fern')) {
                        const fn = this.add.sprite(dx, dy, 'prop_fern');
                        fn.setOrigin(0.5, 0.85);
                        fn.setScale(0.5);
                        fn.setDepth(2.4);
                    } else if (adjTree && h >= 8 && h < 13 && hasTex('prop_mushroom_patch')) {
                        const ms = this.add.sprite(dx, dy, 'prop_mushroom_patch');
                        ms.setOrigin(0.5, 0.85);
                        ms.setScale(0.5);
                        ms.setDepth(2.4);
                    } else if (adjTree && h === 14 && hasTex('prop_roots')) {
                        const rt = this.add.sprite(dx, dy, 'prop_roots');
                        rt.setOrigin(0.5, 0.85);
                        rt.setScale(0.5);
                        rt.setDepth(2.3);
                    } else if (!adjTree && h >= 20 && h < 24 && hasTex('prop_flower_patch')) {
                        const fl = this.add.sprite(dx, dy, 'prop_flower_patch');
                        fl.setOrigin(0.5, 0.85);
                        fl.setScale(0.5);
                        fl.setDepth(2.4);
                    } else if (!adjTree && h === 31 && hasTex('prop_flower_wild')) {
                        const fw = this.add.sprite(dx, dy, 'prop_flower_wild');
                        fw.setOrigin(0.5, 0.85);
                        fw.setScale(0.5);
                        fw.setDepth(2.4);
                    }
                }
            }
        }

        // Bâtiments 2.5D en volume avec toits praticables et occlusion
        this.buildHouses(houseCells, ts);

        // Bâtiments, décors, PNJ et portails supplémentaires data-driven (Village vivant & Donjons)
        if (Array.isArray(this.currentMapData.extraBuildings)) {
            this.currentMapData.extraBuildings.forEach(bld => this.createExtraBuilding(bld, ts));
        }
        if (Array.isArray(this.currentMapData.extraProps)) {
            this.currentMapData.extraProps.forEach(prp => this.createExtraProp(prp, ts));
        }
        if (this.currentMapData.journal) {
            const jCfg = this.currentMapData.journal;
            const alreadyRegistered = Boolean(
                this.interactionManager &&
                Array.isArray(this.interactionManager.interactables) &&
                this.interactionManager.interactables.some(it => it && it.id === jCfg.id)
            );
            if (!alreadyRegistered) {
                const jx = jCfg.tileX * ts + ts / 2;
                const jy = jCfg.tileY * ts + ts / 2;
                const jZone = this.add.zone(jx, jy, ts * 1.15, ts * 1.15);
                this.physics.add.existing(jZone, true);
                jZone.signText = jCfg.text || '';
                jZone.examineData = {
                    id: jCfg.id || 'cabin_journal',
                    title: jCfg.title || 'Carnet',
                    text: jCfg.text || ''
                };
                if (this.interactiveZones) this.interactiveZones.add(jZone);
                if (this.interactionManager) {
                    this.interactionManager.register(jZone, {
                        id: jZone.examineData.id,
                        type: 'examine',
                        radius: jCfg.interactionRadius || 78,
                        priority: 1,
                        label: `Lire : ${jZone.examineData.title}`,
                        onInteract: () => this._handleExamineInteraction(jZone.examineData)
                    });
                }
            }
        }
        if (Array.isArray(this.currentMapData.extraNPCs)) {
            this.currentMapData.extraNPCs.forEach(npc => {
                this.createNPC(npc.tileX * ts + ts / 2, npc.tileY * ts + ts / 2, ts, npc);
            });
        }
        if (Array.isArray(this.currentMapData.extraEnemies)) {
            this.currentMapData.extraEnemies.forEach(en => {
                this.createEnemy(en.tileX * ts + ts / 2, en.tileY * ts + ts / 2, en.type || 'minor', en);
            });
        }
        if (Array.isArray(this.currentMapData.extraDoors)) {
            this.currentMapData.extraDoors.forEach(dr => this.createExtraDoor(dr, ts));
        }
        if (Array.isArray(this.currentMapData.platformerPassages)) {
            this.currentMapData.platformerPassages.forEach(p => this.createPlatformerPassage(p, ts));
        }
        if (Array.isArray(this.currentMapData.waterfalls)) {
            this.currentMapData.waterfalls.forEach(wf => this.createWaterfall(wf, ts));
        }

        // --- JOUEUR (Ancrage 2.5D aux pieds) ---
        if (this.spawnOverride) {
            spawnX = this.spawnOverride.x * ts + ts/2;
            spawnY = this.spawnOverride.y * ts + ts/2;
        }
        this.player = new Player(this, spawnX, spawnY, 'hero');
        this.player.setDepth(Math.floor(this.player.y));
        
        // Ombre portée harmonisée sous les pieds du joueur (identique aux PNJ humanoïdes)
        this.playerShadow = this.add.sprite(this.player.x, this.player.y, 'tex_shadow');
        this.playerShadow.setScale(0.85, 0.55);
        this.playerShadow.setDepth(Math.floor(this.player.y) - 0.5);

        if (this.depthSortSystem) {
            this.depthSortSystem.register(this.player, {
                shadow: this.playerShadow,
                syncShadowPosition: true
            });
        }

        // --- AMBIANCE & POST-PROCESSING 2.5D (léger pour garder des couleurs vives) ---
        let overlayColor = this.isIndoorMap ? 0x000000 : 0xffc864;
        let overlayAlpha = this.isIndoorMap ? 0.25 : 0.05;
        let overlay = this.add.rectangle(0, 0, width * ts, height * ts, overlayColor, overlayAlpha).setOrigin(0,0);
        overlay.setBlendMode(this.isIndoorMap ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD);
        overlay.setDepth(9000);

        if (this.ambientLife) {
            this.ambientLife.populateForMap(this.currentMapData, this.targetMapName);
        }

        if (this.targetMapName === 'Clairiere' && this.add && typeof this.add.graphics === 'function') {
            // Indice lumineux discret à l'entrée du Bosquet Caché (10, 3) sans texte ni encombrement
            const sx = 10 * ts + ts * 0.5;
            const sy = 3 * ts + ts * 0.55;
            const glimmer = this.add.graphics().setDepth(3.5);
            glimmer.fillStyle(0xffe37d, 0.32);
            glimmer.fillCircle(Math.round(sx - 6), Math.round(sy - 4), 4);
            glimmer.fillCircle(Math.round(sx + 8), Math.round(sy + 4), 3);
            const reduced = Boolean(window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
            if (!reduced && this.tweens && typeof this.tweens.add === 'function') {
                this.tweens.add({ targets: glimmer, alpha: 0.35, duration: 1400, yoyo: true, repeat: -1 });
            }
        }

        if (this.targetMapName === "Village") {
            let particles = this.add.particles('tex_leaf');
            particles.setDepth(9001);
            particles.createEmitter({
                x: { min: 0, max: width * ts },
                y: { min: 0, max: height * ts },
                lifespan: 6000,
                speedY: { min: 10, max: 20 },
                speedX: { min: -15, max: 15 },
                alpha: { start: 1, end: 0 },
                quantity: 1,
                frequency: 800
            });
        }

        // --- CAMERA 2.5D ---
        this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
        this.cameras.main.setBounds(0, 0, width * ts, height * ts);
        this.cameras.main.setDeadzone(40, 30);
        this.cameras.main.setZoom(this.isIndoorMap ? 1.5 : 1.25);
        this.cameras.main.roundPixels = true;

        // --- COLLISIONS & PHYSIQUE ---
        this.physics.add.collider(this.player, this.walls);
        this.physics.add.collider(this.enemies, this.walls);
        this.physics.add.overlap(this.player.weaponHitbox, this.enemies, this.hitMinorEnemy, null, this);
        this.physics.add.overlap(this.player.weaponHitbox, this.resourceGroup, this.hitResource, null, this);
        this.physics.add.overlap(this.player, this.enemies, this.handleEnemyContact, null, this);
        this.physics.add.overlap(this.player, this.doorGroup, this.enterDoor, null, this);
        this.physics.add.overlap(this.player, this.bossGroup, this.startBossBattle, null, this);
        this.physics.add.overlap(this.player, this.pickupGroup, this.collectPickup, null, this);

        // Spawn boss si configuré sur la carte et non vaincu
        if (this.currentMapData.bossData) {
            const bossDefeated = window.gameState && window.gameState.inventory && window.gameState.inventory.some(i => i.id === 'boss_trophy');
            if (!bossDefeated) {
                this.createBoss(this.currentMapData.bossData, ts);
            }
        }

        // Attachement de l'InputManager centralisé (Clavier / Souris / Manette)
        if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.attachScene === 'function') {
            window.inputManager.attachScene(this);
        }

        // Suivi de défaite d'ennemi (découverte Village + objectifs de quête Clairière + anti-soft-lock)
        this._onEnemyDefeated = (enemy, info) => {
            if (this.targetMapName === 'Village' && this.mapDiscovery && Array.isArray(this.currentMapData.landmarks)) {
                const ruinsLm = this.currentMapData.landmarks.find(l => l.id === 'ancient_ruins');
                if (ruinsLm) {
                    const discovered = this.mapDiscovery.discoverLandmark(this.targetMapName, ruinsLm);
                    if (discovered) {
                        this._syncDiscoveryPersistence();
                        this.events.emit('DiscoveryBanner', `Lieu révélé : ${discovered.name}`, '#ffd54f');
                    }
                }
            }
            const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
            const target = (info && info.questTarget) || (enemy && enemy.questTarget) || 'minor';
            if (gs && this.targetMapName === 'Clairiere' && target === 'clearing_enemy') {
                if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                gs.worldFlags.clairiere_slimes_defeated = (typeof gs.worldFlags.clairiere_slimes_defeated === 'number'
                    ? gs.worldFlags.clairiere_slimes_defeated
                    : 0) + 1;
                if (typeof this._resetTutorialStuckTimer === 'function') {
                    this._resetTutorialStuckTimer();
                }
                if (typeof gs.markTutorialCueDone === 'function' && gs.worldFlags.clairiere_slimes_defeated >= 2) {
                    gs.markTutorialCueDone('combat');
                }
            }
            if (gs && typeof gs.completeQuestGoal === 'function') {
                if (gs.completeQuestGoal('defeat', target)) {
                    this.events.emit('QuestUpdated');
                    this.events.emit('HudDirty');
                }
            }
            if (this.targetMapName === 'Clairiere' && gs && Array.isArray(gs.quests)) {
                const qFs = gs.quests.find(q => q && q.id === 'first_steps');
                const curStep = (qFs && qFs.status === 'active' && Array.isArray(qFs.steps)) ? qFs.steps[qFs.stepIndex || 0] : null;
                const defeatStepActive = Boolean(curStep && curStep.id === 'defeat_trail_enemies');
                const defeats = (gs.worldFlags && typeof gs.worldFlags.clairiere_slimes_defeated === 'number')
                    ? gs.worldFlags.clairiere_slimes_defeated
                    : 0;
                const aliveEnemies = (this.enemies && typeof this.enemies.getChildren === 'function')
                    ? this.enemies.getChildren().filter(e => e && e.active && !e.isDead && (typeof e.hp !== 'number' || e.hp > 0))
                    : [];
                if (defeatStepActive && aliveEnemies.length === 0 && defeats < 2 && this.time && typeof this.time.delayedCall === 'function') {
                    const mapTs = (this.currentMapData && this.currentMapData.tileSize) || 64;
                    this.time.delayedCall(900, () => {
                        if (!this.enemies || this._isTransitioning) return;
                        const stillAlive = this.enemies.getChildren().filter(e => e && e.active && !e.isDead && (typeof e.hp !== 'number' || e.hp > 0));
                        const curDefeats = (gs.worldFlags && typeof gs.worldFlags.clairiere_slimes_defeated === 'number')
                            ? gs.worldFlags.clairiere_slimes_defeated
                            : 0;
                        if (stillAlive.length === 0 && curDefeats < 2) {
                            this.createEnemy(24 * mapTs + mapTs / 2, 13 * mapTs + mapTs / 2, 'minor', { questTarget: 'clearing_enemy' });
                        }
                    });
                }
            }
        };
        this.events.on('EnemyDefeated', this._onEnemyDefeated, this);

        this._onWake = () => {
            this.isBossBattleTriggered = false;
            this.cameras.main.fadeIn(500, 255, 255, 255);
            if (typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.attach === 'function') {
                window.inputContextController.attach({
                    uiManager: window.uiManager,
                    inputManager: window.inputManager,
                    hybridUI: window.hybridUI,
                    contextMenuController: window.contextMenuController,
                    worldScene: this,
                    hudScene: this.scene && typeof this.scene.get === 'function' ? this.scene.get('HUDScene') : null
                });
            }
        };
        this.events.on('wake', this._onWake, this);

        this._onScenePauseOrResume = () => {
            this._interactHandledByKeyDown = false;
            this._isHoldingMove = false;
            if (typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.attach === 'function') {
                window.inputContextController.attach({
                    uiManager: window.uiManager,
                    inputManager: window.inputManager,
                    hybridUI: window.hybridUI,
                    contextMenuController: window.contextMenuController,
                    worldScene: this,
                    hudScene: this.scene && typeof this.scene.get === 'function' ? this.scene.get('HUDScene') : null
                });
            }
        };
        if (this.events && typeof this.events.on === 'function') {
            this.events.on('pause', this._onScenePauseOrResume, this);
            this.events.on('resume', this._onScenePauseOrResume, this);
        }

        this._onKeyDownE = () => {
            if (typeof window !== 'undefined' && window.inputContextController &&
                typeof window.inputContextController.isDomBlockingWorldInput === 'function' &&
                window.inputContextController.isDomBlockingWorldInput()) {
                return;
            }
            const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
            const bindings = im && typeof im.getBindings === 'function'
                ? im.getBindings('INTERACT')
                : (im && im.preferences && im.preferences.bindings && im.preferences.bindings.INTERACT);
            if (!im || !Array.isArray(bindings) || bindings.includes('E')) {
                const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
                if (!hud || (!hud.isMenuActive && !hud.isDialogueActive)) {
                    this._interactHandledByKeyDown = true;
                    this.triggerContextInteraction();
                    const isScenePaused = Boolean(
                        this.isPaused ||
                        (this.scene && typeof this.scene.isPaused === 'function' && this.scene.isPaused()) ||
                        (this.sys && typeof this.sys.isPaused === 'function' && this.sys.isPaused())
                    );
                    if (isScenePaused) {
                        this._interactHandledByKeyDown = false;
                    }
                }
            }
        };
        this.input.keyboard.on('keydown-E', this._onKeyDownE, this);

        if (!this._cleanupBound && this.events && typeof this.events.once === 'function') {
            this._cleanupBound = true;
            this.events.once('shutdown', this._cleanupSceneSystems, this);
            this.events.once('destroy', this._cleanupSceneSystems, this);
        }

        if (window.gameState) {
            window.gameState.currentMap = this.targetMapName;
        }
        const tutorialCompleted = Boolean(window.gameState && window.gameState.tutorialState && window.gameState.tutorialState.completed);
        if (this.targetMapName === "Clairiere" && !tutorialCompleted && window.gameState && typeof window.gameState.startQuest === 'function') {
            const hasFirstSteps = Array.isArray(window.gameState.quests) && window.gameState.quests.some(q => q.id === 'first_steps');
            if (!hasFirstSteps) {
                const legacyQ1 = Array.isArray(window.gameState.quests) ? window.gameState.quests.find(q => q.id === 'q1') : null;
                if (legacyQ1 && legacyQ1.status === 'active') {
                    legacyQ1.status = 'not_started';
                }
                window.gameState.startQuest('first_steps');
            }
        }
        // En arrivant au Village depuis la Clairière, réactiver la quête principale du Village si elle avait été mise en attente
        if (this.targetMapName === "Village" && window.gameState && Array.isArray(window.gameState.quests)) {
            const leaveQ = window.gameState.quests.find(q => q && q.id === 'leave_clearing');
            if (leaveQ && leaveQ.status === 'active' && typeof window.gameState.completeQuestGoal === 'function') {
                window.gameState.completeQuestGoal('explore', 'clearing_exit');
            }
            const legacyQ1 = window.gameState.quests.find(q => q && q.id === 'q1');
            if (legacyQ1 && legacyQ1.status === 'not_started') {
                legacyQ1.status = 'active';
            }
        }

        this._spawnPos = { x: this.player.x, y: this.player.y };
        this._hasExploredFromSpawn = false;
        this._clickToMoveEnabled = true;
        this.pendingAction = null;
        this.selectedTarget = null;
        this.activeTargetingSkill = null;
        this.skillCooldowns = {};
        this.hasUsedSkill = false;
        this._mpRegenAccumMs = 0;
        this._isHoldingMove = false;
        this._lastGroundClickAt = 0;
        this._lastGroundClickPos = { x: 0, y: 0 };
        this._lastPointerScreen = { x: 400, y: 300 };
        this._destMarkerState = null;

        // Grille A* synchronisée sur les murs/obstacles réels de la carte
        this.pathfinding = (typeof PathfindingManager !== 'undefined') ? new PathfindingManager(this) : null;
        if (this.targetMapName === 'Clairiere' && this.gate && !this.gate.isOpen && this._shouldClearingGateBeOpen()) {
            this.openClearingGate({ silent: true });
        }
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.attachWorldScene === 'function') {
            window.uiManager.attachWorldScene(this);
        }
        if (typeof window !== 'undefined' && window.inputContextController && typeof window.inputContextController.attach === 'function') {
            window.inputContextController.attach({
                uiManager: window.uiManager,
                inputManager: window.inputManager,
                hybridUI: window.hybridUI,
                contextMenuController: window.contextMenuController,
                worldScene: this,
                hudScene: this.scene && typeof this.scene.get === 'function' ? this.scene.get('HUDScene') : null
            });
        }
        this._initMouseWorldControls();

        this.scene.launch('HUDScene');
        if (this.targetMapName === "Village" && !tutorialCompleted) {
            this.setupTutorial();
        } else if (this.targetMapName === "Clairiere" && !tutorialCompleted) {
            this.setupClearingTutorial();
        }
        this.updateDiscovery(true);
        this._syncWorldMusic();
        if (this._fromPlatformer && this.cameras && this.cameras.main && typeof this.cameras.main.fadeIn === 'function') {
            this.cameras.main.fadeIn(300, 0, 0, 0);
        }
    }

    _syncWorldMusic(dangerLevelOverride = null) {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.playMusic === 'function') {
            const currentZoneDanger = (this.mapDiscovery && this.mapDiscovery.currentZone && this.mapDiscovery.currentZone.dangerLevel)
                ? this.mapDiscovery.currentZone.dangerLevel
                : null;
            const mapDanger = (this.currentMapData && this.currentMapData.dangerLevel) ? this.currentMapData.dangerLevel : 'peaceful';
            const dangerLevel = dangerLevelOverride || currentZoneDanger || mapDanger;
            let resolved = { trackId: 'village', volumeScale: this.isIndoorMap ? 0.65 : 1.0 };
            if (typeof window.audioManager.resolveTrackForContext === 'function') {
                resolved = window.audioManager.resolveTrackForContext(this.targetMapName, dangerLevel, this.isIndoorMap);
            } else if (typeof AudioManager !== 'undefined' && typeof AudioManager.resolveTrackForContext === 'function') {
                resolved = AudioManager.resolveTrackForContext(this.targetMapName, dangerLevel, this.isIndoorMap);
            }
            if (resolved && resolved.trackId) {
                window.audioManager.playMusic(resolved.trackId, { volumeScale: resolved.volumeScale });
            }
        }
    }

    triggerContextInteraction() {
        if (!this.player || !this.player.active) return;
        const hud = this.scene.get('HUDScene');
        if (hud && (hud.isMenuActive || hud.isDialogueActive)) return;
        if (this.interactionManager) {
            const handled = this.interactionManager.triggerBest(this.player, this);
            if (handled) return;
        }
        this.physics.overlap(this.player.interactionHitbox, this.interactiveZones, this.handleInteraction, null, this);
        this.physics.overlap(this.player.interactionHitbox, this.resourceGroup, this.hitResource, null, this);
    }

    collectPickup(player, pickup) {
        if (!pickup || typeof pickup.collect !== 'function') return false;
        const collected = pickup.collect(player, this);
        if (collected && this.events) {
            this.events.emit('InventoryUpdated');
            this.events.emit('QuestUpdated');
            this.events.emit('HudDirty');
        }
        return collected;
    }

    handleEnemyContact(player, enemy) {
        if (!player || !player.active || !enemy || enemy.isDead || !enemy.active) return;
        if (enemy.isLunging && typeof player.takeDamage === 'function') {
            player.takeDamage(enemy.contactDamage || 10, enemy.x, enemy.y);
        }
    }

    _syncDiscoveryPersistence() {
        if (this.mapDiscovery && typeof window !== 'undefined' && window.gameState) {
            window.gameState.discoveryData = this.mapDiscovery.serialize();
            if (typeof window.gameState.save === 'function') {
                window.gameState.save();
            }
        }
    }

    updateDiscovery(isInitial = false) {
        if (!this.mapDiscovery || !this.player || !this.currentMapData) return;

        if (this.targetMapName === 'Clairiere' && !this._hasExploredFromSpawn) {
            if (!isInitial && this._spawnPos) {
                const distFromSpawn = Math.hypot(this.player.x - this._spawnPos.x, this.player.y - this._spawnPos.y);
                if (distFromSpawn >= 48) {
                    this._hasExploredFromSpawn = true;
                }
            }
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const leaveQuest = (gs && Array.isArray(gs.quests))
            ? gs.quests.find(q => q.id === 'leave_clearing')
            : null;
        const canDiscoverClearingExit = Boolean(leaveQuest && leaveQuest.status === 'active');

        let discoveryMapData = this.currentMapData;
        if (this.targetMapName === 'Clairiere' && Array.isArray(this.currentMapData.landmarks)) {
            const filteredLandmarks = this.currentMapData.landmarks.filter(l => {
                if (l.id === 'clearing_explore' && !this._hasExploredFromSpawn) return false;
                if (l.id === 'clearing_exit' && !canDiscoverClearingExit) return false;
                return true;
            });
            discoveryMapData = Object.assign({}, this.currentMapData, { landmarks: filteredLandmarks });
        }

        const result = this.mapDiscovery.updatePlayerPosition(
            this.targetMapName,
            discoveryMapData,
            this.player.x,
            this.player.y
        );
        if (result.newlyDiscovered.length > 0) {
            this._syncDiscoveryPersistence();
            result.newlyDiscovered.forEach(lm => {
                this.events.emit('DiscoveryBanner', `Découverte : ${lm.name}`, '#ffd54f');
                if (typeof window !== 'undefined' && window.audioManager && window.audioManager.play) {
                    window.audioManager.play('collect');
                }
                if (typeof window !== 'undefined' && window.announce) {
                    window.announce(`Lieu découvert : ${lm.name}`);
                }
                if (!isInitial && gs && typeof gs.completeQuestGoal === 'function') {
                    if (lm.id === 'clearing_peaceful') {
                        if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                        gs.worldFlags.clearing_peaceful_visited = true;
                        if (typeof gs.fastForwardFirstStepsFromAction === 'function') {
                            gs.fastForwardFirstStepsFromAction('explore_peaceful');
                        }
                        if (typeof gs.markTutorialCueDone === 'function') {
                            gs.markTutorialCueDone('explore_clearing');
                        }
                    }
                    const fsBefore = Array.isArray(gs.quests) ? gs.quests.find(q => q && q.id === 'first_steps') : null;
                    const wasFsActive = Boolean(fsBefore && fsBefore.status === 'active');
                    if (gs.completeQuestGoal('explore', lm.id)) {
                        this.events.emit('QuestUpdated');
                        this.events.emit('HudDirty');
                        if (typeof this._resetTutorialStuckTimer === 'function') this._resetTutorialStuckTimer();
                        if (lm.id === 'clearing_stele' && wasFsActive && fsBefore && fsBefore.status === 'completed') {
                            if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                            gs.worldFlags.clearing_stele_inspected = true;
                            if (!gs.tutorialState) gs.tutorialState = {};
                            gs.tutorialState.completed = true;
                            if (typeof gs.markTutorialCueDone === 'function') gs.markTutorialCueDone('stele_exit');
                            if (typeof gs.save === 'function') gs.save();
                            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                                window.audioManager.play('quest');
                            }
                            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                                window.announce('Quête terminée : Premiers Pas dans la Clairière ! Nouvelle quête : Quitter la Clairière des Premiers Pas.');
                            }
                            this.events.emit('DiscoveryBanner', 'Quête terminée ! (+60 XP, +25 Or, Potion ×1)', '#8ae645');
                            this.events.emit('InventoryUpdated');
                        }
                        if (lm.id === 'clearing_exit') {
                            const leaveQ = Array.isArray(gs.quests) && gs.quests.find(q => q.id === 'leave_clearing');
                            if (leaveQ && leaveQ.status === 'completed') {
                                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                                    window.audioManager.play('quest');
                                }
                                this.events.emit('DiscoveryBanner', 'Quête terminée : En route vers la suite !', '#8ae645');
                            }
                        }
                    }
                }
            });
        }
        if (!isInitial && gs && Array.isArray(gs.quests) && typeof gs.completeQuestGoal === 'function' && Array.isArray(this.currentMapData.landmarks)) {
            const ts = this.currentMapData.tileSize || 64;
            let anyExploreCompleted = false;
            gs.quests.forEach(q => {
                if (!q || q.status !== 'active' || !Array.isArray(q.steps)) return;
                const step = q.steps[q.stepIndex || 0];
                if (!step || step.type !== 'explore' || !step.target) return;
                if (this.targetMapName === 'Clairiere' && step.target === 'clearing_explore' && !this._hasExploredFromSpawn) {
                    return;
                }
                const lm = this.currentMapData.landmarks.find(l => l.id === step.target);
                if (!lm) return;
                const lx = (lm.tileX !== undefined ? lm.tileX : 0) * ts + ts / 2;
                const ly = (lm.tileY !== undefined ? lm.tileY : 0) * ts + ts / 2;
                const radius = lm.radius || 128;
                const dist = Math.hypot(this.player.x - lx, this.player.y - ly);
                if (dist <= radius) {
                    if (lm.id === 'clearing_peaceful') {
                        if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                        gs.worldFlags.clearing_peaceful_visited = true;
                    }
                    const wasActiveFs = (q.id === 'first_steps' && q.status === 'active');
                    if (gs.completeQuestGoal('explore', lm.id)) {
                        anyExploreCompleted = true;
                        if (lm.id === 'clearing_stele' && wasActiveFs && q.status === 'completed') {
                            if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                            gs.worldFlags.clearing_stele_inspected = true;
                            if (!gs.tutorialState) gs.tutorialState = {};
                            gs.tutorialState.completed = true;
                            if (typeof gs.markTutorialCueDone === 'function') gs.markTutorialCueDone('stele_exit');
                            if (typeof gs.save === 'function') gs.save();
                            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                                window.audioManager.play('quest');
                            }
                            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                                window.announce('Quête terminée : Premiers Pas dans la Clairière ! Nouvelle quête : Quitter la Clairière des Premiers Pas.');
                            }
                            this.events.emit('DiscoveryBanner', 'Quête terminée ! (+60 XP, +25 Or, Potion ×1)', '#8ae645');
                            this.events.emit('InventoryUpdated');
                        }
                        if (lm.id === 'clearing_exit') {
                            const updatedLeaveQ = gs.quests.find(qq => qq.id === 'leave_clearing');
                            if (updatedLeaveQ && updatedLeaveQ.status === 'completed') {
                                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                                    window.audioManager.play('quest');
                                }
                                this.events.emit('DiscoveryBanner', 'Quête terminée : En route vers la suite !', '#8ae645');
                            }
                        }
                    }
                }
            });
            if (anyExploreCompleted) {
                if (typeof this._resetTutorialStuckTimer === 'function') this._resetTutorialStuckTimer();
                this.events.emit('QuestUpdated');
                this.events.emit('HudDirty');
            }
        }
        if (result.zoneChanged) {
            this.events.emit('ZoneChanged', result.zoneChanged);
            if (!isInitial) {
                this._syncWorldMusic(result.zoneChanged.dangerLevel);
            }
            if (!isInitial && result.zoneChanged.id === 'old_trail' && window.gameState && typeof window.gameState.completeQuestGoal === 'function') {
                if (window.gameState.completeQuestGoal('explore', 'old_trail')) {
                    this.events.emit('QuestUpdated');
                    this.events.emit('HudDirty');
                }
            }
            if (result.zoneChanged.dangerLevel === 'wild') {
                this.hasCrossedBridge = true;
                this.events.emit('DiscoveryBanner', `${result.zoneChanged.zoneName} (${result.zoneChanged.dangerLabel})`, result.zoneChanged.color);
                if (typeof window !== 'undefined' && window.announce) {
                    window.announce(`Entrée dans ${result.zoneChanged.zoneName}, ${result.zoneChanged.dangerLabel}`);
                }
            }
        } else if (isInitial && this.mapDiscovery && this.mapDiscovery.currentZone) {
            this.events.emit('ZoneChanged', this.mapDiscovery.currentZone);
        }
    }

    createWall(cx, cy, width, height = width) {
        let wall = this.add.zone(cx, cy, width, height);
        this.physics.add.existing(wall, true);
        this.walls.add(wall);
        return wall;
    }

    _applyDepth(target, offset = 0, options = null) {
        if (!target) return 0;
        if (typeof DepthSortSystem !== 'undefined' && DepthSortSystem) {
            return DepthSortSystem.applyYDepth(target, offset, options);
        }
        const baseY = (options && typeof options.baseY === 'number') ? options.baseY : (target.y || 0);
        const depth = Math.floor(baseY) + offset;
        if (typeof target.setDepth === 'function') target.setDepth(depth);
        else target.depth = depth;
        if (options && options.shadow) {
            const sDepth = Math.floor(baseY) + (options.shadowOffset !== undefined ? options.shadowOffset : -0.5);
            if (typeof options.shadow.setDepth === 'function') options.shadow.setDepth(sDepth);
            else options.shadow.depth = sDepth;
        }
        return depth;
    }

    createProp(cx, cy, ts, tex) {
        let sprite = this.add.sprite(cx, cy + ts * 0.2, tex);
        sprite.setOrigin(0.5, 0.85);
        let shadow = this.add.sprite(cx, cy + ts * 0.2, 'tex_shadow');
        shadow.setScale(0.75, 0.55);
        this._applyDepth(sprite, 0, { shadow });
        return sprite;
    }

    createTree(cx, cy, ts, isSmall, tx = null, ty = null, layout = null, width = 0, height = 0) {
        const gridX = (tx !== null) ? tx : Math.floor(cx / ts);
        const gridY = (ty !== null) ? ty : Math.floor(cy / ts);
        const isBorder = Boolean(layout && width > 0 && height > 0 && (gridX === 0 || gridX === width - 1 || gridY === 0 || gridY === height - 1));
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));

        // Micro-décalage organique déterministe pour briser l'effet « grille » sans altérer les couloirs étroits
        const nearInteractive = Boolean(layout && gridX > 0 && gridX < width - 1 && gridY > 0 && gridY < height - 1 && (
            layout[gridY][gridX - 1] === 'd' || layout[gridY][gridX + 1] === 'd' ||
            layout[gridY - 1][gridX] === 'd' || layout[gridY + 1][gridX] === 'd' ||
            layout[gridY][gridX - 1] === 'H' || layout[gridY][gridX + 1] === 'H'
        ));
        const hashVal = Math.abs(Math.imul(gridX + 3, 73856093) ^ Math.imul(gridY + 7, 19349663));
        const jx = nearInteractive ? 0 : (((hashVal % 19) - 9) * (isBorder ? 1.1 : 0.9));
        const jy = nearInteractive ? 0 : ((((hashVal >> 4) % 15) - 7) * (isBorder ? 1.15 : 0.85));
        const txPos = Math.round(cx + jx);
        const tyPos = Math.round(cy + jy);

        const isWildArea = (this.targetMapName === 'Village' && gridY >= 17) ||
            (this.targetMapName === 'Clairiere' && gridX >= 19);

        if (!isSmall) {
            // Grand Arbre Volumétrique 2.5D (variété naturelle non-périodique chêne / érable / pin / arbre mort)
            const trunkBaseY = Math.round(tyPos + ts * 0.35);
            this.createWall(txPos, trunkBaseY, 36, 18);

            const basePool = isWildArea
                ? ['prop_tree_pine', 'prop_tree_pine_var1', 'tex_tree', 'prop_tree_oak_var1', 'prop_tree_oak_var2', 'prop_tree_dead']
                : ['tex_tree', 'prop_tree_oak_var1', 'prop_tree_oak_var2', 'prop_tree_pine', 'prop_tree_pine_var1'];
            const largePool = basePool.filter(hasTex);
            const variantKey = largePool.length > 0
                ? largePool[hashVal % largePool.length]
                : 'tex_tree';

            const tree = this.add.sprite(txPos, trunkBaseY + 5, variantKey);
            tree.setOrigin(0.5, 0.95);
            const shadowKey = hasTex('prop_shadow_large') ? 'prop_shadow_large' : 'tex_shadow';
            const shadow = this.add.sprite(txPos, trunkBaseY, shadowKey);
            if (shadowKey === 'tex_shadow') shadow.setScale(1.45, 0.9);
            else shadow.setScale(0.85, 0.7);
            if (typeof shadow.setAlpha === 'function') shadow.setAlpha(0.75);
            const baseDepth = (typeof DepthSortSystem !== 'undefined' && DepthSortSystem)
                ? DepthSortSystem.applyTrunkDepth(tree, trunkBaseY + 5, 0)
                : this._applyDepth(tree);
            if (typeof DepthSortSystem !== 'undefined' && DepthSortSystem) {
                DepthSortSystem.applyShadowDepth(shadow, trunkBaseY + 5, -0.5);
            } else {
                shadow.setDepth(baseDepth - 0.5);
            }

            // Enregistrement de la canopée dans l'OcclusionManager
            if (this.occlusionManager) {
                this.occlusionManager.register(
                    tree,
                    {
                        minX: txPos - 64,
                        maxX: txPos + 64,
                        minY: trunkBaseY - 150,
                        maxY: trunkBaseY - 20
                    },
                    0.35,
                    baseDepth
                );
            }

            // Sur les bordures forestières, ajouter une seconde cime décalée (profondeur forêt continue, fin de l'effet mur droit)
            if (isBorder && (hashVal % 3 === 0) && hasTex('prop_tree_small_var1')) {
                const bgOffX = ((hashVal >> 8) % 2 === 0 ? -24 : 24);
                const bgOffY = (gridY === 0) ? -14 : (gridY === height - 1 ? 14 : -10);
                const subTree = this.add.sprite(txPos + bgOffX, trunkBaseY + bgOffY, 'prop_tree_small_var1');
                subTree.setOrigin(0.5, 0.95);
                this._applyDepth(subTree, 0, { baseY: trunkBaseY + bgOffY });
            }
        } else {
            // Petit Arbre Volumétrique 2.5D
            const trunkBaseY = Math.round(tyPos + ts * 0.25);
            this.createWall(txPos, trunkBaseY, 24, 14);

            const smallPool = ['tex_tree_small', 'prop_tree_small_var1'].filter(hasTex);
            const smallKey = smallPool.length > 0
                ? smallPool[hashVal % smallPool.length]
                : 'tex_tree_small';

            const tree = this.add.sprite(txPos, trunkBaseY + 4, smallKey);
            tree.setOrigin(0.5, 0.95);
            const shadow = this.add.sprite(txPos, trunkBaseY, 'tex_shadow');
            shadow.setScale(0.95, 0.65);
            if (typeof shadow.setAlpha === 'function') shadow.setAlpha(0.75);
            const baseDepth = (typeof DepthSortSystem !== 'undefined' && DepthSortSystem)
                ? DepthSortSystem.applyTrunkDepth(tree, trunkBaseY + 4, 0)
                : this._applyDepth(tree);
            if (typeof DepthSortSystem !== 'undefined' && DepthSortSystem) {
                DepthSortSystem.applyShadowDepth(shadow, trunkBaseY + 4, -0.5);
            } else {
                shadow.setDepth(baseDepth - 0.5);
            }

            if (this.occlusionManager) {
                this.occlusionManager.register(
                    tree,
                    {
                        minX: txPos - 32,
                        maxX: txPos + 32,
                        minY: trunkBaseY - 90,
                        maxY: trunkBaseY - 15
                    },
                    0.35,
                    baseDepth
                );
            }
        }
    }

    createCliff(cx, cy, ts, x, y, layout, width, height) {
        const hasAbove = y > 0 && layout[y - 1][x] === 'C';
        const hasBelow = y < height - 1 && layout[y + 1][x] === 'C';
        const hasLeft = x > 0 && layout[y][x - 1] === 'C';
        const hasRight = x < width - 1 && layout[y][x + 1] === 'C';
        const mask = (hasAbove ? 1 : 0) | (hasRight ? 2 : 0) | (hasBelow ? 4 : 0) | (hasLeft ? 8 : 0);

        const isDungeonCliff = Boolean(this.currentMapData && this.currentMapData.biome === 'dungeon');
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));

        let cliff;
        if (isDungeonCliff && hasTex('tileset_dungeon_cliff')) {
            cliff = this.add.sprite(cx, cy, 'tileset_dungeon_cliff', mask);
        } else if (!isDungeonCliff && hasTex('tileset_cliff_autotile')) {
            cliff = this.add.sprite(cx, cy, 'tileset_cliff_autotile', mask);
        } else {
            cliff = this.add.sprite(cx, cy, 'tex_cliff');
            if (isDungeonCliff && typeof cliff.setTint === 'function') {
                cliff.setTint(0x7c8ca3);
            }
        }

        // Profondeur 2.5D alignée sur la base de la paroi (permet à Toya de longer devant ET derrière sans artefact)
        const baseY = hasBelow ? (cy + ts * 0.5) : (cy + ts * 0.44);
        const baseDepth = this._applyDepth(cliff, 0, { baseY });

        // Collisions naturelles ajustées aux bords arrondis (évite les accrochages dans les coins)
        const insetL = hasLeft ? 0 : (isDungeonCliff ? 2 : 6);
        const insetR = hasRight ? 0 : (isDungeonCliff ? 2 : 6);
        const colW = Math.max(24, ts - insetL - insetR);
        const colX = cx + (insetL - insetR) * 0.5;

        if (!hasBelow) {
            this.createWall(colX, cy + ts * 0.14, colW, ts * 0.66);
            const shadow = this.add.sprite(colX, cy + ts * 0.45, 'tex_shadow');
            shadow.setScale(colW / 28, 0.65);
            if (typeof shadow.setAlpha === 'function') shadow.setAlpha(0.7);
            shadow.setDepth(baseDepth - 0.5);

            // Détail naturel déterministe au pied des falaises extérieures (petit caillou/mousse sans collision)
            if (!isDungeonCliff && hasTex('prop_rock_small') && ((x * 17 + y * 31) % 5 === 0) && (hasLeft || hasRight)) {
                const talus = this.add.sprite(cx + (((x * 11) % 15) - 7), cy + ts * 0.46, 'prop_rock_small');
                talus.setOrigin(0.5, 0.85);
                talus.setScale(0.5);
                this._applyDepth(talus, 0, { baseY: cy + ts * 0.46 });
            }
        } else {
            const insetT = hasAbove ? 0 : 4;
            this.createWall(colX, cy + insetT * 0.5, colW, ts - insetT);
        }
    }

    createRuin(cx, cy, ts, isSmall) {
        if (!isSmall) {
            this.createWall(cx, cy + ts * 0.25, ts * 0.7, ts * 0.4);
        }
        let sprite = this.add.sprite(cx, cy + ts * 0.25, isSmall ? 'tex_ruin_small' : 'tex_ruin');
        sprite.setOrigin(0.5, 0.85);
        let shadow = this.add.sprite(cx, cy + ts * 0.25, 'tex_shadow');
        shadow.setScale(isSmall ? 1.0 : 1.6, 0.7);
        this._applyDepth(sprite, 0, { shadow });
    }

    createIndoorWall(cx, cy, ts) {
        this.createWall(cx, cy, ts);
        let wall = this.add.sprite(cx, cy, 'tex_wall');
        this._applyDepth(wall, 0, { baseY: cy });
    }

    createNPC(cx, cy, ts, data) {
        const footY = cy + ts * 0.25;
        // Empreinte de collision canonique 28x20 centrée au niveau des pieds (alignée sur manifeste)
        this.createWall(cx, cy + ts * 0.2, 28, 20);
        let shadow = this.add.sprite(cx, footY, 'tex_shadow');
        shadow.setScale(0.90, 0.55);

        let baseKey = (data && (data.texture || data.key)) || 
                      (data && (data.name === 'Elder' || data.name === 'Ancien' || data.id === 'npc_elder') ? 'npc_elder' : 'npc_guide');
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        const sheetKey = `${baseKey}_sheet`;
        // Active l'animation 4 frames sur TOUS les PNJ (y compris Eldrin / npc_guide) dès que leur spritesheet est chargé
        const useSheet = hasTex(sheetKey);
        const textureKey = useSheet ? sheetKey : baseKey;

        let sprite = this.add.sprite(cx, footY, textureKey);
        sprite.setOrigin(0.5, 0.95);
        sprite.setScale(1.0);
        let baseDepth = this._applyDepth(sprite, 0, { baseY: footY, shadow });

        let indicator = null;
        // Marqueur de quête '!' aligné proprement au-dessus des humanoïdes 64x96 (désactivable via questMarker: false)
        if (!data || data.questMarker !== false) {
            const indicatorY = Math.round(footY - 82);
            indicator = this.add.text(cx, indicatorY, "!", {
                fontSize: '14px',
                color: '#ffea00',
                stroke: '#1a1418',
                strokeThickness: 4,
                fontFamily: '"Press Start 2P"'
            }).setOrigin(0.5).setDepth(baseDepth + 20);
            this.tweens.add({ targets: indicator, y: indicatorY - 3, duration: 800, yoyo: true, repeat: -1 });
        }

        let zone = this.add.zone(cx, cy, ts * 1.5, ts * 1.5);
        this.physics.add.existing(zone, true);
        zone.npcData = data;
        zone.sprite = sprite;
        this.interactiveZones.add(zone);

        if (this.interactionManager && data) {
            this.interactionManager.register(zone, {
                id: data.id || `npc_${data.name || 'guide'}`,
                type: 'talk',
                radius: 90,
                priority: 2,
                label: `Parler à ${data.name || 'Guide'}`,
                onInteract: (player) => this.handleInteraction(player && player.interactionHitbox, zone)
            });
        }

        // Enregistre le PNJ dans NPCBehaviorController (routines métier, désynchronisation, culling hors-écran)
        if (this.animationManager && typeof this.animationManager.registerNPC === 'function') {
            this.animationManager.registerNPC({
                sprite,
                shadow,
                zone,
                indicator,
                sheetKey: useSheet ? sheetKey : null,
                homeX: cx,
                homeY: footY,
                data: Object.assign({ texture: baseKey }, data || {})
            });
        } else {
            if (useSheet && this.anims && typeof this.anims.exists === 'function' && typeof sprite.play === 'function') {
                const animKey = `npc-idle-${sheetKey}`;
                if (!this.anims.exists(animKey) && typeof this.anims.create === 'function') {
                    this.anims.create({
                        key: animKey,
                        frames: this.anims.generateFrameNumbers(sheetKey, { start: 0, end: 3 }),
                        frameRate: 4,
                        repeat: -1
                    });
                }
                if (this.anims.exists(animKey)) sprite.play(animKey);
            }
            if (data && (data.role === 'villager' || data.role === 'healer') && Array.isArray(this.ambientNPCs)) {
                this.ambientNPCs.push({
                    sprite,
                    shadow,
                    zone,
                    homeX: cx,
                    homeY: footY,
                    phase: this.ambientNPCs.length * 1.9,
                    radiusX: 18
                });
            }
        }
        return zone;
    }

    getTerrainSurfaceAt(wx, wy) {
        if (this.isIndoorMap) return 'wood';
        if (this.currentMapData && this.currentMapData.biome === 'dungeon') return 'stone';
        const layout = this.currentMapData && this.currentMapData.layoutText;
        const ts = (this.currentMapData && this.currentMapData.tileSize) || 64;
        if (!Array.isArray(layout) || layout.length === 0) return 'grass';
        const tx = Math.floor(wx / ts);
        const ty = Math.floor(wy / ts);
        if (ty < 0 || ty >= layout.length || tx < 0 || tx >= layout[0].length) return 'grass';
        const ch = layout[ty][tx];
        if (ch === 'B' || ch === 'f') return 'wood';
        if (ch === 'd') return 'dirt';
        if (ch === 'R' || ch === 'C') return 'stone';
        return 'grass';
    }

    _updateAmbientNPCs(deltaMs = 16) {
        if (!Array.isArray(this.ambientNPCs) || this.ambientNPCs.length === 0) return;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && gs.accessibility && gs.accessibility.reducedMotion === true) return;
        const dt = Math.min(0.1, Math.max(0, deltaMs / 1000));
        for (let i = 0; i < this.ambientNPCs.length; i++) {
            const entry = this.ambientNPCs[i];
            if (!entry || !entry.sprite || !entry.sprite.active) continue;
            // Pause douce si Toya s'approche pour parler
            if (this.player && Math.hypot(this.player.x - entry.sprite.x, this.player.y - entry.sprite.y) < 96) {
                continue;
            }
            entry.phase += dt * 0.55;
            const prevX = entry.sprite.x;
            const nextX = Math.round(entry.homeX + Math.sin(entry.phase) * entry.radiusX);
            if (nextX !== prevX) {
                entry.sprite.x = nextX;
                if (typeof entry.sprite.setFlipX === 'function') {
                    entry.sprite.setFlipX(nextX < prevX);
                }
                if (entry.shadow) entry.shadow.x = nextX;
                if (entry.zone) entry.zone.x = nextX;
            }
        }
    }

    createEnemy(cx, cy, type, config = {}) {
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        const customBase = config && config.texture ? config.texture : null;
        let baseKey = customBase;
        if (!baseKey) {
            const typeMap = {
                shooter: 'monster_shooter',
                goblin_shooter: 'monster_shooter',
                wolf: 'monster_wolf',
                boar: 'monster_boar',
                spider: 'monster_spider',
                skeleton: 'monster_skeleton',
                bandit: 'monster_bandit',
                forest_creature: 'monster_forest_creature',
                fire_elemental: 'monster_fire_elemental',
                whelp_dragon: 'monster_whelp_dragon',
                ancient_spirit: 'monster_ancient_spirit',
                golem: 'monster_golem',
                mini_boss: 'monster_mini_boss'
            };
            baseKey = typeMap[type] || 'monster_slime';
        }
        const sheetKey = baseKey.endsWith('_sheet') ? baseKey : `${baseKey}_sheet`;
        const tex = hasTex(sheetKey) ? sheetKey : (hasTex(baseKey) ? baseKey : 'enemy');
        let enemy = new Enemy(this, cx, cy, tex, type, config);
        let shadow = this.add.sprite(cx, cy, 'tex_shadow');
        const isSmall = (baseKey.includes('slime') || baseKey.includes('spider'));
        const isLarge = (baseKey.includes('golem') || baseKey.includes('mini_boss'));
        shadow.setScale(isLarge ? 1.50 : isSmall ? 0.80 : 1.05, isLarge ? 0.85 : 0.55);
        this._applyDepth(enemy, 0, { shadow });
        enemy.shadow = shadow;
        if (this.depthSortSystem) {
            this.depthSortSystem.register(enemy, { shadow, syncShadowPosition: true });
        }
        this.enemies.add(enemy);
        return enemy;
    }

    createBoss(data, ts) {
        const tileSize = ts || (this.currentMapData && this.currentMapData.tileSize) || 64;
        let bx, by, type, textureKey;
        if (typeof data === 'object' && data !== null) {
            bx = (data.x !== undefined) ? (data.x * tileSize + tileSize / 2) : 0;
            by = (data.y !== undefined) ? (data.y * tileSize + tileSize / 2) : 0;
            type = data.type || 'major';
            textureKey = data.texture || 'monster_boss';
        } else {
            bx = arguments[0];
            by = arguments[1];
            type = arguments[2] || 'major';
            textureKey = arguments[3] || 'monster_boss';
        }
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        const sheetKey = `${textureKey}_sheet`;
        const tex = hasTex(sheetKey) ? sheetKey : (hasTex(textureKey) ? textureKey : 'enemy');
        let boss = new Enemy(this, bx, by, tex, type);
        let shadow = this.add.sprite(bx, by, 'tex_shadow');
        shadow.setScale(2.15, 1.15);
        this._applyDepth(boss, 0, { shadow });
        boss.shadow = shadow;
        if (this.depthSortSystem) {
            this.depthSortSystem.register(boss, { shadow, syncShadowPosition: true });
        }
        if (typeof data === 'object' && data !== null) {
            boss.bossData = data;
        }
        this.bossGroup.add(boss);
        return boss;
    }

    createResource(cx, cy, ts, type, meta = {}) {
        const isRock = (type === 'rock' || type === 'stone');
        const isHerb = (type === 'herb' || type === 'plant');

        if (typeof ResourceNode !== 'undefined' && this.targetMapName !== 'Village') {
            const posY = cy + ts * 0.2;
            const shadow = this.add.sprite(cx, posY, 'tex_shadow');
            shadow.setScale(isRock ? 1.1 : (isHerb ? 0.9 : 1.0), 0.7);
            const defaultRespawn = this.targetMapName === 'Clairiere' ? 15000 : 0;
            const node = new ResourceNode(this, cx, posY, {
                id: meta && meta.id ? meta.id : null,
                type,
                quantity: (meta && typeof meta.quantity === 'number') ? meta.quantity : 1,
                respawnMs: (meta && (meta.respawnMs || meta.respawn)) || defaultRespawn,
                interactionRadius: (meta && meta.interactionRadius) || 72,
                shadow
            });
            node.sprite = node;
            if (this.walls && typeof this.walls.add === 'function') {
                this.walls.add(node);
            }
            if (this.resourceGroup && typeof this.resourceGroup.add === 'function') {
                this.resourceGroup.add(node);
            }
            if (Array.isArray(this.resourceNodes)) {
                this.resourceNodes.push(node);
            }
            if (this.interactionManager) {
                const verbLabel = node.type === 'stone'
                    ? 'Miner Pierre'
                    : (node.type === 'berry'
                        ? 'Cueillir Baies'
                        : (node.type === 'copper'
                            ? 'Miner Cuivre'
                            : (node.type === 'crystal'
                                ? 'Extraire Cristal'
                                : (node.type === 'iron'
                                    ? 'Miner Fer'
                                    : (node.type === 'fiber'
                                        ? 'Couper Fibre'
                                        : (node.type === 'herb' ? 'Cueillir Herbe' : 'Récolter Bois'))))));
                this.interactionManager.register(node, {
                    id: node.nodeId || undefined,
                    type: 'harvest',
                    radius: node.interactionRadius || 72,
                    priority: 1,
                    label: verbLabel,
                    canInteract: (p) => node.canHarvest(p),
                    onInteract: (p, sc) => {
                        const ok = node.harvest(p, sc);
                        if (ok) {
                            sc.hasHarvestedResource = true;
                            if (typeof sc._onTutorialHarvestProgress === 'function') {
                                sc._onTutorialHarvestProgress();
                            }
                            if (node.isDestroyed && !(node.respawnMs > 0) && sc.walls) {
                                sc.walls.remove(node);
                            }
                            if (sc.events) {
                                sc.events.emit('InventoryUpdated');
                                sc.events.emit('QuestUpdated');
                                sc.events.emit('HudDirty');
                            }
                        }
                        return ok;
                    }
                });
            }
            return node;
        }

        const normType = (typeof ResourceNode !== 'undefined' && typeof ResourceNode.normalizeType === 'function')
            ? ResourceNode.normalizeType(meta && meta.yields ? meta.yields : type)
            : (isRock ? 'stone' : (isHerb ? 'herb' : 'wood'));
        const isMineral = ['stone', 'copper', 'iron', 'crystal', 'rare_ore'].includes(normType);
        const wallW = isMineral ? 32 : (normType === 'herb' || normType === 'fiber' ? 24 : 28);
        const wallH = (normType === 'herb' || normType === 'fiber') ? 16 : 20;
        let zone = this.createWall(cx, cy + ts * 0.2, wallW, wallH);

        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        let textureKey;
        if (normType === 'copper') {
            textureKey = hasTex('res_copper_states') ? 'res_copper_states' : (hasTex('prop_rock') ? 'prop_rock' : 'tex_ruin_small');
        } else if (normType === 'crystal') {
            textureKey = hasTex('res_crystal_states') ? 'res_crystal_states' : (hasTex('prop_rock') ? 'prop_rock' : 'tex_ruin_small');
        } else if (normType === 'fiber') {
            textureKey = hasTex('res_fiber_states') ? 'res_fiber_states' : (hasTex('prop_herb_patch') ? 'prop_herb_patch' : 'tex_herb');
        } else if (normType === 'berry') {
            textureKey = hasTex('prop_bush_berry') ? 'prop_bush_berry' : (hasTex('prop_bush') ? 'prop_bush' : 'tex_bush');
        } else if (isRock) {
            textureKey = hasTex('prop_rock') ? 'prop_rock' : 'tex_ruin_small';
        } else if (isHerb) {
            textureKey = hasTex('prop_herb_patch') ? 'prop_herb_patch' : 'tex_herb';
        } else {
            textureKey = hasTex('prop_bush') ? 'prop_bush' : 'tex_bush';
        }

        let sprite = this.add.sprite(cx, cy + ts * 0.2, textureKey);
        sprite.setOrigin(0.5, 0.85);
        let shadow = this.add.sprite(cx, cy + ts * 0.2, 'tex_shadow');
        shadow.setScale(isMineral ? 1.1 : (normType === 'herb' || normType === 'fiber' ? 0.9 : 1.0), 0.7);
        this._applyDepth(sprite, 0, { shadow });

        const yields = normType;
        zone.resData = { type, yields };
        zone.sprite = sprite;
        zone.shadow = shadow;
        this.resourceGroup.add(zone);
        if (this.interactionManager) {
            const labelMap = {
                herb: 'Cueillir Herbe',
                fiber: 'Couper Fibre',
                berry: 'Cueillir Baies',
                stone: 'Miner Pierre',
                copper: 'Miner Cuivre',
                crystal: 'Extraire Cristal'
            };
            const label = labelMap[yields] || 'Récolter Bois';
            this.interactionManager.register(zone, {
                type: 'harvest',
                radius: 78,
                priority: 1,
                label,
                canInteract: () => !zone.isDestroyed,
                onInteract: () => {
                    this.hitResource(null, zone);
                    return true;
                }
            });
        }
        return zone;
    }

    createChest(cx, cy, ts, data) {
        const chestData = data || {};
        if (chestData.id && window.gameState && window.gameState.worldFlags && window.gameState.worldFlags[`chest_${chestData.id}_opened`]) {
            chestData.opened = true;
        }
        this.createWall(cx, cy + ts * 0.15, 32, 20);
        let sprite = this.add.sprite(cx, cy + ts * 0.2, chestData.opened ? 'tex_chest_opened' : 'tex_chest_closed');
        sprite.setOrigin(0.5, 0.85);
        let shadow = this.add.sprite(cx, cy + ts * 0.2, 'tex_shadow');
        shadow.setScale(0.75, 0.55);
        this._applyDepth(sprite, 0, { shadow });

        let zone = this.add.zone(cx, cy, ts * 1.2, ts * 1.2);
        this.physics.add.existing(zone, true);
        zone.chestData = chestData;
        zone.sprite = sprite;
        this.interactiveZones.add(zone);

        if (this.interactionManager) {
            this.interactionManager.register(zone, {
                id: chestData.id || undefined,
                type: 'open',
                radius: 76,
                priority: 2,
                label: 'Ouvrir le coffre',
                canInteract: () => !chestData.opened,
                onInteract: (player) => {
                    this.handleInteraction(player && player.interactionHitbox, zone);
                    return true;
                }
            });
        }
        return zone;
    }

    createWorkbench(wbCfg, ts) {
        if (!wbCfg) return null;
        const wx = wbCfg.tileX * ts + ts / 2;
        const wy = wbCfg.tileY * ts + ts / 2;
        const tex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_workbench'))
            ? 'prop_workbench'
            : 'tex_workbench';

        this.createWall(wx, wy + ts * 0.24, 34, 14);
        const sprite = this.add.sprite(wx, wy + ts * 0.2, tex);
        sprite.setOrigin(0.5, 0.85);
        const shadow = this.add.sprite(wx, wy + ts * 0.2, 'tex_shadow');
        shadow.setScale(1.1, 0.75);
        this._applyDepth(sprite, 0, { shadow });

        const zone = this.add.zone(wx, wy, ts * 1.3, ts * 1.3);
        this.physics.add.existing(zone, true);
        zone.workbenchData = wbCfg;
        zone.sprite = sprite;
        this.interactiveZones.add(zone);
        this.workbench = zone;

        if (this.interactionManager) {
            this.interactionManager.register(zone, {
                id: wbCfg.id || 'workbench',
                type: 'use',
                radius: wbCfg.interactionRadius || 80,
                priority: 2,
                label: "Utiliser l'établi",
                onInteract: () => {
                    this.openWorkbench();
                    return true;
                }
            });
        }
        return zone;
    }

    openWorkbench(options = {}) {
        const highlightId = (options && options.highlightRecipeId) || 'reinforced_staff';
        this.events.emit('OpenWorkbench', { highlightRecipeId: highlightId });
        return true;
    }

    createExtraBuilding(bld, ts) {
        if (!bld) return null;
        const cx = bld.tileX * ts + ts / 2;
        const baseY = bld.tileY * ts + ts;
        const w = bld.width || 128;
        const h = bld.height || 128;
        const fpW = bld.footprintW || Math.round(w * 0.78);
        const fpH = bld.footprintH || 40;
        const texKey = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists(bld.texture))
            ? bld.texture
            : 'tex_house';

        const foundationY = baseY - fpH / 2;
        if (bld.doorGapW && bld.doorGapW > 0) {
            const sideW = Math.max(16, (fpW - bld.doorGapW) / 2);
            this.createWall(cx - (bld.doorGapW / 2 + sideW / 2), foundationY, sideW, fpH);
            this.createWall(cx + (bld.doorGapW / 2 + sideW / 2), foundationY, sideW, fpH);
        } else {
            this.createWall(cx, foundationY, fpW, fpH);
        }

        const sprite = this.add.sprite(cx, baseY, texKey);
        sprite.setOrigin(0.5, 1.0);
        const shadow = this.add.sprite(cx, baseY - 3, 'tex_shadow');
        shadow.setScale(w / 38, 1.15);
        if (typeof shadow.setAlpha === 'function') shadow.setAlpha(0.6);
        this._applyDepth(sprite, 0, { baseY, shadow });

        if (bld.occlude && this.occlusionManager) {
            this.occlusionManager.register(
                sprite,
                { minX: cx - w / 2, maxX: cx + w / 2, minY: baseY - h, maxY: baseY - Math.round(fpH * 0.4) },
                0.38,
                baseY
            );
        }
        return sprite;
    }

    createExtraProp(prp, ts) {
        if (!prp) return null;
        const cx = prp.tileX * ts + ts / 2;
        const cy = prp.tileY * ts + ts / 2;
        const texKey = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists(prp.texture))
            ? prp.texture
            : 'tex_rock';
        if (prp.solid !== false) {
            this.createWall(cx, cy + ts * 0.2, prp.footprintW || 32, prp.footprintH || 18);
        }
        const sprite = this.createProp(cx, cy, ts, texKey);
        if ((prp.interactType === 'examine' || prp.signText) && this.add) {
            const zone = this.add.zone(cx, cy, ts * 1.15, ts * 1.15);
            this.physics.add.existing(zone, true);
            zone.signText = prp.signText || '';
            zone.examineData = {
                id: prp.interactId || prp.id || `prop_${Math.round(cx)}_${Math.round(cy)}`,
                title: prp.signTitle || prp.label || 'Observation',
                text: prp.signText || ''
            };
            zone.sprite = sprite;
            if (this.interactiveZones) {
                this.interactiveZones.add(zone);
            }
            if (this.interactionManager) {
                this.interactionManager.register(zone, {
                    id: zone.examineData.id,
                    type: 'examine',
                    radius: 78,
                    priority: 1,
                    label: prp.label || prp.signTitle || 'Examiner',
                    onInteract: () => this._handleExamineInteraction(zone.examineData)
                });
            }
        }
        return sprite;
    }

    _handleExamineInteraction(data) {
        if (!data) return false;
        const title = data.title || 'Observation';
        const text = data.text || '';
        if (typeof this._resetTutorialStuckTimer === 'function') {
            this._resetTutorialStuckTimer();
        }
        if (this.events) {
            this.events.emit('StartDialogue', title, text, () => {}, { skippable: true });
        }
        return true;
    }

    createStele(steleCfg, ts) {
        if (!steleCfg) return null;
        const sx = steleCfg.tileX * ts + ts / 2;
        const sy = steleCfg.tileY * ts + ts / 2;
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        const tex = hasTex(steleCfg.texture)
            ? steleCfg.texture
            : (hasTex(steleCfg.fallbackTexture) ? steleCfg.fallbackTexture : 'tex_ruin');

        this.createWall(sx, sy + ts * 0.2, 42, 22);
        const sprite = this.add.sprite(sx, sy + ts * 0.22, tex);
        sprite.setOrigin(0.5, 0.88);
        const shadow = this.add.sprite(sx, sy + ts * 0.22, 'tex_shadow');
        shadow.setScale(1.3, 0.75);
        this._applyDepth(sprite, 0, { baseY: sy + ts * 0.22, shadow });

        let runeRing = null;
        if (this.add && typeof this.add.graphics === 'function') {
            runeRing = this.add.graphics();
            runeRing.lineStyle(2, 0xffd54f, 0.55);
            runeRing.strokeEllipse(Math.round(sx), Math.round(sy + ts * 0.22), 54, 24);
            runeRing.setDepth(Math.floor(sy + ts * 0.22) - 0.3);
            const reduced = Boolean(window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
            if (!reduced && this.tweens && typeof this.tweens.add === 'function') {
                this.tweens.add({ targets: runeRing, alpha: 0.25, duration: 1100, yoyo: true, repeat: -1 });
            }
        }

        const zone = this.add.zone(sx, sy, ts * 1.3, ts * 1.3);
        this.physics.add.existing(zone, true);
        zone.steleData = steleCfg;
        zone.signText = steleCfg.loreText || '';
        zone.sprite = sprite;
        this.interactiveZones.add(zone);

        if (this.interactionManager) {
            this.interactionManager.register(zone, {
                id: steleCfg.id || 'clearing_stele',
                type: 'examine',
                radius: steleCfg.interactionRadius || 88,
                priority: 3,
                label: `Examiner ${steleCfg.name || 'la stèle runique'}`,
                onInteract: () => this._handleSteleInteraction(steleCfg, sprite)
            });
        }
        this.stele = { x: sx, y: sy, sprite, shadow, runeRing, zone, config: steleCfg };
        return this.stele;
    }

    _handleSteleInteraction(steleCfg, sprite = null) {
        if (!steleCfg) return false;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const qFs = (gs && Array.isArray(gs.quests)) ? gs.quests.find(q => q && q.id === 'first_steps') : null;
        const step = (qFs && qFs.status === 'active' && Array.isArray(qFs.steps)) ? qFs.steps[qFs.stepIndex || 0] : null;
        const curStepId = step ? step.id : null;
        const defeats = (gs && gs.worldFlags && typeof gs.worldFlags.clairiere_slimes_defeated === 'number')
            ? gs.worldFlags.clairiere_slimes_defeated
            : 0;

        let msg = steleCfg.loreText || "Les runes anciennes palpitent doucement vers l'est.";
        let didCompleteFirstSteps = false;

        if (gs && qFs && qFs.status === 'active') {
            if (curStepId === 'inspect_clearing_stele' || (curStepId === 'defeat_trail_enemies' && defeats >= 2)) {
                if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                gs.worldFlags.clearing_stele_inspected = true;
                if (typeof gs.fastForwardFirstStepsFromAction === 'function') {
                    gs.fastForwardFirstStepsFromAction('stele');
                } else if (typeof gs.completeQuestGoal === 'function') {
                    gs.completeQuestGoal('explore', 'clearing_stele');
                }
                if (qFs.status === 'completed') {
                    didCompleteFirstSteps = true;
                }
            } else if (curStepId === 'defeat_trail_enemies' && defeats < 2) {
                msg = "Les runes de la stèle vibrent, troublées par les créatures qui rôdent encore sur le Vieux Sentier.\nÉcarte les menaces proches puis examine à nouveau la stèle.";
            }
        }

        if (didCompleteFirstSteps && gs) {
            if (!gs.tutorialState) gs.tutorialState = {};
            gs.tutorialState.completed = true;
            if (typeof gs.markTutorialCueDone === 'function') gs.markTutorialCueDone('stele_exit');
            if (typeof gs.save === 'function') gs.save();
            this._shakeCamera(160, 0.004);
            if (this.stele) {
                this._spawnSkillRingVfx(this.stele.x, this.stele.y + 8, 74, 0xffe37d);
            }
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('quest');
            }
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce('Quête terminée : Premiers Pas dans la Clairière ! Nouvelle quête : Quitter la Clairière des Premiers Pas.');
            }
            if (this.events) {
                this.events.emit('DiscoveryBanner', 'Quête terminée ! (+60 XP, +25 Or, Potion ×1)', '#8ae645');
                this.events.emit('InventoryUpdated');
            }
        }

        if (sprite && typeof sprite.setTint === 'function' && (didCompleteFirstSteps || (qFs && qFs.status === 'completed'))) {
            sprite.setTint(0xffe082);
        }

        if (typeof this._resetTutorialStuckTimer === 'function') {
            this._resetTutorialStuckTimer();
        }
        if (this.events) {
            this.events.emit('QuestUpdated');
            this.events.emit('HudDirty');
            this.events.emit('StartDialogue', steleCfg.name || 'Stèle Runique', msg, () => {}, {
                skippable: true,
                optionalTopic: {
                    label: 'En savoir plus',
                    text: "Les gravures mentionnent un ancien sceau protégeant le Village à l'est. Quelque chose cherche à le fracturer depuis les profondeurs du Sanctuaire."
                }
            });
        }
        return true;
    }

    createExtraDoor(dr, ts) {
        if (!dr || !this.doorGroup) return null;
        const cx = dr.tileX * ts + ts / 2;
        const cy = dr.tileY * ts + ts / 2;
        const zone = this.add.zone(cx, cy, dr.width || ts, dr.height || ts * 0.5);
        this.physics.add.existing(zone, true);
        zone.doorData = {
            targetMap: dr.targetMap,
            targetSpawn: dr.targetSpawn || { x: 7, y: 8 }
        };
        this.doorGroup.add(zone);
        return zone;
    }

    _ensurePlatformerHatchTextures(ts = 64, entryKey = 'prop_ladder_hatch_down', returnKey = 'prop_ladder_hatch_up') {
        if (!this.textures || typeof this.textures.exists !== 'function' || !this.make || typeof this.make.graphics !== 'function') {
            return;
        }
        if (!this.textures.exists(entryKey) && !this.textures.exists('tex_ladder_hatch_down_fb')) {
            const gDown = this.make.graphics({ x: 0, y: 0, add: false });
            gDown.fillStyle(0x1a1418, 1);
            gDown.fillRect(10, 12, ts - 20, ts - 20);
            gDown.fillStyle(0x546e7a, 1);
            gDown.fillRect(12, 14, ts - 24, ts - 24);
            gDown.fillStyle(0x140d0c, 1);
            gDown.fillRect(18, 20, ts - 36, ts - 34);
            gDown.fillStyle(0xc68b59, 1);
            gDown.fillRect(22, 20, 4, ts - 34);
            gDown.fillRect(ts - 26, 20, 4, ts - 34);
            for (let ry = 24; ry < ts - 18; ry += 8) {
                gDown.fillRect(22, ry, ts - 44, 3);
            }
            gDown.lineStyle(2, 0x4fc3f7, 0.9);
            gDown.strokeRect(12, 14, ts - 24, ts - 24);
            gDown.generateTexture('tex_ladder_hatch_down_fb', ts, ts);
            if (typeof gDown.destroy === 'function') gDown.destroy();
        }
        if (!this.textures.exists(returnKey) && !this.textures.exists('tex_ladder_hatch_up_fb')) {
            const gUp = this.make.graphics({ x: 0, y: 0, add: false });
            gUp.fillStyle(0x1a1418, 1);
            gUp.fillRect(10, 12, ts - 20, ts - 20);
            gUp.fillStyle(0x607d8b, 1);
            gUp.fillRect(12, 14, ts - 24, ts - 24);
            gUp.fillStyle(0x37474f, 1);
            gUp.fillRect(18, 22, ts - 36, ts - 36);
            gUp.fillStyle(0xc68b59, 1);
            gUp.fillRect(22, 14, 4, ts - 32);
            gUp.fillRect(ts - 26, 14, 4, ts - 32);
            for (let ry = 18; ry < ts - 22; ry += 8) {
                gUp.fillRect(22, ry, ts - 44, 3);
            }
            gUp.lineStyle(2, 0xd4a438, 0.85);
            gUp.strokeRect(12, 14, ts - 24, ts - 24);
            gUp.generateTexture('tex_ladder_hatch_up_fb', ts, ts);
            if (typeof gUp.destroy === 'function') gUp.destroy();
        }
    }

    createPlatformerPassage(passage, ts = 64) {
        if (!passage || !this.add) return null;
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        const entryKey = passage.texture || 'prop_ladder_hatch_down';
        const returnKey = passage.returnTexture || 'prop_ladder_hatch_up';
        if (!hasTex(entryKey) || !hasTex(returnKey)) {
            this._ensurePlatformerHatchTextures(ts, entryKey, returnKey);
        }

        const ex = passage.tileX * ts + ts / 2;
        const ey = passage.tileY * ts + ts / 2;
        const entryTex = hasTex(entryKey) ? entryKey : 'tex_ladder_hatch_down_fb';

        const entrySprite = this.add.sprite(ex, ey + ts * 0.12, entryTex);
        entrySprite.setOrigin(0.5, 0.85);
        this._applyDepth(entrySprite, 0, { baseY: ey + ts * 0.12 });

        if (typeof this.add.graphics === 'function') {
            const runeRing = this.add.graphics();
            runeRing.lineStyle(2, 0x4fc3f7, 0.65);
            runeRing.strokeEllipse(Math.round(ex), Math.round(ey + ts * 0.08), 52, 26);
            runeRing.setDepth(Math.floor(ey + ts * 0.08) - 0.3);
            const reduced = Boolean(window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
            if (!reduced && this.tweens && typeof this.tweens.add === 'function') {
                this.tweens.add({ targets: runeRing, alpha: 0.3, duration: 1100, yoyo: true, repeat: -1 });
            }
        }

        const zone = this.add.zone(ex, ey, ts * 1.3, ts * 1.3);
        if (this.physics && this.physics.add) {
            this.physics.add.existing(zone, true);
        }
        zone.platformerPassageData = passage;
        zone.sprite = entrySprite;
        if (this.interactiveZones) {
            this.interactiveZones.add(zone);
        }

        if (this.interactionManager) {
            this.interactionManager.register(zone, {
                id: passage.id || 'platformer_passage',
                type: 'use',
                radius: passage.interactionRadius || 76,
                priority: 3,
                label: passage.name || 'Descendre dans les profondeurs',
                onInteract: () => this.enterPlatformerDungeon(passage)
            });
        }

        if (typeof passage.returnTileX === 'number' && typeof passage.returnTileY === 'number') {
            const rx = passage.returnTileX * ts + ts / 2;
            const ry = passage.returnTileY * ts + ts / 2;
            const retTex = hasTex(returnKey) ? returnKey : 'tex_ladder_hatch_up_fb';
            const retSprite = this.add.sprite(rx, ry + ts * 0.12, retTex);
            retSprite.setOrigin(0.5, 0.85);
            this._applyDepth(retSprite, 0, { baseY: ry + ts * 0.12 });

            const retZone = this.add.zone(rx, ry, ts * 1.15, ts * 1.15);
            if (this.physics && this.physics.add) {
                this.physics.add.existing(retZone, true);
            }
            retZone.signText = 'Escalier de remontée depuis les Profondeurs Oubliées.';
            retZone.examineData = {
                id: `${passage.id || 'platformer'}_return`,
                title: 'Escalier de remontée',
                text: 'Escalier de remontée depuis les Profondeurs Oubliées.'
            };
            retZone.sprite = retSprite;
            if (this.interactiveZones) {
                this.interactiveZones.add(retZone);
            }
            if (this.interactionManager) {
                this.interactionManager.register(retZone, {
                    id: retZone.examineData.id,
                    type: 'examine',
                    radius: 72,
                    priority: 1,
                    label: 'Examiner la remontée',
                    onInteract: () => this._handleExamineInteraction(retZone.examineData)
                });
            }
        }

        return zone;
    }

    enterPlatformerDungeon(passage) {
        if (this._isTransitioning || !passage) return false;
        this._isTransitioning = true;
        this._isHoldingMove = false;
        this.pendingAction = null;
        if (this.player) {
            this.player.active = false;
            if (typeof this.player.clearMovePath === 'function') this.player.clearMovePath();
            if (typeof this.player.setVelocity === 'function') this.player.setVelocity(0);
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('step_stone');
        }
        if (typeof window !== 'undefined' && window.gameState && typeof window.gameState.save === 'function') {
            window.gameState.save();
        }
        const payload = {
            dungeonId: passage.dungeonId || 'forgotten_depths',
            returnMap: this.targetMapName || 'AncientSanctuary',
            returnSpawn: passage.returnSpawn || { x: 4.0, y: 3.1 }
        };
        if (this.cameras && this.cameras.main && typeof this.cameras.main.fadeOut === 'function') {
            this.cameras.main.fadeOut(300, 0, 0, 0);
        }
        if (this.time && typeof this.time.delayedCall === 'function') {
            this.time.delayedCall(300, () => {
                this.scene.start('PlatformerScene', payload);
            });
        } else {
            this.scene.start('PlatformerScene', payload);
        }
        return true;
    }

    createWaterfall(wf, ts) {
        if (!wf || !this.add) return null;
        const cx = wf.tileX * ts + ts / 2;
        const topY = wf.tileY * ts;
        const w = wf.width || 64;
        const h = wf.height || 96;
        const x0 = Math.round(cx - w / 2);
        const y0 = Math.round(topY);

        // Collision rocheuse sur la paroi de cascade
        this.createWall(cx, y0 + h * 0.35, w, h * 0.65);

        const depth = Math.floor(y0 + h * 0.72);
        const hasSheet = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_waterfall_sheet'));
        if (hasSheet && typeof this.add.sprite === 'function') {
            const spr = this.add.sprite(cx, y0 + h * 0.5, 'prop_waterfall_sheet', 0);
            if (typeof spr.setDepth === 'function') spr.setDepth(depth);
            const reduced = Boolean(typeof window !== 'undefined' && window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
            if (!reduced && this.anims && typeof this.anims.exists === 'function' && typeof spr.play === 'function') {
                if (!this.anims.exists('vfx-waterfall-flow') && typeof this.anims.create === 'function') {
                    this.anims.create({
                        key: 'vfx-waterfall-flow',
                        frames: this.anims.generateFrameNumbers('prop_waterfall_sheet', { start: 0, end: 3 }),
                        frameRate: 6,
                        repeat: -1
                    });
                }
                if (this.anims.exists('vfx-waterfall-flow')) spr.play('vfx-waterfall-flow');
            }
            return spr;
        }
        if (typeof this.add.graphics !== 'function') return null;

        const g = this.add.graphics();
        if (typeof g.setDepth === 'function') g.setDepth(depth);

        const drawFrame = (phase) => {
            if (typeof g.clear === 'function') g.clear();
            // Lèvre supérieure moussue et rocheuse (forme organique sans rectangle dur)
            g.fillStyle(0x253d23, 1);
            g.fillRect(x0 + 6, y0 - 4, w - 12, 8);
            g.fillStyle(0x4b752d, 1);
            g.fillRect(x0 + 10, y0 - 6, w - 20, 6);
            g.fillStyle(0x7ea63b, 1);
            g.fillRect(x0 + 14, y0 - 4, w - 28, 4);

            // Chute principale effilée en couches pixel-art 4px (plus étroite en haut, élargie en bas)
            g.fillStyle(0x193042, 0.92);
            g.fillRect(x0 + 6, y0 + 2, w - 12, h - 16);
            g.fillStyle(0x23485e, 1);
            g.fillRect(x0 + 8, y0 + 2, w - 16, h - 14);
            g.fillStyle(0x30647d, 1);
            g.fillRect(x0 + 12, y0 + 4, w - 24, h - 16);
            // Bordures rocheuses irrégulières sur les côtés de la cascade
            g.fillStyle(0x232c36, 0.85);
            g.fillRect(x0 + 4, y0 + 6, 4, 16);
            g.fillRect(x0 + w - 8, y0 + 8, 4, 18);
            g.fillRect(x0 + 2, y0 + 24, 4, 24);
            g.fillRect(x0 + w - 6, y0 + 28, 4, 22);

            // Filets d'eau turquoise et reflets brillants animés (pixel-art 4px)
            const span = Math.max(16, h - 28);
            for (let sx = 10; sx < w - 12; sx += 8) {
                const off = ((sx * 7 + phase * 10) % span);
                const off2 = ((off + 28) % span);
                g.fillStyle(0x66abbd, 1);
                g.fillRect(x0 + sx, y0 + 6 + off, 4, 16);
                g.fillStyle(0x99d4de, 0.95);
                g.fillRect(x0 + sx + 2, y0 + 6 + off2, 4, 10);
                if ((sx + phase * 4) % 16 < 8) {
                    g.fillStyle(0xd1f2f5, 0.9);
                    g.fillRect(x0 + sx, y0 + 8 + ((off + 12) % span), 4, 6);
                }
            }

            // Crête d'écume naturelle en haut de la chute
            g.fillStyle(0x99d4de, 1);
            g.fillRect(x0 + 10, y0 + 2, w - 20, 6);
            g.fillStyle(0xd1f2f5, 1);
            g.fillRect(x0 + 14 + (phase % 2) * 4, y0 + 2, w - 32, 4);

            // Bassin d'écume arrondi et bulles de vapeur au contact de la rivière
            const foamY = y0 + h - 14;
            g.fillStyle(0x66abbd, 0.85);
            g.fillRect(x0 - 2, foamY + 2, w + 4, 10);
            g.fillRect(x0 + 4, foamY - 2, w - 8, 14);
            g.fillStyle(0x99d4de, 0.95);
            g.fillRect(x0 + 2, foamY, w - 4, 10);
            g.fillStyle(0xd1f2f5, 1);
            g.fillRect(x0 + 8 + (phase % 2) * 4, foamY + 2, w - 20, 6);
            // Gouttelettes d'éclaboussures animées
            const sp = (phase % 2) * 4;
            g.fillRect(x0 - 2 + sp, foamY + 4, 6, 4);
            g.fillRect(x0 + w - 6 - sp, foamY + 4, 6, 4);
            g.fillRect(x0 + Math.floor(w * 0.35), foamY - 6 - sp, 4, 4);
            g.fillRect(x0 + Math.floor(w * 0.65), foamY - 4 - ((phase + 1) % 2) * 4, 4, 4);
        };

        let frame = 0;
        drawFrame(0);
        const reduced = Boolean(typeof window !== 'undefined' && window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
        if (!reduced && this.time && typeof this.time.addEvent === 'function') {
            this.time.addEvent({
                delay: 220,
                loop: true,
                callback: () => {
                    if (!g || !g.scene) return;
                    frame = (frame + 1) % 4;
                    drawFrame(frame);
                }
            });
        }
        return g;
    }

    createAltar(altarCfg, ts) {
        if (!altarCfg) return null;
        const ax = altarCfg.tileX * ts + ts / 2;
        const ay = altarCfg.tileY * ts + ts / 2;
        const tex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_altar'))
            ? 'prop_altar'
            : 'tex_ruin';

        this.createWall(ax, ay + ts * 0.18, 52, 26);
        const sprite = this.add.sprite(ax, ay + ts * 0.25, tex);
        sprite.setOrigin(0.5, 0.88);
        const shadow = this.add.sprite(ax, ay + ts * 0.25, 'tex_shadow');
        shadow.setScale(1.4, 0.8);
        this._applyDepth(sprite, 0, { baseY: ay + ts * 0.25, shadow });

        const zone = this.add.zone(ax, ay, 88, 88);
        this.physics.add.existing(zone, true);
        zone.altarData = altarCfg;
        zone.sprite = sprite;
        this.interactiveZones.add(zone);

        if (this.interactionManager) {
            this.interactionManager.register(zone, {
                id: altarCfg.id || 'sanctuary_altar',
                type: 'use',
                radius: 68,
                priority: 3,
                label: `Activer ${altarCfg.name || "l'Autel Runique"}`,
                onInteract: () => this._handleAltarInteraction(altarCfg, sprite)
            });
        }
        this.altar = { sprite, shadow, zone, config: altarCfg };
        return this.altar;
    }

    _handleAltarInteraction(altarCfg, sprite) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !altarCfg) return false;
        const flagKey = altarCfg.flag || 'sanctuary_altar_activated';
        if (gs.storyFlags && gs.storyFlags[flagKey]) {
            if (this.events) {
                this.events.emit('StartDialogue', altarCfg.name || 'Autel Runique', "La rune du Sanctuaire brille déjà de toute sa puissance. L'Épée de Fer t'accompagne.", () => {});
            }
            return true;
        }
        const reqId = altarCfg.requiredItemId || 'crystal';
        const reqQty = altarCfg.requiredQty || 1;
        const owned = (gs.inventory || []).find(i => i && i.id === reqId);
        if (!owned || owned.qty < reqQty) {
            if (this.events) {
                this.events.emit('StartDialogue', altarCfg.name || 'Autel Runique', "L'Autel Runique reste silencieux.\nRécolte un Cristal Runique dans le sanctuaire et reviens l'offrir ici.", () => {});
            }
            return false;
        }

        gs.removeItem(reqId, reqQty);
        if (!gs.storyFlags) gs.storyFlags = {};
        gs.storyFlags[flagKey] = true;
        if (typeof gs.unlockRecipe === 'function') {
            gs.unlockRecipe('sword_iron');
            gs.unlockRecipe('amulet_sun');
        }

        if (altarCfg.rewardItem) {
            const rewardCopy = Object.assign({}, altarCfg.rewardItem);
            gs.addItem(rewardCopy);
            if (typeof gs.equipItem === 'function') {
                const curWeapon = gs.equipment && gs.equipment.weapon;
                const curBonus = curWeapon ? (curWeapon.damageBonus || 0) : 0;
                if (!curWeapon || (rewardCopy.damageBonus || 0) > curBonus) {
                    gs.equipItem(rewardCopy.id, 'weapon');
                }
            }
        }
        if (altarCfg.rewardGold) gs.player.gold = (gs.player.gold || 0) + altarCfg.rewardGold;
        if (altarCfg.rewardXp) {
            gs.player.xp = (gs.player.xp || 0) + altarCfg.rewardXp;
            if (typeof gs.checkLevelUp === 'function') {
                while (gs.checkLevelUp()) {}
            }
        }
        if (typeof gs.completeQuestGoal === 'function') {
            gs.completeQuestGoal('explore', 'sanctuary_altar');
        }
        if (typeof gs.save === 'function') gs.save();

        if (this.player && typeof this.player.syncEquipmentLayers === 'function') {
            this.player.syncEquipmentLayers();
        }
        if (sprite && typeof sprite.setTint === 'function') {
            sprite.setTint(0xb3e5fc);
        }
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play('quest');
        }
        if (this.events) {
            this.events.emit('InventoryUpdated');
            this.events.emit('EquipmentUpdated');
            this.events.emit('HudDirty');
            this.events.emit('DiscoveryBanner', 'Autel activé ! Épée de Fer (+18 ATQ) obtenue !', '#4fc3f7');
            this.events.emit('StartDialogue', altarCfg.name || 'Autel Runique', "Le Cristal Runique résonne ! Une Épée de Fer (+18 ATQ) forgée par les Anciens apparaît et s'équipe à ta ceinture (+50 Or, +80 XP).", () => {});
        }
        return true;
    }

    _handleBlacksmithInteraction(npc) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        let msg = npc.dialogue;
        if (gs) {
            if (typeof gs.unlockRecipe === 'function') {
                gs.unlockRecipe('sword_iron');
                gs.unlockRecipe('amulet_sun');
            }
            const altarActivated = Boolean(
                (gs.storyFlags && gs.storyFlags.sanctuary_altar_activated) ||
                (gs.worldFlags && gs.worldFlags.sanctuary_altar_activated)
            );
            let sq = (gs.quests || []).find(q => q && q.id === 'sanctuary_forge');
            if (!sq && typeof gs.startQuest === 'function') {
                gs.startQuest('sanctuary_forge');
                sq = (gs.quests || []).find(q => q && q.id === 'sanctuary_forge');
            }
            // Gérer le cas hors-ordre : le joueur a déjà activé l'Autel Runique avant de parler à Borin
            if (sq && sq.status === 'active' && altarActivated) {
                if (typeof gs.completeQuestGoal === 'function') {
                    gs.completeQuestGoal('explore', 'sanctuary_altar');
                    const completed = gs.completeQuestGoal('talk', 'npc_blacksmith');
                    if (completed) {
                        msg = "Par les flammes de la forge ! Cette Épée de Fer brille d'une lueur ancienne.\nPrends ces potions et cet or (+100 XP, +40 Or) : tu es prêt pour le Gardien des Lieux !";
                        if (this.events) {
                            this.events.emit('DiscoveryBanner', 'Quête terminée : Les Runes du Sanctuaire !', '#8ae645');
                        }
                    }
                }
            } else if (sq && sq.status === 'completed') {
                msg = "Ta lame d'acier est prête, Toya ! Si tu veux forger autre chose, mon établi est toujours ouvert.";
            }
            if (typeof gs.save === 'function') gs.save();
        }
        if (this.events) {
            this.events.emit('QuestUpdated');
            this.events.emit('InventoryUpdated');
            this.events.emit('HudDirty');
            this.events.emit('StartDialogue', npc.name || 'Forgeron', msg, () => {
                this.openWorkbench({ highlightRecipeId: 'sword_iron' });
            });
        }
    }

    _handleMerchantInteraction(npc) {
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (hud && typeof hud.openShop === 'function' && hud.menuBox) {
            if (this.events) {
                this.events.emit('OpenShop', npc);
            } else {
                hud.openShop(npc);
            }
            return;
        }
        // Fallback direct-trade pour compatibilité tests headless WorldScene sans HUDScene
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        let msg = npc.dialogue;
        if (gs && gs.player) {
            if ((gs.player.gold || 0) >= 15) {
                gs.player.gold -= 15;
                gs.addItem({ id: 'potion', name: 'Potion de Soin', qty: 1, iconKey: 'item_potion' });
                if (typeof gs.save === 'function') gs.save();
                if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                    window.audioManager.play('collect');
                }
                msg = `Merci Toya ! Voici une Potion de Soin (-15 Or). Il te reste ${gs.player.gold} Or.`;
            } else {
                const sellable = (gs.inventory || []).find(i => i && (i.id === 'wood' || i.id === 'fiber') && i.qty >= 3);
                if (sellable) {
                    gs.removeItem(sellable.id, 3);
                    gs.player.gold = (gs.player.gold || 0) + 10;
                    if (typeof gs.save === 'function') gs.save();
                    if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                        window.audioManager.play('loot');
                    }
                    msg = `Je t'achète 3× ${sellable.name} pour +10 Or ! Tu as maintenant ${gs.player.gold} Or (Potion : 15 Or).`;
                }
            }
        }
        if (this.events) {
            this.events.emit('InventoryUpdated');
            this.events.emit('HudDirty');
            this.events.emit('StartDialogue', npc.name || 'Marchande', msg, () => {});
        }
    }

    createClearingGate(gateCfg, ts) {
        if (!gateCfg) return null;
        const gx = gateCfg.tileX * ts + ts / 2;
        const gy = gateCfg.tileY * ts + ts / 2;
        const flagKey = gateCfg.flag || 'clearing_gate_open';
        const isAlreadyOpen = Boolean(window.gameState && window.gameState.worldFlags && window.gameState.worldFlags[flagKey]);

        const wall = this.createWall(gx, gy, gateCfg.width || ts, gateCfg.height || ts);
        if (isAlreadyOpen) {
            if (wall.body && typeof wall.body.setEnable === 'function') wall.body.setEnable(false);
            if (typeof wall.setActive === 'function') wall.setActive(false);
            if (this.walls) this.walls.remove(wall);
        }

        const openTex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_gate_open'))
            ? 'prop_gate_open'
            : 'tex_gate_open';
        const closedTex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_gate_closed'))
            ? 'prop_gate_closed'
            : 'tex_gate_closed';

        const sprite = this.add.sprite(gx, gy + ts * 0.2, isAlreadyOpen ? openTex : closedTex);
        sprite.setOrigin(0.5, 0.85);
        const shadow = this.add.sprite(gx, gy + ts * 0.2, 'tex_shadow');
        shadow.setScale(1.2, 0.75);
        this._applyDepth(sprite, 0, { shadow });

        this.gate = {
            id: gateCfg.id || 'clearing_gate',
            x: gx,
            y: gy,
            wall,
            sprite,
            flag: flagKey,
            isOpen: isAlreadyOpen,
            open: () => this.openClearingGate()
        };
        this.passageGate = this.gate;

        if (this.interactionManager) {
            this.interactionManager.register(this.gate, {
                id: gateCfg.id || 'clearing_gate',
                type: 'examine',
                radius: 76,
                priority: 1,
                label: 'Examiner la barrière',
                canInteract: () => Boolean(this.gate && !this.gate.isOpen),
                onInteract: () => this._handleGateInteraction()
            });
        }
        return this.gate;
    }

    _shouldClearingGateBeOpen() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs) return false;
        if (gs.worldFlags && gs.worldFlags.clearing_gate_open) return true;
        const qFs = Array.isArray(gs.quests) ? gs.quests.find(q => q && q.id === 'first_steps') : null;
        if (qFs && (qFs.status === 'completed' || (qFs.stepIndex || 0) >= 4)) return true;
        const hasStaff = (typeof gs._hasReinforcedStaff === 'function')
            ? gs._hasReinforcedStaff()
            : Boolean(
                (typeof gs.hasItem === 'function' && gs.hasItem('reinforced_staff', 1)) ||
                (gs.equipment && gs.equipment.weapon && gs.equipment.weapon.id === 'reinforced_staff')
            );
        if (hasStaff && (!qFs || (qFs.stepIndex || 0) >= 1)) return true;
        return false;
    }

    _handleGateInteraction() {
        if (!this.gate || this.gate.isOpen) return false;
        if (this._shouldClearingGateBeOpen()) {
            return this.openClearingGate({ celebratory: true });
        }
        if (this.events) {
            this.events.emit(
                'StartDialogue',
                'Barrière',
                "La barrière scelle le Vieux Sentier.\nFabrique le Bâton renforcé à l'Établi central pour l'ouvrir.",
                () => {},
                { skippable: true }
            );
        }
        return true;
    }

    openClearingGate(options = {}) {
        if (!this.gate) return false;
        const wasOpen = Boolean(this.gate.isOpen);
        this.gate.isOpen = true;
        if (this.gate.wall) {
            if (this.gate.wall.body && typeof this.gate.wall.body.setEnable === 'function') {
                this.gate.wall.body.setEnable(false);
            }
            if (typeof this.gate.wall.setActive === 'function') {
                this.gate.wall.setActive(false);
            }
            if (this.walls && typeof this.walls.remove === 'function') {
                this.walls.remove(this.gate.wall);
            }
        }
        if (this.gate.sprite && typeof this.gate.sprite.setTexture === 'function') {
            const openTex = (this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_gate_open'))
                ? 'prop_gate_open'
                : 'tex_gate_open';
            this.gate.sprite.setTexture(openTex);
        }
        if (window.gameState) {
            if (!window.gameState.worldFlags) window.gameState.worldFlags = {};
            window.gameState.worldFlags[this.gate.flag || 'clearing_gate_open'] = true;
            if (typeof window.gameState.save === 'function') {
                window.gameState.save();
            }
        }
        if (this.pathfinding && typeof this.pathfinding.rebuildFromScene === 'function') {
            this.pathfinding.rebuildFromScene(this);
        }
        if (!wasOpen && !(options && options.silent)) {
            if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
                window.audioManager.play('quest');
            }
            const bannerMsg = (options && options.celebratory)
                ? 'Votre nouveau bâton rayonne : la barrière du Vieux Sentier est ouverte !'
                : 'Passage ouvert : Le Vieux Sentier';
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(bannerMsg);
            }
            if (this.events) {
                this.events.emit('DiscoveryBanner', bannerMsg, '#8ae645');
            }
        }
        return true;
    }

    buildHouses(houseCells, ts) {
        if (houseCells.length === 0) return;
        
        let minX = Math.min(...houseCells.map(c => c.x));
        let maxX = Math.max(...houseCells.map(c => c.x));
        let minY = Math.min(...houseCells.map(c => c.y));
        let maxY = Math.max(...houseCells.map(c => c.y));
        
        let width = (maxX - minX + 1) * ts;
        let height = (maxY - minY + 1) * ts;
        let cx = minX * ts + width / 2;
        let baseY = (maxY + 1) * ts;

        // Collision 2.5D : fondation solide sur row maxY (porte élargie ~61 px au centre) + paroi arrière anti-intrusion,
        // tout en laissant le nord du toit praticable pour l'occlusion 2.5D
        let foundationY = maxY * ts + ts * 0.75;
        let foundationH = ts * 0.5;
        // Mur gauche
        this.createWall(minX * ts + width * 0.18, foundationY, width * 0.32, foundationH);
        // Mur droit (porte libre au centre ~61 px)
        this.createWall(minX * ts + width * 0.82, foundationY, width * 0.32, foundationH);
        // Paroi arrière de la façade (empêche Toya de marcher à l'intérieur des murs, sans bloquer derrière le toit)
        this.createWall(cx, maxY * ts + ts * 0.18, width * 0.86, ts * 0.36);

        // Sprite volumétrique du chalet 2.5D
        let houseSprite = this.add.sprite(cx, baseY, 'tex_house');
        houseSprite.setOrigin(0.5, 1.0);
        let houseShadow = this.add.sprite(cx, baseY - 3, 'tex_shadow');
        houseShadow.setScale(width / 38, 1.15);
        if (typeof houseShadow.setAlpha === 'function') houseShadow.setAlpha(0.6);
        this._applyDepth(houseSprite, 0, { baseY, shadow: houseShadow });

        // Enregistrement du toit dans l'OcclusionManager
        if (this.occlusionManager) {
            this.occlusionManager.register(
                houseSprite,
                {
                    minX: minX * ts,
                    maxX: (maxX + 1) * ts,
                    minY: minY * ts - 48,
                    maxY: maxY * ts + ts * 0.5
                },
                0.35,
                baseY
            );
        }

        // Zone de porte d'entrée
        if (this.currentMapData.doorsData && this.currentMapData.doorsData.houseDoorTarget) {
            let doorZone = this.add.zone(cx, maxY * ts + ts * 0.65, ts * 0.6, ts * 0.7);
            this.physics.add.existing(doorZone, true);
            doorZone.doorData = {
                targetMap: this.currentMapData.doorsData.houseDoorTarget,
                targetSpawn: this.currentMapData.doorsData.houseSpawn
            };
            this.doorGroup.add(doorZone);
        }
    }

    generateTextures(ts) {
        // --- 1. Ombre au sol (tex_shadow) ---
        if (!this.textures.exists('tex_shadow')) {
            let gShadow = this.make.graphics({x:0, y:0, add:false});
            gShadow.fillStyle(0x000000, 0.35);
            gShadow.fillEllipse(16, 10, 30, 16);
            gShadow.generateTexture('tex_shadow', 32, 20);
        }

        // --- 2. Grand Arbre 2.5D (tex_tree : 128x160 px) ---
        if (!this.textures.exists('tex_tree')) {
            let gTree = this.make.graphics({x:0, y:0, add:false});
            let tw = 128, th = 160;
            
            // Tronc noueux en bois foncé
            gTree.fillStyle(0x382214); // Ombre du tronc
            gTree.fillRect(tw/2 - 14, 80, 28, 70);
            gTree.fillStyle(0x4a2e1b); // Corps du tronc
            gTree.fillRect(tw/2 - 10, 80, 20, 70);
            // Racines évasées
            gTree.fillRect(tw/2 - 20, 136, 10, 14);
            gTree.fillRect(tw/2 + 10, 136, 10, 14);
            gTree.fillStyle(0x2d7a2d); // Mousse au pied
            gTree.fillRect(tw/2 - 12, 140, 6, 8);
            gTree.fillRect(tw/2 + 6, 142, 6, 6);

            // Canopée volumétrique 3 couches (Akira Toriyama pixel art)
            // Couche 1: Vert très sombre (arrière et dessous)
            gTree.fillStyle(0x1b431b);
            gTree.fillCircle(tw/2, 50, 48);
            gTree.fillCircle(tw/2 - 26, 60, 30);
            gTree.fillCircle(tw/2 + 26, 60, 30);
            
            // Couche 2: Vert moyen riche
            gTree.fillStyle(0x2d7a2d);
            gTree.fillCircle(tw/2, 44, 40);
            gTree.fillCircle(tw/2 - 22, 54, 24);
            gTree.fillCircle(tw/2 + 22, 54, 24);
            
            // Couche 3: Vert clair ensoleillé (haut et face avant)
            gTree.fillStyle(0x52b752);
            gTree.fillCircle(tw/2, 34, 30);
            gTree.fillCircle(tw/2 - 16, 44, 18);
            gTree.fillCircle(tw/2 + 16, 44, 18);
            
            // Reflet jaune/vert vif sur la couronne
            gTree.fillStyle(0x8ae645);
            gTree.fillCircle(tw/2 - 8, 24, 14);
            gTree.fillCircle(tw/2 + 10, 26, 10);
            gTree.generateTexture('tex_tree', tw, th);
        }

        // --- 3. Petit Arbre 2.5D (tex_tree_small : 64x96 px) ---
        if (!this.textures.exists('tex_tree_small')) {
            let gSTree = this.make.graphics({x:0, y:0, add:false});
            let stw = 64, sth = 96;
            gSTree.fillStyle(0x382214);
            gSTree.fillRect(stw/2 - 6, 52, 12, 38);
            gSTree.fillStyle(0x4a2e1b);
            gSTree.fillRect(stw/2 - 4, 52, 8, 38);
            
            gSTree.fillStyle(0x1b431b);
            gSTree.fillCircle(stw/2, 34, 26);
            gSTree.fillStyle(0x2d7a2d);
            gSTree.fillCircle(stw/2, 30, 22);
            gSTree.fillStyle(0x52b752);
            gSTree.fillCircle(stw/2, 24, 16);
            gSTree.fillStyle(0x8ae645);
            gSTree.fillCircle(stw/2 - 4, 18, 8);
            gSTree.generateTexture('tex_tree_small', stw, sth);
        }

        // --- 4. Buisson 2.5D (tex_bush : 64x64 px) ---
        if (!this.textures.exists('tex_bush')) {
            let gBush = this.make.graphics({x:0, y:0, add:false});
            gBush.fillStyle(0x1b431b);
            gBush.fillCircle(32, 36, 22);
            gBush.fillStyle(0x2e7d32);
            gBush.fillCircle(32, 32, 18);
            gBush.fillStyle(0x4caf50);
            gBush.fillCircle(30, 26, 12);
            // Baies rouges
            gBush.fillStyle(0xe53935);
            gBush.fillRect(24, 24, 4, 4);
            gBush.fillRect(36, 28, 4, 4);
            gBush.fillRect(28, 38, 4, 4);
            gBush.fillRect(40, 36, 4, 4);
            gBush.generateTexture('tex_bush', ts, ts);
        }

        // --- 5. Falaise Volumétrique 2.5D (tex_cliff : 64x64 px) ---
        if (!this.textures.exists('tex_cliff')) {
            let gCliff = this.make.graphics({x:0, y:0, add:false});
            // Plateau supérieur herbeux
            gCliff.fillStyle(0x5c9e2b);
            gCliff.fillRect(0, 0, ts, 16);
            gCliff.fillStyle(0x78c028); // Liseré herbe vive
            gCliff.fillRect(0, 14, ts, 3);
            // Franges d'herbe qui retombent
            gCliff.fillStyle(0x46821a);
            gCliff.fillRect(4, 16, 6, 5);
            gCliff.fillRect(20, 16, 8, 6);
            gCliff.fillRect(42, 16, 6, 4);
            gCliff.fillRect(54, 16, 6, 7);

            // Paroi rocheuse verticale avec strates horizontales
            gCliff.fillStyle(0x616161); // Base pierre grise
            gCliff.fillRect(0, 20, ts, ts - 20);
            gCliff.fillStyle(0x424242); // Strate sombre et fissures
            gCliff.fillRect(0, 32, ts, 4);
            gCliff.fillRect(16, 36, 8, 12);
            gCliff.fillRect(40, 26, 12, 8);
            gCliff.fillRect(0, 52, ts, 4);
            gCliff.fillStyle(0x9e9e9e); // Arêtes et reflets
            gCliff.fillRect(0, 22, ts, 2);
            gCliff.fillRect(12, 30, 16, 2);
            gCliff.fillRect(36, 48, 20, 2);
            gCliff.generateTexture('tex_cliff', ts, ts);
        }

        // --- 6. Chalet Fantasy 2.5D (tex_house : 192x240 px) ---
        if (!this.textures.exists('tex_house')) {
            let gHouse = this.make.graphics({x:0, y:0, add:false});
            let hw = ts * 3; // 192 px
            let hh = ts * 3 + 48; // 240 px

            // Cheminée en pierre sur la droite
            gHouse.fillStyle(0x607d8b);
            gHouse.fillRect(hw - 36, 16, 22, 70);
            gHouse.fillStyle(0x37474f); // Briques
            gHouse.fillRect(hw - 36, 28, 22, 3);
            gHouse.fillRect(hw - 36, 46, 22, 3);
            gHouse.fillRect(hw - 36, 64, 22, 3);
            gHouse.fillStyle(0x263238); // Chapeau de cheminée
            gHouse.fillRect(hw - 40, 12, 30, 6);

            // Toit en bâtière 3/4 perspective (tuiles terre cuite)
            // Rangées de tuiles rouges / orange
            gHouse.fillStyle(0xc0392b);
            gHouse.fillRect(12, 30, hw - 24, 76);
            gHouse.fillStyle(0xd35400);
            gHouse.fillRect(16, 44, hw - 32, 10);
            gHouse.fillRect(14, 64, hw - 28, 10);
            gHouse.fillRect(12, 84, hw - 24, 10);
            gHouse.fillStyle(0xba4a00); // Lignes d'ombre des tuiles
            gHouse.fillRect(12, 54, hw - 24, 3);
            gHouse.fillRect(12, 74, hw - 24, 3);
            gHouse.fillRect(12, 94, hw - 24, 3);
            // Faîtage éclairé
            gHouse.fillStyle(0xf39c12);
            gHouse.fillRect(8, 26, hw - 16, 6);

            // Débord d'avant-toit et ombre portée sur la façade
            gHouse.fillStyle(0x4a2e1b);
            gHouse.fillRect(6, 102, hw - 12, 6);
            gHouse.fillStyle(0x1a0f0a); // Ombre sous le toit
            gHouse.fillRect(8, 108, hw - 16, 8);

            // Façade à colombages (panneaux crème et poutres en chêne foncé)
            gHouse.fillStyle(0xfef9e7); // Plâtre crème
            gHouse.fillRect(12, 114, hw - 24, 106);

            // Poutres verticales et horizontales
            gHouse.fillStyle(0x4e342e);
            gHouse.fillRect(12, 114, 8, 106); // Poutre gauche
            gHouse.fillRect(hw - 20, 114, 8, 106); // Poutre droite
            gHouse.fillRect(12, 160, hw - 24, 8); // Poutre intermédiaire
            // Poutres diagonales (croix de Saint-André)
            gHouse.fillRect(40, 114, 8, 46);
            gHouse.fillRect(hw - 48, 114, 8, 46);

            // Fenêtres illuminées (lumière intérieure dorée chaleureuse)
            // Fenêtre gauche
            gHouse.fillStyle(0x5d4037); // Volets
            gHouse.fillRect(24, 126, 4, 24);
            gHouse.fillRect(46, 126, 4, 24);
            gHouse.fillStyle(0xffca28); // Vitre allumée
            gHouse.fillRect(28, 126, 18, 24);
            gHouse.fillStyle(0xfff9c4);
            gHouse.fillRect(30, 128, 6, 8);
            gHouse.fillStyle(0x3e2723); // Croisillons
            gHouse.fillRect(36, 126, 2, 24);
            gHouse.fillRect(28, 137, 18, 2);

            // Fenêtre droite
            gHouse.fillStyle(0x5d4037);
            gHouse.fillRect(hw - 50, 126, 4, 24);
            gHouse.fillRect(hw - 28, 126, 4, 24);
            gHouse.fillStyle(0xffca28);
            gHouse.fillRect(hw - 46, 126, 18, 24);
            gHouse.fillStyle(0xfff9c4);
            gHouse.fillRect(hw - 44, 128, 6, 8);
            gHouse.fillStyle(0x3e2723);
            gHouse.fillRect(hw - 38, 126, 2, 24);
            gHouse.fillRect(hw - 46, 137, 18, 2);

            // Porte d'entrée en bois avec ferrures
            gHouse.fillStyle(0x6d4c41);
            gHouse.fillRect(hw/2 - 16, 168, 32, 52);
            gHouse.fillStyle(0x4e342e); // Lattes verticales
            gHouse.fillRect(hw/2 - 6, 168, 2, 52);
            gHouse.fillRect(hw/2 + 6, 168, 2, 52);
            gHouse.fillStyle(0x111111); // Poignée et gonds
            gHouse.fillRect(hw/2 + 8, 192, 4, 6);
            gHouse.fillRect(hw/2 - 14, 174, 6, 3);
            gHouse.fillRect(hw/2 - 14, 206, 6, 3);

            // Soubassement en pierre de taille
            gHouse.fillStyle(0x78909c);
            gHouse.fillRect(10, 220, hw - 20, 16);
            gHouse.fillStyle(0x455a64);
            gHouse.fillRect(10, 226, hw - 20, 2);
            gHouse.fillRect(40, 220, 2, 16);
            gHouse.fillRect(90, 220, 2, 16);
            gHouse.fillRect(140, 220, 2, 16);
            gHouse.generateTexture('tex_house', hw, hh);
        }

        // --- 7. Ruine Antique 2.5D (tex_ruin : 64x80 px) ---
        if (!this.textures.exists('tex_ruin')) {
            let gRuin = this.make.graphics({x:0, y:0, add:false});
            gRuin.fillStyle(0x424242);
            gRuin.fillRect(12, 16, 40, 60);
            gRuin.fillStyle(0x757575);
            gRuin.fillRect(16, 16, 32, 60);
            // Cannelures de colonne
            gRuin.fillStyle(0x9e9e9e);
            gRuin.fillRect(20, 22, 4, 48);
            gRuin.fillRect(28, 22, 4, 48);
            gRuin.fillRect(36, 22, 4, 48);
            // Chapiteau et fissures
            gRuin.fillStyle(0xbdbdbd);
            gRuin.fillRect(10, 12, 44, 8);
            gRuin.fillStyle(0x212121);
            gRuin.fillRect(24, 34, 12, 4);
            gRuin.fillRect(32, 38, 4, 10);
            // Lierre grimpant
            gRuin.fillStyle(0x2e7d32);
            gRuin.fillRect(14, 42, 6, 6);
            gRuin.fillRect(16, 54, 8, 6);
            gRuin.fillRect(38, 58, 6, 6);
            gRuin.generateTexture('tex_ruin', ts, ts + 16);
        }

        // --- 8. Petite Ruine / Rocher 2.5D (tex_ruin_small : 64x48 px) ---
        if (!this.textures.exists('tex_ruin_small')) {
            let gRock = this.make.graphics({x:0, y:0, add:false});
            gRock.fillStyle(0x424242);
            gRock.fillCircle(32, 26, 18);
            gRock.fillStyle(0x757575);
            gRock.fillCircle(30, 24, 15);
            gRock.fillStyle(0x9e9e9e);
            gRock.fillCircle(26, 20, 9);
            gRock.fillStyle(0x2e7d32); // Mousse
            gRock.fillRect(28, 28, 8, 4);
            gRock.generateTexture('tex_ruin_small', ts, 48);
        }

        // --- 9. Panneau indicateur 2.5D (tex_sign) ---
        if (!this.textures.exists('tex_sign')) {
            let gSign = this.make.graphics({x:0, y:0, add:false});
            gSign.fillStyle(0x4a2e1b);
            gSign.fillRect(ts/2 - 4, 28, 8, 32);
            gSign.fillStyle(0x8a6235);
            gSign.fillRect(ts/2 - 18, 14, 36, 16);
            gSign.fillStyle(0x3a2512); // Flèche gravée
            gSign.fillRect(ts/2 - 10, 20, 16, 3);
            gSign.fillRect(ts/2 + 6, 18, 3, 7);
            gSign.generateTexture('tex_sign', ts, ts);
        }

        // --- 10. Clôture 2.5D (tex_fence) ---
        if (!this.textures.exists('tex_fence')) {
            let gFence = this.make.graphics({x:0, y:0, add:false});
            gFence.fillStyle(0x4e342e);
            gFence.fillRect(8, 16, 8, 44);
            gFence.fillRect(ts - 16, 16, 8, 44);
            gFence.fillStyle(0x8a6235);
            gFence.fillRect(4, 24, ts - 8, 6);
            gFence.fillRect(4, 40, ts - 8, 6);
            gFence.generateTexture('tex_fence', ts, ts);
        }

        // --- 11. Coffre au trésor 2.5D (tex_chest_closed / opened) ---
        if (!this.textures.exists('tex_chest_closed')) {
            let gChest = this.make.graphics({x:0, y:0, add:false});
            gChest.fillStyle(0x5d4037);
            gChest.fillRect(14, 20, 36, 28);
            gChest.fillStyle(0x8d6e63);
            gChest.fillRect(16, 22, 32, 24);
            // Ferrures dorées et serrure
            gChest.fillStyle(0xffb300);
            gChest.fillRect(14, 30, 36, 4);
            gChest.fillRect(30, 30, 6, 10);
            gChest.fillStyle(0x000000);
            gChest.fillRect(32, 34, 2, 4);
            gChest.generateTexture('tex_chest_closed', ts, ts);
        }

        if (!this.textures.exists('tex_chest_opened')) {
            let gChestO = this.make.graphics({x:0, y:0, add:false});
            gChestO.fillStyle(0x5d4037);
            gChestO.fillRect(14, 26, 36, 24);
            gChestO.fillStyle(0x211005); // Intérieur sombre
            gChestO.fillRect(18, 28, 28, 12);
            // Couvercle relevé en 3D
            gChestO.fillStyle(0x8d6e63);
            gChestO.fillRect(14, 12, 36, 12);
            gChestO.fillStyle(0xffb300);
            gChestO.fillRect(14, 16, 36, 3);
            gChestO.generateTexture('tex_chest_opened', ts, ts);
        }

        // --- 12. PNJ Cristal 2.5D (tex_npc / npc_guide) ---
        if (!this.textures.exists('tex_npc') && !this.textures.exists('npc_guide')) {
            let gNpc = this.make.graphics({x:0, y:0, add:false});
            // Socle en pierre ornée
            gNpc.fillStyle(0x455a64);
            gNpc.fillRect(16, 40, 32, 16);
            gNpc.fillStyle(0x78909c);
            gNpc.fillRect(18, 38, 28, 4);
            // Cristal cyan flottant
            gNpc.fillStyle(0x00e5ff);
            gNpc.fillRect(26, 12, 12, 22);
            gNpc.fillRect(28, 6, 8, 34);
            gNpc.fillStyle(0xffffff); // Reflet
            gNpc.fillRect(30, 10, 4, 14);
            gNpc.generateTexture('tex_npc', ts, ts);
            gNpc.generateTexture('npc_guide', ts, ts);
        }

        // --- 13. Particule feuille (tex_leaf) ---
        if (!this.textures.exists('tex_leaf')) {
            let gLeaf = this.make.graphics({x:0, y:0, add:false});
            gLeaf.fillStyle(0x7cb342, 0.9);
            gLeaf.fillRect(0, 0, 6, 6);
            gLeaf.generateTexture('tex_leaf', 6, 6);
        }

        // --- 14. Mur intérieur (tex_wall) ---
        if (!this.textures.exists('tex_wall')) {
            let gWall = this.make.graphics({x:0, y:0, add:false});
            gWall.fillStyle(0x4e342e);
            gWall.fillRect(0, 0, ts, ts);
            gWall.fillStyle(0x3e2723);
            gWall.fillRect(0, ts - 8, ts, 8);
            gWall.fillStyle(0x6d4c41);
            gWall.fillRect(0, 16, ts, 2);
            gWall.fillRect(0, 36, ts, 2);
            gWall.generateTexture('tex_wall', ts, ts);
        }

        // --- 15. Herbe Médicinale 2.5D fallback (tex_herb) ---
        if (!this.textures.exists('tex_herb')) {
            let gHerb = this.make.graphics({x:0, y:0, add:false});
            gHerb.fillStyle(0x1b431b);
            gHerb.fillCircle(32, 38, 16);
            gHerb.fillStyle(0x43a047);
            gHerb.fillCircle(32, 34, 13);
            gHerb.fillStyle(0xffe066);
            gHerb.fillRect(24, 22, 4, 4);
            gHerb.fillRect(32, 18, 4, 4);
            gHerb.fillRect(38, 24, 4, 4);
            gHerb.generateTexture('tex_herb', ts, ts);
        }

        // --- 16. Souche 2.5D fallback (tex_stump) ---
        if (!this.textures.exists('tex_stump')) {
            let gStump = this.make.graphics({x:0, y:0, add:false});
            gStump.fillStyle(0x4e342e);
            gStump.fillRect(18, 26, 28, 24);
            gStump.fillStyle(0x8d6e63);
            gStump.fillEllipse(32, 26, 28, 14);
            gStump.fillStyle(0xd7ccc8);
            gStump.fillEllipse(32, 26, 18, 8);
            gStump.generateTexture('tex_stump', ts, ts);
        }

        // --- 17. Établi 2.5D fallback (tex_workbench) ---
        if (!this.textures.exists('tex_workbench')) {
            let gWb = this.make.graphics({x:0, y:0, add:false});
            gWb.fillStyle(0x4e342e);
            gWb.fillRect(10, 32, 8, 24);
            gWb.fillRect(46, 32, 8, 24);
            gWb.fillStyle(0x8d6e63);
            gWb.fillRect(6, 20, 52, 16);
            gWb.fillStyle(0xb0bec5);
            gWb.fillRect(16, 22, 10, 6);
            gWb.fillStyle(0xd4af37);
            gWb.fillRect(34, 22, 12, 4);
            gWb.generateTexture('tex_workbench', ts, ts);
        }

        // --- 18. Barrière fermée / ouverte fallback (tex_gate_closed / tex_gate_open) ---
        if (!this.textures.exists('tex_gate_closed')) {
            let gGateC = this.make.graphics({x:0, y:0, add:false});
            gGateC.fillStyle(0x4e342e);
            gGateC.fillRect(4, 16, 8, 44);
            gGateC.fillRect(ts - 12, 16, 8, 44);
            gGateC.fillStyle(0x8a6235);
            gGateC.fillRect(4, 24, ts - 8, 8);
            gGateC.fillRect(4, 40, ts - 8, 8);
            gGateC.fillStyle(0xffca28);
            gGateC.fillRect(ts / 2 - 4, 30, 8, 10);
            gGateC.generateTexture('tex_gate_closed', ts, ts);
        }
        if (!this.textures.exists('tex_gate_open')) {
            let gGateO = this.make.graphics({x:0, y:0, add:false});
            gGateO.fillStyle(0x4e342e);
            gGateO.fillRect(4, 16, 8, 44);
            gGateO.fillRect(ts - 12, 16, 8, 44);
            gGateO.generateTexture('tex_gate_open', ts, ts);
        }
    }

    _shakeCamera(duration, intensity) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const acc = gs && gs.accessibility ? gs.accessibility : null;
        const shakeEnabled = acc ? (acc.cameraShakeEnabled !== false) : true;
        const reducedMotion = Boolean(acc && acc.reducedMotion === true);
        if (shakeEnabled && !reducedMotion && this.cameras && this.cameras.main && typeof this.cameras.main.shake === 'function') {
            this.cameras.main.shake(duration, intensity);
        }
    }

    _handleIntroGuideInteraction(npc) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const quest = gs && Array.isArray(gs.quests) ? gs.quests.find(q => q.id === 'first_steps') : null;
        let dialogueText = npc.dialogue || "Explore la clairière, jeune aventurier !";
        let dialoguePages = null;
        let optionalTopic = null;

        if (typeof this._resetTutorialStuckTimer === 'function') {
            this._resetTutorialStuckTimer();
        }
        if (gs && typeof gs.markTutorialCueDone === 'function') {
            gs.markTutorialCueDone('talk_guide');
        }

        const hasReinforcedStaff = Boolean(
            gs && (
                (typeof gs._hasReinforcedStaff === 'function' && gs._hasReinforcedStaff()) ||
                (typeof gs.hasItem === 'function' && gs.hasItem('reinforced_staff', 1)) ||
                (gs.equipment && gs.equipment.weapon && gs.equipment.weapon.id === 'reinforced_staff')
            )
        );

        if (quest && quest.status === 'active' && Array.isArray(quest.steps)) {
            const wasTalkStep = Boolean(quest.steps[quest.stepIndex || 0] && quest.steps[quest.stepIndex || 0].id === 'talk_guide');
            if (typeof gs.fastForwardFirstStepsFromAction === 'function') {
                gs.fastForwardFirstStepsFromAction('talk');
            } else if (typeof gs.completeQuestGoal === 'function') {
                gs.completeQuestGoal('talk', npc.id || 'npc_guide_intro');
            }

            if ((hasReinforcedStaff || (gs.worldFlags && gs.worldFlags.clearing_gate_open)) && this.gate && !this.gate.isOpen) {
                this.openClearingGate({ celebratory: true });
            }

            const stepIdx = quest.stepIndex || 0;
            const step = quest.steps[stepIdx] || null;
            const stepId = step ? step.id : null;
            const woodQty = typeof gs.getItemCount === 'function' ? gs.getItemCount('wood') : 0;
            const stoneQty = typeof gs.getItemCount === 'function' ? gs.getItemCount('stone') : 0;

            if (quest.status === 'completed') {
                dialoguePages = [
                    "Incroyable, Toya ! Tu as sécurisé le sentier et examiné la stèle par toi-même.",
                    "Suis le sentier à l'est pour rejoindre le Village : le Sanctuaire t'attend."
                ];
            } else if (stepId === 'explore_clearing') {
                dialoguePages = [
                    "Te voilà debout, Toya ! La route du Sanctuaire a tremblé cette nuit, et d'étranges lueurs parcourent le Vieux Sentier.",
                    "Explore le bosquet à l'est du chalet : rassemble du bois et de la pierre pour forger un Bâton renforcé."
                ];
                optionalTopic = {
                    label: 'En savoir plus',
                    text: "Eldrin : « Cette clairière reste paisible, mais au-delà de la barrière à l'est, des créatures s'agitent. Un vieux carnet t'attend aussi dans la cabane. »"
                };
            } else if (stepId === 'gather_materials') {
                if (wasTalkStep) {
                    dialoguePages = [
                        "Bien vu d'avoir déjà repéré le bosquet !",
                        `Rassemble Bois ×3 (${woodQty}/3) et Pierre ×2 (${stoneQty}/2), puis passe à l'Établi central.`
                    ];
                } else {
                    dialogueText = `Il te faut Bois ×3 (${woodQty}/3) et Pierre ×2 (${stoneQty}/2) dans le bosquet, puis passe à l'Établi central.`;
                }
                optionalTopic = {
                    label: 'En savoir plus',
                    text: "Eldrin : « Les souches, rochers et buissons de la clairière repoussent régulièrement. Prends le temps d'explorer ! »"
                };
            } else if (stepId === 'craft_reinforced_staff') {
                dialogueText = "Tu as déjà tout ce qu'il faut ! Approche-toi de l'Établi central devant toi pour façonner ton Bâton renforcé.";
                optionalTopic = {
                    label: 'En savoir plus',
                    text: "Eldrin : « Dès que ton bâton sera prêt, son éclat ouvrira de lui-même la barrière du Vieux Sentier vers l'est. »"
                };
            } else if (stepId === 'defeat_trail_enemies') {
                dialogueText = "Ton Bâton renforcé rayonne ! Traverse la barrière ouverte à l'est, écarte les créatures du Vieux Sentier et examine la stèle runique.";
                optionalTopic = {
                    label: 'En savoir plus',
                    text: "Eldrin : « En combat, clique un ennemi pour frapper, utilise les compétences en bas d'écran et esquive avec un clic droit. »"
                };
            } else if (stepId === 'inspect_clearing_stele') {
                dialogueText = "Le Vieux Sentier est dégagé ! Examine la stèle runique tout au bout du chemin pour découvrir la source des secousses.";
            }
        } else if (quest && quest.status === 'completed') {
            if (gs && (!gs.worldFlags || !gs.worldFlags.eldrin_farewell_gift)) {
                if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
                gs.worldFlags.eldrin_farewell_gift = true;
                if (typeof gs.addItem === 'function') {
                    gs.addItem({ id: 'berry', name: 'Baie sauvage', qty: 1, iconKey: 'item_berry' });
                }
                if (this.events) this.events.emit('InventoryUpdated');
                dialogueText = "Bonne route vers le Village, Toya ! Garde cette baie pour le voyage — je veillerai sur la clairière.";
            } else {
                dialogueText = "Le Vieux Sentier est libre, Toya ! Suis la sortie à l'est pour rejoindre le Village.";
            }
            optionalTopic = {
                label: 'En savoir plus',
                text: "Eldrin : « Parle à l'Ancien et au Forgeron Borin au Village. Ils savent comment apaiser le Sanctuaire Ancien. »"
            };
        }

        if (this.events) {
            this.events.emit('QuestUpdated');
            this.events.emit('HudDirty');
            const payload = dialoguePages || dialogueText;
            const opts = { skippable: true };
            if (optionalTopic) opts.optionalTopic = optionalTopic;
            this.events.emit('StartDialogue', npc.name || 'Guide', payload, () => {}, opts);
        }
    }

    handleInteraction(playerHitbox, interactiveZone) {
        if (!interactiveZone) return;
        if (interactiveZone.npcData) {
            let npc = interactiveZone.npcData;
            if (npc.id === 'npc_guide_intro') {
                this._handleIntroGuideInteraction(npc);
                return;
            }
            if (npc.role === 'blacksmith') {
                this._handleBlacksmithInteraction(npc);
                return;
            }
            if (npc.role === 'merchant') {
                this._handleMerchantInteraction(npc);
                return;
            }
            let dialogueText = npc.dialogue;
            // Adapter les indications de touches dans le dialogue du Guide au périphérique actif
            if (npc.id === 'npc1' && typeof window !== 'undefined' && window.inputManager) {
                const im = window.inputManager;
                const attackPrompt = im.getPrompt('ATTACK', 'Récolter / Attaquer');
                const craftPrompt = im.getPrompt('CRAFT', 'Artisanat');
                dialogueText = `Bienvenue, jeune aventurier.\nRécolte un buisson ou une herbe proche (${attackPrompt}).\nFabrique un outil (${craftPrompt}), puis traverse le pont vers les Terres Sauvages !`;
            }
            this.events.emit('StartDialogue', npc.name, dialogueText, () => {});
            if (window.gameState && window.gameState.completeQuestGoal) {
                if (window.gameState.completeQuestGoal('talk', npc.id)) {
                    // Débloquer l'objectif long terme L'Épreuve du Gardien dès que le Guide du Village a briefé Toya
                    if (npc.id === 'npc1' && typeof window.gameState.startQuest === 'function') {
                        const alreadyDefeated = Boolean(window.gameState.storyFlags && window.gameState.storyFlags.boss_guardian_defeated);
                        const hasTrial = Array.isArray(window.gameState.quests) && window.gameState.quests.some(q => q && q.id === 'guardian_trial');
                        if (!alreadyDefeated && !hasTrial) {
                            window.gameState.startQuest('guardian_trial');
                        }
                    }
                    this.events.emit('QuestUpdated');
                    this.events.emit('HudDirty');
                }
            }
        } else if (interactiveZone.workbenchData) {
            this.openWorkbench();
        } else if (interactiveZone.steleData) {
            this._handleSteleInteraction(interactiveZone.steleData, interactiveZone.sprite);
        } else if (interactiveZone.altarData) {
            this._handleAltarInteraction(interactiveZone.altarData, interactiveZone.sprite);
        } else if (interactiveZone.platformerPassageData) {
            this.enterPlatformerDungeon(interactiveZone.platformerPassageData);
        } else if (interactiveZone.examineData || interactiveZone.signText) {
            this._handleExamineInteraction(interactiveZone.examineData || {
                title: 'Panneau',
                text: interactiveZone.signText || ''
            });
        } else if (interactiveZone.chestData) {
            let chest = interactiveZone.chestData;
            if (!chest.opened) {
                chest.opened = true;
                if (interactiveZone.sprite && typeof interactiveZone.sprite.setTexture === 'function') {
                    interactiveZone.sprite.setTexture('tex_chest_opened');
                }
                const rewardParts = [];
                if (chest.item && window.gameState && typeof window.gameState.addItem === 'function') {
                    window.gameState.addItem(Object.assign({}, chest.item));
                    rewardParts.push(`${chest.item.name} x${chest.item.qty || 1}`);
                }
                if (typeof chest.gold === 'number' && chest.gold > 0 && window.gameState && window.gameState.player) {
                    window.gameState.player.gold = (window.gameState.player.gold || 0) + chest.gold;
                    rewardParts.push(`${chest.gold} Or`);
                }
                if (window.gameState) {
                    if (chest.id) {
                        if (!window.gameState.worldFlags) window.gameState.worldFlags = {};
                        window.gameState.worldFlags[`chest_${chest.id}_opened`] = true;
                    }
                    if (typeof window.gameState.save === 'function') {
                        window.gameState.save();
                    }
                }
                const summary = rewardParts.length > 0 ? rewardParts.join(' + ') : 'Trésor';
                let txt = this.add.text(this.player.x, this.player.y - 50, `Obtenu: ${summary}`, {
                    fontSize: '12px',
                    color: '#ffff00',
                    fontFamily: '"Press Start 2P"',
                    stroke: '#000',
                    strokeThickness: 4
                });
                txt.setDepth(9002);
                const reducedMotion = Boolean(window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
                if (!reducedMotion && this.tweens && typeof this.tweens.add === 'function') {
                    this.tweens.add({ targets: txt, y: txt.y - 50, alpha: 0, duration: 2000, onComplete: () => txt.destroy() });
                } else {
                    this.time.delayedCall(1200, () => { if (txt && typeof txt.destroy === 'function') txt.destroy(); });
                }
                if (window.audioManager) window.audioManager.play('collect');
                if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                    window.announce(`Coffre ouvert : ${summary}`);
                }
                if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.vibrate === 'function') {
                    window.inputManager.vibrate('light');
                }
                if (this.events) {
                    this.events.emit('InventoryUpdated');
                    this.events.emit('QuestUpdated');
                    this.events.emit('HudDirty');
                }
            }
        }
    }

    update(time, delta = 16) {
        if (window.gameState && window.gameState.player && window.gameState.player.hp <= 0) {
            if (!this.isDead) {
                this.isDead = true;
                this.cancelPendingAction('death');
                this.cancelSkillTargeting(false);
                if (this.player) {
                    this.player.clearMovePath();
                    this.player.setTint(0xff0000);
                    this.player.active = false;
                    this.player.setVelocity(0);
                }
                if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                    window.announce("Défaite ! Choisissez de réapparaître au point sûr ou de charger votre sauvegarde.");
                }
                const hudDefeat = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
                if (hudDefeat && typeof hudDefeat.showDefeatModal === 'function') {
                    this.events.emit('PlayerDefeated');
                } else {
                    const cx = this.player ? this.player.x : 400;
                    const cy = this.player ? this.player.y : 300;
                    const txt = this.add.text(cx, cy - 26, "GAME OVER", { fontSize: '28px', fontFamily: '"Press Start 2P"', color: '#ff3b30', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(10000);
                    const sub = this.add.text(cx, cy + 6, "Retour en lieu sûr...", { fontSize: '10px', fontFamily: '"Press Start 2P"', color: '#ffd54f', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(10000);
                    this.time.delayedCall(1800, () => {
                        if (txt && typeof txt.destroy === 'function') txt.destroy();
                        if (sub && typeof sub.destroy === 'function') sub.destroy();
                        this._respawnPlayerSafely();
                    });
                }
            }
            return;
        }

        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        if (im && typeof im.update === 'function') {
            im.update(time);
        }

        // Interaction manette (A/Croix), clavier rebound ou clic droit contextuel
        const domBlocked = Boolean(
            typeof window !== 'undefined' &&
            window.inputContextController &&
            typeof window.inputContextController.isDomBlockingWorldInput === 'function' &&
            window.inputContextController.isDomBlockingWorldInput()
        );
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (im && this.player && this.player.active && !domBlocked && (!hud || (!hud.isMenuActive && !hud.isDialogueActive))) {
            const interactPressed = im.justDown('INTERACT');
            const secondaryPressed = im.justDown('SECONDARY_ACTION');
            if ((interactPressed && !this._interactHandledByKeyDown) || secondaryPressed) {
                this.triggerContextInteraction();
            }
        }
        this._interactHandledByKeyDown = false;

        if (!this.player || !this.player.isAttacking) {
            if (this._swingHitNodes) {
                this._swingHitNodes.clear();
            } else {
                this._swingHitNodes = new Set();
            }
        }

        this.player.update(typeof delta === 'number' ? delta : 16);

        if (this.depthSortSystem && typeof this.depthSortSystem.update === 'function') {
            this.depthSortSystem.update();
        } else if (this.playerShadow) {
            // Synchronisation de l'ombre au sol du joueur (baseY - 0.5)
            this.playerShadow.setPosition(this.player.x, this.player.y);
            this.playerShadow.setDepth(Math.floor(this.player.y) - 0.5);
        }
        
        // Synchronisation des ombres des ennemis (nettoyage + fallback sans DepthSortSystem)
        this.enemies.getChildren().forEach(e => {
            if (e.shadow && e.active && !this.depthSortSystem) {
                e.shadow.setPosition(e.x, e.y);
                e.shadow.setDepth(Math.floor(e.y) - 0.5);
            }
            if ((e.hp <= 0 || e.isDead || !e.active) && e.shadow) {
                e.shadow.destroy();
                e.shadow = null;
            }
        });

        // Synchronisation des ombres des boss
        if (this.bossGroup) {
            this.bossGroup.getChildren().forEach(b => {
                if (b.shadow && b.active && !this.depthSortSystem) {
                    b.shadow.setPosition(b.x, b.y);
                    b.shadow.setDepth(Math.floor(b.y) - 0.5);
                }
                if ((b.hp <= 0 || !b.active) && b.shadow) {
                    b.shadow.destroy();
                    b.shadow = null;
                }
            });
        }

        // Mise à jour des routines vivantes PNJ (désynchronisées, métiers, culling hors-écran)
        if (this.animationManager && typeof this.animationManager.update === 'function') {
            this.animationManager.update(typeof delta === 'number' ? delta : 16, this.player);
        }

        // Mise à jour de la vie ambiante (papillons, pollen, oiseaux, herbes)
        if (this.ambientLife && typeof this.ambientLife.update === 'function') {
            this.ambientLife.update(typeof delta === 'number' ? delta : 16, this.player);
        }

        // Click-to-Move continu (clic maintenu), actions intelligentes en attente & marqueurs souris
        this._updateMouseNavigationAndActions(time, typeof delta === 'number' ? delta : 16);

        // Régénération douce des PM en exploration (+2 PM/s) pour permettre l'usage régulier des compétences
        if (window.gameState && window.gameState.player && this.player && this.player.active) {
            const p = window.gameState.player;
            if (p.mp < (p.maxMp || 50)) {
                this._mpRegenAccumMs = (this._mpRegenAccumMs || 0) + (typeof delta === 'number' ? delta : 16);
                if (this._mpRegenAccumMs >= 500) {
                    this._mpRegenAccumMs -= 500;
                    p.mp = Math.min(p.maxMp || 50, (p.mp || 0) + 1);
                    this.player.mp = p.mp;
                }
            }
        }

        // Attraction douce des objets au sol (Pickup magnet <= 64 px)
        if (Array.isArray(this.pickups) && this.pickups.length > 0 && this.player && this.player.active) {
            const dtSec = Math.min(0.05, Math.max(0.004, (typeof delta === 'number' ? delta : 16) / 1000));
            for (let i = 0; i < this.pickups.length; i++) {
                const pk = this.pickups[i];
                if (!pk || !pk.active || pk.collected) continue;
                const dx = this.player.x - pk.x;
                const dy = (this.player.y - 10) - pk.y;
                const d = Math.hypot(dx, dy);
                if (d > 4 && d < 64) {
                    const pull = 220 * dtSec;
                    pk.x += (dx / d) * pull;
                    pk.y += (dy / d) * pull;
                }
            }
        }

        // Petits déplacements ambiants des PNJ villageois (pausés si Toya est proche ou en dialogue)
        this._updateAmbientNPCs(typeof delta === 'number' ? delta : 16);

        // Mise à jour de l'OcclusionManager (transparence dynamique des toits et canopées)
        if (this.occlusionManager) {
            this.occlusionManager.update(this.player);
        }

        // Découverte de landmarks & zones de danger + prompt contextuel discret
        this.updateDiscovery(false);
        this.updateContextPrompt();

        if (this.targetMapName === 'Clairiere' && this.gate && !this.gate.isOpen && this._shouldClearingGateBeOpen()) {
            this.openClearingGate({ celebratory: true });
        }

        if (this.targetMapName === "Village" && !(window.gameState && window.gameState.tutorialState && window.gameState.tutorialState.completed)) {
            this.updateTutorial();
        } else if (this.targetMapName === "Clairiere" && !(window.gameState && window.gameState.tutorialState && window.gameState.tutorialState.completed)) {
            this._updateAdaptiveClearingTutorial(typeof delta === 'number' ? delta : 16);
        }

        if (im && typeof im.endFrame === 'function') {
            im.endFrame();
        }
    }

    updateContextPrompt() {
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        if (!this.player || !this.player.active) {
            if (this._lastContextPrompt !== '') {
                this._lastContextPrompt = '';
                this.events.emit('PromptUpdate', '');
            }
            return;
        }
        if (this.interactionManager && Array.isArray(this.interactionManager.interactables) && this.interactionManager.interactables.length > 0) {
            const prompt = this.interactionManager.update(this.player, im, this);
            this._lastContextPrompt = prompt;
            return;
        }
        const promptFor = (action, verb) => im ? im.getPrompt(action, verb) : `[E] ${verb}`;
        let bestText = '';
        let bestDist = 92;

        const zones = this.interactiveZones ? this.interactiveZones.getChildren() : [];
        for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            if (!z || !z.active) continue;
            const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, z.x, z.y);
            if (d < bestDist) {
                if (z.npcData) {
                    bestDist = d;
                    bestText = promptFor('INTERACT', `Parler à ${z.npcData.name}`);
                } else if (z.workbenchData) {
                    bestDist = d;
                    bestText = promptFor('INTERACT', "Utiliser l'établi");
                } else if (z.chestData && !z.chestData.opened) {
                    bestDist = d;
                    bestText = promptFor('INTERACT', 'Ouvrir le coffre');
                }
            }
        }

        if (!bestText && this.resourceGroup) {
            const resources = this.resourceGroup.getChildren();
            for (let i = 0; i < resources.length; i++) {
                const r = resources[i];
                if (!r || !r.active || r.isDestroyed) continue;
                const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.x, r.y);
                if (d < 78) {
                    const yld = r.resData && r.resData.yields;
                    const labelMap = {
                        herb: 'Cueillir Herbe',
                        fiber: 'Cueillir Fibre',
                        berry: 'Cueillir Baies',
                        stone: 'Miner Pierre',
                        copper: 'Miner Cuivre',
                        iron: 'Miner Fer',
                        crystal: 'Extraire Cristal'
                    };
                    const label = labelMap[yld] || 'Récolter Bois';
                    bestText = promptFor('INTERACT', label);
                    break;
                }
            }
        }

        if (bestText !== this._lastContextPrompt) {
            this._lastContextPrompt = bestText;
            this.events.emit('PromptUpdate', bestText);
        }
    }

    setupClearingTutorial() {
        this.tutorialTexts = [];
        this._tutorialStuckTimerMs = 0;
        this._tutorialLastProgressAt = this._getNowMs();
        this._tutorialLastPos = this.player ? { x: this.player.x, y: this.player.y } : { x: 0, y: 0 };
        this._tutorialDistanceMoved = 0;
        this._tutorialCueLevel = 0;
        this._activeTutorialTarget = null;
        this._tutorialPingTarget = null;
        if (this.add && typeof this.add.graphics === 'function') {
            this._tutorialAffordanceGraphics = this.add.graphics().setDepth(8905);
            this._tutorialPingGraphics = this.add.graphics().setDepth(8906);
        }
    }

    _resetTutorialStuckTimer() {
        this._tutorialStuckTimerMs = 0;
        this._tutorialLastProgressAt = this._getNowMs();
        this._tutorialCueLevel = 0;
        this._tutorialPingTarget = null;
    }

    _onTutorialHarvestProgress() {
        this._resetTutorialStuckTimer();
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && typeof gs.markTutorialCueDone === 'function') {
            gs.markTutorialCueDone('move');
            gs.markTutorialCueDone('explore_clearing');
            const wood = typeof gs.getItemCount === 'function' ? gs.getItemCount('wood') : 0;
            const stone = typeof gs.getItemCount === 'function' ? gs.getItemCount('stone') : 0;
            if (wood >= 3 && stone >= 2) {
                gs.markTutorialCueDone('gather');
            }
        }
    }

    _getActiveTutorialTarget() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !this.player) return null;
        const qFs = Array.isArray(gs.quests) ? gs.quests.find(q => q && q.id === 'first_steps') : null;
        const leaveQ = Array.isArray(gs.quests) ? gs.quests.find(q => q && q.id === 'leave_clearing') : null;
        const wood = typeof gs.getItemCount === 'function' ? gs.getItemCount('wood') : 0;
        const stone = typeof gs.getItemCount === 'function' ? gs.getItemCount('stone') : 0;
        const hasStaff = (typeof gs._hasReinforcedStaff === 'function')
            ? gs._hasReinforcedStaff()
            : Boolean((gs.hasItem && gs.hasItem('reinforced_staff', 1)) || (gs.equipment && gs.equipment.weapon && gs.equipment.weapon.id === 'reinforced_staff'));

        const zones = (this.interactiveZones && typeof this.interactiveZones.getChildren === 'function')
            ? this.interactiveZones.getChildren()
            : [];
        const guideZone = zones.find(z => z && z.npcData && z.npcData.id === 'npc_guide_intro') || null;

        if (leaveQ && leaveQ.status === 'active') {
            const doors = (this.doorGroup && typeof this.doorGroup.getChildren === 'function') ? this.doorGroup.getChildren() : [];
            const exitDoor = doors.find(d => d && d.doorData && d.doorData.targetMap === 'Village');
            if (exitDoor) return { kind: 'door', x: exitDoor.x, y: exitDoor.y, radius: 28, color: 0x8ae645 };
        }
        if (!qFs || qFs.status !== 'active') return null;

        const step = Array.isArray(qFs.steps) ? qFs.steps[qFs.stepIndex || 0] : null;
        const stepId = step ? step.id : null;

        if (stepId === 'talk_guide' && guideZone) {
            return { kind: 'npc', x: guideZone.x, y: guideZone.y + 12, radius: 26, color: 0xffe37d };
        }
        if (!hasStaff && (stepId === 'craft_reinforced_staff' || (wood >= 3 && stone >= 2 && (qFs.stepIndex || 0) <= 3)) && this.workbench) {
            return { kind: 'workbench', x: this.workbench.x, y: this.workbench.y + 10, radius: 30, color: 0xffe37d };
        }
        if (stepId === 'explore_clearing' || stepId === 'gather_materials') {
            const wantType = wood < 3 ? 'wood' : (stone < 2 ? 'stone' : null);
            const nodes = Array.isArray(this.resourceNodes) ? this.resourceNodes : [];
            let nearest = null;
            let bestDist = Infinity;
            for (let i = 0; i < nodes.length; i++) {
                const n = nodes[i];
                if (!n || n.active === false || n.isDestroyed || n.isDepleted) continue;
                if (wantType && n.type !== wantType) continue;
                const d = Math.hypot(n.x - this.player.x, n.y - this.player.y);
                if (d < bestDist) {
                    bestDist = d;
                    nearest = n;
                }
            }
            if (nearest) return { kind: 'resource', x: nearest.x, y: nearest.y, radius: 24, color: 0x8ae645 };
            if (this.workbench && wood >= 2 && stone >= 1) {
                return { kind: 'workbench', x: this.workbench.x, y: this.workbench.y + 10, radius: 30, color: 0xffe37d };
            }
        }
        if (stepId === 'defeat_trail_enemies') {
            if (this.gate && !this.gate.isOpen) {
                return { kind: 'gate', x: this.gate.x, y: this.gate.y + 10, radius: 30, color: 0xffb74d };
            }
            const enemies = (this.enemies && typeof this.enemies.getChildren === 'function') ? this.enemies.getChildren() : [];
            let nearestEnemy = null;
            let bestDist = Infinity;
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e || !e.active || e.isDead || (typeof e.hp === 'number' && e.hp <= 0)) continue;
                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                if (d < bestDist) {
                    bestDist = d;
                    nearestEnemy = e;
                }
            }
            if (nearestEnemy) return { kind: 'enemy', x: nearestEnemy.x, y: nearestEnemy.y, radius: 24, color: 0xff8a80 };
        }
        if (stepId === 'inspect_clearing_stele' && this.stele) {
            return { kind: 'stele', x: this.stele.x, y: this.stele.y + 10, radius: 32, color: 0x8be3f7 };
        }
        return null;
    }

    _updateAdaptiveClearingTutorial(deltaMs = 16) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (!gs || !this.player || !this.player.active) return;

        // Suivi de distance parcourue pour auto-compléter le repère 'move' dès 48 px
        if (this._tutorialLastPos) {
            const movedDelta = Math.hypot(this.player.x - this._tutorialLastPos.x, this.player.y - this._tutorialLastPos.y);
            if (movedDelta > 0.5) {
                this._tutorialDistanceMoved = (this._tutorialDistanceMoved || 0) + movedDelta;
                this._tutorialLastPos = { x: this.player.x, y: this.player.y };
                if (movedDelta >= 6) {
                    this._resetTutorialStuckTimer();
                }
                if (this._tutorialDistanceMoved >= 48 && typeof gs.markTutorialCueDone === 'function') {
                    gs.markTutorialCueDone('move');
                }
            }
        }
        if (this.player.isAttacking || this.player.isDodging) {
            this._resetTutorialStuckTimer();
        }

        // Pause du chrono d'escalade lorsqu'un dialogue ou une fenêtre modale est ouvert
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        const hybridOpen = Boolean(typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.isOpen === 'function' && window.hybridUI.isOpen());
        const modalOpen = Boolean(
            (hud && (hud.isMenuActive || hud.isDialogueActive || hud.isMainMenuActive || hud.isDefeatModalActive)) ||
            hybridOpen ||
            (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.hasActiveModal === 'function' && window.uiManager.hasActiveModal())
        );

        const hintsDisabled = Boolean(gs.tutorialState && gs.tutorialState.hintsDisabled);
        if (!modalOpen && !hintsDisabled) {
            this._tutorialStuckTimerMs = (this._tutorialStuckTimerMs || 0) + Math.max(0, Math.min(200, deltaMs));
        }

        if (hintsDisabled || modalOpen) {
            this._tutorialCueLevel = 0;
            this._tutorialPingTarget = null;
        } else if (this._tutorialStuckTimerMs >= 25000) {
            this._tutorialCueLevel = 2;
        } else if (this._tutorialStuckTimerMs >= 12000) {
            this._tutorialCueLevel = 1;
        } else {
            this._tutorialCueLevel = 0;
        }

        const target = modalOpen ? null : this._getActiveTutorialTarget();
        this._activeTutorialTarget = target;

        if (this._tutorialAffordanceGraphics && typeof this._tutorialAffordanceGraphics.clear === 'function') {
            this._tutorialAffordanceGraphics.clear();
            if (target && !hintsDisabled) {
                const reduced = Boolean(gs.accessibility && gs.accessibility.reducedMotion);
                const nowMs = this._getNowMs();
                const pulse = reduced ? 0 : Math.sin(nowMs * 0.005);
                const alpha = reduced ? 0.36 : (0.34 + 0.18 * pulse);
                const rx = Math.round(target.radius + (reduced ? 0 : pulse * 3));
                const ry = Math.max(8, Math.round(rx * 0.52));
                this._tutorialAffordanceGraphics.lineStyle(2, target.color || 0xffe37d, alpha);
                this._tutorialAffordanceGraphics.strokeEllipse(Math.round(target.x), Math.round(target.y), rx * 2, ry * 2);
            }
        }

        if (this._tutorialPingGraphics && typeof this._tutorialPingGraphics.clear === 'function') {
            this._tutorialPingGraphics.clear();
            if (this._tutorialCueLevel >= 2 && target && !hintsDisabled) {
                this._tutorialPingTarget = target;
                const dx = target.x - this.player.x;
                const dy = target.y - this.player.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 64) {
                    const ux = dx / dist;
                    const uy = dy / dist;
                    const ax = Math.round(this.player.x + ux * 40);
                    const ay = Math.round(this.player.y - 10 + uy * 40);
                    this._tutorialPingGraphics.fillStyle(target.color || 0xffe37d, 0.85);
                    this._tutorialPingGraphics.fillCircle(ax, ay, 4);
                    this._tutorialPingGraphics.lineStyle(2, 0x161018, 0.9);
                    this._tutorialPingGraphics.strokeCircle(ax, ay, 5);
                }
            } else {
                this._tutorialPingTarget = null;
            }
        }
    }

    setupTutorial() {
        this.tutorialTexts = [];
        const ts = this.currentMapData.tileSize;
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        const fmt = (fn) => fn(im);
        
        const addTutorialText = (x, y, textFactory) => {
            const initialText = typeof textFactory === 'function' ? fmt(textFactory) : textFactory;
            let t = this.add.text(x * ts + ts/2, y * ts, initialText, {
                fontSize: '8px',
                fontFamily: '"Press Start 2P"',
                color: '#ffe57f',
                backgroundColor: '#0c151cb8',
                padding: { x: 6, y: 4 },
                align: 'center',
                stroke: '#000',
                strokeThickness: 2
            }).setOrigin(0.5).setAlpha(0);
            t.setDepth(9002);
            this.tutorialTexts.push({
                obj: t,
                textFactory: typeof textFactory === 'function' ? textFactory : () => textFactory,
                triggerX: x * ts + ts/2,
                triggerY: y * ts + ts/2,
                active: false,
                done: false,
                condition: null
            });
            return t;
        };

        // 1. Déplacement naturel (100 % souris ou clavier/manette)
        addTutorialText(5, 4.2, (m) => m && m.inputMode === 'gamepad'
            ? "Stick Gauche / D-Pad : Bouger"
            : "Clic gauche : marcher  (ZQSD optionnel)");
        this.tutorialTexts[0].condition = () => this.player.body.velocity.length() > 0;
        this.tutorialTexts[0].active = true;
        this.tutorialTexts[0].obj.setAlpha(1);

        // 2. Interaction avec le Guide (placé sous le chemin dégagé, jamais sur l'arbre)
        addTutorialText(10, 8.65, (m) => m ? m.getPrompt('INTERACT', 'Parler') : "[E] Parler");
        this.tutorialTexts[1].triggerDist = 135;
        this.tutorialTexts[1].condition = () => this.scene.get('HUDScene').isDialogueActive;

        // 3. Récolte (buisson ou herbe)
        addTutorialText(10, 13.5, (m) => m ? `${m.getPrompt('ATTACK', 'Récolter')}` : "[Espace] Récolter");
        this.tutorialTexts[2].triggerDist = 160;
        this.tutorialTexts[2].condition = () => this.hasHarvestedResource || this.player.isAttacking;

        // 4. Transition Pont -> Zone Sauvage & Combat lisible (placé sur le sentier Sud hors du HUD haut-gauche)
        addTutorialText(29.5, 17.6, (m) => m
            ? `Zone Sauvage !\n${m.getPrompt('ATTACK', 'Attaquer')}`
            : "Zone Sauvage !\n[Espace] Attaquer");
        this.tutorialTexts[3].triggerDist = 250;
        this.tutorialTexts[3].condition = () => window.gameState.player.hp < window.gameState.player.maxHp || this.enemies.countActive() === 0;

        // 5. Craft contextuel & Carte (placé sur l'herbe dégagée hors de Sir Roland et Milo)
        addTutorialText(26.2, 13.7, (m) => m
            ? `${m.getPrompt('CRAFT', 'Artisanat')}  ${m.getPrompt('MAP', 'Carte')}`
            : "[K] Artisanat  [M] Carte");
        this.tutorialTexts[4].triggerDist = 180;
        this.tutorialTexts[4].condition = () => this.hasCrossedBridge;
    }

    updateTutorial() {
        if (!this.tutorialTexts) return;
        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        const currentMode = im ? im.inputMode : 'keyboardMouse';
        const modeChanged = currentMode !== this._lastTutorialInputMode;
        this._lastTutorialInputMode = currentMode;

        this.tutorialTexts.forEach(step => {
            if (step.done) return;
            if (modeChanged && step.textFactory && step.obj && typeof step.obj.setText === 'function') {
                step.obj.setText(step.textFactory(im));
            }
            if (!step.active && step.triggerDist) {
                let dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, step.triggerX, step.triggerY);
                if (dist < step.triggerDist) {
                    step.active = true;
                    this.tweens.add({ targets: step.obj, alpha: 1, duration: 500 });
                }
            }
            if (step.active && step.condition && step.condition()) {
                step.done = true;
                this.tweens.add({ targets: step.obj, alpha: 0, duration: 500 });
            }
        });
    }

    hitMinorEnemy(weaponBox, enemy) {
        if (!enemy || enemy.isDead || !enemy.active) return;
        if (!enemy.isFlashing) {
            const baseDmg = (window.gameState && typeof window.gameState.getEffectiveDamage === 'function')
                ? window.gameState.getEffectiveDamage()
                : (window.gameState && window.gameState.player ? window.gameState.player.damage : 10);
            const mult = (this.player && typeof this.player.attackDamageMultiplier === 'number')
                ? this.player.attackDamageMultiplier
                : 1.0;
            const isHeavy = Boolean(this.player && this.player.isHeavySwing);
            const dmg = Math.max(1, Math.round(baseDmg * mult));
            const dir = (this.player && this.player.lastAttackDir) ? this.player.lastAttackDir : null;
            enemy.takeDamage(dmg, {
                heavy: isHeavy,
                dirX: dir ? dir.x : null,
                dirY: dir ? dir.y : null,
                hitstopMs: isHeavy ? 64 : 42
            });
            this._shakeCamera(isHeavy ? 95 : 55, isHeavy ? 0.008 : 0.0045);
            if (window.audioManager) window.audioManager.play(isHeavy ? 'heavy_hit' : 'hit');
            if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.vibrate === 'function') {
                window.inputManager.vibrate(isHeavy ? 'medium' : 'light');
            }
            if (this.events) {
                this.events.emit('HudDirty');
            }
        }
    }

    hitResource(weaponBox, resZone) {
        if (!resZone || resZone.isDestroyed) return;

        if (typeof ResourceNode !== 'undefined' && resZone instanceof ResourceNode) {
            let ok = false;
            const isWeaponSwing = Boolean(weaponBox && this.player && weaponBox === this.player.weaponHitbox && this.player.isAttacking);
            if (isWeaponSwing) {
                if (!this._swingHitNodes) this._swingHitNodes = new Set();
                if (this._swingHitNodes.has(resZone)) return;
                this._swingHitNodes.add(resZone);
                if (typeof this.player.faceToward === 'function') {
                    this.player.faceToward(resZone.x, resZone.y);
                }
                ok = resZone.harvest(null, this);
            } else {
                ok = resZone.harvest(this.player, this);
            }
            if (ok) {
                this.hasHarvestedResource = true;
                if (typeof this._onTutorialHarvestProgress === 'function') {
                    this._onTutorialHarvestProgress();
                }
                if (resZone.isDestroyed && !(resZone.respawnMs > 0) && this.walls && typeof this.walls.remove === 'function') {
                    this.walls.remove(resZone);
                    if (this.pathfinding && typeof this.pathfinding.rebuildFromScene === 'function') {
                        this.pathfinding.rebuildFromScene(this);
                    }
                }
                if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.vibrate === 'function') {
                    window.inputManager.vibrate('light');
                }
                if (this.events) {
                    this.events.emit('InventoryUpdated');
                    this.events.emit('QuestUpdated');
                    this.events.emit('HudDirty');
                }
            }
            return;
        }

        resZone.isDestroyed = true;
        this.hasHarvestedResource = true;
        
        this._shakeCamera(50, 0.005);
        
        const rawYield = (resZone.resData && resZone.resData.yields) || (resZone.resData && resZone.resData.type) || 'wood';
        const itemId = (typeof ResourceNode !== 'undefined' && typeof ResourceNode.normalizeType === 'function')
            ? ResourceNode.normalizeType(rawYield)
            : (rawYield === 'rock' ? 'stone' : (rawYield === 'plant' ? 'herb' : rawYield));
        const metaMap = {
            wood: { name: 'Bois', iconKey: 'item_wood', color: 0x4caf50 },
            stone: { name: 'Pierre', iconKey: 'item_stone', color: 0x888888 },
            herb: { name: 'Herbe Médicinale', iconKey: 'item_herb', color: 0xffe066 },
            fiber: { name: 'Fibre sauvage', iconKey: 'item_fiber', color: 0x9ccc65 },
            berry: { name: 'Baie sauvage', iconKey: 'item_berry', color: 0xe53935 },
            copper: { name: 'Minerai de Cuivre', iconKey: 'item_copper', color: 0xd97a36 },
            crystal: { name: 'Cristal Runique', iconKey: 'item_crystal', color: 0x4fc3f7 }
        };
        const resMeta = metaMap[itemId] || metaMap.wood;
        const itemName = resMeta.name;
        const iconKey = resMeta.iconKey;
        const particleColor = resMeta.color;
        const qty = (window.gameState && typeof window.gameState.getHarvestYield === 'function')
            ? window.gameState.getHarvestYield(itemId)
            : 1;
        const reducedMotion = Boolean(window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
        
        if (!reducedMotion) {
            for(let i=0; i<6; i++) {
                let p = this.add.rectangle(resZone.x, resZone.y, 8, 8, particleColor);
                p.setDepth(Math.floor(resZone.y) + 10);
                this.physics.add.existing(p);
                p.body.setVelocity(Phaser.Math.Between(-80,80), Phaser.Math.Between(-100,20));
                if (this.tweens && typeof this.tweens.add === 'function') {
                    this.tweens.add({ targets: p, alpha: 0, duration: 600, onComplete: () => p.destroy() });
                }
            }
        }
        
        window.gameState.addItem({ id: itemId, name: itemName, qty: qty, iconKey: iconKey });
        if (window.audioManager) window.audioManager.play('collect');
        if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.vibrate === 'function') {
            window.inputManager.vibrate('light');
        }
        
        let txt = this.add.text(resZone.x, resZone.y - 20, `+${qty} ${itemName}`, { fontSize: '10px', fontFamily: '"Press Start 2P"', color: '#ffffff', stroke: '#000', strokeThickness: 2 }).setOrigin(0.5).setDepth(9002);
        if (!reducedMotion && this.tweens && typeof this.tweens.add === 'function') {
            this.tweens.add({ targets: txt, y: txt.y - 40, alpha: 0, duration: 1500, onComplete: () => txt.destroy() });
        } else if (this.time && typeof this.time.delayedCall === 'function') {
            this.time.delayedCall(1200, () => { if (txt && typeof txt.destroy === 'function') txt.destroy(); });
        }
        
        if (resZone.shadow && typeof resZone.shadow.destroy === 'function') {
            resZone.shadow.destroy();
        }
        if (resZone.sprite && typeof resZone.sprite.destroy === 'function') {
            resZone.sprite.destroy();
        }
        this.walls.remove(resZone);
        resZone.destroy();
        if (this.pathfinding && typeof this.pathfinding.rebuildFromScene === 'function') {
            this.pathfinding.rebuildFromScene(this);
        }
        if (this.events) {
            this.events.emit('InventoryUpdated');
            this.events.emit('QuestUpdated');
            this.events.emit('HudDirty');
        }
    }

    _respawnPlayerSafely() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && gs.player) {
            gs.player.hp = Math.max(1, gs.player.maxHp || 100);
            gs.player.mp = Math.max(0, gs.player.maxMp || 50);
            if (typeof gs.save === 'function') gs.save();
        }
        this.isDead = false;
        if (this.player) {
            const safeX = (this._spawnPos && typeof this._spawnPos.x === 'number') ? this._spawnPos.x : this.player.x;
            const safeY = (this._spawnPos && typeof this._spawnPos.y === 'number') ? this._spawnPos.y : this.player.y;
            this.player.setPosition(safeX, safeY);
            this.player.setVelocity(0);
            if (typeof this.player.clearTint === 'function') this.player.clearTint();
            this.player.hp = (gs && gs.player) ? gs.player.hp : (this.player.maxHp || 100);
            this.player.isInvulnerable = false;
            this.player._hurtInvulnActive = false;
            this.player.isDodging = false;
            this.player.canDodge = true;
            this.player.isAttacking = false;
            this.player.canAttack = true;
            this.player.active = true;
            if (typeof this.player.setAlpha === 'function') this.player.setAlpha(1);
            if (typeof this.player._applyIdleFrame === 'function') this.player._applyIdleFrame();
        }
        if (this.events) {
            this.events.emit('HudDirty');
            this.events.emit('DiscoveryBanner', 'PV restaurés au point sûr !', '#8ae645');
        }
    }

    enterDoor(player, doorZone) {
        if (this._isTransitioning || !doorZone || !doorZone.doorData) return;
        this._isTransitioning = true;
        if (this.player) {
            this.player.active = false;
            if (typeof this.player.setVelocity === 'function') this.player.setVelocity(0);
        }
        let door = doorZone.doorData;
        if (window.gameState) {
            window.gameState.currentMap = door.targetMap;
            if (typeof window.gameState.save === 'function') window.gameState.save();
        }
        this.scene.stop('HUDScene');
        this.cameras.main.fadeOut(300, 0, 0, 0);
        this.time.delayedCall(300, () => {
            this.scene.restart({ map: door.targetMap, spawn: door.targetSpawn });
        });
    }

    startBossBattle(player, boss) {
        if (this.isBossBattleTriggered) return;
        if ((window.gameState && window.gameState.player && window.gameState.player.hp <= 0) || (player && player.hp <= 0)) {
            return;
        }
        this.isBossBattleTriggered = true;
        this._activeBossRef = boss || null;
        if (boss) {
            boss.active = false;
            if (typeof boss.setVisible === 'function') boss.setVisible(false);
            if (boss.body && typeof boss.body.setEnable === 'function') boss.body.setEnable(false);
            if (boss.shadow && typeof boss.shadow.setVisible === 'function') boss.shadow.setVisible(false);
        }
        this.cameras.main.fadeOut(500, 255, 255, 255);
        this.time.delayedCall(500, () => {
            if (this.scene && typeof this.scene.sleep === 'function') {
                // Masquer/endormir le HUD d'exploration pendant tout le combat de boss
                if (typeof this.scene.isActive !== 'function' || this.scene.isActive('HUDScene')) {
                    this.scene.sleep('HUDScene');
                }
                this.scene.sleep();
            }
            this.scene.run('BattleScene');
        });
    }

    onBossBattleEnd(outcome = {}) {
        const victory = Boolean(outcome && outcome.victory);
        if (this.cameras && this.cameras.main && typeof this.cameras.main.fadeIn === 'function') {
            this.cameras.main.fadeIn(350, 255, 255, 255);
        }
        if (this.scene && typeof this.scene.wake === 'function') {
            this.scene.wake('HUDScene');
        }
        const boss = this._activeBossRef;
        if (victory) {
            if (boss) {
                if (boss.shadow && typeof boss.shadow.destroy === 'function') {
                    boss.shadow.destroy();
                    boss.shadow = null;
                }
                if (typeof boss.destroy === 'function') boss.destroy();
                this._activeBossRef = null;
            }
            if (this.events) {
                this.events.emit('DiscoveryBanner', 'Gardien vaincu ! Trophée Ancien obtenu (+150 XP, +80 Or)', '#ffd54f');
            }
            // Laisser la fanfare de victoire se jouer avant de reprendre la musique de zone
            if (this.time && typeof this.time.delayedCall === 'function') {
                this.time.delayedCall(3500, () => {
                    this._syncWorldMusic();
                });
            }
        } else {
            // Fuite ou défaite : restaurer le Boss dans le monde et éloigner Toya pour éviter un re-déclenchement immédiat
            this.isBossBattleTriggered = false;
            if (boss && !boss._destroyed) {
                boss.active = true;
                if (typeof boss.setVisible === 'function') boss.setVisible(true);
                if (boss.body && typeof boss.body.setEnable === 'function') boss.body.setEnable(true);
                if (boss.shadow && typeof boss.shadow.setVisible === 'function') boss.shadow.setVisible(true);
            }
            if (this.player) {
                if (outcome && outcome.defeated && this._spawnPos) {
                    this.player.setPosition(this._spawnPos.x, this._spawnPos.y);
                } else {
                    this.player.setPosition(Math.max(64, this.player.x - 96), Math.max(64, this.player.y - 64));
                }
                this.player.setVelocity(0);
                if (window.gameState && window.gameState.player) {
                    this.player.hp = window.gameState.player.hp;
                }
            }
            if (outcome && outcome.defeated) {
                this.updateDiscovery(true);
            }
            this._syncWorldMusic();
        }
        if (this.events) {
            this.events.emit('InventoryUpdated');
            this.events.emit('QuestUpdated');
            this.events.emit('HudDirty');
        }
    }

    // =========================================================================
    // CONTRÔLES 100 % SOURIS : CLICK-TO-MOVE, PATHFINDING A* & INTERACTION INTELLIGENTE
    // =========================================================================

    _screenToWorld(pointer) {
        if (!pointer) return { x: 0, y: 0 };
        const cam = this.cameras && this.cameras.main;
        if (cam && typeof cam.getWorldPoint === 'function' && typeof pointer.x === 'number' && typeof pointer.y === 'number') {
            const pt = cam.getWorldPoint(pointer.x, pointer.y);
            if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
                return { x: pt.x, y: pt.y };
            }
        }
        return {
            x: pointer.worldX !== undefined ? pointer.worldX : (pointer.x || 0),
            y: pointer.worldY !== undefined ? pointer.worldY : (pointer.y || 0)
        };
    }

    _isPointerBlockedByUI(pointer) {
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (hud && (hud.isMenuActive || hud.isDialogueActive || hud.isMainMenuActive || hud.isDefeatModalActive)) {
            return true;
        }
        if (typeof window !== 'undefined' && window.inputContextController &&
            typeof window.inputContextController.isDomBlockingWorldInput === 'function' &&
            window.inputContextController.isDomBlockingWorldInput()) {
            return true;
        }
        if (typeof window !== 'undefined' && window.uiManager) {
            if (typeof window.uiManager.wasClickConsumed === 'function' && window.uiManager.wasClickConsumed()) {
                return true;
            }
            if (typeof window.uiManager.isPointerOverUI === 'function' && window.uiManager.isPointerOverUI(pointer)) {
                return true;
            }
        }
        return false;
    }

    _initMouseWorldControls() {
        if (!this.input || typeof this.input.on !== 'function') return;
        this._destMarkerGraphics = this.add.graphics().setDepth(8920);
        this._targetRingGraphics = this.add.graphics().setDepth(8910);
        this._aoePreviewGraphics = this.add.graphics().setDepth(8930);

        this._onWorldPointerMove = (pointer) => {
            if (!pointer) return;
            this._lastPointerScreen = { x: pointer.x || 0, y: pointer.y || 0 };
            if (!this.player || !this.player.active || this.isDead) return;

            const cm = (typeof window !== 'undefined' && window.cursorManager) ? window.cursorManager : null;
            if (this._isPointerBlockedByUI(pointer)) {
                if (cm) {
                    cm.setCursor('normal');
                    cm.setHoverTarget(this, null);
                }
                if (this._aoePreviewGraphics) this._aoePreviewGraphics.clear();
                return;
            }

            const wp = this._screenToWorld(pointer);
            if (this.activeTargetingSkill) {
                if (cm) {
                    cm.setCursor(this.activeTargetingSkill.mode === 'aoe' ? 'aoe' : 'skill');
                    cm.setHoverTarget(this, null);
                }
                if (typeof this._renderSkillTargetingPreview === 'function') {
                    this._renderSkillTargetingPreview(wp.x, wp.y);
                }
                return;
            }

            const picked = this.interactionManager && typeof this.interactionManager.pickWorldTarget === 'function'
                ? this.interactionManager.pickWorldTarget(wp.x, wp.y, this)
                : null;
            if (picked) {
                if (cm) {
                    cm.setCursor(picked.cursor || 'normal');
                    cm.setHoverTarget(this, picked);
                    if (cm._hoverLabel) {
                        if (picked.kind === 'platformer_entrance') {
                            const cam = this.cameras && this.cameras.main;
                            const zoom = (cam && typeof cam.zoom === 'number' && cam.zoom > 0) ? cam.zoom : 1;
                            const rawW = (typeof cm._hoverLabel.width === 'number' && cm._hoverLabel.width > 16)
                                ? cm._hoverLabel.width
                                : ((picked.label ? picked.label.length : 28) * 8 + 10);
                            const halfW = rawW * 0.5;
                            const worldRightLimit = (cam && typeof cam.getWorldPoint === 'function')
                                ? cam.getWorldPoint(646, 0).x
                                : (cam ? (cam.scrollX + 400 + (646 - 400) / zoom) : 646);
                            const lx = Math.min(Math.round(picked.x), Math.round(worldRightLimit - halfW));
                            const ly = Math.round(picked.y + 34);
                            if (typeof cm._hoverLabel.setOrigin === 'function') cm._hoverLabel.setOrigin(0.5, 0);
                            if (typeof cm._hoverLabel.setPosition === 'function') cm._hoverLabel.setPosition(lx, ly);
                        } else if (typeof cm._hoverLabel.setOrigin === 'function') {
                            cm._hoverLabel.setOrigin(0.5, 1);
                        }
                    }
                }
            } else {
                const walkable = !this.pathfinding || this.pathfinding.isWalkableWorld(wp.x, wp.y);
                if (cm) {
                    cm.setCursor(walkable ? 'move' : 'invalid');
                    cm.setHoverTarget(this, null);
                }
            }
        };

        this._onWorldPointerDown = (pointer) => {
            if (!pointer || !this.player || !this.player.active || this.isDead) return;
            this._lastPointerScreen = { x: pointer.x || 0, y: pointer.y || 0 };
            if (this._isPointerBlockedByUI(pointer)) {
                this._isHoldingMove = false;
                return;
            }

            // Fermer un éventuel menu contextuel ouvert avant d'agir dans le monde
            if (typeof window !== 'undefined' && window.contextMenuManager && window.contextMenuManager.isOpen) {
                window.contextMenuManager.close();
                return;
            }
            if (typeof window !== 'undefined' && window.contextMenuController && window.contextMenuController.isOpen) {
                window.contextMenuController.close();
                return;
            }

            const wp = this._screenToWorld(pointer);
            const isRight = Boolean(
                (typeof pointer.rightButtonDown === 'function' && pointer.rightButtonDown()) ||
                pointer.button === 2
            );
            if (isRight) {
                this.handleWorldRightClick(wp.x, wp.y, pointer);
            } else {
                this.handleWorldLeftClick(wp.x, wp.y, pointer);
            }
        };

        this._onWorldPointerUp = (pointer) => {
            if (!pointer || pointer.button !== 2) {
                this._isHoldingMove = false;
            }
        };

        this.input.on('pointermove', this._onWorldPointerMove, this);
        this.input.on('pointerdown', this._onWorldPointerDown, this);
        this.input.on('pointerup', this._onWorldPointerUp, this);
    }

    handleWorldRightClick(worldX, worldY, pointer = null) {
        this._isHoldingMove = false;
        if (typeof window !== 'undefined' && window.inputContextController &&
            typeof window.inputContextController.isDomBlockingWorldInput === 'function' &&
            window.inputContextController.isDomBlockingWorldInput()) {
            return false;
        }
        // 1. Annuler un ciblage de compétence / AoE en cours
        if (this.activeTargetingSkill && typeof this.cancelSkillTargeting === 'function') {
            this.cancelSkillTargeting(true);
            return true;
        }
        // 2. Menu contextuel monde (Shift+Clic D, flag pointer.contextMenu, ou cible paisible/interactive avec événement pointeur)
        const picked = this.interactionManager && typeof this.interactionManager.pickWorldTarget === 'function'
            ? this.interactionManager.pickWorldTarget(worldX, worldY, this)
            : null;
        const peacefulInteractiveKinds = ['npc', 'workbench', 'chest', 'sign', 'door', 'pickup', 'altar', 'gate', 'resource', 'platformer_entrance'];
        const hasPointerEvent = Boolean(pointer && pointer.event);
        const wantsContextMenu = Boolean(
            (pointer && pointer.contextMenu === true) ||
            (hasPointerEvent && pointer.event.shiftKey) ||
            (hasPointerEvent && picked && peacefulInteractiveKinds.includes(picked.kind))
        );
        if (wantsContextMenu && typeof window !== 'undefined' && window.inputContextController &&
            typeof window.inputContextController.openWorldContextMenu === 'function') {
            const sx = (pointer && typeof pointer.x === 'number') ? pointer.x : 400;
            const sy = (pointer && typeof pointer.y === 'number') ? pointer.y : 300;
            if (window.inputContextController.openWorldContextMenu(worldX, worldY, sx, sy, this)) {
                return true;
            }
        }
        // 3. Esquive directionnelle vers le curseur souris (combat / exploration fluide 100 % souris)
        if (this.player && this.player.active && typeof this.player.performDodge === 'function') {
            const dx = worldX - this.player.x;
            const dy = worldY - this.player.y;
            this.cancelPendingAction('dodge');
            this.player.clearMovePath();
            const dodged = this.player.performDodge(dx, dy);
            if (!dodged && typeof window !== 'undefined' && window.notificationManager && this.player.stamina < this.player.dodgeCost) {
                window.notificationManager.show('Endurance insuffisante pour esquiver.', 'warn', 1400);
            }
            return dodged;
        }
        return false;
    }

    handleWorldLeftClick(worldX, worldY, pointer = null) {
        if (!this.player || !this.player.active || this.isDead) return false;
        if (typeof window !== 'undefined' && window.inputContextController &&
            typeof window.inputContextController.isDomBlockingWorldInput === 'function' &&
            window.inputContextController.isDomBlockingWorldInput()) {
            this._isHoldingMove = false;
            return false;
        }

        // 1. Si une compétence ciblée / AoE est en attente de validation : lancer la compétence ici !
        if (this.activeTargetingSkill && typeof this.confirmSkillTargeting === 'function') {
            return this.confirmSkillTargeting(worldX, worldY);
        }

        const nowMs = (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
        const isDoubleClick = (nowMs - (this._lastGroundClickAt || 0) <= 320) &&
            Math.hypot(worldX - this._lastGroundClickPos.x, worldY - this._lastGroundClickPos.y) <= 44;
        this._lastGroundClickAt = nowMs;
        this._lastGroundClickPos = { x: worldX, y: worldY };

        const picked = this.interactionManager && typeof this.interactionManager.pickWorldTarget === 'function'
            ? this.interactionManager.pickWorldTarget(worldX, worldY, this)
            : null;

        if (picked) {
            this._isHoldingMove = false;
            if (picked.canInteract === false) {
                this._showInvalidClickMarker(picked.x, picked.y);
                if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('hit');
                if (typeof window !== 'undefined' && window.notificationManager) {
                    window.notificationManager.show(picked.reasonIfInvalid || 'Action impossible.', 'error', 1800);
                }
                return false;
            }
            return this.startSmartInteraction(picked, { sprint: isDoubleClick });
        }

        // Clic sur le terrain : annule le ciblage/poursuite en cours (désengagement instantané) et déplace Toya
        this.cancelPendingAction('ground_click');
        const moved = this.navigateToWorldPoint(worldX, worldY, { sprint: isDoubleClick, showMarker: true });
        if (moved) {
            this._isHoldingMove = Boolean(pointer && pointer.isDown !== false);
            if (typeof this._resetTutorialStuckTimer === 'function') this._resetTutorialStuckTimer();
            if (window.gameState && typeof window.gameState.markTutorialCueDone === 'function') {
                window.gameState.markTutorialCueDone('move');
            }
        } else {
            this._isHoldingMove = false;
        }
        return moved;
    }

    /**
     * Démarre une interaction intelligente : vérifie la portée, calcule le chemin A* adjacent si nécessaire,
     * puis exécute automatiquement l'action une fois arrivé à portée.
     */
    startSmartInteraction(picked, opts = {}) {
        if (!picked || !this.player || !this.player.active) return false;
        this.pendingAction = Object.assign({}, picked, { lastPathAt: 0 });

        if (picked.kind === 'enemy' || picked.kind === 'boss') {
            this.selectCombatTarget(picked.target);
        }

        const dist = Math.hypot(picked.x - this.player.x, picked.y - this.player.y);
        if (dist <= (picked.interactRange || 72)) {
            this.player.clearMovePath();
            return this._executePendingAction();
        }

        if (this.pathfinding) {
            const res = this.pathfinding.findPath(this.player.x, this.player.y, picked.x, picked.y, {
                allowAdjacentGoal: true,
                adjacentRadius: 4
            });
            if (!res.found || res.path.length === 0) {
                this.pendingAction = null;
                this._showInvalidClickMarker(picked.x, picked.y);
                if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('hit');
                if (typeof window !== 'undefined' && window.notificationManager) {
                    window.notificationManager.show("Impossible d'atteindre cette cible.", 'error', 1800);
                }
                return false;
            }
            this.player.setMovePath(res.path, { sprint: Boolean(opts.sprint) });
            this._showDestinationMarker(picked.x, picked.y, picked.kind === 'enemy' || picked.kind === 'boss' ? 0xff5252 : 0xffe37d);
            return true;
        }

        // Fallback sans grille
        this.player.setMovePath([{ x: picked.x, y: picked.y }], { sprint: Boolean(opts.sprint) });
        return true;
    }

    /**
     * Déplace Toya vers un point monde (ex: clic terrain ou clic minicarte) via A*.
     */
    navigateToWorldPoint(worldX, worldY, opts = {}) {
        if (!this.player || !this.player.active) return false;
        const allowAdjacent = Boolean(opts.allowAdjacentGoal);

        if (this.pathfinding) {
            const res = this.pathfinding.findPath(this.player.x, this.player.y, worldX, worldY, {
                allowAdjacentGoal: allowAdjacent,
                adjacentRadius: allowAdjacent ? 4 : 0
            });
            if (!res.found || res.path.length === 0) {
                if (opts.showMarker !== false) {
                    this._showInvalidClickMarker(worldX, worldY);
                }
                if (!opts.silent) {
                    if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('hit');
                    if (typeof window !== 'undefined' && window.notificationManager) {
                        window.notificationManager.show('Zone inaccessible !', 'warn', 1400);
                    }
                }
                return false;
            }
            this.player.setMovePath(res.path, { sprint: Boolean(opts.sprint) });
            const endPt = res.path[res.path.length - 1];
            if (opts.showMarker !== false) {
                this._showDestinationMarker(endPt.x, endPt.y, 0x8ae645);
            }
            return true;
        }

        this.player.setMovePath([{ x: worldX, y: worldY }], { sprint: Boolean(opts.sprint) });
        if (opts.showMarker !== false) {
            this._showDestinationMarker(worldX, worldY, 0x8ae645);
        }
        return true;
    }

    selectCombatTarget(target) {
        this.selectedTarget = target || null;
        if (this.events) {
            this.events.emit('TargetSelected', this.selectedTarget);
        }
    }

    cancelPendingAction(reason = '') {
        this.pendingAction = null;
        if (reason === 'ground_click' || reason === 'manual_move' || reason === 'dodge') {
            this._isHoldingMove = false;
        }
        if (reason === 'ground_click' && this.selectedTarget) {
            // Clic sur le sol = désengagement propre du combat
            this.selectCombatTarget(null);
        }
    }

    _onAutoMoveStuck() {
        if (this.pendingAction) {
            const tgt = this.pendingAction.target;
            const tx = tgt && typeof tgt.x === 'number' ? tgt.x : this.pendingAction.x;
            const ty = tgt && typeof tgt.y === 'number' ? tgt.y : this.pendingAction.y;
            if (this.pathfinding) {
                const retry = this.pathfinding.findPath(this.player.x, this.player.y, tx, ty, {
                    allowAdjacentGoal: true,
                    adjacentRadius: 5
                });
                if (retry.found && retry.path.length > 0) {
                    this.player.setMovePath(retry.path, { sprint: false });
                    return;
                }
            }
            this.pendingAction = null;
        }
        if (this.player) this.player.clearMovePath();
    }

    _showDestinationMarker(x, y, color = 0x8ae645) {
        const nowMs = (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
        this._destMarkerState = {
            kind: 'move',
            x: Math.round(x),
            y: Math.round(y),
            color,
            startedAt: nowMs,
            durationMs: 650
        };
    }

    _showInvalidClickMarker(x, y) {
        const nowMs = (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
        this._destMarkerState = {
            kind: 'invalid',
            x: Math.round(x),
            y: Math.round(y),
            color: 0xff5252,
            startedAt: nowMs,
            durationMs: 520
        };
    }

    _executePendingAction() {
        const act = this.pendingAction;
        if (!act || !this.player || !this.player.active) {
            this.pendingAction = null;
            return false;
        }
        const tgt = act.target;
        const tx = (tgt && typeof tgt.x === 'number') ? tgt.x : act.x;
        const ty = (tgt && typeof tgt.y === 'number') ? tgt.y : act.y;
        if (typeof this.player.faceToward === 'function') {
            this.player.faceToward(tx, ty);
        }

        if (act.kind === 'enemy') {
            if (!tgt || !tgt.active || tgt.isDead || (typeof tgt.hp === 'number' && tgt.hp <= 0)) {
                this.pendingAction = null;
                if (this.selectedTarget === tgt) this.selectCombatTarget(null);
                return false;
            }
            const dx = tgt.x - this.player.x;
            const dy = (tgt.y - 10) - (this.player.y - 12);
            const len = Math.hypot(dx, dy) || 1;
            const aimDir = {
                x: dx / len,
                y: dy / len,
                facing: Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up'),
                source: 'mouse'
            };
            if (this.player.canAttack && !this.player.isAttacking && !this.player.isDodging) {
                this.player.performActionAttack(aimDir);
            }
            // Conserver pendingAction actif pour auto-attaquer jusqu'à la victoire ou le désengagement joueur
            return true;
        }

        if (act.kind === 'boss') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt && tgt.active) {
                this.startBossBattle(this.player, tgt);
                return true;
            }
            return false;
        }

        if (act.kind === 'resource') {
            if (!tgt || tgt.active === false || tgt.isDestroyed || tgt.isDepleted) {
                this.pendingAction = null;
                return false;
            }
            this.player.clearMovePath();
            const nowMs = (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
            if (!act._lastHarvestAt || nowMs - act._lastHarvestAt >= 380) {
                act._lastHarvestAt = nowMs;
                this.hitResource(null, tgt);
            }
            if (!tgt || tgt.active === false || tgt.isDestroyed || tgt.isDepleted) {
                this.pendingAction = null;
            }
            return true;
        }

        if (act.kind === 'pickup') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt && tgt.active && !tgt.collected) {
                return this.collectPickup(this.player, tgt);
            }
            return false;
        }

        if (act.kind === 'workbench') {
            this.pendingAction = null;
            this.player.clearMovePath();
            return this.openWorkbench();
        }

        if (act.kind === 'altar') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt && tgt.altarData) {
                return this._handleAltarInteraction(tgt.altarData, tgt.sprite);
            }
            return false;
        }

        if (act.kind === 'gate') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt && !tgt.isOpen) {
                return this._handleGateInteraction();
            }
            return false;
        }

        if (act.kind === 'door') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt && tgt.doorData) {
                this.enterDoor(this.player, tgt);
                return true;
            }
            return false;
        }

        if (act.kind === 'platformer_entrance') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt && tgt.platformerPassageData) {
                return this.enterPlatformerDungeon(tgt.platformerPassageData);
            }
            return false;
        }

        if (act.kind === 'npc' || act.kind === 'chest' || act.kind === 'sign') {
            this.pendingAction = null;
            this.player.clearMovePath();
            if (tgt) {
                this.handleInteraction(this.player.interactionHitbox, tgt);
                return true;
            }
            return false;
        }

        this.pendingAction = null;
        return false;
    }

    _updateMouseNavigationAndActions(time, deltaMs) {
        const nowMs = (typeof time === 'number' && time > 0) ? time : ((this.time && this.time.now) || Date.now());

        // 1. Maintien du clic gauche : recalcul fluide et bridé vers le curseur souris
        if (this._isHoldingMove && this.player && this.player.active && !this.pendingAction) {
            const ptr = this.input && this.input.activePointer;
            if (!ptr || !ptr.isDown || this._isPointerBlockedByUI(ptr)) {
                this._isHoldingMove = false;
            } else if (!this.pathfinding || this.pathfinding.shouldRecalculate(nowMs, 130)) {
                const wp = this._screenToWorld(ptr);
                this.navigateToWorldPoint(wp.x, wp.y, { showMarker: false, silent: true });
            }
        }

        // 2. Exécution de l'action intelligente en attente (walk -> interact/attack/harvest)
        if (this.pendingAction && this.player && this.player.active) {
            const act = this.pendingAction;
            const tgt = act.target;
            // Vérification de validité de la cible
            const invalidTarget = Boolean(
                !tgt ||
                (tgt.active === false) ||
                tgt.isDead ||
                tgt.isDestroyed ||
                tgt.isDepleted ||
                tgt.collected ||
                (act.kind === 'enemy' && typeof tgt.hp === 'number' && tgt.hp <= 0) ||
                (act.kind === 'chest' && tgt.chestData && tgt.chestData.opened)
            );
            if (invalidTarget) {
                if (this.selectedTarget === tgt) this.selectCombatTarget(null);
                this.pendingAction = null;
                this.player.clearMovePath();
            } else {
                const tx = typeof tgt.x === 'number' ? tgt.x : act.x;
                const ty = typeof tgt.y === 'number' ? tgt.y : act.y;
                const dist = Math.hypot(tx - this.player.x, ty - this.player.y);
                const range = act.interactRange || 72;
                if (dist <= range) {
                    this.player.clearMovePath();
                    this._executePendingAction();
                } else if (
                    (act.kind === 'enemy' || act.kind === 'npc' || !this.player.isFollowingPath()) &&
                    (!this.pathfinding || this.pathfinding.shouldRecalculate(nowMs, 180))
                ) {
                    if (this.pathfinding) {
                        const res = this.pathfinding.findPath(this.player.x, this.player.y, tx, ty, {
                            allowAdjacentGoal: true,
                            adjacentRadius: 4
                        });
                        if (res.found && res.path.length > 0) {
                            this.player.setMovePath(res.path, { sprint: false });
                        } else {
                            this.pendingAction = null;
                        }
                    } else {
                        this.player.setMovePath([{ x: tx, y: ty }], { sprint: false });
                    }
                }
            }
        }

        // 3. Nettoyer la cible sélectionnée si morte
        if (this.selectedTarget && (!this.selectedTarget.active || this.selectedTarget.isDead || (typeof this.selectedTarget.hp === 'number' && this.selectedTarget.hp <= 0))) {
            this.selectCombatTarget(null);
        }

        // 4. Dessin de l'anneau de cible sélectionnée au sol
        if (this._targetRingGraphics && typeof this._targetRingGraphics.clear === 'function') {
            this._targetRingGraphics.clear();
            if (this.selectedTarget && this.selectedTarget.active && !this.selectedTarget.isDead) {
                const pulse = 1 + Math.sin(nowMs * 0.008) * 0.08;
                this._targetRingGraphics.lineStyle(2, 0xff5252, 0.92);
                this._targetRingGraphics.strokeEllipse(
                    Math.round(this.selectedTarget.x),
                    Math.round(this.selectedTarget.y + 4),
                    Math.round(44 * pulse),
                    Math.round(22 * pulse)
                );
            }
        }

        // 5. Dessin du marqueur de destination animé ou de la croix d'action impossible
        if (this._destMarkerGraphics && typeof this._destMarkerGraphics.clear === 'function') {
            this._destMarkerGraphics.clear();
            const m = this._destMarkerState;
            if (m) {
                const elapsed = Math.max(0, nowMs - m.startedAt);
                const t = Math.min(1, elapsed / Math.max(1, m.durationMs));
                const alpha = Math.max(0, 1 - t);
                if (t >= 1) {
                    this._destMarkerState = null;
                } else if (m.kind === 'invalid') {
                    const s = 8;
                    this._destMarkerGraphics.lineStyle(3, 0xff5252, alpha);
                    this._destMarkerGraphics.beginPath();
                    this._destMarkerGraphics.moveTo(m.x - s, m.y - s);
                    this._destMarkerGraphics.lineTo(m.x + s, m.y + s);
                    this._destMarkerGraphics.moveTo(m.x + s, m.y - s);
                    this._destMarkerGraphics.lineTo(m.x - s, m.y + s);
                    this._destMarkerGraphics.strokePath();
                } else {
                    const r = Math.round(6 + (1 - t) * 14);
                    this._destMarkerGraphics.lineStyle(2, m.color, alpha);
                    this._destMarkerGraphics.strokeEllipse(m.x, m.y, r * 2, Math.max(6, Math.round(r * 1.0)));
                    // Petit chevron descendant animé
                    const cy = Math.round(m.y - 10 - (1 - t) * 8);
                    this._destMarkerGraphics.fillStyle(m.color, alpha);
                    this._destMarkerGraphics.fillRect(m.x - 2, cy, 4, 4);
                }
            }
        }

        // 6. Maintenir l'aperçu de portée/zone AoE centré sur Toya quand une compétence AoE est armée
        if (this.activeTargetingSkill && this._lastPointerScreen) {
            const wp = this._screenToWorld(this._lastPointerScreen);
            this._renderSkillTargetingPreview(wp.x, wp.y);
        }
    }

    // =========================================================================
    // COMPÉTENCES ACTIVES, CIBLAGE AoE & TEMPS DE RECHARGE (100 % SOURIS)
    // =========================================================================

    _getNowMs() {
        return (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
    }

    getSkillCooldownState(skillId) {
        const entry = this.skillCooldowns && this.skillCooldowns[skillId];
        if (!entry) return { remainingMs: 0, durationMs: 0, ratio: 0 };
        const now = this._getNowMs();
        const remainingMs = Math.max(0, entry.readyAt - now);
        const ratio = entry.durationMs > 0 ? Math.min(1, remainingMs / entry.durationMs) : 0;
        return { remainingMs, durationMs: entry.durationMs, ratio };
    }

    _startSkillCooldown(skillId, durationMs) {
        if (!this.skillCooldowns) this.skillCooldowns = {};
        const now = this._getNowMs();
        this.skillCooldowns[skillId] = {
            readyAt: now + Math.max(0, durationMs),
            durationMs: Math.max(1, durationMs)
        };
    }

    triggerSkill(skillId) {
        if (!this.player || !this.player.active || this.isDead) return false;
        const skillsCfg = (typeof GameConfig !== 'undefined' && GameConfig.skills) ? GameConfig.skills : {};
        const cfg = skillsCfg[skillId];
        if (!cfg) return false;

        // Re-cliquer sur la compétence AoE déjà armée l'annule proprement
        if (this.activeTargetingSkill && this.activeTargetingSkill.id === skillId) {
            this.cancelSkillTargeting(true);
            return false;
        }

        const cd = this.getSkillCooldownState(skillId);
        if (cd.remainingMs > 0) {
            if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('hit');
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show(`${cfg.name} en recharge (${(cd.remainingMs / 1000).toFixed(1)}s).`, 'warn', 1300);
            }
            return false;
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        let mpCost = cfg.mpCost || 0;
        if (skillId === 'runic_wave' && gs && typeof gs.hasSkill === 'function' && gs.hasSkill('runic_power')) {
            mpCost = Math.max(4, mpCost - 3);
        }
        if (mpCost > 0 && gs && gs.player && (gs.player.mp || 0) < mpCost) {
            if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('hit');
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show(`PM insuffisants pour ${cfg.name} (${mpCost} PM requis).`, 'error', 1500);
            }
            return false;
        }

        if (skillId === 'slash') {
            this.cancelSkillTargeting(false);
            if (this.selectedTarget && this.selectedTarget.active && !this.selectedTarget.isDead) {
                return this.startSmartInteraction({
                    kind: 'enemy',
                    target: this.selectedTarget,
                    x: this.selectedTarget.x,
                    y: this.selectedTarget.y,
                    interactRange: 64
                });
            }
            const wp = this._screenToWorld(this._lastPointerScreen || { x: 400, y: 300 });
            const dx = wp.x - this.player.x;
            const dy = wp.y - this.player.y;
            const len = Math.hypot(dx, dy) || 1;
            const ok = this.player.performActionAttack({
                x: dx / len,
                y: dy / len,
                facing: Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up'),
                source: 'mouse'
            });
            if (ok) this._startSkillCooldown('slash', cfg.cooldownMs || 360);
            return ok;
        }

        if (skillId === 'dodge') {
            this.cancelSkillTargeting(false);
            const wp = this._screenToWorld(this._lastPointerScreen || { x: 400, y: 300 });
            const dx = wp.x - this.player.x;
            const dy = wp.y - this.player.y;
            this.cancelPendingAction('dodge');
            this.player.clearMovePath();
            const ok = this.player.performDodge(dx, dy);
            if (ok) {
                this._startSkillCooldown('dodge', cfg.cooldownMs || 560);
            } else if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show('Endurance insuffisante pour esquiver.', 'warn', 1400);
            }
            return ok;
        }

        if (skillId === 'whirlwind') {
            this.cancelSkillTargeting(false);
            if (gs && gs.player) {
                gs.player.mp = Math.max(0, (gs.player.mp || 0) - mpCost);
                this.player.mp = gs.player.mp;
            }
            this._startSkillCooldown('whirlwind', cfg.cooldownMs || 4000);
            this.hasUsedSkill = true;
            if (typeof this._resetTutorialStuckTimer === 'function') this._resetTutorialStuckTimer();
            if (gs && typeof gs.markTutorialCueDone === 'function') gs.markTutorialCueDone('skill_ready');

            const hasWide = Boolean(gs && typeof gs.hasSkill === 'function' && gs.hasSkill('whirlwind_wide'));
            const radius = (cfg.radius || 92) + (hasWide ? 28 : 0);
            const mult = (cfg.damageMult || 1.45) + (hasWide ? 0.15 : 0);
            const baseDmg = (gs && typeof gs.getEffectiveDamage === 'function') ? gs.getEffectiveDamage() : 20;
            const dmg = Math.max(1, Math.round(baseDmg * mult));

            if (typeof this.player.playActionAnimation === 'function') {
                this.player.playActionAnimation('attack_heavy', 320);
            }
            if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('heavy_hit');
            this._shakeCamera(110, 0.008);
            this._spawnSkillRingVfx(this.player.x, this.player.y - 8, radius, 0xffe37d);

            let hits = 0;
            const enemies = (this.enemies && typeof this.enemies.getChildren === 'function') ? this.enemies.getChildren() : [];
            enemies.forEach(e => {
                if (!e || !e.active || e.isDead || (typeof e.hp === 'number' && e.hp <= 0)) return;
                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                if (d <= radius) {
                    const nx = d > 1 ? (e.x - this.player.x) / d : 1;
                    const ny = d > 1 ? (e.y - this.player.y) / d : 0;
                    e.isFlashing = false;
                    e.takeDamage(dmg, { heavy: true, dirX: nx, dirY: ny, hitstopMs: 55 });
                    hits++;
                }
            });
            if (this.events) this.events.emit('HudDirty');
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show(hits > 0 ? `Tourbillon ! ${hits} cible(s) touchée(s)` : 'Tourbillon déclenché !', 'success', 1400);
            }
            return true;
        }

        if (skillId === 'runic_wave') {
            this.activeTargetingSkill = {
                id: 'runic_wave',
                name: cfg.name,
                mode: 'aoe',
                mpCost,
                cooldownMs: cfg.cooldownMs || 6000,
                range: cfg.range || 240,
                radius: cfg.radius || 74,
                damageMult: (cfg.damageMult || 1.7) + (gs && gs.hasSkill && gs.hasSkill('runic_power') ? 0.3 : 0)
            };
            if (typeof window !== 'undefined' && window.cursorManager) {
                window.cursorManager.setCursor('aoe');
                window.cursorManager.setHoverTarget(this, null);
            }
            const wp = this._screenToWorld(this._lastPointerScreen || { x: 400, y: 300 });
            this._renderSkillTargetingPreview(wp.x, wp.y);
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show('Onde Runique : Clic G pour lancer, Clic D pour annuler.', 'info', 2000);
            }
            return true;
        }

        return false;
    }

    _renderSkillTargetingPreview(worldX, worldY) {
        if (!this._aoePreviewGraphics || !this.activeTargetingSkill || !this.player) return;
        const sk = this.activeTargetingSkill;
        const dx = worldX - this.player.x;
        const dy = worldY - this.player.y;
        const dist = Math.hypot(dx, dy);
        const inRange = dist <= sk.range;
        const clampedX = inRange ? worldX : (this.player.x + (dx / (dist || 1)) * sk.range);
        const clampedY = inRange ? worldY : (this.player.y + (dy / (dist || 1)) * sk.range);

        this._aoePreviewGraphics.clear();
        // Indicateur de portée autour de Toya
        this._aoePreviewGraphics.lineStyle(1, 0xd4a438, 0.55);
        this._aoePreviewGraphics.strokeCircle(Math.round(this.player.x), Math.round(this.player.y), sk.range);
        // Zone d'effet (AoE) prévisualisée au curseur
        const col = inRange ? 0x8be3f7 : 0xffb74d;
        this._aoePreviewGraphics.fillStyle(col, 0.22);
        this._aoePreviewGraphics.fillCircle(Math.round(clampedX), Math.round(clampedY), sk.radius);
        this._aoePreviewGraphics.lineStyle(2, col, 0.92);
        this._aoePreviewGraphics.strokeCircle(Math.round(clampedX), Math.round(clampedY), sk.radius);
    }

    confirmSkillTargeting(worldX, worldY) {
        const sk = this.activeTargetingSkill;
        if (!sk || !this.player || !this.player.active) return false;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (sk.mpCost > 0 && gs && gs.player && (gs.player.mp || 0) < sk.mpCost) {
            this.cancelSkillTargeting(false);
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show('PM insuffisants !', 'error', 1400);
            }
            return false;
        }

        const dx = worldX - this.player.x;
        const dy = worldY - this.player.y;
        const dist = Math.hypot(dx, dy);
        const tx = dist <= sk.range ? worldX : (this.player.x + (dx / (dist || 1)) * sk.range);
        const ty = dist <= sk.range ? worldY : (this.player.y + (dy / (dist || 1)) * sk.range);

        if (gs && gs.player) {
            gs.player.mp = Math.max(0, (gs.player.mp || 0) - (sk.mpCost || 0));
            this.player.mp = gs.player.mp;
        }
        this._startSkillCooldown(sk.id, sk.cooldownMs || 6000);
        this.hasUsedSkill = true;
        if (typeof this._resetTutorialStuckTimer === 'function') this._resetTutorialStuckTimer();
        if (gs && typeof gs.markTutorialCueDone === 'function') gs.markTutorialCueDone('skill_ready');
        this.player.faceToward(tx, ty);
        if (typeof this.player.playActionAnimation === 'function') {
            this.player.playActionAnimation('cast', 340);
        }
        if (typeof window !== 'undefined' && window.audioManager) window.audioManager.play('magic');
        this._shakeCamera(120, 0.009);
        this._spawnSkillRingVfx(tx, ty, sk.radius, 0x8be3f7);

        const baseDmg = (gs && typeof gs.getEffectiveDamage === 'function') ? gs.getEffectiveDamage() : 20;
        const dmg = Math.max(1, Math.round(baseDmg * (sk.damageMult || 1.7)));
        let hits = 0;
        const enemies = (this.enemies && typeof this.enemies.getChildren === 'function') ? this.enemies.getChildren() : [];
        enemies.forEach(e => {
            if (!e || !e.active || e.isDead || (typeof e.hp === 'number' && e.hp <= 0)) return;
            const d = Math.hypot(e.x - tx, e.y - ty);
            if (d <= sk.radius + 16) {
                const nx = d > 1 ? (e.x - tx) / d : 0;
                const ny = d > 1 ? (e.y - ty) / d : 1;
                e.isFlashing = false;
                e.takeDamage(dmg, { heavy: true, dirX: nx, dirY: ny, hitstopMs: 60 });
                hits++;
            }
        });

        this.cancelSkillTargeting(false);
        if (this.events) this.events.emit('HudDirty');
        if (typeof window !== 'undefined' && window.notificationManager) {
            window.notificationManager.show(hits > 0 ? `Onde Runique ! ${hits} ennemi(s) frappé(s)` : 'Onde Runique lancée !', 'success', 1600);
        }
        return true;
    }

    cancelSkillTargeting(notify = false) {
        const had = Boolean(this.activeTargetingSkill);
        this.activeTargetingSkill = null;
        if (this._aoePreviewGraphics && typeof this._aoePreviewGraphics.clear === 'function') {
            this._aoePreviewGraphics.clear();
        }
        if (typeof window !== 'undefined' && window.cursorManager) {
            window.cursorManager.setCursor('normal');
        }
        if (had && notify && typeof window !== 'undefined' && window.notificationManager) {
            window.notificationManager.show('Ciblage de compétence annulé.', 'info', 1200);
        }
        return had;
    }

    _spawnSkillRingVfx(x, y, radius, color) {
        const reduced = Boolean(window.gameState && window.gameState.accessibility && window.gameState.accessibility.reducedMotion);
        if (!this.add) return;
        const ring = this.add.graphics().setDepth(8940);
        ring.fillStyle(color, 0.28);
        ring.fillCircle(Math.round(x), Math.round(y), radius);
        ring.lineStyle(3, color, 0.95);
        ring.strokeCircle(Math.round(x), Math.round(y), radius);
        if (!reduced && this.tweens && typeof this.tweens.add === 'function') {
            this.tweens.add({
                targets: ring,
                alpha: 0,
                duration: 320,
                onComplete: () => { if (ring && typeof ring.destroy === 'function') ring.destroy(); }
            });
        } else if (this.time && typeof this.time.delayedCall === 'function') {
            this.time.delayedCall(220, () => { if (ring && typeof ring.destroy === 'function') ring.destroy(); });
        } else if (typeof ring.destroy === 'function') {
            ring.destroy();
        }
    }
}
