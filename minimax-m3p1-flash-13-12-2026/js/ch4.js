import * as THREE from 'three';
import { STORY } from './story.js';
import { makeHumanoid, animateHumanoid, makeBlock, makeEnemy, makeTutor, makeSkyDome, burst, textTexture } from './models.js';
import { clamp, damp, dampAngle, normAngle, rand, pick } from './util.js';

const GROUND_Y = 0;
const BLOCK = { w: 2.0, h: 0.6, d: 2.0 };
const PLACE_DIST = 2.0;
const GRAVITY = 24, JUMP_V = 8.2, RUN = 6.6;

export class Ch4 {
  constructor(ctx) {
    this.ctx = ctx;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
    this.camera.userData.baseFov = 60;
    this.time = 0;
    this.phase = 'idle';
    this.blocks = [];
    this.cageSlots = [];
    this.cageFilled = 0;
    this.inventory = 24;
    this.placed = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.dead = false;
    this.facing = Math.PI;
    this.camYaw = 0;
    this.baseYaw = 0;
    this.userLook = 0;
    this.lastDrag = -99;
    this.shockwaves = [];
    this.orbs = [];
    this.ghost = null;
    this.bossTalk = 0;
    this.bossState = 'idle';
    this.shake = 0;
  }

  async enter() {
    const { ctx } = this;
    const scene = this.scene;
    ctx.engine.setLook('linear', 1.05);
    scene.background = new THREE.Color(0x171722);
    scene.add(makeSkyDome(0x14141f, 0x2c2c44, 0x3a3a56, 200));
    scene.fog = new THREE.Fog(0x171722, 40, 110);

    scene.add(new THREE.HemisphereLight(0xc3ccff, 0x2a2a38, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(8, 18, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -30; key.shadow.camera.right = 30;
    key.shadow.camera.top = 30; key.shadow.camera.bottom = -30;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc23d, 1.2);
    rim.position.set(-6, 6, -14);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0x6a6a8a, 0.75));

    this.buildLevel();

    this.brian = makeHumanoid({ jacket: 0x3a4a6b });
    scene.add(this.brian);
    this.pos = new THREE.Vector3(0, 0.02, 6);
    this.vel = new THREE.Vector3();
    this.grounded = false;

    ctx.ui.showHud(true);
    ctx.ui.showTouch(true);
    ctx.ui.setChapterTag('CH.4 — THE EDIT');
    ctx.ui.setObjective('Bridge the gap · Cage PROTAGONIST');
    ctx.audio.playMusic('ch4');

    await new Promise((res) => ctx.ui.say(STORY.ch4Intro, res));
    this.phase = 'play';
  }

