/* =========================================================================
   COO-COO 2026 — procedural art: characters, city dressing, particles
   ========================================================================= */
import * as THREE from 'three';
import { rand, randInt, pick, chance, mulberry, TAU } from './core.js';

export const PAL = {
  fog: 0x2a1b52,
  mag: 0xff3ea5, cyan: 0x37f7ff, gold: 0xffd166, lime: 0x8bff3f,
  red: 0xff4d5e, violet: 0x8b5cff, orange: 0xff8c42, blue: 0x3d7bff,
  pigeon: 0x93a1bd, pigeonDk: 0x6b7794, pigeonLt: 0xc9d3e6, pigeonWing: 0x7d89a6,
  beak: 0xffa62b, foot: 0xff7b3d, eye: 0x14121f,
  chicken: 0xfff6e8, chickenDk: 0xe6d6bb, comb: 0xff3b5c, wattle: 0xff6b7a,
  metal: 0x8f9ab0, metalDk: 0x48526a, metalLt: 0xc3ccdd,
  road: 0x2c2b3f, concrete: 0x8d8aa3, grass: 0x54b875, dirt: 0x8a6a4a,
  tomato: 0xff4b3e, leaf: 0x3f9e5a, bread: 0xd9a441, breadLt: 0xf0c877
};

const flat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
export const MAT = {};

/* ------------------------------------------------------------ textures -- */
const texCache = new Map();
function cached(key, make) {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
}

