import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { createMatchSession } from '../../public/goli-fighter/js/match-session.js';
import { COMBAT_CONFIG } from '../../public/goli-fighter/js/data.js';
import { PROP_SPRITE_REGISTRY } from '../../public/goli-fighter/js/sprites.js';

function startActiveBonus(seed = 2027) {
    const s = createMatchSession({ seed });
    s.startBonusTeslaStage();
    // Advance past INTRO into FIGHT
    for (let i = 0; i < 95; i++) {
        s.step({});
        if (s.matchState === 'FIGHT') break;
    }
    return s;
}

describe('Rasta Clear! Multi-Tesla Dhaka Gridlock Bonus Mode', () => {
    it('1. spawns 2 encroaching Teslas from opposite sides with p1 centered at x=480', () => {
        const s = createMatchSession({ seed: 101 });
        s.startBonusTeslaStage();

        expect(s.isBonusStage).toBe(true);
        expect(s.p1.x).toBe(480);
        expect(s.roundTimeLeft).toBe(45);
        expect(s.bonusWaveTotal).toBe(5);
        expect(s.bonusWaveCleared).toBe(0);
        expect(s.bonusTeslas).toHaveLength(2);

        const sides = s.bonusTeslas.map((t) => t.side).sort();
        expect(sides).toEqual(['left', 'right']);
        expect(s.bonusTeslas.find((t) => t.side === 'right').facing).toBe(-1);
        expect(s.bonusTeslas.find((t) => t.side === 'left').facing).toBe(1);
        expect(s.bonusTesla).toBe(s.bonusTeslas[0]);
    });

    it('2. shoves hit Teslas back, triggers 4 destruction tiers, and spawns reinforcements', () => {
        const s = startActiveBonus(202);
        const target = s.bonusTeslas.find((t) => t.side === 'right');
        expect(target).toBeTruthy();

        s.p1.x = target.x - 100;
        s.p1.facing = 1;
        const initialVx = target.vx;

        s.damageBonusBanglaTesla(Math.ceil(target.maxHp * 0.26), s.p1, target);
        expect(target.vx).toBeGreaterThan(initialVx);
        expect(target.stage75).toBe(true);

        s.damageBonusBanglaTesla(Math.ceil(target.maxHp * 0.26), s.p1, target);
        expect(target.stage50).toBe(true);

        s.damageBonusBanglaTesla(Math.ceil(target.maxHp * 0.26), s.p1, target);
        expect(target.stage25).toBe(true);

        s.damageBonusBanglaTesla(target.maxHp, s.p1, target);
        expect(target.stage0).toBe(true);
        expect(target.state).toBe('wrecked');
        expect(s.bonusWaveCleared).toBe(1);

        // Advance simulation to trigger reinforcement spawn
        for (let i = 0; i < 35; i++) {
            s.step({});
        }
        const live = s.bonusTeslas.filter((t) => t.hp > 0);
        expect(live.length).toBe(2);
        expect(s.bonusSpawnedCount).toBe(3);
    });

    it('3. telegraphs (30F) then lunges (16F) dealing damage when unblocked, and heavy hits interrupt telegraph', () => {
        const s = startActiveBonus(303);
        const t = s.bonusTeslas[0];
        const other = s.bonusTeslas[1];
        other.x = 70;
        other.state = 'approach';
        other.stateTimer = 999;

        // Place p1 right in front of t
        t.x = 640;
        t.facing = -1;
        t.state = 'telegraph';
        t.stateTimer = 30;
        t.lungeHitDealt = false;
        s.p1.x = 500;
        s.p1.hp = s.p1.maxHp;
        s.p1.isBlocking = false;
        s.p1.invulnTimer = 0;

        const startHp = s.p1.hp;
        for (let i = 0; i < 42; i++) {
            s.step({});
        }
        expect(s.p1.hp).toBeLessThan(startHp);

        // Heavy hit (>= 14) interrupts telegraph
        t.state = 'telegraph';
        t.stateTimer = 20;
        s.damageBonusBanglaTesla(16, s.p1, t);
        expect(t.state).toBe('approach');
        expect(s.floatingTexts.some((ft) => ft.text.includes('INTERRUPTED!'))).toBe(true);
    });

    it('4. Fakiri Parry during a Tesla lunge cancels damage, grants +20 Josh, and stuns Tesla for 35F', () => {
        const s = startActiveBonus(404);
        const t = s.bonusTeslas[0];
        const other = s.bonusTeslas[1];
        other.x = 70;
        other.state = 'approach';
        other.stateTimer = 999;

        t.x = 560;
        t.facing = -1;
        t.state = 'lunge';
        t.stateTimer = 16;
        t.lungeHitDealt = false;

        s.p1.x = 480;
        s.p1.hp = 100;
        s.p1.josh = 30;
        s.p1.invulnTimer = 0;
        s.p1.triggerParry();
        expect(s.p1.parryWindow).toBe(COMBAT_CONFIG.parry.windowF);

        s.step({});
        expect(s.p1.hp).toBe(100);
        expect(s.p1.josh).toBe(50);
        expect(t.state).toBe('stunned');
        expect(t.stateTimer).toBe(35);
    });

    it('5. wrecking all 5 Teslas ends the round with RASTA CLEAR victory', () => {
        const s = startActiveBonus(505);
        for (let i = 0; i < 5; i++) {
            let live = s.bonusTeslas.filter((t) => t.hp > 0);
            let safety = 0;
            while (live.length === 0 && safety < 40) {
                s.step({});
                live = s.bonusTeslas.filter((t) => t.hp > 0);
                safety++;
            }
            expect(live.length).toBeGreaterThan(0);
            s.damageBonusBanglaTesla(live[0].maxHp + 10, s.p1, live[0]);
        }
        expect(s.bonusWaveCleared).toBe(5);
        expect(s.matchState).toBe('ROUND_OVER');
        expect(s.announceText).toContain('RASTA CLEAR!');
        expect(s.p1.state).toBe('win');
    });

    it('6. p1.hp reaching 0 during gridlock ends the round with GRIDLOCKED loss', () => {
        const s = startActiveBonus(606);
        s.p1.hp = 5;
        s.p1.invulnTimer = 0;
        s.p1.isBlocking = false;
        s.p1.takeDamage(10, -1, false, 'mid', null);

        expect(s.p1.hp).toBe(0);
        expect(s.matchState).toBe('ROUND_OVER');
        expect(s.announceText).toContain('GRIDLOCKED!');
    });

    it('7. registers PROP_SPRITE_REGISTRY.bangla_tesla and ships valid 5-frame manifest (2560x384)', () => {
        expect(PROP_SPRITE_REGISTRY.bangla_tesla).toBeTruthy();
        expect(PROP_SPRITE_REGISTRY.bangla_tesla.sheetSrc).toBe('sprites/tesla/tesla_sheet.webp');
        expect(PROP_SPRITE_REGISTRY.bangla_tesla.manifestSrc).toBe('sprites/tesla/tesla_manifest.json');

        const manifestPath = path.resolve('public/goli-fighter/sprites/tesla/tesla_manifest.json');
        const sheetPath = path.resolve('public/goli-fighter/sprites/tesla/tesla_sheet.webp');
        expect(fs.existsSync(manifestPath)).toBe(true);
        expect(fs.existsSync(sheetPath)).toBe(true);

        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        expect(manifest.frameWidth).toBe(512);
        expect(manifest.frameHeight).toBe(384);
        const keys = ['intact', 'dmg75', 'dmg50', 'dmg25', 'wrecked'];
        keys.forEach((k, idx) => {
            const f = manifest.frames[k];
            expect(f).toBeTruthy();
            expect(f.x).toBe(idx * 512);
            expect(f.y).toBe(0);
            expect(f.w).toBe(512);
            expect(f.h).toBe(384);
        });
    });
});
