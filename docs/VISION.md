# TOYA — Vision Permanente

## Identité du projet
**Toya Adventure's** est un RPG d'action-aventure **2.5D top-down en pixel-art** (Phaser 3.55.2, JavaScript vanilla sans build), conçu comme une **fusion originale entre Zelda et Albion Online** :
- **Pilier Zelda** : exploration libre, lisibilité environnementale, secrets, puzzles spatiaux, donjons, boss à patterns lisibles, outils/capacités débloquant des passages et raccourcis.
- **Pilier Albion Online** : récolte de ressources par tiers et biomes, artisanat sur établi, équipement modulaire visible sur Toya, progression orientée équipement/métiers, zones paisibles vs zones sauvages (risque/récompense).

## Principes non négociables
1. **Conserver le socle technique** : Phaser 3, grille orthogonale 64×64, perspective trois quarts 2.5D, Y-sorting, occlusion dynamique, collisions au sol, sauvegardes `localStorage` sous consentement RGPD, 100 % testable en mode headless (`npm test`).
2. **Contrôles universels** : Clavier (`ZQSD`/`WASD`/Flèches) + Souris + Manette (Xbox/PlayStation) gérés de manière unifiée par `InputManager`.
3. **Production graphique 100 % locale et libre** : génération locale via **ComfyUI + ComfyUI-SpriteKiln** sur GPU local, modèles open-weight audités (Apache 2.0 / MIT / GPL), zéro abonnement, zéro API payante, zéro plagiat.
4. **Exigence joueur avant tout** : aucune fonctionnalité n'est jugée réussie tant qu'elle n'est pas agréable, lisible, testée en navigateur réel et exempte de régression.
