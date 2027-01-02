/********************************************************************
 * Goli Fighter — Single ES Module Entry Point & Browser Adapter
 * Connects MatchSession (headless simulation), ArenaRenderer (Canvas),
 * audio, UI screens, Fighter Forge, Guide, inputs, and platform bridge.
 ********************************************************************/

import { createMatchSession, GROUND_Y } from './match-session.js';
import { createArenaRenderer } from './arena-renderer.js';
import { initFighterSprites, preloadMatchSprites, loadPropSprite } from './sprites.js';
import { initPortraitManifest, preloadMatchPortraits } from './portraits.js';
import { loadStageImage } from './data.js';
import { sfx } from './sound.js';
import { GoliEvents, safeGetStorage, isReducedMotion, getReducedShake } from './utils.js';
import { initUI } from './ui.js';
import { initCustomFighter } from './custom-fighter.js';
import { initGuide } from './guide.js';
import { createGoliPlatformClient } from './platform-client.js';
import { createInputHub } from './input-hub.js';
import { createCouchHost } from './couch-host.js';
import { createBroadcastStore, mountBroadcastStudio } from './broadcast-studio.js';

const inputHub = createInputHub();
let couchHost = null;
let broadcastStore = null;
let broadcastStudio = null;
let prevP1Hp = 0;
let prevP2Hp = 0;

const FIXED_STEP_MS = 1000 / 60;

const keys = Object.create(null);

const session = createMatchSession({
    savedTopScore: parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0,
    savedBestRank: safeGetStorage('goli_best_street_rank', '') || null,
    isReducedMotion,
    isReducedShake: getReducedShake
});

const platform = createGoliPlatformClient({
    getSavedBestRank: () => session.savedBestRank
});

const canvas = document.getElementById('gameCanvas');
const renderer = createArenaRenderer(canvas);

// Bridge headless session events to browser adapters
session.on('sfx', (type) => {
    sfx.play(type);
    if (couchHost) {
        if (type === 'parry') {
            couchHost.emitHaptic(1, 'parry');
            couchHost.emitHaptic(2, 'parry');
        } else if (type === 'ko') {
            couchHost.emitHaptic(1, 'ko');
            couchHost.emitHaptic(2, 'ko');
        }
    }
});
session.on('specialCue', (charId) => {
    if (typeof sfx.playSpecialCue === 'function') sfx.playSpecialCue(charId);
});
session.on('preloadAssets', ({ p1Id, p2Id, stageIndex }) => {
    preloadMatchSprites(p1Id, p2Id);
    preloadMatchPortraits(p1Id, p2Id);
    loadPropSprite('bangla_tesla');
    loadStageImage(stageIndex);
});
['matchStateChange', 'scoreChange', 'matchComplete', 'continueTick'].forEach((eventName) => {
    session.on(eventName, (payload) => GoliEvents.emit(eventName, payload));
});

let lastFrameTime = 0;
let accumulator = 0;

function resetGameLoopClock() {
    lastFrameTime = performance.now();
    accumulator = 0;
}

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

