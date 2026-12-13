const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const TRACKS = {
  title: {
    bpm: 72, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [50, 53, 57, 60]],
    bass: [0, null, null, null, null, null, 7, null], arp: [0, null, 2, null, 1, null, 3, null],
    pad: 0.05, bassV: 0.1, arpV: 0.05, hat: null,
  },
  drive: {
    bpm: 112, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    bass: [0, 0, null, 0, null, 7, 0, null], arp: [0, 1, 2, 1, 0, 2, 1, 2],
    pad: 0.035, bassV: 0.16, arpV: 0.07, hat: [1, 0, 1, 0, 1, 0, 1, 1],
  },
  depot: {
    bpm: 92, chords: [[50, 53, 57, 60], [49, 52, 56, 59], [48, 51, 55, 58], [45, 49, 52, 55]],
    bass: [0, null, null, 0, null, null, 5, null], arp: [null, 2, null, 1, null, 3, null, 2],
    pad: 0.03, bassV: 0.13, arpV: 0.05, hat: [0, 0, 0, 1, 0, 0, 0, 1],
  },
  void: {
    bpm: 84, chords: [[50, 53, 57, 60], [46, 50, 53, 57], [43, 46, 50, 53], [45, 49, 52, 56]],
    bass: [0, null, null, null, 0, null, -2, null], arp: [0, null, 2, null, 3, null, 2, null],
    pad: 0.055, bassV: 0.12, arpV: 0.05, hat: null,
  },
  boss: {
    bpm: 124, chords: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]],
    bass: [0, 0, 0, null, 0, 0, 7, null], arp: [0, 1, 2, 1, 2, 1, 0, 2],
    pad: 0.03, bassV: 0.17, arpV: 0.06, hat: [1, 1, 0, 1, 1, 0, 1, 1],
  },
  ending: {
    bpm: 70, chords: [[53, 57, 60, 64], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]],
    bass: [0, null, null, null, 7, null, null, null], arp: [0, 2, 3, 2, 1, 3, 2, 1],
    pad: 0.055, bassV: 0.1, arpV: 0.045, hat: null,
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('cosmic-errand-muted') === '1';
    this.trackName = null;
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.ducked = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.55;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    this.noiseBuf = this.makeNoise(1.2);
    this.timer = setInterval(() => this.schedule(), 30);
  }

  makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('cosmic-errand-muted', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMusic(name) {
    if (!this.ctx) { this.trackName = name; return; }
    if (this.trackName === name) return;
    this.trackName = name;
    this.track = TRACKS[name] || null;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
  }

  schedule() {
    if (!this.ctx || !this.track || this.ctx.state !== 'running') return;
    const spb = 60 / this.track.bpm;
    const stepDur = spb / 2;
    while (this.nextTime < this.ctx.currentTime + 0.15) {
      this.playStep(this.track, this.step, this.nextTime, stepDur);
      this.step++;
      this.nextTime += stepDur;
    }
  }

  playStep(t, step, when, sd) {
    const bar = Math.floor(step / 8);
    const chord = t.chords[bar % t.chords.length];
    const s8 = step % 8;
    const root = chord[0] - 12;
    if (s8 === 0) {
      chord.forEach((n, i) => {
        this.pad(mtof(n), when, sd * 8 * 0.98, t.pad * (i === 0 ? 1 : 0.7));
      });
    }
    const b = t.bass[s8];
    if (b !== null && b !== undefined) {
      this.bass(mtof(root + b), when, sd * (s8 === 3 || s8 === 7 ? 0.7 : 0.5), t.bassV);
    }
    const a = t.arp[s8];
    if (a !== null && a !== undefined) {
      const n = chord[a % chord.length] + 12;
      this.pluck(mtof(n), when, sd * 0.9, t.arpV);
    }
    if (t.hat && t.hat[s8]) {
      this.hat(when, 0.018);
    }
  }

  pad(freq, when, dur, vol) {
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.value = freq;
    o2.frequency.value = freq * 1.005;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.5);
    g.gain.setValueAtTime(vol, when + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    o1.connect(g); o2.connect(g); g.connect(f); f.connect(this.musicGain);
    o1.start(when); o2.start(when);
    o1.stop(when + dur + 0.05); o2.stop(when + dur + 0.05);
  }

  bass(freq, when, dur, vol) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(this.musicGain);
    o.start(when); o.stop(when + dur + 0.02);
  }

  pluck(freq, when, dur, vol) {
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2600, when);
    f.frequency.exponentialRampToValueAtTime(700, when + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(f); f.connect(g); g.connect(this.musicGain);
    o.start(when); o.stop(when + dur + 0.02);
  }

  hat(when, vol) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    src.connect(f); f.connect(g); g.connect(this.musicGain);
    src.start(when); src.stop(when + 0.06);
  }

  // ---------- SFX ----------
  tone({ freq = 440, freqEnd = null, dur = 0.18, type = 'sine', vol = 0.25, attack = 0.006, when = 0, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.2, vol = 0.2, filter = 'lowpass', freq = 1200, freqEnd = null, q = 0.8, when = 0, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  play(name, opts = {}) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'click':
        this.tone({ freq: 620, dur: 0.06, type: 'square', vol: 0.06 });
        break;
      case 'collect': {
        const k = opts.combo || 0;
        const base = 660 * Math.pow(2, Math.min(k, 12) / 24);
        this.tone({ freq: base, freqEnd: base * 1.5, dur: 0.1, type: 'sine', vol: 0.14 });
        this.tone({ freq: base * 2, dur: 0.06, type: 'triangle', vol: 0.05, delay: 0.03 });
        break;
      }
      case 'hit':
        this.noise({ dur: 0.3, vol: 0.3, freq: 1800, freqEnd: 120 });
        this.tone({ freq: 160, freqEnd: 45, dur: 0.35, type: 'sawtooth', vol: 0.22 });
        break;
      case 'explode':
        this.noise({ dur: 0.6, vol: 0.3, freq: 900, freqEnd: 60 });
        this.tone({ freq: 90, freqEnd: 35, dur: 0.5, type: 'triangle', vol: 0.18 });
        break;
      case 'whoosh':
        this.noise({ dur: 0.4, vol: 0.1, filter: 'bandpass', freq: 400, freqEnd: 2400, q: 1.4 });
        break;
      case 'alert':
        this.tone({ freq: 880, dur: 0.12, type: 'square', vol: 0.09 });
        this.tone({ freq: 660, dur: 0.14, type: 'square', vol: 0.09, delay: 0.14 });
        break;
      case 'caught':
        this.tone({ freq: 320, freqEnd: 80, dur: 0.7, type: 'sawtooth', vol: 0.16 });
        this.noise({ dur: 0.4, vol: 0.12, freq: 800, freqEnd: 200 });
        break;
      case 'form':
        this.noise({ dur: 0.12, vol: 0.1, filter: 'highpass', freq: 2500 });
        this.tone({ freq: 880, dur: 0.18, type: 'triangle', vol: 0.1 });
        this.tone({ freq: 1320, dur: 0.25, type: 'sine', vol: 0.09, delay: 0.08 });
        break;
      case 'chute':
        this.noise({ dur: 0.9, vol: 0.18, filter: 'bandpass', freq: 300, freqEnd: 3000, q: 2 });
        this.tone({ freq: 200, freqEnd: 900, dur: 0.8, type: 'sine', vol: 0.08 });
        break;
      case 'hug':
        this.tone({ freq: 120, freqEnd: 50, dur: 0.6, type: 'sine', vol: 0.3 });
        this.tone({ freq: 240, dur: 0.8, type: 'triangle', vol: 0.1 });
        this.tone({ freq: 360, dur: 0.9, type: 'sine', vol: 0.07, delay: 0.05 });
        break;
      case 'slam':
        this.noise({ dur: 0.35, vol: 0.22, freq: 500, freqEnd: 80 });
        this.tone({ freq: 70, freqEnd: 30, dur: 0.35, type: 'sine', vol: 0.25 });
        break;
      case 'telegraph':
        this.tone({ freq: 1400, dur: 0.1, type: 'sine', vol: 0.04 });
        break;
      case 'sparkle':
        [0, 4, 7, 12, 16].forEach((n, i) => this.tone({ freq: mtof(72 + n), dur: 0.25, type: 'sine', vol: 0.08, delay: i * 0.06 }));
        break;
      case 'success':
        [0, 4, 7, 12].forEach((n, i) => this.tone({ freq: mtof(60 + n), dur: 0.4, type: 'triangle', vol: 0.12, delay: i * 0.1 }));
        break;
      case 'delivery':
        [0, 7, 12, 16, 19].forEach((n, i) => this.tone({ freq: mtof(60 + n), dur: 0.5, type: 'sine', vol: 0.12, delay: i * 0.11 }));
        this.noise({ dur: 0.5, vol: 0.08, filter: 'highpass', freq: 4000, delay: 0.3 });
        break;
      case 'sad':
        [0, -3, -7].forEach((n, i) => this.tone({ freq: mtof(57 + n), dur: 1.4, type: 'triangle', vol: 0.12, delay: i * 0.28 }));
        break;
      case 'blow':
        this.noise({ dur: 0.7, vol: 0.14, filter: 'bandpass', freq: 600, freqEnd: 200, q: 0.7 });
        break;
      case 'wish':
        [0, 5, 9, 12, 17, 21].forEach((n, i) => this.tone({ freq: mtof(65 + n), dur: 1.6, type: 'sine', vol: 0.08, delay: i * 0.12 }));
        break;
      case 'tick':
        this.tone({ freq: 1200, dur: 0.04, type: 'square', vol: 0.05 });
        break;
      case 'stamp':
        this.noise({ dur: 0.1, vol: 0.15, freq: 600, freqEnd: 200 });
        this.tone({ freq: 220, freqEnd: 110, dur: 0.12, type: 'square', vol: 0.1 });
        break;
      case 'heart':
        this.tone({ freq: mtof(76), dur: 0.5, type: 'sine', vol: 0.1 });
        this.tone({ freq: mtof(83), dur: 0.6, type: 'sine', vol: 0.08, delay: 0.12 });
        break;
      default:
        break;
    }
  }
}
