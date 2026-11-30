# TOYA — Registre des Assets (`ASSET_REGISTRY`)

## Source de vérité
- Manifeste runtime : `src/data/assets.js` (**184 assets actifs** contrôlés par `scripts/spritekiln/validate_assets.js`).
- Licences modèles locaux : `scripts/spritekiln/LICENSES.md` (100 % Apache 2.0 / MIT / GPL, zéro service payant).
- Verrou legacy obligatoire : `assets/collection.webp` = **1 422 058 octets** (préservé pour la suite E2E).

## État qualité par famille (Audit réel)

| Famille | Volume | Origine | Statut visuel réel | Notes & actions |
|---|---:|---|---|---|
| **Terrains & Dual-Grid** (`assets/tilesets/`) | 24 tuiles + 7 feuilles | SpriteKiln + passe `polish_world_tiles_and_props.js` | **Validé** (inspecté en live) | Herbe sans couture, terre ocre, eau turquoise + berges 2.5D sans coins carrés. |
| **Végétation** (`assets/props/vegetation/`, `tree_*.png`, `bush.png`) | 21 sprites + ombres + `canopy_wall.png` | SpriteKiln local | **Validé** (inspecté en live) | Variantes chênes/pins/buissons/fleurs cohérentes, lumière haut-gauche. |
| **Bâtiments & Props** (`assets/props/`) | 28 sprites | SpriteKiln + passe orthogonale | **Validé** (inspecté en live) | Maison, clôtures, panneau, établi, portails, falaise chaude moussue alignés en orthogonal. |
| **Toya (8 directions & actions)** (`assets/characters/toya_*.png`) | Ref + 17 feuilles | SpriteKiln local | **Validé** (inspecté en live) | 64×64 natif, ancrage pieds verrouillé (±2 px), rendu dès frame 0 (`toya_idle_8dir`). |
| **Équipements modulaires** (`assets/equipment/`) | 12 icônes + 12 calques 4-dir | SpriteKiln (`SK_LayerExtract`) | **À inspecter équipé en live** | Validés par QA & tests SK-12/SK-13 ; à vérifier visuellement portés sur Toya en jeu. |
| **PNJ** (`assets/characters/npc_*.png`) | 9 sprites | SpriteKiln local | **Validé (`npc_guide`) / Partiel** | Guide vérifié en live (très lisible) ; autres PNJ à inspecter lors de l'extension du Village. |
| **Ennemis & Boss** (`assets/monsters/`) | 11 ennemis + sheets 4 frames | SpriteKiln + passe slime émeraude | **Validé (`slime_charger`) / Partiel** | Slime forêt émeraude validé ; autres monstres à inspecter dans les biomes avancés. |
| **Ressources & Icônes** (`assets/resources/`, `assets/items/`) | 10 nodes 4 états + icônes | SpriteKiln local | **Validé (base)** | Souches, rochers, herbes, baies, fibres bien lisibles en jeu. |
| **Kit UI & VFX** (`assets/ui/`, `assets/vfx/`) | Frames, barres, icônes compétences, particules | SpriteKiln local | **Sous-utilisé dans `HUDScene`** | Assets présents et validés QA, mais `HUDScene` dessine encore des cadres/barres vectoriels Phaser Graphics. |
