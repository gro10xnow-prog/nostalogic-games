/********************************************************************
 * 1. WEB AUDIO SYNTHESIZER & DESHI TABLA/DHOL PERCUSSION LOOP
 ********************************************************************/
export class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.dholEnabled = true;
        this.beatStep = 0;
        this.lastBeatTime = 0;
    }

    init() {
        if (typeof window === 'undefined') return;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Synthesizes rhythmic Deshi Tabla / Dhol beats during active combat
    updateDholLoop(timestamp, isFighting) {
        if (this.muted || !this.dholEnabled || !isFighting) return;
        if (timestamp - this.lastBeatTime < 210) return; // ~142 BPM energetic street rhythm
        this.lastBeatTime = timestamp;

        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const pattern = [1, 0, 2, 1, 0, 2, 3, 2]; // 1=Dhol Bass Ghe, 2=Tabla Na/Tin, 3=Accent Dha
            const hit = pattern[this.beatStep % pattern.length];
            this.beatStep++;

            if (hit === 1 || hit === 3) {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(hit === 3 ? 135 : 98, now);
                osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
                gain.gain.setValueAtTime(0.11, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.15);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.15);
            }
            if (hit === 2 || hit === 3) {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(430, now);
                osc.frequency.exponentialRampToValueAtTime(290, now + 0.06);
                gain.gain.setValueAtTime(0.06, now);
                gain.gain.exponentialRampToValueAtTime(0.004, now + 0.06);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.06);
            }
        } catch (e) {}
    }

    play(type) {
        if (this.muted) return;
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const jitter = 0.92 + Math.random() * 0.16;

            if (type === 'punch') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(210 * jitter, now);
                osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'kick' || type === 'sweep') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime((type === 'sweep' ? 110 : 150) * jitter, now);
                osc.frequency.exponentialRampToValueAtTime(28, now + 0.16);
                gain.gain.setValueAtTime(0.36, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.16);
            } else if (type === 'grab') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(95, now);
                osc.frequency.linearRampToValueAtTime(260, now + 0.12);
                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.14);
            } else if (type === 'dash') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(320, now);
                osc.frequency.exponentialRampToValueAtTime(90, now + 0.09);
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.09);
            } else if (type === 'block') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(540 * jitter, now);
                osc.frequency.setValueAtTime(820 * jitter, now + 0.03);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'parry') {
                // Crisp Golden Metallic Fakiri Parry Chime
                [880, 1318.5, 1760].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.03);
                    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + idx * 0.03 + 0.22);
                    gain.gain.setValueAtTime(0.3, now + idx * 0.03);
                    gain.gain.exponentialRampToValueAtTime(0.008, now + idx * 0.03 + 0.24);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.03);
                    osc.stop(now + idx * 0.03 + 0.24);
                });
            } else if (type === 'launcher') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(140, now);
                osc.frequency.exponentialRampToValueAtTime(580, now + 0.18);
                gain.gain.setValueAtTime(0.32, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.19);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.19);
            } else if (type === 'special') {
                const osc1 = this.ctx.createOscillator();
                const osc2 = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc1.type = 'sawtooth';
                osc2.type = 'sine';
                osc1.frequency.setValueAtTime(240, now);
                osc1.frequency.exponentialRampToValueAtTime(920, now + 0.25);
                osc2.frequency.setValueAtTime(1250, now);
                osc2.frequency.exponentialRampToValueAtTime(600, now + 0.3);
                gain.gain.setValueAtTime(0.32, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.32);
                osc1.connect(gain);
                osc2.connect(gain);
                gain.connect(this.ctx.destination);
                osc1.start(now);
                osc2.start(now);
                osc1.stop(now + 0.32);
                osc2.stop(now + 0.32);
            } else if (type === 'tesla_horn') {
                // Annoying high-pitched dual-tone "Bangla Tesla" Easybike horn (Peep-Peep-Peeeep!)
                [1480, 1760, 1560].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.08);
                    osc.frequency.linearRampToValueAtTime(freq * 1.08, now + idx * 0.08 + 0.07);
                    gain.gain.setValueAtTime(0.24, now + idx * 0.08);
                    gain.gain.exponentialRampToValueAtTime(0.008, now + idx * 0.08 + 0.08);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.08);
                    osc.stop(now + idx * 0.08 + 0.08);
                });
            } else if (type === 'glass_break') {
                // Shattering "TESLA - VIP" windshield & solar panel crunch
                [1920, 1420, 980, 620].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.025);
                    osc.frequency.exponentialRampToValueAtTime(180, now + idx * 0.025 + 0.12);
                    gain.gain.setValueAtTime(0.25, now + idx * 0.025);
                    gain.gain.exponentialRampToValueAtTime(0.008, now + idx * 0.025 + 0.13);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.025);
                    osc.stop(now + idx * 0.025 + 0.13);
                });
            } else if (type === 'battery_boom') {
                // Massive 4x Lead-Acid Battery Electric Detonation!
                [110, 75, 48, 880, 1320].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = idx < 3 ? 'sawtooth' : 'square';
                    osc.frequency.setValueAtTime(freq, now + (idx >= 3 ? 0.05 : 0));
                    osc.frequency.exponentialRampToValueAtTime(24, now + 0.65);
                    gain.gain.setValueAtTime(idx < 3 ? 0.38 : 0.2, now);
                    gain.gain.exponentialRampToValueAtTime(0.008, now + 0.68);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now);
                    osc.stop(now + 0.68);
                });
            } else if (type === 'ulti') {
                // Dramatic 3-Chord Siren + Brass Fanfare for Goli Finisher
                [220, 330, 440, 660].forEach((freq, i) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(freq, now + i * 0.07);
                    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + i * 0.07 + 0.45);
                    gain.gain.setValueAtTime(0.22, now + i * 0.07);
                    gain.gain.exponentialRampToValueAtTime(0.008, now + i * 0.07 + 0.48);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + i * 0.07);
                    osc.stop(now + i * 0.07 + 0.48);
                });
            } else if (type === 'jump') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(170, now);
                osc.frequency.exponentialRampToValueAtTime(440, now + 0.12);
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.12);
            } else if (type === 'bell') {
                // Authentic Rickshaw Twin Ding-Dong
                [987.77, 1318.51].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.11);
                    gain.gain.setValueAtTime(0.28, now + idx * 0.11);
                    gain.gain.exponentialRampToValueAtTime(0.008, now + idx * 0.11 + 0.4);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.11);
                    osc.stop(now + idx * 0.11 + 0.4);
                });
            } else if (type === 'horn') {
                // Deep Sadarghat Launch Horn
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(82, now);
                osc.frequency.setValueAtTime(79, now + 0.25);
                gain.gain.setValueAtTime(0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.008, now + 0.6);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.6);
            } else if (type === 'burst') {
                // Expanding cyan shockwave whoosh + bass thump
                [180, 520, 1040].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = idx === 0 ? 'sawtooth' : 'triangle';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.02);
                    osc.frequency.exponentialRampToValueAtTime(freq * 0.35, now + 0.24);
                    gain.gain.setValueAtTime(0.26, now + idx * 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.006, now + 0.26);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.02);
                    osc.stop(now + 0.26);
                });
            } else if (type === 'reflect') {
                // Rising crystal ping-back chime (higher pitch than standard parry)
                [1174.66, 1567.98, 2093.0].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.025);
                    osc.frequency.exponentialRampToValueAtTime(freq * 1.32, now + idx * 0.025 + 0.18);
                    gain.gain.setValueAtTime(0.28, now + idx * 0.025);
                    gain.gain.exponentialRampToValueAtTime(0.006, now + idx * 0.025 + 0.2);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + idx * 0.025);
                    osc.stop(now + idx * 0.025 + 0.2);
                });
            } else if (type === 'whiff_punish') {
                // Sharp brass-crack snap rewarding clean spacing
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(740, now);
                osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
                gain.gain.setValueAtTime(0.22, now);
                gain.gain.exponentialRampToValueAtTime(0.006, now + 0.12);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.12);
            } else if (type === 'cooldown') {
                // Subtle muted click when special is still recharging
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(160, now);
                osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
                gain.gain.setValueAtTime(0.09, now);
                gain.gain.exponentialRampToValueAtTime(0.004, now + 0.05);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.05);
            } else if (type === 'crowd_cheer') {
                // Dhaka street crowd roar swell via bandpass-filtered noise buffer
                const dur = 0.85;
                const bufLen = Math.floor(this.ctx.sampleRate * dur);
                const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
                const src = this.ctx.createBufferSource();
                src.buffer = buf;
                const filter = this.ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(480, now);
                filter.frequency.exponentialRampToValueAtTime(1150, now + 0.35);
                filter.frequency.exponentialRampToValueAtTime(620, now + dur);
                filter.Q.value = 0.9;
                const gain = this.ctx.createGain();
                gain.gain.setValueAtTime(0.01, now);
                gain.gain.linearRampToValueAtTime(0.18, now + 0.16);
                gain.gain.exponentialRampToValueAtTime(0.005, now + dur);
                src.connect(filter);
                filter.connect(gain);
                gain.connect(this.ctx.destination);
                src.start(now);
                src.stop(now + dur);
            } else if (type === 'ko') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(320, now);
                osc.frequency.exponentialRampToValueAtTime(32, now + 0.65);
                gain.gain.setValueAtTime(0.42, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.65);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.65);
            }
        } catch (e) {}
    }
}

export const sfx = new SoundEngine();

