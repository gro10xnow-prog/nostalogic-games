import { describe, it, expect } from 'vitest';
import {
    createMatchSession,
    GROUND_Y,
    MAX_PARTICLES,
    MAX_HIT_SPARKS,
    MAX_FLOATING_TEXTS,
    MAX_PROJECTILES,
    MAX_DEBRIS
} from '../../public/goli-fighter/js/match-session.js';
import { CHARACTERS, COMBAT_CONFIG } from '../../public/goli-fighter/js/data.js';

function createFightSession(opts = {}) {
    const session = createMatchSession({ seed: opts.seed ?? 1337 });
    if (opts.mode) session.setGameMode(opts.mode);
    if (opts.p1Index !== undefined || opts.p2Index !== undefined || opts.stageIndex !== undefined) {
        session.setSelection({
            p1Index: opts.p1Index ?? 0,
            p2Index: opts.p2Index ?? 1,
            stageIndex: opts.stageIndex ?? 0
        });
    }
    session.startMatch();
    if (session.matchState === 'VS_INTRO') {
        session.finishVsIntro();
    }
    // Advance through VS_INTRO / INTRO into FIGHT
    for (let i = 0; i < 400 && session.matchState !== 'FIGHT'; i++) {
        session.step({}, {});
    }
    return session;
}

