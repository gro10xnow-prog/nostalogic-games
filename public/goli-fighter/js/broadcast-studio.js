/********************************************************************
 * Goli Fighter — Phase B Creator & Tournament Broadcast Suite
 * Pure state store (Node-testable) + DOM Broadcast Control Deck:
 * 1-click Stream Mode, FT2/FT3 Series Scoreboard, Event/Sponsor
 * badges, Webcam Corner Safe-Zone, OBS Cam Guide & OBS URL builder.
 ********************************************************************/

export const STORAGE_KEY = 'goli_broadcast_v1';

export const EVENT_PRESETS = Object.freeze({
    dhaka: Object.freeze({ label: 'DHAKA SHOWDOWN', bg: '#006a4e', border: '#fbbf24', text: '#fde047' }),
    bkash: Object.freeze({ label: 'bKash SHOWDOWN', bg: '#d12053', border: '#fde047', text: '#ffffff' }),
    inception: Object.freeze({ label: 'INCEPTION ESPORTS', bg: '#0284c7', border: '#38bdf8', text: '#f0f9ff' }),
    custom: Object.freeze({ label: 'LIVE STREAM', bg: '#334155', border: '#f59e0b', text: '#fde68a' })
});

const VALID_CAM_CORNERS = new Set(['off', 'bl', 'br', 'tr']);
const VALID_SERIES = new Set([0, 2, 3]);

