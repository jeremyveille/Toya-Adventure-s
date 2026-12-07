# TOYA — Architecture Hybride Phaser / HTML-CSS

## 1. Vision & Justification Architecturale (R1)

**Toya Adventure's** repose sur un moteur **Phaser 3.55.2** en JavaScript vanilla sans bundler, optimisé pour le rendu **pixel-art 2.5D top-down** (`800×600`, grille 64×64, perspective trois quarts). Si Phaser excelle pour le rendu du monde, l'animation des sprites, la physique Arcade et les effets spatiaux *in-world*, le dessin d'interfaces modales complexes sur `<canvas>` (menus à onglets, inventaires filtrables, fiches de recettes avec aperçu et ingrédients, infobulles dynamiques, menus contextuels) souffre de limites structurelles :
- Absence de défilement natif fluide (pagination manuelle rigide, listes tronquées à 6–7 lignes).
- Adaptation complexe aux petits écrans (mobile/tablette) et risque de débordement hors du cadre `800×600`.
- Accessibilité limitée pour les lecteurs d'écran, la navigation clavier structurée (`Tab`, piège de focus, rôles ARIA) et les champs de recherche textuelle.
- Ergonomie restreinte pour le glisser-déposer riche, les infobulles multi-colonnes et les menus contextuels inspirés de **Kaetram**.

L'architecture hybride choisie conserve **100 % du monde et du pixel-art dans Phaser**, tout en déportant les **interfaces complexes dans une couche DOM HTML/CSS (`#ui-overlay`)** superposée au `<canvas>` et pilotée par des **contrôleurs JavaScript dédiés**.

---

## 2. Principes Non Négociables & Préservation du Pixel-Art

1. **Intégrité absolue du `<canvas>` Phaser** :
   - Dimensions internes strictement verrouillées à **`800×600`**, `pixelArt: true`, `roundPixels: true`, `antialias: false`.
   - Styles CSS du `<canvas>` préservés : `image-rendering: pixelated`, `aspect-ratio: 4 / 3`, aucune propriété CSS `transform` ou `filter` appliquée sur le canvas.
   - Les icônes pixel-art affichées dans le DOM (`<img>`) conservent leur netteté via `image-rendering: pixelated; image-rendering: crisp-edges;`.
2. **Superposition DOM transparente hors interaction** :
   - `#ui-overlay` est monté dans `#game-container` au-dessus du canvas (`position: absolute; inset: 0; z-index: 20; pointer-events: none; overflow: hidden;`).
   - Tant qu'aucun widget interactif DOM (`.hybrid-modal-backdrop`, `.hybrid-context-menu`) n'est actif, `#ui-overlay` laisse passer 100 % des événements pointeur vers Phaser.
3. **Contraintes techniques du dépôt (`AGENTS.md`)** :
   - **Zéro ESM (`import`/`export`)** et **zéro dépendance `npm`** : scripts classiques exposant leurs classes/singletons sur `window` avec guard CommonJS (`if (typeof module !== 'undefined' && module.exports)`) pour l'exécution headless Node.js.
   - Chargement explicite dans `index.html` **avant `main.js`** et enregistrement dans `tests/helpers/HeadlessPhaser.js` (`setupHeadlessEnvironment`).
   - **Verrou `localStorage`** : aucune clé `localStorage` contenant `"toya"` ; conservation stricte de `rpg_save_v1`, `rpg_save_consent`, `rpg_input_prefs_v1`, `rpg_audio_muted`.
   - **Intégrité `HUDScene`** : `HUDScene.js` n'appelle jamais `Phaser.Input.Keyboard.JustDown` directement (routage via `InputManager`).

---

## 3. Cartographie des Responsabilités : Phaser vs HTML/CSS

