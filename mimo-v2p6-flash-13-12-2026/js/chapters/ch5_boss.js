/* =========================================================================
   CHAPTER 5 — CHAIRMAN CLUCKINGTON : three-phase mech-chicken boss
   ========================================================================= */
import * as THREE from 'three';
import { PAL, Particles, makePigeon, makeChicken, makeMechBoss, makeBuilding, makeBarrier, glow, ring, animateCharacter } from '../art.js';
import { makeActor, moveActor, hit2 } from '../physics.js';
import { clamp, damp, rand, randInt, TAU, clamp01 } from '../core.js';

const ARENA = 22;
const MAX_HP = 260;

export function createChapter(ctx) {
  const { ui, audio, input, stats } = ctx;
  let scene, camera, particles, actor;
  let boss, boxes = [], minions = [], shots = [], eggs = [], rings = [], telegraphs = [], sweeps = [];
  let phase = 1, bstate = 'intro', bstateT = 0, bAttackCd = 2.2;
  let dashCd = 0, dashT = 0, invT = 0, fireCd = 0, finished = false, time = 0;
  let camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let minionT = 8, playerRing, stretchK = 0;
  const TMP = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3();

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x150f38);
    scene.fog = new THREE.Fog(0x2a1b52, 70, 240);
    camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, .1, 500);
    particles = new Particles(1100); scene.add(particles.points); ctx.particles = particles;

    scene.add(new THREE.HemisphereLight(0x9d8bff, 0x241a4a, .9));
    const dir = new THREE.DirectionalLight(0xffc9a0, 1.3);
    dir.position.set(26, 50, 20);
    dir.castShadow = ctx.shadows;
    if (ctx.shadows) {
      dir.shadow.mapSize.set(1024, 1024);
      const c = dir.shadow.camera; c.left = -40; c.right = 40; c.top = 40; c.bottom = -40; c.near = 1; c.far = 150;
      dir.shadow.bias = -.0016;
    }
    scene.add(dir, dir.target);

    /* floor */
    const deck = new THREE.Mesh(new THREE.CircleGeometry(240, 48), new THREE.MeshLambertMaterial({ color: 0x171336 }));
    deck.rotation.x = -Math.PI / 2; deck.position.y = -1.6; scene.add(deck);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 2, 56), new THREE.MeshLambertMaterial({ color: 0x36305e }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const rim = ring(0xff3b5c, ARENA, .03); rim.position.y = .05; rim.material.opacity = .85; scene.add(rim);
    const grid = new THREE.GridHelper(ARENA * 2, 22, 0x5b4fa8, 0x3c3478);
    grid.material.transparent = true; grid.material.opacity = .35; grid.position.y = .02;
    scene.add(grid);

    /* pillars (cover) */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7, 8), new THREE.MeshLambertMaterial({ color: 0x4a4380, flatShading: true }));
      p.position.set(sx * 11, 3.5, sz * 8); p.castShadow = true; scene.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3, .5, 3), new THREE.MeshLambertMaterial({ color: 0x5b52a0, flatShading: true }));
      cap.position.set(sx * 11, 7.2, sz * 8); scene.add(cap);
      boxes.push(new THREE.Box3(new THREE.Vector3(sx * 11 - 1.2, 0, sz * 8 - 1.2), new THREE.Vector3(sx * 11 + 1.2, 8, sz * 8 + 1.2)));
    }

    /* city backdrop */
    const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(777);
    for (let i = 0; i < 34; i++) {
      const a = rng() * TAU, r = 46 + rng() * 90;
      const h = 16 + rng() * 54;
      const b = makeBuilding(9 + rng() * 10, h, 9 + rng() * 10, new THREE.Color().setHSL(.66 + rng() * .09, .4, .22 + rng() * .16), i * 31 + 5, .45);
      b.position.set(Math.cos(a) * r, -8, Math.sin(a) * r);
      scene.add(b);
    }
    const moon = glow(0xc9d8ff, 60, .45); moon.position.set(-70, 60, -160); scene.add(moon);

    /* player */
    actor = makeActor(0, 0, 14, .6, 1.15);
    actor.mesh = makePigeon();
    actor.mesh.scale.setScalar(1.3);
    actor.mesh.position.set(0, 0, 14);
    scene.add(actor.mesh);
    playerRing = ring(0x8bff3f, 1.5, .17);
    playerRing.position.set(0, .07, 14);
    playerRing.material.opacity = .95;
    scene.add(playerRing);

    /* boss */
    const m = makeMechBoss();
    m.position.set(0, 0, -10);
    m.scale.setScalar(.92);
    scene.add(m);
    boss = {
      mesh: m, hp: MAX_HP, maxHp: MAX_HP, y: 0, yaw: Math.PI,
      state: 'intro', stateT: 1.4, targetY: 0, walkPhase: 0,
      parts: m.userData.parts, coreHit: 0, rage: 0
    };

    boxes = boxes.concat([
      new THREE.Box3(new THREE.Vector3(-ARENA - 2, 0, -ARENA - 2), new THREE.Vector3(ARENA + 2, 6, -ARENA)),
      new THREE.Box3(new THREE.Vector3(-ARENA - 2, 0, ARENA), new THREE.Vector3(ARENA + 2, 6, ARENA + 2)),
      new THREE.Box3(new THREE.Vector3(-ARENA - 2, 0, -ARENA - 2), new THREE.Vector3(-ARENA, 6, ARENA + 2)),
      new THREE.Box3(new THREE.Vector3(ARENA, 0, -ARENA - 2), new THREE.Vector3(ARENA + 2, 6, ARENA + 2))
    ]);

    minions = []; shots = []; eggs = []; rings = []; telegraphs = []; sweeps = [];
    phase = 1; bstate = 'intro'; bstateT = 1.4; bAttackCd = 2.4;
    dashCd = 0; dashT = 0; invT = 0; fireCd = 0; finished = false; time = 0; minionT = 9;

    ui.showBoss('CHAIRMAN CLUCKINGTON');
    ui.bossHp(1);

    camPos.set(0, 15, 34);
    camera.position.copy(camPos);
    camera.lookAt(0, 3, 0);
  }

  /* ------------------------------------------------------------ boss AI -- */
  function bossThink(dt) {
    const bx = boss.mesh.position.x, bz = boss.mesh.position.z;
    const px = actor.pos.x, pz = actor.pos.z;
    const dx = px - bx, dz = pz - bz;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist;

    boss.stateT -= dt;
    bAttackCd -= dt;

    /* face player */
    const wantYaw = Math.atan2(dx, dz);
    let yd = ((wantYaw - boss.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    boss.yaw += yd * Math.min(1, dt * 3.2);
    boss.mesh.rotation.y = boss.yaw;

    const flying = phase === 2;

    switch (boss.state) {
      case 'intro':
        if (boss.stateT <= 0) { boss.state = 'idle'; boss.stateT = 1.4; }
        break;

      case 'idle': {
        /* locomotion */
        const spd = phase === 3 ? 4.4 : phase === 1 ? 2.6 : 3.2;
        if (flying) {
          boss.targetY = 6.5 + Math.sin(time * 1.4) * .6;
          // circle strafe
          const tang = .7;
          boss.mesh.position.x += (-nz * tang + nx * .45) * spd * dt;
          boss.mesh.position.z += (nx * tang + nz * .45) * spd * dt;
        } else {
          boss.targetY = 0;
          if (dist > 7) { boss.mesh.position.x += nx * spd * dt; boss.mesh.position.z += nz * spd * dt; }
          else if (dist < 4.5) { boss.mesh.position.x -= nx * spd * .5 * dt; boss.mesh.position.z -= nz * spd * .5 * dt; }
        }
        const br = Math.hypot(boss.mesh.position.x, boss.mesh.position.z);
        if (br > ARENA - 3) {
          boss.mesh.position.x *= (ARENA - 3) / br;
          boss.mesh.position.z *= (ARENA - 3) / br;
        }

        if (boss.stateT <= 0 || (bAttackCd <= 0 && dist < 30)) chooseAttack();
        break;
      }

      case 'tell_stomp': {
        const k = 1 - clamp01(boss.stateT / .85);
        boss.targetY = (flying ? 6.5 : 0) + Math.sin(k * Math.PI) * .8;
        boss.parts.torso.scale.y = 1 + k * .14;
        if (boss.stateT <= 0) {
          boss.parts.torso.scale.y = 1;
          doStomp();
          boss.state = 'idle'; boss.stateT = phase === 3 ? .7 : 1.5;
          bAttackCd = phase === 3 ? 1.3 : 2.4;
        }
        break;
      }

      case 'tell_eggs':
        boss.parts.headG.rotation.x = -.5 * (1 - boss.stateT / .7);
        if (boss.stateT <= 0) {
          boss.parts.headG.rotation.x = 0;
          doEggs(phase === 3 ? 5 : 3);
          boss.state = 'idle'; boss.stateT = 1.4;
          bAttackCd = phase === 3 ? 1.6 : 2.6;
        }
        break;

      case 'tell_sweep':
        if (boss.stateT <= 0) {
          startSweep();
          boss.state = 'idle'; boss.stateT = 1.6;
          bAttackCd = 3.2;
        }
        break;

      case 'tell_bombs':
        if (boss.stateT <= 0) {
          doBombs(phase === 3 ? 5 : 4);
          boss.state = 'idle'; boss.stateT = 1.3;
          bAttackCd = 2.4;
        }
        break;
    }

    /* smooth height */
    boss.mesh.position.y = damp(boss.mesh.position.y, boss.targetY, 4, dt);
    boss.walkPhase += dt * (phase === 3 ? 9 : 6);

    /* legs / wings animation */
    const legs = boss.parts.legs;
    const walkAmp = flying ? .5 : .35;
    legs.forEach((l, i) => {
      const s = Math.sin(boss.walkPhase + i * Math.PI);
      l.hip.rotation.x = flying ? -.5 + Math.sin(time * 6 + i * Math.PI) * .3 : s * walkAmp;
      l.knee.rotation.x = flying ? .9 : Math.max(0, -s) * .7;
      l.ankle.rotation.x = flying ? -.4 : -s * .2;
    });
    boss.parts.wings.forEach((w, i) => {
      const s = i ? -1 : 1;
      w.rotation.z = flying ? Math.sin(time * 12) * .35 * s + s * .4 : Math.sin(time * 3) * .05 * s;
      w.rotation.y = flying ? 0 : Math.sin(time * 3 + i) * .06;
    });
    boss.parts.core.material.color.setHex(phase === 2 ? 0xffffff : 0x7dfbff);
    boss.parts.coreGlow.material.opacity = phase === 2 ? .95 : .6 + Math.sin(time * 6) * .2;
    if (boss.coreHit > 0) {
      boss.coreHit -= dt;
      boss.parts.core.scale.setScalar(1 + Math.sin(boss.coreHit * 40) * .3);
    } else boss.parts.core.scale.setScalar(1);
  }

  function chooseAttack() {
    const r = Math.random();
    if (phase === 1) {
      if (r < .45) { boss.state = 'tell_stomp'; boss.stateT = .85; }
      else if (r < .8) { boss.state = 'tell_eggs'; boss.stateT = .7; }
      else { boss.state = 'tell_sweep'; boss.stateT = 1.0; }
    } else if (phase === 2) {
      if (r < .5) { boss.state = 'tell_bombs'; boss.stateT = .8; }
      else { boss.state = 'tell_sweep'; boss.stateT = 1.0; }
    } else {
      if (r < .4) { boss.state = 'tell_stomp'; boss.stateT = .7; }
      else if (r < .75) { boss.state = 'tell_eggs'; boss.stateT = .6; }
      else { boss.state = 'tell_bombs'; boss.stateT = .7; }
    }
  }

  function doStomp() {
    audio.sfx('stomp');
    ctx.shake(.85);
    particles.spawn({ x: boss.mesh.position.x, y: .5, z: boss.mesh.position.z, count: 40, color: 0xffd166, speed: 12, life: .8, size: 24 });
    const count = phase === 3 ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const r = ring(0xffd166, 2, .22);
      r.position.set(boss.mesh.position.x, .12, boss.mesh.position.z);
      scene.add(r);
      rings.push({ mesh: r, t: -i * .45, speed: 17, max: 26, dmg: false });
    }
  }

  function doEggs(count) {
    audio.sfx('throw');
    boss.parts.headG.rotation.x = -.3;
    for (let i = 0; i < count; i++) {
      const spread = count > 3 ? 4.5 : 3;
      const tx = actor.pos.x + rand(-spread, spread);
      const tz = actor.pos.z + rand(-spread, spread);
      const egg = new THREE.Mesh(new THREE.SphereGeometry(.5, 9, 7), new THREE.MeshLambertMaterial({ color: 0xfff3d6, flatShading: true }));
      egg.scale.y = 1.3;
      egg.position.set(boss.mesh.position.x, boss.mesh.position.y + 6, boss.mesh.position.z);
      const gl = glow(0xffe9a0, 2.4, .7); egg.add(gl);
      scene.add(egg);
      const tg = ring(0xff4d5e, 2.6, .3);
      tg.position.set(tx, .08, tz); tg.material.opacity = .55;
      scene.add(tg);
      telegraphs.push({ mesh: tg, t: .85 + i * .12, tx, tz });
      eggs.push({ mesh: egg, tx, tz, t: 0, dur: .85 + i * .12, y0: egg.position.y, boom: false });
    }
  }

  function doBombs(count) {
    audio.sfx('alarm');
    for (let i = 0; i < count; i++) {
      const tx = i === 0 ? actor.pos.x : rand(-ARENA + 4, ARENA - 4);
      const tz = i === 0 ? actor.pos.z : rand(-ARENA + 4, ARENA - 4);
      const tg = ring(0xff4d5e, 3.4, .28);
      tg.position.set(tx, .08, tz); tg.material.opacity = .6;
      scene.add(tg);
      telegraphs.push({ mesh: tg, t: 1.1, tx, tz, blast: true, r: 4.2 });
    }
  }

  function startSweep() {
    audio.sfx('laser');
    const vertical = Math.random() < .5;
    const from = (Math.random() < .5 ? -1 : 1) * (ARENA + 6);
    const g = new THREE.Group();
    const geo = vertical
      ? new THREE.BoxGeometry(1.1, 2.6, ARENA * 2 + 12)
      : new THREE.BoxGeometry(ARENA * 2 + 12, 2.6, 1.1);
    const wall = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: 0xff3b5c, transparent: true, opacity: .8,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    wall.position.y = 1.3; g.add(wall);
    const core = new THREE.Mesh(
      vertical ? new THREE.BoxGeometry(.35, 3.4, ARENA * 2 + 12) : new THREE.BoxGeometry(ARENA * 2 + 12, 3.4, .35),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    core.position.y = 1.3; g.add(core);
    if (vertical) g.position.x = from; else g.position.z = from;
    scene.add(g);
    sweeps.push({ mesh: g, vertical, from, to: -from, t: 0, dur: (ARENA * 2 + 12) / 15, hit: false });
    ui.warn(phase === 2 ? 'LASER SWEEP — JUMP IT!' : 'SWEEP!', 1.2);
  }

  function spawnMinion() {
    const c = makeChicken({ color: 0xe8dcc4 });
    c.scale.setScalar(.75);
    const a = rand(0, TAU);
    c.position.set(Math.cos(a) * (ARENA - 3), 0, Math.sin(a) * (ARENA - 3));
    scene.add(c);
    minions.push({ mesh: c, hp: 6, speed: 4.6, t: rand(0, 9), r: .9 });
    audio.sfx('pop');
    ui.warn('THE BOARD SENDS ITS REGARDS', 1.4);
  }

  function damageBoss(amount, x, y, z) {
    if (finished) return;
    const mult = phase === 2 ? 2 : 1;
    boss.hp -= amount * mult;
    boss.coreHit = .25;
    audio.sfx('hit', { vol: .8 });
    particles.spawn({ x, y, z, count: 10, color: phase === 2 ? 0x7dfbff : 0xffd166, speed: 7, life: .45, size: 18 });
    ui.bossHp(clamp01(boss.hp / boss.maxHp));
    ctx.shake(.12);

    const frac = boss.hp / boss.maxHp;
    if (phase === 1 && frac <= .66) {
      phase = 2;
      boss.targetY = 6.5;
      bstateT = 0;
      boss.state = 'tell_bombs'; boss.stateT = 1.0;
      bAttackCd = 2.5;
      ui.warn('IMPOSSIBLE! MY QUARTERLY EARNINGS ARE PLUMMETING!', 2.6);
      audio.sfx('alarm');
      ctx.shake(.7);
      ui.flash('good');
      particles.spawn({ x: boss.mesh.position.x, y: 5, z: boss.mesh.position.z, count: 50, color: 0x7dfbff, speed: 12, life: .9, size: 24 });
    } else if (phase === 2 && frac <= .33) {
      phase = 3;
      boss.targetY = 0;
      boss.state = 'tell_stomp'; boss.stateT = .7;
      bAttackCd = 1.2;
      minionT = 5;
      ui.warn('EMERGENCY SHAREHOLDER MEETING! DEPLOY THE INTERN!', 2.6);
      audio.sfx('alarm');
      ctx.shake(.9);
      ui.flash('hit');
      scene.background = new THREE.Color(0x2a0d20);
      scene.fog.color.setHex(0x3a1024);
      for (let i = 0; i < 3; i++) doStomp();
      particles.spawn({ x: boss.mesh.position.x, y: 4, z: boss.mesh.position.z, count: 60, color: 0xff3b5c, speed: 14, life: 1, size: 26 });
    }

    if (boss.hp <= 0) killBoss();
  }

  function killBoss() {
    if (finished) return;
    finished = true;
    ui.hideBoss();
    audio.sfx('boom');
    ctx.shake(1.4);
    ui.flash('good');
    let blasts = 0;
    const iv = setInterval(() => {
      blasts++;
      audio.sfx('boom', { vol: .7 });
      ctx.shake(.7);
      const p = boss.mesh.position;
      particles.spawn({ x: p.x + rand(-4, 4), y: rand(1, 9), z: p.z + rand(-4, 4), count: 45, color: pick([0xffd166, 0xff4d5e, 0x37f7ff, 0xffffff]), speed: 15, life: 1.1, size: 30, gravity: -3 });
      if (blasts >= 6) {
        clearInterval(iv);
        boss.mesh.visible = false;
        particles.spawn({ x: boss.mesh.position.x, y: 5, z: boss.mesh.position.z, count: 140, color: 0xffd166, speed: 22, life: 1.6, size: 36, gravity: -4 });
        setTimeout(() => { if (finished) ctx.win(); }, 900);
      }
    }, 320);
  }

  function hurtPlayer(amount, sx, sz) {
    if (invT > 0 || finished) return;
    invT = 1.25;
    ctx.damage(amount);
    audio.sfx('hurt');
    ui.flash('hit');
    ctx.shake(.6);
    const dx = actor.pos.x - sx, dz = actor.pos.z - sz;
    const d = Math.hypot(dx, dz) || 1;
    actor.vel.x += dx / d * 11; actor.vel.z += dz / d * 11;
    actor.vel.y = Math.max(actor.vel.y, 5);
    particles.spawn({ x: actor.pos.x, y: 1, z: actor.pos.z, count: 20, color: 0xff4d5e, speed: 8, life: .6, size: 20 });
    if (ctx.health <= 0) { finished = true; ctx.lose('cluck'); }
  }

  /* ------------------------------------------------------------- update -- */
  function update(dt) {
    if (finished) return;
    time += dt;

    /* --- player movement --- */
    F.set(0, 0, -1); R.set(1, 0, 0);
    const ix = input.mx, iy = input.my;
    let vx = R.x * ix + F.x * iy, vz = R.z * ix + F.z * iy;
    const l = Math.hypot(vx, vz);
    if (l > 1) { vx /= l; vz /= l; }
    const speed = 9.6;
    actor.vel.x = damp(actor.vel.x, vx * speed, 12, dt);
    actor.vel.z = damp(actor.vel.z, vz * speed, 12, dt);

    if (input.aJust && (actor.onGround || actor.coyote > 0)) {
      actor.vel.y = 13.4;
      actor.coyote = 0;
      stretchK = .32;
      audio.sfx('jump');
      particles.spawn({ x: actor.pos.x, y: .2, z: actor.pos.z, count: 8, color: 0xc9d3e6, speed: 4, life: .35, size: 12 });
    }

    dashCd = Math.max(0, dashCd - dt);
    dashT = Math.max(0, dashT - dt);
    if (input.bJust && dashCd <= 0) {
      dashCd = 1.15; dashT = .32;
      const d = l > .2 ? [vx, vz] : [Math.sin(actor.mesh.rotation.y), Math.cos(actor.mesh.rotation.y)];
      actor.vel.x = d[0] * 26; actor.vel.z = d[1] * 26;
      audio.sfx('dash');
      particles.spawn({ x: actor.pos.x, y: .8, z: actor.pos.z, count: 16, color: 0x37f7ff, speed: 6, life: .4, size: 18, dir: { x: -d[0], y: .2, z: -d[1] } });
    }
    if (dashT > 0) invT = Math.max(invT, .06);

    moveActor(actor, dt, boxes, { gravity: 36, maxFall: 46 });
    const rr = Math.hypot(actor.pos.x, actor.pos.z);
    if (rr > ARENA - 1) { actor.pos.x *= (ARENA - 1) / rr; actor.pos.z *= (ARENA - 1) / rr; }
    if (actor.pos.y < -5) { actor.pos.set(0, 0, 14); actor.vel.set(0, 0, 0); }

    actor.mesh.position.set(actor.pos.x, actor.pos.y + .02, actor.pos.z);
    if (l > .1) {
      const target = Math.atan2(vx, vz);
      let d = ((target - actor.mesh.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
      actor.mesh.rotation.y += d * Math.min(1, dt * 14);
    }
    animateCharacter(actor.mesh, { t: time, speed: clamp01(Math.hypot(actor.vel.x, actor.vel.z) / speed), air: !actor.onGround, flap: !actor.onGround ? 1 : 0 });
    stretchK = damp(stretchK, 0, 9, dt);
    actor.mesh.scale.set(1.3, 1.3 * (1 + stretchK), 1.3);
    if (invT > 0) { invT -= dt; actor.mesh.visible = dashT > 0 || Math.floor(invT * 14) % 2 === 0; }
    else actor.mesh.visible = true;

    /* --- shooting (auto-aim at boss) --- */
    fireCd -= dt;
    const shooting = input.touchMode || input.mouse.down;
    if (shooting && fireCd <= 0 && !finished) {
      fireCd = .15;
      const bx = boss.mesh.position.x, by = boss.mesh.position.y + (phase === 2 ? 5.2 : 5), bz = boss.mesh.position.z;
      const ang = Math.atan2(bx - actor.pos.x, bz - actor.pos.z) + rand(-.05, .05);
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.3, 0), new THREE.MeshBasicMaterial({ color: 0x8bff3f }));
      m.position.set(actor.pos.x + Math.sin(ang) * .9, actor.pos.y + 1.1, actor.pos.z + Math.cos(ang) * .9);
      m.add(glow(0x8bff3f, 1.8, .85));
      scene.add(m);
      shots.push({ mesh: m, life: 2.2 });
      stats.seeds = (stats.seeds || 0) + 1;
      audio.sfx('shoot', { vol: .6 });
      // muzzle facing
      actor.mesh.rotation.y = ang;
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.life -= dt;
      const bx = boss.mesh.position.x, by = boss.mesh.position.y + (phase === 2 ? 5.2 : 5), bz = boss.mesh.position.z;
      const dx = bx - s.mesh.position.x, dy = by - s.mesh.position.y, dz = bz - s.mesh.position.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const sp = 46 * dt;
      s.mesh.position.x += dx / d * sp;
      s.mesh.position.y += dy / d * sp;
      s.mesh.position.z += dz / d * sp;
      s.mesh.rotation.x += dt * 9;
      const hitR = phase === 2 ? 3.6 : 3.4;
      if (d < hitR) {
        damageBoss(2, s.mesh.position.x, s.mesh.position.y, s.mesh.position.z);
        scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose();
        shots.splice(i, 1);
        continue;
      }
      if (s.life <= 0) {
        scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose();
        shots.splice(i, 1);
      }
    }

    /* --- minions --- */
    minionT -= dt;
    if (phase === 3 && minionT <= 0 && minions.length < 4) {
      minionT = 11;
      spawnMinion();
    }
    for (let i = minions.length - 1; i >= 0; i--) {
      const mo = minions[i];
      mo.t += dt;
      const dx = actor.pos.x - mo.mesh.position.x, dz = actor.pos.z - mo.mesh.position.z;
      const d = Math.hypot(dx, dz) || 1;
      mo.mesh.position.x += dx / d * mo.speed * dt;
      mo.mesh.position.z += dz / d * mo.speed * dt;
      mo.mesh.rotation.y = Math.atan2(dx, dz);
      animateCharacter(mo.mesh, { t: time * 2 + mo.t, speed: .9 });
      if (d < 1.5) hurtPlayer(1, mo.mesh.position.x, mo.mesh.position.z);
      /* minion shot-down: seeds pass through boss; check overlap with minions first */
      for (let j = shots.length - 1; j >= 0; j--) {
        const s = shots[j];
        if (Math.hypot(s.mesh.position.x - mo.mesh.position.x, s.mesh.position.z - mo.mesh.position.z) < 1.1 &&
          Math.abs(s.mesh.position.y - 1.1) < 1.6) {
          mo.hp -= 2;
          audio.sfx('hit');
          particles.spawn({ x: s.mesh.position.x, y: 1.2, z: s.mesh.position.z, count: 8, color: 0x8bff3f, speed: 5, life: .35, size: 14 });
          scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose();
          shots.splice(j, 1);
          if (mo.hp <= 0) {
            audio.sfx('splat');
            particles.spawn({ x: mo.mesh.position.x, y: 1, z: mo.mesh.position.z, count: 26, color: 0xfff6e8, speed: 8, life: .7, size: 20, gravity: -6 });
            scene.remove(mo.mesh);
            minions.splice(i, 1);
          }
          break;
        }
      }
      if (mo && minions[i] === mo && Math.hypot(mo.mesh.position.x, mo.mesh.position.z) > ARENA + 4) {
        scene.remove(mo.mesh); minions.splice(i, 1);
      }
    }

    /* --- boss --- */
    bossThink(dt);
    const bdist = Math.hypot(actor.pos.x - boss.mesh.position.x, actor.pos.z - boss.mesh.position.z);
    if (bdist < 4.2 && boss.mesh.position.y < 2 && invT <= 0) hurtPlayer(1, boss.mesh.position.x, boss.mesh.position.z);

    /* --- shockwave rings --- */
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt;
      if (r.t < 0) { r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      const rad = 2 + r.t * r.speed;
      r.mesh.scale.setScalar(rad);
      r.mesh.material.opacity = clamp01(1 - r.t / 1.5);
      const pd = Math.hypot(actor.pos.x - r.mesh.position.x, actor.pos.z - r.mesh.position.z);
      if (!r.dmg && Math.abs(pd - rad) < 1.4 && actor.pos.y < 1.1 && invT <= 0) {
        r.dmg = true;
        hurtPlayer(1, r.mesh.position.x, r.mesh.position.z);
      }
      if (r.t > 1.6) {
        scene.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose();
        rings.splice(i, 1);
      }
    }

    /* --- eggs --- */
    for (let i = eggs.length - 1; i >= 0; i--) {
      const e = eggs[i];
      e.t += dt;
      const k = clamp01(e.t / e.dur);
      e.mesh.position.x = damp(e.mesh.position.x, e.tx, 6, dt);
      e.mesh.position.z = damp(e.mesh.position.z, e.tz, 6, dt);
      e.mesh.position.y = e.y0 + (1.4 - e.y0) * k + Math.sin(k * Math.PI) * 5.5;
      e.mesh.rotation.x += dt * 7;
      if (k >= 1) {
        audio.sfx('splat');
        ctx.shake(.35);
        particles.spawn({ x: e.tx, y: .6, z: e.tz, count: 26, color: 0xfff3d6, speed: 9, life: .7, size: 22, gravity: -6 });
        const pd = Math.hypot(actor.pos.x - e.tx, actor.pos.z - e.tz);
        if (pd < 3 && invT <= 0) hurtPlayer(1, e.tx, e.tz);
        scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.material.dispose();
        eggs.splice(i, 1);
      }
    }

    /* --- telegraphs --- */
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const t = telegraphs[i];
      t.t -= dt;
      t.mesh.rotation.z += dt * 2;
      t.mesh.material.opacity = .35 + Math.abs(Math.sin(t.t * 10)) * .45;
      if (t.blast && t.t <= 0) {
        audio.sfx('boom', { vol: .6 });
        ctx.shake(.5);
        particles.spawn({ x: t.tx, y: .8, z: t.tz, count: 34, color: 0xff8c42, speed: 12, life: .8, size: 26 });
        const pd = Math.hypot(actor.pos.x - t.tx, actor.pos.z - t.tz);
        if (pd < t.r && invT <= 0) hurtPlayer(1, t.tx, t.tz);
        scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose();
        telegraphs.splice(i, 1);
        continue;
      }
      if (t.t <= 0 && !t.blast) {
        scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose();
        telegraphs.splice(i, 1);
      }
    }

    /* --- sweeps --- */
    for (let i = sweeps.length - 1; i >= 0; i--) {
      const s = sweeps[i];
      s.t += dt;
      const k = clamp01(s.t / s.dur);
      const p = s.from + (s.to - s.from) * k;
      if (s.vertical) s.mesh.position.x = p; else s.mesh.position.z = p;

      const near = s.vertical
        ? Math.abs(actor.pos.x - p) < 1.7
        : Math.abs(actor.pos.z - p) < 1.7;
      if (near && actor.pos.y < 1.7 && invT <= 0) hurtPlayer(1, s.mesh.position.x, s.mesh.position.z);
      if (s.t > s.dur) {
        scene.remove(s.mesh);
        s.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        sweeps.splice(i, 1);
      }
    }

    /* --- camera --- */
    let fx = boss.mesh.position.x - actor.pos.x;
    let fz = boss.mesh.position.z - actor.pos.z;
    const fl = Math.hypot(fx, fz) || 1;
    if (fl > 13) { fx *= 13 / fl; fz *= 13 / fl; }
    camLook.set(actor.pos.x + fx * .4, 4, actor.pos.z + fz * .4);
    const want = TMP.set(actor.pos.x + fx * .3, 13, actor.pos.z + fz * .3 + 20);
    camera.position.x = damp(camera.position.x, want.x, 4.5, dt);
    camera.position.y = damp(camera.position.y, want.y, 4.5, dt);
    camera.position.z = damp(camera.position.z, want.z, 4.5, dt);
    camera.lookAt(camLook);
    if (playerRing) {
      playerRing.position.set(actor.pos.x, .07, actor.pos.z);
      playerRing.rotation.z += dt * 2;
    }

    particles.update(dt);

    /* --- HUD --- */
    ui.setObjective(phase === 1 ? 'BREAK HIS LEGS' : phase === 2 ? 'SPEAK TO THE CORE — 2× DAMAGE' : 'FINISH THE CAMPAIGN');
    ui.setScore(`SHOTS <b>${stats.seeds || 0}</b> · PHASE <b>${phase}/3</b>`);
    ui.ability(1, { label: 'JUMP', icon: 'A', fill: 1, ready: true });
    ui.ability(2, { label: 'DASH', icon: 'B', fill: 1 - dashCd / 1.15, ready: dashCd <= 0 });
    input.setLabels('JUMP', 'DASH');
    ui.bossHp(clamp01(boss.hp / boss.maxHp));
  }

  function resize() { if (camera) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } }

  function dispose() {
    ui.hideBoss();
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()); }
    });
    if (particles) particles.dispose();
  }

  return { music: 'boss', health: 6, start: build, update, resize, dispose, scene: () => scene, camera: () => camera };
}
