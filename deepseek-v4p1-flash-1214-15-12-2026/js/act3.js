import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  Particles, addSkyDome, addLights, makeNebula, makeStarfield, makeStylizedPlanet, makeGlowSprite,
} from './fx.js';
import {
  clamp, lerp, damp, rand, pick, TAU, mulberry32, ease, formatClock, glowTexture, screenToZPlane, icon,
} from './utils.js';

const MAX_HEARTS = 4;
const PLAYER_FIRE_INTERVAL = 0.135;
const PLAYER_BULLET_SPEED = 2.25;
const BOSS_HP = 230;
const WAVE_TITLES = ['FINAL REMINDER', 'LATE FEES', 'HEAVY COLLECTIONS', 'REPO SWARM'];
const WAVE_QUIPS = [
  'Wave one: a flock of Clipboard Drones. They’re mostly paperwork with thrusters. Your cannons fire themselves; you just steer.',
  'Late Fees incoming! They’re shiny, they’re red, and they absolutely count as income.',
  'Tow trucks! Big ones. Aim for the glowing part. That’s not a tip, that’s just where the glowing part is.',
  'They’re throwing everything at us! And by everything, I mean middle management.',
];
const BOSS_LINES = {
  intro: 'PLEASE REMAIN CALM. YOUR MOON HAS BEEN LAWFULLY REPOSSESSED. PLEASE FORM AN ORDERLY QUEUE TO LOSE YOUR LUNAR PRIVILEGES.',
  p1: 'Let’s start with your goals, Gary. You have none. That is not a goal.',
  p2: 'Your communication style is beige. Your strategic vision is also beige. I’m seeing a theme.',
  p3: 'I’m going to be honest with you, Gary. I’m going to be honest AT you.',
};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15, ...opts });
}
function emat(color, intensity = 1.8, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.05, ...opts });
}

function makeRadialTexture(color, core = '#ffffff', size = 96) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, core);
  g.addColorStop(0.5, color);
  g.addColorStop(0.78, color + '66');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePickupTexture(type) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const col = type === 'heart' ? '#ff5d7a' : '#ffd23f';
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, '#fff4dc');
  g.addColorStop(0.42, col);
  g.addColorStop(0.74, col + 'cc');
  g.addColorStop(1, col + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#2a1240';
  if (type === 'heart') {
    ctx.beginPath();
    ctx.moveTo(64, 92);
    ctx.bezierCurveTo(24, 66, 28, 38, 48, 38);
    ctx.bezierCurveTo(57, 38, 62, 44, 64, 50);
    ctx.bezierCurveTo(66, 44, 71, 38, 80, 38);
    ctx.bezierCurveTo(100, 38, 104, 66, 64, 92);
    ctx.fill();
    ctx.strokeStyle = '#fff4dc';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(72, 26);
    ctx.lineTo(44, 66);
    ctx.lineTo(62, 66);
    ctx.lineTo(54, 102);
    ctx.lineTo(86, 56);
    ctx.lineTo(67, 56);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff4dc';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildPlayerShip() {
  const g = new THREE.Group();
  const cream = mat(0xfff4dc, { roughness: 0.4, metalness: 0.25 });
  const coral = mat(0xff5d7a, { roughness: 0.42, metalness: 0.15 });
  const gold = emat(0xffd23f, 0.95, { roughness: 0.35, metalness: 0.3 });
  const dark = mat(0x241b52, { roughness: 0.5, metalness: 0.35 });
  const cyan = emat(0x54e6ff, 1.5, { roughness: 0.3 });
  const chrome = mat(0xc9d2ff, { roughness: 0.25, metalness: 0.65 });

  // main fuselage (pointing up / +y)
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.46, 5, 12), cream);
  fus.rotation.z = Math.PI / 2;
  fus.rotation.x = Math.PI / 2;
  fus.scale.set(1, 1, 1);
  g.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.5, 12), coral);
  nose.position.y = 0.46;
  g.add(nose);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), gold);
  noseTip.position.y = 0.72;
  g.add(noseTip);

  // wings
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.26, 0.085, 3, 0.035), coral);
    wing.position.set(sx * 0.42, -0.06, -0.02);
    wing.rotation.z = sx * 0.34;
    g.add(wing);
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.075, 0.1, 2, 0.03), cream);
    stripe.position.set(sx * 0.46, -0.04, 0.035);
    stripe.rotation.z = sx * 0.34;
    g.add(stripe);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 4), cyan);
    tip.position.set(sx * 0.75, 0.12, 0);
    tip.rotation.z = sx * -0.55;
    g.add(tip);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.5, 8), dark);
    gun.position.set(sx * 0.31, 0.22, 0.14);
    g.add(gun);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.09, 8), cyan);
    muzzle.position.set(sx * 0.31, 0.49, 0.14);
    g.add(muzzle);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), gold);
    fin.position.set(sx * 0.2, -0.48, -0.06);
    fin.rotation.z = sx * 0.25 + Math.PI;
    g.add(fin);
  }
  // cockpit and tiny Gary
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: 0x7fe9ff, emissive: 0x38b9e6, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.75 }));
  canopy.scale.set(1, 1.35, 0.7);
  canopy.position.set(0, 0.1, 0.16);
  g.add(canopy);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), mat(0xf4c79d, { roughness: 0.75 }));
  head.position.set(0, 0.13, 0.22);
  g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 8, 0, TAU, 0, Math.PI * 0.6), mat(0x6d3d29, { roughness: 0.85 }));
  hair.position.set(0, 0.15, 0.2);
  hair.rotation.x = -0.3;
  g.add(hair);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 24), gold);
  halo.position.set(0, 0.39, 0.16);
  halo.rotation.x = Math.PI / 2 - 0.2;
  g.add(halo);
  const haloGlow = makeGlowSprite(0xffd23f, 0.78, 0.2);
  haloGlow.position.set(0, 0.4, 0.12);
  g.add(haloGlow);

  // thruster
  const thr = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 10), cyan);
  thr.rotation.z = Math.PI;
  thr.position.y = -0.58;
  g.add(thr);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 8), new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  core.rotation.z = Math.PI;
  core.position.y = -0.6;
  g.add(core);
  const thrGlow = makeGlowSprite(0x54e6ff, 0.95, 0.25);
  thrGlow.position.set(0, -0.62, 0.05);
  g.add(thrGlow);
  const under = makeGlowSprite(0x54e6ff, 1.45, 0.09);
  under.position.set(0, -0.05, -0.25);
  g.add(under);

  g.userData = { thr, core, thrGlow, halo, haloGlow, under };
  return g;
}

function buildDrone() {
  const g = new THREE.Group();
  const bodyMat = mat(0x7a3fc4, { roughness: 0.42, metalness: 0.35 });
  const darkMat = mat(0x2b1c63, { roughness: 0.55, metalness: 0.3 });
  const trimMat = emat(0xff63c7, 1.1, { roughness: 0.4 });
  const eyeMat = emat(0xff3b55, 1.8, { roughness: 0.3 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.44, 0.34, 3, 0.14), bodyMat);
  g.add(body);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.16, 0.08, 2, 0.05), darkMat);
  visor.position.set(0, 0.04, 0.18);
  g.add(visor);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), eyeMat);
  eye.scale.z = 0.55;
  eye.position.set(0, 0.04, 0.23);
  g.add(eye);
  for (const sx of [-1, 1]) {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.5, 0.08, 2, 0.04), darkMat);
    panel.position.set(sx * 0.46, -0.02, -0.02);
    panel.rotation.z = sx * 0.28;
    g.add(panel);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), trimMat);
    stripe.position.set(sx * 0.47, -0.02, 0.035);
    stripe.rotation.z = sx * 0.28;
    g.add(stripe);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), trimMat);
    fin.position.set(sx * 0.25, -0.32, 0);
    fin.rotation.z = sx * 0.2 + Math.PI;
    g.add(fin);
    const light = makeGlowSprite(0xff5d7a, 0.65, 0.55);
    light.position.set(sx * 0.56, 0.16, 0.02);
    g.add(light);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 6), darkMat);
  antenna.position.set(-0.18, 0.32, 0);
  g.add(antenna);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
  tip.position.set(-0.18, 0.46, 0);
  g.add(tip);
  const clip = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.26, 0.07, 2, 0.035), mat(0xffe6a8, { roughness: 0.7 }));
  clip.position.set(0, -0.02, -0.21);
  g.add(clip);
  const glow = makeGlowSprite(0xff4fd2, 1.15, 0.18);
  glow.position.z = -0.2;
  g.add(glow);
  g.userData = { eyeMat, trimMat, glow };
  return g;
}

function buildCoin() {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  const gold = emat(0xffb01e, 0.75, { roughness: 0.3, metalness: 0.55 });
  const rimMat = mat(0xff5d3d, { roughness: 0.4, metalness: 0.35, emissive: 0xff3f2a, emissiveIntensity: 0.5 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.13, 24), gold);
  disc.rotation.x = Math.PI / 2;
  spin.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 8, 28), rimMat);
  spin.add(rim);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), mat(0xfff4dc, { roughness: 0.4, emissive: 0xffe6a8, emissiveIntensity: 0.5 }));
  inner.position.z = 0.075;
  spin.add(inner);
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), rimMat);
  mark.scale.set(0.7, 1.3, 0.35);
  mark.position.z = 0.085;
  spin.add(mark);
  const glow = makeGlowSprite(0xff6a3d, 1.3, 0.2);
  glow.position.z = -0.15;
  g.add(glow);
  g.userData = { spin };
  return g;
}

function buildHeavy() {
  const g = new THREE.Group();
  const hull = mat(0x34245f, { roughness: 0.45, metalness: 0.4 });
  const plate = mat(0x5a3aa0, { roughness: 0.5, metalness: 0.3 });
  const gold = emat(0xffd23f, 0.75, { roughness: 0.4, metalness: 0.35 });
  const orange = emat(0xff8a3d, 2.1, { roughness: 0.35 });
  const chrome = mat(0xb9c2ef, { roughness: 0.3, metalness: 0.65 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.72, 0.48, 4, 0.18), hull);
  g.add(body);
  const top = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.36, 0.42, 3, 0.14), plate);
  top.position.set(0, 0.38, 0);
  g.add(top);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.16, 0.1, 2, 0.05), mat(0x1a1238));
  visor.position.set(0, 0.2, 0.23);
  g.add(visor);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), orange);
  core.scale.z = 0.55;
  core.position.set(0, 0.08, 0.25);
  g.add(core);
  const coreGlow = makeGlowSprite(0xff8a3d, 1.6, 0.5);
  coreGlow.position.set(0, 0.08, 0.3);
  g.add(coreGlow);
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.78, 12), plate);
    pod.position.set(sx * 0.7, -0.02, 0);
    g.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 20), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(sx * 0.7, -0.22, 0);
    g.add(ring);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 10), orange);
    jet.rotation.x = Math.PI;
    jet.position.set(sx * 0.7, -0.55, 0);
    g.add(jet);
    const jetGlow = makeGlowSprite(0xff8a3d, 1.3, 0.45);
    jetGlow.position.set(sx * 0.7, -0.62, 0.05);
    g.add(jetGlow);
    // arm
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.56, 0.2, 2, 0.06), hull);
    arm.position.set(sx * 0.86, 0.42, 0.02);
    arm.rotation.z = sx * -0.55;
    g.add(arm);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16, Math.PI * 1.4), chrome);
    hook.position.set(sx * 1.1, 0.66, 0.04);
    hook.rotation.z = sx * 0.7;
    g.add(hook);
  }
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.16, 0.16, 2, 0.06), gold);
  bumper.position.set(0, -0.36, 0.2);
  g.add(bumper);
  for (let i = -2; i <= 2; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.05), mat(0x1a1238));
    stripe.position.set(i * 0.2, -0.36, 0.29);
    stripe.rotation.z = 0.5;
    g.add(stripe);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), orange);
  beacon.position.set(0, 0.66, 0.05);
  g.add(beacon);
  const glow = makeGlowSprite(0xff8a3d, 1.7, 0.13);
  glow.position.z = -0.25;
  g.add(glow);
  g.userData = { core, coreGlow, orange };
  return g;
}

