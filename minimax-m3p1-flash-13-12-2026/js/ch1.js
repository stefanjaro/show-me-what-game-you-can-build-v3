import * as THREE from 'three';
import { STORY } from './story.js';
import { makeHumanoid, animateHumanoid, makeTutor, makeMacGuffin, makePortal, makeBlock, makeSkyDome, burst, textTexture } from './models.js';
import { clamp, damp, dampAngle, normAngle, lerp, TAU } from './util.js';

const HALF_W = 0.38, HEIGHT = 1.75;
const GRAVITY = 26, JUMP_V = 10.6, RUN = 7.0;

export class Ch1 {
  constructor(ctx) {
    this.ctx = ctx;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
    this.camera.userData.baseFov = 62;
    this.time = 0;
    this.done = false;
    this.platforms = [];
    this.hazards = [];
    this.macGuffins = [];
    this.movers = [];
    this.fallers = [];
    this.collected = 0;
    this.checkpoint = new THREE.Vector3(0, 0.1, 0);
    this.camYaw = 0;
    this.baseYaw = 0;
    this.userLook = 0;
    this.lastDrag = -99;
    this.dead = false;
    this.exitPlaced = false;
    this.signRead = ctx.save.flags.signRead;
    this.mgIndex = 0;
  }

  /* ------------------------------------------------------------------ */
  async enter() {
    const { ctx } = this;
    const scene = this.scene;
    ctx.engine.setLook('linear', 1.0);
    scene.background = new THREE.Color(0x9ad4ff);
    const skyDome = makeSkyDome(0x2f86e0, 0x8fcdff, 0xe8f6ff, 240);
    scene.add(skyDome);
    scene.fog = new THREE.Fog(0xcfeaff, 70, 210);

    const hemi = new THREE.HemisphereLight(0xdff0ff, 0x6a8a55, 1.7);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff6de, 2.7);
    sun.position.set(14, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
    sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0008;
    scene.add(sun);
    const bounce = new THREE.DirectionalLight(0xffc9f0, 0.85);
    bounce.position.set(-12, 4, -8);
    scene.add(bounce);
    // sky dome light
    const amb = new THREE.AmbientLight(0xbcd8ff, 0.5);
    scene.add(amb);

    this.buildLevel();
    this.buildClouds();

    // the sun (a friendly yellow disc, because the committee is fond of the sun)
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(9, 40),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.95, fog: false })
    );
    sunDisc.position.set(48, 34, -120);
    sunDisc.lookAt(0, 6, 0);
    scene.add(sunDisc);
    const sunGlow = new THREE.Mesh(
      new THREE.CircleGeometry(17, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.28, fog: false })
    );
    sunGlow.position.copy(sunDisc.position).add(new THREE.Vector3(0, 0, 0.4));
    sunGlow.lookAt(0, 6, 0);
    scene.add(sunGlow);

    // player
    this.brian = makeHumanoid({ jacket: 0x3a4a6b, pants: 0x2a3350 });
    scene.add(this.brian);
    this.pos = new THREE.Vector3(0, 0.05, 4);
    this.vel = new THREE.Vector3();
    this.grounded = false;
    this.standingOn = null;
    this.facing = Math.PI;

    // tutor
    this.tutor = makeTutor();
    this.tutor.position.set(0, 1.6, 1);
    scene.add(this.tutor);

    ctx.ui.showHud(true);
    ctx.ui.showTouch(true);
    ctx.ui.setChapterTag('CH.1 — THE TUTORIAL MEADOW');
    ctx.ui.setObjective('Collect 5 MACGUFFINS');
    ctx.ui.setStats([{ icon: '🟡', value: 'MACGUFFINS 0/5' }]);
    ctx.audio.playMusic('ch1');

    await new Promise((res) => ctx.ui.say(STORY.prologue, res));
    await new Promise((res) => ctx.ui.say(STORY.tutorIntro, res));
    this.done = true;
  }

  buildLevel() {
    const scene = this.scene;
    const grass = 0x74cf5f, dirt = 0x9b7350, stone = 0xc9c0d8;

    const add = (x, top, z, w, h, d, color = grass, type = 'static') => {
      const m = makeBlock(w, h, d, color === grass ? dirt : color);
      m.position.set(x, top - h / 2, z);
      scene.add(m);
      const p = {
        mesh: m, type, base: new THREE.Vector3(x, top, z),
        min: new THREE.Vector3(x - w / 2, top - h, z - d / 2),
        max: new THREE.Vector3(x + w / 2, top, z + d / 2),
        w, h, d, dx: 0, dy: 0, dz: 0, alive: true, timer: 0, trigger: 0,
      };
      this.platforms.push(p);
      // grass cap
      const cap = makeBlock(w + 0.08, 0.18, d + 0.08, 0x8ce06a);
      cap.position.set(x, top - 0.02, z);
      cap.receiveShadow = true;
      scene.add(cap);
      if (type === 'spin') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(w, d) * 0.34, 0.07, 8, 30),
          new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, top + 0.4, z);
        scene.add(ring);
        p.ring = ring;
      }
      return p;
    };

    const spikes = (x, top, z, w, d) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xd8dbe8, roughness: 0.3, metalness: 0.6 });
      const n = Math.max(1, Math.floor(w / 0.7));
      const m = Math.max(1, Math.floor(d / 0.7));
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
          const s = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.85, 5), mat);
          s.position.set(x - w / 2 + 0.35 + i * 0.7, top + 0.42, z - d / 2 + 0.35 + j * 0.7);
          s.rotation.y = Math.random() * Math.PI;
          s.castShadow = true;
          g.add(s);
        }
      }
      scene.add(g);
      this.hazards.push({ min: new THREE.Vector3(x - w / 2, top, z - d / 2), max: new THREE.Vector3(x + w / 2, top + 0.85, z + d / 2) });
    };

    // --- level layout ---
    add(0, 0, 0, 12, 1.2, 12, grass);               // start island
    add(0, 0.9, -9, 5, 1, 5, grass);                 // stepping stone
    add(0, 1.5, -14.5, 5, 1, 5, grass);             // island A
    const mover = add(0, 1.8, -20, 4, 0.8, 4, stone, 'mover');
    this.movers.push({ p: mover, range: 6, speed: 0.7, phase: 0 });
    add(-8, 2.1, -22.5, 6, 1, 6, grass);            // island B
    spikes(-9, 2.1, -23.5, 2.2, 2.2);               // hazard on island B
    add(-5.5, 2.2, -26.5, 4, 0.8, 4, stone);
    const spinner = add(0, 2.4, -30, 6, 0.8, 6, grass, 'spin');
    this.spinner = spinner;
    const f1 = add(0, 2.0, -36, 3, 0.6, 3, stone, 'fall');
    const f2 = add(0, 1.3, -40, 3, 0.6, 3, stone, 'fall');
    this.fallers.push(f1, f2);
    add(0, 0.5, -44, 6, 1, 6, grass);               // low island
    add(3, 1.3, -47.5, 3, 0.7, 3, stone);
    add(1.2, 2.1, -50.5, 3, 0.7, 3, stone);
    add(-1.5, 2.9, -53.5, 3, 0.7, 3, stone);
    add(-6, 3.6, -58, 8, 1.2, 8, grass);            // final island

    // macguffins
    const mg = (x, y, z) => {
      const m = makeMacGuffin();
      m.position.set(x, y, z);
      scene.add(m);
      this.macGuffins.push({ obj: m, taken: false, pos: new THREE.Vector3(x, y, z) });
    };
    mg(-3.5, 0, 3.5);        // 1: on the start island
    mg(0, 1.5, -14.5);      // 2: island A
    mg(0, 0.5, -44);         // 3: the low island
    mg(0, 2.4, -30);         // 4: the spinning island
    mg(-6, 3.6, -58);        // 5: final island

    // the sign
    const signGroup = new THREE.Group();
    const post = makeBlock(0.18, 1.5, 0.18, 0x8a6a45);
    post.position.y = 0.75;
    signGroup.add(post);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.1),
      new THREE.MeshStandardMaterial({ map: textTexture('DO NOT\nREAD THIS', { w: 512, h: 320, fg: '#3a2f1c', bg: '#e8e2c8', font: 'bold 62px "Bungee",sans-serif' }), roughness: 0.9, side: THREE.DoubleSide })
    );
    board.position.y = 1.6;
    signGroup.add(board);
    signGroup.position.set(3.6, 0, 1.5);
    signGroup.rotation.y = -0.5;
    scene.add(signGroup);
    this.sign = signGroup;

    // exit portal (hidden until all macguffins collected)
    this.portal = makePortal();
    this.portal.visible = false;
    scene.add(this.portal);
  }

  buildClouds() {
    const geo = new THREE.SphereGeometry(1, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, fog: true });
    for (let i = 0; i < 34; i++) {
      const c = new THREE.Group();
      const n = 3 + Math.floor(Math.random() * 3);
      for (let j = 0; j < n; j++) {
        const s = new THREE.Mesh(geo, mat);
        s.position.set(j * 2.4 - n, Math.random() * 0.6, (Math.random() - 0.5) * 2);
        s.scale.set(2 + Math.random(), 1.2 + Math.random() * 0.6, 1.6 + Math.random());
        c.add(s);
      }
      c.position.set((Math.random() - 0.5) * 150, 2 + Math.random() * 26, 10 - Math.random() * 120);
      this.scene.add(c);
    }
    // distant floating rocks
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xc4bbd6, roughness: 1 });
    for (let i = 0; i < 22; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + Math.random() * 1.6, 0), rockMat);
      r.position.set((Math.random() - 0.5) * 120, -12 + Math.random() * 30, 20 - Math.random() * 130);
      r.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(r);
    }
  }

  /* ------------------------------------------------------------------ */
  update(dt, t) {
    if (!this.done) return;
    this.time = t;
    const { input, ui, audio } = this.ctx;

    this.updatePlatforms(dt, t);
    this.updatePlayer(dt, t);
    this.updateCamera(dt);
    this.updatePickups(dt, t);
    this.updateTutor(dt, t);
    this.updateSign(dt);

    ui.setStats([{ icon: '🟡', value: `MACGUFFINS ${this.collected}/5` }]);
  }

  updatePlatforms(dt, t) {
    for (const p of this.platforms) {
      p.dx = p.dy = p.dz = 0;
      if (!p.alive) continue;
      if (p.type === 'mover') {
        const m = this.movers.find((x) => x.p === p);
        const t2 = t * m.speed * 1.4 + m.phase;
        const nx = m.p.base.x + Math.sin(t2) * m.range;
        const d = nx - p.mesh.position.x;
        p.mesh.position.x = nx;
        p.min.x = nx - p.w / 2; p.max.x = nx + p.w / 2;
        p.dx = d;
      } else if (p.type === 'spin') {
        if (p.ring) { p.ring.rotation.z += dt * 1.6; p.ring.position.y = p.max.y + 0.35 + Math.sin(t * 1.6) * 0.12; }
      } else if (p.type === 'fall') {
        if (p.trigger > 0) {
          p.trigger -= dt;
          p.mesh.position.x += Math.sin(t * 40) * 0.03;
          if (p.trigger <= 0) {
            p.alive = false;
            p.falling = true;
            p.fallVel = 0;
          }
        }
        if (p.falling) {
          p.fallVel = (p.fallVel || 0) + 22 * dt;
          p.mesh.position.y -= p.fallVel * dt;
          p.min.y -= p.fallVel * dt; p.max.y -= p.fallVel * dt;
          if (p.mesh.position.y < -40) { p.mesh.visible = false; }
        }
      }
    }
  }

  updatePlayer(dt, t) {
    const { input, audio, ui } = this.ctx;
    if (this.dead) return;

    // camera-relative movement
    const ax = input.axis();
    const yaw = this.camYaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let mx = fx * ax.y + rx * ax.x;
    let mz = fz * ax.y + rz * ax.x;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }

    const targetVx = mx * RUN, targetVz = mz * RUN;
    const accel = this.grounded ? 14 : 7;
    this.vel.x = damp(this.vel.x, targetVx, accel, dt);
    this.vel.z = damp(this.vel.z, targetVz, accel, dt);

    if (mag > 0.08) {
      this.facing = Math.atan2(mx, mz);
    }

    if (input.pressed('jump') && this.grounded) {
      this.vel.y = JUMP_V;
      this.grounded = false;
      audio.sfx('jump');
    }

    this.vel.y -= GRAVITY * dt;
    if (this.vel.y < -32) this.vel.y = -32;

    this.moveX(this.vel.x * dt);
    this.moveZ(this.vel.z * dt);
    this.moveY(this.vel.y * dt);

    // hazards
    for (const h of this.hazards) {
      if (this.pos.x + HALF_W > h.min.x && this.pos.x - HALF_W < h.max.x &&
        this.pos.y < h.max.y && this.pos.y + HEIGHT > h.min.y &&
        this.pos.z + HALF_W > h.min.z && this.pos.z - HALF_W < h.max.z) {
        this.die('SPIKES');
        return;
      }
    }

    if (this.pos.y < -16) { this.die('THE VOID'); return; }

    // model
    this.brian.position.copy(this.pos);
    this.brian.rotation.y = normAngle(dampAngle(this.brian.rotation.y, this.facing, 12, dt));
    const spd = Math.hypot(this.vel.x, this.vel.z);
    animateHumanoid(this.brian, dt, { speed: spd, t, jump: !this.grounded });
    this.brian.position.y += this.grounded ? Math.abs(Math.sin(t * 9)) * Math.min(0.06, spd * 0.01) : 0;

    // faller trigger
    for (const p of this.fallers) {
      if (this.standingOn === p && p.trigger <= 0 && !p.falling) {
        p.trigger = 0.55;
        this.ctx.audio.sfx('glitch');
      }
    }
  }

  _overlap(p) {
    return this.pos.x + HALF_W > p.min.x && this.pos.x - HALF_W < p.max.x &&
      this.pos.y + HEIGHT > p.min.y && this.pos.y < p.max.y &&
      this.pos.z + HALF_W > p.min.z && this.pos.z - HALF_W < p.max.z;
  }

  moveX(dx) {
    this.pos.x += dx;
    for (const p of this.platforms) {
      if (!p.alive || !this._overlap(p)) continue;
      if (dx > 0) this.pos.x = p.min.x - HALF_W - 0.001;
      else if (dx < 0) this.pos.x = p.max.x + HALF_W + 0.001;
      this.vel.x = 0;
    }
  }
  moveZ(dz) {
    this.pos.z += dz;
    for (const p of this.platforms) {
      if (!p.alive || !this._overlap(p)) continue;
      if (dz > 0) this.pos.z = p.min.z - HALF_W - 0.001;
      else if (dz < 0) this.pos.z = p.max.z + HALF_W + 0.001;
      this.vel.z = 0;
    }
  }
  moveY(dy) {
    this.pos.y += dy;
    const wasGrounded = this.grounded;
    this.grounded = false;
    this.standingOn = null;
    for (const p of this.platforms) {
      if (!p.alive || !this._overlap(p)) continue;
      if (dy <= 0 && this.pos.y < p.max.y && this.pos.y > p.max.y - 0.6) {
        this.pos.y = p.max.y;
        this.vel.y = 0;
        this.grounded = true;
        this.standingOn = p;
        // ride movers
        if (p.dx) this.pos.x += p.dx;
        if (p.dz) this.pos.z += p.dz;
        if (!wasGrounded) this.ctx.audio.sfx('land');
      } else if (dy > 0 && this.pos.y + HEIGHT > p.min.y && this.pos.y + HEIGHT < p.min.y + 0.5) {
        this.pos.y = p.min.y - HEIGHT;
        this.vel.y = 0;
      }
    }
  }

  die(reason) {
    if (this.dead) return;
    this.dead = true;
    this.ctx.audio.sfx('die');
    this.ctx.ui.flash(0.9, '#1a0030');
    this.ctx.ui.toast(`GAME OVER — ${reason}`);
    setTimeout(() => {
      this.pos.copy(this.checkpoint);
      this.vel.set(0, 0, 0);
      this.dead = false;
      this.ctx.ui.flash(0.5, '#ffffff');
    }, 850);
  }

  updateCamera(dt) {
    const { input } = this.ctx;
    // the camera keeps a steady heading; the player may drag to look around
    if (Math.abs(input.look.x) > 0.0001) {
      this.userLook = normAngle(this.userLook + input.look.x * 1.7);
    }
    const target = normAngle(this.baseYaw + this.userLook);
    this.camYaw = normAngle(dampAngle(this.camYaw, target, 5, dt));

    const ds = this.ctx.engine.camDistScale || 1;
    const dist = 8.4 * ds, height = 4.4 * (0.85 + ds * 0.15);
    const cx = this.pos.x + Math.sin(this.camYaw) * dist;
    const cz = this.pos.z + Math.cos(this.camYaw) * dist;
    this.camera.position.x = damp(this.camera.position.x, cx, 7, dt);
    this.camera.position.y = damp(this.camera.position.y, this.pos.y + height, 5, dt);
    this.camera.position.z = damp(this.camera.position.z, cz, 7, dt);
    this.camera.lookAt(this.pos.x, this.pos.y + 1.3, this.pos.z);
  }

  updatePickups(dt, t) {
    const { audio, ui } = this.ctx;
    for (const m of this.macGuffins) {
      if (m.taken) continue;
      m.obj.userData.box.rotation.y += dt * 1.7;
      m.obj.userData.box.rotation.x = Math.sin(t * 1.3) * 0.25;
      m.obj.userData.halo.rotation.z += dt * 2.2;
      m.obj.position.y = m.pos.y + Math.sin(t * 1.8 + m.pos.x) * 0.14;
      if (this.pos.distanceTo(m.obj.position.clone().setY(this.pos.y)) < 1.5 && Math.abs(this.pos.y - m.pos.y) < 2) {
        m.taken = true;
        m.obj.visible = false;
        this.collected++;
        audio.sfx('macguffin');
        ui.flash(0.25, '#ffe6a0');
        burst(this.scene, m.obj.position.clone(), 0xffc23d, 26, 6, 0.9);
        this.ctx.save.stats.macGuffins = this.collected;
        this.checkpoint.set(m.pos.x, m.pos.y + 0.2, m.pos.z);
        const line = STORY.macguffin[Math.min(this.mgIndex, STORY.macguffin.length - 1)];
        this.mgIndex++;
        ui.say([line]);
        if (this.collected >= 5) this.onAllCollected();
      }
    }
    // the exit
    if (this.portal.visible) {
      this.portal.userData.ring.rotation.z += dt * 1.4;
      this.portal.userData.inner.material.opacity = 0.55 + Math.sin(t * 3) * 0.2;
      const d = Math.hypot(this.pos.x - this.portal.position.x, this.pos.z - this.portal.position.z);
      if (d < 1.7) this.onExit();
    }
  }

  async onExit() {
    if (this.done === false) return;
    this.done = false;
    this.ctx.audio.stopMusic();
    this.ctx.audio.sfx('win');
    this.ctx.ui.flash(0.7, '#ffffff');
    await new Promise((res) => this.ctx.ui.say(STORY.ch1Outro, res));
    this.ctx.game.completeChapter(1);
  }

  async onAllCollected() {
    const { ui, audio } = this.ctx;
    audio.sfx('win');
    this.portal.visible = true;
    const p = new THREE.Vector3(this.pos.x - Math.sin(this.facing) * 5, this.pos.y, this.pos.z - Math.cos(this.facing) * 5);
    this.portal.position.copy(p);
    ui.setObjective('The EXIT has appeared. Walk into it.');
    ui.toast('THE EXIT APPEARS WHERE YOU ARE. EXITS ARE CHEAP.');
  }

  updateTutor(dt, t) {
    const target = new THREE.Vector3(
      this.pos.x - Math.sin(this.facing) * 3.2 + Math.cos(this.facing) * 2.4,
      this.pos.y + 1.8,
      this.pos.z - Math.cos(this.facing) * 3.2 - Math.sin(this.facing) * 2.4
    );
    this.tutor.position.lerp(target, 1 - Math.exp(-3 * dt));
    // the TUTOR mostly faces you, but keeps an eye on the camera
    const look = new THREE.Vector3().lerpVectors(this.pos, this.camera.position, 0.6);
    this.tutor.userData.body.lookAt(look.x, this.tutor.position.y, look.z);
    this.tutor.userData.ring.rotation.z += dt * 1.6;
    this.tutor.position.y += Math.sin(t * 2) * 0.004;
  }

  updateSign(dt) {
    const { input, ui, audio } = this.ctx;
    const d = this.pos.distanceTo(this.sign.position);
    const near = d < 2.6;
    this.sign.rotation.y = -0.5 + Math.sin(this.time * 1.2) * 0.06;
    if (near && !this.signRead && input.pressed('interact')) {
      this.signRead = true;
      this.ctx.save.flags.signRead = true;
      audio.sfx('confirm');
      ui.say(STORY.signSecret);
    }
    if (near && !this.signRead) ui.setObjective('There is a SIGN. It says not to read it. (E)');
  }

  exit() {
    this.ctx.audio.stopMusic();
    this.ctx.ui.hideBoss();
    this.ctx.ui.setCombo(0);
  }
}
