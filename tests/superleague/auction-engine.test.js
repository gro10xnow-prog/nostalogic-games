import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import { cloneInitialClubs } from '../../public/superleague/js/config.js';
import {
    createAuctionState,
    openNextLot,
    placeBid,
    passLot,
    tickClock,
    pickBotBid,
    simulateToEnd
} from '../../public/superleague/js/auction-engine.js';
import { reconcileClubLedger } from '../../public/superleague/js/purse-guard.js';

function loadPlayers() {
    const src = fs.readFileSync(path.resolve('public/superleague/data/players.js'), 'utf8');
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(src + '\n;this.__P__ = SUPERLEAGUE_PLAYERS;', ctx);
    return ctx.__P__;
}

function seededRng(seed = 42) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
    };
}

describe('Super League pure auction engine', () => {
    it('supports standard & turbo pace presets and anti-snipe trigger', () => {
        const players = loadPlayers();
        const std = createAuctionState({ clubs: cloneInitialClubs(), players, pace: 'standard', rng: seededRng(1), humanClubIds: ['c1'] });
        openNextLot(std);
        const expectedStdOpen = std.currentLot.ovr >= 90 ? 18 : 12;
        expect(std.timer).toBe(expectedStdOpen);

        std.timer = 3; // inside <=4s anti-snipe window
        const bid = placeBid(std, { clubId: 'c1', amount: std.currentLot.basePrice, isHuman: true });
        expect(bid.ok).toBe(true);
        expect(bid.antiSnipe).toBe(true);
        expect(std.timer).toBe(8);

        const turbo = createAuctionState({ clubs: cloneInitialClubs(), players, pace: 'turbo', rng: seededRng(1), humanClubIds: ['c1'] });
        openNextLot(turbo);
        const expectedTurboOpen = turbo.currentLot.ovr >= 90 ? 10 : 7;
        expect(turbo.timer).toBe(expectedTurboOpen);
        turbo.timer = 2;
        const tBid = placeBid(turbo, { clubId: 'c1', amount: turbo.currentLot.basePrice, isHuman: true });
        expect(tBid.antiSnipe).toBe(true);
        expect(turbo.timer).toBe(5);
    });

    it('enforces hard cap forcing goingOnce close during bidding wars', () => {
        const players = loadPlayers();
        const st = createAuctionState({ clubs: cloneInitialClubs(), players, pace: 'turbo', rng: seededRng(2), humanClubIds: ['c1', 'c2'] });
        openNextLot(st);
        st.lotSecondsElapsed = 22; // turbo hardCapSec
        const b1 = placeBid(st, { clubId: 'c1', amount: st.currentLot.basePrice, isHuman: true });
        expect(b1.ok).toBe(true);
        expect(b1.goingOnce).toBe(true);
        expect(st.timer).toBeLessThanOrEqual(3);
    });

    it('scales bot bid willingness strictly chill < rival < ruthless', () => {
        const players = loadPlayers();
        const star = players.find((p) => p.ovr >= 94);
        const runPick = (diff) => {
            const st = createAuctionState({ clubs: cloneInitialClubs(), players: [star], botDifficulty: diff, rng: () => 0.5 });
            openNextLot(st);
            st.currentBid = star.basePrice + 100;
            st.lotBidsCount = 1;
            return pickBotBid(st, { minIntervalMs: 0 });
        };
        expect(runPick('chill')).toBeNull();
        expect(runPick('rival')).not.toBeNull();
        expect(runPick('ruthless')).not.toBeNull();
    });

    it('backfills all 10 clubs to legal 15-man squads with balanced 2,000 pts ledgers when everyone passes', () => {
        const players = loadPlayers();
        const st = createAuctionState({ clubs: cloneInitialClubs(), players, rng: seededRng(99) });
        openNextLot(st);
        let guard = 0;
        while (!st.finished && guard < 200) {
            guard++;
            st.clubs.forEach((c) => {
                if (!st.currentLot || st.finished) return;
                if (st.currentBidderId !== c.id) passLot(st, { clubId: c.id });
            });
            tickClock(st);
            if (!st.currentLot && !st.finished) openNextLot(st);
        }
        expect(st.finished).toBe(true);
        for (const c of st.clubs) {
            const led = reconcileClubLedger(c);
            expect(led.squadSize).toBe(15);
            expect(led.balanced).toBe(true);
        }
    });

    it('simulateToEnd completes a balanced 10-club draft rapidly', () => {
        const players = loadPlayers();
        const st = createAuctionState({ clubs: cloneInitialClubs(), players, rng: seededRng(7) });
        simulateToEnd(st);
        expect(st.finished).toBe(true);
        st.clubs.forEach((c) => {
            const led = reconcileClubLedger(c);
            expect(led.squadSize).toBe(15);
            expect(led.balanced).toBe(true);
        });
    });
});
