# TOYA — Direction Musicale & Bande Originale (`SOUNDTRACK.md`)

## 1. Identité musicale de Toya Adventure's

La bande originale de **Toya Adventure's** traduit en musique la double identité du projet — une **fusion originale entre l'aventure mélodique de Zelda et l'artisanat médiéval vivant d'Albion Online** :

- **Esthétique sonore** : *folk-orchestral* chaleureux « heure dorée » (inspiration RPG 16/32-bit et Nintendo DS modernes), **100 % instrumental** (aucune voix ni chœur chanté) afin de préserver la lisibilité des dialogues, des bruitages d'action et de l'immersion.
- **Pilier Zelda (Aventure & Découverte)** : motifs mélodiques clairs, immédiatement mémorisables, portés par la flûte en bois, la harpe celtique, les cordes expressives et les cors héroïques dans les moments clés.
- **Pilier Albion Online (Artisanat & Frontière)** : rythmes organiques et terriens portés par le luth médiéval, le violon folk (*fiddle*), le bodhrán et les tambours taiko, créant un contraste net entre le refuge artisanal et le danger des terres sauvages.
- **Cohérence harmonique globale** : l'ensemble des 6 pistes gravite autour du centre tonal de **Sol majeur** (`G major`), tonalité de l'éveil (`clearing`) et du triomphe (`victory`). Le Village s'épanouit à sa dominante (**Ré majeur**), les Terres Sauvages ouvrent l'horizon en **La mineur**, le Sanctuaire Ancien s'enfonce dans la variante sombre du Village (**Ré mineur**), et le duel contre le Gardien embrase la relative mineure du foyer (**Mi mineur**).

---

## 2. Catalogue complet des 6 pistes

Les fichiers finaux sont destinés au dossier `assets/audio/` au format MP3 léger. Les durées des thèmes d'ambiance (39 à 45 s) sont calibrées sur un nombre entier de mesures pour favoriser un bouclage musical propre, un poids minimal dans le dépôt et une génération locale rapide.

| Fichier | Titre | Scène / Zone (`MapsData`) | Tonalité | BPM & Mesure | Durée | Instrumentation clé | Rôle narratif |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `ost_clearing.mp3` | *Aube sur la Clairière* | `Clairiere` (`clairiere_peaceful`), `ClearingCabin` (atténué) | Sol majeur (`G major`) | 92 BPM · `3/4` | 39 s | Flûte en bois douce, harpe celtique en arpèges, luth acoustique, cordes de chambre, violoncelle pizzicato | Éveil lumineux et apaisant ; accompagne les premiers pas, la découverte de l'établi et la sérénité matinale. |
| `ost_village.mp3` | *La Place des Artisans* | `Village` (`village_meadow`, `frontier_bridge`), `House1` (atténué) | Ré majeur (`D major`) | 108 BPM · `4/4` | 40 s | Flûte & tin whistle vifs, luth médiéval, violon folk, harpe celtique, bodhrán léger et tambourin | Chaleur communautaire de la forge de Borin, de l'atelier de Milo et de l'étal de Lyra ; invite au craft et à la préparation. |
| `ost_wild.mp3` | *Au-delà du Pont des Frontières* | `Village` (`wild_south`), `Clairiere` (`old_trail`) | La mineur (`A minor`) | 122 BPM · `4/4` | 40 s | Flûte en bois héroïque, cor d'harmonie, cordes staccato entraînantes, ostinato de luth, bodhrán de marche et taiko léger | Souffle d'aventure et montée de tension dès le franchissement de la barrière ou du pont ; logique risque/récompense. |
| `ost_dungeon.mp3` | *Murmures du Sanctuaire Ancien* | `AncientSanctuary` (`sanctuary_hall`) | Ré mineur (`D minor`) | 78 BPM · `4/4` | 43 s | Flûte alto en bois, harpe celtique réverbérée, célesta et clochettes cristallines, nappes graves de violoncelles, taiko lointain | Mystère sacré et écho minéral autour des statues, veines de cuivre et de l'Autel Runique. |
| `ost_boss.mp3` | *L'Éveil du Gardien* | `Village` (combat `boss_guardian`), `BattleScene` (boss majeur) | Mi mineur (`E minor`) | 148 BPM · `4/4` | 45 s | Cordes spiccato incisives, cors et cuivres héroïques, duel violon solo / flûte en bois, taiko, bodhrán de guerre et timbales | Climax épique face au *Gardien des Lieux* ; urgence rythmique et lisibilité de la tension de combat. |
| `ost_victory.mp3` | *Triomphe de Toya* | Fanfare ponctuelle (victoire boss, Autel Runique, jalon majeur) | Sol majeur (`G major`) | 126 BPM · `4/4` | 14 s | Glissando de harpe celtique, fanfare de cors et trompettes, flûte en bois joyeuse, cordes amples, roulement de caisse claire | Récompense immédiate et résolution tonale héroïque en Sol majeur avant reprise du thème de zone. |

