import { describe, it, expect } from 'vitest';
import { CRICKET_PLAYERS } from '../../public/cricket-auction/data/players.js';
import { cloneInitialFranchises } from '../../public/cricket-auction/js/config.js';
import {
    createAuctionState, openNextLot, placeBid, passLot, tickClock, pickBotBid, simulateToEnd
} from '../../public/cricket-auction/js/auction-engine.js';
import { reconcileFranchiseLedger } from '../../public/cricket-auction/js/purse-guard.js';

const seeded = (seed = 7) => {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
};

describe('Cricket pure auction engine', () => {
    it('supports anti-snipe, pace presets, hard cap & chill < rival < ruthless bots', () => {
        const st = createAuctionState({ franchises: cloneInitialFranchises(), players: CRICKET_PLAYERS, pace: 'turbo', rng: seeded(1), humanIds: ['f1'] });
        openNextLot(st);
        st.timer = 2;
        const b = placeBid(st, { clubId: 'f1', amount: st.currentLot.basePrice, isHuman: true });
        expect(b.ok).toBe(true);
        expect(b.antiSnipe).toBe(true);
        expect(st.timer).toBe(5);

        const star = CRICKET_PLAYERS.find((p) => p.ovr >= 95);
        const testDiff = (d) => {
            const s = createAuctionState({ franchises: cloneInitialFranchises(), players: [star], botDifficulty: d, rng: () => 0.4 });
            openNextLot(s); s.currentBid = star.basePrice + 110; s.lotBidsCount = 1;
            return pickBotBid(s, { minIntervalMs: 0 });
        };
        expect(testDiff('chill')).toBeNull();
        expect(testDiff('rival')).not.toBeNull();
        expect(testDiff('ruthless')).not.toBeNull();
    });

    it('guarantees all 10 franchises finish 15/15 balanced even when everyone passes', () => {
        const st = createAuctionState({ franchises: cloneInitialFranchises(), players: CRICKET_PLAYERS, rng: seeded(22) });
        openNextLot(st);
        let guard = 0;
        while (!st.finished && guard < 240) {
            guard++;
            st.clubs.forEach((c) => { if (st.currentLot && !st.finished && st.currentBidderId !== c.id) passLot(st, { clubId: c.id }); });
            tickClock(st);
            if (!st.currentLot && !st.finished) openNextLot(st);
        }
        expect(st.finished).toBe(true);
        st.clubs.forEach((c) => {
            const led = reconcileFranchiseLedger(c);
            expect(led.squadSize).toBe(15);
            expect(led.balanced).toBe(true);
        });
    });

    it('simulateToEnd builds 10 legal balanced squads rapidly', () => {
        const st = createAuctionState({ franchises: cloneInitialFranchises(), players: CRICKET_PLAYERS, rng: seeded(3) });
        simulateToEnd(st);
        expect(st.finished).toBe(true);
        st.clubs.forEach((c) => {
            const led = reconcileFranchiseLedger(c);
            expect(led.squadSize).toBe(15);
            expect(led.balanced).toBe(true);
        });
    });
});
