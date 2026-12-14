/* ============================================================
   procedural audio: synthesized SFX + a tiny step sequencer
   ============================================================ */
import { clamp, rand, pick } from './util.js';

const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  weird: [0, 1, 3, 6, 7, 10],
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ready = false;
    this.mood = null;
    this._step = 0;
    this._nextTime = 0;
    this._timer = null;
    this._pending = [];
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);

    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 8;
    this.comp.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(this.comp);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.0;
    this.musicBus.connect(this.comp);

    // reverb-ish delay bus for space
    this.verb = this.ctx.createDelay(0.6);
    this.verb.delayTime.value = 0.17;
    this.verbFb = this.ctx.createGain();
    this.verbFb.gain.value = 0.28;
    this.verbFilter = this.ctx.createBiquadFilter();
    this.verbFilter.type = 'lowpass';
    this.verbFilter.frequency.value = 2400;
    this.verb.connect(this.verbFilter);
    this.verbFilter.connect(this.verbFb);
    this.verbFb.connect(this.verb);
    this.verb.connect(this.comp);

    this.noiseBuf = this._makeNoise();
    this.ready = true;
    this._startSequencer();
  }

  _makeNoise() {
    const len = this.ctx.sampleRate * 1.2;
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  setMuted(m) {
    this.enabled = !m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  /* ---------------- primitives ---------------- */
  tone({ freq = 440, type = 'square', dur = 0.15, vol = 0.25, attack = 0.005, slideTo = null, send = 0, detune = 0, delay = 0 } = {}) {
    if (!this.ready || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    if (send > 0) {
      const s = this.ctx.createGain();
      s.gain.value = send;
      g.connect(s);
      s.connect(this.verb);
    }
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.2, vol = 0.25, freq = 1200, q = 1, sweepTo = null, type = 'bandpass', delay = 0, send = 0 } = {}) {
    if (!this.ready || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    if (send > 0) { const s = this.ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(this.verb); }
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /* ---------------- named sfx ---------------- */
  blip(f = 660, v = 0.16) { this.tone({ freq: f, type: 'square', dur: 0.07, vol: v }); }
  click() { this.tone({ freq: 880, type: 'square', dur: 0.05, vol: 0.12, slideTo: 1240 }); }
  type() { this.tone({ freq: rand(1400, 2000), type: 'square', dur: 0.025, vol: 0.035 }); }
  pickup() { this.tone({ freq: 620, type: 'triangle', dur: 0.1, vol: 0.18, slideTo: 1240, send: 0.25 }); }
  coin() {
    this.tone({ freq: 1046, type: 'square', dur: 0.07, vol: 0.14 });
    this.tone({ freq: 1568, type: 'square', dur: 0.12, vol: 0.12, delay: 0.06 });
  }
  error() {
    this.tone({ freq: 190, type: 'sawtooth', dur: 0.26, vol: 0.2, slideTo: 95 });
    this.noise({ dur: 0.18, vol: 0.12, freq: 900, sweepTo: 200, q: 3 });
  }
  thud() { this.noise({ dur: 0.16, vol: 0.26, freq: 260, sweepTo: 70, q: 1.2, type: 'lowpass' }); }
  whoosh() { this.noise({ dur: 0.28, vol: 0.13, freq: 300, sweepTo: 2600, q: 0.8 }); }
  shot() { this.tone({ freq: 720, type: 'square', dur: 0.06, vol: 0.1, slideTo: 240 }); }
  zap() { this.tone({ freq: 180, type: 'sawtooth', dur: 0.12, vol: 0.12, slideTo: 1400 }); }
  hurt() {
    this.tone({ freq: 320, type: 'sawtooth', dur: 0.22, vol: 0.2, slideTo: 110 });
    this.noise({ dur: 0.2, vol: 0.14, freq: 800, sweepTo: 160, q: 1.5 });
  }
  explode() {
    this.noise({ dur: 0.55, vol: 0.34, freq: 900, sweepTo: 60, q: 0.7, type: 'lowpass', send: 0.3 });
    this.tone({ freq: 130, type: 'sawtooth', dur: 0.4, vol: 0.16, slideTo: 42 });
  }
  stamp() {
    this.noise({ dur: 0.14, vol: 0.3, freq: 420, sweepTo: 130, q: 1.6, type: 'lowpass' });
    this.tone({ freq: 160, type: 'square', dur: 0.1, vol: 0.16, slideTo: 90 });
  }
  card() { this.noise({ dur: 0.12, vol: 0.09, freq: 2600, sweepTo: 900, q: 2 }); }
  swing() { this.noise({ dur: 0.2, vol: 0.1, freq: 700, sweepTo: 2200, q: 1.2 }); }
  siren() {
    for (let i = 0; i < 3; i++) this.tone({ freq: 520, type: 'sawtooth', dur: 0.3, vol: 0.1, slideTo: 380, delay: i * 0.34 });
  }
  fail() {
    [523, 494, 440, 392].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.16, delay: i * 0.17 }));
  }
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, type: 'square', dur: 0.35, vol: 0.15, delay: i * 0.12, send: 0.3 }));
  }
  bossHit() { this.tone({ freq: 240, type: 'square', dur: 0.09, vol: 0.16, slideTo: 520 }); }
  bossHurt() { this.tone({ freq: 520, type: 'sawtooth', dur: 0.2, vol: 0.18, slideTo: 160 }); }
  dash() { this.noise({ dur: 0.18, vol: 0.13, freq: 1800, sweepTo: 400, q: 1.1 }); }

  /* ---------------- music sequencer ---------------- */
  setMood(mood) {
    this.mood = mood;
    if (!this.ready) return;
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(mood && mood.on ? (mood.vol ?? 0.34) : 0, this.ctx.currentTime, 0.6);
    if (mood && !this._timer) this._startSequencer();
  }

  _startSequencer() {
    if (this._timer) return;
    this._nextTime = this.ctx.currentTime + 0.08;
    this._timer = setInterval(() => this._schedule(), 25);
  }

  _schedule() {
    if (!this.ready) return;
    const mood = this.mood;
    if (!mood || !mood.on) return;
    const spb = 60 / mood.bpm / 2; // 8th notes
    while (this._nextTime < this.ctx.currentTime + 0.15) {
      this._playStep(this._step, this._nextTime, mood);
      this._step++;
      this._nextTime += spb;
    }
  }

  _playStep(step, when, mood) {
    const root = mood.root ?? 55;
    const scale = SCALES[mood.scale] || SCALES.minor;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;

    // bass
    const bassPat = mood.bass || [0, null, 0, null, 3, null, 0, null, 5, null, 3, null, 0, null, null, null];
    const bn = bassPat[s];
    if (bn !== null && bn !== undefined) {
      const f = root * Math.pow(2, scale[bn % scale.length] / 12 + (bn >= 7 ? 1 : 0));
      this._midi(f, when, 0.24, 'triangle', mood.drumVol ?? 0.22, mood);
    }
    // arp
    const arpPat = mood.arp || [0, null, 4, null, 7, null, 4, null, 2, null, 4, null, 7, null, 9, null];
    const an = arpPat[s];
    if (an !== null && an !== undefined && (mood.arpOn !== false)) {
      const f = root * 4 * Math.pow(2, scale[an % scale.length] / 12);
      this._midi(f, when, mood.arpDur ?? 0.1, mood.arpWave || 'square', (mood.arpVol ?? 0.055), mood);
    }
    // drums
    if (mood.drums) {
      if (s % 8 === 0) this._kick(when, mood.drumVol ?? 0.22);
      if (s % 8 === 4) this._snare(when, (mood.drumVol ?? 0.22) * 0.6);
      if (s % 2 === 1) this._hat(when, (mood.drumVol ?? 0.22) * 0.12);
    }
    if (mood.hats && s % 4 === 2) this._hat(when, 0.05);
  }

  _midi(freq, when, dur, type, vol, mood) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    g.connect(this.musicBus);
    if (mood && mood.send) { const s = this.ctx.createGain(); s.gain.value = mood.send; g.connect(s); s.connect(this.verb); }
    o.start(when);
    o.stop(when + dur + 0.05);
  }
  _kick(when, vol) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(130, when);
    o.frequency.exponentialRampToValueAtTime(42, when + 0.12);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    o.connect(g); g.connect(this.musicBus);
    o.start(when); o.stop(when + 0.2);
  }
  _snare(when, vol) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 1600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
    src.connect(f); f.connect(g); g.connect(this.musicBus);
    src.start(when); src.stop(when + 0.16);
  }
  _hat(when, vol) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    src.connect(f); f.connect(g); g.connect(this.musicBus);
    src.start(when); src.stop(when + 0.07);
  }
}

