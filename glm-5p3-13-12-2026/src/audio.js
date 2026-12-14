// audio.js — 100% procedural WebAudio: sequenced music + synthesized SFX. No audio files.
import { midiFreq, rand } from './common.js';

const D2 = 38, F2 = 41, G2 = 43, A2 = 45, C2 = 36, Eb3 = 51;
const chords = {
  Dm: [50, 53, 57], Bb: [46, 50, 53], Gm: [50, 53, 58], A: [45, 49, 52],
  Dm7: [50, 53, 57, 60], Gm7: [50, 55, 58, 62], Eb: [Eb3, 55, 58],
  F: [53, 57, 60], C: [48, 52, 55], Am: [45, 48, 52]
};

// 32-step patterns (16th notes, 2 bars). 0/null = rest.
const TRACKS = {
  title: {
    bpm: 68, swing: 0, parts: {
      pad: { prog: [chords.Dm, chords.Bb, chords.Gm, chords.A], gain: 0.10, dur: 1.9 },
      lead: { notes: [74, 0, 0, 0, 0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0, 70, 0, 0, 0, 0, 0, 69, 0], wave: 'sine', gain: 0.08, dur: 0.7, bell: true },
      bass: { notes: [38, 0, 0, 0, 0, 0, 0, 0, 34, 0, 0, 0, 0, 0, 0, 0, 38, 0, 0, 0, 0, 0, 0, 0, 33, 0, 0, 0, 0, 0, 0, 0], gain: 0.22, dur: 0.5 }
    }
  },
  b1: {
    bpm: 100, swing: 0, parts: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      bass: { notes: [D2, 0, D2, 0, D2, 0, F2, G2, D2, 0, D2, 0, C2, 0, D2, 0, D2, 0, D2, 0, D2, 0, F2, G2, A2, 0, G2, 0, F2, 0, C2, 0], gain: 0.4, dur: 0.2 },
      pad: { prog: [chords.Dm, chords.Dm, chords.Bb, chords.A], gain: 0.07, dur: 1.9 },
      bossLead: { notes: [62, 0, 0, 0, 0, 0, 62, 0, 65, 0, 0, 0, 0, 0, 62, 0, 62, 0, 0, 0, 0, 0, 62, 0, 69, 0, 0, 0, 68, 0, 65, 0], wave: 'square', gain: 0.09, dur: 0.18 },
      bossSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1]
    }
  },
  f1: {
    bpm: 106, swing: 0, parts: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hat: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1],
      arp: { notes: [50, 53, 57, 60, 62, 60, 57, 53, 50, 53, 57, 60, 62, 0, 65, 0, 48, 53, 57, 60, 62, 60, 57, 53, 46, 50, 53, 57, 60, 0, 57, 0], wave: 'triangle', gain: 0.11, dur: 0.16 },
      bass: { notes: [D2, 0, 0, 0, D2, 0, 0, 0, F2, 0, 0, 0, D2, 0, 0, 0, C2, 0, 0, 0, C2, 0, 0, 0, 38, 0, 45, 0, 41, 0, 36, 0], gain: 0.36, dur: 0.4 },
      pad: { prog: [chords.Dm7, chords.Bb, chords.Gm7, chords.A], gain: 0.07, dur: 1.9 },
      bossLead: { notes: [69, 0, 0, 65, 0, 0, 62, 0, 0, 0, 69, 0, 0, 72, 0, 0, 69, 0, 0, 65, 0, 0, 62, 0, 0, 0, 70, 0, 0, 68, 0, 0], wave: 'square', gain: 0.08, dur: 0.15 },
      bossSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    }
  },
  f2: {
    bpm: 112, swing: 0.12, parts: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1],
      hat: [0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1],
      bass: { notes: [D2, 0, D2, 45, 0, D2, 0, C2, D2, 0, D2, 45, 0, D2, 0, F2, G2, 0, G2, 50, 0, G2, 0, F2, C2, 0, C2, 43, 45, 43, F2, C2], gain: 0.4, dur: 0.18 },
      pad: { prog: [chords.Dm7, chords.Dm7, chords.Gm7, chords.A], gain: 0.07, dur: 1.9 },
      lead: { notes: [65, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], wave: 'square', gain: 0.06, dur: 0.2 },
      bossLead: { notes: [62, 62, 0, 65, 0, 65, 0, 69, 62, 62, 0, 65, 0, 65, 0, 70, 62, 62, 0, 65, 0, 65, 0, 69, 74, 0, 72, 0, 70, 0, 69, 0], wave: 'square', gain: 0.08, dur: 0.14 },
      bossSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1]
    }
  },
  f3: {
    bpm: 116, swing: 0, parts: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      bass: { notes: [D2, D2, 0, D2, D2, 0, D2, D2, D2, D2, 0, D2, D2, 0, F2, F2, 51, 51, 0, 51, 51, 0, 51, 51, C2, C2, 0, C2, C2, 0, 45, 45], gain: 0.34, dur: 0.13 },
      lead: { notes: [62, 0, 0, 0, 63, 0, 0, 0, 62, 0, 0, 0, 0, 0, 65, 0, 62, 0, 0, 0, 63, 0, 0, 0, 68, 0, 0, 0, 0, 0, 63, 0], wave: 'sawtooth', gain: 0.07, dur: 0.13 },
      pad: { prog: [chords.Dm, chords.Dm, chords.Eb, chords.A], gain: 0.08, dur: 1.9 },
      bossLead: { notes: [69, 0, 69, 0, 72, 0, 69, 0, 68, 0, 68, 0, 65, 0, 63, 0, 69, 0, 69, 0, 72, 0, 74, 0, 75, 0, 74, 0, 72, 0, 68, 0], wave: 'square', gain: 0.08, dur: 0.13 },
      bossSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1]
    }
  },
  f4: {
    bpm: 126, swing: 0, parts: {
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      bass: { notes: [D2, D2, D2, D2, D2, D2, D2, D2, C2, C2, C2, C2, C2, C2, C2, C2, 46, 46, 46, 46, 46, 46, 46, 46, 45, 45, 45, 45, 45, 45, 47, 47], gain: 0.4, dur: 0.15 },
      lead: { notes: [62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 65, 0, 70, 0, 69, 0, 65, 0, 69, 0, 72, 0, 70, 69, 65, 0, 62, 0, 65, 0, 67, 0], wave: 'sawtooth', gain: 0.09, dur: 0.17 },
      pad: { prog: [chords.Dm, chords.Bb, chords.Gm, chords.A], gain: 0.09, dur: 1.9 },
      bossLead: { notes: [74, 0, 74, 0, 0, 74, 0, 72, 74, 0, 74, 0, 0, 77, 0, 74, 72, 0, 72, 0, 0, 72, 0, 70, 69, 0, 72, 0, 74, 0, 76, 0], wave: 'square', gain: 0.09, dur: 0.15 },
      bossSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    }
  },
  ending: {
    bpm: 92, swing: 0, parts: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      bass: { notes: [41, 0, 0, 0, 41, 0, 0, 0, 46, 0, 0, 0, 46, 0, 0, 0, 48, 0, 0, 0, 48, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0], gain: 0.3, dur: 0.4 },
      lead: { notes: [65, 0, 0, 64, 62, 0, 0, 0, 70, 0, 0, 69, 67, 0, 0, 0, 69, 0, 0, 67, 65, 0, 0, 0, 62, 0, 64, 0, 65, 0, 0, 0], wave: 'triangle', gain: 0.1, dur: 0.3 },
      pad: { prog: [chords.F, chords.Bb, chords.C, chords.C], gain: 0.1, dur: 2.2 }
    }
  }
};

