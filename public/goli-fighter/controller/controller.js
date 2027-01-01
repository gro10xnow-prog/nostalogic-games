/********************************************************************
 * Goli Fighter — Mobile Phone Controller Client (/goli-fighter/controller/)
 * Auto-switches between Menu Remote and Forced-Landscape Fightstick,
 * with multi-touch 8-way D-pad, double-tap dash, Wake Lock & haptics.
 ********************************************************************/

import { createRealtimeChannel } from '../js/realtime-channel.js';

const DIR_LEFT = 1;
const DIR_RIGHT = 2;
const DIR_UP = 4;
const DIR_DOWN = 8;

const TOKEN_KEY = 'goli_pad_client_token_v1';
const ROOM_KEY = 'goli_pad_room_v1';
const HAPTIC_PATTERNS = {
    hit: [24],
    heavy: [48, 18, 48],
    parry: [30, 15, 65],
    reflect: [35, 15, 80],
    burst: [60, 20, 40],
    ko: [90, 40, 90, 40, 140]
};

function getOrCreateToken() {
    try {
        let tok = sessionStorage.getItem(TOKEN_KEY);
        if (!tok) {
            tok = 'gp_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
            sessionStorage.setItem(TOKEN_KEY, tok);
        }
        return tok;
    } catch {
        return 'gp_' + Math.random().toString(36).slice(2, 10);
    }
}

const clientToken = getOrCreateToken();
let roomCode = '';
let assignedSlot = 0;
let channel = null;
let wakeLock = null;
let curDirMask = 0;
let dirHeartbeatTimer = null;
let pingTimer = null;
let lastRttMs = null;
let lastLeftTap = 0;
let lastRightTap = 0;

const els = {
    body: document.body,
    inputCode: document.getElementById('inputRoomCode'),
    btnJoin: document.getElementById('btnJoinRoom'),
    joinStatus: document.getElementById('joinStatus'),
    menuSlotBadge: document.getElementById('menuSlotBadge'),
    menuRoomPill: document.getElementById('menuRoomPill'),
    menuRtt: document.getElementById('menuRtt'),
    menuScreenLabel: document.getElementById('menuScreenLabel'),
    btnSwapSlot: document.getElementById('btnSwapSlot'),
    fightSlotBadge: document.getElementById('fightSlotBadge'),
    fightFighterName: document.getElementById('fightFighterName'),
    fightHpNum: document.getElementById('fightHpNum'),
    fightHpFill: document.getElementById('fightHpFill'),
    fightJoshFill: document.getElementById('fightJoshFill'),
    fightRtt: document.getElementById('fightRtt'),
    btnFightMenu: document.getElementById('btnFightMenu'),
    dpad: document.getElementById('padDpad'),
    thumb: document.getElementById('padThumb'),
    btnSpecial: document.getElementById('btnPadSpecial'),
    btnUlti: document.getElementById('btnPadUlti')
};

function setView(view) {
    els.body.setAttribute('data-view', view);
}

function vibrate(patternName) {
    try {
        if (typeof navigator !== 'undefined' && navigator.vibrate && HAPTIC_PATTERNS[patternName]) {
            navigator.vibrate(HAPTIC_PATTERNS[patternName]);
        }
    } catch {}
}

async function requestWakeLock() {
    try {
        if (navigator.wakeLock && !wakeLock && document.visibilityState === 'visible') {
            wakeLock = await navigator.wakeLock.request('screen');
            wakeLock.addEventListener('release', () => { wakeLock = null; });
        }
    } catch {}
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && roomCode) {
        requestWakeLock();
        if (channel && channel.getStatus() === 'joined') {
            channel.sendBroadcast('join', { clientToken, preferSlot: assignedSlot || 1 });
        }
    }
});

function updateSlotBadges(slot) {
    const label = slot === 2 ? 'P2' : 'P1';
    const cls = `slot-badge ${slot === 2 ? 'is-p2' : 'is-p1'}`;
    if (els.menuSlotBadge) { els.menuSlotBadge.textContent = label; els.menuSlotBadge.className = cls; }
    if (els.fightSlotBadge) { els.fightSlotBadge.textContent = label; els.fightSlotBadge.className = cls; }
}

