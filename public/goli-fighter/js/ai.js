/********************************************************************
 * Goli Fighter — Stateful Tactical CPU AI Controller (Pure ES Module)
 * Zero DOM / Zero Math.random(): uses session.rng.next() exclusively.
 * Reads declarative aiArchetype from FighterCatalog — zero char.id checks.
 ********************************************************************/

import { getFighterProfile } from './fighter-catalog.js';
import { COMBAT_CONFIG } from './data.js';

const ARCHETYPE_TUNING = Object.freeze({
    rushdown: Object.freeze({
        preferredRange: 115,
        dashChance: 0.038,
        specialChance: 0.024,
        cancelMult: 1.3,
        parryMult: 0.9,
        whiffPunishMult: 1.15,
        antiAirMult: 0.9,
        grabChance: 0.07
    }),
    zoner: Object.freeze({
        preferredRange: 255,
        dashChance: 0.008,
        specialChance: 0.075,
        cancelMult: 0.85,
        parryMult: 0.8,
        whiffPunishMult: 0.95,
        antiAirMult: 1.5,
        grabChance: 0.03
    }),
    counter: Object.freeze({
        preferredRange: 170,
        dashChance: 0.016,
        specialChance: 0.034,
        cancelMult: 1.1,
        parryMult: 1.6,
        whiffPunishMult: 1.45,
        antiAirMult: 1.25,
        grabChance: 0.055
    }),
    brawler: Object.freeze({
        preferredRange: 155,
        dashChance: 0.02,
        specialChance: 0.038,
        cancelMult: 1.0,
        parryMult: 0.85,
        whiffPunishMult: 1.0,
        antiAirMult: 1.0,
        grabChance: 0.085
    }),
    boss: Object.freeze({
        preferredRange: 165,
        dashChance: 0.026,
        specialChance: 0.055,
        cancelMult: 1.25,
        parryMult: 1.5,
        whiffPunishMult: 1.3,
        antiAirMult: 1.3,
        grabChance: 0.07
    })
});

function isOverheadThreat(target, groundY) {
    if (target.y < groundY - 12) return true;
    if (target.state === 'air_punch' || target.state === 'air_kick') return true;
    if (target.state === 'dir_special') {
        const targetProfile = getFighterProfile(target.char);
        if (targetProfile.dirSpecial?.hitProperty === 'overhead') return true;
    }
    return false;
}

function applyBlockInput(input, ai, target, groundY) {
    if (isOverheadThreat(target, groundY)) {
        // Stand-block by holding back relative to facing
        if (ai.facing === 1) input.left = true;
        else input.right = true;
    } else {
        input.down = true;
    }
}

