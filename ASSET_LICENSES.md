# TOYA ADVENTURE'S — Licences & Origine des Assets (`ASSET_LICENSES.md`)

> Tous les assets graphiques et musicaux de **Toya Adventure's** (V2 & V2.1) sont **100 % originaux ou générés localement via modèles open-weight**, libres d'usage commercial, sans aucun achat d'assets, sans abonnement, sans API payante et sans contenu tiers protégé.

---

## 1. Origine & Licence des Assets V2.1 (Graphiques & Audio)

| Catégorie | Volume | Pipeline de production | Licence | Usage commercial |
|---|---:|---|---|---|
| **Terrains & Dual-Grid** (`assets/tilesets/`) | 27+ tuiles + 7 planches (`biomes_atlas` 20f) | ComfyUI local + `ComfyUI-SpriteKiln` (`Qwen Image 2.1 Turbo Int8`) + polissage micro-détail local | **Apache 2.0 / 100 % Original Toya** | Oui |
| **Végétation & Ressources 4 états** (`assets/props/`, `vegetation/`, `resources/`) | 27 props + 10 feuilles 4 états | ComfyUI local + `ComfyUI-SpriteKiln` (`nativeAlpha` + palette 56) | **Apache 2.0 / 100 % Original Toya** | Oui |
| **Architecture, Bâtiments & Décorations** (`assets/props/buildings/`, `decorations/`) | 32 sprites orthogonaux `0°` | ComfyUI local + `ComfyUI-SpriteKiln` (`nativeAlpha`) | **Apache 2.0 / 100 % Original Toya** | Oui |
| **Personnage Toya & 19 PNJ** (`assets/characters/`, `npcs/`) | Ref + 8-dir + 21 feuilles Toya `64×96` + 19 PNJ + 19 feuilles idle 4f | ComfyUI local + `ComfyUI-SpriteKiln` (`Qwen Image 2.1 Turbo Int8` + `SK_Rotate8Directions`) + animateur squelettique 2D `scripts/v3_chars/` | **Apache 2.0 / 100 % Original Toya** | Oui |
| **14 Familles d'Ennemis & Boss** (`assets/monsters/`) | 14 sprites (`48..192 px`) + 14 feuilles 6 frames | ComfyUI local + `ComfyUI-SpriteKiln` (`Qwen Image 2.1 Turbo Int8`) + montage 6 frames (`idle`/`telegraph`/`lunge`/`prowl`/`hurt`) | **Apache 2.0 / 100 % Original Toya** | Oui |
| **33 Icônes, 12 Calques `64×96` & 11 VFX** (`assets/items/`, `equipment/`, `effects/`) | 56 assets | ComfyUI-SpriteKiln `nativeAlpha` + calques HD `256×96` (`scripts/v3_chars/`) | **Apache 2.0 / 100 % Original Toya** | Oui |
| **Kit UI Fantasy & Arène Combat** (`assets/ui/`) | 19 éléments UI (dont `battle_bg.png` 800×600) | ComfyUI local + `ComfyUI-SpriteKiln` + 9-slice bois sculpté/bronze/parchemin | **Apache 2.0 / 100 % Original Toya** | Oui |
| **Bande-Son Instrumentale RPG** (`assets/audio/ost_*.mp3`) | **6 pistes MP3 48 kHz** (`2,44 Mo`) | **ComfyUI MCP** local + **ACE-Step 1.5 Turbo AIO** (`ace_step_1.5_turbo_aio.safetensors`) + mastering PyAV/NumPy | **Apache 2.0 (modèle local open-weight)** | Oui |
| **Effets Sonores (SFX)** (`src/managers/AudioManager.js`) | Synthèse temps réel | Web Audio API procédurale (0 fichier externe) | **100 % Original (Projet Toya)** | Oui |
| **Assets legacy verrouillés** (`assets/collection.webp`, `hero_spritesheet.png`, `enemy.png`, `tileset.png`, `hero.png`) | 5 fichiers | Conservés uniquement pour les tests de régression E2E | Projet local | N/A |

---

## 2. Outils & Modèles Locaux Open-Weight Utilisés

| Outil / Modèle | Rôle | Licence |
|---|---|---|
| **Phaser 3.55.2** | Moteur de jeu 2D/2.5D (`pixelArt: true`, Arcade Physics) | **MIT** |
| **Node.js** + `zlib` natif (`scripts/spritekiln/*.js`) | Encodage/décodage PNG RGBA pur JS, QA automatisée, orchestration ComfyUI | **MIT** |
| **ComfyUI** (`v0.47.0`) + **ComfyUI-SpriteKiln** + **comfy-mcp** | Pipeline local de génération visuelle et audio open-weight (`127.0.0.1:8188`) | **GNU GPL-3.0** / **MIT** (les médias produits ne sont pas soumis à la GPL) |
| **Qwen Image 2.1 Turbo Int8** (`qwen_image_2.1_turbo_int8_convrot.safetensors`, Qwen3-VL-8B, VAE BF16) | Génération locale des sprites, décors, terrains, icônes et arène `battle_bg` | **Apache 2.0** |
| **ACE-Step 1.5 Turbo AIO** (`ace_step_1.5_turbo_aio.safetensors`) | Composition locale des 6 thèmes musicaux instrumentaux RPG | **Apache 2.0** |
| **BiRefNet** (`birefnet.safetensors`) | Détourage fond transparent | **MIT** |
| **PyAV / NumPy** | Mastering audio local (trim silence, normalisation `-1.5 dBFS`, micro-fondus boucle) | **BSD-3-Clause** |
| **Police `Press Start 2P`** (Google Fonts) | Typographie pixel-art rétro de l'interface | **SIL Open Font License 1.1 (OFL)** |

---

## 3. Garanties de Conformité
- Zéro sprite ni musique extrait de Zelda, Albion Online ou d'une franchise commerciale.
- Zéro API payante, zéro crédit cloud, zéro abonnement.
- Zéro emoji utilisé comme asset graphique définitif (remplacés par des emblèmes SVG pixel-art inline dans `index.html`).
