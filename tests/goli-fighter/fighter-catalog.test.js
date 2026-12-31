import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import {
    getRoster,
    getFighterById,
    getFighterProfile,
    getFighterPassive,
    registerFighter,
    VALID_PROJ_TYPES
} from '../../public/goli-fighter/js/fighter-catalog.js';
import { createMatchSession, GROUND_Y } from '../../public/goli-fighter/js/match-session.js';
import { CHARACTERS, HIDDEN_POOL } from '../../public/goli-fighter/js/data.js';

function createFight(p1Id, p2Id, seed = 1337) {
    const roster = getRoster();
    const p1Idx = roster.findIndex((c) => c.id === p1Id);
    const p2Idx = roster.findIndex((c) => c.id === p2Id);
    expect(p1Idx).toBeGreaterThanOrEqual(0);
    expect(p2Idx).toBeGreaterThanOrEqual(0);

    const s = createMatchSession({ seed });
    s.setGameMode('2P');
    s.setSelection({ p1Index: p1Idx, p2Index: p2Idx, stageIndex: 0 });
    s.startMatch();
    if (s.matchState === 'VS_INTRO') s.finishVsIntro();
    for (let i = 0; i < 400 && s.matchState !== 'FIGHT'; i++) {
        s.step({}, {});
    }
    return s;
}

describe('FighterCatalog seam & zero char.id switches', () => {
    const registeredCustomIds = [];

    afterEach(() => {
        while (registeredCustomIds.length) {
            const id = registeredCustomIds.pop();
            const idx = CHARACTERS.findIndex((c) => c.id === id);
            if (idx >= 0) CHARACTERS.splice(idx, 1);
        }
    });

    it('hydrates all 13 active fighters + hidden jashim with valid profiles and unique IDs', () => {
        const roster = getRoster();
        expect(roster).toHaveLength(13);
        const ids = roster.map((c) => c.id);
        expect(new Set(ids).size).toBe(13);

        [...roster, ...HIDDEN_POOL].forEach((c) => {
            expect(VALID_PROJ_TYPES).toContain(c.projType);
            const profile = getFighterProfile(c);
            const passive = getFighterPassive(c);
            expect(profile).toBeTruthy();
            expect(typeof profile.specialProjSpeed).toBe('number');
            expect(passive.type).not.toBe('none');
        });

        expect(getFighterById('phatakeshto').passiveName).toBe('Rubber Rebound (Block Bounce & +4 Guard)');
        expect(getFighterById('game_baba').passiveName).toBe('Overclocked Reflex (+4 Bonus Josh on Air/Special Hit)');
    });

    it('removes all hardcoded char.id checks from fighter.js', () => {
        const fighterPath = path.resolve(process.cwd(), 'public/goli-fighter/js/fighter.js');
        const src = fs.readFileSync(fighterPath, 'utf8');
        expect(/char\.id\s*[!=]==?/.test(src)).toBe(false);
    });

    it('normalizes and upserts custom forged fighters without duplication', () => {
        const id = 'custom_test_spirit';
        registeredCustomIds.push(id);
        const startCount = getRoster().length;

        const first = registerFighter({
            id,
            slug: 'test_spirit',
            isCustom: true,
            name: 'Test Challenger',
            weightClass: 'mid',
            projType: 'invalid_type',
            maxHp: 100,
            powerMult: 1.0,
            dashSpeed: 12,
            speed: 5,
            jumpForce: 15
        });
        expect(getRoster().length).toBe(startCount + 1);
        expect(first.projType).toBe('shock');
        expect(first.passive.type).toBe('josh_gain_mult');
        expect(first.passive.joshGainMult).toBeCloseTo(1.1, 5);

        registerFighter({
            id,
            slug: 'test_spirit',
            isCustom: true,
            name: 'Test Challenger v2',
            weightClass: 'mid',
            projType: 'drone',
            maxHp: 105,
            powerMult: 1.0,
            dashSpeed: 12,
            speed: 5,
            jumpForce: 15
        });
        expect(getRoster().length).toBe(startCount + 1);
        expect(getFighterById(id).name).toBe('Test Challenger v2');
        expect(getFighterById(id).projType).toBe('drone');
    });
});

