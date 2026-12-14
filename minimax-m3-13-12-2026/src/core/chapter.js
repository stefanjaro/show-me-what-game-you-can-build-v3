/* ============================================================
   shared chapter base + world builders
   ============================================================ */
import * as THREE from 'three';
import { box, cyl, mat, neon, PAL, gridMaterial, plane, glowSprite, damp } from './util.js';

export class Chapter {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    this.time = 0;
    this.done = false;
  }
  async enter() {}
  update(dt) { this.time += dt; }
  exit() {
    // free GPU geometry (materials & textures are shared from the cache)
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.game.scene.remove(this.root);
    this.root.clear();
  }
  /* convenience */
  get scene() { return this.game.scene; }
  get fx() { return this.game.fx; }
  get input() { return this.game.input; }
  get ui() { return this.game.ui; }
  get audio() { return this.game.audio; }
  say(who, text, color) { return this.game.ui.say(who, text, { color }); }
  narrate(text) { return this.game.ui.narrate(text); }
  tip(text, color) { return this.game.ui.toast(text, color); }
}

/* ------------------------------------------------------------
   world building blocks
   ------------------------------------------------------------ */
export function buildPlatform(parent, { w = 40, d = 30, y = 0, cell = 2, base = 0x070b1a, line = 0x1c4576, glow = PAL.cyan, thickness = 1.2 } = {}) {
  const g = new THREE.Group();
  const gm = gridMaterial({ base, line, cell, fade: 1.05 });
  const floor = plane(w, d, gm, { pos: [0, y, 0] });
  g.add(floor);
  // slab sides
  const slab = box(w, thickness, d, 0x05070f, { pos: [0, y - thickness / 2 - 0.01, 0], receive: true });
  g.add(slab);
  // neon rim (outline only — never a solid top face)
  g.add(neonOutline(w, d, y - 0.02, glow, 0.16, 0.95));
  g.add(neonOutline(w + 0.8, d + 0.8, y - 0.09, glow, 0.1, 0.3));
  parent.add(g);
  return { group: g, gridMat: gm };
}

export function neonOutline(w, d, y, color, thickness = 0.14, opacity = 0.9) {
  const g = new THREE.Group();
  const mk = (ww, dd, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.06, dd), neon(color, { transparent: true, opacity }));
    m.position.set(x, y, z);
    g.add(m);
  };
  mk(w, thickness, 0, -d / 2);
  mk(w, thickness, 0, d / 2);
  mk(thickness, d, -w / 2, 0);
  mk(thickness, d, w / 2, 0);
  return g;
}

export function buildWall(parent, { w = 40, h = 6, d = 1, x = 0, y = 0, z = 0, color = 0x10162c, accent = PAL.pink, trim = true } = {}) {
  const g = new THREE.Group();
  const wall = box(w, h, d, color, { pos: [0, h / 2, 0], receive: true });
  g.add(wall);
  if (trim) {
    const strip = box(w * 0.98, 0.07, d + 0.06, accent, { material: neon(accent), pos: [0, h * 0.78, 0] });
    g.add(strip);
    const strip2 = box(w * 0.98, 0.04, d + 0.05, accent, { material: neon(accent, { transparent: true, opacity: 0.4 }), pos: [0, h * 0.24, 0] });
    g.add(strip2);
  }
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function buildPillar(parent, { h = 6, r = 0.5, color = 0x141b34, accent = PAL.cyan, x = 0, z = 0 } = {}) {
  const g = new THREE.Group();
  const p = cyl(r * 0.85, r, h, color, 8, { pos: [0, h / 2, 0] });
  g.add(p);
  const band = cyl(r * 0.92, r * 0.92, 0.12, accent, 8, { material: neon(accent), pos: [0, h * 0.72, 0] });
  g.add(band);
  const cap = box(r * 2.3, 0.3, r * 2.3, 0x0d1226, { pos: [0, h - 0.1, 0] });
  g.add(cap);
  g.position.set(x, 0, z);
  parent.add(g);
  return g;
}

export function buildDesk(parent, { w = 3, h = 0.14, d = 1.6, x = 0, y = 0, z = 0, color = 0x2a3352, accent = PAL.cyan, rotY = 0 } = {}) {
  const g = new THREE.Group();
  const top = box(w, h, d, color, { pos: [0, 0.92, 0] });
  g.add(top);
  const edge = box(w + 0.06, 0.04, d + 0.06, accent, { material: neon(accent), pos: [0, 0.92, 0] });
  g.add(edge);
  const legL = box(0.14, 0.9, d * 0.7, 0x161c33, { pos: [-w / 2 + 0.22, 0.45, 0] });
  const legR = box(0.14, 0.9, d * 0.7, 0x161c33, { pos: [w / 2 - 0.22, 0.45, 0] });
  g.add(legL); g.add(legR);
  const mod = box(0.7, 0.08, 0.5, 0x0f1526, { pos: [0, 1.02, 0] });
  g.add(mod);
  const scr = box(0.62, 0.42, 0.03, accent, { material: neon(accent, { transparent: true, opacity: 0.85 }), pos: [0, 1.26, -0.06], rot: [-0.25, 0, 0] });
  g.add(scr);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

export function buildCubicle(parent, { w = 3.4, h = 2.2, d = 3.4, x = 0, z = 0, color = 0x151c33, accent = PAL.pink } = {}) {
  const g = new THREE.Group();
  const p1 = box(0.12, h, d, color, { pos: [-w / 2, h / 2, 0] });
  const p2 = box(0.12, h, d, color, { pos: [w / 2, h / 2, 0] });
  const p3 = box(w, h, 0.12, color, { pos: [0, h / 2, -d / 2] });
  g.add(p1); g.add(p2); g.add(p3);
  const trim = box(w * 0.98, 0.05, 0.06, accent, { material: neon(accent, { transparent: true, opacity: 0.7 }), pos: [0, h * 0.82, -d / 2 + 0.09] });
  g.add(trim);
  const screen = box(0.9, 0.6, 0.05, 0x0b1020, { pos: [0, 1.2, -d / 2 + 0.14] });
  g.add(screen);
  const scr = box(0.78, 0.46, 0.03, accent, { material: neon(accent, { transparent: true, opacity: 0.7 }), pos: [0, 1.2, -d / 2 + 0.18] });
  g.add(scr);
  g.position.set(x, 0, z);
  parent.add(g);
  return g;
}

export function buildWindow(parent, { w = 4, h = 3.2, x = 0, z = 0, color = PAL.pink, label = '', labelTex = null } = {}) {
  const g = new THREE.Group();
  const frame = box(w + 0.4, h + 0.4, 0.5, 0x0f1426, { pos: [0, h / 2 + 0.3, 0] });
  g.add(frame);
  const glass = box(w, h, 0.2, color, { material: neon(color, { transparent: true, opacity: 0.28 }), pos: [0, h / 2 + 0.3, 0.16] });
  g.add(glass);
  const rim = box(w + 0.42, 0.1, 0.56, color, { material: neon(color), pos: [0, h + 0.5, 0] });
  g.add(rim);
  const sill = box(w + 0.8, 0.3, 1.0, 0x182038, { pos: [0, 0.15, 0.3] });
  g.add(sill);
  // slot where folders go
  const slot = box(w * 0.72, 0.24, 0.3, 0x05070f, { pos: [0, 0.55, 0.2] });
  g.add(slot);
  g.position.set(x, 0, z);
  g.userData = { glass, rim, sill, slot, frame };
  parent.add(g);
  return g;
}
