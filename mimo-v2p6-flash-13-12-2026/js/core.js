/* core utilities — COO-COO 2026 */

export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => (v - a) / (b - a);
export const smooth = t => t * t * (3 - 2 * t);
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeIn = t => t * t * t;
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const backOut = t => { const c = 1.70158 + 1; return 1 + c * Math.pow(t - 1, 3) + (c - 1) * Math.pow(t - 1, 2); };
export const elasticOut = t => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1;

export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[(Math.random() * arr.length) | 0];
export const chance = p => Math.random() < p;
export const sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;

/* frame-rate independent damping */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const dampAngle = (a, b, lambda, dt) => {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * (1 - Math.exp(-lambda * dt));
};
export const angleTo = (fromX, fromZ, toX, toZ) => Math.atan2(toX - fromX, toZ - fromZ);

export const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };

/* simple seeded rng for deterministic level dressing */
export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* tiny tween manager driven by the main loop */
const tweens = [];
export function tween(dur, fn, ease = easeOut) {
  const t = { t: 0, dur, fn, ease, dead: false };
  tweens.push(t);
  return t;
}
export function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i];
    if (t.dead) { tweens.splice(i, 1); continue; }
    t.t += dt;
    const k = clamp01(t.t / t.dur);
    t.fn(t.ease(k), k);
    if (k >= 1) tweens.splice(i, 1);
  }
}
export function killTweens() { tweens.length = 0; }

/* screen shake */
export class Shake {
  constructor() { this.trauma = 0; this.off = { x: 0, y: 0, z: 0 }; this.t = 0; }
  add(amount) { this.trauma = clamp01(this.trauma + amount); }
  update(dt) {
    this.t += dt * 34;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const s = this.trauma * this.trauma;
    const n = () => (Math.random() * 2 - 1) * s;
    this.off.x = n() * 1.1; this.off.y = n() * .8; this.off.z = n() * .5;
  }
}

/* timers */
export class Timer {
  constructor(dur, cb, loop = false) { this.dur = dur; this.t = 0; this.cb = cb; this.loop = loop; this.done = false; }
  update(dt) {
    if (this.done) return false;
    this.t += dt;
    if (this.t >= this.dur) {
      if (this.loop) { this.t -= this.dur; this.cb(this); return true; }
      this.done = true; this.cb(this); return true;
    }
    return false;
  }
}

export function formatNum(n) { return Math.round(n).toLocaleString('en-US'); }

export function $(sel) {
  const id = sel && sel.charCodeAt(0) === 35 ? sel.slice(1) : sel;
  return document.getElementById(id);
}

/* localStorage helpers */
const SAVE_KEY = 'coocoo2026.save.v1';
export function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; }
}
export function writeSave(obj) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) { /* ignore */ }
}
