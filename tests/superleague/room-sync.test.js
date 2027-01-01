import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import { createRoomController } from '../../public/superleague/js/room-sync.js';

function loadPlayers() {
    const src = fs.readFileSync(path.resolve('public/superleague/data/players.js'), 'utf8');
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(src + '\n;this.__P__ = SUPERLEAGUE_PLAYERS;', ctx);
    return ctx.__P__;
}

function createFakeBus() {
    const peers = new Set();
    return function channelFactory({ onEvent, onStatus }) {
        let status = 'idle';
        const peer = {
            connect() {
                status = 'joined';
                peers.add(peer);
                onStatus('joined');
            },
            sendBroadcast(eventName, payload) {
                for (const other of peers) {
                    if (other !== peer) other.receive(eventName, structuredClone(payload));
                }
                return true;
            },
            receive(eventName, payload) {
                onEvent(eventName, payload);
            },
            getStatus: () => status,
            close() {
                status = 'closed';
                peers.delete(peer);
            }
        };
        return peer;
    };
}

describe('Super League host-authoritative room-sync protocol', () => {
    it('supports club claiming, atomic simultaneous bid arbitration, and reconnect snapshot sync', () => {
        const players = loadPlayers();
        const factory = createFakeBus();
        let clock = 1000;
        const eventsA = [];
        const eventsB = [];

        const host = createRoomController({
            role: 'host',
            roomCode: 'AB12CD',
            clientToken: 'tok_host',
            displayName: 'Host',
            players,
            channelFactory: factory,
            nowFn: () => clock
        });
        const guestA = createRoomController({
            role: 'guest',
            roomCode: 'AB12CD',
            clientToken: 'tok_a',
            displayName: 'Rafi',
            channelFactory: factory,
            nowFn: () => clock,
            onEvent: (e) => eventsA.push(e)
        });
        const guestB = createRoomController({
            role: 'guest',
            roomCode: 'AB12CD',
            clientToken: 'tok_b',
            displayName: 'Tania',
            channelFactory: factory,
            nowFn: () => clock,
            onEvent: (e) => eventsB.push(e)
        });
        const boardTv = createRoomController({
            role: 'guest',
            roomCode: 'AB12CD',
            clientToken: 'tok_board',
            displayName: 'TV Board',
            isBoardSpectator: true,
            channelFactory: factory,
            nowFn: () => clock
        });

        host.connect();
        guestA.connect();
        guestB.connect();
        boardTv.connect();

        expect(boardTv.getSnapshot().isSpectator).toBe(true);
        expect(boardTv.getSnapshot().myClubId).toBeNull();

        // Guest B cannot steal Guest A's club
        const clubA = guestA.getSnapshot().myClubId;
        guestB.claimClub(clubA);
        expect(guestB.getSnapshot().myClubId).not.toBe(clubA);

        // Non-host cannot start auction
        expect(guestA.startAuction()).toBe(false);

        // Host starts auction (humans + bots)
        expect(host.startAuction()).toBe(true);
        expect(guestA.getPhase()).toBe('auction');
        expect(guestB.getPhase()).toBe('auction');
        expect(boardTv.getPhase()).toBe('auction');

        const lot = host.getSnapshot().auction.currentLot;
        const lotIdx = host.getSnapshot().auction.currentLotIdx - 1;

        // Simultaneous conflicting bids at basePrice: first accepted, second rejected
        guestA.sendBid(lotIdx, lot.basePrice);
        guestB.sendBid(lotIdx, lot.basePrice);
        expect(host.getSnapshot().auction.currentBidderId).toBe(clubA);
        expect(guestA.getSnapshot().auction.currentBidderId).toBe(clubA);
        expect(guestB.getSnapshot().auction.currentBidderId).toBe(clubA);
        expect(eventsB.some((e) => e.type === 'rejected')).toBe(true);

        // Reconnect: guestA returns with same token, reclaims exact seat and latest state
        guestA.close();
        const guestARejoin = createRoomController({
            role: 'guest',
            roomCode: 'AB12CD',
            clientToken: 'tok_a',
            displayName: 'Rafi',
            channelFactory: factory,
            nowFn: () => clock
        });
        guestARejoin.connect();
        expect(guestARejoin.getSnapshot().myClubId).toBe(clubA);
        expect(guestARejoin.getSnapshot().auction.currentBidderId).toBe(clubA);

        // Late-joining brand-new device becomes read-only spectator
        const late = createRoomController({
            role: 'guest',
            roomCode: 'AB12CD',
            clientToken: 'tok_late',
            displayName: 'Late Friend',
            channelFactory: factory,
            nowFn: () => clock
        });
        late.connect();
        expect(late.getSnapshot().isSpectator).toBe(true);
        expect(late.getSnapshot().myClubId).toBeNull();

        // Host pause + draft sim + ledger + season + rematch keeps lobby seats
        expect(host.setPaused(true)).toBe(true);
        expect(guestB.getSnapshot().paused).toBe(true);
        expect(host.setPaused(false)).toBe(true);

        expect(host.simDraftToEnd()).toBe(true);
        expect(guestB.getPhase()).toBe('ledger');
        expect(host.kickoffSeason()).toBe(true);
        expect(guestB.getPhase()).toBe('season');
        expect(host.autoSimSeason()).toBe(true);
        expect(guestB.getPhase()).toBe('champion');

        expect(host.triggerRematch()).toBe(true);
        expect(guestB.getPhase()).toBe('lobby');
        expect(guestARejoin.getSnapshot().myClubId).toBe(clubA);

        // Host disconnect watchdog + Continue Solo fork
        clock += 15000;
        expect(guestB.checkHostHeartbeat()).toBe(true);
        const soloFork = guestB.continueSoloFromSnapshot();
        expect(soloFork.hostDisconnected).toBe(false);
        expect(soloFork.clubs.length).toBe(10);
    });
});
