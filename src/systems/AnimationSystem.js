/**
 * src/systems/AnimationSystem.js
 * Architecture centralisée d'animation pour Toya Adventure's (Phaser 3.55.2 + Node headless).
 *
 * Regroupe :
 *  - AnimationRegistry         : Catalogue canonique des animations (Toya, 19 PNJ, 14 monstres/boss, VFX)
 *  - AnimationStateMachine     : Machine à états avec priorités strictes (Mort > Dégâts > Étourdi > Esquive > Attaque > Interaction > Action > Déplacement > Repos)
 *  - CharacterAnimationController : Pilotage vitesse-synchrone, respiration/idle vivant (clignement, regard, étirement), synchro cinématique des calques d'équipement
 *  - NPCBehaviorController     : Routines vivantes par métier (forgeron, marchand, garde, fermier, pêcheur, villageois, aubergiste, guérisseuse, artisan, guide) + désynchronisation + culling hors-écran
 *  - AnimationManager          : Orchestrateur de scène (mutualisation des clés Phaser, culling hors-écran 60 FPS)
 */

const ANIM_DIRS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
const ANIM_CARD4_TO_ROW = { down: 0, left: 1, right: 2, up: 3 };

const ANIM_STATE_PRIORITY = {
    idle: 10,
    move: 30,
    action: 55,
    interact: 60,
    attack: 70,
    dodge: 80,
    stun: 85,
    hurt: 90,
    death: 100
};

// Profils de personnalité d'animation par famille de monstres (6 frames : 0-1 idle, 2 telegraph, 3 lunge/attack, 4 prowl/move, 5 hurt)
const MONSTER_ANIM_PROFILES = {
    slime:           { idleFps: 4.5, moveFps: 7.5, telegraphFps: 6, attackFps: 10, recoveryFps: 4, baseSpeed: 75,  lungeBob: -3 },
    spider:          { idleFps: 6.0, moveFps: 11.0, telegraphFps: 8, attackFps: 12, recoveryFps: 5, baseSpeed: 95,  lungeBob: -2 },
    wolf:            { idleFps: 5.0, moveFps: 10.5, telegraphFps: 8, attackFps: 13, recoveryFps: 5, baseSpeed: 118, lungeBob: -3 },
    boar:            { idleFps: 3.5, moveFps: 8.5, telegraphFps: 7, attackFps: 11, recoveryFps: 3.5, baseSpeed: 74, lungeBob: -2 },
    skeleton:        { idleFps: 4.0, moveFps: 8.5, telegraphFps: 7, attackFps: 12, recoveryFps: 4, baseSpeed: 92,  lungeBob: -1 },
    bandit:          { idleFps: 4.5, moveFps: 9.0, telegraphFps: 8, attackFps: 12, recoveryFps: 4.5, baseSpeed: 96, lungeBob: -2 },
    shooter:         { idleFps: 4.5, moveFps: 8.5, telegraphFps: 7, attackFps: 11, recoveryFps: 4.5, baseSpeed: 84, lungeBob: -1 },
    goblin_shooter:  { idleFps: 4.5, moveFps: 8.5, telegraphFps: 7, attackFps: 11, recoveryFps: 4.5, baseSpeed: 84, lungeBob: -1 },
    forest_creature: { idleFps: 4.0, moveFps: 7.5, telegraphFps: 6, attackFps: 10, recoveryFps: 4, baseSpeed: 80,  lungeBob: -2 },
    fire_elemental:  { idleFps: 6.5, moveFps: 9.5, telegraphFps: 9, attackFps: 12, recoveryFps: 6, baseSpeed: 86,  lungeBob: -3 },
    whelp_dragon:    { idleFps: 6.0, moveFps: 10.0, telegraphFps: 8, attackFps: 12, recoveryFps: 5.5, baseSpeed: 98, lungeBob: -4 },
    ancient_spirit:  { idleFps: 5.0, moveFps: 7.5, telegraphFps: 7, attackFps: 10, recoveryFps: 4.5, baseSpeed: 70, lungeBob: -3 },
    golem:           { idleFps: 2.8, moveFps: 5.5, telegraphFps: 5, attackFps: 8,  recoveryFps: 3, baseSpeed: 56,  lungeBob: -1 },
    mini_boss:       { idleFps: 3.2, moveFps: 6.5, telegraphFps: 6, attackFps: 9,  recoveryFps: 3.5, baseSpeed: 68, lungeBob: -2 },
    major:           { idleFps: 3.0, moveFps: 5.5, telegraphFps: 5, attackFps: 9,  recoveryFps: 3, baseSpeed: 60,  lungeBob: -2 }
};

