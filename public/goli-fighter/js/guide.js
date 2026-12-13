/********************************************************************
 * Goli Fighter — Narrative Guide & Dhaka Street Fixer ("Nadia")
 * Non-blocking comms overlay hooked into GoliEvents.
 ********************************************************************/
(function (global) {
    'use strict';

    const params = new URLSearchParams(global.location.search || '');
    if (params.get('guide') === '0') return;

    const GUIDE_MUTE_KEY = 'goli_guide_muted';
    let hideTimer = null;
    let lastBeatKey = '';

    const STAGE_BRIEFS = {
        goli: 'Puran Dhaka — watch out for rogue Bangla Teslas swerving through the lane.',
        sadarghat: 'Sadarghat — smash the cargo crates early and control the deck.',
        tsc: 'TSC — monsoon lightning strikes fast; keep your guard tight.',
        beribadh: 'Beribadh — sunset gusts lift airborne fighters, time your jump-ins.',
        diabari: 'Diabari — brace when you hear that low plane roar.',
        park: 'Shahabuddin Park — stray cricket balls fly across mid-screen.',
        lalbagh: 'Lalbagh Fort — Mughal arches, tight corners. Own the center.',
        dhanmondi32: 'Dhanmondi 32 — final showdown. Leave nothing in the tank!'
    };

    function isMuted() {
        if (typeof safeStorage !== 'undefined' && safeStorage.get) {
            return safeStorage.get(GUIDE_MUTE_KEY, '0') === '1';
        }
        return false;
    }

    function setMuted(val) {
        if (typeof safeStorage !== 'undefined' && safeStorage.set) {
            safeStorage.set(GUIDE_MUTE_KEY, val ? '1' : '0');
        }
    }

    function playCommsChirp() {
        if (isMuted()) return;
        try {
            if (typeof sfx !== 'undefined' && sfx.ctx && !sfx.muted) {
                const ctx = sfx.ctx;
                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(660, now);
                osc.frequency.exponentialRampToValueAtTime(990, now + 0.08);
                gain.gain.setValueAtTime(0.06, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.14);
            }
        } catch (e) {}
    }

    function getElements() {
        return {
            wrap: document.getElementById('guideComms'),
            card: document.getElementById('guideCommsCard'),
            tag: document.getElementById('guideCommsTag'),
            text: document.getElementById('guideCommsText'),
            btnMute: document.getElementById('btnGuideMute'),
            btnClose: document.getElementById('btnGuideClose'),
            img: document.getElementById('guidePortraitImg')
        };
    }

    function hideComms() {
        const els = getElements();
        if (!els.wrap) return;
        els.wrap.classList.remove('is-visible');
        if (hideTimer) {
            clearTimeout(hideTimer);
            hideTimer = null;
        }
    }

    function showComms(message, opts) {
        const els = getElements();
        if (!els.wrap || !els.text || isMuted()) return;
        const cfg = opts || {};
        if (cfg.beatKey && cfg.beatKey === lastBeatKey) return;
        lastBeatKey = cfg.beatKey || '';

        const mood = cfg.mood || 'hype';
        if (els.card) {
            els.card.setAttribute('data-mood', mood);
        }
        if (els.tag) {
            els.tag.textContent = cfg.tag || 'NADIA · DHAKA FIXER';
        }
        els.text.textContent = message;
        els.wrap.classList.add('is-visible');
        playCommsChirp();

        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(hideComms, cfg.duration || 5200);
    }

    function getActiveFighters() {
        const list = typeof CHARACTERS !== 'undefined' ? CHARACTERS : [];
        const p1Idx = typeof selectedP1Index !== 'undefined' ? selectedP1Index : 0;
        const p2Idx = typeof selectedP2Index !== 'undefined' ? selectedP2Index : 1;
        return {
            p1: list[p1Idx] || { name: 'Challenger', weaponName: 'Street Style' },
            p2: list[p2Idx] || { name: 'Rival', weaponName: 'Street Style' }
        };
    }

    function initGuide() {
        const els = getElements();
        if (!els.wrap) return;

        if (els.img) {
            els.img.addEventListener('error', () => {
                els.img.style.display = 'none';
                if (els.img.parentElement) els.img.parentElement.classList.add('is-fallback');
            });
        }

        if (els.btnClose) {
            els.btnClose.addEventListener('click', (e) => {
                e.stopPropagation();
                hideComms();
            });
        }

        if (els.btnMute) {
            els.btnMute.textContent = isMuted() ? 'UNMUTE' : 'MUTE';
            els.btnMute.addEventListener('click', (e) => {
                e.stopPropagation();
                const next = !isMuted();
                setMuted(next);
                els.btnMute.textContent = next ? 'UNMUTE' : 'MUTE';
                if (next) hideComms();
            });
        }

        if (typeof GoliEvents === 'undefined' || !GoliEvents.on) return;

        GoliEvents.on('screenChange', (screenName) => {
            if (screenName === 'mode') {
                showComms('Welcome to Dhaka Showdown. Pick Tournament Gauntlet to climb the live leaderboard, or 2P Versus to settle a rivalry.', {
                    mood: 'hype',
                    beatKey: 'screen:mode',
                    duration: 6000
                });
            } else if (screenName === 'select') {
                const { p1, p2 } = getActiveFighters();
                if (params.get('challenger')) {
                    showComms(`${p2.name} is waiting in the bracket. Lock your fighter and show Dhaka who runs these streets.`, {
                        mood: 'smirk',
                        beatKey: 'screen:select:challenger',
                        duration: 5500
                    });
                } else {
                    showComms(`${p1.name} is warmed up. Pick your fighter and step into the ring.`, {
                        mood: 'hype',
                        beatKey: 'screen:select',
                        duration: 4500
                    });
                }
            } else if (screenName === 'title') {
                hideComms();
            }
        });

        GoliEvents.on('matchStateChange', (payload) => {
            if (!payload || !payload.state) return;
            const state = payload.state;
            if (state === 'LADDER_MAP') {
                const stList = typeof STAGES !== 'undefined' ? STAGES : [];
                const stIdx = typeof selectedStageIndex !== 'undefined' ? selectedStageIndex : 0;
                const stage = stList[stIdx];
                const brief = (stage && STAGE_BRIEFS[stage.id]) || 'Stay sharp—every Dhaka arena has its own street hazard.';
                showComms(brief, {
                    mood: 'warning',
                    tag: 'NADIA · ARENA INTEL',
                    beatKey: 'ladder:' + (stage ? stage.id : stIdx),
                    duration: 5000
                });
            } else if (state === 'VS_INTRO') {
                const { p1, p2 } = getActiveFighters();
                showComms(`${p1.name} vs ${p2.name}! Watch the spacing and save your Josh meter for the finisher.`, {
                    mood: 'hype',
                    tag: 'NADIA · RINGSIDE',
                    beatKey: 'vs:' + p1.id + ':' + p2.id,
                    duration: 4200
                });
            }
        });

        GoliEvents.on('matchComplete', (info) => {
            if (!info) return;
            const { p1 } = getActiveFighters();
            if (info.state === 'ARCADE_ENDING') {
                showComms(`Unbelievable run! ${p1.name} just cleared the Dhaka Gauntlet with ${info.score || 0} pts. Drop that Share Card!`, {
                    mood: 'victory',
                    tag: 'NADIA · CHAMPION CALL',
                    beatKey: 'end:' + (info.score || 0),
                    duration: 7000
                });
            } else if (info.state === 'STAGE_CLEAR') {
                showComms(`Clean knockout, ${p1.name}! Catch your breath—next challenger is already stepping up.`, {
                    mood: 'victory',
                    tag: 'NADIA · RINGSIDE',
                    beatKey: 'clear:' + info.stageNum,
                    duration: 4200
                });
            } else if (info.state === 'MATCH_OVER' && !info.p1Won) {
                showComms(`Tough break. Watch their heavy startup, punish on block, and run it back.`, {
                    mood: 'warning',
                    tag: 'NADIA · CORNER ADVICE',
                    beatKey: 'loss:' + Date.now(),
                    duration: 5000
                });
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGuide);
    } else {
        initGuide();
    }

    global.GoliGuide = { showComms, hideComms };
})(window);
