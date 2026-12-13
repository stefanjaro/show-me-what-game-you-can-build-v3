import * as THREE from 'three';
import { audio } from './audio.js';
import { UI } from './ui.js';
import { SCENES, STAGE_META, OVER_LINES, AMBIENT, TICKER_FLAVOR } from './story.js';
import { buildWorlds } from './world.js';
import { Particles, Soul, Skeleton, Roomba, Tornado, Pickup, Projectiles, GroundFx, shortAngle, inCone } from './entities.js';
import { Player } from './player.js';
import { createBoss } from './bosses.js';

const STAGES = [
  { quota: 10, spawn: [2.4, 1.5], patience: [55, 40], cap: 8, kinds: ['docile', 'docile', 'docile'], haz: { roomba: 0, skeleton: 0, tornado: 0 }, boss: 'ticketbot', backlog: 8, music: 'stage0', bossPos: [6, -6] },
  { quota: 16, spawn: [2.1, 1.25], patience: [48, 32], cap: 11, kinds: ['docile', 'docile', 'jogger', 'jogger', 'lawyer'], haz: { roomba: 1, skeleton: 0, tornado: 0 }, boss: 'gerald', backlog: 10, music: 'stage1', bossPos: [0, -8] },
  { quota: 22, spawn: [1.9, 1.05], patience: [42, 27], cap: 13, kinds: ['docile', 'jogger', 'jogger', 'lawyer', 'lawyer', 'bro', 'singer'], haz: { roomba: 1, skeleton: 2, tornado: 0 }, boss: 'bones', backlog: 12, music: 'stage2', bossPos: [0, -7] },
  { quota: 8, spawn: [1.8, 1.1], patience: [36, 24], cap: 12, kinds: ['docile', 'jogger', 'lawyer', 'bro'], haz: { roomba: 0, skeleton: 1, tornado: 0 }, boss: 'backlog', backlog: 10, music: 'boss', bossPos: [0, -6] }
];

const G = {
  state: 'boot', stage: 0, phase: 'quota', paused: false,
  souls: [], haz: [], pickups: [], boss: null, bossHandled: false,
  have: 0, backlog: 0, combo: 0, comboT: 0,
  spawnT: 2, ambientT: 6, coffeeT: 14, coffeeTicker: 0,
  time: 0, shake: 0, timeScale: 1, runId: 0,
  emptyRes: null, emptyI: 0, emptyT: 0,
  stats: { souls: 0, comboBest: 0, hits: 0, coffees: 0, time: 0 },
  tut: {}, otScore: 0, otT: 0,
  coreCharge: 0
};
const input = { mx: 0, mz: 0, keys: {}, vacHold: false, vacDown: 0, swingReq: false, dashReq: false, joyId: null, joyOx: 0, joyOy: 0 };
let renderer, scene, camera, worlds, particles, projectiles, ground, player, uiBridge;
const clock = new THREE.Clock();
const isTouch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
let titleSouls = [];
const camTmp = new THREE.Vector3();
const lookTmp = new THREE.Vector3();

function ls(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function setMusic(kind) {
  G.curMusic = kind;
  audio.music.play(kind);
}

function init() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.getElementById('boot-txt').textContent = 'THE AFTERLIFE REQUIRES WEBGL. PLEASE UPGRADE YOUR SOUL (OR BROWSER).';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#241b34');
  scene.fog = new THREE.Fog(0x241b34, 34, 72);
  camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 17.5, 24);
  scene.add(new THREE.HemisphereLight(0x9f8fe0, 0x2c2344, 1.2));
  const dir = new THREE.DirectionalLight(0xfff1e0, 1.0);
  dir.position.set(9, 16, 7);
  scene.add(dir);
  scene.add(new THREE.AmbientLight(0x40355c, 0.85));
  worlds = buildWorlds(scene);
  particles = new Particles(scene, 800);
  projectiles = new Projectiles(scene);
  ground = new GroundFx(scene);
  player = new Player(scene);
  const shakeFn = a => { G.shake = Math.max(G.shake, a); };
  uiBridge = { ftext: (p, t, c, s) => UI.ftext(p, t, c, s), shake: shakeFn };
  UI.init({
    camera,
    cbs: {
      start: () => startGame(),
      overtime: () => startOvertime(),
      actDown: () => { input.vacHold = true; input.vacDown = G.time; },
      actUp: () => { input.vacHold = false; },
      dash: () => { input.dashReq = true; },
      pause: () => togglePause(true),
      resume: () => togglePause(false),
      restart: () => { G.paused = false; stageFlow(G.stage, true); },
      quit: () => quitToTitle(),
      sound: () => toggleSound(),
      retry: () => { stageFlow(G.stage, true); },
      retryBoss: () => retryBoss()
    }
  });
  audio.muted = ls('rt_muted', '0') === '1';
  UI.soundIcon(audio.muted);
  UI.setTouch(isTouch);
  UI.setOvertimeVisible(ls('rt_cleared', '0') === '1');
  worlds.show(0);
  spawnTitleSouls();
  UI.showTitle();
  UI.hideBoot();
  setMusic('menu');
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', onPointerDown);
  cv.addEventListener('pointermove', onPointerMove);
  cv.addEventListener('pointerup', onPointerUp);
  cv.addEventListener('pointercancel', onPointerUp);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.paused) togglePause(true); });
  document.addEventListener('pointerdown', () => {
    if (audio.init()) {
      audio.resume();
      setMusic(G.curMusic || 'menu');
    }
  }, { capture: true });
  G.state = 'title';
  renderer.setAnimationLoop(loop);
}

