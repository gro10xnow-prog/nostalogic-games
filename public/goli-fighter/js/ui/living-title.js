/********************************************************************
 * Goli Fighter — Living Title Menu Carousel (Eclipse Cleaver Style)
 * Swaps the full-screen Dhaka arena backdrop + giant right-side
 * transparent RGBA hero bust + corner tag as the player hovers or
 * focuses any Title Menu button (and gently auto-cycles when idle).
 * Purely additive presentation — preserves every existing button ID.
 ********************************************************************/

import { isReducedMotion } from '../utils.js';

const LIVING_SLOTS = [
    { id: 'btnPlay',              stage: 'assets/arenas/stage-1-puran-dhaka.jpg',       stageName: 'PURAN DHAKA',      bust: 'portraits/kader_shout.webp',       name: 'CHUNNU MAMA',     tag: 'THE RICKSHAW BOSS',    accent: '#facc15' },
    { id: 'btnTitleBonus',        stage: 'assets/arenas/stage-2-sadarghat.jpg',         stageName: 'SADARGHAT',        bust: 'portraits/haji_shout.webp',        name: 'VIRAL MIZAN',     tag: 'TESLA GRIDLOCK',       accent: '#fb7185' },
    { id: 'btnConnectPhoneTitle', stage: 'assets/arenas/stage-5-diabari.jpg',           stageName: 'DIABARI',          bust: 'portraits/game_baba_shout.webp',   name: 'GAME BABA ARIF',  tag: 'PHONE CONSOLE',        accent: '#22d3ee' },
    { id: 'btnBroadcastTitle',    stage: 'assets/arenas/stage-3-tsc.jpg',               stageName: 'TSC CAMPUS',       bust: 'portraits/baul_shout.webp',        name: 'LAILA',           tag: 'LIVE STREAM MODE',     accent: '#a78bfa' },
    { id: 'btnTitleMoves',        stage: 'assets/arenas/stage-7-lalbagh-fort.jpg',      stageName: 'LALBAGH FORT',     bust: 'portraits/bagh_shout.webp',        name: 'TIGER PANDEY',    tag: 'COMMAND ARCHIVE',      accent: '#f97316' },
    { id: 'btnTitleLeaderboard',  stage: 'assets/arenas/stage-8-dhanmondi-32.jpg',      stageName: 'DHANMONDI 32',     bust: 'portraits/escobar_shout.webp',     name: 'PLABON ESCOBAR',  tag: 'GLOBAL RANKS',         accent: '#38bdf8' },
    { id: 'btnFullscreenTitle',   stage: 'assets/arenas/stage-4-beribadh.jpg',          stageName: 'BERIBADH',         bust: 'portraits/borobhai_shout.webp',    name: 'DORBESH BABA',    tag: 'SHADOW BARON',         accent: '#cbd5e1' },
    { id: 'btnMusicToggleTitle',  stage: 'assets/arenas/stage-6-shahabuddin-park.jpg',  stageName: 'SHAHABUDDIN PARK', bust: 'portraits/jamuna_shout.webp',      name: 'JAMUNA EXPRESS',  tag: 'KALBOISHAKHI STRIKER', accent: '#f43f5e' }
];

export function initLivingTitleMenu() {
    const section = document.getElementById('screen-title');
    if (!section || document.getElementById('titleLivingLayer')) return;

    const layer = document.createElement('div');
    layer.id = 'titleLivingLayer';
    layer.className = 'title-living-layer';
    layer.setAttribute('aria-hidden', 'true');

    const bgImg = document.createElement('img');
    bgImg.id = 'titleLivingBg';
    bgImg.className = 'title-living-bg';
    bgImg.alt = '';
    bgImg.decoding = 'async';

    const scrim = document.createElement('div');
    scrim.className = 'title-living-scrim';

    const bustImg = document.createElement('img');
    bustImg.id = 'titleLivingBust';
    bustImg.className = 'title-living-bust';
    bustImg.alt = '';
    bustImg.decoding = 'async';

    const badge = document.createElement('div');
    badge.id = 'titleLivingBadge';
    badge.className = 'title-living-badge';
    badge.innerHTML = '<span class="tlb-stage" id="tlbStage"></span><strong class="tlb-name" id="tlbName"></strong><span class="tlb-tag" id="tlbTag"></span>';

    layer.appendChild(bgImg);
    layer.appendChild(scrim);
    layer.appendChild(bustImg);
    layer.appendChild(badge);
    section.insertBefore(layer, section.firstChild);

    const stageEl = document.getElementById('tlbStage');
    const nameEl = document.getElementById('tlbName');
    const tagEl = document.getElementById('tlbTag');

    let activeIdx = -1;
    let userPinnedAt = 0;

    function applySlot(idx) {
        const slot = LIVING_SLOTS[idx];
        if (!slot || idx === activeIdx) return;
        activeIdx = idx;

        bgImg.style.opacity = '0.18';
        bustImg.style.opacity = '0';
        bustImg.style.transform = 'translateX(28px) scale(0.98)';

        window.setTimeout(() => {
            if (activeIdx !== idx) return;
            bgImg.src = slot.stage;
            bustImg.src = slot.bust;
            if (stageEl) stageEl.textContent = slot.stageName;
            if (nameEl) { nameEl.textContent = slot.name; nameEl.style.color = slot.accent; }
            if (tagEl) tagEl.textContent = slot.tag;
            bustImg.style.filter = `drop-shadow(0 0 28px ${slot.accent}66)`;
            bgImg.style.opacity = '';
            bustImg.style.opacity = '';
            bustImg.style.transform = '';
        }, 90);
    }

    LIVING_SLOTS.forEach((slot, idx) => {
        const btn = document.getElementById(slot.id);
        if (!btn) return;
        const onFocus = () => { userPinnedAt = Date.now(); applySlot(idx); };
        btn.addEventListener('pointerenter', onFocus);
        btn.addEventListener('focus', onFocus);
    });

    // Immediate default hero + stage
    bgImg.src = LIVING_SLOTS[0].stage;
    bustImg.src = LIVING_SLOTS[0].bust;
    if (stageEl) stageEl.textContent = LIVING_SLOTS[0].stageName;
    if (nameEl) { nameEl.textContent = LIVING_SLOTS[0].name; nameEl.style.color = LIVING_SLOTS[0].accent; }
    if (tagEl) tagEl.textContent = LIVING_SLOTS[0].tag;
    bustImg.style.filter = `drop-shadow(0 0 28px ${LIVING_SLOTS[0].accent}66)`;
    activeIdx = 0;

    // Gentle idle carousel on Title Screen when not hovered recently
    if (!isReducedMotion()) {
        window.setInterval(() => {
            if (!section.classList.contains('active')) return;
            if (document.hidden) return;
            if (Date.now() - userPinnedAt < 7000) return;
            applySlot((activeIdx + 1) % LIVING_SLOTS.length);
        }, 5500);
    }
}
