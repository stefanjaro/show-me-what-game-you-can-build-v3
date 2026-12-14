// ch5_raid.js — The Angel Raid: twin-stick arena defense of the mainframe
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, Input, makeTextPlane, cloudMesh, starField, glowSprite, box, sph, cyl, camScaleFor } from './engine.js';
import { UI } from './ui.js';
import { makeServerStack, makeKeyboardSword, makeDemon } from './actors.js';

const ARENA = { x: 9, z: 6 };

function makeDrone() {
  const g = new THREE.Group();
  const body = sph(.32, 0xf3ecff, { seg: 10, rough: .6 });
  g.add(body);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.24, .03, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffd76a, emissiveIntensity: 1 }));
  halo.rotation.x = Math.PI / 2; halo.position.y = .38; g.add(halo);
  for (const s of [-1, 1]) {
    const w = box(.4, .3, .05, 0xffffff); w.position.set(s * .3, .1, -.1); w.rotation.z = s * .5; g.add(w);
  }
  const harp = box(.08, .4, .08, 0xffd76a, { emissive: 0xffd76a, emissiveIntensity: .6 });
  harp.position.set(.3, -.1, .15); harp.rotation.z = .4; g.add(harp);
  return g;
}
function makeTurret() {
  const g = new THREE.Group();
  const base = cyl(.4, .5, .5, 0x8a8f9a, 8); base.position.y = .25; g.add(base);
  const head = sph(.3, 0xf3ecff, { seg: 10 }); head.position.y = .7; g.add(head);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.22, .025, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xff5d5d, emissive: 0xff5d5d, emissiveIntensity: 1 }));
  halo.rotation.x = Math.PI / 2; halo.position.y = 1.0; g.add(halo);
  return g;
}
function makeBoss() {
  const g = new THREE.Group();
  const stack = makeServerStack(2.6); stack.position.y = 0; g.add(stack);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xd8d0ee, roughness: .8, flatShading: true });
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.4, .08), wingMat);
      w.position.set(s * (1.2 + i * .18), 1 + i * .3, -.4);
      w.rotation.z = s * (.3 + i * .1); w.rotation.y = -s * .5;
      g.add(w);
    }
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.7, .06, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xff5d5d, emissive: 0xff5d5d, emissiveIntensity: 1.2 }));
  halo.rotation.x = Math.PI / 2; halo.position.y = 3.4; g.add(halo);
  const eye = sph(.18, 0xff5d5d, { seg: 10, emissive: 0xff0000, emissiveIntensity: 1.5 });
  eye.position.set(0, 2.9, 1.1); g.add(eye);
  g.userData.eye = eye;
  return g;
}

