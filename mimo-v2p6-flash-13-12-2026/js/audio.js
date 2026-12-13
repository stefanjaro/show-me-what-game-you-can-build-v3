/* =========================================================================
   COO-COO 2026 — procedural audio engine (WebAudio, zero assets)
   ========================================================================= */

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function n(name) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 440;
  const semi = NOTE_INDEX[m[1].toUpperCase() + m[2]] + (parseInt(m[3], 10) + 1) * 12;
  return 440 * Math.pow(2, (semi - 69) / 12);
}

const R = (a, b) => a + Math.random() * (b - a);

/* ---------------------------------------------------------------- music -- */
const every = (from, to, step) => { const o = []; for (let i = from; i < to; i += step) o.push(i); return o; };

const TRACKS = {
  /* --- title: laid-back synthwave stroll --- */
  title: {
    bpm: 104, steps: 64, gain: .5,
    drums: { k: [0, 8, 16, 24, 32, 40, 48, 56], s: [4, 12, 20, 28, 36, 44, 52, 60], h: every(2, 64, 4) },
    bass: [[0, 'A1', 6], [6, 'A1', 2], [8, 'A2', 4], [12, 'E2', 4],
    [16, 'F1', 6], [22, 'F1', 2], [24, 'F2', 4], [28, 'C2', 4],
    [32, 'C2', 6], [38, 'C2', 2], [40, 'C3', 4], [44, 'G2', 4],
    [48, 'G1', 6], [54, 'G1', 2], [56, 'G2', 4], [60, 'D2', 4]],
    lead: [[0, 'A4', 2], [2, 'C5', 2], [4, 'E5', 2], [6, 'C5', 2], [8, 'A4', 2], [10, 'C5', 2], [12, 'E5', 4],
    [16, 'F4', 2], [18, 'A4', 2], [20, 'C5', 2], [22, 'A4', 2], [24, 'F4', 2], [26, 'A4', 2], [28, 'C5', 4],
    [32, 'C5', 2], [34, 'E5', 2], [36, 'G5', 2], [38, 'E5', 2], [40, 'C5', 2], [42, 'E5', 2], [44, 'G5', 4],
    [48, 'G4', 2], [50, 'B4', 2], [52, 'D5', 2], [54, 'B4', 2], [56, 'G4', 2], [58, 'B4', 2], [60, 'E5', 2], [62, 'D5', 2]],
    pad: [[0, ['A3', 'C4', 'E4'], 16], [16, ['F3', 'A3', 'C4'], 16], [32, ['C4', 'E4', 'G4'], 16], [48, ['G3', 'B3', 'D4'], 16]]
  },

  /* --- ch1: bouncy rooftop pop --- */
  ch1: {
    bpm: 128, steps: 64, gain: .55,
    drums: { k: [0, 6, 8, 14, 16, 22, 24, 30, 32, 38, 40, 46, 48, 54, 56, 62], s: [4, 12, 20, 28, 36, 44, 52, 60], h: every(0, 64, 2) },
    bass: [[0, 'A1', 3], [4, 'A1', 2], [6, 'A1', 2], [8, 'A2', 3], [12, 'A1', 2], [14, 'E2', 2],
    [16, 'F1', 3], [20, 'F1', 2], [22, 'F1', 2], [24, 'F2', 3], [28, 'F1', 2], [30, 'C2', 2],
    [32, 'C2', 3], [36, 'C2', 2], [38, 'C2', 2], [40, 'C3', 3], [44, 'C2', 2], [46, 'G2', 2],
    [48, 'G1', 3], [52, 'G1', 2], [54, 'G1', 2], [56, 'G2', 3], [60, 'D2', 2], [62, 'D2', 2]],
    lead: [[0, 'E5', 2], [2, 'C5', 2], [4, 'A4', 4], [8, 'C5', 2], [10, 'E5', 2], [12, 'A5', 4],
    [16, 'C5', 2], [18, 'A4', 2], [20, 'F4', 4], [24, 'A4', 2], [26, 'C5', 2], [28, 'F5', 4],
    [32, 'G5', 2], [34, 'E5', 2], [36, 'C5', 4], [40, 'E5', 2], [42, 'G5', 2], [44, 'C6', 4],
    [48, 'D5', 2], [50, 'B4', 2], [52, 'G4', 4], [56, 'B4', 2], [58, 'D5', 2], [60, 'G5', 4]],
    pad: [[0, ['A3', 'C4', 'E4'], 16], [16, ['F3', 'A3', 'C4'], 16], [32, ['C4', 'E4', 'G4'], 16], [48, ['G3', 'B3', 'D4'], 16]]
  },

  /* --- ch2: rally / arena heat --- */
  ch2: {
    bpm: 142, steps: 64, gain: .55,
    drums: { k: every(0, 64, 4), s: [4, 12, 20, 28, 36, 44, 52, 60, 62], h: every(1, 64, 2), o: [14, 30, 46, 62] },
    bass: [[0, 'A1', 2], [2, 'A1', 2], [4, 'A2', 2], [6, 'A1', 2], [8, 'A1', 2], [10, 'A2', 2], [12, 'G1', 2], [14, 'G1', 2],
    [16, 'F1', 2], [18, 'F1', 2], [20, 'F2', 2], [22, 'F1', 2], [24, 'F1', 2], [26, 'F2', 2], [28, 'E1', 2], [30, 'E1', 2],
    [32, 'A1', 2], [34, 'A1', 2], [36, 'A2', 2], [38, 'A1', 2], [40, 'A1', 2], [42, 'A2', 2], [44, 'G1', 2], [46, 'G1', 2],
    [48, 'F1', 2], [50, 'F1', 2], [52, 'F2', 2], [54, 'F1', 2], [56, 'E1', 2], [58, 'E1', 2], [60, 'E2', 2], [62, 'E2', 2]],
    lead: [[0, 'A4', 2], [4, 'C5', 2], [8, 'E5', 4], [12, 'D5', 2], [16, 'C5', 2], [20, 'A4', 4], [24, 'C5', 2], [28, 'E5', 4],
    [32, 'A5', 2], [36, 'G5', 2], [40, 'E5', 4], [44, 'D5', 2], [48, 'C5', 2], [52, 'A4', 4], [56, 'B4', 2], [60, 'E5', 4]],
    pad: [[0, ['A3', 'E4'], 32], [32, ['F3', 'C4'], 16], [48, ['E3', 'B3'], 16]]
  },

  /* --- ch3: stealth, cold and sparse --- */
  ch3: {
    bpm: 92, steps: 64, gain: .5,
    drums: { k: [0, 24, 32, 56], s: [16, 48], h: [6, 14, 22, 30, 38, 46, 54, 62], t: [12, 44] },
    bass: [[0, 'D1', 8], [8, 'D1', 6], [16, 'D2', 4], [24, 'C1', 8],
    [32, 'A1', 8], [40, 'A1', 6], [48, 'B1', 4], [56, 'B1', 8]],
    lead: [[10, 'A4', 3], [26, 'F4', 3], [42, 'C5', 3], [58, 'E4', 3]],
    pad: [[0, ['D3', 'F3', 'A3'], 32], [32, ['A2', 'C3', 'E3'], 32]]
  },

  /* --- ch4: runaway cart chase --- */
  ch4: {
    bpm: 164, steps: 64, gain: .55,
    drums: { k: every(0, 64, 4), s: [4, 12, 20, 28, 36, 44, 52, 60], h: every(0, 64, 2), o: every(14, 64, 16) },
    bass: [[0, 'A1', 1], [2, 'A1', 1], [4, 'A2', 1], [6, 'A1', 1], [8, 'A1', 1], [10, 'A2', 1], [12, 'A1', 1], [14, 'G1', 1],
    [16, 'F1', 1], [18, 'F1', 1], [20, 'F2', 1], [22, 'F1', 1], [24, 'F1', 1], [26, 'F2', 1], [28, 'F1', 1], [30, 'E1', 1],
    [32, 'A1', 1], [34, 'A1', 1], [36, 'A2', 1], [38, 'A1', 1], [40, 'A1', 1], [42, 'A2', 1], [44, 'A1', 1], [46, 'G1', 1],
    [48, 'F1', 1], [50, 'F1', 1], [52, 'F2', 1], [54, 'F1', 1], [56, 'E1', 1], [58, 'E1', 1], [60, 'E2', 1], [62, 'E2', 1]],
    lead: [[0, 'A4', 2], [4, 'A4', 2], [6, 'C5', 2], [8, 'E5', 4], [12, 'D5', 2], [16, 'C5', 4], [22, 'A4', 2], [24, 'C5', 4], [28, 'E5', 4],
    [32, 'A5', 2], [36, 'G5', 2], [40, 'E5', 4], [44, 'D5', 2], [48, 'C5', 4], [54, 'A4', 2], [56, 'B4', 4], [60, 'E5', 4]],
    pad: [[0, ['A3', 'C4', 'E4'], 32], [32, ['F3', 'A3', 'C4'], 16], [48, ['E3', 'G#3', 'B3'], 16]]
  },

  /* --- boss: cluckington's war machine --- */
  boss: {
    bpm: 148, steps: 64, gain: .6,
    drums: { k: [0, 3, 6, 8, 14, 16, 19, 22, 24, 30, 32, 35, 38, 40, 46, 48, 52, 56, 58, 60, 62], s: [4, 12, 20, 28, 36, 44, 52, 60], h: every(1, 64, 2), o: [14, 30, 46, 62], t: [10, 26, 42, 58] },
    bass: [[0, 'D1', 2], [2, 'D1', 2], [4, 'D1', 2], [6, 'D2', 2], [8, 'D1', 2], [10, 'D1', 2], [12, 'C1', 2], [14, 'C1', 2],
    [16, 'F1', 2], [18, 'F1', 2], [20, 'F1', 2], [22, 'F2', 2], [24, 'F1', 2], [26, 'F1', 2], [28, 'E1', 2], [30, 'E1', 2],
    [32, 'D1', 2], [34, 'D1', 2], [36, 'D1', 2], [38, 'D2', 2], [40, 'D1', 2], [42, 'D1', 2], [44, 'C1', 2], [46, 'C1', 2],
    [48, 'F1', 2], [50, 'F1', 2], [52, 'A#1', 2], [54, 'A#1', 2], [56, 'A1', 2], [58, 'A1', 2], [60, 'A1', 2], [62, 'A2', 2]],
    lead: [[0, 'D4', 2], [4, 'F4', 2], [8, 'A4', 6], [16, 'C5', 2], [20, 'A4', 2], [24, 'G4', 6],
    [32, 'D5', 2], [36, 'C5', 2], [40, 'A4', 6], [48, 'A#4', 2], [52, 'A4', 2], [56, 'F#4', 6]],
    pad: [[0, ['D3', 'A3', 'D4'], 32], [32, ['D3', 'A3', 'D4'], 32]]
  }
};

