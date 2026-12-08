/**
 * src/managers/AudioManager.js
 * Moteur audio hybride pour Toya Adventure's :
 * - Effets sonores procéduraux Web Audio API (SFX)
 * - Bande originale adaptative RPG (HTML5 Audio) avec crossfade fluide,
 *   déduplication, ducking intérieur, déblocage autoplay et persistance RGPD.
 * Compatible Browser (window globals) & Node.js (CommonJS / HeadlessPhaser).
 */

const AUDIO_TRACKS = {
    clearing: {
        id: 'clearing',
        label: 'Clairière des Premiers Pas',
        src: 'assets/audio/ost_clearing.mp3',
        loop: true,
        volume: 0.42
    },
    village: {
        id: 'village',
        label: 'Village paisible',
        src: 'assets/audio/ost_village.mp3',
        loop: true,
        volume: 0.42
    },
    wild: {
        id: 'wild',
        label: 'Terres Sauvages / Vieux Sentier',
        src: 'assets/audio/ost_wild.mp3',
        loop: true,
        volume: 0.46
    },
    dungeon: {
        id: 'dungeon',
        label: 'Sanctuaire Ancien',
        src: 'assets/audio/ost_dungeon.mp3',
        loop: true,
        volume: 0.48
    },
    boss: {
        id: 'boss',
        label: 'Combat contre le Gardien / Boss',
        src: 'assets/audio/ost_boss.mp3',
        loop: true,
        volume: 0.52
    },
    victory: {
        id: 'victory',
        label: 'Fanfare de victoire',
        src: 'assets/audio/ost_victory.mp3',
        loop: false,
        volume: 0.55
    }
};

const AUDIO_MUTE_STORAGE_KEY = 'rpg_audio_muted';
const DEFAULT_CROSSFADE_MS = 450;
const INDOOR_VOLUME_SCALE = 0.65;

class AudioManager {
    constructor() {
        // Création différée de l'AudioContext après geste utilisateur (politique autoplay Chromium)
        this.ctx = null;
        this._audioCtxCtor = null;
        this._userGestureReceived = false;
        this._sfxUnlockBound = false;
        this._sfxUnlockHandler = null;
        try {
            if (typeof window !== 'undefined') {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (typeof AudioCtx === 'function') {
                    this._audioCtxCtor = AudioCtx;
                    this._bindSfxGestureUnlock();
                }
            }
        } catch (_) {
            this._audioCtxCtor = null;
            this.ctx = null;
        }

        // État du moteur musical adaptatif
        this.tracks = AUDIO_TRACKS;
        this.musicVolume = 1.0;
        this.sfxVolume = 1.0;
        this.muted = false;
        this.currentTrackId = null;
        this.currentVolumeScale = 1.0;
        this.currentAudio = null;
        this.pendingTrack = null;

        this._audioFades = new Map();
        this._fadingOutAudios = new Set();
        this._unlockBound = false;
        this._unlockHandler = null;

        // Charger la préférence muet uniquement si le consentement RGPD est accordé
        this._loadMutePreference();
    }

    static resolveTrackForContext(mapName, zoneDangerLevel = 'peaceful', isIndoor = false) {
        const map = String(mapName || '');
        const mapLower = map.toLowerCase();
        const danger = String(zoneDangerLevel || 'peaceful').toLowerCase();
        const indoor = Boolean(isIndoor || map === 'House1' || map === 'ClearingCabin');

        // 1. Donjons / Sanctuaire Ancien
        if (map === 'AncientSanctuary' || mapLower.includes('sanctuary') || mapLower.includes('dungeon')) {
            return { trackId: 'dungeon', volumeScale: indoor ? INDOOR_VOLUME_SCALE : 1.0 };
        }

        // 2. Intérieurs (ducking audio doux à 0.65)
        if (indoor) {
            if (map === 'ClearingCabin' || mapLower.includes('clearing') || mapLower.includes('clairiere')) {
                return { trackId: 'clearing', volumeScale: INDOOR_VOLUME_SCALE };
            }
            return { trackId: 'village', volumeScale: INDOOR_VOLUME_SCALE };
        }

        // 3. Zones sauvages / hostiles / dangereuses (Vieux Sentier, Terres Sauvages)
        if (danger === 'wild' || danger === 'hostile' || danger === 'cursed') {
            return { trackId: 'wild', volumeScale: 1.0 };
        }

        // 4. Clairière paisible
        if (map === 'Clairiere' || mapLower.includes('clairiere') || mapLower.includes('clearing')) {
            return { trackId: 'clearing', volumeScale: 1.0 };
        }

        // 5. Village paisible (par défaut)
        return { trackId: 'village', volumeScale: 1.0 };
    }