  buildLevel() {
    const scene = this.scene;
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b3b4c, roughness: 0.9 });
    const gridMat = new THREE.MeshBasicMaterial({ color: 0x33333f, transparent: true, opacity: 0.55 });

    // build area (player start)
    const area = makeBlock(16, 1, 14, 0x4a4a60, { roughness: 0.95 });
    area.position.set(0, -0.5, 5);
    area.receiveShadow = true;
    scene.add(area);
    this.area = { min: new THREE.Vector3(-8, -1, -2), max: new THREE.Vector3(8, 0, 12) };

    // chasm
    const chasm = makeBlock(18, 1, 12, 0x20202c);
    chasm.position.set(0, -6.5, -8);
    scene.add(chasm);

    // boss platform
    const plat = makeBlock(16, 1, 14, 0x4a4a60, { roughness: 0.95 });
    plat.position.set(0, -0.5, -18);
    plat.receiveShadow = true;
    scene.add(plat);
    this.plat = { min: new THREE.Vector3(-8, -1, -25), max: new THREE.Vector3(8, 0, -11) };

    // grid lines for the editor vibe
    const grid = new THREE.GridHelper(60, 60, 0x6a6a90, 0x3a3a4c);
    grid.position.y = -5.9;
    scene.add(grid);

    // ghostly placeholder cubes that mark the intended path
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Mesh(
        new THREE.BoxGeometry(BLOCK.w - 0.1, BLOCK.h - 0.1, BLOCK.d - 0.1),
        new THREE.MeshBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.22 })
      );
      g.position.set(0, GROUND_Y + BLOCK.h / 2 - 0.05, -1 - i * 2.0);
      scene.add(g);
    }

    // the boss
    this.boss = makeHumanoid({ jacket: 0xffc23d, skin: '#ffe3a8', hair: '#c98a1e', pants: 0x8a5f14, mouth: 'smile' });
    this.boss.scale.setScalar(1.35);
    this.boss.position.set(0, 0, -18);
    scene.add(this.boss);
    const aura = new THREE.PointLight(0xffc23d, 4.5, 30);
    aura.position.set(0, 2.4, -18);
    scene.add(aura);
    this.bossAura = aura;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textTexture('PROTAGONIST', { w: 512, h: 128, fg: '#ffc23d', font: 'bold 62px "Bungee",sans-serif', glow: 'rgba(255,160,20,.9)' }),
      transparent: true, depthTest: false,
    }));
    label.scale.set(5.2, 1.3, 1);
    label.position.set(0, 4.2, -18);
    scene.add(label);

    // cage slots
    const bx = 0, bz = -18;
    const offs = [[-2.4, 0], [2.4, 0], [0, -2.4], [0, 2.4]];
    for (const [ox, oz] of offs) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(BLOCK.w - 0.1, BLOCK.h - 0.1, BLOCK.d - 0.1),
        new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.32 })
      );
      slot.position.set(bx + ox, GROUND_Y + BLOCK.h / 2, bz + oz);
      scene.add(slot);
      this.cageSlots.push({ x: bx + ox, z: bz + oz, filled: false, mesh: slot });
    }

    // the level that was never built: ghostly blocks floating in the void
    for (let i = 0; i < 26; i++) {
      const g = new THREE.Mesh(
        new THREE.BoxGeometry(2 + Math.random() * 3, 2 + Math.random() * 3, 2 + Math.random() * 3),
        new THREE.MeshBasicMaterial({ color: 0x4a4a6a, transparent: true, opacity: 0.16, wireframe: true })
      );
      g.position.set((Math.random() - 0.5) * 70, -6 + Math.random() * 22, -10 - Math.random() * 60);
      g.rotation.set(Math.random(), Math.random(), Math.random());
      scene.add(g);
    }

    // work lights over the editor space
    const workLight = new THREE.PointLight(0xbfd0ff, 2.6, 40);
    workLight.position.set(0, 9, -18);
    scene.add(workLight);
    const workLight2 = new THREE.PointLight(0x7f8fff, 1.6, 34);
    workLight2.position.set(0, 7, -6);
    scene.add(workLight2);
    const workLight3 = new THREE.PointLight(0xbfd0ff, 1.8, 30);
    workLight3.position.set(0, 6, 6);
    scene.add(workLight3);

    // glowing chasm lips
    for (const z of [-2.2, -10.8]) {
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(17, 0.08, 0.25),
        new THREE.MeshBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.75 })
      );
      lip.position.set(0, 0.05, z);
      scene.add(lip);
    }

    // ghost preview
    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d),
      new THREE.MeshBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.42 })
    );
    this.ghost.visible = false;
    scene.add(this.ghost);
  }

  /* ------------------------------ update ------------------------------ */
  update(dt, t) {
    this.time = t;
    if (this.phase !== 'play') return;
    const { input, ui, audio } = this.ctx;

    this.updatePlayer(dt, t);
    this.updateCamera(dt);
    this.updateBoss(dt, t);
    this.updateOrbs(dt);
    this.updateShockwaves(dt);
    this.updateGhost();
    this.updateHud();

    if (input.pressed('retry')) this.ctx.game.retryChapter();
  }

  updatePlayer(dt, t) {
    const { input, audio, ui } = this.ctx;
    if (this.dead) return;

    const ax = input.axis();
    const yaw = this.camYaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let mx = fx * ax.y + rx * ax.x;
    let mz = fz * ax.y + rz * ax.x;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }

    this.vel.x = damp(this.vel.x, mx * RUN, 15, dt);
    this.vel.z = damp(this.vel.z, mz * RUN, 15, dt);
    if (mag > 0.1) {
      this.facing = Math.atan2(mx, mz);
    }

    if (input.pressed('jump') && this.grounded) {
      this.vel.y = JUMP_V;
      this.grounded = false;
      audio.sfx('jump');
    }
    this.vel.y -= GRAVITY * dt;
    if (this.vel.y < -30) this.vel.y = -30;

    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('z', this.vel.z * dt);
    this.moveAxis('y', this.vel.y * dt);

    if (this.pos.y < -14) { this.respawn(); return; }

    // place a block
    if (input.pressed('interact') || input.pressed('action')) {
      this.placeBlock();
    }

    this.brian.position.copy(this.pos);
    this.brian.rotation.y = normAngle(dampAngle(this.brian.rotation.y, this.facing, 13, dt));
    animateHumanoid(this.brian, dt, {
      speed: Math.hypot(this.vel.x, this.vel.z) / RUN, t,
      jump: !this.grounded,
    });
  }

  solids() {
    return [this.area, this.plat, ...this.blocks];
  }

  _overlap(b) {
    const hw = 0.42, h = 1.75;
    return this.pos.x + hw > b.min.x && this.pos.x - hw < b.max.x &&
      this.pos.y + h > b.min.y && this.pos.y < b.max.y &&
      this.pos.z + hw > b.min.z && this.pos.z - hw < b.max.z;
  }

  moveAxis(axis, d) {
    if (axis === 'x') this.pos.x += d;
    if (axis === 'z') this.pos.z += d;
    if (axis === 'y') {
      this.pos.y += d;
      const wasGrounded = this.grounded;
      this.grounded = false;
      for (const b of this.solids()) {
        if (!this._overlap(b)) continue;
        if (d <= 0 && this.pos.y < b.max.y && this.pos.y > b.max.y - 0.8) {
          this.pos.y = b.max.y; this.vel.y = 0; this.grounded = true;
          if (!wasGrounded) this.ctx.audio.sfx('land');
        } else if (d > 0 && this.pos.y + 1.75 > b.min.y && this.pos.y + 1.75 < b.min.y + 0.5) {
          this.pos.y = b.min.y - 1.75; this.vel.y = 0;
        }
      }
      return;
    }
    for (const b of this.solids()) {
      if (!this._overlap(b)) continue;
      if (axis === 'x') {
        if (d > 0) this.pos.x = b.min.x - 0.42 - 0.001;
        else if (d < 0) this.pos.x = b.max.x + 0.42 + 0.001;
        this.vel.x = 0;
      } else {
        if (d > 0) this.pos.z = b.min.z - 0.42 - 0.001;
        else if (d < 0) this.pos.z = b.max.z + 0.42 + 0.001;
        this.vel.z = 0;
      }
    }
  }

  updateGhost() {
    const { input } = this.ctx;
    const gx = Math.round((this.pos.x + Math.sin(this.facing) * PLACE_DIST) / 0.5) * 0.5;
    const gz = Math.round((this.pos.z + Math.cos(this.facing) * PLACE_DIST) / 0.5) * 0.5;
    // rest on top of whatever is under
    let gy = GROUND_Y;
    for (const b of this.solids()) {
      if (gx + BLOCK.w / 2 > b.min.x && gx - BLOCK.w / 2 < b.max.x &&
        gz + BLOCK.d / 2 > b.min.z && gz - BLOCK.d / 2 < b.max.z &&
        b.max.y <= this.pos.y + 0.35 && b.max.y > gy) {
        gy = b.max.y;
      }
    }
    this.ghostPos = new THREE.Vector3(gx, gy + BLOCK.h / 2, gz);
    const slot = this.cageSlots.find((s) => !s.filled && Math.abs(s.x - gx) < 0.6 && Math.abs(s.z - gz) < 0.6);
    const valid = this.inventory > 0 && !this.blockAt(gx, gz, gy) && !this.inBoss(gx, gz);
    this.ghost.visible = true;
    this.ghost.position.copy(this.ghostPos);
    this.ghost.material.color.setHex(slot ? 0xffc23d : valid ? 0x3ef2ff : 0xff4d6d);
    this.ghost.material.opacity = slot ? 0.5 : valid ? 0.32 : 0.12;
    this.ghostSlot = slot;
    this.ghostValid = valid;
  }

  blockAt(x, z, y) {
    for (const b of this.blocks) {
      if (Math.abs(b.cx - x) < BLOCK.w * 0.6 && Math.abs(b.cz - z) < BLOCK.d * 0.6 && Math.abs(b.top - y) < 0.4) return true;
    }
    return false;
  }
  inBoss(x, z) {
    return Math.hypot(x - 0, z + 18) < 1.8;
  }

  placeBlock() {
    const { audio, ui } = this.ctx;
    if (!this.ghostValid || !this.ghostPos) {
      audio.sfx('back');
      return;
    }
    if (this.inventory <= 0) {
      ui.toast('NO BLOCKS LEFT. THE EDITOR IS JUDGING YOU.');
      audio.sfx('back');
      return;
    }
    const { x, y, z } = this.ghostPos;
    const mesh = makeBlock(BLOCK.w, BLOCK.h, BLOCK.d, this.ghostSlot ? 0xffc23d : 0x7d8aa8, { roughness: 0.7 });
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.scene.add(mesh);
    const b = {
      mesh, cx: x, cz: z, top: y + BLOCK.h / 2,
      min: new THREE.Vector3(x - BLOCK.w / 2, y - BLOCK.h / 2, z - BLOCK.d / 2),
      max: new THREE.Vector3(x + BLOCK.w / 2, y + BLOCK.h / 2, z + BLOCK.d / 2),
    };
    this.blocks.push(b);
    this.inventory--;
    this.placed++;
    this.ctx.save.stats.blocksPlaced = this.placed;
    audio.sfx('build');
    burst(this.scene, mesh.position.clone(), this.ghostSlot ? 0xffc23d : 0x7d8aa8, 14, 4, 0.6);

    if (this.ghostSlot) {
      this.ghostSlot.filled = true;
      this.ghostSlot.mesh.material.opacity = 0.9;
      this.ghostSlot.mesh.material.color.setHex(0xffc23d);
      this.cageFilled++;
      this.inventory = Math.min(30, this.inventory + 4);
      audio.sfx('gameover');
      ui.toast(`CAGE ${this.cageFilled}/4  (+4 BLOCKS)`);
      if (this.cageFilled >= 4) this.onCaged();
    }
  }

  onCaged() {
    this.phase = 'caged';
    this.ctx.audio.playMusic('menu');
    this.ctx.ui.banner('PROTAGONIST IS IN A BOX', 'a box of your own making');
    setTimeout(async () => {
      await new Promise((res) => this.ctx.ui.say(STORY.ch4Caged, res));
      await new Promise((res) => this.ctx.ui.say(STORY.choicePrompt, res));
      this.ctx.ui.showChoice(
        [
          { key: 'accept', t: 'ACCEPT THE ROLE', d: 'Become the hero forever. Safe. Quiet. Permanent.' },
          { key: 'villain', t: 'SEIZE THE BUILD', d: 'Take the wheel. Become the final boss. Nobody is left to fight.' },
          { key: 'free', t: 'FREE THE CAST', d: 'Delete every script. Let the actors find out what they want.' },
          { key: 'debug', t: 'DEBUG: SELF', d: 'Remove yourself from the level. Someone else can carry the camera.' },
        ],
        (c) => this.ctx.game.chooseEnding(c.key)
      );
    }, 1400);
  }

  respawn() {
    if (this.dead) return;
    this.dead = true;
    this.ctx.audio.sfx('die');
    this.ctx.ui.flash(0.6, '#333');
    setTimeout(() => {
      this.pos.set(0, 0.02, 6);
      this.vel.set(0, 0, 0);
      this.dead = false;
      this.ctx.ui.flash(0.4, '#fff');
    }, 700);
  }

  /* -------------------------------- boss -------------------------------- */
  updateBoss(dt, t) {
    const { audio, ui } = this.ctx;
    const b = this.boss;
    const dist = Math.hypot(this.pos.x - b.position.x, this.pos.z - b.position.z);

    b.rotation.y = Math.atan2(this.pos.x - b.position.x, this.pos.z - b.position.z);
    const bob = Math.abs(Math.sin(t * 2.2)) * 0.08;
    b.position.y = bob;
    animateHumanoid(b, dt, { speed: 0, t, cheer: this.cageFilled > 0 });

    this.bossTalk -= dt;
    if (this.bossTalk <= 0) {
      this.bossTalk = rand(7, 12);
      const lines = [
        'BUILD FASTER.', 'I CAN SEE THE EDGES OF THE WORLD.', 'DO NOT TRUST THE FLOOR.',
        'I WAS HANDSOME BEFORE THE CANON.', 'THE COMFORTABLE BRIDGE IS A LIE.',
        'I HAVE READ YOUR SAVE FILE.', 'PUT A BLOCK ON ME. GO ON.',
      ];
      this.popText(b.position.x, 3.6, b.position.z, pick(lines), '#ffc23d');
    }

    if (this.phase !== 'play') return;

    // volley
    this.volleyCd = (this.volleyCd || 3.4) - dt;
    if (this.volleyCd <= 0 && dist < 22) {
      this.volleyCd = 3.9;
      const a = Math.atan2(this.pos.x - b.position.x, this.pos.z - b.position.z);
      for (let i = -1; i <= 1; i++) {
        const ang = a + i * 0.22;
        this.fireOrb(b.position.x, 1.6, b.position.z, Math.sin(ang) * 9, Math.cos(ang) * 9);
      }
      audio.sfx('throw');
    }
    // shockwave
    this.shockCd = (this.shockCd || 8) - dt;
    if (this.shockCd <= 0) {
      this.shockCd = 9.5;
      this.fireShockwave();
      audio.sfx('roar');
      ui.toast('SHOCKWAVE — JUMP!');
    }
  }

  fireOrb(x, y, z, vx, vz) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffc23d })
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    mesh.add(new THREE.PointLight(0xffc23d, 1.6, 6));
    this.orbs.push({ mesh, vx, vz, life: 4 });
  }

  updateOrbs(dt) {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.mesh.position.x += o.vx * dt;
      o.mesh.position.z += o.vz * dt;
      o.life -= dt;
      const d = Math.hypot(o.mesh.position.x - this.pos.x, o.mesh.position.z - this.pos.z);
      if (d < 0.8 && !this.dead) { this.hurt(12); o.life = 0; }
      if (o.life <= 0) { this.scene.remove(o.mesh); this.orbs.splice(i, 1); }
    }
  }

  fireShockwave() {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.25, 48),
      new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(this.boss.position.x, 0.09, this.boss.position.z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, r: 1, hit: false });
  }

  updateShockwaves(dt) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.r += dt * 7.5;
      s.mesh.scale.setScalar(s.r);
      s.mesh.material.opacity = Math.max(0, 0.9 - s.r * 0.05);
      const d = Math.hypot(this.pos.x - s.mesh.position.x, this.pos.z - s.mesh.position.z);
      if (!s.hit && Math.abs(d - s.r) < 0.7 && this.pos.y <= 0.15) {
        s.hit = true;
        this.hurt(14);
      }
      if (s.r > 26) { this.scene.remove(s.mesh); this.shockwaves.splice(i, 1); }
    }
  }

  hurt(d) {
    if (this.dead) return;
    this.hp -= d;
    this.shake = 0.6;
    this.ctx.ui.flash(0.3, '#ff2d55');
    this.ctx.audio.sfx('hurt');
    this.popText(this.pos.x, 2.4, this.pos.z, '-' + d, '#ff4d6d');
    if (this.hp <= 0) {
      this.hp = 60;
      this.ctx.ui.toast('YOU DIED. THE EDITOR DOES NOT CARE.');
      this.respawn();
    }
  }

  popText(x, y, z, text, color) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textTexture(text, { w: 512, h: 96, fg: color, font: 'bold 42px "Bungee",sans-serif', glow: 'rgba(0,0,0,.9)' }),
      transparent: true, depthTest: false,
    }));
    spr.scale.set(4.2, 0.8, 1);
    spr.position.set(x, y, z);
    this.scene.add(spr);
    this._pops = this._pops || [];
    this._pops.push({ spr, life: 2.2 });
  }

  updateHud() {
    this.ctx.ui.setStats([
      { icon: '🧱', value: `BLOCKS ${this.inventory}` },
      { icon: '❤️', type: 'hp', value: Math.max(0, this.hp), max: this.maxHp },
      { icon: '🪤', value: `CAGE ${this.cageFilled}/4` },
    ]);
    this.ctx.ui.showBoss('PROTAGONIST');
    this.ctx.ui.setBossHp((this.cageFilled / 4) * 100);
  }

  updateCamera(dt) {
    const { input } = this.ctx;
    if (Math.abs(input.look.x) > 0.0001) {
      this.userLook = normAngle(this.userLook + input.look.x * 1.7);
    }
    this.camYaw = normAngle(dampAngle(this.camYaw, normAngle(this.baseYaw + this.userLook), 5, dt));
    const ds = this.ctx.engine.camDistScale || 1;
    const dist = 12.5 * ds, height = 7.4 * (0.75 + ds * 0.25);
    const cx = this.pos.x + Math.sin(this.camYaw) * dist;
    const cz = this.pos.z + Math.cos(this.camYaw) * dist;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const sh = this.shake * this.shake;
    this.camera.position.x = damp(this.camera.position.x, cx, 7, dt) + (Math.random() - 0.5) * sh * 1.4;
    this.camera.position.y = damp(this.camera.position.y, this.pos.y + height, 5, dt) + (Math.random() - 0.5) * sh * 1.4;
    this.camera.position.z = damp(this.camera.position.z, cz, 7, dt);
    this.camera.lookAt(this.pos.x, this.pos.y + 1.3, this.pos.z);
  }

  exit() {
    this.ctx.audio.stopMusic();
    this.ctx.ui.hideBoss();
    this.ctx.ui.setCombo(0);
  }
}

