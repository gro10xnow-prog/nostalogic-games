/********************************************************************
 * Goli Fighter — Full-Bleed Eclipse-Cleaver Style Living Home Screen
 * Desktop/landscape (>= 680px): replaces the centered stacked box with:
 *  - Full-bleed Dhaka arena backdrop + right-side giant transparent RGBA bust
 *  - Top-left metallic GOLI FIGHTER lockup, middle-left massive italic title
 *  - Bottom horizontal strip of real Dhaka stage-thumbnail cards
 *  - Full A/D / ArrowLeft/ArrowRight / Enter / Click / M navigation
 * Mobile portrait (< 680px): preserves the compact stacked title screen.
 * Every existing button ID (`#btnPlay`, etc.) stays alive & is clicked directly.
 ********************************************************************/

import { isReducedMotion, safeGetStorage } from '../utils.js';

const CARDS = [
    {
        key: 'play',
        btnId: 'btnPlay',
        label: 'START',
        headline: 'PLAY FIGHT',
        desc: 'CHOOSE ARCADE, TOURNAMENT, 1P VS CPU, 2P, OR TRAINING',
        badge: 'START HERE',
        stage: 'assets/arenas/stage-1-puran-dhaka.jpg',
        stageName: 'PURAN DHAKA',
        bust: 'portraits/kader_shout.webp',
        heroName: 'CHUNNU MAMA',
        heroTitle: 'THE RICKSHAW BOSS',
        accent: '#f42a41'
    },
    {
        key: 'tesla',
        btnId: 'btnTitleBonus',
        label: 'TESLA WRECK',
        headline: 'TESLA WRECK',
        desc: 'SMASH THROUGH THE CONGESTED BANGLA TESLA GRIDLOCK',
        stage: 'assets/arenas/stage-2-sadarghat.jpg',
        stageName: 'SADARGHAT DOCK',
        bust: 'portraits/haji_shout.webp',
        heroName: 'VIRAL MIZAN',
        heroTitle: 'INFLUENCER BRAWLER',
        accent: '#facc15'
    },
    {
        key: 'couch',
        btnId: 'btnConnectPhoneTitle',
        label: 'PHONE PAD',
        headline: 'PHONE CONSOLE',
        desc: 'PAIR PHONES VIA QR CODE FOR 2P COUCH MULTIPLAYER',
        stage: 'assets/arenas/stage-5-diabari.jpg',
        stageName: 'DIABARI RUNWAY',
        bust: 'portraits/game_baba_shout.webp',
        heroName: 'GAME BABA ARIF',
        heroTitle: 'NEON TACTICIAN',
        accent: '#22d3ee'
    },
    {
        key: 'stream',
        btnId: 'btnBroadcastTitle',
        label: 'STREAM MODE',
        headline: 'STREAM MODE',
        desc: 'BROADCAST-READY OVERLAYS FOR LIVE SHOWDOWNS',
        stage: 'assets/arenas/stage-3-tsc.jpg',
        stageName: 'TSC CAMPUS',
        bust: 'portraits/baul_shout.webp',
        heroName: 'LAILA',
        heroTitle: 'THE MYSTIC SIREN',
        accent: '#a855f7'
    },
    {
        key: 'moves',
        btnId: 'btnTitleMoves',
        label: 'MOVE LIST',
        headline: 'MOVE LIST',
        desc: 'MASTER SPECIALS, PARRIES, WHIFF PUNISH & ULTI CHAINS',
        stage: 'assets/arenas/stage-7-lalbagh-fort.jpg',
        stageName: 'LALBAGH FORT',
        bust: 'portraits/bagh_shout.webp',
        heroName: 'TIGER PANDEY',
        heroTitle: 'ROYAL BENGAL WARRIOR',
        accent: '#f97316'
    },
    {
        key: 'ranks',
        btnId: 'btnTitleLeaderboard',
        label: 'RECORDS',
        headline: 'LEADERBOARD',
        desc: 'HIGH SCORES, FASTEST K.O.S & DHAKA STREET RANKS',
        stage: 'assets/arenas/stage-8-dhanmondi-32.jpg',
        stageName: 'DHANMONDI 32',
        bust: 'portraits/escobar_shout.webp',
        heroName: 'PLABON ESCOBAR',
        heroTitle: 'SYNDICATE BOSS',
        accent: '#38bdf8'
    },
    {
        key: 'full',
        btnId: 'btnFullscreenTitle',
        label: 'FULLSCREEN',
        headline: 'FULLSCREEN',
        desc: 'LOCK INTO CINEMATIC 16:9 ARCADE CABINET VIEW',
        stage: 'assets/arenas/stage-4-beribadh.jpg',
        stageName: 'BERIBADH',
        bust: 'portraits/borobhai_shout.webp',
        heroName: 'DORBESH BABA',
        heroTitle: 'SHADOW BARON',
        accent: '#cbd5e1'
    },
    {
        key: 'music',
        btnId: 'btnMusicToggleTitle',
        label: 'SOUND',
        headline: 'SOUND & BGM',
        desc: 'TOGGLE HAU MAU KHAU, SELECT, COMBAT BGM & ANNOUNCER',
        stage: 'assets/arenas/stage-6-shahabuddin-park.jpg',
        stageName: 'SHAHABUDDIN PARK',
        bust: 'portraits/jamuna_shout.webp',
        heroName: 'JAMUNA EXPRESS',
        heroTitle: 'KALBOISHAKHI STRIKER',
        accent: '#fb7185'
    }
];

