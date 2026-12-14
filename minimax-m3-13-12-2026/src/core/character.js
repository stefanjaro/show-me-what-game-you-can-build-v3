/* ============================================================
   procedural character rigs
   ============================================================ */
import * as THREE from 'three';
import { box, sphere, cyl, mat, neon, PAL, rand, TAU } from './util.js';

/**
 * Builds a stylised humanoid.
 * options: { shirt, pants, skin, accent, tie, cap, visor, badge, scale, bulk }
 */
export function makePerson(opts = {}) {
  const o = Object.assign({
    shirt: PAL.shirt, pants: 0x2b3358, skin: PAL.skin, accent: PAL.pink,
    tie: true, cap: false, visor: false, badge: false, bulk: 1, height: 1.0,
  }, opts);

  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const hipY = 0.52 * o.height;
  const legH = 0.5 * o.height;
  const legW = 0.2 * o.bulk;
  const legs = [];
  for (let i = 0; i < 2; i++) {
    const pivot = new THREE.Group();
    pivot.position.set((i === 0 ? -1 : 1) * 0.15 * o.bulk, hipY, 0);
    const l = box(legW, legH, legW, o.pants, { pos: [0, -legH / 2, 0] });
    pivot.add(l);
    const shoe = box(legW * 1.15, 0.09, legW * 1.6, 0x14182e, { pos: [0, -legH + 0.045, 0.03] });
    pivot.add(shoe);
    body.add(pivot);
    legs.push(pivot);
  }

  const torsoH = 0.6 * o.height;
  const torso = box(0.6 * o.bulk, torsoH, 0.36 * o.bulk, o.shirt, { pos: [0, hipY + torsoH / 2, 0] });
  body.add(torso);

  const hips = box(0.62 * o.bulk, 0.16 * o.bulk, 0.38 * o.bulk, o.pants, { pos: [0, hipY + 0.05, 0] });
  body.add(hips);

  const arms = [];
  for (let i = 0; i < 2; i++) {
    const pivot = new THREE.Group();
    pivot.position.set((i === 0 ? -1 : 1) * 0.36 * o.bulk, hipY + torsoH - 0.06, 0);
    const arm = box(0.15 * o.bulk, 0.46 * o.height, 0.15 * o.bulk, o.shirt, { pos: [0, -0.23 * o.height, 0] });
    pivot.add(arm);
    const hand = sphere(0.09, o.skin, { pos: [0, -0.48 * o.height, 0], seg: 8 });
    pivot.add(hand);
    body.add(pivot);
    arms.push(pivot);
  }

  const headY = hipY + torsoH + 0.24 * o.height;
  const head = new THREE.Group();
  head.position.set(0, headY, 0);
  const skull = sphere(0.24 * o.height, o.skin, { seg: 14, seg2: 10 });
  skull.scale.set(1, 1.06, 0.94);
  head.add(skull);
  const hair = sphere(0.245 * o.height, o.hair ?? 0x2a2135, { seg: 12, seg2: 8 });
  hair.scale.set(1, 0.72, 0.98);
  hair.position.y = 0.09 * o.height;
  head.add(hair);
  // eyes
  const eyeMat = neon(0x0a0a12);
  for (let i = 0; i < 2; i++) {
    const e = sphere(0.045, 0xffffff, { material: eyeMat, seg: 8 });
    e.position.set((i === 0 ? -1 : 1) * 0.085, 0.02, 0.21);
    e.scale.set(1, 1.25, 0.6);
    head.add(e);
  }
  if (o.visor) {
    const v = box(0.38, 0.12, 0.06, o.accent, { material: neon(o.accent), pos: [0, 0.03, 0.21] });
    head.add(v);
  }
  if (o.tie) {
    const t = box(0.1, 0.3, 0.05, o.accent, { pos: [0, hipY + torsoH * 0.66, 0.2 * o.bulk] });
    body.add(t);
    const knot = box(0.13, 0.09, 0.06, o.accent, { pos: [0, hipY + torsoH * 0.84, 0.2 * o.bulk] });
    body.add(knot);
  }
  if (o.cap) {
    const c = cyl(0.26, 0.26, 0.07, o.accent, 12, { pos: [0, 0.19, 0] });
    head.add(c);
    const brim = box(0.3, 0.04, 0.22, o.accent, { pos: [0, 0.155, 0.2] });
    head.add(brim);
  }
  if (o.badge) {
    const b = box(0.13, 0.09, 0.02, PAL.cyan, { material: neon(PAL.cyan), pos: [-0.17, hipY + torsoH * 0.6, 0.2 * o.bulk] });
    body.add(b);
  }
  g.add(head);
  body.position.y = 0;

  const state = { t: 0, bobY: 0 };
  const api = {
    group: g, body, head, torso, arms, legs,
    update(dt, speed = 0, moving = false) {
      state.t += dt * (2.6 + speed * 3.4);
      const s = moving ? Math.min(1, speed / 6) : 0;
      const swing = Math.sin(state.t) * 0.9 * s;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      arms[0].rotation.x = -swing * 0.8;
      arms[1].rotation.x = swing * 0.8;
      const bob = Math.abs(Math.sin(state.t)) * 0.06 * s;
      body.position.y = bob;
      body.rotation.z = Math.sin(state.t) * 0.03 * s;
      head.position.y = headY + bob;
      head.rotation.y = Math.sin(state.t * 0.31) * 0.25;
    },
    setVisible(v) { g.visible = v; },
  };
  return api;
}

