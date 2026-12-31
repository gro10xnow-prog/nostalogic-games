/********************************************************************
 * Goli Fighter — Headless MatchSession (Deep Simulation Module)
 * Zero DOM / Zero Canvas / Zero Math.random() / Zero performance.now().
 * All tests and the browser adapter cross this single seam.
 ********************************************************************/

import { STAGES, STREET_PICKUP_TYPES } from './data.js';
import { getRoster } from './fighter-catalog.js';
import { Fighter } from './fighter.js';
import { computeAIInput } from './ai.js';
import { createPrng, DEFAULT_SEED } from './prng.js';

export const GAME_MODES = ['ARCADE', 'TOURNAMENT', '1P', '2P', 'BONUS', 'TRAINING'];
export const STAGE_WIDTH = 960;
export const STAGE_HEIGHT = 540;
export const GROUND_Y = 465;
export const GRAVITY = 0.72;

export const MAX_PARTICLES = 160;
export const MAX_HIT_SPARKS = 120;
export const MAX_FLOATING_TEXTS = 48;
export const MAX_PROJECTILES = 24;
export const MAX_DEBRIS = 40;

const VS_INTRO_FRAMES = 132;
const VS_INTRO_FRAMES_REDUCED = 48;
const DOUBLE_TAP_WINDOW_TICKS = 16; // ~260ms at 60Hz

export function getDhakaStreetRank(score) {
    if (score >= 28000) return { grade: 'S', title: 'GOLI LEGEND (গলির সম্রাট!)', color: '#fde047' };
    if (score >= 20000) return { grade: 'A', title: 'PURAN DHAKA OSTAAD (ওস্তাদ)', color: '#38bdf8' };
    if (score >= 13000) return { grade: 'B', title: 'RASTAR MASTAN (মাস্তান)', color: '#10b981' };
    if (score >= 7500)  return { grade: 'C', title: 'RICKSHAW DRIVER (রিকশাওয়ালা)', color: '#f97316' };
    if (score >= 3500)  return { grade: 'D', title: 'CHAYER DOKAN ADDA (আড্ডাবাজ)', color: '#cbd5e1' };
    return { grade: 'E', title: 'FOKIR (ফকির)', color: '#f43f5e' };
}

export function rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

