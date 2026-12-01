# TOYA — Direction Artistique

## Cible esthétique
- **Style** : Pixel-art 16/32-bit moderne, fantasy médiévale chaleureuse et lisible (inspiration Zelda *Minish Cap* / RPG 2.5D artisanaux, identité 100 % originale).
- **Perspective** : Trois quarts vue du dessus sur grille orthogonale **64 × 64 px** (jamais isométrique, jamais 3D).
- **Lumière & Ombres** : Source principale **haut-gauche**, contours sombres doux, ombres pixel-art séparées sous les entités (`prop_shadow`, `prop_shadow_large`).
- **Rendu strict** : `pixelArt: true`, `antialias: false`, `roundPixels: true`, zéro flou, zéro texture photo, transparence alpha propre.

## Palette de référence
- **Prairie paisible** : `#6ea844` (base), `#7cb84e` (reflet), `#588c34` (brins), fleurs `#fff6a1` / `#f7b2c4`.
- **Zone sauvage** : `#558538` (base), `#446e2b` (brins).
- **Chemins de terre** : `#c99c63` (ocre chaud), `#dcb882` (lumière), `#a37444` (bordure).
- **Eau & Rivière** : `#2f8cb8` (base), `#59b5d9` (reflets horizontaux), `#b8f0fa` (écume), berges `#7d5533` / `#3b6127`.
- **Falaise & Roche** : `#7a6c5b` / `#9e8f7b` / `#574c40` avec mousse `#6ea844`.
- **Bois & Architecture** : chêne chaud `#a87544`, crépi crème `#f5ead0`, tuiles terre cuite `#c85a32`.

## Règles de contrôle qualité SpriteKiln
- Pipeline local : `scripts/spritekiln/` (ComfyUI `127.0.0.1:8188`, `qwen_image_2.1_turbo_int8_convrot` 8 steps, `qwen3vl_8b_int8_convrot`, `qwen_image_2.1_vae_bf16`, `SK_PixelPerfect`, `SK_BackgroundRemove`, `SK_LayerExtract`, `polish_world_tiles_and_props.js`).
- Validation automatisée : `node scripts/spritekiln/validate_assets.js` (dimensions exactes, alpha, zéro fond uni, verrou `assets/collection.webp` = 1 422 058 octets).
- Inspection obligatoire dans le jeu réel (screenshots Chrome) avant validation définitive : tout asset généré présentant des coutures, du bruit basse fréquence, une perspective biaisée ou une silhouette illisible est corrigé ou remplacé.
