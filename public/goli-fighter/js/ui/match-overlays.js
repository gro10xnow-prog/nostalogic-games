/********************************************************************
 * Goli Fighter — Match Overlays (VS, Matchup Strip, Victory, Moves)
 ********************************************************************/

import { CHARACTERS, STAGES } from '../data.js';
import { Fighter } from '../fighter.js';
import { renderFighterRig } from '../arena-renderer.js';
import { GROUND_Y, getDhakaStreetRank } from '../match-session.js';
import { renderFighterPortraitToDataURL, loadFighterSprite } from '../sprites.js';
import { getFighterPortrait } from '../portraits.js';
import { sfx } from '../sound.js';
import { downloadShareCard } from '../share-card.js';
import { GoliEvents, safeGetStorage, isReducedMotion } from '../utils.js';

export function initMatchOverlays({ session, screenFlow, getBroadcastState }) {
    let _showVsScreenFn = () => {};
    const finishVsIntro = () => session.finishVsIntro();

/********************************************************************
 * VS FACE-OFF SCREEN (screen 5 — presentation only)
 * The game logic owns the beat: beginVsIntro() sets matchState to
 * 'VS_INTRO' after a versus matchup is created (ARCADE stages, 1P,
 * 2P — never the BONUS Tesla stage, never TRAINING) and calls
 * window.showVsScreen(); finishVsIntro() hides the overlay and runs
 * the existing startRound() INTRO flow unchanged.
 * Both fighters are rendered LARGE with the game's own Fighter rig,
 * the identical technique as the Fighter Select hero preview and
 * the Title heroes: a fresh Fighter at game x=480, josh aura off,
 * player tag pushed off-canvas, drawn through a scale/translate
 * window so GROUND_Y lands near the canvas floor. All text comes
 * from the game's data: fighter names + specialName from
 * CHARACTERS, the arena name from STAGES, and — in ARCADE only,
 * when the player's fighter's rivalId matches the opponent — that
 * fighter's rivalBanter line, rendered as written.
 ********************************************************************/
(function () {
    var overlay = document.getElementById('vsOverlay');
    if (!overlay || typeof Fighter !== 'function' || typeof CHARACTERS === 'undefined') return;

    var els = {
        stage: document.getElementById('vsStageName'),
        canvasP1: document.getElementById('vsCanvasP1'),
        canvasP2: document.getElementById('vsCanvasP2'),
        tagP1: document.getElementById('vsTagP1'),
        tagP2: document.getElementById('vsTagP2'),
        nameP1: document.getElementById('vsNameP1'),
        nameP2: document.getElementById('vsNameP2'),
        moveP1: document.getElementById('vsMoveP1'),
        moveP2: document.getElementById('vsMoveP2'),
        banter: document.getElementById('vsBanter'),
        banterName: document.getElementById('vsBanterName'),
        banterText: document.getElementById('vsBanterText')
    };

    var tick = 12;
    var curP1 = null, curP2 = null;

    function drawVsFighter(canvas, char, playerNum, facing) {
        if (!canvas || !char) return;
        var c = canvas.getContext('2d');
        if (!c) return;
        var W = canvas.width, H = canvas.height;
        c.clearRect(0, 0, W, H);
        var shoutImg = getFighterPortrait(char.id, 'shout');
        if (shoutImg) {
            var asp = shoutImg.naturalWidth / Math.max(1, shoutImg.naturalHeight);
            var dh = Math.min(H - 12, W / Math.max(0.4, asp));
            var dw = dh * asp;
            c.save();
            c.translate(W / 2, H);
            if (facing < 0) c.scale(-1, 1);
            c.shadowColor = playerNum === 1 ? '#facc15' : '#22d3ee';
            c.shadowBlur = 22;
            c.drawImage(shoutImg, -dw / 2, -dh, dw, dh);
            c.restore();
            return;
        }
        try {
            var f = new Fighter(playerNum, char, 480, facing);
            f.josh = 0;        // no aura ring on the marquee
            f.height = 400;    // pushes the in-fight player tag off-canvas
            f.animTick = tick;
            var S = 1.0, groundCanvasY = H - 24;
            c.save();
            c.scale(S, S);
            c.translate((W / 2) / S - 480, groundCanvasY / S - GROUND_Y);
            renderFighterRig(c, f, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            c.restore();
        } catch (e) {
            // Fallback: the largest portrait render the game provides
            try {
                var img = new Image();
                img.onload = function () { c.drawImage(img, 60, 120, W - 120, (W - 120) * 88 / 160); };
                img.src = renderFighterPortraitToDataURL(char);
            } catch (e2) {}
        }
    }

    function populate() {
        if (!session.p1 || !session.p2 || !session.p1.char || !session.p2.char) return;
        curP1 = session.p1.char;
        curP2 = session.p2.char;
        els.stage.textContent = (typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex])
            ? STAGES[session.selectedStageIndex].name
            : '';
        els.tagP1.textContent = 'P1';
        els.tagP2.textContent = session.gameMode === '2P' ? 'P2' : 'CPU';
        els.nameP1.textContent = curP1.name;
        els.nameP2.textContent = curP2.name;
        els.moveP1.textContent = curP1.specialName || '';
        els.moveP2.textContent = curP2.specialName || '';
        // Rival banter strip: ARCADE only, and only when the player's
        // fighter is facing their named rival. Line rendered as written.
        var isRival = (session.gameMode === 'ARCADE' || session.gameMode === 'TOURNAMENT') && curP1.rivalId && curP1.rivalId === curP2.id && !!curP1.rivalBanter;
        if (isRival) {
            els.banterName.textContent = curP1.name + ':';
            els.banterText.textContent = curP1.rivalBanter;
            els.banter.classList.add('vs-on');
        } else {
            els.banter.classList.remove('vs-on');
            els.banterName.textContent = '';
            els.banterText.textContent = '';
        }

        // 8-Stage Story Cards (pre-fight VS overlay, bound to stage number, non-scrolling, verbatim)
        var storyCardEl = document.getElementById('vsStoryCard');
        if (storyCardEl) {
            var STORY_CARDS = {
                1: "Narrow alleyways echo with spinning bell rings. The street championship begins where every Dhaka ride starts—in the heart of Bangshal.",
                2: "River mist hangs over rocking wooden sampans. Buriganga launch horns blast as dock brawlers trade blows on the greasy loading pontoons.",
                3: "Monsoon rain drums on tea stall tarps. Under dripping umbrellas at TSC, campus street legends clash over boiling kettles and spilled cha.",
                4: "Concrete defense blocks slope to the murky riverbank. Boatmen watch from the shore as raw power shakes the Buriganga embankment.",
                5: "Turbines roar low over the perimeter fence. Kashful grass flattens under supersonic dash attacks beneath incoming international jets.",
                6: "Brick pathways and steel pergolas shade the promenade. Street grit invades diplomatic calm in an uncompromising high-stakes turf duel.",
                7: "Red stone parapets loom over the sacred Pari Bibi plaza. Ancient Mughal flags flutter as the final gate to Dhanmondi is contested.",
                8: "Night falls across shattered walls and historic rubble. Dorbesh Baba waits inside the broken fortress for the ultimate Dhaka showdown."
            };
            var curStage = (typeof session.arcadeStageNum === 'number') ? session.arcadeStageNum : (session.selectedStageIndex + 1);
            var text = STORY_CARDS[curStage] || STORY_CARDS[1];
            storyCardEl.textContent = text;
            storyCardEl.style.display = 'block';
        }
        drawVsFighter(els.canvasP1, curP1, 1, 1);
        drawVsFighter(els.canvasP2, curP2, 2, -1);

        // Live Dhaka arena backdrop behind VS diagonal crimson/cyan split
        var stObj = (typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex]) ? STAGES[session.selectedStageIndex] : null;
        if (stObj && stObj.file) {
            overlay.style.setProperty('--gf-stage-bg', `url("${stObj.file}")`);
        }
    }

    // Called by the game logic the moment a versus matchup launches.
    _showVsScreenFn = function () {
        populate();
        overlay.classList.add('vs-on');
    };

    // Tap / click anywhere on the face-off skips straight to the intro.
    overlay.addEventListener('pointerdown', function () {
        if (typeof finishVsIntro === 'function') finishVsIntro();
    });

    // Gentle idle breathing while the face-off is up (rAF throttled, only draws when vs-on)
    var reduced = isReducedMotion();
    if (!reduced) {
        var _lastVsBreath = 0;
        function vsBreathLoop(ts) {
            if (overlay.classList.contains('vs-on') && curP1 && curP2) {
                if (ts - _lastVsBreath >= 140) {
                    _lastVsBreath = ts;
                    tick += 2;
                    drawVsFighter(els.canvasP1, curP1, 1, 1);
                    drawVsFighter(els.canvasP2, curP2, 2, -1);
                }
            }
            requestAnimationFrame(vsBreathLoop);
        }
        requestAnimationFrame(vsBreathLoop);
    }
})();

