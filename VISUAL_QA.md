# TOYA ADVENTURE'S V2.2 — Rapport d'Assurance Qualité Visuelle, Personnages & Audio (`VISUAL_QA.md`)

> Vérification exécutée en **triple contrôle** (Itération 9 — Refonte et Harmonisation Intégrale des Personnages) :
> 1. **QA Assets Automatisée** : `node scripts/spritekiln/validate_assets.js` (**204 / 204 assets validés, 0 erreur, 0 avertissement**).
> 2. **Tests Automatisés Complets** : `npm test` (**344 / 344 tests PASS, 0 échec**, incluant `SK-30` verrouillant **100 % densité 2×2 / 0 mixel / 0 halo semi-transparent / ancrage pieds ±0–2 px** sur Toya, 9 PNJ, 11 ennemis/boss et 12 calques + `SK-31` vérifiant l'intégration Phaser et `CharacterShowcaseScene`).
> 3. **Scène d'Étalonnage Dédiée + Inspection Chrome Live** : `CharacterShowcaseScene` (`?showcase=characters` / `?showcase=bestiary`), **6 captures AVANT** vs **2 passes de captures APRÈS** (12 captures live inspectées visuellement, 0 erreur console / 0 exception / 0 404).

---

## 0A. Synthèse Live V2.2 — Refonte & Harmonisation Intégrale des Personnages (AVANT / APRÈS)

### Défauts Racine Identifiés par l'Audit Technique & Visuel (AVANT)
1. **Mixels & choc de proportions (Assets)** : Toya était en blocs `2×2` (`100 %`), tandis que les 9 PNJ (`14 %–61 %` `2×2`, silhouettes filiformes à petites têtes, `npc_guide` en `48×64`) et les 11 ennemis/boss (`11 %–58 %` `2×2`, slimes bipèdes, loup vertical, sauts verticaux `footY` de 4 px sur les sheets) cassaient la cohérence.
2. **Redimensionnements fractionnaires & origines décalées (Code Phaser)** : `WorldScene.createNPC` appliquait `setScale(0.84)` + `setOrigin(0.5, 0.90)` ; `BattleScene` appliquait `setScale(2.5)` sur Toya et `setScale(1.6)` sur le Boss ; les ennemis utilisaient des sprites statiques au lieu de leurs feuilles 4 frames ; `village_craft_atelier` chevauchait un arbre `(25, 11)`.

### Corrections & 2 Passes d'Itération Critique (APRÈS)
- **Canon pixel-art unifié (`100 % 2×2`, 0 mixel, `#1a1418`, lumière haut-gauche)** :
  - **Toya** (8 directions, 15 actions + 12 calques) : `footY: 59` verrouillé (±0 px sur `dodge`, `death`, `attack_sword` enrichi, casque `layer_helmet_iron` ajusté sur le crâne).
  - **9 PNJ standardisés en `64×64`** (`npc_guide` migré `48×64 → 64×64`) sur le même canon proportionnel que Toya, chacun doté d'une silhouette, coiffe et accessoire lisibles (capuche ombrée du Guide & Alchimiste, lance du Garde dégagée du `!`, tablier/marteau de Borin, béret à plume de Lyra, parchemin de Milo, panier d'Elen).
  - **11 Ennemis & Boss + 11 feuilles 4 frames (`*_sheet.png`)** : `100 % 2×2`, `footY` verrouillé (`59` / `91` / `123`), Slime émeraude brillant, Loup quadrupède horizontal, Araignée 8 pattes au sol, Golem en blocs d'ardoise sculptés, Warden à bois ramifiés, et **Boss Gardien des Lieux** en armure d'ardoise/bronze moussue à épée runique tenue en main.
- **Intégration Phaser corrigée** : `scale 1.0` natif + `origin (0.5, 0.95)` unifiés en exploration, filtrage `NEAREST` explicite, ombres humanoïdes unifiées `(0.85, 0.55)`, marqueurs `!` à `footY - 64` (PNJ) et dynamiques (ennemis), animations 4 frames actives sur `Enemy` (`idle` / `telegraph` / `lunge`), **échelles entières `2×` en `BattleScene`** (Toya `128×128` et Boss `256×256` sur le même plan de sol `y = 427`, densité `4×4` identique), et décalage de `village_craft_atelier` hors de l'arbre `(25, 11)`.

---

## 0. Synthèse Live V2.1 — SpriteKiln ComfyUI + Bande-Son RPG (10 Scènes Chrome)

| Indicateur | V2.0 (Procédural) | **V2.1 (ComfyUI-SpriteKiln + OST)** | Verdict |
|---|---:|---:|---|
| Textures Phaser chargées | 243 | **243** (`biomes_atlas` étendu à 20 frames = `1280×64`) | OK |
| Pistes OST chargées (`AudioManager.TRACKS`) | 0 (Web Audio seul) | **6 pistes MP3 48 kHz** (`2,44 Mo` total, Apache 2.0) | OK |
| Framerate mesuré (Chrome live) | 58–60 FPS | **60 FPS** | Fluide, stable |
| Erreurs console JS / Exceptions / 404 | 0 / 0 / 0 | **0 / 0 / 0** (assets PNG + MP3 servis en 200) | Parfait |
| QA Assets (`validate_assets.js`) | 204 / 204 | **204 / 204 (0 erreur, 0 warning)** | Parfait |
| Suite de tests (`npm test`) | 332 / 332 | **342 / 342 PASS** (+10 tests `test_soundtrack_suite.js`) | 0 régression |
| Verrou `assets/collection.webp` | 1 422 058 o | **1 422 058 o** | Intact |