// Décalages cinématiques frame-par-frame des calques d'équipement (synchronisés à la foulée et aux gestes de Toya)
const EQUIP_KINEMATIC_PROFILES = {
    idle: [
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 },
        { dy: -1, dx: 0, capeDx: 0, weaponDy: -1, rot: 0 },
        { dy: -1, dx: 0, capeDx: 1, weaponDy: -1, rot: 0 },
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 }
    ],
    walk: [
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 },
        { dy: -1, dx: 0, capeDx: -1, weaponDy: -1, rot: -0.04 },
        { dy: -2, dx: 0, capeDx: -1, weaponDy: -2, rot: -0.06 },
        { dy: -1, dx: 0, capeDx: 0, weaponDy: -1, rot: 0 },
        { dy: 0, dx: 0, capeDx: 1, weaponDy: 0, rot: 0.04 },
        { dy: -1, dx: 0, capeDx: 1, weaponDy: -1, rot: 0.03 }
    ],
    run: [
        { dy: 0, dx: 0, capeDx: -1, weaponDy: 0, rot: -0.06 },
        { dy: -2, dx: 0, capeDx: -2, weaponDy: -2, rot: -0.10 },
        { dy: -3, dx: 0, capeDx: -2, weaponDy: -3, rot: -0.08 },
        { dy: -1, dx: 0, capeDx: -1, weaponDy: -1, rot: 0.04 },
        { dy: -2, dx: 0, capeDx: -2, weaponDy: -2, rot: 0.08 },
        { dy: 0, dx: 0, capeDx: -1, weaponDy: 0, rot: 0.02 }
    ],
    attack: [
        { dy: 0, dx: -1, capeDx: -1, weaponDy: -2, rot: -0.22 },
        { dy: -1, dx: 2, capeDx: -2, weaponDy: -1, rot: 0.14 },
        { dy: 0, dx: 4, capeDx: -2, weaponDy: 1, rot: 0.28 },
        { dy: 0, dx: 3, capeDx: -1, weaponDy: 1, rot: 0.18 },
        { dy: 0, dx: 1, capeDx: 0, weaponDy: 0, rot: 0.06 },
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 }
    ],
    dodge: [
        { dy: 1, dx: 0, capeDx: -2, weaponDy: 1, rot: -0.12 },
        { dy: 2, dx: 0, capeDx: -3, weaponDy: 2, rot: -0.18 },
        { dy: 2, dx: 0, capeDx: -3, weaponDy: 2, rot: -0.12 },
        { dy: 1, dx: 0, capeDx: -2, weaponDy: 1, rot: -0.05 },
        { dy: 0, dx: 0, capeDx: -1, weaponDy: 0, rot: 0 },
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 }
    ],
    hurt: [
        { dy: -1, dx: -2, capeDx: 2, weaponDy: -1, rot: -0.14 },
        { dy: 0, dx: -1, capeDx: 1, weaponDy: 0, rot: -0.08 },
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 },
        { dy: 0, dx: 0, capeDx: 0, weaponDy: 0, rot: 0 }
    ]
};

// Routines vivantes des PNJ par métier
const NPC_PROFESSION_ROUTINES = {
    blacksmith: {
        label: 'Forgeron',
        cycleMs: 2600,
        patrolRadiusX: 0,
        patrolRadiusY: 0,
        idleFps: 5.5,
        workFps: 8.0,
        workPhaseRatio: 0.55,
        lookAround: false,
        vfxType: 'anvil_sparks'
    },
    merchant: {
        label: 'Marchande',
        cycleMs: 4200,
        patrolRadiusX: 14,
        patrolRadiusY: 0,
        idleFps: 4.5,
        workFps: 6.0,
        workPhaseRatio: 0.45,
        lookAround: true,
        vfxType: 'coin_glint'
    },
    guard: {
        label: 'Garde',
        cycleMs: 5600,
        patrolRadiusX: 34,
        patrolRadiusY: 0,
        idleFps: 4.0,
        workFps: 6.5,
        workPhaseRatio: 0.50,
        lookAround: true,
        vfxType: null
    },
    farmer: {
        label: 'Fermier',
        cycleMs: 3800,
        patrolRadiusX: 20,
        patrolRadiusY: 6,
        idleFps: 4.5,
        workFps: 7.0,
        workPhaseRatio: 0.55,
        lookAround: true,
        vfxType: 'soil_dust'
    },
    fisher: {
        label: 'Pêcheur',
        cycleMs: 4600,
        patrolRadiusX: 0,
        patrolRadiusY: 0,
        idleFps: 3.8,
        workFps: 6.0,
        workPhaseRatio: 0.35,
        lookAround: false,
        vfxType: 'water_ripple'
    },
    villager: {
        label: 'Villageoise',
        cycleMs: 5200,
        patrolRadiusX: 22,
        patrolRadiusY: 6,
        idleFps: 4.5,
        workFps: 6.0,
        workPhaseRatio: 0.45,
        lookAround: true,
        vfxType: 'leaf_rustle'
    },
    cook: {
        label: 'Aubergiste',
        cycleMs: 3400,
        patrolRadiusX: 10,
        patrolRadiusY: 0,
        idleFps: 5.0,
        workFps: 7.0,
        workPhaseRatio: 0.55,
        lookAround: true,
        vfxType: 'cooking_steam'
    },
    innkeeper: {
        label: 'Aubergiste',
        cycleMs: 3400,
        patrolRadiusX: 10,
        patrolRadiusY: 0,
        idleFps: 5.0,
        workFps: 7.0,
        workPhaseRatio: 0.55,
        lookAround: true,
        vfxType: 'cooking_steam'
    },
    healer: {
        label: 'Guérisseuse',
        cycleMs: 4800,
        patrolRadiusX: 18,
        patrolRadiusY: 4,
        idleFps: 4.2,
        workFps: 5.5,
        workPhaseRatio: 0.40,
        lookAround: true,
        vfxType: 'heal_mote'
    },
    artisan: {
        label: 'Artisan',
        cycleMs: 3200,
        patrolRadiusX: 12,
        patrolRadiusY: 0,
        idleFps: 4.8,
        workFps: 7.2,
        workPhaseRatio: 0.55,
        lookAround: true,
        vfxType: 'wood_chip'
    },
    guide: {
        label: 'Guide',
        cycleMs: 5400,
        patrolRadiusX: 0,
        patrolRadiusY: 0,
        idleFps: 4.6,
        workFps: 5.5,
        workPhaseRatio: 0.30,
        lookAround: true,
        vfxType: null
    },
    elder: {
        label: 'Ancien',
        cycleMs: 6000,
        patrolRadiusX: 0,
        patrolRadiusY: 0,
        idleFps: 3.6,
        workFps: 4.5,
        workPhaseRatio: 0.30,
        lookAround: true,
        vfxType: null
    }
};

class AnimationRegistry {
    static getMonsterProfile(enemyType) {
        if (!enemyType) return MONSTER_ANIM_PROFILES.slime;
        if (MONSTER_ANIM_PROFILES[enemyType]) return MONSTER_ANIM_PROFILES[enemyType];
        const key = String(enemyType).toLowerCase();
        for (const k of Object.keys(MONSTER_ANIM_PROFILES)) {
            if (key.includes(k)) return MONSTER_ANIM_PROFILES[k];
        }
        return MONSTER_ANIM_PROFILES.slime;
    }