/* --------------------------------------------------------------- engine -- */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.volume = .8;
    this.musicVol = .55;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(ctx.destination);

    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = .9; this.sfxBus.connect(this.master);
    this.musBus = ctx.createGain(); this.musBus.gain.value = this.musicVol; this.musBus.connect(this.master);

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 22; this.comp.ratio.value = 7;
    this.comp.attack.value = .004; this.comp.release.value = .2;
    this.comp.connect(this.master);

    // shared noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this.ready = true;
    this.timer = setInterval(() => this.schedule(), 25);
    if (this.pending) { const p = this.pending; this.pending = null; this.playTrack(p); }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, .02);
  }
  setMusicLevel(v) { this.musicVol = v; if (this.musBus) this.musBus.gain.setTargetAtTime(v, this.ctx.currentTime, .1); }
  duckMusic(v, t = .2) { this.musicVol = v; if (this.musBus) this.musBus.gain.setTargetAtTime(v, this.ctx.currentTime, t); }

  /* ---------------- music ---------------- */
  playTrack(name) {
    if (!this.ready) { this.pending = name; return; }
    if (this.track === name) return;
    this.track = name;
    this.step = 0;
    this.nextTime = this.ctx ? this.ctx.currentTime + .08 : 0;
  }
  stopTrack() { this.track = null; }
  get trackData() { return this.track ? TRACKS[this.track] : null; }

  schedule() {
    if (!this.ready || !this.track || this.muted) return;
    const T = TRACKS[this.track];
    if (!T) return;
    const spb = 60 / T.bpm / 4; // sixteenth
    const ahead = .15;
    while (this.nextTime < this.ctx.currentTime + ahead) {
      this.fireStep(T, this.step, this.nextTime, spb);
      this.step = (this.step + 1) % T.steps;
      this.nextTime += spb;
    }
  }

  fireStep(T, step, t, spb) {
    const d = T.drums || {};
    if (d.k && d.k.includes(step)) this.drum(t, 'k', 1);
    if (d.s && d.s.includes(step)) this.drum(t, 's', 1);
    if (d.h && d.h.includes(step)) this.drum(t, 'h', step % 4 === 2 ? .5 : .32);
    if (d.o && d.o.includes(step)) this.drum(t, 'o', .5);
    if (d.t && d.t.includes(step)) this.drum(t, 't', .7);
    const len = spb * 4;
    if (T.bass) for (const [s, note, l] of T.bass) if (s === step) this.voice(t, n(note), len * (l || 1) * .95, 'bass', .7);
    if (T.lead) for (const [s, note, l] of T.lead) if (s === step) this.voice(t, n(note), len * (l || 1) * .9, 'lead', .34);
    if (T.pad) for (const [s, notes, l] of T.pad) if (s === step) for (const nn of notes) this.voice(t, n(nn), len * (l || 1), 'pad', .12);
  }

  drum(t, kind, vel = 1) {
    const ctx = this.ctx, out = this.sfxBus;
    if (kind === 'k') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(165, t);
      o.frequency.exponentialRampToValueAtTime(42, t + .11);
      g.gain.setValueAtTime(vel * .9, t);
      g.gain.exponentialRampToValueAtTime(.001, t + .26);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .3);
      this.noiseHit(t, .012, 1400, vel * .35, 'highpass');
    } else if (kind === 's') {
      this.noiseHit(t, .16, 1900, vel * .5, 'bandpass', 1.1);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 190;
      g.gain.setValueAtTime(vel * .3, t); g.gain.exponentialRampToValueAtTime(.001, t + .1);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .12);
    } else if (kind === 'h' || kind === 'o') {
      this.noiseHit(t, kind === 'o' ? .22 : .045, 8200, vel * .22, 'highpass');
    } else if (kind === 't') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(120, t + .16);
      g.gain.setValueAtTime(vel * .5, t); g.gain.exponentialRampToValueAtTime(.001, t + .24);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .26);
    }
  }

  voice(t, freq, dur, kind, vel) {
    const ctx = this.ctx, out = this.sfxBus;
    if (kind === 'bass') {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = freq;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(Math.min(2600, freq * 8 + 300), t);
      f.frequency.exponentialRampToValueAtTime(Math.max(140, freq * 2.4), t + dur);
      f.Q.value = 6;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + .008);
      g.gain.setTargetAtTime(vel * .7, t + .02, .08);
      g.gain.setTargetAtTime(0, t + dur - .05, .05);
      o.connect(f); f.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + .2);
    } else if (kind === 'lead') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.5; lg.gain.value = freq * .008;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + .1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + .012);
      g.gain.setTargetAtTime(vel * .55, t + .04, .1);
      g.gain.setTargetAtTime(0, t + Math.max(.05, dur - .07), .06);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 4200;
      o.connect(f); f.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + .25);
    } else if (kind === 'pad') {
      for (let i = 0; i < 2; i++) {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.value = freq * (i ? 1.005 : .995);
        f.type = 'lowpass'; f.frequency.value = 1500;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vel, t + Math.min(.4, dur * .3));
        g.gain.setTargetAtTime(0, t + dur - .1, .12);
        o.connect(f); f.connect(g); g.connect(out);
        o.start(t); o.stop(t + dur + .5);
      }
    }
  }

  noiseHit(t, dur, freq, vel, type = 'lowpass', q = .7) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
  }

  /* ---------------- sfx ---------------- */
  tone({ type = 'square', f0 = 440, f1 = null, dur = .15, delay = 0, vol = .4, curve = 'exp', filter = null, slide = true }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && slide) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      else o.frequency.linearRampToValueAtTime(f1, t + dur);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.setTargetAtTime(0, t + dur * .35, dur * .35);
    let node = o;
    if (filter) { const f = ctx.createBiquadFilter(); f.type = filter.type || 'lowpass'; f.frequency.value = filter.freq || 2000; o.connect(f); node = f; }
    node.connect(g); g.connect(this.sfxBus);
    o.start(t); o.stop(t + dur + .3);
  }

  sfx(name, opt = {}) {
    if (!this.ready || this.muted) return;
    const v = opt.vol ?? 1;
    switch (name) {
      case 'jump': this.tone({ type: 'square', f0: 430, f1: 900, dur: .13, vol: .3 * v }); break;
      case 'flap': this.tone({ type: 'triangle', f0: 240, f1: 520, dur: .1, vol: .22 * v }); break;
      case 'land': this.tone({ type: 'sine', f0: 190, f1: 70, dur: .16, vol: .5 * v }); this.noiseHit(this.ctx.currentTime, .07, 900, .2 * v, 'lowpass'); break;
      case 'collect': this.tone({ type: 'square', f0: 880, dur: .07, vol: .3 * v }); this.tone({ type: 'square', f0: 1320, dur: .12, delay: .06, vol: .28 * v }); break;
      case 'power': [523, 659, 784, 1047].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: .13, delay: i * .055, vol: .3 * v })); break;
      case 'hurt': this.tone({ type: 'sawtooth', f0: 520, f1: 90, dur: .3, vol: .34 * v }); this.noiseHit(this.ctx.currentTime, .18, 700, .3 * v, 'lowpass'); break;
      case 'die': [440, 330, 262, 196].forEach((f, i) => this.tone({ type: 'square', f0: f, dur: .22, delay: i * .13, vol: .3 * v })); break;
      case 'shoot': this.tone({ type: 'square', f0: 1150, f1: 380, dur: .09, vol: .22 * v }); this.noiseHit(this.ctx.currentTime, .05, 3000, .14 * v, 'highpass'); break;
      case 'peck': this.tone({ type: 'square', f0: 260, f1: 140, dur: .07, vol: .3 * v }); break;
      case 'hit': this.noiseHit(this.ctx.currentTime, .1, 1500, .3 * v, 'bandpass', 1.4); this.tone({ type: 'triangle', f0: 320, f1: 160, dur: .09, vol: .2 * v }); break;
      case 'splat': this.noiseHit(this.ctx.currentTime, .24, 420, .45 * v, 'lowpass'); this.tone({ type: 'sine', f0: 260, f1: 60, dur: .2, vol: .3 * v }); break;
      case 'boom': {
        this.noiseHit(this.ctx.currentTime, .8, 700, .55 * v, 'lowpass');
        this.tone({ type: 'sine', f0: 150, f1: 34, dur: .7, vol: .7 * v });
        this.tone({ type: 'square', f0: 90, f1: 40, dur: .35, vol: .2 * v });
        break;
      }
      case 'stomp': this.tone({ type: 'sine', f0: 120, f1: 40, dur: .5, vol: .8 * v }); this.noiseHit(this.ctx.currentTime, .3, 350, .5 * v, 'lowpass'); break;
      case 'dash': this.noiseHit(this.ctx.currentTime, .26, 1200, .3 * v, 'bandpass', 1.6); this.tone({ type: 'sine', f0: 300, f1: 1200, dur: .2, vol: .16 * v }); break;
      case 'slide': this.noiseHit(this.ctx.currentTime, .3, 2400, .22 * v, 'bandpass', .9); break;
      case 'throw': this.tone({ type: 'triangle', f0: 700, f1: 300, dur: .12, vol: .22 * v }); break;
      case 'ui': this.tone({ type: 'square', f0: 720, dur: .06, vol: .22 * v }); break;
      case 'uiBig': [523, 784].forEach((f, i) => this.tone({ type: 'square', f0: f, dur: .16, delay: i * .07, vol: .26 * v })); break;
      case 'deny': this.tone({ type: 'square', f0: 190, f1: 130, dur: .18, vol: .26 * v }); break;
      case 'powerup': [392, 523, 659, 880, 1047].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: .1, delay: i * .045, vol: .3 * v })); break;
      case 'cheer': {
        this.noiseHit(this.ctx.currentTime, .9, 1100, .3 * v, 'bandpass', .6);
        for (let i = 0; i < 9; i++) this.tone({ type: 'triangle', f0: R(500, 1400), dur: .1, delay: Math.random() * .5, vol: .12 * v });
        break;
      }
      case 'caught': [660, 440, 660, 440].forEach((f, i) => this.tone({ type: 'square', f0: f, dur: .12, delay: i * .1, vol: .3 * v })); break;
      case 'alarm': for (let i = 0; i < 3; i++) { this.tone({ type: 'square', f0: 780, dur: .1, delay: i * .22, vol: .3 * v }); this.tone({ type: 'square', f0: 520, dur: .1, delay: i * .22 + .11, vol: .3 * v }); } break;
      case 'egg': this.tone({ type: 'sine', f0: 520, f1: 180, dur: .16, vol: .3 * v }); this.noiseHit(this.ctx.currentTime, .1, 900, .18 * v, 'lowpass'); break;
      case 'laser': this.tone({ type: 'sawtooth', f0: 1800, f1: 300, dur: .35, vol: .3 * v }); this.noiseHit(this.ctx.currentTime, .3, 2600, .2 * v, 'highpass'); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ type: 'square', f0: f, dur: .2, delay: i * .1, vol: .3 * v })); break;
      case 'lose': [440, 392, 330, 262].forEach((f, i) => this.tone({ type: 'sawtooth', f0: f, dur: .3, delay: i * .16, vol: .26 * v })); break;
      case 'heartbeat': this.tone({ type: 'sine', f0: 70, f1: 40, dur: .2, vol: .8 * v }); break;
      case 'whoosh': this.noiseHit(this.ctx.currentTime, .5, 700, .3 * v, 'bandpass', .8); break;
      case 'typewriter': this.tone({ type: 'square', f0: R(1400, 2100), dur: .025, vol: .07 * v }); break;
      case 'stamp': this.tone({ type: 'square', f0: 150, f1: 70, dur: .1, vol: .4 * v }); this.noiseHit(this.ctx.currentTime, .12, 500, .35 * v, 'lowpass'); break;
      case 'coin': this.tone({ type: 'square', f0: 988, dur: .06, vol: .25 * v }); this.tone({ type: 'square', f0: 1319, dur: .14, delay: .055, vol: .24 * v }); break;
      case 'pop': this.tone({ type: 'sine', f0: 900, f1: 240, dur: .1, vol: .3 * v }); break;
      case 'shield': this.tone({ type: 'triangle', f0: 300, f1: 900, dur: .2, vol: .3 * v }); break;
      case 'click': this.tone({ type: 'square', f0: 1200, dur: .03, vol: .18 * v }); break;
    }
  }
}

export const audio = new AudioEngine();
