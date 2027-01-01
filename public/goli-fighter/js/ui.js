/********************************************************************
 * Goli Fighter — Slim UI Coordinator (ES Module)
 * Connects ScreenFlow state machine, DOM mount points, header toggles,
 * GoliPlatformClient wallet/leaderboard, and the 4 focused UI modules.
 ********************************************************************/

import { loadStageImage } from './data.js';
import { createScreenFlow, MODE_BUTTON_LABELS } from './screen-flow.js';
import { initTitleScreen } from './ui/title-screen.js';
import { initSelectScreen } from './ui/select-screen.js';
import { initMatchOverlays } from './ui/match-overlays.js';
import { initMusicPlayer } from './ui/music-player.js';
import { sfx } from './sound.js';
import {
    GoliEvents,
    safeGetStorage,
    safeSetStorage,
    getReducedShake,
    setReducedShake,
    announceA11y
} from './utils.js';

export function initUI({ session, renderer, resetGameLoopClock, platform, getBroadcastState }) {
    const charGridEl = document.getElementById('charGrid');
    const selectOverlayEl = document.getElementById('selectOverlay');
    const moveListModalEl = document.getElementById('moveListModal');
    const pauseOverlay = document.getElementById('pauseOverlay');
    const btnModeToggle = document.getElementById('btnModeToggle');
    const btnSelectSlotP1 = document.getElementById('btnSelectSlotP1');
    const btnSelectSlotP2 = document.getElementById('btnSelectSlotP2');
    const btnHitboxToggle = document.getElementById('btnHitboxToggle');

    // ---- Mount existing blocks into their screen containers ----
    const headerEl = document.querySelector('body > header');
    const mainEl = document.querySelector('body > main');
    let deckSection = null;
    document.querySelectorAll('section').forEach((s) => {
        if (!s.classList.contains('app-screen')) deckSection = s;
    });
    const fightMount = document.getElementById('fightMount');
    if (headerEl && fightMount) fightMount.appendChild(headerEl);
    if (mainEl && fightMount) fightMount.appendChild(mainEl);
    if (deckSection && fightMount) {
        deckSection.classList.add('fight-deck');
        const statusDiv = deckSection.children[1];
        if (statusDiv) statusDiv.classList.add('fight-status-bar');
        const p2Deck = deckSection.children[2];
        if (p2Deck) p2Deck.id = 'p2Deck';
        fightMount.appendChild(deckSection);
    }
    const selectMount = document.getElementById('selectMount');
    if (selectMount && selectOverlayEl) selectMount.appendChild(selectOverlayEl);
    const movesMount = document.getElementById('movesMount');
    if (movesMount && moveListModalEl) movesMount.appendChild(moveListModalEl);

    // ---- Fighter step <-> Arena step navigation row inside select panel ----
    const btnStartFight = document.getElementById('btnStartFight');
    const stageBar = btnStartFight ? btnStartFight.parentElement.parentElement : null;
    const navRow = document.createElement('div');
    navRow.id = 'selectNavRow';
    navRow.className = 'select-nav-row flex items-center gap-2 pt-1.5';
    navRow.innerHTML =
        '<button id="btnSelectHome" class="arcade-btn select-home-btn rounded-lg font-bold text-xs bg-slate-800 text-amber-300 border border-slate-600 shadow-[0_3px_0_#0f172a]">← HOME</button>' +
        '<button id="btnStepToggle" class="arcade-btn select-arena-btn rounded-xl font-bold text-xs bg-slate-900 text-amber-300 border-2 border-amber-400/70 shadow-[0_3px_0_#0f172a]">🗺️ ARENA: PURAN DHAKA ▸</button>' +
        '<button id="btnQuickFight" class="arcade-btn arena-start hero-fight-cta font-arcade">⚔️ START KHELA! (FIGHT!)</button>';
    if (selectOverlayEl) selectOverlayEl.appendChild(navRow);
    const btnStepToggle = document.getElementById('btnStepToggle');

    function refreshBestLine() {
        const a = document.getElementById('bestRecordsLine');
        if (a) a.textContent = 'BEST: ' + String(session.savedTopScore).padStart(6, '0') + ' · RANK ' + (session.savedBestRank || '—');
        const b = document.getElementById('titleRecords');
        if (b) b.textContent = '🏆 TOP SCORE: ' + String(session.savedTopScore).padStart(6, '0') + ' · BEST DHAKA STREET RANK: ' + (session.savedBestRank || '—');
    }

    function updateLadderBadge() {
        const badge = document.getElementById('ladderStatusBadge');
        if (!badge) return;
        if (session.isBonusStage) {
            badge.textContent = '⚡ BONUS: WRECK BANGLA TESLA!';
        } else if (session.gameMode === 'TOURNAMENT') {
            badge.textContent = `🏆 TOURNAMENT ${session.arcadeStageNum} / 8 · NO CONT`;
        } else if (session.gameMode === 'ARCADE') {
            badge.textContent = `CAMPAIGN STAGE ${session.arcadeStageNum} / 8`;
        } else {
            badge.textContent = `MODE: ${session.gameMode}`;
        }
    }

    let selectUI = null;

    const screenFlow = createScreenFlow({
        session,
        onSfx: (type) => sfx.play(type),
        onSelectStepChange: (step) => {
            if (selectUI) selectUI.applySelectStep(step);
            GoliEvents.emit('selectStepChange', step);
            GoliEvents.emit('selectChange');
        },
        onModeChange: (mode) => {
            if (btnModeToggle) btnModeToggle.textContent = MODE_BUTTON_LABELS[mode] || `MODE: ${mode}`;
            if (btnHitboxToggle) btnHitboxToggle.textContent = session.showHitboxes ? 'HITBOX VIEW: ON' : 'HITBOX VIEW: OFF';
            document.body.setAttribute('data-mode', mode);
            updateLadderBadge();
            if (selectUI) {
                selectUI.syncModeCards();
                selectUI.renderCharacterCards();
            }
        },
        onFocusChange: (active) => {
            document.body.classList.toggle('playing-focus', active);
        },
        onScreenChange: (name) => {
            ['title', 'mode', 'select', 'fight', 'moves'].forEach((n) => {
                const el = document.getElementById('screen-' + n);
                if (el) el.classList.toggle('active', n === name);
            });
            if (name === 'mode' && selectUI) selectUI.syncModeCards();
            if (name === 'select') {
                if (selectOverlayEl) selectOverlayEl.classList.remove('hidden');
                if (selectUI) selectUI.renderCharacterCards();
                loadStageImage(session.selectedStageIndex);
            }
            if (name === 'fight' && selectOverlayEl) {
                selectOverlayEl.classList.add('hidden');
            }
            if (name !== 'fight') {
                if (typeof session.setPaused === 'function') session.setPaused(false);
                if (pauseOverlay) pauseOverlay.classList.remove('is-open');
            }
            if (name === 'moves' && moveListModalEl) {
                moveListModalEl.classList.remove('hidden');
            } else if (name !== 'moves' && moveListModalEl) {
                moveListModalEl.classList.add('hidden');
            }
            document.body.setAttribute('data-screen', name);
            document.body.setAttribute('data-mode', session.gameMode);
            window.scrollTo(0, 0);
            GoliEvents.emit('screenChange', name);
            if (typeof resetGameLoopClock === 'function') resetGameLoopClock();
        }
    });

    // ---- Initialize the 4 focused UI modules ----
    initTitleScreen({ session, screenFlow });
    selectUI = initSelectScreen({
        session,
        renderer,
        screenFlow,
        charGridEl,
        btnModeToggle,
        btnSelectSlotP1,
        btnSelectSlotP2,
        stageBar,
        btnStepToggle,
        selectOverlayEl
    });
    initMatchOverlays({ session, screenFlow, getBroadcastState });
    initMusicPlayer({ session });

    // ---- Direct ScreenFlow button wiring (zero synthetic .click() chaining) ----
    const on = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
    };

    on('btnPlay', () => {
        if (typeof sfx.init === 'function') sfx.init();
        screenFlow.goTo('mode');
    });
    on('btnModeBack', () => screenFlow.goHome());
    on('btnTitleMoves', () => screenFlow.openMoves());
    on('btnMoveList', () => screenFlow.openMoves());
    on('btnCloseMoves', () => screenFlow.closeMoves());
    on('btnTitleBonus', () => screenFlow.startBonus());
    on('btnStartBonusDirect', () => screenFlow.startBonus());
    on('btnBonusTest', () => screenFlow.startBonus());
    on('btnStartFight', () => screenFlow.startFight());
    on('btnQuickFight', () => screenFlow.startFight());
    on('btnResetMatch', () => screenFlow.rematch());
    on('btnOpenSelect', () => screenFlow.openSelect());
    if (pauseOverlay && pauseOverlay.parentElement !== document.body) {
        document.body.appendChild(pauseOverlay);
    }
    const syncPauseOverlay = (paused) => {
        if (pauseOverlay) pauseOverlay.classList.toggle('is-open', Boolean(paused));
    };
    const togglePauseMenu = () => {
        if (session.matchState === 'FIGHT') {
            session.setPaused(!session.paused);
        } else {
            screenFlow.openSelect();
        }
    };
    session.on('pauseChange', syncPauseOverlay);
    on('btnFocusExit', togglePauseMenu);
    on('btnPauseResume', () => session.setPaused(false));
    on('btnPauseMoves', () => { session.setPaused(false); screenFlow.openMoves(); });
    on('btnPauseRematch', () => { session.setPaused(false); screenFlow.rematch(); });
    on('btnPauseSelect', () => { session.setPaused(false); screenFlow.openSelect(); });
    on('btnPauseMode', () => { session.setPaused(false); screenFlow.goTo('mode'); });
    on('btnModeToggle', () => screenFlow.cycleMode());

    // ---- Header utility toggles ----
    const btnHazardToggle = document.getElementById('btnHazardToggle');
    if (btnHazardToggle) {
        btnHazardToggle.addEventListener('click', () => {
            session.hazardsEnabled = !session.hazardsEnabled;
            btnHazardToggle.textContent = session.hazardsEnabled ? '⚡ TESLA HAZARD: ON' : '⚡ TESLA HAZARD: OFF';
        });
    }
    const syncCpuDiffButtons = () => {
        document.querySelectorAll('[data-cpu-diff]').forEach((btn) => {
            const active = btn.getAttribute('data-cpu-diff') === session.cpuDifficulty;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    };
    const savedDiff = safeGetStorage('goli_cpu_difficulty', 'street');
    if (typeof session.setCpuDifficulty === 'function') session.setCpuDifficulty(savedDiff);
    syncCpuDiffButtons();
    document.querySelectorAll('[data-cpu-diff]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const lvl = btn.getAttribute('data-cpu-diff');
            if (typeof session.setCpuDifficulty === 'function' && session.setCpuDifficulty(lvl)) {
                safeSetStorage('goli_cpu_difficulty', lvl);
                syncCpuDiffButtons();
                sfx.play('block');
            }
        });
    });
    if (btnHitboxToggle) {
        btnHitboxToggle.addEventListener('click', () => {
            session.showHitboxes = !session.showHitboxes;
            btnHitboxToggle.textContent = session.showHitboxes ? 'HITBOX VIEW: ON' : 'HITBOX VIEW: OFF';
        });
    }

    const btnReducedShake = document.getElementById('btnReducedShakeToggle');
    function syncReducedShakeButton() {
        const isReduced = getReducedShake();
        if (btnReducedShake) {
            btnReducedShake.textContent = isReduced ? 'REDUCED SHAKE: ON' : 'REDUCED SHAKE: OFF';
            btnReducedShake.style.background = isReduced ? '#0284c7' : '';
            btnReducedShake.style.borderColor = isReduced ? '#38bdf8' : '';
        }
    }
    if (btnReducedShake) {
        btnReducedShake.addEventListener('click', () => {
            setReducedShake(!getReducedShake());
            syncReducedShakeButton();
        });
    }
    syncReducedShakeButton();

    const btnBeatToggle = document.getElementById('btnBeatToggle');
    if (btnBeatToggle) {
        btnBeatToggle.addEventListener('click', () => {
            sfx.dholEnabled = !sfx.dholEnabled;
            btnBeatToggle.textContent = sfx.dholEnabled ? '🥁 DHOL: ON' : '🥁 DHOL: OFF';
        });
    }

    const btnMute = document.getElementById('btnMute');
    if (btnMute) {
        btnMute.addEventListener('click', () => {
            sfx.muted = !sfx.muted;
            btnMute.textContent = sfx.muted ? '🔇 MUTE' : '🔊 SFX';
        });
    }

    // ---- Wallet Pill & Match Reward Reporting (via GoliPlatformClient) ----
    (function initWalletPill() {
        const authLabelEl = document.getElementById('hubAuthLabel');
        const wonBadgeEl = document.getElementById('hubWonVal');
        let currentWon = null;
        let pulseTimer = null;

        async function refreshBridgeStatus() {
            if (!platform) {
                if (authLabelEl) authLabelEl.textContent = 'GUEST';
                return;
            }
            const status = await platform.getAuthStatus();
            if (!status.signedIn) {
                if (authLabelEl) authLabelEl.textContent = 'GUEST';
                if (wonBadgeEl) wonBadgeEl.textContent = '— WON';
                return;
            }
            if (authLabelEl) authLabelEl.textContent = status.shortName || 'PLAYER';
            if (typeof status.wonCredits === 'number') {
                currentWon = status.wonCredits;
                if (wonBadgeEl) wonBadgeEl.textContent = `${status.wonCredits} WON`;
            } else if (wonBadgeEl && currentWon === null) {
                wonBadgeEl.textContent = 'SIGNED IN';
            }
        }

        function pulseWonBadge() {
            if (!wonBadgeEl) return;
            wonBadgeEl.classList.add('won-pulse');
            if (pulseTimer) clearTimeout(pulseTimer);
            pulseTimer = setTimeout(() => {
                wonBadgeEl.classList.remove('won-pulse');
                pulseTimer = null;
            }, 1200);
        }

        refreshBridgeStatus();

        GoliEvents.on('matchComplete', async (info) => {
            if (!platform || !info) return;
            try {
                const res = await platform.reportMatchComplete(info);
                if (res && res.awarded > 0) {
                    if (typeof currentWon === 'number') {
                        currentWon += res.awarded;
                        if (wonBadgeEl) wonBadgeEl.textContent = `${currentWon} WON`;
                    }
                    pulseWonBadge();
                    announceA11y(`Earned ${res.awarded} Won credits!`);
                }
            } catch (err) {
                console.warn('[GoliFighter] Platform match report failed:', err);
            }
        });
    })();

    // ---- In-Game Leaderboard Modal (hoisted above #hubStatusBar) ----
    (function initLeaderboardModal() {
        const modal = document.getElementById('leaderboardModal');
        const bodyEl = document.getElementById('leaderboardBody');
        if (!modal || !bodyEl) return;

        if (modal.parentElement !== document.body) {
            modal.classList.remove('absolute');
            modal.style.position = 'fixed';
            modal.style.inset = '0';
            modal.style.zIndex = '70';
            document.body.appendChild(modal);
        }

        function escapeHtml(str) {
            return String(str || '').replace(/[&<>"']/g, (c) => (
                ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
            ));
        }

        async function loadLeaderboard() {
            bodyEl.innerHTML = '<p class="gf-lb-empty">Loading Dhaka Showdown rankings...</p>';
            if (!platform) {
                bodyEl.innerHTML = '<p class="gf-lb-empty">Leaderboard unreachable offline. Check your connection and click REFRESH.</p>';
                return;
            }
            const res = await platform.getLeaderboard(20);
            if (!res.ok) {
                bodyEl.innerHTML = '<p class="gf-lb-empty">Leaderboard unreachable offline. Check your connection and click REFRESH.</p>';
                return;
            }
            if (!Array.isArray(res.rows) || res.rows.length === 0) {
                bodyEl.innerHTML = '<p class="gf-lb-empty">No scores recorded yet. Be the first Dhaka Ostaad!</p>';
                return;
            }
            const html = [
                '<table class="gf-lb-table"><thead><tr>',
                '<th>#</th><th>PLAYER</th><th>RANK</th><th>TOP SCORE</th><th>CLEARS</th><th>WINS</th>',
                '</tr></thead><tbody>'
            ];
            res.rows.forEach((r, idx) => {
                html.push(
                    '<tr>' +
                    '<td>' + (idx + 1) + '</td>' +
                    '<td>' + escapeHtml(r.display_name || 'Player') + '</td>' +
                    '<td><span class="gf-lb-rank">' + escapeHtml(r.best_street_rank || '—') + '</span></td>' +
                    '<td class="gf-lb-score">' + String(r.top_arcade_score || 0).padStart(6, '0') + '</td>' +
                    '<td>' + (r.arcade_clears || 0) + '</td>' +
                    '<td>' + (r.matches_won || 0) + '</td>' +
                    '</tr>'
                );
            });
            html.push('</tbody></table>');
            bodyEl.innerHTML = html.join('');
        }

        function openLeaderboard() {
            modal.classList.remove('hidden');
            loadLeaderboard();
        }
        function closeLeaderboard() {
            modal.classList.add('hidden');
        }

        on('btnLeaderboard', openLeaderboard);
        on('btnTitleLeaderboard', openLeaderboard);
        on('btnCloseLeaderboard', closeLeaderboard);
        on('btnRefreshLeaderboard', loadLeaderboard);
    })();

    // ---- Session & Event Subscriptions ----
    session.on('scoreChange', () => {
        const el = document.getElementById('scoreReadout');
        if (el) el.textContent = String(session.arcadeScore).padStart(6, '0');
        safeSetStorage('goli_top_arcade_score', String(session.savedTopScore));
        if (session.savedBestRank) safeSetStorage('goli_best_street_rank', session.savedBestRank);
        refreshBestLine();
    });
    session.on('ladderChange', updateLadderBadge);
    session.on('returnToSelect', () => screenFlow.openSelect());
    GoliEvents.on('matchStateChange', () => screenFlow.syncFromMatchState());

    // ---- Unified Remote Menu Navigation (Phone Controller + USB/BT Gamepad) ----
    const MODE_ORDER = ['ARCADE', 'TOURNAMENT', '1P', '2P', 'BONUS', 'TRAINING'];
    function handleMenuNav(cmd, slot = 1) {
        const st = screenFlow.getState();
        const cur = st.currentScreen;
        if (cur === 'title') {
            if (cmd === 'confirm') screenFlow.goTo('mode');
            else if (cmd === 'bonus') screenFlow.startBonus();
            return true;
        }
        if (cur === 'mode') {
            if (cmd === 'back') { screenFlow.goHome(); return true; }
            if (cmd === 'left' || cmd === 'up' || cmd === 'right' || cmd === 'down') {
                const idx = Math.max(0, MODE_ORDER.indexOf(session.gameMode));
                const step = (cmd === 'left' || cmd === 'up') ? -1 : 1;
                const nextMode = MODE_ORDER[(idx + step + MODE_ORDER.length) % MODE_ORDER.length];
                screenFlow.selectMode(nextMode);
                return true;
            }
            if (cmd === 'confirm') {
                if (session.gameMode === 'BONUS') screenFlow.startBonus();
                else screenFlow.goTo('select');
                return true;
            }
            return false;
        }
        if (cur === 'select') {
            if (cmd === 'toggle_arena') {
                screenFlow.toggleSelectStep();
                return true;
            }
            if (st.selectStep === 'stage') {
                if (cmd === 'left' || cmd === 'up') { selectUI && selectUI.moveStage(-1); return true; }
                if (cmd === 'right' || cmd === 'down') { selectUI && selectUI.moveStage(1); return true; }
                if (cmd === 'confirm') { screenFlow.startFight(); return true; }
                if (cmd === 'back') { screenFlow.setSelectStep('fighters'); return true; }
            } else {
                if (cmd === 'left') { selectUI && selectUI.moveFighter(-1, slot); return true; }
                if (cmd === 'right') { selectUI && selectUI.moveFighter(1, slot); return true; }
                if (cmd === 'up') { selectUI && selectUI.moveFighter(-4, slot); return true; }
                if (cmd === 'down') { selectUI && selectUI.moveFighter(4, slot); return true; }
                if (cmd === 'confirm') { screenFlow.startFight(); return true; }
                if (cmd === 'back') { screenFlow.goTo('mode'); return true; }
            }
            return false;
        }
        if (cur === 'fight') {
            if (session.matchState === 'VS_INTRO' && cmd === 'confirm') {
                session.finishVsIntro();
                return true;
            }
            if (['MATCH_OVER', 'CONTINUE', 'ARCADE_ENDING'].includes(session.matchState)) {
                if (cmd === 'confirm') { screenFlow.rematch(); return true; }
                if (cmd === 'back') { screenFlow.openSelect(); return true; }
            }
            if (cmd === 'back' && session.matchState === 'FIGHT') {
                screenFlow.openSelect();
                return true;
            }
            return false;
        }
        if (cur === 'moves' && (cmd === 'back' || cmd === 'confirm')) {
            screenFlow.closeMoves();
            return true;
        }
        return false;
    }

    // ---- Boot on Title Screen ----
    if (selectOverlayEl) selectOverlayEl.classList.add('hidden');
    document.body.setAttribute('data-mode', session.gameMode);
    if (selectUI) selectUI.syncModeCards();
    screenFlow.goTo('title');

    return {
        showScreen: (name) => screenFlow.goTo(name),
        toggleMoves: () => screenFlow.toggleMoves(),
        screenFlow,
        handleMenuNav,
        renderCharacterCards: () => selectUI && selectUI.renderCharacterCards(),
        refreshBestLine,
        updateLadderBadge,
        getMoveListModal: () => moveListModalEl,
        getSelectOverlay: () => selectOverlayEl
    };
}