    static getNPCRoutine(roleOrTexture) {
        const key = String(roleOrTexture || 'guide').toLowerCase().replace(/^npc_/, '').replace(/_sheet$/, '');
        if (NPC_PROFESSION_ROUTINES[key]) return NPC_PROFESSION_ROUTINES[key];
        for (const k of Object.keys(NPC_PROFESSION_ROUTINES)) {
            if (key.includes(k)) return NPC_PROFESSION_ROUTINES[k];
        }
        return NPC_PROFESSION_ROUTINES.villager;
    }

    static getToyaActionSpecs() {
        return {
            directional: [
                { key: 'attack_sword', cols: 6, fps: 16, repeat: 0 },
                { key: 'attack_heavy', cols: 8, fps: 16, repeat: 0 },
                { key: 'cast', cols: 8, fps: 14, repeat: 0 },
                { key: 'attack_ranged', cols: 6, fps: 14, repeat: 0 },
                { key: 'dodge', cols: 6, fps: 16, repeat: 0 },
                { key: 'block', cols: 4, fps: 10, repeat: 0 },
                { key: 'hurt', cols: 4, fps: 12, repeat: 0 },
                { key: 'harvest_wood', cols: 6, fps: 12, repeat: 0 },
                { key: 'harvest_mine', cols: 6, fps: 12, repeat: 0 },
                { key: 'harvest_herb', cols: 6, fps: 10, repeat: 0 },
                { key: 'interact', cols: 4, fps: 8, repeat: 0 },
                { key: 'tool', cols: 4, fps: 11, repeat: 0 }
            ],
            single: [
                { key: 'death', cols: 8, fps: 9, repeat: 0 },
                { key: 'craft', cols: 6, fps: 10, repeat: 0 },
                { key: 'potion', cols: 4, fps: 10, repeat: 0 },
                { key: 'fish', cols: 6, fps: 8, repeat: 0 },
                { key: 'victory', cols: 6, fps: 10, repeat: 0 }
            ]
        };
    }

