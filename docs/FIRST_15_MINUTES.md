# TOYA — Architecture des 15 Premières Minutes (Chantier R2)

Ce document de référence décrit le parcours d'ouverture complet de **Toya Adventure's** (`Clairiere` → `ClearingCabin` → `Village`), pensé pour une prise en main **100 % souris** (avec parité clavier `ZQSD`/flèches et manette) sans mur de texte, sans aller-retour gratuit et sans *soft-lock*.

---

## 1. Accroche narrative & direction d'ouverture

- **Tonalité (inspiration *Elliot* × *Albion Online*)** : Aventure fantasy lumineuse traversée par un **mystère runique discret**. Toya reprend connaissance au petit matin devant une cabane isolée de la **Clairière des Premiers Pas**, après qu'une secousse sourde a parcouru la route menant vers l'est et le Sanctuaire Ancien.
- **Zéro mur de texte dès `t = 0`** :
  - Au premier lancement, le bandeau RGPD s'affiche sur un fond sombre dédié sans chevaucher les boutons du Menu Principal.
  - Dès l'entrée en jeu, Toya dispose du contrôle immédiat sur l'herbe matinale devant le porche éclairé par une lanterne, avec une ligne de vue directe vers le panneau d'entrée, le sentier de terre et le guide **Eldrin**.
- **Règle d'écriture des dialogues** :
  - Chaque bulle reste brève (**1 à 2 phrases** maximum).
  - Les dialogues de la Clairière proposent systématiquement un bouton **`[Passer]`** pour les joueurs pressés et un bouton optionnel **`[En savoir plus]`** pour ceux qui souhaitent approfondir le *lore* (histoire de la clairière, conseils de survie, murmures du Sanctuaire).

---

## 2. Courbe de rythme indicative (0–15 minutes)

