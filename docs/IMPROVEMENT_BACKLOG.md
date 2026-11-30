# TOYA — Backlog d'Amélioration Priorisé

Ordres de priorité : **P0** (crash/blocage) → **P1** (gameplay/collisions/commandes) → **P2** (UX/lisibilité) → **P3** (gameplay/level design/Zelda×Albion) → **P4** (DA/animations) → **P5** (optimisation/finition).

## Top 10 Problèmes Actifs (Audit Initial)

| ID | Prio | Domaine | Problème concret observé | Solution ciblée | Statut |
|---|---|---|---|---|---|
| **IMP-01** | **P0** | Stabilité / Transitions | Crash Phaser `TypeError: Cannot read properties of undefined (reading 'destroy')` dans `DisplayList.shutdown()` lors de tout changement de carte (`WorldScene.scene.restart`) | Respecter le flag `fromScene` dans `Enemy.destroy(fromScene)`, `Player.destroy(fromScene)`, `ResourceNode.destroy(fromScene)`, `Pickup.destroy(fromScene)` et `AmbientLifeSystem.destroy(fromScene)` | **Validé (Itér. 1)** |
| **IMP-02** | **P0/P1** | UX / RGPD | Modale RGPD cassée au chargement (`display: flex` horizontal → colonnes écrasées + boutons géants) et Markdown brut `` (`localStorage`) **exclusivement** `` dans `index.html` | `flex-direction: column` dans `#rgpd-dialog`, HTML propre (`<code>localStorage</code>`, `<strong>exclusivement</strong>`), bordure dorée cohérente | **Validé (Itér. 1)** |
| **IMP-03** | **P1** | Collisions / Level Design | Goulot serré entre le panneau `>` `(7,7)` et l'établi `(8,7)` sous la clôture `(7,6)` dans `Clairiere` | Emprises au sol compactes (`14×10` panneau, `34×14` établi) dans `WorldScene.js` | **Validé (Itér. 1)** |
| **IMP-04** | **P1/P2** | UI Craft / Atelier | Recettes `[3]` et `[4]` débordent hors cadre dans `ATELIER DE CRAFT` et `CRAFTING` ; boutons `[Manque]` et icônes de ressources chevauchent le texte | Recettes sur 2 lignes en 10px, boutons alignés à `x=606`, barre 4 ressources espacée sous la liste | **Validé (Itér. 1–2)** |
| **IMP-05** | **P2** | HUD / Lisibilité | Titre 2 lignes du tracker d'objectif écrase la consigne ; bannière `Découverte` (`y=44`) chevauche les deux boîtes du HUD | Calcul dynamique de `objectiveBodyText.y` et `boxH` ; bannière déplacée à `y=114` sous le HUD | **Validé (Itér. 1)** |
| **IMP-06** | **P2** | UI Carte (`M`) | Le brouillard de guerre dans `CARTE` recouvre et grise la légende et laisse un grand vide | Minicarte encadrée à gauche avec bordure dorée, colonne légende dédiée à droite, pied de page lieux découverts | **Validé (Itér. 2)** |
| **IMP-07** | **P2** | Level Design / Chemins | Losange de terre isolé devant la cabane (`5,6`) et coupure de route sous le Guide (`9,8`) | Prédicat Dual-Grid intelligent dans `TerrainRenderer.js` reliant `S`/`N` adjacents à ≥2 tuiles `d` | **Validé (Itér. 2)** |
| **IMP-08** | **P2/P3** | Caméra & 2.5D | Zoom `1.5` en 800×600 trop serré (toit cabane coupé au spawn) | Zoom extérieur `1.25` / intérieur `1.5` dans `WorldScene.js` | **Validé (Itér. 2)** |
| **IMP-09** | **P3** | Fusion Zelda × Albion | Quête Village affichée au-dessus de la quête Clairière dès le début | Tri par carte courante + compteur d'étapes `(2/8)` + tag `(Village)` dans `HUDScene.js` | **Validé (Itér. 2)** |
| **IMP-10** | **P4/P5** | Finition Réseau | 404 `/favicon.ico` dans la console Chrome | Favicon SVG pixel-art inline data-URI dans `index.html` (zéro 404 réseau) | **Validé (Itér. 1)** |

## Prochaines priorités identifiées (Itération 3+)

| ID | Prio | Domaine | Problème concret observé | Solution envisagée | Statut |
|---|---|---|---|---|---|
| **IMP-11** | **P4** | DA / Terrains `Village` | Sur `Village` (`11_village_live.png`), des tuiles falaise `C` côte à côte horizontalement (`CCC`) affichent la bordure d'herbe gauche de `cliff.png` entre chaque colonne | Rendre `cliff.png` 100 % rocheux sans bordure verte interne, et poser la lèvre d'herbe uniquement sur les bords sans voisin `C` (ou variante `cliff_edge`) | Prochaine itération |
| **IMP-12** | **P3** | Fusion Zelda × Albion | Auto-équipement / retour visuel immédiat des calques d'équipement Toya (`syncEquipmentLayers`) + raccourci rapide de soin en exploration | Tester en live Chrome le craft du `Bâton renforcé` + affichage du calque équipé sur Toya + vérifier combat Slime/Boss en navigateur réel | Prochaine itération |
| **IMP-13** | **P4** | UI Pixel-Art | Les cadres et barres du HUD utilisent encore Phaser Graphics au lieu des textures SpriteKiln (`ui_frame.png`, `ui_hp_bar.png`, `ui_mp_bar.png`) | Habiller progressivement les barres PV/PM et les panneaux avec les sprites UI SpriteKiln en mode 9-slice / pixel-perfect | Backlog |
| **IMP-14** | **P5** | Architecture | `WorldScene.js` dépasse 100 Ko (2200+ lignes) | Extraire `WorldFactory` (création props/bâtiments) et `DialogueFlowController` sans casser les globals browser/Node | Backlog |
