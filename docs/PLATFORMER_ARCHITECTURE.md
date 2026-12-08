# TOYA — Architecture Technique du Mode Plateforme (`PlatformerScene`)

## 1. Principes & Contraintes d'Architecture

L'extension plateforme s'intègre dans le socle **JS vanilla sans ESM ni bundler** (`index.html` charge les scripts globaux dans l'ordre exact avant `main.js`) et conserve la parité **Navigateur (`window.*`) / Node CommonJS (`module.exports`)** pour la suite de tests headless (`tests/helpers/HeadlessPhaser.js`).

### Cartographie des fichiers
- **Données & configuration** :
  - `src/data/config.js` : bloc `GameConfig.platformerDefaults` et `GameConfig.initialAccessibility.jumpAssistEnabled`.
  - `src/data/quests.js` : quête `QuestsData.forgotten_depths` (`3` étapes : `descend_depths`, `unlock_sanctum_gate` avec `countNeeded: 2`, `return_to_sanctuary`).
  - `src/data/assets.js` : 20 entrées Phase B (`toya_platformer_sheet`, `platformer_cavern_64`, `bg_cavern_far/mid/near`, props mécaniques, 4 spritesheets ennemis vue latérale) chargées par `preloadSceneAssets`.
  - `src/maps/maps.js` : `MapsData.AncientSanctuary.platformerPassages` (`forgotten_depths_entry`).
  - `src/maps/platformer_maps.js` : catalogue `PlatformerMapsData` (`forgotten_depths` `70×16`, `tileSize: 64`).
- **Moteur plateforme réutilisable** :
  - `src/platformer/PlatformerComponents.js` : 8 classes réutilisables (`PlatformerMovingPlatform`, `PlatformerLadder`, `PlatformerHazard`, `PlatformerLever`, `PlatformerLockedDoor`, `PlatformerCheckpoint`, `PlatformerSecretChest`, `PlatformerEnemy`).
  - `src/platformer/PlatformerNavManager.js` : navigation 100 % souris dédiée à la gravité (`computeJumpArc`, `_simulateTrajectory`, `_findMultiSegmentRoute`, intercept dynamique de plateformes mobiles).
  - `src/scenes/PlatformerScene.js` : scène Phaser `3.55.2` (`super('PlatformerScene')`) pilotée par les données.
- **Intégration RPG & HUD hybride** :
  - `src/scenes/WorldScene.js` : `createPlatformerPassage`, `enterPlatformerDungeon`, `_fromPlatformer`.
  - `src/scenes/HUDScene.js` : `setPlatformerMode`, `_getActiveGameplayScene`, `_bindGameplayEvents` (12 événements), `_ensurePlatformerHudElements`, `_handleManualLoad`.
  - `src/ui/UIManager.js`, `src/ui/ActionBar.js`, `src/ui/dom/HybridUIManager.js`, `src/ui/dom/InputContextController.js` : routage vers la scène gameplay active (`_platformerScene` ou `WorldScene`) et vue `CARTE` adaptée.
  - `src/managers/GameManager.js` : état partagé sans duplication + validation RGPD de `platformerProgress`, `activePlatformerContext` et `accessibility.jumpAssistEnabled`.
  - `src/managers/AudioManager.js` : préservation des `6` pistes `AUDIO_TRACKS` + `7` SFX Web Audio (`jump`, `land`, `climb`, `lever`, `door_open`, `checkpoint`, `trap`).

---

## 2. Isolation de la Gravité & Contrat Phaser 3.55.2

### Isolation stricte de la gravité
- `main.js` conserve `physics.arcade.gravity: { y: 0 }` globalement.
- `PlatformerScene.create()` applique `this.physics.world.setGravity(0, this.gravityY)` (`980`) **uniquement sur le monde physique local de `PlatformerScene`**.
- `PlatformerScene._cleanupPlatformerSystems()` (lié en `once` sur `shutdown` et `destroy`) réinitialise `this.physics.world.setGravity(0, 0)`, reprend la physique si une modale était ouverte, et détruit tous les écouteurs, timers, graphismes et composants. `WorldScene.physics.world.gravity.y` reste strictement égal à `0`.

### Contrat Arcade Physics Phaser 3.55.2 sur `.body`
Dans Phaser `3.55.2`, un objet créé via `scene.add.sprite(...)`, `scene.add.zone(...)` ou `scene.add.circle(...)` puis enrichi par `scene.physics.add.existing(obj, isStatic)` reste un `Phaser.GameObjects.*` (et non un `Phaser.Physics.Arcade.Sprite`). En conséquence :
- Tous les réglages physiques dans `PlatformerComponents.js` passent par les helpers dédiés sur `obj.body` : `_setBodyImmovable`, `_setBodyCollideWorldBounds`, `_setBodyGravityEnabled`, `_setBodyEnable`, `_setBodyVelocity`, `_setBodyMaxVelocity`, `_setBodyBounce`.
- `PlatformerMovingPlatform` compense les facteurs d'échelle lors du dimensionnement dynamique : `body.setSize(this.width / sx, this.height / sy)`.
- `PlatformerLockedDoor` (`StaticBody`) conserve ses dimensions issues de `setDisplaySize(this.width, this.height)` avant `add.existing(..., true)` sans appeler `StaticBody.setSize` avec division d'échelle.
- `_getBodyBounds(obj)` lit d'abord `b.left`, `b.top`, `b.right`, `b.bottom` (compatibles `Body`, `StaticBody` et `ArcadeBody` headless) et, en repli, appelle toujours `b.getBounds({})` avec un objet cible explicite (requis par `Phaser.Physics.Arcade.Body.getBounds(obj)` en 3.55.2).

---

## 3. Composants Réutilisables & Callbacks Unidirectionnels

Chaque composant de `PlatformerComponents` accepte `(scene, config)`, expose `getBounds()`, `update(time, deltaMs)` et `destroy()`, et privilégie les textures Phase B de `ASSET_MANIFEST` (avec repli procédural uniquement si `!scene.textures.exists(key)` en test headless) :

| Classe | Rôle & Mécanique Clé |
|---|---|
| `PlatformerMovingPlatform` | Mouvement sinusoïdal `axis: 'x'|'y'`, calcul `(dx, dy)` par frame, portage fluide via `carryPlayer(player)` et `oneWayProcessCallback(player, platSprite)` vérifiant `velocity.y >= 0` et `player._prevBodyBottom <= platTop + 12`. Support décoratif par chaînes `platformer_chain_tile`. |
| `PlatformerLadder` | Zone de détection `[topY - 8, bottomY]` et `topCap` unidirectionnel (`topCapProcessCallback`) qui reste solide sous les pieds de Toya tant que `!player._isClimbing && !player._wantsDescendLadder && prevBottom <= topY + 12`. |
| `PlatformerHazard` | Machine d'états déterministe pour `timed_spikes` : `retracted` (`frame 0`) → `telegraph` (`frame 1`, inoffensif) → `active` (`frame 2`, dégâts + recul vertical). Supporte aussi `spikes` et `pit`. |
| `PlatformerLever` & `PlatformerLockedDoor` | Activation idempotente (`worldFlags[flag] = true`), notification de la porte cible (`notifyLever`), objectif de quête (`depths_gate_unlocked`), ouverture avec désactivation du `StaticBody` (`_setBodyEnable(this.body, false)`). État restauré automatiquement au chargement si déjà activé. |
| `PlatformerCheckpoint` | Brasero animé (`frames 1↔2` hors `reducedMotion`), mise à jour de `scene.activeCheckpoint`, soin `+35 PV` à la première activation, synchronisation avec `gameState.platformerProgress.checkpoints` et `activePlatformerContext`. |
| `PlatformerSecretChest` | Ouverture idempotente (`worldFlags[flag] = true`), ajout direct dans `window.gameState` (`items`, `gold`, `xp` + `checkLevelUp()`), événement `InventoryUpdated`. |
| `PlatformerEnemy` | Archétypes `slime`, `spider`, `skeleton`, `ancient_spirit` (sans gravité + projectiles magiques dans `scene.enemyProjectiles`). Patrouille bornée `[patrolMinX, patrolMaxX]`, aggro sur bande verticale `<= 108 px`, télégraphe (`frame 3`), attaque (`frame 4`), hurt/knockback/hitstop (`frame 5`), barre de PV dynamique et butin RPG direct. |

---

## 4. Navigation 100 % Souris (`PlatformerNavManager`)

`PlatformerNavManager` remplace entièrement `PathfindingManager` (qui reste strictement réservé au 2.5D top-down) :
1. **Construction des surfaces (`getStandableSurfaces`)** : fusionne les spans horizontaux praticables de `layoutText` (`#`, `=`, `_`), les tuiles `-`, `mapData.oneWayPlatforms`, les `ladder_cap` et les `movingPlatforms` dynamiques.
2. **Solveur balistique (`computeJumpArc`)** : échantillonne des positions de décollage le long de la surface porteuse courante (`takeoffCandidates`), résout la parabole sous `gravityY`, `jumpVelocity` et `moveSpeed`, puis simule pas à pas (`dt = 0.03 s`, `tMax = 1.6 s`) les collisions tête/torse (`isSolidAt`) et la fenêtre d'atterrissage.
3. **Intercept dynamique des plateformes mobiles** : le plan `wait_and_jump_moving` amène Toya au bord de départ (`takeoffX`), attend que la plateforme entre dans la fenêtre atteignable en réévaluant `computeJumpArc(..., { takeoffOnlyAtCurrentX: true })` avec prédiction `platVx`, puis déclenche `executeAutoJump`.
4. **Routage multi-segments (`_findMultiSegmentRoute`)** : enchaîne `walk → ladder → walk/jump` via une recherche de plus court chemin sur les nœuds échelles/surfaces pour atteindre des cibles en hauteur au-delà d'un saut simple.
5. **Annulation immédiate (`cancelAutoAction`)** : interrompt tout plan automatique sur touche directionnelle manuelle, saut manuel, esquive, clic droit ou nouveau clic gauche.

---

## 5. Transitions Bidirectionnelles, État Partagé & HUD Hybride

### Cycle de transition `WorldScene ↔ PlatformerScene`
1. **Descente (`WorldScene.enterPlatformerDungeon`)** : garde anti-double-transition `_isTransitioning`, sauvegarde `window.gameState.save()`, gel du joueur, SFX `step_stone`, `cameras.main.fadeOut(300)` puis `time.delayedCall(300, () => this.scene.start('PlatformerScene', payload))`. `WorldScene` exécute son `_cleanupSceneSystems()` sur `shutdown`.
2. **En donjon (`PlatformerScene.create`)** : démarre/synchronise `forgotten_depths` dans `gameState`, remplit `gs.activePlatformerContext`, lance la piste `'dungeon'` sur `AudioManager`, et active `hud.setPlatformerMode(true, this)` (gérant aussi le lancement asynchrone via `hud.events.once('create', ...)`).
3. **Remontée (`PlatformerScene.exitToWorld`)** : garde `_isExiting`, valide `depths_exit_sanctuary`, marque `worldFlags.forgotten_depths_completed = true`, ajoute `dungeonId` à `platformerProgress.clearedDungeons`, réinitialise `activePlatformerContext = null`, sauvegarde, appelle `hud.setPlatformerMode(false)`, stoppe `HUDScene` et relance `WorldScene` avec `{ map: returnMap, spawn: returnSpawn, fromPlatformer: true }` (`fadeIn(300)`).

### Mode HUD Plateforme & Sauvegarde RGPD
- **`HUDScene.setPlatformerMode(enabled, platformerScene)`** :
  - Détache et réattache proprement les **12 événements gameplay** (`StartDialogue`, `DiscoveryBanner`, `ZoneChanged`, `PromptUpdate`, `InventoryUpdated`, `QuestUpdated`, `EquipmentUpdated`, `HudDirty`, `OpenWorkbench`, `OpenShop`, `TargetSelected`, `PlayerDefeated`) entre `WorldScene` et `PlatformerScene`.
  - Masque `Minimap`, affiche le panneau compact haut-droite (`Profondeurs`, checkpoint actif, bouton `Aide Saut: ON/OFF` enregistré auprès d'`UIManager`) et le bouton `Saut` (`526, 544, 68×42`).
  - Protège `HUDScene.update()` contre le double polling d'`InputManager` (puisque `PlatformerScene.update()` appelle déjà `im.update(now)` et `im.endFrame()`).
  - Adapte l'onglet `CARTE` (`HybridUIManager._renderPlatformerMapView` et repli Canvas) pour afficher le schéma des « Profondeurs Oubliées » sans bouton top-down `Aller`.
- **Validation de sauvegarde (`GameManager`)** :
  - `save()` reste strictement conditionné à `localStorage.rpg_save_consent === 'true'`.
  - `load()` nettoie `platformerProgress` (`_sanitizePlatformerProgress`), `activePlatformerContext` (`_sanitizeActivePlatformerContext`) et `accessibility.jumpAssistEnabled`.
  - `HUDScene._handleManualLoad()` et le menu principal relancent directement `PlatformerScene` au checkpoint sauvegardé si `activePlatformerContext` est valide.
- **Parité tests headless (`tests/helpers/HeadlessPhaser.js`)** : émule `ArcadeBody` (`gravity`, `allowGravity`, `acceleration`, `drag`, `maxVelocity`, `blocked`, `onFloor()`), `ArcadePhysics.step(dtSec)` avec intégration AABB + `oneWay` `processCallback`, `TileSprite`, `CameraMock.setFollowOffset`, `PhaserMath.Linear`, et enregistre `PlatformerMapsData`, `PlatformerComponents`, `PlatformerNavManager` et `PlatformerScene` dans `createSceneHarness()`.