function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

function onKeyDown(e) {
  input.keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'KeyE') { input.swingReq = true; e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') input.dashReq = true;
  if (e.code === 'KeyP' || e.code === 'Escape') { if (G.state === 'play') togglePause(!G.paused); }
  if (e.code === 'KeyM') toggleSound();
}
function onKeyUp(e) { input.keys[e.code] = false; }

function onPointerDown(e) {
  audio.init(); audio.resume();
  if (isTouch) {
    input.joyId = e.pointerId;
    input.joyOx = e.clientX; input.joyOy = e.clientY;
    UI.joystick.show(e.clientX, e.clientY);
  } else {
    if (e.button === 2) { input.dashReq = true; return; }
    input.vacHold = true;
    input.vacDown = performance.now();
  }
}
function onPointerMove(e) {
  if (input.joyId !== null && e.pointerId === input.joyId) {
    let dx = e.clientX - input.joyOx, dy = e.clientY - input.joyOy;
    const L = Math.hypot(dx, dy), max = 52;
    if (L > max) { dx = dx / L * max; dy = dy / L * max; }
    UI.joystick.move(dx, dy);
    input.joyX = dx / max; input.joyY = dy / max;
  }
}
function onPointerUp(e) {
  if (e.pointerId === input.joyId) {
    input.joyId = null; input.joyX = 0; input.joyY = 0;
    UI.joystick.hide();
  } else if (!isTouch) {
    input.vacHold = false;
    if (performance.now() - input.vacDown < 170) input.swingReq = true;
  }
}

function toggleSound() {
  audio.setMuted(!audio.muted);
  lset('rt_muted', audio.muted ? '1' : '0');
  UI.soundIcon(audio.muted);
}

function togglePause(v) {
  G.paused = v;
  if (v) UI.show('pause'); else UI.hide('pause');
}

function readMoveInput() {
  let mx = 0, mz = 0;
  if (input.keys['KeyW'] || input.keys['ArrowUp']) mz -= 1;
  if (input.keys['KeyS'] || input.keys['ArrowDown']) mz += 1;
  if (input.keys['KeyA'] || input.keys['ArrowLeft']) mx -= 1;
  if (input.keys['KeyD'] || input.keys['ArrowRight']) mx += 1;
  if (input.joyId !== null) { mx += input.joyX || 0; mz += input.joyY || 0; }
  const L = Math.hypot(mx, mz);
  if (L > 1) { mx /= L; mz /= L; }
  input.mx = mx; input.mz = mz;
}

function spawnTitleSouls() {
  titleSouls.forEach(s => { scene.remove(s.group); s.dispose(); });
  titleSouls = [];
  for (let i = 0; i < 4; i++) {
    const s = new Soul(['docile', 'jogger', 'lawyer', 'docile'][i], { x: -8 + i * 5, z: -4 + (i % 2) * 8 }, { patience: 9999, num: String(1000 + i * 111) }, scene);
    titleSouls.push(s);
  }
}

function titleCtx() {
  return {
    player: null, souls: titleSouls, particles, world: worlds.get(0), time: G.time,
    vacuum: null, damagePlayer: () => {}, onExpire: () => {}, onFoodExpire: () => {},
    onVacuumed: () => {}, onNote: () => {}, karaokePos: null, audio
  };
}

function clearEntities() {
  G.souls.forEach(s => { scene.remove(s.group); s.dispose(); });
  G.souls = [];
  G.haz.forEach(h => scene.remove(h.group));
  G.haz = [];
  G.pickups.forEach(p => scene.remove(p.group));
  G.pickups = [];
  projectiles.clear();
  ground.clear();
  G.boss = null;
  UI.setBoss(null);
  titleSouls.forEach(s => { scene.remove(s.group); s.dispose(); });
  titleSouls = [];
}

function quitToTitle() {
  G.runId++;
  G.state = 'title';
  G.paused = false;
  clearEntities();
  spawnTitleSouls();
  worlds.show(0);
  UI.showTitle();
  UI.setHud(false);
  UI.hidePrompt('vac'); UI.hidePrompt('swing'); UI.hidePrompt('boss');
  setMusic('menu');
}

function setupStage(i, overtime) {
  clearEntities();
  worlds.show(i);
  const w = worlds.get(i);
  player.pos.set(0, 0, 8);
  player.vel.set(0, 0, 0);
  player.facing = Math.PI;
  player.hp = player.maxHp;
  player.dead = false;
  player.jarFill = 0;
  G.have = 0; G.backlog = 0; G.combo = 0; G.comboT = 0;
  G.spawnT = 1.6; G.ambientT = 6; G.coffeeT = 12; G.coreCharge = 0;
  G.phase = 'quota';
  G.stats.time = 0;
  G.otT = 0;
  UI.hidePrompt('vac'); UI.hidePrompt('swing'); UI.hidePrompt('boss');
  UI.setHud(true);
  UI.setScoreVisible(!!overtime);
  UI.setBoss(null);
  UI.setQuota(0, overtime ? 999 : STAGES[i].quota);
  UI.setBacklog(0, overtime ? 12 : STAGES[i].backlog);
  UI.setHp(player.hp, player.maxHp);
  UI.setCombo(0);
  UI.setQuotaVisible(!overtime);
  if (!overtime) {
    const meta = STAGE_META[i];
    UI.ticker('NOW SERVING #0007');
    G.tickerT = 8;
  }
}

