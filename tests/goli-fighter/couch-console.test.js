import { describe, it, expect, vi } from 'vitest';
import { createRealtimeChannel } from '../../public/goli-fighter/js/realtime-channel.js';
import { encodeQrMatrix } from '../../public/goli-fighter/js/qr-canvas.js';
import {
    createInputHub,
    DIR_LEFT,
    DIR_RIGHT,
    DIR_UP,
    DIR_DOWN,
    DEADMAN_MS,
    RECONNECT_WARN_MS
} from '../../public/goli-fighter/js/input-hub.js';
import { createCouchHost, generateShortRoomCode } from '../../public/goli-fighter/js/couch-host.js';

class MockWebSocket {
    constructor(url) {
        this.url = url;
        this.readyState = 0;
        this.sent = [];
        this.onopen = null;
        this.onmessage = null;
        this.onerror = null;
        this.onclose = null;
        MockWebSocket.instances.push(this);
    }
    send(data) { this.sent.push(JSON.parse(data)); }
    close() {
        this.readyState = 3;
        if (this.onclose) this.onclose();
    }
    simulateOpen() {
        this.readyState = 1;
        if (this.onopen) this.onopen();
    }
    simulateMessage(obj) {
        if (this.onmessage) this.onmessage({ data: JSON.stringify(obj) });
    }
    simulateDrop() {
        this.readyState = 3;
        if (this.onclose) this.onclose();
    }
}
MockWebSocket.instances = [];

