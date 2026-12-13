/* =========================================================================
   CHAPTER 2 — THE RALLY : twin-stick arena defence
   ========================================================================= */
import * as THREE from 'three';
import { PAL, Particles, makePigeon, makeChicken, makeStage, makeTree, makeBench, makeLamp, makeTomato, makeSign, makeTrash, makeBuilding, glow, ring, animateCharacter } from '../art.js';
import { makeActor, moveFlat, hit2 } from '../physics.js';
import { clamp, damp, rand, randInt, pick, TAU, clamp01 } from '../core.js';

const ARENA = 25;

const WAVES = [
  { t: 'WAVE 1 — WARM-UP', list: ['thrower', 'thrower', 'runner', 'thrower', 'thrower', 'runner', 'thrower'], gap: 1.0 },
  { t: 'WAVE 2 — THEY BROUGHT RUNNERS', list: ['thrower', 'runner', 'thrower', 'tank', 'thrower', 'runner', 'thrower', 'runner', 'tank'], gap: .8 },
  { t: 'WAVE 3 — THE FULL MOB', list: ['runner', 'thrower', 'tank', 'thrower', 'runner', 'thrower', 'tank', 'runner', 'thrower', 'tank', 'runner'], gap: .62 },
  { t: 'BIG SAL HAS ENTERED THE CHAT', list: ['boss', 'runner', 'runner', 'thrower', 'runner'], gap: 1.6 }
];

const TYPES = {
  thrower: { hp: 5, speed: 4.0, range: 13, cool: 1.9, scale: 1, radius: .95, score: 16 },
  runner: { hp: 3, speed: 7.0, range: 0, cool: 0, scale: .85, radius: .8, score: 12 },
  tank: { hp: 9, speed: 2.5, range: 10.5, cool: 2.5, scale: 1.45, radius: 1.3, score: 30 },
  boss: { hp: 78, speed: 2.9, range: 13, cool: 1.7, scale: 2.5, radius: 2.3, score: 160 }
};

