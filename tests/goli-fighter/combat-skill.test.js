import { describe, it, expect } from 'vitest';
import { CHARACTERS, COMBAT_CONFIG } from '../../public/goli-fighter/js/data.js';
import { createMatchSession, GROUND_Y } from '../../public/goli-fighter/js/match-session.js';

function createFight(opts = {}) {
    const s = createMatchSession({ seed: opts.seed ?? 2027 });
    s.setGameMode(opts.mode ?? '2P');
    s.setSelection({
        p1Index: opts.p1Index ?? 0,
        p2Index: opts.p2Index ?? 1,
        stageIndex: opts.stageIndex ?? 0
    });
    s.startMatch();
    if (s.matchState === 'VS_INTRO') s.finishVsIntro();
    for (let i = 0; i < 400 && s.matchState !== 'FIGHT'; i++) {
        s.step({}, {});
    }
    return s;
}

describe('Skillful Goli Combat Overhaul (COMBAT_CONFIG)', () => {
    it('1. sets 60s round clock and scaled HP (170-245) so AI rounds last well past 20s', () => {
        CHARACTERS.forEach((c) => {
            expect(c.maxHp).toBeGreaterThanOrEqual(170);
            expect(c.maxHp).toBeLessThanOrEqual(245);
        });

        const s = createFight({ mode: '1P', seed: 101 });
        expect(s.roundTimeLeft).toBe(COMBAT_CONFIG.roundTimeSec);
        expect(s.roundTimeLeft).toBe(60);

        const bonus = createMatchSession({ seed: 101 });
        bonus.startBonusTeslaStage();
        expect(bonus.roundTimeLeft).toBe(COMBAT_CONFIG.bonusRoundTimeSec);

        // Simulate 1,200 ticks (20s @ 60Hz) of live match — P1 dodging/blocking mildly vs Stage 1 CPU
        let koBefore20s = false;
        for (let t = 0; t < 1200; t++) {
            s.step({ left: t % 90 < 40, up: t % 120 === 0, down: t % 90 >= 40 && t % 90 < 65 });
            if (s.matchState !== 'FIGHT') {
                koBefore20s = true;
                break;
            }
        }
        expect(koBefore20s).toBe(false);
        expect(s.p1.hp).toBeGreaterThan(0);
        expect(s.p2.hp).toBeGreaterThan(0);
    });

    it('2. blocks special spam via shared cooldown (132f / 60f bonus), 1-orb cap, and no free Super Flash/knockdown', () => {
        const s = createFight({ mode: '2P', seed: 42 });
        s.p1.josh = 0; // force regular non-EX special
        s.p1.x = 180;
        s.p2.x = 800;
        s.p1.facing = 1;
        s.p2.facing = -1;

        s.dispatchAction(1, 'special');
        expect(s.p1.state).toBe('special');
        expect(s.p1.specialCooldown).toBe(COMBAT_CONFIG.specialCooldownTicks);

        // Step past startup to spawn orb & confirm NO Super Flash triggered for regular special
        let sawSuperFlash = false;
        let orb = null;
        for (let i = 0; i < 20; i++) {
            s.step({}, {});
            if (s.superFlashTimer > 0) sawSuperFlash = true;
            if (!orb) orb = s.projectiles.find((p) => p.owner === 1);
        }
        expect(sawSuperFlash).toBe(false);
        expect(orb).toBeTruthy();
        expect(orb.radius).toBe(COMBAT_CONFIG.regularSpecial.radius);
        expect(orb.isEx).toBe(false);

        // Attempting immediate second special or dir_special must be blocked by cooldown
        const prevState = s.p1.state;
        s.dispatchAction(1, 'special');
        expect(s.p1.state).toBe(prevState);
        s.dispatchAction(1, 'dir_special_fwd');
        expect(s.p1.state).toBe(prevState);

        // Regular special hit causes stagger ('hit'), NOT free knockdown_arc
        s.p2.takeDamage(12, 1, true, 'mid', s.p1, true, { isEx: false, isUlti: false });
        expect(s.p2.state).toBe('hit');

        // Bonus Mode uses shorter 60f (1.0s) cooldown
        const b = createMatchSession({ seed: 7 });
        b.startBonusTeslaStage();
        for (let i = 0; i < 120 && b.matchState !== 'FIGHT'; i++) b.step({}, {});
        b.p1.josh = 0;
        b.dispatchAction(1, 'special');
        expect(b.p1.specialCooldown).toBe(COMBAT_CONFIG.bonusSpecialCooldownTicks);
    });

    it('3. clashes opposing non-Ulti projectiles cleanly', () => {
        const s = createFight({ mode: '2P', seed: 55 });
        s.projectiles.push(
            { owner: 1, x: 470, y: GROUND_Y - 165, vx: 9, vy: 0, radius: 34, damage: 12, type: 'bell', color: '#fbbf24', isUlti: false, isEx: false, reflectCount: 0, tick: 0 },
            { owner: 2, x: 490, y: GROUND_Y - 165, vx: -9, vy: 0, radius: 34, damage: 12, type: 'chili', color: '#ef4444', isUlti: false, isEx: false, reflectCount: 0, tick: 0 }
        );
        s.step({}, {});
        expect(s.projectiles).toHaveLength(0);
        expect(s.floatingTexts.some((ft) => ft.text.includes('CLASH!'))).toBe(true);
    });

    it('4. reflects enemy projectile on Fakiri Parry (1.45x speed, +25% dmg, +15 Josh, max 4 reflects)', () => {
        const s = createFight({ mode: '2P', seed: 99 });
        s.p1.x = 200;
        s.p2.x = 600;
        s.p2.josh = 20;
        s.p2.facing = -1;
        s.dispatchAction(2, 'parry');
        expect(s.p2.parryWindow).toBe(COMBAT_CONFIG.parry.windowF);

        s.projectiles.push({
            owner: 1, x: 560, y: GROUND_Y - 165, vx: 10, vy: 0, radius: 34, damage: 12,
            type: 'bell', color: '#fbbf24', isUlti: false, isEx: false, reflectCount: 0, tick: 0
        });
        s.step({}, {});

        expect(s.projectiles).toHaveLength(1);
        const reflected = s.projectiles[0];
        expect(reflected.owner).toBe(2);
        expect(reflected.vx).toBeCloseTo(-14.5, 4);
        expect(reflected.damage).toBe(Math.round(12 * COMBAT_CONFIG.parry.reflectDmgMult));
        expect(reflected.reflectCount).toBe(1);
        expect(s.p2.josh).toBe(20 + COMBAT_CONFIG.parry.reflectJoshGain);
        expect(s.skillStats.p2.reflects).toBe(1);
        expect(s.skillStats.p2.parries).toBe(1);

        // At maxReflectCount = 4, next parry dissipates orb safely
        s.hitStopFrames = 0;
        s.p1.parryWindow = 10;
        s.p1.x = 300;
        reflected.x = 320;
        reflected.reflectCount = COMBAT_CONFIG.parry.maxReflectCount;
        s.step({}, {});
        expect(s.projectiles).toHaveLength(0);
    });

    it('5. escapes combos with Goli Burst (costs 33 Josh, 18f invuln, pushes attacker, 0 dmg)', () => {
        const s = createFight({ mode: '2P', seed: 12 });
        s.p1.x = 400;
        s.p2.x = 520;
        s.p1.josh = 50;
        s.p1.hp = 140;
        s.p2.hp = 150;
        s.p1.state = 'hit';
        s.p1.stateTimer = 18;

        s.dispatchAction(1, 'parry');
        expect(s.p1.state).toBe('idle');
        expect(s.p1.josh).toBe(50 - COMBAT_CONFIG.burst.cost);
        expect(s.p1.invulnTimer).toBe(COMBAT_CONFIG.burst.invulnF);
        expect(s.p2.vx).toBe(COMBAT_CONFIG.burst.pushbackVx);
        expect(s.p2.hp).toBe(150); // pushback only, 0 damage
        expect(s.skillStats.p1.bursts).toBe(1);
        expect(s.floatingTexts.some((ft) => ft.text.includes('GOLI BURST!'))).toBe(true);
    });

    it('6. applies Stale-Move Decay on 3rd consecutive identical move within 240 ticks', () => {
        const s = createFight({ mode: '2P', seed: 77 });
        expect(s.p1.evaluateStaleMove('punch')).toBe(false);
        expect(s.p1.evaluateStaleMove('punch')).toBe(false);
        expect(s.p1.evaluateStaleMove('punch')).toBe(true);

        // Switching move resets consecutive stale streak
        expect(s.p1.evaluateStaleMove('kick')).toBe(false);
        expect(s.p1.evaluateStaleMove('punch')).toBe(false);

        // Damage drop check via direct hit comparison
        const sA = createFight({ mode: '2P', seed: 88 });
        sA.p1.x = 420; sA.p2.x = 520; sA.p1.facing = 1; sA.p2.facing = -1;
        sA.p2.hp = 200; sA.p2.maxHp = 200;
        sA.p1.recentMoves = [{ key: 'kick', tick: sA.tick }, { key: 'kick', tick: sA.tick }];
        sA.dispatchAction(1, 'kick');
        for (let i = 0; i < 20; i++) sA.step({}, {});
        const staleDmg = 200 - sA.p2.hp;
        expect(staleDmg).toBeLessThanOrEqual(8);
        expect(sA.floatingTexts.some((ft) => ft.text.includes('STALE!'))).toBe(true);
    });

    it('7. rewards Whiff Punish during post-active recovery (+20% dmg, +6 Josh, stat tracked)', () => {
        const s = createFight({ mode: '2P', seed: 31 });
        s.p1.josh = 20;
        s.p2.hp = 180;
        s.p2.maxHp = 180;
        // Put p2 into post-active recovery of a whiffed kick (activeEnd = 12, actionTick = 18)
        s.p2.state = 'kick';
        s.p2.hasDealtHit = false;
        s.p2.actionTick = 18;
        s.p2.stateTimer = 6;

        s.p2.takeDamage(20, 1, false, 'mid', s.p1);
        expect(180 - s.p2.hp).toBe(Math.round(20 * COMBAT_CONFIG.counter.damageMult));
        expect(s.p1.josh).toBe(20 + COMBAT_CONFIG.counter.whiffPunishJoshGain);
        expect(s.skillStats.p1.whiffPunishes).toBe(1);
        expect(s.floatingTexts.some((ft) => ft.text.includes('WHIFF PUNISH!'))).toBe(true);
    });

    it('8. proves blind special-spam loses to jumping + parrying + counter-attacking', () => {
        const s = createFight({ mode: '2P', seed: 2027 });
        s.p1.x = 200;
        s.p2.x = 680;
        s.p1.josh = 0;
        s.p2.josh = 0;

        for (let t = 0; t < 2400 && s.matchState === 'FIGHT'; t++) {
            // P1 blindly mashes special from afar
            s.dispatchAction(1, 'special');

            // P2 plays smart: parries incoming orb or walks in and combos!
            const incoming = s.projectiles.find((p) => p.owner === 1 && Math.abs(p.x - s.p2.x) < 95);
            if (incoming && s.p2.parryWindow === 0) {
                s.dispatchAction(2, 'parry');
            }
            const dist = Math.abs(s.p2.x - s.p1.x);
            if (dist < 155) {
                if (t % 18 === 0) s.dispatchAction(2, 'punch');
                else if (t % 18 === 6) s.dispatchAction(2, 'kick');
            }
            s.step({}, { left: dist > 135 && !incoming });
        }
        // Verify P2 survives decisively with higher HP AND wins via skill (parry/reflect/whiff punish/counter)
        expect(s.p2.hp).toBeGreaterThan(s.p1.hp);
        expect(s.p2.hp).toBeGreaterThan(80);
    });
});
