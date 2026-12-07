/**
 * src/ui/dom/TooltipController.js
 * Contrôleur d'infobulles HTML/CSS riches avec badges, deltas de comparaison (▲ / ▼ / [✓]),
 * déclenchement souris & focus clavier, et bornage strict dans le viewport.
 * Compatible Browser (window.TooltipController / window.tooltipController) & Node.js (CommonJS).
 */

class TooltipController {
    constructor() {
        this._el = null;
        this._visible = false;
        this._lastPayload = null;
        this._anchorEl = null;
        this._position = { x: 0, y: 0 };
        this._globalBound = false;
        this._onScrollOrResize = () => {
            if (this._visible) this.hide();
        };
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
        const existing = typeof document.getElementById === 'function' ? document.getElementById('hybrid-tooltip') : null;
        if (existing) {
            this._el = existing;
            return this._el;
        }
        const el = document.createElement('div');
        el.id = 'hybrid-tooltip';
        el.className = 'hybrid-tooltip is-hidden';
        el.setAttribute('role', 'tooltip');
        el.setAttribute('aria-hidden', 'true');
        el.hidden = true;
        el.style.pointerEvents = 'none';
        el.style.position = 'fixed';
        el.style.zIndex = '60';

        const host = document.body
            || (typeof document.getElementById === 'function' && (document.getElementById('ui-overlay') || document.getElementById('game-container')))
            || null;
        if (host && typeof host.appendChild === 'function') {
            host.appendChild(el);
        }
        this._el = el;
        this._bindGlobalListeners();
        return this._el;
    }