(function () {
    /* ---------- Matchup strip ---------- */
    var strip = document.getElementById('matchupStrip');
    if (!strip) return;
    var nameEl = document.getElementById('msP1Name');
    var stageEl = document.getElementById('msStageName');
    var ctxEl = document.getElementById('msContext');
    var MODE_LABELS = {
        'ARCADE': 'ARCADE CAMPAIGN',
        'TOURNAMENT': 'TOURNAMENT GAUNTLET',
        '1P': '1P VS CPU',
        '2P': '2P VERSUS',
        'BONUS': 'BONUS STAGE',
        'TRAINING': 'TRAINING'
    };
    function syncStrip() {
        var fightScreen = document.getElementById('screen-fight');
        var on = !!(fightScreen && fightScreen.classList.contains('active') &&
            (session.matchState === 'INTRO' || session.matchState === 'ROUND_OVER'));
        strip.classList.toggle('ms-on', on);
        if (!on) return;
        try {
            if (nameEl) nameEl.textContent = (session.p1 && session.p1.char) ? session.p1.char.name : '';
            if (stageEl) stageEl.textContent = (typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex]) ? STAGES[session.selectedStageIndex].name : '';
            if (ctxEl) {
                if (session.gameMode === 'ARCADE' || session.gameMode === 'TOURNAMENT') ctxEl.textContent = (session.gameMode === 'TOURNAMENT' ? 'TOURNAMENT ' : 'STAGE ') + session.arcadeStageNum + '/8 · ROUND ' + session.roundNumber;
                else if (session.gameMode === 'BONUS') ctxEl.textContent = 'BONUS STAGE';
                else if (session.gameMode === 'TRAINING') ctxEl.textContent = 'TRAINING';
                else ctxEl.textContent = 'ROUND ' + session.roundNumber + ' · ' + (MODE_LABELS[session.gameMode] || session.gameMode);
            }
        } catch (e) {}
    }
    syncStrip();
    GoliEvents.on('matchStateChange', syncStrip);
    GoliEvents.on('screenChange', syncStrip);
})();

