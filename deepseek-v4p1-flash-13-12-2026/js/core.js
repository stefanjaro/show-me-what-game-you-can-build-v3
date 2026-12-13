import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* math & utils                                                        */
/* ------------------------------------------------------------------ */
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const fmtTime = (s) => {
  s = Math.max(0, Math.floor(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}

export const Ease = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inOutQuad: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: t => { const c4 = TAU / 3; return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * c4) + 1; },
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};

/* ------------------------------------------------------------------ */
/* tweens                                                              */
/* ------------------------------------------------------------------ */
const activeTweens = [];
export function tween(opts) {
  const tw = {
    duration: opts.duration ?? .5,
    delay: opts.delay ?? 0,
    ease: opts.ease ?? Ease.outCubic,
    elapsed: 0,
    onUpdate: opts.onUpdate || (() => {}),
    onComplete: opts.onComplete || (() => {}),
    from: opts.from ?? 0,
    to: opts.to ?? 1,
    done: false,
  };
  activeTweens.push(tw);
  return tw;
}
export function wait(sec) {
  return new Promise(res => tween({ duration: sec, onComplete: res }));
}
export function updateTweens(dt) {
  for (let i = activeTweens.length - 1; i >= 0; i--) {
    const tw = activeTweens[i];
    if (tw.done) { activeTweens.splice(i, 1); continue; }
    if (tw.delay > 0) { tw.delay -= dt; if (tw.delay > 0) continue; }
    tw.elapsed += dt;
    const t = clamp(tw.elapsed / tw.duration, 0, 1);
    tw.onUpdate(lerp(tw.from, tw.to, tw.ease(t)), t);
    if (t >= 1) {
      tw.done = true;
      tw.onComplete();
    }
  }
}

/* ------------------------------------------------------------------ */
/* input                                                               */
/* ------------------------------------------------------------------ */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.stick = new THREE.Vector2();
    this.stickActive = false;
    this.pointer = new THREE.Vector2();
    this.pointerDown = false;
    this.pointerJust = false;
    this.pointerConsumed = false;
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || window.innerWidth < 760;
    this.buttonA = false;
    this.buttonB = false;
    this.buttonAJust = false;
    this.buttonBJust = false;
    this.enabled = true;
    this.callbacks = { pointer: [], key: [] };
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressedKeys.add(e.code);
      this.callbacks.key.forEach(fn => fn(e.code, e));
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    });
    canvas.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      const r = canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.pointerDown = true;
      this.pointerJust = true;
      this.pointerConsumed = false;
      this.callbacks.pointer.forEach(fn => fn(this.pointer, e));
    });
    window.addEventListener('pointerup', () => { this.pointerDown = false; });
    this.bindStick();
  }

  bindStick(zone = document.getElementById('stick-zone'), base = document.getElementById('stick-base'), knob = document.getElementById('stick-knob')) {
    if (!zone) return;
    let id = null;
    const R = 43;
    const center = () => {
      const r = base.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const move = (e) => {
      if (id !== e.pointerId) return;
      e.preventDefault();
      const c = center();
      let dx = e.clientX - c.x, dy = e.clientY - c.y;
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = dx / len * R; dy = dy / len * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stick.set(dx / R, -dy / R);
      this.stickActive = true;
      if (this.stick.length() < 0.16) this.stick.set(0, 0);
    };
    const end = (e) => {
      if (id !== e.pointerId) return;
      id = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.stick.set(0, 0);
      this.stickActive = false;
    };
    zone.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      id = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      this.stickActive = true;
      move(e);
    });
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  }

  bindActionButtons(a, b) {
    const bind = (el, kind) => {
      if (!el) return;
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (!this.enabled) return;
        el.classList.add('pressed');
        if (kind === 'a') { this.buttonA = true; this.buttonAJust = true; }
        else { this.buttonB = true; this.buttonBJust = true; }
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      });
      const up = () => {
        el.classList.remove('pressed');
        if (kind === 'a') this.buttonA = false; else this.buttonB = false;
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    bind(a, 'a');
    bind(b, 'b');
  }

  moveVec() {
    let x = 0, y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    x += this.stick.x;
    y += this.stick.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return new THREE.Vector2(x, y);
  }

  justPressed(key) { return this.pressedKeys.has(key); }
  primaryJust() { return this.justPressed('Space') || this.buttonAJust; }
  primaryDown() { return this.keys.has('Space') || this.buttonA; }
  secondaryJust() { return this.justPressed('KeyE') || this.justPressed('ShiftLeft') || this.buttonBJust; }

  onPointer(fn) {
    this.callbacks.pointer.push(fn);
    return () => {
      const i = this.callbacks.pointer.indexOf(fn);
      if (i >= 0) this.callbacks.pointer.splice(i, 1);
    };
  }
  onKey(fn) {
    this.callbacks.key.push(fn);
    return () => {
      const i = this.callbacks.key.indexOf(fn);
      if (i >= 0) this.callbacks.key.splice(i, 1);
    };
  }

  endFrame() {
    this.pressedKeys.clear();
    this.pointerJust = false;
    this.buttonAJust = false;
    this.buttonBJust = false;
    this.pointerConsumed = false;
  }
}

