import * as THREE from 'three';
import { Engine } from './engine.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { UI } from './ui.js';
import { STORY } from './story.js';
import { Ch1 } from './ch1.js';
import { Ch2 } from './ch2.js';
import { Ch3 } from './ch3.js';
import { Ch4, EndingScene } from './ch4.js';
import { makeBlock } from './models.js';
import { rand, clamp } from './util.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SAVE_KEY = 'maistory.save.v1';

const CHAPTERS = [
  { id: 1, cls: Ch1, kicker: 'CHAPTER ONE', title: 'THE TUTORIAL MEADOW', sub: 'Collect five MacGuffins. They do nothing. That is why they matter.' },
  { id: 2, cls: Ch2, kicker: 'GENRE SHIFT', title: 'THE ARENA', sub: 'Same shape. Different hat. Five waves and a dinner plate.' },
  { id: 3, cls: Ch3, kicker: 'GENRE SHIFT', title: 'THE MAINSTORY THEME', sub: 'One song. Four minutes. The lyrics are escalating. They always escalate.' },
  { id: 4, cls: Ch4, kicker: 'GENRE SHIFT', title: 'THE EDIT', sub: 'You are the level now. Build a bridge. Trap your own golden self.' },
];

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return { chapter: s.chapter || 1, flags: s.flags || {}, stats: s.stats || {}, endings: s.endings || {}, time: s.time || 0 };
    }
  } catch (e) { }
  return { chapter: 1, flags: {}, stats: {}, endings: {}, time: 0 };
}
function persist(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { } }

class Game {
  constructor() {
    this.save = loadSave();
    this.canvas = $('gl');
    this.engine = new Engine(this.canvas);
    this.input = new Input(this.canvas);
    this.audio = new AudioEngine();
    this.ui = new UI(this);
    this.ctx = { game: this, engine: this.engine, input: this.input, ui: this.ui, audio: this.audio, save: this.save };
    this.chapter = null;
    this.chapterIndex = 0;
    this.endingScene = null;
    this.paused = false;
    this.started = false;
    this.elapsed = 0;
    this.last = performance.now();
    this.transitioning = false;
    this.engine.setLook('aces', 1.2);
    this.titleScene = this.buildTitleScene();
    this.engine.setScene(this.titleScene.scene, this.titleScene.camera);
    this.bindUI();
  }

