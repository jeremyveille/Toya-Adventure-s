# AGENTS.md

## Projet
Prototype RPG 2D top-down (style Akira Toriyama) en Phaser 3.55.2 et JS vanilla, sans build. `index.html` charge Phaser depuis le CDN jsDelivr, puis les scripts de `src/` dans un ordre explicite, avant `main.js`.

- Pas de bundler, linter, formatter, typecheck ni CI : `npm test` est la seule vérification automatisée.
- `package.json` n'a aucune dépendance : `node_modules` n'est pas requis pour les tests. Le CDN Phaser et `npx serve` nécessitent le réseau.
- `main.js` : config Phaser 800×600, Arcade physics (`gravity: { y: 0 }` global), `pixelArt: true`, scènes World/Platformer/Battle/UI/HUD.

## Commandes
- `npm start` : `npx serve -l 3000` → http://localhost:3000. Pas de hot reload : recharger le navigateur.
- `npm test` : 418 tests headless (5 GameManager + 52 régression 2.5D + 93 E2E + 15 Itération 1 & multi-périphérique + 138 Intro Clairière + 36 Refonte SpriteKiln & Personnages/Combat + 10 Bande-son Adaptative + 18 Refonte UX/UI 100 % Souris + 15 Interface Hybride Phaser/HTML-CSS + 12 Refonte R2 15 premières minutes + 24 Donjons Hybrides Plateforme 2D), sans navigateur.
- Suite ciblée : `node tests/test_25d_suite.js`, `node tests/test_e2e_suite.js`, `node tests/test_iteration1_suite.js`, `node tests/test_intro_clearing_suite.js`, `node tests/test_spritekiln_refonte_suite.js`, `node tests/test_soundtrack_suite.js`, `node tests/test_mouse_ux_suite.js`, `node tests/test_hybrid_ui_suite.js`, `node tests/test_r2_onboarding_suite.js` ou `node tests/test_platformer_suite.js`.
- Les logs `Sauvegarde ignorée (pas de consentement RGPD)` sont normaux ; se fier au résumé final et au code de sortie.
- `tests/run_tests.js` code en dur les totaux 52, 93, 15, 138, 36, 10, 18, 15, 12 et 24 : les mettre à jour si des tests sont ajoutés.
- Pipeline graphique local SpriteKiln : `node scripts/spritekiln/run_pipeline.js --phase=<terrains|vegetation|buildings|toya|equipment|npcs|resources|all>`, profil HQ `node scripts/spritekiln/hq_sheet_pipeline.js --mode=<sprite|sheet> --profile=hq_base` (`qwen_image_2.1_int8_convrot`, 640×960 / 768×768 / 1024×1024 sans KV-cache pour RX 6700 XT 12 Go + `refine_sheet_sk.py`), et QA `node scripts/spritekiln/validate_assets.js` (ComfyUI local `127.0.0.1:8188`, 100 % modèles open-weight Apache 2.0 / MIT / GPL).

## Contraintes browser/Node (important)
- Pas d'ESM (`import`/`export`). Chaque fichier de `src/` est un script classique exposant des globals (`GameConfig`, `MapsData`, `Player`, `Enemy`, `WorldScene`, `PlatformerScene`, `OcclusionManager`, etc.).
- Toute nouvelle scène/classe doit être ajoutée à `index.html` (avant `main.js`) **et** branchée dans `tests/helpers/HeadlessPhaser.js` (`setupHeadlessEnvironment`) sous le nom exact attendu, sinon les tests ne la voient pas.
- Le harness Node évalue maps/classes/scènes via `new Function(source + '; return X;')` avec des mocks Phaser/localStorage/document. Garder les classes au niveau du fichier ; `require` n'y est pas disponible.
- `config.js`, `assets.js` et `GameManager.js` utilisent le guard `if (typeof module !== 'undefined' && module.exports)` pour Node : préserver ce dual browser/CommonJS.
- La sauvegarde est conditionnée au consentement RGPD (`localStorage.rpg_save_consent === 'true'`). Sans consentement, `gameState.save()` ne fait rien silencieusement.

