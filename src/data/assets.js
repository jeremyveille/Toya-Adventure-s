/**
 * src/data/assets.js
 * Central Asset Manifest & 2.5D Spatial Configuration
 * Compatible with Browser (global window) and Node.js (CommonJS).
 */

const ASSET_KEYS = {
    // Items & Icons
    ITEM_WOOD: 'item_wood',
    ITEM_STONE: 'item_stone',
    ITEM_POTION: 'item_potion',
    ITEM_BRIDGE: 'item_bridge',
    ITEM_COINS: 'item_coins',
    ITEM_SWORD_UPGRADE: 'item_sword_upgrade',
    ITEM_TROPHY: 'item_trophy',
    ITEM_HERB: 'item_herb',
    ITEM_HATCHET: 'item_hatchet',
    ITEM_FIBER: 'item_fiber',
    ITEM_BERRY: 'item_berry',
    ITEM_REINFORCED_STAFF: 'item_reinforced_staff',
    ITEM_COPPER: 'item_copper',
    ITEM_IRON: 'item_iron',
    ITEM_CRYSTAL: 'item_crystal',
    ITEM_MUSHROOM: 'item_mushroom',
    ITEM_RARE_ORE: 'item_rare_ore',
    ITEM_MAGIC_ESSENCE: 'item_magic_essence',
    ITEM_DAGGER_IRON: 'item_dagger_iron',
    ITEM_FISHING_ROD: 'item_fishing_rod',
    ITEM_FOOD_STEW: 'item_food_stew',

    // Harvestable World Resource Nodes (4 visual states: available, harvesting, depleted, respawning)
    RES_WOOD_STATES: 'res_wood_states',
    RES_STONE_STATES: 'res_stone_states',
    RES_COPPER_STATES: 'res_copper_states',
    RES_IRON_STATES: 'res_iron_states',
    RES_CRYSTAL_STATES: 'res_crystal_states',
    RES_FIBER_STATES: 'res_fiber_states',
    RES_HERB_STATES: 'res_herb_states',
    RES_MUSHROOM_STATES: 'res_mushroom_states',
    RES_RARE_ORE_STATES: 'res_rare_ore_states',
    RES_MAGIC_ESSENCE_STATES: 'res_magic_essence_states',

    // Modular Equipment Icons & Toya Overlay Layers (SpriteKiln SK_LayerExtract)
    EQUIP_ICON_SWORD_IRON: 'equip_icon_sword_iron',
    EQUIP_ICON_AXE_WOODCUTTER: 'equip_icon_axe_woodcutter',
    EQUIP_ICON_PICKAXE_MINER: 'equip_icon_pickaxe_miner',
    EQUIP_ICON_BOW_HUNTER: 'equip_icon_bow_hunter',
    EQUIP_ICON_STAFF_ARCANE: 'equip_icon_staff_arcane',
    EQUIP_ICON_SHIELD_OAK: 'equip_icon_shield_oak',
    EQUIP_ICON_HELMET_IRON: 'equip_icon_helmet_iron',
    EQUIP_ICON_ARMOR_LEATHER: 'equip_icon_armor_leather',
    EQUIP_ICON_BOOTS_TRAVELER: 'equip_icon_boots_traveler',
    EQUIP_ICON_CAPE_CRIMSON: 'equip_icon_cape_crimson',
    EQUIP_ICON_BAG_ADVENTURER: 'equip_icon_bag_adventurer',
    EQUIP_ICON_AMULET_SUN: 'equip_icon_amulet_sun',

    EQUIP_LAYER_SWORD_IRON: 'equip_layer_sword_iron',
    EQUIP_LAYER_AXE_WOODCUTTER: 'equip_layer_axe_woodcutter',
    EQUIP_LAYER_PICKAXE_MINER: 'equip_layer_pickaxe_miner',
    EQUIP_LAYER_BOW_HUNTER: 'equip_layer_bow_hunter',
    EQUIP_LAYER_STAFF_ARCANE: 'equip_layer_staff_arcane',
    EQUIP_LAYER_SHIELD_OAK: 'equip_layer_shield_oak',
    EQUIP_LAYER_HELMET_IRON: 'equip_layer_helmet_iron',
    EQUIP_LAYER_ARMOR_LEATHER: 'equip_layer_armor_leather',
    EQUIP_LAYER_BOOTS_TRAVELER: 'equip_layer_boots_traveler',
    EQUIP_LAYER_CAPE_CRIMSON: 'equip_layer_cape_crimson',
    EQUIP_LAYER_BAG_ADVENTURER: 'equip_layer_bag_adventurer',
    EQUIP_LAYER_AMULET_SUN: 'equip_layer_amulet_sun',

    // Terrain Tilesets (64x64 top-down + Dual-Grid 15-piece wang16 SpriteKiln ComfyUI)
    TILESET_MEADOW_DIRT: 'tileset_meadow_dirt',
    TILESET_BIOMES_ATLAS: 'tileset_biomes_atlas',
    TILESET_GRASS_DIRT_DUALGRID: 'tileset_grass_dirt_dualgrid',
    TILESET_WATER_BANK_DUALGRID: 'tileset_water_bank_dualgrid',
    TILESET_GRASS_SAND_DUALGRID: 'tileset_grass_sand_dualgrid',
    TILESET_GRASS_COBBLE_DUALGRID: 'tileset_grass_cobble_dualgrid',
    TILESET_FOREST_DIRT_DUALGRID: 'tileset_forest_dirt_dualgrid',
    TILESET_CLIFF_AUTOTILE: 'tileset_cliff_autotile',
    TILESET_DUNGEON_CLIFF: 'tileset_dungeon_cliff',
    TILESET_PLATFORMER_CAVERN: 'platformer_cavern_64',

    // Platformer Parallax & Mechanisms (assets/platformer/)
    BG_CAVERN_FAR: 'bg_cavern_far',
    BG_CAVERN_MID: 'bg_cavern_mid',
    BG_CAVERN_NEAR: 'bg_cavern_near',
    PROP_MOVING_PLATFORM: 'platformer_moving_platform',
    PROP_PLATFORMER_LADDER: 'platformer_ladder',
    PROP_CHAIN_TILE: 'platformer_chain_tile',
    PROP_SPIKES_SHEET: 'platformer_spikes_sheet',
    PROP_LEVER_SHEET: 'platformer_lever_sheet',
    PROP_LOCKED_DOOR_SHEET: 'platformer_locked_door_sheet',
    PROP_CHECKPOINT_SHEET: 'platformer_checkpoint_sheet',
    PROP_CRYSTAL_CLUSTER: 'crystal_cluster',
    PROP_LADDER_HATCH_DOWN: 'prop_ladder_hatch_down',
    PROP_LADDER_HATCH_UP: 'prop_ladder_hatch_up',
    PROP_PLATFORMER_EXIT_PORTAL: 'platformer_exit_portal',

    // Environmental Props & Interactables
    PROP_TREE_LARGE: 'prop_tree_large',
    PROP_TREE_OAK_VAR1: 'prop_tree_oak_var1',
    PROP_TREE_OAK_VAR2: 'prop_tree_oak_var2',
    PROP_TREE_SMALL: 'prop_tree_small',
    PROP_TREE_SMALL_VAR1: 'prop_tree_small_var1',
    PROP_TREE_PINE: 'prop_tree_pine',
    PROP_TREE_PINE_VAR1: 'prop_tree_pine_var1',
    PROP_TREE_DEAD: 'prop_tree_dead',
    PROP_TREE_HARVESTABLE: 'prop_tree_harvestable',
    PROP_BUSH: 'prop_bush',
    PROP_BUSH_BERRY: 'prop_bush_berry',
    PROP_FERN: 'prop_fern',
    PROP_HERB_PATCH: 'prop_herb_patch',
    PROP_ROCK: 'prop_rock',
    PROP_ROCK_LARGE: 'prop_rock_large',
    PROP_ROCK_SMALL: 'prop_rock_small',
    PROP_CANOPY_WALL: 'prop_canopy_wall',
    PROP_FLOWER_PATCH: 'prop_flower_patch',
    PROP_FLOWER_WILD: 'prop_flower_wild',
    PROP_MUSHROOM_PATCH: 'prop_mushroom_patch',
    PROP_ROOTS: 'prop_roots',
    PROP_VINES: 'prop_vines',
    PROP_RARE_PLANT: 'prop_rare_plant',
    PROP_RUIN: 'prop_ruin',
    PROP_CHEST_CLOSED: 'prop_chest_closed',
    PROP_CHEST_OPENED: 'prop_chest_opened',
    PROP_HOUSE: 'prop_house',
    PROP_HOUSE_ALT: 'prop_house_alt',
    PROP_INN: 'prop_inn',
    PROP_FORGE: 'prop_forge',
    PROP_CRAFT_ATELIER: 'prop_craft_atelier',
    PROP_MERCHANT_STALL: 'prop_merchant_stall',
    PROP_WAREHOUSE: 'prop_warehouse',
    PROP_BRIDGE_WOOD: 'prop_bridge_wood',
    PROP_BRIDGE_STONE: 'prop_bridge_stone',
    PROP_WELL: 'prop_well',
    PROP_BARREL: 'prop_barrel',
    PROP_CRATE: 'prop_crate',
    PROP_LANTERN: 'prop_lantern',
    PROP_STATUE: 'prop_statue',
    PROP_ALTAR: 'prop_altar',
    PROP_CAVE_ENTRANCE: 'prop_cave_entrance',
    PROP_DUNGEON_ENTRANCE: 'prop_dungeon_entrance',
    PROP_CLIFF: 'prop_cliff',
    PROP_SIGN: 'prop_sign',
    PROP_FENCE: 'prop_fence',
    PROP_WALL: 'prop_wall',
    PROP_SHADOW: 'prop_shadow',
    PROP_SHADOW_LARGE: 'prop_shadow_large',
    PROP_STUMP: 'prop_stump',
    PROP_STUMP_MOSSY: 'prop_stump_mossy',
    PROP_WORKBENCH: 'prop_workbench',
    PROP_GATE_CLOSED: 'prop_gate_closed',
    PROP_GATE_OPEN: 'prop_gate_open',
    PROP_CAMPFIRE: 'prop_campfire',
    PROP_TABLE: 'prop_table',
    PROP_CHAIR: 'prop_chair',
    PROP_BOOKSHELF: 'prop_bookshelf',
    PROP_RUG: 'prop_rug',
    PROP_WATERFALL_SHEET: 'prop_waterfall_sheet',

    // Characters & NPCs
    HERO: 'hero',
    TOYA_MASTER_REF: 'toya_master_ref',
    TOYA_SPRITESHEET: 'toya_spritesheet',
    TOYA_IDLE_8DIR: 'toya_idle_8dir',
    TOYA_WALK_8DIR: 'toya_walk_8dir',
    TOYA_RUN_8DIR: 'toya_run_8dir',
    TOYA_PLATFORMER_SHEET: 'toya_platformer_sheet',
    TOYA_ATTACK_SWORD: 'toya_attack_sword',
    TOYA_ATTACK_RANGED: 'toya_attack_ranged',
    TOYA_DODGE: 'toya_dodge',
    TOYA_BLOCK: 'toya_block',
    TOYA_HURT: 'toya_hurt',
    TOYA_DEATH: 'toya_death',
    TOYA_HARVEST_WOOD: 'toya_harvest_wood',
    TOYA_HARVEST_MINE: 'toya_harvest_mine',
    TOYA_HARVEST_HERB: 'toya_harvest_herb',
    TOYA_INTERACT: 'toya_interact',
    TOYA_CRAFT: 'toya_craft',
    TOYA_POTION: 'toya_potion',
    TOYA_TOOL: 'toya_tool',
    TOYA_FISH: 'toya_fish',
    TOYA_VICTORY: 'toya_victory',
    TOYA_ATTACK_HEAVY: 'toya_attack_heavy',
    TOYA_CAST: 'toya_cast',
    NPC_GUIDE: 'npc_guide',
    NPC_ELDER: 'npc_elder',
    NPC_VILLAGER: 'npc_villager',
    NPC_BLACKSMITH: 'npc_blacksmith',
    NPC_MERCHANT: 'npc_merchant',
    NPC_ARTISAN: 'npc_artisan',
    NPC_GUARD: 'npc_guard',
    NPC_EXPLORER: 'npc_explorer',
    NPC_ALCHEMIST: 'npc_alchemist',
    NPC_FARMER: 'npc_farmer',
    NPC_LUMBERJACK: 'npc_lumberjack',
    NPC_MINER: 'npc_miner',
    NPC_FISHER: 'npc_fisher',
    NPC_CHILD: 'npc_child',
    NPC_HEALER: 'npc_healer',
    NPC_COOK: 'npc_cook',
    NPC_WARRIOR: 'npc_warrior',
    NPC_ROGUE: 'npc_rogue',
    NPC_DRUID: 'npc_druid',
    NPC_GUIDE_SHEET: 'npc_guide_sheet',
    NPC_ELDER_SHEET: 'npc_elder_sheet',
    NPC_VILLAGER_SHEET: 'npc_villager_sheet',
    NPC_BLACKSMITH_SHEET: 'npc_blacksmith_sheet',
    NPC_MERCHANT_SHEET: 'npc_merchant_sheet',
    NPC_ARTISAN_SHEET: 'npc_artisan_sheet',
    NPC_GUARD_SHEET: 'npc_guard_sheet',
    NPC_EXPLORER_SHEET: 'npc_explorer_sheet',
    NPC_ALCHEMIST_SHEET: 'npc_alchemist_sheet',
    NPC_FARMER_SHEET: 'npc_farmer_sheet',
    NPC_LUMBERJACK_SHEET: 'npc_lumberjack_sheet',
    NPC_MINER_SHEET: 'npc_miner_sheet',
    NPC_FISHER_SHEET: 'npc_fisher_sheet',
    NPC_CHILD_SHEET: 'npc_child_sheet',
    NPC_HEALER_SHEET: 'npc_healer_sheet',
    NPC_COOK_SHEET: 'npc_cook_sheet',
    NPC_WARRIOR_SHEET: 'npc_warrior_sheet',
    NPC_ROGUE_SHEET: 'npc_rogue_sheet',
    NPC_DRUID_SHEET: 'npc_druid_sheet',

    // Monsters & Bosses (+ 6-frame animation sheets)
    MONSTER_SLIME: 'monster_slime',
    MONSTER_SLIME_SHEET: 'monster_slime_sheet',
    MONSTER_SHOOTER: 'monster_shooter',
    MONSTER_SHOOTER_SHEET: 'monster_shooter_sheet',
    MONSTER_BOSS: 'monster_boss',
    MONSTER_BOSS_SHEET: 'monster_boss_sheet',
    MONSTER_FOREST_CREATURE: 'monster_forest_creature',
    MONSTER_FOREST_CREATURE_SHEET: 'monster_forest_creature_sheet',
    MONSTER_WOLF: 'monster_wolf',
    MONSTER_WOLF_SHEET: 'monster_wolf_sheet',
    MONSTER_BOAR: 'monster_boar',
    MONSTER_BOAR_SHEET: 'monster_boar_sheet',
    MONSTER_SPIDER: 'monster_spider',
    MONSTER_SPIDER_SHEET: 'monster_spider_sheet',
    MONSTER_BANDIT: 'monster_bandit',
    MONSTER_BANDIT_SHEET: 'monster_bandit_sheet',
    MONSTER_SKELETON: 'monster_skeleton',
    MONSTER_SKELETON_SHEET: 'monster_skeleton_sheet',
    MONSTER_FIRE_ELEMENTAL: 'monster_fire_elemental',
    MONSTER_FIRE_ELEMENTAL_SHEET: 'monster_fire_elemental_sheet',
    MONSTER_WHELP_DRAGON: 'monster_whelp_dragon',
    MONSTER_WHELP_DRAGON_SHEET: 'monster_whelp_dragon_sheet',
    MONSTER_GOLEM: 'monster_golem',
    MONSTER_GOLEM_SHEET: 'monster_golem_sheet',
    MONSTER_ANCIENT_SPIRIT: 'monster_ancient_spirit',
    MONSTER_ANCIENT_SPIRIT_SHEET: 'monster_ancient_spirit_sheet',
    MONSTER_MINI_BOSS: 'monster_mini_boss',
    MONSTER_MINI_BOSS_SHEET: 'monster_mini_boss_sheet',
    ENEMY_SLIME_SIDE_SHEET: 'enemy_slime_side_sheet',
    ENEMY_SPIDER_SIDE_SHEET: 'enemy_spider_side_sheet',
    ENEMY_SKELETON_SIDE_SHEET: 'enemy_skeleton_side_sheet',
    ENEMY_ANCIENT_SPIRIT_SIDE_SHEET: 'enemy_ancient_spirit_side_sheet',
    ENEMY_LEGACY: 'enemy',

    // UI & VFX
    BATTLE_BG: 'battle_bg',
    UI_PANEL: 'ui_panel',
    UI_FRAME: 'ui_frame',
    UI_BADGE_BANNER: 'ui_badge_banner',
    UI_SLOT: 'ui_slot',
    UI_EQUIP_FRAME: 'ui_equip_frame',
    UI_BAR_HP: 'ui_bar_hp',
    UI_BAR_MP: 'ui_bar_mp',
    UI_QUEST_JOURNAL: 'ui_quest_journal',
    UI_WORLDMAP_FRAME: 'ui_worldmap_frame',
    UI_MINIMAP_FRAME: 'ui_minimap_frame',
    UI_HUD_FRAME: 'ui_hud_frame',
    UI_DIALOGUE_FRAME: 'ui_dialogue_frame',
    UI_TOYA_PORTRAIT: 'ui_toya_portrait',
    UI_SKILL_SLASH: 'skill_slash',
    UI_SKILL_BOW: 'skill_bow',
    UI_SKILL_DODGE: 'skill_dodge',
    UI_SKILL_SHIELD: 'skill_shield',
    UI_SKILL_GATHER: 'skill_gather',
    UI_SKILL_HEAL: 'skill_heal',
    VFX_LEAF: 'vfx_leaf',
    VFX_BUTTERFLY: 'vfx_butterfly',
    VFX_BIRD: 'vfx_bird',
    VFX_SLASH: 'vfx_slash',
    VFX_IMPACT: 'vfx_impact',
    VFX_MAGIC: 'vfx_magic',
    VFX_HEAL: 'vfx_heal',
    VFX_DUST: 'vfx_dust',
    VFX_HARVEST: 'vfx_harvest',
    VFX_FIRE: 'vfx_fire',
    VFX_LEVELUP: 'vfx_levelup'
};

