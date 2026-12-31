/********************************************************************
 * Goli Fighter — UI Screens, Modals & Bridge Hooks (ES Module)
 * Internal screen IIFEs preserved until Phase 4 (ScreenFlow).
 ********************************************************************/

import { CHARACTERS, STAGES, loadStageImage } from './data.js';
import { Fighter } from './fighter.js';
import { FIGHTER_SPRITE_REGISTRY, renderFighterPortraitToDataURL } from './sprites.js';
import { renderFighterRig } from './arena-renderer.js';
import { GAME_MODES, GROUND_Y, getDhakaStreetRank } from './match-session.js';
import { downloadShareCard } from './share-card.js';
import { sfx } from './sound.js';
import { GoliEvents, safeGetStorage, safeSetStorage, safeGetSession, safeSetSession, isReducedMotion, getReducedShake, setReducedShake, announceA11y } from './utils.js';

export function initUI({ session, renderer, resetGameLoopClock }) {
    let _showScreenFn = () => {};
    let _showVsScreenFn = () => {};
    let _renderCharacterCardsFn = () => {};
    let _refreshBestLineFn = () => {};
    let _updateLadderBadgeFn = () => {};

    const startNewMatch = () => session.startMatch();
    const startRound = () => session.startRound();
    const finishVsIntro = () => session.finishVsIntro();
    const triggerArcadeContinue = () => session.triggerContinue();
    const startBonusTeslaStage = () => session.startBonusTeslaStage();
    const setMatchState = (s) => session.setMatchState(s);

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

    _refreshBestLineFn = refreshBestLine;
    _updateLadderBadgeFn = updateLadderBadge;

const charGridEl = document.getElementById('charGrid');
const selectOverlayEl = document.getElementById('selectOverlay');
const moveListModalEl = document.getElementById('moveListModal');
const btnModeToggle = document.getElementById('btnModeToggle');
const btnSelectSlotP1 = document.getElementById('btnSelectSlotP1');
const btnSelectSlotP2 = document.getElementById('btnSelectSlotP2');

let renderCharacterCards = function () {
    const isPort = window.innerHeight > window.innerWidth;
    charGridEl.innerHTML = '';

    const silhouettes = [
        { name: 'Bodi', bangla: 'বডি', title: 'Bodybuilder of Lalbagh' },
        { name: 'Dana Kata Pori', bangla: 'ডানা কাটা পরী', title: 'Dhaka Cinema Diva' }
    ];

    if (isPort) {
        // DEFECT NOTE #8: Item 1, 2, 7 - In portrait frame mode, render all 11 fighters + 2 silhouettes in a 7-column grid
        charGridEl.className = 'grid grid-cols-7 gap-1 w-full my-0.5';
        charGridEl.style.display = 'grid';
        charGridEl.style.setProperty('grid-template-columns', 'repeat(7, minmax(0, 1fr))', 'important');

        const SHORT_ORIGIN = {
            'kader': 'Bangshal',
            'haji': 'Nazira',
            'bagh': 'Satkhira',
            'jamuna': 'Shahbagh',
            'baul': 'Kushtia',
            'rupa': 'Sylhet',
            'aparajita': 'Sonargaon',
            'borobhai': 'VIP Dock',
            'phatakeshto': 'Udyan',
            'shesh_alam': 'Motijheel',
            'escobar': 'CTG Port'
        };

        const SHORT_SPECIAL = {
            'kader': 'Wheel Toss',
            'haji': 'Naga Fire',
            'bagh': 'Claw Wave',
            'jamuna': 'Storm Bolt',
            'baul': 'Sonic Wave',
            'rupa': 'Razor Swirl',
            'aparajita': 'Agni Spiral',
            'borobhai': 'Loan Bless',
            'phatakeshto': 'Tyre Roll',
            'shesh_alam': 'Acct Freeze',
            'escobar': 'Takeover'
        };

        CHARACTERS.forEach((c, idx) => {
            const isP1 = idx === session.selectedP1Index;
            const isP2 = idx === session.selectedP2Index;
            const portraitUrl = renderFighterPortraitToDataURL(c);
            const shortOrigin = SHORT_ORIGIN[c.id] || c.origin.split(',')[0];
            const shortSpecial = SHORT_SPECIAL[c.id] || c.specialName.split(' ')[0];

            const card = document.createElement('div');
            card.className = `char-card cursor-pointer rounded-lg p-1 bg-slate-900 border flex flex-col justify-between relative select-none ${
                isP1 && isP2
                    ? 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.7)]'
                    : isP1
                    ? 'selected-p1 border-rose-500'
                    : isP2
                    ? 'selected-p2 border-cyan-400'
                    : 'border-slate-700 hover:border-amber-400/60'
            }`;

            card.innerHTML = `
                <div style="min-width:0;">
                    <div class="flex items-center justify-between gap-0.5 mb-0.5">
                        <span class="card-origin text-amber-300 font-bold">${shortOrigin}</span>
                        <div class="flex gap-0.5 shrink-0">
                            ${isP1 ? '<span class="card-slot-badge font-arcade rounded bg-rose-600 text-white">P1</span>' : ''}
                            ${isP2 ? `<span class="card-slot-badge font-arcade rounded bg-cyan-500 text-slate-950">${session.gameMode === '2P' ? 'P2' : 'CPU'}</span>` : ''}
                        </div>
                    </div>
                    <div class="card-thumb mb-0.5 relative overflow-hidden" style="background-image: url('${portraitUrl}'); background-size: cover; background-position: center; border: 1px solid ${c.projColor};"></div>
                    <h3 class="font-arcade text-white">${c.name}</h3>
                </div>
                <div class="card-specials">
                    <div class="text-cyan-300 font-bold truncate">★ ${shortSpecial}</div>
                </div>
            `;

            card.addEventListener('click', () => {
                sfx.play('punch');
                if (session.currentSelectSlot === 'P1') {
                    session.selectedP1Index = idx;
                    session.currentSelectSlot = 'P2';
                } else {
                    session.selectedP2Index = idx;
                    session.currentSelectSlot = 'P1';
                }
                updateSlotToggleUI();
                renderCharacterCards();
                GoliEvents.emit('selectChange');
            });

            charGridEl.appendChild(card);
        });

        // Silhouette slots 12 & 13 (Bodi & Dana Kata Pori)
        silhouettes.forEach(s => {
            const sCard = document.createElement('div');
            sCard.className = 'char-card rounded-lg p-1 bg-slate-950/90 border border-slate-800 flex flex-col justify-between relative select-none opacity-75';
            sCard.innerHTML = `
                <div style="min-width:0;">
                    <div class="flex items-center justify-between gap-0.5 mb-0.5">
                        <span class="card-origin text-slate-400 font-bold">SECRET</span>
                        <span class="card-slot-badge font-arcade rounded bg-amber-500/20 text-amber-300">SOON</span>
                    </div>
                    <div class="card-thumb mb-0.5 flex items-center justify-center bg-slate-900 border border-slate-800">
                        <span class="font-bangla text-[6px] text-slate-500">${s.bangla}</span>
                    </div>
                    <h3 class="font-arcade text-slate-400">${s.name}</h3>
                </div>
                <div class="card-specials text-center text-amber-400 font-arcade">LOCK</div>
            `;
            charGridEl.appendChild(sCard);
        });

    } else {
        charGridEl.className = 'flex flex-col gap-1.5 my-1 w-full';
        charGridEl.style.display = '';
        charGridEl.style.gridTemplateColumns = '';

        const row1El = document.createElement('div');
        row1El.className = 'grid grid-cols-7 gap-1.5 w-full';

        const row2El = document.createElement('div');
        row2El.className = 'grid grid-cols-6 gap-1.5 w-[85.7%] mx-auto';

        CHARACTERS.forEach((c, idx) => {
            const isP1 = idx === session.selectedP1Index;
            const isP2 = idx === session.selectedP2Index;
            const portraitUrl = renderFighterPortraitToDataURL(c);

            const card = document.createElement('div');
            card.className = `char-card cursor-pointer rounded-xl p-1.5 sm:p-2 bg-slate-900 border-2 flex flex-col justify-between relative select-none ${
                isP1 && isP2
                    ? 'border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.7)]'
                    : isP1
                    ? 'selected-p1'
                    : isP2
                    ? 'selected-p2'
                    : 'border-slate-700 hover:border-amber-400/60'
            }`;

            card.innerHTML = `
                <div>
                    <div class="flex items-center justify-between gap-1 mb-0.5">
                        <span class="text-[8px] font-bold px-1 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-400/30 whitespace-normal leading-tight">
                            ${c.origin}
                        </span>
                        <div class="flex gap-1 shrink-0">
                            ${isP1 ? '<span class="px-1 py-0.5 text-[8px] font-arcade rounded bg-rose-600 text-white">P1</span>' : ''}
                            ${isP2 ? `<span class="px-1 py-0.5 text-[8px] font-arcade rounded bg-cyan-500 text-slate-950">${session.gameMode === '2P' ? 'P2' : 'CPU'}</span>` : ''}
                        </div>
                    </div>

                    <div class="h-12 rounded-lg mb-1 flex items-center justify-between px-1.5 relative overflow-hidden"
                         style="background-image: url('${portraitUrl}'); background-size: cover; background-position: center; border: 1.5px solid ${c.projColor}">
                        <span class="ml-auto font-bangla font-bold text-[10px] text-amber-300 bg-slate-950/80 px-1 py-0.5 rounded border border-amber-400/40">${c.banglaName}</span>
                    </div>

                    <h3 class="font-arcade text-[10px] sm:text-[11px] text-white leading-tight truncate">${c.name}</h3>
                    <p class="card-title-line text-[8.5px] sm:text-[9px] text-amber-400 font-semibold mb-0.5 truncate">${String(c.title).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu, '').replace(/\s+/g, ' ').trim()}</p>
                </div>

                <div class="border-t border-slate-800 pt-0.5 text-[8.5px] sm:text-[9px] space-y-0.5">
                    <div class="text-cyan-300 font-bold whitespace-normal leading-tight">★ ${c.specialName}</div>
                    <div class="text-emerald-400 font-semibold whitespace-normal leading-tight">⚡ ${c.passiveName}</div>
                </div>
            `;

            card.addEventListener('click', () => {
                sfx.play('punch');
                if (session.currentSelectSlot === 'P1') {
                    session.selectedP1Index = idx;
                    session.currentSelectSlot = 'P2';
                } else {
                    session.selectedP2Index = idx;
                    session.currentSelectSlot = 'P1';
                }
                updateSlotToggleUI();
                renderCharacterCards();
            });

            if (idx < 7) {
                row1El.appendChild(card);
            } else {
                row2El.appendChild(card);
            }
        });

        silhouettes.forEach(s => {
            const sCard = document.createElement('div');
            sCard.className = 'char-card rounded-xl p-1.5 sm:p-2 bg-slate-950/90 border-2 border-slate-800 flex flex-col justify-between relative select-none opacity-85';
            sCard.innerHTML = `
                <div>
                    <div class="flex items-center justify-between gap-1 mb-0.5">
                        <span class="text-[8px] font-bold px-1 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800 truncate">
                            SECRET
                        </span>
                        <span class="px-1 py-0.5 text-[7.5px] font-arcade rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                            COMING SOON
                        </span>
                    </div>

                    <div class="h-12 rounded-lg mb-1 flex items-center justify-center relative overflow-hidden bg-slate-900 border border-slate-800 shadow-inner">
                        <svg class="w-8 h-8 text-slate-700" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2a5 5 0 100 10 5 5 0 000-10zm0 12c-5 0-9 2.5-9 6v2h18v-2c0-3.5-4-6-9-6z"/>
                        </svg>
                        <span class="absolute bottom-1 right-1 font-bangla font-bold text-[9px] text-slate-400 bg-black/60 px-1 rounded">${s.bangla}</span>
                    </div>

                    <h3 class="font-arcade text-[10px] sm:text-[11px] text-slate-300 leading-tight truncate">${s.name}</h3>
                    <p class="card-title-line text-[8.5px] sm:text-[9px] text-slate-400 font-semibold mb-0.5 truncate">${s.title}</p>
                </div>

                <div class="border-t border-slate-800 pt-0.5 text-[8.5px] text-center">
                    <span class="text-amber-400 font-arcade text-[8px] tracking-wider animate-pulse">LOCKED</span>
                </div>
            `;
            row2El.appendChild(sCard);
        });

        charGridEl.appendChild(row1El);
        charGridEl.appendChild(row2El);
    }
}

function updateSlotToggleUI() {
    if (session.currentSelectSlot === 'P1') {
        btnSelectSlotP1.className = 'px-2 py-0.5 rounded text-xs font-bold bg-rose-600 text-white shadow';
        btnSelectSlotP2.className = 'px-2 py-0.5 rounded text-xs font-bold bg-slate-800 text-cyan-300';
    } else {
        btnSelectSlotP1.className = 'px-2 py-0.5 rounded text-xs font-bold bg-slate-800 text-rose-300';
        btnSelectSlotP2.className = 'px-2 py-0.5 rounded text-xs font-bold bg-cyan-500 text-slate-950 shadow';
    }
}

btnSelectSlotP1.addEventListener('click', () => { session.currentSelectSlot = 'P1'; updateSlotToggleUI(); });
btnSelectSlotP2.addEventListener('click', () => { session.currentSelectSlot = 'P2'; updateSlotToggleUI(); });

document.querySelectorAll('.stage-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        session.selectedStageIndex = parseInt(btn.getAttribute('data-stage'), 10);
        sfx.play('block');
        document.querySelectorAll('.stage-btn').forEach(b => {
            var on = b === btn;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    });
});

