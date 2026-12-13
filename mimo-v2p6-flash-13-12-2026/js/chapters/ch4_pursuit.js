/* =========================================================================
   CHAPTER 4 — THE BREAD PURSUIT : high-speed runaway-cart dodging
   ========================================================================= */
import * as THREE from 'three';
import { PAL, Particles, makePigeon, makeCar, makeBus, makeConeTraffic, makeBarrier, makeCrate, makeTree, makeBuilding, makeSign, glow, ring, animateCharacter, roadTexture } from '../art.js';
import { makeActor } from '../physics.js';
import { clamp, damp, rand, randInt, pick, TAU, clamp01 } from '../core.js';

const ROAD_W = 20;
const TARGET = 1550;

export function createChapter(ctx) {
  const { ui, audio, input, stats } = ctx;
  let scene, camera, particles, actor;
  let obstacles = [], props = [], pickups = [];
  let speed = 20, dist = 0, nextSpawn = 60, spawnGap = 30;
  let slideT = 0, invT = 0, finished = false, time = 0, bread = 0, landK = 0;
  let roadMat, roadOffset = 0, fovBase = 60;
  let camShake = 0, speedFx = 0;
  const TMP = new THREE.Vector3();

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x241a52);
    scene.fog = new THREE.Fog(0x3a2470, 60, 300);
    camera = new THREE.PerspectiveCamera(fovBase, innerWidth / innerHeight, .1, 500);
    particles = new Particles(800); scene.add(particles.points); ctx.particles = particles;

    scene.add(new THREE.HemisphereLight(0xa89bff, 0x2c1f52, .95));
    const dir = new THREE.DirectionalLight(0xffd0a0, 1.2);
    dir.position.set(-30, 50, 20);
    dir.castShadow = ctx.shadows;
    if (ctx.shadows) {
      dir.shadow.mapSize.set(1024, 1024);
      const c = dir.shadow.camera; c.left = -34; c.right = 34; c.top = 34; c.bottom = -34; c.near = 1; c.far = 140;
      dir.shadow.bias = -.0016;
    }
    scene.add(dir, dir.target);

    /* road */
    const tex = roadTexture(9);
    tex.repeat.set(1, 60);
    roadMat = new THREE.MeshLambertMaterial({ map: tex });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 700), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -250);
    road.receiveShadow = true;
    scene.add(road);

    for (const s of [-1, 1]) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(3, .5, 700), new THREE.MeshLambertMaterial({ color: 0x4c4670, flatShading: true }));
      kerb.position.set(s * (ROAD_W / 2 + 1.5), .25, -250);
      scene.add(kerb);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2, 700), new THREE.MeshLambertMaterial({ color: 0x3a3462, flatShading: true }));
      wall.position.set(s * (ROAD_W / 2 + 3.4), 1.1, -250);
      scene.add(wall);
    }

    /* horizon glow */
    const sun = glow(0xff8c42, 90, .5);
    sun.position.set(0, 16, -330);
    scene.add(sun);
    const sun2 = glow(0xff3ea5, 46, .45);
    sun2.position.set(0, 8, -328);
    scene.add(sun2);

    /* player: a pigeon riding a runaway hot-dog cart */
    actor = makeActor(0, 0, 0, .6, 1.8);
    const rig = new THREE.Group();
    scene.add(rig);

    const cart = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, .5, 3.4), new THREE.MeshLambertMaterial({ color: 0xd94f4f, flatShading: true }));
    body.position.y = .45; body.castShadow = true; cart.add(body);
    const bun = new THREE.Mesh(new THREE.CapsuleGeometry(.75, 2.2, 4, 8), new THREE.MeshLambertMaterial({ color: 0xe8b06a, flatShading: true }));
    bun.rotation.x = Math.PI / 2; bun.position.y = 1.1; bun.scale.set(1, 1, .8); cart.add(bun);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .25, 10), new THREE.MeshLambertMaterial({ color: 0x1b1b26, flatShading: true }));
      w.rotation.z = Math.PI / 2; w.position.set(s * 1.3, .45, 1); cart.add(w);
      const w2 = w.clone(); w2.position.z = -1; cart.add(w2);
    }
    const flag = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.6, .06), new THREE.MeshLambertMaterial({ color: 0x888 }));
    flag.position.set(1.2, 1.9, -1.4); cart.add(flag);
    const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .7), new THREE.MeshLambertMaterial({ color: 0xff3ea5, side: THREE.DoubleSide, emissive: 0xff3ea5, emissiveIntensity: .3 }));
    flagCloth.position.set(1.85, 2.4, -1.4); cart.add(flagCloth);
    rig.add(cart);

    const bird = makePigeon();
    bird.position.y = 1.86;
    rig.add(bird);

    actor.mesh = rig;
    actor.bird = bird;
    actor.cart = cart;
    rig.position.set(0, 0, 0);

    camera.position.set(0, 6.5, 13);
    camera.lookAt(0, 1.6, -8);

    obstacles = []; props = []; pickups = [];
    speed = 20; dist = 0; nextSpawn = 30; spawnGap = 30;
    slideT = 0; invT = 0; finished = false; time = 0; bread = 0; landK = 0;
    roadOffset = 0; camShake = 0; speedFx = 0;
    stats.bread = 0;

    // initial scenery
    for (let i = 0; i < 26; i++) spawnProp(-i * 22 - 20);
    // seed a few rows so the road is never empty
    for (const z of [-45, -75, -105, -135, -165]) spawnRow(z);
  }

  function spawnProp(z) {
    const side = Math.random() < .5 ? -1 : 1;
    const kind = Math.random();
    let g;
    if (kind < .38) {
      g = makeBuilding(10 + rand(0, 8), rand(14, 52), 12, new THREE.Color().setHSL(.66 + rand(-.05, .08), .4, .26 + rand(0, .16)), randInt(1, 9999), .5);
      g.position.set(side * (ROAD_W / 2 + rand(9, 34)), 0, z);
    } else if (kind < .6) {
      g = makeTree(rand(.9, 1.6));
      g.position.set(side * (ROAD_W / 2 + rand(5, 9)), 0, z);
    } else if (kind < .78) {
      g = makeCar([0xff3ea5, 0x37f7ff, 0xffd166, 0x8bff3f][randInt(0, 3)]);
      g.position.set(side * (ROAD_W / 2 + rand(5.5, 7.5)), 0, z);
      g.rotation.y = side > 0 ? Math.PI : 0;
      g.userData.static = true;
    } else if (kind < .9) {
      g = makeSign(pick(['SIR COO', 'NO PIGES', 'VOTE\nBREAD', 'CLUCK\nOFF', 'FREE\nFRIES']), pick(['#ff3ea5', '#37f7ff', '#8bff3f']));
      g.position.set(side * (ROAD_W / 2 + 5), 0, z);
      g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      g = new THREE.Group();
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 7, 6), new THREE.MeshLambertMaterial({ color: 0x3b3f57, flatShading: true }));
      lamp.position.y = 3.5; g.add(lamp);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, .25, .4), new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 1 }));
      head.position.set(-side * .7, 7, 0); g.add(head);
      const gl = glow(0xffd166, 6, .5); gl.position.set(-side * .7, 6.6, 0); g.add(gl);
      g.position.set(side * (ROAD_W / 2 + 2.4), 0, z);
    }
    scene.add(g);
    props.push({ mesh: g, z });
  }

  function spawnRow(z = -175) {
    const roll = Math.random();
    if (roll < .2) {
      // single obstacle
      addObstacle(pick(['cone', 'cone', 'barrier', 'oil']), rand(-7, 7), z);
    } else if (roll < .4) {
      // two with a gap
      const gapX = rand(-3, 3);
      const a = rand(-8, 8);
      const b = a > 0 ? a - rand(5, 8) : a + rand(5, 8);
      addObstacle(pick(['cone', 'barrier']), clamp(a, -8.5, 8.5), z);
      addObstacle(pick(['cone', 'barrier', 'cat']), clamp(b, -8.5, 8.5), z + rand(-2, 2));
      if (Math.abs(a - b) < 4) addObstacle('cone', gapX, z);
    } else if (roll < .55) {
      addObstacle('arch', 0, z);
      addPickupLine(z + 4, 'low');
    } else if (roll < .72) {
      addObstacle('bus', rand(-6, 6) > 0 ? rand(3, 7) : rand(-7, -3), z);
      addPickupLine(z, 'side');
    } else if (roll < .86) {
      addObstacle('cat', rand(-7, 7), z);
      addPickupLine(z - 6, 'jump');
    } else {
      // mustard river (wide jump)
      addObstacle('mustard', 0, z);
      addPickupLine(z + 3, 'jump');
    }
    // occasional bread trail
    if (Math.random() < .55) addPickupLine(z - rand(10, 26), pick(['jump', 'arc', 'line']));
  }

  function addObstacle(type, x, z) {
    let mesh, w = 1, h = 1, d = 1, y0 = 0, y1 = 1;
    if (type === 'cone') {
      mesh = makeConeTraffic(); w = 1; h = 1; d = 1; y1 = 1;
    } else if (type === 'barrier') {
      mesh = makeBarrier(); w = 2.6; h = 1.3; d = .7; y1 = 1.3;
    } else if (type === 'oil') {
      mesh = new THREE.Mesh(new THREE.CircleGeometry(2.6, 18), new THREE.MeshLambertMaterial({ color: 0x120e22, emissive: 0x3b2a70, emissiveIntensity: .7 }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.y = .03;
      w = 4.4; h = .3; d = 4.4; y0 = -2; y1 = .12;
    } else if (type === 'bus') {
      mesh = makeBus([0x37f7ff, 0xffd166, 0xff3ea5][randInt(0, 2)]); w = 5.6; h = 3; d = 6; y1 = 3;
    } else if (type === 'cat') {
      mesh = makeCat(); w = 1.6; h = 1.2; d = 2.4; y1 = 1.4;
      mesh.userData.drift = rand(-1, 1) > 0 ? 1 : -1;
    } else if (type === 'arch') {
      mesh = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 4, 1.8, 1.4), new THREE.MeshLambertMaterial({ color: 0x2f8f6f, flatShading: true }));
      beam.position.y = 2.5; beam.castShadow = true; mesh.add(beam);
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(.7, 5, .9), new THREE.MeshLambertMaterial({ color: 0x26705a, flatShading: true }));
        post.position.set(s * (ROAD_W / 2 + 1), 2.5, 0); mesh.add(post);
      }
      const tex = (() => {
        const c = document.createElement('canvas'); c.width = 512; c.height = 96;
        const g2 = c.getContext('2d');
        g2.fillStyle = '#123f33'; g2.fillRect(0, 0, 512, 96);
        g2.fillStyle = '#8bff3f'; g2.font = 'bold 54px Impact, Arial Black, sans-serif';
        g2.textAlign = 'center'; g2.textBaseline = 'middle';
        g2.fillText('DUCK!', 256, 52);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const board = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), new THREE.MeshBasicMaterial({ map: tex, transparent: false }));
      board.position.set(0, 2.5, .75); mesh.add(board);
      w = ROAD_W + 4; h = 2.6; d = 1.4; y0 = 1.6; y1 = 3.4;
      mesh.userData.noCrush = true;
    } else if (type === 'mustard') {
      mesh = new THREE.Group();
      const strip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 2, .5, 3.4), new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffb300, emissiveIntensity: .5, flatShading: true }));
      strip.position.y = .25; mesh.add(strip);
      for (let i = 0; i < 6; i++) {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(rand(.4, .9), 7, 5), new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffb300, emissiveIntensity: .35, flatShading: true }));
        blob.position.set(rand(-9, 9), .4, rand(-1.5, 1.5)); mesh.add(blob);
      }
      w = ROAD_W + 2; h = 1.1; d = 3.4; y0 = 0; y1 = 1.1;
    }
    mesh.position.set(x, mesh.position.y || 0, z);
    if (type === 'oil') mesh.position.y = .03;
    scene.add(mesh);
    obstacles.push({ type, mesh, x, z, w, h, d, y0, y1, hit: false, passed: false });
  }

  function makeCat() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.55, 1, 4, 8), new THREE.MeshLambertMaterial({ color: 0x2b2b3d, flatShading: true }));
    body.rotation.x = Math.PI / 2; body.position.y = .75; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.45, 9, 7), new THREE.MeshLambertMaterial({ color: 0x2b2b3d, flatShading: true }));
    head.position.set(0, 1, .9); g.add(head);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(.16, .35, 4), new THREE.MeshLambertMaterial({ color: 0x2b2b3d, flatShading: true }));
      ear.position.set(s * .24, 1.38, .85); g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), new THREE.MeshBasicMaterial({ color: 0x8bff3f }));
      eye.position.set(s * .18, 1.05, 1.3); g.add(eye);
      const gl = glow(0x8bff3f, 1.1, .8); gl.position.copy(eye.position); g.add(gl);
    }
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(.12, 1.2, 3, 6), new THREE.MeshLambertMaterial({ color: 0x2b2b3d, flatShading: true }));
    tail.position.set(0, 1.1, -1); tail.rotation.x = .8; g.add(tail);
    return g;
  }

  function addPickupLine(z, mode) {
    const count = mode === 'arc' ? 7 : mode === 'jump' ? 5 : 6;
    const x0 = rand(-6, 6);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      let x = x0, y = 1.1;
      if (mode === 'arc') { y = 1.1 + Math.sin(t * Math.PI) * 3.4; x = x0 + (t - .5) * 4; }
      else if (mode === 'jump') { y = 1.1 + Math.sin(t * Math.PI) * 2.4; }
      else if (mode === 'side') { x = x0 + (t - .5) * 10; }
      else if (mode === 'low') { y = .75; }
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.36, 0), new THREE.MeshLambertMaterial({ color: 0xf0c877, emissive: 0xffb347, emissiveIntensity: .7, flatShading: true }));
      m.position.set(clamp(x, -9, 9), y, z + t * 14);
      const gl = glow(0xffd166, 2.2, .75); m.add(gl);
      scene.add(m);
      pickups.push({ mesh: m, got: false, ph: rand(0, TAU) });
    }
  }

  function hurt(reason) {
    if (invT > 0 || finished) return;
    invT = 1.6;
    ctx.damage(1, reason);
    audio.sfx('hurt');
    ui.flash('hit');
    ctx.shake(.7);
    camShake = 1;
    speed *= .8;
    particles.spawn({ x: actor.pos.x, y: 1.2, z: 0, count: 26, color: 0xff4d5e, speed: 9, life: .7, size: 22 });
    ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2.6, 0)), camera, pick(['OOF', 'BONK', 'OW MY WINGS', 'RUDE!']), '#ff4d5e', 1.1);
    if (ctx.health <= 0) { finished = true; ctx.lose(reason); }
  }

  /* ------------------------------------------------------------- update -- */
  function update(dt) {
    if (finished) return;
    time += dt;

    speed = 20 + Math.min(27, dist * .018);
    const dz = speed * dt;
    dist += dz;

    /* --- road scroll --- */
    roadOffset += dz / 700 * 60;
    roadMat.map.offset.y = roadOffset / 60 * -1;

    /* --- lateral --- */
    const targetX = clamp(input.mx * 9.5, -9, 9);
    actor.vel.x = damp(actor.vel.x, targetX, 11, dt);
    actor.pos.x += actor.vel.x * dt;
    actor.pos.x = clamp(actor.pos.x, -9.4, 9.4);

    /* --- jump / slide --- */
    if (input.aJust && (actor.onGround || actor.pos.y <= .02)) {
      actor.vel.y = 13.2;
      actor.onGround = false;
      audio.sfx('jump');
      particles.spawn({ x: actor.pos.x, y: .3, z: 0, count: 8, color: 0xffffff, speed: 4, life: .35, size: 12 });
    }
    if (input.bHeld && actor.pos.y <= .02) {
      if (slideT <= 0) audio.sfx('slide');
      slideT = .62;
    }
    slideT = Math.max(0, slideT - dt);

    actor.vel.y -= 38 * dt;
    actor.pos.y += actor.vel.y * dt;
    if (actor.pos.y <= 0) {
      if (actor.vel.y < -6) {
        audio.sfx('land');
        particles.spawn({ x: actor.pos.x, y: .2, z: 0, count: 7, color: 0xc9d3e6, speed: 3.5, life: .3, size: 12 });
        landK = .34;
      }
      actor.pos.y = 0; actor.vel.y = 0; actor.onGround = true;
    } else actor.onGround = false;
    landK = damp(landK, 0, 11, dt);

    const sliding = slideT > 0;
    actor.h = sliding ? .72 : 1.8;
    const sy = (sliding ? .55 : 1) * (1 - landK);
    actor.mesh.position.set(actor.pos.x, actor.pos.y, 0);
    actor.mesh.scale.set(sliding ? 1.18 : 1, sy, sliding ? 1.18 : 1);
    actor.bird.rotation.x = damp(actor.bird.rotation.x, sliding ? .55 : clamp(actor.vel.y * .03, -.4, .4), 9, dt);
    actor.bird.rotation.z = damp(actor.bird.rotation.z, -actor.vel.x * .05, 8, dt);
    animateCharacter(actor.bird, { t: time * (1 + speed * .04), speed: clamp01(Math.abs(actor.vel.x) / 9), air: !actor.onGround, flap: !actor.onGround ? 1 : 0 });

    if (invT > 0) { invT -= dt; actor.mesh.visible = Math.floor(invT * 14) % 2 === 0; }
    else actor.mesh.visible = true;

    /* --- spawning --- */
    nextSpawn -= dz;
    if (nextSpawn <= 0) {
      spawnGap = clamp(30 - dist * .006, 17, 30);
      nextSpawn = spawnGap;
      spawnRow();
    }

    /* --- move obstacles --- */
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.z += dz;
      o.mesh.position.z = o.z;
      if (o.type === 'cat') {
        o.x += (o.mesh.userData.drift || 0) * 3.4 * dt;
        if (o.x > 8.6 || o.x < -8.6) o.mesh.userData.drift *= -1;
        o.mesh.position.x = o.x;
        o.mesh.rotation.y = Math.sin(time * 6) * .12;
      }
      if (o.type === 'cone' || o.type === 'barrier') o.mesh.rotation.z = Math.sin(time * 3 + o.z) * .02;

      /* collision */
      if (!o.hit && invT <= 0) {
        if (o.type === 'oil') {
          const oilHit = Math.abs(actor.pos.x - o.x) < o.w / 2 && Math.abs(o.z) < o.d / 2 && actor.pos.y < .5;
          if (oilHit && invT <= 0 && !o.hit) {
            o.hit = true;
            audio.sfx('slide');
            actor.vel.x += rand(-8, 8);
            ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2.4, 0)), camera, 'SQUELCH!', '#7b5cff', 1);
          }
        } else {
          const hit =
            actor.pos.x + .55 > o.x - o.w / 2 && actor.pos.x - .55 < o.x + o.w / 2 &&
            actor.pos.z + .7 > o.z - o.d / 2 && actor.pos.z - .7 < o.z + o.d / 2 &&
            actor.pos.y < o.y1 && actor.pos.y + actor.h > o.y0;
          if (hit) { o.hit = true; hurt(o.type); }
        }
      }
      if (o.z > 26) {
        scene.remove(o.mesh);
        o.mesh.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) { const ms = Array.isArray(c.material) ? c.material : [c.material]; ms.forEach(m => m.dispose()); } });
        obstacles.splice(i, 1);
      }
    }

    /* --- props scroll --- */
    for (let i = props.length - 1; i >= 0; i--) {
      const p = props[i];
      p.z += dz;
      p.mesh.position.z = p.z;
      if (p.z > 40) {
        scene.remove(p.mesh);
        props.splice(i, 1);
      }
    }
    // keep scenery stocked
    let farthest = -1e9;
    for (const p of props) farthest = Math.min(farthest, p.z);
    if (farthest > -560) spawnProp(farthest - rand(16, 30));

    /* --- pickups --- */
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.z = p.mesh.position.z + dz;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y += dt * 3;
      if (!p.got) {
        const ddx = Math.abs(p.mesh.position.x - actor.pos.x);
        const ddy = Math.abs(p.mesh.position.y - (actor.pos.y + .9));
        const ddz = Math.abs(p.mesh.position.z);
        if (ddx < 1.3 && ddy < 1.5 && ddz < 1.4) {
          p.got = true;
          bread++;
          stats.bread++;
          audio.sfx('coin');
          particles.spawn({ x: p.mesh.position.x, y: p.mesh.position.y, z: 0, count: 10, color: 0xffd166, speed: 5, life: .5, size: 16 });
          ui.float(p.mesh.position.clone(), camera, '+BREAD', '#ffd166', .8);
          if (bread % 12 === 0 && ctx.health < ctx.maxHealth) {
            ctx.damage(-1);
            audio.sfx('powerup');
            ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 3, 0)), camera, '+1 HEART!', '#ff6b8a', 1);
          }
          scene.remove(p.mesh); p.mesh.geometry && p.mesh.geometry.dispose();
          pickups.splice(i, 1);
          continue;
        }
      }
      if (p.z > 20) { scene.remove(p.mesh); pickups.splice(i, 1); }
    }

    /* --- camera --- */
    const wantFov = fovBase + clamp((speed - 20) * .5, 0, 14) + speedFx * 6 + camShake * 9;
    camera.fov = damp(camera.fov, wantFov, 3, dt);
    camera.updateProjectionMatrix();
    camShake = Math.max(0, camShake - dt * 3);
    camera.position.x = damp(camera.position.x, actor.pos.x * .35, 6, dt);
    camera.position.y = damp(camera.position.y, 6.4 + actor.pos.y * .4, 6, dt);
    camera.position.z = damp(camera.position.z, 13, 6, dt);
    camera.lookAt(actor.pos.x * .55, 2.3 + actor.pos.y * .3, -9);

    /* speed lines */
    speedFx = damp(speedFx, clamp01((speed - 30) / 20), 2, dt);
    if (speedFx > .1 && Math.random() < speedFx * .8) {
      particles.spawn({ x: rand(-12, 12), y: rand(1, 9), z: -60, count: 1, color: 0xffffff, speed: 0, life: .55, size: 16, drag: 0, dir: { x: 0, y: 0, z: 40 } });
    }

    particles.update(dt);

    /* --- HUD --- */
    ui.setObjective(`DISTANCE <b>${Math.round(dist)}/${TARGET}m</b>`);
    ui.setScore(`SPEED <b>${Math.round(speed * 3.6)} km/h</b> · BREAD <b>${bread}</b>`);
    ui.ability(1, { label: 'JUMP', icon: 'A', fill: 1, ready: true });
    ui.ability(2, { label: 'SLIDE', icon: 'B', fill: clamp01(slideT / .62), ready: actor.onGround });
    input.setLabels('JUMP', 'SLIDE');

    if (dist >= TARGET && !finished) {
      finished = true;
      audio.sfx('win');
      ctx.shake(1);
      particles.spawn({ x: actor.pos.x, y: 2, z: 0, count: 90, color: 0xffd166, speed: 14, life: 1.3, size: 26, gravity: -4 });
      ctx.win();
    }
  }

  function resize() { if (camera) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } }

  function dispose() {
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()); }
    });
    if (particles) particles.dispose();
  }

  return { music: 'ch4', health: 4, start: build, update, resize, dispose, scene: () => scene, camera: () => camera };
}
