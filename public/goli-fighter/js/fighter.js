/********************************************************************
 * Goli Fighter — Pure Simulation Fighter State & Combat Physics
 * Zero DOM / Zero Canvas: rendering lives in arena-renderer.js.
 ********************************************************************/

import { STAGES, STREET_PICKUP_TYPES, WEIGHT_CLASS_CONFIG } from './data.js';

const DEFAULT_FALLBACK_WEIGHT = {
    class: 'mid',
    preJumpF: 3,
    softLandF: 4,
    hardLandF: 7,
    lightFlinchF: 11,
    heavyStaggerF: 18,
    hitStopScalar: 1.0,
    knockbackScalar: 1.0,
    startupMod: 0,
    recoveryMod: 0
};

function createNoopSession() {
    let seed = 1;
    const next = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    return {
        STAGE_WIDTH: 960,
        GROUND_Y: 465,
        GRAVITY: 0.72,
        gameMode: '1P',
        matchState: 'FIGHT',
        selectedStageIndex: 0,
        hazardsEnabled: false,
        isBonusStage: false,
        bonusTesla: null,
        bgTick: 0,
        tick: 0,
        hitStopFrames: 0,
        screenShake: 0,
        superFlashTimer: 0,
        superFlashCaster: null,
        ultiFreezeTimer: 0,
        ultiCaster: null,
        crowdCheerTimer: 0,
        projectiles: [],
        particles: [],
        pickups: [],
        streetPickups: [],
        stageCrates: [],
        rng: { next },
        playSfx() {},
        addScore() {},
        addTrauma() {},
        spawnParticles() {},
        spawnFloatingText() {},
        triggerHitConfirm() {},
        triggerSpecialCue() {},
        triggerRoundEnd() {},
        damageBonusBanglaTesla() {},
        throwHeldPickup() {},
        rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2) {
            return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
        },
        setMatchState(s) { this.matchState = s; },
        pushParticle(p) { this.particles.push(p); }
    };
}

export class Fighter {
    constructor(playerNum, charData, x, facing, session = null) {
        this.session = session || createNoopSession();
        const groundY = this.session.GROUND_Y ?? 465;

        this.playerNum = playerNum;
        this.char = charData;
        this.x = x;
        this.y = groundY;
        this.vx = 0;
        this.vy = 0;
        this.width = 140;
        this.height = 300;
        this.facing = facing;

        this.maxHp = charData.maxHp;
        this.hp = charData.maxHp;
        this.displayHp = charData.maxHp;
        this.josh = 34; // Starts with 1 Bar (33.3%) ready!
        this.maxJosh = 100;
        this.guardMeter = 100;
        this.maxGuard = 100;
        this.roundsWon = 0;

        // v0.7 Expanded Combat States
        this.state = 'idle';
        this.stateTimer = 0;
        this.animTick = 0;
        this.isBlocking = false;
        this.parryWindow = 0;
        this.invulnTimer = 0;
        this.hasDealtHit = false;
        this.canCancel = false;
        this.bufferedAttack = null;
        this.bufferTimer = 0;
        this.comboCount = 0;
        this.comboDamage = 0;
        this.comboResetTimer = 0;
        this.armorActive = false;
        this.afterimages = [];
        this.passiveTick = 0;
        this.heldPickup = null;
        this.isExSpecial = false;
        this.hitFlashFrames = 0;
        this.lastHitTick = -9999;

        // Phase 5B Timing & Weight Model Properties
        this.weightClass = charData.weightClass || 'mid';
        this.prejumpTimer = 0;
        this.landingTimer = 0;
        this.isHardLanding = false;
        this.takeoffSquashTimer = 0;
        this.actionTick = 0;
        this.movePhase = 'none';
        this.hitTier = 'light';
        this.grabWhiff = false;
        this.isBackWalk = false;
        this.strideDistance = 0;
        this.blockSnapTimer = 0;
        this.victoryTimer = 0;
        this.hasTriggeredSuperFlash = false;
    }

    getWeightConfig() {
        return WEIGHT_CLASS_CONFIG[this.weightClass] || DEFAULT_FALLBACK_WEIGHT;
    }

    resetForRound(x, facing) {
        const s = this.session;
        this.x = x;
        this.y = s.GROUND_Y;
        this.vx = 0;
        this.vy = 0;
        this.facing = facing;
        this.hp = this.maxHp;
        this.displayHp = this.maxHp;
        this.josh = s.gameMode === 'TRAINING' ? 100 : Math.min(this.maxJosh, this.josh + 25);
        this.guardMeter = this.maxGuard;
        this.state = 'idle';
        this.stateTimer = 0;
        this.isBlocking = false;
        this.parryWindow = 0;
        this.invulnTimer = 0;
        this.hasDealtHit = false;
        this.canCancel = false;
        this.bufferedAttack = null;
        this.bufferTimer = 0;
        this.comboCount = 0;
        this.comboDamage = 0;
        this.comboResetTimer = 0;
        this.armorActive = false;
        this.afterimages = [];
        this.heldPickup = null;
        this.prejumpTimer = 0;
        this.landingTimer = 0;
        this.isHardLanding = false;
        this.takeoffSquashTimer = 0;
        this.actionTick = 0;
        this.movePhase = 'none';
        this.hitTier = 'light';
        this.grabWhiff = false;
        this.isBackWalk = false;
        this.strideDistance = 0;
        this.blockSnapTimer = 0;
        this.victoryTimer = 0;
        this.hitFlashFrames = 0;
        this.hasTriggeredSuperFlash = false;
        this.lastHitTick = -9999;
    }

    isRageActive() {
        return this.char.id === 'kader' && (this.hp / this.maxHp) <= 0.32;
    }

    // v0.7 Realistic Combo Damage Scaling (100% -> 85% -> 75% -> 65% min 55%)
    getComboScaling(opponentCombo) {
        if (opponentCombo <= 0) return 1.0;
        if (opponentCombo === 1) return 0.85;
        if (opponentCombo === 2) return 0.75;
        if (opponentCombo === 3) return 0.65;
        return 0.55;
    }

