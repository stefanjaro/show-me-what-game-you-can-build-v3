import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Particles, addSkyDome, addLights, makeNebula, makeStarfield, makeStylizedPlanet, makeGlowSprite, makeCylinderBetween } from './fx.js';
import {
  PAL, clamp, lerp, damp, rand, pick, TAU, mulberry32, shuffle, ease, formatClock,
  makeLabelTexture, glowTexture,
} from './utils.js';

const LANE = 2.1;
const LANE_X = [-4.2, -2.1, 0, 2.1, 4.2];
const TRACK_LEN = 1460;
const DEADLINE = 54.0;
const BASE_SPEED = 25.5;
const MAX_SPEED = 33.5;
const BOOST_MULT = 1.56;
const AHEAD = 128;
const PLAYER_HALF = 0.42;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.08, ...opts });
}
function emat(color, intensity = 1.6) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0 });
}
function smooth(t) {
  return t * t * (3 - 2 * t);
}

function buildTrackTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0, '#1a1048');
  bg.addColorStop(0.08, '#110b32');
  bg.addColorStop(0.5, '#0d092b');
  bg.addColorStop(0.92, '#110b32');
  bg.addColorStop(1, '#1a1048');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 1024);
  for (let l = 0; l < 5; l++) {
    const x0 = 18 + l * 95.2;
    if (l % 2 === 0) {
      ctx.fillStyle = 'rgba(84, 230, 255, 0.04)';
      ctx.fillRect(x0, 0, 95.2, 1024);
    }
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = 112 + i * 96;
    for (let y = 0; y < 1024; y += 128) {
      const g = ctx.createLinearGradient(0, y, 0, y + 72);
      g.addColorStop(0, 'rgba(160, 225, 255, 0)');
      g.addColorStop(0.3, 'rgba(160, 225, 255, 0.6)');
      g.addColorStop(0.8, 'rgba(160, 225, 255, 0.6)');
      g.addColorStop(1, 'rgba(160, 225, 255, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x, y + 66);
      ctx.stroke();
    }
  }
  for (let y = 64; y < 1024; y += 128) {
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, 'rgba(84, 230, 255, 0.08)');
    g.addColorStop(0.12, 'rgba(84, 230, 255, 0.46)');
    g.addColorStop(0.5, 'rgba(255, 244, 220, 0.16)');
    g.addColorStop(0.88, 'rgba(255, 99, 199, 0.46)');
    g.addColorStop(1, 'rgba(255, 99, 199, 0.08)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(498, y);
    ctx.stroke();
  }
  const edgeL = ctx.createLinearGradient(0, 0, 36, 0);
  edgeL.addColorStop(0, 'rgba(84,230,255,0.98)');
  edgeL.addColorStop(0.35, 'rgba(84,230,255,0.42)');
  edgeL.addColorStop(1, 'rgba(84,230,255,0)');
  ctx.fillStyle = edgeL;
  ctx.fillRect(0, 0, 36, 1024);
  const edgeR = ctx.createLinearGradient(476, 0, 512, 0);
  edgeR.addColorStop(0, 'rgba(255,99,199,0)');
  edgeR.addColorStop(0.65, 'rgba(255,99,199,0.42)');
  edgeR.addColorStop(1, 'rgba(255,99,199,0.98)');
  ctx.fillStyle = edgeR;
  ctx.fillRect(476, 0, 36, 1024);
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.28)';
  ctx.lineWidth = 7;
  for (let y = 180; y < 1024; y += 256) {
    ctx.beginPath();
    ctx.moveTo(226, y + 26);
    ctx.lineTo(256, y);
    ctx.lineTo(286, y + 26);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 13);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildFloor() {
  const tex = buildTrackTexture();
  const geo = new THREE.PlaneGeometry(11.5, 300, 1, 1);
  const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.97, fog: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.015, -122);
  mesh.renderOrder = -1;
  mesh.userData.tex = tex;
  return mesh;
}

function buildShip() {
  const g = new THREE.Group();
  const bodyMat = mat(0xff5d5d, { roughness: 0.38, metalness: 0.25 });
  const cream = mat(0xfff4dc, { roughness: 0.55 });
  const dark = mat(0x1b1540, { roughness: 0.55 });
  const cyan = emat(0x54e6ff, 2.0);
  const gold = emat(0xffd23f, 2.0);
  const skin = mat(0xf4c79d, { roughness: 0.75 });
  const hair = mat(0x6d3d29, { roughness: 0.85 });
  const suit = mat(0x26356f, { roughness: 0.72 });
  const chrome = mat(0xbfc8ee, { roughness: 0.25, metalness: 0.65 });

  const wheelGeo = new THREE.TorusGeometry(0.29, 0.085, 10, 24);
  const hubGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.12, 14);
  for (const z of [-0.42, 0.4]) {
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.position.set(0, 0.36, z);
    g.add(wheel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.03, 6, 24), cyan);
    rim.position.set(0, 0.36, z + (z > 0 ? 0.08 : -0.08));
    g.add(rim);
    const hub = new THREE.Mesh(hubGeo, chrome);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0.36, z);
    g.add(hub);
  }
  const hull = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.32, 1.02, 3, 0.12), bodyMat);
  hull.position.set(0, 0.63, 0.0);
  g.add(hull);
  const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.08, 0.56, 2, 0.03), cream);
  stripe.position.set(0, 0.66, -0.06);
  g.add(stripe);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.12, 0.48, 3, 0.05), dark);
  seat.position.set(0, 0.85, 0.12);
  g.add(seat);
  const front = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), bodyMat);
  front.scale.set(1, 0.9, 1.15);
  front.position.set(0, 0.72, -0.5);
  g.add(front);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), gold);
  headlight.position.set(0, 0.76, -0.68);
  g.add(headlight);
  const headGlow = makeGlowSprite(0xffd23f, 1.1, 0.75);
  headGlow.position.set(0, 0.76, -0.7);
  g.add(headGlow);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.4, 8), chrome);
  stem.position.set(0, 0.99, -0.36);
  stem.rotation.x = -0.25;
  g.add(stem);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.98, 8), chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.14, -0.41);
  g.add(bar);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 8), dark);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * 0.43, 1.14, -0.41);
    g.add(grip);
  }

  // thruster
  const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.44, 12), dark);
  thruster.rotation.x = Math.PI / 2;
  thruster.position.set(0, 0.6, 0.62);
  g.add(thruster);
  const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.66, 10), new THREE.MeshBasicMaterial({ color: 0x54e6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flame1.rotation.x = -Math.PI / 2;
  flame1.position.set(0, 0.6, 1.02);
  g.add(flame1);
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42, 8), new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flame2.rotation.x = -Math.PI / 2;
  flame2.position.set(0, 0.6, 0.94);
  g.add(flame2);
  const thrusterGlow = makeGlowSprite(0x54e6ff, 1.3, 0.38);
  thrusterGlow.position.set(0, 0.62, 0.82);
  g.add(thrusterGlow);

  // Gary (seen from behind)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 5, 12), suit);
  torso.position.set(0, 1.05, 0.1);
  torso.rotation.x = 0.12;
  g.add(torso);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 18), cream);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.29, 0.06);
  g.add(collar);
  for (const sx of [-1, 1]) {
    const arm = makeCylinderBetween([sx * 0.25, 1.12, 0.06], [sx * 0.4, 1.14, -0.35], 0.07, suit, 8);
    g.add(arm);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), suit);
    shoulder.position.set(sx * 0.25, 1.12, 0.06);
    g.add(shoulder);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin);
    hand.position.set(sx * 0.41, 1.14, -0.38);
    g.add(hand);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), skin);
    ear.position.set(sx * 0.215, 1.48, 0.04);
    g.add(ear);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.14, 10), skin);
  neck.position.set(0, 1.36, 0.07);
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 16), skin);
  head.position.set(0, 1.53, 0.06);
  g.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.232, 20, 12, 0, TAU, 0, Math.PI * 0.66), hair);
  hairCap.position.set(0, 1.55, 0.075);
  hairCap.rotation.x = -0.42;
  g.add(hairCap);
  const curl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), hair);
  curl.position.set(0.04, 1.71, -0.03);
  g.add(curl);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 8, 28), gold);
  halo.position.set(0, 1.87, 0.06);
  halo.rotation.x = Math.PI / 2 - 0.16;
  g.add(halo);
  const haloGlow = makeGlowSprite(0xffd23f, 1.25, 0.3);
  haloGlow.position.set(0, 1.88, 0.06);
  g.add(haloGlow);

  // briefcase with the loaner star
  const brief = new THREE.Group();
  brief.position.set(0.6, 0.9, 0.94);
  brief.scale.setScalar(0.84);
  brief.rotation.z = -0.08;
  const leather = mat(0x8d5b38, { roughness: 0.72 });
  const caseMesh = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.44, 0.2, 3, 0.06), leather);
  brief.add(caseMesh);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.065, 0.22, 2, 0.025), gold);
  trim.position.y = 0.0;
  brief.add(trim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 16, Math.PI), mat(0xffd23f, { roughness: 0.35, metalness: 0.4 }));
  handle.position.y = 0.24;
  brief.add(handle);
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb01e, emissiveIntensity: 1.9, roughness: 0.3 }));
  emblem.position.z = 0.115;
  brief.add(emblem);
  const briefGlow = makeGlowSprite(0xffd23f, 1.15, 0.32);
  briefGlow.position.z = 0.18;
  brief.add(briefGlow);
  g.add(brief);

  const underGlow = makeGlowSprite(0x54e6ff, 1.9, 0.2);
  underGlow.position.set(0, 0.2, 0.2);
  g.add(underGlow);

  g.userData = { flame1, flame2, thrusterGlow, halo, haloGlow, brief, emblem, briefGlow, underGlow, headGlow };
  return g;
}

