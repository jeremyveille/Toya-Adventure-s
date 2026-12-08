# TOYA — Game Design du Mode Plateforme 2D & Donjon « Les Profondeurs Oubliées »

## 1. Vision & Synergie Zelda × Albion

Le mode `PlatformerScene` enrichit **Toya Adventure's** sans dénaturer son cœur **RPG 2.5D top-down** : la carte du monde (`Clairiere`, `Village`, `AncientSanctuary`) reste entièrement top-down (`gravity: { y: 0 }` dans `main.js`), tandis que certains passages souterrains basculent ponctuellement vers une **vue latérale 2D** dédiée à la verticalité, aux sauts, à l'escalade, aux pièges rythmés et aux énigmes de mécanismes.

### Boucle hybride Zelda × Albion
| Pilier | Rôle dans « Les Profondeurs Oubliées » | Retour concret dans le RPG 2.5D |
|---|---|---|
| **Zelda (Aventure & Donjon)** | Descente par trappe dans le `AncientSanctuary`, exploration verticale (`70 × 16` tuiles), alcôve secrète, énigme à 2 leviers (`lever_west` + `lever_east`) déverrouillant `door_depths_sanctum`, combat temps réel en vue latérale. | Progression de la quête `QuestsData.forgotten_depths` (`descend_depths` → `unlock_sanctum_gate` → `return_to_sanctuary`), récompense finale (`+100 XP`, `+45 Or`, `Potion de Soin ×2`) et ouverture narrative du Sanctuaire. |
| **Albion (Récolte, Craft & Équipement)** | Coffre secret (`secret_chest_depths`) et butin d'ennemis fournissant `Cristal Runique` (`crystal`), `Minerai de Cuivre` (`copper`), `Potion de Soin`, `Fibre sauvage`, `Herbe Médicinale`, Or et XP. | Les ressources rares ramenées financent directement la forge de Borin et l'Autel Runique du Sanctuaire (`Épée de Fer` +18 ATQ, `Amulette Solaire` +5 ATQ / +4 DEF), tandis que l'équipement, les compétences (`blade_mastery`, `whirlwind_wide`, `runic_power`, `light_step`) et le niveau de Toya s'appliquent en temps réel des deux côtés. |

- **Durée cible** : **3 à 5 minutes** pour un parcours complet (secret inclus).
- **Continuité d'état** : aucune statistique dupliquée ; `PlatformerScene` lit et écrit directement dans `window.gameState` (`player`, `inventory`, `equipment`, `quests`, `worldFlags`, `unlockedSkills`, `accessibility`).

---

## 2. Parcours Détaillé des 10 Étapes (« Les Profondeurs Oubliées »)

Carte : `PlatformerMapsData.forgotten_depths` (`src/maps/platformer_maps.js`) — `70` colonnes × `16` lignes à `tileSize: 64` (`4480 × 1024 px`), `gravityY: 980`, `pitKillY: 760`.

