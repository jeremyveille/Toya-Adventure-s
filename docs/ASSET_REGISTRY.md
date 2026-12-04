# TOYA — Registre des Assets (`ASSET_REGISTRY`)

## Source de vérité
- Manifeste runtime : `src/data/assets.js` + export JSON structuré `ASSET_MANIFEST.json` (**204 assets graphiques actifs** contrôlés par `scripts/spritekiln/validate_assets.js`, **0 erreur / 0 avertissement**, + **6 pistes OST MP3**).
- Licences & origine : `ASSET_LICENSES.md`, `docs/SOUNDTRACK.md` et `scripts/spritekiln/LICENSES.md` (100 % local open-weight Apache 2.0 / MIT / GPL, zéro service payant).
- Verrou legacy obligatoire : `assets/collection.webp` = **1 422 058 octets** (préservé pour la suite E2E).

## État qualité par famille — Refonte V2.1 (ComfyUI-SpriteKiln + Bande-Son ACE-Step 1.5)

| Famille | Volume | Origine | Statut visuel/audio réel (Chrome Live) | Notes & garanties V2.1 |
|---|---:|---|---|---|
| **Terrains & Dual-Grid** (`assets/tilesets/`) | 30 tuiles + 7 planches | ComfyUI-SpriteKiln + polissage 2 px (`biomes_atlas` 20f = `1280×64`) | **Validé V2.1 en live** | Zéro couture, 5 Dual-Grid wang16, 4 variantes dalles donjon (`dungeon_floor/cracked/mossy/runic`), tapis tissé cramoisi/or `interior_rug`, `grass_tall_0/1` harmonisés. |
| **Végétation & Ombres** (`assets/props/`, `vegetation/`) | 27 sprites | ComfyUI-SpriteKiln `nativeAlpha` + `styleRef` | **Validé V2.1 en live** | Chêne, érable automnal, tilleul, pin, arbre mort, `canopy_wall.png` (564×138), rochers moussus, zéro trou blanc, ombres séparées. |
| **Ressources 4 états** (`assets/props/resources/`) | 10 feuilles (`256×64`) | ComfyUI-SpriteKiln `nativeAlpha` + états 4 frames | **Validé V2.1 en live** | Zéro socle de terre collé ; 4 états distincts (`available`, `harvesting`, `depleted`, `respawning`). |
| **Bâtiments & Décors** (`assets/props/buildings/`, `decorations/`) | 32 sprites | ComfyUI-SpriteKiln orthogonal strict `0°` (`nativeAlpha`) | **Validé V2.1 en live** | `house`, `house_alt` ardoise, `inn` 2 étages, `forge`, `craft_atelier`, `merchant_stall`, `warehouse`, `well` (`SK-29`), `cave_entrance`, `dungeon_entrance`, `workbench`, `campfire`, mobilier intérieur. |
| **Toya (8 directions & 15 actions)** (`assets/characters/`) | Ref + 19 feuilles | `scripts/v2_art/v2_characters.js` (canon `2×2` unifié `#1a1418`) | **Validé V2.2 en live (Showcase, Monde & Boss)** | Ancrage pieds `footY: 59` verrouillé (±0 px sur toutes actions y compris `dodge`/`death`), `attack_sword` enrichi, échelle entière `1.0` monde / `2×` combat. |
| **PNJ** (`assets/characters/`, `npcs/`) | 9 sprites (`64×64`) | `scripts/v2_art/v2_characters.js` (canon humanoïde Toya `2×2`) | **Validé V2.2 en live (Showcase & Village)** | `npc_guide` standardisé `64×64`, 100 % `2×2` (0 mixel), `scale 1.0`, `origin (0.5, 0.95)`, ombres `(0.85, 0.55)` et `!` à `footY - 64`. |
| **Ennemis & Boss** (`assets/monsters/`) | 11 sprites + 11 sheets 4 frames | `scripts/v2_art/v2_enemies.js` (canon `2×2` unifié `#1a1418`) | **Validé V2.2 en live (Showcase, Donjon & Boss)** | 100 % `2×2` (0 mixel), `footY` verrouillé (`59`/`91`/`123`), animations 4 frames actives sur `Enemy`, Boss ardoise/bronze + épée runique en `2×` entier. |
| **Items, Équipements & Calques** (`assets/items/`, `equipment/`) | 33 icônes + 12 calques | ComfyUI-SpriteKiln `nativeAlpha` 32×32 + calques Toya | **Validé V2.1 en live** | Icônes nettes et contrastées dans Craft/Inventaire/HUD, calques alignés. |
| **Kit UI & VFX Pixel-Art** (`assets/ui/`, `effects/`) | 19 UI + 11 VFX | ComfyUI-SpriteKiln (`battle_bg.png` 800×600, 9-slice bois/bronze/parchemin) | **Validé V2.1 en live** | Cadres bois sculpté & bronze doré, barres rubis/turquoise, `vfx_slash` actif, zéro emoji dans `index.html`. |
| **Bande-Son Instrumentale RPG** (`assets/audio/`) | **6 pistes MP3 48 kHz** (`2,44 Mo`) | **ComfyUI MCP** + **ACE-Step 1.5 Turbo AIO** (Apache 2.0) + mastering PyAV | **Validé V2.1 (`ST-01..ST-10` + HTTP 200)** | `ost_clearing` (29s), `ost_village` (22s), `ost_wild` (34s), `ost_dungeon` (19s), `ost_boss` (38s), `ost_victory` (10s) ; crossfade, ducking intérieur `0.65×`, mute `[N]`. |