export function glowTexture() {
  return cached('glow', () => {
    const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.25, 'rgba(255,255,255,.55)');
    g.addColorStop(.6, 'rgba(255,255,255,.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}

export function windowTexture(base = '#171436', lit = '#ffd98a', litChance = .55, seed = 7) {
  const key = `win${base}${lit}${litChance}${seed}`;
  return cached(key, () => {
    const w = 128, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    const rnd = mulberry(seed);
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const cols = 6, rows = 14, pw = w / cols, ph = h / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const on = rnd() < litChance;
      x.fillStyle = on ? lit : '#0d0b24';
      x.globalAlpha = on ? .55 + rnd() * .45 : .9;
      x.fillRect(i * pw + pw * .22, j * ph + ph * .26, pw * .56, ph * .44);
    }
    x.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

export function roadTexture(seed = 3) {
  return cached('road' + seed, () => {
    const w = 256, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#2c2b3f'; x.fillRect(0, 0, w, h);
    const rnd = mulberry(seed);
    for (let i = 0; i < 400; i++) {
      x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)';
      x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 4);
    }
    x.fillStyle = '#ffd166';
    for (let i = 0; i < 6; i++) x.fillRect(w / 2 - 3, i * 44 + 6, 6, 26);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

export function signTexture(text, bg = '#ff3ea5', fg = '#fff') {
  const key = 'sign' + text + bg + fg;
  return cached(key, () => {
    const w = 512, h = 160, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = fg; x.font = 'bold 74px Impact, Arial Black, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = 74;
    while (x.measureText(text).width > w - 40 && size > 18) { size -= 4; x.font = `bold ${size}px Impact, Arial Black, sans-serif`; }
    x.fillText(text, w / 2, h / 2 + 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}

/* ------------------------------------------------------------ sprites --- */
export function glow(color = 0xffffff, size = 2, opacity = .7) {
  const m = new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}

export function ring(color = 0xffffff, radius = 1, thickness = .18) {
  const g = new THREE.RingGeometry(radius * (1 - thickness), radius, 40);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(g, m);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ---------------------------------------------------------- particles --- */
const P_VERT = `
attribute float aSize; attribute vec4 aColor; varying vec4 vColor;
void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0);
  gl_PointSize = aSize * (420.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv; }`;
const P_FRAG = `
uniform sampler2D uTex; varying vec4 vColor;
void main(){ vec4 t = texture2D(uTex, gl_PointCoord);
  if(t.a < 0.01) discard;
  gl_FragColor = vec4(vColor.rgb, vColor.a * t.a); }`;

export class Particles {
  constructor(max = 900) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.base = new Float32Array(max * 3);
    this.head = 0;
    this.alive = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setDrawRange(0, max);
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: glowTexture() } },
      vertexShader: P_VERT, fragmentShader: P_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    for (let i = 0; i < max; i++) { this.life[i] = 0; this.pos[i * 3 + 1] = -9999; }
  }

  spawn(o) {
    const count = o.count ?? 8;
    for (let k = 0; k < count; k++) {
      const i = this.head; this.head = (this.head + 1) % this.max;
      const i3 = i * 3, i4 = i * 4;
      const spread = o.spread ?? 1;
      const spd = (o.speed ?? 3) * rand(.5, 1.3);
      const dir = o.dir ? [o.dir.x, o.dir.y, o.dir.z] : [0, 1, 0];
      const rx = rand(-1, 1) * spread, ry = rand(-1, 1) * spread, rz = rand(-1, 1) * spread;
      this.pos[i3] = (o.x ?? 0) + rand(-.1, .1) * spread;
      this.pos[i3 + 1] = (o.y ?? 0) + rand(-.1, .1) * spread;
      this.pos[i3 + 2] = (o.z ?? 0) + rand(-.1, .1) * spread;
      const dl = Math.hypot(dir[0] + rx, dir[1] + ry, dir[2] + rz) || 1;
      this.vel[i3] = (dir[0] + rx) / dl * spd;
      this.vel[i3 + 1] = (dir[1] + ry) / dl * spd;
      this.vel[i3 + 2] = (dir[2] + rz) / dl * spd;
      const c = new THREE.Color(o.color ?? 0xffffff);
      this.col[i4] = c.r; this.col[i4 + 1] = c.g; this.col[i4 + 2] = c.b;
      this.col[i4 + 3] = o.alpha ?? 1;
      this.size[i] = (o.size ?? 12) * rand(.7, 1.35);
      this.life[i] = this.maxLife[i] = (o.life ?? .7) * rand(.7, 1.3);
      this.grav[i] = o.gravity ?? 0;
      this.drag[i] = o.drag ?? 1.2;
      this.base[i4 + 3] = o.alpha ?? 1;
      this.alive++;
    }
  }

  burst(o) { this.spawn(o); }

  update(dt) {
    const { pos, vel, life, maxLife, col, size, grav, drag, base } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const i3 = i * 3, i4 = i * 4;
      if (life[i] <= 0) { pos[i3 + 1] = -9999; col[i4 + 3] = 0; size[i] = 0; continue; }
      const d = Math.exp(-drag[i] * dt);
      vel[i3] *= d; vel[i3 + 1] = vel[i3 + 1] * d + grav[i] * dt; vel[i3 + 2] *= d;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      const k = life[i] / maxLife[i];
      col[i4 + 3] = base[i4 + 3] * Math.min(1, k * 1.6);
      size[i] = size[i] * (1 - dt * .35) + size[i] * 0;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }

  clear() {
    for (let i = 0; i < this.max; i++) { this.life[i] = 0; this.col[i * 4 + 3] = 0; this.pos[i * 3 + 1] = -9999; }
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.position.needsUpdate = true;
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

/* --------------------------------------------------------- characters --- */
function sphere(r, seg = 10) { return new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)); }
function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
function cone(r, h, seg = 8) { return new THREE.ConeGeometry(r, h, seg); }

/**
 * Low-poly pigeon. scale ~1 => ~1.1 units tall.
 */
export function makePigeon(o = {}) {
  const g = new THREE.Group();
  const simple = !!o.simple;
  const bodyCol = o.color ?? PAL.pigeon;
  const mat = flat(bodyCol);
  const matLt = flat(o.light ?? PAL.pigeonLt);
  const matDk = flat(o.dark ?? PAL.pigeonDk);

  const body = new THREE.Mesh(sphere(.5, simple ? 8 : 12), mat);
  body.scale.set(1, .92, 1.32);
  body.position.y = .55;
  body.castShadow = true; g.add(body);

  const neck = new THREE.Group(); neck.position.set(0, .78, .34); g.add(neck);
  const head = new THREE.Mesh(sphere(.3, simple ? 8 : 12), mat);
  head.position.set(0, .12, .12); head.castShadow = true; neck.add(head);

  const beak = new THREE.Mesh(cone(.1, .3, 6), flat(PAL.beak));
  beak.rotation.x = Math.PI / 2; beak.position.set(0, .08, .42); neck.add(beak);

  if (!simple) {
    const chest = new THREE.Mesh(sphere(.34, 10), matLt);
    chest.position.set(0, .5, .3); chest.scale.set(1, .9, .8); g.add(chest);
    const eyeMat = new THREE.MeshBasicMaterial({ color: PAL.eye });
    const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sphere(.062, 8), eyeMat);
      e.position.set(.16 * s, .19, .27); neck.add(e);
      const hl = new THREE.Mesh(sphere(.022, 6), eyeW);
      hl.position.set(.175 * s, .215, .315); neck.add(hl);
      const brow = new THREE.Mesh(box(.17, .045, .06), matDk);
      brow.position.set(.15 * s, .3, .27); brow.rotation.z = s * .28; neck.add(brow);
    }
  }

  // wings
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(.42 * s, .62, .05);
    const w = new THREE.Mesh(box(.5, .1, .82), flat(o.wing ?? PAL.pigeonWing));
    w.position.set(.24 * s, 0, -.08);
    w.rotation.z = s * .1; w.castShadow = true;
    pivot.add(w); g.add(pivot); wings.push(pivot);
  }

  // tail
  const tail = new THREE.Group(); tail.position.set(0, .6, -.6); g.add(tail);
  const tailCount = simple ? 1 : 3;
  for (let i = 0; i < tailCount; i++) {
    const s = tailCount === 1 ? 0 : i - 1;
    const t = new THREE.Mesh(box(tailCount === 1 ? .34 : .16, .05, .5), matDk);
    t.position.set(s * .13, 0, -.22); t.rotation.y = s * .22; tail.add(t);
  }

  // feet
  const feet = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(.18 * s, .18, .05);
    if (simple) {
      const pad = new THREE.Mesh(box(.15, .26, .28), flat(PAL.foot)); pad.position.set(0, -.13, .05); f.add(pad);
    } else {
      const leg = new THREE.Mesh(box(.07, .2, .07), flat(PAL.foot)); leg.position.y = -.1; f.add(leg);
      const pad = new THREE.Mesh(box(.16, .05, .26), flat(PAL.foot)); pad.position.set(0, -.2, .06); f.add(pad);
    }
    g.add(f); feet.push(f);
  }

  g.userData.parts = { body, neck, head, beak, wings, tail, feet };
  g.userData.kind = 'pigeon';
  if (o.shadow !== false) g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

export function makeChicken(o = {}) {
  const g = new THREE.Group();
  const mat = flat(o.color ?? PAL.chicken);
  const matDk = flat(PAL.chickenDk);
  const body = new THREE.Mesh(sphere(.55, 12), mat);
  body.scale.set(1.05, .95, 1.2); body.position.y = .58; g.add(body);

  const neck = new THREE.Group(); neck.position.set(0, .85, .38); g.add(neck);
  const head = new THREE.Mesh(sphere(.32, 12), mat); head.position.set(0, .18, .1); neck.add(head);

  const beak = new THREE.Mesh(cone(.13, .34, 6), flat(0xffb300));
  beak.rotation.x = Math.PI / 2; beak.position.set(0, .14, .44); neck.add(beak);

  const comb = new THREE.Group(); comb.position.set(0, .42, .08); neck.add(comb);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(cone(.1, .24, 5), flat(PAL.comb));
    c.position.set(0, .06, -.14 + i * .14); comb.add(c);
  }
  const wat = new THREE.Mesh(sphere(.1, 8), flat(PAL.wattle));
  wat.position.set(0, -.06, .34); wat.scale.set(.8, 1.5, .7); neck.add(wat);

  const eyeMat = new THREE.MeshBasicMaterial({ color: PAL.eye });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(sphere(.07, 8), eyeMat);
    e.position.set(.18 * s, .24, .28); neck.add(e);
    const brow = new THREE.Mesh(box(.2, .06, .07), flat(0x2c2438));
    brow.position.set(.16 * s, .34, .28); brow.rotation.z = s * .5; neck.add(brow);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(.46 * s, .66, .02);
    const w = new THREE.Mesh(box(.46, .12, .74), matDk); w.position.set(.2 * s, 0, -.05);
    p.add(w); g.add(p); wings.push(p);
  }
  const tail = new THREE.Mesh(box(.4, .3, .3), matDk);
  tail.position.set(0, .8, -.55); tail.rotation.x = -.5; g.add(tail);
  const feet = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(.2 * s, .2, .04);
    const leg = new THREE.Mesh(box(.09, .22, .09), flat(0xffb300)); leg.position.y = -.11; f.add(leg);
    const pad = new THREE.Mesh(box(.2, .05, .3), flat(0xffb300)); pad.position.set(0, -.21, .07); f.add(pad);
    g.add(f); feet.push(f);
  }
  g.userData.parts = { body, neck, head, beak, wings, tail, feet, comb };
  g.userData.kind = 'chicken';
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

/** giant robot chicken boss — scale 1 ≈ 7 units tall */
export function makeMechBoss() {
  const g = new THREE.Group();
  const metal = flat(PAL.metal, { metalness: 0 });
  const dark = flat(PAL.metalDk);
  const lt = flat(PAL.metalLt);
  const accent = new THREE.MeshLambertMaterial({ color: 0xff3b5c, emissive: 0xff2244, emissiveIntensity: .7, flatShading: true });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 3.6), metal);
  torso.position.y = 5.4; g.add(torso);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.2), dark);
  belly.position.set(0, 4.6, 1.7); g.add(belly);
  // exposed core
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.65, 0), new THREE.MeshBasicMaterial({ color: 0x7dfbff }));
  core.position.set(0, 4.7, 2.15); g.add(core);
  const coreGlow = glow(0x37f7ff, 4.5, .85); coreGlow.position.copy(core.position); g.add(coreGlow);

  for (let i = 0; i < 4; i++) {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .14, 6), lt);
    const a = i / 4 * TAU + .4;
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(Math.cos(a) * 1.2, 5.4 + Math.sin(a) * 1.1, 1.85);
    g.add(rivet);
  }

  // head
  const headG = new THREE.Group(); headG.position.set(0, 7.5, .6); g.add(headG);
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 2.4), lt); headG.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.62, 1.5, 4), flat(0xffb300));
  beak.rotation.x = Math.PI / 2; beak.rotation.z = Math.PI / 4; beak.position.set(0, -.15, 1.7); headG.add(beak);
  const comb = new THREE.Group(); comb.position.set(0, 1, 0); headG.add(comb);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(.32, .85, 4), accent);
    c.position.set(0, .35, -.7 + i * .7); comb.add(c);
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(.55, .4, .15), new THREE.MeshBasicMaterial({ color: 0xfff176 }));
    e.position.set(.55 * s, .2, 1.25); headG.add(e); eyes.push(e);
    const gl = glow(0xffe066, 1.6, .8); gl.position.set(.55 * s, .2, 1.4); headG.add(gl);
  }

  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(1.1 * s, 4, 0); g.add(hip);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(.5, .42, 2, 6), dark);
    thigh.position.y = -1; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -2; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(.38, .3, 1.9, 6), metal);
    shin.position.y = -.95; knee.add(shin);
    const ankle = new THREE.Group(); ankle.position.y = -1.9; knee.add(ankle);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.3, .4, 2), lt);
    foot.position.set(0, -.2, .3); ankle.add(foot);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.ConeGeometry(.22, .8, 4), flat(0xffb300));
      toe.rotation.x = Math.PI / 2; toe.position.set(i * .4, -.2, 1.2); ankle.add(toe);
    }
    legs.push({ hip, knee, ankle });
  }

  // wings (panels)
  const wings = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(1.75 * s, 6, -.3); g.add(p);
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, 2.4 - i * .45), i % 2 ? dark : metal);
      feather.position.set(.45 * s + i * .3 * s, -i * .45, -.5 - i * .3);
      p.add(feather);
    }
    wings.push(p);
  }
  // tail thrusters
  const tail = new THREE.Group(); tail.position.set(0, 6.2, -2.1); g.add(tail);
  for (let i = -1; i <= 1; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, 1.4), dark);
    t.position.set(i * .9, 0, -.4); tail.add(t);
    const fl = glow(0x37f7ff, 1.5, .9); fl.position.set(i * .9, 0, -1.1); tail.add(fl);
  }

  g.userData.parts = { torso, headG, legs, wings, core, coreGlow, eyes, comb, belly };
  g.userData.kind = 'mech';
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