describe('All 13 main-roster passives + Custom Tournament Spirit', () => {
    const customIds = [];

    afterEach(() => {
        while (customIds.length) {
            const id = customIds.pop();
            const idx = CHARACTERS.findIndex((c) => c.id === id);
            if (idx >= 0) CHARACTERS.splice(idx, 1);
        }
    });

    it('kader (Rickshaw Rage): boosts damage multiplier by 1.25x at <= 32% HP', () => {
        const s = createFight('kader', 'haji');
        const normalMult = s.p1.getDamageMultiplier();
        s.p1.hp = Math.floor(s.p1.maxHp * 0.30);
        expect(s.p1.isRageActive()).toBe(true);
        expect(s.p1.getDamageMultiplier()).toBeCloseTo(normalMult * 1.25, 5);
    });

    it('haji (Kacchi Hospitality): spawns aloo/borhani pickup at passiveTick 440', () => {
        const s = createFight('haji', 'kader');
        s.pickups = [];
        s.p1.passiveTick = 439;
        s.step({}, {});
        expect(s.pickups.length).toBeGreaterThanOrEqual(1);
        expect(['aloo', 'borhani']).toContain(s.pickups[0].type);
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);
    });

    it('bagh (Predator Pounce): dir_special_fwd triggers overhead dive and HUD passive flash', () => {
        const s = createFight('bagh', 'kader');
        expect(getFighterProfile(s.p1.char).dirSpecial.hitProperty).toBe('overhead');
        s.dispatchAction(1, 'dir_special_fwd');
        expect(s.p1.state).toBe('dir_special');
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);
    });

    it('jamuna (Monsoon Dynamo): moving builds Josh passively', () => {
        const s = createFight('jamuna', 'kader');
        const startJosh = s.p1.josh;
        s.p1.vx = 5;
        s.step({ right: true }, {});
        expect(s.p1.josh).toBeGreaterThan(startJosh);
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);
    });

    it('baul (Fakiri Teleport): backstep dash evades incoming damage', () => {
        const s = createFight('baul', 'kader');
        s.p1.facing = 1;
        s.p1.hp = 90;
        s.p1.triggerDash(-1);
        s.p1.invulnTimer = 0; // test passive backstep evade branch directly
        s.p1.takeDamage(25, 1, false, 'mid', s.p2);
        expect(s.p1.hp).toBe(90);
        expect(s.floatingTexts.some((ft) => ft.text.includes('EVADED'))).toBe(true);
    });

    it('rupa (Sylheti Breeze): airborne air_punch deals 1.15x damage vs non-bonus baseline', () => {
        const rupaMatch = createFight('rupa', 'kader');
        rupaMatch.p1.x = 400;
        rupaMatch.p2.x = 490;
        rupaMatch.p1.y = GROUND_Y - 110;
        rupaMatch.p2.y = GROUND_Y - 20;
        rupaMatch.p2.hp = 200;
        rupaMatch.p2.maxHp = 200;
        rupaMatch.p1.state = 'air_punch';
        rupaMatch.p1.stateTimer = 10;
        rupaMatch.p1.actionTick = 4;
        rupaMatch.p1.hasDealtHit = false;
        rupaMatch.step({}, {});
        expect(rupaMatch.p1.passiveFlashTimer).toBeGreaterThan(0);
        const expected = Math.max(2, Math.round(Math.round(7 * 1.15) * rupaMatch.p1.char.powerMult));
        expect(200 - rupaMatch.p2.hp).toBe(expected);
    });

    it('aparajita (Agni Shakti): special spawns burning projectile and deals +3 burn dmg', () => {
        const s = createFight('aparajita', 'kader');
        s.p1.x = 180;
        s.p2.x = 800;
        s.p1.facing = 1;
        s.dispatchAction(1, 'special');
        let proj = null;
        for (let i = 0; i < 20; i++) {
            s.step({}, {});
            proj = s.projectiles.find((p) => p.owner === 1);
            if (proj) break;
        }
        expect(proj).toBeTruthy();
        expect(proj.isBurn).toBe(true);
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);

        // Position projectile to hit p2 and confirm +3 bonus burn damage
        s.p2.hp = 100;
        s.p2.isBlocking = false;
        s.p2.invulnTimer = 0;
        proj.x = s.p2.x;
        proj.y = s.p2.y - 120;
        const baseDmg = proj.damage;
        s.step({}, {});
        expect(100 - s.p2.hp).toBe(baseDmg + 3);
    });

    it('borobhai (Default Shield): 0.08 chip mult, passive Josh regen, and armor on special', () => {
        const s = createFight('borobhai', 'kader');
        const j0 = s.p1.josh;
        s.step({}, {});
        expect(s.p1.josh).toBeGreaterThan(j0);

        s.p1.hp = 100;
        s.p1.isBlocking = true;
        s.p1.takeDamage(50, -1, false, 'mid', s.p2);
        expect(100 - s.p1.hp).toBe(Math.round(50 * 0.08));

        s.p1.state = 'idle';
        s.dispatchAction(1, 'special');
        expect(s.p1.armorActive).toBe(true);
    });

    it('phatakeshto (Rubber Rebound): melee block gives 0.6x kb, bounces attacker, refunds +4 Guard', () => {
        const phata = createFight('phatakeshto', 'kader');
        const baseline = createFight('kader', 'haji');

        phata.p1.isBlocking = true;
        phata.p1.guardMeter = 100;
        phata.p2.vx = 0;
        phata.p1.takeDamage(20, -1, false, 'mid', phata.p2, false);

        baseline.p1.isBlocking = true;
        baseline.p1.guardMeter = 100;
        baseline.p1.takeDamage(20, -1, false, 'mid', baseline.p2, false);

        expect(phata.p1.vx).toBeCloseTo(-1 * 4.2 * 0.6, 5);
        expect(phata.p2.vx).toBeCloseTo(5.2, 5);
        expect(phata.p1.guardMeter).toBe(baseline.p1.guardMeter + 4);
        expect(phata.p1.passiveFlashTimer).toBeGreaterThan(0);
        expect(phata.floatingTexts.some((ft) => ft.text.includes('REBOUND'))).toBe(true);
    });

    it('shesh_alam (Liquidated Balance): reduces blocked chip damage by 15%', () => {
        const alam = createFight('shesh_alam', 'kader');
        const baseline = createFight('kader', 'haji');

        alam.p1.hp = 100;
        alam.p1.isBlocking = true;
        alam.p1.takeDamage(50, -1, false, 'mid', alam.p2);

        baseline.p1.hp = 100;
        baseline.p1.isBlocking = true;
        baseline.p1.takeDamage(50, -1, false, 'mid', baseline.p2);

        expect(100 - alam.p1.hp).toBe(Math.round(50 * 0.136));
        expect(100 - baseline.p1.hp).toBe(Math.round(50 * 0.16));
        expect(100 - alam.p1.hp).toBeLessThan(100 - baseline.p1.hp);
        expect(alam.p1.passiveFlashTimer).toBeGreaterThan(0);
        expect(alam.floatingTexts.some((ft) => ft.text.includes('LIQUIDATED'))).toBe(true);
    });

    it('escobar (Customs Cut): blocking grants +20% extra Josh (+7.2 vs +6)', () => {
        const esc = createFight('escobar', 'kader');
        const startJosh = esc.p1.josh;
        esc.p1.isBlocking = true;
        esc.p1.takeDamage(20, -1, false, 'mid', esc.p2);
        expect(esc.p1.josh - startJosh).toBeCloseTo(7.2, 5);
        expect(esc.p1.passiveFlashTimer).toBeGreaterThan(0);
        expect(esc.floatingTexts.some((ft) => ft.text.includes('CUSTOMS CUT'))).toBe(true);
    });

    it('baba_dewan (Dewan Aura): Counter-Hit grants +15 Josh and triggers callout', () => {
        const s = createFight('baba_dewan', 'kader');
        s.p1.josh = 30;
        s.p2.state = 'punch';
        s.p2.hasDealtHit = false;
        s.p2.takeDamage(20, 1, false, 'mid', s.p1);
        expect(s.p1.josh).toBe(45);
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);
        expect(s.floatingTexts.some((ft) => ft.text.includes('DEWAN AURA'))).toBe(true);
    });

    it('game_baba (Overclocked Reflex): special projectile hit grants +4 bonus Josh and flash', () => {
        const s = createFight('game_baba', 'kader');
        s.p1.josh = 40;
        s.p2.isBlocking = false;
        s.p2.invulnTimer = 0;
        s.p2.takeDamage(15, 1, false, 'mid', s.p1, true);
        expect(s.p1.josh).toBe(44);
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);
        expect(s.floatingTexts.some((ft) => ft.text.includes('OVERCLOCKED'))).toBe(true);
    });

    it('custom forged fighter (Tournament Spirit): boosts combat Josh gain by 1.10x', () => {
        const id = 'custom_test_challenger';
        customIds.push(id);
        registerFighter({
            id,
            slug: 'test_challenger',
            isCustom: true,
            name: 'Test Challenger',
            weightClass: 'mid',
            projType: 'shock',
            maxHp: 105,
            powerMult: 1.0,
            dashSpeed: 12,
            speed: 5.5,
            jumpForce: 15.2
        });

        const s = createFight(id, 'kader');
        s.p1.josh = 20;
        s.dispatchAction(1, 'parry');
        s.p1.takeDamage(20, -1, true, 'mid', s.p2);
        expect(s.p1.josh).toBeCloseTo(20 + 20 * 1.1, 5);
        expect(s.p1.passiveFlashTimer).toBeGreaterThan(0);

        s.p1.josh = 20;
        s.p1.isBlocking = true;
        s.p1.takeDamage(20, -1, false, 'mid', s.p2);
        expect(s.p1.josh).toBeCloseTo(20 + 6 * 1.1, 5);
    });
});
