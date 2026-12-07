/**
 * tests/test_soundtrack_suite.js
 * Suite automatisée de 10 tests headless pour le moteur de bande originale adaptative
 * de Toya Adventure's (AudioManager, WorldScene, BattleScene, HUDScene).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const AudioManager = require(path.join(rootDir, 'src/managers/AudioManager.js'));
const { setupHeadlessEnvironment } = require(path.join(rootDir, 'tests/helpers/HeadlessPhaser.js'));

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        console.log(`  [PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${name}`);
        console.error('        ', err && err.stack ? err.stack : err);
        failed++;
    }
}

/**
 * Fabrique un constructeur HTML5 Audio simulé pour tester playMusic / crossfade / autoplay.
 */
function createMockAudioClass(options = {}) {
    const instances = [];
    class MockHTMLAudio {
        constructor(src) {
            this.src = src;
            this.loop = false;
            this.preload = '';
            this.muted = false;
            this.volume = 1;
            this.currentTime = 0;
            this.paused = true;
            this.playCalls = 0;
            this.pauseCalls = 0;
            instances.push(this);
        }
        play() {
            this.playCalls++;
            if (typeof options.onPlay === 'function') {
                return options.onPlay(this);
            }
            this.paused = false;
            return Promise.resolve();
        }
        pause() {
            this.pauseCalls++;
            this.paused = true;
        }
    }
    return { MockHTMLAudio, instances };
}

function createMemoryStorage(initial = {}) {
    const data = Object.assign({}, initial);
    return {
        _data: data,
        getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
        setItem(k, v) { data[k] = String(v); },
        removeItem(k) { delete data[k]; },
        clear() { Object.keys(data).forEach(k => delete data[k]); }
    };
}

/**
 * Charge AudioManager.js dans un contexte window isolé (simule le navigateur sans effets de bord).
 */
function loadIsolatedAudioContext(mockWin = {}) {
    const src = fs.readFileSync(path.join(rootDir, 'src/managers/AudioManager.js'), 'utf8');
    const fn = new Function(
        'window',
        'localStorage',
        'Audio',
        src + '\n; return { AudioManager: window.AudioManager, AUDIO_TRACKS: window.AUDIO_TRACKS, audioManager: window.audioManager };'
    );
    return fn(mockWin, mockWin.localStorage, mockWin.Audio);
}