async function stageFlow(i, skipIntro) {
  const id = ++G.runId;
  G.stage = i;
  const meta = STAGE_META[i];
  const cfg = STAGES[i];
  setupStage(i, false);
  UI.showOnly(null);
  G.state = 'card';
  setMusic(cfg.music);
  await UI.card({ stage: meta.stage, title: meta.title, sub: meta.sub, tip: meta.tip });
  if (id !== G.runId) return;
  if (!skipIntro) {
    const preKey = ['intro', 's2_in', 's3_in', 's4_in'][i];
    await dialogueState(SCENES[preKey]);
    if (id !== G.runId) return;
  }
  beginPlay();
}

function dialogueState(lines) {
  G.state = 'dialogue';
  input.vacHold = false;
  player.vacActive = false;
  return UI.dialogue(lines);
}

function beginPlay() {
  G.state = 'play';
  if (G.phase !== 'overtime') G.phase = 'quota';
  G.paused = false;
  if (G.stage === 0 && !G.tut.vac) {
    UI.prompt('vac', isTouch ? 'HOLD ✋ VAC — slurp up souls' : 'HOLD LEFT MOUSE — vacuum souls');
  }
}

async function quotaComplete() {
  const id = G.runId;
  G.phase = 'emptying';
  input.vacHold = false;
  player.vacActive = false;
  G.emptyRes = null;
  const done = new Promise(res => { G.emptyRes = res; });
  await done;
  if (id !== G.runId) return;
  await UI.banner('QUOTA MET', 'the jar gurgles approvingly');
  if (id !== G.runId) return;
  const key = ['s1_boss_in', 's2_boss_in', 's3_boss_in', null][G.stage];
  if (key && SCENES[key]) {
    await dialogueState(SCENES[key]);
    if (id !== G.runId) return;
  }
  beginBoss();
}

function beginBoss() {
  G.phase = 'boss';
  G.state = 'play';
  G.paused = false;
  G.bossHandled = false;
  const cfg = STAGES[G.stage];
  const w = worlds.get(G.stage);
  G.haz.forEach(h => scene.remove(h.group));
  G.haz = [];
  G.souls.forEach(s => { if (s.state !== 'dead') { s.state = 'dead'; scene.remove(s.group); s.dispose(); } });
  G.souls = [];
  const bx = cfg.bossPos[0], bz = cfg.bossPos[1];
  const boss = createBoss(cfg.boss, scene, bossCtx(), bx, bz);
  G.boss = boss;
  UI.setBoss({ name: boss.name, sub: boss.sub, hp: boss.hp, max: boss.maxHp });
  const label = G.stage === 3 ? 'FINAL BOSS' : 'MINI-BOSS';
  UI.banner(label, boss.name, 1600);
  audio.roar();
  setMusic('boss');
  if (G.stage === 0 && !G.tut.boss) UI.prompt('boss', 'TAP/SPACE — BONK THE MACHINE!');
  G.shake = Math.max(G.shake, 0.5);
}

function bossCtx() {
  const w = worlds.get(G.stage);
  return {
    player, particles, projectiles, ground, audio, ui: uiBridge, world: w,
    damagePlayer,
    spawnSoul: (kind, pos, opts) => {
      const s = new Soul(kind, pos, Object.assign({ num: String(1000 + Math.floor(Math.random() * 8999)) }, opts || {}), scene);
      G.souls.push(s);
      particles.spawn({ x: pos.x, y: 1, z: pos.z }, { n: 10, color: '#7ef0d0', speed: 3, up: 2, life: 0.6 });
      return s;
    },
    spawnSkeleton: (x, z) => {
      G.haz.push(new Skeleton(new THREE.Vector3(x, 0, z)));
      particles.spawn({ x, y: 1, z }, { n: 12, color: '#f0ead8', speed: 4, up: 3, life: 0.6 });
    },
    spawnTornado: (x, z) => {
      G.haz.push(new Tornado(new THREE.Vector3(x, 0, z)));
    },
    skeletonCount: () => G.haz.filter(h => h instanceof Skeleton && h.alive && h.state !== 'ko').length
  };
}