/* ------------------------------------------------------------- city ----- */
export function makeBuilding(w, h, d, color = 0x3a3568, seed = 1, lit = .5) {
  const g = new THREE.Group();
  const tex = windowTexture('#151233', pick(['#ffd98a', '#ffe9b8', '#9fe8ff']), lit, seed);
  const t2 = tex.clone(); t2.needsUpdate = true;
  t2.repeat.set(Math.max(1, Math.round(w / 2.4)), Math.max(1, Math.round(h / 3.4)));
  t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshLambertMaterial({ color, map: t2, emissive: 0xffffff, emissiveMap: t2, emissiveIntensity: .55, flatShading: true });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  body.position.y = h / 2;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, .4, d * 1.06), flat(0x565093));
  cap.position.y = h; g.add(cap);
  if (h > 14 && chance(.6)) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3, 5), flat(0x555f78));
    ant.position.y = h + 1.7; g.add(ant);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.2, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
    bulb.position.y = h + 3.2; g.add(bulb);
    const gl = glow(0xff3b5c, 1.6, .9); gl.position.y = h + 3.2; g.add(gl);
  }
  return g;
}

export function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, 1.6, 6), flat(0x7a5236));
  trunk.position.y = .8; trunk.castShadow = true; g.add(trunk);
  const cols = [0x3f9e5a, 0x54b875, 0x2f8a4c];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.8 - i * .14, 0), flat(pick(cols)));
    b.position.set(rand(-.3, .3), 1.7 + i * .55, rand(-.3, .3));
    b.castShadow = true; g.add(b);
  }
  g.scale.setScalar(scale);
  return g;
}

