/**
 * Catalogue de quêtes pilotées par les données (sans ESM).
 * Compatible Navigateur (global QuestsData) et Node.js (CommonJS).
 */
const QuestsData = {
    first_steps: {
        id: 'first_steps',
        horizon: 'short',
        title: 'Premiers Pas dans la Clairière',
        desc: 'Explorer les environs',
        status: 'not_started',
        stepIndex: 0,
        stepProgress: 0,
        steps: [
            {
                id: 'explore_clearing',
                title: 'Explorer les environs',
                objectiveText: 'Explorer les environs',
                type: 'explore',
                target: 'clearing_explore'
            },
            {
                id: 'gather_materials',
                title: 'Récolter des matériaux',
                objectiveText: 'Récolter Bois ×3 et Pierre ×2',
                type: 'collect',
                requirements: [
                    { id: 'wood', qty: 3, label: 'Bois' },
                    { id: 'stone', qty: 2, label: 'Pierre' }
                ]
            },
            {
                id: 'return_workbench',
                title: 'Retourner voir le Guide',
                objectiveText: "Retourner voir le Guide près de l'établi",
                type: 'talk',
                target: 'npc_guide_intro'
            },
            {
                id: 'craft_reinforced_staff',
                title: 'Fabriquer le Bâton renforcé',
                objectiveText: "Fabriquer le Bâton renforcé à l'établi",
                type: 'craft',
                target: 'reinforced_staff',
                countNeeded: 1,
                counterLabel: 'Bâton renforcé'
            },
            {
                id: 'talk_open_passage',
                title: 'Ouvrir le passage',
                objectiveText: 'Parler au Guide pour ouvrir le passage',
                type: 'talk',
                target: 'npc_guide_intro'
            },
            {
                id: 'explore_old_trail',
                title: 'Explorer le vieux sentier',
                objectiveText: 'Explorer le vieux sentier',
                type: 'explore',
                target: 'old_trail'
            },
            {
                id: 'defeat_trail_enemies',
                title: 'Sécuriser le vieux sentier',
                objectiveText: 'Vaincre les ennemis du vieux sentier',
                type: 'defeat',
                target: 'clearing_enemy',
                countNeeded: 2,
                counterLabel: 'Ennemis vaincus'
            },
            {
                id: 'return_final_reward',
                title: 'Récompense du Guide',
                objectiveText: 'Retourner voir le Guide pour votre récompense',
                type: 'talk',
                target: 'npc_guide_intro'
            }
        ],
        reward: {
            xp: 60,
            gold: 25,
            unlockQuest: 'leave_clearing',
            items: [
                { id: 'berry', name: 'Baie sauvage', qty: 2, iconKey: 'item_berry' }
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
                type: 'explore',
                target: 'clearing_exit'
            }
        ],
        reward: {
            xp: 100,
            gold: 50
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
    }
};

if (typeof window !== 'undefined') {
    window.QuestsData = QuestsData;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = QuestsData;
}
