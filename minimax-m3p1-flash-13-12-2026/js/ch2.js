import * as THREE from 'three';
import { STORY } from './story.js';
import { makeHumanoid, animateHumanoid, makeEnemy, makeBlock, makeGameOverCard, textTexture, faceTexture } from './models.js';
import { clamp, damp, dampAngle, normAngle, angleDiff, rand, pick, chance } from './util.js';

const ARENA_R = 17;
const TYPES = {
  grumble: { hp: 3, speed: 2.25, dmg: 9, color: 0xb34bd6, size: 1.35, score: 10 },
  wobble: { hp: 2, speed: 3.1, dmg: 7, color: 0x38d9b0, size: 1.15, score: 15, split: true },
  siren: { hp: 2, speed: 1.6, dmg: 8, color: 0x4aa8ff, size: 1.25, score: 20, ranged: true },
  spencer: { hp: 9, speed: 1.55, dmg: 15, color: 0xff8a3d, size: 1.75, score: 30, heavy: true },
  christopher: { hp: 34, speed: 2.0, dmg: 18, color: 0xffc23d, size: 2.2, score: 200, boss: true },
};

const TAUNTS = [
  'I HAVE A FAMILY', 'DO NOT', 'MY KNEES', 'IS THIS LEGAL?', 'I WAS HERE FIRST',
  'I AM LATE FOR A WEDDING', 'WE MET IN TUTORIAL', 'PLEASE', 'I HAVE A LOAN',
  'THIS IS NOT MY ARENA', 'I WAS PROMISED A SWORD', 'MY DEBUT',
];

