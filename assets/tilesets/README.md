# Terrain Tilesets (64×64 Top-Down — Dual-Grid 15-Piece `wang16`)

Ce dossier regroupe les tilesets pixel-art 64×64 pour la grille orthogonale de `TerrainRenderer` :

- `meadow_dirt_64.png` (512×64, 8 frames de 64×64) :
  - Frames 0–3 : Herbe de prairie paisible (variantes sans couture)
  - Frames 4–5 : Herbe sauvage (sud du pont)
  - Frame 6 : Chemin de terre battue (texture sans couture SpriteKiln ComfyUI, fallback sans dual-grid)
  - Frame 7 : Tablier de pont en chêne
- `grass_dirt_dualgrid_64.png` (1024×64, 16 frames de 64×64 RGBA) :
  - Atlas **Dual-Grid 15-piece** (`wang16`, masque 4 bits `TL=1, TR=2, BL=4, BR=8`, frame 0 vide, frames 1..15 transitions herbe ↔ terre générées via **SpriteKiln + ComfyUI**).
- `water_bank_dualgrid_64.png` (1024×64, 16 frames de 64×64 RGBA) :
  - Atlas **Dual-Grid 15-piece** (`wang16`, masque 4 bits `TL=1, TR=2, BL=4, BR=8`, rives 2.5D et eau de rivière générées via **SpriteKiln + ComfyUI**).

Pipeline local : **ComfyUI + ComfyUI-SpriteKiln** (`FLUX.2 klein 4B` + `SK_SeamlessTiling` + `SK_SeamlessVAEDecode` + `SK_PixelPerfect` + `SK_Palette` + `wang16`).