| Étape | Zone (`zones`) | Coordonnées clés | Intention de Level Design & Accessibilité |
|---|---|---|---|
| **1. Entrée 2.5D** | `AncientSanctuary` (`src/maps/maps.js`) | `platformerPassages[0]` : trappe `prop_ladder_hatch_down` en `(10.5, 2.0)`, remontée `prop_ladder_hatch_up` en `(4.0, 2.3)` | Toya clique la trappe (ou appuie sur `[E]`), sauvegarde son état (si consentement RGPD), entend `step_stone` et descend avec un fondu au noir de `300 ms`. |
| **2. Descente par échelle** | `depths_entry` (cols `0..7`) | `spawn: (352, 160)` sur `ladder_entry` (`x: 352, topY: 160, bottomY: 448`) | Positionné à `x = 352, y = 160` pour rester totalement dégagé de la fiche joueur HUD (`x: 10..300, y: 10..145`). Apprentissage immédiat de la descente d'échelle au clic ou `[S]/[Bas]`. Checkpoint initial sûr en `(416, 448)`. |
| **3. Transition latérale** | `depths_intro` (cols `8..12`) | Sol `row 7` (`y = 448`), `crystal_intro_1/2` | Galerie calme présentant la parallaxe 3 couches (`0.1 / 0.28 / 0.48`), les cristaux bioluminescents et le déplacement latéral fluide (`230 px/s`, sprint `300 px/s`). |
| **4. Apprentissage du saut** | `depths_jumps` (cols `13..22`) | Paliers `-` unidirectionnels (`row 6` cols `14..15`, `row 5` cols `17..19`), rebord `=` (`row 6` cols `21..22`), `depths_slime_1` (`col 19, row 7`) | **Zéro fosse mortelle** : un saut raté retombe sur le sol plein `row 7` (`y = 448`). Permet d'expérimenter la prévisualisation d'arc à la souris, le saut manuel et un premier Slime (`30 PV`, `8 ATQ`) en terrain sûr. |
| **5. Plateformes mobiles + Chemin alternatif** | `depths_crossing` (cols `23..33`) | Route haute : `plat_move_1` (X `1680 ± 80, y: 396`) → `plat_move_2` (Y `1960, y: 368 ± 44`). Route basse : `ladder_alt_1` (`x: 1504, 384→576`) → passerelle `row 9` (`y = 576`, sauts de `64 px`) → `ladder_alt_2` (`x: 2144, 576→448`). | Double voie anti-blocage : les joueurs préférant éviter le timing des plateformes mobiles descendent `ladder_alt_1` vers une passerelle basse à petits sauts triviaux (`1 tuile = 64 px`) au-dessus de la fosse `pit_crossing` (`row 12`). |
| **6. Pièges rythmés** | `depths_traps` (cols `34..43`) | `trap_timed_1` (`x: 2336, phase 0 ms`) et `trap_timed_2` (`x: 2560, phase 1400 ms`) au sol `row 7`, plus `plat_over_1` (`x: 2304, y: 362`) et `plat_over_2` (`x: 2592, y: 362`) | Cycle `2800 ms` : rétracté (`frame 0`) → télégraphe ambré `650 ms` (`frame 1`, inoffensif) → pics sortis `1050 ms` (`frame 2`, `15` dégâts + rebond). Les plateformes unidirectionnelles aériennes offrent un contournement sûr. |
| **7. Secret facultatif & coffre** | `depths_secret` (cols `38..45, rows 1..3`) | `ladder_secret` (`x: 2464, 192→448`), `depths_spider_1` (`x: 2656, y: 192`), `secret_chest_depths` (`x: 2848, y: 192`) | Accessible depuis `ladder_secret` entre `plat_over_1` et `plat_over_2`. Garde : Araignée (`36 PV`). Récompense RPG : `Cristal Runique ×2`, `Minerai de Cuivre ×3`, `Potion de Soin ×2`, `45 Or`, `+60 XP`. |
| **8. Point de contrôle** | `depths_checkpoint` (cols `43..45`) | `cp_depths_mid` « Brasero du Milieu » (`x: 2848, y: 448, healAmount: 35`) | Allume le brasero animé (`frames 1↔2`), soigne `+35 PV` à la première activation, met à jour l'indicateur HUD `Pt: Brasero du …` et enregistre le point de réapparition dans `activePlatformerContext`. |
| **9. Énigme de mécanisme & Combat** | `depths_mechanism` (cols `46..62`) | `lever_west` (`x: 3168, y: 448`) + `depths_skeleton_1` (`55 PV`), `ladder_puzzle` (`x: 3488`) + `plat_puzzle_step` (`x: 3392, y: 362`), `lever_east` (`x: 3680, y: 256`) + `depths_spirit_1` (`50 PV`, projectiles), `door_depths_sanctum` (`x: 4000, y: 352`) | L'activation des 2 leviers (clic, `[E]` ou coup d'épée) incrémente `unlock_sanctum_gate` (`0/2 → 2/2`), persiste `depths_lever_west/east` dans `worldFlags` et ouvre la porte runique (`depths_door_sanctum_open`). |
| **10. Sortie vers le Sanctuaire 2.5D** | `depths_exit` (cols `63..69`) | `ladder_exit` (`x: 4256, 192→448`), `exit_portal_sanctuary` (`x: 4256, y: 192`) | Remontée sur la plateforme d'arche, validation de `depths_exit_sanctuary` et `forgotten_depths_completed`, puis retour dans `AncientSanctuary` en `{ x: 4.0, y: 3.1 }` près de la trappe de remontée. |

