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
