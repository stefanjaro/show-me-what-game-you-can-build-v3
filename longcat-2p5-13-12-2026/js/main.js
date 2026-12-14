// main.js — bootstrap, game state, chapter router
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, Input, $, cloudMesh, starField, glowSprite, box } from './engine.js';
import { UI } from './ui.js';
import * as STORY from './story.js';
import { create as createPrologue } from './ch0_prologue.js';
import { create as createCh1 } from './ch1_triage.js';
import { create as createCh2 } from './ch2_sun.js';
import { create as createCh3 } from './ch3_audit.js';
import { create as createCh4 } from './ch4_union.js';
import { create as createCh5 } from './ch5_raid.js';
import { create as createCh6 } from './ch6_finale.js';

const SAVE_KEY = 'heaveninc_save_v1';

export const Game = {
  chapterIndex: 0,
  chaos: 0,
  miracles: 0,
  deal: 0,
  findings: 0,
  flags: {},
  chapter: null,
  chapterCtors: [createPrologue, createCh1, createCh2, createCh3, createCh4, createCh5, createCh6],
  cardKeys: ['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6'],
  busyTransition: false,

  addChaos(n) {
    this.chaos = U.clamp(this.chaos + n, 0, 100);
    UI.setChaos(this.chaos);
  },
  addMiracles(n) {
    this.miracles += n;
    UI.setMiracles(this.miracles);
  },
  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        chapter: this.chapterIndex, chaos: this.chaos, miracles: this.miracles,
        deal: this.deal, findings: this.findings, flags: this.flags,
      }));
    } catch (e) { /* private mode etc. */ }
  },
  loadSave() {
    try {
      const s = localStorage.getItem(SAVE_KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  },
  clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} },

  applySave(s) {
    this.chapterIndex = s.chapter || 0;
    this.chaos = s.chaos || 0;
    this.miracles = s.miracles || 0;
    this.deal = s.deal || 0;
    this.findings = s.findings || 0;
    this.flags = s.flags || {};
    UI.setChaos(this.chaos);
    UI.setMiracles(this.miracles);
  },

  titleCancel: null,
  buildTitleScene() {
    const g = new THREE.Group();
    E.setBg(0x0b0a1a, [0x0b0a1a, 30, 130]);
    g.add(starField(500, 150));
    for (let i = 0; i < 14; i++) {
      const c = cloudMesh(U.rand(2, 5), 0xe8e2ff, .5);
      c.position.set(U.rand(-30, 30), U.rand(2, 16), U.rand(-50, -15));
      g.add(c);
    }
    // glowing halo + gate
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3, .12, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffd76a, emissiveIntensity: 1, roughness: .3 }));
    ring.position.set(0, 3, -12); g.add(ring);
    const glow = glowSprite(0xffd76a, 9); glow.position.set(0, 3, -12); g.add(glow);
    for (let i = 0; i < 10; i++) {
      const p = box(U.rand(.2, .4), .02, U.rand(.25, .5), 0xffffff);
      p.position.set(U.rand(-8, 8), U.rand(1, 6), U.rand(-8, 2));
      p.rotation.set(U.rand(0, 3), U.rand(0, 3), U.rand(0, 3));
      p.userData.spin = U.rand(.3, 1); p.userData.bob = U.rand(0, 6);
      g.add(p); this._papers = this._papers || []; this._papers.push(p);
    }
    g.add(new THREE.AmbientLight(0x8877cc, .9));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.2); key.position.set(4, 8, 6); g.add(key);
    E.setScene(g);
    E.camFree = true;
    let t = 0;
    this.titleCancel = E.onTick((dt) => {
      t += dt;
      E.camera.position.set(Math.sin(t * .12) * 2.5, 2.4 + Math.sin(t * .2) * .3, 9);
      E.camera.lookAt(0, 2, -6);
      ring.rotation.z += dt * .3;
      if (this._papers) for (const p of this._papers) { p.rotation.y += dt * p.userData.spin; p.position.y += Math.sin(t * 1.3 + p.userData.bob) * dt * .15; }
    });
  },

  async start() {
    const canvas = $('gl');
    E.init(canvas);
    UI.init();
    UI.setChaos(0); UI.setMiracles(0);
    Audio.setMuted(false);
    this.buildTitleScene();
    const hasSave = !!this.loadSave();
    UI.showTitle(hasSave,
      () => { this.newGame(); },
      () => { const s = this.loadSave(); this.applySave(s); this.gotoChapter(s.chapter || 0); });
  },

  newGame() {
    this.clearSave();
    this.chaos = 0; this.miracles = 0; this.deal = 0; this.findings = 0; this.flags = {};
    UI.setChaos(0); UI.setMiracles(0);
    this.gotoChapter(0);
  },

  async gotoChapter(i) {
    if (this.busyTransition) return;
    this.busyTransition = true;
    if (this.titleCancel) { this.titleCancel(); this.titleCancel = null; }
    this._papers = null;
    this.chapterIndex = i;
    this.save();
    if (this.chapter && this.chapter.exit) {
      try { this.chapter.exit(); } catch (e) { console.error('exit error', e); }
    }
    this.chapter = null;
    UI.hideDialogue();
    UI.meter(null);
    UI.prompt(null);
    UI.showJoy(false);
    UI.showFire(false);
    E.camFree = false;
    await UI.fadeThrough();
    const key = this.cardKeys[i];
    const card = STORY.CARDS[key];
    UI.showHUD(true);
    UI.setChapter(card[0], card[1]);
    await UI.chapterCard(card[0], card[1], card[2], i === 0 ? 2200 : 1900);
    const ctx = {
      E, UI, U, Audio, Input, STORY, Game: this,
      scene: null,
      addScene(g) { ctx.scene = g; E.setScene(g); },
      done: (ending) => this.onChapterDone(i, ending),
      toast: (t, d) => UI.toast(t, d),
      finish: (endingKey) => this.onGameFinished(endingKey),
    };
    const ctor = this.chapterCtors[i];
    this.chapter = ctor(ctx);
    this.busyTransition = false;
    Promise.resolve(this.chapter.enter()).catch(e => {
      console.error('chapter enter error', e);
      this.busyTransition = false;
    });
  },

  onChapterDone(i, ending) {
    if (ending) { this.onGameFinished(ending); return; }
    if (i + 1 < this.chapterCtors.length) this.gotoChapter(i + 1);
  },

  async onGameFinished(endingKey) {
    const s = this.loadSave();
    const deal = s ? s.deal : this.deal;
    const findings = s ? s.findings : this.findings;
    const review = STORY.REVIEWS.find(r => this.chaos < r.max).text;
    const dealText = deal >= 66 ? 'signed ✅' : deal >= 33 ? 'shaky 🤔' : 'striking 🍿';
    UI.showHUD(false);
    UI.meter(null); UI.prompt(null); UI.showJoy(false); UI.showFire(false);
    UI.hideDialogue();
    const end = STORY.ENDINGS[endingKey] || STORY.ENDINGS.extend;
    this.clearSave();
    await UI.showEnding({
      kicker: 'EPILOGUE — YOUR INTERNSHIP CONTINUES',
      title: end.title,
      text: end.text,
      stats: STORY.EPILOGUE_STATS({ miracles: this.miracles, chaos: this.chaos, findings, deal: dealText, review }),
      win: end.win,
    });
    // play again
    this.newGame();
  },

  routePointer(type, e) {
    if (this.chapter && this.chapter[type]) {
      try { this.chapter[type](e); } catch (err) { console.error(type, err); }
    }
  },
  routeKey(e) {
    if (this.chapter && this.chapter.onKey) {
      try { this.chapter.onKey(e); } catch (err) { console.error('onKey', err); }
    }
  },
};

