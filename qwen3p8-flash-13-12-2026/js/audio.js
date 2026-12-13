let ctx = null, master = null, muted = false, noiseBuf = null;
const rndr = (a, b) => a + Math.random() * (b - a);

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    noiseBuf = (() => {
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    })();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function env(g, t0, a, peak, d, sus = 0) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t0 + a + d);
}

function osc(type, f0, f1, t0, dur, peak, dest) {
  const c = ac();
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 0.01), t0 + dur);
  env(g, t0, Math.min(0.02, dur * 0.2), peak, dur * 0.9);
  o.connect(g); g.connect(dest || master);
  o.start(t0); o.stop(t0 + dur + 0.1);
  return o;
}

function noise(t0, dur, freq, q, peak, type = 'bandpass') {
  const c = ac();
  const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  env(g, t0, 0.01, peak, dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t0); s.stop(t0 + dur + 0.1);
}

export const sfx = {
  ui() { const c = ac(), t = c.currentTime; osc('triangle', 660, 880, t, 0.08, 0.15); },
  blip() { const c = ac(), t = c.currentTime; osc('sine', 520, 620, t, 0.06, 0.12); },
  boo() {
    const c = ac(), t = c.currentTime;
    const o = osc('sawtooth', 180, 60, t, 0.7, 0.16);
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 7; lg.gain.value = 22;
    lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.9);
  },
  moan() {
    const c = ac(), t = c.currentTime;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 4; f.connect(master);
    osc('sawtooth', 220, 130, t, 1.4, 0.12, f);
    osc('sine', 110, 66, t, 1.5, 0.14, f);
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 5.3; lg.gain.value = 14;
    lfo.connect(lg); lg.connect(f.frequency); lfo.start(t); lfo.stop(t + 1.6);
  },
  flick() { const c = ac(), t = c.currentTime; for (let i = 0; i < 3; i++) noise(t + i * 0.05, 0.04, 3000, 2, 0.2, 'highpass'); },
  whoosh() { const c = ac(), t = c.currentTime; noise(t, 0.3, 900, 1.2, 0.25); },
  thud() { const c = ac(), t = c.currentTime; osc('sine', 120, 40, t, 0.18, 0.5); noise(t, 0.08, 400, 1, 0.2); },
  glass() {
    const c = ac(), t = c.currentTime;
    noise(t, 0.4, 4500, 0.7, 0.4, 'highpass');
    for (let i = 0; i < 6; i++) osc('triangle', rndr(2000, 5200), 1800, t + rndr(0, 0.15), 0.12, 0.06);
  },
  grab() { const c = ac(), t = c.currentTime; osc('sine', 300, 500, t, 0.12, 0.15); },
  scareHit() { const c = ac(), t = c.currentTime; osc('square', 900, 1400, t, 0.07, 0.08); osc('sine', 440, 880, t + 0.03, 0.12, 0.12); },
  flee() {
    const c = ac(), t = c.currentTime;
    osc('sawtooth', 400, 1200, t, 0.3, 0.1);
    noise(t + 0.05, 0.5, 1200, 1, 0.18);
  },
  deny() { const c = ac(), t = c.currentTime; osc('square', 220, 160, t, 0.1, 0.08); osc('square', 160, 110, t + 0.12, 0.14, 0.08); },
  power() { const c = ac(), t = c.currentTime; osc('sine', 50, 55, t, 1.2, 0.25); noise(t, 1.2, 1500, 3, 0.05); },
  thunder() {
    const c = ac(), t = c.currentTime;
    noise(t, 1.6, 120, 0.6, 0.6, 'lowpass');
    osc('sine', 60, 25, t, 1.2, 0.5);
  },
  radar() { const c = ac(), t = c.currentTime; osc('sine', 1400, 1200, t, 0.09, 0.1); },
  expose() { const c = ac(), t = c.currentTime; osc('square', 700, 300, t, 0.25, 0.12); },
  tea() { const c = ac(), t = c.currentTime; osc('sine', 880, 880, t, 0.15, 0.1); osc('sine', 660, 660, t + 0.2, 0.2, 0.1); },
  fanfare() {
    const c = ac(), t = c.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, t + i * 0.13, 0.5, 0.18));
  },
  fail() {
    const c = ac(), t = c.currentTime;
    [392, 330, 262, 196].forEach((f, i) => osc('sawtooth', f, f * 0.97, t + i * 0.18, 0.5, 0.1));
  },
  star(i) { const c = ac(), t = c.currentTime; osc('triangle', 660 * Math.pow(1.25, i), 1320, t, 0.3, 0.2); },
  heartbeat() { const c = ac(), t = c.currentTime; osc('sine', 60, 40, t, 0.12, 0.4); osc('sine', 55, 38, t + 0.16, 0.12, 0.3); },
};

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; return m; }
export function isMuted() { return muted; }
export function initAudio() { try { ac(); } catch (e) { /* audio unavailable */ } }
