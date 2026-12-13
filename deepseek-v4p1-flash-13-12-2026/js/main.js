import * as THREE from 'three';
import {
  updateTweens, Input, Particles, Motes, makeSky, addLights, makeIsland, makeCloud, makeTree,
  makeSign, glyphSprite, glowSprite, toon, rand, TAU, wait, Ease, clamp, disposeObject3D,
} from './core.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { createGary } from './player.js';
import { runChapter1 } from './ch1.js';
import { runChapter2 } from './ch2.js';
import { runChapter3 } from './ch3.js';
import { runChapter4 } from './ch4.js';
import { runEnding } from './ending.js';

const SAVE_KEY = 'pmifc-save-v1';

const PRELUDES = {
  1: {
    num: 'PATCH 1.0.2', title: 'WELCOME TO THE MEADOW',
    sub: 'Elderstone Online™: Realms of Destiny™ — a live service event',
    notes: [
      '+ Added: legs (provisional)',
      '+ Added: a quest that actually matters',
      '- Removed: the structural integrity of the sky',
      '! Known issue: the void has no collision',
    ],
  },
  2: {
    num: 'PATCH 2.0.0', title: 'COMBAT, PROBABLY',
    sub: 'Now with 40% more shooter, copied from an employee side project',
    notes: [
      '+ Added: auto-aim (for accessibility and cowardice)',
      '+ Added: combat music (dashboard remix)',
      '- Removed: several friends',
      '! Known issue: everything is a bullet now',
    ],
  },
  3: {
    num: 'PATCH 3.0.0', title: 'THE LORE VAULT',
    sub: 'Accessing "content we paid for and never shipped"',
    notes: [
      '+ Added: the truth (unlockable via mirrors)',
      '+ Added: one (1) skeleton with feelings',
      '- Removed: the boat (physics too expensive)',
      '! Known issue: the dog',
    ],
  },
  4: {
    num: 'PATCH 4.0.0', title: 'THE FINAL OFFER',
    sub: 'A boss fight with the concept of quarterly growth',
    notes: [
      '+ Added: throwing things at your problems',
      '+ Added: a very gold man',
      '- Removed: the fourth wall',
      '! Known issue: no known issues. Please rate us five stars.',
    ],
  },
};

const PROLOGUE_LINES = [
  'OMNICORP INTERACTIVE — LIVE OPERATIONS TERMINAL',
  '------------------------------------------------',
  'TITLE:   ELDERSTONE ONLINE: REALMS OF DESTINY',
  'STATUS:  SUNSETTING',
  'PLAYERS: 1 (unverified, possibly a bot)',
  '',
  'FINAL MAINTENANCE WINDOW: 30:00',
  '',
  'PATCH 9.9.9 — "CLOSURE & SYNERGY"',
  '  - Removed: servers (temporarily)',
  '  - Added: closure (permanently)',
  '  - Fixed: bug where community felt heard',
  '  - Known issue: everything',
  '',
  'To our valued adventurers: thank you for fourteen',
  'unforgettable years. Refund requests: /dev/null',
  '',
  'INITIATING SHUTDOWN IN 30:00...',
];

let renderer;
let activeWorld = null;
let input;
let paused = false;
let inGame = false;
let currentChapter = 1;
let lastTime = performance.now();
let elapsed = 0;
let state = null;

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.chapter) return null;
    return s;
  } catch { return null; }
}
function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      chapter: state.chapter,
      stats: state.stats,
      when: Date.now(),
    }));
  } catch {}
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}

/* ------------------------------------------------------------------ */
/* app object shared with chapters                                    */
/* ------------------------------------------------------------------ */
const app = {
  get input() { return input; },
  ui, audio,
  get stats() { return state.stats; },
  get chapter() { return state.chapter; },
  isMobile: matchMedia('(pointer: coarse)').matches || window.innerWidth < 760,
  paused: false,
  debug: {},
  setWorld(world) {
    activeWorld = world;
    const w = window.innerWidth, h = window.innerHeight;
    if (world.camera) {
      if (!world.camera.isOrthographicCamera) {
        world.camera.aspect = w / h;
        world.camera.updateProjectionMatrix();
      }
    }
    world.resize?.(w, h);
  },
  disposeWorld() {
    if (!activeWorld) return;
    try {
      activeWorld.dispose?.();
      disposeObject3D(activeWorld.scene);
    } catch (e) { console.warn('dispose failed', e); }
    activeWorld = null;
  },
  setPaused(v) {
    paused = v;
  },
};

