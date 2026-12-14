# ASSET_AUDIT — Audit Complet des Assets Graphiques de Toya Adventure's

- **Date d'audit** : 2026-12-09T18:08:34.182Z
- **Branche de travail** : `main` (base `33949ef`, conservée selon directive utilisateur)
- **Branche de référence artistique** : `origin/sprites` (`34fbd8a`)
- **Moteur** : Phaser 3.55.2 (`pixelArt: true`, grille orthogonale 64×64, perspective 3/4, ancrage pieds `0.5 / 0.95`)
- **Pipeline de génération local** : ComfyUI + `ComfyUI-SpriteKiln` + Qwen-Image 2.1 Int8 (`qwen_image_2.1_int8_convrot` / `qwen_image_2.1_turbo_int8_convrot`) sur AMD Radeon RX 6700 XT 12 Go

## 1. Synthèse Git (`main` vs `origin/sprites`)

| Métrique | Valeur |
|---|---|
| Ancêtre commun (`merge-base`) | `7048602` |
| Commits uniquement sur `origin/sprites` | 5 (`5c7411e`, `15dea2f`, `b019453`, `c549609`, `34fbd8a`) + 10 planches Toya restaurées depuis pré-`a01e518` |
| Commits gameplay en avance sur `main` | 20+ (Onboarding R2, Donjons Plateforme 2D `PlatformerScene`, pipeline HQ Qwen-Image 2.1, 418 tests) |
| Assets graphiques harmonisés importables depuis `origin/sprites` | **21 PNG** (dimensions 100 % identiques au manifeste `main`) |
| Asset déjà supérieur sur `main` (à NE PAS écraser) | `assets/characters/toya_actions/toya_attack_sword.png` (commit `22f76c8`, étincelle d’estoc complète) |
| Workflow CI réutilisable sur `origin/sprites` | `.github/workflows/sprites-validation.yml` |

## 2. Synthèse Globale des Assets

| État d'audit | Nombre de fichiers | Description |
|---|---|---|
| `compatible` | **114** | Conformes à la DA 16/32-bit, dimensions exactes, alpha propre ou verrouillés E2E |
| `a_adapter` | **34** | 21 imports directs depuis `origin/sprites` + 12 calques d'équipement + `waterfall_sheet.png` (nettoyage AA) |
| `a_regenerer` | **118** | Anciennes actions Toya, 15 PNJ restants, 14 monstres/planches avec artéfact de déchirure, icônes équipements/compétences, VFX |
| `inutilise` | **135** | Fichiers sources legacy/planches brutes et `toya_refs/` non référencés dans `ASSET_MANIFEST` |
| **Total fichiers graphiques** | **401** | **265** dans `ASSET_MANIFEST` + **136** hors manifeste |

## 3. Défauts Critiques Identifiés par Inspection Visuelle Réelle

1. **P1 — Incohérence d'identité Toya (10 planches d'action)** : Les 9 planches de locomotion/combat de `origin/sprites` (`toya_idle_8dir`, `toya_walk_8dir`, `toya_run_8dir`, `toya_attack_heavy`, `toya_attack_ranged`, `toya_block`, `toya_cast`, `toya_dodge`, `toya_hurt`) + `toya_attack_sword` de `main` forment une nouvelle génération 16/32-bit nette. En revanche, les 10 autres actions (`toya_harvest_wood`, `toya_harvest_mine`, `toya_harvest_herb`, `toya_fish`, `toya_craft`, `toya_interact`, `toya_potion`, `toya_tool`, `toya_victory`, `toya_death`) utilisent encore l'ancienne génération avec des outils collés procéduralement.
2. **P2 — 15 PNJ non harmonisés** : Alors que `npc_elder`, `npc_guide`, `npc_blacksmith` et `npc_merchant` (sur `origin/sprites`) disposent de vraies animations idle 4 frames expressives (clignement des yeux, respiration, palette chaude), les 15 autres PNJ ont des contours noirs épais et 4 copies quasi statiques (bob 1px).
3. **P3 — Artéfact de déchirure critique sur les 14 planches Bestiaire** : L'inspection visuelle de `slime_charger_sheet.png`, `goblin_shooter_sheet.png`, `wolf_sheet.png` et `boss_guardian_sheet.png` révèle des lignes transparentes horizontales (frames 1 et 3) et verticales (frame 4) tranchant les sprites, ainsi que des frames 2 et 5 simplement recolorées en marron/rouge.
4. **P5 — Icônes d'équipement hétérogènes** : 9 icônes 32×32 (`axe_woodcutter`, `pickaxe_miner`, `staff_arcane`, `shield_oak`, `helmet_iron`, `armor_leather`, `cape_crimson`, `bag_adventurer`, `amulet_sun`) sont encore floues/épaisses par rapport aux 3 icônes harmonisées sur `origin/sprites`.
5. **P6 — Icônes de compétences UI rudimentaires** : Les 6 `assets/ui/skill_*.png` (~152–179 octets) sont des traits diagonaux procéduraux très primitifs.
6. **P7 — Effets visuels minimalistes** : Les 8 planches `assets/effects/vfx_*.png` (~293–573 octets) sont des formes géométriques basiques à 2–3 couleurs.
7. **P4 — Anti-aliasing résiduel** : `assets/props/waterfall_sheet.png` présente 3,71 % de pixels semi-transparents.

## 4. Compatibilité Technique Phaser Vérifiée

- **Chargement centralisé** : `src/data/assets.js` (`preloadSceneAssets`) gère l'ensemble des appels `load.image` et `load.spritesheet` (265 entrées).
- **Toya (`src/classes/Player.js`)** : `scale: 1.0`, `origin: (0.5, 0.95)`, hitbox `22×14` offset `(21, 78)` sur frames `64×96`. 8 directions (`S, SW, W, NW, N, NE, E, SE`) pour Idle (4f), Walk (6f), Run (6f) ; 4 directions (`down=0, left=1, right=2, up=3`) ou 1 direction pour les 17 actions.
- **Calques d'équipement (`TOYA_EQUIP_TEXTURE_MAP`)** : 12 feuilles `256×96` (4 frames `64×96` : `S, W, E, N`), synchronisées par `Player.syncEquipmentLayers()` à l'origine `(0.5, 0.95)`.
- **Ennemis (`src/classes/Enemy.js`)** : `origin: (0.5, 0.95)`, `scale: 1.0`. Tailles strictes : `48×48` (hitbox `24×12` : slime, spider), `96×96` (hitbox `34×16` : standards), `128×128` (hitbox `54×24` : golem, mini_boss), `192×192` (hitbox `84×38` : boss_guardian). Planches 6 frames horizontales (`0-1` idle, `2` telegraph, `3` lunge, `4` prowl, `5` hurt).
- **Verrous E2E** : `assets/collection.webp` doit rester exactement à `1 422 058` octets ; `assets/hero_spritesheet.png` et `assets/enemy.png` doivent rester présents pour les tests legacy.

