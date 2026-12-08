/**
 * Configuration globale du jeu
 * Regroupe les données statiques (quêtes, recettes) pour séparer la logique métier des données.
 */
const GameConfig = {
    initialPlayerState: {
        level: 1,
        xp: 0,
        hp: 100,
        maxHp: 100,
        mp: 50,
        maxMp: 50,
        stamina: 100,
        maxStamina: 100,
        gold: 0,
        damage: 20
    },
    initialEquipment: {
        weapon: null,
        armor: null,
        tool: null,
        accessory: null
    },
    initialAccessibility: {
        cameraShakeEnabled: true,
        reducedMotion: false,
        uiScale: 1.0,
        textScale: 1.0,
        cameraZoom: 1.0,
        cameraSpeed: 0.14,
        musicVolume: 0.55,
        sfxVolume: 0.85,
        jumpAssistEnabled: false
    },
    platformerDefaults: {
        gravityY: 980,
        moveSpeed: 230,
        sprintSpeed: 300,
        groundAccel: 1850,
        groundDecel: 2200,
        airAccel: 1200,
        airDecel: 420,
        jumpVelocity: -490,
        coyoteTimeMs: 115,
        jumpBufferMs: 135,
        jumpCutMultiplier: 0.55,
        climbSpeed: 155,
        dodgeSpeed: 390,
        dodgeDurationMs: 220,
        dodgeCooldownMs: 560,
        dodgeCost: 24,
        maxVelocityX: 420,
        maxVelocityY: 760,
        ledgeSnapPx: 14,
        pitPenaltyHp: 15,
        cameraLookaheadPx: 56,
        cameraLerp: 0.12
    },
    skills: {
        slash: {
            id: 'slash',
            name: 'Frappe',
            shortLabel: 'ATQ',
            iconKey: 'skill_slash',
            mode: 'instant',
            mpCost: 0,
            staminaCost: 0,
            cooldownMs: 360,
            desc: 'Frappe de mêlée (combo 3 coups). Clic ennemi pour engager.'
        },
        whirlwind: {
            id: 'whirlwind',
            name: 'Tourbillon',
            shortLabel: 'TRB',
            iconKey: 'skill_shield',
            mode: 'self_aoe',
            mpCost: 10,
            staminaCost: 0,
            cooldownMs: 4000,
            radius: 92,
            damageMult: 1.45,
            desc: 'Fauche tous les ennemis autour de Toya (1.45x ATQ + recul).'
        },
        runic_wave: {
            id: 'runic_wave',
            name: 'Onde Runique',
            shortLabel: 'AoE',
            iconKey: 'skill_bow',
            mode: 'aoe',
            mpCost: 15,
            staminaCost: 0,
            cooldownMs: 6000,
            range: 240,
            radius: 74,
            damageMult: 1.7,
            desc: 'Zone ciblée à la souris. Clic G : lancer, Clic D : annuler.'
        },
        dodge: {
            id: 'dodge',
            name: 'Esquive',
            shortLabel: 'ESQ',
            iconKey: 'skill_dodge',
            mode: 'dodge',
            mpCost: 0,
            staminaCost: 24,
            cooldownMs: 560,
            desc: 'Roulade invincible vers le curseur (aussi sur Clic Droit).'
        },
        heal: {
            id: 'heal',
            name: 'Soin',
            shortLabel: 'SOIN',
            iconKey: 'skill_heal',
            mode: 'consumable',
            mpCost: 0,
            staminaCost: 0,
            cooldownMs: 800,
            desc: 'Consomme Ragoût, Potion ou Baie pour restaurer vos PV.'
        }
    },
    skillTree: [
        { id: 'blade_mastery', name: 'Maîtrise Lame', cost: 1, requires: null, bonus: '+6 ATQ permanent', branch: 'combat' },
        { id: 'whirlwind_wide', name: 'Tourbillon Étendu', cost: 1, requires: 'blade_mastery', bonus: '+28 px rayon & +15% dégâts', branch: 'combat' },
        { id: 'runic_power', name: 'Puissance Runique', cost: 1, requires: null, bonus: '+30% Onde AoE & -3 PM', branch: 'magic' },
        { id: 'light_step', name: 'Pas Léger', cost: 1, requires: null, bonus: '-8 END coût Esquive', branch: 'agility' },
        { id: 'expert_gatherer', name: 'Récolteur Expert', cost: 1, requires: null, bonus: '+1 rendement récolte', branch: 'craft' },
        { id: 'vitality', name: 'Vitalité', cost: 1, requires: null, bonus: '+25 PV max & soin', branch: 'survival' }
    ],
    initialUnlockedRecipes: ["bridge", "potion", "hatchet", "reinforced_staff", "pickaxe_miner", "armor_leather", "food_stew"],
    resources: {
        "wood": { id: "wood", name: "Bois", category: "wood", rarity: "common", biome: "meadow", iconKey: "item_wood" },
        "stone": { id: "stone", name: "Pierre", category: "stone", rarity: "common", biome: "meadow", iconKey: "item_stone" },
        "herb": { id: "herb", name: "Herbe Médicinale", category: "plant", rarity: "common", biome: "meadow", iconKey: "item_herb" },
        "fiber": { id: "fiber", name: "Fibre sauvage", category: "plant", rarity: "common", biome: "clearing", iconKey: "item_fiber" },
        "berry": { id: "berry", name: "Baie sauvage", category: "food", rarity: "common", biome: "clearing", iconKey: "item_berry" },
        "copper": { id: "copper", name: "Minerai de Cuivre", category: "ore", rarity: "uncommon", biome: "dungeon", iconKey: "item_copper" },
        "crystal": { id: "crystal", name: "Cristal Runique", category: "crystal", rarity: "rare", biome: "dungeon", iconKey: "item_crystal" }
    },
    initialQuests: [
        { 
            id: "q1", 
            title: "L'Eveil du Héros", 
            desc: "Parlez à l'Ancien du village.", 
            status: "active",
            goalType: "talk",
            goalTarget: "npc1"
        }
    ],
    recipes: {
        "bridge": { name: "Pont en Bois", cost: [{id: "wood", qty: 5}], result: {id: "bridge", name: "Pont en Bois", qty: 1, iconKey: "item_bridge"} },
        "potion": { name: "Potion de Soin", cost: [{id: "wood", qty: 2}, {id: "stone", qty: 1}], result: {id: "potion", name: "Potion de Soin", qty: 1, iconKey: "item_potion"} },
        "hatchet": { name: "Hachette de Récolte", cost: [{id: "wood", qty: 2}, {id: "stone", qty: 1}, {id: "herb", qty: 1}], result: {id: "hatchet", name: "Hachette de Récolte", qty: 1, iconKey: "item_hatchet", slot: "tool", harvestBonus: 1} },
        "reinforced_staff": { id: "reinforced_staff", name: "Bâton renforcé", cost: [{id: "wood", qty: 2}, {id: "stone", qty: 1}], result: {id: "reinforced_staff", name: "Bâton renforcé", qty: 1, iconKey: "item_reinforced_staff", slot: "weapon", damageBonus: 10} },
        "pickaxe_miner": { id: "pickaxe_miner", name: "Pioche de Mineur", cost: [{id: "stone", qty: 2}, {id: "wood", qty: 2}], result: {id: "pickaxe_miner", name: "Pioche de Mineur", qty: 1, iconKey: "equip_icon_pickaxe_miner", slot: "tool", harvestBonus: 1} },
        "armor_leather": { id: "armor_leather", name: "Armure de Cuir", cost: [{id: "fiber", qty: 3}, {id: "wood", qty: 2}], result: {id: "armor_leather", name: "Armure de Cuir", qty: 1, iconKey: "equip_icon_armor_leather", slot: "armor", defenseBonus: 5} },
        "food_stew": { id: "food_stew", name: "Ragoût forestier", cost: [{id: "berry", qty: 2}, {id: "herb", qty: 1}], result: {id: "food_stew", name: "Ragoût du Voyageur", qty: 1, iconKey: "item_food_stew"} },
        "sword_iron": { id: "sword_iron", name: "Épée de Fer", cost: [{id: "copper", qty: 2}, {id: "wood", qty: 1}], result: {id: "sword_iron", name: "Épée de Fer", qty: 1, iconKey: "equip_icon_sword_iron", slot: "weapon", damageBonus: 18} },
        "amulet_sun": { id: "amulet_sun", name: "Amulette Solaire", cost: [{id: "crystal", qty: 1}, {id: "copper", qty: 1}, {id: "herb", qty: 1}], result: {id: "amulet_sun", name: "Amulette Solaire", qty: 1, iconKey: "equip_icon_amulet_sun", slot: "accessory", damageBonus: 5, defenseBonus: 4} }
    }
};

// Permet l'import dans Node.js pour les tests, tout en fonctionnant dans le navigateur (pas de module bundler)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameConfig;
}
