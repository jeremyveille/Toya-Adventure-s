/**
 * src/systems/InteractionManager.js
 * Système générique d'interaction contextuelle (Interactable + InteractionManager).
 * Sélectionne l'élément le plus pertinent selon la distance, le rayon, la priorité et l'orientation.
 * Compatible navigateur (window.InteractionManager / window.Interactable) et Node.js (CommonJS + new Function).
 */

const INTERACTABLE_DEFAULT_VERBS = {
    talk: 'Parler',
    open: 'Ouvrir',
    harvest: 'Récolter',
    examine: 'Examiner',
    use: 'Utiliser',
    activate: 'Activer'
};

let _nextInteractableUid = 1;

class Interactable {
    /**
     * @param {Object} target - Objet du monde ({ x, y, ... })
     * @param {Object} config
     */
    constructor(target, config = {}) {
        const cfg = (config && typeof config === 'object') ? config : {};
        this.target = target || null;
        this.id = cfg.id || (target && target.id) || `interactable_${_nextInteractableUid++}`;
        this.type = cfg.type || 'examine';

        const rawRadius = cfg.radius !== undefined
            ? cfg.radius
            : (cfg.interactionRadius !== undefined
                ? cfg.interactionRadius
                : (target && typeof target.interactionRadius === 'number' ? target.interactionRadius : 72));
        this.radius = (typeof rawRadius === 'number' && Number.isFinite(rawRadius) && rawRadius > 0) ? rawRadius : 72;

        this.label = cfg.label !== undefined ? cfg.label : (cfg.prompt !== undefined ? cfg.prompt : '');
        this.promptAction = cfg.promptAction || 'INTERACT';
        this.priority = (typeof cfg.priority === 'number' && Number.isFinite(cfg.priority)) ? cfg.priority : 0;
        this.facingRequired = Boolean(cfg.facingRequired);
        this.facingConeDot = (typeof cfg.facingConeDot === 'number' && Number.isFinite(cfg.facingConeDot))
            ? cfg.facingConeDot
            : 0.15;
        this.onInteract = (typeof cfg.onInteract === 'function') ? cfg.onInteract : null;
        this.canInteract = (typeof cfg.canInteract === 'function') ? cfg.canInteract : null;
        this.active = cfg.active !== undefined ? Boolean(cfg.active) : true;
        this._fallbackPosition = (cfg.position && typeof cfg.position.x === 'number' && typeof cfg.position.y === 'number')
            ? { x: cfg.position.x, y: cfg.position.y }
            : null;
    }

    /**
     * Retourne la position actuelle { x, y } de la cible.
     * @returns {{x: number, y: number}}
     */
    getPosition() {
        if (this.target) {
            if (typeof this.target.x === 'number' && Number.isFinite(this.target.x) &&
                typeof this.target.y === 'number' && Number.isFinite(this.target.y)) {
                return { x: this.target.x, y: this.target.y };
            }
            if (this.target.position && typeof this.target.position.x === 'number' && typeof this.target.position.y === 'number') {
                return { x: this.target.position.x, y: this.target.position.y };
            }
        }
        if (this._fallbackPosition) {
            return { x: this._fallbackPosition.x, y: this._fallbackPosition.y };
        }
        return { x: 0, y: 0 };
    }

    /**
     * Indique si cet élément peut être ciblé et déclenché à cet instant.
     * @param {Object} player
     * @param {Object} scene
     * @returns {boolean}
     */
    isAvailable(player = null, scene = null) {
        if (!this.active) return false;
        if (this.target) {
            if (this.target.active === false) return false;
            if (this.target.isDestroyed === true || this.target.isDepleted === true) return false;
        }
        if (this.canInteract) {
            return Boolean(this.canInteract(player, scene, this));
        }
        return true;
    }

    /**
     * Formate l'indication contextuelle selon le périphérique actif (clavier ou manette).
     * @param {Object|null} inputManager
     * @returns {string}
     */
    getPromptText(inputManager = null) {
        const im = inputManager || (typeof window !== 'undefined' && window.inputManager ? window.inputManager : null);
        const rawLabel = (typeof this.label === 'function') ? this.label(this) : this.label;
        const verb = rawLabel || INTERACTABLE_DEFAULT_VERBS[this.type] || 'Interagir';
        if (im && typeof im.getPrompt === 'function') {
            return im.getPrompt(this.promptAction, verb);
        }
        return verb ? `[E] ${verb}` : '[E]';
    }
}

class InteractionManager {
    /**
     * @param {Phaser.Scene|null} scene
     */
    constructor(scene = null) {
        this.scene = scene;
        this.interactables = [];
        this.activeTarget = null;
        this._lastPromptText = '';
    }