export class Ch2 {
  constructor(ctx) {
    this.ctx = ctx;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 300);
    this.camera.userData.baseFov = 58;
    this.time = 0;
    this.phase = 'idle';
    this.enemies = [];
    this.projectiles = [];
    this.cards = [];
    this.pops = [];
    this.wave = 0;
    this.cardsLeft = 3;
    this.maxCards = 6;
    this.hp = 100;
    this.maxHp = 100;
    this.kills = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.comboTimer = 0;
    this.dodgeCd = 0;
    this.invuln = 0;
    this.swing = 0;
    this.attackCd = 0;
    this.dead = false;
    this.boss = null;
    this.facing = 0;
    this.lockTarget = null;
    this.waveBanner = 0;
    this.ambient = [];
  }

  async enter() {
    const { ctx } = this;
    const scene = this.scene;
    ctx.engine.setLook('aces', 1.2);
    scene.background = new THREE.Color(0x2a1c3e);
    scene.fog = new THREE.Fog(0x2a1c3e, 30, 80);

    scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x4a3a5e, 1.75));
    const key = new THREE.DirectionalLight(0xffe3b0, 2.3);
    key.position.set(10, 20, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -22; key.shadow.camera.right = 22;
    key.shadow.camera.top = 22; key.shadow.camera.bottom = -22;
    scene.add(key);
    const fill = new THREE.PointLight(0xff4fd8, 2.4, 46);
    fill.position.set(-12, 9, -12);
    scene.add(fill);
    const fill2 = new THREE.PointLight(0x3ef2ff, 2.0, 46);
    fill2.position.set(12, 9, 12);
    scene.add(fill2);
    scene.add(new THREE.AmbientLight(0x6a5a8a, 0.7));

    this.buildArena();

    this.brian = makeHumanoid({ jacket: 0x3a4a6b, pants: 0x2a3350 });
    scene.add(this.brian);
    this.pos = new THREE.Vector3(0, 0, 8);
    this.vel = new THREE.Vector3();

    // the plate
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.38, 0.06, 22),
      new THREE.MeshStandardMaterial({ color: 0xf2f2f8, roughness: 0.25, metalness: 0.25 })
    );
    plate.rotation.x = Math.PI / 2;
    plate.position.set(0, -0.62, 0.12);
    this.brian.userData.parts.armR.add(plate);
    this.plate = plate;

    ctx.ui.showHud(true);
    ctx.ui.showTouch(true);
    ctx.ui.setChapterTag('CH.2 — THE ARENA OF UNREASONABLE ENEMIES');
    ctx.ui.setObjective('Survive 5 waves');
    ctx.audio.playMusic('ch2');

    await new Promise((res) => ctx.ui.say(STORY.ch2Intro, res));
    this.phase = 'wave';
    this.startWave(1);
  }

  buildArena() {
    const scene = this.scene;
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_R, ARENA_R, 1, 64),
      new THREE.MeshStandardMaterial({ color: 0x6d5c85, roughness: 0.92 })
    );
    floor.position.y = -0.5;
    floor.receiveShadow = true;
    scene.add(floor);

    // checker rings
    for (let r = 4; r < ARENA_R; r += 4) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.08, r + 0.08, 64),
        new THREE.MeshBasicMaterial({ color: 0xb49ce0, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      scene.add(ring);
    }
    const emblem = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.4, 48),
      new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    emblem.rotation.x = -Math.PI / 2;
    emblem.position.y = 0.015;
    scene.add(emblem);

    // wall
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_R + 0.6, ARENA_R + 0.6, 7, 64, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x4a3a63, roughness: 0.9, side: THREE.BackSide })
    );
    wall.position.y = 3.5;
    scene.add(wall);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const p = makeBlock(0.5, 7, 0.5, 0xa07fd0);
      p.position.set(Math.sin(a) * (ARENA_R + 0.55), 3.5, Math.cos(a) * (ARENA_R + 0.55));
      scene.add(p);
      const l = new THREE.PointLight(i % 2 ? 0xff4fd8 : 0x3ef2ff, 1.5, 20);
      l.position.set(Math.sin(a) * (ARENA_R - 0.4), 5.4, Math.cos(a) * (ARENA_R - 0.4));
      scene.add(l);
    }

    // pillars
    this.pillars = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const x = Math.sin(a) * 10.5, z = Math.cos(a) * 10.5;
      const p = makeBlock(1.8, 5.5, 1.8, 0x7d68a0);
      p.position.set(x, 2.75, z);
      p.castShadow = true; p.receiveShadow = true;
      scene.add(p);
      const cap = makeBlock(2.3, 0.4, 2.3, 0xb08fe0);
      cap.position.set(x, 5.6, z);
      scene.add(cap);
      this.pillars.push({ x, z, r: 1.4 });
    }

    // torches
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const l = new THREE.PointLight(0xffb04d, 1.8, 18);
      l.position.set(Math.sin(a) * 15.5, 2.4, Math.cos(a) * 15.5);
      scene.add(l);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }));
      f.position.copy(l.position);
      scene.add(f);
      this.ambient.push(f);
    }
  }

  /* ------------------------------ waves ------------------------------ */
  startWave(n) {
    this.wave = n;
    this.enemies.forEach((e) => this.scene.remove(e.obj));
    this.enemies.length = 0;
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles.length = 0;
    this.waveBanner = 2.2;
    this.ctx.ui.banner(`WAVE ${n}`, n === 5 ? 'THE COMMITTEE\u2019S FAVOURITE' : '');
    this.ctx.audio.sfx('ui');
    const spawns = {
      1: [['grumble', 4]],
      2: [['grumble', 3], ['wobble', 2]],
      3: [['grumble', 2], ['wobble', 2], ['siren', 1]],
      4: [['wobble', 3], ['siren', 2], ['spencer', 1]],
      5: [['christopher', 1], ['grumble', 2]],
    }[n] || [['grumble', 3]];
    let i = 0;
    for (const [kind, count] of spawns) {
      for (let k = 0; k < count; k++) {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        const r = kind === 'christopher' ? 8 : 12 + Math.random() * 3;
        this.spawnEnemy(kind, Math.sin(a) * r, Math.cos(a) * r, kind === 'christopher' ? 0.4 : 0);
        i++;
      }
    }
    if (n === 5) {
      this.boss = this.enemies.find((e) => e.kind === 'christopher');
      this.ctx.ui.showBoss('CHRISTOPHER \u2014 THE COMMITTEE\u2019S FAVOURITE');
    }
  }

  spawnEnemy(kind, x, z, delay = 0) {
    const def = TYPES[kind];
    const obj = makeEnemy(kind, def.color);
    obj.scale.setScalar(def.size);
    obj.position.set(x, 0, z);
    this.scene.add(obj);
    const e = {
      kind, def, obj, hp: def.hp, x, z, vx: 0, vz: 0, hitCd: 0, atkCd: rand(1.5, 3),
      stagger: 0, telegraph: 0, dead: false, delay, phase: rand(0, 6), taunt: 0, flash: 0,
    };
    this.enemies.push(e);
    return e;
  }

  /* ------------------------------ update ------------------------------ */
  update(dt, t) {
    this.time = t;
    if (this.phase === 'idle' || this.phase === 'dead') { this.updateCamera(dt); return; }
    const { input, ui, audio } = this.ctx;

    this.updatePlayer(dt, t);
    this.updateEnemies(dt, t);
    this.updateProjectiles(dt);
    this.updateCards(dt);
    this.updatePops(dt);
    this.updateCamera(dt);
    this.updateHud(dt);

    if (this.waveBanner > 0) this.waveBanner -= dt;

    if (this.enemies.length === 0 && this.phase === 'wave') {
      this.onWaveClear();
    }
  }

  updatePlayer(dt, t) {
    const { input, audio, ui } = this.ctx;
    if (this.dead) return;

    const ax = input.axis();
    // world-relative: up = -z
    const speed = 6.4;
    const tvx = ax.x * speed, tvz = -ax.y * speed;
    this.vel.x = damp(this.vel.x, tvx, 16, dt);
    this.vel.z = damp(this.vel.z, tvz, 16, dt);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // walls
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > ARENA_R - 0.8) {
      const k = (ARENA_R - 0.8) / r;
      this.pos.x *= k; this.pos.z *= k;
    }
    // pillars
    for (const p of this.pillars) {
      const dx = this.pos.x - p.x, dz = this.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < p.r + 0.45 && d > 0.001) {
        this.pos.x = p.x + (dx / d) * (p.r + 0.45);
        this.pos.z = p.z + (dz / d) * (p.r + 0.45);
      }
    }

    // auto-aim at nearest enemy for the attack
    const target = this.nearestEnemy(7.5);
    if (target) {
      const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
      this.facing = dampAngle(this.facing, want, 16, dt);
    } else if (Math.hypot(this.vel.x, this.vel.z) > 0.6) {
      this.facing = dampAngle(this.facing, Math.atan2(this.vel.x, this.vel.z), 9, dt);
    }

    // dodge
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    if (input.pressed('jump') && this.dodgeCd <= 0 && !this.dead) {
      this.dodgeCd = 1.05;
      this.invuln = 0.42;
      let dx = this.vel.x, dz = this.vel.z;
      if (Math.hypot(dx, dz) < 0.5) { dx = Math.sin(this.facing); dz = Math.cos(this.facing); }
      const l = Math.hypot(dx, dz);
      this.vel.x = (dx / l) * 15; this.vel.z = (dz / l) * 15;
      audio.sfx('jump');
    }

    // attack
    this.attackCd = Math.max(0, this.attackCd - dt);
    if (input.pressed('action') && this.attackCd <= 0) {
      this.attackCd = 0.34;
      this.swing = 1;
      this.combo++;
      this.comboTimer = 2.2;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      audio.sfx('swing');
      this.doSwing();
    }
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 4.4);

    // throw a GAME OVER
    if (input.pressed('special') && this.cardsLeft > 0) {
      this.cardsLeft--;
      const dir = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
      const mesh = makeGameOverCard();
      mesh.position.set(this.pos.x, 1.2, this.pos.z);
      this.scene.add(mesh);
      this.cards.push({ mesh, vel: dir.multiplyScalar(13), life: 2.4, spin: rand(-8, 8) });
      audio.sfx('throw');
      ui.toast(`GAME OVER x${this.cardsLeft}`);
    }

    this.invuln = Math.max(0, this.invuln - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.combo = 0;

    // model
    this.brian.position.copy(this.pos);
    this.brian.rotation.y = this.facing;
    animateHumanoid(this.brian, dt, {
      speed: Math.hypot(this.vel.x, this.vel.z) / 6.4,
      t,
      attack: this.swing,
    });
    if (this.invuln > 0) this.brian.visible = Math.floor(t * 22) % 2 === 0;
    else this.brian.visible = true;
  }

  doSwing() {
    const { audio, ui } = this.ctx;
    const finisher = this.combo % 3 === 0;
    const range = finisher ? 3.4 : 2.7;
    const arc = finisher ? 1.9 : 1.25;
    let hits = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - this.pos.x, dz = e.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > range + e.def.size * 0.4) continue;
      const ang = Math.atan2(dx, dz);
      if (Math.abs(angleDiff(ang, this.facing)) > arc) continue;
      this.damageEnemy(e, finisher ? 2 : 1, !finisher);
      hits++;
    }
    if (hits > 0) {
      audio.sfx('hit');
      this.shake = finisher ? 0.55 : 0.22;
      this.ctx.ui.flash(0.16, '#ffffff');
      if (finisher) audio.sfx('gameover');
    }
  }

  damageEnemy(e, amount, chip = true) {
    if (e.dead) return;
    const boss = e.def.boss;
    if (boss && e.stagger <= 0) {
      // armoured
      this.pop(e.x, 1.5, e.z, 'BLOCKED', '#8fd8ff');
      this.ctx.audio.sfx('swing');
      return;
    }
    const mult = boss && e.stagger > 0 ? 2 : 1;
    e.hp -= amount * mult;
    e.flash = 0.16;
    this.pop(e.x, 1.4, e.z, String(amount * mult), boss ? '#ffc23d' : '#ffffff');
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    e.dead = true;
    this.kills++;
    this.ctx.save.stats.kills = this.kills;
    this.ctx.audio.sfx('gameover');
    this.ctx.ui.flash(0.3, e.def.boss ? '#ffc23d' : '#ff4fd8');
    this.pop(e.x, 1.4, e.z, e.def.boss ? 'PROTAGONIST DOWN' : 'GAME OVER', e.def.boss ? '#ffc23d' : '#ff4fd8');
    // death effect: the cube flattens into a GAME OVER card then bursts
    const card = makeGameOverCard();
    card.position.set(e.x, 1.0, e.z);
    card.rotation.x = -Math.PI / 2;
    this.scene.add(card);
    this.scene.remove(e.obj);
    const idx = this.enemies.indexOf(e);
    if (idx >= 0) this.enemies.splice(idx, 1);
    if (e.def.split) {
      for (let i = 0; i < 2; i++) {
        const s = this.spawnEnemy('wobble', e.x + rand(1.2, -1.2), e.z + rand(1.2, -1.2));
        s.obj.scale.setScalar(0.55);
        s.hp = 1;
        s.def = { ...e.def, hp: 1, size: 0.55, split: false };
      }
    }
    if (e.def.boss) {
      this.boss = null;
      this.ctx.ui.hideBoss();
      this.ctx.ui.banner('CHRISTOPHER HAS BEEN DELETED', 'the committee is furious');
    }
    setTimeout(() => this.scene.remove(card), 900);
  }

  nearestEnemy(range) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  updateEnemies(dt, t) {
    const { audio, ui } = this.ctx;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) continue;
      if (e.delay > 0) { e.delay -= dt; e.obj.scale.setScalar(0.01); continue; }
      e.obj.scale.setScalar(e.def.size);
      e.flash = Math.max(0, e.flash - dt);
      const dx = this.pos.x - e.x, dz = this.pos.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d, nz = dz / d;

      let tx = 0, tz = 0;
      if (e.stagger > 0) {
        e.stagger -= dt;
        e.obj.rotation.z = Math.sin(t * 14) * 0.12;
        e.obj.position.y = 0;
      } else {
        e.obj.rotation.z = 0;
        if (e.def.ranged) {
          // keep distance
          const want = d < 8 ? -1 : d > 11 ? 1 : 0;
          tx = nx * want; tz = nz * want;
          tx += -nz * Math.sin(t * 0.8 + e.phase) * 0.5;
          tz += nx * Math.sin(t * 0.8 + e.phase) * 0.5;
          e.atkCd -= dt;
          if (e.atkCd <= 0 && d < 15) {
            e.atkCd = 2.1;
            this.fireOrb(e.x, 1.1, e.z, nx * 7, nz * 7, 0x4aa8ff);
          }
        } else if (e.def.boss) {
          this.bossAI(e, dt, t, nx, nz, d);
        } else {
          tx = nx; tz = nz;
          if (e.kind === 'wobble') {
            tx += Math.sin(t * 6 + e.phase) * 0.6;
            tz += Math.cos(t * 5.3 + e.phase) * 0.6;
          }
          e.atkCd -= dt;
          if (d < 1.5 && e.atkCd <= 0) {
            e.atkCd = 1.1;
            this.hurtPlayer(e.def.dmg);
            audio.sfx('hurt');
          }
        }
      }

      // separation
      for (const o of this.enemies) {
        if (o === e || o.dead) continue;
        const ox = e.x - o.x, oz = e.z - o.z;
        const od = Math.hypot(ox, oz);
        const minD = (e.def.size + o.def.size) * 0.72;
        if (od < minD && od > 0.001) {
          tx += (ox / od) * 1.4; tz += (oz / od) * 1.4;
        }
      }
      // pillars
      for (const p of this.pillars) {
        const px = e.x - p.x, pz = e.z - p.z;
        const pd = Math.hypot(px, pz);
        if (pd < p.r + 0.8 && pd > 0.001) { tx += (px / pd) * 2; tz += (pz / pd) * 2; }
      }
      // arena wall
      const rr = Math.hypot(e.x, e.z);
      if (rr > ARENA_R - 1.6) { tx -= (e.x / rr) * 2.2; tz -= (e.z / rr) * 2.2; }

      const tl = Math.hypot(tx, tz) || 1;
      const sp = e.stagger > 0 ? 0 : e.def.speed;
      e.x += (tx / tl) * sp * dt;
      e.z += (tz / tl) * sp * dt;
      e.obj.position.set(e.x, e.def.boss ? Math.abs(Math.sin(t * 6)) * 0.06 : 0, e.z);
      e.obj.rotation.y = Math.atan2(dx, dz);
      e.obj.userData.body.rotation.z = Math.sin(t * 6 + e.phase) * 0.07;

      // taunts
      e.taunt -= dt;
      if (e.taunt <= 0 && !e.def.boss) {
        e.taunt = rand(6, 13);
        this.say(e.x, 1.9, e.z, pick(TAUNTS));
      }
    }
  }

  bossAI(e, dt, t, nx, nz, d) {
    const { audio } = this.ctx;
    e.state = e.state || 'approach';
    e.atkCd -= dt;
    if (e.telegraph > 0) {
      e.telegraph -= dt;
      e.obj.userData.body.material[4].emissive.setHex(0x550000);
      if (e.telegraph <= 0) {
        // lunge hitbox
        const range = 4.2;
        for (const p of this.enemies) { /* keep others out of the way */ }
        if (d < range) {
          this.hurtPlayer(e.def.dmg);
          audio.sfx('roar');
        }
        e.stagger = 2.3;
        e.state = 'stagger';
      }
      return;
    }
    if (e.stagger > 0) {
      e.stagger -= dt;
      e.obj.userData.body.material[4].emissive.setHex(0x331100);
      if (e.stagger <= 0) e.state = 'approach';
      return;
    }
    e.obj.userData.body.material[4].emissive.setHex(0x000000);
    // approach, then telegraph a big swing
    if (d > 3.0) {
      e.x += nx * e.def.speed * dt;
      e.z += nz * e.def.speed * dt;
    }
    if (d < 4.6 && e.atkCd <= 0) {
      e.atkCd = 2.6;
      e.telegraph = 0.75;
      audio.sfx('ui');
    }
    // ranged fan
    e.rangedCd = (e.rangedCd || 4) - dt;
    if (e.rangedCd <= 0) {
      e.rangedCd = 5.5;
      for (let i = -1; i <= 1; i++) {
        const a = Math.atan2(nx, nz) + i * 0.28;
        this.fireOrb(e.x, 1.4, e.z, Math.sin(a) * 8, Math.cos(a) * 8, 0xffc23d);
      }
    }
  }

  fireOrb(x, y, z, vx, vz, color) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    const light = new THREE.PointLight(color, 1.4, 5);
    mesh.add(light);
    this.projectiles.push({ mesh, vx, vz, life: 4, dmg: 8 });
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.position.y += Math.sin(this.time * 9) * 0.01;
      p.life -= dt;
      const d = Math.hypot(p.mesh.position.x - this.pos.x, p.mesh.position.z - this.pos.z);
      if (d < 0.75 && this.invuln <= 0 && !this.dead) {
        this.hurtPlayer(p.dmg);
        p.life = 0;
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateCards(dt) {
    for (let i = this.cards.length - 1; i >= 0; i--) {
      const c = this.cards[i];
      c.mesh.position.addScaledVector(c.vel, dt);
      c.vel.y -= 3.2 * dt;
      c.mesh.rotation.z += c.spin * dt;
      c.mesh.rotation.x += c.spin * 0.6 * dt;
      c.life -= dt;
      // hit an enemy
      let hit = null;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - c.mesh.position.x, e.z - c.mesh.position.z);
        if (d < 1.1 && Math.abs(c.mesh.position.y - 0.9) < 1.4) { hit = e; break; }
      }
      if (hit) {
        this.ctx.audio.sfx('gameover');
        this.ctx.ui.flash(0.55, '#ff4d6d');
        this.pop(hit.x, 1.6, hit.z, 'DELETED', '#ff4d6d');
        if (hit.def.boss) {
          hit.stagger = 4.4;
          hit.telegraph = 0;
          this.pop(hit.x, 2.0, hit.z, 'STAGGERED!', '#ffc23d');
        } else {
          this.killEnemy(hit);
        }
        c.life = 0;
      }
      if (c.life <= 0 || c.mesh.position.y < -1) {
        this.scene.remove(c.mesh);
        this.cards.splice(i, 1);
      }
    }
  }

  hurtPlayer(dmg) {
    if (this.invuln > 0 || this.dead) return;
    this.hp -= dmg;
    this.invuln = 0.6;
    this.combo = 0;
    this.ctx.ui.flash(0.35, '#ff2d55');
    this.shake = 0.7;
    this.ctx.audio.sfx('hurt');
    this.pop(this.pos.x, 2.2, this.pos.z, '-' + dmg, '#ff4d6d');
    if (this.hp <= 0) this.onDeath();
  }

  onDeath() {
    this.dead = true;
    this.phase = 'dead';
    this.ctx.audio.sfx('die');
    this.ctx.ui.flash(0.9, '#ff0022');
    this.ctx.ui.banner('GAME OVER', 'the committee re-uses this screen');
    setTimeout(() => {
      if (this.phase !== 'dead') return;
      this.hp = this.maxHp;
      this.dead = false;
      this.invuln = 1.2;
      this.startWave(this.wave);
      this.phase = 'wave';
    }, 2200);
  }

  async onWaveClear() {
    this.phase = 'intermission';
    this.ctx.ui.hideBoss();
    this.ctx.audio.sfx('win');
    this.hp = Math.min(this.maxHp, this.hp + 18);
    this.cardsLeft = Math.min(this.maxCards, this.cardsLeft + 1);
    if (this.wave >= 5) { this.onChapterComplete(); return; }
    this.ctx.ui.banner(`WAVE ${this.wave} CLEARED`, '+1 GAME OVER · +18 HP');
    await new Promise((r) => setTimeout(r, 2200));
    if (this.phase !== 'intermission') return;
    if (this.wave === 2) {
      this.phase = 'dialogue';
      await new Promise((res) => this.ctx.ui.say(STORY.ch2Mid, res));
    }
    if (this.wave === 4) {
      this.phase = 'dialogue';
      await new Promise((res) => this.ctx.ui.say(STORY.ch2Boss, res));
    }
    this.phase = 'wave';
    this.startWave(this.wave + 1);
  }

  async onChapterComplete() {
    this.phase = 'clear';
    this.ctx.ui.banner('ARENA CLEARED', 'the plate rests');
    this.ctx.audio.playMusic('menu');
    await new Promise((res) => this.ctx.ui.say(STORY.ch2Outro, res));
    this.ctx.game.completeChapter(2);
  }

  /* ------------------------------ helpers ------------------------------ */
  pop(x, y, z, text, color = '#ffffff') {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textTexture(text, { w: 256, h: 96, fg: color, font: 'bold 52px "Bungee",sans-serif', glow: 'rgba(0,0,0,.85)' }),
      transparent: true, depthTest: false,
    }));
    spr.scale.set(2.2, 0.82, 1);
    spr.position.set(x, y, z);
    this.scene.add(spr);
    this.pops.push({ spr, life: 1.1 });
  }
  say(x, y, z, text) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textTexture(text, { w: 512, h: 96, fg: '#ffffff', font: 'bold 44px "Bungee",sans-serif', glow: 'rgba(0,0,0,.9)' }),
      transparent: true, depthTest: false,
    }));
    spr.scale.set(3.4, 0.64, 1);
    spr.position.set(x, y, z);
    this.scene.add(spr);
    this.pops.push({ spr, life: 2.4 });
  }
  updatePops(dt) {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.life -= dt;
      p.spr.position.y += dt * 0.9;
      p.spr.material.opacity = Math.min(1, p.life * 1.6);
      if (p.life <= 0) {
        this.scene.remove(p.spr);
        p.spr.material.map?.dispose?.();
        p.spr.material.dispose();
        this.pops.splice(i, 1);
      }
    }
  }

  updateCamera(dt) {
    const tx = this.pos.x, tz = this.pos.z;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const sh = this.shake * this.shake;
    this.camera.position.x = damp(this.camera.position.x, tx, 6, dt);
    const ds = this.ctx.engine.camDistScale || 1;
    this.camera.position.y = damp(this.camera.position.y, 10.8 * ds, 4, dt) + (Math.random() - 0.5) * sh * 1.6;
    this.camera.position.z = damp(this.camera.position.z, tz + 9.2 * ds, 6, dt) + (Math.random() - 0.5) * sh * 1.6;
    this.camera.lookAt(tx, 1.1, tz - 3.4);
  }

  updateHud(dt) {
    const { ui } = this.ctx;
    ui.setStats([
      { icon: '❤️', type: 'hp', value: this.hp, max: this.maxHp },
      { icon: '💀', value: `GAME OVER x${this.cardsLeft}` },
      { icon: '☠', value: `KILLS ${this.kills}` },
    ]);
    ui.setCombo(this.combo);
    if (this.boss) ui.setBossHp((this.boss.hp / this.boss.def.hp) * 100);
  }

  exit() {
    this.ctx.audio.stopMusic();
    this.ctx.ui.hideBoss();
    this.ctx.ui.setCombo(0);
  }
}