## 5. Tableau Détaillé des 265 Assets du Manifeste Phaser

| Clé Phaser | Chemin | Catégorie | Résolution | Frame / Grille | Anims / Dir | Origine | Échelle | Alpha / AA | État | Priorité |
|---|---|---|---|---|---|---|---|---|---|---|
| `equip_layer_amulet_sun` | `assets/characters/equipment/layer_amulet_sun.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 99.5% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_armor_leather` | `assets/characters/equipment/layer_armor_leather.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 94.5% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_axe_woodcutter` | `assets/characters/equipment/layer_axe_woodcutter.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 97.8% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_bag_adventurer` | `assets/characters/equipment/layer_bag_adventurer.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 94.6% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_boots_traveler` | `assets/characters/equipment/layer_boots_traveler.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 96.5% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_bow_hunter` | `assets/characters/equipment/layer_bow_hunter.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 98.3% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_cape_crimson` | `assets/characters/equipment/layer_cape_crimson.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 91.9% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_helmet_iron` | `assets/characters/equipment/layer_helmet_iron.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 93.8% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_pickaxe_miner` | `assets/characters/equipment/layer_pickaxe_miner.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 98% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_shield_oak` | `assets/characters/equipment/layer_shield_oak.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 97.1% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_staff_arcane` | `assets/characters/equipment/layer_staff_arcane.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 96.4% / 0% | **a_adapter** | P5-equipment |
| `equip_layer_sword_iron` | `assets/characters/equipment/layer_sword_iron.png` | equipment | 256x96 | 64x96 (4x1 (4f)) | 1 / 4-dir overlay (S, W, E, N) | - | 1 | 98.4% / 0% | **a_adapter** | P5-equipment |
| `npc_elder` | `assets/characters/npc_elder.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 58.6% / 0% | **a_adapter** | P1-import |
| `npc_elder_sheet` | `assets/characters/npc_elder_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 58.2% / 0% | **a_adapter** | P1-import |
| `npc_guide` | `assets/characters/npc_guide.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 63.3% / 0% | **a_adapter** | P1-import |
| `npc_guide_sheet` | `assets/characters/npc_guide_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 63% / 0% | **a_adapter** | P1-import |
| `npc_alchemist` | `assets/characters/npcs/npc_alchemist.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 57.7% / 0% | **a_regenerer** | P2-npc |
| `npc_alchemist_sheet` | `assets/characters/npcs/npc_alchemist_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 57.4% / 0% | **a_regenerer** | P2-npc |
| `npc_artisan` | `assets/characters/npcs/npc_artisan.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 71.4% / 0% | **a_regenerer** | P2-npc |
| `npc_artisan_sheet` | `assets/characters/npcs/npc_artisan_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 71.2% / 0% | **a_regenerer** | P2-npc |
| `npc_blacksmith` | `assets/characters/npcs/npc_blacksmith.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 66.5% / 0% | **a_adapter** | P1-import |
| `npc_blacksmith_sheet` | `assets/characters/npcs/npc_blacksmith_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 66.2% / 0% | **a_adapter** | P1-import |
| `npc_child` | `assets/characters/npcs/npc_child.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 81.7% / 0% | **a_regenerer** | P2-npc |
| `npc_child_sheet` | `assets/characters/npcs/npc_child_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 81.5% / 0% | **a_regenerer** | P2-npc |
| `npc_cook` | `assets/characters/npcs/npc_cook.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 70.3% / 0% | **a_regenerer** | P2-npc |
| `npc_cook_sheet` | `assets/characters/npcs/npc_cook_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 70% / 0% | **a_regenerer** | P2-npc |
| `npc_druid` | `assets/characters/npcs/npc_druid.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 49.1% / 0% | **a_regenerer** | P2-npc |
| `npc_druid_sheet` | `assets/characters/npcs/npc_druid_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 48.6% / 0% | **a_regenerer** | P2-npc |
| `npc_explorer` | `assets/characters/npcs/npc_explorer.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 67.7% / 0% | **a_regenerer** | P2-npc |
| `npc_explorer_sheet` | `assets/characters/npcs/npc_explorer_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 67.3% / 0% | **a_regenerer** | P2-npc |
| `npc_farmer` | `assets/characters/npcs/npc_farmer.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 61.9% / 0% | **a_regenerer** | P2-npc |
| `npc_farmer_sheet` | `assets/characters/npcs/npc_farmer_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 61.6% / 0% | **a_regenerer** | P2-npc |
| `npc_fisher` | `assets/characters/npcs/npc_fisher.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 68.3% / 0% | **a_regenerer** | P2-npc |
| `npc_fisher_sheet` | `assets/characters/npcs/npc_fisher_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 68% / 0% | **a_regenerer** | P2-npc |
| `npc_guard` | `assets/characters/npcs/npc_guard.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 60.2% / 0% | **a_regenerer** | P2-npc |
| `npc_guard_sheet` | `assets/characters/npcs/npc_guard_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 59.7% / 0% | **a_regenerer** | P2-npc |
| `npc_healer` | `assets/characters/npcs/npc_healer.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 62.7% / 0% | **a_regenerer** | P2-npc |
| `npc_healer_sheet` | `assets/characters/npcs/npc_healer_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 62.4% / 0% | **a_regenerer** | P2-npc |
| `npc_lumberjack` | `assets/characters/npcs/npc_lumberjack.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 60.8% / 0% | **a_regenerer** | P2-npc |
| `npc_lumberjack_sheet` | `assets/characters/npcs/npc_lumberjack_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 60.5% / 0% | **a_regenerer** | P2-npc |
| `npc_merchant` | `assets/characters/npcs/npc_merchant.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 66.2% / 0% | **a_adapter** | P1-import |
| `npc_merchant_sheet` | `assets/characters/npcs/npc_merchant_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 65.9% / 0% | **a_adapter** | P1-import |
| `npc_miner` | `assets/characters/npcs/npc_miner.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 61.3% / 0% | **a_regenerer** | P2-npc |
| `npc_miner_sheet` | `assets/characters/npcs/npc_miner_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 60.9% / 0% | **a_regenerer** | P2-npc |
| `npc_rogue` | `assets/characters/npcs/npc_rogue.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 65.4% / 0% | **a_regenerer** | P2-npc |
| `npc_rogue_sheet` | `assets/characters/npcs/npc_rogue_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 65% / 0% | **a_regenerer** | P2-npc |
| `npc_villager` | `assets/characters/npcs/npc_villager.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 72.3% / 0% | **a_regenerer** | P2-npc |
| `npc_villager_sheet` | `assets/characters/npcs/npc_villager_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 72% / 0% | **a_regenerer** | P2-npc |
| `npc_warrior` | `assets/characters/npcs/npc_warrior.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 63.2% / 0% | **a_regenerer** | P2-npc |
| `npc_warrior_sheet` | `assets/characters/npcs/npc_warrior_sheet.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S idle 4f) | 0.5,0.95 | 1 | 62.9% / 0% | **a_regenerer** | P2-npc |
| `toya_attack_heavy` | `assets/characters/toya_actions/toya_attack_heavy.png` | character | 512x384 | 64x96 (8x4 (32f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 76.6% / 0% | **a_adapter** | P1-import |
| `toya_attack_ranged` | `assets/characters/toya_actions/toya_attack_ranged.png` | character | 384x384 | 64x96 (6x4 (24f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 76.5% / 0% | **a_adapter** | P1-import |
| `toya_attack_sword` | `assets/characters/toya_actions/toya_attack_sword.png` | character | 384x384 | 64x96 (6x4 (24f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 82.4% / 0% | **compatible** | P1 |
| `toya_block` | `assets/characters/toya_actions/toya_block.png` | character | 256x384 | 64x96 (4x4 (16f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 76.8% / 0% | **a_adapter** | P1-import |
| `toya_cast` | `assets/characters/toya_actions/toya_cast.png` | character | 512x384 | 64x96 (8x4 (32f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 75.6% / 0% | **a_adapter** | P1-import |
| `toya_craft` | `assets/characters/toya_actions/toya_craft.png` | character | 384x96 | 64x96 (6x1 (6f)) | 1 / 1-dir (S / front) | 0.5,0.95 | 1 | 74.5% / 0% | **a_regenerer** | P1-toya |
| `toya_death` | `assets/characters/toya_actions/toya_death.png` | character | 512x96 | 64x96 (8x1 (8f)) | 1 / 1-dir (S / front) | 0.5,0.95 | 1 | 81.8% / 0% | **a_regenerer** | P1-toya |
| `toya_dodge` | `assets/characters/toya_actions/toya_dodge.png` | character | 384x384 | 64x96 (6x4 (24f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 74.5% / 0% | **a_adapter** | P1-import |
| `toya_fish` | `assets/characters/toya_actions/toya_fish.png` | character | 384x96 | 64x96 (6x1 (6f)) | 1 / 1-dir (S / front) | 0.5,0.95 | 1 | 78.1% / 0% | **a_regenerer** | P1-toya |
| `toya_harvest_herb` | `assets/characters/toya_actions/toya_harvest_herb.png` | character | 384x384 | 64x96 (6x4 (24f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 78.6% / 0% | **a_regenerer** | P1-toya |
| `toya_harvest_mine` | `assets/characters/toya_actions/toya_harvest_mine.png` | character | 384x384 | 64x96 (6x4 (24f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 76.8% / 0% | **a_regenerer** | P1-toya |
| `toya_harvest_wood` | `assets/characters/toya_actions/toya_harvest_wood.png` | character | 384x384 | 64x96 (6x4 (24f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 76.5% / 0% | **a_regenerer** | P1-toya |
| `toya_hurt` | `assets/characters/toya_actions/toya_hurt.png` | character | 256x384 | 64x96 (4x4 (16f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 77.5% / 0% | **a_adapter** | P1-import |
| `toya_interact` | `assets/characters/toya_actions/toya_interact.png` | character | 256x384 | 64x96 (4x4 (16f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 77.2% / 0% | **a_regenerer** | P1-toya |
| `toya_potion` | `assets/characters/toya_actions/toya_potion.png` | character | 256x96 | 64x96 (4x1 (4f)) | 1 / 1-dir (S / front) | 0.5,0.95 | 1 | 75.2% / 0% | **a_regenerer** | P1-toya |
| `toya_tool` | `assets/characters/toya_actions/toya_tool.png` | character | 256x384 | 64x96 (4x4 (16f)) | 4 / 4-dir (S, W, E, N) | 0.5,0.95 | 1 | 76.5% / 0% | **a_regenerer** | P1-toya |
| `toya_victory` | `assets/characters/toya_actions/toya_victory.png` | character | 384x96 | 64x96 (6x1 (6f)) | 1 / 1-dir (S / front) | 0.5,0.95 | 1 | 74.9% / 0% | **a_regenerer** | P1-toya |
| `toya_idle_8dir` | `assets/characters/toya_idle_8dir.png` | character | 256x768 | 64x96 (4x8 (32f)) | 8 / 8-dir (S, SW, W, NW, N, NE, E, SE) | 0.5,0.95 | 1 | 76.4% / 0% | **a_adapter** | P1-import |
| `toya_master_ref` | `assets/characters/toya_master_ref.png` | character | 64x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 75.1% / 0% | **a_regenerer** | P1-toya |
| `toya_platformer_sheet` | `assets/characters/toya_platformer_sheet.png` | character | 384x384 | 64x96 (6x4 (24f)) | 5 / side-view (flipX) | 0.5,0.95 | 1 | 77.2% / 0% | **compatible** | P4-platformer |
| `toya_run_8dir` | `assets/characters/toya_run_8dir.png` | character | 384x768 | 64x96 (6x8 (48f)) | 8 / 8-dir (S, SW, W, NW, N, NE, E, SE) | 0.5,0.95 | 1 | 77.5% / 0% | **a_adapter** | P1-import |
| `toya_spritesheet` | `assets/characters/toya_spritesheet.png` | character | 192x384 | 64x96 (3x4 (12f)) | 12 / tile/sheet frames | 0.5,0.95 | 1 | 78% / 0% | **a_regenerer** | P1-toya |
| `toya_walk_8dir` | `assets/characters/toya_walk_8dir.png` | character | 384x768 | 64x96 (6x8 (48f)) | 8 / 8-dir (S, SW, W, NW, N, NE, E, SE) | 0.5,0.95 | 1 | 77% / 0% | **a_adapter** | P1-import |
| `vfx_dust` | `assets/effects/vfx_dust.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 94.7% / 0% | **a_regenerer** | P7-vfx |
| `vfx_fire` | `assets/effects/vfx_fire.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 93.1% / 0% | **a_regenerer** | P7-vfx |
| `vfx_harvest` | `assets/effects/vfx_harvest.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 98.4% / 0% | **a_regenerer** | P7-vfx |
| `vfx_heal` | `assets/effects/vfx_heal.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 98.5% / 0% | **a_regenerer** | P7-vfx |
| `vfx_impact` | `assets/effects/vfx_impact.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 95.5% / 0% | **a_regenerer** | P7-vfx |
| `vfx_levelup` | `assets/effects/vfx_levelup.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 82.4% / 16.11% | **a_regenerer** | P7-vfx |
| `vfx_magic` | `assets/effects/vfx_magic.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 85.7% / 0% | **a_regenerer** | P7-vfx |
| `vfx_slash` | `assets/effects/vfx_slash.png` | vfx | 256x64 | 64x64 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 94.3% / 0% | **a_regenerer** | P7-vfx |
| `enemy` | `assets/enemy.png` | monster | 1024x1024 | image 1x1 | 0 / static | 0.5,0.95 | 0.12 | 14.6% / 0% | **compatible** | legacy-lock |
| `hero` | `assets/hero_spritesheet.png` | character | 1024x1024 | 341x256 (3x4 (12f)) | 12 / tile/sheet frames | 0.5,0.95 | 0.15 | 77.3% / 0% | **compatible** | legacy-lock |
| `item_berry` | `assets/items/berry.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 79.7% / 0% | **a_regenerer** | P5-items |
| `item_bridge` | `assets/items/bridge.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 41.4% / 0% | **a_regenerer** | P5-items |
| `item_coins` | `assets/items/coins.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 81% / 0% | **a_regenerer** | P5-items |
| `item_copper` | `assets/items/copper.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 81.5% / 0% | **a_regenerer** | P5-items |
| `item_crystal` | `assets/items/crystal.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 89.1% / 0% | **a_regenerer** | P5-items |
| `item_dagger_iron` | `assets/items/dagger_iron.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 76.6% / 0% | **a_regenerer** | P5-items |
| `equip_icon_amulet_sun` | `assets/items/equipment/amulet_sun.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 71.9% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_armor_leather` | `assets/items/equipment/armor_leather.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 70.2% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_axe_woodcutter` | `assets/items/equipment/axe_woodcutter.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 88.6% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_bag_adventurer` | `assets/items/equipment/bag_adventurer.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 58.6% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_boots_traveler` | `assets/items/equipment/boots_traveler.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 68.4% / 0% | **a_adapter** | P1-import |
| `equip_icon_bow_hunter` | `assets/items/equipment/bow_hunter.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 91.5% / 0% | **a_adapter** | P1-import |
| `equip_icon_cape_crimson` | `assets/items/equipment/cape_crimson.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 53.9% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_helmet_iron` | `assets/items/equipment/helmet_iron.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 75.8% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_pickaxe_miner` | `assets/items/equipment/pickaxe_miner.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 86.1% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_shield_oak` | `assets/items/equipment/shield_oak.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 49.8% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_staff_arcane` | `assets/items/equipment/staff_arcane.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 85.3% / 0% | **a_regenerer** | P5-equipment |
| `equip_icon_sword_iron` | `assets/items/equipment/sword_iron.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 89.9% / 0% | **a_adapter** | P1-import |
| `item_fiber` | `assets/items/fiber.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 62.9% / 0% | **a_regenerer** | P5-items |
| `item_fishing_rod` | `assets/items/fishing_rod.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 73.4% / 0% | **a_regenerer** | P5-items |
| `item_food_stew` | `assets/items/food_stew.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 61.7% / 0% | **a_regenerer** | P5-items |
| `item_hatchet` | `assets/items/hatchet.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 88.6% / 0% | **a_regenerer** | P5-items |
| `item_herb` | `assets/items/herb.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 86.6% / 0% | **a_regenerer** | P5-items |
| `item_iron` | `assets/items/iron.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 81.5% / 0% | **a_regenerer** | P5-items |
| `item_magic_essence` | `assets/items/magic_essence.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 89.1% / 0% | **a_regenerer** | P5-items |
| `item_mushroom` | `assets/items/mushroom.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 88.5% / 0% | **a_regenerer** | P5-items |
| `item_potion` | `assets/items/potion.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 89.4% / 0% | **a_regenerer** | P5-items |
| `item_rare_ore` | `assets/items/rare_ore.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 81.5% / 0% | **a_regenerer** | P5-items |
| `item_reinforced_staff` | `assets/items/reinforced_staff.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 85.3% / 0% | **a_regenerer** | P5-items |
| `item_stone` | `assets/items/stone.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 80.6% / 0% | **a_regenerer** | P5-items |
| `item_sword_upgrade` | `assets/items/sword_upgrade.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 69.5% / 0% | **a_regenerer** | P5-items |
| `item_trophy` | `assets/items/trophy.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 80.4% / 0% | **a_regenerer** | P5-items |
| `item_wood` | `assets/items/wood.png` | item | 32x32 | image 1x1 | 0 / static | - | 1 | 88.8% / 0% | **a_regenerer** | P5-items |
| `monster_ancient_spirit` | `assets/monsters/ancient_spirit.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 85.3% / 0% | **a_regenerer** | P3-bestiary |
| `monster_ancient_spirit_sheet` | `assets/monsters/ancient_spirit_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 85.3% / 0% | **a_regenerer** | P3-bestiary |
| `monster_bandit` | `assets/monsters/bandit.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 76.7% / 0% | **a_regenerer** | P3-bestiary |
| `monster_bandit_sheet` | `assets/monsters/bandit_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 76.8% / 0% | **a_regenerer** | P3-bestiary |
| `monster_boar` | `assets/monsters/boar.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 74.6% / 0% | **a_regenerer** | P3-bestiary |
| `monster_boar_sheet` | `assets/monsters/boar_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 74.8% / 0% | **a_regenerer** | P3-bestiary |
| `monster_boss` | `assets/monsters/boss_guardian.png` | monster | 192x192 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 74.4% / 0% | **a_regenerer** | P3-bestiary |
| `monster_boss_sheet` | `assets/monsters/boss_guardian_sheet.png` | monster | 1152x192 | 192x192 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 74.5% / 0% | **a_regenerer** | P3-bestiary |
| `monster_fire_elemental` | `assets/monsters/fire_elemental.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 73.9% / 0% | **a_regenerer** | P3-bestiary |
| `monster_fire_elemental_sheet` | `assets/monsters/fire_elemental_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 74.1% / 0% | **a_regenerer** | P3-bestiary |
| `monster_forest_creature` | `assets/monsters/forest_creature.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 72.6% / 0% | **a_regenerer** | P3-bestiary |
| `monster_forest_creature_sheet` | `assets/monsters/forest_creature_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 72.8% / 0% | **a_regenerer** | P3-bestiary |
| `monster_shooter` | `assets/monsters/goblin_shooter.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 76.3% / 0% | **a_regenerer** | P3-bestiary |
| `monster_shooter_sheet` | `assets/monsters/goblin_shooter_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 76.4% / 0% | **a_regenerer** | P3-bestiary |
| `monster_golem` | `assets/monsters/golem.png` | monster | 128x128 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 54.1% / 0% | **a_regenerer** | P3-bestiary |
| `monster_golem_sheet` | `assets/monsters/golem_sheet.png` | monster | 768x128 | 128x128 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 54.4% / 0% | **a_regenerer** | P3-bestiary |
| `monster_mini_boss` | `assets/monsters/mini_boss_warden.png` | monster | 128x128 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 62.6% / 0% | **a_regenerer** | P3-bestiary |
| `monster_mini_boss_sheet` | `assets/monsters/mini_boss_warden_sheet.png` | monster | 768x128 | 128x128 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 62.9% / 0% | **a_regenerer** | P3-bestiary |
| `monster_skeleton` | `assets/monsters/skeleton.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 77.2% / 0% | **a_regenerer** | P3-bestiary |
| `monster_skeleton_sheet` | `assets/monsters/skeleton_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 77.4% / 0% | **a_regenerer** | P3-bestiary |
| `monster_slime` | `assets/monsters/slime_charger.png` | monster | 48x48 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 65% / 0% | **a_regenerer** | P3-bestiary |
| `monster_slime_sheet` | `assets/monsters/slime_charger_sheet.png` | monster | 288x48 | 48x48 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 65.6% / 0% | **a_regenerer** | P3-bestiary |
| `monster_spider` | `assets/monsters/spider.png` | monster | 48x48 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 67.8% / 0% | **a_regenerer** | P3-bestiary |
| `monster_spider_sheet` | `assets/monsters/spider_sheet.png` | monster | 288x48 | 48x48 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 67.9% / 0% | **a_regenerer** | P3-bestiary |
| `monster_whelp_dragon` | `assets/monsters/whelp_dragon.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 67.7% / 0% | **a_regenerer** | P3-bestiary |
| `monster_whelp_dragon_sheet` | `assets/monsters/whelp_dragon_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 68% / 0% | **a_regenerer** | P3-bestiary |
| `monster_wolf` | `assets/monsters/wolf.png` | monster | 96x96 | image 1x1 | 0 / static | 0.5,0.95 | 1 | 77.5% / 0% | **a_regenerer** | P3-bestiary |
| `monster_wolf_sheet` | `assets/monsters/wolf_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 6 / 1-dir (idle/telegraph/lunge/prowl/hurt, flipX) | 0.5,0.95 | 1 | 77.5% / 0% | **a_regenerer** | P3-bestiary |
| `bg_cavern_far` | `assets/platformer/bg_cavern_far.png` | platformer | 800x600 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P4-platformer |
| `bg_cavern_mid` | `assets/platformer/bg_cavern_mid.png` | platformer | 800x600 | image 1x1 | 0 / static | - | 1 | 79.2% / 0% | **compatible** | P4-platformer |
| `bg_cavern_near` | `assets/platformer/bg_cavern_near.png` | platformer | 800x600 | image 1x1 | 0 / static | - | 1 | 90.1% / 0% | **compatible** | P4-platformer |
| `platformer_chain_tile` | `assets/platformer/chain_tile.png` | prop | 32x64 | image 1x1 | 0 / static | - | 1 | 53.5% / 0% | **compatible** | P4-env |
| `platformer_checkpoint_sheet` | `assets/platformer/checkpoint_brazier_sheet.png` | prop | 192x64 | 64x64 (3x1 (3f)) | 3 / tile/sheet frames | - | 1 | 62.3% / 0% | **compatible** | P4-env |
| `crystal_cluster` | `assets/platformer/crystal_cluster.png` | prop | 48x48 | image 1x1 | 0 / static | - | 1 | 61.1% / 0% | **compatible** | P4-env |
| `enemy_ancient_spirit_side_sheet` | `assets/platformer/enemy_ancient_spirit_side_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 4 / side-view (flipX) | 0.5,0.95 | 1 | 82.7% / 0% | **compatible** | P4-platformer |
| `enemy_skeleton_side_sheet` | `assets/platformer/enemy_skeleton_side_sheet.png` | monster | 576x96 | 96x96 (6x1 (6f)) | 4 / side-view (flipX) | 0.5,0.95 | 1 | 79.2% / 0% | **compatible** | P4-platformer |
| `enemy_slime_side_sheet` | `assets/platformer/enemy_slime_side_sheet.png` | monster | 288x48 | 48x48 (6x1 (6f)) | 4 / side-view (flipX) | 0.5,0.95 | 1 | 56% / 0% | **compatible** | P4-platformer |
| `enemy_spider_side_sheet` | `assets/platformer/enemy_spider_side_sheet.png` | monster | 288x48 | 48x48 (6x1 (6f)) | 4 / side-view (flipX) | 0.5,0.95 | 1 | 66.6% / 0% | **compatible** | P4-platformer |
| `platformer_exit_portal` | `assets/platformer/exit_portal.png` | prop | 64x80 | image 1x1 | 0 / static | - | 1 | 18.4% / 0% | **compatible** | P4-env |
| `platformer_ladder` | `assets/platformer/ladder_64.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 49.2% / 0% | **compatible** | P4-env |
| `prop_ladder_hatch_down` | `assets/platformer/ladder_hatch_down.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 24.6% / 0% | **compatible** | P4-env |
| `prop_ladder_hatch_up` | `assets/platformer/ladder_hatch_up.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 24.6% / 0% | **compatible** | P4-env |
| `platformer_lever_sheet` | `assets/platformer/lever_sheet.png` | prop | 128x64 | 64x64 (2x1 (2f)) | 2 / tile/sheet frames | - | 1 | 70.5% / 0% | **compatible** | P4-env |
| `platformer_locked_door_sheet` | `assets/platformer/locked_door_sheet.png` | prop | 128x128 | 64x128 (2x1 (2f)) | 2 / tile/sheet frames | - | 1 | 30.9% / 0% | **compatible** | P4-env |
| `platformer_moving_platform` | `assets/platformer/moving_platform.png` | prop | 128x32 | image 1x1 | 0 / static | - | 1 | 1.6% / 0% | **compatible** | P4-env |
| `platformer_spikes_sheet` | `assets/platformer/spikes_sheet.png` | prop | 192x32 | 64x32 (3x1 (3f)) | 3 / tile/sheet frames | - | 1 | 59.4% / 0% | **compatible** | P4-env |
| `vfx_bird` | `assets/props/bird.png` | vfx | 24x24 | image 1x1 | 0 / static | - | 1 | 62.5% / 0% | **compatible** | P4-env |
| `prop_altar` | `assets/props/buildings/altar.png` | prop | 96x96 | image 1x1 | 0 / static | - | 1 | 53.6% / 0% | **compatible** | P4-env |
| `prop_barrel` | `assets/props/buildings/barrel.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 54.3% / 0% | **compatible** | P4-env |
| `prop_bridge_stone` | `assets/props/buildings/bridge_stone.png` | prop | 128x64 | image 1x1 | 0 / static | - | 1 | 21.5% / 0% | **compatible** | P4-env |
| `prop_bridge_wood` | `assets/props/buildings/bridge_wood.png` | prop | 128x64 | image 1x1 | 0 / static | - | 1 | 64.6% / 0% | **compatible** | P4-env |
| `prop_cave_entrance` | `assets/props/buildings/cave_entrance.png` | prop | 160x128 | image 1x1 | 0 / static | - | 1 | 64.6% / 0% | **compatible** | P4-env |
| `prop_craft_atelier` | `assets/props/buildings/craft_atelier.png` | prop | 192x192 | image 1x1 | 0 / static | - | 1 | 42.6% / 0% | **compatible** | P4-env |
| `prop_crate` | `assets/props/buildings/crate.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 59.4% / 0% | **compatible** | P4-env |
| `prop_dungeon_entrance` | `assets/props/buildings/dungeon_entrance.png` | prop | 192x160 | image 1x1 | 0 / static | - | 1 | 37.7% / 0% | **compatible** | P4-env |
| `prop_forge` | `assets/props/buildings/forge.png` | prop | 192x192 | image 1x1 | 0 / static | - | 1 | 43% / 0% | **compatible** | P4-env |
| `prop_house_alt` | `assets/props/buildings/house_alt.png` | prop | 192x240 | image 1x1 | 0 / static | - | 1 | 44.2% / 0% | **compatible** | P4-env |
| `prop_inn` | `assets/props/buildings/inn.png` | prop | 256x256 | image 1x1 | 0 / static | - | 1 | 45.9% / 0% | **compatible** | P4-env |
| `prop_lantern` | `assets/props/buildings/lantern.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 84.8% / 0% | **compatible** | P4-env |
| `prop_merchant_stall` | `assets/props/buildings/merchant_stall.png` | prop | 128x128 | image 1x1 | 0 / static | - | 1 | 33.2% / 0% | **compatible** | P4-env |
| `prop_statue` | `assets/props/buildings/statue.png` | prop | 64x96 | image 1x1 | 0 / static | - | 1 | 60% / 0% | **compatible** | P4-env |
| `prop_warehouse` | `assets/props/buildings/warehouse.png` | prop | 224x224 | image 1x1 | 0 / static | - | 1 | 39.3% / 0% | **compatible** | P4-env |
| `prop_well` | `assets/props/buildings/well.png` | prop | 96x96 | image 1x1 | 0 / static | - | 1 | 69.7% / 0% | **compatible** | P4-env |
| `prop_bush` | `assets/props/bush.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 43.8% / 0% | **compatible** | P4-env |
| `vfx_butterfly` | `assets/props/butterfly.png` | vfx | 16x16 | image 1x1 | 0 / static | - | 1 | 43.8% / 0% | **compatible** | P4-env |
| `prop_canopy_wall` | `assets/props/canopy_wall.png` | prop | 564x138 | image 1x1 | 0 / static | - | 1 | 40.8% / 0% | **compatible** | P4-env |
| `prop_chest_closed` | `assets/props/chest_closed.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 45.6% / 0% | **compatible** | P4-env |
| `prop_chest_opened` | `assets/props/chest_opened.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 32% / 0% | **compatible** | P4-env |
| `prop_cliff` | `assets/props/cliff.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 12.2% / 0% | **compatible** | P4-env |
| `prop_bookshelf` | `assets/props/decorations/bookshelf.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 65.2% / 0% | **compatible** | P4-env |
| `prop_campfire` | `assets/props/decorations/campfire.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 55.6% / 0% | **compatible** | P4-env |
| `prop_chair` | `assets/props/decorations/chair.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 76.8% / 0% | **compatible** | P4-env |
| `prop_rug` | `assets/props/decorations/rug.png` | prop | 96x64 | image 1x1 | 0 / static | - | 1 | 24.7% / 0% | **compatible** | P4-env |
| `prop_table` | `assets/props/decorations/table.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 61.9% / 0% | **compatible** | P4-env |
| `prop_fence` | `assets/props/fence.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 76.6% / 0% | **compatible** | P4-env |
| `prop_flower_patch` | `assets/props/flower_patch.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 57.1% / 0% | **compatible** | P4-env |
| `prop_gate_closed` | `assets/props/gate_closed.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 38.7% / 0% | **compatible** | P4-env |
| `prop_gate_open` | `assets/props/gate_open.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 53.7% / 0% | **compatible** | P4-env |
| `prop_herb_patch` | `assets/props/herb_patch.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 67.8% / 0% | **compatible** | P4-env |
| `prop_house` | `assets/props/house.png` | prop | 192x240 | image 1x1 | 0 / static | - | 1 | 52.7% / 0% | **compatible** | P4-env |
| `vfx_leaf` | `assets/props/leaf.png` | vfx | 6x6 | image 1x1 | 0 / static | - | 1 | 50% / 0% | **compatible** | P4-env |
| `res_copper_states` | `assets/props/resources/res_copper_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 66.6% / 0% | **compatible** | P4-env |
| `res_crystal_states` | `assets/props/resources/res_crystal_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 68% / 0% | **compatible** | P4-env |
| `res_fiber_states` | `assets/props/resources/res_fiber_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 71.6% / 0% | **compatible** | P4-env |
| `res_herb_states` | `assets/props/resources/res_herb_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 71.6% / 0% | **compatible** | P4-env |
| `res_iron_states` | `assets/props/resources/res_iron_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 66.6% / 0% | **compatible** | P4-env |
| `res_magic_essence_states` | `assets/props/resources/res_magic_essence_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 68% / 0% | **compatible** | P4-env |
| `res_mushroom_states` | `assets/props/resources/res_mushroom_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 54.2% / 0% | **compatible** | P4-env |
| `res_rare_ore_states` | `assets/props/resources/res_rare_ore_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 66.6% / 0% | **compatible** | P4-env |
| `res_stone_states` | `assets/props/resources/res_stone_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 69.9% / 0% | **compatible** | P4-env |
| `res_wood_states` | `assets/props/resources/res_wood_states.png` | resource | 256x64 | 64x64 (4x1 (4f)) | 4 / 4-state (avail/harvest/depleted/respawn) | - | 1 | 56.8% / 0% | **compatible** | P4-env |
| `prop_rock` | `assets/props/rock.png` | prop | 64x48 | image 1x1 | 0 / static | - | 1 | 70.3% / 0% | **compatible** | P4-env |
| `prop_rock_large` | `assets/props/rock_large.png` | prop | 96x80 | image 1x1 | 0 / static | - | 1 | 70.5% / 0% | **compatible** | P4-env |
| `prop_rock_small` | `assets/props/rock_small.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 61.7% / 0% | **compatible** | P4-env |
| `prop_ruin` | `assets/props/ruin.png` | prop | 64x80 | image 1x1 | 0 / static | - | 1 | 74.9% / 0% | **compatible** | P4-env |
| `prop_shadow` | `assets/props/shadow.png` | prop | 64x32 | image 1x1 | 0 / static | - | 1 | 46.9% / 53.13% | **compatible** | P4-env |
| `prop_sign` | `assets/props/sign.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 76.8% / 0% | **compatible** | P4-env |
| `prop_stump` | `assets/props/stump.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 50.7% / 0% | **compatible** | P4-env |
| `prop_tree_large` | `assets/props/tree_large.png` | prop | 128x160 | image 1x1 | 0 / static | - | 1 | 62.4% / 0% | **compatible** | P4-env |
| `prop_tree_small` | `assets/props/tree_small.png` | prop | 64x96 | image 1x1 | 0 / static | - | 1 | 64% / 0% | **compatible** | P4-env |
| `prop_bush_berry` | `assets/props/vegetation/bush_berry.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 52.6% / 0% | **compatible** | P4-env |
| `prop_fern` | `assets/props/vegetation/fern.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 67.8% / 0% | **compatible** | P4-env |
| `prop_flower_wild` | `assets/props/vegetation/flower_wild.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 57.1% / 0% | **compatible** | P4-env |
| `prop_mushroom_patch` | `assets/props/vegetation/mushroom_patch.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 52.1% / 0% | **compatible** | P4-env |
| `prop_rare_plant` | `assets/props/vegetation/rare_plant.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 67.8% / 0% | **compatible** | P4-env |
| `prop_roots` | `assets/props/vegetation/roots.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 64.5% / 0% | **compatible** | P4-env |
| `prop_shadow_large` | `assets/props/vegetation/shadow_large.png` | prop | 128x48 | image 1x1 | 0 / static | - | 1 | 47.7% / 52.34% | **compatible** | P4-env |
| `prop_stump_mossy` | `assets/props/vegetation/stump_mossy.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 50.7% / 0% | **compatible** | P4-env |
| `prop_tree_dead` | `assets/props/vegetation/tree_dead.png` | prop | 96x128 | image 1x1 | 0 / static | - | 1 | 65.6% / 0% | **compatible** | P4-env |
| `prop_tree_harvestable` | `assets/props/vegetation/tree_harvestable.png` | prop | 96x128 | image 1x1 | 0 / static | - | 1 | 64.1% / 0% | **compatible** | P4-env |
| `prop_tree_oak_var1` | `assets/props/vegetation/tree_oak_var1.png` | prop | 128x160 | image 1x1 | 0 / static | - | 1 | 56.3% / 0% | **compatible** | P4-env |
| `prop_tree_oak_var2` | `assets/props/vegetation/tree_oak_var2.png` | prop | 128x160 | image 1x1 | 0 / static | - | 1 | 60.8% / 0% | **compatible** | P4-env |
| `prop_tree_pine` | `assets/props/vegetation/tree_pine.png` | prop | 96x144 | image 1x1 | 0 / static | - | 1 | 69.6% / 0% | **compatible** | P4-env |
| `prop_tree_pine_var1` | `assets/props/vegetation/tree_pine_var1.png` | prop | 96x144 | image 1x1 | 0 / static | - | 1 | 69.6% / 0% | **compatible** | P4-env |
| `prop_tree_small_var1` | `assets/props/vegetation/tree_small_var1.png` | prop | 64x96 | image 1x1 | 0 / static | - | 1 | 59.9% / 0% | **compatible** | P4-env |
| `prop_vines` | `assets/props/vegetation/vines.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 56.9% / 0% | **compatible** | P4-env |
| `prop_wall` | `assets/props/wall.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P4-env |
| `prop_waterfall_sheet` | `assets/props/waterfall_sheet.png` | prop | 256x96 | 64x96 (4x1 (4f)) | 4 / tile/sheet frames | - | 1 | 29.7% / 3.71% | **a_adapter** | P4-env |
| `prop_workbench` | `assets/props/workbench.png` | prop | 64x64 | image 1x1 | 0 / static | - | 1 | 56.1% / 0% | **compatible** | P4-env |
| `tileset_biomes_atlas` | `assets/tilesets/biomes_atlas_64.png` | terrain | 1280x64 | 64x64 (20x1 (20f)) | 20 / tile/sheet frames | - | 1 | 0% / 0% | **compatible** | P4-env |
| `tileset_cliff_autotile` | `assets/tilesets/cliff_autotile_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 12.4% / 0% | **compatible** | P4-env |
| `tileset_dungeon_cliff` | `assets/tilesets/dungeon_cliff_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 0% / 0% | **compatible** | P4-env |
| `tileset_forest_dirt_dualgrid` | `assets/tilesets/forest_dirt_dualgrid_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 51.4% / 0% | **compatible** | P4-env |
| `tileset_grass_cobble_dualgrid` | `assets/tilesets/grass_cobble_dualgrid_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 51.4% / 0% | **compatible** | P4-env |
| `tileset_grass_dirt_dualgrid` | `assets/tilesets/grass_dirt_dualgrid_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 51.4% / 0% | **compatible** | P4-env |
| `tileset_grass_sand_dualgrid` | `assets/tilesets/grass_sand_dualgrid_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 51.4% / 0% | **compatible** | P4-env |
| `tileset_meadow_dirt` | `assets/tilesets/meadow_dirt_64.png` | terrain | 512x64 | 64x64 (8x1 (8f)) | 8 / tile/sheet frames | - | 1 | 0% / 0% | **compatible** | P4-env |
| `platformer_cavern_64` | `assets/tilesets/platformer_cavern_64.png` | platformer | 512x64 | 64x64 (8x1 (8f)) | 8 / tile/sheet frames | - | 1 | 5.8% / 0% | **compatible** | P4-platformer |
| `tileset_water_bank_dualgrid` | `assets/tilesets/water_bank_dualgrid_64.png` | terrain | 1024x64 | 64x64 (16x1 (16f)) | 16 / tile/sheet frames | - | 1 | 51.4% / 0% | **compatible** | P4-env |
| `ui_badge_banner` | `assets/ui/badge_banner.png` | ui | 273x83 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `battle_bg` | `assets/ui/battle_bg.png` | ui | 800x600 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `ui_panel` | `assets/ui/panel_frame.png` | ui | 128x128 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `skill_bow` | `assets/ui/skill_bow.png` | ui | 32x32 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `skill_dodge` | `assets/ui/skill_dodge.png` | ui | 32x32 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `skill_gather` | `assets/ui/skill_gather.png` | ui | 32x32 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `skill_heal` | `assets/ui/skill_heal.png` | ui | 32x32 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `skill_shield` | `assets/ui/skill_shield.png` | ui | 32x32 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `skill_slash` | `assets/ui/skill_slash.png` | ui | 32x32 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `ui_toya_portrait` | `assets/ui/toya_portrait.png` | ui | 48x48 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_adapter** | P1-import |
| `ui_bar_hp` | `assets/ui/ui_bar_hp.png` | ui | 160x24 | image 1x1 | 0 / static | - | 1 | 0.4% / 0% | **a_regenerer** | P6-ui |
| `ui_bar_mp` | `assets/ui/ui_bar_mp.png` | ui | 160x24 | image 1x1 | 0 / static | - | 1 | 0.4% / 0% | **a_regenerer** | P6-ui |
| `ui_dialogue_frame` | `assets/ui/ui_dialogue_frame.png` | ui | 608x136 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `ui_equip_frame` | `assets/ui/ui_equip_frame.png` | ui | 64x64 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `ui_frame` | `assets/ui/ui_frame.png` | ui | 298x153 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `ui_hud_frame` | `assets/ui/ui_hud_frame.png` | ui | 248x104 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `ui_minimap_frame` | `assets/ui/ui_minimap_frame.png` | ui | 128x128 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `ui_quest_journal` | `assets/ui/ui_quest_journal.png` | ui | 256x192 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |
| `ui_slot` | `assets/ui/ui_slot.png` | ui | 48x48 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **a_regenerer** | P6-ui |
| `ui_worldmap_frame` | `assets/ui/ui_worldmap_frame.png` | ui | 256x192 | image 1x1 | 0 / static | - | 1 | 0% / 0% | **compatible** | P6-ui |

