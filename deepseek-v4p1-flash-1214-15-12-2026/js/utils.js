import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const TAU = Math.PI * 2;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
  },
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
};

export function formatClock(sec, tenths = false) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  const base = `${m}:${String(ss).padStart(2, '0')}`;
  return tenths ? `${base}.${Math.floor((s * 10) % 10)}` : base;
}

export function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

// ---------- pointer helpers ----------
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _planeY = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function pointerNdc(clientX, clientY, rect, out = new THREE.Vector2()) {
  return out.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
}

export function screenToZPlane(camera, clientX, clientY, rect, planeZ, out = new THREE.Vector3()) {
  pointerNdc(clientX, clientY, rect, _ndc);
  _raycaster.setFromCamera(_ndc, camera);
  _planeZ.constant = -planeZ;
  return _raycaster.ray.intersectPlane(_planeZ, out);
}

export function screenToYPlane(camera, clientX, clientY, rect, planeY, out = new THREE.Vector3()) {
  pointerNdc(clientX, clientY, rect, _ndc);
  _raycaster.setFromCamera(_ndc, camera);
  _planeY.constant = -planeY;
  return _raycaster.ray.intersectPlane(_planeY, out);
}

export function ndcToZPlane(camera, nx, ny, planeZ, out = new THREE.Vector3()) {
  _ndc.set(nx, ny);
  _raycaster.setFromCamera(_ndc, camera);
  _planeZ.constant = -planeZ;
  return _raycaster.ray.intersectPlane(_planeZ, out);
}

// ---------- canvas textures ----------
let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.38)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

export function softBlobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function ringTexture(color = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeLabelTexture(lines, opts = {}) {
  const {
    width = 512,
    height = 256,
    bg = 'rgba(0,0,0,0)',
    color = '#fff7e6',
    font = '700 64px Outfit, sans-serif',
    subFont = '600 28px Outfit, sans-serif',
    accent = null,
  } = opts;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (bg !== 'rgba(0,0,0,0)') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  arr.forEach((line, i) => {
    const isSub = i > 0 && line.startsWith('~');
    const text = isSub ? line.slice(1) : line;
    ctx.font = isSub ? subFont : font;
    ctx.fillStyle = isSub ? (accent || '#c8bfe8') : color;
    ctx.fillText(text, width / 2, height / 2 + (i - (arr.length - 1) / 2) * 70);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- small DOM ----------
export function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

export function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

// ---------- palette ----------
export const PAL = {
  ink: 0x100b2b,
  inkDeep: 0x07051a,
  cream: 0xfff4dc,
  yellow: 0xffd23f,
  gold: 0xffb01e,
  coral: 0xff5d5d,
  pink: 0xff63c7,
  magenta: 0xd83bff,
  violet: 0x7b4bff,
  indigo: 0x2c1a6b,
  blue: 0x4b8bff,
  cyan: 0x54e6ff,
  mint: 0x6ff2c1,
  green: 0x42d392,
  white: 0xffffff,
  purple: 0x9d6bff,
  orange: 0xff8a3d,
  beige: 0xe8dcc0,
};

export function hex(color) {
  return `#${new THREE.Color(color).getHexString()}`;
}

export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.userData.sharedGeometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.userData && m.userData.sharedMaterial) return;
        for (const k of Object.keys(m)) {
          if (m[k] && m[k].isTexture) m[k].dispose();
        }
        m.dispose();
      });
    }
  });
}

export function icon(name, cls = '') {
  const paths = {
    soundOn:
      '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5c1.2 1 2 2.2 2 3.5s-.8 2.5-2 3.5M18.8 5.8c2 1.7 3.2 4 3.2 6.2s-1.2 4.5-3.2 6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    soundOff:
      '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="m16.5 9 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    pause:
      '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
    play: '<path d="M7 4.5v15l13-7.5-13-7.5z" fill="currentColor"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    heart:
      '<path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.5 3.3c0 6.1-8.5 11.2-8.5 11.2z" fill="currentColor"/>',
    heartEmpty:
      '<path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.5 3.3c0 6.1-8.5 11.2-8.5 11.2z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    clock:
      '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7v5l3.4 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    star: '<path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9 2.9-6z" fill="currentColor"/>',
    bulb:
      '<path d="M9 18h6m-5 3h4M12 3a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.4 1 2.4h6c0-1 .3-1.8 1-2.4A6.5 6.5 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    boost:
      '<path d="M13 2 4.5 13.5H11L9.5 22 19 9.5h-6.5L13 2z" fill="currentColor"/>',
    spark:
      '<path d="M12 2c.7 5.8 3.2 8.3 9 9-5.8.7-8.3 3.2-9 9-.7-5.8-3.2-8.3-9-9 5.8-.7 8.3-3.2 9-9z" fill="currentColor"/>',
    drop:
      '<path d="M12 3.2c3.9 4.9 6.4 7.9 6.4 11.1a6.4 6.4 0 0 1-12.8 0c0-3.2 2.5-6.2 6.4-11.1z" fill="currentColor"/>',
  };
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
}
