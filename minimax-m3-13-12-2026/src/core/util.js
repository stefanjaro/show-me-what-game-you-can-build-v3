import * as THREE from 'three';

/* ============================================================
   math helpers
   ============================================================ */
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
export const randInt = (a, b) => Math.floor(rand(b, a)); // a..b-1 (upper bound exclusive)
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const dampV = (v, target, l, dt) => v.lerp(target, 1 - Math.exp(-l * dt));
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const angleTo = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const dampAngle = (a, b, l, dt) => a + angleTo(a, b) * (1 - Math.exp(-l * dt));

/* ============================================================
   palette
   ============================================================ */
export const PAL = {
  pink: 0xff2e88,
  cyan: 0x26e6ff,
  amber: 0xffb020,
  lime: 0x9dff3c,
  violet: 0xa56bff,
  red: 0xff4d5e,
  teal: 0x2de3c0,
  white: 0xf2f7ff,
  grey: 0x59637f,
  dark: 0x131a3a,
  ink: 0x080b18,
  gold: 0xffd166,
  paper: 0xf7f3e6,
  shirt: 0xe9eef8,
  skin: 0xd9a273,
};

/* ============================================================
   materials
   ============================================================ */
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.68,
    metalness: opts.metalness ?? 0.08,
    flatShading: opts.flat ?? true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true,
  });
  matCache.set(key, m);
  return m;
}
export function neon(color, opts = {}) {
  const m = new THREE.MeshBasicMaterial({
    color, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide, depthWrite: opts.depthWrite ?? true,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false,
  });
  return m;
}

/* ============================================================
   geometry helpers
   ============================================================ */
export function box(w, h, d, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material || mat(color, opts));
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.name) m.name = opts.name;
  return m;
}
export function cyl(rt, rb, h, color, seg = 12, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, opts.open ?? false), opts.material || mat(color, opts));
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  return m;
}
export function sphere(r, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, opts.seg || 12, opts.seg2 || 8), opts.material || mat(color, opts));
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  return m;
}
export function plane(w, d, material, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, opts.sw || 1, opts.sh || 1), material);
  m.rotation.x = -Math.PI / 2;
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  m.receiveShadow = opts.receive ?? true;
  return m;
}
export function torus(r, tube, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, opts.seg || 8, opts.rseg || 24), opts.material || mat(color, opts));
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  return m;
}

/* ============================================================
   glowing grid floor shader
   ============================================================ */
const gridVert = `
varying vec3 vWorld;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const gridFrag = `
precision highp float;
varying vec3 vWorld;
varying vec2 vUv;
uniform vec3 uBase;
uniform vec3 uLine;
uniform float uCell;
uniform float uFade;
uniform float uPulse;
uniform float uTime;
uniform float uAccent;
uniform vec2 uScroll;