### 4 Défauts Réels Détectés & Corrigés par l'Inspection Chrome Live V2.1
1. **`biomes_atlas_64.png` tronqué à 16 frames au lieu de 20 (`08_clearing_cabin.png` & `06_ancient_sanctuary.png`)** : Phaser retombait sur la frame 0 (herbe fleurie) au centre de `ClearingCabin` (tapis manquant) et sur certaines dalles de `AncientSanctuary` → reconstruction complète des frames 16..19 (`dungeon_cracked`, `dungeon_mossy`, `dungeon_runic`, `interior_rug` cramoisi & or à franges) en `1280×64`, re-vérifiées impeccables en live.
2. **Contraste de luminance entre `grass_tall_0` et `grass_tall_1` (`05_village_dungeon_portal.png`)** : quadrillage discret 64×64 visible dans les Terres Sauvages → harmonisation sur une base forêt émeraude unifiée à 2 variantes organiques, zéro damier en live.
3. **Cascade `createWaterfall` trop rectangulaire (`09_village_atelier_waterfall.png`)** : contour sombre géométrique autour de l'eau → refonte en cascade pixel-art organique (lèvre moussue, parois irrégulières, filets turquoise/cyan animés, éclaboussures et bassin d'écume arrondi).
4. **Proximité `village_well` / chêne (`03_village_hub.png`)** : le puits `(9, 5)` frôlait la canopée du chêne `(10, 5)` → décalé en `(8.2, 5.5)` et re-vérifié 100 % dégagé.

### Nouvelles Scènes Référence Live Validées (V2.1)
- **`04_village_forge_inn.png`** : Forge de Borin (foyer rougeoyant + ardoises), Auberge 2 étages (colombages + terre cuite), Atelier de Craft, Borin le Forgeron et tonneaux sans chevauchement.
- **`09_village_atelier_waterfall.png`** : Atelier de Craft + Établi interactif + Milo l'Artisan + Cascade animée entre rochers moussus + Rivière bleu sarcelle + Pont en bois 2.5D.
- **`10_village_garden.png`** : Parcelle agricole clôturée récoltable (`herb`, `fiber`, `berry`), Elen la Jardinière, érable d'automne et berge nord de la rivière.
- **`07_battle_boss.png`** : Nouvelle arène painterly `battle_bg.png` (forêt dorée & ruines), Toya harmonisé face au `Gardien des Lieux` généré via ComfyUI-SpriteKiln, cadres bois sculpté/bronze doré.

---

## 1. Historique V2.0 (Référence Baseline)

| Indicateur | Avant V2 (Baseline) | Après Refonte V2 | Delta / Verdict |
|---|---:|---:|---|
| Textures Phaser chargées | 223 | **243** (+20 nouveaux assets V2) | OK |
| Framerate mesuré | ~60 FPS | **58–60 FPS** | Fluide, stable |
| Erreurs console JS | 0 | **0** | Parfait |
| Exceptions page non gérées | 0 | **0** | Parfait |
| Requêtes réseau en échec (404) | 0 | **0** | Parfait |
| Assets QA (`validate_assets.js`) | 184 / 184 | **204 / 204 (0 erreur, 0 warning)** | +20 nouveaux assets validés |
| Suite de tests (`npm test`) | 332 / 332 | **332 / 332 PASS** | 0 régression |
| Verrou `assets/collection.webp` | 1 422 058 o | **1 422 058 o** | Intact |

---

## 2. Comparaison Visuelle Réelle AVANT / APRÈS (8 Scènes Live)

### Scène 1 — Clairière des Premiers Pas (`01_clairiere_spawn.png`)
- **AVANT** : Arbres parsemés de taches blanches opaques dans les branches ; HUD web bleu foncé `#0c151c` ; emojis `🌿` dans le titre ; établi/panneau/clôture en rectangles plats ; Toya affublé d'un artefact orange sur le crâne ; flaque gris-bleu collée sous le Guide.
- **APRÈS** : Arbres chênes Minish Cap sans aucun trou blanc ; cadre HUD bois sculpté & bronze doré avec rivets d'angle ; emblèmes SVG pixel-art dans le titre ; chalet à tuiles terre cuite + colombages + jardinières ; clôture, panneau, établi et caisse orthogonaux texturés ; Toya V2 et Guide à capuche parfaitement nets et lisibles.
- **Correctif QA itératif appliqué** : Lors de la 1re passe visuelle V2, la caisse `clairiere_crate` `(3.1, 6.2)` chevauchait la clôture `(3, 6)` → déplacée en `(2.3, 7.4)` puis re-vérifiée proprement en capture Chrome live.

