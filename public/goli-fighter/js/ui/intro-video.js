/********************************************************************
 * Goli Fighter — Full-Bleed Intro Video Sequencer (Zero-404 Drop-In)
 * Reads ./video/manifest.json. When `studioLogo` / `opening` are null,
 * resolves immediately so the existing CSS boot splash stays untouched.
 * Once the user drops MP4 files and populates manifest.json, clicking
 * `CLICK TO PLAY` (unlocking Web Audio) plays each clip full-bleed
 * inside #stage with a crisp SKIP button and Esc/Space keyboard skip.
 ********************************************************************/

import { isReducedMotion } from '../utils.js';

let cachedManifest = null;

export async function loadVideoManifest() {
    if (cachedManifest) return cachedManifest;
    try {
        const res = await fetch('video/manifest.json', { cache: 'no-cache' });
        if (res && res.ok) {
            const data = await res.json();
            if (data && typeof data === 'object') {
                cachedManifest = data;
                return cachedManifest;
            }
        }
    } catch {}
    cachedManifest = { studioLogo: null, opening: null };
    return cachedManifest;
}

export function getIntroPlaylist(manifest) {
    if (!manifest || typeof manifest !== 'object') return [];
    const list = [];
    if (manifest.studioLogo) list.push({ id: 'studio', src: `video/${manifest.studioLogo}`, label: 'NOSTALOGIC GAMES' });
    if (manifest.opening) list.push({ id: 'opening', src: `video/${manifest.opening}`, label: 'GOLI FIGHTER OPENING' });
    return list;
}

export function playIntroSequence({ container = null, playlist = [] } = {}) {
    if (typeof document === 'undefined' || !Array.isArray(playlist) || playlist.length === 0) {
        return Promise.resolve({ played: 0, skipped: false });
    }
    if (isReducedMotion()) {
        return Promise.resolve({ played: 0, skipped: true });
    }

    const host = container || document.body;
    return new Promise((resolve) => {
        const wrap = document.createElement('div');
        wrap.id = 'gfIntroVideoOverlay';
        wrap.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;z-index:99999;background:#050208;display:flex;align-items:center;justify-content:center;opacity:1;transition:opacity 0.35s ease;overflow:hidden;';

        const video = document.createElement('video');
        video.playsInline = true;
        video.autoplay = true;
        video.muted = false;
        video.preload = 'auto';
        video.style.cssText = 'max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;background:#050208;display:block;';

        const skipBtn = document.createElement('button');
        skipBtn.type = 'button';
        skipBtn.textContent = 'SKIP ▸';
        skipBtn.style.cssText = 'position:absolute;right:24px;bottom:22px;z-index:2;padding:9px 18px;border:2px solid #facc15;background:rgba(5,2,8,0.78);color:#fef08a;font-family:"Bungee","Rajdhani",sans-serif;font-size:13px;letter-spacing:0.08em;cursor:pointer;transform:skewX(-12deg);';

        wrap.appendChild(video);
        wrap.appendChild(skipBtn);
        host.appendChild(wrap);

        let idx = 0;
        let done = false;
        let played = 0;

        function finish(skipped) {
            if (done) return;
            done = true;
            window.removeEventListener('keydown', onKey);
            try { video.pause(); video.removeAttribute('src'); video.load(); } catch {}
            wrap.style.opacity = '0';
            setTimeout(() => {
                if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
                resolve({ played, skipped });
            }, 360);
        }

        function onKey(e) {
            if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                finish(true);
            }
        }

        function playNext() {
            if (done) return;
            if (idx >= playlist.length) {
                finish(false);
                return;
            }
            const item = playlist[idx++];
            video.src = item.src;
            video.onended = () => { played++; playNext(); };
            video.onerror = () => playNext();
            const p = video.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => {
                    // Autoplay with audio blocked — retry muted so visual splash still plays cleanly
                    video.muted = true;
                    const p2 = video.play();
                    if (p2 && typeof p2.catch === 'function') p2.catch(() => playNext());
                });
            }
        }

        skipBtn.addEventListener('click', () => finish(true));
        window.addEventListener('keydown', onKey);
        playNext();
    });
}