export function createChapter(ctx) {
  const { ui, audio, input, stats } = ctx;
  let scene, camera, particles, actor;
  let enemies = [], shots = [], foeShots = [], drops = [], crowd = [], cones = [];
  let wave = 0, spawnQueue = [], spawnT = 0, waveState = 'intro', waveT = 0;
  let approval = 0, fireCd = 0, shockCd = 0, rapidT = 0, invT = 0, surging = false;
  let time = 0, aimAngle = 0, finished = false, bossRef = null;
  let camDist = 46, camHeight = 34;
  let playerRing;
  let groundY = 0;
  const TMP = new THREE.Vector3(), GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster();

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b1542);
    scene.fog = new THREE.Fog(0x2a1b52, 60, 190);
    camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 400);
    particles = new Particles(900); scene.add(particles.points); ctx.particles = particles;

    scene.add(new THREE.HemisphereLight(0xa79bff, 0x33265c, .95));
    const dir = new THREE.DirectionalLight(0xfff0c9, 1.25);
    dir.position.set(30, 60, 24);
    dir.castShadow = ctx.shadows;
    if (ctx.shadows) {
      dir.shadow.mapSize.set(1024, 1024);
      const c = dir.shadow.camera; c.left = -40; c.right = 40; c.top = 40; c.bottom = -40; c.near = 1; c.far = 160;
      dir.shadow.bias = -.0016;
    }
    scene.add(dir, dir.target);

    /* ground */
    const ground = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 30, 48), new THREE.MeshLambertMaterial({ color: 0x4a7f5c }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(ARENA, 48), new THREE.MeshLambertMaterial({ color: 0x6d6a8a }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = .01; plaza.receiveShadow = true; scene.add(plaza);
    const rim = ring(0xffd166, ARENA, .035); rim.position.y = .04; rim.material.opacity = .8; scene.add(rim);
    const inner = ring(0x37f7ff, 6, .03); inner.position.y = .04; inner.material.opacity = .7; scene.add(inner);

    /* stage + crowd */
    const st = makeStage(); scene.add(st);
    const rng = (s => () => (s = (s * 48271) % 2147483647) / 2147483647)(2211);
    const crowdN = ctx.low ? 12 : 22;
    for (let i = 0; i < crowdN; i++) {
      const a = (i / crowdN) * TAU + rng() * .16;
      const r = 13 + rng() * 7;
      const p = makePigeon({ shadow: false, simple: true, color: rng() < .25 ? 0x6b7794 : undefined });
      p.scale.setScalar(.8 + rng() * .3);
      p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      p.rotation.y = Math.atan2(-p.position.x, -p.position.z);
      p.userData.ph = rng() * TAU;
      scene.add(p); crowd.push(p);
    }

    /* dressing */
    for (let i = 0; i < (ctx.low ? 8 : 14); i++) {
      const a = (i / 14) * TAU + .2;
      const r = ARENA + 5 + (i % 3) * 2;
      const t = makeTree(.9 + (i % 4) * .22);
      t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      scene.add(t);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + .4;
      const b = makeBench(); b.position.set(Math.cos(a) * (ARENA + 2.6), 0, Math.sin(a) * (ARENA + 2.6));
      b.rotation.y = -a + Math.PI / 2; scene.add(b);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const l = makeLamp(); l.position.set(Math.cos(a) * (ARENA - 2), 0, Math.sin(a) * (ARENA - 2)); scene.add(l);
    }
    for (let i = 0; i < (ctx.low ? 12 : 20); i++) {
      const a = rng() * TAU, r = ARENA + 16 + rng() * 40;
      const h = 18 + rng() * 44;
      const b = makeBuilding(10 + rng() * 9, h, 10 + rng() * 9,
        new THREE.Color().setHSL(.66 + rng() * .09, .4, .24 + rng() * .16), i * 13 + 7, .5);
      b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      scene.add(b);
    }
    const sign1 = makeSign('PIGEONS\nWELCOME', '#8bff3f'); sign1.position.set(-11, 0, -20); sign1.rotation.y = .5; scene.add(sign1);
    const sign2 = makeSign('HECKLING\nFINE: $5', '#ff4d5e'); sign2.position.set(12, 0, -19); sign2.rotation.y = -.5; scene.add(sign2);

    /* player */
    actor = makeActor(0, 0, 9, .7, 1.1);
    actor.mesh = makePigeon();
    actor.mesh.position.set(0, 0, 9);
    scene.add(actor.mesh);

    playerRing = ring(0x37f7ff, 1.55, .17);
    playerRing.position.set(0, .07, 9);
    playerRing.material.opacity = .95;
    scene.add(playerRing);

    /* camera framing */
    updateCamDist();
    camera.position.set(0, camHeight, camDist);
    camera.lookAt(0, 1, 0);

    enemies = []; shots = []; foeShots = []; drops = [];
    wave = 0; waveState = 'intro'; waveT = 0; spawnQueue = []; spawnT = 0;
    approval = 0; fireCd = 0; shockCd = 0; rapidT = 0; invT = 0;
    time = 0; finished = false; bossRef = null;
    startWave(0);
  }

  function updateCamDist() {
    const aspect = innerWidth / innerHeight;
    const k = clamp(1.7 / aspect, 1, 2.4);
    camDist = 30 * k; camHeight = 23 * k;
    if (camera) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
  }

  function startWave(i) {
    wave = i;
    waveState = 'spawning';
    spawnQueue = WAVES[i].list.slice();
    spawnT = .6;
    ui.warn(WAVES[i].t, 2.2);
    audio.sfx('alarm');
  }

  function spawnEnemy(type) {
    const T = TYPES[type];
    const a = rand(0, TAU);
    const r = ARENA + 1.5;
    let mesh;
    if (type === 'boss') {
      mesh = makeChicken({ color: 0xfff6e8 });
      mesh.scale.setScalar(T.scale);
      const s = makeSign('NO PIGEONS', '#ff4d5e');
      s.scale.setScalar(.8); s.position.set(0, 3.6, -1.6); s.rotation.y = Math.PI;
      mesh.add(s);
    } else if (type === 'tank') {
      mesh = makeChicken({ color: type === 'tank' ? 0xd9c7a8 : undefined });
      mesh.scale.setScalar(T.scale);
    } else if (type === 'runner') {
      mesh = makePigeon({ color: 0xff8c42, light: 0xffb37a, dark: 0xd96a1f });
      mesh.scale.setScalar(T.scale);
    } else {
      mesh = makePigeon({ color: 0x8f7bc4, light: 0xc3b5ec, dark: 0x6a56a3 });
      mesh.scale.setScalar(T.scale);
    }
    mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    scene.add(mesh);
    const e = {
      type, mesh, hp: T.hp, maxHp: T.hp, speed: T.speed, range: T.range,
      cool: rand(.15, .7), radius: T.radius, score: T.score,
      angle: rand(0, TAU), state: 'walk', t: 0, hitT: 0, dead: false, bob: rand(0, TAU)
    };
    if (type === 'boss') { bossRef = e; ui.showBoss('BIG SAL — HEAD OF HECKLING'); }
    enemies.push(e);
    particles.spawn({ x: mesh.position.x, y: 1, z: mesh.position.z, count: 16, color: 0xff8c42, speed: 5, life: .5, size: 16 });
    return e;
  }

  function spawnShot(x, z, angle, speed = 26, dmg = 1, color = 0x8bff3f, life = .85) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 0), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, 1.15, z);
    const gl = glow(color, 1.7, .8); m.add(gl);
    scene.add(m);
    shots.push({ mesh: m, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, life, dmg, angle });
  }

  function spawnFoeShot(x, z, tx, tz, dmg = 1, big = false) {
    const speed = big ? 15 : 20;
    // lead the target a little so a moving player still gets splattered
    const d0 = Math.hypot(tx - x, tz - z) || 1;
    const t = d0 / speed;
    tx += actor.vel.x * t * .8 + rand(-.7, .7);
    tz += actor.vel.z * t * .8 + rand(-.7, .7);
    const dx = tx - x, dz = tz - z;
    const d = Math.hypot(dx, dz) || 1;
    const flight = d / speed;
    let mesh;
    if (big) {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(.55, 8, 6), new THREE.MeshLambertMaterial({ color: 0x2f9e4f, flatShading: true }));
      mesh.add(body);
      mesh.add(glow(0xffd166, 2.6, .5));
      mesh.add(glow(0xff4d5e, 2, .6));
      mesh.position.set(x, 1.3, z);
    } else {
      mesh = makeTomato();
      mesh.position.set(x, 1.35, z);
    }
    scene.add(mesh);
    foeShots.push({
      mesh, vx: dx / d * speed, vz: dz / d * speed, life: flight + .7, dmg, big,
      arc: big ? 1.1 : .55, y0: mesh.position.y, t: 0, flight
    });
    audio.sfx('egg');
  }

  function killEnemy(e) {
    e.dead = true;
    stats.kills++;
    approval = Math.min(100, approval + e.score);
    audio.sfx(e.type === 'boss' ? 'boom' : 'splat');
    ctx.shake(e.type === 'boss' ? .9 : .18);
    const c = e.type === 'runner' ? 0xff8c42 : e.type === 'tank' ? 0xd9c7a8 : 0xff4d5e;
    particles.spawn({ x: e.mesh.position.x, y: 1.2, z: e.mesh.position.z, count: e.type === 'boss' ? 70 : 22, color: c, speed: e.type === 'boss' ? 12 : 7, life: .8, size: e.type === 'boss' ? 26 : 18, gravity: -8 });
    ui.float(e.mesh.position.clone().add(new THREE.Vector3(0, 2.4, 0)), camera, `+${e.score}`, '#8bff3f', .9);
    scene.remove(e.mesh);

    // drops
    const r = Math.random();
    if (e.type !== 'boss' && r < .2) spawnDrop(e.mesh.position.x, e.mesh.position.z, 'bread');
    else if (e.type !== 'boss' && r < .34) spawnDrop(e.mesh.position.x, e.mesh.position.z, 'rapid');
    if (e.type === 'boss') { for (let i = 0; i < 5; i++) spawnDrop(e.mesh.position.x + rand(-4, 4), e.mesh.position.z + rand(-4, 4), i % 2 ? 'bread' : 'rapid'); }

    if (approval >= 100) approvalSurge();
  }

  function spawnDrop(x, z, kind) {
    let m;
    if (kind === 'bread') {
      m = new THREE.Group();
      m.add(new THREE.Mesh(new THREE.DodecahedronGeometry(.4, 0),
        new THREE.MeshLambertMaterial({ color: 0xf0c877, emissive: 0xffb347, emissiveIntensity: .5, flatShading: true })));
      m.add(glow(0xffd166, 2.4, .8));
    } else {
      m = new THREE.Group();
      m.add(new THREE.Mesh(new THREE.OctahedronGeometry(.45, 0),
        new THREE.MeshLambertMaterial({ color: 0x37f7ff, emissive: 0x37f7ff, emissiveIntensity: .8, flatShading: true })));
      m.add(glow(0x37f7ff, 2.4, .8));
    }
    m.position.set(x, .9, z);
    scene.add(m);
    drops.push({ mesh: m, kind, t: 0 });
  }

  function approvalSurge() {
    if (surging) return;
    surging = true;
    approval = 0;
    audio.sfx('cheer');
    audio.sfx('power');
    ctx.shake(.7);
    ui.combo('APPROVAL SURGE!');
    ui.flash('good');
    if (ctx.health < ctx.maxHealth) ctx.damage(-1);
    const R = 15;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.mesh.position.x, dz = e.mesh.position.z;
      const d = Math.hypot(dx, dz) || 1;
      e.hp -= 4;
      e.mesh.position.x += dx / d * 4;
      e.mesh.position.z += dz / d * 4;
      e.hitT = .3;
      if (e.hp <= 0) killEnemy(e);
    }
    const shock = ring(0x8bff3f, 1, .3);
    shock.position.set(0, .1, 0); scene.add(shock);
    const t0 = performance.now();
    const anim = () => {
      const k = (performance.now() - t0) / 620;
      if (k >= 1) { scene.remove(shock); shock.geometry.dispose(); shock.material.dispose(); return; }
      shock.scale.setScalar(1 + k * R);
      shock.material.opacity = .9 * (1 - k);
      requestAnimationFrame(anim);
    };
    anim();
    for (let i = 0; i < 40; i++) particles.spawn({ x: rand(-6, 6), y: rand(.5, 3), z: rand(-6, 6), count: 1, color: 0x8bff3f, speed: 9, life: .7, size: 20, dir: { x: rand(-1, 1), y: rand(.2, 1), z: rand(-1, 1) } });
    for (const c of crowd) c.userData.jump = 1;
    surging = false;
  }

  function hurtPlayer(amount, srcX, srcZ) {
    if (invT > 0 || finished) return;
    invT = 1.2;
    ctx.damage(amount);
    audio.sfx('hurt');
    ui.flash('hit');
    ctx.shake(.5);
    const dx = actor.pos.x - srcX, dz = actor.pos.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    actor.vel.x += dx / d * 12; actor.vel.z += dz / d * 12;
    particles.spawn({ x: actor.pos.x, y: 1, z: actor.pos.z, count: 18, color: 0xff4d5e, speed: 7, life: .6, size: 18 });
    if (ctx.health <= 0) { finished = true; ctx.lose('mob'); }
  }

  /* ------------------------------------------------------------- update -- */
  function update(dt) {
    if (finished) return;
    time += dt;

    /* --- player movement --- */
    const speed = 9.4;
    actor.vel.x = damp(actor.vel.x, input.mx * speed, 12, dt);
    actor.vel.z = damp(actor.vel.z, input.my * speed, 12, dt);
    moveFlat(actor, dt, []);
    const rr = Math.hypot(actor.pos.x, actor.pos.z);
    if (rr > ARENA - 1.2) { actor.pos.x *= (ARENA - 1.2) / rr; actor.pos.z *= (ARENA - 1.2) / rr; }
    actor.mesh.position.set(actor.pos.x, Math.abs(Math.sin(time * 11)) * .08 * (Math.hypot(actor.vel.x, actor.vel.z) > 1 ? 1 : 0), actor.pos.z);
    if (playerRing) {
      playerRing.position.set(actor.pos.x, .07, actor.pos.z);
      playerRing.rotation.z += dt * 1.6;
    }
    const horiz = Math.hypot(actor.vel.x, actor.vel.z);
    if (horiz > .6) actor.mesh.rotation.y = dampAngle2(actor.mesh.rotation.y, Math.atan2(actor.vel.x, actor.vel.z), 12, dt);
    animateCharacter(actor.mesh, { t: time, speed: clamp01(horiz / speed) });
    if (invT > 0) { invT -= dt; actor.mesh.visible = Math.floor(invT * 14) % 2 === 0; }
    else actor.mesh.visible = true;

    /* --- aim --- */
    let mouseFresh = false;
    if (!input.touchMode && (performance.now() - (input.lastMouseT || 0) < 3000)) mouseFresh = true;
    if (!input.touchMode && input.mouse.nx !== 0) {
      ray.setFromCamera({ x: input.mouse.nx, y: input.mouse.ny }, camera);
      const hit = new THREE.Vector3();
      if (ray.ray.intersectPlane(GROUND, hit)) {
        aimAngle = Math.atan2(hit.x - actor.pos.x, hit.z - actor.pos.z);
        mouseFresh = true;
      }
    }
    if (!mouseFresh) {
      let best = null, bd = 1e9;
      for (const e of enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.mesh.position.x - actor.pos.x, e.mesh.position.z - actor.pos.z);
        if (d < bd && d < 26) { bd = d; best = e; }
      }
      if (best) aimAngle = Math.atan2(best.mesh.position.x - actor.pos.x, best.mesh.position.z - actor.pos.z);
      else if (horiz > .5) aimAngle = Math.atan2(actor.vel.x, actor.vel.z);
    }
    actor.mesh.rotation.y = aimAngle;

    /* --- fire --- */
    fireCd -= dt;
    const firing = input.aHeld || (input.touchMode && input.aHeld);
    if (firing && fireCd <= 0) {
      const rate = rapidT > 0 ? .085 : .19;
      fireCd = rate;
      const spread = rapidT > 0 ? .1 : .045;
      spawnShot(actor.pos.x + Math.sin(aimAngle) * .9, actor.pos.z + Math.cos(aimAngle) * .9,
        aimAngle + rand(-spread, spread), rapidT > 0 ? 30 : 26);
      audio.sfx('shoot', { vol: .7 });
      particles.spawn({ x: actor.pos.x + Math.sin(aimAngle) * 1, y: 1.15, z: actor.pos.z + Math.cos(aimAngle) * 1, count: 3, color: 0x8bff3f, speed: 3, life: .2, size: 12, dir: { x: Math.sin(aimAngle), y: .1, z: Math.cos(aimAngle) } });
    }
    if (rapidT > 0) rapidT -= dt;

    /* --- shockwave --- */
    shockCd = Math.max(0, shockCd - dt);
    if (input.bJust && shockCd <= 0) {
      shockCd = 6;
      audio.sfx('stomp');
      ctx.shake(.5);
      const shock = ring(0x37f7ff, 1, .35);
      shock.position.set(actor.pos.x, .1, actor.pos.z); scene.add(shock);
      const t0 = performance.now();
      const anim = () => {
        const k = (performance.now() - t0) / 480;
        if (k >= 1) { scene.remove(shock); shock.geometry.dispose(); shock.material.dispose(); return; }
        shock.scale.setScalar(1 + k * 9);
        shock.material.opacity = .95 * (1 - k);
        requestAnimationFrame(anim);
      };
      anim();
      for (const e of enemies) {
        if (e.dead) continue;
        const dx = e.mesh.position.x - actor.pos.x, dz = e.mesh.position.z - actor.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 9) {
          e.hp -= 3; e.hitT = .3;
          e.mesh.position.x += dx / (d || 1) * 5;
          e.mesh.position.z += dz / (d || 1) * 5;
          if (e.hp <= 0) killEnemy(e);
        }
      }
      for (let i = 0; i < 24; i++) particles.spawn({ x: actor.pos.x, y: .6, z: actor.pos.z, count: 1, color: 0x37f7ff, speed: 8, life: .5, size: 16, dir: { x: Math.cos(i / 24 * TAU), y: .2, z: Math.sin(i / 24 * TAU) } });
    }

    /* --- player shots --- */
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.life -= dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 8; s.mesh.rotation.y += dt * 6;
      let hit = false;
      for (const e of enemies) {
        if (e.dead) continue;
        if (hit2(s.mesh.position.x, s.mesh.position.z, .3, e.mesh.position.x, e.mesh.position.z, e.radius)) {
          e.hp -= s.dmg; e.hitT = .22; hit = true;
          audio.sfx('hit', { vol: .7 });
          particles.spawn({ x: s.mesh.position.x, y: 1.2, z: s.mesh.position.z, count: 8, color: 0x8bff3f, speed: 5, life: .35, size: 14 });
          if (e.hp <= 0) killEnemy(e);
          break;
        }
      }
      if (hit || s.life <= 0 || Math.hypot(s.mesh.position.x, s.mesh.position.z) > ARENA + 14) {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose(); s.mesh.material.dispose();
        shots.splice(i, 1);
      }
    }

    /* --- wave flow --- */
    if (waveState === 'spawning') {
      spawnT -= dt;
      if (spawnQueue.length && spawnT <= 0) {
        spawnT = WAVES[wave].gap;
        spawnEnemy(spawnQueue.shift());
      }
      if (!spawnQueue.length) waveState = 'fighting';
    } else if (waveState === 'fighting') {
      if (!enemies.some(e => !e.dead)) {
        if (wave >= WAVES.length - 1) { winNow(); return; }
        waveState = 'between'; waveT = 2.4;
        ui.warn('WAVE CLEARED!', 1.6);
        audio.sfx('cheer');
      }
    } else if (waveState === 'between') {
      waveT -= dt;
      if (waveT <= 0) startWave(wave + 1);
    }

    /* --- enemies --- */
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) { enemies.splice(i, 1); continue; }
      e.t += dt;
      const dx = actor.pos.x - e.mesh.position.x, dz = actor.pos.z - e.mesh.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist, nz = dz / dist;

      let mx = 0, mz = 0;
      if (e.type === 'runner' || (e.type === 'boss' && e.hp < e.maxHp * .5)) {
        mx = nx; mz = nz;
      } else if (dist > e.range) { mx = nx; mz = nz; }
      else {
        // strafe a bit
        const s = Math.sin(e.t * .8 + e.bob) * .5;
        mx = -nz * s; mz = nx * s;
      }
      // separation
      for (const o of enemies) {
        if (o === e || o.dead) continue;
        const ox = e.mesh.position.x - o.mesh.position.x, oz = e.mesh.position.z - o.mesh.position.z;
        const od = Math.hypot(ox, oz);
        const mind = e.radius + o.radius;
        if (od < mind && od > .01) { mx += ox / od * 1.4; mz += oz / od * 1.4; }
      }
      const ml = Math.hypot(mx, mz) || 1;
      e.mesh.position.x += mx / ml * e.speed * dt;
      e.mesh.position.z += mz / ml * e.speed * dt;
      const er = Math.hypot(e.mesh.position.x, e.mesh.position.z);
      if (er > ARENA + 1.5) { e.mesh.position.x *= (ARENA + 1.5) / er; e.mesh.position.z *= (ARENA + 1.5) / er; }

      e.mesh.rotation.y = Math.atan2(dx, dz);
      animateCharacter(e.mesh, { t: time * (e.type === 'runner' ? 1.6 : 1) + e.bob, speed: clamp01((Math.abs(mx) + Math.abs(mz)) / 2) });

      if (e.hitT > 0) {
        e.hitT -= dt;
        const flashK = Math.sin(e.hitT * 40) > 0;
        e.mesh.traverse(o => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(flashK ? 0xffffff : 0x000000); });
      }

      /* shooting */
      e.cool -= dt;
      if (e.type !== 'runner' && e.cool <= 0 && dist < e.range + 6) {
        e.cool = TYPES[e.type].cool * rand(.85, 1.2);
        if (e.type === 'boss') {
          for (let k = -1; k <= 1; k++) spawnFoeShot(e.mesh.position.x, e.mesh.position.z, actor.pos.x + k * 3.5, actor.pos.z + k * 2, 1, false);
          audio.sfx('throw');
        } else if (e.type === 'tank') {
          spawnFoeShot(e.mesh.position.x, e.mesh.position.z, actor.pos.x, actor.pos.z, 1, true);
        } else {
          spawnFoeShot(e.mesh.position.x, e.mesh.position.z, actor.pos.x + rand(-.8, .8), actor.pos.z + rand(-.8, .8), 1, false);
        }
        e.mesh.userData.parts && (e.mesh.userData.parts.wings[0].rotation.z = 1.1, e.mesh.userData.parts.wings[1].rotation.z = -1.1);
      }

      /* contact damage */
      if (dist < e.radius + .9) {
        if (e.type === 'runner' || e.type === 'boss') hurtPlayer(1, e.mesh.position.x, e.mesh.position.z);
        else hurtPlayer(1, e.mesh.position.x, e.mesh.position.z);
      }
    }

    /* --- foe shots --- */
    for (let i = foeShots.length - 1; i >= 0; i--) {
      const s = foeShots[i];
      s.life -= dt; s.t += dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.z += s.vz * dt;
      const k = clamp01(s.t / (s.flight || 1.6));
      s.mesh.position.y = s.y0 + Math.sin(k * Math.PI) * s.arc * 3;
      s.mesh.rotation.x += dt * 6; s.mesh.rotation.z += dt * 4;
      const d = Math.hypot(s.mesh.position.x - actor.pos.x, s.mesh.position.z - actor.pos.z);
      let gone = false;
      if (d < 1.7 && s.mesh.position.y < 3) {
        hurtPlayer(s.dmg, s.mesh.position.x, s.mesh.position.z);
        audio.sfx('splat');
        gone = true;
      } else if (s.t >= s.flight) {
        // it splats on the floor — splash damage if you're still standing there
        audio.sfx('splat');
        particles.spawn({
          x: s.mesh.position.x, y: .5, z: s.mesh.position.z, count: 18,
          color: 0xff4b3e, speed: 7, life: .6, size: 20, gravity: -6
        });
        if (d < (s.big ? 3.6 : 2.4)) hurtPlayer(s.dmg, s.mesh.position.x, s.mesh.position.z);
        gone = true;
      }
      if (gone || s.life <= 0 || Math.hypot(s.mesh.position.x, s.mesh.position.z) > ARENA + 20) {
        if (!gone && s.life <= 0) {
          particles.spawn({ x: s.mesh.position.x, y: .5, z: s.mesh.position.z, count: 8, color: 0xff4b3e, speed: 5, life: .4, size: 16 });
        }
        scene.remove(s.mesh);
        s.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        foeShots.splice(i, 1);
      }
    }

    /* --- drops --- */
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.t += dt;
      d.mesh.rotation.y += dt * 2.4;
      d.mesh.position.y = .9 + Math.sin(d.t * 3.5) * .18;
      if (Math.hypot(d.mesh.position.x - actor.pos.x, d.mesh.position.z - actor.pos.z) < 1.6) {
        if (d.kind === 'bread') {
          if (ctx.health < ctx.maxHealth) { ctx.damage(-1); ui.float(d.mesh.position.clone(), camera, '+1 HEART', '#ff6b8a', .9); }
          else { approval = Math.min(100, approval + 15); ui.float(d.mesh.position.clone(), camera, '+APPROVAL', '#8bff3f', .9); }
          audio.sfx('powerup');
        } else {
          rapidT = 8; ui.float(d.mesh.position.clone(), camera, 'RAPID SEEDS!', '#37f7ff', .9);
          audio.sfx('power');
        }
        particles.spawn({ x: d.mesh.position.x, y: 1, z: d.mesh.position.z, count: 16, color: d.kind === 'bread' ? 0xffd166 : 0x37f7ff, speed: 6, life: .6, size: 16 });
        scene.remove(d.mesh);
        d.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        drops.splice(i, 1);
      } else if (d.t > 22) {
        scene.remove(d.mesh);
        drops.splice(i, 1);
      }
    }

    /* --- crowd --- */
    for (const c of crowd) {
      if (c.userData.jump > 0) {
        c.userData.jump -= dt * 2.2;
        c.position.y = Math.abs(Math.sin(c.userData.jump * Math.PI)) * 1.1;
        animateCharacter(c, { t: time * 4 + c.userData.ph, air: true, flap: 1 });
      } else {
        c.position.y = Math.abs(Math.sin(time * 3 + c.userData.ph)) * .12;
        animateCharacter(c, { t: time + c.userData.ph, speed: .2 });
      }
    }

    /* --- camera --- */
    const look = TMP.set(actor.pos.x * .35, 1.4, actor.pos.z * .35);
    camera.position.x = damp(camera.position.x, look.x * .8, 3, dt);
    camera.position.y = damp(camera.position.y, camHeight, 3, dt);
    camera.position.z = damp(camera.position.z, look.z * .8 + camDist, 3, dt);
    camera.lookAt(look);

    particles.update(dt);

    /* --- HUD --- */
    const alive = enemies.filter(e => !e.dead).length;
    ui.setObjective(`WAVE <b>${Math.min(wave + 1, WAVES.length)}/${WAVES.length}</b> · HECKLERS <b>${alive}</b>`);
    ui.setScore(`APPROVAL <b>${Math.round(approval)}%</b>${rapidT > 0 ? ' · <b style="color:#37f7ff">RAPID</b>' : ''}`);
    ui.ability(1, { label: rapidT > 0 ? 'RAPID' : 'FIRE', icon: 'A', fill: 1, ready: true });
    ui.ability(2, { label: 'SLAM', icon: 'B', fill: 1 - shockCd / 6, ready: shockCd <= 0 });
    input.setLabels('FIRE', 'SLAM');

    // approval bar visual via score
    if (bossRef && !bossRef.dead) ui.bossHp(bossRef.hp / bossRef.maxHp);
  }

  function winNow() {
    if (finished) return;
    finished = true;
    ui.hideBoss();
    audio.sfx('win');
    ctx.shake(.8);
    particles.spawn({ x: 0, y: 3, z: 0, count: 90, color: 0xffd166, speed: 14, life: 1.4, size: 26, gravity: -5 });
    ctx.win();
  }

  function dampAngle2(a, b, lambda, dt) {
    let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return a + d * (1 - Math.exp(-lambda * dt));
  }

  function resize() { updateCamDist(); }

  function dispose() {
    ui.hideBoss();
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()); }
    });
    if (particles) particles.dispose();
  }

  return { music: 'ch2', health: 5, start: build, update, resize, dispose, scene: () => scene, camera: () => camera };
}
