/* Unified 4-Stat Economy & Station Hooks — Phase 4 */
(function (global) {
  function clamp(v) {
    return Math.max(0, Math.min(100, v));
  }

  var state = {
    idx: 0,
    kaj: 20,
    tel: 10,
    pop: 15,
    pat: 70, // Dhoirjo (0-100)
    cha: 2,
    badges: [],
    rank: 0,
    streak: 0,
    bestStreak: 0,
  };

  var officeRef = null;
  var toastFn = null;
  var renderFn = null;
  var lowDhoirjoWarned = false;

  function bind(opts) {
    officeRef = opts.office3d || null;
    toastFn = opts.showToast || null;
    renderFn = opts.onRender || null;
    syncDhoirjo();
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

  function performStationAction(stationId) {
    if (officeRef && officeRef.focusStation) {
      officeRef.focusStation(stationId);
    }
    if (stationId === 'kaj') {
      applyDelta(8, 0, 0, -6);
      if (global.CorporateAudio) global.CorporateAudio.play('kaj');
      if (toastFn) toastFn('💻 +8 KAJ · -6 Dhoirjo');
    } else if (stationId === 'cha') {
      applyDelta(-2, 0, 6, 15);
      if (global.CorporateAudio) global.CorporateAudio.play('cha');
      if (toastFn) toastFn('☕ Cha Break! +15 Dhoirjo · +6 Pop');
    } else if (stationId === 'tel') {
      applyDelta(0, 8, 2, -4);
      if (global.CorporateAudio) global.CorporateAudio.play('tel');
      if (toastFn) toastFn('🛢️ HR TEL! +8 Tel · -4 Dhoirjo');
    }
  }

  function reset() {
    state.idx = 0;
    state.kaj = 20;
    state.tel = 10;
    state.pop = 15;
    state.pat = 70;
    state.cha = 2;
    state.badges = [];
    state.rank = 0;
    state.streak = 0;
    lowDhoirjoWarned = false;
    syncDhoirjo();
    if (renderFn) renderFn();
  }

  global.CorporateEngine = {
    state: state,
    clamp: clamp,
    bind: bind,
    applyDelta: applyDelta,
    performStationAction: performStationAction,
    syncDhoirjo: syncDhoirjo,
    reset: reset,
  };
})(window);