function applyTelemetry(tel) {
    if (!tel || !assignedSlot) return;
    if (els.menuRoomPill) els.menuRoomPill.textContent = `ROOM ${tel.roomCode || roomCode}`;
    const isFighting = tel.screen === 'fight' && !['MATCH_OVER', 'CONTINUE', 'ARCADE_ENDING', 'SELECT'].includes(tel.matchState);
    setView(isFighting ? 'fight' : 'menu');

    if (els.menuScreenLabel) {
        const map = {
            title: 'TITLE SCREEN — PRESS CONFIRM',
            mode: `SELECT MODE · ${tel.mode || ''}`,
            select: tel.selectStep === 'stage' ? 'ARENA SELECT' : 'FIGHTER SELECT',
            fight: tel.matchState === 'CONTINUE' ? 'CONTINUE?' : 'MATCH RESULT'
        };
        els.menuScreenLabel.textContent = map[tel.screen] || 'BIG SCREEN REMOTE';
    }

    const f = assignedSlot === 2 ? tel.p2 : tel.p1;
    if (f) {
        if (els.fightFighterName) els.fightFighterName.textContent = String(f.name || 'FIGHTER').toUpperCase();
        if (els.fightHpNum) els.fightHpNum.textContent = `${f.hp}/${f.maxHp}`;
        if (els.fightHpFill) els.fightHpFill.style.width = `${Math.max(0, Math.min(100, (f.hp / Math.max(1, f.maxHp)) * 100))}%`;
        if (els.fightJoshFill) els.fightJoshFill.style.width = `${Math.max(0, Math.min(100, f.josh))}%`;
        if (els.btnSpecial) {
            const cooling = (f.cdPct || 0) > 0;
            els.btnSpecial.classList.toggle('is-cooldown', cooling);
            els.btnSpecial.style.setProperty('--cd-pct', `${f.cdPct || 0}%`);
        }
        if (els.btnUlti) {
            els.btnUlti.classList.toggle('is-ready', !!f.canUlti);
        }
    }
}

function sendDir(force = false) {
    if (!channel || !assignedSlot) return;
    if (!force && curDirMask === 0) return;
    channel.sendBroadcast('input_dir', {
        slot: assignedSlot,
        clientToken,
        mask: curDirMask,
        ts: Date.now()
    });
}

function startTimers() {
    if (dirHeartbeatTimer) clearInterval(dirHeartbeatTimer);
    if (pingTimer) clearInterval(pingTimer);
    // 200ms keepalive while holding a direction keeps host's 500ms dead-man switch alive
    dirHeartbeatTimer = setInterval(() => {
        if (curDirMask !== 0) sendDir(true);
    }, 200);
    pingTimer = setInterval(() => {
        if (channel && channel.getStatus() === 'joined' && assignedSlot) {
            channel.sendBroadcast('ping', { clientToken, ts: Date.now(), rttMs: lastRttMs });
        }
    }, 1000);
}

function connectToRoom(code) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (clean.length !== 4) {
        if (els.joinStatus) els.joinStatus.textContent = 'Enter all 4 characters of the Room Code.';
        return;
    }
    roomCode = clean;
    try { sessionStorage.setItem(ROOM_KEY, roomCode); } catch {}
    if (els.inputCode) els.inputCode.value = roomCode;
    if (els.joinStatus) els.joinStatus.textContent = `Connecting to room ${roomCode}…`;

    if (channel) channel.close();
    channel = createRealtimeChannel({
        topic: `realtime:goli-pad-${roomCode}`,
        onStatus: (st) => {
            if (st === 'joined') {
                if (els.joinStatus) els.joinStatus.textContent = `Joined ${roomCode} — claiming controller slot…`;
                channel.sendBroadcast('join', { clientToken, preferSlot: assignedSlot || 1 });
                requestWakeLock();
                startTimers();
            } else if (st === 'reconnecting') {
                if (els.joinStatus) els.joinStatus.textContent = 'Reconnecting…';
            }
        },
        onEvent: (ev, data) => {
            if (!data || typeof data !== 'object') return;
            if (ev === 'slot_ack' && data.clientToken === clientToken) {
                if (!data.accepted) {
                    if (els.joinStatus) els.joinStatus.textContent = 'Room is full (P1 & P2 connected).';
                    setView('join');
                    return;
                }
                assignedSlot = data.slot === 2 ? 2 : 1;
                updateSlotBadges(assignedSlot);
                if (els.menuRoomPill) els.menuRoomPill.textContent = `ROOM ${roomCode}`;
                vibrate('parry');
                applyTelemetry(data);
                return;
            }
            if (ev === 'telemetry') {
                applyTelemetry(data);
                return;
            }
            if (ev === 'haptic' && data.slot === assignedSlot) {
                vibrate(data.pattern);
                return;
            }
            if (ev === 'pong' && data.clientToken === clientToken && typeof data.ts === 'number') {
                lastRttMs = Math.max(1, Date.now() - data.ts);
                const txt = `${lastRttMs}ms`;
                if (els.menuRtt) els.menuRtt.textContent = txt;
                if (els.fightRtt) els.fightRtt.textContent = txt;
            }
        }
    });
    channel.connect();
}

