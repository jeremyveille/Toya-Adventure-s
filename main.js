const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: 800,
    height: 600,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 0 },
            debug: false // Mettre à true pour voir les boites de collision
        }
    },
    // Le jeu démarre avec WorldScene (ou CharacterShowcaseScene si ?showcase=characters|bestiary)
    scene: (typeof window !== 'undefined' && window.location && /[?&]showcase=(characters|bestiary)/.test(window.location.search))
        ? [ CharacterShowcaseScene, WorldScene, PlatformerScene, BattleScene, UIScene, HUDScene ]
        : [ WorldScene, PlatformerScene, BattleScene, UIScene, HUDScene, CharacterShowcaseScene ],
    input: {
        gamepad: true
    },
    audio: {
        noAudio: true // L'audio du jeu (SFX Web Audio + OST) est géré entièrement par AudioManager
    },
    pixelArt: true, // Très important pour garder le style 16-bit net
    roundPixels: true,
    render: {
        pixelArt: true,
        antialias: false,
        roundPixels: true
    },
    scale: {
        zoom: 1 // On peut ajuster le zoom global ici si nécessaire
    }
};

// Carte de démarrage navigateur (préserve le défaut 'Village' pour les tests Node)
if (typeof window !== 'undefined') {
    window.__BROWSER_BOOT_MAP__ = 'Clairiere';
}

// Tentative de chargement de sauvegarde
window.gameState.load();

const game = new Phaser.Game(config);
