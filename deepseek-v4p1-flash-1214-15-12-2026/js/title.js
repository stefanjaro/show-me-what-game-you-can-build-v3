import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addSkyDome, addLights, makeNebula, makeStarfield, makeStylizedPlanet, makeGlowSprite, glowMaterial } from './fx.js';
import { PAL, clamp, lerp, rand, TAU, glowTexture, makeLabelTexture } from './utils.js';

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05, ...opts });
}
function glowMat(color, intensity = 1.6) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.0 });
}

function buildDeskDiorama() {
  const g = new THREE.Group();
  const rockMat = std(0x5a3f93, { roughness: 0.9 });
  const base = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), rockMat);
  base.scale.set(1.15, 0.42, 0.95);
  base.position.y = 0.02;
  g.add(base);
  const topMat = std(0x3a8f85, { roughness: 0.9 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.08, 7), topMat);
  top.position.y = 0.17;
  g.add(top);
  const grassMat = std(0x58c996, { roughness: 0.9 });
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.025, 7), grassMat);
  grass.position.y = 0.222;
  g.add(grass);

  const woodMat = std(0xb97845, { roughness: 0.7 });
  const deskTop = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.055, 0.36, 2, 0.02), woodMat);
  deskTop.position.set(0, 0.58, 0.16);
  g.add(deskTop);
  const legGeo = new THREE.BoxGeometry(0.045, 0.34, 0.045);
  const darkWood = std(0x7a4a2c);
  for (const [x, z] of [[-0.32, 0.03], [0.32, 0.03], [-0.32, 0.29], [0.32, 0.29]]) {
    const leg = new THREE.Mesh(legGeo, darkWood);
    leg.position.set(x, 0.4, z);
    g.add(leg);
  }
  const monitor = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.21, 0.035, 2, 0.015), std(0x2a2550));
  monitor.position.set(-0.17, 0.74, 0.1);
  monitor.rotation.x = -0.12;
  monitor.rotation.y = 0.22;
  g.add(monitor);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.16), glowMaterial(0x63f2ff, 0.7));
  screen.position.set(-0.168, 0.742, 0.119);
  screen.rotation.x = -0.12;
  screen.rotation.y = 0.22;
  g.add(screen);

  // mug
  const mugMat = std(0xff5d5d, { roughness: 0.4 });
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.1, 12), mugMat);
  mug.position.set(0.25, 0.66, 0.2);
  g.add(mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.014, 6, 12), mugMat);
  handle.position.set(0.3, 0.66, 0.2);
  g.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.043, 12), std(0x3d2417));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(0.25, 0.712, 0.2);
  g.add(coffee);

  // chair
  const chairMat = std(0x2b2358);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.05, 0.24, 2, 0.02), chairMat);
  seat.position.set(0, 0.43, -0.22);
  g.add(seat);
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.3, 0.05, 2, 0.02), chairMat);
  back.position.set(0, 0.62, -0.34);
  back.rotation.x = -0.1;
  g.add(back);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), std(0x4a4380));
  post.position.set(0, 0.3, -0.22);
  g.add(post);

  // Gary
  const gary = new THREE.Group();
  const suit = std(0x243267, { roughness: 0.75 });
  const shirt = std(0xfff4dc, { roughness: 0.8 });
  const skin = std(0xf4c79d, { roughness: 0.75 });
  const hair = std(0x6d3d29, { roughness: 0.85 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.17, 4, 10), suit);
  torso.position.set(0, 0.68, -0.17);
  gary.add(torso);
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.03), shirt);
  shirtFront.position.set(0, 0.69, -0.075);
  gary.add(shirtFront);
  const tie = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 4), std(0xff5d5d));
  tie.position.set(0, 0.67, -0.055);
  tie.rotation.x = Math.PI;
  gary.add(tie);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), skin);
  head.position.set(0, 0.99, -0.15);
  head.scale.set(1, 1.04, 0.96);
  gary.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 12, 0, TAU, 0, Math.PI * 0.55), hair);
  hairCap.position.set(0, 1.01, -0.16);
  hairCap.rotation.x = -0.16;
  gary.add(hairCap);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), std(0x1a1433));
    eye.position.set(sx * 0.047, 1.0, -0.027);
    gary.add(eye);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), skin);
    ear.position.set(sx * 0.135, 0.985, -0.15);
    gary.add(ear);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.22, 3, 8), suit);
    arm.position.set(sx * 0.16, 0.72, 0.0);
    arm.rotation.x = -1.1;
    arm.rotation.z = sx * 0.25;
    gary.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skin);
    hand.position.set(sx * 0.165, 0.62, 0.16);
    gary.add(hand);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), skin);
  nose.position.set(0, 0.97, -0.012);
  gary.add(nose);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 28), glowMat(PAL.yellow, 2.2));
  halo.position.set(0, 1.2, -0.15);
  halo.rotation.x = Math.PI / 2 - 0.16;
  gary.add(halo);
  gary.userData.halo = halo;
  g.add(gary);
  g.userData.gary = gary;
  g.userData.halo = halo;
  return g;
}