## Architecture
- `WorldScene` : exploration, génération procédurale des textures 2.5D, collisions, interactions, tutoriel. Fichier volumineux ; porte aussi le Y-sorting et l'occlusion.
- `PlatformerScene` + `PlatformerNavManager` + `PlatformerComponents` : scènes de plateforme 2D en vue latérale dans les donjons (gravité locale réinitialisée à `0` en sortie, navigation 100 % souris tenant compte de la gravité, combat temps réel, état joueur partagé avec `window.gameState`, premier donjon *Les Profondeurs Oubliées* dans `src/maps/platformer_maps.js`).
- `BattleScene` : combat au tour par tour, lancé comme scène séparée et surmonté de `UIScene`.
- `HUDScene` + `src/ui/dom/` (`HybridUIManager`) : overlay hybride Phaser / HTML-CSS 100 % souris (Design System `ThemeManager`, `CursorManager` 12 états, `TooltipManager`, `NotificationManager`, `ContextMenuManager`, `UIManager`, `ActionBar`, `Minimap`, menus à onglets avec glisser-déposer, arbre de talents, options d'accessibilité, mode temporaire plateforme, menu principal et écran de défaite) ; met en pause et reprend la scène active.
- `PathfindingManager` : grille A* 32 px synchronisée aux collisions 2.5D réelles (Click-to-Move, Hold-to-Move, lissage ligne de vue, rejet des zones interdites, recalcul dynamique).
- `GameManager` (`window.gameState`) : état joueur, inventaire, quêtes, craft, level up, sauvegarde.
- `AudioManager` (`window.audioManager`) : bande-son adaptative 6 pistes (`assets/audio/ost_*.mp3`, crossfade, ducking intérieur `0.65×`, mute `[N]` persistant sous RGPD) + SFX synthétisés via Web Audio.

## Cartes et assets
- `src/maps/maps.js` : `MapsData[nom]` avec `layoutText` (lignes de caractères) et `tileSize: 64`. Le README parle encore de tableaux numériques : le code fait foi.
- Glyphes traités dans `WorldScene.create()` : `T`/`t` arbres, `C` falaise, `H` maison, `R` ruine, `r` rocher, `b` buisson, `o` coffre, `>` panneau, `x` clôture, `S` spawn, `N` PNJ, `E` ennemi, `W`/`B` eau/pont, `d` chemin, `f`/`w` sol/mur intérieur. Un nouveau glyphe exige rendu **et** collision.
- `src/data/assets.js` : manifeste (`ASSET_MANIFEST`), alias legacy et `preloadSceneAssets`. Assets découpés depuis `assets/collection.webp` / `planche_2.webp` par `scripts/slice_assets.py` (Pillow requis, chemins Windows en dur vers Downloads).
- `remove_bg.py` réécrit les PNG en place : ne l'exécuter que volontairement.
- Les tests E2E verrouillent `assets/collection.webp` à exactement 1 422 058 octets et l'existence des assets de base : re-encoder/déplacer les assets casse la suite.

## Contrôles et conventions
- UI et commentaires en français ; contrôles Clavier (`ZQSD`/`WASD`/Flèches), Souris (visée + clic gauche/droit) et Manette via `InputManager` (`src/managers/InputManager.js`) ; `Maj`/`RB` courir, `Ctrl`/`V`/`B` esquiver (i-frames), `Clic`/`Espace`/`X` attaquer (combo 3 coups), `E`/`A` interagir, `M`/`Select` carte, `Échap`/`B` fermer.
- Le README annonce `C` pour le craft : le code utilise `K` (craft) et `C` (personnage).
- `index.html` porte la modale RGPD et `window.announce()` (aria-live) ; conserver ces comportements, couverts par les tests E2E.

## Commits atomiques (obligatoire)
- Toujours découper les changements en **commits atomiques** : 1 commit = 1 responsabilité logique cohérente et autonome (un système, une correction visuelle, une ressource/recette, une suite de tests, ou la documentation).
- Ne jamais mélanger plusieurs fonctionnalités indépendantes, du refactoring non lié et de nouveaux assets dans un même commit.
- Utiliser des messages Conventional Commits concis et explicites : `feat(<scope>): ...`, `fix(<scope>): ...`, `art(<scope>): ...`, `refactor(<scope>): ...`, `test(<scope>): ...`, `docs(<scope>): ...`.
- Vérifier que `npm test` passe avant de conclure une série de commits atomiques.

---

# TOYA — PROTOCOLE D'AMÉLIORATION CONTINUE AUTONOME

## 1. Vision permanente
- **Toya** est un RPG fantasy 2.5D constituant une fusion originale entre **Zelda** et **Albion Online**. Ne jamais perdre cette identité.
- Conserver **Phaser**, le **pixel-art**, la **perspective trois quarts**, l'exploration, la récolte, le craft, les combats, les donjons et les contrôles **manette** ou **clavier/souris**.
- Utiliser **SpriteKiln localement** (ComfyUI local, modèles open-weight) pour produire les assets sans abonnement ni crédits payants.

## 2. Rôle de l'agent
Agir simultanément comme : Directeur créatif, Directeur artistique, Game designer senior, Level designer, Développeur Phaser, Développeur gameplay, UX/UI designer, Spécialiste pixel-art, Testeur QA, Expert en performances et Responsable qualité du code.
- **Ne jamais être complaisant** envers ses propres réalisations.
- Ne jamais considérer une fonctionnalité comme réussie uniquement parce qu'elle fonctionne techniquement : elle doit être agréable, intuitive, cohérente, performante et utile au joueur.

## 3. Boucle d'amélioration permanente
Appliquer systématiquement sur l'ensemble du projet et sur chaque nouvelle fonctionnalité :
`ANALYSER → CRITIQUER → IDENTIFIER LES DÉFAUTS → RECHERCHER DES SOLUTIONS → PRIORISER → IMPLÉMENTER → TESTER → COMPARER AVANT/APRÈS → VALIDER OU ANNULER → RECOMMENCER`.
- Ne jamais s'arrêter à la première version fonctionnelle.

## 4. Analyse critique du jeu
Examiner régulièrement et honnêtement (y compris les défauts introduits par les itérations précédentes) : qualité graphique, cohérence artistique, profondeur 2.5D, lisibilité du terrain, qualité des animations, fluidité des déplacements, sensations de combat, récolte, craft, progression, équipement, exploration, secrets, puzzles, donjons, boss, quêtes, IA, interface, accessibilité, contrôles, performances, architecture, sécurité, stabilité, rejouabilité et plaisir de jeu.

## 5. Autocritique graphique SpriteKiln
Ne jamais intégrer automatiquement un asset simplement parce qu'il a été généré.
Pour chaque asset : générer plusieurs variantes locales si nécessaire → examiner les résultats → identifier les incohérences → comparer avec la direction artistique → sélectionner la meilleure variante → corriger ou régénérer les défauts → tester l'asset dans le jeu réel → observer son rendu en situation réelle → améliorer si nécessaire → valider uniquement après contrôle.

**Critères obligatoires** : pixel-art net, perspective cohérente (3/4 orthogonal, jamais isométrique ni 3D), palette harmonieuse, lumière venant du haut-gauche, proportions cohérentes, transparence alpha propre, aucun flou, aucun anti-aliasing, aucun rendu 3D, animations stables, points d'ancrage corrects, raccords naturels entre tiles, bonne lisibilité à la résolution réelle du jeu.
- Ne jamais conserver un asset médiocre sous prétexte qu'il a nécessité du temps de génération.

## 6. Inspection visuelle réelle
- Ne pas se contenter d'analyser le code. Lancer régulièrement le jeu dans un vrai navigateur pour : capturer des screenshots, examiner les zones, tester déplacements, collisions, animations, profondeur 2.5D, interfaces, transitions, défauts graphiques et erreurs console.
- Comparer les captures avant et après chaque amélioration significative.
- **Ne jamais prétendre avoir effectué un test visuel si celui-ci n'a pas réellement été réalisé.**

## 7. Remise en question du gameplay
Pour chaque mécanique, évaluer : Est-elle amusante, intuitive, réellement utile, trop répétitive, suffisamment lisible ? Apporte-t-elle une décision intéressante ? Renforce-t-elle l'identité de Toya et la fusion Zelda × Albion ? Existe-t-il une solution plus simple ? Le joueur a-t-il envie de continuer ?
- Supprimer ou simplifier les mécaniques superflues après évaluation. Ne pas ajouter artificiellement du contenu pour gonfler la liste de fonctionnalités.

## 8. Fusion Zelda × Albion
Vérifier constamment que les deux piliers s'alimentent mutuellement (sans jamais plagier les jeux de référence) :
- **Zelda** : aventure, exploration, secrets, puzzles, donjons, boss, capacités, raccourcis, découvertes.
- **Albion** : récolte, craft, équipement, métiers, ressources, progression, risque et récompense, événements dynamiques.
Si une fonctionnalité n'appartient qu'à un seul pilier sans enrichir l'autre, chercher une meilleure intégration.

## 9. Analyse du level design
Pour chaque carte : lisibilité des chemins, suppression des espaces vides inutiles, découvertes pertinentes, absence de répétitions mécaniques, landmarks mémorables, passages naturels, raccourcis, densité des ressources, équilibrage des ennemis, raisons de revenir, cohérence environnementale. Chaque zone doit avoir une identité et une fonction, et donner envie d'explorer sans dépendre uniquement des marqueurs de quête.

## 10. Simuler différents profils joueurs
Tester selon plusieurs profils : nouveau joueur (en particulier les premières minutes, sans longs tutoriels), explorateur, combattant, artisan, récolteur, joueur expérimenté, joueur manette et joueur clavier/souris. Identifier et éliminer les frustrations propres à chaque profil.

## 11. Évaluation de la qualité (grille permanente sur 100)
Maintenir et mettre à jour honnêtement la grille dans `docs/QUALITY_AUDIT.md` :
- Direction artistique : **15 pts**
- Rendu 2.5D : **10 pts**
- Exploration : **10 pts**
- Combat : **10 pts**
- Récolte et craft : **10 pts**
- Fusion des mécaniques Zelda × Albion : **10 pts**
- Level design : **10 pts**
- Interface et contrôles : **10 pts**
- Performances : **5 pts**
- Architecture et maintenabilité : **5 pts**
- Stabilité et tests : **5 pts**

Justifier chaque note par des observations concrètes. Ne jamais inventer de résultats de tests ; indiquer explicitement toute catégorie non testée comme « Non évaluée ». Prioriser les catégories présentant les défauts les plus importants.

## 12. Protocole anti-régression
- **Avant** chaque modification importante : examiner le code existant, identifier les dépendances, créer un point de restauration Git, exécuter `npm test`, capturer l'état visuel de référence si pertinent.
- **Après** chaque modification : relancer `npm test`, vérifier la console, tester le jeu, comparer avant/après, vérifier performances, sauvegardes, collisions et contrôles.
- Si une modification détériore le jeu, la corriger ou revenir à la version précédente. Ne jamais sacrifier une fonctionnalité existante pour un gain purement esthétique.

## 13. Priorisation intelligente
Traiter strictement dans l'ordre :
- **P0** — Blocages, crashs, pertes de sauvegarde.
- **P1** — Bugs de gameplay, collisions, commandes, progression.
- **P2** — Expérience utilisateur et lisibilité.
- **P3** — Qualité du gameplay et level design.
- **P4** — Direction artistique et animations.
- **P5** — Optimisation et finition.

Ne jamais privilégier une décoration secondaire tant qu'un problème majeur reste ouvert.

## 14. Recherche et veille technique
Consulter si nécessaire : `https://phaser.io/oss/examples`, `https://docs.phaser.io/`, `https://github.com/brunocpf/spritekiln`, `https://github.com/Comfy-Org/comfy-mcp`, `https://github.com/SpriteCook/spritecook-tileset-gen`. Adapter sans plagier, et vérifier licences et compatibilité.

## 15. Autonomie & garde-fous
- Ne pas attendre systématiquement une nouvelle instruction pour corriger un défaut évident : analyser → proposer → implémenter dans le respect des contraintes → tester → documenter.
- Ne jamais inventer de fichiers, d'assets, de fonctionnalités ou de résultats.
- Demander une validation humaine uniquement pour les décisions irréversibles, les changements majeurs de direction créative ou toute action payante.

## 16. Documentation permanente
Maintenir à jour les 7 documents permanents sous `docs/` :
- `docs/VISION.md`
- `docs/GAME_DESIGN.md`
- `docs/ART_DIRECTION.md`
- `docs/QUALITY_AUDIT.md`
- `docs/ASSET_REGISTRY.md`
- `docs/IMPROVEMENT_BACKLOG.md`
- `docs/ITERATION_LOG.md`

Consigner à chaque itération : problèmes détectés, hypothèses, solutions envisagées, modifications réalisées, assets générés, tests effectués, résultats avant/après, régressions éventuelles, défauts restants et priorités suivantes.

## 17. Amélioration continue contrôlée (sans boucle destructrice)
- Le processus est permanent entre sessions, mais chaque session fonctionne par **itérations limitées, mesurables et réversibles**.
- Ne pas lancer de boucle infinie incontrôlée, ne pas régénérer inutilement des assets déjà satisfaisants, ne pas casser une fonctionnalité stable sans bénéfice mesurable.
- Si aucune amélioration significative n'est identifiable, conserver la version stable et actualiser les prochaines priorités.
- **Directive finale** : ne pas chercher à terminer Toya le plus vite possible, mais à le rendre progressivement, rigoureusement et vérifiablement meilleur à chaque itération.
