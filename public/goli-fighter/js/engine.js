const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const GROUND_Y = 465;
const GRAVITY = 0.72;

const keys = {};
const lastKeyTapTime = {};

// Modes: 'ARCADE' (8-Stage Story Campaign), 'TOURNAMENT' (8-Stage Seeded Gauntlet, No Continues), '1P' (Quick CPU Match), '2P' (Local Versus), 'BONUS' (Wreck Bangla Tesla), 'TRAINING' (Dojo)
const GAME_MODES = ['ARCADE', 'TOURNAMENT', '1P', '2P', 'BONUS', 'TRAINING'];
let modeIndex = 0;
let gameMode = GAME_MODES[modeIndex];
let matchStartTime = performance.now();

function isCampaignMode() {
    return gameMode === 'ARCADE' || gameMode === 'TOURNAMENT';
}

let selectedP1Index = 0;
let selectedP2Index = 1;
let currentSelectSlot = 'P1';
let selectedStageIndex = 0;
let hazardsEnabled = true;
let showHitboxes = false;

// v0.8 8-Stage Arcade Story Campaign State (Living Arenas Dhaka tour)
// Stage 1: Rival 1 | Stage 2: Rival 2 | Stage 3: Arch-Rival (with Banter) | Stages 4-6: Rival 3-5 | Stage 7: BONUS (Wreck Bangla Tesla!) | Stage 8: FINAL BOSS (Don Boro Bhai)
let arcadeStageNum = 1;
let arcadeOpponents = [];
let isBonusStage = false;
let arcadeScore = 0;
let continueTimer = 10;
let lastContinueTick = 0;

// Match States: 'SELECT', 'LADDER_MAP', 'VS_INTRO', 'INTRO', 'FIGHT', 'ROUND_OVER', 'MATCH_OVER', 'ULTI_FREEZE', 'CONTINUE', 'ARCADE_ENDING'
let matchState = 'SELECT';
let stateTimer = 0;
let vsTimer = 0;
let roundNumber = 1;
let roundTimeLeft = 99;
let lastSecondTick = 0;
let hitStopFrames = 0;
let screenShake = 0;
let trauma = 0;
let shakeTime = 0;
let superFlashTimer = 0;
let superFlashCaster = null;
let hitSparks = [];
let announceText = '';
let announceSubText = '';

// Cinematic Goli Finisher Freeze State
let ultiCaster = null;
let ultiFreezeTimer = 0;

// Dynamic Interactive Entities
let particles = [];
let debrisList = [];    // Flying shattered parts from the Bangla Tesla (mirrors, VIP glass, solar panel, wheels, batteries!)
let projectiles = [];
let floatingTexts = [];
let pickups = [];       // Biriyani Ustad's Aloo & Borhani buffs
let streetPickups = []; // v1.0 Throwable Dhaka street objects (chair / lathi / daab / kettle)
let streetSpawnTimer = 260;
let clashCooldown = 0;  // v1.0 Weapon Clash debounce
let stageCrates = [];   // Sadarghat destructible cargo crates
let bonusTesla = null;  // v0.8 Breakable "Bangla Tesla" Easybike with 4 destruction tiers!
let stageHazard = { active: false, warnTimer: 0, x: 0, vx: 0, timer: 380, kind: '', y: 0, vy: 0, warnX: 0, birds: [] };
let lightningAlpha = 0;
let bgTick = 0;
let cameraPanX = 0;       // v0.9 3-Layer Parallax Camera Pan Offset
let crowdCheerTimer = 0;  // v0.9 Reactive Spectators Jump/Wave Timer when big hits land!

function addScore(points) {
    arcadeScore += points;
    const el = document.getElementById('scoreReadout');
    if (el) el.textContent = String(arcadeScore).padStart(6, '0');
    persistRecords();
}

function setMatchState(nextState) {
    const prev = matchState;
    if (prev === nextState) return;
    matchState = nextState;
    if (typeof GoliEvents !== 'undefined') {
        GoliEvents.emit('matchStateChange', { state: nextState, prev });
    }
}

function getDhakaStreetRank(score) {
    if (score >= 28000) return { grade: 'S', title: 'GOLI LEGEND (গলির সম্রাট!)', color: '#fde047' };
    if (score >= 20000) return { grade: 'A', title: 'PURAN DHAKA OSTAAD (ওস্তাদ)', color: '#38bdf8' };
    if (score >= 13000) return { grade: 'B', title: 'RASTAR MASTAN (মাস্তান)', color: '#10b981' };
    if (score >= 7500)  return { grade: 'C', title: 'RICKSHAW DRIVER (রিকশাওয়ালা)', color: '#f97316' };
    if (score >= 3500)  return { grade: 'D', title: 'CHAYER DOKAN ADDA (আড্ডাবাজ)', color: '#cbd5e1' };
    return { grade: 'E', title: 'FOKIR (ফকির)', color: '#f43f5e' };
}

// Saved Records: top arcade score & best Dhaka Street Rank persist safely
let savedTopScore = parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0;
let savedBestRank = safeGetStorage('goli_best_street_rank', null);
function persistRecords() {
    if (arcadeScore > savedTopScore) {
        savedTopScore = arcadeScore;
        safeSetStorage('goli_top_arcade_score', String(savedTopScore));
    }
    const order = ['E', 'D', 'C', 'B', 'A', 'S'];
    const cur = getDhakaStreetRank(arcadeScore).grade;
    if (!savedBestRank || order.indexOf(cur) > order.indexOf(savedBestRank)) {
        savedBestRank = cur;
        safeSetStorage('goli_best_street_rank', savedBestRank);
    }
    refreshBestLine();
    if (typeof GoliEvents !== 'undefined') {
        GoliEvents.emit('scoreChange', { arcadeScore, savedTopScore, savedBestRank });
    }
}
function refreshBestLine() {
    const a = document.getElementById('bestRecordsLine');
    if (a) a.textContent = 'BEST: ' + String(savedTopScore).padStart(6, '0') + ' · RANK ' + (savedBestRank || '—');
    const b = document.getElementById('titleRecords');
    if (b) b.textContent = '🏆 TOP SCORE: ' + String(savedTopScore).padStart(6, '0') + ' · BEST DHAKA STREET RANK: ' + (savedBestRank || '—');
}


/********************************************************************
 * 5. ENHANCED v0.8 CPU AI CONTROLLER (Escalating Ladder & Boss AI)
 ********************************************************************/
function computeAIInput(ai, target) {
    const input = { left: false, right: false, up: false, down: false };
    if (matchState !== 'FIGHT' || isBonusStage || gameMode === 'TRAINING') return input;

    const aiState = ai._ai || (ai._ai = { mode: 'neutral', timer: 0, guardCool: 0 });
    if (aiState.timer > 0) aiState.timer--;
    if (aiState.guardCool > 0) aiState.guardCool--;

    const dx = target.x - ai.x;
    const absDist = Math.abs(dx);
    const isBoss = ai.char.id === 'borobhai';
    const isLateOrBoss = isBoss || (isCampaignMode() && arcadeStageNum >= 5);
    const difficultyScale = isCampaignMode()
        ? Math.min(1.55, 0.78 + arcadeStageNum * 0.14 + (isBoss ? 0.2 : 0))
        : (isBoss ? 1.25 : 1.0);

    // Jump over or Parry rogue "Bangla Tesla" stage hazard!
    if (stageHazard.active && Math.abs(stageHazard.x - ai.x) < 165 && ai.y >= GROUND_Y) {
        if (isBoss && Math.random() < 0.35) ai.triggerParry();
        else input.up = true;
        return input;
    }

    // Defend or Parry incoming projectiles
    const incomingProj = projectiles.find(p => p.owner !== ai.playerNum && Math.abs(p.x - ai.x) < 135);
    if (incomingProj) {
        if (isBoss && Math.random() < 0.28) ai.triggerParry();
        else if (Math.random() < 0.55) input.down = true;
        else if (ai.y >= GROUND_Y) input.up = true;
        return input;
    }

    // Gatling Combo Chains while active cancel window is open
    if (ai.canCancel && absDist < 140) {
        if (ai.state === 'punch' && Math.random() < 0.35 * difficultyScale) {
            ai.triggerAttack('kick');
            return input;
        }
        if ((ai.state === 'kick' || ai.state === 'launcher') && Math.random() < 0.28 * difficultyScale) {
            const chainMove = (ai.josh >= 33 ? Math.random() < 0.55 : Math.random() < 0.35) ? 'special' : 'dir_special_fwd';
            ai.triggerAttack(chainMove);
            return input;
        }
    }

    // Reactive Blocking / Parry against close-range attacks (hold plan across frames)
    const targetAttacking = ['punch', 'kick', 'heavy', 'launcher', 'sweep', 'special', 'dir_special'].includes(target.state);
    const targetRecoveringWhiff = !target.hasDealtHit && target.stateTimer > 0 && target.stateTimer < 10 &&
        ['punch', 'kick', 'heavy', 'launcher', 'sweep', 'special', 'dir_special', 'grab'].includes(target.state);

    if (targetAttacking && absDist < 155) {
        if (aiState.mode === 'guard' && aiState.timer > 0) {
            input.down = true;
            return input;
        }
        if (!targetRecoveringWhiff && aiState.guardCool <= 0) {
            if (isLateOrBoss && Math.random() < 0.16 * difficultyScale) {
                ai.triggerParry();
                aiState.mode = 'neutral';
                aiState.guardCool = 12;
                return input;
            }
            if (Math.random() < Math.min(0.68, 0.22 + 0.12 * difficultyScale)) {
                aiState.mode = 'guard';
                aiState.timer = 10 + Math.floor(Math.random() * 6);
                input.down = true;
                return input;
            }
            aiState.guardCool = 10;
        }
    } else if (aiState.mode === 'guard') {
        aiState.mode = 'neutral';
        aiState.timer = 0;
    }

    // Anti-Air against jump-ins
    if (target.y < GROUND_Y - 45 && absDist < 130 && ai.y >= GROUND_Y - 6 && Math.random() < 0.14 * difficultyScale) {
        ai.triggerAttack(Math.random() < 0.55 ? 'launcher' : 'dir_special_fwd');
        return input;
    }

    // Move toward nearby Aloo/Borhani pickup if close
    const nearPickup = pickups[0];
    if (nearPickup && Math.abs(nearPickup.x - ai.x) < 150) {
        if (nearPickup.x > ai.x) input.right = true;
        else input.left = true;
        return input;
    }

    if (absDist >= 185) {
        if (dx > 0) input.right = true;
        else input.left = true;

        // Occasional forward dash
        if (absDist > 190 && Math.random() < 0.018 * difficultyScale) {
            ai.triggerDash(Math.sign(dx));
        }
        // Unleash 3-Bar Ultimate, Directional Special, or 1-Bar Special
        if (ai.josh >= 100 && Math.random() < 0.045 * difficultyScale) {
            ai.triggerAttack('ulti');
        } else if (absDist < 195 && Math.random() < 0.025 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        } else if (ai.josh >= 33 && Math.random() < 0.038 * difficultyScale) {
            ai.triggerAttack('special');
        }
    } else if (absDist > 95) {
        // Footsie Spacing & Whiff Punish (95 < absDist < 185)
        if (targetRecoveringWhiff && Math.random() < 0.45 * difficultyScale) {
            const punishMove = absDist > 135 ? 'dir_special_fwd' : (Math.random() < 0.5 ? 'sweep' : 'kick');
            ai.triggerAttack(punishMove);
            return input;
        }

        if (aiState.timer <= 0 || (aiState.mode !== 'advance' && aiState.mode !== 'shimmy')) {
            aiState.mode = aiState.mode === 'advance' ? 'shimmy' : 'advance';
            aiState.timer = 12 + Math.floor(Math.random() * 11); // 12-22 frames
        }
        if (aiState.mode === 'advance') {
            if (dx > 0) input.right = true;
            else input.left = true;
        } else {
            if (dx > 0) input.left = true;
            else input.right = true;
        }

        if (ai.josh >= 100 && absDist > 110 && Math.random() < 0.03 * difficultyScale) {
            ai.triggerAttack('ulti');
        } else if (absDist < 135 && Math.random() < 0.024 * difficultyScale) {
            ai.triggerAttack(Math.random() < 0.5 ? 'sweep' : 'kick');
        } else if (Math.random() < 0.02 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        }
    } else {
        if (targetRecoveringWhiff && Math.random() < 0.5 * difficultyScale) {
            ai.triggerAttack(Math.random() < 0.5 ? 'kick' : 'sweep');
            return input;
        }
        const roll = Math.random();
        if (target.isBlocking && roll < 0.06 * difficultyScale) {
            ai.triggerAttack('grab'); // Break player's turtle guard!
        } else if (roll < 0.06 * difficultyScale) {
            ai.triggerAttack('punch');
        } else if (roll < 0.095 * difficultyScale) {
            ai.triggerAttack('kick');
        } else if (roll < 0.12 * difficultyScale) {
            ai.triggerAttack('launcher');
        } else if (roll < 0.145 * difficultyScale) {
            ai.triggerAttack('sweep');
        } else if (roll < 0.17 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        } else if (roll < 0.19 && ai.josh >= 100) {
            ai.triggerAttack('ulti');
        } else if (roll < 0.23) {
            input.down = true;
        }
    }

    return input;
}

/********************************************************************
 * 6. BANGLA TESLA 4-TIER DESTRUCTION, PROJECTILES & STREET HAZARDS
 ********************************************************************/
// Item 2: Canvas single-line shrink-to-fit text helper

function addTrauma(amount) {
    if (getReducedShake()) {
        trauma = 0;
        return;
    }
    trauma = Math.min(1.0, trauma + amount);
}

// Item 9: Special Activation Cue Hook (silent hook prepared for Phase 5C)
function triggerSpecialCue(charId) {
    if (typeof sfx !== 'undefined' && typeof sfx.playSpecialCue === 'function') {
        sfx.playSpecialCue(charId);
    }
}

// Item 7: Additive Directional Sparks at Contact Point (above sprites, largest frame 1)
function spawnDirectionalSparks(cx, cy, isBlock, attackVecX = 1, attackVecY = 0) {
    const count = isBlock ? 10 : 16;
    const baseAngle = Math.atan2(attackVecY, attackVecX);
    const palette = isBlock
        ? ['#38bdf8', '#bae6fd', '#e0f2fe', '#ffffff'] // distinct cooler guard sparks
        : ['#fde047', '#f59e0b', '#ef4444', '#ffffff']; // warm hit sparks
    for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.5;
        const spd = 4.0 + Math.random() * 8.0;
        const angle = baseAngle + spread;
        hitSparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            maxLife: 6 + Math.floor(Math.random() * 5),
            age: 0,
            size: i === 0 ? 10 : (4 + Math.random() * 4), // largest shape on frame 1
            color: palette[Math.floor(Math.random() * palette.length)],
            isBlock: isBlock
        });
    }
}

function drawHitSparks(ctx) {
    if (hitSparks.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = hitSparks.length - 1; i >= 0; i--) {
        const s = hitSparks[i];
        s.age++;
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.88;
        s.vy *= 0.88;
        const prog = s.age / s.maxLife;
        if (prog >= 1.0) {
            hitSparks.splice(i, 1);
            continue;
        }
        const alpha = 1.0 - prog;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha;
        const len = Math.max(s.size * (1.0 - prog * 0.45), 2.5);
        const angle = Math.atan2(s.vy, s.vx);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(len * 1.8, 0);
        ctx.lineTo(0, s.size * 0.45);
        ctx.lineTo(-len * 0.8, 0);
        ctx.lineTo(0, -s.size * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

// Item 5: Tiered hit-stop on ONE shared hit-confirm event
// projectile 2F (1-2F) · jab/block 2-3F · kick 4F (3-4F) · heavy 5F (5-6F) · special/grab 6F · KO 7F (cap 7F)
function triggerHitConfirm(attacker, defender, tier, cx, cy, vecX = 1, vecY = 0) {
    let hitStop = 3;
    let traumaAmount = 0;
    let flashFrames = 0;
    const isBlock = (tier === 'block');

    switch (tier) {
        case 'projectile':
            hitStop = 2; // 1-2F
            traumaAmount = 0;
            flashFrames = 2;
            break;
        case 'block':
            hitStop = 2; // 2-3F
            traumaAmount = 0; // ZERO shake on blocks
            flashFrames = 0; // No white hit-flash on block
            break;
        case 'jab':
            hitStop = 3; // 2-3F
            traumaAmount = 0; // ZERO shake on jabs
            flashFrames = 2;
            break;
        case 'kick':
            hitStop = 4; // 3-4F
            traumaAmount = 0; // ZERO shake on normal kicks
            flashFrames = 3;
            break;
        case 'heavy':
            hitStop = 5; // 5-6F
            traumaAmount = 0.55; // capped ~1.5px
            flashFrames = 3;
            break;
        case 'grab':
        case 'special':
            hitStop = 6; // 6-7F
            traumaAmount = 0.95; // capped <= 4px
            flashFrames = 3;
            break;
        case 'ko':
            hitStop = 7; // strictly capped at 7F, never above 7F
            traumaAmount = 1.0; // hard cap 4.0px
            flashFrames = 3;
            break;
        default:
            hitStop = 3;
            break;
    }

    hitStopFrames = Math.min(7, hitStop);

    if (traumaAmount > 0) {
        addTrauma(traumaAmount);
    }

    if (defender && flashFrames > 0) {
        defender.hitFlashFrames = flashFrames;
    }

    if (cx !== undefined && cy !== undefined) {
        spawnDirectionalSparks(cx, cy, isBlock, vecX, vecY);
    }
}

function rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

const MAX_PARTICLES = 180;
const MAX_DEBRIS = 40;
const MAX_FLOATING_TEXTS = 30;
const MAX_PROJECTILES = 24;

function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 6.5;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.5,
            size: 3 + Math.random() * 5,
            color,
            alpha: 1
        });
    }
}

function spawnDebrisPart(x, y, label, color, w = 26, h = 16) {
    if (debrisList.length >= MAX_DEBRIS) debrisList.shift();
    debrisList.push({
        x, y,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 7,
        rot: 0,
        vRot: (Math.random() - 0.5) * 0.35,
        w, h, color, label,
        life: 95
    });
}

function spawnFloatingText(x, y, text, color = '#fbbf24', size = 16) {
    if (floatingTexts.length >= MAX_FLOATING_TEXTS) floatingTexts.shift();
    floatingTexts.push({ x, y, text, color, size, vy: -1.7, alpha: 1, life: 46 });
}