/********************************************************************
 * VICTORY SCREEN (screen 6 — presentation only)
 * Restyles the existing result moment into the Arcade Marquee Dhaka
 * winner presentation. It READS live game state only — it never
 * writes match state, scores, timers or persistence:
 *  - MATCH_OVER (1P / 2P / Training): the champion is the fighter the
 *    game itself crowned (p1.roundsWon >= 2 ? p1 : p2, the same test
 *    the flow uses); heading VICTORY, winner presented large.
 *  - ARCADE_ENDING: the run is final — the winner is P1 and the
 *    Dhaka Street Rank the flow already computes for this score
 *    (getDhakaStreetRank) is shown as a gold STAMP. This is the only
 *    state that shows a rank, exactly as the flow supports.
 *  - CONTINUE (Arcade defeat): the winner (the CPU fighter who took
 *    the match) is presented under the flow's own K.O.! result text,
 *    and the EXISTING continue countdown (continueTimer, ticked by
 *    the game loop as before) stays visible and ticking here.
 *  - The Bonus Tesla stage keeps its own canvas result flow: the
 *    overlay never appears while isBonusStage is set.
 * The winning fighter is drawn LARGE with the game's own Fighter
 * rig in its 'win' pose (the same state the game sets on the winner
 * in triggerRoundEnd), through the same scale/translate window as
 * the Title heroes, select preview and VS face-off. The quote line
 * is the winner's own winning quote from the character data (the
 * `quote` field the flow already announces with). Scores are the
 * live arcadeScore and the persisted savedTopScore.
 * Buttons proxy the EXISTING result actions by clicking the real
 * buttons, so every handler, timer and exit behaves exactly as
 * before: REMATCH (btnResetMatch — which is also the Continue
 * action while matchState is CONTINUE) and ROSTER & STAGE
 * (btnOpenSelect). The overlay never intercepts taps elsewhere, so
 * keyboard continue (ENTER / SPACE) is untouched.
 ********************************************************************/
