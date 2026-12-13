import * as THREE from 'three';
import { clamp, lerp, damp, dist2, rnd, pick, $, toast, TAU, segHitsRect } from './util.js';
import { sfx, setMuted, isMuted, initAudio } from './audio.js';
import { input, initInput, bindAbilityButtons } from './input.js';
import { buildWorld, hasLOS, floorOfY } from './house.js';
import { Actor } from './npc.js';
import { wisp, floatText, addShake, flash, initFX, updateFX, applyShake } from './fx.js';
import { CHAPTERS, CAST } from './story.js';
import { LEVELS, ACTORS, DEBUFF_LINES } from './levels.js';

// ================= RENDERER / SCENE =================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141228);
scene.fog = new THREE.Fog(0x141228, 14, 42);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 160);
const ambient = new THREE.AmbientLight(0x8a86b8, 0.75);
scene.add(ambient);
const moon = new THREE.DirectionalLight(0x93a7ff, 0.5);
moon.position.set(-14, 18, -12);
scene.add(moon);

const lampPool = [];
for (let i = 0; i < 6; i++) {
  const l = new THREE.PointLight(0xffdf9e, 0, 8, 1.9);
  l.visible = false;
  scene.add(l);
  lampPool.push(l);
}
const ghostLight = new THREE.PointLight(0x8be9c8, 6, 5, 2);
scene.add(ghostLight);
const funtPool = new THREE.PointLight(0xfff2c8, 0, 10, 1.8);
funtPool.visible = false;
scene.add(funtPool);

const house = buildWorld(scene);

// ================= PLAYER GHOST =================
function makeGhost() {
  const grp = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xd8f5ea, transparent: true, opacity: 0.82, emissive: 0x63d6ac, emissiveIntensity: 0.55 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), mat);
  head.position.y = 0.52;
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 14, 1, true), mat.clone());
  skirt.material.side = THREE.DoubleSide;
  skirt.rotation.x = Math.PI;
  skirt.position.y = -0.1;
  grp.add(head, skirt);
  const scallops = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat.clone());
    const a = (i / 4) * TAU;
    s.position.set(Math.cos(a) * 0.26, -0.52, Math.sin(a) * 0.26);
    scallops.add(s);
  }
  grp.add(scallops);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x18202e });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), eyeM);
  const e2 = e1.clone();
  e1.position.set(-0.11, 0.58, 0.29);
  e2.position.set(0.11, 0.58, 0.29);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), eyeM.clone());
  mouth.scale.set(1, 1.5, 0.4);
  mouth.position.set(0, 0.42, 0.3);
  grp.add(e1, e2, mouth);
  const hands = new THREE.Group();
  const handMat = mat.clone();
  handMat.opacity = 0.6;
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), handMat);
  const h2 = h1.clone();
  h1.position.set(-0.42, 0.18, 0.15);
  h2.position.set(0.42, 0.18, 0.15);
  hands.add(h1, h2);
  grp.add(hands);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.35, 14), new THREE.MeshBasicMaterial({ color: 0x0a0814, transparent: true, opacity: 0.3 }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(grp, shadow);
  return { grp, head, skirt, scallops, shadow, hands, h1, h2 };
}
const ghost = makeGhost();

// ================= GAME STATE =================
const G = {
  screen: 'menu',           // menu | card | dialog | play | pause | result | help
  prevScreen: null,
  chapter: 0,
  actors: [],
  time: 0,                  // seconds since chapter start
  nightT: 0,
  ecto: 100,
  score: 0,
  totalScore: 0,
  combo: 0,
  comboMax: 0,
  lastScare: -99,
  fearDecay: 0.014,
  funAuraR: 6.5,
  funt: null,
  exposed: 0,
  exposedNow: false,
  held: null,
  charge: 0,
  charging: false,
  possessed: null,
  possT: 0,
  stormT: 0,
  stormTick: 0,
  cd: { flicker: 0, moan: 0, throw: 0, possess: 0, storm: 0 },
  mortT: 0,
  teaT: 0,
  talking: false,
  dialogQ: [],
  dialogDone: null,
  dialogChar: 0,
  dialogFull: '',
  objective: '',
  winAt: null,
  targets: [],
  fledThisNight: [],
  player: new THREE.Vector3(1.75, 1.6, 7.4),
  vel: new THREE.Vector3(),
  camYaw: 0,
  camPitch: 0.32,
  camDist: 6.6,
  lastNoise: null,
  funtPing: 0,
  stars: {},
  runStats: { maxCombo: 0, fled: 0, direct: 0 },
  unlocked: { flicker: true, moan: true, throw: false, possess: false, storm: false },
};

