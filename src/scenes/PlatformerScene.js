/**
 * src/scenes/PlatformerScene.js
 * Scène de plateforme 2D en vue latérale réutilisable pour les donjons hybrides de Toya Adventure's.
 * - Gravité strictement locale à la scène (jamais appliquée au monde RPG 2.5D)
 * - 100 % jouable à la souris via PlatformerNavManager + support Clavier / Manette
 * - État joueur partagé directement avec window.gameState
 * - Combat temps réel, coyote time, jump buffering, saut variable, échelles, plateformes mobiles, pièges, énigmes
 * Script classique top-level compatible avec new Function(source + '; return PlatformerScene;')().
 */

class PlatformerScene extends Phaser.Scene {
    constructor() {
        super('PlatformerScene');
    }

    init(data) {
        const safeData = (data && typeof data === 'object') ? data : {};
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const savedCtx = (gs && gs.activePlatformerContext && typeof gs.activePlatformerContext === 'object')
            ? gs.activePlatformerContext
            : null;

        this.dungeonId = safeData.dungeonId || (savedCtx && savedCtx.dungeonId) || 'forgotten_depths';
        this.returnMap = safeData.returnMap || (savedCtx && savedCtx.returnMap) || 'AncientSanctuary';
        this.returnSpawn = safeData.returnSpawn || (savedCtx && savedCtx.returnSpawn) || { x: 4.0, y: 3.1 };
        this.resumeCheckpointId = safeData.checkpointId || (savedCtx && savedCtx.checkpointId) || null;
        this.resumeCheckpointPos = (
            savedCtx &&
            savedCtx.dungeonId === this.dungeonId &&
            typeof savedCtx.checkpointX === 'number' &&
            typeof savedCtx.checkpointY === 'number'
        )
            ? { x: savedCtx.checkpointX, y: savedCtx.checkpointY }
            : null;
        this._spawnAtCheckpoint = Boolean(safeData.spawnAtCheckpoint || this.resumeCheckpointPos);

        this.isDead = false;
        this._isExiting = false;
        this._isRespawning = false;
        this._isClimbing = false;
        this._activeLadder = null;
        this._isDodging = false;
        this._canDodge = true;
        this._dodgeDir = 1;
        this._dodgeUntilMs = 0;
        this._dodgeCooldownUntilMs = 0;
        this._isAttacking = false;
        this._canAttack = true;
        this._attackUntilMs = 0;
        this._attackCooldownUntilMs = 0;
        this._comboStep = 0;
        this._lastAttackEndAt = 0;
        this._isInvulnerable = false;
        this._hurtTintUntilMs = 0;
        this._hurtAnimUntilMs = 0;
        this._landAnimUntilMs = 0;
        this._invulnUntilMs = 0;
        this._knockbackUntilMs = 0;
        this._isAutoJumping = false;
        this._coyoteTimerMs = 0;
        this._jumpBufferMs = 0;
        this._wasOnGround = false;
        this._prevVy = 0;
        this._mpRegenAccumMs = 0;
        this._staminaExhausted = false;
        this._facing = 1;
        this._lastContextPrompt = '';
        this._lastPointerScreen = { x: 400, y: 300 };
        this._wasPausedByModal = false;

        this.activeTargetingSkill = null;
        this.skillCooldowns = {};
        this.selectedTarget = null;
        this._swingHitEnemies = new Set();
        this._cleanupBound = false;
    }

    preload() {
        const _preloadAssets = (typeof preloadSceneAssets === 'function')
            ? preloadSceneAssets
            : (typeof window !== 'undefined' && typeof window.preloadSceneAssets === 'function'
                ? window.preloadSceneAssets
                : null);
        if (_preloadAssets) {
            _preloadAssets(this, ['platformer', 'character', 'monster', 'terrain', 'prop', 'vfx', 'item', 'ui', 'equipment']);
        }
    }

    create() {
        this._cleanupPlatformerSystems();

        const mapsCatalog = (typeof PlatformerMapsData !== 'undefined' && PlatformerMapsData)
            ? PlatformerMapsData
            : (typeof window !== 'undefined' && window.PlatformerMapsData ? window.PlatformerMapsData : {});
        const mapData = mapsCatalog[this.dungeonId] || mapsCatalog.forgotten_depths || {
            id: this.dungeonId,
            name: 'Donjon',
            tileSize: 64,
            cols: 20,
            rows: 12,
            width: 1280,
            height: 768,
            gravityY: 980,
            pitKillY: 720,
            spawn: { x: 160, y: 384 },
            initialCheckpoint: { id: 'cp_start', name: 'Départ', x: 160, y: 384 },
            layoutText: ['####################']
        };
        this.mapData = mapData;
        this.currentMapData = mapData;

        const defaults = (typeof GameConfig !== 'undefined' && GameConfig.platformerDefaults)
            ? GameConfig.platformerDefaults
            : {};
        this.gravityY = mapData.gravityY || defaults.gravityY || 980;
        this.moveSpeed = mapData.moveSpeed || defaults.moveSpeed || 230;
        this.sprintSpeed = mapData.sprintSpeed || defaults.sprintSpeed || 300;
        this.groundAccel = defaults.groundAccel || 1850;
        this.groundDecel = defaults.groundDecel || 2200;
        this.airAccel = defaults.airAccel || 1200;
        this.airDecel = defaults.airDecel || 420;
        this.jumpVelocity = defaults.jumpVelocity || -490;
        this.coyoteTimeMs = defaults.coyoteTimeMs || 115;
        this.jumpBufferMs = defaults.jumpBufferMs || 135;
        this.jumpCutMultiplier = defaults.jumpCutMultiplier || 0.55;
        this.climbSpeed = defaults.climbSpeed || 155;
        this.dodgeSpeed = defaults.dodgeSpeed || 390;
        this.dodgeDurationMs = defaults.dodgeDurationMs || 220;
        this.dodgeCooldownMs = defaults.dodgeCooldownMs || 560;
        this.dodgeCost = defaults.dodgeCost || 24;
        this.maxVelocityX = defaults.maxVelocityX || 420;
        this.maxVelocityY = defaults.maxVelocityY || 760;
        this.ledgeSnapPx = defaults.ledgeSnapPx || 14;
        this.pitPenaltyHp = defaults.pitPenaltyHp || 15;
        this.cameraLookaheadPx = defaults.cameraLookaheadPx || 56;
        this.cameraLerp = defaults.cameraLerp || 0.12;

        const ts = mapData.tileSize || 64;
        const layout = Array.isArray(mapData.layoutText) ? mapData.layoutText : ['####################'];
        const rows = layout.length;
        const cols = layout[0] ? layout[0].length : 1;
        const worldWidth = mapData.width || cols * ts;
        const worldHeight = mapData.height || rows * ts;
        this.worldWidth = worldWidth;
        this.worldHeight = worldHeight;

        // Gravité strictement locale à PlatformerScene
        if (this.physics && this.physics.world) {
            if (typeof this.physics.world.setGravity === 'function') {
                this.physics.world.setGravity(0, this.gravityY);
            } else if (this.physics.world.gravity) {
                this.physics.world.gravity.x = 0;
                this.physics.world.gravity.y = this.gravityY;
            }
            if (typeof this.physics.world.setBounds === 'function') {
                this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
            }
        }

        // Préparer les textures fallback Phase A (si assets Phase B non encore chargés)
        this._generateFallbackTextures(ts);
        if (this.textures && this.textures.list && typeof Phaser !== 'undefined' && Phaser.Textures && Phaser.Textures.FilterMode) {
            Object.values(this.textures.list).forEach(tex => {
                if (tex && typeof tex.setFilter === 'function' && tex.key !== '__DEFAULT' && tex.key !== '__MISSING') {
                    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
                }
            });
        }

        // Checkpoint actif & contexte partagé dans gameState
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const baseCp = mapData.initialCheckpoint || {
            id: 'cp_start',
            name: 'Départ',
            x: (mapData.spawn && mapData.spawn.x) || 160,
            y: (mapData.spawn && mapData.spawn.y) || 384
        };
        let resolvedCp = Object.assign({}, baseCp);
        const targetCpId = this.resumeCheckpointId || null;
        if (targetCpId && Array.isArray(mapData.checkpoints)) {
            const match = mapData.checkpoints.find(c => c && c.id === targetCpId);
            if (match) {
                resolvedCp = { id: match.id, name: match.name || 'Brasero', x: match.x, y: match.y };
            }
        } else if (this.resumeCheckpointPos) {
            resolvedCp = {
                id: this.resumeCheckpointId || baseCp.id,
                name: baseCp.name,
                x: this.resumeCheckpointPos.x,
                y: this.resumeCheckpointPos.y
            };
        }
        this.activeCheckpoint = resolvedCp;

        if (gs) {
            gs.activePlatformerContext = {
                dungeonId: this.dungeonId,
                returnMap: this.returnMap,
                returnSpawn: Object.assign({}, this.returnSpawn),
                checkpointId: this.activeCheckpoint.id,
                checkpointX: this.activeCheckpoint.x,
                checkpointY: this.activeCheckpoint.y
            };
            this._syncDungeonQuestEntry(gs);
        }

        // 1. Parallaxe 3 couches (scrollFactor 0.1, 0.28, 0.48)
        this._buildParallaxBackground(worldWidth, worldHeight);

        // 2. Terrain tuilé & groupes physiques
        this.solidTiles = this.physics.add.staticGroup();
        this.oneWayPlatforms = this.physics.add.staticGroup();
        this.movingPlatformGroup = this.add.group();
        this.ladderTopCaps = this.physics.add.staticGroup();
        this.hazardZones = this.physics.add.staticGroup();
        this.doorGroup = this.physics.add.staticGroup();
        this.checkpointGroup = this.physics.add.staticGroup();
        this.enemies = this.add.group();
        this.enemyProjectiles = this.add.group();

        this.tileVisuals = [];
        this.movingPlatforms = [];
        this.ladders = [];
        this.hazards = [];
        this.levers = [];
        this.doors = [];
        this.checkpoints = [];
        this.chests = [];
        this.enemiesList = [];
        this.decorProps = [];
        this.exitPortal = null;

        this._buildTerrain(mapData, layout, rows, cols, ts);
        this._buildComponents(mapData);

        // 3. Sprite Toya en vue latérale
        const spawnPos = this._spawnAtCheckpoint
            ? { x: this.activeCheckpoint.x, y: this.activeCheckpoint.y }
            : (mapData.spawn || { x: 160, y: 384 });
        this._createPlayer(spawnPos.x, spawnPos.y, gs);

        // 4. Colliders & Overlaps Arcade Physics
        this._bindPhysicsColliders();

        // 5. Caméra fluide avec anticipation horizontale (lookahead)
        if (this.cameras && this.cameras.main) {
            this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
            this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
            this.cameras.main.roundPixels = true;
            if (typeof this.cameras.main.setFollowOffset === 'function') {
                this.cameras.main.setFollowOffset(this.cameraLookaheadPx, 0);
            }
            if (typeof this.cameras.main.fadeIn === 'function') {
                this.cameras.main.fadeIn(260, 0, 0, 0);
            }
        }

        // 6. Navigation 100 % souris & graphismes AoE / cible
        this._aoePreviewGraphics = this.add.graphics().setDepth(8930);
        this._targetRingGraphics = this.add.graphics().setDepth(8910);
        const NavCtor = (typeof PlatformerNavManager !== 'undefined')
            ? PlatformerNavManager
            : (typeof window !== 'undefined' ? window.PlatformerNavManager : null);
        this.navManager = NavCtor ? new NavCtor(this) : null;

        this._bindInputs();
        this._wireHudAndAudio();

        if (!this._cleanupBound && this.events && typeof this.events.once === 'function') {
            this._cleanupBound = true;
            this.events.once('shutdown', this._cleanupPlatformerSystems, this);
            this.events.once('destroy', this._cleanupPlatformerSystems, this);
        }
    }

