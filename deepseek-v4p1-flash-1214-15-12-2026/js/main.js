import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AudioSys } from './audio.js';
import { Hud } from './hud.js';
import { TitleScene } from './title.js';
import { STORY, AVATARS, ACT_META } from './story.js';
import { clamp, formatClock, icon, nextFrame, wait } from './utils.js';
import { Act1 } from './act1.js';
import { Act2 } from './act2.js';
import { Act3 } from './act3.js';
import { Act4 } from './act4.js';

const ACT_CLASSES = [Act1, Act2, Act3, Act4];

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

class Game {
  constructor() {
    this.dom = {
      app: document.getElementById('app'),
      canvas: document.getElementById('scene'),
      title: document.getElementById('screen-title'),
      actcard: document.getElementById('screen-actcard'),
      story: document.getElementById('screen-story'),
      fail: document.getElementById('screen-fail'),
      pause: document.getElementById('screen-pause'),
      help: document.getElementById('screen-help'),
      ending: document.getElementById('screen-ending'),
      loading: document.getElementById('screen-loading'),
      error: document.getElementById('screen-error'),
      hud: document.getElementById('hud'),
      comms: document.getElementById('comms'),
      commsAvatar: document.getElementById('comms-avatar'),
      commsName: document.getElementById('comms-name'),
      commsText: document.getElementById('comms-text'),
      banner: document.getElementById('banner'),
      bannerKicker: document.getElementById('banner-kicker'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSub: document.getElementById('banner-sub'),
      floatLayer: document.getElementById('float-layer'),
      dialogueCard: document.getElementById('dialogue-card'),
      dialogueAvatar: document.getElementById('dialogue-avatar'),
      dialogueSpeaker: document.getElementById('dialogue-speaker'),
      dialogueRole: document.getElementById('dialogue-role'),
      dialogueText: document.getElementById('dialogue-text'),
      dialogueDots: document.getElementById('dialogue-dots'),
      dialogueNext: document.getElementById('dialogue-next'),
      actcardNumeral: document.getElementById('actcard-numeral'),
      actcardTitle: document.getElementById('actcard-title'),
      actcardSub: document.getElementById('actcard-sub'),
      failKicker: document.getElementById('fail-kicker'),
      failTitle: document.getElementById('fail-title'),
      failText: document.getElementById('fail-text'),
      failStats: document.getElementById('fail-stats'),
      retryLabel: document.getElementById('btn-retry-label'),
    };
    this.state = 'loading';
    this.paused = false;
    this.helpOpen = false;
    this.act = null;
    this.actIndex = -1;
    this.currentScene = null;
    this.currentCamera = null;
    this.t = 0;
    this.lastTime = 0;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.rect = this.dom.canvas.getBoundingClientRect();
    this.isCoarse = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.audio = new AudioSys();
    this.stats = this._emptyStats();
    this.story = null;
    this.actCard = null;
    this.commsQueue = [];
    this.commsCurrent = null;
    this._bannerTimers = [];
    this._lastT = { s: null };
    this.quality = 1;
    this.perfT = 0;
    this.perfN = 0;
    this.confettiEls = [];
    try {
      this.lowMode = new URLSearchParams(location.search).has('low');
    } catch (e) {
      this.lowMode = false;
    }
  }

  _emptyStats() {
    return { stars: 0, pipes: 0, drones: 0, memos: 0, fails: 0, playTime: 0 };
  }

  async init() {
    this.audio.init && this.audio.init();
    this.setupRenderer();
    this.hud = new Hud(this);
    this.titleScene = new TitleScene(this);
    this.titleScene.resize(this.w, this.h);
    this.currentScene = this.titleScene.scene;
    this.currentCamera = this.titleScene.camera;
    this.setBloom(0.56, 0.58, 0.64);
    this.bindUI();
    this.resize();
    this.lastTime = performance.now();
    requestAnimationFrame((now) => this.loop(now));
    await nextFrame();
    await nextFrame();
    this.dom.loading.classList.add('hidden');
    this.showTitle();
  }

  setupRenderer() {
    const canvas = this.dom.canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.basePR = Math.min(window.devicePixelRatio || 1, this.isCoarse ? 1.5 : 2);
    if (this.basePR > 1.75) this.basePR = 1.75;
    if (this.lowMode) this.basePR = 0.55;
    this.renderer.setPixelRatio(this.basePR);
    this.renderer.setSize(this.w, this.h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    if (this.lowMode) {
      this.composer = null;
      return;
    }
    try {
      const rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 0 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.setPixelRatio(this.basePR);
      this.composer.setSize(this.w, this.h);
      this.renderPass = new RenderPass(this.titleScene ? this.titleScene.scene : new THREE.Scene(), this.titleScene ? this.titleScene.camera : new THREE.PerspectiveCamera());
      this.composer.addPass(this.renderPass);
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.62, 0.62, 0.55);
      this.composer.addPass(this.bloomPass);
      this.outputPass = new OutputPass();
      this.composer.addPass(this.outputPass);
    } catch (e) {
      console.warn('Post-processing unavailable, falling back', e);
      this.composer = null;
    }
    this.dom.canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      this.showError('The universe lost its graphics context. Please reload the page—and perhaps apologize to your graphics card.');
    });
  }

  setBloom(strength, radius = 0.62, threshold = 0.55) {
    if (this.bloomPass) {
      this.bloomPass.strength = strength;
      this.bloomPass.radius = radius;
      this.bloomPass.threshold = threshold;
    }
  }

  showError(text) {
    this.dom.loading.classList.add('hidden');
    this.hideAllOverlays();
    this.dom.error.classList.remove('hidden');
    const p = this.dom.error.querySelector('.modal-text');
    if (p && text) p.textContent = text;
  }

  bindUI() {
    const $ = (id) => document.getElementById(id);
    const unlock = () => {
      this.audio.unlock();
      this.syncMute();
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true });

    $('btn-start').addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.unlock();
      this.audio.sfx('click');
      this.startNewGame();
    });
    $('btn-help').addEventListener('click', () => {
      this.audio.sfx('click');
      this.openHelp();
    });
    $('btn-help-close').addEventListener('click', () => this.closeHelp());
    $('btn-help-ok').addEventListener('click', () => this.closeHelp());
    $('btn-title-sound').addEventListener('click', () => this.toggleMute());
    $('btn-mute').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMute();
    });
    $('btn-pause').addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause(true);
    });

    // story
    this.dom.story.addEventListener('click', (e) => {
      if (e.target.closest('#btn-story-skip')) return;
      this.advanceStory();
    });
    $('btn-story-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      this.skipStory();
    });

    // act card
    this.dom.actcard.addEventListener('click', () => this.finishActCard());

    // fail
    $('btn-retry').addEventListener('click', () => this.retryAct());
    $('btn-fail-title').addEventListener('click', () => this.showTitle());

    // pause
    $('btn-resume').addEventListener('click', () => this.togglePause(false));
    $('btn-restart-act').addEventListener('click', () => this.restartCurrentAct());
    $('btn-quit').addEventListener('click', () => this.showTitle());

    // ending
    $('btn-again').addEventListener('click', () => this.playAgain());
    $('btn-ending-title').addEventListener('click', () => this.showTitle());

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 160));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing' && !this.paused) this.togglePause(true);
    });
    window.addEventListener('blur', () => {
      if (this.state === 'playing' && !this.paused && !this.isCoarse) this.togglePause(true);
    });

    this.dom.comms.classList.remove('hidden');
    this.syncMute();
  }

  syncMute() {
    const m = this.audio.muted;
    document.querySelectorAll('.mute-icon').forEach((el) => {
      el.innerHTML = icon(m ? 'soundOff' : 'soundOn');
    });
    const label = document.getElementById('title-sound-label');
    if (label) label.textContent = m ? 'Sound Off' : 'Sound On';
  }

  toggleMute() {
    this.audio.unlock();
    this.audio.toggleMute();
    this.syncMute();
    if (!this.audio.muted) this.audio.sfx('click');
  }

  onKeyDown(e) {
    if (this.helpOpen) {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.closeHelp();
      }
      return;
    }
    if (this.story) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.advanceStory();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.skipStory();
      }
      return;
    }
    if (this.actCard) {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        this.finishActCard();
      }
      return;
    }
    if (this.state === 'playing') {
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        e.preventDefault();
        this.togglePause(true);
      }
      return;
    }
    if (this.state === 'paused') {
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        e.preventDefault();
        this.togglePause(false);
      }
      return;
    }
    if (this.state === 'title' && e.code === 'Enter' && !e.repeat) {
      e.preventDefault();
      this.audio.unlock();
      this.startNewGame();
    }
  }

  hideAllOverlays() {
    for (const key of ['title', 'actcard', 'story', 'fail', 'pause', 'help', 'ending']) {
      this.dom[key].classList.add('hidden');
    }
    this.helpOpen = false;
  }

  // ============================================================
  // TITLE / FLOW
  // ============================================================
  showTitle() {
    this.clearStory();
    this.cancelActCard();
    this.clearComms();
    this.clearBanner();
    this.removeConfetti();
    if (this.act) {
      try {
        this.act.dispose();
      } catch (e) {
        console.warn(e);
      }
      this.act = null;
    }
    this.actIndex = -1;
    this.paused = false;
    this.state = 'title';
    this.hideAllOverlays();
    this.hud.hide();
    this.audio.setPaused(false);
    this.audio.setTrack('title');
    this.currentScene = this.titleScene.scene;
    this.currentCamera = this.titleScene.camera;
    this.setBloom(0.56, 0.58, 0.64);
    this.dom.title.classList.remove('hidden');
    this.syncMute();
    this.blurActive();
  }

  blurActive() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  startNewGame() {
    this.audio.unlock();
    this.stats = this._emptyStats();
    this.hideAllOverlays();
    this.hud.hide();
    this.clearComms();
    this.clearBanner();
    this.audio.setPaused(false);
    this.audio.setTrack('title');
    this.currentScene = this.titleScene.scene;
    this.currentCamera = this.titleScene.camera;
    this.setBloom(0.56, 0.58, 0.64);
    this.state = 'story';
    this.playStory('opening', () => this.beginAct(0));
  }

  beginAct(index, { skipIntro = false } = {}) {
    this.clearStory();
    this.cancelActCard();
    this.clearComms();
    this.clearBanner();
    this.dom.fail.classList.add('hidden');
    this.dom.pause.classList.add('hidden');
    this.dom.help.classList.add('hidden');
    this.dom.ending.classList.add('hidden');
    this.dom.title.classList.add('hidden');
    this.helpOpen = false;
    if (this.act) {
      try {
        this.act.dispose();
      } catch (e) {
        console.warn(e);
      }
      this.act = null;
    }
    this.actIndex = index;
    const meta = ACT_META[index];
    const ActClass = ACT_CLASSES[index];
    this.act = new ActClass(this);
    this.act.mount();
    this.currentScene = this.act.scene;
    this.currentCamera = this.act.camera;
    this.hud.hide();
    this.paused = false;
    this.audio.setPaused(false);
    this.audio.setTrack(meta.track);
    this.setBloom(this.act.bloomStrength ?? 0.6, this.act.bloomRadius ?? 0.62, this.act.bloomThreshold ?? 0.55);
    this.act.resize(this.w, this.h);
    this.blurActive();
    if (skipIntro) {
      this.startActPlay();
      return;
    }
    this.state = 'transition';
    this.showActCard(meta, () => {
      this.state = 'story';
      this.playStory('intro' + (index + 1), () => this.startActPlay());
    });
  }

  startActPlay() {
    if (!this.act) return;
    this.audio.setPaused(false);
    this.state = 'playing';
    this.paused = false;
    this.hideAllOverlays();
    this.hud.show();
    this.blurActive();
    this.act.begin();
    this.syncMute();
  }

  restartCurrentAct() {
    if (this.actIndex < 0) {
      this.showTitle();
      return;
    }
    const i = this.actIndex;
    this.dom.pause.classList.add('hidden');
    this.paused = false;
    this.audio.setPaused(false);
    this.beginAct(i, { skipIntro: true });
  }

  completeAct(result = {}) {
    if (this.state !== 'playing') return;
    for (const k of Object.keys(result)) {
      if (typeof result[k] === 'number') this.stats[k] = (this.stats[k] || 0) + result[k];
    }
    this.state = 'story';
    this.paused = false;
    this.audio.setPaused(false);
    this.hud.hide();
    this.clearComms();
    this.clearBanner();
    this.act.onCompleteStart && this.act.onCompleteStart();
    const idx = this.actIndex;
    this.playStory('outro' + (idx + 1), () => {
      if (idx < ACT_CLASSES.length - 1) this.beginAct(idx + 1);
      else this.showEnding();
    });
  }

  failAct(info) {
    if (this.state !== 'playing') return;
    this.state = 'failed';
    this.stats.fails += 1;
    this.paused = false;
    this.clearComms();
    this.clearBanner();
    this.audio.setPaused(true);
    this.audio.sfx('fail');
    this.hud.hide();
    this.act.onFailStart && this.act.onFailStart();
    this.failInfo = info;
    this.dom.failKicker.textContent = info.kicker || 'PERFORMANCE ISSUE';
    this.dom.failTitle.textContent = info.title || 'PROBATION ALERT';
    this.dom.failText.textContent = info.text || '';
    this.dom.retryLabel.textContent = info.retryLabel || 'TRY AGAIN';
    this.dom.failStats.innerHTML = (info.stats || [])
      .map((s) => `<span class="modal-stat">${escapeHtml(s.label)}<b>${escapeHtml(String(s.value))}</b></span>`)
      .join('');
    this.dom.fail.classList.remove('hidden');
  }

  retryAct() {
    if (!this.act || !this.failInfo) return;
    this.dom.fail.classList.add('hidden');
    this.audio.setPaused(false);
    this.paused = false;
    this.state = 'playing';
    this.hud.show();
    this.blurActive();
    const info = this.failInfo;
    this.failInfo = null;
    this.act.retry(info);
  }

  togglePause(force) {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const next = force === undefined ? !this.paused : !!force;
    if (next === this.paused) return;
    this.paused = next;
    if (next) {
      this.state = 'paused';
      this.dom.pause.classList.remove('hidden');
      this.audio.setPaused(true);
      this.audio.sfx('click');
      this.act && this.act.onPause && this.act.onPause();
      this.blurActive();
    } else {
      this.state = 'playing';
      this.dom.pause.classList.add('hidden');
      this.audio.setPaused(false);
      this.act && this.act.onResume && this.act.onResume();
      this.blurActive();
    }
  }

  // ============================================================
  // ACT CARD / STORY
  // ============================================================
  showActCard(meta, onDone) {
    this.hideAllOverlays();
    this.dom.actcardNumeral.textContent = meta.numeral;
    this.dom.actcardTitle.textContent = meta.title;
    this.dom.actcardSub.textContent = meta.sub;
    const inner = this.dom.actcard.querySelector('.actcard-inner');
    inner.style.animation = 'none';
    void inner.offsetWidth;
    inner.style.animation = '';
    this.dom.actcard.classList.remove('hidden');
    this.audio.sfx('whoosh');
    const card = { onDone, done: false, timer: null };
    card.timer = setTimeout(() => this.finishActCard(), 2600);
    this.actCard = card;
  }

  finishActCard() {
    const card = this.actCard;
    if (!card || card.done) return;
    card.done = true;
    clearTimeout(card.timer);
    this.actCard = null;
    this.dom.actcard.classList.add('hidden');
    this.audio.sfx('click');
    if (card.onDone) card.onDone();
  }

  cancelActCard() {
    if (this.actCard) {
      clearTimeout(this.actCard.timer);
      this.actCard = null;
    }
    this.dom.actcard.classList.add('hidden');
  }

  playStory(key, onDone) {
    const beats = STORY[key];
    if (!beats || !beats.length) {
      if (onDone) onDone();
      return;
    }
    this.hideAllOverlays();
    this.dom.story.classList.remove('hidden');
    this.blurActive();
    this.story = {
      beats,
      idx: 0,
      onDone,
      shown: 0,
      typing: true,
      acc: 0,
      textNode: null,
      caret: null,
      tick: 0,
    };
    this._renderBeat(0);
  }

  _renderBeat(i) {
    const st = this.story;
    if (!st) return;
    const beat = st.beats[i];
    const av = AVATARS[beat.who] || AVATARS.narrator;
    this.dom.dialogueCard.style.setProperty('--accent', av.accent);
    this.dom.dialogueCard.dataset.speaker = av.id;
    this.dom.dialogueAvatar.innerHTML = av.svg;
    this.dom.dialogueSpeaker.textContent = av.name;
    this.dom.dialogueRole.textContent = av.role;
    this.dom.dialogueAvatar.style.background = av.bg;
    this.dom.dialogueText.textContent = '';
    const tn = document.createTextNode('');
    const caret = document.createElement('span');
    caret.className = 'caret';
    this.dom.dialogueText.append(tn, caret);
    st.textNode = tn;
    st.caret = caret;
    st.shown = 0;
    st.acc = 0;
    st.typing = true;
    st.idx = i;
    st.tick = 0;
    this.dom.dialogueNext.classList.add('typing');
    // dots
    const dots = this.dom.dialogueDots;
    if (dots.children.length !== st.beats.length) {
      dots.innerHTML = '';
      for (let k = 0; k < st.beats.length; k++) dots.append(document.createElement('i'));
    }
    Array.from(dots.children).forEach((d, k) => {
      d.classList.toggle('on', k === i);
      d.classList.toggle('done', k < i);
    });
    // restart card animation subtly
    this.dom.dialogueCard.style.animation = 'none';
    void this.dom.dialogueCard.offsetWidth;
    this.dom.dialogueCard.style.animation = '';
    if (st.idx === 0) this.audio.sfx('whoosh');
  }

  updateDialogue(dt) {
    const st = this.story;
    if (!st || !st.typing) return;
    const text = st.beats[st.idx].text;
    st.acc += dt * 46;
    if (st.acc < 1) return;
    const take = Math.min(Math.floor(st.acc), 5, text.length - st.shown);
    st.acc -= take;
    if (take <= 0) return;
    const chunk = text.slice(st.shown, st.shown + take);
    st.shown += take;
    st.tick += take;
    if (st.tick >= 3) {
      st.tick = 0;
      this.audio.sfx('tick');
    }
    // punctuation pauses
    for (const ch of chunk) {
      if (ch === '.' || ch === '?' || ch === '!') st.acc -= 5;
      else if (ch === ',' || ch === '—' || ch === ';' || ch === ':') st.acc -= 2.5;
    }
    st.textNode.nodeValue = text.slice(0, st.shown);
    if (st.shown >= text.length) this.finishTyping();
  }

  finishTyping() {
    const st = this.story;
    if (!st || !st.typing) return;
    st.typing = false;
    st.shown = st.beats[st.idx].text.length;
    st.textNode.nodeValue = st.beats[st.idx].text;
    if (st.caret) st.caret.remove();
    this.dom.dialogueNext.classList.remove('typing');
  }

  advanceStory() {
    const st = this.story;
    if (!st) return;
    if (st.typing) {
      this.finishTyping();
      return;
    }
    if (st.idx + 1 < st.beats.length) {
      this._renderBeat(st.idx + 1);
    } else {
      this.finishStory();
    }
  }

  finishStory() {
    const st = this.story;
    if (!st) return;
    const cb = st.onDone;
    this.story = null;
    this.dom.story.classList.add('hidden');
    if (this.dom.dialogueText) this.dom.dialogueText.textContent = '';
    if (cb) cb();
  }

  skipStory() {
    if (!this.story) return;
    this.audio.sfx('click');
    this.finishStory();
  }

  clearStory() {
    this.story = null;
    this.dom.story.classList.add('hidden');
    if (this.dom.dialogueText) this.dom.dialogueText.textContent = '';
  }

  // ============================================================
  // HELP
  // ============================================================
  openHelp() {
    this.helpOpen = true;
    this.dom.help.classList.remove('hidden');
    this.blurActive();
  }

  closeHelp() {
    this.helpOpen = false;
    this.dom.help.classList.add('hidden');
    if (this.state === 'title') {
      const b = document.getElementById('btn-start');
      if (b) b.focus({ preventScroll: true });
    }
  }

  // ============================================================
  // HUD helpers
  // ============================================================
  floatTextPx(text, x, y, cls = '') {
    const el = document.createElement('div');
    el.className = 'float-text ' + cls;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.dom.floatLayer.append(el);
    setTimeout(() => el.remove(), 1100);
  }

  floatTextWorld(text, vec3, cls = '') {
    const v = vec3.clone().project(this.currentCamera);
    const x = (v.x * 0.5 + 0.5) * this.w;
    const y = (-v.y * 0.5 + 0.5) * this.h;
    this.floatTextPx(text, clamp(x, 40, this.w - 40), clamp(y, 70, this.h - 80), cls);
  }

  // ============================================================
  // COMMS
  // ============================================================
  comms(text, who = 'cheryl', duration = 4.2) {
    if (this.commsQueue.length > 4) return;
    this.commsQueue.push({ who, text, duration });
    if (!this.commsCurrent) this._nextComms();
  }

  _nextComms() {
    const next = this.commsQueue.shift();
    if (!next) {
      this.commsCurrent = null;
      this.dom.comms.classList.remove('show');
      return;
    }
    this.commsCurrent = next;
    const av = AVATARS[next.who] || AVATARS.cheryl;
    this.dom.commsAvatar.innerHTML = av.svg;
    this.dom.commsAvatar.style.background = av.bg;
    const shortNames = {
      cheryl: 'CHERYL · CELESTIAL RESOURCES',
      gary: 'GARY PEMBERTON',
      deborah: 'DEBORAH · EXTERNAL CONSULTANT',
      repro: 'REPO-MATIC 9000',
      narrator: 'NARRATOR',
    };
    this.dom.commsName.textContent = shortNames[next.who] || av.name;
    this.dom.commsName.style.color = av.accent;
    this.dom.commsText.textContent = next.text;
    this.dom.comms.classList.remove('show');
    void this.dom.comms.offsetWidth;
    this.dom.comms.classList.add('show');
  }

  clearComms() {
    this.commsQueue.length = 0;
    this.commsCurrent = null;
    this.dom.comms.classList.remove('show');
  }

  updateComms(dt) {
    if (!this.commsCurrent) return;
    this.commsCurrent.duration -= dt;
    if (this.commsCurrent.duration <= 0) {
      this.dom.comms.classList.remove('show');
      this.commsCurrent = null;
      setTimeout(() => {
        if (!this.commsCurrent) this._nextComms();
      }, 240);
    }
  }

  // ============================================================
  // BANNER
  // ============================================================
  showBanner(kicker, title, sub = '', duration = 1.9, cls = '') {
    this.clearBanner();
    this.dom.bannerKicker.textContent = kicker;
    this.dom.bannerTitle.textContent = title;
    this.dom.bannerSub.textContent = sub;
    this.dom.banner.className = 'banner ' + cls;
    void this.dom.banner.offsetWidth;
    this.dom.banner.classList.add('show');
    const t1 = setTimeout(() => {
      this.dom.banner.classList.remove('show');
    }, duration * 1000);
    const t2 = setTimeout(() => {
      this.dom.banner.classList.add('hidden');
    }, duration * 1000 + 350);
    this._bannerTimers.push(t1, t2);
  }

  clearBanner() {
    this._bannerTimers.forEach((t) => clearTimeout(t));
    this._bannerTimers.length = 0;
    this.dom.banner.classList.remove('show');
    this.dom.banner.classList.add('hidden');
  }

  // ============================================================
  // ENDING
  // ============================================================
  showEnding() {
    this.clearStory();
    this.clearComms();
    this.clearBanner();
    if (this.act) {
      try {
        this.act.dispose();
      } catch (e) {
        console.warn(e);
      }
      this.act = null;
    }
    this.state = 'ending';
    this.paused = false;
    this.hud.hide();
    this.currentScene = this.titleScene.scene;
    this.currentCamera = this.titleScene.camera;
    this.audio.setPaused(false);
    this.audio.setTrack('title');
    this.audio.sfx('victory');
    this.setBloom(0.62, 0.6, 0.64);
    this.hideAllOverlays();
    const s = this.stats;
    const stats = [
      ['STARDUST COLLECTED', s.stars],
      ['TILES ROTATED', s.pipes],
      ['REPO-MEN REPOSSESSED', s.drones],
      ['CRITICISMS RETURNED', s.memos],
      ['LEARNING OPPORTUNITIES', s.fails],
      ['TIME SERVED', formatClock(s.playTime)],
    ];
    const grid = document.getElementById('ending-stats');
    grid.innerHTML = stats.map(([k, v]) => `<div class="end-stat"><span class="v">${escapeHtml(String(v))}</span><span class="k">${escapeHtml(k)}</span></div>`).join('');
    let note;
    if (s.fails === 0) note = 'Flawless completion. HR has opened an investigation.';
    else if (s.fails <= 2) note = 'A couple of learning opportunities. HR has placed them in your permanent file.';
    else note = `${s.fails} learning opportunities. HR suggests you stop learning quite so aggressively.`;
    document.getElementById('ending-note').textContent = note + ' You are cordially invited to keep the universe exactly as it is: mildly chaotic, mostly loved, and entirely yours.';
    this.dom.ending.classList.remove('hidden');
    this.launchConfetti();
    this.blurActive();
  }

  launchConfetti() {
    this.removeConfetti();
    const colors = ['#ffd23f', '#ff5d5d', '#6ff2c1', '#54e6ff', '#ff63c7', '#fff4dc', '#b08aff'];
    for (let i = 0; i < 64; i++) {
      const el = document.createElement('i');
      el.className = 'confetti';
      el.style.left = `${Math.random() * 100}%`;
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 1.6}s`;
      el.style.animationDuration = `${2.4 + Math.random() * 2.2}s`;
      el.style.setProperty('--rot', `${(Math.random() * 720 - 360).toFixed(0)}deg`);
      const w = 6 + Math.random() * 7;
      el.style.width = `${w}px`;
      el.style.height = `${w * (0.6 + Math.random() * 1.8)}px`;
      el.style.left = `${Math.random() * 100}%`;
      this.dom.ending.append(el);
      this.confettiEls.push(el);
    }
    setTimeout(() => this.removeConfetti(), 6500);
  }

  removeConfetti() {
    this.confettiEls.forEach((el) => el.remove());
    this.confettiEls = [];
  }

  playAgain() {
    this.removeConfetti();
    this.dom.ending.classList.add('hidden');
    this.startNewGame();
  }

  // ============================================================
  // LOOP / RESIZE
  // ============================================================
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === 0 || h === 0) return;
    this.w = w;
    this.h = h;
    this.rect = this.dom.canvas.getBoundingClientRect();
    if (this.renderer) {
      const pr = Math.max(0.75, this.basePR * this.quality);
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h, false);
      if (this.composer) {
        this.composer.setPixelRatio(pr);
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) this.bloomPass.setSize(w, h);
    }
    if (this.titleScene) this.titleScene.resize(w, h);
    if (this.act && this.act.resize) this.act.resize(w, h);
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const realDt = clamp(isFinite(rawDt) ? rawDt : 0.016, 0, 0.25);
    const dt = clamp(realDt, 0, 0.05);
    this.t += dt;

    if (this.story) this.updateDialogue(realDt);
    this.updateComms(realDt);

    if (this.currentScene === this.titleScene.scene) {
      if (!this.paused) this.titleScene.update(dt, this.t);
    } else if (this.act) {
      if (this.state === 'playing' && !this.paused) {
        this.act.update(dt, this.t);
        this.stats.playTime += dt;
        this._perf(realDt);
      } else if (!this.paused && this.act.updateAmbient) {
        this.act.updateAmbient(dt, this.t);
      }
    }

    if (!this.currentScene || !this.currentCamera) return;
    if (this.composer) {
      this.renderPass.scene = this.currentScene;
      this.renderPass.camera = this.currentCamera;
      this.composer.render();
    } else {
      this.renderer.render(this.currentScene, this.currentCamera);
    }
  }

  _perf(dt) {
    this.perfT += dt;
    this.perfN += 1;
    if (this.perfT > 2.6) {
      const avg = this.perfT / this.perfN;
      if (avg > 0.036 && this.quality > 0.55) {
        this.quality = Math.max(0.55, this.quality - (avg > 0.12 ? 0.3 : 0.18));
        this.resize();
      }
      this.perfT = 0;
      this.perfN = 0;
    }
  }
}

const game = new Game();
window.__actingGod = game;

(async () => {
  try {
    await game.init();
  } catch (err) {
    console.error(err);
    game.showError('The universe failed to boot. WebGL may be unavailable in this browser. Try a recent version of Chrome, Firefox, Safari, or Edge with hardware acceleration enabled.');
  }
})();

export default game;
