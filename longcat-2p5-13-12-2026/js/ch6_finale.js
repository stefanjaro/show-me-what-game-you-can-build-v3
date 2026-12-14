// ch6_finale.js — The Apocalypse (Scheduled): seal ritual + the final choice
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, makeTextPlane, starField, glowSprite, box, sph, cyl, camScaleFor } from './engine.js';
import { UI } from './ui.js';
import { makeHooded, makeAngel, makeDemon } from './actors.js';

const SEALS = 7;

export function create(ctx) {
  const { STORY, Game } = ctx;
  let offs = [];
  let seals = [], button, buttonGlow, buttonBase;
  let phase = 0; // 0 intro, 1 show, 2 input, 3 choice, 4 done
  let seq = [], seqIdx = 0, inputIdx = 0, showIdx = -1, showTimer = 0, round = 0;
  let t = 0, deal = 0, godDoor, horsemen = [], kevin;
  let ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

  function build() {
    const g = new THREE.Group();
    E.setBg(0x120a24, [0x120a24, 26, 100]);
    g.add(starField(450, 140));
    // conference room floor
    const floor = box(22, .6, 14, 0x2a2140, { rough: .8 });
    floor.position.y = -.3; g.add(floor);
    // carpet
    const carpet = box(6, .04, 10, 0x6a1f3a, { rough: 1 });
    carpet.position.set(0, .02, 0); g.add(carpet);
    // long table
    const table = box(5.5, .18, 2.2, 0x4a3320, { rough: .6 });
    table.position.set(0, 1.0, -1.5); g.add(table);
    for (const s of [-1, 1]) {
      const leg = box(.18, 1.0, 1.9, 0x3a2718); leg.position.set(s * 2.4, .5, -1.5); g.add(leg);
    }
    // God's door at the back
    godDoor = new THREE.Group();
    const frame = box(3.6, 4.8, .5, 0xffd76a, { emissive: 0x664400, emissiveIntensity: .3, metal: .6, rough: .3 });
    frame.position.y = 2.4; godDoor.add(frame);
    const panel = box(2.9, 4.1, .2, 0x241a3a); panel.position.set(0, 2.2, .3); godDoor.add(panel);
    const sign = makeTextPlane({ lines: ['THE APOCALYPSE', 'CONFERENCE ROOM'], w: 2.6, h: 1.3, size: 34, fg: '#ffd76a' });
    sign.position.set(0, 4.9, .4); godDoor.add(sign);
    const doorGlow = glowSprite(0xfff2c0, 5); doorGlow.position.set(0, 2.4, .8); godDoor.add(doorGlow);
    godDoor.position.set(0, 0, -6.5); g.add(godDoor);
    // button pedestal (front center)
    buttonBase = new THREE.Group();
    const ped = cyl(.5, .7, 1.0, 0x3a3f4a, 10); ped.position.y = .5; buttonBase.add(ped);
    button = cyl(.42, .42, .3, 0xff2244, 16, { emissive: 0xff2244, emissiveIntensity: .9, rough: .3 });
    button.position.y = 1.15; buttonBase.add(button);
    buttonGlow = glowSprite(0xff3355, 2.6); buttonGlow.position.y = 1.3; buttonBase.add(buttonGlow);
    buttonBase.position.set(0, 0, 1.2); g.add(buttonBase);
    const bLabel = makeTextPlane({ lines: ['DO NOT PRESS', '(unless scheduled)'], w: 1.7, h: .8, size: 28, fg: '#ff8899' });
    bLabel.position.set(0, 2.0, 2.2); g.add(bLabel);
    // seals arc
    const portrait = E.aspect() < 0.85;
    const sealSpread = portrait ? 3.4 : 6.2;
    const sealR = portrait ? .62 : .42;
    for (let i = 0; i < SEALS; i++) {
      const a = U.lerp(-1.15, 1.15, i / (SEALS - 1));
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(sealR, 0),
        new THREE.MeshStandardMaterial({ color: 0x334, roughness: .35, flatShading: true, emissive: 0x223344, emissiveIntensity: .5 }));
      m.position.set(Math.sin(a) * sealSpread, 4.6 + Math.cos(a) * .8, -3.5 - Math.cos(a) * 1.2);
      const glow = glowSprite(0xb07aff, sealR * 3.4); glow.position.copy(m.position);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(sealR * 1.9, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.position.copy(m.position);
      g.add(m); g.add(glow); g.add(hit);
      seals.push({ mesh: m, glow, hit, baseY: m.position.y });
    }
    // horsemen
    const colors = [0xe8e8f0, 0xd64545, 0x2b2b3a, 0xf0d040];
    for (let i = 0; i < 4; i++) {
      const h = makeHooded({ color: colors[i], eyes: [0xffffff, 0xff5d5d, 0x7ae7ff, 0xffd76a][i], scale: 1.05 });
      h.position.set(-3.6 + i * 2.4, 0, -4.6);
      h.rotation.y = 0;
      g.add(h); horsemen.push(h);
    }
    // kevin (hidden until union)
    kevin = null;
    // carmichael watches
    const carm = makeAngel({ coffee: true, scale: 1.05 });
    carm.position.set(6.2, 0, 2.5); carm.rotation.y = -.9; g.add(carm);
    // lights
    g.add(new THREE.AmbientLight(0x8877cc, .8));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.2); key.position.set(4, 9, 6); g.add(key);
    const red = new THREE.PointLight(0xff3355, 1.2, 16); red.position.set(0, 2, 1.2); g.add(red);
    ctx.addScene(g);
  }

  function makeSeq(n) {
    const s = [];
    for (let i = 0; i < n; i++) s.push(Math.floor(Math.random() * SEALS));
    return s;
  }

  function startRound() {
    seq = makeSeq(4 + round);
    seqIdx = 0; inputIdx = 0; showIdx = -1; showTimer = 1.0;
    phase = 1;
    UI.prompt(`Seal round ${round + 1}. Watch the sequence.`);
  }

  function showTick(dt) {
    showTimer -= dt;
    if (showTimer > 0) return;
    showIdx++;
    if (showIdx >= seq.length) {
      phase = 2; showIdx = -1;
      UI.prompt('Now repeat it. Tap the seals.');
      Audio.sfx('choir');
      return;
    }
    const s = seals[seq[showIdx]];
    Audio.sfx('pop');
    E.sparkle(s.mesh.position, 0xb07aff, 12, { speed: 1.6 });
    s.mesh.material.emissive.set(0xb07aff);
    s.mesh.material.emissiveIntensity = 2;
    E.tween({ dur: .5, update: k => s.mesh.scale.setScalar(1 + Math.sin(k * Math.PI) * .5), done: () => s.mesh.scale.setScalar(1) });
    showTimer = .65;
  }

  function sealTap(i) {
    if (phase !== 2) return;
    const s = seals[i];
    if (i === seq[inputIdx]) {
      Audio.sfx('seal');
      E.sparkle(s.mesh.position, 0xffd76a, 18, { speed: 2.5 });
      s.mesh.material.emissive.set(0xffd76a); s.mesh.material.emissiveIntensity = 1.8;
      inputIdx++;
      if (inputIdx >= seq.length) {
        round++;
        if (round >= 3) { phase = 3; UI.prompt(null); startChoice(); }
        else {
          UI.toast(U.pick(STORY.CH6_SEAL_QUIPS));
          Audio.sfx('great');
          startRound();
        }
      }
    } else {
      Audio.sfx('bad');
      Game.addChaos(8);
      E.shake(.6, .3);
      UI.toast('Wrong seal. The Horsemen shift uncomfortably. One of them wins $5.');
      inputIdx = 0; showIdx = -1; showTimer = 1.0; phase = 1;
    }
  }

  async function startChoice() {
    const opts = [
      { tag: '💥', label: STORY.CH6_CHOICE.options[0].label },
      { tag: '🕊️', label: STORY.CH6_CHOICE.options[1].label },
    ];
    if ((Game.deal || 0) >= 66) opts.push({ tag: '🤝', label: STORY.CH6_CHOICE.options[2].label });
    const pick = await UI.choose(STORY.CH6_CHOICE.prompt, opts, { who: 'THE FINAL DECISION', cls: 'pink', timeout: 30000, default: 1 });
    let key = pick === 0 ? 'press' : pick === 1 ? 'extend' : 'union';
    if (key === 'union') {
      if (!kevin) {
        kevin = makeDemon({ tie: true, scale: 1.15 });
        kevin.position.set(3.4, 0, 2.6); kevin.rotation.y = -.5;
        ctx.scene.add(kevin);
      }
      kevin.visible = true;
    }
    if (key === 'press') {
      Audio.sfx('stamp');
      E.shake(.8, .5);
      E.tween({ dur: .3, update: k => { button.position.y = 1.15 - k * .12; }, done: () => { button.position.y = 1.15; } });
      E.sparkle(button.position.clone().setY(1.3), 0xff3355, 50, { speed: 4 });
    }
    await UI.say(STORY.CH6_REACTIONS[key]);
    phase = 4;
    ctx.finish(key);
  }

  async function enter() {
    build();
    const k = camScaleFor(E.aspect(), 1.4, 2.6);
    E.camTo([0, 2.8 * k, 6.2 * k], [0, 2.0, -2], 1.4);
    Audio.setMusic('finale', 100);
    deal = Game.deal || 0;
    await UI.say(STORY.CH6_INTRO);
    startRound();
  }

  function onPointerDown(e) {
    if (UI.busy || phase !== 2) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, E.camera);
    const hits = ray.intersectObjects(seals.map(s => s.hit), false);
    if (hits.length) sealTap(seals.findIndex(s => s.hit === hits[0].object));
  }

  function update(dt) {
    t += dt;
    // button pulse
    const bp = 1 + Math.sin(t * 3) * .12;
    buttonGlow.scale.set(2.6 * bp, 2.6 * bp, 1);
    button.rotation.y += dt * .5;
    // seals idle
    for (const s of seals) {
      s.mesh.rotation.y += dt * .8;
      s.mesh.position.y = s.baseY + Math.sin(t * 1.6 + s.baseY) * .1;
      s.glow.position.y = s.mesh.position.y;
      s.hit.position.y = s.mesh.position.y;
      if (phase !== 2) s.mesh.material.emissiveIntensity = Math.max(s.mesh.material.emissiveIntensity - dt * 2, .5);
    }
    // god door glow
    godDoor.children.forEach(c => { if (c.material && c.material.opacity !== undefined && c.isSprite) c.material.opacity = .7 + Math.sin(t * 1.3) * .2; });
    // horsemen bob
    for (let i = 0; i < horsemen.length; i++) horsemen[i].position.y = Math.sin(t * 1.4 + i) * .05;
    if (phase === 1) showTick(dt);
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null);
  }

  return {
    enter, exit, update, onPointerDown,
    debugInfo: () => ({ phase, round, inputIdx, seq: seq.slice(), showIdx }),
    debugSeal: (i) => sealTap(i),
  };
}