function gameLoop(now) {
    requestAnimationFrame(gameLoop);

    if (document.hidden || !isFightScreenActive()) {
        // Still poll USB/BT gamepads for menu navigation when off fight screen
        if (!document.hidden && uiApi && typeof navigator !== 'undefined' && navigator.getGamepads) {
            inputHub.pollGamepads(navigator.getGamepads(), {
                isFightActive: () => false,
                onMenuNav: (cmd, slot) => uiApi.handleMenuNav(cmd, slot)
            }, Date.now());
        }
        lastFrameTime = now;
        accumulator = 0;
        return;
    }

    if (!lastFrameTime) lastFrameTime = now;
    const dt = Math.min(now - lastFrameTime, FIXED_STEP_MS * 3);
    lastFrameTime = now;
    accumulator += dt;
    const wallNow = Date.now();

    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        inputHub.pollGamepads(navigator.getGamepads(), {
            isFightActive: () => session.matchState === 'FIGHT',
            getFacing: (slot) => {
                const f = slot === 2 ? session.p2 : session.p1;
                return f ? f.facing : (slot === 2 ? -1 : 1);
            },
            onAction: (slot, action) => session.dispatchAction(slot, action),
            onMenuNav: (cmd, slot) => uiApi && uiApi.handleMenuNav(cmd, slot)
        }, wallNow);
    }

    inputHub.setKeyboardDir(1, {
        left: !!keys['KeyA'],
        right: !!keys['KeyD'],
        up: !!keys['KeyW'],
        down: !!keys['KeyS']
    });
    if (session.gameMode === '2P') {
        inputHub.setKeyboardDir(2, {
            left: !!keys['ArrowLeft'],
            right: !!keys['ArrowRight'],
            up: !!keys['ArrowUp'],
            down: !!keys['ArrowDown']
        });
    }

    while (accumulator >= FIXED_STEP_MS) {
        const p1Input = inputHub.getSlotInput(1, wallNow);
        const p2Input = session.gameMode === '2P' ? inputHub.getSlotInput(2, wallNow) : null;
        session.step(p1Input, p2Input);
        accumulator -= FIXED_STEP_MS;
    }

    // Targeted haptic feedback when either fighter takes damage
    if (couchHost && session.p1 && session.p2) {
        if (prevP1Hp > 0 && session.p1.hp < prevP1Hp) {
            couchHost.emitHaptic(1, (prevP1Hp - session.p1.hp) >= 14 ? 'heavy' : 'hit');
        }
        if (prevP2Hp > 0 && session.p2.hp < prevP2Hp) {
            couchHost.emitHaptic(2, (prevP2Hp - session.p2.hp) >= 14 ? 'heavy' : 'hit');
        }
        prevP1Hp = session.p1.hp;
        prevP2Hp = session.p2.hp;
        couchHost.tick(wallNow);
    }

    if (session.tick % 6 === 0) {
        syncSpecialCooldownButtons();
    }

    renderer.render(session.getSnapshot());
}

let p1SpecialButtons = null;
function syncSpecialCooldownButtons() {
    if (!p1SpecialButtons) {
        p1SpecialButtons = Array.from(document.querySelectorAll('[data-key="KeyH"]'));
    }
    if (!session.p1 || p1SpecialButtons.length === 0) return;
    const cd = Math.max(0, session.p1.specialCooldown || 0);
    const maxCd = Math.max(1, session.p1.specialCooldownMax || 132);
    const cooling = cd > 0;
    const pct = cooling ? Math.round((cd / maxCd) * 100) + '%' : '0%';
    for (let i = 0; i < p1SpecialButtons.length; i++) {
        const btn = p1SpecialButtons[i];
        btn.classList.toggle('is-cooldown', cooling);
        btn.style.setProperty('--cd-pct', pct);
    }
}

function handleDoubleTapDash(code) {
    if (code === 'KeyA') session.checkDoubleTapDash(1, -1);
    else if (code === 'KeyD') session.checkDoubleTapDash(1, 1);
    else if (code === 'ArrowLeft' && session.gameMode === '2P') session.checkDoubleTapDash(2, -1);
    else if (code === 'ArrowRight' && session.gameMode === '2P') session.checkDoubleTapDash(2, 1);
}

