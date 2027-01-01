import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { createBroadcastStore } from '../../public/goli-fighter/js/broadcast-studio.js';
import { createMatchSession } from '../../public/goli-fighter/js/match-session.js';
import { CHARACTERS, HIDDEN_POOL } from '../../public/goli-fighter/js/data.js';

function createMemoryStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
    };
}

describe('v1.3.0 Polish to 90+ Regression Suite', () => {
    it('1. persisted streamMode/showCamGuide never auto-hijack non-OBS visits', () => {
        const storage = createMemoryStorage();
        const s1 = createBroadcastStore({ storage });
        s1.update({ streamMode: true, showCamGuide: true, p1Tag: 'PRO' });

        const normalBoot = createBroadcastStore({ storage, search: '' });
        expect(normalBoot.getState().streamMode).toBe(false);
        expect(normalBoot.getState().showCamGuide).toBe(false);
        expect(normalBoot.getState().p1Tag).toBe('PRO');

        const obsBoot = createBroadcastStore({ storage, search: '?stream=1' });
        expect(obsBoot.getState().streamMode).toBe(true);
    });

    it('2. custom-fighter WEIGHT_STATS matches 1.75x roster HP parity', () => {
        const src = fs.readFileSync(path.resolve('public/goli-fighter/js/custom-fighter.js'), 'utf8');
        expect(src).toMatch(/nimble:\s*\{\s*maxHp:\s*170/);
        expect(src).toMatch(/mid:\s*\{\s*maxHp:\s*195/);
        expect(src).toMatch(/heavy:\s*\{\s*maxHp:\s*220/);
        expect(src).not.toContain('function applyStreamMode');
    });

    it('3. data.js contains zero legacy Wave-2 name drift in player-facing copy', () => {
        const banned = ['Kader Mama', 'Don Boro Bhai', 'Lalon Maya', 'Aparajita', 'microphone staff'];
        const all = [...CHARACTERS, ...HIDDEN_POOL];
        for (const c of all) {
            const text = [c.desc, c.endingText, c.introQuote, c.quote, c.rivalBanter].filter(Boolean).join(' | ');
            for (const term of banned) {
                expect(text).not.toContain(term);
            }
        }
    });

    it('4. match-session setPaused(true) freezes tick, timer, and fighter positions', () => {
        const s = createMatchSession({ seed: 42 });
        s.startMatch();
        s.setMatchState('FIGHT');
        s.step({ right: true });
        const snapBefore = s.getSnapshot();
        s.setPaused(true);
        expect(s.paused).toBe(true);
        for (let i = 0; i < 15; i++) s.step({ right: true });
        const snapAfter = s.getSnapshot();
        expect(snapAfter.tick).toBe(snapBefore.tick);
        expect(snapAfter.roundTimeLeft).toBe(snapBefore.roundTimeLeft);
        expect(snapAfter.p1.x).toBe(snapBefore.p1.x);
        s.setPaused(false);
        s.step({});
        expect(s.getSnapshot().tick).toBe(snapBefore.tick + 1);
    });

    it('5. Bonus Mode dual Teslas stay separated >= 368px without stacking', () => {
        const s = createMatchSession({ seed: 7 });
        s.startBonusTeslaStage();
        s.setMatchState('FIGHT');
        // Force an artificial stack right at the center
        s.bonusTeslas[0].x = 480;
        s.bonusTeslas[1].x = 480;
        for (let i = 0; i < 180; i++) {
            s.step({});
            const live = s.bonusTeslas.filter((t) => t.hp > 0);
            if (live.length >= 2) {
                expect(Math.abs(live[0].x - live[1].x)).toBeGreaterThanOrEqual(368);
            }
        }
    });

    it('6. emits burst, reflect, whiff_punish, and cooldown SFX events', () => {
        const s = createMatchSession({ seed: 11 });
        const cues = [];
        s.on('sfx', (t) => cues.push(t));
        s.startMatch();
        s.setMatchState('FIGHT');
        s.p1.x = 400;
        s.p2.x = 520;

        // Goli Burst
        s.p1.state = 'hit';
        s.p1.josh = 50;
        s.p1.triggerParry(s.p2);
        expect(cues).toContain('burst');

        // Cooldown blocked special
        s.p1.state = 'idle';
        s.p1.specialCooldown = 60;
        s.p1.cooldownHintCooldown = 0;
        s.p1.triggerAttack('special');
        expect(cues).toContain('cooldown');

        // Reflect projectile parry (clear Goli Burst hit-stop first)
        s.hitStopFrames = 0;
        s.p1.state = 'idle';
        s.p1.parryWindow = 10;
        s.projectiles.push({
            owner: 2, x: s.p1.x, y: s.p1.y - 60, vx: -8, vy: 0,
            radius: 28, damage: 12, isUlti: false, isPickup: false, reflectCount: 0, life: 60
        });
        s.step({});
        expect(cues).toContain('reflect');

        // Whiff punish
        s.p2.state = 'punch';
        s.p2.actionTick = 22;
        s.p2.hasDealtHit = false;
        s.p2.takeDamage(10, 1, false, 'mid', s.p1);
        expect(cues).toContain('whiff_punish');
    });

    it('7. arena-renderer removes Chunnu 344px clip hack and calibrates all 13 knockdowns', () => {
        const src = fs.readFileSync(path.resolve('public/goli-fighter/js/arena-renderer.js'), 'utf8');
        expect(src).not.toContain('drawW = 344');
        const rosterIds = [
            'kader', 'haji', 'bagh', 'jamuna', 'baul', 'rupa', 'aparajita',
            'borobhai', 'phatakeshto', 'shesh_alam', 'escobar', 'baba_dewan', 'game_baba'
        ];
        for (const id of rosterIds) {
            expect(src).toMatch(new RegExp(`${id}:\\s*(480|484)`));
        }
    });

    it('8. index.html syncs v1.3.0, documents skill mechanics in Move List, and includes Pause overlay', () => {
        const html = fs.readFileSync(path.resolve('public/goli-fighter/index.html'), 'utf8');
        expect(html).toContain('v1.3.0');
        expect(html).toContain('১.৩.০');
        expect(html).not.toContain('v1.2.6');
        expect(html).not.toContain('১.২.২');
        expect(html).toContain('Goli Burst');
        expect(html).toContain('REFLECT');
        expect(html).toContain('2.2s Cooldown');
        expect(html).toContain('Stale Decay');
        expect(html).toContain('id="pauseOverlay"');
    });

    it('9. styles/main.css fixes .gf-guide-card, guards desktop #fightTouch, and unlocks mobile menus', () => {
        const css = fs.readFileSync(path.resolve('public/goli-fighter/styles/main.css'), 'utf8');
        expect(css).toMatch(/\.gf-guide-card\s*\{[^}]*backdrop-filter:\s*blur\(8px\);/);
        expect(css).toContain('@media (hover: none) and (pointer: coarse), (max-width: 640px)');
        expect(css).toContain('scroll-snap-align: start !important;');
        expect(css).toContain('body[data-screen="title"] #stage');
        expect(css).toContain('body[data-screen="mode"] #stage');
        expect(css).toContain('body.gf-has-bc-hud[data-screen="fight"] #stage');
    });

    it('10. Edge Function preserves best street rank, checks 8-stage clear, and allows 4-6 char room codes', () => {
        const ts = fs.readFileSync(path.resolve('supabase/functions/goli-fighter-reward/index.ts'), 'utf8');
        expect(ts).toContain('function pickBestStreetRank');
        expect(ts).toContain('pickBestStreetRank(boardRow?.best_street_rank, streetRank)');
        expect(ts).toContain('stage >= 8');
        expect(ts).toContain('/^[A-Z0-9]{4,6}$/');
    });

    it('11. Tier 1 polish enforces zero Nadia select clash, clean portrait title, full-viewport pause, and compact preview stats', () => {
        const guideSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/guide.js'), 'utf8');
        expect(guideSrc).toContain('hideComms()');

        const titleSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/ui/title-screen.js'), 'utf8');
        expect(titleSrc).toContain('if (h > w && w <= 640) return;');

        const uiSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/ui.js'), 'utf8');
        expect(uiSrc).toContain('document.body.appendChild(pauseOverlay)');

        const css = fs.readFileSync(path.resolve('public/goli-fighter/styles/main.css'), 'utf8');
        expect(css).toMatch(/\.gf-pause-overlay\s*\{[^}]*position:\s*fixed;/);
        expect(css).toContain('top: -42px !important;');
        expect(css).toContain('@container stage (min-height: 361px) and (max-height: 460px)');
    });

    it('12. Tier 2 sound pitch jitter, crowd_cheer SFX, non-flipped TESLA VIP badge, and white HP lag crest', () => {
        const soundSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/sound.js'), 'utf8');
        expect(soundSrc).toContain('const jitter = 0.92 + Math.random() * 0.16;');
        expect(soundSrc).toContain("type === 'crowd_cheer'");

        const arSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/arena-renderer.js'), 'utf8');
        expect(arSrc).toContain('if (dir < 0 && !t.stage0)');
        expect(arSrc).toContain("'#fef9c3'");
    });

    it('13. Tier 2 match-session cpuDifficulty, fastestKoSec KO tracking, and AI scaling', () => {
        const s = createMatchSession({ seed: 99 });
        expect(s.cpuDifficulty).toBe('street');
        expect(s.setCpuDifficulty('ostaad')).toBe(true);
        expect(s.cpuDifficulty).toBe('ostaad');
        expect(s.setCpuDifficulty('invalid')).toBe(false);

        const cues = [];
        s.on('sfx', (t) => cues.push(t));
        s.startMatch();
        s.setMatchState('FIGHT');
        s.roundTimeLeft = 42;
        s.p2.hp = 0;
        s.triggerRoundEnd();
        expect(cues).toContain('crowd_cheer');
        expect(s.fastestKoSec).toBe(18);

        const aiSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/ai.js'), 'utf8');
        expect(aiSrc).toContain('CPU_DIFFICULTY_MULT');
        expect(aiSrc).toContain('easy: 0.68');
        expect(aiSrc).toContain('ostaad: 1.28');
    });

    it('14. Tier 2 fighter trailing displayHp (0.06), dash/land dust, and 1-time burstHintShown cue', () => {
        const fighterSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/fighter.js'), 'utf8');
        expect(fighterSrc).toContain('0.06');
        expect(fighterSrc).toContain('burstHintShown');
        expect(fighterSrc).toContain('TAP [R] TO BURST!');

        const s = createMatchSession({ seed: 5 });
        const texts = [];
        s.on('floatingText', (t) => texts.push(t));
        s.startMatch();
        s.setMatchState('FIGHT');
        s.p1.josh = 50;
        s.p1.burstHintShown = false;
        s.p1.takeDamage(10, -1, false, 'mid', s.p2);
        expect(s.p1.burstHintShown).toBe(true);
    });

    it('15. Tier 2 instant Enter rematch on MATCH_OVER and Fastest KO in Share Card metadata', async () => {
        const mainSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/main.js'), 'utf8');
        expect(mainSrc).toContain("if (session.matchState === 'MATCH_OVER')");
        const { formatShareCardMeta } = await import('../../public/goli-fighter/js/share-card.js');
        const meta = formatShareCardMeta({
            fastestKoSec: 17,
            broadcast: { streamMode: true, seriesTarget: 3, p1Tag: 'A', p2Tag: 'B', p1Wins: 2, p2Wins: 1 }
        });
        expect(meta.seriesLine).toContain('FASTEST KO 17s');
    });

    it('16. Muse QA fixes: corner wall clamp (84px) after pushbox separation and AI intro grace window', async () => {
        const s = createMatchSession({ seed: 11 });
        s.startMatch();
        s.setMatchState('FIGHT');
        s.fightStartTick = s.tick;
        const { computeAIInput } = await import('../../public/goli-fighter/js/ai.js');
        const calm = computeAIInput(s.p2, s.p1, s);
        expect(calm.left || calm.right || calm.up || calm.down).toBe(false);

        s.p1.x = 10;
        s.p2.x = 20;
        s.p1.vx = 0;
        s.p1.update(s.p2, { left: false, right: false, up: false, down: false });
        expect(s.p1.x).toBeGreaterThanOrEqual(84);
        expect(s.p2.x).toBeGreaterThanOrEqual(84);
    });

    it('17. Muse QA fixes: PREVIEW badge, hidden arena scrollbar, and 4-character controller copy', () => {
        const selSrc = fs.readFileSync(path.resolve('public/goli-fighter/js/ui/select-screen.js'), 'utf8');
        expect(selSrc).toContain("isPreviewing ? 'PREVIEW'");
        const ctrlHtml = fs.readFileSync(path.resolve('public/goli-fighter/controller/index.html'), 'utf8');
        expect(ctrlHtml).toContain('4-character Room Code');
        expect(ctrlHtml).not.toMatch(/4-letter/i);
        const css = fs.readFileSync(path.resolve('public/goli-fighter/styles/main.css'), 'utf8');
        expect(css).toContain('scrollbar-width: none;');
    });
});
