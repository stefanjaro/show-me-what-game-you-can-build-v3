// ch1_triage.js — Miracle Support: route prayers to the right department
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, Input, makeTextPlane, cloudMesh, starField, glowSprite, box, sph, cyl } from './engine.js';
import { UI } from './ui.js';
import { makeAngel, makeDesk, makePortal } from './actors.js';

const TOTAL = 14;

function wrap(text, max = 30, maxLines = 4) {
  const words = text.split(' '); const lines = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (t.length > max && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

export function create(ctx) {
  const { STORY, Game } = ctx;
  let offs = [];
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let portals = [];       // {group, hit, ring, pos, dept, pulse}
  let ticket = null;      // {mesh, ring, prayer, patience, maxPatience, active, vip}
  let ticketWrap = null;
  let patienceRing = null, patienceRingK = -1;
  let current = null;
  let resolved = 0, correctCount = 0, active = false, busy = false;
  let t = 0, shakeT = 0, carm;
  let prayers = [];

  function build() {
    const g = new THREE.Group();
    E.setBg(0x141031, [0x141031, 26, 95]);
    g.add(starField(420, 130));
    // floor
    for (let i = 0; i < 22; i++) {
      const s = U.rand(1.4, 3.4);
      const m = sph(s, 0xf2edff, { seg: 10, rough: 1 });
      const a = U.rand(0, Math.PI * 2), r = Math.pow(Math.random(), .6) * 13;
      m.position.set(Math.cos(a) * r, U.rand(-1.4, -.5), Math.sin(a) * r);
      m.scale.y = .36; g.add(m);
    }
    for (let i = 0; i < 8; i++) {
      const c = cloudMesh(U.rand(2, 4.5), 0xe6dfff, .5);
      c.position.set(U.rand(-28, 28), U.rand(5, 15), U.rand(-45, -14));
      g.add(c);
    }
    // help desk
    const desk = makeDesk(); desk.position.set(-4.6, 0, -3); desk.rotation.y = .9; g.add(desk);
    const sign = makeTextPlane({ lines: ['MIRACLE', 'SUPPORT'], w: 3.4, h: 1.7, size: 58, fg: '#ffd76a', bg: 'rgba(16,12,38,.9)', border: '#ffd76a' });
    sign.position.set(-8.6, 6.9, -6); sign.rotation.y = .5; g.add(sign);
    // carmichael watching
    carm = makeAngel({ coffee: true, scale: 1.1 });
    carm.position.set(4.4, 0, -3.4); carm.rotation.y = -.7; g.add(carm);
    // queue of paper tickets
    for (let i = 0; i < 6; i++) {
      const p = box(U.rand(.3, .45), .02, U.rand(.35, .5), 0xffffff);
      p.position.set(-4.6 + U.rand(-.4, .4), .4 + i * .06, -3 + U.rand(-.3, .3));
      p.rotation.y = U.rand(0, 3); g.add(p);
    }
    // portals
    const depts = STORY.DEPARTMENTS;
    const aspect = E.aspect();
    const portrait = aspect < 0.9;
    depts.forEach((d, i) => {
      const grp = new THREE.Group();
      const pm = makePortal(d.color);
      grp.add(pm);
      const r = portrait ? .55 : 1.0;
      pm.userData.ring.scale.setScalar(r);
      pm.userData.disc.scale.setScalar(r);
      const label = makeTextPlane({ lines: [d.name], w: portrait ? 1.15 : 2.0, h: .5, size: portrait ? 34 : 40, fg: '#ffffff' });
      label.position.set(0, portrait ? 0 : r + .55, portrait ? .15 : 0);
      grp.add(label);
      const hit = new THREE.Mesh(new THREE.CircleGeometry(r * (portrait ? 1.3 : 1.7), 16),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.userData.index = i;
      grp.add(hit);
      let x, y, z = 0;
      if (portrait) {
        const rows = [[-1.5, 2.6], [0, 2.6], [1.5, 2.6], [-.78, .95], [.78, .95]];
        [x, y] = rows[i]; z = -.6;
      } else {
        x = U.lerp(-4.5, 4.5, i / (depts.length - 1)); y = 1.55; z = 0;
      }
      grp.position.set(x, y, z);
      grp.userData.baseY = y;
      g.add(grp);
      portals.push({ group: grp, hit, dept: d, pulse: 0, baseY: y, phase: Math.random() * 6 });
    });
    // ticket anchor
    ticketWrap = new THREE.Group();
    ticketWrap.position.set(0, portrait ? 5.0 : 4.2, portrait ? 1.6 : 2.0);
    g.add(ticketWrap);
    // lights
    g.add(new THREE.AmbientLight(0x9988dd, .85));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.35); key.position.set(5, 9, 7); g.add(key);
    const rim = new THREE.DirectionalLight(0x7ae7ff, .7); rim.position.set(-7, 4, -5); g.add(rim);
    ctx.addScene(g);
  }

  function makeTicket() {
    if (ticket) { ticketWrap.remove(ticket.mesh); ticket.mesh.traverse(n => { n.geometry && n.geometry.dispose(); }); }
    const vip = (resolved > 0 && resolved % 5 === 4);
    const prayer = prayers.length ? prayers.shift() : U.pick(STORY.PRAYERS);
    current = prayer;
    const w = Math.min(3.0, 6.4 * E.aspect() * .82);
    const h = w * .7;
    const lines = wrap(prayer.t, Math.max(14, Math.round(w * 7)), 5);
    const size = Math.round(Math.min(34, Math.min(34 * w / 3, (256 - 60) / (lines.length * 1.2))));
    const mesh = makeTextPlane({
      lines, w, h, size,
      fg: vip ? '#ffd76a' : '#ffffff',
      bg: vip ? 'rgba(50,36,8,.94)' : 'rgba(14,12,34,.94)',
      border: vip ? '#ffd76a' : '#7ae7ff',
      sub: prayer.hint, subSize: Math.round(size * .62), subColor: '#b9b3d9',
    });
    mesh.position.set(0, 0, 0);
    ticketWrap.add(mesh);
    // patience bar
    if (patienceRing) { ticketWrap.remove(patienceRing); patienceRing.geometry.dispose(); }
    patienceRing = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .13),
      new THREE.MeshBasicMaterial({ color: 0x59ffa0, transparent: true, opacity: .95, depthWrite: false }));
    patienceRing.position.set(0, -(h / 2) - .3, -.05);
    patienceRing.renderOrder = 3;
    ticketWrap.add(patienceRing);
    patienceRingK = -1;
    const maxP = vip ? 6.5 : Math.max(7, 11 - resolved * .3);
    ticket = { mesh, prayer, patience: 1, maxP, active: true, vip, enter: 0 };
    mesh.position.y = 6;
    E.tween({ dur: .6, ease: U.easeOut, update: k => { mesh.position.y = U.lerp(6, 0, k); } });
    Audio.sfx('whoosh');
    return ticket;
  }

  function setRing(k) {
    if (Math.abs(k - patienceRingK) < .01) return;
    patienceRingK = k;
    patienceRing.scale.x = Math.max(.001, k);
    patienceRing.material.color.setHSL(U.lerp(.36, 0, k), 1, .55);
  }

  function resolveTicket() {
    const p = current;
    if (!p) return;
    current = null;
    ticket.active = false;
    if (patienceRing) patienceRing.visible = false;
    const dest = portals.find(x => x.dept.id === p.d).group.position;
    const m = ticket.mesh;
    const from = m.position.clone();
    const to = dest.clone().sub(ticketWrap.position);
    E.tween({
      dur: .5, ease: U.easeIn,
      update: k => {
        m.position.lerpVectors(from, to, k);
        m.scale.setScalar(U.lerp(1, .25, k));
        m.rotation.z = k * .6;
      },
      done: () => { E.sparkle(dest, p.color, 26, { speed: 3.2 }); },
    });
  }

  function nextTicket() {
    resolved++;
    if (resolved >= TOTAL) { finish(); return; }
    busy = false;
    setTimeout(() => { if (active) makeTicket(); }, 420);
  }

  function onSuccess() {
    correctCount++;
    Game.addMiracles(ticket.vip ? 3 : 1);
    Audio.sfx(ticket.vip ? 'great' : 'good');
    UI.toast(ticket.vip ? 'VIP MIRACLE! +3. Management saw that.' : U.pick(STORY.RIGHT_QUIPS));
    resolveTicket();
    nextTicket();
  }

  function onWrong(portal) {
    portal.pulse = 1;
    Audio.sfx('bad');
    E.shake(.6, .3);
    Game.addChaos(8);
    UI.toast(U.pick(STORY.WRONG_QUIPS));
    if (ticket) {
      ticket.patience = Math.max(0, ticket.patience - .25);
      const m = ticket.mesh;
      E.tween({
        dur: .35, update: k => {
          const s = Math.sin(k * Math.PI * 4) * (1 - k) * .25;
          m.position.x = s;
        }, done: () => { m.position.x = 0; }
      });
    }
  }

  function onTimeout() {
    Audio.sfx('nope');
    Game.addChaos(10);
    UI.toast('The prayer went unanswered. Somewhere, a grandma fell over.');
    resolveTicket();
    nextTicket();
  }

  function tryPortal(i) {
    if (!active || busy || UI.busy) return;
    const p = portals[i];
    p.pulse = 1;
    if (!ticket || !ticket.active || !current) { Audio.sfx('hover'); return; }
    if (p.dept.id === current.d) onSuccess();
    else onWrong(p);
  }

  async function enter() {
    build();
    E.camTo([0, E.aspect() < .9 ? 2.7 : 3.4, E.aspect() < .9 ? 9.8 : 9.4], [0, E.aspect() < .9 ? 2.7 : 3.0, -.5], 1.2);
    Audio.setMusic('office', 104);
    prayers = [...STORY.PRAYERS].sort(() => Math.random() - .5);
    await UI.say(STORY.CH1_HOW);
    UI.prompt('Tap the right department portal.');
    active = true;
    makeTicket();
  }

  async function finish() {
    active = false;
    UI.prompt(null);
    if (ticket) { ticketWrap.remove(ticket.mesh); ticket = null; }
    let rating;
    if (correctCount >= 12) rating = { who: 'CARMICHAEL', cls: 'cyan', text: `Final tally: ${correctCount} of ${TOTAL} correct. Management is thrilled. I am... proud? I will check with Legal.` };
    else if (correctCount >= 8) rating = { who: 'CARMICHAEL', cls: 'cyan', text: `Final tally: ${correctCount} of ${TOTAL} correct. Adequate. The universe expects more, but it also expects less.` };
    else rating = { who: 'CARMICHAEL', cls: 'cyan', text: `Final tally: ${correctCount} of ${TOTAL} correct. HR would like a word. HR is a portal. It is already open.` };
    await UI.say([rating, ...STORY.CH1_OUTRO]);
    ctx.done();
  }

  function onPointerDown(e) {
    if (!active || UI.busy) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, E.camera);
    const hits = ray.intersectObjects(portals.map(p => p.hit), false);
    if (hits.length) tryPortal(hits[0].object.userData.index);
  }

  function onKey(e) {
    const map = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };
    if (map[e.code] !== undefined) tryPortal(map[e.code]);
  }

  function update(dt) {
    t += dt;
    for (const p of portals) {
      const ring = p.group.children[0].userData.ring;
      ring.rotation.z += dt * .8;
      p.group.position.y = p.baseY + Math.sin(t * 1.4 + p.phase) * .08;
      if (p.pulse > 0) {
        p.pulse = Math.max(0, p.pulse - dt * 3);
        const s = 1 + Math.sin(p.pulse * Math.PI) * .25;
        p.group.scale.setScalar(s);
      }
    }
    if (carm) { carm.position.y = Math.sin(t * 1.5) * .05; }
    if (ticket && ticket.active && current) {
      ticket.patience -= dt / ticket.maxP;
      if (ticket.patience <= 0) { ticket.patience = 0; setRing(0); onTimeout(); }
      else setRing(ticket.patience);
      ticket.mesh.rotation.z = Math.sin(t * 1.2) * .02;
    }
    if (ticket && !ticket.active && ticket.mesh.scale.x < 1) {
      // resolved animation handled by tween
    }
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null);
  }

  return { enter, exit, update, onPointerDown, onKey, debugCorrect: () => current ? portals.findIndex(p => p.dept.id === current.d) : -1, debugInfo: () => ({ resolved, correctCount, active, patience: ticket ? ticket.patience : -1 }) };
}
