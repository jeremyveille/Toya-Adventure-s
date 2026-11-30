# Terrain Tilesets (64×64 Top-Down — SpriteKiln + Dual-Grid 15-Piece `wang16`)

Ce dossier regroupe tous les tilesets pixel-art 64×64 générés localement par **ComfyUI + ComfyUI-SpriteKiln** (`FLUX.2-klein-4B` Apache 2.0 + `SK_SeamlessTiling` + `SK_SeamlessVAEDecode` + `SK_PixelPerfect` + `SK_Palette` palette maître Toya 48 couleurs) :

- `meadow_dirt_64.png` (512×64, 8 frames de 64×64) :
  - Frames 0–3 : Herbe principale de prairie (4 variantes sans couture)
  - Frames 4–5 : Herbe haute / sauvage (2 variantes)
  - Frame 6 : Terre battue (fallback sans dual-grid)
  - Frame 7 : Tablier de pont en chêne
- `biomes_atlas_64.png` (1024×64, 16 frames de 64×64) :
  - `0` Herbe fleurie · `1` Herbe haute · `2` Chemin empierré · `3` Sable · `4` Boue · `5` Roche · `6` Pavés · `7-8` Eau (2 frames) · `9` Courant de rivière · `10` Falaise · `11` Marais · `12` Sol forestier · `13` Sol de mine · `14` Sol de donjon · `15` Plancher bois intérieur
- Atlas **Dual-Grid 15-piece (`wang16`, 1024×64 RGBA)** :
  - `grass_dirt_dualgrid_64.png` : Herbe ↔ Terre / Chemins
  - `water_bank_dualgrid_64.png` : Eau ↔ Berges
  - `grass_sand_dualgrid_64.png` : Herbe ↔ Sable
  - `grass_cobble_dualgrid_64.png` : Herbe ↔ Pavés
  - `forest_dirt_dualgrid_64.png` : Forêt ↔ Sol forestier
- `biomes/*.png` : 24 tuiles sources 64×64 sans couture individuelles (cache reproductible).