    /**
     * Enregistre (ou met à jour) une cible interactive dans la scène.
     * @param {Object|Interactable} targetOrInteractable
     * @param {Object} config
     * @returns {Interactable|null}
     */
    register(targetOrInteractable, config = {}) {
        if (!targetOrInteractable) return null;

        let item;
        if (targetOrInteractable instanceof Interactable) {
            item = targetOrInteractable;
            if (config && typeof config === 'object') {
                if (config.radius !== undefined) item.radius = config.radius;
                if (config.label !== undefined) item.label = config.label;
                if (config.priority !== undefined) item.priority = config.priority;
                if (config.facingRequired !== undefined) item.facingRequired = Boolean(config.facingRequired);
                if (config.facingConeDot !== undefined) item.facingConeDot = config.facingConeDot;
                if (typeof config.onInteract === 'function') item.onInteract = config.onInteract;
                if (typeof config.canInteract === 'function') item.canInteract = config.canInteract;
            }
        } else {
            item = new Interactable(targetOrInteractable, config);
        }

        // Déduplication par cible ou identifiant explicite
        this.interactables = this.interactables.filter(existing => {
            if (existing === item) return false;
            if (item.target && existing.target === item.target && existing.type === item.type) return false;
            if (item.id && existing.id === item.id) return false;
            return true;
        });

        this.interactables.push(item);
        return item;
    }

    /**
     * Supprime une cible ou un identifiant enregistré.
     * @param {Object|string} targetOrId
     */
    unregister(targetOrId) {
        if (!targetOrId) return;
        this.interactables = this.interactables.filter(entry =>
            entry !== targetOrId &&
            entry.target !== targetOrId &&
            entry.id !== targetOrId
        );
        if (this.activeTarget && !this.interactables.includes(this.activeTarget)) {
            this.activeTarget = null;
        }
    }

    /**
     * Vide toutes les cibles enregistrées.
     */
    clear() {
        this.interactables = [];
        this.activeTarget = null;
        this._lastPromptText = '';
    }

    _getPlayerFacingVector(player) {
        if (player && player.facingVector && typeof player.facingVector.x === 'number' && typeof player.facingVector.y === 'number') {
            const len = Math.hypot(player.facingVector.x, player.facingVector.y) || 1;
            return { x: player.facingVector.x / len, y: player.facingVector.y / len };
        }
        const facing = (player && typeof player.facing === 'string') ? player.facing : 'down';
        switch (facing) {
            case 'left': return { x: -1, y: 0 };
            case 'right': return { x: 1, y: 0 };
            case 'up': return { x: 0, y: -1 };
            case 'down':
            default:
                return { x: 0, y: 1 };
        }
    }

    /**
     * Sélectionne l'interactable le plus pertinent à portée du joueur.
     * @param {Object} player
     * @param {Object} scene
     * @returns {Interactable|null}
     */
    getBestTarget(player, scene = this.scene) {
        if (!player || player.active === false) {
            this.activeTarget = null;
            return null;
        }

        const px = (typeof player.x === 'number' && Number.isFinite(player.x)) ? player.x : 0;
        const py = (typeof player.y === 'number' && Number.isFinite(player.y)) ? player.y : 0;
        const facingVec = this._getPlayerFacingVector(player);

        let best = null;
        let bestScore = Infinity;
        let bestDist = Infinity;

        for (let i = 0; i < this.interactables.length; i++) {
            const item = this.interactables[i];
            if (!item || !item.isAvailable(player, scene)) continue;

            const pos = item.getPosition();
            const dx = pos.x - px;
            const dy = pos.y - py;
            const dist = Math.hypot(dx, dy);

            if (dist > item.radius) continue;

            const dot = dist <= 1e-4
                ? 1
                : ((dx / dist) * facingVec.x + (dy / dist) * facingVec.y);

            if (item.facingRequired && dot < item.facingConeDot) {
                continue;
            }

            const normDist = item.radius > 0 ? (dist / item.radius) : 0;
            const score = normDist - (item.priority * 0.25) - (dot * 0.35);

            if (score < bestScore - 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && dist < bestDist)) {
                bestScore = score;
                bestDist = dist;
                best = item;
            }
        }

        this.activeTarget = best;
        return best;
    }

    /**
     * Déclenche l'interaction sur la meilleure cible disponible.
     * @param {Object} player
     * @param {Object} scene
     * @returns {*}
     */
    triggerBest(player, scene = this.scene) {
        const best = this.getBestTarget(player, scene);
        if (!best) return false;
        if (typeof best.onInteract === 'function') {
            const res = best.onInteract(player, scene, best);
            return res === undefined ? true : res;
        }
        if (best.target && typeof best.target.harvest === 'function' && best.type === 'harvest') {
            return best.target.harvest(player, scene);
        }
        return false;
    }

    /**
     * Retourne le texte d'aide contextuel pour la cible courante (ou '' si aucune).
     * @param {Object} player
     * @param {Object|null} inputManager
     * @param {Object} scene
     * @returns {string}
     */
    getContextPrompt(player, inputManager = null, scene = this.scene) {
        const best = this.getBestTarget(player, scene);
        if (!best) return '';
        return best.getPromptText(inputManager);
    }

    /**
     * Met à jour la cible active et n'émet 'PromptUpdate' qu'en cas de changement.
     * @param {Object} player
     * @param {Object|null} inputManager
     * @param {Object} scene
     * @returns {string}
     */
    update(player, inputManager = null, scene = this.scene) {
        const prompt = this.getContextPrompt(player, inputManager, scene);
        if (prompt !== this._lastPromptText) {
            this._lastPromptText = prompt;
            if (scene && scene.events && typeof scene.events.emit === 'function') {
                scene.events.emit('PromptUpdate', prompt, this.activeTarget);
            }
        }
        return prompt;
    }
}

if (typeof window !== 'undefined') {
    window.Interactable = Interactable;
    window.InteractionManager = InteractionManager;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { InteractionManager, Interactable };
}