function handleDiscreteAttackInput(code) {
    if (session.matchState !== 'FIGHT') return;

    // Player 1 Attack & Parry Triggers
    if (code === 'KeyR') session.dispatchAction(1, 'parry');
    if (code === 'KeyF') {
        if (keys['KeyG']) session.dispatchAction(1, 'grab');
        else if (keys['KeyS'] && session.p1.y >= GROUND_Y) session.dispatchAction(1, 'launcher');
        else session.dispatchAction(1, 'punch');
    }
    if (code === 'KeyG') {
        if (keys['KeyF']) session.dispatchAction(1, 'grab');
        else if (keys['KeyS'] && session.p1.y >= GROUND_Y) session.dispatchAction(1, 'sweep');
        else session.dispatchAction(1, 'kick');
    }
    if (code === 'KeyT') session.dispatchAction(1, 'grab');
    if (code === 'KeyH') {
        const p1Fwd = (session.p1.facing === 1 && keys['KeyD']) || (session.p1.facing === -1 && keys['KeyA']);
        const p1Down = !!keys['KeyS'];
        if (p1Fwd) session.dispatchAction(1, 'dir_special_fwd');
        else if (p1Down) session.dispatchAction(1, 'dir_special_down');
        else session.dispatchAction(1, 'special');
    }
    if (code === 'KeyY') session.dispatchAction(1, 'ulti');

    // Player 2 Attack & Parry Triggers (in 2P mode)
    if (session.gameMode === '2P') {
        if (code === 'KeyI') session.dispatchAction(2, 'parry');
        if (code === 'KeyJ' || code === 'Numpad1') {
            if (keys['KeyK']) session.dispatchAction(2, 'grab');
            else if (keys['ArrowDown'] && session.p2.y >= GROUND_Y) session.dispatchAction(2, 'launcher');
            else session.dispatchAction(2, 'punch');
        }
        if (code === 'KeyK' || code === 'Numpad2') {
            if (keys['KeyJ']) session.dispatchAction(2, 'grab');
            else if (keys['ArrowDown'] && session.p2.y >= GROUND_Y) session.dispatchAction(2, 'sweep');
            else session.dispatchAction(2, 'kick');
        }
        if (code === 'KeyO') session.dispatchAction(2, 'grab');
        if (code === 'KeyL' || code === 'Numpad3') {
            const p2Fwd = (session.p2.facing === 1 && keys['ArrowRight']) || (session.p2.facing === -1 && keys['ArrowLeft']);
            const p2Down = !!keys['ArrowDown'];
            if (p2Fwd) session.dispatchAction(2, 'dir_special_fwd');
            else if (p2Down) session.dispatchAction(2, 'dir_special_down');
            else session.dispatchAction(2, 'special');
        }
        if (code === 'KeyP') session.dispatchAction(2, 'ulti');
    }
}

let uiApi = null;