    static ensureToyaAnimations(scene) {
        if (!scene || !scene.anims || typeof scene.anims.create !== 'function') return false;
        const anims = scene.anims;
        const hasTex = (k) => Boolean(scene.textures && typeof scene.textures.exists === 'function' && scene.textures.exists(k));
        if (!hasTex('toya_walk_8dir')) return false;

        ANIM_DIRS_8.forEach((dir, row) => {
            if (hasTex('toya_idle_8dir') && !anims.exists(`toya-idle-${dir}`)) {
                // Respiration cadencée en 6 temps (ping-pong fluide : inspiration douce, maintien, expiration)
                const base = row * 4;
                const frames = typeof anims.generateFrameNumbers === 'function'
                    ? [
                        { key: 'toya_idle_8dir', frame: base, duration: 240 },
                        { key: 'toya_idle_8dir', frame: base + 1, duration: 180 },
                        { key: 'toya_idle_8dir', frame: base + 2, duration: 220 },
                        { key: 'toya_idle_8dir', frame: base + 3, duration: 170 },
                        { key: 'toya_idle_8dir', frame: base + 2, duration: 180 },
                        { key: 'toya_idle_8dir', frame: base + 1, duration: 170 }
                    ]
                    : [];
                anims.create({
                    key: `toya-idle-${dir}`,
                    frames,
                    frameRate: 6,
                    repeat: -1
                });
            }
            if (hasTex('toya_walk_8dir') && !anims.exists(`toya-walk-${dir}`)) {
                anims.create({
                    key: `toya-walk-${dir}`,
                    frames: anims.generateFrameNumbers('toya_walk_8dir', { start: row * 6, end: row * 6 + 5 }),
                    frameRate: 11,
                    repeat: -1
                });
            }
            if (hasTex('toya_run_8dir') && !anims.exists(`toya-run-${dir}`)) {
                anims.create({
                    key: `toya-run-${dir}`,
                    frames: anims.generateFrameNumbers('toya_run_8dir', { start: row * 6, end: row * 6 + 5 }),
                    frameRate: 15,
                    repeat: -1
                });
            }
        });

        const specs = AnimationRegistry.getToyaActionSpecs();
        specs.directional.forEach(({ key, cols, fps, repeat }) => {
            const texKey = `toya_${key}`;
            if (!hasTex(texKey)) return;
            Object.entries(ANIM_CARD4_TO_ROW).forEach(([card, row]) => {
                const animKey = `toya-${key}-${card}`;
                if (!anims.exists(animKey)) {
                    anims.create({
                        key: animKey,
                        frames: anims.generateFrameNumbers(texKey, { start: row * cols, end: row * cols + cols - 1 }),
                        frameRate: fps,
                        repeat
                    });
                }
            });
        });

        specs.single.forEach(({ key, cols, fps, repeat }) => {
            const texKey = `toya_${key}`;
            if (hasTex(texKey) && !anims.exists(`toya-${key}`)) {
                anims.create({
                    key: `toya-${key}`,
                    frames: anims.generateFrameNumbers(texKey, { start: 0, end: cols - 1 }),
                    frameRate: fps,
                    repeat
                });
            }
        });

        // Alias walk-* / attack-* compatibles avec l'ensemble des tests existants
        if (!anims.exists('walk-down')) {
            anims.create({ key: 'walk-down', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 0, end: 5 }), frameRate: 11, repeat: -1 });
            anims.create({ key: 'walk-left', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 12, end: 17 }), frameRate: 11, repeat: -1 });
            anims.create({ key: 'walk-right', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 36, end: 41 }), frameRate: 11, repeat: -1 });
            anims.create({ key: 'walk-up', frames: anims.generateFrameNumbers('toya_walk_8dir', { start: 24, end: 29 }), frameRate: 11, repeat: -1 });
        }
        if (!anims.exists('attack-down')) {
            const atkTex = hasTex('toya_attack_sword') ? 'toya_attack_sword' : 'toya_walk_8dir';
            const cols = 6;
            Object.entries(ANIM_CARD4_TO_ROW).forEach(([card, row]) => {
                const start = atkTex === 'toya_attack_sword' ? row * cols : (card === 'down' ? 0 : card === 'left' ? 12 : card === 'right' ? 36 : 24);
                anims.create({ key: `attack-${card}`, frames: anims.generateFrameNumbers(atkTex, { start, end: start + cols - 1 }), frameRate: 16, repeat: 0 });
            });
        }
        return true;
    }

    static ensureMonsterAnimations(scene, sheetKey, enemyType = 'slime') {
        if (!scene || !scene.anims || !sheetKey || typeof scene.anims.create !== 'function') return false;
        const hasTex = Boolean(scene.textures && typeof scene.textures.exists === 'function' && scene.textures.exists(sheetKey));
        if (!hasTex) return false;
        const prof = AnimationRegistry.getMonsterProfile(enemyType);
        const anims = scene.anims;

        // 1. Idle (respiration douce ping-pong sur 0-1 + légère variation)
        const idleKey = `enemy-idle-${sheetKey}`;
        if (!anims.exists(idleKey)) {
            anims.create({
                key: idleKey,
                frames: [
                    { key: sheetKey, frame: 0, duration: Math.round(1000 / prof.idleFps) },
                    { key: sheetKey, frame: 1, duration: Math.round(900 / prof.idleFps) }
                ],
                frameRate: prof.idleFps,
                repeat: -1
            });
        }

        // 2. Déplacement / Prowl (exploite enfin la frame 4 dédiée au déplacement !)
        const moveKey = `enemy-move-${sheetKey}`;
        if (!anims.exists(moveKey)) {
            anims.create({
                key: moveKey,
                frames: [
                    { key: sheetKey, frame: 0 },
                    { key: sheetKey, frame: 4 },
                    { key: sheetKey, frame: 1 },
                    { key: sheetKey, frame: 4 }
                ],
                frameRate: prof.moveFps,
                repeat: -1
            });
        }

        // 3. Détection / Alerte (surimpression rapide 0 -> 2)
        const detectKey = `enemy-detect-${sheetKey}`;
        if (!anims.exists(detectKey)) {
            anims.create({
                key: detectKey,
                frames: [
                    { key: sheetKey, frame: 1, duration: 90 },
                    { key: sheetKey, frame: 2, duration: 150 },
                    { key: sheetKey, frame: 0, duration: 90 }
                ],
                frameRate: 8,
                repeat: 0
            });
        }

        // 4. Télégraphe / Préparation d'attaque (frame 2 pulsée vers 1-2 pour tension visible)
        const telegraphKey = `enemy-telegraph-${sheetKey}`;
        if (!anims.exists(telegraphKey)) {
            anims.create({
                key: telegraphKey,
                frames: [
                    { key: sheetKey, frame: 2, duration: 170 },
                    { key: sheetKey, frame: 1, duration: 95 },
                    { key: sheetKey, frame: 2, duration: 190 }
                ],
                frameRate: prof.telegraphFps,
                repeat: -1
            });
        }

        // 5. Attaque / Bond (transition 2 -> 3 -> 3 -> 4 pour élan lisible)
        const attackKey = `enemy-attack-${sheetKey}`;
        if (!anims.exists(attackKey)) {
            anims.create({
                key: attackKey,
                frames: [
                    { key: sheetKey, frame: 2, duration: 60 },
                    { key: sheetKey, frame: 3, duration: 220 },
                    { key: sheetKey, frame: 4, duration: 110 }
                ],
                frameRate: prof.attackFps,
                repeat: 0
            });
        }

        // 6. Récupération post-attaque (souffle court 1 -> 0)
        const recoveryKey = `enemy-recovery-${sheetKey}`;
        if (!anims.exists(recoveryKey)) {
            anims.create({
                key: recoveryKey,
                frames: [
                    { key: sheetKey, frame: 1, duration: 180 },
                    { key: sheetKey, frame: 0, duration: 220 }
                ],
                frameRate: prof.recoveryFps,
                repeat: -1
            });
        }

        // 7. Dégâts / Étourdissement (recul frame 5 + légère oscillation 5 -> 1 -> 5)
        const hurtKey = `enemy-hurt-${sheetKey}`;
        if (!anims.exists(hurtKey)) {
            anims.create({
                key: hurtKey,
                frames: [
                    { key: sheetKey, frame: 5, duration: 140 },
                    { key: sheetKey, frame: 1, duration: 80 },
                    { key: sheetKey, frame: 5, duration: 110 }
                ],
                frameRate: 10,
                repeat: 0
            });
        }
        return true;
    }

    static ensureNPCAnimations(scene, sheetKey, role = 'villager') {
        if (!scene || !scene.anims || !sheetKey || typeof scene.anims.create !== 'function') return false;
        const hasTex = Boolean(scene.textures && typeof scene.textures.exists === 'function' && scene.textures.exists(sheetKey));
        if (!hasTex) return false;
        const anims = scene.anims;
        const routine = AnimationRegistry.getNPCRoutine(role);

        // Idle vivant en 6 temps (respiration + clignement + poids du corps)
        const idleKey = `npc-idle-${sheetKey}`;
        if (!anims.exists(idleKey)) {
            anims.create({
                key: idleKey,
                frames: [
                    { key: sheetKey, frame: 0, duration: 280 },
                    { key: sheetKey, frame: 1, duration: 210 },
                    { key: sheetKey, frame: 2, duration: 240 },
                    { key: sheetKey, frame: 3, duration: 200 },
                    { key: sheetKey, frame: 2, duration: 210 },
                    { key: sheetKey, frame: 1, duration: 190 }
                ],
                frameRate: routine.idleFps,
                repeat: -1
            });
        }

        // Cycle d'activité métier plus dynamique
        const workKey = `npc-work-${sheetKey}`;
        if (!anims.exists(workKey)) {
            anims.create({
                key: workKey,
                frames: [
                    { key: sheetKey, frame: 0, duration: 140 },
                    { key: sheetKey, frame: 2, duration: 150 },
                    { key: sheetKey, frame: 3, duration: 170 },
                    { key: sheetKey, frame: 1, duration: 140 }
                ],
                frameRate: routine.workFps,
                repeat: -1
            });
        }
        return true;
    }
}

