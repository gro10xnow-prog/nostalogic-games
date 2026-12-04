/* Procedural Dhaka Office Audio Module (Tone.js) — scaffolded in Phase 1, expanded in Phase 8 */
(function (global) {
  var muted = false;

  function setMuted(next) {
    muted = Boolean(next);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function play(type) {
    if (muted || typeof global.Tone === 'undefined') return;
    try {
      if (global.Tone.context && global.Tone.context.state !== 'running') {
        global.Tone.start().catch(function () {});
      }
      var synth = new global.Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.01, decay: 0.08, sustain: 0.05, release: 0.1 },
      }).toDestination();
      if (type === 'promo') {
        synth.triggerAttackRelease('C5', '16n');
      } else if (type === 'alert') {
        synth.triggerAttackRelease('A4', '16n');
      } else {
        synth.triggerAttackRelease('E4', '32n');
      }
    } catch {
      /* Audio playback optional */
    }
  }

  global.CorporateAudio = {
    play: play,
    setMuted: setMuted,
    isMuted: isMuted,
  };
})(window);