async function runSuite() {
    console.log('================================================================================');
    console.log('       TOYA ADAPTIVE RPG SOUNDTRACK ENGINE - HEADLESS TEST SUITE (10 TESTS)');
    console.log('================================================================================');

    await test('ST-01 AUDIO_TRACKS schema exposes all 6 canonical RPG tracks with valid paths & config', () => {
        const tracks = AudioManager.AUDIO_TRACKS;
        assert.ok(tracks && typeof tracks === 'object', 'AudioManager.AUDIO_TRACKS doit exister');
        const expected = {
            clearing: { src: 'assets/audio/ost_clearing.mp3', loop: true, volume: 0.42 },
            village: { src: 'assets/audio/ost_village.mp3', loop: true, volume: 0.42 },
            wild: { src: 'assets/audio/ost_wild.mp3', loop: true, volume: 0.46 },
            dungeon: { src: 'assets/audio/ost_dungeon.mp3', loop: true, volume: 0.48 },
            boss: { src: 'assets/audio/ost_boss.mp3', loop: true, volume: 0.52 },
            victory: { src: 'assets/audio/ost_victory.mp3', loop: false, volume: 0.55 }
        };
        const keys = Object.keys(tracks);
        assert.strictEqual(keys.length, 6, 'Le catalogue doit contenir exactement 6 pistes');
        for (const [id, spec] of Object.entries(expected)) {
            const t = tracks[id];
            assert.ok(t, `Piste manquante : ${id}`);
            assert.strictEqual(t.src, spec.src, `Chemin inattendu pour ${id}`);
            assert.ok(t.src.startsWith('assets/audio/') && t.src.endsWith('.mp3'), `Chemin invalide pour ${id}`);
            assert.strictEqual(t.loop, spec.loop, `Flag loop inattendu pour ${id}`);
            assert.strictEqual(t.volume, spec.volume, `Volume inattendu pour ${id}`);
            assert.ok(typeof t.label === 'string' && t.label.length > 0, `Libellé manquant pour ${id}`);
        }
    });

    await test('ST-02 resolveTrackForContext maps Clairiere, Village, wild, House1 indoor ducking & AncientSanctuary', () => {
        const rClairiere = AudioManager.resolveTrackForContext('Clairiere', 'peaceful', false);
        assert.deepStrictEqual(rClairiere, { trackId: 'clearing', volumeScale: 1.0 });

        const rOldTrail = AudioManager.resolveTrackForContext('Clairiere', 'wild', false);
        assert.deepStrictEqual(rOldTrail, { trackId: 'wild', volumeScale: 1.0 });

        const rVillagePeace = AudioManager.resolveTrackForContext('Village', 'peaceful', false);
        assert.deepStrictEqual(rVillagePeace, { trackId: 'village', volumeScale: 1.0 });

        const rVillageWild = AudioManager.resolveTrackForContext('Village', 'wild', false);
        assert.deepStrictEqual(rVillageWild, { trackId: 'wild', volumeScale: 1.0 });

        const rHouse1 = AudioManager.resolveTrackForContext('House1', 'peaceful', true);
        assert.deepStrictEqual(rHouse1, { trackId: 'village', volumeScale: 0.65 });

        const rCabin = AudioManager.resolveTrackForContext('ClearingCabin', 'peaceful', true);
        assert.deepStrictEqual(rCabin, { trackId: 'clearing', volumeScale: 0.65 });

        const rSanctuary = AudioManager.resolveTrackForContext('AncientSanctuary', 'wild', false);
        assert.deepStrictEqual(rSanctuary, { trackId: 'dungeon', volumeScale: 1.0 });
    });

    await test('ST-03 playMusic deduplicates identical active track and adjusts ducking volumeScale smoothly', () => {
        const { MockHTMLAudio, instances } = createMockAudioClass();
        const isolated = loadIsolatedAudioContext({ Audio: MockHTMLAudio, localStorage: createMemoryStorage() });
        const am = isolated.audioManager;

        assert.strictEqual(am.playMusic('village', { fadeMs: 0 }), true);
        assert.strictEqual(instances.length, 1);
        assert.strictEqual(am.currentTrackId, 'village');
        assert.strictEqual(Math.round(instances[0].volume * 1000) / 1000, 0.42);

        // Appel identique -> no-op, aucune nouvelle instance Audio
        assert.strictEqual(am.playMusic('village', { fadeMs: 0 }), true);
        assert.strictEqual(instances.length, 1);

        // Changement de volumeScale uniquement (ex: passage en intérieur) -> pas de nouvelle instance, volume ajusté
        assert.strictEqual(am.playMusic('village', { volumeScale: 0.65, fadeMs: 0 }), true);
        assert.strictEqual(instances.length, 1);
        assert.strictEqual(am.currentVolumeScale, 0.65);
        assert.ok(Math.abs(instances[0].volume - (0.42 * 0.65)) < 0.001, 'Le ducking intérieur doit ajuster le volume');

        am.stopMusic();
    });

    await test('ST-04 playMusic crossfade switches tracks cleanly, cancels mid-fade, and stopMusic resets state', () => {
        const { MockHTMLAudio, instances } = createMockAudioClass();
        const isolated = loadIsolatedAudioContext({ Audio: MockHTMLAudio, localStorage: createMemoryStorage() });
        const am = isolated.audioManager;

        am.playMusic('village', { fadeMs: 0 });
        assert.strictEqual(am.currentTrackId, 'village');
        const villageAudio = instances[0];

        // Transition vers wild avec crossfade (450ms)
        am.playMusic('wild', { fadeMs: 450 });
        assert.strictEqual(am.currentTrackId, 'wild');
        assert.strictEqual(instances.length, 2);
        const wildAudio = instances[1];
        assert.strictEqual(wildAudio.loop, true);
        assert.strictEqual(wildAudio.src, 'assets/audio/ost_wild.mp3');

        // Interruption en plein milieu du crossfade vers boss -> l'ancien fade-out (village) doit être coupé proprement
        am.playMusic('boss', { fadeMs: 0 });
        assert.strictEqual(am.currentTrackId, 'boss');
        assert.strictEqual(instances.length, 3);
        assert.strictEqual(villageAudio.paused, true, 'L ancienne piste en fade-out doit être mise en pause lors d une coupure');
        assert.strictEqual(wildAudio.paused, true, 'La piste précédente doit être mise en pause');

        // stopMusic arrête la piste active et réinitialise l'état
        am.stopMusic();
        assert.strictEqual(am.currentTrackId, null);
        assert.strictEqual(am.currentAudio, null);
        assert.strictEqual(instances[2].paused, true);
    });

    await test('ST-05 Autoplay NotAllowedError defers pendingTrack and unlocks on first pointerdown/keydown gesture', async () => {
        let blockAutoplay = true;
        const { MockHTMLAudio, instances } = createMockAudioClass({
            onPlay(audio) {
                if (blockAutoplay) {
                    const err = new Error('play() failed because the user didn\'t interact with the document first.');
                    err.name = 'NotAllowedError';
                    return Promise.reject(err);
                }
                audio.paused = false;
                return Promise.resolve();
            }
        });

        const listeners = {};
        const mockWin = {
            Audio: MockHTMLAudio,
            localStorage: createMemoryStorage(),
            addEventListener(type, fn) {
                listeners[type] = fn;
            },
            removeEventListener(type, fn) {
                if (listeners[type] === fn) delete listeners[type];
            }
        };

        const isolated = loadIsolatedAudioContext(mockWin);
        const am = isolated.audioManager;

        am.playMusic('clearing', { fadeMs: 0 });
        // Attendre la résolution de la microtask du catch autoplay
        await new Promise(resolve => setTimeout(resolve, 10));

        assert.ok(am.pendingTrack && am.pendingTrack.trackId === 'clearing', 'pendingTrack doit retenir clearing');
        assert.strictEqual(typeof listeners.pointerdown, 'function', 'Un écouteur pointerdown one-shot doit être attaché');
        assert.strictEqual(typeof listeners.keydown, 'function', 'Un écouteur keydown one-shot doit être attaché');

        // Simuler le premier geste utilisateur
        blockAutoplay = false;
        listeners.pointerdown();
        await new Promise(resolve => setTimeout(resolve, 10));

        assert.strictEqual(am.pendingTrack, null, 'pendingTrack doit être vidé après déblocage');
        assert.strictEqual(listeners.pointerdown, undefined, 'pointerdown doit être détaché');
        assert.strictEqual(listeners.keydown, undefined, 'keydown doit être détaché');
        assert.strictEqual(am.currentTrackId, 'clearing');
        assert.strictEqual(instances[instances.length - 1].paused, false, 'La piste doit démarrer après le geste');

        am.stopMusic();
    });

    await test('ST-06 toggleMute, isMuted, setMusicVolume and setSfxVolume clamp strictly to [0..1]', () => {
        const { MockHTMLAudio } = createMockAudioClass();
        const isolated = loadIsolatedAudioContext({ Audio: MockHTMLAudio, localStorage: createMemoryStorage() });
        const am = isolated.audioManager;

        assert.strictEqual(am.isMuted(), false);
        assert.strictEqual(am.setMusicVolume(1.8), 1);
        assert.strictEqual(am.setMusicVolume(-0.4), 0);
        assert.strictEqual(am.setMusicVolume(0.5), 0.5);

        assert.strictEqual(am.setSfxVolume(2.5), 1);
        assert.strictEqual(am.setSfxVolume(-1), 0);
        assert.strictEqual(am.setSfxVolume(0.75), 0.75);

        am.playMusic('village', { fadeMs: 0 });
        assert.ok(Math.abs(am.currentAudio.volume - (0.42 * 0.5)) < 0.001);

        // Bascule muet ON -> volume à 0 et audio.muted = true
        assert.strictEqual(am.toggleMute(), true);
        assert.strictEqual(am.isMuted(), true);
        assert.strictEqual(am.currentAudio.muted, true);
        assert.strictEqual(am.currentAudio.volume, 0);

        // Bascule muet OFF -> volume restauré
        assert.strictEqual(am.toggleMute(), false);
        assert.strictEqual(am.isMuted(), false);
        assert.strictEqual(am.currentAudio.muted, false);
        assert.ok(Math.abs(am.currentAudio.volume - (0.42 * 0.5)) < 0.001);

        am.stopMusic();
    });

    await test('ST-07 RGPD-gated persistence stores & restores rpg_audio_muted ONLY when rpg_save_consent === true', () => {
        // 1. Sans consentement RGPD : aucune écriture dans localStorage
        const storageNoConsent = createMemoryStorage();
        const isolatedNo = loadIsolatedAudioContext({ localStorage: storageNoConsent });
        isolatedNo.audioManager.toggleMute();
        assert.strictEqual(isolatedNo.audioManager.isMuted(), true);
        assert.strictEqual(storageNoConsent.getItem('rpg_audio_muted'), null, 'Ne doit pas persister sans consentement RGPD');

        // 2. Avec consentement RGPD = 'true' : écriture puis restauration sur nouvelle instance
        const storageConsent = createMemoryStorage({ rpg_save_consent: 'true' });
        const isolatedYes = loadIsolatedAudioContext({ localStorage: storageConsent });
        assert.strictEqual(isolatedYes.audioManager.isMuted(), false);
        isolatedYes.audioManager.toggleMute();
        assert.strictEqual(storageConsent.getItem('rpg_audio_muted'), 'true');

        const restored = loadIsolatedAudioContext({ localStorage: storageConsent });
        assert.strictEqual(restored.audioManager.isMuted(), true, 'La préférence muet doit être restaurée avec consentement RGPD');
    });

    await test('ST-08 Safe no-op in headless Node without window.Audio or AudioContext', () => {
        const isolated = loadIsolatedAudioContext({ localStorage: createMemoryStorage() });
        const am = isolated.audioManager;
        assert.strictEqual(am.ctx, null);
        assert.doesNotThrow(() => {
            const started = am.playMusic('village');
            assert.strictEqual(started, false);
            assert.strictEqual(am.currentAudio, null);
            am.stopMusic();
            am.toggleMute();
            am.setMusicVolume(0.4);
            am.setSfxVolume(0.6);
            am.play('collect');
            am.play('unknown_sfx');
        });
    });

    await test('ST-09 WorldScene create() & ZoneChanged hooks play/switch clearing, village, wild, indoor ducking & dungeon', () => {
        const env = setupHeadlessEnvironment(rootDir);

        // 1. Clairiere -> 'clearing' (volumeScale 1.0)
        let h = env.createSceneHarness();
        env.audioManager.clear();
        h.worldScene.init({ map: 'Clairiere' });
        h.worldScene.preload();
        h.worldScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'clearing');
        assert.strictEqual(env.audioManager.currentVolumeScale, 1.0);

        // 2. Village -> 'village', puis passage en Terres Sauvages (row >= 17) -> 'wild'
        h = env.createSceneHarness();
        env.audioManager.clear();
        h.worldScene.init({ map: 'Village' });
        h.worldScene.preload();
        h.worldScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'village');
        assert.strictEqual(env.audioManager.currentVolumeScale, 1.0);

        // Déplacer le joueur au sud du pont (row 19 => Terres Sauvages)
        h.worldScene.player.setPosition(15 * 64 + 32, 19 * 64 + 32);
        h.worldScene.updateDiscovery(false);
        assert.strictEqual(env.audioManager.currentTrackId, 'wild', 'ZoneChanged vers wild doit basculer sur la piste wild');

        // Retour au nord du pont (row 7 => Village paisible)
        h.worldScene.player.setPosition(10 * 64 + 32, 7 * 64 + 32);
        h.worldScene.updateDiscovery(false);
        assert.strictEqual(env.audioManager.currentTrackId, 'village', 'ZoneChanged vers peaceful doit revenir sur village');

        // 3. House1 (intérieur) -> 'village' avec ducking 0.65
        h = env.createSceneHarness();
        env.audioManager.clear();
        h.worldScene.init({ map: 'House1' });
        h.worldScene.preload();
        h.worldScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'village');
        assert.strictEqual(env.audioManager.currentVolumeScale, 0.65);

        // 4. AncientSanctuary -> 'dungeon'
        h = env.createSceneHarness();
        env.audioManager.clear();
        h.worldScene.init({ map: 'AncientSanctuary' });
        h.worldScene.preload();
        h.worldScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'dungeon');
    });

    await test('ST-10 BattleScene boss/victory/flee music hooks & HUDScene [N] mute toggle + indicator + announce', () => {
        const env = setupHeadlessEnvironment(rootDir);
        const h = env.createSceneHarness();

        // Démarrer WorldScene au Village
        h.worldScene.init({ map: 'Village' });
        h.worldScene.preload();
        h.worldScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'village');

        // HUDScene : indicateur audio discret & touche [N]
        assert.ok(h.hudScene.hudAudioText, 'HUDScene doit afficher un indicateur audio discret');
        assert.strictEqual(h.hudScene.hudAudioText.text, 'SON:ON [N]');
        assert.strictEqual(env.audioManager.isMuted(), false);

        env.announceLogs.length = 0;
        h.hudScene.input.keyboard.press('N');
        h.hudScene.update(100, 16);
        h.hudScene.input.keyboard.release('N');
        h.hudScene.input.keyboard.clearJustDown();

        assert.strictEqual(env.audioManager.isMuted(), true, 'Touche N doit couper le son');
        assert.strictEqual(h.hudScene.hudAudioText.text, 'SON:OFF [N]');
        assert.ok(env.announceLogs.some(m => /coupé|muet/i.test(m)), 'window.announce doit signaler le passage en muet');

        // Rétablir le son via [N]
        h.hudScene.input.keyboard.press('N');
        h.hudScene.update(200, 16);
        h.hudScene.input.keyboard.release('N');
        h.hudScene.input.keyboard.clearJustDown();
        assert.strictEqual(env.audioManager.isMuted(), false);
        assert.strictEqual(h.hudScene.hudAudioText.text, 'SON:ON [N]');

        // BattleScene.create() -> piste 'boss'
        h.battleScene.preload();
        h.battleScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'boss');

        // Fuite (endBattle sans victoire) -> WorldScene reprend proprement sa musique
        h.battleScene.enemyHp = 120;
        h.battleScene.endBattle({ victory: false });
        assert.strictEqual(env.audioManager.currentTrackId, 'village', 'Après fuite, WorldScene doit reprendre sa piste');

        // Nouveau combat puis victoire -> piste 'victory'
        h.battleScene.create();
        assert.strictEqual(env.audioManager.currentTrackId, 'boss');
        h.battleScene.enemyHp = 0;
        h.battleScene.enemyTurn();
        assert.strictEqual(env.audioManager.currentTrackId, 'victory', 'La victoire contre le boss doit jouer la fanfare victory');
    });

    console.log('================================================================================');
    console.log(`  SOUNDTRACK SUITE SUMMARY: ${passed} / ${passed + failed} PASS`);
    console.log('================================================================================');

    if (failed > 0) {
        process.exit(1);
    }
    process.exit(0);
}

runSuite().catch(err => {
    console.error(err);
    process.exit(1);
});
