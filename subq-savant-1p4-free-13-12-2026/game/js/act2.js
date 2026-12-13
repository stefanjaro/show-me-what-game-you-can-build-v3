import * as THREE from 'three';
import { clamp, damp, rand, randInt, pick, TAU, canvasTexture, glowSprite } from './util.js';
import { mat, makeBlobShadow, makeBarb, animateBarb, makeClerk, makeSign } from './models.js';
import { ParticleField, Shake, makeSky, ComicPops } from './fx.js';

const m = (geo, material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, material);
  o.position.set(x, y, z);
  return o;
};

function coneSector(radius, angle) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.absarc(0, 0, radius, -angle / 2, angle / 2, false);
  shape.lineTo(0, 0);
  const geo = new THREE.ShapeGeometry(shape, 20);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function segIntersectsBox(ax, az, bx, bz, cx, cz, hx, hz) {
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dz, dz];
  const q = [ax - (cx - hx), (cx + hx) - ax, az - (cz - hz), (cz + hz) - az];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-8) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      if (t0 > t1) return false;
    }
  }
  return true;
}

export class Act2 {
  constructor(G) {
    this.G = G;
    this.onComplete = G.onComplete;
    this.onFail = G.onFail;
    this.disposed = false;
  }

  start() {
    const { ui, audio } = this.G;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x2a1b3f, 0.014);
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
    this.time = 0;
    this.hearts = 3;
    this.forms = 0;
    this.caughtTimer = 0;
    this.invuln = 0;
    this.idleBarkTimer = 8;
    this.chuteSeq = 0;
    this.done = false;
    this.alertMax = 0;

    this.particles = new ParticleField(this.scene, 300);
    this.shake = new Shake();
    this.pops = new ComicPops(this.scene);

    this.buildLevel();
    const barb = makeBarb();
    barb.parts.pkg.visible = true;
    barb.group.position.set(0, 0, 14);
    this.scene.add(barb.group);
    this.player = barb;
    this.playerPos = new THREE.Vector2(0, 14);
    this.playerVel = new THREE.Vector2();
    this.facing = Math.PI;

    this.G.director.setScene(this.scene, this.camera);
    this.resize(window.innerWidth, window.innerHeight);
    const portrait0 = window.innerHeight > window.innerWidth;
    this.camera.position.set(0, portrait0 ? 30 : 24, 14 + (portrait0 ? 24 : 17));
    this.camera.lookAt(0, 0.6, 11.5);