// ---- Join UI ----
if (els.btnJoin) {
    els.btnJoin.addEventListener('click', () => connectToRoom(els.inputCode.value));
}
if (els.inputCode) {
    els.inputCode.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') connectToRoom(els.inputCode.value);
    });
}

// ---- Menu Remote UI ----
document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!channel || !assignedSlot) return;
        vibrate('hit');
        channel.sendBroadcast('menu_nav', { slot: assignedSlot, clientToken, cmd: btn.getAttribute('data-nav') });
    });
});
if (els.btnSwapSlot) {
    els.btnSwapSlot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!channel || !assignedSlot) return;
        const targetSlot = assignedSlot === 1 ? 2 : 1;
        channel.sendBroadcast('switch_slot', { clientToken, targetSlot });
    });
}
if (els.btnFightMenu) {
    els.btnFightMenu.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!channel || !assignedSlot) return;
        channel.sendBroadcast('menu_nav', { slot: assignedSlot, clientToken, cmd: 'back' });
    });
}

// ---- Multi-Touch 8-Way Thumb D-pad (slide-to-steer + double-tap dash) ----
let dpadPointerId = null;
function updateDpadFromEvent(e) {
    if (!els.dpad) return;
    const rect = els.dpad.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.34;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const dead = rect.width * 0.11;

    let nextMask = 0;
    if (dist > dead) {
        const ang = Math.atan2(dy, dx); // -PI..PI
        if (ang > -2.75 && ang < -0.39) nextMask |= DIR_UP;
        if (ang > 0.39 && ang < 2.75) nextMask |= DIR_DOWN;
        if (Math.abs(ang) > 1.96) nextMask |= DIR_LEFT;
        if (Math.abs(ang) < 1.18) nextMask |= DIR_RIGHT;
    }

    if (els.thumb) {
        const clamped = Math.min(dist, maxR);
        const ang = dist > 0 ? Math.atan2(dy, dx) : 0;
        els.thumb.style.transform = `translate(${Math.cos(ang) * clamped}px, ${Math.sin(ang) * clamped}px)`;
    }

    if (nextMask !== curDirMask) {
        const now = Date.now();
        if ((nextMask & DIR_LEFT) && !(curDirMask & DIR_LEFT)) {
            if (now - lastLeftTap < 260 && channel && assignedSlot) {
                channel.sendBroadcast('input_action', { slot: assignedSlot, clientToken, action: 'dash_left', ts: now });
            }
            lastLeftTap = now;
        }
        if ((nextMask & DIR_RIGHT) && !(curDirMask & DIR_RIGHT)) {
            if (now - lastRightTap < 260 && channel && assignedSlot) {
                channel.sendBroadcast('input_action', { slot: assignedSlot, clientToken, action: 'dash_right', ts: now });
            }
            lastRightTap = now;
        }
        curDirMask = nextMask;
        sendDir(true);
    }
}

if (els.dpad) {
    els.dpad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (dpadPointerId !== null) return;
        dpadPointerId = e.pointerId;
        try { els.dpad.setPointerCapture(e.pointerId); } catch {}
        updateDpadFromEvent(e);
    });
    els.dpad.addEventListener('pointermove', (e) => {
        if (e.pointerId !== dpadPointerId) return;
        e.preventDefault();
        updateDpadFromEvent(e);
    });
    const endDpad = (e) => {
        if (e.pointerId !== dpadPointerId) return;
        dpadPointerId = null;
        curDirMask = 0;
        if (els.thumb) els.thumb.style.transform = 'translate(0px, 0px)';
        sendDir(true);
    };
    els.dpad.addEventListener('pointerup', endDpad);
    els.dpad.addEventListener('pointercancel', endDpad);
}

// ---- Multi-Touch 6-Button Arcade Cluster ----
document.querySelectorAll('[data-action]').forEach((btn) => {
    const action = btn.getAttribute('data-action');
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('is-down');
        if (!channel || !assignedSlot) return;
        vibrate('hit');
        channel.sendBroadcast('input_action', {
            slot: assignedSlot,
            clientToken,
            action,
            dirMask: curDirMask,
            ts: Date.now()
        });
    });
    const clearDown = () => btn.classList.remove('is-down');
    btn.addEventListener('pointerup', clearDown);
    btn.addEventListener('pointercancel', clearDown);
    btn.addEventListener('pointerleave', clearDown);
});

// ---- Auto-connect if ?room=XXXX in URL ----
const params = new URLSearchParams(window.location.search || '');
const urlRoom = params.get('room');
if (urlRoom) {
    connectToRoom(urlRoom);
} else {
    try {
        const saved = sessionStorage.getItem(ROOM_KEY);
        if (saved && els.inputCode) els.inputCode.value = saved;
    } catch {}
}