class AnimationStateMachine {
    constructor(initialState = 'idle') {
        this.state = initialState;
        this.animKey = null;
        this.lockedUntil = 0;
        this.enteredAt = 0;
        this.history = [];
    }

    getPriority(stateName) {
        return ANIM_STATE_PRIORITY[stateName] || 0;
    }

    canTransition(nextState, nowMs = 0, options = {}) {
        const force = Boolean(options && options.force);
        if (force) return true;
        if (this.state === 'death' && nextState !== 'death') return false;
        const curP = this.getPriority(this.state);
        const nextP = this.getPriority(nextState);
        // Exception combat explicite : l'esquive annule l'attaque ; un combo chaîné remplace l'attaque
        if (nextState === 'dodge' && this.state === 'attack') return true;
        if (nextState === 'attack' && this.state === 'attack' && options.allowSelfInterrupt) return true;
        if (nowMs < this.lockedUntil && nextP < curP) return false;
        return nextP >= curP || nowMs >= this.lockedUntil;
    }

    transition(nextState, animKey, nowMs = 0, options = {}) {
        if (!this.canTransition(nextState, nowMs, options)) {
            return { changed: false, state: this.state, animKey: this.animKey };
        }
        const sameStateAndKey = (this.state === nextState && this.animKey === animKey && !options.restart);
        if (sameStateAndKey) {
            if (typeof options.lockMs === 'number' && options.lockMs > 0) {
                this.lockedUntil = Math.max(this.lockedUntil, nowMs + options.lockMs);
            }
            return { changed: false, state: this.state, animKey: this.animKey };
        }
        this.state = nextState;
        this.animKey = animKey;
        this.enteredAt = nowMs;
        this.lockedUntil = (typeof options.lockMs === 'number' && options.lockMs > 0) ? (nowMs + options.lockMs) : 0;
        if (this.history.length >= 12) this.history.shift();
        this.history.push({ state: nextState, animKey, at: nowMs });
        return { changed: true, state: this.state, animKey: this.animKey };
    }

    releaseLock(stateName = null) {
        if (!stateName || this.state === stateName) {
            this.lockedUntil = 0;
        }
    }

    reset(nextState = 'idle') {
        this.state = nextState;
        this.animKey = null;
        this.lockedUntil = 0;
        this.enteredAt = 0;
    }
}

class CharacterAnimationController {
    constructor(sprite, options = {}) {
        this.sprite = sprite;
        this.kind = options.kind || 'player';
        this.fsm = new AnimationStateMachine('idle');
        this.idleElapsedMs = 0;
        this.nextMicroIdleAtMs = 4600;
        this.nextStretchAtMs = 12500;
        this._microIdleReturnAt = 0;
        this._savedFacing8 = null;
        this._lastTimeScale = 1.0;
        this._lookSign = 1;
        this._activeActionName = null;
    }

    isReducedMotion() {
        return Boolean(
            typeof window !== 'undefined' &&
            window.gameState &&
            window.gameState.accessibility &&
            window.gameState.accessibility.reducedMotion === true
        );
    }

    _playSafe(animKey, restart = false) {
        const spr = this.sprite;
        if (!spr || !spr.anims || typeof spr.anims.play !== 'function') return false;
        const scene = spr.scene;
        if (!scene || !scene.anims || typeof scene.anims.exists !== 'function' || !scene.anims.exists(animKey)) {
            return false;
        }
        const cur = spr.anims.currentAnim;
        const curKey = typeof cur === 'string' ? cur : (cur && cur.key);
        if (!restart && curKey === animKey && spr.anims.isPlaying) {
            return false;
        }
        spr.anims.play(animKey, !restart);
        return true;
    }

    setTimeScale(scale) {
        const clamped = Math.max(0.55, Math.min(1.65, Number.isFinite(scale) ? scale : 1.0));
        if (Math.abs(clamped - this._lastTimeScale) < 0.03) return;
        this._lastTimeScale = clamped;
        if (this.sprite && this.sprite.anims) {
            this.sprite.anims.timeScale = clamped;
        }
    }

    playState(stateName, animKey, nowMs = 0, options = {}) {
        const res = this.fsm.transition(stateName, animKey, nowMs, options);
        if (stateName !== 'idle') {
            this.idleElapsedMs = 0;
            this._cancelMicroIdle();
        }
        if (res.changed || options.restart) {
            if (options.timeScale !== undefined) {
                this.setTimeScale(options.timeScale);
            } else {
                this.setTimeScale(1.0);
            }
            if (animKey) this._playSafe(animKey, Boolean(options.restart));
            this._activeActionName = options.actionName || null;
        } else if (options.timeScale !== undefined) {
            this.setTimeScale(options.timeScale);
        }
        return res;
    }

    syncLocomotion(vx, vy, isSprinting, facing8, facing4, nowMs = 0, baseWalkSpeed = 250) {
        const speed = Math.hypot(vx || 0, vy || 0);
        const spr = this.sprite;
        const useSK = Boolean(spr && spr.useSpriteKilnToya);
        const runKey = `toya-run-${facing8}`;
        const walkKey = `toya-walk-${facing8}`;
        const hasRun = Boolean(spr && spr.scene && spr.scene.anims && spr.scene.anims.exists(runKey));
        const locoKey = useSK
            ? ((isSprinting && hasRun) ? runKey : walkKey)
            : `walk-${facing4 || 'down'}`;

        // Synchronise la cadence d'animation avec la vitesse physique réelle (supprime le glissement au sol)
        const refSpeed = isSprinting ? (baseWalkSpeed * 1.6) : baseWalkSpeed;
        const ratio = refSpeed > 0 ? (speed / refSpeed) : 1.0;
        const timeScale = Math.max(0.60, Math.min(1.45, ratio));
        return this.playState('move', locoKey, nowMs, { timeScale });
    }