/* ------------------------------------------------------------
   enemy rigs
   ------------------------------------------------------------ */

/** Suit-wearing performance reviewer with a clipboard and a snout. */
export function makeReviewer(opts = {}) {
  const p = makePerson({
    shirt: 0x232a46, pants: 0x171c30, skin: 0x8d7f6b, accent: PAL.red,
    tie: true, badge: true, hair: 0x111018, bulk: 1.05,
  });
  const g = p.group;
  // elongated snout
  const snout = box(0.17, 0.13, 0.3, 0x8d7f6b, { pos: [0, p.head.position.y - 0.04, 0.24] });
  g.add(snout);
  const nose = sphere(0.05, PAL.red, { material: neon(PAL.red), pos: [0, p.head.position.y - 0.03, 0.4], seg: 8 });
  g.add(nose);
  // eyes
  for (let i = 0; i < 2; i++) {
    const e = sphere(0.05, PAL.red, { material: neon(PAL.red), pos: [(i ? 1 : -1) * 0.09, p.head.position.y + 0.05, 0.19] });
    g.add(e);
  }
  // clipboard
  const cb = new THREE.Group();
  cb.position.set(0.42, 0.95, 0.28);
  const board = box(0.3, 0.4, 0.03, 0xd8c9a0, { pos: [0, 0, 0] });
  const paper = box(0.26, 0.33, 0.01, PAL.white, { pos: [0, 0, 0.025] });
  cb.add(board); cb.add(paper);
  g.add(cb);
  p.clipboard = cb;
  return p;
}

/** Bulky escalation officer with a riot shield. */
export function makeOfficer(opts = {}) {
  const p = makePerson({
    shirt: 0x2f3a5c, pants: 0x1b2138, skin: 0xb08d6a, accent: PAL.amber,
    tie: false, visor: true, bulk: 1.5, height: 1.12,
  });
  const shield = box(0.6, 0.85, 0.07, 0x9fb3d9, { pos: [0.48, 0.9, 0.36], material: mat(0x9fb3d9, { metalness: 0.55, roughness: 0.35, transparent: true, opacity: 0.75 }) });
  p.group.add(shield);
  const bar = box(0.1, 0.85, 0.03, PAL.amber, { material: neon(PAL.amber), pos: [0.48, 0.9, 0.4] });
  p.group.add(bar);
  p.shield = shield;
  return p;
}

/** Stapler golem: a stapler with legs. */
export function makeStapler(color = PAL.grey) {
  const g = new THREE.Group();
  const body = box(0.7, 0.26, 0.34, color, { pos: [0, 0.62, 0] });
  g.add(body);
  const arm = box(0.62, 0.1, 0.2, 0x3b4260, { pos: [0, 0.82, 0], rot: [0.12, 0, 0] });
  g.add(arm);
  const eye = box(0.12, 0.05, 0.03, PAL.red, { material: neon(PAL.red), pos: [0, 0.66, 0.19] });
  g.add(eye);
  const legs = [];
  for (let i = 0; i < 2; i++) {
    const pivot = new THREE.Group();
    pivot.position.set((i ? 1 : -1) * 0.2, 0.5, 0);
    const l = box(0.13, 0.44, 0.13, 0x2b3149, { pos: [0, -0.22, 0] });
    pivot.add(l);
    g.add(pivot);
    legs.push(pivot);
  }
  let t = 0;
  return {
    group: g, legs, head: g,
    update(dt, speed = 0, moving = false) {
      t += dt * (3 + speed * 2);
      const s = moving ? Math.min(1, speed / 5) : 0;
      const sw = Math.sin(t) * 0.8 * s;
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
      g.position.y = Math.abs(Math.sin(t)) * 0.05 * s;
    },
  };
}

