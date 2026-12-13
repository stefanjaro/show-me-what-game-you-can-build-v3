/* =========================================================================
   COO-COO 2026 — main: boot, flow, loop
   ========================================================================= */
import * as THREE from 'three';
import { Input } from './input.js';
import { UI } from './ui.js';
import { audio } from './audio.js';
import { Shake, updateTweens, killTweens, clamp, loadSave, writeSave, $, pick } from './core.js';
import { TIPS, INTRO, CHAPTERS } from './story.js';
import { createTitle } from './title.js';
import * as ch1 from './chapters/ch1_rooftops.js';
import * as ch2 from './chapters/ch2_rally.js';
import * as ch3 from './chapters/ch3_debate.js';
import * as ch4 from './chapters/ch4_pursuit.js';
import * as ch5 from './chapters/ch5_boss.js';

const MODS = [ch1, ch2, ch3, ch4, ch5];

/* ------------------------------------------------------------ renderer -- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const isTouch = window.matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.6 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const shadows = !isTouch;
renderer.shadowMap.enabled = shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const input = new Input();
input.attach(canvas);

const ui = new UI();
const shake = new Shake();

const save = loadSave();

const stats = {
  crumbs: 0, kills: 0, caught: 0, falls: 0, bread: 0, cards: 0, deaths: 0,
  runStart: 0, chapters: 0
};

/* ------------------------------------------------------------- context -- */
const ctx = {
  THREE, input, ui, audio, stats, shadows,
  low: isTouch,
  camera: null, scene: null, particles: null,
  health: 5, maxHealth: 5,
  shake: a => shake.add(a),
  float: (pos, text, color, size) => { if (ctx.camera) ui.float(pos, ctx.camera, text, color, size); },
  damage(n) {
    if (n > 0) stats.hits = (stats.hits || 0) + 1;
    ctx.health = clamp(ctx.health - n, 0, ctx.maxHealth);
    ui.hearts(ctx.health, ctx.maxHealth);
    if (n > 0 && ctx.health <= 0) ctx.lose('damage');
    return ctx.health;
  },
  win() { settle({ type: 'win' }); },
  lose(reason) { settle({ type: 'lose', reason }); }
};

/* --------------------------------------------------------------- flow --- */
let mode = 'boot';                 // boot | title | chapter | ended
let chapter = null, chapterIndex = 0;
let gameplayActive = false, paused = false;
let resolver = null;
let title = null;
let touchShown = false;

function settle(result) {
  if (!resolver) return;
  const r = resolver; resolver = null;
  r(result);
}

async function boot() {
  let tip = 0;
  ui.setLoad(.1, TIPS[0]);
  const tipTimer = setInterval(() => { tip = (tip + 1) % TIPS.length; ui.setLoad(.6, TIPS[tip]); }, 1600);

  title = createTitle();
  ui.setLoad(.85, 'WARMING UP THE PIGEONS…');

  // menu
  buildTitleMenu();
  audio.playTrack('title');

  await new Promise(r => setTimeout(r, 420));
  clearInterval(tipTimer);
  ui.setLoad(1, 'READY.');
  await new Promise(r => setTimeout(r, 320));
  ui.hideLoading();

  mode = 'title';
  requestAnimationFrame(frame);
}

function buildTitleMenu() {
  const items = [];
  const hasSave = save.progress > 0;
  if (hasSave) {
    items.push({ label: `CONTINUE — CHAPTER ${save.progress + 1}`, cls: '', cb: () => startCampaign(save.progress) });
    items.push({ label: 'NEW CAMPAIGN', cls: 'ghost', cb: () => startCampaign(0) });
  } else {
    items.push({ label: 'START THE CAMPAIGN', cls: '', cb: () => startCampaign(0) });
  }
  items.push({ label: 'HOW TO BE A BIRD', cls: 'ghost', cb: () => { ui.hide('title'); ui.show('controls'); } });
  items.push({
    label: `SOUND: ${audio.muted ? 'OFF' : 'ON'}`, cls: 'ghost',
    cb: (b) => {
      audio.ensure();
      audio.setMuted(!audio.muted);
      b.textContent = `SOUND: ${audio.muted ? 'OFF' : 'ON'}`;
      if (!audio.muted) audio.playTrack('title');
      save.muted = audio.muted; writeSave(save);
    }
  });
  ui.buildMenu(items);
}

