    const AudioSys = {
      ctx: null,
      masterGain: null,
      rainNode: null,
      rainGain: null,
      bgmTimer: 0,
      bgmStep: 0,
      lastDuskPlayed: false,
      bellTimer: 0,
      mrtChimeCooldown: 0,

      unlock() {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = State.audio.muted ? 0 : State.audio.volume;
          this.masterGain.connect(this.ctx.destination);
          this.setupRain();
        }
        this.syncMaster();
        if (this.ctx && this.ctx.state === 'suspended' && !State.audio.muted) {
          this.ctx.resume().catch(() => {});
        }
      },
      syncMaster() {
        if (!this.ctx || !this.masterGain) return;
        const target = State.audio.muted ? 0 : Math.max(0, Math.min(1, State.audio.volume));
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
      },
      suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); },
      resume() { if (this.ctx && this.ctx.state === 'suspended' && !State.audio.muted) this.ctx.resume().catch(() => {}); },

      vol(mult = 1) { return State.audio.muted ? 0 : mult; },

      setupRain() {
        if (!this.ctx) return;
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          d[i] = (b0 + b1 + b2) * 0.4;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass'; flt.frequency.value = 1100;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(flt); flt.connect(g); g.connect(this.masterGain || this.ctx.destination);
        src.start();
        this.rainNode = src; this.rainGain = g;
      },

      updateAmbience(dt) {
        if (!this.ctx || !State.started) return;
        if (this.mrtChimeCooldown > 0) this.mrtChimeCooldown = Math.max(0, this.mrtChimeCooldown - dt);
        const season = Sim.getSeason();
        const wantRain = State.audio.amb && !State.audio.muted && season.key === 'monsoon';
        if (this.rainGain) {
          const target = wantRain ? this.vol(0.18) : 0;
          this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
        }
        if (State.audio.amb && !State.audio.muted && State.speed > 0) {
          this.bellTimer -= dt;
          if (this.bellTimer <= 0) {
            this.bellTimer = 9 + Math.random() * 14;
            if (TrafficSim.vehicles.length > 4) this.playRickshawBell();
          }
        }
        // Soft lo-fi midnight Dhaka pentatonic ambient pad
        if (State.audio.bgm !== false && !State.audio.muted) {
          this.bgmTimer -= dt;
          if (this.bgmTimer <= 0) {
            this.bgmTimer = 2.9;
            this.playAmbientChord();
          }
        }
        const duskAmt = Renderer.getDuskFactor();
        if (State.audio.duskChime && !State.audio.muted && duskAmt > 0.65 && !this.lastDuskPlayed) {
          this.lastDuskPlayed = true;
          this.playDuskChime();
        } else if (duskAmt < 0.3) {
          this.lastDuskPlayed = false;
        }
      },

      tone(freq, dur, type = 'sine', gain = 0.14, delay = 0) {
        if (!this.ctx || State.audio.muted || !State.audio.sfx) return;
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type; osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0001, this.vol(gain)), t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g); g.connect(this.masterGain || this.ctx.destination);
        osc.start(t); osc.stop(t + dur + 0.02);
      },

      playBuild(pitchOffset = 0) { this.tone(310 + pitchOffset * 28, 0.11, 'triangle', 0.16); },
      playError() {
        this.tone(155, 0.09, 'sawtooth', 0.09, 0);
        this.tone(110, 0.12, 'triangle', 0.1, 0.05);
      },
      playAmbientChord() {
        if (!this.ctx || State.audio.muted || State.audio.bgm === false) return;
        const chords = [
          [196.0, 246.94, 293.66], // Gmaj
          [164.81, 196.0, 246.94], // Em
          [130.81, 196.0, 246.94], // Cmaj7
          [146.83, 220.0, 293.66]  // Dsus2
        ];
        const chord = chords[this.bgmStep % chords.length];
        this.bgmStep++;
        chord.forEach((freq, idx) => {
          const t = this.ctx.currentTime + idx * 0.08;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          const flt = this.ctx.createBiquadFilter();
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, t);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(620, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(this.vol(0.022), t + 0.65);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
          o.connect(flt); flt.connect(g); g.connect(this.masterGain || this.ctx.destination);
          o.start(t); o.stop(t + 3.3);
        });
      },
      playBulldoze() {
        this.tone(135, 0.18, 'sawtooth', 0.12, 0);
        this.tone(82, 0.22, 'triangle', 0.14, 0.04);
      },
      playMrtChime() {
        if (!this.ctx || State.audio.muted || !State.audio.amb || this.mrtChimeCooldown > 0) return;
        this.mrtChimeCooldown = 6;
        this.tone(659.25, 0.14, 'sine', 0.07, 0);
        this.tone(880, 0.22, 'sine', 0.07, 0.11);
      },
      playMilestone() {
        [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, 0.28, 'triangle', 0.14, i * 0.08));
      },
      playTaxChime(pos) {
        if (pos) { this.tone(523, 0.14, 'sine', 0.11, 0); this.tone(659, 0.18, 'sine', 0.11, 0.08); }
        else { this.tone(240, 0.16, 'triangle', 0.1, 0); this.tone(200, 0.2, 'triangle', 0.1, 0.1); }
      },
      playEventPop() { this.tone(440, 0.12, 'triangle', 0.13, 0); this.tone(587, 0.18, 'triangle', 0.13, 0.09); },
      playElectionFanfare(won) {
        if (won) {
          const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
          const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
          notes.forEach((n, i) => this.tone(n, i === 5 ? 0.55 : 0.24, 'triangle', 0.15, delays[i]));
        } else {
          const notes = [392, 369.99, 311.13, 261.63];
          notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.14, i * 0.16));
        }
      },
      playRickshawBell() {
        if (!this.ctx || State.audio.muted || !State.audio.amb) return;
        [0, 0.085].forEach(d => {
          const t = this.ctx.currentTime + d;
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(2480, t);
          g.gain.setValueAtTime(Math.max(0.0001, this.vol(0.045)), t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
          o.connect(g); g.connect(this.masterGain || this.ctx.destination);
          o.start(t); o.stop(t + 0.14);
        });
      },
      playDuskChime() {
        if (!this.ctx || State.audio.muted) return;
        [293.66, 369.99, 440].forEach((n, i) => {
          const t = this.ctx.currentTime + i * 0.35;
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(n, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(this.vol(0.06), t + 0.15);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
          o.connect(g); g.connect(this.masterGain || this.ctx.destination);
          o.start(t); o.stop(t + 1.5);
        });
      }
    };