```
+-----------------------------------------------------------------------------+
| #game-container (position: relative; 4:3)                                   |
|                                                                             |
|  +-----------------------------------------------------------------------+  |
|  | Couche 2 : #ui-overlay (HTML/CSS DOM Overlay, z-index: 20..80)        |  |
|  | - HybridUIManager (shell modal, onglets, focus trap, a11y, coord.)    |  |
|  | - InventoryController (sac scrollable, 4 slots, dblclick, DnD)        |  |
|  | - CraftingController (recettes, apercu, ingredients, lots 1/5/10)     |  |
|  | - TooltipController (infobulles riches + deltas equipement)           |  |
|  | - ContextMenuController (menus contextuels accessibles clavier/souris)|  |
|  | - InputContextController (arbitrage clics/focus + contexte monde)     |  |
|  +-----------------------------------------------------------------------+  |
|                                    ^                                        |
|           phaserToViewport() / viewportToPhaser() & Arbitrage Input         |
|                                    v                                        |
|  +-----------------------------------------------------------------------+  |
|  | Couche 1 : <canvas> Phaser 3.55.2 (800x600, pixelArt: true, z: 1)     |  |
|  | - WorldScene, BattleScene, CharacterShowcaseScene, HUDScene (leger)   |  |
|  | - TerrainRenderer, DepthSortSystem, OcclusionManager, AmbientLife     |  |
|  | - Physique Arcade, PathfindingManager, Player, Enemy, ResourceNode    |  |
|  | - Feedback in-world : textes flottants, AoE, anneaux cible, survol    |  |
|  +-----------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------+
```

