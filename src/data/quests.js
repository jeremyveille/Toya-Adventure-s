/**
 * Catalogue de quêtes pilotées par les données (sans ESM).
 * Compatible Navigateur (global QuestsData) et Node.js (CommonJS).
 */
const QuestsData = {
    first_steps: {
        id: 'first_steps',
        horizon: 'short',
        title: 'Premiers Pas dans la Clairière',
        desc: 'Parler à Eldrin sur le sentier de la Clairière.',
        status: 'not_started',
        stepIndex: 0,
        stepProgress: 0,
        stepRewards: {
            gather_materials: {
                xp: 25,
                items: [
                    { id: 'berry', name: 'Baie sauvage', qty: 2, iconKey: 'item_berry' }
                ],
                flag: 'r2_reward_gather',
                label: '+25 XP, Baie sauvage ×2'
            },
            defeat_trail_enemies: {
                xp: 25,
                gold: 15,
                flag: 'r2_reward_combat',
                label: '+25 XP, +15 Or'
            }
        },
        steps: [
            {
                id: 'talk_guide',
                title: 'Parler à Eldrin',
                objectiveText: 'Parler à Eldrin sur le sentier de la Clairière.',
                description: 'Parler à Eldrin sur le sentier de la Clairière.',
                type: 'talk',
                target: 'npc_guide_intro',
                count: 1
            },
            {
                id: 'explore_clearing',
                title: 'Explorer le bosquet de récolte',
                objectiveText: "Explorer le bosquet de récolte à l'est du chalet.",
                description: "Explorer le bosquet de récolte à l'est du chalet.",
                type: 'explore',
                target: 'clearing_peaceful',
                count: 1
            },
            {
                id: 'gather_materials',
                title: 'Récolter des matériaux',
                objectiveText: 'Récolter Bois ×3 et Pierre ×2 dans la clairière.',
                description: 'Récolter Bois ×3 et Pierre ×2 dans la clairière.',
                type: 'collect',
                target: ['wood', 'stone'],
                count: { wood: 3, stone: 2 },
                requirements: [
                    { id: 'wood', qty: 3, label: 'Bois' },
                    { id: 'stone', qty: 2, label: 'Pierre' }
                ],
                stepReward: {
                    xp: 25,
                    items: [
                        { id: 'berry', name: 'Baie sauvage', qty: 2, iconKey: 'item_berry' }
                    ],
                    flag: 'r2_reward_gather'
                }
            },
            {
                id: 'craft_reinforced_staff',
                title: 'Fabriquer le Bâton renforcé',
                objectiveText: "Fabriquer le Bâton renforcé à l'Établi central.",
                description: "Fabriquer le Bâton renforcé à l'Établi central.",
                type: 'craft',
                target: 'reinforced_staff',
                count: 1,
                countNeeded: 1,
                counterLabel: 'Bâton renforcé'
            },
            {
                id: 'defeat_trail_enemies',
                title: 'Sécuriser le Vieux Sentier',
                objectiveText: 'Vaincre 2 créatures agitées sur le Vieux Sentier.',
                description: 'Vaincre 2 créatures agitées sur le Vieux Sentier.',
                type: 'defeat',
                target: 'clearing_enemy',
                count: 2,
                countNeeded: 2,
                counterLabel: 'Ennemis vaincus',
                stepReward: {
                    xp: 25,
                    gold: 15,
                    flag: 'r2_reward_combat'
                }
            },
            {
                id: 'inspect_clearing_stele',
                title: 'Examiner la stèle runique',
                objectiveText: 'Examiner la stèle runique au bout du Vieux Sentier.',
                description: 'Examiner la stèle runique au bout du Vieux Sentier.',
                type: 'explore',
                target: 'clearing_stele',
                count: 1
            }
        ],
        reward: {
            xp: 60,
            gold: 25,
            unlockQuest: 'leave_clearing',
            items: [
                { id: 'potion', name: 'Potion de Soin', qty: 1, iconKey: 'item_potion' }
            ]
        }
    },
    leave_clearing: {
        id: 'leave_clearing',
        horizon: 'short',
        title: 'Quitter la Clairière des Premiers Pas',
        desc: 'Emprunter la sortie de la Clairière des Premiers Pas',
        status: 'not_started',
        stepIndex: 0,
        stepProgress: 0,
        steps: [
            {
                id: 'exit_clearing',
                title: 'Quitter la Clairière des Premiers Pas',
                objectiveText: 'Emprunter la sortie de la Clairière des Premiers Pas',
                description: 'Emprunter la sortie de la Clairière des Premiers Pas',
                type: 'explore',
                target: 'clearing_exit',
                count: 1
            }
        ],
        reward: {
            xp: 30,
            gold: 10
        }
    },
    q1: {
        id: 'q1',
        horizon: 'short',
        title: "L'Eveil du Héros",
        desc: "Parlez à l'Ancien du village.",
        status: 'active',
        goalType: 'talk',
        goalTarget: 'npc1'
    },
    sanctuary_forge: {
        id: 'sanctuary_forge',
        horizon: 'medium',
        title: 'Les Runes du Sanctuaire',
        desc: "Activer l'Autel Runique du Sanctuaire Ancien (au sud du pont)",
        status: 'not_started',
        stepIndex: 0,
        stepProgress: 0,
        steps: [
            {
                id: 'activate_altar',
                title: "Activer l'Autel Runique",
                objectiveText: "Extraire un Cristal et activer l'Autel du Sanctuaire Ancien",
                type: 'explore',
                target: 'sanctuary_altar'
            },
            {
                id: 'return_borin',
                title: 'Retourner voir Borin',
                objectiveText: 'Montrer votre Épée de Fer à Borin le Forgeron',
                type: 'talk',
                target: 'npc_blacksmith'
            }
        ],
        reward: {
            xp: 100,
            gold: 40,
            unlockRecipes: ['amulet_sun'],
            items: [
                { id: 'potion', name: 'Potion de Soin', qty: 2, iconKey: 'item_potion' }
            ]
        }
    },
    guardian_trial: {
        id: 'guardian_trial',
        horizon: 'long',
        title: "L'Épreuve du Gardien",
        desc: 'Terrasser le Gardien des Lieux dans les Ruines du Sud',
        status: 'not_started',
        stepIndex: 0,
        stepProgress: 0,
        steps: [
            {
                id: 'defeat_boss_guardian',
                title: 'Vaincre le Gardien des Lieux',
                objectiveText: 'Préparez votre équipement et vainquez le Gardien des Lieux (Ruines du Sud)',
                type: 'defeat',
                target: 'boss_guardian',
                countNeeded: 1,
                counterLabel: 'Gardien vaincu'
            }
        ],
        reward: {
            xp: 120,
            gold: 60,
            items: [
                { id: 'food_stew', name: 'Ragoût du Voyageur', qty: 2, iconKey: 'item_food_stew' }
            ]
        }
    },
    forgotten_depths: {
        id: 'forgotten_depths',
        horizon: 'short',
        title: 'Les Profondeurs Oubliées',
        desc: 'Descendre dans les Profondeurs Oubliées du Sanctuaire Ancien.',
        status: 'not_started',
        stepIndex: 0,
        stepProgress: 0,
        steps: [
            {
                id: 'descend_depths',
                title: 'Descendre dans les profondeurs',
                objectiveText: 'Descendre dans les Profondeurs Oubliées du Sanctuaire Ancien.',
                description: 'Descendre dans les Profondeurs Oubliées du Sanctuaire Ancien.',
                type: 'explore',
                target: 'depths_entry',
                count: 1
            },
            {
                id: 'unlock_sanctum_gate',
                title: 'Ouvrir la porte runique',
                objectiveText: 'Actionner les 2 leviers runiques pour déverrouiller la sortie.',
                description: 'Actionner les 2 leviers runiques pour déverrouiller la sortie.',
                type: 'explore',
                target: 'depths_gate_unlocked',
                count: 2,
                countNeeded: 2,
                counterLabel: 'Leviers'
            },
            {
                id: 'return_to_sanctuary',
                title: 'Remonter au Sanctuaire',
                objectiveText: 'Rejoindre la sortie vers le Sanctuaire Ancien.',
                description: 'Rejoindre la sortie vers le Sanctuaire Ancien.',
                type: 'explore',
                target: 'depths_exit_sanctuary',
                count: 1
            }
        ],
        reward: {
            xp: 100,
            gold: 45,
            items: [
                { id: 'potion', name: 'Potion de Soin', qty: 2, iconKey: 'item_potion' }
            ]
        }
    }
};

if (typeof window !== 'undefined') {
    window.QuestsData = QuestsData;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = QuestsData;
}
