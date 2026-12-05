const MapsData = {
    "Village": {
        tileSize: 64,
        dangerLevel: "peaceful",
        biome: "meadow",
        wildStartRow: 17,
        zones: [
            { id: "village_meadow", name: "Clairière du Village", dangerLevel: "peaceful", minY: 0, maxY: 14 },
            { id: "frontier_bridge", name: "Pont des Frontières", dangerLevel: "peaceful", minY: 15, maxY: 16 },
            { id: "wild_south", name: "Terres Sauvages", dangerLevel: "wild", minY: 17, maxY: 24 }
        ],
        landmarks: [
            { id: "village_square", name: "Clairière du Guide", type: "landmark", tileX: 10, tileY: 7, radius: 192, zone: "peaceful" },
            { id: "village_forge", name: "Forge de Borin", type: "building", tileX: 25, tileY: 7, radius: 190, zone: "peaceful" },
            { id: "village_cottage", name: "Chalet du Village", type: "building", tileX: 36, tileY: 4, radius: 200, zone: "peaceful" },
            { id: "frontier_bridge_lm", name: "Pont des Frontières", type: "transition", tileX: 27.5, tileY: 15.5, radius: 180, zone: "wild" },
            { id: "ancient_sanctuary_entry", name: "Sanctuaire Ancien", type: "dungeon", tileX: 14, tileY: 20, radius: 190, zone: "wild" },
            { id: "wild_cache", name: "Cachette de la Prairie", type: "discovery", tileX: 4, tileY: 21, radius: 170, zone: "wild" },
            { id: "ancient_ruins", name: "Ruines du Gardien", type: "ruins", tileX: 34, tileY: 24, radius: 220, zone: "wild" }
        ],
        extraBuildings: [
            { id: "village_slate_cottage", texture: "prop_house_alt", tileX: 9.5, tileY: 3.3, width: 192, height: 240, footprintW: 148, footprintH: 50, occlude: true },
            { id: "village_cliff_cave", texture: "prop_cave_entrance", tileX: 24.0, tileY: 2.8, width: 160, height: 128, footprintW: 124, footprintH: 40, occlude: false },
            { id: "village_forge_bld", texture: "prop_forge", tileX: 26, tileY: 6, width: 192, height: 192, footprintW: 156, footprintH: 52, occlude: true },
            { id: "village_inn_bld", texture: "prop_inn", tileX: 31.2, tileY: 5.5, width: 256, height: 256, footprintW: 192, footprintH: 58, occlude: true },
            { id: "village_craft_atelier", texture: "prop_craft_atelier", tileX: 26.8, tileY: 11.2, width: 192, height: 192, footprintW: 148, footprintH: 48, occlude: true },
            { id: "village_market_stall", texture: "prop_merchant_stall", tileX: 14.5, tileY: 4.5, width: 128, height: 128, footprintW: 96, footprintH: 40, occlude: true },
            { id: "sanctuary_portal_bld", texture: "prop_dungeon_entrance", tileX: 13, tileY: 19.5, width: 192, height: 160, footprintW: 148, footprintH: 36, doorGapW: 54, occlude: true }
        ],
        workbench: {
            id: "village_workbench",
            name: "Établi de l'Atelier",
            tileX: 29.8,
            tileY: 11.8,
            interactionRadius: 84
        },
        waterfalls: [
            { id: "village_river_waterfall", tileX: 22.5, tileY: 14.0, width: 64, height: 96 }
        ],
        extraProps: [
            { id: "village_well", texture: "prop_well", tileX: 8.2, tileY: 5.5, solid: true, footprintW: 40, footprintH: 26 },
            { id: "village_lantern_w", texture: "prop_lantern", tileX: 7, tileY: 8, solid: true, footprintW: 14, footprintH: 10 },
            { id: "village_lantern_e", texture: "prop_lantern", tileX: 14, tileY: 8, solid: true, footprintW: 14, footprintH: 10 },
            { id: "village_lantern_inn", texture: "prop_lantern", tileX: 33.4, tileY: 6.4, solid: true, footprintW: 14, footprintH: 10 },
            { id: "village_campfire", texture: "prop_campfire", tileX: 11.5, tileY: 6.5, solid: true, footprintW: 28, footprintH: 18 },
            { id: "village_market_crate", texture: "prop_crate", tileX: 16.0, tileY: 5.2, solid: true, footprintW: 26, footprintH: 18 },
            { id: "village_forge_barrel", texture: "prop_barrel", tileX: 28.2, tileY: 7.4, solid: true, footprintW: 22, footprintH: 16 },
            { id: "village_wf_rock_w", texture: "prop_rock_large", tileX: 21.6, tileY: 13.8, solid: true, footprintW: 48, footprintH: 26 },
            { id: "village_wf_rock_e", texture: "prop_rock_large", tileX: 23.4, tileY: 13.8, solid: true, footprintW: 48, footprintH: 26 },
            { id: "village_garden_fence_1", texture: "prop_fence", tileX: 16.0, tileY: 10.6, solid: true, footprintW: 44, footprintH: 16 },
            { id: "village_garden_fence_2", texture: "prop_fence", tileX: 17.0, tileY: 10.6, solid: true, footprintW: 44, footprintH: 16 },
            { id: "village_garden_fence_3", texture: "prop_fence", tileX: 18.0, tileY: 10.6, solid: true, footprintW: 44, footprintH: 16 },
            { id: "village_wild_fern", texture: "prop_fern", tileX: 15.5, tileY: 22.0, solid: false },
            { id: "village_wild_flower", texture: "prop_flower_wild", tileX: 8.5, tileY: 11.5, solid: false },
            { id: "village_garden_flower", texture: "prop_flower_patch", tileX: 15.2, tileY: 11.8, solid: false }
        ],
        extraNPCs: [
            {
                id: "npc_blacksmith",
                name: "Borin le Forgeron",
                role: "blacksmith",
                texture: "npc_blacksmith",
                tileX: 26,
                tileY: 8,
                dialogue: "Bienvenue à ma forge, Toya ! Apporte-moi du Cuivre du Sanctuaire Ancien (au sud du pont) : je t'apprends le plan de l'Épée de Fer (+18 ATQ) !"
            },
            {
                id: "npc_merchant",
                name: "Lyra la Marchande",
                role: "merchant",
                texture: "npc_merchant",
                questMarker: false,
                tileX: 14.5,
                tileY: 6,
                dialogue: "Bonjour voyageur ! Je vends des Potions de Soin (15 Or) et j'achète ton Bois ou ta Fibre (10 Or les 3)."
            },
            {
                id: "npc_artisan",
                name: "Milo l'Artisan",
                role: "artisan",
                texture: "npc_artisan",
                questMarker: false,
                tileX: 28.6,
                tileY: 12.6,
                dialogue: "Mon établi est à ta disposition, Toya ! Récolte herbes, fibres et minerais puis appuie sur [K] ou interagis avec l'établi pour fabriquer ton équipement."
            },
            {
                id: "npc_villager",
                name: "Elen la Jardinière",
                role: "villager",
                texture: "npc_villager",
                questMarker: false,
                tileX: 19.0,
                tileY: 11.6,
                dialogue: "Les herbes médicinales et baies sauvages poussent à merveille près de la cascade. N'hésite pas à en récolter avant de franchir le pont !"
            },
            {
                id: "npc_healer_village",
                name: "Sœur Clara la Guérisseuse",
                role: "healer",
                texture: "npc_healer",
                questMarker: false,
                tileX: 7.2,
                tileY: 6.4,
                dialogue: "Que la lumière veille sur tes pas, Toya. N'oublie pas de préparer des Potions de Soin [H] avant d'explorer les ruines du sud."
            },
            {
                id: "npc_cook_inn",
                name: "Gustave l'Aubergiste",
                role: "cook",
                texture: "npc_cook",
                questMarker: false,
                tileX: 31.2,
                tileY: 7.4,
                dialogue: "Bienvenue devant l'Auberge du Foyer Doré ! Le ragoût mijote doucement après une longue journée de récolte."
            },
            {
                id: "npc_guard_bridge",
                name: "Sir Roland le Garde",
                role: "guard",
                texture: "npc_guard",
                questMarker: false,
                tileX: 29.2,
                tileY: 14.0,
                dialogue: "Au-delà du Pont des Frontières s'étendent les Terres Sauvages : loups, sangliers et créatures anciennes y rôdent !"
            },
            {
                id: "npc_fisher_river",
                name: "Marius le Pêcheur",
                role: "fisher",
                texture: "npc_fisher",
                questMarker: false,
                tileX: 24.4,
                tileY: 14.1,
                dialogue: "L'eau turquoise au pied de la cascade regorge de truites argentées. Quel calme apaisant !"
            }
        ],
        extraEnemies: [
            { id: "wild_wolf_1", type: "wolf", tileX: 8, tileY: 19, hp: 40 },
            { id: "wild_boar_1", type: "boar", tileX: 23, tileY: 20, hp: 50 },
            { id: "wild_goblin_1", type: "goblin_shooter", tileX: 29, tileY: 22, hp: 40 }
        ],
        extraDoors: [
            { id: "sanctuary_entrance_door", tileX: 13, tileY: 20.1, width: 56, height: 34, targetMap: "AncientSanctuary", targetSpawn: { x: 7, y: 8 } },
            { id: "village_to_clairiere_door", tileX: 1.4, tileY: 13.0, width: 44, height: 64, targetMap: "Clairiere", targetSpawn: { x: 25, y: 15 } }
        ],
        extraResources: [
            { id: "herb_meadow_1", type: "herb", yields: "herb", tileX: 13, tileY: 11 },
            { id: "garden_herb_1", type: "herb", yields: "herb", tileX: 16.5, tileY: 11.8 },
            { id: "garden_fiber_1", type: "fiber", yields: "fiber", tileX: 17.8, tileY: 11.8 },
            { id: "garden_berry_1", type: "berry", yields: "berry", tileX: 17.2, tileY: 12.9 },
            { id: "cliff_copper_1", type: "copper", yields: "copper", tileX: 22, tileY: 4.5 },
            { id: "herb_meadow_2", type: "herb", yields: "herb", tileX: 22, tileY: 13 },
            { id: "herb_wild_1", type: "herb", yields: "herb", tileX: 16, tileY: 20 }
        ],
        layoutText: [
            "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
            "TCCCT.......t...T......CCTTTT......HHH.T",
            "TCC.....t.......T..t...CCTTTT..>...HHH.T",
            "TCC..S......T...T......CCTTTT......HHH.T",
            "TCC.....t.......TTT...t.......T....d...T",
            "TCC.......T.....TT............T....d...T",
            "TTT..........T..TT..t...t..........d...T",
            "TT....T...N.....TT...TTT...........d...T",
            "TT......>.........TT...T......x..ddddd.T",
            "TTT......ddd.........T........x..d...x.T",
            "TTTT...ddddddd..T....T...........d.....T",
            "TTTT...d.....d.......T...t.......d.....T",
            "T...b..d..t..d.......T.........b.d.....T",
            "T..R...d.....d.......T...........d.....T",
            "T...r..d.....d..b....T...........d.....T",
            "WWWWWWWWWWWWWWWWWWWWWWWWWWBBBBWWWWWWWWWW",
            "WWWWWWWWWWWWWWWWWWWWWWWWWWBBBBWWWWWWWWWW",
            "T....................T.......dddddd....T",
            "T.....b....E...t.....T...t...d....x....T",
            "T............................d...RRR...T",
            "T.......T............T.......d...RRR...T",
            "T...o.........t......T.......d...RRR...T",
            "T.................b..........d....r....T",
            "T..t......t..................d.........T",
            "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"
        ],
        npcsData: {
            "N": { id: "npc1", name: "Guide", dialogue: "Bienvenue.\nUn monde dangereux t'attend.\nDétruis le buisson au sud [Espace].\nTraverse le pont et reste sur tes gardes !", questItem: null, questQty: null }
        },
        chestsData: {
            "o": { id: "chest1", item: { id: "potion", name: "Potion de Soin", qty: 3 }, opened: false }
        },
        bossData: {
            id: "boss_guardian",
            name: "Gardien des Lieux",
            x: 34,
            y: 23,
            type: "major",
            texture: "monster_boss"
        },
        doorsData: {
            houseDoorTarget: "House1",
            houseSpawn: {x: 4, y: 5}
        }
    },
    "House1": {
        tileSize: 64,
        dangerLevel: "peaceful",
        biome: "interior",
        zones: [
            { id: "house_interior", name: "Intérieur du Chalet", dangerLevel: "peaceful", minY: 0, maxY: 6 }
        ],
        landmarks: [
            { id: "house_chest_room", name: "Atelier du Chalet", type: "building", tileX: 4, tileY: 3, radius: 200, zone: "peaceful" }
        ],
        extraProps: [
            { id: "house1_workbench", texture: "prop_workbench", tileX: 2, tileY: 2, solid: true, footprintW: 36, footprintH: 16 },
            { id: "house1_bookshelf", texture: "prop_bookshelf", tileX: 4, tileY: 1.35, solid: true, footprintW: 40, footprintH: 16 },
            { id: "house1_table", texture: "prop_table", tileX: 6, tileY: 4, solid: true, footprintW: 38, footprintH: 18 },
            { id: "house1_chair", texture: "prop_chair", tileX: 5.2, tileY: 4.3, solid: true, footprintW: 18, footprintH: 12 },
            { id: "house1_lantern", texture: "prop_lantern", tileX: 6, tileY: 2, solid: true, footprintW: 14, footprintH: 10 }
        ],
        layoutText: [
            "wwwwwwwww",
            "wfffffffw",
            "wfffffffw",
            "wfffofffw",
            "wfffffffw",
            "wfffffffw",
            "wwwwfwwww" // f is the door back
        ],
        npcsData: {},
        chestsData: {
            "o": { id: "chest_house", item: { id: "sword_upgrade", name: "Pierre à Aiguiser", qty: 1 }, opened: false }
        },
        doorsData: {
            "f_door": { targetMap: "Village", targetSpawn: {x: 35, y: 5} }
        }
    },
    "Clairiere": {
        displayName: "Clairière des Premiers Pas",
        tileSize: 64,
        dangerLevel: "peaceful",
        biome: "clearing",
        zones: [
            { id: "old_trail", name: "Le Vieux Sentier", dangerLevel: "wild", minX: 19, maxX: 27, minY: 0, maxY: 19 },
            { id: "clairiere_peaceful", name: "Clairière des Premiers Pas", dangerLevel: "peaceful", minX: 0, maxX: 27, minY: 0, maxY: 19 }
        ],
        landmarks: [
            { id: "clearing_cabin", name: "Cabane de la Clairière", type: "building", tileX: 5, tileY: 4, radius: 180, zone: "peaceful" },
            { id: "clearing_explore", name: "Cœur de la Clairière", type: "landmark", tileX: 7, tileY: 8, radius: 192, zone: "peaceful" },
            { id: "clearing_pond", name: "Mare aux Libellules", type: "landmark", tileX: 4.5, tileY: 15, radius: 150, zone: "peaceful" },
            { id: "clairiere_secret", name: "Bosquet Caché", type: "discovery", optional: true, tileX: 15, tileY: 2, radius: 140, zone: "peaceful" },
            { id: "old_trail", name: "Le Vieux Sentier", type: "wild", tileX: 21, tileY: 12, radius: 192, zone: "wild" },
            { id: "clearing_exit", name: "Sortie du Sentier Forestier", type: "transition", tileX: 25, tileY: 15, radius: 160, zone: "wild" }
        ],
        workbench: {
            id: "workbench",
            name: "Établi de la Clairière",
            tileX: 8,
            tileY: 7,
            interactionRadius: 80
        },
        gate: {
            id: "clearing_gate",
            name: "Barrière du Vieux Sentier",
            tileX: 18,
            tileY: 12,
            width: 64,
            height: 64,
            flag: "clearing_gate_open"
        },
        extraProps: [
            { id: "clairiere_campfire", texture: "prop_campfire", tileX: 10.2, tileY: 6.2, solid: true, footprintW: 26, footprintH: 16 },
            { id: "clairiere_crate", texture: "prop_crate", tileX: 2.3, tileY: 7.4, solid: true, footprintW: 24, footprintH: 16 },
            { id: "clairiere_flower_w", texture: "prop_flower_wild", tileX: 3.2, tileY: 9.2, solid: false },
            { id: "clairiere_fern_e", texture: "prop_fern", tileX: 11.4, tileY: 10.6, solid: false }
        ],
        extraResources: [
            { id: "stump_1", type: "stump", yields: "wood", quantity: 1, tileX: 7, tileY: 4 },
            { id: "stump_2", type: "stump", yields: "wood", quantity: 1, tileX: 11, tileY: 14 },
            { id: "fiber_1", type: "fiber", yields: "fiber", quantity: 1, tileX: 3, tileY: 12 },
            { id: "fiber_2", type: "fiber", yields: "fiber", quantity: 1, tileX: 13, tileY: 8 },
            { id: "herb_clearing_1", type: "herb", yields: "herb", quantity: 1, tileX: 9, tileY: 16 },
            { id: "berry_secret_1", type: "berry", yields: "berry", quantity: 2, secret: true, tileX: 14, tileY: 2 },
            { id: "berry_secret_2", type: "berry", yields: "berry", quantity: 1, secret: true, tileX: 15, tileY: 1 }
        ],
        extraDoors: [
            { id: "clairiere_to_village_door", tileX: 26.8, tileY: 15, width: 48, height: 72, targetMap: "Village", targetSpawn: { x: 5, y: 3 } }
        ],
        layoutText: [
            "TTTTTTTTTTTTTTTTTTCTTTTTTTTT",
            "TT.t.........t...TCt.....t.T",
            "T...............oTC..t.r...T",
            "T.t.HHH..T.tTTTTTTCT..t..r.T",
            "T...HHH...d.......C.t...T..T",
            "T.t.HHH...d.r.....C..R...t.T",
            "T..x.d.x..d.......C...t....T",
            "T....S.>..d...b...C.t..r...T",
            "T....ddddNd.......C....T.t.T",
            "T..b.d...dddd..t..C.r..t...T",
            "T....d......d.....Ct.....r.T",
            "T..ddd......d....xC..E..t..T",
            "T....d......dddddddddddddd.T",
            "T.r..dddddd......xC...d.E..T",
            "T...WWW........r..C..td..>.T",
            "T..WWWW.b.........C...dddddd",
            "T...WW............C.r..t...T",
            "T.t.....t....t....C..T..R..T",
            "T..t......t.....t.Ct....t..T",
            "TTTTTTTTTTTTTTTTTTCTTTTTTTTT"
        ],
        npcsData: {
            "N": {
                id: "npc_guide_intro",
                name: "Guide",
                texture: "npc_guide",
                dialogue: "Te voilà réveillé ! Explore la clairière et rapporte-moi Bois ×3 et Pierre ×2.",
                questItem: null,
                questQty: null
            }
        },
        chestsData: {
            "o": {
                id: "chest_clairiere_secret",
                item: { id: "berry", name: "Baie sauvage", qty: 3, iconKey: "item_berry" },
                gold: 15,
                opened: false
            }
        },
        doorsData: {
            houseDoorTarget: "ClearingCabin",
            houseSpawn: { x: 4, y: 5 }
        }
    },
    "ClearingCabin": {
        displayName: "Cabane de la Clairière",
        tileSize: 64,
        isIndoor: true,
        dangerLevel: "peaceful",
        biome: "interior",
        zones: [
            { id: "clearing_cabin_interior", name: "Intérieur de la Cabane", dangerLevel: "peaceful", minY: 0, maxY: 6 }
        ],
        landmarks: [
            { id: "clearing_cabin_room", name: "Cabane de la Clairière", type: "building", tileX: 4, tileY: 3, radius: 200, zone: "peaceful" }
        ],
        extraProps: [
            { id: "cabin_bookshelf", texture: "prop_bookshelf", tileX: 4, tileY: 1.35, solid: true, footprintW: 40, footprintH: 16 },
            { id: "cabin_table", texture: "prop_table", tileX: 2, tileY: 4, solid: true, footprintW: 38, footprintH: 18 },
            { id: "cabin_chair", texture: "prop_chair", tileX: 2.9, tileY: 4.3, solid: true, footprintW: 18, footprintH: 12 },
            { id: "cabin_barrel_1", texture: "prop_barrel", tileX: 6.5, tileY: 4.5, solid: true, footprintW: 24, footprintH: 16 },
            { id: "cabin_lantern", texture: "prop_lantern", tileX: 6, tileY: 2, solid: true, footprintW: 14, footprintH: 10 }
        ],
        layoutText: [
            "wwwwwwwww",
            "wfffffffw",
            "wfffffffw",
            "wfffofffw",
            "wfffffffw",
            "wfffffffw",
            "wwwwfwwww"
        ],
        npcsData: {},
        chestsData: {
            "o": {
                id: "chest_clearing_cabin",
                item: { id: "potion", name: "Potion de Soin", qty: 1, iconKey: "item_potion" },
                opened: false
            }
        },
        doorsData: {
            "f_door": { targetMap: "Clairiere", targetSpawn: { x: 5, y: 6 } }
        }
    },
    "AncientSanctuary": {
        displayName: "Sanctuaire Ancien",
        tileSize: 64,
        dangerLevel: "wild",
        biome: "dungeon",
        zones: [
            { id: "sanctuary_hall", name: "Sanctuaire Ancien", dangerLevel: "wild", terrainStyle: "combat", minY: 0, maxY: 10 }
        ],
        landmarks: [
            { id: "sanctuary_altar_room", name: "Autel Runique du Sanctuaire", type: "dungeon", tileX: 7, tileY: 3, radius: 190, zone: "wild" }
        ],
        altar: {
            id: "sanctuary_altar",
            name: "Autel Runique",
            tileX: 7,
            tileY: 3,
            requiredItemId: "crystal",
            requiredQty: 1,
            flag: "sanctuary_altar_activated",
            rewardItem: { id: "sword_iron", name: "Épée de Fer", qty: 1, iconKey: "equip_icon_sword_iron", slot: "weapon", damageBonus: 18 },
            rewardGold: 50,
            rewardXp: 80
        },
        extraResources: [
            { id: "sanctuary_copper_w", type: "copper", yields: "copper", quantity: 2, tileX: 3, tileY: 5 },
            { id: "sanctuary_copper_e", type: "copper", yields: "copper", quantity: 2, tileX: 11, tileY: 5 },
            { id: "sanctuary_crystal", type: "crystal", yields: "crystal", quantity: 1, tileX: 7, tileY: 5 }
        ],
        extraProps: [
            { id: "sanctuary_lantern_1", texture: "prop_lantern", tileX: 5, tileY: 3, solid: true, footprintW: 14, footprintH: 10 },
            { id: "sanctuary_lantern_2", texture: "prop_lantern", tileX: 9, tileY: 3, solid: true, footprintW: 14, footprintH: 10 },
            { id: "sanctuary_statue_w", texture: "prop_statue", tileX: 2.5, tileY: 2.0, solid: true, footprintW: 30, footprintH: 18 },
            { id: "sanctuary_statue_e", texture: "prop_statue", tileX: 12.5, tileY: 2.0, solid: true, footprintW: 30, footprintH: 18 }
        ],
        extraDoors: [
            { id: "sanctuary_exit_door", tileX: 7, tileY: 9.8, width: 96, height: 36, targetMap: "Village", targetSpawn: { x: 13, y: 21.3 } }
        ],
        layoutText: [
            "CCCCCCCCCCCCCCC",
            "C......o......C",
            "C.............C",
            "C.............C",
            "C..R.......R..C",
            "C.............C",
            "C..E.......E..C",
            "C.............C",
            "C......S......C",
            "C.............C",
            "CCCCCC...CCCCCC"
        ],
        npcsData: {},
        chestsData: {
            "o": { id: "chest_sanctuary", item: { id: "potion", name: "Potion de Soin", qty: 2, iconKey: "item_potion" }, gold: 30, opened: false }
        },
        doorsData: {}
    }
};

if (typeof window !== 'undefined') {
    window.MapsData = MapsData;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MapsData;
}
