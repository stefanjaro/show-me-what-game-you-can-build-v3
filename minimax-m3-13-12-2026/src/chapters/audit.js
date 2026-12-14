/* ============================================================
   CHAPTER 6 — THE FINAL AUDIT
   A boss fight with a filing cabinet.
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildPillar } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { box, cyl, neon, mat, PAL, rand, randInt, pick, textSprite, textTexture, glowSprite, badgeTexture, clamp, damp, tickGrid, TAU } from '../core/util.js';
import { CH6 } from '../story.js';
import { MOODS } from '../core/audio.js';

export class AuditChapter extends Chapter {
  constructor(game) {
    super(game);
    this.mood = 'boss';
    this.bullets = [];
    this.ebullets = [];
    this.hazards = [];
    this.beams = [];
    this.drones = [];
    this.stamps = [];
    this.fireCd = 0;
    this.aim = new THREE.Vector3();
    this.aimPoint = new THREE.Vector3();
    this.phase = 0;
    this.introT = 0;
    this.spiralT = 0;
    this.spiralAngle = 0;
    this.shakeT = 0;
  }

  async enter() {
    const g = this.root;
    const diff = this.game.difficulty === 'hard' ? 1.15 : 1;
    this.diff = diff;

    const plat = buildPlatform(g, { w: 34, d: 28, cell: 2, base: 0x101022, line: 0x4c4c86, glow: PAL.red });
    this.gridMat = plat.gridMat;
    buildWall(g, { w: 34, h: 9, d: 1, x: 0, z: -14, color: 0x15152c, accent: PAL.red });
    for (let i = -1; i <= 1; i += 2) buildPillar(g, { h: 9, r: 0.7, x: i * 16, z: -11, accent: PAL.red });

    // spreadsheet headers
    const cols = 'ABCDEFGH';
    const flatLabel = (txt, x, z, rot) => {
      const tex = textTexture(txt, { color: '#6d7ea8', size: 96 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      m.rotation.set(-Math.PI / 2, 0, rot);
      m.position.set(x, 0.06, z);
      g.add(m);
      return m;
    };
    for (let i = 0; i < 8; i++) flatLabel(cols[i], -12.6 + i * 3.6, -12.3, 0);
    for (let i = 0; i < 8; i++) flatLabel(String(i + 1), -15.4, -11 + i * 3.1, 0);
    const sel = box(7.2, 0.02, 5.6, PAL.red, { material: neon(PAL.red, { transparent: true, opacity: 0.14 }), pos: [0, 0.04, 0], cast: false });
    g.add(sel);
    const selEdge = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.1, 4), neon(PAL.red));
    selEdge.visible = false;
    g.add(selEdge);

    // checklist walls (phase 3)
    this.walls = [];
    for (let i = 0; i < 4; i++) {
      const w = box(1, 1, 1, 0x2a0a12, { material: mat(0x2a0a12, { emissive: 0x661122, emissiveIntensity: 0.5 }), pos: [0, -10, 0] });
      g.add(w);
      this.walls.push(w);
    }

    /* ---------------- THE COMPLIANCE ---------------- */
    const boss = new THREE.Group();
    boss.position.set(0, 5.1, -8.2);
    boss.scale.setScalar(1.45);
    g.add(boss);
    this.bossGroup = boss;

    // stack of filing cabinets
    for (let i = 0; i < 4; i++) {
      const y = -2.2 + i * 1.55;
      const w = 4.4 - i * 0.5;
      const cab = box(w, 1.4, 2.0, 0x1c2440, { pos: [0, y, 0] });
      boss.add(cab);
      for (let d = 0; d < 3; d++) {
        const dr = box(w - 0.5, 0.38, 0.1, 0x2a3352, { pos: [0, y - 0.42 + d * 0.42, 1.02] });
        boss.add(dr);
        const hn = box(0.34, 0.08, 0.08, i === 3 ? PAL.red : PAL.amber, { material: neon(i === 3 ? PAL.red : PAL.amber), pos: [0, y - 0.42 + d * 0.42, 1.08], cast: false });
        boss.add(hn);
      }
      const trim = box(w + 0.1, 0.07, 2.1, i === 3 ? PAL.red : PAL.amber, { material: neon(i === 3 ? PAL.red : PAL.amber, { transparent: true, opacity: 0.7 }), pos: [0, y + 0.72, 0], cast: false });
      boss.add(trim);
    }
    // crown
    const crown = box(3.2, 0.5, 1.8, 0x2a3352, { pos: [0, 4.0, 0] });
    boss.add(crown);
    const crownGlow = box(3.3, 0.09, 1.9, PAL.red, { material: neon(PAL.red), pos: [0, 4.28, 0], cast: false });
    boss.add(crownGlow);

    // the eye / weak point
    this.eye = new THREE.Group();
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 8, 26), neon(PAL.red));
    this.eye.add(eyeRing);
    const eyeCore = new THREE.Mesh(new THREE.CircleGeometry(0.9, 26), new THREE.MeshBasicMaterial({ color: 0x330a12, toneMapped: false }));
    eyeCore.position.z = -0.02;
    this.eye.add(eyeCore);
    const stampTex = textTexture('REJECTED', { color: '#ff4d5e', size: 64, stroke: '#2a0308' });
    const stampTxt = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), new THREE.MeshBasicMaterial({ map: stampTex, transparent: true, toneMapped: false }));
    stampTxt.position.set(0, 0, 0.03);
    this.eye.add(stampTxt);
    this.eye.position.set(0, 1.0, 1.12);
    boss.add(this.eye);
    this.eyeGlow = glowSprite(PAL.red, 3.4, 0.0);
    this.eyeGlow.position.copy(this.eye.position);
    boss.add(this.eyeGlow);

    // stapler arms
    this.arms = [];
    for (let s = -1; s <= 1; s += 2) {
      const arm = new THREE.Group();
      arm.position.set(s * 2.4, 0.6, 0.3);
      const seg = box(2.2, 0.42, 0.5, 0x2a3352, { pos: [s * 1.0, 0, 0], rot: [0, 0, s * 0.35] });
      arm.add(seg);
      const stap = box(0.7, 0.7, 0.9, 0x3a466e, { pos: [s * 2.1, -0.2, 0.1] });
      arm.add(stap);
      boss.add(arm);
      this.arms.push(arm);
    }

    const bossLabel = textSprite('THE COMPLIANCE', { color: '#ff4d5e', size: 52, scale: 0.019, stroke: '#160206' });
    bossLabel.position.set(0, 11.3, -8.2);
    g.add(bossLabel);
    const bossSub = textSprite('FORM 27-B · FINAL', { color: '#8ea3c0', size: 30, scale: 0.011 });
    bossSub.position.set(0, 10.4, -8.2);
    g.add(bossSub);

    this.boss = { hp: 100, maxHp: 100, phase: 1, targetOpen: false, targetT: 0, fireT: 1.6, slamT: 3.2, weakLocal: new THREE.Vector3(0, 1.0, 1.12), hitFlash: 0, dying: false };

    // player
    this.player = new Player(this.game, { speed: 8.8, scale: 1.3 });
    this.player.bounds = { x0: -15.5, x1: 15.5, z0: -12.5, z1: 12.5 };
    this.player.place(0, 8);
    g.add(this.player.root);
    this.game.camTarget.set(0, 0, 3);
    this.game.camLook.set(0, 3.4, -3.4);
    this.game.camOffset.set(0, 15, 15);

    await this.game.ui.chapterCard(CH6.card.num, CH6.card.title, CH6.card.sub);
    this.game.ui.setChapter('CHAPTER 6 · THE FINAL AUDIT');
    this.game.ui.setHP(this.game.morale, this.game.maxMorale);
    await this.game.playBeats(CH6.intro);
    this.game.ui.setObjective('DESTROY THE COMPLIANCE');
    this.game.audio.setMood(MOODS.boss);
  }

  /* ---------------- boss helpers ---------------- */
  weakWorld() {
    return this.bossGroup.localToWorld(this.boss.weakLocal.clone());
  }

  openTarget(dur = 3.2) {
    this.boss.targetOpen = true;
    this.boss.targetT = dur;
    this.eyeGlow.material.opacity = 0.85;
    this.game.audio.blip(1200, 0.12);
  }

  closeTarget() {
    this.boss.targetOpen = false;
    this.eyeGlow.material.opacity = 0;
  }

  /* ---------------- player shots ---------------- */
  fire() {
    const muzzle = new THREE.Vector3(this.player.pos.x, 1.25, this.player.pos.z);
    const dir = this.aim.clone().sub(muzzle);
    if (dir.lengthSq() < 0.04) dir.set(Math.sin(this.player.facing), 0.1, Math.cos(this.player.facing));
    dir.normalize();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.36), new THREE.MeshStandardMaterial({ color: PAL.lime, roughness: 0.6, flatShading: true, emissive: 0x2a6a12 }));
    mesh.position.copy(muzzle);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.root.add(mesh);
    const glow = glowSprite(PAL.lime, 1.6, 0.6);
    glow.position.copy(muzzle);
    this.root.add(glow);
    this.bullets.push({ mesh, glow, vel: dir.multiplyScalar(34), life: 1.3 });
    this.game.stats.shots++;
    this.game.audio.shot();
    this.player.facing = Math.atan2(dir.x, dir.z);
  }

  hitBoss(p, pos) {
    const weak = this.weakWorld();
    const d = weak.distanceTo(pos);
    const isWeak = this.boss.targetOpen && d < 1.7;
    const dmg = isWeak ? 3 : 1;
    this.boss.hp -= dmg;
    this.boss.hitFlash = 0.1;
    this.game.fx.burst(pos, isWeak ? PAL.lime : PAL.paper, isWeak ? 18 : 6, { speed: isWeak ? 6 : 3, life: 0.4, size: 10, gravity: -6 });
    if (isWeak) {
      this.game.audio.bossHit();
      this.game.fx.shake(0.25, 0.2);
      this.game.fx.text(pos.clone().setY(pos.y + 1.2), 'CRIT', PAL.lime, { scale: 1.1, life: 0.7 });
    }
    this.game.stats.hits++;
    this.checkPhase();
  }

  checkPhase() {
    const b = this.boss;
    const frac = b.hp / b.maxHp;
    if (b.phase === 1 && frac <= 0.7) {
      b.phase = 2;
      this.onPhase(2);
    } else if (b.phase === 2 && frac <= 0.35) {
      b.phase = 3;
      this.onPhase(3);
    }
  }

  onPhase(p) {
    const G = this.game;
    G.audio.bossHurt();
    G.fx.shake(0.8, 0.6);
    G.fx.flash(0.35, '#ff4d5e');
    this.clearBullets();
    if (p === 2) {
      G.ui.radio(CH6.events.phase2.who, CH6.events.phase2.text, CH6.events.phase2.color);
      this.spawnBeam(0);
      this.spawnBeam(Math.PI);
      this.spawnDrone();
      this.spawnDrone();
    } else {
      G.ui.radio(CH6.events.phase3.who, CH6.events.phase3.text, CH6.events.phase3.color);
      this.spawnBeam(0);
      this.spawnBeam(Math.PI / 2);
      this.spawnBeam(Math.PI);
      this.spawnBeam(-Math.PI / 2);
      for (let i = 0; i < 3; i++) this.spawnDrone();
      // arena closes in
      this.shrink = 0;
    }
  }

  clearBullets() {
    for (const b of this.ebullets) { this.root.remove(b.mesh); this.root.remove(b.glow); }
    this.ebullets = [];
  }

  /* ---------------- hazards ---------------- */
  stampSlam() {
    const a = rand(0, TAU);
    const r = rand(0, 5.5);
    const p = new THREE.Vector3(clamp(this.player.pos.x + Math.cos(a) * r, -14, 14), 0, clamp(this.player.pos.z + Math.sin(a) * r, -11, 11));
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.85, 36), new THREE.MeshBasicMaterial({ color: PAL.red, transparent: true, opacity: 0.95, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.09, p.z);
    this.root.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.5, 36), new THREE.MeshBasicMaterial({ color: PAL.red, transparent: true, opacity: 0.16, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(p.x, 0.07, p.z);
    this.root.add(disc);
    const stamp = new THREE.Group();
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.6), new THREE.MeshStandardMaterial({ color: 0x9aa8c8, roughness: 0.5, flatShading: true, emissive: 0x331111 }));
    stamp.add(head);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x5a2a3a, roughness: 0.6, flatShading: true }));
    handle.position.y = 1.0;
    stamp.add(handle);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshStandardMaterial({ color: 0x7a3448, roughness: 0.5, flatShading: true }));
    knob.position.y = 1.65;
    stamp.add(knob);
    const facePlate = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 2.7), new THREE.MeshStandardMaterial({ color: 0x8c1a2c, roughness: 0.5, flatShading: true, emissive: 0x661020 }));
    facePlate.position.y = -0.48;
    stamp.add(facePlate);
    stamp.position.set(p.x, 12, p.z);
    this.root.add(stamp);
    const tex = textTexture('REJECTED', { color: '#ff4d5e', size: 60, stroke: '#220305' });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    face.position.set(p.x, 11.1, p.z);
    face.rotation.x = -Math.PI / 2;
    this.root.add(face);
    this.hazards.push({ kind: 'slam', t: 0, warn: 1.15, p, ring, disc, stamp, face, done: false });
    this.game.audio.siren();
  }

  spawnBeam(angle) {
    const grp = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 1.1), new THREE.MeshBasicMaterial({ color: PAL.red, transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false }));
    beam.position.y = 1.1;
    grp.add(beam);
    const core = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 0.35), new THREE.MeshBasicMaterial({ color: 0xffd0d6, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false }));
    core.position.y = 1.1;
    grp.add(core);
    grp.position.set(0, 0, 0);
    grp.rotation.y = angle;
    this.root.add(grp);
    this.beams.push({ grp, beam, core, angle, speed: (rand() > 0.5 ? 1 : -1) * 0.55, warn: 1.1, t: 0 });
  }

  spawnDrone() {
    const grp = new THREE.Group();
    const body = box(0.7, 0.45, 0.9, 0x3a466e, { pos: [0, 0, 0] });
    grp.add(body);
    const eye = box(0.14, 0.14, 0.1, PAL.red, { material: neon(PAL.red), pos: [0, 0, 0.5], cast: false });
    grp.add(eye);
    const glow = glowSprite(PAL.red, 1.6, 0.6);
    grp.add(glow);
    grp.position.set(rand(-6, 6), 2.4, rand(-6, 4));
    this.root.add(grp);
    this.drones.push({ grp, t: rand(0, 6), speed: 2.3 * this.diff, hp: 3 });
  }

  spawnBullet(from, dir, speed = 11, color = PAL.red, size = 0.42) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.35, size), new THREE.MeshStandardMaterial({ color: PAL.paper, roughness: 0.9, flatShading: true, emissive: color }));
    mesh.position.copy(from);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.root.add(mesh);
    const glow = glowSprite(color, 1.5, 0.6);
    glow.position.copy(from);
    this.root.add(glow);
    this.ebullets.push({ mesh, glow, vel: dir.clone().multiplyScalar(speed), life: 5 });
  }

  /* ---------------- update ---------------- */
  update(dt) {
    super.update(dt);
    tickGrid(this.gridMat, this.time);
    const G = this.game;
    if (G.locked) return;
    if (this.boss.dying) { this.updateDeath(dt); return; }

    // scrolling spreadsheet
    this.gridMat.uniforms.uScroll.value.set(0, (this.time * 2.2) % 2);

    // aim
    this.computeAim();

    // player
    const mv = this.input.moveVec;
    this.player.update(dt, mv);
    if ((this.input.down('fire') || this.input.pressed('fire')) && this.fireCd <= 0) { this.fire(); this.fireCd = 0.2; }
    this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.input.pressed('dash')) this.player.tryDash(mv.x, mv.y);

    // boss idle
    this.bossGroup.position.y = 5.1 + Math.sin(this.time * 0.9) * 0.4;
    this.bossGroup.rotation.y = Math.sin(this.time * 0.35) * 0.14;
    for (let i = 0; i < this.arms.length; i++) {
      this.arms[i].rotation.z = Math.sin(this.time * 1.6 + i * 2) * 0.22;
      this.arms[i].rotation.x = Math.cos(this.time * 1.1 + i) * 0.12;
    }
    this.boss.hitFlash = Math.max(0, this.boss.hitFlash - dt);

    // weak point cycles
    this.boss.targetT -= dt;
    if (this.boss.targetOpen) {
      if (this.boss.targetT <= 0) this.closeTarget();
    } else {
      this.boss.targetT -= dt;
      if (this.boss.targetT <= 0) {
        this.openTarget(this.boss.phase >= 3 ? 2.4 : 3.4);
        this.boss.weakLocal.set(rand(-1.4, 1.4), rand(0.2, 2.2), 1.16);
      }
    }
    this.eyeGlow.position.copy(this.boss.weakLocal);
    this.eye.position.copy(this.boss.weakLocal);
    this.eye.scale.setScalar((this.boss.targetOpen ? 1.25 : 1.05) + Math.sin(this.time * 12) * 0.05);

    // attacks
    this.boss.fireT -= dt;
    if (this.boss.fireT <= 0) {
      const rate = this.boss.phase === 1 ? 1.9 : this.boss.phase === 2 ? 1.35 : 0.9;
      this.boss.fireT = rate * rand(0.85, 1.15);
      this.staplerVolley();
    }
    this.boss.slamT -= dt;
    if (this.boss.slamT <= 0) {
      this.boss.slamT = this.boss.phase === 1 ? 4.2 : this.boss.phase === 2 ? 3.0 : 2.2;
      this.stampSlam();
    }
    if (this.boss.phase >= 3) {
      this.spiralT -= dt;
      if (this.spiralT <= 0) {
        this.spiralT = 0.14;
        this.spiralAngle += 0.42;
        const from = this.bossGroup.position.clone().add(new THREE.Vector3(0, -2.4, 1.8));
        for (let i = 0; i < 3; i++) {
          const a = this.spiralAngle + (i * TAU) / 3;
          const dir = new THREE.Vector3(Math.cos(a), -0.06, Math.sin(a)).normalize();
          this.spawnBullet(from, dir, 9, PAL.red, 0.36);
        }
      }
    }

    // player bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.glow.position.copy(b.mesh.position);
      b.mesh.rotation.z += dt * 10;
      // boss hit
      const bp = b.mesh.position;
      const bc = this.bossGroup.position;
      const nearBoss = Math.abs(bp.x - bc.x) < 3.4 && Math.abs(bp.z - bc.z) < 1.9 && bp.y > bc.y - 3.4 && bp.y < bc.y + 6.1;
      if (nearBoss) {
        this.hitBoss(b, bp);
        this.root.remove(b.mesh); this.root.remove(b.glow);
        this.bullets.splice(i, 1);
        continue;
      }
      if (b.life <= 0) { this.root.remove(b.mesh); this.root.remove(b.glow); this.bullets.splice(i, 1); }
    }

    // enemy bullets
    for (let i = this.ebullets.length - 1; i >= 0; i--) {
      const b = this.ebullets[i];
      b.life -= dt;
      b.vel.y += clamp((1.05 - b.mesh.position.y), -3, 3) * 1.8 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.glow.position.copy(b.mesh.position);
      b.mesh.rotation.z += dt * 8;
      const dp = Math.hypot(b.mesh.position.x - this.player.pos.x, b.mesh.position.z - this.player.pos.z);
      if (dp < 0.75) {
        if (this.player.hurt(1)) { this.player.flashHit(); G.fx.shake(0.45, 0.3); }
        b.life = -1;
      }
      if (b.life <= 0) { this.root.remove(b.mesh); this.root.remove(b.glow); this.ebullets.splice(i, 1); }
    }

    // hazards (stamp slams)
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t += dt;
      if (h.t < h.warn) {
        const k = h.t / h.warn;
        h.ring.scale.setScalar(0.55 + k * 0.5);
        h.ring.material.opacity = 0.35 + Math.abs(Math.sin(h.t * 14)) * 0.6;
        h.disc.material.opacity = 0.06 + Math.abs(Math.sin(h.t * 14)) * 0.12;
        h.stamp.position.y = 12;
      } else {
        const k = clamp((h.t - h.warn) / 0.22, 0, 1);
        h.stamp.position.y = 12 - k * 11.2;
        h.face.position.y = 11.1 - k * 11.2;
        h.stamp.rotation.y = Math.sin(h.t * 2) * 0.05;
        h.ring.material.opacity = 0.9;
        if (!h.done) {
          h.done = true;
          G.audio.stamp();
          G.fx.shake(0.7, 0.4);
          G.fx.burst(h.p.clone().setY(0.4), PAL.red, 30, { speed: 8, life: 0.7, size: 14, gravity: -10 });
          G.fx.chunk(h.p.clone().setY(0.4), 0x9aa8c8, 7, 0.2);
          G.fx.ring(h.p.clone().setY(0.1), PAL.red, { from: 0.6, to: 7, life: 0.5 });
          const d = Math.hypot(this.player.pos.x - h.p.x, this.player.pos.z - h.p.z);
          if (d < 3.4) { if (this.player.hurt(1)) { this.player.flashHit(); } }
        }
      }
      if (h.t > h.warn + 2.6) {
        this.root.remove(h.ring); this.root.remove(h.disc); this.root.remove(h.stamp); this.root.remove(h.face);
        this.hazards.splice(i, 1);
      }
    }

    // beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += dt;
      if (b.t < b.warn) {
        b.core.material.opacity = 0.15 + Math.abs(Math.sin(b.t * 16)) * 0.35;
        b.beam.material.opacity = 0.1;
      } else {
        b.core.material.opacity = 0.95;
        b.beam.material.opacity = 0.3;
        b.angle += b.speed * dt;
        b.grp.rotation.y = b.angle;
        // damage check
        const dx = this.player.pos.x, dz = this.player.pos.z;
        const cosA = Math.cos(-b.angle), sinA = Math.sin(-b.angle);
        const lx = dx * cosA - dz * sinA;
        const lz = dx * sinA + dz * cosA;
        if (Math.abs(lx) < 14.5 && Math.abs(lz) < 0.95) {
          if (this.player.hurt(1)) { this.player.flashHit(); G.fx.shake(0.4, 0.25); }
        }
      }
      if (b.t > 999) { this.root.remove(b.grp); this.beams.splice(i, 1); }
    }

    // drones
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.t += dt;
      const to = this.player.pos.clone().sub(d.grp.position);
      to.y = 0;
      const dist = to.length();
      to.normalize();
      d.grp.position.addScaledVector(to, d.speed * dt);
      d.grp.position.y = 2.2 + Math.sin(d.t * 3) * 0.35;
      d.grp.lookAt(this.player.pos.x, d.grp.position.y, this.player.pos.z);
      if (dist < 1.2) {
        if (this.player.hurt(1)) { this.player.flashHit(); }
        G.fx.burst(d.grp.position.clone(), PAL.red, 20, { speed: 6, life: 0.5, size: 11 });
        this.root.remove(d.grp);
        this.drones.splice(i, 1);
      }
    }

    // phase 3: checklist walls close in
    if (this.boss.phase >= 3) {
      this.shrink = Math.min(1, (this.shrink || 0) + dt * 0.06);
      const s = this.shrink;
      const lim = 15.5 - s * 5;
      this.player.bounds.x0 = -lim; this.player.bounds.x1 = lim;
      this.player.bounds.z0 = -11 + s * 2; this.player.bounds.z1 = 12 - s * 3;
      for (let i = 0; i < 4; i++) {
        const w = this.walls[i];
        w.visible = s > 0.05;
        w.scale.set(1, 1, 1);
        w.position.set(
          i === 0 ? -lim - 0.6 : i === 1 ? lim + 0.6 : 0,
          -10 + s * 10,
          i === 2 ? -11 + s * 2 - 0.6 : i === 3 ? 12 - s * 3 + 0.6 : 0
        );
        w.scale.set(i < 2 ? 1 : 30, i < 2 ? 10 : 1, i < 2 ? 30 : 1);
      }
    }

    // boss death
    if (this.boss.hp <= 0 && !this.boss.dying) { this.beginDeath(); }

    // low morale warning
    if (this.game.morale === 1 && !this.flagLow) { this.flagLow = true; this.game.ui.radio(CH6.events.lowHp.who, CH6.events.lowHp.text, CH6.events.lowHp.color); }

    // HUD
    G.camTarget.set(this.player.pos.x * 0.7, 0, this.player.pos.z * 0.62 - 1.2);
    G.camLook.set(this.player.pos.x * 0.62, 3.2, this.player.pos.z * 0.56 - 3.2);
    const hpPct = clamp(this.boss.hp / this.boss.maxHp, 0, 1);
    G.ui.setObjective(`THE COMPLIANCE — ${Math.max(0, Math.round(this.boss.hp))}/${this.boss.maxHp} VOLUME${this.boss.targetOpen ? '  ·  STAMP IT!' : ''}`);
    G.ui.setProgress(hpPct);
  }

  computeAim() {
    const G = this.game;
    if (G.isTouch) {
      const wp = this.weakWorld();
      this.aim.set(wp.x, wp.y, wp.z);
      return;
    }
    G.aimWorldPointOn(this.aimPoint, this.bossGroup.position.z + 1.4);
    this.aim.copy(this.aimPoint);
    this.aim.y = clamp(this.aim.y, 1.4, 12);
    this.aim.x = clamp(this.aim.x, -14, 14);
  }

  staplerVolley() {
    const from = this.bossGroup.position.clone().add(new THREE.Vector3(0, -2.0, 1.8));
    const target = this.player.pos.clone().setY(1.05);
    const to = target.clone().sub(from);
    const dist = to.length();
    to.normalize();
    const n = this.boss.phase >= 3 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.2;
      const d = to.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      this.spawnBullet(from, d, 11 + dist * 0.12, PAL.red, 0.4);
    }
    this.game.audio.zap();
  }

  beginDeath() {
    this.boss.dying = true;
    this.boss.hp = 0;
    this.clearBullets();
    for (const h of this.hazards) { this.root.remove(h.ring); this.root.remove(h.disc); this.root.remove(h.stamp); this.root.remove(h.face); }
    this.hazards = [];
    this.game.audio.explode();
    this.game.fx.shake(1.0, 0.9);
  }

  updateDeath(dt) {
    this.deathT = (this.deathT || 0) + dt;
    const G = this.game;
    if (Math.random() < 0.5) {
      const p = this.bossGroup.position.clone().add(new THREE.Vector3(rand(-2.4, 2.4), rand(-2.5, 4), rand(-1.2, 1.2)));
      G.fx.burst(p, PAL.red, 16, { speed: 5, life: 0.6, size: 12, gravity: -7 });
      G.fx.chunk(p, 0x1c2440, 3, 0.18);
      G.audio.explode();
    }
    this.bossGroup.rotation.z = Math.sin(this.deathT * 5) * 0.12 * Math.min(1, this.deathT);
    this.bossGroup.position.y = 5.1 - Math.min(3, this.deathT * 1.2);
    G.fx.shake(0.35, 0.1);
    if (this.deathT > 3.2 && !this.deathDone) {
      this.deathDone = true;
      G.fx.flash(0.8, '#ffffff');
      G.fx.burst(this.bossGroup.position.clone(), PAL.white, 60, { speed: 12, life: 1.2, size: 18, gravity: -6 });
      G.audio.victory();
      G.addScore(1500);
      this.finish();
    }
  }

  async finish() {
    const G = this.game;
    G.ui.setObjective('Audit passed.');
    await G.playBeats(CH6.outro);
    G.nextChapter();
  }
}