(function () {
    var overlay = document.getElementById('victoryOverlay');
    if (!overlay || typeof Fighter !== 'function') return;

    var els = {
        hero: document.getElementById('vicHero'),
        sideTag: document.getElementById('vicSideTag'),
        canvas: document.getElementById('victoryCanvas'),
        heading: document.getElementById('vicHeading'),
        winner: document.getElementById('vicWinnerName'),
        quote: document.getElementById('vicQuote'),
        score: document.getElementById('vicScore'),
        topScore: document.getElementById('vicTopScore'),
        skillStats: document.getElementById('vicSkillStats'),
        stamp: document.getElementById('vicStamp'),
        stampGrade: document.getElementById('vicStampGrade'),
        stampTitle: document.getElementById('vicStampTitle'),
        countWrap: document.getElementById('vicCountWrap'),
        countNum: document.getElementById('vicCountNum'),
        primary: document.getElementById('btnVictoryPrimary'),
        roster: document.getElementById('btnVictoryRoster'),
        hint: document.getElementById('vicHint')
    };
    var vctx = els.canvas ? els.canvas.getContext('2d') : null;

    var tick = 12;
    var shownKey = null;   // state + winner identity currently presented
    var curWinner = null;  // { fighter, side } for the idle redraw
    var lastCount = null;

    function pad6(n) { return String(Math.max(0, n | 0)).padStart(6, '0'); }

    function topScoreVal() {
        var s = 0;
        try { if (typeof session.savedTopScore !== 'undefined') s = session.savedTopScore; } catch (e) {}
        if (!s) s = parseInt(safeGetStorage('goli_top_arcade_score', '0'), 10) || 0;
        try { if (typeof session.arcadeScore !== 'undefined' && session.arcadeScore > s) s = session.arcadeScore; } catch (e) {}
        return s;
    }

    function drawVictoryFighter() {
        if (!vctx || !curWinner || !curWinner.fighter || !curWinner.fighter.char) return;
        var canvas = els.canvas;
        var W = canvas.width, H = canvas.height;
        vctx.clearRect(0, 0, W, H);
        var ftr = curWinner.fighter;
        // Arena-floor glow + arcade lightning / radial ticks / embers behind winner
        var isP1Win = curWinner.side === 'P1';
        var accentHex = isP1Win ? '#facc15' : '#22d3ee';
        var grad = vctx.createRadialGradient(W / 2, H * 0.62, 24, W / 2, H * 0.62, 280);
        grad.addColorStop(0, isP1Win ? 'rgba(250, 204, 21, 0.36)' : 'rgba(6, 182, 212, 0.38)');
        grad.addColorStop(0.55, isP1Win ? 'rgba(244, 42, 65, 0.18)' : 'rgba(14, 165, 233, 0.16)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        vctx.fillStyle = grad;
        vctx.fillRect(0, 0, W, H);

        // Radial comic burst ticks around hero center
        vctx.save();
        vctx.translate(W / 2, H * 0.48);
        for (var rt = 0; rt < 16; rt++) {
            var ang = (rt / 16) * Math.PI * 2 + (tick * 0.015);
            vctx.rotate(ang);
            vctx.fillStyle = isP1Win ? 'rgba(250, 204, 21, 0.32)' : 'rgba(34, 211, 238, 0.30)';
            vctx.beginPath();
            vctx.moveTo(118, -3);
            vctx.lineTo(150 + ((rt % 3) * 14), 0);
            vctx.lineTo(118, 3);
            vctx.closePath();
            vctx.fill();
            vctx.rotate(-ang);
        }
        vctx.restore();

        // Stylized arcade lightning bolt slicing vertically behind winner
        if (!isReducedMotion()) {
            vctx.save();
            vctx.globalCompositeOperation = 'lighter';
            var boltShift = Math.sin(tick * 0.45) * 6;
            vctx.strokeStyle = accentHex;
            vctx.lineWidth = 10;
            vctx.globalAlpha = 0.25;
            vctx.beginPath();
            vctx.moveTo(W * 0.36 + boltShift, 0);
            vctx.lineTo(W * 0.28 + boltShift, H * 0.32);
            vctx.lineTo(W * 0.42 + boltShift, H * 0.46);
            vctx.lineTo(W * 0.32 + boltShift, H * 0.85);
            vctx.stroke();

            vctx.strokeStyle = '#fef9c3';
            vctx.lineWidth = 3;
            vctx.globalAlpha = 0.78;
            vctx.stroke();

            // Rising embers
            for (var em = 0; em < 18; em++) {
                var ex = ((em * 67 + tick * 1.4) % W);
                var ey = H - (((em * 53 + tick * 3.8) % H));
                vctx.fillStyle = (em % 2 === 0) ? '#fde047' : accentHex;
                vctx.globalAlpha = 0.35 + (em % 4) * 0.14;
                vctx.beginPath();
                vctx.arc(ex, ey, 1.5 + (em % 3), 0, Math.PI * 2);
                vctx.fill();
            }
            vctx.restore();
        }

        vctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
        vctx.fillRect(0, H - 26, W, 26);
        var vicImg = getFighterPortrait(ftr.char.id, 'victory');
        if (vicImg) {
            var vasp = vicImg.naturalWidth / Math.max(1, vicImg.naturalHeight);
            var vdh = Math.min(H - 18, (W - 24) / Math.max(0.4, vasp));
            var vdw = vdh * vasp;
            vctx.save();
            vctx.translate(W / 2, H - 14);
            if (curWinner.side === 'P2') vctx.scale(-1, 1);
            vctx.shadowColor = isP1Win ? '#facc15' : '#22d3ee';
            vctx.shadowBlur = 24;
            vctx.drawImage(vicImg, -vdw / 2, -vdh, vdw, vdh);
            vctx.restore();
            return;
        }
        try {
            var f = new Fighter(ftr.playerNum, ftr.char, 480, curWinner.side === 'P1' ? 1 : -1);
            f.josh = 0;        // no aura ring on the marquee
            f.height = 400;    // pushes the in-fight player tag off-canvas
            f.state = 'win';   // the victory pose the game itself uses
            f.animTick = tick;
            var S = 1.0, groundCanvasY = H - 30;
            vctx.save();
            vctx.scale(S, S);
            vctx.translate((W / 2) / S - 480, groundCanvasY / S - GROUND_Y);
            renderFighterRig(vctx, f, { GROUND_Y, matchState: session.matchState, gameMode: session.gameMode, showHitboxes: false });
            vctx.restore();
        } catch (e) {
            // Fallback: the largest portrait render the game provides
            try {
                var img = new Image();
                img.onload = function () { vctx.drawImage(img, 60, 130, W - 120, (W - 120) * 88 / 160); };
                img.src = renderFighterPortraitToDataURL(ftr.char);
            } catch (e2) {}
        }
    }

    // Which presentation (if any) the current result state calls for.
    // Returns null for every non-result state and for the Bonus stage.
    function currentResult() {
        try {
            if (typeof session.isBonusStage !== 'undefined' && session.isBonusStage) return null;
            if (!session.p1 || !session.p2 || !session.p1.char || !session.p2.char) return null;
            if (session.matchState === 'MATCH_OVER') {
                var champ = session.p1.roundsWon >= 2 ? session.p1 : session.p2;
                return { kind: 'match', winner: champ, side: champ === session.p1 ? 'P1' : 'P2' };
            }
            if (session.matchState === 'ARCADE_ENDING') {
                return { kind: 'ending', winner: session.p1, side: 'P1' };
            }
            if (session.matchState === 'CONTINUE') {
                return { kind: 'continue', winner: session.p2, side: 'P2' };
            }
        } catch (e) {}
        return null;
    }

    function populate(res) {
        var w = res.winner;
        var side = res.side;
        curWinner = { fighter: w, side: side };
        els.hero.setAttribute('data-side', side);
        els.sideTag.textContent = side === 'P1' ? 'P1' : (session.gameMode === '2P' ? 'P2' : 'CPU');
        els.winner.textContent = w.char.name;
        els.quote.textContent = w.char.winningQuote || w.char.quote || '';
        els.score.textContent = pad6(session.arcadeScore);
        els.topScore.textContent = pad6(topScoreVal());

        if (els.skillStats) {
            var allStats = session.skillStats || null;
            var statKey = (session.gameMode === '2P' && side === 'P2') ? 'p2' : 'p1';
            var st = allStats ? allStats[statKey] : null;
            if (st) {
                els.skillStats.innerHTML =
                    '<span class="vic-skill-pill">PARRIES <strong>' + (st.parries | 0) + '</strong></span>' +
                    '<span class="vic-skill-pill is-reflect">REFLECTS <strong>' + (st.reflects | 0) + '</strong></span>' +
                    '<span class="vic-skill-pill is-whiff">WHIFF PUNISH <strong>' + (st.whiffPunishes | 0) + '</strong></span>' +
                    '<span class="vic-skill-pill is-burst">BURSTS <strong>' + (st.bursts | 0) + '</strong></span>' +
                    '<span class="vic-skill-pill">MAX COMBO <strong>' + (st.maxCombo | 0) + '</strong></span>' +
                    (typeof session.fastestKoSec === 'number' && session.fastestKoSec > 0
                        ? '<span class="vic-skill-pill is-fast">FASTEST KO <strong>' + session.fastestKoSec + 's</strong></span>'
                        : '');
                els.skillStats.hidden = false;
            } else {
                els.skillStats.hidden = true;
            }
        }

        if (res.kind === 'continue') {
            els.heading.textContent = 'K.O.!';
            els.heading.classList.add('vic-ko');
            els.primary.textContent = 'CONTINUE';
            els.countWrap.hidden = false;
            els.stamp.hidden = true;
            els.hint.hidden = false;
            els.hint.textContent = 'The campaign is not over — continue before the count runs out!';
            lastCount = null;
        } else {
            els.heading.textContent = 'VICTORY';
            els.heading.classList.remove('vic-ko');
            els.primary.textContent = 'REMATCH';
            els.countWrap.hidden = true;
            if (res.kind === 'ending' && typeof getDhakaStreetRank === 'function') {
                var rank = getDhakaStreetRank(session.arcadeScore);
                els.stampGrade.textContent = rank.grade;
                els.stampTitle.textContent = rank.title;
                els.stamp.hidden = false;
                els.hint.hidden = false;
                els.hint.textContent = 'Press ENTER or ROSTER & STAGE to play again!';
            } else {
                els.stamp.hidden = true;
                els.hint.hidden = true;
                els.hint.textContent = '';
            }
        }
        drawVictoryFighter();
        var vicOv = document.getElementById('victoryOverlay');
        if (vicOv && typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex]) {
            var vSt = STAGES[session.selectedStageIndex];
            if (vSt.file) vicOv.style.setProperty('--gf-stage-bg', `url("${vSt.file}")`);
        }
    }

    function syncVictory() {
        var fightScreen = document.getElementById('screen-fight');
        var res = (fightScreen && fightScreen.classList.contains('active')) ? currentResult() : null;
        if (!res) {
            if (shownKey !== null) {
                shownKey = null;
                curWinner = null;
                overlay.classList.remove('vic-on');
            }
            return;
        }
        var key = res.kind + ':' + res.side + ':' + (res.winner.char ? res.winner.char.id : '');
        if (key !== shownKey) {
            shownKey = key;
            populate(res);
            overlay.classList.add('vic-on');
        } else {
            // Keep the live numbers honest while the result sits up:
            // score lines refresh, and the continue count ticks here
            // exactly as the game's own timer decrements it.
            els.score.textContent = pad6(session.arcadeScore);
            els.topScore.textContent = pad6(topScoreVal());
            if (res.kind === 'continue' && lastCount !== session.continueTimer) {
                lastCount = session.continueTimer;
                els.countNum.textContent = String(Math.max(0, session.continueTimer));
            }
        }
    }

    // The marquee buttons ARE the existing result actions: they click
    // the real header buttons, whose own handlers (game + flow) run
    // in their original order with their original behaviour.
    els.primary.addEventListener('click', function () {
        screenFlow.rematch();
    });
    els.roster.addEventListener('click', function () {
        screenFlow.openSelect();
    });
    var shareBtn = document.getElementById('btnVictoryShare');
    if (shareBtn) {
        shareBtn.addEventListener('click', function () {
            
            var charData = (curWinner && curWinner.fighter && curWinner.fighter.char)
                ? curWinner.fighter.char
                : (typeof session.p1 !== 'undefined' && session.p1 && session.p1.char ? session.p1.char : CHARACTERS[0]);
            var scoreVal = typeof session.arcadeScore !== 'undefined' ? session.arcadeScore : 0;
            var rankObj = typeof getDhakaStreetRank === 'function' ? getDhakaStreetRank(scoreVal) : { grade: 'A', title: 'DHAKA FIGHTER' };
            var statBucket = (session.skillStats && (session.gameMode === '2P' && curWinner && curWinner.side === 'P2' ? session.skillStats.p2 : session.skillStats.p1)) || null;
            downloadShareCard({
                charData: charData,
                score: scoreVal,
                mode: typeof session.gameMode !== 'undefined' ? session.gameMode : 'ARCADE',
                rank: rankObj,
                slug: charData && (charData.slug || charData.id),
                isChallenger: !!(charData && charData.isCustom),
                skillStats: statBucket,
                fastestKoSec: session.fastestKoSec,
                broadcast: typeof getBroadcastState === 'function' ? getBroadcastState() : null
            });
            if (els.hint) {
                els.hint.hidden = false;
                els.hint.textContent = '1200x630 Victory Card downloaded & challenger link copied!';
            }
        });
    }

    syncVictory();
    GoliEvents.on('matchStateChange', syncVictory);
    GoliEvents.on('screenChange', syncVictory);
    GoliEvents.on('continueTick', syncVictory);
    GoliEvents.on('scoreChange', syncVictory);

    // Gentle victory-pose breathing while the result is up (rAF throttled)
    var reduced = isReducedMotion();
    if (!reduced) {
        var _lastVicBreath = 0;
        function vicBreathLoop(ts) {
            if (overlay.classList.contains('vic-on') && curWinner) {
                if (ts - _lastVicBreath >= 140) {
                    _lastVicBreath = ts;
                    tick += 2;
                    drawVictoryFighter();
        var vicOv = document.getElementById('victoryOverlay');
        if (vicOv && typeof STAGES !== 'undefined' && STAGES[session.selectedStageIndex]) {
            var vSt = STAGES[session.selectedStageIndex];
            if (vSt.file) vicOv.style.setProperty('--gf-stage-bg', `url("${vSt.file}")`);
        }
                }
            }
            requestAnimationFrame(vicBreathLoop);
        }
        requestAnimationFrame(vicBreathLoop);
    }
})();


