# TOYA — Benchmark d'Onboarding & Premières 15 Minutes (Chantier R2)

Ce document synthétise l'analyse comparative de cinq références de l'industrie et de l'écosystème open source / indépendant — **BrowserQuest**, **Kaetram-Open**, **Reldens**, **Albion Online** et le **RPG Elliot** (*Elliot Quest* & *The Adventures of Elliot*) — confrontée aux constats empiriques de la baseline pré-R2 de **Toya Adventure's** (`Clairiere` → `ClearingCabin` → `Village`). Il fonde les principes de conception retenus pour la refonte R2 des 15 premières minutes.

---

## 1. Résumé exécutif : ce qui fait réussir les 15 premières minutes (Zelda × Albion)

Dans un RPG d'action-aventure 2.5D fusionnant **exploration/secrets (Zelda)** et **récolte/artisanat/équipement (Albion Online)**, les 15 premières minutes doivent réussir un triple pari :

1. **Zéro mur de friction à l'entrée (0–60 s)** : le joueur doit contrôler son personnage immédiatement dans un cadre lisible et sûr, sans empilement de fenêtres modales ni tutoriel verbal exhaustif. L'environnement lui-même (sentiers, éclairage, points d'intérêt, curseurs contextuels) doit porter l'instruction primaire.
2. **Une boucle complète courte et gratifiante (2–13 min)** : le joueur doit vivre un cycle entier **Découvrir → Récolter → Fabriquer & Équiper → Combattre → Élucider un mystère** avec un gain de puissance immédiatement visible et ressenti (dégâts augmentés, calque d'équipement sur le sprite, nouvelle capacité exploitable).
3. **Progression vers l'avant sans aller-retour artificiel ni impasse (0–15 min)** : chaque étape doit faire avancer le joueur dans l'espace plutôt que de le renvoyer valider des tâches triviales auprès d'un donneur de quête statique. En parallèle, l'économie de départ (réapparition des ressources, surplus de nœuds, reconnaissance rétroactive des actions précoces) doit rendre le blocage (*soft-lock*) impossible, quel que soit l'ordre dans lequel le joueur explore.

---

## 2. Engagement strict Zéro-Plagiat

> **Règle absolue** : Cette étude porte exclusivement sur des **patrons d'ergonomie, de level design, d'architecture d'interaction et de rythme d'apprentissage**.  
> **Zéro emprunt** d'assets graphiques ou sonores, de cartes, de noms de lieux, de personnages, de dialogues ou d'intrigues n'est toléré depuis les œuvres analysées. Tout le contenu produit pour Toya reste 100 % original et ancré dans son univers propre.

---

## 3. Analyse détaillée des 5 références

### 3.1 BrowserQuest (`mozilla/BrowserQuest`)
- **Accroche des 60 premières secondes** : Le joueur apparaît directement en bordure de zone sûre (plage / village de départ), sans cinématique bloquante ni didacticiel modal. Le décor communique immédiatement les zones sûres et la direction de l'aventure.
- **Déplacement & contrôles** : Contrôle unifié au clic (déplacement + attaque/interaction sur la cible) avec retour visuel immédiat au curseur et au sol. L'apprentissage se fait par l'action directe dès le premier clic.
- **Exploration & repères** : Structuration concentrique par dangerosité et repères visuels nets (structures, ponts, lisières). Les secrets récompensent la curiosité (coffres cachés en bordure de murs ou derrière le décor).
- **Récolte, économie & anti-soft-lock** : Pas de récolte complexe, mais une progression par butin et coffres avec sauvegarde automatique fluide évitant toute perte de progression.
- **Artisanat & identité d'équipement** : Pas d'artisanat, mais un principe essentiel : chaque nouvelle arme ou armure change **visuellement** l'apparence du personnage et augmente tangiblement son efficacité, donnant un sentiment de montée en puissance instantané.
- **Combat télégraphié** : Ennemis de départ très faibles placés juste en périphérie de la sécurité, lisibles avant l'engagement.
- **Rythme des quêtes & allers-retours** : Presque aucune friction de retour PNJ ; les objectifs se découvrent organiquement en avançant vers l'extérieur.
- **Transition hub** : Le village sert d'ancre de départ plutôt que de récompense finale, mais montre l'efficacité d'un espace sûr immédiatement compréhensible.

### 3.2 Kaetram-Open (`Kaetram/Kaetram-Open`)
- **Accroche des 60 premières secondes** : Spawn dans un environnement de départ balisé où PNJ, obstacles et ressources obéissent à des règles d'interaction cohérentes.
- **Déplacement & contrôles** : Interaction souris naturelle (clic gauche pour se déplacer ou agir, menu contextuel au clic droit sur les entités/objets), réduisant l'ambiguïté entre marche, dialogue et récolte.
- **Exploration & repères** : Utilisation de propriétés de carte pilotées par l'état des quêtes (`quest` / `stage` sur tuiles, portes, obstacles et marqueurs), rendant les ouvertures de passage lisibles et dynamiques.
- **Récolte, économie & anti-soft-lock** : Patron clé pour Toya : les nœuds de ressources sont **à états dynamiques** (`arbre → souche → réapparition temporisée`), ce qui garantit qu'un nœud récolté trop tôt ou consommé par erreur ne bloque jamais définitivement la progression.
- **Artisanat & identité d'équipement** : Spécialisation progressive par compétences/outils de récolte et d'équipement.
- **Combat télégraphié** : Séparation nette entre cibles passives/faibles de départ et créatures agressives des zones suivantes.
- **Rythme des quêtes & allers-retours** : Progression par index d'étapes (`stage`) pilotant directement les accès du monde (déblocage de portes/passages dès l'action accomplie) plutôt que d'exiger systématiquement un retour intermédiaire.
- **Transition hub** : Ouverture vers la zone de départ puis les régions voisines dès l'étape tutorielle validée.

### 3.3 Reldens (`damian-pastorini/reldens`)
- **Accroche des 60 premières secondes** : Découverte immédiate d'une scène structurée autour de **Game Objects** interactifs (PNJ, coffres, portes/téléporteurs) clairement distingués de l'arrière-plan.
- **Déplacement & contrôles** : Séparation propre entre les interactions du monde (proximité / clic sur objet) et les panneaux d'interface (dialogue, inventaire), sans superposition parasite.
- **Exploration & repères** : Chaque élément cliquable du décor peut porter un comportement modulaire (indice narratif, coffre, objet de scène), enrichissant le monde par la curiosité sans couper le rythme par des fenêtres imposées.
- **Récolte, économie & anti-soft-lock** : Transitions de scènes pilotées par objets/zones déclencheurs avec coordonnées cibles explicites, évitant au joueur de se retrouver désorienté après un changement de carte.
- **Artisanat & identité d'équipement** : Architecture extensible où l'équipement et les objets d'inventaire sont découplés de la scène courante.
- **Combat télégraphié** : Paramétrage explicite des états d'objets/entités (suspension des déplacements pendant un dialogue, gestion claire des collisions).
- **Rythme des quêtes & allers-retours** : Transitions nettes d'une pièce/carte à l'autre avec points de sortie et d'arrivée alignés spatialement.
- **Transition hub** : Passage fluide d'un intérieur ou d'une zone d'introduction vers le village/monde principal grâce à des portails lisibles et bien orientés.

### 3.4 Albion Online (`albiononline.com`)
- **Accroche des 60 premières secondes** : Réveil après un incident (naufrage) sur une rive dégagée, donnant immédiatement une tension narrative simple (*se reconstruire et rejoindre le continent*) et un objectif visible à portée de vue.
- **Déplacement & contrôles** : Apprentissage en une action à la fois : marcher → ramasser → équiper/utiliser, sans noyer le joueur sous toutes les fenêtres dès la première seconde.
- **Exploration & repères** : Topographie en couloir ouvert (*funnel* naturel) : plage d'éveil → campement d'artisanat → zone de combat léger → quai d'embarquement vers les cités.
- **Récolte, économie & anti-soft-lock** : Densité généreuse de nœuds de départ (minerai/bois/peaux) à réapparition rapide, garantissant l'impossibilité d'épuiser l'île tutoriel.
- **Artisanat & identité d'équipement** : Patron central de la fusion Zelda × Albion : le joueur **récolte lui-même** les matériaux de base et **forge sa première arme** à un atelier dédié. L'arme choisie/fabriquée définit ses compétences actives et transforme son efficacité en combat.
- **Combat télégraphié** : Premiers adversaires faibles puis adversaire d'épreuve finale aux attaques lisibles, offrant un test réel de l'équipement fraîchement forgé.
- **Rythme des quêtes & allers-retours** : Structure compacte bouclée en ~10–15 minutes par des joueurs découvrant le jeu (et rapidement passable pour les habitués), débouchant sur un embarquement vers l'un des hubs persistants.
- **Transition hub** : L'arrivée en ville constitue le véritable pivot émotionnel : ateliers spécialisés, marché, donneurs de quêtes et horizons multiples.

### 3.5 RPG Elliot (*Elliot Quest* & *The Adventures of Elliot*)
*(Synthèse de deux approches complémentaires partageant une forte filiation Zelda : l'exploration mystérieuse minimaliste d'*Elliot Quest* et l'action-RPG top-down temps réel de *The Adventures of Elliot*.)*
- **Accroche des 60 premières secondes** : Ouverture calme et atmosphérique portée par un mystère immédiat (malédiction/anomalie à élucider, sanctuaires anciens à réveiller), sans tunnel d'exposition ni murs de texte. Le joueur entre directement dans l'action avec une tension narrative claire.
- **Déplacement & contrôles** : Prise en main immédiate et fluide en temps réel, où déplacement, attaque, placement et esquive/défense répondent sans latence ni menu bloquant.
- **Exploration & repères** : Patron central pour le pilier Zelda de Toya : la **curiosité est récompensée par le décor lui-même** (passages dissimulés ou indices subtils en bordure de forêt/murs dans *Elliot Quest*, interactions environnementales et secrets hors sentier dans *The Adventures of Elliot*), sans fléchage intrusif ni tutoriel agressif.
- **Récolte, économie & anti-soft-lock** : Interagir avec l'environnement (herbes, recoins, coffres cachés) fournit des ressources utiles à la survie et à la progression dès les premières minutes, tout en permettant de marquer ou mémoriser les zones exigeant un retour ultérieur sans bloquer la route principale.
- **Artisanat / personnalisation & identité d'équipement** : L'évolution passe par de nouvelles capacités/armes et des améliorations modulaires (allocations de stats ou *Magilites* / gadgets) qui changent concrètement la portée, le rythme et les options tactiques du joueur.
- **Combat télégraphié & esquive** : Lisibilité nette des affrontements : espace de manœuvre, lecture des animations/patterns ennemis, combinaison fluide entre placement/esquive/garde et riposte dès les premiers ennemis (slimes, chauves-souris, sentinelles).
- **Rythme des quêtes & aides adaptatives** : Refus du guidage permanent (*hand-holding*). Les PNJ délivrent des pistes brèves et intrigantes (*lore* court), et lorsqu'un compagnon ou système d'aide existe (*The Adventures of Elliot*), il intervient comme un indice ponctuel en cas d'impasse tout en restant atténuable/désactivable selon la préférence du joueur.
- **Transition hub** : Le village de départ s'explore par curiosité naturelle — parler brièvement aux habitants et inspecter les intérieurs révèle des indices environnementaux, des secrets et des quêtes secondaires sans imposer d'allers-retours mécaniques.

---

## 4. Tableau comparatif des 8 dimensions clés

| Dimension | BrowserQuest | Kaetram-Open | Reldens | Albion Online | RPG Elliot (*Elliot Quest* / *Adventures*) | Cible Toya R2 |
|---|---|---|---|---|---|---|
| **Accroche 0–60 s** | Spawn direct plage/village, 0 mur de texte | Zone sûre lisible, 1er PNJ proche | Scène claire, objets interactifs typés | Réveil après incident, horizon clair | Réveil atmosphérique, mystère immédiat, 0 mur de texte | Réveil devant le chalet, lanterne & sentier Est, mystère du Sanctuaire |
| **Déplacement & contrôles** | Clic tout-en-un | Clic gauche agir / droit contexte | Objets cliquables + UI séparée | Apprentissage progressif pas à pas | Temps réel réactif (placement, attaque, esquive/garde) | 100 % souris (`PathfindingManager` + `InteractionManager`), 1 indice contextuel max |
| **Exploration & repères** | Coffres secrets hors sentier | Objets de carte liés aux étapes | Objets de décor narratifs | Topographie entonnoir vers l'avant | Secrets motivés par la curiosité & indices visuels subtils | Zones dédiées + indices visuels (Bosquet Caché, carnet du chalet, Stèle Runique) |
| **Récolte & anti-soft-lock** | Coffres/butins sans blocage | Nœuds à états + respawn (`tree→stump`) | Portails & triggers déterministes | Ressources denses à respawn rapide | Soutien environnemental + secrets optionnels non bloquants | `respawnMs` actif sur `Clairiere`, surplus de pierres (`>= 5`), crédit rétroactif |
| **Artisanat & équipement** | Upgrade visuel immédiat d'arme/armure | Outils & progression par palier | Inventaire/équipement découplé | Récolte → Craft 1re arme → Identité/sorts | Armes, améliorations modulaires & capacités tactiques | Craft `Bâton renforcé` à l'Établi → calque sprite + `+10 ATQ` + ouverture barrière |
| **Combat télégraphié** | Rats faibles en bordure sûre | Séparation nette zone sûre/hostile | États entités suspendus en dialogue | Ennemis d'essai puis gardien final | Lecture claire des patterns, esquive & espace de manœuvre | 2 slimes télégraphiés sur le Vieux Sentier + esquive/compétences/`[H]` soin |
| **Rythme quêtes & retours** | Quasi 0 retour imposé | `stage` débloquant portes/accès | Portails directs entre scènes | Enchaînement linéaire vers le quai | *Lore* bref, aide discrète & désactivable, 0 *hand-holding* | `first_steps` réduit de 8 à 6 étapes, **0 retour gratuit** après le 1er briefing |
| **Transition Hub** | Village ancre de départ | Ouverture progressive des régions | Téléportation alignée vers la ville | Bateau vers les villes royales | Village exploré librement, indices & secrets dans les maisons | Entrée `Village` à `(3, 13)` face au panneau présentant Borin, Lyra, Aldric |

---

## 5. Comparaison empirique avec la baseline pré-R2 de Toya (`BASELINE_PLAYTEST.md`)

L'audit empirique mené sur la version pré-R2 en navigateur réel Chrome (sauvegarde vierge `localStorage.clear()`, jeu exclusivement à la souris, `0` erreur console/HTTP) a mis en évidence un contraste net entre les bonnes pratiques du benchmark et l'état initial de `Clairiere` :

| Indicateur / Constat | Baseline pré-R2 mesurée (`BASELINE_PLAYTEST.md`) | Diagnostic vs Benchmark |
|---|---|---|
| **Parcours `first_steps` & allers-retours** | **8 étapes** rigides dont **4 dialogues Guide** (3 retours imposés : `return_workbench`, `talk_open_passage`, `return_final_reward`). **2 retours** subis en `44,9 s` avant blocage. | À l'opposé de BrowserQuest/Kaetram/Albion : retours purement artificiels (le Guide est à 1 tuile de l'établi) et trajet retour ~15 tuiles ouest puis ~18 tuiles est. |
| **Accessibilité souris (`PathfindingManager`)** | **Soft-lock P0** à la barrière ouverte `(18, 12)` (`(36..37, 24..25)` bloquées par `pad = 4` des falaises `C`). Porte `ClearingCabin` `(352, 361.6)` et coffre secret `(16, 2)` inatteignables au clic (`found: false`). **2 clics perdus** sur rochers est `(1312, 621)` & `(1504, 493)` visibles derrière la falaise. | Rupture totale de l'invariant « cliquer = agir » observé chez BrowserQuest et Kaetram : le joueur souris est puni par `[!] Zone inaccessible !` malgré une barrière visuellement ouverte. |
| **Anti-soft-lock ressources & ordre libre** | `respawnMs: 0` sur `Clairiere`, seulement **3 pierres** à l'ouest, **2 slimes** sans garde de réapparition, craft précoce ignoré par `syncQuestProgress()`, aucune récompense intermédiaire (étapes 1–7 à `0 XP/0 Or`). | Contraire à Kaetram (`tree→stump→respawn`) et Albion : un joueur curieux qui récolte/fabrique/combat en avance se retrouve bloqué ou privé de progression. |
| **Charge cognitive & HUD initial** | **7 couches simultanées** au spawn (`before_01`), chevauchement RGPD / Menu Principal au boot (`before_00`), pilule `Guide 5/10 · Clique sur [Sac]` figée après équipement via l'Atelier, indices clavier `[E]` affichés en jeu souris. | L'opposé exact de BrowserQuest/Albion : sur-sollicitation visuelle dès `t = 0`, puis désynchronisation entre l'état réel et l'aide affichée. |
| **Lisibilité & badges UI** | Troncature minimap (`"Clairière des"`), icône audio `♪` coupée, quête `q1` (`not_started`) affichée `[ ] Active` dans le journal DOM. | Crée une confusion d'objectif dès la Clairière et dégrade la clarté de l'interface hybride R1. |
| **Accroche narrative & transition `Village`** | Dialogue froid purement utilitaire (`"rapporte-moi Bois ×3 et Pierre ×2"`), aucun événement mystérieux au bout du Vieux Sentier, portail est dropant en `(5, 3)` au nord-ouest du `Village` au lieu de l'entrée ouest `(1.4, 13.0)`. | Manque l'accroche mystérieuse (Albion/Zelda) et l'alignement spatial propre des portails (Reldens). |

---

## 6. Principes d'action R2 adoptés pour Toya (`Clairiere → Village`)

À partir du benchmark et de la baseline, la refonte R2 applique **7 principes directeurs mesurables** :

1. **Arc narratif & rythme 0–15 min en 6 temps cohérents** *(inspiré d'Albion Online pour la boucle craft/combat et du RPG Elliot pour le mystère calme et la curiosité environnementale)* :
   - *0–2 min* : Éveil chaleureux et silencieux devant le chalet (`ClearingCabin`) après une secousse venue du Sanctuaire, contrôle immédiat, rencontre brève et passable (`[Passer]` / `[En savoir plus]`) avec Eldrin.
   - *2–5 min* : Récolte lisible dans le bosquet ouest/sud + découvertes facultatives récompensées sans guidage lourd (carnet d'Eldrin dans le chalet accessible au clic, **Bosquet Caché** signalé par des indices fleuris/sentier au nord avec coffre atteignable, à la manière des passages discrets d'*Elliot Quest*).
   - *5–7 min* : Atelier central (`stepIndex === 3` préservé pour `reinforced_staff`), fabrication et équipement en un flux fluide ouvrant **automatiquement** la barrière du Vieux Sentier (suppression des retours gratuits au Guide).
   - *7–10 min* : Combat lisible et télégraphié contre 2 slimes sur un Vieux Sentier offrant de l'espace de manœuvre et d'esquive (leçon combat d'*Elliot*), mise en avant non bloquante des compétences (`ActionBar` / `Talents`) et du soin rapide.
   - *10–13 min* : Découverte interactive et brève de la **Stèle Runique** au bout du Vieux Sentier, qui révèle la menace du Sanctuaire Ancien et **clôture `first_steps` sur place** (`+60 XP`, `+25 Or`, `Potion ×1`, déblocage de `leave_clearing`).
   - *13–15 min* : Passage fluide vers `Village` avec arrivée alignée en `(3, 13)` face au **Panneau du Village** orientant vers Borin, Lyra, Maître Aldric (`q1`) et le Sanctuaire.

2. **Zéro aller-retour imposé (`first_steps` 8 → 6 étapes)** :
   - Suppression complète de `return_workbench`, `talk_open_passage` et `return_final_reward`. Eldrin reste consultable pour un au revoir facultatif récompensant la curiosité, jamais pour débloquer une porte que l'action du joueur vient déjà de justifier.

3. **Tutoriel invisible, contextuel et adaptatif (1 indice à la fois, zéro *hand-holding*)** :
   - Suppression des 4 bannières jaunes simultanées dans le monde et de la pilule statique `1/10`.
   - Un seul indice discret contextualisé, masqué pendant les dialogues (`+600 ms` de répit) et les menus DOM, fermable (`[×]`) ou désactivable globalement (`Masquer l'aide` — suivant le principe d'aide ajustable du *RPG Elliot*), complété par une escalade douce si le joueur bloque (`12 s` indice ciblé → `25 s` balise directionnelle).

4. **Tolérance totale à l'ordre libre & zéro soft-lock** :
   - `respawnMs: 15000` sur les ressources de `Clairiere`, au moins `5` pierres accessibles à l'ouest et suppression des rochers pièges visibles à l'est avant ouverture.
   - Reconnaissance rétroactive des déplacements, récoltes, fabrication/équipement du `reinforced_staff` et défaites de slimes (`worldFlags.clairiere_slimes_defeated` sans double-comptage), ainsi que migration déterministe des sauvegardes 8 étapes existantes.

5. **Fiabilité 100 % souris du pathfinding (`PathfindingManager`)** :
   - Déblocage effectif des cellules `(36..37, 24..25)` dès l'ouverture de la barrière `(18, 12)`, élargissement du porche du chalet pour atteindre `(352, 361.6)` et dégagement de l'approche du coffre `(16, 2)`.

6. **Séparation stricte RGPD / Menu / HUD & propreté typographique** :
   - Dissociation visuelle du bandeau RGPD et du Menu Principal au premier lancement, correction de `SON:ON [N]`, du titre minimap `"Clairière"` et du badge `[ ] À venir` pour `q1` avant l'arrivée au Village.

7. **Intégration sans duplication dans l'architecture Hybride R1** :
   - Toute la progression s'appuie sur `HybridUIManager`, `CraftingController`, `InventoryController`, `ActionBar`, `InteractionManager` et `PathfindingManager`, sans aucune interface concurrente ni perte de parité clavier/manette.