export function makeLamp(color = 0xffd166) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 4.4, 6), flat(0x3b3f57));
  pole.position.y = 2.2; pole.castShadow = true; g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, .12), flat(0x3b3f57));
  arm.position.set(.5, 4.4, 0); g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.5, .2, .34), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 1 }));
  head.position.set(1, 4.3, 0); g.add(head);
  const gl = glow(color, 3.4, .55); gl.position.set(1, 4.1, 0); g.add(gl);
  return g;
}

export function makeCar(color = 0xff3ea5) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, .7, 1.2), flat(color));
  body.position.y = .62; body.castShadow = true; g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, .6, 1.05), flat(0x2b3550));
  cab.position.set(-.1, 1.2, 0); g.add(cab);
  const wheelG = new THREE.CylinderGeometry(.3, .3, .22, 8);
  const wheelM = flat(0x1b1b28);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelG, wheelM);
    w.rotation.x = Math.PI / 2; w.position.set(sx * .8, .32, sz * .62); g.add(w);
  }
  const hl = new THREE.Mesh(new THREE.BoxGeometry(.1, .2, .3), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  hl.position.set(1.22, .7, .4); g.add(hl);
  const hl2 = hl.clone(); hl2.position.z = -.4; g.add(hl2);
  return g;
}

export function makeBus(color = 0x37f7ff) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.2, 2.1), flat(color));
  body.position.y = 1.5; body.castShadow = true; g.add(body);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(5.42, .5, 2.12), flat(0x1b2440));
  strip.position.y = 2; g.add(strip);
  const wheelG = new THREE.CylinderGeometry(.5, .5, .3, 10);
  for (const sx of [-1.8, 1.8]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelG, flat(0x17171f));
    w.rotation.x = Math.PI / 2; w.position.set(sx, .5, sz * 1.02); g.add(w);
  }
  return g;
}

