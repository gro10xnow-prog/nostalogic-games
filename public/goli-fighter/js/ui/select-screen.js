/********************************************************************
 * Goli Fighter — Mode Select, Fighter Grid, Preview & Arena Cards
 ********************************************************************/

import { CHARACTERS, STAGES } from '../data.js';
import { Fighter } from '../fighter.js';
import { renderFighterRig } from '../arena-renderer.js';
import { GROUND_Y } from '../match-session.js';
import { renderFighterPortraitToDataURL, loadFighterSprite } from '../sprites.js';
import { getFighterPortrait } from '../portraits.js';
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
        // Clean arcade portrait tiles — big faces & bold names; full stats live in #fighterPreview
        charGridEl.className = 'char-grid-clean portrait-grid w-full my-0.5';
        charGridEl.style.display = 'grid';
        charGridEl.style.gridTemplateColumns = '';

        CHARACTERS.forEach((c, idx) => {
            const isP1 = idx === session.selectedP1Index;
            const isP2 = idx === session.selectedP2Index;
            const portraitUrl = renderFighterPortraitToDataURL(c);

            const card = document.createElement('div');
            card.setAttribute('data-fighter-idx', String(idx));
            card.className = `char-card char-tile cursor-pointer relative select-none ${
                isP1 && isP2
                    ? 'selected-both border-amber-400'
                    : isP1
                    ? 'selected-p1'
                    : isP2
                    ? 'selected-p2'
                    : 'border-slate-700 hover:border-amber-400/70'
            }`;

            card.innerHTML = `
                <div class="card-badges">
                    ${isP1 ? '<span class="card-slot-badge bg-rose-600 text-white">P1</span>' : ''}
                    ${isP2 ? `<span class="card-slot-badge bg-cyan-500 text-slate-950">${session.gameMode === '2P' ? 'P2' : 'CPU'}</span>` : ''}
                </div>
                <div class="card-portrait" style="background-image: url('${portraitUrl}'); border-color: ${c.projColor};"></div>
                <h3 class="card-name font-arcade">${c.name}</h3>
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
                if (typeof window !== 'undefined' && window.__gfClearHoverPreview) window.__gfClearHoverPreview();
                updateSlotToggleUI();
                renderCharacterCards();
                GoliEvents.emit('selectChange');
            });

            charGridEl.appendChild(card);
        });

        silhouettes.forEach(s => {
            const sCard = document.createElement('div');
            sCard.className = 'char-card char-tile is-locked relative select-none';
            sCard.innerHTML = `
                <div class="card-badges"><span class="card-slot-badge bg-amber-500/25 text-amber-300">SOON</span></div>
                <div class="card-portrait is-silhouette">
                    <svg class="w-6 h-6 text-slate-600" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 2a5 5 0 100 10 5 5 0 000-10zm0 12c-5 0-9 2.5-9 6v2h18v-2c0-3.5-4-6-9-6z"/>
                    </svg>
                </div>
                <h3 class="card-name font-arcade text-slate-400">${s.name}</h3>
            `;
            charGridEl.appendChild(sCard);
        });

    } else {
        charGridEl.className = 'char-grid-clean landscape-grid w-full my-0.5';
        charGridEl.style.display = 'grid';
        charGridEl.style.gridTemplateColumns = '';

        CHARACTERS.forEach((c, idx) => {
            const isP1 = idx === session.selectedP1Index;
            const isP2 = idx === session.selectedP2Index;
            const portraitUrl = renderFighterPortraitToDataURL(c);

            const card = document.createElement('div');
            card.setAttribute('data-fighter-idx', String(idx));
            card.className = `char-card char-tile cursor-pointer relative select-none ${
                isP1 && isP2
                    ? 'selected-both border-amber-400'
                    : isP1
                    ? 'selected-p1'
                    : isP2
                    ? 'selected-p2'
                    : 'border-slate-700 hover:border-amber-400/70'
            }`;

            card.innerHTML = `
                <div class="card-badges">
                    ${isP1 ? '<span class="card-slot-badge bg-rose-600 text-white">P1</span>' : ''}
                    ${isP2 ? `<span class="card-slot-badge bg-cyan-500 text-slate-950">${session.gameMode === '2P' ? 'P2' : 'CPU'}</span>` : ''}
                </div>
                <div class="card-portrait" style="background-image: url('${portraitUrl}'); border-color: ${c.projColor};"></div>
                <h3 class="card-name font-arcade">${c.name}</h3>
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
                if (typeof window !== 'undefined' && window.__gfClearHoverPreview) window.__gfClearHoverPreview();
                updateSlotToggleUI();
                renderCharacterCards();
                GoliEvents.emit('selectChange');
            });

            charGridEl.appendChild(card);
        });

        silhouettes.forEach(s => {
            const sCard = document.createElement('div');
            sCard.className = 'char-card char-tile is-locked relative select-none';
            sCard.innerHTML = `
                <div class="card-badges"><span class="card-slot-badge bg-amber-500/25 text-amber-300">SOON</span></div>
                <div class="card-portrait is-silhouette">
                    <svg class="w-7 h-7 text-slate-600" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2a5 5 0 100 10 5 5 0 000-10zm0 12c-5 0-9 2.5-9 6v2h18v-2c0-3.5-4-6-9-6z"/>
                    </svg>
                </div>
                <h3 class="card-name font-arcade text-slate-400">${s.name}</h3>
            `;
            charGridEl.appendChild(sCard);
        });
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