---

## 3. Contrôles 100 % Souris, Game Feel & Accessibilité

### Ergonomie 100 % Souris (et alternatives Clavier / Manette)
1. **Déplacement au sol** : clic gauche sur le sol pour rejoindre le point ; clic gauche maintenu (`_isHoldingMove`) pour suivre le curseur en continu tant qu'aucun obstacle ne bloque.
2. **Saut avec prévisualisation balistique** : le survol d'une terrasse accessible ou séparée par un gouffre trace une **trajectoire en pointillés pixel-art** et un réticule d'atterrissage (`#8ae645` vert si saut direct, `#ffe37d` jaune si marche puis saut ou routage par échelle, `#ff5252` rouge si obstrué/hors de portée). Un clic gauche exécute automatiquement l'approche jusqu'à `takeoffX` et le saut.
3. **Intercept dynamique de plateforme mobile** : cliquer une `PlatformerMovingPlatform` amène Toya au bord (`takeoffX`), patiente si nécessaire et recalcule `computeJumpArc` en direct selon la position et vitesse de la plateforme avant de décoller.
4. **Navigation multi-segments** : cliquer une zone en hauteur (alcôve secrète, `lever_east`, `exit_portal_sanctuary`) enchaîne automatiquement `walk → ladder → walk/jump` via le graphe d'échelles et de surfaces (`_findMultiSegmentRoute`).
5. **Bouton Saut manuel & Compétences HUD** : le bouton `Saut` (`x: 526, y: 544, 68×42`) déclenche un saut immédiat (compatible coyote time / jump buffer), et la barre d'action (`ActionBar`) reste entièrement cliquable (`Frappe`, `Tourbillon`, `Onde Runique` ciblée, `Esquive`, `Soin`).
6. **Clic Droit & Annulation** : clic droit annule immédiatement le ciblage d'AoE (`runic_wave`) ou tout déplacement automatique actif ; sinon, déclenche une **esquive directionnelle** vers le curseur. Toute touche directionnelle manuelle (`ZQSD` / `WASD` / Flèches / Manette) ou saut manuel annule instantanément la navigation automatique.

### Physique & Game Feel (`GameConfig.platformerDefaults`)
- **Gravité locale** : `gravityY = 980 px/s²` ; vitesse de marche `230 px/s` (`sprintSpeed: 300 px/s`), accélération sol `1850` / décélération `2200`, contrôle aérien (`airAccel: 1200`, `airDecel: 420`).
- **Saut réactif** : `jumpVelocity = -490 px/s` (hauteur max `~122.5 px`, tous les écarts du donjon plafonnés à `<= 180 px` horizontal et `<= 112 px` vertical), **coyote time `115 ms`**, **jump buffer `135 ms`**, et **saut à hauteur variable** (`jumpCutMultiplier: 0.55` au relâchement anticipé).
- **Caméra & retours sensoriels** : suivi fluide avec **anticipation horizontale** (`cameraLookaheadPx: 56`, lerp `0.12`, `roundPixels: true`), particules pixel-art de poussière/étincelles (désactivées si `reducedMotion`), secousses légères paramétrables, et **7 SFX dédiés** dans `AudioManager` (`jump`, `land`, `climb`, `lever`, `door_open`, `checkpoint`, `trap`).

