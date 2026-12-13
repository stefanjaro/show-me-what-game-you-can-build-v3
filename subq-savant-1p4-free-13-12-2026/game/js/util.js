import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInCubic = (t) => t * t * t;
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function canvasTexture(w, h, draw) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function makeTextTexture(text, opts = {}) {
  const {
    font = '700 64px "Avenir Next", "Trebuchet MS", sans-serif',
    color = '#fff',
    bg = 'transparent',
    pad = 24,
    align = 'center',
    stroke = null,
    strokeWidth = 0,
  } = opts;
  const c = makeCanvas(8, 8);
  const ctx = c.getContext('2d');
  ctx.font = font;
  const m = ctx.measureText(text);
  const w = Math.ceil(m.width + pad * 2);
  const h = Math.ceil(parseInt(font.match(/(\d+)px/)?.[1] || '64', 10) * 1.4 + pad * 2);
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (bg !== 'transparent') {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }
  g.font = font;
  g.textAlign = align;
  g.textBaseline = 'middle';
  if (stroke) {
    g.lineWidth = strokeWidth;
    g.strokeStyle = stroke;
    g.strokeText(text, align === 'center' ? w / 2 : pad, h / 2);
  }
  g.fillStyle = color;
  g.fillText(text, align === 'center' ? w / 2 : pad, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, w, h };
}

export function glowTexture(color = '#ffffff', inner = 0.15) {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, color);
  grad.addColorStop(inner, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let _glowTex = null;
export function sharedGlow() {
  if (!_glowTex) _glowTex = glowTexture('rgba(255,255,255,1)', 0.1);
  return _glowTex;
}

export function glowSprite(color = '#ffffff', scale = 1, opacity = 1) {
  const mat = new THREE.SpriteMaterial({
    map: sharedGlow(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(scale);
  return s;
}

export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.userData && m.userData.cached) return;
        m.dispose();
      });
    }
  });
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function isCoarsePointer() {
  return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
}
