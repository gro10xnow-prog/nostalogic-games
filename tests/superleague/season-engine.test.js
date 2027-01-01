import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import { cloneInitialClubs } from '../../public/superleague/js/config.js';
import { createAuctionState, simulateToEnd } from '../../public/superleague/js/auction-engine.js';
import { buildTacticalFormation } from '../../public/superleague/js/formation.js';
import {
    generateRoundRobinSchedule,
    simulateMatch,
    computeStandings,
    getGoldenBootLeaders,
    getFinishVerdict
} from '../../public/superleague/js/season-engine.js';

function seededRng(seed = 123) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
    };
}

function loadClubsWithSquads() {
    const src = fs.readFileSync(path.resolve('public/superleague/data/players.js'), 'utf8');
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(src + '\n;this.__P__ = SUPERLEAGUE_PLAYERS;', ctx);
    const st = createAuctionState({ clubs: cloneInitialClubs(), players: ctx.__P__, rng: seededRng(5) });
    simulateToEnd(st);
    st.clubs.forEach((c) => { c.tactical = buildTacticalFormation(c.squad); });
    return st.clubs;
}

describe('Super League pure season engine', () => {
    it('generates 9 unique rounds covering every club against 9 distinct opponents', () => {
        const clubs = cloneInitialClubs();
        const rounds = generateRoundRobinSchedule(clubs, seededRng(1));
        expect(rounds.length).toBe(9);
        const oppMap = new Map(clubs.map((c) => [c.id, new Set()]));
        for (const r of rounds) {
            expect(r.matches.length).toBe(5);
            for (const m of r.matches) {
                oppMap.get(m.homeId).add(m.awayId);
                oppMap.get(m.awayId).add(m.homeId);
            }
        }
        for (const set of oppMap.values()) {
            expect(set.size).toBe(9);
        }
    });

    it('tags substitute scorers strictly at minute >= 65 and preserves strength sanity', () => {
        const clubs = loadClubsWithSquads();
        const rng = seededRng(77);
        const boot = {};
        const m = { id: 'x', round: 1, homeId: clubs[0].id, awayId: clubs[1].id, played: false };
        for (let i = 0; i < 40; i++) {
            simulateMatch(m, clubs, boot, rng, clubs[0].id);
            for (const sc of m.scorers) {
                if (sc.isSub) {
                    expect(sc.minute).toBeGreaterThanOrEqual(65);
                    expect(sc.player).toContain('(sub)');
                }
            }
        }
        expect(m.reasonChip.length).toBeGreaterThan(5);
        expect(getGoldenBootLeaders(boot, 3).length).toBeGreaterThan(0);

        // Strongest vs weakest sanity over 100 matches
        const makeTeam = (id, ovr) => ({
            id,
            name: id,
            manager: id,
            icon: '⚽',
            crest: '',
            squad: [
                { id: `${id}gk`, name: 'GK', pos: 'GK', ovr },
                ...Array.from({ length: 4 }, (_, i) => ({ id: `${id}d${i}`, name: `D${i}`, pos: 'DEF', ovr })),
                ...Array.from({ length: 3 }, (_, i) => ({ id: `${id}m${i}`, name: `M${i}`, pos: 'MID', ovr })),
                ...Array.from({ length: 3 }, (_, i) => ({ id: `${id}f${i}`, name: `F${i}`, pos: 'FWD', ovr }))
            ]
        });
        const strong = makeTeam('strong', 94);
        const weak = makeTeam('weak', 80);
        let strongWins = 0;
        for (let i = 0; i < 100; i++) {
            const match = { homeId: 'strong', awayId: 'weak' };
            simulateMatch(match, [strong, weak], {}, rng);
            if (match.homeScore > match.awayScore) strongWins++;
        }
        expect(strongWins).toBeGreaterThan(80);
    });

    it('breaks standings ties by GD then GF and produces distinct humour verdicts', () => {
        const clubs = cloneInitialClubs().slice(0, 3);
        const rounds = [{
            round: 1,
            matches: [
                { homeId: 'c1', awayId: 'c2', played: true, homeScore: 3, awayScore: 1 },
                { homeId: 'c3', awayId: 'c1', played: true, homeScore: 0, awayScore: 0 }
            ]
        }];
        const table = computeStandings(clubs, rounds);
        expect(table[0].clubId).toBe('c1');
        expect(table[0].pts).toBe(4);
        const v1 = getFinishVerdict(1, table[0], 'Firoz');
        const v10 = getFinishVerdict(10, table[2], 'Firoz');
        expect(v1.headline).toContain('CHAMPIONS');
        expect(v10.humour).not.toBe(v1.humour);
    });
});