    _bindGlobalListeners() {
        if (this._globalBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
        window.addEventListener('resize', this._onScrollOrResize);
        window.addEventListener('blur', this._onScrollOrResize);
        this._globalBound = true;
    }

    _normalizePayload(payload) {
        if (!payload) return null;
        if (typeof payload === 'string') {
            return { title: payload, badges: [], lines: [] };
        }
        const lines = Array.isArray(payload.lines)
            ? payload.lines.slice()
            : (payload.body ? [String(payload.body)] : []);
        const badges = Array.isArray(payload.badges) ? payload.badges.slice() : [];
        return {
            title: String(payload.title || ''),
            badges,
            lines
        };
    }

    _classifyLine(lineText) {
        const str = String(lineText || '');
        if (str.includes('▲')) return 'hybrid-tooltip-line hybrid-delta-pos';
        if (str.includes('▼')) return 'hybrid-tooltip-line hybrid-delta-neg';
        if (str.includes('[✓]') || str.includes('= Stats')) return 'hybrid-tooltip-line hybrid-delta-eq';
        return 'hybrid-tooltip-line';
    }

    _renderContent(el, normalized) {
        if (!el) return;
        el.innerHTML = '';

        if (normalized.title) {
            const titleEl = document.createElement('div');
            titleEl.className = 'hybrid-tooltip-title';
            titleEl.textContent = normalized.title;
            el.appendChild(titleEl);
        }

        if (normalized.badges && normalized.badges.length > 0) {
            const badgesWrap = document.createElement('div');
            badgesWrap.className = 'hybrid-tooltip-badges';
            normalized.badges.forEach((b) => {
                const badgeEl = document.createElement('span');
                const variant = (b && typeof b === 'object' && b.variant) ? ` hybrid-badge--${b.variant}` : '';
                badgeEl.className = `hybrid-badge${variant}`;
                badgeEl.textContent = (b && typeof b === 'object') ? String(b.label || '') : String(b);
                badgesWrap.appendChild(badgeEl);
            });
            el.appendChild(badgesWrap);
        }

        if (normalized.lines && normalized.lines.length > 0) {
            const linesWrap = document.createElement('div');
            linesWrap.className = 'hybrid-tooltip-lines';
            normalized.lines.forEach((line) => {
                const lineEl = document.createElement('div');
                lineEl.className = this._classifyLine(line);
                lineEl.textContent = String(line);
                linesWrap.appendChild(lineEl);
            });
            el.appendChild(linesWrap);
        }
    }

    _clampAndPosition(el, clientX, clientY, normalized) {
        const { vw, vh } = this._getViewportSize();
        const rawX = typeof clientX === 'number' && Number.isFinite(clientX) ? clientX : Math.round(vw / 2);
        const rawY = typeof clientY === 'number' && Number.isFinite(clientY) ? clientY : Math.round(vh / 2);

        const rect = (el && typeof el.getBoundingClientRect === 'function') ? el.getBoundingClientRect() : null;
        const maxLineLen = Math.max(
            (normalized.title || '').length,
            ...(normalized.lines || []).map(l => String(l).length),
            14
        );
        const estW = Math.min(280, Math.max(150, maxLineLen * 7 + 24));
        const estH = Math.max(36, 28 + (normalized.lines ? normalized.lines.length * 18 : 0) + (normalized.badges && normalized.badges.length ? 22 : 0));

        const w = (rect && rect.width > 0) ? rect.width : estW;
        const h = (rect && rect.height > 0) ? rect.height : estH;

        let left = Math.round(rawX + 14);
        let top = Math.round(rawY + 14);

        if (left + w > vw - 8) {
            left = Math.round(rawX - w - 12);
        }
        if (top + h > vh - 8) {
            top = Math.round(rawY - h - 12);
        }

        left = Math.max(8, Math.min(Math.max(8, vw - w - 8), left));
        top = Math.max(8, Math.min(Math.max(8, vh - h - 8), top));

        this._position = { x: left, y: top };
        if (el && el.style) {
            el.style.left = `${left}px`;
            el.style.top = `${top}px`;
        }
    }

    _syncManagerState(visible, payload) {
        if (typeof window !== 'undefined' && window.tooltipManager) {
            window.tooltipManager.visible = Boolean(visible);
            if (visible && payload) {
                window.tooltipManager.lastPayload = {
                    title: payload.title || '',
                    lines: Array.isArray(payload.lines) ? payload.lines.slice() : []
                };
            }
        }
    }

    show(clientX, clientY, payload) {
        const normalized = this._normalizePayload(payload);
        if (!normalized || (!normalized.title && normalized.lines.length === 0)) {
            this.hide();
            return false;
        }

        this._lastPayload = normalized;
        this._visible = true;
        this._anchorEl = null;

        const el = this._ensureElement();
        if (el) {
            this._renderContent(el, normalized);
            el.hidden = false;
            el.classList.remove('is-hidden');
            el.setAttribute('aria-hidden', 'false');
            el.style.display = 'block';
            this._clampAndPosition(el, clientX, clientY, normalized);
        } else {
            this._clampAndPosition(null, clientX, clientY, normalized);
        }

        this._syncManagerState(true, normalized);
        return true;
    }

    showForElement(el, payload) {
        if (!el) {
            return this.show(0, 0, payload);
        }
        const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
        const cx = rect && (rect.width > 0 || rect.left > 0) ? (rect.left + Math.min(rect.width, 40)) : 200;
        const cy = rect && (rect.height > 0 || rect.top > 0) ? (rect.top + rect.height) : 200;
        const shown = this.show(cx, cy, payload);
        this._anchorEl = el;
        return shown;
    }

    move(clientX, clientY) {
        if (!this._visible || !this._lastPayload) return;
        const el = this._ensureElement();
        this._clampAndPosition(el, clientX, clientY, this._lastPayload);
    }

    hide() {
        this._visible = false;
        this._anchorEl = null;
        if (this._el) {
            this._el.hidden = true;
            this._el.classList.add('is-hidden');
            this._el.setAttribute('aria-hidden', 'true');
            if (this._el.style) this._el.style.display = 'none';
        }
        this._syncManagerState(false, null);
    }

    isVisible() {
        return Boolean(this._visible);
    }

    getElement() {
        return this._el;
    }
}

const tooltipControllerInstance = new TooltipController();

if (typeof window !== 'undefined') {
    window.TooltipController = TooltipController;
    window.tooltipController = tooltipControllerInstance;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TooltipController,
        tooltipController: tooltipControllerInstance
    };
}
