# TOYA — Audit Qualité (Grille sur 100)

## Méthodologie
- **Tests automatisés** : `npm test` (323 tests headless) + `node scripts/spritekiln/validate_assets.js` (184 assets).
- **Inspection navigateur réelle** : Google Chrome headless piloté par CDP sur serveur HTTP local (`index.html` + Phaser 3.55.2 CDN), captures avant/après + relevé console/exceptions/requêtes réseau.
- **Environnement SpriteKiln local** : ComfyUI + `ComfyUI-SpriteKiln` vérifiés présents (`C:\Users\jerem\AppData\Local\Comfy-Desktop\ComfyUI-Installs\ComfyUI\ComfyUI\custom_nodes\ComfyUI-SpriteKiln`), licences open-weight documentées dans `scripts/spritekiln/LICENSES.md`.

## Baseline — Audit Initial (avant Itération 1, commit `cb81cdb`)

| Catégorie | Max | Score Baseline | Justification concrète (observations réelles) |
|---|---:|---:|---|
| Direction artistique | 15 | **10 / 15** | Terrains herbe/eau/falaise/maison/arbres/Toya/Guide/Slime cohérents après passe polish ; toutefois l'UI reste en rectangles vectoriels bruts (assets UI SpriteKiln sous-utilisés) et le losange de terre isolé devant la cabane casse la continuité visuelle. |
| Rendu 2.5D | 10 | **7 / 10** | Y-sorting, occlusion toit, ombres séparées et berges Dual-Grid 2.5D fonctionnels à 61 FPS ; zoom `1.5` coupe le haut de la cabane au spawn et restreint la lecture de la profondeur environnante. |
| Exploration | 10 | **6 / 10** | Landmarks, brouillard de guerre, Bosquet Caché et cabane présents ; mais **crash bloquant lors du changement de carte** (`WorldScene.scene.restart`) et joueur coincé entre le panneau `(7,7)` et l'établi `(8,7)` lors du test live Chrome. |
| Combat | 10 | **7 / 10** | Combat temps réel fonctionnel (télégraphe slime 4 frames, hitbox, i-frames, knockback, boss `BattleScene`) ; non testé manuellement sur un boss complet en live Chrome (note appuyée sur tests E2E + code + test live slash). |
| Récolte et craft | 10 | **6 / 10** | Ressources variées et 4 recettes utiles ; mais le menu `ATELIER DE CRAFT` / `CRAFTING` est cassé visuellement (recettes `[3]`/`[4]` coupées hors cadre, boutons `[Manque]` et icônes de ressources chevauchant le texte). |
| Fusion Zelda × Albion | 10 | **6 / 10** | Boucle récolte → craft → déblocage passage → combat présente ; gâchée par l'ergonomie craft/équipement et la quête Village affichée prématurément dans la Clairière. |
| Level design | 10 | **6 / 10** | Clairière bien structurée (zone paisible / barrière / vieux sentier) ; défauts concrets : piège de collision panneau/établi, sentier déconnecté devant la porte de la cabane et devant le Guide. |
| Interface et contrôles | 10 | **3 / 10** | **Modale RGPD gravement cassée** (`display: flex` en ligne + Markdown brut), **titre du tracker d'objectif qui écrase le corps du texte**, **bannière de découverte qui chevauche le HUD**, **brouillard de guerre de la carte qui masque la légende**, et **overflow menus Craft/Atelier**. Contrôles KB/M/Manette bien architecturés (`InputManager`) mais manette physique non évaluée en live (testée headless T4-02). |
| Performances | 5 | **5 / 5** | Mesuré en live Chrome : **61 FPS**, 221 textures chargées, zéro warning WebGL. |
| Architecture et maintenabilité | 5 | **3 / 5** | Systèmes bien découpés (`TerrainRenderer`, `DepthSortSystem`, `InputManager`, `InteractionManager`) ; `WorldScene.js` reste très volumineux (103 Ko) et les méthodes `destroy(fromScene)` ne respectaient pas le contrat Phaser `DisplayList.shutdown()`. |
| Stabilité et tests | 5 | **3 / 5** | 323 / 323 tests headless verts + 184 / 184 QA assets, mais **1 exception fatale non couverte** au changement de scène en vrai navigateur Phaser 3.55.2 + 404 `/favicon.ico`. |
| **TOTAL** | **100** | **62 / 100** | **Priorités immédiates : P0 crash shutdown scène, P0/P1 modale RGPD, P1 piège collision panneau/établi, P1/P2 menus Craft/HUD/Carte, P2/P3 lisibilité chemins & zoom caméra.** |

