// actors.js — procedural low-poly characters & props
import * as THREE from '../lib/three.module.js';
import { U, box, cyl, sph, glowSprite } from './engine.js';

export function makeAngel(o = {}) {
  const g = new THREE.Group();
  const robe = o.robe ?? 0xf3ecff;
  const skin = o.skin ?? 0xffe0c4;
  const body = cyl(0.24, 0.52, 1.15, robe, 10);
  body.position.y = 0.58; g.add(body);
  const chest = sph(0.27, robe); chest.position.y = 1.12; chest.scale.set(1, .9, .9); g.add(chest);
  const head = sph(0.21, skin, { seg: 14 }); head.position.y = 1.42; g.add(head);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffd76a, emissiveIntensity: .9, roughness: .3 }));
  halo.rotation.x = Math.PI / 2; halo.position.y = 1.72; g.add(halo);
  g.userData.halo = halo;
  const wingMat = new THREE.MeshStandardMaterial({ color: o.wings ?? 0xffffff, roughness: .9, flatShading: true });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 0.07), wingMat);
    w.position.set(s * 0.5, 1.05, -0.24);
    w.rotation.z = s * 0.5; w.rotation.y = -s * 0.35;
    g.add(w);
  }
  // arms
  for (const s of [-1, 1]) {
    const a = cyl(0.06, 0.07, 0.5, robe, 6);
    a.position.set(s * 0.34, 1.05, 0.05); a.rotation.z = s * 0.4; g.add(a);
  }
  // coffee cup (Carmichael energy)
  if (o.coffee) {
    const cup = cyl(0.07, 0.055, 0.12, 0xd9b38c, 8);
    cup.position.set(0.45, 1.12, 0.18); g.add(cup);
  }
  g.scale.setScalar(o.scale || 1);
  return g;
}

export function makeDemon(o = {}) {
  const g = new THREE.Group();
  const skin = o.skin ?? 0xd64545;
  const body = cyl(0.26, 0.5, 1.1, 0x3a1b2a, 10);
  body.position.y = 0.55; g.add(body);
  const chest = sph(0.28, skin); chest.position.y = 1.05; chest.scale.set(1, .9, .9); g.add(chest);
  const head = sph(0.22, skin, { seg: 14 }); head.position.y = 1.35; g.add(head);
  for (const s of [-1, 1]) {
    const horn = cyl(0.005, 0.06, 0.24, 0x2a0f18, 6);
    horn.position.set(s * 0.13, 1.55, 0); horn.rotation.z = -s * 0.35; g.add(horn);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.75, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x5a1f2e, roughness: .9, flatShading: true }));
    wing.position.set(s * 0.48, 1.0, -0.2); wing.rotation.z = s * 0.45; wing.rotation.y = -s * 0.4;
    g.add(wing);
    const arm = cyl(0.06, 0.07, 0.5, skin, 6);
    arm.position.set(s * 0.35, 1.0, 0.05); arm.rotation.z = s * 0.5; g.add(arm);
  }
  // tie: Kevin is a professional
  if (o.tie) {
    const tie = box(0.09, 0.4, 0.03, 0xffd76a);
    tie.position.set(0, 0.95, 0.27); g.add(tie);
  }
  // tail
  const tail = cyl(0.02, 0.05, 0.7, skin, 6);
  tail.position.set(0, 0.3, -0.35); tail.rotation.x = 0.7; g.add(tail);
  g.scale.setScalar(o.scale || 1);
  return g;
}

export function makeHooded(o = {}) {
  const g = new THREE.Group();
  const color = o.color ?? 0x2b2b3a;
  const robe = cyl(0.3, 0.62, 1.5, color, 9);
  robe.position.y = 0.75; g.add(robe);
  const hood = sph(0.26, color, { seg: 10 }); hood.position.y = 1.55; hood.scale.set(1, 1.1, 1); g.add(hood);
  const face = sph(0.16, 0x0a0a12, { seg: 8 }); face.position.set(0, 1.52, 0.12); g.add(face);
  const eyeMat = new THREE.MeshBasicMaterial({ color: o.eyes ?? 0xffe08a });
  for (const s of [-1, 1]) {
    const e = sph(0.03, o.eyes ?? 0xffe08a, { seg: 6 });
    e.material = eyeMat;
    e.position.set(s * 0.06, 1.56, 0.24); g.add(e);
  }
  const glow = glowSprite(o.eyes ?? 0xffe08a, 0.8);
  glow.position.y = 1.55; g.add(glow);
  g.scale.setScalar(o.scale || 1);
  return g;
}

export function makeSun(o = {}) {
  const g = new THREE.Group();
  const core = sph(o.r ?? 2.2, 0xffcc55, { seg: 24, rough: .6, emissive: 0xff8800, emissiveIntensity: .55 });
  g.add(core);
  const glow = glowSprite(0xffaa33, (o.r ?? 2.2) * 4.2);
  g.add(glow);
  // sunspots
  for (let i = 0; i < 7; i++) {
    const s = sph(U.rand(.12, .3), 0xdd7722, { seg: 8, emissive: 0xaa4400, emissiveIntensity: .5 });
    const th = U.rand(0, Math.PI * 2), ph = U.rand(.4, Math.PI - .4);
    s.position.setFromSphericalCoords((o.r ?? 2.2) * .98, ph, th);
    g.add(s);
  }
  g.userData.core = core;
  return g;
}

export function makePortal(color, icon = '') {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.13, 12, 40),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .8, roughness: .35, metalness: .2 }));
  g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.02, 36),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .18, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(disc);
  const glow = glowSprite(color, 3.4);
  glow.position.z = -0.1; g.add(glow);
  g.userData.ring = ring; g.userData.disc = disc; g.userData.color = color;
  return g;
}

