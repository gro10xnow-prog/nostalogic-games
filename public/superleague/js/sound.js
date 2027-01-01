/**
 * The Super League — Procedural Web Audio SFX Engine (Zero external MP3 bloat)
 */

const MUTE_KEY = 'sl_muted_v1';

function createSoundEngine() {
  let ctx = null;
  let muted = false;
  try {
    muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
  } catch {}

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(ac, freq, endFreq, dur, type = 'sine', gain = 0.08, delay = 0) {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(ac, dur, filterFreq, gain = 0.08, delay = 0) {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;
    const g = ac.createGain();
    const t0 = ac.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function play(type, opts = {}) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;

    try {
      if (type === 'gavel_tap') {
        tone(ac, 240, 95, 0.09, 'triangle', 0.14);
        noiseBurst(ac, 0.05, 900, 0.06);
      } else if (type === 'bid_raise') {
        const heat = Math.min(10, Number(opts.bidsCount) || 1);
        const base = 420 + heat * 36;
        tone(ac, base, base * 1.18, 0.09, 'triangle', 0.08);
      } else if (type === 'anti_snipe') {
        tone(ac, 780, 620, 0.09, 'sawtooth', 0.07, 0);
        tone(ac, 960, 740, 0.11, 'sawtooth', 0.08, 0.11);
      } else if (type === 'going_once') {
        tone(ac, 360, 300, 0.08, 'square', 0.05);
      } else if (type === 'sold') {
        tone(ac, 180, 62, 0.16, 'triangle', 0.2);
        noiseBurst(ac, 0.07, 1100, 0.12);
        const big = Boolean(opts.big);
        noiseBurst(ac, big ? 0.65 : 0.35, 1400, big ? 0.09 : 0.05, 0.08);
        if (big) tone(ac, 523.25, 659.25, 0.28, 'triangle', 0.07, 0.1);
      } else if (type === 'unsold') {
        tone(ac, 220, 120, 0.22, 'sine', 0.08);
      } else if (type === 'whistle') {
        tone(ac, 2600, 2400, 0.22, 'sine', 0.06, 0);
        tone(ac, 2750, 2550, 0.18, 'sine', 0.04, 0.04);
      } else if (type === 'goal') {
        noiseBurst(ac, 0.5, 1200, 0.08);
        tone(ac, 440, 660, 0.16, 'triangle', 0.07);
      } else if (type === 'champion') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          tone(ac, f, f, 0.32, 'triangle', 0.09, idx * 0.11);
        });
        noiseBurst(ac, 0.9, 1500, 0.08, 0.2);
      }
    } catch {}
  }

  return {
    unlock: () => { ensureContext(); },
    play,
    isMuted: () => muted,
    setMuted: (flag) => {
      muted = Boolean(flag);
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {}
      return muted;
    },
    toggleMute: () => {
      muted = !muted;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {}
      return muted;
    }
  };
}

export const sfx = createSoundEngine();
