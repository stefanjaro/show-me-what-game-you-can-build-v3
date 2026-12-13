/* =========================================================================
   CHAPTER 3 — THE DEBATE : stealth, spotlights, stolen notes
   ========================================================================= */
import * as THREE from 'three';
import { PAL, Particles, makeChicken, makePigeon, glow, ring, animateCharacter, makeVisionCone, makeSpotlight } from '../art.js';
import { makeActor, moveFlat, los } from '../physics.js';
import { clamp, damp, rand, TAU, clamp01 } from '../core.js';

const HW = 22, HD = 17;               // half-width / half-depth of the hall

const CARD_POS = [
  [-16, -10], [14, -6], [-8, 4], [10, 9], [0, -1]
];

const GUARD_ROUTES = [
  [[-19, -13], [19, -13], [19, -9.5], [-19, -9.5]],
  [[-16, -15], [-16, 13], [-12.5, 13], [-12.5, -15]],
  [[16, -15], [16, 13], [12.5, 13], [12.5, -15]]
];

export function createChapter(ctx) {
  const { ui, audio, input, stats } = ctx;
  let scene, camera, particles, actor;
  let walls = [], obstacles = [];
  let cards = [], guards = [], spots = [], pebbles = [];
  let detect = 0, caughtT = 0, lightsOn = false, ducking = false;
  let pebbleCd = 0, finished = false, time = 0, vig = 0;
  let podium, podiumGlow, gotAll = false;
  let playerRing;
  let camOff = new THREE.Vector3(0, 23, 15);
  const TMP = new THREE.Vector3();

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0a22);
    scene.fog = new THREE.Fog(0x151038, 40, 130);
    camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 300);
    particles = new Particles(500); scene.add(particles.points); ctx.particles = particles;

    scene.add(new THREE.HemisphereLight(0x6a5cc4, 0x171232, .55));
    const dir = new THREE.DirectionalLight(0xb9a8ff, .7);
    dir.position.set(14, 40, 18);
    dir.castShadow = ctx.shadows;
    if (ctx.shadows) {
      dir.shadow.mapSize.set(1024, 1024);
      const c = dir.shadow.camera; c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 1; c.far = 120;
      dir.shadow.bias = -.0016;
    }
    scene.add(dir, dir.target);

    /* floor + walls */
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 6, HD * 2 + 6), new THREE.MeshLambertMaterial({ color: 0x3b1f33 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(10, HD * 2), new THREE.MeshLambertMaterial({ color: 0x8a1f3d }));
    carpet.rotation.x = -Math.PI / 2; carpet.position.y = .02; scene.add(carpet);

    const wallMat = new THREE.MeshLambertMaterial({ color: 0x241d4a, flatShading: true });
    const mkWall = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 11, d), wallMat);
      m.position.set(x, 5.5, z); m.receiveShadow = true; scene.add(m);
      obstacles.push(new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, 11, z + d / 2)));
    };
    mkWall(0, -HD - 1, HW * 2 + 4, 2);
    mkWall(-HW - 1, 0, 2, HD * 2 + 4);
    mkWall(HW + 1, 0, 2, HD * 2 + 4);
    mkWall(-HW / 2 - 5, HD + 1, HW - 8, 2);
    mkWall(HW / 2 + 5, HD + 1, HW - 8, 2);

    /* desks */
    const deskMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2f, flatShading: true });
    const deskTop = new THREE.MeshLambertMaterial({ color: 0x8a6240, flatShading: true });
    const rows = [-8, -3, 2, 7];
    for (const z of rows) {
      for (let x = -18; x <= 18; x += 6) {
        if (Math.abs(x) < 3.2 && z < 0) continue;
        const g = new THREE.Group();
        const top = new THREE.Mesh(new THREE.BoxGeometry(4.4, .28, 1.7), deskTop);
        top.position.y = 1.05; top.castShadow = true; g.add(top);
        for (const sx of [-1.9, 1.9]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(.24, 1.05, 1.4), deskMat);
          leg.position.set(sx, .52, 0); g.add(leg);
        }
        const chair = new THREE.Mesh(new THREE.BoxGeometry(1.2, .16, 1.1), deskMat);
        chair.position.set(0, .62, 1.5); g.add(chair);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, .16), deskMat);
        back.position.set(0, 1.1, 2); g.add(back);
        g.position.set(x + rand(-.4, .4), 0, z + rand(-.3, .3));
        scene.add(g);
        const bx = g.position.x, bz = g.position.z;
        obstacles.push(new THREE.Box3(new THREE.Vector3(bx - 2.3, 0, bz - .95), new THREE.Vector3(bx + 2.3, 1.3, bz + .95)));
        obstacles.push(new THREE.Box3(new THREE.Vector3(bx - .7, 0, bz + 1.3), new THREE.Vector3(bx + .7, 1.3, bz + 2.2)));
      }
    }

    /* pillars */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.1, 11, 8), new THREE.MeshLambertMaterial({ color: 0x3a3270, flatShading: true }));
      p.position.set(sx * 9, 5.5, sz * 5); p.castShadow = true; scene.add(p);
      obstacles.push(new THREE.Box3(new THREE.Vector3(sx * 9 - 1, 0, sz * 5 - 1), new THREE.Vector3(sx * 9 + 1, 11, sz * 5 + 1)));
    }

    /* podium / exit */
    podium = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 3), new THREE.MeshLambertMaterial({ color: 0x7a4a2b, flatShading: true }));
    base.position.y = .7; base.castShadow = true; podium.add(base);
    const top2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.6), new THREE.MeshLambertMaterial({ color: 0x9a6238, flatShading: true }));
    top2.position.set(0, 2.2, -.3); podium.add(top2);
    podium.position.set(0, 0, -14);
    scene.add(podium);
    obstacles.push(new THREE.Box3(new THREE.Vector3(-2.5, 0, -15.5), new THREE.Vector3(2.5, 3.4, -12.5)));
    podiumGlow = glow(0x37f7ff, 6, .25);
    podiumGlow.position.set(0, 3.4, -14);
    scene.add(podiumGlow);
    const pring = ring(0x37f7ff, 2.6, .14);
    pring.position.set(0, .06, -11.5); pring.material.opacity = .25;
    scene.add(pring);
    podium.userData.ring = pring;

    /* note cards */
    for (let i = 0; i < CARD_POS.length; i++) {
      const [x, z] = CARD_POS[i];
      const g = new THREE.Group();
      const paper = new THREE.Mesh(new THREE.BoxGeometry(.9, .05, 1.2), new THREE.MeshLambertMaterial({ color: 0xfff8dc, emissive: 0xffe9a0, emissiveIntensity: .7 }));
      g.add(paper);
      const gl = glow(0xffe9a0, 2.6, .8); gl.position.y = .3; g.add(gl);
      g.position.set(x, 1.3, z);
      scene.add(g);
      cards.push({ mesh: g, got: false, y0: 1.3, ph: rand(0, TAU) });
    }

    /* guards */
    GUARD_ROUTES.forEach((route, i) => guards.push(makeGuard(route, i)));

    /* sweeping spotlights */
    for (let i = 0; i < 2; i++) {
      const s = makeSpotlight(0xfff3c4);
      s.position.set(0, 11, i === 0 ? -6 : 5);
      scene.add(s);
      spots.push({ mesh: s, phase: i * Math.PI, x: 0, dir: i ? -1 : 1, speed: 8 + i * 2.2, r: 3.4 });
    }

    /* player */
    actor = makeActor(0, 0, 14.5, .6, 1.1);
    actor.mesh = makePigeon({ color: 0x5d6b8c, light: 0x93a1bd, dark: 0x46506b });
    actor.mesh.position.set(0, 0, 14.5);
    scene.add(actor.mesh);
    const halo = glow(0x37f7ff, 3.4, .35);
    halo.position.y = 1.6; actor.mesh.add(halo);
    playerRing = ring(0x37f7ff, 1.45, .17);
    playerRing.position.set(0, .07, 14.5);
    playerRing.material.opacity = .95;
    scene.add(playerRing);

    camOff.set(0, 23, 15);
    updateCam();
    camera.lookAt(0, 0, -2);

    cards.forEach(c => c.got = false);
    detect = 0; caughtT = 0; lightsOn = false; gotAll = false;
    pebbleCd = 0; finished = false; time = 0; stats.caught = 0;
  }

  function updateCam() {
    const k = clamp(1.45 / (innerWidth / innerHeight), 1, 1.95);
    camOff.set(0, 23 * k, 15 * k);
    if (camera) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  }

  function makeGuard(route, idx) {
    const g = makeChicken({ color: idx === 1 ? 0xf0e2cc : 0xfff6e8 });
    g.scale.setScalar(1.05);
    const p = route[0];
    g.position.set(p[0], 0, p[1]);
    scene.add(g);

    const cone = makeVisionCone(0.62, 11, 0xff3b5c, .3);
    g.add(cone);

    // little earpiece / suit vibe
    const tag = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .1), new THREE.MeshBasicMaterial({ color: 0x37f7ff }));
    tag.position.set(0, 2.9, .45); g.add(tag);

    return {
      mesh: g, cone, route, wp: 1, state: 'patrol', speed: 2.7,
      yaw: 0, targetYaw: 0, waitT: 0, investigate: null, invT: 0,
      lastSeen: null, idx, flash: 0, baseRange: 11
    };
  }

  function guardSees(g, px, pz, rangeMul = 1) {
    const gx = g.mesh.position.x, gz = g.mesh.position.z;
    const dx = px - gx, dz = pz - gz;
    const d = Math.hypot(dx, dz);
    const range = g.baseRange * rangeMul;
    if (d > range) return false;
    const fwdX = Math.sin(g.yaw), fwdZ = Math.cos(g.yaw);
    const dot = (dx * fwdX + dz * fwdZ) / (d || 1);
    if (dot < Math.cos(.62)) return false;
    if (!los(gx, gz, px, pz, obstacles, 1.1)) return false;
    return true;
  }

  function caught(reason) {
    if (caughtT > 0 || finished) return;
    caughtT = 1.5;
    stats.caught++;
    ctx.damage(1, reason);
    audio.sfx('caught');
    ui.flash('hit');
    ctx.shake(.5);
    ui.float(actor.mesh.position.clone().add(new THREE.Vector3(0, 2.4, 0)), camera, 'ESCORTED OUT', '#ff4d5e', 1.1);
    particles.spawn({ x: actor.pos.x, y: 1, z: actor.pos.z, count: 24, color: 0xff4d5e, speed: 7, life: .7, size: 18 });
    if (ctx.health <= 0) { finished = true; ctx.lose('caught'); return; }
    setTimeout(() => {
      if (finished) return;
      actor.pos.set(0, 0, 14.5); actor.vel.set(0, 0, 0);
      detect = 0;
      guards.forEach((g, i) => {
        g.state = 'patrol'; g.wp = 1; g.investigate = null;
        const p = g.route[0];
        g.mesh.position.set(p[0], 0, p[1]);
      });
    }, 900);
  }

  function throwPebble() {
    pebbleCd = 3;
    const dirX = Math.sin(actor.mesh.rotation.y), dirZ = Math.cos(actor.mesh.rotation.y);
    const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 6, 5), new THREE.MeshLambertMaterial({ color: 0xb9bec9, flatShading: true }));
    m.position.set(actor.pos.x, 1.1, actor.pos.z);
    scene.add(m);
    audio.sfx('throw');
    const tx = actor.pos.x + dirX * 9, tz = actor.pos.z + dirZ * 9;
    pebbles.push({ mesh: m, tx, tz, t: 0, dur: .55, y0: 1.1, landed: false });
  }

  function onLanded(x, z) {
    audio.sfx('stamp');
    const r = ring(0x37f7ff, 1, .3);
    r.position.set(x, .08, z); scene.add(r);
    const t0 = performance.now();
    const anim = () => {
      const k = (performance.now() - t0) / 500;
      if (k >= 1) { scene.remove(r); r.geometry.dispose(); r.material.dispose(); return; }
      r.scale.setScalar(1 + k * 4); r.material.opacity = .9 * (1 - k);
      requestAnimationFrame(anim);
    };
    anim();
    particles.spawn({ x, y: .4, z, count: 10, color: 0x37f7ff, speed: 4, life: .5, size: 14 });
    let drew = 0;
    for (const g of guards) {
      const d = Math.hypot(g.mesh.position.x - x, g.mesh.position.z - z);
      if (d < 16) {
        g.state = 'investigate';
        g.investigate = new THREE.Vector2(x, z);
        g.invT = 5.5;
        drew++;
      }
    }
    if (drew) ui.float(TMP.set(x, 1.6, z).clone(), camera, 'HMM?', '#37f7ff', .85);
  }

  /* ------------------------------------------------------------- update -- */
  function update(dt) {
    if (finished) return;
    time += dt;
    ducking = input.bHeld;

    /* --- movement --- */
    const speed = ducking ? 3.9 : 7.6;
    actor.vel.x = damp(actor.vel.x, input.mx * speed, 13, dt);
    actor.vel.z = damp(actor.vel.z, input.my * speed, 13, dt);
    moveFlat(actor, dt, obstacles);
    actor.pos.x = clamp(actor.pos.x, -HW + .8, HW - .8);
    actor.pos.z = clamp(actor.pos.z, -HD + .8, HD + .8);
    const horiz = Math.hypot(actor.vel.x, actor.vel.z);
    actor.mesh.position.set(actor.pos.x, 0, actor.pos.z);
    if (horiz > .5) {
      const target = Math.atan2(actor.vel.x, actor.vel.z);
      let d = ((target - actor.mesh.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
      actor.mesh.rotation.y += d * Math.min(1, dt * 14);
    }
    const duckK = ducking ? .72 : 1;
    actor.mesh.scale.set(1, duckK, 1);
    if (playerRing) playerRing.material.opacity = ducking ? .45 : .95;
    animateCharacter(actor.mesh, { t: time, speed: clamp01(horiz / 6) });
    actor.mesh.visible = caughtT > 0 ? Math.floor(caughtT * 14) % 2 === 0 : true;

    /* --- pebble --- */
    pebbleCd = Math.max(0, pebbleCd - dt);
    if (input.aJust && pebbleCd <= 0 && caughtT <= 0) throwPebble();
    for (let i = pebbles.length - 1; i >= 0; i--) {
      const p = pebbles[i];
      p.t += dt;
      const k = clamp01(p.t / p.dur);
      p.mesh.position.x = damp(p.mesh.position.x, p.tx, 12, dt);
      p.mesh.position.z = damp(p.mesh.position.z, p.tz, 12, dt);
      p.mesh.position.y = p.y0 + Math.sin(k * Math.PI) * 2.2;
      p.mesh.rotation.x += dt * 9;
      if (k >= 1) {
        onLanded(p.mesh.position.x, p.mesh.position.z);
        scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose();
        pebbles.splice(i, 1);
      }
    }

    /* --- cards --- */
    let got = 0;
    for (const c of cards) {
      if (c.got) { got++; continue; }
      c.mesh.rotation.y += dt * 1.6;
      c.mesh.position.y = c.y0 + Math.sin(time * 3 + c.ph) * .16;
      if (Math.hypot(c.mesh.position.x - actor.pos.x, c.mesh.position.z - actor.pos.z) < 1.7) {
        c.got = true; c.mesh.visible = false;
        stats.cards++;
        audio.sfx('coin');
        particles.spawn({ x: c.mesh.position.x, y: 1.4, z: c.mesh.position.z, count: 22, color: 0xffe9a0, speed: 6, life: .7, size: 18 });
        ui.float(c.mesh.position.clone(), camera, `NOTE ${stats.cards}/5`, '#ffe9a0', .95);
        if (stats.cards >= 5 && !gotAll) {
          gotAll = true;
          podiumGlow.material.opacity = .95;
          podium.userData.ring.material.opacity = .95;
          audio.sfx('power');
          ui.warn('NOTES SECURED — GET TO THE PODIUM!', 2.4);
        }
      }
    }

    /* --- lights on after 3 --- */
    if (!lightsOn && stats.cards >= 3) {
      lightsOn = true;
      ui.warn('SOMEONE LEFT THE LIGHTS ON', 2.2);
      audio.sfx('alarm');
      const rep = makeGuard([[-18, 10], [18, 10], [18, -4], [-18, -4]], 9);
      rep.speed = 3.4; rep.baseRange = 13;
      rep.mesh.scale.setScalar(1);
      // give the reporter a camera flash instead of a tag
      guards.push(rep);
      for (const g of guards) { g.baseRange = g.baseRange * 1.22; g.cone.userData.mat.opacity = .34; }
    }

    /* --- detection --- */
    let seen = false, strongest = 0;
    const rangeMul = ducking ? .68 : 1;
    if (caughtT <= 0) {
      for (const g of guards) {
        const sees = guardSees(g, actor.pos.x, actor.pos.z, rangeMul);
        const d = Math.hypot(g.mesh.position.x - actor.pos.x, g.mesh.position.z - actor.pos.z);
        if (sees) {
          seen = true;
          const s = 42 * (1.15 - clamp01(d / g.baseRange) * .55) * (ducking ? .55 : 1);
          strongest = Math.max(strongest, s);
          g.flash = .5;
        }
        g.cone.userData.mat.color.setHex(sees ? 0xff2d55 : 0xff3b5c);
        g.cone.userData.mat.opacity = (sees ? .5 : (lightsOn ? .34 : .3)) * (g.state === 'investigate' ? .7 : 1);
      }
      for (const sp of spots) {
        const d = Math.hypot(sp.x - actor.pos.x, sp.z - actor.pos.z);
        if (d < sp.r) { seen = true; strongest = Math.max(strongest, 55 * (1 - d / sp.r) + 18); }
      }
    }

    if (caughtT > 0) {
      caughtT -= dt;
      detect = Math.max(0, detect - dt * 60);
    } else if (seen) {
      detect += strongest * dt;
      vig = Math.min(1, vig + dt * 3);
    } else {
      detect -= dt * 34;
      vig = Math.max(0, vig - dt * 1.6);
    }
    detect = clamp(detect, 0, 100);
    if (detect >= 100) caught('spotted');

    /* --- guards --- */
    for (const g of guards) {
      const px = actor.pos.x, pz = actor.pos.z;
      const distToPlayer = Math.hypot(g.mesh.position.x - px, g.mesh.position.z - pz);
      const sees = guardSees(g, px, pz, rangeMul);

      if (g.state === 'patrol' || g.state === 'investigate') {
        let tx, tz;
        if (g.state === 'investigate') {
          g.invT -= dt;
          tx = g.investigate.x; tz = g.investigate.y;
          if (g.invT <= 0) { g.state = 'patrol'; g.investigate = null; }
        } else {
          const w = g.route[g.wp];
          tx = w[0]; tz = w[1];
          if (Math.hypot(g.mesh.position.x - tx, g.mesh.position.z - tz) < 1.2) {
            g.waitT = g.waitT > 0 ? g.waitT - dt : .5;
            if (g.waitT <= 0) { g.wp = (g.wp + 1) % g.route.length; g.waitT = .5; }
            tx = g.route[g.wp][0]; tz = g.route[g.wp][1];
          }
        }
        const dx = tx - g.mesh.position.x, dz = tz - g.mesh.position.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > .4) {
          g.mesh.position.x += dx / d * g.speed * dt;
          g.mesh.position.z += dz / d * g.speed * dt;
          g.targetYaw = Math.atan2(dx, dz);
        }
      }

      /* facing: look at player when they can be seen, else keep heading */
      if (sees && distToPlayer < g.baseRange * 1.4) {
        g.targetYaw = Math.atan2(px - g.mesh.position.x, pz - g.mesh.position.z);
      }
      let yd = ((g.targetYaw - g.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      g.yaw += yd * Math.min(1, dt * (sees ? 7 : 3.4));
      g.mesh.rotation.y = g.yaw;
      g.cone.rotation.y = 0;

      const moving = Math.abs(yd) > .1 || g.state !== 'patrol';
      animateCharacter(g.mesh, { t: time * 1.5 + g.idx, speed: moving ? .7 : .1 });
      if (g.flash > 0) g.flash -= dt;

      /* grab if touching and seeing */
      if (sees && distToPlayer < 2.1 && caughtT <= 0) detect = 100;
    }

    /* --- spotlights sweep --- */
    for (const sp of spots) {
      sp.x += sp.dir * sp.speed * dt;
      if (sp.x > HW - 5) { sp.dir = -1; }
      if (sp.x < -HW + 5) { sp.dir = 1; }
      sp.mesh.position.x = sp.x;
      sp.mesh.rotation.z = Math.sin(time * .8 + sp.phase) * .18;
      const lit = Math.hypot(sp.x - actor.pos.x, sp.z - actor.pos.z) < sp.r;
      sp.mesh.userData.mat.opacity = lit ? .3 : .13;
    }

    /* --- goal --- */
    if (gotAll) {
      podiumGlow.scale.setScalar(1 + Math.sin(time * 4) * .15);
      podium.userData.ring.rotation.z += dt;
      if (Math.hypot(actor.pos.x - 0, actor.pos.z - (-11.5)) < 2.6 && caughtT <= 0) {
        finished = true;
        audio.sfx('win');
        particles.spawn({ x: 0, y: 2, z: -14, count: 70, color: 0x37f7ff, speed: 11, life: 1.2, size: 24 });
        ctx.win();
        return;
      }
    }

    /* --- camera --- */
    const k = clamp(1.55 / (innerWidth / innerHeight), 1, 2.0);
    const px = actor.pos.x, pz = actor.pos.z;
    if (playerRing) {
      playerRing.position.set(px, .07, pz);
      playerRing.rotation.z += dt * 1.7;
    }
    camera.position.x = damp(camera.position.x, px * .45, 5, dt);
    camera.position.y = damp(camera.position.y, 20 * k, 5, dt);
    camera.position.z = damp(camera.position.z, pz * .4 + 15 * k, 5, dt);
    camera.lookAt(px * .5, 0, pz * .65);

    particles.update(dt);

    /* --- HUD --- */
    ui.setObjective(gotAll ? '<b>REACH THE PODIUM</b>' : `NOTES <b>${stats.cards}/5</b>`);
    ui.setScore(caughtT > 0 ? '<b style="color:#ff4d5e">ESCAPED… FOR NOW</b>' : `DETECTION <b>${Math.round(detect)}%</b>`);
    ui.ability(1, { label: 'PEBBLE', icon: 'A', fill: 1 - pebbleCd / 3, ready: pebbleCd <= 0 });
    ui.ability(2, { label: ducking ? 'DUCKED' : 'DUCK', icon: 'B', fill: ducking ? 1 : .35, ready: !ducking });
    input.setLabels('THROW', 'DUCK');
    ui.el.hud.style.boxShadow = vig > .02 ? `inset 0 0 ${Math.round(vig * 170)}px rgba(255,45,85,${vig * .6})` : '';
  }

  function resize() { updateCam(); }

  function dispose() {
    ui.el.hud.style.boxShadow = '';
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()); }
    });
    if (particles) particles.dispose();
  }

  return { music: 'ch3', health: 4, start: build, update, resize, dispose, scene: () => scene, camera: () => camera };
}