async function bossWon() {
  const id = G.runId;
  G.timeScale = 0.22;
  audio.fanfare();
  const b = G.boss;
  particles.spawn({ x: b.pos.x, y: 2, z: b.pos.z }, { n: 40, color: '#ffcf5c', speed: 8, up: 5, life: 1, grav: -4 });
  particles.spawn({ x: b.pos.x, y: 2, z: b.pos.z }, { n: 40, color: '#7ef0d0', speed: 9, up: 4, life: 1.2, grav: -3 });
  G.boss = null;
  UI.setBoss(null);
  await UI.banner('BOSS DEFEATED', ['a form has been filed in your honor', 'Gerald has filed a complaint about this banner', 'security incident #0002 closed', 'THE BACKLOG HAS BEEN LOGGED OFF'][G.stage], 1700);
  if (id !== G.runId) return;
  const outKey = ['s1_boss_out', 's2_boss_out', 's3_boss_out', null][G.stage];
  if (outKey && SCENES[outKey]) {
    await dialogueState(SCENES[outKey]);
    if (id !== G.runId) return;
  }
  if (G.stage < 3) {
    await UI.banner('SHIFT COMPLETE', 'please proceed to the next wing', 1400);
    if (id !== G.runId) return;
    stageFlow(G.stage + 1, false);
  } else {
    ending();
  }
}

async function ending() {
  const id = G.runId;
  lset('rt_cleared', '1');
  UI.setOvertimeVisible(true);
  setMusic('ending');
  G.state = 'dialogue';
  await dialogueState(SCENES.ending);
  if (id !== G.runId) return;
  const t = G.stats.time;
  const mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, '0');
  await UI.stats({
    overtime: true,
    lines: [
      ['Souls processed', G.stats.souls],
      ['Best combo', 'x' + G.stats.comboBest],
      ['Times bonked', G.stats.hits],
      ['Coffees rescued', G.stats.coffees],
      ['Gerald complaints filed', '3 (all denied)'],
      ['Shift length', `${mm}:${ss}`]
    ]
  });
  if (id !== G.runId) return;
  quitToTitle();
}

function startGame() {
  clearEntities();
  G.stats = { souls: 0, comboBest: 0, hits: 0, coffees: 0, time: 0 };
  G.tut = {};
  stageFlow(0, false);
}

function startOvertime() {
  clearEntities();
  G.stage = 0;
  setupStage(0, true);
  UI.showOnly(null);
  G.phase = 'overtime';
  G.state = 'dialogue';
  setMusic('boss');
  UI.banner('OVERTIME MODE', 'no quota. no exit. no mercy.', 1500).then(async () => {
    const id = G.runId;
    await dialogueState(SCENES.overtime);
    if (id !== G.runId) return;
    beginPlay();
  });
}

function retryBoss() {
  const id = ++G.runId;
  G.paused = false;
  player.hp = player.maxHp;
  player.dead = false;
  player.iframes = 1.2;
  G.backlog = 0;
  G.coreCharge = 0;
  UI.setBacklog(0, STAGES[G.stage].backlog);
  UI.setHp(player.hp, player.maxHp);
  G.souls.forEach(s => { scene.remove(s.group); s.dispose(); });
  G.souls = [];
  G.haz.forEach(h => scene.remove(h.group));
  G.haz = [];
  projectiles.clear();
  ground.clear();
  G.state = 'play';
  beginBoss();
}

async function gameOver(type) {
  const id = ++G.runId;
  G.state = 'over';
  input.vacHold = false;
  audio.music.stop();
  const line = OVER_LINES[type][Math.floor(Math.random() * OVER_LINES[type].length)];
  const sub = type === 'overtime' ? `SCORE: ${G.otScore}` : line;
  if (type === 'overtime') {
    const best = parseInt(ls('rt_otbest', '0'), 10) || 0;
    if (G.otScore > best) lset('rt_otbest', String(G.otScore));
  }
  player.dead = true;
  G.timeScale = 0.3;
  await UI.gameover({ title: type === 'backlog' ? 'THE BACKLOG OVERFLOWED' : type === 'overtime' ? 'OVERTIME ENDED' : 'TERMINATED', sub, mode: type === 'overtime' ? 'overtime' : (G.phase === 'boss' ? 'boss' : 'stage') });
}

function damagePlayer(n, src) {
  if (player.hurt(n)) {
    audio.hurt();
    UI.flashHurt();
    G.shake = Math.max(G.shake, 0.5);
    G.stats.hits++;
    UI.ftext({ x: player.pos.x, y: 2.2, z: player.pos.z }, n > 1 ? 'OW x' + n : 'OW', '#ff5c4d', 22);
    UI.setHp(player.hp, player.maxHp);
    particles.spawn({ x: player.pos.x, y: 1.2, z: player.pos.z }, { n: 10, color: '#ff5c4d', speed: 5, up: 2, life: 0.5 });
    if (player.hp <= 0 && G.state === 'play') gameOver(G.phase === 'overtime' ? 'overtime' : 'hp');
  }
}

