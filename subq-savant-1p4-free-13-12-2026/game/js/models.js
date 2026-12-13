import * as THREE from 'three';
import { makeTextTexture, glowSprite, sharedGlow } from './util.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    flatShading: opts.flat !== false,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
  m.userData.cached = true;
  if (!opts.unique) matCache.set(key, m);
  return m;
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

export function makeBlobShadow(size = 1, opacity = 0.4) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, `rgba(0,0,0,${opacity})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function makeBarb() {
  const g = new THREE.Group();
  const skin = mat(0xf3c9a3);
  const jacket = mat(0x3cc9b4);
  const dark = mat(0x2a2440);
  const boots = mat(0x1e1a30);
  const capM = mat(0xffce5c);
  const hairM = mat(0x4a2f28);
  const white = mat(0xffffff);

  const hips = new THREE.Group();
  hips.position.y = 0.62;
  g.add(hips);

  const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.5, 6);
  const legL = new THREE.Group();
  legL.position.set(-0.14, 0, 0);
  legL.add(mesh(legGeo, dark, 0, -0.25, 0));
  const bootL = mesh(new THREE.BoxGeometry(0.18, 0.14, 0.3), boots, 0, -0.52, 0.05);
  legL.add(bootL);
  hips.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.14;
  hips.add(legR);

  const torso = mesh(new THREE.CapsuleGeometry(0.27, 0.4, 4, 8), jacket, 0, 1.05, 0);
  torso.scale.set(1, 1, 0.82);
  g.add(torso);

  const belt = mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.1, 8), dark, 0, 0.82, 0);
  belt.scale.z = 0.82;
  g.add(belt);

  const head = new THREE.Group();
  head.position.y = 1.5;
  g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.25, 10, 8), skin));
  const hair = mesh(new THREE.SphereGeometry(0.26, 10, 8), hairM, 0, 0.05, -0.04);
  hair.scale.set(1, 0.85, 1);
  head.add(hair);
  const eyeGeo = new THREE.SphereGeometry(0.035, 6, 5);
  head.add(mesh(eyeGeo, dark, -0.08, 0.02, 0.235));
  head.add(mesh(eyeGeo, dark, 0.08, 0.02, 0.235));
  const cap = mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.12, 10), capM, 0, 0.2, 0);
  head.add(cap);
  const brim = mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), capM, 0, 0.15, 0.2);
  head.add(brim);

  const armGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.42, 6);
  const armL = new THREE.Group();
  armL.position.set(-0.31, 1.22, 0);
  armL.add(mesh(armGeo, jacket, 0, -0.2, 0));
  armL.add(mesh(new THREE.SphereGeometry(0.075, 6, 5), skin, 0, -0.42, 0));
  g.add(armL);
  const armR = armL.clone();
  armR.position.x = 0.31;
  g.add(armR);

  const satchel = mesh(new THREE.BoxGeometry(0.3, 0.32, 0.14), mat(0x8a5a3b), 0.33, 0.9, 0.05);
  g.add(satchel);
  const strap = mesh(new THREE.BoxGeometry(0.06, 0.62, 0.04), dark, 0.12, 1.15, 0.18);
  strap.rotation.z = 0.6;
  g.add(strap);

  const pkg = new THREE.Group();
  const box = mesh(new THREE.BoxGeometry(0.34, 0.26, 0.3), mat(0xc79a63), 0, 0, 0);
  const tape = mesh(new THREE.BoxGeometry(0.36, 0.05, 0.09), mat(0xffe27a), 0, 0.1, 0);
  pkg.add(box, tape);
  pkg.position.set(0, 1.0, 0.32);
  pkg.visible = false;
  g.add(pkg);

  return { group: g, parts: { legL, legR, armL, armR, head, torso, pkg } };
}

export function animateBarb(barb, t, speed = 1) {
  const p = barb.parts;
  const s = Math.sin(t * 11) * 0.55 * speed;
  p.legL.rotation.x = s;
  p.legR.rotation.x = -s;
  p.armL.rotation.x = -s * 0.7;
  p.armR.rotation.x = s * 0.7;
  p.head.position.y = 1.5 + Math.abs(Math.sin(t * 11)) * 0.02 * speed;
  p.torso.position.y = 1.05 + Math.abs(Math.sin(t * 11)) * 0.015 * speed;
}

export function makeClerk(color = 0xc9b8ff) {
  const g = new THREE.Group();
  const bodyM = mat(color);
  const body = mesh(new THREE.SphereGeometry(0.5, 10, 8), bodyM, 0, 1.35, 0);
  body.scale.set(1, 0.9, 0.95);
  g.add(body);
  const tie = mesh(new THREE.ConeGeometry(0.09, 0.34, 4), mat(0xff6b8a), 0, 1.12, 0.44);
  tie.rotation.x = Math.PI;
  g.add(tie);
  const eyeW = mat(0xffffff);
  const pupilM = mat(0x201a33);
  g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), eyeW, -0.16, 1.5, 0.4));
  g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), eyeW, 0.16, 1.5, 0.4));
  g.add(mesh(new THREE.SphereGeometry(0.055, 6, 5), pupilM, -0.16, 1.5, 0.51));
  g.add(mesh(new THREE.SphereGeometry(0.055, 6, 5), pupilM, 0.16, 1.5, 0.51));
  const hat = mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 8), mat(0x2a2440), 0, 1.85, 0);
  g.add(hat);
  const brim = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 8), mat(0x2a2440), 0, 1.77, 0);
  g.add(brim);

  const flash = new THREE.Group();
  flash.position.set(0.3, 1.25, 0.4);
  const flBody = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 6), mat(0x33304a), 0, 0, 0);
  flBody.rotation.x = Math.PI / 2;
  flash.add(flBody);
  const lens = mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.06, 8), mat(0xfff2b0, { emissive: 0xffe27a, emissiveIntensity: 1.6 }), 0, 0, 0.17);
  lens.rotation.x = Math.PI / 2;
  flash.add(lens);
  const glow = glowSprite('#ffe9a8', 0.8, 0.65);
  glow.position.z = 0.2;
  flash.add(glow);
  g.add(flash);

  const tentacles = [];
  for (let i = 0; i < 4; i++) {
    const t = mesh(new THREE.ConeGeometry(0.08, 0.4, 5), bodyM, -0.3 + i * 0.2, 0.85, 0);
    t.rotation.x = Math.PI;
    g.add(t);
    tentacles.push(t);
  }

  return { group: g, parts: { body, flash, tentacles } };
}

export function makeVoid() {
  const g = new THREE.Group();
  const bodyM = mat(0x2c1749, { rough: 1 });
  const body = mesh(new THREE.SphereGeometry(9, 20, 16), bodyM, 0, 0, 0);
  body.scale.set(1, 0.92, 0.85);
  g.add(body);

  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(0, 1.4, 7.1);
  g.add(eyeGroup);
  const sclera = mesh(new THREE.SphereGeometry(3.1, 16, 12), mat(0xfff6ec, { rough: 0.5 }), 0, 0, 0);
  sclera.scale.set(1, 1.08, 0.55);
  eyeGroup.add(sclera);
  const iris = mesh(new THREE.SphereGeometry(1.45, 14, 10), mat(0xff7bc6, { emissive: 0xff4fae, emissiveIntensity: 0.55 }), 0, -0.05, 1.3);
  iris.scale.z = 0.45;
  eyeGroup.add(iris);
  const pupil = mesh(new THREE.SphereGeometry(0.7, 10, 8), mat(0x140a24), 0, -0.05, 1.85);
  pupil.scale.z = 0.4;
  eyeGroup.add(pupil);
  const glint = glowSprite('#ffffff', 0.5, 0.8);
  glint.position.set(0.5, 0.5, 2.2);
  eyeGroup.add(glint);

  const lid = mesh(new THREE.SphereGeometry(3.3, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.38), bodyM, 0, 0.3, 0.2);
  lid.scale.set(1, 1.1, 0.6);
  lid.rotation.x = 0.5;
  eyeGroup.add(lid);

  const mouth = mesh(new THREE.SphereGeometry(0.42, 8, 6), mat(0x140a24), 0, -2.4, 7.3);
  mouth.scale.set(1.4, 0.7, 0.4);
  g.add(mouth);

  const blushM = mat(0xff9ad2, { transparent: true, opacity: 0.5 });
  const blushL = mesh(new THREE.SphereGeometry(0.55, 8, 6), blushM, -2.4, -0.9, 6.9);
  blushL.scale.z = 0.3;
  g.add(blushL);
  const blushR = blushL.clone();
  blushR.position.x = 2.4;
  g.add(blushR);

  const arms = [];
  const segGeo = new THREE.SphereGeometry(1, 8, 6);
  for (let a = 0; a < 9; a++) {
    const arm = new THREE.Group();
    const angle = (a / 9) * Math.PI * 2;
    const armRoot = new THREE.Group();
    armRoot.position.set(Math.cos(angle) * 7.5, Math.sin(a * 1.7) * 1.5 - 2, Math.sin(angle) * 5.5);
    armRoot.rotation.y = -angle;
    armRoot.rotation.z = Math.PI * 0.5 + (a % 3) * 0.15;
    const segs = [];
    for (let s = 0; s < 6; s++) {
      const r = 0.85 - s * 0.13;
      const seg = new THREE.Mesh(segGeo, bodyM);
      seg.scale.setScalar(r);
      seg.position.y = 0.8 + s * 1.15;
      armRoot.add(seg);
      segs.push(seg);
    }
    arm.add(armRoot);
    g.add(arm);
    arms.push({ root: armRoot, segs, phase: a * 0.8 });
  }

  const eyeLight = new THREE.PointLight(0xff7bc6, 30, 60, 1.6);
  eyeLight.position.set(0, 2, 10);
  g.add(eyeLight);

  return {
    group: g,
    parts: { body, eyeGroup, iris, pupil, mouth, arms, lid },
  };
}

export function animateVoid(v, t, intensity = 1) {
  const p = v.parts;
  p.eyeGroup.position.y = 1.4 + Math.sin(t * 0.7) * 0.15;
  p.iris.position.x = Math.sin(t * 0.45) * 0.5;
  p.iris.position.y = -0.05 + Math.cos(t * 0.6) * 0.3;
  p.pupil.position.x = p.iris.position.x * 1.1;
  p.pupil.position.y = p.iris.position.y * 1.1;
  for (const a of p.arms) {
    a.root.rotation.z = Math.PI * 0.5 + Math.sin(t * 1.1 + a.phase) * 0.22 * intensity;
    a.root.rotation.x = Math.cos(t * 0.9 + a.phase) * 0.15 * intensity;
    a.segs.forEach((s, i) => {
      s.position.y = 0.8 + i * 1.15 + Math.sin(t * 1.4 + a.phase + i * 0.5) * 0.12 * intensity;
    });
  }
}

export function makeSign(text, opts = {}) {
  const { w = 512, h = 128, bg = '#241a3d', color = '#ffe27a', font = '700 56px "Avenir Next", "Trebuchet MS", sans-serif' } = opts;
  const { tex } = makeTextTexture(text, { font, color, bg, pad: 28 });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w / h * 1.1, 1.1),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  return m;
}
