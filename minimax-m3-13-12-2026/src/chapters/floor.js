/* ============================================================
   CHAPTER 3 — THE FLOOR
   Middle management has arrived. They have clipboards. They shoot.
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildCubicle, buildPillar } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { makeReviewer, makeOfficer, makePerson } from '../core/character.js';
import { box, cyl, neon, mat, PAL, rand, randInt, pick, textSprite, glowSprite, clamp, damp, tickGrid, TAU, pushOutCircle } from '../core/util.js';
import { CH3 } from '../story.js';
import { MOODS } from '../core/audio.js';

const WAVES = [
  { reviewers: 4, officers: 0, clerks: 0 },
  { reviewers: 5, officers: 2, clerks: 0 },
  { reviewers: 5, officers: 2, clerks: 5 },
];

export class FloorChapter extends Chapter {
  constructor(game) {
    super(game);
    this.mood = 'action';
    this.enemies = [];
    this.bullets = [];
    this.ebullets = [];
    this.wave = -1;
    this.waveTimer = 2;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.fireCd = 0;
    this.aim = new THREE.Vector3();
    this.aimPoint = new THREE.Vector3();
    this.obstacles = [];
  }

  async enter() {
    const g = this.root;
    const diff = this.game.difficulty === 'hard' ? 1.18 : 1;
    this.diff = diff;

    const plat = buildPlatform(g, { w: 32, d: 26, cell: 2, base: 0x0e1228, line: 0x543c96, glow: PAL.pink });
    this.gridMat = plat.gridMat;
    buildWall(g, { w: 32, h: 7, d: 1, x: 0, z: -13, color: 0x101632, accent: PAL.pink });
    buildWall(g, { w: 32, h: 7, d: 1, x: 0, z: 13, color: 0x101632, accent: PAL.pink });

    // cubicle cover
    const covers = [
      { x: -7.5, z: -4.5, w: 3.4, d: 3.4 }, { x: 7.5, z: -4.5, w: 3.4, d: 3.4 },
      { x: -7.5, z: 4.5, w: 3.4, d: 3.4 }, { x: 7.5, z: 4.5, w: 3.4, d: 3.4 },
      { x: 0, z: 0, w: 4.2, d: 2.0 },
    ];
    covers.forEach((c, i) => {
      buildCubicle(g, { x: c.x, z: c.z, w: c.w, h: 2.3, d: c.d, accent: i % 2 ? PAL.cyan : PAL.pink, color: 0x27325c });
      this.obstacles.push({ x: c.x, z: c.z, w: c.w, d: c.d });
    });
    for (let i = -1; i <= 1; i += 2) buildPillar(g, { h: 7, r: 0.55, x: i * 14.5, z: -9.5, accent: PAL.amber });

    const sign = textSprite('THE FLOOR', { color: '#ff2e88', size: 76, scale: 0.02, stroke: '#16030c' });
    sign.position.set(0, 5.6, -12.4);
    g.add(sign);
    const sub = textSprite('SECTION 4b \u2014 OCCUPIED', { color: '#8ea3c0', size: 32, scale: 0.011 });
    sub.position.set(0, 4.7, -12.3);
    g.add(sub);

    // player
    this.player = new Player(this.game, { speed: 8.4, scale: 1.3 });
    this.player.bounds = { x0: -14.6, x1: 14.6, z0: -11.6, z1: 11.6 };
    this.player.place(0, 7);
    g.add(this.player.root);
    this.game.camTarget.set(0, 0, 4);
    this.game.camLook.set(0, 1, 3);
    this.game.camOffset.set(0, 14, 11.5);

    await this.game.ui.chapterCard(CH3.card.num, CH3.card.title, CH3.card.sub);
    this.game.ui.setChapter('CHAPTER 3 · THE FLOOR');
    this.game.ui.setHP(this.game.morale, this.game.maxMorale);
    await this.game.playBeats(CH3.intro);
    this.game.ui.setObjective('Survive the performance review.');
    this.game.audio.setMood(MOODS.action);
    this.nextWave();
  }

  /* ---------------- waves ---------------- */
  nextWave() {
    this.wave++;
    if (this.wave >= WAVES.length) { this.finish(); return; }
    const w = WAVES[this.wave];
    this.spawnQueue = [];
    for (let i = 0; i < w.reviewers; i++) this.spawnQueue.push('reviewer');
    for (let i = 0; i < w.officers; i++) this.spawnQueue.push('officer');
    for (let i = 0; i < w.clerks; i++) this.spawnQueue.push('clerk');
    // shuffle
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnTimer = 0.6;
    this.game.ui.setObjective(`Wave ${this.wave + 1} of ${WAVES.length} \u2014 ${this.spawnQueue.length} reviewers incoming.`);
    const ev = [CH3.events.wave1, CH3.events.wave2, CH3.events.wave3][this.wave];
    if (ev) setTimeout(() => this.game.ui.radio(ev.who, ev.text, ev.color), 900);
  }

  spawnEnemy(type) {
    let rig, hp, speed, radius, fireRate, dmg;
    const edge = randInt(0, 4);
    let x = 0, z = 0;
    const far = 13;
    if (edge === 0) { x = rand(-13, 13); z = -11.2; }
    else if (edge === 1) { x = rand(-13, 13); z = 11.2; }
    else if (edge === 2) { x = -14.2; z = rand(-9, 9); }
    else { x = 14.2; z = rand(-9, 9); }

    if (type === 'reviewer') {
      rig = makeReviewer();
      hp = 3; speed = 3.4 * this.diff; radius = 0.75; fireRate = 2.3; dmg = 1;
    } else if (type === 'officer') {
      rig = makeOfficer();
      hp = 9; speed = 2.0 * this.diff; radius = 1.0; fireRate = 2.9; dmg = 1;
    } else {
      rig = makePerson({ shirt: 0x3c7a6a, pants: 0x22463c, accent: PAL.lime, visor: true, bulk: 0.85, height: 0.92 });
      hp = 2; speed = 4.6 * this.diff; radius = 0.6; fireRate = 0; dmg = 1;
    }
    const e = {
      rig, type, hp, maxHp: hp, speed, radius, fireRate, dmg,
      pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(),
      fireTimer: rand(0.6, fireRate), telegraph: 0, hitFlash: 0, phase: rand(0, 6), dead: false,
    };
    rig.group.scale.setScalar(1.3);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 20), new THREE.MeshBasicMaterial({ color: e.type === 'officer' ? PAL.amber : PAL.red, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    rig.group.add(ring);
    e.ring = ring;
    this.root.add(rig.group);
    this.enemies.push(e);
    this.game.fx.burst(new THREE.Vector3(x, 0.8, z), PAL.violet, 16, { speed: 4, life: 0.5, size: 11 });
  }

  /* ---------------- combat ---------------- */
  fire() {
    const dir = this.aim.clone().sub(this.player.pos);
    dir.y = 0;
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.player.facing), 0, Math.cos(this.player.facing));
    dir.normalize();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.34), new THREE.MeshStandardMaterial({ color: PAL.paper, roughness: 0.9, flatShading: true, emissive: 0x333333 }));
    mesh.position.set(this.player.pos.x, 1.05, this.player.pos.z);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.root.add(mesh);
    const glow = glowSprite(PAL.cyan, 1.2, 0.55);
    glow.position.copy(mesh.position);
    this.root.add(glow);
    this.bullets.push({ mesh, glow, vel: dir.multiplyScalar(30), life: 0.85, dmg: 1 });
    this.game.stats.shots++;
    this.game.audio.shot();
    this.game.fx.shake(0.06, 0.08);
    this.player.facing = Math.atan2(dir.x, dir.z);
  }

  enemyFire(e) {
    const dir = e.pos.clone().sub(this.player.pos);
    dir.y = 0;
    dir.normalize();
    const shots = e.type === 'officer' ? [-0.28, 0, 0.28] : [0];
    for (const a of shots) {
      const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.34), new THREE.MeshStandardMaterial({ color: 0xffb3bd, roughness: 0.85, flatShading: true, emissive: 0xaa2233 }));
      const p = e.pos.clone().add(d.clone().multiplyScalar(1.1));
      p.y = 1.05;
      mesh.position.copy(p);
      mesh.rotation.y = Math.atan2(d.x, d.z);
      this.root.add(mesh);
      const glow = glowSprite(PAL.red, 1.7, 0.75);
      glow.position.copy(p);
      this.root.add(glow);
      this.ebullets.push({ mesh, glow, vel: d.multiplyScalar(9.5), life: 3.2, dmg: e.dmg });
    }
    this.game.audio.zap();
  }

  hurtEnemy(e, dmg, fromDir) {
    if (e.dead) return;
    e.hp -= dmg;
    this.game.stats.hits++;
    e.hitFlash = 0.12;
    this.game.fx.burst(e.pos.clone().setY(1.1), PAL.paper, 8, { speed: 3.5, life: 0.35, size: 8, gravity: -5 });
    if (e.hp <= 0) {
      e.dead = true;
      this.game.addCombo();
      this.game.addScore(e.type === 'officer' ? 180 : e.type === 'clerk' ? 60 : 90);
      this.game.audio.explode();
      this.game.fx.burst(e.pos.clone().setY(1.1), PAL.pink, 26, { speed: 6, life: 0.7, size: 13, gravity: -9 });
      this.game.fx.chunk(e.pos.clone().setY(1.1), 0x2a3352, 6, 0.16);
      this.game.fx.ring(e.pos.clone().setY(0.1), PAL.pink, { from: 0.5, to: 4, life: 0.4 });
      if (e.type === 'officer') this.game.ui.toast('ESCALATION OFFICER DISABLED', '#ffb020');
    }
  }

  /* ---------------- update ---------------- */
  update(dt) {
    super.update(dt);
    tickGrid(this.gridMat, this.time);
    const G = this.game;
    if (G.locked) return;

    // aim
    this.computeAim();

    // player
    const mv = this.input.moveVec;
    this.player.update(dt, mv);
    if ((this.input.down('fire') || this.input.pressed('fire')) && this.fireCd <= 0) { this.fire(); this.fireCd = 0.19; }
    this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.input.pressed('dash')) this.player.tryDash(mv.x, mv.y);

    // spawn
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.spawnQueue.length) {
      this.spawnEnemy(this.spawnQueue.pop());
      this.spawnTimer = 0.55;
    }

    // enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.root.remove(e.rig.group);
        this.enemies.splice(i, 1);
        continue;
      }
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      const toP = this.player.pos.clone().sub(e.pos);
      const dist = toP.length();
      toP.normalize();
      // behaviour: approach to preferred range, strafe, shoot
      let desired = 0;
      if (e.type === 'clerk') desired = 1;
      else if (dist > 9) desired = 1;
      else if (dist < 5) desired = -0.55;
      const strafe = Math.sin(this.time * 1.4 + e.phase) * 0.55;
      const move = toP.clone().multiplyScalar(desired).add(new THREE.Vector3(-toP.z, 0, toP.x).multiplyScalar(strafe));
      if (move.lengthSq() > 0.01) move.normalize();
      e.vel.lerp(move.multiplyScalar(e.speed), 1 - Math.exp(-8 * dt));
      e.pos.addScaledVector(e.vel, dt);
      // obstacle push
      const [nx, nz] = pushOutCircle(e.pos.x, e.pos.z, e.radius, this.obstacles);
      e.pos.x = nx; e.pos.z = nz;
      e.pos.x = clamp(e.pos.x, -14.8, 14.8);
      e.pos.z = clamp(e.pos.z, -11.8, 11.8);

      // shooting
      if (e.fireRate > 0) {
        e.fireTimer -= dt;
        if (e.telegraph > 0) {
          e.telegraph -= dt;
          if (e.telegraph <= 0) { this.enemyFire(e); e.fireTimer = e.fireRate; }
        } else if (e.fireTimer <= 0 && dist < 15) {
          e.telegraph = 0.45;
        }
      }
      // contact damage
      if (dist < 1.15 + e.radius * 0.35) {
        if (this.player.hurt(1)) { this.player.flashHit(); this.game.fx.shake(0.45, 0.35); }
      }
      // rig
      e.rig.group.position.set(e.pos.x, 0, e.pos.z);
      if (e.ring) { e.ring.position.y = 0.05; e.ring.rotation.z = this.time * 0.6; }
      const face = Math.atan2(toP.x, toP.z);
      e.rig.group.rotation.y = damp(e.rig.group.rotation.y, face, 9, dt);
      e.rig.update(dt, e.vel.length(), e.vel.length() > 0.4);
      if (e.telegraph > 0) {
        const k = 1 - e.telegraph / 0.45;
        e.rig.group.position.y = Math.abs(Math.sin(k * 22)) * 0.12;
      }
    }

    // player bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.glow.position.copy(b.mesh.position);
      b.mesh.rotation.z += dt * 12;
      let hit = false;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(b.mesh.position.x - e.pos.x, b.mesh.position.z - e.pos.z);
        if (d < e.radius + 0.3) {
          this.hurtEnemy(e, b.dmg, b.vel);
          hit = true;
          break;
        }
      }
      if (hit || b.life <= 0) {
        this.root.remove(b.mesh); this.root.remove(b.glow);
        this.bullets.splice(i, 1);
      }
    }

    // enemy bullets
    for (let i = this.ebullets.length - 1; i >= 0; i--) {
      const b = this.ebullets[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.glow.position.copy(b.mesh.position);
      b.mesh.rotation.z += dt * 9;
      const dp = Math.hypot(b.mesh.position.x - this.player.pos.x, b.mesh.position.z - this.player.pos.z);
      if (dp < 0.7) {
        if (this.player.hurt(1)) { this.player.flashHit(); this.game.fx.shake(0.4, 0.3); }
        b.life = -1;
      }
      if (b.life <= 0) {
        this.root.remove(b.mesh); this.root.remove(b.glow);
        this.ebullets.splice(i, 1);
      }
    }

    // wave complete
    if (this.spawnQueue.length === 0 && this.enemies.length === 0 && !this.finishing && !this.clearing) {
      this.clearing = true;
      this.waveClear();
    }

    G.camTarget.set(this.player.pos.x * 0.85, 0, this.player.pos.z * 0.8);
    G.camLook.set(this.player.pos.x * 0.78, 1, this.player.pos.z * 0.74);

    this.idleT = (this.idleT || 0) - dt;
    if (this.idleT <= 0) { this.idleT = rand(15, 24); G.ui.radio('BEEP-7', pick(CH3.idle), '#26e6ff'); }
  }

  computeAim() {
    const G = this.game;
    if (G.isTouch) {
      // auto-aim: nearest enemy, else movement direction
      let best = null, bd = 1e9;
      for (const e of this.enemies) {
        const d = e.pos.distanceToSquared(this.player.pos);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) { this.aim.copy(best.pos).add(new THREE.Vector3(0, 1, 0)); return; }
      this.aim.set(this.player.pos.x + Math.sin(this.player.facing) * 5, 1, this.player.pos.z + Math.cos(this.player.facing) * 5);
      return;
    }
    G.aimWorldPoint(this.aimPoint);
    this.aim.copy(this.aimPoint);
    this.aim.y = 1;
  }

  async waveClear() {
    const G = this.game;
    G.addScore(250);
    G.ui.toast(`WAVE ${this.wave + 1} CLEARED`, '#9dff3c');
    G.audio.victory();
    if (this.wave + 1 >= WAVES.length) { this.clearing = false; this.finish(); return; }
    await new Promise((r) => setTimeout(r, 1800));
    this.clearing = false;
    this.nextWave();
  }

  async finish() {
    const G = this.game;
    this.finishing = true;
    G.ui.setObjective('Review complete.');
    await G.playBeats(CH3.outro);
    G.nextChapter();
  }
}