async function startCampaign(from) {
  audio.ensure();
  mode = 'chapter';
  stats.crumbs = stats.kills = stats.caught = stats.falls = 0;
  stats.bread = stats.cards = stats.deaths = 0;
  stats.hits = 0;
  stats.runStart = performance.now();
  stats.chapters = 0;

  ui.hideAllScreens();
  ui.showHud(true);
  document.body.classList.add('playing');

  let i = from;
  while (i < MODS.length) {
    const r = await runChapter(i);
    if (r === 'quit') { await toTitle(); return; }
    if (r === 'retry') continue;
    i++;
  }
  await showEnding();
}

async function runChapter(i) {
  disposeChapter();
  chapterIndex = i;
  const def = CHAPTERS[i];
  chapter = MODS[i].createChapter(ctx);
  ctx.maxHealth = chapter.health;
  ctx.health = chapter.health;
  ctx.camera = null; ctx.scene = null; ctx.particles = null;
  ui.hearts(ctx.health, ctx.maxHealth);
  ui.setObjective(''); ui.setScore('');
  ui.hideBoss();
  chapter.start();
  ctx.camera = chapter.camera();
  ctx.scene = chapter.scene();
  audio.playTrack(chapter.music);
  audio.duckMusic(.55, .3);
  ui.fade(false);

  await ui.banner(def.banner[0], def.banner[1], def.banner[2]);
  if (i === 0) await ui.dialog(INTRO);
  await ui.dialog(def.intro);

  input.enabled = true;
  input.btn1.held = input.btn2.held = false;
  gameplayActive = true;
  const result = await new Promise(res => { resolver = res; });
  gameplayActive = false;
  input.enabled = false;

  if (result.type === 'win') {
    stats.chapters++;
    save.progress = Math.min(MODS.length - 1, i + 1);
    writeSave(save);
    audio.sfx('win');
    await ui.dialog(def.outro);
    disposeChapter();
    ui.fade(true);
    await wait(420);
    return 'next';
  }

  if (result.type === 'quit') { disposeChapter(); return 'quit'; }
  if (result.type === 'restart') {
    disposeChapter();
    ui.fade(true); await wait(300);
    return 'retry';
  }

  /* failure */
  stats.deaths++;
  audio.sfx('lose');
  ui.flash('hit');
  const line = pick(def.death);
  await ui.dialog([
    { who: 'narrator', text: line, mood: 'sad' },
    { who: 'nuts', text: 'SHAKE IT OFF, BIRD! CAMPAIGNS ARE A MARATHON! A SHORT, EMBARRASSING, MOSTLY-STATUTORY MARATHON!' }
  ]);
  disposeChapter();
  ui.fade(true);
  await wait(360);
  return 'retry';
}

async function showEnding() {
  mode = 'ended';
  gameplayActive = false;
  ui.showHud(false);
  document.body.classList.remove('playing');
  audio.stopTrack();
  ui.fade(true);
  await wait(500);
  const secs = Math.round((performance.now() - stats.runStart) / 1000);
  ui.showStats(
    'CAMPAIGN COMPLETE',
    'Sir Coo has been elected Chairman of Beakworth with exactly one (1) vote. The opposition is in a mechanical chicken-sized hole.',
    [
      { v: '1', l: 'VOTES SECURED' },
      { v: stats.crumbs, l: 'BREADCRUMBS DONATED' },
      { v: stats.kills, l: 'HECKLERS DEMOLISHED' },
      { v: stats.bread, l: 'BREAD INHALED' },
      { v: stats.cards, l: 'CLASSIFIED NOTES' },
      { v: stats.caught, l: 'TIMES ESCORTED OUT' },
      { v: stats.falls, l: 'MEETINGS WITH CONCRETE' },
      { v: stats.deaths, l: 'CAMPAIGN RESETS' },
      { v: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, l: 'TIME IN OFFICE' }
    ]
  );
  ui.fade(false);
}

async function toTitle() {
  disposeChapter();
  mode = 'title';
  gameplayActive = false;
  paused = false;
  ui.showHud(false);
  ui.hideBoss();
  ui.hideAllScreens();
  document.body.classList.remove('playing');
  ui.el.hud.style.boxShadow = '';
  input.showTouch(false);
  audio.playTrack('title');
  buildTitleMenu();
  ui.show('title');
  ui.fade(false);
}

