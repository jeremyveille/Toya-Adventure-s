# TOYA ADVENTURE'S V2 — Licences & Origine des Assets (`ASSET_LICENSES.md`)

> Tous les assets de la refonte V2 de **Toya Adventure's** sont **100 % originaux, libres d'usage commercial et produits localement**, sans aucun achat d'assets, sans abonnement, sans API payante et sans contenu tiers protégé.

---

## 1. Origine & Licence des Assets V2

| Catégorie | Volume | Pipeline de production | Licence | Usage commercial |
|---|---:|---|---|---|
| **Terrains & Dual-Grid V2** (`assets/tilesets/`) | 27 tuiles + 7 planches | Moteur pixel-art local `scripts/v2_art/v2_terrains.js` (palette originale *Hearth & Ruin 56*) | **100 % Original (Projet Toya / libre)** | Oui |
| **Végétation & Ressources 4 états V2** (`assets/props/`, `assets/props/vegetation/`, `assets/props/resources/`) | 27 props + 10 feuilles 4 états | Moteur pixel-art local `scripts/v2_art/v2_vegetation_resources.js` | **100 % Original (Projet Toya / libre)** | Oui |
| **Architecture, Bâtiments & Décorations V2** (`assets/props/buildings/`, `assets/props/decorations/`) | 32 sprites orthogonaux | Moteur pixel-art local `scripts/v2_art/v2_buildings_props.js` | **100 % Original (Projet Toya / libre)** | Oui |
| **Personnage Toya V2 & 9 PNJ** (`assets/characters/`) | Ref + 19 feuilles Toya + 9 PNJ | Moteur pixel-art local `scripts/v2_art/v2_characters.js` | **100 % Original (Projet Toya / libre)** | Oui |
| **11 Familles d'Ennemis & Boss V2** (`assets/monsters/`) | 11 sprites + 11 feuilles 4 frames | Moteur pixel-art local `scripts/v2_art/v2_enemies.js` | **100 % Original (Projet Toya / libre)** | Oui |
| **33 Icônes d'Items/Équipements, 12 Calques & 11 VFX V2** (`assets/items/`, `assets/characters/equipment/`, `assets/effects/`) | 56 assets | Moteur pixel-art local `scripts/v2_art/v2_items_vfx.js` | **100 % Original (Projet Toya / libre)** | Oui |
| **Kit UI Fantasy V2** (`assets/ui/`) | 18 éléments UI | Moteur pixel-art local `scripts/v2_art/v2_ui.js` | **100 % Original (Projet Toya / libre)** | Oui |
| **Arène de Combat (`assets/ui/battle_bg.png`)** | 1 illustration 800×600 | ComfyUI local + `ComfyUI-SpriteKiln` (`qwen_image_2.1_turbo_int8_convrot.safetensors`, Apache 2.0) | **Apache 2.0 (modèle local open-weight)** | Oui |
| **Assets legacy verrouillés** (`assets/collection.webp`, `hero_spritesheet.png`, `enemy.png`, `tileset.png`, `hero.png`) | 5 fichiers | Conservés uniquement pour la compatibilité des tests de régression E2E (non affichés en mode V2) | Projet local | N/A |

---

## 2. Outils & Bibliothèques Locaux Utilisés

| Outil | Rôle | Licence |
|---|---|---|
| **Node.js** + `zlib` natif (`scripts/spritekiln/png_utils.js`, `scripts/v2_art/*.js`) | Encodage/décodage PNG RGBA pur JS, génération pixel-art déterministe, QA automatisée | **MIT** |
| **Phaser 3.55.2** | Moteur de jeu 2D/2.5D (`pixelArt: true`, Arcade Physics) | **MIT** |
| **ComfyUI** (`v0.47.0`) + **ComfyUI-SpriteKiln** | Pipeline local open-weight (conservation `battle_bg.png` + support workflows Qwen Image 2.1 Turbo) | **GNU GPL-3.0** (outil local ; les images produites ne sont pas soumises à la GPL) |
| **Qwen Image 2.1 Turbo / Qwen3-VL-8B / VAE BF16** | Modèles locaux open-weight référencés dans `scripts/spritekiln/art_direction.json` | **Apache 2.0** |
| **BiRefNet** (`birefnet.safetensors`) | Détourage fond transparent optionnel | **MIT** |
| **Police `Press Start 2P`** (Google Fonts) | Typographie pixel-art rétro de l'interface | **SIL Open Font License 1.1 (OFL)** |

---

## 3. Garanties de Conformité
- Zéro sprite extrait de Zelda, Albion Online ou d'une franchise commerciale.
- Zéro API payante, zéro crédit cloud, zéro abonnement.
- Zéro emoji utilisé comme asset graphique définitif (remplacés par des emblèmes SVG pixel-art inline dans `index.html`).