const SAVE_KEY = 'gop_save_v1';
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { chapter: 1, stars: {}, score: 0 }; }
  catch (e) { return { chapter: 1, stars: {}, score: 0 }; }
}
function writeSave() {
  try {
    const s = loadSave();
    s.chapter = Math.max(s.chapter, G.chapter);
    s.stars = { ...s.stars, ...G.stars };
    s.score = Math.max(s.score || 0, G.totalScore);
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch (e) { /* private mode */ }
}

// ================= ABILITIES CONFIG =================
const AB = {
  flicker: { cost: 12, cd: 2.5, key: 1, icon: '💡', label: 'FLICKER' },
  moan: { cost: 16, cd: 3.2, key: 2, icon: '🕯️', label: 'MOAN' },
  throw: { cost: 8, cd: 0.4, key: 3, icon: '✊', label: 'GRAB/THROW' },
  possess: { cost: 30, cd: 8, key: 4, icon: '🧠', label: 'POSSESS' },
  storm: { cost: 55, cd: 16, key: 5, icon: '⛈️', label: 'STORM' },
};

// ================= HELPERS =================
function playerRoom() { return house.roomAt(G.player.x, G.player.z, G.player.y); }
function groundY(x, z, y) {
  if (x >= 5 && x <= 8 && z >= -1.5 && z <= 0.05) return 0;
  return y >= 2.9 ? 3 : 0;
}
function roomDarkAt(pos) {
  const room = house.roomAt(pos.x, pos.z, pos.y);
  for (const l of house.lamps) if (l.room === room && l.on && l.killT <= 0) return false;
  return true;
}
function camDir() {
  const v = new THREE.Vector3();
  camera.getWorldDirection(v);
  return v;
}

let bubbleEls = new Map();
function showBubble(actor, text, dur = 3) {
  const el = bubbleEls.get(actor.id);
  if (!el) return;
  actor.bubbleT = dur;
  actor.bubbleText = text;
}
function onFleeStarted(actor) {
  sfx.flee();
  addShake(0.12);
  wisp(actor.pos.x, actor.pos.y + 1, actor.pos.z, 0xff6b7a, 8, 1.4, 1.2, 1);
}
function onActorGone(actor) {
  if (!G.fledThisNight.includes(actor.id)) {
    G.fledThisNight.push(actor.id);
    G.runStats.fled++;
    G.score += 500;
    const el = bubbleEls.get(actor.id);
    if (el) el.style.display = 'none';
    toast(`🏃 ${actor.name} HAS FLED THE PREMISES (+500)`, 3000);
    sfx.fanfare();
    if (G.teaT <= 0 && G.screen === 'play') hint(checkWin() ? 'That\'s the lot— wait. Objective met! Wrapping up…' : 'One down. The rest know something is wrong. PRESS THE ADVANTAGE.', 4000);
  }
}
G.playerPos = () => G.player;
G.inputMove = () => input.move;
G.groundY = groundY;
G.roomDarkAt = roomDarkAt;
G.showBubble = showBubble;
G.debuff = debuff;
G.onFleeStarted = onFleeStarted;
G.onActorGone = onActorGone;
function showFloat(x, y, z, text, cls) { floatText(x, y + 1.6, z, text, cls); }

// ================= SCARE PIPELINE =================
function triggerAct(type, pos, power, opts = {}) {
  const p = new THREE.Vector3(pos.x, pos.y, pos.z);
  const now = G.time;
  if (opts.noCombo) {
    if (now - G.lastScare >= 5) G.combo = 1;
  } else if (type === 'storm') {
    if (now - G.lastScare >= 5) G.combo = 1;
  } else if (now - G.lastScare < 5) G.combo = Math.min(G.combo + 1, 8);
  else G.combo = 1;
  G.lastScare = now;
  G.comboMax = Math.max(G.comboMax, G.combo);
  if (G.combo > 1) {
    const chip = $('comboChip');
    chip.textContent = `COMBO ×${G.combo}`;
    chip.classList.add('on');
    setTimeout(() => { if (G.time - G.lastScare > 4.9) chip.classList.remove('on'); }, 220);
  }
  const comboMult = 1 + (G.combo - 1) * 0.18;

  for (const a of G.actors) {
    if (a.gone || a.immune && type !== 'ambient') {
      if (a.immune && !a.def.child && !a.def.boss && Math.random() < 0.3 && a.canSense(p.x, p.z, p.y)) {
        showBubble(a, pick(['Hmm.', '*(unimpressed)*', 'Is that the wind? In here? Tacky.']), 2.2);
      }
      if (a.gone) continue;
      if (a.immune) continue;
    }
    if (a.possessed) continue;
    const sensed = type === 'storm' ? dist2(a.pos.x, a.pos.z, p.x, p.z) < 12 && Math.abs(a.pos.y - p.y) < 3.5
      : (a.canSee(p.x, p.z, p.y) || a.canSense(p.x, p.z, p.y));
    const direct = opts.direct === a;
    if (!sensed && !direct) continue;
    const lit = !roomDarkAt(a.pos);
    let mult = (lit ? 1 : 1.6) * comboMult;
    if (a.canSee(p.x, p.z, p.y) && lit && !roomDarkAt(G.player) && !direct) {
      // scare lands weakly if they clearly see YOU doing it in a lit room
      mult *= 0.4;
      if (Math.random() < 0.75) {
        G.ecto = Math.max(0, G.ecto - 10);
        sfx.deny();
        showFloat(G.player.x, G.player.y, G.player.z, 'RATIONALISED!', '');
        toast('Being <b>seen clearly</b> in the light drains your ectoplasm. Haunt from shadow!', 2400);
      }
    }
    const gain = power * mult;
    const before = a.fear;
    a.addFear(gain, G, opts);
    if (!a.immune) {
      const shown = Math.max(0, a.fear - before);
      if (shown > 0.004) {
        G.score += Math.round(shown * 1000 * (opts.toFunt ? 2 : 1));
        sfx.scareHit();
        showFloat(a.pos.x, a.pos.y + (a.def.size || 1), a.pos.z,
          (direct && opts.head ? '💥 ' : '+') + Math.round(shown * 100) + '%', 'spook');
        if (a.fear < 0.4 && Math.random() < 0.6 && a.def.rational) {
          showBubble(a, pick(a.def.rational), 2.6);
          sfx.deny();
        }
      }
      if (a.state !== 'flee' && !a.def.child && !a.def.boss) a.startInvestigate(p.x, p.y, p.z, G);
      if (a.fear >= 0.82 && a.state !== 'flee') a.startFlee(G);
    }
  }

  if (G.funt && !G.funt.gone) {
    G.funt.huntPoint = { x: p.x, y: p.y >= 3 ? p.y : 0, z: p.z };
    G.funt.lastChase = now;
    if (!opts.storm && dist2(G.funt.pos.x, G.funt.pos.z, p.x, p.z) < 14 && G.funt.bubbleT <= 0 && Math.random() < 0.5) {
      showBubble(G.funt, pick(DEBUFF_LINES), 2.8);
      const near = G.actors.filter(a => dist2(a.pos.x, a.pos.z, G.funt.pos.x, G.funt.pos.z) < G.funAuraR && !a.gone && !a.def.boss);
      near.forEach(a => { a.fear = Math.max(0, a.fear - 0.015); });
    }
  }

  if (type === 'storm') wisp(p.x, p.y, p.z, 0x9fc7ff, 4, 1, 0.4, 0.7);
  G.lastNoise = { x: p.x, y: p.y, z: p.z, t: now };
}
function debuff(actor) {
  if (actor.bubbleT <= 0 && Math.random() < 0.4) showBubble(actor, pick(rationalPool(actor)), 2.2);
}
function rationalPool(a) { return a.def.rational || ['Hmph.']; }

// ================= CHAPTER FLOW =================
function fade(on, cb) {
  const f = $('fade');
  f.style.opacity = on ? 1 : 0;
  if (cb) setTimeout(cb, on ? 460 : 0);
}

function showChapCard(id, cb) {
  G.screen = 'card';
  const ch = CHAPTERS.find(c => c.id === id);
  const inner = document.querySelector('#chapCard .cardInner');
  const newAb = (ch.unlocks || []).map(u => `<b>${AB[u] ? AB[u].icon + ' ' + AB[u].label : ''}</b>`).filter(Boolean);
  inner.innerHTML = `
    <div class="act">${ch.act}</div>
    <h1>${ch.title}</h1>
    <h2>${ch.sub}</h2>
    ${newAb.length ? `<p style="color:var(--green)">✦ NEW POWER UNLOCKED: ${newAb.join(', ')} ✦</p>` : ''}
    <p style="color:var(--gold)">${ch.goal ? 'GOAL — ' + ch.goal : ''}</p>
    ${ch.tips && ch.tips.length ? `<div id="newTips">${ch.tips.map(t => '👻 ' + t).join('<br>')}</div>` : ''}
    <button class="btn" id="btnChapGo">${id === 5 ? 'FINAL NIGHT…' : 'ENTER THE HOUSE'}</button>`;
  $('chapCard').classList.remove('hidden');
  $('btnChapGo').onclick = () => {
    sfx.ui();
    $('chapCard').classList.add('hidden');
    cb();
  };
}

function runDialog(lines, done) {
  G.screen = 'dialog';
  G.talking = true;
  G.dialogQ = lines.slice();
  G.dialogDone = done;
  $('hud').classList.add('fade');
  $('hud').classList.remove('nofade');
  $('dialog').classList.remove('hidden');
  nextDialogLine();
}
function nextDialogLine() {
  if (!G.dialogQ.length) {
    $('dialog').classList.add('hidden');
    G.talking = false;
    G.dialogChar = 0;
    const d = G.dialogDone;
    G.dialogDone = null;
    if (d) d();
    return;
  }
  const [cast, text] = G.dialogQ.shift();
  $('dPortrait').textContent = cast.portrait;
  $('dName').textContent = cast.name;
  G.dialogFull = text;
  G.dialogChar = 0;
  $('dText').textContent = '';
  $('dNext').style.visibility = 'hidden';
  sfx.blip();
}
function advanceDialog() {
  if (G.screen !== 'dialog') return;
  if (G.dialogChar < G.dialogFull.length) {
    G.dialogChar = G.dialogFull.length;
  } else {
    nextDialogLine();
  }
}

function startChapter(id) {
  G.chapter = id;
  const meta = LEVELS[id];
  if (!meta) { showFinal(); return; }
  G.time = 0;
  G.nightT = CHAPTERS.find(c => c.id === id).time;
  G.ecto = 100;
  G.combo = 0; G.comboMax = 0; G.lastScare = -99;
  G.score = 0;
  G.held = null; G.charging = false; G.charge = 0;
  G.possessed = null; G.stormT = 0;
  G.mortT = 0; G.teaT = 0;
  G.exposed = 0;
  G.cd = { flicker: 0, moan: 0, throw: 0, possess: 0, storm: 0 };
  G.funt = null;
  G.fledThisNight = [];
  G.winAt = null;
  G.runStats = { maxCombo: 0, fled: 0, direct: 0 };
  G.targets = meta.targets;
  G.player.set(1.75, 1.6, 7.4);
  G.camYaw = 0; G.camPitch = 0.3;

  for (const a of G.actors) {
    scene.remove(a.mesh);
  }
  G.actors = [];
  bubbleEls.forEach(el => el.remove());
  bubbleEls = new Map();

  scene.background.set(meta.bg);
  scene.fog.color.set(meta.fog);
  ambient.color.set(meta.ambient);
  ambient.intensity = id === 5 ? 0.55 : 0.75;

  for (const def of meta.actors) {
    const base = ACTORS[def.def];
    const d = { ...base, start: def.start, plan: def.plan || [], child: !!base.child, follow: def.follow, hunt: def.hunt };
    const a = new Actor(house, d, G);
    if (def.hunt) { G.funt = a; a.bossFear = 0; }
    if (def.follow) a.state = 'follow';
    if (def.spawnJitter !== false) {
      a.pos.x += rnd(-0.9, 0.9);
      a.pos.z += rnd(-0.9, 0.9);
    }
    a.mesh.position.copy(a.pos);
    scene.add(a.mesh);
    G.actors.push(a);
    // DOM meter
    const el = document.createElement('div');
    el.className = 'nm';
    el.innerHTML = `<span class="bub"></span><span class="emo">${a.emoji}</span><div>${a.name}</div>
      <div class="fbar"><i></i></div>`;
    $('meters').appendChild(el);
    bubbleEls.set(a.id, el);
  }
  for (const l of house.lamps) { l.on = true; l.killT = 0; l.flick = 0; }
  for (const t of house.throws) {
    t.pos.copy(t.home);
    t.mesh.visible = true;
    t.held = false; t.flying = false; t.vel.set(0, 0, 0);
  }
  updateUnlocks();
  $('radarWrap').classList.toggle('hidden', id !== 5);
  $('mortWarnWrap').classList.toggle('hidden', id !== 3);
  $('hud').classList.add('fade');
  $('hud').classList.remove('nofade');
  G.screen = 'play';
  const ch = CHAPTERS.find(c => c.id === id);
  G.objective = ch.goal;
  writeSave();
  toast(ch.act + ' — ' + ch.title, 2800);
  if (id === 1) setTimeout(() => hint(input.isTouch ? 'DRAG right half of screen to look · left stick to move · ▲▼ to rise/fall · buttons for powers.' : 'DRAG mouse to look · WASD move · SPACE/SHIFT rise/fall · keys 1-5 for powers.', 7000), 1200);
  if (id === 3) setTimeout(() => hint('MORTIMER FOLLOWS YOU. Keep >6m away or you WILL be tea-partied.', 6000), 1400);
  if (id === 5) setTimeout(() => hint('Funt\'s radar pings as you near him. His torch EXPOSES you. Break him in the dark.', 7000), 1400);
}

function updateUnlocks() {
  const ch = CHAPTERS.find(c => c.id === G.chapter);
  if (ch) for (const u of ch.unlocks) G.unlocked[u] = true;
}

function checkWin() {
  const fled = G.targets.filter(id => G.fledThisNight.includes(id));
  if (G.chapter === 4) return fled.length >= 3;
  if (G.chapter === 5) return fled.includes('funt');
  return fled.length >= G.targets.length;
}

function endNight(win) {
  if (G.screen === 'result' || G.winAt) return;
  G.winAt = 1;
  G.screen = 'result';
  fade(true, () => {
    let stars = 0;
    let msg;
    if (win) {
      const timeLeft = G.nightT - G.time;
      stars = 1;
      if (timeLeft > G.nightT * 0.25) stars = 2;
      if (timeLeft > G.nightT * 0.45 || G.comboMax >= 5) stars = 3;
      const bonus = Math.round(G.score * 0.1 + stars * 250);
      G.totalScore += G.score + bonus;
      G.stars[G.chapter] = Math.max(G.stars[G.chapter] || 0, stars);
      writeSave();
      sfx.fanfare();
      msg = pick([
        'A flawless(ish) evening of psychological warfare.',
        'Somewhere, Mildred wails in approval. Or indigestion. Either.',
        'You haunting exceeded targets by 14%. Compliance would be proud.',
        'They will tell this story for years. Wrongly.',
      ]);
    } else {
      G.totalScore += Math.round(G.score * 0.25);
      writeSave();
      sfx.fail();
      msg = pick([
        'Dawn. They remain. Mildred sighs for a solid 40 seconds.',
        'You have failed to be spooky. The house is still yours. Legally. Sadly.',
        '"No real ghosts were harmed," reads the family review. STARS: 1.',
      ]);
    }
    const inner = document.querySelector('#resultCard .cardInner');
    inner.innerHTML = `
      <div class="act">${win ? 'NIGHT SURVIVED — BY YOU' : 'THE FAMILY ATE BREAKFAST. YOU LOST.'}</div>
      <h1>${win ? '☠️ THEY FLED ☠️' : '🌅 DAWN BROKE 🌅'}</h1>
      <div id="starsRow"><span class="s ${stars > 0 ? 'on' : ''}">★</span><span class="s ${stars > 1 ? 'on' : ''}">★</span><span class="s ${stars > 2 ? 'on' : ''}">★</span></div>
      <p>SPOOK SCORE <b style="color:var(--gold)">${G.score}</b> · MAX COMBO ×${G.comboMax}<br><i>${msg}</i></p>
      <div class="btnRow"><button class="btn" id="btnNextNight">${win ? 'NEXT NIGHT ▸' : 'TRY THE NIGHT AGAIN'}</button></div>`;
    $('resultCard').classList.remove('hidden');
    fade(false);
    $('hud').classList.add('nofade');
    $('hud').classList.remove('fade');
    let nextCh;
    if (win) {
      G.chapter++;
      nextCh = async () => { fade(false); if (G.chapter === 6) runEpilogue(); else { showChapCard(G.chapter, () => startChapter(G.chapter)); } };
    } else {
      nextCh = async () => { fade(false); startChapter(G.chapter); };
    }
    $('btnNextNight').onclick = () => { sfx.ui(); $('resultCard').classList.add('hidden'); fade(true, nextCh); };
    // star pop
    if (win) setTimeout(() => { const ss = document.querySelectorAll('#starsRow .s.on'); ss.forEach((s, i) => { s.style.transform = 'scale(1.6)'; setTimeout(() => s.style.transform = '', 250); sfx.star(i); }); }, 300);
  });
}

function runEpilogue() {
  const ch = CHAPTERS.find(c => c.id === 6);
  fade(true, () => {
    $('fade').style.opacity = 0;
    G.screen = 'dialog';
    G.dialogQ = ch.lines.slice();
    G.talking = true;
    $('dialog').classList.remove('hidden');
    $('hud').classList.remove('nofade');
    nextDialogLine();
    G.dialogDone = showFinal;
  });
}

function showFinal() {
  $('dialog').classList.add('hidden');
  G.screen = 'result';
  const inner = document.querySelector('#resultCard .cardInner');
  const starsSum = Object.values(G.stars).reduce((a, b) => a + b, 0);
  inner.innerHTML = `
    <div class="act">THE HAUNTING OF 42 MARROW STREET — CONCLUDED</div>
    <h1>👻 SPECTRE SCORE: ${G.totalScore} 👻</h1>
    <h2>★ ${starsSum}/15 collected. Nana Doreen has started a direct debit from the house account.</h2>
    <p>They say every haunting ends the same way: someone signs a deed, someone collects a debt,
    and someone finally puts the heating on. It was not you. You have no thumbs.<br><br>
    <i>— THANKS FOR PLAYING. Mildred is proud. Probably.</i></p>
    <div class="btnRow"><button class="btn" id="btnFinalMenu">BACK TO THE COFFIN (MENU)</button>
    <button class="btn ghost" id="btnFinalAgain">HAUNT IT ALL AGAIN</button></div>`;
  $('resultCard').classList.remove('hidden');
  $('btnFinalMenu').onclick = () => { sfx.ui(); $('resultCard').classList.add('hidden'); toMenu(); };
  $('btnFinalAgain').onclick = () => {
    sfx.ui(); $('resultCard').classList.add('hidden');
    G.totalScore = 0; G.stars = {}; G.chapter = 1;
    fade(false); beginStory(true);
  };
}

function toMenu() {
  G.screen = 'menu';
  $('menu').classList.remove('hidden');
  $('hud').classList.add('nofade');
  $('hud').classList.remove('fade');
  $('touch').classList.add('hidden');
  const save = loadSave();
  $('btnCont').classList.toggle('hidden', !(save.chapter > 1));
  $('contCh').textContent = save.chapter > 5 ? '(the finale)' : save.chapter;
  $('btnBegin').textContent = save.chapter > 1 ? 'START A FRESH HAUNTING' : 'BEGIN THE HAUNTING';
  $('btnSound').textContent = 'SOUND: ' + (isMuted() ? 'OFF 🔇' : 'ON 🔊');
}

// ================= ABILITIES =================
function tryFlicker() {
  if (G.cd.flicker > 0 || G.ecto < AB.flicker.cost) { failAb('flicker'); return; }
  G.ecto -= AB.flicker.cost;
  G.cd.flicker = AB.flicker.cd;
  sfx.flick();
  let hit = 0;
  for (const l of house.lamps) {
    const d = dist2(l.x, l.z, G.player.x, G.player.z) + Math.abs(l.y - G.player.y);
    if (d < 9 && l.floor === floorOfY(G.player.y)) {
      l.flick = 1.6;
      l.killT = rnd(6, 10);
      hit++;
      wisp(l.x, l.y, l.z, 0xffe9b0, 5, 0.7, 0.3, 0.8, 0.8);
      triggerAct('flicker', { x: l.x, y: l.y, z: l.z }, 0.045, { noCombo: true });
    }
  }
  if (!hit) toast('The lights stay stubbornly ON. Nothing within Flick Range.', 1800);
}

function tryMoan() {
  if (G.cd.moan > 0 || G.ecto < AB.moan.cost) { failAb('moan'); return; }
  G.ecto -= AB.moan.cost;
  G.cd.moan = AB.moan.cd;
  sfx.moan();
  wisp(G.player.x, G.player.y, G.player.z, 0xb08cff, 14, 2.2, 0.8, 1.3);
  addShake(0.1);
  triggerAct('moan', G.player, 0.085, {});
}

function findGrabbable() {
  let best = null, bd = 1e9;
  const dir = camDir();
  for (const t of house.throws) {
    if (t.held || t.flying || !t.mesh.visible) continue;
    const d = t.pos.distanceTo(G.player);
    if (d > 8.5) continue;
    const to = t.pos.clone().sub(G.player).normalize();
    if (to.dot(dir) < 0.25) continue;
    const score = d - to.dot(dir) * 3;
    if (score < bd) { bd = score; best = t; }
  }
  return best;
}

function tryThrowPress() {
  if (G.possessed) { possessedThrow(); return; }
  if (!G.unlocked.throw) return locked();
  if (G.held) { G.charging = true; return; }
  const t = findGrabbable();
  if (!t) { sfx.deny(); toast('Nothing within your polter-Reach. (Aim at a loose object.)', 1600); return; }
  if (G.ecto < AB.throw.cost) { failAb('throw'); return; }
  G.ecto -= AB.throw.cost;
  G.held = t;
  t.held = true;
  t.flying = false;
  G.cd.throw = AB.throw.cd;
  sfx.grab();
}
function tryThrowRelease() {
  if (G.possessed) return;
  if (!G.held) return;
  const t = G.held;
  const dir = camDir();
  const power = 7 + G.charge * 15;
  t.vel.copy(dir).multiplyScalar(power);
  t.vel.y = clamp(dir.y * power, 1.5, 9) + 1.5;
  t.held = false;
  t.flying = true;
  G.held = null;
  G.charging = false;
  G.charge = 0;
  sfx.whoosh();
}

function tryPossessPress() {
  if (!G.unlocked.possess) return locked();
  if (G.possessed) return;
  if (G.cd.possess > 0 || G.ecto < AB.possess.cost) { failAb('possess'); return; }
  let target = null, bd = 3.2;
  for (const a of G.actors) {
    if (a.gone || a.def.child || a.def.boss || a.immune || a.state === 'flee') continue;
    const d = a.pos.distanceTo(G.player);
    if (d < bd) { bd = d; target = a; }
  }
  if (!target) { sfx.deny(); toast('No suitable adult within Borrowing Range.', 1800); return; }
  G.ecto -= AB.possess.cost;
  G.cd.possess = AB.possess.cd;
  G.possessed = target;
  target.possessed = true;
  target.path = null;
  target.actionEmoji = '😵‍💫';
  sfx.boo();
  flash(0.3);
  showBubble(target, 'My arms have OPINIONS.', 2.4);
  setPossessButtons(true);
}
const CONFESSIONS = [
  'I still call my ex in my HEAD. LOUDLY.',
  'I have never once enjoyed a barbecue.',
  'I do not actually own this blazer.',
  'The garden is FAKE. I made it myself.',
  'I peaked at 14. The trophy is a metaphor.',
  'I cannot read. The news is done to me.',
];
const DANCES = ['the cha-cha', 'an interpretive thing', 'the worm (badly)', 'an aggressive waltz', 'the floss, aged 47'];
function possessedDance() {
  const a = G.possessed;
  if (!a) return;
  a.actionEmoji = '🕺';
  sfx.fanfare();
  wisp(a.pos.x, a.pos.y + 1, a.pos.z, 0xffcf5c, 10, 1.8, 1.2, 1);
  for (const o of G.actors) {
    if (o !== a && !o.gone && !o.def.boss && o.canSee(a.pos.x, a.pos.z, a.pos.y + 1)) {
      triggerAct('possess', a.pos, 0.12, { direct: o });
    }
  }
  a.fear = clamp(a.fear + 0.1, 0, 1);
  showBubble(a, `I am doing ${pick(DANCES)}?! WHY?!`, 2.6);
}
function possessedConfess() {
  const a = G.possessed;
  if (!a) return;
  showBubble(a, pick(CONFESSIONS), 3.4);
  sfx.tea();
  for (const o of G.actors) {
    if (o !== a && !o.gone && !o.def.boss && o.canSee(a.pos.x, a.pos.z, a.pos.y + 1)) {
      triggerAct('possess', a.pos, 0.1, { direct: o });
    }
  }
  a.fear = clamp(a.fear + 0.05, 0, 1);
}
function possessedThrow() {
  if (!G.possessed) return;
  G.score += 5;
  sfx.whoosh();
  wisp(G.possessed.pos.x, 1.4, G.possessed.pos.z, 0xb08cff, 5, 2, 0.5, 0.8);
  triggerAct('possess', G.possessed.pos, 0.06, {});
}
function endPossess(reason) {
  const a = G.possessed;
  if (!a) return;
  G.possessed = null;
  setPossessButtons(false);
  a.postPossess(G);
  triggerAct('possess', a.pos, 0.3, { direct: a });
  showBubble(a, pick(['WHAT WAS THAT. I lost TEN MINUTES.', 'My LEGS. They did things.', 'I need to sit. I need to sit OUTSIDE.']), 3);
  if (reason === 'auto') G.cd.possess = 6;
}

function tryStorm() {
  if (!G.unlocked.storm) return locked();
  if (G.cd.storm > 0 || G.ecto < AB.storm.cost) { failAb('storm'); return; }
  G.ecto -= AB.storm.cost;
  G.cd.storm = AB.storm.cd;
  G.stormT = 5;
  G.stormTick = 0;
  sfx.thunder();
  sfx.power();
  addShake(0.5);
  flash(0.4);
  for (const l of house.lamps) {
    if (l.floor === floorOfY(G.player.y) && dist2(l.x, l.z, G.player.x, G.player.z) < 12) { l.killT = rnd(6, 9); l.flick = 1; }
  }
  toast('⛈️ INDOOR STORM OF DOOM ⛈️', 2200);
}
function locked() { sfx.deny(); toast('Not unlocked yet. Patience. You\'re dead — you\'re GREAT at patience.', 2000); }
function failAb(name) {
  sfx.deny();
  toast(G.cd[name] > 0 ? 'Still recovering from that one.' : 'Not enough ectoplasm. Wait for the 🫧 bar.', 1700);
}

// ================= ACT / UPDATE =================
function updatePlayer(dt) {
  if (G.teaT > 0 || G.possessed) return;
  const m = input.move;
  const yaw = G.camYaw;
  let vx = 0, vz = 0;
  if (m.x || m.z) {
    vx = m.x * Math.cos(yaw) + m.z * Math.sin(yaw);
    vz = -m.x * Math.sin(yaw) + m.z * Math.cos(yaw);
    const l = Math.hypot(m.x, m.z);
    vx *= l; vz *= l;
  }
  const spd = 4.4;
  G.vel.x = damp(G.vel.x, vx * spd, 10, dt);
  G.vel.z = damp(G.vel.z, vz * spd, 10, dt);
  let vy = 0;
  if (input.flyUp) vy += 2.6;
  if (input.flyDn) vy -= 2.6;
  G.vel.y = damp(G.vel.y, vy, 9, dt);
  G.player.addScaledVector(G.vel, dt);
  G.player.x = clamp(G.player.x, -8.6, 8.6);
  G.player.z = clamp(G.player.z, -6.6, 9.5);
  G.player.y = clamp(G.player.y, 0.55, 5.6);
  // drift bob
  ghost.grp.position.set(G.player.x, G.player.y + Math.sin(G.time * 2.1) * 0.07, G.player.z);
  ghost.grp.rotation.y = damp(ghost.grp.rotation.y, Math.atan2(G.vel.x, G.vel.z) || ghost.grp.rotation.y, 6, dt);
  ghost.skirt.rotation.y += dt * 0.6;
  ghost.shadow.position.set(G.player.x, groundY(G.player.x, G.player.z, G.player.y) + 0.02, G.player.z);
  const gh = groundY(G.player.x, G.player.z, G.player.y + 1) + 1;
  ghost.shadow.scale.setScalar(clamp(1.4 - (G.player.y - gh) * 0.15, 0.4, 1.2));
  ghostLight.position.set(G.player.x, G.player.y + 0.4, G.player.z);
  const moving = Math.hypot(G.vel.x, G.vel.z);
  ghost.h1.position.y = 0.18 + Math.sin(G.time * 3 + 1) * 0.05 * (0.4 + moving);
  ghost.h2.position.y = 0.18 + Math.sin(G.time * 3) * 0.05 * (0.4 + moving);
  if (moving > 0.5 && Math.random() < dt * 14) wisp(G.player.x, G.player.y - 0.4, G.player.z, 0x7de8a0, 1, 0.3, -0.2, 0.9, 0.7);
}

function resolveCamera(tx, ty, tz, cx, cy, cz) {
  const f = ty >= 3 ? 1 : 0;
  const inWall = (x, z) => {
    for (const w of house.walls) {
      if (w.floor !== f) continue;
      if (x > w.minX - 0.18 && x < w.maxX + 0.18 && z > w.minZ - 0.18 && z < w.maxZ + 0.18) return true;
    }
    return false;
  };
  const clear = (x, z) => !inWall(x, z) && hasLOS(house.walls, x, z, tx, tz, f);
  if (clear(cx, cz)) return { x: cx, y: cy, z: cz };
  for (const k of [0.78, 0.62, 0.48, 0.34, 0.22]) {
    const nx = lerp(cx, tx, k), nz = lerp(cz, tz, k);
    if (clear(nx, nz)) return { x: nx, y: lerp(cy, ty + 1.1, k), z: nz };
  }
  return { x: tx + 0.01, y: ty + 3.6, z: tz + 0.01 };
}

function applyCameraXray(tx, ty, tz, cx, cy, cz) {
  const f = ty >= 3 ? 1 : 0;
  for (const w of house.walls) {
    if (!w.mesh) continue;
    w.mesh.visible = !(w.floor === f && segHitsRect(cx, cz, tx, tz, w.minX, w.maxX, w.minZ, w.maxZ));
  }
  for (const c of house.caps) {
    c.m.visible = !(cy > c.y && ty < c.y - 0.05);
  }
}

function updateCamera(dt) {
  G.camYaw -= input.look.dx;
  G.camPitch = clamp(G.camPitch + input.look.dy, -0.05, 1.15);
  input.look.dx = 0; input.look.dy = 0;
  if (input.wheel) { G.camDist = clamp(G.camDist + input.wheel * 0.7, 3.6, 11); input.wheel = 0; }
  const target = G.possessed ? G.possessed.pos.clone().add(new THREE.Vector3(0, 1.5, 0)) : G.player.clone();
  const overVoid = target.x > 4.9 && target.x < 8.1 && target.z > -1.6 && target.z < 0.15;
  let cy = target.y + Math.sin(G.camPitch) * G.camDist;
  if (!overVoid) cy = target.y >= 2.95 ? Math.max(cy, 3.15) : Math.min(cy, 2.8);
  const cx = target.x + Math.sin(G.camYaw) * Math.cos(G.camPitch) * G.camDist;
  const cz = target.z + Math.cos(G.camYaw) * Math.cos(G.camPitch) * G.camDist;
  camera.position.set(lerp(camera.position.x, cx, 1 - Math.exp(-8 * dt)),
    lerp(camera.position.y, Math.max(cy, 0.5), 1 - Math.exp(-8 * dt)),
    lerp(camera.position.z, cz, 1 - Math.exp(-8 * dt)));
  camera.lookAt(target);
  applyCameraXray(target.x, target.y, target.z, camera.position.x, camera.position.y, camera.position.z);
}

function updateLamps(dt) {
  const camPos = camera.position;
  const scored = [];
  for (const l of house.lamps) {
    if (l.killT > 0) { l.killT -= dt; if (l.killT <= 0) l.on = true; }
    if (l.flick > 0) l.flick -= dt;
    l.mesh.visible = l.on && camera.position.distanceTo(l.mesh.position) > 1.35;
    const inten = l.on ? (l.flick > 0 ? (Math.sin(G.time * 30) > 0 ? 5.5 : 1) : 4.5) : 0;
    l.mesh.children.forEach(c => { if (c.material && c.material.emissiveIntensity !== undefined && c !== l.shade) c.material.emissiveIntensity = l.on ? (l.flick > 0 ? (Math.sin(G.time * 30) > 0 ? 1.0 : 0.1) : 0.9) : 0.0; });
    scored.push([l, l.light ? -1 : camPos.distanceTo(l.mesh.position), inten]);
  }
  scored.sort((a, b) => a[1] - b[1]);
  let used = 0;
  for (const l of house.lamps) l.light = null;
  for (const [l, d, inten] of scored) {
    if (used >= lampPool.length) break;
    if (d > 14) break;
    const pl = lampPool[used++];
    pl.position.copy(l.mesh.position);
    pl.position.y -= 1.05;
    pl.intensity = inten;
    pl.visible = true;
    l.light = pl;
  }
  for (let i = used; i < lampPool.length; i++) { lampPool[i].visible = false; lampPool[i].intensity = 0; }
}

function updateThrows(dt) {
  const GR = 15;
  for (const t of house.throws) {
    if (t.held && G.held === t) {
      const dir = camDir();
      const target = G.player.clone().addScaledVector(dir, 1.1).add(new THREE.Vector3(0, 0.15, 0));
      t.pos.lerp(target, 1 - Math.exp(-14 * dt));
      t.mesh.rotation.y += dt * 3;
      continue;
    }
    if (!t.flying) continue;
    t.vel.y -= GR * dt;
    const nx = t.pos.x + t.vel.x * dt, ny = t.pos.y + t.vel.y * dt, nz = t.pos.z + t.vel.z * dt;
    const f = floorOfY(t.pos.y);
    // walls
    let hitWall = false;
    for (const w of house.walls) {
      if (w.floor !== f || w.noLos) continue;
      const cx = clamp(nx, w.minX, w.maxX), cz = clamp(nz, w.minZ, w.maxZ);
      const dx = nx - cx, dz = nz - cz;
      if (dx * dx + dz * dz < t.r * t.r) {
        if (Math.abs(dx) > Math.abs(dz)) { t.vel.x *= -0.45; t.pos.x += Math.sign(dx || 1) * 0.02; }
        else { t.vel.z *= -0.45; t.pos.z += Math.sign(dz || 1) * 0.02; }
        hitWall = true;
      }
    }
    // floors
    const gy = groundY(nx, nz, t.pos.y) + t.r;
    const ceil = floorOfY(t.pos.y) === 0 ? 2.9 - t.r : 5.9 - t.r;
    t.pos.set(nx, clamp(ny, gy, ceil > gy ? ceil : ny), nz);
    if (t.pos.y <= gy + 0.001 && t.vel.y < 0) {
      const impact = Math.abs(t.vel.y);
      t.vel.y *= -0.4;
      t.vel.x *= 0.7; t.vel.z *= 0.7;
      if (impact > 1.6) onThrowImpact(t, false);
      if (impact < 0.8) { t.vel.set(0, 0, 0); t.flying = false; }
    } else if (hitWall && Math.hypot(t.vel.x, t.vel.z) > 3) {
      onThrowImpact(t, false);
    }
    // actor hits
    for (const a of G.actors) {
      if (a.gone || a.immune && !a.def.child) continue;
      if (a === G.possessed) continue;
      if (t.pos.distanceTo(a.pos.clone().add(new THREE.Vector3(0, 1, 0))) < 0.6 + t.r && Math.hypot(t.vel.x, t.vel.y, t.vel.z) > 4) {
        const head = t.pos.y - a.pos.y > 1.15;
        onThrowImpact(t, true, a, head);
      }
    }
  }
  // storm throws random props
  if (G.stormT > 0 && Math.random() < dt * 0.9) {
    const cand = house.throws.filter(t => !t.held && !t.flying && t.mesh.visible && dist2(t.pos.x, t.pos.z, G.player.x, G.player.z) < 12);
    if (cand.length) {
      const t = pick(cand);
      t.flying = true;
      const a = rnd(TAU);
      t.vel.set(Math.cos(a) * rnd(3, 7), rnd(4, 8), Math.sin(a) * rnd(3, 7));
      t.pos.y += 0.4;
      sfx.whoosh();
    }
  }
}

function onThrowImpact(t, hitActor, actor = null, head = false) {
  const p = t.pos;
  if (hitActor && actor) {
    G.runStats.direct++;
    sfx.thud();
    addShake(0.25);
    wisp(p.x, p.y, p.z, 0xff6b7a, 8, 1.5, 1, 0.9);
    if (actor.def.boss || !actor.immune) {
      triggerAct('throw', p, 0.3, { direct: actor, head, toFunt: actor.def.boss });
      if (actor.def.rational && actor.fear < 0.5 && Math.random() < 0.5) showBubble(actor, pick(actor.def.rational), 2.6);
    } else if (actor.def.child) {
      showBubble(actor, 'THANK YOU! A GIFT! *(he throws it back)*', 2.6);
      sfx.tea();
    }
    t.flying = false;
    if (t.shatter) shatter(t);
    return;
  }
  if (t.shatter) {
    shatter(t);
    sfx.glass();
    addShake(0.15);
    wisp(p.x, p.y, p.z, 0xffffff, 10, 1.6, 0.6, 0.8);
    triggerAct('throw', p, 0.1, {});
  } else {
    sfx.thud();
    wisp(p.x, p.y, p.z, 0xcbb6d8, 4, 1, 0.5, 0.6);
    if (Math.hypot(t.vel.x, t.vel.z) > 3) triggerAct('throw', p, 0.05, {});
  }
}
function shatter(t) {
  t.flying = false;
  t.mesh.visible = false;
  t.respawnT = 30;
  G.score += 40;
}
function updateRespawn(dt) {
  for (const t of house.throws) {
    if (t.respawnT > 0) {
      t.respawnT -= dt;
      if (t.respawnT <= 0) {
        t.mesh.visible = true;
        t.pos.copy(t.home);
      }
    }
  }
}

function updateFunt(dt) {
  const a = G.funt;
  if (!a || a.gone) { funtPool.visible = false; return; }
  // hunt: chase the last noise if idle
  if (!a.path && a.huntPoint && G.time - (a.lastChase || -9) < 12 && a.state !== 'flee') {
    const hp = a.huntPoint;
    if (dist2(a.pos.x, a.pos.z, hp.x, hp.z) > 1.6) {
      a.walkTo(hp.x, hp.y >= 3 ? hp.y : 0, hp.z);
    } else {
      a.huntPoint = null;
      a.state = 'act';
      a.investT = 3;
    }
  }
  // aggressive if very close
  const d = a.pos.distanceTo(G.player);
  if (d < 6 && !a.path && a.state !== 'flee') {
    a.walkTo(G.player.x, groundY(G.player.x, G.player.z, G.player.y), G.player.z);
  }
  // exposure check
  const sameFloor = floorOfY(a.pos.y) === floorOfY(G.player.y);
  const ang = Math.atan2(G.player.x - a.pos.x, G.player.z - a.pos.z);
  const diff = Math.abs(((ang - a.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI);
  const sees = sameFloor && d < 12 && diff < 0.42 && hasLOS(house.walls, a.pos.x, a.pos.z, G.player.x, G.player.z, floorOfY(a.pos.y));
  if (sees) {
    G.exposed += dt;
    if (!G.exposedNow && G.exposed > 0.8) {
      G.exposedNow = true;
      toast('🔦 EXPOSED! His torch is ON you — break the beam!', 2200);
      sfx.expose();
      flash(0.15);
    }
    if (G.exposed > 2.6) {
      G.exposed = 0;
      G.exposedNow = false;
      G.ecto = Math.max(0, G.ecto - 25);
      addShake(0.2);
      sfx.deny();
      showFloat(G.player.x, G.player.y, G.player.z, 'DEBUNKED! −25 🫧', '');
      showBubble(a, pick(DEBUFF_LINES), 2.8);
      for (const o of G.actors) if (!o.gone && !o.def.boss && dist2(o.pos.x, o.pos.z, G.player.x, G.player.z) < 8) o.fear = Math.max(0, o.fear - 0.06);
    }
  } else {
    G.exposed = Math.max(0, G.exposed - dt * 1.6);
    G.exposedNow = false;
  }
  if (a.fear >= 0.999) a.startFlee(G);
  // radar + pool light
  const ping = clamp(1 - d / 14, 0, 1);
  if (Math.random() < dt * (0.3 + ping * 3)) { sfx.radar(); }
  $('radarFill') && ($('radarFill').style.width = Math.round(ping * 100) + '%');
  funtPool.position.set(a.pos.x, a.pos.y + 1.2, a.pos.z);
  funtPool.intensity = 10;
  funtPool.visible = true;
}

function updateMort(dt) {
  if (G.chapter !== 3) return;
  const m = G.actors.find(a => a.id === 'mort');
  if (!m || m.gone) return;
  const d = dist2(m.pos.x, m.pos.z, G.player.x, G.player.z);
  const sameFloor = floorOfY(m.pos.y) === floorOfY(G.player.y);
  if (sameFloor && d < 3.4) {
    G.mortT += dt;
    const el = $('mortWarn');
    if (el) { el.style.width = Math.min(100, G.mortT / 9 * 100) + '%'; el.textContent = '☕ ' + Math.max(0, 9 - Math.floor(G.mortT)) + 's to tea'; }
    if (G.mortT >= 9) teaParty();
  } else {
    G.mortT = Math.max(0, G.mortT - dt * 1.8);
  }
}
function teaParty() {
  if (G.teaT > 0 || G.possessed) return;
  G.teaT = 6;
  G.mortT = 0;
  G.time += 12;
  G.ecto = Math.max(0, G.ecto - 10);
  sfx.tea();
  const m = G.actors.find(a => a.id === 'mort');
  if (m) {
    G.player.set(m.pos.x + 0.9, 1.2, m.pos.z + 0.9);
    m.state = 'act';
    m.actionEmoji = '🫖';
    showBubble(m, 'TEA. NOW. *(he produces two tiny cups)*', 4);
  }
  flash(0.2);
  runDialog([
    [CAST.MORT, 'Sit down, Sir Floats-a-Lot. You look TIRED. Well. Translucent.'],
    [CAST.BARNABY, 'I am the cold between the walls, I am the wail in the—'],
    [CAST.MORT, 'You can pretend to drink. I\'ll pretend to notice.'],
    [CAST.NARRATOR, 'You attend the tea party. It is, annoyingly, lovely. 12 seconds of the night lost. The biscuit was good.'],
  ], () => {
    G.teaT = 0;
    G.screen = 'play';
  });
}

// ================= HUD =================
let hintT = 0;
function hint(msg, dur = 4200) {
  const el = $('hint');
  el.innerHTML = msg;
  el.classList.add('on');
  hintT = dur / 1000;
}
function updateHUD(dt) {
  hintT -= dt;
  if (hintT <= 0) $('hint').classList.remove('on');
  $('ectoFill').style.width = (G.ecto) + '%';
  $('ectoFill').style.background = G.exposedNow ? 'linear-gradient(90deg,#a33,#f66)' : 'linear-gradient(90deg,#2fbf71,#7de8a0)';
  $('scoreVal').textContent = G.score;
  const left = clamp(1 - G.time / G.nightT, 0, 1);
  $('clockFill').style.width = (left * 100) + '%';
  $('clockMoon').style.left = (left * 100) + '%';
  let obj = '<b>GOAL:</b> ' + G.objective + ' — ';
  obj += G.targets.map(id => {
    const a = G.actors.find(x => x.id === id);
    if (!a) return '';
    if (a.gone) return `<span style="color:var(--green)">${id}🏃✓</span>`;
    return `${id} <b style="color:${a.fear > 0.7 ? 'var(--red)' : 'var(--ink)'}">${Math.round(a.fear * 100)}%</b>`;
  }).join(' · ');
  if (G.chapter === 4) {
    const n = G.targets.filter(id => G.fledThisNight.includes(id)).length;
    obj += ` (<b>${Math.min(n, 3)}/3</b> required)`;
  }
  $('objective').innerHTML = obj;
  // ability buttons
  for (const [name, cfg] of Object.entries(AB)) {
    const b = document.querySelector(`.abtn[data-ab="${cfg.key}"]`);
    if (!b) continue;
    const lockedOut = !G.unlocked[name];
    b.classList.toggle('off', lockedOut || G.cd[name] > 0 || G.ecto < cfg.cost);
    let cdEl = b.querySelector('.cd');
    if (G.cd[name] > 0) {
      if (!cdEl) { cdEl = document.createElement('span'); cdEl.className = 'cd'; b.appendChild(cdEl); }
      cdEl.textContent = G.cd[name].toFixed(1);
    } else if (cdEl) cdEl.remove();
    b.classList.toggle('hidden', lockedOut);
  }
  $('paw').classList.toggle('hidden', !G.unlocked.throw || !!G.possessed);
  if (G.held) {
    $('paw').classList.add('charge');
    $('paw').textContent = '◉ ' + '▮'.repeat(Math.round(G.charge * 6) || 1);
  } else {
    const near = findGrabbable();
    $('paw').textContent = near ? '◎' : '·';
    $('paw').classList.toggle('charge', !!near);
  }
  // meters
  const v = new THREE.Vector3();
  for (const a of G.actors) {
    const el = bubbleEls.get(a.id);
    if (!el) continue;
    if (a.gone) { el.style.display = 'none'; continue; }
    el.style.display = '';
    v.copy(a.pos).add(new THREE.Vector3(0, (a.def.size || 1) * 1.9, 0));
    v.project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) { el.style.display = 'none'; continue; }
    el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    const bar = el.querySelector('.fbar');
    const bub = el.querySelector('.bub');
    const emo = el.querySelector('.emo');
    emo.textContent = (a.actionEmoji || '') + (a.state === 'flee' ? '💨' : '');
    if (a.immune || a.def.boss) {
      bar.style.display = a.def.boss ? '' : 'none';
      if (a.def.boss) {
        bar.style.opacity = 1;
        bar.querySelector('i').style.width = Math.round(a.fear * 100) + '%';
        bar.querySelector('i').style.background = 'linear-gradient(90deg,#c08cff,#8a4fd0)';
      }
    } else {
      bar.style.display = '';
      bar.querySelector('i').style.width = Math.round(a.fear * 100) + '%';
    }
    if (a.bubbleT > 0) {
      bub.style.display = 'inline-block';
      bub.textContent = a.bubbleText;
    } else bub.style.display = 'none';
  }
}

// ================= MAIN LOOP =================
function simUpdate(dt) {
    if (G.screen !== 'play' || G.talking || G.winAt) return;
    G.time += dt;
    input.pollKeys();
    for (const k of Object.keys(G.cd)) G.cd[k] = Math.max(0, G.cd[k] - dt);
    const regen = G.exposedNow ? 2.2 : 7.5;
    G.ecto = clamp(G.ecto + regen * dt, 0, 100);
    if (G.combo && G.time - G.lastScare > 5) { G.combo = 0; $('comboChip').classList.remove('on'); }
    if (G.held && G.charging) G.charge = Math.min(1, G.charge + dt * 1.1);
    if (G.possessed) {
      G.possT -= dt;
      if (G.possT <= 0 || G.possessed.fear >= 0.82) endPossess('auto');
    }
    if (G.stormT > 0) {
      G.stormT -= dt;
      G.stormTick -= dt;
      if (G.stormTick <= 0) {
        G.stormTick = 0.7;
        triggerAct('storm', G.player, 0.009, { storm: true });
        addShake(0.06);
        if (Math.random() < 0.3) sfx.thunder();
        flash(0.06);
        for (const l of house.lamps) if (l.floor === floorOfY(G.player.y) && dist2(l.x, l.z, G.player.x, G.player.z) < 13 && Math.random() < 0.4) l.flick = 0.5;
      }
    }
    if (G.teaT > 0) G.teaT -= dt;

    updatePlayer(dt);
    for (const a of G.actors) a.update(dt, G.actors, G);
    updateThrows(dt);
    updateFunt(dt);
    updateMort(dt);
    updateRespawn(dt);
    updateCamera(dt);
    updateHUD(dt);
    if (G.time >= G.nightT) endNight(checkWin());
    else if (checkWin()) endNight(true);
}

let lastT = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  let dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;

  if (G.screen === 'play' && !G.talking) simUpdate(dt);
  else if (G.screen === 'dialog') {
    input.pollKeys();
    if (G.dialogChar < G.dialogFull.length) {
      G.dialogChar += Math.ceil(dt * 42);
      if (G.dialogChar >= G.dialogFull.length) { G.dialogChar = G.dialogFull.length; $('dNext').style.visibility = 'visible'; }
      $('dText').textContent = G.dialogFull.slice(0, G.dialogChar);
    } else $('dNext').style.visibility = 'visible';
    updateCameraSlow(dt);
  } else if (G.screen === 'menu') {
    input.pollKeys();
    const t = performance.now() / 1000;
    camera.position.set(Math.sin(t * 0.06) * 15 + 1.7, 4.2 + Math.sin(t * 0.11) * 0.8, Math.cos(t * 0.06) * 15 + 3);
    camera.lookAt(1.7, 1.6, 3);
    ghost.grp.position.set(1.7, 1.6 + Math.sin(t * 1.4) * 0.12, 3.5);
    ghost.grp.rotation.y = t * 0.5;
    ghostLight.position.copy(ghost.grp.position);
  } else {
    updateCameraSlow(dt);
  }

  if (G.screen === 'play' || G.screen === 'dialog') updateLamps(dt);
  else if (G.screen === 'menu') {
    for (const l of house.lamps) { l.mesh.visible = true; }
    for (let i = 0; i < lampPool.length; i++) { lampPool[i].visible = true; lampPool[i].intensity = 6; lampPool[i].position.set(Math.sin(i * 1.3) * 3 + 1.7, 2.2, Math.cos(i * 1.3) * 3 + 3); }
  }
  if (G.screen === 'pause') { /* frozen render */ }

  const fx = updateFX(dt);
  applyShake(camera, dt);
  renderer.render(scene, camera);
}
function updateCameraSlow(dt) {
  G.camYaw -= input.look.dx * 0.5;
  input.look.dx = 0;
  G.camPitch = clamp(G.camPitch + input.look.dy * 0.5, -0.05, 1.15);
  input.look.dy = 0;
}

// ================= ABILITY DISPATCH =================
function pressAbility(id) {
  if (G.screen === 'dialog') { advanceDialog(); return; }
  if (G.screen === 'play' && !G.talking) {
    if (G.possessed) {
      if (id === 4) possessedDance();
      else if (id === 5) possessedConfess();
      else if (id === 3 || id === 7) possessedThrow();
      else if (id === 6) endPossess('manual');
      return;
    }
    if (id === 1) tryFlicker();
    else if (id === 2) tryMoan();
    else if (id === 3) tryThrowPress();
    else if (id === 4) tryPossessPress();
    else if (id === 5) tryStorm();
  }
}
function releaseAbility(id) {
  if (id === 3 && G.held) tryThrowRelease();
}

// ================= UI GLUE =================
function setPossessButtons(on) {
  const b4 = document.querySelector('.abtn[data-ab="4"]');
  const b5 = document.querySelector('.abtn[data-ab="5"]');
  const b6 = document.querySelector('.abtn[data-ab="6"]');
  if (on) {
    if (b4) { b4.innerHTML = '🕺<span class="k">4</span>'; b4.classList.remove('off'); }
    if (b5) { b5.innerHTML = '🗣️<span class="k">5</span>'; b5.classList.remove('off'); }
    if (b6) b6.classList.remove('hidden');
    G.possT = 14;
  } else {
    if (b4) b4.innerHTML = `${AB.possess.icon}<span class="k">4</span>`;
    if (b5) b5.innerHTML = `${AB.storm.icon}<span class="k">5</span>`;
    if (b6) b6.classList.add('hidden');
  }
}

function buildAbilityButtons() {
  const cont = $('abBtns');
  cont.innerHTML = '';
  const mk = (key, icon, extra = '') => {
    const b = document.createElement('button');
    b.className = 'abtn' + extra;
    b.dataset.ab = key;
    b.innerHTML = `${icon}<span class="k">${key}</span>`;
    cont.appendChild(b);
    return b;
  };
  mk(1, AB.flicker.icon);
  mk(2, AB.moan.icon);
  mk(3, AB.throw.icon);
  mk(4, AB.possess.icon);
  mk(5, AB.storm.icon);
  const b6 = mk(6, '🚪', ' hidden');
  b6.title = 'Release possession';
}

function showPause(on) {
  if (G.screen === 'play' && on) {
    G.prevScreen = 'play';
    G.screen = 'pause';
    const inner = document.querySelector('#chapCard .cardInner');
    inner.innerHTML = `<div class="act">PAUSE</div><h1>👻 HOLDING YOUR BREATH…</h1>
      <p>While paused, the family are simply living. Mocking you. Not personally. But also personally.</p>
      <div class="btnRow"><button class="btn" id="btnResume">RESUME</button>
      <button class="btn ghost" id="btnAbandon">ABANDON NIGHT (RESTART)</button>
      <button class="btn ghost" id="btnQuit">MAIN MENU</button></div>`;
    $('chapCard').classList.remove('hidden');
    $('btnResume').onclick = () => { sfx.ui(); $('chapCard').classList.add('hidden'); G.screen = 'play'; };
    $('btnAbandon').onclick = () => { sfx.ui(); $('chapCard').classList.add('hidden'); fade(true, () => fade(false, () => startChapter(G.chapter))); G.screen = 'play'; };
    $('btnQuit').onclick = () => { sfx.ui(); $('chapCard').classList.add('hidden'); cleanupToMenu(); };
  } else if (G.screen === 'pause') {
    $('chapCard').classList.add('hidden');
    G.screen = G.prevScreen || 'play';
  }
}
function cleanupToMenu() {
  for (const a of G.actors) scene.remove(a.mesh);
  G.actors = [];
  bubbleEls.forEach(el => el.remove());
  bubbleEls = new Map();
  G.funt = null;
  toMenu();
}

// ================= BOOT =================
initInput();
initFX(scene, renderer, camera, house.group);

const HELP_ROWS = [
  ['MOVE', 'WASD / arrows / left stick — camera-relative drifting'],
  ['LOOK', 'drag the mouse / drag right side of screen. Scroll = zoom'],
  ['FLOAT', 'SPACE rise · SHIFT sink / ▲▼ buttons'],
  ['💡 FLICKER', 'kill the lights nearby. Dark rooms = 60% scarier scares'],
  ['🕯️ MOAN', 'a classic. Louder in the dark. Draw them to investigate'],
  ['✊ GRAB/THROW', 'hold on a loose object to seize it, aim, release to HURL. Near-miss or direct hit = fear. Direct = rude but effective'],
  ['🧠 POSSESS', 'press beside an adult to BORROW them. DANCE / CONFESS to horrify witnesses. Released victims flee-ish'],
  ['⛈️ STORM', 'indoor doom weather: lights die, objects launch, everyone gains fear in range'],
  ['⚠ BEING SEEN', 'if a human clearly sees you acting in a LIT room, they rationalise you and you LOSE ectoplasm. Haunt from shadow'],
  ['🫧 ECTO', 'your power meter. It refills; being exposed slows it'],
  ['🔗 COMBO', 'scares within 5s of each other multiply each other. CASCADES score big'],
  ['💨 GROUPS', 'humans huddled together calm down faster. Split them up with noise'],
  ['⏸ PAUSE', 'ESC / P / the button. Mutes? No — you can still hear them eating your crisps'],
];
$('helpRows').innerHTML = HELP_ROWS.map(r => `<table><tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');

$('btnHelp').onclick = () => { sfx.ui(); $('helpBox').classList.remove('hidden'); };
$('btnHelpClose').onclick = () => { sfx.ui(); $('helpBox').classList.add('hidden'); };
$('btnSound').onclick = () => { sfx.ui(); setMuted(!isMuted()); $('btnSound').textContent = 'SOUND: ' + (isMuted() ? 'OFF 🔇' : 'ON 🔊'); };
$('btnPause').onclick = () => { sfx.ui(); showPause(true); };

function beginStory(fresh) {
  initAudio();
  $('menu').classList.add('hidden');
  $('touch').classList.toggle('hidden', !input.isTouch);
  G.totalScore = 0;
  if (fresh) {
    G.stars = {};
    G.unlocked = { flicker: true, moan: true, throw: false, possess: false, storm: false };
  }
  const save = loadSave();
  G.chapter = fresh ? 1 : clamp(save.chapter || 1, 1, 5);
  const prologue = CHAPTERS.find(c => c.id === 0);
  $('hud').classList.remove('nofade');
  $('hud').classList.add('fade');
  if (fresh) {
    runDialog(prologue.lines, () => {
      fade(true, () => fade(false, () => { showChapCard(1, () => startChapter(1)); }));
    });
  } else {
    showChapCard(G.chapter, () => startChapter(G.chapter));
  }
}
$('btnBegin').onclick = () => { sfx.ui(); beginStory(true); };
$('btnCont').onclick = () => { sfx.ui(); beginStory(false); };

// global click / tap / key handling for dialogs
addEventListener('pointerdown', e => {
  if (G.screen === 'dialog') {
    const t = e.target;
    if (t.closest && (t.closest('#hud button') || t.closest('#touch'))) return;
    advanceDialog();
  }
});
addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
    if (G.screen === 'dialog') advanceDialog();
  }
});
input.cbs.press = id => pressAbility(id);
input.cbs.release = id => releaseAbility(id);
input.cbs.pause = () => { if (G.screen === 'play') showPause(true); else if (G.screen === 'pause') showPause(false); };
input.cbs.any = () => { if (G.screen === 'dialog') advanceDialog(); };

buildAbilityButtons();
bindAbilityButtons(id => pressAbility(id), id => releaseAbility(id));
$('flyUp').addEventListener('pointerdown', e => { e.preventDefault(); input.flyUp = true; });
$('flyUp').addEventListener('pointerup', () => input.flyUp = false);
$('flyDn').addEventListener('pointerdown', e => { e.preventDefault(); input.flyDn = true; });
$('flyDn').addEventListener('pointerup', () => input.flyDn = false);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

window.GOP = { G, house, startChapter, tick: dt => simUpdate(dt), triggerAct, Actor, ACTORS, pressAbility, releaseAbility, endNight, teaParty };
toMenu();
loop();