function buildBoss(moon) {
  const g = new THREE.Group();
  const hull = mat(0x2c1b55, { roughness: 0.45, metalness: 0.42 });
  const plate = mat(0x49317f, { roughness: 0.5, metalness: 0.35 });
  const dark = mat(0x171031, { roughness: 0.55, metalness: 0.35 });
  const gold = emat(0xffd23f, 0.7, { roughness: 0.4, metalness: 0.4 });
  const stripeY = mat(0xffd23f, { roughness: 0.45, metalness: 0.25, emissive: 0x9a650c, emissiveIntensity: 0.35 });
  const eyeMat = emat(0xff3b55, 2.5, { roughness: 0.3 });
  const cyan = emat(0x54e6ff, 2.0, { roughness: 0.3 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.98, 0.6, 4, 0.22), hull);
  body.position.y = 0.05;
  g.add(body);
  const lowerPlate = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.34, 0.5, 3, 0.12), plate);
  lowerPlate.position.set(0, -0.4, 0.04);
  g.add(lowerPlate);
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.19, 0.16, 3, 0.07), stripeY);
  bumper.position.set(0, -0.52, 0.26);
  g.add(bumper);
  for (let i = -4; i <= 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.05), dark);
    s.position.set(i * 0.18, -0.52, 0.355);
    s.rotation.z = 0.55;
    g.add(s);
  }
  const cab = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.56, 0.52, 3, 0.18), plate);
  cab.position.set(0, 0.56, 0.02);
  g.add(cab);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.2, 0.1, 2, 0.06), dark);
  visor.position.set(0, 0.6, 0.275);
  g.add(visor);
  const eye = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.12, 0.07, 2, 0.035), eyeMat);
  eye.position.set(0, 0.6, 0.33);
  g.add(eye);
  const eyeGlow = makeGlowSprite(0xff3b55, 1.1, 0.4);
  eyeGlow.position.set(0, 0.6, 0.35);
  g.add(eyeGlow);
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.06), dark);
  pupil.position.set(0, 0.6, 0.37);
  g.add(pupil);
  // side hazard lights
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeMat);
      lamp.position.set(sx * (0.55 + k * 0.16), 0.68, 0.27);
      g.add(lamp);
    }
  }
  // side claws
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), dark);
    shoulder.position.set(sx * 0.9, 0.16, 0.05);
    g.add(shoulder);
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.74, 0.3, 3, 0.1), hull);
    arm.position.set(sx * 1.14, -0.16, 0.06);
    arm.rotation.z = sx * 0.38;
    g.add(arm);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), cyan);
    joint.position.set(sx * 1.36, -0.44, 0.08);
    g.add(joint);
    for (const dir of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 6), dark);
      prong.position.set(sx * 1.36 + dir * 0.13, -0.68, 0.08);
      prong.rotation.z = dir * -0.35;
      g.add(prong);
    }
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.2, 0.24, 2, 0.07), stripeY);
    pad.position.set(sx * 1.1, 0.1, 0.12);
    pad.rotation.z = sx * 0.38;
    g.add(pad);
  }
  // thrusters
  for (const sx of [-0.52, 0.52]) {
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 12), dark);
    th.position.set(sx, -0.68, 0);
    g.add(th);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 10), cyan);
    jet.rotation.x = Math.PI;
    jet.position.set(sx, -0.98, 0);
    g.add(jet);
    const jg = makeGlowSprite(0x54e6ff, 1.6, 0.45);
    jg.position.set(sx, -1.05, 0.08);
    g.add(jg);
  }
  // tractor emitter + moon
  const emitter = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 28), cyan);
  emitter.rotation.x = Math.PI / 2;
  emitter.position.set(0, 0.94, 0);
  g.add(emitter);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x66e8ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.24, 0.62, 20, 1, true), beamMat);
  beam.position.set(0, 1.24, 0);
  g.add(beam);
  const moonGlow = makeGlowSprite(0xbfe6ff, 2.3, 0.4);
  moonGlow.position.set(0, 1.58, -0.05);
  g.add(moonGlow);
  moon.position.set(0, 1.58, -0.05);
  g.add(moon);
  // nameplate
  const plateTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '400 62px "Bowlby One", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('REPO-MATIC', 256, 48);
    ctx.font = '800 28px Outfit, sans-serif';
    ctx.fillStyle = '#fff4dc';
    ctx.fillText('9 0 0 0', 256, 100);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const nameplate = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.29), new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, depthWrite: false, fog: false }));
  nameplate.position.set(0, -0.14, 0.315);
  g.add(nameplate);
  const bodyGlow = makeGlowSprite(0xff4fd2, 3.4, 0.08);
  bodyGlow.position.z = -0.5;
  g.add(bodyGlow);

  g.userData = { eyeMat, eyeGlow, emitter, beam, moonGlow, moon, bodyGlow, pupil, cyan, nameplate };
  return g;
}

function buildFreeMoon() {
  const g = new THREE.Group();
  const moonMat = mat(0xdfe0ff, { roughness: 0.95, flatShading: true, emissive: 0x4a4fa8, emissiveIntensity: 0.35 });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), moonMat);
  g.add(ball);
  const craterMat = mat(0xa6a8dc, { roughness: 1 });
  for (const [x, y, z, r] of [[0.26, 0.18, 0.48, 0.14], [-0.3, -0.1, 0.48, 0.1], [0.04, -0.4, 0.42, 0.11], [-0.16, 0.42, 0.38, 0.08]]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), craterMat);
    c.scale.z = 0.3;
    c.position.set(x, y, z);
    g.add(c);
  }
  const glow = makeGlowSprite(0x9fdcff, 3.8, 0.42);
  glow.position.z = -0.2;
  g.add(glow);
  g.userData = { ball, glow };
  return g;
}

export class Act3 {
  constructor(game) {
    this.game = game;
    this.bloomStrength = 0.6;
    this.bloomRadius = 0.6;
    this.bloomThreshold = 0.58;
    this.scene = null;
    this.camera = null;
    this.state = 'preview';
    this.fov = 50;
    this.W = 6.9;
    this.H = 4.3;
    this.camDist = 9.3;
    this.artScale = 0.72;
    this.baseK = 75;
    this.w = 1440;
    this.h = 900;

    this.waveIndex = 0;
    this.waveTime = 0;
    this.gapT = 0;
    this.waveCleared = false;
    this.queue = [];
    this.enemies = [];
    this.pickups = [];
    this.pbullets = [];
    this.ebullets = [];
    this.kills = 0;
    this.charge = 0;
    this.chargeAnnounced = false;
    this.boss = null;
    this.bossDyingT = 0;
    this.finished = false;
    this.failedAtBoss = false;
    this.inBoss = false;
    this.shake = 0;
    this.flashT = 0;
    this.holyT = 0;
    this.fireT = 0;
    this.keyShoot = false;
    this.keys = new Set();
    this.activeTouch = null;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragStartU = 0;
    this.dragStartV = 0;
    this.player = { u: 0, v: -0.5, tu: 0, tv: -0.5, hearts: MAX_HEARTS, invuln: 0, lean: 0, hitR: 0.2 };
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._onPointerDown = (e) => this.onPointerDown(e);
    this._onPointerMove = (e) => this.onPointerMove(e);
    this._onPointerUp = (e) => this.onPointerUp(e);
    this._onKeyDown = (e) => this.onKeyDown(e);
    this._onKeyUp = (e) => this.onKeyUp(e);
    this._debris = [];
    this._streaks = null;
    this._planets = [];
  }

  canPlay() {
    return this.state === 'play' && this.game.state === 'playing' && !this.game.paused;
  }

