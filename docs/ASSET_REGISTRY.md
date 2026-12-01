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
| **Bâtiments & Props** (`assets/props/`) | 28 sprites | SpriteKiln + passe orthogonale | **Validé en live (Clairière, Village, Intérieurs & Donjon)** | Maison, Forge (ombrée + fumée + tonneau/épée), Étal du Marchand, Puits (`well.png` nettoyé : 0 pixel blanc opaque dans l'arche), Lanternes, Tonneaux, Entrée de Donjon, Autel Runique, falaises stratifiées `cliff.png` (et teinte donjon) tous vérifiés avant/après en Chrome live. `crate.png` écarté des intérieurs (angle isométrique 45° non conforme). |
| **Toya (8 directions & actions)** (`assets/characters/toya_*.png`) | Ref + 17 feuilles | SpriteKiln local | **Validé en live (Exploration & Boss)** | 64×64 natif, ancrage pieds verrouillé (±2 px), utilisé en exploration et dans `BattleScene`. |
| **Équipements modulaires** (`assets/equipment/`) | 12 icônes + 12 calques 4-dir | SpriteKiln (`SK_LayerExtract`) | **Validé en live (`hatchet`, `reinforced_staff`, `sword_iron`)** | Vérifiés portés sur Toya et dans les emplacements rapides HUD (`OUT` / `ARM`). |
| **PNJ** (`assets/characters/npc_*.png`) | 9 sprites | SpriteKiln local | **Validé en live (`npc_guide`, `npc_blacksmith`, `npc_merchant`)** | Guide, Borin le Forgeron et Lyra la Marchande vérifiés en live sur `Clairiere` et `Village`. |
| **Ennemis & Boss** (`assets/monsters/`) | 11 ennemis + sheets 4 frames | SpriteKiln + passe slime émeraude | **Validé en live (`slime_charger`, `boss_guardian`)** | Slime émeraude (télégraphe orange-rouge) et Boss `Gardien des Lieux` validés en combat réel Chrome. |
| **Ressources & Icônes** (`assets/resources/`, `assets/items/`) | 10 nodes 4 états + icônes | SpriteKiln local | **Validé (base)** | Souches, rochers, herbes, baies, fibres bien lisibles en jeu. |
| **Kit UI & VFX** (`assets/ui/`, `assets/vfx/`) | Frames, barres, icônes compétences, particules | SpriteKiln local | **Validé sélectivement** | `battle_bg.png` et `ui_equip_frame.png` validés et intégrés en live (`BattleScene` + emplacements rapides `HUDScene`). `ui_bar_hp/mp.png` écartés volontairement après autocritique (remplissage statique bruité → barres dynamiques biseautées conservées). |