export function createMatchSession(options = {}) {
    const initialSeed = Number.isFinite(options.seed) ? (options.seed >>> 0) : DEFAULT_SEED;
    const isReducedMotionFn = typeof options.isReducedMotion === 'function' ? options.isReducedMotion : () => false;
    const isReducedShakeFn = typeof options.isReducedShake === 'function' ? options.isReducedShake : () => false;
    const getRosterFn = typeof options.getRoster === 'function' ? options.getRoster : getRoster;

    const listeners = new Map();

    const session = {
        STAGE_WIDTH,
        STAGE_HEIGHT,
        GROUND_Y,
        GRAVITY,

        rng: createPrng(initialSeed),
        seed: initialSeed,
        tick: 0,
        matchStartTick: 0,
        lastSecondTick: 0,
        lastContinueTick: 0,
        bgTick: 0,
        cameraPanX: 0,
        crowdCheerTimer: 0,
        lightningAlpha: 0,

        modeIndex: 0,
        gameMode: GAME_MODES[0],
        selectedP1Index: 0,
        selectedP2Index: 1,
        selectedStageIndex: 0,
        currentSelectSlot: 'P1',
        challengerIndex: -1,
        hazardsEnabled: true,
        showHitboxes: false,

        arcadeStageNum: 1,
        arcadeOpponents: [],
        isBonusStage: false,
        arcadeScore: 0,
        savedTopScore: Number(options.savedTopScore) || 0,
        savedBestRank: options.savedBestRank || null,
        continueTimer: 10,

        matchState: 'SELECT',
        stateTimer: 0,
        vsTimer: 0,
        roundNumber: 1,
        roundTimeLeft: 99,
        hitStopFrames: 0,
        screenShake: 0,
        trauma: 0,
        shakeTime: 0,
        superFlashTimer: 0,
        superFlashCaster: null,
        ultiFreezeTimer: 0,
        ultiCaster: null,
        announceText: '',
        announceSubText: '',

        particles: [],
        debrisList: [],
        hitSparks: [],
        projectiles: [],
        floatingTexts: [],
        pickups: [],
        streetPickups: [],
        streetSpawnTimer: 260,
        clashCooldown: 0,
        stageCrates: [],
        bonusTesla: null,
        stageHazard: { active: false, warnTimer: 0, x: 0, vx: 0, timer: 380, kind: '', y: 0, vy: 0, warnX: 0, birds: [] },

        p1: null,
        p2: null,
        lastTapTicks: { 1: { '-1': -999, 1: -999 }, 2: { '-1': -999, 1: -999 } },

        // Event bus
        on(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
            return () => session.off(type, fn);
        },
        off(type, fn) {
            const set = listeners.get(type);
            if (set) set.delete(fn);
        },
        emit(type, payload) {
            const set = listeners.get(type);
            if (!set) return;
            set.forEach((fn) => {
                try {
                    fn(payload);
                } catch (err) {
                    if (typeof console !== 'undefined' && console.warn) {
                        console.warn('[MatchSession]', type, err);
                    }
                }
            });
        },

        isCampaignMode() {
            return session.gameMode === 'ARCADE' || session.gameMode === 'TOURNAMENT';
        },

        getRoster() {
            const r = getRosterFn();
            return Array.isArray(r) && r.length > 0 ? r : CHARACTERS;
        },

        resolveChar(index) {
            const roster = session.getRoster();
            if (typeof index === 'number' && index >= 0 && index < roster.length && roster[index]) {
                return roster[index];
            }
            return roster[0];
        },

        playSfx(type) {
            session.emit('sfx', type);
        },

        triggerSpecialCue(charId) {
            session.emit('specialCue', charId);
        },

        rectsOverlap,

        addScore(points) {
            session.arcadeScore += points;
            if (session.arcadeScore > session.savedTopScore) {
                session.savedTopScore = session.arcadeScore;
            }
            const order = ['E', 'D', 'C', 'B', 'A', 'S'];
            const cur = getDhakaStreetRank(session.arcadeScore).grade;
            if (!session.savedBestRank || order.indexOf(cur) > order.indexOf(session.savedBestRank)) {
                session.savedBestRank = cur;
            }
            session.emit('scoreChange', {
                arcadeScore: session.arcadeScore,
                savedTopScore: session.savedTopScore,
                savedBestRank: session.savedBestRank
            });
        },

        setMatchState(nextState) {
            const prev = session.matchState;
            if (prev === nextState) return;
            session.matchState = nextState;
            session.emit('matchStateChange', { state: nextState, prev });
        },

        setGameMode(mode) {
            const idx = GAME_MODES.indexOf(mode);
            if (idx < 0) return false;
            session.modeIndex = idx;
            session.gameMode = GAME_MODES[idx];
            session.emit('modeChange', { gameMode: session.gameMode, modeIndex: session.modeIndex });
            return true;
        },

        cycleGameMode() {
            session.modeIndex = (session.modeIndex + 1) % GAME_MODES.length;
            session.gameMode = GAME_MODES[session.modeIndex];
            session.showHitboxes = session.gameMode === 'TRAINING';
            session.emit('modeChange', { gameMode: session.gameMode, modeIndex: session.modeIndex });
            return session.gameMode;
        },

        setSelection(patch = {}) {
            const roster = session.getRoster();
            if (typeof patch.p1Index === 'number' && patch.p1Index >= 0 && patch.p1Index < roster.length) {
                session.selectedP1Index = patch.p1Index;
            }
            if (typeof patch.p2Index === 'number' && patch.p2Index >= 0 && patch.p2Index < roster.length) {
                session.selectedP2Index = patch.p2Index;
            }
            if (typeof patch.stageIndex === 'number' && patch.stageIndex >= 0 && patch.stageIndex < STAGES.length) {
                session.selectedStageIndex = patch.stageIndex;
            }
            if (patch.currentSelectSlot === 'P1' || patch.currentSelectSlot === 'P2') {
                session.currentSelectSlot = patch.currentSelectSlot;
            }
            if (typeof patch.hazardsEnabled === 'boolean') session.hazardsEnabled = patch.hazardsEnabled;
            if (typeof patch.showHitboxes === 'boolean') session.showHitboxes = patch.showHitboxes;
            if (typeof patch.arcadeStageNum === 'number') session.arcadeStageNum = patch.arcadeStageNum;
            if (typeof patch.challengerIndex === 'number') session.challengerIndex = patch.challengerIndex;
        },

        addTrauma(amount) {
            if (isReducedShakeFn()) {
                session.trauma = 0;
                return;
            }
            session.trauma = Math.min(1.0, session.trauma + amount);
        },

        pushParticle(p) {
            if (session.particles.length >= MAX_PARTICLES) session.particles.shift();
            session.particles.push(p);
        },

        spawnParticles(x, y, color, count = 12) {
            for (let i = 0; i < count; i++) {
                const angle = session.rng.next() * Math.PI * 2;
                const speed = 2 + session.rng.next() * 6.5;
                session.pushParticle({
                    x, y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 1.5,
                    size: 3 + session.rng.next() * 5,
                    color,
                    alpha: 1
                });
            }
        },

        spawnDirectionalSparks(cx, cy, isBlock, attackVecX = 1, attackVecY = 0) {
            const count = isBlock ? 10 : 16;
            const baseAngle = Math.atan2(attackVecY, attackVecX);
            const palette = isBlock
                ? ['#38bdf8', '#bae6fd', '#e0f2fe', '#ffffff']
                : ['#fde047', '#f59e0b', '#ef4444', '#ffffff'];
            for (let i = 0; i < count; i++) {
                if (session.hitSparks.length >= MAX_HIT_SPARKS) session.hitSparks.shift();
                const spread = (session.rng.next() - 0.5) * 1.5;
                const spd = 4.0 + session.rng.next() * 8.0;
                const angle = baseAngle + spread;
                session.hitSparks.push({
                    x: cx,
                    y: cy,
                    vx: Math.cos(angle) * spd,
                    vy: Math.sin(angle) * spd,
                    maxLife: 6 + Math.floor(session.rng.next() * 5),
                    age: 0,
                    size: i === 0 ? 10 : (4 + session.rng.next() * 4),
                    color: palette[Math.floor(session.rng.next() * palette.length)],
                    isBlock
                });
            }
        },

        spawnDebrisPart(x, y, label, color, w = 26, h = 16) {
            if (session.debrisList.length >= MAX_DEBRIS) session.debrisList.shift();
            session.debrisList.push({
                x, y,
                vx: (session.rng.next() - 0.5) * 14,
                vy: -8 - session.rng.next() * 7,
                rot: 0,
                vRot: (session.rng.next() - 0.5) * 0.35,
                w, h, color, label,
                life: 95
            });
        },

        spawnFloatingText(x, y, text, color = '#fbbf24', size = 16) {
            if (session.floatingTexts.length >= MAX_FLOATING_TEXTS) session.floatingTexts.shift();
            session.floatingTexts.push({ x, y, text, color, size, vy: -1.7, alpha: 1, life: 46 });
        },

        triggerHitConfirm(attacker, defender, tier, cx, cy, vecX = 1, vecY = 0) {
            let hitStop = 3;
            let traumaAmount = 0;
            let flashFrames = 0;
            const isBlock = (tier === 'block');

            switch (tier) {
                case 'projectile':
                    hitStop = 2; traumaAmount = 0; flashFrames = 2; break;
                case 'block':
                    hitStop = 2; traumaAmount = 0; flashFrames = 0; break;
                case 'jab':
                    hitStop = 3; traumaAmount = 0; flashFrames = 2; break;
                case 'kick':
                    hitStop = 4; traumaAmount = 0; flashFrames = 3; break;
                case 'heavy':
                    hitStop = 5; traumaAmount = 0.55; flashFrames = 3; break;
                case 'grab':
                case 'special':
                    hitStop = 6; traumaAmount = 0.95; flashFrames = 3; break;
                case 'ko':
                    hitStop = 7; traumaAmount = 1.0; flashFrames = 3; break;
                default:
                    hitStop = 3; break;
            }

            session.hitStopFrames = Math.min(7, hitStop);
            if (traumaAmount > 0) session.addTrauma(traumaAmount);
            if (defender && flashFrames > 0) defender.hitFlashFrames = flashFrames;
            if (cx !== undefined && cy !== undefined) {
                session.spawnDirectionalSparks(cx, cy, isBlock, vecX, vecY);
            }
            session.emit('hitConfirm', { attacker, defender, tier, cx, cy, isBlock });
        },

        throwHeldPickup(fighter) {
            const meta = STREET_PICKUP_TYPES[fighter.heldPickup];
            if (!meta) {
                fighter.heldPickup = null;
                return;
            }
            session.projectiles.push({
                owner: fighter.playerNum,
                x: fighter.x + fighter.facing * 110,
                y: fighter.y - 230,
                vx: fighter.facing * 11,
                vy: -4.5,
                radius: 48,
                damage: Math.round(meta.dmg * fighter.getDamageMultiplier()),
                type: 'thrown',
                color: meta.color,
                isUlti: false,
                isLow: false,
                isPickup: true,
                pickupType: fighter.heldPickup,
                tick: 0
            });
            session.spawnFloatingText(fighter.x, fighter.y - 310, (meta.emoji || '💥') + ' ' + meta.label.toUpperCase() + ' THROW!', '#fbbf24', 14);
            fighter.heldPickup = null;
            session.playSfx('sweep');
        },

        damageBonusBanglaTesla(dmg, attacker) {
            const bt = session.bonusTesla;
            if (!bt || bt.hp <= 0) return;
            const prevPct = bt.hp / bt.maxHp;
            bt.hp = Math.max(0, bt.hp - dmg);
            const newPct = bt.hp / bt.maxHp;
            bt.shake = 14;

            if (attacker) {
                if (typeof attacker.gainJosh === 'function') attacker.gainJosh(12);
                else attacker.josh = Math.min(attacker.maxJosh, attacker.josh + 12);
                attacker.comboCount++;
                attacker.comboDamage += dmg;
                attacker.comboResetTimer = 95;
            }
            session.addScore(dmg * 45);
            session.screenShake = 8;
            session.playSfx('kick');
            session.spawnParticles(bt.x + (session.rng.next() - 0.5) * 90, bt.y - 60, '#38bdf8', 18);

            if (prevPct > 0.75 && newPct <= 0.75 && !bt.stage75) {
                bt.stage75 = true;
                session.playSfx('glass_break');
                session.screenShake = 12;
                session.spawnDebrisPart(bt.x - 55, bt.y - 80, 'VIP GLASS', '#38bdf8', 32, 20);
                session.spawnDebrisPart(bt.x - 70, bt.y - 75, 'MIRROR', '#eab308', 18, 14);
                session.spawnParticles(bt.x - 55, bt.y - 80, '#bae6fd', 28);
                session.spawnFloatingText(bt.x, bt.y - 145, '💥 75%: VIP WINDSHIELD & LED MIRRORS SHATTERED!', '#38bdf8', 17);
                session.addScore(1500);
            }
            if (prevPct > 0.50 && newPct <= 0.50 && !bt.stage50) {
                bt.stage50 = true;
                session.playSfx('glass_break');
                session.screenShake = 14;
                session.spawnDebrisPart(bt.x, bt.y - 115, 'SOLAR PANEL', '#1d4ed8', 58, 14);
                session.spawnDebrisPart(bt.x + 25, bt.y - 105, 'TIN ROOF', '#dc2626', 46, 14);
                session.spawnParticles(bt.x, bt.y - 110, '#f59e0b', 30);
                session.spawnFloatingText(bt.x, bt.y - 150, '🔥 50%: SOLAR ROOF & CANOPY COLLAPSED!', '#f97316', 18);
                session.addScore(2000);
            }
            if (prevPct > 0.25 && newPct <= 0.25 && !bt.stage25) {
                bt.stage25 = true;
                session.playSfx('tesla_horn');
                session.screenShake = 15;
                session.spawnDebrisPart(bt.x - 60, bt.y - 22, 'WHEEL', '#0f172a', 26, 26);
                session.spawnDebrisPart(bt.x + 60, bt.y - 22, 'WHEEL', '#0f172a', 26, 26);
                session.spawnParticles(bt.x, bt.y - 30, '#fde047', 35);
                session.spawnFloatingText(bt.x, bt.y - 155, '⚡ 25%: WHEELS POPPED! BATTERIES EXPOSED!', '#fde047', 18);
                session.addScore(2500);
            }
            if (bt.hp <= 0 && !bt.stage0) {
                bt.stage0 = true;
                bt.explosionRing = 10;
                session.playSfx('battery_boom');
                session.screenShake = 24;
                for (let b = 1; b <= 4; b++) {
                    session.spawnDebrisPart(bt.x + (b - 2.5) * 25, bt.y - 45, `12V BAT #${b}`, '#22d3ee', 28, 22);
                }
                session.spawnParticles(bt.x, bt.y - 55, '#38bdf8', 55);
                session.spawnParticles(bt.x, bt.y - 55, '#fde047', 40);
                session.spawnFloatingText(bt.x, bt.y - 165, '⚡ CHALAN CANCELLED! RASTA CLEAR! +5000 PTS!', '#10b981', 20);
                session.addScore(5000 + session.roundTimeLeft * 100);
                session.triggerRoundEnd();
            } else if (bt.hp > 0) {
                session.spawnFloatingText(bt.x, bt.y - 125, '⚡ ভাঙো বাংলা টেসলা! WRECK IT!', '#fde047', 15);
            }
        },

        buildArcadeLadder(p1Idx) {
            const roster = session.getRoster();
            const bossIdx = roster.findIndex(c => c.id === 'borobhai');
            const rupaIdx = roster.findIndex(c => c.id === 'rupa');
            const mayaIdx = roster.findIndex(c => c.id === 'aparajita');
            const pool = roster.map((_, i) => i).filter(i => i !== p1Idx && i !== bossIdx);

            const guaranteed = [];
            if (pool.includes(rupaIdx)) guaranteed.push(rupaIdx);
            if (pool.includes(mayaIdx)) guaranteed.push(mayaIdx);

            const remaining = pool.filter(i => !guaranteed.includes(i));
            for (let i = remaining.length - 1; i > 0; i--) {
                const j = (p1Idx * 7 + i * 3) % (i + 1);
                const temp = remaining[i];
                remaining[i] = remaining[j];
                remaining[j] = temp;
            }

            const stage1to7 = [...guaranteed, ...remaining.slice(0, 7 - guaranteed.length)];
            for (let i = stage1to7.length - 1; i > 0; i--) {
                const j = (p1Idx * 5 + i * 11) % (i + 1);
                const temp = stage1to7[i];
                stage1to7[i] = stage1to7[j];
                stage1to7[j] = temp;
            }

            session.arcadeOpponents = [...stage1to7, bossIdx >= 0 ? bossIdx : 0];
            const challIdx = session.challengerIndex;
            if (challIdx >= 0 && challIdx < roster.length && challIdx !== p1Idx) {
                session.arcadeOpponents[0] = challIdx;
            }
        },

        buildTournamentLadder(p1Idx) {
            const roster = session.getRoster();
            const bossIdx = roster.findIndex(c => c.id === 'borobhai');
            const fixedSeedIds = ['kader', 'haji', 'bagh', 'jamuna', 'baul', 'rupa', 'aparajita', 'phatakeshto', 'shesh_alam', 'escobar', 'baba_dewan', 'game_baba'];
            const seededIndices = fixedSeedIds
                .map(id => roster.findIndex(c => c.id === id))
                .filter(i => i >= 0 && i !== p1Idx && i !== bossIdx);

            const stage1to7 = seededIndices.slice(0, 7);
            while (stage1to7.length < 7) {
                const fallback = roster.findIndex((_, i) => i !== p1Idx && i !== bossIdx && !stage1to7.includes(i));
                if (fallback < 0) break;
                stage1to7.push(fallback);
            }

            session.arcadeOpponents = [...stage1to7, bossIdx >= 0 ? bossIdx : 0];
            const challIdx = session.challengerIndex;
            if (challIdx >= 0 && challIdx < roster.length && challIdx !== p1Idx) {
                session.arcadeOpponents[0] = challIdx;
            }
        },

        startBonusTeslaStage() {
            session.isBonusStage = true;
            session.selectedStageIndex = 0;
            session.p1 = new Fighter(1, session.resolveChar(session.selectedP1Index), 220, 1, session);
            session.p1.josh = 100;
            session.bonusTesla = {
                x: 665,
                y: GROUND_Y,
                hp: 200,
                maxHp: 200,
                shake: 0,
                stage75: false,
                stage50: false,
                stage25: false,
                stage0: false,
                explosionRing: 0
            };
            session.projectiles = [];
            session.particles = [];
            session.debrisList = [];
            session.hitSparks = [];
            session.pickups = [];
            session.stageCrates = [];
            session.streetPickups = [];
            session.streetSpawnTimer = 200;
            session.roundTimeLeft = 35;
            session.setMatchState('INTRO');
            session.stateTimer = 90;
            session.announceText = 'BONUS: WRECK THE BANGLA TESLA!';
            session.announceSubText = 'ভাঙো বাংলা টেসলা! • Shatter VIP Glass (75%), Roof (50%), Wheels (25%) & 4x Batteries (0%)!';
            session.playSfx('tesla_horn');
            session.emit('ladderChange', { stageNum: session.arcadeStageNum, isBonusStage: true, gameMode: session.gameMode });
            session.emit('preloadAssets', { p1Id: session.p1.char.id, p2Id: session.p1.char.id, stageIndex: session.selectedStageIndex });
        },

        showLadderProgressionMap() {
            session.setMatchState('LADDER_MAP');
            session.stateTimer = 175;
            session.announceText = '';
            session.announceSubText = '';
            session.playSfx('bell');
            session.emit('ladderChange', { stageNum: session.arcadeStageNum, isBonusStage: false, gameMode: session.gameMode });
        },

        launchCurrentCampaignStage() {
            session.isBonusStage = false;
            session.bonusTesla = null;

            if (session.gameMode === 'BONUS') {
                session.startBonusTeslaStage();
                return;
            }

            if (session.isCampaignMode()) {
                session.selectedP2Index = session.arcadeOpponents[session.arcadeStageNum - 1] ?? 7;
                session.selectedStageIndex = Math.min(STAGES.length - 1, Math.max(0, session.arcadeStageNum - 1));
            }

            session.p1 = new Fighter(1, session.resolveChar(session.selectedP1Index), 240, 1, session);
            session.p2 = new Fighter(2, session.resolveChar(session.selectedP2Index), 720, -1, session);
            session.roundNumber = 1;
            session.emit('preloadAssets', { p1Id: session.p1.char.id, p2Id: session.p2.char.id, stageIndex: session.selectedStageIndex });
            session.emit('ladderChange', { stageNum: session.arcadeStageNum, isBonusStage: false, gameMode: session.gameMode });

            if (session.gameMode === 'TRAINING') {
                session.startRound();
            } else {
                session.beginVsIntro();
            }
        },

        beginVsIntro() {
            session.setMatchState('VS_INTRO');
            session.vsTimer = isReducedMotionFn() ? VS_INTRO_FRAMES_REDUCED : VS_INTRO_FRAMES;
            session.announceText = '';
            session.announceSubText = '';
            session.emit('vsIntro', { p1: session.p1.char, p2: session.p2.char, stageIndex: session.selectedStageIndex });
        },

        finishVsIntro() {
            if (session.matchState !== 'VS_INTRO') return;
            session.emit('vsIntroEnd');
            session.startRound();
        },

        startMatch(opts = {}) {
            if (opts.seed !== undefined) {
                session.seed = Number.isFinite(opts.seed) ? (opts.seed >>> 0) : DEFAULT_SEED;
                session.rng = createPrng(session.seed);
            }
            if (opts.mode) session.setGameMode(opts.mode);
            session.setSelection(opts);
            session.matchStartTick = session.tick;
            session.p1 = new Fighter(1, session.resolveChar(session.selectedP1Index), 240, 1, session);

            if (session.isCampaignMode()) {
                if (session.arcadeStageNum === 1) {
                    session.arcadeScore = 0;
                    session.addScore(0);
                    if (session.gameMode === 'TOURNAMENT') session.buildTournamentLadder(session.selectedP1Index);
                    else session.buildArcadeLadder(session.selectedP1Index);
                }
                session.showLadderProgressionMap();
            } else {
                session.launchCurrentCampaignStage();
            }
        },

        startRound() {
            session.p1.resetForRound(240, 1);
            session.p2.resetForRound(720, -1);
            session.projectiles = [];
            session.particles = [];
            session.debrisList = [];
            session.hitSparks = [];
            session.floatingTexts = [];
            session.pickups = [];
            session.stageHazard = { active: false, warnTimer: 0, x: 0, vx: 0, timer: 380, kind: '', y: 0, vy: 0, warnX: 0, birds: [] };
            session.streetPickups = [];
            session.streetSpawnTimer = session.gameMode === 'TRAINING' ? 50 : 260;

            if (session.hazardsEnabled && STAGES[session.selectedStageIndex]?.id === 'sadarghat' && !session.isBonusStage) {
                session.stageCrates = [
                    { x: 105, y: GROUND_Y, hp: 30 },
                    { x: 855, y: GROUND_Y, hp: 30 }
                ];
            } else {
                session.stageCrates = [];
            }

            session.roundTimeLeft = 99;
            session.setMatchState('INTRO');
            session.stateTimer = 105;

            if (session.gameMode === 'TRAINING') {
                session.hazardsEnabled = false;
                session.stageHazard.active = false;
                session.stageHazard.timer = 999999;
                session.p1.hp = session.p1.maxHp;
                session.p1.displayHp = session.p1.maxHp;
                session.p2.hp = session.p2.maxHp;
                session.p2.displayHp = session.p2.maxHp;
                session.p2.lastHitTick = -9999;
                session.announceText = 'TRAINING DOJO';
                session.announceSubText = `${session.p1.char.name}: ${session.p1.char.introQuote}`;
            } else if (session.isCampaignMode() && session.arcadeStageNum === 3 && session.roundNumber === 1) {
                session.announceText = `ARCH-RIVAL: ${session.p2.char.name.toUpperCase()}!`;
                session.announceSubText = `${session.p1.char.name}: ${session.p1.char.rivalBanter}`;
            } else if (session.isCampaignMode() && session.arcadeStageNum === 8 && session.roundNumber === 1) {
                session.announceText = '👑 FINAL BOSS: DON BORO BHAI! 👑';
                session.announceSubText = `${session.p2.char.name}: ${session.p2.char.introQuote}`;
            } else {
                session.announceText = `ROUND ${session.roundNumber}`;
                session.announceSubText = `${session.p1.char.name}: ${session.p1.char.introQuote}`;
            }
            session.playSfx('bell');
        },

        triggerContinue() {
            session.playSfx('bell');
            session.launchCurrentCampaignStage();
        },

        triggerRoundEnd() {
            if (session.matchState === 'ROUND_OVER' || session.matchState === 'MATCH_OVER') return;
            session.setMatchState('ROUND_OVER');
            session.stateTimer = 150;

            if (session.isBonusStage) {
                const smashed = session.bonusTesla && session.bonusTesla.hp <= 0;
                session.announceText = smashed ? 'CHALAN CANCELLED! RASTA CLEAR!' : 'TIME UP!';
                session.announceSubText = smashed
                    ? 'সাবাশ ওস্তাদ! All 4 Lead-Acid Batteries detonated! Zero Bangla Teslas left!'
                    : 'The rogue Bangla Tesla escaped! Hit harder next time!';
                session.p1.state = 'win';
                return;
            }

            let winner = null;
            if (session.p1.hp > session.p2.hp) {
                winner = session.p1;
                session.p1.roundsWon++;
                session.p1.state = 'win';
                const isPerfect = session.p1.hp === session.p1.maxHp;
                session.addScore(1500 + session.roundTimeLeft * 30 + (isPerfect ? 2500 : 0));
            } else if (session.p2.hp > session.p1.hp) {
                winner = session.p2;
                session.p2.roundsWon++;
                session.p2.state = 'win';
            }

            session.announceText = (session.p1.hp <= 0 || session.p2.hp <= 0)
                ? (winner === session.p1 && session.p1.hp === session.p1.maxHp ? 'PERFECT K.O.! (নিখুঁত জয়!)' : 'K.O.! (কুপোকাত!)')
                : 'TIME OVER!';
            session.announceSubText = winner ? `${winner.char.name}: ${winner.char.quote}` : 'DRAW ROUND! সেয়ানে সেয়ানে লড়াই!';
        },

        checkDoubleTapDash(playerNum, dir) {
            if (session.matchState !== 'FIGHT') return false;
            const slot = playerNum === 2 ? 2 : 1;
            const key = String(dir);
            const prev = session.lastTapTicks[slot][key];
            session.lastTapTicks[slot][key] = session.tick;
            if (session.tick - prev < DOUBLE_TAP_WINDOW_TICKS) {
                const f = slot === 2 ? session.p2 : session.p1;
                if (f) f.triggerDash(dir);
                return true;
            }
            return false;
        },

        dispatchAction(playerNum, action) {
            if (session.matchState !== 'FIGHT') return false;
            const fighter = playerNum === 2 ? session.p2 : session.p1;
            if (!fighter) return false;
            if (action === 'parry') {
                fighter.triggerParry();
                return true;
            }
            if (action === 'dash_left') {
                fighter.triggerDash(-1);
                return true;
            }
            if (action === 'dash_right') {
                fighter.triggerDash(1);
                return true;
            }
            fighter.triggerAttack(action);
            return true;
        },

        checkWeaponClash() {
            const p1 = session.p1;
            const p2 = session.p2;
            if (session.isBonusStage || session.matchState !== 'FIGHT' || session.clashCooldown > 0) return;
            const heavy = ['kick', 'air_kick', 'launcher', 'sweep', 'dir_special'];
            if (!heavy.includes(p1.state) || !heavy.includes(p2.state)) return;
            if (p1.hasDealtHit || p2.hasDealtHit) return;
            const b1 = p1.getAttackHitbox();
            const b2 = p2.getAttackHitbox();
            if (!b1 || !b2) return;
            if (!rectsOverlap(b1.x, b1.y, b1.w, b1.h, b2.x, b2.y, b2.w, b2.h)) return;
            p1.hasDealtHit = true; p2.hasDealtHit = true;
            p1.canCancel = true; p2.canCancel = true;
            const midX = (p1.x + p2.x) / 2;
            const midY = Math.min(p1.y, p2.y) - 85;
            p1.vx = p1.x < p2.x ? -7.5 : 7.5;
            p2.vx = p2.x < p1.x ? -7.5 : 7.5;
            session.hitStopFrames = Math.max(session.hitStopFrames, 7);
            session.screenShake = Math.max(session.screenShake, 10);
            session.clashCooldown = 45;
            session.playSfx('parry');
            session.spawnParticles(midX, midY, '#fde047', 26);
            session.spawnParticles(midX, midY, '#38bdf8', 18);
            session.spawnFloatingText(midX, midY - 42, '⚔️ অস্ত্র সংঘর্ষ! WEAPON CLASH!', '#fde047', 20);
            session.crowdCheerTimer = 80;
        },

        updateProjectilesAndEffects() {
            const p1 = session.p1;
            const p2 = session.p2;
            const rand = () => session.rng.next();
            const stageId = STAGES[session.selectedStageIndex]?.id;

            // 1. Projectiles
            for (let i = session.projectiles.length - 1; i >= 0; i--) {
                const p = session.projectiles[i];
                p.x += p.vx;
                p.y += (p.vy || 0);
                p.tick++;

                if (p.isPickup) {
                    p.vy = (p.vy || 0) + 0.42;
                    if (p.y >= GROUND_Y - 12) {
                        session.spawnParticles(p.x, GROUND_Y - 10, p.color, 14);
                        session.spawnFloatingText(p.x, GROUND_Y - 60, '💥 CRASH!', '#fbbf24', 13);
                        session.projectiles.splice(i, 1);
                        continue;
                    }
                }

                if (p.tick % 2 === 0) {
                    session.pushParticle({
                        x: p.x,
                        y: p.y + (rand() - 0.5) * 16,
                        vx: -p.vx * 0.2,
                        vy: (rand() - 0.5) * 2,
                        size: p.isUlti ? 6 : 4,
                        color: p.color,
                        alpha: 0.85
                    });
                }

                if (session.isBonusStage && session.bonusTesla && session.bonusTesla.hp > 0) {
                    const bt = session.bonusTesla;
                    if (rectsOverlap(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2, bt.x - 95, bt.y - 118, 190, 118)) {
                        session.damageBonusBanglaTesla(p.damage, p.owner === 1 ? p1 : p2);
                        session.projectiles.splice(i, 1);
                        continue;
                    }
                }

                if (!session.isBonusStage) {
                    const target = p.owner === 1 ? p2 : p1;
                    const attacker = p.owner === 1 ? p1 : p2;
                    const box = target.getHurtbox();
                    if (rectsOverlap(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2, box.x, box.y, box.w, box.h)) {
                        const prop = p.isLow ? 'low' : 'mid';
                        target.takeDamage(p.damage, Math.sign(p.vx), true, prop, attacker, !p.isUlti);
                        if (p.isBurn && target.hp > 0 && target.state !== 'ko') {
                            target.hp = Math.max(1, target.hp - 3);
                            session.spawnParticles(p.x, p.y, '#f97316', 12);
                            session.spawnParticles(p.x, p.y, '#fde047', 6);
                            session.spawnFloatingText(target.x, target.y - 152, '🔥 অগ্নি শক্তি! AGNI BURN +3!', '#fb923c', 13);
                        }
                        if (p.owner === 1) session.addScore(p.damage * 30);
                        session.spawnParticles(p.x, p.y, p.color, 22);
                        session.projectiles.splice(i, 1);
                        continue;
                    }
                }

                if (p.x < -70 || p.x > STAGE_WIDTH + 70 || p.y < -70 || p.y > STAGE_HEIGHT + 70) {
                    session.projectiles.splice(i, 1);
                }
            }

            // 2. Aloo & Borhani Pickups
            for (let i = session.pickups.length - 1; i >= 0; i--) {
                const pk = session.pickups[i];
                pk.y += pk.vy;
                if (pk.y < GROUND_Y - 14) pk.vy += 0.45;
                else { pk.y = GROUND_Y - 14; pk.vy = 0; }
                pk.life--;

                [p1, p2].forEach(fighter => {
                    if (session.isBonusStage && fighter.playerNum === 2) return;
                    if (Math.abs(fighter.x - pk.x) < 42 && Math.abs(fighter.y - pk.y) < 55) {
                        if (pk.type === 'aloo') {
                            fighter.hp = Math.min(fighter.maxHp, fighter.hp + 16);
                            session.spawnFloatingText(fighter.x, fighter.y - 130, '🥔 ALOO BUFF! +16 HP!', '#10b981', 15);
                        } else {
                            if (typeof fighter.gainJosh === 'function') fighter.gainJosh(34);
                            else fighter.josh = Math.min(fighter.maxJosh, fighter.josh + 34);
                            session.spawnFloatingText(fighter.x, fighter.y - 130, '🥛 BORHANI SPICE! +1 BAR JOSH!', '#38bdf8', 15);
                        }
                        session.playSfx('bell');
                        session.spawnParticles(pk.x, pk.y, '#fbbf24', 15);
                        pk.life = 0;
                    }
                });

                if (pk.life <= 0) session.pickups.splice(i, 1);
            }

            // 2b. Street Pickups
            if (session.matchState === 'FIGHT') {
                session.streetSpawnTimer--;
                if (session.streetSpawnTimer <= 0 && session.streetPickups.length < 2) {
                    const types = Object.keys(STREET_PICKUP_TYPES);
                    const t = types[Math.floor(rand() * types.length)];
                    session.streetPickups.push({
                        x: 130 + rand() * (STAGE_WIDTH - 260),
                        y: GROUND_Y - 14,
                        type: t,
                        life: 900,
                        bob: rand() * 6
                    });
                    session.spawnFloatingText(STAGE_WIDTH / 2, 150, '🧺 STREET PICKUP: ' + STREET_PICKUP_TYPES[t].label.toUpperCase() + '! GRAB IT!', '#fbbf24', 14);
                    session.streetSpawnTimer = 380 + Math.floor(rand() * 240);
                }
            }
            for (let i = session.streetPickups.length - 1; i >= 0; i--) {
                session.streetPickups[i].life--;
                if (session.streetPickups[i].life <= 0) session.streetPickups.splice(i, 1);
            }

            // 3. Stage Hazards
            const hz = session.stageHazard;
            if (session.hazardsEnabled && !session.isBonusStage && session.matchState === 'FIGHT' && stageId === 'goli') {
                if (!hz.active) {
                    hz.timer--;
                    if (hz.timer === 75) {
                        hz.warnTimer = 75;
                        session.playSfx('tesla_horn');
                        session.spawnFloatingText(STAGE_WIDTH / 2, 160, '⚡ পিঁপ-পিঁপ! ROGUE BANGLA TESLA NO-BRAKE SWERVE! JUMP/PARRY!', '#fde047', 17);
                    }
                    if (hz.timer <= 0) {
                        hz.active = true;
                        hz.kind = 'tesla';
                        hz.x = STAGE_WIDTH + 110;
                        hz.vx = -13.5;
                        session.playSfx('tesla_horn');
                    }
                } else {
                    hz.x += hz.vx;
                    [p1, p2].forEach(f => {
                        if (Math.abs(f.x - hz.x) < 58 && f.y > GROUND_Y - 62 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                            f.takeDamage(15, -1, true, 'mid', null);
                            session.spawnFloatingText(f.x, f.y - 135, '⚡ বাংলা টেসলা ধাক্কা! NO BRAKES!', '#38bdf8', 17);
                        }
                    });
                    if (hz.x < -140) { hz.active = false; hz.kind = ''; hz.timer = 540; }
                }
            } else if (session.hazardsEnabled && !session.isBonusStage && session.matchState === 'FIGHT' && ['diabari', 'park', 'lalbagh', 'dhanmondi32'].includes(stageId)) {
                if (hz.warnTimer > 0) hz.warnTimer--;
                if (!hz.active) {
                    hz.timer--;
                    if (stageId === 'diabari' && hz.timer === 90) {
                        session.spawnFloatingText(STAGE_WIDTH / 2, 160, '✈️ LOW PLANE INBOUND! BRACE FOR THE WASH!', '#bae6fd', 17);
                        session.playSfx('tesla_horn');
                    }
                    if (stageId === 'park' && hz.timer === 75) {
                        hz.warnTimer = 75;
                        session.spawnFloatingText(STAGE_WIDTH / 2, 160, '🏏 STRAY BALL FROM THE PARK MATCH! HEADS UP!', '#bbf7d0', 16);
                    }
                    if (stageId === 'lalbagh' && hz.timer === 75) {
                        hz.warnTimer = 75;
                        session.spawnFloatingText(STAGE_WIDTH / 2, 160, '🕊️ PIGEON BURST FROM THE ARCHES! DUCK!', '#fecdd3', 16);
                    }
                    if (stageId === 'dhanmondi32' && hz.timer === 70) {
                        hz.warnTimer = 70;
                        hz.warnX = 130 + rand() * (STAGE_WIDTH - 260);
                    }
                    if (hz.timer <= 0) {
                        hz.active = true;
                        if (stageId === 'diabari') {
                            hz.kind = 'plane'; hz.x = STAGE_WIDTH + 190; hz.vx = -12;
                        } else if (stageId === 'park') {
                            hz.kind = 'ball';
                            const fromLeft = rand() < 0.5;
                            hz.x = fromLeft ? -24 : STAGE_WIDTH + 24;
                            hz.vx = fromLeft ? 7.2 : -7.2;
                            hz.y = GROUND_Y - 165; hz.vy = -2.6;
                        } else if (stageId === 'lalbagh') {
                            hz.kind = 'pigeons'; hz.x = STAGE_WIDTH + 90; hz.vx = -9; hz.birds = [];
                            for (let b = 0; b < 7; b++) {
                                hz.birds.push({ dx: b * 26 + (b % 3) * 9, dy: (b % 3) * 26 - 22, flap: b * 1.7 });
                            }
                        } else if (stageId === 'dhanmondi32') {
                            hz.kind = 'plaster'; hz.x = hz.warnX || 480; hz.y = 96; hz.vy = 1.5;
                        }
                    }
                } else if (hz.kind === 'plane') {
                    hz.x += hz.vx;
                    [p1, p2].forEach(f => {
                        if (Math.abs(f.x - hz.x) < 78 && f.y >= GROUND_Y - 4 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                            f.takeDamage(6, -1, true, 'mid', null);
                            f.x = Math.max(55, Math.min(STAGE_WIDTH - 55, f.x + hz.vx * 2.4));
                            session.spawnFloatingText(f.x, f.y - 135, '✈️ PLANE WASH! SHOVED BY THE SLIPSTREAM!', '#bae6fd', 15);
                        }
                    });
                    if (hz.x < -220) { hz.active = false; hz.kind = ''; hz.timer = 640; }
                } else if (hz.kind === 'ball') {
                    hz.x += hz.vx; hz.y += hz.vy; hz.vy += 0.24;
                    if (hz.y > GROUND_Y - 12) { hz.y = GROUND_Y - 12; hz.vy *= -0.45; hz.vx *= 0.8; }
                    let ballDone = hz.x < -40 || hz.x > STAGE_WIDTH + 40;
                    [p1, p2].forEach(f => {
                        if (!ballDone && Math.abs(f.x - hz.x) < 34 && Math.abs((f.y - 92) - hz.y) < 58 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                            f.takeDamage(9, hz.vx > 0 ? 1 : -1, true, 'mid', null);
                            session.spawnFloatingText(f.x, f.y - 135, '🏏 STRAY CRICKET BALL! BONK!', '#bbf7d0', 15);
                            ballDone = true;
                        }
                    });
                    if (ballDone) { hz.active = false; hz.kind = ''; hz.timer = 560; }
                } else if (hz.kind === 'pigeons') {
                    hz.x += hz.vx;
                    [p1, p2].forEach(f => {
                        if (f.state === 'knockdown' || f.state === 'ko' || f.invulnTimer > 0) return;
                        for (const bd of hz.birds) {
                            const bx = hz.x + bd.dx;
                            const by = 318 + bd.dy + Math.sin(session.bgTick * 0.3 + bd.flap) * 7;
                            if (Math.abs(f.x - bx) < 36 && Math.abs((f.y - 118) - by) < 52) {
                                f.takeDamage(7, -1, true, 'mid', null);
                                session.spawnFloatingText(f.x, f.y - 135, '🕊️ PIGEON BURST! STARTLED!', '#fecdd3', 15);
                                break;
                            }
                        }
                    });
                    if (hz.x < -240) { hz.active = false; hz.kind = ''; hz.timer = 600; }
                } else if (hz.kind === 'plaster') {
                    hz.vy += 0.35; hz.y += hz.vy;
                    if (hz.y >= GROUND_Y - 8) {
                        session.spawnParticles(hz.x, GROUND_Y - 6, '#a8a29e', 10);
                        [p1, p2].forEach(f => {
                            if (Math.abs(f.x - hz.x) < 40 && f.y >= GROUND_Y - 4 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                                f.takeDamage(8, 1, true, 'mid', null);
                            }
                        });
                        hz.active = false; hz.kind = ''; hz.timer = 580;
                    }
                }
            }

            // 4. Debris & Particles
            for (let i = session.debrisList.length - 1; i >= 0; i--) {
                const d = session.debrisList[i];
                d.x += d.vx; d.y += d.vy; d.vy += 0.48; d.rot += d.vRot;
                if (d.y > GROUND_Y - 8) { d.y = GROUND_Y - 8; d.vy *= -0.45; d.vx *= 0.78; }
                d.life--;
                if (d.life <= 0) session.debrisList.splice(i, 1);
            }
            if (session.bonusTesla) {
                if (session.bonusTesla.shake > 0) session.bonusTesla.shake--;
                if (session.bonusTesla.explosionRing > 0) session.bonusTesla.explosionRing += 18;
            }
            for (let i = session.particles.length - 1; i >= 0; i--) {
                const pt = session.particles[i];
                pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.16; pt.alpha -= (pt.decay || 0.042);
                if (pt.alpha <= 0) session.particles.splice(i, 1);
            }
            for (let i = session.hitSparks.length - 1; i >= 0; i--) {
                const sp = session.hitSparks[i];
                sp.age++; sp.x += sp.vx; sp.y += sp.vy; sp.vx *= 0.88; sp.vy *= 0.88;
                if (sp.age >= sp.maxLife) session.hitSparks.splice(i, 1);
            }
            for (let i = session.floatingTexts.length - 1; i >= 0; i--) {
                const ft = session.floatingTexts[i];
                ft.y += ft.vy; ft.life--; ft.alpha = Math.min(1, ft.life / 18);
                if (ft.life <= 0) session.floatingTexts.splice(i, 1);
            }

            // Ambient background tick, camera parallax pan, crowd cheer, lightning
            session.bgTick++;
            if (session.crowdCheerTimer > 0) session.crowdCheerTimer--;
            if (session.screenShake > 0) session.screenShake = Math.max(0, session.screenShake - 1);
            const focusX = session.isBonusStage ? p1.x : (p1.x + p2.x) * 0.5;
            const targetPan = Math.max(-55, Math.min(55, (focusX - STAGE_WIDTH * 0.5) * 0.16));
            session.cameraPanX += (targetPan - session.cameraPanX) * 0.08;
            if (stageId === 'tsc' && session.hazardsEnabled) {
                if (session.lightningAlpha > 0) session.lightningAlpha = Math.max(0, session.lightningAlpha - 0.06);
                else if (rand() < 0.004) session.lightningAlpha = 0.85;
            } else {
                session.lightningAlpha = 0;
            }

            // Enforce hard entity caps
            if (session.projectiles.length > MAX_PROJECTILES) session.projectiles.length = MAX_PROJECTILES;
            if (session.particles.length > MAX_PARTICLES) session.particles.splice(0, session.particles.length - MAX_PARTICLES);
            if (session.hitSparks.length > MAX_HIT_SPARKS) session.hitSparks.splice(0, session.hitSparks.length - MAX_HIT_SPARKS);
            if (session.floatingTexts.length > MAX_FLOATING_TEXTS) session.floatingTexts.splice(0, session.floatingTexts.length - MAX_FLOATING_TEXTS);
        },

        step(p1Input = {}, p2Input = null) {
            session.tick++;
            const safeP1Input = {
                left: !!p1Input.left,
                right: !!p1Input.right,
                up: !!p1Input.up,
                down: !!p1Input.down
            };

            // Decay trauma smoothly each tick when not frozen
            if (session.hitStopFrames === 0 && session.superFlashTimer === 0 && session.matchState !== 'ULTI_FREEZE') {
                if (session.trauma > 0 && !isReducedShakeFn()) {
                    session.shakeTime += 0.05;
                    session.trauma = Math.max(0, session.trauma - 0.045);
                } else if (isReducedShakeFn()) {
                    session.trauma = 0;
                }
            }

            if (session.matchState === 'ULTI_FREEZE') {
                session.ultiFreezeTimer--;
                if (session.ultiFreezeTimer <= 0) session.setMatchState('FIGHT');
                return session.getSnapshot();
            }

            if (session.hitStopFrames > 0) {
                session.hitStopFrames--;
                if (session.trauma > 0 && !isReducedShakeFn()) {
                    session.shakeTime += 0.05;
                    session.trauma = Math.max(0, session.trauma - 0.045);
                }
                return session.getSnapshot();
            }

            if (session.superFlashTimer > 0) {
                session.superFlashTimer--;
                return session.getSnapshot();
            }

            if (session.matchState === 'LADDER_MAP') {
                session.stateTimer--;
                if (session.stateTimer <= 0) session.launchCurrentCampaignStage();
                return session.getSnapshot();
            }

            if (session.matchState === 'VS_INTRO') {
                session.vsTimer--;
                if (session.vsTimer <= 0) session.finishVsIntro();
                return session.getSnapshot();
            }

            if (session.matchState === 'CONTINUE') {
                if (session.tick - session.lastContinueTick >= 60) {
                    session.lastContinueTick = session.tick;
                    session.continueTimer--;
                    session.playSfx('punch');
                    session.emit('continueTick', session.continueTimer);
                    if (session.continueTimer < 0) {
                        session.setMatchState('SELECT');
                        session.emit('returnToSelect');
                    }
                }
                return session.getSnapshot();
            }

            if (session.matchState === 'ARCADE_ENDING' || session.matchState === 'SELECT') {
                return session.getSnapshot();
            }

            if (session.matchState === 'INTRO') {
                session.stateTimer--;
                if (session.stateTimer === 35) {
                    session.announceText = session.isBonusStage ? 'WRECK THAT TESLA!' : 'KHELA HOBE!';
                    session.announceSubText = session.isBonusStage ? 'ভাঙো বাংলা টেসলা! • SMASH ALL 4 BATTERIES!' : 'FIGHT! • শুরু হোক লড়াই!';
                }
                if (session.stateTimer <= 0) {
                    session.setMatchState('FIGHT');
                    session.announceText = '';
                    session.announceSubText = '';
                    session.lastSecondTick = session.tick;
                }
            } else if (session.matchState === 'FIGHT') {
                if (session.gameMode !== 'TRAINING' && session.tick - session.lastSecondTick >= 60) {
                    session.lastSecondTick = session.tick;
                    if (session.roundTimeLeft > 0) {
                        session.roundTimeLeft--;
                        if (session.roundTimeLeft === 0) session.triggerRoundEnd();
                    }
                }
            } else if (session.matchState === 'ROUND_OVER') {
                session.stateTimer--;
                if (session.stateTimer <= 0) {
                    const durationMs = Math.round(((session.tick - session.matchStartTick) / 60) * 1000);
                    if (session.isBonusStage) {
                        if (session.isCampaignMode()) {
                            session.emit('matchComplete', {
                                mode: session.gameMode,
                                stageNum: 7,
                                score: session.arcadeScore,
                                p1Won: true,
                                durationMs,
                                state: 'STAGE_CLEAR'
                            });
                            session.arcadeStageNum = 8;
                            session.showLadderProgressionMap();
                        } else {
                            session.startBonusTeslaStage();
                        }
                    } else if (session.p1.roundsWon >= 2 || session.p2.roundsWon >= 2) {
                        if (session.isCampaignMode()) {
                            if (session.p1.roundsWon >= 2) {
                                if (session.arcadeStageNum < 8) {
                                    session.emit('matchComplete', {
                                        mode: session.gameMode,
                                        stageNum: session.arcadeStageNum,
                                        score: session.arcadeScore,
                                        p1Won: true,
                                        durationMs,
                                        state: 'STAGE_CLEAR'
                                    });
                                    session.arcadeStageNum++;
                                    session.showLadderProgressionMap();
                                } else {
                                    session.addScore(5000);
                                    session.setMatchState('ARCADE_ENDING');
                                    session.announceText = '';
                                    session.announceSubText = '';
                                    session.playSfx('ulti');
                                    session.emit('matchComplete', {
                                        mode: session.gameMode,
                                        stageNum: 8,
                                        score: session.arcadeScore,
                                        p1Won: true,
                                        durationMs,
                                        state: 'ARCADE_ENDING'
                                    });
                                }
                            } else if (session.gameMode === 'TOURNAMENT') {
                                session.setMatchState('MATCH_OVER');
                                session.announceText = 'ELIMINATED!';
                                session.announceSubText = 'NO CONTINUES IN TOURNAMENT MODE • DOWNLOAD SHARE CARD OR TRY AGAIN!';
                                session.playSfx('bell');
                                session.emit('matchComplete', {
                                    mode: 'TOURNAMENT',
                                    stageNum: session.arcadeStageNum,
                                    score: session.arcadeScore,
                                    p1Won: false,
                                    durationMs,
                                    state: 'MATCH_OVER'
                                });
                            } else {
                                session.setMatchState('CONTINUE');
                                session.continueTimer = 10;
                                session.lastContinueTick = session.tick;
                                session.announceText = '';
                                session.announceSubText = '';
                            }
                        } else {
                            session.setMatchState('MATCH_OVER');
                            const champ = session.p1.roundsWon >= 2 ? session.p1 : session.p2;
                            session.announceText = `${champ.char.name.toUpperCase()} WINS!`;
                            session.announceSubText = `${champ.char.quote} • Click REMATCH or ROSTER!`;
                            session.playSfx('bell');
                            session.emit('matchComplete', {
                                mode: session.gameMode,
                                stageNum: session.selectedStageIndex + 1,
                                score: session.arcadeScore,
                                p1Won: session.p1.roundsWon >= 2,
                                durationMs,
                                state: 'MATCH_OVER'
                            });
                        }
                    } else {
                        session.roundNumber++;
                        session.startRound();
                    }
                }
            }

            const resolvedP2Input = (session.gameMode === '2P' && p2Input)
                ? { left: !!p2Input.left, right: !!p2Input.right, up: !!p2Input.up, down: !!p2Input.down }
                : computeAIInput(session.p2, session.p1, session);

            if (session.clashCooldown > 0) session.clashCooldown--;
            session.checkWeaponClash();
            session.p1.update(session.p2, safeP1Input);
            if (!session.isBonusStage) session.p2.update(session.p1, resolvedP2Input);
            session.updateProjectilesAndEffects();

            return session.getSnapshot();
        },

        getSnapshot() {
            return {
                STAGE_WIDTH,
                STAGE_HEIGHT,
                GROUND_Y,
                tick: session.tick,
                seed: session.seed,
                bgTick: session.bgTick,
                cameraPanX: session.cameraPanX,
                crowdCheerTimer: session.crowdCheerTimer,
                lightningAlpha: session.lightningAlpha,
                gameMode: session.gameMode,
                modeIndex: session.modeIndex,
                selectedP1Index: session.selectedP1Index,
                selectedP2Index: session.selectedP2Index,
                selectedStageIndex: session.selectedStageIndex,
                currentSelectSlot: session.currentSelectSlot,
                hazardsEnabled: session.hazardsEnabled,
                showHitboxes: session.showHitboxes,
                arcadeStageNum: session.arcadeStageNum,
                arcadeOpponents: session.arcadeOpponents,
                isBonusStage: session.isBonusStage,
                arcadeScore: session.arcadeScore,
                savedTopScore: session.savedTopScore,
                savedBestRank: session.savedBestRank,
                continueTimer: session.continueTimer,
                matchState: session.matchState,
                stateTimer: session.stateTimer,
                vsTimer: session.vsTimer,
                roundNumber: session.roundNumber,
                roundTimeLeft: session.roundTimeLeft,
                hitStopFrames: session.hitStopFrames,
                screenShake: session.screenShake,
                trauma: session.trauma,
                shakeTime: session.shakeTime,
                superFlashTimer: session.superFlashTimer,
                superFlashCaster: session.superFlashCaster,
                ultiFreezeTimer: session.ultiFreezeTimer,
                ultiCaster: session.ultiCaster,
                announceText: session.announceText,
                announceSubText: session.announceSubText,
                p1: session.p1,
                p2: session.p2,
                bonusTesla: session.bonusTesla,
                stageHazard: session.stageHazard,
                stageCrates: session.stageCrates,
                projectiles: session.projectiles,
                particles: session.particles,
                debrisList: session.debrisList,
                hitSparks: session.hitSparks,
                floatingTexts: session.floatingTexts,
                pickups: session.pickups,
                streetPickups: session.streetPickups,
                rank: getDhakaStreetRank(session.arcadeScore)
            };
        }
    };

    // Initialize fighters immediately so snapshot is always valid
    session.p1 = new Fighter(1, session.resolveChar(session.selectedP1Index), 240, 1, session);
    session.p2 = new Fighter(2, session.resolveChar(session.selectedP2Index), 720, -1, session);

    return session;
}
