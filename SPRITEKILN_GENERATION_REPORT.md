# SPRITEKILN_GENERATION_REPORT — Rapport de Génération Locale SpriteKiln HQ

- **Date** : 2026-12-14
- **Branche** : `main` (directive utilisateur « reste sur main »)
- **Environnement matériel** : AMD Radeon RX 6700 XT (12 Go VRAM, ROCm 7.14 / PyTorch 2.12.0+rocm7.14.0, 32 Go RAM)
- **Pipeline 100 % local open-weight (zéro API payante)** :
  - Serveur local : ComfyUI v0.47.0 (`http://127.0.0.1:8188`)
  - Extension : `ComfyUI-SpriteKiln` (`SK_PixelPerfect`, `SK_Palette`, `SK_Cleanup`)
  - Modèle diffusion : `qwen_image_2.1_turbo_int8_convrot.safetensors` (profil `hq_turbo_2k`, 8 steps Euler, CFG 1.0, native RGBA, `useKvCache: false`)
  - Encodeur texte : `qwen3vl_8b_int8_convrot.safetensors`
  - VAE : `qwen_image_2.1_vae_bf16.safetensors`
  - Post-traitement : `scripts/spritekiln/refine_sheet_sk.py` (composantes connexes, verrouillage palette *Toya Reference Hearth & Emerald 56*, alpha binaire strict, ancrage pieds verrouillé `0.5 / 0.95`)
  - Orchestrateurs dédiés : `scripts/spritekiln/refonte_batch.js`, `scripts/spritekiln/generate_equipment_layers_hq.js` (calques portés 4 directions) et `scripts/spritekiln/generate_items_ui_hq.js` (19 icônes d'objets + 4 éléments UI)

---

## 1. Bilan Quantitatif des Générations & Imports

| Famille d'assets | Importés depuis `origin/sprites` | Synchronisés depuis Toya HQ | Régénérés localement SpriteKiln HQ | Nettoyés alpha | Total livré |
|---|---:|---:|---:|---:|---:|
| **Priorité 1 — Toya** | 9 | 2 (`master_ref`, `spritesheet`) | 10 (`fish`, `craft`, `victory`, `potion`, `death`, `harvest_wood`, `harvest_mine`, `harvest_herb`, `interact`, `tool`) | 0 | **21** (+ `attack_sword` déjà raffiné sur `main`) |
| **Priorité 2 — PNJ (19/19)** | 8 (4 PNJ + 4 sheets) | 0 | 30 (15 PNJ + 15 sheets 4f animés) | 0 | **38** |
| **Priorité 3 — Bestiaire (14/14)** | 0 | 0 | 28 (14 monstres/boss + 14 sheets 6f sans déchirure) | 0 | **28** |
| **Priorité 4 — Environnements** | 0 | 0 | 0 (terrains/bâtiments/végétation déjà compatibles) | 1 (`waterfall_sheet.png`) | **1** |
| **Priorité 5 — Équipements & Objets** | 3 (`sword_iron`, `bow_hunter`, `boots_traveler`) | 0 | **42** (9 icônes équipement + 2 miroirs + 12 calques portés `layer_*.png` + **19 icônes d'objets/ressources `32×32`**) | 0 | **45** |
| **Priorité 6 — Interface** | 1 (`toya_portrait.png`) | 0 | **10** (6 médaillons compétences + **`ui_slot`, `ui_equip_frame`, `ui_bar_hp`, `ui_bar_mp`**) | 0 | **11** |
| **Priorité 7 — Effets VFX** | 0 | 0 | 8 (`vfx_slash`, `vfx_impact`, `vfx_magic`, `vfx_heal`, `vfx_dust`, `vfx_harvest`, `vfx_fire`, `vfx_levelup`) | 0 | **8** |
| **TOTAL** | **21** | **2** | **128** | **1** | **152 fichiers PNG** |

- **Exécutions GPU ComfyUI journalisées** : **77 passes locales** réussies (59 passes Phase 1 + 12 passes calques d'équipement `layer_*.png` + 6 passes icônes d'objets & UI `items_ui_hq`).
- **Verrou E2E préservé** : `assets/collection.webp` inchangé à exactement **1 422 058 octets**.

---

## 2. Boucle d'Autocritique Visuelle & Corrections Réelles Appliquées

Chaque planche générée a été inspectée visuellement avant intégration. Voici les défauts réels détectés et corrigés au fil des itérations :

1. **Injection involontaire de personnages dans les icônes & VFX (`spriteSheet4x6`)** :
   - *Défaut observé* : `buildHQSpriteSheetWorkflow` forçait `viewType: 'spriteSheet4x6'`, dont le prompt système décrit un personnage vu de face/gauche/droite/dos. Résultat : 3 cases d'équipement (`pickaxe_miner`, `staff_arcane`, `amulet_sun`), les 6 icônes de compétences et les VFX contenaient des silhouettes de personnages.
   - *Correction* : Conservation des 6 icônes d'équipement déjà irréprochables (`shield_oak`, `axe_woodcutter`, `helmet_iron`, `armor_leather`, `cape_crimson`, `bag_adventurer`), passage de `generateGridSheet` sur `buildHQSpriteWorkflow({ viewType: 'sprite34', rawOnly: true })` pour tout actif non-4-dir, et régénération propre de `equip_icons_fix3_1x3`, `ui_skills_2x3_v2`, `vfx_batch_a_4x4_v2` et `vfx_batch_b_4x4_v2`.
2. **Contamination inter-espèces dans les grilles multi-monstres (`bestiary_small_2x6`)** :
   - *Défaut observé* : En plaçant le slime (ligne 1) et l'araignée (ligne 2) dans une même image `1024×512`, les frames 4–6 du slime ont emprunté des pattes d'araignée (et le temps montait à 386 s par image).
   - *Correction* : Conservation de l'araignée validée (`spider` / `spider_sheet`) et passage de tout le bestiaire en grilles **mono-sujet `2×3` (`768×512`)** : zéro contamination croisée, plus de pixels natifs par frame (`256×256`), et ~36–169 s par créature. Nettoyage de 3 petits artefacts isolés (nuages de souffle < 60 px sur frame 1 de `goblin_shooter`, `wolf`, `forest_creature`).
3. **Échelle et ancrage des grands monstres & boss (`golem`, `mini_boss_warden`, `boss_guardian`)** :
   - *Défaut observé* : `refine_sheet_sk.py` ciblait par défaut une hauteur d'humanoïde (`~78 px`), plaçant le Boss `192×192` trop petit dans la moitié haute de sa cellule.
   - *Correction* : Recadrage et réalignement par `alignToFootAnchor` directement depuis les sorties haute résolution vers les hauteurs canoniques (`golem` h=108 / footY=121 sur 128 px, `mini_boss_warden` h=110 / footY=121 sur 128 px, `boss_guardian` h=166 / footY=181 sur 192 px).
4. **Coupe à la taille sur grille `4×6` (`toya_harvest_wood` v1)** :
   - *Défaut observé* : Une grille `4×6` entière dans `768×768` produisait 2 rangées de grands personnages coupés à la taille lors du découpage 4 lignes (et dépassait 420 s en VRAM).
   - *Correction* : Restauration immédiate du backup, puis génération **direction par direction** (`down`, `right` + miroir horizontal `left`, `up`) en grilles rapides `<= 330K px` (`640×512` pour 6f, `512×640` pour 4f). Zéro coupe à la taille, symétrie gauche/droite parfaite.
5. **Redécoupage propre des bandes horizontales (`toya_craft`, `toya_victory`, `toya_harvest_herb` ligne 4)** :
   - *Défaut observé* : 1 point isolé dans le brut de `toya_craft` et `toya_victory` avait pris une case sur 6 ; la vue dos de `toya_harvest_herb` était disposée en bande `1×5`.
   - *Correction* : Réassemblage propre des 5 poses haute fidélité en 6 frames rythmées (`[0,1,2,1,3,4]` pour `craft`, `[0,1,2,3,4,3]` pour `victory`, redécoupage `1×5` + `[0,1,2,2,3,4]` pour `harvest_herb` ligne 4).
6. **Passe dédiée des 12 calques d'équipement portés (`assets/characters/equipment/layer_*.png`, `256×96`)** :
   - *Défaut observé (essai initial `SK_LayerExtract` par diff image-à-image)* : La soustraction pixel par pixel entre Toya nu et Toya édité via diffusion créait des trous (« fromage suisse ») et des copeaux de cheveux résiduels dès 1–2 px de dérive, pour ~2,5 min par orientation.
   - *Solution retenue (`scripts/spritekiln/generate_equipment_layers_hq.js`)* : Génération SpriteKiln HQ isolée 3 vues (`1×3` à `768×256` : Face `S`, Profil Droit `E`, Dos `N`, RGBA natif ~80 s/pièce), miroir horizontal exact `E -> W`, passage `refine_sheet_sk.py`, filtrage anti-poussière (`removeSmallSpecks`), et montage anatomique sur les repères mesurés du nouveau Toya (`64×96`, origine `0.5, 0.95`) avec prévisualisation 2× portée sur Toya.
   - *Ajustements après inspection visuelle (prévisualisations + rendu Phaser live)* :
     - `layer_helmet_iron.png` : élargissement et rehausse du panache (`maxW: 34/32/34`, `maxH: 34`, `topY: 4`, `cx: 30/33/32`) pour épouser la largeur réelle de la tête de Toya en jeu (`02-showcase-inspector-equip.png`).
     - `layer_boots_traveler.png` : mode `pairBoots: true` plaçant proprement la botte gauche et la botte droite sur `S`/`N` (`cx=23/24` et `36`) au lieu d'une botte centrale unique.
     - `layer_bow_hunter.png` : réutilisation de la vue `S` pour `N` (`useSForN: true`) afin d'éviter une silhouette dorsale trop fine.
     - `layer_pickaxe_miner.png` : suppression d'un grain gris isolé de 2 px via `removeSmallSpecks`.
     - `layer_amulet_sun.png` & `layer_sword_iron.png` : recalage au pixel sur l'encolure et la prise de main de Toya.
7. **Passe finale des 19 icônes d'objets & 4 barres/cadres UI (`scripts/spritekiln/generate_items_ui_hq.js`)** :
   - *Défaut observé (essai initial avec `styleRef` + `768×512`)* : Le cumul image-reference + 8B CLIP dépassait 12 Go de VRAM et forçait le swap RAM (>6 min).
   - *Correction* : Génération texte pure en lots thématiques `<= 286K px` (`items_nature`, `items_minerals`, `items_gear` en `640×448`, `item_bridge` en `448×448`, `ui_frames` en `640×320`, `ui_bars` en `576×256`), puis raccord manuel 1 px du fil argenté entre le scion et le flotteur de `fishing_rod.png` + correction de la frame dupliquée ligne 4 de `toya_harvest_herb.png` (`0` frame dupliquée sur les 57 planches personnages/monstres).

---

## 3. État Final du Manifeste Phaser

- **100 % des 265 assets du manifeste Phaser** sont désormais classés **`compatible`** (`0` `a_adapter`, `0` `a_regenerer`).
- **Portraits dédiés pour les 19 PNJ (extension optionnelle)** : le jeu n'utilise actuellement dans le manifeste Phaser que `ui_toya_portrait` (48×48, harmonisé depuis `origin/sprites`) ; l'ajout éventuel de portraits PNJ dans les boîtes de dialogue demandera de nouvelles clés dans `src/data/assets.js`.
