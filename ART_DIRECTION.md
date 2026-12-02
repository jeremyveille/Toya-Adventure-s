# TOYA ADVENTURE'S V2 — Direction Artistique Officielle (`ART_DIRECTION.md`)

## 1. Identité Visuelle — « Hearth & Ruin » (RPG 16/32-bit Moderne)
- **Inspiration stylistique** : Chaleur artisanale et lisibilité des grands RPG Nintendo DS / GBA / 32-bit modernes (*The Minish Cap*, *Golden Sun*, *Sea of Stars*) combinée à l'atmosphère médiévale-fantasy vivante, boisée et organique d'un monde ouvert de récolte et d'artisanat (sans aucune copie d'assets existants).
- **Perspective stricte** : **2.5D trois quarts légèrement plongeante sur grille orthogonale 64 × 64 px**. Aucune vue isométrique 45°, aucune 3D réaliste, aucune texture photographique.
- **Densité de texels unifiée (Règle d'or V2)** : **1 texel artistique = 2 × 2 pixels écran** sur l'ensemble du monde 64 × 64 (soit des tuiles natives 32 × 32, des personnages natifs 32 × 32 cadrés sur 64 × 64, des arbres 64 × 80 → 128 × 160, des maisons 96 × 120 → 192 × 240), garantissant une cohérence parfaite de grain entre sols, décors, personnages, ennemis et effets.
- **Rendu Phaser** : `pixelArt: true`, `antialias: false`, `roundPixels: true`, filtrage `NEAREST`, PNG RGBA à transparence alpha franche (0 ou 255 sur les sprites, ombres séparées semi-transparentes dédiées).

---

## 2. Lumière, Contours et Ombres
- **Direction lumineuse globale** : Soleil chaud provenant du **haut-gauche (≈ 135°)**. Les surfaces orientées haut-gauche reçoivent des reflets dorés/crème ; les surfaces bas-droite basculent vers des ombres froides (prunes, bleu-ardoise, vert sapin profond) — **hue-shifting systématique**, jamais de dégradés gris/noirs ternes.
- **Contours sélectifs** : Contour extérieur sombre chaud `#231a24` (prune-brun profond, jamais noir pur `#000000`), contours intérieurs teintés selon la matière (ex. `#3b5c2a` dans le feuillage, `#593622` dans le bois, `#3e4554` dans la pierre).
- **Ombres de contact** : Aucune ombre ni sol collé dans les sprites d'objets/personnages. Toutes les ombres portées sont rendues par la couche dédiée (`prop_shadow`, `prop_shadow_large`) synchronisée avec le `DepthSortSystem`.

---

## 3. Palette Maîtresse Unifiée V2 (`Toya Hearth & Ruin 56`)

| Famille | Lumière | Base | Ombre 1 | Ombre profonde | Usage |
|---|---|---|---|---|---|
| **Encre & Contours** | `#4a3b47` | `#332732` | `#231a24` | `#161018` | Contours sélectifs, bois sombre, fer forgé |
| **Prairie & Feuillage** | `#c5e063` | `#74b545` | `#4c8a34` | `#2c5928` | Herbe clairière, canopées, buissons, herbes |
| **Forêt & Zone Sauvage** | `#8ab84b` | `#578a36` | `#3b6429` | `#22401f` | Zone sauvage, pins, sous-bois, mousse |
| **Terre & Chemins** | `#ebd2a0` | `#cfa267` | `#a67444` | `#734a2b` | Sentiers battus, sable, argile, souches |
| **Bois & Charpente** | `#d49b63` | `#a66c3c` | `#784827` | `#4d2c19` | Maisons, établis, ponts, tonneaux, cadres UI |
| **Tuiles Terre Cuite** | `#f09a56` | `#d46636` | `#9e3f24` | `#69241b` | Toits des chalets, auberge, briques |
| **Crépi & Parchemin** | `#fff6de` | `#f0dfba` | `#d1b98e` | `#a88e65` | Murs à colombages, parchemins UI, os |
| **Pierre & Ardoise** | `#ced6de` | `#95a1ad` | `#65707d` | `#3e4652` | Falaises, pavés, donjon, forge, puits, fer |
| **Eau & Cristal** | `#b8f4ff` | `#5cc6e8` | `#2e8fc2` | `#1d5a8a` | Rivières, mares, cristaux arcaniques, magie |
| **Or & Flamme** | `#fff4b8` | `#f5c84c` | `#de8926` | `#a6421b` | Pièces, emblèmes UI, feux de forge, lanternes |
| **Écarlate & Rubis** | `#f28888` | `#d44646` | `#962634` | `#5e1624` | Potions, auvent marchand, baies, capes |
| **Améthyste & Essence** | `#d9b0ff` | `#a46bdb` | `#6f3f9e` | `#432366` | Essence magique, runes, esprits anciens |
| **Peaux & Visages** | `#fce0c2` | `#e6b38a` | `#bd835b` | `#8c563a` | Toya, villageois, PNJ |

---

## 4. Standards Techniques par Catégorie

| Catégorie | Résolution Runtime | Grille Texel | Ancrage Phaser | Contraintes |
|---|---|---|---|---|
| **Tuiles de terrain** | 64 × 64 px | 32 × 32 (×2) | `(0.5, 0.5)` | Raccords parfaits (wrap seamless), 0 quadrillage |
| **Dual-Grid 15-piece** | 1024 × 64 px (16 frames) | 32 × 32 (×2) | `(0.5, 0.5)` | Masques 4 bits wang16, transitions organiques |
| **Toya & PNJ** | 64 × 64 px / frame | 32 × 32 (×2) | `(0.5, 0.95)` | Pieds verrouillés à `y = 60–61 px` (±1 px) |
| **Ennemis / Boss** | 64×64 / 96×96 / 128×128 | ×2 | `(0.5, 0.95)` | Feuilles 4 frames (`idle`, `step`, `telegraph`, `attack`) |
| **Arbres** | 64×96, 96×144, 128×160 | ×2 | `(0.5, 0.95)` | Occlusion canopée, empreinte limitée au tronc |
| **Bâtiments** | 128×128 à 256×256 | ×2 | `(0.5, 1.0)` | Vue frontale orthogonale 3/4, occlusion toit |
| **Ressources 4 états** | 256 × 64 px (4×64) | 32 × 32 (×2) | `(0.5, 0.85)` | 4 états distincts, **aucun socle de terrain** |
| **Icônes d'objets** | 32 × 32 px | 32 × 32 natif | `(0.5, 0.5)` | Orientation diagonale cohérente, contour net |
| **Effets VFX** | 256 × 64 px (4×64) | 32 × 32 (×2) | `(0.5, 0.5)` | Silhouettes lisibles, additif/alpha propre |
| **Kit UI** | 48×48 à 320×224 | ×1 / ×2 | Variable | Bois sculpté + bronze doré + parchemin chaud |

---

## 5. Règles de Validation QA Obligatoires
1. **Zéro pixel semi-transparent parasite** sur les contours des sprites d'objets, personnages et ennemis.
2. **Zéro poche de fond piégée** (ni blanc `#ffffff`, ni gris `#808c96`) à l'intérieur des branches, arches ou bras.
3. **Zéro perspective isométrique 45°** sur les bâtiments, caisses et ressources.
4. **Validation double** : script automatisé (`node scripts/spritekiln/validate_assets.js`) + inspection visuelle réelle en navigateur Chrome (`VISUAL_QA.md`).