// boot
const canvas = $('gl');
canvas.addEventListener('pointerdown', e => Game.routePointer('onPointerDown', e));
canvas.addEventListener('pointermove', e => Game.routePointer('onPointerMove', e));
canvas.addEventListener('pointerup', e => Game.routePointer('onPointerUp', e));
canvas.addEventListener('pointercancel', e => Game.routePointer('onPointerUp', e));
window.addEventListener('keydown', e => Game.routeKey(e));
E.onTick(dt => { if (Game.chapter && Game.chapter.update) Game.chapter.update(dt); });
Game.start();

// debug/test API (harmless in production)
window.HEAVEN = {
  Game, E, UI, Audio, STORY, U,
  skipAllDialogue() { let guard = 0; while (UI._dlg && guard++ < 400) UI._advance(); },
  testCorrect() { return Game.chapter && Game.chapter.debugCorrect ? Game.chapter.debugCorrect() : null; },
  testInfo() { return Game.chapter && Game.chapter.debugInfo ? Game.chapter.debugInfo() : null; },
  state() {
    return {
      chapter: Game.chapterIndex, chaos: Game.chaos, miracles: Game.miracles,
      deal: Game.deal, busy: Game.busyTransition, uiBusy: UI.busy,
      chapterName: Game.chapter ? Game.chapter.constructor.name : null,
    };
  },
};