// Hazard Toggle
const btnHazardToggle = document.getElementById('btnHazardToggle');
btnHazardToggle.addEventListener('click', () => {
    session.hazardsEnabled = !session.hazardsEnabled;
    btnHazardToggle.textContent = session.hazardsEnabled ? '⚡ TESLA HAZARD: ON' : '⚡ TESLA HAZARD: OFF';
});

// Hitbox Viewer Toggle
const btnHitboxToggle = document.getElementById('btnHitboxToggle');
btnHitboxToggle.addEventListener('click', () => {
    session.showHitboxes = !session.showHitboxes;
    btnHitboxToggle.textContent = session.showHitboxes ? 'HITBOX VIEW: ON' : 'HITBOX VIEW: OFF';
});

// Reduced Shake Settings Toggle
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

// Move List Modal Buttons
document.getElementById('btnMoveList').addEventListener('click', () => moveListModalEl.classList.remove('hidden'));
document.getElementById('btnCloseMoves').addEventListener('click', () => moveListModalEl.classList.add('hidden'));

// Start Fight & Bonus Bangla Tesla Buttons
document.getElementById('btnStartFight').addEventListener('click', () => {
    selectOverlayEl.classList.add('hidden');
    session.arcadeStageNum = 1;
    startNewMatch();
});

const launchBonusStageDirect = () => {
    selectOverlayEl.classList.add('hidden');
    moveListModalEl.classList.add('hidden');
    startBonusTeslaStage();
};
document.getElementById('btnStartBonusDirect').addEventListener('click', launchBonusStageDirect);
document.getElementById('btnBonusTest').addEventListener('click', launchBonusStageDirect);

document.getElementById('btnOpenSelect').addEventListener('click', () => {
    session.matchState = 'SELECT';
    selectOverlayEl.classList.remove('hidden');
    renderCharacterCards();
});

document.getElementById('btnResetMatch').addEventListener('click', () => {
    selectOverlayEl.classList.add('hidden');
    if (session.matchState === 'CONTINUE') {
        triggerArcadeContinue();
    } else if (session.isBonusStage) {
        startBonusTeslaStage();
    } else {
        session.arcadeStageNum = 1;
        startNewMatch();
    }
});

// Cycle Game Modes: ARCADE CAMPAIGN -> 1P VS CPU -> 2P VERSUS -> BONUS TESLA -> TRAINING DOJO
btnModeToggle.addEventListener('click', () => {
    session.modeIndex = (session.modeIndex + 1) % GAME_MODES.length;
    session.gameMode = GAME_MODES[session.modeIndex];
    const labels = {
        'ARCADE': 'MODE: ARCADE CAMPAIGN (8-STAGE)',
        'TOURNAMENT': 'MODE: TOURNAMENT (8-STAGE, NO CONT)',
        '1P': 'MODE: 1P VS CPU (QUICK MATCH)',
        '2P': 'MODE: 2P LOCAL VERSUS',
        'BONUS': 'MODE: WRECK BANGLA TESLA!',
        'TRAINING': 'MODE: TRAINING DOJO'
    };
    btnModeToggle.textContent = labels[session.gameMode];
    session.showHitboxes = session.gameMode === 'TRAINING';
    btnHitboxToggle.textContent = session.showHitboxes ? 'HITBOX VIEW: ON' : 'HITBOX VIEW: OFF';
    sfx.play('bell');
    updateLadderBadge();
    renderCharacterCards();
});

// Dhol Percussion & SFX Mute Toggles
const btnBeatToggle = document.getElementById('btnBeatToggle');
btnBeatToggle.addEventListener('click', () => {
    sfx.dholEnabled = !sfx.dholEnabled;
    btnBeatToggle.textContent = sfx.dholEnabled ? '🥁 DHOL: ON' : '🥁 DHOL: OFF';
});

const btnMute = document.getElementById('btnMute');
btnMute.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    btnMute.textContent = sfx.muted ? '🔇 MUTE' : '🔊 SFX';
});


/********************************************************************
 * ARCADE MARQUEE TITLE SCREEN (presentation only — game logic untouched)
 * - Records read live from the game's own localStorage persistence.
 * - Hero face-off & roster portraits are rendered with the game's OWN
 *   vector rig: Fighter.draw() and renderFighterPortraitToDataURL() —
 *   the identical fighters used in the fights and the select screen.
 * - Backdrop: animated Puran Dhaka street at dusk, drawn on canvas.
 ********************************************************************/
