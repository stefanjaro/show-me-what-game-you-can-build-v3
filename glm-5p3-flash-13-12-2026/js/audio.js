const A = {
  ctx: null, master: null, sfxG: null, musG: null, noiseBuf: null,
  muted: false, ok: false,
  init() {
    if (this.ok) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.sfxG = this.ctx.createGain(); this.sfxG.gain.value = 0.5; this.sfxG.connect(this.master);
      this.musG = this.ctx.createGain(); this.musG.gain.value = 0.5; this.musG.connect(this.master);
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ok = true;
      return true;
    } catch (e) { return false; }
  },
  resume() { if (this.ok && this.ctx.state === 'suspended') this.ctx.resume(); },
  setMuted(m) { this.muted = m; if (this.ok) this.master.gain.value = m ? 0 : 1; },
  tone(type, f0, f1, t0, dur, vol, dest, curve) {
    if (!this.ok) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + (curve || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || this.sfxG);
    o.start(t0); o.stop(t0 + dur + 0.06);
  },
  noise(t0, dur, vol, ftype, f0, f1, dest, q) {
    if (!this.ok) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = ftype || 'lowpass';
    f.frequency.setValueAtTime(f0 || 1000, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    if (q) f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfxG);
    s.start(t0); s.stop(t0 + dur + 0.05);
  },
  now() { return this.ok ? this.ctx.currentTime : 0; },
  blip() { if (!this.ok) return; this.tone('square', 620, 900, this.now(), 0.07, 0.12); },
  select() { if (!this.ok) return; const t = this.now(); this.tone('square', 520, 520, t, 0.06, 0.1); this.tone('square', 780, 780, t + 0.07, 0.09, 0.1); },
  tickText() { if (!this.ok) return; this.tone('triangle', 1100 + Math.random() * 300, 900, this.now(), 0.025, 0.03); },
  slurp(i) {
    if (!this.ok) return;
    const t = this.now(), p = 1 + i * 0.09;
    this.tone('sawtooth', 420 * p, 110, t, 0.26, 0.16);
    this.noise(t, 0.22, 0.08, 'bandpass', 900 * p, 2600, null, 2);
  },
  pop(i) { if (!this.ok) return; const p = 1 + (i || 0) * 0.12; const t = this.now(); this.tone('sine', 320 * p, 640 * p, t, 0.09, 0.2); this.tone('triangle', 660 * p, 990 * p, t + 0.02, 0.07, 0.1); },
  gulp() { if (!this.ok) return; const t = this.now(); this.tone('sine', 240, 520, t, 0.16, 0.18); this.tone('sine', 520, 180, t + 0.12, 0.18, 0.14); },
  whack() { if (!this.ok) return; const t = this.now(); this.noise(t, 0.12, 0.3, 'lowpass', 1400, 300); this.tone('sine', 160, 55, t, 0.14, 0.35); },
  bonk() { if (!this.ok) return; const t = this.now(); this.tone('triangle', 300, 90, t, 0.18, 0.28); this.noise(t, 0.08, 0.18, 'lowpass', 900, 200); },
  clang() { if (!this.ok) return; const t = this.now(); this.tone('square', 220, 200, t, 0.1, 0.14); this.noise(t, 0.1, 0.14, 'highpass', 2400, 900); },
  dash() { if (!this.ok) return; this.noise(this.now(), 0.2, 0.16, 'highpass', 500, 3200); },
  hurt() { if (!this.ok) return; const t = this.now(); this.tone('square', 240, 65, t, 0.28, 0.26); this.noise(t, 0.15, 0.2, 'lowpass', 800, 150); },
  alarm() { if (!this.ok) return; const t = this.now(); for (let i = 0; i < 3; i++) { this.tone('square', 640, 640, t + i * 0.24, 0.1, 0.14); this.tone('square', 880, 880, t + i * 0.24 + 0.11, 0.1, 0.14); } },
  roar() { if (!this.ok) return; const t = this.now(); this.tone('sawtooth', 95, 45, t, 0.9, 0.3); this.tone('sawtooth', 101, 48, t, 0.9, 0.24); this.noise(t, 0.8, 0.16, 'lowpass', 500, 90); },
  fanfare() {
    if (!this.ok) return;
    const t = this.now(), ns = [523, 659, 784, 1046, 1318];
    ns.forEach((f, i) => { this.tone('square', f, f, t + i * 0.09, 0.16, 0.12); this.tone('triangle', f * 2, f * 2, t + i * 0.09, 0.1, 0.05); });
  },
  ticket() { if (!this.ok) return; const t = this.now(); for (let i = 0; i < 6; i++) this.noise(t + i * 0.045, 0.03, 0.09, 'highpass', 3800); },
  rage() { if (!this.ok) return; this.tone('sawtooth', 180, 70, this.now(), 0.4, 0.2); },
  heal() { if (!this.ok) return; const t = this.now(); this.tone('sine', 520, 780, t, 0.14, 0.16); this.tone('sine', 780, 1180, t + 0.1, 0.2, 0.14); },
  note() { if (!this.ok) return; this.tone('triangle', 880, 1180, this.now(), 0.16, 0.1); },
  buzz() { if (!this.ok) return; this.tone('sawtooth', 130, 110, this.now(), 0.22, 0.14); },
  shock() { if (!this.ok) return; const t = this.now(); this.noise(t, 0.3, 0.3, 'lowpass', 1100, 120); this.tone('sine', 120, 45, t, 0.3, 0.3); },
  charge() { if (!this.ok) return; this.tone('sine', 220, 860, this.now(), 0.55, 0.16); },
  perfect() { if (!this.ok) return; const t = this.now(); [784, 988, 1318].forEach((f, i) => this.tone('triangle', f, f, t + i * 0.06, 0.12, 0.13)); },

  music: {
    kind: null, step: 0, nextT: 0, timer: null,
    patterns: {
      menu: { bpm: 92, root: 57, scale: [0, 3, 5, 7, 10], bass: [0, null, null, 0, null, null, 3, null, 5, null, null, 5, null, null, 7, null], lead: [null, null, 4, null, null, 2, null, null, 3, null, null, null, 4, null, 2, null], hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
      stage0: { bpm: 108, root: 58, scale: [0, 2, 4, 7, 9], bass: [0, null, 0, null, 4, null, 3, null, 0, null, 0, null, 2, null, 3, null], lead: [4, null, 2, 3, null, 4, null, null, 2, null, 4, null, 5, 4, null, null], hat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1], kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1] },
      stage1: { bpm: 118, root: 60, scale: [0, 2, 4, 7, 9], bass: [0, 0, null, 0, null, 4, null, null, 3, 3, null, 3, null, 5, null, null], lead: [null, 4, null, 6, 4, null, 5, null, 4, null, 2, 4, null, 5, null, null], hat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1], kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0] },
      stage2: { bpm: 104, root: 55, scale: [0, 3, 5, 7, 10], bass: [0, null, 0, null, 0, null, 2, null, 3, null, 3, null, 4, null, 2, null], lead: [null, null, 3, null, 2, null, null, 4, null, null, 3, null, 5, null, 3, 2], hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0] },
      boss: { bpm: 132, root: 57, scale: [0, 3, 5, 7, 10], bass: [0, 0, null, 0, 0, null, 3, null, 0, 0, null, 0, 4, null, 3, 2], lead: [7, null, 5, 7, null, 4, null, 7, 5, null, 3, 5, null, 2, null, 4], hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0] },
      ending: { bpm: 84, root: 60, scale: [0, 2, 4, 7, 9], bass: [0, null, null, null, 4, null, null, null, 5, null, null, null, 3, null, null, null], lead: [4, null, null, 5, null, null, 4, null, 2, null, null, 4, null, null, null, null], hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] }
    },
    play(kind) {
      if (!A.ok) return;
      if (this.kind === kind) return;
      this.stop();
      if (!this.patterns[kind]) return;
      this.kind = kind; this.step = 0;
      this.nextT = A.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 45);
    },
    stop() {
      this.kind = null;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
    },
    tick() {
      if (!this.kind || !A.ok) return;
      const p = this.patterns[this.kind];
      const stepDur = 60 / p.bpm / 4;
      while (this.nextT < A.ctx.currentTime + 0.18) {
        const s = this.step % 16, t = this.nextT;
        const bd = p.bass[s];
        if (bd !== null && bd !== undefined) {
          const f = 440 * Math.pow(2, (p.root + p.scale[bd % p.scale.length] - 69) / 12);
          A.tone('triangle', f, f, t, stepDur * 1.7, 0.15, A.musG, 0.01);
        }
        const ld = p.lead[s];
        if (ld !== null && ld !== undefined) {
          const f = 440 * Math.pow(2, (p.root + 12 + p.scale[ld % p.scale.length] - 69) / 12);
          A.tone('square', f, f, t, stepDur * 0.9, 0.05, A.musG, 0.005);
        }
        if (p.hat[s]) A.noise(t, 0.03, 0.02, 'highpass', 7000, null, A.musG);
        if (p.kick[s]) A.tone('sine', 150, 48, t, 0.1, 0.28, A.musG, 0.005);
        this.nextT += stepDur;
        this.step++;
      }
    }
  }
};
export const audio = A;