export function makeTomato() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), flat(PAL.tomato));
  b.castShadow = true; g.add(b);
  const stem = new THREE.Mesh(new THREE.ConeGeometry(.12, .16, 5), flat(PAL.leaf));
  stem.position.y = .3; g.add(stem);
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(.2, .04, .1), flat(PAL.leaf));
    leaf.position.y = .28; leaf.rotation.y = i / 4 * TAU; leaf.rotation.z = .4;
    leaf.translateX(.11); g.add(leaf);
  }
  return g;
}

export function makeBreadcrumb(scale = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshLambertMaterial({ color: PAL.breadLt, emissive: 0xffb347, emissiveIntensity: .55, flatShading: true });
  const b = new THREE.Mesh(new THREE.DodecahedronGeometry(.3, 0), m);
  b.castShadow = true; g.add(b);
  const gl = glow(0xffd166, 1.7, .75); g.add(gl);
  g.scale.setScalar(scale);
  g.userData.glow = gl;
  return g;
}

export function makeSign(text, color = '#ff3ea5') {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2, 5), flat(0x9a8f7a));
  pole.position.y = 1; g.add(pole);
  const tex = signTexture(text, color);
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, .85, .09), flat(0xeee8dc));
  board.position.y = 2.15; board.castShadow = true; g.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.34, .8),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.set(0, 2.15, .05); g.add(face);
  return g;
}

