/********************************************************************
 * Goli Fighter — Stateful Tactical CPU AI Controller (Pure ES Module)
 * Zero DOM / Zero Math.random(): uses session.rng.next() exclusively.
 ********************************************************************/

export function computeAIInput(ai, target, session) {
    const input = { left: false, right: false, up: false, down: false };
    if (!ai || !target || !session) return input;
    if (session.matchState !== 'FIGHT' || session.isBonusStage || session.gameMode === 'TRAINING') {
        return input;
    }

    const rand = () => session.rng.next();
    const groundY = session.GROUND_Y;
    const campaign = session.isCampaignMode();

    const aiState = ai._ai || (ai._ai = { mode: 'neutral', timer: 0, guardCool: 0 });
    if (aiState.timer > 0) aiState.timer--;
    if (aiState.guardCool > 0) aiState.guardCool--;

    const dx = target.x - ai.x;
    const absDist = Math.abs(dx);
    const isBoss = ai.char.id === 'borobhai';
    const isLateOrBoss = isBoss || (campaign && session.arcadeStageNum >= 5);
    const difficultyScale = campaign
        ? Math.min(1.55, 0.78 + session.arcadeStageNum * 0.14 + (isBoss ? 0.2 : 0))
        : (isBoss ? 1.25 : 1.0);

    // Jump over or Parry rogue "Bangla Tesla" stage hazard!
    if (session.stageHazard.active && Math.abs(session.stageHazard.x - ai.x) < 165 && ai.y >= groundY) {
        if (isBoss && rand() < 0.35) ai.triggerParry();
        else input.up = true;
        return input;
    }

    // Defend or Parry incoming projectiles
    const incomingProj = session.projectiles.find(p => p.owner !== ai.playerNum && Math.abs(p.x - ai.x) < 135);
    if (incomingProj) {
        if (isBoss && rand() < 0.28) ai.triggerParry();
        else if (rand() < 0.55) input.down = true;
        else if (ai.y >= groundY) input.up = true;
        return input;
    }

    // Gatling Combo Chains while active cancel window is open
    if (ai.canCancel && absDist < 140) {
        if (ai.state === 'punch' && rand() < 0.35 * difficultyScale) {
            ai.triggerAttack('kick');
            return input;
        }
        if ((ai.state === 'kick' || ai.state === 'launcher') && rand() < 0.28 * difficultyScale) {
            const chainMove = (ai.josh >= 33 ? rand() < 0.55 : rand() < 0.35) ? 'special' : 'dir_special_fwd';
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
            if (isLateOrBoss && rand() < 0.16 * difficultyScale) {
                ai.triggerParry();
                aiState.mode = 'neutral';
                aiState.guardCool = 12;
                return input;
            }
            if (rand() < Math.min(0.68, 0.22 + 0.12 * difficultyScale)) {
                aiState.mode = 'guard';
                aiState.timer = 10 + Math.floor(rand() * 6);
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
    if (target.y < groundY - 45 && absDist < 130 && ai.y >= groundY - 6 && rand() < 0.14 * difficultyScale) {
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

    if (absDist >= 185) {
        if (dx > 0) input.right = true;
        else input.left = true;

        // Occasional forward dash
        if (absDist > 190 && rand() < 0.018 * difficultyScale) {
            ai.triggerDash(Math.sign(dx));
        }
        // Unleash 3-Bar Ultimate, Directional Special, or 1-Bar Special
        if (ai.josh >= 100 && rand() < 0.045 * difficultyScale) {
            ai.triggerAttack('ulti');
        } else if (absDist < 195 && rand() < 0.025 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        } else if (ai.josh >= 33 && rand() < 0.038 * difficultyScale) {
            ai.triggerAttack('special');
        }
    } else if (absDist > 95) {
        // Footsie Spacing & Whiff Punish (95 < absDist < 185)
        if (targetRecoveringWhiff && rand() < 0.45 * difficultyScale) {
            const punishMove = absDist > 135 ? 'dir_special_fwd' : (rand() < 0.5 ? 'sweep' : 'kick');
            ai.triggerAttack(punishMove);
            return input;
        }

        if (aiState.timer <= 0 || (aiState.mode !== 'advance' && aiState.mode !== 'shimmy')) {
            aiState.mode = aiState.mode === 'advance' ? 'shimmy' : 'advance';
            aiState.timer = 12 + Math.floor(rand() * 11); // 12-22 frames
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
        } else if (absDist < 135 && rand() < 0.024 * difficultyScale) {
            ai.triggerAttack(rand() < 0.5 ? 'sweep' : 'kick');
        } else if (rand() < 0.02 * difficultyScale) {
            ai.triggerAttack('dir_special_fwd');
        }
    } else {
        if (targetRecoveringWhiff && rand() < 0.5 * difficultyScale) {
            ai.triggerAttack(rand() < 0.5 ? 'kick' : 'sweep');
            return input;
        }
        const roll = rand();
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
