// ch0_prologue.js — welcome to Heaven, Inc.
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, Input, $, makeTextPlane, cloudMesh, starField, glowSprite, box, sph, cyl, camScaleFor } from './engine.js';
import { makeAngel, makeDesk, makeCloudDesk, makeVendingMachine } from './actors.js';

export function create(ctx) {
  const { UI, STORY, Game } = ctx;
  let offs = [];
  let badge, badgeGlow, carm, halo, doorLight, papers = [];
  let phase = 0;
  let ray = new THREE.Raycaster();
  let ndc = new THREE.Vector2();
  let t = 0;

  function build() {
    const g = new THREE.Group();
    E.setBg(0x0b0a1a, [0x0b0a1a, 20, 90]);
    g.add(starField(500, 140));
    // floor cloud
    const floor = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const s = U.rand(1.2, 3.2);
      const m = sph(s, 0xf4f0ff, { seg: 10, rough: 1 });
      const a = U.rand(0, Math.PI * 2), r = Math.pow(Math.random(), .6) * 12;
      m.position.set(Math.cos(a) * r, U.rand(-1.2, -.4), Math.sin(a) * r);
      m.scale.y = .38;
      floor.add(m);
    }
    g.add(floor);
    // distant clouds
    for (let i = 0; i < 10; i++) {
      const c = cloudMesh(U.rand(2, 5), 0xe8e2ff, .55);
      c.position.set(U.rand(-30, 30), U.rand(4, 14), U.rand(-40, -12));
      g.add(c);
    }
    // desk
    const desk = makeDesk(); desk.position.set(0, .2, 1.6); desk.rotation.y = Math.PI; g.add(desk);
    // badge on desk
    badge = makeTextPlane({ lines: ['INTERN', '(TEMP)'], w: 1.5, h: .85, size: 54, fg: '#ffd76a', bg: 'rgba(20,14,40,.92)', border: '#ffd76a', sub: 'tap to clock in', subSize: 28, subColor: '#7ae7ff' });
    badge.position.set(0, 1.32, 1.68); badge.rotation.x = -0.55; g.add(badge);
    badgeGlow = glowSprite(0xffd76a, 2.2); badgeGlow.position.set(0, 1.32, 1.55); g.add(badgeGlow);
    // Carmichael
    carm = makeAngel({ coffee: true, scale: 1.15 });
    carm.position.set(-2.6, 0, .4); carm.rotation.y = .5; g.add(carm);
    // God's door
    const door = new THREE.Group();
    const frame = box(3.4, 4.6, .5, 0xffd76a, { emissive: 0x664400, emissiveIntensity: .25, metal: .6, rough: .3 });
    frame.position.y = 2.3; door.add(frame);
    const panel = box(2.7, 4.0, .2, 0x2a2140); panel.position.set(0, 2.1, .3); door.add(panel);
    const sign = makeTextPlane({ lines: ['GOD', 'CEO (COSMIC)'], w: 2.0, h: 1.0, size: 46, fg: '#ffd76a' });
    sign.position.set(0, 4.0, .45); door.add(sign);
    doorLight = glowSprite(0xfff2c0, 5); doorLight.position.set(0, 2.2, .8); door.add(doorLight);
    door.position.set(0, 0, -7); g.add(door);
    // vending machine (lore)
    const vend = makeVendingMachine(); vend.position.set(3.6, 0, -1); vend.rotation.y = -.4; g.add(vend);
    // floating papers
    for (let i = 0; i < 8; i++) {
      const p = box(U.rand(.2, .4), .02, U.rand(.25, .5), 0xffffff);
      p.position.set(U.rand(-6, 6), U.rand(1, 4), U.rand(-4, 4));
      p.rotation.set(U.rand(0, 3), U.rand(0, 3), U.rand(0, 3));
      p.userData.spin = U.rand(.3, 1.2); p.userData.bob = U.rand(0, 6);
      papers.push(p); g.add(p);
    }
    // lights
    const amb = new THREE.AmbientLight(0x8877cc, .9); g.add(amb);
    const key = new THREE.DirectionalLight(0xfff0d0, 1.4); key.position.set(4, 8, 6); g.add(key);
    const rim = new THREE.DirectionalLight(0x7ae7ff, .6); rim.position.set(-6, 3, -4); g.add(rim);
    ctx.addScene(g);
  }

  async function enter() {
    build();
    const k = camScaleFor(E.aspect(), 1.25, 2.2);
    E.camTo([0, 3.1 * k, 9.6 * k], [0, 1.6, 0], 1.4);
    Audio.setMusic('title', 92);
    await UI.say(STORY.INTRO);
    phase = 1;
    UI.prompt('Tap your badge to clock in');
    badgeGlow.material.opacity = 1;
  }

  function onPointerDown(e) {
    if (phase !== 1 || UI.busy) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, E.camera);
    const hits = ray.intersectObject(badge, true);
    if (hits.length) {
      phase = 2;
      UI.prompt(null);
      Audio.sfx('stamp');
      E.sparkle(badge.position, 0xffd76a, 30, { speed: 3 });
      E.shake(.5, .3);
      badge.userData.redraw(['INTERN', '(TEMP)'], { fg: '#59ffa0', bg: 'rgba(10,30,16,.95)', border: '#59ffa0', sub: 'CLOCKED IN', subColor: '#59ffa0' });
      UI.toast('CLOCKED IN. Your internship begins. Eternity is non-refundable.');
      setTimeout(() => ctx.done(), 1400);
    }
  }

  function update(dt) {
    t += dt;
    if (carm) carm.position.y = Math.sin(t * 1.6) * .06;
    if (carm && carm.userData.halo) carm.userData.halo.rotation.z += dt * .8;
    if (badgeGlow) { const s = 2 + Math.sin(t * 3) * .3; badgeGlow.scale.set(s, s, 1); }
    if (doorLight) { const s = 4.6 + Math.sin(t * 1.2) * .5; doorLight.scale.set(s, s, 1); }
    for (const p of papers) {
      p.rotation.y += dt * p.userData.spin;
      p.position.y += Math.sin(t * 1.4 + p.userData.bob) * dt * .12;
    }
    if (phase === 0) E.camera.position.x = Math.sin(t * .25) * .5;
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null);
  }

  return { enter, exit, update, onPointerDown };
}