export function makeStage() {
  const g = new THREE.Group();
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, .7, 12), flat(0x3b3568));
  plat.position.y = .35; plat.receiveShadow = true; plat.castShadow = true; g.add(plat);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(3.5, .12, 6, 32), new THREE.MeshLambertMaterial({ color: PAL.mag, emissive: PAL.mag, emissiveIntensity: 1 }));
  trim.rotation.x = Math.PI / 2; trim.position.y = .7; g.add(trim);
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, 1.2, 8), flat(0x8a5a3b));
  podium.position.set(0, 1.3, .6); podium.castShadow = true; g.add(podium);
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .7, 5), flat(0x22222c));
  mic.position.set(0, 2.1, .7); mic.rotation.x = .3; g.add(mic);
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), flat(0x33333f));
  micHead.position.set(0, 2.45, .8); g.add(micHead);
  return g;
}

export function makeBench() {
  const g = new THREE.Group();
  const wood = flat(0xb07a4a);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.4, .12, .32), wood);
    slat.position.set(0, .75, -.3 + i * .3); g.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, .14, .1), wood);
    back.position.set(0, 1.05 + i * .3, -.45); back.rotation.x = .15; g.add(back);
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.14, .75, .9), flat(0x3a3f52));
    leg.position.set(s * 1, .37, 0); g.add(leg);
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

export function makeTrash() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.45, .38, 1.1, 8), flat(0x3f7a5a));
  b.position.y = .55; b.castShadow = true; g.add(b);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .1, 8), flat(0x2f5c44));
  lid.position.y = 1.14; g.add(lid);
  return g;
}

export function makeHotdogCart() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, .2, 1.3), flat(0xd94f4f));
  base.position.y = .9; g.add(base);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, .7, 1.1), flat(0xf2f0e6));
  box.position.y = .55; g.add(box);
  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.3, .7, 8), flat(0xff3ea5));
  umbrella.position.y = 2.5; g.add(umbrella);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.6, 5), flat(0x999));
  pole.position.y = 1.7; g.add(pole);
  const wheelG = new THREE.CylinderGeometry(.3, .3, .14, 8);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wheelG, flat(0x222));
    w.rotation.x = Math.PI / 2; w.position.set(s * .9, .3, .6); g.add(w);
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

