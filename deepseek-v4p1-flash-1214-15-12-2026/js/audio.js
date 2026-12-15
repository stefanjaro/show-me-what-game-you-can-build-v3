const TRACKS = {
  title: {
    bpm: 82,
    chords: [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [48, 52, 55, 59],
      [55, 59, 62, 67],
    ],
    pad: true,
    padWave: 'triangle',
    padVol: 0.05,
    bass: [0, null, null, null, null, null, null, 0, null, null, 7, null, null, null, null, null],
    bassWave: 'sine',
    bassVol: 0.16,
    bassDur: 0.7,
    arp: [0, null, 1, 2, null, 3, 2, null, 1, null, 3, 4, null, 2, 1, null],
    arpWave: 'sine',
    arpVol: 0.055,
    arpDur: 0.55,
    arpOctave: 12,
    kick: [],
    snare: [],
    hat: [null, 0.15, null, null, 0.1, null, 0.18, null, null, 0.15, null, null, 0.1, null, 0.16, null],
    bell: true,
  },
  act1: {
    bpm: 124,
    chords: [
      [60, 64, 67, 72],
      [57, 60, 64, 69],
      [53, 57, 60, 65],
      [55, 59, 62, 67],
    ],
    pad: true,
    padWave: 'sawtooth',
    padVol: 0.022,
    bass: [0, null, 0, 12, null, 0, 7, null, 0, null, 0, 12, null, 7, 0, 7],
    bassWave: 'triangle',
    bassVol: 0.18,
    bassDur: 0.16,
    arp: [0, 2, 1, 3, 2, 4, 3, 2, 1, 3, 2, 4, 3, 2, 4, 5],
    arpWave: 'triangle',
    arpVol: 0.055,
    arpDur: 0.16,
    arpOctave: 12,
    kick: [1, 0, 0, 0, 0.8, 0, 0, 0, 1, 0, 0, 0, 0.8, 0, 0.5, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.25, 0, 0.2, 0.1, 0.25, 0, 0.2, 0.1, 0.25, 0, 0.2, 0.1, 0.25, 0, 0.2, 0.15],
  },
  act2: {
    bpm: 96,
    chords: [
      [62, 65, 69, 72],
      [58, 62, 65, 69],
      [55, 58, 62, 65],
      [60, 64, 67, 72],
    ],
    pad: true,
    padWave: 'sine',
    padVol: 0.045,
    bass: [0, null, null, 0, null, null, 7, null, null, 0, null, null, 12, null, 7, null],
    bassWave: 'sine',
    bassVol: 0.2,
    bassDur: 0.28,
    arp: [0, 1, 2, 3, null, 2, 3, 4, null, 3, 2, 1, 0, 2, null, 4],
    arpWave: 'sine',
    arpVol: 0.075,
    arpDur: 0.32,
    arpOctave: 12,
    kick: [0.7, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0.4, 0],
    snare: [],
    hat: [0.12, 0, 0.08, 0.12, 0, 0.08, 0.12, 0, 0.12, 0, 0.08, 0.12, 0, 0.08, 0.12, 0.06],
  },
  act3: {
    bpm: 132,
    chords: [
      [52, 55, 59, 64],
      [48, 52, 55, 60],
      [50, 54, 57, 62],
      [47, 50, 54, 59],
    ],
    pad: true,
    padWave: 'sawtooth',
    padVol: 0.02,
    bass: [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 0, 12, 7, 12],
    bassWave: 'sawtooth',
    bassVol: 0.12,
    bassDur: 0.1,
    arp: [0, 2, 1, 3, 2, 4, 3, 2, 1, 3, 2, 4, 3, 5, 4, 2],
    arpWave: 'square',
    arpVol: 0.035,
    arpDur: 0.12,
    arpOctave: 12,
    kick: [1, 0, 0, 0.6, 1, 0, 0, 0.6, 1, 0, 0, 0.6, 1, 0, 0.7, 0.6],
    snare: [0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0],
    hat: [0.2, 0.08, 0.16, 0.08, 0.2, 0.08, 0.16, 0.08, 0.2, 0.08, 0.16, 0.08, 0.2, 0.08, 0.16, 0.1],
  },
  act4: {
    bpm: 142,
    chords: [
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [48, 52, 55, 60],
      [45, 49, 52, 57],
    ],
    pad: true,
    padWave: 'sawtooth',
    padVol: 0.025,
    bass: [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 0, 12, 7, 12],
    bassWave: 'sawtooth',
    bassVol: 0.13,
    bassDur: 0.11,
    arp: [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 4, 3, 2, 1, 2],
    arpWave: 'square',
    arpVol: 0.038,
    arpDur: 0.11,
    arpOctave: 12,
    kick: [1, 0, 0.7, 0, 1, 0, 0.7, 0, 1, 0, 0.7, 0, 1, 0, 0.7, 0.7],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.5],
    hat: [0.22, 0.1, 0.18, 0.1, 0.22, 0.1, 0.18, 0.1, 0.22, 0.1, 0.18, 0.1, 0.22, 0.1, 0.18, 0.12],
    lead: [74, null, null, 77, null, 74, null, 72, null, 74, null, null, 70, null, 69, null],
    leadVol: 0.045,
  },
};

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.trackName = null;
    this.track = null;
    this.step = 0;
    this.bar = 0;
    this.nextStepTime = 0;
    this.paused = false;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('actinggod.muted') === '1';
    } catch (e) {
      /* ignore */
    }
    this._timer = null;
    this._noiseBuffer = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 5;
      this.comp.attack.value = 0.004;
      this.comp.release.value = 0.22;
      this.master.connect(this.comp);
      this.comp.connect(ctx.destination);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.62;
      this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.master);

      // cheap reverb
      const len = Math.floor(ctx.sampleRate * 2.2);
      const imp = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = imp.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.7);
        }
      }
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = imp;
      this.revReturn = ctx.createGain();
      this.revReturn.gain.value = 0.35;
      this.reverb.connect(this.revReturn);
      this.revReturn.connect(this.musicBus);
      this.revSend = ctx.createGain();
      this.revSend.gain.value = 1;
      this.revSend.connect(this.reverb);

      // tempo delay
      this.delay = ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.27;
      this.delayFb = ctx.createGain();
      this.delayFb.gain.value = 0.28;
      this.delayFilter = ctx.createBiquadFilter();
      this.delayFilter.type = 'lowpass';
      this.delayFilter.frequency.value = 2400;
      const delayOut = ctx.createGain();
      delayOut.gain.value = 0.35;
      this.delay.connect(this.delayFilter);
      this.delayFilter.connect(this.delayFb);
      this.delayFb.connect(this.delay);
      this.delayFilter.connect(delayOut);
      delayOut.connect(this.musicBus);

      // white noise buffer
      const nlen = ctx.sampleRate * 1.5;
      this._noiseBuffer = ctx.createBuffer(1, nlen, ctx.sampleRate);
      const nd = this._noiseBuffer.getChannelData(0);
      for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;

      this.ready = true;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.nextStepTime = ctx.currentTime + 0.08;
      this._timer = setInterval(() => this._scheduler(), 25);
    } catch (e) {
      console.warn('Audio unavailable', e);
      this.ready = false;
    }
  }

  setMuted(m) {
    this.muted = m;
    try {
      localStorage.setItem('actinggod.muted', m ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(m ? 0 : 0.72, this.ctx.currentTime + 0.12);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setTrack(name) {
    if (this.trackName === name) return;
    this.trackName = name;
    this.track = TRACKS[name] || null;
    this.step = 0;
    this.bar = 0;
    if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.09;
  }

  setPaused(p) {
    this.paused = p;
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(t);
      this.musicBus.gain.linearRampToValueAtTime(p ? 0.0 : 0.62, t + 0.12);
      if (!p) this.nextStepTime = t + 0.08;
    }
  }

  _scheduler() {
    if (!this.ready || !this.ctx || this.paused || !this.track) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const stepDur = 60 / this.track.bpm / 4;
    if (this.nextStepTime < ctx.currentTime - 0.3) this.nextStepTime = ctx.currentTime + 0.05;
    let guard = 0;
    while (this.nextStepTime < ctx.currentTime + 0.14 && guard++ < 8) {
      this._scheduleStep(this.step, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.step++;
      if (this.step >= 16) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  _scheduleStep(step, t, stepDur) {
    const tr = this.track;
    const ctx = this.ctx;
    const chord = tr.chords[this.bar % tr.chords.length];
    const root = chord[0];
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

    if (tr.pad && step === 0) {
      const dur = stepDur * 16;
      for (let i = 0; i < chord.length; i++) {
        const f = midi(chord[i]);
        const o = ctx.createOscillator();
        o.type = tr.padWave || 'triangle';
        o.frequency.value = f * (i === 0 ? 0.5 : 1);
        o.detune.value = (i - 1.5) * 4;
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = tr.padWave === 'sawtooth' ? 700 : 1400;
        const g = ctx.createGain();
        const v = (tr.padVol || 0.03) / (i === 0 ? 1 : 1.6);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + 0.35);
        g.gain.setValueAtTime(v, t + dur * 0.72);
        g.gain.linearRampToValueAtTime(0, t + dur * 1.02);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.musicBus);
        if (this.revSend) g.connect(this.revSend);
        o.start(t);
        o.stop(t + dur * 1.05);
      }
    }

    const bassVal = tr.bass && tr.bass[step];
    if (bassVal !== null && bassVal !== undefined) {
      const f = midi(root - 12 + bassVal);
      const o = ctx.createOscillator();
      o.type = tr.bassWave || 'triangle';
      o.frequency.value = f;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 480;
      flt.Q.value = 2;
      const g = ctx.createGain();
      const dur = (tr.bassDur || 0.18);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(tr.bassVol || 0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + dur + 0.03);
    }

    const arpVal = tr.arp && tr.arp[step];
    if (arpVal !== null && arpVal !== undefined) {
      const note = chord[arpVal % chord.length] + 12 * Math.floor(arpVal / chord.length) + (tr.arpOctave || 12);
      const f = midi(note);
      const o = ctx.createOscillator();
      o.type = tr.arpWave || 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      const dur = tr.arpDur || 0.2;
      const v = tr.arpVol || 0.05;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g);
      g.connect(this.musicBus);
      if (this.delay) g.connect(this.delay);
      if (this.revSend) g.connect(this.revSend);
      o.start(t);
      o.stop(t + dur + 0.04);
    }

    if (tr.lead && tr.lead[step] !== null && tr.lead[step] !== undefined) {
      const f = midi(tr.lead[step]);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      const dur = stepDur * 2.6;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(tr.leadVol || 0.04, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 2600;
      o.connect(flt);
      flt.connect(g);
      g.connect(this.musicBus);
      if (this.delay) g.connect(this.delay);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    if (tr.kick && tr.kick[step]) {
      const v = tr.kick[step];
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.42 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.2);
    }

    if (tr.snare && tr.snare[step]) {
      const v = tr.snare[step];
      this._noise(t, 0.14, 0.17 * v, 'bandpass', 1800, 1400, 0.8, this.musicBus, this.revSend);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.1 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.12);
    }

    if (tr.hat && tr.hat[step]) {
      this._noise(t, 0.035, 0.085 * tr.hat[step], 'highpass', 7200, 6500, 0.7, this.musicBus);
    }
  }

  _noise(t, dur, vol, type, f0, f1, q, bus, send) {
    const ctx = this.ctx;
    if (!this._noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q || 1;
    flt.frequency.setValueAtTime(f0, t);
    if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0007, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(bus || this.sfxBus);
    if (send) g.connect(send);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }

  _tone(t, { f, to, type = 'sine', dur = 0.15, vol = 0.2, attack = 0.008, bus, send, delayAmt }) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0007, t + dur);
    o.connect(g);
    const b = bus || this.sfxBus;
    g.connect(b);
    if (send) g.connect(send);
    if (delayAmt) {
      const dg = ctx.createGain();
      dg.gain.value = delayAmt;
      g.connect(dg);
      dg.connect(this.delay);
    }
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  sfx(name, opt = {}) {
    if (!this.ready || !this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    const bus = this.sfxBus;
    const rev = this.revSend;
    switch (name) {
      case 'click':
        this._tone(t, { f: 620, to: 900, type: 'triangle', dur: 0.09, vol: 0.16 });
        break;
      case 'hover':
        this._tone(t, { f: 800, to: 1000, type: 'sine', dur: 0.05, vol: 0.05 });
        break;
      case 'tick':
        this._tone(t, { f: 520 + Math.random() * 200, to: 500, type: 'triangle', dur: 0.035, vol: 0.028 });
        break;
      case 'collect':
      case 'star': {
        const base = name === 'star' ? 880 : 760;
        this._tone(t, { f: base, to: base * 1.5, type: 'sine', dur: 0.11, vol: 0.15, send: rev });
        this._tone(t + 0.055, { f: base * 1.5, type: 'triangle', dur: 0.16, vol: 0.11, send: rev });
        break;
      }
      case 'ring':
        [0, 0.06, 0.12, 0.18].forEach((d, i) => {
          this._tone(t + d, { f: 660 * Math.pow(1.26, i), type: 'triangle', dur: 0.2, vol: 0.14, send: rev, delayAmt: 0.2 });
        });
        this._noise(t, 0.35, 0.12, 'bandpass', 900, 3200, 1.2, bus);
        break;
      case 'boost':
        this._noise(t, 0.45, 0.18, 'bandpass', 400, 2800, 1.2, bus);
        this._tone(t, { f: 160, to: 480, type: 'sawtooth', dur: 0.35, vol: 0.09, send: rev });
        break;
      case 'hit':
        this._tone(t, { f: 180, to: 55, type: 'sawtooth', dur: 0.32, vol: 0.3 });
        this._noise(t, 0.28, 0.32, 'lowpass', 1100, 200, 0.8, bus);
        break;
      case 'deflect':
        this._tone(t, { f: 1250, to: 1650, type: 'triangle', dur: 0.16, vol: 0.25, send: rev });
        this._tone(t, { f: 2100, type: 'sine', dur: 0.22, vol: 0.13, send: rev });
        this._noise(t, 0.08, 0.16, 'highpass', 3500, 3000, 0.8, bus);
        break;
      case 'perfect':
        [1320, 1760, 2640].forEach((f, i) => this._tone(t + i * 0.035, { f, type: 'triangle', dur: 0.34, vol: 0.2, send: rev, delayAmt: 0.25 }));
        break;
      case 'returnHit':
        this._tone(t, { f: 150, to: 50, type: 'sine', dur: 0.28, vol: 0.42 });
        this._noise(t, 0.16, 0.22, 'bandpass', 700, 300, 0.8, bus);
        break;
      case 'shoot':
        this._tone(t, { f: 900 + Math.random() * 120, to: 400, type: 'square', dur: 0.055, vol: 0.035 });
        break;
      case 'pop':
        this._noise(t, 0.13, 0.16, 'bandpass', 1500, 500, 1.1, bus);
        this._tone(t, { f: 520 + Math.random() * 140, to: 150, type: 'triangle', dur: 0.16, vol: 0.16 });
        break;
      case 'enemyShoot':
        this._tone(t, { f: 300, to: 180, type: 'sawtooth', dur: 0.14, vol: 0.06 });
        break;
      case 'explode':
        this._noise(t, 0.4, 0.3, 'lowpass', 1800, 120, 0.7, bus);
        this._tone(t, { f: 130, to: 38, type: 'sine', dur: 0.38, vol: 0.32 });
        break;
      case 'bigExplode':
        this._noise(t, 0.9, 0.42, 'lowpass', 2200, 80, 0.6, bus, rev);
        this._tone(t, { f: 110, to: 28, type: 'sine', dur: 0.85, vol: 0.48 });
        this._tone(t + 0.08, { f: 70, to: 25, type: 'sawtooth', dur: 0.7, vol: 0.16 });
        break;
      case 'hallelujah':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          this._tone(t + i * 0.045, { f, type: 'triangle', dur: 1.1, vol: 0.17, attack: 0.02, send: rev, delayAmt: 0.3 });
          this._tone(t + i * 0.045, { f: f / 2, type: 'sine', dur: 1.0, vol: 0.12, send: rev });
        });
        this._noise(t, 0.9, 0.25, 'bandpass', 500, 5000, 0.9, bus, rev);
        break;
      case 'charge':
        this._tone(t, { f: 300, to: 900, type: 'triangle', dur: 0.25, vol: 0.12, send: rev });
        break;
      case 'rotate':
        this._tone(t, { f: 330 + (opt.pitch || 0), to: 440 + (opt.pitch || 0), type: 'triangle', dur: 0.085, vol: 0.16 });
        this._noise(t, 0.04, 0.08, 'bandpass', 1200, 900, 2, bus);
        break;
      case 'locked':
        this._tone(t, { f: 150, to: 110, type: 'square', dur: 0.12, vol: 0.07 });
        break;
      case 'bloop':
        this._tone(t + (opt.delay || 0), { f: 480 + (opt.pitch || 0), to: 880 + (opt.pitch || 0), type: 'sine', dur: 0.16, vol: 0.16, send: rev });
        break;
      case 'splash':
        this._noise(t, 0.55, 0.24, 'bandpass', 1400, 400, 1.1, bus, rev);
        [620, 760, 920, 1180].forEach((f, i) => this._tone(t + i * 0.07, { f, to: f * 1.4, type: 'sine', dur: 0.25, vol: 0.16, send: rev }));
        break;
      case 'solved':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
          this._tone(t + i * 0.085, { f, type: 'triangle', dur: 0.45, vol: 0.17, send: rev, delayAmt: 0.2 });
        });
        break;
      case 'fail':
        [392, 370, 349, 330].forEach((f, i) => this._tone(t + i * 0.19, { f, to: f * 0.94, type: 'sawtooth', dur: 0.34, vol: 0.13, send: rev }));
        this._noise(t, 0.5, 0.1, 'lowpass', 500, 120, 0.7, bus);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
          this._tone(t + i * 0.11, { f, type: 'triangle', dur: 0.7, vol: 0.2, send: rev, delayAmt: 0.3 });
          this._tone(t + i * 0.11, { f: f / 2, type: 'sine', dur: 0.55, vol: 0.14, send: rev });
        });
        break;
      case 'warn':
        this._tone(t, { f: 880, type: 'square', dur: 0.09, vol: 0.06 });
        this._tone(t + 0.13, { f: 880, type: 'square', dur: 0.09, vol: 0.06 });
        break;
      case 'laser':
        this._noise(t, 0.32, 0.26, 'bandpass', 3200, 500, 1.2, bus);
        this._tone(t, { f: 1400, to: 180, type: 'sawtooth', dur: 0.32, vol: 0.14 });
        break;
      case 'whoosh':
        this._noise(t, 0.6, 0.16, 'bandpass', 250, 2200, 1.3, bus, rev);
        break;
      case 'correct':
        this._tone(t, { f: 880, to: 1320, type: 'triangle', dur: 0.18, vol: 0.12, send: rev });
        break;
      case 'phase':
        [98, 146.8, 196, 293.7].forEach((f) => this._tone(t, { f, type: 'sawtooth', dur: 1.1, vol: 0.12, send: rev }));
        this._noise(t, 0.6, 0.2, 'lowpass', 1200, 150, 0.7, bus, rev);
        break;
      default:
        break;
    }
  }
}