    getDamageMultiplier() {
        let mult = this.char.powerMult;
        if (this.isRageActive()) mult *= 1.25;
        return mult;
    }

    // v0.7 Just-Frame Fakiri Parry (9-frame active window)
    triggerParry() {
        if (['hit', 'knockdown', 'ko', 'win', 'ulti'].includes(this.state)) return;
        if (this.parryWindow > 0 || this.state === 'parry') return;
        this.state = 'parry';
        this.stateTimer = 14;
        this.parryWindow = 9;
        this.vx = 0;
        this.session.playSfx('dash');
    }

    triggerDash(dir) {
        const s = this.session;
        if (['hit', 'knockdown', 'ko', 'win', 'special', 'dir_special', 'ulti'].includes(this.state)) return;
        this.state = 'dash';
        this.stateTimer = 13;
        const isBackstep = dir !== this.facing;
        const speed = isBackstep ? this.char.dashSpeed * 0.88 : this.char.dashSpeed;
        this.vx = dir * speed;
        s.playSfx('dash');
        s.spawnParticles(this.x, s.GROUND_Y - 8, this.char.projColor, 8);

        if (this.char.id === 'baul' && isBackstep) {
            this.invulnTimer = 12;
            s.spawnParticles(this.x, this.y - 65, '#f59e0b', 18);
            s.spawnFloatingText(this.x, this.y - 130, 'ফকিরি মায়া! TELEPORT!', '#c084fc', 13);
        }
    }

    triggerAttack(type) {
        const s = this.session;
        if (['ko', 'win', 'ulti'].includes(this.state)) return;
        if (['hit', 'knockdown', 'knockdown_arc', 'wakeup', 'prejump', 'landing', 'roll', 'grab_slam', 'grabbed'].includes(this.state)) {
            this.bufferedAttack = type;
            this.bufferTimer = 8;
            return;
        }

        // v0.7 Gatling Chain Cancel Rules:
        // Punch -> Kick / Sweep / Launcher -> Special / Directional Special -> Ulti!
        const busyWithAttack = ['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'special', 'dir_special'].includes(this.state);
        if (busyWithAttack) {
            const isChainableToKick = this.state === 'punch' && ['kick', 'sweep', 'launcher'].includes(type) && this.canCancel;
            const isChainableToSpecial = ['punch', 'kick', 'sweep', 'launcher'].includes(this.state) && ['special', 'dir_special_fwd', 'dir_special_down', 'ulti'].includes(type) && this.canCancel;
            const isChainableToUlti = ['special', 'dir_special'].includes(this.state) && type === 'ulti' && this.canCancel;
            if (!isChainableToKick && !isChainableToSpecial && !isChainableToUlti) {
                this.bufferedAttack = type;
                this.bufferTimer = 8;
                return;
            }
        }

        this.armorActive = false;
        this.canCancel = false;
        const isAirborne = this.y < s.GROUND_Y - 6;

        if (type === 'ulti') {
            if (this.josh < 99) {
                s.spawnFloatingText(this.x, this.y - 135, 'NEED 3 BARS (100% JOSH)!', '#fbbf24', 14);
                return;
            }
            this.josh = 0;
            this.state = 'ulti';
            this.stateTimer = 42;
            this.hasDealtHit = false;
            s.ultiCaster = this;
            s.ultiFreezeTimer = 48;
            s.setMatchState('ULTI_FREEZE');
            s.playSfx('ulti');
            return;
        }

        // Directional Command Specials (Forward+Special or Down+Special)
        if (type === 'dir_special_fwd' || type === 'dir_special_down') {
            this.state = 'dir_special';
            this.stateTimer = 26;
            this.hasDealtHit = false;
            if (this.char.id === 'jashim') this.armorActive = true;
            if (this.char.id === 'kader') {
                this.vx = this.facing * 9.5;
                this.vy = -11.5;
            } else if (this.char.id === 'bagh') {
                this.vx = this.facing * 13.0;
                this.vy = -9.5;
            } else if (this.char.id === 'jamuna') {
                this.vx = this.facing * 12.5;
            } else if (this.char.id === 'rupa') {
                this.vx = this.facing * 12.0;
                this.vy = -12.2;
            } else if (this.char.id === 'jashim') {
                this.vx = this.facing * 9.0;
            } else if (this.char.id === 'borobhai') {
                this.armorActive = true;
                this.vx = this.facing * 11.5;
                this.vy = -7.5;
            } else if (this.weightClass === 'nimble') {
                this.vx = this.facing * 13.0;
                this.vy = type === 'dir_special_down' ? -10.5 : -4.0;
            } else if (this.weightClass === 'heavy') {
                this.armorActive = true;
                this.vx = this.facing * 10.0;
                this.vy = -6.0;
            } else {
                this.vx = this.facing * 11.2;
                this.vy = type === 'dir_special_down' ? -9.5 : -3.0;
            }
            s.playSfx('special');
            s.spawnFloatingText(this.x, this.y - 142, `★ ${this.char.dirSpecialName.toUpperCase()}!`, '#38bdf8', 15);
            return;
        }

        if (type === 'special') {
            this.isExSpecial = false;
            if (this.josh >= 33) {
                this.josh -= 33;
                this.isExSpecial = true;
            }
            this.state = 'special';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            this.stateTimer = 18 + w.recoveryMod;
            this.hasTriggeredSuperFlash = false;
            this.hasDealtHit = false;
            if (this.char.id === 'jashim' || this.char.id === 'borobhai') this.armorActive = true;
            if (this.char.id === 'borobhai') s.playSfx('tesla_horn');
            else s.playSfx('special');
            s.spawnFloatingText(
                this.x,
                this.y - 140,
                (this.isExSpecial ? 'EX ' : '') + this.char.specialName.toUpperCase() + '!',
                this.isExSpecial ? '#fde047' : this.char.projColor,
                15
            );
        } else if (type === 'launcher' || type === 'heavy') {
            this.state = (type === 'launcher') ? 'launcher' : 'heavy';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            this.stateTimer = 32 + w.recoveryMod;
            this.hasDealtHit = false;
            if (type === 'launcher') this.vx = this.facing * 3.5;
            s.playSfx('launcher');
        } else if (type === 'grab') {
            if (this.heldPickup) {
                s.throwHeldPickup(this);
                return;
            }
            const nearPickup = s.streetPickups.find(sp => Math.abs(sp.x - this.x) < 58 && Math.abs(sp.y - this.y) < 70);
            if (nearPickup) {
                this.heldPickup = nearPickup.type;
                s.streetPickups.splice(s.streetPickups.indexOf(nearPickup), 1);
                s.playSfx('bell');
                s.spawnFloatingText(this.x, this.y - 140, '✊ ' + STREET_PICKUP_TYPES[nearPickup.type].label.toUpperCase() + '! GRAB = THROW!', '#38bdf8', 13);
                return;
            }
            this.state = 'grab';
            this.actionTick = 0;
            this.stateTimer = 19;
            this.hasDealtHit = false;
            this.grabWhiff = false;
            s.playSfx('grab');
        } else if (type === 'sweep') {
            this.state = 'sweep';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            this.stateTimer = 22 + w.recoveryMod;
            this.hasDealtHit = false;
            s.playSfx('sweep');
        } else if (type === 'punch') {
            this.state = isAirborne ? 'air_punch' : 'punch';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            this.stateTimer = isAirborne ? 16 : (13 + w.recoveryMod);
            this.hasDealtHit = false;
            s.playSfx('punch');
        } else if (type === 'kick') {
            this.state = isAirborne ? 'air_kick' : 'kick';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            this.stateTimer = isAirborne ? 18 : (22 + w.recoveryMod);
            this.hasDealtHit = false;
            if (this.char.id === 'jashim') this.armorActive = true;
            s.playSfx('kick');
        }
    }

    update(opponent, input) {
        const s = this.session;
        const groundY = s.GROUND_Y;
        const gravity = s.GRAVITY;
        const stageW = s.STAGE_WIDTH;
        const rand = () => s.rng.next();

        this.animTick++;
        this.passiveTick++;
        if (this.parryWindow > 0) this.parryWindow--;
        if (this.invulnTimer > 0) this.invulnTimer--;
        if (this.hitFlashFrames > 0) this.hitFlashFrames--;

        // Training Mode Infinite HP & Josh Refill (tick-based: 150 ticks = 2.5s @ 60Hz)
        if (s.gameMode === 'TRAINING') {
            if (this.playerNum === 1) {
                this.hp = this.maxHp;
                if (this.josh < 100 && this.animTick % 3 === 0) this.josh = Math.min(100, this.josh + 1);
            } else if (this.playerNum === 2) {
                if (this.hp < this.maxHp) {
                    const ticksSinceHit = s.tick - this.lastHitTick;
                    if (ticksSinceHit >= 150 && (this.state === 'idle' || this.state === 'crouch' || this.state === 'block')) {
                        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * 0.035));
                        if (Math.abs(this.hp - this.maxHp) < 0.5) this.hp = this.maxHp;
                        this.displayHp = this.hp;
                    }
                }
            }
        }

