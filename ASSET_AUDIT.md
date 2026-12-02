# TOYA ADVENTURE'S V2 — Audit Complet des Assets (`ASSET_AUDIT.md`)

> Date : 2026-12-02  
> Périmètre : Inspection exhaustive du dépôt (`src/data/assets.js`, `assets/`, `src/maps/maps.js`, `src/scenes/`, `src/systems/`) + inspection visuelle réelle de chaque catégorie d'assets et de **7 captures Chrome headless live** (`01_clairiere_spawn` à `07_battle_boss`).

---

## 1. Inventaire Quantitatif Initial (État V1)

Le manifeste `src/data/assets.js` recense **184 assets actifs** répartis en 9 catégories :

| Catégorie | Nb assets V1 | Répertoire principal | Statut Audit V1 |
|---|---:|---|---|
| **Terrains & Dual-Grid** | 7 planches (+ 24 tuiles) | `assets/tilesets/` | Mixte : 9 tuiles propres + 7 tuiles bruitées IA dans `biomes_atlas_64.png`, donjon à grille répétitive |
| **Végétation & Props** | 54 sprites | `assets/props/` | Défauts critiques : poches blanches opaques dans les feuillages, 4 bâtiments isométriques 45°, bâtiments procéduraux trop plats |
| **Ressources 4 états** | 10 feuilles (`256×64`) | `assets/props/resources/` | Défauts critiques : socles de terre isométriques collés sous les cristaux/minerais, frames 0/1 identiques |
| **Personnage Toya** | 19 assets (`ref` + 8-dir + 13 actions) | `assets/characters/` | Défauts critiques : frames de marche latérale (W/E) qui regardent vers la caméra, artefact orange sur le crâne, poches grises entre jambes |
| **PNJ** | 9 sprites | `assets/characters/` | Défauts critiques : flaques grises `#808c96` piégées entre bâton/robe (`npc_guide`, `npc_elder`), visages fondus (`npc_blacksmith`) |
| **Équipements modulaires** | 12 icônes + 12 calques | `assets/items/equipment/`, `assets/characters/equipment/` | Défauts critiques : `sword_iron.png` illisible (ressemble à un piston brun), traces grises sur calques |
| **Items & Inventaire** | 18 icônes de base | `assets/items/` | Hétérogènes en contraste et épaisseur de contour |
| **Monstres & Boss** | 11 sprites + 11 sheets 4 frames | `assets/monsters/` | Défauts critiques : `wolf.png` méconnaissable (rectangle vertical), poches grises sur `skeleton`/`boss_guardian`, `slime_charger` bloc plat |
| **UI & VFX** | 17 UI + 3 VFX | `assets/ui/` | `battle_bg.png` excellent (référence DA) ; `panel_frame.png` bruité ; HUD et menus rendus en rectangles web sombres génériques ; VFX pixel-art dédiés absents ; emojis `🌿` dans `index.html` |

---

## 2. Défauts Visuels Critiques Identifiés (Preuves Réelles)

### A. Rupture de cohérence artistique (3 styles incompatibles à l'écran)
1. **Sprites IA bruts V1** (`well.png`, `inn.png`, `craft_atelier.png`, `warehouse.png`, `npc_blacksmith.png`, `boss_guardian.png`) : bruit pixelisé, contours irréguliers, poches de fond gris `#808c96` ou blanc `#ffffff` piégées dans les zones fermées (arches, aisselles, entrejambe, branches d'arbres).
2. **Rectangles procéduraux plats** (`forge.png`, `merchant_stall.png`, `dungeon_entrance.png`, `altar.png`, `sign.png`, `fence.png`, `workbench.png`, `slime_charger.png`) : aplats géométriques façon « MS Paint », absence d'ombrage organique et de texture pixel-art.
3. **Interface web sombre générique** : cadres bleu nuit `#0c151c` à simple filet vectoriel jaune dans `HUDScene.js`, `UIScene.js` et `index.html` + emojis `🌿` dans le titre HTML.

### B. Violations de perspective 2.5D et transparence
- **Perspective isométrique 45°** sur `inn.png`, `craft_atelier.png`, `warehouse.png` et `crate.png`, en rupture totale avec la grille orthogonale 3/4 du jeu.
- **Terrain collé sous les objets** : `res_crystal_states.png` et plusieurs nœuds de ressources possèdent un bloc de terre marron isométrique qui flotte grossièrement sur les dalles grises du donjon `AncientSanctuary`.
- **Trous blancs opaques dans les arbres** : `tree_large.png`, `tree_oak_var1/2.png`, `tree_small.png`, `tree_pine.png` laissent apparaître des taches blanches entre branches et feuillage.

### C. Défauts d'animation, de lisibilité et de cartes
- **`toya_walk_8dir.png`** : les frames 1 et 3 des rangées Ouest (rangée 2) et Est (rangée 6) font brusquement face à la caméra au lieu de rester de profil.
- **`biomes_atlas_64.png`** : 7 tuiles (sable, boue, pierre, ruines, marais, forêt sombre, grotte) sont des patches IA bruités qui jurent à côté des tuiles d'herbe et d'eau.
- **Effet de quadrillage dans `AncientSanctuary`** : répétition identique d'une seule tuile de dalle grise sur toute la salle.
- **Chevauchement HUD observé en live** (`05_village_dungeon_portal.png`) : la notification `"Zone Sauvage ! [Clic / Espace] Attaquer"` recouvre directement les emplacements rapides `OUT / ARM / [H]`.

---

## 3. Plan de Remplacement Intégral V2

Tous les **184 assets existants** (hors fichiers legacy verrouillés `collection.webp` = 1 422 058 octets et `battle_bg.png` conservé comme référence de qualité) sont **reconstruits selon une direction artistique unique**, plus ajout d'assets V2 manquants :
- Nouveaux décors intérieurs & extérieurs : `campfire.png`, `table.png`, `chair.png`, `rug.png`, `bookshelf.png`.
- Nouvelles animations Toya : `toya_fish.png` (pêche) et `toya_victory.png` (victoire).
- Nouveaux items & outils : `dagger_iron.png`, `fishing_rod.png`, `food_stew.png`.
- Nouveaux effets visuels pixel-art (`assets/effects/`) : `vfx_slash.png`, `vfx_impact.png`, `vfx_magic.png`, `vfx_heal.png`, `vfx_dust.png`, `vfx_harvest.png`, `vfx_fire.png`, `vfx_levelup.png`.
- Nouveaux cadres UI fantasy : `ui_hud_frame.png`, `ui_dialogue_frame.png`, plus refonte complète du kit UI (`panel_frame`, `ui_frame`, `badge_banner`, `ui_slot`, `ui_equip_frame`, `ui_bar_hp`, `ui_bar_mp`, `ui_quest_journal`, `ui_worldmap_frame`, `ui_minimap_frame`, 6 `skill_*.png`).
- **Zéro régression** : tous les chemins canoniques, les 332 tests existants et le verrou `assets/collection.webp` sont préservés à 100 %.
