/********************************************************************
 * Goli Fighter — Couch Console Host (Big Screen Pairing & Telemetry)
 * Coordinates 4-letter Room Code, QR pairing modal, P1/P2 phone slots,
 * menu remote navigation, ~10Hz telemetry sync, and haptic cues.
 ********************************************************************/

import { createRealtimeChannel } from './realtime-channel.js';
import { renderQrToCanvas } from './qr-canvas.js';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TELEMETRY_INTERVAL_MS = 100;
const SESSION_ROOM_KEY = 'goli_couch_room_v1';

export function generateShortRoomCode(rngFn = Math.random) {
    let out = '';
    for (let i = 0; i < 4; i++) {
        out += ROOM_ALPHABET[Math.floor(rngFn() * ROOM_ALPHABET.length) % ROOM_ALPHABET.length];
    }
    return out;
}

export function buildControllerUrl(roomCode, origin = (typeof window !== 'undefined' && window.location ? window.location.origin : 'https://nostalogic.games')) {
    return `${origin}/goli-fighter/controller/?room=${encodeURIComponent(roomCode)}`;
}

export function createCouchHost({
    session,
    screenFlow,
    inputHub,
    uiHooks = {},
    channelFactory = createRealtimeChannel,
    nowFn = () => Date.now(),
    rngFn = Math.random,
    storage = (typeof window !== 'undefined' ? (() => { try { return window.sessionStorage; } catch { return null; } })() : null),
    onStatusChange = () => {}
} = {}) {
    let roomCode = null;
    let channel = null;
    let wsStatus = 'idle';
    let lastTelemetryAt = 0;
    const slots = { 1: null, 2: null }; // { clientToken, connectedAt, lastSeenAt, rttMs }
    let modalMounted = false;
    let modalOpen = false;

    function findSlotByToken(token) {
        if (!token) return 0;
        if (slots[1] && slots[1].clientToken === token) return 1;
        if (slots[2] && slots[2].clientToken === token) return 2;
        return 0;
    }

    function makeFighterTelemetry(f) {
        if (!f) return null;
        const cd = Math.max(0, f.specialCooldown || 0);
        const maxCd = Math.max(1, f.specialCooldownMax || 132);
        return {
            name: (f.char && f.char.name) || 'FIGHTER',
            hp: Math.max(0, Math.round(f.hp || 0)),
            maxHp: Math.max(1, Math.round(f.maxHp || 100)),
            josh: Math.max(0, Math.min(100, Math.round(f.josh || 0))),
            cdPct: cd > 0 ? Math.round((cd / maxCd) * 100) : 0,
            roundsWon: f.roundsWon | 0,
            canUlti: (f.josh || 0) >= 99
        };
    }

    function buildTelemetry() {
        const flowState = screenFlow && typeof screenFlow.getState === 'function' ? screenFlow.getState() : { currentScreen: 'title' };
        return {
            roomCode,
            screen: flowState.currentScreen || 'title',
            selectStep: flowState.selectStep || 'fighters',
            matchState: session ? session.matchState : 'SELECT',
            mode: session ? session.gameMode : 'ARCADE',
            clock: session ? session.roundTimeLeft : 60,
            isBonusStage: !!(session && session.isBonusStage),
            p1: session ? makeFighterTelemetry(session.p1) : null,
            p2: session ? makeFighterTelemetry(session.p2) : null
        };
    }

    function sendTelemetry(force = false, nowMs = nowFn()) {
        if (!channel || wsStatus !== 'joined') return false;
        if (!slots[1] && !slots[2]) return false;
        if (!force && (nowMs - lastTelemetryAt) < TELEMETRY_INTERVAL_MS) return false;
        lastTelemetryAt = nowMs;
        return channel.sendBroadcast('telemetry', buildTelemetry());
    }

    function emitHaptic(slot, pattern = 'hit') {
        if (!channel || wsStatus !== 'joined') return false;
        if (!slots[slot]) return false;
        return channel.sendBroadcast('haptic', { slot, pattern });
    }

    function sendSlotAck(clientToken, slot, accepted, reason = null) {
        if (!channel) return;
        const tel = buildTelemetry();
        channel.sendBroadcast('slot_ack', {
            clientToken,
            slot,
            accepted,
            reason,
            roomCode,
            screen: tel.screen,
            matchState: tel.matchState,
            mode: tel.mode
        });
    }

    function handleIncoming(eventName, payload) {
        const data = payload && typeof payload === 'object' ? payload : {};
        const nowMs = nowFn();

        if (eventName === 'join') {
            const token = String(data.clientToken || '').trim();
            if (!token) return;
            let assigned = findSlotByToken(token);
            if (!assigned) {
                const pref = data.preferSlot === 2 ? 2 : 1;
                const other = pref === 1 ? 2 : 1;
                if (!slots[pref]) assigned = pref;
                else if (!slots[other]) assigned = other;
            }
            if (!assigned) {
                sendSlotAck(token, 0, false, 'room_full');
                return;
            }
            const existing = slots[assigned];
            slots[assigned] = {
                clientToken: token,
                connectedAt: existing ? existing.connectedAt : nowMs,
                lastSeenAt: nowMs,
                rttMs: existing ? existing.rttMs : null
            };
            inputHub.markPhoneSeen(assigned, nowMs);
            sendSlotAck(token, assigned, true, null);
            sendTelemetry(true, nowMs);
            syncDomUI(nowMs);
            onStatusChange(getState(nowMs));
            return;
        }

        if (eventName === 'switch_slot') {
            const token = String(data.clientToken || '').trim();
            const curSlot = findSlotByToken(token);
            const target = data.targetSlot === 2 ? 2 : 1;
            if (!curSlot || curSlot === target) return;
            if (slots[target]) {
                // Swap both occupied slots seamlessly
                const other = slots[target];
                slots[target] = slots[curSlot];
                slots[curSlot] = other;
                sendSlotAck(other.clientToken, curSlot, true, null);
            } else {
                slots[target] = slots[curSlot];
                slots[curSlot] = null;
                inputHub.clearPhone(curSlot);
            }
            inputHub.markPhoneSeen(target, nowMs);
            sendSlotAck(token, target, true, null);
            sendTelemetry(true, nowMs);
            syncDomUI(nowMs);
            onStatusChange(getState(nowMs));
            return;
        }

        if (eventName === 'leave') {
            const token = String(data.clientToken || '').trim();
            const curSlot = findSlotByToken(token);
            if (!curSlot) return;
            slots[curSlot] = null;
            inputHub.clearPhone(curSlot);
            syncDomUI(nowMs);
            onStatusChange(getState(nowMs));
            return;
        }

        if (eventName === 'ping') {
            const token = String(data.clientToken || '').trim();
            const curSlot = findSlotByToken(token);
            if (curSlot) {
                slots[curSlot].lastSeenAt = nowMs;
                inputHub.markPhoneSeen(curSlot, nowMs);
                if (typeof data.rttMs === 'number' && Number.isFinite(data.rttMs)) {
                    slots[curSlot].rttMs = Math.max(0, Math.round(data.rttMs));
                }
            }
            if (channel) {
                channel.sendBroadcast('pong', { clientToken: token, ts: data.ts });
            }
            return;
        }

        // Authenticated slot messages below
        const slot = data.slot === 2 ? 2 : 1;
        const owner = slots[slot];
        if (!owner || !data.clientToken || owner.clientToken !== data.clientToken) return;
        owner.lastSeenAt = nowMs;

        if (eventName === 'input_dir') {
            inputHub.setPhoneDir(slot, data.mask, nowMs);
            return;
        }

        if (eventName === 'input_action') {
            inputHub.markPhoneSeen(slot, nowMs);
            const action = String(data.action || '');
            if (!action || !session) return;
            if (session.matchState === 'VS_INTRO') {
                session.finishVsIntro();
                sendTelemetry(true, nowMs);
                return;
            }
            if (action === 'special' && data.dirMask != null) {
                const mask = Number(data.dirMask) || 0;
                const fighter = slot === 2 ? session.p2 : session.p1;
                const facing = fighter ? fighter.facing : (slot === 2 ? -1 : 1);
                const holdingFwd = (facing === 1 && !!(mask & 2)) || (facing === -1 && !!(mask & 1));
                if (holdingFwd) {
                    session.dispatchAction(slot, 'dir_special_fwd');
                    return;
                }
                if (mask & 8) {
                    session.dispatchAction(slot, 'dir_special_down');
                    return;
                }
            }
            session.dispatchAction(slot, action);
            return;
        }

        if (eventName === 'menu_nav') {
            inputHub.markPhoneSeen(slot, nowMs);
            if (typeof uiHooks.handleMenuNav === 'function') {
                uiHooks.handleMenuNav(String(data.cmd || ''), slot);
                sendTelemetry(true, nowMs);
            }
        }
    }

    function openRoom(explicitCode = null) {
        let nextCode = explicitCode ? String(explicitCode).trim().toUpperCase().slice(0, 4) : null;
        if (!nextCode || nextCode.length !== 4) {
            if (!explicitCode && storage) {
                try {
                    const saved = storage.getItem(SESSION_ROOM_KEY);
                    if (saved && saved.length === 4) nextCode = saved;
                } catch {}
            }
        }
        if (!nextCode || nextCode.length !== 4) nextCode = generateShortRoomCode(rngFn);

        if (channel && roomCode === nextCode) {
            renderModalQr();
            syncDomUI(nowFn());
            return roomCode;
        }

        if (channel) {
            channel.close();
            channel = null;
        }
        slots[1] = null;
        slots[2] = null;
        inputHub.clearPhone(1);
        inputHub.clearPhone(2);
        roomCode = nextCode;
        if (storage) {
            try { storage.setItem(SESSION_ROOM_KEY, roomCode); } catch {}
        }

        channel = channelFactory({
            topic: `realtime:goli-pad-${roomCode}`,
            onEvent: handleIncoming,
            onStatus: (st) => {
                wsStatus = st;
                syncDomUI(nowFn());
                onStatusChange(getState(nowFn()));
            }
        });
        channel.connect();
        renderModalQr();
        syncDomUI(nowFn());
        return roomCode;
    }

    function renderModalQr() {
        if (typeof document === 'undefined' || !roomCode) return;
        const url = buildControllerUrl(roomCode);
        const codeEl = document.getElementById('couchRoomCode');
        if (codeEl) codeEl.textContent = roomCode.split('').join(' ');
        const urlEl = document.getElementById('couchJoinUrl');
        if (urlEl) urlEl.textContent = url;
        const qrCanvas = document.getElementById('couchQrCanvas');
        if (qrCanvas) {
            try {
                renderQrToCanvas(qrCanvas, url, { size: 224, margin: 3, dark: '#0f172a', light: '#ffffff' });
            } catch {}
        }
    }

    function syncDomUI(nowMs = nowFn()) {
        if (typeof document === 'undefined') return;
        const s1 = inputHub.getPhoneState(1, nowMs);
        const s2 = inputHub.getPhoneState(2, nowMs);
        const pill = document.getElementById('couchStatusPill');
        if (pill) {
            const active = !!roomCode;
            pill.hidden = !active;
            if (active) {
                const label = (s, n) => (s === 'connected' ? `P${n} ●` : s === 'reconnecting' ? `P${n} …` : `P${n} ○`);
                pill.textContent = `📱 ${roomCode} · ${label(s1, 1)} · ${label(s2, 2)}`;
                pill.setAttribute('data-p1', s1);
                pill.setAttribute('data-p2', s2);
            }
        }
        const updateCard = (id, state, info, num) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.setAttribute('data-state', state);
            const badge = el.querySelector('.couch-slot-status');
            if (badge) {
                if (state === 'connected') {
                    badge.textContent = info && info.rttMs != null ? `READY · ${info.rttMs}ms` : 'CONNECTED';
                } else if (state === 'reconnecting') {
                    badge.textContent = 'RECONNECTING…';
                } else {
                    badge.textContent = `SCAN FOR P${num}`;
                }
            }
        };
        updateCard('couchSlot1', s1, slots[1], 1);
        updateCard('couchSlot2', s2, slots[2], 2);

        const netEl = document.getElementById('couchNetStatus');
        if (netEl) {
            netEl.textContent = wsStatus === 'joined'
                ? 'LIVE · READY FOR PHONES'
                : wsStatus === 'connecting'
                ? 'CONNECTING…'
                : wsStatus === 'reconnecting'
                ? 'RECONNECTING…'
                : 'OFFLINE';
            netEl.setAttribute('data-ws', wsStatus);
        }
    }

    function openModal() {
        if (typeof document === 'undefined') return;
        openRoom();
        const modal = document.getElementById('couchPairModal');
        if (modal) {
            modal.classList.remove('hidden');
            modalOpen = true;
            renderModalQr();
            syncDomUI(nowFn());
        }
    }

    function closeModal() {
        if (typeof document === 'undefined') return;
        const modal = document.getElementById('couchPairModal');
        if (modal) {
            modal.classList.add('hidden');
            modalOpen = false;
        }
    }

    function mountModal() {
        if (typeof document === 'undefined' || modalMounted) return;
        modalMounted = true;
        const bind = (id, fn) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', fn);
        };
        bind('btnConnectPhoneTitle', openModal);
        bind('btnConnectPhoneMode', openModal);
        bind('couchStatusPill', openModal);
        bind('btnCouchClose', closeModal);
        bind('btnCouchNewRoom', () => {
            openRoom(generateShortRoomCode(rngFn));
        });
        bind('btnCouchCopy', () => {
            if (!roomCode) return;
            const url = buildControllerUrl(roomCode);
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(url).catch(() => {});
                }
            } catch {}
            const btn = document.getElementById('btnCouchCopy');
            if (btn) {
                btn.textContent = 'COPIED!';
                setTimeout(() => { btn.textContent = 'COPY LINK'; }, 1400);
            }
        });
        // Close on backdrop click
        const modal = document.getElementById('couchPairModal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModal();
            });
        }
    }

    function tick(nowMs = nowFn()) {
        if (!roomCode) return;
        sendTelemetry(false, nowMs);
        syncDomUI(nowMs);
    }

    function getState(nowMs = nowFn()) {
        return {
            roomCode,
            wsStatus,
            modalOpen,
            p1: inputHub.getPhoneState(1, nowMs),
            p2: inputHub.getPhoneState(2, nowMs)
        };
    }

    function close() {
        if (channel) {
            channel.close();
            channel = null;
        }
        slots[1] = null;
        slots[2] = null;
        inputHub.clearPhone(1);
        inputHub.clearPhone(2);
    }

    return {
        openRoom,
        openModal,
        closeModal,
        mountModal,
        tick,
        sendTelemetry,
        emitHaptic,
        handleIncoming,
        getState,
        close
    };
}
