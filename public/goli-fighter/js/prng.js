/********************************************************************
 * Goli Fighter — Deterministic Seeded PRNG (Mulberry32)
 * Zero DOM / Zero Math.random() inside MatchSession simulation.
 ********************************************************************/

export const DEFAULT_SEED = 0x6d2b79f5;

export function createPrng(seed = DEFAULT_SEED) {
    let state = (Number.isFinite(seed) ? (seed >>> 0) : DEFAULT_SEED) || DEFAULT_SEED;

    function next() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    function int(min, max) {
        const lo = Math.ceil(min);
        const hi = Math.floor(max);
        return lo + Math.floor(next() * (hi - lo + 1));
    }

    function pick(arr) {
        if (!Array.isArray(arr) || arr.length === 0) return undefined;
        return arr[Math.floor(next() * arr.length)];
    }

    function getState() {
        return state;
    }

    return { next, int, pick, getState };
}