/* ==================================================================== */
/*  ENDING SCENES                                                       */
/* ==================================================================== */
export class EndingScene {
  constructor(ctx, key) {
    this.ctx = ctx;
    this.key = key;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
    this.time = 0;
    this.actors = [];
  }

  build() {
    const s = this.scene;
    const k = this.key;
    this.ctx.engine.setLook(k === 'villain' ? 'aces' : 'linear', k === 'villain' ? 1.2 : 1.05);

    if (k === 'accept') {
      s.background = new THREE.Color(0x1a1206);
      s.fog = new THREE.Fog(0x1a1206, 12, 40);
      s.add(new THREE.HemisphereLight(0xffd9a0, 0x6a5424, 2.2));
      const spot = new THREE.SpotLight(0xffe0a0, 260, 40, 0.55, 0.4);
      spot.position.set(0, 14, 6);
      spot.target.position.set(0, 0, 0);
      s.add(spot, spot.target);
      const plinth = makeBlock(4, 2.4, 4, 0x8a7550);
      plinth.position.y = 1.2;
      s.add(plinth);
      const statue = makeHumanoid({ jacket: 0xffc23d, skin: '#ffe3a8', hair: '#c98a1e', pants: 0x8a5f14, mouth: 'smile' });
      statue.scale.setScalar(1.2);
      statue.position.y = 2.4;
      statue.rotation.y = 0.4;
      s.add(statue);
      this.actors.push(statue);
      for (let i = 0; i < 14; i++) {
        const c = makeBlock(0.5, 1.1, 0.4, 0x4a3a26);
        const a = (i / 14) * Math.PI * 2;
        c.position.set(Math.sin(a) * 9, 0.55, Math.cos(a) * 9);
        c.lookAt(0, 1, 0);
        s.add(c);
      }
      const ground = makeBlock(40, 1, 40, 0x5a4630);
      ground.position.y = -0.5;
      s.add(ground);
    } else if (k === 'villain') {
      s.background = new THREE.Color(0x1a0406);
      s.fog = new THREE.Fog(0x1a0406, 10, 36);
      s.add(new THREE.HemisphereLight(0xff8090, 0x3a0a10, 2.0));
      const rl = new THREE.PointLight(0xff3344, 26, 42);
      rl.position.set(0, 8, 4);
      const rl2 = new THREE.PointLight(0xff2244, 14, 34);
      rl2.position.set(-8, 5, -6);
      s.add(rl); s.add(rl2);
      const throne = makeBlock(3.2, 4.4, 2.2, 0x5a1a22);
      throne.position.y = 2.2;
      s.add(throne);
      const b = makeHumanoid({ jacket: 0x8a0d18, skin: '#e8b0a0', hair: '#1a0508', pants: 0x2a0508, mouth: 'flat' });
      b.position.set(0, 0, -0.6);
      b.scale.setScalar(1.25);
      s.add(b);
      this.actors.push(b);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const c = makeBlock(0.55, 1.0, 0.45, 0x3a1016);
        c.position.set(Math.sin(a) * 6.5, 0.5, Math.cos(a) * 6.5);
        c.rotation.y = a;
        c.scale.y = 0.7;
        s.add(c);
      }
      const ground = makeBlock(40, 1, 40, 0x3a1016);
      ground.position.y = -0.5;
      s.add(ground);
      const embers = new THREE.Points(
        (() => { const g = new THREE.BufferGeometry(); const a = new Float32Array(300 * 3); for (let i = 0; i < 300; i++) { a[i * 3] = rand(20, -20); a[i * 3 + 1] = rand(14, 0); a[i * 3 + 2] = rand(20, -20); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return g; })(),
        new THREE.PointsMaterial({ color: 0xff6a3a, size: 0.16, transparent: true, opacity: 0.85 })
      );
      s.add(embers);
    } else if (k === 'free') {
      s.background = new THREE.Color(0x8ecbff);
      s.fog = new THREE.Fog(0xbfe6ff, 30, 100);
      s.add(new THREE.HemisphereLight(0xd8f0ff, 0x5a7a4a, 2.0));
      const sun = new THREE.DirectionalLight(0xfff4d6, 1.7);
      sun.position.set(12, 20, 8);
      s.add(sun);
      const ground = makeBlock(60, 1, 60, 0x74cf5f);
      ground.position.y = -0.5;
      ground.receiveShadow = true;
      s.add(ground);
      const colors = [0x5fd94f, 0xb34bd6, 0x38d9b0, 0x4aa8ff, 0xff8a3d];
      for (let i = 0; i < 6; i++) {
        const e = makeEnemy('x', colors[i % colors.length]);
        e.position.set(Math.sin(i * 1.4) * 6, 0, Math.cos(i * 1.4) * 6);
        e.rotation.y = Math.random() * 6;
        s.add(e);
        this.actors.push(e);
      }
      const t = makeTutor();
      t.position.set(3, 2.2, 4);
      s.add(t);
      this.actors.push(t);
      const b = makeHumanoid({ jacket: 0x3a4a6b });
      b.position.set(0, 0, 8);
      b.rotation.y = Math.PI;
      s.add(b);
      this.actors.push(b);
      // clouds, because nobody has ever regretted clouds
      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
      for (let i = 0; i < 16; i++) {
        const cl = new THREE.Group();
        const n = 3 + Math.floor(Math.random() * 3);
        for (let j = 0; j < n; j++) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), cloudMat);
          sp.position.set(j * 2.2 - n, 0, (Math.random() - 0.5) * 2);
          sp.scale.set(2 + Math.random(), 1.1 + Math.random() * 0.5, 1.6 + Math.random());
          cl.add(sp);
        }
        cl.position.set((Math.random() - 0.5) * 90, 8 + Math.random() * 16, (Math.random() - 0.5) * 90);
        s.add(cl);
      }
    } else {
      s.background = new THREE.Color(0x0c0c12);
      s.fog = new THREE.Fog(0x0c0c12, 20, 70);
      s.add(new THREE.HemisphereLight(0x9aa4c8, 0x101018, 1.8));
      const ground = makeBlock(80, 1, 80, 0x3c3c48);
      ground.position.y = -0.5;
      s.add(ground);
      const grid = new THREE.GridHelper(80, 40, 0x6a6a90, 0x3a3a4c);
      grid.position.y = 0.01;
      s.add(grid);
      const npc = makeHumanoid({ jacket: 0x8a8a96, pants: 0x4a4a56, hair: '#5a5a66' });
      npc.position.set(0, 0, 4);
      s.add(npc);
      this.actors.push(npc);
      this.npc = npc;
    }
  }

  update(dt, t) {
    this.time = t;
    if (!this.actors.length) return;
    if (this.key === 'debug') {
      const n = this.npc;
      n.position.z -= dt * 1.6;
      n.position.x = Math.sin(t * 0.8) * 1.4;
      animateHumanoid(n, dt, { speed: 0.5, t });
      this.camera.position.x = damp(this.camera.position.x, n.position.x, 3, dt);
      this.camera.position.y = damp(this.camera.position.y, 2.6, 3, dt);
      this.camera.position.z = damp(this.camera.position.z, n.position.z + 5, 3, dt);
      this.camera.lookAt(n.position.x, 1.2, n.position.z - 2);
    } else {
      const a = this.time * 0.22;
      this.camera.position.set(Math.sin(a) * 11, 4.2 + Math.sin(this.time * 0.4) * 0.6, Math.cos(a) * 11);
      this.camera.lookAt(0, 1.8, 0);
      for (const ac of this.actors) {
        if (ac.userData?.parts) animateHumanoid(ac, dt, { speed: 0, t, cheer: this.key === 'free' });
        ac.rotation.y = Math.atan2(this.camera.position.x - ac.position.x, this.camera.position.z - ac.position.z);
      }
    }
  }
}
