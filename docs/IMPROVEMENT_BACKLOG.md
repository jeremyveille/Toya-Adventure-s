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
| **IMP-11** | **P4** | DA / Terrains `Village` | Sur `Village`, des tuiles falaise `C` côte à côte horizontalement (`CCC`) affichaient une bande verte interne | `cliff.png` rendu 100 % rocheux sans couture + bordures 2.5D contextuelles (`hasAbove/Below/Left/Right`) dans `WorldScene.createCliff()` | **Validé (Itér. 3)** |
| **IMP-12** | **P3** | Fusion Zelda × Albion & Boss | Vérification live des calques d'équipement portés, du combat Slime/Boss et remplacement du legacy `'hero'` 341px dans `BattleScene` | `BattleScene` basculée sur Toya SpriteKiln (`toya_idle_8dir` + `toya_attack_sword`), `UIScene` harmonisée, raccourci soin `[H]`, sync immédiate `syncEquipmentLayers()` au craft/équipement — tout vérifié en Chrome live | **Validé (Itér. 3)** |
| **IMP-13** | **P4** | UI Pixel-Art | Intégration critique du kit UI SpriteKiln dans le HUD d'exploration | 3 emplacements rapides `ui_equip_frame` (`OUT`/`ARM`/`[H]`) intégrés + cadre HUD élargi (`236px`) ; `ui_bar_hp/mp` écartés après autocritique visuelle | **Validé (Itér. 3)** |
| **IMP-14** | **P5** | Architecture | `WorldScene.js` dépasse 100 Ko (2500+ lignes) | Extraire `WorldFactory` (création props/bâtiments) et `DialogueFlowController` sans casser les globals browser/Node | Prochaine itération |
| **IMP-15** | **P3** | Level Design & Donjon | Peupler `Village` (Forge, Marché, Puits, Lanternes, Borin, Lyra) + ajouter un donjon jouable `AncientSanctuary` avec puzzle Zelda × Albion | `extraBuildings`/`extraNPCs`/`extraProps`/`extraDoors` + carte `AncientSanctuary` (cuivre, cristal, Autel Runique → Épée de Fer `+18 ATQ`) — validé en Chrome live | **Validé (Itér. 4)** |
| **IMP-16** | **P4** | Polish Animations & FX | Ajouter un feedback tactile de récolte et une barre XP sur le HUD | Particules d'éclats colorés + micro-secousse dans `ResourceNode.js`, barre XP dorée + icône `equip_icon_sword_iron` dans `HUDScene.js` | **Validé (Itér. 4)** |
| **IMP-17** | **P3** | Contenu & Quêtes | Ajouter une quête dédiée au Sanctuaire Ancien donnée par Borin le Forgeron reliant explicitement le Village, le Donjon et le Gardien | Nouvelle quête `sanctuary_forge` dans `quests.js` liée à `npc_blacksmith` et `sanctuary_altar_activated` | Backlog |
