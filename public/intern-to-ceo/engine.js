/* Unified 4-Stat Economy & 30s Hybrid Shift Loop — Phase 5 */
(function (global) {
  function clamp(v) {
    return Math.max(0, Math.min(100, v));
  }

  var SHIFT_GOALS = [
    { id: 'kaj2', text: 'Do 2 KAJ', check: function (s) { return s.kaj >= 2; } },
    { id: 'kaj_tel', text: '2 KAJ + 1 TEL', check: function (s) { return s.kaj >= 2 && s.tel >= 1; } },
    { id: 'cha_kaj', text: '1 CHA + 2 KAJ', check: function (s) { return s.cha >= 1 && s.kaj >= 2; } },
  ];

  var BEST_KEY = 'nostalogic_corporate_best';

  function getBestProgress() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(BEST_KEY);
      return raw ? JSON.parse(raw) : { bestRank: 0, bestStreak: 0 };
    } catch {
      return { bestRank: 0, bestStreak: 0 };
    }
  }

  function saveBestProgress() {
    try {
      if (!global.localStorage) return;
      var prev = getBestProgress();
      var next = {
        bestRank: Math.max(prev.bestRank || 0, state.rank || 0),
        bestStreak: Math.max(prev.bestStreak || 0, state.bestStreak || 0),
      };
      global.localStorage.setItem(BEST_KEY, JSON.stringify(next));
    } catch {
      /* storage optional */
    }
  }

  function computeEffectiveRank(chapterIdx, rankAfterArr) {
    var baseRank = (rankAfterArr && rankAfterArr[chapterIdx]) || 0;
    if (state.pat <= 0) return baseRank;
    var power = state.kaj + state.tel + state.pop;
    var bonus = power >= 120 + baseRank * 18 ? 1 : 0;
    return Math.min(7, Math.max(state.rank, baseRank + bonus));
  }

  var state = {
    idx: 0,
    kaj: 20,
    tel: 10,
    pop: 15,
    pat: 70,
    cha: 2,
    badges: [],
    rank: 0,
    streak: 0,
    bestStreak: 0,
  };

  var shift = {
    active: false,
    timeLeft: 30,
    goalIdx: 0,
    counts: { kaj: 0, cha: 0, tel: 0 },
    mdActive: false,
    mdResolved: false,
    timerId: 0,
    mdTimeoutId: 0,
  };

  var runId = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  var claimedMilestones = {};

  function claimMilestone(milestoneKey, credits, summary) {
    if (claimedMilestones[milestoneKey]) return Promise.resolve({ awarded: 0, duplicate: true });
    claimedMilestones[milestoneKey] = true;
    if (!global.NostalogicBridge || !global.NostalogicBridge.claimReward) {
      return Promise.resolve({ awarded: 0, signedIn: false });
    }
    var matchKey = 'corp_' + runId + '_' + milestoneKey;
    return global.NostalogicBridge.claimReward('intern-to-ceo', credits, matchKey, null, summary || {}).then(function (res) {
      if (res && res.awarded > 0 && toastFn) {
        toastFn('🪙 +' + res.awarded + ' Won Cr added to One Wallet!');
      }
      return res;
    });
  }

  var officeRef = null;
  var toastFn = null;
  var renderFn = null;
  var shiftUiFn = null;
  var lowDhoirjoWarned = false;

  function bind(opts) {
    officeRef = opts.office3d || null;
    toastFn = opts.showToast || null;
    renderFn = opts.onRender || null;
    shiftUiFn = opts.onShiftUpdate || null;

    if (officeRef && officeRef.setOnBossHit) {
      officeRef.setOnBossHit(function () {
        if (!shift.active) return;
        applyDelta(0, 0, -3, -10);
        if (toastFn) toastFn('🚨 Boss Barricade! -10 Dhoirjo!');
        if (global.CorporateAudio) global.CorporateAudio.play('alert');
      });
    }
    if (officeRef && officeRef.setDifficulty) {
      officeRef.setDifficulty(state.rank);
    }
    syncDhoirjo();
    emitShiftUi();
  }

  function emitShiftUi() {
    if (shiftUiFn) {
      shiftUiFn({
        active: shift.active,
        timeLeft: shift.timeLeft,
        goal: SHIFT_GOALS[shift.goalIdx],
        counts: shift.counts,
        mdActive: shift.mdActive,
        streak: state.streak,
      });
    }
  }

  function syncDhoirjo() {
    if (officeRef && officeRef.setDhoirjo) {
      officeRef.setDhoirjo(state.pat);
    }
    if (state.pat < 30 && !lowDhoirjoWarned) {
      lowDhoirjoWarned = true;
      if (toastFn) toastFn('😰 Dhoirjo kom! Cha Break nao!');
      if (global.CorporateAudio) global.CorporateAudio.play('alert');
    } else if (state.pat >= 35) {
      lowDhoirjoWarned = false;
    }
  }

  function applyDelta(dk, dtl, dpp, dpt) {
    state.kaj = clamp(state.kaj + (dk || 0));
    state.tel = clamp(state.tel + (dtl || 0));
    state.pop = clamp(state.pop + (dpp || 0));
    state.pat = clamp(state.pat + (dpt || 0));
    syncDhoirjo();
    if (renderFn) renderFn();
  }

  function triggerMdSirEvent() {
    if (!shift.active || shift.mdActive) return;
    shift.mdActive = true;
    shift.mdResolved = false;
    if (officeRef && officeRef.setMdAlert) officeRef.setMdAlert(true);
    if (global.CorporateAudio) global.CorporateAudio.play('alert');
    emitShiftUi();

    shift.mdTimeoutId = global.setTimeout(function () {
      if (shift.mdActive && !shift.mdResolved) {
        shift.mdActive = false;
        if (officeRef && officeRef.setMdAlert) officeRef.setMdAlert(false);
        applyDelta(0, -4, 0, -12);
        if (toastFn) toastFn('😤 MD Sir caught you idle! -12 Dhoirjo');
        emitShiftUi();
      }
    }, 4500);
  }

  function startShift() {
    if (shift.active) return;
    shift.active = true;
    shift.timeLeft = 30;
    shift.counts = { kaj: 0, cha: 0, tel: 0 };
    shift.mdActive = false;
    shift.mdResolved = false;
    shift.goalIdx = state.idx % SHIFT_GOALS.length;
    if (toastFn) toastFn('⏱️ 30s Shift Started: ' + SHIFT_GOALS[shift.goalIdx].text);
    emitShiftUi();

    shift.timerId = global.setInterval(function () {
      shift.timeLeft -= 1;
      if (shift.timeLeft === 16) {
        triggerMdSirEvent();
      }
      if (shift.timeLeft <= 0) {
        endShift();
      } else {
        emitShiftUi();
      }
    }, 1000);
  }

  function endShift() {
    if (!shift.active) return;
    shift.active = false;
    shift.mdActive = false;
    if (shift.timerId) global.clearInterval(shift.timerId);
    if (shift.mdTimeoutId) global.clearTimeout(shift.mdTimeoutId);
    if (officeRef && officeRef.setMdAlert) officeRef.setMdAlert(false);

    var goal = SHIFT_GOALS[shift.goalIdx];
    var goalMet = goal.check(shift.counts);
    if (goalMet) {
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      saveBestProgress();
      applyDelta(5, 5, 5, 5);
      if (state.streak >= 2) {
        claimMilestone('streak2', 2, { streak: state.streak, rank: state.rank });
      }
      if (global.CorporateAudio) global.CorporateAudio.play('promo');
      if (toastFn) toastFn('🔥 Shift Complete! Streak ' + state.streak + ' — Ebar Boardroom Dilemma!');
    } else {
      state.streak = 0;
      if (toastFn) toastFn('⏱️ Shift Ended! Ebar nicher Situation solve koro.');
    }
    emitShiftUi();
  }

  function performStationAction(stationId) {
    if (officeRef && officeRef.focusStation) {
      officeRef.focusStation(stationId);
    }
    if (shift.active) {
      shift.counts[stationId] = (shift.counts[stationId] || 0) + 1;
      if (shift.mdActive && !shift.mdResolved && (stationId === 'kaj' || stationId === 'tel')) {
        shift.mdResolved = true;
        shift.mdActive = false;
        if (shift.mdTimeoutId) global.clearTimeout(shift.mdTimeoutId);
        if (officeRef && officeRef.setMdAlert) officeRef.setMdAlert(false);
        applyDelta(0, 12, 0, 0);
        if (toastFn) toastFn('⭐ Double TEL Bonus! MD Sir impressed! +12 Tel');
      }
    }

    if (stationId === 'kaj') {
      applyDelta(8, 0, 0, -6);
      if (global.CorporateAudio) global.CorporateAudio.play('kaj');
      if (toastFn && !shift.mdResolved) toastFn('💻 +8 KAJ · -6 Dhoirjo');
    } else if (stationId === 'cha') {
      applyDelta(-2, 0, 6, 15);
      if (global.CorporateAudio) global.CorporateAudio.play('cha');
      if (toastFn) toastFn('☕ Cha Break! +15 Dhoirjo · +6 Pop');
    } else if (stationId === 'tel') {
      applyDelta(0, 8, 2, -4);
      if (global.CorporateAudio) global.CorporateAudio.play('tel');
      if (toastFn && !shift.mdResolved) toastFn('🛢️ HR TEL! +8 Tel · -4 Dhoirjo');
    }
    emitShiftUi();
  }

  function reset() {
    if (shift.timerId) global.clearInterval(shift.timerId);
    if (shift.mdTimeoutId) global.clearTimeout(shift.mdTimeoutId);
    shift.active = false;
    shift.timeLeft = 30;
    shift.mdActive = false;
    state.idx = 0;
    state.kaj = 20;
    state.tel = 10;
    state.pop = 15;
    state.pat = 70;
    state.cha = 2;
    state.badges = [];
    state.rank = 0;
    state.streak = 0;
    runId = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    claimedMilestones = {};
    lowDhoirjoWarned = false;
    if (officeRef && officeRef.setDifficulty) {
      officeRef.setDifficulty(state.rank);
    }
    syncDhoirjo();
    emitShiftUi();
    if (renderFn) renderFn();
  }

  global.CorporateEngine = {
    state: state,
    clamp: clamp,
    bind: bind,
    startShift: startShift,
    endShift: endShift,
    applyDelta: applyDelta,
    performStationAction: performStationAction,
    syncDhoirjo: syncDhoirjo,
    computeEffectiveRank: computeEffectiveRank,
    saveBestProgress: saveBestProgress,
    getBestProgress: getBestProgress,
    claimMilestone: claimMilestone,
    reset: reset,
  };
})(window);