export function makeBalloonBoy() {
  const g = new THREE.Group();
  const skin = 0xffcfa8;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, .55), flat(0x3d7bff));
  torso.position.y = 1.35; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.45, 10, 8), flat(skin));
  head.position.y = 2.3; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.47, 10, 8, 0, TAU, 0, 1.2), flat(0x6b4423));
  hair.position.y = 2.36; g.add(hair);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupM = new THREE.MeshBasicMaterial({ color: 0x111 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), eyeM);
    e.position.set(.17 * s, 2.36, .38); g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 5), pupM);
    p.position.set(.17 * s, 2.36, .47); g.add(p);
    const gl = glow(0xff2d55, .9, .9); gl.position.set(.17 * s, 2.36, .5); g.add(gl);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(.24, .07, .05), new THREE.MeshBasicMaterial({ color: 0x8a3a3a }));
  mouth.position.set(0, 2.1, .44); g.add(mouth);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.3, .8, .3), flat(0x2b2b3d));
    leg.position.set(.24 * s, .4, 0); g.add(leg);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.22, .8, .22), flat(s > 0 ? 0x3d7bff : skin));
    arm.position.set(.6 * s, 1.4, 0); arm.rotation.z = s * .3; g.add(arm);
  }
  const string = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 2.4, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  string.position.set(.85, 3.4, 0); g.add(string);
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(.6, 12, 10), new THREE.MeshLambertMaterial({ color: 0xff2d55, emissive: 0xff2d55, emissiveIntensity: .35 }));
  balloon.scale.y = 1.2; balloon.position.set(.85, 5, 0); g.add(balloon);
  const bgl = glow(0xff2d55, 3, .5); bgl.position.copy(balloon.position); g.add(bgl);
  g.userData.balloon = balloon;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

export function makeSquirrel() {
  const g = new THREE.Group();
  const fur = 0xb5713d;
  const body = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), flat(fur));
  body.scale.set(1, 1.25, .9); body.position.y = .5; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), flat(fur));
  head.position.set(0, 1, .12); g.add(head);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(.14, .3, 6), flat(0xd9a06a));
  snout.rotation.x = Math.PI / 2; snout.position.set(0, .95, .4); g.add(snout);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.11, .24, 5), flat(fur));
    ear.position.set(.16 * s, 1.28, .05); g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.06, 7, 6), new THREE.MeshBasicMaterial({ color: 0x14121f }));
    eye.position.set(.14 * s, 1.06, .32); g.add(eye);
  }
  const tail = new THREE.Group(); tail.position.set(0, .6, -.3); g.add(tail);
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(.3 - i * .03, 8, 6), flat(i % 2 ? 0x9e6033 : fur));
    seg.position.set(0, .2 + i * .3, -.1 - i * .16); tail.add(seg);
  }
  // tiny suit
  const jacket = new THREE.Mesh(new THREE.BoxGeometry(.62, .5, .5), flat(0x2b2b45));
  jacket.position.set(0, .5, .06); g.add(jacket);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(.12, .4, .04), flat(0xff3ea5));
  tie.position.set(0, .5, .32); g.add(tie);
  g.userData.tail = tail;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

/** translucent vision / spotlight cone laid on the ground */
export function makeVisionCone(angle = .7, range = 8, color = 0xff3b5c, opacity = .3) {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(Math.tan(angle) * range, range, 22, 1, true);
  geo.translate(0, -range / 2, 0);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.position.y = .06;
  g.add(cone);
  g.userData.cone = cone;
  g.userData.mat = mat;
  return g;
}

export function makeSpotlight(color = 0xfff2c4) {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(3.1, 9.4, 22, 1, true);
  geo.translate(0, -4.7, 0);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .17, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const beam = new THREE.Mesh(geo, mat);
  g.add(beam);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(.3, .4, .5, 8), flat(0x2b2b3d));
  head.position.y = .2; g.add(head);
  const lamp = glow(color, 2.6, .7); lamp.position.y = -.1; g.add(lamp);
  g.userData.mat = mat;
  return g;
}

