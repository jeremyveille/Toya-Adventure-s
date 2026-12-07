/**
 * src/ui/dom/ContextMenuController.js
 * Contrôleur de menu contextuel HTML/CSS accessible (role="menu", role="menuitem"),
 * navigation clavier (Flèches, Home, End, Entrée, Échap), fermeture au clic extérieur,
 * bornage viewport et synchronisation bidirectionnelle avec ContextMenuManager.
 * Compatible Browser (window.ContextMenuController / window.contextMenuController) & Node.js (CommonJS).
 */

class ContextMenuController {
    constructor() {
        this._el = null;
        this._isOpen = false;
        this._items = [];
        this._itemButtons = [];
        this._bounds = null;
        this._previouslyFocused = null;
        this._outsideBound = false;
        this._openingEvent = null;

        this._onDocumentPointerDown = (e) => {
            if (!this._isOpen) return;
            if (this._openingEvent && e === this._openingEvent) {
                this._openingEvent = null;
                return;
            }
            const target = e && e.target ? e.target : null;
            if (this._el && target && typeof this._el.contains === 'function' && this._el.contains(target)) {
                return;
            }
            if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number' && this.containsPoint(e.clientX, e.clientY)) {
                return;
            }
            this.close();
        };

        this._onDocumentKeyDown = (e) => {
            if (!this._isOpen || !e) return;
            if (e.key === 'Escape' || e.key === 'Esc') {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
                this.close({ restoreFocus: true });
            }
        };
    }

    get isOpen() {
        return Boolean(this._isOpen);
    }

    get bounds() {
        return this._bounds;
    }

    get items() {
        return this._items;
    }

    _getViewportSize() {
        const vw = (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth > 0)
            ? window.innerWidth
            : 800;
        const vh = (typeof window !== 'undefined' && typeof window.innerHeight === 'number' && window.innerHeight > 0)
            ? window.innerHeight
            : 600;
        return { vw, vh };
    }

    _ensureElement() {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
            return null;
        }
        if (this._el && this._el.parentNode) {
            return this._el;
        }
        const existing = typeof document.getElementById === 'function' ? document.getElementById('hybrid-context-menu') : null;
        if (existing) {
            this._el = existing;
            return this._el;
        }
        const el = document.createElement('div');
        el.id = 'hybrid-context-menu';
        el.className = 'hybrid-context-menu is-hidden';
        el.setAttribute('role', 'menu');
        el.setAttribute('aria-label', 'Menu contextuel');
        el.setAttribute('aria-hidden', 'true');
        el.inert = true;
        el.hidden = true;
        el.style.pointerEvents = 'auto';
        el.style.position = 'fixed';
        el.style.zIndex = '70';

        el.addEventListener('pointerdown', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            this._notifyPointerInteraction();
        });
        el.addEventListener('contextmenu', (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
        });
        el.addEventListener('keydown', (e) => this._handleMenuKeyDown(e));

        const host = document.body
            || (typeof document.getElementById === 'function' && (document.getElementById('ui-overlay') || document.getElementById('game-container')))
            || null;
        if (host && typeof host.appendChild === 'function') {
            host.appendChild(el);
        }
        this._el = el;
        return this._el;
    }

    _bindOutsideListeners() {
        if (this._outsideBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
        document.addEventListener('pointerdown', this._onDocumentPointerDown);
        document.addEventListener('keydown', this._onDocumentKeyDown);
        this._outsideBound = true;
    }

    _unbindOutsideListeners() {
        if (!this._outsideBound || typeof document === 'undefined' || typeof document.removeEventListener !== 'function') return;
        document.removeEventListener('pointerdown', this._onDocumentPointerDown);
        document.removeEventListener('keydown', this._onDocumentKeyDown);
        this._outsideBound = false;
    }

    _notifyPointerInteraction() {
        if (typeof window === 'undefined') return;
        if (window.inputContextController && typeof window.inputContextController.notifyDomPointerInteraction === 'function') {
            window.inputContextController.notifyDomPointerInteraction();
            return;
        }
        if (window.uiManager && typeof window.uiManager.consumePointerClick === 'function') {
            window.uiManager.consumePointerClick(180);
        }
        if (window.inputManager && window.inputManager._mouseState) {
            window.inputManager._mouseState.leftJustDown = false;
            window.inputManager._mouseState.rightJustDown = false;
        }
    }

    _getEnabledButtons() {
        return this._itemButtons.filter(b => b && !b.disabled && b.getAttribute('aria-disabled') !== 'true');
    }

    _focusButtonAt(index) {
        const enabled = this._getEnabledButtons();
        if (enabled.length === 0) return;
        const safeIdx = ((index % enabled.length) + enabled.length) % enabled.length;
        const target = enabled[safeIdx];
        if (target && typeof target.focus === 'function') {
            target.focus();
        }
    }

    _handleMenuKeyDown(e) {
        if (!e || !this._isOpen) return;
        const enabled = this._getEnabledButtons();
        const active = (typeof document !== 'undefined') ? document.activeElement : null;
        const currentIdx = enabled.indexOf(active);

        if (e.key === 'ArrowDown') {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            this._focusButtonAt(currentIdx < 0 ? 0 : currentIdx + 1);
        } else if (e.key === 'ArrowUp') {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            this._focusButtonAt(currentIdx < 0 ? enabled.length - 1 : currentIdx - 1);
        } else if (e.key === 'Home') {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            this._focusButtonAt(0);
        } else if (e.key === 'End') {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            this._focusButtonAt(enabled.length - 1);
        } else if (e.key === 'Escape' || e.key === 'Esc') {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
            this.close({ restoreFocus: true });
        } else if (e.key === 'Enter' || e.key === ' ') {
            if (active && enabled.includes(active) && typeof active.click === 'function') {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                active.click();
            }
        }
    }

    _syncManagerState(open, options = []) {
        if (typeof window === 'undefined' || !window.contextMenuManager) return;
        const cm = window.contextMenuManager;
        cm.isOpen = Boolean(open);
        cm.items = open ? options.slice() : [];
        if (open && this._bounds) {
            if (window.hybridUI && typeof window.hybridUI.viewportToPhaser === 'function') {
                const tl = window.hybridUI.viewportToPhaser(this._bounds.x, this._bounds.y);
                const br = window.hybridUI.viewportToPhaser(this._bounds.x + this._bounds.w, this._bounds.y + this._bounds.h);
                cm.bounds = {
                    x: tl.x,
                    y: tl.y,
                    w: Math.max(1, br.x - tl.x),
                    h: Math.max(1, br.y - tl.y)
                };
            } else {
                cm.bounds = Object.assign({}, this._bounds);
            }
        } else {
            cm.bounds = null;
        }
    }

    open(clientX, clientY, options = []) {
        this.close({ restoreFocus: false, silentSync: true });
        if (!Array.isArray(options) || options.length === 0) return false;

        if (typeof window !== 'undefined') {
            if (window.tooltipController && typeof window.tooltipController.hide === 'function') {
                window.tooltipController.hide();
            }
            if (window.tooltipManager && typeof window.tooltipManager.hide === 'function') {
                window.tooltipManager.hide();
            }
        }

        if (typeof document !== 'undefined') {
            this._previouslyFocused = document.activeElement || null;
        }
        this._openingEvent = (typeof window !== 'undefined' && window.event) ? window.event : null;
        if (this._openingEvent && typeof setTimeout === 'function') {
            setTimeout(() => { this._openingEvent = null; }, 0);
        }

        this._items = options.slice();
        this._isOpen = true;
        this._itemButtons = [];

        const { vw, vh } = this._getViewportSize();
        const maxChars = Math.max(12, ...options.map(o => String((o && o.label) || '').length));
        const estW = Math.min(240, Math.max(168, maxChars * 8 + 28));
        const estH = options.length * 34 + 12;

        const el = this._ensureElement();
        if (el) {
            el.innerHTML = '';
            options.forEach((opt) => {
                if (!opt) return;
                const btn = document.createElement('button');
                btn.type = 'button';
                const variantClass = opt.variant === 'forest'
                    ? ' hybrid-context-item--forest'
                    : ((opt.variant === 'danger' || opt.variant === 'close') ? ' hybrid-context-item--danger' : '');
                btn.className = `hybrid-context-item${variantClass}`;
                btn.setAttribute('role', 'menuitem');
                btn.textContent = String(opt.label || '');

                const isDisabled = Boolean(opt.disabled);
                if (isDisabled) {
                    btn.disabled = true;
                    btn.setAttribute('aria-disabled', 'true');
                }

                btn.addEventListener('click', (e) => {
                    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                    this._notifyPointerInteraction();
                    if (isDisabled) return;
                    const cb = opt.onClick;
                    this.close({ restoreFocus: false });
                    if (typeof cb === 'function') cb();
                });

                el.appendChild(btn);
                this._itemButtons.push(btn);
            });

            el.inert = false;
            el.hidden = false;
            el.classList.remove('is-hidden');
            el.setAttribute('aria-hidden', 'false');
            el.style.display = 'flex';
        }

        const rect = (el && typeof el.getBoundingClientRect === 'function') ? el.getBoundingClientRect() : null;
        const w = (rect && rect.width > 0) ? rect.width : estW;
        const h = (rect && rect.height > 0) ? rect.height : estH;

        let mx = Math.round(typeof clientX === 'number' && Number.isFinite(clientX) ? clientX : vw / 2);
        let my = Math.round(typeof clientY === 'number' && Number.isFinite(clientY) ? clientY : vh / 2);
        if (mx + w > vw - 8) mx = Math.max(8, mx - w);
        if (my + h > vh - 8) my = Math.max(8, my - h);
        mx = Math.max(8, Math.min(Math.max(8, vw - w - 8), mx));
        my = Math.max(8, Math.min(Math.max(8, vh - h - 8), my));

        this._bounds = { x: mx, y: my, w, h };
        if (el && el.style) {
            el.style.left = `${mx}px`;
            el.style.top = `${my}px`;
        }

        this._bindOutsideListeners();
        this._syncManagerState(true, this._items);
        this._focusButtonAt(0);

        if (typeof window !== 'undefined' && typeof window.announce === 'function') {
            window.announce('Menu contextuel ouvert.');
        }
        return true;
    }

    containsPoint(clientX, clientY) {
        if (!this._isOpen) return false;
        if (typeof clientX !== 'number' || typeof clientY !== 'number') return false;
        if (this._el && typeof this._el.getBoundingClientRect === 'function') {
            const r = this._el.getBoundingClientRect();
            if (r && r.width > 0 && r.height > 0) {
                return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
            }
        }
        if (!this._bounds) return false;
        const b = this._bounds;
        return clientX >= b.x && clientX <= b.x + b.w && clientY >= b.y && clientY <= b.y + b.h;
    }

    containsPhaserPoint(phaserX, phaserY) {
        if (!this._isOpen) return false;
        if (typeof window !== 'undefined' && window.hybridUI && typeof window.hybridUI.phaserToViewport === 'function') {
            const vp = window.hybridUI.phaserToViewport(phaserX, phaserY);
            return this.containsPoint(vp.x, vp.y);
        }
        return this.containsPoint(phaserX, phaserY);
    }

    close(options = {}) {
        const wasOpen = this._isOpen;
        this._isOpen = false;
        this._items = [];
        this._itemButtons = [];
        this._bounds = null;
        this._openingEvent = null;
        this._unbindOutsideListeners();

        const prevFocus = this._previouslyFocused;
        this._previouslyFocused = null;

        // Libère le focus hors du menu contextuel AVANT aria-hidden="true" / hidden=true
        if (typeof document !== 'undefined') {
            const isInsideMenu = (el) => Boolean(
                el && this._el && (
                    el === this._el ||
                    (typeof this._el.contains === 'function' && this._el.contains(el))
                )
            );
            if (
                wasOpen && options && options.restoreFocus &&
                prevFocus && prevFocus !== document.body &&
                prevFocus.isConnected !== false &&
                !isInsideMenu(prevFocus) &&
                typeof prevFocus.focus === 'function'
            ) {
                try {
                    prevFocus.focus();
                } catch (_) {}
            }
            if (isInsideMenu(document.activeElement) && typeof document.activeElement.blur === 'function') {
                try {
                    document.activeElement.blur();
                } catch (_) {}
            }
        }

        if (this._el) {
            this._el.inert = true;
            this._el.hidden = true;
            this._el.classList.add('is-hidden');
            this._el.setAttribute('aria-hidden', 'true');
            if (this._el.style) this._el.style.display = 'none';
            this._el.innerHTML = '';
        }

        if (!(options && options.silentSync)) {
            this._syncManagerState(false, []);
        }
    }
}

const contextMenuControllerInstance = new ContextMenuController();

if (typeof window !== 'undefined') {
    window.ContextMenuController = ContextMenuController;
    window.contextMenuController = contextMenuControllerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ContextMenuController,
        contextMenuController: contextMenuControllerInstance
    };
}
