# Playtest Navigateur Réel (100 % Souris) — « Les Profondeurs Oubliées »

## 1. Environnement & Méthode de Vérification

- **Navigateur** : Google Chrome (`--headless=new`, DevTools Protocol WebSocket natif Node `v22.12.0`, viewport `1024×860`, rendu réel Phaser `3.55.2` + couche DOM hybride `#ui-overlay`).
- **Serveur local** : serveur HTTP statique local (`127.0.0.1`) servant le dépôt `C:\Users\jerem\Desktop\test code`.
- **Interactions** : événements souris réels (`Input.dispatchMouseEvent` : `mouseMoved`, `mousePressed`, `mouseReleased`) sans raccourci clavier, couvrant un aller-retour complet `WorldScene (AncientSanctuary)` → `PlatformerScene (Les Profondeurs Oubliées)` → `WorldScene (AncientSanctuary)`.
- **Contrôles techniques finaux** :
  - `npm test` : **418 / 418 PASS** across 11 suites (`5 + 52 + 93 + 15 + 138 + 36 + 10 + 18 + 15 + 12 + 24`, incluant les 24 tests `tests/test_platformer_suite.js`).
  - `node scripts/spritekiln/validate_assets.js` : **265 / 265 PASS** (0 erreur).
  - `assets/collection.webp` : **1 422 058 octets** (intact).
  - Compteurs navigateur lors du run complet validé : **`0` `console.error`**, **`0` `pageerror`**, **`0` erreur réseau (`HTTP >= 400`)**.

---

## 2. Parcours Exécuté & Résultats Empiriques (100 % Souris)

| Étape | Scénario vérifié à la souris | Résultat observé |
|---|---|---|
| **1. RGPD & Démarrage** | Clic réel sur `#btn-accept-save`, chargement d'une sauvegarde dans `AncientSanctuary`, clic sur `'Continuer l'aventure'` | `rpg_save_consent === 'true'`, `WorldScene` actif sur `AncientSanctuary` |
| **2. Entrée 2.5D** | Survol et clic gauche sur la trappe `forgotten_depths_entry` (`docs/screenshots/platformer/after_sanctuary_entry.png`) | Curseur `'open'`, prompt `"Descente : Les Profondeurs Oubliées"`, transition vers `PlatformerScene` |
| **3. Mode Vue Latérale & HUD** | Vérification au spawn sommet de `ladder_entry` (`docs/screenshots/platformer/after_depths_start.png`) | `gravity.y === 980`, sprite `toya_platformer_sheet`, tileset `platformer_cavern_64`, 3 couches parallaxe, `Vue Latérale`, `minimap` masquée, `Saut`, `Aide Saut: OFF`, `Pt: Départ`, suivi `◈ Les Profondeurs Oubliées (2/3)` |
| **4. Escalade & Saut Balistique** | Clic bas sur `ladder_entry`, marche Chambre 1, survol corniche Step 4 `(928, 384)`, clic pour sauter sur la corniche | Descente échelle propre, arc de trajectoire résolu (`reachable: true`), saut et atterrissage sur la corniche (`y <= 395, x >= 890`) |
| **5. Boutons HUD & Plateformes Mobiles** | Clic sur `Aide Saut` (`OFF -> ON`), clic sur bouton `Saut`, survol/clic `plat_move_1` et vérification route alternative `ladder_alt_1`/`ladder_alt_2` (`docs/screenshots/platformer/after_depths_platforms.png`) | `jumpAssistEnabled` basculé à `true`, saut manuel déclenché, interception dynamique et présence du chemin alternatif confirmées |
| **6. Pièges Temporisés** | Vérification du cycle 3 phases de `trap_timed_1` | `retracted` (sûr) → `telegraph` (avertissement non létal) → `active` (`isDangerous === true`) |
| **7. Secret Facultatif, Combat & Sac Partagé** | Clic combat sur `depths_spider_1`, clic ActionBar `Tourbillon`, clic sur `secret_chest_depths`, clic barre `Sac` → vérification DOM → fermeture `X` | Inventaire partagé mis à jour (`Cristal Runique ×2`, `Minerai de Cuivre ×3`, `Potion de Soin ×2`, `+45 Or`), visible immédiatement dans `Sac` |
| **8. Point de Contrôle, Chute & Défaite 0 PV** | Activation `cp_depths_mid`, chute fosse (`handlePitFall`), défaite `0 PV` → clic réel sur `'Réapparaître au point sûr'` | Chute fosse : `-15 PV` + retour `cp_depths_mid`. `0 PV` : `DefeatModal` puis restauration `100 % PV/PM` sans réinitialiser les leviers |
| **9. Énigme 2 Leviers & Onde Runique** | Clic sur `lever_west`, clic ActionBar `Onde Runique` + clic cible sur `depths_spirit_1`, clic sur `lever_east` (`docs/screenshots/platformer/after_depths_combat_puzzle.png`) | Cooldown `ActionBar` affiché (`5.1s`), `door_depths_sanctum` déverrouillée, objectif mis à jour à `(3/3) Rejoindre la sortie` |
| **10. Onglet `CARTE` Plateforme** | Clic sur `Cart` (`CARTE`) → vérification du schéma du donjon → clic `.hybrid-close-btn` (`X`) | Vue schématique `Profondeurs Oubliées` (`2/2 leviers`) affichée sans appeler `WorldScene.navigateToWorldPoint`, fermeture propre sans clic traversant |
| **11. Sauvegarde RGPD & Rechargement** | Clic `Opt.` → `'Sauvegarder la partie'`, rechargement complet (`Page.reload`), clic `'Continuer l'aventure'` | Reprise directe dans `PlatformerScene` au checkpoint `cp_depths_mid` avec `door_depths_sanctum.isOpen === true` |
| **12. Sortie 2.5D & Restauration RPG** | Repli du suivi d'objectif puis clic sur `exit_portal_sanctuary` (`docs/screenshots/platformer/after_depths_exit_sanctuary.png`) | Retour sur `AncientSanctuary` à côté de `ladder_hatch_up`, `gravity.y === 0`, `minimap` restaurée, quête `forgotten_depths` `completed`, `Nv.2` & `90 Or` & `x6` potions conservés |