function onVacuumed(soul) {
  soul.collect();
  audio.slurp(Math.min(8, G.combo));
  G.combo++;
  G.comboT = 2.6;
  G.stats.comboBest = Math.max(G.stats.comboBest, G.combo);
  UI.setCombo(G.combo);
  const pl = player.pos;
  particles.spawn({ x: pl.x, y: 1.4, z: pl.z }, { n: 12, color: '#7ef0d0', speed: 4, up: 2.5, life: 0.55, grav: -1 });
  particles.beam({ x: soul.pos.x, y: 1.2, z: soul.pos.z }, { x: pl.x, y: 1.4, z: pl.z }, 8, '#7ef0d0');
  if (soul.kind === 'food' && G.boss && !G.boss.dead) {
    G.coreCharge++;
    UI.ftext({ x: pl.x, y: 2.2, z: pl.z }, 'FOOD DENIED', '#ffcf5c', 16);
    G.otScore += 15;
    if (G.coreCharge >= 3) {
      G.coreCharge = 0;
      G.boss.exposeCore(5.5);
      G.shake = Math.max(G.shake, 0.4);
    }
  } else if (soul.kind === 'singer' && soul.noteWin > 0) {
    audio.perfect();
    UI.ftext({ x: pl.x, y: 2.4, z: pl.z }, 'PERFECT! +2', '#ff9fd0', 24);
    if (G.phase === 'quota') { G.have += 2; } else { G.stats.souls += 2; G.otScore += 30; }
    G.stats.souls += 1;
  } else {
    if (G.phase === 'quota') { G.have += 1; }
    G.stats.souls += 1;
    G.otScore += 10;
  }
  if (G.phase === 'overtime') {
    G.backlog = Math.max(0, G.backlog - 0.45);
    UI.setBacklog(Math.floor(G.backlog), 12);
  }
  if (G.tut.vac === false) {}
  if (!G.tut.vac) {
    G.tut.vac = true;
    UI.hidePrompt('vac');
    if (!G.tut.swing) UI.prompt('swing', isTouch ? 'TAP ✋ — swing your scythe at trouble' : 'PRESS SPACE — swing your scythe at trouble');
  }
  player.jarFill = G.phase === 'quota' ? Math.min(1, G.have / STAGES[G.stage].quota) : Math.min(1, G.stats.souls / 40);
  if (G.phase === 'quota') {
    UI.setQuota(G.have, STAGES[G.stage].quota);
    if (G.have >= STAGES[G.stage].quota) quotaComplete();
  }
}

function onSoulExpire(soul) {
  audio.rage();
  const w = worlds.get(G.stage);
  particles.spawn({ x: w.exit.x, y: 1.2, z: w.exit.z }, { n: 14, color: '#ff5c4d', speed: 4, up: 3, life: 0.7 });
  if (G.phase === 'boss') {
    UI.ftext({ x: w.exit.x, y: 2.4, z: w.exit.z }, 'it escaped?!', '#9d93b8', 14);
    return;
  }
  G.backlog += 1;
  UI.ftext({ x: w.exit.x, y: 2.4, z: w.exit.z }, 'THE BACKLOG GROWS', '#ff5c4d', 16);
  G.shake = Math.max(G.shake, 0.35);
  const max = G.phase === 'overtime' ? 12 : STAGES[G.stage].backlog;
  if (G.phase === 'quota') UI.setBacklog(G.backlog, max);
  else UI.setBacklog(Math.floor(G.backlog), max);
  if (G.backlog >= max && G.state === 'play') {
    gameOver(G.phase === 'overtime' ? 'overtime' : 'backlog');
  }
}

function onFoodExpire(soul) {
  if (G.boss && !G.boss.dead) {
    G.boss.hp = Math.min(G.boss.maxHp, G.boss.hp + 1);
    UI.setBoss({ name: G.boss.name, sub: G.boss.sub, hp: G.boss.hp, max: G.boss.maxHp });
    UI.ftext({ x: G.boss.pos.x, y: 3.4, z: G.boss.pos.z }, 'IT FEEDS +1', '#a86bd8', 18);
    audio.gulp();
    G.shake = Math.max(G.shake, 0.3);
  }
}

function onNote(soul) {
  audio.note();
  particles.spawn({ x: soul.pos.x, y: 2.2, z: soul.pos.z }, { n: 6, color: '#ff9fd0', speed: 1.5, up: 2.2, life: 0.8, grav: 0.5 });
}

function onPickup(p) {
  scene.remove(p.group);
  if (player.hp < player.maxHp) {
    player.heal();
    audio.heal();
    UI.setHp(player.hp, player.maxHp);
    UI.ftext({ x: player.pos.x, y: 2.2, z: player.pos.z }, 'CAFFEINATED', '#ffcf5c', 20);
    G.stats.coffees++;
  } else {
    audio.pop(2);
    UI.ftext({ x: player.pos.x, y: 2.2, z: player.pos.z }, 'already buzzing', '#9d93b8', 14);
  }
}

