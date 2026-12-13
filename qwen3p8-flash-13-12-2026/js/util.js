export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const TAU = Math.PI * 2;

export function angLerp(a, b, t) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}
export function dist2(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }

export function segHitsRect(x1, z1, x2, z2, minX, maxX, minZ, maxZ) {
  const hw = (maxX - minX) / 2, hd = (maxZ - minZ) / 2;
  return segHitsSlab(x1, z1, x2, z2, (minX + maxX) / 2, (minZ + maxZ) / 2, hw, hd);
}

export function segHitsSlab(x1, z1, x2, z2, x, z, hw, hd) {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dz = z2 - z1;
  const p = [-dx, dx, -dz, dz];
  const q = [x1 - (x - hw), (x + hw) - x1, z1 - (z - hd), (z + hd) - z1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) { if (q[i] < 0) return false; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 > t0 + 1e-6;
}

export const $ = id => document.getElementById(id);

let toastT = null;
export function toast(msg, dur = 2600) {
  const el = $('toast');
  el.innerHTML = msg;
  el.style.opacity = 1;
  clearTimeout(toastT);
  toastT = setTimeout(() => el.style.opacity = 0, dur);
}

export function fmtK(n) { return n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.floor(n)); }