        // Passive: Jamuna Express builds static Josh meter when moving/dashing
        if (this.char.id === 'jamuna' && Math.abs(this.vx) > 2 && s.matchState === 'FIGHT') {
            this.josh = Math.min(this.maxJosh, this.josh + 0.14);
        }

        // Passive: Syndicate Don "Boro Bhai" passive Chanda Josh regeneration
        if (this.char.id === 'borobhai' && s.matchState === 'FIGHT') {
            this.josh = Math.min(this.maxJosh, this.josh + 0.09);
        }

        // Passive: Biriyani Ustad periodically tosses a Golden Aloo or Borhani buff
        if (this.char.id === 'haji' && s.matchState === 'FIGHT' && !s.isBonusStage && this.passiveTick % 440 === 0) {
            const isBorhani = rand() > 0.5;
            s.pickups.push({
                x: Math.max(90, Math.min(stageW - 90, this.x + this.facing * 120)),
                y: this.y - 90,
                vy: -6,
                type: isBorhani ? 'borhani' : 'aloo',
                life: 480
            });
            s.spawnFloatingText(this.x, this.y - 140, isBorhani ? '🥛 শাহী বোরহানি!' : '🥔 কাচ্চির স্পেশাল আলু!', '#fbbf24', 14);
        }

        // Record Dash / Ulti / Roll / Directional Special Afterimages
        if (['dash', 'ulti', 'roll', 'dir_special'].includes(this.state) && this.animTick % 2 === 0) {
            this.afterimages.push({
                x: this.x,
                y: this.y,
                facing: this.facing,
                state: this.state,
                color: this.char.projColor,
                alpha: 0.55
            });
        }
        for (let i = this.afterimages.length - 1; i >= 0; i--) {
            this.afterimages[i].alpha -= 0.08;
            if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
        }

        if (this.displayHp > this.hp) {
            this.displayHp -= (this.displayHp - this.hp) * 0.15;
        } else {
            this.displayHp = this.hp;
        }

        if (this.comboResetTimer > 0) {
            this.comboResetTimer--;
            if (this.comboResetTimer === 0) {
                this.comboCount = 0;
                this.comboDamage = 0;
            }
        }

