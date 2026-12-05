/**
 * src/ui/NotificationManager.js
 * File de notifications temporaires empilées (toasts pixel-art) avec symboles
 * non-uniquement colorés pour l'accessibilité.
 * Compatible Browser (window.NotificationManager) & Node.js (CommonJS).
 */

const NOTIF_STYLES = {
    info: { symbol: '[i]', color: '#f5ebd6', border: 0xd4a438 },
    success: { symbol: '[+]', color: '#8ae645', border: 0x56963a },
    quest: { symbol: '[★]', color: '#ffe37d', border: 0xffe37d },
    loot: { symbol: '[◆]', color: '#a5f3fc', border: 0x2e8fc2 },
    warn: { symbol: '[!]', color: '#ffb74d', border: 0xd48424 },
    error: { symbol: '[X]', color: '#ff8a80', border: 0xc93842 },
    save: { symbol: '[S]', color: '#c5e1a5', border: 0x8ae645 }
};

class NotificationManager {
    constructor() {
        this.scene = null;
        this.entries = [];
        this.history = [];
        this.maxVisible = 4;
        this._depth = 9200;
    }

    attachScene(scene) {
        if (this.scene && this.scene !== scene) {
            this.clear();
        }
        this.scene = scene;
    }

    show(message, type = 'info', durationMs = 2600) {
        if (!message) return null;
        const style = NOTIF_STYLES[type] || NOTIF_STYLES.info;
        const text = `${style.symbol} ${String(message)}`;
        const entry = {
            id: `notif_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
            message: String(message),
            formatted: text,
            type,
            createdAt: Date.now(),
            bg: null,
            label: null,
            timer: null
        };
        this.history.push({ message: entry.message, type, at: entry.createdAt });
        if (this.history.length > 40) this.history.shift();

        // Éviter la duplication immédiate du même message à la suite
        const last = this.entries[this.entries.length - 1];
        if (last && last.message === entry.message && last.type === entry.type) {
            return last;
        }

        if (this.scene && this.scene.add) {
            const bg = this.scene.add.graphics();
            if (typeof bg.setDepth === 'function') bg.setDepth(this._depth);
            const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
            const fontSize = tm ? tm.scaledFontSize(7) : '7px';
            const label = this.scene.add.text(400, 120, text, {
                fontSize,
                fontFamily: '"Press Start 2P", monospace',
                color: style.color,
                stroke: '#120b10',
                strokeThickness: 2
            });
            if (typeof label.setOrigin === 'function') label.setOrigin(0.5, 0.5);
            if (typeof label.setDepth === 'function') label.setDepth(this._depth + 1);
            entry.bg = bg;
            entry.label = label;
        }

        this.entries.push(entry);
        while (this.entries.length > this.maxVisible) {
            this.dismiss(this.entries[0]);
        }
        this._layout();

        if (type === 'error' || type === 'quest' || type === 'save') {
            if (typeof window !== 'undefined' && typeof window.announce === 'function') {
                window.announce(entry.message);
            }
        }

        if (this.scene && this.scene.time && typeof this.scene.time.delayedCall === 'function') {
            entry.timer = this.scene.time.delayedCall(durationMs, () => this.dismiss(entry));
        }
        return entry;
    }

    _layout() {
        const modalOpen = Boolean(typeof window !== 'undefined' && window.uiManager && typeof window.uiManager.hasActiveModal === 'function' && window.uiManager.hasActiveModal());
        const baseY = modalOpen ? 18 : 96;
        const stepY = 24;
        for (let i = 0; i < this.entries.length; i++) {
            const e = this.entries[i];
            const y = baseY + i * stepY;
            const style = NOTIF_STYLES[e.type] || NOTIF_STYLES.info;
            if (e.label && typeof e.label.setPosition === 'function') {
                e.label.setPosition(400, y);
            }
            if (e.bg && typeof e.bg.clear === 'function') {
                const w = Math.min(420, Math.max(160, e.formatted.length * 7 + 20));
                const h = 21;
                const x = Math.round(400 - w / 2);
                const top = Math.round(y - h / 2);
                e.bg.clear();
                e.bg.fillStyle(0x120b10, 0.94);
                e.bg.fillRect(x - 1, top - 1, w + 2, h + 2);
                e.bg.fillStyle(0x1e1513, 0.94);
                e.bg.fillRect(x, top, w, h);
                e.bg.lineStyle(1, style.border, 1);
                e.bg.strokeRect(x, top, w, h);
            }
        }
    }

    dismiss(entry) {
        if (!entry) return;
        const idx = this.entries.indexOf(entry);
        if (idx !== -1) this.entries.splice(idx, 1);
        if (entry.timer && typeof entry.timer.remove === 'function') entry.timer.remove();
        if (entry.bg && typeof entry.bg.destroy === 'function') entry.bg.destroy();
        if (entry.label && typeof entry.label.destroy === 'function') entry.label.destroy();
        this._layout();
    }

    clear() {
        const copy = this.entries.slice();
        copy.forEach(e => this.dismiss(e));
        this.entries = [];
    }
}

const notificationManagerInstance = new NotificationManager();

if (typeof window !== 'undefined') {
    window.NotificationManager = NotificationManager;
    window.notificationManager = notificationManagerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NotificationManager, NOTIF_STYLES, notificationManager: notificationManagerInstance };
}
