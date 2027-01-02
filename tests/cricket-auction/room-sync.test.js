import { describe, it, expect } from 'vitest';
import { CRICKET_PLAYERS } from '../../public/cricket-auction/data/players.js';
import { createRoomController } from '../../public/cricket-auction/js/room-sync.js';
import { computeStandings } from '../../public/cricket-auction/js/season-engine.js';

function fakeBus() {
    const peers = new Set();
    return ({ onEvent, onStatus }) => {
        let st = 'idle';
        const p = {
            connect() { st = 'joined'; peers.add(p); onStatus('joined'); },
            sendBroadcast(ev, payload) { for (const o of peers) if (o !== p) o.rx(ev, structuredClone(payload)); return true; },
            rx(ev, payload) { onEvent(ev, payload); },
            getStatus: () => st,
            close() { st = 'closed'; peers.delete(p); }
        };
        return p;
    };
}

describe('Cricket host-authoritative room-sync protocol', () => {
    it('arbitrates simultaneous bids, reconnects seats, gates TV board & completes season', () => {
        const bus = fakeBus();
        let clock = 1000;
        const evB = [];
        const host = createRoomController({ role: 'host', roomCode: 'SUPR01', clientToken: 'h', displayName: 'Host', players: CRICKET_PLAYERS, channelFactory: bus, nowFn: () => clock });
        const gA = createRoomController({ role: 'guest', roomCode: 'SUPR01', clientToken: 'a', displayName: 'Rafi', channelFactory: bus, nowFn: () => clock });
        const gB = createRoomController({ role: 'guest', roomCode: 'SUPR01', clientToken: 'b', displayName: 'Maya', channelFactory: bus, nowFn: () => clock, onEvent: (e) => evB.push(e) });
        const tv = createRoomController({ role: 'guest', roomCode: 'SUPR01', clientToken: 'tv', displayName: 'TV', isBoardSpectator: true, channelFactory: bus, nowFn: () => clock });

        host.connect(); gA.connect(); gB.connect(); tv.connect();
        expect(tv.getSnapshot().isSpectator).toBe(true);
        const cA = gA.getSnapshot().myClubId;
        gB.claimClub(cA);
        expect(gB.getSnapshot().myClubId).not.toBe(cA);

        // Live coach rename syncs identically across host, guest, and TV board (C-06)
        gA.renameCoach('Captain Rafi');
        expect(host.getSnapshot().clubs.find((c) => c.id === cA).manager).toBe('Captain Rafi');
        expect(tv.getSnapshot().clubs.find((c) => c.id === cA).manager).toBe('Captain Rafi');

        expect(host.startAuction()).toBe(true);
        const lot = host.getSnapshot().auction.currentLot;
        const idx = host.getSnapshot().auction.currentLotIdx - 1;
        gA.sendBid(idx, lot.basePrice);
        gB.sendBid(idx, lot.basePrice);
        expect(host.getSnapshot().auction.currentBidderId).toBe(cA);
        expect(evB.some((e) => e.type === 'rejected')).toBe(true);

        expect(host.simDraftToEnd()).toBe(true);
        expect(gA.getPhase()).toBe('ledger');
        expect(host.kickoffSeason()).toBe(true);
        expect(gA.getPhase()).toBe('season');
        expect(host.autoSimSeason()).toBe(true);
        expect(gA.getPhase()).toBe('champion');
        expect(host.triggerRematch()).toBe(true);
        expect(gA.getPhase()).toBe('lobby');
    });

    it('emits room_not_found when guest joins a phantom/unhosted room (C-01)', () => {
        const bus = fakeBus();
        let clock = 1000;
        const events = [];
        const ghostGuest = createRoomController({
            role: 'guest', roomCode: 'GHOST1', clientToken: 'g1', displayName: 'Lost',
            channelFactory: bus, nowFn: () => clock, onEvent: (e) => events.push(e)
        });
        ghostGuest.connect();
        clock += 5000;
        expect(ghostGuest.checkHostHeartbeat()).toBe(false);
        clock += 2000;
        expect(ghostGuest.checkHostHeartbeat()).toBe(true);
        expect(events).toEqual([{ type: 'room_not_found', roomCode: 'GHOST1' }]);
    });

    it('recovers full host room state mid-lot across JSON reload round-trip (C-03)', () => {
        const bus = fakeBus();
        const host = createRoomController({ role: 'host', roomCode: 'RECV01', clientToken: 'h', displayName: 'Host', players: CRICKET_PLAYERS, channelFactory: bus });
        host.connect();
        expect(host.startAuction()).toBe(true);
        const lotBefore = host.getSnapshot().auction.currentLot;
        const idx = host.getSnapshot().auction.currentLotIdx - 1;
        host.sendBid(idx, lotBefore.basePrice);

        const serialized = JSON.parse(JSON.stringify(host.exportRoomState()));
        host.close();

        const restored = createRoomController({
            role: 'host', roomCode: 'RECV01', clientToken: 'h', displayName: 'Host',
            players: CRICKET_PLAYERS, initialState: serialized, channelFactory: fakeBus()
        });
        restored.connect();
        expect(restored.getPhase()).toBe('auction');
        expect(restored.getSnapshot().auction.currentLot.name).toBe(lotBefore.name);
        expect(restored.getSnapshot().auction.currentBid).toBe(lotBefore.basePrice);
        expect(restored.getSnapshot().auction.currentBidderId).toBe('f1');
        // Ensures Set methods survived reload safely
        expect(() => restored.tickHostSecond()).not.toThrow();
    });

    it('orders equal-PTS, equal-NRR, equal-W standings deterministically by clubId (C-04)', () => {
        const clubs = [
            { id: 'f3', short: 'C', name: 'C', manager: 'M3', crest: '' },
            { id: 'f1', short: 'A', name: 'A', manager: 'M1', crest: '' },
            { id: 'f2', short: 'B', name: 'B', manager: 'M2', crest: '' }
        ];
        const rows = computeStandings(clubs, []);
        expect(rows.map((r) => r.clubId)).toEqual(['f1', 'f2', 'f3']);
    });
});
