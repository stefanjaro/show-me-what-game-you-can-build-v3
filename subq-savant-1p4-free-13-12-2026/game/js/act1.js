import * as THREE from 'three';
import { clamp, damp, rand, randInt, pick, TAU, makeCanvas, canvasTexture, glowSprite } from './util.js';
import { mat, makeBlobShadow } from './models.js';
import { ParticleField, Shake, makeSky, makeStars, ComicPops } from './fx.js';

const m = (geo, material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, material);
  o.position.set(x, y, z);
  return o;
};

function makeDuck(scale = 1) {
  const g = new THREE.Group();
  const yellow = mat(0xffd93d);
  const orange = mat(0xff8c42);
  const body = m(new THREE.SphereGeometry(1.05, 10, 8), yellow, 0, 0, 0);
  body.scale.set(1, 0.85, 1.25);
  g.add(body);
  const head = m(new THREE.SphereGeometry(0.62, 10, 8), yellow, 0, 0.85, 0.68);
  g.add(head);
  const beak = m(new THREE.ConeGeometry(0.28, 0.55, 8), orange, 0, 0.78, 1.3);
  beak.rotation.x = Math.PI / 2;
  g.add(beak);
  const eyeM = mat(0x201a33);
  g.add(m(new THREE.SphereGeometry(0.07, 6, 5), eyeM, -0.24, 0.98, 1.05));
  g.add(m(new THREE.SphereGeometry(0.07, 6, 5), eyeM, 0.24, 0.98, 1.05));
  const tail = m(new THREE.ConeGeometry(0.4, 0.8, 6), yellow, 0, 0.25, -1.2);
  tail.rotation.x = -Math.PI / 2.4;
  g.add(tail);
  const wingL = m(new THREE.SphereGeometry(0.45, 8, 6), yellow, -0.9, 0.1, 0);
  wingL.scale.set(0.5, 0.7, 1.1);
  g.add(wingL);
  const wingR = wingL.clone();
  wingR.position.x = 0.9;
  g.add(wingR);
  g.scale.setScalar(scale);
  return g;
}