function buildHazard(variant, rng = Math.random) {
  const g = new THREE.Group();
  const glowRed = makeGlowSprite(0xff5d5d, 1.9, 0.32);
  glowRed.position.z = -0.15;
  let spin = 0.7;
  let bob = 0.08;
  if (variant === 'astro') {
    const cols = [0x6c5fa3, 0x7e5b95, 0x55508f, 0x8a6292];
    const base = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), mat(pick(cols), { roughness: 0.95, flatShading: true }));
    const deform = 0.86 + rng() * 0.3;
    base.scale.set(deform, 0.9 + rng() * 0.22, 0.92);
    g.add(base);
    for (let i = 0; i < 3; i++) {
      const chunk = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14 + rng() * 0.14, 0), mat(pick(cols), { roughness: 1, flatShading: true }));
      const a = rng() * TAU;
      chunk.position.set(Math.cos(a) * (0.55 + rng() * 0.25), Math.sin(a) * (0.4 + rng() * 0.3), (rng() - 0.5) * 0.6);
      chunk.userData.orbit = { a, r: 0.62 + rng() * 0.2, speed: (rng() - 0.5) * 1.4 };
      g.add(chunk);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.025, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff5d5d, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    rim.rotation.x = 1.1;
    rim.rotation.y = 0.4;
    g.add(rim);
    spin = 0.5 + rng() * 0.5;
  } else if (variant === 'satellite') {
    const bodyColor = pick([0x5b2c74, 0x4a3b92, 0x7a2f63]);
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.62, 0.56, 3, 0.14), mat(bodyColor, { roughness: 0.45, metalness: 0.35 }));
    g.add(body);
    const panelMat = mat(0x2b5dd8, { roughness: 0.35, metalness: 0.3, emissive: 0x173a8f, emissiveIntensity: 0.6 });
    const panelTrim = emat(0xffd23f, 1.0);
    for (const sx of [-1, 1]) {
      const panel = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.68, 0.08, 2, 0.04), panelMat);
      panel.position.set(sx * 1.18, 0, -0.05);
      g.add(panel);
      for (const dy of [-0.2, 0.0, 0.2]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.045, 0.03), panelTrim);
        line.position.set(sx * 1.18, dy, 0.0);
        g.add(line);
      }
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8), mat(0xbfc8ee, { metalness: 0.6, roughness: 0.3 }));
      strut.rotation.z = Math.PI / 2;
      strut.position.set(sx * 0.68, 0, 0);
      g.add(strut);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), emat(0xff5d5d, 2.2));
    eye.scale.z = 0.55;
    eye.position.set(0, 0.02, 0.29);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mat(0x1b1540));
    pupil.scale.z = 0.5;
    pupil.position.set(0, 0.02, 0.39);
    g.add(pupil);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), mat(0xbfc8ee, { metalness: 0.6, roughness: 0.3 }));
    antenna.position.set(-0.28, 0.44, 0);
    g.add(antenna);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), emat(0xff5d5d, 2.4));
    tip.position.set(-0.28, 0.63, 0);
    g.add(tip);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8, 0, TAU, 0, Math.PI / 2), mat(0xbfc8ee, { metalness: 0.6, roughness: 0.3 }));
    dish.rotation.x = Math.PI;
    dish.position.set(0.26, 0.34, 0);
    g.add(dish);
    spin = 0.012;
    bob = 0.05;
    glowRed.scale.setScalar(3.4);
    glowRed.material.opacity = 0.2;
  } else if (variant === 'cone') {
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.16, 0.86, 2, 0.06), mat(0x241a55, { roughness: 0.6 }));
    base.position.y = -0.56;
    g.add(base);
    const coneMat = emat(0xff7a2f, 0.55);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.16, 18), coneMat);
    cone.position.y = 0.06;
    g.add(cone);
    for (const y of [-0.22, 0.14]) {
      const factor = 1 - (y + 0.52) / 1.16;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * factor + 0.012, 0.5 * factor + 0.035, 0.16, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xfff4dc, emissiveIntensity: 0.9, roughness: 0.5, side: THREE.DoubleSide }));
      band.position.y = y;
      g.add(band);
    }
    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pulseRing.rotation.x = Math.PI / 2;
    pulseRing.position.y = -0.45;
    pulseRing.userData.pulse = true;
    g.add(pulseRing);
    spin = 0.35;
    bob = 0.1;
  } else if (variant === 'goose') {
    const feather = mat(0xf4f1ff, { roughness: 0.7 });
    const feather2 = mat(0xcfd6ff, { roughness: 0.75 });
    const orange = emat(0xff8a3d, 0.6);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), feather);
    body.scale.set(1.0, 0.82, 1.25);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 8), feather2);
    tail.rotation.x = Math.PI / 2 + 0.5;
    tail.position.set(0, 0.14, 0.56);
    g.add(tail);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.5, 10), feather);
    neck.position.set(0, 0.34, -0.32);
    neck.rotation.x = 0.3;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), feather);
    head.position.set(0, 0.64, -0.44);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 10), orange);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, 0.6, -0.72);
    g.add(beak);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mat(0x1b1540));
      eye.position.set(sx * 0.1, 0.72, -0.62);
      g.add(eye);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), feather2);
      wing.scale.set(0.28, 0.16, 1.05);
      wing.position.set(sx * 0.48, 0.1, 0.05);
      wing.rotation.z = sx * -0.25;
      wing.userData.wing = sx;
      g.add(wing);
    }
    const helmet = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 18, Math.PI), new THREE.MeshBasicMaterial({ color: 0x54e6ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    helmet.position.set(0, 0.64, -0.46);
    helmet.rotation.x = 0.15;
    helmet.rotation.z = 0.0;
    g.add(helmet);
    spin = 0.0;
    bob = 0.14;
  }
  g.add(glowRed);
  g.userData.spin = spin;
  g.userData.bob = bob;
  g.userData.variant = variant;
  g.userData.phase = rng() * TAU;
  g.userData.glowRed = glowRed;
  g.userData.hit = false;
  return g;
}

function buildStarMesh() {
  const g = new THREE.Group();
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.33, 0), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb01e, emissiveIntensity: 2.4, roughness: 0.25, metalness: 0.1 }));
  star.scale.set(1, 1.32, 1);
  g.add(star);
  const glow = makeGlowSprite(0xffd23f, 1.55, 0.55);
  g.add(glow);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.022, 6, 20), new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  ring.rotation.x = 1.0;
  g.add(ring);
  g.userData.star = star;
  g.userData.ring = ring;
  return g;
}

function buildRingPickup() {
  const g = new THREE.Group();
  const cyan = new THREE.MeshStandardMaterial({ color: 0x54e6ff, emissive: 0x54e6ff, emissiveIntensity: 2.2, roughness: 0.3 });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.085, 10, 36), cyan);
  g.add(torus);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 8, 30), new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xfff4dc, emissiveIntensity: 1.6, roughness: 0.3 }));
  g.add(inner);
  const glow = makeGlowSprite(0x54e6ff, 3.0, 0.4);
  glow.position.z = -0.05;
  g.add(glow);
  for (let i = 0; i < 3; i++) {
    const chev = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 3), new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    chev.rotation.z = Math.PI;
    chev.position.set((i - 1) * 0.36, 0, 0.05);
    g.add(chev);
  }
  g.userData.torus = torus;
  g.userData.inner = inner;
  return g;
}

function buildCoffeePickup() {
  const g = new THREE.Group();
  const mugMat = mat(0xfff4dc, { roughness: 0.4 });
  const bandMat = emat(0xff5d5d, 0.6);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.5, 18), mugMat);
  g.add(mug);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.305, 0.14, 18), bandMat);
  band.position.y = 0.04;
  g.add(band);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18), mat(0x4a2a16, { roughness: 0.4 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.253;
  g.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 18), mugMat);
  handle.position.set(0.36, 0.0, 0);
  g.add(handle);
  for (let i = 0; i < 3; i++) {
    const steam = makeGlowSprite(0xfff4dc, 0.5, 0.55);
    steam.position.set((i - 1) * 0.12, 0.48 + i * 0.06, 0);
    g.add(steam);
  }
  const glow = makeGlowSprite(0xffb01e, 2.5, 0.5);
  displayGlow(g, glow);
  g.userData.steam = g.children.filter((c) => c.isSprite && c !== glow);
  return g;
}
function displayGlow(g, glow) {
  glow.position.z = -0.2;
  g.add(glow);
  g.userData.glow = glow;
}

