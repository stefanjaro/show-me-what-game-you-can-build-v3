import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  Particles, addSkyDome, addLights, makeNebula, makeStarfield, makeStylizedPlanet, makeGlowSprite,
} from './fx.js';
import {
  clamp, lerp, damp, rand, pick, TAU, ease, glowTexture, screenToZPlane, ndcToZPlane, icon,
} from './utils.js';

const PLAYER_Z = 4.2;
const BOSS_Z = -8.0;
const CAM_Y = 4.9;
const CAM_Z = 17.4;
const LOOK_Y = 2.05;
const LOOK_Z = -2.0;
const BOSS_Y_ART = 2.58;
const BOSS_MAX_HP = 24;
const MAX_HEARTS = 5;
const HALO_REL = 0.17;
const HALO_BLOCK_FACTOR = 0.9;
const PERFECT_HALF_U = 0.055;
const TAPE_HALF_U = 0.086;
const BODY_HALF_U = 0.072;

const BOSS_LINES = {
  p1: 'Let’s begin with your goals, Gary. You have none. That is not a goal.',
  p2: 'Your communication style is beige. Your strategic vision is also beige. I’m seeing a theme.',
  p3: 'I’m going to be honest with you, Gary. I’m going to be honest AT you.',
};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15, ...opts });
}
function emat(color, intensity = 1.6, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.1, ...opts });
}

function makeFloorTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, size / 2);
  bg.addColorStop(0, '#1c1250');
  bg.addColorStop(0.5, '#110b34');
  bg.addColorStop(1, '#08051c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 36; i++) {
    ctx.rotate(TAU / 36);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(126,150,255,0.16)' : 'rgba(126,150,255,0.07)';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(498, 0);
    ctx.stroke();
  }
  ctx.restore();
  const ring = (r, w, col, blur = 12) => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.shadowColor = col;
    ctx.shadowBlur = blur;
    ctx.beginPath();
    ctx.arc(cx, cy, r * size, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };
  ring(0.13, 5, 'rgba(255,210,63,0.55)');
  ring(0.2, 3, 'rgba(84,230,255,0.35)');
  ring(0.28, 6, 'rgba(255,99,199,0.35)');
  ring(0.36, 3, 'rgba(84,230,255,0.3)');
  ring(0.43, 7, 'rgba(255,210,63,0.4)');
  ring(0.485, 10, 'rgba(123,75,255,0.65)', 22);
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    ctx.rotate(TAU / 48);
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,210,63,0.65)' : 'rgba(255,244,220,0.22)';
    ctx.lineWidth = i % 4 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(0.392 * size, 0);
    ctx.lineTo(i % 4 === 0 ? 0.43 * size : 0.412 * size, 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(255,210,63,0.7)';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#ffd23f';
  ctx.shadowBlur = 16;
  ctx.strokeRect(-0.09 * size, -0.09 * size, 0.18 * size, 0.18 * size);
  ctx.strokeStyle = 'rgba(84,230,255,0.55)';
  ctx.strokeRect(-0.055 * size, -0.055 * size, 0.11 * size, 0.11 * size);
  ctx.restore();
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * TAU;
    const r = (0.15 + Math.random() * 0.33) * size;
    ctx.fillStyle = `rgba(255,244,220,${0.15 + Math.random() * 0.4})`;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1 + Math.random() * 2.2, 0, TAU);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeTextPlate(text, sub, color = '#ffd23f') {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 640, 144);
  ctx.fillStyle = 'rgba(16,11,43,0.72)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 624, 128, 22);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(8, 8, 624, 128, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = '400 62px "Bowlby One", Impact, sans-serif';
  ctx.fillText(text, 320, 58);
  ctx.fillStyle = '#fff4dc';
  ctx.font = '800 24px Outfit, sans-serif';
  ctx.fillText(sub, 320, 108);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeChartTexture() {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 240;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a1430';
  ctx.fillRect(0, 0, 360, 240);
  ctx.strokeStyle = 'rgba(84,230,255,0.25)';
  ctx.lineWidth = 2;
  for (let x = 40; x < 350; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 205);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(36, 205);
  ctx.lineTo(340, 205);
  ctx.stroke();
  const bars = [178, 150, 120, 86, 52, 24];
  bars.forEach((h, i) => {
    ctx.fillStyle = i === bars.length - 1 ? '#ff3b55' : i > 2 ? '#ff8a3d' : '#54e6ff';
    ctx.fillRect(52 + i * 46, 205 - h, 28, h);
  });
  ctx.fillStyle = '#ffd23f';
  ctx.font = '800 20px Outfit, sans-serif';
  ctx.fillText('GARY: PERFORMANCE', 46, 34);
  ctx.fillStyle = '#ff7d8a';
  ctx.font = '700 14px Outfit, sans-serif';
  ctx.fillText('▼ synergy', 262, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildGaryDefender() {
  const g = new THREE.Group();
  const suit = mat(0x24356f, { roughness: 0.72 });
  const suitDark = mat(0x1a2650, { roughness: 0.75 });
  const skin = mat(0xf4c79d, { roughness: 0.75 });
  const hair = mat(0x6d3d29, { roughness: 0.85 });
  const cream = mat(0xfff4dc, { roughness: 0.7 });
  const gold = emat(0xffd23f, 1.4, { roughness: 0.35, metalness: 0.35 });

  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.48, 4, 8), suitDark);
    leg.position.set(sx * 0.17, 0.48, 0);
    g.add(leg);
    const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.15, 0.44, 2, 0.06), mat(0x15102e, { roughness: 0.5 }));
    shoe.position.set(sx * 0.17, 0.085, -0.06);
    g.add(shoe);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.48, 5, 12), suit);
  torso.position.set(0, 1.05, 0);
  g.add(torso);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 8, 18), cream);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.4, 0);
  g.add(collar);
  for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), suit);
    sh.position.set(sx * 0.31, 1.25, 0.02);
    g.add(sh);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.36, 4, 8), suit);
    arm.position.set(sx * 0.42, 1.13, -0.16);
    arm.rotation.x = 1.1;
    arm.rotation.z = sx * -0.35;
    g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin);
    hand.position.set(sx * 0.52, 1.04, -0.34);
    g.add(hand);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skin);
    ear.position.set(sx * 0.245, 1.66, 0.02);
    g.add(ear);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.15, 10), skin);
  neck.position.set(0, 1.42, 0);
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.245, 20, 16), skin);
  head.position.set(0, 1.68, 0.0);
  g.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.262, 20, 12, 0, TAU, 0, Math.PI * 0.64), hair);
  hairCap.position.set(0, 1.7, 0.03);
  hairCap.rotation.x = -0.42;
  g.add(hairCap);
  const curl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), hair);
  curl.position.set(0.04, 1.87, -0.04);
  g.add(curl);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 24), gold);
  halo.position.set(0, 2.06, 0);
  halo.rotation.x = Math.PI / 2 - 0.14;
  g.add(halo);
  const haloGlow = makeGlowSprite(0xffd23f, 0.7, 0.22);
  haloGlow.position.set(0, 2.06, 0);
  g.add(haloGlow);
  g.userData = { halo, haloGlow, head, torso };
  return g;
}

function buildHaloShield() {
  const g = new THREE.Group();
  const ringMat = emat(0xffd23f, 0.8, { roughness: 0.3, metalness: 0.45 });
  const cyanMat = emat(0x54e6ff, 0.85, { roughness: 0.3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.085, 12, 48), ringMat);
  g.add(ring);
  const outer = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.03, 8, 48), cyanMat);
  g.add(outer);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.028, 8, 40), cyanMat);
  g.add(innerRing);
  const discMat = new THREE.MeshBasicMaterial({ color: 0x6fe6ff, transparent: true, opacity: 0.028, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.94, 40), discMat);
  disc.position.z = -0.03;
  g.add(disc);
  const glow = makeGlowSprite(0x54e6ff, 1.25, 0.035);
  glow.position.z = -0.2;
  g.add(glow);
  const nodes = new THREE.Group();
  const nodeGeo = new THREE.OctahedronGeometry(0.1, 0);
  const nodeMat = emat(0xfff4dc, 1.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const nd = new THREE.Mesh(nodeGeo, nodeMat);
    nd.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.06);
    nd.rotation.z = a;
    nodes.add(nd);
  }
  g.add(nodes);
  g.userData = { ringMat, cyanMat, disc, discMat, glow, nodes, ring, outer, innerRing };
  return g;
}