### 3.1 Cœur Monde & Pixel-Art (Phaser 3.55.2)
Reste exclusivement sous la responsabilité de Phaser tout ce qui dépend de la caméra monde, de la grille 64×64, du rendu pixel-art temps réel ou de la boucle de simulation :
- **Scènes de jeu** : `WorldScene` (exploration, récolte, combat temps réel, transitions de cartes), `BattleScene` (combat au tour par tour contre le Gardien), `CharacterShowcaseScene` (galerie sprites), et le HUD d'exploration léger dans `HUDScene` en Phase 1 (portrait, barres PV/PM/END/XP, `ActionBar`, `Minimap`, `ObjectiveTracker`, dialogues PNJ, écran de défaite).
- **Systèmes 2.5D & Rendu** : `TerrainRenderer` (tuiles et autotiles), `DepthSortSystem` (Y-sorting dynamique), `OcclusionManager` (transparence derrière arbres/bâtiments), `AmbientLifeSystem` (papillons, lucioles, particules environnementales), `MapDiscoverySystem`, `PathfindingManager` (grille A* 32 px).
- **Entités & Interactions spatiales** : `Player` (sprite 8 directions + calques d'équipement `syncEquipmentLayers()`), `Enemy` (télégraphes, IA, projectiles), `ResourceNode`, `Pickup`, `InteractionManager`.
- **Feedback visuel *in-world*** : textes flottants de dégâts/soin/récolte/XP, cercles de portée et prévisualisation AoE (`runic_wave`, `whirlwind`), anneaux de ciblage, surbrillance de survol sur PNJ/ressources/ennemis.

### 3.2 Couche Overlay HTML/CSS (`#ui-overlay`) & Contrôleurs JS
Prend en charge les interfaces complexes nécessitant défilement natif, mise en page responsive, champs de saisie, accessibilité sémantique et glisser-déposer riche :

| Fichier / Module | Responsabilité principale |
|---|---|
| `src/ui/dom/hybrid-ui.css` | Design System DOM fidèle à `TOYA_PALETTE` (`ThemeManager`), mise à l'échelle `--ui-scale` / `--text-scale`, animations `reduced-motion`, breakpoints desktop/tablette/mobile. |
| `src/ui/dom/HybridUIManager.js` | Montage dans `#ui-overlay`, cycle de vie des menus modaux (`INVENTAIRE`, `CRAFTING`, `WORKBENCH`, `QUETES`, `TALENTS`, `PERSONNAGE`/`STATS`, `CARTE`, `OPTIONS`, `SHOP`, `PAUSE`), navigation par onglets, piège et restauration du focus, résolution d'icônes zéro 404, conversions `phaserToViewport`/`viewportToPhaser`, détection `isPointerOverDomUI`. |
| `src/ui/dom/InventoryController.js` | Grille scrollable du sac à dos, filtres par catégorie (`Tout`, `Ress.`, `Équip.`, `Soin`), recherche textuelle, 4 emplacements d'équipement (`weapon`, `armor`, `tool`, `accessory`), double-clic (utiliser/équiper/déséquiper) et glisser-déposer unifié par Pointer Events. |
| `src/ui/dom/CraftingController.js` | Liste scrollable des recettes (modes `CRAFTING` et `WORKBENCH` avec `highlightRecipeId`), panneau d'aperçu détaillé + comparaison face à l'équipé, ingrédients dynamiques (`possédé / requis`), sélecteur de quantité `×1` / `×5` / `×10`, calcul du max fabricable et fabrication atomique par lots. |
| `src/ui/dom/TooltipController.js` | Infobulles HTML/CSS `#hybrid-tooltip[role="tooltip"]` déclenchées au survol ET au focus clavier (`focusin`), deltas stat non uniquement colorés (`▲`, `▼`, `[✓]`), bornage viewport et pont transparent avec `TooltipManager`. |
| `src/ui/dom/ContextMenuController.js` | Menus contextuels `#hybrid-context-menu[role="menu"]` navigables clavier/souris, fermeture au clic extérieur et `Échap`, bornage viewport et pont transparent avec `ContextMenuManager`. |
| `src/ui/dom/InputContextController.js` | Arbitrage strict des pointeurs, clics, focus DOM et raccourcis clavier entre `#ui-overlay`, `UIManager`, `InputManager`, `HUDScene` et `WorldScene`, plus construction des menus contextuels d'entités/terrain du monde. |

---

## 4. Comportements Ciblés R2 (Inspiration Kaetram)

### 4.1 Inventaire : Double-clic & Glisser-déposer unifié
- **Index réel immuable** : chaque cellule de la grille porte `data-bag-index` pointant vers l'**index exact dans `gameState.inventory`**, indépendamment des filtres de catégorie ou de la recherche active.
- **Double-clic (`dblclick`)** :
  - Sur un consommable (`potion`, `berry`, `food_stew`, `sword_upgrade`) -> appelle `gameState.useItem(item.id)`.
  - Sur un équipement (`weapon`, `armor`, `tool`, `accessory`) -> équipe s'il ne l'est pas, ou déséquipe s'il occupe déjà l'emplacement cible.
  - Sur un emplacement d'équipement occupé -> déséquipe vers le sac.
  - Synchronise immédiatement `WorldScene.player.syncEquipmentLayers()`, les drapeaux `HUDScene._hudDirty` / `_objectiveDirty`, et émet une annonce `window.announce()`.
- **Glisser-déposer unifié par Pointer Events** (sans `draggable="true"` HTML5 natif) :
  - Utilise `pointerdown` / `pointermove` / `pointerup` + hit-testing DOM (`document.elementFromPoint` / `closest('[data-drop-kind]')`) complété par une API programmatique (`startDrag`, `handleDrop`, `cancelDrag`) testable en headless Node.js.
  - Évite les incohérences tactiles/drag-image du DnD natif HTML5 tout en offrant un fantôme visuel `.hybrid-drag-ghost` en pixel-art net.
  - **Transitions supportées** :
    1. `bag -> bag` : réordonnancement exact via `GameManager.reorderInventory(fromIndex, toIndex)`.
    2. `bag -> equip` : vérification de compatibilité de slot ; en cas de slot valide, `equipItem(item.id, target.slot)` (échange proprement l'ancien objet qui reste dans le sac) ; sinon refus explicite avec notification, SFX `hit` et annonce ARIA.
    3. `equip -> bag` : déséquipement via `unequipItem(drag.slot)`.
    4. `bag -> discard` : retrait contrôlé d'une unité via `GameManager.dropItem(item.id, 1)` (déséquipant automatiquement l'emplacement si le stock atteint `0`).

### 4.2 Artisanat (Craft) : Aperçu, Ingrédients Dynamiques & Lots 1 / 5 / 10
- **Double affichage structuré** : liste scrollable de recettes à gauche (filtre texte + case « Fabricables uniquement », indicateurs `[✓]` / `[!]`, max fabricable), et panneau d'aperçu détaillé à droite.
- **Aperçu de l'objet** : icône pixel-art agrandie nette, nom, description résolue, badge de type/emplacement, statistiques (`+ATQ`, `+DÉF`, `+Récolte`, effet consommable) et comparaison directe face à l'objet actuellement équipé.
- **Ingrédients dynamiques** : chaque ligne d'ingrédient affiche icône, nom, `possédé / (requis × q)` et marqueur non uniquement coloré `[✓]` / `[!]` recalculé instantanément selon la quantité choisie `q ∈ {1, 5, 10}`.
- **Fabrication par lots atomique (`GameManager`)** :
  - `getMaxCraftable(recipeId)` calcule `Math.min(...recipe.cost.map(c => Math.floor(getItemCount(c.id) / Math.max(1, c.qty))))` (retourne `0` si recette inconnue, verrouillée ou sans coût).
  - `craftItemBatch(recipeId, quantity, options)` valide l'entier `quantity >= 1`, vérifie **atomiquement** tous les ingrédients `c.qty * quantity` avant toute mutation, décrémente les ressources, ajoute `(recipe.result.qty || 1) * quantity` unités, auto-équipe sur emplacement vide (sauf `autoEquip: false`), met à jour `lastCraftResult`, propage `syncQuestProgress({ type: 'craft', target: recipeId, amount: quantity })` et sauvegarde.
  - Un bouton contextuel `Équiper` apparaît lorsqu'un équipement vient d'être fabriqué sur un emplacement déjà occupé.

### 4.3 Infobulles, Menus Contextuels & Arbitrage des Entrées
- **Conversions de coordonnées bidirectionnelles** :
  - `HybridUIManager.phaserToViewport(x, y)` et `viewportToPhaser(clientX, clientY)` convertissent entre l'espace logique Phaser (`0..800 × 0..600`) et le viewport CSS réel à l'aide de `canvas.getBoundingClientRect()` (avec repli identité `800×600` si le canvas n'est pas mesurable ou en mode headless).
  - Permet à `TooltipManager` et `ContextMenuManager` de déléguer aux contrôleurs DOM tout en conservant leurs contrats Phaser en tests unitaires sans DOM.
- **Infobulles riches (`TooltipController`)** :
  - Affichées au survol souris (`mouseenter`/`pointerenter`) **et** au focus clavier (`focusin`), bornées dans `window.innerWidth × window.innerHeight` pour ne jamais sortir de l'écran, et configurées en `pointer-events: none` pour ne bloquer aucun clic.
- **Menus contextuels (`ContextMenuController`)** :
  - Sur inventaire : *Utiliser* / *Équiper* / *Déséquiper*, *Examiner*, *Jeter ×1*.
  - Sur craft : *Fabriquer ×1*, *Fabriquer ×5*, *Fabriquer ×10*, *Examiner*.
  - Sur le monde (`InputContextController.buildWorldContextOptions`) : actions contextuelles adaptées à la cible sous le curseur (`enemy`/`boss`, `npc`, `resource`, `workbench`, `chest`, `door`/`altar`/`gate`/`pickup`/`sign`, ou terrain libre : *Marcher ici*, *Esquiver ici*, *Poser un repère*).
- **Arbitrage strict des entrées (`InputContextController`)** :
  - **Capture clavier sur champs DOM** : si `document.activeElement` est `INPUT`, `TEXTAREA`, `SELECT` ou `[data-capture-keys="true"]`, `isDomInputCaptured()` suspend la capture clavier Phaser (`scene.input.keyboard.enabled = false`, `preventDefault = false`) et bloque les actions `InputManager` (hormis `Échap` pour fermer), puis restaure sur `focusout`/`blur`.
  - **Blocage monde sous modal/menu contextuel** : `isDomBlockingWorldInput()` bloque `WorldScene._onKeyDownE`, le Click-to-Move, l'attaque et le clic sur la carte (`handleMapClick`).
  - **Anti-fuite de clic DOM -> Monde** : `notifyDomPointerInteraction()` appelle `uiManager.consumePointerClick(180)`, réinitialise `worldScene._isHoldingMove = false` et purge `inputManager._mouseState.leftJustDown` / `rightJustDown`.
  - **Préservation de l'esquive clic droit** : dans `WorldScene.handleWorldRightClick`, le clic droit annule d'abord un ciblage AoE actif, puis ouvre le menu contextuel monde uniquement sur `contextMenu` explicite, `Shift+Clic D`, ou entité interactive (`npc`, `workbench`, `chest`, `sign`, `door`, `pickup`, `altar`, `gate`, `resource`), préservant l'esquive directionnelle sur terrain libre et les tests existants.

---

## 5. Rétrocompatibilité & Contrats d'Interface

- **Mode Headless & Tests existants (367 tests)** :
  - Tant que `#ui-overlay` n'est pas monté (`hybridUI.isActive() === false`), `HUDScene`, `TooltipManager`, `ContextMenuManager` et `UIManager` exécutent intact leur rendu Phaser historique.
  - Lorsque `#ui-overlay` est monté (`hybridUI.isActive() === true`), `HUDScene` continue d'alimenter ses propriétés d'état (`isMenuActive`, `activeMenuType`, `menuTitle`, `menuContent`, `itemIcons`, `workbenchRecipes`, `_equipDropRects`, `_bagDropRect`) tout en masquant ses objets canvas modaux (`setVisible(false)`) pour garantir zéro superposition visuelle et 100 % de compatibilité avec les suites de tests.
- **Synchronisation bidirectionnelle `HUDScene` <-> `HybridUIManager`** :
  - Ouvrir ou changer d'onglet dans le DOM met à jour l'état de `HUDScene` ; fermer via `[X]`, clic sur le backdrop ou `Échap` passe par `HUDScene.toggleMenu()` afin de reprendre `WorldScene` proprement, consommer le clic résiduel et rafraîchir le prompt contextuel.

---

## 6. Accessibilité (WCAG / ARIA), Responsive & Design System

### 6.1 Accessibilité sémantique et clavier
- **Rôles ARIA complets** : `role="dialog"` + `aria-modal="true"` sur le panneau modal, `role="tablist"` / `role="tab"` / `aria-selected` sur les onglets, `role="grid"` / `role="gridcell"` sur le sac, `role="listbox"` / `role="option"` sur les recettes, `role="tooltip"` sur les infobulles, `role="menu"` / `role="menuitem"` sur les menus contextuels.
- **Piège de focus & Restauration** : `HybridUIManager` boucle `Tab` / `Shift+Tab` à l'intérieur des éléments focalisables du modal ouvert et restaure le focus vers `previouslyFocusedElement` à la fermeture.
- **Lecteur d'écran** : toute action significative (ouverture/fermeture de panneau, équipement, consommation, fabrication par lot, erreur de slot) émet un message concis via `window.announce()`.
- **Indicateurs non uniquement colorés** : présence systématique de symboles textuels (`[✓]`, `[!]`, `▲`, `▼`) en plus des couleurs de statut.

### 6.2 Échelles d'accessibilité & Mouvement réduit
- Les réglages `GameManager.accessibility` (`uiScale` `[0.85..1.20]`, `textScale` `[0.90..1.25]`, `reducedMotion`) sont projetés sur `#ui-overlay` via les variables CSS `--ui-scale` et `--text-scale` ainsi que `body.reduced-motion`.
- Ces variables pilotent uniquement le dimensionnement CSS (`calc()` / `clamp()` sur largeur, marges, taille de cellules et `font-size`) et **jamais** `transform: scale()` sur le conteneur overlay, évitant tout rognage ou décalage des zones de hit-testing.
- `@media (prefers-reduced-motion: reduce)` et `body.reduced-motion` suppriment les transitions et repassent le défilement en `scroll-behavior: auto`.

### 6.3 Stratégie Responsive (Desktop, Tablette & Mobile)
- **Desktop (`>= 681px` et hauteur `> 520px`)** : `.hybrid-modal` occupe jusqu'à `min(736px, 100%)` centré dans `.hybrid-modal-backdrop` à l'intérieur de `#game-container`, avec grilles multi-colonnes et défilement interne fluide (`overflow-y: auto`).
- **Petits écrans (`@media (max-width: 680px), (max-height: 520px)`)** :
  - `.hybrid-modal-backdrop` bascule en `position: fixed; inset: 0; z-index: 40; padding: 8px;` (strictement sous la modale RGPD `#rgpd-dialog` à `z-index: 100`), afin d'offrir toute la surface de l'écran lorsque le canvas `4:3` est réduit.
  - Les vues split à 2 colonnes (`InventoryController`, `CraftingController`) passent en colonne verticale unique scrollable, la barre d'onglets s'adapte sans débordement horizontal, et les boutons/cellules garantissent une cible tactile minimale de `36px`.

---

## 7. Feuille de Route de Migration en 3 Phases

| Phase | Périmètre | Statut | Objectif principal |
|---|---|---|---|
| **Phase 1 — Modales Complexes & Contrôleurs R2** | `#ui-overlay`, `hybrid-ui.css`, `HybridUIManager`, `InventoryController`, `CraftingController`, `TooltipController`, `ContextMenuController`, `InputContextController`, `GameManager` batch/reorder/drop, ponts `HUDScene`/`WorldScene`/`UIManager`/`InputManager` | **Implémentée (M1–M4)** | Supprimer toutes les limites de pagination/débordement des menus modaux, livrer 100 % des comportements R2 (responsive, scroll, infobulles, a11y, double-clic, DnD, craft 1/5/10, contexte) sans aucune régression sur les 367 tests existants. |
| **Phase 2 — HUD d'Exploration & Dialogues PNJ** | Portrait, barres PV/PM/END/XP, `ObjectiveTracker`, `ActionBar` et dialogues PNJ à choix multiples dans `#ui-overlay` | Planifiée | Unifier la netteté typographique de l'exploration sur écrans haute densité et faciliter les dialogues ramifiés/accessibles tout en conservant `Minimap` et `HUDScene` comme façade de compatibilité. |
| **Phase 3 — `UIScene` Combat & Contrôles Tactiles Mobiles** | Menus du combat au tour par tour (`BattleScene`/`UIScene`), journal de combat scrollable et joystick/boutons tactiles adaptatifs sur mobile | Planifiée | Rendre les combats contre les boss entièrement jouables sur smartphone/tablette avec une ergonomie tactile native au-dessus du rendu pixel-art intact. |

---

## 8. Stratégie de Vérification & Critères de Validation

1. **Tests automatisés headless (`npm test`)** :
   - Préservation intégrale des **367 tests existants** (`0` régression).
   - Extension de la couverture via `tests/test_hybrid_ui_suite.js` appuyée sur un mock DOM fidèle dans `tests/helpers/HeadlessPhaser.js` (`mountHybridDOM()`, `elementFromPoint`, `getBoundingClientRect`, événements pointeur/clavier/focus) validant : montage `#ui-overlay`, préservation `<canvas>`, synchronisation `HUDScene`, double-clic & DnD inventaire, aperçu & craft atomique `×1/×5/×10`, infobulles & deltas, menus contextuels, arbitrage des entrées et accessibilité.
2. **Vérification en navigateur réel (`npm start` → `http://localhost:3000`)** :
   - Zéro erreur console, zéro exception non gérée, zéro requête 404 (y compris toutes les icônes DOM).
   - Vérification du canvas `800×600` (`image-rendering: pixelated`), du comportement interactif complet (inventaire double-clic/DnD/clic droit, craft aperçu/scroll/`×1`/`×5`/`×10`, infobulles survol/clavier, arbitrage clics DOM vs monde) et de la mise en page responsive à `1280×800`, `800×600` et `390×844`.