void main(){
  vec2 p = (vWorld.xz + uScroll) / uCell;
  vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0001));
  float ln = 1.0 - min(min(g.x, g.y), 1.0);
  float d = length(vUv - 0.5) * 2.0;
  float fade = 1.0 - smoothstep(0.25, 1.0, d * uFade);
  vec3 col = mix(uBase, uLine, ln * 0.9);
  // sweeping highlight
  float sweep = smoothstep(0.0, 1.0, sin(vWorld.x * 0.12 + uTime * 0.9) * 0.5 + 0.5);
  col += uLine * ln * sweep * 0.25 * uPulse;
  col *= 0.35 + 0.65 * fade;
  col += uLine * uAccent * (1.0 - smoothstep(0.0, 0.06, abs(fract(vWorld.x * 0.02 + uTime * 0.05) - 0.5))) * 0.25;
  gl_FragColor = vec4(col, 1.0);
}`;
export function gridMaterial({ base = 0x080c1c, line = 0x1d4a78, cell = 2, fade = 1.0, pulse = 1.0, accent = 0.0 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: gridVert,
    fragmentShader: gridFrag,
    uniforms: {
      uBase: { value: new THREE.Color(base) },
      uLine: { value: new THREE.Color(line) },
      uCell: { value: cell },
      uFade: { value: fade },
      uPulse: { value: pulse },
      uAccent: { value: accent },
      uScroll: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    },
  });
}
export function tickGrid(mat, t) {
  if (mat && mat.uniforms && mat.uniforms.uTime) mat.uniforms.uTime.value = t;
}

/* ============================================================
   canvas textures
   ============================================================ */
const texCache = new Map();
export function glowTexture() {
  if (texCache.has('glow')) return texCache.get('glow');
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('glow', t);
  return t;
}
export function ringTexture() {
  if (texCache.has('ring')) return texCache.get('ring');
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(255,255,255,1)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 8, 0, Math.PI * 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('ring', t);
  return t;
}
export function textTexture(text, { color = '#ffffff', bg = null, size = 48, weight = 'bold', font = 'Arial Black', pad = 18, stroke = null, align = 'center' } = {}) {
  const key = 'txt|' + text + '|' + color + '|' + bg + '|' + size + '|' + weight + '|' + font + '|' + stroke + '|' + align;
  if (texCache.has(key)) return texCache.get(key);
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `${weight} ${size}px ${font}`;
  const w = Math.ceil(measure.measureText(text).width) + pad * 2;
  const h = Math.ceil(size * 1.32) + pad;
  const c = document.createElement('canvas');
  c.width = Math.max(4, w);
  c.height = Math.max(4, h);
  const ctx = c.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const x = align === 'center' ? c.width / 2 : align === 'right' ? c.width - pad : pad;
  if (stroke) {
    ctx.lineWidth = size * 0.14;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, c.height / 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

export function badgeTexture(text, bg = '#26e6ff', fg = '#05070f', size = 128) {
  const key = 'badge|' + text + '|' + bg + '|' + fg;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.clearRect(0, 0, size, size);
  const r = size * 0.18;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(size, 0, size, size, r);
  ctx.arcTo(size, size, 0, size, r);
  ctx.arcTo(0, size, 0, 0, r);
  ctx.arcTo(0, 0, size, 0, r);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = size * 0.035;
  ctx.stroke();
  ctx.font = `bold ${size * 0.62}px Arial Black`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(text, size / 2, size / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

/** flat text lying on the floor (a decal) */
export function flatLabel(parent, text, x, z, color = '#ffffff', width = 4, rot = 0, y = 0.05) {
  const tex = textTexture(text, { color, size: 96 });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.32),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  m.rotation.set(-Math.PI / 2, 0, rot);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function glowSprite(color, size = 2, opacity = 0.85) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  s.scale.set(size, size, 1);
  return s;
}
export function textSprite(text, opts = {}) {
  const tex = textTexture(text, opts);
  const mat2 = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: opts.depthTest ?? true, toneMapped: false });
  const s = new THREE.Sprite(mat2);
  const scale = (opts.scale ?? 0.012);
  s.scale.set(tex.image.width * scale, tex.image.height * scale, 1);
  s.userData.baseScale = s.scale.clone();
  return s;
}

/* ============================================================
   disposal
   ============================================================ */
export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m) => {
        if (m.map && m.map.dispose && m.map.userData?.keep !== true) { /* shared tex cache: skip */ }
        m.dispose();
      });
    }
  });
}
export function clearGroup(g) {
  while (g.children.length) {
    const c = g.children.pop();
    c.parent = null;
    disposeObject(c);
  }
}

/* ============================================================
   collision helpers (circle vs AABB, XZ plane)
   ============================================================ */
export function pushOutCircle(px, pz, r, rects) {
  for (const b of rects) {
    const cx = Math.max(b.x - b.w / 2, Math.min(px, b.x + b.w / 2));
    const cz = Math.max(b.z - b.d / 2, Math.min(pz, b.z + b.d / 2));
    const dx = px - cx, dz = pz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      if (d < 0.0001) {
        // inside: push out along smallest axis
        const ox = b.w / 2 + r - Math.abs(px - b.x);
        const oz = b.d / 2 + r - Math.abs(pz - b.z);
        if (ox < oz) px = b.x + (px >= b.x ? 1 : -1) * (b.w / 2 + r);
        else pz = b.z + (pz >= b.z ? 1 : -1) * (b.d / 2 + r);
      } else {
        const push = (r - d) / d;
        px += dx * push;
        pz += dz * push;
      }
    }
  }
  return [px, pz];
}

/* ============================================================
   misc
   ============================================================ */
export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
export function fmtNum(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