/* ------------------------------------------------------------------ */
/* title diorama                                                      */
/* ------------------------------------------------------------------ */
function buildTitleWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#f5dcc0', 30, 90);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 240);
  makeSky(scene, { top: '#62aee0', bottom: '#ffd7a8', sun: '#fff0be', sunDir: [-.25, .28, -.93], exponent: .8 });
  addLights(scene, { sky: '#e6f2ff', ground: '#a07892', hemi: 1.0, sun: 2.1, sunPos: [12, 18, 14], shadowSize: 14, shadowMap: app.isMobile ? 1024 : 2048 });

  const island = makeIsland({ radius: 5.8, depth: 7.5, top: '#84cf6e', side: '#a97a4f', rock: '#6d5687', tufts: 22 });
  island.position.set(0, -1.8, 0);
  scene.add(island);
  const sideIsle = makeIsland({ radius: 1.9, depth: 3, top: '#79be66', side: '#a97a4f', rock: '#6d5687', tufts: 4 });
  sideIsle.position.set(8.2, 1.2, -5.5);
  scene.add(sideIsle);
  const sideIsle2 = makeIsland({ radius: 1.4, depth: 2.4, top: '#79be66', side: '#a97a4f', rock: '#6d5687', tufts: 2 });
  sideIsle2.position.set(-8.6, 3.0, -8);
  scene.add(sideIsle2);
  const sideTree = makeTree({});
  sideTree.position.set(8.2, 1.2, -5.5);
  sideTree.scale.setScalar(.9);
  scene.add(sideTree);

  const trees = [[-3.7, -1.2, 1.1], [3.9, -2.1, 1.2], [-2.7, 2.4, .8], [2.3, 3.4, .7], [4.6, 1.3, .9]];
  trees.forEach(([x, z, s]) => {
    const t = makeTree({});
    t.position.set(x, -1.8, z);
    t.scale.setScalar(s);
    scene.add(t);
  });
  const sign = makeSign(['ELDERSTONE ONLINE', 'NOW 95% OFF FOREVER'], { worldW: 2.6, worldH: 1.3 });
  sign.position.set(-4.6, .55, 2.2);
  sign.rotation.y = .5;
  scene.add(sign);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1.6, 5), toon('#8a5a3b'));
  signPost.position.set(-4.6, -.65, 2.2);
  scene.add(signPost);

  const gary = createGary();
  gary.root.position.set(.2, -1.8, .7);
  gary.root.rotation.y = .18;
  scene.add(gary.root);

  const sheep = new THREE.Group();
  const wool = toon('#fff8ec');
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(rand(.2, .3), 6, 5), wool);
    p.position.set(rand(-.4, .4), rand(.3, .7), rand(-.25, .25));
    sheep.add(p);
  }
  const face = new THREE.Mesh(new THREE.SphereGeometry(.2, 6, 5), toon('#3a3540'));
  face.position.set(.2, .55, .3);
  sheep.add(face);
  sheep.position.set(3.0, -1.8, 1.0);
  sheep.rotation.y = -.6;
  scene.add(sheep);

  const crystal = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.4, 0), new THREE.MeshStandardMaterial({ color: '#65e6ff', emissive: '#65e6ff', emissiveIntensity: .9, roughness: .2, metalness: .3, flatShading: true }));
  const cglow = glowSprite('#65e6ff', 1.1, .4);
  crystal.add(gem, cglow);
  crystal.position.set(-2.4, .7, 1.6);
  scene.add(crystal);

  const clouds = [];
  for (let i = 0; i < 8; i++) {
    const c = makeCloud({ scale: rand(.7, 1.5) });
    c.position.set(rand(-35, 35), rand(3, 13), rand(-36, -14));
    scene.add(c);
    clouds.push(c);
  }
  const particles = new Particles(scene, 400);
  const motes = new Motes(scene, 55, { x: 16, y: 12, yMin: -.5, z: 10 }, '#fff3c4', .22, 0.55);

  function resize(w, h) {
    const aspect = w / h;
    camera.aspect = aspect;
    const portrait = aspect < .85;
    camera.fov = portrait ? 52 : 45;
    camera.position.set(portrait ? 0 : .4, portrait ? 6.6 : 5.5, portrait ? 18.4 : 15.6);
    camera.lookAt(0, portrait ? .7 : .35, 0);
    camera.updateProjectionMatrix();
  }
  resize(window.innerWidth, window.innerHeight);

  let t = 0;
  function update(dt) {
    t += dt;
    particles.update(dt);
    motes.update(dt);
    gary.update(dt);
    gary.setIcon('!');
    gary.state.speed = 0;
    gary.root.position.y = -1.8 + Math.sin(t * 1.2) * .02;
    gary.head.rotation.z = Math.sin(t * .8) * .05 + .06;
    sheep.rotation.y = -.6 + Math.sin(t * .4) * .4;
    sheep.position.y = -1.8 + Math.sin(t * 1.6) * .02;
    crystal.rotation.y += dt * .8;
    crystal.position.y = .7 + Math.sin(t * 1.8) * .12;
    cglow.material.opacity = .3 + Math.sin(t * 3) * .1;
    clouds.forEach(c => { c.position.x += dt * .25; if (c.position.x > 40) c.position.x = -40; });
    if (Math.random() < dt * 2.5) {
      particles.spawn(-2.4 + rand(-.5, .5), .7 + rand(-.4, .6), 1.6 + rand(-.3, .3), pickColor(), { speed: .8, up: .5, life: 1.2, size: 4, gravity: -.4, spread: .5 });
    }
    if (paused) return;
    camera.position.x = (camera.aspect < .85 ? 0 : .4) + Math.sin(t * .25) * .25;
    camera.lookAt(0, camera.aspect < .85 ? .7 : .35, 0);
  }
  function pickColor() { return ['#65e6ff', '#ffd166', '#ff9ae0'][Math.floor(Math.random() * 3)]; }

  return { scene, camera, update, resize };
}