(function () {
    var section = document.getElementById('screen-title');
    if (!section) return;

    /* ---------- Records: the player's real saved top score & best rank ---------- */
    var scoreEl = document.getElementById('titleScoreVal');
    var rankEl = document.getElementById('titleRankVal');
    var lastScore = null, lastRank = null;
    function syncRecords() {
        var s = parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0;
        var r = safeGetStorage('goli_best_street_rank', null);
        if (typeof session.savedTopScore !== 'undefined' && session.savedTopScore > s) s = session.savedTopScore;
        if (typeof session.savedBestRank !== 'undefined' && session.savedBestRank) r = session.savedBestRank;
        if (s !== lastScore) { lastScore = s; if (scoreEl) scoreEl.textContent = String(s).padStart(6, '0'); }
        if (r !== lastRank) { lastRank = r; if (rankEl) rankEl.textContent = r || '—'; }
    }
    syncRecords();
    GoliEvents.on('scoreChange', syncRecords);
    GoliEvents.on('screenChange', function (s) { if (s === 'title') syncRecords(); });

    /* ---------- Roster strip: same portraits as the fighter-select screen ---------- */
    var rosterRow = document.getElementById('titleRosterRow');
    if (rosterRow && typeof CHARACTERS !== 'undefined' && typeof renderFighterPortraitToDataURL === 'function') {
        CHARACTERS.forEach(function (c) {
            var cell = document.createElement('figure');
            cell.className = 'roster-cell';
            var img = document.createElement('img');
            img.src = renderFighterPortraitToDataURL(c);
            img.alt = c.name + ' portrait';
            var cap = document.createElement('figcaption');
            cap.textContent = c.name;
            cell.appendChild(img);
            cell.appendChild(cap);
            rosterRow.appendChild(cell);
        });
    }

    /* ---------- Animated Puran Dhaka dusk backdrop ---------- */
    var bg = document.getElementById('titleBgCanvas');
    var bctx = bg ? bg.getContext('2d') : null;
    var skylineFar = null, skylineNear = null, crowdStrip = null;
    var BW = 0, BH = 0;

    function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

    function buildSkyline(w, h, baseY, color, winColor, seed, minH, maxH, windows) {
        var cv = document.createElement('canvas');
        cv.width = Math.max(2, Math.floor(w)); cv.height = Math.max(2, Math.floor(h));
        var c = cv.getContext('2d');
        var rand = rng(seed);
        var x = -10;
        c.fillStyle = color;
        while (x < w + 10) {
            var bw = 26 + rand() * 54;
            var bh = minH + rand() * (maxH - minH);
            c.fillRect(x, baseY - bh, bw, bh + (h - baseY) + 2);
            if (rand() < 0.3) c.fillRect(x + bw * 0.3, baseY - bh - 8, bw * 0.4, 8);
            if (windows) {
                for (var wy = baseY - bh + 8; wy < baseY - 10; wy += 13) {
                    for (var wx = x + 5; wx < x + bw - 6; wx += 11) {
                        if (rand() < 0.42) {
                            c.fillStyle = winColor;
                            c.globalAlpha = 0.35 + rand() * 0.6;
                            c.fillRect(wx, wy, 5, 7);
                        }
                    }
                }
                c.globalAlpha = 1;
                c.fillStyle = color;
            }
            x += bw + 2 + rand() * 10;
        }
        // Mosque dome + minaret silhouette for the Dhaka skyline (centered at x = w * 0.50 +- 1%)
        c.fillStyle = color;
        var dx = w * 0.50, dy = baseY;
        c.fillRect(dx - 28, dy - maxH * 0.60, 56, maxH * 0.60 + (h - baseY) + 2);
        c.beginPath(); c.arc(dx, dy - maxH * 0.60, 26, Math.PI, 0); c.fill();
        c.fillRect(dx - 3, dy - maxH * 0.60 - 34, 6, 15);
        c.fillRect(dx + 38, dy - maxH * 0.96, 8, maxH * 0.96 + (h - baseY) + 2);
        c.beginPath(); c.arc(dx + 42, dy - maxH * 0.96, 7, Math.PI, 0); c.fill();
        return cv;
    }

    function buildCrowd(w) {
        var cv = document.createElement('canvas');
        cv.width = Math.max(2, Math.floor(w)); cv.height = 56;
        var c = cv.getContext('2d');
        var rand = rng(777);
        var x, x2;
        for (x = 6; x < w; x += 15 + rand() * 8) {
            c.fillStyle = '#221239';
            c.beginPath(); c.arc(x, 26, 6.5, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.arc(x, 46, 11, Math.PI, 0); c.fill();
        }
        for (x2 = 2; x2 < w; x2 += 19 + rand() * 9) {
            c.fillStyle = '#0a0516';
            c.beginPath(); c.arc(x2, 38, 8.5, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.arc(x2, 62, 14, Math.PI, 0); c.fill();
        }
        return cv;
    }

    function sizeBackdrop() {
        if (!bctx) return;
        var w = section.clientWidth || 0;
        var h = section.clientHeight || 0;
        if (w < 50 || h < 50 || (w === BW && h === BH)) return;
        BW = w; BH = h;
        bg.width = w;
        bg.height = h;
        skylineFar = buildSkyline(bg.width, bg.height, bg.height * 0.78, '#2a1245', null, 1234, bg.height * 0.10, bg.height * 0.30, false);
        skylineNear = buildSkyline(bg.width, bg.height, bg.height * 0.86, '#150826', '#fbbf24', 987, bg.height * 0.08, bg.height * 0.24, true);
        crowdStrip = buildCrowd(bg.width);
    }

    function drawBunting(c, w, h, t) {
        var strings = [
            [-20, h * 0.05, w * 0.45, h * 0.17, w + 20, h * 0.03],
            [-20, h * 0.21, w * 0.55, h * 0.31, w + 20, h * 0.15]
        ];
        var cols = ['#f42a41', '#fbbf24', '#06b6d4', '#10b981', '#ec4899'];
        strings.forEach(function (s, si) {
            c.strokeStyle = 'rgba(8, 4, 18, 0.85)';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(s[0], s[1]);
            c.quadraticCurveTo(s[2], s[3], s[4], s[5]);
            c.stroke();
            var N = Math.max(6, Math.floor(w / 34));
            for (var i = 1; i < N; i++) {
                var u = i / N;
                var px = (1 - u) * (1 - u) * s[0] + 2 * (1 - u) * u * s[2] + u * u * s[4];
                var py = (1 - u) * (1 - u) * s[1] + 2 * (1 - u) * u * s[3] + u * u * s[5];
                var sway = Math.sin(t * 0.0022 + i * 0.9 + si * 2.1) * 3;
                c.fillStyle = cols[(i + si * 2) % cols.length];
                c.beginPath();
                c.moveTo(px - 7, py);
                c.lineTo(px + 7, py);
                c.lineTo(px + sway, py + 15);
                c.closePath();
                c.fill();
            }
        });
    }

    function drawMosqueArch(c, cx, baseY, w, h) {
        c.save();
        // Mosque dimensions sized to boldly fill the central skyline opening
        var mw = Math.min(w * 0.36, Math.max(220, h * 0.48));
        var mh = mw * 0.75;
        var topY = baseY - mh;

        var wallColor = '#24081c';
        var wallHighlight = '#4c1135';
        var goldTrim = '#fbbf24';

        // 1. Minarets (Far Left & Far Right)
        var minaretW = mw * 0.085;
        var minaretH = mh * 1.35;
        var minOffsets = [-mw * 0.48, mw * 0.48];

        minOffsets.forEach(function (ox) {
            var mx = cx + ox;
            var my = baseY - minaretH;

            // Tapered shaft
            c.fillStyle = wallColor;
            c.beginPath();
            c.moveTo(mx - minaretW * 0.45, baseY);
            c.lineTo(mx - minaretW * 0.35, my + minaretH * 0.2);
            c.lineTo(mx + minaretW * 0.35, my + minaretH * 0.2);
            c.lineTo(mx + minaretW * 0.45, baseY);
            c.closePath();
            c.fill();
            c.strokeStyle = '#581c87'; c.lineWidth = 1.5; c.stroke();

            // Lower Balcony (Chhatri gallery)
            c.fillStyle = goldTrim;
            c.fillRect(mx - minaretW * 0.6, my + minaretH * 0.55, minaretW * 1.2, 3.5);
            c.fillRect(mx - minaretW * 0.55, my + minaretH * 0.32, minaretW * 1.1, 3.5);

            // Upper pavilion (Arched Chhatri with columns)
            var pTop = my + minaretH * 0.08;
            c.fillStyle = wallColor;
            c.fillRect(mx - minaretW * 0.5, pTop, minaretW, minaretH * 0.12);
            c.fillStyle = '#fbbf24';
            c.fillRect(mx - minaretW * 0.2, pTop + 2, minaretW * 0.4, minaretH * 0.09);

            // Minaret pointed dome & spire
            c.fillStyle = wallHighlight;
            c.beginPath();
            c.moveTo(mx - minaretW * 0.55, pTop);
            c.quadraticCurveTo(mx - minaretW * 0.5, my, mx, my);
            c.quadraticCurveTo(mx + minaretW * 0.5, my, mx + minaretW * 0.55, pTop);
            c.closePath();
            c.fill();
            c.strokeStyle = goldTrim; c.lineWidth = 1.5; c.stroke();

            // Needle spire + golden crescent
            c.strokeStyle = goldTrim; c.lineWidth = 2;
            c.beginPath();
            c.moveTo(mx, my);
            c.lineTo(mx, my - minaretH * 0.12);
            c.stroke();
            c.beginPath();
            c.arc(mx + 2, my - minaretH * 0.12, 3.5, Math.PI * 0.6, Math.PI * 1.8);
            c.stroke();
        });

        // 2. Main Building Facade (Rectangular central Pishtaq flanked by wings)
        var facadeW = mw * 0.76;
        var facadeH = mh * 0.70;
        var fTop = baseY - facadeH;

        c.fillStyle = wallColor;
        c.fillRect(cx - facadeW * 0.5, fTop, facadeW, facadeH);
        c.strokeStyle = goldTrim; c.lineWidth = 2;
        c.strokeRect(cx - facadeW * 0.5, fTop, facadeW, facadeH);

        // Parapet merlons along roof
        for (var pmx = cx - facadeW * 0.48; pmx <= cx + facadeW * 0.48; pmx += 14) {
            c.fillStyle = goldTrim;
            c.fillRect(pmx - 3.5, fTop - 5, 7, 5);
        }

        // 3. Side Domes (Left and Right of central dome)
        [-facadeW * 0.32, facadeW * 0.32].forEach(function (sox) {
            var sx = cx + sox;
            var sDomeR = mw * 0.12;
            var sDomeH = sDomeR * 1.4;
            var sBase = fTop;

            c.fillStyle = wallHighlight;
            c.beginPath();
            c.moveTo(sx - sDomeR, sBase);
            c.bezierCurveTo(sx - sDomeR * 1.25, sBase - sDomeH * 0.5, sx - sDomeR * 0.3, sBase - sDomeH * 0.95, sx, sBase - sDomeH);
            c.bezierCurveTo(sx + sDomeR * 0.3, sBase - sDomeH * 0.95, sx + sDomeR * 1.25, sBase - sDomeH * 0.5, sx + sDomeR, sBase);
            c.closePath();
            c.fill();
            c.strokeStyle = goldTrim; c.lineWidth = 1.5; c.stroke();

            c.strokeStyle = goldTrim; c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(sx, sBase - sDomeH);
            c.lineTo(sx, sBase - sDomeH - 10);
            c.stroke();
        });

        // 4. Grand Central Bulbous Mughal Onion Dome
        var cDomeR = mw * 0.20;
        var cDomeH = cDomeR * 1.6;
        var cBase = fTop - 2;

        // Dome drum / neck
        c.fillStyle = wallColor;
        c.fillRect(cx - cDomeR * 0.85, cBase - 8, cDomeR * 1.7, 8);
        c.strokeStyle = goldTrim; c.lineWidth = 1.5;
        c.strokeRect(cx - cDomeR * 0.85, cBase - 8, cDomeR * 1.7, 8);

        // Bulbous onion curve
        c.fillStyle = '#2d0a27';
        c.beginPath();
        c.moveTo(cx - cDomeR * 0.85, cBase - 8);
        c.bezierCurveTo(cx - cDomeR * 1.35, cBase - cDomeH * 0.45, cx - cDomeR * 0.4, cBase - cDomeH * 0.95, cx, cBase - cDomeH);
        c.bezierCurveTo(cx + cDomeR * 0.4, cBase - cDomeH * 0.95, cx + cDomeR * 1.35, cBase - cDomeH * 0.45, cx + cDomeR * 0.85, cBase - 8);
        c.closePath();
        c.fill();
        c.strokeStyle = goldTrim; c.lineWidth = 2.5; c.stroke();

        // Decorative ribs on central dome
        c.strokeStyle = 'rgba(251, 191, 36, 0.45)'; c.lineWidth = 1.2;
        [-0.5, -0.25, 0, 0.25, 0.5].forEach(function (frac) {
            c.beginPath();
            c.moveTo(cx + cDomeR * frac * 1.2, cBase - 8);
            c.quadraticCurveTo(cx + cDomeR * frac * 0.8, cBase - cDomeH * 0.6, cx, cBase - cDomeH);
            c.stroke();
        });

        // Central Grand Spire + Large Glowing Crescent
        var spireTip = cBase - cDomeH - 22;
        c.strokeStyle = goldTrim; c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(cx, cBase - cDomeH);
        c.lineTo(cx, spireTip);
        c.stroke();
        c.beginPath();
        c.arc(cx + 4, spireTip - 2, 7, Math.PI * 0.5, Math.PI * 1.85);
        c.stroke();

        // 5. Grand Mughal Multifold Archway (Great Central Pishtaq)
        var archW = facadeW * 0.52;
        var archSpringY = baseY - facadeH * 0.42;
        var archPeakY = fTop + facadeH * 0.16;

        var archGrad = c.createRadialGradient(cx, archSpringY, 4, cx, archSpringY, archW * 0.7);
        archGrad.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
        archGrad.addColorStop(0.35, 'rgba(245, 158, 11, 0.90)');
        archGrad.addColorStop(0.75, 'rgba(180, 83, 9, 0.85)');
        archGrad.addColorStop(1, '#1a051d');

        c.fillStyle = archGrad;
        c.beginPath();
        c.moveTo(cx - archW * 0.5, baseY);
        c.lineTo(cx - archW * 0.5, archSpringY);
        c.quadraticCurveTo(cx - archW * 0.42, archPeakY + 12, cx - archW * 0.2, archPeakY + 4);
        c.quadraticCurveTo(cx - archW * 0.08, archPeakY, cx, archPeakY);
        c.quadraticCurveTo(cx + archW * 0.08, archPeakY, cx + archW * 0.2, archPeakY + 4);
        c.quadraticCurveTo(cx + archW * 0.42, archPeakY + 12, cx + archW * 0.5, archSpringY);
        c.lineTo(cx + archW * 0.5, baseY);
        c.closePath();
        c.fill();
        c.strokeStyle = '#fef08a'; c.lineWidth = 3; c.stroke();

        // Outer decorative arch frame
        c.strokeStyle = goldTrim; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx - archW * 0.58, baseY);
        c.lineTo(cx - archW * 0.58, archSpringY - 4);
        c.quadraticCurveTo(cx - archW * 0.48, archPeakY - 8, cx, archPeakY - 12);
        c.quadraticCurveTo(cx + archW * 0.48, archPeakY - 8, cx + archW * 0.58, archSpringY - 4);
        c.lineTo(cx + archW * 0.58, baseY);
        c.stroke();

        // Hanging brass mosque lamp silhouette
        c.strokeStyle = goldTrim; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx, archPeakY);
        c.lineTo(cx, archPeakY + 22);
        c.stroke();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(cx, archPeakY + 25, 4, 0, Math.PI * 2);
        c.fill();

        // 6. Flanking Arched Niches on Side Walls
        [-facadeW * 0.35, facadeW * 0.35].forEach(function (nox) {
            var nx = cx + nox;
            var nw = facadeW * 0.14;
            var ny = baseY - facadeH * 0.38;
            c.fillStyle = '#120315';
            c.beginPath();
            c.moveTo(nx - nw * 0.5, baseY);
            c.lineTo(nx - nw * 0.5, ny);
            c.quadraticCurveTo(nx, ny - 14, nx + nw * 0.5, ny);
            c.lineTo(nx + nw * 0.5, baseY);
            c.closePath();
            c.fill();
            c.strokeStyle = goldTrim; c.lineWidth = 1.2; c.stroke();
        });

        c.restore();
    }

    function drawRickshaw(c, x, gy, t) {
        c.save();
        c.translate(x, gy);
        var ink = '#0f172a';
        function wheel(wx, wy, r) {
            c.save();
            c.translate(wx, wy);
            c.strokeStyle = ink;
            c.lineWidth = 3.5;
            c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
            c.lineWidth = 1.5;
            c.save();
            c.rotate(t * 0.004 + wx);
            for (var a = 0; a < 4; a++) {
                c.beginPath(); c.moveTo(-r + 2, 0); c.lineTo(r - 2, 0); c.stroke();
                c.rotate(Math.PI / 4);
            }
            c.restore();
            c.fillStyle = '#fbbf24';
            c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.fill();
            c.restore();
        }

        // Rickshaw Frame & Body (Dhaka tin chassis with green/teal enamel)
        c.strokeStyle = ink; c.lineWidth = 4;
        c.beginPath(); c.moveTo(-36, 0); c.lineTo(0, -32); c.lineTo(54, -28); c.lineTo(72, -2); c.stroke();
        c.fillStyle = '#0d9488'; c.strokeStyle = ink; c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(-42, -40, 58, 16, 4); c.fill(); c.stroke();

        // Dhaka Rickshaw Painted Backplate (Folk Art with Rose Emblem)
        c.fillStyle = '#fbbf24';
        c.beginPath(); c.roundRect(-40, -56, 14, 22, 3); c.fill(); c.stroke();
        c.fillStyle = '#dc2626';
        c.beginPath(); c.arc(-33, -45, 4, 0, Math.PI * 2); c.fill();

        // PROMINENT PINK RICKSHAW CANOPY (Folding hood with gold scalloped trim & crimson pleats)
        // Center of canopy arc is at x-offset 0, so canopy is EXACTLY centred at x = w * 0.50 (500/1000 +- 0.0%)
        var cRadius = 46;
        var cY = -44;

        // Outer vibrant hot-pink canopy shell
        c.fillStyle = '#ec4899';
        c.beginPath(); c.arc(0, cY, cRadius, Math.PI, 0); c.fill();

        // Inner dark pink pleated segments
        c.fillStyle = '#db2777';
        c.beginPath(); c.arc(0, cY, cRadius * 0.82, Math.PI, 0); c.fill();
        c.fillStyle = '#f43f5e';
        c.beginPath(); c.arc(0, cY, cRadius * 0.62, Math.PI, 0); c.fill();

        // Canopy ribs / fold lines
        c.strokeStyle = '#be185d'; c.lineWidth = 2;
        for (var angle = Math.PI + 0.35; angle < Math.PI * 2 - 0.2; angle += 0.45) {
            c.beginPath();
            c.moveTo(0, cY);
            c.lineTo(Math.cos(angle) * cRadius, cY + Math.sin(angle) * cRadius);
            c.stroke();
        }

        // Scalloped gold border & brass tassel fringe
        c.strokeStyle = '#fbbf24'; c.lineWidth = 3.5;
        c.beginPath(); c.arc(0, cY, cRadius, Math.PI, 0); c.stroke();
        c.fillStyle = '#fde047';
        for (var tx = -cRadius; tx <= cRadius; tx += 9) {
            c.beginPath(); c.arc(tx, cY, 2.5, 0, Math.PI * 2); c.fill();
        }

        // Passenger silhouette in hood
        c.fillStyle = ink;
        c.beginPath(); c.arc(-6, -48, 7, 0, Math.PI * 2); c.fill();

        // Rickshaw Puller / Driver pedalling up front
        c.fillStyle = '#f59e0b';
        c.beginPath(); c.arc(52, -56, 7.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = ink; c.lineWidth = 4;
        c.beginPath(); c.moveTo(50, -48); c.lineTo(44, -26); c.moveTo(50, -46); c.lineTo(64, -34); c.stroke();

        // Front and rear wheels
        wheel(-20, 0, 18);
        wheel(72, -2, 16);
        c.restore();
    }

    var embers = [];
    for (var ei = 0; ei < 22; ei++) embers.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), ph: Math.random() * 6.28 });

    function drawBackdrop(now) {
        if (!bctx || !BW) return;
        var w = bg.width, h = bg.height;
        var sky = bctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#160b31');
        sky.addColorStop(0.45, '#3d1454');
        sky.addColorStop(0.72, '#8a2a4d');
        sky.addColorStop(0.92, '#e0651f');
        sky.addColorStop(1, '#7c2d12');
        bctx.fillStyle = sky;
        bctx.fillRect(0, 0, w, h);
        // Setting sun + warm glow
        var sx = w * 0.7, sy = h * 0.64, sr = Math.min(w, h) * 0.16;
        var glow = bctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.6);
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.5)');
        glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        bctx.fillStyle = glow;
        bctx.fillRect(sx - sr * 2.6, sy - sr * 2.6, sr * 5.2, sr * 5.2);
        bctx.fillStyle = '#f59e0b';
        bctx.beginPath(); bctx.arc(sx, sy, sr, 0, Math.PI * 2); bctx.fill();
        bctx.fillStyle = '#fbbf24';
        bctx.beginPath(); bctx.arc(sx, sy, sr * 0.8, 0, Math.PI * 2); bctx.fill();
        // Skyline layers with bunting strung between them
        if (skylineFar) bctx.drawImage(skylineFar, 0, 0);
        drawBunting(bctx, w, h, now);

        // 2. Grand Mughal Mosque Arch & Dome (Centered at exact x = w * 0.50, 500/1000 +- 0.0%)
        drawMosqueArch(bctx, w * 0.50, h * 0.84, w, h);

        if (skylineNear) bctx.drawImage(skylineNear, 0, 0);
        // Street band
        var road = bctx.createLinearGradient(0, h * 0.84, 0, h);
        road.addColorStop(0, 'rgba(10, 4, 20, 0)');
        road.addColorStop(0.35, 'rgba(10, 4, 20, 0.88)');
        road.addColorStop(1, '#05020e');
        bctx.fillStyle = road;
        bctx.fillRect(0, h * 0.84, w, h * 0.16);
        // Crowd silhouettes in the background
        if (crowdStrip) bctx.drawImage(crowdStrip, 0, h - 54 + Math.sin(now * 0.0016) * 1.5);

        // Prominent Dhaka Rickshaw with vivid Pink Canopy (Centered at exact x = w * 0.50, 500/1000 +- 0.0%)
        // Drawn in foreground on street, above crowdStrip so it is 100% visible
        drawRickshaw(bctx, w * 0.50, h - 22, now);

        // KOF AFK Lineup: Bookends Chunnu & Dorbesh + 9 middle action figures
        drawTitleKofLineup(bctx, w, h, now);

        // Drifting embers
        embers.forEach(function (e) {
            var ey = h - ((now * 0.012 * e.s + e.y * h) % h);
            var ex = e.x * w + Math.sin(now * 0.001 + e.ph) * 14;
            bctx.globalAlpha = 0.3 + 0.3 * Math.sin(now * 0.004 + e.ph);
            bctx.fillStyle = '#fbbf24';
            bctx.beginPath(); bctx.arc(ex, ey, e.s * 1.8, 0, Math.PI * 2); bctx.fill();
        });
        bctx.globalAlpha = 1;
    }

    /* ---------- KOF AFK Lineup: Chunnu Mama Left, Dorbesh Baba Right, 9 Middle Fighters ---------- */
    var heroCanvas = document.getElementById('titleHeroCanvas');
    var hctx = heroCanvas ? heroCanvas.getContext('2d') : null;
    var heroL = null, heroR = null;
    try {
        var kChar = null, dChar = null;
        if (typeof CHARACTERS !== 'undefined' && typeof Fighter === 'function') {
            CHARACTERS.forEach(function (c) {
                if (c.id === 'kader') kChar = c;
                if (c.id === 'borobhai') dChar = c;
            });
            if (kChar && dChar) {
                heroL = new Fighter(1, kChar, 140, 1);
                heroR = new Fighter(2, dChar, 820, -1);
                heroL.josh = 0; heroR.josh = 0;
                heroL.height = 400;
                heroR.height = 400;
            }
        }
    } catch (e) { heroL = null; heroR = null; }

    // Middle 9 fighters in signature action poses
    var middleFighters = [
        { id: 'haji', pose: 'victory', facing: 1 },
        { id: 'bagh', pose: 'heavy', facing: 1 },
        { id: 'jamuna', pose: 'victory', facing: 1 },
        { id: 'baul', pose: 'victory', facing: 1 },
        { id: 'rupa', pose: 'kick', facing: -1 },
        { id: 'aparajita', pose: 'special', facing: -1 },
        { id: 'phatakeshto', pose: 'heavy', facing: -1 },
        { id: 'shesh_alam', pose: 'victory', facing: -1 },
        { id: 'escobar', pose: 'walk', facing: -1 }
    ];

    function drawTitleKofLineup(c, w, h, now) {
        if (!c) return;
        // 1. Chunnu Mama (FAR LEFT BOOKEND - strictly >= 40% stage height at all 4 viewports)
        // Character visible figure height is ~395px in the 512x512 box (pivot y=480 up to head y=85).
        // Setting scale = targetH / 395 ensures the visible figure height equals targetH >= 0.46 * h.
        var regK = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY['kader'] : null;
        var targetH = Math.max(180, h * 0.46);
        var scaleK = targetH / 395;
        var gy = h - 16; // Ground baseline near bottom
        var pxLeft = Math.max(68, targetH * 0.32);

        if (regK && regK.loaded && regK.image && regK.manifest) {
            var fMetaK = regK.manifest.frames['idle'] || regK.manifest.frames['01-idle.png'];
            if (fMetaK) {
                c.save();
                c.translate(pxLeft, gy);
                c.scale(scaleK, scaleK);
                c.drawImage(regK.image, fMetaK.x, fMetaK.y, fMetaK.w, fMetaK.h, -256, -480, 512, 512);
                c.restore();
            }
        } else if (heroL) {
            c.save();
            c.translate(pxLeft, gy);
            c.scale(scaleK * 1.5, scaleK * 1.5);
            c.translate(-140, -GROUND_Y);
            renderFighterRig(c, heroL, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            c.restore();
        }

        // 2. Dorbesh Baba (FAR RIGHT BOOKEND - strictly >= 40% stage height at all 4 viewports)
        var regD = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY['borobhai'] : null;
        var scaleD = targetH / 395;
        var pxRight = w - Math.max(68, targetH * 0.32);

        if (regD && regD.loaded && regD.image && regD.manifest) {
            var fMetaD = regD.manifest.frames['idle'];
            if (fMetaD) {
                c.save();
                c.translate(pxRight, gy);
                c.scale(-scaleD, scaleD); // Facing left towards center
                c.drawImage(regD.image, fMetaD.x, fMetaD.y, fMetaD.w, fMetaD.h, -256, -480, 512, 512);
                c.restore();
            }
        } else if (heroR) {
            c.save();
            c.translate(pxRight, gy);
            c.scale(scaleD * 1.5, scaleD * 1.5);
            c.translate(-820, -GROUND_Y);
            renderFighterRig(c, heroR, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            c.restore();
        }

        // 3. Middle 9 Fighters along BOTTOM in signature action poses (fully visible, zero button overlap)
        var leftBound = pxLeft + targetH * 0.28;
        var rightBound = pxRight - targetH * 0.28;
        var midFigureH = Math.min(170, Math.max(70, h * 0.28));
        var midScale = midFigureH / 395;
        var centerX = w * 0.50;
        var centerGap = Math.min(95, Math.max(48, w * 0.09));

        var leftStep = ((centerX - centerGap * 0.5) - leftBound) / 5;
        var rightStep = (rightBound - (centerX + centerGap * 0.5)) / 6;

        middleFighters.forEach(function (mf, idx) {
            var reg = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY[mf.id] : null;
            if (!reg || !reg.loaded || !reg.image || !reg.manifest) return;
            var frame = reg.manifest.frames[mf.pose] || reg.manifest.frames['idle'];
            if (!frame) return;

            var fx;
            if (idx < 4) {
                fx = leftBound + leftStep * (idx + 1);
            } else {
                fx = (centerX + centerGap * 0.5) + rightStep * (idx - 4 + 1);
            }
            var bob = Math.sin(now * 0.002 + idx * 0.7) * 2;

            c.save();
            c.translate(fx, gy + bob);
            c.scale(mf.facing * midScale, midScale);
            c.drawImage(reg.image, frame.x, frame.y, frame.w, frame.h, -256, -480, 512, 512);
            c.restore();
        });
    }

    function drawHeroes(now) {
        // Replaced by drawTitleKofLineup rendered in backdrop pass
        if (hctx && heroCanvas) {
            hctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
        }
    }

    /* ---------- Drive the title animation only while the title screen is up ---------- */
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function renderFrame(now) {
        sizeBackdrop();
        drawBackdrop(now);
        drawHeroes(now);
    }
    if (reduced) {
        renderFrame(4000);
        setTimeout(function () { renderFrame(4000); }, 350);
    } else {
        var loop = function (now) {
            requestAnimationFrame(loop);
            if (document.hidden || !section.classList.contains('active')) return;
            renderFrame(now);
        };
        requestAnimationFrame(loop);
    }
    window.addEventListener('resize', function () {
        BW = 0;
        sizeBackdrop();
        if (reduced) renderFrame(4000);
    });
})();

