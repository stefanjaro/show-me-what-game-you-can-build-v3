import * as THREE from 'three';
import {
  clamp, lerp, damp, rand, TAU, wait, tween, Ease, fmtTime, makeSky, addLights,
  Particles, Motes, toon, flat, glowSprite, glyphSprite, makeGlowTexture, makeHealthBar,
  setHealthBar, shadowify, disposeObject3D,
} from './core.js';
import { createGary } from './player.js';
import { audio } from './audio.js';

const ARENA_R = 14.4;
const PLAYER_R = .62;

/* ================================================================ */
/*  PATCH 2.0.0 — COMBAT, PROBABLY                                   */
/* ================================================================ */
export async function runChapter2(app) {
  const { ui, input } = app;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#1c1633', 30, 90);
  const camera = new THREE.PerspectiveCamera(55, 1, .1, 400);

  const sky = makeSky(scene, {
    top: '#120d24', bottom: '#3d1839', sun: '#ff4d6d', sunDir: [.2, .12, -.97],
    exponent: .55, stars: app.isMobile ? 240 : 520, starColor: '#b9d7ff',
  });
  const skyTop = new THREE.Color('#120d24'), skyBottom = new THREE.Color('#3d1839');
  const lights = addLights(scene, { sky: '#b7a8f2', ground: '#241638', hemi: 1.25, sun: 2.1, sunColor: '#bfe9ff', sunPos: [-10, 20, 8], fill: true, fillColor: '#ff4d6d', shadowSize: 22, shadowMap: app.isMobile ? 1024 : 2048 });
  scene.fog = new THREE.FogExp2('#171129', .012);

  const particles = new Particles(scene, app.isMobile ? 600 : 1000);
  const motes = new Motes(scene, app.isMobile ? 50 : 90, { x: 24, y: 16, yMin: 1, z: 24 }, '#7fe7ff', .16, .65);

  /* ---------------- arena ---------------- */
  const arena = new THREE.Group();
  scene.add(arena);

  function arenaTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(512, 512, 40, 512, 512, 520);
    g.addColorStop(0, '#201b36');
    g.addColorStop(.65, '#17132a');
    g.addColorStop(1, '#0f0c1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = 'rgba(78,205,196,.5)';
    ctx.lineWidth = 3;
    for (let r = 100; r <= 500; r += 100) {
      ctx.beginPath(); ctx.arc(512, 512, r, 0, TAU); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,107,107,.35)';
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU;
      ctx.beginPath();
      ctx.moveTo(512 + Math.cos(a) * 120, 512 + Math.sin(a) * 120);
      ctx.lineTo(512 + Math.cos(a) * 500, 512 + Math.sin(a) * 500);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(78,205,196,.25)';
    ctx.lineWidth = 2;
    for (let r = 130; r <= 470; r += 60) {
      ctx.beginPath(); ctx.arc(512, 512, r, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,107,107,.8)';
    ctx.font = '900 34px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET PROTOCOL — COMPLIANCE ARENA', 512, 505);
    ctx.font = '800 22px Nunito, sans-serif';
    ctx.fillStyle = 'rgba(255,246,233,.5)';
    ctx.fillText('NO FALLING · NO REFUNDS · NO EXCEPTIONS', 512, 544);
    ctx.strokeStyle = 'rgba(255,209,102,.6)';
    ctx.lineWidth = 8;
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * TAU;
      ctx.beginPath();
      ctx.arc(512 + Math.cos(a) * 486, 512 + Math.sin(a) * 486, 6, a - .04, a + .04);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  const floorTex = arenaTexture();
  const floorGeo = new THREE.CylinderGeometry(ARENA_R + 1.4, ARENA_R + 1.1, 1.4, 64);
  const floor = new THREE.Mesh(floorGeo, flat('#151124', { roughness: .9 }));
  floor.position.y = -.7;
  floor.receiveShadow = true;
  arena.add(floor);
  const floorTop = new THREE.Mesh(
    new THREE.CircleGeometry(ARENA_R + 1.4, 64),
    new THREE.MeshStandardMaterial({ map: floorTex, emissiveMap: floorTex, emissive: '#65e6ff', emissiveIntensity: .46, roughness: .55, metalness: .18 })
  );
  floorTop.rotation.x = -Math.PI / 2;
  floorTop.position.y = .01;
  floorTop.receiveShadow = true;
  arena.add(floorTop);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 1.35, .11, 8, 80), new THREE.MeshBasicMaterial({ color: '#4ecdc4', transparent: true, opacity: .9 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = .08;
  arena.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 1.6, .05, 6, 80), new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: .5 }));
  rim2.rotation.x = Math.PI / 2;
  rim2.position.y = .06;
  arena.add(rim2);

  /* edge pylons */
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU;
    const pil = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(.28, 1.8, .28), flat('#2a2445'));
    base.position.y = .9;
    const glow = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.1, .1), new THREE.MeshBasicMaterial({ color: i % 3 ? '#4ecdc4' : '#ff4d6d' }));
    glow.position.y = 1.15;
    pil.add(base, glow);
    pil.position.set(Math.cos(a) * (ARENA_R + 2.4), 0, Math.sin(a) * (ARENA_R + 2.4));
    pil.rotation.y = -a;
    arena.add(pil);
  }

  /* background server towers & billboards */
  const bg = new THREE.Group();
  scene.add(bg);
  const towers = [];
  for (let i = 0; i < 16; i++) {
    const a = rand(0, TAU), r = rand(28, 55);
    const h = rand(8, 30);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(rand(2.5, 6), h, rand(2.5, 6)), flat(i % 2 ? '#251d42' : '#2c2148'));
    tw.position.set(Math.cos(a) * r, -8 + h / 2, Math.sin(a) * r);
    tw.rotation.y = rand(0, TAU);
    bg.add(tw);
    const lc = pick(['#4ecdc4', '#ff4d6d', '#ffd166']);
    const light = new THREE.Mesh(new THREE.BoxGeometry(.25, h * .55, .06), new THREE.MeshBasicMaterial({ color: lc, toneMapped: false }));
    light.position.set(0, 0, (tw.geometry.parameters.depth || 3) / 2 + .03);
    tw.add(light);
    const light2 = light.clone();
    light2.scale.set(1, .5, 1);
    light2.position.set((tw.geometry.parameters.width || 3) / 2 + .03, h * .15, 0);
    light2.rotation.y = Math.PI / 2;
    tw.add(light2);
    towers.push({ mesh: tw, phase: rand(0, TAU), y: tw.position.y });
  }

  function neonBillboard(text, color = '#4ecdc4') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0817';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);
    ctx.font = '900 56px Titan One, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.fillText(text, 256, 102);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .85 }));
  }
  const billboards = [];
  const ads = [
    ['PRE-ORDER NOW', '#ffd166'], ['SEASON PASS 2', '#ff6b6b'], ['YOUR CHILDHOOD, REMASTERED', '#4ecdc4'],
    ['TERMS OF SERVICE', '#c7a8ff'], ['BUY GEMS', '#ffd166'], ['SUNSET PROTOCOL', '#ff4d6d'],
  ];
  ads.forEach(([txt, col], i) => {
    const a = i / ads.length * TAU + .2;
    const b = neonBillboard(txt, col);
    b.position.set(Math.cos(a) * 30, 6.5 + (i % 3) * 3, Math.sin(a) * 30);
    b.lookAt(0, 4, 0);
    b.material.toneMapped = false;
    b.userData.phase = rand(0, TAU);
    bg.add(b);
    billboards.push(b);
  });

  /* red moon */
  const moon = new THREE.Group();
  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 16), new THREE.MeshBasicMaterial({ color: '#c94a65', toneMapped: false, fog: false }));
  const moonGlow = glowSprite('#ff4d6d', 26, .5);
  moon.add(moonBall, moonGlow);
  moon.position.set(-34, 26, -62);
  const arenaGlow = new THREE.PointLight('#5de8ff', 90, 40, 1.6);
  arenaGlow.position.set(0, 10, 6);
  scene.add(arenaGlow);
  const redGlow = new THREE.PointLight('#ff4d6d', 80, 36, 1.6);
  redGlow.position.set(0, 7, -12);
  scene.add(redGlow);
  scene.add(moon);

  /* floating debris */
  const debris = [];
  for (let i = 0; i < (app.isMobile ? 9 : 16); i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(rand(.2, .9), rand(.2, .9), rand(.2, .9)), flat(pick(['#2a2445', '#3b2d5c', '#4ecdc4'])));
    d.position.set(rand(-40, 40), rand(2, 24), rand(-55, -12));
    d.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    scene.add(d);
    debris.push({ mesh: d, spin: new THREE.Vector3(rand(-.8, .8), rand(-.8, .8), rand(-.8, .8)), phase: rand(0, TAU), baseY: d.position.y });
  }

  /* ---------------- player ---------------- */
  const gary = createGary({ tunicColor: '#2f7f9e', trimColor: '#ffd166' });
  gary.root.position.set(0, 0, 7.4);
  scene.add(gary.root);
  const P = {
    pos: gary.root.position,
    vel: new THREE.Vector3(),
    hearts: 4, maxHearts: 4,
    invuln: 0, dashT: 0, dashCd: 0, dashDir: new THREE.Vector3(0, 0, -1),
    pulseCd: 0, pulseUnlocked: false, pulseUpgraded: false,
    fireT: .2, facing: new THREE.Vector3(0, 0, -1),
  };
  const S = {
    phase: 'intro', wave: 0, waveTime: 0, waveActive: false, waveClearing: false,
    spawnQueue: [], telegraphs: [], enemies: [], projectiles: [], shockwaves: [], pickups: [],
    effects: [], rings: [], adding: 0, failing: false, boss: null, bossIntroDone: false,
    hammerDropped: false, hammerSpawned: null, finished: false, shake: 0, hitStop: 0,
    elapsed: 0, killStreak: 0, kills: 0, timeScale: 1, motor: 0, invincible: false,
    bossPhase: 0, dialogueLock: false,
  };
  let resolveChapter;
  const chapterDone = new Promise(r => { resolveChapter = r; });

  /* ---------------- camera ---------------- */
  const camRig = { offset: new THREE.Vector3(0, 11.4, 14.2), look: new THREE.Vector3(0, 1.4, 0) };
  function applyResize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    const portrait = camera.aspect < .85;
    camRig.offset.set(0, portrait ? 14 : 11.4, portrait ? 18.5 : 14.2);
    camera.fov = portrait ? 60 : 58;
    camera.position.copy(P.pos).add(camRig.offset);
    camera.updateProjectionMatrix();
  }
  applyResize();
  camera.position.copy(P.pos).add(camRig.offset);
  camera.lookAt(P.pos.x, 1.3, P.pos.z - 2.5);

  /* ---------------- enemy factories ---------------- */
  function makeEye(r = .13) {
    return new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), new THREE.MeshBasicMaterial({ color: '#ff3355' }));
  }

  function createChaser() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.48, 0), flat('#2b2444'));
    core.castShadow = true;
    const eye = makeEye(.15);
    eye.position.set(0, .02, .42);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.66, .04, 4, 16), new THREE.MeshBasicMaterial({ color: '#ff3355', transparent: true, opacity: .9 }));
    ring.rotation.x = Math.PI / 2;
    const glow = glowSprite('#ff3355', .9, .35);
    g.add(core, eye, ring, glow);
    g.position.y = 1.1;
    return { group: g, ring, eye, core };
  }

  function createSpitter() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(.62, 0), flat('#33305a'));
    core.castShadow = true;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(.9, .035, 4, 18), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .6 }));
    halo.rotation.x = Math.PI / 2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb627' }));
    eye.position.set(0, .08, .55);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), new THREE.MeshBasicMaterial({ color: '#241b3a' }));
    pupil.position.set(0, .08, .74);
    const glow = glowSprite('#ffd166', 1.1, .32);
    g.add(core, halo, eye, pupil, glow);
    g.position.y = 1.2;
    return { group: g, halo, eye, core };
  }

  function createTank() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), flat('#3d2f5d'));
    body.scale.set(1.1, .9, 1.1);
    body.castShadow = true;
    const eye = makeEye(.2);
    eye.position.set(0, .2, .95);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, .16), flat('#251e3d'));
    plate.position.set(0, 0, .72);
    const crack = new THREE.Mesh(new THREE.BoxGeometry(.09, .8, .05), new THREE.MeshBasicMaterial({ color: '#ff4d6d' }));
    crack.position.set(.22, 0, .82);
    crack.rotation.z = .5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, .06, 4, 20), new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: .55 }));
    ring.rotation.x = Math.PI / 2;
    g.add(body, plate, eye, crack, ring);
    g.position.y = 1.35;
    return { group: g, ring, eye, body };
  }

  function createQA() {
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.8, .22), new THREE.MeshStandardMaterial({ color: '#e9e4d5', roughness: .6, metalness: .05, emissive: '#3a2d59', emissiveIntensity: .06 }));
    board.castShadow = true;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(.8, .34, .32), flat('#8c94a8', { metalness: .6, roughness: .3 }));
    clip.position.y = 1.5;
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(.55, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    eyeWhite.position.set(0, .28, .2);
    eyeWhite.scale.z = .4;
    const iris = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3355' }));
    iris.position.set(0, .28, .38);
    iris.scale.z = .5;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshBasicMaterial({ color: '#1b1330' }));
    pupil.position.set(0, .28, .51);
    const lines = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(1.35 - i * .14, .07, .02), new THREE.MeshBasicMaterial({ color: i === 0 ? '#ff4d6d' : '#8c94a8' }));
      l.position.set(-.2, -.35 - i * .3, .13);
      g.add(l);
      lines.push(l);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .9, 4), flat('#8c94a8'));
    antenna.position.set(.65, 1.9, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.11, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff3355' }));
    bulb.position.set(.65, 2.38, 0);
    const thrusterL = glowSprite('#4ecdc4', 1.1, .6);
    thrusterL.position.set(-.6, -1.6, 0);
    const thrusterR = thrusterL.clone();
    thrusterR.position.x = .6;
    const aura = glowSprite('#ff4d6d', 5, .24);
    g.add(board, clip, eyeWhite, iris, pupil, antenna, bulb, thrusterL, thrusterR, aura);
    g.position.set(0, 3.1, -3.4);
    g.scale.setScalar(1.45);
    return { group: g, board, eyeWhite, iris, pupil, aura, bulb, lines };
  }

  /* ---------------- pickups ---------------- */
  function spawnHeart(x, z) {
    const g = new THREE.Group();
    const heart = glyphSprite('♥', { color: '#ff6b6b', scale: .8, glow: true });
    const glow = glowSprite('#ff6b6b', 1.2, .5);
    g.add(heart, glow);
    g.position.set(x, 1, z);
    scene.add(g);
    S.pickups.push({ group: g, kind: 'heart', life: 14, bob: rand(0, TAU) });
  }

  function spawnHammer(x, z) {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.08, .11, 1.7, 6), toon('#8a5a3b'));
    handle.rotation.z = .7;
    const head = new THREE.Mesh(new THREE.BoxGeometry(.75, .38, .38), new THREE.MeshStandardMaterial({ color: '#ffd166', metalness: .7, roughness: .25, emissive: '#7a4b00', emissiveIntensity: .5 }));
    head.position.set(.5, .65, 0);
    head.rotation.z = -.2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.18, 0), new THREE.MeshBasicMaterial({ color: '#ff9f1c' }));
    gem.position.set(.5, .65, .22);
    const glow = glowSprite('#ffd166', 3.4, .55);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.4, 8, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 4;
    g.add(handle, head, gem, glow, beam);
    g.position.set(x, 1.1, z);
    scene.add(g);
    S.hammerSpawned = { group: g, kind: 'hammer', life: 999, bob: 0 };
    S.pickups.push(S.hammerSpawned);
  }

  /* ---------------- fx ---------------- */
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
  function fireBeam(from, to, color = '#8dfcff') {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < .001) return;
    const mk = (radius, op, col) => {
      const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.scale.set(radius, len, radius);
      m.position.copy(from).add(to).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      scene.add(m);
      return m;
    };
    const core = mk(.035, .95, '#ffffff');
    const glow = mk(.13, .28, color);
    const impact = glowSprite(color, 1.3, .9);
    impact.position.copy(to);
    scene.add(impact);
    S.effects.push({ meshes: [core, glow], sprite: impact, life: .16, maxLife: .16 });
    particles.burst(to.x, to.y, to.z, color, 5, { speed: 3, life: .3, size: 2.4, gravity: 0, spread: 1 });
  }

  function pulseRing(x, z, radius, color, duration = .5) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, .05, z);
    ring.scale.setScalar(.3);
    scene.add(ring);
    S.rings.push({ mesh: ring, t: 0, dur: duration, target: radius, color });
  }

  function spawnShock(x, z) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, .11, 6, 40), new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: .85 }));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, .15, z);
    mesh.scale.setScalar(.4);
    scene.add(mesh);
    S.shockwaves.push({ mesh, radius: .4, hit: false, speed: 9, life: 2.2, x, z });
  }

  function spawnTelegraph(x, z, delay, type) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 32), new THREE.MeshBasicMaterial({ color: '#ff3355', transparent: true, opacity: .7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, .035, z);
    ring.scale.setScalar(1.1);
    scene.add(ring);
    S.telegraphs.push({ mesh: ring, t: delay, x, z, type });
  }

  function spawnEnemy(type, x, z, telegraph = 0) {
    if (telegraph > 0) {
      spawnTelegraph(x, z, telegraph, type);
      return;
    }
    let model, data;
    if (type === 'chaser') { model = createChaser(); data = { hp: 2.6, maxHp: 2.6, radius: .75, speed: 3.3, kind: 'chaser' }; }
    else if (type === 'spitter') { model = createSpitter(); data = { hp: 4.8, maxHp: 4.8, radius: .85, speed: 1.7, kind: 'spitter' }; }
    else if (type === 'tank') { model = createTank(); data = { hp: 12, maxHp: 12, radius: 1.4, speed: 1.35, kind: 'tank' }; }
    const e = {
      type, ...data, ...model, group: model.group,
      x, z, vx: 0, vz: 0, dead: false, hitT: 0, phase: rand(0, TAU),
      attackCd: rand(1, 3), lungeCd: rand(1, 2), lungeT: 0, attackGlow: 0,
      bar: null, knockX: 0, knockZ: 0,
    };
    e.group.position.set(x, model.group.position.y, z);
    if (type === 'spitter') { e.bar = makeHealthBar(1.15); e.group.add(e.bar); e.bar.position.y = 1.35; }
    if (type === 'tank') { e.bar = makeHealthBar(1.7); e.group.add(e.bar); e.bar.position.y = 2.0; }
    scene.add(e.group);
    S.enemies.push(e);
    particles.burst(x, 1, z, '#ff4d6d', 12, { speed: 3, life: .4, size: 3, gravity: 0 });
    audio.sfx('glitch');
    return e;
  }

  function spawnBoss() {
    const model = createQA();
    const e = {
      type: 'boss', kind: 'boss', isBoss: true, group: model.group, ...model,
      hp: 46, maxHp: 46, radius: 2.4, dead: false, hitT: 0,
      attackCd: 2.4, windup: 0, windupMode: 0, summonCd: 7, phase: 1, deadFx: 0,
    };
    e.group.position.set(0, 3.0, -3.6);
    e.baseX = 0; e.baseZ = -3.6;
    scene.add(e.group);
    S.enemies.push(e);
    S.boss = e;
    ui.setBoss(true, { name: 'QA-9000', sub: 'HEAD OF QUALITY ASSURANCE (AND EVERYTHING ELSE)', hp: e.hp, max: e.maxHp, phase: 1 });
    ui.setQuest('');
    ui.setWave('');
    phaseSet('fight');
    ui.banner('QA-9000', { sub: 'YOUR BEHAVIOR IS NOT IN THE TEST PLAN' });
    audio.sfx('roar');
  }

  /* ---------------- wave definitions ---------------- */
  function waveSpawns(n) {
    if (n === 1) {
      return [
        { t: 1.2, type: 'chaser' }, { t: 3.2, type: 'chaser' }, { t: 5.2, type: 'chaser' },
        { t: 7.4, type: 'chaser' }, { t: 9.6, type: 'chaser' }, { t: 11.8, type: 'chaser' },
      ];
    }
    if (n === 3) return [];
    return [
      { t: 1.2, type: 'chaser' }, { t: 2.4, type: 'chaser' }, { t: 3.6, type: 'spitter' },
      { t: 5.2, type: 'chaser' }, { t: 6.8, type: 'chaser' }, { t: 8.2, type: 'tank' },
      { t: 10.4, type: 'spitter' }, { t: 12.2, type: 'chaser' }, { t: 14.4, type: 'chaser' },
    ];
  }

  function startWave(n, retry = false) {
    S.wave = n;
    S.waveTime = 0;
    S.waveActive = true;
    S.waveClearing = false;
    S.spawnQueue = waveSpawns(n);
    S.killStreak = 0;
    phaseSet('fight');
    ui.setQuest(n === 3 ? 'SURVIVE QA-9000' : 'SURVIVE THE DEPRECATION PROTOCOL');
    ui.setWave(n === 3 ? 'FINAL WAVE' : `WAVE ${n}/3`);
    ui.setTouchVisible(true);
    if (n < 3) {
      ui.banner(`WAVE ${n}`, { sub: n === 1 ? 'DEPRECATION PROTOCOL' : 'SYNERGY & LOSS' });
      audio.sfx('wave');
    }
    if (n === 3) {
      if (retry) {
        spawnBoss();
      } else {
        bossIntro();
      }
    }
  }

  async function bossIntro() {
    phaseSet('dialogue');
    ui.setTouchVisible(false);
    await ui.say([
      { who: 'qa', text: 'UNREGISTERED PLAYER DETECTED. YOUR BEHAVIOR IS NOT IN THE TEST PLAN. PLEASE DESCRIBE YOUR FEELINGS IN THE BUG REPORT.' },
      { who: 'kevin', text: "That's QA-9000. It used to just test the tutorial. Then it automated itself into Head of Testing. Then Head of Everything." },
      { who: 'gary', text: 'My feelings are fine. Please do not delete Brenda.' },
      { who: 'qa', text: 'I HAVE LOGGED THAT AS A FEATURE REQUEST. STATUS: WON\'T FIX.' },
      { who: 'kevin', text: 'Okay. Big clipboard. Glowing weak spots. It\'s not a weak spot, it\'s an eye, but don\'t think about that. Move, dash, and let the laser do the aiming.' },
    ]);
    if (S.finished) return;
    spawnBoss();
    ui.setTouchVisible(true);
  }

  async function waveCleared() {
    if (S.waveClearing) return;
    S.waveClearing = true;
    S.waveActive = false;
    S.phase = 'clear';
    app.stats.waves++;
    audio.sfx('victory');
    particles.burst(P.pos.x, 1.5, P.pos.z, '#ffd166', 24, { speed: 5, life: .8, size: 3.5, gravity: 2 });
    if (P.hearts < P.maxHearts) { P.hearts++; ui.setHearts(P.hearts, P.maxHearts); }
    if (S.wave === 1) {
      ui.banner('WAVE CLEAR', { sub: 'YOU ARE TECHNICALLY THRIVING' });
      ui.setTouchVisible(false);
      await wait(1.4);
      P.pulseUnlocked = true;
      ui.showSecondary(true);
      ui.setActionLabels('⚡', '✦');
      audio.sfx('solve');
      ui.toast('<b>KEVIN:</b> I unlocked the panic button. Press <b>E</b> / tap ✦ to Echo Burst. It\'s called that because "scream" didn\'t fit.', 5200);
      await wait(2.4);
      if (S.finished) return;
      startWave(2);
      ui.setTouchVisible(true);
    } else if (S.wave === 2) {
      ui.banner('WAVE CLEAR', { sub: 'BRENDA\'S ZONE HAS GONE OFFLINE' });
      await wait(1.2);
      ui.setTouchVisible(false);
      phaseSet('dialogue');
      await ui.say([
        { who: 'kevin', text: "Wave two down. Gary, hold on — Brenda's zone just went dark. Brenda? Brenda, respond." },
        { who: 'brenda', text: 'Gary? The sky here is mostly floor now. If you see my hammer— tell it... tell it I finally thought of a name for it.' },
        { who: 'system', text: 'CONNECTION TO BLACKSMITH ZONE LOST. ASSET SCHEDULED FOR PURGE.' },
        { who: 'kevin', text: 'She\'s gone. The Publisher is deleting anything he can\'t put a price on. Next is the arena. Next is you.' },
        { who: 'gary', text: 'Then I will hit him with a hammer.' },
        { who: 'kevin', text: 'That\'s the spirit. That is genuinely the only spirit we have left.' },
      ], { canSkip: true });
      if (S.finished) return;
      startWave(3);
    }
    S.waveClearing = false;
  }

  /* ---------------- combat helpers ---------------- */
  function phaseSet(p) { S.phase = p; }

  function hurtPlayer() {
    if (P.invuln > 0 || S.failing || S.phase === 'finish' || S.invincible) return;
    P.hearts--;
    P.invuln = 1.25;
    S.shake = .55;
    S.hitStop = .09;
    gary.state.hurt = .3;
    ui.setHearts(P.hearts, P.maxHearts);
    ui.flash('#ff3355');
    audio.sfx('hurt');
    particles.burst(P.pos.x, 1, P.pos.z, '#ff6b6b', 18, { speed: 5, life: .6, size: 3, gravity: 3 });
    if (P.hearts <= 0) failWave();
  }

  async function failWave() {
    if (S.failing || S.phase === 'finish') return;
    S.failing = true;
    S.phase = 'failing';
    app.stats.deaths++;
    ui.setTouchVisible(false);
    ui.setBoss(false);
    ui.banner('PATCH ROLLBACK', { sub: 'RESTORING LAST STABLE BUILD' });
    audio.sfx('explode');
    ui.flash('#ff3355');
    S.shake = 1;
    await wait(1.7);
    clearCombat();
    P.hearts = P.maxHearts;
    ui.setHearts(P.hearts, P.maxHearts);
    P.invuln = 1.4;
    P.pulseCd = 0;
    P.dashCd = 0;
    S.failing = false;
    S.hammerDropped = false;
    startWave(S.wave, true);
    ui.setTouchVisible(true);
    ui.toast('<b>KEVIN:</b> Rolled back. Nothing happened. You\'re fine. This is fine. Everything is fine.', 3200);
  }

  function clearCombat() {
    for (const e of S.enemies) { e.dead = true; disposeObject3D(e.group); scene.remove(e.group); }
    S.enemies.length = 0;
    S.boss = null;
    for (const t of S.telegraphs) { disposeObject3D(t.mesh); scene.remove(t.mesh); }
    S.telegraphs.length = 0;
    for (const pr of S.projectiles) { disposeObject3D(pr.group); scene.remove(pr.group); }
    S.projectiles.length = 0;
    for (const sw of S.shockwaves) { disposeObject3D(sw.mesh); scene.remove(sw.mesh); }
    S.shockwaves.length = 0;
    for (const pk of S.pickups) { disposeObject3D(pk.group); scene.remove(pk.group); }
    S.pickups.length = 0;
    S.hammerSpawned = null;
  }

  function damageEnemy(e, dmg) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hitT = .12;
    if (e.isBoss) {
      ui.setBoss(true, { hp: e.hp, max: e.maxHp, phase: e.phase });
      const frac = e.hp / e.maxHp;
      if (e.phase === 1 && frac <= .5) {
        e.phase = 2;
        S.shake = .7;
        audio.sfx('roar');
        ui.banner('PHASE 2', { sub: 'HORIZONTAL INTEGRATION' });
        ui.setBoss(true, { hp: e.hp, max: e.maxHp, phase: 2 });
        P.hearts = Math.min(P.maxHearts, P.hearts + 1);
        ui.setHearts(P.hearts, P.maxHearts);
        ui.toast('<b>KEVIN:</b> It\'s integrating horizontally! That\'s bad! Keep moving!', 3400);
      } else if (e.phase === 2 && frac <= .17) {
        e.phase = 3;
        S.shake = .8;
        audio.sfx('roar');
        ui.banner('FINAL OFFER', { sub: 'IT IS VERY PERSONAL NOW' });
        ui.setBoss(true, { hp: e.hp, max: e.maxHp, phase: 3 });
      }
      if (e.hp <= 0 && !e.dead) killBoss(e);
    } else if (e.hp <= 0 && !e.dead) {
      killEnemy(e);
    } else if (e.bar) {
      setHealthBar(e.bar, e.hp / e.maxHp);
    }
    if (!e.dead) {
      particles.burst(e.group.position.x, e.group.position.y + .3, e.group.position.z, '#8dfcff', 3, { speed: 2, life: .25, size: 2, gravity: 0 });
    }
  }

  function killEnemy(e) {
    e.dead = true;
    S.kills++;
    S.killStreak++;
    audio.sfx('explode');
    S.shake = Math.max(S.shake, .2);
    particles.burst(e.group.position.x, e.group.position.y, e.group.position.z, e.kind === 'chaser' ? '#ff4d6d' : '#ffd166', e.kind === 'tank' ? 34 : 20, { speed: 6, life: .7, size: 3.2, gravity: 4 });
    particles.burst(e.group.position.x, e.group.position.y, e.group.position.z, '#ffffff', 8, { speed: 3, life: .4, size: 2, gravity: 1 });
    const dropChance = e.kind === 'tank' ? 1 : e.kind === 'spitter' ? .4 : .12;
    if (Math.random() < dropChance || (P.hearts <= 1 && Math.random() < .4)) spawnHeart(e.group.position.x, e.group.position.z);
    scene.remove(e.group);
    disposeObject3D(e.group);
    const idx = S.enemies.indexOf(e);
    if (idx >= 0) S.enemies.splice(idx, 1);
    if (S.killStreak > 0 && S.killStreak % 8 === 0) ui.toast(`<b>KEVIN:</b> ${S.killStreak} in a row! The drones are unionizing.</small>`, 2600);
  }

  async function killBoss(e) {
    e.dead = true;
    app.stats.waves++;
    S.phase = 'finish';
    S.shake = 1;
    S.hitStop = .2;
    audio.sfx('explode');
    ui.setBoss(false);
    ui.setTouchVisible(false);
    for (let i = 0; i < 4; i++) {
      await wait(.09);
      particles.burst(e.group.position.x + rand(-2, 2), e.group.position.y + rand(-1, 1), e.group.position.z + rand(-1, 1), pick(['#ffd166', '#ff4d6d', '#4ecdc4', '#ffffff']), 30, { speed: 8, life: 1, size: 4, gravity: 3 });
      S.shake = 1;
    }
    audio.sfx('boom');
    if (scene.children.includes(e.group)) scene.remove(e.group);
    disposeObject3D(e.group);
    const i = S.enemies.indexOf(e); if (i >= 0) S.enemies.splice(i, 1);
    S.boss = null;
    S.projectiles.forEach(pr => { disposeObject3D(pr.group); scene.remove(pr.group); });
    S.projectiles.length = 0;
    S.shockwaves.forEach(sw => { disposeObject3D(sw.mesh); scene.remove(sw.mesh); });
    S.shockwaves.length = 0;
    await wait(1);
    await ui.say([
      { who: 'qa', text: 'Respectfully... disconnecting.' },
      { who: 'kevin', text: "That's it! That's the whole test suite! Gary, we did it! I'm going to hug my monitor. Wait— no. No, no, no." },
      { who: 'gary', text: 'What is wrong? Besides the giant red moon?' },
      { who: 'kevin', text: "The Publisher just locked me out. He's running the End-of-Life protocol himself. He's deleting the whole realm from the top down." },
      { who: 'gary', text: 'Who is the Publisher?' },
      { who: 'kevin', text: 'Imagine a spreadsheet that got promoted. Then imagine it has opinions about your childhood.' },
      { who: 'system', text: 'END-OF-LIFE PROTOCOL COMMENCING. THANK YOU FOR YOUR YEARS OF ENGAGEMENT.' },
      { who: 'gary', text: 'Kevin. If I hit the spreadsheet with Brenda\'s hammer, will things be okay?' },
      { who: 'kevin', text: '...Honestly? It\'s the best plan anyone at this company has had in six years. I\'m opening a back door. It leads to the Lore Vault. Don\'t stare at the skeleton.' },
      { who: 'gary', text: 'There is a skeleton?' },
      { who: 'kevin', text: "He's more of a colleague." },
    ], { canSkip: true });
    await arenaCollapse();
  }

  async function dropHammerSequence() {
    if (S.hammerDropped || S.phase === 'finish') return;
    S.hammerDropped = true;
    ui.setGlitch(true);
    audio.sfx('glitch');
    S.shake = .5;
    await wait(.3);
    ui.setGlitch(false);
    await ui.say([
      { who: 'brenda', text: 'Gary? Signal\'s bad. The zone is gone, but I got one thing through. Take my hammer. It\'s the only thing I ever—' },
      { who: 'system', text: 'AUDIO CONNECTION SEVERED.' },
      { who: 'kevin', text: 'She dropped it. She actually dropped it into the arena. Pick it up, Gary. Please.' },
    ], { canSkip: true });
    if (S.finished) return;
    const a = rand(0, TAU);
    spawnHammer(P.pos.x + Math.cos(a) * 2.2, P.pos.z + Math.sin(a) * 2.2);
    ui.toast('<b>BRENDA\'S HAMMER</b> has entered the arena. It is glowing. That is normal for hammers.', 4200);
  }

  async function arenaCollapse() {
    S.finished = true;
    S.phase = 'collapsing';
    ui.setGlitch(true);
    audio.sfx('roar');
    S.shake = 1.2;
    tween({ duration: 3, ease: Ease.inCubic, onUpdate: (t) => {
      arena.position.y = -t * 4;
      arena.rotation.z = t * .12;
      rim.material.opacity = .9 * (1 - t);
    } });
    particles.burst(0, 1, 0, '#ff4d6d', 40, { speed: 10, life: 1.2, size: 4, gravity: 5 });
    await wait(1.8);
    ui.setGlitch(false);
    await ui.fade(true);
    resolveChapter();
  }

  /* ---------------- update helpers ---------------- */
  function updatePlayer(dt) {
    const move = input.moveVec();
    const mx = move.x, mz = -move.y;
    const wantDash = input.primaryJust() || (input.isTouch && input.pointerJust);
    if (wantDash && P.dashCd <= 0 && !S.failing) {
      if (Math.hypot(mx, mz) > .1) P.dashDir.set(mx, 0, mz).normalize();
      else P.dashDir.set(Math.sin(gary.root.rotation.y), 0, Math.cos(gary.root.rotation.y));
      P.dashT = .16;
      P.dashCd = 1.15;
      P.invuln = Math.max(P.invuln, .38);
      audio.sfx('dash');
      S.shake = Math.max(S.shake, .18);
      particles.burst(P.pos.x, .3, P.pos.z, '#8dfcff', 12, { speed: 4, life: .4, size: 2.4, gravity: 0, up: .6 });
    }
    if (input.secondaryJust() && P.pulseUnlocked && P.pulseCd <= 0) {
      P.pulseCd = P.pulseUpgraded ? 6.2 : 8;
      audio.sfx('pulse');
      S.shake = Math.max(S.shake, .45);
      const radius = P.pulseUpgraded ? 6.2 : 4.4;
      const dmg = P.pulseUpgraded ? 7 : 4;
      pulseRing(P.pos.x, P.pos.z, radius, P.pulseUpgraded ? '#ffd166' : '#4ecdc4');
      if (P.pulseUpgraded) pulseRing(P.pos.x, P.pos.z, radius * .65, '#ff6b6b', .35);
      for (const e of S.enemies) {
        const d = Math.hypot(e.group.position.x - P.pos.x, e.group.position.z - P.pos.z);
        if (d < radius + e.radius) {
          damageEnemy(e, dmg);
          e.knockX = (e.group.position.x - P.pos.x) / (d || 1) * 2;
          e.knockZ = (e.group.position.z - P.pos.z) / (d || 1) * 2;
        }
      }
      ui.pulseButton('b');
      if (P.pulseUpgraded) {
        for (let i = 0; i < 3; i++) particles.burst(P.pos.x, .5, P.pos.z, '#ffd166', 16, { speed: 7, life: .6, size: 3.5, gravity: 1 });
      }
    }

    if (P.dashT > 0) {
      P.dashT -= dt;
      P.vel.set(P.dashDir.x * 25, 0, P.dashDir.z * 25);
      P.invuln = Math.max(P.invuln, .18);
      if (Math.random() < dt * 40) particles.spawn(P.pos.x + rand(-.4, .4), .5, P.pos.z + rand(-.4, .4), '#8dfcff', { speed: 1, life: .3, size: 3, gravity: 0 });
    } else {
      P.vel.x = damp(P.vel.x, mx * 7.1, 12, dt);
      P.vel.z = damp(P.vel.z, mz * 7.1, 12, dt);
    }
    P.pos.x += P.vel.x * dt;
    P.pos.z += P.vel.z * dt;
    const d = Math.hypot(P.pos.x, P.pos.z);
    if (d > ARENA_R) {
      P.pos.x = P.pos.x / d * ARENA_R;
      P.pos.z = P.pos.z / d * ARENA_R;
      if (P.dashT > 0) S.shake = .25;
    }
    P.dashCd = Math.max(0, P.dashCd - dt);
    P.pulseCd = Math.max(0, P.pulseCd - dt);
    P.invuln = Math.max(0, P.invuln - dt);
    if (mz !== 0 || mx !== 0) P.facing.set(mx, 0, mz).normalize();
    gary.setFacing(P.facing, dt);
    gary.state.speed = damp(gary.state.speed, Math.min(1.4, Math.hypot(P.vel.x, P.vel.z) / 7.1), 12, dt);
    gary.root.position.y = 0;
    gary.update(dt);
    gary.root.visible = P.invuln > 0 ? (Math.sin(S.elapsed * 42) > -.25) : true;
    gary.state.dashing = P.dashT > 0;
  }

  function nearestEnemy(maxDist = 16) {
    let best = null, bd = maxDist;
    for (const e of S.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.group.position.x - P.pos.x, e.group.position.z - P.pos.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function autoFire(dt) {
    P.fireT -= dt;
    if (P.fireT > 0) return;
    const target = nearestEnemy(15.5);
    if (!target) return;
    P.fireT = .48;
    const from = new THREE.Vector3(P.pos.x, 1.15, P.pos.z);
    const to = new THREE.Vector3(target.group.position.x, target.group.position.y, target.group.position.z);
    fireBeam(from, to, P.pulseUpgraded ? '#ffd166' : '#8dfcff');
    damageEnemy(target, 1);
    audio.sfx('zap');
  }

  function updateEnemies(dt) {
    for (let i = S.enemies.length - 1; i >= 0; i--) {
      const e = S.enemies[i];
      if (e.dead) continue;
      e.hitT = Math.max(0, e.hitT - dt);
      const dx = P.pos.x - e.group.position.x;
      const dz = P.pos.z - e.group.position.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d, nz = dz / d;
      if (e.kind !== 'boss') {
        e.group.position.x += (e.knockX || 0) * dt;
        e.group.position.z += (e.knockZ || 0) * dt;
        e.knockX = damp(e.knockX || 0, 0, 9, dt);
        e.knockZ = damp(e.knockZ || 0, 0, 9, dt);
      }
      if (e.kind === 'chaser') {
        if (e.lungeT > 0) {
          e.lungeT -= dt;
          e.group.position.x += e.lungeDirX * 9 * dt;
          e.group.position.z += e.lungeDirZ * 9 * dt;
        } else {
          e.lungeCd -= dt;
          if (e.lungeCd <= 0 && d < 5.5) {
            e.lungeT = .32;
            e.lungeCd = rand(1.8, 3);
            e.lungeDirX = nx; e.lungeDirZ = nz;
            audio.sfx('glitch');
            particles.burst(e.group.position.x, e.group.position.y, e.group.position.z, '#ff3355', 8, { speed: 2, life: .3, size: 2, gravity: 0 });
          } else {
            e.group.position.x += nx * e.speed * dt;
            e.group.position.z += nz * e.speed * dt;
          }
        }
        e.group.position.y = 1.1 + Math.sin(S.elapsed * 4 + e.phase) * .16;
        e.group.rotation.y = Math.atan2(nx, nz);
        e.ring.rotation.x = Math.PI / 2;
        e.group.scale.setScalar(1 + e.hitT * .5);
      } else if (e.kind === 'spitter') {
        let moveX = 0, moveZ = 0;
        if (d > 10.5) { moveX = nx; moveZ = nz; }
        else if (d < 7.5) { moveX = -nx; moveZ = -nz; }
        else { moveX = -nz * .6; moveZ = nx * .6; }
        e.group.position.x += moveX * e.speed * dt;
        e.group.position.z += moveZ * e.speed * dt;
        e.group.position.y = 1.15 + Math.sin(S.elapsed * 2.2 + e.phase) * .2;
        e.group.rotation.y = Math.atan2(nx, nz);
        e.attackCd -= dt;
        if (e.attackGlow > 0) {
          e.attackGlow -= dt;
          e.eye.scale.setScalar(1 + (1 - e.attackGlow / .55) * .7);
        }
        if (e.attackCd <= .55 && e.attackCd > 0) { /* telegraph window */ }
        if (e.attackCd <= 0) {
          e.attackCd = rand(2.2, 3.1);
          shootAtPlayer(e, 8.6, '#ffb627');
          e.eye.scale.setScalar(1);
        } else if (e.attackCd < .55) {
          const pulse = 1 + (.55 - e.attackCd) * 1.3;
          e.eye.scale.setScalar(pulse);
        }
        if (e.bar) { e.bar.quaternion.copy(camera.quaternion); }
        e.group.scale.setScalar(1 + e.hitT * .4);
      } else if (e.kind === 'tank') {
        e.group.position.x += nx * e.speed * dt;
        e.group.position.z += nz * e.speed * dt;
        e.group.position.y = 1.3 + Math.sin(S.elapsed * 1.5 + e.phase) * .08;
        e.group.rotation.y = Math.atan2(nx, nz) * .3;
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = 4.4;
          spawnShock(e.group.position.x, e.group.position.z);
          audio.sfx('wave');
          S.shake = .3;
          e.ring.material.opacity = .55;
        } else if (e.attackCd < .9) {
          e.ring.material.opacity = .35 + Math.sin(S.elapsed * 22) * .3;
          e.ring.scale.setScalar(1 + (.9 - e.attackCd) * .8);
        } else {
          e.ring.material.opacity = .45;
          e.ring.scale.setScalar(1);
        }
        if (e.bar) { e.bar.quaternion.copy(camera.quaternion); }
        e.group.scale.setScalar(1 + e.hitT * .12);
      } else if (e.kind === 'boss') {
        updateBoss(e, dt, d);
      }
      /* contact */
      if (e.kind !== 'boss' && d < PLAYER_R + e.radius) {
        if (e.kind === 'chaser') {
          hurtPlayer();
          killEnemy(e);
        } else {
          hurtPlayer();
          e.knockX = -nx * 6; e.knockZ = -nz * 6;
          P.vel.x = -nx * 6; P.vel.z = -nz * 6;
        }
      }
    }
  }

  function shootAtPlayer(e, speed, color, spread = 0) {
    const from = new THREE.Vector3(e.group.position.x, e.group.position.y, e.group.position.z);
    const to = new THREE.Vector3(P.pos.x, 1.0, P.pos.z);
    const dir = to.sub(from).normalize();
    if (spread) {
      const a = Math.atan2(dir.z, dir.x) + spread;
      dir.set(Math.cos(a), 0, Math.sin(a));
    }
    const g = new THREE.Group();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(.24, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff1ae' }));
    const glow = glowSprite(color, 1.3, .8);
    g.add(orb, glow);
    g.position.copy(from);
    scene.add(g);
    S.projectiles.push({ group: g, vx: dir.x * speed, vz: dir.z * speed, life: 4, radius: .45, color });
    particles.burst(from.x, from.y, from.z, color, 6, { speed: 2, life: .3, size: 2, gravity: 0 });
    audio.sfx('zap');
  }

  function updateProjectiles(dt) {
    for (let i = S.projectiles.length - 1; i >= 0; i--) {
      const pr = S.projectiles[i];
      pr.life -= dt;
      pr.group.position.x += pr.vx * dt;
      pr.group.position.z += pr.vz * dt;
      pr.group.rotation.y += dt * 5;
      if (Math.random() < dt * 12) particles.spawn(pr.group.position.x, pr.group.position.y, pr.group.position.z, pr.color, { speed: .5, life: .25, size: 2, gravity: 0 });
      const d = Math.hypot(pr.group.position.x - P.pos.x, pr.group.position.z - P.pos.z);
      if (d < PLAYER_R + pr.radius && P.invuln <= 0) {
        hurtPlayer();
        removeProjectile(i);
        continue;
      }
      if (pr.life <= 0 || Math.hypot(pr.group.position.x, pr.group.position.z) > ARENA_R + 4) removeProjectile(i);
    }
  }
  function removeProjectile(i) {
    const pr = S.projectiles[i];
    particles.burst(pr.group.position.x, pr.group.position.y, pr.group.position.z, pr.color, 7, { speed: 2.2, life: .3, size: 2, gravity: 0 });
    disposeObject3D(pr.group);
    scene.remove(pr.group);
    S.projectiles.splice(i, 1);
  }

  function updateShockwaves(dt) {
    for (let i = S.shockwaves.length - 1; i >= 0; i--) {
      const sw = S.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.life -= dt;
      sw.mesh.scale.setScalar(sw.radius);
      sw.mesh.material.opacity = clamp(sw.life / 2.2, 0, 1) * .85;
      const pd = Math.hypot(P.pos.x - sw.x, P.pos.z - sw.z);
      if (!sw.hit && Math.abs(pd - sw.radius) < .55) {
        sw.hit = true;
        if (P.invuln <= 0) hurtPlayer();
      }
      if (sw.life <= 0) {
        disposeObject3D(sw.mesh); scene.remove(sw.mesh); S.shockwaves.splice(i, 1);
      }
    }
  }

  function updateBoss(e, dt, d) {
    const frac = e.hp / e.maxHp;
    e.group.position.x = damp(e.group.position.x, Math.sin(S.elapsed * .6) * 3.2, 1.5, dt);
    e.group.position.z = e.baseZ + Math.sin(S.elapsed * .9) * .4;
    e.group.position.y = 3.0 + Math.sin(S.elapsed * 1.8) * .25;
    e.group.rotation.y = Math.atan2(P.pos.x - e.group.position.x, P.pos.z - e.group.position.z) * .25;
    e.group.rotation.z = Math.sin(S.elapsed * 1.1) * .04;
    e.eyeWhite.scale.set(1 + Math.sin(S.elapsed * 3) * .02 + (e.windup > 0 ? .25 : 0), 1, .4);
    e.aura.material.opacity = .18 + Math.sin(S.elapsed * 2.5) * .06 + (e.windup > 0 ? .2 : 0);
    e.group.scale.setScalar(1 + e.hitT * .05);

    if (e.hp / e.maxHp <= .6 && !S.hammerDropped && S.phase !== 'dialogue') {
      dropHammerSequence();
    }
    if (S.phase !== 'fight') return;

    if (e.windup > 0) {
      e.windup -= dt;
      e.iris.scale.setScalar(1 + Math.sin(S.elapsed * 30) * .15 + .3);
      if (e.windup <= 0) {
        e.iris.scale.setScalar(1);
        if (e.windupMode === 0) bossRadial(e);
        else if (e.windupMode === 1) bossAimed(e);
        else bossSummon(e);
        e.attackCd = e.phase >= 3 ? 1.55 : e.phase === 2 ? 1.9 : 2.35;
      }
      return;
    }
    e.attackCd -= dt;
    if (e.attackCd <= 0) {
      e.windupMode = Math.floor(rand(0, e.phase === 1 ? 2.02 : 3));
      e.windup = .85;
      audio.sfx('glitch');
    }
  }

  function bossRadial(e) {
    const count = e.phase >= 3 ? 20 : e.phase === 2 ? 16 : 12;
    const gapStart = Math.floor(rand(0, count));
    const gap2 = (gapStart + Math.floor(count / 2)) % count;
    for (let i = 0; i < count; i++) {
      if (i === gapStart || i === gap2) continue;
      const a = i / count * TAU + S.elapsed * .21;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const g = new THREE.Group();
      const orb = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe28a' }));
      const glow = glowSprite('#ff4d6d', 1.2, .7);
      g.add(orb, glow);
      g.position.copy(e.group.position);
      g.position.y = 1.1;
      scene.add(g);
      S.projectiles.push({ group: g, vx: dir.x * 7.2, vz: dir.z * 7.2, life: 3.4, radius: .42, color: '#ff4d6d' });
    }
    audio.sfx('wave');
    S.shake = .22;
  }

  function bossAimed(e) {
    for (let s = -1; s <= 1; s++) {
      const from = new THREE.Vector3(e.group.position.x, e.group.position.y, e.group.position.z);
      const to = new THREE.Vector3(P.pos.x, 1.0, P.pos.z);
      const dir = to.sub(from).normalize();
      const a = Math.atan2(dir.z, dir.x) + s * .14;
      const g = new THREE.Group();
      const orb = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff9f1c' }));
      const glow = glowSprite('#ffd166', 1.5, .75);
      g.add(orb, glow);
      g.position.copy(from);
      scene.add(g);
      S.projectiles.push({ group: g, vx: Math.cos(a) * 10, vz: Math.sin(a) * 10, life: 3, radius: .45, color: '#ffd166' });
    }
    audio.sfx('throw');
  }

  function bossSummon(e) {
    for (let i = 0; i < (e.phase >= 3 ? 3 : 2); i++) {
      const a = rand(0, TAU);
      spawnEnemy('chaser', e.group.position.x + Math.cos(a) * 3.5, e.group.position.z + Math.sin(a) * 3.5, .5);
    }
    ui.toast('<b>KEVIN:</b> It\'s summoning interns! Sorry — "temporary full-time contractors."', 3200);
  }

  function updatePickups(dt) {
    for (let i = S.pickups.length - 1; i >= 0; i--) {
      const pk = S.pickups[i];
      pk.life -= dt;
      pk.group.rotation.y += dt * 1.6;
      pk.group.position.y = (pk.kind === 'hammer' ? 1.1 : 1.0) + Math.sin(S.elapsed * 2 + pk.bob) * .15;
      const d = Math.hypot(pk.group.position.x - P.pos.x, pk.group.position.z - P.pos.z);
      if (d < 1.25) {
        if (pk.kind === 'heart') {
          if (P.hearts < P.maxHearts) {
            P.hearts++; ui.setHearts(P.hearts, P.maxHearts); audio.sfx('heal');
            ui.toast('<b>+1 HEART</b> · warranty restored', 1600);
          }
          particles.burst(pk.group.position.x, 1, pk.group.position.z, '#ff6b6b', 14, { speed: 4, life: .5, size: 2.5, gravity: 1 });
        } else if (pk.kind === 'hammer') {
          P.pulseUpgraded = true;
          P.pulseCd = 0;
          audio.sfx('solve');
          audio.sfx('victory');
          ui.banner('SEVERANCE PACKAGE', { sub: 'RARE · HAMMER OF A VERY GOOD BLACKSMITH' });
          ui.toast('<b>KEVIN:</b> Echo Burst upgraded. She\'d want you to hit something with it. Something with a quarterly report.', 5000);
          particles.burst(pk.group.position.x, 1, pk.group.position.z, '#ffd166', 40, { speed: 6, life: 1, size: 4, gravity: 2 });
          S.hammerSpawned = null;
        }
        disposeObject3D(pk.group); scene.remove(pk.group); S.pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) {
        disposeObject3D(pk.group); scene.remove(pk.group); S.pickups.splice(i, 1);
      }
    }
  }

  function updateTelegraphs(dt) {
    for (let i = S.telegraphs.length - 1; i >= 0; i--) {
      const t = S.telegraphs[i];
      t.t -= dt;
      const k = clamp(1 - t.t / .8, 0, 1);
      t.mesh.scale.setScalar(1.1 + k * .8);
      t.mesh.material.opacity = .45 + Math.sin(S.elapsed * 18) * .25;
      if (t.t <= 0) {
        const s = t;
        disposeObject3D(s.mesh); scene.remove(s.mesh);
        S.telegraphs.splice(i, 1);
        spawnEnemy(s.type, s.x, s.z, 0);
      }
    }
  }

  function updateEffects(dt) {
    for (let i = S.effects.length - 1; i >= 0; i--) {
      const e = S.effects[i];
      e.life -= dt;
      const k = clamp(e.life / e.maxLife, 0, 1);
      e.meshes.forEach(m => { m.material.opacity *= .8; });
      e.sprite.material.opacity = k;
      if (e.life <= 0) {
        e.meshes.forEach(m => { m.material.dispose(); scene.remove(m); });
        if (e.sprite.material) e.sprite.material.dispose();
        scene.remove(e.sprite);
        S.effects.splice(i, 1);
      }
    }
    for (let i = S.rings.length - 1; i >= 0; i--) {
      const r = S.rings[i];
      r.t += dt;
      const k = clamp(r.t / r.dur, 0, 1);
      r.mesh.scale.setScalar(.3 + (r.target - .3) * Ease.outCubic(k));
      r.mesh.material.opacity = (1 - k) * .85;
      if (r.t >= r.dur) {
        disposeObject3D(r.mesh); scene.remove(r.mesh); S.rings.splice(i, 1);
      }
    }
  }

  function updateWave(dt) {
    if (!S.waveActive) return;
    S.waveTime += dt;
    while (S.spawnQueue.length && S.spawnQueue[0].t <= S.waveTime) {
      const sp = S.spawnQueue.shift();
      const a = rand(0, TAU);
      const r = rand(11.5, 13.8);
      spawnEnemy(sp.type, Math.cos(a) * r, Math.sin(a) * r, .8);
    }
    if (S.wave < 3 && S.spawnQueue.length === 0 && S.enemies.length === 0 && S.telegraphs.length === 0) {
      waveCleared();
    }
  }

  function updateCamera(dt) {
    const portrait = camera.aspect < .85;
    camRig.look.lerp(new THREE.Vector3(P.pos.x, 1.5, P.pos.z - 2.2), 1 - Math.exp(-5 * dt));
    const target = new THREE.Vector3(P.pos.x, camRig.offset.y, P.pos.z + camRig.offset.z);
    camera.position.lerp(target, 1 - Math.exp(-6 * dt));
    S.shake = Math.max(0, S.shake - dt * 1.7);
    camera.position.x += (Math.random() - .5) * S.shake * 1.6;
    camera.position.y += (Math.random() - .5) * S.shake * 1.2;
    camera.lookAt(camRig.look);
  }

  /* ---------------- main update ---------------- */
  let localTime = 0;
  function update(dt) {
    localTime += dt;
    S.elapsed += dt;
    particles.update(dt);
    motes.update(dt);
    updateTintAndAmbient(dt);

    if (S.hitStop > 0) { S.hitStop -= dt; dt *= .25; }

    if (!ui.busy && (S.phase === 'fight' || S.phase === 'clear' || S.phase === 'intro')) {
      updatePlayer(dt);
      autoFire(dt);
      updateEnemies(dt);
      updateProjectiles(dt);
      updateShockwaves(dt);
      updateTelegraphs(dt);
      updatePickups(dt);
      updateWave(dt);
    } else {
      gary.state.speed = damp(gary.state.speed, 0, 6, dt);
      gary.update(dt);
    }
    updateEffects(dt);
    updateCamera(dt);

    if (S.phase !== 'collapsing') {
      ui.setCooldown('a', P.dashCd / 1.15);
      if (P.pulseUnlocked) ui.setCooldown('b', P.pulseCd / (P.pulseUpgraded ? 6.2 : 8));
    }
  }

  function updateTintAndAmbient(dt) {
    const t = S.elapsed;
    bg.rotation.y += dt * .008;
    towers.forEach(tw => { tw.mesh.position.y = tw.y + Math.sin(t * .4 + tw.phase) * .6; });
    billboards.forEach((b, i) => {
      b.material.opacity = .65 + Math.sin(t * 2 + b.userData.phase) * .18;
      if (Math.random() < dt * .3) b.material.opacity = .2;
    });
    debris.forEach(d => {
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.rotation.z += d.spin.z * dt;
      d.mesh.position.y = d.baseY + Math.sin(t * .5 + d.phase) * .6;
    });
    rim.material.opacity = .7 + Math.sin(t * 2.4) * .15;
    rim2.rotation.z += dt * .06;
    if (Math.random() < dt * .35) {
      particles.spawn(rand(-24, 24), rand(2, 20), rand(-40, -15), '#ff4d6d', { speed: .6, up: .2, life: 2, size: 1.8, gravity: 0 });
    }
    if (Math.random() < dt * .06) {
      ui.el.glitch.classList.add('on');
      setTimeout(() => { if (S.phase !== 'finish') ui.el.glitch.classList.remove('on'); }, 120);
    }
  }

  /* ---------------- setup & flow ---------------- */
  ui.showHUD();
  ui.setTimer(false);
  ui.setQuest('SURVIVE THE DEPRECATION PROTOCOL');
  ui.setWave('');
  ui.setHearts(P.hearts, P.maxHearts);
  ui.setBoss(false);
  ui.showSecondary(false);
  ui.setTouchActionsVisible(true);
  ui.setActionLabels('⚡', '✦');
  ui.setControlHint('WASD / STICK — move &nbsp;·&nbsp; SPACE / A — dash &nbsp;·&nbsp; E / ✦ — echo burst &nbsp;·&nbsp; AIM: automatic');
  audio.music('battle');
  ui.setTouchVisible(!ui.busy);

  app.setWorld({
    scene, camera, update, particles,
    resize: applyResize,
    showTouch: () => ui.setTouchVisible(true),
    dispose: () => {},
  });

  app.debug.ch2 = {
    get playing() { return S.phase === 'fight'; },
    get wave() { return S.wave; },
    get hearts() { return P.hearts; },
    get phase() { return S.phase; },
    get enemies() { return S.enemies.length; },
    get boss() { return S.boss ? { hp: S.boss.hp, phase: S.boss.phase } : null; },
    setInvincible(v = true) { S.invincible = v; },
    killAll() {
      for (const e of [...S.enemies]) { if (!e.dead) { if (e.isBoss) damageEnemy(e, 999); else killEnemy(e); } }
      for (const t of [...S.telegraphs]) { disposeObject3D(t.mesh); scene.remove(t.mesh); }
      S.telegraphs.length = 0;
      S.spawnQueue.length = 0;
    },
    hurt(n = 1) { for (let i = 0; i < n; i++) hurtPlayer(); },
    die() { P.hearts = 1; P.invuln = 0; hurtPlayer(); },
    get failing() { return S.failing; },
    spawn(type = 'chaser') { spawnEnemy(type, rand(-8, 8), rand(-8, 4), 0); },
    startWave(n) { S.spawnQueue.length = 0; S.telegraphs.forEach(t => { disposeObject3D(t.mesh); scene.remove(t.mesh); }); S.telegraphs.length = 0; startWave(n); },
    killBoss() { if (S.boss) damageEnemy(S.boss, 999); },
    damageBoss(n = 10) { if (S.boss) damageEnemy(S.boss, n); },
    get upgraded() { return P.pulseUpgraded; },
    dropHammer() { dropHammerSequence(); },
    collectHammer() { if (S.hammerSpawned) { P.pos.x = S.hammerSpawned.group.position.x; P.pos.z = S.hammerSpawned.group.position.z; } },
    pulse() { P.pulseUnlocked = true; ui.showSecondary(true); input.buttonBJust = true; },
  };

  await ui.say([
    { who: 'kevin', text: "Welcome to the combat patch. I had to improvise. This is the old tutorial boss room. It's mostly load-bearing." },
    { who: 'gary', text: 'It is very dark. Also, the floor is falling.' },
    { who: 'kevin', text: "That's the aesthetic. Now listen: I gave you a laser. It auto-targets the nearest drone. All you have to do is move and not die. The bar for success is literally 'exist for two minutes'." },
    { who: 'gary', text: 'I can do that.' },
    { who: 'kevin', text: 'Great. The drones are scheduled to disagree.' },
    { who: 'system', text: 'DEPRECATION PROTOCOL ENGAGED. PLEASE REMAIN STILL. PLEASE. PLEASE REMAIN STILL.' },
  ], { canSkip: true });
  if (S.finished) return;
  startWave(1);

  await chapterDone;
  ui.setBoss(false);
  ui.setHearts(null);
  ui.setWave('');
  ui.setQuest('');
  ui.hideHUD();
  return;
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
