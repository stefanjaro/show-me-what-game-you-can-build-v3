import * as THREE from 'three';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { UI } from './ui.js';
import { STORY } from './story.js';
import { Act1 } from './act1.js';
import { Act2 } from './act2.js';
import { Act3 } from './act3.js';
import { makeSky, makeStars } from './fx.js';
import { mat } from './models.js';
import { rand, TAU, formatClock, isCoarsePointer } from './util.js';

const ACTS = [Act1, Act2, Act3];
const ACT_BANNERS = [
  ['ACT I', 'THE COMMUTE'],
  ['ACT II', 'THE DEPOT'],
  ['ACT III', 'THE CUSTOMER'],
];

class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.audio = new AudioEngine();
    this.ui = new UI(this.audio);
    this.ui.setMuteLabel(this.audio.muted);
    this.input = new Input(this.canvas, {
      onPause: () => this.togglePause(),
      onMute: () => this.toggleMute(),
    });
    this.story = STORY;
    this.isMobile = isCoarsePointer();
    this.stats = { stamps: 0, hits: 0, forms: 0 };
    this.playTime = 0;
    this.act = null;
    this.actNum = 0;
    this.paused = false;
    this.overlay = false;
    this.director = {
      setScene: (scene, camera) => {
        this.scene = scene;
        this.camera = camera;
      },
    };

    this.setupTitleScene();
    this.bindUI();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.act && !this.paused && !this.overlay) this.togglePause(true);
    });

    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    const params = new URLSearchParams(location.search);
    if (params.has('debug')) window.__game = this;
    const jump = parseInt(params.get('act'), 10);
    if (jump >= 1 && jump <= 3) {
      this.ui.showTitle(false);
      this.audio.init();
      this.startAct(jump);
    }
  }

  setupTitleScene() {
    const s = new THREE.Scene();
    s.fog = new THREE.FogExp2(0x0a0614, 0.011);
    s.add(makeSky('#0b0618', '#3a1548', 220));
    s.add(makeStars(520, 130));
    s.add(new THREE.HemisphereLight(0xffc2e8, 0x241038, 1.5));
    const p = new THREE.PointLight(0xff7bc6, 60, 80, 1.6);
    p.position.set(0, 8, -6);
    s.add(p);
    const colors = [0xff7bc6, 0x7cf5d0, 0xffe27a, 0xb9a0ff, 0xffb066];
    this.titlePlanets = [];
    for (let i = 0; i < 7; i++) {
      const r = rand(0.8, 3.4);
      const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(colors[i % colors.length]));
      planet.position.set(rand(-18, 18), rand(-6, 8), rand(-40, -14));
      planet.userData = {
        baseY: planet.position.y,
        phase: rand(0, TAU),
        orbit: rand(0.5, 2.2),
        speed: rand(0.02, 0.08),
        angle: rand(0, TAU),
      };
      planet.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      s.add(planet);
      this.titlePlanets.push(planet);
      if (i === 2) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, 0.08, 6, 40), mat(0xffe27a));
        ring.rotation.x = Math.PI / 2.4;
        planet.add(ring);
      }
    }
    const eye = new THREE.Group();
    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12), mat(0xfff6ec));
    eye.add(eyeBall);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), mat(0x2a1040));
    pupil.position.z = 1.8;
    pupil.scale.z = 0.4;
    eye.add(pupil);
    eye.position.set(0, 3, -26);
    s.add(eye);
    this.titleEye = eye;

    this.titleScene = s;
    this.titleCamera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
    this.titleCamera.position.set(0, 2, 12);
    this.titleCamera.lookAt(0, 2, -10);
    this.scene = s;
    this.camera = this.titleCamera;
  }

  bindUI() {
    const on = (id, fn) => document.getElementById(id).addEventListener('click', (e) => {
      if (e.currentTarget && e.currentTarget.blur) e.currentTarget.blur();
      fn(e);
    });
    on('start-btn', () => this.begin());
    on('mute-btn', () => this.toggleMute());
    on('pause-btn', () => this.togglePause());
    on('resume-btn', () => this.togglePause(false));
    on('restart-btn', () => { this.ui.showPause(false); this.startAct(this.actNum); });
    on('quit-btn', () => this.goTitle());
    on('retry-btn', () => { this.ui.hideGameOver(); this.retry = true; this.startAct(this.actNum); });
    on('gameover-quit', () => this.goTitle());
    on('replay-btn', () => {
      this.ui.hideCredits();
      this.stats = { stamps: 0, hits: 0, forms: 0 };
      this.playTime = 0;
      this.ui.showTitle(true);
      this.goTitle();
    });
  }

  begin() {
    this.audio.init();
    this.audio.play('click');
    this.audio.setMusic('title');
    this.ui.showTitle(false);
    this.runIntro();
  }

  async runIntro() {
    await this.ui.dialogue(this.story.intro);
    this.startAct(1);
  }

  startAct(n) {
    this.cleanupAct();
    this.actNum = n;
    this.ui.hideGameOver();
    this.ui.showPause(false);
    this.ui.hideCredits();
    this.ui.showHUD(true);
    this.paused = false;
    this.overlay = false;
    this.input.joystickEnabled = true;
    const ctx = {
      input: this.input,
      audio: this.audio,
      ui: this.ui,
      story: this.story,
      stats: this.stats,
      isMobile: this.isMobile,
      director: this.director,
      retry: !!this.retry,
      onComplete: () => this.onActComplete(n),
      onFail: () => this.onActFail(n),
    };
    this.retry = false;
    this.act = new ACTS[n - 1](ctx);
    this.ui.banner(ACT_BANNERS[n - 1][0], ACT_BANNERS[n - 1][1]);
    this.act.start();
    if (this.audio.ctx) this.audio.ctx.resume();
  }

  onActComplete(n) {
    if (n === 3) {
      this.overlay = true;
      this.showCredits();
      return;
    }
    this.ui.showHUD(false);
    this.ui.clearBarks();
    const lines = n === 1 ? this.story.act1to2 : this.story.act2to3;
    this.ui.dialogue(lines).then(() => this.startAct(n + 1));
  }

  onActFail(n) {
    this.overlay = true;
    this.ui.clearBarks();
    const fail = [this.story.act1Fail, this.story.act2Fail, this.story.act3Fail][n - 1];
    this.audio.play('sad');
    this.ui.showGameOver(fail.title, fail.line);
  }

  goTitle() {
    this.cleanupAct();
    if (this.ui.blocking) this.ui.finishDialogue();
    this.overlay = false;
    this.paused = false;
    this.ui.showPause(false);
    this.ui.hideGameOver();
    this.ui.hideCredits();
    this.ui.showHUD(false);
    this.ui.setObjective(null);
    this.ui.hideBoss();
    this.ui.clearBarks();
    this.ui.showTitle(true);
    this.audio.setMusic('title');
    this.scene = this.titleScene;
    this.camera = this.titleCamera;
    this.act = null;
  }

  cleanupAct() {
    if (this.act) {
      this.act.dispose();
      this.act = null;
    }
    this.input.joystickEnabled = false;
  }

  showCredits() {
    const rows = [
      { label: 'BARB KOWALSKI', value: 'Courier, Glump Express' },
      { label: 'GARY', value: 'Management (promoted to the void)' },
      { label: 'THE VOID', value: 'Customer of the century' },
      { label: 'CLERK #4,081', value: 'Still waiting' },
      { label: 'STAMPS COLLECTED', value: String(this.stats.stamps), stat: true },
      { label: 'HUGS RECEIVED', value: String(this.stats.hits), stat: true },
      { label: 'FORMS FILED', value: `${this.stats.forms} of 3`, stat: true },
      { label: 'TIME ON THE CLOCK', value: formatClock(this.playTime), stat: true },
      { label: 'GARY', value: '"You\'re late."' },
      { thanks: true, value: 'Delivered with three.js and an unreasonable amount of hope.' },
    ];
    this.audio.setMusic('ending');
    this.ui.showCredits(rows);
  }

  togglePause(force) {
    if (!this.act || this.overlay || this.ui.blocking) return;
    const next = typeof force === 'boolean' ? force : !this.paused;
    if (next === this.paused) return;
    this.paused = next;
    this.ui.showPause(next);
    this.audio.play('click');
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.ui.setMuteLabel(muted);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.titleCamera.aspect = w / h;
    this.titleCamera.updateProjectionMatrix();
    if (this.act) this.act.resize(w, h);
  }

  updateTitle(dt) {
    this._titleT = (this._titleT || 0) + dt;
    const t = this._titleT;
    for (const p of this.titlePlanets) {
      p.position.y = p.userData.baseY + Math.sin(t * 0.4 + p.userData.phase) * 0.6;
      p.rotation.y += dt * p.userData.speed;
      p.rotation.x += dt * p.userData.speed * 0.5;
    }
    if (this.titleEye) {
      this.titleEye.position.x = Math.sin(t * 0.25) * 4;
      this.titleEye.position.y = 3 + Math.cos(t * 0.33) * 0.8;
      this.titleEye.rotation.y = Math.sin(t * 0.5) * 0.15;
    }
    this.titleCamera.position.x = Math.sin(t * 0.08) * 1.6;
    this.titleCamera.position.y = 2 + Math.cos(t * 0.11) * 0.4;
    this.titleCamera.lookAt(0, 2, -10);
  }

  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.input.locked = this.paused || this.overlay || this.ui.blocking;

    if (this.act) {
      if (!this.paused) {
        this.act.update(dt);
        if (!this.overlay) this.playTime += dt;
      }
    } else {
      this.updateTitle(dt);
    }
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }
}

new Game();