export function create(ctx) {
  const { STORY, Game } = ctx;
  let offs = [];
  let player, sword, playerGlow;
  let enemies = [], shots = [], bolts = [], pickups = [], allies = [], portals = [];
  let wave = 0, spawnQueue = [], spawnTimer = 0, betweenWaves = 0, boss = null;
  let integrity = 100, firing = false, aimId = -1, fireCd = 0, hurtCd = 0;
  let aimPoint = new THREE.Vector3(1, 0, 0);
  let t = 0, finished = false, coarse = false;
  let ray = new THREE.Raycaster();
  let plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let dealt = 0;

  const WAVES = [
    { drones: 4, turrets: 0, boss: false },
    { drones: 6, turrets: 1, boss: false },
    { drones: 7, turrets: 2, boss: false },
    { drones: 3, turrets: 1, boss: true },
  ];

  function build() {
    const g = new THREE.Group();
    E.setBg(0x0c1030, [0x0c1030, 30, 110]);
    g.add(starField(350, 130));
    // arena floor
    const floor = box(ARENA.x * 2 + 2, 1, ARENA.z * 2 + 2, 0xdfd8f5, { rough: 1 });
    floor.position.y = -.5; g.add(floor);
    // cloud skirt
    for (let i = 0; i < 16; i++) {
      const m = sph(U.rand(.8, 2), 0xf4f0ff, { seg: 8, rough: 1 });
      const a = U.rand(0, Math.PI * 2), r = U.rand(10, 14);
      m.position.set(Math.cos(a) * r, U.rand(-1.6, -.8), Math.sin(a) * r * .7);
      m.scale.y = .4; g.add(m);
    }
    // mainframe at center-back
    const mainframe = makeServerStack(2.6);
    mainframe.position.set(0, 0, -4.2); g.add(mainframe);
    const mfGlow = glowSprite(0x59ffa0, 5); mfGlow.position.set(0, 1.6, -3.6); g.add(mfGlow);
    const mfLabel = makeTextPlane({ lines: ['MAINFRAME', 'DO NOT DELETE'], w: 3.2, h: 1.1, size: 40, fg: '#59ffa0', bg: 'rgba(8,26,16,.9)', border: '#59ffa0' });
    mfLabel.position.set(0, 4.4, -4.2); g.add(mfLabel);
    // decorative servers
    for (const [x, z] of [[-7.5, -4], [7.5, -4], [-8, 3.5], [8, 3.5]]) {
      const s = makeServerStack(1.6); s.position.set(x, 0, z); g.add(s);
    }
    // portals (spawn gates)
    for (const [x, z] of [[-8, -5.5], [8, -5.5], [0, -5.8]]) {
      const p = new THREE.Mesh(new THREE.TorusGeometry(.9, .1, 10, 26),
        new THREE.MeshStandardMaterial({ color: 0xff7ad9, emissive: 0xff7ad9, emissiveIntensity: .8, roughness: .4 }));
      p.position.set(x, 1.2, z);
      p.userData.baseY = 1.2;
      g.add(p); portals.push(p);
    }
    // player
    player = new THREE.Group();
    const body = cyl(.22, .42, .95, 0xf3ecff, 8); body.position.y = .48; player.add(body);
    const head = sph(.2, 0xffe0c4, { seg: 10 }); head.position.y = 1.1; player.add(head);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffd76a, emissiveIntensity: 1 }));
    halo.rotation.x = Math.PI / 2; halo.position.y = 1.36; player.add(halo);
    sword = makeKeyboardSword(); sword.position.set(.4, .8, .2); sword.rotation.z = -.5; player.add(sword);
    playerGlow = glowSprite(0x7ae7ff, 1.8); playerGlow.position.y = .9; player.add(playerGlow);
    player.position.set(0, 0, 3.5);
    g.add(player);
    // ally demons (if deal made)
    dealt = Game.deal || 0;
    if (dealt >= 33) {
      const spots = dealt >= 66 ? [[-5.5, 1.5], [5.5, 1.5], [0, -1.5]] : [[-5.5, 1.5], [5.5, 1.5]];
      for (const [x, z] of spots) {
        const d = makeDemon({ tie: true, scale: .95 });
        d.position.set(x, 0, z);
        g.add(d);
        allies.push({ group: d, cd: U.rand(0, 1) });
      }
      UI.toast('Kevin sent "observers". They brought hellfire.');
    }
    // lights
    g.add(new THREE.AmbientLight(0x9988dd, .85));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.25); key.position.set(5, 12, 6); g.add(key);
    const pink = new THREE.PointLight(0xff7ad9, 1.2, 30); pink.position.set(0, 5, -5); g.add(pink);
    ctx.addScene(g);
  }

  function spawnPortalPos() {
    const p = U.pick(portals);
    return p.position.clone();
  }

  function spawnDrone() {
    const pos = spawnPortalPos();
    const d = makeDrone();
    d.position.copy(pos);
    d.scale.setScalar(.01);
    ctx.scene.add(d);
    enemies.push({ g: d, hp: 2, speed: U.rand(1.6, 2.2), cd: U.rand(1, 2.5), type: 'drone', r: .5 });
    E.sparkle(pos, 0xff7ad9, 14, { speed: 2 });
    E.tween({ dur: .4, ease: U.easeOutBack, update: k => d.scale.setScalar(Math.max(.01, k)) });
  }
  function spawnTurret() {
    const pos = spawnPortalPos();
    const tr = makeTurret();
    tr.position.copy(pos);
    ctx.scene.add(tr);
    enemies.push({ g: tr, hp: 3, speed: 0, cd: U.rand(1, 2), type: 'turret', r: .6, static: true });
    E.sparkle(pos, 0xff7ad9, 14, { speed: 2 });
  }
  function spawnBoss() {
    const pos = new THREE.Vector3(0, 0, -5.9);
    boss = makeBoss();
    boss.scale.setScalar(1.35);
    boss.position.copy(pos);
    ctx.scene.add(boss);
    enemies.push({ g: boss, hp: 40, hpMax: 40, speed: .55, cd: 2, type: 'boss', r: 1.4 });
    Audio.sfx('alarm');
    E.shake(.8, .6);
    UI.toast('SERAPH-9000 has entered the server room. It is upset about the optics.');
  }

  function startWave(i) {
    wave = i;
    const w = WAVES[i];
    spawnQueue = [];
    for (let k = 0; k < w.drones; k++) spawnQueue.push('drone');
    for (let k = 0; k < w.turrets; k++) spawnQueue.push('turret');
    spawnQueue.sort(() => Math.random() - .5);
    if (w.boss) spawnQueue.push('boss');
    spawnTimer = 0;
    UI.toast(`WAVE ${i + 1}. ${w.boss ? 'Something big is patching in.' : 'The Seraphim Liberation Front is escalating.'}`);
    Audio.setMusic('raid', 118 + i * 6);
  }

  function fireShot() {
    const dir = aimPoint.clone().sub(player.position); dir.y = 0;
    if (dir.length() < .01) return;
    dir.normalize();
    const m = sph(.12, 0x7ae7ff, { seg: 8, emissive: 0x7ae7ff, emissiveIntensity: 1.5 });
    m.position.copy(player.position).setY(.9).addScaledVector(dir, .6);
    const glow = glowSprite(0x7ae7ff, .8); m.add(glow);
    ctx.scene.add(m);
    shots.push({ m, dir, speed: 13, life: 1.4 });
    Audio.sfx('laser');
    E.sparkle(m.position, 0x7ae7ff, 2, { speed: .5, life: .2, grav: 0 });
  }

  function fireBolt(from, target, speed = 3.6, color = 0xff7ad9) {
    const dir = target.clone().sub(from); dir.y = 0; dir.normalize();
    const m = sph(.14, color, { seg: 8, emissive: color, emissiveIntensity: 1.4 });
    m.position.copy(from).setY(.9);
    m.add(glowSprite(color, .9));
    ctx.scene.add(m);
    bolts.push({ m, dir, speed, life: 6 });
  }

  function damagePlayer(n) {
    if (hurtCd > 0) return;
    hurtCd = .5;
    integrity -= n;
    Audio.sfx('hit');
    E.shake(.6, .35);
    E.sparkle(player.position, 0xff5d5d, 18, { speed: 3 });
    UI.meter('SERVER INTEGRITY', integrity / 100);
    if (integrity <= 0) {
      integrity = 100;
      UI.meter('SERVER INTEGRITY', 1);
      Game.addChaos(20);
      Audio.sfx('lose');
      UI.toast('You got fired. HR reinstated you. Server integrity restored. Chaos +20.');
      // clear enemies
      for (const e of enemies) ctx.scene.remove(e.g);
      enemies = []; bolts.forEach(b => ctx.scene.remove(b.m)); bolts = [];
      spawnQueue = []; boss = null;
      startWave(0);
    }
  }

  function killEnemy(e) {
    const idx = enemies.indexOf(e);
    if (idx >= 0) enemies.splice(idx, 1);
    ctx.scene.remove(e.g);
    E.sparkle(e.g.position, e.type === 'boss' ? 0xff5d5d : 0xffd76a, e.type === 'boss' ? 60 : 20, { speed: 4 });
    Audio.sfx(e.type === 'boss' ? 'boom' : 'splat');
    if (e.type === 'boss') {
      E.shake(1.2, .8);
      UI.toast('SERAPH-9000 deleted. The Greater Good has been postponed.');
    } else if (Math.random() < .3) {
      const pk = sph(.2, 0x59ffa0, { seg: 8, emissive: 0x59ffa0, emissiveIntensity: 1 });
      pk.position.copy(e.g.position); pk.position.y = .5;
      pk.add(glowSprite(0x59ffa0, 1.2));
      ctx.scene.add(pk);
      pickups.push({ m: pk, life: 8 });
    }
  }

  async function finish() {
    if (finished) return;
    finished = true;
    UI.prompt(null); UI.meter(null); UI.showJoy(false); UI.showFire(false);
    Audio.sfx('win');
    await E.wait(.8);
    await UI.say(STORY.CH5_OUTRO);
    ctx.done();
  }

  async function enter() {
    build();
    coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    E.camFree = true;
    const k = camScaleFor(E.aspect(), 1.5, 2.6);
    E.camera.position.set(0, 12.5 * k, 8.5 * k);
    E.camera.lookAt(0, 0, -1);
    Audio.setMusic('raid', 118);
    UI.meter('SERVER INTEGRITY', 1);
    UI.showJoy(true);
    UI.showFire(coarse);
    await UI.say(STORY.CH5_INTRO);
    UI.prompt(coarse ? 'Left: move. Right: aim + fire.' : 'WASD move. Mouse aim. Hold click or SPACE to fire.');
    startWave(0);
  }

  function update(dt) {
    t += dt;
    if (finished) return;
    hurtCd = Math.max(0, hurtCd - dt);
    // movement
    let mx = 0, mz = 0;
    if (Input.key('KeyW') || Input.key('ArrowUp')) mz -= 1;
    if (Input.key('KeyS') || Input.key('ArrowDown')) mz += 1;
    if (Input.key('KeyA') || Input.key('ArrowLeft')) mx -= 1;
    if (Input.key('KeyD') || Input.key('ArrowRight')) mx += 1;
    if (UI.joy.active) { mx += UI.joy.dx; mz += UI.joy.dy; }
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const spd = 5.2;
    player.position.x = U.clamp(player.position.x + mx * spd * dt, -ARENA.x, ARENA.x);
    player.position.z = U.clamp(player.position.z + mz * spd * dt, -ARENA.z, ARENA.z);
    player.position.y = Math.abs(Math.sin(t * 9)) * .05 * Math.min(1, len);
    // aim
    if (!coarse) updateAim(Input.x, Input.y);
    const wantFire = firing || Input.key('Space');
    if (wantFire) {
      fireCd -= dt;
      if (fireCd <= 0) { fireCd = .16; fireShot(); }
    } else fireCd = Math.min(fireCd, .05);
    // face aim
    const ad = aimPoint.clone().sub(player.position);
    if (ad.length() > .05) player.rotation.y = Math.atan2(ad.x, ad.z);
    // spawn
    if (spawnQueue.length) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = .7;
        const s = spawnQueue.shift();
        if (s === 'drone') spawnDrone(); else if (s === 'turret') spawnTurret(); else spawnBoss();
      }
    } else if (enemies.length === 0 && !betweenWaves) {
      betweenWaves = 2.2;
      UI.toast('Wave cleared. The server hums on. Grab the coffee.');
      Audio.sfx('good');
    }
    if (betweenWaves > 0) {
      betweenWaves -= dt;
      if (betweenWaves <= 0) {
        betweenWaves = 0;
        if (wave + 1 < WAVES.length) startWave(wave + 1);
        else finish();
      }
    }
    // enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const to = player.position.clone().sub(e.g.position); to.y = 0;
      const dist = to.length(); to.normalize();
      if (!e.static) e.g.position.addScaledVector(to, e.speed * dt);
      e.g.position.y = e.type === 'boss' ? Math.sin(t * 2) * .2 + .1 : .9 + Math.sin(t * 4 + i) * .1;
      e.g.rotation.y = Math.atan2(to.x, to.z);
      e.cd -= dt;
      if (e.cd <= 0) {
        if (e.type === 'drone') { e.cd = 2.6; fireBolt(e.g.position, player.position, 3.6); Audio.sfx('laser'); }
        else if (e.type === 'turret') { e.cd = 2.0; fireBolt(e.g.position, player.position, 4.2); Audio.sfx('laser'); }
        else {
          e.cd = 1.9;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + t;
            const tgt = e.g.position.clone().add(new THREE.Vector3(Math.cos(a) * 3, 0, Math.sin(a) * 3));
            fireBolt(e.g.position, tgt, 3.2, 0xff5d5d);
          }
          Audio.sfx('flare');
        }
      }
      // contact
      if (dist < e.r + .45) {
        damagePlayer(e.type === 'boss' ? 20 : 12);
        if (e.type !== 'boss') killEnemy(e);
      }
    }
    // player shots
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.life -= dt;
      s.m.position.addScaledVector(s.dir, s.speed * dt);
      let dead = s.life <= 0;
      for (const e of enemies) {
        if (s.m.position.distanceTo(e.g.position.clone().setY(.9)) < e.r + .3) {
          e.hp -= 1; dead = true;
          E.sparkle(s.m.position, 0x7ae7ff, 8, { speed: 2 });
          Audio.sfx('hit');
          if (e.hp <= 0) killEnemy(e);
          break;
        }
      }
      if (dead) { ctx.scene.remove(s.m); shots.splice(i, 1); }
    }
    // enemy bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.m.position.addScaledVector(b.dir, b.speed * dt);
      let dead = b.life <= 0;
      if (b.m.position.distanceTo(player.position.clone().setY(.9)) < .5) {
        damagePlayer(9); dead = true;
      }
      if (Math.abs(b.m.position.x) > ARENA.x + 2 || Math.abs(b.m.position.z) > ARENA.z + 2) dead = true;
      if (dead) { ctx.scene.remove(b.m); bolts.splice(i, 1); }
    }
    // allies
    for (const a of allies) {
      a.cd -= dt;
      a.group.rotation.y += dt * .5;
      if (a.cd <= 0) {
        let best = null, bd = 9;
        for (const e of enemies) { const d = e.g.position.distanceTo(a.group.position); if (d < bd) { bd = d; best = e; } }
        if (best) {
          a.cd = dealt >= 66 ? .5 : .8;
          fireBolt(a.group.position.clone().setY(1), best.g.position, 6, 0xff8a3d);
          Audio.sfx('laser');
        } else a.cd = .3;
      }
    }
    // pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      p.m.rotation.y += dt * 2;
      p.m.position.y = .5 + Math.sin(t * 3) * .1;
      if (p.m.position.distanceTo(player.position) < .8) {
        integrity = Math.min(100, integrity + 15);
        UI.meter('SERVER INTEGRITY', integrity / 100);
        Audio.sfx('coin');
        UI.toast('Coffee. +15 integrity. It is decaf. It is still coffee.');
        ctx.scene.remove(p.m); pickups.splice(i, 1);
      } else if (p.life <= 0) { ctx.scene.remove(p.m); pickups.splice(i, 1); }
    }
    // portals idle
    for (const p of portals) { p.rotation.z += dt; p.position.y = p.userData.baseY + Math.sin(t * 2 + p.position.x) * .1; }
    // low integrity warning
    if (integrity < 30 && Math.random() < .02) UI.toast('Server integrity critical. The mainframe is giving you a look.');
  }

  function updateAim(cx, cy) {
    const ndc = new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, E.camera);
    const pt = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, pt)) aimPoint.copy(pt);
  }

  function onPointerDown(e) {
    if (UI.busy || finished) return;
    if (coarse && e.clientX < innerWidth * .45) {
      UI.joyStart(e.clientX, e.clientY, e.pointerId);
    } else {
      aimId = e.pointerId;
      updateAim(e.clientX, e.clientY);
      firing = true;
    }
  }
  function onPointerMove(e) {
    if (e.pointerId === aimId) { updateAim(e.clientX, e.clientY); return; }
    if (coarse) UI.joyMove(e.clientX, e.clientY, e.pointerId);
    else if (e.pointerType === 'mouse') updateAim(e.clientX, e.clientY);
  }
  function onPointerUp(e) {
    if (e.pointerId === aimId) { aimId = -1; firing = false; }
    UI.joyEnd(e.pointerId);
  }
  function onKey(e) {
    if (e.code === 'Space') { firing = true; }
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null); UI.meter(null); UI.showJoy(false); UI.showFire(false);
    E.camFree = false;
  }

  return {
    enter, exit, update, onPointerDown, onPointerMove, onPointerUp, onKey,
    debugInfo: () => ({ wave, enemies: enemies.length, integrity, queue: spawnQueue.length, boss: !!(boss && enemies.some(e => e.g === boss)), finished, bw: +betweenWaves.toFixed(2), wave, allies: allies.length, shots: shots.length, bolts: bolts.length, list: enemies.map(e => ({ x: +e.g.position.x.toFixed(2), z: +e.g.position.z.toFixed(2), type: e.type, hp: e.hp })) }),
    debugEnemies: () => enemies.map(e => ({ x: +e.g.position.x.toFixed(2), z: +e.g.position.z.toFixed(2), type: e.type, hp: e.hp })),
    debugAim: (x, z) => { aimPoint.set(x, 0, z); },
    debugDamage: (n) => damagePlayer(n),
    debugBoss: () => { if (!boss || !enemies.includes(boss)) spawnBoss(); },
    debugWin: () => { for (const e of enemies.slice()) killEnemy(e); spawnQueue = []; },
  };
}