    updateIdle(dtMs, facing8, facing4, nowMs = 0) {
        const spr = this.sprite;
        if (!spr) return;
        const useSK = Boolean(spr.useSpriteKilnToya);
        const reduced = this.isReducedMotion();
        this.idleElapsedMs += Math.max(0, dtMs || 16);

        // Retour de regard latéral vers l'orientation principale
        if (this._microIdleReturnAt > 0 && nowMs >= this._microIdleReturnAt) {
            this._cancelMicroIdle();
        }

        // Vie secondaire au repos : observation subtile de l'environnement & étirement après inactivité prolongée
        if (useSK && !reduced && this.fsm.state === 'idle') {
            if (this.idleElapsedMs >= this.nextStretchAtMs) {
                this.nextStretchAtMs = this.idleElapsedMs + 13000 + ((Math.floor(nowMs) % 4) * 1500);
                this.nextMicroIdleAtMs = this.idleElapsedMs + 5000;
                const stretchKey = `toya-interact-${facing4 || 'down'}`;
                if (spr.scene && spr.scene.anims && spr.scene.anims.exists(stretchKey)) {
                    this.playState('idle', stretchKey, nowMs, { restart: true, timeScale: 0.72 });
                    this._microIdleReturnAt = nowMs + 680;
                    return;
                }
            } else if (this.idleElapsedMs >= this.nextMicroIdleAtMs && this._microIdleReturnAt === 0) {
                this.nextMicroIdleAtMs = this.idleElapsedMs + 4800 + ((Math.floor(nowMs) % 3) * 1400);
                const idx = ANIM_DIRS_8.indexOf(facing8 || 'S');
                if (idx >= 0) {
                    const glanceDir = ANIM_DIRS_8[(idx + this._lookSign + 8) % 8];
                    this._lookSign = -this._lookSign;
                    const glanceKey = `toya-idle-${glanceDir}`;
                    if (spr.scene && spr.scene.anims && spr.scene.anims.exists(glanceKey)) {
                        this._savedFacing8 = facing8 || 'S';
                        this.playState('idle', glanceKey, nowMs, { timeScale: 0.9 });
                        this._microIdleReturnAt = nowMs + 1250;
                        return;
                    }
                }
            }
        }

        if (this._microIdleReturnAt > 0 && nowMs < this._microIdleReturnAt) {
            return;
        }

        const idleKey = useSK ? `toya-idle-${facing8 || 'S'}` : null;
        this.playState('idle', idleKey, nowMs, { timeScale: 1.0 });
    }

    _cancelMicroIdle() {
        this._microIdleReturnAt = 0;
        this._savedFacing8 = null;
    }

    /**
     * Calcule les micro-décalages cinématiques (foulée, respiration, balancier d'arme/cape)
     * pour synchroniser les calques d'équipement portés avec l'animation active de Toya.
     */
    getEquipmentKinematics(slot, facing, isSprinting, lastAttackDir) {
        const spr = this.sprite;
        const reduced = this.isReducedMotion();
        if (!spr || reduced) {
            return { dx: 0, dy: 0, rot: 0, alpha: spr ? spr.alpha : 1, hideWeapon: false };
        }
        const state = this.fsm.state;
        const activeAction = this._activeActionName || '';
        const hideWeapon = (slot === 'weapon' || slot === 'tool') &&
            /harvest_|fish|craft|potion|death|victory/.test(activeAction);

        let profileName = 'idle';
        if (state === 'move') profileName = isSprinting ? 'run' : 'walk';
        else if (state === 'attack') profileName = 'attack';
        else if (state === 'dodge') profileName = 'dodge';
        else if (state === 'hurt') profileName = 'hurt';

        const profile = EQUIP_KINEMATIC_PROFILES[profileName] || EQUIP_KINEMATIC_PROFILES.idle;
        let frameIndex = 0;
        if (spr.anims && spr.anims.currentFrame && typeof spr.anims.currentFrame.index === 'number') {
            frameIndex = Math.max(0, spr.anims.currentFrame.index - 1);
        }
        const k = profile[frameIndex % profile.length] || profile[0];
        const dirSign = facing === 'left' ? -1 : (facing === 'right' ? 1 : 0);

        let dx = 0;
        let dy = k.dy;
        let rot = 0;
        if (slot === 'back' || slot === 'bag') {
            dx = dirSign !== 0 ? (k.capeDx * dirSign) : 0;
            dy = k.dy;
        } else if (slot === 'weapon' || slot === 'tool') {
            if (state === 'attack' && lastAttackDir) {
                dx = Math.round((lastAttackDir.x || 0) * k.dx);
                dy = Math.round((lastAttackDir.y || 0) * Math.max(0, k.dx * 0.6)) + k.weaponDy;
                rot = k.rot * (dirSign === -1 ? -1 : 1);
            } else {
                dx = dirSign * Math.round(k.dx * 0.5);
                dy = k.weaponDy;
                rot = k.rot * 0.5;
            }
        } else if (slot === 'feet') {
            // Les bottes restent ancrées au sol pour éviter tout flottement
            dy = 0;
            dx = 0;
        } else if (slot === 'head' || slot === 'chest' || slot === 'armor' || slot === 'offhand' || slot === 'accessory') {
            dy = k.dy;
            dx = state === 'hurt' ? (k.dx * (dirSign || 1)) : 0;
        }

        return {
            dx,
            dy,
            rot,
            alpha: typeof spr.alpha === 'number' ? spr.alpha : 1,
            hideWeapon
        };
    }
}

class NPCBehaviorController {
    constructor(scene) {
        this.scene = scene;
        this.entries = [];
    }

    isReducedMotion() {
        return Boolean(
            typeof window !== 'undefined' &&
            window.gameState &&
            window.gameState.accessibility &&
            window.gameState.accessibility.reducedMotion === true
        );
    }

