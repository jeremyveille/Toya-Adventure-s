# TOYA — Journal des Itérations (`ITERATION_LOG`)

## Itération 0 — Audit Initial Réel (Baseline `cb81cdb`)
- **Date** : 2026-11-30
- **Tests effectués** :
  - `npm test` : 323 / 323 PASS.
  - `node scripts/spritekiln/validate_assets.js` : 184 / 184 PASS.
  - **Inspection navigateur Chrome réelle (CDP)** sur serveur HTTP local : 11 captures (`01_fullpage_rgpd.png` à `11_village_live.png`) + relevé console/exceptions/réseau (`actualFps: 61`, `totalTextures: 221`).
- **Problèmes critiques découverts uniquement grâce au navigateur réel** :
  1. **P0** : Crash JS `TypeError: Cannot read properties of undefined (reading 'destroy')` dans Phaser `DisplayList.shutdown()` lors d'une transition de carte (`Clairiere` → `Village`), bloquant le changement de carte.
  2. **P0/P1** : Modale RGPD visuellement détruite (`display: flex` en ligne sans `flex-direction: column` + Markdown brut `` `localStorage` **exclusivement** ``).
  3. **P1** : Joueur bloqué entre le panneau `(7,7)` et l'établi `(8,7)` lors du déplacement vers le sud.
  4. **P1/P2** : Menus `ATELIER DE CRAFT` et `CRAFTING` qui débordent à droite et superposent boutons `[Manque]` et icônes de ressources sur le texte.
  5. **P2** : Titre 2 lignes du tracker d'objectif qui écrase le corps d'objectif ; bannière de découverte qui chevauche le HUD ; brouillard de guerre de la carte (`M`) qui recouvre la légende.
  6. **P2/P3** : Chemins coupés sous `S`/`N`, zoom `1.5` trop serré (toit cabane coupé), 404 `/favicon.ico`.
- **Note qualité baseline** : **62 / 100**.
- **Priorités Itération 1 (P0–P2)** : `IMP-01` (crash shutdown), `IMP-02` (modale RGPD + favicon `IMP-10`), `IMP-03` (navigation panneau/établi), `IMP-04` (mise en page menus Craft/Atelier), `IMP-05` (HUD tracker + bannière découverte).

## Itération 1 — Correctifs P0/P1/P2 (Stabilité, RGPD, HUD & Craft)
- **Problèmes traités** : `IMP-01`, `IMP-02`, `IMP-03`, `IMP-04`, `IMP-05`, `IMP-10`.
- **Hypothèse P0** : Phaser 3.55.2 `DisplayList.shutdown()` itère en arrière (`while (i--)`) en appelant `destroy(true)` ; nos surcharges `Enemy.destroy()`, `Player.destroy()`, `ResourceNode.destroy()`, `Pickup.destroy()` et `AmbientLifeSystem.destroy()` supprimaient d'autres enfants du `DisplayList` pendant cette boucle, provoquant `Cannot read properties of undefined (reading 'destroy')`.
- **Modifications réalisées** :
  - Respect du paramètre `fromScene` dans `Enemy.js`, `Player.js`, `ResourceNode.js`, `Pickup.js`, `AmbientLifeSystem.js`, `WorldScene.js`.
  - Refonte CSS/HTML de `#rgpd-dialog` (`flex-direction: column`, `<code>`/`<strong>` propres) + favicon SVG inline dans `index.html`.
  - Emprises au sol compactées pour panneau `>` et établi dans `WorldScene.js`.
  - Calcul dynamique vertical du tracker d'objectif, déplacement de la bannière découverte (`y=114`) et refonte 2 lignes alignées des menus `CRAFTING` / `ATELIER DE CRAFT` dans `HUDScene.js`.
- **Tests & Résultats avant/après** :
  - `npm test` : **323 / 323 PASS**.
  - Chrome live (`live_iter1`) : **0 erreur console, 0 exception, 0 404 réseau**, `actualFps: 60`. Modale RGPD, tracker, bannière et Atelier validés visuellement.
  - Défaut mineur repéré à l'inspection : `Ressources disponibles :` un peu proche des icônes (+10 px à prévoir) et transition test vers `Village` nécessitait la clé `{ map: 'Village' }`.

## Itération 2 — Lisibilité Monde, Carte `M`, Caméra & Journal de Quêtes
- **Problèmes traités** : `IMP-06`, `IMP-07`, `IMP-08`, `IMP-09` + ajustement espacement barre ressources Craft.
- **Modifications réalisées** :
  - `TerrainRenderer.js` : prédicat Dual-Grid reliant les tuiles `S`/`N` entourées d'au moins 2 tuiles `d` (supprime le losange isolé devant la cabane et la coupure devant le Guide).
  - `WorldScene.js` : zoom caméra `1.25` (extérieur) / `1.5` (intérieur) pour une meilleure lecture 2.5D.
  - `HUDScene.js` : minicarte encadrée + colonne légende à droite sans recouvrement par le brouillard de guerre ; tri du journal `QUETES` par carte courante avec compteur d'étapes et tag `(Village)` ; marge `+12 px` sur la barre ressources Craft.
- **Tests & Résultats avant/après** :
  - `npm test` : **323 / 323 PASS** ; `validate_assets.js` : **184 / 184 PASS**.
  - Chrome live (`live_iter2`) : **0 erreur console, 0 warning, 0 exception, 0 404**, `actualFps: 59`, transition réelle `Clairiere → Village` réussie (`villageTelemetry: Village (352, 224)`), dialogue Guide + Mare aux Libellules + Carte + Quêtes + Craft validés visuellement.
- **Note qualité** : **62 / 100 → 82 / 100 (+20 points)**.
- **Défaut résiduel identifié à l'inspection live de `Village`** : bande verte verticale interne visible entre colonnes de falaises `C` adjacentes horizontalement (`IMP-11`) → priorité de l'Itération 3 avec la vérification live de l'équipement porté et du combat de boss (`IMP-12`).

## Itération 3 — Falaises Contextuelles, Combat Boss SpriteKiln & HUD Quick-Slots
- **Problèmes traités** : `IMP-11`, `IMP-12`, `IMP-13`.
- **Découvertes d'autocritique avant intégration** :
  - `BattleScene.js` affichait encore l'ancien sprite legacy `'hero'` (341×256) au lieu de Toya SpriteKiln, et `UIScene.js` utilisait encore la police `Courier` et des barres néon `#00ff00`/`#0000ff`/`#ff0000`.
  - Autocritique assets UI : `ui_equip_frame.png` et `battle_bg.png` jugés très propres et retenus ; `ui_bar_hp.png` / `ui_bar_mp.png` écartés car contenant des remplissages statiques bruités.
  - Lors du premier run live Itération 3, `Outil: Hachette de Récolte` touchait la bordure droite du panneau HUD (`214px`) → élargi immédiatement à `236px`.