/* ------------------------------------------------------------------ */
/* flow                                                               */
/* ------------------------------------------------------------------ */
const CHAPTER_RUNNERS = [null, runChapter1, runChapter2, runChapter3, runChapter4];

async function prelude(n) {
  await ui.card(PRELUDES[n]);
}

async function runFrom(startChapter, fresh) {
  inGame = true;
  ui.hideTitle();
  if (fresh) {
    state = { chapter: startChapter, stats: { crystals: 0, waves: 0, puzzles: 0, throws: 0, deaths: 0, startedAt: Date.now() } };
  }
  currentChapter = startChapter;
  audio.init();
  audio.music(startChapter === 1 ? 'meadow' : 'battle');
  await ui.fade(true, true);

  for (let n = startChapter; n <= 4; n++) {
    state.chapter = n;
    currentChapter = n;
    saveProgress();
    await prelude(n);
    app.disposeWorld();
    ui.unfade();
    await CHAPTER_RUNNERS[n](app);
    ui.setTouchVisible(false);
    ui.setHint('');
    ui.setGlitch(false);
    ui.setBoss(false);
    await ui.fade(true);
    app.disposeWorld();
  }

  saveProgress();
  currentChapter = 5;
  state.chapter = 5;
  await runEnding(app);
  try { localStorage.setItem('pmifc-complete', '1'); } catch {}
  clearSave();
  inGame = false;
  await showTitleScreen();
}

async function showTitleScreen() {
  ui.hideHUD();
  ui.setTouchVisible(false);
  ui.setGlitch(false);
  ui.clearBanner();
  app.disposeWorld();
  app.setWorld(buildTitleWorld());
  audio.music('title');
  ui.showTitle(!!loadSave());
  const done = localStorage.getItem('pmifc-complete') === '1';
  const sticker = document.querySelector('.title-sticker');
  if (sticker) sticker.textContent = done ? 'YOU KEPT THE SERVER ON' : 'NOW WITH 100% MORE FEELINGS';
  ui.el.btnStart.innerHTML = done ? 'PLAY AGAIN <span>↻</span>' : 'START PATCHING <span>▶</span>';
  await ui.unfade();
}

async function startNew() {
  ui.hideTitle();
  audio.init();
  state = null;
  const lvl = 1;
  state = { chapter: lvl, stats: { crystals: 0, waves: 0, puzzles: 0, throws: 0, deaths: 0, startedAt: Date.now() } };
  await ui.fade(true, true);
  await ui.card({
    terminal: true,
    lines: PROLOGUE_LINES,
    nextText: 'CLICK / TAP TO COMPLY ▸',
  });
  await runFrom(1, true);
}

async function continueGame() {
  const s = loadSave();
  if (!s) { startNew(); return; }
  ui.hideTitle();
  audio.init();
  state = { chapter: clamp(s.chapter || 1, 1, 4), stats: s.stats || { crystals: 0, waves: 0, puzzles: 0, throws: 0, deaths: 0 } };
  if (state.chapter >= 5) { state.chapter = 4; state.stats = s.stats || state.stats; }
  await ui.fade(true, true);
  await runFrom(state.chapter, false);
}

/* ------------------------------------------------------------------ */
/* pause & bindings                                                   */
/* ------------------------------------------------------------------ */
function togglePause(force) {
  if (!inGame) return;
  const want = force === undefined ? !paused : force;
  if (want && ui.busy) return;
  paused = want;
  app.paused = want;
  ui.setPauseVisible(want);
  audio.duckMusic(want);
  if (want) ui.setTouchVisible(false);
  else if (!ui.busy) {
    const w = activeWorld;
    if (w && w.showTouch) w.showTouch();
    else ui.setTouchVisible(app.isMobile);
  }
}