export const MOODS = {
  calm: { on: true, bpm: 92, root: 55, scale: 'major', drums: false, vol: 0.22, arpVol: 0.05, bass: [0, null, null, null, 4, null, null, null, 2, null, null, null, 5, null, null, null], send: 0.3 },
  lobby: { on: true, bpm: 104, root: 55, scale: 'major', drums: false, vol: 0.26, arpVol: 0.06, bass: [0, null, 4, null, 2, null, null, null, 5, null, 4, null, 2, null, null, null], send: 0.35 },
  tense: { on: true, bpm: 118, root: 49, scale: 'dorian', drums: true, vol: 0.26, arpVol: 0.05, bass: [0, 0, null, 3, null, 0, null, null, 5, null, 3, null, 0, null, null, null], send: 0.2 },
  action: { on: true, bpm: 142, root: 49, scale: 'minor', drums: true, vol: 0.3, arpVol: 0.05, bass: [0, null, 0, null, 3, null, 0, 2, 5, null, 3, null, 0, null, 4, null], send: 0.15 },
  boss: { on: true, bpm: 152, root: 41, scale: 'weird', drums: true, vol: 0.32, arpVol: 0.045, arpWave: 'sawtooth', bass: [0, 0, 1, 0, null, 3, null, 1, 0, 0, 5, null, 4, null, 3, null], send: 0.22 },
  tense2: { on: true, bpm: 86, root: 44, scale: 'minor', drums: false, vol: 0.2, arpVol: 0.045, arpWave: 'triangle', bass: [0, null, null, null, 0, null, 2, null, null, null, 3, null, null, null, null, null], send: 0.4 },
  victory: { on: true, bpm: 120, root: 55, scale: 'major', drums: true, vol: 0.28, arpVol: 0.07, bass: [0, null, 4, null, 5, null, 4, null, 0, null, 4, null, 5, null, 7, null], send: 0.35 },
};