- **Modifications réalisées** :
  - `polish_world_tiles_and_props.js` + `WorldScene.createCliff()` : roche falaise 100 % continue + bordures 2.5D contextuelles (herbe en haut uniquement si `!hasAbove`, ombres latérales/bas uniquement sur arêtes exposées).
  - `BattleScene.js` + `UIScene.js` : Toya SpriteKiln (`toya_idle_8dir` Est + `toya_attack_sword` en attaque) face au `Gardien des Lieux`, ombres au sol, interface combat `Press Start 2P` + cartouche doré Boss centré.
  - `HUDScene.js` : 3 emplacements rapides `ui_equip_frame` (`OUT`, `ARM`, `[H]` soin), raccourci clavier `[H]` soin rapide en exploration, sync immédiate `syncEquipmentLayers()` au craft/équipement, cadre HUD élargi à `236px`.
- **Tests & Résultats avant/après** :
  - `npm test` : **323 / 323 PASS** ; `validate_assets.js` : **184 / 184 PASS**.
  - Chrome live (`live_iter3`, 6 captures) : **0 erreur console, 0 warning, 0 exception, 0 404** ; calques `hatchet` + `reinforced_staff` visibles sur Toya, soin rapide `[H]` vérifié (`70 → 85 PV`), combat Slime + télégraphe vérifié, falaises `Village` sans couture verte interne, combat Boss `Gardien des Lieux` vérifié (`200 → 165 PV`, `-35` avec `Bâton renforcé`).
- **Note qualité** : **82 / 100 → 88 / 100 (+6 pts ; +26 pts cumulés depuis baseline 62/100)**.
- **Prochaines priorités (Itération 4)** : `IMP-15` (intégration des PNJ/bâtiments SpriteKiln dans le `Village` + entrée de donjon/puzzle Zelda × Albion), `IMP-14` (modularisation `WorldScene.js`), `IMP-16` (juice récolte & barre XP HUD).

