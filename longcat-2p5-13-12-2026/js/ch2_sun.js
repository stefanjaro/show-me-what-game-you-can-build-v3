// ch2_sun.js — Reboot the Sun: rhythm tapping, then a blue-screen memory ritual
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, Input, makeTextPlane, starField, glowSprite, sph, box } from './engine.js';
import { UI } from './ui.js';
import { makeSun } from './actors.js';

const RUNES = 8;

export function create(ctx) {
  const { STORY, Game } = ctx;
  let offs = [];
  let sun, sunCore, sunGlow;
  let runes = [];        // {mesh, glow, angle}
  let comet, cometGlow;
  let cometAngle = 0, omega = 1.6, dir = 1;
  let phase = 0;         // 0 intro, 1 rhythm, 2 rhythm fast, 3 memory show, 4 memory input, 5 done
  let target = 0, hits = 0, need = 8;
  let seq = [], seqIdx = 0, inputIdx = 0, showIdx = -1, showTimer = 0, wasNear = false;
  let t = 0, missCooldown = 0, blueScreen, blueText;
  let hitFlash = 0, combo = 0;
  let R = 4;

  function build() {
    const g = new THREE.Group();
    E.setBg(0x0a0618, [0x0a0618, 30, 110]);
    g.add(starField(600, 150));
    const aspect = E.aspect();
    R = U.clamp(9.36 * aspect / 2, 1.9, 4.2);
    // sun
    sun = makeSun({ r: R * .55 });
    sun.position.set(0, 2.2, -8);
    g.add(sun);
    sunCore = sun.userData.core;
    // runes
    for (let i = 0; i < RUNES; i++) {
      const a = (i / RUNES) * Math.PI * 2 - Math.PI / 2;
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(R * .16, 0),
        new THREE.MeshStandardMaterial({ color: 0x334, roughness: .4, flatShading: true, emissive: 0x223344, emissiveIntensity: .4 }));
      const glow = glowSprite(0x7ae7ff, R * .8);
      glow.position.set(Math.cos(a) * R, 2.2 + Math.sin(a) * R, -8);
      m.position.copy(glow.position);
      m.userData.angle = a;
      const hit = new THREE.Mesh(new THREE.SphereGeometry(R * .5, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.position.copy(glow.position);
      g.add(m); g.add(glow); g.add(hit);
      runes.push({ mesh: m, glow, hit, angle: a });
    }
    // comet
    comet = sph(R * .11, 0xffffff, { seg: 12, emissive: 0xaaddff, emissiveIntensity: 1.2 });
    cometGlow = glowSprite(0x99e0ff, R * 1.1);
    g.add(comet); g.add(cometGlow);
    // blue screen (hidden)
    blueScreen = new THREE.Group();
    const bs = box(R * 1.5, R * 1.0, .1, 0x0033aa, { emissive: 0x0033aa, emissiveIntensity: .5, rough: .3 });
    blueScreen.add(bs);
    blueText = makeTextPlane({
      lines: ['THE SUN HAS ENCOUNTERED', 'AN UNEXPECTED ERROR:', 'SUN_DAY_EXHAUSTED', ':('],
      w: R * 1.35, h: R * .85, size: 30, fg: '#ffffff', bg: 'rgba(0,20,120,.95)', border: '#99ccff',
    });
    blueText.position.z = .1;
    blueScreen.add(blueText);
    blueScreen.position.set(0, 2.2, -7.8);
    blueScreen.visible = false;
    g.add(blueScreen);
    // lights
    g.add(new THREE.AmbientLight(0x6655aa, .8));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.2); key.position.set(4, 8, 6); g.add(key);
    const sunLight = new THREE.PointLight(0xffaa33, 2.2, 60); sunLight.position.set(0, 2.2, -8); g.add(sunLight);
    ctx.addScene(g);
  }

  function setTarget(i) {
    target = i;
    wasNear = false;
    runes.forEach((r, k) => {
      const active = k === i;
      const next = k === (i + 1) % RUNES || k === (i + 2) % RUNES;
      r.mesh.material.emissive.set(active ? 0xffd76a : next ? 0x2a5577 : 0x112233);
      r.mesh.material.emissiveIntensity = active ? 1.6 : next ? .9 : .35;
      r.glow.material.color.set(active ? 0xffd76a : 0x225577);
      r.glow.material.opacity = active ? .95 : .3;
    });
  }

  function angularDist(a, b) {
    let d = Math.abs(a - b) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    return d;
  }

  function attempt() {
    if (phase !== 1 && phase !== 2) return;
    const ra = runes[target].angle;
    const d = angularDist(cometAngle, ra);
    const window_ = phase === 1 ? .42 : .34;
    if (d < window_) {
      hits++; combo++;
      Audio.sfx('sunhit');
      E.sparkle(comet.position, 0xffd76a, 22, { speed: 3 });
      hitFlash = 1;
      if (combo > 0 && combo % 4 === 0) UI.toast(U.pick(STORY.SUN_HITS));
      seqIdx++;
      if (hits >= need) {
        if (phase === 1) {
          phase = 2; hits = 0; need = 8; seqIdx = 0; omega = 2.4; dir = -1;
          UI.toast('PHASE 2. The sun is now rebooting in reverse. It is annoyed.');
          Audio.sfx('alarm');
          seq = makeSeq(); setTarget(seq[seqIdx]);
        } else {
          startMemory();
        }
      } else {
        if (seqIdx >= seq.length) { seq = makeSeq(); seqIdx = 0; }
        setTarget(seq[seqIdx]);
      }
    } else {
      combo = 0;
      Audio.sfx('bad');
      Game.addChaos(6);
      E.shake(.5, .3);
      UI.toast('Missed. The Sun: "That is not my rune. That is my other rune."');
      if (seqIdx < seq.length) setTarget(seq[seqIdx]);
    }
  }

  function makeSeq() {
    const s = [];
    let last = -1;
    for (let i = 0; i < need; i++) {
      let n;
      do { n = Math.floor(Math.random() * RUNES); } while (n === last);
      s.push(n); last = n;
    }
    return s;
  }

  function startMemory() {
    phase = 3;
    blueScreen.visible = true;
    Audio.sfx('boom');
    E.shake(1, .6);
    UI.toast('BLUE SCREEN OF THE SUN. It must be rebooted by hand. Memory ritual engaged.');
    seq = [];
    let last = -1;
    for (let i = 0; i < 5; i++) {
      let n;
      do { n = Math.floor(Math.random() * RUNES); } while (n === last);
      seq.push(n); last = n;
    }
    showIdx = -1; showTimer = 1.2; inputIdx = 0;
  }

  function memoryShow(dt) {
    showTimer -= dt;
    if (showTimer <= 0) {
      showIdx++;
      if (showIdx >= seq.length) {
        phase = 4; showIdx = -1;
        UI.prompt('Repeat the sequence. Tap the runes.');
        Audio.sfx('choir');
        return;
      }
      const r = runes[seq[showIdx]];
      Audio.sfx('pop');
      E.sparkle(r.mesh.position, 0x7ae7ff, 10, { speed: 1.5 });
      r.mesh.material.emissive.set(0x7ae7ff);
      r.mesh.material.emissiveIntensity = 2;
      E.tween({ dur: .5, update: k => { r.mesh.scale.setScalar(1 + Math.sin(k * Math.PI) * .4); }, done: () => r.mesh.scale.setScalar(1) });
      showTimer = .7;
    }
  }

  function memoryTap(i) {
    if (phase !== 4) return;
    const r = runes[i];
    E.sparkle(r.mesh.position, i === seq[inputIdx] ? 0xffd76a : 0xff5d5d, 16, { speed: 2.5 });
    if (i === seq[inputIdx]) {
      Audio.sfx('sunhit');
      inputIdx++;
      r.mesh.material.emissive.set(0xffd76a); r.mesh.material.emissiveIntensity = 1.6;
      if (inputIdx >= seq.length) finishSun();
    } else {
      Audio.sfx('bad');
      Game.addChaos(10);
      E.shake(.6, .3);
      UI.toast('Wrong rune. The Sun: "I was rebooting and you had to get creative."');
      inputIdx = 0; phase = 3; showIdx = -1; showTimer = 1.0;
    }
  }

  async function finishSun() {
    phase = 5;
    UI.prompt(null);
    blueScreen.visible = false;
    Audio.sfx('win');
    E.shake(1.2, .8);
    E.sparkle(sun.position, 0xffee88, 90, { speed: 6, life: 1.2 });
    E.sparkle(sun.position, 0x7ae7ff, 50, { speed: 4, life: 1 });
    sunCore.material.emissive.set(0x66ddff);
    sunCore.material.emissiveIntensity = .9;
    sunGlow = glowSprite(0x99e0ff, R * 3.4); sunGlow.position.copy(sun.position);
    ctx.scene.add(sunGlow);
    await E.wait(1.2);
    await UI.say(STORY.CH2_OUTRO);
    ctx.done();
  }

  async function enter() {
    build();
    E.camTo([0, 2.4, 2.2], [0, 2.2, -8], 1.2);
    Audio.setMusic('tension', 110);
    await UI.say(STORY.CH2_INTRO);
    UI.prompt('Tap when the comet crosses the rune.');
    phase = 1; hits = 0; need = 8; omega = 1.6; dir = 1;
    seq = makeSeq();
    seqIdx = 0;
    setTarget(seq[seqIdx]);
  }

  function onPointerDown(e) {
    if (UI.busy) return;
    if (phase === 1 || phase === 2) attempt();
    else if (phase === 4) {
      const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, E.camera);
      const hits = ray.intersectObjects(runes.map(r => r.hit), false);
      if (hits.length) memoryTap(runes.findIndex(r => r.hit === hits[0].object));
    }
  }

  function onKey(e) { if (e.code === 'Space' || e.code === 'Enter') attempt(); }

  function update(dt) {
    t += dt;
    missCooldown = Math.max(0, missCooldown - dt);
    hitFlash = Math.max(0, hitFlash - dt * 2);
    // sun pulse
    const pulse = 1 + Math.sin(t * 2) * .02 + hitFlash * .08;
    sun.scale.setScalar(pulse);
    sunCore.rotation.y += dt * .15;
    // comet orbit
    cometAngle = (cometAngle + omega * dir * dt) % (Math.PI * 2);
    const cx = Math.cos(cometAngle) * R, cy = 2.2 + Math.sin(cometAngle) * R;
    comet.position.set(cx, cy, -8);
    cometGlow.position.copy(comet.position);
    cometGlow.material.opacity = .7 + Math.sin(t * 8) * .2;
    if (Math.random() < .6) E.sparkle(comet.position, 0x99e0ff, 1, { speed: .2, life: .4, grav: 0 });
    // comet trail glow scale
    comet.scale.setScalar(1 + hitFlash * .8);
    // rune idle
    for (const r of runes) {
      r.mesh.rotation.y += dt * 1.2;
      if (phase === 4) {
        r.mesh.material.emissiveIntensity = .5 + Math.sin(t * 3 + r.angle) * .25;
      }
    }
    // target pulse
    if ((phase === 1 || phase === 2) && seq.length) {
      const tr = runes[seq[seqIdx]];
      tr.glow.scale.setScalar(R * (.8 + Math.sin(t * 6) * .12));
    }
    // passing the target without tapping = miss
    if ((phase === 1 || phase === 2) && seq.length && missCooldown <= 0) {
      const ra = runes[seq[seqIdx]].angle;
      const d = angularDist(cometAngle, ra);
      if (d < (phase === 1 ? .42 : .34)) wasNear = true;
      else if (wasNear && d > .55) {
        wasNear = false;
        missCooldown = 1.2;
        combo = 0;
        Audio.sfx('nope');
        Game.addChaos(5);
        UI.toast('The comet passed the rune. The Sun sighed. It has a loud sigh.');
        seqIdx++;
        if (seqIdx >= seq.length) { seq = makeSeq(); seqIdx = 0; }
        setTarget(seq[seqIdx]);
      }
    }
    if (phase === 3) memoryShow(dt);
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null);
  }

  return {
    enter, exit, update, onPointerDown, onKey,
    debugInfo: () => ({ phase, hits, need, seqIdx, target: seq[seqIdx], cometAngle, omega, dir, seq: seq.slice(), inputIdx }),
    debugTap: memoryTap,
  };
}