### Garde-fous Anti-Blocage & Accessibilité
- **Assistance au saut (`Aide Saut` / `jumpAssistEnabled`)** : activable à tout moment depuis le panneau HUD haut-droite (`Aide Saut: OFF/ON`) ou l'onglet Options (`HybridUIManager`) ; élargit de `+18 %` les tolérances du solveur balistique et porte l'accroche automatique aux rebords (`ledgeSnapPx`) de `6 px` à `14 px`.
- **Chute en fosse (`pitKillY`)** : retire `min(15, curHp)` PV via la formule déterministe `curHp > 15 ? Math.max(15, curHp - 15) : 0` ; si `nextHp > 0`, réapparition immédiate au checkpoint actif avec `1000 ms` d'invulnérabilité, sans aucune perte d'équipement, d'inventaire ni de leviers déjà actionnés.
- **Défaite à `0 PV`** : ouverture de la modale de défaite ; le bouton `Réapparaître au point sûr` restaure `100 %` PV/PM/Endurance au checkpoint actif tout en conservant les portes déverrouillées et les objets acquis.
- **Gel physique sous UI** : toute modale, menu ou dialogue met en pause la physique de `PlatformerScene` afin d'empêcher toute chute ou dégât pendant la lecture.

---

## 4. Direction Artistique & Itération Visuelle (Phase A → Phase B)

### Contraintes visuelles
- **Pixel-art 16/32-bit net** : `pixelArt: true`, `antialias: false`, `roundPixels: true`, `FilterMode.NEAREST`.
- **Palette unifiée** : `Toya Reference Hearth & Emerald 56` (`scripts/spritekiln/art_direction.json`), contours chauds `#1a1418`, source de lumière constante **haut-gauche**, alpha strictement binaire (`0` ou `255`) pour tous les sprites indépendants.

### Démarche itérative réalisée
1. **Phase A (Validation gameplay & physique)** : validation complète du solveur balistique, des collisions unidirectionnelles, des plateformes mobiles et de la navigation 100 % souris sur textures temporaires légères (`docs/screenshots/platformer/before_*.png`), correction immédiate du positionnement du puits d'entrée hors fiche joueur HUD (`x: 352, y: 160`) et de l'API Phaser 3.55.2 `.body`.
2. **Phase B (Remplacement intégral par assets pixel-art)** : ComfyUI local étant hors-ligne (`127.0.0.1:8188` inactif), le générateur déterministe `scripts/spritekiln/generate_platformer_assets.js` (basé sur `png_utils.js` et `art_direction.json`) a produit **20 assets pixel-art** enregistrés dans `src/data/assets.js` et validés à **`265 / 265 PASS`** par `node scripts/spritekiln/validate_assets.js` :
   - **Toya vue latérale** : `assets/characters/toya_platformer_sheet.png` (`384×384`, frames `64×96`, 24 frames : `0..1` idle, `2..5` marche/course, `6..8` saut, `9..10` chute, `11` atterrissage, `12..15` escalade, `16..17` esquive, `18..21` attaque, `22` hurt, `23` défaite).
   - **Ennemis vue latérale (6 frames chacun : `0` idle, `1..2` marche, `3` télégraphe, `4` attaque, `5` hurt)** : `enemy_slime_side_sheet.png` (`288×48`), `enemy_spider_side_sheet.png` (`288×48`), `enemy_skeleton_side_sheet.png` (`576×96`), `enemy_ancient_spirit_side_sheet.png` (`576×96`).
   - **Tileset, parallaxes & mécanismes** : `platformer_cavern_64.png` (`512×64`, 8 tuiles sans couture), `bg_cavern_far.png` (opaque) + `bg_cavern_mid.png` / `bg_cavern_near.png` (fond transparent alpha `0`), `moving_platform.png`, `ladder_64.png`, `chain_tile.png`, `spikes_sheet.png`, `lever_sheet.png`, `locked_door_sheet.png`, `checkpoint_brazier_sheet.png`, `crystal_cluster.png`, `exit_portal.png`, ainsi que les trappes 2.5D `ladder_hatch_down.png` et `ladder_hatch_up.png`.
