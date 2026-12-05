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

    /**
     * Détecte l'entité interactive sous le curseur souris (coordonnées monde) pour le système
     * d'interaction intelligent 100 % souris et les curseurs dynamiques.
     * Priorité : Boss > Ennemis > Objets au sol > PNJ > Établi > Autel > Coffre > Portail > Panneau > Ressources > Portes.
     */
    pickWorldTarget(worldX, worldY, scene = this.scene) {
        if (!scene || typeof worldX !== 'number' || typeof worldY !== 'number') return null;
        const distTo = (tx, ty) => Math.hypot(worldX - tx, worldY - ty);

        // 1. Boss
        if (scene.bossGroup && typeof scene.bossGroup.getChildren === 'function') {
            const bosses = scene.bossGroup.getChildren();
            for (let i = 0; i < bosses.length; i++) {
                const b = bosses[i];
                if (!b || !b.active || b.visible === false) continue;
                if (distTo(b.x, b.y - 24) <= 52) {
                    return {
                        kind: 'boss',
                        target: b,
                        x: b.x,
                        y: b.y,
                        cursor: 'attack',
                        interactRange: 68,
                        highlightRadius: 34,
                        label: b.name || 'Gardien des Lieux',
                        canInteract: true
                    };
                }
            }
        }

        // 2. Ennemis actifs
        if (scene.enemies && typeof scene.enemies.getChildren === 'function') {
            const enemies = scene.enemies.getChildren();
            let bestEnemy = null;
            let bestDist = 42;
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e || !e.active || e.isDead || (typeof e.hp === 'number' && e.hp <= 0)) continue;
                const d = distTo(e.x, e.y - 16);
                if (d < bestDist) {
                    bestDist = d;
                    bestEnemy = e;
                }
            }
            if (bestEnemy) {
                const nameMap = {
                    minor: 'Slime Forestier',
                    slime: 'Slime Forestier',
                    wolf: 'Loup des Bois',
                    boar: 'Sanglier Cuirassé',
                    goblin: 'Gobelin Éclaireur',
                    shooter: 'Archer Gobelin',
                    goblin_shooter: 'Archer Gobelin',
                    skeleton: 'Sentinelle Squelette',
                    ancient_spirit: 'Esprit Ancien',
                    major: 'Gardien des Lieux'
                };
                const label = bestEnemy.displayName || nameMap[bestEnemy.enemyType] || 'Ennemi';
                return {
                    kind: 'enemy',
                    target: bestEnemy,
                    x: bestEnemy.x,
                    y: bestEnemy.y,
                    cursor: 'attack',
                    interactRange: 64,
                    highlightRadius: 24,
                    label: `${label} (${Math.max(1, Math.ceil(bestEnemy.hp || 1))}/${bestEnemy.maxHp || 30} PV)`,
                    canInteract: true
                };
            }
        }

        // 3. Objets ramassables au sol (Pickups)
        if (Array.isArray(scene.pickups)) {
            for (let i = 0; i < scene.pickups.length; i++) {
                const pk = scene.pickups[i];
                if (!pk || !pk.active || pk.collected) continue;
                if (distTo(pk.x, pk.y) <= 28) {
                    return {
                        kind: 'pickup',
                        target: pk,
                        x: pk.x,
                        y: pk.y,
                        cursor: 'pickup',
                        interactRange: 44,
                        highlightRadius: 18,
                        label: `Ramasser ${pk.itemName || pk.itemId || 'objet'}`,
                        canInteract: true
                    };
                }
            }
        }

        // 4. Zones interactives (PNJ, Établi, Autel, Coffre, Passage, Panneau)
        if (scene.interactiveZones && typeof scene.interactiveZones.getChildren === 'function') {
            const zones = scene.interactiveZones.getChildren();
            let bestZone = null;
            let bestScore = Infinity;
            for (let i = 0; i < zones.length; i++) {
                const z = zones[i];
                if (!z || z.active === false) continue;
                const d = distTo(z.x, z.y - 12);
                const hitR = z.npcData ? 40 : (z.altarData ? 48 : 38);
                if (d <= hitR && d < bestScore) {
                    bestScore = d;
                    bestZone = z;
                }
            }
            if (bestZone) {
                if (bestZone.npcData) {
                    return {
                        kind: 'npc',
                        target: bestZone,
                        x: bestZone.x,
                        y: bestZone.y,
                        cursor: 'talk',
                        interactRange: 78,
                        highlightRadius: 24,
                        label: `Parler à ${bestZone.npcData.name || 'PNJ'}`,
                        canInteract: true
                    };
                }
                if (bestZone.workbenchData) {
                    return {
                        kind: 'workbench',
                        target: bestZone,
                        x: bestZone.x,
                        y: bestZone.y,
                        cursor: 'open',
                        interactRange: 80,
                        highlightRadius: 28,
                        label: "Utiliser l'établi",
                        canInteract: true
                    };
                }
                if (bestZone.altarData) {
                    return {
                        kind: 'altar',
                        target: bestZone,
                        x: bestZone.x,
                        y: bestZone.y,
                        cursor: 'open',
                        interactRange: 78,
                        highlightRadius: 32,
                        label: `Activer ${bestZone.altarData.name || "l'Autel Runique"}`,
                        canInteract: true
                    };
                }
                if (bestZone.chestData) {
                    const opened = Boolean(bestZone.chestData.opened);
                    return {
                        kind: 'chest',
                        target: bestZone,
                        x: bestZone.x,
                        y: bestZone.y,
                        cursor: opened ? 'invalid' : 'open',
                        interactRange: 76,
                        highlightRadius: 24,
                        label: opened ? 'Coffre déjà ouvert' : 'Ouvrir le coffre',
                        canInteract: !opened,
                        reasonIfInvalid: 'Ce coffre est déjà ouvert.'
                    };
                }
                if (bestZone.gateData) {
                    const opened = Boolean(bestZone.gateData.opened);
                    return {
                        kind: 'gate',
                        target: bestZone,
                        x: bestZone.x,
                        y: bestZone.y,
                        cursor: opened ? 'move' : 'open',
                        interactRange: 82,
                        highlightRadius: 28,
                        label: opened ? 'Passage ouvert' : 'Ouvrir le passage',
                        canInteract: !opened
                    };
                }
                if (bestZone.signText) {
                    return {
                        kind: 'sign',
                        target: bestZone,
                        x: bestZone.x,
                        y: bestZone.y,
                        cursor: 'talk',
                        interactRange: 74,
                        highlightRadius: 22,
                        label: 'Lire le panneau',
                        canInteract: true
                    };
                }
            }
        }

        // 4b. Barrière de passage fermée (Clairière)
        if (scene.gate && !scene.gate.isOpen && typeof scene.gate.x === 'number' && typeof scene.gate.y === 'number') {
            if (distTo(scene.gate.x, scene.gate.y) <= 44) {
                return {
                    kind: 'gate',
                    target: scene.gate,
                    x: scene.gate.x,
                    y: scene.gate.y,
                    cursor: 'open',
                    interactRange: 82,
                    highlightRadius: 30,
                    label: 'Examiner la barrière',
                    canInteract: true
                };
            }
        }

        // 5. Ressources récoltables (Arbres / Souches / Minerais / Herbes / Fibres / Baies / Cristaux)
        const resCandidates = [];
        if (scene.resourceGroup && typeof scene.resourceGroup.getChildren === 'function') {
            resCandidates.push(...scene.resourceGroup.getChildren());
        }
        if (Array.isArray(scene.resourceNodes)) {
            scene.resourceNodes.forEach(rn => {
                if (rn && !resCandidates.includes(rn)) resCandidates.push(rn);
            });
        }
        let bestRes = null;
        let bestResDist = 38;
        for (let i = 0; i < resCandidates.length; i++) {
            const r = resCandidates[i];
            if (!r || r.active === false || r.isDestroyed || r.isDepleted) continue;
            const d = distTo(r.x, r.y - 8);
            if (d < bestResDist) {
                bestResDist = d;
                bestRes = r;
            }
        }
        if (bestRes) {
            const rawType = (bestRes.resData && (bestRes.resData.yields || bestRes.resData.type)) || bestRes.type || bestRes.resourceType || 'wood';
            let cursor = 'wood';
            let label = 'Couper Bois';
            if (rawType === 'stone' || rawType === 'rock') { cursor = 'mine'; label = 'Miner Pierre'; }
            else if (rawType === 'copper') { cursor = 'mine'; label = 'Miner Cuivre'; }
            else if (rawType === 'crystal') { cursor = 'mine'; label = 'Extraire Cristal'; }
            else if (rawType === 'herb' || rawType === 'plant') { cursor = 'gather'; label = 'Cueillir Herbe'; }
            else if (rawType === 'fiber') { cursor = 'gather'; label = 'Cueillir Fibre'; }
            else if (rawType === 'berry') { cursor = 'gather'; label = 'Cueillir Baies'; }
            else { cursor = 'wood'; label = 'Couper Bois'; }

            return {
                kind: 'resource',
                resourceType: rawType,
                target: bestRes,
                x: bestRes.x,
                y: bestRes.y,
                cursor,
                interactRange: 78,
                highlightRadius: 26,
                label,
                canInteract: true
            };
        }

        // 6. Portes & Portails de transition de carte
        if (scene.doorGroup && typeof scene.doorGroup.getChildren === 'function') {
            const doors = scene.doorGroup.getChildren();
            for (let i = 0; i < doors.length; i++) {
                const dr = doors[i];
                if (!dr || dr.active === false || !dr.doorData) continue;
                const d = distTo(dr.x, dr.y);
                if (d <= 44) {
                    const destName = (typeof MapsData !== 'undefined' && MapsData[dr.doorData.targetMap] && MapsData[dr.doorData.targetMap].displayName)
                        ? MapsData[dr.doorData.targetMap].displayName
                        : (dr.doorData.targetMap || 'Zone suivante');
                    return {
                        kind: 'door',
                        target: dr,
                        x: dr.x,
                        y: dr.y,
                        cursor: 'open',
                        interactRange: 48,
                        highlightRadius: 26,
                        label: `Vers ${destName}`,
                        canInteract: true
                    };
                }
            }
        }

        return null;
    }
}

if (typeof window !== 'undefined') {
    window.Interactable = Interactable;
    window.InteractionManager = InteractionManager;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { InteractionManager, Interactable };
}
