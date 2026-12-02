# TOYA — Registre des Assets (`ASSET_REGISTRY`)

## Source de vérité
- Manifeste runtime : `src/data/assets.js` + export JSON structuré `ASSET_MANIFEST.json` (**204 assets actifs** contrôlés par `scripts/spritekiln/validate_assets.js`, **0 erreur / 0 avertissement**).
- Licences & origine : `ASSET_LICENSES.md` et `scripts/spritekiln/LICENSES.md` (100 % originaux V2 & open-weight local Apache 2.0 / MIT / GPL, zéro service payant).
- Verrou legacy obligatoire : `assets/collection.webp` = **1 422 058 octets** (préservé pour la suite E2E).

## État qualité par famille — Refonte Intégrale V2 (« Hearth & Ruin »)

| Famille | Volume | Origine | Statut visuel réel (Chrome Live) | Notes & garanties V2 |
|---|---:|---|---|---|
| **Terrains & Dual-Grid** (`assets/tilesets/`) | 27 tuiles + 7 planches | `scripts/v2_art/v2_terrains.js` | **Validé V2 en live** | Zéro tuile IA bruitée, 5 Dual-Grid wang16 sans couture, 4 variantes de dalles donjon (propre, fissurée, moussue, runique) + tapis intérieur. |
| **Végétation & Ombres** (`assets/props/`, `assets/props/vegetation/`) | 27 sprites | `scripts/v2_art/v2_vegetation_resources.js` | **Validé V2 en live** | Zéro trou blanc dans les canopées d'arbres, feuillages ombrés haut-gauche, ombres de contact dédiées. |
| **Ressources 4 états** (`assets/props/resources/`) | 10 feuilles (`256×64`) | `scripts/v2_art/v2_vegetation_resources.js` | **Validé V2 en live** | Zéro socle de terre isométrique collé ; 4 états distincts (`available`, `harvesting`, `depleted`, `respawning`). |
| **Bâtiments & Décors** (`assets/props/buildings/`, `decorations/`) | 32 sprites | `scripts/v2_art/v2_buildings_props.js` | **Validé V2 en live** | 100 % orthogonal 3/4 (`inn`, `craft_atelier`, `warehouse`, `crate` corrigés), `well.png` arche propre, +5 décors (`campfire`, `table`, `chair`, `bookshelf`, `rug`). |
| **Toya (8 directions & 15 actions)** (`assets/characters/`) | Ref + 19 feuilles | `scripts/v2_art/v2_characters.js` | **Validé V2 en live (Exploration & Boss)** | Ancrage pieds verrouillé (±0 px), marche latérale W/E corrigée, +`toya_fish` & `toya_victory`. |
| **PNJ** (`assets/characters/`, `npcs/`) | 9 sprites | `scripts/v2_art/v2_characters.js` | **Validé V2 en live** | Silhouettes et accessoires uniques (Guide, Borin, Lyra, Ancien, Garde, Alchimiste…), zéro poche grise. |
| **Ennemis & Boss** (`assets/monsters/`) | 11 sprites + 11 sheets 4 frames | `scripts/v2_art/v2_enemies.js` | **Validé V2 en live (Slimes & Boss)** | Silhouettes lisibles (`wolf` quadrupède, `boss_guardian` sans poche grise, télégraphes clairs). |
| **Items, Équipements & Calques** (`assets/items/`, `characters/equipment/`) | 33 icônes + 12 calques | `scripts/v2_art/v2_items_vfx.js` | **Validé V2 en live** | `sword_iron` refondu en vraie épée acier, +`dagger_iron`, `fishing_rod`, `food_stew`, calques alignés Toya V2. |
| **Kit UI & VFX Pixel-Art** (`assets/ui/`, `assets/effects/`) | 19 UI + 11 VFX | `scripts/v2_art/v2_ui.js` & `v2_items_vfx.js` (+ `battle_bg.png` conservé) | **Validé V2 en live** | Cadres bois sculpté & bronze doré intégrés dans `HUDScene`/`UIScene`, +8 feuilles VFX 4 frames (`vfx_slash` actif en jeu), zéro emoji dans `index.html`. |