    register(entry) {
        if (!entry || !entry.sprite) return null;
        const data = entry.data || {};
        const role = data.role || data.texture || data.id || 'villager';
        const routine = AnimationRegistry.getNPCRoutine(role);
        const sheetKey = entry.sheetKey || (entry.sprite.texture && entry.sprite.texture.key && entry.sprite.texture.key.endsWith('_sheet')
            ? entry.sprite.texture.key
            : null);

        if (sheetKey) {
            AnimationRegistry.ensureNPCAnimations(this.scene, sheetKey, role);
        }

        // Désynchronisation déterministe basée sur l'index & la position (aucun PNJ en phase identique)
        const idx = this.entries.length;
        const seedPhase = ((idx * 1.73) + ((entry.homeX || 0) * 0.013) + ((entry.homeY || 0) * 0.019)) % (Math.PI * 2);
        const rec = {
            id: data.id || `npc_${idx}`,
            role,
            routine,
            sprite: entry.sprite,
            shadow: entry.shadow || null,
            zone: entry.zone || null,
            indicator: entry.indicator || null,
            sheetKey,
            homeX: typeof entry.homeX === 'number' ? entry.homeX : entry.sprite.x,
            homeY: typeof entry.homeY === 'number' ? entry.homeY : entry.sprite.y,
            phaseMs: Math.round((seedPhase / (Math.PI * 2)) * routine.cycleMs),
            vfxCooldownMs: 900 + (idx * 430) % 1600,
            lookCooldownMs: 2400 + (idx * 710) % 2600,
            mode: 'idle',
            isCulled: false,
            baseFlipX: false
        };

        // Démarre l'animation idle désynchronisée sur une frame de départ variée
        if (sheetKey && entry.sprite.anims && typeof entry.sprite.play === 'function') {
            const idleKey = `npc-idle-${sheetKey}`;
            if (this.scene && this.scene.anims && this.scene.anims.exists(idleKey)) {
                entry.sprite.play({ key: idleKey, startFrame: idx % 6 });
                entry.sprite.anims.timeScale = 0.88 + ((idx % 5) * 0.06);
            }
        }

        this.entries.push(rec);
        return rec;
    }

    _isOnScreen(sprite) {
        const cam = this.scene && this.scene.cameras && this.scene.cameras.main;
        if (!cam || !cam.worldView || cam.worldView.width <= 0) return true;
        const pad = 128;
        const v = cam.worldView;
        return sprite.x >= v.x - pad && sprite.x <= v.x + v.width + pad &&
            sprite.y >= v.y - pad && sprite.y <= v.y + v.height + pad;
    }

    _spawnProfessionVFX(rec) {
        if (this.isReducedMotion() || !this.scene || !this.scene.add) return;
        const vfxType = rec.routine.vfxType;
        if (!vfxType) return;
        const spr = rec.sprite;
        const x = Math.round(spr.x);
        const y = Math.round(spr.y);
        const depth = Math.floor(y) + 6;
        const hasTweens = Boolean(this.scene.tweens && typeof this.scene.tweens.add === 'function');
        const dirSign = spr.flipX ? -1 : 1;

        if (vfxType === 'anvil_sparks' && typeof this.scene.add.rectangle === 'function') {
            for (let i = 0; i < 3; i++) {
                const spark = this.scene.add.rectangle(x + dirSign * 14, y - 30, 3, 3, i === 0 ? 0xfff3a1 : 0xff9e3d);
                if (typeof spark.setDepth === 'function') spark.setDepth(depth);
                if (hasTweens) {
                    this.scene.tweens.add({
                        targets: spark,
                        x: spark.x + (dirSign * (8 + i * 5)) + ((i - 1) * 4),
                        y: spark.y - (8 + i * 4),
                        alpha: 0,
                        duration: 340 + i * 70,
                        ease: 'Cubic.easeOut',
                        onComplete: () => { if (spark && typeof spark.destroy === 'function') spark.destroy(); }
                    });
                } else if (typeof spark.destroy === 'function') {
                    spark.destroy();
                }
            }
        } else if (vfxType === 'water_ripple' && typeof this.scene.add.ellipse === 'function') {
            const ripple = this.scene.add.ellipse(x + dirSign * 18, y + 18, 10, 5, 0xa8ecff, 0.45);
            if (typeof ripple.setDepth === 'function') ripple.setDepth(Math.floor(y) - 2);
            if (hasTweens) {
                this.scene.tweens.add({
                    targets: ripple,
                    scaleX: 2.2,
                    scaleY: 2.0,
                    alpha: 0,
                    duration: 950,
                    ease: 'Sine.easeOut',
                    onComplete: () => { if (ripple && typeof ripple.destroy === 'function') ripple.destroy(); }
                });
            } else if (typeof ripple.destroy === 'function') {
                ripple.destroy();
            }
        } else if ((vfxType === 'cooking_steam' || vfxType === 'heal_mote' || vfxType === 'coin_glint' || vfxType === 'leaf_rustle' || vfxType === 'wood_chip' || vfxType === 'soil_dust') && typeof this.scene.add.circle === 'function') {
            const colorMap = {
                cooking_steam: 0xf4eee0,
                heal_mote: 0x8ef5c4,
                coin_glint: 0xffdf5e,
                leaf_rustle: 0x8cd45e,
                wood_chip: 0xc9965b,
                soil_dust: 0xb88f64
            };
            const mote = this.scene.add.circle(
                x + dirSign * 10,
                y - (vfxType === 'soil_dust' ? 8 : 34),
                vfxType === 'cooking_steam' ? 3 : 2,
                colorMap[vfxType] || 0xffe37d,
                0.85
            );
            if (typeof mote.setDepth === 'function') mote.setDepth(depth);
            if (hasTweens) {
                this.scene.tweens.add({
                    targets: mote,
                    x: mote.x + dirSign * 6,
                    y: mote.y - (vfxType === 'soil_dust' ? 10 : 18),
                    alpha: 0,
                    duration: vfxType === 'cooking_steam' ? 900 : 520,
                    ease: 'Sine.easeOut',
                    onComplete: () => { if (mote && typeof mote.destroy === 'function') mote.destroy(); }
                });
            } else if (typeof mote.destroy === 'function') {
                mote.destroy();
            }
        }
    }