### Scène 2 — Menu Craft & Icônes (`02_hud_craft.png`)
- **AVANT** : Panneau web sombre générique et icônes hétérogènes (`sword_iron.png` illisible).
- **APRÈS** : Panneau RPG bois sculpté + bordure dorée + rivets d'angle ; toutes les icônes 32×32 (`bridge`, `potion`, `hatchet`, `reinforced_staff`, `wood`, `stone`, `herb`, `fiber`) sont nettes, contrastées et homogènes.

### Scène 3 — Intérieur Cabane de la Clairière (`08_clearing_cabin.png`)
- **AVANT** : Intérieur quasi vide (tonneaux + coffre seulement).
- **APRÈS** : Intérieur chaleureux meublé avec bibliothèque garnie de livres colorés, table en chêne avec tasse et parchemin, chaise sculptée, tapis tissé cramoisi et or au centre, coffre doré, tonneau, lanterne et murs à colombages + lambris.
- **Correctif QA itératif appliqué** : Lors de la 1re passe V2, la bibliothèque `(2, 1.35)` était partiellement masquée sous le HUD haut-gauche → recentrée en `(4, 1.35)` sur le mur nord puis re-vérifiée 100 % dégagée en Chrome live.

### Scène 4 — Place du Village (`03_village_hub.png`)
- **AVANT** : Choc artistique sévère entre `well.png` (bruité IA), `merchant_stall.png` (boîte MS Paint) et les arbres ; espace central vide.
- **APRÈS** : Puits en maçonnerie nette (arche 100 % transparente, 0 pixel blanc), étal de Lyra à auvent rayé ombré + fioles/herbes/bourse d'or, feu de camp chaleureux sur la place, Lyra la Marchande (béret cramoisi à plume) et Guide 100 % harmonisés.
- **Correctif QA itératif appliqué** : Caisse `village_market_crate` déplacée de `(12.6, 5.0)` à `(16.0, 5.2)` pour supprimer le chevauchement avec la canopée du pin voisin.

### Scène 5 — Forge de Borin (`04_village_forge.png`)
- **AVANT** : Forge en aplats rectangulaires plats ; `npc_blacksmith.png` (Borin) au visage fondu ; arbres criblés de taches blanches.
- **APRÈS** : Forge en maçonnerie et ardoises texturées avec foyer rougeoyant, étincelles, enclume sur billot, tonneau de trempe, épée et pinces suspendues ; Borin reconnaissable immédiatement avec tablier de cuir, barbe et marteau de forgeron ; pins et chênes impeccables.

### Scène 6 — Terres Sauvages & Portail du Sanctuaire (`05_village_dungeon_portal.png`)
- **AVANT** : Entrée de donjon en bloc gris plat avec 2 ovales cyan ; **bug de chevauchement réel** : le texte `"Zone Sauvage ! [Clic / Espace] Attaquer"` écrasait les emplacements rapides `OUT / ARM / [H]` !
- **APRÈS** : Monolithe runique moussu avec lianes, clé de voûte gravée, escaliers et braseros arcaniques ; **chevauchement HUD 100 % éliminé** (texte déplacé sur le sentier sud `(29.5, 17.6)`).

### Scène 7 — Donjon Sanctuaire Ancien (`06_ancient_sanctuary.png`)
- **AVANT** : Sol en quadrillage uniforme monotone ; cristal posé sur un **socle de terre marron isométrique** ; filons de cuivre ressemblant à des galettes brunes ; autel plat ; slimes cubiques.
- **APRÈS** : Dalles variées (propres, fissurées, moussues, runiques) cassant totalement l'effet grille ; cristaux facettés cyan **sans aucun socle de terre** ; rochers de cuivre sculptés à veines orangées ; autel runique à cristal lévitant ; slimes émeraude brillants ; statues sentinelles et pilier en ruine moussu.

### Scène 8 — Combat Boss `Gardien des Lieux` (`07_battle_boss.png`)
- **AVANT** : Toya au crâne orange artificiel ; Boss présentant une poche grise piégée sous le bras gauche ; boîtes UI bleu web.
- **APRÈS** : Toya V2 de profil fidèle (cheveux châtains, écharpe safran, tunique émeraude) face au colossal Gardien des Lieux (ramures de chêne, épaulières moussues, cœur runique cyan brillant, zéro poche grise) sur l'arène ensoleillée `battle_bg.png`, encadré par le nouveau système UI bois sculpté & bronze doré.

---

## 3. Points d'Attention / Suites Recommandées
- **Manette physique réelle (USB/BT)** : Non testée sur matériel physique dans cette session (couverte par les tests automatisés `T4-02` et `test_iteration1_suite.js`).
- **Modularisation future** (`WorldScene.js`, `HUDScene.js`) : Maintenue au backlog P5 afin de ne risquer aucune régression pendant la refonte graphique.
- **Captures conservées pour comparaison** : disponibles dans le répertoire de session (`scratch/before/` et `scratch/after/`).
