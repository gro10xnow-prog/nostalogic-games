/********************************************************************
 * Goli Fighter — Mode Select, Fighter Grid, Preview & Arena Cards
 ********************************************************************/

import { CHARACTERS, STAGES } from '../data.js';
import { Fighter } from '../fighter.js';
import { renderFighterRig } from '../arena-renderer.js';
import { GROUND_Y } from '../match-session.js';
import { renderFighterPortraitToDataURL } from '../sprites.js';
import { sfx } from '../sound.js';
import { GoliEvents, isReducedMotion } from '../utils.js';

export function initSelectScreen({ session, renderer, screenFlow, charGridEl, btnModeToggle, btnSelectSlotP1, btnSelectSlotP2, stageBar, btnStepToggle, selectOverlayEl }) {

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
            'escobar': 'CTG Port',
            'baba_dewan': 'Dhaka',
            'game_baba': 'Gaming'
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
            'escobar': 'Takeover',
            'baba_dewan': 'Sling-Shock',
            'game_baba': 'Cyber Drone'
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

function applySelectStep(step) {
    if (step === 'fighters') {
        charGridEl.style.display = '';
        if (stageBar) stageBar.style.display = 'none';
        if (btnStepToggle) btnStepToggle.textContent = 'CHOOSE ARENA →';
    } else {
        charGridEl.style.display = 'none';
        if (stageBar) stageBar.style.display = '';
        if (btnStepToggle) btnStepToggle.textContent = '← BACK TO FIGHTERS';
    }
    if (selectOverlayEl) selectOverlayEl.scrollTop = 0;
}

function syncModeCards() {
    document.querySelectorAll('.mode-card').forEach(function (card) {
        var isActive = card.getAttribute('data-target-mode') === session.gameMode;
        card.classList.toggle('is-active', isActive);
        card.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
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
        GoliEvents.emit('selectChange');
    });
});

document.querySelectorAll('.mode-card').forEach(function (card) {
    card.addEventListener('click', function () {
        var target = card.getAttribute('data-target-mode');
        screenFlow.selectMode(target);
        updateSlotToggleUI();
        renderCharacterCards();
        screenFlow.goTo('select');
    });
});

if (btnStepToggle) {
    btnStepToggle.addEventListener('click', function () {
        screenFlow.toggleSelectStep();
    });
}
var btnSelectHome = document.getElementById('btnSelectHome');
if (btnSelectHome) {
    btnSelectHome.addEventListener('click', function () {
        screenFlow.goHome();
    });
}

var _lastSelectPortrait = window.innerHeight > window.innerWidth;
function onSelectViewportChange() {
    var nowPortrait = window.innerHeight > window.innerWidth;
    if (nowPortrait !== _lastSelectPortrait) {
        _lastSelectPortrait = nowPortrait;
        if (screenFlow.getState().currentScreen === 'select') renderCharacterCards();
    }
}
window.addEventListener('orientationchange', onSelectViewportChange);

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


return {
    renderCharacterCards,
    updateSlotToggleUI,
    syncModeCards,
    applySelectStep
};
}
