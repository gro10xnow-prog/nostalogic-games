/********************************************************************
 * Goli Fighter — Shared Utilities, Safe Storage, Event Bus & Cache
 ********************************************************************/

const globalScope = typeof window !== 'undefined' ? window : globalThis;

export function safeGetStorage(key, fallback = null) {
    try {
        const val = globalScope.localStorage && globalScope.localStorage.getItem(key);
        return val !== null && val !== undefined ? val : fallback;
    } catch (e) {
        return fallback;
    }
}

export function safeSetStorage(key, value) {
    try {
        if (globalScope.localStorage) {
            globalScope.localStorage.setItem(key, String(value));
            return true;
        }
    } catch (e) {}
    return false;
}

export function safeGetSession(key, fallback = null) {
    try {
        const val = globalScope.sessionStorage && globalScope.sessionStorage.getItem(key);
        return val !== null && val !== undefined ? val : fallback;
    } catch (e) {
        return fallback;
    }
}

export function safeSetSession(key, value) {
    try {
        if (globalScope.sessionStorage) {
            globalScope.sessionStorage.setItem(key, String(value));
            return true;
        }
    } catch (e) {}
    return false;
}

// Lightweight Event Bus to replace setInterval pollers
const _listeners = new Map();
export const GoliEvents = {
    on(event, fn) {
        if (!_listeners.has(event)) _listeners.set(event, new Set());
        _listeners.get(event).add(fn);
        return () => GoliEvents.off(event, fn);
    },
    off(event, fn) {
        const set = _listeners.get(event);
        if (set) set.delete(fn);
    },
    emit(event, payload) {
        const set = _listeners.get(event);
        if (!set) return;
        set.forEach((fn) => {
            try {
                fn(payload);
            } catch (err) {
                console.warn('[GoliEvents]', event, err);
            }
        });
    }
};

// Cached reduced-shake flag (avoids per-frame localStorage reads)
let _reducedShakeCached = safeGetStorage('goli_reduced_shake') === '1';

export function getReducedShake() {
    return _reducedShakeCached;
}

export function setReducedShake(enabled) {
    _reducedShakeCached = !!enabled;
    safeSetStorage('goli_reduced_shake', _reducedShakeCached ? '1' : '0');
    GoliEvents.emit('reducedShakeChange', _reducedShakeCached);
}

// Cached prefers-reduced-motion media query
const _motionQuery = typeof globalScope.matchMedia === 'function'
    ? globalScope.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

export function isReducedMotion() {
    return !!(_motionQuery && _motionQuery.matches);
}

// Cached drawFitText to avoid per-frame ctx.measureText while-loops
const _fitTextCache = new Map();
export function clearFitTextCache() {
    _fitTextCache.clear();
}

export function drawFitText(ctx, text, cx, cy, maxW, baseSize, fontFam) {
    const key = `${text}|${maxW}|${baseSize}|${fontFam}`;
    let size = _fitTextCache.get(key);
    if (size === undefined) {
        size = baseSize;
        ctx.font = `${size}px ${fontFam}`;
        while (size > 9 && ctx.measureText(text).width > maxW) {
            size -= 1;
            ctx.font = `${size}px ${fontFam}`;
        }
        if (_fitTextCache.size > 256) {
            _fitTextCache.clear();
        }
        _fitTextCache.set(key, size);
    } else {
        ctx.font = `${size}px ${fontFam}`;
    }
    ctx.fillText(text, cx, cy);
}

// Screen-reader ARIA live announcer
export function announceA11y(text) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('a11yAnnouncer');
    if (!el) return;
    el.textContent = '';
    if (typeof globalScope.requestAnimationFrame === 'function') {
        globalScope.requestAnimationFrame(() => {
            el.textContent = text;
        });
    } else {
        el.textContent = text;
    }
}
