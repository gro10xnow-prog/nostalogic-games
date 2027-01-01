import { describe, it, expect } from 'vitest';
import { buildTacticalFormation, applySquadSwap, getLegalFormations } from '../../public/superleague/js/formation.js';
import { getPurseGuardInfo, reconcileClubLedger } from '../../public/superleague/js/purse-guard.js';

function makeSquad() {
    return [
        { id: 'gk1', name: 'Buffon', pos: 'GK', ovr: 94, boughtPrice: 140 },
        { id: 'gk2', name: 'Neuer', pos: 'GK', ovr: 92, boughtPrice: 120 },
        { id: 'd1', name: 'Maldini', pos: 'DEF', ovr: 95, boughtPrice: 160 },
        { id: 'd2', name: 'Nesta', pos: 'DEF', ovr: 91, boughtPrice: 110 },
        { id: 'd3', name: 'Ramos', pos: 'DEF', ovr: 90, boughtPrice: 100 },
        { id: 'd4', name: 'Cafu', pos: 'DEF', ovr: 90, boughtPrice: 95 },
        { id: 'd5', name: 'Puyol', pos: 'DEF', ovr: 88, boughtPrice: 80 },
        { id: 'm1', name: 'Zidane', pos: 'MID', ovr: 95, boughtPrice: 180 },
        { id: 'm2', name: 'Xavi', pos: 'MID', ovr: 92, boughtPrice: 120 },
        { id: 'm3', name: 'Iniesta', pos: 'MID', ovr: 92, boughtPrice: 120 },
        { id: 'm4', name: 'Modric', pos: 'MID', ovr: 90, boughtPrice: 95 },
        { id: 'f1', name: 'Messi', pos: 'FWD', ovr: 97, boughtPrice: 220 },
        { id: 'f2', name: 'Pele', pos: 'FWD', ovr: 96, boughtPrice: 200 },
        { id: 'f3', name: 'Henry', pos: 'FWD', ovr: 91, boughtPrice: 110 },
        { id: 'f4', name: 'Saka', pos: 'FWD', ovr: 87, boughtPrice: 65 }
    ];
}

describe('Super League formation & purse guard engines', () => {
    it('builds a legal XI with 1 GK, 3-5 DEF, 3-5 MID, 1-4 FWD and segregates bench', () => {
        const squad = makeSquad();
        const tac = buildTacticalFormation(squad);
        expect(tac.startingXI.length).toBe(11);
        expect(tac.bench.length).toBe(4);
        expect(tac.startingGK.pos).toBe('GK');
        expect(tac.startingDefs.length).toBeGreaterThanOrEqual(3);
        expect(tac.startingDefs.length).toBeLessThanOrEqual(5);
        expect(tac.startingMids.length).toBeGreaterThanOrEqual(3);
        expect(tac.startingMids.length).toBeLessThanOrEqual(5);
        expect(tac.startingFwds.length).toBeGreaterThanOrEqual(1);
        expect(tac.startingFwds.length).toBeLessThanOrEqual(4);
        expect(getLegalFormations(squad)).toContain('4-3-3');
    });

    it('honors legal preferredFormation and rejects illegal swaps', () => {
        const club = { id: 'c1', purse: 85, squad: makeSquad() };
        club.tactical = buildTacticalFormation(club.squad, '4-3-3');
        expect(club.tactical.formation).toBe('4-3-3');

        // Reject GK <-> outfield swap
        const badGk = applySquadSwap(club, 'Buffon', 'Puyol');
        expect(badGk.ok).toBe(false);

        // Allow GK <-> GK swap
        const okGk = applySquadSwap(club, 'Buffon', 'Neuer');
        expect(okGk.ok).toBe(true);
        expect(club.tactical.startingGK.name).toBe('Neuer');

        // Allow valid DEF <-> FWD swap changing 4-3-3 -> 5-3-2
        const okForm = applySquadSwap(club, 'Henry', 'Puyol');
        expect(okForm.ok).toBe(true);
        expect(club.tactical.formation).toBe('5-3-2');
    });

    it('enforces purse guard reserves, final-slot GK mandate, and exact 2,000 pts reconciliation', () => {
        const emptyClub = { id: 'c1', purse: 2000, squad: [] };
        const g = getPurseGuardInfo(emptyClub, { pos: 'FWD' });
        expect(g.allowed).toBe(true);
        expect(g.reserveNeeded).toBe(14 * 65);
        expect(g.maxBid).toBe(2000 - 14 * 65);

        const noGk14 = {
            id: 'c2',
            purse: 300,
            squad: Array.from({ length: 14 }, (_, i) => ({ id: `d${i}`, name: `D${i}`, pos: 'DEF', ovr: 84, boughtPrice: 65 }))
        };
        expect(getPurseGuardInfo(noGk14, { pos: 'FWD' }).allowed).toBe(false);
        expect(getPurseGuardInfo(noGk14, { pos: 'GK' }).allowed).toBe(true);

        const fullClub = { id: 'c3', purse: 85, squad: makeSquad() };
        expect(getPurseGuardInfo(fullClub, { pos: 'MID' }).allowed).toBe(false);
        expect(reconcileClubLedger(fullClub).balanced).toBe(true);
        expect(reconcileClubLedger({ ...fullClub, purse: 84 }).balanced).toBe(false);
    });
});