---

## 3. Défauts P1 Détectés & Corrigés Grâce au Playtest Chrome

Le playtest réel en navigateur a mis en évidence **3 bugs concrets** non détectés par les tests unitaires initiaux, tous corrigés et couverts par des tests de non-régression dans `tests/test_platformer_suite.js` :

1. **Clic souris sur corniche statique élevée (`PlatformerNavManager._surfaceFromPlatform`)** :
   - *Symptôme* : le survol d'une corniche (`ow_tile_6_14`) affichait un arc vert valide, mais le clic gauche retournait `activePlan === null`.
   - *Cause* : `_buildPlanToGoal` / `_findMultiSegmentRoute` passaient un descripteur déjà normalisé (`{ left, right, topY }`) via `{ targetPlatform }`, que `_surfaceFromPlatform` recalculait avec `plat.x`/`plat.y` (`undefined` → `NaN`).
   - *Correction & Régression* : `PlatformerNavManager.js` (reconnaissance directe des descripteurs `{ left, right, topY }`) + assertion ajoutée dans `PLAT-06`.
2. **Clic traversant DOM → Phaser sur fermeture modale `CARTE` (`ThemeManager` / `InputContextController` / `HUDScene`)** :
   - *Symptôme* : cliquer sur `X` (`.hybrid-close-btn`) lorsque l'onglet `CARTE` était ouvert déclenchait le bouton Phaser `Opt.` situé dessous sur `mousedown`, ouvrant `OPTIONS` au lieu de fermer la modale.
   - *Correction & Régression* : garde temporelle DOM dans `InputContextController.wasDomClickConsumed()` vérifiée par `ThemeManager.createButton()` et `HUDScene._isDomPointerBlocked()` + assertion ajoutée dans `PLAT-21`.
3. **Reprise après rechargement via `'Continuer l'aventure'` (`HUDScene.showMainMenu`)** :
   - *Symptôme* : après sauvegarde dans `PlatformerScene` et rechargement de la page, cliquer sur `'Continuer l'aventure'` relançait `WorldScene` au lieu de reprendre au checkpoint sauvegardé.
   - *Correction & Régression* : `HUDScene.showMainMenu()` redirige désormais vers `PlatformerScene` avec `activePlatformerContext` (comme `_handleManualLoad()`) + assertion ajoutée dans `PLAT-23`.

---

## 4. Comparaison Visuelle Avant / Après & Observations UX

