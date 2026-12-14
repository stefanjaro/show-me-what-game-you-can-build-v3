/* ============================================================
   FILE THE UNIVERSE — main shell
   ============================================================ */
import * as THREE from 'three';
import { Input } from './core/input.js';
import { AudioEngine, MOODS } from './core/audio.js';
import { UI } from './core/ui.js';
import { FX } from './core/fx.js';
import { Chapter } from './core/chapter.js';
import { PAL, clamp, damp, tickGrid, rand, glowSprite } from './core/util.js';
import { makePerson } from './core/character.js';
import { PROLOGUE, EPILOGUE, rankFor, HANDBOOK } from './story.js';

import { ReceptionChapter } from './chapters/reception.js';
import { MailroomChapter } from './chapters/mailroom.js';
import { FloorChapter } from './chapters/floor.js';
import { ArchiveChapter } from './chapters/archive.js';
import { BoardroomChapter } from './chapters/boardroom.js';
import { AuditChapter } from './chapters/audit.js';
import { EpilogueChapter } from './chapters/epilogue.js';

const CHAPTERS = [ReceptionChapter, MailroomChapter, FloorChapter, ArchiveChapter, BoardroomChapter, AuditChapter, EpilogueChapter];

class Game {
  constructor() {
    this.container = document.getElementById('scene');
    this.isTouch = (navigator.maxTouchPoints || 0) > 0 || matchMedia('(pointer: coarse)').matches;
    this.difficulty = 'standard';
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.morale = 5;
    this.maxMorale = 5;
    this.locked = false;
    this.paused = false;
    this.dead = false;
    this.stats = { files: 0, accuracy: 0, hits: 0, shots: 0, perfect: 0, dodges: 0, cards: 0, time: 0 };
    this.startTime = 0;
    this.chapterIndex = -1;
    this.chapter = null;
    this.camTarget = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 20, 14);
    this.camOffset = new THREE.Vector3(0, 19.5, 13.5);
    this.camDist = 1;
    this._shake = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._t = 0;
    this.timeScale = 1;
    this.attract = null;
    this.titleMode = true;
    this._token = 0;
  }

  /* ============================================================
     boot
     ============================================================ */
  init() {
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isTouch,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.isTouch ? 1.75 : 2));
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.domElement.setAttribute('id', 'gl');
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060e);
    scene.fog = new THREE.FogExp2(0x050813, 0.021);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.5, 400);
    this.camera.position.set(0, 20, 14);
    this.camera.lookAt(0, 0, 0);

    // lights
    const hemi = new THREE.HemisphereLight(0x3b5090, 0x0a0f22, 1.05);
    scene.add(hemi);
    const amb = new THREE.AmbientLight(0x8899cc, 0.35);
    scene.add(amb);
    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(14, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.isTouch ? 1024 : 2048, this.isTouch ? 1024 : 2048);
    const sc = sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);
    this.sun = sun;

    const p1 = new THREE.PointLight(PAL.pink, 1.0, 46, 2);
    p1.position.set(-16, 7, -12);
    scene.add(p1);
    const p2 = new THREE.PointLight(PAL.cyan, 0.9, 46, 2);
    p2.position.set(16, 7, 14);
    scene.add(p2);
    this.p1 = p1; this.p2 = p2;

    // void backdrop
    const skyGeo = new THREE.SphereGeometry(190, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(0x0b1030) }, uBot: { value: new THREE.Color(0x02030a) } },
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uTop; uniform vec3 uBot; varying float vY; void main(){ float t = clamp(vY/190.0*0.5+0.5,0.0,1.0); gl_FragColor = vec4(mix(uBot,uTop,pow(t,1.6)),1.0); }',
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    scene.add(this.sky);

    // systems
    this.input = new Input();
    this.audio = new AudioEngine();
    this.ui = new UI(this.input);
    this.fx = new FX(scene, this.camera);

    if (this.isTouch) {
      this.ui.showTouch(true);
      this.input.attachTouch(
        document.getElementById('stick-zone'),
        document.getElementById('stick-base'),
        document.getElementById('stick-knob'),
        {
          fire: document.getElementById('tb-fire'),
          act: document.getElementById('tb-act'),
          dash: document.getElementById('tb-dash'),
        }
      );
    }
    addEventListener('resize', () => this.resize());
    addEventListener('gamepadconnected', (e) => this.input.setPad(e.gamepad.gamepad));
    addEventListener('gamepaddisconnected', () => this.input.setPad(null));

    this.clock = new THREE.Clock();
    this.buildAttract();
    this.wireUI();
    this.loop();
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  /** world-space point under the mouse (on the ground plane) */
  aimWorldPoint(out) {
    if (!this._ray) {
      this._ray = new THREE.Raycaster();
      this._plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this._ndc = new THREE.Vector2();
    }
    this._ndc.set(this.input.mouse.x, this.input.mouse.y);
    this._ray.setFromCamera(this._ndc, this.camera);
    const hit = this._ray.ray.intersectPlane(this._plane, out);
    if (!hit) out.set(0, 0, 0);
    return out;
  }

  /** world-space point under the mouse on a vertical plane facing the camera */
  aimWorldPointOn(out, z) {
    if (!this._ray) {
      this._ray = new THREE.Raycaster();
      this._ndc = new THREE.Vector2();
    }
    this._ndc.set(this.input.mouse.x, this.input.mouse.y);
    this._ray.setFromCamera(this._ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z);
    const hit = this._ray.ray.intersectPlane(plane, out);
    if (!hit) out.set(0, 2, z);
    return out;
  }

  /* ============================================================
     title / attract scene
     ============================================================ */
  buildAttract() {
    const g = new THREE.Group();
    const gm = new THREE.MeshStandardMaterial({ color: 0x0a0f22, roughness: 0.8, metalness: 0.1 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(34, 40), gm);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(16, 0.06, 6, 80), new THREE.MeshBasicMaterial({ color: PAL.cyan, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(24, 0.04, 6, 80), new THREE.MeshBasicMaterial({ color: PAL.pink, toneMapped: false }));
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.03;
    g.add(ring2);

    // cubicle forest
    for (let i = 0; i < 26; i++) {
      const a = rand(0, Math.PI * 2);
      const r = 9 + rand(0, 22);
      const c = rand() > 0.5 ? PAL.cyan : PAL.pink;
      const m = new THREE.Group();
      const h = rand(1.8, 3.2);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, rand(2, 4)), new THREE.MeshStandardMaterial({ color: 0x141b33, roughness: 0.8, flatShading: true }));
      wall.position.y = h / 2;
      wall.castShadow = true;
      m.add(wall);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 3), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      trim.position.y = h * 0.8;
      m.add(trim);
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.rotation.y = rand(0, Math.PI);
      g.add(m);
    }

    // the intern
    const kev = makePerson({ shirt: PAL.shirt, pants: 0x2b3358, accent: PAL.pink, tie: true, badge: true, visor: false });
    kev.group.position.set(-6.4, 0, 5.2);
    kev.group.scale.setScalar(1.7);
    kev.group.rotation.y = 0.7;
    g.add(kev.group);
    this.attractKevin = kev;
    const kevGlow = glowSprite(PAL.pink, 5, 0.25);
    kevGlow.position.set(-6.4, 1.4, 5.2);
    g.add(kevGlow);

    const desk = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.8), new THREE.MeshStandardMaterial({ color: 0x2a3352, roughness: 0.6, flatShading: true }));
    top.position.y = 0.92; top.castShadow = true; top.receiveShadow = true;
    desk.add(top);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06), new THREE.MeshBasicMaterial({ color: PAL.cyan, toneMapped: false }));
    scr.position.set(0, 1.3, -0.2); scr.rotation.x = -0.25;
    desk.add(scr);
    desk.position.set(0, 0, 3.2);
    desk.rotation.y = Math.PI;
    g.add(desk);

    // floating paperwork
    this.attractPapers = [];
    for (let i = 0; i < 26; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), new THREE.MeshStandardMaterial({ color: PAL.paper, roughness: 0.9, side: THREE.DoubleSide }));
      p.position.set(rand(-14, 14), rand(1, 9), rand(-14, 14));
      p.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      g.add(p);
      this.attractPapers.push({ m: p, vy: rand(0.1, 0.5), spin: rand(-0.6, 0.6) });
    }

    this.scene.add(g);
    this.attract = g;
  }

  updateAttract(dt) {
    this._t += dt;
    const a = this._t * 0.1;
    this.camera.position.set(Math.sin(a) * 14 - 1.5, 9.5 + Math.sin(a * 0.7) * 1.8, Math.cos(a) * 14 + 4);
    this.camera.lookAt(-2.2, 3.4, 1.2);
    this.attractKevin.update(dt, 0, false);
    for (const p of this.attractPapers) {
      p.m.position.y += p.vy * dt;
      p.m.rotation.x += p.spin * dt * 0.6;
      p.m.rotation.z += p.spin * dt * 0.4;
      if (p.m.position.y > 10) p.m.position.y = 0.6;
    }
  }

  /* ============================================================
     UI wiring
     ============================================================ */
  wireUI() {
    const loader = document.getElementById('loader');
    const note = document.getElementById('loader-note');
    let li = Math.floor(Math.random() * HANDBOOK.length);
    const cycle = setInterval(() => { li = (li + 1) % HANDBOOK.length; note.textContent = HANDBOOK[li]; }, 1600);
    setTimeout(() => { loader.classList.add('out'); setTimeout(() => loader.remove(), 600); }, 400);
    setTimeout(() => clearInterval(cycle), 900);

    document.getElementById('btn-start').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setMood(MOODS.lobby);
      this.start();
    });
    document.getElementById('btn-help').addEventListener('click', () => {
      document.getElementById('help-panel').classList.toggle('hidden');
    });
    document.querySelectorAll('.diff-btn').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach((x) => x.classList.remove('sel'));
        b.classList.add('sel');
        this.difficulty = b.dataset.diff;
        this.audio.click();
      });
    });
    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-resume').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-restart-ch').addEventListener('click', () => { this.togglePause(); this.retryChapter(); });
    document.getElementById('btn-quit').addEventListener('click', () => { this.togglePause(); this.toTitle(); });
    document.getElementById('btn-retry').addEventListener('click', () => { this.ui.hideDeath(); this.retryChapter(); });
    document.getElementById('btn-death-quit').addEventListener('click', () => { this.ui.hideDeath(); this.toTitle(); });
    document.getElementById('btn-again').addEventListener('click', () => { this.ui.hideEnd(); this.toTitle(); });
    document.getElementById('btn-teaser').addEventListener('click', () => { document.getElementById('end-screen').classList.add('hidden'); document.getElementById('teaser-screen').classList.remove('hidden'); });
    document.getElementById('btn-teaser-back').addEventListener('click', () => { document.getElementById('teaser-screen').classList.add('hidden'); document.getElementById('end-screen').classList.remove('hidden'); });
    const sb = document.getElementById('btn-sound');
    sb.addEventListener('click', () => {
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
      sb.textContent = this.muted ? '✕' : '♪';
    });
  }

  /* ============================================================
     flow
     ============================================================ */
  start() {
    this.titleMode = false;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.morale = this.maxMorale = 5;
    this.stats = { files: 0, accuracy: 0, hits: 0, shots: 0, perfect: 0, dodges: 0, cards: 0, time: 0 };
    this.startTime = performance.now();
    this.dead = false;
    const ts = document.getElementById('title-screen');
    ts.classList.add('out');
    setTimeout(() => ts.classList.add('hidden'), 520);
    this.attract.visible = false;
    this.ui.showHUD(true);
    this.ui.setScore(0);
    this.ui.setCombo(0);
    this.ui.setChapter('PROLOGUE');
    this.loadChapter(-1, () => this.runPrologue());
  }

  async runPrologue() {
    const token = this._token;
    await this.playBeats(PROLOGUE, token);
    if (token !== this._token) return;
    if (this._pendingSkip != null) {
      const t = this._pendingSkip;
      this._pendingSkip = null;
      await this.loadChapter(t);
      return;
    }
    await this.loadChapter(0);
  }

  toTitle() {
    this._token++;
    this.ui.cancelPending();
    this.titleMode = true;
    if (this.chapter) { this.chapter.exit(); this.chapter = null; }
    this.attract.visible = true;
    this.ui.showHUD(false);
    this.ui.hideDeath();
    this.ui.hideEnd();
    this.ui.hideHP();
    this.ui.hideTimer();
    document.getElementById('title-screen').classList.remove('hidden', 'out');
    this.audio.setMood(null);
  }

  async loadChapter(index, done) {
    if (this.chapter) { this.chapter.exit(); this.chapter = null; }
    this.chapterIndex = index;
    if (done) { done(); return; }
    const Ch = CHAPTERS[index];
    const ch = new Ch(this);
    this.chapter = ch;
    this.scene.add(ch.root);
    this.chapterSnapshot = { score: this.score, morale: this.morale, combo: this.combo };
    try {
      await ch.enter();
    } catch (err) {
      console.error('CHAPTER ENTER FAILED', err);
      this.gameOver('Something in the paperwork went very wrong.', 'SYSTEM ERROR');
    }
  }

  nextChapter() {
    this.loadChapter(this.chapterIndex + 1);
  }

  /** dev helper: jump straight to a chapter */
  async skipTo(index) {
    this._token++;
    this.morale = this.maxMorale;
    this.ui.cancelPending();
    await this.loadChapter(index);
  }

  retryChapter() {
    this.dead = false;
    this.locked = false;
    this.combo = 0;
    this.ui.setCombo(0);
    if (this.chapterSnapshot) {
      this.score = this.chapterSnapshot.score;
      this.morale = this.chapterSnapshot.morale;
      this.ui.setScore(this.score);
    }
    this.loadChapter(this.chapterIndex);
  }

  async playBeats(beats, token = null) {
    for (const b of beats) {
      if (token !== null && token !== this._token) return;
      if (b.t === 'narrate') await this.ui.narrate(b.text);
      else if (b.t === 'say') await this.ui.say(b.who, b.text, { color: b.color });
      else if (b.t === 'tip') this.ui.toast(b.text, b.color);
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  /* ============================================================
     scoring / state
     ============================================================ */
  addScore(n) {
    this.score += n;
    this.ui.setScore(this.score);
  }
  addCombo() {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.ui.setCombo(this.combo);
    if (this.combo >= 3) this.addScore(this.combo * 10);
  }
  breakCombo() {
    this.combo = 0;
    this.ui.setCombo(0);
  }
  damage(n = 1) {
    if (this.dead) return;
    this.morale -= n;
    this.breakCombo();
    this.ui.setHP(Math.max(0, this.morale), this.maxMorale);
    this.fx.damageFlash();
    this.fx.shake(0.5, 0.35);
    this.audio.hurt();
    if (this.morale <= 0) {
      this.morale = 0;
      this.gameOver('Your morale has been entirely filed away.');
    }
  }
  gameOver(sub, title = 'TERMINATED') {
    if (this.dead) return;
    this.dead = true;
    this.audio.fail();
    this.fx.shake(0.9, 0.7);
    this.ui.showDeath(title, sub);
  }

  togglePause() {
    if (this.titleMode || this.dead) return;
    this.paused = !this.paused;
    this.ui.showPause(this.paused);
    if (this.paused) this.audio.setMood(null);
    else if (this.chapter && this.chapter.mood) this.audio.setMood(MOODS[this.chapter.mood]);
  }

  /* ============================================================
     loop
     ============================================================ */
  loop() {
    requestAnimationFrame(() => this.loop());
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05) * (this.timeScale || 1);
    this._t += dt;

    this.input.update();

    if (this.input.pressed('pause') && !this.titleMode && !this.dead) this.togglePause();

    if (this.titleMode) {
      this.updateAttract(dt);
      this.fx.update(dt);
    } else if (!this.paused && !this.dead) {
      const hs = this.fx.hitStop;
      if (hs > 0) { this.fx.hitStop = Math.max(0, hs - dt); }
      else if (this.chapter) {
        this.locked = this.ui.busy;
        this.chapter.update(dt);
        this.stats.time += dt;
      }
      this.fx.update(dt);
    }

    // camera
    if (!this.titleMode) this.updateCamera(dt);

    // sun follows player for consistent shadows
    if (this.camTarget) {
      this.sun.position.set(this.camTarget.x + 14, 26, this.camTarget.z + 12);
      this.sun.target.position.copy(this.camTarget);
      this.sun.target.updateMatrixWorld();
    }

    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  updateCamera(dt) {
    const portrait = innerHeight > innerWidth;
    const targetFov = portrait ? 66 : 48;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
    const k = this.camDist * (portrait ? 1.06 : 1);
    const desired = this.camTarget.clone().add(this.camOffset.clone().multiplyScalar(k));
    this.camPos.lerp(desired, 1 - Math.exp(-4.2 * dt));
    this.fx.shakeOffset(this._shake);
    this.camera.position.copy(this.camPos).add(this._shake);
    this._look.lerp(this.camLook, 1 - Math.exp(-6 * dt));
    this.camera.lookAt(this._look);
  }
}

const game = new Game();
window.__game = game;
game.init();
