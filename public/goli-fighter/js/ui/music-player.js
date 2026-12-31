/********************************************************************
 * Goli Fighter — Background Music Crossfader (Independent <audio>)
 ********************************************************************/

import { GoliEvents, safeGetStorage, safeSetStorage } from '../utils.js';

export function initMusicPlayer({ session }) {
/********************************************************************
 * GAME MUSIC — Firoz's own songs (presentation only, no game logic)
 * Two looping <audio> tracks, independent of the Web Audio SFX/Dhol
 * engine:
 *  - "Hau Mau Khau" (music/hau-mau-khau.mp3): the main theme. Plays
 *    on Title, Mode Select, Fighter Select, Arena Select and the
 *    Move List at menu volume, and continues into fights at 40% of
 *    menu volume. Moving between menu screens never restarts it —
 *    one persistent element, only the target volume changes.
 *  - "Chapter Close" (music/chapter-close.mp3): the ending theme.
 *    Plays on the Victory screen (MATCH_OVER) and the Arcade Ending
 *    (ARCADE_ENDING), reached with a ~600ms crossfade from the theme
 *    and crossfaded back when play returns to the menus.
 * Autoplay policy: nothing is attempted before the first user
 * interaction (tap / click / keypress — dismissing the boot splash
 * counts; the splash itself stays silent because no interaction has
 * happened yet). Every play() rejection is caught silently and the
 * start is retried on the next interaction and by the state poller.
 * The MUSIC toggle (Title screen + in-game header) persists in
 * localStorage under 'goli_music_enabled', following the game's
 * existing goli_* key pattern. Music pauses while the tab is hidden
 * and resumes on return when MUSIC is ON.
 ********************************************************************/
(function () {
    var MENU_VOL = 0.8;
    var FIGHT_VOL = MENU_VOL * 0.4;   // fights: ~40% of menu volume
    var FADE_MS = 600;                // track crossfade
    var STORE_KEY = 'goli_music_enabled';

    var themeEl = document.createElement('audio');
    themeEl.src = 'music/hau-mau-khau.mp3';
    themeEl.loop = true;
    themeEl.preload = 'auto';
    themeEl.setAttribute('aria-hidden', 'true');
    themeEl.volume = 0;

    var endingEl = document.createElement('audio');
    endingEl.src = 'music/chapter-close.mp3';
    endingEl.loop = true;
    endingEl.preload = 'auto';
    endingEl.setAttribute('aria-hidden', 'true');
    endingEl.volume = 0;

    document.body.appendChild(themeEl);
    document.body.appendChild(endingEl);

    var musicOn = true;
    var savedMusic = safeGetStorage(STORE_KEY, null);
    if (savedMusic !== null) musicOn = savedMusic !== '0';

    var interacted = false;  // first tap / click / keypress seen
    var sounding = null;     // 'theme' | 'ending' | null — track faded in (or fading in)

    function elFor(track) { return track === 'ending' ? endingEl : themeEl; }

    function fadeTo(el, target, ms, pauseAtEnd) {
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
        try {
            var p = el.play();
            if (p && typeof p.catch === 'function') {
                p.catch(function () { /* blocked — retried on next interaction */ });
            }
        } catch (e) {}
    }

    // What should be audible right now, from the live screen + match
    // state (read-only — the same live state the Victory overlay reads).
    function currentContext() {
        var fightActive = false;
        try {
            fightActive = document.getElementById('screen-fight').classList.contains('active');
        } catch (e) {}
        if (fightActive) {
            var ms = '';
            var ms = session.matchState || '';
            if (ms === 'MATCH_OVER' || ms === 'ARCADE_ENDING') {
                return { track: 'ending', vol: MENU_VOL };
            }
            return { track: 'theme', vol: FIGHT_VOL };
        }
        return { track: 'theme', vol: MENU_VOL };
    }

    function applyMusic() {
        if (!musicOn || !interacted || document.hidden) return;
        var want = currentContext();
        var wantEl = elFor(want.track);
        var otherEl = elFor(want.track === 'theme' ? 'ending' : 'theme');
        if (sounding !== want.track) {
            // Track switch (or first start): crossfade — new track in
            // from silence, old track out, then pause the old one.
            if (wantEl.paused) { wantEl.volume = 0; tryPlay(wantEl); }
            fadeTo(wantEl, want.vol, FADE_MS, false);
            if (!otherEl.paused || otherEl.volume > 0) fadeTo(otherEl, 0, FADE_MS, true);
            sounding = want.track;
        } else if (wantEl.paused) {
            // Was paused underneath us (tab hidden, blocked start):
            // bring the same track back with a fade-in.
            wantEl.volume = 0;
            tryPlay(wantEl);
            fadeTo(wantEl, want.vol, FADE_MS, false);
        } else if (!wantEl._gfFade && Math.abs(wantEl.volume - want.vol) > 0.02) {
            // Same track, new context (menu <-> fight): volume only.
            fadeTo(wantEl, want.vol, 450, false);
        }
    }

    function stopMusicNow() {
        [themeEl, endingEl].forEach(function (el) {
            if (el._gfFade) { clearInterval(el._gfFade); el._gfFade = null; }
            el.volume = 0;
            try { el.pause(); } catch (e) {}
        });
        sounding = null;
    }

    // ---- MUSIC toggle (Title screen + in-game header, kept in sync) ----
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
        if (!musicOn) stopMusicNow();       // OFF stops immediately
        else { interacted = true; applyMusic(); }  // ON resumes this screen's track
    }

    var headerToggle = document.getElementById('btnMusicToggle');
    if (headerToggle) headerToggle.addEventListener('click', toggleMusic);
    var titleToggle = document.getElementById('btnMusicToggleTitle');
    if (titleToggle) titleToggle.addEventListener('click', toggleMusic);
    syncToggleLabels();

    // ---- First interaction starts the music; listeners stay on so a
    // blocked play() is retried on the next interaction. ----
    function onInteraction() {
        interacted = true;
        applyMusic();
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
        window.addEventListener(evt, onInteraction, true);
    });

    // ---- Tab hidden: pause. Tab visible: resume if MUSIC is ON. ----
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            [themeEl, endingEl].forEach(function (el) {
                if (el._gfFade) { clearInterval(el._gfFade); el._gfFade = null; }
                el.volume = 0;
                try { el.pause(); } catch (e) {}
            });
            sounding = null;  // applyMusic restarts the context track on return
        } else {
            applyMusic();
        }
    });

    // ---- Follow screen / match-state changes (event-driven) ----
    GoliEvents.on('screenChange', applyMusic);
    GoliEvents.on('matchStateChange', applyMusic);
})();
}