const ASSET_MANIFEST = {
    // ==========================================
    // 1. ITEMS & INVENTORY ICONS (assets/items/)
    // ==========================================
    [ASSET_KEYS.ITEM_WOOD]: {
        key: ASSET_KEYS.ITEM_WOOD,
        path: 'assets/items/wood.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Bois',
        desc: 'Matériau de construction de base récolté sur les buissons.'
    },
    [ASSET_KEYS.ITEM_STONE]: {
        key: ASSET_KEYS.ITEM_STONE,
        path: 'assets/items/stone.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Pierre',
        desc: 'Roche solide récoltée sur les blocs rocheux.'
    },
    [ASSET_KEYS.ITEM_POTION]: {
        key: ASSET_KEYS.ITEM_POTION,
        path: 'assets/items/potion.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Potion de Soin',
        desc: 'Restaure jusqu\'à 30 points de vie.'
    },
    [ASSET_KEYS.ITEM_BRIDGE]: {
        key: ASSET_KEYS.ITEM_BRIDGE,
        path: 'assets/items/bridge.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Pont en Bois',
        desc: 'Permet de traverser la rivière vers les terres sauvages.'
    },
    [ASSET_KEYS.ITEM_COINS]: {
        key: ASSET_KEYS.ITEM_COINS,
        path: 'assets/items/coins.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Pièces d\'Or',
        desc: 'Monnaie utilisée pour le commerce.'
    },
    [ASSET_KEYS.ITEM_SWORD_UPGRADE]: {
        key: ASSET_KEYS.ITEM_SWORD_UPGRADE,
        path: 'assets/items/sword_upgrade.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Pierre à Aiguiser',
        desc: 'Augmente la puissance des attaques physiques.'
    },
    [ASSET_KEYS.ITEM_TROPHY]: {
        key: ASSET_KEYS.ITEM_TROPHY,
        path: 'assets/items/trophy.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Trophée Ancien',
        desc: 'Relique glorieuse obtenue en terrassant le Gardien des Ruines.'
    },
    [ASSET_KEYS.ITEM_HERB]: {
        key: ASSET_KEYS.ITEM_HERB,
        path: 'assets/items/herb.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Herbe Médicinale',
        desc: 'Plante aromatique des prairies utilisée pour l\'artisanat et les remèdes.'
    },
    [ASSET_KEYS.ITEM_HATCHET]: {
        key: ASSET_KEYS.ITEM_HATCHET,
        path: 'assets/items/hatchet.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Hachette de Récolte',
        desc: 'Outil léger qui double la récolte de bois et d\'herbes.'
    },
    [ASSET_KEYS.ITEM_FIBER]: {
        key: ASSET_KEYS.ITEM_FIBER,
        path: 'assets/items/fiber.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Fibre sauvage',
        desc: 'Fibre végétale résistante récoltée dans les clairières.'
    },
    [ASSET_KEYS.ITEM_BERRY]: {
        key: ASSET_KEYS.ITEM_BERRY,
        path: 'assets/items/berry.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Baie sauvage',
        desc: 'Fruit des bois frais qui restaure 15 points de vie.'
    },
    [ASSET_KEYS.ITEM_REINFORCED_STAFF]: {
        key: ASSET_KEYS.ITEM_REINFORCED_STAFF,
        path: 'assets/items/reinforced_staff.png',
        category: 'item',
        type: 'image',
        width: 32,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Bâton renforcé',
        desc: 'Bâton de chêne cerclé de pierre et de fer (+10 dégâts).'
    },
    ...[
        ['COPPER', 'copper', 'Minerai de Cuivre', 'Cuivre brut extrait des filons rocheux.'],
        ['IRON', 'iron', 'Minerai de Fer', 'Fer solide utilisé pour la forge d\'armes et d\'armures.'],
        ['CRYSTAL', 'crystal', 'Cristal Arcanique', 'Éclat cristallin vibrant d\'énergie pure.'],
        ['MUSHROOM', 'mushroom', 'Champignon des Bois', 'Champignon forestier utilisé en cuisine et alchimie.'],
        ['RARE_ORE', 'rare_ore', 'Minerai Rare', 'Veine précieuse de mythril pour équipements maîtres.'],
        ['MAGIC_ESSENCE', 'magic_essence', 'Essence Magique', 'Essence lumineuse récoltée près des stèles anciennes.'],
        ['DAGGER_IRON', 'dagger_iron', 'Dague en Fer', 'Lame agile et légère pour frappes rapides.'],
        ['FISHING_ROD', 'fishing_rod', 'Canne à Pêche', 'Outil artisanal pour pêcher dans les rivières et mares.'],
        ['FOOD_STEW', 'food_stew', 'Ragoût du Voyageur', 'Plat chaud nourrissant restaurant santé et endurance.']
    ].reduce((acc, [suffix, fileId, label, desc]) => {
        const key = ASSET_KEYS[`ITEM_${suffix}`];
        acc[key] = {
            key,
            path: `assets/items/${fileId}.png`,
            category: 'item',
            type: 'image',
            width: 32,
            height: 32,
            anchor: { x: 0.5, y: 0.5 },
            scale: 1.0,
            name: label,
            desc
        };
        return acc;
    }, {}),
    ...[
        ['WOOD', 'wood', 'Gisement de Bois'],
        ['STONE', 'stone', 'Gisement de Pierre'],
        ['COPPER', 'copper', 'Filon de Cuivre'],
        ['IRON', 'iron', 'Filon de Fer'],
        ['CRYSTAL', 'crystal', 'Amas de Cristaux'],
        ['FIBER', 'fiber', 'Touffe de Fibres'],
        ['HERB', 'herb', 'Plant d\'Herbes Médicinales'],
        ['MUSHROOM', 'mushroom', 'Cercle de Champignons'],
        ['RARE_ORE', 'rare_ore', 'Filon de Minerai Rare'],
        ['MAGIC_ESSENCE', 'magic_essence', 'Source d\'Essence Magique']
    ].reduce((acc, [suffix, fileId, label]) => {
        const key = ASSET_KEYS[`RES_${suffix}_STATES`];
        acc[key] = {
            key,
            path: `assets/props/resources/res_${fileId}_states.png`,
            category: 'resource',
            type: 'spritesheet',
            frameWidth: 64,
            frameHeight: 64,
            states: ['available', 'harvesting', 'depleted', 'respawning'],
            anchor: { x: 0.5, y: 0.85 },
            scale: 1.0,
            harvestable: true,
            yields: fileId,
            name: label
        };
        return acc;
    }, {}),

    // ==========================================
    // 1A. MODULAR EQUIPMENT ICONS & OVERLAY LAYERS (SpriteKiln SK_LayerExtract)
    // ==========================================
    ...[
        ['SWORD_IRON', 'sword_iron', 'Épée en Fer', 'weapon'],
        ['AXE_WOODCUTTER', 'axe_woodcutter', 'Hache de Bûcheron', 'tool'],
        ['PICKAXE_MINER', 'pickaxe_miner', 'Pioche de Mineur', 'tool'],
        ['BOW_HUNTER', 'bow_hunter', 'Arc de Chasseur', 'weapon'],
        ['STAFF_ARCANE', 'staff_arcane', 'Bâton Magique', 'weapon'],
        ['SHIELD_OAK', 'shield_oak', 'Bouclier de Chêne', 'offhand'],
        ['HELMET_IRON', 'helmet_iron', 'Casque en Fer', 'head'],
        ['ARMOR_LEATHER', 'armor_leather', 'Armure de Cuir', 'armor'],
        ['BOOTS_TRAVELER', 'boots_traveler', 'Bottes de Voyageur', 'feet'],
        ['CAPE_CRIMSON', 'cape_crimson', 'Cape Pourpre', 'back'],
        ['BAG_ADVENTURER', 'bag_adventurer', 'Sac d\'Aventurier', 'bag'],
        ['AMULET_SUN', 'amulet_sun', 'Amulette Solaire', 'accessory']
    ].reduce((acc, [constSuffix, fileId, label, slot]) => {
        const iconKey = ASSET_KEYS[`EQUIP_ICON_${constSuffix}`];
        const layerKey = ASSET_KEYS[`EQUIP_LAYER_${constSuffix}`];
        acc[iconKey] = {
            key: iconKey,
            path: `assets/items/equipment/${fileId}.png`,
            category: 'item',
            type: 'image',
            width: 32,
            height: 32,
            anchor: { x: 0.5, y: 0.5 },
            scale: 1.0,
            slot,
            name: label
        };
        acc[layerKey] = {
            key: layerKey,
            path: `assets/characters/equipment/layer_${fileId}.png`,
            category: 'equipment',
            type: 'spritesheet',
            frameWidth: 64,
            frameHeight: 96,
            anchor: { x: 0.5, y: 0.95 },
            scale: 1.0,
            slot,
            name: `${label} (Calque Toya)`
        };
        return acc;
    }, {}),

    // ==========================================
    // 1B. TERRAIN TILESETS (assets/tilesets/)
    // ==========================================
    [ASSET_KEYS.TILESET_MEADOW_DIRT]: {
        key: ASSET_KEYS.TILESET_MEADOW_DIRT,
        path: 'assets/tilesets/meadow_dirt_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Prairie, Terre & Pont 64px'
    },
    [ASSET_KEYS.TILESET_BIOMES_ATLAS]: {
        key: ASSET_KEYS.TILESET_BIOMES_ATLAS,
        path: 'assets/tilesets/biomes_atlas_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Atlas Biomes Complets 64px (16 terrains SpriteKiln)'
    },
    [ASSET_KEYS.TILESET_GRASS_DIRT_DUALGRID]: {
        key: ASSET_KEYS.TILESET_GRASS_DIRT_DUALGRID,
        path: 'assets/tilesets/grass_dirt_dualgrid_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        dualGrid: true,
        pieces: 15,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Dual-Grid 15-piece Herbe/Terre 64px'
    },
    [ASSET_KEYS.TILESET_WATER_BANK_DUALGRID]: {
        key: ASSET_KEYS.TILESET_WATER_BANK_DUALGRID,
        path: 'assets/tilesets/water_bank_dualgrid_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        dualGrid: true,
        pieces: 15,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Dual-Grid 15-piece Eau/Rive 64px'
    },
    [ASSET_KEYS.TILESET_GRASS_SAND_DUALGRID]: {
        key: ASSET_KEYS.TILESET_GRASS_SAND_DUALGRID,
        path: 'assets/tilesets/grass_sand_dualgrid_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        dualGrid: true,
        pieces: 15,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Dual-Grid 15-piece Herbe/Sable 64px'
    },
    [ASSET_KEYS.TILESET_GRASS_COBBLE_DUALGRID]: {
        key: ASSET_KEYS.TILESET_GRASS_COBBLE_DUALGRID,
        path: 'assets/tilesets/grass_cobble_dualgrid_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        dualGrid: true,
        pieces: 15,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Dual-Grid 15-piece Herbe/Pavés 64px'
    },
    [ASSET_KEYS.TILESET_FOREST_DIRT_DUALGRID]: {
        key: ASSET_KEYS.TILESET_FOREST_DIRT_DUALGRID,
        path: 'assets/tilesets/forest_dirt_dualgrid_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        dualGrid: true,
        pieces: 15,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Dual-Grid 15-piece Forêt/Terre 64px'
    },
    [ASSET_KEYS.TILESET_CLIFF_AUTOTILE]: {
        key: ASSET_KEYS.TILESET_CLIFF_AUTOTILE,
        path: 'assets/tilesets/cliff_autotile_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        pieces: 16,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Autotile 16-piece Falaises Naturelles 64px'
    },
    [ASSET_KEYS.TILESET_DUNGEON_CLIFF]: {
        key: ASSET_KEYS.TILESET_DUNGEON_CLIFF,
        path: 'assets/tilesets/dungeon_cliff_64.png',
        category: 'terrain',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        pieces: 16,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Autotile 16-piece Murs de Sanctuaire 64px'
    },

    // ==========================================
    // 1C. PLATFORMER TILESET, PARALLAX & PROPS
    // ==========================================
    [ASSET_KEYS.TILESET_PLATFORMER_CAVERN]: {
        key: ASSET_KEYS.TILESET_PLATFORMER_CAVERN,
        path: 'assets/tilesets/platformer_cavern_64.png',
        category: 'platformer',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Tileset Caverne Vue Latérale 64px (8 tuiles)'
    },
    [ASSET_KEYS.BG_CAVERN_FAR]: {
        key: ASSET_KEYS.BG_CAVERN_FAR,
        path: 'assets/platformer/bg_cavern_far.png',
        category: 'platformer',
        type: 'image',
        width: 800,
        height: 600,
        anchor: { x: 0, y: 0 },
        scale: 1.0,
        name: 'Parallaxe Caverne Lointain'
    },
    [ASSET_KEYS.BG_CAVERN_MID]: {
        key: ASSET_KEYS.BG_CAVERN_MID,
        path: 'assets/platformer/bg_cavern_mid.png',
        category: 'platformer',
        type: 'image',
        width: 800,
        height: 600,
        anchor: { x: 0, y: 0 },
        scale: 1.0,
        name: 'Parallaxe Caverne Intermédiaire'
    },
    [ASSET_KEYS.BG_CAVERN_NEAR]: {
        key: ASSET_KEYS.BG_CAVERN_NEAR,
        path: 'assets/platformer/bg_cavern_near.png',
        category: 'platformer',
        type: 'image',
        width: 800,
        height: 600,
        anchor: { x: 0, y: 0 },
        scale: 1.0,
        name: 'Parallaxe Caverne Premier Plan'
    },
    [ASSET_KEYS.PROP_MOVING_PLATFORM]: {
        key: ASSET_KEYS.PROP_MOVING_PLATFORM,
        path: 'assets/platformer/moving_platform.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Plateforme Mobile Runique'
    },
    [ASSET_KEYS.PROP_PLATFORMER_LADDER]: {
        key: ASSET_KEYS.PROP_PLATFORMER_LADDER,
        path: 'assets/platformer/ladder_64.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Échelle de Donjon'
    },
    [ASSET_KEYS.PROP_CHAIN_TILE]: {
        key: ASSET_KEYS.PROP_CHAIN_TILE,
        path: 'assets/platformer/chain_tile.png',
        category: 'prop',
        type: 'image',
        width: 32,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Chaîne Suspendue'
    },
    [ASSET_KEYS.PROP_SPIKES_SHEET]: {
        key: ASSET_KEYS.PROP_SPIKES_SHEET,
        path: 'assets/platformer/spikes_sheet.png',
        category: 'prop',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Piège à Pics Rétractables (3 états)'
    },
    [ASSET_KEYS.PROP_LEVER_SHEET]: {
        key: ASSET_KEYS.PROP_LEVER_SHEET,
        path: 'assets/platformer/lever_sheet.png',
        category: 'prop',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        name: 'Levier Runique (2 états)'
    },
    [ASSET_KEYS.PROP_LOCKED_DOOR_SHEET]: {
        key: ASSET_KEYS.PROP_LOCKED_DOOR_SHEET,
        path: 'assets/platformer/locked_door_sheet.png',
        category: 'prop',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 128,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Porte Runique Verrouillée (2 états)'
    },
    [ASSET_KEYS.PROP_CHECKPOINT_SHEET]: {
        key: ASSET_KEYS.PROP_CHECKPOINT_SHEET,
        path: 'assets/platformer/checkpoint_brazier_sheet.png',
        category: 'prop',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 64,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        name: 'Brasero Point de Contrôle (3 états)'
    },
    [ASSET_KEYS.PROP_CRYSTAL_CLUSTER]: {
        key: ASSET_KEYS.PROP_CRYSTAL_CLUSTER,
        path: 'assets/platformer/crystal_cluster.png',
        category: 'prop',
        type: 'image',
        width: 48,
        height: 48,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        name: 'Amas de Cristaux Bioluminescents'
    },
    [ASSET_KEYS.PROP_LADDER_HATCH_DOWN]: {
        key: ASSET_KEYS.PROP_LADDER_HATCH_DOWN,
        path: 'assets/platformer/ladder_hatch_down.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Trappe d\'Échelle Descendante 2.5D'
    },
    [ASSET_KEYS.PROP_LADDER_HATCH_UP]: {
        key: ASSET_KEYS.PROP_LADDER_HATCH_UP,
        path: 'assets/platformer/ladder_hatch_up.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Trappe d\'Échelle Montante 2.5D'
    },
    [ASSET_KEYS.PROP_PLATFORMER_EXIT_PORTAL]: {
        key: ASSET_KEYS.PROP_PLATFORMER_EXIT_PORTAL,
        path: 'assets/platformer/exit_portal.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 80,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        name: 'Arche de Sortie vers le Sanctuaire'
    },

    // ==========================================
    // 2. ENVIRONMENT PROPS (assets/props/)
    // ==========================================
    [ASSET_KEYS.PROP_TREE_LARGE]: {
        key: ASSET_KEYS.PROP_TREE_LARGE,
        path: 'assets/props/tree_large.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 160,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 36, height: 18, offsetY: 5 },
        occlusion: {
            enabled: true,
            targetAlpha: 0.35,
            boundsOffset: { minX: -64, maxX: 64, minY: -150, maxY: -20 }
        }
    },
    [ASSET_KEYS.PROP_TREE_OAK_VAR1]: {
        key: ASSET_KEYS.PROP_TREE_OAK_VAR1,
        path: 'assets/props/vegetation/tree_oak_var1.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 160,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 36, height: 18, offsetY: 5 },
        occlusion: { enabled: true, targetAlpha: 0.35, boundsOffset: { minX: -64, maxX: 64, minY: -150, maxY: -20 } }
    },
    [ASSET_KEYS.PROP_TREE_OAK_VAR2]: {
        key: ASSET_KEYS.PROP_TREE_OAK_VAR2,
        path: 'assets/props/vegetation/tree_oak_var2.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 160,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 36, height: 18, offsetY: 5 },
        occlusion: { enabled: true, targetAlpha: 0.35, boundsOffset: { minX: -64, maxX: 64, minY: -150, maxY: -20 } }
    },
    [ASSET_KEYS.PROP_TREE_SMALL]: {
        key: ASSET_KEYS.PROP_TREE_SMALL,
        path: 'assets/props/tree_small.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 24, height: 14, offsetY: 4 },
        occlusion: {
            enabled: true,
            targetAlpha: 0.35,
            boundsOffset: { minX: -32, maxX: 32, minY: -90, maxY: -15 }
        }
    },
    [ASSET_KEYS.PROP_TREE_SMALL_VAR1]: {
        key: ASSET_KEYS.PROP_TREE_SMALL_VAR1,
        path: 'assets/props/vegetation/tree_small_var1.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 24, height: 14, offsetY: 4 },
        occlusion: { enabled: true, targetAlpha: 0.35, boundsOffset: { minX: -32, maxX: 32, minY: -90, maxY: -15 } }
    },
    [ASSET_KEYS.PROP_TREE_PINE]: {
        key: ASSET_KEYS.PROP_TREE_PINE,
        path: 'assets/props/vegetation/tree_pine.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 144,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 30, height: 16, offsetY: 5 },
        occlusion: { enabled: true, targetAlpha: 0.35, boundsOffset: { minX: -48, maxX: 48, minY: -136, maxY: -18 } }
    },
    [ASSET_KEYS.PROP_TREE_PINE_VAR1]: {
        key: ASSET_KEYS.PROP_TREE_PINE_VAR1,
        path: 'assets/props/vegetation/tree_pine_var1.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 144,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 30, height: 16, offsetY: 5 },
        occlusion: { enabled: true, targetAlpha: 0.35, boundsOffset: { minX: -48, maxX: 48, minY: -136, maxY: -18 } }
    },
    [ASSET_KEYS.PROP_TREE_DEAD]: {
        key: ASSET_KEYS.PROP_TREE_DEAD,
        path: 'assets/props/vegetation/tree_dead.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 128,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 28, height: 16, offsetY: 4 }
    },
    [ASSET_KEYS.PROP_TREE_HARVESTABLE]: {
        key: ASSET_KEYS.PROP_TREE_HARVESTABLE,
        path: 'assets/props/vegetation/tree_harvestable.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 128,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 30, height: 16, offsetY: 4 },
        harvestable: true,
        yields: 'wood'
    },
    [ASSET_KEYS.PROP_BUSH]: {
        key: ASSET_KEYS.PROP_BUSH,
        path: 'assets/props/bush.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 20, offsetY: 0 },
        harvestable: true,
        yields: 'wood'
    },
    [ASSET_KEYS.PROP_BUSH_BERRY]: {
        key: ASSET_KEYS.PROP_BUSH_BERRY,
        path: 'assets/props/vegetation/bush_berry.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 20, offsetY: 0 },
        harvestable: true,
        yields: 'berry'
    },
    [ASSET_KEYS.PROP_FERN]: {
        key: ASSET_KEYS.PROP_FERN,
        path: 'assets/props/vegetation/fern.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_FLOWER_WILD]: {
        key: ASSET_KEYS.PROP_FLOWER_WILD,
        path: 'assets/props/vegetation/flower_wild.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_MUSHROOM_PATCH]: {
        key: ASSET_KEYS.PROP_MUSHROOM_PATCH,
        path: 'assets/props/vegetation/mushroom_patch.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        harvestable: true,
        yields: 'mushroom'
    },
    [ASSET_KEYS.PROP_ROOTS]: {
        key: ASSET_KEYS.PROP_ROOTS,
        path: 'assets/props/vegetation/roots.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_VINES]: {
        key: ASSET_KEYS.PROP_VINES,
        path: 'assets/props/vegetation/vines.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_RARE_PLANT]: {
        key: ASSET_KEYS.PROP_RARE_PLANT,
        path: 'assets/props/vegetation/rare_plant.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        harvestable: true,
        yields: 'herb'
    },
    [ASSET_KEYS.PROP_SHADOW_LARGE]: {
        key: ASSET_KEYS.PROP_SHADOW_LARGE,
        path: 'assets/props/vegetation/shadow_large.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 48,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_STUMP_MOSSY]: {
        key: ASSET_KEYS.PROP_STUMP_MOSSY,
        path: 'assets/props/vegetation/stump_mossy.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 18, offsetY: 0 },
        harvestable: true,
        yields: 'wood'
    },
    [ASSET_KEYS.PROP_HERB_PATCH]: {
        key: ASSET_KEYS.PROP_HERB_PATCH,
        path: 'assets/props/herb_patch.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 24, height: 16, offsetY: 0 },
        harvestable: true,
        yields: 'herb'
    },
    [ASSET_KEYS.PROP_ROCK]: {
        key: ASSET_KEYS.PROP_ROCK,
        path: 'assets/props/rock.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 48,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 20, offsetY: 0 },
        harvestable: true,
        yields: 'stone'
    },
    [ASSET_KEYS.PROP_ROCK_LARGE]: {
        key: ASSET_KEYS.PROP_ROCK_LARGE,
        path: 'assets/props/rock_large.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 80,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 48, height: 24, offsetY: 0 },
        harvestable: true,
        yields: 'stone'
    },
    [ASSET_KEYS.PROP_ROCK_SMALL]: {
        key: ASSET_KEYS.PROP_ROCK_SMALL,
        path: 'assets/props/rock_small.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 20, offsetY: 0 },
        harvestable: true,
        yields: 'stone'
    },
    [ASSET_KEYS.PROP_CANOPY_WALL]: {
        key: ASSET_KEYS.PROP_CANOPY_WALL,
        path: 'assets/props/canopy_wall.png',
        category: 'prop',
        type: 'image',
        width: 564,
        height: 138,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 560, height: 32, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_FLOWER_PATCH]: {
        key: ASSET_KEYS.PROP_FLOWER_PATCH,
        path: 'assets/props/flower_patch.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_RUIN]: {
        key: ASSET_KEYS.PROP_RUIN,
        path: 'assets/props/ruin.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 80,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 44, height: 24, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CHEST_CLOSED]: {
        key: ASSET_KEYS.PROP_CHEST_CLOSED,
        path: 'assets/props/chest_closed.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 32, height: 20, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CHEST_OPENED]: {
        key: ASSET_KEYS.PROP_CHEST_OPENED,
        path: 'assets/props/chest_opened.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 32, height: 20, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_HOUSE]: {
        key: ASSET_KEYS.PROP_HOUSE,
        path: 'assets/props/house.png',
        category: 'prop',
        type: 'image',
        width: 192,
        height: 240,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        occlusion: {
            enabled: true,
            targetAlpha: 0.35
        }
    },
    [ASSET_KEYS.PROP_HOUSE_ALT]: {
        key: ASSET_KEYS.PROP_HOUSE_ALT,
        path: 'assets/props/buildings/house_alt.png',
        category: 'prop',
        type: 'image',
        width: 192,
        height: 240,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        occlusion: { enabled: true, targetAlpha: 0.35 }
    },
    [ASSET_KEYS.PROP_INN]: {
        key: ASSET_KEYS.PROP_INN,
        path: 'assets/props/buildings/inn.png',
        category: 'prop',
        type: 'image',
        width: 256,
        height: 256,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        footprint: { width: 192, height: 96, offsetY: 0 },
        occlusion: { enabled: true, targetAlpha: 0.35 }
    },
    [ASSET_KEYS.PROP_FORGE]: {
        key: ASSET_KEYS.PROP_FORGE,
        path: 'assets/props/buildings/forge.png',
        category: 'prop',
        type: 'image',
        width: 192,
        height: 192,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        footprint: { width: 144, height: 72, offsetY: 0 },
        occlusion: { enabled: true, targetAlpha: 0.35 }
    },
    [ASSET_KEYS.PROP_CRAFT_ATELIER]: {
        key: ASSET_KEYS.PROP_CRAFT_ATELIER,
        path: 'assets/props/buildings/craft_atelier.png',
        category: 'prop',
        type: 'image',
        width: 192,
        height: 192,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        footprint: { width: 144, height: 72, offsetY: 0 },
        occlusion: { enabled: true, targetAlpha: 0.35 }
    },
    [ASSET_KEYS.PROP_MERCHANT_STALL]: {
        key: ASSET_KEYS.PROP_MERCHANT_STALL,
        path: 'assets/props/buildings/merchant_stall.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 128,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 96, height: 48, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_WAREHOUSE]: {
        key: ASSET_KEYS.PROP_WAREHOUSE,
        path: 'assets/props/buildings/warehouse.png',
        category: 'prop',
        type: 'image',
        width: 224,
        height: 224,
        anchor: { x: 0.5, y: 1.0 },
        scale: 1.0,
        footprint: { width: 176, height: 88, offsetY: 0 },
        occlusion: { enabled: true, targetAlpha: 0.35 }
    },
    [ASSET_KEYS.PROP_BRIDGE_WOOD]: {
        key: ASSET_KEYS.PROP_BRIDGE_WOOD,
        path: 'assets/props/buildings/bridge_wood.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_BRIDGE_STONE]: {
        key: ASSET_KEYS.PROP_BRIDGE_STONE,
        path: 'assets/props/buildings/bridge_stone.png',
        category: 'prop',
        type: 'image',
        width: 128,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_WELL]: {
        key: ASSET_KEYS.PROP_WELL,
        path: 'assets/props/buildings/well.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 96,
        anchor: { x: 0.5, y: 0.90 },
        scale: 1.0,
        footprint: { width: 52, height: 32, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_BARREL]: {
        key: ASSET_KEYS.PROP_BARREL,
        path: 'assets/props/buildings/barrel.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 18, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CRATE]: {
        key: ASSET_KEYS.PROP_CRATE,
        path: 'assets/props/buildings/crate.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 32, height: 20, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_LANTERN]: {
        key: ASSET_KEYS.PROP_LANTERN,
        path: 'assets/props/buildings/lantern.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.92 },
        scale: 1.0,
        footprint: { width: 18, height: 14, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_STATUE]: {
        key: ASSET_KEYS.PROP_STATUE,
        path: 'assets/props/buildings/statue.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 96,
        anchor: { x: 0.5, y: 0.92 },
        scale: 1.0,
        footprint: { width: 36, height: 22, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_ALTAR]: {
        key: ASSET_KEYS.PROP_ALTAR,
        path: 'assets/props/buildings/altar.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 96,
        anchor: { x: 0.5, y: 0.90 },
        scale: 1.0,
        footprint: { width: 56, height: 32, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CAVE_ENTRANCE]: {
        key: ASSET_KEYS.PROP_CAVE_ENTRANCE,
        path: 'assets/props/buildings/cave_entrance.png',
        category: 'prop',
        type: 'image',
        width: 160,
        height: 128,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 128, height: 48, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_DUNGEON_ENTRANCE]: {
        key: ASSET_KEYS.PROP_DUNGEON_ENTRANCE,
        path: 'assets/props/buildings/dungeon_entrance.png',
        category: 'prop',
        type: 'image',
        width: 192,
        height: 160,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 144, height: 56, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CLIFF]: {
        key: ASSET_KEYS.PROP_CLIFF,
        path: 'assets/props/cliff.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_WATERFALL_SHEET]: {
        key: ASSET_KEYS.PROP_WATERFALL_SHEET,
        path: 'assets/props/waterfall_sheet.png',
        category: 'prop',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        name: 'Cascade Animée 4-frames 2.5D'
    },
    [ASSET_KEYS.PROP_SIGN]: {
        key: ASSET_KEYS.PROP_SIGN,
        path: 'assets/props/sign.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_FENCE]: {
        key: ASSET_KEYS.PROP_FENCE,
        path: 'assets/props/fence.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_SHADOW]: {
        key: ASSET_KEYS.PROP_SHADOW,
        path: 'assets/props/shadow.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 32,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_WALL]: {
        key: ASSET_KEYS.PROP_WALL,
        path: 'assets/props/wall.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.PROP_STUMP]: {
        key: ASSET_KEYS.PROP_STUMP,
        path: 'assets/props/stump.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 28, height: 18, offsetY: 0 },
        harvestable: true,
        yields: 'wood'
    },
    [ASSET_KEYS.PROP_WORKBENCH]: {
        key: ASSET_KEYS.PROP_WORKBENCH,
        path: 'assets/props/workbench.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 44, height: 24, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_GATE_CLOSED]: {
        key: ASSET_KEYS.PROP_GATE_CLOSED,
        path: 'assets/props/gate_closed.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 56, height: 24, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_GATE_OPEN]: {
        key: ASSET_KEYS.PROP_GATE_OPEN,
        path: 'assets/props/gate_open.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 16, height: 24, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CAMPFIRE]: {
        key: ASSET_KEYS.PROP_CAMPFIRE,
        path: 'assets/props/decorations/campfire.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 32, height: 20, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_TABLE]: {
        key: ASSET_KEYS.PROP_TABLE,
        path: 'assets/props/decorations/table.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 42, height: 22, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_CHAIR]: {
        key: ASSET_KEYS.PROP_CHAIR,
        path: 'assets/props/decorations/chair.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 22, height: 16, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_BOOKSHELF]: {
        key: ASSET_KEYS.PROP_BOOKSHELF,
        path: 'assets/props/decorations/bookshelf.png',
        category: 'prop',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.85 },
        scale: 1.0,
        footprint: { width: 42, height: 22, offsetY: 0 }
    },
    [ASSET_KEYS.PROP_RUG]: {
        key: ASSET_KEYS.PROP_RUG,
        path: 'assets/props/decorations/rug.png',
        category: 'prop',
        type: 'image',
        width: 96,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },

    // ==========================================
    // 3. CHARACTERS & NPCS (assets/characters/)
    // ==========================================
    [ASSET_KEYS.HERO]: {
        key: ASSET_KEYS.HERO,
        path: 'assets/hero_spritesheet.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 341,
        frameHeight: 256,
        anchor: { x: 0.5, y: 0.95 },
        scale: 0.15,
        footprint: { width: 120, height: 67, offsetX: 111, offsetY: 180 }
    },
    [ASSET_KEYS.TOYA_MASTER_REF]: {
        key: ASSET_KEYS.TOYA_MASTER_REF,
        path: 'assets/characters/toya_master_ref.png',
        category: 'character',
        type: 'image',
        width: 64,
        height: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 22, height: 14, offsetY: 0 }
    },
    [ASSET_KEYS.TOYA_SPRITESHEET]: {
        key: ASSET_KEYS.TOYA_SPRITESHEET,
        path: 'assets/characters/toya_spritesheet.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 22, height: 14, offsetY: 0 }
    },
    [ASSET_KEYS.TOYA_IDLE_8DIR]: {
        key: ASSET_KEYS.TOYA_IDLE_8DIR,
        path: 'assets/characters/toya_idle_8dir.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        directions: 8,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    [ASSET_KEYS.TOYA_WALK_8DIR]: {
        key: ASSET_KEYS.TOYA_WALK_8DIR,
        path: 'assets/characters/toya_walk_8dir.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        directions: 8,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    [ASSET_KEYS.TOYA_RUN_8DIR]: {
        key: ASSET_KEYS.TOYA_RUN_8DIR,
        path: 'assets/characters/toya_run_8dir.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        directions: 8,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    [ASSET_KEYS.TOYA_PLATFORMER_SHEET]: {
        key: ASSET_KEYS.TOYA_PLATFORMER_SHEET,
        path: 'assets/characters/toya_platformer_sheet.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        name: 'Toya Vue Latérale Plateforme (6x4)'
    },
    ...[
        ['TOYA_ATTACK_SWORD', 'toya_attack_sword'],
        ['TOYA_ATTACK_HEAVY', 'toya_attack_heavy'],
        ['TOYA_CAST', 'toya_cast'],
        ['TOYA_ATTACK_RANGED', 'toya_attack_ranged'],
        ['TOYA_DODGE', 'toya_dodge'],
        ['TOYA_BLOCK', 'toya_block'],
        ['TOYA_HURT', 'toya_hurt'],
        ['TOYA_DEATH', 'toya_death'],
        ['TOYA_HARVEST_WOOD', 'toya_harvest_wood'],
        ['TOYA_HARVEST_MINE', 'toya_harvest_mine'],
        ['TOYA_HARVEST_HERB', 'toya_harvest_herb'],
        ['TOYA_INTERACT', 'toya_interact'],
        ['TOYA_CRAFT', 'toya_craft'],
        ['TOYA_POTION', 'toya_potion'],
        ['TOYA_TOOL', 'toya_tool'],
        ['TOYA_FISH', 'toya_fish'],
        ['TOYA_VICTORY', 'toya_victory']
    ].reduce((acc, [constName, fileId]) => {
        const key = ASSET_KEYS[constName];
        acc[key] = {
            key,
            path: `assets/characters/toya_actions/${fileId}.png`,
            category: 'character',
            type: 'spritesheet',
            frameWidth: 64,
            frameHeight: 96,
            anchor: { x: 0.5, y: 0.95 },
            scale: 1.0
        };
        return acc;
    }, {}),
    [ASSET_KEYS.NPC_GUIDE]: {
        key: ASSET_KEYS.NPC_GUIDE,
        path: 'assets/characters/npc_guide.png',
        category: 'character',
        type: 'image',
        width: 64,
        height: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 28, height: 20, offsetY: 0 }
    },
    [ASSET_KEYS.NPC_ELDER]: {
        key: ASSET_KEYS.NPC_ELDER,
        path: 'assets/characters/npc_elder.png',
        category: 'character',
        type: 'image',
        width: 64,
        height: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 28, height: 20, offsetY: 0 }
    },
    [ASSET_KEYS.NPC_GUIDE_SHEET]: {
        key: ASSET_KEYS.NPC_GUIDE_SHEET,
        path: 'assets/characters/npc_guide_sheet.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    [ASSET_KEYS.NPC_ELDER_SHEET]: {
        key: ASSET_KEYS.NPC_ELDER_SHEET,
        path: 'assets/characters/npc_elder_sheet.png',
        category: 'character',
        type: 'spritesheet',
        frameWidth: 64,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    ...[
        ['VILLAGER', 'npc_villager', 'Villageoise'],
        ['BLACKSMITH', 'npc_blacksmith', 'Forgeron'],
        ['MERCHANT', 'npc_merchant', 'Marchande'],
        ['ARTISAN', 'npc_artisan', 'Artisan'],
        ['GUARD', 'npc_guard', 'Chevalier Garde'],
        ['EXPLORER', 'npc_explorer', 'Archère Exploratrice'],
        ['ALCHEMIST', 'npc_alchemist', 'Alchimiste'],
        ['FARMER', 'npc_farmer', 'Fermier'],
        ['LUMBERJACK', 'npc_lumberjack', 'Bûcheron'],
        ['MINER', 'npc_miner', 'Mineur'],
        ['FISHER', 'npc_fisher', 'Pêcheur'],
        ['CHILD', 'npc_child', 'Enfant du Village'],
        ['HEALER', 'npc_healer', 'Guérisseuse'],
        ['COOK', 'npc_cook', 'Aubergiste Cuisinier'],
        ['WARRIOR', 'npc_warrior', 'Guerrier Mercenaire'],
        ['ROGUE', 'npc_rogue', 'Voleur Éclaireur'],
        ['DRUID', 'npc_druid', 'Druide Sylvestre']
    ].reduce((acc, [suffix, fileId, label]) => {
        const key = ASSET_KEYS[`NPC_${suffix}`];
        const sheetKey = ASSET_KEYS[`NPC_${suffix}_SHEET`];
        acc[key] = {
            key,
            path: `assets/characters/npcs/${fileId}.png`,
            category: 'character',
            type: 'image',
            width: 64,
            height: 96,
            anchor: { x: 0.5, y: 0.95 },
            scale: 1.0,
            footprint: { width: 28, height: 20, offsetY: 0 },
            name: label
        };
        acc[sheetKey] = {
            key: sheetKey,
            path: `assets/characters/npcs/${fileId}_sheet.png`,
            category: 'character',
            type: 'spritesheet',
            frameWidth: 64,
            frameHeight: 96,
            anchor: { x: 0.5, y: 0.95 },
            scale: 1.0,
            name: `${label} (Idle)`
        };
        return acc;
    }, {}),

    // ==========================================
    // 4. MONSTERS & BOSSES (assets/monsters/ — 48px small, 96px standard, 128px large, 192px boss)
    // ==========================================
    [ASSET_KEYS.MONSTER_SLIME]: {
        key: ASSET_KEYS.MONSTER_SLIME,
        path: 'assets/monsters/slime_charger.png',
        category: 'monster',
        subType: 'minor',
        type: 'image',
        width: 48,
        height: 48,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 24, height: 12, offsetY: 0 },
        hp: 30
    },
    [ASSET_KEYS.MONSTER_SLIME_SHEET]: {
        key: ASSET_KEYS.MONSTER_SLIME_SHEET,
        path: 'assets/monsters/slime_charger_sheet.png',
        category: 'monster',
        subType: 'minor',
        type: 'spritesheet',
        frameWidth: 48,
        frameHeight: 48,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    [ASSET_KEYS.MONSTER_SHOOTER]: {
        key: ASSET_KEYS.MONSTER_SHOOTER,
        path: 'assets/monsters/goblin_shooter.png',
        category: 'monster',
        subType: 'shooter',
        type: 'image',
        width: 96,
        height: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 34, height: 16, offsetY: 0 },
        hp: 40
    },
    [ASSET_KEYS.MONSTER_SHOOTER_SHEET]: {
        key: ASSET_KEYS.MONSTER_SHOOTER_SHEET,
        path: 'assets/monsters/goblin_shooter_sheet.png',
        category: 'monster',
        subType: 'shooter',
        type: 'spritesheet',
        frameWidth: 96,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    [ASSET_KEYS.MONSTER_BOSS]: {
        key: ASSET_KEYS.MONSTER_BOSS,
        path: 'assets/monsters/boss_guardian.png',
        category: 'monster',
        subType: 'major',
        type: 'image',
        width: 192,
        height: 192,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        footprint: { width: 84, height: 38, offsetY: 0 },
        hp: 200
    },
    [ASSET_KEYS.MONSTER_BOSS_SHEET]: {
        key: ASSET_KEYS.MONSTER_BOSS_SHEET,
        path: 'assets/monsters/boss_guardian_sheet.png',
        category: 'monster',
        subType: 'major',
        type: 'spritesheet',
        frameWidth: 192,
        frameHeight: 192,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0
    },
    ...[
        ['FOREST_CREATURE', 'forest_creature', 96, 96, 45, 'minor', 'Créature Forestière'],
        ['WOLF', 'wolf', 96, 96, 40, 'minor', 'Loup Sauvage'],
        ['BOAR', 'boar', 96, 96, 50, 'minor', 'Sanglier Sauvage'],
        ['SPIDER', 'spider', 48, 48, 30, 'minor', 'Araignée des Cavernes'],
        ['BANDIT', 'bandit', 96, 96, 55, 'minor', 'Bandit'],
        ['SKELETON', 'skeleton', 96, 96, 45, 'minor', 'Squelette Guerrier'],
        ['FIRE_ELEMENTAL', 'fire_elemental', 96, 96, 65, 'shooter', 'Élémentaire de Feu'],
        ['WHELP_DRAGON', 'whelp_dragon', 96, 96, 75, 'shooter', 'Petit Dragon'],
        ['GOLEM', 'golem', 128, 128, 110, 'minor', 'Golem de Pierre'],
        ['ANCIENT_SPIRIT', 'ancient_spirit', 96, 96, 55, 'shooter', 'Esprit Ancien'],
        ['MINI_BOSS', 'mini_boss_warden', 128, 128, 150, 'major', 'Gardien de Ronces (Mini-Boss)']
    ].reduce((acc, [suffix, fileId, w, h, hp, subType, label]) => {
        const key = ASSET_KEYS[`MONSTER_${suffix}`];
        const sheetKey = ASSET_KEYS[`MONSTER_${suffix}_SHEET`];
        acc[key] = {
            key,
            path: `assets/monsters/${fileId}.png`,
            category: 'monster',
            subType,
            type: 'image',
            width: w,
            height: h,
            anchor: { x: 0.5, y: 0.95 },
            scale: 1.0,
            footprint: { width: Math.round(w * 0.55), height: Math.round(h * 0.28), offsetY: 0 },
            hp,
            name: label
        };
        acc[sheetKey] = {
            key: sheetKey,
            path: `assets/monsters/${fileId}_sheet.png`,
            category: 'monster',
            subType,
            type: 'spritesheet',
            frameWidth: w,
            frameHeight: h,
            anchor: { x: 0.5, y: 0.95 },
            scale: 1.0,
            name: `${label} (Animation)`
        };
        return acc;
    }, {}),
    [ASSET_KEYS.ENEMY_SLIME_SIDE_SHEET]: {
        key: ASSET_KEYS.ENEMY_SLIME_SIDE_SHEET,
        path: 'assets/platformer/enemy_slime_side_sheet.png',
        category: 'monster',
        subType: 'minor',
        type: 'spritesheet',
        frameWidth: 48,
        frameHeight: 48,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        name: 'Slime Vue Latérale (6 frames)'
    },
    [ASSET_KEYS.ENEMY_SPIDER_SIDE_SHEET]: {
        key: ASSET_KEYS.ENEMY_SPIDER_SIDE_SHEET,
        path: 'assets/platformer/enemy_spider_side_sheet.png',
        category: 'monster',
        subType: 'minor',
        type: 'spritesheet',
        frameWidth: 48,
        frameHeight: 48,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        name: 'Araignée Vue Latérale (6 frames)'
    },
    [ASSET_KEYS.ENEMY_SKELETON_SIDE_SHEET]: {
        key: ASSET_KEYS.ENEMY_SKELETON_SIDE_SHEET,
        path: 'assets/platformer/enemy_skeleton_side_sheet.png',
        category: 'monster',
        subType: 'minor',
        type: 'spritesheet',
        frameWidth: 96,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        name: 'Squelette Vue Latérale (6 frames)'
    },
    [ASSET_KEYS.ENEMY_ANCIENT_SPIRIT_SIDE_SHEET]: {
        key: ASSET_KEYS.ENEMY_ANCIENT_SPIRIT_SIDE_SHEET,
        path: 'assets/platformer/enemy_ancient_spirit_side_sheet.png',
        category: 'monster',
        subType: 'shooter',
        type: 'spritesheet',
        frameWidth: 96,
        frameHeight: 96,
        anchor: { x: 0.5, y: 0.95 },
        scale: 1.0,
        name: 'Esprit Ancien Vue Latérale (6 frames)'
    },
    [ASSET_KEYS.ENEMY_LEGACY]: {
        key: ASSET_KEYS.ENEMY_LEGACY,
        path: 'assets/enemy.png',
        category: 'monster',
        subType: 'minor',
        type: 'image',
        width: 1024,
        height: 1024,
        anchor: { x: 0.5, y: 0.95 },
        scale: 0.12,
        footprint: { width: 300, height: 150, offsetX: 362, offsetY: 850 },
        hp: 30
    },

    // ==========================================
    // 5. UI & VFX (assets/ui/)
    // ==========================================
    [ASSET_KEYS.BATTLE_BG]: {
        key: ASSET_KEYS.BATTLE_BG,
        path: 'assets/ui/battle_bg.png',
        category: 'ui',
        type: 'image',
        width: 800,
        height: 600,
        anchor: { x: 0, y: 0 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_PANEL]: {
        key: ASSET_KEYS.UI_PANEL,
        path: 'assets/ui/panel_frame.png',
        category: 'ui',
        type: 'image',
        width: 128,
        height: 128,
        anchor: { x: 0, y: 0 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_FRAME]: {
        key: ASSET_KEYS.UI_FRAME,
        path: 'assets/ui/ui_frame.png',
        category: 'ui',
        type: 'image',
        width: 298,
        height: 153,
        anchor: { x: 0, y: 0 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_BADGE_BANNER]: {
        key: ASSET_KEYS.UI_BADGE_BANNER,
        path: 'assets/ui/badge_banner.png',
        category: 'ui',
        type: 'image',
        width: 273,
        height: 83,
        anchor: { x: 0, y: 0 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_SLOT]: {
        key: ASSET_KEYS.UI_SLOT,
        path: 'assets/ui/ui_slot.png',
        category: 'ui',
        type: 'image',
        width: 48,
        height: 48,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_EQUIP_FRAME]: {
        key: ASSET_KEYS.UI_EQUIP_FRAME,
        path: 'assets/ui/ui_equip_frame.png',
        category: 'ui',
        type: 'image',
        width: 64,
        height: 64,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_BAR_HP]: {
        key: ASSET_KEYS.UI_BAR_HP,
        path: 'assets/ui/ui_bar_hp.png',
        category: 'ui',
        type: 'image',
        width: 160,
        height: 24,
        anchor: { x: 0, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_BAR_MP]: {
        key: ASSET_KEYS.UI_BAR_MP,
        path: 'assets/ui/ui_bar_mp.png',
        category: 'ui',
        type: 'image',
        width: 160,
        height: 24,
        anchor: { x: 0, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_QUEST_JOURNAL]: {
        key: ASSET_KEYS.UI_QUEST_JOURNAL,
        path: 'assets/ui/ui_quest_journal.png',
        category: 'ui',
        type: 'image',
        width: 256,
        height: 192,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_WORLDMAP_FRAME]: {
        key: ASSET_KEYS.UI_WORLDMAP_FRAME,
        path: 'assets/ui/ui_worldmap_frame.png',
        category: 'ui',
        type: 'image',
        width: 256,
        height: 192,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_MINIMAP_FRAME]: {
        key: ASSET_KEYS.UI_MINIMAP_FRAME,
        path: 'assets/ui/ui_minimap_frame.png',
        category: 'ui',
        type: 'image',
        width: 128,
        height: 128,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_HUD_FRAME]: {
        key: ASSET_KEYS.UI_HUD_FRAME,
        path: 'assets/ui/ui_hud_frame.png',
        category: 'ui',
        type: 'image',
        width: 248,
        height: 104,
        anchor: { x: 0, y: 0 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_DIALOGUE_FRAME]: {
        key: ASSET_KEYS.UI_DIALOGUE_FRAME,
        path: 'assets/ui/ui_dialogue_frame.png',
        category: 'ui',
        type: 'image',
        width: 608,
        height: 136,
        anchor: { x: 0, y: 0 },
        scale: 1.0
    },
    [ASSET_KEYS.UI_TOYA_PORTRAIT]: {
        key: ASSET_KEYS.UI_TOYA_PORTRAIT,
        path: 'assets/ui/toya_portrait.png',
        category: 'ui',
        type: 'image',
        width: 48,
        height: 48,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0,
        name: 'Portrait HUD de Toya'
    },
    ...[
        ['SLASH', 'skill_slash'],
        ['BOW', 'skill_bow'],
        ['DODGE', 'skill_dodge'],
        ['SHIELD', 'skill_shield'],
        ['GATHER', 'skill_gather'],
        ['HEAL', 'skill_heal']
    ].reduce((acc, [suffix, fileId]) => {
        const key = ASSET_KEYS[`UI_SKILL_${suffix}`];
        acc[key] = {
            key,
            path: `assets/ui/${fileId}.png`,
            category: 'ui',
            type: 'image',
            width: 32,
            height: 32,
            anchor: { x: 0.5, y: 0.5 },
            scale: 1.0
        };
        return acc;
    }, {}),
    [ASSET_KEYS.VFX_LEAF]: {
        key: ASSET_KEYS.VFX_LEAF,
        path: 'assets/props/leaf.png',
        category: 'vfx',
        type: 'image',
        width: 6,
        height: 6,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.VFX_BUTTERFLY]: {
        key: ASSET_KEYS.VFX_BUTTERFLY,
        path: 'assets/props/butterfly.png',
        category: 'vfx',
        type: 'image',
        width: 16,
        height: 16,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    [ASSET_KEYS.VFX_BIRD]: {
        key: ASSET_KEYS.VFX_BIRD,
        path: 'assets/props/bird.png',
        category: 'vfx',
        type: 'image',
        width: 24,
        height: 24,
        anchor: { x: 0.5, y: 0.5 },
        scale: 1.0
    },
    ...[
        ['SLASH', 'vfx_slash'],
        ['IMPACT', 'vfx_impact'],
        ['MAGIC', 'vfx_magic'],
        ['HEAL', 'vfx_heal'],
        ['DUST', 'vfx_dust'],
        ['HARVEST', 'vfx_harvest'],
        ['FIRE', 'vfx_fire'],
        ['LEVELUP', 'vfx_levelup']
    ].reduce((acc, [suffix, fileId]) => {
        const key = ASSET_KEYS[`VFX_${suffix}`];
        acc[key] = {
            key,
            path: `assets/effects/${fileId}.png`,
            category: 'vfx',
            type: 'spritesheet',
            frameWidth: 64,
            frameHeight: 64,
            anchor: { x: 0.5, y: 0.5 },
            scale: 1.0
        };
        return acc;
    }, {})
};

// ==========================================
// 6. LEGACY ALIAS MAPPING (Zero Regression)
// ==========================================
const LEGACY_ALIASES = {
    // Semantic item aliases
    'wood': ASSET_KEYS.ITEM_WOOD,
    'stone': ASSET_KEYS.ITEM_STONE,
    'potion': ASSET_KEYS.ITEM_POTION,
    'bridge': ASSET_KEYS.ITEM_BRIDGE,
    'coins': ASSET_KEYS.ITEM_COINS,
    'sword_upgrade': ASSET_KEYS.ITEM_SWORD_UPGRADE,
    'trophy': ASSET_KEYS.ITEM_TROPHY,
    'boss_trophy': ASSET_KEYS.ITEM_TROPHY,
    'herb': ASSET_KEYS.ITEM_HERB,
    'hatchet': ASSET_KEYS.ITEM_HATCHET,
    'fiber': ASSET_KEYS.ITEM_FIBER,
    'berry': ASSET_KEYS.ITEM_BERRY,
    'reinforced_staff': ASSET_KEYS.ITEM_REINFORCED_STAFF,

    // Scene aliases
    'tiles': ASSET_KEYS.BATTLE_BG, // Heals BattleScene.js line 8 missing texture
    'tex_tree': ASSET_KEYS.PROP_TREE_LARGE,
    'tex_tree_small': ASSET_KEYS.PROP_TREE_SMALL,
    'tex_bush': ASSET_KEYS.PROP_BUSH,
    'tex_herb': ASSET_KEYS.PROP_HERB_PATCH,
    'tex_cliff': ASSET_KEYS.PROP_CLIFF,
    'tex_house': ASSET_KEYS.PROP_HOUSE,
    'tex_ruin': ASSET_KEYS.PROP_RUIN,
    'tex_ruin_small': ASSET_KEYS.PROP_ROCK,
    'tex_sign': ASSET_KEYS.PROP_SIGN,
    'tex_fence': ASSET_KEYS.PROP_FENCE,
    'tex_chest_closed': ASSET_KEYS.PROP_CHEST_CLOSED,
    'tex_chest_opened': ASSET_KEYS.PROP_CHEST_OPENED,
    'tex_npc': ASSET_KEYS.NPC_GUIDE,
    'tex_shadow': ASSET_KEYS.PROP_SHADOW,
    'tex_leaf': ASSET_KEYS.VFX_LEAF,
    'tex_wall': ASSET_KEYS.PROP_WALL,
    'tex_stump': ASSET_KEYS.PROP_STUMP,
    'tex_workbench': ASSET_KEYS.PROP_WORKBENCH,
    'tex_gate_closed': ASSET_KEYS.PROP_GATE_CLOSED,
    'tex_gate_open': ASSET_KEYS.PROP_GATE_OPEN,
    'tex_butterfly': ASSET_KEYS.VFX_BUTTERFLY,
    'tex_bird': ASSET_KEYS.VFX_BIRD,
    'tex_ladder_hatch_down': ASSET_KEYS.PROP_LADDER_HATCH_DOWN,
    'tex_ladder_hatch_up': ASSET_KEYS.PROP_LADDER_HATCH_UP
};

// ==========================================
// 7. HELPER FUNCTIONS FOR SCENES & MANAGERS
// ==========================================
function getAsset(keyOrAlias) {
    if (!keyOrAlias) return null;
    const resolvedKey = LEGACY_ALIASES[keyOrAlias] || keyOrAlias;
    return ASSET_MANIFEST[resolvedKey] || null;
}

function preloadSceneAssets(scene, categories = null) {
    if (!scene || !scene.load || typeof scene.load.image !== 'function') return;
    const catFilter = categories ? (Array.isArray(categories) ? categories : [categories]) : null;

    Object.values(ASSET_MANIFEST).forEach(asset => {
        if (catFilter && !catFilter.includes(asset.category)) return;

        if (asset.type === 'spritesheet') {
            if (typeof scene.load.spritesheet === 'function') {
                scene.load.spritesheet(asset.key, asset.path, {
                    frameWidth: asset.frameWidth,
                    frameHeight: asset.frameHeight
                });
            }
        } else {
            scene.load.image(asset.key, asset.path);
        }
    });

    // Also register legacy aliases as alias image textures if needed
    Object.entries(LEGACY_ALIASES).forEach(([aliasKey, canonicalKey]) => {
        const canonicalAsset = ASSET_MANIFEST[canonicalKey];
        if (canonicalAsset && canonicalAsset.type === 'image') {
            if (!catFilter || catFilter.includes(canonicalAsset.category)) {
                scene.load.image(aliasKey, canonicalAsset.path);
            }
        }
    });
}

function applyAssetOrigin(sprite, keyOrAlias) {
    const asset = getAsset(keyOrAlias);
    if (sprite && asset && asset.anchor && typeof sprite.setOrigin === 'function') {
        sprite.setOrigin(asset.anchor.x, asset.anchor.y);
    }
}

// Global scope registration for browser environment
if (typeof window !== 'undefined') {
    window.ASSET_KEYS = ASSET_KEYS;
    window.ASSET_MANIFEST = ASSET_MANIFEST;
    window.LEGACY_ALIASES = LEGACY_ALIASES;
    window.getAsset = getAsset;
    window.preloadSceneAssets = preloadSceneAssets;
    window.applyAssetOrigin = applyAssetOrigin;
}

// CommonJS export for Node.js test environment
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ASSET_KEYS,
        ASSET_MANIFEST,
        LEGACY_ALIASES,
        getAsset,
        preloadSceneAssets,
        applyAssetOrigin
    };
}