describe('Goli Fighter MatchSession (headless Node simulation)', () => {
    it('1. produces bit-identical seeded determinism over 300 ticks', () => {
        const run = () => {
            const s = createFightSession({ seed: 1337, mode: '1P', p1Index: 0, p2Index: 1 });
            for (let t = 0; t < 300; t++) {
                if (t === 10) s.dispatchAction(1, 'punch');
                if (t === 45) s.dispatchAction(1, 'kick');
                if (t === 90) s.dispatchAction(1, 'special');
                const input = { right: t % 60 < 25, left: t % 60 >= 45, up: t === 120, down: false };
                s.step(input);
            }
            const snap = s.getSnapshot();
            return {
                tick: snap.tick,
                rngState: s.rng.getState(),
                p1x: snap.p1.x,
                p1hp: snap.p1.hp,
                p1josh: snap.p1.josh,
                p2x: snap.p2.x,
                p2hp: snap.p2.hp,
                p2josh: snap.p2.josh,
                score: snap.arcadeScore
            };
        };

        const a = run();
        const b = run();
        expect(a).toEqual(b);
    });

    it('2. buffers attacks for 8 frames during recovery and auto-fires on completion', () => {
        const s = createFightSession({ seed: 42, mode: '2P', p1Index: 0, p2Index: 1 });
        s.p1.x = 300;
        s.p2.x = 700;
        s.dispatchAction(1, 'punch');
        expect(s.p1.state).toBe('punch');

        // Step near end of punch recovery so 8-frame buffer spans into idle
        while (s.p1.state === 'punch' && s.p1.stateTimer > 3) {
            s.step({}, {});
        }
        s.dispatchAction(1, 'kick');
        expect(s.p1.bufferedAttack).toBe('kick');
        expect(s.p1.bufferTimer).toBe(8);

        let kickedAutomatically = false;
        for (let i = 0; i < 10; i++) {
            s.step({}, {});
            if (s.p1.state === 'kick') {
                kickedAutomatically = true;
                break;
            }
        }
        expect(kickedAutomatically).toBe(true);
    });

    it('3. executes gatling cancel chain (punch -> kick -> special)', () => {
        const s = createFightSession({ seed: 101, mode: '2P', p1Index: 0, p2Index: 1 });
        s.p1.x = 420;
        s.p2.x = 520;
        s.p1.facing = 1;
        s.p2.facing = -1;
        s.p1.y = GROUND_Y;
        s.p2.y = GROUND_Y;
        s.p1.josh = 100;

        s.dispatchAction(1, 'punch');
        for (let i = 0; i < 20 && !s.p1.canCancel; i++) {
            s.step({}, {});
        }
        expect(s.p1.canCancel).toBe(true);
        const punchRemaining = s.p1.stateTimer;
        expect(punchRemaining).toBeGreaterThan(0);

        s.dispatchAction(1, 'kick');
        expect(s.p1.state).toBe('kick');

        for (let i = 0; i < 25 && !s.p1.canCancel; i++) {
            s.step({}, {});
        }
        expect(s.p1.canCancel).toBe(true);
        s.dispatchAction(1, 'special');
        expect(s.p1.state).toBe('special');
    });

    it('4. applies Counter-Hit (1.2x damage, +2 hitstop, COUNTER HIT! callout)', () => {
        const baseSession = createFightSession({ seed: 7, mode: '2P', p1Index: 0, p2Index: 1 });
        baseSession.p2.hp = 200;
        baseSession.p2.maxHp = 200;
        baseSession.p2.state = 'idle';
        baseSession.p2.takeDamage(20, 1, false, 'mid', baseSession.p1);
        const normalDmg = 200 - baseSession.p2.hp;

        const chSession = createFightSession({ seed: 7, mode: '2P', p1Index: 0, p2Index: 1 });
        chSession.p2.hp = 200;
        chSession.p2.maxHp = 200;
        chSession.p2.state = 'punch';
        chSession.p2.hasDealtHit = false;
        chSession.hitStopFrames = 0;
        chSession.p2.takeDamage(20, 1, false, 'mid', chSession.p1);
        const counterDmg = 200 - chSession.p2.hp;

        expect(normalDmg).toBe(20);
        expect(counterDmg).toBe(Math.round(20 * 1.2));
        expect(chSession.hitStopFrames).toBeGreaterThanOrEqual(2);
        expect(chSession.floatingTexts.some((ft) => ft.text.includes('COUNTER HIT!'))).toBe(true);
    });

    it('5. drains guardMeter on block, regenerates when idle, and triggers Guard Crush (28F)', () => {
        const s = createFightSession({ seed: 9, mode: '2P', p1Index: 0, p2Index: 1 });
        s.p2.isBlocking = true;
        s.p2.state = 'idle';
        const startGuard = s.p2.guardMeter;
        expect(startGuard).toBe(100);

        // Single blocked hit drains guardMeter
        s.p2.takeDamage(20, 1, false, 'mid', s.p1);
        expect(s.p2.guardMeter).toBeLessThan(startGuard);
        const drainedGuard = s.p2.guardMeter;

        // Idle regen restores guardMeter
        s.p2.isBlocking = false;
        for (let i = 0; i < 60; i++) {
            s.step({}, {});
        }
        expect(s.p2.guardMeter).toBeGreaterThan(drainedGuard);

        // Deplete guardMeter to trigger Guard Crush (28F heavy hitstun)
        s.p2.isBlocking = true;
        s.p2.guardMeter = 10;
        s.p2.takeDamage(20, 1, false, 'mid', s.p1);
        expect(s.p2.state).toBe('hit');
        expect(s.p2.stateTimer).toBe(28);
        expect(s.p2.hitTier).toBe('heavy');
        expect(s.p2.guardMeter).toBe(s.p2.maxGuard);
        expect(s.floatingTexts.some((ft) => ft.text.includes('GUARD CRUSH!'))).toBe(true);
    });

    it('6. handles Fakiri Parry (0 damage, +20 Josh, attacker stun)', () => {
        const s = createFightSession({ seed: 11, mode: '2P', p1Index: 0, p2Index: 1 });
        s.p2.hp = 100;
        s.p2.josh = 30;
        s.p1.state = 'punch';
        s.dispatchAction(2, 'parry');
        expect(s.p2.parryWindow).toBe(COMBAT_CONFIG.parry.windowF);

        s.p2.takeDamage(25, 1, true, 'mid', s.p1);
        expect(s.p2.hp).toBe(100);
        expect(s.p2.josh).toBe(30 + COMBAT_CONFIG.parry.meleeJoshGain);
        expect(s.p1.state).toBe('hit');
        expect(s.p1.stateTimer).toBe(COMBAT_CONFIG.parry.meleeStunF);
        expect(s.floatingTexts.some((ft) => ft.text.includes('FAKIRI PARRY!'))).toBe(true);
    });

    it('7. spawns Game BABA Arif drone projectile (vx = facing * 12.5) and Overclocked Reflex (+4 Josh)', () => {
        const arifIdx = CHARACTERS.findIndex((c) => c.id === 'game_baba');
        expect(arifIdx).toBeGreaterThanOrEqual(0);
        const s = createFightSession({ seed: 13, mode: '2P', p1Index: arifIdx, p2Index: 1 });
        s.p1.x = 120;
        s.p2.x = 850;
        s.p1.facing = 1;
        s.p2.facing = -1;
        s.p1.josh = 50;

        s.dispatchAction(1, 'dir_special_fwd');
        let drone = null;
        for (let i = 0; i < 40; i++) {
            s.step({}, {});
            drone = s.projectiles.find((p) => p.type === 'drone');
            if (drone) break;
        }
        expect(drone).toBeTruthy();
        expect(drone.vx).toBeCloseTo(s.p1.facing * 12.5, 5);

        // Verify Overclocked Reflex passive (+4 Josh on special projectile hit)
        s.p1.josh = 40;
        s.p2.invulnTimer = 0;
        s.p2.isBlocking = false;
        s.p2.takeDamage(15, 1, false, 'mid', s.p1, true);
        expect(s.p1.josh).toBe(44);
    });

    it('8. survives 1,000-tick AI stress test within bounds, zero NaN, and entity caps', () => {
        const s = createFightSession({ seed: 999, mode: '1P', p1Index: 0, p2Index: 1 });
        for (let t = 0; t < 1000; t++) {
            const input = {
                left: t % 50 < 10,
                right: t % 50 >= 10 && t % 50 < 35,
                up: t % 70 === 0,
                down: t % 90 < 10
            };
            if (t % 25 === 5) s.dispatchAction(1, 'punch');
            if (t % 33 === 0) s.dispatchAction(1, 'kick');
            if (t % 55 === 0) s.dispatchAction(1, 'special');

            s.step(input);

            expect(Number.isNaN(s.p1.x)).toBe(false);
            expect(Number.isNaN(s.p1.y)).toBe(false);
            expect(Number.isNaN(s.p1.hp)).toBe(false);
            expect(Number.isNaN(s.p1.josh)).toBe(false);
            expect(Number.isNaN(s.p1.guardMeter)).toBe(false);
            expect(Number.isNaN(s.p2.x)).toBe(false);
            expect(Number.isNaN(s.p2.hp)).toBe(false);
            expect(s.p1.x).toBeGreaterThanOrEqual(55);
            expect(s.p1.x).toBeLessThanOrEqual(905);
            expect(s.p2.x).toBeGreaterThanOrEqual(55);
            expect(s.p2.x).toBeLessThanOrEqual(905);
            expect(s.particles.length).toBeLessThanOrEqual(MAX_PARTICLES);
            expect(s.hitSparks.length).toBeLessThanOrEqual(MAX_HIT_SPARKS);
            expect(s.floatingTexts.length).toBeLessThanOrEqual(MAX_FLOATING_TEXTS);
            expect(s.projectiles.length).toBeLessThanOrEqual(MAX_PROJECTILES);
            expect(s.debrisList.length).toBeLessThanOrEqual(MAX_DEBRIS);
        }
    });

    it('9. drives Bonus Bangla Tesla 4-tier destruction and 8-stage Arcade/Tournament ladders ending at borobhai', () => {
        const s = createMatchSession({ seed: 2027 });
        s.startBonusTeslaStage();
        expect(s.isBonusStage).toBe(true);
        const maxHp = s.bonusTesla.maxHp;
        const stepDmg = Math.ceil(maxHp * 0.26);

        s.damageBonusBanglaTesla(stepDmg, s.p1);
        expect(s.bonusTesla.stage75).toBe(true);
        expect(s.debrisList.length).toBeGreaterThan(0);

        s.damageBonusBanglaTesla(stepDmg, s.p1);
        expect(s.bonusTesla.stage50).toBe(true);

        s.damageBonusBanglaTesla(stepDmg, s.p1);
        expect(s.bonusTesla.stage25).toBe(true);

        s.damageBonusBanglaTesla(maxHp, s.p1);
        expect(s.bonusTesla.stage0).toBe(true);

        s.buildArcadeLadder(0);
        expect(s.arcadeOpponents).toHaveLength(8);
        expect(CHARACTERS[s.arcadeOpponents[7]].id).toBe('borobhai');

        s.buildTournamentLadder(0);
        expect(s.arcadeOpponents).toHaveLength(8);
        expect(CHARACTERS[s.arcadeOpponents[7]].id).toBe('borobhai');
    });
});
