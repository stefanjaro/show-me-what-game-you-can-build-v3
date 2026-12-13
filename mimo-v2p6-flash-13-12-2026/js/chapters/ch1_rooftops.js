/* =========================================================================
   CHAPTER 1 — THE AWAKENING : rooftop platforming + balloon dread
   ========================================================================= */
import * as THREE from 'three';
import { PAL, Particles, makePigeon, makeBuilding, makeBreadcrumb, makeHotdogCart, makeBalloonBoy, makeCrate, makeLamp, makeTree, makeSign, glow, ring, animateCharacter } from '../art.js';
import { makeActor, moveActor, slab } from '../physics.js';
import { clamp, damp, rand, TAU, easeOut, clamp01 } from '../core.js';

const ROOFS = [
  //  x     z     w   d    top
  [0, 0, 18, 18, 0],
  [-4, -20, 14, 14, 1.5],
  [1, -40, 15, 15, -0.5],
  [5, -60, 13, 13, 1.5],
  [1, -80, 15, 15, 0],
  [-4, -100, 13, 13, 2],
  [-8, -120, 14, 14, 0.5],
  [-3, -140, 15, 15, -1],
  [2, -160, 15, 15, 0.5],
  [0, -184, 22, 22, 0]
];

export function createChapter(ctx) {
  const { ui, audio, input, stats } = ctx;
  let scene, camera, particles;
  let actor, boxes = [];
  let crumbs = [], tyres = [], oils = [], decorPigeons = [];
  let boy, boyT = 0, boyPts = [], boyPathCum = [], boyGlow, boyDist = 999;
  let stage, stageRing, stageActive = false, stageT = 0;
  let camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let checkpoint = new THREE.Vector3(0, 0, 0), cpIndex = 0;
  let time = 0, dashCd = 0, dashDir = new THREE.Vector3();
  let jumps = 0, jumpBuf = 0, squash = 0, stretch = 0, hurtT = 0;
  let heartBeatT = 0, finished = false;
  let dirLight;
  const F = new THREE.Vector3(), R = new THREE.Vector3(), TMP = new THREE.Vector3();

  const colliders = () => boxes;

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1140);
    scene.fog = new THREE.Fog(0x2a1b52, 40, 175);

    camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .1, 400);
    camPos.set(0, 15, 19);

    particles = new Particles(700);
    scene.add(particles.points);
    ctx.particles = particles;

    scene.add(new THREE.HemisphereLight(0xb0a4ff, 0x3a2c66, 1.05));
    dirLight = new THREE.DirectionalLight(0xffd9a0, 1.5);
    dirLight.position.set(24, 42, 18);
    dirLight.castShadow = ctx.shadows;
    if (ctx.shadows) {
      dirLight.shadow.mapSize.set(1024, 1024);
      const c = dirLight.shadow.camera;
      c.left = -34; c.right = 34; c.top = 34; c.bottom = -34; c.near = 1; c.far = 130;
      dirLight.shadow.bias = -.0016;
    }
    scene.add(dirLight);
    scene.add(dirLight.target);

    /* ---- street far below ---- */
    const street = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x241f3d }));
    street.rotation.x = -Math.PI / 2; street.position.y = -14; scene.add(street);

    /* ---- filler city ---- */
    const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(9137);
    for (let i = 0; i < (ctx.low ? 22 : 42); i++) {
      const ang = rng() * TAU, rad = 45 + rng() * 120;
      const x = Math.cos(ang) * rad, z = -92 + Math.sin(ang) * rad;
      if (Math.abs(x) < 26 && z < 16 && z > -210) continue;
      const h = 14 + rng() * 46;
      const b = makeBuilding(8 + rng() * 10, h, 8 + rng() * 10, new THREE.Color().setHSL(.66 + rng() * .1, .4, .22 + rng() * .16), i * 13 + 3, .4 + rng() * .4);
      b.position.set(x, -14, z);
      scene.add(b);
    }

    /* ---- the rooftops ---- */
    boxes = [];
    ROOFS.forEach((r, i) => {
      const [x, z, w, d, top] = r;
      const h = top + 14;
      const b = makeBuilding(w, h, d, new THREE.Color().setHSL(.68 - i * .008, .28, .3 + (i % 3) * .04), 41 + i * 7, .35 + (i % 4) * .12);
      b.position.set(x, -14, z);
      scene.add(b);
      boxes.push(slab(x, top, z, w, d, h));

      // roof clutter
      const clutter = new THREE.Group();
      const crates = 1 + (i % 3);
      for (let k = 0; k < crates; k++) {
        const c = makeCrate(0x7f8aa3);
        const cx = x + rand(-w / 2 + 2, w / 2 - 2), cz = z + rand(-d / 2 + 2, d / 2 - 2);
        c.position.set(cx, top + .6, cz);
        c.rotation.y = rand(0, TAU);
        scene.add(c);
        boxes.push(new THREE.Box3(new THREE.Vector3(cx - .6, top, cz - .6), new THREE.Vector3(cx + .6, top + 1.2, cz + .6)));
      }
      if (i % 2 === 0) {
        const lamp = makeLamp(0xffd166);
        lamp.position.set(x - w / 2 + 1.4, top, z + d / 2 - 1.4);
        scene.add(lamp);
      }
      if (i === 0) {
        const cart = makeHotdogCart();
        cart.position.set(6, top, 5); cart.rotation.y = -.7;
        scene.add(cart);
        const sign = makeSign('SIR COO\nFOR CHAIR', '#ff3ea5');
        sign.position.set(-6, top, 6); sign.rotation.y = .5;
        scene.add(sign);
      }
      if (i === 9) {
        const sign = makeSign('RALLY\nTHIS WAY', '#37f7ff');
        sign.position.set(-7, top, 7); sign.rotation.y = .6;
        scene.add(sign);
      }
      // decorative pigeons
      if (i > 0 && i < 9) {
        for (let k = 0; k < (ctx.low ? 1 : 2); k++) {
          const p = makePigeon({ shadow: false, simple: true });
          p.scale.setScalar(.75);
          p.position.set(x + rand(-w / 2 + 2, w / 2 - 2), top, z + rand(-d / 2 + 2, d / 2 - 2));
          p.rotation.y = rand(0, TAU);
          p.userData.scared = false;
          p.userData.home = p.position.clone();
          scene.add(p); decorPigeons.push(p);
        }
      }
      scene.add(clutter);
    });

    /* ---- breadcrumbs ---- */
    for (let i = 1; i <= 8; i++) {
      const r = ROOFS[i];
      const elev = (i % 3 === 1) ? 2.2 : 1.3;
      const cx = r[0] + rand(-r[2] / 2 + 2.5, r[2] / 2 - 2.5);
      const cz = r[1] + rand(-r[3] / 2 + 2.5, r[3] / 2 - 2.5);
      const m = makeBreadcrumb(1.15);
      m.position.set(cx, r[4] + elev, cz);
      if (elev > 2) {
        const c = makeCrate(0x9a7b4f);
        c.position.set(cx, r[4] + .6, cz);
        scene.add(c);
        boxes.push(new THREE.Box3(new THREE.Vector3(cx - .6, r[4], cz - .6), new THREE.Vector3(cx + .6, r[4] + 1.2, cz + .6)));
      }
      scene.add(m);
      crumbs.push({ mesh: m, got: false, y0: m.position.y, ph: rand(0, TAU) });
    }

    /* ---- tyres ---- */
    for (const idx of [2, 4, 6]) {
      const r = ROOFS[idx];
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(.85, .4, 8, 16), new THREE.MeshLambertMaterial({ color: 0x1b1b26, flatShading: true }));
      tyre.rotation.y = Math.PI / 2;
      tyre.castShadow = true;
      const y = r[4] + .85;
      tyre.position.set(r[0], y, r[1] + rand(-r[3] / 4, r[3] / 4));
      scene.add(tyre);
      const gl = glow(0x8b5cff, 2.6, .35); gl.position.copy(tyre.position); scene.add(gl);
      tyres.push({ mesh: tyre, glow: gl, min: r[0] - r[2] / 2 + 1.2, max: r[0] + r[2] / 2 - 1.2, dir: 1, speed: rand(5, 7.5), y });
    }

    /* ---- oil slicks ---- */
    for (const idx of [3, 5, 7]) {
      const r = ROOFS[idx];
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 20), new THREE.MeshLambertMaterial({ color: 0x100d1c, emissive: 0x2a1f4d, emissiveIntensity: .6 }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = .02; g.add(disc);
      const sheen = new THREE.Mesh(new THREE.RingGeometry(.6, 2.3, 22), new THREE.MeshBasicMaterial({ color: 0x7b5cff, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false }));
      sheen.rotation.x = -Math.PI / 2; sheen.position.y = .04; g.add(sheen);
      g.position.set(r[0] + rand(-2, 2), r[4], r[1] + rand(-2, 2));
      scene.add(g);
      oils.push({ pos: new THREE.Vector3(g.position.x, r[4], g.position.z), r: 2.4, t: 0, mesh: g });
    }

    /* ---- goal stage ---- */
    const sr = ROOFS[9];
    stageRing = ring(0x37f7ff, 3.2, .14);
    stageRing.position.set(sr[0], sr[4] + .05, sr[1]);
    stageRing.material.opacity = .25;
    scene.add(stageRing);
    stage = glow(0x37f7ff, 7, .5);
    stage.position.set(sr[0], sr[4] + 3, sr[1]);
    scene.add(stage);

    /* ---- balloon boy ---- */
    boyPts = [];
    boyPts.push(new THREE.Vector3(0, ROOFS[0][4], 32));   // staging point, well behind the start
    for (const r of ROOFS) boyPts.push(new THREE.Vector3(r[0], r[4], r[1]));
    boyPathCum = [0];
    for (let i = 1; i < boyPts.length; i++) {
      boyPathCum.push(boyPathCum[i - 1] + boyPts[i].distanceTo(boyPts[i - 1]));
    }
    boy = makeBalloonBoy();
    boy.scale.setScalar(.9);
    boy.position.copy(boyPts[0]);
    scene.add(boy);
    boyGlow = glow(0xff2d55, 8, .5);
    boyGlow.position.copy(boy.position).add(new THREE.Vector3(0, 3, 0));
    scene.add(boyGlow);

    /* ---- player ---- */
    actor = makeActor(0, ROOFS[0][4], 6, .55, 1.05);
    actor.mesh = makePigeon();
    actor.mesh.position.copy(actor.pos);
    scene.add(actor.mesh);
    checkpoint.set(actor.pos.x, actor.pos.y, actor.pos.z);

    camera.position.copy(camPos);
    camera.lookAt(0, 2, -6);
    time = 0; boyT = 0; cpIndex = 0; finished = false;
    dashCd = 0; jumps = 0; hurtT = 0;
    stageActive = false; stageT = 0;
  }

  function respawn(fell) {
    actor.pos.copy(checkpoint);
    actor.vel.set(0, 0, 0);
    squash = .5;
    // never let the balloon get in front of your checkpoint
    const cpDist = boyPathCum[Math.min(cpIndex + 1, boyPathCum.length - 1)] || 0;
    if (boyT > cpDist - 17) boyT = cpDist - 17;
    if (fell) {
      audio.sfx('land');
      ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2, 0)), camera, 'SPLAT!', '#8b5cff', 1.2);
      stats.falls++;
      particles.spawn({ x: actor.pos.x, y: actor.pos.y + .4, z: actor.pos.z, count: 18, color: 0x8b5cff, speed: 5, life: .6, size: 16 });
    }
  }

  function damage(srcX, srcZ, reason) {
    if (hurtT > 0) return;
    hurtT = 1.3;
    ctx.damage(1, reason);
    audio.sfx('hurt');
    ctx.shake(.55);
    ui.flash('hit');
    const dx = actor.pos.x - srcX, dz = actor.pos.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    actor.vel.set(dx / d * 9, 7, dz / d * 9);
    particles.spawn({ x: actor.pos.x, y: actor.pos.y + .8, z: actor.pos.z, count: 16, color: 0xff4d5e, speed: 6, life: .5, size: 18 });
    if (ctx.health <= 0) finishDeath(reason);
  }

  function finishDeath(reason) {
    if (finished) return;
    finished = true;
    ctx.lose(reason);
  }

  /* ------------------------------------------------------------- update -- */
  function update(dt) {
    if (finished) return;
    time += dt;
    const g = 34, speed = 9;

    /* --- input direction (camera-relative, fixed yaw) --- */
    F.set(0, 0, -1); R.set(1, 0, 0);
    const ix = input.mx, iy = input.my;
    let vx = R.x * ix + F.x * iy, vz = R.z * ix + F.z * iy;
    const len = Math.hypot(vx, vz);
    if (len > 1) { vx /= len; vz /= len; }

    const accel = actor.onGround ? 62 : 34;
    actor.vel.x = damp(actor.vel.x, vx * speed, accel / speed, dt);
    actor.vel.z = damp(actor.vel.z, vz * speed, accel / speed, dt);

    /* --- jump / double jump --- */
    if (input.aJust) jumpBuf = .16; else jumpBuf = Math.max(0, jumpBuf - dt);
    if (jumpBuf > 0 && (actor.onGround || actor.coyote > 0 || jumps < 2)) {
      const first = actor.onGround || actor.coyote > 0;
      if (first) jumps = 0;
      if (jumps < 2) {
        actor.vel.y = jumps === 0 ? 13 : 12;
        jumps++;
        jumpBuf = 0; actor.coyote = 0;
        stretch = .5;
        audio.sfx(jumps === 1 ? 'jump' : 'flap');
        particles.spawn({ x: actor.pos.x, y: actor.pos.y + .1, z: actor.pos.z, count: 8, color: 0xc9d3e6, speed: 3, life: .35, size: 12, gravity: -6 });
      }
    }
    if (actor.onGround) jumps = 0;

    /* --- dash --- */
    dashCd = Math.max(0, dashCd - dt);
    if (input.bJust && dashCd <= 0) {
      dashCd = 1.3;
      const d = len > .2 ? [vx, vz] : [Math.sin(actor.mesh.rotation.y), Math.cos(actor.mesh.rotation.y)];
      dashDir.set(d[0], 0, d[1]).normalize();
      actor.vel.x = dashDir.x * 24; actor.vel.z = dashDir.z * 24;
      if (actor.vel.y < 0) actor.vel.y = Math.max(actor.vel.y, 2.5);
      audio.sfx('dash');
      ctx.shake(.2);
      particles.spawn({ x: actor.pos.x, y: actor.pos.y + .6, z: actor.pos.z, count: 14, color: 0x37f7ff, speed: 5, life: .4, size: 16, dir: { x: -dashDir.x, y: .3, z: -dashDir.z } });
    }

    moveActor(actor, dt, colliders(), { gravity: g, maxFall: 46 });

    /* --- squash & stretch --- */
    if (actor.onGround && actor.vel.y === 0 && squash < .02) squash = Math.max(0, squash - dt * 6);
    squash = damp(squash, 0, 8, dt);
    stretch = damp(stretch, 0, 9, dt);
    const sy = 1 + stretch * .5 - squash * .4;
    const sxz = 1 - stretch * .18 + squash * .3;

    actor.mesh.position.set(actor.pos.x, actor.pos.y + .02, actor.pos.z);
    actor.mesh.scale.set(sxz, sy, sxz);

    const horiz = Math.hypot(actor.vel.x, actor.vel.z);
    if (len > .1) {
      const target = Math.atan2(vx, vz);
      let d = ((target - actor.mesh.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
      actor.mesh.rotation.y += d * Math.min(1, dt * 14);
    }
    actor.mesh.rotation.z = damp(actor.mesh.rotation.z, -actor.vel.x * .02, 6, dt);
    animateCharacter(actor.mesh, { t: time, speed: clamp01(horiz / speed), air: !actor.onGround, flap: !actor.onGround ? 1 : 0 });

    if (hurtT > 0) {
      hurtT -= dt;
      actor.mesh.visible = Math.floor(hurtT * 14) % 2 === 0;
      if (hurtT <= 0) actor.mesh.visible = true;
    }

    /* --- fall out --- */
    if (actor.pos.y < -22) { respawn(true); }

    /* --- checkpoints: landing on a new roof --- */
    let best = -1, bestD = 1e9;
    ROOFS.forEach((r, i) => {
      const d = Math.hypot(actor.pos.x - r[0], actor.pos.z - r[1]);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best > cpIndex && bestD < ROOFS[best][2] / 2) {
      cpIndex = best;
      checkpoint.set(ROOFS[best][0], ROOFS[best][4] + .2, ROOFS[best][1]);
      if (best > 0) {
        audio.sfx('coin');
        ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2.4, 0)), camera, 'CHECKPOINT', '#8bff3f', .8);
      }
    }

    /* --- breadcrumbs --- */
    for (const c of crumbs) {
      if (c.got) continue;
      c.mesh.rotation.y += dt * 2;
      c.mesh.position.y = c.y0 + Math.sin(time * 3 + c.ph) * .22;
      const d = Math.hypot(actor.pos.x - c.mesh.position.x, actor.pos.z - c.mesh.position.z);
      if (d < 1.5 && Math.abs(actor.pos.y + .5 - (c.mesh.position.y - .5)) < 2) {
        c.got = true;
        c.mesh.visible = false;
        stats.crumbs++;
        audio.sfx('collect');
        ctx.shake(.12);
        particles.spawn({ x: c.mesh.position.x, y: c.mesh.position.y, z: c.mesh.position.z, count: 22, color: 0xffd166, speed: 6, life: .7, size: 18, gravity: -4 });
        ui.float(c.mesh.position.clone(), camera, '+1 BREADCRUMB', '#ffd166', .9);
        if (stats.crumbs >= 8) {
          stageActive = true;
          stageRing.material.opacity = .95;
          stage.material.opacity = .9;
          audio.sfx('power');
          ui.warn('THE STAGE IS LIVE!', 2);
        }
      }
    }

    /* --- tyres --- */
    for (const t of tyres) {
      t.mesh.position.x += t.dir * t.speed * dt;
      t.mesh.rotation.x += t.dir * t.speed * dt * 1.1;
      t.glow.position.copy(t.mesh.position);
      if (t.mesh.position.x > t.max) { t.dir = -1; }
      if (t.mesh.position.x < t.min) { t.dir = 1; }
      if (hurtT <= 0 &&
        Math.abs(actor.pos.x - t.mesh.position.x) < 1.4 &&
        Math.abs(actor.pos.z - t.mesh.position.z) < 1.3 &&
        actor.pos.y < t.y + .9 && actor.pos.y + actor.h > t.y - .9) {
        damage(t.mesh.position.x, t.mesh.position.z, 'tyre');
      }
    }

    /* --- oil --- */
    for (const o of oils) {
      const d = Math.hypot(actor.pos.x - o.pos.x, actor.pos.z - o.pos.z);
      if (d < o.r) {
        if (o.t <= 0) {
          o.t = 1.4;
          audio.sfx('slide');
          ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2, 0)), camera, 'SQUELCH', '#7b5cff', .9);
          actor.vel.x += rand(-7, 7); actor.vel.z += rand(-7, 7);
        }
        actor.vel.x *= (1 - dt * .3);
        actor.vel.z *= (1 - dt * .3);
        particles.spawn({ x: actor.pos.x, y: actor.pos.y + .1, z: actor.pos.z, count: 2, color: 0x7b5cff, speed: 2, life: .4, size: 12 });
      }
      o.t = Math.max(0, o.t - dt);
      o.mesh.children[1].rotation.z += dt * .4;
    }

    /* --- decorative pigeons scatter --- */
    for (const p of decorPigeons) {
      const d = Math.hypot(actor.pos.x - p.position.x, actor.pos.z - p.position.z);
      if (!p.userData.scared && d < 4) {
        p.userData.scared = true;
        p.userData.vy = rand(4, 7);
        p.userData.vx = rand(-3, 3); p.userData.vz = rand(-3, 3);
        audio.sfx('flap');
      }
      if (p.userData.scared) {
        p.position.y += p.userData.vy * dt;
        p.position.x += p.userData.vx * dt;
        p.position.z += p.userData.vz * dt;
        p.userData.vy -= 3 * dt;
        animateCharacter(p, { t: time * 3, air: true, flap: 1 });
        if (p.position.y < p.userData.home.y) { p.userData.scared = false; p.position.copy(p.userData.home); }
      } else {
        animateCharacter(p, { t: time + p.position.x, speed: 0 });
      }
    }

    /* --- balloon boy --- */
    boyT += dt * (2.5 + Math.min(2.6, time * .05));
    const bp = samplePath(boyT, TMP);
    if (bp) {
      boy.position.lerp(bp, 1 - Math.exp(-6 * dt));
      boy.position.y = bp.y + Math.sin(time * 2) * .25;
      boy.rotation.y = Math.atan2(actor.pos.x - boy.position.x, actor.pos.z - boy.position.z);
      boyGlow.position.copy(boy.position).add(new THREE.Vector3(0, 3.4, 0));
      animateCharacter(boy, { t: time * 2, speed: .4 });
      boy.userData.balloon.position.y = 5 + Math.sin(time * 1.7) * .3;
    }
    boyDist = Math.hypot(actor.pos.x - boy.position.x, actor.pos.z - boy.position.z);
    if (boyDist < 2.1 && hurtT <= 0 && !finished) {
      audio.sfx('caught');
      particles.spawn({ x: boy.position.x, y: boy.position.y + 2, z: boy.position.z, count: 40, color: 0xff2d55, speed: 8, life: .8, size: 22 });
      ctx.shake(1);
      ui.flash('hit');
      ctx.damage(1);
      ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2.6, 0)), camera, 'HE GRABBED YOU!', '#ff2d55', 1.2);
      if (ctx.health <= 0) { finishDeath('balloon'); return; }
      hurtT = 1.6;
      respawn(false);
      ui.warn('RUN! HE IS NOT FINISHED WITH YOU', 1.6);
      return;
    }
    if (boyDist < 16) {
      heartBeatT -= dt;
      if (heartBeatT <= 0) { heartBeatT = clamp(boyDist / 16, .35, 1); audio.sfx('heartbeat'); }
      ui.el.hud.style.boxShadow = `inset 0 0 ${Math.round((1 - boyDist / 16) * 160)}px rgba(255,45,85,${(1 - boyDist / 16) * .55})`;
    } else ui.el.hud.style.boxShadow = '';

    /* --- goal --- */
    const sr = ROOFS[9];
    if (stageActive) {
      stageRing.rotation.z += dt * .8;
      stage.scale.setScalar(1 + Math.sin(time * 4) * .12);
      const d = Math.hypot(actor.pos.x - sr[0], actor.pos.z - sr[1]);
      if (d < 3.4) {
        stageT += dt;
        stageRing.scale.setScalar(1 + stageT * .4);
        if (stageT > .8 && !finished) {
          finished = true;
          audio.sfx('win');
          particles.spawn({ x: sr[0], y: sr[4] + 2, z: sr[1], count: 70, color: 0x37f7ff, speed: 11, life: 1.2, size: 26, gravity: -6 });
          ctx.win();
          return;
        }
      } else stageT = Math.max(0, stageT - dt);
    }

    /* --- camera --- */
    const lead = new THREE.Vector3(actor.pos.x * .18, 0, actor.pos.z * .08);
    camPos.set(actor.pos.x + lead.x, Math.max(actor.pos.y + 9.5, 5), actor.pos.z + 12.5);
    camera.position.x = damp(camera.position.x, camPos.x, 7, dt);
    camera.position.y = damp(camera.position.y, camPos.y, 5, dt);
    camera.position.z = damp(camera.position.z, camPos.z, 7, dt);
    camLook.set(actor.pos.x, actor.pos.y + 1.7, actor.pos.z - 3.5);
    camera.lookAt(camLook);

    if (ctx.shadows) {
      dirLight.position.set(actor.pos.x + 26, actor.pos.y + 46, actor.pos.z + 22);
      dirLight.target.position.copy(actor.pos);
      dirLight.target.updateMatrixWorld();
    }

    particles.update(dt);

    /* --- HUD --- */
    const need = 8 - stats.crumbs;
    let obj = need > 0 ? `BREADCRUMBS <b>${stats.crumbs}/8</b>` : '<b>REACH THE STAGE!</b>';
    if (boyDist < 34) obj += ` · <b style="color:#ff4d5e">BALLOON BOY ${Math.round(boyDist)}m</b>`;
    ui.setObjective(obj);
    ui.setScore(`WALLS <b>${Math.round(time)}s</b>`);
    ui.ability(1, { label: 'JUMP', icon: 'A', fill: 1, ready: true });
    ui.ability(2, { label: 'DASH', icon: 'B', fill: 1 - dashCd / 1.3, ready: dashCd <= 0 });
    input.setLabels('JUMP', 'DASH');
  }

  /* sample a polyline of roof centres */
  function samplePath(t, out) {
    if (t <= 0 || boyPts.length < 2) return out.copy(boyPts[0]);
    const total = boyPathCum[boyPathCum.length - 1];
    if (t >= total) return out.copy(boyPts[boyPts.length - 1]);
    let i = 1;
    while (i < boyPathCum.length - 1 && boyPathCum[i] < t) i++;
    const seg = boyPathCum[i] - boyPathCum[i - 1] || 1;
    const k = (t - boyPathCum[i - 1]) / seg;
    out.copy(boyPts[i - 1]).lerp(boyPts[i], k);
    // glide over the gaps between roofs
    out.y = Math.max(boyPts[i - 1].y, boyPts[i].y) + 1.3;
    return out;
  }

  function dispose() {
    ui.el.hud.style.boxShadow = '';
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()); }
    });
    if (particles) particles.dispose();
  }

  return { music: 'ch1', health: 5, start: build, update, dispose, scene: () => scene, camera: () => camera };
}
