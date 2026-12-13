/* Tiny procedural music + sfx engine. No assets, all oscillators. */
const A4 = 440;
const mtof = (m) => A4 * Math.pow(2, (m - 69) / 12);

const TRACKS = {
  title: {
    bpm: 100,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 65], [55, 59, 62, 65]],
    arp: [0, 2, 1, 3, 2, 1, 0, 2, 1, 3, 2, 1, 0, 2, 3, 1],
    arpOct: 12,
    arpEvery: 2,
    bass: [60, null, null, null, null, null, null, null, 57, null, null, null, null, null, null, null],
    kick: [0, 8],
    snare: [4, 12],
    hat: [2, 6, 10, 14],
    pad: true,
    swing: 0.0,
    arpVol: .045,
    padVol: .03,
  },
  meadow: {
    bpm: 112,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 65], [55, 59, 62, 65]],
    arp: [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 0, 1, 2],
    arpOct: 12,
    arpEvery: 1,
    bass: [60, null, 60, null, 57, null, 57, null, 53, null, 53, null, 55, null, 55, null],
    kick: [0, 8],
    snare: [4, 12],
    hat: [2, 6, 10, 14],
    pad: true,
    arpVol: .035,
    padVol: .028,
  },
  battle: {
    bpm: 138,
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [50, 53, 57, 60]],
    arp: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3],
    arpOct: 12,
    arpEvery: 1,
    bass: [45, null, 45, null, 45, null, 45, null, 41, null, 41, null, 43, null, 43, null],
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    hat: [1, 3, 5, 7, 9, 11, 13, 15],
    pad: true,
    arpVol: .032,
    padVol: .022,
    battle: true,
  },
  puzzle: {
    bpm: 82,
    chords: [[50, 53, 57, 60], [55, 58, 62, 65], [46, 50, 53, 57], [48, 52, 55, 59]],
    arp: [0, -1, 2, -1, 1, -1, 3, -1, 0, -1, 2, -1, 1, -1, 3, -1],
    arpOct: 24,
    arpEvery: 1,
    bass: [38, null, null, null, null, null, null, null, 43, null, null, null, null, null, null, null],
    kick: [],
    snare: [],
    hat: [],
    pad: true,
    arpVol: .05,
    padVol: .04,
    bell: true,
  },
  boss: {
    bpm: 148,
    chords: [[50, 53, 57, 60], [46, 50, 53, 57], [43, 47, 50, 54], [45, 49, 52, 55]],
    arp: [0, 2, 1, 3, 2, 0, 3, 1, 0, 2, 1, 3, 2, 0, 3, 1],
    arpOct: 24,
    arpEvery: 1,
    bass: [38, 38, null, 38, 34, 34, null, 34, 31, 31, null, 31, 33, 33, null, 33],
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    pad: true,
    arpVol: .033,
    padVol: .026,
    battle: true,
  },
  ending: {
    bpm: 84,
    chords: [[53, 57, 60, 64], [48, 52, 55, 59], [50, 54, 57, 61], [46, 50, 53, 57]],
    arp: [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 0, 3, 1, 2, 0],
    arpOct: 12,
    arpEvery: 2,
    bass: [41, null, null, null, null, null, null, null, 36, null, null, null, null, null, null, null],
    kick: [0, 8],
    snare: [],
    hat: [4, 12],
    pad: true,
    arpVol: .04,
    padVol: .033,
    bell: true,
  },
  sadlad: {
    bpm: 76,
    chords: [[50, 53, 57, 60], [46, 50, 53, 57], [43, 47, 50, 53], [45, 48, 52, 55]],
    arp: [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1, 3, -1],
    arpOct: 12,
    arpEvery: 1,
    bass: [38, null, null, null, 34, null, null, null, 31, null, null, null, 33, null, null, null],
    kick: [],
    snare: [],
    hat: [],
    pad: true,
    arpVol: .04,
    padVol: .045,
    bell: true,
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = localStorage.getItem('pmifc-muted') === '1';
    this.trackName = null;
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.bar = 0;
    this.musicLevel = 0;
    this.pausedDuck = false;
    this.scheduler = null;
  }

  init() {
    if (this.started) { this.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : .75;
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -18;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 6;
      this.comp.attack.value = .004;
      this.comp.release.value = .18;
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = .34;
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = .8;
      this.musicGain.connect(this.comp);
      this.sfxGain.connect(this.comp);
      this.comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      this.started = true;
      this.scheduler = setInterval(() => this.schedule(), 25);
      this.resume();
    } catch (e) {
      console.warn('Audio unavailable', e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('pmifc-muted', m ? '1' : '0');
    if (this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : .75, t, .03);
    }
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  duckMusic(on) {
    if (!this.started) return;
    this.pausedDuck = on;
    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setTargetAtTime(on ? .12 : .34, t, .2);
  }

  music(name) {
    if (!this.started) { this.pendingTrack = name; return; }
    if (name === this.trackName) return;
    this.trackName = name;
    this.track = TRACKS[name] || TRACKS.meadow;
    this.step = 0;
    this.bar = 0;
    this.nextTime = this.ctx.currentTime + .08;
  }

  schedule() {
    if (!this.started || !this.track) return;
    const ctx = this.ctx;
    if (this.step === 0 && this.nextTime < ctx.currentTime - .5) {
      // tab was asleep; resync instead of fast-forwarding the song
      this.nextTime = ctx.currentTime + .05;
    }
    while (this.nextTime < ctx.currentTime + .14) {
      if (!this.pausedDuck) this.scheduleStep(this.step, this.nextTime);
      const stepDur = 60 / this.track.bpm / 4;
      this.nextTime += stepDur;
      this.step++;
      if (this.step % 16 === 0) this.bar++;
      if (this.step > 256) this.step = this.step % 16;
    }
  }

  scheduleStep(step, time) {
    const tr = this.track;
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const chord = tr.chords[bar % tr.chords.length];
    const swing = (s % 2 ? (tr.swing || 0) : 0);
    const t = time + swing;

    if (tr.arp[s] !== -1 && (s % (tr.arpEvery || 1) === 0)) {
      const idx = tr.arp[s];
      const note = chord[idx % chord.length] + (idx >= chord.length ? 12 : 0) + (tr.arpOct || 0);
      this.pluck(mtof(note), t, .18, tr.arpVol || .04, tr.bell ? 'bell' : 'triangle');
    }
    if (tr.bass[s] !== null && tr.bass[s] !== undefined) {
      const n = tr.bass[s];
      this.bassNote(mtof(n), t, .16, .085, tr.battle);
    }
    if (s === 0 && tr.pad) {
      chord.forEach((n, i) => this.padNote(mtof(n + 12), time, .55, tr.padVol || .03, i * .01));
    }
    if (tr.hat.includes(s)) this.hat(t, tr.battle ? .028 : .018);
    if (tr.kick.includes(s)) this.kick(t, tr.battle ? .17 : .1);
    if (tr.snare.includes(s)) this.snare(t, tr.battle ? .06 : .03);
    if (tr.battle && s === 15 && bar % 4 === 3) this.snare(t, .07);
  }

  /* ------------- instruments ------------- */
  tone(freq, time, dur, type, vol, opts = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), time + dur);
    const g = ctx.createGain();
    const a = opts.attack ?? .005;
    g.gain.setValueAtTime(.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), time + a);
    g.gain.exponentialRampToValueAtTime(.0001, time + dur);
    let node = o;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = opts.filter;
      f.frequency.value = opts.filterFreq ?? 1200;
      f.Q.value = opts.q ?? 1;
      o.connect(f); node = f;
    }
    node.connect(g);
    g.connect(this.sfxGain);
    o.start(time);
    o.stop(time + dur + .02);
  }

  pluck(freq, time, dur, vol, kind = 'triangle') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = kind === 'bell' ? 'sine' : kind;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + .008);
    g.gain.exponentialRampToValueAtTime(.0001, time + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = kind === 'bell' ? 4000 : 2200;
    o.connect(f); f.connect(g); g.connect(this.musicGain);
    if (kind === 'bell') {
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = freq * 2.01;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(.0001, time);
      g2.gain.exponentialRampToValueAtTime(vol * .35, time + .005);
      g2.gain.exponentialRampToValueAtTime(.0001, time + dur * .8);
      o2.connect(g2); g2.connect(this.musicGain);
      o2.start(time); o2.stop(time + dur);
    }
    o.start(time); o.stop(time + dur + .03);
  }

  bassNote(freq, time, dur, vol, drive) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = drive ? 'sawtooth' : 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + .01);
    g.gain.exponentialRampToValueAtTime(.0001, time + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(drive ? 900 : 600, time);
    f.frequency.exponentialRampToValueAtTime(180, time + dur);
    o.connect(f); f.connect(g); g.connect(this.musicGain);
    o.start(time); o.stop(time + dur + .03);
  }

  padNote(freq, time, dur, vol, detune = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    [-6, 6].forEach((dt, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      o.detune.value = dt + detune * 300;
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, time);
      g.gain.exponentialRampToValueAtTime(vol, time + .5);
      g.gain.exponentialRampToValueAtTime(.0001, time + dur);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1100;
      o.connect(f); f.connect(g); g.connect(this.musicGain);
      o.start(time); o.stop(time + dur + .1);
    });
  }

  noiseHit(time, dur, vol, filterType, freq, q = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(.0001, time + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(time); src.stop(time + dur + .02);
  }

  kick(t, vol) {
    const ctx = this.ctx; if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + .11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + .2);
    o.connect(g); g.connect(this.musicGain);
    o.start(t); o.stop(t + .22);
  }
  snare(t, vol) {
    this.noiseHit(t, .12, vol, 'highpass', 1800, .8);
    this.tone(180, t, .08, 'triangle', vol * .5, { slideTo: 90 });
  }
  hat(t, vol) {
    this.noiseHit(t, .035, vol, 'highpass', 7000, .5);
  }

  /* ------------- game sfx ------------- */
  sfx(name) {
    if (!this.started || this.muted) return;
    const t = this.ctx.currentTime + .005;
    switch (name) {
      case 'click': this.tone(660, t, .06, 'square', .05); break;
      case 'jump': this.tone(330, t, .13, 'triangle', .12, { slideTo: 620 }); break;
      case 'double': this.tone(520, t, .12, 'triangle', .11, { slideTo: 900 }); break;
      case 'land': this.noiseHit(t, .09, .08, 'lowpass', 500); this.tone(120, t, .1, 'sine', .1, { slideTo: 60 }); break;
      case 'collect': this.tone(880, t, .1, 'sine', .1); this.tone(1320, t + .07, .16, 'sine', .08); break;
      case 'zap': this.tone(1400, t, .06, 'sawtooth', .04, { slideTo: 320 }); this.noiseHit(t, .05, .03, 'highpass', 3000); break;
      case 'hit': this.noiseHit(t, .07, .09, 'bandpass', 900, .8); this.tone(220, t, .06, 'square', .05, { slideTo: 130 }); break;
      case 'hurt': this.tone(150, t, .28, 'sawtooth', .11, { slideTo: 55 }); this.noiseHit(t, .18, .07, 'lowpass', 900); break;
      case 'explode': this.noiseHit(t, .4, .16, 'lowpass', 1200); this.tone(90, t, .35, 'sine', .16, { slideTo: 35 }); break;
      case 'dash': this.noiseHit(t, .16, .07, 'bandpass', 1400, .9); this.tone(520, t, .12, 'triangle', .06, { slideTo: 1300 }); break;
      case 'pulse': this.tone(200, t, .4, 'sine', .16, { slideTo: 55 }); this.noiseHit(t, .3, .06, 'lowpass', 700); break;
      case 'rotate': this.tone(420, t, .07, 'square', .06, { slideTo: 560 }); break;
      case 'beam': this.tone(1200, t, .22, 'sine', .035, { slideTo: 1700 }); break;
      case 'solve': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * .09, .25, 'triangle', .08)); break;
      case 'door': this.tone(70, t, .7, 'sawtooth', .07, { slideTo: 45, filter: 'lowpass', filterFreq: 300 }); break;
      case 'wave': this.tone(220, t, .35, 'sawtooth', .08, { filter: 'lowpass', filterFreq: 900 }); this.tone(277, t + .05, .35, 'sawtooth', .06, { filter: 'lowpass', filterFreq: 900 }); break;
      case 'roar': this.tone(90, t, .9, 'sawtooth', .13, { slideTo: 45, filter: 'lowpass', filterFreq: 500 }); this.noiseHit(t, .6, .09, 'lowpass', 400); break;
      case 'throw': this.noiseHit(t, .12, .05, 'bandpass', 2000, 1.2); this.tone(400, t, .1, 'triangle', .04, { slideTo: 900 }); break;
      case 'coin': this.tone(1046, t, .07, 'square', .05); this.tone(1568, t + .05, .12, 'square', .04); break;
      case 'deny': this.tone(180, t, .1, 'square', .07); this.tone(140, t + .1, .14, 'square', .07); break;
      case 'victory': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, t + i * .12, .5, 'triangle', .09)); break;
      case 'boom': this.tone(60, t, 1.2, 'sine', .2, { slideTo: 28 }); this.noiseHit(t, .9, .16, 'lowpass', 500); break;
      case 'ui': this.tone(880, t, .04, 'sine', .03); break;
      case 'heal': [660, 880, 1100].forEach((f, i) => this.tone(f, t + i * .06, .18, 'sine', .06)); break;
      case 'glitch': this.tone(120, t, .12, 'square', .05, { slideTo: 40 }); break;
      default: this.tone(440, t, .05, 'sine', .04);
    }
  }

  voice(pitch = 300) {
    if (!this.started || this.muted) return;
    const t = this.ctx.currentTime;
    const p = pitch * (0.9 + Math.random() * .2);
    this.tone(p, t, .035, 'square', .022, { slideTo: p * 1.04 });
  }
}

export const audio = new AudioEngine();