function bindControls() {
  ui.el.btnStart.addEventListener('click', () => { audio.init(); audio.sfx('land'); startNew(); });
  ui.el.btnContinue.addEventListener('click', () => { audio.init(); audio.sfx('ui'); continueGame(); });
  const soundBtns = [document.getElementById('btn-title-sound'), document.getElementById('btn-pause-sound')];
  soundBtns.forEach(b => b?.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.init();
    audio.toggleMute();
    ui.updateSoundButtons();
    audio.sfx('ui');
  }));
  ui.el.muteBtn.addEventListener('click', () => {
    audio.init();
    audio.toggleMute();
    ui.updateSoundButtons();
  });
  ui.el.pauseBtn.addEventListener('click', () => { if (!ui.busy) togglePause(true); });
  document.getElementById('btn-resume').addEventListener('click', () => togglePause(false));
  document.getElementById('btn-restart').addEventListener('click', () => {
    if (state) saveProgress();
    sessionStorage.setItem('pmifc-restart', '1');
    location.href = location.pathname;
  });
  document.getElementById('btn-quit').addEventListener('click', () => {
    if (state) saveProgress();
    location.href = location.pathname;
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (paused) togglePause(false);
      else if (inGame && !ui.busy) togglePause(true);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && inGame && !paused && !ui.busy) togglePause(true);
  });
  // first interaction anywhere unlocks audio
  const unlock = () => {
    audio.init();
    if (!inGame) audio.music('title');
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  input.bindActionButtons(ui.el.btnA, ui.el.btnB);
}

/* ------------------------------------------------------------------ */
/* boot & loop                                                        */
/* ------------------------------------------------------------------ */
async function boot() {
  const canvas = document.getElementById('c');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.body.innerHTML = '<div style="color:#fff;font-family:sans-serif;padding:40px">This game needs WebGL. Even the void needs a browser.</div>';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, app.isMobile ? 1.75 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  input = new Input(canvas);
  try { await document.fonts.ready; } catch {}
  app.setWorld(buildTitleWorld());
  bindControls();
  ui.updateSoundButtons();
  ui.showTitle(!!loadSave());
  const done = localStorage.getItem('pmifc-complete') === '1';
  const sticker = document.querySelector('.title-sticker');
  if (sticker) sticker.textContent = done ? 'YOU KEPT THE SERVER ON' : 'NOW WITH 100% MORE FEELINGS';
  ui.el.btnStart.innerHTML = done ? 'PLAY AGAIN <span>↻</span>' : 'START PATCHING <span>▶</span>';
  document.body.classList.toggle('touch-mode', input.isTouch);

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    const asp = window.innerWidth / window.innerHeight;
    if (activeWorld?.camera && !activeWorld.camera.isOrthographicCamera) {
      activeWorld.camera.aspect = asp;
      activeWorld.camera.updateProjectionMatrix();
    }
    activeWorld?.resize?.(window.innerWidth, window.innerHeight);
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const speed = window.__gameTimeScale || 1;
    const dt = Math.min(.04, (now - lastTime) / 1000) * speed;
    lastTime = now;
    if (!paused) {
      elapsed += dt;
      updateTweens(dt);
      activeWorld?.update?.(dt, elapsed);
    }
    if (activeWorld) renderer.render(activeWorld.scene, activeWorld.camera);
    input.endFrame();
  }
  requestAnimationFrame(frame);

  /* debug hooks used by automated QA (and curious ghosts) */
  window.__game = {
    get app() { return app; },
    get state() { return state; },
    get inGame() { return inGame; },
    get paused() { return paused; },
    ui, audio,
    async jumpTo(n) {
      inGame = false;
      paused = false;
      app.paused = false;
      ui.showPause(false);
      ui.hideTitle();
      app.disposeWorld();
      state = { chapter: n, stats: { crystals: 0, waves: 0, puzzles: 0, throws: 0, deaths: 0, startedAt: Date.now() } };
      await runFrom(n, false);
    },
    restartCurrent() {
      if (!state) return;
      togglePause(false);
      state.chapter = currentChapter;
      saveProgress();
      sessionStorage.setItem('pmifc-restart', '1');
      location.href = location.pathname;
    },
    fastForward(v = true) { ui.fastForward = v; },
    timeScale(v = 1) { window.__gameTimeScale = v; },
    showTitle() { inGame = false; showTitleScreen(); },
  };
}

/* handle a restart reload: land on title with a friendly note */
if (sessionStorage.getItem('pmifc-restart') === '1') {
  sessionStorage.removeItem('pmifc-restart');
  window.addEventListener('load', () => {
    setTimeout(() => ui.toast('Patch restarted. The server barely noticed.', 2600), 800);
  });
}

boot().catch(err => {
  console.error(err);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#241b3a;color:#fff6e9;font-family:monospace;padding:30px;text-align:center;z-index:999';
  el.textContent = 'The game crashed. This is ironic and embarrassing. Check the console.';
  document.body.appendChild(el);
});