/* ------------------------------------------------------------------ */
/* particles                                                           */
/* ------------------------------------------------------------------ */
const particleVert = `
attribute float aSize;
attribute float aAlpha;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = color;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (40.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const particleFrag = `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.08, d);
  gl_FragColor = vec4(vColor, a * vAlpha);
}`;

export class Particles {
  constructor(scene, max = 700, additive = true) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.gravity = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.shrink = new Float32Array(max);
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: particleVert,
      fragmentShader: particleFrag,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexColors: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    for (let i = 0; i < max; i++) this.alpha[i] = 0;
  }

  spawn(x, y, z, color, opts = {}) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    const c = new THREE.Color(color);
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    const sp = opts.speed ?? 3;
    const a = opts.angle ?? rand(0, TAU);
    const up = opts.up ?? rand(-.4, 1);
    const rad = Math.sqrt(rand(0, 1));
    this.vel[i * 3] = Math.cos(a) * sp * rad * (opts.spread ?? 1);
    this.vel[i * 3 + 1] = up * sp;
    this.vel[i * 3 + 2] = Math.sin(a) * sp * rad * (opts.spread ?? 1);
    if (opts.vel) { this.vel[i * 3] += opts.vel.x || 0; this.vel[i * 3 + 1] += opts.vel.y || 0; this.vel[i * 3 + 2] += opts.vel.z || 0; }
    this.size[i] = opts.size ?? rand(4, 9);
    this.life[i] = this.maxLife[i] = opts.life ?? rand(.35, .9);
    this.alpha[i] = 1;
    this.gravity[i] = opts.gravity ?? 6;
    this.drag[i] = opts.drag ?? 1.5;
    this.shrink[i] = opts.shrink ?? 1;
  }

  burst(x, y, z, color, count = 14, opts = {}) {
    for (let i = 0; i < count; i++) this.spawn(x, y, z, color, opts);
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; } continue; }
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      const k = i * 3;
      this.vel[k + 1] -= this.gravity[i] * dt;
      const dr = Math.exp(-this.drag[i] * dt);
      this.vel[k] *= dr; this.vel[k + 2] *= dr;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      const t = this.life[i] / this.maxLife[i];
      this.alpha[i] = Math.min(1, t * 2.2);
      this.size[i] = (this.size[i] || 6) * (1 - this.shrink[i] * dt * .35);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  }
}

/* ambient dust motes */
let softPointTex = null;
function softPointTexture() {
  if (softPointTex) return softPointTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(.4, 'rgba(255,255,255,.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  softPointTex = new THREE.CanvasTexture(c);
  return softPointTex;
}

export class Motes {
  constructor(scene, count, area, color, speed = .2, size = 2.2) {
    this.count = count;
    this.area = area;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rand(-area.x, area.x);
      pos[i * 3 + 1] = rand(area.yMin ?? 0, area.y);
      pos[i * 3 + 2] = rand(-area.z, area.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.speeds = new Float32Array(count).map(() => rand(.4, 1.6) * speed);
    this.phases = new Float32Array(count).map(() => rand(0, TAU));
    const mat = new THREE.PointsMaterial({ color, size, map: softPointTexture(), transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    const p = this.geo.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      p[i * 3 + 1] += this.speeds[i] * dt;
      p[i * 3] += Math.sin(this.t * .5 + this.phases[i]) * dt * .25;
      if (p[i * 3 + 1] > this.area.y) p[i * 3 + 1] = this.area.yMin ?? 0;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ */
/* materials & world helpers                                           */
/* ------------------------------------------------------------------ */
let gradientMap = null;
export function toonGradient() {
  if (gradientMap) return gradientMap;
  const colors = new Uint8Array([90, 150, 210, 255]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  gradientMap = tex;
  return tex;
}
export function toon(color, opts = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...opts });
  return m;
}
export function flat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, metalness: 0, ...opts });
}
export function makeGlowTexture(inner = '#fff', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(.35, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let glowTex = null;
export function glowSprite(color = '#fff', scale = 3, opacity = .9) {
  if (!glowTex) glowTex = makeGlowTexture();
  const mat = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(scale);
  return s;
}

export function makeSky(scene, opts = {}) {
  const top = new THREE.Color(opts.top ?? '#8fd3ff');
  const bottom = new THREE.Color(opts.bottom ?? '#ffe0b3');
  const sun = new THREE.Color(opts.sun ?? '#fff2c4');
  const uni = {
    topColor: { value: top },
    bottomColor: { value: bottom },
    sunColor: { value: sun },
    sunDir: { value: new THREE.Vector3(...(opts.sunDir ?? [-.4, .55, -.72])).normalize() },
    offset: { value: opts.offset ?? 0.0 },
    exponent: { value: opts.exponent ?? 0.8 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 sunColor; uniform vec3 sunDir;
      uniform float offset; uniform float exponent;
      varying vec3 vPos;
      void main() {
        vec3 dir = normalize(vPos);
        float h = clamp(dir.y + offset, 0.0, 1.0);
        vec3 col = mix(bottomColor, topColor, pow(h, exponent));
        float sunAmt = pow(max(dot(dir, sunDir), 0.0), 160.0);
        col += sunColor * sunAmt * 1.6;
        float halo = pow(max(dot(dir, sunDir), 0.0), 8.0) * 0.16;
        col += sunColor * halo;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), mat);
  mesh.renderOrder = -10;
  scene.add(mesh);
  if (opts.stars) {
    const n = opts.stars;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-.15, 1), rand(-1, 1)).normalize().multiplyScalar(rand(120, 190));
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: opts.starColor ?? '#ffffff', size: 1.35, transparent: true, opacity: .9, depthWrite: false }));
    stars.frustumCulled = false;
    scene.add(stars);
  }
  return mesh;
}

export function addLights(scene, opts = {}) {
  const hemi = new THREE.HemisphereLight(opts.sky ?? '#cfe8ff', opts.ground ?? '#7a5b8f', opts.hemi ?? 1.15);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(opts.sunColor ?? '#fff1d0', opts.sun ?? 2.0);
  const p = opts.sunPos ?? [8, 16, 8];
  dir.position.set(p[0], p[1], p[2]);
  dir.castShadow = true;
  const s = opts.shadowSize ?? 18;
  if (dir.shadow) {
    dir.shadow.mapSize.set(opts.shadowMap ?? 1024, opts.shadowMap ?? 1024);
    dir.shadow.camera.left = -s; dir.shadow.camera.right = s;
    dir.shadow.camera.top = s; dir.shadow.camera.bottom = -s;
    dir.shadow.camera.near = 1; dir.shadow.camera.far = 60;
    dir.shadow.bias = -0.0015;
    dir.shadow.normalBias = 0.02;
  }
  scene.add(dir);
  if (opts.fill !== false) {
    const fill = new THREE.DirectionalLight(opts.fillColor ?? '#8b7bd8', .5);
    fill.position.set(-10, 8, -10);
    scene.add(fill);
  }
  return { hemi, dir };
}

export function makeIsland(opts = {}) {
  const r = opts.radius ?? 4;
  const depth = opts.depth ?? 5;
  const top = opts.top ?? '#7ec96a';
  const side = opts.side ?? '#a2764b';
  const rock = opts.rock ?? '#6f5b8a';
  const g = new THREE.Group();
  const topMat = toon(top);
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .94, .7, opts.segments ?? 22), topMat);
  cyl.position.y = -.35;
  cyl.receiveShadow = true; cyl.castShadow = false;
  g.add(cyl);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.015, r * 1.0, .22, opts.segments ?? 22), toon(side));
  rim.position.y = -.72;
  g.add(rim);
  const rockGeo = new THREE.ConeGeometry(r * .82, depth, opts.segments ?? 10, 3);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y < depth * .35) {
      const n = 1 + rand(-.22, .22);
      pos.setXYZ(i, x * n, y + rand(-.18, .18), z * n);
    }
  }
  rockGeo.computeVertexNormals();
  const under = new THREE.Mesh(rockGeo, flat(rock));
  under.rotation.x = Math.PI;
  under.position.y = -.72 - depth / 2;
  under.receiveShadow = true;
  g.add(under);
  if (opts.grass !== false) {
    for (let i = 0; i < (opts.tufts ?? 14); i++) {
      const a = rand(0, TAU), rr = rand(.3, r * .88);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(rand(.05, .11), rand(.2, .38), 4), toon(pick(['#5fae4f', '#8ed46e', '#4f9e42'])));
      tuft.position.set(Math.cos(a) * rr, .04, Math.sin(a) * rr);
      tuft.rotation.z = rand(-.25, .25);
      tuft.castShadow = true;
      g.add(tuft);
    }
  }
  if (opts.bob) g.userData.bob = rand(0, TAU);
  return g;
}

export function makeCloud(opts = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: opts.color ?? '#fff8ef' });
  const n = opts.puffs ?? 4;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(rand(.6, 1.4) * (opts.scale ?? 1), 7, 5), mat);
    s.position.set(rand(-1.6, 1.6) * (opts.scale ?? 1), rand(-.2, .35) * (opts.scale ?? 1), rand(-.6, .6) * (opts.scale ?? 1));
    g.add(s);
  }
  g.userData.bob = rand(0, TAU);
  return g;
}

export function makeTree(opts = {}) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.09, .14, .8, 5), toon('#8a5a3b'));
  trunk.position.y = .4; trunk.castShadow = true;
  g.add(trunk);
  const leafMat = toon(opts.color ?? '#4fa84d');
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.55 - i * .11, .6, 6), leafMat);
    cone.position.y = .85 + i * .34;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

export function makeRock(opts = {}) {
  const geo = new THREE.DodecahedronGeometry(opts.size ?? .3, 0);
  const m = new THREE.Mesh(geo, flat(opts.color ?? '#8d7fa8'));
  m.position.y = (opts.size ?? .3) * .7;
  m.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
  m.castShadow = true;
  return m;
}

const glyphCache = new Map();
export function glyphTexture(text, opts = {}) {
  const key = text + JSON.stringify(opts);
  if (glyphCache.has(key)) return glyphCache.get(key);
  const size = opts.size ?? 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const color = opts.color ?? '#ffd166';
  const stroke = opts.stroke ?? '#241b3a';
  let fontPx = opts.fontPx ?? size * .62;
  const weight = opts.weight ?? 700;
  const fontFam = opts.font ?? "'Titan One', 'Arial Black', sans-serif";
  const setFont = (px) => { ctx.font = `${weight} ${px}px ${fontFam}`; };
  setFont(fontPx);
  const textW = ctx.measureText(text).width;
  const maxW = size * .9;
  if (textW > maxW) { fontPx *= maxW / textW; setFont(fontPx); }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (opts.glow) { ctx.shadowColor = color; ctx.shadowBlur = size * .12; }
  if (opts.strokeWidth !== 0) {
    ctx.lineWidth = size * .055;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, size / 2, size / 2 + size * .02);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, size / 2, size / 2 + size * .02);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  glyphCache.set(key, tex);
  return tex;
}

export function glyphSprite(text, opts = {}) {
  const mat = new THREE.SpriteMaterial({ map: glyphTexture(text, opts), transparent: true, depthWrite: false, depthTest: opts.depthTest ?? true });
  const s = new THREE.Sprite(mat);
  const sc = opts.scale ?? 1.6;
  s.scale.set(sc, sc, 1);
  return s;
}

export function makeSign(text, opts = {}) {
  const c = document.createElement('canvas');
  const w = opts.width ?? 512, h = opts.height ?? 256;
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = opts.bg ?? '#fdf1de';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#241b3a';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.fillStyle = opts.color ?? '#241b3a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = Array.isArray(text) ? text : [text];
  let fs = opts.fontPx ?? Math.min(w / 10, h / (lines.length * 2.1));
  const maxW = w - 44;
  let widest = 1;
  for (const ln of lines) {
    ctx.font = `800 ${fs}px 'Nunito', sans-serif`;
    widest = Math.max(widest, ctx.measureText(ln).width);
  }
  if (widest > maxW) fs *= maxW / widest;
  const maxH = (h - 50) / (lines.length * 1.12);
  fs = Math.min(fs, maxH);
  ctx.font = `800 ${fs}px 'Nunito', sans-serif`;
  lines.forEach((ln, i) => {
    ctx.fillText(ln, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.22);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(opts.worldW ?? 2, opts.worldH ?? 1), mat);
  mesh.castShadow = true;
  return mesh;
}

export function makeHealthBar(width = 1.3) {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(width, .2), new THREE.MeshBasicMaterial({ color: '#241b3a', transparent: true, opacity: .9, depthTest: false }));
  bg.renderOrder = 20;
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(width - .08, .12), new THREE.MeshBasicMaterial({ color: '#ff8a5c', depthTest: false }));
  fg.position.z = .001;
  fg.renderOrder = 21;
  g.add(bg, fg);
  g.userData = { fg, width: width - .08 };
  g.onBeforeRender = (renderer, scene, camera) => { g.quaternion.copy(camera.quaternion); };
  return g;
}

export function setHealthBar(bar, frac) {
  const w = bar.userData.width;
  bar.userData.fg.scale.x = clamp(frac, 0, 1);
  bar.userData.fg.position.x = -(w * (1 - clamp(frac, 0, 1))) / 2;
}

export function circleClamp(pos, centerX, centerZ, radius) {
  const dx = pos.x - centerX, dz = pos.z - centerZ;
  const d = Math.hypot(dx, dz);
  if (d > radius) {
    pos.x = centerX + dx / d * radius;
    pos.z = centerZ + dz / d * radius;
    return true;
  }
  return false;
}

export function disposeObject3D(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => {
        if (!m) return;
        m.dispose();
      });
    }
  });
}

export function clearGroup(g) {
  while (g.children.length) {
    const c = g.children.pop();
    disposeObject3D(c);
  }
}

export function shadowify(obj, cast = true, receive = false) {
  obj.traverse(o => {
    if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
  return obj;
}

/* pulsing sprite-based glows update helper */
export function pulseSprite(sprite, t, base = 1, amp = .12, speed = 2) {
  const s = base + Math.sin(t * speed) * amp;
  sprite.scale.set(s, s, 1);
}

/* text sprite for flavor signs */
export function floatingLabel(text, color = '#ffd166') {
  const s = glyphSprite(text, { color, scale: 1.2, glow: true });
  return s;
}