export class AudioSys {
  constructor() {
    this.ctx = null; this.muted = false; this.ready = false;
    this.track = null; this.trackName = null; this.step = 0; this.nextTime = 0;
    this.timer = null; this.bossMode = false;
    this._noiseBuf = null;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.85;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.62; this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
    // echo send for leads/bells
    this.echo = this.ctx.createDelay(0.6); this.echo.delayTime.value = 0.27;
    this.echoFb = this.ctx.createGain(); this.echoFb.gain.value = 0.34;
    this.echo.connect(this.echoFb); this.echoFb.connect(this.echo);
    this.echoOut = this.ctx.createGain(); this.echoOut.gain.value = 0.5;
    this.echo.connect(this.echoOut); this.echoOut.connect(this.musicBus);
    // noise buffer (2s white)
    const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
    this.ready = true;
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.85; }

  // ---------- primitive synth helpers ----------
  tone({ f = 440, f2, dur = 0.2, type = 'sine', gain = 0.2, when = 0, attack = 0.005, out, vibrato = 0, slideCurve } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2 !== undefined) {
      if (slideCurve) o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
      else o.frequency.linearRampToValueAtTime(Math.max(f2, 1), t + dur);
    }
    if (vibrato) {
      const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      lfo.frequency.value = vibrato; lg.gain.value = f * 0.012;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return { o, g };
  }
  noise({ dur = 0.2, gain = 0.2, filter = 'bandpass', freq = 1000, freq2, q = 1, when = 0, out } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource(); src.buffer = this._noiseBuf;
    src.loop = true; src.playbackRate.value = rand(0.9, 1.1);
    const fl = this.ctx.createBiquadFilter(); fl.type = filter; fl.frequency.setValueAtTime(freq, t);
    if (freq2 !== undefined) fl.frequency.exponentialRampToValueAtTime(Math.max(freq2, 10), t + dur);
    fl.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(out || this.sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // ---------- SFX ----------
  sfx(name, opt = {}) {
    if (!this.ctx) return;
    const S = this;
    switch (name) {
      case 'swing': S.noise({ dur: 0.14, gain: 0.16, filter: 'highpass', freq: 600, freq2: 3200 }); break;
      case 'bonk': S.tone({ f: 240, f2: 70, dur: 0.09, type: 'square', gain: 0.22 }); S.noise({ dur: 0.05, gain: 0.14, filter: 'lowpass', freq: 900 }); break;
      case 'crunch': S.noise({ dur: 0.09, gain: 0.2, filter: 'lowpass', freq: 1600 }); S.tone({ f: 900, f2: 500, dur: 0.04, type: 'square', gain: 0.1 }); S.tone({ f: 660, f2: 300, dur: 0.05, type: 'square', gain: 0.08, when: 0.03 }); break;
      case 'clang': S.tone({ f: 820, dur: 0.12, type: 'square', gain: 0.12 }); S.tone({ f: 831, dur: 0.12, type: 'square', gain: 0.12 }); S.noise({ dur: 0.1, gain: 0.1, filter: 'highpass', freq: 3000 }); break;
      case 'zip': S.noise({ dur: 0.12, gain: 0.14, filter: 'highpass', freq: 1500, freq2: 6000 }); S.tone({ f: 1200, f2: 2400, dur: 0.07, type: 'square', gain: 0.05 }); break;
      case 'thwack': S.noise({ dur: 0.08, gain: 0.2, filter: 'bandpass', freq: 700, q: 2 }); break;
      case 'soul': S.tone({ f: 700 + rand(-40, 40), f2: 1500, dur: 0.14, type: 'sine', gain: 0.08 }); break;
      case 'heal': S.tone({ f: 520, dur: 0.25, type: 'sine', gain: 0.12 }); S.tone({ f: 780, dur: 0.3, type: 'sine', gain: 0.1, when: 0.09 }); break;
      case 'hurt': S.tone({ f: 200, f2: 55, dur: 0.2, type: 'sawtooth', gain: 0.3 }); S.noise({ dur: 0.12, gain: 0.16, filter: 'lowpass', freq: 500 }); break;
      case 'grunt': S.tone({ f: 110, f2: 70, dur: 0.16, type: 'square', gain: 0.16, vibrato: 20 }); break;
      case 'dash': S.noise({ dur: 0.16, gain: 0.16, filter: 'highpass', freq: 2600, freq2: 300 }); break;
      case 'poof': S.noise({ dur: 0.3, gain: 0.2, filter: 'lowpass', freq: 900, freq2: 150 }); S.tone({ f: 90, f2: 45, dur: 0.25, type: 'sine', gain: 0.2 }); break;
      case 'bones': for (let i = 0; i < 4; i++) S.tone({ f: rand(500, 900), f2: rand(200, 400), dur: 0.05, type: 'square', gain: 0.09, when: i * 0.045 }); break;
      case 'spawn': S.tone({ f: 50, f2: 130, dur: 0.45, type: 'sawtooth', gain: 0.14, slideCurve: true }); break;
      case 'ding': S.tone({ f: 880, dur: 0.5, type: 'sine', gain: 0.16 }); S.tone({ f: 1320, dur: 0.7, type: 'sine', gain: 0.1, when: 0.03 }); break;
      case 'pa': S.noise({ dur: 0.18, gain: 0.08, filter: 'bandpass', freq: 2000, q: 0.5 }); break;
      case 'blip': S.tone({ f: opt.pitch ? opt.pitch * rand(0.94, 1.06) : 300, dur: 0.045, type: 'square', gain: 0.07 }); break;
      case 'select': S.tone({ f: 540, f2: 660, dur: 0.07, type: 'square', gain: 0.08 }); break;
      case 'correct': S.tone({ f: 660, dur: 0.12, type: 'square', gain: 0.1 }); S.tone({ f: 990, dur: 0.2, type: 'square', gain: 0.1, when: 0.1 }); break;
      case 'wrong': S.tone({ f: 130, dur: 0.3, type: 'sawtooth', gain: 0.2 }); S.tone({ f: 123, dur: 0.3, type: 'sawtooth', gain: 0.2 }); break;
      case 'wave': S.tone({ f: 60, f2: 130, dur: 0.3, type: 'sine', gain: 0.4, slideCurve: true }); S.noise({ dur: 0.1, gain: 0.1, filter: 'lowpass', freq: 400 }); break;
      case 'roar': {
        if (!S._dist) {
          const ws = S.ctx.createWaveShaper(); const c = new Float32Array(256);
          for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 3);
          ws.curve = c; S._dist = ws; S._dist.connect(S.sfxBus);
        }
        const r = S.tone({ f: 90, f2: 38, dur: 0.7, type: 'sawtooth', gain: 0.5, slideCurve: true, vibrato: 11, out: S._dist });
        if (r) { S.sfxBus; }
        S.noise({ dur: 0.6, gain: 0.12, filter: 'lowpass', freq: 800, freq2: 200 });
        break;
      }
      case 'laugh': [0, 0.13, 0.26].forEach((w, i) => S.tone({ f: 330 - i * 55, f2: 300 - i * 55, dur: 0.11, type: 'sawtooth', gain: 0.16, when: w, vibrato: 26 })); break;
      case 'jingle': [62, 65, 69, 74].forEach((m, i) => S.tone({ f: midiFreq(m), dur: 0.22, type: 'square', gain: 0.11, when: i * 0.09 })); break;
      case 'sting': [57, 53, 50, 45].forEach((m, i) => S.tone({ f: midiFreq(m), dur: 0.7, type: 'sawtooth', gain: 0.12, when: i * 0.3, out: S.musicBus })); break;
      case 'splash': S.noise({ dur: 0.25, gain: 0.2, filter: 'bandpass', freq: 500, q: 0.6 }); S.tone({ f: 300, f2: 90, dur: 0.18, type: 'sine', gain: 0.14 }); break;
      case 'shatter': S.noise({ dur: 0.15, gain: 0.2, filter: 'highpass', freq: 2600 }); for (let i = 0; i < 3; i++) S.tone({ f: rand(1800, 3200), dur: 0.06, type: 'sine', gain: 0.06, when: i * 0.03 }); break;
      case 'fire': S.noise({ dur: 0.4, gain: 0.18, filter: 'lowpass', freq: 2000, freq2: 300 }); break;
      case 'perk': [62, 66, 69, 74].forEach((m, i) => S.tone({ f: midiFreq(m), dur: 0.14, type: 'triangle', gain: 0.12, when: i * 0.06 })); break;
      case 'fanfare': { const mel = [62, 62, 62, 65, 69, 0, 67, 69, 70, 0, 0, 0, 65, 65, 65, 67, 70, 0, 74, 0, 0, 0, 0, 0]; let tt = 0; for (const m of mel) { if (m) { S.tone({ f: midiFreq(m), dur: 0.16, type: 'square', gain: 0.11, when: tt, out: S.musicBus }); S.tone({ f: midiFreq(m - 12), dur: 0.16, type: 'triangle', gain: 0.14, when: tt, out: S.musicBus }); } tt += 0.155; } break; }
      case 'swoosh': S.noise({ dur: 0.35, gain: 0.1, filter: 'highpass', freq: 300, freq2: 1800 }); break;
      case 'coffee': S.tone({ f: 180, f2: 320, dur: 0.3, type: 'sine', gain: 0.14, slideCurve: true }); S.noise({ dur: 0.2, gain: 0.08, filter: 'bandpass', freq: 800 }); break;
      case 'dingDing': S.sfx('ding'); S.tone({ f: 880, dur: 0.5, type: 'sine', gain: 0.12, when: 0.35 }); break;
    }
  }

  // ---------- music sequencer ----------
  play(name) {
    if (!this.ctx) return;
    if (this.trackName === name && this.timer) return;
    this.trackName = name;
    this.track = TRACKS[name] || TRACKS.title;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    if (!this.timer) this.timer = setInterval(() => this._pump(), 27);
  }
  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.track = null; this.trackName = null;
  }
  setBossMode(on) { this.bossMode = !!on; }
  _pump() {
    if (!this.ctx || !this.track) return;
    const spb = 60 / this.track.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.14) {
      this._step(this.step, this.nextTime, spb);
      this.step = (this.step + 1) % 32;
      this.nextTime += spb;
    }
  }
  _step(i, t, spb) {
    if (this.muted) return;
    const p = this.track.parts, when = t - this.ctx.currentTime;
    const sw = this.track.swing || 0;
    const swung = (i % 2 === 1) ? sw * spb : 0;
    const w = when + swung;
    if (p.kick && p.kick[i]) this._kick(w);
    if (p.hat && p.hat[i]) this._hat(w, i % 8 === 7);
    if (p.snare && p.snare[i]) this._snare(w);
    if (this.bossMode && p.bossSnare && p.bossSnare[i]) this._snare(w, 0.1);
    const b = p.bass;
    if (b && b.notes[i]) this._bass(w, b.notes[i], b);
    const l = p.lead;
    if (l && l.notes[i]) this._lead(w, l.notes[i], l);
    const a = p.arp;
    if (a && a.notes[i]) this._lead(w, a.notes[i], { ...a, gain: a.gain * 0.8 });
    const bl = p.bossLead;
    if (this.bossMode && bl && bl.notes[i]) this._lead(w, bl.notes[i], bl);
    const pad = p.pad;
    if (pad && i % 8 === 0) {
      const ch = pad.prog[(i / 8) % pad.prog.length | 0];
      this._pad(w, ch, pad);
    }
  }
  _kick(w) {
    const t = this.ctx.currentTime + Math.max(w, 0.001);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.16);
  }
  _hat(w, open) {
    const t = this.ctx.currentTime + Math.max(w, 0.001);
    const src = this.ctx.createBufferSource(); src.buffer = this._noiseBuf;
    const fl = this.ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 6800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(open ? 0.09 : 0.055, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (open ? 0.09 : 0.035));
    src.connect(fl); fl.connect(g); g.connect(this.musicBus);
    src.start(t); src.stop(t + 0.12);
  }
  _snare(w, gain = 0.13) {
    const t = this.ctx.currentTime + Math.max(w, 0.001);
    const src = this.ctx.createBufferSource(); src.buffer = this._noiseBuf;
    const fl = this.ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1900; fl.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(fl); fl.connect(g); g.connect(this.musicBus);
    src.start(t); src.stop(t + 0.13);
    this.tone({ f: 190, f2: 120, dur: 0.08, type: 'triangle', gain: 0.1, when: Math.max(w, 0.001), out: this.musicBus });
  }
  _bass(w, m, cfg) {
    const t = this.ctx.currentTime + Math.max(w, 0.001);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), fl = this.ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = midiFreq(m);
    fl.type = 'lowpass'; fl.frequency.value = 420; fl.Q.value = 1.1;
    const sub = this.ctx.createOscillator(), sg = this.ctx.createGain();
    sub.type = 'sine'; sub.frequency.value = midiFreq(m - 12); sg.gain.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(cfg.gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.dur);
    o.connect(fl); sub.connect(sg); sg.connect(g); fl.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + cfg.dur + 0.05); sub.start(t); sub.stop(t + cfg.dur + 0.05);
  }
  _lead(w, m, cfg) {
    const t = this.ctx.currentTime + Math.max(w, 0.001);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), fl = this.ctx.createBiquadFilter();
    o.type = cfg.wave || 'square'; o.frequency.value = midiFreq(m);
    fl.type = 'lowpass'; fl.frequency.value = 2400;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(cfg.gain, t + (cfg.bell ? 0.012 : 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.dur + (cfg.bell ? 0.5 : 0));
    o.connect(fl); fl.connect(g); g.connect(this.musicBus); g.connect(this.echo);
    o.start(t); o.stop(t + cfg.dur + (cfg.bell ? 0.55 : 0.06));
  }
  _pad(w, ch, cfg) {
    const t = this.ctx.currentTime + Math.max(w, 0.001);
    for (const m of ch) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), fl = this.ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = midiFreq(m);
      fl.type = 'lowpass'; fl.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(cfg.gain, t + cfg.dur * 0.35);
      g.gain.setValueAtTime(cfg.gain, t + cfg.dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.dur);
      o.connect(fl); fl.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + cfg.dur + 0.1);
    }
  }
}

export const audio = new AudioSys();