function spawnTick(dt) {
  const cfg = STAGES[G.stage];
  const overtime = G.phase === 'overtime';
  let interval, patienceF, patienceT, cap, kinds;
  if (overtime) {
    const t = G.otT;
    interval = Math.max(0.55, 2.1 - t * 0.018);
    patienceF = Math.max(15, 40 - t * 0.3);
    patienceT = patienceF;
    cap = Math.min(16, 10 + Math.floor(t / 18));
    kinds = ['docile', 'jogger', 'lawyer'];
    if (t > 25) kinds.push('bro');
    if (t > 50) kinds.push('singer');
  } else {
    if (G.phase !== 'quota') return;
    const prog = G.have / cfg.quota;
    interval = cfg.spawn[0] + (cfg.spawn[1] - cfg.spawn[0]) * prog;
    patienceF = cfg.patience[0] + (cfg.patience[1] - cfg.patience[0]) * prog;
    patienceT = patienceF;
    cap = cfg.cap;
    kinds = cfg.kinds;
  }
  G.spawnT -= dt;
  const active = G.souls.filter(s => s.state === 'live' || s.state === 'rage').length;
  if (G.spawnT <= 0 && active < cap) {
    G.spawnT = interval * (0.75 + Math.random() * 0.5);
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const w = worlds.get(G.stage);
    let pos;
    if (kind === 'singer') pos = { x: w.karaokePos.x + 0.5, z: w.karaokePos.z + 0.4 };
    else {
      pos = { x: w.spawn.x + (Math.random() - 0.5) * 3, z: w.spawn.z + Math.random() * 1.5 };
    }
    const soul = new Soul(kind, pos, { patience: patienceF * (0.85 + Math.random() * 0.3), num: String(1000 + Math.floor(Math.random() * 8999)) }, scene);
    G.souls.push(soul);
    particles.spawn({ x: pos.x, y: 1, z: pos.z }, { n: 8, color: '#7ef0d0', speed: 2.5, up: 1.5, life: 0.5 });
    if (Math.random() < 0.3) audio.ticket();
  }
  if (overtime) {
    G.otT += dt;
    const wantR = G.otT > 22 ? 1 : 0;
    const wantS = G.otT > 45 ? Math.min(3, 1 + Math.floor((G.otT - 45) / 40)) : 0;
    const wantT = G.otT > 75 ? 1 : 0;
    manageHazards(wantR, wantS, wantT, dt);
  } else {
    manageHazards(cfg.haz.roomba, cfg.haz.skeleton, cfg.haz.tornado, dt);
  }
}

function manageHazards(wantR, wantS, wantT, dt) {
  const w = worlds.get(G.stage);
  const count = t => G.haz.filter(h => h instanceof t && h.alive).length;
  if (count(Roomba) < wantR) {
    const r = new Roomba(new THREE.Vector3((Math.random() - 0.5) * 20, 0, (Math.random() - 0.5) * 14));
    G.haz.push(r);
    UI.toast('A ROOMBA HAS ENTERED THE FLOOR');
    audio.buzz();
  }
  if (count(Skeleton) < wantS) {
    const a = Math.random() * Math.PI * 2;
    const s = new Skeleton(new THREE.Vector3(Math.sin(a) * 14, 0, Math.cos(a) * 10));
    G.haz.push(s);
    UI.toast('SECURITY SKELETON CLOCKS IN');
    audio.note();
  }
  if (count(Tornado) < wantT) {
    const t = new Tornado(new THREE.Vector3((Math.random() - 0.5) * 24, 0, (Math.random() - 0.5) * 14));
    G.haz.push(t);
    UI.toast('UNFILED REGRETS DETECTED');
  }
}

function soulCtx(dt) {
  const w = worlds.get(G.stage);
  return {
    player, souls: G.souls, particles, world: w, time: G.time,
    vacuum: player.vacActive ? { active: true, x: player.pos.x, z: player.pos.z, angle: player.facing, half: 0.62, radius: 6.8 } : { active: false },
    damagePlayer, onExpire: onSoulExpire, onFoodExpire, onVacuumed, onNote,
    karaokePos: w.karaokePos, audio
  };
}

function applyVacuum(dt) {
  player.vacActive = input.vacHold && !player.dead && G.phase !== 'emptying' && G.state === 'play';
  const act = player.vacActive;
  if (act && !G.vacWasOn) { audio.buzz(); }
  G.vacWasOn = act;
  if (!act) {
    G.souls.forEach(s => { if (s.pullStr > 0) s.endPull(); });
    G.cursedCool = 0;
    return;
  }
  const cone = { x: player.pos.x, z: player.pos.z, angle: player.facing, half: 0.62, radius: 6.8 };
  let aimTarget = null;
  let bestD = 99;
  for (const s of G.souls) {
    if (s.state !== 'live' && s.state !== 'rage') continue;
    const d = Math.hypot(s.pos.x - cone.x, s.pos.z - cone.z);
    if (s.kind === 'cursed') {
      if (d < cone.radius && inCone(s.pos.x, s.pos.z, cone) && !player.iframes) {
        if (!s.cursedHit || G.time - s.cursedHit > 1.2) {
          s.cursedHit = G.time;
          damagePlayer(1, 'cursed');
          UI.ftext({ x: s.pos.x, y: 2.2, z: s.pos.z }, "IT'S CURSED. WHY.", '#ff5c4d', 16);
        }
      }
      continue;
    }
    if (s.spinT > 0) continue;
    const inC = d < 2.3 || inCone(s.pos.x, s.pos.z, cone);
    if (inC) {
      s.beginPull(1);
      if (d < bestD) { bestD = d; aimTarget = s.pos; }
      if (Math.random() < dt * 40) {
        particles.beam({ x: s.pos.x, y: 1.1, z: s.pos.z }, { x: player.pos.x, y: 1.3, z: player.pos.z }, 2, '#9ffbe3');
      }
    } else if (s.pullStr > 0) s.endPull();
  }
  return aimTarget;
}

