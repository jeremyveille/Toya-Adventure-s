# TOYA — Game Design & Fusion Zelda × Albion

## Boucle de jeu principale
1. **Explorer** (Clairière des Premiers Pas → Cabane → Vieux Sentier → Village → Terres Sauvages → Ruines du Gardien).
2. **Récolter** (Bois, Pierre, Herbe médicinale, Fibre sauvage, Baie sauvage, et extension minerais/cristaux via `ResourceNode`).
3. **Fabriquer** à l'établi ou au menu Craft (`K`) : outils (`Hachette de Récolte` +1 récolte), armes (`Bâton renforcé` +10 ATQ), consommables (`Potion de Soin`), structures (`Pont en Bois`).
4. **Équiper & Progresser** : l'équipement améliore concrètement les capacités de Toya et s'affiche par calques sur son sprite 8 directions.
5. **Combattre & Découvrir** : combat temps réel (slash directionnel, hitbox, i-frames, knockback, ennemis à télégraphe d'attaque et laisse bornée) + combat de boss (`BattleScene` + `UIScene`).

## Diagnostic de la fusion Zelda × Albion (Audit initial)
| Axe | État actuel | Point de friction identifié | Opportunité d'intégration |
|---|---|---|---|
| **Exploration → Récolte** | Bon dans la Clairière (souches, rochers, herbes, bosquet secret) | Le chemin d'entrée devant la cabane est visuellement coupé (losange isolé) et le zoom caméra `1.5` limite la visibilité des repères | Relier naturellement les sentiers, ouvrir légèrement le champ de vision (`zoom 1.25`), guider le regard vers l'établi, le Guide et les ressources |
| **Récolte → Craft → Combat** | Boucle fonctionnelle (`Bois ×3 + Pierre ×2` → `Bâton renforcé` → passage ouvert → 2 slimes) | Menu Craft/Atelier déborde hors cadre et les icônes chevauchent les compteurs ; après craft, l'équipement demande une manipulation peu évidente | Corriger la mise en page du menu Craft/Atelier, afficher clairement les coûts/bonus, et améliorer le retour visuel d'équipement & récolte |
| **Secrets & Risque/Récompense** | Bosquet Caché (baies + coffre) & Cachette de la Prairie | Quête `L'Eveil du Héros` (Village) visible dès la Clairière dans le journal, créant une confusion narrative | Prioriser visuellement les quêtes de la carte active dans le journal sans casser la compatibilité des données/tests |

## Simulation de profils joueurs (Audit initial)
- **Nouveau joueur (frame 0)** : accueilli par une modale RGPD visuellement cassée (colonnes écrasées + Markdown brut) puis un tracker d'objectif dont le titre écrase la consigne → **frustration immédiate P0/P1**.
- **Explorateur** : bloqué dans un goulot entre le panneau `>` `(7,7)` et l'établi `(8,7)`, puis **crash JS** au changement de carte (`WorldScene.scene.restart` → `TypeError: destroy`) → **blocage P0/P1**.
- **Artisan / Récolteur** : le menu `ATELIER DE CRAFT` coupe le texte des recettes `[3]` et `[4]` hors de l'écran et superpose les icônes sur les quantités → **lisibilité P1/P2**.
- **Combattant** : sensations correctes (télégraphe slime + slash + knockback), mais angle de vue serré (`zoom 1.5`) et manque de visibilité immédiate des consommables de soin.
- **Joueur manette** : support `InputManager` testé sur la suite headless (T4-02), prompts dynamiques présents ; la lisibilité des menus profite directement à la manette.

## Mise à jour Itération 6 — État réel de la boucle Zelda × Albion
- **Progression continue débloquée** : `Clairiere` → `ClearingCabin` → `Vieux Sentier` → `Village` (Borin, Lyra, `House1`) → `AncientSanctuary` (Cristal Runique → Autel → `Épée de Fer`) → Boss `Gardien des Lieux` (6 actions dont `Défendre` et `Potion`, récompenses XP/Or/Trophée, respawn sûr sans reload).
- **Équipement & objets actifs** : la `Hachette` accorde réellement `+1` ressource sur tous les nœuds, l'inventaire permet d'équiper/déséquiper librement armes et outils, et la `Pierre à Aiguiser` (`House1`) octroie `+4 ATQ` permanents.
- **Frictions restantes identifiées pour Itération 7** : boutique interactive explicite pour Lyra (`IMP-29`), armure/pioche craftables et ennemis variés `shooter`/`skeleton` (`IMP-30`), et utilité réelle du `Pont en Bois` (`bridge`).