    resolveTrackForContext(mapName, zoneDangerLevel = 'peaceful', isIndoor = false) {
        return AudioManager.resolveTrackForContext(mapName, zoneDangerLevel, isIndoor);
    }

    _clamp01(value, fallback = 1.0) {
        const n = Number(value);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(0, Math.min(1, n));
    }

    _getStorage() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                return window.localStorage;
            }
            if (typeof localStorage !== 'undefined') {
                return localStorage;
            }
        } catch (_) {
            return null;
        }
        return null;
    }

    _hasRgpdConsent() {
        try {
            const ls = this._getStorage();
            return Boolean(ls && typeof ls.getItem === 'function' && ls.getItem('rpg_save_consent') === 'true');
        } catch (_) {
            return false;
        }
    }

    _loadMutePreference() {
        try {
            if (!this._hasRgpdConsent()) return;
            const ls = this._getStorage();
            if (ls && typeof ls.getItem === 'function') {
                const raw = ls.getItem(AUDIO_MUTE_STORAGE_KEY);
                if (raw === 'true' || raw === 'false') {
                    this.muted = (raw === 'true');
                }
            }
        } catch (_) {
            // Ignorer en environnement restreint
        }
    }

    _saveMutePreference() {
        try {
            if (!this._hasRgpdConsent()) return false;
            const ls = this._getStorage();
            if (ls && typeof ls.setItem === 'function') {
                ls.setItem(AUDIO_MUTE_STORAGE_KEY, this.muted ? 'true' : 'false');
                return true;
            }
        } catch (_) {
            // Ignorer en environnement restreint
        }
        return false;
    }

    _getAudioCtor() {
        try {
            if (typeof window !== 'undefined' && typeof window.Audio === 'function') {
                return window.Audio;
            }
            if (typeof Audio === 'function') {
                return Audio;
            }
        } catch (_) {
            return null;
        }
        return null;
    }

    _computeTargetVolume(trackId, volumeScale = 1.0) {
        if (this.muted) return 0;
        const track = AUDIO_TRACKS[trackId];
        if (!track) return 0;
        const scale = this._clamp01(volumeScale, 1.0);
        return this._clamp01(track.volume * this.musicVolume * scale, 0);
    }

    _cancelAudioFade(audio) {
        if (!audio) return;
        const timerId = this._audioFades.get(audio);
        if (timerId !== undefined) {
            try { clearInterval(timerId); } catch (_) {}
            this._audioFades.delete(audio);
        }
    }

    _stopFadingOutAudios() {
        for (const audio of this._fadingOutAudios) {
            this._cancelAudioFade(audio);
            try {
                if (typeof audio.pause === 'function') audio.pause();
                audio.currentTime = 0;
            } catch (_) {}
        }
        this._fadingOutAudios.clear();
    }

    _fadeAudioVolume(audio, fromVol, toVol, durationMs = DEFAULT_CROSSFADE_MS, onComplete = null) {
        if (!audio) {
            if (typeof onComplete === 'function') onComplete();
            return;
        }
        this._cancelAudioFade(audio);

        const startVol = this._clamp01(fromVol, 0);
        const endVol = this._clamp01(toVol, 0);
        const dur = Number.isFinite(Number(durationMs)) ? Math.max(0, Number(durationMs)) : DEFAULT_CROSSFADE_MS;

        if (dur <= 0 || Math.abs(endVol - startVol) < 0.0005) {
            try { audio.volume = endVol; } catch (_) {}
            if (typeof onComplete === 'function') onComplete();
            return;
        }

        const stepMs = 30;
        const totalSteps = Math.max(1, Math.round(dur / stepMs));
        let currentStep = 0;

        try { audio.volume = startVol; } catch (_) {}

        const timerId = setInterval(() => {
            currentStep++;
            const ratio = Math.min(1, currentStep / totalSteps);
            const nextVol = this._clamp01(startVol + (endVol - startVol) * ratio, endVol);
            try { audio.volume = nextVol; } catch (_) {}

            if (ratio >= 1) {
                this._cancelAudioFade(audio);
                if (typeof onComplete === 'function') {
                    try { onComplete(); } catch (_) {}
                }
            }
        }, stepMs);

        if (timerId && typeof timerId.unref === 'function') {
            timerId.unref();
        }
        this._audioFades.set(audio, timerId);
    }

    _isAutoplayError(err) {
        if (!err) return false;
        const name = String(err.name || '');
        const msg = String(err.message || '');
        return name === 'NotAllowedError' || /notallowed|user didn't interact|autoplay/i.test(msg);
    }

    _hasUserActivation() {
        if (typeof navigator !== 'undefined' && navigator && navigator.userActivation) {
            return Boolean(navigator.userActivation.hasBeenActive || navigator.userActivation.isActive);
        }
        return Boolean(this._userGestureReceived);
    }

    _bindSfxGestureUnlock() {
        if (this._sfxUnlockBound || !this._audioCtxCtor) return;
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

        this._sfxUnlockBound = true;
        this._sfxUnlockHandler = () => {
            if (!this._hasUserActivation()) return;
            this._userGestureReceived = true;
            this._detachSfxGestureUnlock();
            this._ensureAudioContext();
        };

        try {
            window.addEventListener('click', this._sfxUnlockHandler, { passive: true });
            window.addEventListener('touchend', this._sfxUnlockHandler, { passive: true });
            window.addEventListener('pointerup', this._sfxUnlockHandler, { passive: true });
        } catch (_) {
            this._sfxUnlockBound = false;
            this._sfxUnlockHandler = null;
        }
    }

    _detachSfxGestureUnlock() {
        if (!this._sfxUnlockBound) return;
        this._sfxUnlockBound = false;
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function' && this._sfxUnlockHandler) {
            try {
                window.removeEventListener('click', this._sfxUnlockHandler);
                window.removeEventListener('touchend', this._sfxUnlockHandler);
                window.removeEventListener('pointerup', this._sfxUnlockHandler);
            } catch (_) {}
        }
        this._sfxUnlockHandler = null;
    }

    _ensureAudioContext() {
        if (!this._hasUserActivation()) {
            return null;
        }
        if (!this.ctx && this._audioCtxCtor) {
            try {
                const AudioCtx = this._audioCtxCtor;
                this.ctx = new AudioCtx();
            } catch (_) {
                this.ctx = null;
                this._audioCtxCtor = null;
                return null;
            }
        }
        if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
            try {
                const r = this.ctx.resume();
                if (r && typeof r.catch === 'function') r.catch(() => {});
            } catch (_) {}
        }
        return this.ctx;
    }

    _deferTrackUntilGesture(trackId, options = {}) {
        this.pendingTrack = {
            trackId,
            options: Object.assign({}, options)
        };
        if (this._unlockBound) return;
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

        this._unlockBound = true;
        this._unlockHandler = () => {
            this._userGestureReceived = true;
            this._detachUnlockListeners();
            if (this._hasUserActivation()) {
                this._ensureAudioContext();
            }
            const pending = this.pendingTrack;
            this.pendingTrack = null;
            if (pending && pending.trackId) {
                this.playMusic(pending.trackId, Object.assign({}, pending.options, { forceRestart: true }));
            }
        };

        try {
            window.addEventListener('pointerdown', this._unlockHandler, { once: true });
            window.addEventListener('keydown', this._unlockHandler, { once: true });
            window.addEventListener('touchend', this._unlockHandler, { once: true });
            window.addEventListener('click', this._unlockHandler, { once: true });
        } catch (_) {
            this._unlockBound = false;
            this._unlockHandler = null;
        }
    }

    _detachUnlockListeners() {
        if (!this._unlockBound) return;
        this._unlockBound = false;
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function' && this._unlockHandler) {
            try {
                window.removeEventListener('pointerdown', this._unlockHandler);
                window.removeEventListener('keydown', this._unlockHandler);
                window.removeEventListener('touchend', this._unlockHandler);
                window.removeEventListener('click', this._unlockHandler);
            } catch (_) {}
        }
        this._unlockHandler = null;
    }

    playMusic(trackId, options = {}) {
        const track = AUDIO_TRACKS[trackId];
        if (!track) return false;

        const safeOpts = (options && typeof options === 'object') ? options : {};
        const volumeScale = this._clamp01(safeOpts.volumeScale !== undefined ? safeOpts.volumeScale : 1.0, 1.0);
        const fadeMs = safeOpts.fadeMs !== undefined ? Math.max(0, Number(safeOpts.fadeMs) || 0) : DEFAULT_CROSSFADE_MS;
        const forceRestart = Boolean(safeOpts.forceRestart);

        // Sécurité headless Node.js sans HTML5 Audio
        const AudioCtor = this._getAudioCtor();
        if (!AudioCtor) {
            return false;
        }

        // Déduplication : même piste déjà active -> ajuster uniquement le ducking si volumeScale change
        if (this.currentTrackId === track.id && this.currentAudio && !forceRestart) {
            if (Math.abs(volumeScale - this.currentVolumeScale) > 0.001) {
                this.currentVolumeScale = volumeScale;
                const nextTarget = this._computeTargetVolume(track.id, volumeScale);
                const curVol = typeof this.currentAudio.volume === 'number' ? this.currentAudio.volume : nextTarget;
                this._fadeAudioVolume(this.currentAudio, curVol, nextTarget, fadeMs);
                if (this.pendingTrack && this.pendingTrack.trackId === track.id) {
                    this.pendingTrack.options.volumeScale = volumeScale;
                }
            }
            return true;
        }

        // Annuler d'éventuels anciens fade-out résiduels et piste en attente
        this._stopFadingOutAudios();
        this.pendingTrack = null;

        // Crossfade sortant sur la piste précédente
        const oldAudio = this.currentAudio;
        if (oldAudio) {
            this._cancelAudioFade(oldAudio);
            this._fadingOutAudios.add(oldAudio);
            const oldStartVol = typeof oldAudio.volume === 'number' ? oldAudio.volume : 0;
            this._fadeAudioVolume(oldAudio, oldStartVol, 0, fadeMs, () => {
                try {
                    if (typeof oldAudio.pause === 'function') oldAudio.pause();
                    oldAudio.currentTime = 0;
                } catch (_) {}
                this._fadingOutAudios.delete(oldAudio);
            });
        }

        // Création de la nouvelle piste HTML5 Audio
        let nextAudio = null;
        try {
            nextAudio = new AudioCtor(track.src);
        } catch (_) {
            return false;
        }

        const targetVol = this._computeTargetVolume(track.id, volumeScale);
        const shouldFadeIn = fadeMs > 0 && targetVol > 0;

        try {
            nextAudio.loop = Boolean(track.loop);
            nextAudio.preload = 'auto';
            nextAudio.muted = Boolean(this.muted);
            nextAudio.volume = shouldFadeIn ? 0 : targetVol;
        } catch (_) {}

        this.currentTrackId = track.id;
        this.currentVolumeScale = volumeScale;
        this.currentAudio = nextAudio;

        // Démarrage avec gestion de la politique autoplay des navigateurs
        let playResult = null;
        try {
            if (typeof nextAudio.play === 'function') {
                playResult = nextAudio.play();
            }
        } catch (err) {
            if (this._isAutoplayError(err)) {
                this._deferTrackUntilGesture(track.id, { volumeScale, fadeMs });
                return false;
            }
            return false;
        }

        if (playResult && typeof playResult.then === 'function') {
            playResult.then(() => {
                if (this.currentAudio !== nextAudio) return;
                const finalVol = this._computeTargetVolume(track.id, this.currentVolumeScale);
                if (shouldFadeIn && !this.muted) {
                    const startVol = typeof nextAudio.volume === 'number' ? nextAudio.volume : 0;
                    this._fadeAudioVolume(nextAudio, startVol, finalVol, fadeMs);
                } else {
                    try { nextAudio.volume = finalVol; } catch (_) {}
                }
            }).catch((err) => {
                if (this._isAutoplayError(err) && this.currentAudio === nextAudio) {
                    this._deferTrackUntilGesture(track.id, { volumeScale, fadeMs });
                }
            });
        } else if (shouldFadeIn && !this.muted) {
            this._fadeAudioVolume(nextAudio, 0, targetVol, fadeMs);
        }

        return true;
    }

    stopMusic(options = {}) {
        const safeOpts = (options && typeof options === 'object') ? options : {};
        const fadeMs = safeOpts.fadeMs !== undefined ? Math.max(0, Number(safeOpts.fadeMs) || 0) : 0;

        this._stopFadingOutAudios();
        this.pendingTrack = null;
        this._detachUnlockListeners();

        const activeAudio = this.currentAudio;
        this.currentAudio = null;
        this.currentTrackId = null;
        this.currentVolumeScale = 1.0;

        if (!activeAudio) return;

        this._cancelAudioFade(activeAudio);
        if (fadeMs > 0) {
            this._fadingOutAudios.add(activeAudio);
            const startVol = typeof activeAudio.volume === 'number' ? activeAudio.volume : 0;
            this._fadeAudioVolume(activeAudio, startVol, 0, fadeMs, () => {
                try {
                    if (typeof activeAudio.pause === 'function') activeAudio.pause();
                    activeAudio.currentTime = 0;
                } catch (_) {}
                this._fadingOutAudios.delete(activeAudio);
            });
        } else {
            try {
                if (typeof activeAudio.pause === 'function') activeAudio.pause();
                activeAudio.currentTime = 0;
            } catch (_) {}
        }
    }

    setMusicVolume(v) {
        const n = Number(v);
        if (!Number.isFinite(n)) return this.musicVolume;
        this.musicVolume = this._clamp01(n, this.musicVolume);
        if (this.currentAudio && this.currentTrackId) {
            this._cancelAudioFade(this.currentAudio);
            try {
                this.currentAudio.volume = this._computeTargetVolume(this.currentTrackId, this.currentVolumeScale);
            } catch (_) {}
        }
        return this.musicVolume;
    }

    setSfxVolume(v) {
        const n = Number(v);
        if (!Number.isFinite(n)) return this.sfxVolume;
        this.sfxVolume = this._clamp01(n, this.sfxVolume);
        return this.sfxVolume;
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.currentAudio) {
            this._cancelAudioFade(this.currentAudio);
            try {
                this.currentAudio.muted = this.muted;
                this.currentAudio.volume = this._computeTargetVolume(this.currentTrackId, this.currentVolumeScale);
            } catch (_) {}
        }
        this._saveMutePreference();
        return this.muted;
    }

    isMuted() {
        return Boolean(this.muted);
    }

    play(type) {
        if (this.muted || this.sfxVolume <= 0) return;
        const ctx = this._ensureAudioContext();
        if (!ctx || ctx.state === 'suspended') return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);

            const sfxScale = this.sfxVolume;
            const now = ctx.currentTime || 0;
            if (type === 'hit') {
                osc.type = 'square';
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
                gain.gain.setValueAtTime(0.1 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
            } else if (type === 'collect') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
                gain.gain.setValueAtTime(0.1 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
            } else if (type === 'levelup') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(400, now);
                osc.frequency.setValueAtTime(600, now + 0.1);
                osc.frequency.setValueAtTime(800, now + 0.2);
                gain.gain.setValueAtTime(0.1 * sfxScale, now);
                gain.gain.linearRampToValueAtTime(0, now + 0.5);
                osc.start(now);
                osc.stop(now + 0.5);
            } else if (type === 'harvest') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
                gain.gain.setValueAtTime(0.09 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.09);
                osc.start(now);
                osc.stop(now + 0.09);
            } else if (type === 'craft') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(520, now);
                osc.frequency.setValueAtTime(780, now + 0.08);
                gain.gain.setValueAtTime(0.1 * sfxScale, now);
                gain.gain.linearRampToValueAtTime(0.005 * sfxScale, now + 0.18);
                osc.start(now);
                osc.stop(now + 0.18);
            } else if (type === 'attack') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
                gain.gain.setValueAtTime(0.08 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'dodge') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(320, now);
                osc.frequency.exponentialRampToValueAtTime(120, now + 0.11);
                gain.gain.setValueAtTime(0.075 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.005 * sfxScale), now + 0.11);
                osc.start(now);
                osc.stop(now + 0.11);
            } else if (type === 'heavy_hit') {
                osc.type = 'square';
                osc.frequency.setValueAtTime(190, now);
                osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
                gain.gain.setValueAtTime(0.14 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.008 * sfxScale), now + 0.16);
                osc.start(now);
                osc.stop(now + 0.16);
            } else if (type === 'parry') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
                gain.gain.setValueAtTime(0.11 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.006 * sfxScale), now + 0.14);
                osc.start(now);
                osc.stop(now + 0.14);
            } else if (type === 'boss_charge') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(110, now);
                osc.frequency.exponentialRampToValueAtTime(280, now + 0.32);
                gain.gain.setValueAtTime(0.09 * sfxScale, now);
                gain.gain.linearRampToValueAtTime(0.005 * sfxScale, now + 0.34);
                osc.start(now);
                osc.stop(now + 0.34);
            } else if (type === 'hurt') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(180, now);
                osc.frequency.exponentialRampToValueAtTime(70, now + 0.14);
                gain.gain.setValueAtTime(0.11 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.14);
                osc.start(now);
                osc.stop(now + 0.14);
            } else if (type === 'loot') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(700, now);
                osc.frequency.setValueAtTime(1050, now + 0.05);
                osc.frequency.setValueAtTime(1400, now + 0.1);
                gain.gain.setValueAtTime(0.09 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.16);
                osc.start(now);
                osc.stop(now + 0.16);
            } else if (type === 'quest') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(523, now);
                osc.frequency.setValueAtTime(659, now + 0.12);
                osc.frequency.setValueAtTime(784, now + 0.24);
                gain.gain.setValueAtTime(0.1 * sfxScale, now);
                gain.gain.linearRampToValueAtTime(0.005 * sfxScale, now + 0.38);
                osc.start(now);
                osc.stop(now + 0.38);
            } else if (type === 'ui_open') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.exponentialRampToValueAtTime(660, now + 0.07);
                gain.gain.setValueAtTime(0.07 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.07);
                osc.start(now);
                osc.stop(now + 0.07);
            } else if (type === 'ui_close') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(560, now);
                osc.frequency.exponentialRampToValueAtTime(360, now + 0.07);
                gain.gain.setValueAtTime(0.07 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.01 * sfxScale), now + 0.07);
                osc.start(now);
                osc.stop(now + 0.07);
            } else if (type === 'step_grass' || type === 'step_dirt' || type === 'step_wood' || type === 'step_stone') {
                const pitchJitter = 0.92 + Math.random() * 0.16;
                if (type === 'step_grass') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(145 * pitchJitter, now);
                    osc.frequency.exponentialRampToValueAtTime(75, now + 0.045);
                    gain.gain.setValueAtTime(0.025 * sfxScale, now);
                    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
                } else if (type === 'step_dirt') {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(190 * pitchJitter, now);
                    osc.frequency.exponentialRampToValueAtTime(95, now + 0.04);
                    gain.gain.setValueAtTime(0.03 * sfxScale, now);
                    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
                } else if (type === 'step_wood') {
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(240 * pitchJitter, now);
                    osc.frequency.exponentialRampToValueAtTime(120, now + 0.055);
                    gain.gain.setValueAtTime(0.036 * sfxScale, now);
                    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
                } else {
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(360 * pitchJitter, now);
                    osc.frequency.exponentialRampToValueAtTime(170, now + 0.04);
                    gain.gain.setValueAtTime(0.03 * sfxScale, now);
                    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
                }
                osc.start(now);
                osc.stop(now + 0.06);
            } else if (type === 'jump') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
                gain.gain.setValueAtTime(0.08 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.005 * sfxScale), now + 0.095);
                osc.start(now);
                osc.stop(now + 0.095);
            } else if (type === 'land') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(125, now);
                osc.frequency.exponentialRampToValueAtTime(55, now + 0.06);
                gain.gain.setValueAtTime(0.075 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.004 * sfxScale), now + 0.065);
                osc.start(now);
                osc.stop(now + 0.065);
            } else if (type === 'climb') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(200, now + 0.045);
                gain.gain.setValueAtTime(0.04 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.004 * sfxScale), now + 0.045);
                osc.start(now);
                osc.stop(now + 0.045);
            } else if (type === 'lever') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.setValueAtTime(520, now + 0.05);
                gain.gain.setValueAtTime(0.095 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.008 * sfxScale), now + 0.13);
                osc.start(now);
                osc.stop(now + 0.13);
            } else if (type === 'door_open') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(180, now);
                osc.frequency.setValueAtTime(270, now + 0.09);
                osc.frequency.setValueAtTime(420, now + 0.18);
                gain.gain.setValueAtTime(0.11 * sfxScale, now);
                gain.gain.linearRampToValueAtTime(0.005 * sfxScale, now + 0.30);
                osc.start(now);
                osc.stop(now + 0.30);
            } else if (type === 'checkpoint') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(523, now);
                osc.frequency.setValueAtTime(784, now + 0.08);
                osc.frequency.setValueAtTime(1046, now + 0.16);
                gain.gain.setValueAtTime(0.095 * sfxScale, now);
                gain.gain.linearRampToValueAtTime(0.005 * sfxScale, now + 0.28);
                osc.start(now);
                osc.stop(now + 0.28);
            } else if (type === 'trap') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(260, now);
                osc.frequency.exponentialRampToValueAtTime(85, now + 0.10);
                gain.gain.setValueAtTime(0.09 * sfxScale, now);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.006 * sfxScale), now + 0.105);
                osc.start(now);
                osc.stop(now + 0.105);
            }
        } catch (_) {
            // Safe no-op in headless or restricted audio environments
        }
    }
}

AudioManager.AUDIO_TRACKS = AUDIO_TRACKS;
AudioManager.TRACKS = AUDIO_TRACKS;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioManager;
}
if (typeof window !== 'undefined') {
    window.AUDIO_TRACKS = AUDIO_TRACKS;
    window.AudioManager = AudioManager;
    if (!window.audioManager) {
        window.audioManager = new AudioManager();
    }
}