    _syncDungeonQuestEntry(gs) {
        if (!gs || this.dungeonId !== 'forgotten_depths') return;
        const hasQuest = Array.isArray(gs.quests) && gs.quests.some(q => q && q.id === 'forgotten_depths');
        if (!hasQuest && typeof gs.startQuest === 'function') {
            gs.startQuest('forgotten_depths');
        } else {
            const existing = Array.isArray(gs.quests) ? gs.quests.find(q => q && q.id === 'forgotten_depths') : null;
            if (existing && existing.status === 'not_started' && typeof gs.startQuest === 'function') {
                gs.startQuest('forgotten_depths');
            }
        }
        if (typeof gs.completeQuestGoal === 'function') {
            gs.completeQuestGoal('explore', 'depths_entry');
        }
        // Synchroniser l'état des leviers déjà activés depuis worldFlags
        const q = Array.isArray(gs.quests) ? gs.quests.find(item => item && item.id === 'forgotten_depths') : null;
        if (q && q.status === 'active' && Array.isArray(q.steps)) {
            const flags = gs.worldFlags || {};
            const leversDone = (flags.depths_lever_west ? 1 : 0) + (flags.depths_lever_east ? 1 : 0);
            const curStep = q.steps[q.stepIndex || 0];
            if (curStep && curStep.id === 'unlock_sanctum_gate') {
                q.stepProgress = Math.max(q.stepProgress || 0, Math.min(2, leversDone));
                if (q.stepProgress >= 2 && typeof gs.advanceQuestStep === 'function') {
                    gs.advanceQuestStep('forgotten_depths');
                }
            }
        }
    }