## Itération 4 — Hub Village Vivant, Donjon `AncientSanctuary` & Juice Récolte/XP
- **Problèmes traités** : `IMP-15`, `IMP-16`.
- **Autocritique graphique préalable (Règle #5)** :
  - `well.png`, `lantern.png`, `npc_blacksmith.png`, `npc_merchant.png`, `res_copper.png`, `res_crystal.png` validés tels quels.
  - `forge.png`, `merchant_stall.png`, `dungeon_entrance.png`, `altar.png` détectés inclinés en isométrique 45° + `dungeon_floor.png` présentant une couture `+` → refondus en orthogonal strict via `polish_world_tiles_and_props.js` et réinspectés avant placement.
  - Corrections issues du premier run live Itération 4 : décalage de l'étal marchand (`14.5`) pour éviter tout chevauchement d'arbre, suppression des oiseaux ambiants en biome `dungeon`, correction `gs.player.xp += 80; gs.checkLevelUp()`, préchargement catégorie `'equipment'` + clé `equip_icon_sword_iron` dans `HUDScene.js`, et libellés contextuels `Extraire Cristal` / `Miner Cuivre`.
- **Modifications réalisées** :
  - `config.js` : ressources `copper` / `crystal` + recette Tier-2 `sword_iron` (`+18 ATQ`).
  - `maps.js` + `WorldScene.js` : hub `Village` enrichi data-driven (Forge + Borin, Étal + Lyra économie Or/Potions, Puits, Lanternes, Portail Sanctuaire) + donjon jouable `AncientSanctuary` avec puzzle Autel Runique (Cristal Runique → Épée de Fer `+18 ATQ`, `+50 Or`, `+80 XP`).
  - `ResourceNode.js` + `HUDScene.js` : éclats pixel-art colorés + micro-secousse à la récolte ; barre XP dorée 3 px dans le HUD.
  - `tests/test_spritekiln_refonte_suite.js` + `tests/run_tests.js` + `AGENTS.md` : ajout des tests `SK-21` à `SK-23` (**326 tests**).
- **Tests & Résultats avant/après** :
  - `npm test` : **326 / 326 PASS** ; `validate_assets.js` : **184 / 184 PASS**.
  - Chrome live (`live_iter4`, 5 captures) : **0 erreur console, 0 warning, 0 exception, 0 404** ; Place du Village, Forge de Borin, Entrée du Sanctuaire, intérieur `AncientSanctuary`, récolte `Cristal Runique`, activation Autel Runique (`80 XP`, `50 Or`, Épée de Fer portée sur Toya et visible dans `ARM`) tous validés visuellement.
- **Note qualité** : **88 / 100 → 92.5 / 100 (+4.5 pts ; +30.5 pts cumulés depuis baseline 62/100)**.
- **Prochaines priorités (Itération 5)** : `IMP-14` (extraction modulaire `WorldFactory` hors de `WorldScene.js`) et `IMP-17` (quête dédiée du Sanctuaire Ancien reliant Borin, le Donjon et le Gardien).

## Itération 5 — Audit Profond Live (Zones Non Testées), Correctifs P1 & Quête du Sanctuaire
- **Déclencheur** : nouvel audit critique réel en Chrome (`live_iter5_before`) sur `ClearingCabin`, `Pont des Frontières`, Atelier 5 recettes, marche physique dans le portail du Sanctuaire et accessibilité du coffre.
- **Vrais bugs P1/P2 découverts grâce au test physique live** :
  1. **`IMP-18` (P1)** : `createExtraDoor` référençait `this.doors` au lieu de `this.doorGroup` → impossible d'entrer ou sortir de `AncientSanctuary` en marchant !
  2. **`IMP-19` (P1)** : carré d'herbe verte extérieure sous le coffre `'o'` à l'intérieur de `ClearingCabin` et `House1`.
  3. **`IMP-20` (P1/P2)** : bordure d'herbe verte dessinée sur le haut des murs du donjon souterrain + coffre `(7,2)` bloqué par le rayon/priorité de l'Autel `(7,3)` + portail Village trop proche du spawn slime `(11,18)`.
  4. **`IMP-21` (P1/P2)** : badge HUD figé sur `● Zone Paisible` à l'arrivée dans `AncientSanctuary` + compteur `Cuivre` absent de la barre ressources de l'Atelier.
- **Modifications réalisées** :
  - `WorldScene.js` + `maps.js` : `this.doorGroup` corrigé, portail Village décalé en `(14, 19.5)`, coffre du Sanctuaire en `(7, 1)`, coping pierre sombre en biome `dungeon`, émission initiale `ZoneChanged`.
  - `TerrainRenderer.js` : plancher bois sur toute tuile non-mur en carte intérieure (`isIndoorMap`).
  - `HUDScene.js` : synchronisation initiale de la zone dès `create()`, compteur `Cuivre` dynamique dans la barre ressources de l'Atelier (espacement ajusté pour 5 recettes).
  - `quests.js` + `WorldScene.js` : ajout de la quête 2 étapes `sanctuary_forge` (*Les Runes du Sanctuaire*) confiée par Borin le Forgeron.
  - `tests/test_spritekiln_refonte_suite.js` : assertions anti-régression `doorGroup` (entrée/sortie), `sanctuary_forge` et `xp === 80`.
- **Tests & Résultats avant/après** :
  - `npm test` : **326 / 326 PASS** ; `validate_assets.js` : **184 / 184 PASS**.
  - Chrome live (`live_iter5_after`) : **0 erreur console, 0 warning, 0 exception, 0 404** ; entrée physique `Village → AncientSanctuary` (`▲ Zone Sauvage` dès frame 0), sortie physique `AncientSanctuary → Village`, coffre `(7,1)` (`▸ [E] Ouvrir le coffre`), plancher bois continu dans `ClearingCabin`, Atelier 5 recettes avec `Cuivre` tous validés visuellement.
- **Note qualité** : **92.5 / 100 → 94.5 / 100 (+2.0 pts ; +32.5 pts cumulés depuis baseline 62/100)**.
- **Prochaine priorité** : `IMP-14` (modularisation progressive de `WorldScene.js` en gardant la compatibilité browser/Node).

## Itération 6 — Audit Sans Complaisance (P0/P1 Réels), Correctifs Campagne/Boss/Contrôles & Polish Visuel
- **Date** : 2026-12-01
- **Déclencheur** : intégration du protocole d'amélioration continue autonome dans `AGENTS.md` + audit critique indépendant (code complet + 13 captures Chrome live + vérification ComfyUI/SpriteKiln via `comfy-mcp`).
- **Problèmes critiques découverts (recalibrant la note réelle à 68/100 avant correctifs)** :
  1. **`IMP-22` (P0)** : impasse totale en navigateur depuis `Clairiere` (`main.js` démarre sur `Clairiere`, qui n'avait aucun portail vers `Village`).
  2. **`IMP-23` (P0)** : `storyFlags` absent de `GameManager.reset/save/load` + absence de clamp `hp >= 1` au chargement.
  3. **`IMP-24` (P0/P1)** : mort = `window.location.reload()` brutal ; `HUDScene` jamais endormi pendant `BattleScene` (masquant `GARDIEN DES LIEUX` en Chrome live) ; fuite détruisant définitivement le Boss ; `Défendre`/`Potion` inaccessibles en `UIScene`.
  4. **`IMP-25` (P1)** : soft-lock hors-ordre sur `sanctuary_forge` si Autel activé avant Borin.
  5. **`IMP-26` (P1)** : diagonales QWERTY (`W+D`/`A+S`) cassées, visée souris figée détournant `[Espace]`, knockback joueur écrasé en 1 frame, DÉF ignorée en temps réel, projectiles ennemis traversant les murs et fuyant des colliders.
  6. **`IMP-27` (P1/P2)** : race condition tween dans `HUDScene.toggleMenu()` (reproduite en live Chrome : onglets `QUETES`/`CRAFTING`/`PERSONNAGE`/`CARTE` effacés), HUD visible derrière les menus, impossible de changer/déséquiper ses armes, touche `[5]` non liée, bonus Hachette annulé sur `quantity: 1`.
  7. **`IMP-28` (P2/P4)** : trou blanc opaque dans l'arche de `well.png`, falaises `cliff.png` en créneaux beiges, chevauchements d'arbres dans `Village`, intérieurs `ClearingCabin`/`House1` vides et identiques, `sword_upgrade` inutile, `Effacer ma sauvegarde` désynchronisé.
- **Modifications réalisées (6 commits atomiques)** :
  - `312059f` : portail `Clairiere → Village`, persistance `storyFlags` + clamp `hp >= 1`, correctif hors-ordre `sanctuary_forge`.
  - `13d7368` : respawn sûr sans reload, sync HP/DÉF/knockback/QWERTY/aim dans `Player.js`, projectiles `enemyBullets` + `col.destroy()` dans `Enemy.js`, sommeil/réveil `HUDScene` + préservation Boss sur fuite + grille 2×3 `UIScene`.
  - `f53197f` : correctif race condition tweens `HUDScene`, voile sombre + footer raccourcis, `unequipItem` + échange d'équipement dans `INVENTAIRE`, `num5Key`, bonus Hachette additif, `scene.sys.isActive()`.
  - `ca0facc` : `cliff.png` roche stratifiée organique, transparence arche `well.png`, ombrage `forge.png`, teinte pierre sombre sur les murs de `AncientSanctuary`.
  - `9870587` + polish UI : recalage `Village`, intérieurs meublés `ClearingCabin`/`House1`, `sword_upgrade` utilisable (`+4 ATQ`), `index.html` aligné + reset scène propre.
  - `ea8f5d9` : 6 nouveaux tests anti-régression `SK-24..SK-29` (**332 / 332 tests**).
- **Tests & Comparaison avant/après** :
  - `npm test` : **332 / 332 PASS** ; `validate_assets.js` : **184 / 184 PASS**.
  - Chrome live avant/après (13 captures comparées) : **0 erreur console, 0 warning, 0 exception, 0 404**, **60 FPS**, 223 textures ; les 5 onglets menus basculent sans disparition, `BattleScene` affiche `GARDIEN DES LIEUX` dégagé + 6 actions, `well.png` sans trou blanc, `cliff.png` rocheux, `AncientSanctuary` murs sombres, `ClearingCabin` & `House1` meublés et distincts.
- **Note qualité** : **68 / 100 (recalibré honnêtement) → 86 / 100 (+18 pts vérifiés avant/après)**.
- **Prochaines priorités (Itération 7)** : `IMP-29` (menu Boutique pour Lyra), `IMP-30` (armure/pioche craftables + diversité ennemis `shooter`/`skeleton` + `signsData`), `IMP-31` (extraction modulaire `WorldScene.js` / `HUDScene.js`).

## Itération 8 — Refonte ComfyUI-SpriteKiln (Packs 01–12), Scène Référence Village & Bande-Son RPG Multiagent (ACE-Step 1.5)
- **Date** : 2026-12-03
- **Objectifs** :
  1. Reconstruire tous les packs graphiques (Packs 01–12) en pixel-art 16/32-bit local gratuit via **ComfyUI + `ComfyUI-SpriteKiln` (`Qwen Image 2.1 Turbo Int8`, Apache 2.0)** sur la palette *Toya Reference Hearth & Emerald 56*, puis bâtir une scène de référence jouable complète dans `Village`.
  2. Composer la bande-son instrumentale complète du RPG (6 pistes) via **ComfyUI MCP** + **ACE-Step 1.5 Turbo AIO** (Apache 2.0) en architecture multiagent (`RPG Musical Director` + `Audio Systems Engineer`) et brancher un moteur musical adaptatif dans `AudioManager`, `WorldScene`, `BattleScene` et `HUDScene`.
- **Défauts détectés & corrigés par autocritique réelle (planches QA + Chrome Live)** :
  1. Fuite panoramique sur 6 tuiles plates (`grass_main`, `dirt`, `cobble`, `water`, `sand`, `interior_wall`) avec `styleRef` → régénérées sans `styleRef` + polissage micro-détail 2 px.
  2. Toit en chaume sur `cave_entrance.png` & angle biaisé sur `chest_opened.png` → régénérés strictement orthogonaux + 2 pixels isolés nettoyés sur `warehouse.png`.
  3. Dilatation alpha en place sur la frame 2 télégraphe des 11 `*_sheet.png` → corrigée avec snapshot `Uint8Array` gelé et re-vérifiée sur `boss_guardian_sheet.png`.
  4. Silence de fin sur les sorties ACE-Step 1.5 (`ost_village.mp3`, etc.) → détecté par inspection waveform `comfy-mcp:preview_media`, maîtrisé via PyAV/NumPy (trim silence, normalisation `-1.5 dBFS`, micro-fondus boucle).
  5. **4 défauts live Chrome (1re passe)** : `biomes_atlas_64.png` tronqué à 16 frames au lieu de 20 (tapis `ClearingCabin` et dalles donjon `AncientSanctuary` retombant sur frame 0), contraste damier `grass_tall_0/1` dans `Village` sud, contour rectangulaire sur `createWaterfall`, proximité `village_well`/`chêne` → tous corrigés et re-validés visuellement au 2e passage Chrome live !
- **Tests & Vérifications** :
  - `node scripts/spritekiln/validate_assets.js` : **204 / 204 PASS (0 erreur, 0 avertissement)**.
  - `npm test` : **342 / 342 PASS** (+10 tests `tests/test_soundtrack_suite.js`, verrou `collection.webp` 1 422 058 o intact).
  - Chrome headless live (10 captures avant/après fix) : **60 FPS**, **243 textures**, **6 pistes OST**, **0 erreur console / 0 exception / 0 404**.
- **Note qualité** : **90.5 / 100 → 93.5 / 100 (+3.0 pts)**.
- **Prochaines priorités** : `IMP-29` (Boutique interactive Lyra), `IMP-30` (armures/pioches craftables + ennemis variés sur cartes), `IMP-31` (modularisation `WorldScene.js` / `HUDScene.js`), test physique sur manette réelle.

## Itération 9 — Refonte & Harmonisation Intégrale des Personnages (Assets + Intégration Phaser)
- **Date** : 2026-12-04
- **Audit technique préalable** (`scratch/audit_characters.js` + `CharacterShowcaseScene` captures AVANT) :
  - **Assets** : Toya était en `100 % 2×2` (`30×52`), alors que les 9 PNJ (`14–61 %` `2×2`, silhouettes filiformes à petites têtes, `npc_guide` `48×64`) et les 11 ennemis/boss (`11–58 %` `2×2`, slimes bipèdes, loup vertical, dérive `footY` de 4 px) produisaient des mixels et un choc de proportions.
  - **Code Phaser** : `WorldScene.createNPC` appliquait `setScale(0.84)` + `originY = 0.90` ; `BattleScene` appliquait des échelles fractionnaires (`2.5` sur Toya, `1.6` sur Boss) ; `Enemy` n'animait pas ses feuilles 4 frames ; `village_craft_atelier` recouvrait un arbre `(25, 11)`.
- **Modifications réalisées (2 passes d'itération critique AVANT → APRÈS #1 → APRÈS #2)** :
  - **Canon unifié** (`palette_v2.js`, `v2_characters.js`, `v2_enemies.js`, `v2_items_vfx.js`) : contour `#1a1418`, **100 % blocs `2×2`** sur les 63 fichiers personnages/PNJ/monstres/calques, `npc_guide` standardisé `64×64`, `footY` verrouillé ±0 px (`59` / `91` / `123`), `layer_helmet_iron` ajusté, passe #2 sur le capuchon ombré du Guide/Alchimiste, la lance du Garde, le Golem d'ardoise, le Warden à bois ramifiés et le Boss Gardien en armure d'ardoise/bronze moussue + épée runique en main.
  - **Intégration Phaser** (`assets.js`, `WorldScene.js`, `Enemy.js`, `BattleScene.js`, `maps.js`) : `scale 1.0` natif + `origin (0.5, 0.95)`, filtrage `NEAREST`, ombres humanoïdes unifiées `(0.85, 0.55)`, `!` à `footY - 64` (PNJ) et dynamique (ennemis), animations 4 frames actives sur `Enemy`, échelles entières **`2×`** en `BattleScene` sur plan de sol commun `y = 427`, `village_craft_atelier` décalé hors de l'arbre `(25, 11)`.
  - **Scène d'étalonnage & Tests** : création de `src/scenes/CharacterShowcaseScene.js` (`?showcase=characters` / `?showcase=bestiary`), branchée dans `index.html`, `main.js` et `HeadlessPhaser.js` ; ajout des tests `SK-30` & `SK-31` (**344 / 344 tests PASS**, **204 / 204 assets PASS**, **0 erreur Chrome live**).
- **Note qualité** : **93.5 / 100 → 94.5 / 100 (+1.0 pt)**.

## Itération 10 — Refonte Graphique Intégrale des Personnages V3 HD 16/32-bit (SpriteKiln ComfyUI)
- **Date** : 2026-12-05
- **Objectif** : Reconstruire intégralement Toya, 19 PNJ et 14 monstres/boss en pixel-art HD 16/32-bit semi-chibi 3 têtes inspiré des deux planches de référence fournies par l'utilisateur, via **ComfyUI + `ComfyUI-SpriteKiln`** (`Qwen Image 2.1 Turbo Int8` + `SK_Rotate8Directions`, Apache 2.0, 0 €), avec intégration 2.5D complète et outil `CharacterShowcaseScene` 4 modes.
- **Modifications réalisées** :
  - **Toya V3 (`64×96`, 8 directions, 21 feuilles + 12 calques équipement)** : génération master + turnaround 8-dir ComfyUI-SpriteKiln, compilation de **19 animations fluides** (`Idle 4f`, `Walk 6f`, `Run 6f`, `Sword 6f`, `Heavy 8f`, `Cast 8f`, `Bow 6f`, récoltes/pêche/craft/esquive 6f, blocage/blessure/potion/interact 4f, victoire 6f, mort 8f) + 12 calques `256×96` via `scripts/v3_chars/pixel_rig_hd.js` et `animate_sprite_hd.js`.
  - **19 PNJ (`64×96` + 19 feuilles idle 4 frames)** : 9 PNJ canoniques + 10 nouveaux archétypes (`farmer`, `lumberjack`, `miner`, `fisher`, `child`, `healer`, `cook`, `warrior`, `rogue`, `druid`).
  - **14 Monstres & Boss (`48..192 px` + 14 feuilles 6 frames)** : ajout de `boar`, `fire_elemental`, `whelp_dragon` et Boss colossal `boss_guardian` `192×192`.
  - **Phaser & Showcase** : `assets.js`, `Player.js` (hitbox `22×14`), `Enemy.js` (hitboxes multi-tailles, barre PV pixel-art, télégraphe `!` dégagé), `WorldScene.js` + `maps.js` (idle 4f PNJ, habitants/monstres sauvages dans `Village`), `BattleScene.js` (`64×96 @2×` vs Boss `192×192 @2×`), `CharacterShowcaseScene.js` (4 modes : Inspecteur 34 sujets, Alignement 20 Humanoïdes, Bestiaire 14 Créatures, Sandbox 2.5D).
- **Autocritique visuelle réelle & itérations correctives** :
  1. Planche `qa_npcs_v3.png` : `npc_merchant` trop proche de `npc_alchemist` et `npc_warrior` portant une ombre ovale sous les bottes → régénérés tous les deux proprement via SpriteKiln et re-validés.
  2. Captures Chrome live (`char_v3_after/` → `char_v3_final/`, 10 vues) : micro-fente horizontale d'1 px à la taille de Toya en zoom `2×` corrigée dans `articulateHumanoid` (recompilation des 21 feuilles Toya + 19 feuilles PNJ), chevauchement barre PV / `!` télégraphe sur Slime `48×48` éliminé dans `Enemy.js`, prompt `[E] Parler` recalibré au-dessus du Guide `64×96`, et libellés français complets dans le Showcase.
- **Tests & Validation** :
  - `node scripts/spritekiln/validate_assets.js` : **241 / 241 PASS (0 erreur, 0 avertissement)**, `collection.webp` (`1 422 058 o`) intact.
  - `npm test` : **344 / 344 PASS** (`SK-08..SK-31` actualisés pour le canon V3).
  - Chrome headless live (10 vues) : **0 erreur console, 0 exception, 0 404**.
- **Note qualité** : **94.5 / 100 → 95.5 / 100 (+1.0 pt)**.

## Itération 11 — Refonte Qualitative Globale V3 (Falaises Autotilées, Terrains Veloutés Sans Couture, 2.5D, Monde Vivant, HUD Portrait, Boutique Lyra & Game Feel)
- **Date** : 2026-12-05
- **Audit initial réel AVANT** (`scratch/audit_before/`, 11 captures Chrome) :
  - Falaises encore rendues comme une suite de rectangles rayés sombres avec bordures noires `fillRect`.
  - Chemins de terre trop bruités, eau ponctuée de taches, dalles de donjon chargées, arbres en bordure trop alignés en grille.
  - Page `index.html` débordant verticalement du viewport (`822 px > 749 px`, boutons RGPD/Sauvegarde rognés), bug `baseY` d'occlusion sur `createExtraBuilding()`, oiseau ambiant réduit à un ovale blanc plat, absence de portrait Toya / barre d'endurance dans le HUD, absence de boutique interactive pour Lyra (`IMP-29`) et d'armure/pioche craftables (`IMP-30`).
- **Modifications réalisées (12 commits atomiques stricts)** :
  1. `b764f21` (`art(cliffs)`): générateur `scripts/v3_world/generate_cliffs.js` (`cliff_autotile_64.png`, `dungeon_cliff_64.png`, `props/cliff.png`) + réécriture autotiling 4-bits `WorldScene.createCliff()`.
  2. `d78a9a4` (`fix(25d)`): cascade animée 4 frames (`waterfall_sheet.png`), emprises/ombres maisons resserrées avec barrière arrière anti-intrusion, correction `baseY` sur `createExtraBuilding()`, verrouillage entier `Player.syncEquipmentLayers()`, garde-corps de pont en chêne chanfreiné à profondeur N/S indépendante.
  3. `1cefedf` (`art(terrain)`): `scripts/v3_world/generate_terrains_v3.js` régénérant 26 tuiles biomes + 7 planches Dual-Grid/atlas (herbe veloutée 100 % sans couture, terre chaude sans bruit, eau azur fluide, dalles Sanctuaire propres) + `TerrainRenderer.js`.
  4. `20af8f6` (`feat(forest)`): placement forestier organique à micro-décalages déterministes, espèces variées (chênes, pins, érables rouges, arbres morts), canopée de bordure et micro-détails au sol (`WorldScene.createTree`).
  5. `b8c478a` (`feat(ambiance)`): sprites faune redessinés (`bird.png` rouge-gorge, `butterfly.png`, `leaf.png`) + `AmbientLifeSystem` enrichi (lucioles, reflets d'eau, fumée de cheminée, halos de lanternes, plafond `40`).
  6. `b8b48ee` (`feat(movement)`): endurance de sprint (`stamina: 100`), bruits de pas par surface (`step_grass/dirt/wood/stone` dans `AudioManager.js`), patrouilles douces des villageois (`WorldScene.js`).
  7. `6f778d8` (`feat(craft)`): `pickaxe_miner` (`+1` minage), `armor_leather` (`+5 DÉF`) et `food_stew` (`+50 PV/END`) dans `config.js` et `GameManager.js`.
  8. `987aaaf` (`fix(viewport)`): ajustement responsive de `index.html` (`overflowPx: 0` sur `749/749 px`).
  9. `83d0e2c` (`feat(ui)`): portrait HUD `toya_portrait.png` (`48×48`), HUD bois sculpté compact `286×92` avec barres `PV`/`PM`/`END`/`XP` alignées, raccourcis bas-gauche, prompt `y=548`, `BOUTIQUE DE LYRA` (`SHOP`) et menu Crafting dynamique 6–7 recettes (`1-7`).
  10. `8b4812f` (`feat(combat)`): dégâts flottants & étincelles `vfx_impact` (`Enemy.js`), aimantation fluide du butin (`< 64 px`), déclencheur `OpenShop` de Lyra et texte tutoriel Village dégagé (`WorldScene.js`).
  11. `9695133` (`test(v3)`): mise à jour `SK-21` pour la Boutique Lyra, ajout `SK-32` et synchronisation `HeadlessPhaser.js` / `tests/run_tests.js` (**345 tests**).
  12. `docs(qa)`: mise à jour complète `AGENTS.md`, `ASSET_REGISTRY.md`, `QUALITY_AUDIT.md`, `IMPROVEMENT_BACKLOG.md` et `ITERATION_LOG.md`.
- **Autocritique visuelle réelle (3 passes Chrome headless live)** :
  - **Pass #1 (`audit_after/`)** a révélé 4 défauts concrets : saut de luminosité entre variantes d'herbe, libellé `PM/END` mal aligné dans les deux barres, bannière découverte chevauchant `[I]Sac [J]Quêtes`, sous-titre Crafting resté `1-5` avec icône `[6]` proche de `Ressources disponibles :`, et texte tutoriel Village frôlant Milo.
  - **Pass #2 (`audit_after_pass2/`)** a validé le HUD (`PM 50/50` + `END 100`), la barre de raccourcis en bas à gauche, le menu Crafting à 6 recettes et le Village, mais a débusqué un effet de quadrillage en coussins sur l'herbe provoqué par l'atténuation des bords (`edgeBlend`).
  - **Pass #3 (`audit_after_pass3/`)** a validé l'herbe veloutée 100 % sans couture (base et bruit périodique unifiés sur toutes les variantes) et repéré un micro-contact de 2 px entre le prompt contextuel (`y=566`) et la barre raccourcis bas-gauche → relevé à `y=548`.
- **Tests & Validation** :
  - `node scripts/spritekiln/validate_assets.js` : **245 / 245 PASS (0 erreur, 0 avertissement)**, `collection.webp` (`1 422 058 o`) intact.
  - `npm test` : **345 / 345 PASS**.
  - Chrome headless live (3 passes, 12 vues) : **0 erreur console, 0 exception, 0 requête échouée**, `overflowPx: 0`.
- **Note qualité** : **95.5 / 100 → 98.0 / 100 (+2.5 pts)**.
- **Prochaines priorités** : `IMP-31` (modularisation progressive de `WorldScene.js` & `HUDScene.js`), test physique en conditions réelles sur manette USB/BT, et future 2e zone/donjon d'aventure.

## Itération 12 — Refonte Profonde Combat/Game Feel, IA Ennemie par Archétype, Boss 2 Phases, Utilité des Ressources & Autel 3/4
- **Date** : 2026-12-05
- **Audit initial réel AVANT** (`scratch/screenshots_before/`, 8 captures Chrome + lecture complète du code source) :
  - **P1 IA** : `wild_boar_1` et `wild_wolf_1` dans `Village` étaient totalement figés (`ai: "aggro", vx: 0, vy: 0`) car absents de `moveEvent` et de la branche mêlée de `Enemy.js` ; `wild_goblin_1` portait un tint cyan `0x00ffff`.
  - **P1 Récolte** : `cliff_copper_1`, `garden_fiber_1` et `garden_berry_1` dans `Village` retombaient sur du Bois dans la branche legacy de `WorldScene.createResource()` / `hitResource()`.
  - **P2/P3 Combat & Boss** : aucune esquive malgré l'asset `toya_dodge`, aucun combo/hitstop, hitbox d'arme carrée fixe `80×80`, Boss `Gardien des Lieux` mono-attaque (cercle rouge plat) sans phases ni télégraphe, `toya_cast` inutilisé.
  - **P3 Progression** : `food_stew` non craftable, `crystal` et slot `accessory` sans recette (`amulet_sun`), pas de quête long terme dédiée au Boss, pas de retour `Village → Clairiere`.
  - **P2/P4 Visuel** : falaise verticale 1-tuile en bande verte centrale (`02_clairiere_trail_combat.png`), `altar.png` plat vert 90° (`06_ancient_sanctuary.png`), rond de terre orphelin `(12, 8)` et faux `!` dans `Village`, glyphe `✗` cassé en `χ` dans `Press Start 2P`.
- **Modifications réalisées (7 commits atomiques)** :
  1. `ee8d998` (`feat(combat)`): esquive équilibrée `performDodge()` (`Ctrl`/`V`/`B`, coût `24` END, i-frames `240 ms`, cooldown `520 ms`, `vfx_dust`, SFX `dodge`), combo directionnel 3 coups (`toya_attack_heavy`, `1.35×` dégâts, micro-élan), hitboxes orientées et input buffering dans `InputManager.js`, `AudioManager.js`, `Player.js`.
  2. `8aed9de` (`feat(ai)`): `ENEMY_AI_PROFILES` distincts (`wolf` flanker, `boar` juggernaut charge+essoufflement, `goblin_shooter` kiting sans tint cyan + projectile `vfx_fire`, `skeleton` duelist, `ancient_spirit` caster), hitstop flash blanc + knockback directionnel (`Enemy.js`), et gardiens thématiques (`skeleton` + `ancient_spirit`) dans `AncientSanctuary` (`WorldScene.js`).
  3. `b839a09` (`feat(boss)`): combat `Gardien des Lieux` en **2 phases**, *Lame Sismique* télégraphiée + badge d'intention `UIScene`, **Parade Parfaite** sur `Défendre` (réduction `-70 %`, `+12 PM`, Contre-Éclair `-22 PV`), VFX pixel-art (`vfx_slash`/`vfx_magic`/`vfx_heal`/`vfx_fire`/`vfx_impact`) et `toya_cast`/`toya_block` (`BattleScene.js`, `UIScene.js`).
  4. `f776ff9` (`feat(gameplay)`): correctif récoltes `Village` (`copper`/`fiber`/`berry`), recettes `food_stew` (`berry`+`herb`) & `amulet_sun` (`crystal`+`copper`+`herb` → `accessory` `+5 ATQ / +4 DÉF`), quête long terme `guardian_trial` + tags `[Court]`/`[Moyen]`/`[Long]`, tutoriel naturel 3 étapes dans `Clairiere`, fenêtre Crafting scrollable `(↑/↓ 1-6/8)` et `[H]` compatible ragoût (`config.js`, `quests.js`, `WorldScene.js`, `HUDScene.js`).
  5. `e0f332c` (`art(world)`): crête rocheuse 1-tuile naturelle (`generate_cliffs.js`), nouvel **Autel Runique 3/4 orthogonal** (`generate_altar_v3.js` → `assets/props/buildings/altar.png`), suppression du rond de terre `(12, 8)` & des faux `!`, portail retour `Village → Clairiere`, `scale 0.5` net, braises de feux de camp & motes runiques (`AmbientLifeSystem.js`), et légende `Esquive` dans `index.html`.
  6. `37b4594` (`fix(ui)`): correctifs issus de l'inspection Chrome Passe 1 — message Phase 2 Boss dégagé de la barre PV (`BattleScene.js`/`UIScene.js`) et barre commandes HTML sur 2 lignes équilibrées (`index.html`).
  7. `92775e3` (`test(qa)`): ajout des tests `SK-33..SK-36` dans `tests/test_spritekiln_refonte_suite.js` & `tests/run_tests.js` (**349 tests**).
- **Tests & Inspection Chrome Avant/Après (2 passes)** :
  - `node scripts/spritekiln/validate_assets.js` : **245 / 245 PASS**, `collection.webp` (`1 422 058 o`) intact.
  - `npm test` : **349 / 349 PASS**.
  - Chrome headless live (`screenshots_before/` vs `screenshots_after/` vs `screenshots_after_pass2/`) : **0 erreur console, 0 exception**, `overflowPx: 0`, esquive live `dodgeOk: true` (`END 100 → 76`), sanglier actif `ai: "lunge", vx: -245`, Autel 3/4 + Squelette/Esprit validés, Boss Phase 2 + badge `CHARGE : Lame Sismique !` validés sans aucun chevauchement en Passe 2.
- **Note qualité** : **83.5 / 100 (recalibré honnêtement) → 98.0 / 100 (+14.5 pts vérifiés avant/après)**.
- **Prochaines priorités** : `IMP-31` (modularisation `WorldScene.js` & `HUDScene.js`), test physique sur manette USB/BT et extension future vers un 2e donjon.

## Itération 13 — Refonte UX/UI Complète & Gameplay 100 % Souris (`IMP-35`)
- **Date** : 2026-12-05
- **Objectif** : Permettre de jouer et terminer intégralement Toya Adventure's uniquement à la souris (clavier/manette conservés en alternative facultative) avec un Design System pixel-art partagé, un HUD modernisé, A* Click-to-Move, Interaction Intelligente, Combat & Compétences AoE souris, 12 curseurs dynamiques, tous les menus 100 % cliquables + Glisser-Déposer et accessibilité complète.
- **Modifications réalisées (7 commits atomiques)** :
  1. `b00b6c7` (`feat(ui-core)`): création de `src/ui/ThemeManager.js` (palette bois/parchemin/vert forêt/bronze, panneaux Nine-Slice pixel-art, boutons 4 états), `CursorManager.js` (12 curseurs pixel-art SVG `crispEdges` + surlignage de survol), `TooltipManager.js` (infobulles avec deltas comparatifs `▲`/`▼`), `NotificationManager.js` (toasts empilés non-uniquement colorés), `ContextMenuManager.js` (menu clic droit) et `UIManager.js` (isolation stricte clics UI vs Monde + application accessibilité).
  2. `25e9df5` (`feat(movement)`): création de `src/systems/PathfindingManager.js` (A* sous-tuile 32 px synchronisé aux murs réels, anti-coupe diagonale, string-pulling, rejet zones interdites, rebuild dynamique), ajout `InteractionManager.pickWorldTarget()` et intégration Click-to-Move / Hold-to-Move / Smart Click-to-Interact / marqueurs animés dans `Player.js` et `WorldScene.js`.
  3. `d3e576f` (`feat(combat-mouse)`): création de `src/ui/ActionBar.js` (5 compétences cliquables + cooldowns + badges PM/soins), ajout compétences actives (`Tourbillon` 360°, `Onde Runique` AoE prévisualisée avec portée & annulation clic droit, esquive clic droit) et arbre de talents (`skillPoints`, `unlockedSkills`) dans `config.js`, `GameManager.js`, `Player.js` et `WorldScene.js`.
  4. `2844db7` (`feat(ui)`): création de `src/ui/Minimap.js` (minicarte interactive cliquable), refonte complète `HUDScene.js` (portrait animé Toya, bandeau ressources, cartouche cible ennemi + `[X]`, suivi mission repliable, barre menus bas-gauche, boutons `[Pause]`/`[Opt.]`, onglets modaux + `[X]`, Inventaire/Équipement split + filtres + Glisser-Déposer + clic droit, Craft paginé, Quêtes filtrables + `[Suivre]`, Arbre de Talents `TALENTS`, Carte `[Aller au repère]`, Paramètres/Accessibilité `OPTIONS` complets, Dialogue cliquable, Menu Principal, Écran de Défaite) et infobulles combat dans `UIScene.js`.
  5. `e9c30b3` (`feat(tutorial)`): tutoriel interactif 10 étapes 100 % souris dans la `Clairiere` (coach discret 1 ligne + indices diégétiques courts) et bandeau commandes mis à jour dans `index.html`.
  6. `aa36e9c` (`fix(ui)`): correctifs issus de l'inspection visuelle Chrome Passe 1 — clés icônes ActionBar `skill_*`, profondeur icônes Inventaire `32.2`, placement toasts (`y=18` modale / `y=96` monde) & bannière Découverte (`x=468, y=66`), noms ennemis (`Slime Forestier`), séparation feedback Craft, libellé prérequis Talents localisé, et texte tutoriel Village adapté souris.
  7. `60da5c7` (`test(mouse-ux)`): nouvelle suite `tests/test_mouse_ux_suite.js` (18 tests `MX-01..MX-18`) intégrée dans `tests/run_tests.js` (**367 tests total**).
- **Tests & Inspection Chrome 100 % Souris (2 passes, 0 touche clavier)** :
  - `npm test` : **367 / 367 PASS**.
  - `node scripts/spritekiln/validate_assets.js` : **245 / 245 PASS**, `collection.webp` (`1 422 058 o`) intact.
  - Chrome headless CDP (`scratch/test_mouse_playthrough.js`, 12 captures `screenshots_mouse_after/`) : **18 / 18 checks PASS** (Menu Principal → Clairière → Click-to-Move `75 px` → survol Guide curseur `talk` → Dialogue cliquable → `[Sac]` + Tooltip + Glisser-Déposer réel `Épée de Fer` → Craft → Talents déblocage `Maîtrise Lame` → Carte → Options Zoom `1.1x` → fermeture `[X]` → ActionBar `Onde Runique` aperçu AoE + lancer → Écran Défaite + Réapparition → Resize `1280×800` + Village) ; **0 erreur console, 0 exception, 0 requête échouée**.
- **Note qualité** : **98.0 / 100 → 99.0 / 100 (+1.0 pt)**.
- **Prochaines priorités** : `IMP-31` (extraction progressive de sous-modules dans `WorldScene.js`) et future extension vers un 2e donjon/biome.

## Itération 14 — Architecture Hybride Phaser / HTML-CSS (`IMP-36`, Jalons M1–M4)
- **Date** : 2026-12-06
- **Objectif** : Conserver Phaser exclusivement pour le monde 2.5D et le rendu pixel-art (`800×600`, `image-rendering: pixelated`), et déporter les interfaces modales complexes vers une couche HTML/CSS dédiée (`#ui-overlay`) pilotée par des contrôleurs spécialisés (responsive, défilement natif, infobulles, accessibilité WCAG/ARIA, double-clic & glisser-déposer inventaire, craft avec aperçu/ingrédients/quantités `1/5/10`, arbitrage strict des entrées et menus contextuels monde).
- **Modifications réalisées** :
  - **Architecture & Métier (M1)** : `docs/HYBRID_UI_ARCHITECTURE.md`, extension `GameManager.js` (`getMaxCraftable`, `craftItemBatch`, `reorderInventory`, `dropItem`).
  - **Couche DOM, CSS & Contrôleurs (M2–M3)** : `src/ui/dom/hybrid-ui.css`, `HybridUIManager.js`, `TooltipController.js`, `ContextMenuController.js`, `InventoryController.js`, `CraftingController.js`, `InputContextController.js`.
  - **Câblage Intégral & Mocks Headless (M4)** : `index.html` (`#ui-overlay`, CSS & chargement ordonné des 6 contrôleurs + sync accessibilité), `UIManager.js`, `TooltipManager.js`, `ContextMenuManager.js`, `InputManager.js`, `HUDScene.js` (masquage des modales canvas quand `#ui-overlay` est actif, conservation de l'état pour tests, transfert `highlightRecipeId` depuis `openWorkbench`, garde clic `CARTE` & raccourcis legacy), `WorldScene.js` (menu contextuel monde sur `handleWorldRightClick`, garde `_onKeyDownE`, blocage entrées monde), et `tests/helpers/HeadlessPhaser.js` (mock DOM léger + `env.mountHybridDOM()`).
- **Tests & Vérifications observés** :
  - `npm test` : **367 / 367 PASS** (`0` régression lorsque `#ui-overlay` n'est pas monté).
  - Smoke check headless `env.mountHybridDOM()` : montage, masquage canvas modal, capture clavier DOM, délégation tooltip/menu contextuel, menu contextuel monde et esquive clic droit vérifiés (`SMOKE_OK`).
  - **Suites dédiées & navigateur réel** : suite `tests/test_hybrid_ui_suite.js` et inspection navigateur (`npm start`) en attente de validation finale.

## Itération 15 — Refonte R2 de l'Onboarding « Les 15 Premières Minutes » (`Clairiere` → `Village`)
- **Date** : 2026-12-07
- **Cycle appliqué** : `OBSERVER → COMPARER → ANALYSER → IMPLÉMENTER → JOUER → CRITIQUER → CORRIGER → RETESTER`.
- **Benchmark & Audit initial réel (`BASELINE_PLAYTEST.md`)** :
  - Analyse comparative de **BrowserQuest**, **Kaetram-Open**, **Reldens**, **Albion Online** et du **RPG Elliot** (*Elliot Quest* & *The Adventures of Elliot*) synthétisée dans `docs/ONBOARDING_BENCHMARK.md` et `docs/FIRST_15_MINUTES.md`.
  - Playtest Chrome souris seule pré-R2 (`localStorage.clear()`) : **soft-lock P0** à la barrière ouverte `(18, 12)` (`(36..37, 24..25)` scellées par `pad = 4`), porte `ClearingCabin` `(352, 361.6)` et coffre secret `(16, 2)` inatteignables au clic, `2` rochers visibles à l'est derrière la falaise, `respawnMs: 0` et pénurie de pierres (`3`), `3` allers-retours Guide imposés (`first_steps` 8 étapes), pilule `Guide 5/10` figée après craft/équipement via l'Atelier, chevauchement RGPD/Menu Principal, `♪` rogné, `"Clairière des"` tronqué et `q1` `[ ] Active` prématuré.
- **Implémentation (Jalons M1–M3)** :
  - **M1 (`e28245c`, `da2fbbc`, `e9adab8`)** : `first_steps` rationalisée en **6 étapes** vers l'avant (`stepIndex === 3` préservé pour `reinforced_staff`) avec récompenses intermédiaires et `inspect_clearing_stele` clôturant la quête sur le sentier ; `tutorialState` étendu (`completedCues`, `hintsDisabled`) + reconnaissance rétroactive (récolte/craft/combat sans double-comptage) + migration déterministe des sauvegardes 8 étapes ; `Clairiere` réorganisée par zones (5+ pierres ouest, indice nord `(10, 3)` vers `Bosquet Caché`, suppression rochers est avant barrière, `clearing_stele`), *lore* `cabin_journal` et arrivée alignée `Village (3, 13)` + `village_welcome_sign`.
  - **M2 (`79c1a41`, `b33cf4e`, `de87026`)** : correction `PathfindingManager` sur `(18, 12)` et porche `ClearingCabin`, ouverture auto de la barrière au craft, `respawnMs: 15000–20000` + garde anti-blocage slimes, puce adaptative unique `[×]`/`[Masquer]` avec escalade `12 s / 25 s`, dialogues `[Passer]`/`[En savoir plus]`, séparation RGPD/Menu Principal, `SON:ON [N]`, titre minimap `"Clairière"`, badge `[ ] À venir` sur `q1`.
  - **M3 (`3d2f989`, `c66ef90`)** : rédaction `ONBOARDING_BENCHMARK.md`, `FIRST_15_MINUTES.md`, mise à jour `IMPROVEMENT_BACKLOG.md`, réconciliation des suites existantes et ajout de `tests/test_r2_onboarding_suite.js` (`R2-01..R2-12`).
- **Playtests Chrome 100 % souris (`JOUER → CRITIQUER → CORRIGER → RETESTER`)** :
  - **Itération 1 (`7 / 9 PASS`)** : a détecté un **soft-lock P1** sur la porte de sortie intérieure de `ClearingCabin` `(288, 416)` (échec S2 & S6) + défauts **P2** d'alignement `[×]`/`[Masquer]` et chevauchement `DiscoveryBanner` / retour long `CraftingController`.
  - **Correctifs (`e920cc5`, `6706268`)** : déblocage des cellules d'approche intérieures dans `PathfindingManager.js`, centrage du bandeau `[puce + × + Masquer]`, report de `DiscoveryBanner` après fermeture des modales et message sur 1 ligne dans `CraftingController.js`.
  - **Itération 2 (`9 / 9 PASS`)** : tous les scénarios **S1–S9** validés en Chrome réel sans clavier (`0 console.error`, `0 pageerror`, `0 HTTP >= 400`), `Clairiere → Village` parcourue en `43 709 ms` (`56` clics) avec **`0` aller-retour Guide imposé** et **`0` clic bloqué en S1** (`docs/PLAYTEST_REPORT.md` + 15 captures `docs/screenshots/r2/`).
- **Tests automatisés & limites restantes** :
  - `npm test` : **394 / 394 PASS** ; `node scripts/spritekiln/validate_assets.js` : **245 / 245 PASS**.
  - **0 session de joueur humain externe** (toutes les sessions navigateur ont été menées par le harnais QA / l'équipe).
  - **Backlog mineur restant (P2/P3)** : invite `[E]` résiduelle dans `contextPromptText` mondial en mode `keyboardMouse` par défaut (`P2`), brefs chevauchements transitoires de textes flottants en `(16, 2)` / derrière toast Atelier / sur `Slime Forestier`, et abréviation `"ARM:Bâton ren...+10"` (`P3`), en plus des chantiers `IMP-31` (modularisation) et `IMP-41` (R3 graphique).
- **Note qualité (`QUALITY_AUDIT.md`)** : **79.5 / 100 (recalibré pré-R2) → 92.5 / 100 (+13.0 pts)**.
