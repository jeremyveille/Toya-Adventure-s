# TOYA — Rapport de Playtest Empirique R2 (« Les 15 Premières Minutes »)

**Date** : 2026-12-07  
**Version évaluée** : Branche `main` — Baseline pré-R2 vs R2 final (`c66ef90` / `6706268` / `e920cc5`)  
**Périmètre** : Parcours d'ouverture `Clairiere` → `ClearingCabin` → `Village`, tutoriel invisible et adaptatif, quête `first_steps` (6 étapes) & `leave_clearing`, migration des sauvegardes 8 étapes, intégration Hybrid UI (`#ui-overlay`), jouabilité **100 % souris**.

---

## 1. Distinction stricte des sources de vérification

Conformément aux critères d'acceptation R2, ce rapport sépare explicitement les trois niveaux de preuve :

| Type de vérification | Portée & Méthode | Résultat factuel |
|---|---|---|
| **(a) Tests automatisés headless (`npm test` & QA assets)** | Exécution complète de `node tests/run_tests.js` (10 suites Node + mocks `HeadlessPhaser`) et `node scripts/spritekiln/validate_assets.js` | **394 / 394 PASS** (dont **12 / 12** nouveaux tests R2 `R2-01..R2-12`) et **245 / 245 PASS** sur le manifeste SpriteKiln (`collection.webp` intact à `1 422 058` octets) |
| **(b) Sessions en navigateur réel Chrome (souris seule)** | Google Chrome (`chrome.exe`) piloté via `playwright-core` contre un serveur HTTP local `127.0.0.1` (`index.html` + Phaser 3.55.2 CDN), sauvegarde vierge (`localStorage.clear()`), **0 touche clavier durant le gameplay** | **Itération 1** : **7 / 9** scénarios PASS (détection d'un soft-lock P1 + défauts P2) · **Itération 2** (post-`e920cc5`/`6706268`) : **9 / 9** scénarios PASS, **0 `console.error`**, **0 `pageerror`**, **0 erreur HTTP (`>= 400`)** |
| **(c) Sessions de joueurs humains externes** | Retours indépendants de testeurs externes hors équipe / hors harnais automatisé | **0 session de joueur humain externe** — toutes les sessions navigateur ont été exécutées par l'équipe / le harnais QA sous Chrome réel |

---

## 2. Tableau comparatif de télémétrie Avant / Après (Scénario 1 — Parcours guidé normal, sauvegarde vierge)

*Mesures issues exclusivement des exécutions Chrome souris seule (`baseline_playtest.js` pré-R2 vs `r2_playtest_all_scenarios.js` post-Itération 2, depuis `localStorage.clear()` → clic DOM `#btn-accept-save` → clic Canvas `Nouvelle Partie` / `Jouer`).*

| Métrique mesurée | Baseline R1 (`before`) | R2 Final (`after`) | Delta |
|---|---:|---:|---|
| Erreurs console (`console.error`) | `0` | **`0`** | Maintenu |
| Exceptions non interceptées (`pageerror`) | `0` | **`0`** | Maintenu |
| Erreurs HTTP (`>= 400`) | `0` | **`0`** | Maintenu |
| Temps de démarrage jusqu'à RGPD / Menu prêt | `5 960 ms` | **`6 236 ms`** | `+276 ms` *(variance normale)* |
| Temps avant premier déplacement *(après entrée en jeu)* | `1 617 ms` (`3` clics) | **`1 459 ms`** (`3` clics) | **`-158 ms`** |
| Temps avant première interaction PNJ (Guide / Eldrin) | `4 428 ms` (`5` clics) | **`2 933 ms`** (`5` clics) | **`-1 495 ms`** |
| Temps avant première récolte (`wood`) | `14 810 ms` (`8` clics) | **`11 162 ms`** (`12` clics) | **`-3 648 ms`** |
| Temps de complétion `gather_materials` (`Bois ×3, Pierre ×2`) | `23 607 ms` *(2 clics échoués sur rochers est)* | **`17 424 ms`** *(**0** clic échoué)* | **`-6 183 ms`** |
| Temps avant premier craft (`reinforced_staff` + équipement) | `29 430 ms` (`29` clics) | **`24 733 ms`** (`29` clics) | **`-4 697 ms`** |
| Allers-retours imposés auprès du Guide | `2` exécutés *(+1 en attente = `3` au total)* | **`0`** *(ouverture auto barrière + Stèle Runique)* | **`-3` allers-retours** |
| Temps avant premier combat (Vieux Sentier) | **Non atteint (SOFT-LOCK P0)** | **`28 126 ms`** *(2 slimes vaincus)* | **Débloqué** |
| Temps avant sortie `Clairiere` → arrivée `Village` | **Non atteint (SOFT-LOCK P0)** *(fin à `44 873 ms` / `62` clics : `5` DOM, `57` Canvas LMB)* | **`43 709 ms`** *(`56` clics : `5` DOM, `51` Canvas LMB)* | **Débloqué** |
| Clics inatteignables / bloqués (S1) | `3+` *(2 rochers est `(1312, 621)` & `(1504, 493)` + barrière `(18, 12)`)* | **`0`** | **Éliminés** |

*Note sur `failedRequests` réseau* : sur les 9 scénarios R2, **S2, S3, S5, S6, S8 et S9** ont enregistré `0` requête échouée ; **S1, S4 et S7** ont enregistré `1` `net::ERR_ABORTED` sur `ost_clearing.mp3` au moment où le harnais Playwright rechargait ou changeait de page pendant le streaming audio (`0` erreur HTTP `>= 400`, `0` erreur console et `0` exception sur l'ensemble des 9 scénarios).

---

## 3. Boucle itérative en navigateur réel (Itération 1 → Correctifs → Itération 2)

### 3.1 Itération 1 — Exécution initiale post-M1/M3 (`7 / 9 PASS`)
La première passe Chrome souris seule sur les 9 scénarios a validé immédiatement **S1, S3, S4, S5, S7, S8 et S9** (dont le déblocage complet de la barrière `(18, 12)`, la reconnaissance rétroactive, les migrations de sauvegardes 8 étapes et l'escalade 12 s / 25 s), mais a révélé **1 blocage P1 et 2 défauts P2** en situation réelle :
1. **[P1] Soft-lock à la porte de sortie de `ClearingCabin` (`(288, 416)`)** — *Échec de S2 et S6* : entrer dans le chalet fonctionnait (`(352, 361.6)`), mais cliquer sur la porte de sortie `f_door` à l'intérieur ne permettait pas au pathfinding d'atteindre la zone de transition.
2. **[P2] Détachement visuel des boutons `[×]` et `[Masquer]`** : les boutons de fermeture de l'indice adaptatif restaient décalés à droite au lieu de former un groupe centré cohérent avec la puce `mouseTutorialPill`.
3. **[P2] Feedback Atelier & chevauchement `DiscoveryBanner`** : le message de confirmation dans `CraftingController` passait sur plusieurs lignes encombrées et la bannière `DiscoveryBanner` d'ouverture de la barrière apparaissait par-dessus la modale Atelier encore ouverte.

### 3.2 Correctifs ciblés avant retest
- **`e920cc5`** (`fix(pathfinding): unblock indoor exit door approach cells in ClearingCabin`) : déblocage des cellules d'approche intérieures devant la porte de sortie `ClearingCabin` dans `PathfindingManager.js`.
- **`6706268`** (`fix(hud): center tutorial coach cluster and defer discovery banner behind modals`) : centrage unifié du bandeau `[puce + × + Masquer]` dans `HUDScene.js`, mise en attente de `DiscoveryBanner` jusqu'à la fermeture de la modale active, et message sur une ligne dans `CraftingController.js`.

### 3.3 Itération 2 — Retest complet des 9 scénarios (`9 / 9 PASS`)

| # | Scénario testé (Chrome, souris seule) | Itér. 1 | Itér. 2 | Observations empiriques factuelles (Itération 2) |
|---|---|---:|---:|---|
| **S1** | **Parcours guidé normal** (`localStorage.clear()` → `Village`) | PASS | **PASS** | RGPD séparé du Menu Principal (`after_00`) ; groupe `[puce + × + Masquer]` centré au spawn (`after_01`) ; dialogue Eldrin avec `[En savoir plus]` & `[Passer]` (`after_02`) ; récolte `3` bois + `2` pierres (`0` clic manqué) ; craft & équipement `Bâton renforcé` sur 1 ligne nette (`after_04`) + `DiscoveryBanner` différée après fermeture de la modale ; traversée fluide `(18, 12)` ; combat contre 2 slimes avec `Tourbillon` (`after_05`) ; examen `clearing_stele` clôturant `first_steps` sur le sentier ; arrivée `Village (3.5, 13.5)` près de `village_welcome_sign` avec `q1` actif (`after_06`, `after_07`). |
| **S2** | **Joueur curieux** (`ClearingCabin` + `Bosquet Caché`) | FAIL *(P1 sortie chalet)* | **PASS** | Entrée dans `ClearingCabin` `(352, 361.6)`, lecture de `cabin_journal`, ouverture du coffre intérieur, **sortie propre au clic souris sur `f_door` `(288, 416)` vers le porche (`exitedToPorch: true`)**, passage par l'entrée nord `(10, 3)` et ouverture de `chest_clairiere_secret` `(16, 2)` (`openedSecretChest: true`, `after_03`). *(Note : `56` clics dont `5` `unreachableClicks` enregistrés lors de l'exploration avant routage final, sans bloquer le parcours.)* |
| **S3** | **Ignorer / masquer l'aide + persistance** | PASS | **PASS** | Clic sur `[×]` enregistre `'move'` dans `tutorialState.dismissedSteps` ; `[En savoir plus]` déploie le *lore* d'Eldrin ; `[Passer]` ferme le dialogue immédiatement ; clic sur `[Masquer]` passe `hintsDisabled: true` et persiste après rechargement avec consentement RGPD (`hintsPersisted: true`). |
| **S4** | **Récolte anticipée** (`Bois ×3, Pierre ×2` avant Eldrin) | PASS | **PASS** | Les ressources récoltées avant de parler à Eldrin restent intactes ; la récompense intermédiaire (`Baie sauvage ×2`) est accordée et `first_steps` avance directement vers `craft_reinforced_staff` (`stepIndex: 3`). |
| **S5** | **Craft anticipé & combat anticipé** (avant Eldrin) | PASS | **PASS** | Fabriquer `reinforced_staff` tôt ouvre automatiquement `clearing_gate` ; vaincre 1 slime incrémente `clairiere_slimes_defeated = 1` ; parler ensuite à Eldrin avance directement à `defeat_trail_enemies` avec `stepProgress === 1` (`0` double-comptage) ; le 2e slime passe à `inspect_clearing_stele`. |
| **S6** | **Transitions de carte en cours de tutoriel** (`Clairiere` ↔ `ClearingCabin`) | FAIL *(P1 sortie chalet)* | **PASS** | Entrée dans `ClearingCabin` au milieu de `gather_materials` (`wood: 1`), **retour propre dans `Clairiere` (`backInClearing: true`)**, étape `gather_materials`, `wood: 1` et `20` nœuds de ressources restaurés sans perte ni duplication. |
| **S7** | **Sauvegarde & rechargement en plein tutoriel** (R2 6 étapes + Legacy 8 étapes) | PASS | **PASS** | Une sauvegarde R2 à mi-parcours (`wood: 2`, `gather_materials`) se recharge proprement dans `Clairiere`. Les sauvegardes historiques 8 étapes (`stepIndex` `2, 3, 5, 6, 7`) migrent toutes de façon déterministe vers le schéma à 6 étapes avec `stepId`, `stepProgress` et `gateOpen` conformes. |
| **S8** | **Défaite au combat & récupération** | PASS | **PASS** | Rester entre les slimes sur le Vieux Sentier fait chuter Toya de `100` à `0 PV` (`waitDurationMs: 23 659`) ; `showDefeatModal()` s'affiche ; un clic souris sur `'Réapparaître au point sûr'` `(400, 310)` restaure `100 %` des PV tout en conservant `reinforced_staff` ; retour au Vieux Sentier et victoire sur les 2 slimes (`0` erreur). |
| **S9** | **Escalade adaptative joueur bloqué** (`12 s` / `25 s` → réinitialisation) | PASS | **PASS** | Inactivité > `12 245 ms` déclenche `_tutorialCueLevel === 1` ; inactivité > `25 246 ms` déclenche `_tutorialCueLevel === 2` + `_tutorialPingTarget === true` ; un clic au sol pour se déplacer réinitialise immédiatement à `levelAfterMove === 0` et `pingAfterMove === false`. |

---

## 4. Preuves visuelles Avant / Après (`docs/screenshots/r2/`)

Toutes les captures ci-dessous proviennent de sessions Chrome réelles exécutées sur le dépôt (`baseline_playtest.js` et `r2_playtest_all_scenarios.js`) :

### Captures AVANT (`before_*`)
1. `docs/screenshots/r2/before_00_rgpd_mainmenu.png` — Modale RGPD superposée au Menu Principal au premier lancement.
2. `docs/screenshots/r2/before_01_start_or_spawn.png` — Surcharge au spawn (7 couches simultanées, `"Clairière des"`, icône `♪` rognée).
3. `docs/screenshots/r2/before_02_guide_dialogue.png` — Premier dialogue du Guide avec instructions clavier `[E]` et objectif initial.
4. `docs/screenshots/r2/before_03_clearing_overview.png` — Zone centrale avec pilule `Guide 4/10` et anciennes dispositions.
5. `docs/screenshots/r2/before_04_workbench_hybrid_ui.png` — Atelier hybride avec `Bâton renforcé`.
6. `docs/screenshots/r2/before_05_gate_softlock_mouse.png` — Soft-lock P0 à la barrière ouverte (`[!] Zone inaccessible !` + pilule bloquée sur `Guide 5/10 · Clique sur [Sac]`).
7. `docs/screenshots/r2/before_06_hud_quests_journal.png` — Journal des quêtes affichant `first_steps (6/8)` et `q1` libellée à tort `[ ] Active`.

### Captures APRÈS (`after_*`, post-Itération 2)
1. `docs/screenshots/r2/after_00_rgpd_clean.png` — Modale RGPD isolée proprement sans chevauchement du Menu Principal.
2. `docs/screenshots/r2/after_01_spawn_adaptive.png` — Spawn épuré dans `Clairiere` : puce `[puce + × + Masquer]` centrée, titre minimap `"Clairière"`, badge `"SON:ON [N]"`, aucune bannière jaune en monde.
3. `docs/screenshots/r2/after_02_guide_dialogue_skippable.png` — Dialogue d'Eldrin proposant les boutons cliquables `[En savoir plus]` et `[Passer]`.
4. `docs/screenshots/r2/after_03_cabin_and_secret.png` — Ouverture du coffre `Bosquet Caché` après sortie souris réussie de `ClearingCabin`.
5. `docs/screenshots/r2/after_04_workbench_auto_gate.png` — Atelier hybride confirmant `"Bâton renforcé fabriqué et équipé !"` sur une ligne nette avec bannière de découverte différée.
6. `docs/screenshots/r2/after_05_old_trail_combat_stele.png` — Combat sur le Vieux Sentier au-delà de la barrière franchie (`Tourbillon` via `ActionBar`, `1/2` slime vaincu).
7. `docs/screenshots/r2/after_06_village_arrival.png` — Arrivée alignée dans `Village (3.5, 13.5)` face à `village_welcome_sign` avec `q1` activée.
8. `docs/screenshots/r2/after_07_quests_journal.png` — Journal DOM affichant `first_steps` et `leave_clearing` en `[✓] Terminée` et `q1` active.

---

## 5. Défauts mineurs non bloquants restants (P2 / P3)

Même avec `394 / 394` tests headless verts et `9 / 9` scénarios navigateur réussis, l'inspection visuelle des captures `after_*` relève honnêtement **2 points de finition mineurs** conservés dans `docs/IMPROVEMENT_BACKLOG.md` pour une passe ultérieure :

1. **[P2] Invite clavier `[E]` dans `contextPromptText` en jeu 100 % souris** (`after_01`, `after_03`) : tant que le joueur n'a pas basculé explicitement le mode d'entrée, `InputManager` reste sur `keyboardMouse` par défaut et affiche `[E] Lire le panneau` / `[E] Cueillir Baies` dans l'invite mondiale au lieu d'une formulation orientée clic lors d'une session purement souris.
2. **[P3] Chevauchements brefs de textes flottants & abréviation portrait** :
   - Sur `after_03`, le texte flottant `"Obtenu: Baie sauvage..."` passe brièvement sous le panneau du suivi d'objectif lorsque le joueur se trouve tout au nord en `(16, 2)`.
   - Sur `after_04`, le petit toast Phaser (`[+] Bâton renforcé fabriqué et équipé !`) apparaît près du bord supérieur, partiellement masqué derrière l'en-tête de la modale DOM ouverte (tandis que le `DiscoveryBanner` principal est désormais correctement différé).
   - Sur `after_05`, les nombres flottants `+20 XP / +5 Gold` et `+1 Fibre sauvage` croisent brièvement la plaque de nom `Slime Forestier (30/30 PV)`, et le panneau portrait abrège légèrement le nom de l'arme en `"ARM:Bâton ren...+10"`.
