/* Procedural Dhaka Office Audio Module (Tone.js) — Phase 8 */
(function (global) {
  var MUTE_KEY = 'nostalogic_corporate_muted';
  var muted = false;
  try {
    muted = Boolean(global.localStorage && global.localStorage.getItem(MUTE_KEY) === '1');
  } catch {
    muted = false;
  }

  var poly = null;
  var clickSynth = null;

  function ensureSynths() {
    if (typeof global.Tone === 'undefined') return false;
    if (!poly) {
      poly = new global.Tone.PolySynth(global.Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.01, decay: 0.14, sustain: 0.06, release: 0.2 },
      }).toDestination();
      poly.volume.value = -10;
    }
    if (!clickSynth) {
      clickSynth = new global.Tone.MembraneSynth({
        pitchDecay: 0.015,
        octaves: 3,
        envelope: { attack: 0.002, decay: 0.04, sustain: 0, release: 0.03 },
      }).toDestination();
      clickSynth.volume.value = -12;
    }
    return true;
  }

  function setMuted(next) {
    muted = Boolean(next);
    try {
      if (global.localStorage) {
        global.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      }
    } catch {
      /* storage optional */
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function play(type) {
    if (muted || !ensureSynths()) return;
    try {
      if (global.Tone.context && global.Tone.context.state !== 'running') {
        global.Tone.start().catch(function () {});
      }
      var now = global.Tone.now();
      if (type === 'kaj') {
        clickSynth.triggerAttackRelease('C3', '32n', now);
        clickSynth.triggerAttackRelease('E3', '32n', now + 0.06);
      } else if (type === 'cha') {
        poly.triggerAttackRelease(['G4', 'B4'], '8n', now);
      } else if (type === 'tel') {
        poly.triggerAttackRelease('D5', '16n', now);
        poly.triggerAttackRelease('F#5', '16n', now + 0.07);
      } else if (type === 'alert') {
        poly.triggerAttackRelease('B5', '16n', now);
        poly.triggerAttackRelease('F4', '8n', now + 0.12);
      } else if (type === 'promo') {
        poly.triggerAttackRelease('C5', '16n', now);
        poly.triggerAttackRelease('E5', '16n', now + 0.09);
        poly.triggerAttackRelease('G5', '8n', now + 0.18);
      } else {
        poly.triggerAttackRelease('E4', '32n', now);
      }
    } catch {
      /* Audio playback optional */
    }
  }

  global.CorporateAudio = {
    play: play,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
  };
})(window);