/** Interdimensional visitor (chapter 1). */export function makeVisitor(color = PAL.cyan, kind = 0) {
  const p = makePerson({
    shirt: color, pants: 0x2a3050, skin: 0xd9a273, accent: PAL.amber,
    tie: false, badge: false, bulk: 1, height: 1,
  });
  if (kind === 1) {
    // horned
    for (let i = 0; i < 2; i++) {
      const h = cyl(0.01, 0.07, 0.3, PAL.violet, 6, { pos: [(i ? 1 : -1) * 0.16, p.head.position.y + 0.28, 0], rot: [0, 0, (i ? -1 : 1) * 0.4] });
      p.group.add(h);
    }
  } else if (kind === 2) {
    // halo
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 18), neon(PAL.gold));
    h.rotation.x = Math.PI / 2;
    h.position.y = p.head.position.y + 0.34;
    p.group.add(h);
  } else if (kind === 3) {
    // very tall, elongated
    p.group.scale.set(0.85, 1.35, 0.85);
  }
  return p;
}

/** CHET — auditor raccoon. Small. Underpaid. Decisive. */
export function makeRaccoon() {
  const g = new THREE.Group();
  const fur = 0x6a6f85;
  const dark = 0x22242f;
  const body = box(0.5, 0.44, 0.66, fur, { pos: [0, 0.42, 0] });
  g.add(body);
  const belly = box(0.34, 0.3, 0.4, 0x8d93ab, { pos: [0, 0.4, 0.2] });
  g.add(belly);
  const tie = box(0.1, 0.3, 0.05, PAL.lime, { pos: [0, 0.5, 0.28] });
  g.add(tie);
  const knot = box(0.12, 0.08, 0.05, PAL.lime, { pos: [0, 0.66, 0.28] });
  g.add(knot);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.08);
  const skull = box(0.42, 0.38, 0.42, fur, { pos: [0, 0, 0] });
  head.add(skull);
  const snout = box(0.22, 0.16, 0.2, 0xb9bed0, { pos: [0, -0.08, 0.24] });
  head.add(snout);
  const nose = box(0.1, 0.07, 0.06, 0x14151c, { pos: [0, -0.04, 0.35] });
  head.add(nose);
  for (let i = 0; i < 2; i++) {
    const patch = box(0.15, 0.12, 0.06, dark, { pos: [(i ? 1 : -1) * 0.11, 0.05, 0.21] });
    head.add(patch);
    const eye = sphere(0.045, 0xfff4c0, { material: neon(0xfff4c0), pos: [(i ? 1 : -1) * 0.11, 0.06, 0.25], seg: 8 });
    head.add(eye);
    const ear = cyl(0.02, 0.09, 0.12, fur, 7, { pos: [(i ? 1 : -1) * 0.15, 0.24, -0.02], rot: [0, 0, (i ? -1 : 1) * 0.3] });
    head.add(ear);
  }
  g.add(head);

  // striped tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.4, -0.34);
  for (let i = 0; i < 5; i++) {
    const seg = box(0.16 - i * 0.012, 0.14, 0.16, i % 2 ? dark : fur, { pos: [0, i * 0.04, -i * 0.15], rot: [i * 0.22, 0, 0] });
    tail.add(seg);
  }
  g.add(tail);

  // clipboard
  const cb = new THREE.Group();
  cb.position.set(0.34, 0.5, 0.2);
  cb.add(box(0.26, 0.32, 0.03, 0xd8c9a0));
  cb.add(box(0.22, 0.26, 0.01, PAL.white, { pos: [0, 0, 0.02] }));
  g.add(cb);

  let t = 0;
  return {
    group: g, head, tail,
    update(dt, speed = 0, moving = false) {
      t += dt;
      g.position.y = Math.sin(t * 2.2) * 0.04;
      head.rotation.y = Math.sin(t * 0.9) * 0.35;
      tail.rotation.y = Math.sin(t * 1.7) * 0.35;
      tail.rotation.x = Math.sin(t * 1.2) * 0.18;
    },
  };
}
