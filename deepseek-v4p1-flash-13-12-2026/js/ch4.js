import * as THREE from 'three';
import {
  clamp, lerp, damp, rand, TAU, wait, tween, Ease, makeSky, addLights, Particles, Motes,
  toon, flat, glowSprite, glyphSprite, makeSign, shadowify, disposeObject3D, angleLerp, pick,
} from './core.js';
import { createGary } from './player.js';
import { audio } from './audio.js';

const GOLD = '#e8b53a';
const PLAY = { minX: -9.8, maxX: 9.8, minZ: -1.8, maxZ: 11.2 };

/* ================================================================ */
/*  PATCH 4.0.0 — THE FINAL OFFER                                    */
/* ================================================================ */
export async function runChapter4(app) {
  const { ui, input } = app;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#1b130c', .007);
  const camera = new THREE.PerspectiveCamera(58, 1, .1, 500);
  makeSky(scene, { top: '#0f1a13', bottom: '#4a3313', exponent: .62, stars: app.isMobile ? 180 : 420, starColor: '#ffe7a8' });
  const lights = addLights(scene, { sky: '#ffe8b0', ground: '#2a1c10', hemi: 1.35, sun: 2.7, sunColor: '#ffe2a0', sunPos: [5, 22, 12], fill: true, fillColor: '#6b9a6f', shadowSize: 30, shadowMap: app.isMobile ? 1024 : 2048 });
  const keyLight = new THREE.PointLight('#ffd27a', 140, 48, 1.6);
  keyLight.position.set(0, 12, 7);
  scene.add(keyLight);
  const bossLight = new THREE.PointLight('#ffdf9a', 110, 42, 1.5);
  bossLight.position.set(0, 13, -9);
  scene.add(bossLight);
  const rimLight = new THREE.PointLight('#5cff9a', 70, 40, 1.7);
  rimLight.position.set(-12, 7, -10);
  scene.add(rimLight);
  const amb = new THREE.AmbientLight('#6b5a3f', .35);
  scene.add(amb);

  const particles = new Particles(scene, app.isMobile ? 650 : 1000);
  const motes = new Motes(scene, app.isMobile ? 55 : 100, { x: 28, y: 18, yMin: 1, z: 24 }, '#ffe7a8', .15, .65);

  /* ---------------- table ---------------- */
  const arena = new THREE.Group();
  scene.add(arena);

  function tableTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(512, 512, 100, 512, 512, 640);
    g.addColorStop(0, '#6a442a');
    g.addColorStop(.65, '#4a2e1c');
    g.addColorStop(1, '#2a180f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = 'rgba(120,80,45,.18)';
    for (let i = 0; i < 80; i++) {
      ctx.beginPath();
      const y = rand(0, 1024);
      ctx.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) ctx.lineTo(x, y + Math.sin(x * .012 + i) * 9 + rand(-3, 3));
      ctx.lineWidth = rand(.7, 2.4);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,205,90,.85)';
    ctx.lineWidth = 4;
    for (const r of [330, 362, 474]) { ctx.beginPath(); ctx.arc(512, 512, r, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = 'rgba(160,28,44,.55)';
    ctx.fillRect(402, 0, 220, 1024);
    ctx.strokeStyle = 'rgba(232,181,58,.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(402, 0, 220, 1024);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232,181,58,.25)';
    ctx.font = '400 58px "Titan One", sans-serif';
    ctx.fillText('OMNICORP', 512, 468);
    ctx.font = '800 20px Nunito, sans-serif';
    ctx.fillText('SHAREHOLDER VALUE STARTS HERE', 512, 502);
    ctx.strokeStyle = 'rgba(232,181,58,.72)';
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(512, 512, 498, 0, TAU); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.translate(rand(120, 900), rand(120, 900));
      ctx.rotate(rand(-.5, .5));
      ctx.fillStyle = 'rgba(245,238,220,.14)';
      ctx.fillRect(-40, -28, 80, 56);
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  const table = new THREE.Mesh(new THREE.CircleGeometry(15, 72), new THREE.MeshStandardMaterial({ map: tableTexture(), roughness: .48, metalness: .12, emissive: '#2a1509', emissiveIntensity: .4 }));
  table.rotation.x = -Math.PI / 2;
  table.scale.set(1, 1.08, 1);
  table.position.set(0, .02, 1.5);
  table.receiveShadow = true;
  arena.add(table);
  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(15.1, 14.4, 1.4, 72), flat('#1a0f0a'));
  tableBase.position.set(0, -.85, 1.5);
  tableBase.scale.z = 1.08;
  arena.add(tableBase);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(15, .18, 8, 90), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .85, roughness: .25, emissive: '#3a2400', emissiveIntensity: .3 }));
  rim.rotation.x = Math.PI / 2;
  rim.scale.z = 1.08;
  rim.position.set(0, .02, 1.5);
  arena.add(rim);

  function makeChair(x, z, rot) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, .22, 1.5), flat('#3a271a'));
    seat.position.y = 1.05;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, .28), flat('#4a3120'));
    back.position.set(0, 2.0, -.65);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.3, .16, 1.2), flat('#7d1d2b'));
    cushion.position.y = 1.2;
    const legMat = new THREE.MeshStandardMaterial({ color: GOLD, metalness: .85, roughness: .3 });
    for (const [lx, lz] of [[-.6, -.55], [.6, -.55], [-.6, .55], [.6, .55]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.0, 5), legMat);
      leg.position.set(lx, .5, lz);
      g.add(leg);
    }
    g.add(seat, back, cushion);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    arena.add(g);
  }
  for (let i = 0; i < 12; i++) {
    const a = .16 + i / 12 * .72 * TAU;
    makeChair(Math.cos(a) * 18.2, Math.sin(a) * 18.2 + 1.5, -a + Math.PI);
  }

  const paperMat = new THREE.MeshStandardMaterial({ color: '#f4ecd8', roughness: .9, side: THREE.DoubleSide });
  for (let i = 0; i < 17; i++) {
    const a = rand(0, TAU), r = rand(4, 13.5);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(rand(.7, 1.4), rand(.5, 1.0)), paperMat);
    p.rotation.x = -Math.PI / 2 + rand(-.05, .05);
    p.rotation.z = rand(0, TAU);
    p.position.set(Math.cos(a) * r, .02, 1.5 + Math.sin(a) * r * 1.05);
    arena.add(p);
  }
  for (let i = 0; i < 6; i++) {
    const a = rand(0, TAU), r = rand(6, 12);
    const glass = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, .34, 8), new THREE.MeshStandardMaterial({ color: '#d6f6ff', transparent: true, opacity: .35, roughness: .05, metalness: .1 }));
    cup.position.y = .17;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(.11, .09, .18, 8), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: .3 }));
    water.position.y = .1;
    glass.add(cup, water);
    glass.position.set(Math.cos(a) * r, 0, 1.5 + Math.sin(a) * r);
    arena.add(glass);
  }

  /* north rail */
  const rail = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .3 });
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(21, .3, .3), railMat);
  railBar.position.set(0, .7, -2.6);
  for (const x of [-8, -4, 0, 4, 8]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .7, 6), railMat);
    post.position.set(x, .35, -2.6);
    rail.add(post);
  }
  rail.add(railBar);
  arena.add(rail);
  const railGlow = glowSprite('#ffd166', 9, .1);
  railGlow.position.set(0, .9, -2.55);
  arena.add(railGlow);

  /* ---------------- the publisher ---------------- */
  const bossGroup = new THREE.Group();
  bossGroup.position.set(0, 0, -9.6);
  arena.add(bossGroup);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(9, 11, 1.2), flat('#3a1018'));
  chairBack.position.set(0, 6, -2.4);
  const chairFrame = new THREE.Mesh(new THREE.BoxGeometry(9.8, .6, 1.4), railMat);
  chairFrame.position.set(0, 11.6, -2.4);
  const chairSideL = new THREE.Mesh(new THREE.BoxGeometry(.6, 11, 1.4), railMat);
  chairSideL.position.set(-4.7, 6, -2.4);
  const chairSideR = chairSideL.clone();
  chairSideR.position.x = 4.7;
  const chairCushion = new THREE.Mesh(new THREE.BoxGeometry(6.4, 7, .4), flat('#6e1724'));
  chairCushion.position.set(0, 6.5, -1.7);
  bossGroup.add(chairBack, chairFrame, chairSideL, chairSideR, chairCushion);

  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd15a', metalness: .45, roughness: .3, emissive: '#6a4200', emissiveIntensity: .28, flatShading: true });
  const darkSuit = flat('#17151f');
  const redSilk = new THREE.MeshStandardMaterial({ color: '#8f1329', roughness: .6, metalness: .1 });

  const bust = new THREE.Group();
  bust.position.y = 3.4;
  bossGroup.add(bust);
  const suitMat = new THREE.MeshStandardMaterial({ color: '#2b2638', roughness: .6, metalness: .16, flatShading: true });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 2.2, 5.4, 10), suitMat);
  torso.position.y = -.1;
  torso.castShadow = true;
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(1.35, 9, 7), suitMat);
  shoulderL.position.set(-4.0, 1.9, 0);
  shoulderL.scale.set(1.3, .9, 1.1);
  const shoulderR = shoulderL.clone(); shoulderR.position.x = 4.0;
  const epauletteL = new THREE.Mesh(new THREE.BoxGeometry(1.3, .18, .9), goldMat);
  epauletteL.position.set(-4.0, 2.75, 0);
  epauletteL.rotation.z = -.18;
  const epauletteR = epauletteL.clone(); epauletteR.position.x = 4.0; epauletteR.rotation.z = .18;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.5, 1.6, 10), goldMat);
  neck.position.set(0, 3.3, .2);
  const shirt = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 3), toon('#f2ebd8'));
  shirt.position.set(0, 1.55, 3.5);
  shirt.rotation.z = Math.PI;
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(.5, 2.9, .25), suitMat);
  lapelL.position.set(-1.35, 1.6, 3.72);
  lapelL.rotation.z = .22;
  const lapelR = lapelL.clone(); lapelR.position.x = 1.35; lapelR.rotation.z = -.22;
  const tie = new THREE.Mesh(new THREE.ConeGeometry(.45, 2.9, 4), redSilk);
  tie.position.set(0, 1.9, 3.95);
  tie.rotation.x = -.06;
  const tiePin = new THREE.Mesh(new THREE.OctahedronGeometry(.2, 0), goldMat);
  tiePin.position.set(0, 2.9, 4.02);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(.7, .06, .4), toon('#e9dcc4'));
  pocket.position.set(2.5, 1.1, 3.0);
  pocket.rotation.z = -.2;
  const pocketSquare = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 3), redSilk);
  pocketSquare.position.set(2.5, 1.45, 3.05);
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), goldMat);
    btn.position.set(.05, 1.3 - i * .55, 4.08);
    bust.add(btn);
  }
  const apron = new THREE.Mesh(new THREE.BoxGeometry(3.4, .18, .18), goldMat);
  apron.position.set(0, -1.5, 3.15);
  bust.add(torso, shoulderL, shoulderR, epauletteL, epauletteR, neck, shirt, lapelL, lapelR, tie, tiePin, pocket, pocketSquare, apron);
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#f2ebd8', roughness: .8 });

  const head = new THREE.Group();
  head.position.y = 5.4;
  bust.add(head);
  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(3.5, 1), goldMat);
  skull.scale.set(1.04, 1.1, .9);
  skull.castShadow = true;
  head.add(skull);
  const face = new THREE.Group();
  face.position.set(0, -.1, 2.8);
  head.add(face);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(3.4, .7, .4), new THREE.MeshStandardMaterial({ color: '#2b1209', roughness: .8 }));
  mouth.position.y = -1.25;
  mouth.rotation.z = .03;
  face.add(mouth);
  for (let i = 0; i < 7; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(.33, .28, .12), new THREE.MeshBasicMaterial({ color: '#fff2cf' }));
    tooth.position.set(-1.32 + i * .44, -.98, .24);
    face.add(tooth);
  }
  const weakPoints = [];
  const eyeData = [
    { x: -1.25, y: .85, color: '#ff9f1c' },
    { x: 1.25, y: .85, color: '#ff9f1c' },
    { x: 0, y: -1.25, color: '#ff4d6d' },
  ];
  eyeData.forEach((e, i) => {
    const socket = new THREE.Mesh(new THREE.TorusGeometry(.6, .13, 7, 22), goldMat);
    socket.position.set(e.x, e.y, .1);
    face.add(socket);
    const dollar = glyphSprite('$', { color: '#5a3a00', scale: .8, strokeWidth: .02 });
    dollar.position.set(e.x, e.y, .32);
    face.add(dollar);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: .1, toneMapped: false }));
    orb.position.set(e.x, e.y, .4);
    const glow = glowSprite(e.color, 1.8, .08);
    glow.position.set(e.x, e.y, .45);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.66, .045, 5, 22), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: .1, toneMapped: false }));
    ring.position.set(e.x, e.y, .42);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.05, .16, 4.5, 8, 1, true), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beacon.position.set(e.x, e.y + 2.4, .4);
    face.add(orb, glow, ring, beacon);
    weakPoints.push({ index: i, color: e.color, orb, glow, ring, beacon, dollar, socket, pos: new THREE.Vector3() });
  });
  const crown = new THREE.Group();
  crown.position.y = 3.7;
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, .5, 12), goldMat);
  crown.add(crownBase);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(.34, 1.3, 5), goldMat);
    spike.position.set(Math.cos(a) * 2.1, .85, Math.sin(a) * 2.1);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.16, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ff4d6d' : '#4ecdc4' }));
    gem.position.set(Math.cos(a) * 2.1, 1.25, Math.sin(a) * 2.1);
    crown.add(spike, gem);
  }
  head.add(crown);
  const hands = [];
  for (const side of [-1, 1]) {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(.85, 0), goldMat);
    palm.scale.set(1.1, .7, 1.3);
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, 1.3, 5), goldMat);
      finger.position.set(-.5 + f * .33, .1, .8);
      finger.rotation.x = .9;
      hand.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(.15, .12, .9, 5), goldMat);
    thumb.position.set(side * .45, -.1, .45);
    thumb.rotation.z = side * .7;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, .4, 8), cuffMat);
    cuff.position.set(-side * .2, -.05, -.55);
    cuff.rotation.x = .5;
    const wisp = glowSprite('#7dffcc', 1.4, .2);
    hand.add(palm, thumb, cuff, wisp);
    hand.position.set(side * 6.0, 1.6, 1.4);
    head.add(hand);
    hands.push({ group: hand, hand, side, baseY: 1.6, baseX: side * 6.0 });
  }
  const aura = glowSprite('#ffd166', 22, .16);
  aura.position.set(0, 5, -1);
  bossGroup.add(aura);
  const orbitingCoins = [];
  for (let i = 0; i < 10; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .06, 12), goldMat);
    coin.rotation.x = Math.PI / 2;
    bossGroup.add(coin);
    orbitingCoins.push({ mesh: coin, a: i / 10 * TAU, r: 6 + rand(-1, 1), y: 5 + rand(-2.5, 3), speed: rand(.2, .5) });
  }

  const boss = {
    group: bossGroup, bust, head, skull, face, crown, hands, weakPoints, aura, orbitingCoins,
    hp: 24, maxHp: 24, phase: 1, state: 'idle', timer: 0, attack: null, attacksDone: 0, hitT: 0,
  };
  const B = {
    state: 'intro', failing: false, cinematic: false, finished: false, shake: 0, hitStop: 0,
    attacking: null, attackTime: 0, attackDur: 0, attackEvents: [], attacksDone: 0,
    hammerStage: false, hammerHeld: false, hammerObj: null, targetWeak: 0,
    elapsed: 0, invincible: false, pickups: [], coins: [], markers: [], planes: [], thrown: [], effects: [],
    crateTimer: 2.0, firstVuln: true, laser: null,
  };
  let resolveChapter;
  const chapterDone = new Promise(r => { resolveChapter = r; });

  /* background */
  const bg = new THREE.Group();
  scene.add(bg);
  function chartTexture(up) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(6,14,10,.88)';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(0, i * 48); ctx.lineTo(512, i * 48); ctx.stroke(); }
    let x = 24, y = 280;
    for (let i = 0; i < 16; i++) {
      const nx = x + 30;
      const ny = clamp(y + rand(-55, 50), 40, 340);
      ctx.strokeStyle = up ? '#5cff8a' : '#ff5c5c';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
      x = nx; y = ny;
    }
    ctx.fillStyle = up ? '#5cff8a' : '#ff5c5c';
    ctx.font = '900 28px monospace';
    ctx.fillText(up ? '▲ +420%' : '▼ -69%', 24, 42);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  for (let i = 0; i < 8; i++) {
    const chart = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ map: chartTexture(i % 3 !== 0), transparent: true, opacity: .5, toneMapped: false, side: THREE.DoubleSide }));
    const a = rand(0, TAU), r = rand(27, 46);
    chart.position.set(Math.cos(a) * r, rand(7, 20), Math.sin(a) * r - 5);
    chart.lookAt(0, 6, 0);
    chart.userData.ph = rand(0, TAU);
    bg.add(chart);
  }
  const giantDollar = glyphSprite('$', { color: '#ffd166', scale: 20, strokeWidth: 0, weight: 900 });
  giantDollar.material.opacity = .09;
  giantDollar.position.set(-28, 18, -38);
  bg.add(giantDollar);
  const bgCoins = [];
  for (let i = 0; i < 18; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .08, 10), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .3 }));
    coin.rotation.x = rand(0, TAU);
    coin.position.set(rand(-30, 30), rand(1, 22), rand(-35, -8));
    coin.userData = { spin: rand(-1.5, 1.5), baseY: coin.position.y, ph: rand(0, TAU) };
    bg.add(coin);
    bgCoins.push(coin);
  }
  const bgPapers = [];
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(rand(.6, 1.4), rand(.4, 1)), new THREE.MeshBasicMaterial({ color: '#f3e6c8', transparent: true, opacity: .22, side: THREE.DoubleSide }));
    p.position.set(rand(-22, 22), rand(1, 16), rand(-25, -5));
    p.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    p.userData = { spin: rand(-.5, .5), ph: rand(0, TAU), baseY: p.position.y };
    bg.add(p);
    bgPapers.push(p);
  }

  /* ---------------- player ---------------- */
  const gary = createGary({ tunicColor: '#2f6f8f', trimColor: '#ffd166' });
  gary.root.position.set(0, 0, 8.4);
  gary.root.rotation.y = Math.PI;
  scene.add(gary.root);
  const P = {
    pos: gary.root.position, vel: new THREE.Vector3(), hearts: 5, maxHearts: 5,
    invuln: 0, dashT: 0, dashCd: 0, dashDir: new THREE.Vector3(0, 0, -1),
    throwCd: 0, ammo: 4, maxAmmo: 4, facing: new THREE.Vector3(0, 0, -1),
  };

  const camRig = { offset: new THREE.Vector3(0, 11.8, 14.8), look: new THREE.Vector3(0, 3.6, 4), short: false, cine: false, cinePos: new THREE.Vector3(), cineLook: new THREE.Vector3() };
  function applyResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    const portrait = camera.aspect < .85;
    camRig.short = window.innerHeight < 520 && camera.aspect > 1.35;
    if (camRig.short) {
      camRig.offset.set(0, 14.0, 21.0);
      camera.fov = 72;
    } else {
      camRig.offset.set(0, portrait ? 14.4 : 11.8, portrait ? 18.6 : 14.8);
      camera.fov = portrait ? 63 : 60;
    }
    camera.position.copy(P.pos).add(camRig.offset);
    camera.updateProjectionMatrix();
  }
  applyResize();
  camera.position.copy(P.pos).add(camRig.offset);
  camera.lookAt(0, 3, 4);

  /* ---------------- laser ---------------- */
  const laserGroup = new THREE.Group();
  laserGroup.position.set(0, 0, -9.6);
  scene.add(laserGroup);
  const laserCoreGeo = new THREE.BoxGeometry(.36, .06, 26);
  laserCoreGeo.translate(0, 0, 13);
  const laserLineGeo = new THREE.BoxGeometry(.07, .02, 26);
  laserLineGeo.translate(0, 0, 13);
  const laserMesh = new THREE.Mesh(laserCoreGeo, new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  laserMesh.position.y = .22;
  laserMesh.visible = false;
  laserGroup.add(laserMesh);
  const laserLine = new THREE.Mesh(laserLineGeo, new THREE.MeshBasicMaterial({ color: '#ff9f1c', transparent: true, opacity: .5, toneMapped: false }));
  laserLine.position.y = .05;
  laserLine.visible = false;
  laserGroup.add(laserLine);

  /* ---------------- pickups / throws ---------------- */
  function makeAssetCrate(x, z) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(.8, .8, .8), new THREE.MeshStandardMaterial({ color: '#3b2a18', roughness: .6, metalness: .2 }));
    box.position.y = .5;
    box.rotation.y = rand(0, TAU);
    const band = new THREE.Mesh(new THREE.BoxGeometry(.84, .12, .84), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .7, roughness: .3 }));
    band.position.y = .5;
    const glow = glowSprite('#ffd166', 2, .45);
    glow.position.y = .55;
    const label = glyphSprite('ASSET', { color: '#ffe7a8', scale: .45, strokeWidth: .02 });
    label.position.y = 1.4;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.25, .6, 4, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .09, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    beam.position.y = 2.2;
    g.add(box, band, glow, label, beam);
    g.position.set(x, 0, z);
    scene.add(g);
    B.pickups.push({ group: g, label, glow, life: 18, bob: rand(0, TAU) });
    audio.sfx('coin');
  }

  function spawnHammerPickup() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 2.0, 6), toon('#8a5a3b'));
    handle.rotation.z = .65;
    const head = new THREE.Mesh(new THREE.BoxGeometry(.9, .42, .42), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .24, emissive: '#6a4200', emissiveIntensity: .55 }));
    head.position.set(.62, .78, 0);
    head.rotation.z = -.2;
    const glow = glowSprite('#ffd166', 4, .6);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.7, 1.8, 10, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .11, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    beam.position.y = 5;
    const label = glyphSprite("BRENDA'S HAMMER", { color: '#ffe7a8', scale: .9, strokeWidth: .03 });
    label.position.y = 2.3;
    g.add(handle, head, glow, beam, label);
    g.position.set(clamp(P.pos.x + rand(-2, 2), PLAY.minX + 1, PLAY.maxX - 1), .4, clamp(P.pos.z - 2.5, PLAY.minZ + 1.5, PLAY.maxZ - 1));
    scene.add(g);
    B.hammerObj = { group: g, label, glow, beam };
  }

  function spawnCoinRing(gapAngle, speed = 7.2, count = 14) {
    const origin = new THREE.Vector3(0, .65, -8.2);
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU;
      const da = Math.abs(((a - gapAngle + Math.PI * 3) % TAU) - Math.PI);
      if (da < .52) continue;
      const coin = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .08, 12), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .25, emissive: '#6a4200', emissiveIntensity: .4 }));
      disc.rotation.x = Math.PI / 2;
      const glow = glowSprite('#ffd166', 1.0, .5);
      coin.add(disc, glow);
      coin.position.set(origin.x + Math.cos(a) * 1.5, .62, origin.z + Math.sin(a) * 1.5);
      scene.add(coin);
      B.coins.push({ group: coin, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, radius: .4, life: 4.5 });
    }
    audio.sfx('coin');
  }

  function spawnPriceHike(count = 4) {
    for (let i = 0; i < count; i++) {
      const x = rand(PLAY.minX + 1, PLAY.maxX - 1);
      const z = rand(PLAY.minZ + 1, PLAY.maxZ - 1);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.7, .95, 28), new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: .75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, .06, z);
      scene.add(ring);
      B.markers.push({ mesh: ring, x, z, t: 1.15, maxT: 1.15, radius: 1.2 });
    }
    audio.sfx('glitch');
  }

  function spawnEulaPlane() {
    const g = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(.95, .65), new THREE.MeshBasicMaterial({ color: '#f6ead0', side: THREE.DoubleSide }));
    paper.rotation.x = -.4;
    const glow = glowSprite('#c7ffd7', .8, .22);
    g.add(paper, glow);
    const a = rand(0, TAU);
    g.position.set(Math.cos(a) * 3, rand(2.5, 5), -8 + Math.sin(a) * 2);
    scene.add(g);
    B.planes.push({ group: g, speed: 3.2, life: 8, turn: rand(1.2, 2.2), radius: .55, vx: 0, vz: 1 });
    audio.sfx('throw');
  }

  function spawnThrowCube(from, wp) {
    const g = new THREE.Group();
    const cube = new THREE.Mesh(new THREE.BoxGeometry(.38, .38, .38), new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#7a4b00', emissiveIntensity: .8, roughness: .3, metalness: .3 }));
    const glow = glowSprite('#ffd166', 1.2, .7);
    g.add(cube, glow);
    g.position.copy(from);
    scene.add(g);
    B.thrown.push({ group: g, cube, from: from.clone(), wp, t: 0, dur: .46 });
    audio.sfx('throw');
    app.stats.throws++;
  }

  function immuneText(pos) {
    const s = glyphSprite('IMMUNE TO FEEDBACK', { color: '#ffb3b3', scale: 1.05, strokeWidth: .02 });
    s.position.copy(pos);
    scene.add(s);
    B.effects.push({ sprite: s, t: 0, dur: 1.1 });
  }

  /* ---------------- boss logic ---------------- */
  function updateBossBar() {
    ui.setBoss(true, { name: 'THE PUBLISHER', sub: 'LIFETIME CUSTOMER VALUE', hp: Math.max(0, boss.hp), max: boss.maxHp, phase: boss.phase });
  }

  function damageBoss(n = 1) {
    if (boss.state === 'stagger' || boss.state === 'dead' || B.hammerStage) return;
    if (boss.hp <= 1) return;
    boss.hp = Math.max(1, boss.hp - n);
    boss.hitT = .3;
    B.shake = .45;
    audio.sfx('hit');
    updateBossBar();
    if (boss.phase === 1 && boss.hp <= 16) {
      boss.phase = 2;
      audio.sfx('roar');
      B.shake = .8;
      ui.setGlitch(true);
      setTimeout(() => ui.setGlitch(false), 500);
      ui.banner('PHASE 2', { sub: 'SYNERGY ACTIVATED' });
      ui.toast('<b>THE PUBLISHER:</b> HORIZONTAL INTEGRATION COMPLETE. I BOUGHT YOUR FRIENDS FOR PARTS.', 3800);
      P.hearts = Math.min(P.maxHearts, P.hearts + 1);
      ui.setHearts(P.hearts, P.maxHearts);
      updateBossBar();
    } else if (boss.phase === 2 && boss.hp <= 8) {
      boss.phase = 3;
      audio.sfx('roar');
      B.shake = .9;
      ui.setGlitch(true);
      setTimeout(() => ui.setGlitch(false), 500);
      ui.banner('FINAL OFFER', { sub: 'TERMS AND CONDITIONS APPLY' });
      ui.toast('<b>THE PUBLISHER:</b> FINAL OFFER: I WILL FORGIVE YOUR STUDENT LOANS. TERMS APPLY. YOU ARE THE TERMS.', 4200);
      P.hearts = Math.min(P.maxHearts, P.hearts + 1);
      ui.setHearts(P.hearts, P.maxHearts);
      updateBossBar();
    }
    if (boss.hp <= 1) startHammerStage();
  }

  async function startHammerStage() {
    if (B.hammerStage) return;
    B.hammerStage = true;
    boss.state = 'stagger';
    B.state = 'stagger';
    clearHostiles();
    weakPointVisuals(false);
    ui.vulnBanner(false);
    ui.setTouchVisible(false);
    ui.banner('FINISH THE QUARTER', { sub: 'AN UNRELEASED ASSET HAS ARRIVED' });
    audio.sfx('boom');
    B.shake = .7;
    await wait(.7);
    spawnHammerPickup();
    ui.setControlHint("COLLECT BRENDA'S HAMMER");
    ui.toast("<b>KEVIN:</b> Gary! Brenda's hammer! It still has her bookmark in it! Pick it up and finish the quarter!", 5000);
    audio.sfx('victory');
  }

  function pickHammer() {
    if (!B.hammerObj || B.hammerHeld) return;
    B.hammerHeld = true;
    const g = B.hammerObj.group;
    scene.remove(g);
    disposeObject3D(g);
    B.hammerObj = null;
    ui.banner("BRENDA'S HAMMER", { sub: 'TAP / CLICK TO THROW' });
    ui.setControlHint('TAP / CLICK — THROW THE HAMMER &nbsp;·&nbsp; FINISH THE QUARTER');
    audio.sfx('heal');
    B.state = 'hammerHeld';
    ui.setTouchVisible(false);
  }

  async function throwHammer() {
    if (B.cinematic || !B.hammerHeld) return;
    B.cinematic = true;
    B.state = 'cinematic';
    ui.vulnBanner(false);
    ui.hideHUD();
    ui.clearBanner();
    audio.sfx('dash');
    const hammer = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, 2.4, 6), toon('#8a5a3b'));
    handle.rotation.z = .6;
    const headPart = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5, .5), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .22, emissive: '#8a5a00', emissiveIntensity: .8 }));
    headPart.position.set(.8, .95, 0);
    headPart.rotation.z = -.2;
    const glow = glowSprite('#ffd166', 4, .8);
    hammer.add(handle, headPart, glow);
    hammer.position.copy(P.pos).add(new THREE.Vector3(0, 1.4, 0));
    scene.add(hammer);
    const start = hammer.position.clone();
    const target = new THREE.Vector3(0, 8.2, -7.2);
    camRig.cine = true;
    camRig.cinePos.set(10, 10, 7);
    camRig.cineLook.set(0, 7, -5);
    tween({ duration: 1.1, ease: Ease.inQuad, onUpdate: k => {
      hammer.position.lerpVectors(start, target, k);
      hammer.position.y += Math.sin(k * Math.PI) * 3.5;
      hammer.rotation.x = k * 14;
      hammer.rotation.z = k * 9;
      if (Math.random() < .5) particles.spawn(hammer.position.x, hammer.position.y, hammer.position.z, '#ffd166', { speed: 1.2, life: .4, size: 2.2, gravity: 0 });
    } });
    await wait(1.1);
    ui.flash();
    B.shake = 1.5;
    audio.sfx('boom');
    particles.burst(0, 9.6, -6.4, '#ffd166', 70, { speed: 12, life: 1.3, size: 4, gravity: 4 });
    scene.remove(hammer);
    disposeObject3D(hammer);
    boss.hp = 0;
    updateBossBar();
    boss.skull.material = new THREE.MeshStandardMaterial({ color: '#6e5a2c', metalness: .5, roughness: .6, flatShading: true });
    boss.head.rotation.x = -.35;
    B.shake = 1;
    await wait(.6);
    const tiny = new THREE.Group();
    const paperBody = new THREE.Mesh(new THREE.BoxGeometry(1.0, .7, .5), new THREE.MeshStandardMaterial({ color: '#f2ead6', roughness: .9 }));
    paperBody.position.y = .2;
    const tinyEyeL = new THREE.Mesh(new THREE.SphereGeometry(.08, 6, 5), new THREE.MeshBasicMaterial({ color: '#241b3a' }));
    tinyEyeL.position.set(-.2, .35, .27);
    const tinyEyeR = tinyEyeL.clone(); tinyEyeR.position.x = .2;
    const tinyTie = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 3), new THREE.MeshBasicMaterial({ color: '#8f1329' }));
    tinyTie.position.set(0, .05, .28);
    tiny.add(paperBody, tinyEyeL, tinyEyeR, tinyTie);
    tiny.position.set(0, 8, -6.2);
    scene.add(tiny);
    audio.music('sadlad');
    camRig.cinePos.set(6, 9, 3);
    camRig.cineLook.set(0, 8, -6);
    await ui.say([
      { who: 'pub', name: 'THE PUBLISHER?', text: '...I just wanted the numbers to go up.' },
      { who: 'kevin', text: "Oh no. He's a startup." },
      { who: 'gary', text: 'I am sorry.' },
      { who: 'pub', name: 'THE PUBLISHER?', text: "No you're not." },
      { who: 'system', text: "ASSET 'THE PUBLISHER' HAS BEEN MOVED TO THE RECYCLE BIN." },
    ], { canSkip: true, showHint: false });
    const coupon = makeSign(['ONE (1) FREE EXISTENCE', 'EXPIRES NEVER'], { bg: '#f7e8bd', worldW: 4.2, worldH: 2.0 });
    coupon.position.set(0, 3, 1);
    coupon.rotation.x = -.25;
    coupon.rotation.y = .3;
    scene.add(coupon);
    const cglow = glowSprite('#ffd166', 8, .35);
    cglow.position.copy(coupon.position);
    scene.add(cglow);
    audio.sfx('victory');
    await wait(1.4);
    await ui.fade(true);
    B.finished = true;
    resolveChapter();
  }

  /* ---------------- attacks ---------------- */
  function chooseAttack() {
    const pool = boss.phase === 1 ? ['coins', 'hikes'] : ['coins', 'hikes', 'eula', 'laser'];
    let a = pick(pool);
    if (a === B.attacking) a = pick(pool);
    return a;
  }

  function beginTelegraph() {
    if (B.state !== 'fight' || B.hammerStage) return;
    boss.state = 'telegraph';
    boss.timer = boss.phase >= 3 ? .58 : .88;
    boss.attack = chooseAttack();
    B.attacking = boss.attack;
    audio.sfx('glitch');
    boss.weakPoints.forEach(w => { w.dollar.material.opacity = .3; });
    if (boss.attack === 'hikes') ui.toast('<b>THE PUBLISHER:</b> PRICE INCREASE INCOMING. WE APPRECIATE YOUR FLEXIBILITY.', 2200);
    if (boss.attack === 'laser') ui.toast('<b>THE PUBLISHER:</b> PLEASE REMAIN SEATED. THIS IS A MANDATORY SYNERGY SESSION.', 2200);
  }

  function fireAttack() {
    boss.state = 'attack';
    B.attackTime = 0;
    B.attackDur = { coins: 2.3, hikes: 2.2, eula: 2.8, laser: 3.1 }[boss.attack];
    B.attackEvents = [];
    if (boss.attack === 'coins') {
      B.attackEvents = [
        { t: 0, fn: () => spawnCoinRing(rand(0, TAU), 7) },
        { t: .55, fn: () => spawnCoinRing(rand(0, TAU), 7.6) },
        { t: 1.1, fn: () => spawnCoinRing(rand(0, TAU), 8.2) },
      ];
      audio.sfx('wave');
    } else if (boss.attack === 'hikes') {
      B.attackEvents = [
        { t: 0, fn: () => spawnPriceHike(boss.phase >= 3 ? 5 : 4) },
        { t: 1.0, fn: () => spawnPriceHike(boss.phase >= 3 ? 5 : 4) },
      ];
    } else if (boss.attack === 'eula') {
      const n = boss.phase >= 3 ? 5 : 4;
      for (let i = 0; i < n; i++) B.attackEvents.push({ t: .15 + i * .35, fn: spawnEulaPlane });
    } else if (boss.attack === 'laser') {
      B.laser = { phase: 'telegraph', t: 0, angle: -1.15 };
      audio.sfx('wave');
    }
  }

  function endAttack() {
    boss.state = 'idle';
    B.attacksDone++;
    B.attacking = null;
    B.attackEvents = [];
    if (B.laser) { B.laser = null; laserMesh.visible = false; laserLine.visible = false; }
    if (B.attacksDone >= 2) openVulnerable();
    else beginTelegraph();
  }

  function openVulnerable() {
    boss.state = 'vulnerable';
    B.state = 'vulnerable';
    boss.timer = boss.phase >= 3 ? 4.2 : 5.0;
    B.attacksDone = 0;
    clearHostiles();
    weakPointVisuals(true);
    ui.vulnBanner(true, 'WEAK POINT EXPOSED — THROW!');
    audio.sfx('solve');
    particles.burst(0, 7, -6.5, '#ffd166', 30, { speed: 6, life: .8, size: 3, gravity: 2 });
  }

  function closeVulnerable() {
    boss.state = 'idle';
    B.state = 'fight';
    weakPointVisuals(false);
    ui.vulnBanner(false);
    beginTelegraph();
  }

  function weakPointVisuals(on) {
    boss.weakPoints.forEach(w => {
      w.orb.material.opacity = on ? .95 : .08;
      w.glow.material.opacity = on ? .9 : .06;
      w.ring.material.opacity = on ? 1 : .08;
      w.dollar.material.opacity = on ? 0 : 1;
      w.orb.scale.setScalar(on ? 1 : .6);
      w.beacon.material.opacity = on ? .12 : 0;
      w.beacon.visible = on;
    });
    boss.aura.material.color.set(on ? '#ff4d6d' : '#ffd166');
    boss.aura.material.opacity = on ? .28 : .16;
  }

  function clearHostiles() {
    for (const c of B.coins) { scene.remove(c.group); disposeObject3D(c.group); }
    B.coins.length = 0;
    for (const m of B.markers) { scene.remove(m.mesh); disposeObject3D(m.mesh); }
    B.markers.length = 0;
    for (const p of B.planes) { scene.remove(p.group); disposeObject3D(p.group); }
    B.planes.length = 0;
    B.laser = null;
    laserMesh.visible = false;
    laserLine.visible = false;
  }

  function updateLaser(dt) {
    if (!B.laser) return;
    const L = B.laser;
    if (L.phase === 'telegraph') {
      L.t += dt;
      laserLine.visible = true;
      laserLine.rotation.y = L.angle;
      laserLine.material.opacity = .25 + Math.sin(B.elapsed * 16) * .2;
      if (L.t > 1.0) { L.phase = 'sweep'; L.t = 0; laserMesh.visible = true; audio.sfx('roar'); }
    } else {
      L.t += dt;
      L.angle = -1.15 + (L.t / 1.9) * 2.3;
      laserMesh.visible = true;
      laserMesh.rotation.y = L.angle;
      laserMesh.material.opacity = .55 + Math.sin(B.elapsed * 22) * .2;
      const dx = P.pos.x, dz = P.pos.z - (-9.6);
      const dist = Math.hypot(dx, dz);
      const a = Math.atan2(dx, dz);
      const da = ((a - L.angle + Math.PI * 3) % TAU) - Math.PI;
      if (dist > 2 && dist < 26 && Math.abs(da) < .085 && P.invuln <= 0) hurtPlayer();
      if (L.t > 1.9) {
        B.laser = null;
        laserMesh.visible = false;
        laserLine.visible = false;
      }
    }
  }

  /* ---------------- player ---------------- */
  function updatePlayer(dt) {
    const move = input.moveVec();
    const mx = move.x, mz = -move.y;
    if (input.primaryJust() && P.dashCd <= 0 && !B.cinematic) {
      if (Math.hypot(mx, mz) > .1) P.dashDir.set(mx, 0, mz).normalize();
      else P.dashDir.set(0, 0, -1);
      P.dashT = .16;
      P.dashCd = 1.15;
      P.invuln = Math.max(P.invuln, .38);
      audio.sfx('dash');
      particles.burst(P.pos.x, .3, P.pos.z, '#8dfcff', 10, { speed: 4, life: .4, size: 2.4, gravity: 0, up: .6 });
    }
    if (P.dashT > 0) {
      P.dashT -= dt;
      P.vel.set(P.dashDir.x * 24, 0, P.dashDir.z * 24);
    } else {
      P.vel.x = damp(P.vel.x, mx * 7.3, 12, dt);
      P.vel.z = damp(P.vel.z, mz * 7.3, 12, dt);
    }
    P.pos.x += P.vel.x * dt;
    P.pos.z += P.vel.z * dt;
    P.pos.x = clamp(P.pos.x, PLAY.minX, PLAY.maxX);
    P.pos.z = clamp(P.pos.z, PLAY.minZ, PLAY.maxZ);
    P.dashCd = Math.max(0, P.dashCd - dt);
    P.throwCd = Math.max(0, P.throwCd - dt);
    P.invuln = Math.max(0, P.invuln - dt);
    if (Math.hypot(P.vel.x, P.vel.z) > .1) P.facing.set(P.vel.x, 0, P.vel.z).normalize();
    else P.facing.set(0, 0, -1);
    gary.setFacing(P.facing, dt);
    gary.state.speed = damp(gary.state.speed, Math.min(1.3, Math.hypot(P.vel.x, P.vel.z) / 7.3), 12, dt);
    gary.state.grounded = true;
    gary.root.position.y = 0;
    gary.update(dt);
    gary.root.visible = P.invuln > 0 ? (Math.sin(B.elapsed * 42) > -.25) : true;
    if (Math.random() < dt * 14 && Math.hypot(P.vel.x, P.vel.z) > 2) particles.spawn(P.pos.x, .06, P.pos.z, '#ffe7a8', { speed: .5, life: .35, size: 1.8, gravity: -.3 });
  }

  function chooseWeakPoint() {
    let best = 0, bd = Infinity;
    const v = new THREE.Vector3();
    boss.weakPoints.forEach((wp, i) => {
      wp.orb.getWorldPosition(v);
      v.project(camera);
      const dx = v.x - input.pointer.x, dy = v.y - input.pointer.y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function throwAsset(weakIndex) {
    if (P.throwCd > 0 || B.cinematic) return;
    if (P.ammo <= 0) {
      audio.sfx('deny');
      ui.toast('<b>KEVIN:</b> You\'re out of assets! Grab a glowing crate! The crate is the asset! Do not think about it.', 2400);
      return;
    }
    if (B.state !== 'fight' && B.state !== 'vulnerable') return;
    const wp = boss.weakPoints[weakIndex];
    if (!wp) return;
    const from = new THREE.Vector3(P.pos.x, 1.25, P.pos.z).add(P.facing.clone().multiplyScalar(.5));
    P.ammo--;
    ui.setAmmo(P.ammo, P.maxAmmo);
    P.throwCd = .34;
    spawnThrowCube(from, wp);
  }

  function pointerThrow() {
    if (B.hammerHeld) { throwHammer(); return; }
    throwAsset(chooseWeakPoint());
  }

  function hurtPlayer() {
    if (P.invuln > 0 || B.failing || B.cinematic || B.invincible) return;
    P.hearts--;
    P.invuln = 1.25;
    B.shake = .65;
    B.hitStop = .09;
    gary.state.hurt = .3;
    ui.setHearts(P.hearts, P.maxHearts);
    ui.flash('#ff3355');
    audio.sfx('hurt');
    particles.burst(P.pos.x, 1, P.pos.z, '#ff6b6b', 18, { speed: 5, life: .6, size: 3, gravity: 3 });
    if (P.hearts <= 0) failFight();
  }

  async function failFight() {
    if (B.failing) return;
    B.failing = true;
    B.state = 'failing';
    app.stats.deaths++;
    ui.setTouchVisible(false);
    ui.vulnBanner(false);
    clearHostiles();
    weakPointVisuals(false);
    ui.banner('RESTRUCTURED', { sub: 'THE PUBLISHER HAS ELIMINATED YOUR ROLE' });
    audio.sfx('explode');
    B.shake = 1;
    const keepHp = boss.hp > 16 ? 24 : boss.hp > 8 ? 16 : 8;
    await wait(1.8);
    boss.hp = Math.max(1, keepHp);
    boss.phase = boss.hp > 16 ? 1 : boss.hp > 8 ? 2 : 3;
    boss.state = 'idle';
    B.state = 'fight';
    B.failing = false;
    B.attacksDone = 0;
    B.attacking = null;
    P.hearts = P.maxHearts;
    ui.setHearts(P.hearts, P.maxHearts);
    P.invuln = 1.5;
    P.ammo = Math.max(P.ammo, 2);
    ui.setAmmo(P.ammo, P.maxAmmo);
    updateBossBar();
    beginTelegraph();
    ui.setTouchVisible(true);
    ui.toast('<b>KEVIN:</b> Rolled back. The Publisher calls it a "reorg." You are still employed. Emotionally, at least.', 3400);
  }

  /* ---------------- updates ---------------- */
  function updatePickups(dt) {
    B.crateTimer -= dt;
    if (B.crateTimer <= 0) {
      B.crateTimer = 3.2;
      if (B.pickups.length < 3) makeAssetCrate(rand(PLAY.minX + 1, PLAY.maxX - 1), rand(PLAY.minZ + 1, PLAY.maxZ - 1));
      if (P.ammo === 0) makeAssetCrate(clamp(P.pos.x + rand(-2, 2), PLAY.minX + 1, PLAY.maxX - 1), clamp(P.pos.z - 2, PLAY.minZ + 1, PLAY.maxZ - 1));
    }
    for (let i = B.pickups.length - 1; i >= 0; i--) {
      const pk = B.pickups[i];
      pk.life -= dt;
      pk.group.rotation.y += dt * 1.4;
      pk.group.position.y = .05 + Math.sin(B.elapsed * 2 + pk.bob) * .08;
      pk.label.position.y = 1.4 + Math.sin(B.elapsed * 2 + pk.bob) * .08;
      const d = Math.hypot(P.pos.x - pk.group.position.x, P.pos.z - pk.group.position.z);
      if (d < 1.25) {
        P.ammo = Math.min(P.maxAmmo, P.ammo + 1);
        ui.setAmmo(P.ammo, P.maxAmmo);
        audio.sfx('collect');
        particles.burst(pk.group.position.x, .6, pk.group.position.z, '#ffd166', 14, { speed: 4, life: .5, size: 2.5, gravity: 1 });
        scene.remove(pk.group); disposeObject3D(pk.group);
        B.pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) { scene.remove(pk.group); disposeObject3D(pk.group); B.pickups.splice(i, 1); }
    }
    /* hammer */
    if (B.hammerObj) {
      const ho = B.hammerObj;
      ho.group.rotation.y += dt * 1.2;
      ho.group.position.y = .45 + Math.sin(B.elapsed * 2.2) * .12;
      const d = Math.hypot(P.pos.x - ho.group.position.x, P.pos.z - ho.group.position.z);
      if (d < 1.35) pickHammer();
    }
  }

  function updateThrown(dt) {
    for (let i = B.thrown.length - 1; i >= 0; i--) {
      const t = B.thrown[i];
      t.t += dt;
      const k = clamp(t.t / t.dur, 0, 1);
      const wp = t.wp;
      wp.orb.getWorldPosition(wp.pos);
      const x = lerp(t.from.x, wp.pos.x, k);
      const z = lerp(t.from.z, wp.pos.z, k);
      const y = lerp(t.from.y, wp.pos.y, k) + Math.sin(k * Math.PI) * 2.2;
      t.group.position.set(x, y, z);
      t.cube.rotation.x += dt * 12;
      t.cube.rotation.y += dt * 9;
      if (k >= 1) {
        if (B.state === 'vulnerable' && !B.hammerStage) {
          damageBoss(1);
          particles.burst(wp.pos.x, wp.pos.y, wp.pos.z, wp.color, 20, { speed: 6, life: .7, size: 3, gravity: 2 });
          particles.burst(wp.pos.x, wp.pos.y, wp.pos.z, '#ffffff', 8, { speed: 3, life: .4, size: 2, gravity: 1 });
          B.shake = Math.max(B.shake, .3);
          const ftxt = glyphSprite('-1 FEEDBACK', { color: '#ffd166', scale: .65, strokeWidth: .02 });
          ftxt.position.copy(wp.pos);
          scene.add(ftxt);
          B.effects.push({ sprite: ftxt, t: 0, dur: 1.0 });
        } else {
          immuneText(wp.pos);
          particles.burst(wp.pos.x, wp.pos.y, wp.pos.z, '#c9a227', 8, { speed: 2, life: .4, size: 2, gravity: 0 });
          audio.sfx('deny');
        }
        scene.remove(t.group); disposeObject3D(t.group);
        B.thrown.splice(i, 1);
      }
    }
    for (let i = B.effects.length - 1; i >= 0; i--) {
      const e = B.effects[i];
      e.t += dt;
      e.sprite.position.y += dt * 1.1;
      e.sprite.material.opacity = 1 - e.t / e.dur;
      if (e.t >= e.dur) { scene.remove(e.sprite); disposeObject3D(e.sprite); B.effects.splice(i, 1); }
    }
  }

  function updateCoins(dt) {
    for (let i = B.coins.length - 1; i >= 0; i--) {
      const c = B.coins[i];
      c.life -= dt;
      c.group.position.x += c.vx * dt;
      c.group.position.z += c.vz * dt;
      c.group.rotation.z += dt * 8;
      const d = Math.hypot(c.group.position.x - P.pos.x, c.group.position.z - P.pos.z);
      if (d < c.radius + .5 && P.invuln <= 0) {
        hurtPlayer();
        scene.remove(c.group); disposeObject3D(c.group); B.coins.splice(i, 1); continue;
      }
      if (c.life <= 0 || Math.abs(c.group.position.x) > 19 || c.group.position.z > 18 || c.group.position.z < -22) {
        scene.remove(c.group); disposeObject3D(c.group); B.coins.splice(i, 1);
      }
    }
  }

  function updateMarkers(dt) {
    for (let i = B.markers.length - 1; i >= 0; i--) {
      const m = B.markers[i];
      const k = 1 - m.t / m.maxT;
      m.t -= dt;
      m.mesh.scale.setScalar(1 + k * .55);
      m.mesh.material.opacity = .35 + Math.sin(B.elapsed * 24) * .25;
      if (m.t <= 0) {
        const d = Math.hypot(P.pos.x - m.x, P.pos.z - m.z);
        if (d < m.radius) hurtPlayer();
        const col = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1.0, 5, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ff7b5c', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
        col.position.set(m.x, 2.5, m.z);
        scene.add(col);
        tween({ duration: .5, onUpdate: kk => { col.material.opacity = .55 * (1 - kk); col.scale.setScalar(1 + kk * 1.4); }, onComplete: () => { scene.remove(col); disposeObject3D(col); } });
        particles.burst(m.x, .4, m.z, '#ff9f1c', 20, { speed: 6, life: .7, size: 3, gravity: 3, up: 1.2 });
        scene.remove(m.mesh); disposeObject3D(m.mesh);
        B.markers.splice(i, 1);
      }
    }
  }

  function updatePlanes(dt) {
    for (let i = B.planes.length - 1; i >= 0; i--) {
      const p = B.planes[i];
      p.life -= dt;
      const dx = P.pos.x - p.group.position.x;
      const dz = P.pos.z - p.group.position.z;
      const d = Math.hypot(dx, dz) || 1;
      const targetVx = dx / d * p.speed;
      const targetVz = dz / d * p.speed;
      p.vx = damp(p.vx, targetVx, p.turn, dt);
      p.vz = damp(p.vz, targetVz, p.turn, dt);
      p.group.position.x += p.vx * dt;
      p.group.position.z += p.vz * dt;
      p.group.rotation.y = Math.atan2(p.vx, p.vz);
      p.group.rotation.z = Math.sin(B.elapsed * 3 + i) * .2;
      p.group.position.y = 2.8 + Math.sin(B.elapsed * 2 + i) * .4;
      const pd = Math.hypot(P.pos.x - p.group.position.x, P.pos.z - p.group.position.z);
      if (pd < p.radius + .5 && P.invuln <= 0) {
        hurtPlayer();
        scene.remove(p.group); disposeObject3D(p.group); B.planes.splice(i, 1); continue;
      }
      if (p.life <= 0) { scene.remove(p.group); disposeObject3D(p.group); B.planes.splice(i, 1); }
    }
  }

  function updateBossCycle(dt) {
    if (B.hammerStage) return;
    if (boss.state === 'telegraph') {
      boss.timer -= dt;
      boss.aura.material.opacity = .18 + Math.sin(B.elapsed * 18) * .1;
      if (boss.timer <= 0) fireAttack();
    } else if (boss.state === 'attack') {
      B.attackTime += dt;
      while (B.attackEvents.length && B.attackTime >= B.attackEvents[0].t) {
        const ev = B.attackEvents.shift();
        ev.fn();
      }
      if (B.attackTime >= B.attackDur) endAttack();
    }
  }

  function updateVulnerable(dt) {
    boss.timer -= dt;
    ui.vulnBanner(true, `WEAK POINT EXPOSED — ${Math.max(0, boss.timer).toFixed(1)}s`);
    if (Math.random() < dt * 20) {
      const wp = boss.weakPoints[Math.floor(rand(0, 3))];
      wp.orb.getWorldPosition(wp.pos);
      particles.spawn(wp.pos.x, wp.pos.y, wp.pos.z, wp.color, { speed: .8, life: .5, size: 2, gravity: 0 });
    }
    if (boss.timer <= 0) closeVulnerable();
  }

  function updateAnim(dt) {
    const t = B.elapsed;
    boss.head.position.y = 5.4 + Math.sin(t * 1.2) * .1;
    boss.head.rotation.z = Math.sin(t * .7) * .02;
    boss.head.rotation.x = damp(boss.head.rotation.x, B.state === 'vulnerable' ? -.18 : 0, 4, dt);
    boss.hitT = Math.max(0, boss.hitT - dt);
    if (boss.hitT > 0) boss.head.position.x = Math.sin(t * 80) * .08;
    else boss.head.position.x = damp(boss.head.position.x, 0, 12, dt);
    boss.hands.forEach((h, i) => {
      let y = h.baseY + Math.sin(t * 1.4 + i) * .2;
      let x = h.baseX;
      if (boss.state === 'telegraph') { y += .7; x += h.side * .4; }
      else if (boss.state === 'attack') { y -= .5; x -= h.side * .2; }
      else if (B.state === 'vulnerable') { y -= 1.0; }
      h.hand.position.y = damp(h.hand.position.y, y, 5, dt);
      h.hand.position.x = damp(h.hand.position.x, x, 5, dt);
      h.hand.rotation.z = Math.sin(t * 1.1 + i) * .12;
    });
    boss.orbitingCoins.forEach((c, i) => {
      c.a += c.speed * dt;
      c.mesh.position.set(Math.cos(c.a) * c.r, c.y + Math.sin(t * 1.3 + i) * .4, -1 + Math.sin(c.a) * c.r * .5);
      c.mesh.rotation.y += dt * 2;
    });
    boss.weakPoints.forEach((w, i) => {
      w.orb.getWorldPosition(w.pos);
      w.ring.rotation.z += dt * 1.5;
      w.glow.material.opacity = (B.state === 'vulnerable' ? .6 + Math.sin(t * 5 + i) * .25 : .06);
      w.orb.scale.setScalar(B.state === 'vulnerable' ? 1 + Math.sin(t * 5 + i) * .12 : .6);
      if (w.beacon.visible) w.beacon.material.opacity = .08 + Math.sin(t * 4 + i) * .04;
    });
    boss.aura.position.y = 5 + Math.sin(t * .8) * .3;
    boss.aura.material.opacity = B.state === 'vulnerable' ? .26 + Math.sin(t * 4) * .05 : .14 + Math.sin(t * 2) * .03;
    bgCoins.forEach(c => {
      c.rotation.y += c.userData.spin * dt;
      c.position.y = c.userData.baseY + Math.sin(t * .5 + c.userData.ph) * .5;
    });
    bgPapers.forEach(p => {
      p.rotation.x += p.userData.spin * dt;
      p.rotation.z += p.userData.spin * .6 * dt;
      p.position.y = p.userData.baseY + Math.sin(t * .4 + p.userData.ph) * .4;
    });
    bossGroup.rotation.y = Math.sin(t * .25) * .02;
    motes.update(dt);
    particles.update(dt);
  }

  function updateCamera(dt) {
    if (camRig.cine) {
      camera.position.lerp(camRig.cinePos, 1 - Math.exp(-2.2 * dt));
      camRig.look.lerp(camRig.cineLook, 1 - Math.exp(-2.2 * dt));
    } else {
      const portrait = camera.aspect < .85;
      const target = new THREE.Vector3(P.pos.x * .55, camRig.offset.y, P.pos.z + camRig.offset.z);
      camera.position.lerp(target, 1 - Math.exp(-5.5 * dt));
      const look = new THREE.Vector3(P.pos.x * .5, camRig.short ? 7.2 : 4.3, P.pos.z - (camRig.short ? 8.0 : 6.5));
      camRig.look.lerp(look, 1 - Math.exp(-5 * dt));
    }
    B.shake = Math.max(0, B.shake - dt * 1.7);
    camera.position.x += (Math.random() - .5) * B.shake * 1.6;
    camera.position.y += (Math.random() - .5) * B.shake * 1.0;
    camera.lookAt(camRig.look);
  }

  function update(dt) {
    B.elapsed += dt;
    if (B.hitStop > 0) { B.hitStop -= dt; dt *= .3; }
    updateAnim(dt);
    const combat = !ui.busy && !B.failing && !B.cinematic && B.state !== 'intro' && B.state !== 'failing';
    if (combat) {
      updatePlayer(dt);
      updatePickups(dt);
      updateThrown(dt);
      if (B.state === 'fight') updateBossCycle(dt);
      else if (B.state === 'vulnerable') updateVulnerable(dt);
      updateCoins(dt);
      updateMarkers(dt);
      updatePlanes(dt);
      updateLaser(dt);
      ui.setCooldown('a', P.dashCd / 1.15);
      if (input.justPressed('KeyF') || input.justPressed('Enter')) {
        if (B.hammerHeld) throwHammer();
        else throwAsset(chooseWeakPoint());
      }
    } else {
      gary.state.speed = damp(gary.state.speed, 0, 6, dt);
      gary.update(dt);
    }
    updateCamera(dt);
    if (B.state === 'vulnerable' && !B.hammerStage) {
      /* no-op; countdown handled in updateVulnerable */
    }
  }

  const unsubscribePointer = input.onPointer(() => {
    if (ui.busy || B.failing || B.cinematic) return;
    if (B.state === 'intro') return;
    if (B.hammerHeld) { throwHammer(); return; }
    if (B.state === 'fight' || B.state === 'vulnerable') pointerThrow();
  });

  /* ---------------- HUD & flow ---------------- */
  ui.showHUD();
  ui.setTimer(false);
  ui.setQuest('');
  ui.setWave('');
  ui.setHearts(P.hearts, P.maxHearts);
  ui.setAmmo(P.ammo, P.maxAmmo);
  ui.setTouchVisible(true);
  ui.setTouchActionsVisible(true);
  ui.showSecondary(false);
  ui.setActionLabels('⚡', '✦');
  ui.setControlHint('WASD / STICK — move &nbsp;·&nbsp; SPACE / A — dash &nbsp;·&nbsp; CLICK / TAP — throw an unreleased asset');
  updateBossBar();
  audio.music('boss');
  app.setWorld({
    scene, camera, update, particles,
    resize: applyResize,
    showTouch: () => { ui.setTouchVisible(true); ui.setTouchActionsVisible(true); ui.showSecondary(false); },
    dispose: () => {},
  });

  app.debug.ch4 = {
    get playing() { return B.state === 'fight' || B.state === 'vulnerable'; },
    get hp() { return boss.hp; },
    get phase() { return boss.phase; },
    get state() { return B.state; },
    get ammo() { return P.ammo; },
    get hearts() { return P.hearts; },
    get hammerHeld() { return B.hammerHeld; },
    get hammerReady() { return !!B.hammerObj; },
    get cinematic() { return B.cinematic; },
    setInvincible(v = true) { B.invincible = v; },
    damage(n = 1) { damageBoss(n); },
    vuln() { if (!B.hammerStage) openVulnerable(); },
    setAmmo(n = 4) { P.ammo = n; ui.setAmmo(P.ammo, P.maxAmmo); },
    weakScreen(i = 0) {
      const wp = boss.weakPoints[i];
      if (!wp) return null;
      const v = new THREE.Vector3();
      wp.orb.getWorldPosition(v);
      v.project(camera);
      return { x: (v.x * .5 + .5) * window.innerWidth, y: (-v.y * .5 + .5) * window.innerHeight };
    },
    toHammer() { if (!B.hammerStage) { boss.hp = 2; damageBoss(1); } },
    collectHammer() {
      if (B.hammerObj) { P.pos.x = B.hammerObj.group.position.x; P.pos.z = B.hammerObj.group.position.z; }
    },
    finish() { if (B.hammerHeld && !B.cinematic) throwHammer(); },
    forceAttack(type = 'coins') { B.attacking = type; boss.attack = type; if (B.state === 'fight' || B.state === 'vulnerable') { B.state = 'fight'; weakPointVisuals(false); ui.vulnBanner(false); fireAttack(); } },
    hurt(n = 1) { for (let i = 0; i < n; i++) hurtPlayer(); },
    die() { P.hearts = 1; P.invuln = 0; B.invincible = false; hurtPlayer(); },
    get failing() { return B.failing; },
  };

  await ui.say([
    { who: 'pub', text: 'WELCOME, VALUED CUSTOMER. YOUR DELETION IS IMPORTANT TO US. PLEASE HOLD.' },
    { who: 'gary', text: 'I would like to speak to a manager.' },
    { who: 'pub', text: 'I AM THE MANAGER. I AM ALSO THE PRODUCT. I AM ALSO THE FINE PRINT. AND THE FINE PRINT IS: YOU LOSE.' },
    { who: 'kevin', text: "That's him. The Publisher. He's not evil, exactly. He's just... quarterly." },
    { who: 'pub', text: 'FINE PRODUCT. GREAT IP. DELISTED? NEVER. PRE-ORDER THE NEXT ONE.' },
    { who: 'gary', text: 'I have a hammer.' },
    { who: 'pub', text: 'MANY CUSTOMERS HAVE HAMMERS. NONE HAVE PURCHASED THE DLC THAT LETS THEM USE THEM.' },
    { who: 'kevin', text: "Ignore him. His weak points are his eyes and his mouth. Hitting them counts as 'feedback.' He hates feedback." },
    { who: 'pub', text: 'FEEDBACK IS A PREMIUM FEATURE.' },
    { who: 'kevin', text: 'Throw the unshipped assets when his weak points light up. Click or tap to throw. Dodge everything else. The bar for success is "do not become a line item."' },
    { who: 'gary', text: 'I will become a line item.' },
    { who: 'kevin', text: "Please don't." },
  ], { canSkip: true });
  if (B.finished) return;
  B.state = 'fight';
  ui.setTouchVisible(true);
  ui.toast('<b>KEVIN:</b> Grab the glowing ASSET crates. When his weak points light up, click or tap to throw!', 4000);
  await wait(1.4);
  if (!B.finished) beginTelegraph();

  await chapterDone;
  unsubscribePointer();
  ui.setBoss(false);
  ui.vulnBanner(false);
  ui.setHearts(null);
  ui.setAmmo(null);
  ui.setTouchVisible(false);
  ui.hideHUD();
  ui.setControlHint('');
  return;
}