function buildDesk() {
  const g = new THREE.Group();
  const wood = mat(0x3a2566, { roughness: 0.48, metalness: 0.25 });
  const woodDark = mat(0x27164c, { roughness: 0.55, metalness: 0.2 });
  const gold = emat(0xffd23f, 0.7, { roughness: 0.35, metalness: 0.45 });
  const cream = mat(0xfff4dc, { roughness: 0.7 });
  const coral = mat(0xff5d7a, { roughness: 0.45 });
  const dark = mat(0x171031, { roughness: 0.55, metalness: 0.3 });

  const top = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.17, 1.16, 3, 0.065), wood);
  top.position.set(0, 2.2, 0);
  g.add(top);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(3.64, 0.055, 1.2, 2, 0.028), gold);
  trim.position.set(0, 2.095, 0);
  g.add(trim);
  for (const sx of [-1, 1]) {
    const cab = new THREE.Mesh(new RoundedBoxGeometry(0.56, 2.02, 1.02, 3, 0.08), woodDark);
    cab.position.set(sx * 1.46, 1.05, 0);
    g.add(cab);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8), gold);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(sx * 1.46, 1.52, 0.53);
    g.add(handle);
  }
  const front = new THREE.Mesh(new RoundedBoxGeometry(2.34, 1.42, 0.16, 3, 0.08), wood);
  front.position.set(0, 1.24, 0.47);
  g.add(front);
  const frontTrim = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.06, 0.06, 2, 0.025), gold);
  frontTrim.position.set(0, 1.94, 0.56);
  g.add(frontTrim);
  const nameplate = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.44), new THREE.MeshBasicMaterial({ map: makeTextPlate('DEBORAH', 'CHIEF EXECUTIVE GOD', '#ffd23f'), transparent: true, depthWrite: false, fog: false }));
  nameplate.position.set(0, 1.36, 0.565);
  g.add(nameplate);
  // monitor
  const stand = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.16, 0.2, 2, 0.04), dark);
  stand.position.set(1.12, 2.28, -0.18);
  g.add(stand);
  const monitor = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.64, 0.07, 3, 0.04), dark);
  monitor.position.set(1.12, 2.68, -0.18);
  monitor.rotation.y = -0.22;
  g.add(monitor);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.53), new THREE.MeshBasicMaterial({ map: makeChartTexture(), fog: false }));
  screen.position.set(1.1, 2.68, -0.135);
  screen.rotation.y = -0.22;
  g.add(screen);
  // paper stacks
  for (let i = 0; i < 3; i++) {
    const paper = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.035, 0.36, 2, 0.015), cream);
    paper.position.set(-1.05 + i * 0.03, 2.3 + i * 0.04, 0.17 - i * 0.02);
    paper.rotation.y = 0.2 + i * 0.15;
    g.add(paper);
  }
  // coffee mug
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.19, 14), coral);
  mug.position.set(-0.35, 2.39, 0.28);
  g.add(mug);
  const handleMug = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 6, 14), coral);
  handleMug.position.set(-0.23, 2.39, 0.28);
  g.add(handleMug);
  // gavel
  const gavelHead = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 10), woodDark);
  gavelHead.rotation.z = Math.PI / 2;
  gavelHead.position.set(1.52, 2.33, 0.28);
  g.add(gavelHead);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 10), gold);
  band.rotation.z = Math.PI / 2;
  band.position.set(1.52, 2.33, 0.28);
  g.add(band);
  const gavelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 8), woodDark);
  gavelHandle.rotation.z = Math.PI / 2 - 0.3;
  gavelHandle.position.set(1.85, 2.36, 0.28);
  g.add(gavelHandle);
  return g;
}

function buildDeborah() {
  const g = new THREE.Group();
  const suit = mat(0x2b164e, { roughness: 0.5, metalness: 0.28 });
  const suitLight = mat(0x3d226c, { roughness: 0.5, metalness: 0.25 });
  const blouse = mat(0xff4f9e, { roughness: 0.55, metalness: 0.1, emissive: 0x6b1545, emissiveIntensity: 0.35 });
  const skin = mat(0xf3d7e6, { roughness: 0.72 });
  const hair = mat(0xe6e0ff, { roughness: 0.55, metalness: 0.18, emissive: 0x4b46a0, emissiveIntensity: 0.2 });
  const hairLight = mat(0xf5f2ff, { roughness: 0.5, metalness: 0.15, emissive: 0x5b56b8, emissiveIntensity: 0.2 });
  const gold = emat(0xffd23f, 0.95, { roughness: 0.32, metalness: 0.45 });
  const frameMat = emat(0xff3b55, 1.15, { roughness: 0.28, metalness: 0.25 });
  const lensMat = mat(0x1c0e30, { roughness: 0.2, metalness: 0.4 });
  const pupilMat = emat(0xff6a7a, 2.0, { roughness: 0.3 });
  const lipMat = mat(0xd6336e, { roughness: 0.4, metalness: 0.1 });
  const darkHair = mat(0x9d94d6, { roughness: 0.6 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 1.08, 12), suit);
  torso.position.y = 0.2;
  g.add(torso);
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.6, 1.0, 12), suit);
  hips.position.y = -0.8;
  g.add(hips);
  const blousePanel = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.5, 0.1, 2, 0.04), blouse);
  blousePanel.position.set(0, 0.42, 0.38);
  blousePanel.rotation.x = -0.08;
  g.add(blousePanel);
  for (const sx of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 4), suitLight);
    lapel.rotation.z = Math.PI + sx * 0.42;
    lapel.rotation.x = 0.12;
    lapel.position.set(sx * 0.17, 0.42, 0.42);
    g.add(lapel);
    const lapelTrim = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.5, 4), gold);
    lapelTrim.rotation.z = Math.PI + sx * 0.42;
    lapelTrim.rotation.x = 0.12;
    lapelTrim.position.set(sx * 0.25, 0.4, 0.46);
    g.add(lapelTrim);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), suitLight);
    pad.scale.set(1.15, 0.55, 0.9);
    pad.position.set(sx * 0.52, 0.64, 0);
    g.add(pad);
    const padTrim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16, Math.PI), gold);
    padTrim.position.set(sx * 0.56, 0.72, 0.05);
    padTrim.rotation.z = sx * -0.2;
    g.add(padTrim);
  }
  for (const y of [0.12, -0.08, -0.28]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), gold);
    btn.position.set(0, y, 0.415);
    g.add(btn);
  }
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.055, 8, 24), gold);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = -0.35;
  g.add(belt);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.22, 12), skin);
  neck.position.y = 0.84;
  g.add(neck);
  const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 6, 20), gold);
  necklace.rotation.x = Math.PI / 2 - 0.35;
  necklace.position.set(0, 0.8, 0.09);
  g.add(necklace);
  const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), emat(0x54e6ff, 1.7));
  pendant.position.set(0, 0.74, 0.2);
  g.add(pendant);

  const makeArm = (sx) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.53, 0.56, 0.02);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.4, 4, 8), suit);
    upper.position.set(sx * 0.13, -0.24, 0);
    upper.rotation.z = sx * 0.32;
    arm.add(upper);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), suitLight);
    elbow.position.set(sx * 0.27, -0.49, 0);
    arm.add(elbow);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 16), gold);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(sx * 0.31, -0.69, 0.03);
    arm.add(cuff);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.36, 4, 8), suit);
    fore.position.set(sx * 0.32, -0.8, 0.05);
    fore.rotation.x = 0.12;
    fore.rotation.z = sx * 0.1;
    arm.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skin);
    hand.position.set(sx * 0.34, -1.05, 0.1);
    hand.scale.set(0.95, 1.15, 0.85);
    arm.add(hand);
    const nails = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), gold);
    nails.scale.set(1.6, 0.7, 0.8);
    nails.position.set(sx * 0.34, -1.16, 0.17);
    arm.add(nails);
    arm.userData = { hand, fore, upper, elbow };
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  armL.rotation.z = 0.22;
  armR.rotation.z = -0.22;
  g.add(armL, armR);

  const head = new THREE.Group();
  head.position.set(0, 1.34, 0.02);
  g.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 18), skin);
  face.scale.set(1.0, 1.12, 0.9);
  face.position.set(0, 0, 0.03);
  head.add(face);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), skin);
  jaw.scale.set(1.0, 0.75, 0.92);
  jaw.position.set(0, -0.2, 0.08);
  head.add(jaw);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.47, 22, 16), hair);
  hairBack.scale.set(1.04, 1.02, 0.9);
  hairBack.position.set(0, 0.1, -0.08);
  head.add(hairBack);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.72, 0.36, 3, 0.1), hair);
    side.position.set(sx * 0.4, -0.14, -0.02);
    side.rotation.z = sx * 0.1;
    head.add(side);
    const sideTip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 5), hairLight);
    sideTip.position.set(sx * 0.42, -0.52, -0.02);
    sideTip.rotation.z = sx * 0.1 + Math.PI;
    head.add(sideTip);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin);
    ear.position.set(sx * 0.365, -0.02, 0.08);
    head.add(ear);
    const earring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 6, 16), gold);
    earring.position.set(sx * 0.4, -0.17, 0.1);
    earring.rotation.y = Math.PI / 2;
    head.add(earring);
  }
  const bang = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 12), hairLight);
  bang.scale.set(1.18, 0.48, 0.56);
  bang.position.set(-0.07, 0.31, 0.2);
  bang.rotation.z = 0.28;
  head.add(bang);
  const bangSide = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), hair);
  bangSide.scale.set(0.62, 0.95, 0.5);
  bangSide.position.set(-0.31, 0.12, 0.2);
  bangSide.rotation.z = -0.35;
  head.add(bangSide);
  const strand = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.38, 0.07, 2, 0.03), hairLight);
  strand.position.set(-0.26, 0.02, 0.32);
  strand.rotation.z = -0.28;
  head.add(strand);

  for (const sx of [-1, 1]) {
    const frame = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.155, 0.075, 3, 0.055), frameMat);
    frame.position.set(sx * 0.18, 0.05, 0.345);
    frame.rotation.z = sx * 0.15;
    head.add(frame);
    const lens = new THREE.Mesh(new RoundedBoxGeometry(0.225, 0.095, 0.035, 2, 0.032), lensMat);
    lens.position.set(sx * 0.18, 0.05, 0.39);
    lens.rotation.z = sx * 0.15;
    head.add(lens);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), pupilMat);
    pupil.scale.z = 0.5;
    pupil.position.set(sx * 0.155 + 0.01, 0.045, 0.415);
    head.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfff4dc, fog: false }));
    glint.position.set(sx * 0.155 + 0.03, 0.065, 0.425);
    head.add(glint);
    const brow = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.04, 0.055, 2, 0.02), darkHair);
    brow.position.set(sx * 0.18, 0.185, 0.335);
    brow.rotation.z = sx * (sx > 0 ? 0.2 : -0.12);
    brow.rotation.x = -0.2;
    head.add(brow);
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.04), frameMat);
    temple.position.set(sx * 0.44, 0.07, 0.19);
    head.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.05), frameMat);
  bridge.position.set(0, 0.075, 0.36);
  head.add(bridge);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), mat(0xe7c1d4, { roughness: 0.75 }));
  nose.rotation.x = Math.PI / 2 - 0.25;
  nose.position.set(0, -0.08, 0.395);
  head.add(nose);
  const lipUpper = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.06, 0.07, 2, 0.03), lipMat);
  lipUpper.position.set(0.02, -0.225, 0.355);
  lipUpper.rotation.z = 0.1;
  head.add(lipUpper);
  const lipLower = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.055, 0.065, 2, 0.027), lipMat);
  lipLower.position.set(0.035, -0.275, 0.35);
  lipLower.rotation.z = 0.08;
  head.add(lipLower);
  const smileCorner = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), lipMat);
  smileCorner.position.set(0.13, -0.21, 0.345);
  head.add(smileCorner);
  const beauty = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), mat(0x8a3a63));
  beauty.position.set(0.25, -0.17, 0.32);
  head.add(beauty);

  const crown = new THREE.Group();
  crown.position.set(0, 0.78, -0.08);
  crown.rotation.x = 1.15;
  crown.rotation.z = -0.12;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 8, 36, Math.PI * 1.55), gold);
  halo.rotation.z = 0.5;
  crown.add(halo);
  for (let i = 0; i < 5; i++) {
    const a = 0.7 + i * 0.55;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 4), gold);
    spike.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0);
    spike.rotation.z = a - Math.PI / 2;
    crown.add(spike);
  }
  const crownGlow = makeGlowSprite(0xffd23f, 1.7, 0.22);
  crownGlow.position.set(0, 0.15, 0.05);
  crown.add(crownGlow);
  head.add(crown);

  const backGlow = makeGlowSprite(0x9a4bff, 3.6, 0.12);
  backGlow.position.set(0, 0.45, -0.7);
  g.add(backGlow);
  g.userData = {
    armL, armR, handR: armR.userData.hand, handL: armL.userData.hand, head, crown, crownGlow, backGlow,
    pupilMat, frameMat, halo, hairBack, beauty, torso, blousePanel,
  };
  return g;
}