describe('Phase A — Couch Console & Wireless Phone Controller', () => {
    it('1. realtime-channel performs Phoenix join, broadcasts, heartbeats, and reconnects', () => {
        MockWebSocket.instances = [];
        const events = [];
        const statuses = [];
        let intervalCb = null;
        let timeoutCb = null;

        const ch = createRealtimeChannel({
            topic: 'realtime:goli-pad-TEST',
            WebSocketImpl: MockWebSocket,
            onEvent: (ev, data) => events.push([ev, data]),
            onStatus: (st) => statuses.push(st),
            setIntervalFn: (fn) => { intervalCb = fn; return 1; },
            clearIntervalFn: () => { intervalCb = null; },
            setTimeoutFn: (fn) => { timeoutCb = fn; return 2; },
            clearTimeoutFn: () => { timeoutCb = null; }
        });

        ch.connect();
        expect(MockWebSocket.instances).toHaveLength(1);
        const ws1 = MockWebSocket.instances[0];
        ws1.simulateOpen();
        expect(ws1.sent[0].event).toBe('phx_join');
        expect(ws1.sent[0].topic).toBe('realtime:goli-pad-TEST');

        // Confirm join ok
        ws1.simulateMessage({
            topic: 'realtime:goli-pad-TEST',
            event: 'phx_reply',
            ref: ws1.sent[0].ref,
            payload: { status: 'ok' }
        });
        expect(ch.getStatus()).toBe('joined');
        expect(typeof intervalCb).toBe('function');

        // Heartbeat fires cleanly
        intervalCb();
        expect(ws1.sent[1].event).toBe('heartbeat');
        expect(ws1.sent[1].topic).toBe('phoenix');

        // Outgoing + incoming broadcast
        expect(ch.sendBroadcast('telemetry', { hp: 185 })).toBe(true);
        expect(ws1.sent[2].event).toBe('broadcast');
        expect(ws1.sent[2].payload.event).toBe('telemetry');

        ws1.simulateMessage({
            topic: 'realtime:goli-pad-TEST',
            event: 'broadcast',
            payload: { type: 'broadcast', event: 'input_dir', payload: { mask: DIR_RIGHT } }
        });
        expect(events).toEqual([['input_dir', { mask: DIR_RIGHT }]]);

        // Unexpected socket drop triggers reconnect & re-join
        ws1.simulateDrop();
        expect(ch.getStatus()).toBe('reconnecting');
        expect(typeof timeoutCb).toBe('function');
        timeoutCb();
        expect(MockWebSocket.instances).toHaveLength(2);

        ch.close();
        expect(ch.getStatus()).toBe('closed');
        expect(statuses).toContain('joined');
    });

    it('2. qr-canvas produces a valid square QR matrix with 3 finder patterns & dark module', () => {
        const url = 'https://nostalogic.games/goli-fighter/controller/?room=K7M2';
        const qr = encodeQrMatrix(url);
        expect(qr.version).toBeGreaterThanOrEqual(3);
        expect(qr.version).toBeLessThanOrEqual(6);
        expect(qr.size).toBe(17 + qr.version * 4);
        expect(qr.modules).toHaveLength(qr.size);

        // Verify all 3 finder pattern centers are dark surrounded by light ring inside dark border
        const verifyFinder = (r0, c0) => {
            expect(qr.modules[r0 + 3][c0 + 3]).toBe(true);
            expect(qr.modules[r0][c0]).toBe(true);
            expect(qr.modules[r0 + 1][c0 + 1]).toBe(false);
        };
        verifyFinder(0, 0);
        verifyFinder(0, qr.size - 7);
        verifyFinder(qr.size - 7, 0);
        // Dark module invariant
        expect(qr.modules[4 * qr.version + 9][8]).toBe(true);
    });

    it('3. input-hub OR-merges keyboard, phone, and gamepad directions cleanly', () => {
        const hub = createInputHub({ nowFn: () => 1000 });
        hub.setKeyboardDir(1, { left: true });
        hub.setPhoneDir(1, DIR_UP, 1000);
        hub.pollGamepads([
            {
                index: 0,
                connected: true,
                axes: [0.8, 0],
                buttons: []
            }
        ], { isFightActive: () => true }, 1000);

        expect(hub.getSlotInput(1, 1000)).toEqual({
            left: true,
            right: true,
            up: true,
            down: false
        });
    });

    it('4. input-hub enforces 500ms dead-man switch and 1500ms reconnecting state', () => {
        const hub = createInputHub({ nowFn: () => 1000 });
        hub.setPhoneDir(1, DIR_RIGHT | DIR_DOWN, 1000);
        expect(hub.getSlotInput(1, 1000 + DEADMAN_MS)).toEqual({
            left: false, right: true, up: false, down: true
        });
        expect(hub.getPhoneState(1, 1000 + DEADMAN_MS)).toBe('connected');

        // At 501ms without keepalive, stuck direction auto-releases
        expect(hub.getSlotInput(1, 1000 + DEADMAN_MS + 1)).toEqual({
            left: false, right: false, up: false, down: false
        });
        // At 1501ms, status warns 'reconnecting'
        expect(hub.getPhoneState(1, 1000 + RECONNECT_WARN_MS + 1)).toBe('reconnecting');
    });

    it('5. input-hub handles USB/BT gamepad deadzone and rising-edge actions/menu nav', () => {
        const hub = createInputHub();
        const actions = [];
        const navs = [];

        const makePad = (axX, pressedIndices) => ({
            index: 0,
            connected: true,
            axes: [axX, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({
                pressed: pressedIndices.includes(i),
                value: pressedIndices.includes(i) ? 1 : 0
            }))
        });

        // Deadzone ignores tiny drift (0.2 < 0.35)
        hub.pollGamepads([makePad(0.2, [0])], {
            isFightActive: () => true,
            onAction: (slot, act) => actions.push([slot, act])
        });
        expect(hub.getSlotInput(1)).toEqual({ left: false, right: false, up: false, down: false });
        expect(actions).toEqual([[1, 'punch']]);

        // Holding button 0 next frame must NOT repeat punch
        hub.pollGamepads([makePad(0.8, [0, 2])], {
            isFightActive: () => true,
            getFacing: () => 1,
            onAction: (slot, act) => actions.push([slot, act])
        });
        expect(actions).toEqual([
            [1, 'punch'],
            [1, 'dir_special_fwd']
        ]);

        // Menu mode fires nav confirm on rising edge
        hub.pollGamepads([makePad(0, [9])], {
            isFightActive: () => false,
            onMenuNav: (cmd, slot) => navs.push([slot, cmd])
        });
        expect(navs).toEqual([[1, 'confirm']]);
    });

    it('6. couch-host allocates P1/P2, rejects 3rd player, reclaims token, and swaps slots', () => {
        const sent = [];
        let onEv = null;
        let onSt = null;
        const fakeChannel = {
            connect() { onSt('joined'); },
            sendBroadcast(ev, data) { sent.push([ev, data]); return true; },
            getStatus() { return 'joined'; },
            close() {}
        };
        const hub = createInputHub({ nowFn: () => 100 });
        const host = createCouchHost({
            session: { matchState: 'SELECT', gameMode: '2P', roundTimeLeft: 60, p1: { char: { name: 'A' }, hp: 185, maxHp: 185, josh: 34 }, p2: { char: { name: 'B' }, hp: 195, maxHp: 195, josh: 34 } },
            screenFlow: { getState: () => ({ currentScreen: 'select', selectStep: 'fighters' }) },
            inputHub: hub,
            nowFn: () => 100,
            channelFactory: ({ onEvent, onStatus }) => { onEv = onEvent; onSt = onStatus; return fakeChannel; }
        });

        const code = host.openRoom('K7M2');
        expect(code).toBe('K7M2');
        expect(generateShortRoomCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);

        onEv('join', { clientToken: 'tok1' });
        onEv('join', { clientToken: 'tok2' });
        onEv('join', { clientToken: 'tok3' });

        const acks = sent.filter(([e]) => e === 'slot_ack').map(([, d]) => d);
        expect(acks[0]).toMatchObject({ clientToken: 'tok1', slot: 1, accepted: true });
        expect(acks[1]).toMatchObject({ clientToken: 'tok2', slot: 2, accepted: true });
        expect(acks[2]).toMatchObject({ clientToken: 'tok3', slot: 0, accepted: false, reason: 'room_full' });

        // Reclaim existing slot with same clientToken
        onEv('join', { clientToken: 'tok1' });
        expect(sent.filter(([e]) => e === 'slot_ack').at(-1)[1]).toMatchObject({ clientToken: 'tok1', slot: 1, accepted: true });

        // Swap P1 <-> P2
        onEv('switch_slot', { clientToken: 'tok1', targetSlot: 2 });
        const swapAcks = sent.filter(([e]) => e === 'slot_ack').slice(-2).map(([, d]) => d);
        expect(swapAcks).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ clientToken: 'tok1', slot: 2 }),
                expect.objectContaining({ clientToken: 'tok2', slot: 1 })
            ])
        );
    });

    it('7. couch-host routes authenticated menu_nav and input_action and rejects spoofed tokens', () => {
        let onEv = null;
        let onSt = null;
        const dispatchAction = vi.fn();
        const handleMenuNav = vi.fn();
        const hub = createInputHub({ nowFn: () => 500 });
        const host = createCouchHost({
            session: { matchState: 'FIGHT', gameMode: '1P', roundTimeLeft: 60, p1: { facing: 1, char: { name: 'A' }, hp: 185, maxHp: 185, josh: 34 }, p2: { facing: -1, char: { name: 'B' }, hp: 195, maxHp: 195, josh: 34 }, dispatchAction },
            screenFlow: { getState: () => ({ currentScreen: 'fight' }) },
            inputHub: hub,
            uiHooks: { handleMenuNav },
            nowFn: () => 500,
            channelFactory: ({ onEvent, onStatus }) => {
                onEv = onEvent; onSt = onStatus;
                return { connect() { onSt('joined'); }, sendBroadcast: () => true, getStatus: () => 'joined', close() {} };
            }
        });

        host.openRoom('M4P9');
        onEv('join', { clientToken: 'owner1' });

        // Spoofed token ignored
        onEv('input_action', { slot: 1, clientToken: 'evil', action: 'ulti' });
        expect(dispatchAction).not.toHaveBeenCalled();

        // Valid owner dispatches directional special & menu_nav
        onEv('input_action', { slot: 1, clientToken: 'owner1', action: 'special', dirMask: DIR_RIGHT });
        expect(dispatchAction).toHaveBeenCalledWith(1, 'dir_special_fwd');

        onEv('menu_nav', { slot: 1, clientToken: 'owner1', cmd: 'confirm' });
        expect(handleMenuNav).toHaveBeenCalledWith('confirm', 1);
    });

    it('8. couch-host throttles telemetry to ~10Hz and emits targeted haptics', () => {
        let now = 1000;
        const sent = [];
        let onEv = null;
        let onSt = null;
        const hub = createInputHub({ nowFn: () => now });
        const host = createCouchHost({
            session: { matchState: 'FIGHT', gameMode: '1P', roundTimeLeft: 55, p1: { char: { name: 'Phatakeshto' }, hp: 150, maxHp: 185, josh: 66, specialCooldown: 66, specialCooldownMax: 132 }, p2: { char: { name: 'Shesh Alam' }, hp: 170, maxHp: 195, josh: 20, specialCooldown: 0, specialCooldownMax: 132 } },
            screenFlow: { getState: () => ({ currentScreen: 'fight' }) },
            inputHub: hub,
            nowFn: () => now,
            channelFactory: ({ onEvent, onStatus }) => {
                onEv = onEvent; onSt = onStatus;
                return { connect() { onSt('joined'); }, sendBroadcast: (e, d) => { sent.push([e, d]); return true; }, getStatus: () => 'joined', close() {} };
            }
        });

        host.openRoom('B8N3');
        onEv('join', { clientToken: 't1' });
        sent.length = 0;

        // Within 100ms, non-forced telemetry is throttled
        now = 1050;
        expect(host.sendTelemetry(false, now)).toBe(false);
        now = 1110;
        expect(host.sendTelemetry(false, now)).toBe(true);
        const tel = sent.find(([e]) => e === 'telemetry')[1];
        expect(tel.p1).toMatchObject({ name: 'Phatakeshto', hp: 150, cdPct: 50 });

        // Targeted haptic hits only connected slot 1
        expect(host.emitHaptic(1, 'parry')).toBe(true);
        expect(host.emitHaptic(2, 'parry')).toBe(false);
    });
});
