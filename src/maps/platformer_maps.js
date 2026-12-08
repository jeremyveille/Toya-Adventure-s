/**
 * src/maps/platformer_maps.js
 * Catalogue de cartes 2D en vue latérale (PlatformerScene).
 * Script classique compatible Navigateur (window.PlatformerMapsData) et Node CommonJS.
 */
const PlatformerMapsData = {
    forgotten_depths: {
        id: 'forgotten_depths',
        name: 'Les Profondeurs Oubliées',
        tileSize: 64,
        cols: 70,
        rows: 16,
        width: 70 * 64,
        height: 16 * 64,
        gravityY: 980,
        pitKillY: 760,
        spawn: {
            x: 5 * 64 + 32, // 352 — sommet de ladder_entry (hors carte joueur HUD x:10..300)
            y: 160          // 160 — appui sur le capot supérieur de l'échelle (hors HUD y:10..145)
        },
        initialCheckpoint: {
            id: 'cp_depths_start',
            name: 'Départ',
            x: 6 * 64 + 32, // 416 — pied sûr en bas du puits d'entrée
            y: 7 * 64       // 448
        },
        zones: [
            { id: 'depths_entry', name: 'Puits d\'Entrée', minX: 0, maxX: 7, minY: 0, maxY: 8 },
            { id: 'depths_intro', name: 'Galerie des Cristaux', minX: 8, maxX: 12, minY: 0, maxY: 8 },
            { id: 'depths_jumps', name: 'Terrasses d\'Apprentissage', minX: 13, maxX: 22, minY: 0, maxY: 8 },
            { id: 'depths_crossing', name: 'Gouffre des Plateformes', minX: 23, maxX: 33, minY: 0, maxY: 13 },
            { id: 'depths_traps', name: 'Couloir des Pièges', minX: 34, maxX: 43, minY: 4, maxY: 8 },
            { id: 'depths_secret', name: 'Alcôve Secrète', minX: 38, maxX: 45, minY: 0, maxY: 3 },
            { id: 'depths_checkpoint', name: 'Sanctuaire du Milieu', minX: 43, maxX: 45, minY: 4, maxY: 8 },
            { id: 'depths_mechanism', name: 'Salle des Mécanismes', minX: 46, maxX: 62, minY: 0, maxY: 8 },
            { id: 'depths_exit', name: 'Remontée du Sanctuaire', minX: 63, maxX: 69, minY: 0, maxY: 8 }
        ],
        // Légende :
        // '#' = mur / plafond rocheux solide
        // '=' = sol de pierre solide (surface praticable)
        // '_' = roche souterraine solide
        // '-' = plateforme unidirectionnelle (franchissable par le bas)
        // '~' = gouffre / fosse mortelle
        // '.' = air libre
        layoutText: [
            '######################################################################', // row 0  (y=0)
            '####...#......................................................#......#', // row 1  (y=64)
            '####...#......................................................#......#', // row 2  (y=128)
            '####...#...............................=======................#..---.#', // row 3  (y=192)
            '##.....................................................------........#', // row 4  (y=256)
            '##...............---.................................................#', // row 5  (y=320)
            '##............--.....==..............................................#', // row 6  (y=384)
            '##===================__...........===================================#', // row 7  (y=448)
            '##_____________________...........___________________________________#', // row 8  (y=512)
            '##_____________________===.===.===___________________________________#', // row 9  (y=576)
            '##_____________________...........___________________________________#', // row 10 (y=640)
            '##_____________________...........___________________________________#', // row 11 (y=704)
            '##_____________________~~~~~~~~~~~___________________________________#', // row 12 (y=768)
            '##___________________________________________________________________#', // row 13 (y=832)
            '##___________________________________________________________________#', // row 14 (y=896)
            '######################################################################'  // row 15 (y=960)
        ],
        oneWayPlatforms: [
            {
                id: 'plat_over_1',
                x: 36 * 64,       // 2304 (cols 34.5..37.5 -> 2208..2400)
                y: 5.5 * 64 + 10, // 362 (surface supérieure à y=352, +96px au-dessus du sol 448)
                width: 192,
                height: 20
            },
            {
                id: 'plat_over_2',
                x: 40.5 * 64,     // 2592 (cols 39..42 -> 2496..2688)
                y: 5.5 * 64 + 10, // 362 (surface supérieure à y=352)
                width: 192,
                height: 20
            },
            {
                id: 'plat_puzzle_step',
                x: 52.5 * 64 + 32, // 3392 (cols 52..53.5 -> 3328..3456)
                y: 5.5 * 64 + 10,  // 362 (surface supérieure à y=352, palier intermédiaire vers row 4)
                width: 128,
                height: 20
            }
        ],
        movingPlatforms: [
            {
                id: 'plat_move_1',
                x: 26 * 64 + 16, // 1680 (oscille 1600..1760 -> bords 1536..1824)
                y: 6 * 64 + 12,  // 396 (surface supérieure à y=384, alignée à col 22)
                width: 128,
                height: 24,
                axis: 'x',
                range: 80,
                speed: 1.35,
                startOffset: 0,
                oneWay: true
            },
            {
                id: 'plat_move_2',
                x: 30.5 * 64 + 8, // 1960 (bords 1896..2024, saut 72px depuis plat_move_1, 88px vers ladder_alt_2/col 34)
                y: 5.75 * 64,     // 368 (surface supérieure oscille 312..400)
                width: 128,
                height: 24,
                axis: 'y',
                range: 44,
                speed: 1.45,
                startOffset: 0.7,
                oneWay: true
            }
        ],
        ladders: [
            {
                id: 'ladder_entry',
                x: 5 * 64 + 32,  // 352
                topY: 160,       // hors HUD joueur (10..300, 10..145)
                bottomY: 7 * 64, // 448
                width: 48,
                hasTopCap: true
            },
            {
                id: 'ladder_alt_1',
                x: 23 * 64 + 32, // 1504
                topY: 6 * 64,    // 384 (aligné au rebord col 22)
                bottomY: 9 * 64, // 576 (aligné à la passerelle accessible basse)
                width: 48,
                hasTopCap: true
            },
            {
                id: 'ladder_alt_2',
                x: 33 * 64 + 32, // 2144
                topY: 7 * 64,    // 448 (aligné au sol col 34)
                bottomY: 9 * 64, // 576 (aligné à la passerelle accessible basse)
                width: 48,
                hasTopCap: true
            },
            {
                id: 'ladder_secret',
                x: 38 * 64 + 32, // 2464 (passe entre plat_over_1 et plat_over_2)
                topY: 3 * 64,    // 192 (aligné à l'alcôve secrète cols 39..45)
                bottomY: 7 * 64, // 448
                width: 48,
                hasTopCap: true
            },
            {
                id: 'ladder_puzzle',
                x: 54 * 64 + 32, // 3488 (à gauche du palier élevé cols 55..60)
                topY: 4 * 64,    // 256
                bottomY: 7 * 64, // 448
                width: 48,
                hasTopCap: true
            },
            {
                id: 'ladder_exit',
                x: 66 * 64 + 32, // 4256
                topY: 3 * 64,    // 192 (plateforme de sortie cols 65..67)
                bottomY: 7 * 64, // 448
                width: 48,
                hasTopCap: true
            }
        ],
        hazards: [
            {
                id: 'trap_timed_1',
                type: 'timed_spikes',
                x: 36 * 64 + 32,  // 2336
                y: 7 * 64 - 10,   // 438 (pose au sol y=448)
                width: 56,
                height: 20,
                periodMs: 2800,
                activeMs: 1050,
                telegraphMs: 650,
                phaseOffsetMs: 0,
                damage: 15
            },
            {
                id: 'trap_timed_2',
                type: 'timed_spikes',
                x: 39.5 * 64 + 32, // 2560
                y: 7 * 64 - 10,    // 438
                width: 56,
                height: 20,
                periodMs: 2800,
                activeMs: 1050,
                telegraphMs: 650,
                phaseOffsetMs: 1400,
                damage: 15
            },
            {
                id: 'pit_crossing',
                type: 'pit',
                x: 28.5 * 64,      // 1824 (couvre cols 23..33 -> 1472..2176)
                y: 12 * 64 + 32,   // 800
                width: 11 * 64,    // 704
                height: 64,
                damage: 15
            }
        ],
        levers: [
            {
                id: 'lever_west',
                x: 49 * 64 + 32, // 3168
                y: 7 * 64,       // 448
                targetDoorId: 'door_depths_sanctum',
                label: 'Levier Runique Ouest',
                flag: 'depths_lever_west',
                questGoal: { type: 'explore', target: 'depths_gate_unlocked' }
            },
            {
                id: 'lever_east',
                x: 57 * 64 + 32, // 3680
                y: 4 * 64,       // 256
                targetDoorId: 'door_depths_sanctum',
                label: 'Levier Runique Est',
                flag: 'depths_lever_east',
                questGoal: { type: 'explore', target: 'depths_gate_unlocked' }
            }
        ],
        doors: [
            {
                id: 'door_depths_sanctum',
                x: 62 * 64 + 32, // 4000
                y: 5.5 * 64,     // 352 (couvre rows 4..6 = y 256..448)
                width: 48,
                height: 192,
                requiredLevers: ['lever_west', 'lever_east'],
                flag: 'depths_door_sanctum_open',
                label: 'Porte du Sanctuaire'
            }
        ],
        checkpoints: [
            {
                id: 'cp_depths_mid',
                name: 'Brasero du Milieu',
                x: 44 * 64 + 32, // 2848
                y: 7 * 64,       // 448
                healAmount: 35
            }
        ],
        chests: [
            {
                id: 'secret_chest_depths',
                x: 44 * 64 + 32, // 2848
                y: 3 * 64,       // 192 (alcôve secrète)
                flag: 'depths_secret_chest_opened',
                gold: 45,
                xp: 60,
                items: [
                    { id: 'crystal', name: 'Cristal Runique', qty: 2, iconKey: 'item_crystal' },
                    { id: 'copper', name: 'Minerai de Cuivre', qty: 3, iconKey: 'item_copper' },
                    { id: 'potion', name: 'Potion de Soin', qty: 2, iconKey: 'item_potion' }
                ]
            }
        ],
        enemies: [
            {
                id: 'depths_slime_1',
                type: 'slime',
                x: 19 * 64,      // 1216 (sol sûr d'apprentissage row 7)
                y: 7 * 64,       // 448
                patrolMinX: 1056,
                patrolMaxX: 1312,
                hp: 30,
                damage: 8,
                xp: 20,
                gold: 8,
                loot: { id: 'fiber', name: 'Fibre sauvage', qty: 1, iconKey: 'item_fiber' }
            },
            {
                id: 'depths_spider_1',
                type: 'spider',
                x: 41.5 * 64,    // 2656 (garde l'alcôve secrète row 3)
                y: 3 * 64,       // 192
                patrolMinX: 2528,
                patrolMaxX: 2784,
                hp: 36,
                damage: 10,
                xp: 28,
                gold: 12,
                loot: { id: 'herb', name: 'Herbe Médicinale', qty: 1, iconKey: 'item_herb' }
            },
            {
                id: 'depths_skeleton_1',
                type: 'skeleton',
                x: 51 * 64,      // 3264 (garde lever_west)
                y: 7 * 64,       // 448
                patrolMinX: 3020,
                patrolMaxX: 3440,
                hp: 55,
                damage: 14,
                xp: 40,
                gold: 15,
                loot: { id: 'copper', name: 'Minerai de Cuivre', qty: 1, iconKey: 'item_copper' }
            },
            {
                id: 'depths_spirit_1',
                type: 'ancient_spirit',
                x: 58.5 * 64,    // 3744 (garde lever_east sur la plateforme haute)
                y: 4 * 64,       // 256
                patrolMinX: 3560,
                patrolMaxX: 3824,
                hp: 50,
                damage: 12,
                xp: 45,
                gold: 18,
                loot: { id: 'crystal', name: 'Cristal Runique', qty: 1, iconKey: 'item_crystal' }
            }
        ],
        decorProps: [
            { id: 'crystal_intro_1', texture: 'crystal_cluster', x: 8.5 * 64, y: 7 * 64 },
            { id: 'crystal_intro_2', texture: 'crystal_cluster', x: 11 * 64, y: 7 * 64 },
            { id: 'crystal_mid_1', texture: 'crystal_cluster', x: 43 * 64 + 32, y: 7 * 64 },
            { id: 'crystal_exit_1', texture: 'crystal_cluster', x: 64.5 * 64, y: 7 * 64 }
        ],
        exitPortal: {
            id: 'exit_portal_sanctuary',
            name: 'Remonter au Sanctuaire Ancien',
            x: 66 * 64 + 32, // 4256
            y: 3 * 64,       // 192
            width: 64,
            height: 80,
            targetMap: 'AncientSanctuary',
            targetSpawn: { x: 4.0, y: 3.1 }
        }
    }
};

if (typeof window !== 'undefined') {
    window.PlatformerMapsData = PlatformerMapsData;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlatformerMapsData;
}