  _buildHeldMoon() {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), mat(0xdfe0ff, { roughness: 0.95, flatShading: true, emissive: 0x5a5fbf, emissiveIntensity: 0.45 }));
    g.add(ball);
    const cm = mat(0xa6a8dc, { roughness: 1 });
    for (const [x, y, z, r] of [[0.18, 0.12, 0.34, 0.1], [-0.2, -0.06, 0.34, 0.075], [0.02, -0.26, 0.3, 0.08]]) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), cm);
      c.scale.z = 0.3;
      c.position.set(x, y, z);
      g.add(c);
    }
    g.userData = { ball };
    return g;
  }

  mount() {
    const scene = new THREE.Scene();
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(this.fov, 16 / 9, 0.1, 420);
    scene.add(this.camera);

    addSkyDome(scene, 0x06041a, 0x2a1058, 380);
    this.stars = makeStarfield({ count: 760, rMin: 50, rMax: 180, size: 1.5, seed: 31 });
    scene.add(this.stars);
    const n1 = makeNebula(0xff4fc3, 95, 0.24);
    n1.position.set(-46, 14, -120);
    scene.add(n1);
    const n2 = makeNebula(0x3f7dff, 110, 0.27);
    n2.position.set(52, -6, -135);
    scene.add(n2);
    const n3 = makeNebula(0xffb01e, 55, 0.14);
    n3.position.set(8, 30, -140);
    scene.add(n3);

    addLights(scene, {
      hemiSky: 0x9aa8ff,
      hemiGround: 0x321866,
      hemiIntensity: 1.15,
      keyColor: 0xfff1dc,
      keyIntensity: 2.25,
      keyPos: [4, 8, 12],
      rimColor: 0xff63c7,
      rimIntensity: 1.3,
      rimPos: [-6, 3, 4],
    });

    // streaming star streaks
    {
      const count = 76;
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(count * 3);
      const cols = new Float32Array(count * 3);
      const tmp = new THREE.Color();
      for (let i = 0; i < count; i++) {
        pos[i * 3] = rand(-18, 18);
        pos[i * 3 + 1] = rand(-13, 13);
        pos[i * 3 + 2] = rand(-115, 2);
        tmp.set(pick([0xffffff, 0x9fe8ff, 0xffe8a8, 0xffb8f0]));
        cols[i * 3] = tmp.r;
        cols[i * 3 + 1] = tmp.g;
        cols[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const pm = new THREE.PointsMaterial({ size: 0.42, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      this._streaks = new THREE.Points(geo, pm);
      this._streaks.frustumCulled = false;
      scene.add(this._streaks);
    }
    // dim drifting asteroids for depth
    {
      const rockMats = [mat(0x241a55, { roughness: 0.98, flatShading: true }), mat(0x1b1542, { roughness: 0.98, flatShading: true }), mat(0x30246a, { roughness: 0.98, flatShading: true })];
      for (let i = 0; i < 12; i++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.55, 1.35), 0), pick(rockMats));
        m.userData = {
          x: (i % 2 === 0 ? -1 : 1) * rand(8.5, 17),
          y: rand(-10, 10),
          z: rand(-145, 4),
          speed: rand(22, 38),
          rot: new THREE.Vector3(rand(-0.6, 0.6), rand(-0.6, 0.6), rand(-0.4, 0.4)),
        };
        m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        scene.add(m);
        this._debris.push(m);
      }
    }
    // slow background planets for parallax
    {
      const defs = [
        { x: -17, y: 6.5, z: -120, speed: 17, colors: [0x4a2bb8, 0xff6fd0, 0xffd6f6], r: 3.6, bands: true, seed: 6, ring: 0xffd23f },
        { x: 20, y: -5.5, z: -180, speed: 15, colors: [0x145e76, 0x3fc9b3, 0xbdf4e8], r: 2.8, seed: 11, ring: 0x54e6ff },
        { x: -21, y: -7.5, z: -230, speed: 14, colors: [0xa2521e, 0xffb44d, 0xffecc0], r: 2.2, seed: 17 },
      ];
      for (const d of defs) {
        const g = new THREE.Group();
        g.add(makeStylizedPlanet(d.r, { colors: d.colors, detail: 2, seed: d.seed, bands: !!d.bands, roughness: 0.9 }));
        if (d.ring) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(d.r * 1.55, 0.06, 6, 56), new THREE.MeshBasicMaterial({ color: d.ring, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
          ring.rotation.set(1.15, 0.25, 0.3);
          g.add(ring);
        }
        g.position.set(d.x, d.y, d.z);
        scene.add(g);
        this._planets.push({ g, def: d });
      }
    }

    this.flashSprite = makeGlowSprite(0xfff4dc, 1, 0);
    this.flashSprite.position.set(0, 0, 1.2);
    scene.add(this.flashSprite);

    this.holyRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.065, 8, 56), new THREE.MeshBasicMaterial({ color: 0xffe57a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.holyRing.position.set(0, 0, 0.4);
    this.holyRing.visible = false;
    scene.add(this.holyRing);

    this.playerRoot = buildPlayerShip();
    scene.add(this.playerRoot);

    this.pickupMats = {
      heart: new THREE.SpriteMaterial({ map: makePickupTexture('heart'), transparent: true, depthWrite: false, depthTest: false, fog: false }),
      charge: new THREE.SpriteMaterial({ map: makePickupTexture('charge'), transparent: true, depthWrite: false, depthTest: false, fog: false }),
    };
    this.ebMats = {
      pink: new THREE.SpriteMaterial({ map: makeRadialTexture('#ff4fd2', '#ffd6f6'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }),
      orange: new THREE.SpriteMaterial({ map: makeRadialTexture('#ff8a2a', '#ffe6b0'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }),
      red: new THREE.SpriteMaterial({ map: makeRadialTexture('#ff2f4a', '#ffd0d4'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }),
      yellow: new THREE.SpriteMaterial({ map: makeRadialTexture('#ffd23f', '#fff8cc'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }),
    };
    this.pbGeo = new THREE.CapsuleGeometry(0.045, 0.32, 3, 6);
    this.pbMat = new THREE.MeshBasicMaterial({ color: 0xffef9a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.freeMoon = buildFreeMoon();
    this.freeMoon.visible = false;
    scene.add(this.freeMoon);

    this.particles = new Particles(scene, this.camera, { max: 760 });
    this._bindInput();
    this._resetRun();
    this.state = 'preview';
    this._resizeAll();
  }

  _bindInput() {
    const c = this.game.dom.canvas;
    c.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this._resizeAll();
  }

  _resizeAll() {
    if (!this.camera) return;
    const aspect = this.w / this.h;
    this.fov = 50;
    const tan = Math.tan((this.fov * Math.PI) / 360);
    const d = Math.max(9.2, 6.9 / (tan * aspect));
    this.camera.fov = this.fov;
    this.camera.aspect = aspect;
    this.camera.position.set(0, 0, d);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    this.camDist = d;
    this.W = d * tan * aspect;
    this.H = d * tan;
    const pxPerUnit = this.h / (2 * this.H);
    this.baseK = Math.min(this.h / 12, this.w / 8.5);
    this.artScale = clamp(this.baseK / pxPerUnit, 0.45, 2.6);
    if (this.particles) {
      const pr = this.game.renderer ? this.game.renderer.getPixelRatio() : 1;
      this.particles.setViewport(this.h * pr, this.fov);
    }
    if (this.playerRoot) {
      this.playerRoot.scale.setScalar(this.artScale);
      this._syncPlayerRoot(0);
    }
    for (const e of this.enemies) {
      if (e.root) e.root.scale.setScalar(this.artScale);
    }
    if (this.boss && this.boss.root) this.boss.root.scale.setScalar(this.artScale);
    for (const b of this.ebullets) {
      if (b.active) b.mesh.scale.setScalar(b.artR * 4.2 * this.artScale);
    }
    for (const b of this.pbullets) {
      if (b.active) b.mesh.scale.setScalar(this.artScale * 1.15);
    }
    for (const pk of this.pickups) {
      if (pk.mesh) pk.mesh.scale.setScalar(0.74 * this.artScale);
    }
  }

  _setupHud() {
    const hud = this.game.hud;
    hud.begin({
      kicker: 'ACT III · LUNAR REPOSSESSION',
      name: 'MOON REPOSSESSED',
      objective: '<b>Chase the repo-men!</b> Move to dodge—your cannons fire automatically. Unleash <b>HALLELUJAH</b> when it’s charged.',
      hearts: MAX_HEARTS,
      meters: [
        { id: 'progress', label: 'MOON RECOVERY', icon: 'spark', value: 'WAVE 1 / 5', pct: 4, bar: 'pink' },
        { id: 'charge', label: 'HALLELUJAH CHARGE', icon: 'bulb', value: '0%', pct: 0, bar: 'mint', thin: true },
      ],
      extra: [
        { id: 'wave', html: 'WAVE <b>1 / 5</b>' },
        { id: 'kills', html: 'REPO’D <b>0</b>' },
      ],
      actions: [{ id: 'hallelujah', label: 'HALLELUJAH', sub: 'SPACE · CLEAR THE SKIES', icon: 'spark', cls: 'pink', aria: 'Unleash Hallelujah' }],
    });
    this.btnHalle = hud.actions.hallelujah;
    if (this.btnHalle) {
      this.btnHalle.addEventListener('click', (e) => {
        e.stopPropagation();
        this._useHallelujah();
      });
      this.btnHalle.classList.add('disabled');
    }
    // boss bar
    let bar = document.getElementById('a3-boss-bar');
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.id = 'a3-boss-bar';
    bar.className = 'boss-bar hidden';
    bar.innerHTML = `<div class="boss-head"><span class="boss-name">REPO-MATIC 9000</span><span class="pips" id="a3-boss-pips"><i class="on"></i><i></i><i></i></span><span class="boss-hp" id="a3-boss-hp">100%</span></div><div class="bar coral"><i id="a3-boss-fill" style="width:100%"></i></div>`;
    hud.root.insertBefore(bar, hud.actionsEl);
    this.bossBar = bar;
    this.bossFill = bar.querySelector('#a3-boss-fill');
    this.bossHpEl = bar.querySelector('#a3-boss-hp');
    this.bossPips = bar.querySelector('#a3-boss-pips');
  }

  _pointerDirect(e) {
    const rect = this.game.rect;
    if (!rect || rect.width <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.player.tu = clamp(nx, -0.88, 0.88);
    this.player.tv = clamp(ny, -0.62, 0.25);
  }

  onPointerDown(e) {
    if (!this.canPlay()) return;
    if (e.pointerType === 'mouse') {
      this._pointerDirect(e);
      return;
    }
    if (this.activeTouch !== null) return;
    this.activeTouch = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragStartU = this.player.tu;
    this.dragStartV = this.player.tv;
    if (e.cancelable) e.preventDefault();
  }

  onPointerMove(e) {
    if (!this.canPlay()) return;
    if (e.pointerType === 'mouse') {
      this._pointerDirect(e);
    } else if (e.pointerId === this.activeTouch) {
      const rect = this.game.rect;
      const gu = 1.9 / (0.46 * rect.width);
      const gv = 1.2 / (0.4 * rect.height);
      this.player.tu = clamp(this.dragStartU + (e.clientX - this.dragStartX) * gu, -0.88, 0.88);
      this.player.tv = clamp(this.dragStartV - (e.clientY - this.dragStartY) * gv, -0.62, 0.25);
    }
  }

  onPointerUp(e) {
    if (this.activeTouch === e.pointerId) this.activeTouch = null;
  }

  onKeyDown(e) {
    if (!this.canPlay()) return;
    const codes = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this._useHallelujah();
      return;
    }
    if (!codes.includes(e.code)) return;
    e.preventDefault();
    this.keys.add(e.code);
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
  }

  onPause() {
    this.keys.clear();
    this.activeTouch = null;
  }

  onFailStart() {
    this.state = 'failed';
    this.onPause();
  }

  onCompleteStart() {
    this.state = 'done';
    this.onPause();
    if (this.bossBar) this.bossBar.classList.add('hidden');
  }

  _clearEntities() {
    for (const e of this.enemies) {
      if (e.root) {
        this.scene.remove(e.root);
        e.root.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => m.dispose());
          }
        });
      }
    }
    this.enemies = [];
    if (this.boss) {
      this.scene.remove(this.boss.root);
      this.boss.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
      this.boss = null;
    }
    for (const pk of this.pickups) if (pk.mesh) this.scene.remove(pk.mesh);
    this.pickups = [];
    for (const b of this.pbullets) {
      b.active = false;
      if (b.mesh) b.mesh.visible = false;
    }
    for (const b of this.ebullets) {
      b.active = false;
      if (b.mesh) b.mesh.visible = false;
    }
    if (this.holyRing) this.holyRing.visible = false;
    if (this.flashSprite) this.flashSprite.material.opacity = 0;
  }

  _resetRun() {
    this._clearEntities();
    this.player.u = 0;
    this.player.v = -0.5;
    this.player.tu = 0;
    this.player.tv = -0.5;
    this.player.hearts = MAX_HEARTS;
    this.player.invuln = 0;
    this.player.lean = 0;
    this.kills = 0;
    this.charge = 0;
    this.chargeAnnounced = false;
    this.fireT = 0;
    this.keys.clear();
    this.activeTouch = null;
    this.boss = null;
    this.bossDyingT = 0;
    this.finished = false;
    this.failedAtBoss = false;
    this.inBoss = false;
    this.waveIndex = 0;
    this.waveTime = 0;
    this.gapT = 0;
    this.queue = [];
    this.waveCleared = true;
    this.shake = 0;
    this.flashT = 0;
    this.holyT = 0;
    this.freeMoon.visible = false;
    this.playerRoot.visible = true;
    if (this.holyRing) this.holyRing.visible = false;
    if (this.flashSprite) this.flashSprite.material.opacity = 0;
    if (this.game.hud && this.game.hud.root) this.game.hud.root.classList.remove('act4');
    this._setupHud();
    this.player.hearts = MAX_HEARTS;
    this.game.hud.setHearts(MAX_HEARTS, MAX_HEARTS, { silent: true });
    this._updateHud();
    this._syncPlayerRoot(0, 0);
  }

  begin() {
    this._resetRun();
    this.state = 'play';
    this._applyCamera(0);
    this._startWave(0);
  }

  retry(info) {
    const rematch = this.failedAtBoss;
    this._resetRun();
    this.state = 'play';
    this._applyCamera(0);
    if (rematch) {
      this._startBoss(true);
    } else {
      this._startWave(0);
      this.game.comms('Fresh moped, fresh attitude, same Moon. Go get ’em, Gary.', 'cheryl', 3.2);
    }
  }

  _startWave(i) {
    this.waveIndex = i;
    this.inBoss = false;
    this.waveTime = 0;
    this.gapT = 0;
    this.waveCleared = false;
    this.queue = WAVE_BUILDERS[i]().map((e) => ({ ...e }));
    this.queue.sort((a, b) => a.t - b.t);
    this.game.showBanner(`WAVE ${i + 1} OF 4`, WAVE_TITLES[i], '', 1.85);
    this.game.comms(WAVE_QUIPS[i], 'cheryl', 3.9);
    if (this.bossBar) this.bossBar.classList.add('hidden');
  }

  _spawnFromEvent(ev) {
    if (ev.type === 'drone') this._spawnDrone(ev);
    else if (ev.type === 'heavy') this._spawnHeavy(ev);
    else if (ev.type === 'sweep') this._spawnCoin({ ...ev, mode: 'sweep' });
    else if (ev.type === 'dive') this._spawnCoin({ ...ev, mode: 'dive' });
  }

  _spawnDrone(ev) {
    const root = buildDrone();
    root.scale.setScalar(this.artScale);
    this.scene.add(root);
    const tu = clamp(ev.u, -0.78, 0.78);
    const tv = ev.v !== undefined ? ev.v : 0.36 + Math.random() * 0.14;
    const side = ev.side || 0;
    const su = side ? side * 1.18 : tu + (Math.random() - 0.5) * 0.1;
    const sv = side ? 0.26 + Math.random() * 0.1 : 0.86;
    const e = {
      type: 'drone', root, u: su, v: sv, su, sv, tu, tv, hp: 2, maxHp: 2, radius: 0.48,
      t: 0, enterDur: side ? 0.85 : 0.8, entering: true, swayAmp: 0.03 + Math.random() * 0.035,
      swayFreq: 0.75 + Math.random() * 0.5, phase: Math.random() * TAU,
      fireT: 1.1 + Math.random() * 1.0, fireRate: 1.9 + Math.random() * 0.8, hitFlash: 0, dead: false,
      drop: Math.random() < 0.1 ? 'heart' : Math.random() < 0.32 ? 'charge' : null,
    };
    root.position.set(e.u * this.W, e.v * this.H, 0);
    this.enemies.push(e);
  }

  _spawnHeavy(ev) {
    const root = buildHeavy();
    root.scale.setScalar(this.artScale);
    this.scene.add(root);
    const tu = clamp(ev.u, -0.58, 0.58);
    const tv = 0.43 + Math.random() * 0.05;
    const side = tu < 0 ? -1 : 1;
    const e = {
      type: 'heavy', root, u: side * 1.22, v: 0.36, su: side * 1.22, sv: 0.36, tu, tv, hp: 16, maxHp: 16, radius: 0.76,
      t: 0, enterDur: 1.0, entering: true, swayAmp: 0.035, swayFreq: 0.7, phase: Math.random() * TAU,
      fireT: 1.5 + Math.random() * 0.5, fireRate: 2.35, hitFlash: 0, dead: false, drop: 'heart', drop2: 'charge',
    };
    root.position.set(e.u * this.W, e.v * this.H, 0);
    this.enemies.push(e);
  }

  _spawnCoin(ev) {
    const root = buildCoin();
    root.scale.setScalar(this.artScale);
    this.scene.add(root);
    let e;
    if (ev.mode === 'dive') {
      const u = clamp(ev.u !== undefined ? ev.u : rand(-0.6, 0.6), -0.7, 0.7);
      e = {
        type: 'coin', mode: 'dive', root, u, v: 0.88, u0: u, vv: -(0.36 + Math.random() * 0.08), amp: 0.17 + Math.random() * 0.06,
        freq: 2.2 + Math.random() * 0.5, phase: Math.random() * TAU, hp: 2, maxHp: 2, radius: 0.46, t: 0, hitFlash: 0, dead: false,
        drop: Math.random() < 0.16 ? 'charge' : null,
      };
    } else {
      const from = ev.from || (Math.random() < 0.5 ? -1 : 1);
      const v0 = ev.v0 !== undefined ? ev.v0 : -0.46 + Math.random() * 0.08;
      e = {
        type: 'coin', mode: 'sweep', root, u: -from * 1.14, v: v0, v0, vu: from * (0.6 + Math.random() * 0.14), drop: 0.025 + Math.random() * 0.025,
        amp: 0.13 + Math.random() * 0.06, freq: 2.5 + Math.random() * 0.8, phase: Math.random() * TAU, hp: 2, maxHp: 2, radius: 0.46, t: 0,
        hitFlash: 0, dead: false, drop: Math.random() < 0.18 ? 'charge' : null,
      };
    }
    root.position.set(e.u * this.W, e.v * this.H, 0);
    this.enemies.push(e);
  }

  _spawnPickup(type, u, v) {
    const mesh = new THREE.Sprite(this.pickupMats[type]);
    mesh.scale.setScalar(0.74 * this.artScale);
    mesh.position.set(clamp(u, -0.82, 0.82) * this.W, clamp(v, -0.7, 0.7) * this.H, 0.5);
    mesh.renderOrder = 25;
    this.scene.add(mesh);
    this.pickups.push({ type, mesh, u: clamp(u, -0.82, 0.82), v: clamp(v, -0.7, 0.7), vy: -0.17 - Math.random() * 0.05, t: 0 });
  }

  _startBoss(rematch = false) {
    this.inBoss = true;
    this.waveIndex = 4;
    this.waveTime = 0;
    this.queue = [];
    this.gapT = 0;
    this.waveCleared = true;
    this._clearEBullets(true);
    const held = this._buildHeldMoon();
    const root = buildBoss(held);
    root.scale.setScalar(this.artScale);
    this.scene.add(root);
    root.position.set(0, 1.12 * this.H, 0);
    this.boss = {
      type: 'boss', root, heldMoon: held, u: 0, v: 1.12, hp: BOSS_HP, maxHp: BOSS_HP, phase: 1, t: 0, enterT: 0, entering: true,
      hitFlash: 0, attackT: 1.8, ringT: rematch ? 2.2 : 2.6, beamT: 3.8, beam: null, dead: false, deathT: 0, baseRadius: 1.02,
      lineCooldown: 0,
    };
    if (rematch) {
      this.player.hearts = MAX_HEARTS;
      this.game.hud.setHearts(MAX_HEARTS, MAX_HEARTS);
      this.charge = Math.max(this.charge, 45);
    }
    this.game.showBanner('FINAL WAVE', 'THE REPO-MATIC 9000', rematch ? 'Round two. This time it remembered its paperwork.' : 'It has your Moon and zero remorse.', 2.1, 'danger');
    this.game.audio.sfx('phase');
    this.game.comms(rematch ? 'Back for the rematch! I’ve warmed up the Hallelujah. Aim for the glowing eye and dodge the shiny things.' : BOSS_LINES.intro, rematch ? 'cheryl' : 'repro', 4.2);
    this.boss.voiceDelay = 4.6;
    this.boss.lineT = undefined;
    if (this.bossBar) this.bossBar.classList.remove('hidden');
  }

  _getEBullet() {
    let b = this.ebullets.find((x) => !x.active);
    if (!b) {
      const mesh = new THREE.Sprite(this.ebMats.pink);
      mesh.renderOrder = 30;
      this.scene.add(mesh);
      b = { mesh, active: false };
      this.ebullets.push(b);
    }
    return b;
  }

  _spawnEBullet(u, v, vu, vv, type = 'pink', artR = 0.16) {
    const b = this._getEBullet();
    b.active = true;
    b.u = u;
    b.v = v;
    b.vu = vu;
    b.vv = vv;
    b.type = type;
    b.artR = artR;
    b.life = 0;
    b.mesh.material = this.ebMats[type] || this.ebMats.pink;
    b.mesh.visible = true;
    b.mesh.scale.setScalar(artR * 4.2 * this.artScale);
    b.mesh.position.set(u * this.W, v * this.H, 0.6);
    return b;
  }

  _getPBullet() {
    let b = this.pbullets.find((x) => !x.active);
    if (!b) {
      const mesh = new THREE.Mesh(this.pbGeo, this.pbMat);
      mesh.renderOrder = 20;
      this.scene.add(mesh);
      b = { mesh, active: false };
      this.pbullets.push(b);
    }
    return b;
  }

  _spawnPBullet(u, v) {
    const b = this._getPBullet();
    b.active = true;
    b.u = u;
    b.v = v;
    b.mesh.visible = true;
    b.mesh.scale.setScalar(this.artScale * 1.15);
    b.mesh.position.set(u * this.W, v * this.H, 0.25);
  }

  _firePlayer() {
    const du = (0.31 * this.artScale) / this.W;
    const dv = (0.48 * this.artScale) / this.H;
    this._spawnPBullet(this.player.u - du, this.player.v + dv);
    this._spawnPBullet(this.player.u + du, this.player.v + dv);
    this.game.audio.sfx('shoot');
  }

  _fireAimed(fromU, fromV, speed, count = 3, spreadDeg = 24, type = 'pink', artR = 0.16) {
    const base = Math.atan2(this.player.v - fromV, this.player.u - fromU);
    const spread = (spreadDeg * Math.PI) / 180;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
      const a = base + off;
      this._spawnEBullet(fromU, fromV, Math.cos(a) * speed, Math.sin(a) * speed, type, artR);
    }
    this.game.audio.sfx('enemyShoot');
  }

  _fireRing(u, v, count, speed, type = 'orange', start = 0, artR = 0.18) {
    for (let i = 0; i < count; i++) {
      const a = start + (i / count) * TAU;
      this._spawnEBullet(u, v, Math.cos(a) * speed, Math.sin(a) * speed, type, artR);
    }
    this.game.audio.sfx('enemyShoot');
  }

  _clearEBullets(toSparkles = false) {
    let n = 0;
    for (const b of this.ebullets) {
      if (!b.active) continue;
      if (toSparkles && n < 70) {
        this.particles.burst(b.u * this.W, b.v * this.H, 0.4, { count: 2, colors: [0xfff4dc, 0xffd23f, 0x9fe8ff], speed: 2.4, size: 0.16, life: 0.42, drag: 2.2 });
        n++;
      }
      b.active = false;
      b.mesh.visible = false;
    }
  }

  _damageEnemy(e, dmg, silentParticles = false) {
    if (!e || e.dead) return;
    e.hp -= dmg;
    e.hitFlash = 0.085;
    if (e.hp <= 0) {
      this._killEnemy(e);
      return;
    }
    if (!silentParticles) {
      this.particles.burst(e.u * this.W, e.v * this.H, 0.25, { count: 3, colors: [0xfff4dc, 0xff8fd4, 0xffd23f], speed: 3.2, size: 0.16, life: 0.26, drag: 2.4 });
    }
  }

  _killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    if (e.root) this.scene.remove(e.root);
    this.kills += 1;
    const gain = e.type === 'heavy' ? 18 : e.type === 'coin' ? 7 : 9;
    this.charge = Math.min(100, this.charge + gain);
    const wx = e.u * this.W;
    const wy = e.v * this.H;
    const colors = e.type === 'heavy' ? [0xff8a3d, 0xffd23f, 0x8a5cff, 0xfff4dc] : e.type === 'coin' ? [0xffb01e, 0xff5d3d, 0xfff4dc] : [0xff63c7, 0x9a5cff, 0xffd23f, 0xfff4dc];
    this.particles.burst(wx, wy, 0.2, { count: e.type === 'heavy' ? 52 : 18, colors, speed: e.type === 'heavy' ? 10 : 6.5, size: e.type === 'heavy' ? 0.42 : 0.27, sizeEnd: 0.03, life: e.type === 'heavy' ? 0.95 : 0.65, lifeVar: 0.4, drag: 1.5, gravity: 0 });
    if (e.type === 'heavy') {
      this.shake = Math.max(this.shake, 0.34);
      this.game.audio.sfx('explode');
    } else {
      this.game.audio.sfx('pop');
    }
    if (e.drop) this._spawnPickup(e.drop, e.u, e.v);
    if (e.drop2) this._spawnPickup(e.drop2, e.u + 0.12, e.v - 0.04);
    this._cleanupEnemies();
  }

  _cleanupEnemies() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) this.enemies.splice(i, 1);
    }
  }

  _hurtPlayer() {
    if (!this.canPlay() || this.player.invuln > 0) return;
    this.player.hearts = Math.max(0, this.player.hearts - 1);
    this.player.invuln = 1.75;
    this.shake = Math.max(this.shake, 0.62);
    this.game.audio.sfx('hit');
    this.game.hud.setHearts(this.player.hearts, MAX_HEARTS);
    const wx = this.player.u * this.W;
    const wy = this.player.v * this.H;
    this.particles.burst(wx, wy, 0.25, { count: 28, colors: [0xff5d5d, 0xffd23f, 0xfff4dc], speed: 8, size: 0.28, life: 0.65, drag: 1.8 });
    this.game.floatTextWorld('-1 CONFIDENCE', this._tmpV.set(wx, wy + 0.9 * this.artScale, 0), 'coral');
    // mercy: clear enemy shots very close to the player
    for (const b of this.ebullets) {
      if (!b.active) continue;
      const dx = (b.u - this.player.u) * this.W;
      const dy = (b.v - this.player.v) * this.H;
      if (dx * dx + dy * dy < (1.35 * this.artScale) ** 2) {
        b.active = false;
        b.mesh.visible = false;
        this.particles.emit({ x: b.u * this.W, y: b.v * this.H, z: 0.4, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2, color: 0xfff4dc, size: 0.18, life: 0.3, drag: 2 });
      }
    }
    if (this.player.hearts <= 0) this._fail();
  }

  _useHallelujah() {
    if (!this.canPlay() || this.charge < 100) return;
    this.charge = 0;
    this.chargeAnnounced = false;
    this.player.invuln = Math.max(this.player.invuln, 1.9);
    this.shake = Math.max(this.shake, 0.75);
    this.flashT = 0.55;
    this.holyT = 1.0;
    if (this.holyRing) {
      this.holyRing.position.set(this.player.u * this.W, this.player.v * this.H, 0.45);
      this.holyRing.visible = true;
      this.holyRing.scale.setScalar(0.3 * this.artScale);
    }
    this.game.audio.sfx('hallelujah');
    const wx = this.player.u * this.W;
    const wy = this.player.v * this.H;
    this.particles.burst(wx, wy, 0.3, { count: 60, colors: [0xffd23f, 0xfff4dc, 0x9fe8ff, 0xff8fd4], speed: 13, size: 0.4, sizeEnd: 0.03, life: 1.0, lifeVar: 0.4, drag: 1.3, vz: 1 });
    this._clearEBullets(true);
    for (const e of [...this.enemies]) this._damageEnemy(e, 14, true);
    this._cleanupEnemies();
    if (this.boss && !this.boss.dead) {
      this.boss.hp = Math.max(0, this.boss.hp - 18);
      this.boss.hitFlash = 0.25;
      this._bossCheckPhase();
    }
    this.game.floatTextWorld('HALLELUJAH!', this._tmpV.set(wx, Math.min(0.62 * this.H, wy + 2.6 * this.artScale), 0), 'yellow big');
    this._updateHud();
  }

  _fail() {
    if (this.state !== 'play') return;
    this.failedAtBoss = this.inBoss;
    this.onPause();
    this.game.failAct({
      kicker: 'CONFIDENCE DEPLETED',
      title: this.inBoss ? 'REPOSSESSED' : 'YOU’VE BEEN REPOSSESSED',
      text: this.inBoss
        ? 'The Repo-Matic 9000 has repossessed your moped, your halo, and your sense of purpose. It left a courtesy mint and a pamphlet on bankruptcy.'
        : 'The repo team kindly repossessed your moped, your halo, and your dignity. They were very polite about it. That almost makes it worse.',
      retryLabel: this.inBoss ? 'REMATCH THE REPO-MATIC' : 'RELAUNCH THE HOLY ROLLER',
      stats: [
        { label: this.inBoss ? 'STAGE' : 'WAVE', value: this.inBoss ? 'FINAL BOSS' : `${Math.min(4, this.waveIndex + 1)} / 4` },
        { label: 'REPO’D', value: this.kills },
        { label: 'HALLELUJAH', value: `${Math.floor(this.charge)}%` },
      ],
    });
  }

  _startBossBeam() {
    const b = this.boss;
    if (!b || b.beam) return;
    const halfU = 0.062;
    const widthW = halfU * 2 * this.W;
    const bottomV = -1.06;
    const topV = b.v + 0.28;
    const heightW = (topV - bottomV) * this.H;
    const cy = ((topV + bottomV) / 2) * this.H;
    const beamU = clamp(this.player.u, -0.8, 0.8);
    const group = new THREE.Group();
    const planeMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const geo = new THREE.PlaneGeometry(1, 1);
    const plane = new THREE.Mesh(geo, planeMat);
    plane.scale.set(widthW * 2.0, heightW, 1);
    plane.position.set(beamU * this.W, cy, 0.42);
    const core = new THREE.Mesh(geo, coreMat);
    core.scale.set(widthW, heightW, 1);
    core.position.set(beamU * this.W, cy, 0.46);
    core.visible = false;
    group.add(plane, core);
    this.scene.add(group);
    b.beam = { u: beamU, t: 0, tele: 1.05, fire: 0.34, phase: 'tele', hit: false, group, plane, core, widthW, heightW, halfU };
    this.game.audio.sfx('warn');
  }

  _clearBossBeam() {
    const b = this.boss;
    if (!b || !b.beam) return;
    this.scene.remove(b.beam.group);
    b.beam.plane.geometry.dispose();
    b.beam.plane.material.dispose();
    b.beam.core.material.dispose();
    b.beam = null;
  }

  _updateBossBeam(dt, t) {
    const b = this.boss;
    const bm = b.beam;
    if (!bm) return;
    bm.t += dt;
    if (bm.phase === 'tele') {
      const pulse = 0.12 + 0.24 * Math.abs(Math.sin(bm.t * 15));
      bm.plane.material.opacity = pulse;
      bm.plane.material.color.setHex(0xffd23f);
      bm.core.visible = false;
      if (bm.t >= bm.tele) {
        bm.phase = 'fire';
        bm.t = 0;
        bm.plane.material.color.setHex(0xff3b55);
        bm.core.visible = true;
        this.game.audio.sfx('laser');
        this.shake = Math.max(this.shake, 0.5);
        const px = bm.u * this.W;
        for (let i = 0; i < 16; i++) {
          this.particles.emit({ x: px + (Math.random() - 0.5) * bm.widthW, y: bm.plane.position.y + (Math.random() - 0.5) * bm.heightW, z: 0.6, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 4, color: pick([0xff3b55, 0xffd23f, 0xfff4dc]), size: 0.32, life: 0.45, drag: 1.6 });
        }
      }
    } else {
      const k = clamp(1 - bm.t / bm.fire, 0, 1);
      bm.plane.material.opacity = 0.4 + 0.3 * k;
      bm.core.material.opacity = 0.55 + 0.4 * k;
      bm.core.scale.x = bm.widthW * (0.65 + 0.45 * k);
      if (!bm.hit) {
        const dx = Math.abs(this.player.u - bm.u) * this.W;
        if (dx < bm.halfU * this.W + this.player.hitR * this.artScale * 0.7) {
          bm.hit = true;
          this._hurtPlayer();
        }
      }
      if (bm.t >= bm.fire) {
        this._clearBossBeam();
        if (this.boss) this.boss.beamT = 5.1;
      }
    }
  }

  _bossCheckPhase() {
    const b = this.boss;
    if (!b) return;
    if (b.hp <= 0) {
      this._startBossDeath();
      return;
    }
    const ratio = b.hp / b.maxHp;
    const np = ratio > 0.7 ? 1 : ratio > 0.35 ? 2 : 3;
    if (np > b.phase) {
      b.phase = np;
      b.attackT = 1.35;
      b.ringT = 1.5;
      b.beamT = np === 3 ? 2.4 : 99;
      this._bossAttackCount = 0;
      this._bossRingCount = 0;
      this._clearBossBeam();
      this._clearEBullets(true);
      this.game.audio.sfx('phase');
      this.shake = Math.max(this.shake, 0.55);
      this._spawnPickup('charge', b.u - 0.16, 0.6);
      this._spawnPickup('heart', b.u + 0.16, 0.6);
      this.game.floatTextWorld(np === 2 ? 'PHASE 2' : 'FINAL PHASE', this._tmpV.set(0, 0.3 * this.H, 0), np === 3 ? 'coral big' : 'yellow big');
      this.game.comms(np === 2 ? BOSS_LINES.p2 : BOSS_LINES.p3, 'repro', 3.6);
    }
  }

  _startBossDeath() {
    const b = this.boss;
    if (!b || b.dead) return;
    b.dead = true;
    b.deathT = 0;
    this.kills += 1;
    this.state = 'bossDying';
    this.bossDyingT = 0;
    this.deathBurstT = 0;
    this.deathMoonShown = false;
    this._clearEBullets(true);
    this._clearBossBeam();
    this.game.audio.sfx('bigExplode');
    this.shake = 1.0;
    this.onPause();
    if (this.bossBar) this.bossBar.classList.add('hidden');
    this.game.hud.hide();
    this.game.clearComms();
    this.game.clearBanner();
    for (const e of [...this.enemies]) {
      if (!e.dead) this._killEnemy(e);
    }
    this._cleanupEnemies();
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.pickups = [];
  }

  _updateBossDeath(dt, t) {
    const b = this.boss;
    this.bossDyingT += dt;
    if (b) {
      b.deathT += dt;
      b.root.visible = b.deathT < 1.55;
      if (b.root.visible) {
        b.root.position.set(b.u * this.W + Math.sin(b.deathT * 42) * 0.1 * this.artScale, b.v * this.H + b.deathT * 0.42 * this.H, 0);
        b.root.rotation.z = Math.sin(b.deathT * 24) * 0.1;
        b.root.rotation.x += dt * 0.7;
        b.root.scale.setScalar(this.artScale * (1 + b.deathT * 0.045));
      }
      this.deathBurstT -= dt;
      if (this.deathBurstT <= 0 && b.deathT < 1.5) {
        this.deathBurstT = 0.15;
        const ox = (Math.random() - 0.5) * 1.8 * this.artScale;
        const oy = (Math.random() - 0.5) * 1.4 * this.artScale;
        this.particles.burst(b.u * this.W + ox, b.v * this.H + oy, 0.25, { count: 18, colors: [0xffd23f, 0xff8a3d, 0xff3b55, 0xfff4dc], speed: 8, size: 0.38, sizeEnd: 0.03, life: 0.7, lifeVar: 0.4, drag: 1.4 });
        this.game.audio.sfx('explode');
        this.shake = Math.max(this.shake, 0.6);
      }
    }
    if (b && b.deathT >= 0.95 && !this.deathMoonShown) {
      this.deathMoonShown = true;
      this.freeMoon.visible = true;
      this.freeMoon.position.set(0, 0.26 * this.H, 0.7);
      this.freeMoon.scale.setScalar(1.55 * this.artScale);
      this.moonBaseY = this.freeMoon.position.y;
      this.particles.burst(0, this.moonBaseY, 1.0, { count: 50, colors: [0xbfe6ff, 0xfff4dc, 0xffd23f, 0x8fd8ff], speed: 9, size: 0.4, sizeEnd: 0.03, life: 1.1, lifeVar: 0.4, drag: 1.2 });
      this.game.audio.sfx('ring');
    }
    if (this.freeMoon.visible) {
      this.freeMoon.rotation.y += dt * 0.5;
      this.freeMoon.position.y = this.moonBaseY + Math.sin(t * 1.5) * 0.06 * this.artScale;
      if (Math.random() < dt * 16) {
        const a = Math.random() * TAU;
        this.particles.emit({ x: Math.cos(a) * 1.1 * this.artScale, y: this.freeMoon.position.y + Math.sin(a) * 1.1 * this.artScale, z: 1.2, vx: (Math.random() - 0.5) * 1.2, vy: 0.5 + Math.random(), color: pick([0xbfe6ff, 0xfff4dc, 0xffd23f]), size: 0.28, life: 0.8, drag: 0.8 });
      }
    }
    if (this.bossDyingT >= 2.55 && !this.finished) {
      this.finished = true;
      this.state = 'done';
      this.game.completeAct({ drones: this.kills });
    }
  }

  _updateBoss(dt, t) {
    const b = this.boss;
    if (!b || b.dead) return;
    b.t += dt;
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    const u = b.root.userData;
    if (b.entering) {
      b.enterT += dt;
      const k = smooth(clamp(b.enterT / 1.15, 0, 1));
      b.v = lerp(1.12, 0.5, k);
      b.u = 0;
      if (k >= 1) {
        b.entering = false;
        b.t = 0;
        b.attackT = 1.2;
        b.ringT = b.phase >= 2 ? 1.8 : 2.8;
      }
    } else {
      const amp = b.phase === 1 ? 0.29 : b.phase === 2 ? 0.39 : 0.33;
      const sp = b.phase === 1 ? 0.82 : b.phase === 2 ? 1.2 : 1.5;
      b.u = amp * Math.sin(b.t * sp + (b.phase === 2 ? 0.7 : 0)) + (b.phase === 3 ? 0.055 * Math.sin(b.t * 3.7) : 0);
      b.v = 0.5 + 0.022 * Math.sin(b.t * 1.35);
    }
    b.root.position.set(b.u * this.W, b.v * this.H, 0);
    b.root.scale.setScalar(this.artScale * (1 + (b.hitFlash > 0 ? 0.028 : 0)));
    b.root.rotation.z = Math.sin(b.t * 1.1) * 0.022 + (b.phase === 3 ? Math.sin(b.t * 8) * 0.008 : 0);
    const eyeCol = b.phase === 1 ? 0xff3b55 : b.phase === 2 ? 0xff8a2a : 0xff2038;
    u.eyeMat.emissive.setHex(eyeCol);
    u.eyeMat.color.setHex(eyeCol);
    u.eyeGlow.material.color.setHex(eyeCol);
    u.eyeGlow.material.opacity = 0.42 + Math.sin(b.t * 6) * 0.14;
    u.pupil.position.x = clamp((this.player.u - b.u) * 0.25, -0.14, 0.14);
    u.moon.rotation.y += dt * 0.6;
    u.moon.position.y = 1.58 + Math.sin(b.t * 2.2) * 0.04;
    u.emitter.rotation.z += dt * 1.5;
    u.beam.material.opacity = 0.15 + Math.sin(b.t * 4.2) * 0.06;
    u.beam.rotation.y += dt * 1.1;
    u.bodyGlow.material.opacity = 0.07 + Math.sin(b.t * 2.5) * 0.02 + (b.phase === 3 ? 0.03 : 0);
    u.eyeGlow.scale.setScalar(1.1 + Math.sin(b.t * 6) * 0.1);

    if (b.lineT === undefined) b.lineT = b.voiceDelay !== undefined ? b.voiceDelay : -1;
    if (b.lineT > 0) {
      b.lineT -= dt;
      if (b.lineT <= 0) {
        b.lineT = -1;
        this.game.comms(BOSS_LINES.p1, 'repro', 3.6);
      }
    }

    if (b.entering) return;

    // beam update
    if (b.beam) this._updateBossBeam(dt, t);

    // aimed attacks
    b.attackT -= dt;
    if (b.attackT <= 0) {
      const fromV = b.v - (0.18 * this.artScale) / this.H;
      if (b.phase === 1) {
        const fan = this._bossAttackCount++ % 3 === 2;
        this._fireAimed(b.u, fromV, 0.44, fan ? 5 : 3, fan ? 30 : 24, 'pink', 0.16);
        b.attackT = fan ? 2.0 : 1.5;
      } else if (b.phase === 2) {
        this._fireAimed(b.u, fromV, 0.5, 5, 28, 'pink', 0.16);
        b.attackT = 1.9;
      } else {
        const fast = this._bossAttackCount++ % 2 === 0;
        this._fireAimed(b.u, fromV, fast ? 0.56 : 0.5, fast ? 5 : 3, fast ? 32 : 20, 'red', 0.17);
        b.attackT = fast ? 1.55 : 1.1;
      }
    }

    // rings
    if (b.phase >= 2) {
      b.ringT -= dt;
      if (b.ringT <= 0) {
        const cnt = b.phase === 2 ? 14 : 16;
        const start = Math.PI / 2 + (this._bossRingCount++ % 2) * (Math.PI / cnt);
        this._fireRing(b.u, b.v, cnt, b.phase === 2 ? 0.33 : 0.38, b.phase === 2 ? 'orange' : 'red', start, 0.18);
        b.ringT = b.phase === 2 ? 2.9 : 2.5;
      }
    }
    // giant beam in phase 3
    if (b.phase >= 3 && !b.beam) {
      b.beamT -= dt;
      if (b.beamT <= 0) this._startBossBeam();
    }
  }

  _updateHud() {
    const hud = this.game.hud;
    const boss = this.boss;
    let pct, val, waveText;
    if (boss) {
      const ratio = boss.dead ? 0 : boss.hp / boss.maxHp;
      pct = 80 + 20 * (1 - ratio);
      val = boss.dead ? 'CLEAR' : 'BOSS';
      waveText = 'BOSS';
      if (this.bossBar) {
        this.bossBar.classList.remove('hidden');
        this.bossFill.style.width = `${Math.max(0, ratio * 100)}%`;
        this.bossHpEl.textContent = `${Math.max(0, Math.ceil(ratio * 100))}%`;
        const pips = this.bossPips.children;
        for (let i = 0; i < pips.length; i++) {
          pips[i].className = i < boss.phase ? 'on' : '';
        }
      }
    } else {
      pct = ((this.waveIndex + (this.waveCleared ? 1 : 0.38)) / 5) * 100;
      val = `WAVE ${Math.min(4, this.waveIndex + 1)} / 5`;
      waveText = `${Math.min(4, this.waveIndex + 1)} / 5`;
    }
    hud.setMeter('progress', val, pct, false);
    hud.setMeter('charge', `${Math.floor(this.charge)}%`, this.charge, false);
    hud.setExtra('wave', `WAVE <b>${waveText}</b>`);
    hud.setExtra('kills', `REPO’D <b>${this.kills}</b>`);
    if (this.btnHalle) {
      const ready = this.charge >= 100;
      this.btnHalle.classList.toggle('ready', ready);
      this.btnHalle.classList.toggle('disabled', !ready);
    }
  }

  _applyCamera(shake = 0) {
    if (!this.camera) return;
    const sx = shake ? (Math.random() - 0.5) * shake * 0.55 : 0;
    const sy = shake ? (Math.random() - 0.5) * shake * 0.55 : 0;
    this.camera.position.set(sx, sy, this.camDist);
    this.camera.lookAt(sx * 0.3, sy * 0.3, 0);
  }

  _animatePlayer(dt, t) {
    const p = this.playerRoot;
    if (!p) return;
    const u = p.userData;
    const pl = this.player;
    if (this.state === 'play' || this.state === 'bossDying') {
      p.position.set(pl.u * this.W, pl.v * this.H, 0);
      p.rotation.z = -pl.lean * 0.5;
      p.rotation.x = pl.lean * 0.15;
      p.visible = this.state === 'bossDying' ? true : !(pl.invuln > 0 && Math.floor(t * 24) % 2 === 0);
    } else if (this.state === 'preview') {
      p.position.set(Math.sin(t * 0.75) * 0.22 * this.W, -0.36 * this.H + Math.sin(t * 1.7) * 0.02 * this.H, 0);
      p.rotation.z = Math.sin(t * 0.75) * -0.14;
      p.rotation.x = 0;
      p.visible = true;
      pl.u = p.position.x / this.W;
      pl.v = p.position.y / this.H;
    } else {
      if (this.state === 'done') {
        pl.u = damp(pl.u, -0.46, 1.4, dt);
        pl.v = damp(pl.v, -0.46, 1.4, dt);
        pl.lean = damp(pl.lean, 0, 4, dt);
      }
      p.position.set(pl.u * this.W, pl.v * this.H, 0);
      p.rotation.z = -pl.lean * 0.3;
      p.visible = true;
    }
    u.thr.scale.y = 0.8 + Math.sin(t * 36) * 0.18;
    u.core.scale.y = 0.8 + Math.sin(t * 42) * 0.2;
    u.thrGlow.material.opacity = 0.22 + Math.sin(t * 25) * 0.07;
    u.under.material.opacity = 0.07 + Math.sin(t * 3) * 0.025;
    u.halo.position.y = 0.39 + Math.sin(t * 2.3) * 0.02;
    u.halo.rotation.z = t * 0.85;
    u.haloGlow.material.opacity = 0.16 + Math.sin(t * 3.1) * 0.04;
  }

  _syncPlayerRoot(dt, t) {
    this._animatePlayer(dt, t);
  }

  _animateBackground(dt, t) {
    if (this._streaks) {
      const pos = this._streaks.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let z = pos.getZ(i) + dt * 30;
        if (z > 6) {
          z = -115 - Math.random() * 28;
          pos.setX(i, rand(-18, 18));
          pos.setY(i, rand(-13, 13));
        }
        pos.setZ(i, z);
      }
      pos.needsUpdate = true;
    }
    for (const m of this._debris) {
      const d = m.userData;
      d.z += d.speed * dt;
      if (d.z > 9) {
        d.z = -140 - Math.random() * 40;
        d.x = (Math.random() < 0.5 ? -1 : 1) * rand(8.5, 17);
        d.y = rand(-10, 10);
      }
      m.position.set(d.x, d.y, d.z);
      m.rotation.x += d.rot.x * dt;
      m.rotation.y += d.rot.y * dt;
      m.rotation.z += d.rot.z * dt;
    }
    for (const p of this._planets) {
      const d = p.def;
      p.g.position.z += d.speed * dt;
      if (p.g.position.z > 12) {
        p.g.position.z = -190 - Math.random() * 50;
        p.g.position.x = (Math.random() < 0.5 ? -1 : 1) * rand(16, 24);
        p.g.position.y = rand(-9, 9);
        p.g.rotation.set(rand(-0.3, 0.3), 0, 0);
        p.g.rotation.y += dt * 0.05;
      }
      p.g.rotation.y += dt * 0.045;
    }
    this.stars.rotation.z += dt * 0.0015;
  }

  _updateFx(dt, t) {
    if (this.flashT > 0) {
      this.flashT -= dt;
      const k = clamp(this.flashT / 0.55, 0, 1);
      this.flashSprite.material.opacity = k * 0.85;
      this.flashSprite.scale.setScalar((3 + (1 - k) * 16) * Math.max(1, this.artScale));
      if (this.flashT <= 0) this.flashSprite.material.opacity = 0;
    }
    if (this.holyRing) {
      if (this.holyT > 0) {
        this.holyT -= dt;
        const k = 1 - Math.max(0, this.holyT);
        this.holyRing.visible = true;
        this.holyRing.scale.setScalar((0.4 + ease.outCubic(k) * 7.5) * this.artScale);
        this.holyRing.material.opacity = Math.max(0, 1 - k) * 0.85;
        this.holyRing.rotation.z += dt * 1.6;
        if (this.holyT <= 0) this.holyRing.visible = false;
      } else if (this.holyRing.visible) {
        this.holyRing.visible = false;
      }
    }
    this.particles.update(dt);
  }

  _updateWaves(dt, t) {
    this.waveTime += dt;
    while (this.queue.length && this.queue[0].t <= this.waveTime) {
      this._spawnFromEvent(this.queue.shift());
    }
    if (!this.queue.length && this.enemies.length === 0) {
      if (!this.waveCleared) {
        this.waveCleared = true;
        this.gapT = 0;
        this._clearEBullets(true);
      }
      this.gapT += dt;
      if (this.gapT > 0.85) {
        this.gapT = 0;
        const next = this.waveIndex + 1;
        if (next >= 4) this._startBoss(false);
        else this._startWave(next);
      }
    }
  }

  _updatePickups(dt) {
    const pl = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.t += dt;
      pk.v += pk.vy * dt;
      pk.mesh.position.set(pk.u * this.W, pk.v * this.H, 0.5);
      const s = 0.74 * this.artScale * (1 + Math.sin(pk.t * 6) * 0.07);
      pk.mesh.scale.setScalar(s);
      const dx = (pk.u - pl.u) * this.W;
      const dy = (pk.v - pl.v) * this.H;
      if (dx * dx + dy * dy < (0.52 * this.artScale) ** 2) {
        if (pk.type === 'heart') {
          if (pl.hearts < MAX_HEARTS) {
            pl.hearts += 1;
            this.game.hud.setHearts(pl.hearts, MAX_HEARTS);
            this.game.audio.sfx('collect');
            this.game.floatTextWorld('+1 CONFIDENCE', this._tmpV.set(pk.mesh.position.x, pk.mesh.position.y + 0.5 * this.artScale, 0), 'mint');
          } else {
            this.charge = Math.min(100, this.charge + 16);
            this.game.audio.sfx('charge');
            this.game.floatTextWorld('+CHARGE', this._tmpV.set(pk.mesh.position.x, pk.mesh.position.y + 0.5 * this.artScale, 0), 'yellow');
          }
        } else {
          this.charge = Math.min(100, this.charge + 32);
          this.game.audio.sfx('charge');
          this.game.floatTextWorld('+CHARGE', this._tmpV.set(pk.mesh.position.x, pk.mesh.position.y + 0.5 * this.artScale, 0), 'yellow');
        }
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }
      if (pk.v < -1.06 || pk.t > 9) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  _updateEnemies(dt, t) {
    const pl = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.t += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.type === 'drone' || e.type === 'heavy') {
        if (e.entering) {
          const k = smooth(clamp(e.t / e.enterDur, 0, 1));
          e.u = lerp(e.su, e.tu, k);
          e.v = lerp(e.sv, e.tv, k);
          if (k >= 1) {
            e.entering = false;
            e.t = 0;
            e.fireT = e.type === 'heavy' ? 1.2 : 0.9 + Math.random() * 0.7;
          }
        } else {
          e.u = clamp(e.tu + Math.sin(e.t * e.swayFreq * 1.1 + e.phase) * e.swayAmp, -0.88, 0.88);
          e.v = e.tv + Math.sin(e.t * 1.3 * e.swayFreq + e.phase) * 0.025;
          if (this.state === 'play') {
            e.fireT -= dt;
            if (e.fireT <= 0) {
              e.fireT = e.fireRate;
              if (e.type === 'drone') this._fireAimed(e.u, e.v - (0.12 * this.artScale) / this.H, 0.44, 1, 0, 'pink', 0.15);
              else this._fireAimed(e.u, e.v - (0.16 * this.artScale) / this.H, 0.45, 3, 28, 'orange', 0.17);
            }
          }
        }
      } else if (e.type === 'coin') {
        if (e.mode === 'sweep') {
          e.u += e.vu * dt;
          e.v = e.v0 - e.drop * e.t + e.amp * Math.sin(e.freq * e.t + e.phase);
        } else {
          e.v += e.vv * dt;
          e.u = e.u0 + e.amp * Math.sin(e.freq * e.t + e.phase);
        }
      }
      // contact with player
      if (this.state === 'play' && pl.invuln <= 0) {
        const dx = (e.u - pl.u) * this.W;
        const dy = (e.v - pl.v) * this.H;
        const rr = (e.radius * 0.8 + pl.hitR) * this.artScale;
        if (dx * dx + dy * dy < rr * rr) {
          this._hurtPlayer();
          if (e.type === 'coin') this._killEnemy(e);
          if (this.state !== 'play') return;
        }
      }
      if (e.type === 'coin' && (e.u < -1.18 || e.u > 1.18 || e.v < -1.12 || e.v > 1.25)) {
        e.dead = true;
        this.scene.remove(e.root);
        continue;
      }
      if (e.root && !e.dead) {
        e.root.position.set(e.u * this.W, e.v * this.H, 0);
        e.root.scale.setScalar(this.artScale * (e.hitFlash > 0 ? 1.09 : 1));
        const u = e.root.userData;
        if (e.type === 'drone') {
          e.root.rotation.z = Math.sin(e.t * 2.2 + e.phase) * 0.08;
          e.root.rotation.y = Math.sin(e.t * 1.3 + e.phase) * 0.16;
          if (u.glow) u.glow.material.opacity = 0.24 + Math.sin(e.t * 5 + e.phase) * 0.08;
        } else if (e.type === 'coin') {
          u.spin.rotation.y += dt * 8.5;
          e.root.rotation.z = Math.sin(e.t * 3 + e.phase) * 0.14;
        } else if (e.type === 'heavy') {
          e.root.rotation.z = Math.sin(e.t * 1.1) * 0.035;
          if (u.coreGlow) u.coreGlow.material.opacity = 0.35 + Math.sin(e.t * 5) * 0.15;
          if (u.core) u.core.scale.setScalar(1 + Math.sin(e.t * 6) * 0.08);
        }
      }
    }
    this._cleanupEnemies();
  }

  _updateBullets(dt, t) {
    const pl = this.player;
    // player bullets
    for (const b of this.pbullets) {
      if (!b.active) continue;
      b.v += PLAYER_BULLET_SPEED * dt;
      if (b.v > 1.14) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      b.mesh.position.set(b.u * this.W, b.v * this.H, 0.25);
      const bx = b.u * this.W;
      const by = b.v * this.H;
      // vs boss
      if (this.boss && !this.boss.dead && !this.boss.entering) {
        const dx = bx - this.boss.u * this.W;
        const dy = by - this.boss.v * this.H;
        const rr = (this.boss.baseRadius + 0.05) * this.artScale;
        if (dx * dx + dy * dy < rr * rr) {
          b.active = false;
          b.mesh.visible = false;
          this.boss.hp = Math.max(0, this.boss.hp - 1);
          this.boss.hitFlash = 0.07;
          this.particles.burst(bx, by, 0.3, { count: 2, colors: [0xfff4dc, 0xffd23f, 0xff8fd4], speed: 3, size: 0.16, life: 0.24, drag: 2.4 });
          this._bossCheckPhase();
          if (this.state !== 'play') return;
          continue;
        }
      }
      // vs regular enemies
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = bx - e.u * this.W;
        const dy = by - e.v * this.H;
        const rr = (e.radius + 0.07) * this.artScale;
        if (dx * dx + dy * dy < rr * rr) {
          b.active = false;
          b.mesh.visible = false;
          this._damageEnemy(e, 1);
          break;
        }
      }
    }
    // enemy bullets
    for (const b of this.ebullets) {
      if (!b.active) continue;
      b.u += b.vu * dt;
      b.v += b.vv * dt;
      b.life += dt;
      if (b.u < -1.2 || b.u > 1.2 || b.v < -1.16 || b.v > 1.28 || b.life > 10) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      b.mesh.position.set(b.u * this.W, b.v * this.H, 0.6);
      if (this.state === 'play' && pl.invuln <= 0) {
        const dx = b.u * this.W - pl.u * this.W;
        const dy = b.v * this.H - pl.v * this.H;
        const rr = (b.artR * 0.72 + pl.hitR) * this.artScale;
        if (dx * dx + dy * dy < rr * rr) {
          b.active = false;
          b.mesh.visible = false;
          this._hurtPlayer();
          if (this.state !== 'play') return;
        }
      }
    }
  }

  update(dt, t) {
    if (this.state === 'bossDying') {
      this.shake = Math.max(0, this.shake - dt * 2.0);
      this._updateBossDeath(dt, t);
      this._animateBackground(dt, t);
      this._animatePlayer(dt, t);
      this._updateFx(dt, t);
      this._applyCamera(this.shake * 0.7);
      return;
    }
    if (this.state !== 'play') return;

    const pl = this.player;
    pl.invuln = Math.max(0, pl.invuln - dt);
    this.shake = Math.max(0, this.shake - dt * 2.3);

    // keyboard steering
    let kx = 0;
    let ky = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) ky += 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) ky -= 1;
    if (kx || ky) {
      pl.tu = clamp(pl.tu + kx * 1.45 * dt, -0.88, 0.88);
      pl.tv = clamp(pl.tv + ky * 1.25 * dt, -0.62, 0.25);
    }
    const prevU = pl.u;
    pl.u = damp(pl.u, pl.tu, 17, dt);
    pl.v = damp(pl.v, pl.tv, 17, dt);
    pl.lean = damp(pl.lean, clamp(((pl.u - prevU) / Math.max(dt, 0.001)) * 0.23, -0.8, 0.8), 11, dt);

    // auto-fire
    this.fireT -= dt;
    if (this.fireT <= 0) {
      this.fireT += PLAYER_FIRE_INTERVAL;
      this._firePlayer();
    }

    if (this.boss) this._updateBoss(dt, t);
    else this._updateWaves(dt, t);

    this._updateBullets(dt, t);
    if (this.state !== 'play') return;
    this._updateEnemies(dt, t);
    if (this.state !== 'play') return;
    this._updatePickups(dt);

    if (this.charge >= 100 && !this.chargeAnnounced) {
      this.chargeAnnounced = true;
      this.game.audio.sfx('charge');
      this.game.comms('HALLELUJAH is ready! Press SPACE or tap the button and let them experience a brief, non-denominational miracle.', 'cheryl', 3.4);
      if (this.btnHalle) {
        this.btnHalle.classList.remove('pop');
        void this.btnHalle.offsetWidth;
        this.btnHalle.classList.add('ready');
      }
    }

    this._animateBackground(dt, t);
    this._animatePlayer(dt, t);
    this._updateFx(dt, t);
    this._updateHud();
    this._applyCamera(this.shake);
  }

  updateAmbient(dt, t) {
    if (this.state === 'done' && this.pickups.length) {
      for (const pk of this.pickups) this.scene.remove(pk.mesh);
      this.pickups = [];
    }
    this._animateBackground(dt, t);
    if (this.state === 'preview' || this.state === 'done' || this.state === 'failed') {
      this._animatePlayer(dt, t);
    }
    if (this.freeMoon.visible) {
      this.freeMoon.rotation.y += dt * 0.45;
      this.freeMoon.position.y = (this.moonBaseY || 0.26 * this.H) + Math.sin(t * 1.4) * 0.05 * this.artScale;
      if (Math.random() < dt * 14) {
        const a = Math.random() * TAU;
        this.particles.emit({ x: Math.cos(a) * 1.2 * this.artScale, y: this.freeMoon.position.y + Math.sin(a) * 1.2 * this.artScale, z: 1.2, vx: (Math.random() - 0.5) * 0.9, vy: 0.4 + Math.random() * 0.8, color: pick([0xbfe6ff, 0xfff4dc, 0xffd23f]), size: 0.26, life: 0.9, drag: 0.8 });
      }
    }
    if (this.state === 'preview') {
      for (const b of this.ebullets) if (b.active) b.mesh.visible = false;
    }
    this._updateFx(dt, t);
    this._applyCamera(0);
  }

  debugClearWave() {
    if (this.state !== 'play') return;
    this.queue = [];
    for (const e of [...this.enemies]) if (!e.dead) this._killEnemy(e);
    this._cleanupEnemies();
    this._clearEBullets(false);
  }

  debugStartBoss() {
    if (this.state === 'preview') this.state = 'play';
    if (this.state !== 'play') return;
    for (const e of [...this.enemies]) {
      if (e.root) this.scene.remove(e.root);
      e.dead = true;
    }
    this._cleanupEnemies();
    this.queue = [];
    this.charge = Math.max(this.charge, 100);
    this._startBoss(true);
  }

  debugKillBoss() {
    if (!this.boss || this.boss.dead || this.state !== 'play') return;
    this.boss.hp = 0;
    this._bossCheckPhase();
  }

  dispose() {
    const c = this.game.dom.canvas;
    c.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.bossBar) this.bossBar.remove();
    this._clearEntities();
    if (this.particles) this.particles.dispose();
    if (this.scene) {
      this.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
  }
}