## 6. Fichiers Graphiques Hors Manifeste Phaser (136 fichiers)

- **`assets/characters/toya_refs/`** : 83 sprites intermédiaires de génération SpriteKiln (`inutilise`).
- **`assets/tilesets/biomes/`** : 31 tuiles unitaires 64×64 assemblées dans `biomes_atlas_64.png` (`inutilise` directement en runtime).
- **`assets/props/resources/res_*.png`** : 10 sprites unitaires 64×64 (le jeu charge les planches 4 états `res_*_states.png`).
- **`assets/collection.webp`** : Verrouillé à 1 422 058 octets par la suite E2E (`compatible`, verrou).
- **Autres fichiers sources/legacy** : `assets/advanced_tileset.png`, `assets/collection.png`, `assets/hero.png`, `assets/planche_2.png`, `assets/planche_2.webp`, `assets/player.png`, `assets/tileset.png`, `assets/tree_main.png`, `assets/props/npc_elder.png`, `assets/props/npc_guide.png`, `assets/ui/ui_panel.png` (`inutilise`, conservés par prudence anti-régression).

## 7. Mise à Jour Post-Refonte (2026-12-14)

Suite à l'import sélectif depuis `origin/sprites` et aux générations locales **SpriteKiln HQ** (`Qwen-Image 2.1 Turbo Int8` + `refine_sheet_sk.py`), l'état consolidé dans `ASSET_MANIFEST.json` est le suivant :

| État post-refonte | Nombre | Détail |
|---|---:|---|
| `compatible` | **243** | 21 importés de `origin/sprites` + 2 synchronisés (`toya_master_ref`, `toya_spritesheet`) + **105 régénérés via SpriteKiln HQ** (dont les **12 calques d'équipement `layer_*.png`**) + 1 alpha nettoyé (`waterfall_sheet`) + 113 déjà compatibles + 1 verrou E2E (`collection.webp`) |
| `a_adapter` | **0** | Tous les assets initialement marqués `a_adapter` (21 imports `origin/sprites`, 12 calques `layer_*.png`, `waterfall_sheet.png`) ont été traités et validés |
| `a_regenerer` | **23** | 19 icônes d'objets secondaires (< 600 B) + 4 barres/cadres UI simples (< 500 B), lisibles et fonctionnels |
| `inutilise` | **135** | Références intermédiaires `toya_refs/`, tuiles unitaires déjà compilées et fichiers sources legacy préservés |
| **Total** | **401** | **265 / 265** validés par `validate_assets.js`, **418 / 418** tests passés, **9 / 9** checks Playwright Chromium passés (60 FPS) |


