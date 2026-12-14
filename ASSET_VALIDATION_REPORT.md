# ASSET_VALIDATION_REPORT — Rapport de Validation Technique, Graphique et Navigateur

- **Date de validation** : 2026-12-14
- **Branche** : `main`
- **Moteur vérifié** : Phaser 3.55.2 (`pixelArt: true`, `roundPixels: true`, `antialias: false`)

---

## 1. Synthèse des Vérifications Automatisées

| Suite / Outil | Commande exécutée | Résultat | Détails |
|---|---|---|---|
| **Validateur SpriteKiln QA** | `node scripts/spritekiln/validate_assets.js` | **PASS (265 / 265)** | 0 erreur, 0 avertissement, `collection.webp` verrouillé à 1 422 058 B, alpha binaire vérifié, dimensions exactes |
| **Tests Gameplay & Régression** | `npm test` | **PASS (430 / 430)** | 12 suites agrégées (GameManager 5, 2.5D 52, E2E 93, Itération 1 15, Clairière 138, SpriteKiln 36, OST 10, Souris UX 18, UI Hybride 15, R2 Onboarding 12, Plateforme 2D 24, **Refonte Animations Personnages 12**) |
| **Tests Réels Chromium (Playwright)** | `run_playwright_qa.js` (Google Chrome headless + Phaser 3.55.2) | **PASS (9 / 9)** | 0 erreur JS (`pageerror`), 0 erreur console, 0 texture manquante, **60 FPS** mesurés en jeu |

---

## 2. Vérification Réelle dans Chromium (Playwright)

| Check | Scène / Mode testé | Statut | Capture de contrôle |
|---|---|---|---|
| `PW-01` | `CharacterShowcaseScene` — Mode 2 `humanoids` (Toya + 19 PNJ 64×96) | **PASS** | `docs/screenshots/refonte_spritekiln/01-showcase-humanoids.png` |
| `PW-02` | `CharacterShowcaseScene` — Mode 1 `inspector` (Équipements `[E]`, Spritesheet `[S]`, Avant/Après `[B]`, dimensions réelles) | **PASS** | `02-showcase-inspector-equip.png`, `03-showcase-inspector-sheet.png`, `04-showcase-inspector-compare.png` |
| `PW-03` | `CharacterShowcaseScene` — Mode 3 `bestiary` (14 créatures & Boss 48..192 px vs Toya) | **PASS** | `docs/screenshots/refonte_spritekiln/05-showcase-bestiary.png` |
| `PW-04` | `CharacterShowcaseScene` — Mode 4 `sandbox` (tri Y 2.5D, déplacement et occlusion) | **PASS** | `docs/screenshots/refonte_spritekiln/06-showcase-sandbox.png` |
| `PW-05` | `CharacterShowcaseScene` — Mode 5 `tilesets` (terrains 64×64, falaises, donjon 2D, décors, ressources 4 états) | **PASS** | `docs/screenshots/refonte_spritekiln/07-showcase-tilesets.png` |
| `PW-06` | `CharacterShowcaseScene` — Mode 6 `items` (12 équipements, objets, portrait Toya, 6 compétences, 8 VFX animés) | **PASS** | `docs/screenshots/refonte_spritekiln/08-showcase-items-ui-vfx.png` |
| `PW-07` | `WorldScene` (`Clairiere`) — Toya 8-dir, Guide Eldrin, HUD, portrait, 3 modes de contrôle (Souris A*, Clavier ZQSD, Manette `InputManager`), 60 FPS | **PASS** | `docs/screenshots/refonte_spritekiln/09-world-clairiere.png` |
| `PW-08` | `WorldScene` (`Village`) — PNJ harmonisés (Clara, Eldrin…), monstres, déplacement clavier & UI | **PASS** | `10-world-village.png`, `11-world-village-inventory.png` |
| `PW-09` | `PlatformerScene` (`forgotten_depths`) — Donjon plateforme 2D, gravité locale, échelle, HUD mode plateforme | **PASS** | `docs/screenshots/refonte_spritekiln/12-platformer-depths.png` |

---

## 3. Contrôles de Compatibilité Phaser & QA Visuelle

