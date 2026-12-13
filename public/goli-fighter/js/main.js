/********************************************************************
 * Goli Fighter — Input Handling, Boot & Platform Lifecycle
 ********************************************************************/

(function (global) {
    'use strict';

    function isTextInputFocused() {
        const el = document.activeElement;
        if (!el) return false;
        const tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }

    function isFightScreenActive() {
        const fightEl = document.getElementById('screen-fight');
        return !!(fightEl && fightEl.classList.contains('active'));
    }

    window.addEventListener('keydown', (e) => {
        if (isTextInputFocused()) return;

        // Title Screen Enter / Space shortcut
        if (e.code === 'Enter' || e.code === 'Space') {
            const titleScreen = document.getElementById('screen-title');
            if (titleScreen && titleScreen.classList.contains('active')) {
                e.preventDefault();
                if (typeof sfx !== 'undefined' && sfx.init) sfx.init();
                const btnPlay = document.getElementById('btnPlay');
                if (btnPlay) {
                    btnPlay.click();
                } else if (typeof __goliShowScreen === 'function') {
                    __goliShowScreen('mode');
                }
                return;
            }
        }

        // Scope preventDefault strictly to active fight screen (and Tab on moves screen)
        const fightActive = isFightScreenActive();
        const movesActive = !!(document.getElementById('screen-moves') && document.getElementById('screen-moves').classList.contains('active'));
        if (fightActive && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Enter'].includes(e.code)) {
            e.preventDefault();
        } else if (movesActive && e.code === 'Tab') {
            e.preventDefault();
        }

        if (e.code === 'Tab' && (fightActive || movesActive)) {
            moveListModalEl.classList.toggle('hidden');
            return;
        }

        if (!fightActive) return;

        // Any keypress skips the VS face-off beat straight into the intro
        if (matchState === 'VS_INTRO') {
            keys[e.code] = true;
            finishVsIntro();
            return;
        }

        // Allow pressing Enter or Space on Ladder Map, Continue Screen, or Ending Screen
        if (e.code === 'Enter' || e.code === 'Space') {
            if (matchState === 'LADDER_MAP') {
                stateTimer = 1;
                return;
            } else if (matchState === 'CONTINUE') {
                triggerArcadeContinue();
                return;
            } else if (matchState === 'ARCADE_ENDING') {
                selectOverlayEl.classList.remove('hidden');
                if (typeof setMatchState === 'function') setMatchState('SELECT');
                else matchState = 'SELECT';
                return;
            }
        }

        const isFreshPress = !keys[e.code];
        keys[e.code] = true;

        if (isFreshPress) {
            checkDoubleTapDash(e.code);
            handleDiscreteAttackInput(e.code);
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    // Double-Tap Detection for Dash & Backstep
    function checkDoubleTapDash(code) {
        if (matchState !== 'FIGHT') return;
        const now = performance.now();
        const prev = lastKeyTapTime[code] || 0;
        lastKeyTapTime[code] = now;

        if (now - prev < 260) {
            if (code === 'KeyA') p1.triggerDash(-1);
            else if (code === 'KeyD') p1.triggerDash(1);
            else if (code === 'ArrowLeft' && gameMode === '2P') p2.triggerDash(-1);
            else if (code === 'ArrowRight' && gameMode === '2P') p2.triggerDash(1);
        }
    }

    // Virtual On-Screen Arcade Buttons Support
    document.querySelectorAll('.virtual-key').forEach(btn => {
        const code = btn.getAttribute('data-key');
        const press = (e) => {
            e.preventDefault();
            checkDoubleTapDash(code);
            keys[code] = true;
            btn.classList.add('active-press');
            handleDiscreteAttackInput(code);
        };
        const release = (e) => {
            e.preventDefault();
            keys[code] = false;
            btn.classList.remove('active-press');
        };
        btn.addEventListener('mousedown', press);
        btn.addEventListener('mouseup', release);
        btn.addEventListener('mouseleave', release);
        btn.addEventListener('touchstart', press, { passive: false });
        btn.addEventListener('touchend', release, { passive: false });
    });

    function handleDiscreteAttackInput(code) {
        if (matchState !== 'FIGHT') return;

        // Player 1 Attack & Parry Triggers
        if (code === 'KeyR') p1.triggerParry();
        if (code === 'KeyF') {
            if (keys['KeyG']) p1.triggerAttack('grab');
            else if (keys['KeyS'] && p1.y >= GROUND_Y) p1.triggerAttack('launcher');
            else p1.triggerAttack('punch');
        }
        if (code === 'KeyG') {
            if (keys['KeyF']) p1.triggerAttack('grab');
            else if (keys['KeyS'] && p1.y >= GROUND_Y) p1.triggerAttack('sweep');
            else p1.triggerAttack('kick');
        }
        if (code === 'KeyT') p1.triggerAttack('grab');
        if (code === 'KeyH') {
            const p1Fwd = (p1.facing === 1 && keys['KeyD']) || (p1.facing === -1 && keys['KeyA']);
            const p1Down = !!keys['KeyS'];
            if (p1Fwd) p1.triggerAttack('dir_special_fwd');
            else if (p1Down) p1.triggerAttack('dir_special_down');
            else p1.triggerAttack('special');
        }
        if (code === 'KeyY') p1.triggerAttack('ulti');

        // Player 2 Attack & Parry Triggers (in 2P mode)
        if (gameMode === '2P') {
            if (code === 'KeyI') p2.triggerParry();
            if (code === 'KeyJ' || code === 'Numpad1') {
                if (keys['KeyK']) p2.triggerAttack('grab');
                else if (keys['ArrowDown'] && p2.y >= GROUND_Y) p2.triggerAttack('launcher');
                else p2.triggerAttack('punch');
            }
            if (code === 'KeyK' || code === 'Numpad2') {
                if (keys['KeyJ']) p2.triggerAttack('grab');
                else if (keys['ArrowDown'] && p2.y >= GROUND_Y) p2.triggerAttack('sweep');
                else p2.triggerAttack('kick');
            }
            if (code === 'KeyO') p2.triggerAttack('grab');
            if (code === 'KeyL' || code === 'Numpad3') {
                const p2Fwd = (p2.facing === 1 && keys['ArrowRight']) || (p2.facing === -1 && keys['ArrowLeft']);
                const p2Down = !!keys['ArrowDown'];
                if (p2Fwd) p2.triggerAttack('dir_special_fwd');
                else if (p2Down) p2.triggerAttack('dir_special_down');
                else p2.triggerAttack('special');
            }
            if (code === 'KeyP') p2.triggerAttack('ulti');
        }
    }

    // Boot on DOMContentLoaded (never blocked by external CDN or 8 arena JPGs)
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof initFighterSprites === 'function') initFighterSprites();
        if (typeof renderCharacterCards === 'function') renderCharacterCards();
        if (typeof refreshBestLine === 'function') refreshBestLine();
        if (typeof updateLadderBadge === 'function') updateLadderBadge();
        requestAnimationFrame(gameLoop);

        // Register PWA Service Worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(() => {});
        }

        // Emit GAME_READY host event when embedded or via NostalogicBridge
        try {
            const bridge = global.NostalogicBridge;
            if (bridge && typeof bridge.emitHostEvent === 'function') {
                bridge.emitHostEvent('GAME_READY', { gameId: 'goli-fighter' });
            } else if (global.parent && global.parent !== global) {
                global.parent.postMessage({ source: 'nostalogic-game', type: 'GAME_READY', payload: { gameId: 'goli-fighter' } }, global.location.origin);
            }
        } catch (e) {}
    });

    // Development & Automated Test Harness Hook (gated to localhost or ?debug=1)
    const isDebugHost = Boolean(
        global.location && (
            global.location.hostname === 'localhost' ||
            global.location.hostname === '127.0.0.1' ||
            (global.location.search && new URLSearchParams(global.location.search).get('debug') === '1')
        )
    );
    if (isDebugHost) {
        global.__GF_CORE__ = {
            Fighter,
            CHARACTERS,
            STAGES,
            getP1: () => p1,
            getP2: () => p2,
            setP1: (f) => { p1 = f; },
            setP2: (f) => { p2 = f; },
            getState: () => ({ gameMode, matchState, roundTimeLeft, stageHazard, trauma, hitStopFrames }),
            setGameMode: (m) => { gameMode = m; },
            setMatchState: (s) => { if (typeof setMatchState === 'function') setMatchState(s); else matchState = s; },
            setArenaIndex: (idx) => { selectedStageIndex = idx; },
            startRound: () => startRound(),
            triggerHitConfirm
        };
    }
})(window);
