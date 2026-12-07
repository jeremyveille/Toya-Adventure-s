/**
 * src/ui/ContextMenuManager.js
 * Menu contextuel clic droit (100 % souris) pour les objets, emplacements d'équipement
 * et actions rapides, avec gestion de fermeture propre et blocage des clics monde.
 * Compatible Browser (window.ContextMenuManager) & Node.js (CommonJS).
 */

class ContextMenuManager {
    constructor() {
        this.scene = null;
        this.isOpen = false;
        this.items = [];
        this.bounds = null;
        this._bg = null;
        this._buttons = [];
        this._depth = 9600;
    }

    attachScene(scene) {
        if (this.scene && this.scene !== scene) {
            this.close();
        }
        this.scene = scene;
    }

    open(x, y, options = []) {
        this.close();
        if (!Array.isArray(options) || options.length === 0) return false;

        if (typeof window !== 'undefined' &&
            window.hybridUI && typeof window.hybridUI.isActive === 'function' && window.hybridUI.isActive() &&
            window.contextMenuController && typeof window.contextMenuController.open === 'function') {
            const px = typeof x === 'number' ? x : 320;
            const py = typeof y === 'number' ? y : 220;
            const vp = typeof window.hybridUI.phaserToViewport === 'function'
                ? window.hybridUI.phaserToViewport(px, py)
                : { x: px, y: py };
            return Boolean(window.contextMenuController.open(vp.x, vp.y, options));
        }

        this.items = options;
        this.isOpen = true;

        const rowH = 24;
        const maxChars = Math.max(12, ...options.map(o => String(o.label || '').length));
        const w = Math.min(210, Math.max(128, maxChars * 8 + 20));
        const h = options.length * rowH + 10;

        let mx = Math.round(typeof x === 'number' ? x : 320);
        let my = Math.round(typeof y === 'number' ? y : 220);
        if (mx + w > 792) mx = Math.max(8, mx - w);
        if (my + h > 592) my = Math.max(8, my - h);
        this.bounds = { x: mx, y: my, w, h };

        if (!this.scene || !this.scene.add) return true;

        const tm = (typeof window !== 'undefined' && window.themeManager) ? window.themeManager : null;
        this._bg = this.scene.add.graphics();
        if (typeof this._bg.setDepth === 'function') this._bg.setDepth(this._depth);
        if (tm && typeof tm.drawPanel === 'function') {
            tm.drawPanel(this._bg, mx, my, w, h, { variant: 'tooltip', alpha: 0.98 });
        } else {
            this._bg.fillStyle(0x1a1210, 0.98);
            this._bg.fillRect(mx, my, w, h);
            this._bg.lineStyle(1, 0xd4a438, 1);
            this._bg.strokeRect(mx, my, w, h);
        }

        options.forEach((opt, idx) => {
            const by = my + 5 + idx * rowH;
            if (tm && typeof tm.createButton === 'function') {
                const btn = tm.createButton(
                    this.scene,
                    mx + 5,
                    by,
                    w - 10,
                    rowH - 2,
                    opt.label,
                    () => {
                        this.close();
                        if (typeof opt.onClick === 'function') opt.onClick();
                    },
                    {
                        depth: this._depth + 1,
                        fontSize: 8,
                        disabled: Boolean(opt.disabled),
                        variant: opt.variant || 'wood',
                        color: opt.color
                    }
                );
                if (btn) this._buttons.push(btn);
            }
        });

        return true;
    }

    containsPoint(px, py) {
        if (typeof window !== 'undefined' &&
            window.hybridUI && typeof window.hybridUI.isActive === 'function' && window.hybridUI.isActive() &&
            window.contextMenuController && window.contextMenuController.isOpen &&
            typeof window.contextMenuController.containsPhaserPoint === 'function') {
            return window.contextMenuController.containsPhaserPoint(px, py);
        }
        if (!this.isOpen || !this.bounds) return false;
        const b = this.bounds;
        return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
    }

    close() {
        this.isOpen = false;
        this.items = [];
        this.bounds = null;
        if (this._bg && typeof this._bg.destroy === 'function') {
            this._bg.destroy();
        }
        this._bg = null;
        this._buttons.forEach(b => {
            if (b && typeof b.destroy === 'function') b.destroy();
        });
        this._buttons = [];
        if (typeof window !== 'undefined' &&
            window.contextMenuController &&
            window.contextMenuController.isOpen &&
            typeof window.contextMenuController.close === 'function') {
            window.contextMenuController.close({ silentSync: true });
        }
    }
}

const contextMenuManagerInstance = new ContextMenuManager();

if (typeof window !== 'undefined') {
    window.ContextMenuManager = ContextMenuManager;
    window.contextMenuManager = contextMenuManagerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ContextMenuManager, contextMenuManager: contextMenuManagerInstance };
}