function doSwing() {
  input.swingReq = false;
  if (!player.trySwing()) return;
  audio.whack();
  G.shake = Math.max(G.shake, 0.18);
  if (!G.tut.swing) { G.tut.swing = true; UI.hidePrompt('swing'); }
  const cone = player.swingCone;
  for (const s of G.souls) {
    if (s.state !== 'live' && s.state !== 'rage') continue;
    if (inCone(s.pos.x, s.pos.z, cone)) {
      if (s.kind === 'cursed') {
        s.banish();
        particles.spawn({ x: s.pos.x, y: 1.2, z: s.pos.z }, { n: 16, color: '#ff5c4d', speed: 5, up: 3, life: 0.6 });
        UI.ftext({ x: s.pos.x, y: 2, z: s.pos.z }, 'EXORCISED', '#ffcf5c', 18);
        audio.bonk();
        G.otScore += 20;
      } else {
        const dx = s.pos.x - player.pos.x, dz = s.pos.z - player.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        s.vel.x += dx / d * 6; s.vel.z += dz / d * 6;
        s.setFace('panic');
      }
    }
  }
  for (const h of G.haz) {
    if (!h.alive) continue;
    if (inCone(h.pos.x, h.pos.z, cone)) {
      if (h instanceof Skeleton) {
        const ko = h.takeHit();
        if (ko) {
          particles.spawn({ x: h.pos.x, y: 1, z: h.pos.z }, { n: 20, color: '#f0ead8', speed: 6, up: 4, life: 0.8 });
          UI.ftext({ x: h.pos.x, y: 2, z: h.pos.z }, 'BONKED', '#f6ecd9', 20);
          audio.whack();
          G.otScore += 25;
        } else audio.clang();
      } else if (h instanceof Roomba && h.stun <= 0) {
        h.stunHit();
        particles.spawn({ x: h.pos.x, y: 0.8, z: h.pos.z }, { n: 10, color: '#ffcf5c', speed: 4, up: 2, life: 0.5 });
        UI.ftext({ x: h.pos.x, y: 1.6, z: h.pos.z }, 'DISABLED', '#ffcf5c', 16);
        audio.clang();
      } else if (h instanceof Tornado) {
        h.alive = false;
        particles.spawn({ x: h.pos.x, y: 1, z: h.pos.z }, { n: 22, color: '#f6ecd9', speed: 6, up: 3, life: 0.7, grav: -1 });
        UI.ftext({ x: h.pos.x, y: 2, z: h.pos.z }, 'UNFILED', '#f6ecd9', 16);
        audio.whack();
      }
    }
  }
  const swatted = projectiles.checkSwing(cone);
  if (swatted > 0) {
    UI.ftext({ x: player.pos.x + Math.sin(player.facing) * 2, y: 1.6, z: player.pos.z + Math.cos(player.facing) * 2 }, 'SWAT x' + swatted, '#f6ecd9', 16);
    audio.bonk();
  }
  if (G.boss && !G.boss.dead && !G.boss.gone) {
    if (inCone(G.boss.pos.x, G.boss.pos.z, cone)) {
      const dealt = G.boss.takeHit(1, player.pos);
      if (dealt > 0) {
        UI.ftext({ x: G.boss.pos.x, y: 3.6, z: G.boss.pos.z }, 'BONK -' + dealt, '#ffcf5c', 22);
        G.shake = Math.max(G.shake, 0.4);
        UI.setBoss({ name: G.boss.name, sub: G.boss.sub, hp: G.boss.hp, max: G.boss.maxHp });
        if (!G.tut.bossHit) { G.tut.bossHit = true; UI.hidePrompt('boss'); }
      }
    }
  }
}