export function makeDesk() {
  const g = new THREE.Group();
  const top = box(1.6, 0.1, 0.9, 0x8a6b4a); top.position.y = 0.78; g.add(top);
  for (const s of [-1, 1]) {
    const leg = box(0.1, 0.78, 0.7, 0x6b4f35); leg.position.set(s * 0.68, 0.39, 0); g.add(leg);
  }
  const mug = cyl(0.06, 0.05, 0.11, 0xffd76a, 8); mug.position.set(0.45, 0.9, 0.15); g.add(mug);
  const papers = box(0.3, 0.02, 0.4, 0xffffff); papers.position.set(-0.35, 0.85, 0.05); papers.rotation.y = .4; g.add(papers);
  return g;
}

export function makeCloudDesk() {
  const g = new THREE.Group();
  const cloud = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const s = U.rand(.5, 1.0);
    const m = sph(s, 0xffffff, { seg: 10, rough: 1 });
    m.position.set(U.rand(-.8, .8), U.rand(-.1, .15), U.rand(-.4, .4));
    m.scale.y = .5; cloud.add(m);
  }
  g.add(cloud);
  const desk = makeDesk(); desk.position.y = .5; g.add(desk);
  return g;
}

export function makeUSBDrive(color = 0x7ae7ff) {
  const g = new THREE.Group();
  const bodyB = box(0.34, 0.14, 0.5, 0x222833); g.add(bodyB);
  const cap = box(0.2, 0.1, 0.18, 0x9aa4b5); cap.position.z = 0.32; g.add(cap);
  const glow = glowSprite(color, 0.9); glow.position.y = 0.1; g.add(glow);
  g.userData.glow = glow;
  return g;
}

export function makeServerStack(h = 2.2) {
  const g = new THREE.Group();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const s = box(1.1, 0.34, 0.8, 0x2a3040, { rough: .5, metal: .4 });
    s.position.y = 0.2 + i * 0.4; g.add(s);
    for (let k = 0; k < 4; k++) {
      const led = sph(0.025, [0x59ffa0, 0xffd76a, 0xff5d5d, 0x7ae7ff][(i + k) % 4], { seg: 6, emissive: [0x59ffa0, 0xffd76a, 0xff5d5d, 0x7ae7ff][(i + k) % 4], emissiveIntensity: 1.4 });
      led.position.set(-0.4 + k * 0.26, 0.2 + i * 0.4, 0.41); g.add(led);
    }
  }
  return g;
}

export function makeVendingMachine() {
  const g = new THREE.Group();
  const body = box(1.2, 2.2, 0.9, 0x8a2be2, { rough: .4, metal: .3 }); body.position.y = 1.1; g.add(body);
  const glass = box(0.9, 1.4, 0.06, 0x7ae7ff, { rough: .2, emissive: 0x2244aa, emissiveIntensity: .4, opacity: .55 }); glass.position.set(0, 1.35, 0.46); g.add(glass);
  const slot = box(0.5, 0.16, 0.06, 0x111122); slot.position.set(0, 0.6, 0.47); g.add(slot);
  for (let i = 0; i < 3; i++) {
    const snack = box(0.16, 0.22, 0.05, [0xff7ad9, 0xffd76a, 0x59ffa0][i], { emissive: [0xff7ad9, 0xffd76a, 0x59ffa0][i], emissiveIntensity: .5 });
    snack.position.set(-0.25 + i * 0.25, 1.5, 0.42); g.add(snack);
  }
  return g;
}

export function makeAuditor() {
  const g = new THREE.Group();
  const body = cyl(0.3, 0.6, 1.3, 0x2b2b3a, 9); body.position.y = 0.65; g.add(body);
  const head = sph(0.22, 0xf0e6ff, { seg: 12 }); head.position.y = 1.5; g.add(head);
  // glasses
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x7ae7ff });
  for (const s of [-1, 1]) {
    const lens = cyl(0.07, 0.07, 0.02, 0x7ae7ff, 10);
    lens.rotation.x = Math.PI / 2; lens.material = glassMat;
    lens.position.set(s * 0.09, 1.55, 0.2); g.add(lens);
  }
  // 12 wings (six per side)
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xd8d0ee, roughness: .85, flatShading: true });
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.05), wingMat);
      w.position.set(s * (0.4 + i * 0.12), 0.9 + i * 0.12, -0.25);
      w.rotation.z = s * (0.35 + i * 0.12); w.rotation.y = -s * 0.5;
      g.add(w);
    }
  }
  const clipboard = box(0.34, 0.46, 0.03, 0x8a6b4a); clipboard.position.set(0.42, 1.0, 0.25); g.add(clipboard);
  const paper = box(0.28, 0.38, 0.04, 0xffffff); paper.position.set(0.42, 1.0, 0.26); g.add(paper);
  g.scale.setScalar(1.1);
  return g;
}

export function makeKeyboardSword() {
  const g = new THREE.Group();
  const blade = box(0.09, 1.3, 0.02, 0xbfd8ff, { emissive: 0x7ae7ff, emissiveIntensity: .7, metal: .5, rough: .3 });
  blade.position.y = 0.85; g.add(blade);
  for (let i = 0; i < 6; i++) {
    const key = box(0.06, 0.05, 0.025, 0xffffff, { emissive: 0x7ae7ff, emissiveIntensity: .5 });
    key.position.set(0, 0.35 + i * 0.18, 0.02); g.add(key);
  }
  const guard = box(0.22, 0.05, 0.06, 0xffd76a, { emissive: 0xffd76a, emissiveIntensity: .5 }); guard.position.y = 0.18; g.add(guard);
  const grip = cyl(0.03, 0.035, 0.2, 0x4a3320, 8); grip.position.y = 0.05; g.add(grip);
  return g;
}