function buildSleepySun() {
  const g = new THREE.Group();
  const sunMat = new THREE.MeshStandardMaterial({ color: 0xffa63d, emissive: 0xff6a12, emissiveIntensity: 0.82, roughness: 0.56, flatShading: true, metalness: 0.0 });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 3), sunMat);
  g.add(ball);
  const spotMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.55 });
  for (const [a, b, r] of [[-2.2, 2.6, 0.55], [2.6, 2.2, 0.42], [1.6, -2.7, 0.5], [-3.0, -1.7, 0.36]]) {
    const z = Math.sqrt(Math.max(0, 4.4 * 4.4 - a * a - b * b));
    const spot = new THREE.Mesh(new THREE.CircleGeometry(r, 14), spotMat);
    spot.position.set(a, b + 0.0, z + 0.03);
    spot.rotation.y = Math.atan2(a, z);
    spot.rotation.x = -Math.atan2(b, z);
    g.add(spot);
  }
  const glow = makeGlowSprite(0xff8a3d, 17, 0.34);
  glow.position.z = -0.5;
  g.add(glow);

  const rays = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const col = i % 2 === 0 ? 0xffd23f : 0xffb01e;
    const ray = new THREE.Mesh(
      new THREE.ConeGeometry(i % 2 === 0 ? 0.46 : 0.32, i % 2 === 0 ? 2.2 : 1.55, 4),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, fog: false })
    );
    ray.position.set(Math.cos(a) * 5.7, Math.sin(a) * 5.7, -0.3);
    ray.rotation.z = a - Math.PI / 2;
    rays.add(ray);
  }
  rays.scale.setScalar(0.001);
  rays.visible = false;
  g.add(rays);

  const faceMat = mat(0x672e14, { roughness: 0.9 });
  const closedL = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.095, 8, 20, Math.PI), faceMat);
  closedL.position.set(-1.5, 0.55, 4.08);
  closedL.rotation.z = Math.PI;
  closedL.scale.set(1.1, 0.72, 1);
  g.add(closedL);
  const closedR = closedL.clone();
  closedR.position.x = 1.5;
  g.add(closedR);

  const openEyes = new THREE.Group();
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc, fog: false });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x3a190b, fog: false });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), eyeWhiteMat);
    eye.scale.set(1, 1.08, 0.45);
    eye.position.set(sx * 1.5, 0.6, 4.02);
    openEyes.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), pupilMat);
    pupil.scale.set(1, 1.1, 0.5);
    pupil.position.set(sx * 1.42, 0.56, 4.2);
    openEyes.add(pupil);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eyeWhiteMat);
    shine.position.set(sx * 1.36, 0.68, 4.3);
    openEyes.add(shine);
  }
  openEyes.visible = false;
  g.add(openEyes);

  const mouthSleep = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), faceMat);
  mouthSleep.scale.set(0.82, 0.95, 0.3);
  mouthSleep.position.set(0, -1.02, 4.17);
  g.add(mouthSleep);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.1, 8, 22, Math.PI), faceMat);
  smile.position.set(0, -0.55, 4.08);
  smile.rotation.z = Math.PI;
  smile.visible = false;
  g.add(smile);
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff7b8a, transparent: true, opacity: 0.45, fog: false });
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.56, 16), cheekMat);
    cheek.position.set(sx * 2.65, -0.55, 3.5);
    cheek.rotation.y = sx * 0.52;
    g.add(cheek);
  }

  const zzzMat = new THREE.SpriteMaterial({ map: makeLabelTexture('z  z  Z', { width: 384, height: 160, font: '700 92px Bowlby One, Impact, sans-serif', color: '#fff4dc' }), transparent: true, opacity: 0.9, depthWrite: false, fog: false });
  const zzz = new THREE.Sprite(zzzMat);
  zzz.position.set(5.6, 5.3, 0.2);
  zzz.scale.set(5.6, 2.3, 1);
  g.add(zzz);

  const light = new THREE.PointLight(0xffb01e, 0, 80, 1.8);
  light.position.set(0, 0, 5);
  g.add(light);
  g.userData = { sunMat, ball, rays, closedL, closedR, openEyes, mouthSleep, smile, zzz, glow, light };
  return g;
}

function buildBillboard(text, sub, c1, c2) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const ctx = c.getContext('2d');
  const grd = ctx.createLinearGradient(0, 0, 512, 224);
  grd.addColorStop(0, c1);
  grd.addColorStop(1, c2);
  ctx.fillStyle = '#0d0829';
  ctx.fillRect(0, 0, 512, 224);
  ctx.fillStyle = grd;
  ctx.fillRect(8, 8, 496, 208);
  ctx.strokeStyle = 'rgba(255,244,220,0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 200);
  ctx.fillStyle = '#0d0829';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 46px Bowlby One, Impact, sans-serif';
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 15) {
      lines.push(cur.trim());
      cur = w;
    } else cur += ' ' + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  const startY = 82 - (lines.length - 1) * 26;
  lines.forEach((l, i) => ctx.fillText(l, 256, startY + i * 52));
  ctx.font = '700 22px Outfit, sans-serif';
  ctx.fillStyle = 'rgba(13,8,41,0.78)';
  ctx.fillText(sub, 256, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const g = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.45), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, side: THREE.DoubleSide }));
  g.add(plane);
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 6), new THREE.MeshStandardMaterial({ color: 0x3b2c7a, roughness: 0.6 }));
    strut.position.set(sx * 2.2, -1.7, -0.05);
    g.add(strut);
  }
  g.userData.tex = tex;
  return g;
}

export class Act1 {
  constructor(game) {
    this.game = game;
    this.bloomStrength = 0.64;
    this.bloomRadius = 0.62;
    this.bloomThreshold = 0.58;
    this.scene = null;
    this.camera = null;
    this.phase = 'preview';
    this.D = 0;
    this.elapsed = 0;
    this.timeLeft = DEADLINE;
    this.hearts = 3;
    this.boostMeter = 100;
    this.stars = 0;
    this.finishT = 0;
    this.finishCalled = false;
    this.shake = 0;
    this.invuln = 0;
    this.nextEvent = 0;
    this.boostBtnHeld = false;
    this.keyBoost = false;
    this.keys = new Set();
    this.activeTouch = null;
    this.dragStartX = 0;
    this.dragStartTarget = 0;
    this.trailAcc = 0;
    this.radio = {};
    this.firstRing = false;
    this.camBase = new THREE.Vector3(0, 3.5, 7.8);
    this.lookBase = new THREE.Vector3(0, 0.9, -9);
    this.viewHalfW = 6.4;
    this.dragGain = 0.05;
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();

    this._onPointerDown = (e) => this.onPointerDown(e);
    this._onPointerMove = (e) => this.onPointerMove(e);
    this._onPointerUp = (e) => this.onPointerUp(e);
    this._onKeyDown = (e) => this.onKeyDown(e);
    this._onKeyUp = (e) => this.onKeyUp(e);
  }

  canPlay() {
    return this.phase === 'play' && this.game.state === 'playing' && !this.game.paused;
  }

  mount() {
    const scene = new THREE.Scene();
    this.scene = scene;
    scene.fog = new THREE.FogExp2(0x1a0f45, 0.0042);
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 560);

    addSkyDome(scene, 0x07051f, 0x3a156e, 520);
    this.starsFar = makeStarfield({ count: 820, rMin: 55, rMax: 200, size: 1.45, seed: 13 });
    scene.add(this.starsFar);
    this.starsNear = makeStarfield({ count: 180, rMin: 20, rMax: 55, size: 0.6, seed: 29, colors: [0xffffff, 0x9fe8ff, 0xffe8a8] });
    scene.add(this.starsNear);
    const n1 = makeNebula(0xff4fc3, 110, 0.24);
    n1.position.set(-55, 25, -170);
    scene.add(n1);
    const n2 = makeNebula(0x3f7dff, 120, 0.28);
    n2.position.set(62, 4, -190);
    scene.add(n2);
    const n3 = makeNebula(0xffb01e, 70, 0.14);
    n3.position.set(10, 38, -200);
    scene.add(n3);

    addLights(scene, {
      hemiSky: 0x9aa8ff,
      hemiGround: 0x341b6e,
      hemiIntensity: 1.2,
      keyColor: 0xfff1dc,
      keyIntensity: 2.2,
      keyPos: [5, 9, 7],
      rimColor: 0xff63c7,
      rimIntensity: 1.4,
      rimPos: [-6, 3, -3],
    });

    this.floor = buildFloor();
    scene.add(this.floor);