export function computeAIInput(ai, target, session) {
    const input = { left: false, right: false, up: false, down: false };
    if (!ai || !target || !session) return input;
    if (session.matchState !== 'FIGHT' || session.isBonusStage || session.gameMode === 'TRAINING') {
        return input;
    }
    // Brief round-start grace window: hold neutral so CPU never ambushes idle players
    // right after intro, while still letting reactive blocking handle early jump-ins.
    const inIntroGrace = typeof session.fightStartTick === 'number' && session.tick - session.fightStartTick < 54;

    const rand = () => session.rng.next();
    const groundY = session.GROUND_Y;
    const campaign = session.isCampaignMode();
    const profile = getFighterProfile(ai.char);
    const archetype = profile.aiArchetype || 'brawler';
    const tuning = ARCHETYPE_TUNING[archetype] || ARCHETYPE_TUNING.brawler;
    const isBoss = archetype === 'boss';

    const aiState = ai._ai || (ai._ai = { mode: 'neutral', timer: 0, guardCool: 0 });
    if (aiState.timer > 0) aiState.timer--;
    if (aiState.guardCool > 0) aiState.guardCool--;

    const dx = target.x - ai.x;
    const absDist = Math.abs(dx);
    const isLateOrBoss = isBoss || (campaign && session.arcadeStageNum >= 5);
    const CPU_DIFFICULTY_MULT = Object.freeze({ easy: 0.68, street: 1.0, ostaad: 1.28 });
    const diffMult = CPU_DIFFICULTY_MULT[session.cpuDifficulty] ?? 1.0;
    const baseDifficultyScale = campaign
        ? Math.min(1.45, 0.55 + session.arcadeStageNum * 0.11 + (isBoss ? 0.15 : 0))
        : (isBoss ? 1.2 : 0.9);
    const difficultyScale = Math.min(1.65, baseDifficultyScale * diffMult);
    const activeOwnProjs = session.projectiles.filter((p) => p && p.owner === ai.playerNum && !p.isUlti && !p.isPickup).length;
    const canFireSpecial = (ai.specialCooldown ?? 0) <= 0;
    const canFireProjectile = canFireSpecial && activeOwnProjs < COMBAT_CONFIG.maxActiveProjectilesPerFighter;

    // Jump over or Parry rogue "Bangla Tesla" stage hazard!
    if (session.stageHazard.active && Math.abs(session.stageHazard.x - ai.x) < 165 && ai.y >= groundY) {
        if (isBoss && rand() < 0.35) ai.triggerParry();
        else input.up = true;
        return input;
    }

    // Defend, Jump over, or Parry incoming projectiles
    const incomingProj = session.projectiles.find((p) => p.owner !== ai.playerNum && Math.abs(p.x - ai.x) < 165);
    if (incomingProj) {
        const projRoll = rand();
        if ((isBoss || archetype === 'counter') && projRoll < 0.22) ai.triggerParry();
        else if (!incomingProj.isUlti && ai.y >= groundY && projRoll < 0.62) input.up = true;
        else if (projRoll < 0.92) applyBlockInput(input, ai, target, groundY);
        return input;
    }

    // Gatling Combo Chains while active cancel window is open
    if (ai.canCancel && absDist < 140) {
        if (ai.state === 'punch' && rand() < 0.35 * difficultyScale * tuning.cancelMult) {
            ai.triggerAttack('kick');
            return input;
        }
        if ((ai.state === 'kick' || ai.state === 'launcher') && canFireSpecial && rand() < 0.28 * difficultyScale * tuning.cancelMult) {
            const chainMove = (canFireProjectile && (ai.josh >= 33 ? rand() < 0.55 : rand() < 0.35)) ? 'special' : 'dir_special_fwd';
            ai.triggerAttack(chainMove);
            return input;
        }
    }

    // Reactive Blocking (smart high/low) & Parry against close-range / airborne threats
    const targetAttacking = ['punch', 'kick', 'heavy', 'launcher', 'sweep', 'special', 'dir_special', 'air_punch', 'air_kick'].includes(target.state);
    const targetRecoveringWhiff = !target.hasDealtHit && target.stateTimer > 0 && target.stateTimer < 10 &&
        ['punch', 'kick', 'heavy', 'launcher', 'sweep', 'special', 'dir_special', 'grab'].includes(target.state);

    if (targetAttacking && absDist < 165) {
        if (aiState.mode === 'guard' && aiState.timer > 0) {
            applyBlockInput(input, ai, target, groundY);
            return input;
        }
        if (!targetRecoveringWhiff && aiState.guardCool <= 0) {
            if ((isLateOrBoss || archetype === 'counter') && rand() < 0.16 * difficultyScale * tuning.parryMult) {
                ai.triggerParry();
                aiState.mode = 'neutral';
                aiState.guardCool = 12;
                return input;
            }
            if (rand() < Math.min(0.72, 0.24 + 0.12 * difficultyScale)) {
                aiState.mode = 'guard';
                aiState.timer = 10 + Math.floor(rand() * 6);
                applyBlockInput(input, ai, target, groundY);
                return input;
            }
            aiState.guardCool = 10;
        }
    } else if (aiState.mode === 'guard') {
        aiState.mode = 'neutral';
        aiState.timer = 0;
    }

    if (inIntroGrace) {
        return input;
    }

    // Anti-Air against jump-ins
    if (target.y < groundY - 45 && absDist < 135 && ai.y >= groundY - 6 && rand() < 0.14 * difficultyScale * tuning.antiAirMult) {
        ai.triggerAttack(rand() < 0.55 ? 'launcher' : 'dir_special_fwd');
        return input;
    }

    // Move toward nearby Aloo/Borhani pickup if close
    const nearPickup = session.pickups[0];
    if (nearPickup && Math.abs(nearPickup.x - ai.x) < 150) {
        if (nearPickup.x > ai.x) input.right = true;
        else input.left = true;
        return input;
    }

    // Zoner spacing: retreat/backstep when pressured up close
    if (archetype === 'zoner' && absDist < 120) {
        if (dx > 0) input.left = true;
        else input.right = true;
        if (rand() < 0.045 * difficultyScale) {
            ai.triggerDash(-Math.sign(dx || 1));
        } else if (canFireSpecial && rand() < tuning.specialChance * difficultyScale) {
            const useDir = profile.dirSpecial?.projectile;
            if (useDir || canFireProjectile) {
                ai.triggerAttack(useDir ? 'dir_special_down' : 'special');
            }
        }
        return input;
    }

    if (absDist >= tuning.preferredRange + 25) {
        if (dx > 0) input.right = true;
        else input.left = true;

        if (absDist > 190 && rand() < tuning.dashChance * difficultyScale) {
            ai.triggerDash(Math.sign(dx));
        }
        if (ai.josh >= 100 && rand() < 0.045 * difficultyScale) {
            ai.triggerAttack('ulti');
        } else if (canFireSpecial && absDist < 205 && rand() < 0.025 * difficultyScale) {
            ai.triggerAttack(profile.dirSpecial?.projectile ? 'dir_special_down' : 'dir_special_fwd');
        } else if (canFireProjectile && rand() < tuning.specialChance * difficultyScale) {
            ai.triggerAttack('special');
        }
    } else if (absDist > 95) {
        // Footsie Spacing & Whiff Punish
        if (targetRecoveringWhiff && rand() < 0.45 * difficultyScale * tuning.whiffPunishMult) {
            const punishMove = (canFireSpecial && absDist > 135) ? 'dir_special_fwd' : (rand() < 0.5 ? 'sweep' : 'kick');
            ai.triggerAttack(punishMove);
            return input;
        }

        if (aiState.timer <= 0 || (aiState.mode !== 'advance' && aiState.mode !== 'shimmy')) {
            if (archetype === 'zoner') aiState.mode = 'shimmy';
            else aiState.mode = aiState.mode === 'advance' ? 'shimmy' : 'advance';
            aiState.timer = 12 + Math.floor(rand() * 11);
        }
        if (aiState.mode === 'advance') {
            if (dx > 0) input.right = true;
            else input.left = true;
        } else {
            if (dx > 0) input.left = true;
            else input.right = true;
        }

        if (ai.josh >= 100 && absDist > 110 && rand() < 0.03 * difficultyScale) {
            ai.triggerAttack('ulti');
        } else if (archetype === 'zoner' && canFireSpecial && rand() < tuning.specialChance * difficultyScale) {
            const useDir = rand() < 0.55 && profile.dirSpecial?.projectile;
            if (useDir || canFireProjectile) {
                ai.triggerAttack(useDir ? 'dir_special_down' : 'special');
            }
        } else if (absDist < 135 && rand() < 0.024 * difficultyScale) {
            ai.triggerAttack(rand() < 0.5 ? 'sweep' : 'kick');
        } else if (canFireSpecial && rand() < 0.022 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        }
    } else {
        if (targetRecoveringWhiff && rand() < 0.5 * difficultyScale * tuning.whiffPunishMult) {
            ai.triggerAttack(rand() < 0.5 ? 'kick' : 'sweep');
            return input;
        }
        const roll = rand();
        if (target.isBlocking && roll < tuning.grabChance * difficultyScale) {
            ai.triggerAttack('grab');
        } else if (roll < 0.06 * difficultyScale * tuning.cancelMult) {
            ai.triggerAttack('punch');
        } else if (roll < 0.095 * difficultyScale * tuning.cancelMult) {
            ai.triggerAttack('kick');
        } else if (roll < 0.12 * difficultyScale) {
            ai.triggerAttack('launcher');
        } else if (roll < 0.145 * difficultyScale) {
            ai.triggerAttack('sweep');
        } else if (canFireSpecial && roll < 0.17 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        } else if (roll < 0.19 && ai.josh >= 100) {
            ai.triggerAttack('ulti');
        } else if (roll < 0.23) {
            applyBlockInput(input, ai, target, groundY);
        }
    }

    return input;
}
