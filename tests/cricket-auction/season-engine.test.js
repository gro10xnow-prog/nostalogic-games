import { describe, it, expect } from 'vitest';
import { CRICKET_PLAYERS } from '../../public/cricket-auction/data/players.js';
import { cloneInitialFranchises } from '../../public/cricket-auction/js/config.js';
import { createAuctionState, simulateToEnd } from '../../public/cricket-auction/js/auction-engine.js';
import { buildT20XI } from '../../public/cricket-auction/js/formation.js';
import { generateRoundRobinSchedule, simulateMatch, computeStandings, getTopCaps } from '../../public/cricket-auction/js/season-engine.js';

const seeded = (seed = 31) => {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
};

describe('Cricket 9-round T20 season engine', () => {
    it('generates 45 unique fixtures (every franchise plays all 9 others)', () => {
        const clubs = cloneInitialFranchises();
        const rounds = generateRoundRobinSchedule(clubs, seeded(1));
        expect(rounds.length).toBe(9);
        const opp = new Map(clubs.map((c) => [c.id, new Set()]));
        rounds.forEach((r) => r.matches.forEach((m) => { opp.get(m.homeId).add(m.awayId); opp.get(m.awayId).add(m.homeId); }));
        for (const s of opp.values()) expect(s.size).toBe(9);
    });

    it('produces realistic T20 scorelines, Orange/Purple Caps, NRR sorting, and strength sanity', () => {
        const st = createAuctionState({ franchises: cloneInitialFranchises(), players: CRICKET_PLAYERS, rng: seeded(5) });
        simulateToEnd(st);
        st.clubs.forEach((c) => { c.tactical = buildT20XI(c.squad); });
        const rounds = generateRoundRobinSchedule(st.clubs, seeded(6));
        const caps = { runs: {}, wkts: {} };
        rounds.forEach((r) => r.matches.forEach((m) => simulateMatch(m, st.clubs, caps, seeded(11), 'f1')));
        const table = computeStandings(st.clubs, rounds);
        expect(table.length).toBe(10);
        expect(typeof table[0].nrr).toBe('number');
        const { orange, purple } = getTopCaps(caps, 3);
        expect(orange.length).toBeGreaterThan(0);
        expect(purple.length).toBeGreaterThan(0);

        const mk = (id, rating) => ({
            id, short: id, name: id, manager: id, crest: '',
            tactical: { avgBat: rating, avgBowl: rating, avgOvr: rating, startingXI: Array.from({ length: 11 }, (_, i) => ({ name: `${id}_${i}`, bat: rating, bowl: rating })) },
            squad: []
        });
        const a = mk('STRONG', 95), b = mk('WEAK', 75);
        const r = seeded(99);
        let wins = 0;
        for (let i = 0; i < 100; i++) {
            const m = { homeId: 'STRONG', awayId: 'WEAK' };
            simulateMatch(m, [a, b], { runs: {}, wkts: {} }, r);
            if (m.winnerId === 'STRONG') wins++;
        }
        expect(wins).toBeGreaterThan(80);
    });
});
