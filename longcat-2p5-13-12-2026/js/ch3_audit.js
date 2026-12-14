// ch3_audit.js — The Audit: sneak through the office, grab the backups, avoid the Gaze
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, Input, makeTextPlane, cloudMesh, starField, glowSprite, box, sph, cyl, camScaleFor } from './engine.js';
import { UI } from './ui.js';
import { makeAuditor, makeDesk, makeUSBDrive, makeServerStack, makePortal } from './actors.js';

export function create(ctx) {
  const { STORY, Game } = ctx;
  let offs = [];
  let player, playerGlow;
  let carol, cone, coneMat, alertMark;
  let carolPath = [], carolIdx = 0, carolDir = 0, carolSpeed = 2.1;
  let obstacles = [];   // {minX,maxX,minZ,maxZ, mesh}
  let backups = [];     // {group, taken, pos}
  let exitPortal, exitActive = false;
  let detection = 0, caught = 0, invuln = 0, nearToastCd = 0;
  let collected = 0, finished = false, t = 0, frozen = false;
  let BOUNDS = { x: 10, z: 7 };
  const P_R = .38;

  function addObstacle(mesh, w, d, x, z) {
    mesh.position.set(x, mesh.position.y, z);
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, mesh });
  }

  function build() {
    const g = new THREE.Group();
    E.setBg(0x0d1030, [0x0d1030, 30, 100]);
    g.add(starField(300, 120));
    // floor: cloud island
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xe9e4ff, roughness: 1, flatShading: true });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(BOUNDS.x * 2 + 2, 1, BOUNDS.z * 2 + 2), floorMat);
    floor.position.y = -.5; g.add(floor);
    // cloud skirt
    for (let i = 0; i < 20; i++) {
      const s = U.rand(.8, 2.2);
      const m = sph(s, 0xf4f0ff, { seg: 8, rough: 1 });
      const a = U.rand(0, Math.PI * 2), r = U.rand(9, 13);
      m.position.set(Math.cos(a) * r, U.rand(-1.6, -.8), Math.sin(a) * r * .75);
      m.scale.y = .4; g.add(m);
    }
    // desks (obstacles)
    const deskSpots = [
      [-5.5, -2.5, .4], [-1.5, .5, -.3], [3, -3.5, .9], [6.5, 1.5, .2], [-6.5, 3.5, -.6], [1, 4.5, .5],
    ];
    for (const [x, z, rot] of deskSpots) {
      const d = makeDesk();
      d.rotation.y = rot;
      d.position.set(x, 0, z);
      g.add(d);
      const rotAbs = Math.abs(Math.sin(rot)) > .5;
      addObstacle(d, rotAbs ? 1.0 : 1.8, rotAbs ? 1.8 : 1.0, x, z);
    }
    // server racks (obstacles)
    for (const [x, z] of [[-3, -5.5], [7.5, -5]]) {
      const s = makeServerStack(1.8); s.position.set(x, 0, z); g.add(s);
      addObstacle(s, 1.2, .9, x, z);
    }
    // plants (obstacles)
    for (const [x, z] of [[-8.5, .5], [8.5, 4.5]]) {
      const p = new THREE.Group();
      const pot = cyl(.35, .28, .5, 0xb06a4a, 8); pot.position.y = .25; p.add(pot);
      const bush = sph(.55, 0x59ffa0, { seg: 8, rough: 1 }); bush.position.y = .9; bush.scale.y = 1.2; p.add(bush);
      p.position.set(x, 0, z); g.add(p);
      addObstacle(p, .8, .8, x, z);
    }
    // player: intern angel
    player = new THREE.Group();
    const body = cyl(.22, .4, .9, 0xf3ecff, 8); body.position.y = .45; player.add(body);
    const head = sph(.2, 0xffe0c4, { seg: 10 }); head.position.y = 1.05; player.add(head);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffd76a, emissiveIntensity: 1 }));
    halo.rotation.x = Math.PI / 2; halo.position.y = 1.3; player.add(halo);
    playerGlow = glowSprite(0xffd76a, 1.4); playerGlow.position.y = .8; player.add(playerGlow);
    player.position.set(0, 0, 6);
    g.add(player);
    // Carol
    carol = makeAuditor(); carol.position.set(0, 0, -1); g.add(carol);
    carolPath = [
      new THREE.Vector3(-7.5, 0, -1), new THREE.Vector3(-7.5, 0, 4.5),
      new THREE.Vector3(0, 0, 5.5), new THREE.Vector3(7.5, 0, 4.5),
      new THREE.Vector3(7.5, 0, -1), new THREE.Vector3(0, 0, -4.5),
    ];
    coneMat = new THREE.MeshBasicMaterial({ color: 0xff5d5d, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });
    cone = new THREE.Mesh(new THREE.CircleGeometry(4.6, 26, -Math.PI / 2 - 0.62, 1.24), coneMat);
    cone.rotation.x = -Math.PI / 2; cone.position.y = .06;
    carol.add(cone);
    alertMark = makeTextPlane({ lines: ['!'], w: .8, h: .8, size: 90, fg: '#ff5d5d' });
    alertMark.position.set(0, 2.4, 0); alertMark.visible = false; carol.add(alertMark);
    // backups
    const spots = [[8, -5.5], [-8.5, 5.5], [2.5, -6]];
    spots.forEach(([x, z], i) => {
      const b = makeUSBDrive(0x7ae7ff);
      b.position.set(x, .5, z);
      g.add(b);
      backups.push({ group: b, taken: false, pos: new THREE.Vector3(x, .5, z), idx: i });
    });
    // exit portal
    exitPortal = makePortal(0x59ffa0);
    exitPortal.position.set(0, 1.4, -7.6);
    exitPortal.userData.ring.material.emissiveIntensity = .2;
    exitPortal.userData.disc.material.opacity = .06;
    g.add(exitPortal);
    const exitLabel = makeTextPlane({ lines: ['EXIT'], w: 1.6, h: .5, size: 40, fg: '#59ffa0' });
    exitLabel.position.set(0, 3.1, -7.6); g.add(exitLabel);
    // lights
    g.add(new THREE.AmbientLight(0x9988dd, .9));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.2); key.position.set(5, 12, 6); g.add(key);
    const rim = new THREE.DirectionalLight(0xff7ad9, .4); rim.position.set(-6, 6, -6); g.add(rim);
    ctx.addScene(g);
  }

  function collide(px, pz) {
    for (const o of obstacles) {
      const dx1 = (o.maxX + P_R) - px, dx2 = px - (o.minX - P_R);
      const dz1 = (o.maxZ + P_R) - pz, dz2 = pz - (o.minZ - P_R);
      if (dx1 > 0 && dx2 > 0 && dz1 > 0 && dz2 > 0) {
        const m = Math.min(dx1, dx2, dz1, dz2);
        if (m === dx1) px = o.maxX + P_R;
        else if (m === dx2) px = o.minX - P_R;
        else if (m === dz1) pz = o.maxZ + P_R;
        else pz = o.minZ - P_R;
      }
    }
    return { x: U.clamp(px, -BOUNDS.x + P_R, BOUNDS.x - P_R), z: U.clamp(pz, -BOUNDS.z + P_R, BOUNDS.z - P_R) };
  }

  function blocked(from, to) {
    const dir = to.clone().sub(from); const dist = dir.length(); dir.normalize();
    const ray = new THREE.Raycaster(from.clone().setY(.7), dir, 0, dist);
    const hits = ray.intersectObjects(obstacles.map(o => o.mesh), true);
    return hits.length > 0 && hits[0].distance < dist - .4;
  }

  function inCone() {
    const to = player.position.clone().sub(carol.position); to.y = 0;
    const dist = to.length();
    if (dist > 4.6) return false;
    const ang = Math.atan2(to.x, to.z);
    let d = Math.abs(ang - carolDir) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d > .62) return false;
    return !blocked(carol.position, player.position);
  }

  async function enter() {
    build();
    E.camFree = true;
    const k = camScaleFor(E.aspect(), 1.5, 2.6);
    E.camera.position.set(0, 16.5 * k, 8.5 * k);
    E.camera.lookAt(0, 0, -1);
    Audio.setMusic('tension', 116);
    UI.showJoy(true);
    UI.meter('AUDIT EXPOSURE', 0);
    await UI.say(STORY.CH3_INTRO);
    UI.prompt('Grab 3 backups. Avoid the Gaze.');
  }

  function respawn() {
    player.position.set(0, 0, 6);
    detection = 0; invuln = 2.5;
    UI.meter('AUDIT EXPOSURE', 0);
  }

  async function finish() {
    if (finished) return;
    finished = true;
    UI.prompt(null); UI.meter(null); UI.showJoy(false);
    Audio.sfx('win');
    E.sparkle(exitPortal.position, 0x59ffa0, 40, { speed: 3 });
    await E.wait(.8);
    await UI.say(STORY.CH3_OUTRO);
    ctx.done();
  }

  function onPointerDown(e) {
    if (UI.busy || finished) return;
    UI.joyStart(e.clientX, e.clientY, e.pointerId);
  }
  function onPointerMove(e) { UI.joyMove(e.clientX, e.clientY, e.pointerId); }
  function onPointerUp(e) { UI.joyEnd(e.pointerId); }

  function onKey(e) { /* movement handled in update via Input.keys */ }

  function update(dt) {
    t += dt;
    if (finished) return;
    invuln = Math.max(0, invuln - dt);
    nearToastCd = Math.max(0, nearToastCd - dt);
    // movement
    let mx = 0, mz = 0;
    if (Input.key('KeyW') || Input.key('ArrowUp')) mz -= 1;
    if (Input.key('KeyS') || Input.key('ArrowDown')) mz += 1;
    if (Input.key('KeyA') || Input.key('ArrowLeft')) mx -= 1;
    if (Input.key('KeyD') || Input.key('ArrowRight')) mx += 1;
    if (UI.joy.active) { mx += UI.joy.dx; mz += UI.joy.dy; }
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const speed = 4.2;
    const nx = player.position.x + mx * speed * dt;
    const nz = player.position.z + mz * speed * dt;
    const c = collide(nx, nz);
    player.position.x = c.x; player.position.z = c.z;
    player.position.y = Math.abs(Math.sin(t * 8)) * .06 * Math.min(1, len);
    player.rotation.y = len > .05 ? Math.atan2(mx, mz) : player.rotation.y;
    // carol patrol
    if (frozen) {
      carol.rotation.y = carolDir;
    } else {
      const target = carolPath[carolIdx];
      const to = target.clone().sub(carol.position); to.y = 0;
      if (to.length() < .3) { carolIdx = (carolIdx + 1) % carolPath.length; }
      else {
        to.normalize();
        carol.position.addScaledVector(to, carolSpeed * dt);
        const targetDir = Math.atan2(to.x, to.z);
        let dd = targetDir - carolDir;
        while (dd > Math.PI) dd -= Math.PI * 2;
        while (dd < -Math.PI) dd += Math.PI * 2;
        carolDir += dd * Math.min(1, dt * 6);
      }
      carol.rotation.y = carolDir;
    }
    coneMat.opacity = .13 + (detection > .05 ? Math.sin(t * 10) * .06 + .08 : 0);
    alertMark.visible = detection > .05;
    // detection
    const seen = invuln <= 0 && inCone();
    if (seen) {
      detection += dt * (detection > .6 ? 1.5 : .9);
      if (detection > .3 && nearToastCd <= 0) { nearToastCd = 2.2; UI.toast(U.pick(STORY.AUDIT_NEAR)); }
      if (detection >= 1) {
        detection = 0; caught++; Game.findings++; Game.addChaos(12);
        Audio.sfx('caught');
        E.shake(.8, .5);
        UI.toast(U.pick(STORY.CAUGHT_QUIPS));
        respawn();
      }
    } else {
      detection = Math.max(0, detection - dt * .7);
    }
    UI.meter('AUDIT EXPOSURE', detection);
    // backups
    for (const b of backups) {
      if (b.taken) continue;
      b.group.rotation.y += dt * 1.5;
      b.group.position.y = .5 + Math.sin(t * 2 + b.idx) * .12;
      if (player.position.distanceTo(b.group.position) < 1.0) {
        b.taken = true;
        b.group.visible = false;
        collected++;
        Audio.sfx('coin');
        E.sparkle(b.group.position, 0x7ae7ff, 24, { speed: 2.5 });
        const line = STORY.CH3_BACKUP_FOUND[b.idx] || { who: 'YOU', text: 'Got a backup.' };
        UI.toast(line.text, 3200);
        if (collected >= 3) {
          exitActive = true;
          exitPortal.userData.ring.material.emissiveIntensity = 1.2;
          exitPortal.userData.disc.material.opacity = .3;
          Audio.sfx('portal');
          UI.prompt('All backups secured. Now: the EXIT portal, far side.');
        }
      }
    }
    // exit
    if (exitActive) {
      exitPortal.userData.ring.rotation.z += dt;
      if (Math.hypot(player.position.x - exitPortal.position.x, player.position.z - exitPortal.position.z) < 1.7) finish();
    }
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null); UI.meter(null); UI.showJoy(false);
    E.camFree = false;
  }

  return {
    enter, exit, update, onPointerDown, onPointerMove, onPointerUp, onKey,
    debugInfo: () => ({ collected, caught, detection, exitActive, pos: { x: +player.position.x.toFixed(1), z: +player.position.z.toFixed(1) }, carol: { x: +carol.position.x.toFixed(1), z: +carol.position.z.toFixed(1), dir: +carolDir.toFixed(2) } }),
    debugCollect: () => { collected = 3; exitActive = true; },
    debugSetPos: (x, z) => { player.position.set(x, 0, z); },
    debugCarol: (x, z, dir) => { carol.position.set(x, 0, z); carolDir = dir; carolIdx = 0; },
    debugFreeze: (v) => { frozen = v; },
  };
}