## Réévaluation — Après Itérations 1 & 2 (Inspection Chrome Live)

| Catégorie | Max | Baseline | Après Itér. 1–2 | Delta | Observations concrètes vérifiées en live Chrome |
|---|---:|---:|---:|---:|---|
| Direction artistique | 15 | 10 | **11.5 / 15** | +1.5 | Sentiers continus sans losange isolé, zoom `1.25` cadrant le chalet entier + clairière ; défaut résiduel observé sur `Village` : bande verte interne entre falaises `C` juxtaposées horizontalement (`IMP-11`). |
| Rendu 2.5D | 10 | 7 | **8.5 / 10** | +1.5 | Zoom `1.25` (extérieur) / `1.5` (intérieur) ouvre la profondeur 2.5D, étang `Mare aux Libellules` sans coins carrés, oiseaux ambiants actifs en live. |
| Exploration | 10 | 6 | **8.5 / 10** | +2.5 | Transition réelle `Clairiere → Village` réussie avec **0 exception** ; circulation fluide autour du panneau/établi ; découverte `Cœur de la Clairière` & `Mare aux Libellules` fluide. |
| Combat | 10 | 7 | **7 / 10** | 0 | Combat temps réel + slash vérifiés en live ; combat de boss complet non encore rejoué en navigateur réel (couvert E2E). |
| Récolte et craft | 10 | 6 | **8.5 / 10** | +2.5 | Menus `ATELIER DE CRAFT` et `CRAFTING` 100 % lisibles (recettes 2 lignes alignées, zéro débordement, barre 4 ressources nette). |
| Fusion Zelda × Albion | 10 | 6 | **7.5 / 10** | +1.5 | Journal de quêtes priorisé par carte (`Premiers Pas` en tête dans `Clairiere`, `L'Eveil du Héros` tagué `(Village)`), atelier clair. |
| Level design | 10 | 6 | **8 / 10** | +2.0 | Sentiers reliés sous `S` et `N` sans casser `Village`, passage panneau/établi dégagé. |
| Interface et contrôles | 10 | 3 | **8.5 / 10** | +5.5 | Modale RGPD propre (colonne + HTML propre), tracker d'objectif dynamique sans chevauchement, bannière découverte sous le HUD (`y=114`), carte `M` encadrée avec légende latérale lisible. Manette physique non testée en live (couverte T4-02). |
| Performances | 5 | 5 | **5 / 5** | 0 | 59–61 FPS stables en Chrome headless, 221 textures chargées. |
| Architecture et maintenabilité | 5 | 3 | **4 / 5** | +1.0 | Contrat `destroy(fromScene)` respecté sur `Enemy`, `Player`, `ResourceNode`, `Pickup`, `AmbientLifeSystem`. (`WorldScene.js` reste à modulariser progressivement.) |
| Stabilité et tests | 5 | 3 | **5 / 5** | +2.0 | **0 erreur console, 0 warning, 0 exception, 0 erreur réseau (404)** en Chrome live + **323 / 323** tests headless + **184 / 184** QA assets. |
| **TOTAL** | **100** | **62 / 100** | **82 / 100** | **+20 pts** | **Saut majeur de stabilité et d'ergonomie vérifié avant/après en navigateur réel.** |

> Note d'honnêteté : la manette physique réelle et un combat de boss complet en navigateur n'ont pas encore été joués en live (couverts par la suite headless E2E uniquement).