// Handles damaging the Bonus Stage "Bangla Tesla" Easybike & triggering its 4 cathartic destruction milestones!
function damageBonusBanglaTesla(dmg, attacker) {
    if (!bonusTesla || bonusTesla.hp <= 0) return;
    const prevPct = bonusTesla.hp / bonusTesla.maxHp;
    bonusTesla.hp = Math.max(0, bonusTesla.hp - dmg);
    const newPct = bonusTesla.hp / bonusTesla.maxHp;
    bonusTesla.shake = 14;

    if (attacker) {
        attacker.josh = Math.min(attacker.maxJosh, attacker.josh + 12);
        attacker.comboCount++;
        attacker.comboDamage += dmg;
        attacker.comboResetTimer = 95;
    }
    addScore(dmg * 45);
    screenShake = 8;
    sfx.play('kick');
    spawnParticles(bonusTesla.x + (Math.random() - 0.5) * 90, bonusTesla.y - 60, '#38bdf8', 18);

    // Milestone 1 (<= 75% HP): Mirrors & "TESLA - VIP" Windshield Shatter!
    if (prevPct > 0.75 && newPct <= 0.75 && !bonusTesla.stage75) {
        bonusTesla.stage75 = true;
        sfx.play('glass_break');
        screenShake = 12;
        spawnDebrisPart(bonusTesla.x - 55, bonusTesla.y - 80, 'VIP GLASS', '#38bdf8', 32, 20);
        spawnDebrisPart(bonusTesla.x - 70, bonusTesla.y - 75, 'MIRROR', '#eab308', 18, 14);
        spawnParticles(bonusTesla.x - 55, bonusTesla.y - 80, '#bae6fd', 28);
        spawnFloatingText(bonusTesla.x, bonusTesla.y - 145, '💥 75%: VIP WINDSHIELD & LED MIRRORS SHATTERED!', '#38bdf8', 17);
        addScore(1500);
    }

    // Milestone 2 (<= 50% HP): Roof & Solar Panel Collapse!
    if (prevPct > 0.50 && newPct <= 0.50 && !bonusTesla.stage50) {
        bonusTesla.stage50 = true;
        sfx.play('glass_break');
        screenShake = 14;
        spawnDebrisPart(bonusTesla.x, bonusTesla.y - 115, 'SOLAR PANEL', '#1d4ed8', 58, 14);
        spawnDebrisPart(bonusTesla.x + 25, bonusTesla.y - 105, 'TIN ROOF', '#dc2626', 46, 14);
        spawnParticles(bonusTesla.x, bonusTesla.y - 110, '#f59e0b', 30);
        spawnFloatingText(bonusTesla.x, bonusTesla.y - 150, '🔥 50%: SOLAR ROOF & CANOPY COLLAPSED!', '#f97316', 18);
        addScore(2000);
    }

    // Milestone 3 (<= 25% HP): Wheels Pop Off & Electric Sparks Fly!
    if (prevPct > 0.25 && newPct <= 0.25 && !bonusTesla.stage25) {
        bonusTesla.stage25 = true;
        sfx.play('tesla_horn');
        screenShake = 15;
        spawnDebrisPart(bonusTesla.x - 60, bonusTesla.y - 22, 'WHEEL', '#0f172a', 26, 26);
        spawnDebrisPart(bonusTesla.x + 60, bonusTesla.y - 22, 'WHEEL', '#0f172a', 26, 26);
        spawnParticles(bonusTesla.x, bonusTesla.y - 30, '#fde047', 35);
        spawnFloatingText(bonusTesla.x, bonusTesla.y - 155, '⚡ 25%: WHEELS POPPED! BATTERIES EXPOSED!', '#fde047', 18);
        addScore(2500);
    }

    // Milestone 4 (0% HP): All 4 Lead-Acid Batteries Detonate in an Electric Blue Shockwave!
    if (bonusTesla.hp <= 0 && !bonusTesla.stage0) {
        bonusTesla.stage0 = true;
        bonusTesla.explosionRing = 10;
        sfx.play('battery_boom');
        screenShake = 24;
        for (let b = 1; b <= 4; b++) {
            spawnDebrisPart(bonusTesla.x + (b - 2.5) * 25, bonusTesla.y - 45, `12V BAT #${b}`, '#22d3ee', 28, 22);
        }
        spawnParticles(bonusTesla.x, bonusTesla.y - 55, '#38bdf8', 55);
        spawnParticles(bonusTesla.x, bonusTesla.y - 55, '#fde047', 40);
        spawnFloatingText(bonusTesla.x, bonusTesla.y - 165, '⚡ CHALAN CANCELLED! RASTA CLEAR! +5000 PTS!', '#10b981', 20);
        addScore(5000 + roundTimeLeft * 100);
        triggerRoundEnd();
    } else if (bonusTesla.hp > 0) {
        spawnFloatingText(bonusTesla.x, bonusTesla.y - 125, '⚡ ভাঙো বাংলা টেসলা! WRECK IT!', '#fde047', 15);
    }
}

// v1.0 Street Pickup catalogue

function drawPickupShape(c, type, s) {
    c.save();
    c.scale(s || 1, s || 1);
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (type === 'chair') {
        c.fillStyle = '#dc2626'; c.strokeStyle = '#7f1d1d'; c.lineWidth = 2;
        c.fillRect(-11, -18, 22, 13); c.strokeRect(-11, -18, 22, 13);
        c.fillRect(-13, -4, 26, 6); c.strokeRect(-13, -4, 26, 6);
        c.strokeStyle = '#991b1b'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-10, 2); c.lineTo(-10, 13); c.moveTo(10, 2); c.lineTo(10, 13); c.stroke();
    } else if (type === 'lathi') {
        c.rotate(-0.55);
        c.fillStyle = '#d97706'; c.strokeStyle = '#92400e'; c.lineWidth = 2;
        c.beginPath(); c.roundRect(-3.5, -25, 7, 50, 3); c.fill(); c.stroke();
        c.strokeStyle = '#92400e'; c.lineWidth = 1.6;
        [-12, 0, 12].forEach(function (yy) { c.beginPath(); c.moveTo(-3.5, yy); c.lineTo(3.5, yy); c.stroke(); });
    } else if (type === 'daab') {
        c.fillStyle = '#16a34a'; c.strokeStyle = '#14532d'; c.lineWidth = 2.2;
        c.beginPath(); c.arc(0, 2, 12, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#4ade80'; c.beginPath(); c.arc(-4, -3, 4.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#fbbf24'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(2, -9); c.lineTo(6, -17); c.stroke();
    } else { // kettle
        c.fillStyle = '#cbd5e1'; c.strokeStyle = '#475569'; c.lineWidth = 2.2;
        c.beginPath(); c.roundRect(-11, -4, 22, 15, 5); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(-11, 2); c.lineTo(-19, -4); c.lineTo(-11, -7); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.arc(0, -6, 8, Math.PI, 0); c.stroke();
        c.fillStyle = '#f59e0b'; c.beginPath(); c.arc(0, -13, 2.6, 0, Math.PI * 2); c.fill();
    }
    c.restore();
}

