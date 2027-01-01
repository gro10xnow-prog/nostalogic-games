import { describe, it, expect } from 'vitest';
import { buildT20XI, applyCricketSwap } from '../../public/cricket-auction/js/formation.js';
import { getPurseGuardInfo, reconcileFranchiseLedger } from '../../public/cricket-auction/js/purse-guard.js';

function makeSquad() {
    return [
        { id: 'w1', name: 'Dhoni', role: 'WK', ovr: 95, bat: 94, bowl: 18, boughtPrice: 160 },
        { id: 'w2', name: 'Buttler', role: 'WK', ovr: 93, bat: 95, bowl: 12, boughtPrice: 140 },
        { id: 'b1', name: 'Kohli', role: 'BAT', ovr: 96, bat: 97, bowl: 25, boughtPrice: 160 },
        { id: 'b2', name: 'Sachin', role: 'BAT', ovr: 96, bat: 97, bowl: 42, boughtPrice: 160 },
        { id: 'b3', name: 'Tamim', role: 'BAT', ovr: 90, bat: 91, bowl: 12, boughtPrice: 110 },
        { id: 'b4', name: 'Lara', role: 'BAT', ovr: 94, bat: 96, bowl: 16, boughtPrice: 150 },
        { id: 'b5', name: 'Babar', role: 'BAT', ovr: 92, bat: 93, bowl: 15, boughtPrice: 130 },
        { id: 'a1', name: 'Shakib', role: 'ALL', ovr: 95, bat: 90, bowl: 93, boughtPrice: 160 },
        { id: 'a2', name: 'Stokes', role: 'ALL', ovr: 92, bat: 90, bowl: 86, boughtPrice: 130 },
        { id: 'a3', name: 'Russell', role: 'ALL', ovr: 92, bat: 94, bowl: 83, boughtPrice: 130 },
        { id: 'bw1', name: 'Wasim', role: 'BOWL', ovr: 96, bat: 56, bowl: 98, boughtPrice: 160 },
        { id: 'bw2', name: 'Bumrah', role: 'BOWL', ovr: 96, bat: 30, bowl: 98, boughtPrice: 160 },
        { id: 'bw3', name: 'Murali', role: 'BOWL', ovr: 96, bat: 28, bowl: 98, boughtPrice: 150 },
        { id: 'bw4', name: 'Rashid', role: 'BOWL', ovr: 95, bat: 68, bowl: 96, boughtPrice: 50 },
        { id: 'bw5', name: 'Mustafizur', role: 'BOWL', ovr: 92, bat: 28, bowl: 93, boughtPrice: 50 }
    ];
}

describe('Cricket T20 XI law & purse guard', () => {
    it('builds a legal 11 XI + 4 Impact Subs with >= 5 bowling options and reconciles 2,000 Cr', () => {
        const club = { id: 'f1', purse: 0, squad: makeSquad() };
        const tac = buildT20XI(club.squad);
        expect(tac.legal).toBe(true);
        expect(tac.startingXI.length).toBe(11);
        expect(tac.bench.length).toBe(4);
        expect(tac.bowlingOptions).toBeGreaterThanOrEqual(5);
        expect(reconcileFranchiseLedger(club).balanced).toBe(true);
    });

    it('rejects illegal swaps dropping WK to 0 and allows valid swaps', () => {
        const club = { id: 'f1', purse: 0, squad: makeSquad() };
        club.tactical = buildT20XI(club.squad, 'Balanced');
        expect(applyCricketSwap(club, 'Dhoni', 'Mustafizur').ok).toBe(false);
        expect(applyCricketSwap(club, 'Dhoni', 'Buttler').ok).toBe(true);
    });

    it('enforces 50 Cr per-slot reserve, role caps, and final-slot WK mandate', () => {
        const empty = { id: 'f1', purse: 2000, squad: [] };
        expect(getPurseGuardInfo(empty, { role: 'BAT' }).maxBid).toBe(2000 - 14 * 50);

        const noWk14 = {
            id: 'f2', purse: 500,
            squad: Array.from({ length: 14 }, (_, i) => ({ id: `x${i}`, role: i < 7 ? 'BAT' : 'BOWL', ovr: 85 }))
        };
        expect(getPurseGuardInfo(noWk14, { role: 'BAT' }).allowed).toBe(false);
        expect(getPurseGuardInfo(noWk14, { role: 'WK' }).allowed).toBe(true);
    });
});
