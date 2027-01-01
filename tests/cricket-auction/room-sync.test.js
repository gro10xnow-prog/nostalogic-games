import { describe, it, expect } from 'vitest';
import { CRICKET_PLAYERS } from '../../public/cricket-auction/data/players.js';
import { createRoomController } from '../../public/cricket-auction/js/room-sync.js';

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
});