function updateArenaToggleLabel(step) {
    if (!btnStepToggle) return;
    if (step === 'fighters') {
        const curStage = STAGES[session.selectedStageIndex];
        const stageName = curStage ? curStage.name : 'PURAN DHAKA';
        btnStepToggle.textContent = `🗺️ ARENA: ${stageName} ▸`;
    } else {
        btnStepToggle.textContent = '← BACK TO FIGHTERS';
    }
}

function applySelectStep(step) {
    const quickFightBtn = document.getElementById('btnQuickFight');
    if (step === 'fighters') {
        charGridEl.style.display = 'grid';
        if (stageBar) stageBar.style.display = 'none';
        if (quickFightBtn) quickFightBtn.style.display = '';
    } else {
        charGridEl.style.display = 'none';
        if (stageBar) stageBar.style.display = '';
        if (quickFightBtn) quickFightBtn.style.display = 'none';
        const selCard = document.querySelector(`.stage-btn[data-stage="${session.selectedStageIndex}"]`);
        if (selCard && selCard.scrollIntoView) {
            setTimeout(() => selCard.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }), 40);
        }
    }
    updateArenaToggleLabel(step);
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
        if (btn.scrollIntoView) {
            btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
        updateArenaToggleLabel(screenFlow.getState().selectStep);
        GoliEvents.emit('selectChange');
    });
});