export class Act4 {
  constructor(game) {
    this.game = game;
    this.bloomStrength = 0.6;
    this.bloomRadius = 0.6;
    this.bloomThreshold = 0.58;
    this.scene = null;
    this.camera = null;
    this.state = 'preview';
    this.A = 5.7;
    this.artScale = 0.93;
    this.bossScale = 1.7;
    this.haloR = 0.97;
    this.haloHalfU = 0.153;
    this.haloY = 0.94;
    this.deflectZ = 3.3;
    this.w = 1440;
    this.h = 900;
    this.boss = null;
    this.desk = null;
    this.orbs = [];
    this.tapes = [];
    this.hearts = MAX_HEARTS;
    this.returned = 0;
    this.perfects = 0;
    this.failPhase = 1;
    this.player = { u: 0, tu: 0, x: 0, invuln: 0, lean: 0, haloPulse: 0, prevU: 0 };
    this.keys = new Set();
    this.activeTouch = null;
    this.dragStartX = 0;
    this.dragStartU = 0;
    this.shake = 0;
    this.flashT = 0;
    this.victoryT = 0;
    this.perfectTipShown = false;
    this.bgPaper = [];
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._onPointerDown = (e) => this.onPointerDown(e);
    this._onPointerMove = (e) => this.onPointerMove(e);
    this._onPointerUp = (e) => this.onPointerUp(e);
    this._onKeyDown = (e) => this.onKeyDown(e);
    this._onKeyUp = (e) => this.onKeyUp(e);
  }

  canPlay() {
    return this.state === 'play' && this.game.state === 'playing' && !this.game.paused;
  }

  mount() {
    const scene = new THREE.Scene();
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 500);
    scene.add(this.camera);

    addSkyDome(scene, 0x07051d, 0x2c125e, 430);
    this.stars = makeStarfield({ count: 720, rMin: 55, rMax: 190, size: 1.55, seed: 61 });
    scene.add(this.stars);
    const n1 = makeNebula(0xff4fc3, 100, 0.2);
    n1.position.set(-36, 20, -95);
    scene.add(n1);
    const n2 = makeNebula(0x3f7dff, 110, 0.22);
    n2.position.set(42, 12, -110);
    scene.add(n2);
    const n3 = makeNebula(0xffb01e, 55, 0.1);
    n3.position.set(2, 30, -120);
    scene.add(n3);

    addLights(scene, {
      hemiSky: 0xa6b2ff,
      hemiGround: 0x3a1f74,
      hemiIntensity: 1.1,
      keyColor: 0xfff1dc,
      keyIntensity: 2.25,
      keyPos: [5, 10, 9],
      rimColor: 0xff63c7,
      rimIntensity: 1.35,
      rimPos: [-7, 4, -2],
    });
    const arenaLight = new THREE.PointLight(0x7b6bff, 40, 30, 2);
    arenaLight.position.set(0, 6.5, 1.5);
    scene.add(arenaLight);

