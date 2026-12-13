/********************************************************************
 * Goli Fighter — Shared Utilities, Safe Storage, Event Bus & Cache
 ********************************************************************/

(function (global) {
    'use strict';

    function safeGetStorage(key, fallback = null) {
        try {
            const val = global.localStorage && global.localStorage.getItem(key);
            return val !== null && val !== undefined ? val : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function safeSetStorage(key, value) {
        try {
            if (global.localStorage) {
                global.localStorage.setItem(key, String(value));
                return true;
            }
        } catch (e) {}
        return false;
    }

    function safeGetSession(key, fallback = null) {
        try {
            const val = global.sessionStorage && global.sessionStorage.getItem(key);
            return val !== null && val !== undefined ? val : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function safeSetSession(key, value) {
        try {
            if (global.sessionStorage) {
                global.sessionStorage.setItem(key, String(value));
                return true;
            }
        } catch (e) {}
        return false;
    }

    // Cached reduced-shake flag (avoids per-frame localStorage reads)
    let _reducedShakeCached = safeGetStorage('goli_reduced_shake') === '1';

    function getReducedShake() {
        return _reducedShakeCached;
    }

    function setReducedShake(enabled) {
        _reducedShakeCached = !!enabled;
        safeSetStorage('goli_reduced_shake', _reducedShakeCached ? '1' : '0');
        GoliEvents.emit('reducedShakeChange', _reducedShakeCached);
    }

    // Cached prefers-reduced-motion media query
    const _motionQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function isReducedMotion() {
        return !!(_motionQuery && _motionQuery.matches);
    }

    // Lightweight Event Bus to replace setInterval pollers
    const _listeners = new Map();
    const GoliEvents = {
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

    // Cached drawFitText to avoid per-frame ctx.measureText while-loops
    const _fitTextCache = new Map();
    function drawFitText(ctx, text, cx, cy, maxW, baseSize, fontFam) {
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
    function announceA11y(text) {
        const el = document.getElementById('a11yAnnouncer');
        if (!el) return;
        el.textContent = '';
        global.requestAnimationFrame(() => {
            el.textContent = text;
        });
    }

    global.safeGetStorage = safeGetStorage;
    global.safeSetStorage = safeSetStorage;
    global.safeGetSession = safeGetSession;
    global.safeSetSession = safeSetSession;
    global.getReducedShake = getReducedShake;
    global.setReducedShake = setReducedShake;
    global.isReducedMotion = isReducedMotion;
    global.GoliEvents = GoliEvents;
    global.drawFitText = drawFitText;
    global.announceA11y = announceA11y;
})(window);
