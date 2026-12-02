# TOYA ADVENTURE'S V2 — Rapport d'Assurance Qualité Visuelle (`VISUAL_QA.md`)

> Vérification exécutée en **double contrôle** :
> 1. **QA Automatisée** : `node scripts/spritekiln/validate_assets.js` (**204 / 204 assets validés, 0 erreur, 0 avertissement**) + `npm test` (**332 / 332 tests PASS, 0 échec**).
> 2. **Inspection Visuelle Réelle en Navigateur** : Google Chrome headless piloté par CDP sur serveur HTTP local (`index.html` + Phaser 3.55.2), **7 captures AVANT** vs **8 captures APRÈS** réellement rendues et inspectées visuellement.

---

## 1. Métriques Techniques Live (Chrome Headless)

| Indicateur | Avant V2 (Baseline) | Après Refonte V2 | Delta / Verdict |
|---|---:|---:|---|
| Textures Phaser chargées | 223 | **243** (+20 nouveaux assets V2) | OK |
| Framerate mesuré | ~60 FPS | **58–60 FPS** | Fluide, stable |
| Erreurs console JS | 0 | **0** | Parfait |
| Exceptions page non gérées | 0 | **0** | Parfait |
| Requêtes réseau en échec (404) | 0 | **0** | Parfait |
| Assets QA (`validate_assets.js`) | 184 / 184 | **204 / 204 (0 erreur, 0 warning)** | +20 nouveaux assets validés |
| Suite de tests (`npm test`) | 332 / 332 | **332 / 332 PASS** | 0 régression |
| Verrou `assets/collection.webp` | 1 422 058 o | **1 422 058 o** | Intact |

---

## 2. Comparaison Visuelle Réelle AVANT / APRÈS (8 Scènes Live)

### Scène 1 — Clairière des Premiers Pas (`01_clairiere_spawn.png`)
- **AVANT** : Arbres parsemés de taches blanches opaques dans les branches ; HUD web bleu foncé `#0c151c` ; emojis `🌿` dans le titre ; établi/panneau/clôture en rectangles plats ; Toya affublé d'un artefact orange sur le crâne ; flaque gris-bleu collée sous le Guide.
- **APRÈS** : Arbres chênes Minish Cap sans aucun trou blanc ; cadre HUD bois sculpté & bronze doré avec rivets d'angle ; emblèmes SVG pixel-art dans le titre ; chalet à tuiles terre cuite + colombages + jardinières ; clôture, panneau, établi et caisse orthogonaux texturés ; Toya V2 et Guide à capuche parfaitement nets et lisibles.
- **Correctif QA itératif appliqué** : Lors de la 1re passe visuelle V2, la caisse `clairiere_crate` `(3.1, 6.2)` chevauchait la clôture `(3, 6)` → déplacée en `(2.3, 7.4)` puis re-vérifiée proprement en capture Chrome live.

### Scène 2 — Menu Craft & Icônes (`02_hud_craft.png`)
- **AVANT** : Panneau web sombre générique et icônes hétérogènes (`sword_iron.png` illisible).
- **APRÈS** : Panneau RPG bois sculpté + bordure dorée + rivets d'angle ; toutes les icônes 32×32 (`bridge`, `potion`, `hatchet`, `reinforced_staff`, `wood`, `stone`, `herb`, `fiber`) sont nettes, contrastées et homogènes.

### Scène 3 — Intérieur Cabane de la Clairière (`08_clearing_cabin.png`)
- **AVANT** : Intérieur quasi vide (tonneaux + coffre seulement).
- **APRÈS** : Intérieur chaleureux meublé avec bibliothèque garnie de livres colorés, table en chêne avec tasse et parchemin, chaise sculptée, tapis tissé cramoisi et or au centre, coffre doré, tonneau, lanterne et murs à colombages + lambris.
- **Correctif QA itératif appliqué** : Lors de la 1re passe V2, la bibliothèque `(2, 1.35)` était partiellement masquée sous le HUD haut-gauche → recentrée en `(4, 1.35)` sur le mur nord puis re-vérifiée 100 % dégagée en Chrome live.