    ui.showHUD(true);
    ui.showScore(false);
    ui.setCombo('');
    ui.setHearts(3);
    ui.hideBoss();
    ui.setBoss(0, 'SUSPICION');
    ui.setObjective('FIND 3 FORMS (0/3)');
    audio.setMusic('depot');
    ui.bark('GARY', this.G.story.act2Start[0].text, 4.5);
    ui.controlsHint('MOVE: WASD / ARROWS / DRAG  ·  STAY OUT OF THE FLASHLIGHTS', 6000);
  }

  buildLevel() {
    const scene = this.scene;
    scene.add(new THREE.HemisphereLight(0xffe6d1, 0x4a3060, 1.7));
    const dir = new THREE.DirectionalLight(0xfff0dc, 1.8);
    dir.position.set(8, 20, 6);
    scene.add(dir);
    const warm = new THREE.PointLight(0xffb066, 40, 50, 1.7);
    warm.position.set(0, 8, 0);
    scene.add(warm);

    const floorTex = canvasTexture(256, 256, (c, w, h) => {
      c.fillStyle = '#8fd8c7';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7cc9b7';
      c.fillRect(0, 0, w / 2, h / 2);
      c.fillRect(w / 2, h / 2, w / 2, h / 2);
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      c.lineWidth = 2;
      c.strokeRect(0, 0, w / 2, h / 2);
      c.strokeRect(w / 2, h / 2, w / 2, h / 2);
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(10, 8);
    const floor = m(new THREE.PlaneGeometry(46, 38), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const wallM = mat(0xffb8c9);
    const wallDark = mat(0xe89bb0);
    const wallGeoX = new THREE.BoxGeometry(46, 3.2, 1);
    const wallGeoZ = new THREE.BoxGeometry(1, 3.2, 38);
    scene.add(m(wallGeoX, wallM, 0, 1.6, -18.5));
    scene.add(m(wallGeoX, wallM, 0, 1.6, 18.5));
    scene.add(m(wallGeoZ, wallDark, -22.5, 1.6, 0));
    scene.add(m(wallGeoZ, wallDark, 22.5, 1.6, 0));

    const baseboardM = mat(0x6b4a7a);
    scene.add(m(new THREE.BoxGeometry(46, 0.2, 0.2), baseboardM, 0, 0.1, -18));
    scene.add(m(new THREE.BoxGeometry(46, 0.2, 0.2), baseboardM, 0, 0.1, 18));

    this.shelves = [];
    const cargoColors = [0xffd38f, 0xb9a0ff, 0xff9fb8, 0x8fd8c7, 0xffe27a, 0xd9a066];
    const shelfLayout = [
      [-14, 8, 7], [-7, 8, 5], [1, 8, 6], [10, 8, 7],
      [-17, 2, 5], [-8, 2, 7], [3, 2, 5], [13, 2, 6],
      [-12, -4, 6], [-2, -4, 6], [8, -4, 5], [17, -4, 5],
      [-16, -10, 5], [-7, -10, 6], [4, -10, 5], [12, -10, 6],
    ];
    for (const [x, z, len] of shelfLayout) {
      this.addShelf(x, z, len, pick(cargoColors));
    }

    this.obstacleBoxes = this.shelves.map((s) => ({ x: s.x, z: s.z, hx: s.hx, hz: s.hz }));

    this.buildChute();
    this.buildForms();
    this.buildProps();
    this.buildClerks();

    const shadow = makeBlobShadow(2.4, 0.45);
    this.playerShadow = shadow;
    scene.add(shadow);
  }

  addShelf(x, z, len, color) {
    const g = new THREE.Group();
    const hx = 1.1;
    const hz = len / 2;
    const woodM = mat(0x8a5a3b);
    const top = m(new THREE.BoxGeometry(hx * 2, 0.25, len), woodM, 0, 1.15, 0);
    g.add(top);
    for (const dz of [-hz + 0.4, hz - 0.4]) {
      for (const dx of [-hx + 0.25, hx - 0.25]) {
        g.add(m(new THREE.BoxGeometry(0.2, 1.15, 0.2), woodM, dx, 0.575, dz));
      }
    }
    let stacked = 0;
    const boxM = mat(color);
    const tapeM = mat(0xfff1dd);
    for (let i = 0; i < 3; i++) {
      const w = rand(1.3, 1.9);
      const hgt = rand(0.5, 0.9);
      const d = rand(1.2, len - 0.8);
      if (stacked + hgt > 1.1) break;
      const box = m(new THREE.BoxGeometry(w, hgt, d), boxM, rand(-0.2, 0.2), 1.28 + stacked + hgt / 2, rand(-hz + 1, hz - 1));
      g.add(box);
      const tape = m(new THREE.BoxGeometry(w * 0.2, hgt + 0.02, d + 0.02), tapeM, box.position.x, box.position.y, box.position.z);
      g.add(tape);
      stacked += hgt;
    }
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.shelves.push({ x, z, hx, hz, group: g });
  }

  buildChute() {
    const g = new THREE.Group();
    const ring = m(new THREE.TorusGeometry(1.5, 0.25, 8, 18), mat(0x7cf5d0, { emissive: 0x7cf5d0, emissiveIntensity: 0.8 }), 0, 0.25, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const funnel = m(new THREE.CylinderGeometry(1.5, 2.2, 0.8, 16, 1, true), mat(0x3a2a63, { side: THREE.DoubleSide }), 0, 0.2, 0);
    g.add(funnel);
    const hole = m(new THREE.CircleGeometry(1.45, 16), new THREE.MeshBasicMaterial({ color: 0x120a20 }), 0, 0.26, 0);
    hole.rotation.x = -Math.PI / 2;
    g.add(hole);
    const glow = glowSprite('#7cf5d0', 5, 0.5);
    glow.position.y = 0.6;
    g.add(glow);
    const sign = makeSign('OUTGOING', { bg: '#1d3b34', color: '#7cf5d0' });
    sign.position.set(0, 2.6, 0.6);
    g.add(sign);
    g.position.set(0, 0, -15.5);
    this.scene.add(g);
    this.chute = g;
    this.chuteGlow = glow;
  }

  buildForms() {
    this.formItems = [];
    const spots = [[-18.5, -14.5], [18.5, 10.5], [-1, -7.5]];
    const paperM = mat(0xfff6e8, { emissive: 0xffe27a, emissiveIntensity: 0.35 });
    for (const [x, z] of spots) {
      const g = new THREE.Group();
      const paper = m(new THREE.BoxGeometry(0.7, 0.06, 0.95), paperM, 0, 0, 0);
      paper.rotation.y = rand(0, TAU);
      g.add(paper);
      const paper2 = paper.clone();
      paper2.position.y = 0.07;
      paper2.rotation.y += rand(-0.6, 0.6);
      g.add(paper2);
      const glow = glowSprite('#ffe27a', 2.6, 0.6);
      glow.position.y = 0.4;
      g.add(glow);
      g.position.set(x, 1.0, z);
      this.scene.add(g);
      this.formItems.push({ group: g, x, z, taken: false, t: rand(0, 4) });
    }
  }

  buildProps() {
    const scene = this.scene;
    const deskM = mat(0x8a5a3b);
    const screenM = mat(0x2a2440);
    for (const [x, z, rot] of [[-19, 5, 0.4], [7, 13, -0.3], [19, -9, Math.PI], [-4, -15.5, 0]]) {
      const desk = new THREE.Group();
      desk.add(m(new THREE.BoxGeometry(2.2, 0.15, 1.1), deskM, 0, 0.9, 0));
      desk.add(m(new THREE.BoxGeometry(0.15, 0.9, 0.9), deskM, -0.9, 0.45, 0));
      desk.add(m(new THREE.BoxGeometry(0.15, 0.9, 0.9), deskM, 0.9, 0.45, 0));
      const monitor = m(new THREE.BoxGeometry(0.9, 0.6, 0.08), screenM, 0, 1.3, 0);
      desk.add(monitor);
      const scr = m(new THREE.PlaneGeometry(0.78, 0.48), new THREE.MeshBasicMaterial({ color: 0x7cf5d0 }), 0, 1.3, 0.05);
      desk.add(scr);
      desk.position.set(x, 0, z);
      desk.rotation.y = rot;
      scene.add(desk);
    }

    const signs = [
      ['SORTING', -10, -18.35, 0, '#241a3d', '#ffe27a'],
      ['BREAK ROOM', 12, 18.35, Math.PI, '#241a3d', '#ff9fb8'],
      ['HR', -22.35, -6, Math.PI / 2, '#241a3d', '#b9a0ff'],
      ['NO RUNNING', 22.35, 6, -Math.PI / 2, '#241a3d', '#7cf5d0'],
    ];
    for (const [text, x, z, rotY, bg, color] of signs) {
      const s = makeSign(text, { bg, color });
      s.position.set(x, 2.3, z);
      s.rotation.y = rotY;
      scene.add(s);
    }

    const conveyor = m(
      new THREE.BoxGeometry(12, 0.5, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x4a3a5e, roughness: 0.7 }),
      8, 0.25, 15.5,
    );
    this.scene.add(conveyor);
    const beltM = mat(0x2a2440);
    for (let i = 0; i < 6; i++) {
      const parcel = m(new THREE.BoxGeometry(0.7, 0.5, 0.7), mat(pick([0xffd38f, 0xff9fb8, 0xb9a0ff])), 3 + i * 1.8, 0.75, 15.5);
      this.scene.add(parcel);
      const tape = m(new THREE.BoxGeometry(0.72, 0.52, 0.15), mat(0xfff1dd), parcel.position.x, 0.75, 15.5);
      this.scene.add(tape);
      void beltM;
    }

    const coffee = new THREE.Group();
    coffee.add(m(new THREE.BoxGeometry(1.2, 1.6, 0.9), mat(0x6b4a7a), 0, 0.8, 0));
    coffee.add(m(new THREE.BoxGeometry(0.5, 0.4, 0.3), mat(0x2a2440), 0, 1.0, 0.5));
    coffee.add(m(new THREE.CylinderGeometry(0.12, 0.1, 0.25, 8), mat(0xfff1dd), 0, 0.75, 0.55));
    const coffeeSign = makeSign('FREE COFFEE', { bg: '#3a2a63', color: '#ffb066' });
    coffeeSign.position.set(0, 1.8, 0.4);
    coffee.add(coffeeSign);
    coffee.position.set(-20, 0, 12);
    this.scene.add(coffee);
    this.coffeeSpot = new THREE.Vector2(-20, 12);
    this.coffeeTaken = false;
    this.coffeeGroup = coffee;

    for (let i = 0; i < 5; i++) {
      const pile = new THREE.Group();
      const n = randInt(2, 5);
      for (let j = 0; j < n; j++) {
        const b = m(
          new THREE.BoxGeometry(rand(0.6, 1.1), rand(0.3, 0.6), rand(0.6, 1.1)),
          mat(pick([0xffd38f, 0xd9a066, 0xfff1dd])),
          rand(-0.5, 0.5), 0.2 + j * 0.35, rand(-0.5, 0.5),
        );
        pile.add(b);
      }
      pile.position.set(rand(-20, 20), 0, rand(-14, 16));
      if (Math.abs(pile.position.x) < 4 && Math.abs(pile.position.z) < 4) pile.position.x += 8;
      this.scene.add(pile);
    }

    for (const [x, z] of [[-10, 5], [6, 10], [15, -7], [-15, -6], [0, 0]]) {
      const light = new THREE.Group();
      const fixture = m(new THREE.BoxGeometry(3, 0.15, 0.5), mat(0xfff6e8, { emissive: 0xfff1dd, emissiveIntensity: 1.2 }), 0, 4.2, 0);
      light.add(fixture);
      const glow = glowSprite('#ffe9a8', 5, 0.35);
      glow.position.y = 4.0;
      light.add(glow);
      light.position.set(x, 0, z);
      this.scene.add(light);
    }
  }

  buildClerks() {
    this.clerks = [];
    const paths = [
      { pts: [[-10.5, 12], [-10.5, -14]], color: 0xc9b8ff },
      { pts: [[6.5, 10], [6.5, -14]], color: 0xffb8c9 },
      { pts: [[-16, 16.2], [16, 16.2]], color: 0x9be8d8 },
      { pts: [[10, -16.2], [-10, -16.2]], color: 0xffe27a },
      { pts: [[19.5, -12], [19.5, 10]], color: 0xd0b8ff },
    ];
    for (const p of paths) {
      const clerk = makeClerk(p.color);
      const start = p.pts[0];
      clerk.group.position.set(start[0], 0, start[1]);
      this.scene.add(clerk.group);
      const coneGeo = coneSector(7.6, Math.PI / 3.2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffe27a, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.y = 0.04;
      clerk.group.add(cone);
      this.clerks.push({
        ...clerk,
        tentacles: clerk.parts.tentacles,
        pts: p.pts,
        target: 1,
        facing: 0,
        alert: 0,
        pause: 0,
        scanPhase: rand(0, TAU),
        cone,
        coneMat,
      });
    }
  }

  update(dt) {
    if (this.disposed) return;
    const { input, ui, audio } = this.G;
    this.time += dt;
    this.shake.update(dt);
    if (this.invuln > 0) this.invuln -= dt;

    if (this.chuteSeq > 0) {
      this.updateChute(dt, ui, audio);
    } else if (this.caughtTimer > 0) {
      this.caughtTimer -= dt;
      if (this.caughtTimer <= 0) {
        this.playerPos.set(0, 14);
        this.player.group.position.set(0, 0, 14);
        this.player.group.scale.setScalar(1);
      }
    } else {
      this.updatePlayer(dt, input);
      this.updateClerks(dt, ui, audio);
      this.updateForms(dt, ui, audio);
      this.updateCoffee(ui, audio);
      this.updateIdleBarks(dt, ui);
      this.checkChute(ui, audio);
    }

    animateBarb(this.player, this.time, this.playerVel.length() > 0.5 ? 1 : 0.25);
    this.playerShadow.position.set(this.playerPos.x, 0.02, this.playerPos.y);

    this.particles.update(dt);
    this.pops.update(dt);
    this.updateCamera(dt);
  }

  updatePlayer(dt, input) {
    const speed = 6.2;
    const mx = input.moveX;
    const mz = input.moveY;
    const len = Math.hypot(mx, mz);
    const nx = len > 1 ? mx / len : mx;
    const nz = len > 1 ? mz / len : mz;
    this.playerVel.x = damp(this.playerVel.x, nx * speed, 14, dt);
    this.playerVel.y = damp(this.playerVel.y, nz * speed, 14, dt);

    let px = this.playerPos.x + this.playerVel.x * dt;
    let pz = this.playerPos.y + this.playerVel.y * dt;
    px = clamp(px, -21.6, 21.6);
    pz = clamp(pz, -17.6, 17.6);
    for (const o of this.obstacleBoxes) {
      const hx = o.hx + 0.35;
      const hz = o.hz + 0.35;
      if (px > o.x - hx && px < o.x + hx && pz > o.z - hz && pz < o.z + hz) {
        const dxL = px - (o.x - hx);
        const dxR = (o.x + hx) - px;
        const dzL = pz - (o.z - hz);
        const dzR = (o.z + hz) - pz;
        const min = Math.min(dxL, dxR, dzL, dzR);
        if (min === dxL) px = o.x - hx;
        else if (min === dxR) px = o.x + hx;
        else if (min === dzL) pz = o.z - hz;
        else pz = o.z + hz;
      }
    }
    this.playerPos.set(px, pz);
    this.player.group.position.x = px;
    this.player.group.position.z = pz;

    if (Math.hypot(nx, nz) > 0.15) {
      const target = Math.atan2(this.playerVel.x, this.playerVel.y);
      let diff = target - this.facing;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      this.facing += diff * Math.min(1, dt * 12);
    }
    this.player.group.rotation.y = this.facing;
  }

  updateClerks(dt, ui, audio) {
    let maxAlert = 0;
    for (const c of this.clerks) {
      const pos = c.group.position;
      if (c.pause > 0) {
        c.pause -= dt;
        c.scanPhase += dt * 2;
        c.facing += Math.sin(c.scanPhase) * dt * 1.4;
      } else {
        const tgt = c.pts[c.target];
        const dx = tgt[0] - pos.x;
        const dz = tgt[1] - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          c.target = (c.target + 1) % c.pts.length;
          c.pause = rand(1.2, 2.6);
          c.scanPhase = rand(0, TAU);
        } else {
          const sp = 2.1;
          pos.x += (dx / d) * sp * dt;
          pos.z += (dz / d) * sp * dt;
          const targetFacing = Math.atan2(dx, dz);
          let diff = targetFacing - c.facing;
          while (diff > Math.PI) diff -= TAU;
          while (diff < -Math.PI) diff += TAU;
          c.facing += diff * Math.min(1, dt * 5);
        }
      }
      c.group.rotation.y = c.facing;
      c.group.position.y = Math.sin(this.time * 2 + c.scanPhase) * 0.08;
      c.tentacles.forEach((t, i) => {
        t.rotation.z = Math.sin(this.time * 3 + i) * 0.2;
      });

      const pdx = this.playerPos.x - pos.x;
      const pdz = this.playerPos.y - pos.z;
      const pd = Math.hypot(pdx, pdz);
      let seen = false;
      if (pd < 7.6 && this.invuln <= 0 && this.caughtTimer <= 0) {
        const ang = Math.atan2(pdx, pdz);
        let diff = ang - c.facing;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        if (Math.abs(diff) < Math.PI / 3.2) {
          let blocked = false;
          for (const o of this.obstacleBoxes) {
            if (segIntersectsBox(pos.x, pos.z, this.playerPos.x, this.playerPos.y, o.x, o.z, o.hx, o.hz)) {
              blocked = true;
              break;
            }
          }
          seen = !blocked;
        }
      }
      if (seen) {
        c.alert = Math.min(1, c.alert + dt / 1.6);
        const target = Math.atan2(pdx, pdz);
        let diff = target - c.facing;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        c.facing += diff * dt * 1.2;
        if (!c.spottedBark && c.alert > 0.15) {
          c.spottedBark = true;
          ui.bark('CLERK', pick(this.G.story.act2Spotted).text, 2.6);
          audio.play('alert');
        }
      } else {
        c.alert = Math.max(0, c.alert - dt * 1.0);
        if (c.alert <= 0) c.spottedBark = false;
      }
      maxAlert = Math.max(maxAlert, c.alert);
      c.coneMat.color.setHSL(0.14 - c.alert * 0.14, 1, 0.6);
      c.coneMat.opacity = 0.13 + c.alert * 0.22;

      if (c.alert >= 1) {
        this.caught(c, ui, audio);
        return;
      }
    }
    this.alertMax = maxAlert;
    ui.setBoss(maxAlert, 'SUSPICION');
  }

  caught(c, ui, audio) {
    const { story } = this.G;
    this.hearts--;
    this.invuln = 2.5;
    this.caughtTimer = 1.6;
    this.shake.add(0.7);
    ui.flash('red', 300);
    ui.setHearts(this.hearts);
    audio.play('caught');
    ui.bark('CLERK', pick(story.act2Caught).text, 3);
    this.particles.burst(new THREE.Vector3(this.playerPos.x, 1.2, this.playerPos.y), { count: 26, color: 0xff5f7a, speed: 5, spread: 0.5, life: 0.8, gravity: 2 });
    for (const cl of this.clerks) { cl.alert = 0; cl.spottedBark = false; }
    this.player.group.scale.setScalar(0.8);
    if (this.hearts <= 0) {
      this.done = true;
      audio.play('sad');
      this.onFail();
      return;
    }
    ui.bark('GARY', pick(story.act2Respawn).text, 3.4);
  }

  updateForms(dt, ui, audio) {
    for (const f of this.formItems) {
      if (f.taken) continue;
      f.t += dt;
      f.group.position.y = 1.0 + Math.sin(f.t * 2.5) * 0.15;
      f.group.rotation.y += 0.01;
      if (Math.hypot(f.x - this.playerPos.x, f.z - this.playerPos.y) < 1.5) {
        f.taken = true;
        this.scene.remove(f.group);
        this.forms++;
        this.G.stats.forms++;
        ui.setObjective(this.forms < 3 ? `FIND 3 FORMS (${this.forms}/3)` : 'REACH THE OUTGOING CHUTE');
        audio.play('form');
        const barkLine = this.G.story.act2Forms[this.forms - 1];
        if (barkLine) ui.bark('GARY', barkLine[2], 3.4);
        this.particles.burst(new THREE.Vector3(f.x, 1.2, f.z), { count: 18, color: 0xffe27a, speed: 4, spread: 0.3, life: 0.7 });
        if (this.forms === 3) {
          this.chuteGlow.material.opacity = 0.9;
          this.chuteGlow.scale.setScalar(8);
          ui.bark('GARY', this.G.story.act2AllForms[0].text, 4);
        }
      }
    }
  }

  updateCoffee(ui, audio) {
    if (this.coffeeTaken) return;
    if (Math.hypot(this.coffeeSpot.x - this.playerPos.x, this.coffeeSpot.y - this.playerPos.y) < 1.6) {
      this.coffeeTaken = true;
      if (this.hearts < 3) {
        this.hearts++;
        ui.setHearts(this.hearts);
        ui.toast('FREE COFFEE', '#ffb066');
        audio.play('heart');
      } else {
        ui.toast('FREE COFFEE (DECAF)', '#ffb066');
        audio.play('click');
      }
    }
  }

  updateIdleBarks(dt, ui) {
    this.idleBarkTimer -= dt;
    if (this.idleBarkTimer <= 0) {
      this.idleBarkTimer = rand(11, 16);
      ui.bark('CLERK', pick(this.G.story.act2Idle).text, 3.2);
    }
  }

  checkChute(ui, audio) {
    if (this.forms < 3) return;
    if (Math.hypot(this.playerPos.x, this.playerPos.y + 15.5) < 2.4) {
      this.chuteSeq = 0.001;
      audio.play('chute');
      ui.bark('GARY', "Delivery! Or as we call it in the business: Tuesday.", 2.8);
    }
  }

  updateChute(dt, ui, audio) {
    this.chuteSeq += dt;
    const k = Math.min(1, this.chuteSeq / 0.9);
    const p = this.playerPos;
    p.x = damp(p.x, 0, 6, dt);
    p.y = damp(p.y, -15.5, 6, dt);
    this.player.group.position.set(p.x, -k * 2.5, p.y);
    this.player.group.rotation.y += dt * 14;
    this.player.group.scale.setScalar(1 - k * 0.7);
    if (this.chuteSeq > 1.1 && !this.done) {
      this.done = true;
      audio.play('success');
      this.onComplete();
    }
  }

  updateCamera(dt) {
    const cam = this.camera;
    const portrait = this.h > this.w;
    const offY = portrait ? 30 : 24;
    const offZ = portrait ? 24 : 17;
    const px = this.playerPos.x;
    const pz = this.playerPos.y;
    cam.position.x = damp(cam.position.x, px, 5, dt);
    cam.position.y = damp(cam.position.y, offY, 4, dt);
    cam.position.z = damp(cam.position.z, pz + offZ, 5, dt);
    cam.lookAt(px, 0.6, pz - (portrait ? 4 : 2.5));
    this.shake.applyObject(cam);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.disposed = true;
    const { ui } = this.G;
    ui.clearBarks();
    ui.setObjective(null);
    ui.hideBoss();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((mm) => { if (!(mm.userData && mm.userData.cached)) mm.dispose(); });
      }
    });
  }
}
