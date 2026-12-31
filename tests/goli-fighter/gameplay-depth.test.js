import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { getRoster, getFighterProfile } from '../../public/goli-fighter/js/fighter-catalog.js';
import { createMatchSession, GROUND_Y } from '../../public/goli-fighter/js/match-session.js';
import { computeAIInput } from '../../public/goli-fighter/js/ai.js';

function createFight(p1Id, p2Id, seed = 4242, mode = '2P') {
    const roster = getRoster();
    const p1Idx = roster.findIndex((c) => c.id === p1Id);
    const p2Idx = roster.findIndex((c) => c.id === p2Id);
    const s = createMatchSession({ seed });
    s.setGameMode(mode);
    s.setSelection({ p1Index: p1Idx, p2Index: p2Idx, stageIndex: 0 });
    s.startMatch();
    if (s.matchState === 'VS_INTRO') s.finishVsIntro();
    for (let i = 0; i < 400 && s.matchState !== 'FIGHT'; i++) {
        s.step({}, {});
    }
    return s;
}

describe('Signature directional specials for 4 newer fighters', () => {
    it('1. phatakeshto dir_special_fwd has armor and hits overhead (beats crouch-block)', () => {
        const s = createFight('phatakeshto', 'kader');
        s.p1.x = 380;
        s.p2.x = 520;
        s.p1.facing = 1;
        s.p2.facing = -1;
        s.p2.hp = 100;

        s.dispatchAction(1, 'dir_special_fwd');
        expect(s.p1.armorActive).toBe(true);
        for (let i = 0; i < 20; i++) {
            s.step({}, { down: true }); // p2 crouch-blocks
        }
        // Overhead deals full damage (far more than chip <= 3)
        expect(100 - s.p2.hp).toBeGreaterThan(8);
    });

    it('2. shesh_alam dir_special_down spawns low icy shock projectile (vx = facing * 10.5)', () => {
        const s = createFight('shesh_alam', 'kader');
        s.p1.x = 160;
        s.p2.x = 840;
        s.p1.facing = 1;
        s.p2.facing = -1;

        s.dispatchAction(1, 'dir_special_down');
        let proj = null;
        for (let i = 0; i < 25; i++) {
            s.step({}, {});
            proj = s.projectiles.find((p) => p.owner === 1);
            if (proj) break;
        }
        expect(proj).toBeTruthy();
        expect(proj.type).toBe('shock');
        expect(proj.color).toBe('#38bdf8');
        expect(proj.isLow).toBe(true);
        expect(proj.vx).toBeCloseTo(10.5, 5);
    });

    it('3. escobar dir_special_fwd hits low (beats stand-block, blocked by crouch-block)', () => {
        // Stand-block gets hit for full damage
        const standMatch = createFight('escobar', 'kader');
        standMatch.p1.x = 380;
        standMatch.p2.x = 515;
        standMatch.p1.facing = 1;
        standMatch.p2.facing = -1;
        standMatch.p2.hp = 100;
        standMatch.dispatchAction(1, 'dir_special_fwd');
        for (let i = 0; i < 20; i++) {
            standMatch.step({}, { right: true }); // stand-block
        }
        const standDmg = 100 - standMatch.p2.hp;
        expect(standDmg).toBeGreaterThan(8);

        // Crouch-block reduces to chip damage only
        const crouchMatch = createFight('escobar', 'kader');
        crouchMatch.p1.x = 380;
        crouchMatch.p2.x = 515;
        crouchMatch.p1.facing = 1;
        crouchMatch.p2.facing = -1;
        crouchMatch.p2.hp = 100;
        crouchMatch.dispatchAction(1, 'dir_special_fwd');
        for (let i = 0; i < 20; i++) {
            crouchMatch.step({}, { down: true }); // crouch-block
        }
        const crouchDmg = 100 - crouchMatch.p2.hp;
        expect(crouchDmg).toBeLessThanOrEqual(4);
        expect(standDmg).toBeGreaterThan(crouchDmg);
    });

    it('4. baba_dewan dir_special_fwd has armor and lands melee damage', () => {
        const s = createFight('baba_dewan', 'kader');
        s.p1.x = 380;
        s.p2.x = 520;
        s.p1.facing = 1;
        s.p2.facing = -1;
        s.p2.hp = 100;

        s.dispatchAction(1, 'dir_special_fwd');
        expect(s.p1.armorActive).toBe(true);
        for (let i = 0; i < 20; i++) {
            s.step({}, {});
        }
        expect(100 - s.p2.hp).toBeGreaterThan(8);
    });
});

describe('AI Archetypes & Smart High/Low Blocking', () => {
    it('5. removes all char.id checks from ai.js and assigns valid aiArchetype to all 13 fighters', () => {
        const aiSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/goli-fighter/js/ai.js'), 'utf8');
        expect(/char\.id\s*[!=]==?/.test(aiSrc)).toBe(false);

        const valid = new Set(['rushdown', 'zoner', 'counter', 'brawler', 'boss']);
        getRoster().forEach((c) => {
            expect(valid.has(getFighterProfile(c).aiArchetype)).toBe(true);
        });
    });

    it('6. stand-blocks (holds back, not down) against airborne jump-in attacks', () => {
        const s = createFight('kader', 'baba_dewan', 7, '1P');
        s.p1.x = 400;
        s.p2.x = 500;
        s.p1.facing = 1;
        s.p2.facing = -1;
        s.p1.y = GROUND_Y - 80;
        s.p1.state = 'air_punch';

        // Force guard mode on AI so decision is deterministic without RNG flake
        s.p2._ai = { mode: 'guard', timer: 10, guardCool: 0 };
        const inp = computeAIInput(s.p2, s.p1, s);
        expect(inp.right).toBe(true); // holding back while facing left
        expect(inp.down).toBe(false);
    });

    it('7. differentiates zoner (game_baba) vs rushdown (rupa) spacing and projectile cadence', () => {
        const measure = (p2Id) => {
            const s = createFight('kader', p2Id, 4242, '1P');
            let sumDist = 0;
            let projSeen = 0;
            const seenSet = new Set();
            for (let t = 0; t < 240; t++) {
                s.step({}, null);
                sumDist += Math.abs(s.p1.x - s.p2.x);
                for (const p of s.projectiles) {
                    if (p.owner === 2 && !seenSet.has(p)) {
                        seenSet.add(p);
                        projSeen++;
                    }
                }
            }
            return { avgDist: sumDist / 240, projSeen };
        };

        const zoner = measure('game_baba');
        const rushdown = measure('rupa');
        expect(zoner.avgDist).toBeGreaterThan(rushdown.avgDist);
        expect(zoner.projSeen).toBeGreaterThanOrEqual(rushdown.projSeen);
    });
});