---

## 3. Pipeline audio 100 % local & open-weight

Dans la continuité du pipeline graphique SpriteKiln, la production musicale de Toya Adventure's est **100 % locale, libre et reproductible**, sans abonnement ni service cloud payant :

- **Orchestration** : serveur **ComfyUI MCP (`comfy-mcp`)** connecté à l'instance locale ComfyUI (`http://127.0.0.1:8188`).
- **Modèle audio** : **ACE-Step 1.5 Turbo AIO** (`ace_step_1.5_turbo_aio.safetensors`), modèle open-weight sous licence **Apache 2.0**, optimisé pour une génération rapide sur GPU local (ex. AMD Radeon RX 6700 XT).
- **Nœud de conditionnement** : `TextEncodeAceStepAudio1.5`, piloté par une spécification JSON déterministe combinant :
  - `tags` : descripteurs instrumentaux en anglais imposant explicitement `purely instrumental, no vocals, no singing` et la signature folk-orchestrale cohérente entre les 6 pistes ;
  - `lyrics` : balises structurelles purement instrumentales (`[Instrumental]`, `[Intro]`, `[Main Melody]`, `[Bridge]`, `[Main Melody]`, `[Outro]`, ou format court `[Fanfare Intro]` / `[Triumphant Melody]` / `[Outro]` pour la victoire) ;
  - `bpm`, `duration`, `keyscale`, `timesignature` : contrôle strict du tempo, de la tonalité et de la métrique ;
  - `seed` : graines déterministes (`9011` à `9016`) garantissant la reproductibilité et les itérations contrôlées.
- **Critères QA audio avant validation** :
  1. Zéro artefact vocal, souffle excessif ou saturation.
  2. Thème mélodique reconnaissable dès les premières secondes.
  3. Transition de fin vers début propre pour les 5 pistes bouclables (`clearing`, `village`, `wild`, `dungeon`, `boss`).
  4. Équilibre de volume homogène entre les 6 pistes et poids compatible avec un chargement web instantané.

---

## 4. Intégration interactive dans `AudioManager.js`

L'architecture musicale s'intègre dans `src/managers/AudioManager.js` (exposé via `window.audioManager`) en complément des effets sonores Web Audio synthétisés existants (`hit`, `collect`, `harvest`, `craft`, `attack`, `hurt`, `loot`, `quest`, `levelup`, `ui_open`, `ui_close`) :

1. **Crossfade fluide par zone et contexte** :
   - Lors d'un changement de carte (`Clairiere`, `Village`, `AncientSanctuary`) ou de franchissement de sous-zone (`village_meadow` ↔ `wild_south`, `clairiere_peaceful` ↔ `old_trail`), la piste courante décroît progressivement tandis que la nouvelle monte en fondu enchaîné (durée cible : ~800–1200 ms), évitant toute coupure brusque.
   - L'engagement contre le *Gardien des Lieux* (`boss_guardian`) bascule rapidement sur `ost_boss.mp3`.
   - La victoire déclenche `ost_victory.mp3` en lecture unique (`loop = false`), puis restaure en douceur le thème de la zone courante à l'issue de la fanfare.
2. **Atténuation intérieure (effet cocon)** :
   - À l'entrée d'un intérieur (`ClearingCabin` ou `House1`, caractérisés par `biome: "interior"` ou `isIndoor: true`), le thème de la zone extérieure parente reste actif sans redémarrer, mais son volume est atténué en douceur (ex. facteur `0.5` sur le gain BGM, éventuellement couplé à un léger filtrage passe-bas) afin de marquer instantanément l'abri du chalet ou de la cabane.
3. **Contrôle joueur & touche `[N]` (muet)** :
   - La touche **`[N]`** bascule à tout moment l'état muet/actif de la bande originale (sans conflit avec les touches existantes `ZQSD`/`WASD`, `I`, `J`, `K`, `C`, `M`, `E`, `Échap`).
   - Le déverrouillage audio navigateur (*autoplay policy*) est géré au premier geste clavier/souris/manette ; chaque bascule déclenche un retour lisible (indicateur discret + annonce accessibilité via `window.announce()`).
   - En environnement sans audio ou tests automatisés headless (`npm test`), toutes les méthodes musicales restent des *no-op* silencieux et sûrs.
4. **Respect strict du RGPD** :
   - Conformément aux règles du projet (`localStorage.rpg_save_consent === 'true'`), aucune préférence audio (état muet ou volume) n'est écrite dans `localStorage` sans consentement explicite de l'utilisateur.
   - En l'absence de consentement, la préférence de la touche `[N]` demeure strictement en mémoire vive pour la session en cours, sans trace persistante ni appel réseau tiers.