/********************************************************************
 * SCREEN-BY-SCREEN FLOW MANAGER (layout only — game logic untouched)
 * Moves the existing header / arena / control decks / select panel /
 * move list into one-screen-at-a-time containers and navigates:
 * TITLE -> MODE -> FIGHTER PICK -> ARENA PICK -> VS/INTRO -> FIGHT.
 * Round results, Continue and the Arcade ending are drawn on the
 * canvas inside the fight screen, as before.
 ********************************************************************/
(function () {
    var currentScreen = 'title';
    var movesReturn = 'title';
    var selectStep = 'fighters';

    // ---- Mount existing blocks into their screens ----
    var headerEl = document.querySelector('body > header');
    var mainEl = document.querySelector('body > main');
    var deckSection = null;
    document.querySelectorAll('section').forEach(function (s) {
        if (!s.classList.contains('app-screen')) deckSection = s;
    });
    var fightMount = document.getElementById('fightMount');
    if (headerEl) fightMount.appendChild(headerEl);
    if (mainEl) fightMount.appendChild(mainEl);
    if (deckSection) {
        deckSection.classList.add('fight-deck');
        // Slim status bar (score + campaign badge) sits right under the arena
        var statusDiv = deckSection.children[1];
        if (statusDiv) statusDiv.classList.add('fight-status-bar');
        var p2Deck = deckSection.children[2];
        if (p2Deck) p2Deck.id = 'p2Deck';
        fightMount.appendChild(deckSection);
    }
    document.getElementById('selectMount').appendChild(selectOverlayEl);
    document.getElementById('movesMount').appendChild(moveListModalEl);

    // ---- Fighter step <-> Arena step inside the select panel ----
    var stageBar = document.getElementById('btnStartFight').parentElement.parentElement;
    var navRow = document.createElement('div');
    navRow.className = 'flex items-center gap-2 pt-2';
    navRow.innerHTML =
        '<button id="btnSelectHome" class="arcade-btn px-3 py-2.5 rounded-lg font-bold text-xs bg-slate-800 text-amber-300 border border-slate-600 shadow-[0_3px_0_#0f172a]">← HOME</button>' +
        '<button id="btnStepToggle" class="arcade-btn flex-1 px-3 py-2.5 rounded-xl font-arcade text-xs sm:text-sm bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 border border-yellow-200 shadow-[0_3px_0_#78350f]">CHOOSE ARENA →</button>';
    selectOverlayEl.appendChild(navRow);
    var btnStepToggle = document.getElementById('btnStepToggle');

    function applySelectStep() {
        if (selectStep === 'fighters') {
            charGridEl.style.display = '';
            stageBar.style.display = 'none';
            btnStepToggle.textContent = 'CHOOSE ARENA →';
        } else {
            charGridEl.style.display = 'none';
            stageBar.style.display = '';
            btnStepToggle.textContent = '← BACK TO FIGHTERS';
        }
        selectOverlayEl.scrollTop = 0;
        GoliEvents.emit('selectStepChange', selectStep);
        GoliEvents.emit('selectChange');
    }
    btnStepToggle.addEventListener('click', function () {
        selectStep = (selectStep === 'fighters') ? 'stage' : 'fighters';
        sfx.play('block');
        applySelectStep();
    });
    document.getElementById('btnSelectHome').addEventListener('click', function () {
        showScreen('title');
    });
    // Tapping an arena jumps straight to the big START button's step (already there);
    // tapping a fighter keeps you on the fighter step, slot auto-advances P1 -> P2 (existing behaviour).

    // ---- Core screen switcher ----
    _showScreenFn = showScreen; function showScreen(name) {
        if (name === 'moves' && currentScreen !== 'moves') movesReturn = currentScreen;
        currentScreen = name;
        ['title', 'mode', 'select', 'fight', 'moves'].forEach(function (n) {
            document.getElementById('screen-' + n).classList.toggle('active', n === name);
        });
        if (name === 'mode') syncModeCards();
        if (name === 'select') {
            selectOverlayEl.classList.remove('hidden');
            selectStep = 'fighters';
            applySelectStep();
            renderCharacterCards();
            if (typeof loadStageImage === 'function') loadStageImage(session.selectedStageIndex);
        }
        if (name === 'moves') moveListModalEl.classList.remove('hidden');
        document.body.setAttribute('data-mode', session.gameMode);
        window.scrollTo(0, 0);
        GoliEvents.emit('screenChange', name);
        if (typeof resetGameLoopClock === 'function') resetGameLoopClock();
    }

    var _lastSelectPortrait = window.innerHeight > window.innerWidth;
    function onSelectViewportChange() {
        var nowPortrait = window.innerHeight > window.innerWidth;
        if (nowPortrait !== _lastSelectPortrait) {
            _lastSelectPortrait = nowPortrait;
            if (currentScreen === 'select') renderCharacterCards();
        }
    }
    window.addEventListener('orientationchange', onSelectViewportChange);

    // ---- Title screen ----
    document.getElementById('btnPlay').addEventListener('click', function () {
        sfx.init();
        showScreen('mode');
    });
    document.getElementById('btnTitleMoves').addEventListener('click', function () {
        document.getElementById('btnMoveList').click();
    });
    document.getElementById('btnTitleBonus').addEventListener('click', function () {
        document.getElementById('btnBonusTest').click();
    });
    document.getElementById('btnModeBack').addEventListener('click', function () {
        showScreen('title');
    });

    // ---- Mode cards: highlight the card for the currently active mode ----
    function syncModeCards() {
        document.querySelectorAll('.mode-card').forEach(function (card) {
            var isActive = card.getAttribute('data-target-mode') === session.gameMode;
            card.classList.toggle('is-active', isActive);
            card.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
    }

    // ---- Mode cards: drive the existing mode toggle, then go to fighter pick ----
    function setMode(target) {
        var guard = 0;
        while (session.gameMode !== target && guard < GAME_MODES.length + 1) {
            btnModeToggle.click();
            guard++;
        }
        document.body.setAttribute('data-mode', session.gameMode);
        syncModeCards();
    }
    document.querySelectorAll('.mode-card').forEach(function (card) {
        card.addEventListener('click', function () {
            setMode(card.getAttribute('data-target-mode'));
            session.currentSelectSlot = 'P1';
            updateSlotToggleUI();
            renderCharacterCards();
            showScreen('select');
        });
    });

    // ---- Existing game buttons -> screen changes (their own handlers run first) ----
    ['btnStartFight', 'btnStartBonusDirect', 'btnBonusTest', 'btnResetMatch'].forEach(function (id) {
        document.getElementById(id).addEventListener('click', function () { showScreen('fight'); });
    });
    document.getElementById('btnOpenSelect').addEventListener('click', function () { showScreen('select'); });
    document.getElementById('btnMoveList').addEventListener('click', function () { showScreen('moves'); });
    document.getElementById('btnCloseMoves').addEventListener('click', function () {
        showScreen(movesReturn === 'moves' ? 'title' : movesReturn);
    });
    btnModeToggle.addEventListener('click', function () {
        document.body.setAttribute('data-mode', session.gameMode);
        syncModeCards();
    });

    // TAB toggles the move list in the original code; keep the screen in sync.
    window.addEventListener('keydown', function (e) {
        if (e.code !== 'Tab') return;
        setTimeout(function () {
            if (!moveListModalEl.classList.contains('hidden')) {
                if (currentScreen !== 'moves') showScreen('moves');
            } else if (currentScreen === 'moves') {
                showScreen(movesReturn === 'moves' ? 'fight' : movesReturn);
            }
        }, 0);
    });

    // ---- Sync with canvas-driven states (event-driven, zero polling) ----
    function syncFocusAndSelect() {
        document.body.setAttribute('data-mode', session.gameMode);
        if (currentScreen === 'fight' && session.matchState === 'SELECT' && !selectOverlayEl.classList.contains('hidden')) {
            showScreen('select');
        }
        var focusStates = ['VS_INTRO', 'INTRO', 'FIGHT', 'ULTI_FREEZE', 'ROUND_OVER'];
        var focus = currentScreen === 'fight' && focusStates.indexOf(session.matchState) >= 0;
        document.body.classList.toggle('playing-focus', focus);
    }
    GoliEvents.on('matchStateChange', syncFocusAndSelect);
    GoliEvents.on('screenChange', syncFocusAndSelect);

    // ---- Gameplay Focus Mode exit ----
    document.getElementById('btnFocusExit').addEventListener('click', function () {
        document.getElementById('btnOpenSelect').click();
    });

    // ---- Boot: title screen first ----
    selectOverlayEl.classList.add('hidden');
    document.body.setAttribute('data-mode', session.gameMode);
    syncModeCards();
    showScreen('title');
})();

/********************************************************************
 * FULLSCREEN TOGGLE — shell pass (presentation only)
 * Uses the Fullscreen API on the root game container (the body shell,
 * which is locked to 100dvw x 100dvh). Where element fullscreen is
 * unavailable (e.g. iPhone Safari), the buttons hide and the locked
 * 100dvh layout is the fallback — no error, no dead button.
 ********************************************************************/
(function () {
    var rootEl = document.body;
    var req = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
    var exitFn = document.exitFullscreen || document.webkitExitFullscreen;
    var supported = !!req && !!exitFn && document.fullscreenEnabled !== false;
    if (!supported) {
        document.body.classList.add('fs-unsupported');
        return;
    }
    function fsElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function syncFsUI() {
        var active = !!fsElement();
        document.body.classList.toggle('fs-active', active);
        var t = document.getElementById('btnFullscreenTitle');
        if (t) {
            t.setAttribute('aria-pressed', active ? 'true' : 'false');
            var tl = t.querySelector('.fs-label');
            if (tl) tl.textContent = active ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
        }
        var f = document.getElementById('btnFullscreenFight');
        if (f) {
            f.setAttribute('aria-pressed', active ? 'true' : 'false');
            var fl = f.querySelector('.fs-label');
            if (fl) fl.textContent = active ? 'EXIT' : 'FULL';
        }
    }
    function toggleFullscreen() {
        try {
            if (fsElement()) {
                var p = exitFn.call(document);
                if (p && p.catch) p.catch(function () {});
            } else {
                var r = req.call(rootEl, { navigationUI: 'hide' });
                if (r && r.catch) {
                    r.catch(function () {
                        try { req.call(rootEl); } catch (e) {}
                    });
                }
            }
        } catch (e) {
            try { if (!fsElement()) req.call(rootEl); } catch (e2) {}
        }
        setTimeout(syncFsUI, 60);
    }
    ['btnFullscreenTitle', 'btnFullscreenFight'].forEach(function (id) {
        var b = document.getElementById(id);
        if (b) b.addEventListener('click', toggleFullscreen);
    });
    document.addEventListener('fullscreenchange', syncFsUI);
    document.addEventListener('webkitfullscreenchange', syncFsUI);
    syncFsUI();
})();

/********************************************************************
 * FIGHTER SELECT — HERO PREVIEW PANEL (presentation only)
 * Follows the EXISTING picking state (currentSelectSlot /
 * selectedP1Index / selectedP2Index) and renders the highlighted
 * fighter LARGE with the game's own Fighter rig — the same code
 * that draws the fighters in a match. Stat bars are computed from
 * the character's real data (maxHp / powerMult / dashSpeed),
 * each scaled against the roster maximum so fighters compare fairly.
 ********************************************************************/
(function () {
    var layout = document.getElementById('fighterPickLayout');
    var panel = document.getElementById('fighterPreview');
    if (!layout || !panel || typeof CHARACTERS === 'undefined') return;

    var canvas = document.getElementById('previewCanvas');
    var pctx = canvas ? canvas.getContext('2d') : null;
    var els = {
        slotTag: document.getElementById('previewSlotTag'),
        name: document.getElementById('previewName'),
        title: document.getElementById('previewTitle'),
        bangla: document.getElementById('previewBangla'),
        desc: document.getElementById('previewDesc'),
        origin: document.getElementById('previewOrigin'),
        weapon: document.getElementById('previewWeapon'),
        hpFill: document.getElementById('previewHpFill'),
        hpVal: document.getElementById('previewHpVal'),
        powerFill: document.getElementById('previewPowerFill'),
        powerVal: document.getElementById('previewPowerVal'),
        speedFill: document.getElementById('previewSpeedFill'),
        speedVal: document.getElementById('previewSpeedVal'),
        badge: document.getElementById('selectModeBadge')
    };

    var MODE_LABELS = {
        'ARCADE': 'ARCADE CAMPAIGN',
        'TOURNAMENT': 'TOURNAMENT GAUNTLET',
        '1P': '1P VS CPU',
        '2P': '2P VERSUS',
        'BONUS': 'WRECK THE TESLA',
        'TRAINING': 'TRAINING'
    };

    // Roster-wide maxima: the consistent scale for every stat bar
    var maxHp = 0, maxPower = 0, maxDash = 0;
    CHARACTERS.forEach(function (c) {
        if (c.maxHp > maxHp) maxHp = c.maxHp;
        if (c.powerMult > maxPower) maxPower = c.powerMult;
        if (c.dashSpeed > maxDash) maxDash = c.dashSpeed;
    });

    function cleanTitle(t) {
        return String(t || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu, '').replace(/\s+/g, ' ').trim();
    }

    var hoverIdx = -1;
    var tick = 12;
    var lastChar = null, lastSlot = 'P1';

    function drawPreviewFighter(char, slot) {
        if (!pctx || !char) return;
        var W = canvas.width, H = canvas.height;
        pctx.clearRect(0, 0, W, H);
        // Dusk backdrop tinted with the fighter's own colours
        var grad = pctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#241040');
        grad.addColorStop(0.62, char.bottomColor);
        grad.addColorStop(1, '#0b0618');
        pctx.fillStyle = grad;
        pctx.fillRect(0, 0, W, H);
        pctx.save();
        pctx.globalAlpha = 0.28;
        pctx.fillStyle = char.projColor;
        pctx.beginPath(); pctx.arc(W * 0.5, H * 0.52, 86, 0, Math.PI * 2); pctx.fill();
        pctx.restore();
        pctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        pctx.fillRect(0, H - 18, W, 18);
        try {
            if (typeof Fighter !== 'function') throw new Error('no rig');
            var f = new Fighter(slot === 'P1' ? 1 : 2, char, 480, slot === 'P1' ? 1 : -1);
            f.josh = 0;        // no aura ring on the marquee
            f.height = 400;    // pushes the in-fight player tag off-canvas
            f.animTick = tick;
            // Big Zoomed profile (~2.2x zoom scale, filling >=75% of preview height, centered on chest/head)
            var S = 0.916, groundCanvasY = 275;
            pctx.save();
            pctx.scale(S, S);
            pctx.translate((W / 2) / S - 480, groundCanvasY / S - GROUND_Y);
            renderFighterRig(pctx, f, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            pctx.restore();
        } catch (e) {
            // Fallback: the largest portrait render the game provides
            try {
                var img = new Image();
                img.onload = function () { pctx.drawImage(img, 30, 30, W - 60, (W - 60) * 88 / 160); };
                img.src = renderFighterPortraitToDataURL(char);
            } catch (e2) {}
        }
    }

    function updatePreview() {
        var slot = (typeof session.currentSelectSlot !== 'undefined') ? session.currentSelectSlot : 'P1';
        var idx = hoverIdx >= 0 ? hoverIdx : (slot === 'P1' ? session.selectedP1Index : session.selectedP2Index);
        var char = CHARACTERS[idx];
        if (!char) return;
        lastChar = char; lastSlot = slot;
        panel.setAttribute('data-slot', slot);
        els.slotTag.textContent = slot === 'P1' ? 'P1' : (session.gameMode === '2P' ? 'P2' : 'CPU');
        els.name.textContent = char.name;
        els.title.textContent = cleanTitle(char.title);
        els.bangla.textContent = char.banglaName || '';
        els.desc.textContent = char.desc || '';
        els.origin.textContent = char.origin || '';
        els.weapon.textContent = char.weaponName || '';
        els.hpFill.style.width = Math.round(char.maxHp / maxHp * 100) + '%';
        els.hpVal.textContent = String(char.maxHp);
        els.powerFill.style.width = Math.round(char.powerMult / maxPower * 100) + '%';
        els.powerVal.textContent = char.powerMult.toFixed(2) + 'x';
        els.speedFill.style.width = Math.round(char.dashSpeed / maxDash * 100) + '%';
        els.speedVal.textContent = char.dashSpeed.toFixed(1);
        var rFill = document.getElementById('previewRangeFill');
        var rVal = document.getElementById('previewRangeVal');
        if (rFill && rVal) {
            var rng = char.range || 3;
            rFill.style.width = Math.round(rng / 5 * 100) + '%';
            rVal.textContent = rng + '/5';
        }
        if (els.badge) els.badge.textContent = MODE_LABELS[session.gameMode] || session.gameMode;
        drawPreviewFighter(char, slot);
    }

    function tagCards() {
        Array.prototype.forEach.call(charGridEl.children, function (card, i) {
            card.setAttribute('data-fighter-idx', String(i));
        });
    }

    // Re-run the preview after every (re)render of the grid — card
    // clicks, mode changes and boot all flow through this function.
    var origRender = renderCharacterCards;
    renderCharacterCards = function () {
        origRender();
        tagCards();
        updatePreview();
    };

    // Hover / keyboard focus on a card previews that fighter;
    // leaving the grid returns to the active slot's selection.
    charGridEl.addEventListener('mouseover', function (e) {
        var card = e.target && e.target.closest ? e.target.closest('.char-card') : null;
        if (!card) return;
        var i = parseInt(card.getAttribute('data-fighter-idx'), 10);
        if (!isNaN(i) && i !== hoverIdx) { hoverIdx = i; updatePreview(); }
    });
    charGridEl.addEventListener('mouseleave', function () {
        if (hoverIdx !== -1) { hoverIdx = -1; updatePreview(); }
    });

    // Picking-slot toggle + mode toggle also move the preview / badge
    [btnSelectSlotP1, btnSelectSlotP2].forEach(function (b) {
        if (b) b.addEventListener('click', function () { hoverIdx = -1; setTimeout(updatePreview, 0); });
    });
    if (btnModeToggle) btnModeToggle.addEventListener('click', function () { setTimeout(updatePreview, 0); });

    function syncPreviewVisibility() {
        var stageBar = document.getElementById('btnStartFight') ? document.getElementById('btnStartFight').parentElement.parentElement : null;
        if (stageBar) layout.style.display = (stageBar.style.display === 'none') ? '' : 'none';
        if (els.badge) {
            var want = MODE_LABELS[session.gameMode] || session.gameMode;
            if (els.badge.textContent !== want) els.badge.textContent = want;
        }
    }
    syncPreviewVisibility();
    GoliEvents.on('screenChange', function () { syncPreviewVisibility(); updatePreview(); });
    GoliEvents.on('selectStepChange', syncPreviewVisibility);
    GoliEvents.on('spriteLoaded', function () {
        var screen = document.getElementById('screen-select');
        if (screen && screen.classList.contains('active') && lastChar) {
            drawPreviewFighter(lastChar, lastSlot);
        }
    });

    // Gentle idle breathing while the select screen is active (rAF throttled, zero background polling)
    var reduced = isReducedMotion();
    if (!reduced) {
        var _lastPrevBreath = 0;
        function previewBreathLoop(ts) {
            var screen = document.getElementById('screen-select');
            if (screen && screen.classList.contains('active') && layout.style.display !== 'none' && lastChar) {
                if (ts - _lastPrevBreath >= 140) {
                    _lastPrevBreath = ts;
                    tick += 2;
                    drawPreviewFighter(lastChar, lastSlot);
                }
            }
            requestAnimationFrame(previewBreathLoop);
        }
        requestAnimationFrame(previewBreathLoop);
    }

    tagCards();
    updatePreview();
})();

/********************************************************************
 * ARENA SELECT — MARQUEE CARDS (presentation only)
 * Each card's thumbnail is rendered by the game's OWN stage
 * renderer, drawStageBackground(), on an offscreen 960x540 canvas
 * at a settled frame (fighters centred, camera pan at rest, crowd
 * cheering), then captured as a data URL. Names and hazard lines
 * are read back from the STAGES data itself. Picking a card runs
 * the existing .stage-btn handler (selectedStageIndex + sfx);
 * START KHELA runs the existing btnStartFight handler. Arcade
 * Campaign still overrides the arena per ladder stage in
 * launchCurrentCampaignStage(), exactly as before.
 ********************************************************************/
(function () {
    if (typeof STAGES === 'undefined' || !renderer) return;
    var startBtn = document.getElementById('btnStartFight');
    var stageBar = startBtn ? startBtn.parentElement.parentElement : null;
    var topBar = document.getElementById('selectTopBar');
    var contextEl = document.getElementById('arenaContext');
    var noteEl = document.getElementById('arenaCampaignNote');

    var MODE_LABELS = {
        'ARCADE': 'ARCADE CAMPAIGN',
        'TOURNAMENT': 'TOURNAMENT GAUNTLET',
        '1P': '1P VS CPU',
        '2P': '2P VERSUS',
        'BONUS': 'WRECK THE TESLA',
        'TRAINING': 'TRAINING'
    };

    function syncArenaUI() {
        document.querySelectorAll('.stage-btn').forEach(function (b) {
            var on = parseInt(b.getAttribute('data-stage'), 10) === session.selectedStageIndex;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        if (contextEl && typeof CHARACTERS !== 'undefined') {
            var p1Name = (CHARACTERS[session.selectedP1Index] || {}).name || '';
            var p2Name = (CHARACTERS[session.selectedP2Index] || {}).name || '';
            var label = MODE_LABELS[session.gameMode] || session.gameMode;
            if (session.gameMode === 'BONUS' || session.gameMode === 'TRAINING') {
                contextEl.textContent = label + ' · ' + p1Name;
            } else {
                contextEl.textContent = label + ' · ' + p1Name + ' VS ' + p2Name;
            }
        }
        if (noteEl) noteEl.style.display = (session.gameMode === 'ARCADE' || session.gameMode === 'TOURNAMENT') ? '' : 'none';
        var screen = document.getElementById('screen-select');
        var arenaOn = !!(screen && screen.classList.contains('active') && stageBar && stageBar.style.display !== 'none');
        if (topBar) topBar.style.display = arenaOn ? 'none' : '';
    }

    function renderStageThumbnail(idx) {
        var off = document.createElement('canvas');
        off.width = 960;
        off.height = 540;
        var octx = off.getContext('2d');
        if (!octx) return null;

        var savedStage = session.selectedStageIndex;
        var savedTick = session.bgTick;
        var savedPan = session.cameraPanX;
        var savedCheer = session.crowdCheerTimer;
        var savedLightning = session.lightningAlpha;
        var savedBonus = session.isBonusStage;
        var savedP1X = session.p1 ? session.p1.x : 240;
        var savedP2X = session.p2 ? session.p2.x : 720;
        var url = null;
        try {
            session.selectedStageIndex = idx;
            session.isBonusStage = false;
            if (session.p1) session.p1.x = 240;
            if (session.p2) session.p2.x = 720;
            session.cameraPanX = 0;
            session.crowdCheerTimer = 90;
            // Settle the scene: parallax at rest, waves / mist / launch
            // bob mid-cycle, crowd mid-cheer on the captured frame.
            for (var i = 0; i < 14; i++) renderer.renderStage(octx, session.getSnapshot());
            url = off.toDataURL('image/jpeg', 0.78);
        } catch (e) {
            url = null;
        }
        session.selectedStageIndex = savedStage;
        session.bgTick = savedTick;
        session.cameraPanX = savedPan;
        session.crowdCheerTimer = savedCheer;
        session.lightningAlpha = savedLightning;
        session.isBonusStage = savedBonus;
        if (session.p1) session.p1.x = savedP1X;
        if (session.p2) session.p2.x = savedP2X;
        return url;
    }

    STAGES.forEach(function (stage, idx) {
        var card = document.querySelector('.stage-btn[data-stage="' + idx + '"]');
        if (card) {
            var nameEl = card.querySelector('[data-stage-name]');
            var hazardEl = card.querySelector('[data-stage-hazard]');
            if (nameEl) nameEl.textContent = stage.name;
            if (hazardEl) hazardEl.textContent = stage.hazardDesc;
        }
        var img = document.querySelector('img[data-thumb-stage="' + idx + '"]');
        if (img) {
            img.src = stage.file;
            img.style.display = 'block';
        }
    });

    syncArenaUI();
    GoliEvents.on('screenChange', syncArenaUI);
    GoliEvents.on('selectStepChange', syncArenaUI);
    GoliEvents.on('selectChange', syncArenaUI);
    document.querySelectorAll('.stage-btn').forEach(function (b) {
        b.addEventListener('click', syncArenaUI);
    });
})();

/********************************************************************
 * VS FACE-OFF SCREEN (screen 5 — presentation only)
 * The game logic owns the beat: beginVsIntro() sets matchState to
 * 'VS_INTRO' after a versus matchup is created (ARCADE stages, 1P,
 * 2P — never the BONUS Tesla stage, never TRAINING) and calls
 * window.showVsScreen(); finishVsIntro() hides the overlay and runs
 * the existing startRound() INTRO flow unchanged.
 * Both fighters are rendered LARGE with the game's own Fighter rig,
 * the identical technique as the Fighter Select hero preview and
 * the Title heroes: a fresh Fighter at game x=480, josh aura off,
 * player tag pushed off-canvas, drawn through a scale/translate
 * window so GROUND_Y lands near the canvas floor. All text comes
 * from the game's data: fighter names + specialName from
 * CHARACTERS, the arena name from STAGES, and — in ARCADE only,
 * when the player's fighter's rivalId matches the opponent — that
 * fighter's rivalBanter line, rendered as written.
 ********************************************************************/
(function () {
    var overlay = document.getElementById('vsOverlay');
    if (!overlay || typeof Fighter !== 'function' || typeof CHARACTERS === 'undefined') return;

    var els = {
        stage: document.getElementById('vsStageName'),
        canvasP1: document.getElementById('vsCanvasP1'),
        canvasP2: document.getElementById('vsCanvasP2'),
        tagP1: document.getElementById('vsTagP1'),
        tagP2: document.getElementById('vsTagP2'),
        nameP1: document.getElementById('vsNameP1'),
        nameP2: document.getElementById('vsNameP2'),
        moveP1: document.getElementById('vsMoveP1'),
        moveP2: document.getElementById('vsMoveP2'),
        banter: document.getElementById('vsBanter'),
        banterName: document.getElementById('vsBanterName'),
        banterText: document.getElementById('vsBanterText')
    };

    var tick = 12;
    var curP1 = null, curP2 = null;

    function drawVsFighter(canvas, char, playerNum, facing) {
        if (!canvas || !char) return;
        var c = canvas.getContext('2d');
        if (!c) return;
        var W = canvas.width, H = canvas.height;
        c.clearRect(0, 0, W, H);
        try {
            var f = new Fighter(playerNum, char, 480, facing);
            f.josh = 0;        // no aura ring on the marquee
            f.height = 400;    // pushes the in-fight player tag off-canvas
            f.animTick = tick;
            var S = 1.0, groundCanvasY = H - 24;
            c.save();
            c.scale(S, S);
            c.translate((W / 2) / S - 480, groundCanvasY / S - GROUND_Y);
            renderFighterRig(c, f, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            c.restore();
        } catch (e) {
            // Fallback: the largest portrait render the game provides
            try {
                var img = new Image();
                img.onload = function () { c.drawImage(img, 60, 120, W - 120, (W - 120) * 88 / 160); };
                img.src = renderFighterPortraitToDataURL(char);
            } catch (e2) {}
        }
    }

    function populate() {
        if (!session.p1 || !session.p2 || !session.p1.char || !session.p2.char) return;
        curP1 = session.p1.char;
        curP2 = session.p2.char;
        els.stage.textContent = (typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex])
            ? STAGES[session.selectedStageIndex].name
            : '';
        els.tagP1.textContent = 'P1';
        els.tagP2.textContent = session.gameMode === '2P' ? 'P2' : 'CPU';
        els.nameP1.textContent = curP1.name;
        els.nameP2.textContent = curP2.name;
        els.moveP1.textContent = curP1.specialName || '';
        els.moveP2.textContent = curP2.specialName || '';
        // Rival banter strip: ARCADE only, and only when the player's
        // fighter is facing their named rival. Line rendered as written.
        var isRival = (session.gameMode === 'ARCADE' || session.gameMode === 'TOURNAMENT') && curP1.rivalId && curP1.rivalId === curP2.id && !!curP1.rivalBanter;
        if (isRival) {
            els.banterName.textContent = curP1.name + ':';
            els.banterText.textContent = curP1.rivalBanter;
            els.banter.classList.add('vs-on');
        } else {
            els.banter.classList.remove('vs-on');
            els.banterName.textContent = '';
            els.banterText.textContent = '';
        }

        // 8-Stage Story Cards (pre-fight VS overlay, bound to stage number, non-scrolling, verbatim)
        var storyCardEl = document.getElementById('vsStoryCard');
        if (storyCardEl) {
            var STORY_CARDS = {
                1: "Narrow alleyways echo with spinning bell rings. The street championship begins where every Dhaka ride starts—in the heart of Bangshal.",
                2: "River mist hangs over rocking wooden sampans. Buriganga launch horns blast as dock brawlers trade blows on the greasy loading pontoons.",
                3: "Monsoon rain drums on tea stall tarps. Under dripping umbrellas at TSC, campus street legends clash over boiling kettles and spilled cha.",
                4: "Concrete defense blocks slope to the murky riverbank. Boatmen watch from the shore as raw power shakes the Buriganga embankment.",
                5: "Turbines roar low over the perimeter fence. Kashful grass flattens under supersonic dash attacks beneath incoming international jets.",
                6: "Brick pathways and steel pergolas shade the promenade. Street grit invades diplomatic calm in an uncompromising high-stakes turf duel.",
                7: "Red stone parapets loom over the sacred Pari Bibi plaza. Ancient Mughal flags flutter as the final gate to Dhanmondi is contested.",
                8: "Night falls across shattered walls and historic rubble. Dorbesh Baba waits inside the broken fortress for the ultimate Dhaka showdown."
            };
            var curStage = (typeof session.arcadeStageNum === 'number') ? session.arcadeStageNum : (session.selectedStageIndex + 1);
            var text = STORY_CARDS[curStage] || STORY_CARDS[1];
            storyCardEl.textContent = text;
            storyCardEl.style.display = 'block';
        }
        drawVsFighter(els.canvasP1, curP1, 1, 1);
        drawVsFighter(els.canvasP2, curP2, 2, -1);
    }

    // Called by the game logic the moment a versus matchup launches.
    _showVsScreenFn = function () {
        populate();
        overlay.classList.add('vs-on');
    };

    // Tap / click anywhere on the face-off skips straight to the intro.
    overlay.addEventListener('pointerdown', function () {
        if (typeof finishVsIntro === 'function') finishVsIntro();
    });

    // Gentle idle breathing while the face-off is up (rAF throttled, only draws when vs-on)
    var reduced = isReducedMotion();
    if (!reduced) {
        var _lastVsBreath = 0;
        function vsBreathLoop(ts) {
            if (overlay.classList.contains('vs-on') && curP1 && curP2) {
                if (ts - _lastVsBreath >= 140) {
                    _lastVsBreath = ts;
                    tick += 2;
                    drawVsFighter(els.canvasP1, curP1, 1, 1);
                    drawVsFighter(els.canvasP2, curP2, 2, -1);
                }
            }
            requestAnimationFrame(vsBreathLoop);
        }
        requestAnimationFrame(vsBreathLoop);
    }
})();

/********************************************************************
 * 16:9 ALWAYS — ROTATE PROMPT + MATCHUP STRIP (presentation only)
 * Rotate prompt: shown once per session when the game launches in a
 * portrait viewport; dismisses on rotation to landscape or on the
 * PLAY IN FRAME button, and never reappears that session. Its wrapper
 * never intercepts taps, so the game is fully playable either way.
 * Matchup strip: a slim bar across the top of the stage driven by the
 * existing game state (P1 fighter, selected arena, round/mode) —
 * visible during INTRO and ROUND_OVER, hidden during active FIGHT,
 * exactly as focus mode treats the other chrome.
 ********************************************************************/
(function () {
    /* ---------- Rotate prompt ---------- */
    var prompt = document.getElementById('rotatePrompt');
    var done = safeGetSession('goli_rotate_prompt_done') === '1';
    function isPortrait() { return window.innerHeight > window.innerWidth; }
    function markDone() {
        done = true;
        safeSetSession('goli_rotate_prompt_done', '1');
    }
    function hidePrompt() { if (prompt) prompt.classList.remove('rp-on'); }
    if (prompt && !done && isPortrait()) prompt.classList.add('rp-on');
    var dismissBtn = document.getElementById('btnRotateDismiss');
    if (dismissBtn) dismissBtn.addEventListener('click', function () { markDone(); hidePrompt(); });
    function onTurn() {
        if (!isPortrait() && prompt && prompt.classList.contains('rp-on')) { markDone(); hidePrompt(); }
    }
    window.addEventListener('resize', onTurn);
    window.addEventListener('orientationchange', onTurn);

    /* ---------- Matchup strip ---------- */
    var strip = document.getElementById('matchupStrip');
    if (!strip) return;
    var nameEl = document.getElementById('msP1Name');
    var stageEl = document.getElementById('msStageName');
    var ctxEl = document.getElementById('msContext');
    var MODE_LABELS = {
        'ARCADE': 'ARCADE CAMPAIGN',
        'TOURNAMENT': 'TOURNAMENT GAUNTLET',
        '1P': '1P VS CPU',
        '2P': '2P VERSUS',
        'BONUS': 'BONUS STAGE',
        'TRAINING': 'TRAINING'
    };
    function syncStrip() {
        var fightScreen = document.getElementById('screen-fight');
        var on = !!(fightScreen && fightScreen.classList.contains('active') &&
            (session.matchState === 'INTRO' || session.matchState === 'ROUND_OVER'));
        strip.classList.toggle('ms-on', on);
        if (!on) return;
        try {
            if (nameEl) nameEl.textContent = (session.p1 && session.p1.char) ? session.p1.char.name : '';
            if (stageEl) stageEl.textContent = (typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex]) ? STAGES[session.selectedStageIndex].name : '';
            if (ctxEl) {
                if (session.gameMode === 'ARCADE' || session.gameMode === 'TOURNAMENT') ctxEl.textContent = (session.gameMode === 'TOURNAMENT' ? 'TOURNAMENT ' : 'STAGE ') + session.arcadeStageNum + '/8 · ROUND ' + session.roundNumber;
                else if (session.gameMode === 'BONUS') ctxEl.textContent = 'BONUS STAGE';
                else if (session.gameMode === 'TRAINING') ctxEl.textContent = 'TRAINING';
                else ctxEl.textContent = 'ROUND ' + session.roundNumber + ' · ' + (MODE_LABELS[session.gameMode] || session.gameMode);
            }
        } catch (e) {}
    }
    syncStrip();
    GoliEvents.on('matchStateChange', syncStrip);
    GoliEvents.on('screenChange', syncStrip);
})();

/********************************************************************
 * VICTORY SCREEN (screen 6 — presentation only)
 * Restyles the existing result moment into the Arcade Marquee Dhaka
 * winner presentation. It READS live game state only — it never
 * writes match state, scores, timers or persistence:
 *  - MATCH_OVER (1P / 2P / Training): the champion is the fighter the
 *    game itself crowned (p1.roundsWon >= 2 ? p1 : p2, the same test
 *    the flow uses); heading VICTORY, winner presented large.
 *  - ARCADE_ENDING: the run is final — the winner is P1 and the
 *    Dhaka Street Rank the flow already computes for this score
 *    (getDhakaStreetRank) is shown as a gold STAMP. This is the only
 *    state that shows a rank, exactly as the flow supports.
 *  - CONTINUE (Arcade defeat): the winner (the CPU fighter who took
 *    the match) is presented under the flow's own K.O.! result text,
 *    and the EXISTING continue countdown (continueTimer, ticked by
 *    the game loop as before) stays visible and ticking here.
 *  - The Bonus Tesla stage keeps its own canvas result flow: the
 *    overlay never appears while isBonusStage is set.
 * The winning fighter is drawn LARGE with the game's own Fighter
 * rig in its 'win' pose (the same state the game sets on the winner
 * in triggerRoundEnd), through the same scale/translate window as
 * the Title heroes, select preview and VS face-off. The quote line
 * is the winner's own winning quote from the character data (the
 * `quote` field the flow already announces with). Scores are the
 * live arcadeScore and the persisted savedTopScore.
 * Buttons proxy the EXISTING result actions by clicking the real
 * buttons, so every handler, timer and exit behaves exactly as
 * before: REMATCH (btnResetMatch — which is also the Continue
 * action while matchState is CONTINUE) and ROSTER & STAGE
 * (btnOpenSelect). The overlay never intercepts taps elsewhere, so
 * keyboard continue (ENTER / SPACE) is untouched.
 ********************************************************************/
(function () {
    var overlay = document.getElementById('victoryOverlay');
    if (!overlay || typeof Fighter !== 'function') return;

    var els = {
        hero: document.getElementById('vicHero'),
        sideTag: document.getElementById('vicSideTag'),
        canvas: document.getElementById('victoryCanvas'),
        heading: document.getElementById('vicHeading'),
        winner: document.getElementById('vicWinnerName'),
        quote: document.getElementById('vicQuote'),
        score: document.getElementById('vicScore'),
        topScore: document.getElementById('vicTopScore'),
        stamp: document.getElementById('vicStamp'),
        stampGrade: document.getElementById('vicStampGrade'),
        stampTitle: document.getElementById('vicStampTitle'),
        countWrap: document.getElementById('vicCountWrap'),
        countNum: document.getElementById('vicCountNum'),
        primary: document.getElementById('btnVictoryPrimary'),
        roster: document.getElementById('btnVictoryRoster'),
        hint: document.getElementById('vicHint')
    };
    var vctx = els.canvas ? els.canvas.getContext('2d') : null;

    var tick = 12;
    var shownKey = null;   // state + winner identity currently presented
    var curWinner = null;  // { fighter, side } for the idle redraw
    var lastCount = null;

    function pad6(n) { return String(Math.max(0, n | 0)).padStart(6, '0'); }

    function topScoreVal() {
        var s = 0;
        try { if (typeof session.savedTopScore !== 'undefined') s = session.savedTopScore; } catch (e) {}
        if (!s) s = parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0;
        try { if (typeof session.arcadeScore !== 'undefined' && session.arcadeScore > s) s = session.arcadeScore; } catch (e) {}
        return s;
    }

    function drawVictoryFighter() {
        if (!vctx || !curWinner || !curWinner.fighter || !curWinner.fighter.char) return;
        var canvas = els.canvas;
        var W = canvas.width, H = canvas.height;
        vctx.clearRect(0, 0, W, H);
        var ftr = curWinner.fighter;
        // Arena-floor glow in the winning side's tint
        var grad = vctx.createRadialGradient(W / 2, H * 0.78, 30, W / 2, H * 0.78, 250);
        grad.addColorStop(0, curWinner.side === 'P1' ? 'rgba(244, 42, 65, 0.4)' : 'rgba(6, 182, 212, 0.4)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        vctx.fillStyle = grad;
        vctx.fillRect(0, 0, W, H);
        vctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        vctx.fillRect(0, H - 26, W, 26);
        try {
            var f = new Fighter(ftr.playerNum, ftr.char, 480, curWinner.side === 'P1' ? 1 : -1);
            f.josh = 0;        // no aura ring on the marquee
            f.height = 400;    // pushes the in-fight player tag off-canvas
            f.state = 'win';   // the victory pose the game itself uses
            f.animTick = tick;
            var S = 1.0, groundCanvasY = H - 30;
            vctx.save();
            vctx.scale(S, S);
            vctx.translate((W / 2) / S - 480, groundCanvasY / S - GROUND_Y);
            renderFighterRig(vctx, f, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            vctx.restore();
        } catch (e) {
            // Fallback: the largest portrait render the game provides
            try {
                var img = new Image();
                img.onload = function () { vctx.drawImage(img, 60, 130, W - 120, (W - 120) * 88 / 160); };
                img.src = renderFighterPortraitToDataURL(ftr.char);
            } catch (e2) {}
        }
    }

    // Which presentation (if any) the current result state calls for.
    // Returns null for every non-result state and for the Bonus stage.
    function currentResult() {
        try {
            if (typeof session.isBonusStage !== 'undefined' && session.isBonusStage) return null;
            if (!session.p1 || !session.p2 || !session.p1.char || !session.p2.char) return null;
            if (session.matchState === 'MATCH_OVER') {
                var champ = session.p1.roundsWon >= 2 ? session.p1 : session.p2;
                return { kind: 'match', winner: champ, side: champ === session.p1 ? 'P1' : 'P2' };
            }
            if (session.matchState === 'ARCADE_ENDING') {
                return { kind: 'ending', winner: session.p1, side: 'P1' };
            }
            if (session.matchState === 'CONTINUE') {
                return { kind: 'continue', winner: session.p2, side: 'P2' };
            }
        } catch (e) {}
        return null;
    }

    function populate(res) {
        var w = res.winner;
        var side = res.side;
        curWinner = { fighter: w, side: side };
        els.hero.setAttribute('data-side', side);
        els.sideTag.textContent = side === 'P1' ? 'P1' : (session.gameMode === '2P' ? 'P2' : 'CPU');
        els.winner.textContent = w.char.name;
        els.quote.textContent = w.char.winningQuote || w.char.quote || '';
        els.score.textContent = pad6(session.arcadeScore);
        els.topScore.textContent = pad6(topScoreVal());

        if (res.kind === 'continue') {
            els.heading.textContent = 'K.O.!';
            els.heading.classList.add('vic-ko');
            els.primary.textContent = 'CONTINUE';
            els.countWrap.hidden = false;
            els.stamp.hidden = true;
            els.hint.hidden = false;
            els.hint.textContent = 'The campaign is not over — continue before the count runs out!';
            lastCount = null;
        } else {
            els.heading.textContent = 'VICTORY';
            els.heading.classList.remove('vic-ko');
            els.primary.textContent = 'REMATCH';
            els.countWrap.hidden = true;
            if (res.kind === 'ending' && typeof getDhakaStreetRank === 'function') {
                var rank = getDhakaStreetRank(session.arcadeScore);
                els.stampGrade.textContent = rank.grade;
                els.stampTitle.textContent = rank.title;
                els.stamp.hidden = false;
                els.hint.hidden = false;
                els.hint.textContent = 'Press ENTER or ROSTER & STAGE to play again!';
            } else {
                els.stamp.hidden = true;
                els.hint.hidden = true;
                els.hint.textContent = '';
            }
        }
        drawVictoryFighter();
    }

    function syncVictory() {
        var fightScreen = document.getElementById('screen-fight');
        var res = (fightScreen && fightScreen.classList.contains('active')) ? currentResult() : null;
        if (!res) {
            if (shownKey !== null) {
                shownKey = null;
                curWinner = null;
                overlay.classList.remove('vic-on');
            }
            return;
        }
        var key = res.kind + ':' + res.side + ':' + (res.winner.char ? res.winner.char.id : '');
        if (key !== shownKey) {
            shownKey = key;
            populate(res);
            overlay.classList.add('vic-on');
        } else {
            // Keep the live numbers honest while the result sits up:
            // score lines refresh, and the continue count ticks here
            // exactly as the game's own timer decrements it.
            els.score.textContent = pad6(session.arcadeScore);
            els.topScore.textContent = pad6(topScoreVal());
            if (res.kind === 'continue' && lastCount !== session.continueTimer) {
                lastCount = session.continueTimer;
                els.countNum.textContent = String(Math.max(0, session.continueTimer));
            }
        }
    }

    // The marquee buttons ARE the existing result actions: they click
    // the real header buttons, whose own handlers (game + flow) run
    // in their original order with their original behaviour.
    els.primary.addEventListener('click', function () {
        var b = document.getElementById('btnResetMatch');
        if (b) b.click();
    });
    els.roster.addEventListener('click', function () {
        var b = document.getElementById('btnOpenSelect');
        if (b) b.click();
    });
    var shareBtn = document.getElementById('btnVictoryShare');
    if (shareBtn) {
        shareBtn.addEventListener('click', function () {
            
            var charData = (curWinner && curWinner.fighter && curWinner.fighter.char)
                ? curWinner.fighter.char
                : (typeof session.p1 !== 'undefined' && session.p1 && session.p1.char ? session.p1.char : CHARACTERS[0]);
            var scoreVal = typeof session.arcadeScore !== 'undefined' ? session.arcadeScore : 0;
            var rankObj = typeof getDhakaStreetRank === 'function' ? getDhakaStreetRank(scoreVal) : { grade: 'A', title: 'DHAKA FIGHTER' };
            downloadShareCard({
                charData: charData,
                score: scoreVal,
                mode: typeof session.gameMode !== 'undefined' ? session.gameMode : 'ARCADE',
                rank: rankObj,
                slug: charData && (charData.slug || charData.id),
                isChallenger: !!(charData && charData.isCustom)
            });
            if (els.hint) {
                els.hint.hidden = false;
                els.hint.textContent = '1200x630 Victory Card downloaded & challenger link copied!';
            }
        });
    }

    syncVictory();
    GoliEvents.on('matchStateChange', syncVictory);
    GoliEvents.on('screenChange', syncVictory);
    GoliEvents.on('continueTick', syncVictory);
    GoliEvents.on('scoreChange', syncVictory);

    // Gentle victory-pose breathing while the result is up (rAF throttled)
    var reduced = isReducedMotion();
    if (!reduced) {
        var _lastVicBreath = 0;
        function vicBreathLoop(ts) {
            if (overlay.classList.contains('vic-on') && curWinner) {
                if (ts - _lastVicBreath >= 140) {
                    _lastVicBreath = ts;
                    tick += 2;
                    drawVictoryFighter();
                }
            }
            requestAnimationFrame(vicBreathLoop);
        }
        requestAnimationFrame(vicBreathLoop);
    }
})();

/********************************************************************
 * MOVE LIST (screen 7) — fighter picker + per-fighter command card.
 * Presentation only: every name, weapon and move below is read live
 * from CHARACTERS (the game's own data) and every portrait comes from
 * renderFighterPortraitToDataURL — the Fighter Select renderer.
 * Open/close behaviour is untouched: btnMoveList / btnCloseMoves /
 * TAB and the flow manager's movesReturn logic run exactly as before.
 ********************************************************************/
(function () {
    var picker = document.getElementById('movesPicker');
    var card = document.getElementById('movesFighterCard');
    if (!picker || !card || typeof CHARACTERS === 'undefined' ||
        typeof renderFighterPortraitToDataURL !== 'function') return;

    var selected = (typeof session.selectedP1Index === 'number') ? session.selectedP1Index : 0;

    function cleanTitle(t) {
        // Titles in the data carry decorative glyphs; the card shows text only.
        return String(t || '').replace(/^[^A-Za-z]+/, '');
    }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
    function chip(txt, cls) {
        return '<span class="ml-chip' + (cls ? ' ' + cls : '') + '">' + esc(txt) + '</span>';
    }
    function dirChips(c) {
        // dirInputHint in the data is 'Fwd + Special' or 'Down + Special'.
        var dir = /down/i.test(c.dirInputHint || '') ? 'DOWN' : 'FWD';
        return '<span class="ml-chiplabel">P1</span>' + chip(dir) + chip('H') +
               '<span class="ml-chiplabel">P2</span>' + chip(dir, 'alt') + chip('L', 'alt') +
               '<span class="ml-chiplabel">TOUCH</span>' + chip('DIR + SPEC', 'touch wide');
    }
    function row(kind, name, chipsHtml, note, extraCls) {
        return '<div class="ml-row' + (extraCls ? ' ' + extraCls : '') + '">' +
            '<div class="ml-row-text"><span class="ml-row-kind">' + esc(kind) + '</span>' +
            '<span class="ml-row-name">' + esc(name) + '</span>' +
            (note ? '<span class="ml-row-note">' + esc(note) + '</span>' : '') +
            '</div><div class="ml-chips">' + chipsHtml + '</div></div>';
    }

    function renderCard() {
        var c = CHARACTERS[selected];
        if (!c) return;
        card.innerHTML =
            '<div class="ml-f-head">' +
                '<img class="ml-f-portrait" alt="' + esc(c.name) + ' portrait" src="' + renderFighterPortraitToDataURL(c) + '">' +
                '<div style="min-width:0">' +
                    '<h3 class="ml-f-name">' + esc(c.name) + '</h3>' +
                    '<p class="ml-f-title">' + esc(cleanTitle(c.title)) + '</p>' +
                    '<p class="ml-f-meta">' + esc(c.banglaName) + ' · ' + esc(c.origin) + '</p>' +
                '</div>' +
            '</div>' +
            '<div class="ml-weapon"><span class="ml-weapon-label">Signature Weapon</span>' + esc(c.weaponName) + '</div>' +
            '<div class="ml-rows">' +
                row('Special', c.specialName,
                    '<span class="ml-chiplabel">P1</span>' + chip('H') +
                    '<span class="ml-chiplabel">P2</span>' + chip('L', 'alt') +
                    '<span class="ml-chiplabel">TOUCH</span>' + chip('SPEC', 'touch wide'),
                    'Spend 1 Josh bar for the EX boosted version.') +
                row('Directional Special · ' + (c.dirInputHint || ''), c.dirSpecialName, dirChips(c)) +
                row('Ultimate', c.ultiName,
                    '<span class="ml-chiplabel">P1</span>' + chip('Y') +
                    '<span class="ml-chiplabel">P2</span>' + chip('P', 'alt') +
                    '<span class="ml-chiplabel">TOUCH</span>' + chip('ULTI', 'touch wide'),
                    '3-Bar Goli Finisher — fires at 100% Josh.', 'ml-row-ulti') +
                row('Passive', c.passiveName, chip('ALWAYS ON', 'wide')) +
            '</div>';
        picker.querySelectorAll('.ml-pick').forEach(function (btn, i) {
            var on = i === selected;
            btn.classList.toggle('is-sel', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    CHARACTERS.forEach(function (c, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ml-pick';
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', 'Show moves for ' + c.name);
        var img = document.createElement('img');
        img.alt = '';
        img.src = renderFighterPortraitToDataURL(c);
        var label = document.createElement('span');
        label.textContent = c.name;
        btn.appendChild(img);
        btn.appendChild(label);
        btn.addEventListener('click', function () {
            selected = i;
            renderCard();
            if (typeof sfx !== 'undefined' && sfx && typeof sfx.play === 'function') sfx.play('block');
        });
        picker.appendChild(btn);
    });

    renderCard();
})();

/********************************************************************
 * SCREEN 0 — NOSTALOGIC GAMES BOOT SPLASH (presentation only)
 * The splash markup is the first thing inside the 16:9 stage, so it is
 * on screen from the first paint, over the Title screen. This script
 * only dismisses it: after about two seconds (a shorter static hold
 * under prefers-reduced-motion) it fades out and the node is removed
 * from the DOM — which is what makes it once-per-page-load: there is
 * nothing left to replay when the player later returns to Title.
 * Tap / click / any keypress skips immediately. Every step is guarded
 * so a failure here can never trap the player: the CSS failsafe
 * animation (splashFailsafe) also clears the splash on its own, and
 * the backstop timer below removes the node unconditionally.
 * Audio: a short power-on blip through the game's existing SoundEngine
 * ('jump' — a rising sweep) is attempted ONLY when the engine already
 * has a running AudioContext. On a cold load there is no context yet
 * (browsers require a user gesture), so the splash stays silent
 * without touching audio initialisation at all. A skip tap IS a
 * gesture, so it wakes the engine through the game's own init(),
 * exactly as its buttons do, and blips if the context came up running.
 ********************************************************************/
(function () {
    var el = document.getElementById('bootSplash');
    if (!el) return;
    var done = false;
    var reduced = false;
    try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

    function engineRunning() {
        try {
            return (typeof sfx !== 'undefined' && sfx && sfx.ctx && sfx.ctx.state === 'running' && typeof sfx.play === 'function');
        } catch (e) { return false; }
    }
    function tryBlip() {
        try { if (engineRunning()) sfx.play('jump'); } catch (e) {}
    }
    // Cold load: silent (no context yet). Warm context: power-on blip.
    tryBlip();

    function removeNode() {
        try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {}
        el = null;
    }
    function finish() {
        if (done) return;
        done = true;
        try { window.removeEventListener('keydown', onKey, true); } catch (e) {}
        try {
            el.style.animation = 'none'; // hand control from the CSS failsafe to the fade
            el.classList.add('splash-out');
        } catch (e) { removeNode(); return; }
        setTimeout(removeNode, 550);
    }
    function onKey() { finish(); }
    el.addEventListener('pointerdown', function () {
        try { if (typeof sfx !== 'undefined' && sfx && typeof sfx.init === 'function') sfx.init(); } catch (e) {}
        tryBlip();
        finish();
    });
    window.addEventListener('keydown', onKey, true);
    setTimeout(finish, reduced ? 1000 : 1950);
    // Absolute backstop: whatever happened above, the splash clears.
    setTimeout(removeNode, reduced ? 2800 : 4200);
})();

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

/********************************************************************
 * NOSTALOGIC PLATFORM BRIDGE, WALLET PILL & REWARD CLAIMS
 ********************************************************************/
(function () {
    const authLabelEl = document.getElementById('hubAuthLabel');
    const wonBadgeEl = document.getElementById('hubWonVal');
    const claimedKeys = new Set();
    let currentWon = null;

    function emitHost(type, payload) {
        try {
            const bridge = window.NostalogicBridge;
            if (bridge && typeof bridge.emitHostEvent === 'function') {
                bridge.emitHostEvent(type, payload);
            } else if (window.parent && window.parent !== window) {
                window.parent.postMessage({ source: 'nostalogic-game', type, payload }, window.location.origin);
            }
        } catch (e) {}
    }

    async function refreshBridgeStatus() {
        const bridge = window.NostalogicBridge;
        if (!bridge) {
            if (authLabelEl) authLabelEl.textContent = 'GUEST';
            return;
        }
        const session = bridge.getSession ? bridge.getSession() : null;
        if (!session || !session.user) {
            if (authLabelEl) authLabelEl.textContent = 'GUEST';
            if (wonBadgeEl) wonBadgeEl.textContent = '— WON';
            return;
        }
        const email = session.user.email || 'PLAYER';
        const shortName = email.split('@')[0].slice(0, 14).toUpperCase();
        if (authLabelEl) authLabelEl.textContent = shortName;

        if (typeof bridge.getBalance === 'function') {
            try {
                const bal = await bridge.getBalance();
                const resolvedWon = typeof bal === 'number'
                    ? bal
                    : (bal && typeof bal.total_credits === 'number'
                        ? bal.total_credits
                        : (bal && typeof bal.won_credits === 'number' ? bal.won_credits : null));
                if (typeof resolvedWon === 'number') {
                    currentWon = resolvedWon;
                    if (wonBadgeEl) wonBadgeEl.textContent = `${resolvedWon} WON`;
                }
            } catch (e) {}
        } else if (wonBadgeEl && currentWon === null) {
            wonBadgeEl.textContent = 'SIGNED IN';
        }
    }

    refreshBridgeStatus();

    GoliEvents.on('matchComplete', async (info) => {
        const bridge = window.NostalogicBridge;
        if (!bridge || !info) return;

        const rankObj = typeof getDhakaStreetRank === 'function'
            ? getDhakaStreetRank(info.score || 0)
            : { grade: 'E' };

        // Submit leaderboard score when signed in
        if (typeof bridge.submitLeaderboardScore === 'function') {
            try {
                await bridge.submitLeaderboardScore('goli-fighter', {
                    score: info.score || 0,
                    street_rank: rankObj.grade,
                    arcade_clear: info.state === 'ARCADE_ENDING',
                    won: !!info.p1Won
                });
            } catch (e) {}
        }

        let credits = 0;
        if (info.state === 'ARCADE_ENDING') credits = 50;
        else if (info.state === 'STAGE_CLEAR') credits = 10;
        else if (info.state === 'MATCH_OVER' && info.p1Won) credits = 15;

        if (credits <= 0) return;

        const matchKey = `gf_${info.mode}_${info.state}_s${info.stageNum}_${Math.floor(Date.now() / 5000)}`;
        if (claimedKeys.has(matchKey)) return;
        claimedKeys.add(matchKey);

        const summary = {
            mode: info.mode,
            stage: info.stageNum,
            state: info.state,
            score: info.score || 0
        };

        try {
            let res = null;
            if (typeof bridge.claimValidatedReward === 'function') {
                res = await bridge.claimValidatedReward('goli-fighter', {
                    matchKey,
                    mode: String(info.mode || 'arcade').toLowerCase(),
                    stage: info.stageNum || 1,
                    score: info.score || 0,
                    won: !!info.p1Won,
                    credits,
                    street_rank: rankObj.grade,
                    arcade_clear: info.state === 'ARCADE_ENDING',
                    duration_ms: info.durationMs || 5000
                });
            } else if (typeof bridge.claimReward === 'function') {
                res = await bridge.claimReward('goli-fighter', credits, matchKey, null, summary);
            }
            if (res && res.awarded > 0) {
                if (typeof currentWon === 'number') {
                    currentWon += res.awarded;
                    if (wonBadgeEl) wonBadgeEl.textContent = `${currentWon} WON`;
                }
                emitHost('WALLET_DELTA', { delta: res.awarded, gameId: 'goli-fighter', state: info.state });
                if (typeof announceA11y === 'function') {
                    announceA11y(`Earned ${res.awarded} Won credits!`);
                }
            }
        } catch (err) {
            console.warn('[GoliFighter] Bridge reward claim failed:', err);
        }
    });
})();

/********************************************************************
 * IN-GAME LEADERBOARD MODAL (NostalogicBridge.getLeaderboard)
 ********************************************************************/
(function () {
    const modal = document.getElementById('leaderboardModal');
    const bodyEl = document.getElementById('leaderboardBody');
    const btnOpen = document.getElementById('btnLeaderboard');
    const btnTitleOpen = document.getElementById('btnTitleLeaderboard');
    const btnClose = document.getElementById('btnCloseLeaderboard');
    const btnRefresh = document.getElementById('btnRefreshLeaderboard');
    if (!modal || !bodyEl) return;

    function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }

    async function loadLeaderboard() {
        bodyEl.innerHTML = '<p class="gf-lb-empty">Loading Dhaka Showdown rankings...</p>';
        const bridge = window.NostalogicBridge;
        if (!bridge || typeof bridge.getLeaderboard !== 'function') {
            bodyEl.innerHTML = '<p class="gf-lb-empty">Leaderboard unavailable offline. Connect to Nostalogic Hub to view rankings.</p>';
            return;
        }
        try {
            const rows = await bridge.getLeaderboard('goli-fighter', 20);
            if (!Array.isArray(rows) || rows.length === 0) {
                bodyEl.innerHTML = '<p class="gf-lb-empty">No scores recorded yet. Be the first Dhaka Ostaad!</p>';
                return;
            }
            const html = [
                '<table class="gf-lb-table"><thead><tr>',
                '<th>#</th><th>PLAYER</th><th>RANK</th><th>TOP SCORE</th><th>CLEARS</th><th>WINS</th>',
                '</tr></thead><tbody>'
            ];
            rows.forEach(function (r, idx) {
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
        } catch (err) {
            bodyEl.innerHTML = '<p class="gf-lb-empty">Could not load leaderboard: ' + escapeHtml(err.message) + '</p>';
        }
    }

    function openLeaderboard() {
        modal.classList.remove('hidden');
        loadLeaderboard();
    }

    function closeLeaderboard() {
        modal.classList.add('hidden');
    }

    if (btnOpen) btnOpen.addEventListener('click', openLeaderboard);
    if (btnTitleOpen) btnTitleOpen.addEventListener('click', openLeaderboard);
    if (btnClose) btnClose.addEventListener('click', closeLeaderboard);
    if (btnRefresh) btnRefresh.addEventListener('click', loadLeaderboard);
})();

    _renderCharacterCardsFn = () => renderCharacterCards();

    // Keep session event hooks synced with UI helpers
    session.on('scoreChange', () => {
        const el = document.getElementById('scoreReadout');
        if (el) el.textContent = String(session.arcadeScore).padStart(6, '0');
        safeSetStorage('goli_top_arcade_score', String(session.savedTopScore));
        if (session.savedBestRank) safeSetStorage('goli_best_street_rank', session.savedBestRank);
        refreshBestLine();
    });
    session.on('ladderChange', updateLadderBadge);
    session.on('vsIntro', () => {
        if (typeof _showVsScreenFn === 'function') _showVsScreenFn();
    });
    session.on('vsIntroEnd', () => {
        const ov = document.getElementById('vsOverlay');
        if (ov) ov.classList.remove('vs-on');
    });
    session.on('returnToSelect', () => {
        const selEl = document.getElementById('selectOverlay');
        if (selEl) selEl.classList.remove('hidden');
    });

    return {
        showScreen: (name) => _showScreenFn(name),
        renderCharacterCards: _renderCharacterCardsFn,
        refreshBestLine: _refreshBestLineFn,
        updateLadderBadge: _updateLadderBadgeFn,
        getMoveListModal: () => moveListModalEl,
        getSelectOverlay: () => selectOverlayEl
    };
}
