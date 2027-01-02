/********************************************************************
 * Goli Fighter — Living Mode Select Backdrop (Eclipse Cleaver Style)
 * Adds a full-bleed Dhaka stage backdrop + subtle right-side hero
 * bust behind `#screen-mode`, dynamically swapping on hover/focus of
 * any `.mode-card[data-target-mode]`. Purely additive presentation.
 ********************************************************************/

const MODE_SCENES = {
    ARCADE:     { stage: 'assets/arenas/stage-1-puran-dhaka.jpg',      bust: 'portraits/kader_shout.webp',     accent: '#f42a41' },
    TOURNAMENT: { stage: 'assets/arenas/stage-8-dhanmondi-32.jpg',     bust: 'portraits/escobar_shout.webp',   accent: '#38bdf8' },
    '1P':       { stage: 'assets/arenas/stage-7-lalbagh-fort.jpg',     bust: 'portraits/bagh_shout.webp',      accent: '#f97316' },
    '2P':       { stage: 'assets/arenas/stage-4-beribadh.jpg',         bust: 'portraits/jamuna_shout.webp',    accent: '#fb7185' },
    BONUS:      { stage: 'assets/arenas/stage-2-sadarghat.jpg',        bust: 'portraits/haji_shout.webp',      accent: '#facc15' },
    TRAINING:   { stage: 'assets/arenas/stage-3-tsc.jpg',              bust: 'portraits/game_baba_shout.webp', accent: '#22d3ee' }
};

export function initLivingModeSelect() {
    const screen = document.getElementById('screen-mode');
    if (!screen || document.getElementById('modeLivingLayer')) return;

    const layer = document.createElement('div');
    layer.id = 'modeLivingLayer';
    layer.className = 'mode-living-layer';
    layer.setAttribute('aria-hidden', 'true');

    const bg = document.createElement('img');
    bg.className = 'mode-living-bg';
    bg.alt = '';
    bg.decoding = 'async';

    const scrim = document.createElement('div');
    scrim.className = 'mode-living-scrim';

    const bust = document.createElement('img');
    bust.className = 'mode-living-bust';
    bust.alt = '';
    bust.decoding = 'async';

    layer.appendChild(bg);
    layer.appendChild(scrim);
    layer.appendChild(bust);
    screen.insertBefore(layer, screen.firstChild);

    let currentMode = null;

    function showMode(mode) {
        const scene = MODE_SCENES[mode] || MODE_SCENES.ARCADE;
        if (currentMode === mode) return;
        currentMode = mode;
        bg.style.opacity = '0.22';
        bust.style.opacity = '0';
        bust.style.transform = 'translateX(26px)';
        window.setTimeout(() => {
            if (currentMode !== mode) return;
            bg.src = scene.stage;
            bust.src = scene.bust;
            bust.style.filter = `drop-shadow(0 0 32px ${scene.accent}66)`;
            bg.style.opacity = '';
            bust.style.opacity = '';
            bust.style.transform = '';
        }, 85);
    }

    screen.querySelectorAll('.mode-card[data-target-mode]').forEach((card) => {
        const target = card.getAttribute('data-target-mode');
        const onPick = () => showMode(target);
        card.addEventListener('pointerenter', onPick);
        card.addEventListener('focus', onPick);
    });

    showMode('ARCADE');
}