function sanitizePreset(raw) {
    const k = String(raw || '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(EVENT_PRESETS, k) ? k : 'dhaka';
}

function sanitizeCam(raw) {
    const k = String(raw || '').trim().toLowerCase();
    return VALID_CAM_CORNERS.has(k) ? k : 'off';
}

function sanitizeSeries(raw) {
    const n = parseInt(raw, 10);
    return VALID_SERIES.has(n) ? n : 0;
}

function sanitizeTag(raw, maxLen = 22) {
    return String(raw || '').trim().slice(0, maxLen);
}

export function createBroadcastStore({ search = '', storage = null, onChange = () => {} } = {}) {
    const state = {
        streamMode: false,
        p1Tag: '',
        p2Tag: '',
        seriesTarget: 0,
        p1Wins: 0,
        p2Wins: 0,
        eventPreset: 'dhaka',
        eventLabel: EVENT_PRESETS.dhaka.label,
        camCorner: 'off',
        showCamGuide: false,
        hideGuide: false
    };

    // 1) Restore persisted localStorage settings
    if (storage && typeof storage.getItem === 'function') {
        try {
            const raw = storage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    // Never auto-hijack normal visits into OBS Stream Mode from localStorage;
                    // ?stream=1 URL param or explicit user toggle activates Stream Mode.
                    const { streamMode: _ignoredStream, showCamGuide: _ignoredGuide, ...safePrefs } = parsed;
                    applyPatchInternal(safePrefs);
                }
            }
        } catch {}
    }

    // 2) Overlay OBS URL query parameters (always take precedence)
    if (search) {
        try {
            const params = new URLSearchParams(search);
            const patch = {};
            if (params.has('stream')) patch.streamMode = params.get('stream') === '1';
            if (params.has('p1name')) patch.p1Tag = params.get('p1name');
            if (params.has('p2name')) patch.p2Tag = params.get('p2name');
            if (params.has('ft')) patch.seriesTarget = params.get('ft');
            if (params.has('preset')) patch.eventPreset = params.get('preset');
            if (params.has('event')) patch.eventLabel = params.get('event');
            if (params.has('cam')) patch.camCorner = params.get('cam');
            if (params.has('camguide')) patch.showCamGuide = params.get('camguide') === '1';
            else if (params.has('stream')) patch.showCamGuide = false;
            if (params.has('guide')) patch.hideGuide = params.get('guide') === '0';
            if (Object.keys(patch).length > 0) applyPatchInternal(patch);
        } catch {}
    }

    function applyPatchInternal(patch) {
        if (!patch || typeof patch !== 'object') return;
        if ('streamMode' in patch) state.streamMode = !!patch.streamMode;
        if ('p1Tag' in patch) state.p1Tag = sanitizeTag(patch.p1Tag, 22);
        if ('p2Tag' in patch) state.p2Tag = sanitizeTag(patch.p2Tag, 22);
        if ('seriesTarget' in patch) state.seriesTarget = sanitizeSeries(patch.seriesTarget);
        if ('p1Wins' in patch) state.p1Wins = Math.max(0, Math.min(99, Math.floor(Number(patch.p1Wins) || 0)));
        if ('p2Wins' in patch) state.p2Wins = Math.max(0, Math.min(99, Math.floor(Number(patch.p2Wins) || 0)));
        if ('eventPreset' in patch) {
            const nextPreset = sanitizePreset(patch.eventPreset);
            state.eventPreset = nextPreset;
            if (!('eventLabel' in patch)) {
                state.eventLabel = EVENT_PRESETS[nextPreset].label;
            }
        }
        if ('eventLabel' in patch) {
            const lbl = sanitizeTag(patch.eventLabel, 28);
            state.eventLabel = lbl || EVENT_PRESETS[state.eventPreset].label;
        }
        if ('camCorner' in patch) state.camCorner = sanitizeCam(patch.camCorner);
        if ('showCamGuide' in patch) state.showCamGuide = !!patch.showCamGuide;
        if ('hideGuide' in patch) state.hideGuide = !!patch.hideGuide;
    }

    function persist() {
        if (storage && typeof storage.setItem === 'function') {
            try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
        }
    }

    function notify() {
        try { onChange(getState()); } catch {}
    }

    function getState() {
        return { ...state };
    }

    function update(patch) {
        applyPatchInternal(patch);
        persist();
        notify();
        return getState();
    }

    function getSeriesChampion() {
        if (state.seriesTarget <= 0) return null;
        if (state.p1Wins >= state.seriesTarget) return 1;
        if (state.p2Wins >= state.seriesTarget) return 2;
        return null;
    }

    function recordMatchResult({ p1Won, p2Won } = {}) {
        if (state.seriesTarget <= 0) {
            return { p1Wins: state.p1Wins, p2Wins: state.p2Wins, champion: null };
        }
        if (p1Won) state.p1Wins = Math.min(99, state.p1Wins + 1);
        else if (p2Won) state.p2Wins = Math.min(99, state.p2Wins + 1);
        persist();
        notify();
        return { p1Wins: state.p1Wins, p2Wins: state.p2Wins, champion: getSeriesChampion() };
    }

    function adjustWins(slot, delta) {
        const d = Math.trunc(Number(delta) || 0);
        if (slot === 2) state.p2Wins = Math.max(0, Math.min(99, state.p2Wins + d));
        else state.p1Wins = Math.max(0, Math.min(99, state.p1Wins + d));
        persist();
        notify();
        return getState();
    }

    function resetSeries() {
        state.p1Wins = 0;
        state.p2Wins = 0;
        persist();
        notify();
        return getState();
    }

    function buildObsUrl(
        origin = (typeof window !== 'undefined' && window.location ? window.location.origin : 'https://nostalogic.games'),
        pathname = '/goli-fighter/'
    ) {
        const params = new URLSearchParams();
        params.set('stream', '1');
        if (state.p1Tag) params.set('p1name', state.p1Tag);
        if (state.p2Tag) params.set('p2name', state.p2Tag);
        if (state.seriesTarget > 0) params.set('ft', String(state.seriesTarget));
        if (state.eventPreset !== 'dhaka') params.set('preset', state.eventPreset);
        if (state.eventLabel && state.eventLabel !== EVENT_PRESETS[state.eventPreset].label) {
            params.set('event', state.eventLabel);
        }
        if (state.camCorner !== 'off') params.set('cam', state.camCorner);
        if (state.showCamGuide) params.set('camguide', '1');
        if (state.hideGuide) params.set('guide', '0');
        return `${origin}${pathname}?${params.toString()}`;
    }

    return {
        getState,
        update,
        recordMatchResult,
        adjustWins,
        resetSeries,
        getSeriesChampion,
        buildObsUrl
    };
}