export function initLivingTitleMenu() {
    const section = document.getElementById('screen-title');
    if (!section || document.getElementById('ecHomeStage')) return;

    const root = document.createElement('div');
    root.id = 'ecHomeStage';
    root.className = 'ec-home';
    root.innerHTML = `
        <img class="ec-bg" id="ecHomeBg" alt="" decoding="async">
        <div class="ec-rain" aria-hidden="true"></div>
        <div class="ec-scrim" aria-hidden="true"></div>
        <img class="ec-hero" id="ecHomeHero" alt="" decoding="async">

        <div class="ec-top-row">
            <div class="ec-brand">
                <span class="ec-brand-main">GOLI FIGHTER</span>
                <span class="ec-brand-sub">DHAKA SHOWDOWN · v1.3.0</span>
            </div>
            <div class="ec-record-pill">
                <span class="ec-rec-lbl">BEST</span>
                <strong id="ecHomeScore">000000</strong>
                <span class="ec-rec-sep">·</span>
                <strong id="ecHomeRank">—</strong>
            </div>
        </div>

        <div class="ec-mid-copy">
            <div class="ec-eyebrow"><i id="ecHomeAccentBar"></i><span id="ecHomeStageName"></span></div>
            <h2 class="ec-headline" id="ecHomeHeadline"></h2>
            <p class="ec-desc" id="ecHomeDesc"></p>
        </div>

        <div class="ec-bottom">
            <div class="ec-carousel" id="ecHomeCarousel" role="menu" aria-label="Main Menu"></div>
            <div class="ec-footer">
                <div class="ec-keys">
                    <span><kbd>A</kbd><kbd>D</kbd> MOVE</span>
                    <span><kbd>ENTER</kbd> SELECT</span>
                    <span><kbd>M</kbd> SOUND</span>
                </div>
                <div class="ec-hero-tag">
                    <strong id="ecHomeHeroName"></strong>
                    <span id="ecHomeHeroTitle"></span>
                </div>
            </div>
        </div>
    `;

    section.insertBefore(root, section.firstChild);

    const bgEl = document.getElementById('ecHomeBg');
    const heroEl = document.getElementById('ecHomeHero');
    const barEl = document.getElementById('ecHomeAccentBar');
    const stageEl = document.getElementById('ecHomeStageName');
    const headEl = document.getElementById('ecHomeHeadline');
    const descEl = document.getElementById('ecHomeDesc');
    const heroNameEl = document.getElementById('ecHomeHeroName');
    const heroTitleEl = document.getElementById('ecHomeHeroTitle');
    const scoreEl = document.getElementById('ecHomeScore');
    const rankEl = document.getElementById('ecHomeRank');
    const stripEl = document.getElementById('ecHomeCarousel');

    const cardEls = CARDS.map((card, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ec-card';
        b.dataset.idx = String(idx);
        b.setAttribute('role', 'menuitem');
        b.innerHTML = `
            <img src="${card.stage}" alt="" loading="eager" decoding="async">
            <div class="ec-card-shade"></div>
            <span class="ec-card-label">${card.label}</span>
            ${card.badge ? `<span class="ec-card-badge">${card.badge}</span>` : ''}
        `;
        b.addEventListener('pointerenter', () => select(idx));
        b.addEventListener('focus', () => select(idx));
        b.addEventListener('click', () => {
            select(idx);
            trigger(idx);
        });
        stripEl.appendChild(b);
        return b;
    });

    let active = -1;

    function syncRecords() {
        const s = parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0;
        const r = safeGetStorage('goli_best_street_rank', '') || '—';
        if (scoreEl) scoreEl.textContent = String(s).padStart(6, '0');
        if (rankEl) rankEl.textContent = r;
    }

    function select(idx, immediate = false) {
        const n = ((idx % CARDS.length) + CARDS.length) % CARDS.length;
        if (n === active && !immediate) return;
        active = n;
        const c = CARDS[n];

        cardEls.forEach((el, i) => {
            el.classList.toggle('is-active', i === n);
            el.style.borderColor = i === n ? c.accent : '';
        });

        const swap = () => {
            if (active !== n) return;
            bgEl.src = c.stage;
            heroEl.src = c.bust;
            heroEl.style.filter = `drop-shadow(0 0 34px ${c.accent}66)`;
            barEl.style.background = c.accent;
            stageEl.textContent = c.stageName;
            headEl.textContent = c.headline;
            descEl.textContent = c.desc;
            heroNameEl.textContent = c.heroName;
            heroNameEl.style.color = c.accent;
            heroTitleEl.textContent = c.heroTitle;
            bgEl.classList.remove('is-fading');
            heroEl.classList.remove('is-fading');
        };

        if (immediate || isReducedMotion()) {
            swap();
            return;
        }
        bgEl.classList.add('is-fading');
        heroEl.classList.add('is-fading');
        window.setTimeout(swap, 95);
    }

    function trigger(idx) {
        const c = CARDS[idx];
        const target = c && document.getElementById(c.btnId);
        if (target) target.click();
    }

    window.addEventListener('keydown', (e) => {
        if (!section.classList.contains('active')) return;
        if (document.getElementById('bootSplash')) return;
        if (document.getElementById('gfIntroVideoOverlay')) return;
        if (window.innerWidth < 680) return;
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            e.preventDefault();
            select(active + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            e.preventDefault();
            select(active - 1);
        } else if (e.key === 'Enter' || e.key === ' ') {
            if (document.activeElement && document.activeElement.closest('#ecHomeCarousel')) return;
            e.preventDefault();
            trigger(active);
        } else if (e.key === 'm' || e.key === 'M') {
            e.preventDefault();
            document.getElementById('btnMusicToggleTitle')?.click();
        }
    });

    syncRecords();
    select(0, true);
}
