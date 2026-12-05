# TOYA ADVENTURE'S — Journal des Changements Assets (`CHANGELOG_ASSETS.md`)

## [3.0.0] — 2026-12-05 — Refonte Graphique Intégrale des Personnages HD 16/32-bit (SpriteKiln ComfyUI)

### Synthèse Chiffrée
- **241 / 241 assets graphiques actifs** validés (`validate_assets.js`, 0 erreur, 0 avertissement) + **6 pistes OST MP3** (`2,44 Mo`), verrou `assets/collection.webp` (`1 422 058 o`) intact.
- **Toya V3 (`64×96` HD 1×1 natif)** : référence maîtresse `toya_master_ref.png` + turnaround 8 directions `SK_Rotate8Directions` (`assets/characters/toya_refs/dir_*.png`) + **21 feuilles d'animation fluides** (4 à 8 frames, dont nouvelles `toya_attack_heavy.png` 8f et `toya_cast.png` 8f, sans fente de taille) + **12 calques d'équipement `256×96`**.
- **19 PNJ distincts (`64×96`) + 19 feuilles idle 4 frames (`*_sheet.png`)** : 9 PNJ canoniques refondus + **10 nouveaux archétypes** (`farmer`, `lumberjack`, `miner`, `fisher`, `child`, `healer`, `cook`, `warrior`, `rogue`, `druid`), avec 2 régénérations ciblées post-critique (`npc_merchant` & `npc_warrior`).
- **14 Monstres & Boss originaux + 14 feuilles 6 frames (`*_sheet.png`)** : `48×48` (`slime_charger`, `spider`), `96×96` (`goblin_shooter`, `wolf`, nouveau `boar`, `skeleton`, `bandit`, `forest_creature`, nouveau `fire_elemental`, nouveau `whelp_dragon`, `ancient_spirit`), `128×128` (`golem`, `mini_boss_warden`), et **Boss Colossal `192×192`** (`boss_guardian`).
- **Intégration Phaser 2.5D & Outil Studio** : `Player.js` (hitbox pieds `22×14`), `Enemy.js` (hitboxes multi-tailles, frame blessure `5`, barre PV pixel-art au-dessus des ennemis blessés, télégraphe `!` dégagé), `WorldScene.js` & `maps.js` (PNJ animés 4f + nouveaux habitants/monstres sauvages dans `Village`), `BattleScene.js` (`64×96 @2×` vs Boss `192×192 @2×`), et **`CharacterShowcaseScene` 4 modes** (`inspector`, `humanoids`, `bestiary`, `sandbox`).
- **Tests & QA Live** : **344 / 344 tests PASS**, **2 passes de 10 captures Chrome live** (0 erreur console / 0 exception / 0 404).

---

## [2.2.0] — 2026-12-04 — Refonte et Harmonisation Intégrale des Personnages & Intégration Phaser

### Synthèse Chiffrée
- **100 % des personnages harmonisés** (20 feuilles Toya + 12 calques équipement + 9 PNJ + 11 ennemis/boss + 11 feuilles 4 frames = **63 fichiers**) sur une densité pixel-art strictement uniforme **`2×2`** (`1 texel = 2×2 px`, 0 mixel, 0 halo alpha, contour `#1a1418`, ancrage pieds verrouillé ±0 px).
- **`npc_guide.png` standardisé de `48×64` → `64×64`** : 100 % des humanoïdes partagent le format `64×64`, `origin (0.5, 0.95)`, `scale 1.0`.
- **Nouvelle scène d'étalonnage** : `src/scenes/CharacterShowcaseScene.js` (`?showcase=characters` / `?showcase=bestiary`).
- **Corrections Phaser** : fin des échelles fractionnaires (`0.84` sur PNJ, `2.5` / `1.6` en `BattleScene` → entiers `1.0` et `2`), filtrage `NEAREST` forcé, animations 4 frames branchées sur `Enemy`, ombres et marqueurs `!` harmonisés, `village_craft_atelier` dégagé de l'arbre `(25, 11)`.
- **Tests** : **344 / 344 PASS** (+2 tests anti-régression `SK-30` & `SK-31`), **204 / 204** assets validés, **2 passes de QA visuelle Chrome live** (AVANT / APRÈS).

---

## [2.1.0] — 2026-12-03 — Refonte ComfyUI-SpriteKiln (Packs 01–12), Scène Référence Village & Bande-Son RPG ACE-Step 1.5