    const railMats = [
      new THREE.MeshBasicMaterial({ color: 0x54e6ff, transparent: true, opacity: 0.85, fog: true }),
      new THREE.MeshBasicMaterial({ color: 0xff63c7, transparent: true, opacity: 0.85, fog: true }),
    ];
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 302), railMats[sx < 0 ? 0 : 1]);
      rail.position.set(sx * 5.86, 0.36, -122);
      scene.add(rail);
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 302), railMats[sx < 0 ? 0 : 1].clone());
      rail2.material.opacity = 0.35;
      rail2.position.set(sx * 6.02, 1.3, -122);
      scene.add(rail2);
    }

    // moving neon arches
    this.arches = [];
    const archCols = [0x54e6ff, 0xffd23f, 0xff63c7];
    for (let i = 0; i < 9; i++) {
      const col = archCols[i % 3];
      const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.62, fog: false });
      const ag = new THREE.Group();
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.4, 0.12), m);
        post.position.set(sx * 5.82, 2.7, 0);
        ag.add(post);
        const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), m);
        node.position.set(sx * 5.82, 5.4, 0);
        ag.add(node);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(11.75, 0.12, 0.12), m);
      beam.position.set(0, 5.4, 0);
      ag.add(beam);
      scene.add(ag);
      this.arches.push({ g: ag, offset: i * 40, period: 360 });
    }

    // side planets
    const propDefs = [
      { x: -21, y: 6.5, phase: 30, period: 500, colors: [0x6b3fd4, 0xff7bd8, 0xffd1f4], r: 4.1, bands: true, seed: 3, ring: 0xffd23f },
      { x: 23, y: 2.0, phase: 170, period: 560, colors: [0x1e6ea8, 0x35d6b4, 0xc8ffe0], r: 3.3, seed: 9, ring: 0x54e6ff },
      { x: -18, y: -2.0, phase: 295, period: 470, colors: [0xb24a2e, 0xff9a4d, 0xffe0a8], r: 1.9, seed: 5 },
      { x: 27, y: 10.5, phase: 350, period: 600, colors: [0x4031a8, 0x7b6bff, 0xe0dcff], r: 4.6, seed: 7, bands: true },
      { x: -27, y: 12.0, phase: 100, period: 540, colors: [0x8a2f92, 0xe35fd0, 0xffc7f3], r: 2.9, seed: 12 },
      { x: 19, y: 8.8, phase: 235, period: 510, colors: [0x1a8c7e, 0x5df2c4, 0xe8fff4], r: 2.5, seed: 15 },
      { x: -24, y: 1.0, phase: 410, period: 580, colors: [0xb68327, 0xffd23f, 0xfff3b8], r: 3.5, seed: 21, ring: 0xff8fd4 },
      { x: 29, y: -2.5, phase: 70, period: 520, colors: [0x394cc0, 0x67a3ff, 0xd6e9ff], r: 2.2, seed: 25 },
    ];
    this.sideProps = propDefs.map((d) => {
      const g = new THREE.Group();
      const p = makeStylizedPlanet(d.r, { colors: d.colors, detail: 3, seed: d.seed, bands: !!d.bands, roughness: 0.9 });
      g.add(p);
      const halo = makeGlowSprite(d.colors[1], d.r * 3.2, 0.2);
      g.add(halo);
      if (d.ring) {
        const rg = new THREE.Group();
        rg.rotation.set(1.25, 0.25, 0.35);
        for (const [rr, tube, op] of [[d.r * 1.5, 0.07, 0.75], [d.r * 1.75, 0.035, 0.5]]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, tube, 6, 72), new THREE.MeshBasicMaterial({ color: d.ring, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
          rg.add(ring);
        }
        g.add(rg);
        g.userData.ring = rg;
      }
      g.position.set(d.x, d.y, -50);
      g.scale.setScalar(1);
      scene.add(g);
      g.userData.prop = d;
      return g;
    });

    // billboards
    const bbDefs = [
      ['NEXT EXIT: SUNRISE', 'omnicosmos cosmic highways', '#ffd23f', '#ff8a3d'],
      ['LAST COFFEE BEFORE HEAT DEATH', 'open 24 billion years', '#ff63c7', '#b04bff'],
      ['OMNICOSMOS: WE OWN EVERYTHING', 'including the concept of Tuesday', '#54e6ff', '#4b8bff'],
      ['CAUTION: SPACE GEESE', 'they have strong opinions', '#fff4dc', '#ffd23f'],
      ['SUN-SATIONAL LOANER STARS', 'no credit check · no refunds', '#6ff2c1', '#54e6ff'],
      ['ASK ABOUT OUR MOON FINANCING', 'low monthly payments*', '#ff8a3d', '#ff5d5d'],
    ];
    this.billboards = bbDefs.map(([t, s, c1, c2], i) => {
      const g = buildBillboard(t, s, c1, c2);
      const d = { x: (i % 2 === 0 ? -1 : 1) * (12.6 + (i % 3) * 1.4), y: 4.8 + (i % 3) * 1.1, phase: 80 + i * 95, period: 590 };
      g.position.set(d.x, d.y, -100);
      g.userData.d = d;
      scene.add(g);
      return g;
    });

    this.dynamic = new THREE.Group();
    scene.add(this.dynamic);
    this.active = [];

    this.player = buildShip();
    scene.add(this.player);
    this.player.userData.brief.visible = true;

    this.sunDest = buildSleepySun();
    this.sunDest.visible = false;
    scene.add(this.sunDest);

    // delivery star
    this.deliveryStar = new THREE.Group();
    const ds = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffd23f, emissiveIntensity: 2.6 }));
    ds.scale.set(1, 1.3, 1);
    this.deliveryStar.add(ds);
    const dglow = makeGlowSprite(0xffd23f, 3.0, 0.85);
    this.deliveryStar.add(dglow);
    this.deliveryStar.visible = false;
    scene.add(this.deliveryStar);

    this.flashSprite = makeGlowSprite(0xfff4dc, 1, 0);
    scene.add(this.flashSprite);

    this.particles = new Particles(scene, this.camera, { max: 560 });
    this.events = this._buildEvents();
    this._bindInput();
    this._resetRun();
    this.phase = 'preview';
    this.D = 0;
  }

  _buildEvents() {
    const rng = mulberry32(0xa11ce7);
    const events = [];
    const stopS = TRACK_LEN - 82;
    let s = 74;
    let prevSafe = 2;
    let prevRowS = 48;
    let row = 0;
    const coffeeAt = [0.2, 0.44, 0.67, 0.86];
    let coffeeIdx = 0;
    while (s < stopS) {
      const prog = s / TRACK_LEN;
      const tier = Math.min(4, Math.floor(prog * 5));
      const r = rng();
      let step;
      if (r < 0.26) step = 0;
      else if (r < 0.72) step = rng() < 0.5 ? -1 : 1;
      else step = rng() < 0.5 ? -2 : 2;
      let safe = clamp(prevSafe + step, 0, 4);
      const kChoices = [1, 2, 2, 3, 3, 4];
      let k = kChoices[Math.min(kChoices.length - 1, tier + (rng() < 0.32 ? 1 : 0))];
      if (k === 4) {
        if (Math.abs(safe - prevSafe) > 1) safe = clamp(prevSafe + Math.sign(safe - prevSafe), 0, 4);
      }
      if (safe === prevSafe && step !== 0) {
        // keep step intent when clamped
      }
      const others = [0, 1, 2, 3, 4].filter((l) => l !== safe);
      shuffle(others, rng);
      const blocked = others.slice(0, k).sort((a, b) => a - b);
      let li = 0;
      let liCount = 0;
      const merged = [false, false, false, false, false];
      while (li < blocked.length) {
        if (li + 1 < blocked.length && blocked[li + 1] === blocked[li] + 1 && rng() < (tier >= 1 ? 0.44 : 0.22)) {
          const l = blocked[li];
          events.push({ s, kind: 'hazard', variant: 'satellite', x: (LANE_X[l] + LANE_X[l + 1]) / 2, halfW: LANE * 0.5 + 0.82, lane: l, span: 2, row });
          li += 2;
        } else {
          const l = blocked[li];
          const pool = tier === 0 ? ['astro', 'astro', 'cone'] : tier === 1 ? ['astro', 'astro', 'cone', 'goose'] : ['astro', 'astro', 'goose', 'cone', 'goose'];
          const variant = pool[Math.floor(rng() * pool.length)];
          const halfW = variant === 'goose' ? 0.96 : variant === 'cone' ? 0.78 : 0.86;
          events.push({ s: s + (rng() - 0.5) * 1.6, kind: 'hazard', variant, x: LANE_X[l], halfW, lane: l, span: 1, row });
          li += 1;
        }
        liCount++;
      }
      // star trail leading through the safe lane
      const startS = prevRowS + 5.0;
      const endS = s - 2.6;
      if (endS > startS + 2) {
        const count = 4;
        for (let i = 0; i < count; i++) {
          const tt = (i + 0.5) / count;
          const ss = startS + (endS - startS) * tt;
          const lf = prevSafe + (safe - prevSafe) * smooth(tt);
          events.push({ s: ss, kind: 'star', x: (lf - 2) * LANE });
        }
      }
      // optional slipstream ring right in the safe gap
      if (row > 1 && rng() < (tier >= 2 ? 0.34 : 0.22)) {
        events.push({ s: s - 0.4, kind: 'ring', x: LANE_X[safe] });
      }
      // coffee top-ups
      if (coffeeIdx < coffeeAt.length && prog > coffeeAt[coffeeIdx]) {
        events.push({ s: s - 7.4, kind: 'coffee', x: LANE_X[safe] });
        coffeeIdx++;
      }
      prevSafe = safe;
      prevRowS = s;
      const spacingBase = [17, 15.6, 14.2, 12.8, 11.6][tier];
      s += spacingBase + (k === 4 ? 2.8 : 0) + (rng() - 0.5) * 1.6 + (Math.abs(safe - prevSafe) >= 2 ? 1.0 : 0);
      row++;
    }
    // closing trail into the sun
    for (let i = 0; i < 7; i++) {
      events.push({ s: stopS + 4 + i * 5.2, kind: 'star', x: Math.sin(i * 0.8) * 1.2 });
    }
    events.sort((a, b) => a.s - b.s);
    return events;
  }

  resize(w, h) {
    if (!this.camera) return;
    const aspect = w / h;
    const portrait = aspect < 0.8;
    const fov = portrait ? 62 : 56;
    this.camera.fov = fov;
    this.camera.aspect = aspect;
    const tan = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(7.8, 6.45 / (tan * aspect));
    this.camBase.set(0, 3.5, d);
    this.lookBase.set(0, portrait ? 4.7 : 0.75, -9);
    this.camera.updateProjectionMatrix();
    this.viewHalfW = d * tan * aspect;
    this.dragGain = 9.2 / (0.48 * Math.max(240, w));
    this.dragGain = Math.min(this.dragGain, 0.12);
    if (this.particles) {
      const pr = this.game.renderer ? this.game.renderer.getPixelRatio() : 1;
      this.particles.setViewport(h * pr, fov);
    }
    this._applyCamera(0);
  }

  _applyCamera(shake = 0, zoom = 0, ox = 0, oy = 0) {
    if (!this.camera) return;
    const t = this.game.t || 0;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    this.camera.position.set(this.camBase.x + ox + sx, this.camBase.y + oy + sy, this.camBase.z - zoom);
    this.camera.lookAt(this.lookBase.x + ox * 0.35 + sx * 0.3, this.lookBase.y + oy * 0.35 + sy * 0.3, this.lookBase.z);
  }

  _setupHud() {
    const hud = this.game.hud;
    hud.begin({
      kicker: 'ACT I · STAR COURIER',
      name: 'THE SUN IS LATE',
      objective: '<b>Mission:</b> Deliver the loaner star. Dodge hazards, grab stardust, and hold <b>BOOST</b> to beat the deadline.',
      hearts: 3,
      meters: [
        { id: 'clock', label: 'SUNRISE DEADLINE', icon: 'clock', value: formatClock(DEADLINE, true), pct: 100, bar: 'coral' },
        { id: 'boost', label: 'COMET BOOST', icon: 'boost', value: '100%', pct: 100, bar: 'cyan', thin: true },
      ],
      extra: [{ id: 'stars', html: 'STARDUST <b>0</b>' }],
      actions: [{ id: 'boost', label: 'BOOST', sub: 'HOLD · SPACE', icon: 'boost', cls: 'cyan', aria: 'Hold to boost' }],
    });
    this.btnBoost = hud.actions.boost;
    if (this.btnBoost) {
      const down = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.canPlay()) return;
        this.boostBtnHeld = true;
        this.btnBoost.classList.add('is-down');
        try {
          this.btnBoost.setPointerCapture(e.pointerId);
        } catch (err) {
          /* ignore */
        }
      };
      const up = (e) => {
        this.boostBtnHeld = false;
        this.btnBoost.classList.remove('is-down');
      };
      this.btnBoost.addEventListener('pointerdown', down);
      this.btnBoost.addEventListener('pointerup', up);
      this.btnBoost.addEventListener('pointercancel', up);
      this.btnBoost.addEventListener('lostpointercapture', up);
      this.btnBoost.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  _resetRun() {
    this._clearDynamic();
    this.phase = 'play';
    this.D = 0;
    this.elapsed = 0;
    this.timeLeft = DEADLINE;
    this.hearts = 3;
    this.boostMeter = 100;
    this.stars = 0;
    this.finishT = 0;
    this.finishCalled = false;
    this.shake = 0;
    this.invuln = 0;
    this.nextEvent = 0;
    this.playerX = 0;
    this.targetX = 0;
    this.prevPlayerX = 0;
    this.lean = 0;
    this.trailAcc = 0;
    this.boostBtnHeld = false;
    this.keyBoost = false;
    this.boosting = false;
    this.wasBoosting = false;
    this.keys.clear();
    this.activeTouch = null;
    this.firstRing = false;
    this.radio = {};
    this._previewT = 0;
    if (this.player) {
      this.player.visible = true;
      this.player.position.set(0, 0, 0);
      this.player.rotation.set(0, 0, 0);
      this.player.userData.brief.visible = true;
      this.player.userData.brief.position.set(0.6, 0.9, 0.94);
      this.player.userData.emblem.visible = true;
      this.player.userData.briefGlow.material.opacity = 0.3;
    }
    if (this.deliveryStar) this.deliveryStar.visible = false;
    this.flashOn = 0;
    this.flashSprite.material.opacity = 0;
    this._resetSun();
    if (this.floor) this.floor.userData.tex.offset.y = 0;
    this._setupHud();
    this._updateDecor(0, 0);
    this._applyCamera(0);
  }

  _resetSun() {
    const s = this.sunDest;
    if (!s) return;
    s.visible = false;
    s.position.set(0, 2.6, -1000);
    s.scale.setScalar(1);
    const u = s.userData;
    u.sunMat.color.set(0xffa63d);
    u.sunMat.emissive.set(0xff6a12);
    u.sunMat.emissiveIntensity = 0.82;
    u.rays.visible = false;
    u.rays.scale.setScalar(0.001);
    u.closedL.visible = true;
    u.closedR.visible = true;
    u.openEyes.visible = false;
    u.mouthSleep.visible = true;
    u.smile.visible = false;
    u.zzz.visible = true;
    u.zzz.material.opacity = 0.9;
    u.glow.material.opacity = 0.34;
    u.glow.scale.setScalar(17);
    u.light.intensity = 0;
    s.userData.wake = 0;
  }

  begin() {
    this._resetRun();
    this.game.comms('Mouse, finger, or A / D to steer. Hold BOOST to beat the deadline. Planets are insured; you are not.', 'cheryl', 4.6);
  }

  retry() {
    this._resetRun();
    this.game.comms('Fresh moped. Fresh star. Same deadline. You’ve got this, Gary.', 'cheryl', 3.4);
  }

  onPause() {
    this.keys.clear();
    this.boostBtnHeld = false;
    this.keyBoost = false;
    this.activeTouch = null;
    if (this.btnBoost) this.btnBoost.classList.remove('is-down');
  }

  onFailStart() {
    this.onPause();
    this.phase = 'failed';
  }

  onCompleteStart() {
    this.phase = 'done';
    this.onPause();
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

  onPointerDown(e) {
    if (!this.canPlay()) return;
    if (e.pointerType === 'mouse') {
      this._pointerDirect(e);
      return;
    }
    if (this.activeTouch !== null) return;
    this.activeTouch = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartTarget = this.targetX;
    if (e.cancelable) e.preventDefault();
  }

  _pointerDirect(e) {
    const rect = this.game.rect;
    if (!rect || rect.width <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.targetX = clamp(nx * this.viewHalfW, -4.55, 4.55);
  }

  onPointerMove(e) {
    if (!this.canPlay()) return;
    if (e.pointerType === 'mouse') {
      this._pointerDirect(e);
    } else if (this.activeTouch === e.pointerId) {
      this.targetX = clamp(this.dragStartTarget + (e.clientX - this.dragStartX) * this.dragGain, -4.55, 4.55);
    }
  }

  onPointerUp(e) {
    if (this.activeTouch === e.pointerId) this.activeTouch = null;
  }

  onKeyDown(e) {
    const codes = ['Space', 'ShiftLeft', 'ShiftRight', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];
    if (!codes.includes(e.code)) return;
    if (!this.canPlay()) return;
    e.preventDefault();
    this.keys.add(e.code);
    this.keyBoost = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
    this.keyBoost = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  _clearDynamic() {
    if (!this.dynamic) {
      this.active = [];
      return;
    }
    for (const obj of this.active || []) {
      if (obj.mesh) this.dynamic.remove(obj.mesh);
    }
    this.dynamic.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.dynamic.clear();
    this.active = [];
  }

  _spawnEvent(ev) {
    const mesh = ev.kind === 'hazard' ? buildHazard(ev.variant, Math.random) : ev.kind === 'star' ? buildStarMesh() : ev.kind === 'ring' ? buildRingPickup() : buildCoffeePickup();
    this.dynamic.add(mesh);
    const obj = { ...ev, mesh, hit: false, phase: ev.s * 0.73 + (ev.x || 0), baseY: 0.9 + (ev.variant === 'goose' ? 0.1 : 0) };
    if (ev.kind === 'star') {
      obj.baseY = 1.18;
      mesh.scale.setScalar(0.9);
    } else if (ev.kind === 'ring') {
      obj.baseY = 1.05;
    } else if (ev.kind === 'coffee') {
      obj.baseY = 1.05;
      mesh.scale.setScalar(0.95);
    }
    mesh.position.set(ev.x, obj.baseY, this.D - ev.s);
    this.active.push(obj);
    return obj;
  }

  _removeActive(idx) {
    const obj = this.active[idx];
    if (!obj) return;
    this.dynamic.remove(obj.mesh);
    obj.mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.active.splice(idx, 1);
  }

  _hitHazard(hz) {
    if (!this.canPlay() || this.invuln > 0 || hz.hit) return;
    hz.hit = true;
    this.hearts = Math.max(0, this.hearts - 1);
    this.invuln = 1.65;
    this.timeLeft = Math.max(0, this.timeLeft - 1.0);
    this.shake = Math.max(this.shake, 0.55);
    this.game.hud.setHearts(this.hearts, 3);
    this.game.audio.sfx('hit');
    this.particles.burst(this.playerX, 1.05, 0.1, { count: 30, colors: [0xff5d5d, 0xffd23f, 0xfff4dc], speed: 8.5, size: 0.26, life: 0.7, gravity: 2.5, drag: 1.8 });
    this.game.floatTextWorld('-1 LIGHT', this._tmpV.set(this.playerX, 2.15, 0), 'coral');
    // nudge away from the thing you just hit
    const dir = this.playerX >= hz.x ? 1 : -1;
    this.targetX = clamp(this.targetX + dir * 0.35, -4.55, 4.55);
    if (this.hearts <= 0) {
      this._fail('light');
    } else if (this.timeLeft <= 0) {
      this._fail('time');
    }
  }

  _collectStar(obj) {
    this.stars += 1;
    this.game.audio.sfx('star');
    this.game.hud.setExtra('stars', `STARDUST <b>${this.stars}</b>`);
    this.particles.burst(obj.x, 1.2, 0.05, { count: 10, colors: [0xffd23f, 0xfff4dc, 0xffb01e], speed: 4.2, size: 0.19, life: 0.5, drag: 2.0 });
  }

  _collectRing(obj) {
    this.boostMeter = Math.min(100, this.boostMeter + 36);
    this.game.audio.sfx('ring');
    this.particles.burst(obj.x, 1.08, 0.05, { count: 24, colors: [0x54e6ff, 0xfff4dc, 0x6ff2c1], speed: 6.5, size: 0.22, life: 0.6, drag: 1.9 });
    this.game.floatTextWorld('SLIPSTREAM +BOOST', this._tmpV.set(obj.x, 2.1, 0), 'cyan');
    if (!this.firstRing) {
      this.firstRing = true;
      this.game.comms('Slipstream! Very aerodynamic. Very legal.', 'cheryl', 3.0);
    }
  }

  _collectCoffee(obj) {
    this.timeLeft = Math.min(99, this.timeLeft + 2.5);
    this.game.audio.sfx('collect');
    this.particles.burst(obj.x, 1.1, 0.05, { count: 18, colors: [0xfff4dc, 0xffb01e, 0xff5d5d], speed: 5, size: 0.22, life: 0.55, drag: 2.0 });
    this.game.floatTextWorld('+2.5s COFFEE', this._tmpV.set(obj.x, 2.15, 0), 'yellow');
  }

  _fail(reason) {
    if (this.phase !== 'play') return;
    this.phase = 'failed';
    this.onPause();
    const pct = Math.round(clamp(this.D / TRACK_LEN, 0, 1) * 100);
    const stats = [
      { label: 'DISTANCE', value: `${pct}%` },
      { label: 'STARDUST', value: this.stars },
      { label: 'TIME LEFT', value: formatClock(Math.max(0, this.timeLeft), true) },
    ];
    if (reason === 'time') {
      this.game.failAct({
        kicker: 'DEADLINE MISSED',
        title: 'THE SUN IS STILL ASLEEP',
        text: 'The 6 AM standup has started without the Sun. The roosters have unionized, and somewhere a planet is using its phone flashlight.',
        retryLabel: 'TRY AGAIN',
        stats,
      });
    } else {
      this.game.failAct({
        kicker: 'LIGHT DEPLETED',
        title: 'OUT OF LIGHT',
        text: 'You collided with the cosmos one too many times. The loaner star has filed a complaint with HR, and the cosmos has filed one back.',
        retryLabel: 'RELAUNCH THE MOPED',
        stats,
      });
    }
  }

  debugWin() {
    if (this.phase === 'play') this._beginFinish();
  }

  _updateHud() {
    const hud = this.game.hud;
    const tLeft = Math.max(0, this.timeLeft);
    hud.setMeter('clock', formatClock(tLeft, true), (tLeft / DEADLINE) * 100, tLeft <= 10);
    hud.setMeter('boost', `${Math.round(this.boostMeter)}%`, this.boostMeter, false);
    if (this.btnBoost) {
      this.btnBoost.classList.toggle('is-down', !!this.boosting || this.boostBtnHeld || this.keyBoost);
    }
  }

  _emitTrail(dt, boost, x, z = 0) {
    if (!this.particles) return;
    this.trailAcc += dt * (boost ? 92 : 40);
    let guard = 0;
    while (this.trailAcc >= 1 && guard++ < 8) {
      this.trailAcc -= 1;
      const cx = x + (Math.random() - 0.5) * 0.18;
      const cy = 0.64 + (Math.random() - 0.5) * 0.14;
      const cz = z + 1.05 + Math.random() * 0.15;
      const cols = boost ? [0x54e6ff, 0xffd23f, 0xff63c7, 0xfff4dc] : [0x54e6ff, 0x6ff2c1, 0xfff4dc];
      this.particles.emit({
        x: cx, y: cy, z: cz,
        vx: (Math.random() - 0.5) * (boost ? 1.8 : 0.9),
        vy: 0.25 + Math.random() * (boost ? 1.4 : 0.7),
        vz: (boost ? 7.5 : 5.2) + Math.random() * 3.5,
        color: pick(cols),
        size: (boost ? 0.3 : 0.22) * (0.7 + Math.random() * 0.6),
        sizeEnd: 0.02,
        life: 0.32 + Math.random() * 0.28,
        alpha: 0.9,
        drag: 0.6,
      });
    }
  }

  _animateShipParts(dt, t, calm = false) {
    const u = this.player.userData;
    const boost = !calm && this.boosting && this.phase === 'play';
    const f1 = 0.78 + Math.sin(t * 38) * 0.18 + (boost ? 0.6 : 0);
    const f2 = 0.78 + Math.sin(t * 46 + 1.2) * 0.22 + (boost ? 0.65 : 0);
    u.flame1.scale.set(1, f1, 1);
    u.flame2.scale.set(1, f2, 1);
    u.flame1.position.z = 0.96 + (boost ? 0.16 : 0);
    u.flame2.position.z = 0.9 + (boost ? 0.14 : 0);
    u.flame1.material.opacity = 0.68 + Math.sin(t * 31) * 0.12 + (boost ? 0.2 : 0);
    u.thrusterGlow.material.opacity = 0.42 + Math.sin(t * 25) * 0.1 + (boost ? 0.3 : 0);
    u.headGlow.material.opacity = 0.55 + Math.sin(t * 5.2) * 0.14;
    u.halo.position.y = 1.87 + Math.sin(t * 2.3) * 0.03;
    u.halo.rotation.z = t * 0.8;
    u.haloGlow.material.opacity = 0.24 + Math.sin(t * 3.1) * 0.06;
    u.brief.position.set(0.6, 0.9 + Math.sin(t * 2.5 + 0.6) * 0.035, 0.94);
    u.brief.rotation.z = -0.08 + Math.sin(t * 1.9) * 0.08 + (boost ? -0.1 : 0);
    u.brief.rotation.x = 0.07 + Math.sin(t * 2.1) * 0.04;
    u.emblem.rotation.y = t * 2.6;
    u.emblem.rotation.x = Math.sin(t * 1.5) * 0.3;
    u.briefGlow.material.opacity = 0.26 + Math.sin(t * 3.2) * 0.1;
    u.underGlow.material.opacity = 0.16 + Math.sin(t * 2.8) * 0.05 + (boost ? 0.12 : 0);
  }

  _updatePlayerVisual(dt, t) {
    const p = this.player;
    if (!p) return;
    if (this.phase === 'preview') {
      p.position.set(Math.sin(t * 0.85) * 2.4, 0.02 + Math.sin(t * 2.2) * 0.05, 0);
      p.rotation.set(0, Math.sin(t * 0.85) * 0.1, Math.sin(t * 0.85) * -0.18);
      p.visible = true;
      this._animateShipParts(dt, t, true);
    } else if (this.phase === 'play') {
      p.position.set(this.playerX, 0.02 + Math.sin(t * 2.4) * 0.045, 0);
      p.rotation.set(this.boosting ? -0.06 : Math.sin(t * 2.1) * 0.018, this.lean * 0.65, -this.lean);
      p.visible = !(this.invuln > 0 && Math.floor(t * 22) % 2 === 0);
      this._animateShipParts(dt, t, false);
    }
  }

  _animateSleepingSun(t) {
    const u = this.sunDest.userData;
    if (!u || u.wake > 0) return;
    this.sunDest.scale.setScalar(1 + Math.sin(t * 1.1) * 0.012);
    u.zzz.position.y = 5.3 + Math.sin(t * 1.4) * 0.32;
    u.zzz.material.opacity = 0.68 + Math.sin(t * 1.4 + 1) * 0.22;
    u.glow.material.opacity = 0.3 + Math.sin(t * 1.1) * 0.05;
  }

  _animateWake(dt, t) {
    const u = this.sunDest.userData;
    if (!u || !(u.wake > 0)) return;
    u.wake += dt;
    const w = u.wake;
    const pop = clamp(w / 0.75, 0, 1);
    u.rays.visible = true;
    u.rays.scale.setScalar(Math.max(0.05, lerp(0.15, 1.05, ease.outBack(pop))) * (1 + Math.sin(t * 6) * 0.02));
    u.rays.rotation.z += dt * 0.2;
    u.sunMat.emissiveIntensity = lerp(0.82, 1.02, clamp(w / 0.55, 0, 1));
    u.glow.material.opacity = lerp(0.34, 0.17, clamp(w / 0.5, 0, 1));
    u.glow.scale.setScalar(lerp(17, 17.8, clamp(w / 0.6, 0, 1)));
    u.light.intensity = 20 * smooth(clamp(w / 0.7, 0, 1));
    u.openEyes.scale.setScalar(lerp(0.35, 1, ease.outBack(clamp(w / 0.45, 0, 1))));
    this.sunDest.scale.setScalar(1 + Math.sin(t * 2.0) * 0.018);
  }

  _wakeSun() {
    this.woke = true;
    const u = this.sunDest.userData;
    u.wake = 0.0001;
    u.rays.visible = true;
    u.closedL.visible = false;
    u.closedR.visible = false;
    u.openEyes.visible = true;
    u.openEyes.scale.setScalar(0.2);
    u.mouthSleep.visible = false;
    u.smile.visible = true;
    u.zzz.visible = false;
    this.shake = Math.max(this.shake, 0.8);
    this.flashT = 0.6;
    this.flashSprite.visible = true;
    this.flashSprite.position.set(0, 3.0, this.finishSunZ + 6.0);
    const sz = this.finishSunZ + 5.4;
    this.particles.burst(0, 3.0, sz, { count: 80, colors: [0xffd23f, 0xffb01e, 0xfff4dc, 0xff8a3d], speed: 14, speedMin: 0.25, size: 0.6, sizeEnd: 0.05, life: 1.35, lifeVar: 0.5, drag: 1.1, spread: 1, vz: 1.2 });
    this.game.audio.sfx('solved');
    this.game.audio.sfx('ring');
    this.game.floatTextWorld('SUNRISE!', new THREE.Vector3(0, 7.8, this.finishSunZ + 7), 'yellow big');
    this.wakeEmit = 0;
  }

  _updateFlash(dt) {
    if (!this.flashSprite) return;
    if (this.flashT > 0) {
      this.flashT -= dt;
      const k = clamp(this.flashT / 0.6, 0, 1);
      this.flashSprite.material.opacity = k * 0.85;
      this.flashSprite.scale.setScalar(10 + (1 - k) * 34);
      if (this.flashT <= 0) this.flashSprite.material.opacity = 0;
    }
  }

  _updateDecor(dt, t) {
    if (this.floor) this.floor.userData.tex.offset.y = (this.D / 300) * 13;
    for (const a of this.arches) {
      const m = (((a.offset - this.D) % a.period) + a.period) % a.period;
      a.g.position.z = 20 - m;
    }
    for (let i = 0; i < this.sideProps.length; i++) {
      const g = this.sideProps[i];
      const d = g.userData.prop;
      const m = (((d.phase - this.D) % d.period) + d.period) % d.period;
      g.position.set(d.x, d.y + Math.sin(t * 0.32 + d.phase) * 0.55, 26 - m);
      g.rotation.y += dt * 0.035;
      if (g.userData.ring) g.userData.ring.rotation.z += dt * 0.05;
    }
    for (let i = 0; i < this.billboards.length; i++) {
      const g = this.billboards[i];
      const d = g.userData.d;
      const m = (((d.phase - this.D) % d.period) + d.period) % d.period;
      g.position.set(d.x, d.y + Math.sin(t * 0.5 + d.phase) * 0.25, 26 - m);
      g.rotation.y = Math.sin(t * 0.4 + d.phase) * 0.06 + (d.x > 0 ? -0.22 : 0.22);
    }
    if (this.phase === 'preview' || this.phase === 'play' || this.phase === 'failed') {
      const z = this.D - (TRACK_LEN + 14);
      this.sunDest.position.set(0, 2.7, z);
      this.sunDest.visible = z > -235;
      if (this.sunDest.visible) this._animateSleepingSun(t);
    }
    this.starsFar.rotation.y += dt * 0.002;
    this.starsNear.rotation.y -= dt * 0.004;
  }

  _beginFinish() {
    if (this.phase !== 'play') return;
    this.phase = 'finishing';
    this.finishT = 0;
    this.finishCalled = false;
    this.woke = false;
    this.flashT = 0;
    this.startShipX = this.playerX;
    this.finishSunZ = this.sunDest.position.z;
    this.onPause();
    this.game.hud.hide();
    this.game.clearComms();
    this.game.clearBanner();
    this._clearDynamic();
    this.game.audio.sfx('ring');
    this._deliveryStart = new THREE.Vector3(this.playerX + 0.5, 1.0, 1.3);
    this._deliveryEnd = new THREE.Vector3(0, 2.9, this.finishSunZ + 4.7);
    this.deliveryStar.position.copy(this._deliveryStart);
    this.deliveryStar.visible = false;
    this.player.userData.emblem.visible = false;
    this.player.userData.briefGlow.material.opacity = 0.1;
    this.deliveryEndZ = this.finishSunZ + 4.7;
  }

  _updateFinish(dt, t) {
    this.finishT += dt;
    const ft = this.finishT;
    this._animateWake(dt, t);
    this._updateFlash(dt);
    const rawShip = clamp(ft / 1.35, 0, 1);
    const shipT = smooth(rawShip);
    const p = this.player;
    p.visible = true;
    const px = lerp(this.startShipX, -2.7, shipT);
    const pz = lerp(0, -4.4, shipT);
    const py = lerp(0.02, 0.85, shipT) + Math.sin(Math.PI * rawShip) * 0.85;
    p.position.set(px, py + Math.sin(t * 2.4) * 0.035, pz);
    p.rotation.set(-0.1 * shipT, lerp(-this.lean * 0.65, 0.32, shipT), lerp(-this.lean, 0.1, shipT));
    this._animateShipParts(dt, t, true);

    const uv = clamp((ft - 0.12) / 0.86, 0, 1);
    if (uv <= 0) {
      this.deliveryStar.visible = false;
    } else if (uv < 1) {
      const e = smooth(uv);
      const ax = lerp(this._deliveryStart.x, this._deliveryEnd.x, e);
      const ay = lerp(this._deliveryStart.y, this._deliveryEnd.y, e) + Math.sin(uv * Math.PI) * 2.0;
      const az = lerp(this._deliveryStart.z, this._deliveryEnd.z, e);
      this.deliveryStar.position.set(ax, ay, az);
      this.deliveryStar.rotation.set(t * 4.2, t * 6.8, 0);
      this.deliveryStar.scale.setScalar(0.75 + Math.sin(uv * Math.PI) * 0.5);
      this.deliveryStar.visible = true;
      if (Math.random() < 0.65) {
        this.particles.emit({ x: ax, y: ay, z: az, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.3) * 1.4, vz: (Math.random() - 0.5) * 1.6, color: pick([0xffd23f, 0xfff4dc, 0xffb01e]), size: 0.32, sizeEnd: 0.03, life: 0.55, drag: 1.5 });
      }
    } else {
      this.deliveryStar.visible = false;
      if (!this.woke) this._wakeSun();
    }
    if (this.woke) {
      this.wakeEmit += dt * 34;
      let guard = 0;
      while (this.wakeEmit >= 1 && guard++ < 5) {
        this.wakeEmit -= 1;
        const a = Math.random() * TAU;
        const r = 4.4 + Math.random() * 2.2;
        const gy = 3.0 + Math.sin(a) * r;
        const gx = Math.cos(a) * r;
        this.particles.emit({ x: gx, y: gy, z: this.finishSunZ + 4.0 + Math.random() * 1.8, vx: gx * 0.25, vy: gy * 0.08 + 0.5, vz: 0.7, color: pick([0xffd23f, 0xffb01e, 0xfff4dc, 0xff8a3d]), size: 0.42, sizeEnd: 0.04, life: 1.0, alpha: 0.9, drag: 0.5 });
      }
    }
    this._emitTrail(dt, false, px, pz);
    this.particles.update(dt);

    this.shake = Math.max(0, this.shake - dt * 1.7);
    const zoom = 1.55 * shipT;
    this._applyCamera(this.shake > 0 ? this.shake * 0.5 : 0, zoom, 0, 0.75 * shipT);

    if (ft >= 2.55 && !this.finishCalled) {
      this.finishCalled = true;
      this.phase = 'done';
      this.game.completeAct({ stars: this.stars });
    }
  }

  update(dt, t) {
    if (this.phase === 'finishing') {
      this._updateFinish(dt, t);
      return;
    }
    if (this.phase !== 'play') return;

    this.elapsed += dt;
    this.timeLeft -= dt;
    const progress = clamp(this.D / TRACK_LEN, 0, 1);

    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    if (left && !right) this.targetX = clamp(this.targetX - 11.5 * dt, -4.55, 4.55);
    if (right && !left) this.targetX = clamp(this.targetX + 11.5 * dt, -4.55, 4.55);
    this.playerX = damp(this.playerX, this.targetX, 17, dt);
    const vx = (this.playerX - this.prevPlayerX) / Math.max(dt, 0.0001);
    this.prevPlayerX = this.playerX;
    this.lean = damp(this.lean, clamp(vx * 0.034, -0.38, 0.38), 12, dt);

    const wantBoost = this.keyBoost || this.boostBtnHeld;
    const boosting = wantBoost && this.boostMeter > 0.5;
    if (boosting) {
      if (!this.wasBoosting) this.game.audio.sfx('boost');
      this.boostMeter = Math.max(0, this.boostMeter - 35 * dt);
    } else {
      this.boostMeter = Math.min(100, this.boostMeter + 9.5 * dt);
    }
    this.boosting = boosting;
    this.wasBoosting = boosting;

    const speed = lerp(BASE_SPEED, MAX_SPEED, progress) * (boosting ? BOOST_MULT : 1);
    this.D += speed * dt;

    this.shake = Math.max(0, this.shake - dt * 2.1);
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.flashT > 0) this._updateFlash(dt);

    while (this.nextEvent < this.events.length && this.events[this.nextEvent].s - this.D < AHEAD) {
      this._spawnEvent(this.events[this.nextEvent]);
      this.nextEvent++;
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const obj = this.active[i];
      const z = this.D - obj.s;
      const mesh = obj.mesh;
      mesh.position.z = z;
      if (obj.kind === 'hazard') {
        const u = mesh.userData;
        if (obj.variant === 'astro') {
          mesh.position.y = obj.baseY + Math.sin(t * 2.0 + obj.phase) * 0.1;
          mesh.rotation.y = t * u.spin + obj.phase;
          mesh.rotation.x = Math.sin(t * 0.8 + obj.phase) * 0.3;
          for (const ch of mesh.children) {
            const o = ch.userData && ch.userData.orbit;
            if (o) {
              const a = o.a + t * o.speed;
              ch.position.x = Math.cos(a) * o.r;
              ch.position.y = Math.sin(a) * o.r * 0.8;
            }
          }
        } else if (obj.variant === 'satellite') {
          mesh.position.y = obj.baseY + Math.sin(t * 1.7 + obj.phase) * 0.06;
          mesh.rotation.y = Math.sin(t * 0.7 + obj.phase) * 0.14;
          mesh.rotation.z = Math.sin(t * 0.9 + obj.phase) * 0.05;
          if (u.glowRed) u.glowRed.material.opacity = 0.16 + Math.sin(t * 5 + obj.phase) * 0.08;
        } else if (obj.variant === 'cone') {
          mesh.position.y = obj.baseY + Math.sin(t * 2.2 + obj.phase) * 0.09;
          mesh.rotation.y = t * 0.5 + obj.phase;
          for (const ch of mesh.children) {
            if (ch.userData && ch.userData.pulse) {
              const s = 1 + ((t * 1.2 + obj.phase) % 1) * 0.9;
              ch.scale.set(s, s, 1);
              ch.material.opacity = (1 - ((t * 1.2 + obj.phase) % 1)) * 0.75;
            }
          }
        } else if (obj.variant === 'goose') {
          mesh.position.y = obj.baseY + Math.sin(t * 5.0 + obj.phase) * 0.1;
          mesh.rotation.y = Math.sin(t * 1.2 + obj.phase) * 0.18;
          mesh.rotation.z = Math.sin(t * 3.1 + obj.phase) * 0.08;
          for (const ch of mesh.children) {
            if (ch.userData && ch.userData.wing) {
              ch.rotation.z = ch.userData.wing * (0.25 + Math.sin(t * 11 + obj.phase) * 0.65);
              ch.position.y = 0.1 + Math.sin(t * 11 + obj.phase) * 0.12;
            }
          }
        }
        if (!obj.hit && this.invuln <= 0 && Math.abs(z) < (obj.variant === 'satellite' ? 1.2 : 1.05) && Math.abs(this.playerX - obj.x) < obj.halfW + PLAYER_HALF) {
          this._hitHazard(obj);
          if (this.phase !== 'play') return;
        }
        if (z > 8.5) this._removeActive(i);
      } else if (obj.kind === 'star') {
        mesh.position.y = obj.baseY + Math.sin(t * 3.2 + obj.phase) * 0.14;
        mesh.rotation.y = t * 2.6 + obj.phase;
        mesh.rotation.z = Math.sin(t * 1.4 + obj.phase) * 0.25;
        if (mesh.userData.ring) mesh.userData.ring.rotation.z = t * 1.8 + obj.phase;
        if (Math.abs(z) < 1.45 && Math.abs(this.playerX - obj.x) < 0.95) {
          this._collectStar(obj);
          this._removeActive(i);
        } else if (z > 9) this._removeActive(i);
      } else if (obj.kind === 'ring') {
        mesh.position.y = obj.baseY;
        mesh.rotation.z = Math.sin(t * 1.2 + obj.phase) * 0.16;
        const s = 1 + Math.sin(t * 4.2 + obj.phase) * 0.045;
        mesh.scale.setScalar(s);
        if (mesh.userData.inner) mesh.userData.inner.rotation.z -= dt * 1.8;
        if (Math.abs(z) < 1.9 && Math.abs(this.playerX - obj.x) < 1.05) {
          this._collectRing(obj);
          this._removeActive(i);
        } else if (z > 9) this._removeActive(i);
      } else if (obj.kind === 'coffee') {
        mesh.position.y = obj.baseY + Math.sin(t * 2.6 + obj.phase) * 0.12;
        mesh.rotation.y = Math.sin(t * 1.6 + obj.phase) * 0.35;
        if (mesh.userData.steam) {
          mesh.userData.steam.forEach((sp, k) => {
            sp.position.y = 0.46 + k * 0.08 + Math.sin(t * 3 + k * 2) * 0.06;
            sp.material.opacity = 0.35 + Math.sin(t * 4 + k) * 0.2;
          });
        }
        if (Math.abs(z) < 1.7 && Math.abs(this.playerX - obj.x) < 1.05) {
          this._collectCoffee(obj);
          this._removeActive(i);
        } else if (z > 9) this._removeActive(i);
      }
    }

    this._updatePlayerVisual(dt, t);
    this._emitTrail(dt, boosting, this.playerX, 0);
    this.particles.update(dt);
    this._updateDecor(dt, t);
    this._updateHud();

    // Cheryl's unsolicited comms
    const quips = [
      ['t', 0.95, 'You’re doing great! Statistically, you’re the best God named Gary we’ve ever had.'],
      ['p', 0.37, 'Reminder: hitting a planet triggers a mandatory 45-minute safety seminar. In person.'],
      ['p', 0.63, 'Over halfway! The Sun is still asleep, the roosters are practicing, and I believe in you.'],
      ['p', 0.85, 'Almost there! Aim for the giant sleeping fireball. You literally cannot miss it.'],
    ];
    for (let i = 0; i < quips.length; i++) {
      if (this.radio[i]) continue;
      const [mode, val, text] = quips[i];
      const hit = mode === 't' ? this.elapsed > val : progress > val;
      if (hit) {
        this.radio[i] = true;
        this.game.comms(text, 'cheryl', 3.8);
      }
    }

    if (this.timeLeft <= 0) {
      this._fail('time');
      return;
    }
    if (this.D >= TRACK_LEN - 6) {
      this._beginFinish();
      return;
    }
    this._applyCamera(this.shake > 0 ? this.shake * 0.36 : 0, boosting ? 0.32 : 0, 0, boosting ? 0.04 : 0);
  }

  updateAmbient(dt, t) {
    if (this.phase === 'finishing') {
      this._updateFinish(dt, t);
      return;
    }
    if (this.phase === 'done') {
      this._animateWake(dt, t);
      this._updateFlash(dt);
      const p = this.player;
      p.visible = true;
      p.position.set(-2.7 + Math.sin(t * 0.5) * 0.3, 0.85 + Math.sin(t * 1.8) * 0.08, -4.4 + Math.cos(t * 0.45) * 0.2);
      p.rotation.set(-0.06, 0.32 + Math.sin(t * 0.4) * 0.12, 0.1 + Math.sin(t * 0.6) * 0.05);
      this._animateShipParts(dt, t, true);
      if (this.woke) {
        this.wakeEmit += dt * 28;
        let guard = 0;
        while (this.wakeEmit >= 1 && guard++ < 4) {
          this.wakeEmit -= 1;
          const a = Math.random() * TAU;
          const r = 4.4 + Math.random() * 2.4;
          const gx = Math.cos(a) * r;
          const gy = 3.0 + Math.sin(a) * r;
          this.particles.emit({ x: gx, y: gy, z: this.finishSunZ + 4.0 + Math.random() * 1.8, vx: gx * 0.2, vy: 0.4 + Math.random() * 0.6, vz: 0.6, color: pick([0xffd23f, 0xffb01e, 0xfff4dc, 0xff8a3d]), size: 0.4, sizeEnd: 0.04, life: 1.0, alpha: 0.85, drag: 0.5 });
        }
      }
      this.particles.update(dt);
      this._applyCamera(0, 1.55 + Math.sin(t * 0.35) * 0.12, Math.sin(t * 0.28) * 0.16, 0.75 + Math.sin(t * 0.22) * 0.08);
      return;
    }
    // preview / failed: cruise the lane, no hazards
    if (this.phase === 'preview') {
      this.D += dt * 13.0;
    }
    this._updateDecor(dt, t);
    this._updatePlayerVisual(dt, t);
    const tx = this.phase === 'preview' ? this.player.position.x : this.playerX;
    this._emitTrail(dt, false, tx, 0);
    this.particles.update(dt);
    this._applyCamera(0, 0, Math.sin(t * 0.35) * 0.16, Math.sin(t * 0.27) * 0.07);
  }

  dispose() {
    const c = this.game.dom.canvas;
    c.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this._clearDynamic();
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