export function mountBroadcastStudio({ session, store }) {
    if (typeof document === 'undefined' || !store) {
        return { syncUI: () => {}, openModal: () => {}, closeModal: () => {} };
    }

    const els = {
        modal: document.getElementById('broadcastModal'),
        hud: document.getElementById('broadcastHud'),
        hudEvent: document.getElementById('bcHudEvent'),
        hudP1Name: document.getElementById('bcHudP1Name'),
        hudP1Wins: document.getElementById('bcHudP1Wins'),
        hudFt: document.getElementById('bcHudFt'),
        hudP2Wins: document.getElementById('bcHudP2Wins'),
        hudP2Name: document.getElementById('bcHudP2Name'),
        hudChamp: document.getElementById('bcHudChamp'),
        camGuide: document.getElementById('obsCamGuide'),
        camGuideLabel: document.getElementById('obsCamGuideLabel'),
        togglePill: document.getElementById('broadcastTogglePill'),
        chkStream: document.getElementById('bcStreamMode'),
        inEvent: document.getElementById('bcEventLabel'),
        inP1: document.getElementById('bcP1Tag'),
        inP2: document.getElementById('bcP2Tag'),
        chkCamGuide: document.getElementById('bcCamGuide'),
        chkHideGuide: document.getElementById('bcHideGuide'),
        scoreReadout: document.getElementById('bcModalScore'),
        btnCopyObs: document.getElementById('btnCopyObsUrl')
    };

    function syncUI() {
        const st = store.getState();
        const preset = EVENT_PRESETS[st.eventPreset] || EVENT_PRESETS.dhaka;
        const champ = store.getSeriesChampion();

        document.body.classList.toggle('gf-stream-mode', st.streamMode);
        document.body.classList.toggle('gf-hide-nadia', st.hideGuide);
        document.body.setAttribute('data-cam-corner', st.camCorner);
        const activeScreen = document.body.getAttribute('data-screen') || 'title';
        const inFightOrSelect = activeScreen === 'fight' || activeScreen === 'select';

        // Show esports scoreboard bar only on fight/select screens when Stream Mode or FT2/FT3 is active
        const showHud = (st.streamMode || st.seriesTarget > 0) && inFightOrSelect;
        document.body.classList.toggle('gf-has-bc-hud', showHud);
        if (els.hud) {
            els.hud.hidden = !showHud;
            if (showHud) {
                const p1Fallback = (session && session.p1 && session.p1.char && session.p1.char.name) || 'P1';
                const p2Fallback = (session && session.p2 && session.p2.char && session.p2.char.name) || 'P2';
                const p1Label = (st.p1Tag || p1Fallback).toUpperCase();
                const p2Label = (st.p2Tag || p2Fallback).toUpperCase();
                if (els.hudEvent) {
                    els.hudEvent.textContent = st.eventLabel;
                    els.hudEvent.style.background = preset.bg;
                    els.hudEvent.style.borderColor = preset.border;
                    els.hudEvent.style.color = preset.text;
                }
                if (els.hudP1Name) els.hudP1Name.textContent = p1Label;
                if (els.hudP2Name) els.hudP2Name.textContent = p2Label;
                if (els.hudP1Wins) els.hudP1Wins.textContent = String(st.p1Wins);
                if (els.hudP2Wins) els.hudP2Wins.textContent = String(st.p2Wins);
                if (els.hudFt) els.hudFt.textContent = st.seriesTarget > 0 ? `FT${st.seriesTarget}` : 'LIVE';
                if (els.hudChamp) {
                    if (champ) {
                        els.hudChamp.hidden = false;
                        els.hudChamp.textContent = `🏆 ${champ === 1 ? p1Label : p2Label} WINS SERIES!`;
                    } else {
                        els.hudChamp.hidden = true;
                    }
                }
            }
        }

        // Hover-only toggle pill: only visible when Stream/Series is active AND not covering Move List
        if (els.togglePill) {
            const anyStreamActive = st.streamMode || st.seriesTarget > 0;
            els.togglePill.hidden = !anyStreamActive || activeScreen === 'moves';
        }

        // Optional 16:9 OBS Webcam alignment guide
        if (els.camGuide) {
            const showGuideBox = st.camCorner !== 'off' && st.showCamGuide;
            els.camGuide.hidden = !showGuideBox;
            els.camGuide.setAttribute('data-corner', st.camCorner);
            if (els.camGuideLabel) {
                const cornerName = st.camCorner === 'bl' ? 'BOTTOM LEFT' : st.camCorner === 'br' ? 'BOTTOM RIGHT' : 'TOP RIGHT';
                els.camGuideLabel.textContent = `CAM SAFE-ZONE · ${cornerName} (16:9)`;
            }
        }

        // Sync form controls inside modal
        if (els.chkStream) els.chkStream.checked = st.streamMode;
        if (els.inEvent && document.activeElement !== els.inEvent) els.inEvent.value = st.eventLabel;
        if (els.inP1 && document.activeElement !== els.inP1) els.inP1.value = st.p1Tag;
        if (els.inP2 && document.activeElement !== els.inP2) els.inP2.value = st.p2Tag;
        if (els.chkCamGuide) els.chkCamGuide.checked = st.showCamGuide;
        if (els.chkHideGuide) els.chkHideGuide.checked = st.hideGuide;
        if (els.scoreReadout) els.scoreReadout.textContent = `${st.p1Wins} — ${st.p2Wins}`;

        document.querySelectorAll('[data-bc-preset]').forEach((btn) => {
            btn.classList.toggle('is-active', btn.getAttribute('data-bc-preset') === st.eventPreset);
        });
        document.querySelectorAll('[data-bc-ft]').forEach((btn) => {
            btn.classList.toggle('is-active', Number(btn.getAttribute('data-bc-ft')) === st.seriesTarget);
        });
        document.querySelectorAll('[data-bc-cam]').forEach((btn) => {
            btn.classList.toggle('is-active', btn.getAttribute('data-bc-cam') === st.camCorner);
        });
    }

    function openModal() {
        if (!els.modal) return;
        syncUI();
        els.modal.classList.remove('hidden');
    }

    function closeModal() {
        if (!els.modal) return;
        els.modal.classList.add('hidden');
    }

    const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
    };

    bindClick('btnBroadcastTitle', openModal);
    bindClick('btnBroadcastMode', openModal);
    bindClick('broadcastTogglePill', openModal);
    bindClick('btnBroadcastClose', closeModal);
    bindClick('bcP1Plus', () => { store.adjustWins(1, 1); syncUI(); });
    bindClick('bcP1Minus', () => { store.adjustWins(1, -1); syncUI(); });
    bindClick('bcP2Plus', () => { store.adjustWins(2, 1); syncUI(); });
    bindClick('bcP2Minus', () => { store.adjustWins(2, -1); syncUI(); });
    bindClick('bcResetSeries', () => { store.resetSeries(); syncUI(); });

    if (els.modal) {
        els.modal.addEventListener('click', (e) => {
            if (e.target === els.modal) closeModal();
        });
    }
    if (els.chkStream) {
        els.chkStream.addEventListener('change', () => { store.update({ streamMode: els.chkStream.checked }); syncUI(); });
    }
    if (els.chkCamGuide) {
        els.chkCamGuide.addEventListener('change', () => { store.update({ showCamGuide: els.chkCamGuide.checked }); syncUI(); });
    }
    if (els.chkHideGuide) {
        els.chkHideGuide.addEventListener('change', () => { store.update({ hideGuide: els.chkHideGuide.checked }); syncUI(); });
    }
    if (els.inEvent) {
        els.inEvent.addEventListener('input', () => { store.update({ eventLabel: els.inEvent.value }); syncUI(); });
    }
    if (els.inP1) {
        els.inP1.addEventListener('input', () => { store.update({ p1Tag: els.inP1.value }); syncUI(); });
    }
    if (els.inP2) {
        els.inP2.addEventListener('input', () => { store.update({ p2Tag: els.inP2.value }); syncUI(); });
    }

    document.querySelectorAll('[data-bc-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const k = btn.getAttribute('data-bc-preset');
            store.update({ eventPreset: k, eventLabel: EVENT_PRESETS[k].label });
            syncUI();
        });
    });
    document.querySelectorAll('[data-bc-ft]').forEach((btn) => {
        btn.addEventListener('click', () => {
            store.update({ seriesTarget: Number(btn.getAttribute('data-bc-ft')) });
            syncUI();
        });
    });
    document.querySelectorAll('[data-bc-cam]').forEach((btn) => {
        btn.addEventListener('click', () => {
            store.update({ camCorner: btn.getAttribute('data-bc-cam') });
            syncUI();
        });
    });

    if (els.btnCopyObs) {
        els.btnCopyObs.addEventListener('click', () => {
            const url = store.buildObsUrl();
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(url).catch(() => {});
                }
            } catch {}
            els.btnCopyObs.textContent = 'OBS URL COPIED!';
            setTimeout(() => { els.btnCopyObs.textContent = 'COPY OBS URL'; }, 1600);
        });
    }

    // F9 toggles Broadcast Deck cleanly (ignores text inputs)
    window.addEventListener('keydown', (e) => {
        if (e.code === 'F9') {
            const ae = document.activeElement;
            if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
            e.preventDefault();
            if (els.modal && !els.modal.classList.contains('hidden')) closeModal();
            else openModal();
        }
    });

    syncUI();
    return { syncUI, openModal, closeModal };
}