  /* ------------------------------ title ------------------------------ */
  buildTitleScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05040c);
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0x5544aa, 0x0a0a18, 0.7));
    const l1 = new THREE.PointLight(0x3ef2ff, 26, 46); l1.position.set(6, 6, 8); scene.add(l1);
    const l2 = new THREE.PointLight(0xff4fd8, 22, 46); l2.position.set(-7, 3, -5); scene.add(l2);
    const l3 = new THREE.PointLight(0xffc23d, 16, 30); l3.position.set(0, -1.5, 0); scene.add(l3);
    scene.add(new THREE.AmbientLight(0x4a3f7a, 0.9));
    const cube = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.45, 0),
      new THREE.MeshStandardMaterial({ color: 0xffc23d, emissive: 0xff7a00, emissiveIntensity: 0.35, metalness: 0.8, roughness: 0.25, flatShading: true })
    );
    cube.position.y = -3.2;
    scene.add(cube);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.05, 8, 60),
      new THREE.MeshBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.6 })
    );
    ring.rotation.x = Math.PI / 2.4;
    ring.position.y = -3.2;
    scene.add(ring);
    const grid = new THREE.GridHelper(80, 40, 0x2a2a4a, 0x181826);
    grid.position.y = -4;
    scene.add(grid);
    const pts = new THREE.BufferGeometry();
    const arr = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) { arr[i * 3] = rand(60, -60); arr[i * 3 + 1] = rand(40, -10); arr[i * 3 + 2] = rand(60, -60); }
    pts.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    scene.add(new THREE.Points(pts, new THREE.PointsMaterial({ color: 0xffffff, size: 0.2, transparent: true, opacity: 0.6 })));
    return { scene, camera, cube, ring };
  }

  updateTitleScene(dt, t) {
    const s = this.titleScene;
    s.cube.rotation.y += dt * 0.4;
    s.cube.rotation.x += dt * 0.22;
    s.cube.position.y = -3.2 + Math.sin(t * 0.8) * 0.35;
    s.ring.rotation.z += dt * 0.3;
    s.camera.position.set(Math.sin(t * 0.18) * 9, 2.4, Math.cos(t * 0.18) * 9);
    s.camera.lookAt(0, -0.6, 0);
  }

  /* ------------------------------- UI ------------------------------- */
  bindUI() {
    const unlock = () => { this.audio.unlock(); this.refreshTitle(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    $('btnNew').addEventListener('click', () => { this.audio.sfx('confirm'); this.newGame(); });
    $('btnContinue').addEventListener('click', () => { this.audio.sfx('confirm'); this.startChapter(this.save.chapter); });
    $('btnHow').addEventListener('click', () => { this.audio.sfx('ui'); $('how').classList.remove('hidden'); });
    $('btnHowClose').addEventListener('click', () => { this.audio.sfx('back'); $('how').classList.add('hidden'); });
    $('btnEndings').addEventListener('click', () => { this.audio.sfx('ui'); this.ui.showEndings(this.save.endings); });
    $('btnEndingsClose').addEventListener('click', () => { this.audio.sfx('back'); $('endings').classList.add('hidden'); });
    $('btnResume').addEventListener('click', () => { this.audio.sfx('ui'); this.setPaused(false); });
    $('btnRetry').addEventListener('click', () => { this.audio.sfx('ui'); this.setPaused(false); this.retryChapter(); });
    $('btnMute').addEventListener('click', () => { const m = this.audio.toggleMute(); $('btnMute').textContent = 'SOUND: ' + (m ? 'OFF' : 'ON'); });
    $('btnQuit').addEventListener('click', () => { this.audio.sfx('back'); this.setPaused(false); this.toTitle(); });
    $('btnEndCredits').addEventListener('click', () => { this.audio.sfx('ui'); $('credits').classList.remove('hidden'); });
    $('btnCreditsBack').addEventListener('click', () => { this.audio.sfx('back'); $('credits').classList.add('hidden'); });
    $('btnEndTitle').addEventListener('click', () => { this.audio.sfx('back'); $('ending').classList.add('hidden'); this.toTitle(); });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (!$('title').classList.contains('hidden')) return;
        if (!$('how').classList.contains('hidden')) { $('how').classList.add('hidden'); return; }
        if (!$('credits').classList.contains('hidden')) { $('credits').classList.add('hidden'); return; }
        if (!$('choice').classList.contains('hidden')) return;
        if (!$('endings').classList.contains('hidden')) { $('endings').classList.add('hidden'); return; }
        if (this.chapter) this.setPaused(!this.paused);
      }
      if (e.code === 'KeyR' && this.chapter && !this.paused && this.ui.active === false) {
        this.retryChapter();
      }
    });
  }

  refreshTitle() {
    const has = this.save.chapter > 1 || Object.keys(this.save.endings).length > 0;
    $('btnContinue').classList.toggle('hidden', !has);
    $('contHint').textContent = has ? 'CH.' + this.save.chapter : '';
    const n = Object.keys(this.save.endings).length;
    $('endCount').textContent = `${n}/4`;
    $('btnEndings').disabled = false;
  }

  /* ----------------------------- flow ----------------------------- */
  async newGame() {
    this.save = { chapter: 1, flags: {}, stats: {}, endings: {}, time: 0 };
    persist(this.save);
    this.ctx.save = this.save;
    this.startChapter(1);
  }

  async startChapter(n) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.audio.unlock();
    $('title').classList.add('hidden');
    $('how').classList.add('hidden');
    $('ending').classList.add('hidden');
    $('choice').classList.add('hidden');
    $('credits').classList.add('hidden');
    this.endingScene = null;

    if (this.chapter) { this.chapter.exit?.(); this.chapter = null; }
    await wait(120);
    const def = CHAPTERS[n - 1];
    await this.ui.transition(def.kicker, def.title, def.sub, 2500);
    this.chapterIndex = n;
    const ch = new def.cls(this.ctx);
    this.chapter = ch;
    this.engine.setScene(ch.scene, ch.camera);
    this.save.chapter = n;
    persist(this.save);
    this.transitioning = false;
    await ch.enter();
  }

  async completeChapter(n) {
    if (this.transitioning) return;
    this.transitioning = true;
    await wait(600);
    this.transitioning = false;
    await this.startChapter(n + 1);
  }

  retryChapter() {
    if (!this.chapter) return;
    const n = this.chapterIndex;
    this.transitioning = true;
    if (this.chapter) { this.chapter.exit?.(); this.chapter = null; }
    this.ui.setCombo(0);
    this.ui.hideBoss();
    wait(150).then(async () => {
      await this.ui.transition('RETRY', 'RENDERING AGAIN', 'The committee allows one (1) re-render.', 1600);
      const def = CHAPTERS[n - 1];
      const ch = new def.cls(this.ctx);
      this.chapter = ch;
      this.engine.setScene(ch.scene, ch.camera);
      this.transitioning = false;
      await ch.enter();
    });
  }

  async chooseEnding(key) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.save.endings[key] = true;
    persist(this.save);
    if (this.chapter) { this.chapter.exit?.(); this.chapter = null; }
    // clear any lingering dialogue / hud
    this.ui.queue = [];
    this.ui.active = false;
    this.ui.dlg.classList.add('hidden');
    this.ui.showHud(false);
    this.ui.showLyrics(false);
    this.ui.showPads(false);
    this.ui.hideBoss();
    const es = new EndingScene(this.ctx, key);
    es.build();
    this.endingScene = es;
    this.engine.setScene(es.scene, es.camera);
    this.ui.setCombo(0);
    this.audio.playMusic(key === 'free' ? 'ending' : key === 'villain' ? 'boss' : 'ending');
    await wait(5200);
    const st = this.save.stats;
    this.ui.showEnding(STORY.endings[key], [
      { k: 'MACGUFFINS', v: `${st.macGuffins || 0}/5` },
      { k: 'ENEMIES DELETED', v: st.kills || 0 },
      { k: 'NOTES HIT', v: `${st.notesHit || 0}` },
      { k: 'RHYTHM GRADE', v: st.rhythmGrade || '-' },
      { k: 'BLOCKS PLACED', v: st.blocksPlaced || 0 },
      { k: 'TIME IN BUILD', v: Math.round(this.save.time || 0) + 's' },
    ]);
    this.transitioning = false;
  }

  toTitle() {
    if (this.chapter) { this.chapter.exit?.(); this.chapter = null; }
    this.engine.setLook('aces', 1.2);
    this.endingScene = null;
    this.engine.setScene(this.titleScene.scene, this.titleScene.camera);
    this.audio.stopMusic();
    this.ui.showHud(false);
    this.ui.showLyrics(false);
    $('ending').classList.add('hidden');
    $('choice').classList.add('hidden');
    $('credits').classList.add('hidden');
    $('title').classList.remove('hidden');
    this.refreshTitle();
    this.started = false;
  }

  setPaused(p) {
    this.paused = p;
    $('pause').classList.toggle('hidden', !p);
    if (p) this.audio.sfx('ui'); else this.audio.sfx('back');
    if (p) this.input.releaseAll();
  }

  /* ----------------------------- loop ----------------------------- */
  start() {
    this.started = true;
    const loop = (now) => {
      requestAnimationFrame(loop);
      let dt = (now - this.last) / 1000;
      this.last = now;
      dt = Math.min(dt, 0.1);
      if (this.paused) dt = 0;

      this.input.update();
      this.input.enabled = !this.ui.active;
      this.ui.handleInput(this.input);

      if (!this.paused) {
        this.elapsed += dt;
        this.save.time = (this.save.time || 0) + dt;
        if (this.endingScene) {
          this.endingScene.update(dt, this.elapsed);
        } else if (this.chapter) {
          this.chapter.update(dt, this.elapsed);
        } else {
          this.updateTitleScene(dt, this.elapsed);
        }
      }

      this.ui.update(dt);
      this.engine.render(dt);
      this.input.endFrame();
    };
    requestAnimationFrame(loop);
  }
}

/* ------------------------------------------------------------------ */
/*  BOOT                                                               */
/* ------------------------------------------------------------------ */
async function boot() {
  const fill = $('loadFill');
  const text = $('loadText');
  const steps = ['COMPILING BUILD 4411', 'FORGETTING THE WITNESSES', 'POLISHING THE MACGUFFINS', 'READING THE LORE', 'APPROVING THE FINAL BUILD'];
  for (let i = 0; i < steps.length; i++) {
    text.textContent = steps[i] + '…';
    fill.style.width = ((i + 1) / steps.length) * 100 + '%';
    await wait(190 + Math.random() * 140);
  }
  const game = new Game();
  window.__game = game;
  $('loader').classList.add('hidden');
  game.refreshTitle();
  game.start();
  text.textContent = 'READY';
}

boot();
