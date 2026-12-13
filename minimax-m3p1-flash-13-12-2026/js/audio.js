/**
 * Procedural audio engine: every sound in MAINSTORY is synthesised at runtime.
 * No audio files, no network, tiny footprint.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.masterVol = 0.85;
    this.musicVol = 0.6;
    this.sfxVol = 0.85;
    this._music = null;
    this._musicTimer = null;
    this._chart = null;
    this._chartTimer = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.masterVol;

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.knee.value = 22;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.22;

    this.master.connect(this.comp);
    this.comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVol;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVol;

    // shared reverb
    this.verb = ctx.createConvolver();
    this.verb.buffer = this._impulse(1.9, 2.4);
    this.verbGain = ctx.createGain();
    this.verbGain.gain.value = 0.32;
    this.verb.connect(this.verbGain);
    this.verbGain.connect(this.master);

    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.musicVerbSend = ctx.createGain(); this.musicVerbSend.gain.value = 0.5;
    this.musicVerbSend.connect(this.verb);
    this.musicBus.connect(this.musicVerbSend);
    this.sfxVerbSend = ctx.createGain(); this.sfxVerbSend.gain.value = 0.25;
    this.sfxVerbSend.connect(this.verb);
    this.sfxBus.connect(this.sfxVerbSend);

    // tempo-synced delay for chiptune sparkle
    this.delay = ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.28;
    this.fb = ctx.createGain(); this.fb.gain.value = 0.32;
    this.delayFilter = ctx.createBiquadFilter();
    this.delayFilter.type = 'lowpass'; this.delayFilter.frequency.value = 2600;
    this.delay.connect(this.delayFilter);
    this.delayFilter.connect(this.fb);
    this.fb.connect(this.delay);
    this.delayOut = ctx.createGain(); this.delayOut.gain.value = 0.5;
    this.delayFilter.connect(this.delayOut);
    this.delayOut.connect(this.master);

    this.ready = true;
    if (ctx.state === 'suspended') ctx.resume();
  }

  now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.masterVol, this.now(), 0.05);
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  _now() { return this.ctx.currentTime; }

  /** core one-shot oscillator with envelope */
  tone(o = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = (o.when || 0) + ctx.currentTime;
    const type = o.type || 'square';
    const osc = ctx.createOscillator();
    osc.type = type;
    const f0 = o.freq ?? 440;
    osc.frequency.setValueAtTime(f0, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideTime ?? o.dur ?? 0.15));
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    const vol = (o.vol ?? 0.2);
    const at = o.at ?? 0.004;
    const dur = o.dur ?? 0.15;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filterType || 'lowpass';
      f.frequency.setValueAtTime(o.filter, t);
      if (o.filterEnd) f.frequency.exponentialRampToValueAtTime(Math.max(60, o.filterEnd), t + dur);
      f.Q.value = o.q ?? 1;
      node.connect(f); node = f;
    }
    node.connect(g);
    const dest = o.dest || this.sfxBus;
    g.connect(dest);
    if (o.verb) { const v = ctx.createGain(); v.gain.value = o.verb; g.connect(v); v.connect(this.verb); }
    if (o.delay) { const d = ctx.createGain(); d.gain.value = o.delay; g.connect(d); d.connect(this.delay); }
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(o = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = (o.when || 0) + ctx.currentTime;
    const dur = o.dur ?? 0.1;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = o.filterType || 'highpass';
    f.frequency.value = o.filter ?? 4000;
    f.Q.value = o.q ?? 0.8;
    const g = ctx.createGain();
    const vol = o.vol ?? 0.15;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g);
    g.connect(o.dest || this.sfxBus);
    if (o.verb) { const v = ctx.createGain(); v.gain.value = o.verb; g.connect(v); v.connect(this.verb); }
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  kick(o = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = (o.when || 0) + ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(o.f0 ?? 150, t);
    osc.frequency.exponentialRampToValueAtTime(o.f1 ?? 44, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.dur ?? 0.2));
    osc.connect(g); g.connect(o.dest || this.sfxBus);
    osc.start(t); osc.stop(t + 0.3);
  }

  snare(o = {}) {
    this.noise({ dur: 0.14, vol: o.vol ?? 0.24, filterType: 'bandpass', filter: 1900, q: 0.7, when: o.when, dest: o.dest });
    this.tone({ freq: 190, type: 'triangle', dur: 0.08, vol: (o.vol ?? 0.24) * 0.5, when: o.when, dest: o.dest });
  }

  hat(o = {}) {
    this.noise({ dur: o.dur ?? 0.045, vol: o.vol ?? 0.09, filterType: 'highpass', filter: 7200, when: o.when, dest: o.dest });
  }

  /** ============ SFX library ============ */
  sfx(name, opt = {}) {
    if (!this.ready) return;
    const M = this.musicBus, S = this.sfxBus;
    switch (name) {
      case 'jump': this.tone({ freq: 330, slide: 620, dur: 0.16, type: 'square', vol: 0.16, dest: S }); break;
      case 'land': this.noise({ dur: 0.09, vol: 0.12, filterType: 'lowpass', filter: 900, dest: S }); break;
      case 'macguffin':
        this.tone({ freq: 880, dur: 0.09, type: 'square', vol: 0.16, dest: S });
        this.tone({ freq: 1320, dur: 0.16, type: 'square', vol: 0.14, when: 0.08, dest: S, verb: 0.3 });
        this.tone({ freq: 1760, dur: 0.22, type: 'triangle', vol: 0.1, when: 0.16, dest: S, verb: 0.4 });
        break;
      case 'swing': this.noise({ dur: 0.13, vol: 0.11, filterType: 'bandpass', filter: 1100, q: 1.4, dest: S }); break;
      case 'hit':
        this.noise({ dur: 0.08, vol: 0.2, filterType: 'bandpass', filter: 2400, dest: S });
        this.tone({ freq: 240, slide: 90, dur: 0.1, type: 'square', vol: 0.15, dest: S });
        break;
      case 'hurt':
        this.tone({ freq: 320, slide: 70, dur: 0.28, type: 'sawtooth', vol: 0.22, dest: S, filter: 1400 });
        break;
      case 'throw': this.noise({ dur: 0.2, vol: 0.1, filterType: 'highpass', filter: 2200, dest: S }); break;
      case 'gameover':
        this.tone({ freq: 520, slide: 90, dur: 0.55, type: 'square', vol: 0.2, dest: S, verb: 0.5 });
        this.noise({ dur: 0.35, vol: 0.14, filterType: 'lowpass', filter: 1200, dest: S });
        break;
      case 'build': this.tone({ freq: 220, slide: 440, dur: 0.1, type: 'triangle', vol: 0.16, dest: S }); break;
      case 'place': this.tone({ freq: 660, dur: 0.07, type: 'square', vol: 0.12, dest: S }); break;
      case 'note': this.tone({ freq: 1046, dur: 0.07, type: 'square', vol: 0.15, dest: S, verb: 0.2 }); break;
      case 'noteGood': this.tone({ freq: 1318, dur: 0.1, type: 'square', vol: 0.18, dest: S, verb: 0.3 }); break;
      case 'noteBad':
        this.tone({ freq: 155, dur: 0.2, type: 'sawtooth', vol: 0.2, dest: S, filter: 800 });
        this.noise({ dur: 0.14, vol: 0.1, filterType: 'bandpass', filter: 400, dest: S });
        break;
      case 'ui': this.tone({ freq: 700, dur: 0.05, type: 'square', vol: 0.1, dest: S }); break;
      case 'confirm': this.tone({ freq: 880, dur: 0.06, type: 'square', vol: 0.12, dest: S }); this.tone({ freq: 1320, dur: 0.09, type: 'square', vol: 0.1, when: 0.05, dest: S }); break;
      case 'back': this.tone({ freq: 420, slide: 260, dur: 0.1, type: 'square', vol: 0.1, dest: S }); break;
      case 'blip': this.tone({ freq: 600 + Math.random() * 240, dur: 0.025, type: 'square', vol: 0.045, dest: S }); break;
      case 'die':
        this.tone({ freq: 400, slide: 60, dur: 0.8, type: 'sawtooth', vol: 0.22, dest: S, filter: 900 });
        this.tone({ freq: 300, slide: 45, dur: 0.9, type: 'square', vol: 0.14, when: 0.05, dest: S });
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, dur: 0.22, type: 'square', vol: 0.16, when: i * 0.12, dest: S, verb: 0.4 }));
        break;
      case 'shift':
        this.tone({ freq: 1200, slide: 120, dur: 0.8, type: 'sawtooth', vol: 0.16, dest: S, filter: 5000, filterEnd: 300 });
        this.noise({ dur: 0.9, vol: 0.12, filterType: 'bandpass', filter: 2400, q: 0.5, dest: S });
        break;
      case 'roar':
        this.tone({ freq: 90, slide: 45, dur: 1.0, type: 'sawtooth', vol: 0.3, dest: S, filter: 700 });
        this.noise({ dur: 0.9, vol: 0.18, filterType: 'lowpass', filter: 600, dest: S });
        break;
      case 'glitch':
        for (let i = 0; i < 5; i++) this.tone({ freq: 300 + Math.random() * 2600, dur: 0.05, type: 'square', vol: 0.1, when: i * 0.05, dest: S });
        break;
      case 'heart': this.tone({ freq: 660, dur: 0.14, type: 'triangle', vol: 0.16, dest: S, verb: 0.4 }); break;
      default: break;
    }
  }

  /** ============ music ============ */
  playMusic(name, offset = 0.08) {
    if (!this.ready) return;
    if (this._music && this._music.name === name) return;
    this.stopMusic();
    const def = TRACKS[name];
    if (!def) return;
    this._music = { name, def, beat: 0, next: this.ctx.currentTime + offset };
    this._musicTimer = setInterval(() => this._schedule(), 25);
    this._schedule();
  }

  stopMusic() {
    if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
    this._music = null;
    this.stopChart();
  }

  _schedule() {
    const m = this._music;
    if (!m) return;
    const spb = 60 / m.def.bpm;
    const stepDur = spb / (m.def.subdiv || 1);
    while (m.next < this.ctx.currentTime + 0.22) {
      try { m.def.step(m.beat, m.next, this); } catch (e) { }
      m.beat++;
      m.next += stepDur;
    }
  }

  /** rhythm chart: notes sorted by time; melody scheduled from the same data */
  startChart(chart, opts = {}, offset = 0.25) {
    if (!this.ready) return this.ctx ? this.ctx.currentTime : 0;
    this.stopChart();
    const start = this.ctx.currentTime + offset;
    this._chart = { notes: chart.slice().sort((a, b) => a.t - b.t), i: 0, start, opts };
    this._chartTimer = setInterval(() => this._scheduleChart(), 20);
    this._scheduleChart();
    return start;
  }

  _scheduleChart() {
    const c = this._chart;
    if (!c) return;
    const now = this.ctx.currentTime;
    while (c.i < c.notes.length && c.start + c.notes[c.i].t < now + 0.25) {
      const n = c.notes[c.i++];
      const when = c.start + n.t - now;
      if (when >= -0.05) {
        const sc = c.opts.scale || [0, 3, 5, 7, 10];
        const idx = ((n.pitch % sc.length) + sc.length) % sc.length;
        const base = sc[idx] + 12 * Math.floor(n.pitch / sc.length);
        const freq = 261.63 * Math.pow(2, base / 12);
        this.tone({
          freq, type: c.opts.wave || 'square', dur: n.dur || 0.14, vol: c.opts.vol ?? 0.16,
          when: Math.max(0, when), dest: this.musicBus, verb: 0.25, delay: n.lane === 2 ? 0.3 : 0,
        });
        if (n.accent) {
          this.tone({ freq: freq * 2, type: 'triangle', dur: 0.09, vol: 0.07, when: Math.max(0, when), dest: this.musicBus });
          this.kick({ when: Math.max(0, when), vol: 0.3 });
        }
      }
    }
    if (c.i >= c.notes.length) {
      // keep the tail ringing but stop scheduling
      setTimeout(() => { if (this._chart === c) this._chart = null; }, 1200);
      clearInterval(this._chartTimer);
      this._chartTimer = null;
    }
  }

  stopChart() {
    if (this._chartTimer) { clearInterval(this._chartTimer); this._chartTimer = null; }
    this._chart = null;
  }
}

