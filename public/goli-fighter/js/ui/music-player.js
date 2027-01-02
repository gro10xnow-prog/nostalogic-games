/********************************************************************
 * Goli Fighter — Arcade Multi-Track BGM & Announcer Crossfader
 * Preserves Firoz's original songs (`hau-mau-khau.mp3`, `chapter-close.mp3`)
 * and upgrades Select / Fight / Announcer seamlessly from `./audio/manifest.json`.
 * Zero 404s when optional manifest entries are null.
 * Pauses BGM automatically while the full-screen intro video plays.
 ********************************************************************/

import { GoliEvents, safeGetStorage, safeSetStorage } from '../utils.js';

export function initMusicPlayer({ session }) {
(function () {
    var MENU_VOL = 0.78;
    var SELECT_VOL = 0.72;
    var FIGHT_VOL = 0.56;
    var FADE_MS = 550;
    var STORE_KEY = 'goli_music_enabled';

    function makeAudio(src) {
        var el = document.createElement('audio');
        el.src = src;
        el.loop = true;
        el.preload = 'none';
        el.setAttribute('aria-hidden', 'true');
        el.volume = 0;
        document.body.appendChild(el);
        return el;
    }

    var tracks = {
        theme: makeAudio('music/hau-mau-khau.mp3'),
        ending: makeAudio('music/chapter-close.mp3'),
        select: null,
        fight: null
    };
    var announcerClips = {};

    // Load optional upgrade manifest cleanly (zero 404s for missing entries)
    fetch('audio/manifest.json', { cache: 'no-cache' })
        .then(function (res) { return (res && res.ok) ? res.json() : null; })
        .then(function (manifest) {
            if (!manifest || typeof manifest !== 'object') return;
            if (manifest.menuBgm) tracks.theme = makeAudio('audio/' + manifest.menuBgm);
            if (manifest.selectBgm) tracks.select = makeAudio('audio/' + manifest.selectBgm);
            if (manifest.fightBgm) tracks.fight = makeAudio('audio/' + manifest.fightBgm);
            if (manifest.announcer && typeof manifest.announcer === 'object') {
                Object.keys(manifest.announcer).forEach(function (k) {
                    var f = manifest.announcer[k];
                    if (f) {
                        var a = document.createElement('audio');
                        a.src = 'audio/' + f;
                        a.preload = 'auto';
                        a.setAttribute('aria-hidden', 'true');
                        announcerClips[k] = a;
                    }
                });
            }
            applyMusic();
        })
        .catch(function () {});

    var musicOn = true;
    var savedMusic = safeGetStorage(STORE_KEY, null);
    if (savedMusic !== null) musicOn = savedMusic !== '0';

    var interacted = false;
    var sounding = null;
    var lastMatchState = '';

    function allTrackEls() {
        return Object.keys(tracks).map(function (k) { return tracks[k]; }).filter(Boolean);
    }

    function fadeTo(el, target, ms, pauseAtEnd) {
        if (!el) return;
        if (el._gfFade) { clearInterval(el._gfFade); el._gfFade = null; }
        var start = el.volume;
        var diff = target - start;
        if (Math.abs(diff) < 0.02 || ms <= 0) {
            el.volume = target;
            if (pauseAtEnd && target === 0) { try { el.pause(); } catch (e) {} }
            return;
        }
        var steps = Math.max(2, Math.round(ms / 50));
        var i = 0;
        el._gfFade = setInterval(function () {
            i++;
            var v = start + diff * (i / steps);
            el.volume = v < 0 ? 0 : (v > 1 ? 1 : v);
            if (i >= steps) {
                clearInterval(el._gfFade);
                el._gfFade = null;
                if (pauseAtEnd && target === 0) { try { el.pause(); } catch (e) {} }
            }
        }, 50);
    }

    function tryPlay(el) {
        if (!el) return;
        try {
            var p = el.play();
            if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (e) {}
    }

    function playAnnouncer(key) {
        if (!musicOn || !interacted || document.hidden) return;
        var clip = announcerClips[key];
        if (!clip) return;
        try {
            clip.currentTime = 0;
            clip.volume = 0.95;
            tryPlay(clip);
        } catch (e) {}
    }

    function isIntroVideoPlaying() {
        return Boolean(document.getElementById('gfIntroVideoOverlay'));
    }

    function currentContext() {
        var fightActive = false;
        var selectActive = false;
        try {
            fightActive = Boolean(document.getElementById('screen-fight')?.classList.contains('active'));
            selectActive = Boolean(document.getElementById('screen-select')?.classList.contains('active'));
        } catch (e) {}

        if (fightActive) {
            var ms = session.matchState || '';
            if (ms === 'MATCH_OVER' || ms === 'ARCADE_ENDING') {
                return { key: 'ending', vol: MENU_VOL };
            }
            return tracks.fight
                ? { key: 'fight', vol: FIGHT_VOL }
                : { key: 'theme', vol: MENU_VOL * 0.4 };
        }
        if (selectActive && tracks.select) {
            return { key: 'select', vol: SELECT_VOL };
        }
        return { key: 'theme', vol: MENU_VOL };
    }

    function applyMusic() {
        if (!musicOn || !interacted || document.hidden || isIntroVideoPlaying()) {
            if (isIntroVideoPlaying()) stopMusicNow();
            return;
        }
        var want = currentContext();
        var wantEl = tracks[want.key] || tracks.theme;
        if (!wantEl) return;

        if (sounding !== want.key) {
            Object.keys(tracks).forEach(function (k) {
                var el = tracks[k];
                if (!el || el === wantEl) return;
                if (!el.paused || el.volume > 0) fadeTo(el, 0, FADE_MS, true);
            });
            if (wantEl.paused) { wantEl.volume = 0; tryPlay(wantEl); }
            fadeTo(wantEl, want.vol, FADE_MS, false);
            sounding = want.key;
        } else if (wantEl.paused) {
            wantEl.volume = 0;
            tryPlay(wantEl);
            fadeTo(wantEl, want.vol, FADE_MS, false);
        } else if (!wantEl._gfFade && Math.abs(wantEl.volume - want.vol) > 0.02) {
            fadeTo(wantEl, want.vol, 420, false);
        }
    }

    function stopMusicNow() {
        allTrackEls().forEach(function (el) {
            if (el._gfFade) { clearInterval(el._gfFade); el._gfFade = null; }
            el.volume = 0;
            try { el.pause(); } catch (e) {}
        });
        sounding = null;
    }

    function handleMatchState() {
        var ms = session.matchState || '';
        if (ms && ms !== lastMatchState) {
            lastMatchState = ms;
            if (ms === 'INTRO') {
                var roundNum = ((session.p1?.roundsWon || 0) + (session.p2?.roundsWon || 0)) + 1;
                if (roundNum >= 3) playAnnouncer('finalRound');
                else if (roundNum === 2) playAnnouncer('round2');
                else playAnnouncer('round1');
            } else if (ms === 'FIGHT') {
                playAnnouncer('fight');
            } else if (ms === 'ROUND_OVER') {
                var p1Full = session.p1 && session.p1.hp >= session.p1.maxHp;
                var p2Full = session.p2 && session.p2.hp >= session.p2.maxHp;
                if (p1Full || p2Full) playAnnouncer('perfect');
                else playAnnouncer('ko');
            } else if (ms === 'MATCH_OVER' || ms === 'ARCADE_ENDING') {
                playAnnouncer('winner');
            }
        }
        applyMusic();
    }

    function syncToggleLabels() {
        var label = musicOn ? 'MUSIC: ON' : 'MUSIC: OFF';
        var headerBtn = document.getElementById('btnMusicToggle');
        if (headerBtn) {
            headerBtn.textContent = label;
            headerBtn.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
        }
        var titleLabel = document.getElementById('btnMusicToggleTitleLabel');
        if (titleLabel) titleLabel.textContent = label;
        var titleBtn = document.getElementById('btnMusicToggleTitle');
        if (titleBtn) titleBtn.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
    }

    function toggleMusic() {
        musicOn = !musicOn;
        safeSetStorage(STORE_KEY, musicOn ? '1' : '0');
        syncToggleLabels();
        if (!musicOn) stopMusicNow();
        else { interacted = true; applyMusic(); }
    }

    var headerToggle = document.getElementById('btnMusicToggle');
    if (headerToggle) headerToggle.addEventListener('click', toggleMusic);
    var titleToggle = document.getElementById('btnMusicToggleTitle');
    if (titleToggle) titleToggle.addEventListener('click', toggleMusic);
    syncToggleLabels();

    function onInteraction() {
        interacted = true;
        applyMusic();
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
        window.addEventListener(evt, onInteraction, true);
    });

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) stopMusicNow();
        else applyMusic();
    });

    GoliEvents.on('screenChange', applyMusic);
    GoliEvents.on('matchStateChange', handleMatchState);
})();
}
