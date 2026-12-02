# TOYA ADVENTURE'S V2 — Journal des Changements Assets (`CHANGELOG_ASSETS.md`)

## [2.0.0] — 2026-12-02 — Refonte Graphique Intégrale « Hearth & Ruin »

### Synthèse Chiffrée
- **Assets audités** : 184 assets V1 + 5 fichiers legacy verrouillés.
- **Assets remplacés / refondus** : **181 assets** (sur 184 — `battle_bg.png` conservé comme référence qualité, `hero_spritesheet.png` et `enemy.png` conservés comme fallbacks legacy verrouillés).
- **Nouveaux assets créés** : **20 nouveaux assets** (+ 3 tuiles variantes donjon individuelles) → **204 assets actifs** dans `src/data/assets.js` et `ASSET_MANIFEST.json`.
- **Pipeline V2 créé** : 6 scripts modulaires déterministes sous `scripts/v2_art/` (`palette_v2.js`, `v2_terrains.js`, `v2_vegetation_resources.js`, `v2_buildings_props.js`, `v2_characters.js`, `v2_enemies.js`, `v2_items_vfx.js`, `v2_ui.js`).

---

### Détail par Lot (Commits Atomiques)

#### Lot 1 — Audit, Direction Artistique & Terrains (`785ccb4`)
- Création de `ASSET_AUDIT.md`, `ART_DIRECTION.md` et du moteur palette/pixel-art `scripts/v2_art/palette_v2.js` (*Hearth & Ruin 56*, lumière haut-gauche, hue-shifting, densité 1 texel = 2×2 px).
- Refonte complète des **27 tuiles biomes** (`assets/tilesets/biomes/`), de `meadow_dirt_64.png` (8 frames) et de `biomes_atlas_64.png` (étendu à **20 frames**, incluant 4 variantes de dalles de donjon : propre, fissurée, moussue, runique + tapis intérieur).
- Reconstruction mathématiquement sans couture des **5 planches Dual-Grid 15-piece wang16** (`grass_dirt`, `water_bank`, `grass_sand`, `grass_cobble`, `forest_dirt`).

#### Lot 2 — Végétation & Ressources 4 États (`8cadea8`)
- Suppression de 100 % des trous blancs opaques dans les canopées d'arbres (`tree_large`, `tree_oak_var1/2`, `tree_small`, `tree_small_var1`, `tree_pine`, `tree_pine_var1`, `canopy_wall`).
- Refonte des **27 sprites de végétation, rochers et ombres** (`bush`, `bush_berry`, `fern`, `herb_patch`, `flower_patch`, `flower_wild`, `mushroom_patch`, `roots`, `vines`, `rare_plant`, `stump`, `stump_mossy`, `rock*`, `shadow*`).
- Refonte des **10 feuilles de ressources récoltables 4 états** (`res_*_states.png`, 256×64) : suppression totale des socles de terre isométriques collés (cristaux, cuivre, fer, essence magique) et différenciation nette des 4 frames (`available`, `harvesting`, `depleted`, `respawning`).

#### Lot 3 — Architecture Orthogonale & Décorations (`85ecc08`)
- Conversion en **perspective 3/4 orthogonale stricte** des 4 assets isométriques fautifs : `inn.png`, `craft_atelier.png`, `warehouse.png`, `crate.png`.
- Refonte complète des 27 bâtiments et props (`house`, `house_alt`, `forge`, `merchant_stall`, `well` à arche 100 % transparente, `dungeon_entrance`, `cave_entrance`, `altar`, `statue`, `ruin`, `bridge_wood/stone`, `cliff`, `wall`, `workbench`, `sign`, `fence`, `gate_closed/open`, `chest_closed/open`, `barrel`, `lantern`).
- Ajout de **5 nouveaux décors intérieurs & extérieurs** (`assets/props/decorations/`) : `campfire.png`, `table.png`, `chair.png`, `bookshelf.png`, `rug.png`.

#### Lot 4 — Toya V2, 9 PNJ & 11 Ennemis/Boss (`48ecce6`)
- Refonte complète de **Toya** (`toya_master_ref`, `toya_idle_8dir`, `toya_walk_8dir`, `toya_run_8dir`, `toya_spritesheet` + 13 actions existantes) avec ancrage pieds verrouillé (±0 px), correction définitive des frames de marche latérale W/E et suppression de l'artefact orange crânien.
- Ajout de **2 nouvelles actions Toya** : `toya_fish.png` (pêche) et `toya_victory.png` (victoire).
- Refonte des **9 PNJ originaux** (`npc_guide`, `npc_elder`, `npc_villager`, `npc_blacksmith`, `npc_merchant`, `npc_artisan`, `npc_guard`, `npc_explorer`, `npc_alchemist`) — zéro poche grise.
- Refonte des **11 familles d'ennemis & boss** + leurs **11 feuilles 4 frames** (`slime_charger`, `goblin_shooter`, `forest_creature`, `wolf` désormais quadrupède, `spider`, `bandit`, `skeleton`, `ancient_spirit`, `golem`, `mini_boss_warden`, `boss_guardian` sans poche grise).

#### Lot 5 — Icônes d'Objets, Calques d'Équipement & VFX (`d0583b6`)
- Refonte des **30 icônes d'objets/équipements** 32×32 (incluant `sword_iron.png` désormais en véritable épée d'acier) + **3 nouvelles icônes** (`dagger_iron.png`, `fishing_rod.png`, `food_stew.png`).
- Refonte des **12 calques modulaires Toya** (`assets/characters/equipment/layer_*.png`) alignés au pixel près sur Toya V2.
- Refonte des 3 VFX ambiants (`leaf`, `butterfly`, `bird`) + création de **8 nouvelles feuilles VFX pixel-art 4 frames** (`assets/effects/vfx_slash`, `vfx_impact`, `vfx_magic`, `vfx_heal`, `vfx_dust`, `vfx_harvest`, `vfx_fire`, `vfx_levelup`).

#### Lot 6 — Interface Fantasy V2, Intégration Phaser & Cartes (`177fe28` + polish QA)
- Création du kit UI pixel-art bois sculpté & bronze doré (`scripts/v2_art/v2_ui.js`, 18 PNGs incluant `ui_hud_frame.png` et `ui_dialogue_frame.png`).
- Intégration dans `HUDScene.js`, `UIScene.js`, `TerrainRenderer.js` (dalles de donjon multi-variantes + tapis intérieur), `Player.js` (animation pixel-art `vfx_slash` + `toya-fish`/`toya-victory`), `WorldScene.js` (suppression du chevauchement HUD `"Zone Sauvage !"`), `maps.js` (meublage des 5 cartes) et `index.html` (remplacement des emojis `🌿` par des emblèmes SVG pixel-art + thème bois/or).
