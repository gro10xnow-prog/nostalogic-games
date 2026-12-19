class Fighter {
    constructor(playerNum, charData, x, facing) {
        this.playerNum = playerNum;
        this.char = charData;
        this.x = x;
        this.y = GROUND_Y;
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
        this.roundsWon = 0;

        // v0.7 Expanded Combat States:
        // 'idle', 'walk', 'dash', 'jump', 'crouch', 'punch', 'kick', 'air_punch', 'air_kick',
        // 'launcher', 'sweep', 'grab', 'special', 'dir_special', 'ulti', 'parry', 'roll', 'hit', 'knockdown', 'ko', 'win'
        this.state = 'idle';
        this.stateTimer = 0;
        this.animTick = 0;
        this.isBlocking = false;
        this.parryWindow = 0;
        this.invulnTimer = 0;
        this.hasDealtHit = false;
        this.canCancel = false;
        this.comboCount = 0;
        this.comboDamage = 0;
        this.comboResetTimer = 0;
        this.armorActive = false;
        this.afterimages = [];
        this.passiveTick = 0;
        this.heldPickup = null;
        this.isExSpecial = false;

        // Phase 5B Timing & Weight Model Properties:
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
        this.bufferedAttack = null;
        this.bufferTimer = 0;
        this.guardMeter = 100;
        this.maxGuard = 100;
    }

    getWeightConfig() {
        return (typeof WEIGHT_CLASS_CONFIG !== 'undefined' && WEIGHT_CLASS_CONFIG[this.weightClass])
            ? WEIGHT_CLASS_CONFIG[this.weightClass]
            : { class: 'mid', preJumpF: 3, softLandF: 4, hardLandF: 7, lightFlinchF: 11, heavyStaggerF: 18, hitStopScalar: 1.0, knockbackScalar: 1.0, startupMod: 0, recoveryMod: 0 };
    }

    resetForRound(x, facing) {
        this.x = x;
        this.y = GROUND_Y;
        this.vx = 0;
        this.vy = 0;
        this.facing = facing;
        this.hp = this.maxHp;
        this.displayHp = this.maxHp;
        this.josh = gameMode === 'TRAINING' ? 100 : Math.min(this.maxJosh, this.josh + 25);
        this.state = 'idle';
        this.stateTimer = 0;
        this.isBlocking = false;
        this.parryWindow = 0;
        this.invulnTimer = 0;
        this.hasDealtHit = false;
        this.canCancel = false;
        this.comboCount = 0;
        this.comboDamage = 0;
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
        this.bufferedAttack = null;
        this.bufferTimer = 0;
        this.guardMeter = 100;
        this.maxGuard = 100;
    }

    isRageActive() {
        return this.char.id === 'kader' && (this.hp / this.maxHp) <= 0.32;
    }

    // v0.7 Realistic Combo Damage Scaling (100% -> 85% -> 75% -> 65% min 50%)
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

    // v0.7 Just-Frame Fakiri Parry (8-frame active window)
    triggerParry() {
        if (['hit', 'knockdown', 'ko', 'win', 'ulti'].includes(this.state)) return;
        if (this.parryWindow > 0 || this.state === 'parry') return;
        this.state = 'parry';
        this.stateTimer = 14;
        this.parryWindow = 9; // 9 frames of Golden Parry window
        this.vx = 0;
        sfx.play('dash');
    }

    triggerDash(dir) {
        if (['hit', 'knockdown', 'ko', 'win', 'special', 'dir_special', 'ulti'].includes(this.state)) return;
        this.state = 'dash';
        this.stateTimer = 13;
        const isBackstep = dir !== this.facing;
        const speed = isBackstep ? this.char.dashSpeed * 0.88 : this.char.dashSpeed;
        this.vx = dir * speed;
        sfx.play('dash');
        spawnParticles(this.x, GROUND_Y - 8, this.char.projColor, 8);

        if (this.char.id === 'baul' && isBackstep) {
            this.invulnTimer = 12;
            spawnParticles(this.x, this.y - 65, '#f59e0b', 18);
            spawnFloatingText(this.x, this.y - 130, 'ফকিরি মায়া! TELEPORT!', '#c084fc', 13);
        }
    }

    triggerAttack(type) {
        if (['ko', 'win', 'ulti'].includes(this.state)) return;

        if (['hit', 'knockdown', 'knockdown_arc', 'wakeup', 'prejump', 'landing', 'roll', 'grab_slam', 'grabbed'].includes(this.state)) {
            this.bufferedAttack = type;
            this.bufferTimer = 8;
            return;
        }

        // v0.7 GATLING CHAIN CANCEL RULES:
        // Allow canceling Punch -> Kick / Sweep / Launcher -> Special / Directional Special -> Ulti!
        const busyWithAttack = ['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'special', 'dir_special'].includes(this.state);
        if (busyWithAttack) {
            const isChainableToKick = this.state === 'punch' && ['kick', 'sweep', 'launcher'].includes(type) && this.canCancel;
            const isChainableToSpecial = ['punch', 'kick', 'sweep', 'launcher'].includes(this.state) && ['special', 'dir_special_fwd', 'dir_special_down', 'ulti'].includes(type) && this.canCancel;
            const isChainableToUlti = ['special', 'dir_special'].includes(this.state) && type === 'ulti' && this.canCancel;
            if (!isChainableToKick && !isChainableToSpecial && !isChainableToUlti) {
                if (!this.canCancel) {
                    this.bufferedAttack = type;
                    this.bufferTimer = 8;
                }
                return;
            }
        }

        this.armorActive = false;
        this.canCancel = false;
        const isAirborne = this.y < GROUND_Y - 6;

        if (type === 'ulti') {
            if (this.josh < 99) {
                spawnFloatingText(this.x, this.y - 135, 'NEED 3 BARS (100% JOSH)!', '#fbbf24', 14);
                return;
            }
            this.josh = 0;
            this.state = 'ulti';
            this.stateTimer = 42;
            this.hasDealtHit = false;
            ultiCaster = this;
            ultiFreezeTimer = 48;
            matchState = 'ULTI_FREEZE';
            sfx.play('ulti');
            return;
        }

        // Directional Command Specials (Forward+Special or Down+Special)
        if (type === 'dir_special_fwd' || type === 'dir_special_down') {
            this.state = 'dir_special';
            this.stateTimer = 26;
            this.hasDealtHit = false;
            if (this.char.id === 'jashim') this.armorActive = true;
            // Apply character-specific directional movement burst
            if (this.char.id === 'kader') {
                this.vx = this.facing * 9.5;
                this.vy = -11.5; // Rising Bell-Ring Handlebar Uppercut!
            } else if (this.char.id === 'bagh') {
                this.vx = this.facing * 13.0;
                this.vy = -9.5;  // Mangrove Predator Dive!
            } else if (this.char.id === 'jamuna') {
                this.vx = this.facing * 12.5; // Padma Lightning Kick Flurry!
            } else if (this.char.id === 'rupa') {
                this.vx = this.facing * 12.0;
                this.vy = -12.2; // Shatkora Somersault Kick!
            } else if (this.char.id === 'jashim') {
                this.vx = this.facing * 9.0;  // Chattogram Crusher Lunge!
            } else if (this.char.id === 'borobhai') {
                this.armorActive = true;
                this.vx = this.facing * 11.5;
                this.vy = -7.5;  // Armored Chanda Gold Slam!
            } else {
                if (this.weightClass === 'nimble') {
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
            }
            sfx.play('special');
            spawnFloatingText(this.x, this.y - 142, `★ ${this.char.dirSpecialName.toUpperCase()}!`, '#38bdf8', 15);
            return;
        }

        if (type === 'special') {
            // If player has >= 33 Josh, spend 1 Bar for EX Boosted Special; otherwise allow normal special!
            this.isExSpecial = false;
            if (this.josh >= 33) {
                this.josh -= 33;
                this.isExSpecial = true;
            }
            this.state = 'special';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            // Binding: Special 16-22F total incl. flash (coil 4F -> Super Flash 14F -> snap 2F -> active 4F -> recovery 8F = 18F action duration)
            this.stateTimer = 18 + w.recoveryMod;
            this.hasTriggeredSuperFlash = false;
            this.hasDealtHit = false;
            if (this.char.id === 'jashim' || this.char.id === 'borobhai') this.armorActive = true;
            if (this.char.id === 'borobhai') sfx.play('tesla_horn');
            else sfx.play('special');
            spawnFloatingText(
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
            // Binding: Heavy 11-13F startup (Mid baseline: 12F startup, 5F active, 15F recovery = 32F total)
            this.stateTimer = 32 + w.recoveryMod;
            this.hasDealtHit = false;
            if (type === 'launcher') this.vx = this.facing * 3.5;
            sfx.play('launcher');
        } else if (type === 'grab') {
            // v1.0 Street Pickups: Grab next to a street object picks it up; Grab again hurls it!
            if (this.heldPickup) { throwHeldPickup(this); return; }
            const nearPickup = streetPickups.find(sp => Math.abs(sp.x - this.x) < 58 && Math.abs(sp.y - this.y) < 70);
            if (nearPickup) {
                this.heldPickup = nearPickup.type;
                streetPickups.splice(streetPickups.indexOf(nearPickup), 1);
                sfx.play('bell');
                spawnFloatingText(this.x, this.y - 140, '✊ ' + STREET_PICKUP_TYPES[nearPickup.type].label.toUpperCase() + '! GRAB = THROW!', '#38bdf8', 13);
                return;
            }
            this.state = 'grab';
            this.actionTick = 0;
            // Binding: Grab 5F startup + cinematic slam timing (5F startup + 14F whiff recovery)
            this.stateTimer = 19;
            this.hasDealtHit = false;
            this.grabWhiff = false;
            sfx.play('grab');
        } else if (type === 'sweep') {
            this.state = 'sweep';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            this.stateTimer = 22 + w.recoveryMod;
            this.hasDealtHit = false;
            sfx.play('sweep');
        } else if (type === 'punch') {
            this.state = isAirborne ? 'air_punch' : 'punch';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            // Binding: Jab 4F startup / 12-14F total (Mid baseline: 4F startup, 3F active, 6F recovery = 13F total)
            this.stateTimer = isAirborne ? 16 : (13 + w.recoveryMod);
            this.hasDealtHit = false;
            sfx.play('punch');
        } else if (type === 'kick') {
            this.state = isAirborne ? 'air_kick' : 'kick';
            const w = this.getWeightConfig();
            this.actionTick = 0;
            // Binding: Kick 7-9F startup (Mid baseline: 8F startup, 4F active, 10F recovery = 22F total)
            this.stateTimer = isAirborne ? 18 : (22 + w.recoveryMod);
            this.hasDealtHit = false;
            if (this.char.id === 'jashim') this.armorActive = true;
            sfx.play('kick');
        }
    }

    update(opponent, input) {
        this.animTick++;
        this.passiveTick++;
        if (this.parryWindow > 0) this.parryWindow--;
        if (this.invulnTimer > 0) this.invulnTimer--;

        // Training Mode Infinite HP & Josh Refill
        if (gameMode === 'TRAINING') {
            if (this.playerNum === 1) {
                this.hp = this.maxHp;
                if (this.josh < 100 && this.animTick % 3 === 0) this.josh = Math.min(100, this.josh + 1);
            } else if (this.playerNum === 2) {
                // Training dummy stays at 100% untouched; after damage, HP refills smoothly to 100% after 2.5s out of hitstun
                if (this.hp < this.maxHp) {
                    const timeSinceHit = performance.now() - (this.lastHitTime || 0);
                    if (timeSinceHit >= 2500 && (this.state === 'idle' || this.state === 'crouch' || this.state === 'block')) {
                        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * 0.035));
                        if (Math.abs(this.hp - this.maxHp) < 0.5) this.hp = this.maxHp;
                        this.displayHp = this.hp;
                    }
                }
            }
        }

        // Passive: Jamuna Express builds static Josh meter when moving/dashing
        if (this.char.id === 'jamuna' && Math.abs(this.vx) > 2 && matchState === 'FIGHT') {
            this.josh = Math.min(this.maxJosh, this.josh + 0.14);
        }

        // Passive: Syndicate Don "Boro Bhai" collects passive Chanda Josh regeneration!
        if (this.char.id === 'borobhai' && matchState === 'FIGHT') {
            this.josh = Math.min(this.maxJosh, this.josh + 0.09);
        }

        // Passive: Biriyani Ustad periodically tosses a Golden Aloo or Borhani buff onto the stage
        if (this.char.id === 'haji' && matchState === 'FIGHT' && !isBonusStage && this.passiveTick % 440 === 0) {
            const isBorhani = Math.random() > 0.5;
            pickups.push({
                x: Math.max(90, Math.min(canvas.width - 90, this.x + this.facing * 120)),
                y: this.y - 90,
                vy: -6,
                type: isBorhani ? 'borhani' : 'aloo',
                life: 480
            });
            spawnFloatingText(this.x, this.y - 140, isBorhani ? '🥛 শাহী বোরহানি!' : '🥔 কাচ্চির স্পেশাল আলু!', '#fbbf24', 14);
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
        const targetX = isBonusStage && bonusTesla ? bonusTesla.x : opponent.x;
        if (!['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'grab_slam', 'grabbed', 'special', 'dir_special', 'ulti', 'dash', 'roll', 'knockdown', 'knockdown_arc', 'wakeup', 'ko'].includes(this.state)) {
            if (targetX > this.x + 8) this.facing = 1;
            else if (targetX < this.x - 8) this.facing = -1;
        }

        // Handle prejump and landing states
        if (this.state === 'prejump') {
            this.actionTick++;
            this.prejumpTimer--;
            this.vx *= 0.5;
            if (this.prejumpTimer <= 0) {
                this.vy = -this.char.jumpForce;
                this.state = 'jump';
                this.actionTick = 0;
                this.takeoffSquashTimer = 3; // 1.15 takeoff squash-stretch
                sfx.play('jump');
                spawnParticles(this.x, GROUND_Y, '#cbd5e1', 6);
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
                sfx.play('kick');
                sfx.play('special');
                screenShake = 4;
                spawnParticles(opponent.x, GROUND_Y, '#fbbf24', 16);
                spawnParticles(opponent.x, GROUND_Y, '#cbd5e1', 14);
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
                this.y = GROUND_Y - 35;
            } else if (this.actionTick < 16) {
                const t = (this.actionTick - 8) / 8;
                this.x = opponent.x + opponent.facing * (35 + t * 90);
                this.y = GROUND_Y - Math.sin(t * Math.PI) * 60;
            } else {
                this.y = GROUND_Y;
            }
        }

        // Handle timed states
        if (this.stateTimer > 0) {
            this.stateTimer--;
            if (this.state === 'hit') {
                this.actionTick++;
            }

            // Item 9 & 10: Peak windup trigger for Super Flash (Coil 4F -> trigger at actionTick === 4)
            if (this.state === 'special' && (this.actionTick === 4 || this.stateTimer === 14) && !this.hasTriggeredSuperFlash) {
                this.hasTriggeredSuperFlash = true;
                superFlashTimer = 14; // World pauses 14F (12-16F window)
                superFlashCaster = this;
                triggerSpecialCue(this.char.id);
            }

            // Release snap (2F) -> Spawn Neutral / EX Special Projectile at actionTick === 6
            if (this.state === 'special' && (this.actionTick === 6 || this.stateTimer === 12) && !this.hasDealtHit) {
                this.hasDealtHit = true;
                this.canCancel = true;
                const ex = !!this.isExSpecial;
                const spd = this.char.id === 'borobhai' ? 11.5 : (this.char.id === 'rupa' ? 12 : (this.char.id === 'jashim' ? 10.5 : 9.2));
                projectiles.push({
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
                if (this.char.id === 'jashim') this.vx = this.facing * 6; // Boli Lariat lunges behind its shock ring
                spawnParticles(this.x + this.facing * 115, this.y - 168, this.char.projColor, ex ? 26 : 18);
                if (this.char.id === 'aparajita') spawnParticles(this.x + this.facing * 115, this.y - 168, '#f97316', 10);
            }
            // Spawn Directional Special Projectiles for Haji (Low Quake), Baul (Soul Pillar), Aparajita (Jamdani Silk Whip), or Boro Bhai (Chanda Gold Shockwave)
            if (this.state === 'dir_special' && this.stateTimer === 15 && !this.hasDealtHit) {
                if (this.char.id === 'haji') {
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    screenShake = 8;
                    projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 134,
                        y: GROUND_Y - 53,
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
                    spawnParticles(this.x + this.facing * 120, GROUND_Y - 24, '#f97316', 18);
                } else if (this.char.id === 'baul') {
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 180,
                        y: GROUND_Y - 96,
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
                    spawnParticles(this.x + this.facing * 180, GROUND_Y - 96, '#fde047', 20);
                } else if (this.char.id === 'aparajita') {
                    // Aparajita's Jamdani Silk Whip-Pull low flame wave!
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    screenShake = 7;
                    projectiles.push({
                        owner: this.playerNum,
                        x: this.x + this.facing * 144,
                        y: GROUND_Y - 62,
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
                    spawnParticles(this.x + this.facing * 132, GROUND_Y - 53, '#f43f5e', 22);
                } else if (this.char.id === 'borobhai') {
                    // Boro Bhai's Chanda Slam erupts golden coins & shockwave!
                    screenShake = 11;
                    spawnParticles(this.x + this.facing * 108, GROUND_Y - 36, '#fde047', 24);
                    spawnFloatingText(this.x, this.y - 300, '💰 সিন্ডিকেট চাঁদা স্ল্যাম! CHANDA SLAM!', '#fde047', 15);
                } else if (this.char.id === 'game_baba') {
                    // Game BABA's Neon Drone Blitz launches a fast cyber drone!
                    this.hasDealtHit = true;
                    this.canCancel = true;
                    projectiles.push({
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
                    spawnParticles(this.x + this.facing * 125, this.y - 165, '#38bdf8', 20);
                }
            }

            // Spawn 3-Bar GOLI FINISHER Ultimate Mega Wave + Dash Blitz
            if (this.state === 'ulti' && this.stateTimer === 28 && !this.hasDealtHit) {
                this.hasDealtHit = true;
                this.vx = this.facing * 15;
                crowdCheerTimer = 140; // Crowd goes wild on 3-Bar Ultimate!
                for (let w = 0; w < 3; w++) {
                    projectiles.push({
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
                screenShake = 14;
                spawnParticles(this.x + this.facing * 120, this.y - 168, '#fbbf24', 32);
            }

            // v0.7 Goli Wake-Up Tech Roll when recovering from Knockdown!
            if (this.state === 'knockdown' && this.stateTimer === 8 && (input.left || input.right)) {
                const rollDir = input.left ? -1 : 1;
                this.state = 'roll';
                this.stateTimer = 14;
                this.invulnTimer = 16;
                this.vx = rollDir * 11.5;
                sfx.play('dash');
                spawnFloatingText(this.x, this.y - 95, '🔄 গলি রোল! TECH ROLL!', '#38bdf8', 14);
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
                    this.state = this.y < GROUND_Y ? 'jump' : 'idle';
                    this.actionTick = 0;
                }
            }
        }

        if (this.takeoffSquashTimer > 0) this.takeoffSquashTimer--;
        if (this.state === 'block') {
            this.blockSnapTimer++;
        } else {
            this.blockSnapTimer = 0;
        }
        if (this.state === 'win' || ((typeof matchState !== 'undefined' && (matchState === 'ROUND_OVER' || matchState === 'MATCH_OVER')) && this.hp > 0 && this.state !== 'ko')) {
            this.victoryTimer++;
        }

        // Movement & High/Low Blocking when free
        this.isBlocking = false;
        const canMove = !['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'grab_slam', 'grabbed', 'heavy', 'special', 'dir_special', 'ulti', 'parry', 'roll', 'hit', 'knockdown', 'knockdown_arc', 'wakeup', 'prejump', 'landing', 'ko', 'win'].includes(this.state);

        if (canMove && matchState === 'FIGHT') {
            if (input.down && this.y >= GROUND_Y) {
                this.state = 'crouch';
                this.vx = 0;
                this.isBlocking = true;
            } else {
                if (input.left) {
                    this.vx = -this.char.speed;
                    if (this.y >= GROUND_Y) this.state = 'walk';
                    if (this.facing === 1) this.isBlocking = true;
                } else if (input.right) {
                    this.vx = this.char.speed;
                    if (this.y >= GROUND_Y) this.state = 'walk';
                    if (this.facing === -1) this.isBlocking = true;
                } else {
                    this.vx = 0;
                    if (this.y >= GROUND_Y) this.state = 'idle';
                }

                // Jump package: pre-jump crouch (3-4F) before takeoff
                if (input.up && this.y >= GROUND_Y && this.state !== 'prejump' && this.state !== 'landing') {
                    const w = this.getWeightConfig();
                    this.state = 'prejump';
                    this.prejumpTimer = w.preJumpF; // 3F nimble/mid, 4F heavy
                    this.actionTick = 0;
                    this.vx *= 0.3;
                }
            }
        } else if (!['dash', 'roll', 'dir_special'].includes(this.state)) {
            this.vx *= 0.82;
        }

        // Walk Foot-Lock & Cadence Stride Tracking
        if (this.state === 'walk') {
            this.strideDistance += Math.abs(this.vx) * 0.18;
            const isRetreating = (this.facing === 1 && input.left) || (this.facing === -1 && input.right);
            this.isBackWalk = isRetreating;
        }

        // Beribadh Embankment Gust + Kite-String Swoop Effect on Airborne Fighters
        if (hazardsEnabled && STAGES[selectedStageIndex].id === 'beribadh' && this.y < GROUND_Y) {
            const wind = Math.sin(bgTick * 0.015) * 0.45;
            this.x += wind;
        }

        // Apply Horizontal Velocity & Stage Walls
        this.x += this.vx;
        this.x = Math.max(55, Math.min(canvas.width - 55, this.x));

        // Apply Gravity, Grounding & Landing Recovery Package
        if (this.state === 'ko' || this.state === 'knockdown' || this.state === 'grab_slam') {
            this.y = GROUND_Y;
            this.vy = 0;
        } else if (this.state === 'knockdown_arc') {
            this.vy += GRAVITY;
            this.y += this.vy;
            this.x += this.vx;
            this.x = Math.max(55, Math.min(canvas.width - 55, this.x));
            if (this.y >= GROUND_Y) {
                this.y = GROUND_Y;
                this.vy = 0;
                this.vx = 0;
                this.state = 'knockdown';
                this.stateTimer = 24; // held prone on ground
                this.actionTick = 0;
                sfx.play('block');
                screenShake = 3;
                spawnParticles(this.x, GROUND_Y, '#cbd5e1', 12);
            }
        } else {
            const prevY = this.y;
            this.y += this.vy;
            if (this.y < GROUND_Y) {
                this.vy += GRAVITY;
            } else {
                const hitGroundFromAir = (prevY < GROUND_Y || ['jump', 'air_punch', 'air_kick'].includes(this.state));
                if (prevY < GROUND_Y && STAGES[selectedStageIndex].id === 'tsc') {
                    spawnParticles(this.x, GROUND_Y, '#38bdf8', 7);
                }
                this.y = GROUND_Y;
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
                        // Frame-1 horizontal dust burst along the ground line
                        for (let d = -1; d <= 1; d += 2) {
                            for (let k = 0; k < 6; k++) {
                                particles.push({
                                    x: this.x + d * (k * 4),
                                    y: GROUND_Y - 2,
                                    vx: d * (2.2 + Math.random() * 3.5),
                                    vy: -Math.random() * 1.5,
                                    size: 3 + Math.random() * 3,
                                    color: '#cbd5e1',
                                    alpha: 0.75,
                                    decay: 0.05
                                });
                            }
                        }
                        sfx.play('block');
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

        // Prevent players from overlapping each other horizontally
        if (!isBonusStage && this.state !== 'grab_slam' && this.state !== 'grabbed') {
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

        // Check Active Melee Hitbox & Binding Action Timings
        const isMeleeAttack = ['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'grab', 'heavy'].includes(this.state) ||
            (this.state === 'dir_special' && ['kader', 'bagh', 'jamuna', 'rupa', 'jashim', 'borobhai'].includes(this.char.id));

        if (isMeleeAttack && !this.hasDealtHit) {
            this.actionTick++;
            const w = this.getWeightConfig();
            let startupF = 4;
            let activeF = 3;

            if (this.state === 'punch' || this.state === 'air_punch') {
                startupF = 4 + w.startupMod; // 4F baseline (jab, 12-14F total)
                activeF = 3;
            } else if (this.state === 'kick' || this.state === 'air_kick') {
                startupF = 8 + w.startupMod; // 8F baseline (kick, 7-9F startup)
                activeF = 4;
            } else if (this.state === 'heavy' || this.state === 'launcher' || this.state === 'sweep') {
                startupF = 12 + w.startupMod; // 12F baseline (heavy, 11-13F startup)
                activeF = 5;
            } else if (this.state === 'grab') {
                startupF = 5; // 5F startup for grab
                activeF = 2;
            } else if (this.state === 'dir_special') {
                startupF = 6;
                activeF = 5;
            }

            const activeWindow = (this.actionTick >= startupF && this.actionTick < startupF + activeF);

            if (this.state === 'grab' && activeWindow) {
                // Grab Proximity Connection Check
                const dist = Math.abs(this.x - opponent.x);
                if (dist <= 85 && opponent.y >= GROUND_Y - 12 && opponent.invulnTimer <= 0 && opponent.state !== 'knockdown' && opponent.state !== 'ko' && opponent.state !== 'knockdown_arc') {
                    this.hasDealtHit = true;
                    this.state = 'grab_slam';
                    this.actionTick = 0;
                    this.stateTimer = 24;
                    opponent.state = 'grabbed';
                    opponent.actionTick = 0;
                    opponent.stateTimer = 24;
                    opponent.vx = 0;
                    opponent.vy = 0;
                    sfx.play('grab');
                    spawnFloatingText(this.x, this.y - 140, '🤼 GOLI GRAB SLAM!', '#fbbf24', 16);
                    return;
                } else {
                    this.grabWhiff = true;
                }
            } else if (activeWindow) {
                const hitBox = this.getAttackHitbox();
                if (hitBox) {
                    // Check Destructible Sadarghat Crates
                    stageCrates.forEach(crate => {
                        if (crate.hp > 0 && rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, crate.x - 28, crate.y - 55, 56, 55)) {
                            crate.hp -= 12;
                            this.hasDealtHit = true;
                            this.canCancel = true;
                            sfx.play('kick');
                            spawnParticles(crate.x, crate.y - 25, '#d97706', 14);
                            if (crate.hp <= 0) {
                                spawnFloatingText(crate.x, crate.y - 60, '📦 CRATE SMASHED! +15% JOSH', '#fbbf24', 13);
                                this.josh = Math.min(this.maxJosh, this.josh + 15);
                                if (this.playerNum === 1) addScore(350);
                            }
                        }
                    });

                    // Check Bonus Stage "Bangla Tesla" Easybike Target
                    if (isBonusStage && bonusTesla && bonusTesla.hp > 0) {
                        if (rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, bonusTesla.x - 95, bonusTesla.y - 118, 190, 118)) {
                            this.hasDealtHit = true;
                            this.canCancel = true;
                            const dmg = (this.state === 'punch' || this.state === 'air_punch') ? 10 : (this.state === 'dir_special' ? 22 : 16);
                            damageBonusBanglaTesla(dmg, this);
                            return;
                        }
                    }

                    // Check Opponent Collision
                    if (!isBonusStage && opponent.state !== 'knockdown' && opponent.state !== 'ko' && opponent.state !== 'knockdown_arc' && opponent.invulnTimer <= 0) {
                        const oppBox = opponent.getHurtbox();
                        if (rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, oppBox.x, oppBox.y, oppBox.w, oppBox.h)) {
                            this.hasDealtHit = true;
                            this.canCancel = true;

                            const scale = this.getComboScaling(this.comboCount);
                            let dealtDmg = 0;

                            if (this.state === 'launcher' || (this.state === 'dir_special' && (this.char.id === 'kader' || this.char.id === 'rupa'))) {
                                const base = this.state === 'dir_special' ? 16 : 11;
                                dealtDmg = Math.max(3, Math.round(base * this.getDamageMultiplier() * scale));
                                opponent.takeDamage(dealtDmg, this.facing, true, 'launch', this);
                                spawnFloatingText(opponent.x, opponent.y - 145, '🚀 শূন্যে ভাসানো! JUGGLE LAUNCH!', '#38bdf8', 16);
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
                                spawnFloatingText(this.x, this.y - 165, '3-HIT COMBO!', '#38bdf8', 16);
                            } else if (this.comboCount === 5) {
                                spawnFloatingText(this.x, this.y - 165, '5-HIT DHAKA FURY!', '#fbbf24', 18);
                            } else if (this.comboCount === 8) {
                                spawnFloatingText(this.x, this.y - 165, '8-HIT UNSTOPPABLE!', '#f43f5e', 20);
                            }
                            if (this.comboCount >= 2) crowdCheerTimer = 90;
                            if (this.playerNum === 1) addScore(dealtDmg * 25 + this.comboCount * 50);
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
        if (matchState !== 'FIGHT' && matchState !== 'ULTI_FREEZE') return;
        if (this.invulnTimer > 0) return;
        this.lastHitTime = performance.now();

        // 1. v0.7 Just-Frame FAKIRI PARRY Check!
        if (this.parryWindow > 0) {
            this.parryWindow = 0;
            this.state = 'idle';
            this.josh = Math.min(this.maxJosh, this.josh + 20);
            hitStopFrames = 10; // Dramatic slow-mo parry freeze
            sfx.play('parry');
            if (this.playerNum === 1) addScore(800);
            spawnParticles(this.x + this.facing * 24, this.y - 80, '#fde047', 26);
            spawnFloatingText(this.x, this.y - 140, '✨ ফকিরি প্যারি! FAKIRI PARRY! +20 JOSH', '#fde047', 18);
            if (attacker) {
                attacker.state = 'hit';
                attacker.stateTimer = 20;
            }
            return;
        }

        // 2. Baul Mystic Invulnerable Backstep Teleport check
        if (this.char.id === 'baul' && this.state === 'dash' && Math.sign(this.vx) !== this.facing) {
            spawnFloatingText(this.x, this.y - 120, '✨ মায়া! EVADED!', '#c084fc', 14);
            return;
        }

        // 3. High/Low/Overhead Guard Evaluation:
        // - 'low' attacks beat standing block (require 'crouch')
        // - 'overhead' jumping attacks beat crouching block (require standing block)
        // - 'knockdown' throws are unblockable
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
                hitStopFrames = Math.max(hitStopFrames, 6);
                addTrauma(0.45);
                sfx.play('special');
                spawnFloatingText(this.x, this.y - 145, '💥 GUARD CRUSH!', '#f43f5e', 18);
                return;
            }
            sfx.play('block');
            triggerHitConfirm(attacker, this, 'block', this.x + this.facing * 20, this.y - 75, attackerDir, 0);
            spawnFloatingText(this.x, this.y - 120, '🛡️ ঠেকাইছে! BLOCKED', '#38bdf8', 14);
            return;
        }

        // 4. Pahalwan Jashim Passive: Deshi Ghee Super-Armor absorbs 1 hit!
        if (this.armorActive) {
            this.armorActive = false;
            this.hp = Math.max(1, this.hp - Math.round(amount * 0.5));
            sfx.play('block');
            triggerHitConfirm(attacker, this, 'block', this.x, this.y - 80, attackerDir, 0);
            spawnFloatingText(this.x, this.y - 135, '💪 দেশি ঘি আর্মার! ARMOR!', '#fde047', 16);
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

        // Dual-Tier Hit Reactions (light flinch 10-12F, heavy stagger 16-20F) + Knockdown Arc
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
            this.vy = -13.2; // Pop high into the air for aerial follow-up!
        } else if (tier === 'special' || hitProperty === 'knockdown') {
            // Knockdown arc -> slam -> held prone -> wakeup
            this.state = 'knockdown_arc';
            this.stateTimer = 36;
            this.actionTick = 0;
            this.vx = attackerDir * (10.5 * w.knockbackScalar);
            this.vy = -6.5;
        } else if (tier === 'heavy') {
            // Heavy stagger: 16-20F by weight class (16F nimble, 18F mid, 20F heavy)
            this.state = 'hit';
            this.hitTier = 'heavy';
            this.stateTimer = w.heavyStaggerF;
            this.actionTick = 0;
            this.vx = attackerDir * (8.5 * w.knockbackScalar);
            this.vy = (this.y >= GROUND_Y) ? -3.0 : -4.5;
        } else if (tier === 'kick') {
            this.state = 'hit';
            this.hitTier = 'heavy';
            this.stateTimer = w.heavyStaggerF - 2;
            this.actionTick = 0;
            this.vx = attackerDir * (6.5 * w.knockbackScalar);
            this.vy = 0;
        } else {
            // Light flinch: 10-12F by weight class (10F nimble, 11F mid, 12F heavy)
            this.state = 'hit';
            this.hitTier = 'light';
            this.stateTimer = w.lightFlinchF;
            this.actionTick = 0;
            this.vx = attackerDir * (4.0 * w.knockbackScalar);
            this.vy = 0;
        }

        this.hp = Math.max(0, this.hp - amount);
        this.josh = Math.min(this.maxJosh, this.josh + 9);

        // Passive: Game BABA "Overclocked Reflex" (+4 Josh on Air/Special Hit)
        if (attacker && attacker.char && attacker.char.id === 'game_baba' && (isSpecialProj || ['special', 'dir_special', 'air_punch', 'air_kick'].includes(attacker.state))) {
            attacker.josh = Math.min(attacker.maxJosh, attacker.josh + 4);
        }

        // Item 5: Unified Hit-Confirm event!
        triggerHitConfirm(attacker, this, tier, this.x, this.y - 75, attackerDir, (this.vy < 0 ? -0.4 : 0));
        if (isCounterHit) {
            hitStopFrames = Math.min(8, hitStopFrames + 2);
            addTrauma(0.35);
            spawnFloatingText(this.x, this.y - 150, '⚡ COUNTER HIT!', '#fbbf24', 17);
        }

        if (tier === 'heavy' || tier === 'special' || tier === 'ko') crowdCheerTimer = 75;

        const callouts = ['ধুম! DHISHUM!', 'ঠাস! THASH!', 'কড়া হিট! KORA!', 'সাবাশ! SABASH!', 'একবারে কুপোকাত!'];
        const text = callouts[Math.floor(Math.random() * callouts.length)];
        spawnFloatingText(this.x, this.y - 125, text, (tier === 'heavy' || tier === 'special' || tier === 'ko') ? '#f43f5e' : '#fbbf24', (tier === 'heavy' || tier === 'special') ? 18 : 15);

        if (this.hp <= 0) {
            sfx.play('ko');
            triggerRoundEnd();
        }
    }

    /********************************************************************
     * 14-JOINTED CEL-SHADED COMIC/VECTOR FIGHTER RENDERER (v0.7)
     ********************************************************************/
    draw(ctx) {
        // 1. Silhouette Afterimages (Dash / Roll / Ulti / Directional Special)
        this.afterimages.forEach(ghost => {
            ctx.save();
            ctx.globalAlpha = ghost.alpha * 0.4;
            ctx.translate(ghost.x, ghost.y);
            ctx.scale(ghost.facing, 1);
            ctx.fillStyle = ghost.color;
            ctx.beginPath();
            ctx.moveTo(-18, 0);
            ctx.lineTo(-24, -95);
            ctx.lineTo(0, -124);
            ctx.lineTo(24, -95);
            ctx.lineTo(18, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        });

        ctx.save();

        // 2. Dynamic Ground Shadow
        const isKnockdown = (this.state === 'ko' || this.state === 'knockdown');
        const shadowScale = isKnockdown ? 1.4 : Math.max(0.38, 1 - (GROUND_Y - this.y) / 260);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.ellipse(this.x, GROUND_Y + 4, (isKnockdown ? 125 : 90 * shadowScale), (isKnockdown ? 28 : 24 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();

        const drawY = isKnockdown ? GROUND_Y : this.y;
        let jitterX = 0;
        let jitterY = 0;
        if (hitStopFrames > 0 && (this.state === 'hit' || this.state === 'knockdown')) {
            jitterX = (Math.random() - 0.5) * 6; // Item 6: visual-only jitter during hit-stop (±3px)
            jitterY = (Math.random() - 0.5) * 4;
        }
        ctx.translate(this.x + jitterX, drawY + jitterY);
        ctx.scale(this.facing, 1);

        // 3. Auras (Kader Rage, 3-Bar Josh Aura, or Golden Fakiri Parry Shield)
        if (this.isRageActive() && this.state !== 'ko') {
            ctx.save();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 4;
            ctx.globalAlpha = 0.55 + Math.sin(this.animTick * 0.3) * 0.25;
            ctx.beginPath();
            ctx.arc(0, -158, 144 + Math.sin(this.animTick * 0.25) * 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        if (this.josh >= 33 && this.state !== 'ko') {
            ctx.save();
            ctx.strokeStyle = this.josh >= 100 ? '#fde047' : this.char.projColor;
            ctx.lineWidth = this.josh >= 100 ? 3.5 : 2;
            ctx.globalAlpha = 0.28 + Math.sin(this.animTick * 0.2) * 0.15;
            ctx.beginPath();
            ctx.arc(0, -154, 125 + Math.sin(this.animTick * 0.15) * 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }


        // ---- VOIDLESS SPRITE BLIT (If certified sprite sheet is loaded) ----
        const charId = this.char.id;
        const spriteEntry = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY[charId] : null;
        if (spriteEntry && spriteEntry.loaded && spriteEntry.image && spriteEntry.manifest) {
            let frameKey = 'idle';
            const isAir = (this.y < GROUND_Y - 2);
            
            // Determine frameKey
            if (this.state === 'win' || (typeof matchState !== 'undefined' && (matchState === 'VICTORY' || matchState === 'MATCH_OVER' || matchState === 'ROUND_OVER') && (this.hp > 0 && this.state !== 'ko'))) {
                // Victory sequence: settle (0-15F) -> flourish (16-45F) -> held pose (46F+)
                frameKey = (this.victoryTimer < 15) ? 'idle' : 'victory';
            } else if (this.state === 'ko' || this.state === 'knockdown' || this.state === 'knockdown_arc') {
                frameKey = 'knockdown';
            } else if (this.state === 'wakeup' || this.state === 'prejump' || this.state === 'landing') {
                frameKey = 'idle';
            } else if (this.state === 'grab_slam') {
                frameKey = 'heavy';
            } else if (this.state === 'grabbed') {
                frameKey = 'hit';
            } else if (this.state === 'hit') {
                frameKey = 'hit';
            } else if (this.state === 'special' || this.state === 'dir_special' || this.state === 'launcher' || this.state === 'ulti') {
                frameKey = 'special';
            } else if (this.state === 'grab' || this.state === 'heavy') {
                frameKey = 'heavy';
            } else if (this.state === 'kick' || this.state === 'air_kick' || this.state === 'sweep') {
                frameKey = 'kick';
            } else if (this.state === 'punch' || this.state === 'air_punch') {
                frameKey = 'jab';
            } else if (this.state === 'crouch' || this.state === 'parry' || this.state === 'block') {
                frameKey = 'block';
            } else if (isAir || this.state === 'jump') {
                frameKey = 'jump';
            } else if (this.state === 'walk' || this.state === 'dash' || this.state === 'roll') {
                frameKey = 'walk';
            } else {
                frameKey = 'idle';
            }

            const fMeta = spriteEntry.manifest.frames[frameKey] || spriteEntry.manifest.frames['idle'];
            if (fMeta) {
                ctx.save();

                // ---- Phase 5B Timing & Procedural Motion Transforms ----
                let squashX = 1.0;
                let squashY = 1.0;
                if (this.takeoffSquashTimer > 0) {
                    squashY = 1.15;
                    squashX = 0.88;
                } else if (this.state === 'prejump') {
                    squashY = 0.88;
                    squashX = 1.10;
                } else if (this.state === 'landing') {
                    if (this.isHardLanding) {
                        squashY = 0.85;
                        squashX = 1.15;
                    } else {
                        squashY = 0.92;
                        squashX = 1.08;
                    }
                }

                let recoilX = 0;
                let recoilRot = 0;
                const isAttacking = (this.state === 'punch' || this.state === 'kick' || this.state === 'heavy' || this.state === 'special' || this.state === 'grab');
                if (isAttacking && this.actionTick < (this.startupF || 4)) {
                    const recProgress = this.actionTick / Math.max(1, this.startupF || 4);
                    const recCurve = Math.sin(recProgress * Math.PI);
                    recoilX = -recCurve * 6;
                    recoilRot = -recCurve * 0.035;
                }

                let breathY = 0;
                if (frameKey === 'idle' && !isAir && this.state !== 'prejump' && this.state !== 'landing') {
                    const breathCycle = (this.animTick % 38);
                    if (breathCycle < 7) {
                        breathY = (breathCycle / 7) * -2.8;
                    } else if (breathCycle < 11) {
                        breathY = -2.8;
                    } else if (breathCycle < 30) {
                        breathY = -2.8 * (1 - (breathCycle - 11) / 19);
                    } else {
                        breathY = 0;
                    }
                }

                let hitOffsetX = 0;
                let hitOffsetY = 0;
                let hitRot = 0;
                if (this.state === 'hit') {
                    if (this.hitTier === 'heavy') {
                        const prog = Math.min(1, this.actionTick / Math.max(1, this.heavyStaggerF || 18));
                        const curve = Math.sin(prog * Math.PI);
                        hitOffsetX = -curve * 10;
                        hitOffsetY = curve * 4;
                        hitRot = -curve * 0.07;
                    } else {
                        const prog = Math.min(1, this.actionTick / Math.max(1, this.lightFlinchF || 11));
                        const curve = Math.sin(prog * Math.PI);
                        hitOffsetX = -curve * 4;
                        hitRot = -curve * 0.025;
                    }
                }

                let blockSnapX = 0;
                if (this.state === 'block' && this.blockSnapTimer <= 2) {
                    blockSnapX = (2 - this.blockSnapTimer) * -2.5;
                }

                let walkBobY = 0;
                let walkTilt = 0;
                if (this.state === 'walk') {
                    walkBobY = Math.abs(Math.sin(this.strideDistance * 2)) * 3;
                    walkTilt = Math.sin(this.strideDistance * 2) * (this.isBackWalk ? -0.025 : 0.025);
                }

                let grabRot = 0;
                if (this.state === 'grabbed') {
                    if (this.actionTick >= 8 && this.actionTick < 16) {
                        const gt = (this.actionTick - 8) / 8;
                        grabRot = gt * Math.PI;
                    } else if (this.actionTick >= 16) {
                        grabRot = -Math.PI / 2;
                    }
                }

                ctx.translate(recoilX + hitOffsetX + blockSnapX, breathY + hitOffsetY - walkBobY);
                ctx.rotate(recoilRot + hitRot + walkTilt + grabRot);
                ctx.scale(squashX, squashY);
                
                // DEFECT NOTE #11 (D1): Fighter scale derives strictly from height-constrained stage dimension (drawn height = physics height = 300, 55.5% of 540 stage height)
                const BASE_PHYSICS_HEIGHT = this.height || 300;
                let renderScale = BASE_PHYSICS_HEIGHT / 395;
                const isSpecialActive = (this.state === 'special' || this.state === 'dir_special' || this.state === 'launcher');
                const isUltiActive = (this.state === 'ulti');

                if (isUltiActive) {
                    renderScale = (BASE_PHYSICS_HEIGHT / 395) * 1.25;
                    // Fast radial impact aura for Ulti (avoids per-frame ctx.filter/shadowBlur)
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const ug = ctx.createRadialGradient(0, -140 * renderScale, 12, 0, -140 * renderScale, 170 * renderScale);
                    ug.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
                    ug.addColorStop(0.6, 'rgba(245, 158, 11, 0.18)');
                    ug.addColorStop(1, 'rgba(245, 158, 11, 0)');
                    ctx.fillStyle = ug;
                    ctx.beginPath();
                    ctx.arc(0, -140 * renderScale, 170 * renderScale, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    if (typeof screenShake !== 'undefined' && screenShake < 12) screenShake = 14;
                } else if (isSpecialActive) {
                    renderScale = (BASE_PHYSICS_HEIGHT / 395) * 1.12;
                    // Fast radial aura for Special
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const sg = ctx.createRadialGradient(0, -140 * renderScale, 10, 0, -140 * renderScale, 140 * renderScale);
                    sg.addColorStop(0, 'rgba(0, 240, 255, 0.35)');
                    sg.addColorStop(1, 'rgba(0, 240, 255, 0)');
                    ctx.fillStyle = sg;
                    ctx.beginPath();
                    ctx.arc(0, -140 * renderScale, 140 * renderScale, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    if (typeof screenShake !== 'undefined' && screenShake < 6) screenShake = 8;
                }
                const doHitFlash = (this.hitFlashFrames > 0) || (this.state === 'hit' && (this.stateTimer % 2 === 0));
                if (this.hitFlashFrames > 0) this.hitFlashFrames--;

                // Knockdown grounding across all fighters.
                // Upright frames align at pivot row 480 (feet on the curb).
                // In knockdown/ko, the body lies horizontally; each character's lowest non-transparent
                // pixel row in their 512x512 frame is mapped below so the downed body lies directly ON the ground strip.
                const KNOCKDOWN_BODY_BOTTOM = {
                    kader: 454,
                    haji: 472, // authentic bottom row after removing navy background plate
                    bagh: 426,
                    jamuna: 441,
                    baul: 511,
                    rupa: 433,
                    aparajita: 413,
                    borobhai: 444,
                    phatakeshto: 400,
                    shesh_alam: 425,
                    escobar: 438
                };
                const isKnockdown = (this.state === 'ko' || this.state === 'knockdown' || frameKey === 'knockdown');
                const pivotX = 256 * renderScale;
                const pivotY = isKnockdown
                    ? ((KNOCKDOWN_BODY_BOTTOM[charId] || 450) * renderScale - 4)
                    : (480 * renderScale);

                let drawW = fMeta.w;
                // Clip out baked-in dark rectangular placeholder smear panels from Chunnu special
                if (charId === 'kader' && frameKey === 'special') {
                    drawW = 344;
                }

                ctx.drawImage(
                    spriteEntry.image,
                    fMeta.x, fMeta.y, drawW, fMeta.h,
                    -pivotX, -pivotY,
                    drawW * renderScale, 512 * renderScale
                );
                if (doHitFlash) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = 0.55;
                    ctx.drawImage(
                        spriteEntry.image,
                        fMeta.x, fMeta.y, drawW, fMeta.h,
                        -pivotX, -pivotY,
                        drawW * renderScale, 512 * renderScale
                    );
                    ctx.restore();
                }
                ctx.restore();

                // RESTORE the single outer ctx.save() from line 4225
                ctx.restore();

                // Player Indicator Tag above head (only in actual combat matches)
                if (typeof matchState !== 'undefined' && (matchState === 'FIGHT' || matchState === 'ROUND_OVER' || matchState === 'VICTORY')) {
                    ctx.save();
                    ctx.font = 'bold 11px Rajdhani';
                    ctx.textAlign = 'center';
                    const tagY = (this.state === 'ko' || this.state === 'knockdown') ? (GROUND_Y - 60) : (this.y - this.height - 18);
                    ctx.fillStyle = this.playerNum === 1 ? '#f42a41' : '#06b6d4';
                    const p1Badge = this.isRageActive() ? '🔥 P1 (RAGE!)' : '▼ P1';
                    const p2Badge = (typeof gameMode !== 'undefined' && gameMode === '2P') ? '▼ P2' : '▼ CPU';
                    ctx.fillText(this.playerNum === 1 ? p1Badge : p2Badge, this.x, tagY);
                    ctx.restore();
                }
                return;
            }
        }
        // ---- END VOIDLESS SPRITE BLIT (Falls through to procedural vector rig if not loaded) ----

        ctx.scale(1.0, 1.0);
        // Knockdown / KO / Tech Roll Transformations
        if (this.state === 'ko' || this.state === 'knockdown') {
            ctx.translate(0, 0); // v1.1.8: Downed fighter grounded directly on the ground strip
            ctx.rotate(-Math.PI / 2);
        } else if (this.state === 'roll') {
            ctx.translate(0, -45);
            ctx.rotate(this.animTick * 0.55);
            ctx.translate(0, 45);
        }

        const isCrouch = this.state === 'crouch' || this.state === 'sweep';
        const breathe = Math.sin(this.animTick * 0.12) * 2.5;
        const stride = (this.state === 'walk' || this.state === 'dash') ? Math.sin(this.animTick * 0.34) * 18 : 0;
        const crouchY = isCrouch ? 30 : 0;
        const isHitFlash = this.state === 'hit' && this.stateTimer % 2 === 0;

        // v0.9 Anatomical Proportions per Archetype (Dedicated Feminine & Acrobat Silhouettes!)
        const bt = this.char.bodyType;
        const isFem = this.char.gender === 'F';
        const shoulderW = bt === 'colossus' ? 28 : (bt === 'stout' || bt === 'boss' ? 25 : (bt === 'prowler' ? 24 : (isFem ? 17 : 20)));
        const waistW = bt === 'stout' ? 26 : (bt === 'colossus' || bt === 'boss' ? 20 : (isFem ? 10.5 : 14));
        const hipW = isFem ? 17.5 : waistW;
        const limbThick = bt === 'colossus' ? 14 : (bt === 'stout' || bt === 'boss' ? 12 : (isFem ? 8.5 : 11));
        const isClawChar = this.char.id === 'bagh';

        const hipY = -56 + crouchY + breathe * 0.5;
        const shoulderY = -102 + crouchY + breathe;
        const headY = shoulderY - 19;

        // ---- LAYER 1: FLOWING SECONDARY CLOTH, HAIR BRAIDS & TAIL PHYSICS (BEHIND BODY) ----
        ctx.save();
        const wave1 = Math.sin(this.animTick * 0.18 - this.vx * 0.2) * 10;
        const wave2 = Math.cos(this.animTick * 0.15) * 8;
        if (this.char.id === 'bagh') {
            // Sundarbans Bagh Segmented Whipping Tiger Tail
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 11;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-12, hipY + 4);
            ctx.quadraticCurveTo(-38, hipY - 12 + wave1, -52, hipY - 32 + wave2);
            ctx.stroke();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 7;
            ctx.stroke();
        } else if (isFem) {
            // 1A. Flowing Multi-Segment Hair (Braided Beni or Wavy Folk/Jatra Locks) for all 4 Heroines!
            ctx.strokeStyle = '#0f172a';
            ctx.lineCap = 'round';
            ctx.lineWidth = this.char.id === 'baul' || this.char.id === 'aparajita' ? 12 : 7;
            ctx.beginPath();
            ctx.moveTo(-8, headY + 2);
            ctx.quadraticCurveTo(-28, headY + 22 + wave1 * 0.7, -42, headY + 48 + wave2);
            ctx.stroke();
            // Decorative Tassel (Paranda / Ribbon) at the tip of the braid
            ctx.fillStyle = this.char.goldColor;
            ctx.beginPath();
            ctx.arc(-42, headY + 48 + wave2, 4.5, 0, Math.PI * 2);
            ctx.fill();

            // 1B. Fluttering Sharee Anchol / Orna / Manipuri Sash Drape
            ctx.fillStyle = this.char.bottomColor;
            ctx.strokeStyle = this.char.goldColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-6, shoulderY + 4);
            ctx.quadraticCurveTo(-36, shoulderY + 16 + wave1, -56, shoulderY + 40 + wave2);
            ctx.lineTo(-36, shoulderY + 54 + wave1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (this.char.id === 'kader') {
            // Kader Mama Whipping Checkered Red Gamcha Tail
            ctx.fillStyle = '#f42a41';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-10, headY - 10);
            ctx.quadraticCurveTo(-34, headY - 4 + wave1, -46, headY + 12 + wave2);
            ctx.lineTo(-34, headY + 18 + wave1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();

        // ---- LAYER 2: SHADED BACK ARM & BACK LEG (3D FIGHTING DEPTH) ----
        const backLegKneeX = -10 - stride * 0.4;
        const backLegKneeY = hipY + 26 - crouchY * 0.3;
        const backFootX = -16 - stride * 0.85;
        const backFootY = -4;
        drawArticulatedLimb(
            ctx,
            -8, hipY,
            backLegKneeX, backLegKneeY,
            backFootX, backFootY,
            limbThick + 2, limbThick,
            this.char.bottomColor, this.char.skinShadow, '#1e293b',
            false, true
        );

        // Back Guard/Support Arm
        const backElbowX = -14;
        const backElbowY = shoulderY + 20;
        const backHandX = this.state === 'idle' ? 16 : -4;
        const backHandY = shoulderY + 12 + breathe;
        drawArticulatedLimb(
            ctx,
            -10, shoulderY + 6,
            backElbowX, backElbowY,
            backHandX, backHandY,
            limbThick, limbThick - 1,
            this.char.skinShadow, this.char.skinShadow, this.char.accentColor,
            isClawChar, false
        );

        // ---- LAYER 3: SCULPTED CEL-SHADED TORSO & CULTURAL GARMENTS ----
        ctx.save();
        const torsoTilt = (['punch', 'kick', 'dash', 'dir_special'].includes(this.state)) ? 0.14 : (this.state === 'hit' ? -0.18 : 0);
        ctx.translate(0, hipY);
        ctx.rotate(torsoTilt);
        ctx.translate(0, -hipY);

        // Pelvis / Lungi / Salwar / Sharee / Dhoti Wrap
        ctx.fillStyle = isHitFlash ? '#ffffff' : this.char.bottomColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-hipW, hipY - 8, hipW * 2, 24, isFem ? 11 : 8);
        ctx.fill();
        ctx.stroke();

        // Sculpted Torso Polygon (Hourglass Kameez/Sharee Silhouette for Heroines vs Masculine V-Taper/Barrel)
        ctx.fillStyle = isHitFlash ? '#ffffff' : this.char.topColor;
        ctx.beginPath();
        if (isFem) {
            const waistY = (shoulderY + hipY) * 0.54;
            ctx.moveTo(-hipW, hipY + 2);
            ctx.quadraticCurveTo(-waistW, waistY, -shoulderW, shoulderY + 5);
            ctx.quadraticCurveTo(0, shoulderY - 3, shoulderW, shoulderY + 5);
            ctx.quadraticCurveTo(waistW + 3, waistY - 4, hipW, hipY + 2);
            ctx.closePath();
        } else {
            ctx.moveTo(-waistW, hipY);
            ctx.lineTo(-shoulderW, shoulderY + 4);
            ctx.quadraticCurveTo(0, shoulderY - 4, shoulderW, shoulderY + 4);
            ctx.lineTo(waistW, hipY);
            ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();

        // Cel-Shaded Chest & Muscle/Garment Details
        if (this.char.id === 'kader') {
            // Red Gamcha Cross-Scarf & Lungi Checkered Belt
            ctx.fillStyle = '#f42a41';
            ctx.beginPath();
            ctx.moveTo(-shoulderW + 4, shoulderY + 4);
            ctx.lineTo(8, shoulderY + 24);
            ctx.lineTo(16, shoulderY + 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-waistW, hipY - 4, waistW * 2, 5);
        } else if (this.char.id === 'haji') {
            // Master Chef Crimson Apron + Golden Spice Buttons
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(-waistW + 2, shoulderY + 18, (waistW - 2) * 2, 30);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(6, shoulderY + 12, 3, 0, Math.PI * 2);
            ctx.arc(6, shoulderY + 24, 3, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.char.id === 'bagh') {
            // Royal Bengal Tiger Stripes on Torso
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-shoulderW + 3, shoulderY + 10, 14, 4);
            ctx.fillRect(6, shoulderY + 16, 15, 4);
            ctx.fillRect(-12, shoulderY + 24, 12, 4);
        } else if (isFem) {
            // Diagonal Sharee / Orna Drape with Golden Zari Border & Waist Kamarbandh
            ctx.fillStyle = this.char.bottomColor;
            ctx.strokeStyle = this.char.goldColor;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-shoulderW + 3, shoulderY + 4);
            ctx.lineTo(hipW - 2, hipY - 3);
            ctx.lineTo(hipW - 11, hipY + 1);
            ctx.lineTo(-shoulderW, shoulderY + 15);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Golden Necklace & Waist Kamarbandh Chain
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(2, shoulderY + 5, 9, 0.1, Math.PI - 0.1);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.fillRect(-hipW + 2, hipY - 5, (hipW - 2) * 2, 3.5);
        } else if (this.char.id === 'jashim') {
            // Sculpted Pectoral Lines + Jobbarer Boli Championship Gold Belt
            ctx.strokeStyle = this.char.skinShadow;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-12, shoulderY + 18);
            ctx.lineTo(2, shoulderY + 18);
            ctx.lineTo(6, shoulderY + 8);
            ctx.stroke();
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-waistW - 1, hipY - 9, (waistW + 1) * 2, 11);
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(4, hipY - 3.5, 5, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.char.id === 'baul') {
            // Baul Patchwork Vest & Rudraksha/Bead Mala
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(2, shoulderY + 6, 12, 0, Math.PI);
            ctx.stroke();
        } else if (this.char.id === 'borobhai') {
            // Syndicate Don "Boro Bhai": White Panjabi Collar, Gold-Trimmed Waistcoat & Heavy 24K Gold Chains!
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(-5, shoulderY + 2, 12, 34);
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(2, shoulderY + 8, 13, 0.1, Math.PI - 0.1);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(2, shoulderY + 13, 16, 0.15, Math.PI - 0.15);
            ctx.stroke();
            // Gold pocket square
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(7, shoulderY + 14, 7, 5);
        }
        ctx.restore();

        // ---- LAYER 4: FRONT LEG (HIGH KICK, LOW SWEEP, AIR KICK, OR STANCE) ----
        let frontKneeX = 10 + stride * 0.45;
        let frontKneeY = hipY + 26 - crouchY * 0.3;
        let frontFootX = 14 + stride * 0.9;
        let frontFootY = -4;

        if (this.state === 'kick' || (this.state === 'dir_special' && (this.char.id === 'jamuna' || this.char.id === 'rupa'))) {
            frontKneeX = 28;
            frontKneeY = hipY - 6;
            frontFootX = 76;
            frontFootY = hipY - 22;
        } else if (this.state === 'air_kick') {
            frontKneeX = 26;
            frontKneeY = hipY + 8;
            frontFootX = 72;
            frontFootY = hipY + 22;
        } else if (this.state === 'sweep') {
            frontKneeX = 32;
            frontKneeY = -16;
            frontFootX = 78;
            frontFootY = -8;
        }

        drawArticulatedLimb(
            ctx,
            6, hipY,
            frontKneeX, frontKneeY,
            frontFootX, frontFootY,
            limbThick + 3, limbThick + 1,
            this.char.bottomColor, this.char.skinColor, '#fbbf24',
            false, true
        );

        // ---- LAYER 5: EXPRESSIVE HEAD, FACE & HEADGEAR ----
        ctx.save();
        ctx.translate(2, headY);

        // Neck
        ctx.fillStyle = this.char.skinShadow;
        ctx.fillRect(isFem ? -4.5 : -6, 8, isFem ? 9 : 12, 12);

        // Sculpted Head & Jawline (Softer tapered chin for Heroines vs broad jaw for Male fighters)
        ctx.fillStyle = isHitFlash ? '#ffffff' : this.char.skinColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        if (isFem) {
            ctx.moveTo(-15.5, -4);
            ctx.quadraticCurveTo(-16, -18, 0, -18);
            ctx.quadraticCurveTo(16, -18, 15.5, -4);
            ctx.quadraticCurveTo(14, 14, 2, 16.5);
            ctx.quadraticCurveTo(-13, 14, -15.5, -4);
        } else {
            ctx.arc(0, 0, 17.5, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();

        // Dynamic Facial Expressions (Idle/Attack Fierce vs Hit Shock vs KO X-Eyes)
        if (this.state === 'ko' || this.state === 'knockdown') {
            // X Eyes on K.O.
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(4, -5); ctx.lineTo(11, 2);
            ctx.moveTo(11, -5); ctx.lineTo(4, 2);
            ctx.stroke();
        } else if (this.state === 'hit') {
            // Wide Shocked Eye + Flying Sweat Drop
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(8, -2, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(9, -2, 2, 0, Math.PI * 2);
            ctx.fill();
            // Open Pain Mouth
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(4, 6, 8, 5);
        } else {
            // Fierce Fighting Eye (Glows when 3-Bar Ultimate is ready!)
            ctx.fillStyle = this.josh >= 100 ? '#fde047' : '#ffffff';
            ctx.fillRect(4, -5, 8, 4.5);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(8, -5, 4, 4.5);
            // Eyebrow + Feminine Winged Eyelash, Bindi, Nose-Pin & Jhumka Earring
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.3;
            ctx.beginPath();
            if (isFem) {
                ctx.moveTo(2, -7);
                ctx.quadraticCurveTo(8, -11, 13, -6);
                // Winged Eyelash
                ctx.moveTo(4, -5);
                ctx.lineTo(0, -8);
            } else {
                ctx.moveTo(2, -8);
                ctx.lineTo(13, -5);
            }
            ctx.stroke();

            if (isFem) {
                // Red Tip (Bindi) on forehead
                ctx.fillStyle = '#f42a41';
                ctx.beginPath();
                ctx.arc(12, -8, 2.2, 0, Math.PI * 2);
                ctx.fill();
                // Golden Nose-Pin (Nath)
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(11, 1, 1.6, 0, Math.PI * 2);
                ctx.fill();
                // Golden Jhumka Earring with dangling pearl
                ctx.fillStyle = '#fbbf24';
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(-5, 4, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Rose/Crimson Lip
                if (!['punch', 'kick', 'launcher', 'sweep', 'special', 'dir_special', 'ulti'].includes(this.state)) {
                    ctx.fillStyle = '#e11d48';
                    ctx.fillRect(5, 7, 6, 2.5);
                }
            }

            // Gritted Teeth on Attack
            if (['punch', 'kick', 'launcher', 'sweep', 'special', 'dir_special', 'ulti'].includes(this.state)) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(3, 6, 9, 4);
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(3, 6, 9, 4);
            }
        }

        // Character Headgear & Hair Details
        if (this.char.id === 'kader') {
            ctx.fillStyle = '#f42a41';
            ctx.fillRect(-17, -14, 34, 8);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-11, -14, 5, 8);
            ctx.fillRect(3, -14, 5, 8);
        } else if (this.char.id === 'haji') {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, -10, 17, Math.PI, 0);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.arc(2, 5, 13, 0, Math.PI);
            ctx.fill();
        } else if (this.char.id === 'bagh') {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-17, -14, 34, 7);
            ctx.beginPath();
            ctx.arc(-8, -16, 6, 0, Math.PI * 2);
            ctx.arc(8, -16, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else if (this.char.id === 'jamuna') {
            // Sleek feminine hair crown + Cyan headband
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, -6, 16.5, Math.PI * 0.82, Math.PI * 1.96);
            ctx.fill();
            ctx.fillStyle = '#06b6d4';
            ctx.fillRect(-14, -15, 28, 4.5);
        } else if (this.char.id === 'jashim') {
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(-17, -14, 34, 7);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(2, 4, 13, 4);
        } else if (this.char.id === 'baul') {
            // Wavy folk hair + Marigold (Genda Phool) garland crown
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, -6, 16.5, Math.PI * 0.82, Math.PI * 1.98);
            ctx.fill();
            [-10, -4, 2, 8].forEach((mx, idx) => {
                ctx.fillStyle = idx % 2 === 0 ? '#f97316' : '#facc15';
                ctx.beginPath();
                ctx.arc(mx, -14, 3.8, 0, Math.PI * 2);
                ctx.fill();
            });
        } else if (this.char.id === 'rupa') {
            // Rupa Bibi: High Ninja Bun + Sylheti Emerald & Magenta Woven Headband
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-8, -21, 8, 0, Math.PI * 2);
            ctx.arc(-2, -6, 16.5, Math.PI * 0.82, Math.PI * 1.96);
            ctx.fill();
            ctx.fillStyle = '#10b981';
            ctx.fillRect(-15, -15, 30, 5.5);
            ctx.fillStyle = '#db2777';
            ctx.fillRect(-15, -12, 30, 2.2);
        } else if (this.char.id === 'aparajita') {
            // Aparajita: Royal Sonargaon Golden Mukut Crown
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, -6, 16.5, Math.PI * 0.82, Math.PI * 1.96);
            ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-14, -12);
            ctx.lineTo(-10, -23);
            ctx.lineTo(-3, -15);
            ctx.lineTo(2, -26);
            ctx.lineTo(7, -15);
            ctx.lineTo(13, -22);
            ctx.lineTo(14, -12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (this.char.id === 'borobhai') {
            // Syndicate Don Boro Bhai: Slick Back Boss Hair, Gold Aviator Sunglasses & Gold Toothpick
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, -6, 18, Math.PI * 0.9, Math.PI * 2.05);
            ctx.fill();
            // Dark Aviator Shades
            ctx.fillStyle = '#020617';
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.fillRect(1, -8, 14, 7);
            ctx.strokeRect(1, -8, 14, 7);
            // Gold Toothpick sticking out of smirk
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(8, 6);
            ctx.lineTo(20, 9);
            ctx.stroke();
        }
        ctx.restore();

        // ---- LAYER 6: FRONT ARTICULATED ARM & MOTION SMEAR SLASH ARCS ----
        let frontElbowX = 6;
        let frontElbowY = shoulderY + 24;
        let frontHandX = 28;
        let frontHandY = shoulderY + 12 + breathe;

        if (this.isBlocking || this.state === 'parry') {
            frontElbowX = 14;
            frontElbowY = shoulderY + 18;
            frontHandX = 22;
            frontHandY = shoulderY - 6;
        } else if (['punch', 'air_punch', 'grab', 'special', 'ulti'].includes(this.state)) {
            frontElbowX = 32;
            frontElbowY = shoulderY + 8;
            frontHandX = 68;
            frontHandY = this.state === 'air_punch' ? shoulderY + 24 : shoulderY + 6;
        } else if (this.state === 'launcher' || (this.state === 'dir_special' && this.char.id === 'kader')) {
            // Skyward Uppercut Launcher Pose!
            frontElbowX = 24;
            frontElbowY = shoulderY - 8;
            frontHandX = 42;
            frontHandY = shoulderY - 48;
        } else if (this.state === 'dir_special') {
            frontElbowX = 30;
            frontElbowY = shoulderY + 10;
            frontHandX = 64;
            frontHandY = shoulderY + 14;
        }

        drawArticulatedLimb(
            ctx,
            4, shoulderY + 8,
            frontElbowX, frontElbowY,
            frontHandX, frontHandY,
            limbThick + 1, limbThick,
            this.char.skinColor, this.char.skinColor,
            (this.state === 'special' || this.state === 'ulti') ? this.char.projColor : this.char.accentColor,
            isClawChar, false
        );

        // Reshmi Churi (Glass Bangles) on Wrist for all 4 Heroines!
        if (isFem) {
            ctx.save();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc((frontElbowX + frontHandX) * 0.5, (frontElbowY + frontHandY) * 0.5, 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // ---- v1.0 DESHI SIGNATURE WEAPONS: drawn in hand, swung on heavy / weapon attacks ----
        {
            const wKey = this.char.weapon || 'crank';
            const swinging = ['kick', 'air_kick', 'launcher', 'sweep', 'special', 'dir_special', 'ulti', 'grab'].includes(this.state);
            const swingA = swinging ? Math.sin(Math.max(0, this.stateTimer) * 0.55) * 0.9 - 0.4 : Math.sin(this.animTick * 0.1) * 0.08;
            const hx = frontHandX, hy = frontHandY;
            ctx.save();
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            if (wKey === 'crank') {
                // Kader Mama: iron rickshaw crank & chain whip
                ctx.save(); ctx.translate(hx, hy); ctx.rotate(swingA);
                ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, -4); ctx.stroke();
                ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, -4); ctx.stroke();
                ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(20, -6, 7, 0, Math.PI * 2); ctx.stroke();
                ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(24, -8);
                ctx.quadraticCurveTo(38, swinging ? -16 : 4, 48, swinging ? -4 : 14); ctx.stroke();
                ctx.restore();
            } else if (wKey === 'khunti') {
                // Biriyani Ustad: degchi-lid shield on back arm + cast-iron khunti spatula
                ctx.save(); ctx.translate(backHandX, backHandY);
                ctx.fillStyle = '#78716c'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
                ctx.save(); ctx.translate(hx, hy); ctx.rotate(swingA);
                ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, -3); ctx.stroke();
                ctx.strokeStyle = '#44403c'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, -3); ctx.stroke();
                ctx.fillStyle = '#292524'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.roundRect(14, -11, 13, 17, 3); ctx.fill(); ctx.stroke(); ctx.restore();
            } else if (wKey === 'claws') {
                // Sundarbans Bagh: twin baagh-nakh claws on both fists
                [[hx, hy], [backHandX, backHandY]].forEach(function (pt) {
                    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
                    for (let c = -1; c <= 1; c++) { ctx.beginPath(); ctx.moveTo(pt[0] + 3, pt[1] + c * 4); ctx.lineTo(pt[0] + 14, pt[1] + c * 6 + (swinging ? -3 : 0)); ctx.stroke(); }
                });
            } else if (wKey === 'shuttle') {
                // Jamuna Express: electrified loom shuttle-dagger & anchol whip
                ctx.save(); ctx.translate(hx, hy); ctx.rotate(swingA);
                ctx.fillStyle = '#164e63'; ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(10, -4); ctx.lineTo(22, 0); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 1.8; ctx.beginPath();
                ctx.moveTo(22, 0); ctx.lineTo(27, -5); ctx.lineTo(30, 1); ctx.lineTo(35, -3); ctx.stroke(); ctx.restore();
                ctx.strokeStyle = '#be185d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -56 + crouchY);
                ctx.quadraticCurveTo(-26, -40 + (swinging ? -14 : 0), -40, -22 + Math.sin(this.animTick * 0.2) * 4); ctx.stroke();
            } else if (wKey === 'mugur') {
                // Pahalwan Jashim: twin wooden mugur clubs
                [[hx, hy, 1], [backHandX, backHandY, 0.8]].forEach(function (pt) {
                    ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(swingA * pt[2]);
                    ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.roundRect(-3, -4, 7, 10, 3); ctx.fill(); ctx.stroke();
                    ctx.beginPath(); ctx.roundRect(-5, 4, 11, 15, 5); ctx.fill(); ctx.stroke(); ctx.restore();
                });
            } else if (wKey === 'ektara') {
                // Lalon Maya: ektara staff & kartal cymbals
                ctx.save(); ctx.translate(hx, hy); ctx.rotate(swingA * 0.5);
                ctx.strokeStyle = '#b45309'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(4, -26); ctx.stroke();
                ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(0, 12, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(1, 5); ctx.lineTo(4, -25); ctx.stroke(); ctx.restore();
                ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(backHandX, backHandY - 3, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.arc(backHandX, backHandY + 4, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            } else if (wKey === 'cane') {
                // Don Boro Bhai: gold cane-sword (blade slides out on attacks)
                ctx.save(); ctx.translate(hx, hy); ctx.rotate(swingA);
                ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 14); ctx.stroke();
                ctx.strokeStyle = '#eab308'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 14); ctx.stroke();
                ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(2, -4, 5, -0.4, Math.PI * 0.9); ctx.stroke();
                if (swinging) { ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(30, 26); ctx.stroke(); }
                ctx.restore();
            } else if (wKey === 'sickle') {
                // Rupa Bibi: twin cha-kachi sickles & bamboo darts
                [[hx, hy, 1], [backHandX, backHandY, -0.6]].forEach(function (pt) {
                    ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(swingA * pt[2]);
                    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, 3); ctx.stroke();
                    ctx.strokeStyle = '#a7f3d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(10, -2, 9, -2.4, 0.5); ctx.stroke();
                    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.8;
                    ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(12, -9); ctx.moveTo(2, -7); ctx.lineTo(11, -13); ctx.stroke();
                    ctx.restore();
                });
            } else if (wKey === 'dhunuchi') {
                // Aparajita: flaming dhunuchi censer swung on a chain
                const chainLen = swinging ? 20 : 13;
                const tipX = hx + 8 + Math.cos(swingA) * chainLen, tipY = hy + 6 + Math.sin(swingA) * chainLen;
                ctx.strokeStyle = '#78716c'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
                ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tipX, tipY); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(tipX, tipY + 3, 6.5, 0, Math.PI); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(tipX, tipY - 2 + Math.sin(this.animTick * 0.4) * 1.5, 5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(tipX, tipY - 1, 2.4, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
            // Held street pickup rides above the front hand, ready to hurl
            if (this.heldPickup) { ctx.save(); ctx.translate(hx + 4, hy - 16); drawPickupShape(ctx, this.heldPickup, 0.8); ctx.restore(); }
        }

        // Guard / Fakiri Parry Energy Shield Arc
        if (this.isBlocking || this.state === 'parry') {
            ctx.strokeStyle = this.state === 'parry' ? '#fde047' : '#38bdf8';
            ctx.lineWidth = this.state === 'parry' ? 5 : 3;
            ctx.beginPath();
            ctx.arc(24, shoulderY + 12, 32, -Math.PI / 2.1, Math.PI / 2.1);
            ctx.stroke();
        }

        // Crescent Anime / Arcade Motion Smear Arcs on Active Attacks!
        if (['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'dir_special'].includes(this.state) && this.stateTimer > 4) {
            ctx.save();
            ctx.strokeStyle = this.char.projColor;
            ctx.lineWidth = 5;
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            if (this.state === 'launcher' || (this.state === 'dir_special' && this.char.id === 'kader')) {
                ctx.arc(26, shoulderY - 10, 48, -Math.PI * 0.85, 0.2);
            } else if (this.state === 'sweep') {
                ctx.arc(38, -14, 44, -0.35, 0.55);
            } else {
                ctx.arc(36, shoulderY + 10, 42, -0.65, 0.65);
            }
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();

        // Live Hitbox / Hurtbox Frame Viewer (for Training Dojo or toggle)
        if (showHitboxes) {
            const hurt = this.getHurtbox();
            ctx.save();
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2;
            ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
            const atk = this.getAttackHitbox();
            if (atk) {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
                ctx.fillRect(atk.x, atk.y, atk.w, atk.h);
                ctx.strokeStyle = '#ef4444';
                ctx.strokeRect(atk.x, atk.y, atk.w, atk.h);
            }
            ctx.restore();
        }

        // Player Indicator Tag above head
        ctx.save();
        ctx.font = 'bold 11px Rajdhani';
        ctx.textAlign = 'center';
        const tagY = this.y - this.height - 18;
        ctx.fillStyle = this.playerNum === 1 ? '#f42a41' : '#06b6d4';
        const p1Badge = this.isRageActive() ? '🔥 P1 (RAGE!)' : '▼ P1';
        ctx.fillText(this.playerNum === 1 ? p1Badge : (gameMode === '2P' ? '▼ P2' : '▼ CPU'), this.x, tagY);
        ctx.restore();
    }
}