const btnArenaPrev = document.getElementById('btnArenaPrev');
const btnArenaNext = document.getElementById('btnArenaNext');
const arenaGridEl = document.querySelector('.arena-grid');
const scrollArenaByCard = (dir) => {
    if (!arenaGridEl) return;
    const cards = Array.from(arenaGridEl.querySelectorAll('.arena-card'));
    if (!cards.length) return;
    const curLeft = arenaGridEl.scrollLeft;
    const baseLeft = cards[0].offsetLeft;
    const offsets = cards.map((c) => Math.max(0, c.offsetLeft - baseLeft));
    let idx = 0;
    for (let i = 0; i < offsets.length; i++) {
        if (offsets[i] <= curLeft + 8) idx = i;
    }
    const nextIdx = Math.max(0, Math.min(cards.length - 1, idx + dir));
    arenaGridEl.scrollTo({ left: offsets[nextIdx], behavior: 'smooth' });
};
if (btnArenaPrev && arenaGridEl) {
    btnArenaPrev.addEventListener('click', () => scrollArenaByCard(-1));
}
if (btnArenaNext && arenaGridEl) {
    btnArenaNext.addEventListener('click', () => scrollArenaByCard(1));
}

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
    window.__gfClearHoverPreview = function () { hoverIdx = -1; };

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
        var shoutImg = getFighterPortrait(char.id, 'shout');
        if (shoutImg) {
            var sp = shoutImg.naturalWidth / Math.max(1, shoutImg.naturalHeight);
            var dh = H - 8;
            var dw = dh * sp;
            if (dw > W - 12) { dw = W - 12; dh = dw / Math.max(0.4, sp); }
            pctx.save();
            pctx.translate(W / 2, H);
            if (slot !== 'P1') pctx.scale(-1, 1);
            pctx.shadowColor = slot === 'P1' ? '#facc15' : '#22d3ee';
            pctx.shadowBlur = 22;
            pctx.drawImage(shoutImg, -dw / 2, -dh, dw, dh);
            pctx.restore();
            return;
        }
        try {
            if (typeof Fighter !== 'function') throw new Error('no rig');
            var f = new Fighter(slot === 'P1' ? 1 : 2, char, 480, slot === 'P1' ? 1 : -1);
            f.josh = 0;        // no aura ring on the marquee
            f.height = 300;
            f.animTick = tick;
            // Full head-to-toe framing inside the 380x230 preview box with clean headroom
            var S = Math.min(0.60, (H - 18) / 345), groundCanvasY = H - 10;
            pctx.save();
            pctx.scale(S, S);
            pctx.translate((W / 2) / S - 480, groundCanvasY / S - GROUND_Y);
            renderFighterRig(pctx, f, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false, hideTag: true });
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
        var lockedIdx = (slot === 'P1' ? session.selectedP1Index : session.selectedP2Index);
        var isPreviewing = hoverIdx >= 0 && hoverIdx !== lockedIdx;
        var idx = isPreviewing ? hoverIdx : lockedIdx;
        var char = CHARACTERS[idx];
        if (!char) return;
        lastChar = char; lastSlot = slot;
        panel.setAttribute('data-slot', slot);
        panel.classList.toggle('is-previewing', isPreviewing);
        els.slotTag.textContent = isPreviewing ? 'PREVIEW' : (slot === 'P1' ? 'P1' : (session.gameMode === '2P' ? 'P2' : 'CPU'));
        els.name.textContent = char.name;
        els.title.textContent = cleanTitle(char.title);
        els.bangla.textContent = char.banglaName || '';
        els.desc.textContent = char.desc || '';
        els.origin.textContent = char.origin || '';
        els.weapon.textContent = char.weaponName || '';
        var specEl = document.getElementById('previewSpecial');
        var passEl = document.getElementById('previewPassive');
        if (specEl) specEl.textContent = '★ ' + (char.specialName || '');
        if (passEl) passEl.textContent = '⚡ ' + String(char.passiveName || '').split('(')[0].trim();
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

    var _selectPreloaded = false;
    var _spriteRefreshTimer = null;
    function preloadRosterSpritesForSelect() {
        if (_selectPreloaded) return;
        _selectPreloaded = true;
        CHARACTERS.forEach(function (c) {
            loadFighterSprite(c.id);
        });
    }
    function syncPreviewVisibility() {
        var stageBar = document.getElementById('btnStartFight') ? document.getElementById('btnStartFight').parentElement.parentElement : null;
        if (stageBar) layout.style.display = (stageBar.style.display === 'none') ? '' : 'none';
        if (els.badge) {
            var want = MODE_LABELS[session.gameMode] || session.gameMode;
            if (els.badge.textContent !== want) els.badge.textContent = want;
        }
        var screen = document.getElementById('screen-select');
        if (screen && screen.classList.contains('active')) {
            preloadRosterSpritesForSelect();
        }
    }
    syncPreviewVisibility();
    GoliEvents.on('screenChange', function () { syncPreviewVisibility(); updatePreview(); });
    GoliEvents.on('selectStepChange', syncPreviewVisibility);
    GoliEvents.on('spriteLoaded', function () {
        var screen = document.getElementById('screen-select');
        if (screen && screen.classList.contains('active')) {
            if (_spriteRefreshTimer) clearTimeout(_spriteRefreshTimer);
            _spriteRefreshTimer = setTimeout(function () {
                _spriteRefreshTimer = null;
                renderCharacterCards();
                if (lastChar) drawPreviewFighter(lastChar, lastSlot);
            }, 80);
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


function moveFighter(delta, slotNum = 1) {
    const len = CHARACTERS.length;
    if (!len) return;
    const isP2Slot = slotNum === 2 && session.gameMode === '2P';
    if (isP2Slot) {
        session.selectedP2Index = (session.selectedP2Index + delta + len) % len;
        session.currentSelectSlot = 'P2';
    } else if (session.currentSelectSlot === 'P2' && slotNum !== 1) {
        session.selectedP2Index = (session.selectedP2Index + delta + len) % len;
    } else {
        session.selectedP1Index = (session.selectedP1Index + delta + len) % len;
        session.currentSelectSlot = 'P1';
    }
    sfx.play('punch');
    updateSlotToggleUI();
    renderCharacterCards();
    GoliEvents.emit('selectChange');
}

function moveStage(delta) {
    const len = STAGES.length;
    if (!len) return;
    session.selectedStageIndex = (session.selectedStageIndex + delta + len) % len;
    sfx.play('block');
    GoliEvents.emit('selectChange');
    const card = document.querySelector('.stage-btn[data-stage="' + session.selectedStageIndex + '"]');
    if (card && typeof card.scrollIntoView === 'function') {
        try { card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch {}
    }
}

return {
    renderCharacterCards,
    updateSlotToggleUI,
    syncModeCards,
    applySelectStep,
    moveFighter,
    moveStage
};
}