function wave1() {
  return [
    { t: 0.2, type: 'drone', u: -0.5, v: 0.42 },
    { t: 0.32, type: 'drone', u: -0.25, v: 0.5 },
    { t: 0.44, type: 'drone', u: 0.0, v: 0.56 },
    { t: 0.56, type: 'drone', u: 0.25, v: 0.5 },
    { t: 0.68, type: 'drone', u: 0.5, v: 0.42 },
    { t: 2.8, type: 'drone', u: -0.42, v: 0.44 },
    { t: 2.92, type: 'drone', u: -0.14, v: 0.52 },
    { t: 3.04, type: 'drone', u: 0.14, v: 0.52 },
    { t: 3.16, type: 'drone', u: 0.42, v: 0.44 },
  ];
}
function wave2() {
  return [
    { t: 0.2, type: 'drone', u: -0.48, v: 0.44 },
    { t: 0.32, type: 'drone', u: -0.16, v: 0.52 },
    { t: 0.44, type: 'drone', u: 0.16, v: 0.52 },
    { t: 0.56, type: 'drone', u: 0.48, v: 0.44 },
    { t: 1.7, type: 'sweep', from: -1, v0: -0.45, amp: 0.14 },
    { t: 2.05, type: 'sweep', from: 1, v0: -0.44, amp: 0.14 },
    { t: 2.9, type: 'drone', u: -0.34, v: 0.44 },
    { t: 3.02, type: 'drone', u: 0.0, v: 0.54 },
    { t: 3.14, type: 'drone', u: 0.34, v: 0.44 },
    { t: 4.2, type: 'dive', u: -0.36 },
    { t: 4.5, type: 'dive', u: 0.0 },
    { t: 4.8, type: 'dive', u: 0.36 },
  ];
}
function wave3() {
  return [
    { t: 0.2, type: 'heavy', u: -0.36 },
    { t: 0.8, type: 'heavy', u: 0.36 },
    { t: 2.2, type: 'drone', u: -0.5, v: 0.42 },
    { t: 2.32, type: 'drone', u: -0.2, v: 0.52 },
    { t: 2.44, type: 'drone', u: 0.2, v: 0.52 },
    { t: 2.56, type: 'drone', u: 0.5, v: 0.42 },
    { t: 4.0, type: 'sweep', from: -1, v0: -0.46, amp: 0.15 },
    { t: 4.35, type: 'sweep', from: 1, v0: -0.45, amp: 0.15 },
    { t: 5.3, type: 'dive', u: -0.3 },
    { t: 5.65, type: 'dive', u: 0.3 },
  ];
}
function wave4() {
  return [
    { t: 0.2, type: 'drone', u: -0.6, v: 0.42 },
    { t: 0.3, type: 'drone', u: -0.36, v: 0.5 },
    { t: 0.4, type: 'drone', u: -0.12, v: 0.56 },
    { t: 0.5, type: 'drone', u: 0.12, v: 0.56 },
    { t: 0.6, type: 'drone', u: 0.36, v: 0.5 },
    { t: 0.7, type: 'drone', u: 0.6, v: 0.42 },
    { t: 1.9, type: 'sweep', from: -1, v0: -0.44, amp: 0.16 },
    { t: 2.2, type: 'sweep', from: 1, v0: -0.5, amp: 0.16 },
    { t: 2.55, type: 'sweep', from: -1, v0: -0.4, amp: 0.15 },
    { t: 3.3, type: 'heavy', u: 0.0 },
    { t: 4.2, type: 'dive', u: -0.45 },
    { t: 4.5, type: 'dive', u: 0.45 },
    { t: 4.85, type: 'drone', u: -0.4, v: 0.46, side: -1 },
    { t: 4.97, type: 'drone', u: 0.4, v: 0.46, side: 1 },
    { t: 5.9, type: 'sweep', from: 1, v0: -0.45, amp: 0.16 },
    { t: 6.25, type: 'sweep', from: -1, v0: -0.46, amp: 0.16 },
  ];
}
const WAVE_BUILDERS = [wave1, wave2, wave3, wave4];

function smooth(t) {
  return t * t * (3 - 2 * t);
}