*(Ces repères sont des guides de rythme narratif et spatial ; aucun chronomètre bloquant ni attente forcée n'est imposé.)*

| Temps indicatif | Temps fort | Lieu / Repères (`Clairiere` / `ClearingCabin` / `Village`) | Boucle & Récompense ressentie |
|---|---|---|---|
| **0:00 – 2:00** | **Éveil & Rencontre avec Eldrin** | Apparition en `(5, 7)` devant la `ClearingCabin` ; Eldrin se tient sur le sentier en `(8, 7)` (`talk_guide`). | Prise en main immédiate au clic gauche. Eldrin explique brièvement les secousses nocturnes vers le Sanctuaire et invite Toya à s'équiper. |
| **2:00 – 5:00** | **Récolte paisible & Curiosité Zelda** | Bosquet ouest/sud (`x: 2..15, y: 10..18`, `explore_clearing`, `gather_materials`) : 5 rochers `r`, 4 souches, 4 buissons, 3 fibres, 2 herbes (`respawnMs: 15000–20000`). **Optionnel** : porte du chalet `(352, 361.6)` → `cabin_journal` `(2, 4)` + coffre `Potion ×1` ; entrée nord `(10, 3)` signalée par des fleurs → **Bosquet Caché** (`chest_clairiere_secret` en `(16, 2)`, `Baie sauvage ×3` + `15 Or`). | Collecte fluide (`+1` par clic / attaque), progression du compteur sans blocage même si récoltée avant de parler à Eldrin, et palier intermédiaire (`+25 XP`, `Baie sauvage ×2`) à la complétion de `gather_materials`. |
| **5:00 – 7:00** | **Artisanat & Identité d'arme** | Camp central en `(13, 7)` (`workbench`, lanterne et feu de camp) : recette `reinforced_staff` (`Bois ×2`, `Pierre ×1`) pré-sélectionnée (`stepIndex === 3`). | Fabrication et équipement fluide (calque d'arme visible sur Toya, dégâts effectifs `20 → 30`). **Déverrouillage automatique** de la barrière du Vieux Sentier en `(18, 12)` avec bannière et fanfare — **zéro retour imposé vers Eldrin**. |
| **7:00 – 10:00** | **Premier combat télégraphié** | Traversée du couloir ouvert `(18, 12)` vers le **Vieux Sentier** (`x >= 19`) : 2 slimes de départ en `(21, 11)` et `(23, 14)` (`defeat_trail_enemies`). | Espace de manœuvre large, attaques télégraphiées, découverte non bloquante de l'`ActionBar` (compétences cliquables), de l'esquive au clic droit, du point de talent initial (`skillPoints: 1`) et du soin rapide `[H]`. Palier intermédiaire : `+25 XP`, `+15 Or`. |
| **10:00 – 13:00** | **Événement mystérieux de la Stèle Runique** | Extrémité est du Vieux Sentier : `clearing_stele` en `(25, 10)` (`inspect_clearing_stele`). | L'inspection de la stèle ambrée révèle la menace sur le sceau du Sanctuaire Ancien et **achève `first_steps` sur place** (`+60 XP`, `+25 Or`, `Potion de Soin ×1`), débloquant `leave_clearing`. Eldrin offre un bref au revoir optionnel (`Baie sauvage ×1` via `eldrin_farewell_gift`) si le joueur revient le saluer. |
| **13:00 – 15:00** | **Arrivée au Village & Horizons** | Portail est `(26.8, 15)` (`clairiere_to_village_door`) → arrivée alignée en `Village (3, 13)` face au **Panneau du Village** (`village_welcome_sign` en `(4.5, 12.1)`). | Activation de `q1` (*L'Éveil du Héros*) à l'entrée du Village. Lignes de vue claires vers **Lyra la Marchande**, le **Guide** de la place, **Borin le Forgeron** (`sanctuary_forge`), et les **Terres Sauvages / Sanctuaire Ancien** au sud. |

---

## 3. Contrat des quêtes `first_steps` et `leave_clearing`

### 3.1 `first_steps` — 6 étapes vers l'avant (`src/data/quests.js`)

| Index | ID d'étape | Type | Cible (`target`) | Quantité | Règle d'avancement & Anti-aller-retour |
|---:|---|---|---|---|---|
| `0` | `talk_guide` | `talk` | `npc_guide_intro` | `1` | Seul dialogue obligatoire de départ (passable via `[Passer]`). Si le joueur l'ignore et récolte/fabrique/combat directement, `fastForwardFirstStepsFromAction()` saute proprement les étapes déjà satisfaites sans jamais régresser. |
| `1` | `explore_clearing` | `explore` | `clearing_peaceful` | `1` | Validée à l'entrée dans le bosquet ou automatiquement si le joueur possède déjà une ressource de clairière ou le `reinforced_staff`. |
| `2` | `gather_materials` | `collect` | `['wood', 'stone']` | `Bois ×3`, `Pierre ×2` | Synchronisée en continu depuis l'inventaire réel (`syncQuestProgress`). Récompense d'étape idempotente (`worldFlags.r2_reward_gather`) : `+25 XP`, `Baie sauvage ×2`. |
| `3` | `craft_reinforced_staff` | `craft` | `reinforced_staff` | `1` | **Conserve strictement `stepIndex === 3`** (contrat `HU-05A`). Auto-validée si `reinforced_staff` est déjà en sac ou équipé (`_hasReinforcedStaff()`), et ouvre automatiquement `clearing_gate` (`worldFlags.clearing_gate_open = true`). |
| `4` | `defeat_trail_enemies` | `defeat` | `clearing_enemy` | `2` | Utilise `Math.max(stepProgress, worldFlags.clairiere_slimes_defeated)` pour le crédit rétroactif sans double-comptage lors de l'événement `EnemyDefeated`. Garde anti-blocage : si `aliveEnemies === 0 && defeats < 2` pendant l'étape 4, un slime de secours apparaît en `(24, 13)`. Récompense d'étape (`r2_reward_combat`) : `+25 XP`, `+15 Or`. |
| `5` | `inspect_clearing_stele` | `explore` | `clearing_stele` | `1` | Validée au clic/examen de la Stèle Runique ou à l'entrée dans son rayon (`clearing_stele_inspected`). Clôture `first_steps` (`+60 XP`, `+25 Or`, `Potion de Soin ×1`), marque `tutorialState.completed = true` et débloque `leave_clearing`. |

### 3.2 `leave_clearing` — Transition vers le Village

- **Étape unique (`stepIndex: 0`)** : `exit_clearing` (`explore`, cible `clearing_exit`).
- **Récompense** : `+30 XP`, `+10 Or`.
- **Séparation `q1`** : `leave_clearing` n'active **pas** `q1` prématurément dans `Clairiere` (`unlockQuest` volontairement absent). `q1` reste en statut `not_started` (badge `[ ] À venir` dans le journal DOM/Canvas) jusqu'à l'entrée effective dans `Village`, où `WorldScene.create()` l'active.

---

## 4. Règles du tutoriel invisible et adaptatif (`R3`)

### 4.1 État persistant `GameManager.tutorialState`
```js
{
  completed: false,
  dismissedSteps: [],   // IDs fermés via [×]
  completedCues: [],    // IDs validés automatiquement par action du joueur
  attackRevealed: false,
  hintsDisabled: false, // true si le joueur clique "Masquer"
  firstActionAt: null
}
```
- Méthodes dédiées : `markTutorialCueDone(cueId)`, `dismissTutorialCue(cueId)`, `setTutorialHintsDisabled(disabled)`, `isTutorialCueVisible(cueId)`.
- Toutes les écritures `localStorage` (`rpg_save_v1`, `rpg_audio_muted`) restent strictement conditionnées au consentement RGPD (`rpg_save_consent === 'true'`).

### 4.2 Affichage contextuel unique et non intrusif
1. **Un seul indice à la fois** : Les 4 textes jaunes flottants simultanés de la Clairière ont été supprimés (`setupClearingTutorial()`). La puce `HUDScene.mouseTutorialPill` n'affiche qu'un conseil court adapté à l'état réel (`move` → `talk_guide` → `gather` → `craft` → `skill_ready` → `combat` → `stele_exit`).
2. **Silence visuel pendant les fenêtres** : La puce se masque automatiquement pendant tout dialogue actif, pendant les `600 ms` suivant `endDialogue()`, et dès qu'un menu DOM (`HybridUIManager`) ou modal Canvas est ouvert.
3. **Fermeture et désactivation** : Chaque puce expose un bouton **`[×]`** (ferme uniquement l'indice courant) et un bouton **`[Masquer]`** (désactive les conseils contextuels pour toute la partie et annonce le changement via `window.announce()`).
4. **Synchronisation Atelier / Équipement** : Fabriquer ou équiper `reinforced_staff` via l'Atelier valide simultanément `'craft'` et `'equip'`, puis révèle l'indice non bloquant `'skill_ready'` (barre de compétences / 1 point de talent / soin `[H]`) qui disparaît dès la première utilisation.
5. **Escalade adaptative (0 / 12 s / 25 s)** :
   - **0–12 s** : seul un halo discret au sol (`_tutorialAffordanceGraphics`) souligne la prochaine interaction utile.
   - **12–25 s sans progrès** : la puce contextuelle est mise en relief doré (`_tutorialCueLevel = 1`).
   - **> 25 s bloqué** : une discrète balise directionnelle (`_tutorialPingGraphics`) pointe depuis Toya vers la cible valide la plus proche et s'efface au premier mouvement. Le compteur est mis en pause dès qu'un dialogue ou un menu est ouvert.

---

## 5. Fiabilité 100 % souris & accessibilité des cartes

- **Couloir de la barrière `(18, 12)`** : `PathfindingManager.rebuildFromScene()` supprime le *padding* sur les tuiles `C`/`W`/`w` de `layoutText` et libère explicitement les cellules `(36..37, 24..25)` dès que `scene.gate.isOpen === true`.
- **Porte de `ClearingCabin` `(352, 361.6)`** : l'ouverture de façade dans `WorldScene.buildHouses()` passe à ~`61 px` et les cellules du seuil et de son approche sud sont débloquées dans la grille A*.
- **Coffre secret `(16, 2)`** : les buissons de baies du Bosquet Caché sont décalés en `(12, 1)` et `(14, 1)` afin de laisser la tuile `(15, 2)` entièrement praticable au clic.
- **Rochers est hors caméra** : aucun rocher `'r'` n'est laissé à l'est de la colonne `18` avant l'ouverture de la barrière, évitant tout clic perdu derrière la falaise.

---

## 6. Stratégie de migration des sauvegardes 8 étapes (`_migrateLegacyQuests`)

Lors de `GameManager.load()`, toute sauvegarde `rpg_save_v1` contenant `first_steps` au format historique (`status === 'active'`, `!_r2Migrated`, `steps.length === 8`) est migrée de façon déterministe :

| Ancien `stepIndex` (8 étapes) | Nouvel index R2 (6 étapes) | Effets de sécurité |
|---|---|---|
| `0` (`clearing_welcome`) ou `1` (`talk_guide`) | `0` (`talk_guide`) | Rechargement propre de la nouvelle liste `steps` |
| `2` (`gather_materials`) | `2` (`gather_materials`) | `syncQuestProgress()` valide immédiatement si le sac contient déjà `Bois ×3, Pierre ×2` |
| `3` (`return_workbench`) | `3` (`craft_reinforced_staff`) — ou `4` si `reinforced_staff` déjà possédé/équipé | Ouvre `clearing_gate_open` et révèle l'attaque si le bâton est prêt |
| `4` (`craft_reinforced_staff`) | `3` (`craft_reinforced_staff`) | Auto-avance à `4` si le bâton est déjà possédé/équipé |
| `5` (`talk_open_passage`) ou `6` (`defeat_trail_enemies`) | `4` (`defeat_trail_enemies`) | Préserve `stepProgress` (borné `0..2`), force `clearing_gate_open = true` |
| `7` (`return_final_reward`) | `5` (`inspect_clearing_stele`) — ou complétion si `clearing_exit_discovered` | Force `clearing_gate_open = true`, zéro blocage en fin de sentier |

Les sauvegardes où `first_steps` est déjà `completed` (et `leave_clearing` active ou terminée) restent intactes.