### Synthèse Chiffrée
- **Pipeline graphique local 100 % open-weight** : ComfyUI local (`127.0.0.1:8188`, RX 6700 XT ROCm) + `ComfyUI-SpriteKiln` + **Qwen Image 2.1 Turbo Int8** (Apache 2.0), ancré sur la palette maîtresse *Toya Reference Hearth & Emerald 56* (`scripts/spritekiln/art_direction.json`, support `styleRef` dans `comfy_client.js`).
- **204 / 204 assets graphiques** régénérés/harmonisés et validés (`validate_assets.js`, 0 erreur, 0 warning), verrou `assets/collection.webp` intact (`1 422 058 o`).
- **6 pistes musicales instrumentales RPG** (`assets/audio/ost_*.mp3`, 48 kHz stéréo, 128 kbps, `-1.5 dBFS`) composées localement via **ComfyUI MCP** + **ACE-Step 1.5 Turbo AIO** (Apache 2.0) en architecture multiagent (`RPG Musical Director` + `Audio Systems Engineer`).
- **Tests** : **342 / 342 PASS** (+10 tests dédiés moteur musical `tests/test_soundtrack_suite.js`).

### Détail des Changements V2.1
- **Packs 01–02 (Terrains, Relief & Eau)** : 26 tuiles biomes 64×64 sans couture + 7 tilesets/Dual-Grid wang16 (`meadow_dirt_64.png`, `biomes_atlas_64.png` 20 frames incluant `dungeon_cracked`/`dungeon_mossy`/`dungeon_runic`/`interior_rug`, 5 strips Dual-Grid), falaises `cliff.png` & murs `wall.png`. Régénération sans `styleRef` des 6 tuiles à fuite panoramique + polissage micro-détail 2 px + harmonisation `grass_tall_0/1`.
- **Packs 03 & 09 (Végétation & Ressources 4 États)** : 14 sprites héros ComfyUI `nativeAlpha` (chêne, érable automnal, tilleul, pin, arbre mort, buissons, fleurs, champignons, souche moussue, rocher, cuivre, cristal arcanique, herbe médicinale) → 24 props végétation/rochers, `canopy_wall.png` (564×138), ombres séparées et 10 planches 4 états (`res_*_states.png`).
- **Packs 04–05 (Architecture & Décorations Village)** : 22 bâtiments et props orthogonaux stricts (`0°`) générés en `nativeAlpha` (`house`, `house_alt` ardoise, `inn` 2 étages, `forge`, `craft_atelier`, `merchant_stall`, `warehouse`, `well` arche propre `SK-29`, `cave_entrance`, `dungeon_entrance`, `bridge_wood`, `ruin`, `altar`, `chest_closed/opened`, `workbench`, `campfire`, `barrel`, `lantern`, `bookshelf`, `fence`, `sign`).
- **Packs 06–08 (Toya, 9 PNJ, 11 Ennemis & Boss)** : harmonisation chromatique sans décalage alpha des 32 fichiers Toya + 12 calques équipement + 11 VFX (ancrage pieds `SK-09` préservé ±0 px) ; génération des 9 PNJ distincts et des 11 créatures/boss + 11 feuilles 4 frames (`*_sheet.png`, correctif dilatation alpha frame 2).
- **Packs 10–12 (UI, Icônes & Arène Combat)** : nouvelle arène painterly `battle_bg.png` (800×600), 10 cadres UI bois sculpté/bronze/parchemin 9-slicés, barres `ui_bar_hp.png` / `ui_bar_mp.png`, et 23 icônes RPG 32×32 `nativeAlpha`.
- **Scène Référence Jouable (`Village`)** : chalet ardoise `prop_house_alt`, Auberge 2 étages, Atelier de Craft + Établi, entrée de grotte en falaise, parcelle jardin clôturée récoltable, Milo l'Artisan, Elen la Jardinière et cascade animée organique (`WorldScene.createWaterfall`).
- **Bande-Son Adaptative & Moteur Audio** : 6 pistes maîtrisées (`ost_clearing`, `ost_village`, `ost_wild`, `ost_dungeon`, `ost_boss`, `ost_victory`), fondu enchaîné adaptatif + atténuation intérieure (`0.65×`), déblocage autoplay, touche `[N]` mute + badge HUD + persistance RGPD `rpg_audio_muted`, bible musicale `docs/SOUNDTRACK.md`.

---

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