    // ---- arena floor ----
    const floorTex = makeFloorTexture();
    this.floorMat = new THREE.MeshBasicMaterial({ map: floorTex, fog: false });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(13.6, 72), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.0, -1.4);
    scene.add(floor);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(13.6, 12.6, 1.6, 72, 1, true), mat(0x160e38, { roughness: 0.7, metalness: 0.25 }));
    base.position.set(0, -0.82, -1.4);
    scene.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(13.55, 0.11, 8, 96), new THREE.MeshBasicMaterial({ color: 0x8f6bff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.04, -1.4);
    scene.add(rim);
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(13.95, 0.045, 6, 96), new THREE.MeshBasicMaterial({ color: 0xff63c7, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    rim2.rotation.x = Math.PI / 2;
    rim2.position.set(0, -0.25, -1.4);
    scene.add(rim2);
    const underGlow = makeGlowSprite(0x6a4bff, 24, 0.2);
    underGlow.position.set(0, -1.8, -1.4);
    scene.add(underGlow);

    // ---- cosmic boardroom backdrop ----
    this.portal = new THREE.Group();
    this.portal.position.set(0, 5.6, -16.5);
    const pr1 = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.15, 10, 80), new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.portal.add(pr1);
    const pr2 = new THREE.Mesh(new THREE.TorusGeometry(5.35, 0.05, 8, 80), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.portal.add(pr2);
    const pd = new THREE.Mesh(new THREE.CircleGeometry(4.7, 56), new THREE.MeshBasicMaterial({ color: 0x3b1e94, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pd.position.z = -0.2;
    this.portal.add(pd);
    const pglow = makeGlowSprite(0x7b4bff, 15, 0.28);
    pglow.position.z = -1;
    this.portal.add(pglow);
    scene.add(this.portal);

    const bgPlanets = [
      { pos: [-16, 10, -30], r: 3.2, colors: [0x3a2ab0, 0xe05cbc, 0xffc8f0], bands: true, seed: 4, ring: 0xffd23f },
      { pos: [17, 8, -34], r: 2.4, colors: [0x145e76, 0x3fc9b3, 0xbdf4e8], seed: 13, ring: 0x54e6ff },
      { pos: [13, -2, -40], r: 1.7, colors: [0xa2521e, 0xffb44d, 0xffecc0], seed: 21 },
    ];
    this.bgPlanets = [];
    for (const d of bgPlanets) {
      const g = new THREE.Group();
      g.add(makeStylizedPlanet(d.r, { colors: d.colors, detail: 2, seed: d.seed, bands: !!d.bands, roughness: 0.9 }));
      if (d.ring) {
        const rg = new THREE.Group();
        rg.rotation.set(1.15, 0.25, 0.3);
        const rr = new THREE.Mesh(new THREE.TorusGeometry(d.r * 1.55, 0.06, 6, 56), new THREE.MeshBasicMaterial({ color: d.ring, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        rg.add(rr);
        g.add(rg);
      }
      g.add(makeGlowSprite(d.colors[1], d.r * 3.0, 0.2));
      g.position.set(...d.pos);
      scene.add(g);
      this.bgPlanets.push(g);
    }

    // floating memos orbiting the boardroom
    const memoCanvas = document.createElement('canvas');
    memoCanvas.width = 192;
    memoCanvas.height = 240;
    {
      const ctx = memoCanvas.getContext('2d');
      ctx.fillStyle = '#fff4dc';
      ctx.fillRect(0, 0, 192, 240);
      ctx.strokeStyle = '#c9b99b';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, 180, 228);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(0, 0, 192, 32);
      ctx.fillStyle = '#fff4dc';
      ctx.font = '400 18px "Bowlby One", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MEMO', 96, 24);
      ctx.fillStyle = '#4a4170';
      for (let i = 0; i < 6; i++) ctx.fillRect(20, 58 + i * 24, 96 + ((i * 37) % 50), 7);
      ctx.save();
      ctx.translate(140, 190);
      ctx.rotate(-0.2);
      ctx.strokeStyle = '#ff5d5d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const memoTex = new THREE.CanvasTexture(memoCanvas);
    memoTex.colorSpace = THREE.SRGBColorSpace;
    const memoMat = new THREE.MeshBasicMaterial({ map: memoTex, side: THREE.DoubleSide, fog: false, transparent: true, opacity: 0.82, color: 0xd8cec0 });
    const memoGeo = new THREE.PlaneGeometry(0.46, 0.575);
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(memoGeo, memoMat);
      scene.add(m);
      this.bgPaper.push({ mesh: m, r: 5.4 + (i % 4) * 1.1, a: (i / 9) * TAU, speed: 0.09 + (i % 3) * 0.035, y: 5.8 + (i % 5) * 0.65, phase: i * 1.3 });
    }

    this.flashSprite = makeGlowSprite(0xfff4dc, 1, 0);
    this.flashSprite.position.set(0, 3.2, 3.5);
    scene.add(this.flashSprite);

    this.playerRoot = buildGaryDefender();
    scene.add(this.playerRoot);
    this.haloGroup = buildHaloShield();
    scene.add(this.haloGroup);

    // shared orb visuals
    this.orbGeo = new THREE.SphereGeometry(0.3, 18, 14);
    this.orbRingGeo = new THREE.TorusGeometry(0.47, 0.035, 8, 28);
    this.orbMats = {
      in: {
        core: emat(0xff3f92, 1.35, { roughness: 0.3, metalness: 0.1 }),
        ring: emat(0xffd23f, 1.0, { roughness: 0.35, metalness: 0.3 }),
        glow: new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff4f9a, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      },
      ret: {
        core: emat(0x3fdcff, 1.45, { roughness: 0.3, metalness: 0.1 }),
        ring: emat(0xfff4dc, 1.15, { roughness: 0.35, metalness: 0.3 }),
        glow: new THREE.SpriteMaterial({ map: glowTexture(), color: 0x54e6ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      },
      rec: {
        core: emat(0xffd23f, 1.6, { roughness: 0.3, metalness: 0.1 }),
        ring: emat(0xfff4dc, 1.3, { roughness: 0.35, metalness: 0.3 }),
        glow: new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe27a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      },
    };
    this.markerMat = new THREE.MeshBasicMaterial({ color: 0xff5d7a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.markerGeo = new THREE.RingGeometry(0.72, 0.95, 36);
    this.markerDotGeo = new THREE.CircleGeometry(0.26, 20);
    this.tapeGeo = new THREE.PlaneGeometry(1, 1);

    this.particles = new Particles(scene, this.camera, { max: 560 });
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
    this.camera.aspect = aspect;
    this.camera.position.set(0, CAM_Y, CAM_Z);
    this.camera.lookAt(0, LOOK_Y, LOOK_Z);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    const pEdge = ndcToZPlane(this.camera, 1, -0.35, PLAYER_Z, this._tmpV);
    const visHalfW = Math.abs(pEdge.x) || 6;
    const frac = aspect < 0.8 ? 0.9 : aspect < 1.25 ? 0.76 : 0.64;
    this.A = visHalfW * frac;
    // pixels per world unit at the player plane
    const a = this._tmpV.set(0, 0.6, PLAYER_Z).project(this.camera).x;
    const b = this._tmpV2.set(1, 0.6, PLAYER_Z).project(this.camera).x;
    const pxPerUnit = (Math.abs(b - a) * this.w) / 2 || 80;
    const baseK = Math.min(this.h / 12, this.w / 9);
    this.artScale = clamp(baseK / pxPerUnit, 0.25, 1.7);
    this.bossScale = this.artScale * ((CAM_Z - BOSS_Z) / (CAM_Z - PLAYER_Z));
    this.haloR = HALO_REL * this.A;
    this.haloHalfU = (this.haloR * HALO_BLOCK_FACTOR) / this.A;
    this.haloY = 0.05 + 0.95 * this.artScale;
    this.deflectZ = PLAYER_Z - 0.95 * this.artScale;
    if (this.particles) {
      const pr = this.game.renderer ? this.game.renderer.getPixelRatio() : 1;
      this.particles.setViewport(this.h * pr, 46);
    }
    if (this.playerRoot) this.playerRoot.scale.setScalar(this.artScale);
    if (this.haloGroup) this.haloGroup.scale.setScalar(this.haloR / 0.95);
    if (this.desk) this.desk.scale.setScalar(this.bossScale);
    if (this.boss && this.boss.root) this.boss.root.scale.setScalar(this.bossScale);
    for (const o of this.orbs) {
      if (o.marker) {
        o.marker.scale.setScalar(0.17 * this.A);
        o.marker.position.set(o.targetU * this.A, 0.055, PLAYER_Z + 0.35);
      }
      if (o.mode === 'in') {
        o.x1 = o.targetU * this.A;
        o.y1 = this.haloY;
        o.z1 = this.deflectZ;
        o.arc = Math.min(o.arc, 1.1 * this.artScale);
      }
    }
    for (const tp of this.tapes) {
      const x = tp.lane * this.A;
      tp.width = 2 * TAPE_HALF_U * this.A * 1.55;
      tp.height = 2.6 * this.artScale;
      tp.sheet.scale.set(tp.width, 5.8, 1);
      tp.sheet.position.set(x, 0.05, PLAYER_Z - 0.7);
      tp.core.scale.x = tp.width * 0.42;
      tp.wall.position.x = x;
      tp.core.position.x = x;
      if (tp.phase === 'tele') {
        const k = clamp(tp.t / tp.tele, 0, 1);
        const h = tp.height * (0.25 + 0.75 * k);
        tp.wall.scale.set(tp.width, h, 1);
        tp.wall.position.y = h * 0.5;
        tp.core.scale.y = h;
        tp.core.position.y = h * 0.5;
      } else {
        tp.wall.scale.set(tp.width, tp.height, 1);
        tp.wall.position.y = tp.height * 0.5;
        tp.core.scale.y = tp.height;
        tp.core.position.y = tp.height * 0.5;
      }
    }
  }

  _setupHud() {
    const hud = this.game.hud;
    hud.begin({
      kicker: 'ACT IV · FINAL REVIEW',
      name: 'FINAL REVIEW',
      objective: '<b>Deflect the criticism!</b> Move to catch feedback on your halo. Dodge the red tape. A dead-centre catch is a double-damage <b>RECEIPT</b>.',
      hearts: MAX_HEARTS,
      meters: [{ id: 'review', label: 'DEBORAH’S CONFIDENCE', icon: 'spark', value: 'PHASE 1 / 3', pct: 100, bar: 'coral' }],
      extra: [
        { id: 'phase', html: 'PHASE <b>1 / 3</b>' },
        { id: 'returned', html: 'RETURNED <b>0</b>' },
      ],
      actions: [],
    });
  }

  _updateHud() {
    const hud = this.game.hud;
    if (!hud || !hud.meters || !hud.meters.review) return;
    if (this.boss) {
      const hp = Math.max(0, this.boss.hp);
      hud.setMeter('review', `PHASE ${this.boss.phase} / 3`, (hp / BOSS_MAX_HP) * 100, false);
      hud.setExtra('phase', `PHASE <b>${this.boss.phase} / 3</b>`);
    }
    hud.setExtra('returned', `RETURNED <b>${this.returned}</b>`);
  }

  _clearFight() {
    for (const o of this.orbs) this._destroyOrb(o);
    this.orbs = [];
    for (const tp of this.tapes) this._destroyTape(tp);
    this.tapes = [];
    if (this.boss && this.boss.root) {
      this.scene.remove(this.boss.root);
      this.boss.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
    if (this.desk) {
      this.scene.remove(this.desk);
      this.desk.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
    this.boss = null;
    this.desk = null;
  }

  _resetRun() {
    this._clearFight();
    this.player.u = 0;
    this.player.tu = 0;
    this.player.x = 0;
    this.player.invuln = 0;
    this.player.lean = 0;
    this.player.haloPulse = 0;
    this.player.prevU = 0;
    this.hearts = MAX_HEARTS;
    this.returned = 0;
    this.perfects = 0;
    this.failPhase = 1;
    this.keys.clear();
    this.activeTouch = null;
    this.shake = 0;
    this.flashT = 0;
    this.victoryT = 0;
    this.perfectTipShown = false;
    if (this.flashSprite) this.flashSprite.material.opacity = 0;
    this._setupHud();
    this._updateHud();
  }

  _startFight(startPhase = 1) {
    this._clearFight();
    const desk = buildDesk();
    desk.scale.setScalar(this.bossScale);
    desk.position.set(0, 0, BOSS_Z + 1.05);
    this.scene.add(desk);
    this.desk = desk;
    const root = buildDeborah();
    root.scale.setScalar(this.bossScale);
    this.scene.add(root);
    const phase = clamp(startPhase, 1, 3);
    const hp = phase === 1 ? BOSS_MAX_HP : phase === 2 ? 16 : 8;
    this.boss = {
      root, hp, maxHp: BOSS_MAX_HP, phase, phaseT: 0, scriptIndex: 0, script: null, phaseIntroT: 1.65,
      hitFlash: 0, flinch: 0, castT: 0, castSide: 1, defeated: false, defeatT: 0, defeatDrop: 0, updateMatrixWorld: false,
      teleT: 0,
    };
    this.hearts = MAX_HEARTS;
    this.failPhase = phase;
    this.game.hud.setHearts(this.hearts, MAX_HEARTS, { silent: true });
    this._updateHud();
    if (phase === 1) {
      this.game.showBanner('FINAL REVIEW', 'DEBORAH, EXTERNAL CONSULTANT', 'Catch every criticism. Return to sender.', 2.1, 'danger');
      this.game.comms(BOSS_LINES.p1, 'deborah', 3.8);
    } else if (phase === 2) {
      this.game.showBanner('PHASE 2', 'CALIBRATION', 'Same halo. More feedback. Red tape included.', 1.9, 'danger');
      this.game.comms(BOSS_LINES.p2, 'deborah', 3.8);
    } else {
      this.game.showBanner('FINAL PHASE', 'UNFILTERED FEEDBACK', 'She’s not angry. She’s just extremely honest.', 1.9, 'danger');
      this.game.comms(BOSS_LINES.p3, 'deborah', 3.8);
    }
    this._animateBoss(0, 0);
  }

  begin() {
    this._resetRun();
    this.state = 'play';
    this._startFight(1);
    this._applyCamera(0);
    this.game.comms('Drag or move left and right to line up your halo. The targeting rings show where each criticism will land.', 'cheryl', 3.4);
  }

  retry(info) {
    const phase = this.failPhase || 1;
    this._resetRun();
    this.state = 'play';
    this._startFight(phase);
    this._applyCamera(0);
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
  }

  _pointerDirect(e) {
    const rect = this.game.rect;
    if (!rect || rect.width <= 0) return;
    const p = screenToZPlane(this.camera, e.clientX, e.clientY, rect, PLAYER_Z, this._tmpV);
    if (p) this.player.tu = clamp(p.x / this.A, -0.95, 0.95);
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
    this.dragStartU = this.player.tu;
    if (e.cancelable) e.preventDefault();
  }

  onPointerMove(e) {
    if (!this.canPlay()) return;
    if (e.pointerType === 'mouse') {
      this._pointerDirect(e);
    } else if (e.pointerId === this.activeTouch) {
      const rect = this.game.rect;
      const gain = 1.9 / (0.42 * rect.width);
      this.player.tu = clamp(this.dragStartU + (e.clientX - this.dragStartX) * gain, -0.95, 0.95);
    }
  }

  onPointerUp(e) {
    if (this.activeTouch === e.pointerId) this.activeTouch = null;
  }

  onKeyDown(e) {
    if (!this.canPlay()) return;
    const codes = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'];
    if (!codes.includes(e.code)) return;
    e.preventDefault();
    this.keys.add(e.code);
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
  }

  // ---------------- scripts & attacks ----------------
  _startScriptCycle() {
    const b = this.boss;
    if (!b) return;
    const scripts = SCRIPTS[b.phase] || SCRIPTS[1];
    const def = scripts[b.scriptIndex % scripts.length];
    b.script = { durIn: def.durIn, end: def.end, events: def.events.map((e) => ({ ...e, done: false })) };
    b.phaseT = 0;
    b.scriptDurIn = def.durIn;
  }

  _makeOrbVisual(kind) {
    const mats = this.orbMats[kind];
    const root = new THREE.Group();
    const core = new THREE.Mesh(this.orbGeo, mats.core);
    const ring1 = new THREE.Mesh(this.orbRingGeo, mats.ring);
    const ring2 = new THREE.Mesh(this.orbRingGeo, mats.ring);
    ring2.scale.setScalar(0.68);
    ring2.rotation.x = 1.1;
    const glow = new THREE.Sprite(mats.glow);
    glow.scale.setScalar(1.55);
    glow.position.z = -0.2;
    root.add(core, ring1, ring2, glow);
    this.scene.add(root);
    return { root, core, ring1, ring2, glow };
  }

  _setOrbVisual(orb) {
    const mats = this.orbMats[orb.kind];
    orb.vis.core.material = mats.core;
    orb.vis.ring1.material = mats.ring;
    orb.vis.ring2.material = mats.ring;
    orb.vis.glow.material = mats.glow;
    orb.vis.glow.scale.setScalar(orb.kind === 'rec' ? 2.0 : orb.kind === 'ret' ? 1.75 : 1.55);
  }

  _launchOrb(lane, durOverride) {
    const b = this.boss;
    if (!b || b.defeated) return;
    const targetU = clamp(lane, -0.86, 0.86);
    const armSide = b.nextCast || 1;
    b.nextCast = -armSide;
    b.castArm = armSide;
    b.castT = 0.62;
    const u = b.root.userData;
    b.root.updateMatrixWorld(true);
    const hand = armSide > 0 ? u.handR : u.handL;
    hand.getWorldPosition(this._tmpV);
    const vis = this._makeOrbVisual('in');
    const x0 = this._tmpV.x + armSide * 0.55 * this.bossScale;
    const y0 = this._tmpV.y - 0.25 * this.bossScale;
    const z0 = BOSS_Z + 2.4;
    const orb = {
      mode: 'in', kind: 'in', targetU, lane: targetU, t: 0, dur: durOverride || b.scriptDurIn || 1.2,
      x0, y0, z0, x1: targetU * this.A, y1: this.haloY, z1: this.deflectZ, arc: (0.65 + Math.random() * 0.45) * this.artScale,
      vis, marker: null, resolved: false, dead: false, wobble: Math.random() * TAU, x: x0, y: y0, z: z0, dmg: 1,
    };
    // floor marker
    const marker = new THREE.Group();
    const ringM = new THREE.Mesh(this.markerGeo, this.markerMat);
    const dotM = new THREE.Mesh(this.markerDotGeo, this.markerMat);
    ringM.rotation.x = -Math.PI / 2;
    dotM.rotation.x = -Math.PI / 2;
    marker.add(ringM, dotM);
    marker.position.set(targetU * this.A, 0.055, PLAYER_Z + 0.35);
    marker.scale.setScalar(0.17 * this.A);
    marker.renderOrder = 6;
    this.scene.add(marker);
    orb.marker = marker;
    this.orbs.push(orb);
    this._placeOrb(orb, 0);
    this.game.audio.sfx('bloop', { pitch: 160 + Math.random() * 80 });
  }

  _placeOrb(orb, t) {
    const depth = (CAM_Z - orb.z) / (CAM_Z - PLAYER_Z);
    const k = orb.kind === 'rec' ? 1.28 : orb.kind === 'ret' ? 1.08 : 1.0;
    const s = this.artScale * depth * k;
    const vis = orb.vis;
    vis.root.position.set(orb.x, orb.y, orb.z);
    vis.root.scale.setScalar(s);
    vis.ring1.rotation.x = t * 1.8 + orb.wobble;
    vis.ring1.rotation.y = t * 2.2;
    vis.ring2.rotation.x = -t * 2.4 + orb.wobble;
    vis.ring2.rotation.y = t * 1.5 + 0.6;
    vis.core.rotation.y = t * 2.6;
    vis.core.rotation.x = Math.sin(t * 2 + orb.wobble) * 0.4;
  }

  _destroyOrb(orb) {
    if (orb.vis && orb.vis.root) this.scene.remove(orb.vis.root);
    if (orb.marker) {
      this.scene.remove(orb.marker);
      orb.marker = null;
    }
    orb.vis = null;
  }

  _resolveIncoming(orb) {
    const distU = Math.abs(orb.targetU - this.player.u);
    if (distU <= this.haloHalfU) {
      this._deflectOrb(orb, distU <= PERFECT_HALF_U);
    } else {
      this._missOrb(orb);
    }
  }

  _deflectOrb(orb, perfect) {
    const wp = this._tmpV2.set(orb.x, orb.y, orb.z);
    this.returned += 1;
    if (perfect) this.perfects += 1;
    this.player.haloPulse = 1;
    orb.mode = 'return';
    orb.kind = perfect ? 'rec' : 'ret';
    orb.t = 0;
    orb.dur = perfect ? 0.5 : 0.58;
    orb.dmg = perfect ? 2 : 1;
    orb.x0 = orb.x;
    orb.y0 = orb.y;
    orb.z0 = orb.z;
    orb.x1 = this.boss.root.position.x + (Math.random() - 0.5) * 0.9 * this.artScale;
    orb.y1 = this.boss.root.position.y + (0.1 + Math.random() * 0.32) * this.bossScale;
    orb.z1 = BOSS_Z + 2.5;
    orb.arc = (perfect ? 0.85 : 0.55) * this.artScale;
    if (orb.marker) {
      this.scene.remove(orb.marker);
      orb.marker = null;
    }
    this._setOrbVisual(orb);
    this.game.audio.sfx(perfect ? 'perfect' : 'deflect');
    this.particles.burst(wp.x, wp.y, wp.z, {
      count: perfect ? 18 : 10,
      colors: perfect ? [0xffd23f, 0xfff4dc, 0xffe27a] : [0x54e6ff, 0xfff4dc, 0x9fe8ff],
      speed: perfect ? 7 : 5,
      size: 0.24,
      life: 0.5,
      drag: 1.6,
    });
    this.game.floatTextWorld(perfect ? 'RECEIPT! x2' : 'RETURN TO SENDER', this._tmpV.copy(wp).add(new THREE.Vector3(0, 0.55 * this.artScale, 0)), perfect ? 'yellow big' : 'cyan');
    if (perfect && !this.perfectTipShown) {
      this.perfectTipShown = true;
      this.game.comms('A dead-centre catch! That’s a RECEIPT: double damage and, I believe, a tax deduction.', 'cheryl', 3.4);
    }
    this._updateHud();
  }

  _missOrb(orb) {
    const fx = orb.targetU * this.A;
    const fz = PLAYER_Z + 0.15;
    this.particles.burst(fx, 0.25, fz + 0.3, { count: 26, colors: [0xff3b55, 0xff8a3d, 0xffd23f, 0xfff4dc], speed: 8, size: 0.32, life: 0.75, drag: 1.6 });
    const hurt = this._hurtPlayer();
    if (hurt && this.state === 'play') {
      this.game.floatTextWorld('CRITICISM LANDED', new THREE.Vector3(fx, 1.15 * this.artScale, fz), 'coral');
    }
    if (orb.marker) {
      this.scene.remove(orb.marker);
      orb.marker = null;
    }
    orb.dead = true;
    this._destroyOrb(orb);
  }

  _returnHit(orb) {
    const bx = orb.x;
    const by = orb.y;
    const bz = orb.z;
    this._destroyOrb(orb);
    const rec = orb.kind === 'rec';
    this.particles.burst(bx, by, bz, {
      count: rec ? 20 : 12,
      colors: rec ? [0xffd23f, 0xfff4dc, 0xffe27a, 0xff8a3d] : [0x54e6ff, 0xfff4dc, 0x9fe8ff, 0xffd23f],
      speed: 7,
      size: 0.28,
      life: 0.6,
      drag: 1.5,
    });
    this.game.audio.sfx(rec ? 'perfect' : 'returnHit');
    if (rec) this.game.audio.sfx('returnHit');
    this.game.floatTextWorld(rec ? 'RECEIPT! -2' : '-1', new THREE.Vector3(bx, by + 0.7 * this.artScale, bz), rec ? 'yellow big' : 'cyan');
    this.shake = Math.max(this.shake, rec ? 0.42 : 0.3);
    this._bossTakeDamage(orb.dmg, rec);
  }

  _updateOrbs(dt, t) {
    const arr = this.orbs;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (this.orbs !== arr) return;
      const o = arr[i];
      if (!o || !o.vis) {
        this.orbs.splice(i, 1);
        continue;
      }
      o.t += dt;
      if (o.mode === 'in') {
        const k = clamp(o.t / o.dur, 0, 1);
        const e = smooth(k);
        o.x = lerp(o.x0, o.x1, e);
        o.z = lerp(o.z0, o.z1, k);
        o.y = lerp(o.y0, o.y1, e) + Math.sin(Math.PI * k) * o.arc;
        this._placeOrb(o, t);
        if (o.marker) {
          o.marker.scale.setScalar(0.17 * this.A * (1 + Math.sin(t * 13 + o.wobble) * 0.13));
          o.marker.rotation.z += dt * 0.9;
        }
        if (k >= 1 && !o.resolved) {
          o.resolved = true;
          this._resolveIncoming(o);
          if (o.dead || o.mode === 'in') {
            this.orbs.splice(i, 1);
          }
          if (this.state !== 'play' || this.orbs !== arr) return;
        }
      } else {
        const k = clamp(o.t / o.dur, 0, 1);
        const e = smooth(k);
        o.x = lerp(o.x0, o.x1, e) + Math.sin(Math.PI * k) * Math.sin(o.wobble + k * 8) * 0.25 * this.artScale;
        o.z = lerp(o.z0, o.z1, e);
        o.y = lerp(o.y0, o.y1, e) + Math.sin(Math.PI * k) * o.arc;
        this._placeOrb(o, t);
        if (k >= 1) {
          this.orbs.splice(i, 1);
          this._returnHit(o);
          if (this.state !== 'play' || this.orbs !== arr) return;
        }
      }
    }
  }

  _startTape(lane, tele, fire) {
    const x = lane * this.A;
    const width = 2 * TAPE_HALF_U * this.A * 1.55;
    const height = 2.6 * this.artScale;
    const sheetMat = new THREE.MeshBasicMaterial({ color: 0xff3b55, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const wallMat = new THREE.MeshBasicMaterial({ color: 0xff3b55, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const sheet = new THREE.Mesh(this.tapeGeo, sheetMat);
    sheet.rotation.x = -Math.PI / 2;
    sheet.scale.set(width, 5.8, 1);
    sheet.position.set(x, 0.05, PLAYER_Z - 0.7);
    const wall = new THREE.Mesh(this.tapeGeo, wallMat);
    wall.scale.set(width, height, 1);
    wall.position.set(x, height * 0.5, PLAYER_Z - 1.25);
    const core = new THREE.Mesh(this.tapeGeo, coreMat);
    core.scale.set(width * 0.42, height, 1);
    core.position.set(x, height * 0.5, PLAYER_Z - 1.22);
    core.visible = false;
    sheet.renderOrder = 7;
    wall.renderOrder = 8;
    core.renderOrder = 9;
    this.scene.add(sheet, wall, core);
    const tp = { lane, tele, fire, t: 0, phase: 'tele', hit: false, sheet, wall, core, sheetMat, wallMat, coreMat, height, width };
    this.tapes.push(tp);
    this.game.audio.sfx('warn');
  }

  _destroyTape(tp) {
    this.scene.remove(tp.sheet, tp.wall, tp.core);
    tp.sheetMat.dispose();
    tp.wallMat.dispose();
    tp.coreMat.dispose();
  }

  _clearOrbsAndTapes(toParticles = true) {
    for (const o of this.orbs) {
      if (toParticles && o.vis) {
        this.particles.burst(o.x, o.y, o.z, { count: 6, colors: [0xfff4dc, 0xffd23f, 0x9fe8ff], speed: 3, size: 0.22, life: 0.45, drag: 2 });
      }
      this._destroyOrb(o);
    }
    this.orbs = [];
    for (const tp of this.tapes) this._destroyTape(tp);
    this.tapes = [];
  }

  _updateTapes(dt, t) {
    for (let i = this.tapes.length - 1; i >= 0; i--) {
      const tp = this.tapes[i];
      tp.t += dt;
      if (tp.phase === 'tele') {
        const k = clamp(tp.t / tp.tele, 0, 1);
        tp.sheetMat.opacity = 0.13 + 0.09 * Math.sin(tp.t * 22 + tp.lane * 5);
        tp.wallMat.opacity = 0.08 + 0.22 * k + 0.08 * Math.sin(tp.t * 26);
        const h = tp.height * (0.25 + 0.75 * k);
        tp.wall.scale.y = h;
        tp.wall.position.y = h * 0.5;
        if (tp.t >= tp.tele) {
          tp.phase = 'fire';
          tp.t = 0;
          tp.core.visible = true;
          tp.wallMat.opacity = 0.82;
          tp.coreMat.opacity = 0.95;
          tp.sheetMat.opacity = 0.5;
          this.game.audio.sfx('laser');
          this.shake = Math.max(this.shake, 0.46);
          if (!tp.hit && Math.abs(this.player.u - tp.lane) <= TAPE_HALF_U + BODY_HALF_U) {
            tp.hit = true;
            this._hurtPlayer();
          }
        }
      } else {
        const k = clamp(1 - tp.t / tp.fire, 0, 1);
        tp.wallMat.opacity = 0.55 + 0.35 * k;
        tp.coreMat.opacity = 0.95 * k;
        tp.sheetMat.opacity = 0.3 + 0.25 * k;
        if (tp.t >= tp.fire) {
          this._destroyTape(tp);
          this.tapes.splice(i, 1);
        }
      }
      if (this.state !== 'play') return;
    }
  }

  _hurtPlayer() {
    if (!this.canPlay() || this.player.invuln > 0) return false;
    this.hearts = Math.max(0, this.hearts - 1);
    this.player.invuln = 1.45;
    this.shake = Math.max(this.shake, 0.75);
    this.player.haloPulse = -0.5;
    this.game.audio.sfx('hit');
    this.game.hud.setHearts(this.hearts, MAX_HEARTS);
    const wx = this.player.u * this.A;
    this.particles.burst(wx, this.haloY, this.deflectZ, { count: 28, colors: [0xff3b55, 0xff8a3d, 0xfff4dc], speed: 7.5, size: 0.3, life: 0.65, drag: 1.7 });
    this.game.floatTextWorld('-1 CONFIDENCE', new THREE.Vector3(wx, this.haloY + 0.9 * this.artScale, this.deflectZ), 'coral');
    if (this.hearts <= 0) this._fail();
    return true;
  }

  _bossTakeDamage(dmg, perfect) {
    const b = this.boss;
    if (!b || b.defeated || dmg <= 0) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 0.3;
    b.flinch = 1;
    if (b.hp <= 0) {
      this._updateHud();
      this._startVictoryPose();
      return;
    }
    const ratio = b.hp / b.maxHp;
    const np = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
    if (np > b.phase) {
      b.phase = np;
      this.failPhase = np;
      b.phaseT = 0;
      b.script = null;
      b.scriptIndex = 0;
      b.phaseIntroT = 1.35;
      b.castT = 0;
      this._clearOrbsAndTapes(true);
      this.game.audio.sfx('phase');
      this.shake = Math.max(this.shake, 0.62);
      if (this.hearts < MAX_HEARTS) {
        this.hearts += 1;
        this.game.hud.setHearts(this.hearts, MAX_HEARTS);
        this.game.floatTextWorld('+1 CONFIDENCE', new THREE.Vector3(this.player.u * this.A, this.haloY + 1.0 * this.artScale, this.deflectZ), 'mint');
      }
      this.game.floatTextPx(np === 2 ? 'PHASE 2' : 'FINAL PHASE', this.w * 0.5, this.h * 0.36, np === 3 ? 'coral big' : 'yellow big');
      this.game.comms(np === 2 ? BOSS_LINES.p2 : BOSS_LINES.p3, 'deborah', 3.8);
      this.particles.burst(b.root.position.x, b.root.position.y + 0.8 * this.bossScale, BOSS_Z + 2.5, { count: 36, colors: [0xffd23f, 0xff4f9a, 0x9fe8ff, 0xfff4dc], speed: 9, size: 0.36, life: 0.85, drag: 1.5 });
    }
    this._updateHud();
  }

  _startVictoryPose() {
    const b = this.boss;
    if (!b || b.defeated) return;
    b.defeated = true;
    b.defeatT = 0;
    this.state = 'victoryPose';
    this.victoryT = 0;
    this.victoryBurstT = 0;
    this.onPause();
    this._clearOrbsAndTapes(true);
    this.game.hud.hide();
    this.game.clearComms();
    this.game.clearBanner();
    this.game.audio.sfx('bigExplode');
    this.game.audio.sfx('phase');
    this.game.audio.sfx('perfect');
    this.flashT = 0.7;
    this.shake = 0.9;
    const pos = new THREE.Vector3(b.root.position.x, b.root.position.y + 0.6 * this.bossScale, BOSS_Z + 2.5);
    this.particles.burst(pos.x, pos.y, pos.z, { count: 70, colors: [0xffd23f, 0xff4f9a, 0xfff4dc, 0x54e6ff], speed: 12, size: 0.42, life: 1.1, drag: 1.3 });
    this.game.floatTextPx('MEETS EXPECTATIONS', this.w * 0.5, this.h * 0.33, 'yellow big');
  }

  _fail() {
    if (this.state !== 'play') return;
    this.failPhase = this.boss ? this.boss.phase : 1;
    this.onPause();
    this.game.failAct({
      kicker: 'PERFORMANCE ISSUE',
      title: 'REVIEW TERMINATED',
      text: 'Deborah’s feedback overwhelmed your halo. HR has marked the universe as “does not meet expectations” and scheduled it for liquidation at a convenient time. On the bright side, you will not be required to attend the exit interview.',
      retryLabel: `RETRY PHASE ${this.failPhase}`,
      stats: [
        { label: 'PHASE', value: `${this.failPhase} / 3` },
        { label: 'RETURNED', value: this.returned },
        { label: 'RECEIPTS', value: this.perfects },
      ],
    });
  }

  _animateBoss(dt, t) {
    const b = this.boss;
    if (!b) return;
    const r = b.root;
    const u = r.userData;
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.flinch = Math.max(0, b.flinch - dt * 3.2);
    b.castT = Math.max(0, b.castT - dt);
    let bob = Math.sin(t * 1.45) * 0.045;
    if (b.phaseIntroT > 0) {
      const k = 1 - clamp(b.phaseIntroT / 1.65, 0, 1);
      bob += Math.sin(k * Math.PI) * 0.2;
    }
    let bx = Math.sin(t * 0.62) * 0.2 * this.artScale;
    let by = BOSS_Y_ART * this.bossScale + bob * this.bossScale;
    let tilt = Math.sin(t * 0.8) * 0.018;
    if (b.phase === 3 && !b.defeated) bx += Math.sin(t * 13) * 0.007 * this.artScale;
    const d = b.defeated ? clamp(b.defeatT, 0, 1) : 0;
    if (b.defeated) {
      by -= smooth(d) * 1.05 * this.bossScale;
      tilt = lerp(tilt, 0.09, d);
    }
    if (b.hitFlash > 0) {
      bx += Math.sin(t * 60) * 0.04 * this.artScale;
      by += Math.cos(t * 54) * 0.02 * this.bossScale;
    }
    bx -= b.flinch * 0.1 * this.artScale;
    r.position.set(bx, by, BOSS_Z + b.flinch * 0.15 * this.artScale);
    r.rotation.set(0, 0, tilt + (b.hitFlash > 0 ? -b.flinch * 0.1 : 0));
    r.scale.setScalar(this.bossScale * (1 + b.hitFlash * 0.03 + (b.phase === 3 && !b.defeated ? 0.02 : 0)));
    u.head.rotation.z = Math.sin(t * 0.9) * 0.022 + d * 0.1;
    u.head.rotation.x = Math.sin(t * 1.1) * 0.02 - b.flinch * 0.13 + d * 0.34;
    u.head.rotation.y = clamp(-bx / (this.A * 1.5), -0.22, 0.22) * 0.55;

    const raise = b.castT > 0 ? Math.sin(clamp(b.castT / 0.62, 0, 1) * Math.PI) : 0;
    const castArm = b.castArm || 1;
    let tr = -0.03 + (castArm > 0 ? raise * 1.15 : 0);
    let tl = 0.03 - (castArm < 0 ? raise * 1.15 : 0);
    let xr = castArm > 0 ? -0.6 * raise : 0;
    let xl = castArm < 0 ? -0.6 * raise : 0;
    if (b.defeated) {
      tr = lerp(tr, 0.25, d);
      tl = lerp(tl, -0.25, d);
      xr = 0.1;
      xl = 0.1;
    }
    u.armR.rotation.z = damp(u.armR.rotation.z, tr, 12, dt);
    u.armL.rotation.z = damp(u.armL.rotation.z, tl, 12, dt);
    u.armR.rotation.x = damp(u.armR.rotation.x, xr, 12, dt);
    u.armL.rotation.x = damp(u.armL.rotation.x, xl, 12, dt);

    u.crown.position.y = 0.78 + Math.sin(t * 1.6) * 0.025 - d * 2.2;
    u.crown.rotation.z = -0.12 + Math.sin(t * 0.9) * 0.035 + d * 1.4;
    u.crown.rotation.x = 1.15 + d * 0.7;
    u.crownGlow.material.opacity = 0.15 + Math.sin(t * 2.2) * 0.05;
    u.backGlow.material.opacity = b.defeated ? 0.05 : (b.phase === 3 ? 0.16 : 0.11) + Math.sin(t * 2) * 0.03;
    u.pupilMat.emissiveIntensity = b.defeated ? 0.35 : b.phase === 3 ? 2.7 + Math.sin(t * 8) * 0.35 : 2.0 + Math.sin(t * 3) * 0.22;
    u.frameMat.emissiveIntensity = b.defeated ? 0.4 : 1.15 + (b.phase === 3 ? 0.3 : 0);
  }

  _animatePlayer(dt, t) {
    const pl = this.player;
    const root = this.playerRoot;
    if (!root) return;
    const u = root.userData;
    let px;
    let py = 0.045;
    if (this.state === 'play' || this.state === 'victoryPose') {
      px = pl.x;
      py = 0.045 + Math.sin(t * 2.3) * 0.02 * this.artScale;
      root.rotation.z = -pl.lean * 0.32;
      root.rotation.y = pl.lean * 0.35;
      root.visible = this.state === 'victoryPose' ? true : !(pl.invuln > 0 && Math.floor(t * 24) % 2 === 0);
    } else if (this.state === 'preview') {
      px = Math.sin(t * 0.8) * 0.3 * this.A;
      py = 0.045 + Math.sin(t * 1.9) * 0.05 * this.artScale;
      root.rotation.z = Math.sin(t * 0.8) * -0.06;
      root.rotation.y = 0;
      root.visible = true;
    } else {
      px = pl.x;
      root.rotation.z = -pl.lean * 0.25;
      root.visible = true;
    }
    root.position.set(px, py, PLAYER_Z);

    pl.haloPulse = Math.max(0, pl.haloPulse - dt * 3.6);
    const pulse = pl.haloPulse;
    const h = this.haloGroup;
    const hu = h.userData;
    const hx = this.state === 'preview' ? px : pl.x;
    h.position.set(hx, this.haloY + Math.sin(t * 1.8) * 0.02 * this.artScale, this.deflectZ);
    h.scale.setScalar((this.haloR / 0.95) * (1 + pulse * 0.2 + Math.sin(t * 2.4) * 0.012 + (pulse < 0 ? pulse * 0.18 : 0)));
    h.rotation.z = Math.sin(t * 1.1) * 0.045;
    hu.nodes.rotation.z += dt * (0.45 + pulse * 5 + (this.state === 'victoryPose' ? 4 : 0));
    hu.ringMat.emissiveIntensity = 0.8 + Math.max(0, pulse) * 1.25 + Math.sin(t * 4.2) * 0.07;
    hu.cyanMat.emissiveIntensity = 0.8 + Math.max(0, pulse) * 0.9;
    hu.discMat.opacity = 0.026 + Math.max(0, pulse) * 0.11 + Math.sin(t * 3.2) * 0.008;
    hu.glow.material.opacity = 0.032 + Math.max(0, pulse) * 0.11;
    u.halo.rotation.z = t * 0.85;
    u.haloGlow.material.opacity = 0.18 + Math.sin(t * 3.1) * 0.05;
    u.halo.position.y = 2.06 + Math.sin(t * 2.3) * 0.02;
  }

  _animateBg(dt, t) {
    if (this.portal) this.portal.rotation.z += dt * 0.045;
    if (this.bgPlanets) {
      for (let i = 0; i < this.bgPlanets.length; i++) {
        const g = this.bgPlanets[i];
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + Math.sin(t * 0.4 + i * 1.7) * 0.35;
        g.rotation.y += dt * 0.035;
      }
    }
    for (const p of this.bgPaper) {
      p.a += p.speed * dt;
      const x = Math.cos(p.a) * p.r;
      const z = -12.2 + Math.sin(p.a) * p.r * 0.5;
      const y = p.y + Math.sin(t * 0.7 + p.phase) * 0.25;
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.set(Math.sin(t * 0.5 + p.phase) * 0.3, Math.cos(p.a) * 0.5, Math.sin(t * 0.6 + p.phase) * 0.2);
    }
    if (this.freeGlow) {
      /* noop */
    }
  }

  _updateFx(dt, t) {
    if (this.flashT > 0) {
      this.flashT -= dt;
      const k = clamp(this.flashT / 0.7, 0, 1);
      this.flashSprite.material.opacity = k * 0.8;
      this.flashSprite.scale.setScalar((4 + (1 - k) * 22) * Math.max(0.6, this.artScale));
      if (this.flashT <= 0) this.flashSprite.material.opacity = 0;
    }
    this.particles.update(dt);
  }

  _applyCamera(shake = 0, dx = 0, dy = 0) {
    if (!this.camera) return;
    const sx = shake ? (Math.random() - 0.5) * shake * 0.55 : 0;
    const sy = shake ? (Math.random() - 0.5) * shake * 0.55 : 0;
    this.camera.position.set(dx + sx, CAM_Y + dy + sy, CAM_Z);
    this.camera.lookAt(dx * 0.35 + sx * 0.3, LOOK_Y + dy * 0.45 + sy * 0.3, LOOK_Z);
  }

  _updateVictory(dt, t) {
    this.victoryT += dt;
    const b = this.boss;
    if (b) b.defeatT = Math.min(1, this.victoryT / 2.2);
    this._animateBoss(dt, t);
    this._animatePlayer(dt, t);
    this._animateBg(dt, t);
    this.victoryBurstT -= dt;
    if (this.victoryBurstT <= 0 && this.victoryT < 1.9 && b) {
      this.victoryBurstT = 0.2;
      const bx = b.root.position.x + (Math.random() - 0.5) * 1.8 * this.artScale;
      const by = b.root.position.y + (Math.random() - 0.2) * 1.5 * this.bossScale;
      this.particles.burst(bx, by, BOSS_Z + 2.2, { count: 16, colors: [0xffd23f, 0xff4f9a, 0xfff4dc, 0x54e6ff], speed: 7.5, size: 0.34, life: 0.8, drag: 1.4 });
      this.game.audio.sfx('pop');
    }
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this._updateFx(dt, t);
    this._applyCamera(this.shake, Math.sin(t * 0.4) * 0.25, Math.sin(t * 0.3) * 0.1);
    if (this.victoryT >= 2.75 && b && b.defeatT >= 1) {
      this.state = 'done';
      this.game.completeAct({ memos: this.returned });
    }
  }

  update(dt, t) {
    if (this.state === 'victoryPose') {
      this._updateVictory(dt, t);
      return;
    }
    if (this.state !== 'play') return;
    const pl = this.player;
    pl.invuln = Math.max(0, pl.invuln - dt);
    this.shake = Math.max(0, this.shake - dt * 2.3);

    let kx = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (kx) pl.tu = clamp(pl.tu + kx * 2.7 * dt, -0.95, 0.95);
    pl.prevU = pl.u;
    pl.u = damp(pl.u, pl.tu, 20, dt);
    pl.x = pl.u * this.A;
    pl.lean = damp(pl.lean, clamp(((pl.u - pl.prevU) / Math.max(dt, 0.001)) * 0.32, -0.8, 0.8), 12, dt);

    const b = this.boss;
    this._animateBoss(dt, t);
    if (b) {
      if (b.phaseIntroT > 0) {
        b.phaseIntroT -= dt;
      } else {
        if (!b.script) this._startScriptCycle();
        b.phaseT += dt;
        for (const ev of b.script.events) {
          if (!ev.done && ev.t <= b.phaseT) {
            ev.done = true;
            if (ev.kind === 'orb') this._launchOrb(ev.lane);
            else this._startTape(ev.lane, ev.tele, ev.fire);
          }
        }
        if (b.phaseT >= b.script.end && this.tapes.length === 0 && !this.orbs.some((o) => o.mode === 'in' && !o.dead)) {
          b.scriptIndex += 1;
          b.script = null;
          b.phaseT = 0;
        }
      }
    }

    this._updateOrbs(dt, t);
    if (this.state !== 'play') {
      this._animatePlayer(dt, t);
      this._animateBg(dt, t);
      this._updateFx(dt, t);
      this._applyCamera(this.shake);
      return;
    }
    this._updateTapes(dt, t);
    if (this.state !== 'play') {
      this._animatePlayer(dt, t);
      this._animateBg(dt, t);
      this._updateFx(dt, t);
      this._applyCamera(this.shake);
      return;
    }
    this._animatePlayer(dt, t);
    this._animateBg(dt, t);
    this._updateFx(dt, t);
    this._updateHud();
    this._applyCamera(this.shake, 0, 0);
  }

  updateAmbient(dt, t) {
    this._animateBg(dt, t);
    if (this.state === 'done') {
      if (this.boss) {
        this.boss.defeatT = Math.min(1, (this.boss.defeatT || 0) + dt * 0.3);
        this._animateBoss(dt, t);
      }
      this._animatePlayer(dt, t);
      if (Math.random() < dt * 10) {
        this.particles.emit({ x: rand(-3, 3) * this.A * 0.6, y: 1.2 + Math.random() * 2.2, z: 2.5 + Math.random() * 3, vx: (Math.random() - 0.5) * 0.8, vy: 0.8 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.8, color: pick([0xffd23f, 0xfff4dc, 0x9fe8ff, 0xff8fd4]), size: 0.3, life: 1.0, drag: 0.6 });
      }
    } else if (this.state === 'preview' || this.state === 'failed') {
      if (this.boss) this._animateBoss(dt, t);
      this._animatePlayer(dt, t);
    }
    this._updateFx(dt, t);
    this._applyCamera(0, Math.sin(t * 0.25) * 0.22, Math.sin(t * 0.2) * 0.07);
  }

  debugStartFight(phase = 1) {
    if (this.state === 'preview') this.state = 'play';
    if (this.state !== 'play') return;
    this._startFight(phase);
  }

  debugDamage(n = 1) {
    if (this.state === 'play') this._bossTakeDamage(n, false);
  }

  debugWin() {
    if (this.state === 'play') this._startVictoryPose();
  }

  dispose() {
    const c = this.game.dom.canvas;
    c.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this._clearFight();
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

function sc(durIn, tapeTele, tapeFire, list, recover = 0.85) {
  const events = list.map(([kind, at, lane]) => {
    if (kind === 'orb') return { kind: 'orb', at, lane, t: at - durIn };
    return { kind: 'tape', at, lane, t: at - tapeTele, tele: tapeTele, fire: tapeFire };
  });
  const end = Math.max(...list.map(([kind, at]) => (kind === 'orb' ? at : at + tapeFire))) + recover;
  return { durIn, events, end };
}

const SCRIPTS = {
  1: [
    sc(1.35, 1.1, 0.28, [['orb', 1.35, -0.6], ['orb', 2.12, -0.2], ['orb', 2.9, 0.2], ['orb', 3.68, 0.6], ['tape', 4.85, 0.0], ['orb', 5.28, -0.45], ['orb', 6.06, 0.45]], 0.9),
    sc(1.35, 1.1, 0.28, [['orb', 1.35, -0.7], ['orb', 2.12, -0.25], ['orb', 2.9, 0.3], ['orb', 3.68, 0.7], ['orb', 4.46, 0.1], ['tape', 5.42, 0.55], ['orb', 5.4, -0.35], ['orb', 6.15, 0.05]], 0.9),
  ],
  2: [
    sc(1.15, 1.0, 0.26, [['orb', 1.15, -0.66], ['orb', 1.9, 0.0], ['orb', 2.64, 0.66], ['tape', 3.56, 0.0], ['orb', 3.5, -0.42], ['orb', 4.3, 0.35], ['orb', 5.05, -0.3], ['orb', 5.8, 0.55]], 0.85),
    sc(1.15, 1.0, 0.26, [['orb', 1.15, -0.55], ['orb', 1.9, 0.2], ['orb', 2.6, 0.68], ['tape', 3.35, -0.55], ['tape', 3.35, 0.55], ['orb', 3.2, 0.0], ['orb', 4.1, 0.0], ['orb', 4.85, -0.42], ['orb', 5.6, 0.42], ['orb', 6.35, -0.1]], 0.85),
    sc(1.15, 1.0, 0.26, [['orb', 1.15, -0.5], ['orb', 1.86, 0.25], ['orb', 2.04, 0.45], ['tape', 3.02, 0.0], ['orb', 3.0, -0.4], ['orb', 3.75, 0.45], ['orb', 4.5, -0.55], ['tape', 5.36, -0.3], ['tape', 5.36, 0.3], ['orb', 5.22, -0.65], ['orb', 5.95, 0.0], ['orb', 6.65, 0.4]], 0.85),
  ],
  3: [
    sc(0.95, 0.95, 0.3, [['orb', 1.0, -0.62], ['orb', 1.68, 0.0], ['orb', 2.36, 0.62], ['tape', 3.16, 0.0], ['orb', 3.05, -0.28], ['orb', 3.82, 0.3], ['orb', 4.5, 0.6], ['tape', 5.26, -0.6], ['tape', 5.26, 0.6], ['orb', 5.0, 0.0], ['orb', 5.72, -0.5], ['orb', 6.42, 0.45], ['orb', 7.1, 0.0]], 0.8),
    sc(0.95, 0.95, 0.3, [['orb', 1.0, -0.55], ['orb', 1.68, 0.32], ['orb', 1.86, 0.52], ['orb', 2.66, -0.3], ['tape', 3.46, 0.5], ['orb', 3.3, -0.45], ['orb', 4.1, 0.2], ['orb', 4.78, 0.7], ['tape', 5.6, -0.5], ['tape', 5.6, 0.55], ['orb', 5.46, 0.0], ['orb', 6.16, 0.45], ['orb', 6.84, -0.45]], 0.8),
  ],
};

function smooth(t) {
  return t * t * (3 - 2 * t);
}
