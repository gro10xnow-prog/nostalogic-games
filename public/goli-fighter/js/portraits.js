/********************************************************************
 * Goli Fighter — High-Res Hero Busts & Victory Art Loader
 * Reads ./portraits/manifest.json (zero-404 drop-in seam).
 * Supports per-fighter `shout` (Super Flash cut-in / VS face-off)
 * and `victory` (full-body Victory screen illustration) transparent
 * RGBA WebPs. Returns null synchronously while unloaded/absent so
 * renderers fall back seamlessly to sprite sheets or Fighter rig.
 ********************************************************************/

import { GoliEvents } from './utils.js';

let manifest = {};
let manifestPromise = null;
const cache = Object.create(null);

function cacheKey(charId, kind) {
    return `${charId}:${kind}`;
}

export function initPortraitManifest() {
    if (manifestPromise) return manifestPromise;
    if (typeof fetch === 'undefined') {
        manifestPromise = Promise.resolve(manifest);
        return manifestPromise;
    }
    manifestPromise = fetch('portraits/manifest.json', { cache: 'no-cache' })
        .then((res) => (res && res.ok ? res.json() : null))
        .then((data) => {
            if (data && typeof data === 'object') {
                manifest = data;
                if (GoliEvents) GoliEvents.emit('portraitManifestLoaded', manifest);
            }
            return manifest;
        })
        .catch(() => manifest);
    return manifestPromise;
}

export function resolvePortraitFile(charId, kind) {
    if (!charId || !kind) return null;
    const entry = manifest[charId];
    if (!entry || typeof entry !== 'object') return null;
    const file = entry[kind];
    return typeof file === 'string' && file.trim() ? file.trim() : null;
}

export function loadFighterPortrait(charId, kind) {
    if (typeof Image === 'undefined') return Promise.resolve(null);
    const file = resolvePortraitFile(charId, kind);
    if (!file) return Promise.resolve(null);

    const key = cacheKey(charId, kind);
    const existing = cache[key];
    if (existing && existing.loaded) return Promise.resolve(existing.image);
    if (existing && existing.promise) return existing.promise;

    const record = { loaded: false, image: null, promise: null };
    cache[key] = record;
    record.promise = new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            record.image = img;
            record.loaded = true;
            if (GoliEvents) GoliEvents.emit('portraitLoaded', { charId, kind });
            resolve(img);
        };
        img.onerror = () => {
            record.loaded = false;
            resolve(null);
        };
        img.src = `portraits/${file}`;
    });
    return record.promise;
}

export function getFighterPortrait(charId, kind) {
    if (!charId || !kind) return null;
    const key = cacheKey(charId, kind);
    const rec = cache[key];
    if (rec && rec.loaded && rec.image) return rec.image;
    if (!rec && resolvePortraitFile(charId, kind)) {
        // Trigger lazy load transparently on first hot-loop lookup
        loadFighterPortrait(charId, kind);
    }
    return null;
}

export function preloadMatchPortraits(p1Id, p2Id) {
    return initPortraitManifest().then(() =>
        Promise.all([
            loadFighterPortrait(p1Id, 'shout'),
            loadFighterPortrait(p1Id, 'victory'),
            loadFighterPortrait(p2Id, 'shout'),
            loadFighterPortrait(p2Id, 'victory')
        ])
    );
}
