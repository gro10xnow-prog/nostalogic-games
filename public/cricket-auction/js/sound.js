/**
 * Global Cricket Champions League — Procedural Web Audio Cricket SFX
 */

const MUTE_KEY = 'ccl_muted_v1';

function createCricketAudio() {
  let ctx = null;
  let muted = false;
  try { muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1'; } catch {}

  function ensure() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(ac, f0, f1, dur, type = 'sine', gain = 0.08, delay = 0) {
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(ac, dur, freq, gain = 0.08, delay = 0) {
    const buf = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * dur)), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    const g = ac.createGain(); const t0 = ac.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t0); src.stop(t0 + dur + 0.02);
  }

  return {
    unlock: () => { ensure(); },
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {}
      return muted;
    },
    play(type, opts = {}) {
      if (muted) return;
      const ac = ensure();
      if (!ac) return;
      try {
        if (type === 'gavel_tap') { tone(ac, 260, 100, 0.09, 'triangle', 0.14); noise(ac, 0.04, 950, 0.06); }
        else if (type === 'bid_raise') { const b = 430 + Math.min(10, Number(opts.bidsCount) || 1) * 38; tone(ac, b, b * 1.2, 0.09, 'triangle', 0.08); }
        else if (type === 'anti_snipe') { tone(ac, 800, 620, 0.09, 'sawtooth', 0.07, 0); tone(ac, 980, 760, 0.11, 'sawtooth', 0.08, 0.11); }
        else if (type === 'going_once') { tone(ac, 360, 290, 0.08, 'square', 0.05); }
        else if (type === 'sold') {
          tone(ac, 190, 60, 0.16, 'triangle', 0.2);
          noise(ac, opts.big ? 0.7 : 0.35, 1300, opts.big ? 0.09 : 0.05, 0.08);
          if (opts.big) tone(ac, 523.25, 783.99, 0.26, 'triangle', 0.07, 0.1);
        }
        else if (type === 'unsold') { tone(ac, 220, 125, 0.2, 'sine', 0.07); }
        else if (type === 'bat_crack') { noise(ac, 0.045, 2200, 0.14); tone(ac, 680, 220, 0.06, 'triangle', 0.1); noise(ac, 0.45, 1200, 0.07, 0.05); }
        else if (type === 'wicket_roar') { noise(ac, 0.06, 1500, 0.12); noise(ac, 0.65, 1050, 0.1, 0.05); tone(ac, 320, 180, 0.14, 'square', 0.06); }
        else if (type === 'crowd_cheer') { noise(ac, 0.75, 1350, 0.09); }
        else if (type === 'champion') {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, f, f, 0.32, 'triangle', 0.09, i * 0.11));
          noise(ac, 0.9, 1450, 0.09, 0.2);
        }
      } catch {}
    }
  };
}

export const sfx = createCricketAudio();