function buildDuck() {
  const g = new THREE.Group();
  const yellow = std(0xffd23f, { roughness: 0.45 });
  const orange = std(0xff8a3d, { roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), yellow);
  body.scale.set(1.15, 0.9, 1.35);
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), yellow);
  head.position.set(0, 0.3, 0.24);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 10), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.27, 0.46);
  g.add(beak);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 8), yellow);
  tail.rotation.x = -1.0;
  tail.position.set(0, 0.13, -0.38);
  g.add(tail);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), std(0x181233));
    eye.position.set(sx * 0.085, 0.36, 0.39);
    g.add(eye);
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), std(0xffe27a, { roughness: 0.5 }));
    wing.scale.set(0.35, 0.7, 1.0);
    wing.position.set(sx * 0.29, 0.02, -0.02);
    wing.rotation.z = sx * -0.25;
    g.add(wing);
  }
  return g;
}

function memoTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff4dc';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#d9c9a8';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 304);
  ctx.fillStyle = '#ff5d5d';
  ctx.fillRect(0, 0, 256, 46);
  ctx.fillStyle = '#fff4dc';
  ctx.font = '700 26px Bowlby One, Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MEMO', 128, 32);
  ctx.fillStyle = '#3c315f';
  ctx.font = '700 21px Outfit, sans-serif';
  ctx.textAlign = 'left';
  const lines = ['RE: UNIVERSE', 'Please advise.', '', 'Action:', '☐ Panic', '☐ Delegate', '☑ Promote', '   someone', '   named Gary'];
  lines.forEach((l, i) => ctx.fillText(l, 22, 86 + i * 25));
  ctx.save();
  ctx.translate(196, 272);
  ctx.rotate(-0.2);
  ctx.strokeStyle = '#ff5d5d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ff5d5d';
  ctx.font = '700 16px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('URGENT', 0, 6);
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildMemo(texture) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.52, 0.65);
  const mat = new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: 0.85, emissive: 0x3a2f61, emissiveIntensity: 0.25 });
  const sheet = new THREE.Mesh(geo, mat);
  g.add(sheet);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.66, 0.012), std(0xeadcbd));
  back.position.z = -0.012;
  g.add(back);
  return g;
}