function throwHeldPickup(fighter) {
    const meta = STREET_PICKUP_TYPES[fighter.heldPickup];
    if (!meta) { fighter.heldPickup = null; return; }
    projectiles.push({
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
    spawnFloatingText(fighter.x, fighter.y - 310, meta.emoji + ' ' + meta.label.toUpperCase() + ' THROW!', '#fbbf24', 14);
    fighter.heldPickup = null;
    sfx.play('sweep');
}

// v1.0 Weapon Clash: simultaneous heavy weapon hits spark, freeze & push both fighters apart
function checkWeaponClash() {
    if (isBonusStage || matchState !== 'FIGHT' || clashCooldown > 0) return;
    const heavy = ['kick', 'air_kick', 'launcher', 'sweep', 'dir_special'];
    if (!heavy.includes(p1.state) || !heavy.includes(p2.state)) return;
    if (p1.hasDealtHit || p2.hasDealtHit) return;
    const b1 = p1.getAttackHitbox(), b2 = p2.getAttackHitbox();
    if (!b1 || !b2) return;
    if (!rectsOverlap(b1.x, b1.y, b1.w, b1.h, b2.x, b2.y, b2.w, b2.h)) return;
    p1.hasDealtHit = true; p2.hasDealtHit = true;
    p1.canCancel = true; p2.canCancel = true;
    const midX = (p1.x + p2.x) / 2, midY = Math.min(p1.y, p2.y) - 85;
    p1.vx = p1.x < p2.x ? -7.5 : 7.5;
    p2.vx = p2.x < p1.x ? -7.5 : 7.5;
    hitStopFrames = Math.max(hitStopFrames, 7);
    screenShake = Math.max(screenShake, 10);
    clashCooldown = 45;
    sfx.play('parry');
    spawnParticles(midX, midY, '#fde047', 26);
    spawnParticles(midX, midY, '#38bdf8', 18);
    spawnFloatingText(midX, midY - 42, '⚔️ অস্ত্র সংঘর্ষ! WEAPON CLASH!', '#fde047', 20);
    crowdCheerTimer = 80;
}

function updateProjectilesAndEffects() {
    // 1. Update Special & Ultimate Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.x += p.vx;
        p.y += (p.vy || 0);
        p.tick++;

        // v1.0 Thrown street pickups arc under gravity & shatter on the ground
        if (p.isPickup) {
            p.vy = (p.vy || 0) + 0.42;
            if (p.y >= GROUND_Y - 12) {
                spawnParticles(p.x, GROUND_Y - 10, p.color, 14);
                spawnFloatingText(p.x, GROUND_Y - 60, '💥 CRASH!', '#fbbf24', 13);
                projectiles.splice(i, 1);
                continue;
            }
        }

        if (p.tick % 2 === 0) {
            particles.push({
                x: p.x,
                y: p.y + (Math.random() - 0.5) * 16,
                vx: -p.vx * 0.2,
                vy: (Math.random() - 0.5) * 2,
                size: p.isUlti ? 6 : 4,
                color: p.color,
                alpha: 0.85
            });
        }

        // Check Bonus Stage "Bangla Tesla" collision
        if (isBonusStage && bonusTesla && bonusTesla.hp > 0) {
            if (rectsOverlap(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2, bonusTesla.x - 95, bonusTesla.y - 118, 190, 118)) {
                damageBonusBanglaTesla(p.damage, p.owner === 1 ? p1 : p2);
                projectiles.splice(i, 1);
                continue;
            }
        }

        if (!isBonusStage) {
            const target = p.owner === 1 ? p2 : p1;
            const attacker = p.owner === 1 ? p1 : p2;
            const box = target.getHurtbox();
            if (rectsOverlap(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2, box.x, box.y, box.w, box.h)) {
                const prop = p.isLow ? 'low' : 'mid';
                target.takeDamage(p.damage, Math.sign(p.vx), true, prop, attacker, !p.isUlti);
                // v1.0 Aparajita Agni Shakti: +3 burn damage & ember burst on special hits
                if (p.isBurn && target.hp > 0 && target.state !== 'ko') {
                    target.hp = Math.max(1, target.hp - 3);
                    spawnParticles(p.x, p.y, '#f97316', 12);
                    spawnParticles(p.x, p.y, '#fde047', 6);
                    spawnFloatingText(target.x, target.y - 152, '🔥 অগ্নি শক্তি! AGNI BURN +3!', '#fb923c', 13);
                }
                if (p.owner === 1) addScore(p.damage * 30);
                spawnParticles(p.x, p.y, p.color, 22);
                projectiles.splice(i, 1);
                continue;
            }
        }

        if (p.x < -70 || p.x > canvas.width + 70 || p.y < -70 || p.y > canvas.height + 70) {
            projectiles.splice(i, 1);
        }
    }

    // 2. Update Biriyani Ustad's Aloo & Borhani Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        pk.y += pk.vy;
        if (pk.y < GROUND_Y - 14) pk.vy += 0.45;
        else {
            pk.y = GROUND_Y - 14;
            pk.vy = 0;
        }
        pk.life--;

        [p1, p2].forEach(fighter => {
            if (isBonusStage && fighter.playerNum === 2) return;
            if (Math.abs(fighter.x - pk.x) < 42 && Math.abs(fighter.y - pk.y) < 55) {
                if (pk.type === 'aloo') {
                    fighter.hp = Math.min(fighter.maxHp, fighter.hp + 16);
                    spawnFloatingText(fighter.x, fighter.y - 130, '🥔 ALOO BUFF! +16 HP!', '#10b981', 15);
                } else {
                    fighter.josh = Math.min(fighter.maxJosh, fighter.josh + 34);
                    spawnFloatingText(fighter.x, fighter.y - 130, '🥛 BORHANI SPICE! +1 BAR JOSH!', '#38bdf8', 15);
                }
                sfx.play('bell');
                spawnParticles(pk.x, pk.y, '#fbbf24', 15);
                pk.life = 0;
            }
        });

        if (pk.life <= 0) pickups.splice(i, 1);
    }

    // 2b. v1.0 Street Pickups: spawn on stage during fights, expire after a while
    if (matchState === 'FIGHT') {
        streetSpawnTimer--;
        if (streetSpawnTimer <= 0 && streetPickups.length < 2) {
            const types = Object.keys(STREET_PICKUP_TYPES);
            const t = types[Math.floor(Math.random() * types.length)];
            streetPickups.push({ x: 130 + Math.random() * (canvas.width - 260), y: GROUND_Y - 14, type: t, life: 900, bob: Math.random() * 6 });
            spawnFloatingText(canvas.width / 2, 150, '🧺 STREET PICKUP: ' + STREET_PICKUP_TYPES[t].label.toUpperCase() + '! GRAB IT!', '#fbbf24', 14);
            streetSpawnTimer = 380 + Math.floor(Math.random() * 240);
        }
    }
    for (let i = streetPickups.length - 1; i >= 0; i--) {
        streetPickups[i].life--;
        if (streetPickups[i].life <= 0) streetPickups.splice(i, 1);
    }

    // 3. Update Rogue Speeding "Bangla Tesla" Stage Hazard (in Puran Dhaka Goli)
    if (hazardsEnabled && !isBonusStage && matchState === 'FIGHT' && STAGES[selectedStageIndex].id === 'goli') {
        if (!stageHazard.active) {
            stageHazard.timer--;
            if (stageHazard.timer === 75) {
                stageHazard.warnTimer = 75;
                sfx.play('tesla_horn');
                spawnFloatingText(canvas.width / 2, 160, '⚡ পিঁপ-পিঁপ! ROGUE BANGLA TESLA NO-BRAKE SWERVE! JUMP/PARRY!', '#fde047', 17);
            }
            if (stageHazard.timer <= 0) {
                stageHazard.active = true;
                stageHazard.kind = 'tesla';
                stageHazard.x = canvas.width + 110;
                stageHazard.vx = -13.5;
                sfx.play('tesla_horn');
            }
        } else {
            stageHazard.x += stageHazard.vx;
            [p1, p2].forEach(f => {
                if (Math.abs(f.x - stageHazard.x) < 58 && f.y > GROUND_Y - 62 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                    f.takeDamage(15, -1, true, 'mid', null);
                    spawnFloatingText(f.x, f.y - 135, '⚡ বাংলা টেসলা ধাক্কা! NO BRAKES!', '#38bdf8', 17);
                }
            });
            if (stageHazard.x < -140) {
                stageHazard.active = false;
                stageHazard.kind = '';
                stageHazard.timer = 540;
            }
        }
    }

    // 3b. Living Arenas Stage Hazards — same warn → sweep pattern as the
    // Goli Tesla above: Diabari plane wash, Shahabuddin Park stray cricket
    // ball, Lalbagh pigeon burst, Dhanmondi 32 falling plaster dust
    // (quiet — dust trickle warning only, no callout, no joke text).
    if (hazardsEnabled && !isBonusStage && matchState === 'FIGHT' && ['diabari', 'park', 'lalbagh', 'dhanmondi32'].includes(STAGES[selectedStageIndex].id)) {
        const hid = STAGES[selectedStageIndex].id;
        if (stageHazard.warnTimer > 0) stageHazard.warnTimer--;
        if (!stageHazard.active) {
            stageHazard.timer--;
            if (hid === 'diabari' && stageHazard.timer === 90) {
                spawnFloatingText(canvas.width / 2, 160, '✈️ LOW PLANE INBOUND! BRACE FOR THE WASH!', '#bae6fd', 17);
                sfx.play('tesla_horn');
            }
            if (hid === 'park' && stageHazard.timer === 75) {
                stageHazard.warnTimer = 75;
                spawnFloatingText(canvas.width / 2, 160, '🏏 STRAY BALL FROM THE PARK MATCH! HEADS UP!', '#bbf7d0', 16);
            }
            if (hid === 'lalbagh' && stageHazard.timer === 75) {
                stageHazard.warnTimer = 75;
                spawnFloatingText(canvas.width / 2, 160, '🕊️ PIGEON BURST FROM THE ARCHES! DUCK!', '#fecdd3', 16);
            }
            if (hid === 'dhanmondi32' && stageHazard.timer === 70) {
                stageHazard.warnTimer = 70;
                stageHazard.warnX = 130 + Math.random() * (canvas.width - 260);
            }
            if (stageHazard.timer <= 0) {
                stageHazard.active = true;
                if (hid === 'diabari') {
                    stageHazard.kind = 'plane';
                    stageHazard.x = canvas.width + 190;
                    stageHazard.vx = -12;
                } else if (hid === 'park') {
                    stageHazard.kind = 'ball';
                    const fromLeft = Math.random() < 0.5;
                    stageHazard.x = fromLeft ? -24 : canvas.width + 24;
                    stageHazard.vx = fromLeft ? 7.2 : -7.2;
                    stageHazard.y = GROUND_Y - 165;
                    stageHazard.vy = -2.6;
                } else if (hid === 'lalbagh') {
                    stageHazard.kind = 'pigeons';
                    stageHazard.x = canvas.width + 90;
                    stageHazard.vx = -9;
                    stageHazard.birds = [];
                    for (let b = 0; b < 7; b++) {
                        stageHazard.birds.push({ dx: b * 26 + (b % 3) * 9, dy: (b % 3) * 26 - 22, flap: b * 1.7 });
                    }
                } else if (hid === 'dhanmondi32') {
                    stageHazard.kind = 'plaster';
                    stageHazard.x = stageHazard.warnX || 480;
                    stageHazard.y = 96;
                    stageHazard.vy = 1.5;
                }
            }
        } else if (stageHazard.kind === 'plane') {
            stageHazard.x += stageHazard.vx;
            [p1, p2].forEach(f => {
                if (Math.abs(f.x - stageHazard.x) < 78 && f.y >= GROUND_Y - 4 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                    f.takeDamage(6, -1, true, 'mid', null);
                    f.x = Math.max(55, Math.min(canvas.width - 55, f.x + stageHazard.vx * 2.4));
                    spawnFloatingText(f.x, f.y - 135, '✈️ PLANE WASH! SHOVED BY THE SLIPSTREAM!', '#bae6fd', 15);
                }
            });
            if (stageHazard.x < -220) { stageHazard.active = false; stageHazard.kind = ''; stageHazard.timer = 640; }
        } else if (stageHazard.kind === 'ball') {
            stageHazard.x += stageHazard.vx;
            stageHazard.y += stageHazard.vy;
            stageHazard.vy += 0.24;
            if (stageHazard.y > GROUND_Y - 12) { stageHazard.y = GROUND_Y - 12; stageHazard.vy *= -0.45; stageHazard.vx *= 0.8; }
            let ballDone = stageHazard.x < -40 || stageHazard.x > canvas.width + 40;
            [p1, p2].forEach(f => {
                if (!ballDone && Math.abs(f.x - stageHazard.x) < 34 && Math.abs((f.y - 92) - stageHazard.y) < 58 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                    f.takeDamage(9, stageHazard.vx > 0 ? 1 : -1, true, 'mid', null);
                    spawnFloatingText(f.x, f.y - 135, '🏏 STRAY CRICKET BALL! BONK!', '#bbf7d0', 15);
                    ballDone = true;
                }
            });
            if (ballDone) { stageHazard.active = false; stageHazard.kind = ''; stageHazard.timer = 560; }
        } else if (stageHazard.kind === 'pigeons') {
            stageHazard.x += stageHazard.vx;
            [p1, p2].forEach(f => {
                if (f.state === 'knockdown' || f.state === 'ko' || f.invulnTimer > 0) return;
                for (const bd of stageHazard.birds) {
                    const bx = stageHazard.x + bd.dx;
                    const by = 318 + bd.dy + Math.sin(bgTick * 0.3 + bd.flap) * 7;
                    if (Math.abs(f.x - bx) < 36 && Math.abs((f.y - 118) - by) < 52) {
                        f.takeDamage(7, -1, true, 'mid', null);
                        spawnFloatingText(f.x, f.y - 135, '🕊️ PIGEON BURST! STARTLED!', '#fecdd3', 15);
                        break;
                    }
                }
            });
            if (stageHazard.x < -240) { stageHazard.active = false; stageHazard.kind = ''; stageHazard.timer = 600; }
        } else if (stageHazard.kind === 'plaster') {
            stageHazard.vy += 0.35;
            stageHazard.y += stageHazard.vy;
            if (stageHazard.y >= GROUND_Y - 8) {
                spawnParticles(stageHazard.x, GROUND_Y - 6, '#a8a29e', 10);
                [p1, p2].forEach(f => {
                    if (Math.abs(f.x - stageHazard.x) < 40 && f.y >= GROUND_Y - 4 && f.state !== 'knockdown' && f.state !== 'ko' && f.invulnTimer <= 0) {
                        f.takeDamage(8, 1, true, 'mid', null);
                    }
                });
                stageHazard.active = false; stageHazard.kind = ''; stageHazard.timer = 580;
            }
        }
    }

    // 4. Update Flying Bangla Tesla Debris & Particles
    for (let i = debrisList.length - 1; i >= 0; i--) {
        const d = debrisList[i];
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.48;
        d.rot += d.vRot;
        if (d.y > GROUND_Y - 8) {
            d.y = GROUND_Y - 8;
            d.vy *= -0.45;
            d.vx *= 0.75;
        }
        d.life--;
        if (d.life <= 0) debrisList.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.2;
        pt.alpha -= 0.032;
        if (pt.alpha <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.life--;
        if (ft.life < 15) ft.alpha = ft.life / 15;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
}

function drawProjectilesAndEffects(ctx) {

    // Draw Bonus Stage Breakable "BANGLA TESLA" (Easybike / Battery Auto-Rickshaw)
    if (isBonusStage && bonusTesla) {
        ctx.save();
        const shk = bonusTesla.shake > 0 ? (Math.random() - 0.5) * bonusTesla.shake : 0;
        if (bonusTesla.shake > 0) bonusTesla.shake *= 0.82;
        const dropOffset = bonusTesla.stage25 ? 12 : 0; // Drops to the ground when wheels pop off at 25% HP!
        ctx.translate(bonusTesla.x + shk, bonusTesla.y + dropOffset);

        const dmgRatio = bonusTesla.hp / bonusTesla.maxHp;

        // Neon Cyan/Magenta LED Underglow (Flickers when damaged)
        if (dmgRatio > 0) {
            ctx.save();
            ctx.globalAlpha = 0.45 + Math.sin(bgTick * 0.4) * 0.25;
            const ledGrad = ctx.createRadialGradient(0, -8, 10, 0, -8, 105);
            ledGrad.addColorStop(0, '#06b6d4');
            ledGrad.addColorStop(0.5, '#ec4899');
            ledGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = ledGrad;
            ctx.fillRect(-105, -24, 210, 26);
            ctx.restore();
        }

        // ===== Mishuk palette (deep green + red, per the real Dhaka easybike) =====
        // Greys as damage passes 25%, scorched near-black shell at stage0.
        const scorched = !!bonusTesla.stage0;
        const greyed = dmgRatio <= 0.25;
        const bodyGreen = scorched ? '#1e293b' : (greyed ? '#475569' : '#16a34a');
        const bodyDark = scorched ? '#111827' : (greyed ? '#334155' : '#14532d');
        const bodyLight = scorched ? '#334155' : (greyed ? '#64748b' : '#22c55e');
        const seatRed = scorched ? '#27272a' : (greyed ? '#7f1d1d' : '#dc2626');
        const seatDark = scorched ? '#111827' : '#991b1b';
        const curtainCol = scorched ? '#1f2937' : (greyed ? '#475569' : '#67785f');
        const frameCol = scorched ? '#030712' : '#14532d';
        const chromeCol = scorched ? '#334155' : '#cbd5e1';
        // Windshield-crack replacement: cracks grow on headlight glass + canopy front panel as HP falls 100% -> 75%
        const crackAmt = Math.max(0, Math.min(1, (1 - dmgRatio) / 0.25));
        const frontHubY = -16 - (bonusTesla.stage25 ? dropOffset : 0); // front wheel stays grounded when the body slumps

        // Far-side rear wheel (three-wheel layout: 2 rear + 1 front), peeking behind the body
        if (!bonusTesla.stage25) {
            ctx.fillStyle = '#111827';
            ctx.beginPath(); ctx.arc(-56, -14, 13, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#64748b';
            ctx.beginPath(); ctx.arc(-56, -14, 5, 0, Math.PI * 2); ctx.fill();
            // Near rear wheel with chrome fender
            ctx.strokeStyle = chromeCol; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(-68, -16, 20, Math.PI * 1.08, Math.PI * 1.95); ctx.stroke();
            ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(-68, -16, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
            for (let s = 0; s < 3; s++) {
                const a = s * Math.PI * 2 / 3 + 0.5;
                ctx.beginPath(); ctx.moveTo(-68, -16); ctx.lineTo(-68 + Math.cos(a) * 13, -16 + Math.sin(a) * 13); ctx.stroke();
            }
            ctx.fillStyle = chromeCol;
            ctx.beginPath(); ctx.arc(-68, -16, 6, 0, Math.PI * 2); ctx.fill();
        }

        // ===== Lower body: big boxy battery box under the bench + driver box + floor pan =====
        ctx.fillStyle = bodyGreen; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-88, -50, 124, 32, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = bodyDark; ctx.fillRect(-88, -24, 124, 6); // lower skirt shade
        ctx.fillStyle = bodyGreen;
        ctx.beginPath(); ctx.roundRect(-26, -52, 60, 34, 5); ctx.fill(); ctx.stroke(); // driver box
        ctx.fillStyle = bodyDark; ctx.fillRect(30, -36, 26, 14); // floor pan to the front fork
        ctx.fillStyle = bodyLight; ctx.fillRect(-84, -50, 116, 4); // top edge highlight

        // Open side panel: dark cavity with the exposed 4x 12V battery row
        ctx.fillStyle = '#0b1220'; ctx.fillRect(-82, -38, 108, 17);
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.strokeRect(-82, -38, 108, 17);
        for (let b = 0; b < 4; b++) {
            const bx = -79 + b * 27;
            ctx.fillStyle = scorched ? '#1e293b' : '#0284c7';
            ctx.fillRect(bx, -37, 23, 15);
            ctx.strokeStyle = scorched ? '#475569' : '#fde047'; ctx.lineWidth = 1.2;
            ctx.strokeRect(bx, -37, 23, 15);
            ctx.fillStyle = '#0f172a'; ctx.fillRect(bx + 4, -40, 4, 3); ctx.fillRect(bx + 15, -40, 4, 3); // terminals
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center';
            ctx.fillText('12V', bx + 11.5, -27);
        }
        // Removed panel door, swung open and hanging at the front of the battery box
        ctx.save();
        ctx.translate(28, -22); ctx.rotate(0.5);
        ctx.fillStyle = bodyDark; ctx.fillRect(0, 0, 5, 20); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.strokeRect(0, 0, 5, 20);
        ctx.restore();

        // Bangla side banner along the green body strip above the batteries
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 9px "Hind Siliguri", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('বাংলা টেসলা (নো ব্রেক ভিআইপি)', -26, -42);

        // ===== Seats: tall red passenger backrest + bench, red driver saddle =====
        ctx.fillStyle = seatRed; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(-83, -96, 11, 44, 3); ctx.fill(); ctx.stroke(); // passenger backrest (rear)
        ctx.fillStyle = seatDark; ctx.fillRect(-81, -78, 7, 4);
        ctx.fillStyle = seatRed;
        ctx.beginPath(); ctx.roundRect(-88, -61, 58, 10, 3); ctx.fill(); ctx.stroke(); // passenger bench cushion
        ctx.fillStyle = seatDark; ctx.fillRect(-88, -54, 58, 3);
        ctx.fillStyle = seatRed;
        ctx.beginPath(); ctx.roundRect(-22, -59, 52, 9, 4); ctx.fill(); ctx.stroke(); // driver saddle
        ctx.fillStyle = scorched ? '#111827' : '#ef4444'; ctx.fillRect(-22, -59, 52, 3);

        // Dent marks: dark blotches accumulate on the green panels as damage accrues
        const dents = [[-66, -27, 6], [-34, -45, 5], [12, -27, 7], [48, -46, 5], [-80, -55, 4], [24, -45, 5], [38, -28, 5], [58, -58, 4]];
        const dentCount = Math.floor((1 - dmgRatio) * dents.length + 0.001);
        for (let d = 0; d < dentCount; d++) {
            const dt = dents[d];
            ctx.fillStyle = 'rgba(2,6,23,0.5)';
            ctx.beginPath(); ctx.ellipse(dt[0], dt[1], dt[2], dt[2] * 0.62, 0.4, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(dt[0], dt[1], dt[2], dt[2] * 0.62, 0.4, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
        }
        if (scorched) { // extra scorch blotches on the burnt shell
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            [[-58, -44, 13], [-6, -30, 11], [40, -52, 8], [-76, -70, 9]].forEach(sb => {
                ctx.beginPath(); ctx.ellipse(sb[0], sb[1], sb[2], sb[2] * 0.6, 0.3, 0, Math.PI * 2); ctx.fill();
            });
        }

        // Chrome rear fender over the rear wheel (drawn over the body edge)
        if (!bonusTesla.stage25) {
            ctx.strokeStyle = chromeCol; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(-68, -16, 20, Math.PI * 1.05, Math.PI * 1.98); ctx.stroke();
        }

        // ===== Passenger canopy: four posts, grey-green curtains, TESLA VIP front valance =====
        // Dark interior shade behind the bench
        ctx.fillStyle = 'rgba(2,6,23,0.25)';
        ctx.fillRect(-90, -102, 92, 44);
        // Canopy posts (front pair + rear pair, side view) — blackened when scorched
        ctx.strokeStyle = frameCol; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath();
        if (!bonusTesla.stage50) {
            ctx.moveTo(-89, -58); ctx.lineTo(-91, -104);
            ctx.moveTo(-80, -58); ctx.lineTo(-81, -104);
            ctx.moveTo(-4, -58); ctx.lineTo(-3, -104);
            ctx.moveTo(1, -58); ctx.lineTo(3, -104);
        } else {
            // Collapsed at 50%: bent, broken posts remain
            ctx.moveTo(-89, -58); ctx.lineTo(-94, -88);
            ctx.moveTo(-4, -58); ctx.lineTo(2, -84);
        }
        ctx.stroke();

        if (!bonusTesla.stage50) {
            // Grey-green side curtains (rear curtain down, front curtain rolled up), decorative gold trim
            ctx.fillStyle = curtainCol; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(-93, -103, 13, 38, 2); ctx.fill(); ctx.stroke(); // rear curtain
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(-91, -70); ctx.lineTo(-82, -70); ctx.stroke(); // trim line
            ctx.fillStyle = curtainCol; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(-11, -103, 12, 15, 3); ctx.fill(); ctx.stroke(); // rolled front curtain
            ctx.strokeStyle = '#d97706';
            ctx.beginPath(); ctx.moveTo(-10, -92); ctx.lineTo(0, -92); ctx.stroke();

            // Boxy canopy roof slab
            ctx.fillStyle = scorched ? '#111827' : '#2f3b2c'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.roundRect(-95, -120, 100, 7, 2); ctx.fill(); ctx.stroke();
            // Blue solar panel grid on the canopy top
            ctx.fillStyle = scorched ? '#172554' : '#1e3a8a';
            ctx.fillRect(-68, -128, 46, 8);
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.2; ctx.strokeRect(-68, -128, 46, 8);
            ctx.beginPath();
            ctx.moveTo(-56.5, -128); ctx.lineTo(-56.5, -120);
            ctx.moveTo(-45, -128); ctx.lineTo(-45, -120);
            ctx.moveTo(-33.5, -128); ctx.lineTo(-33.5, -120);
            ctx.stroke();
            // Front valance band carrying the TESLA VIP banner
            ctx.fillStyle = scorched ? '#111827' : '#b91c1c'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
            ctx.fillRect(-95, -113, 100, 11); ctx.strokeRect(-95, -113, 100, 11);
            ctx.fillStyle = '#fde047'; ctx.font = 'bold 8px Bungee, sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('TESLA VIP', -45, -104.5);
            // Progressive cracks across the canopy front panel / valance as HP falls toward 75%
            if (crackAmt > 0) {
                ctx.strokeStyle = 'rgba(254,249,195,0.9)'; ctx.lineWidth = 1;
                const crackSegs = [[-88, -112, -76, -106], [-76, -106, -66, -111], [-62, -103, -52, -109], [-40, -112, -30, -105], [-18, -104, -8, -110]];
                const nSeg = Math.floor(crackAmt * crackSegs.length + 0.001);
                ctx.beginPath();
                for (let cs = 0; cs < nSeg; cs++) { ctx.moveTo(crackSegs[cs][0], crackSegs[cs][1]); ctx.lineTo(crackSegs[cs][2], crackSegs[cs][3]); }
                ctx.stroke();
                // Cracks on the front curtain panel too
                ctx.strokeStyle = 'rgba(2,6,23,0.7)';
                ctx.beginPath();
                if (crackAmt > 0.35) { ctx.moveTo(-10, -100); ctx.lineTo(-4, -94); }
                if (crackAmt > 0.7) { ctx.moveTo(-4, -94); ctx.lineTo(-9, -90); }
                ctx.stroke();
            }
        } else {
            // Torn curtain shred left hanging from the broken rear post
            ctx.fillStyle = curtainCol;
            ctx.beginPath(); ctx.moveTo(-94, -88); ctx.lineTo(-86, -88); ctx.lineTo(-89, -72); ctx.closePath(); ctx.fill();
        }

        // ===== Motorbike front end (faces RIGHT): green cowl, red coil forks, handlebar, headlight =====
        // Small front cowl / leg shield
        ctx.fillStyle = bodyGreen; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(40, -34); ctx.lineTo(46, -68); ctx.lineTo(62, -68); ctx.lineTo(64, -34); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = bodyLight; ctx.fillRect(48, -62, 5, 22);

        // Red coil front forks: twin legs with coil-spring zigzags, headstock to front hub
        ctx.strokeStyle = scorched ? '#450a0a' : '#b91c1c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(56, -72); ctx.lineTo(74, frontHubY); ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        let coilPrevX = 59, coilPrevY = -64;
        ctx.moveTo(coilPrevX, coilPrevY);
        for (let cz = 1; cz <= 5; cz++) {
            const t = cz / 5;
            const cxp = 59 + (73 - 59) * t, cyp = -64 + (frontHubY + 6 + 64) * t;
            ctx.lineTo(cxp + (cz % 2 === 0 ? -3 : 3), cyp);
        }
        ctx.stroke();
        ctx.strokeStyle = chromeCol; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(61, -72); ctx.lineTo(76, frontHubY); ctx.stroke();

        // Upright handlebar with two round mirrors (near mirror is lost at the 75% shatter tier)
        ctx.strokeStyle = chromeCol; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(57, -70); ctx.lineTo(50, -88); ctx.stroke(); // riser
        ctx.beginPath(); ctx.moveTo(38, -90); ctx.lineTo(62, -94); ctx.stroke(); // bar
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(38, -90); ctx.lineTo(33, -89); ctx.stroke(); // left grip
        ctx.beginPath(); ctx.moveTo(62, -94); ctx.lineTo(67, -95); ctx.stroke(); // right grip
        ctx.strokeStyle = chromeCol; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(44, -91); ctx.lineTo(41, -101); ctx.stroke(); // mirror stalk 1
        ctx.fillStyle = scorched ? '#7f1d1d' : '#dc2626'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(40, -104, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (!bonusTesla.stage75) {
            ctx.beginPath(); ctx.moveTo(56, -93); ctx.lineTo(57, -104); ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath(); ctx.arc(58, -107, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
            ctx.strokeStyle = chromeCol; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(56, -93); ctx.lineTo(60, -100); ctx.stroke(); // bent empty stalk
        }

        // Big square headlight — its glass takes the old windshield-crack damage beat
        ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
        ctx.fillRect(59, -93, 21, 21); ctx.strokeRect(59, -93, 21, 21);
        if (!bonusTesla.stage75) {
            const hg = ctx.createLinearGradient(62, -90, 77, -75);
            hg.addColorStop(0, '#e0f2fe'); hg.addColorStop(1, '#38bdf8');
            ctx.fillStyle = hg; ctx.fillRect(62, -90, 15, 15);
            ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(62, -90, 15, 15);
            // Spider-web cracks spread over the headlight glass as HP falls toward 75%
            if (crackAmt > 0) {
                ctx.strokeStyle = 'rgba(15,23,42,0.85)'; ctx.lineWidth = 1;
                const web = [[69.5, -82.5, 63, -89], [69.5, -82.5, 76, -89], [69.5, -82.5, 63, -76], [69.5, -82.5, 76, -76], [69.5, -82.5, 69.5, -90], [69.5, -82.5, 69.5, -75]];
                const nWeb = Math.floor(crackAmt * web.length + 0.001);
                ctx.beginPath();
                for (let wli = 0; wli < nWeb; wli++) { ctx.moveTo(web[wli][0], web[wli][1]); ctx.lineTo(web[wli][2], web[wli][3]); }
                ctx.stroke();
                if (crackAmt > 0.55) { ctx.beginPath(); ctx.arc(69.5, -82.5, 4, 0, Math.PI * 2); ctx.stroke(); }
                if (crackAmt > 0.85) { ctx.beginPath(); ctx.arc(69.5, -82.5, 6.5, 0, Math.PI * 2); ctx.stroke(); }
            }
            // Headlight beam cone forward (right) while the glass holds
            ctx.save();
            ctx.globalAlpha = (0.32 + Math.sin(bgTick * 0.5) * 0.12) * (1 - crackAmt * 0.55);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.moveTo(80, -84);
            ctx.lineTo(198, -112);
            ctx.lineTo(198, -52);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        } else {
            // Shattered headlight: dark glass, full web, no beam
            ctx.fillStyle = '#0f172a'; ctx.fillRect(62, -90, 15, 15);
            ctx.strokeStyle = 'rgba(186,230,253,0.8)'; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(69.5, -82.5); ctx.lineTo(63, -89); ctx.moveTo(69.5, -82.5); ctx.lineTo(76, -89);
            ctx.moveTo(69.5, -82.5); ctx.lineTo(63, -76); ctx.moveTo(69.5, -82.5); ctx.lineTo(76, -76);
            ctx.moveTo(64, -86); ctx.lineTo(75, -79); ctx.moveTo(75, -86); ctx.lineTo(64, -79);
            ctx.stroke();
        }

        // Smoke wisps from the front motor area below 50% HP — darker below 25%
        if (dmgRatio < 0.5) {
            const darkSmoke = dmgRatio < 0.25;
            for (let wi = 0; wi < 3; wi++) {
                const ph = ((bgTick * 0.016) + wi * 0.34) % 1;
                const wx = 46 + Math.sin(bgTick * 0.07 + wi * 2.1) * 3 + ph * 7;
                const wy = -56 - ph * 40;
                ctx.save();
                ctx.globalAlpha = (1 - ph) * (darkSmoke ? 0.62 : 0.4);
                ctx.fillStyle = darkSmoke ? '#111827' : '#cbd5e1';
                ctx.beginPath(); ctx.arc(wx, wy, 3.5 + ph * 6.5, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        }

        // Front wheel — the last wheel standing. Rear wheels pop at stage25 (unchanged);
        // this one starts to wobble as HP nears 25% and keeps wobbling below it.
        {
            const wobbleAmt = (dmgRatio < 0.38 && !scorched) ? (0.38 - dmgRatio) * 9 : 0;
            const wobX = Math.sin(bgTick * 0.85) * wobbleAmt;
            const fx = 74 + wobX, fy = frontHubY;
            // Chrome front fender
            ctx.strokeStyle = chromeCol; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(fx, fy, 21, Math.PI * 1.12, Math.PI * 1.92); ctx.stroke();
            // Tyre + silver hub + spokes (spokes tilt with the wobble)
            ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(fx, fy, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.save();
            ctx.translate(fx, fy); ctx.rotate(Math.sin(bgTick * 0.7) * 0.14 * (wobbleAmt > 0 ? 1 : 0.25));
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
            for (let s = 0; s < 3; s++) {
                const a = s * Math.PI * 2 / 3 + 0.4;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.stroke();
            }
            ctx.restore();
            ctx.fillStyle = chromeCol;
            ctx.beginPath(); ctx.arc(fx, fy, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
        }

        // Electric Battery Explosion Shockwave Ring at 0% HP!
        if (bonusTesla.explosionRing && bonusTesla.explosionRing < 220) {
            bonusTesla.explosionRing += 9;
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, -55, bonusTesla.explosionRing, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Bangla Tesla HP Bar & Destruction Milestone Markers above roof
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-85, -148, 170, 13);
        ctx.fillStyle = dmgRatio > 0.5 ? '#22d3ee' : (dmgRatio > 0.25 ? '#f59e0b' : '#ef4444');
        ctx.fillRect(-83, -146, 166 * dmgRatio, 9);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-85, -148, 170, 13);
        ctx.restore();
    }

    // Draw Flying Bangla Tesla Debris Pieces
    debrisList.forEach(d => {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.fillStyle = d.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px Rajdhani';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, 0, 3);
        ctx.restore();
    });

    // DEFECT NOTE #6 v1.1.8: Tesla hazard moved to drawStageBackground() so it passes behind fighters, never becoming a visual support for downed fighters.

    // Draw Living Arenas Hazards: Diabari plane + ground wash shadow
    if (stageHazard.active && stageHazard.kind === 'plane') {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.4)';
        ctx.beginPath();
        ctx.ellipse(stageHazard.x, GROUND_Y + 14, 150, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.lineWidth = 2;
        for (let s = 0; s < 5; s++) {
            const sy = GROUND_Y - 6 - s * 7;
            ctx.beginPath();
            ctx.moveTo(stageHazard.x + 40 + s * 14, sy);
            ctx.lineTo(stageHazard.x + 130 + s * 14, sy - 3);
            ctx.stroke();
        }
        ctx.translate(stageHazard.x, 92 + Math.sin(bgTick * 0.05) * 3);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(-72, -9, 144, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.moveTo(58, -8); ctx.lineTo(86, 2); ctx.lineTo(58, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(-64, -8); ctx.lineTo(-88, -26); ctx.lineTo(-74, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0369a1';
        for (let wdi = 0; wdi < 6; wdi++) ctx.fillRect(-38 + wdi * 15, -4, 8, 5);
        ctx.restore();
    }

    // Draw Living Arenas Hazards: Shahabuddin Park stray cricket ball
    if (stageHazard.active && stageHazard.kind === 'ball') {
        ctx.save();
        ctx.translate(stageHazard.x, stageHazard.y);
        ctx.rotate(bgTick * 0.3);
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 6.5, -1.1, 1.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 6.5, Math.PI - 1.1, Math.PI + 1.1); ctx.stroke();
        ctx.restore();
    }

    // Draw Living Arenas Hazards: Lalbagh pigeon burst flock
    if (stageHazard.active && stageHazard.kind === 'pigeons') {
        ctx.save();
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#64748b';
        stageHazard.birds.forEach(bd => {
            const bx = stageHazard.x + bd.dx;
            const by = 318 + bd.dy + Math.sin(bgTick * 0.3 + bd.flap) * 7;
            const flap = Math.sin(bgTick * 0.55 + bd.flap) * 6;
            ctx.beginPath(); ctx.ellipse(bx, by, 10, 5.5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(bx - 3, by - 3); ctx.lineTo(bx - 10, by - 8 - flap);
            ctx.moveTo(bx + 3, by - 3); ctx.lineTo(bx + 9, by - 6 - flap);
            ctx.stroke();
        });
        ctx.restore();
    }

    // Draw Living Arenas Hazards: Dhanmondi 32 falling plaster chunk
    if (stageHazard.active && stageHazard.kind === 'plaster') {
        ctx.save();
        ctx.translate(stageHazard.x, stageHazard.y);
        ctx.rotate(Math.sin(bgTick * 0.1) * 0.2);
        ctx.fillStyle = '#d6d3d1';
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-16, -9); ctx.lineTo(13, -12); ctx.lineTo(17, 7); ctx.lineTo(-11, 12); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    // Dhanmondi 32 quiet warning: a thin trickle of dust where plaster will fall
    if (!stageHazard.active && stageHazard.warnTimer > 0 && STAGES[selectedStageIndex].id === 'dhanmondi32') {
        ctx.save();
        ctx.fillStyle = 'rgba(214, 211, 209, 0.5)';
        for (let d = 0; d < 6; d++) {
            const dy = ((bgTick * 2.2 + d * 47) % 330);
            ctx.fillRect(stageHazard.warnX - 12 + (d * 5) % 24, 100 + dy, 2.4, 2.4);
        }
        ctx.restore();
    }

    // Draw Aloo & Borhani Pickups
    pickups.forEach(pk => {
        ctx.save();
        ctx.translate(pk.x, pk.y + Math.sin(bgTick * 0.15) * 4);
        ctx.fillStyle = pk.type === 'aloo' ? '#f59e0b' : '#fef3c7';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pk.type === 'aloo' ? '🥔' : '🥛', 0, 5);
        ctx.restore();
    });

    // Draw v1.0 Street Pickups waiting on the ground
    streetPickups.forEach(sp => {
        ctx.save();
        if (sp.life < 120 && Math.floor(bgTick / 6) % 2 === 0) ctx.globalAlpha = 0.35;
        ctx.translate(sp.x, sp.y - 12 + Math.sin(bgTick * 0.12 + sp.bob) * 2);
        drawPickupShape(ctx, sp.type, 1);
        ctx.restore();
    });

    // Draw Projectiles
    projectiles.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.tick * 0.22);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.isUlti ? 24 : 15;

        const r = p.radius * 0.78;
        if (p.type === 'thrown') {
            // v1.0 Hurled street object, tumbling through the air
            ctx.rotate(-p.tick * 0.22);
            drawPickupShape(ctx, p.pickupType, 1);
        } else if (p.type === 'bell') {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f42a41';
            ctx.lineWidth = 3;
            ctx.stroke();
        } else if (p.type === 'chili' || p.type === 'shock') {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(-3, -2, r * 0.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.type === 'claw') {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 5;
            for (let offset = -10; offset <= 10; offset += 10) {
                ctx.beginPath();
                ctx.arc(0, offset, r, -0.8, 0.8);
                ctx.stroke();
            }
        } else if (p.type === 'raga') {
            // Baul Mystic Ektara Musical Soundwave Mandala
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 18px serif';
            ctx.textAlign = 'center';
            ctx.fillText('♪', 0, 6);
        } else if (p.type === 'leaf') {
            // Rupa Bibi's Cha-Pata Razor Tea-Leaf Swirl
            ctx.fillStyle = '#10b981';
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            for (let l = 0; l < 3; l++) {
                ctx.save();
                ctx.rotate((l * Math.PI * 2) / 3);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.quadraticCurveTo(r * 0.7, -r * 0.5, r, 0);
                ctx.quadraticCurveTo(r * 0.7, r * 0.5, 0, 0);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }
        } else if (p.type === 'agni') {
            // Aparajita's Dhunuchi Agni Fire Spiral & Jamdani Flame Wave
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(2, -2, r * 0.72, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.type === 'tesla') {
            // Don Boro Bhai's "VIP Protocol" Mini Mishuk — same green/red easybike language, simplified
            ctx.rotate(-p.tick * 0.22); // Keep upright while ramming forward!
            // Canopy over the passenger bench (left) with red valance
            ctx.fillStyle = '#67785f'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5;
            ctx.fillRect(-24, -14, 20, 12); ctx.strokeRect(-24, -14, 20, 12);
            ctx.fillStyle = '#b91c1c'; ctx.fillRect(-24, -18, 22, 5); ctx.strokeRect(-24, -18, 22, 5);
            ctx.fillStyle = '#fde047'; ctx.font = 'bold 5px Bungee, sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('VIP', -13, -14.2);
            // Green body + red bench hint
            ctx.fillStyle = '#16a34a'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(-24, -4, 38, 14, 4); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#dc2626'; ctx.fillRect(-22, -7, 16, 4);
            // Tiny battery hint under the bench
            ctx.fillStyle = '#0284c7'; ctx.fillRect(-18, 3, 12, 5);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 4px monospace';
            ctx.fillText('12V', -12, 7);
            // Motorbike front: fork, square headlight, front + rear wheels
            ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(19, 8); ctx.stroke();
            ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2;
            ctx.fillRect(11, -13, 8, 7); ctx.strokeRect(11, -13, 8, 7);
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(-15, 11, 6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(19, 11, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath(); ctx.arc(-15, 11, 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(19, 11, 2.2, 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'drone') {
            // Game BABA's Tactical Quad-Rotor Cyber Drone
            ctx.rotate(-p.tick * 0.22);
            const dir = p.vx >= 0 ? 1 : -1;
            const scale = p.isUlti ? 1.3 : 1.0;
            ctx.scale(dir * scale, scale);

            // Trailing cyan speed lines
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
            ctx.lineWidth = 2;
            for (let i = -1; i <= 1; i++) {
                const len = 18 + ((p.tick + Math.abs(i) * 5) % 10);
                ctx.beginPath();
                ctx.moveTo(-22, i * 8);
                ctx.lineTo(-22 - len, i * 8);
                ctx.stroke();
            }

            // Quad-rotor arms
            const rotors = [[-19, -11], [19, -11], [-14, 9], [14, 9]];
            ctx.strokeStyle = '#0ea5e9';
            ctx.lineWidth = 2.5;
            rotors.forEach(([rx, ry]) => {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(rx, ry);
                ctx.stroke();
            });

            // Sleek black-and-electric-blue chassis
            ctx.fillStyle = '#090d16';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-17, -7, 34, 14, 5);
            ctx.fill();
            ctx.stroke();

            // Electric-blue top trim
            ctx.fillStyle = '#0ea5e9';
            ctx.fillRect(-10, -5, 18, 3);

            // Glowing cyan core & front optic lens
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(0, 1, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.arc(11, 0, 3.2, 0, Math.PI * 2);
            ctx.fill();

            // Spinning cyan rotor blades
            const spinW = 11 * Math.sin(p.tick * 0.9);
            rotors.forEach(([rx, ry]) => {
                ctx.fillStyle = '#0f172a';
                ctx.beginPath();
                ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(rx - spinW, ry);
                ctx.lineTo(rx + spinW, ry);
                ctx.stroke();
            });
        } else {
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 1.6);
            ctx.stroke();
        }
        ctx.restore();
    });

    // Draw Particles & Callouts
    particles.forEach(pt => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    floatingTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.font = `800 ${ft.size}px 'Bungee', 'Hind Siliguri', sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });
}

/********************************************************************
 * 7. 8 LIVING DHAKA STAGES WITH 3-LAYER PARALLAX & REACTIVE CROWDS
 ********************************************************************/
function drawSpectatorCrowd(ctx, spectators, panMid) {
    const isCheering = crowdCheerTimer > 0;
    if (crowdCheerTimer > 0) crowdCheerTimer--;

    spectators.forEach((sp, i) => {
        ctx.save();
        const jumpY = isCheering ? Math.abs(Math.sin(bgTick * 0.32 + i * 1.3)) * 14 : Math.sin(bgTick * 0.08 + i) * 2;
        const sx = sp.x + panMid;
        const sy = sp.y - jumpY;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(sx, sp.y + 2, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Torso (Kurta / Sharee / Fatua)
        ctx.fillStyle = sp.top;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - 10, sy - 38, 20, 26, 5);
        ctx.fill();
        ctx.stroke();

        // Waving Arms (Raise high when cheering!)
        const armAngle = isCheering ? Math.sin(bgTick * 0.4 + i) * 0.5 - 2.3 : 0.4;
        ctx.strokeStyle = sp.top;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - 9, sy - 33);
        ctx.lineTo(sx - 9 + Math.cos(armAngle) * 14, sy - 33 + Math.sin(armAngle) * 14);
        ctx.moveTo(sx + 9, sy - 33);
        ctx.lineTo(sx + 9 - Math.cos(armAngle) * 14, sy - 33 + Math.sin(armAngle) * 14);
        ctx.stroke();

        // Head
        ctx.fillStyle = '#c68642';
        ctx.beginPath();
        ctx.arc(sx, sy - 46, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hair / Cap / Gamcha headband
        ctx.fillStyle = sp.hat || '#0f172a';
        ctx.fillRect(sx - 8, sy - 53, 16, 4.5);

        // Cheer Callout Bubble when excited!
        if (isCheering && sp.cheer && (i + Math.floor(bgTick / 20)) % 2 === 0) {
            ctx.font = 'bold 10px "Hind Siliguri", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fde047';
            ctx.fillText(sp.cheer, sx, sy - 60);
        }
        ctx.restore();
    });
}

function drawStageBackground(ctx) {
    bgTick++;
    const stage = STAGES[selectedStageIndex] || STAGES[0];

    // Compute smooth 3-Layer Parallax Camera Pan from fighter positions
    const midPointX = isBonusStage ? p1.x : (p1.x + p2.x) * 0.5;
    const targetPan = ((midPointX - canvas.width * 0.5) / (canvas.width * 0.5)) * -28;
    cameraPanX += (targetPan - cameraPanX) * 0.1;
    const panFar = cameraPanX * 0.35;
    const panMid = cameraPanX * 0.75;
    const panFore = cameraPanX * 1.25;

    // Certified Painted Arena Background (lazy-loaded on demand)
    const bgImg = loadStageImage(stage.id);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        const pan = cameraPanX * 0.45;
        ctx.drawImage(bgImg, -28 + pan, 0, canvas.width + 56, canvas.height);

        // Destructible slots: Stage 2 keeps its breakable crates, Stage 3 keeps its kettle spot
        if (stage.id === 'sadarghat') {
            stageCrates.forEach(crate => {
                if (crate.hp <= 0) return;
                ctx.save();
                ctx.fillStyle = '#92400e';
                ctx.fillRect(crate.x - 26, crate.y - 52, 52, 52);
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 2.5;
                ctx.strokeRect(crate.x - 26, crate.y - 52, 52, 52);
                ctx.beginPath();
                ctx.moveTo(crate.x - 26, crate.y - 52);
                ctx.lineTo(crate.x + 26, crate.y);
                ctx.stroke();
                ctx.fillStyle = '#fef3c7';
                ctx.font = 'bold 10px Rajdhani';
                ctx.textAlign = 'center';
                ctx.fillText('চাঁদপুর কার্গো', crate.x, crate.y - 24);
                ctx.restore();
            });
        } else if (stage.id === 'tsc') {
            // DEFECT NOTE #11 (D4): Coded kettle spot + steam on TSC without raw placeholder debug rectangle
            ctx.save();
            ctx.translate(panMid, 0);
            ctx.save();
            ctx.translate(480, GROUND_Y - 24);
            drawPickupShape(ctx, 'kettle', 1.2);
            ctx.restore();
            for (let s = 0; s < 6; s++) {
                const ph = ((bgTick * 0.011) + s * 0.19) % 1;
                const sx = 475 + (s % 3) * 12 + Math.sin(bgTick * 0.05 + s * 2) * 4 - ph * 6;
                const sy = GROUND_Y - 60 - ph * 50;
                ctx.fillStyle = `rgba(226, 232, 240, ${0.34 * (1 - ph)})`;
                ctx.beginPath();
                ctx.arc(sx, sy, 3 + ph * 8, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Tesla Hazard on Puran Dhaka
        if (stage.id === 'goli' && stageHazard.active && stageHazard.kind === 'tesla') {
            ctx.save();
            ctx.translate(stageHazard.x, GROUND_Y);
            ctx.save();
            ctx.globalAlpha = 0.45;
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.moveTo(-55, -45);
            ctx.lineTo(-190, -80);
            ctx.lineTo(-190, -10);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.roundRect(-54, -74, 108, 56, 12);
            ctx.fill();
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-44, -68, 30, 24);
            ctx.fillRect(-6, -68, 50, 24);

            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.arc(-30, -18, 18, 0, Math.PI * 2);
            ctx.arc(30, -18, 18, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 9px "Press Start 2P"';
            ctx.fillText('TESLA', -26, -30);
            ctx.restore();
        }

        // Reflective Monsoon rain on TSC
        if (stage.id === 'tsc') {
            ctx.save();
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.4)';
            ctx.lineWidth = 1.2;
            for (let r = 0; r < 45; r++) {
                const rx = (r * 23 + bgTick * 8) % canvas.width;
                const ry = (r * 37 + bgTick * 18) % GROUND_Y;
                ctx.beginPath();
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx - 4, ry + 16);
                ctx.stroke();
            }
            ctx.restore();
        }

        return;
    }

    if (stage.id === 'goli') {
        // === STAGE 1: PURAN DHAKA RICKSHAW GOLI (Parallax + Tangled Wires + Cheering Crowd) ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#1e1b4b');
        skyGrad.addColorStop(0.55, '#7c2d12');
        skyGrad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        // Far Layer: Old Dhaka Mosque Domes & Minarets Silhouette
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.beginPath();
        ctx.arc(480, 195, 85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.beginPath();
        ctx.arc(310, GROUND_Y - 190, 48, Math.PI, 0);
        ctx.arc(650, GROUND_Y - 180, 42, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(250, GROUND_Y - 250, 10, 250);
        ctx.fillRect(705, GROUND_Y - 240, 10, 240);
        ctx.restore();

        // Midground Layer: Buildings, Neon Bangla Signs & Tea Stall
        ctx.save();
        ctx.translate(panMid, 0);
        const buildings = [
            { x: -10, w: 155, h: 275, c: '#1e293b', sign: 'মামা হালিম', sc: '#ec4899' },
            { x: 155, w: 165, h: 235, c: '#334155', sign: 'বংশাল রিকশা', sc: '#06b6d4' },
            { x: 640, w: 155, h: 255, c: '#334155', sign: 'নাজিরাবাজার', sc: '#10b981' },
            { x: 805, w: 165, h: 290, c: '#1e293b', sign: 'বাকরখানি ঘর', sc: '#f59e0b' }
        ];
        buildings.forEach(b => {
            ctx.fillStyle = b.c;
            ctx.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
            ctx.fillStyle = '#fde047';
            for (let wy = GROUND_Y - b.h + 28; wy < GROUND_Y - 75; wy += 42) {
                for (let wx = b.x + 18; wx < b.x + b.w - 25; wx += 36) {
                    ctx.fillRect(wx, wy, 16, 22);
                }
            }
            // Glowing Neon Bangla Shop Signboard
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = b.sc;
            ctx.lineWidth = 2;
            ctx.fillRect(b.x + 14, GROUND_Y - 72, b.w - 28, 24);
            ctx.strokeRect(b.x + 14, GROUND_Y - 72, b.w - 28, 24);
            ctx.fillStyle = b.sc;
            ctx.font = 'bold 12px "Hind Siliguri", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(b.sign, b.x + b.w / 2, GROUND_Y - 56);
        });

        // Iconic Tangled Overhead Dhaka Electric Cables & Perching Crows!
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        for (let w = 0; w < 4; w++) {
            ctx.beginPath();
            ctx.moveTo(-40, 72 + w * 11);
            ctx.quadraticCurveTo(480, 118 + w * 14, 1000, 68 + w * 10);
            ctx.stroke();
        }

        // Center Kacchi & Tea Stall
        ctx.fillStyle = '#78350f';
        ctx.fillRect(360, GROUND_Y - 115, 240, 115);
        ctx.fillStyle = '#006a4e';
        ctx.fillRect(345, GROUND_Y - 130, 270, 18);
        ctx.fillStyle = '#f42a41';
        ctx.fillRect(385, GROUND_Y - 162, 190, 30);
        ctx.strokeStyle = '#fbbf24';
        ctx.strokeRect(385, GROUND_Y - 162, 190, 30);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ হাজীর বিরিয়ানি ও চা ★', 480, GROUND_Y - 142);
        ctx.restore();

        // Living detail: cycle-rickshaws pedalling through the goli behind the crowd
        ctx.save();
        ctx.translate(panMid, 0);
        [0, 1].forEach(k => {
            const rx = ((bgTick * (1.5 + k * 0.45) + k * 620) % 1420) - 230;
            const ry = GROUND_Y - 4 + Math.sin(bgTick * 0.3 + k * 2) * 1.2;
            ctx.save();
            ctx.translate(rx, ry);
            if (k === 1) ctx.scale(-1, 1);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(-16, 0, 9, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(20, 0, 9, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = k ? '#0ea5e9' : '#f43f5e';
            ctx.fillRect(-24, -20, 34, 6);
            ctx.beginPath(); ctx.arc(-8, -22, 17, Math.PI, 0); ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(8, -16, 16, 10);
            ctx.fillStyle = '#c68642';
            ctx.beginPath(); ctx.arc(26, -26, 5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(24, -21); ctx.lineTo(18, -8); ctx.stroke();
            ctx.restore();
        });
        ctx.restore();

        // Reactive Cheering Spectators in Puran Dhaka Goli
        drawSpectatorCrowd(ctx, [
            { x: 135, y: GROUND_Y, top: '#f43f5e', hat: '#ffffff', cheer: 'সাবাশ মামা!' },
            { x: 325, y: GROUND_Y, top: '#10b981', hat: '#f42a41', cheer: 'মার ঘুরাইয়া!' },
            { x: 625, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'খেলা হবে!' },
            { x: 825, y: GROUND_Y, top: '#06b6d4', hat: '#fde047', cheer: 'কড়া হিট!' }
        ], panMid);

    } else if (stage.id === 'sadarghat') {
        // === STAGE 2: SADARGHAT LAUNCH TERMINAL ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#090d16');
        skyGrad.addColorStop(0.6, '#1e3a8a');
        skyGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 310, canvas.width, 155);

        const launchBob = Math.sin(bgTick * 0.04) * 4;
        ctx.save();
        ctx.translate(480 + panMid, 295 + launchBob);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(-310, 25);
        ctx.lineTo(310, 25);
        ctx.lineTo(280, 65);
        ctx.lineTo(-280, 65);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-260, -15, 520, 40);
        ctx.fillRect(-230, -52, 460, 35);
        ctx.fillStyle = '#006a4e';
        ctx.fillRect(-130, -80, 260, 24);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('এম.ভি. সোনার বাংলা (সদরঘাট)', 0, -64);
        ctx.restore();

        // Far Layer: terminal blocks on both banks of the ghat
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
        ctx.fillRect(-30, 218, 210, 92);
        ctx.fillRect(790, 232, 200, 78);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('সদরঘাট টার্মিনাল', 75, 248);
        ctx.restore();

        // Animated Buriganga Water Shimmer
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
        ctx.lineWidth = 2;
        for (let s = 0; s < 14; s++) {
            const sx = ((s * 131 + bgTick * (1 + (s % 3) * 0.4)) % (canvas.width + 80)) - 40;
            const sy = 330 + (s % 5) * 26 + Math.sin(bgTick * 0.05 + s) * 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + 26 + (s % 4) * 7, sy);
            ctx.stroke();
        }
        ctx.restore();

        // Living detail: a smaller launch forever docking — creeps in, bobs, creeps out
        ctx.save();
        const dockPhase = (bgTick % 1500) / 1500;
        const dockX = 118 + Math.sin(dockPhase * Math.PI * 2) * 58 + panMid * 0.5;
        ctx.translate(dockX, 322 + Math.sin(bgTick * 0.05) * 2.5);
        ctx.fillStyle = '#164e63';
        ctx.beginPath();
        ctx.moveTo(-64, 10); ctx.lineTo(64, 10); ctx.lineTo(50, 26); ctx.lineTo(-50, 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-46, -12, 92, 22);
        ctx.fillStyle = '#f59e0b';
        for (let wx = -36; wx <= 30; wx += 15) ctx.fillRect(wx, -7, 9, 10);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 9px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('এম.ভি. মধুমতি', 0, -18);
        ctx.restore();

        // Living detail: dinghy boatman rowing across the ghat
        ctx.save();
        const boatX = ((bgTick * 1.1) % 1240) - 140 + panMid * 0.4;
        ctx.translate(boatX, 428 + Math.sin(bgTick * 0.07) * 2);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(-34, 0); ctx.quadraticCurveTo(0, 12, 34, 0); ctx.lineTo(26, 8); ctx.lineTo(-26, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c68642';
        ctx.beginPath(); ctx.arc(2, -8, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2.5;
        const oar = Math.sin(bgTick * 0.12) * 6;
        ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(22, 4 + oar); ctx.stroke();
        ctx.restore();

        drawSpectatorCrowd(ctx, [
            { x: 265, y: GROUND_Y, top: '#38bdf8', hat: '#ffffff', cheer: 'লঞ্চ ছাড়লো!' },
            { x: 410, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'সাবাশ!' },
            { x: 560, y: GROUND_Y, top: '#ec4899', hat: '#0f172a', cheer: 'জমে গেছে!' },
            { x: 705, y: GROUND_Y, top: '#10b981', hat: '#fde047', cheer: 'ওস্তাদ!' }
        ], panMid);

    } else if (stage.id === 'beribadh') {
        // === STAGE 4: MOHAMMADPUR BERIBADH — SUNSET FLOOD EMBANKMENT ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#7c2d12');
        skyGrad.addColorStop(0.45, '#ea580c');
        skyGrad.addColorStop(0.8, '#fbbf24');
        skyGrad.addColorStop(1, '#fde68a');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        // Far Layer: low sun hanging over the floodplain
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.3)';
        ctx.beginPath();
        ctx.arc(300, 268, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
        ctx.beginPath();
        ctx.arc(300, 268, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // River Floodplain Band with Animated Sunset Glints
        ctx.fillStyle = '#92400e';
        ctx.fillRect(0, 300, canvas.width, 42);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(0, 300, canvas.width, 8);
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
        ctx.lineWidth = 2;
        for (let s = 0; s < 10; s++) {
            const sx = ((s * 149 + bgTick * 0.8) % (canvas.width + 60)) - 30;
            const sy = 312 + (s % 3) * 10;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + 30, sy);
            ctx.stroke();
        }

        // Living detail: kites riding the embankment breeze — swooping, swaying, tails rippling
        const kiteCols = ['#f43f5e', '#06b6d4', '#facc15', '#a855f7', '#22c55e', '#f8fafc'];
        for (let k = 0; k < 6; k++) {
            const kx = 130 + k * 140 + Math.sin(bgTick * 0.013 + k * 1.9) * 42 + panFar;
            const ky = 74 + (k % 3) * 38 + Math.cos(bgTick * 0.017 + k * 2.6) * 20;
            ctx.save();
            ctx.translate(kx, ky);
            ctx.rotate(Math.sin(bgTick * 0.03 + k) * 0.35);
            ctx.fillStyle = kiteCols[k];
            ctx.beginPath();
            ctx.moveTo(0, -13); ctx.lineTo(10, 0); ctx.lineTo(0, 15); ctx.lineTo(-10, 0); ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let tSeg = 0; tSeg < 4; tSeg++) {
                const tx = Math.sin(bgTick * 0.06 + k + tSeg) * (3 + tSeg * 1.5);
                if (tSeg === 0) ctx.moveTo(0, 15 + tSeg * 9); else ctx.lineTo(tx, 15 + tSeg * 9);
            }
            ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(kx, ky + 14);
            ctx.quadraticCurveTo(kx + 24, ky + 110, kx + 46, GROUND_Y - 42);
            ctx.stroke();
        }

        // Midground: the embankment slope itself, street-food carts on its crest
        ctx.save();
        ctx.translate(panMid, 0);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(-40, GROUND_Y);
        ctx.lineTo(240, GROUND_Y - 88);
        ctx.lineTo(720, GROUND_Y - 88);
        ctx.lineTo(1000, GROUND_Y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a16207';
        ctx.fillRect(240, GROUND_Y - 92, 480, 6);
        [[330, '#dc2626', 'ফুচকা'], [600, '#0369a1', 'ঝালমুড়ি']].forEach(([cx, cc, label]) => {
            const cy = GROUND_Y - 92;
            ctx.fillStyle = '#451a03';
            ctx.fillRect(cx - 34, cy - 40, 68, 34);
            ctx.fillStyle = cc;
            ctx.beginPath(); ctx.arc(cx, cy - 40, 38, Math.PI, 0); ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(cx - 22, cy - 4, 7, 0, Math.PI * 2); ctx.arc(cx + 22, cy - 4, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef3c7';
            ctx.font = 'bold 11px "Hind Siliguri", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(label, cx, cy - 46);
        });
        ctx.restore();

        // Adda Crowd along the slope
        drawSpectatorCrowd(ctx, [
            { x: 150, y: GROUND_Y, top: '#f43f5e', hat: '#ffffff', cheer: 'ঘুড়ি উড়লো!' },
            { x: 335, y: GROUND_Y, top: '#10b981', hat: '#f42a41', cheer: 'বাতাস কড়া!' },
            { x: 620, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'সাবাশ!' },
            { x: 820, y: GROUND_Y, top: '#06b6d4', hat: '#fde047', cheer: 'জমে গেছে!' }
        ], panMid);

    } else if (stage.id === 'tsc') {
        // === STAGE 4: TSC MONSOON CHAYER DOKAN ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#020617');
        skyGrad.addColorStop(0.6, '#0f172a');
        skyGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        if (Math.random() < 0.006) lightningAlpha = 0.65;
        if (lightningAlpha > 0) {
            ctx.fillStyle = `rgba(224, 242, 254, ${lightningAlpha})`;
            ctx.fillRect(0, 0, canvas.width, GROUND_Y);
            lightningAlpha *= 0.85;
        }

        ctx.save();
        ctx.translate(panMid, 0);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(100, GROUND_Y - 170, 760, 22);
        ctx.fillRect(190, GROUND_Y - 148, 28, 148);
        ctx.fillRect(740, GROUND_Y - 148, 28, 148);

        // Glowing TSC Tong Tea Stall
        ctx.fillStyle = '#451a03';
        ctx.fillRect(390, GROUND_Y - 110, 180, 110);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(380, GROUND_Y - 125, 200, 18);
        const bulbGrad = ctx.createRadialGradient(480, GROUND_Y - 85, 5, 480, GROUND_Y - 85, 95);
        bulbGrad.addColorStop(0, 'rgba(253, 224, 71, 0.7)');
        bulbGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = bulbGrad;
        ctx.beginPath();
        ctx.arc(480, GROUND_Y - 85, 95, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 14px "Hind Siliguri", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☕ টিএসসি মালাই চা ও আড্ডা ☕', 480, GROUND_Y - 92);
        ctx.restore();

        // Living detail: kettle steam curling up from the tong stall into the rain
        ctx.save();
        ctx.translate(panMid, 0);
        for (let s = 0; s < 6; s++) {
            const ph = ((bgTick * 0.011) + s * 0.19) % 1;
            const sx = 448 + (s % 3) * 26 + Math.sin(bgTick * 0.05 + s * 2) * 6 - ph * 10;
            const sy = GROUND_Y - 118 - ph * 74;
            ctx.fillStyle = `rgba(226, 232, 240, ${0.34 * (1 - ph)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 5 + ph * 11, 0, Math.PI * 2);
            ctx.fill();
        }
        // Living detail: rain umbrellas bobbing over the adda crowd
        [[300, '#dc2626'], [660, '#0369a1']].forEach(([ux, uc], ui) => {
            const bob = Math.sin(bgTick * 0.09 + ui * 2.2) * 2.5;
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(ux, GROUND_Y - 52 + bob); ctx.lineTo(ux, GROUND_Y - 82 + bob); ctx.stroke();
            ctx.fillStyle = uc;
            ctx.beginPath(); ctx.arc(ux, GROUND_Y - 80 + bob, 40, Math.PI, 0); ctx.fill();
        });
        ctx.restore();

        drawSpectatorCrowd(ctx, [
            { x: 245, y: GROUND_Y, top: '#ec4899', hat: '#0f172a', cheer: 'এক কাপ মালাই চা!' },
            { x: 355, y: GROUND_Y, top: '#06b6d4', hat: '#0f172a', cheer: 'জমে ক্ষীর!' },
            { x: 605, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'টিএসসি জিন্দাবাদ!' },
            { x: 710, y: GROUND_Y, top: '#a855f7', hat: '#fde047', cheer: 'সাবাশ দিদি!' }
        ], panMid);

        // Falling Slanted Monsoon Rain Streaks
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.5;
        for (let r = 0; r < 55; r++) {
            const rx = ((r * 73 + bgTick * 9) % (canvas.width + 60)) - 30;
            const ry = ((r * 59 + bgTick * 18) % GROUND_Y);
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 8, ry + 22);
            ctx.stroke();
        }

    } else if (stage.id === 'diabari') {
        // === STAGE 5: UTTARA DIABARI — AIRPORT FIELDS (huge sky, periodic planes) ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#075985');
        skyGrad.addColorStop(0.5, '#38bdf8');
        skyGrad.addColorStop(1, '#bae6fd');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        // Drifting Clouds across the huge open sky
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.75)';
        [[150, 66, 46], [430, 44, 34], [700, 84, 52], [880, 40, 28]].forEach(([cx, cy, cr], ci) => {
            const drift = ((bgTick * (0.14 + ci * 0.03) + ci * 260) % 1150) - 100;
            ctx.beginPath();
            ctx.arc(cx - 480 + drift, cy, cr, 0, Math.PI * 2);
            ctx.arc(cx - 480 + drift + cr * 0.8, cy + 6, cr * 0.66, 0, Math.PI * 2);
            ctx.arc(cx - 480 + drift - cr * 0.8, cy + 7, cr * 0.6, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();

        // Living detail: a distant jet crosses the sky every pass, contrail fading behind
        const farPlaneX = ((bgTick * 2.6) % 2600) - 800 + panFar;
        if (farPlaneX > -160 && farPlaneX < canvas.width + 160) {
            ctx.save();
            ctx.translate(farPlaneX, 92 + Math.sin(bgTick * 0.02) * 4);
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-52, 3);
            ctx.lineTo(-190, 9 + Math.sin(bgTick * 0.05) * 2);
            ctx.stroke();
            ctx.fillStyle = '#f1f5f9';
            ctx.beginPath();
            ctx.roundRect(-46, -6, 92, 12, 6);
            ctx.fill();
            ctx.fillStyle = '#0284c7';
            ctx.beginPath();
            ctx.moveTo(36, -5); ctx.lineTo(58, 2); ctx.lineTo(36, 3); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(-40, -5); ctx.lineTo(-56, -18); ctx.lineTo(-46, 2); ctx.closePath(); ctx.fill();
            ctx.restore();
        }

        // Far Layer: airport tower + terminal (right), metro depot & elevated line (left)
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(12, 74, 110, 0.55)';
        ctx.fillRect(716, 238, 210, 62);            // terminal block
        ctx.fillRect(806, 168, 16, 132);            // control tower shaft
        ctx.fillRect(790, 150, 48, 22);             // tower cab
        ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
        ctx.fillRect(794, 154, 40, 10);
        ctx.fillStyle = 'rgba(12, 74, 110, 0.45)';
        ctx.fillRect(-30, 262, 330, 38);            // metro depot shed
        for (let dx = -10; dx < 290; dx += 42) ctx.fillRect(dx, 276, 22, 24);
        ctx.fillStyle = 'rgba(71, 85, 105, 0.6)';
        ctx.fillRect(-40, 226, 620, 7);             // elevated metro beam
        for (let px = 10; px < 560; px += 92) ctx.fillRect(px, 233, 9, 34);
        ctx.restore();

        // Living detail: a metro train glides along the elevated line
        const trainX = ((bgTick * 3.4) % 1900) - 500 + panFar;
        if (trainX > -240 && trainX < 620) {
            ctx.save();
            ctx.translate(trainX, 204);
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.roundRect(-105, 0, 210, 22, 6); ctx.fill();
            ctx.fillStyle = '#059669';
            ctx.fillRect(-105, 13, 210, 5);
            ctx.fillStyle = '#0c4a6e';
            for (let tw = -92; tw < 90; tw += 26) ctx.fillRect(tw, 5, 17, 7);
            ctx.restore();
        }

        // Open Kite Fields: green bands, a fluttering windsock, tiny far kites
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 342, canvas.width, GROUND_Y - 342);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(0, 342, canvas.width, 10);
        ctx.strokeStyle = 'rgba(187, 247, 208, 0.4)';
        ctx.lineWidth = 2;
        for (let gx = 30; gx < canvas.width; gx += 74) {
            ctx.beginPath();
            ctx.moveTo(gx + Math.sin(bgTick * 0.04 + gx) * 2, GROUND_Y - 6);
            ctx.lineTo(gx + 4, GROUND_Y - 22);
            ctx.stroke();
        }
        ctx.save();
        ctx.translate(852 + panMid, GROUND_Y - 96);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 96); ctx.lineTo(0, 0); ctx.stroke();
        const sockWave = Math.sin(bgTick * 0.22) * 4;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(34, 4 + sockWave); ctx.lineTo(34, 13 + sockWave); ctx.lineTo(0, 10); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(12, 2 + sockWave * 0.4, 7, 10);
        ctx.restore();
        [[210, 150], [520, 118], [660, 168]].forEach(([kx, ky], ki) => {
            ctx.save();
            ctx.translate(kx + Math.sin(bgTick * 0.02 + ki * 2) * 14 + panFar, ky + Math.cos(bgTick * 0.025 + ki) * 9);
            ctx.rotate(Math.sin(bgTick * 0.04 + ki) * 0.3);
            ctx.fillStyle = ['#f43f5e', '#facc15', '#a855f7'][ki];
            ctx.beginPath();
            ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.closePath();
            ctx.fill();
            ctx.restore();
        });

        drawSpectatorCrowd(ctx, [
            { x: 190, y: GROUND_Y, top: '#38bdf8', hat: '#fde047', cheer: 'প্লেন আসছে!' },
            { x: 420, y: GROUND_Y, top: '#f43f5e', hat: '#ffffff', cheer: 'ঘুড়ি কাটা!' },
            { x: 640, y: GROUND_Y, top: '#10b981', hat: '#0f172a', cheer: 'সাবাশ!' },
            { x: 800, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'দিয়াবাড়ি!' }
        ], panMid);

    } else if (stage.id === 'park') {
        // === STAGE 6: TRI-STATE — SHAHABUDDIN PARK, GULSHAN ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#082f1d');
        skyGrad.addColorStop(0.55, '#14532d');
        skyGrad.addColorStop(1, '#4ade80');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        // Far Layer: Gulshan towers pale above the canopy line
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(203, 225, 213, 0.34)';
        [[40, 120, 66, 130], [150, 88, 54, 162], [700, 96, 72, 154], [820, 128, 60, 122], [610, 140, 48, 110]].forEach(([bx, by, bw, bh]) => {
            ctx.fillRect(bx, by, bw, bh);
        });
        ctx.fillStyle = 'rgba(240, 253, 244, 0.5)';
        for (let wy = 0; wy < 4; wy++) for (let wx = 0; wx < 3; wx++) ctx.fillRect(716 + wx * 20, 112 + wy * 30, 10, 13);
        ctx.restore();

        // Lake Corner (left): still water, soft shimmer
        ctx.fillStyle = '#0e7490';
        ctx.beginPath();
        ctx.ellipse(96, GROUND_Y - 4, 138, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(207, 250, 254, 0.55)';
        ctx.lineWidth = 1.6;
        for (let s = 0; s < 5; s++) {
            const sx = 22 + ((s * 37 + bgTick * 0.7) % 130);
            const sy = GROUND_Y - 10 + (s % 3) * 5;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + 18, sy);
            ctx.stroke();
        }

        // Midground: big rain trees — trunks and swaying layered canopies
        ctx.save();
        ctx.translate(panMid, 0);
        [[150, 120], [480, 96], [812, 116]].forEach(([tx, cr], ti) => {
            const sway = Math.sin(bgTick * 0.012 + ti * 2.1) * 3;
            ctx.fillStyle = '#3f2d1e';
            ctx.beginPath();
            ctx.moveTo(tx - 11, GROUND_Y);
            ctx.quadraticCurveTo(tx - 5, GROUND_Y - 120, tx - 22 + sway, GROUND_Y - 178);
            ctx.lineTo(tx + 20 + sway, GROUND_Y - 178);
            ctx.quadraticCurveTo(tx + 6, GROUND_Y - 110, tx + 12, GROUND_Y);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = ti === 1 ? '#166534' : '#14532d';
            ctx.beginPath();
            ctx.arc(tx + sway, GROUND_Y - 196, cr, 0, Math.PI * 2);
            ctx.arc(tx - cr * 0.55 + sway, GROUND_Y - 168, cr * 0.62, 0, Math.PI * 2);
            ctx.arc(tx + cr * 0.55 + sway, GROUND_Y - 170, cr * 0.66, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(74, 222, 128, 0.5)';
            ctx.beginPath();
            ctx.arc(tx - cr * 0.3 + sway, GROUND_Y - 214, cr * 0.4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Joggers' Path sweeping through the clearing
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.moveTo(-30, GROUND_Y - 34);
        ctx.quadraticCurveTo(480, GROUND_Y - 78, 990, GROUND_Y - 30);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(120, 113, 108, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-30, GROUND_Y - 34);
        ctx.quadraticCurveTo(480, GROUND_Y - 78, 990, GROUND_Y - 30);
        ctx.stroke();
        ctx.restore();

        // Living detail: joggers looping the path in both directions
        [[2.3, 1, '#f43f5e'], [-1.8, -1, '#0ea5e9']].forEach(([spd, dir, col], ji) => {
            const jx = dir > 0 ? ((bgTick * spd + ji * 700) % 1180) - 110 : canvas.width + 110 - ((bgTick * -spd + ji * 500) % 1180);
            const jy = GROUND_Y - 52 + Math.sin((jx / canvas.width) * Math.PI) * -14 + Math.abs(Math.sin(bgTick * 0.24 + ji)) * -3;
            ctx.save();
            ctx.translate(jx + panMid, jy);
            ctx.scale(dir, 1);
            const ph = bgTick * 0.24 + ji * 2;
            ctx.strokeStyle = col;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath(); // legs mid-stride
            ctx.moveTo(0, -16); ctx.lineTo(Math.sin(ph) * 11, 0);
            ctx.moveTo(0, -16); ctx.lineTo(Math.sin(ph + Math.PI) * 11, 0);
            ctx.moveTo(0, -30); ctx.lineTo(Math.sin(ph + Math.PI) * 8, -18); // arms
            ctx.moveTo(0, -30); ctx.lineTo(Math.sin(ph) * 8, -18);
            ctx.stroke();
            ctx.strokeStyle = '#1c1917';
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(2, -31); ctx.stroke(); // torso
            ctx.fillStyle = '#c68642';
            ctx.beginPath(); ctx.arc(4, -37, 5.5, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        });

        drawSpectatorCrowd(ctx, [
            { x: 265, y: GROUND_Y, top: '#a855f7', hat: '#ffffff', cheer: 'শাহাবুদ্দিন পার্ক!' },
            { x: 480, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'সাবাশ!' },
            { x: 700, y: GROUND_Y, top: '#06b6d4', hat: '#fde047', cheer: 'জগিং থামাও!' }
        ], panMid);

    } else if (stage.id === 'lalbagh') {
        // === STAGE 7: LALBAGH FORT — RED SANDSTONE & MUGHAL ARCHES ===
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#451a03');
        skyGrad.addColorStop(0.55, '#b45309');
        skyGrad.addColorStop(1, '#fcd34d');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        // Far Layer: the fort's long crenellated wall + domed tomb silhouette
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(69, 26, 3, 0.55)';
        ctx.fillRect(-40, 252, canvas.width + 80, 62);
        for (let cx = -30; cx < canvas.width + 40; cx += 34) ctx.fillRect(cx, 238, 18, 16);
        ctx.beginPath();
        ctx.arc(232, 252, 44, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(224, 178, 16, 34);
        ctx.beginPath();
        ctx.arc(232, 176, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Midground: main arched gateway, flanking walls, garden hedges & flower beds
        ctx.save();
        ctx.translate(panMid, 0);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(330, GROUND_Y - 168, 300, 168);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(96, GROUND_Y - 118, 234, 118);
        ctx.fillRect(630, GROUND_Y - 118, 234, 118);
        // Brick courses on the gateway
        ctx.strokeStyle = 'rgba(254, 226, 226, 0.16)';
        ctx.lineWidth = 1.4;
        for (let by = GROUND_Y - 156; by < GROUND_Y - 12; by += 15) {
            ctx.beginPath(); ctx.moveTo(338, by); ctx.lineTo(622, by); ctx.stroke();
        }
        // The great pointed arch (dark passage)
        ctx.fillStyle = '#1c0a05';
        ctx.beginPath();
        ctx.moveTo(424, GROUND_Y);
        ctx.lineTo(424, GROUND_Y - 84);
        ctx.quadraticCurveTo(480, GROUND_Y - 138, 536, GROUND_Y - 84);
        ctx.lineTo(536, GROUND_Y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Side arched niches on the flanking walls
        ctx.fillStyle = '#450a0a';
        [168, 268, 660, 760].forEach(nx => {
            ctx.beginPath();
            ctx.moveTo(nx - 22, GROUND_Y);
            ctx.lineTo(nx - 22, GROUND_Y - 52);
            ctx.quadraticCurveTo(nx, GROUND_Y - 82, nx + 22, GROUND_Y - 52);
            ctx.lineTo(nx + 22, GROUND_Y);
            ctx.closePath();
            ctx.fill();
        });
        // Gardens: hedges + flower beds
        ctx.fillStyle = '#14532d';
        ctx.beginPath(); ctx.roundRect(120, GROUND_Y - 34, 180, 26, 12); ctx.fill();
        ctx.beginPath(); ctx.roundRect(660, GROUND_Y - 34, 180, 26, 12); ctx.fill();
        ctx.fillStyle = '#f43f5e';
        for (let fx = 134; fx < 292; fx += 17) { ctx.beginPath(); ctx.arc(fx, GROUND_Y - 26 + (fx % 3) * 3, 3.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#facc15';
        for (let fx = 674; fx < 832; fx += 17) { ctx.beginPath(); ctx.arc(fx, GROUND_Y - 26 + (fx % 3) * 3, 3.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();

        // Living detail: fort flags rippling on both gate towers
        ctx.save();
        ctx.translate(panMid, 0);
        [[352, '#006a4e'], [608, '#f42a41']].forEach(([fx, fc], fi) => {
            ctx.strokeStyle = '#292524';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(fx, GROUND_Y - 168); ctx.lineTo(fx, GROUND_Y - 226); ctx.stroke();
            const w1 = Math.sin(bgTick * 0.16 + fi * 2) * 5;
            const w2 = Math.sin(bgTick * 0.16 + fi * 2 + 1.2) * 7;
            ctx.fillStyle = fc;
            ctx.beginPath();
            ctx.moveTo(fx, GROUND_Y - 226);
            ctx.quadraticCurveTo(fx + 20, GROUND_Y - 228 + w1, fx + 40, GROUND_Y - 222 + w2);
            ctx.quadraticCurveTo(fx + 20, GROUND_Y - 214 + w1, fx, GROUND_Y - 208);
            ctx.closePath();
            ctx.fill();
        });
        ctx.restore();

        // Living detail: a pigeon flock crosses the arches every pass
        const flockX = ((bgTick * 1.9) % 2300) - 420 + panFar;
        if (flockX > -200 && flockX < canvas.width + 60) {
            ctx.save();
            ctx.fillStyle = '#e7e5e4';
            ctx.strokeStyle = '#78716c';
            for (let b = 0; b < 5; b++) {
                const bx = flockX + b * 30 + (b % 2) * 10;
                const by = 148 + (b % 3) * 17 + Math.sin(bgTick * 0.3 + b * 1.6) * 6;
                const flap = Math.sin(bgTick * 0.55 + b * 1.6) * 5;
                ctx.beginPath(); ctx.ellipse(bx, by, 8, 4.4, 0, 0, Math.PI * 2); ctx.fill();
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(bx - 2, by - 2); ctx.lineTo(bx - 8, by - 6 - flap);
                ctx.moveTo(bx + 2, by - 2); ctx.lineTo(bx + 7, by - 5 - flap);
                ctx.stroke();
            }
            ctx.restore();
        }

        drawSpectatorCrowd(ctx, [
            { x: 205, y: GROUND_Y, top: '#f43f5e', hat: '#ffffff', cheer: 'লালবাগ কেল্লা!' },
            { x: 395, y: GROUND_Y, top: '#10b981', hat: '#fde047', cheer: 'সাবাশ!' },
            { x: 585, y: GROUND_Y, top: '#f59e0b', hat: '#0f172a', cheer: 'পায়রা উড়লো!' },
            { x: 770, y: GROUND_Y, top: '#06b6d4', hat: '#0f172a', cheer: 'কড়া খেলা!' }
        ], panMid);

    } else if (stage.id === 'dhanmondi32') {
        // === STAGE 8 (BOSS): DHANMONDI 32 — THE BROKEN HOUSE ===
        // Documentary tone: sombre, still, muted. No crowd, no cheers —
        // the only motion is dust drifting in the dusk light.
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, '#1c1917');
        skyGrad.addColorStop(0.6, '#44403c');
        skyGrad.addColorStop(1, '#78716c');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, GROUND_Y);

        // Pale, exhausted sun low behind the street
        ctx.save();
        ctx.translate(panFar, 0);
        ctx.fillStyle = 'rgba(214, 211, 209, 0.28)';
        ctx.beginPath();
        ctx.arc(760, 250, 46, 0, Math.PI * 2);
        ctx.fill();
        // Far Layer: neighbouring rooftops — the street around it goes on, grey and quiet
        ctx.fillStyle = 'rgba(28, 25, 23, 0.6)';
        ctx.fillRect(-30, 268, 190, 130);
        ctx.fillRect(726, 282, 220, 116);
        ctx.fillRect(60, 244, 60, 26);
        ctx.fillRect(800, 256, 52, 28);
        ctx.restore();

        // The Broken House (midground)
        ctx.save();
        ctx.translate(panMid, 0);
        // Standing left section of the facade
        ctx.fillStyle = '#57534e';
        ctx.fillRect(298, GROUND_Y - 252, 190, 252);
        // Scorched, weather-stained patches
        ctx.fillStyle = 'rgba(28, 25, 23, 0.35)';
        ctx.beginPath(); ctx.ellipse(350, GROUND_Y - 190, 42, 58, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(448, GROUND_Y - 96, 34, 44, -0.15, 0, Math.PI * 2); ctx.fill();
        // Exposed brick band where the plaster has fallen away
        ctx.fillStyle = '#6e3b32';
        ctx.fillRect(298, GROUND_Y - 128, 190, 52);
        ctx.strokeStyle = 'rgba(28, 25, 23, 0.4)';
        ctx.lineWidth = 1;
        for (let by = GROUND_Y - 122; by < GROUND_Y - 80; by += 9) {
            ctx.beginPath(); ctx.moveTo(300, by); ctx.lineTo(486, by); ctx.stroke();
        }
        for (let bx = 306; bx < 486; bx += 16) {
            ctx.beginPath(); ctx.moveTo(bx, GROUND_Y - 128); ctx.lineTo(bx, GROUND_Y - 76); ctx.stroke();
        }
        // Broken window holes — dark, jagged, empty
        ctx.fillStyle = '#0c0a09';
        [[322, 216, 40, 52], [392, 216, 40, 52], [322, 140, 40, 52], [392, 140, 40, 52]].forEach(([wx, wyUp, ww, wh]) => {
            const wy = GROUND_Y - wyUp;
            ctx.beginPath();
            ctx.moveTo(wx, wy + wh);
            ctx.lineTo(wx, wy + 6);
            ctx.lineTo(wx + ww * 0.4, wy);
            ctx.lineTo(wx + ww * 0.62, wy + 10);
            ctx.lineTo(wx + ww, wy + 3);
            ctx.lineTo(wx + ww, wy + wh);
            ctx.closePath();
            ctx.fill();
        });
        // One torn curtain remnant, hanging still
        ctx.fillStyle = 'rgba(168, 162, 158, 0.5)';
        ctx.beginPath();
        ctx.moveTo(396, GROUND_Y - 212);
        ctx.lineTo(414, GROUND_Y - 212);
        ctx.lineTo(410, GROUND_Y - 178);
        ctx.lineTo(398, GROUND_Y - 186);
        ctx.closePath();
        ctx.fill();
        // Cracks crawling down the standing wall
        ctx.strokeStyle = 'rgba(12, 10, 9, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(452, GROUND_Y - 250); ctx.lineTo(444, GROUND_Y - 208); ctx.lineTo(456, GROUND_Y - 168); ctx.lineTo(446, GROUND_Y - 132);
        ctx.moveTo(330, GROUND_Y - 128); ctx.lineTo(338, GROUND_Y - 96); ctx.lineTo(330, GROUND_Y - 60);
        ctx.stroke();
        // Collapsed right section: fallen slabs leaning into the ruin
        ctx.fillStyle = '#44403c';
        ctx.beginPath();
        ctx.moveTo(488, GROUND_Y - 252);
        ctx.lineTo(560, GROUND_Y - 196);
        ctx.lineTo(612, GROUND_Y - 118);
        ctx.lineTo(668, GROUND_Y);
        ctx.lineTo(488, GROUND_Y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.moveTo(496, GROUND_Y - 208); ctx.lineTo(588, GROUND_Y - 140); ctx.lineTo(600, GROUND_Y - 122); ctx.lineTo(508, GROUND_Y - 190); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(520, GROUND_Y - 128); ctx.lineTo(614, GROUND_Y - 58); ctx.lineTo(626, GROUND_Y - 42); ctx.lineTo(532, GROUND_Y - 112); ctx.closePath(); ctx.fill();
        // Exposed rebar jutting from the slab edges
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 2;
        [[560, 196, 584, 168], [574, 182, 606, 160], [612, 118, 640, 94], [626, 100, 660, 84], [488, 240, 466, 214]].forEach(([x1, y1u, x2, y2u]) => {
            ctx.beginPath();
            ctx.moveTo(x1, GROUND_Y - y1u);
            ctx.lineTo(x2, GROUND_Y - y2u);
            ctx.stroke();
        });
        // A bent, leaning street pole — nothing on it works anymore
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(206, GROUND_Y);
        ctx.quadraticCurveTo(196, GROUND_Y - 110, 178, GROUND_Y - 168);
        ctx.stroke();
        ctx.restore();

        // Rubble foreground: broken concrete, scattered brick, settled dust
        ctx.save();
        ctx.translate(panFore, 0);
        ctx.fillStyle = '#3f3a36';
        ctx.beginPath();
        ctx.moveTo(180, GROUND_Y + 4);
        ctx.lineTo(300, GROUND_Y - 30);
        ctx.lineTo(430, GROUND_Y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4a423c';
        ctx.beginPath();
        ctx.moveTo(520, GROUND_Y + 4);
        ctx.lineTo(636, GROUND_Y - 24);
        ctx.lineTo(760, GROUND_Y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6e3b32';
        [[238, 6, 20, 9], [338, 2, 16, 8], [566, 4, 18, 8], [668, 7, 15, 7], [452, 8, 14, 7]].forEach(([bx, by, bw, bh]) => {
            ctx.fillRect(bx, GROUND_Y - by - bh, bw, bh);
        });
        ctx.fillStyle = '#78716c';
        [[282, 12, 26, 10], [596, 10, 30, 11], [398, 6, 22, 9]].forEach(([bx, by, bw, bh]) => {
            ctx.fillRect(bx, GROUND_Y - by - bh, bw, bh);
        });
        ctx.restore();

        // The only motion here: dust motes drifting in the dusk light
        ctx.save();
        ctx.fillStyle = 'rgba(214, 211, 209, 0.4)';
        for (let d = 0; d < 26; d++) {
            const dx = ((d * 89 + bgTick * (0.14 + (d % 4) * 0.05)) % (canvas.width + 30)) - 15;
            const dy = 120 + (d * 53) % 300 + Math.sin(bgTick * 0.016 + d * 1.7) * 9;
            ctx.fillRect(dx, dy, 2.2, 2.2);
        }
        ctx.fillStyle = 'rgba(168, 162, 158, 0.07)';
        ctx.fillRect(0, GROUND_Y - 120, canvas.width, 52);
        ctx.restore();
    }

    // === STAGE FLOOR & RICKSHAW ART CURB ===
    ctx.fillStyle = stage.id === 'beribadh' ? '#78350f'
        : stage.id === 'diabari' ? '#14532d'
        : stage.id === 'park' ? '#14532d'
        : stage.id === 'lalbagh' ? '#7f1d1d'
        : stage.id === 'dhanmondi32' ? '#292524'
        : '#1e293b';
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);

    // Reflective Monsoon Puddles on the TSC Stage
    if (stage.id === 'tsc') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.ellipse(260 + panMid * 0.5, GROUND_Y + 6, 95, 6, 0, 0, Math.PI * 2);
        ctx.ellipse(690 + panMid * 0.5, GROUND_Y + 6, 110, 6, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // DEFECT NOTE #6 v1.1.8: Rogue Speeding "Bangla Tesla" Street Hazard renders behind fighters
    // The Tesla vehicle passes behind or above downed fighters, never becoming their visual support.
    if (stageHazard.active && stageHazard.kind === 'tesla') {
        ctx.save();
        ctx.translate(stageHazard.x, GROUND_Y);

        // Blinding High-Beam LED Cone
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-55, -45);
        ctx.lineTo(-190, -80);
        ctx.lineTo(-190, -10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Yellow & Blue Easybike Body
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.roundRect(-54, -74, 108, 56, 12);
        ctx.fill();
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-50, -78, 100, 10);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10px Bungee, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ TESLA - VIP!', 0, -45);
        ctx.font = 'bold 9px Rajdhani';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('NO BRAKES!', 0, -32);

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-34, -12, 13, 0, Math.PI * 2);
        ctx.arc(34, -12, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

/********************************************************************
 * 8. HUD v0.9 (3-Bar Segmented Josh Meter & Goli Finisher Cut-In)
 ********************************************************************/
function drawHUD(ctx) {
    ctx.save();

    // P1 Health Bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(35, 22, 375, 26);
    const p1LagW = Math.max(0, (p1.displayHp / p1.maxHp) * 369);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(38, 25, p1LagW, 20);
    const p1HpW = Math.max(0, (p1.hp / p1.maxHp) * 369);
    const p1Grad = ctx.createLinearGradient(38, 0, 407, 0);
    p1Grad.addColorStop(0, '#10b981');
    p1Grad.addColorStop(1, '#facc15');
    ctx.fillStyle = p1Grad;
    ctx.fillRect(38, 25, p1HpW, 20);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(35, 22, 375, 26);

    // P2 or Bonus Bangla Tesla Health Bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(550, 22, 375, 26);
    const p2Ratio = isBonusStage && bonusTesla ? (bonusTesla.hp / bonusTesla.maxHp) : (p2.hp / p2.maxHp);
    const p2LagRatio = isBonusStage && bonusTesla ? p2Ratio : (p2.displayHp / p2.maxHp);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(922 - Math.max(0, p2LagRatio * 369), 25, Math.max(0, p2LagRatio * 369), 20);
    const p2HpW = Math.max(0, p2Ratio * 369);
    const p2Grad = ctx.createLinearGradient(553, 0, 922, 0);
    p2Grad.addColorStop(0, '#facc15');
    p2Grad.addColorStop(1, '#10b981');
    ctx.fillStyle = p2Grad;
    ctx.fillRect(922 - p2HpW, 25, p2HpW, 20);
    ctx.strokeStyle = '#fbbf24';
    ctx.strokeRect(550, 22, 375, 26);

    // Fighter Names & Passive Subtitles (Item 4: Dark backing pill + dark stroke for high contrast)
    const p1NameText = p1.char.name.toUpperCase();
    ctx.font = 'bold 15px "Bungee", sans-serif';
    const p1NameW = ctx.measureText(p1NameText).width;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(34, 50, p1NameW + 12, 19, 4);
    else ctx.rect(34, 50, p1NameW + 12, 19);
    ctx.fill();
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.5;
    ctx.strokeText(p1NameText, 40, 65);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p1NameText, 40, 65);
    ctx.restore();

    ctx.font = 'bold 10px Rajdhani';
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeText(p1.char.passiveName, 38, 79);
    ctx.fillStyle = '#fde047';
    ctx.fillText(p1.char.passiveName, 38, 79);
    ctx.restore();

    // DEFECT NOTE #11 (D2): In-fight CPU name label right-aligned with safe margin inside stage
    const p2NameText = isBonusStage ? 'ROGUE BANGLA TESLA (VIP)' : p2.char.name.toUpperCase();
    ctx.font = 'bold 15px "Bungee", sans-serif';
    ctx.textAlign = 'right';
    const p2NameW = ctx.measureText(p2NameText).width;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(922 - p2NameW - 12, 50, p2NameW + 16, 19, 4);
    else ctx.rect(922 - p2NameW - 12, 50, p2NameW + 16, 19);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2.5;
    ctx.strokeText(p2NameText, 920, 65);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p2NameText, 920, 65);
    ctx.restore();

    ctx.font = 'bold 10px Rajdhani';
    ctx.save();
    ctx.textAlign = 'right';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 2;
    const p2SubText = isBonusStage ? '75% GLASS • 50% ROOF • 25% WHEELS • 0% 4x BATTERIES!' : p2.char.passiveName;
    ctx.strokeText(p2SubText, 920, 79);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(p2SubText, 920, 79);
    ctx.restore();

    // Best of 3 Round Win Dots
    if (!isBonusStage) {
        for (let i = 0; i < 2; i++) {
            ctx.fillStyle = i < p1.roundsWon ? '#fbbf24' : '#334155';
            ctx.beginPath();
            ctx.arc(395 - i * 20, 60, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fbbf24';
            ctx.stroke();

            ctx.fillStyle = i < p2.roundsWon ? '#fbbf24' : '#334155';
            ctx.beginPath();
            ctx.arc(565 + i * 20, 60, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    }

    // Slim Guard Meter Indicator underneath health bar when depleted below max
    const drawGuardBar = (fighter, x, y, width, isLeft) => {
        const maxGuard = fighter.maxGuard ?? 100;
        const guardMeter = fighter.guardMeter ?? 100;
        if (!(guardMeter < maxGuard) || maxGuard <= 0) return;
        const ratio = Math.max(0, Math.min(1, guardMeter / maxGuard));
        const fillW = ratio * (width - 4);
        const hue = Math.round(190 + (1 - ratio) * 160);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, y, width, 4);
        ctx.fillStyle = `hsl(${hue}, 90%, 58%)`;
        if (isLeft) ctx.fillRect(x + 2, y + 1, fillW, 2);
        else ctx.fillRect(x + width - 2 - fillW, y + 1, fillW, 2);
        ctx.strokeStyle = ratio < 0.3 ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, width, 4);
    };
    drawGuardBar(p1, 35, 49, 375, true);
    if (!isBonusStage) drawGuardBar(p2, 550, 49, 375, false);

    // Center Timer Badge
    ctx.fillStyle = '#006a4e';
    ctx.beginPath();
    ctx.arc(480, 39, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();

    ctx.fillStyle = '#f42a41';
    ctx.beginPath();
    ctx.arc(480, 39, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(gameMode === 'TRAINING' ? '∞' : String(roundTimeLeft).padStart(2, '0'), 481, 47);

    // --- 3-BAR TIERED JOSH SUPER METERS ---
    const drawSegmentedBar = (x, y, joshVal, isLeft) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, y, 255, 16);
        const w = (joshVal / 100) * 251;
        const barsReady = Math.floor(joshVal / 33.3);
        ctx.fillStyle = joshVal >= 100 ? '#a855f7' : (barsReady >= 1 ? '#10b981' : '#0284c7');
        if (isLeft) ctx.fillRect(x + 2, y + 2, w, 12);
        else ctx.fillRect(x + 253 - w, y + 2, w, 12);

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 255, 16);
        // 3-Bar Dividers (at 33% and 66%)
        ctx.beginPath();
        ctx.moveTo(x + 85, y);
        ctx.lineTo(x + 85, y + 16);
        ctx.moveTo(x + 170, y);
        ctx.lineTo(x + 170, y + 16);
        ctx.stroke();
    };

    drawSegmentedBar(35, 82, p1.josh, true);
    ctx.font = 'bold 11px Rajdhani';
    ctx.fillStyle = p1.josh >= 100 ? '#f0abfc' : (p1.josh >= 33 ? '#fde047' : '#cbd5e1');
    ctx.textAlign = 'left';
    ctx.fillText(
        p1.josh >= 100 ? '⚡ 3 BARS FULL! PRESS [Y] FOR GOLI FINISHER!' : `JOSH: ${Math.floor(p1.josh / 33.3)}/3 BARS ([H] = 1-Bar EX)`,
        38, 109
    );

    if (!isBonusStage) {
        drawSegmentedBar(670, 82, p2.josh, false);
        ctx.fillStyle = p2.josh >= 100 ? '#f0abfc' : (p2.josh >= 33 ? '#fde047' : '#cbd5e1');
        ctx.textAlign = 'right';
        ctx.fillText(
            p2.josh >= 100 ? '⚡ 3 BARS FULL! PRESS [P] FOR GOLI FINISHER!' : `JOSH: ${Math.floor(p2.josh / 33.3)}/3 BARS ([L] = 1-Bar EX)`,
            922, 109
        );
    }

    // Combo Counters + v0.7 Total Damage & Scaling Readout
    if (p1.comboCount > 1) {
        ctx.font = 'bold 19px "Bungee", cursive';
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'left';
        ctx.fillText(`${p1.comboCount} HIT COMBO! (${p1.comboDamage} DMG)`, 38, 130);
    }
    if (!isBonusStage && p2.comboCount > 1) {
        ctx.font = 'bold 19px "Bungee", cursive';
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'right';
        ctx.fillText(`${p2.comboCount} HIT COMBO! (${p2.comboDamage} DMG)`, 922, 130);
    }

    // Cinematic 3-Bar GOLI FINISHER Freeze-Frame Splash Banner
    if (matchState === 'ULTI_FREEZE' && ultiCaster) {
        ctx.save();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Diagonal Rickshaw-Art Splash Ribbon
        ctx.fillStyle = '#006a4e';
        ctx.fillRect(0, 175, canvas.width, 165);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 6;
        ctx.strokeRect(-10, 175, canvas.width + 20, 165);

        ctx.fillStyle = '#f42a41';
        ctx.font = 'bold 18px "Bungee", cursive';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ গলি ফিনিশার • 3-BAR ULTIMATE UNLEASHED! ⚡', canvas.width / 2, 212);

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 38px "Bungee", cursive';
        ctx.fillText(ultiCaster.char.ultiName, canvas.width / 2, 265);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px "Hind Siliguri", sans-serif';
        ctx.fillText(`${ultiCaster.char.name} (${ultiCaster.char.banglaName}) — ${ultiCaster.char.introQuote}`, canvas.width / 2, 312);
        ctx.restore();
    }

    // Center Screen Round / K.O. Announcements
    if (announceText && matchState !== 'ULTI_FREEZE') {
        ctx.save();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
        ctx.fillRect(0, 190, canvas.width, 130);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.strokeRect(-5, 190, canvas.width + 10, 130);

        ctx.font = 'bold 38px "Bungee", cursive';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbbf24';
        ctx.shadowColor = '#f42a41';
        ctx.shadowBlur = 15;
        ctx.fillText(announceText, canvas.width / 2, 248);

        if (announceSubText) {
            ctx.shadowBlur = 0;
            ctx.font = 'bold 18px "Hind Siliguri", "Rajdhani", sans-serif';
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(announceSubText, canvas.width / 2, 290);
        }
        ctx.restore();
    }

    // --- v0.8 8-STAGE ARCADE CAMPAIGN LADDER PROGRESSION MAP OVERLAY ---
    if (matchState === 'LADDER_MAP') {
        ctx.save();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 4;
        ctx.strokeRect(30, 24, canvas.width - 60, canvas.height - 48);

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 24px "Bungee", cursive';
        ctx.textAlign = 'center';
        ctx.fillText('🗺️ DHAKA SHOWDOWN: 8-STAGE ARCADE TOUR 🗺️', canvas.width / 2, 60);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 14px Rajdhani';
        const challengerChar = (p1 && p1.char) ? p1.char : (CHARACTERS[selectedP1Index] || CHARACTERS[0]);
        ctx.fillText(`CHALLENGER: ${challengerChar.name.toUpperCase()} (${challengerChar.banglaName}) • CURRENT SCORE: ${arcadeScore}`, canvas.width / 2, 84);

        const nodes = [
            { stage: 1, title: 'STAGE 1: PURAN DHAKA', name: CHARACTERS[arcadeOpponents[0]]?.name || 'Challenger 1', sub: 'Puran Dhaka Rickshaw Goli', icon: '🥊' },
            { stage: 2, title: 'STAGE 2: SADARGHAT', name: CHARACTERS[arcadeOpponents[1]]?.name || 'Challenger 2', sub: 'Sadarghat Launch Ghat', icon: '⛴️' },
            { stage: 3, title: 'STAGE 3: TSC', name: CHARACTERS[arcadeOpponents[2]]?.name || 'Challenger 3', sub: 'TSC Monsoon Chayer Dokan', icon: '🔥' },
            { stage: 4, title: 'STAGE 4: BERIBADH', name: CHARACTERS[arcadeOpponents[3]]?.name || 'Challenger 4', sub: 'Mohammadpur Beribadh', icon: '🪁' },
            { stage: 5, title: 'STAGE 5: DIABARI', name: CHARACTERS[arcadeOpponents[4]]?.name || 'Challenger 5', sub: 'Uttara Diabari', icon: '✈️' },
            { stage: 6, title: 'STAGE 6: SHAHABUDDIN PARK', name: CHARACTERS[arcadeOpponents[5]]?.name || 'Challenger 6', sub: 'Shahabuddin Park, Gulshan', icon: '🌳' },
            { stage: 7, title: 'STAGE 7: LALBAGH FORT', name: CHARACTERS[arcadeOpponents[6]]?.name || 'Challenger 7', sub: 'Lalbagh Fort', icon: '🏛️' },
            { stage: 8, title: 'STAGE 8: FINAL BOSS', name: 'DORBESH BABA', sub: 'Dhanmondi 32 — The Broken House', icon: '👑' }
        ];

        nodes.forEach((nd, i) => {
            const nx = 42 + (i % 4) * 222;
            const ny = 104 + Math.floor(i / 4) * 188;
            const isCurrent = arcadeStageNum === nd.stage;
            const isCleared = arcadeStageNum > nd.stage;

            ctx.fillStyle = isCurrent ? '#be123c' : (isCleared ? '#065f46' : '#1e293b');
            ctx.strokeStyle = isCurrent ? '#fde047' : (isCleared ? '#10b981' : '#475569');
            ctx.lineWidth = isCurrent ? 4 : 2;
            ctx.beginPath();
            ctx.roundRect(nx, ny, 207, 168, 14);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#fde047';
            drawFitText(ctx, nd.title, nx + 103, ny + 24, 195, 10.5, 'Bungee, cursive');

            ctx.font = '30px sans-serif';
            ctx.fillText(isCleared ? '✅' : nd.icon, nx + 103, ny + 64);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12.5px Bungee, cursive';
            ctx.fillText(nd.name, nx + 103, ny + 98);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 11px Rajdhani';
            ctx.fillText(nd.sub, nx + 103, ny + 120);

            ctx.fillStyle = isCurrent ? '#fde047' : (isCleared ? '#34d399' : '#94a3b8');
            ctx.font = 'bold 11px Bungee, cursive';
            ctx.fillText(isCleared ? 'CLEARED!' : (isCurrent ? '▶ UP NEXT!' : 'LOCKED'), nx + 103, ny + 150);
        });

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 16px Bungee, cursive';
        ctx.fillText('PRESS [ENTER] OR [SPACE] TO LAUNCH STAGE (AUTO-STARTING...)', canvas.width / 2, 502);
        ctx.restore();
    }

    // --- v0.8 10-SECOND ARCADE CONTINUE COUNTDOWN SCREEN ---
    if (matchState === 'CONTINUE') {
        ctx.save();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#f43f5e';
        ctx.font = 'bold 34px Bungee, cursive';
        ctx.textAlign = 'center';
        ctx.fillText('হেরে গেলেন? CONTINUE CAMPAIGN?', canvas.width / 2, 165);

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 76px "Press Start 2P", monospace';
        ctx.fillText(String(continueTimer), canvas.width / 2, 275);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
        ctx.fillText('রাস্তা খালি করার লড়াই এখনো বাকি! Press [ENTER], [SPACE], or click REMATCH to Continue!', canvas.width / 2, 345);
        ctx.restore();
    }

    // --- v0.8 CHARACTER STORY ENDING & DHAKA STREET RANK SCREEN ---
    if (matchState === 'ARCADE_ENDING') {
        const rank = getDhakaStreetRank(arcadeScore);
        ctx.save();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.95)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 5;
        ctx.strokeRect(36, 26, canvas.width - 72, canvas.height - 52);

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 16px Bungee, cursive';
        ctx.textAlign = 'center';
        ctx.fillText('👑 CONGRATULATIONS! SYNDICATE DEFEATED & RASTA CLEAR! 👑', canvas.width / 2, 68);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px Bungee, cursive';
        ctx.fillText(p1.char.endingTitle, canvas.width / 2, 112);

        // Story Ending Box
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = p1.char.projColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(110, 135, 740, 125, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 16px Rajdhani';
        const words = p1.char.endingText.split(' ');
        let line = '';
        let ly = 172;
        words.forEach(w => {
            if ((line + w).length > 78) {
                ctx.fillText(line, canvas.width / 2, ly);
                line = w + ' ';
                ly += 26;
            } else {
                line += w + ' ';
            }
        });
        if (line) ctx.fillText(line, canvas.width / 2, ly);

        // Dhaka Street Rank Badge
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = rank.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(220, 282, 520, 145, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 14px Bungee, cursive';
        ctx.fillText(`FINAL CAMPAIGN SCORE: ${arcadeScore} PTS`, canvas.width / 2, 315);

        ctx.fillStyle = rank.color;
        ctx.font = 'bold 42px Bungee, cursive';
        ctx.fillText(`RANK: ${rank.grade}`, canvas.width / 2, 365);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
        ctx.fillText(rank.title, canvas.width / 2, 404);

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 15px Bungee, cursive';
        ctx.fillText('PRESS [ENTER] OR CLICK "ROSTER & STAGE" TO PLAY AGAIN!', canvas.width / 2, 472);
        ctx.restore();
    }

    ctx.restore();
}


let p1 = new Fighter(1, CHARACTERS[0], 240, 1);
let p2 = new Fighter(2, CHARACTERS[1], 720, -1);

function buildArcadeLadder(p1Idx) {
    const bossIdx = CHARACTERS.findIndex(c => c.id === 'borobhai');
    const rupaIdx = CHARACTERS.findIndex(c => c.id === 'rupa');
    const mayaIdx = CHARACTERS.findIndex(c => c.id === 'aparajita');
    
    // Available 9 pool fighters (11 minus p1 minus Dorbesh Baba)
    const pool = CHARACTERS.map((_, i) => i).filter(i => i !== p1Idx && i !== bossIdx);
    
    // Guaranteed fighters if in pool
    const guaranteed = [];
    if (pool.includes(rupaIdx)) guaranteed.push(rupaIdx);
    if (pool.includes(mayaIdx)) guaranteed.push(mayaIdx);
    
    const remaining = pool.filter(i => !guaranteed.includes(i));
    // Deterministic/seeded shuffle
    for (let i = remaining.length - 1; i > 0; i--) {
        const j = (p1Idx * 7 + i * 3) % (i + 1);
        const temp = remaining[i];
        remaining[i] = remaining[j];
        remaining[j] = temp;
    }
    
    // Pick needed to make exactly 7
    const stage1to7 = [...guaranteed, ...remaining.slice(0, 7 - guaranteed.length)];
    // Mix guaranteed across stages
    for (let i = stage1to7.length - 1; i > 0; i--) {
        const j = (p1Idx * 5 + i * 11) % (i + 1);
        const temp = stage1to7[i];
        stage1to7[i] = stage1to7[j];
        stage1to7[j] = temp;
    }
    
    // Stages 1-7 opponents + Stage 8 locked to boss Dorbesh Baba
    arcadeOpponents = [
        ...stage1to7,
        bossIdx
    ];
    const challIdx = typeof window !== 'undefined' ? window.__GOLI_CHALLENGER_INDEX__ : undefined;
    if (typeof challIdx === 'number' && challIdx >= 0 && challIdx < CHARACTERS.length && challIdx !== p1Idx) {
        arcadeOpponents[0] = challIdx;
    }
}

function buildTournamentLadder(p1Idx) {
    // Standardized 8-stage seeded gauntlet (same opponent sequence for all tournament entrants)
    const bossIdx = CHARACTERS.findIndex(c => c.id === 'borobhai');
    const fixedSeedIds = ['kader', 'haji', 'bagh', 'jamuna', 'baul', 'rupa', 'aparajita', 'phatakeshto', 'shesh_alam', 'escobar'];
    const seededIndices = fixedSeedIds
        .map(id => CHARACTERS.findIndex(c => c.id === id))
        .filter(i => i >= 0 && i !== p1Idx && i !== bossIdx);

    const stage1to7 = seededIndices.slice(0, 7);
    while (stage1to7.length < 7) {
        const fallback = CHARACTERS.findIndex((_, i) => i !== p1Idx && i !== bossIdx && !stage1to7.includes(i));
        if (fallback < 0) break;
        stage1to7.push(fallback);
    }

    arcadeOpponents = [...stage1to7, bossIdx >= 0 ? bossIdx : 0];
    const challIdx = typeof window !== 'undefined' ? window.__GOLI_CHALLENGER_INDEX__ : undefined;
    if (typeof challIdx === 'number' && challIdx >= 0 && challIdx < CHARACTERS.length && challIdx !== p1Idx) {
        arcadeOpponents[0] = challIdx;
    }
}

function updateLadderBadge() {
    const badge = document.getElementById('ladderStatusBadge');
    if (!badge) return;
    if (isBonusStage) {
        badge.textContent = '⚡ BONUS: WRECK BANGLA TESLA!';
    } else if (gameMode === 'TOURNAMENT') {
        badge.textContent = `🏆 TOURNAMENT ${arcadeStageNum} / 8 · NO CONT`;
    } else if (gameMode === 'ARCADE') {
        badge.textContent = `CAMPAIGN STAGE ${arcadeStageNum} / 8`;
    } else {
        badge.textContent = `MODE: ${gameMode}`;
    }
}

function startBonusTeslaStage() {
    isBonusStage = true;
    selectedStageIndex = 0; // Puran Dhaka Goli
    p1 = new Fighter(1, CHARACTERS[selectedP1Index], 220, 1);
    p1.josh = 100;
    bonusTesla = {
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
    projectiles = [];
    particles = [];
    debrisList = [];
    pickups = [];
    stageCrates = [];
    streetPickups = [];
    streetSpawnTimer = 200;
    roundTimeLeft = 35;
    setMatchState('INTRO');
    stateTimer = 90;
    preloadMatchSprites(p1.char.id, p1.char.id);
    loadStageImage(selectedStageIndex);
    announceText = 'BONUS: WRECK THE BANGLA TESLA!';
    announceSubText = 'ভাঙো বাংলা টেসলা! • Shatter VIP Glass (75%), Roof (50%), Wheels (25%) & 4x Batteries (0%)!';
    sfx.play('tesla_horn');
    updateLadderBadge();
}

function showLadderProgressionMap() {
    setMatchState('LADDER_MAP');
    stateTimer = 175;
    announceText = '';
    announceSubText = '';
    sfx.play('bell');
    updateLadderBadge();
}

function launchCurrentCampaignStage() {
    isBonusStage = false;
    bonusTesla = null;

    if (gameMode === 'BONUS') {
        startBonusTeslaStage();
        return;
    }

    if (isCampaignMode()) {
        selectedP2Index = arcadeOpponents[arcadeStageNum - 1] ?? 7;
        // Fixed 8-stop tour matches the 8 arenas in strict order
        const stageMap = [0, 1, 2, 3, 4, 5, 6, 7];
        selectedStageIndex = stageMap[arcadeStageNum - 1] ?? 0;
    }

    p1 = new Fighter(1, CHARACTERS[selectedP1Index], 240, 1);
    p2 = new Fighter(2, CHARACTERS[selectedP2Index], 720, -1);
    preloadMatchSprites(p1.char.id, p2.char.id);
    loadStageImage(selectedStageIndex);
    roundNumber = 1;
    updateLadderBadge();
    // Versus launches (ARCADE stages, 1P, 2P) pass through the VS
    // face-off beat first; TRAINING keeps its instant entry.
    if (gameMode === 'TRAINING') {
        startRound();
    } else {
        beginVsIntro();
    }
}

// VS Face-Off beat (screen 5): shown after a versus matchup is created,
// before the INTRO announcements. The round timer and all match state
// stay frozen while matchState is 'VS_INTRO'; finishVsIntro() hands
// over to the existing startRound() flow unchanged. Tap / click / any
// key skips instantly. The BONUS Tesla stage never comes through here
// (it enters INTRO directly from startBonusTeslaStage()).
const VS_INTRO_FRAMES = 132;        // ~2.2 seconds at 60fps
const VS_INTRO_FRAMES_REDUCED = 48; // shortened beat under reduced motion
function beginVsIntro() {
    setMatchState('VS_INTRO');
    vsTimer = isReducedMotion()
        ? VS_INTRO_FRAMES_REDUCED
        : VS_INTRO_FRAMES;
    announceText = '';
    announceSubText = '';
    if (typeof window.showVsScreen === 'function') window.showVsScreen();
}

function finishVsIntro() {
    if (matchState !== 'VS_INTRO') return;
    const ov = document.getElementById('vsOverlay');
    if (ov) ov.classList.remove('vs-on');
    startRound();
}

function startNewMatch() {
    // WO-GOLI-PHASE4-V113 Item 4: Synchronously bind p1 to selected fighter before showing ladder map
    matchStartTime = performance.now();
    p1 = new Fighter(1, CHARACTERS[selectedP1Index], 240, 1);
    if (isCampaignMode()) {
        if (arcadeStageNum === 1) {
            arcadeScore = 0;
            addScore(0);
            if (gameMode === 'TOURNAMENT') buildTournamentLadder(selectedP1Index);
            else buildArcadeLadder(selectedP1Index);
        }
        showLadderProgressionMap();
    } else {
        launchCurrentCampaignStage();
    }
}

function startRound() {
    p1.resetForRound(240, 1);
    p2.resetForRound(720, -1);
    projectiles = [];
    particles = [];
    debrisList = [];
    floatingTexts = [];
    pickups = [];
    stageHazard = { active: false, warnTimer: 0, x: 0, vx: 0, timer: 380, kind: '', y: 0, vy: 0, warnX: 0, birds: [] };
    streetPickups = [];
    streetSpawnTimer = gameMode === 'TRAINING' ? 50 : 260;

    // Spawn destructible cargo crates on Sadarghat stage
    if (hazardsEnabled && STAGES[selectedStageIndex].id === 'sadarghat' && !isBonusStage) {
        stageCrates = [
            { x: 105, y: GROUND_Y, hp: 30 },
            { x: 855, y: GROUND_Y, hp: 30 }
        ];
    } else {
        stageCrates = [];
    }

    roundTimeLeft = 99;
    setMatchState('INTRO');
    stateTimer = 105;

    if (gameMode === 'TRAINING') {
        hazardsEnabled = false;
        stageHazard.active = false;
        stageHazard.timer = 999999;
        p1.hp = p1.maxHp; p1.displayHp = p1.maxHp;
        p2.hp = p2.maxHp; p2.displayHp = p2.maxHp;
        p2.lastHitTime = 0;
        announceText = 'TRAINING DOJO';
        announceSubText = `${p1.char.name}: ${p1.char.introQuote}`;
    } else if (isCampaignMode() && arcadeStageNum === 3 && roundNumber === 1) {
        announceText = `ARCH-RIVAL: ${p2.char.name.toUpperCase()}!`;
        announceSubText = `${p1.char.name}: ${p1.char.rivalBanter}`;
    } else if (isCampaignMode() && arcadeStageNum === 8 && roundNumber === 1) {
        announceText = '👑 FINAL BOSS: DON BORO BHAI! 👑';
        announceSubText = `${p2.char.name}: ${p2.char.introQuote}`;
    } else {
        announceText = `ROUND ${roundNumber}`;
        announceSubText = `${p1.char.name}: ${p1.char.introQuote}`;
    }
    sfx.play('bell');
}

function triggerArcadeContinue() {
    sfx.play('bell');
    launchCurrentCampaignStage();
}

function triggerRoundEnd() {
    if (matchState === 'ROUND_OVER' || matchState === 'MATCH_OVER') return;
    setMatchState('ROUND_OVER');
    stateTimer = 150;

    if (isBonusStage) {
        const smashed = bonusTesla && bonusTesla.hp <= 0;
        announceText = smashed ? 'CHALAN CANCELLED! RASTA CLEAR!' : 'TIME UP!';
        announceSubText = smashed
            ? 'সাবাশ ওস্তাদ! All 4 Lead-Acid Batteries detonated! Zero Bangla Teslas left!'
            : 'The rogue Bangla Tesla escaped! Hit harder next time!';
        p1.state = 'win';
        return;
    }

    let winner = null;
    if (p1.hp > p2.hp) {
        winner = p1;
        p1.roundsWon++;
        p1.state = 'win';
        const isPerfect = p1.hp === p1.maxHp;
        addScore(1500 + roundTimeLeft * 30 + (isPerfect ? 2500 : 0));
    } else if (p2.hp > p1.hp) {
        winner = p2;
        p2.roundsWon++;
        p2.state = 'win';
    }

    announceText = (p1.hp <= 0 || p2.hp <= 0)
        ? (winner === p1 && p1.hp === p1.maxHp ? 'PERFECT K.O.! (নিখুঁত জয়!)' : 'K.O.! (কুপোকাত!)')
        : 'TIME OVER!';
    announceSubText = winner ? `${winner.char.name}: ${winner.char.quote}` : 'DRAW ROUND! সেয়ানে সেয়ানে লড়াই!';
}


const FIXED_STEP_MS = 1000 / 60;
let _lastFrameTime = 0;
let _frameAccumulator = 0;

function isFightLoopActive() {
    if (document.hidden) return false;
    const fightEl = document.getElementById('screen-fight');
    return !fightEl || fightEl.classList.contains('active');
}

function resetGameLoopClock() {
    _lastFrameTime = 0;
    _frameAccumulator = 0;
}

function gameLoop(timestamp) {
    requestAnimationFrame(gameLoop);

    // Pause simulation & rendering when tab is hidden or #screen-fight is inactive
    if (!isFightLoopActive()) {
        _lastFrameTime = 0;
        _frameAccumulator = 0;
        return;
    }

    if (!_lastFrameTime) {
        _lastFrameTime = timestamp;
        _frameAccumulator = FIXED_STEP_MS;
    } else {
        // Clamp delta to max 3 frames (50ms) to avoid spiral of death
        const dtMs = Math.min(Math.max(0, timestamp - _lastFrameTime), FIXED_STEP_MS * 3);
        _lastFrameTime = timestamp;
        _frameAccumulator += dtMs;
    }

    if (_frameAccumulator < FIXED_STEP_MS) {
        return;
    }

    // Synthesized Tabla/Dhol percussion loop during fights
    sfx.updateDholLoop(timestamp, matchState === 'FIGHT');

    let didStep = false;
    let earlyRendered = false;

    while (_frameAccumulator >= FIXED_STEP_MS) {
        _frameAccumulator -= FIXED_STEP_MS;
        didStep = true;

        // Handle 3-Bar Goli Finisher Dramatic Freeze-Frame
        if (matchState === 'ULTI_FREEZE') {
            ultiFreezeTimer--;
            if (ultiFreezeTimer <= 0) {
                setMatchState('FIGHT');
            }
            if (_frameAccumulator < FIXED_STEP_MS) {
                drawStageBackground(ctx);
                stageCrates.forEach(crate => {
                    if (crate.hp <= 0) return;
                    ctx.save();
                    ctx.fillStyle = '#92400e';
                    ctx.fillRect(crate.x - 26, crate.y - 52, 52, 52);
                    ctx.strokeStyle = '#fbbf24';
                    ctx.lineWidth = 2.5;
                    ctx.strokeRect(crate.x - 26, crate.y - 52, 52, 52);
                    ctx.beginPath();
                    ctx.moveTo(crate.x - 26, crate.y - 52);
                    ctx.lineTo(crate.x + 26, crate.y);
                    ctx.stroke();
                    ctx.fillStyle = '#fef3c7';
                    ctx.font = 'bold 10px Rajdhani';
                    ctx.textAlign = 'center';
                    ctx.fillText('চাঁদপুর কার্গো', crate.x, crate.y - 24);
                    ctx.restore();
                });
                p1.draw(ctx);
                if (!isBonusStage) p2.draw(ctx);
                drawProjectilesAndEffects(ctx);
                drawHUD(ctx);
                earlyRendered = true;
            }
            continue;
        }

        if (hitStopFrames > 0) {
            hitStopFrames--;
            if (_frameAccumulator < FIXED_STEP_MS) {
                ctx.save();
                let hsShakeX = 0, hsShakeY = 0;
                const hsReduced = getReducedShake();
                if (trauma > 0 && !hsReduced) {
                    shakeTime += 0.05;
                    trauma = Math.max(0, trauma - 0.045);
                    const shakeMag = Math.min(4.0, trauma * trauma * 4.0);
                    hsShakeX = (Math.sin(shakeTime * 42.0) + 0.5 * Math.sin(shakeTime * 87.0)) * 0.67 * shakeMag;
                    hsShakeY = (Math.cos(shakeTime * 35.0) + 0.5 * Math.cos(shakeTime * 79.0)) * 0.67 * shakeMag;
                    ctx.translate(hsShakeX, hsShakeY);
                }
                drawStageBackground(ctx);
                p1.draw(ctx);
                if (!isBonusStage) p2.draw(ctx);
                drawProjectilesAndEffects(ctx);
                drawHitSparks(ctx);
                ctx.restore();
                drawHUD(ctx);
                earlyRendered = true;
            }
            continue;
        }

        // Super Flash 14F global world pause on peak wind-up
        if (superFlashTimer > 0) {
            superFlashTimer--;
            if (_frameAccumulator < FIXED_STEP_MS) {
                ctx.save();
                drawStageBackground(ctx);
                ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
                ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);
                if (superFlashCaster) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const burstGrad = ctx.createRadialGradient(
                        superFlashCaster.x, superFlashCaster.y - 120, 10,
                        superFlashCaster.x, superFlashCaster.y - 120, 240
                    );
                    burstGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
                    burstGrad.addColorStop(0.35, 'rgba(251, 191, 36, 0.5)');
                    burstGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
                    ctx.fillStyle = burstGrad;
                    ctx.beginPath();
                    ctx.arc(superFlashCaster.x, superFlashCaster.y - 120, 240, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
                p1.draw(ctx);
                if (!isBonusStage) p2.draw(ctx);
                drawProjectilesAndEffects(ctx);
                drawHitSparks(ctx);
                ctx.restore();
                drawHUD(ctx);
                earlyRendered = true;
            }
            continue;
        }

        // Handle 8-Stage Arcade Ladder Progression Map Screen
        if (matchState === 'LADDER_MAP') {
            stateTimer--;
            if (stateTimer <= 0) {
                launchCurrentCampaignStage();
            }
            if (_frameAccumulator < FIXED_STEP_MS) {
                drawStageBackground(ctx);
                drawHUD(ctx);
                earlyRendered = true;
            }
            continue;
        }

        // Handle VS Face-Off beat
        if (matchState === 'VS_INTRO') {
            vsTimer--;
            if (vsTimer <= 0) finishVsIntro();
            if (_frameAccumulator < FIXED_STEP_MS) {
                drawStageBackground(ctx);
                p1.draw(ctx);
                if (!isBonusStage) p2.draw(ctx);
                earlyRendered = true;
            }
            continue;
        }

        // Handle 10-Second Arcade Continue Screen
        if (matchState === 'CONTINUE') {
            if (timestamp - lastContinueTick >= 1000) {
                lastContinueTick = timestamp;
                continueTimer--;
                sfx.play('punch');
                if (typeof GoliEvents !== 'undefined') {
                    GoliEvents.emit('continueTick', continueTimer);
                }
                if (continueTimer < 0) {
                    setMatchState('SELECT');
                    const selEl = document.getElementById('selectOverlay');
                    if (selEl) selEl.classList.remove('hidden');
                }
            }
            if (_frameAccumulator < FIXED_STEP_MS) {
                drawStageBackground(ctx);
                drawHUD(ctx);
                earlyRendered = true;
            }
            continue;
        }

        // Handle Character Story Ending & Rank Screen
        if (matchState === 'ARCADE_ENDING') {
            if (_frameAccumulator < FIXED_STEP_MS) {
                drawStageBackground(ctx);
                p1.draw(ctx);
                drawHUD(ctx);
                earlyRendered = true;
            }
            continue;
        }

        // Update Match State Machine
        if (matchState === 'INTRO') {
            stateTimer--;
            if (stateTimer === 35) {
                announceText = isBonusStage ? 'WRECK THAT TESLA!' : 'KHELA HOBE!';
                announceSubText = isBonusStage ? 'ভাঙো বাংলা টেসলা! • SMASH ALL 4 BATTERIES!' : 'FIGHT! • শুরু হোক লড়াই!';
            }
            if (stateTimer <= 0) {
                setMatchState('FIGHT');
                announceText = '';
                announceSubText = '';
                lastSecondTick = timestamp;
            }
        } else if (matchState === 'FIGHT') {
            if (gameMode !== 'TRAINING' && timestamp - lastSecondTick >= 1000) {
                lastSecondTick = timestamp;
                if (roundTimeLeft > 0) {
                    roundTimeLeft--;
                    if (roundTimeLeft === 0) triggerRoundEnd();
                }
            }
        } else if (matchState === 'ROUND_OVER') {
            stateTimer--;
            if (stateTimer <= 0) {
                if (isBonusStage) {
                    if (isCampaignMode()) {
                        if (typeof GoliEvents !== 'undefined') {
                            GoliEvents.emit('matchComplete', {
                                mode: gameMode,
                                stageNum: 7,
                                score: arcadeScore,
                                p1Won: true,
                                durationMs: Math.round(performance.now() - matchStartTime),
                                state: 'STAGE_CLEAR'
                            });
                        }
                        arcadeStageNum = 8; // Proceed to Stage 8 Final Boss at Dhanmondi 32: Don Boro Bhai!
                        showLadderProgressionMap();
                    } else {
                        startBonusTeslaStage();
                    }
                } else if (p1.roundsWon >= 2 || p2.roundsWon >= 2) {
                    if (isCampaignMode()) {
                        if (p1.roundsWon >= 2) {
                            if (arcadeStageNum < 8) {
                                if (typeof GoliEvents !== 'undefined') {
                                    GoliEvents.emit('matchComplete', {
                                        mode: gameMode,
                                        stageNum: arcadeStageNum,
                                        score: arcadeScore,
                                        p1Won: true,
                                        durationMs: Math.round(performance.now() - matchStartTime),
                                        state: 'STAGE_CLEAR'
                                    });
                                }
                                arcadeStageNum++;
                                showLadderProgressionMap();
                            } else {
                                // Defeated Stage 8 Final Boss Don Boro Bhai! Unlock Story Ending & Street Rank!
                                addScore(5000);
                                setMatchState('ARCADE_ENDING');
                                announceText = '';
                                announceSubText = '';
                                sfx.play('ulti');
                                if (typeof GoliEvents !== 'undefined') {
                                    GoliEvents.emit('matchComplete', {
                                        mode: gameMode,
                                        stageNum: 8,
                                        score: arcadeScore,
                                        p1Won: true,
                                        durationMs: Math.round(performance.now() - matchStartTime),
                                        state: 'ARCADE_ENDING'
                                    });
                                }
                            }
                        } else if (gameMode === 'TOURNAMENT') {
                            // Tournament mode: NO continues — run ends immediately
                            setMatchState('MATCH_OVER');
                            announceText = 'ELIMINATED!';
                            announceSubText = 'NO CONTINUES IN TOURNAMENT MODE • DOWNLOAD SHARE CARD OR TRY AGAIN!';
                            sfx.play('bell');
                            if (typeof GoliEvents !== 'undefined') {
                                GoliEvents.emit('matchComplete', {
                                    mode: 'TOURNAMENT',
                                    stageNum: arcadeStageNum,
                                    score: arcadeScore,
                                    p1Won: false,
                                    durationMs: Math.round(performance.now() - matchStartTime),
                                    state: 'MATCH_OVER'
                                });
                            }
                        } else {
                            // Player lost in Arcade Campaign -> Trigger 10-Second Continue Countdown!
                            setMatchState('CONTINUE');
                            continueTimer = 10;
                            lastContinueTick = timestamp;
                            announceText = '';
                            announceSubText = '';
                        }
                    } else {
                        setMatchState('MATCH_OVER');
                        const champ = p1.roundsWon >= 2 ? p1 : p2;
                        announceText = `${champ.char.name.toUpperCase()} WINS!`;
                        announceSubText = `${champ.char.quote} • Click REMATCH or ROSTER!`;
                        sfx.play('bell');
                        if (typeof GoliEvents !== 'undefined') {
                            GoliEvents.emit('matchComplete', {
                                mode: gameMode,
                                stageNum: selectedStageIndex + 1,
                                score: arcadeScore,
                                p1Won: p1.roundsWon >= 2,
                                durationMs: Math.round(performance.now() - matchStartTime),
                                state: 'MATCH_OVER'
                            });
                        }
                    }
                } else {
                    roundNumber++;
                    startRound();
                }
            }
        }

        // Gather Player 1 Input
        const p1Input = {
            left: !!keys['KeyA'],
            right: !!keys['KeyD'],
            up: !!keys['KeyW'],
            down: !!keys['KeyS']
        };

        // Gather Player 2 or Smart CPU Input
        const p2Input = gameMode === '2P'
            ? {
                left: !!keys['ArrowLeft'],
                right: !!keys['ArrowRight'],
                up: !!keys['ArrowUp'],
                down: !!keys['ArrowDown']
            }
            : computeAIInput(p2, p1);

        if (clashCooldown > 0) clashCooldown--;
        checkWeaponClash();
        p1.update(p2, p1Input);
        if (!isBonusStage) p2.update(p1, p2Input);
        updateProjectilesAndEffects();

        // Cap dynamic entity arrays
        if (projectiles.length > MAX_PROJECTILES) projectiles.length = MAX_PROJECTILES;
        if (hitSparks.length > 40) hitSparks.splice(0, hitSparks.length - 40);
    }

    if (!didStep || earlyRendered) return;

    // Render Frame with Screen Shake (Trauma-decay with cached reduced-shake check)
    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    const isReducedShake = getReducedShake();
    if (trauma > 0 && !isReducedShake) {
        shakeTime += 0.05;
        trauma = Math.max(0, trauma - 0.045);
        const shakeMag = Math.min(4.0, trauma * trauma * 4.0);
        shakeX = (Math.sin(shakeTime * 42.0) + 0.5 * Math.sin(shakeTime * 87.0)) * 0.67 * shakeMag;
        shakeY = (Math.cos(shakeTime * 35.0) + 0.5 * Math.cos(shakeTime * 79.0)) * 0.67 * shakeMag;
        ctx.translate(shakeX, shakeY);
    } else {
        trauma = 0;
    }

    drawStageBackground(ctx);
    p1.draw(ctx);
    if (!isBonusStage) p2.draw(ctx);
    drawProjectilesAndEffects(ctx);
    drawHitSparks(ctx);

    ctx.restore();

    drawHUD(ctx);
}