- **Absence de textures manquantes** : `SHOWCASE_ROSTER` (34 entités) + 12 équipements + 6 compétences + portrait + 8 VFX = **0 texture manquante** en runtime WebGL/Canvas.
- **Absence d'erreurs JavaScript / console** : `errors: []`, `consoleErrors: []`.
- **Absence de frames mal découpées / déchirées** : Toutes les déchirures horizontales/verticales présentes sur les 14 anciennes planches bestiaire sont **100 % éliminées** (`05-showcase-bestiary.png`).
- **Stabilité d'ancrage au sol (`0.5 / 0.95`)** :
  - Toya 8 directions (`SK-09`) : dérive ≤ 2 px validée.
  - 19 PNJ (`SK-14`, `SK-30`) : tous alignés sur la ligne de sol dorée (`01-showcase-humanoids.png`).
  - 14 monstres & boss (`SK-15`, `SK-30`) : `48×48` (`maxY=47`), `96×96` (`maxY=91`), `128×128` (`maxY=121`), `192×192` (`maxY=181`).
- **Alpha binaire strict** : `prop_waterfall_sheet.png` corrigé de `3.71 %` à `0.00 %` de pixels semi-transparents AA ; tous les sprites personnages, monstres, icônes et VFX exportés sont en alpha binaire propre.
- **Corrections QA déclenchées par les captures Chromium** :
  1. Ajout de la catégorie `'platformer'` dans `CharacterShowcaseScene.preload()` pour afficher `platformer_cavern_64` en Mode 5 (`07-showcase-tilesets.png`).
  2. Exclusion mutuelle des panneaux `[S]` (Aperçu Spritesheet) et `[B]` (Comparaison Avant/Après) dans `CharacterShowcaseScene` pour éviter tout recouvrement (`03` et `04`).
  3. Recalibrage de `layer_helmet_iron.png` (`maxW: 34/32/34`, `maxH: 34`, `topY: 4`, `cx: 30`) après inspection live de `02-showcase-inspector-equip.png` pour que le casque couvre naturellement le front et la coiffure de Toya.
- **Calques d'équipement superposés (`assets/characters/equipment/layer_*.png`)** : Les **12 calques portés (`256×96`, 4 directions `S/W/E/N`)** ont été intégralement régénérés en pixel-art SpriteKiln HQ, synchronisés cinématiquement à la foulée/respiration/attaque via `CharacterAnimationController.getEquipmentKinematics` et validés en rendu live Phaser (`02-showcase-inspector-equip.png`).
- **Icônes d'objets & UI (`19 items + 4 UI`)** : Les 19 icônes d'objets secondaires (`32×32`) et les 4 barres/cadres UI (`ui_slot`, `ui_equip_frame`, `ui_bar_hp`, `ui_bar_mp`) ont été régénérés via SpriteKiln HQ et vérifiés visuellement en galerie live (`08-showcase-items-ui-vfx.png`).
- **Système d'animation vivant (`src/systems/AnimationSystem.js`)** : Architecture centralisée (`AnimationRegistry`, `AnimationStateMachine`, `CharacterAnimationController`, `NPCBehaviorController`, `AnimationManager`), Eldrin (`npc_guide_sheet`) défigé, routines métiers désynchronisées + culling hors-écran pour tous les PNJ, monstres 7 états exploitant la frame `4` (*prowl*), oiseaux picorant/sautillant et outil studio `[SPACE]` Pause + `[,/.]` pas-à-pas image par image.
- **Absence de régression de gameplay** : Aucune modification des statistiques, quêtes, sauvegardes RGPD, physiques ou mécaniques de combat ; **430 / 430 tests au vert**.
- **Performances** : **60 FPS** relevés dans `WorldScene` sous Chromium headless SwiftShader (aucune dégradation).

---

## 4. Points d'Amélioration Restants (Backlog Transparent)

- **Couverture manifeste Phaser** : **100 % des 265 assets du manifeste** sont validés `compatible` (`0` `a_adapter`, `0` `a_regenerer`).
- **Workflow CI GitHub Actions** : `.github/workflows/sprites-validation.yml` a été adapté pour exécuter `validate_assets.js`, `npm test` et le smoke-test Chromium Playwright (incluant les modes `5` et `6` du Showcase) sur `main`, `sprites`, `refonte-assets-spritekiln` et les Pull Requests vers `main`.
