/********************************************************************
 * Goli Fighter — Stateless Canvas 2D ArenaRenderer (ES Module)
 * Renders MatchSession snapshots. Zero simulation mutations.
 ********************************************************************/

import { CHARACTERS, STAGES, STREET_PICKUP_TYPES, loadStageImage } from './data.js';
import { FIGHTER_SPRITE_REGISTRY, drawArticulatedLimb } from './sprites.js';
import { drawFitText, getReducedShake, isReducedMotion } from './utils.js';
import { getDhakaStreetRank } from './match-session.js';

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

export function renderFighterRig(ctx, f, opts = {}) {
    if (!f) return;
    const _groundY = opts.GROUND_Y ?? 465;
    const _matchState = opts.matchState ?? 'FIGHT';
    const _gameMode = opts.gameMode ?? '1P';
    const _showHitboxes = !!opts.showHitboxes;
    const _hitStopFrames = opts.hitStopFrames ?? 0;
        // 1. Silhouette Afterimages (Dash / Roll / Ulti / Directional Special)
        f.afterimages.forEach(ghost => {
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
        const isKnockdown = (f.state === 'ko' || f.state === 'knockdown');
        const shadowScale = isKnockdown ? 1.4 : Math.max(0.38, 1 - (_groundY - f.y) / 260);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.ellipse(f.x, _groundY + 4, (isKnockdown ? 125 : 90 * shadowScale), (isKnockdown ? 28 : 24 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();

        const drawY = isKnockdown ? _groundY : f.y;
        let jitterX = 0;
        let jitterY = 0;
        if (_hitStopFrames > 0 && (f.state === 'hit' || f.state === 'knockdown')) {
            jitterX = (Math.random() - 0.5) * 6; // Item 6: visual-only jitter during hit-stop (±3px)
            jitterY = (Math.random() - 0.5) * 4;
        }
        ctx.translate(f.x + jitterX, drawY + jitterY);
        ctx.scale(f.facing, 1);

        // 3. Auras (Kader Rage, 3-Bar Josh Aura, or Golden Fakiri Parry Shield)
        if (f.isRageActive() && f.state !== 'ko') {
            ctx.save();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 4;
            ctx.globalAlpha = 0.55 + Math.sin(f.animTick * 0.3) * 0.25;
            ctx.beginPath();
            ctx.arc(0, -158, 144 + Math.sin(f.animTick * 0.25) * 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        if (f.josh >= 33 && f.state !== 'ko') {
            ctx.save();
            ctx.strokeStyle = f.josh >= 100 ? '#fde047' : f.char.projColor;
            ctx.lineWidth = f.josh >= 100 ? 3.5 : 2;
            ctx.globalAlpha = 0.28 + Math.sin(f.animTick * 0.2) * 0.15;
            ctx.beginPath();
            ctx.arc(0, -154, 125 + Math.sin(f.animTick * 0.15) * 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }


        // ---- VOIDLESS SPRITE BLIT (If certified sprite sheet is loaded) ----
        const charId = f.char.id;
        const spriteEntry = (typeof FIGHTER_SPRITE_REGISTRY !== 'undefined') ? FIGHTER_SPRITE_REGISTRY[charId] : null;
        if (spriteEntry && spriteEntry.loaded && spriteEntry.image && spriteEntry.manifest) {
            let frameKey = 'idle';
            const isAir = (f.y < _groundY - 2);
            
            // Determine frameKey
            if (f.state === 'win' || (typeof _matchState !== 'undefined' && (_matchState === 'VICTORY' || _matchState === 'MATCH_OVER' || _matchState === 'ROUND_OVER') && (f.hp > 0 && f.state !== 'ko'))) {
                // Victory sequence: settle (0-15F) -> flourish (16-45F) -> held pose (46F+)
                frameKey = (f.victoryTimer < 15) ? 'idle' : 'victory';
            } else if (f.state === 'ko' || f.state === 'knockdown' || f.state === 'knockdown_arc') {
                frameKey = 'knockdown';
            } else if (f.state === 'wakeup' || f.state === 'prejump' || f.state === 'landing') {
                frameKey = 'idle';
            } else if (f.state === 'grab_slam') {
                frameKey = 'heavy';
            } else if (f.state === 'grabbed') {
                frameKey = 'hit';
            } else if (f.state === 'hit') {
                frameKey = 'hit';
            } else if (f.state === 'special' || f.state === 'dir_special' || f.state === 'launcher' || f.state === 'ulti') {
                frameKey = 'special';
            } else if (f.state === 'grab' || f.state === 'heavy') {
                frameKey = 'heavy';
            } else if (f.state === 'kick' || f.state === 'air_kick' || f.state === 'sweep') {
                frameKey = 'kick';
            } else if (f.state === 'punch' || f.state === 'air_punch') {
                frameKey = 'jab';
            } else if (f.state === 'crouch' || f.state === 'parry' || f.state === 'block') {
                frameKey = 'block';
            } else if (isAir || f.state === 'jump') {
                frameKey = 'jump';
            } else if (f.state === 'walk' || f.state === 'dash' || f.state === 'roll') {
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
                if (f.takeoffSquashTimer > 0) {
                    squashY = 1.15;
                    squashX = 0.88;
                } else if (f.state === 'prejump') {
                    squashY = 0.88;
                    squashX = 1.10;
                } else if (f.state === 'landing') {
                    if (f.isHardLanding) {
                        squashY = 0.85;
                        squashX = 1.15;
                    } else {
                        squashY = 0.92;
                        squashX = 1.08;
                    }
                }

                let recoilX = 0;
                let recoilRot = 0;
                const isAttacking = (f.state === 'punch' || f.state === 'kick' || f.state === 'heavy' || f.state === 'special' || f.state === 'grab');
                if (isAttacking && f.actionTick < (f.startupF || 4)) {
                    const recProgress = f.actionTick / Math.max(1, f.startupF || 4);
                    const recCurve = Math.sin(recProgress * Math.PI);
                    recoilX = -recCurve * 6;
                    recoilRot = -recCurve * 0.035;
                }

                let breathY = 0;
                if (frameKey === 'idle' && !isAir && f.state !== 'prejump' && f.state !== 'landing') {
                    const breathCycle = (f.animTick % 38);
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
                if (f.state === 'hit') {
                    if (f.hitTier === 'heavy') {
                        const prog = Math.min(1, f.actionTick / Math.max(1, f.heavyStaggerF || 18));
                        const curve = Math.sin(prog * Math.PI);
                        hitOffsetX = -curve * 10;
                        hitOffsetY = curve * 4;
                        hitRot = -curve * 0.07;
                    } else {
                        const prog = Math.min(1, f.actionTick / Math.max(1, f.lightFlinchF || 11));
                        const curve = Math.sin(prog * Math.PI);
                        hitOffsetX = -curve * 4;
                        hitRot = -curve * 0.025;
                    }
                }

                let blockSnapX = 0;
                if (f.state === 'block' && f.blockSnapTimer <= 2) {
                    blockSnapX = (2 - f.blockSnapTimer) * -2.5;
                }

                let walkBobY = 0;
                let walkTilt = 0;
                if (f.state === 'walk') {
                    walkBobY = Math.abs(Math.sin(f.strideDistance * 2)) * 3;
                    walkTilt = Math.sin(f.strideDistance * 2) * (f.isBackWalk ? -0.025 : 0.025);
                }

                let grabRot = 0;
                if (f.state === 'grabbed') {
                    if (f.actionTick >= 8 && f.actionTick < 16) {
                        const gt = (f.actionTick - 8) / 8;
                        grabRot = gt * Math.PI;
                    } else if (f.actionTick >= 16) {
                        grabRot = -Math.PI / 2;
                    }
                }

                ctx.translate(recoilX + hitOffsetX + blockSnapX, breathY + hitOffsetY - walkBobY);
                ctx.rotate(recoilRot + hitRot + walkTilt + grabRot);
                ctx.scale(squashX, squashY);
                
                // DEFECT NOTE #11 (D1): Fighter scale derives strictly from height-constrained stage dimension (drawn height = physics height = 300, 55.5% of 540 stage height)
                const BASE_PHYSICS_HEIGHT = f.height || 300;
                let renderScale = BASE_PHYSICS_HEIGHT / 395;
                const isSpecialActive = (f.state === 'special' || f.state === 'dir_special' || f.state === 'launcher');
                const isUltiActive = (f.state === 'ulti');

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
                }
                const doHitFlash = (f.hitFlashFrames > 0) || (f.state === 'hit' && (f.stateTimer % 2 === 0));
                if (f.hitFlashFrames > 0) f.hitFlashFrames--;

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
                const isKnockdown = (f.state === 'ko' || f.state === 'knockdown' || frameKey === 'knockdown');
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
                if (typeof _matchState !== 'undefined' && (_matchState === 'FIGHT' || _matchState === 'ROUND_OVER' || _matchState === 'VICTORY')) {
                    ctx.save();
                    ctx.font = 'bold 11px Rajdhani';
                    ctx.textAlign = 'center';
                    const tagY = (f.state === 'ko' || f.state === 'knockdown') ? (_groundY - 60) : (f.y - f.height - 18);
                    ctx.fillStyle = f.playerNum === 1 ? '#f42a41' : '#06b6d4';
                    const p1Badge = f.isRageActive() ? '🔥 P1 (RAGE!)' : '▼ P1';
                    const p2Badge = (typeof _gameMode !== 'undefined' && _gameMode === '2P') ? '▼ P2' : '▼ CPU';
                    ctx.fillText(f.playerNum === 1 ? p1Badge : p2Badge, f.x, tagY);
                    ctx.restore();
                }
                return;
            }
        }
        // ---- END VOIDLESS SPRITE BLIT (Falls through to procedural vector rig if not loaded) ----

        ctx.scale(1.0, 1.0);
        // Knockdown / KO / Tech Roll Transformations
        if (f.state === 'ko' || f.state === 'knockdown') {
            ctx.translate(0, 0); // v1.1.8: Downed fighter grounded directly on the ground strip
            ctx.rotate(-Math.PI / 2);
        } else if (f.state === 'roll') {
            ctx.translate(0, -45);
            ctx.rotate(f.animTick * 0.55);
            ctx.translate(0, 45);
        }

        const isCrouch = f.state === 'crouch' || f.state === 'sweep';
        const breathe = Math.sin(f.animTick * 0.12) * 2.5;
        const stride = (f.state === 'walk' || f.state === 'dash') ? Math.sin(f.animTick * 0.34) * 18 : 0;
        const crouchY = isCrouch ? 30 : 0;
        const isHitFlash = f.state === 'hit' && f.stateTimer % 2 === 0;

        // v0.9 Anatomical Proportions per Archetype (Dedicated Feminine & Acrobat Silhouettes!)
        const bt = f.char.bodyType;
        const isFem = f.char.gender === 'F';
        const shoulderW = bt === 'colossus' ? 28 : (bt === 'stout' || bt === 'boss' ? 25 : (bt === 'prowler' ? 24 : (isFem ? 17 : 20)));
        const waistW = bt === 'stout' ? 26 : (bt === 'colossus' || bt === 'boss' ? 20 : (isFem ? 10.5 : 14));
        const hipW = isFem ? 17.5 : waistW;
        const limbThick = bt === 'colossus' ? 14 : (bt === 'stout' || bt === 'boss' ? 12 : (isFem ? 8.5 : 11));
        const isClawChar = f.char.id === 'bagh';

        const hipY = -56 + crouchY + breathe * 0.5;
        const shoulderY = -102 + crouchY + breathe;
        const headY = shoulderY - 19;

        // ---- LAYER 1: FLOWING SECONDARY CLOTH, HAIR BRAIDS & TAIL PHYSICS (BEHIND BODY) ----
        ctx.save();
        const wave1 = Math.sin(f.animTick * 0.18 - f.vx * 0.2) * 10;
        const wave2 = Math.cos(f.animTick * 0.15) * 8;
        if (f.char.id === 'bagh') {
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
            ctx.lineWidth = f.char.id === 'baul' || f.char.id === 'aparajita' ? 12 : 7;
            ctx.beginPath();
            ctx.moveTo(-8, headY + 2);
            ctx.quadraticCurveTo(-28, headY + 22 + wave1 * 0.7, -42, headY + 48 + wave2);
            ctx.stroke();
            // Decorative Tassel (Paranda / Ribbon) at the tip of the braid
            ctx.fillStyle = f.char.goldColor;
            ctx.beginPath();
            ctx.arc(-42, headY + 48 + wave2, 4.5, 0, Math.PI * 2);
            ctx.fill();

            // 1B. Fluttering Sharee Anchol / Orna / Manipuri Sash Drape
            ctx.fillStyle = f.char.bottomColor;
            ctx.strokeStyle = f.char.goldColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-6, shoulderY + 4);
            ctx.quadraticCurveTo(-36, shoulderY + 16 + wave1, -56, shoulderY + 40 + wave2);
            ctx.lineTo(-36, shoulderY + 54 + wave1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (f.char.id === 'kader') {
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
            f.char.bottomColor, f.char.skinShadow, '#1e293b',
            false, true
        );

        // Back Guard/Support Arm
        const backElbowX = -14;
        const backElbowY = shoulderY + 20;
        const backHandX = f.state === 'idle' ? 16 : -4;
        const backHandY = shoulderY + 12 + breathe;
        drawArticulatedLimb(
            ctx,
            -10, shoulderY + 6,
            backElbowX, backElbowY,
            backHandX, backHandY,
            limbThick, limbThick - 1,
            f.char.skinShadow, f.char.skinShadow, f.char.accentColor,
            isClawChar, false
        );

        // ---- LAYER 3: SCULPTED CEL-SHADED TORSO & CULTURAL GARMENTS ----
        ctx.save();
        const torsoTilt = (['punch', 'kick', 'dash', 'dir_special'].includes(f.state)) ? 0.14 : (f.state === 'hit' ? -0.18 : 0);
        ctx.translate(0, hipY);
        ctx.rotate(torsoTilt);
        ctx.translate(0, -hipY);

        // Pelvis / Lungi / Salwar / Sharee / Dhoti Wrap
        ctx.fillStyle = isHitFlash ? '#ffffff' : f.char.bottomColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-hipW, hipY - 8, hipW * 2, 24, isFem ? 11 : 8);
        ctx.fill();
        ctx.stroke();

        // Sculpted Torso Polygon (Hourglass Kameez/Sharee Silhouette for Heroines vs Masculine V-Taper/Barrel)
        ctx.fillStyle = isHitFlash ? '#ffffff' : f.char.topColor;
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
        if (f.char.id === 'kader') {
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
        } else if (f.char.id === 'haji') {
            // Master Chef Crimson Apron + Golden Spice Buttons
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(-waistW + 2, shoulderY + 18, (waistW - 2) * 2, 30);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(6, shoulderY + 12, 3, 0, Math.PI * 2);
            ctx.arc(6, shoulderY + 24, 3, 0, Math.PI * 2);
            ctx.fill();
        } else if (f.char.id === 'bagh') {
            // Royal Bengal Tiger Stripes on Torso
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-shoulderW + 3, shoulderY + 10, 14, 4);
            ctx.fillRect(6, shoulderY + 16, 15, 4);
            ctx.fillRect(-12, shoulderY + 24, 12, 4);
        } else if (isFem) {
            // Diagonal Sharee / Orna Drape with Golden Zari Border & Waist Kamarbandh
            ctx.fillStyle = f.char.bottomColor;
            ctx.strokeStyle = f.char.goldColor;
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
        } else if (f.char.id === 'jashim') {
            // Sculpted Pectoral Lines + Jobbarer Boli Championship Gold Belt
            ctx.strokeStyle = f.char.skinShadow;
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
        } else if (f.char.id === 'baul') {
            // Baul Patchwork Vest & Rudraksha/Bead Mala
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(2, shoulderY + 6, 12, 0, Math.PI);
            ctx.stroke();
        } else if (f.char.id === 'borobhai') {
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

        if (f.state === 'kick' || (f.state === 'dir_special' && (f.char.id === 'jamuna' || f.char.id === 'rupa'))) {
            frontKneeX = 28;
            frontKneeY = hipY - 6;
            frontFootX = 76;
            frontFootY = hipY - 22;
        } else if (f.state === 'air_kick') {
            frontKneeX = 26;
            frontKneeY = hipY + 8;
            frontFootX = 72;
            frontFootY = hipY + 22;
        } else if (f.state === 'sweep') {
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
            f.char.bottomColor, f.char.skinColor, '#fbbf24',
            false, true
        );

        // ---- LAYER 5: EXPRESSIVE HEAD, FACE & HEADGEAR ----
        ctx.save();
        ctx.translate(2, headY);

        // Neck
        ctx.fillStyle = f.char.skinShadow;
        ctx.fillRect(isFem ? -4.5 : -6, 8, isFem ? 9 : 12, 12);

        // Sculpted Head & Jawline (Softer tapered chin for Heroines vs broad jaw for Male fighters)
        ctx.fillStyle = isHitFlash ? '#ffffff' : f.char.skinColor;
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
        if (f.state === 'ko' || f.state === 'knockdown') {
            // X Eyes on K.O.
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(4, -5); ctx.lineTo(11, 2);
            ctx.moveTo(11, -5); ctx.lineTo(4, 2);
            ctx.stroke();
        } else if (f.state === 'hit') {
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
            ctx.fillStyle = f.josh >= 100 ? '#fde047' : '#ffffff';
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
                if (!['punch', 'kick', 'launcher', 'sweep', 'special', 'dir_special', 'ulti'].includes(f.state)) {
                    ctx.fillStyle = '#e11d48';
                    ctx.fillRect(5, 7, 6, 2.5);
                }
            }

            // Gritted Teeth on Attack
            if (['punch', 'kick', 'launcher', 'sweep', 'special', 'dir_special', 'ulti'].includes(f.state)) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(3, 6, 9, 4);
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(3, 6, 9, 4);
            }
        }

        // Character Headgear & Hair Details
        if (f.char.id === 'kader') {
            ctx.fillStyle = '#f42a41';
            ctx.fillRect(-17, -14, 34, 8);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-11, -14, 5, 8);
            ctx.fillRect(3, -14, 5, 8);
        } else if (f.char.id === 'haji') {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, -10, 17, Math.PI, 0);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.arc(2, 5, 13, 0, Math.PI);
            ctx.fill();
        } else if (f.char.id === 'bagh') {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-17, -14, 34, 7);
            ctx.beginPath();
            ctx.arc(-8, -16, 6, 0, Math.PI * 2);
            ctx.arc(8, -16, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else if (f.char.id === 'jamuna') {
            // Sleek feminine hair crown + Cyan headband
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, -6, 16.5, Math.PI * 0.82, Math.PI * 1.96);
            ctx.fill();
            ctx.fillStyle = '#06b6d4';
            ctx.fillRect(-14, -15, 28, 4.5);
        } else if (f.char.id === 'jashim') {
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(-17, -14, 34, 7);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(2, 4, 13, 4);
        } else if (f.char.id === 'baul') {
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
        } else if (f.char.id === 'rupa') {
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
        } else if (f.char.id === 'aparajita') {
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
        } else if (f.char.id === 'borobhai') {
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

        if (f.isBlocking || f.state === 'parry') {
            frontElbowX = 14;
            frontElbowY = shoulderY + 18;
            frontHandX = 22;
            frontHandY = shoulderY - 6;
        } else if (['punch', 'air_punch', 'grab', 'special', 'ulti'].includes(f.state)) {
            frontElbowX = 32;
            frontElbowY = shoulderY + 8;
            frontHandX = 68;
            frontHandY = f.state === 'air_punch' ? shoulderY + 24 : shoulderY + 6;
        } else if (f.state === 'launcher' || (f.state === 'dir_special' && f.char.id === 'kader')) {
            // Skyward Uppercut Launcher Pose!
            frontElbowX = 24;
            frontElbowY = shoulderY - 8;
            frontHandX = 42;
            frontHandY = shoulderY - 48;
        } else if (f.state === 'dir_special') {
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
            f.char.skinColor, f.char.skinColor,
            (f.state === 'special' || f.state === 'ulti') ? f.char.projColor : f.char.accentColor,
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
            const wKey = f.char.weapon || 'crank';
            const swinging = ['kick', 'air_kick', 'launcher', 'sweep', 'special', 'dir_special', 'ulti', 'grab'].includes(f.state);
            const swingA = swinging ? Math.sin(Math.max(0, f.stateTimer) * 0.55) * 0.9 - 0.4 : Math.sin(f.animTick * 0.1) * 0.08;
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
                ctx.quadraticCurveTo(-26, -40 + (swinging ? -14 : 0), -40, -22 + Math.sin(f.animTick * 0.2) * 4); ctx.stroke();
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
                ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(tipX, tipY - 2 + Math.sin(f.animTick * 0.4) * 1.5, 5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(tipX, tipY - 1, 2.4, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
            // Held street pickup rides above the front hand, ready to hurl
            if (f.heldPickup) { ctx.save(); ctx.translate(hx + 4, hy - 16); drawPickupShape(ctx, f.heldPickup, 0.8); ctx.restore(); }
        }

        // Guard / Fakiri Parry Energy Shield Arc
        if (f.isBlocking || f.state === 'parry') {
            ctx.strokeStyle = f.state === 'parry' ? '#fde047' : '#38bdf8';
            ctx.lineWidth = f.state === 'parry' ? 5 : 3;
            ctx.beginPath();
            ctx.arc(24, shoulderY + 12, 32, -Math.PI / 2.1, Math.PI / 2.1);
            ctx.stroke();
        }

        // Crescent Anime / Arcade Motion Smear Arcs on Active Attacks!
        if (['punch', 'kick', 'air_punch', 'air_kick', 'launcher', 'sweep', 'dir_special'].includes(f.state) && f.stateTimer > 4) {
            ctx.save();
            ctx.strokeStyle = f.char.projColor;
            ctx.lineWidth = 5;
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            if (f.state === 'launcher' || (f.state === 'dir_special' && f.char.id === 'kader')) {
                ctx.arc(26, shoulderY - 10, 48, -Math.PI * 0.85, 0.2);
            } else if (f.state === 'sweep') {
                ctx.arc(38, -14, 44, -0.35, 0.55);
            } else {
                ctx.arc(36, shoulderY + 10, 42, -0.65, 0.65);
            }
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();

        // Live Hitbox / Hurtbox Frame Viewer (for Training Dojo or toggle)
        if (_showHitboxes) {
            const hurt = f.getHurtbox();
            ctx.save();
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2;
            ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
            const atk = f.getAttackHitbox();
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
        const tagY = f.y - f.height - 18;
        ctx.fillStyle = f.playerNum === 1 ? '#f42a41' : '#06b6d4';
        const p1Badge = f.isRageActive() ? '🔥 P1 (RAGE!)' : '▼ P1';
        ctx.fillText(f.playerNum === 1 ? p1Badge : (_gameMode === '2P' ? '▼ P2' : '▼ CPU'), f.x, tagY);
        ctx.restore();
}

export function createArenaRenderer(canvas) {
    const ctx = canvas.getContext('2d');

    // Snapshot-scoped read bindings refreshed on every render(snapshot) call
    let GROUND_Y = 465;
    let tick = 0;
    let bgTick = 0;
    let cameraPanX = 0;
    let crowdCheerTimer = 0;
    let lightningAlpha = 0;
    let gameMode = 'ARCADE';
    let matchState = 'SELECT';
    let selectedP1Index = 0;
    let selectedStageIndex = 0;
    let hitStopFrames = 0;
    let arcadeStageNum = 1;
    let arcadeOpponents = [];
    let isBonusStage = false;
    let arcadeScore = 0;
    let continueTimer = 10;
    let roundTimeLeft = 99;
    let screenShake = 0;
    let showHitboxes = false;
    let hazardsEnabled = true;
    let announceText = '';
    let announceSubText = '';
    let ultiCaster = null;
    let p1 = null;
    let p2 = null;
    let bonusTesla = null;
    let stageHazard = { active: false, warnTimer: 0, x: 0, vx: 0, timer: 380, kind: '', y: 0, vy: 0, warnX: 0, birds: [] };
    let stageCrates = [];
    let projectiles = [];
    let particles = [];
    let debrisList = [];
    let hitSparks = [];
    let floatingTexts = [];
    let pickups = [];
    let streetPickups = [];

    function isCampaignMode() {
        return gameMode === 'ARCADE' || gameMode === 'TOURNAMENT';
    }

    function syncSnapshot(snap) {
        GROUND_Y = snap.GROUND_Y;
        tick = snap.tick;
        bgTick = snap.bgTick;
        cameraPanX = snap.cameraPanX;
        crowdCheerTimer = snap.crowdCheerTimer;
        lightningAlpha = snap.lightningAlpha;
        gameMode = snap.gameMode;
        matchState = snap.matchState;
        selectedP1Index = snap.selectedP1Index;
        selectedStageIndex = snap.selectedStageIndex;
        hitStopFrames = snap.hitStopFrames;
        arcadeStageNum = snap.arcadeStageNum;
        arcadeOpponents = snap.arcadeOpponents;
        isBonusStage = snap.isBonusStage;
        arcadeScore = snap.arcadeScore;
        continueTimer = snap.continueTimer;
        roundTimeLeft = snap.roundTimeLeft;
        screenShake = snap.screenShake;
        showHitboxes = snap.showHitboxes;
        hazardsEnabled = snap.hazardsEnabled;
        announceText = snap.announceText;
        announceSubText = snap.announceSubText;
        ultiCaster = snap.ultiCaster;
        p1 = snap.p1;
        p2 = snap.p2;
        bonusTesla = snap.bonusTesla;
        stageHazard = snap.stageHazard;
        stageCrates = snap.stageCrates;
        projectiles = snap.projectiles;
        particles = snap.particles;
        debrisList = snap.debrisList;
        hitSparks = snap.hitSparks;
        floatingTexts = snap.floatingTexts;
        pickups = snap.pickups;
        streetPickups = snap.streetPickups;
    }

    function renderFighter(targetCtx, f) {
        renderFighterRig(targetCtx, f, { GROUND_Y, matchState, gameMode, showHitboxes, hitStopFrames });
    }

function drawHitSparks(ctx) {
    if (hitSparks.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = hitSparks.length - 1; i >= 0; i--) {
        const s = hitSparks[i];
        // particle motion stepped in MatchSession
        const prog = s.age / s.maxLife;
        if (prog >= 1.0) {
            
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
    const reducedFx = isReducedMotion();
    const p1PassiveActive = (p1.passiveFlashTimer > 0) || (typeof p1.isRageActive === 'function' && p1.isRageActive());
    if (p1PassiveActive && p1.char.passiveName) {
        const p1SubW = ctx.measureText(p1.char.passiveName).width;
        const p1Alpha = reducedFx ? 0.28 : (0.18 + Math.abs(Math.sin(bgTick * 0.2)) * 0.2);
        ctx.fillStyle = `rgba(251, 191, 36, ${p1Alpha.toFixed(3)})`;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(33, 69, p1SubW + 10, 14, 4);
        else ctx.rect(33, 69, p1SubW + 10, 14);
        ctx.fill();
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeText(p1.char.passiveName, 38, 79);
    ctx.fillStyle = p1PassiveActive ? '#fef08a' : '#fde047';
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
    const p2SubText = isBonusStage ? '75% GLASS • 50% ROOF • 25% WHEELS • 0% 4x BATTERIES!' : p2.char.passiveName;
    const p2PassiveActive = !isBonusStage && ((p2.passiveFlashTimer > 0) || (typeof p2.isRageActive === 'function' && p2.isRageActive()));
    if (p2PassiveActive && p2SubText) {
        const p2SubW = ctx.measureText(p2SubText).width;
        const p2Alpha = reducedFx ? 0.28 : (0.18 + Math.abs(Math.sin(bgTick * 0.2)) * 0.2);
        ctx.fillStyle = `rgba(56, 189, 248, ${p2Alpha.toFixed(3)})`;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(925 - p2SubW - 10, 69, p2SubW + 10, 14, 4);
        else ctx.rect(925 - p2SubW - 10, 69, p2SubW + 10, 14);
        ctx.fill();
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeText(p2SubText, 920, 79);
    ctx.fillStyle = p2PassiveActive ? '#bae6fd' : '#38bdf8';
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
        if (ratio < 0.25) {
            const pulse = 0.55 + 0.45 * Math.sin(tick * 0.35);
            ctx.save();
            ctx.strokeStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x - 1, y - 1, width + 2, 6);
            ctx.restore();
        } else {
            ctx.strokeStyle = ratio < 0.3 ? '#f43f5e' : '#38bdf8';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, width, 4);
        }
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

    function drawCrates(targetCtx) {
        stageCrates.forEach(crate => {
            if (crate.hp <= 0) return;
            targetCtx.save();
            targetCtx.fillStyle = '#92400e';
            targetCtx.fillRect(crate.x - 26, crate.y - 52, 52, 52);
            targetCtx.strokeStyle = '#fbbf24';
            targetCtx.lineWidth = 2.5;
            targetCtx.strokeRect(crate.x - 26, crate.y - 52, 52, 52);
            targetCtx.beginPath();
            targetCtx.moveTo(crate.x - 26, crate.y - 52);
            targetCtx.lineTo(crate.x + 26, crate.y);
            targetCtx.stroke();
            targetCtx.fillStyle = '#fef3c7';
            targetCtx.font = 'bold 10px Rajdhani';
            targetCtx.textAlign = 'center';
            targetCtx.fillText('চাঁদপুর কার্গো', crate.x, crate.y - 24);
            targetCtx.restore();
        });
    }

    function render(snap) {
        if (!snap || !p1 && !snap.p1) return;
        syncSnapshot(snap);

        if (matchState === 'LADDER_MAP' || matchState === 'CONTINUE') {
            drawStageBackground(ctx);
            drawHUD(ctx);
            return;
        }

        if (matchState === 'ARCADE_ENDING') {
            drawStageBackground(ctx);
            renderFighter(ctx, p1);
            drawHUD(ctx);
            return;
        }

        if (matchState === 'VS_INTRO') {
            drawStageBackground(ctx);
            renderFighter(ctx, p1);
            if (!isBonusStage && p2) renderFighter(ctx, p2);
            return;
        }

        if (matchState === 'ULTI_FREEZE') {
            drawStageBackground(ctx);
            drawCrates(ctx);
            renderFighter(ctx, p1);
            if (!isBonusStage && p2) renderFighter(ctx, p2);
            drawProjectilesAndEffects(ctx);
            drawHUD(ctx);
            return;
        }

        ctx.save();
        if (snap.trauma > 0 && !getReducedShake()) {
            const shakeMag = Math.min(4.0, snap.trauma * snap.trauma * 4.0);
            const sx = (Math.sin(snap.shakeTime * 42.0) + 0.5 * Math.sin(snap.shakeTime * 87.0)) * 0.67 * shakeMag;
            const sy = (Math.cos(snap.shakeTime * 35.0) + 0.5 * Math.cos(snap.shakeTime * 79.0)) * 0.67 * shakeMag;
            ctx.translate(sx, sy);
        }

        drawStageBackground(ctx);

        if (snap.superFlashTimer > 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
            ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);
            if (snap.superFlashCaster) {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                const burstGrad = ctx.createRadialGradient(
                    snap.superFlashCaster.x, snap.superFlashCaster.y - 120, 10,
                    snap.superFlashCaster.x, snap.superFlashCaster.y - 120, 240
                );
                burstGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
                burstGrad.addColorStop(0.35, 'rgba(251, 191, 36, 0.5)');
                burstGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
                ctx.fillStyle = burstGrad;
                ctx.beginPath();
                ctx.arc(snap.superFlashCaster.x, snap.superFlashCaster.y - 120, 240, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        renderFighter(ctx, p1);
        if (!isBonusStage && p2) renderFighter(ctx, p2);
        drawProjectilesAndEffects(ctx);
        drawHitSparks(ctx);
        ctx.restore();

        drawHUD(ctx);
    }

    function renderStage(targetCtx, snap) {
        if (snap) syncSnapshot(snap);
        drawStageBackground(targetCtx);
    }

    return { render, renderStage, renderFighter };
}