function playUpdate(dt) {
  if (G.paused) return;
  G.time += dt;
  G.stats.time += dt;
  readMoveInput();
  const aim = applyVacuum(dt);
  if (input.swingReq) doSwing();
  if (input.dashReq) {
    input.dashReq = false;
    if (player.tryDash(input.mx, input.mz)) {
      audio.dash();
      particles.spawn({ x: player.pos.x, y: 0.6, z: player.pos.z }, { n: 10, color: '#b9a2ff', speed: 2, up: 0.5, life: 0.4, grav: 0 });
    }
  }
  const pctx = { world: worlds.get(G.stage), time: G.time };
  player.update(dt, { mx: input.mx, mz: input.mz, aimAt: aim }, pctx);
  spawnTick(dt);
  const sctx = soulCtx(dt);
  for (let i = G.souls.length - 1; i >= 0; i--) {
    const s = G.souls[i];
    s.update(dt, sctx);
    if (s.state === 'dead') {
      scene.remove(s.group);
      s.dispose();
      G.souls.splice(i, 1);
    }
  }
  for (let i = G.haz.length - 1; i >= 0; i--) {
    const h = G.haz[i];
    h.update(dt, sctx);
    if (!h.alive) {
      scene.remove(h.group);
      G.haz.splice(i, 1);
    }
  }
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const p = G.pickups[i];
    p.update(dt, { player, onPickup });
    if (!p.alive) { G.pickups.splice(i, 1); }
  }
  projectiles.update(dt, { player, world: worlds.get(G.stage), damagePlayer });
  ground.update(dt);
  particles.update(dt);
  if (G.phase === 'emptying') {
    G.emptyT += dt;
    if (G.emptyT > 0.13) {
      G.emptyT = 0;
      const next = G.souls.find(s => s.state === 'live' || s.state === 'rage');
      if (next) {
        next.collect();
        audio.pop(G.emptyI++ % 8);
        particles.spawn({ x: next.pos.x, y: 1.2, z: next.pos.z }, { n: 8, color: '#7ef0d0', speed: 3, up: 2, life: 0.5 });
        G.stats.souls++;
        G.otScore += 10;
      } else {
        player.jarFill = 0;
        const r = G.emptyRes; G.emptyRes = null;
        if (r) r();
      }
    }
  }
  if (G.comboT > 0) {
    G.comboT -= dt;
    if (G.comboT <= 0) { G.combo = 0; UI.setCombo(0); }
  }
  G.ambientT -= dt;
  if (G.ambientT <= 0) {
    G.ambientT = 5 + Math.random() * 5;
    const live = G.souls.filter(s => s.state === 'live');
    if (live.length && Math.random() < 0.8) {
      const s = live[Math.floor(Math.random() * live.length)];
      UI.ftext({ x: s.pos.x, y: 2.3, z: s.pos.z }, AMBIENT[Math.floor(Math.random() * AMBIENT.length)], '#f6ecd9', 12);
    }
  }
  G.coffeeT -= dt;
  if (G.coffeeT <= 0) {
    G.coffeeT = 16;
    if (player.hp < player.maxHp && G.pickups.length === 0) {
      const w = worlds.get(G.stage);
      const p = new Pickup(new THREE.Vector3(w.vendingPos.x + 1.4, 0, w.vendingPos.z + 1), 'coffee');
      G.pickups.push(p);
      UI.toast('THE VENDING MACHINE COUGHED UP COFFEE');
    }
  }
  G.tickerT = (G.tickerT || 8) - dt;
  if (G.tickerT <= 0) {
    G.tickerT = 8;
    if (Math.random() < 0.35) UI.ticker(TICKER_FLAVOR[Math.floor(Math.random() * TICKER_FLAVOR.length)]);
    else UI.ticker('NOW SERVING #' + String((G.stats.souls * 57 + 13) % 9999).padStart(4, '0'));
  }
  if (G.phase === 'overtime') UI.setScore(G.otScore);
  if (G.boss && !G.boss.gone) {
    G.boss.update(dt, bossCtx());
    if (G.boss && !G.boss.dead) UI.setBoss({ name: G.boss.name, sub: G.boss.sub, hp: G.boss.hp, max: G.boss.maxHp });
    if (G.boss && G.boss.gone && !G.bossHandled) {
      G.bossHandled = true;
      bossWon();
    }
  }
  updateCamera(dt, true);
}

function idleUpdate(dt) {
  G.time += dt;
  worlds.get(G.stage).update(dt, G.time);
  particles.update(dt);
  ground.update(dt);
  player.update(dt, { mx: 0, mz: 0 }, { world: worlds.get(G.stage), time: G.time });
  updateCamera(dt, false);
}

function titleUpdate(dt) {
  G.time += dt;
  const w = worlds.get(0);
  w.update(dt, G.time);
  const ctx = titleCtx();
  ctx.time = G.time;
  titleSouls.forEach(s => s.update(dt, ctx));
  particles.update(dt);
  const a = G.time * 0.14;
  camera.position.set(Math.sin(a) * 15, 10.5 + Math.sin(G.time * 0.4) * 0.8, Math.cos(a) * 15);
  camera.lookAt(0, 1.6, 0);
  player.update(dt, { mx: 0, mz: 0 }, { world: w, time: G.time });
  player.facing += dt * 0.35;
  UI.update(dt);
}

function updateCamera(dt, play) {
  const w = worlds.get(G.stage);
  const portrait = camera.aspect < 0.8;
  const distMul = (portrait ? 1.3 : 1) * (G.boss ? 1.1 : 1);
  camTmp.set(player.pos.x + player.vel.x * 0.22, 17.2 * distMul, player.pos.z + 12.6 * distMul + player.vel.z * 0.12);
  camera.position.lerp(camTmp, Math.min(1, dt * 5));
  lookTmp.set(player.pos.x, 1.2, player.pos.z - 2.5);
  camera.lookAt(lookTmp);
  if (G.shake > 0) {
    G.shake = Math.max(0, G.shake - dt * 2.4);
    const s = G.shake * 0.5;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    camera.position.z += (Math.random() - 0.5) * s;
  }
  worlds.get(G.stage).update(dt, G.time);
  UI.update(dt);
}

function loop() {
  const rdt = Math.min(0.05, clock.getDelta());
  G.timeScale += (1 - G.timeScale) * Math.min(1, rdt * 2.4);
  const dt = rdt * G.timeScale;
  if (G.state === 'title') titleUpdate(rdt);
  else if (G.state === 'play') playUpdate(dt);
  else if (G.state === 'dialogue' || G.state === 'card' || G.state === 'over') idleUpdate(dt);
  else if (G.state === 'stats' || G.state === 'credits') idleUpdate(dt * 0.2);
  renderer.render(scene, camera);
}

init();