/********************************************************************
 * MOVE LIST (screen 7) — fighter picker + per-fighter command card.
 * Presentation only: every name, weapon and move below is read live
 * from CHARACTERS (the game's own data) and every portrait comes from
 * renderFighterPortraitToDataURL — the Fighter Select renderer.
 * Open/close behaviour is untouched: btnMoveList / btnCloseMoves /
 * TAB and the flow manager's movesReturn logic run exactly as before.
 ********************************************************************/
(function () {
    var picker = document.getElementById('movesPicker');
    var card = document.getElementById('movesFighterCard');
    if (!picker || !card || typeof CHARACTERS === 'undefined' ||
        typeof renderFighterPortraitToDataURL !== 'function') return;

    var selected = (typeof session.selectedP1Index === 'number') ? session.selectedP1Index : 0;

    function cleanTitle(t) {
        // Titles in the data carry decorative glyphs; the card shows text only.
        return String(t || '').replace(/^[^A-Za-z]+/, '');
    }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
    function chip(txt, cls) {
        return '<span class="ml-chip' + (cls ? ' ' + cls : '') + '">' + esc(txt) + '</span>';
    }
    function dirChips(c) {
        // dirInputHint in the data is 'Fwd + Special' or 'Down + Special'.
        var dir = /down/i.test(c.dirInputHint || '') ? 'DOWN' : 'FWD';
        return '<span class="ml-chiplabel">P1</span>' + chip(dir) + chip('H') +
               '<span class="ml-chiplabel">P2</span>' + chip(dir, 'alt') + chip('L', 'alt') +
               '<span class="ml-chiplabel">TOUCH</span>' + chip('DIR + SPEC', 'touch wide');
    }
    function row(kind, name, chipsHtml, note, extraCls) {
        return '<div class="ml-row' + (extraCls ? ' ' + extraCls : '') + '">' +
            '<div class="ml-row-text"><span class="ml-row-kind">' + esc(kind) + '</span>' +
            '<span class="ml-row-name">' + esc(name) + '</span>' +
            (note ? '<span class="ml-row-note">' + esc(note) + '</span>' : '') +
            '</div><div class="ml-chips">' + chipsHtml + '</div></div>';
    }

    function renderCard() {
        var c = CHARACTERS[selected];
        if (!c) return;
        card.innerHTML =
            '<div class="ml-f-head">' +
                '<img class="ml-f-portrait" alt="' + esc(c.name) + ' portrait" src="' + renderFighterPortraitToDataURL(c) + '">' +
                '<div style="min-width:0">' +
                    '<h3 class="ml-f-name">' + esc(c.name) + '</h3>' +
                    '<p class="ml-f-title">' + esc(cleanTitle(c.title)) + '</p>' +
                    '<p class="ml-f-meta">' + esc(c.banglaName) + ' · ' + esc(c.origin) + '</p>' +
                '</div>' +
            '</div>' +
            '<div class="ml-weapon"><span class="ml-weapon-label">Signature Weapon</span>' + esc(c.weaponName) + '</div>' +
            '<div class="ml-rows">' +
                row('Special', c.specialName,
                    '<span class="ml-chiplabel">P1</span>' + chip('H') +
                    '<span class="ml-chiplabel">P2</span>' + chip('L', 'alt') +
                    '<span class="ml-chiplabel">TOUCH</span>' + chip('SPEC', 'touch wide'),
                    'Spend 1 Josh bar for the EX boosted version.') +
                row('Directional Special · ' + (c.dirInputHint || ''), c.dirSpecialName, dirChips(c)) +
                row('Ultimate', c.ultiName,
                    '<span class="ml-chiplabel">P1</span>' + chip('Y') +
                    '<span class="ml-chiplabel">P2</span>' + chip('P', 'alt') +
                    '<span class="ml-chiplabel">TOUCH</span>' + chip('ULTI', 'touch wide'),
                    '3-Bar Goli Finisher — fires at 100% Josh.', 'ml-row-ulti') +
                row('Passive', c.passiveName, chip('ALWAYS ON', 'wide')) +
            '</div>';
        picker.querySelectorAll('.ml-pick').forEach(function (btn, i) {
            var on = i === selected;
            btn.classList.toggle('is-sel', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function renderPicker() {
        picker.innerHTML = '';
        CHARACTERS.forEach(function (c, i) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ml-pick';
            btn.setAttribute('aria-pressed', 'false');
            btn.setAttribute('aria-label', 'Show moves for ' + c.name);
            var img = document.createElement('img');
            img.alt = '';
            img.src = renderFighterPortraitToDataURL(c);
            var label = document.createElement('span');
            label.textContent = c.name;
            btn.appendChild(img);
            btn.appendChild(label);
            btn.addEventListener('click', function () {
                selected = i;
                renderCard();
                if (typeof sfx !== 'undefined' && sfx && typeof sfx.play === 'function') sfx.play('block');
            });
            picker.appendChild(btn);
        });
        picker.querySelectorAll('.ml-pick').forEach(function (btn, i) {
            var on = i === selected;
            btn.classList.toggle('is-sel', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    var _movesRefreshTimer = null;
    GoliEvents.on('screenChange', function (scr) {
        if (scr === 'moves') {
            CHARACTERS.forEach(function (c) { loadFighterSprite(c.id); });
            renderPicker();
            renderCard();
        }
    });
    GoliEvents.on('spriteLoaded', function () {
        var el = document.getElementById('screen-moves');
        if (!el || !el.classList.contains('active')) return;
        if (_movesRefreshTimer) clearTimeout(_movesRefreshTimer);
        _movesRefreshTimer = setTimeout(function () {
            _movesRefreshTimer = null;
            renderPicker();
            renderCard();
        }, 60);
    });

    renderPicker();
    renderCard();
})();


    session.on('vsIntro', () => {
        if (typeof _showVsScreenFn === 'function') _showVsScreenFn();
    });
    session.on('vsIntroEnd', () => {
        const ov = document.getElementById('vsOverlay');
        if (ov) ov.classList.remove('vs-on');
    });
}