    update(deltaMs = 16, player = null) {
        if (!this.entries.length) return;
        const dtMs = Math.min(100, Math.max(0, typeof deltaMs === 'number' ? deltaMs : 16));
        const reduced = this.isReducedMotion();

        for (let i = 0; i < this.entries.length; i++) {
            const rec = this.entries[i];
            const spr = rec.sprite;
            if (!spr || !spr.active) continue;

            // Optimisation performances 60 FPS : mise en pause des animations PNJ hors-écran
            const onScreen = this._isOnScreen(spr);
            if (!onScreen) {
                if (!rec.isCulled) {
                    rec.isCulled = true;
                    if (spr.anims && typeof spr.anims.pause === 'function') spr.anims.pause();
                }
                continue;
            } else if (rec.isCulled) {
                rec.isCulled = false;
                if (spr.anims && typeof spr.anims.resume === 'function') spr.anims.resume();
            }

            if (reduced) continue;

            rec.phaseMs = (rec.phaseMs + dtMs) % rec.routine.cycleMs;
            const cycleProgress = rec.phaseMs / rec.routine.cycleMs;
            const nearPlayer = Boolean(player && player.active !== false && Math.hypot(player.x - spr.x, player.y - spr.y) < 104);

            // Réaction vivante à l'approche de Toya : s'arrête et se tourne naturellement vers le joueur
            if (nearPlayer) {
                if (typeof spr.setFlipX === 'function' && Math.abs(player.x - spr.x) > 8) {
                    spr.setFlipX(player.x < spr.x);
                }
                if (rec.mode !== 'greet') {
                    rec.mode = 'greet';
                    if (rec.sheetKey && spr.anims && typeof spr.play === 'function' && this.scene && this.scene.anims && this.scene.anims.exists(`npc-idle-${rec.sheetKey}`)) {
                        spr.play(`npc-idle-${rec.sheetKey}`, true);
                    }
                }
                continue;
            }

            // Alternance naturelle travail/activité métier <-> repos/observation
            const isWorking = cycleProgress < rec.routine.workPhaseRatio;
            const nextMode = isWorking ? 'work' : 'idle';
            if (rec.mode !== nextMode) {
                rec.mode = nextMode;
                if (rec.sheetKey && spr.anims && typeof spr.play === 'function' && this.scene && this.scene.anims) {
                    const targetAnim = isWorking ? `npc-work-${rec.sheetKey}` : `npc-idle-${rec.sheetKey}`;
                    if (this.scene.anims.exists(targetAnim)) {
                        spr.play(targetAnim, true);
                    }
                }
            }

            // Déplacement / patrouille douce sur le rayon autorisé (avec pauses naturelles en phase idle)
            if (rec.routine.patrolRadiusX > 0 && isWorking) {
                const moveAngle = (cycleProgress / Math.max(0.01, rec.routine.workPhaseRatio)) * Math.PI * 2;
                const nextX = Math.round(rec.homeX + Math.sin(moveAngle) * rec.routine.patrolRadiusX);
                const nextY = rec.routine.patrolRadiusY > 0
                    ? Math.round(rec.homeY + Math.cos(moveAngle) * rec.routine.patrolRadiusY * 0.5)
                    : rec.homeY;
                if (nextX !== spr.x || nextY !== spr.y) {
                    if (typeof spr.setFlipX === 'function' && nextX !== spr.x) {
                        spr.setFlipX(nextX < spr.x);
                    }
                    spr.x = nextX;
                    spr.y = nextY;
                    if (typeof spr.setDepth === 'function') spr.setDepth(Math.floor(nextY));
                    if (rec.shadow) {
                        rec.shadow.x = nextX;
                        rec.shadow.y = nextY;
                    }
                    if (rec.zone) {
                        rec.zone.x = nextX;
                        rec.zone.y = nextY - 16;
                    }
                    if (rec.indicator) {
                        rec.indicator.x = nextX;
                    }
                }
            } else if (rec.routine.lookAround) {
                // Regard occasionnel vers les alentours lorsque le PNJ est immobile
                rec.lookCooldownMs -= dtMs;
                if (rec.lookCooldownMs <= 0) {
                    rec.lookCooldownMs = 3200 + ((i * 570 + Math.floor(rec.phaseMs)) % 2800);
                    if (typeof spr.setFlipX === 'function') {
                        spr.setFlipX(!spr.flipX);
                    }
                }
            }

            // Micro-VFX contextuels du métier pendant la phase active
            if (isWorking && rec.routine.vfxType) {
                rec.vfxCooldownMs -= dtMs;
                if (rec.vfxCooldownMs <= 0) {
                    rec.vfxCooldownMs = Math.max(1200, Math.round(rec.routine.cycleMs * 0.45));
                    this._spawnProfessionVFX(rec);
                }
            }
        }
    }

    clear() {
        this.entries = [];
    }
}

class AnimationManager {
    constructor(scene) {
        this.scene = scene;
        this.npcController = new NPCBehaviorController(scene);
        this._registered = false;
    }

    registerAll() {
        if (!this.scene) return;
        AnimationRegistry.ensureToyaAnimations(this.scene);
        this._registered = true;
    }

    registerNPC(entry) {
        return this.npcController.register(entry);
    }

    update(deltaMs = 16, player = null) {
        this.npcController.update(deltaMs, player);
    }

    destroy() {
        this.npcController.clear();
    }
}

if (typeof window !== 'undefined') {
    window.ANIM_STATE_PRIORITY = ANIM_STATE_PRIORITY;
    window.MONSTER_ANIM_PROFILES = MONSTER_ANIM_PROFILES;
    window.NPC_PROFESSION_ROUTINES = NPC_PROFESSION_ROUTINES;
    window.AnimationRegistry = AnimationRegistry;
    window.AnimationStateMachine = AnimationStateMachine;
    window.CharacterAnimationController = CharacterAnimationController;
    window.NPCBehaviorController = NPCBehaviorController;
    window.AnimationManager = AnimationManager;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ANIM_DIRS_8,
        ANIM_CARD4_TO_ROW,
        ANIM_STATE_PRIORITY,
        MONSTER_ANIM_PROFILES,
        EQUIP_KINEMATIC_PROFILES,
        NPC_PROFESSION_ROUTINES,
        AnimationRegistry,
        AnimationStateMachine,
        CharacterAnimationController,
        NPCBehaviorController,
        AnimationManager
    };
}