    _generateFallbackTextures(ts) {
        const makeTex = (key, w, h, drawFn) => {
            if (!this.textures || !this.textures.exists || this.textures.exists(key)) return;
            if (!this.make || typeof this.make.graphics !== 'function') return;
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            if (!g) return;
            try {
                drawFn(g, w, h);
                if (typeof g.generateTexture === 'function') g.generateTexture(key, w, h);
            } finally {
                if (typeof g.destroy === 'function') g.destroy();
            }
        };

        // Parallaxe 3 couches grotte (fallback uniquement si assets Phase B absents)
        if (!this.textures.exists('bg_cavern_far')) {
            makeTex('bg_cavern_far_fb', 256, 256, (g, w, h) => {
                g.fillStyle(0x100d1a, 1);
                g.fillRect(0, 0, w, h);
            });
        }
        if (!this.textures.exists('bg_cavern_mid')) {
            makeTex('bg_cavern_mid_fb', 256, 256, (g, w, h) => {
                g.fillStyle(0x1e192d, 0.85);
                g.fillRect(28, 0, 24, 96);
            });
        }
        if (!this.textures.exists('bg_cavern_near')) {
            makeTex('bg_cavern_near_fb', 256, 256, (g, w, h) => {
                g.fillStyle(0x14101c, 0.9);
                g.fillRect(0, 0, 18, h);
            });
        }

        // Tuiles caverne 64x64 fallback (uniquement si platformer_cavern_64 absent)
        if (!this.textures.exists('platformer_cavern_64')) {
            makeTex('platformer_tile_floor_fb', ts, ts, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(0, 0, w, h);
                g.fillStyle(0x3a3245, 1);
                g.fillRect(1, 4, w - 2, h - 5);
                g.fillStyle(0x526b4a, 1);
                g.fillRect(0, 0, w, 10);
            });
            makeTex('platformer_tile_rock_fb', ts, ts, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(0, 0, w, h);
                g.fillStyle(0x2b2436, 1);
                g.fillRect(2, 2, w - 4, h - 4);
            });
            makeTex('platformer_tile_sub_fb', ts, ts, (g, w, h) => {
                g.fillStyle(0x16111c, 1);
                g.fillRect(0, 0, w, h);
            });
            makeTex('platformer_tile_oneway_fb', ts, 20, (g, w, h) => {
                g.fillStyle(0x1a1418, 1);
                g.fillRect(0, 0, w, h);
                g.fillStyle(0x7a4826, 1);
                g.fillRect(2, 2, w - 4, h - 4);
            });
        }
        if (!this.textures.exists('crystal_cluster')) {
            makeTex('crystal_cluster_fb', 48, 48, (g, w, h) => {
                g.fillStyle(0x38bdf8, 1);
                g.fillRect(16, 16, 12, 30);
            });
        }
        if (!this.textures.exists('platformer_exit_portal')) {
            makeTex('platformer_exit_portal_fb', 64, 80, (g, w, h) => {
                g.fillStyle(0x38bdf8, 0.85);
                g.fillRoundedRect(12, 10, w - 24, h - 12, 14);
            });
        }
        if (!this.textures.exists('toya_platformer_sheet') && !this.textures.exists('toya_idle_8dir')) {
            makeTex('toya_platformer_fb', 64, 96, (g) => {
                g.fillStyle(0x388e3c, 1);
                g.fillRect(22, 32, 20, 58);
            });
        }
        makeTex('platformer_particle_dust', 6, 6, (g) => {
            g.fillStyle(0xd6cfc2, 0.9);
            g.fillRect(0, 0, 6, 6);
        });
        makeTex('platformer_particle_spark', 6, 6, (g) => {
            g.fillStyle(0xffe37d, 1);
            g.fillRect(0, 0, 6, 6);
        });
    }

    _buildParallaxBackground(worldWidth, worldHeight) {
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        const layers = [
            { key: hasTex('bg_cavern_far') ? 'bg_cavern_far' : 'bg_cavern_far_fb', scroll: 0.1, depth: -30 },
            { key: hasTex('bg_cavern_mid') ? 'bg_cavern_mid' : 'bg_cavern_mid_fb', scroll: 0.28, depth: -20 },
            { key: hasTex('bg_cavern_near') ? 'bg_cavern_near' : 'bg_cavern_near_fb', scroll: 0.48, depth: -10 }
        ];
        this.parallaxLayers = [];
        layers.forEach((cfg) => {
            let layer = null;
            if (this.add && typeof this.add.tileSprite === 'function') {
                layer = this.add.tileSprite(0, 0, worldWidth, worldHeight, cfg.key);
            } else if (this.add && typeof this.add.image === 'function') {
                layer = this.add.image(0, 0, cfg.key);
            }
            if (layer) {
                if (typeof layer.setOrigin === 'function') layer.setOrigin(0, 0);
                if (typeof layer.setScrollFactor === 'function') layer.setScrollFactor(cfg.scroll, cfg.scroll);
                if (typeof layer.setDepth === 'function') layer.setDepth(cfg.depth);
                this.parallaxLayers.push(layer);
            }
        });
    }

    _buildTerrain(mapData, layout, rows, cols, ts) {
        const hasCavernSheet = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('platformer_cavern_64'));

        // Repérer les repères runiques (leviers, portes, checkpoints) pour les murs gravés (frame 7)
        const runicAnchors = [];
        (mapData.levers || []).forEach(l => runicAnchors.push({ x: l.x, y: l.y }));
        (mapData.doors || []).forEach(d => runicAnchors.push({ x: d.x, y: d.y }));
        (mapData.checkpoints || []).forEach(c => runicAnchors.push({ x: c.x, y: c.y }));

        // Visuels tuile par tuile (tileset platformer_cavern_64 : 0=sol, 1=brique, 2=mousse, 3=planche, 4=colonne, 5=plafond, 6=sous-sol, 7=runes)
        for (let r = 0; r < rows; r++) {
            const rowStr = layout[r] || '';
            const nextRowStr = (r + 1 < rows) ? (layout[r + 1] || '') : '';
            for (let c = 0; c < cols; c++) {
                const ch = rowStr[c];
                if (!ch || ch === '.') continue;
                const cx = c * ts + ts * 0.5;
                const cy = r * ts + ts * 0.5;

                if (ch === '=' || ch === '#' || ch === '_') {
                    let spr = null;
                    if (hasCavernSheet) {
                        let frameIdx = 1;
                        if (ch === '=') {
                            frameIdx = 0;
                        } else if (ch === '_') {
                            frameIdx = runicAnchors.some(a => Math.abs(a.x - cx) <= 64 && Math.abs(a.y - cy) <= 96) ? 7 : 6;
                        } else {
                            // '#' : plafond si air dessous, sinon mur runique proche mécanisme, variante mousse, ou brique
                            const belowCh = nextRowStr[c] || '#';
                            if (belowCh === '.' || belowCh === '-') {
                                frameIdx = 5;
                            } else if (runicAnchors.some(a => Math.abs(a.x - cx) <= 96 && Math.abs(a.y - cy) <= 220)) {
                                frameIdx = 7;
                            } else if (((r * 7 + c * 13) % 5) === 0) {
                                frameIdx = 2;
                            } else {
                                frameIdx = 1;
                            }
                        }
                        spr = this.add.sprite(cx, cy, 'platformer_cavern_64', frameIdx);
                    } else {
                        const fb = ch === '=' ? 'platformer_tile_floor_fb' : (ch === '#' ? 'platformer_tile_rock_fb' : 'platformer_tile_sub_fb');
                        spr = this.add.sprite(cx, cy, fb);
                    }
                    spr.setOrigin(0.5, 0.5).setDisplaySize(ts, ts).setDepth(1);
                    this.tileVisuals.push(spr);
                } else if (ch === '-') {
                    const spr = hasCavernSheet
                        ? this.add.sprite(cx, r * ts + 10, 'platformer_cavern_64', 3)
                        : this.add.sprite(cx, r * ts + 10, 'platformer_tile_oneway_fb');
                    spr.setOrigin(0.5, 0.5).setDisplaySize(ts, 20).setDepth(2);
                    this.tileVisuals.push(spr);
                } else if (ch === '~') {
                    const pitVis = hasCavernSheet
                        ? this.add.sprite(cx, cy, 'platformer_cavern_64', 6)
                            .setOrigin(0.5, 0.5)
                            .setDisplaySize(ts, ts)
                            .setTint(0x140d1c)
                            .setAlpha(0.95)
                            .setDepth(1)
                        : this.add.rectangle(cx, cy, ts, ts, 0x09050e, 0.92).setDepth(1);
                    this.tileVisuals.push(pitVis);
                }
            }
        }

        // Colonnes décoratives en pierre sculptée (frame 4) aux points structurels
        if (hasCavernSheet) {
            const pillarCols = [5, 12, 43, 63];
            pillarCols.forEach((pc) => {
                if (pc >= cols) return;
                for (let r = 4; r <= 6; r++) {
                    const ch = (layout[r] || '')[pc];
                    if (ch === '.') {
                        const colSpr = this.add.sprite(pc * ts + ts * 0.5, r * ts + ts * 0.5, 'platformer_cavern_64', 4);
                        colSpr.setOrigin(0.5, 0.5).setDisplaySize(ts, ts).setDepth(0.5).setAlpha(0.72);
                        this.tileVisuals.push(colSpr);
                    }
                }
            });
        }

        // Colliders horizontaux contigus (évite les accrochages aux coutures entre tuiles)
        const isSolidCh = (ch) => ch === '#' || ch === '=' || ch === '_';
        for (let r = 0; r < rows; r++) {
            const rowStr = layout[r] || '';
            let startC = -1;
            for (let c = 0; c <= cols; c++) {
                const ch = c < cols ? rowStr[c] : '.';
                if (isSolidCh(ch) && startC === -1) {
                    startC = c;
                } else if (!isSolidCh(ch) && startC !== -1) {
                    const spanW = (c - startC) * ts;
                    const zx = startC * ts + spanW * 0.5;
                    const zy = r * ts + ts * 0.5;
                    const z = this.add.zone(zx, zy, spanW, ts);
                    this.physics.add.existing(z, true);
                    this.solidTiles.add(z);
                    startC = -1;
                }
            }

            // Plateformes unidirectionnelles '-' en runs contigus
            let owStart = -1;
            for (let c = 0; c <= cols; c++) {
                const ch = c < cols ? rowStr[c] : '.';
                if (ch === '-' && owStart === -1) {
                    owStart = c;
                } else if (ch !== '-' && owStart !== -1) {
                    const spanW = (c - owStart) * ts;
                    const zx = owStart * ts + spanW * 0.5;
                    const zy = r * ts + 10;
                    const z = this.add.zone(zx, zy, spanW, 20);
                    z._oneWay = true;
                    this.physics.add.existing(z, true);
                    if (z.body && z.body.checkCollision) {
                        z.body.checkCollision.down = false;
                        z.body.checkCollision.left = false;
                        z.body.checkCollision.right = false;
                    }
                    this.oneWayPlatforms.add(z);
                    owStart = -1;
                }
            }
        }

        // Plateformes unidirectionnelles additionnelles depuis mapData.oneWayPlatforms
        if (Array.isArray(mapData.oneWayPlatforms)) {
            mapData.oneWayPlatforms.forEach((p) => {
                const pw = p.width || 128;
                const ph = p.height || 20;
                const leftX = p.x - pw * 0.5;
                let drawn = 0;
                while (drawn < pw) {
                    const segW = Math.min(ts, pw - drawn);
                    const segX = leftX + drawn + segW * 0.5;
                    const spr = hasCavernSheet
                        ? this.add.sprite(segX, p.y, 'platformer_cavern_64', 3)
                        : this.add.sprite(segX, p.y, 'platformer_tile_oneway_fb');
                    spr.setOrigin(0.5, 0.5).setDisplaySize(segW, ph).setDepth(4);
                    this.tileVisuals.push(spr);
                    drawn += segW;
                }

                const z = this.add.zone(p.x, p.y, pw, ph);
                z._oneWay = true;
                this.physics.add.existing(z, true);
                if (z.body && z.body.checkCollision) {
                    z.body.checkCollision.down = false;
                    z.body.checkCollision.left = false;
                    z.body.checkCollision.right = false;
                }
                this.oneWayPlatforms.add(z);
            });
        }
    }

    _buildComponents(mapData) {
        const compNs = (typeof PlatformerComponents !== 'undefined' && PlatformerComponents)
            ? PlatformerComponents
            : (typeof window !== 'undefined' && window.PlatformerComponents ? window.PlatformerComponents : {});
        const MovingCtor = (typeof PlatformerMovingPlatform !== 'undefined') ? PlatformerMovingPlatform : compNs.PlatformerMovingPlatform;
        const LadderCtor = (typeof PlatformerLadder !== 'undefined') ? PlatformerLadder : compNs.PlatformerLadder;
        const HazardCtor = (typeof PlatformerHazard !== 'undefined') ? PlatformerHazard : compNs.PlatformerHazard;
        const LeverCtor = (typeof PlatformerLever !== 'undefined') ? PlatformerLever : compNs.PlatformerLever;
        const DoorCtor = (typeof PlatformerLockedDoor !== 'undefined') ? PlatformerLockedDoor : compNs.PlatformerLockedDoor;
        const CpCtor = (typeof PlatformerCheckpoint !== 'undefined') ? PlatformerCheckpoint : compNs.PlatformerCheckpoint;
        const ChestCtor = (typeof PlatformerSecretChest !== 'undefined') ? PlatformerSecretChest : compNs.PlatformerSecretChest;
        const EnemyCtor = (typeof PlatformerEnemy !== 'undefined') ? PlatformerEnemy : compNs.PlatformerEnemy;

        if (MovingCtor && Array.isArray(mapData.movingPlatforms)) {
            mapData.movingPlatforms.forEach(cfg => {
                const mp = new MovingCtor(this, cfg);
                this.movingPlatforms.push(mp);
                if (mp.sprite) this.movingPlatformGroup.add(mp.sprite);
            });
        }

        if (LadderCtor && Array.isArray(mapData.ladders)) {
            mapData.ladders.forEach(cfg => {
                const lad = new LadderCtor(this, cfg);
                this.ladders.push(lad);
                if (lad.topCap) this.ladderTopCaps.add(lad.topCap);
            });
        }

        if (HazardCtor && Array.isArray(mapData.hazards)) {
            mapData.hazards.forEach(cfg => {
                const hz = new HazardCtor(this, cfg);
                this.hazards.push(hz);
                if (hz.zone) this.hazardZones.add(hz.zone);
            });
        }

        // Instancier les leviers AVANT les portes pour restaurer correctement les portes déjà déverrouillées
        if (LeverCtor && Array.isArray(mapData.levers)) {
            mapData.levers.forEach(cfg => {
                const lv = new LeverCtor(this, cfg);
                this.levers.push(lv);
            });
        }

        if (DoorCtor && Array.isArray(mapData.doors)) {
            mapData.doors.forEach(cfg => {
                const dr = new DoorCtor(this, cfg);
                this.doors.push(dr);
                if (dr.sprite) this.doorGroup.add(dr.sprite);
            });
        }

        if (CpCtor && Array.isArray(mapData.checkpoints)) {
            mapData.checkpoints.forEach(cfg => {
                const cp = new CpCtor(this, cfg);
                this.checkpoints.push(cp);
                if (cp.sprite) this.checkpointGroup.add(cp.sprite);
            });
        }

        if (ChestCtor && Array.isArray(mapData.chests)) {
            mapData.chests.forEach(cfg => {
                const ch = new ChestCtor(this, cfg);
                this.chests.push(ch);
            });
        }

        if (EnemyCtor && Array.isArray(mapData.enemies)) {
            mapData.enemies.forEach(cfg => {
                const en = new EnemyCtor(this, cfg);
                this.enemiesList.push(en);
                if (en.sprite) this.enemies.add(en.sprite);
            });
        }

        // Décors cristaux / props
        if (Array.isArray(mapData.decorProps)) {
            mapData.decorProps.forEach(dp => {
                const hasExact = Boolean(dp.texture && this.textures && this.textures.exists && this.textures.exists(dp.texture));
                const hasCrystal = Boolean(this.textures && this.textures.exists && this.textures.exists('crystal_cluster'));
                const texKey = hasExact ? dp.texture : (hasCrystal ? 'crystal_cluster' : 'crystal_cluster_fb');
                const spr = this.add.sprite(dp.x, dp.y, texKey);
                spr.setOrigin(0.5, 1.0).setDepth(4);
                this.decorProps.push(spr);
            });
        }

        // Portail / Échelle de sortie vers le Sanctuaire 2.5D
        if (mapData.exitPortal) {
            const ep = mapData.exitPortal;
            const hasPortalTex = Boolean(this.textures && this.textures.exists && this.textures.exists('platformer_exit_portal'));
            const texKey = hasPortalTex ? 'platformer_exit_portal' : 'platformer_exit_portal_fb';
            const spr = this.add.sprite(ep.x, ep.y, texKey);
            spr.setOrigin(0.5, 1.0).setDepth(4);
            const zone = this.add.zone(ep.x, ep.y - (ep.height || 80) * 0.5, ep.width || 64, ep.height || 80);
            this.physics.add.existing(zone, true);
            this.exitPortal = {
                id: ep.id || 'exit_portal',
                name: ep.name || 'Remonter au Sanctuaire Ancien',
                x: ep.x,
                y: ep.y,
                width: ep.width || 64,
                height: ep.height || 80,
                targetMap: ep.targetMap || this.returnMap,
                targetSpawn: ep.targetSpawn || this.returnSpawn,
                sprite: spr,
                zone,
                isExitPortal: true
            };
        }
    }

    _createPlayer(x, y, gs) {
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));
        let texKey = 'toya_platformer_fb';
        let startFrame = 0;
        this._hasPlatformerSheet = hasTex('toya_platformer_sheet');
        this._hasTopDownFallback = !this._hasPlatformerSheet && hasTex('toya_idle_8dir');

        if (this._hasPlatformerSheet) {
            texKey = 'toya_platformer_sheet';
        } else if (this._hasTopDownFallback) {
            texKey = 'toya_idle_8dir';
            startFrame = 24; // Rangée 'E' (index 6 * 4)
        }

        this._createPlayerAnimations();

        if (this.physics && this.physics.add && typeof this.physics.add.sprite === 'function') {
            this.player = this.physics.add.sprite(x, y, texKey, startFrame);
        } else {
            this.player = this.add.sprite(x, y, texKey, startFrame);
            this.physics.add.existing(this.player, false);
        }
        this.player.setOrigin(0.5, 0.95);
        this.player.setDepth(10);

        const fw = this.player.width || 64;
        const fh = this.player.height || 96;
        if (this.player.body) {
            this.player.body.setSize(24, 52);
            this.player.body.setOffset(Math.round((fw - 24) * 0.5), fh * 0.95 - 52);
            this.player.body.setMaxVelocity(this.maxVelocityX, this.maxVelocityY);
            if (typeof this.player.body.setCollideWorldBounds === 'function') {
                this.player.body.setCollideWorldBounds(true);
            } else {
                this.player.body.collideWorldBounds = true;
            }
            this.player.body.setAllowGravity(true);
            this.player._prevBodyBottom = this.player.body.bottom;
        }
        this.player._isClimbing = false;
        this.player._wantsDescendLadder = false;

        // Synchroniser stats depuis gameState partagé
        const gp = (gs && gs.player) ? gs.player : null;
        this.player.maxHp = (gp && typeof gp.maxHp === 'number') ? gp.maxHp : 100;
        this.player.hp = (gp && typeof gp.hp === 'number') ? Math.max(0, Math.min(this.player.maxHp, gp.hp)) : this.player.maxHp;
        this.player.maxMp = (gp && typeof gp.maxMp === 'number') ? gp.maxMp : 50;
        this.player.mp = (gp && typeof gp.mp === 'number') ? Math.max(0, Math.min(this.player.maxMp, gp.mp)) : this.player.maxMp;
        this.player.maxStamina = (gp && typeof gp.maxStamina === 'number') ? gp.maxStamina : 100;
        this.player.stamina = (gp && typeof gp.stamina === 'number') ? Math.max(0, Math.min(this.player.maxStamina, gp.stamina)) : this.player.maxStamina;

        // Hitbox d'arme temps réel
        this.weaponHitbox = this.add.zone(x + 36, y - 26, 58, 48);
        this.physics.add.existing(this.weaponHitbox, false);
        if (this.weaponHitbox.body) {
            this.weaponHitbox.body.setAllowGravity(false);
            this.weaponHitbox.body.setEnable(false);
        }
    }

    _createPlayerAnimations() {
        if (!this.anims || typeof this.anims.create !== 'function' || typeof this.anims.exists !== 'function') return;
        const hasTex = (k) => Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists(k));

        if (this._hasPlatformerSheet) {
            const defs = [
                { key: 'plat-idle', start: 0, end: 1, rate: 4, repeat: -1 },
                { key: 'plat-walk', start: 2, end: 5, rate: 10, repeat: -1 },
                { key: 'plat-run', start: 2, end: 5, rate: 14, repeat: -1 },
                { key: 'plat-jump', start: 6, end: 8, rate: 10, repeat: 0 },
                { key: 'plat-fall', start: 9, end: 10, rate: 8, repeat: -1 },
                { key: 'plat-land', start: 11, end: 11, rate: 10, repeat: 0 },
                { key: 'plat-climb', start: 12, end: 15, rate: 8, repeat: -1 },
                { key: 'plat-dodge', start: 16, end: 17, rate: 12, repeat: 0 },
                { key: 'plat-attack', start: 18, end: 21, rate: 18, repeat: 0 },
                { key: 'plat-hurt', start: 22, end: 22, rate: 8, repeat: 0 },
                { key: 'plat-death', start: 23, end: 23, rate: 6, repeat: 0 }
            ];
            defs.forEach(d => {
                if (!this.anims.exists(d.key)) {
                    this.anims.create({
                        key: d.key,
                        frames: this.anims.generateFrameNumbers('toya_platformer_sheet', { start: d.start, end: d.end }),
                        frameRate: d.rate,
                        repeat: d.repeat
                    });
                }
            });
            return;
        }

        if (this._hasTopDownFallback) {
            if (!this.anims.exists('plat-idle') && hasTex('toya_idle_8dir')) {
                this.anims.create({
                    key: 'plat-idle',
                    frames: this.anims.generateFrameNumbers('toya_idle_8dir', { start: 24, end: 27 }),
                    frameRate: 5,
                    repeat: -1
                });
            }
            if (!this.anims.exists('plat-walk') && hasTex('toya_walk_8dir')) {
                this.anims.create({
                    key: 'plat-walk',
                    frames: this.anims.generateFrameNumbers('toya_walk_8dir', { start: 36, end: 41 }),
                    frameRate: 10,
                    repeat: -1
                });
            }
            if (!this.anims.exists('plat-attack') && hasTex('toya_attack_sword')) {
                this.anims.create({
                    key: 'plat-attack',
                    frames: this.anims.generateFrameNumbers('toya_attack_sword', { start: 12, end: 17 }),
                    frameRate: 16,
                    repeat: 0
                });
            }
            if (!this.anims.exists('plat-dodge') && hasTex('toya_dodge')) {
                this.anims.create({
                    key: 'plat-dodge',
                    frames: this.anims.generateFrameNumbers('toya_dodge', { start: 12, end: 17 }),
                    frameRate: 14,
                    repeat: 0
                });
            }
        }
    }

    _bindPhysicsColliders() {
        const MovingComp = (typeof PlatformerMovingPlatform !== 'undefined')
            ? PlatformerMovingPlatform
            : (typeof window !== 'undefined' && window.PlatformerMovingPlatform);
        const LadderComp = (typeof PlatformerLadder !== 'undefined')
            ? PlatformerLadder
            : (typeof window !== 'undefined' && window.PlatformerLadder);

        this.physics.add.collider(this.player, this.solidTiles);
        this.physics.add.collider(
            this.player,
            this.oneWayPlatforms,
            null,
            MovingComp ? MovingComp.oneWayProcessCallback : null,
            this
        );
        this.physics.add.collider(
            this.player,
            this.movingPlatformGroup,
            null,
            MovingComp ? MovingComp.oneWayProcessCallback : null,
            this
        );
        this.physics.add.collider(
            this.player,
            this.ladderTopCaps,
            null,
            LadderComp ? LadderComp.topCapProcessCallback : null,
            this
        );
        this.physics.add.collider(this.player, this.doorGroup);

        this.physics.add.collider(this.enemies, this.solidTiles);
        this.physics.add.collider(this.enemies, this.oneWayPlatforms);
        this.physics.add.collider(this.enemies, this.doorGroup);
        this.physics.add.collider(this.enemyProjectiles, this.solidTiles, (p) => {
            if (p && p.active && typeof p.destroy === 'function') p.destroy();
        }, null, this);

        this.physics.add.overlap(this.weaponHitbox, this.enemies, this._onWeaponHitEnemy, null, this);
        this.physics.add.overlap(this.player, this.enemies, this._onEnemyContact, null, this);
        this.physics.add.overlap(this.player, this.enemyProjectiles, this._onProjectileHitPlayer, null, this);
        this.physics.add.overlap(this.player, this.hazardZones, this._onHazardOverlap, null, this);
        this.physics.add.overlap(this.player, this.checkpointGroup, this._onCheckpointOverlap, null, this);
    }

    _bindInputs() {
        if (typeof window !== 'undefined' && window.inputManager && typeof window.inputManager.attachScene === 'function') {
            window.inputManager.attachScene(this);
        }

        if (this.input && this.input.keyboard && typeof this.input.keyboard.addKey === 'function') {
            const kc = (typeof Phaser !== 'undefined' && Phaser.Input && Phaser.Input.Keyboard && Phaser.Input.Keyboard.KeyCodes)
                ? Phaser.Input.Keyboard.KeyCodes
                : {};
            this._keys = {
                space: this.input.keyboard.addKey(kc.SPACE || 32),
                up: this.input.keyboard.addKey(kc.UP || 38),
                down: this.input.keyboard.addKey(kc.DOWN || 40),
                left: this.input.keyboard.addKey(kc.LEFT || 37),
                right: this.input.keyboard.addKey(kc.RIGHT || 39),
                w: this.input.keyboard.addKey(kc.W || 87),
                z: this.input.keyboard.addKey(kc.Z || 90),
                s: this.input.keyboard.addKey(kc.S || 83),
                q: this.input.keyboard.addKey(kc.Q || 81),
                a: this.input.keyboard.addKey(kc.A || 65),
                d: this.input.keyboard.addKey(kc.D || 68),
                shift: this.input.keyboard.addKey(kc.SHIFT || 16),
                ctrl: this.input.keyboard.addKey(kc.CTRL || 17),
                v: this.input.keyboard.addKey(kc.V || 86),
                e: this.input.keyboard.addKey(kc.E || 69)
            };

            this._onKeyDownE = () => {
                if (this._isInputBlockedByUI()) return;
                this.triggerContextInteraction();
            };
            this.input.keyboard.on('keydown-E', this._onKeyDownE, this);
        }

        if (this.input && typeof this.input.on === 'function') {
            this._onPointerMove = (pointer) => {
                if (!pointer) return;
                this._lastPointerScreen = { x: pointer.x || 0, y: pointer.y || 0 };
                if (this.isDead || this._isExiting || this._isPointerBlockedByUI(pointer)) {
                    const cm = (typeof window !== 'undefined' && window.cursorManager) ? window.cursorManager : null;
                    if (cm) {
                        cm.setCursor('normal');
                        cm.setHoverTarget(this, null);
                    }
                    if (this.navManager) this.navManager.clearPreview();
                    return;
                }
                const wp = this._screenToWorld(pointer);
                if (this.activeTargetingSkill) {
                    this._renderSkillTargetingPreview(wp.x, wp.y);
                }
                if (this.navManager) {
                    this.navManager.updateHoverPreview(wp.x, wp.y);
                }
            };

            this._onPointerDown = (pointer) => {
                if (!pointer || this.isDead || this._isExiting) return;
                this._lastPointerScreen = { x: pointer.x || 0, y: pointer.y || 0 };
                if (this._isPointerBlockedByUI(pointer)) {
                    if (this.navManager) this.navManager._isHoldingMove = false;
                    return;
                }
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
                if (this.navManager) {
                    this.navManager.handlePointerDown(wp.x, wp.y, isRight, pointer);
                }
            };

            this._onPointerUp = (pointer) => {
                if ((!pointer || pointer.button !== 2) && this.navManager) {
                    this.navManager._isHoldingMove = false;
                }
            };

            this.input.on('pointermove', this._onPointerMove, this);
            this.input.on('pointerdown', this._onPointerDown, this);
            this.input.on('pointerup', this._onPointerUp, this);
        }
    }

    _wireHudAndAudio() {
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.attachPlatformerScene === 'function') {
            window.uiManager.attachPlatformerScene(this);
        }
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (this.scene && typeof this.scene.launch === 'function') {
            const hudActive = (typeof this.scene.isActive === 'function') ? this.scene.isActive('HUDScene') : Boolean(hud && hud.active);
            if (!hudActive) {
                this.scene.launch('HUDScene');
            }
        }

        const attachHud = (hudRef) => {
            if (!hudRef || this._isExiting) return;
            if (typeof hudRef.setPlatformerMode === 'function') {
                hudRef.setPlatformerMode(true, this);
            }
            if (this.events && typeof this.events.emit === 'function') {
                this.events.emit('HudDirty');
                this.events.emit('QuestUpdated');
            }
        };

        if (hud) {
            const hudAlreadyRunning = (typeof this.scene.isActive === 'function')
                ? this.scene.isActive('HUDScene') && Boolean(hud.active)
                : Boolean(hud && hud.active);
            if (hudAlreadyRunning) {
                attachHud(hud);
            } else if (hud.events && typeof hud.events.once === 'function') {
                this._hudCreateCallback = () => attachHud(hud);
                hud.events.once('create', this._hudCreateCallback, this);
            }
        }

        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.playMusic === 'function') {
            window.audioManager.playMusic('dungeon', { volumeScale: 1.0 });
        }
    }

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

    _isInputBlockedByUI() {
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (hud && (hud.isMenuActive || hud.isDialogueActive || hud.isMainMenuActive || hud.isDefeatModalActive)) {
            return true;
        }
        if (typeof window !== 'undefined' && window.inputContextController &&
            typeof window.inputContextController.isDomBlockingWorldInput === 'function' &&
            window.inputContextController.isDomBlockingWorldInput()) {
            return true;
        }
        if (typeof window !== 'undefined' && window.uiManager &&
            typeof window.uiManager.hasActiveModal === 'function' &&
            window.uiManager.hasActiveModal()) {
            return true;
        }
        return false;
    }

    _isPointerBlockedByUI(pointer) {
        if (this._isInputBlockedByUI()) return true;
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

    _getNowMs() {
        return (this.time && typeof this.time.now === 'number' && this.time.now > 0) ? this.time.now : Date.now();
    }

    _playSfx(name) {
        if (typeof window !== 'undefined' && window.audioManager && typeof window.audioManager.play === 'function') {
            window.audioManager.play(name);
        }
    }

    _shakeCamera(duration = 60, intensity = 0.005) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const acc = gs && gs.accessibility ? gs.accessibility : null;
        const enabled = acc ? (acc.cameraShakeEnabled !== false) : true;
        const reduced = Boolean(acc && acc.reducedMotion);
        if (enabled && !reduced && this.cameras && this.cameras.main && typeof this.cameras.main.shake === 'function') {
            this.cameras.main.shake(duration, intensity);
        }
    }

    _spawnDustBurst(x, y, count = 4, color = 0xd6cfc2) {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && gs.accessibility && gs.accessibility.reducedMotion) return;
        const hasParticleTex = Boolean(
            this.textures &&
            typeof this.textures.exists === 'function' &&
            this.textures.exists('platformer_particle_dust') &&
            this.add &&
            typeof this.add.image === 'function'
        );
        if (!hasParticleTex && (!this.add || typeof this.add.rectangle !== 'function')) return;
        const isSpark = Boolean(
            hasParticleTex &&
            color === 0xffe37d &&
            this.textures.exists('platformer_particle_spark')
        );
        const texKey = isSpark ? 'platformer_particle_spark' : 'platformer_particle_dust';
        for (let i = 0; i < count; i++) {
            const px = x + (i - count * 0.5) * 4;
            const py = y - 2;
            const p = hasParticleTex
                ? this.add.image(px, py, texKey)
                : this.add.rectangle(px, py, 4, 4, color);
            if (hasParticleTex && color !== 0xd6cfc2 && color !== 0xffe37d && typeof p.setTint === 'function') {
                p.setTint(color);
            }
            p.setDepth(15);
            if (this.tweens && typeof this.tweens.add === 'function') {
                this.tweens.add({
                    targets: p,
                    x: p.x + (i % 2 === 0 ? -10 : 10),
                    y: p.y - 8 - i * 2,
                    alpha: 0,
                    duration: 240,
                    onComplete: () => { if (p && typeof p.destroy === 'function') p.destroy(); }
                });
            } else if (typeof p.destroy === 'function') {
                p.destroy();
            }
        }
    }

    requestJump() {
        if (!this.player || !this.player.active || this.isDead || this._isExiting) return false;
        this._jumpBufferMs = this.jumpBufferMs;
        if (this._coyoteTimerMs > 0 || this._isClimbing) {
            return this._executeJump(null, this.jumpVelocity, false);
        }
        return true; // Buffered for landing within jumpBufferMs
    }

    triggerManualJump() {
        if (this.navManager && typeof this.navManager.triggerManualJump === 'function') {
            return this.navManager.triggerManualJump();
        }
        return this.requestJump();
    }

    executeAutoJump(vx, vy = this.jumpVelocity) {
        return this._executeJump(vx, vy, true);
    }

    _executeJump(vxOverride = null, vyOverride = this.jumpVelocity, isAuto = false) {
        if (!this.player || !this.player.body || this.isDead) return false;
        if (this._isClimbing) {
            this.dismountLadder(false);
        }
        this._coyoteTimerMs = 0;
        this._jumpBufferMs = 0;
        this._isAutoJumping = Boolean(isAuto);
        this.player.body.setAllowGravity(true);
        if (typeof vxOverride === 'number' && Number.isFinite(vxOverride)) {
            this.player.body.setVelocityX(vxOverride);
            if (Math.abs(vxOverride) > 2) {
                this._facing = vxOverride >= 0 ? 1 : -1;
                if (typeof this.player.setFlipX === 'function') this.player.setFlipX(this._facing < 0);
            }
        }
        this.player.body.setVelocityY(vyOverride);
        this._playSfx('jump');
        this._spawnDustBurst(this.player.x, this.player.y, 4, 0xd6cfc2);
        return true;
    }

    attachToLadder(ladder, descendFromTop = false) {
        if (!ladder || !this.player || !this.player.body) return false;
        this._isClimbing = true;
        this._activeLadder = ladder;
        this.player._isClimbing = true;
        if (descendFromTop || this.player.y <= ladder.topY + 12) {
            this.player._wantsDescendLadder = true;
            this.player.y = Math.max(this.player.y, ladder.topY + 14);
        }
        this.player.x = ladder.x;
        this.player.body.setAllowGravity(false);
        this.player.body.setVelocity(0, 0);
        return true;
    }

    dismountLadder(snapToTop = false, ladderOverride = null) {
        const lad = ladderOverride || this._activeLadder;
        if (snapToTop && lad && this.player) {
            this.player.y = lad.topY;
        }
        this._isClimbing = false;
        this._activeLadder = null;
        if (this.player) {
            this.player._isClimbing = false;
            this.player._wantsDescendLadder = false;
            if (this.player.body) {
                this.player.body.setAllowGravity(true);
                if (snapToTop) this.player.body.setVelocityY(0);
            }
        }
    }

    _findClimbingLadder() {
        if (!this.player || !Array.isArray(this.ladders)) return null;
        for (let i = 0; i < this.ladders.length; i++) {
            const lad = this.ladders[i];
            if (lad && typeof lad.canClimb === 'function' && lad.canClimb(this.player)) {
                return lad;
            }
        }
        return null;
    }

    // =========================================================================
    // COMBAT TEMPS RÉEL & COMPÉTENCES EN VUE LATÉRALE
    // =========================================================================

    selectCombatTarget(target) {
        this.selectedTarget = target || null;
        if (this.events && typeof this.events.emit === 'function') {
            this.events.emit('TargetSelected', this.selectedTarget);
        }
    }

    performAttack(dirX = null) {
        if (!this.player || !this.player.active || this.isDead || this._isDodging || !this._canAttack) {
            return false;
        }
        const now = this._getNowMs();
        if (typeof dirX === 'number' && dirX !== 0) {
            this._facing = dirX >= 0 ? 1 : -1;
            if (typeof this.player.setFlipX === 'function') this.player.setFlipX(this._facing < 0);
        }

        if (now - this._lastAttackEndAt <= 750) {
            this._comboStep = (this._comboStep + 1) % 3;
        } else {
            this._comboStep = 0;
        }
        this._attackDamageMultiplier = this._comboStep === 2 ? 1.4 : (this._comboStep === 1 ? 1.15 : 1.0);
        this._isHeavySwing = this._comboStep === 2;
        this._isAttacking = true;
        this._canAttack = false;
        this._attackUntilMs = now + 170;
        this._attackCooldownUntilMs = now + 360;
        this._lastAttackEndAt = this._attackUntilMs;
        this._swingHitEnemies.clear();

        if (this.weaponHitbox && this.weaponHitbox.body) {
            this.weaponHitbox.x = this.player.x + this._facing * 36;
            this.weaponHitbox.y = this.player.y - 26;
            this.weaponHitbox.body.setEnable(true);
        }

        // Vérification directe immédiate contre ennemis & leviers à portée
        this._resolveMeleeHitsImmediate();

        if (this.anims && this.anims.exists('plat-attack') && this.player.anims) {
            this.player.anims.play('plat-attack', true);
        }
        this._playSfx('attack');
        this._startSkillCooldown('slash', 360);
        return true;
    }

    _resolveMeleeHitsImmediate() {
        const hbX = this.player.x + this._facing * 36;
        const hbY = this.player.y - 26;
        (this.enemiesList || []).forEach(enemy => {
            if (!enemy || enemy.isDead || !enemy.sprite || !enemy.sprite.active) return;
            const b = enemy.getBounds();
            const ex = (b.left + b.right) * 0.5;
            const ey = (b.top + b.bottom) * 0.5;
            if (Math.abs(ex - hbX) <= 44 && Math.abs(ey - hbY) <= 40) {
                this._applyHitToEnemy(enemy);
            }
        });
        // Permet aussi d'actionner un levier d'un coup d'épée
        (this.levers || []).forEach(lv => {
            if (!lv || lv.activated) return;
            if (Math.abs(lv.x - hbX) <= 42 && Math.abs((lv.y - 20) - hbY) <= 42) {
                lv.activate(this);
            }
        });
    }

    _onWeaponHitEnemy(weaponBox, enemySprite) {
        const enemy = enemySprite && enemySprite._platformerEnemy;
        if (enemy) {
            this._applyHitToEnemy(enemy);
        }
    }

    _applyHitToEnemy(enemy) {
        if (!enemy || enemy.isDead || this._swingHitEnemies.has(enemy)) return false;
        this._swingHitEnemies.add(enemy);
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const baseDmg = (gs && typeof gs.getEffectiveDamage === 'function')
            ? gs.getEffectiveDamage()
            : ((gs && gs.player && gs.player.damage) || 20);
        const dmg = Math.max(1, Math.round(baseDmg * (this._attackDamageMultiplier || 1)));
        const hitOk = enemy.takeDamage(dmg, {
            heavy: this._isHeavySwing,
            dirX: this._facing,
            hitstopMs: this._isHeavySwing ? 64 : 42
        });
        if (hitOk) {
            this._shakeCamera(this._isHeavySwing ? 90 : 50, this._isHeavySwing ? 0.008 : 0.004);
            this._playSfx(this._isHeavySwing ? 'heavy_hit' : 'hit');
            this._spawnDustBurst(enemy.x, enemy.y - 24, 5, 0xffe37d);
            if (this.events) this.events.emit('HudDirty');
        }
        return hitOk;
    }

    performDodge(dirX = null) {
        if (!this.player || !this.player.active || this.isDead || this._isDodging || !this._canDodge) return false;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const cost = (gs && typeof gs.hasSkill === 'function' && gs.hasSkill('light_step'))
            ? Math.max(8, this.dodgeCost - 8)
            : this.dodgeCost;
        if ((this.player.stamina || 0) < cost) {
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show('Endurance insuffisante pour esquiver.', 'warn', 1400);
            }
            return false;
        }

        if (this.navManager) this.navManager.cancelAutoAction('dodge');
        if (this._isClimbing) this.dismountLadder(false);
        this._isAttacking = false;
        if (this.weaponHitbox && this.weaponHitbox.body) this.weaponHitbox.body.setEnable(false);

        const dir = (typeof dirX === 'number' && dirX !== 0) ? Math.sign(dirX) : this._facing;
        this._dodgeDir = dir;
        this._facing = dir;
        if (typeof this.player.setFlipX === 'function') this.player.setFlipX(dir < 0);

        this.player.stamina = Math.max(0, (this.player.stamina || 0) - cost);
        if (this.player.stamina <= 0.5) this._staminaExhausted = true;
        if (gs && gs.player) gs.player.stamina = Math.round(this.player.stamina);

        const now = this._getNowMs();
        this._isDodging = true;
        this._canDodge = false;
        this._isInvulnerable = true;
        this._dodgeUntilMs = now + this.dodgeDurationMs;
        this._dodgeCooldownUntilMs = now + this.dodgeCooldownMs;
        this._invulnUntilMs = Math.max(this._invulnUntilMs, this._dodgeUntilMs);

        if (this.player.body) {
            this.player.body.setVelocityX(dir * this.dodgeSpeed);
            this.player.body.setVelocityY(0);
        }
        if (typeof this.player.setAlpha === 'function') this.player.setAlpha(0.75);
        if (this.anims && this.anims.exists('plat-dodge') && this.player.anims) {
            this.player.anims.play('plat-dodge', true);
        }
        this._playSfx('dodge');
        this._spawnDustBurst(this.player.x, this.player.y, 4, 0xd6cfc2);
        this._startSkillCooldown('dodge', this.dodgeCooldownMs);
        if (this.events) this.events.emit('HudDirty');
        return true;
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

        if (skillId === 'heal') {
            const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
            if (hud && typeof hud._tryUseBestHeal === 'function') {
                return hud._tryUseBestHeal();
            }
            return false;
        }

        if (this.activeTargetingSkill && this.activeTargetingSkill.id === skillId) {
            this.cancelSkillTargeting(true);
            return false;
        }

        const cd = this.getSkillCooldownState(skillId);
        if (cd.remainingMs > 0) {
            this._playSfx('hit');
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
            this._playSfx('hit');
            if (typeof window !== 'undefined' && window.notificationManager) {
                window.notificationManager.show(`PM insuffisants pour ${cfg.name} (${mpCost} PM requis).`, 'error', 1500);
            }
            return false;
        }

        if (skillId === 'slash') {
            this.cancelSkillTargeting(false);
            const wp = this._screenToWorld(this._lastPointerScreen || { x: 400, y: 300 });
            const dirX = wp.x >= this.player.x ? 1 : -1;
            return this.performAttack(dirX);
        }

        if (skillId === 'dodge') {
            this.cancelSkillTargeting(false);
            const wp = this._screenToWorld(this._lastPointerScreen || { x: 400, y: 300 });
            return this.performDodge(wp.x >= this.player.x ? 1 : -1);
        }

        if (skillId === 'whirlwind') {
            this.cancelSkillTargeting(false);
            if (gs && gs.player) {
                gs.player.mp = Math.max(0, (gs.player.mp || 0) - mpCost);
                this.player.mp = gs.player.mp;
            }
            this._startSkillCooldown('whirlwind', cfg.cooldownMs || 4000);
            const hasWide = Boolean(gs && typeof gs.hasSkill === 'function' && gs.hasSkill('whirlwind_wide'));
            const radius = (cfg.radius || 92) + (hasWide ? 28 : 0);
            const mult = (cfg.damageMult || 1.45) + (hasWide ? 0.15 : 0);
            const baseDmg = (gs && typeof gs.getEffectiveDamage === 'function') ? gs.getEffectiveDamage() : 20;
            const dmg = Math.max(1, Math.round(baseDmg * mult));

            this._playSfx('heavy_hit');
            this._shakeCamera(110, 0.008);
            this._spawnSkillRingVfx(this.player.x, this.player.y - 24, radius, 0xffe37d);

            let hits = 0;
            (this.enemiesList || []).forEach(e => {
                if (!e || e.isDead || !e.sprite || !e.sprite.active) return;
                const d = Math.hypot(e.x - this.player.x, (e.y - 20) - (this.player.y - 24));
                if (d <= radius) {
                    const dirX = e.x >= this.player.x ? 1 : -1;
                    e.isFlashing = false;
                    e.takeDamage(dmg, { heavy: true, dirX, hitstopMs: 55 });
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
                window.notificationManager.show('Onde Runique : Clic G pour lancer, Clic D pour annuler.', 'info', 1800);
            }
            return true;
        }

        return false;
    }

    _renderSkillTargetingPreview(worldX, worldY) {
        if (!this._aoePreviewGraphics || !this.activeTargetingSkill || !this.player) return;
        const sk = this.activeTargetingSkill;
        const px = this.player.x;
        const py = this.player.y - 24;
        const dx = worldX - px;
        const dy = worldY - py;
        const dist = Math.hypot(dx, dy);
        const inRange = dist <= sk.range;
        const tx = inRange ? worldX : (px + (dx / (dist || 1)) * sk.range);
        const ty = inRange ? worldY : (py + (dy / (dist || 1)) * sk.range);

        this._aoePreviewGraphics.clear();
        this._aoePreviewGraphics.lineStyle(1, 0xd4a438, 0.55);
        this._aoePreviewGraphics.strokeCircle(Math.round(px), Math.round(py), sk.range);
        const col = inRange ? 0x8be3f7 : 0xffb74d;
        this._aoePreviewGraphics.fillStyle(col, 0.22);
        this._aoePreviewGraphics.fillCircle(Math.round(tx), Math.round(ty), sk.radius);
        this._aoePreviewGraphics.lineStyle(2, col, 0.92);
        this._aoePreviewGraphics.strokeCircle(Math.round(tx), Math.round(ty), sk.radius);
    }

    confirmSkillTargeting(worldX, worldY) {
        const sk = this.activeTargetingSkill;
        if (!sk || !this.player || !this.player.active) return false;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (sk.mpCost > 0 && gs && gs.player && (gs.player.mp || 0) < sk.mpCost) {
            this.cancelSkillTargeting(false);
            return false;
        }
        const px = this.player.x;
        const py = this.player.y - 24;
        const dx = worldX - px;
        const dy = worldY - py;
        const dist = Math.hypot(dx, dy);
        const tx = dist <= sk.range ? worldX : (px + (dx / (dist || 1)) * sk.range);
        const ty = dist <= sk.range ? worldY : (py + (dy / (dist || 1)) * sk.range);

        if (gs && gs.player) {
            gs.player.mp = Math.max(0, (gs.player.mp || 0) - (sk.mpCost || 0));
            this.player.mp = gs.player.mp;
        }
        this._startSkillCooldown(sk.id, sk.cooldownMs || 6000);
        this._facing = tx >= px ? 1 : -1;
        if (typeof this.player.setFlipX === 'function') this.player.setFlipX(this._facing < 0);
        this._playSfx('magic');
        this._shakeCamera(110, 0.009);
        this._spawnSkillRingVfx(tx, ty, sk.radius, 0x8be3f7);

        const baseDmg = (gs && typeof gs.getEffectiveDamage === 'function') ? gs.getEffectiveDamage() : 20;
        const dmg = Math.max(1, Math.round(baseDmg * (sk.damageMult || 1.7)));
        (this.enemiesList || []).forEach(e => {
            if (!e || e.isDead || !e.sprite || !e.sprite.active) return;
            const d = Math.hypot(e.x - tx, (e.y - 20) - ty);
            if (d <= sk.radius + 18) {
                e.isFlashing = false;
                e.takeDamage(dmg, { heavy: true, dirX: e.x >= tx ? 1 : -1, hitstopMs: 60 });
            }
        });

        this.cancelSkillTargeting(false);
        if (this.events) this.events.emit('HudDirty');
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
        if (!this.add || typeof this.add.graphics !== 'function') return;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const reduced = Boolean(gs && gs.accessibility && gs.accessibility.reducedMotion);
        const ring = this.add.graphics().setDepth(8940);
        ring.fillStyle(color, 0.28);
        ring.fillCircle(Math.round(x), Math.round(y), radius);
        ring.lineStyle(3, color, 0.95);
        ring.strokeCircle(Math.round(x), Math.round(y), radius);
        if (!reduced && this.tweens && typeof this.tweens.add === 'function') {
            this.tweens.add({
                targets: ring,
                alpha: 0,
                duration: 300,
                onComplete: () => { if (ring && typeof ring.destroy === 'function') ring.destroy(); }
            });
        } else if (typeof ring.destroy === 'function') {
            ring.destroy();
        }
    }

    // =========================================================================
    // INTERACTIONS, DÉGÂTS, CHUTES & RÉAPPARITION AU POINT DE CONTRÔLE
    // =========================================================================

    activateComponent(comp) {
        if (!comp) return false;
        if (comp.isExitPortal || comp === this.exitPortal) {
            return this.exitToWorld();
        }
        if (typeof comp.activate === 'function') {
            const res = comp.activate(this, this.player);
            if (this.events) {
                this.events.emit('QuestUpdated');
                this.events.emit('HudDirty');
            }
            return res;
        }
        if (typeof comp.open === 'function') {
            const res = comp.open(this);
            if (this.events) {
                this.events.emit('InventoryUpdated');
                this.events.emit('HudDirty');
            }
            return res;
        }
        return false;
    }

    triggerContextInteraction() {
        if (!this.player || !this.player.active || this.isDead || this._isExiting) return false;
        const px = this.player.x;
        const py = this.player.y;

        if (this.exitPortal && Math.hypot(this.exitPortal.x - px, this.exitPortal.y - py) <= 76) {
            return this.exitToWorld();
        }
        for (let i = 0; i < (this.levers || []).length; i++) {
            const lv = this.levers[i];
            if (lv && !lv.activated && Math.hypot(lv.x - px, lv.y - py) <= 68) {
                return this.activateComponent(lv);
            }
        }
        for (let i = 0; i < (this.chests || []).length; i++) {
            const ch = this.chests[i];
            if (ch && !ch.opened && Math.hypot(ch.x - px, ch.y - py) <= 68) {
                return this.activateComponent(ch);
            }
        }
        for (let i = 0; i < (this.checkpoints || []).length; i++) {
            const cp = this.checkpoints[i];
            if (cp && Math.hypot(cp.x - px, cp.y - py) <= 68) {
                return this.activateComponent(cp);
            }
        }
        return false;
    }

    _onEnemyContact(player, enemySprite) {
        const enemy = enemySprite && enemySprite._platformerEnemy;
        if (!enemy || enemy.isDead) return;
        this.damagePlayer(enemy.damage || 10, enemy.x, enemy.y, { source: 'enemy' });
    }

    _onProjectileHitPlayer(player, proj) {
        if (!proj || !proj.active) return;
        const dmg = typeof proj._damage === 'number' ? proj._damage : 12;
        const px = proj.x;
        const py = proj.y;
        if (typeof proj.destroy === 'function') proj.destroy();
        this.damagePlayer(dmg, px, py, { source: 'projectile' });
    }

    _onHazardOverlap(player, hazardZone) {
        const hz = hazardZone && hazardZone._platformerHazard;
        if (hz && typeof hz.applyToPlayer === 'function') {
            hz.applyToPlayer(this.player, this);
        }
    }

    _onCheckpointOverlap(player, cpSprite) {
        const cp = cpSprite && cpSprite._platformerCheckpoint;
        if (cp && typeof cp.activate === 'function') {
            cp.activate(this, this.player);
        }
    }

    damagePlayer(amount, sourceX = null, sourceY = null, opts = {}) {
        if (!this.player || !this.player.active || this.isDead || this._isInvulnerable || this._isDodging || this._isExiting) {
            return false;
        }
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const effDef = (gs && typeof gs.getEffectiveDefense === 'function') ? gs.getEffectiveDefense() : 0;
        const raw = Math.max(0, Number(amount) || 0);
        const dmg = raw > 0 ? Math.max(1, raw - effDef) : 0;

        const curHp = (gs && gs.player && typeof gs.player.hp === 'number') ? gs.player.hp : (this.player.hp || 100);
        const nextHp = Math.max(0, curHp - dmg);
        if (gs && gs.player) gs.player.hp = nextHp;
        this.player.hp = nextHp;

        const now = this._getNowMs();
        this._isInvulnerable = true;
        this._invulnUntilMs = now + 750;
        this._hurtTintUntilMs = now + 220;
        this._hurtAnimUntilMs = now + 220;
        if (typeof this.player.setTint === 'function') this.player.setTint(0xff4444);
        if (this.anims && this.anims.exists('plat-hurt') && this.player.anims) {
            this.player.anims.play('plat-hurt', true);
        }

        this._playSfx(opts.source === 'hazard' ? 'trap' : 'hurt');
        this._shakeCamera(110, 0.01);

        if (this.player.body) {
            const kbDir = (typeof sourceX === 'number' && sourceX !== this.player.x)
                ? Math.sign(this.player.x - sourceX)
                : -this._facing;
            this.player.body.setVelocityX(kbDir * 170);
            if (opts.upwardKnockback) {
                this.player.body.setVelocityY(-260);
            }
            this._knockbackUntilMs = now + 150;
        }

        if (this.events) this.events.emit('HudDirty');

        if (nextHp <= 0) {
            this._triggerPlayerDefeat();
        }
        return true;
    }

    handlePitFall(hazard = null) {
        if (this.isDead || this._isRespawning || this._isExiting) return false;
        this._isRespawning = true;
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        const curHp = (gs && gs.player && typeof gs.player.hp === 'number')
            ? gs.player.hp
            : (this.player ? this.player.hp : 100);
        const penalty = this.pitPenaltyHp || 15;
        const nextHp = (curHp > penalty) ? Math.max(penalty, curHp - penalty) : 0;

        if (gs && gs.player) gs.player.hp = nextHp;
        if (this.player) this.player.hp = nextHp;
        this._playSfx('trap');
        this._shakeCamera(120, 0.01);
        if (this.events) this.events.emit('HudDirty');

        if (nextHp <= 0) {
            this._isRespawning = false;
            this._triggerPlayerDefeat();
            return true;
        }

        this._respawnAtCheckpoint(true);
        this._isRespawning = false;
        return true;
    }

    _respawnAtCheckpoint(briefInvuln = true) {
        if (!this.player) return;
        const cp = this.activeCheckpoint || (this.mapData && this.mapData.initialCheckpoint) || { x: 160, y: 384 };
        if (this.navManager && typeof this.navManager.cancelAutoAction === 'function') {
            this.navManager.cancelAutoAction('respawn');
        }
        this.dismountLadder(false);
        this._isDodging = false;
        this._isAttacking = false;
        this._isAutoJumping = false;
        if (this.weaponHitbox && this.weaponHitbox.body) this.weaponHitbox.body.setEnable(false);

        this.player.setPosition(cp.x, cp.y);
        if (this.player.body) {
            if (typeof this.player.body.reset === 'function') {
                this.player.body.reset(cp.x, cp.y);
            }
            this.player.body.setVelocity(0, 0);
            this.player.body.setAllowGravity(true);
            this.player._prevBodyBottom = this.player.body.bottom;
        }
        this.player.active = true;
        if (typeof this.player.clearTint === 'function') this.player.clearTint();

        if (briefInvuln) {
            const now = this._getNowMs();
            this._isInvulnerable = true;
            this._invulnUntilMs = now + 1000;
            if (typeof this.player.setAlpha === 'function') this.player.setAlpha(0.65);
        } else if (typeof this.player.setAlpha === 'function') {
            this.player.setAlpha(1);
        }

        if (this.events) {
            this.events.emit('HudDirty');
            this.events.emit('DiscoveryBanner', `Réapparition : ${cp.name || 'Point sûr'}`, '#ffe37d');
        }
    }

    _triggerPlayerDefeat() {
        if (this.isDead) return;
        this.isDead = true;
        if (this.navManager) this.navManager.cancelAutoAction('death');
        this.cancelSkillTargeting(false);
        this.dismountLadder(false);
        this._isDodging = false;
        this._isAttacking = false;
        if (this.player) {
            if (this.player.body) this.player.body.setVelocity(0, 0);
            if (this.anims && this.anims.exists('plat-death') && this.player.anims) {
                this.player.anims.play('plat-death', true);
            }
            if (typeof this.player.setTint === 'function') this.player.setTint(0xff0000);
            this.player.active = false;
        }
        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce("Défaite dans les profondeurs ! Réapparaissez au point sûr.");
        }
        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (hud && typeof hud.showDefeatModal === 'function') {
            this.events.emit('PlayerDefeated');
        } else if (this.time && typeof this.time.delayedCall === 'function') {
            this.time.delayedCall(1200, () => this._respawnPlayerSafely());
        } else {
            this._respawnPlayerSafely();
        }
    }

    _respawnPlayerSafely() {
        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && gs.player) {
            gs.player.hp = Math.max(1, gs.player.maxHp || 100);
            gs.player.mp = Math.max(0, gs.player.maxMp || 50);
            gs.player.stamina = Math.max(0, gs.player.maxStamina || 100);
            if (typeof gs.save === 'function') gs.save();
        }
        this.isDead = false;
        this._isRespawning = false;
        if (this.player && gs && gs.player) {
            this.player.hp = gs.player.hp;
            this.player.mp = gs.player.mp;
            this.player.stamina = gs.player.stamina;
        }
        this._isInvulnerable = false;
        this._invulnUntilMs = 0;
        this._respawnAtCheckpoint(false);
        if (this.events) {
            this.events.emit('HudDirty');
            this.events.emit('DiscoveryBanner', 'PV restaurés au point sûr !', '#8ae645');
        }
    }

    // =========================================================================
    // BOUCLE DE MISE À JOUR (PHYSIQUE, GAME FEEL, CAMÉRA & COMPOSANTS)
    // =========================================================================

    update(time, delta = 16) {
        if (this._isExiting) return;
        const dtMs = Math.max(1, Math.min(50, typeof delta === 'number' && Number.isFinite(delta) ? delta : 16));
        const dtSec = dtMs / 1000;
        const now = (typeof time === 'number' && time > 0) ? time : this._getNowMs();

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs && gs.player && gs.player.hp <= 0 && !this.isDead) {
            this._triggerPlayerDefeat();
            return;
        }
        if (this.isDead || !this.player || !this.player.active) return;

        // Pause physique stricte si une modale / menu / dialogue est ouvert
        const modalPaused = this._isInputBlockedByUI();
        if (modalPaused) {
            if (!this._wasPausedByModal && this.physics && typeof this.physics.pause === 'function') {
                this.physics.pause();
                this._wasPausedByModal = true;
            }
            return;
        } else if (this._wasPausedByModal) {
            if (this.physics && typeof this.physics.resume === 'function') {
                this.physics.resume();
            }
            this._wasPausedByModal = false;
        }

        const im = (typeof window !== 'undefined' && window.inputManager) ? window.inputManager : null;
        if (im && typeof im.update === 'function') {
            im.update(now);
        }

        // 1. Mise à jour des plateformes mobiles & transport fluide du joueur
        for (let i = 0; i < (this.movingPlatforms || []).length; i++) {
            const mp = this.movingPlatforms[i];
            if (mp) {
                mp.update(now, dtMs);
                mp.carryPlayer(this.player);
            }
        }

        // 2. États temporaires (invulnérabilité, teinte, attaque, esquive)
        if (this._hurtTintUntilMs > 0 && now >= this._hurtTintUntilMs) {
            this._hurtTintUntilMs = 0;
            if (typeof this.player.clearTint === 'function') this.player.clearTint();
        }
        if (this._isInvulnerable && !this._isDodging && now >= this._invulnUntilMs) {
            this._isInvulnerable = false;
            if (typeof this.player.setAlpha === 'function') this.player.setAlpha(1);
        }
        if (this._isAttacking && now >= this._attackUntilMs) {
            this._isAttacking = false;
            if (this.weaponHitbox && this.weaponHitbox.body) this.weaponHitbox.body.setEnable(false);
        }
        if (!this._canAttack && now >= this._attackCooldownUntilMs) {
            this._canAttack = true;
        }
        if (this._isDodging && now >= this._dodgeUntilMs) {
            this._isDodging = false;
            if (typeof this.player.setAlpha === 'function') this.player.setAlpha(1);
            if (now >= this._invulnUntilMs) this._isInvulnerable = false;
        }
        if (!this._canDodge && now >= this._dodgeCooldownUntilMs) {
            this._canDodge = true;
        }

        // 3. Détection sol + Coyote time + Atterrissage
        const body = this.player.body;
        const onMovingPlat = (this.movingPlatforms || []).some(mp => mp && mp.isPlayerStandingOn(this.player));
        const onGround = Boolean((body && (body.onFloor() || body.blocked.down)) || onMovingPlat);

        if (onGround && !this._isClimbing) {
            this._coyoteTimerMs = this.coyoteTimeMs;
            if (!this._wasOnGround && this._prevVy > 90) {
                this._playSfx('land');
                this._spawnDustBurst(this.player.x, this.player.y, 4, 0xd6cfc2);
                this._landAnimUntilMs = now + 110;
            }
            this._isAutoJumping = false;
        } else {
            this._coyoteTimerMs = Math.max(0, this._coyoteTimerMs - dtMs);
        }
        this._wasOnGround = onGround;

        // 4. Lecture entrées Clavier / Manette
        const k = this._keys || {};
        const justDownFn = (typeof Phaser !== 'undefined' && Phaser.Input && Phaser.Input.Keyboard && Phaser.Input.Keyboard.JustDown)
            ? Phaser.Input.Keyboard.JustDown
            : (obj) => Boolean(obj && obj.isJustDown);

        const manualLeft = Boolean((k.left && k.left.isDown) || (k.q && k.q.isDown) || (k.a && k.a.isDown));
        const manualRight = Boolean((k.right && k.right.isDown) || (k.d && k.d.isDown));
        const manualUp = Boolean((k.up && k.up.isDown) || (k.z && k.z.isDown) || (k.w && k.w.isDown));
        const manualDown = Boolean((k.down && k.down.isDown) || (k.s && k.s.isDown));

        let imMoveX = 0;
        let imMoveY = 0;
        if (im && typeof im.getMovementVector === 'function') {
            const mv = im.getMovementVector();
            if (mv && mv.magnitude > 0) {
                imMoveX = mv.x;
                imMoveY = mv.y;
            }
        }
        const rawManualX = (manualRight ? 1 : 0) - (manualLeft ? 1 : 0) || imMoveX;
        const rawManualY = (manualDown ? 1 : 0) - (manualUp ? 1 : 0) || imMoveY;

        const jumpJustPressed = Boolean(
            justDownFn(k.space) || justDownFn(k.up) || justDownFn(k.w) || justDownFn(k.z) ||
            (im && typeof im.justDown === 'function' && im.justDown('CONFIRM'))
        );
        const jumpHeld = Boolean(
            (k.space && k.space.isDown) || (k.up && k.up.isDown) || (k.w && k.w.isDown) || (k.z && k.z.isDown) ||
            (im && typeof im.isDown === 'function' && im.isDown('CONFIRM'))
        );

        const attackJustPressed = Boolean(im && im.inputMode === 'gamepad' && typeof im.justDown === 'function' && im.justDown('ATTACK'));
        const dodgeJustPressed = Boolean(
            justDownFn(k.ctrl) || justDownFn(k.v) ||
            (im && typeof im.justDown === 'function' && im.justDown('DODGE'))
        );

        if (Math.abs(rawManualX) > 0.1 || Math.abs(rawManualY) > 0.1) {
            if (this.navManager && this.navManager.activePlan) {
                this.navManager.cancelAutoAction('manual_move');
            }
        }
        if (jumpJustPressed && !this._isClimbing) {
            this.triggerManualJump();
        }
        if (dodgeJustPressed) {
            this.performDodge(rawManualX !== 0 ? Math.sign(rawManualX) : this._facing);
        }
        if (attackJustPressed) {
            this.performAttack(this._facing);
        }
        if (im && typeof im.justDown === 'function' && im.justDown('INTERACT')) {
            this.triggerContextInteraction();
        }

        // 5. Mise à jour navigation souris (PlatformerNavManager)
        if (this.navManager && typeof this.navManager.update === 'function') {
            this.navManager.update(now, dtMs);
        }
        const autoCtrl = (this.navManager && typeof this.navManager.getAutoControls === 'function')
            ? this.navManager.getAutoControls()
            : { moveX: 0, climbY: 0, hasPlan: false };

        const moveX = Math.abs(rawManualX) > 0.05 ? rawManualX : autoCtrl.moveX;
        const climbY = Math.abs(rawManualY) > 0.05 ? rawManualY : autoCtrl.climbY;

        // 6. Escalade d'échelle
        const climbLadder = this._findClimbingLadder();
        if (!this._isClimbing && climbLadder && Math.abs(climbY) > 0.2 && !this._isDodging) {
            const atTopWantDown = climbY > 0 && Math.abs(this.player.y - climbLadder.topY) <= 18;
            const atBottomWantUp = climbY < 0 && this.player.y >= climbLadder.topY + 6;
            const onLadderMid = this.player.y > climbLadder.topY + 4 && this.player.y < climbLadder.bottomY - 4;
            if (atTopWantDown || atBottomWantUp || onLadderMid) {
                if (atTopWantDown) {
                    this.player._wantsDescendLadder = true;
                    this.player.y = Math.max(this.player.y, climbLadder.topY + 14);
                }
                this.attachToLadder(climbLadder);
            }
        }

        if (this._isClimbing && this._activeLadder && body) {
            const lad = this._activeLadder;
            this.player.x = lad.x;
            body.setAllowGravity(false);
            body.setVelocityX(0);
            body.setVelocityY(climbY * this.climbSpeed);

            if (justDownFn(k.space)) {
                this.requestJump();
            } else if (climbY < 0 && this.player.y <= lad.topY + 2) {
                this.dismountLadder(true, lad);
            } else if (climbY > 0 && (this.player.y >= lad.bottomY - 2 || (onGround && this.player.y > lad.topY + 28))) {
                if (this.player.y >= lad.bottomY - 2) {
                    this.player.y = lad.bottomY;
                }
                this.dismountLadder(false, lad);
            } else if (Math.abs(rawManualX) > 0.45 && Math.abs(climbY) < 0.2) {
                this.dismountLadder(false, lad);
            }
        } else if (body && !this._isDodging && now >= this._knockbackUntilMs) {
            // 7. Accélération / décélération horizontale maîtrisée (sol & air)
            const wantsSprint = Boolean((k.shift && k.shift.isDown) || (im && typeof im.isDown === 'function' && im.isDown('SPRINT')));
            const canSprint = !this._staminaExhausted && (this.player.stamina || 0) > 1;
            const targetMaxVx = (wantsSprint && canSprint) ? this.sprintSpeed : this.moveSpeed;

            if (Math.abs(moveX) > 0.05) {
                this._facing = moveX >= 0 ? 1 : -1;
                if (typeof this.player.setFlipX === 'function') this.player.setFlipX(this._facing < 0);
                const accel = onGround ? this.groundAccel : this.airAccel;
                const desiredVx = Math.max(-1, Math.min(1, moveX)) * targetMaxVx;
                const dv = desiredVx - body.velocity.x;
                const step = accel * dtSec;
                body.setVelocityX(Math.abs(dv) <= step ? desiredVx : body.velocity.x + Math.sign(dv) * step);
            } else if (!this._isAutoJumping) {
                const decel = onGround ? this.groundDecel : this.airDecel;
                const step = decel * dtSec;
                if (Math.abs(body.velocity.x) <= step) {
                    body.setVelocityX(0);
                } else {
                    body.setVelocityX(body.velocity.x - Math.sign(body.velocity.x) * step);
                }
            }

            // 8. Jump buffer & hauteur de saut variable
            if (this._jumpBufferMs > 0) {
                this._jumpBufferMs = Math.max(0, this._jumpBufferMs - dtMs);
                if (this._coyoteTimerMs > 0) {
                    this._executeJump(null, this.jumpVelocity, false);
                }
            }
            if (!jumpHeld && !this._isAutoJumping && body.velocity.y < -40) {
                body.setVelocityY(body.velocity.y * this.jumpCutMultiplier);
            }

            // 9. Ledge-snap assisté (assistance aux sauts)
            this._applyLedgeSnapAssist(moveX);

            // Endurance sprint
            if (wantsSprint && canSprint && Math.abs(moveX) > 0.1 && onGround) {
                this.player.stamina = Math.max(0, (this.player.stamina || 0) - 22 * dtSec);
                if (this.player.stamina <= 0.5) this._staminaExhausted = true;
            } else {
                this.player.stamina = Math.min(this.player.maxStamina || 100, (this.player.stamina || 0) + 24 * dtSec);
                if (this._staminaExhausted && this.player.stamina >= 16) this._staminaExhausted = false;
            }
            if (gs && gs.player) gs.player.stamina = Math.round(this.player.stamina);
        }

        // 10. Maintien hitbox d'arme si attaque active
        if (this._isAttacking && this.weaponHitbox) {
            this.weaponHitbox.x = this.player.x + this._facing * 36;
            this.weaponHitbox.y = this.player.y - 26;
        }

        // 11. Régénération douce PM (+2 PM/s)
        if (gs && gs.player && gs.player.mp < (gs.player.maxMp || 50)) {
            this._mpRegenAccumMs += dtMs;
            if (this._mpRegenAccumMs >= 500) {
                this._mpRegenAccumMs -= 500;
                gs.player.mp = Math.min(gs.player.maxMp || 50, (gs.player.mp || 0) + 1);
                this.player.mp = gs.player.mp;
            }
        }

        // 12. Composants & ennemis
        (this.hazards || []).forEach(h => { if (h) h.update(now, dtMs); });
        (this.checkpoints || []).forEach(cp => { if (cp && typeof cp.update === 'function') cp.update(now, dtMs); });
        (this.enemiesList || []).forEach(e => { if (e && !e.isDead) e.update(now, dtMs); });

        // 13. Chute dans un gouffre (pitKillY)
        const pitKillY = (this.mapData && this.mapData.pitKillY) || 760;
        if (this.player.y > pitKillY) {
            this.handlePitFall(null);
            return;
        }

        // 14. Lookahead caméra & anneau cible sélectionnée
        if (this.cameras && this.cameras.main && typeof this.cameras.main.setFollowOffset === 'function') {
            const curOff = (this.cameras.main.followOffset && typeof this.cameras.main.followOffset.x === 'number')
                ? this.cameras.main.followOffset.x
                : 0;
            const targetOff = this._facing * this.cameraLookaheadPx;
            const lerped = Phaser.Math.Linear(curOff, targetOff, this.cameraLerp);
            this.cameras.main.setFollowOffset(lerped, 0);
        }

        this._updateTargetRing(now);
        if (this.activeTargetingSkill && this._lastPointerScreen) {
            const wp = this._screenToWorld(this._lastPointerScreen);
            this._renderSkillTargetingPreview(wp.x, wp.y);
        }
        this._updatePlayerAnimation(now);
        this._updateContextPrompt();

        if (body) {
            this._prevVy = body.velocity.y;
            this.player._prevBodyBottom = body.bottom;
        }

        if (im && typeof im.endFrame === 'function') {
            im.endFrame();
        }
    }

    _applyLedgeSnapAssist(moveX) {
        if (!this.player || !this.player.body || !this.navManager) return;
        const assistOn = this.navManager.isJumpAssistEnabled();
        const snapPx = assistOn ? this.ledgeSnapPx : 6;
        const body = this.player.body;
        if (body.velocity.y < -120 || Math.abs(moveX) < 0.2) return;
        if (!body.blocked.left && !body.blocked.right) return;

        const probeX = this.player.x + Math.sign(moveX) * 18;
        const surf = this.navManager.findSurfaceAtTarget(probeX, this.player.y, snapPx);
        if (surf && surf.topY < this.player.y && (this.player.y - surf.topY) <= snapPx) {
            if (!this.navManager.isSolidAt(probeX, surf.topY - 24)) {
                this.player.y = surf.topY;
                body.setVelocityY(0);
            }
        }
    }

    _updatePlayerAnimation(now = 0) {
        if (!this.player || !this.player.anims || !this.anims) return;
        if (this.isDead) {
            if (this.anims.exists('plat-death')) this.player.anims.play('plat-death', true);
            return;
        }
        if (this._hurtAnimUntilMs && now < this._hurtAnimUntilMs) {
            if (this.anims.exists('plat-hurt')) this.player.anims.play('plat-hurt', true);
            return;
        }
        if (this._isAttacking && this.anims.exists('plat-attack')) {
            return;
        }
        if (this._isDodging && this.anims.exists('plat-dodge')) {
            return;
        }
        if (this._isClimbing && this.anims.exists('plat-climb')) {
            const cVy = this.player.body ? Math.abs(this.player.body.velocity.y) : 0;
            if (cVy > 5) {
                this.player.anims.play('plat-climb', true);
            } else if (this._hasPlatformerSheet && typeof this.player.setFrame === 'function') {
                if (typeof this.player.anims.stop === 'function') this.player.anims.stop();
                this.player.setFrame(12);
            }
            return;
        }
        const vy = this.player.body ? this.player.body.velocity.y : 0;
        const vx = this.player.body ? Math.abs(this.player.body.velocity.x) : 0;
        if (!this._wasOnGround) {
            if (vy < -20 && this.anims.exists('plat-jump')) {
                this.player.anims.play('plat-jump', true);
                return;
            }
            if (vy > 20 && this.anims.exists('plat-fall')) {
                this.player.anims.play('plat-fall', true);
                return;
            }
        }
        if (this._landAnimUntilMs && now < this._landAnimUntilMs && vx <= 25 && this.anims.exists('plat-land')) {
            this.player.anims.play('plat-land', true);
            return;
        }
        if (vx > 20) {
            const key = (vx > this.moveSpeed + 15 && this.anims.exists('plat-run')) ? 'plat-run' : 'plat-walk';
            if (this.anims.exists(key)) this.player.anims.play(key, true);
        } else if (this.anims.exists('plat-idle')) {
            this.player.anims.play('plat-idle', true);
        }
    }

    _updateTargetRing(now) {
        if (this.selectedTarget && (this.selectedTarget.isDead || !this.selectedTarget.sprite || !this.selectedTarget.sprite.active)) {
            this.selectCombatTarget(null);
        }
        if (!this._targetRingGraphics || typeof this._targetRingGraphics.clear !== 'function') return;
        this._targetRingGraphics.clear();
        if (this.selectedTarget && !this.selectedTarget.isDead) {
            const pulse = 1 + Math.sin(now * 0.008) * 0.08;
            this._targetRingGraphics.lineStyle(2, 0xff5252, 0.9);
            this._targetRingGraphics.strokeEllipse(
                Math.round(this.selectedTarget.x),
                Math.round(this.selectedTarget.y),
                Math.round(40 * pulse),
                Math.round(16 * pulse)
            );
        }
    }

    _updateContextPrompt() {
        if (!this.player || !this.events) return;
        const px = this.player.x;
        const py = this.player.y;
        let prompt = '';

        if (this.exitPortal && Math.hypot(this.exitPortal.x - px, this.exitPortal.y - py) <= 76) {
            prompt = `[E / Clic] ${this.exitPortal.name}`;
        } else {
            for (let i = 0; i < (this.levers || []).length; i++) {
                const lv = this.levers[i];
                if (lv && !lv.activated && Math.hypot(lv.x - px, lv.y - py) <= 68) {
                    prompt = `[E / Clic] Actionner : ${lv.label}`;
                    break;
                }
            }
            if (!prompt) {
                for (let i = 0; i < (this.chests || []).length; i++) {
                    const ch = this.chests[i];
                    if (ch && !ch.opened && Math.hypot(ch.x - px, ch.y - py) <= 68) {
                        prompt = '[E / Clic] Ouvrir le coffre secret';
                        break;
                    }
                }
            }
        }

        if (prompt !== this._lastContextPrompt) {
            this._lastContextPrompt = prompt;
            this.events.emit('PromptUpdate', prompt);
        }
    }

    // =========================================================================
    // SORTIE VERS WORLDSPACE 2.5D & NETTOYAGE COMPLET
    // =========================================================================

    exitToWorld() {
        if (this._isExiting) return false;
        this._isExiting = true;

        if (this.navManager && typeof this.navManager.cancelAutoAction === 'function') {
            this.navManager.cancelAutoAction('exit');
        }
        if (this.player && this.player.body) {
            this.player.body.setVelocity(0, 0);
        }

        const gs = (typeof window !== 'undefined' && window.gameState) ? window.gameState : null;
        if (gs) {
            if (!gs.worldFlags || typeof gs.worldFlags !== 'object') gs.worldFlags = {};
            if (this.dungeonId === 'forgotten_depths') {
                if (typeof gs.completeQuestGoal === 'function') {
                    gs.completeQuestGoal('explore', 'depths_exit_sanctuary');
                }
                gs.worldFlags.forgotten_depths_completed = true;
            }
            if (!gs.platformerProgress || typeof gs.platformerProgress !== 'object') {
                gs.platformerProgress = { clearedDungeons: [], checkpoints: {}, bestTimesMs: {} };
            }
            if (!Array.isArray(gs.platformerProgress.clearedDungeons)) {
                gs.platformerProgress.clearedDungeons = [];
            }
            if (!gs.platformerProgress.clearedDungeons.includes(this.dungeonId)) {
                gs.platformerProgress.clearedDungeons.push(this.dungeonId);
            }
            gs.activePlatformerContext = null;
            gs.currentMap = this.returnMap;
            if (typeof gs.save === 'function') gs.save();
        }

        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (hud && typeof hud.setPlatformerMode === 'function') {
            hud.setPlatformerMode(false);
        }
        if (this.scene && typeof this.scene.stop === 'function') {
            this.scene.stop('HUDScene');
        }
        if (this.scene && typeof this.scene.start === 'function') {
            this.scene.start('WorldScene', {
                map: this.returnMap,
                spawn: Object.assign({}, this.returnSpawn),
                fromPlatformer: true
            });
        }
        return true;
    }

    _cleanupPlatformerSystems() {
        // Réinitialiser la gravité locale à 0 pour ne jamais contaminer le monde RPG 2.5D
        if (this.physics && this.physics.world) {
            if (typeof this.physics.world.setGravity === 'function') {
                this.physics.world.setGravity(0, 0);
            } else if (this.physics.world.gravity) {
                this.physics.world.gravity.x = 0;
                this.physics.world.gravity.y = 0;
            }
            if (this._wasPausedByModal && typeof this.physics.resume === 'function') {
                this.physics.resume();
            }
        }
        this._wasPausedByModal = false;

        if (this.input && this.input.keyboard && typeof this.input.keyboard.off === 'function' && this._onKeyDownE) {
            this.input.keyboard.off('keydown-E', this._onKeyDownE, this);
            this._onKeyDownE = null;
        }
        if (this.input && typeof this.input.off === 'function') {
            if (this._onPointerMove) {
                this.input.off('pointermove', this._onPointerMove, this);
                this._onPointerMove = null;
            }
            if (this._onPointerDown) {
                this.input.off('pointerdown', this._onPointerDown, this);
                this._onPointerDown = null;
            }
            if (this._onPointerUp) {
                this.input.off('pointerup', this._onPointerUp, this);
                this._onPointerUp = null;
            }
        }

        const hud = (this.scene && typeof this.scene.get === 'function') ? this.scene.get('HUDScene') : null;
        if (hud && hud.events && typeof hud.events.off === 'function' && this._hudCreateCallback) {
            hud.events.off('create', this._hudCreateCallback, this);
            this._hudCreateCallback = null;
        }

        if (this.events && typeof this.events.off === 'function' && this._cleanupBound) {
            this.events.off('shutdown', this._cleanupPlatformerSystems, this);
            this.events.off('destroy', this._cleanupPlatformerSystems, this);
            this._cleanupBound = false;
        }

        if (this.navManager && typeof this.navManager.destroy === 'function') {
            this.navManager.destroy();
        }
        this.navManager = null;

        if (this._aoePreviewGraphics && typeof this._aoePreviewGraphics.destroy === 'function') {
            this._aoePreviewGraphics.destroy();
        }
        this._aoePreviewGraphics = null;
        if (this._targetRingGraphics && typeof this._targetRingGraphics.destroy === 'function') {
            this._targetRingGraphics.destroy();
        }
        this._targetRingGraphics = null;

        [
            this.movingPlatforms,
            this.ladders,
            this.hazards,
            this.levers,
            this.doors,
            this.checkpoints,
            this.chests,
            this.enemiesList
        ].forEach(list => {
            if (!Array.isArray(list)) return;
            list.forEach(comp => {
                if (comp && typeof comp.destroy === 'function') comp.destroy();
            });
        });

        (this.parallaxLayers || []).forEach(l => { if (l && typeof l.destroy === 'function') l.destroy(); });
        (this.tileVisuals || []).forEach(v => { if (v && typeof v.destroy === 'function') v.destroy(); });
        (this.decorProps || []).forEach(d => { if (d && typeof d.destroy === 'function') d.destroy(); });
        if (this.exitPortal) {
            if (this.exitPortal.sprite && typeof this.exitPortal.sprite.destroy === 'function') this.exitPortal.sprite.destroy();
            if (this.exitPortal.zone && typeof this.exitPortal.zone.destroy === 'function') this.exitPortal.zone.destroy();
            this.exitPortal = null;
        }

        this.parallaxLayers = [];
        this.tileVisuals = [];
        this.decorProps = [];
        this.movingPlatforms = [];
        this.ladders = [];
        this.hazards = [];
        this.levers = [];
        this.doors = [];
        this.checkpoints = [];
        this.chests = [];
        this.enemiesList = [];
        this.selectedTarget = null;
        this.activeTargetingSkill = null;

        if (typeof window !== 'undefined' && window.cursorManager && typeof window.cursorManager.clearHover === 'function') {
            window.cursorManager.clearHover();
        }
        if (typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.attachPlatformerScene === 'function') {
            if (window.uiManager._platformerScene === this) {
                window.uiManager.attachPlatformerScene(null);
            }
        }
    }
}

if (typeof window !== 'undefined') {
    window.PlatformerScene = PlatformerScene;
}