function makeMug(scale = 1) {
  const g = new THREE.Group();
  const mugM = mat(0x9be8d8);
  const cup = m(new THREE.CylinderGeometry(0.85, 0.7, 1.4, 12), mugM, 0, 0, 0);
  g.add(cup);
  const rim = m(new THREE.TorusGeometry(0.85, 0.1, 6, 14), mat(0xffffff), 0, 0.7, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const handle = m(new THREE.TorusGeometry(0.45, 0.13, 6, 12), mugM, 0.95, 0.05, 0);
  g.add(handle);
  const coffee = m(new THREE.CircleGeometry(0.78, 12), mat(0x5b3a29), 0, 0.71, 0);
  coffee.rotation.x = -Math.PI / 2;
  g.add(coffee);
  g.scale.setScalar(scale);
  return g;
}

function makeDonut(scale = 1) {
  const g = new THREE.Group();
  const dough = m(new THREE.TorusGeometry(1, 0.52, 8, 14), mat(0xd9a066));
  g.add(dough);
  const icing = m(new THREE.TorusGeometry(1, 0.42, 8, 14), mat(0xff8fb1), 0, 0.18, 0);
  icing.scale.z = 0.8;
  g.add(icing);
  g.scale.setScalar(scale);
  return g;
}

function makePencil(scale = 1) {
  const g = new THREE.Group();
  const body = m(new THREE.CylinderGeometry(0.3, 0.3, 3.6, 8), mat(0xffd93d), 0, 0.6, 0);
  g.add(body);
  const tip = m(new THREE.ConeGeometry(0.3, 0.8, 8), mat(0xf2c9a0), 0, -1.6, 0);
  tip.rotation.x = Math.PI;
  g.add(tip);
  const lead = m(new THREE.ConeGeometry(0.1, 0.25, 8), mat(0x2a2440), 0, -2.05, 0);
  lead.rotation.x = Math.PI;
  g.add(lead);
  const eraser = m(new THREE.CylinderGeometry(0.31, 0.31, 0.4, 8), mat(0xff8fb1), 0, 2.55, 0);
  g.add(eraser);
  g.scale.setScalar(scale);
  return g;
}

function makeAsteroid(scale = 1) {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const rock = m(geo, mat(0x6b5a8e));
  rock.scale.set(scale * rand(0.85, 1.2), scale * rand(0.7, 1.1), scale * rand(0.85, 1.2));
  const g = new THREE.Group();
  g.add(rock);
  return g;
}

function makeSatellite(scale = 1) {
  const g = new THREE.Group();
  const body = m(new THREE.BoxGeometry(0.9, 0.9, 1.2), mat(0xd8d4e8), 0, 0, 0);
  g.add(body);
  const panelM = mat(0x6ea8ff, { metal: 0.4, rough: 0.4 });
  const panelL = m(new THREE.BoxGeometry(1.6, 0.06, 0.9), panelM, -1.25, 0, 0);
  const panelR = panelL.clone();
  panelR.position.x = 1.25;
  g.add(panelL, panelR);
  const dish = m(new THREE.SphereGeometry(0.35, 8, 6, 0, TAU, 0, Math.PI / 2), mat(0xfff1dd), 0, 0.55, 0);
  g.add(dish);
  g.scale.setScalar(scale);
  return g;
}

function makeBlackHole(scale = 1) {
  const g = new THREE.Group();
  const ring = m(new THREE.TorusGeometry(1.1, 0.34, 8, 20), mat(0x3a2457, { emissive: 0x7b3fff, emissiveIntensity: 0.6 }));
  ring.rotation.x = Math.PI / 2.4;
  g.add(ring);
  const core = m(new THREE.SphereGeometry(0.62, 10, 8), mat(0x08030f));
  g.add(core);
  const glow = glowSprite('#a06bff', 4.5, 0.6);
  g.add(glow);
  g.scale.setScalar(scale);
  return g;
}

function makeInvoiceTex() {
  return canvasTexture(128, 160, (c, w, h) => {
    c.fillStyle = '#fff6e8';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9b8a0';
    c.lineWidth = 2;
    for (let y = 20; y < h - 20; y += 16) {
      c.beginPath();
      c.moveTo(14, y);
      c.lineTo(w - 14 - Math.random() * 30, y);
      c.stroke();
    }
    c.fillStyle = '#ff5f7a';
    c.font = '900 30px sans-serif';
    c.fillText('DUE', 20, 48);
  });
}

function makeStampTex() {
  return canvasTexture(128, 160, (c, w, h) => {
    c.fillStyle = '#fff6e8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffe27a';
    c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#2a1a44';
    c.font = '900 22px sans-serif';
    c.fillText('GLUMP', 30, 36);
    c.fillStyle = '#ff7bc6';
    c.beginPath();
    c.arc(w / 2, h / 2 + 6, 26, 0, TAU);
    c.fill();
    c.fillStyle = '#2a1a44';
    c.beginPath();
    c.moveTo(w / 2, h / 2 - 14);
    c.lineTo(w / 2 + 10, h / 2 + 10);
    c.lineTo(w / 2 - 10, h / 2 + 10);
    c.closePath();
    c.fill();
    c.fillStyle = '#2a1a44';
    c.font = '700 18px sans-serif';
    c.fillText('1 STAMP', 28, h - 22);
    c.strokeStyle = '#2a1a44';
    c.lineWidth = 3;
    c.strokeRect(8, 8, w - 16, h - 16);
  });
}

export class Act1 {
  constructor(G) {
    this.G = G;
    this.onComplete = G.onComplete;
    this.onFail = G.onFail;
    this.disposed = false;
    this.done = false;
  }

  start() {
    const { ui, audio } = this.G;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x221238, 0.0135);
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.1, 420);
    this.w = window.innerWidth;
    this.h = window.innerHeight;

    this.time = 0;
    this.runDuration = 70;
    this.phase = 'run';
    this.speed = 26;
    this.baseSpeed = 26;
    this.boundsX = 6.2;
    this.hearts = 3;
    this.stamps = 0;
    this.stampProgress = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.invuln = 0;
    this.vanX = 0;
    this.vanVx = 0;
    this.extraPull = 0;
    this.crashT = 0;
    this.door = null;
    this.doorSpawned = false;
    this.barkIdx = 0;
    this.wallTimer = 22;
    this.crossTimer = 32;
    this.holeTimer = 18;

    this.obstacles = [];
    this.stampList = [];
    this.planets = [];

    this.particles = new ParticleField(this.scene, 500);
    this.shake = new Shake();
    this.pops = new ComicPops(this.scene);

    this.buildEnvironment();
    this.buildVan();
    this.stampTex = makeStampTex();
    this.invoiceTex = makeInvoiceTex();

    this.G.director.setScene(this.scene, this.camera);
    this.resize(this.w, this.h);
    this.camera.position.set(0, 4.8, 9.6);
    this.camera.lookAt(0, 1.25, -14);

    ui.showHUD(true);
    ui.showScore(true);
    ui.setScore(0);
    ui.setCombo('');
    ui.setHearts(3);
    ui.setObjective('DELIVER THE PACKAGE · REACH THE SORTING DEPOT');
    ui.hideBoss();
    audio.setMusic('drive');
    ui.controlsHint('STEER: ARROW KEYS / A-D / DRAG  ·  DODGE DEBRIS  ·  GRAB STAMPS');
  }

  buildEnvironment() {
    const sky = makeSky('#1b0f36', '#ff9e7a', 320);
    this.scene.add(sky);
    this.scene.add(makeStars(420, 160));

    this.scene.add(new THREE.HemisphereLight(0xffc2a8, 0x3a2457, 1.6));
    const dir = new THREE.DirectionalLight(0xffe6c9, 2.2);
    dir.position.set(-4, 12, 6);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight(0xff7bc6, 1.4);
    rim.position.set(6, 4, -12);
    this.scene.add(rim);

    const roadTex = canvasTexture(256, 512, (c, w, h) => {
      c.fillStyle = '#241844';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#2e1f57';
      for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 32);
      c.fillStyle = '#7cf5d0';
      c.globalAlpha = 0.9;
      c.fillRect(10, 0, 5, h);
      c.fillRect(w - 15, 0, 5, h);
      c.globalAlpha = 1;
      c.fillStyle = '#ffe27a';
      for (let y = 0; y < h; y += 128) {
        c.fillRect(w / 2 - 4, y + 20, 8, 60);
        c.globalAlpha = 0.5;
        c.fillRect(w / 4 - 2, y + 50, 4, 40);
        c.fillRect((3 * w) / 4 - 2, y + 50, 4, 40);
        c.globalAlpha = 1;
      }
    });
    roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 10);
    this.roadTex = roadTex;
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 340),
      new THREE.MeshBasicMaterial({ map: roadTex, fog: true }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -150);
    this.scene.add(road);

    const railM = mat(0x3a2a63);
    const glowM = mat(0x7cf5d0, { emissive: 0x7cf5d0, emissiveIntensity: 1.6 });
    for (const side of [-1, 1]) {
      const rail = m(new THREE.BoxGeometry(0.8, 0.7, 340), railM, side * 10.2, 0.35, -150);
      this.scene.add(rail);
      const strip = m(new THREE.BoxGeometry(0.18, 0.18, 340), glowM, side * 9.8, 0.5, -150);
      this.scene.add(strip);
    }

    this.planetBuilders = [
      () => makeMug(5),
      () => makeDuck(4),
      () => makeDonut(5),
      () => makePencil(3.5),
      () => makeDuck(6),
      () => makeMug(3),
    ];
    for (let i = 0; i < 6; i++) {
      const obj = this.planetBuilders[i]();
      obj.position.set(rand(-40, 40), rand(6, 30), -rand(60, 190));
      obj.userData = { spin: rand(-0.15, 0.15), drift: rand(-0.6, 0.6), scale: obj.scale.x };
      this.scene.add(obj);
      this.planets.push(obj);
    }

    const shadow = makeBlobShadow(5, 0.5);
    shadow.position.y = 0.02;
    this.scene.add(shadow);
    this.vanShadow = shadow;
  }

  buildVan() {
    const g = new THREE.Group();
    const cream = mat(0xfff1dd);
    const orange = mat(0xff8f6b);
    const dark = mat(0x2a2440);
    const glassM = mat(0x6ea8ff, { rough: 0.2, metal: 0.2 });
    const body = m(new THREE.BoxGeometry(2.35, 1.5, 4.1), cream, 0, 1.15, 0);
    g.add(body);
    const stripe = m(new THREE.BoxGeometry(2.37, 0.3, 3.6), orange, 0, 0.95, 0);
    g.add(stripe);
    const windshield = m(new THREE.BoxGeometry(2.0, 0.75, 0.12), glassM, 0, 1.5, 2.02);
    windshield.rotation.x = -0.22;
    g.add(windshield);
    const sideWinL = m(new THREE.BoxGeometry(0.1, 0.6, 1.0), glassM, -1.18, 1.5, 1.2);
    g.add(sideWinL);
    const sideWinR = sideWinL.clone();
    sideWinR.position.x = 1.18;
    g.add(sideWinR);
    const bumper = m(new THREE.BoxGeometry(2.5, 0.3, 0.35), dark, 0, 0.55, 2.0);
    g.add(bumper);
    for (const side of [-1, 1]) {
      const light = m(new THREE.SphereGeometry(0.17, 8, 6), mat(0xffe27a, { emissive: 0xffd24a, emissiveIntensity: 2 }), side * 0.75, 0.85, 2.08);
      g.add(light);
      const lg = glowSprite('#ffe9a8', 1.1, 0.9);
      lg.position.set(side * 0.75, 0.85, 2.15);
      g.add(lg);
    }
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10);
    for (const [wx, wz] of [[-1.18, 1.25], [1.18, 1.25], [-1.18, -1.25], [1.18, -1.25]]) {
      const wheel = m(wheelGeo, dark, wx, 0.45, wz);
      wheel.rotation.z = Math.PI / 2;
      g.add(wheel);
      const hub = m(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 8), mat(0xffe27a), wx, 0.45, wz);
      hub.rotation.z = Math.PI / 2;
      g.add(hub);
    }
    const signTex = canvasTexture(512, 128, (c, w, h) => {
      c.fillStyle = '#ff8f6b';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#2a1a44';
      c.font = '900 58px "Avenir Next", "Trebuchet MS", sans-serif';
      c.textAlign = 'center';
      c.fillText('GLUMP EXPRESS', w / 2, 78);
      c.font = '700 20px sans-serif';
      c.fillText('WE DELIVER. EVENTUALLY.', w / 2, 108);
    });
    const sign = m(new THREE.BoxGeometry(1.9, 0.5, 0.9), cream, 0, 2.12, -0.3);
    g.add(sign);
    const signFaceMat = new THREE.MeshBasicMaterial({ map: signTex });
    const face = m(new THREE.PlaneGeometry(1.85, 0.46), signFaceMat, 0, 2.12, 0.16);
    g.add(face);
    const face2 = face.clone();
    face2.rotation.y = Math.PI;
    face2.position.z = -0.76;
    g.add(face2);

    const antenna = m(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4), dark, 0.8, 2.7, -1.2);
    g.add(antenna);
    const antennaTip = m(new THREE.SphereGeometry(0.08, 6, 5), mat(0xff7bc6, { emissive: 0xff7bc6, emissiveIntensity: 2 }), 0.8, 3.1, -1.2);
    g.add(antennaTip);

    const thruster = m(new THREE.CylinderGeometry(0.35, 0.5, 0.7, 8), dark, 0, 1.0, -2.25);
    thruster.rotation.x = Math.PI / 2;
    g.add(thruster);
    const flame = m(
      new THREE.ConeGeometry(0.42, 1.4, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      0, 1.0, -3.05,
    );
    flame.rotation.x = -Math.PI / 2;
    g.add(flame);
    this.flame = flame;
    const flameGlow = glowSprite('#ffb066', 2.2, 0.85);
    flameGlow.position.set(0, 1.0, -2.9);
    g.add(flameGlow);

    g.position.set(0, 0, 0);
    g.rotation.y = Math.PI;
    this.scene.add(g);
    this.van = g;
  }

  spawnObstacle(kind, x, opts = {}) {
    let obj;
    let r = 1;
    let pull = 0;
    switch (kind) {
      case 'asteroid': {
        const s = rand(0.65, 1.25);
        obj = makeAsteroid(s);
        r = 0.9 * s;
        break;
      }
      case 'satellite': {
        obj = makeSatellite(rand(0.8, 1.1));
        r = 1.0;
        break;
      }
      case 'duck': {
        obj = makeDuck(rand(0.8, 1.05));
        r = 1.85;
        break;
      }
      case 'mug': {
        obj = makeMug(rand(0.85, 1.1));
        r = 1.2;
        break;
      }
      case 'invoice': {
        obj = new THREE.Group();
        const paper = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 1.4),
          new THREE.MeshBasicMaterial({ map: this.invoiceTex, side: THREE.DoubleSide, transparent: true }),
        );
        obj.add(paper);
        r = 0.7;
        break;
      }
      case 'blackhole': {
        obj = makeBlackHole(rand(0.8, 1));
        r = 0.75;
        pull = 11;
        break;
      }
      default:
        obj = makeAsteroid();
    }
    const z = opts.z ?? -135;
    obj.position.set(x, opts.y ?? (kind === 'invoice' ? rand(0.8, 2.4) : 1), z);
    obj.userData.spinX = rand(-1, 1);
    obj.userData.spinY = rand(-1, 1);
    this.scene.add(obj);
    const o = {
      obj, kind, x, z, r, pull,
      speedMul: opts.speedMul ?? 1,
      vx: opts.vx ?? 0,
      hover: kind === 'invoice' ? rand(1, 3) : 0,
      t: rand(0, 10),
    };
    this.obstacles.push(o);
    return o;
  }

  spawnStamp(x, z) {
    const g = new THREE.Group();
    const sm = new THREE.SpriteMaterial({ map: this.stampTex, transparent: true, depthWrite: false });
    const s = new THREE.Sprite(sm);
    s.scale.set(1.25, 1.55, 1);
    g.add(s);
    const glow = glowSprite('#ffe27a', 2.2, 0.55);
    g.add(glow);
    g.position.set(x, 1.6, z);
    this.scene.add(g);
    this.stampList.push({ group: g, x, z, t: rand(0, 10), collected: false });
  }

  spawnStampLine(x0, z0, n, curve = 0) {
    for (let i = 0; i < n; i++) {
      this.spawnStamp(clamp(x0 + Math.sin(i * 0.9) * curve, -this.boundsX, this.boundsX), z0 - i * 3.4);
    }
  }

  spawnWall() {
    const gapX = rand(-this.boundsX + 2, this.boundsX - 2);
    const positions = [-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].filter((x) => Math.abs(x - gapX) > 1.9 && Math.abs(x) <= this.boundsX + 0.5);
    for (const x of positions) {
      this.spawnObstacle('asteroid', x, { speedMul: 1 });
    }
  }

  update(dt) {
    if (this.disposed) return;
    const { input, ui, audio } = this.G;

    this.time += dt;
    this.shake.update(dt);

    if (this.phase === 'run') {
      this.updateRun(dt, input, ui, audio);
    } else if (this.phase === 'crash' || this.phase === 'fail') {
      this.updateCrash(dt, ui, audio);
    }

    this.updateWorld(dt);
    this.updateCamera(dt);
    this.particles.update(dt);
    this.pops.update(dt);
  }

  updateRun(dt, input, ui, audio) {
    const t = this.time;
    this.speed = this.baseSpeed + Math.min(20, t * 0.32);

    if (this.invuln > 0) this.invuln -= dt;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;

    const steer = input.moveX;
    this.vanVx += steer * 42 * dt;
    let pull = 0;
    for (const o of this.obstacles) {
      if (o.pull && Math.abs(o.z) < 45) {
        const d = o.x - this.vanX;
        pull += Math.sign(d) * o.pull * (1 - Math.abs(o.z) / 45) * clamp(Math.abs(d) / 6, 0, 1);
      }
    }
    this.vanVx += pull * dt;
    this.vanVx *= Math.exp(-4.2 * dt);
    this.vanX = clamp(this.vanX + this.vanVx * dt, -this.boundsX, this.boundsX);
    if (Math.abs(this.vanX) >= this.boundsX) this.vanVx *= 0.4;

    const v = this.van;
    v.position.x = damp(v.position.x, this.vanX, 22, dt);
    v.position.y = Math.sin(t * 7.5) * 0.05;
    v.rotation.z = damp(v.rotation.z, this.vanVx * 0.02, 6, dt);
    v.rotation.y = damp(v.rotation.y, Math.PI - this.vanVx * 0.012, 6, dt);
    this.vanShadow.position.x = v.position.x;
    this.flame.scale.set(1 + Math.sin(t * 40) * 0.15, 1 + Math.sin(t * 33) * 0.35, 1);
    this.flame.material.opacity = 0.65 + Math.sin(t * 50) * 0.2;

    if (this.invuln > 0) {
      v.visible = Math.floor(t * 14) % 2 === 0;
    } else {
      v.visible = true;
    }

    if (Math.random() < dt * 40) {
      const p = new THREE.Vector3(v.position.x + rand(-0.2, 0.2), 1.0 + rand(-0.2, 0.2), -2.9);
      this.particles.burst(p, { count: 2, color: pick([0xffb066, 0xff7bc6, 0x7cf5d0]), speed: 2.2, spread: 0.25, life: 0.5, drag: 1 });
    }

    this.roadTex.offset.y += (this.speed * dt) / 34;

    if (t < 3) {
      // grace period
    } else {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnWave();
        const base = clamp(1.15 - t * 0.008, 0.5, 1.15);
        this.spawnTimer = base * rand(0.75, 1.25);
      }
    }
    this.stampTimer -= dt;
    if (this.stampTimer <= 0) {
      const n = randInt(3, 6);
      this.spawnStampLine(rand(-this.boundsX + 1, this.boundsX - 1), -135, n, rand(0, 2.2));
      this.stampTimer = rand(1.5, 2.6);
    }
    if (t > 20) {
      this.wallTimer -= dt;
      if (this.wallTimer <= 0) {
        this.spawnWall();
        this.wallTimer = rand(9, 15);
      }
    }
    if (t > 30) {
      this.crossTimer -= dt;
      if (this.crossTimer <= 0) {
        const fromLeft = Math.random() < 0.5;
        this.spawnObstacle('duck', fromLeft ? -11 : 11, { vx: fromLeft ? rand(1.6, 2.4) : -rand(1.6, 2.4), z: -95 });
        this.crossTimer = rand(16, 24);
      }
    }
    if (t > 25) {
      this.holeTimer -= dt;
      if (this.holeTimer <= 0) {
        this.spawnObstacle('blackhole', rand(-this.boundsX + 1, this.boundsX - 1), { z: -120 });
        this.holeTimer = rand(20, 30);
      }
    }

    this.checkBarks(ui);

    if (t >= this.runDuration) {
      this.spawnDoor();
    }
    if (this.doorSpawned && this.door) {
      this.door.position.z += 56 * dt;
      if (this.door.position.z > -2) this.beginCrash('crash', ui, audio);
    }
  }

  spawnWave() {
    const roll = Math.random();
    const x = rand(-this.boundsX + 0.8, this.boundsX - 0.8);
    if (roll < 0.5) {
      this.spawnObstacle('asteroid', x);
      if (Math.random() < 0.5) this.spawnObstacle('asteroid', clamp(x + rand(-3, 3), -this.boundsX, this.boundsX));
    } else if (roll < 0.68) {
      this.spawnObstacle('satellite', x);
    } else if (roll < 0.82) {
      this.spawnObstacle('invoice', x);
      this.spawnObstacle('invoice', clamp(x + rand(-2.5, 2.5), -this.boundsX, this.boundsX));
    } else if (roll < 0.94) {
      this.spawnObstacle('mug', x);
    } else {
      this.spawnObstacle('duck', x);
    }
  }

  spawnDoor() {
    if (this.doorSpawned) return;
    this.doorSpawned = true;
    const g = new THREE.Group();
    const wallM = mat(0x3a2a63);
    const building = m(new THREE.BoxGeometry(26, 16, 6), wallM, 0, 8, -4);
    g.add(building);
    const doorGlow = m(
      new THREE.PlaneGeometry(7, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95 }),
      0, 4.2, -0.9,
    );
    g.add(doorGlow);
    const sign = canvasTexture(512, 128, (c, w, h) => {
      c.fillStyle = '#241a3d';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7cf5d0';
      c.font = '900 50px "Avenir Next", "Trebuchet MS", sans-serif';
      c.textAlign = 'center';
      c.fillText('SORTING DEPOT', w / 2, 66);
      c.fillStyle = '#ffe27a';
      c.font = '700 22px sans-serif';
      c.fillText('EMPLOYEES ONLY · AND YOU, APPARENTLY', w / 2, 100);
    });
    const signMesh = m(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: sign }), 0, 12.5, -0.8);
    g.add(signMesh);
    for (const side of [-1, 1]) {
      const l = glowSprite('#ffe27a', 7, 0.7);
      l.position.set(side * 5.5, 4, 0.4);
      g.add(l);
    }
    g.position.set(0, 0, -150);
    this.scene.add(g);
    this.door = g;
  }

  beginCrash(reason, ui, audio) {
    if (this.phase !== 'run') return;
    this.phase = reason;
    this.crashT = 0;
    this.shake.add(1.2);
    ui.flash('#ffd9a0', 320);
    audio.play('explode');
    audio.play('hit');
    const p = new THREE.Vector3(this.van.position.x, 1.2, 0);
    this.particles.burst(p, { count: 60, color: 0xffb066, speed: 9, spread: 0.5, life: 1.1, gravity: 5, drag: 1.2 });
    this.particles.burst(p, { count: 30, color: 0xff7bc6, speed: 6, spread: 0.5, life: 0.9, gravity: 3 });
    this.pops.pop(reason === 'crash' ? 'ARRIVED!' : 'BONK!', new THREE.Vector3(this.van.position.x, 2.6, 0), { color: '#ffe27a', scale: 1.1 });
    if (reason === 'fail') {
      this.hearts = 0;
      ui.setHearts(0);
    }
  }

  updateCrash(dt, ui, audio) {
    this.crashT += dt;
    const v = this.van;
    v.rotation.y += dt * (this.phase === 'crash' ? 9 : 6);
    v.rotation.z += dt * 3;
    v.position.y += dt * (this.phase === 'crash' ? 2.4 : 1.2);
    if (this.door) {
      this.door.position.z += dt * 60;
    }
    if (this.crashT > 1.5) {
      if (this.done) return;
      this.done = true;
      if (this.phase === 'crash') {
        this.onComplete();
      } else {
        this.onFail();
      }
    }
  }

  updateWorld(dt) {
    const t = this.time;
    const speed = this.phase === 'run' ? this.speed : this.speed * 0.3;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z += speed * o.speedMul * dt;
      o.x += o.vx * dt;
      o.t += dt;
      o.obj.position.z = o.z;
      o.obj.position.x = o.x;
      if (o.hover) o.obj.position.y = 1.4 + Math.sin(o.t * o.hover) * 0.5;
      o.obj.rotation.x += o.obj.userData.spinX * dt;
      o.obj.rotation.y += o.obj.userData.spinY * dt;
      if (o.z > 14) {
        this.scene.remove(o.obj);
        this.obstacles.splice(i, 1);
        continue;
      }
      if (this.phase === 'run' && this.invuln <= 0) {
        const dz = Math.abs(o.z);
        if (dz < o.r + 1.6 && Math.abs(o.x - this.van.position.x) < o.r + 0.72) {
          this.hitObstacle(o);
        }
      }
    }

    for (let i = this.stampList.length - 1; i >= 0; i--) {
      const s = this.stampList[i];
      s.z += speed * 1.05 * dt;
      s.t += dt;
      s.group.position.z = s.z;
      s.group.position.y = 1.6 + Math.sin(s.t * 3) * 0.18;
      s.group.children[0].material.rotation = Math.sin(s.t * 2) * 0.25;
      if (s.z > 12) {
        this.scene.remove(s.group);
        this.stampList.splice(i, 1);
        continue;
      }
      if (this.phase === 'run') {
        if (Math.abs(s.z) < 2 && Math.abs(s.x - this.van.position.x) < 1.5) {
          this.collectStamp(s);
          this.scene.remove(s.group);
          this.stampList.splice(i, 1);
        }
      }
    }

    for (const p of this.planets) {
      p.position.z += (speed * 0.12 + p.userData.drift * 2) * dt;
      p.rotation.y += p.userData.spin * dt;
      if (p.position.z > 30) {
        p.position.z -= 220;
        p.position.x = rand(-45, 45);
        p.position.y = rand(6, 32);
      }
    }
  }

  hitObstacle(o) {
    const { ui, audio } = this.G;
    this.hearts--;
    this.invuln = 1.8;
    this.shake.add(0.9);
    ui.flash('red', 260);
    ui.setHearts(this.hearts);
    audio.play('hit');
    this.G.stats.hits++;
    this.particles.burst(new THREE.Vector3(o.x, 1.2, 0), { count: 26, color: 0xff5f7a, speed: 6, spread: 0.4, life: 0.7, gravity: 3 });
    this.pops.pop(pick(['BONK!', 'OW!', 'HONK!', 'INSURED!']), new THREE.Vector3(this.van.position.x, 2.5, 0), { color: '#ff5f7a', scale: 0.9 });
    this.scene.remove(o.obj);
    const idx = this.obstacles.indexOf(o);
    if (idx >= 0) this.obstacles.splice(idx, 1);
    if (this.hearts <= 0) {
      this.beginCrash('fail', ui, audio);
    }
  }

  collectStamp(s) {
    const { ui, audio } = this.G;
    this.combo = Math.min(9, this.combo + 1);
    this.comboTimer = 2.4;
    this.stamps++;
    this.stampProgress++;
    this.G.stats.stamps++;
    ui.setScore(this.stamps);
    ui.setCombo(this.combo > 1 ? `COMBO x${this.combo}` : '');
    audio.play('collect', { combo: this.combo });
    this.particles.burst(new THREE.Vector3(s.x, 1.6, 0), { count: 12, color: 0xffe27a, speed: 3.5, spread: 0.2, life: 0.5 });
    if (this.stampProgress >= 20) {
      this.stampProgress = 0;
      if (this.hearts < 3) {
        this.hearts++;
        ui.setHearts(this.hearts);
        ui.toast('PACKAGE REPAIRED', '#7cf5d0');
        audio.play('heart');
      } else {
        this.stamps += 10;
        ui.setScore(this.stamps);
        ui.toast('PERFECT CONDITION +10', '#ffe27a');
      }
    }
  }

  checkBarks(ui) {
    const barks = this.G.story.act1Barks;
    while (this.barkIdx < barks.length && this.time >= barks[this.barkIdx][0]) {
      const [, who, text] = barks[this.barkIdx];
      ui.bark(who, text, 3.6);
      this.barkIdx++;
    }
  }

  updateCamera(dt) {
    const cam = this.camera;
    const v = this.van.position;
    const portrait = this.h > this.w;
    const targetX = v.x * (portrait ? 0.75 : 0.45);
    cam.position.x = damp(cam.position.x, targetX, 4, dt);
    cam.position.y = damp(cam.position.y, portrait ? 6.1 : 4.8, 3, dt);
    cam.position.z = portrait ? 13.8 : 9.6;
    cam.lookAt(v.x * (portrait ? 0.85 : 0.5), 1.25, -15);
    const baseFov = portrait ? 82 : 66;
    cam.fov = damp(cam.fov, baseFov + this.speed * 0.1, 2, dt);
    cam.updateProjectionMatrix();
    this.shake.applyObject(cam);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const portrait = h > w;
    const visHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * (this.camera.aspect) * (portrait ? 14.5 : 10.6);
    this.boundsX = clamp(visHalf * 0.78, 2.6, 6.2);
  }

  dispose() {
    this.disposed = true;
    this.G.ui.clearBarks();
    this.G.ui.setObjective(null);
    this.G.ui.hideBoss();
    const scene = this.scene;
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((mm) => { if (!(mm.userData && mm.userData.cached)) mm.dispose(); });
      }
    });
  }
}