function bindInputs() {
    window.addEventListener('keydown', (e) => {
        if (isTextInputFocused()) return;

        // Title Screen Enter / Space shortcut
        if (e.code === 'Enter' || e.code === 'Space') {
            const titleScreen = document.getElementById('screen-title');
            if (titleScreen && titleScreen.classList.contains('active')) {
                e.preventDefault();
                if (typeof sfx.init === 'function') sfx.init();
                if (uiApi) uiApi.showScreen('mode');
                return;
            }
        }

        const fightActive = isFightScreenActive();
        const movesEl = document.getElementById('screen-moves');
        const movesActive = !!(movesEl && movesEl.classList.contains('active'));
        if (fightActive && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Enter'].includes(e.code)) {
            e.preventDefault();
        } else if (movesActive && e.code === 'Tab') {
            e.preventDefault();
        }

        if (e.code === 'Tab' && (fightActive || movesActive)) {
            if (uiApi && typeof uiApi.toggleMoves === 'function') uiApi.toggleMoves();
            return;
        }

        if (e.code === 'Escape' && fightActive && session.matchState === 'FIGHT') {
            e.preventDefault();
            session.setPaused(!session.paused);
            return;
        }

        if (!fightActive || session.paused) return;

        // Any keypress skips the VS face-off beat straight into the intro
        if (session.matchState === 'VS_INTRO') {
            keys[e.code] = true;
            session.finishVsIntro();
            return;
        }

        // Enter / Space shortcuts on Ladder Map, Continue Screen, or Arcade Ending
        if (e.code === 'Enter' || e.code === 'Space') {
            if (session.matchState === 'LADDER_MAP') {
                session.stateTimer = 1;
                return;
            }
            if (session.matchState === 'CONTINUE') {
                session.triggerContinue();
                return;
            }
            if (session.matchState === 'MATCH_OVER') {
                if (uiApi && uiApi.screenFlow) uiApi.screenFlow.rematch();
                return;
            }
            if (session.matchState === 'ARCADE_ENDING') {
                if (uiApi && uiApi.screenFlow) uiApi.screenFlow.openSelect();
                else {
                    const selectOverlay = uiApi ? uiApi.getSelectOverlay() : document.getElementById('selectOverlay');
                    if (selectOverlay) selectOverlay.classList.remove('hidden');
                    session.setMatchState('SELECT');
                }
                return;
            }
        }

        const isFreshPress = !keys[e.code];
        keys[e.code] = true;

        if (isFreshPress) {
            handleDoubleTapDash(e.code);
            handleDiscreteAttackInput(e.code);
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    // Virtual On-Screen Arcade Buttons Support
    document.querySelectorAll('.virtual-key').forEach((btn) => {
        const code = btn.getAttribute('data-key');
        const press = (e) => {
            e.preventDefault();
            handleDoubleTapDash(code);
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
}

function boot() {
    initFighterSprites();
    initPortraitManifest();
    broadcastStore = createBroadcastStore({
        search: window.location ? window.location.search : '',
        storage: (() => { try { return window.localStorage; } catch { return null; } })()
    });
    uiApi = initUI({
        session,
        renderer,
        resetGameLoopClock,
        platform,
        getBroadcastState: () => (broadcastStore ? broadcastStore.getState() : null)
    });
    broadcastStudio = mountBroadcastStudio({ session, store: broadcastStore });
    session.on('matchComplete', (info) => {
        if (broadcastStore && info && info.state === 'MATCH_OVER') {
            broadcastStore.recordMatchResult({ p1Won: !!info.p1Won, p2Won: !info.p1Won });
            if (broadcastStudio) broadcastStudio.syncUI();
        }
    });
    GoliEvents.on('screenChange', () => broadcastStudio && broadcastStudio.syncUI());
    GoliEvents.on('matchStateChange', () => broadcastStudio && broadcastStudio.syncUI());
    initCustomFighter({
        session,
        showScreen: uiApi.showScreen,
        onRosterUpdated: uiApi.renderCharacterCards,
        platform
    });
    initGuide({ session });
    couchHost = createCouchHost({
        session,
        screenFlow: uiApi.screenFlow,
        inputHub,
        uiHooks: { handleMenuNav: uiApi.handleMenuNav }
    });
    couchHost.mountModal();
    setInterval(() => {
        if (couchHost && !isFightScreenActive()) couchHost.tick(Date.now());
    }, 250);
    GoliEvents.on('screenChange', () => couchHost && couchHost.sendTelemetry(true, Date.now()));
    GoliEvents.on('matchStateChange', () => couchHost && couchHost.sendTelemetry(true, Date.now()));
    window.addEventListener('beforeunload', () => couchHost && couchHost.close());
    uiApi.renderCharacterCards();
    uiApi.refreshBestLine();
    uiApi.updateLadderBadge();
    bindInputs();
    requestAnimationFrame(gameLoop);

    // Register PWA Service Worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // Emit GAME_READY host event via GoliPlatformClient
    platform.emitHostEvent('GAME_READY', { gameId: 'goli-fighter' });
}

// Read-only debug snapshot hook (gated strictly to localhost / 127.0.0.1 / ?debug=1)
const isDebugHost = Boolean(
    window.location && (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        (window.location.search && new URLSearchParams(window.location.search).get('debug') === '1')
    )
);
if (isDebugHost) {
    window.__GOLI_DEBUG__ = Object.freeze({
        getSnapshot: () => session.getSnapshot(),
        getCouchState: () => (couchHost ? couchHost.getState() : null),
        getBroadcastState: () => (broadcastStore ? broadcastStore.getState() : null)
    });
}

if (document.readyState !== 'loading') {
    boot();
} else {
    document.addEventListener('DOMContentLoaded', boot);
}