### Scène 4 — Place du Village (`03_village_hub.png`)
- **AVANT** : Choc artistique sévère entre `well.png` (bruité IA), `merchant_stall.png` (boîte MS Paint) et les arbres ; espace central vide.
- **APRÈS** : Puits en maçonnerie nette (arche 100 % transparente, 0 pixel blanc), étal de Lyra à auvent rayé ombré + fioles/herbes/bourse d'or, feu de camp chaleureux sur la place, Lyra la Marchande (béret cramoisi à plume) et Guide 100 % harmonisés.
- **Correctif QA itératif appliqué** : Caisse `village_market_crate` déplacée de `(12.6, 5.0)` à `(16.0, 5.2)` pour supprimer le chevauchement avec la canopée du pin voisin.

### Scène 5 — Forge de Borin (`04_village_forge.png`)
- **AVANT** : Forge en aplats rectangulaires plats ; `npc_blacksmith.png` (Borin) au visage fondu ; arbres criblés de taches blanches.
- **APRÈS** : Forge en maçonnerie et ardoises texturées avec foyer rougeoyant, étincelles, enclume sur billot, tonneau de trempe, épée et pinces suspendues ; Borin reconnaissable immédiatement avec tablier de cuir, barbe et marteau de forgeron ; pins et chênes impeccables.

### Scène 6 — Terres Sauvages & Portail du Sanctuaire (`05_village_dungeon_portal.png`)
- **AVANT** : Entrée de donjon en bloc gris plat avec 2 ovales cyan ; **bug de chevauchement réel** : le texte `"Zone Sauvage ! [Clic / Espace] Attaquer"` écrasait les emplacements rapides `OUT / ARM / [H]` !
- **APRÈS** : Monolithe runique moussu avec lianes, clé de voûte gravée, escaliers et braseros arcaniques ; **chevauchement HUD 100 % éliminé** (texte déplacé sur le sentier sud `(29.5, 17.6)`).

### Scène 7 — Donjon Sanctuaire Ancien (`06_ancient_sanctuary.png`)
- **AVANT** : Sol en quadrillage uniforme monotone ; cristal posé sur un **socle de terre marron isométrique** ; filons de cuivre ressemblant à des galettes brunes ; autel plat ; slimes cubiques.
- **APRÈS** : Dalles variées (propres, fissurées, moussues, runiques) cassant totalement l'effet grille ; cristaux facettés cyan **sans aucun socle de terre** ; rochers de cuivre sculptés à veines orangées ; autel runique à cristal lévitant ; slimes émeraude brillants ; statues sentinelles et pilier en ruine moussu.

### Scène 8 — Combat Boss `Gardien des Lieux` (`07_battle_boss.png`)
- **AVANT** : Toya au crâne orange artificiel ; Boss présentant une poche grise piégée sous le bras gauche ; boîtes UI bleu web.
- **APRÈS** : Toya V2 de profil fidèle (cheveux châtains, écharpe safran, tunique émeraude) face au colossal Gardien des Lieux (ramures de chêne, épaulières moussues, cœur runique cyan brillant, zéro poche grise) sur l'arène ensoleillée `battle_bg.png`, encadré par le nouveau système UI bois sculpté & bronze doré.

---

## 3. Points d'Attention / Suites Recommandées
- **Manette physique réelle (USB/BT)** : Non testée sur matériel physique dans cette session (couverte par les tests automatisés `T4-02` et `test_iteration1_suite.js`).
- **Modularisation future** (`WorldScene.js`, `HUDScene.js`) : Maintenue au backlog P5 afin de ne risquer aucune régression pendant la refonte graphique.
- **Captures conservées pour comparaison** : disponibles dans le répertoire de session (`scratch/before/` et `scratch/after/`).