| Capture | Phase A (`before_*`) | Phase B Finale (`after_*`) |
|---|---|---|
| **Entrée Sanctuaire** | `before_sanctuary_entry.png` : trappe générique encadrée de bleu | `after_sanctuary_entry.png` : trappe en pierre sculptée `ladder_hatch_down` intégrée au dallage du Sanctuaire Ancien avec halo doré au survol |
| **Départ Profondeurs** | `before_depths_start.png` : blocs géométriques plats, piliers de parallaxe unis, cristaux rectangles bleus | `after_depths_start.png` : tileset `platformer_cavern_64` (mousse, briques, stalactites, sous-sol), 3 couches parallaxe bioluminescentes à alpha transparent, échelle sculptée, cristaux facettés, sprite `toya_platformer_sheet` et suivi `Les Profondeurs Oubliées (2/3)` |
| **Plateformes & Chemin Alt** | `before_depths_platforms.png` : rectangles marrons unis | `after_depths_platforms.png` : passerelles en bois cerclées de fer, `slime` vue latérale à contour `#1a1418`, échelle alternative `ladder_alt_1`, plateforme suspendue par chaînes `plat_move_1`, `Aide Saut: ON` |
| **Combat & Mécanisme** | *(non capturé en Phase A)* | `after_depths_combat_puzzle.png` : `Pt: Brasero du M…`, ressources partagées (`Cu:3 45G`), cooldown `5.1s` sur `ActionBar`, `ancient_spirit`, 2 leviers activés, dalles runiques et objectif `(3/3)` |
| **Retour Sanctuaire** | *(non capturé en Phase A)* | `after_depths_exit_sanctuary.png` : remontée `ladder_hatch_up` avec prompt `[E] Examiner la remontée`, `minimap` restaurée, `Nv.2`, `120 PV`, `90G` et `x6` potions |

### Observations UX mineures restantes (non bloquantes)
- Lorsque la caméra atteint la limite droite du niveau (`worldView.x = 3680`), le portail de sortie `exit_portal_sanctuary` (`x = 4256, y = 192`) se projette vers `(576, 168)` sous la boîte d'objectif dépliée (`x: 556..790, y: 136..254`). Replier le suivi via le bouton `-` (`768, 140`) ou cliquer la partie basse du portail permet de cliquer dessus directement.
- De même, l'infobulle de survol de `lever_east` peut être légèrement rognée sur son bord droit par `objectiveBox` lorsque Toya est juste à gauche du levier.

---

## 5. Vérification Post-Gate 2 (Chrome Réel & Non-Régression)

Une passe de vérification ciblée post-Gate 2 a été exécutée en Chrome headless (`1024×860`, événements souris réels) et en suite Node (`418 / 418 PASS`, `265 / 265` QA assets) :

- **Transport plateforme mobile (`plat_move_1`)** : `mp.body.moves === false` et synchronisation `player.body.prevFrame` vérifiés — sur `1,1 s` de transport continu, la dérive mesurée est de **`0 px`** (`playerX === mpX = 1753.51 px`, zéro double déplacement Phaser 3.55.2).
- **Descente par `ladder_exit`** : clic souris vers `(4256, 448)` depuis le sommet `(4256, 192)` traverse proprement la passerelle unidirectionnelle `---` de la rangée 3 jusqu'au sol sans blocage.
- **Cadre de cible (`TargetFrame`)** : clic sur `depths_slime_1` affiche le cartouche haut-centre (`"Slime Forestier"`, `"PV 10/30"`) avec bouton `[X]` fonctionnel qui désengage la cible au clic.
- **`'Nouvelle Partie'` depuis `PlatformerScene`** : l'ouverture du Menu Principal depuis le donjon et le clic sur `'Nouvelle Partie'` ferment le mode plateforme (`_platformerMode === false`) et redémarrent `WorldScene` sur `Clairiere` avec `gravity.y === 0`.
- **Rejet des clics vers le gouffre (`pit_crossing`)** : la passe de régression a mis en évidence que `computeJumpArc()` / `_buildPlanToGoal()` construisaient encore un plan de saut synthétique lorsque le joueur cliquait à `y >= pitKillY` (`(1700, 780)`) ; corrigé dans `PlatformerNavManager.js` et verrouillé dans `PLAT-09`.
- **Compteurs navigateur post-Gate 2** : **`0` `console.error`**, **`0` `pageerror`**, **`0` erreur réseau (`HTTP >= 400`)**.

