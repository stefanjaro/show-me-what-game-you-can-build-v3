// main.js — boot, input, title, run orchestration (intro → floors → elevator → perks → ending).
import { audio } from './audio.js';
import { UI } from './ui.js';
import { World } from './world.js';
import { Game } from './game.js';
import { FLOORS, ELEVATOR, INTRO_SLIDES, ENDING_SLIDES, PERKS, GAMEOVER_JOKES, DIFFS } from './story.js';
import { shuffle, pick } from './common.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');

try {
  // ---------- boot ----------
  const ui = new UI();
  let world;
  try {
    world = new World($('app'));
  } catch (e) {
    $('boot').innerHTML = '<div class="skull">💀</div><p>WebGL failed to summon. Try another browser.</p>';
    throw e;
  }
  const game = new Game(world, ui);
  ui.setCamera(world.cam);
  game.input.touch = ui.touch;
  game.input.isTouch = ui.isTouch;

  // input wiring
  const keys = {};
  addEventListener('keydown', e => {
    if (e.repeat) return;
    keys[e.code] = true;
    game.input.keys = keys;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (game.state === 'play') game.input.dashQueued = true;
      e.preventDefault();
    }
    if (e.code === 'KeyF' && game.state === 'play') game.input.throwQueued = true;
    if (e.code === 'Escape') togglePause();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  let mouseHeld = false;
  addEventListener('pointerdown', () => {
    audio.init();
    if (!audio._startedTitle) { audio._startedTitle = true; if (world.mode === 'title') audio.play('title'); }
  }, { passive: true });
  addEventListener('mousemove', e => {
    game.input.mouse.has = true;
    game.input.mouse.x = (e.clientX / innerWidth) * 2 - 1;
    game.input.mouse.y = -(e.clientY / innerHeight) * 2 + 1;
  });
  addEventListener('mousedown', e => {
    if (e.button === 0) mouseHeld = true;
    if (e.button === 2 && game.state === 'play') game.input.throwQueued = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouseHeld = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  // tap right side of screen also swings (desktop fallback niceness)
  setInterval(() => { game.input.atkHeld = mouseHeld || ui.touch.atkHeld; }, 30);

  // ---------- save ----------
  const SAVE_KEY = 'lichplease_save_v1';
  const loadSave = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (_) { return null; } };
  const writeSave = s => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (_) { } };
  const clearSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch (_) { } };

  // ---------- pause ----------
  let pausedFrom = null;
  function togglePause() {
    if ($('screen-pause').classList.contains('show')) { resumeGame(); return; }
    if (game.state !== 'play') return;
    pausedFrom = game.state;
    game.state = 'cutscene';
    ui.show('screen-pause');
    audio.stop();
  }
  function resumeGame() {
    ui.hide('screen-pause');
    game.state = 'play';
  }
  $('btn-pause').addEventListener('pointerdown', togglePause);
  $('btn-resume').addEventListener('pointerdown', resumeGame);
  $('btn-restart').addEventListener('pointerdown', () => {
    ui.hide('screen-pause');
    game.abortFloor('restart');
  });
  $('btn-quit').addEventListener('pointerdown', () => {
    ui.hide('screen-pause');
    game.abortFloor('quit');
  });
  const setMuteLabel = () => {
    $('btn-sound').textContent = 'SOUND: ' + (audio.muted ? 'OFF' : 'ON');
    $('btn-mute').textContent = audio.muted ? '✕' : '♪';
    $('btn-mute-title').textContent = audio.muted ? '✕' : '♪';
  };
  $('btn-mute').addEventListener('pointerdown', () => { audio.setMuted(!audio.muted); setMuteLabel(); });
  $('btn-mute-title').addEventListener('pointerdown', () => { audio.setMuted(!audio.muted); setMuteLabel(); });
  $('btn-sound').addEventListener('pointerdown', () => { audio.setMuted(!audio.muted); setMuteLabel(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play') togglePause(); });

  // ---------- title ----------
  let mode = 'title'; // title | run
  world.mode = 'title';
  let introCam = false;
  let selectedDiff = 'normal';
  document.querySelectorAll('.diff-btn').forEach(b => {
    b.addEventListener('pointerdown', () => {
      document.querySelectorAll('.diff-btn').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel');
      selectedDiff = b.dataset.diff;
      audio.sfx('select');
    });
  });
  const save = loadSave();
  if (save && save.floor > 0 && save.floor < FLOORS.length) $('btn-continue').style.display = '';
  $('btn-how').addEventListener('pointerdown', () => { audio.sfx('select'); ui.show('screen-how'); });
  $('btn-how-back').addEventListener('pointerdown', () => ui.hide('screen-how'));
  $('btn-new').addEventListener('pointerdown', () => { audio.sfx('select'); startRun(false); });
  $('btn-continue').addEventListener('pointerdown', () => { audio.sfx('select'); startRun(true); });

  function toTitle() {
    mode = 'title'; world.mode = 'title'; introCam = false;
    game.resetToTitle();
    ui.hud(false); ui.showTouch(false);
    ui.hideAllScreens();
    ui.show('screen-title');
    $('btn-continue').style.display = (loadSave()?.floor > 0 && loadSave().floor < FLOORS.length) ? '' : 'none';
    audio.stop();
    audio.play('title');
  }

  // ---------- run ----------
  async function startRun(useSave) {
    ui.hideAllScreens();
    mode = 'run';
    let startFloor = 0;
    if (useSave) {
      const s = loadSave();
      if (s) { game.perkIds = s.perkIds || []; game.forms = s.forms || 0; selectedDiff = s.diff || 'normal'; game.diffKey = selectedDiff; startFloor = Math.min(s.floor, FLOORS.length - 1); }
    } else {
      game.perkIds = []; game.forms = 0;
      game.diffKey = selectedDiff;
      clearSave();
      // intro cutscene over the castle
      introCam = true;
      await ui.endSlides(INTRO_SLIDES);
      introCam = false;
    }
    await runFloors(startFloor);
  }

  async function runFloors(startFloor) {
    let i = startFloor;
    while (i < FLOORS.length && mode === 'run') {
      // elevator scene
      if (ELEVATOR[i] && ELEVATOR[i].length) {
        audio.sfx('dingDing');
        await ui.dialogue(ELEVATOR[i]);
      }
      // run the floor (with retry loop)
      let res = await game.runFloor(i);
      while (res.died && mode === 'run') {
        if (res.aborted === 'quit') { toTitle(); return; }
        if (res.aborted === 'restart') { res = await game.runFloor(i); continue; }
        const act = await ui.gameOver(pick(GAMEOVER_JOKES));
        if (act === 'quit') { toTitle(); return; }
        res = await game.runFloor(i);
      }
      if (mode !== 'run') return;
      // save progress
      writeSave({ floor: Math.min(i + 1, FLOORS.length - 1), perkIds: game.perkIds, forms: game.forms, diff: selectedDiff });
      i++;
      // perk enrollment between floors
      if (i < FLOORS.length) {
        audio.sfx('ding');
        const perk = await ui.perkSelect(shuffle(PERKS).slice(0, 3));
        game.perkIds.push(perk.id);
      }
    }
    if (mode !== 'run') return;
    await finale();
  }

  async function finale() {
    clearSave();
    mode = 'title'; world.mode = 'title'; introCam = true;
    game.resetToTitle();
    audio.play('ending');
    await ui.endSlides(ENDING_SLIDES);
    audio.sfx('fanfare');
    introCam = false;
    await ui.credits();
    toTitle();
  }

  // debug jumps
  if (DEBUG) {
    const f = parseInt(params.get('floor') || '0', 10);
    const d = params.get('diff') || 'normal';
    if (params.has('floor')) {
      selectedDiff = d; game.diffKey = d; game.forms = f;
      mode = 'run';
      ui.hideAllScreens();
      runFloors(f);
    }
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (mode === 'title') {
      world.updateTitle(dt, introCam);
    } else {
      world.update(dt);
      if (game.player) {
        world.follow(game.player.x, game.player.z, dt);
        game.update(dt);
        game.bossFX(dt);
      }
    }
    ui.updateFX();
    world.render();
  }
  requestAnimationFrame(frame);
  // hide boot once first frame is in
  requestAnimationFrame(() => requestAnimationFrame(() => $('boot').classList.add('done')));

} catch (err) {
  console.error(err);
  const b = document.getElementById('boot');
  if (b) { b.innerHTML = '<div class="skull">💀</div><p>The Doomspire collapsed: ' + (err && err.message ? err.message : 'unknown curse') + '</p>'; }
}