/* ------------------------------------------------------------------ */
/*  Track definitions — each is a step sequencer over 16th notes      */
/* ------------------------------------------------------------------ */
const SC = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
const hz = (semi, oct = 4) => 261.63 * Math.pow(2, (semi + (oct - 4) * 12) / 12);

function stepper(bpm, subdiv, fn) {
  return { bpm, subdiv, step: fn };
}

const TRACKS = {
  menu: stepper(84, 4, (b, t, a) => {
    const bar = Math.floor(b / 16) % 4;
    const chords = [[SC.C, SC.E, SC.G], [SC.A, SC.C, SC.E], [SC.F, SC.A, SC.C], [SC.G, SC.B, SC.D]][bar];
    const s = b % 16;
    if (s === 0) chords.forEach((c, i) => a.tone({ freq: hz(c, 3), type: 'triangle', dur: 1.6, vol: 0.05, when: t - a.ctx.currentTime, dest: a.musicBus, verb: 0.6 }));
    if (s % 8 === 0) a.tone({ freq: hz(chords[0] - 12, 3), type: 'sine', dur: 0.9, vol: 0.09, when: t - a.ctx.currentTime, dest: a.musicBus });
    if (s % 4 === 2) a.tone({ freq: hz(chords[(s / 4) % 3 | 0] + 12, 4), type: 'square', dur: 0.22, vol: 0.045, when: t - a.ctx.currentTime, dest: a.musicBus, verb: 0.4, delay: 0.3 });
    if (s % 4 === 0) a.hat({ when: t - a.ctx.currentTime, vol: 0.035, dest: a.musicBus });
  }),

  ch1: stepper(132, 4, (b, t, a) => {
    const bar = Math.floor(b / 16) % 4;
    const prog = [
      [SC.C, SC.E, SC.G], [SC.A, SC.C, SC.E], [SC.F, SC.A, SC.C], [SC.G, SC.B, SC.D],
    ][bar];
    const s = b % 16;
    const w = t - a.ctx.currentTime;
    const lead = [0, 4, 7, 12, 7, 4, 2, 0];
    if (s % 2 === 0) {
      const idx = (s / 2) % lead.length;
      const semi = prog[idx % 3] + lead[idx] / 2;
      a.tone({ freq: hz(semi, 5), type: 'square', dur: 0.12, vol: 0.075, when: w, dest: a.musicBus, delay: 0.25, verb: 0.2 });
    }
    if (s === 0 || s === 6 || s === 10) a.tone({ freq: hz(prog[0] - 12, 3), type: 'triangle', dur: 0.28, vol: 0.13, when: w, dest: a.musicBus });
    if (s % 8 === 0) a.kick({ when: w, vol: 0.26, dest: a.musicBus });
    if (s % 8 === 4) a.snare({ when: w, vol: 0.14, dest: a.musicBus });
    if (s % 2 === 1) a.hat({ when: w, vol: 0.045, dest: a.musicBus });
  }),

  ch2: stepper(152, 4, (b, t, a) => {
    const bar = Math.floor(b / 16) % 4;
    const root = [SC.E, SC.E, SC.G, SC.D][bar];
    const s = b % 16;
    const w = t - a.ctx.currentTime;
    const arp = [0, 7, 12, 15, 12, 7, 3, 7];
    a.tone({ freq: hz(root + arp[s % arp.length], 4), type: 'square', dur: 0.075, vol: 0.055, when: w, dest: a.musicBus, delay: 0.22 });
    if (s % 2 === 0) a.tone({ freq: hz(root - 12, 3), type: 'sawtooth', dur: 0.1, vol: 0.1, when: w, dest: a.musicBus, filter: 900, filterEnd: 500 });
    if (s % 4 === 0) a.kick({ when: w, vol: 0.34, dest: a.musicBus });
    if (s % 8 === 4) a.snare({ when: w, vol: 0.18, dest: a.musicBus });
    if (s % 2 === 1) a.hat({ when: w, vol: 0.05, dest: a.musicBus });
  }),

  ch3: stepper(120, 4, (b, t, a) => {
    const bar = Math.floor(b / 16);
    const prog = [
      [SC.A, SC.C, SC.E],
      [SC.F, SC.A, SC.C],
      [SC.C, SC.E, SC.G],
      [SC.G, SC.B, SC.D],
    ];
    const chord = prog[Math.floor(bar / 2) % 4];
    const s = b % 16;
    const w = t - a.ctx.currentTime;
    if (s === 0) {
      chord.forEach((c) => a.tone({ freq: hz(c, 3), type: 'triangle', dur: 1.7, vol: 0.032, when: w, dest: a.musicBus, verb: 0.5 }));
    }
    if (s % 8 === 0 || s === 6 || s === 11) {
      a.tone({ freq: hz(chord[0] - 12, 2), type: 'triangle', dur: 0.22, vol: 0.13, when: w, dest: a.musicBus });
    }
    if (s % 4 === 0) a.kick({ when: w, vol: 0.28, dest: a.musicBus });
    if (s % 8 === 4) a.snare({ when: w, vol: 0.15, dest: a.musicBus });
    if (s % 2 === 1) a.hat({ when: w, vol: 0.04, dest: a.musicBus });
    if (s % 2 === 0) {
      const idx = (s / 2) % 3;
      a.tone({ freq: hz(chord[idx] + 12, 4), type: 'square', dur: 0.08, vol: 0.028, when: w, dest: a.musicBus, delay: 0.25 });
    }
  }),

  ch4: stepper(96, 4, (b, t, a) => {    const bar = Math.floor(b / 16) % 4;
    const chords = [[SC.C, SC.Ds, SC.G], [SC.As, SC.C, SC.E], [SC.F, SC.G, SC.B], [SC.G, SC.B, SC.Ds]][bar];
    const s = b % 16;
    const w = t - a.ctx.currentTime;
    if (s === 0) {
      chords.forEach((c, i) => a.tone({ freq: hz(c, 3), type: 'triangle', dur: 2.4, vol: 0.04, when: w, dest: a.musicBus, verb: 0.8 }));
      a.tone({ freq: hz(chords[0] - 12, 2), type: 'sine', dur: 2.0, vol: 0.1, when: w, dest: a.musicBus });
    }
    if ([0, 6, 11].includes(s)) a.tone({ freq: hz(chords[s % 3] + 12, 5), type: 'square', dur: 0.3, vol: 0.05, when: w, dest: a.musicBus, verb: 0.5, delay: 0.35 });
    if (s % 8 === 0) a.kick({ when: w, vol: 0.2, dest: a.musicBus });
  }),

  boss: stepper(164, 4, (b, t, a) => {
    const s = b % 16;
    const w = t - a.ctx.currentTime;
    const root = [SC.D, SC.D, SC.Ds, SC.D][Math.floor(b / 16) % 4];
    a.tone({ freq: hz(root - 12, 3), type: 'sawtooth', dur: 0.12, vol: 0.13, when: w, dest: a.musicBus, filter: 700 });
    if (s % 4 === 0) a.kick({ when: w, vol: 0.4, dest: a.musicBus });
    if (s % 8 === 4) a.snare({ when: w, vol: 0.22, dest: a.musicBus });
    if (s % 2 === 1) a.hat({ when: w, vol: 0.06, dest: a.musicBus });
    if (s % 4 === 2) a.tone({ freq: hz(root + 12, 5), type: 'square', dur: 0.09, vol: 0.05, when: w, dest: a.musicBus, delay: 0.2 });
  }),

  ending: stepper(76, 4, (b, t, a) => {
    const s = b % 16;
    const w = t - a.ctx.currentTime;
    const mel = [SC.C, SC.E, SC.G, SC.B, SC.A, SC.G, SC.E, SC.D];
    if (s === 0) {
      [SC.C, SC.E, SC.G].forEach((c) => a.tone({ freq: hz(c, 4), type: 'triangle', dur: 2.2, vol: 0.045, when: w, dest: a.musicBus, verb: 0.7 }));
    }
    if (s % 4 === 0) a.tone({ freq: hz(mel[(b / 4) % mel.length | 0], 5), type: 'square', dur: 0.5, vol: 0.05, when: w, dest: a.musicBus, verb: 0.5 });
    if (s % 8 === 0) a.kick({ when: w, vol: 0.16, dest: a.musicBus });
  }),
};