function disposeChapter() {
  if (chapter) {
    try { chapter.dispose(); } catch (e) { console.warn(e); }
    chapter = null;
  }
  killTweens();
  settle({ type: 'aborted' });
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

/* -------------------------------------------------------------- pause --- */
function togglePause() {
  if (mode !== 'chapter' && mode !== 'ended') return;
  if (!chapter || !gameplayActive) return;
  paused = !paused;
  if (paused) { ui.show('pause'); audio.sfx('ui'); }
  else { ui.hide('pause'); audio.sfx('ui'); }
}
input.onPause = togglePause;

$('#pause-resume').addEventListener('click', () => { audio.sfx('uiBig'); togglePause(); });
$('#pause-controls').addEventListener('click', () => { audio.sfx('ui'); ui.hide('pause'); ui.show('controls'); });
$('#pause-restart').addEventListener('click', () => {
  audio.sfx('uiBig');
  paused = false; ui.hide('pause');
  settle({ type: 'restart' });
});
$('#pause-quit').addEventListener('click', () => {
  audio.sfx('uiBig');
  paused = false; ui.hide('pause');
  settle({ type: 'quit' });
});
$('#ctrl-back').addEventListener('click', () => {
  audio.sfx('ui');
  ui.hide('controls');
  if (paused) ui.show('pause');
  else if (mode === 'title') ui.show('title');
});
$('#stats-again').addEventListener('click', () => {
  audio.sfx('uiBig');
  ui.hide('stats');
  save.progress = 0; writeSave(save);
  startCampaign(0);
});

/* ----------------------------------------------------- dialog advance --- */
window.addEventListener('pointerdown', e => {
  audio.ensure();
  if (ui.dialogOpen) { e.stopPropagation(); e.preventDefault(); ui.advanceDialog(); }
}, true);
window.addEventListener('keydown', e => {
  audio.ensure();
  if (ui.dialogOpen && ['Space', 'Enter', 'KeyE', 'KeyJ'].includes(e.code)) {
    e.preventDefault(); e.stopPropagation(); ui.advanceDialog();
  }
}, false);

/* --------------------------------------------------------------- loop --- */
let last = performance.now();
let booted = false;
let wasTalking = false;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, Math.max(.001, (now - last) / 1000));
  last = now;

  ui.update(dt);
  shake.update(dt);
  updateTweens(dt);

  // duck the music while characters are talking or the game is paused
  const quiet = ui.dialogOpen || ui.bannerOpen || paused;
  if (quiet !== wasTalking) {
    wasTalking = quiet;
    audio.duckMusic(quiet ? .22 : .55, .3);
  }

  if (mode === 'title' && title) {
    title.update(dt);
    renderScene(title.scene, title.camera);
  } else if (chapter) {
    const cam = chapter.camera();
    const scn = chapter.scene();
    if (gameplayActive && !paused && !ui.dialogOpen) chapter.update(dt);
    if (cam && scn) renderScene(scn, cam);
  }

  /* touch controls visibility */
  const wantTouch = !!(chapter && gameplayActive && !paused && !ui.dialogOpen && input.touchMode);
  if (wantTouch !== touchShown) { touchShown = wantTouch; input.showTouch(wantTouch); }

  input.endFrame();
}

function renderScene(scene, cam) {
  if (!scene || !cam) return;
  const s = shake.off;
  cam.position.x += s.x; cam.position.y += s.y; cam.position.z += s.z;
  cam.rotation.z += s.x * .012;
  renderer.render(scene, cam);
  cam.rotation.z -= s.x * .012;
  cam.position.x -= s.x; cam.position.y -= s.y; cam.position.z -= s.z;
}

/* ------------------------------------------------------------- resize --- */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.6 : 2));
  if (title) title.resize();
  if (chapter) {
    const cam = chapter.camera();
    if (cam) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (chapter.resize) chapter.resize();
  }
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 220));
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => setTimeout(onResize, 120));

/* --------------------------------------------------------------- boot --- */
if (save.muted) audio.setMuted(true);
boot();

/* debug hooks (harmless) */
window.__game = {
  ctx, stats, input, ui, audio, renderer,
  gotoChapter(n) { if (mode === 'title') startCampaign(clamp(n, 0, 4)); },
  winNow() { ctx.win(); },
  heal(n = 1) { ctx.damage(-n); },
  hurt(n = 1) { ctx.damage(n); }
};

const params = new URLSearchParams(location.search);
if (params.has('chapter')) {
  const n = clamp(parseInt(params.get('chapter'), 10) || 0, 0, 4);
  setTimeout(() => { if (mode === 'title') startCampaign(n); }, 900);
}