export function makeCrate(color = 0xa5763f) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), flat(color));
  m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.24, .16, 1.24), flat(0x6b4a26));
  band.position.y = .35; g.add(band);
  return g;
}

export function makeBarrier() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, .3, .18), flat(0xff8c42));
  bar.position.y = .9; g.add(bar);
  const bar2 = bar.clone(); bar2.position.y = .45; g.add(bar2);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.2, .5), flat(0xd9d9e0));
    leg.position.set(s * 1, .6, 0); g.add(leg);
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

export function makeConeTraffic() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.ConeGeometry(.34, 1, 6), new THREE.MeshLambertMaterial({ color: 0xff6b1a, emissive: 0xff6b1a, emissiveIntensity: .3, flatShading: true }));
  c.position.y = .5; c.castShadow = true; g.add(c);
  const base = new THREE.Mesh(new THREE.BoxGeometry(.7, .1, .7), flat(0xff6b1a));
  base.position.y = .05; g.add(base);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .16, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  stripe.position.y = .55; g.add(stripe);
  return g;
}

export function makeStatueChicken() {
  const g = new THREE.Group();
  const stone = flat(0xbfc4d4);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 2.4), flat(0x8a8fa6));
  base.position.y = .6; g.add(base);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 8), stone);
  body.scale.set(1, 1.15, 1.1); body.position.y = 2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 8), stone);
  head.position.set(0, 3, .4); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.2, .5, 5), stone);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 2.95, .95); g.add(beak);
  const comb = new THREE.Mesh(new THREE.ConeGeometry(.2, .5, 4), stone);
  comb.position.set(0, 3.55, .3); g.add(comb);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

/* ------------------------------------------------------ anim helpers ---- */
export function animateCharacter(g, o = {}) {
  const p = g.userData.parts;
  if (!p) return;
  const t = o.t || 0;
  const sp = o.speed || 0;          // 0..1
  const air = !!o.air;
  const flap = o.flap ?? 0;         // 0..1

  if (p.wings) {
    let target;
    if (air || flap > 0) target = Math.sin(t * 26) * (air ? 1.15 : .9) * Math.max(.5, flap);
    else target = .12 + Math.sin(t * 2) * .05;
    p.wings[0].rotation.z = target;
    p.wings[1].rotation.z = -target;
  }
  if (p.feet) {
    const w = Math.sin(t * 12) * .5 * sp;
    p.feet[0].rotation.x = w;
    p.feet[1].rotation.x = -w;
  }
  if (p.body) {
    p.body.position.y = (p.body.userData.y0 ?? (p.body.userData.y0 = p.body.position.y)) + Math.abs(Math.sin(t * 12)) * .05 * sp + Math.sin(t * 3) * .015;
    p.body.rotation.z = Math.sin(t * 6) * .05 * sp;
  }
  if (p.neck) {
    p.neck.rotation.x = Math.sin(t * 12) * .06 * sp - (air ? .3 : 0);
    p.neck.rotation.y = Math.sin(t * .8) * .12 * (1 - sp * .6);
  }
  if (p.tail) p.tail.rotation.x = Math.sin(t * 9) * .12 * (sp + .3) + (air ? .35 : 0);
  if (o.lean !== undefined && p.body) p.body.rotation.x = o.lean;
}

export function disposeScene(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m.map && m.map.dispose && m.userData?.disposeMap) m.map.dispose(); m.dispose(); });
    }
  });
}

export function makeGridFloor(size = 120, color = 0x141033, lineColor = 0xff3ea5) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), flat(color));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  g.add(floor);
  const grid = new THREE.GridHelper(size, Math.round(size / 4), lineColor, lineColor);
  grid.material.transparent = true; grid.material.opacity = .28; grid.material.depthWrite = false;
  grid.position.y = .02;
  g.add(grid);
  return g;
}