export class TitleScene {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 400);
    this.t = 0;
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.orbiters = [];
    this.memos = [];
    this._onPointer = (e) => {
      this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', this._onPointer, { passive: true });
    this._build();
  }

  _build() {
    const s = this.scene;
    addSkyDome(s, 0x0a0628, 0x3a156a, 500);
    this.stars = makeStarfield({ count: 950, rMin: 45, rMax: 175, size: 1.35, seed: 7 });
    s.add(this.stars);
    this.stars2 = makeStarfield({ count: 160, rMin: 18, rMax: 44, size: 0.55, seed: 19, colors: [0xffffff, 0x9fe8ff, 0xffe8a8] });
    s.add(this.stars2);

    const n1 = makeNebula(0xff4fc3, 85, 0.26);
    n1.position.set(-20, 12, -70);
    s.add(n1);
    const n2 = makeNebula(0x3f7dff, 95, 0.28);
    n2.position.set(27, -6, -85);
    s.add(n2);
    const n3 = makeNebula(0xffb01e, 50, 0.16);
    n3.position.set(7, 17, -95);
    s.add(n3);

    addLights(s, {
      hemiSky: 0x95a7ff,
      hemiGround: 0x3f1c72,
      hemiIntensity: 1.05,
      keyColor: 0xfff0d6,
      keyIntensity: 2.35,
      keyPos: [6, 9, 10],
      rimColor: 0xff67c8,
      rimIntensity: 1.6,
      rimPos: [-7, 2, 2],
    });
    const cyanFill = new THREE.PointLight(0x54e6ff, 14, 20, 2);
    cyanFill.position.set(5, -3, 6);
    s.add(cyanFill);

    this.hero = new THREE.Group();
    s.add(this.hero);

    // atmosphere glow behind planet
    const atm = makeGlowSprite(0x4a8dff, 8.4, 0.3);
    atm.position.set(0, 0, -1.0);
    this.hero.add(atm);
    const atm2 = makeGlowSprite(0x54e6ff, 5.4, 0.2);
    atm2.position.set(0, 0, -0.6);
    this.hero.add(atm2);

    // planet
    const planet = makeStylizedPlanet(2.12, {
      colors: [0x274fbd, 0x25a7a4, 0x7bf0c4],
      detail: 4,
      seed: 5,
      freq: 2.1,
      threshold: 0.3,
      roughness: 0.86,
    });
    planet.rotation.set(0.28, 0.5, 0.16);
    this.planet = planet;
    this.hero.add(planet);

    // ring
    this.ringGroup = new THREE.Group();
    this.ringGroup.rotation.set(Math.PI / 2 - 0.34, 0, 0.24);
    this.helperRing(this.ringGroup, 2.78, 0.018, 0xffe7b0, 0.55);
    this.helperRing(this.ringGroup, 3.02, 0.05, 0xffd23f, 0.5);
    this.helperRing(this.ringGroup, 3.3, 0.022, 0x9fe8ff, 0.45);
    this.helperRing(this.ringGroup, 3.62, 0.03, 0xff8fd4, 0.28);
    this.hero.add(this.ringGroup);

    // orbit items
    const texture = memoTexture();
    const sun = new THREE.Group();
    const sunBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 2), glowMat(0xffd23f, 2.3));
    sun.add(sunBall);
    const sunGlow = makeGlowSprite(0xffb01e, 2.5, 0.65);
    sun.add(sunGlow);
    const sunRays = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 4), glowMat(0xffd23f, 1.6));
      const a = (i / 8) * TAU;
      ray.position.set(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0);
      ray.rotation.z = a - Math.PI / 2;
      sunRays.add(ray);
    }
    sun.add(sunRays);
    sun.userData = { ball: sunBall, glow: sunGlow, rays: sunRays };
    this.hero.add(sun);
    this.orbiters.push({ obj: sun, radius: 3.55, speed: -0.22, phase: 2.25, zDepth: 0.72, yDepth: 0.3, baseRot: 0.2, spin: 0.6, bob: 0.07 });
    this.sun = sun;

    const moon = new THREE.Group();
    const moonBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 2), std(0xd9d4f2, { roughness: 0.95, flatShading: true }));
    moon.add(moonBall);
    for (const [x, y, z, r] of [[0.14, 0.1, 0.25, 0.08], [-0.2, -0.08, 0.21, 0.055], [0.02, -0.24, 0.19, 0.06]]) {
      const crater = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), std(0xa9a2cf, { roughness: 1 }));
      crater.position.set(x, y, z);
      crater.scale.z = 0.25;
      moon.add(crater);
    }
    const moonGlow = makeGlowSprite(0xb9b3ff, 1.8, 0.38);
    moon.add(moonGlow);
    moon.userData = { ball: moonBall };
    this.hero.add(moon);
    this.orbiters.push({ obj: moon, radius: 3.38, speed: 0.3, phase: 4.1, zDepth: 0.72, yDepth: 0.3, baseRot: 0.1, spin: -0.4, bob: 0.06 });

    const duck = buildDuck();
    duck.scale.setScalar(0.8);
    this.hero.add(duck);
    this.orbiters.push({ obj: duck, radius: 2.98, speed: -0.16, phase: 5.35, zDepth: 0.78, yDepth: 0.3, baseRot: -0.25, spin: 0, bob: 0.12, face: true });

    const desk = buildDeskDiorama();
    desk.scale.setScalar(1.06);
    this.hero.add(desk);
    this.desk = desk;
    this.orbiters.push({ obj: desk, radius: 3.28, speed: 0.17, phase: 0.72, zDepth: 0.76, yDepth: 0.3, baseRot: 0.14, spin: 0, bob: 0.08, face: true });

    const memoAngles = [0.2, 1.45, 2.75, 3.9, 5.15];
    const memoRadii = [2.86, 3.16, 3.42, 3.68, 3.05];
    memoAngles.forEach((phase, i) => {
      const memo = buildMemo(texture);
      memo.scale.setScalar(0.74 + (i % 2) * 0.12);
      this.hero.add(memo);
      const orb = { obj: memo, radius: memoRadii[i], speed: 0.3 + i * 0.035, phase, zDepth: 0.74, yDepth: 0.31, baseRot: 0.2 * (i % 2 ? 1 : -1), spin: 0.8, bob: 0.16, face: true, wobble: i };
      this.memos.push(memo);
      this.orbiters.push(orb);
    });

    // little far planets
    const far1 = makeStylizedPlanet(1.2, { colors: [0x5b2e9c, 0xc56adf, 0xffc4f2], detail: 2, seed: 11, bands: true, roughness: 0.9 });
    far1.position.set(-11, 8.5, -38);
    s.add(far1);
    const far2 = makeStylizedPlanet(0.8, { colors: [0x1d7d8f, 0x5cf2c8, 0xf4ffd0], detail: 2, seed: 4, roughness: 0.9 });
    far2.position.set(13, -6.5, -30);
    s.add(far2);
    this.far = [far1, far2];

    // orbit sparkles
    const starGeo = new THREE.BufferGeometry();
    const count = 180;
    const pos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const r = 2.6 + Math.random() * 1.8;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.3 + (Math.random() - 0.5) * 0.5;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.72;
      tmp.set(Math.random() > 0.5 ? 0xffd23f : Math.random() > 0.5 ? 0x8fe9ff : 0xff9fe0);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.16, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.sparkles = new THREE.Points(starGeo, starMat);
    this.hero.add(this.sparkles);
  }

  helperRing(parent, radius, tube, color, opacity) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 120), mat);
    parent.add(mesh);
  }

  resize(w, h) {
    const aspect = w / h;
    this.w = w;
    this.h = h;
    this.camera.aspect = aspect;
    const portrait = aspect < 0.82;
    const tablet = aspect >= 0.82 && aspect < 1.25;
    if (portrait) {
      this.hero.position.set(0.18, -2.28, 0);
      this.hero.scale.setScalar(0.86);
      this.camBase = new THREE.Vector3(0, 0.45, 10.7);
      this.lookBase = new THREE.Vector3(0, -0.1, 0);
    } else if (tablet) {
      this.hero.position.set(2.1, -1.35, 0);
      this.hero.scale.setScalar(0.95);
      this.camBase = new THREE.Vector3(0, 0.15, 11.8);
      this.lookBase = new THREE.Vector3(0.2, -0.15, 0);
    } else {
      this.hero.position.set(2.48, -0.42, 0);
      this.hero.scale.setScalar(1.0);
      this.camBase = new THREE.Vector3(0, 0.2, 11.3);
      this.lookBase = new THREE.Vector3(0.1, 0.05, 0);
    }
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.lookBase);
    this.camera.updateProjectionMatrix();
  }

  update(dt, t) {
    this.t = t;
    this.pointer.x = lerp(this.pointer.x, this.pointer.tx, 1 - Math.exp(-3.2 * dt));
    this.pointer.y = lerp(this.pointer.y, this.pointer.ty, 1 - Math.exp(-3.2 * dt));
    const px = this.pointer.x;
    const py = this.pointer.y;
    this.camera.position.set(this.camBase.x + px * 0.42, this.camBase.y + py * 0.2, this.camBase.z);
    this.camera.lookAt(this.lookBase.x + px * 0.12, this.lookBase.y + py * 0.06, this.lookBase.z);

    this.planet.rotation.y += dt * 0.055;
    this.ringGroup.rotation.z += dt * 0.012;
    this.sparkles.rotation.y -= dt * 0.04;
    this.stars.rotation.y += dt * 0.0035;
    this.far[0].rotation.y += dt * 0.05;
    this.far[1].rotation.y -= dt * 0.04;

    if (this.sun) {
      const u = this.sun.userData;
      const pulse = 1 + Math.sin(t * 2.1) * 0.05;
      u.ball.scale.setScalar(pulse);
      u.glow.scale.setScalar(2.5 * (1 + Math.sin(t * 2.1 + 0.6) * 0.08));
      u.rays.rotation.z += dt * 0.35;
    }
    if (this.desk) {
      const halo = this.desk.userData.halo;
      if (halo) {
        halo.position.y = 1.21 + Math.sin(t * 2.2) * 0.025;
        halo.rotation.z += dt * 0.5;
      }
      this.desk.userData.gary.position.y = Math.sin(t * 1.4) * 0.008;
    }

    for (const o of this.orbiters) {
      const a = o.phase + t * o.speed;
      const x = Math.cos(a) * o.radius;
      const z = Math.sin(a) * o.radius * o.zDepth;
      const y = Math.sin(a) * o.radius * o.yDepth + Math.sin(t * 1.3 + o.phase * 2.0) * o.bob;
      o.obj.position.set(x, y, z);
      if (o.face) {
        o.obj.rotation.y = -a * 0.35 + (o.wobble !== undefined ? Math.sin(t * 1.1 + o.wobble) * 0.22 : 0);
        o.obj.rotation.z = Math.sin(t * 0.9 + o.phase) * 0.06;
        o.obj.rotation.x = Math.sin(t * 0.7 + o.phase * 1.3) * 0.05;
      } else {
        o.obj.rotation.y += dt * o.spin;
        o.obj.rotation.z = Math.sin(t * 0.6 + o.phase) * 0.1;
      }
      // gentle scale with depth
      if (o.wobble !== undefined) {
        const s = 0.68 + (z / (o.radius * o.zDepth)) * 0.1;
        o.obj.scale.setScalar(s);
      }
    }
  }

  dispose() {
    window.removeEventListener('pointermove', this._onPointer);
  }
}