        // Auto-face opponent (or Bangla Tesla target in bonus stage)
        const targetX = s.isBonusStage && s.bonusTesla ? s.bonusTesla.x : opponent.x;
        if (!['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'grab_slam', 'grabbed', 'special', 'dir_special', 'ulti', 'dash', 'roll', 'knockdown', 'knockdown_arc', 'wakeup', 'ko'].includes(this.state)) {
            if (targetX > this.x + 8) this.facing = 1;
            else if (targetX < this.x - 8) this.facing = -1;
        }

        // Handle prejump, landing, grab_slam, grabbed states
        if (this.state === 'prejump') {
            this.actionTick++;
            this.prejumpTimer--;
            this.vx *= 0.5;
            if (this.prejumpTimer <= 0) {
                this.vy = -this.char.jumpForce;
                this.state = 'jump';
                this.actionTick = 0;
                this.takeoffSquashTimer = 3;
                s.playSfx('jump');
                s.spawnParticles(this.x, groundY, '#cbd5e1', 6);
            }
        } else if (this.state === 'landing') {
            this.actionTick++;
            this.landingTimer--;
            this.vx *= 0.4;
            if (this.landingTimer <= 0) {
                this.state = 'idle';
                this.actionTick = 0;
                this.isHardLanding = false;
            }
        } else if (this.state === 'grab_slam') {
            this.actionTick++;
            this.vx = 0;
            if (this.actionTick === 16) {
                s.playSfx('kick');
                s.playSfx('special');
                s.screenShake = 4;
                s.spawnParticles(opponent.x, groundY, '#fbbf24', 16);
                s.spawnParticles(opponent.x, groundY, '#cbd5e1', 14);
                opponent.takeDamage(16, this.facing, true, 'knockdown', this);
            }
            if (this.actionTick >= 24) {
                this.state = 'idle';
                this.actionTick = 0;
            }
        } else if (this.state === 'grabbed') {
            this.actionTick++;
            this.vx = 0;
            this.vy = 0;
            if (this.actionTick < 8) {
                this.x = opponent.x + opponent.facing * 35;
                this.y = groundY - 35;
            } else if (this.actionTick < 16) {
                const t = (this.actionTick - 8) / 8;
                this.x = opponent.x + opponent.facing * (35 + t * 90);
                this.y = groundY - Math.sin(t * Math.PI) * 60;
            } else {
                this.y = groundY;
            }
        }

        // Handle timed states
        if (this.stateTimer > 0) {
            this.stateTimer--;
            if (this.state === 'hit') {
                this.actionTick++;
            }

            // Peak windup trigger for Super Flash (Coil 4F -> trigger at actionTick === 4)
            if (this.state === 'special' && (this.actionTick === 4 || this.stateTimer === 14) && !this.hasTriggeredSuperFlash) {
                this.hasTriggeredSuperFlash = true;
                s.superFlashTimer = 14;
                s.superFlashCaster = this;
                s.triggerSpecialCue(this.char.id);
            }

            // Release snap -> Spawn Neutral / EX Special Projectile
            if (this.state === 'special' && (this.actionTick === 6 || this.stateTimer === 12) && !this.hasDealtHit) {
                this.hasDealtHit = true;
                this.canCancel = true;
                const ex = !!this.isExSpecial;
                const spd = this.char.id === 'borobhai' ? 11.5 : (this.char.id === 'rupa' ? 12 : (this.char.id === 'jashim' ? 10.5 : 9.2));
                s.projectiles.push({
                    owner: this.playerNum,
                    x: this.x + this.facing * 125,
                    y: this.y - 173,
                    vx: this.facing * spd,
                    vy: 0,
                    radius: ex ? 82 : 67,
                    damage: Math.round((ex ? 19 : 15) * this.getDamageMultiplier()),
                    type: this.char.projType,
                    color: this.char.projColor,
                    isUlti: false,
                    isLow: false,
                    isBurn: this.char.id === 'aparajita',
                    tick: 0
                });
                if (this.char.id === 'jashim') this.vx = this.facing * 6;
                s.spawnParticles(this.x + this.facing * 115, this.y - 168, this.char.projColor, ex ? 26 : 18);
                if (this.char.id === 'aparajita') s.spawnParticles(this.x + this.facing * 115, this.y - 168, '#f97316', 10);
            }

            // Spawn Directional Special Projectiles
            if (this.state === 'dir_special' && this.stateTimer === 15 && !this.hasDealtHit) {
                if (this.char.id === 'haji') {
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    s.screenShake = 8;
                    s.projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 134,
                        y: groundY - 53,
                        vx: this.facing * 9.5,
                        vy: 0,
                        radius: 67,
                        damage: Math.round(15 * this.getDamageMultiplier()),
                        type: 'shock',
                        color: '#f97316',
                        isUlti: false,
                        isLow: true,
                        tick: 0
                    });
                    s.spawnParticles(this.x + this.facing * 120, groundY - 24, '#f97316', 18);
                } else if (this.char.id === 'baul') {
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    s.projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 180,
                        y: groundY - 96,
                        vx: this.facing * 3.5,
                        vy: -7.5,
                        radius: 82,
                        damage: Math.round(16 * this.getDamageMultiplier()),
                        type: 'raga',
                        color: '#fde047',
                        isUlti: false,
                        isLow: false,
                        tick: 0
                    });
                    s.spawnParticles(this.x + this.facing * 180, groundY - 96, '#fde047', 20);
                } else if (this.char.id === 'aparajita') {
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    s.screenShake = 7;
                    s.projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 144,
                        y: groundY - 62,
                        vx: this.facing * 11.2,
                        vy: 0,
                        radius: 72,
                        damage: Math.round(17 * this.getDamageMultiplier()),
                        type: 'agni',
                        color: '#f43f5e',
                        isUlti: false,
                        isLow: true,
                        isBurn: true,
                        tick: 0
                    });
                    s.spawnParticles(this.x + this.facing * 132, groundY - 53, '#f43f5e', 22);
                } else if (this.char.id === 'borobhai') {
                    s.screenShake = 11;
                    s.spawnParticles(this.x + this.facing * 108, groundY - 36, '#fde047', 24);
                    s.spawnFloatingText(this.x, this.y - 300, '💰 সিন্ডিকেট চাঁদা স্ল্যাম! CHANDA SLAM!', '#fde047', 15);
                } else if (this.char.id === 'game_baba') {
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    s.projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 125,
                        y: this.y - 165,
                        vx: this.facing * 12.5,
                        vy: 0,
                        radius: 68,
                        damage: Math.round(15 * this.getDamageMultiplier()),
                        type: 'drone',
                        color: '#38bdf8',
                        isUlti: false,
                        isLow: false,
                        tick: 0
                    });
                    s.spawnParticles(this.x + this.facing * 125, this.y - 165, '#38bdf8', 20);
                }
            }

            // Spawn 3-Bar Goli Finisher Ultimate Mega Wave + Dash Blitz
            if (this.state === 'ulti' && this.stateTimer === 28 && !this.hasDealtHit) {
                this.hasDealtHit = true;
                this.vx = this.facing * 15;
                s.crowdCheerTimer = 140;
                for (let w = 0; w < 3; w++) {
                    s.projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * (108 + w * 100),
                        y: this.y - 163,
                        vx: this.facing * (12.5 + w * 1.5),
                        vy: 0,
                        radius: 91,
                        damage: Math.round(13 * this.getDamageMultiplier()),
                        type: this.char.projType,
                        color: this.char.goldColor,
                        isUlti: true,
                        isLow: false,
                        isBurn: this.char.id === 'aparajita',
                        tick: w * 4
                    });
                }
                s.screenShake = 14;
                s.spawnParticles(this.x + this.facing * 120, this.y - 168, '#fbbf24', 32);
            }

            // v0.7 Goli Wake-Up Tech Roll when recovering from Knockdown
            if (this.state === 'knockdown' && this.stateTimer === 8 && (input.left || input.right)) {
                const rollDir = input.left ? -1 : 1;
                this.state = 'roll';
                this.stateTimer = 14;
                this.invulnTimer = 16;
                this.vx = rollDir * 11.5;
                s.playSfx('dash');
                s.spawnFloatingText(this.x, this.y - 95, '🔄 গলি রোল! TECH ROLL!', '#38bdf8', 14);
            }

            if (this.stateTimer === 0 && this.state !== 'ko' && this.state !== 'win') {
                this.armorActive = false;
                this.canCancel = false;
                if (this.state === 'knockdown') {
                    this.state = 'wakeup';
                    this.stateTimer = 12;
                    this.invulnTimer = 14;
                    this.actionTick = 0;
                } else {
                    this.state = this.y < groundY ? 'jump' : 'idle';
                    this.actionTick = 0;
                }
            }
        }

        if (this.takeoffSquashTimer > 0) this.takeoffSquashTimer--;
        if (this.state === 'block') this.blockSnapTimer++;
        else this.blockSnapTimer = 0;

        if (this.state === 'win' || ((s.matchState === 'ROUND_OVER' || s.matchState === 'MATCH_OVER') && this.hp > 0 && this.state !== 'ko')) {
            this.victoryTimer++;
        }

        // Movement & High/Low Blocking when free
        this.isBlocking = false;
        const canMove = !['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'grab_slam', 'grabbed', 'heavy', 'special', 'dir_special', 'ulti', 'parry', 'roll', 'hit', 'knockdown', 'knockdown_arc', 'wakeup', 'prejump', 'landing', 'ko', 'win'].includes(this.state);

        if (canMove && s.matchState === 'FIGHT') {
            if (input.down && this.y >= groundY) {
                this.state = 'crouch';
                this.vx = 0;
                this.isBlocking = true;
            } else {
                if (input.left) {
                    this.vx = -this.char.speed;
                    if (this.y >= groundY) this.state = 'walk';
                    if (this.facing === 1) this.isBlocking = true;
                } else if (input.right) {
                    this.vx = this.char.speed;
                    if (this.y >= groundY) this.state = 'walk';
                    if (this.facing === -1) this.isBlocking = true;
                } else {
                    this.vx = 0;
                    if (this.y >= groundY) this.state = 'idle';
                }

                if (input.up && this.y >= groundY && this.state !== 'prejump' && this.state !== 'landing') {
                    const w = this.getWeightConfig();
                    this.state = 'prejump';
                    this.prejumpTimer = w.preJumpF;
                    this.actionTick = 0;
                    this.vx *= 0.3;
                }
            }
        } else if (!['dash', 'roll', 'dir_special'].includes(this.state)) {
            this.vx *= 0.82;
        }

        if (this.state === 'walk') {
            this.strideDistance += Math.abs(this.vx) * 0.18;
            this.isBackWalk = (this.facing === 1 && input.left) || (this.facing === -1 && input.right);
        }

        // Beribadh Embankment Gust Effect on Airborne Fighters
        if (s.hazardsEnabled && STAGES[s.selectedStageIndex]?.id === 'beribadh' && this.y < groundY) {
            this.x += Math.sin(s.bgTick * 0.015) * 0.45;
        }

        // Apply Horizontal Velocity & Stage Walls
        this.x += this.vx;
        this.x = Math.max(55, Math.min(stageW - 55, this.x));

        // Apply Gravity, Grounding & Landing Recovery
        if (this.state === 'ko' || this.state === 'knockdown' || this.state === 'grab_slam') {
            this.y = groundY;
            this.vy = 0;
        } else if (this.state === 'knockdown_arc') {
            this.vy += gravity;
            this.y += this.vy;
            this.x += this.vx;
            this.x = Math.max(55, Math.min(stageW - 55, this.x));
            if (this.y >= groundY) {
                this.y = groundY;
                this.vy = 0;
                this.vx = 0;
                this.state = 'knockdown';
                this.stateTimer = 24;
                this.actionTick = 0;
                s.playSfx('block');
                s.screenShake = 3;
                s.spawnParticles(this.x, groundY, '#cbd5e1', 12);
            }
        } else {
            const prevY = this.y;
            this.y += this.vy;
            if (this.y < groundY) {
                this.vy += gravity;
            } else {
                const hitGroundFromAir = (prevY < groundY || ['jump', 'air_punch', 'air_kick'].includes(this.state));
                if (prevY < groundY && STAGES[s.selectedStageIndex]?.id === 'tsc') {
                    s.spawnParticles(this.x, groundY, '#38bdf8', 7);
                }
                this.y = groundY;
                if (hitGroundFromAir && this.state !== 'prejump') {
                    const isHard = (this.vy > 9.5 || this.state === 'air_punch' || this.state === 'air_kick');
                    const w = this.getWeightConfig();
                    this.state = 'landing';
                    this.landingTimer = isHard ? w.hardLandF : w.softLandF;
                    this.isHardLanding = isHard;
                    this.actionTick = 0;
                    this.stateTimer = this.landingTimer;
                    this.vy = 0;
                    this.vx *= 0.25;
                    if (isHard) {
                        for (let d = -1; d <= 1; d += 2) {
                            for (let k = 0; k < 6; k++) {
                                s.pushParticle({
                                    x: this.x + d * (k * 4),
                                    y: groundY - 2,
                                    vx: d * (2.2 + rand() * 3.5),
                                    vy: -rand() * 1.5,
                                    size: 3 + rand() * 3,
                                    color: '#cbd5e1',
                                    alpha: 0.75,
                                    decay: 0.05
                                });
                            }
                        }
                        s.playSfx('block');
                    }
                } else {
                    this.vy = 0;
                }
            }
        }

        // Guard Meter Regeneration when not blocking
        if (!this.isBlocking && this.state !== 'block' && this.guardMeter < this.maxGuard) {
            this.guardMeter = Math.min(this.maxGuard, this.guardMeter + 0.35);
        }

        // 8-Frame Input Buffer resolution
        if (this.bufferTimer > 0) this.bufferTimer--;
        if (this.bufferedAttack && (['idle', 'walk', 'crouch', 'jump'].includes(this.state) || this.canCancel)) {
            const queued = this.bufferedAttack;
            this.bufferedAttack = null;
            this.bufferTimer = 0;
            this.triggerAttack(queued);
        }
        if (this.bufferTimer === 0) {
            this.bufferedAttack = null;
        }

        // Prevent players from overlapping horizontally
        if (!s.isBonusStage && this.state !== 'grab_slam' && this.state !== 'grabbed') {
            const dist = Math.abs(this.x - opponent.x);
            const minDist = 125;
            if (dist < minDist && Math.abs(this.y - opponent.y) < 216) {
                const push = (minDist - dist) / 2;
                if (this.x < opponent.x) {
                    this.x -= push;
                    opponent.x += push;
                } else {
                    this.x += push;
                    opponent.x -= push;
                }
            }
        }

        // Active Melee Hitbox & Binding Action Timings
        const isMeleeAttack = ['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'heavy'].includes(this.state) ||
            (this.state === 'dir_special' && ['kader', 'bagh', 'jamuna', 'rupa', 'jashim', 'borobhai'].includes(this.char.id));

        if (isMeleeAttack && !this.hasDealtHit) {
            this.actionTick++;
            const w = this.getWeightConfig();
            let startupF = 4;
            let activeF = 3;

            if (this.state === 'punch' || this.state === 'air_punch') {
                startupF = 4 + w.startupMod;
                activeF = 3;
            } else if (this.state === 'kick' || this.state === 'air_kick') {
                startupF = 8 + w.startupMod;
                activeF = 4;
            } else if (this.state === 'heavy' || this.state === 'launcher' || this.state === 'sweep') {
                startupF = 12 + w.startupMod;
                activeF = 5;
            } else if (this.state === 'grab') {
                startupF = 5;
                activeF = 2;
            } else if (this.state === 'dir_special') {
                startupF = 6;
                activeF = 5;
            }

            const activeWindow = (this.actionTick >= startupF && this.actionTick < startupF + activeF);

            if (this.state === 'grab' && activeWindow) {
                const dist = Math.abs(this.x - opponent.x);
                if (dist <= 85 && opponent.y >= groundY - 12 && opponent.invulnTimer <= 0 && opponent.state !== 'knockdown' && opponent.state !== 'ko' && opponent.state !== 'knockdown_arc') {
                    this.hasDealtHit = true;
                    this.state = 'grab_slam';
                    this.actionTick = 0;
                    this.stateTimer = 24;
                    opponent.state = 'grabbed';
                    opponent.actionTick = 0;
                    opponent.stateTimer = 24;
                    opponent.vx = 0;
                    opponent.vy = 0;
                    s.playSfx('grab');
                    s.spawnFloatingText(this.x, this.y - 140, '🤼 GOLI GRAB SLAM!', '#fbbf24', 16);
                    return;
                } else {
                    this.grabWhiff = true;
                }
            } else if (activeWindow) {
                const hitBox = this.getAttackHitbox();
                if (hitBox) {
                    // Check Destructible Sadarghat Crates
                    s.stageCrates.forEach(crate => {
                        if (crate.hp > 0 && s.rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, crate.x - 28, crate.y - 55, 56, 55)) {
                            crate.hp -= 12;
                            this.hasDealtHit = true;
                            this.canCancel = true;
                            s.playSfx('kick');
                            s.spawnParticles(crate.x, crate.y - 25, '#d97706', 14);
                            if (crate.hp <= 0) {
                                s.spawnFloatingText(crate.x, crate.y - 60, '📦 CRATE SMASHED! +15% JOSH', '#fbbf24', 13);
                                this.josh = Math.min(this.maxJosh, this.josh + 15);
                                if (this.playerNum === 1) s.addScore(350);
                            }
                        }
                    });

                    // Check Bonus Stage "Bangla Tesla" Easybike Target
                    if (s.isBonusStage && s.bonusTesla && s.bonusTesla.hp > 0) {
                        if (s.rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, s.bonusTesla.x - 95, s.bonusTesla.y - 118, 190, 118)) {
                            this.hasDealtHit = true;
                            this.canCancel = true;
                            const dmg = (this.state === 'punch' || this.state === 'air_punch') ? 10 : (this.state === 'dir_special' ? 22 : 16);
                            s.damageBonusBanglaTesla(dmg, this);
                            return;
                        }
                    }

                    // Check Opponent Collision
                    if (!s.isBonusStage && opponent.state !== 'knockdown' && opponent.state !== 'ko' && opponent.state !== 'knockdown_arc' && opponent.invulnTimer <= 0) {
                        const oppBox = opponent.getHurtbox();
                        if (s.rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, oppBox.x, oppBox.y, oppBox.w, oppBox.h)) {
                            this.hasDealtHit = true;
                            this.canCancel = true;

                            const scale = this.getComboScaling(this.comboCount);
                            let dealtDmg = 0;

                            if (this.state === 'launcher' || (this.state === 'dir_special' && (this.char.id === 'kader' || this.char.id === 'rupa'))) {
                                const base = this.state === 'dir_special' ? 16 : 11;
                                dealtDmg = Math.max(3, Math.round(base * this.getDamageMultiplier() * scale));
                                opponent.takeDamage(dealtDmg, this.facing, true, 'launch', this);
                                s.spawnFloatingText(opponent.x, opponent.y - 145, '🚀 শূন্যে ভাসানো! JUGGLE LAUNCH!', '#38bdf8', 16);
                            } else {
                                const isAirOverhead = this.state === 'air_punch' || this.state === 'air_kick' || (this.state === 'dir_special' && (this.char.id === 'bagh' || this.char.id === 'borobhai'));
                                const isLowSweep = this.state === 'sweep';
                                let baseDmg = (this.state === 'punch' || this.state === 'air_punch') ? 7 : (this.state === 'dir_special' ? 16 : 12);
                                if (this.state === 'heavy') baseDmg = 15;
                                if (this.char.id === 'rupa' && (this.state === 'air_punch' || this.state === 'air_kick')) {
                                    baseDmg = Math.round(baseDmg * 1.15);
                                }
                                dealtDmg = Math.max(2, Math.round(baseDmg * this.getDamageMultiplier() * scale));
                                const prop = isLowSweep ? 'low' : (isAirOverhead ? 'overhead' : 'mid');
                                const isHeavyAttack = (this.state === 'heavy' || this.state === 'kick' || this.state === 'air_kick' || this.state === 'dir_special');
                                opponent.takeDamage(dealtDmg, this.facing, isHeavyAttack, prop, this);
                            }

                            this.comboCount++;
                            this.comboDamage += dealtDmg;
                            this.comboResetTimer = 45;
                            if (this.comboCount === 3) {
                                s.spawnFloatingText(this.x, this.y - 165, '3-HIT COMBO!', '#38bdf8', 16);
                            } else if (this.comboCount === 5) {
                                s.spawnFloatingText(this.x, this.y - 165, '5-HIT DHAKA FURY!', '#fbbf24', 18);
                            } else if (this.comboCount === 8) {
                                s.spawnFloatingText(this.x, this.y - 165, '8-HIT UNSTOPPABLE!', '#f43f5e', 20);
                            }
                            if (this.comboCount >= 2) s.crowdCheerTimer = 90;
                            if (this.playerNum === 1) s.addScore(dealtDmg * 25 + this.comboCount * 50);
                        }
                    }
                }
            }
        }
    }

    getAttackHitbox() {
        if (!['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'dir_special'].includes(this.state)) return null;
        let reach = 178;
        if (this.state === 'grab') reach = 134;
        else if (this.state === 'punch' || this.state === 'air_punch') reach = 163;
        else if (this.state === 'kick' || this.state === 'air_kick' || this.state === 'sweep') reach = 211;
        else if (this.state === 'launcher' || this.state === 'dir_special') reach = 197;

        const hitX = this.x + (this.facing === 1 ? 24 : -24 - reach);
        let hitY = this.y - 211;
        let hitH = 101;
        if (this.state === 'sweep') {
            hitY = this.y - 82;
            hitH = 82;
        } else if (this.state === 'launcher' || (this.state === 'dir_special' && this.char.id === 'kader')) {
            hitY = this.y - 300;
            hitH = 163;
        } else if (this.state === 'air_punch' || this.state === 'air_kick') {
            hitY = this.y - 163;
            hitH = 115;
        }
        return { x: hitX, y: hitY, w: reach, h: hitH };
    }

    getHurtbox() {
        const h = (this.state === 'crouch' || this.state === 'sweep' || this.state === 'roll') ? 182 : (this.state === 'knockdown' ? 96 : this.height);
        return {
            x: this.x - this.width / 2,
            y: this.y - h,
            w: this.width,
            h: h
        };
    }

    // hitProperty: 'mid', 'low', 'overhead', 'launch', 'knockdown'
    takeDamage(amount, attackerDir, isHeavy, hitProperty = 'mid', attacker = null, isSpecialProj = false) {
        const s = this.session;
        if (s.matchState !== 'FIGHT' && s.matchState !== 'ULTI_FREEZE') return;
        if (this.invulnTimer > 0) return;
        this.lastHitTick = s.tick;

        // 1. Just-Frame Fakiri Parry Check
        if (this.parryWindow > 0) {
            this.parryWindow = 0;
            this.state = 'idle';
            this.josh = Math.min(this.maxJosh, this.josh + 20);
            s.hitStopFrames = 10;
            s.playSfx('parry');
            if (this.playerNum === 1) s.addScore(800);
            s.spawnParticles(this.x + this.facing * 24, this.y - 80, '#fde047', 26);
            s.spawnFloatingText(this.x, this.y - 140, '✨ ফকিরি প্যারি! FAKIRI PARRY! +20 JOSH', '#fde047', 18);
            if (attacker) {
                attacker.state = 'hit';
                attacker.stateTimer = 20;
            }
            return;
        }

        // 2. Baul Mystic Invulnerable Backstep Teleport check
        if (this.char.id === 'baul' && this.state === 'dash' && Math.sign(this.vx) !== this.facing) {
            s.spawnFloatingText(this.x, this.y - 120, '✨ মায়া! EVADED!', '#c084fc', 14);
            return;
        }

        // 3. High/Low/Overhead Guard Evaluation
        let canBlockThis = false;
        if (this.isBlocking && hitProperty !== 'knockdown') {
            if (hitProperty === 'low') canBlockThis = (this.state === 'crouch');
            else if (hitProperty === 'overhead') canBlockThis = (this.state !== 'crouch');
            else canBlockThis = true;
        }

        if (canBlockThis) {
            const chipMult = this.char.id === 'borobhai' ? 0.08 : 0.16;
            const chip = Math.max(1, Math.round(amount * chipMult));
            this.hp = Math.max(1, this.hp - chip);
            this.vx = attackerDir * 4.2;
            this.josh = Math.min(this.maxJosh, this.josh + 6);
            this.guardMeter -= Math.max(8, Math.round(amount * 1.4));
            if (this.guardMeter <= 0) {
                this.guardMeter = this.maxGuard;
                this.state = 'hit';
                this.stateTimer = 28;
                this.actionTick = 0;
                this.hitTier = 'heavy';
                this.isBlocking = false;
                s.hitStopFrames = Math.max(s.hitStopFrames, 6);
                s.addTrauma(0.45);
                s.playSfx('special');
                s.spawnFloatingText(this.x, this.y - 145, '💥 GUARD CRUSH!', '#f43f5e', 18);
                return;
            }
            s.playSfx('block');
            s.triggerHitConfirm(attacker, this, 'block', this.x + this.facing * 20, this.y - 75, attackerDir, 0);
            s.spawnFloatingText(this.x, this.y - 120, '🛡️ ঠেকাইছে! BLOCKED', '#38bdf8', 14);
            return;
        }

        // 4. Pahalwan Jashim Passive: Deshi Ghee Super-Armor absorbs 1 hit
        if (this.armorActive) {
            this.armorActive = false;
            this.hp = Math.max(1, this.hp - Math.round(amount * 0.5));
            s.playSfx('block');
            s.triggerHitConfirm(attacker, this, 'block', this.x, this.y - 80, attackerDir, 0);
            s.spawnFloatingText(this.x, this.y - 135, '💪 দেশি ঘি আর্মার! ARMOR!', '#fde047', 16);
            return;
        }

        const isCounterHit = ['punch', 'kick', 'heavy', 'launcher', 'sweep', 'special', 'dir_special', 'grab'].includes(this.state) && !this.hasDealtHit;
        if (isCounterHit) {
            amount = Math.round(amount * 1.2);
        }

        const isKO = (this.hp - amount <= 0);
        const w = this.getWeightConfig();
        let tier = 'jab';
        if (isKO) {
            tier = 'ko';
        } else if (hitProperty === 'knockdown' || (attacker && (attacker.state === 'special' || attacker.state === 'dir_special' || attacker.state === 'grab_slam'))) {
            tier = 'special';
        } else if (isHeavy || hitProperty === 'launch') {
            tier = 'heavy';
        } else if (attacker && (attacker.state === 'kick' || attacker.state === 'air_kick')) {
            tier = 'kick';
        } else {
            tier = 'jab';
        }

        if (isKO) {
            this.hp = 0;
            this.state = 'ko';
            this.vx = attackerDir * (5.0 * w.knockbackScalar);
            this.vy = -3.0;
            this.stateTimer = 45;
        } else if (hitProperty === 'launch') {
            this.state = 'hit';
            this.hitTier = 'heavy';
            this.stateTimer = 28;
            this.actionTick = 0;
            this.vx = attackerDir * (3.8 * w.knockbackScalar);
            this.vy = -13.2;
        } else if (tier === 'special' || hitProperty === 'knockdown') {
            this.state = 'knockdown_arc';
            this.stateTimer = 36;
            this.actionTick = 0;
            this.vx = attackerDir * (10.5 * w.knockbackScalar);
            this.vy = -6.5;
        } else if (tier === 'heavy') {
            this.state = 'hit';
            this.hitTier = 'heavy';
            this.stateTimer = w.heavyStaggerF;
            this.actionTick = 0;
            this.vx = attackerDir * (8.5 * w.knockbackScalar);
            this.vy = (this.y >= s.GROUND_Y) ? -3.0 : -4.5;
        } else if (tier === 'kick') {
            this.state = 'hit';
            this.hitTier = 'heavy';
            this.stateTimer = w.heavyStaggerF - 2;
            this.actionTick = 0;
            this.vx = attackerDir * (6.5 * w.knockbackScalar);
            this.vy = 0;
        } else {
            this.state = 'hit';
            this.hitTier = 'light';
            this.stateTimer = w.lightFlinchF;
            this.actionTick = 0;
            this.vx = attackerDir * (4.0 * w.knockbackScalar);
            this.vy = 0;
        }

        this.hp = Math.max(0, this.hp - amount);
        this.josh = Math.min(this.maxJosh, this.josh + 9);

        // Passive: Game BABA Arif "Overclocked Reflex" (+4 Josh on Air/Special Hit)
        if (attacker && attacker.char && attacker.char.id === 'game_baba' && (isSpecialProj || ['special', 'dir_special', 'air_punch', 'air_kick'].includes(attacker.state))) {
            attacker.josh = Math.min(attacker.maxJosh, attacker.josh + 4);
        }

        s.triggerHitConfirm(attacker, this, tier, this.x, this.y - 75, attackerDir, (this.vy < 0 ? -0.4 : 0));
        if (isCounterHit) {
            s.hitStopFrames = Math.min(8, s.hitStopFrames + 2);
            s.addTrauma(0.35);
            s.spawnFloatingText(this.x, this.y - 150, '⚡ COUNTER HIT!', '#fbbf24', 17);
        }

        if (tier === 'heavy' || tier === 'special' || tier === 'ko') s.crowdCheerTimer = 75;

        const callouts = ['ধুম! DHISHUM!', 'ঠাস! THASH!', 'কড়া হিট! KORA!', 'সাবাশ! SABASH!', 'একবারে কুপোকাত!'];
        const text = callouts[Math.floor(s.rng.next() * callouts.length)];
        s.spawnFloatingText(this.x, this.y - 125, text, (tier === 'heavy' || tier === 'special' || tier === 'ko') ? '#f43f5e' : '#fbbf24', (tier === 'heavy' || tier === 'special') ? 18 : 15);

        if (this.hp <= 0) {
            s.playSfx('ko');
            s.triggerRoundEnd();
        }
    }
}
