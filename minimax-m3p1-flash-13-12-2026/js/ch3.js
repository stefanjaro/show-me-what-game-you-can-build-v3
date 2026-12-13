import * as THREE from 'three';
import { STORY } from './story.js';
import { makeHumanoid, animateHumanoid, makeBlock } from './models.js';
import { clamp, damp, rand } from './util.js';

const BPM = 120;
const SPB = 60 / BPM;          // seconds per beat
const LANE_X = [-1.75, 0, 1.75];
const LANE_COL = [0xff4fd8, 0x3ef2ff, 0xffc23d];
const SPEED = 21;              // world units per second
const HIT_Z = 0;

/* ------------------------------------------------------------------ */
/*  THE MAINSTORY THEME                                                */
/*  One melody. The lyrics are the notes. The notes are the lyrics.   */
/* ------------------------------------------------------------------ */
const PHRASES = [
  { b: 0, t: 'Bri·-an, you are no·-thing', notes: [[0, 0, 0], [1, 1, 3], [2, 2, 5], [3, 0, 7], [4, 1, 3], [5, 2, 0]] },
  { b: 6, t: 'no·-thing at all', notes: [[0, 0, -3], [1, 1, -5], [2, 2, 0], [3, 0, 3]] },
  { b: 10, t: 'you are a·-dor·-ed by none', notes: [[0, 1, 5], [1, 2, 7], [2, 0, 10], [3, 1, 8], [4, 2, 7], [5, 0, 3], [6, 1, 0]] },
  { b: 17, t: 'no·-thing at all', notes: [[0, 2, 3], [1, 0, 5], [2, 1, 7], [3, 2, 5], [5, 0, 3], [6, 1, 0], [7, 2, -3], [8, 0, -5]] },

  { b: 32, t: 'Ma·-in sto·-ry! Ma·-in sto·-ry!', notes: [[0, 0, 12], [1, 1, 15], [2, 2, 12], [3, 0, 10], [4, 1, 12], [5, 2, 15], [6, 0, 12], [7, 1, 10]] },
  { b: 40, t: 'Hold the line, hold the line', notes: [[0, 0, 7], [1, 1, 8], [2, 2, 7], [3, 0, 5], [4, 1, 7], [5, 2, 5]] },
  { b: 48, t: 'The build is not fi·-nal', notes: [[0, 0, 3], [1, 1, 5], [2, 2, 7], [3, 0, 8], [4, 1, 10], [5, 2, 8]] },
  { b: 54, t: 'And nei·-ther are you', notes: [[0, 0, 7], [1, 1, 5], [2, 2, 3], [3, 0, 0], [4, 1, 3]] },

  { b: 64, t: 'Ev·-ery·-thing you loved', notes: [[0, 0, 0], [1, 1, 3], [2, 2, 5], [3, 0, 7], [4, 1, 8]] },
  { b: 72, t: 'was a script, was a line', notes: [[0, 0, 5], [1, 1, 3], [2, 2, 0], [3, 0, -3], [4, 1, -5], [5, 2, -3]] },
  { b: 80, t: 'Ev·-ery·-thing you touched', notes: [[0, 0, 0], [1, 1, 3], [2, 2, 5], [3, 0, 7], [4, 1, 8]] },
  { b: 88, t: 'had a fi·-le name', notes: [[0, 0, 3], [1, 1, 5], [2, 2, 7], [3, 0, 5], [4, 1, 3], [5, 2, 0]] },

  { b: 96, t: 'So strike the beat, strike the beat', notes: [[0, 0, 7], [1, 1, 8], [2, 2, 10], [3, 0, 12], [4, 1, 10], [5, 2, 8], [6, 0, 7]] },
  { b: 104, t: 'break the me·-ta', notes: [[0, 0, 5], [1, 1, 3], [2, 2, 5], [3, 0, 8]] },
  { b: 108, t: 'be the ver·-sion', notes: [[0, 1, 10], [1, 2, 8], [2, 0, 7]] },
  { b: 112, t: 'be the ver·-sion you should be', notes: [[0, 0, 12], [1, 1, 10], [2, 2, 8], [3, 0, 7], [4, 1, 5], [5, 2, 3], [6, 0, 0], [7, 1, 3], [8, 2, 5]] },

  { b: 128, t: 'Ma·-in sto·-ry! Ma·-in sto·-ry!', notes: [[0, 0, 12], [1, 1, 15], [2, 2, 12], [3, 0, 10], [4, 1, 12], [5, 2, 15], [6, 0, 12], [7, 1, 10]] },
  { b: 136, t: 'Ma·-in sto·-ry!', notes: [[0, 0, 7], [1, 1, 10], [2, 2, 12], [3, 0, 15], [4, 1, 12], [5, 2, 10], [6, 0, 8], [7, 1, 7]] },
  { b: 144, t: 'Ma·-in—', notes: [[0, 0, 12], [0.5, 1, 15], [1, 2, 12], [1.5, 0, 10], [2, 1, 12], [2.5, 2, 10], [3, 0, 8]], hold: [[4, 2, 7, 2.0]] },
  { b: 154, t: 'sto·-ry!', notes: [[0, 1, 5, 1.0], [2, 0, 3], [3, 1, 0]] },
];

let PHRASE_INFO = [];

function buildChart() {
  const notes = [];
  PHRASE_INFO = [];
  let id = 0;
  for (const ph of PHRASES) {
    const syls = ph.t.split('·');
    const phNotes = [];
    for (const n of ph.notes) {
      const [beat, lane, pitch, len] = n;
      const note = {
        id: id++, b: ph.b + beat, t: (ph.b + beat) * SPB, lane, pitch,
        syl: '', hit: false, missed: false, judged: 0,
      };
      notes.push(note);
      phNotes.push(note);
    }
    if (ph.hold) {
      for (const h of ph.hold) {
        const [beat, lane, pitch, len] = h;
        const note = {
          id: id++, b: ph.b + beat, t: (ph.b + beat) * SPB, lane, pitch,
          hold: len * SPB, hit: false, missed: false, judged: 0, isHold: true,
        };
        notes.push(note);
        phNotes.push(note);
      }
    }
    // attach syllables to the notes of this phrase, in order
    let si = 0;
    for (const note of phNotes) {
      if (note.isHold) continue;
      if (si < syls.length) { note.syl = syls[si++]; }
    }
    // character ranges of each syllable inside the plain text
    const parts = [];
    let ci = 0;
    for (const s of syls) {
      const start = ci;
      ci += s.length;
      parts.push({ start, end: ci, text: s });
    }
    const plain = ph.t.replace(/·/g, '');
    PHRASE_INFO.push({
      plain, parts, notes: phNotes,
      start: Math.min(...phNotes.map((n) => n.t)) - 0.25,
      end: Math.max(...phNotes.map((n) => n.t)) + 1.1,
    });
  }
  notes.sort((a, b) => a.t - b.t);
  return notes;
}

export class Ch3 {
  constructor(ctx) {
    this.ctx = ctx;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 300);
    this.camera.userData.baseFov = 58;
    this.time = 0;
    this.phase = 'idle';
    this.notes = [];
    this.meshes = new Map();
    this.hp = 100;
    this.score = 0;
    this.hits = 0;
    this.misses = 0;
    this.perfects = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.startAt = 0;
    this.songT = -3;
    this.active = false;
    this.beam = 0;
    this.lastBeat = -1;
    this.eq = [];
    this.hammer = 0;
    this.hammerLane = 1;
  }

  async enter() {
    const { ctx } = this;
    const scene = this.scene;
    ctx.engine.setLook('aces', 1.3);
    scene.background = new THREE.Color(0x0d0820);
    scene.fog = new THREE.Fog(0x140c2c, 40, 120);

    scene.add(new THREE.HemisphereLight(0x8a6ad0, 0x1a1030, 1.5));
    const rim = new THREE.DirectionalLight(0xff4fd8, 2.2);
    rim.position.set(-8, 9, 6);
    scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0x3ef2ff, 1.9);
    rim2.position.set(9, 7, -6);
    scene.add(rim2);
    const rim3 = new THREE.DirectionalLight(0xffc23d, 0.32);
    rim3.position.set(0, 10, -20);
    scene.add(rim3);
    scene.add(new THREE.AmbientLight(0x50407a, 0.8));

    this.buildStage();

    // starfield
    const starGeo = new THREE.BufferGeometry();
    const sp = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      sp[i * 3] = rand(120, -120);
      sp[i * 3 + 1] = rand(60, -6);
      sp[i * 3 + 2] = rand(-140, 20);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.7 })));

    // brian with a hammer
    this.brian = makeHumanoid({ jacket: 0x3a4a6b });
    this.brian.position.set(-6.6, 0, -2.5);
    this.brian.rotation.y = 0.75;
    this.brian.scale.setScalar(0.9);
    scene.add(this.brian);
    const hammer = new THREE.Group();
    const handle = makeBlock(0.12, 1.5, 0.12, 0x8a5a30);
    handle.position.y = -0.5;
    hammer.add(handle);
    const headm = makeBlock(0.75, 0.55, 0.42, 0xcfd4e4);
    headm.position.y = -1.25;
    hammer.add(headm);
    hammer.position.set(0, 1.4, 0);
    this.brian.userData.parts.armR.add(hammer);
    this.hammerG = hammer;

    ctx.ui.showHud(true);
    ctx.ui.showTouch(false);
    ctx.ui.showPads(true);
    ctx.ui.setChapterTag('CH.3 — THE MAINSTORY THEME');
    ctx.ui.setObjective('Hit the notes. 100% of the song is about you.');
    ctx.ui.showLyrics(true);

    await new Promise((res) => ctx.ui.say(STORY.ch3Intro, res));
    this.startSong();
  }

  buildStage() {
    const scene = this.scene;
    // highway
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.3, 150),
      new THREE.MeshStandardMaterial({ color: 0x231a44, roughness: 0.5, metalness: 0.35 })
    );
    road.position.set(0, -0.2, -70);
    road.receiveShadow = true;
    scene.add(road);

    for (let i = 0; i < 3; i++) {
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.02, 150),
        new THREE.MeshBasicMaterial({ color: LANE_COL[i], transparent: true, opacity: 0.6 })
      );
      line.position.set(LANE_X[i] - 0.87, 0, -70);
      scene.add(line);
    }
    // side rails
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.5, 150),
        new THREE.MeshStandardMaterial({ color: 0x3d2b62, roughness: 0.5, emissive: 0x5a2f9a, emissiveIntensity: 1.1 })
      );
      rail.position.set(s * 3.9, 0.1, -70);
      scene.add(rail);
    }

    // hit zones
    this.zones = [];
    for (let i = 0; i < 3; i++) {
      const z = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.05, 0.9),
        new THREE.MeshBasicMaterial({ color: LANE_COL[i], transparent: true, opacity: 0.45 })
      );
      z.position.set(LANE_X[i], 0.02, HIT_Z);
      scene.add(z);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.78, 28),
        new THREE.MeshBasicMaterial({ color: LANE_COL[i], transparent: true, opacity: 0.95, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(LANE_X[i], 0.05, HIT_Z);
      scene.add(ring);
      const l = new THREE.PointLight(LANE_COL[i], 1.8, 10);
      l.position.set(LANE_X[i], 1, HIT_Z);
      scene.add(l);
      this.zones.push({ zone: z, ring, light: l });
    }
    // hit line
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.08, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 })
    );
    bar.position.set(0, 0.06, HIT_Z);
    scene.add(bar);

    // equalizer towers
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 11; i++) {
        const h = 0.4 + Math.random() * 0.8;
        const bar = makeBlock(0.42, h, 0.42, 0x4a3478, { roughness: 0.4 });
        bar.material.emissive = new THREE.Color(LANE_COL[i % 3]);
        bar.material.emissiveIntensity = 0.9;
        bar.position.set(side * (5.6 + (i % 2) * 0.6), h / 2, -4 - i * 4.5);
        scene.add(bar);
        this.eq.push({ bar, base: h, phase: Math.random() * 6 });
      }
    }
  }

  startSong() {
    const { audio, ui } = this.ctx;
    this.notes = buildChart();
    this.lastNoteT = this.notes.reduce((m, n) => Math.max(m, n.t), 0);
    this.startAt = audio.now() + 1.6;
    audio.stopMusic();
    audio.playMusic('ch3', 1.6);
    audio.startChart(this.notes, { wave: 'square', vol: 0.15 }, 1.6);
    this.phase = 'play';
    this.songT = -1.6;
    ui.setStats([
      { icon: '❤️', type: 'hp', value: this.hp, max: 100 },
      { icon: '⭐', value: '0' },
      { icon: '🎯', value: '0/0' },
    ]);
  }

  update(dt, t) {
    this.time = t;
    if (this.phase === 'idle') return;
    const { audio, ui, input } = this.ctx;

    if (this.phase === 'play') {
      this.songT = audio.now() - this.startAt;
      this.updateNotes(dt);
      this.handleInput();
      if (this.songT > this.lastNoteT + 1.4) { this.finish(); }
    } else {
      this.songT = audio.now() - this.startAt;
      this.updateNotes(dt);
    }
    this.updateVisuals(dt, t);
    this.updateHud();
  }

  handleInput() {
    const { input, audio, ui } = this.ctx;
    for (let lane = 0; lane < 3; lane++) {
      const pressed = input.pressed('lane' + lane) || input.pressed(['KeyA', 'KeyS', 'KeyD'][lane]);
      if (pressed) this.judge(lane);
    }
  }

  judge(lane) {
    const { audio, ui } = this.ctx;
    this.hammer = 1;
    this.hammerLane = lane;
    let best = null, bd = 1e9;
    for (const n of this.notes) {
      if (n.lane !== lane || n.hit || n.missed) continue;
      const d = Math.abs(n.t - this.songT);
      if (d < bd && d < 0.26) { bd = d; best = n; }
    }
    const z = this.zones[lane];
    if (best) {
      best.hit = true;
      best.judged = 1;
      const perfect = bd < 0.1;
      if (perfect) { this.perfects++; this.score += 120; this.hp = Math.min(100, this.hp + 1.5); }
      else { this.score += 60; this.hp = Math.min(100, this.hp + 0.7); }
      this.hits++;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      audio.sfx(perfect ? 'noteGood' : 'note');
      this.flashZone(lane, perfect);
      ui.popLane(lane, perfect ? 'PERFECT' : 'GOOD');
    } else {
      this.combo = 0;
      this.hp -= 4;
      audio.sfx('noteBad');
      ui.popLane(lane, 'MISS');
      if (this.hp <= 0) this.fail();
    }
  }

  flashZone(lane, perfect) {
    const z = this.zones[lane];
    z.ring.material.opacity = 1;
    z.light.intensity = perfect ? 3.2 : 2.2;
    for (const p of this.particlePool(lane)) {
      p.mesh.position.set(LANE_X[lane], 0.4, HIT_Z);
      p.life = 0.6;
      p.vel.set(rand(6, -6), rand(7, 2), rand(6, -6));
      p.mesh.visible = true;
    }
  }

  particlePool(lane) {
    if (!this._parts) this._parts = [];
    while (this._parts.length < 24) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 0.16),
        new THREE.MeshBasicMaterial({ color: LANE_COL[lane] })
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this._parts.push({ mesh, life: 0, vel: new THREE.Vector3() });
    }
    return this._parts;
  }

  updateNotes(dt) {
    // spawn / position note meshes
    for (const n of this.notes) {
      if (this.autoplay && !n.hit && !n.missed && this.songT >= n.t - 0.012) {
        this.judge(n.lane);
      }
      let m = this.meshes.get(n.id);
      if (!m) {
        const geo = n.isHold
          ? new THREE.BoxGeometry(1.3, 0.26, 0.5 + n.hold * SPEED)
          : new THREE.BoxGeometry(1.3, 0.26, 0.5);
        const mat = new THREE.MeshStandardMaterial({
          color: LANE_COL[n.lane], emissive: LANE_COL[n.lane], emissiveIntensity: 1.9,
          roughness: 0.25, metalness: 0.1,
        });
        m = new THREE.Mesh(geo, mat);
        this.scene.add(m);
        this.meshes.set(n.id, m);
      }
      const z = HIT_Z + (n.t - this.songT) * SPEED;
      const y = 0.34 + (n.pitch + 6) * 0.035;
      m.position.set(LANE_X[n.lane], y, z);
      m.rotation.y = n.pitch * 0.12;
      const visible = z < 12 && z > -120;
      m.visible = visible && !n.hit;
      if (n.hit) { m.scale.set(1, 0.2, 1); }
      // miss detection
      if (!n.hit && !n.missed && n.t < this.songT - 0.24) {
        n.missed = true;
        this.misses++;
        this.combo = 0;
        this.hp -= 7;
        this.ctx.audio.sfx('noteBad');
        this.ctx.ui.flash(0.12, '#ff2d55');
        if (this.hp <= 0) this.fail();
      }
    }
    // particles
    if (this._parts) {
      for (const p of this._parts) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.vel.y -= 14 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 8;
        p.mesh.scale.setScalar(Math.max(0.01, p.life / 0.6));
        if (p.life <= 0) p.mesh.visible = false;
      }
    }
  }

  updateVisuals(dt, t) {
    // beat pulse
    const beat = Math.floor(this.songT / SPB);
    if (beat !== this.lastBeat) {
      this.lastBeat = beat;
      this.beam = 1;
      for (const z of this.zones) {
        z.ring.scale.setScalar(1 + 0.18);
      }
    }
    this.beam = Math.max(0, this.beam - dt * 3.2);

    for (const z of this.zones) {
      z.ring.material.opacity = damp(z.ring.material.opacity, 0.45 + this.beam * 0.55, 8, dt);
      z.ring.scale.setScalar(damp(z.ring.scale.x, 1 + this.beam * 0.15, 10, dt));
      z.light.intensity = damp(z.light.intensity, 0.8 + this.beam * 1.4, 8, dt);
    }
    // equalizer
    for (const e of this.eq) {
      const k = 0.5 + 0.5 * Math.sin(t * 4 + e.phase);
      const target = e.base * (0.7 + k * 0.9 + this.beam * 0.5);
      e.bar.scale.y = damp(e.bar.scale.y, target / e.base, 12, dt);
      e.bar.material.emissiveIntensity = 0.35 + k * 0.6 + this.beam * 0.4;
    }
    // brian hammer
    this.hammer = Math.max(0, this.hammer - dt * 4.5);
    const aim = (this.hammerLane - 1) * 0.35;
    this.hammerG.rotation.z = damp(this.hammerG.rotation.z, aim, 14, dt);
    this.hammerG.rotation.x = -0.4 + this.hammer * 1.9;
    animateHumanoid(this.brian, dt, { speed: 0, t, attack: this.hammer * 0.9 });

    // camera sway
    this.camera.position.x = damp(this.camera.position.x, Math.sin(t * 0.7) * 0.3, 3, dt);
    const ds = this.ctx.engine.camDistScale || 1;
    this.camera.position.y = damp(this.camera.position.y, 3.6 * ds + this.beam * 0.2, 5, dt);
    this.camera.position.z = damp(this.camera.position.z, 8.6 * ds, 5, dt);
    this.camera.lookAt(0, 0.4, -14 * ds);

    // lyrics
    let cur = null;
    for (const ph of PHRASE_INFO) {
      if (this.songT >= ph.start && this.songT <= ph.end) cur = ph;
    }
    if (cur) {
      let idx = -1;
      for (let i = 0; i < cur.notes.length; i++) if (this.songT >= cur.notes[i].t) idx = i;
      const part = idx >= 0 ? cur.parts[idx] : null;
      this.ctx.ui.setLyric(cur.plain, cur.parts, part ? part.start : -1);
    } else {
      this.ctx.ui.setLyric('', [], -1);
    }
  }

  updateHud() {
    const total = this.notes.length;
    this.ctx.ui.setStats([
      { icon: '❤️', type: 'hp', value: Math.max(0, Math.round(this.hp)), max: 100 },
      { icon: '⭐', value: `${this.score}` },
      { icon: '🎯', value: `${this.hits}/${total}` },
    ]);
    this.ctx.ui.setCombo(this.combo);
  }

  async fail() {
    if (this.phase !== 'play') return;
    this.phase = 'failed';
    this.ctx.audio.stopMusic();
    this.ctx.audio.stopChart();
    this.ctx.ui.flash(0.9, '#ff0022');
    this.ctx.ui.banner('GAME OVER', 'the song was not about you after all');
    this.ctx.ui.setCombo(0);
    await new Promise((r) => setTimeout(r, 2400));
    if (this.phase !== 'failed') return;
    this.hp = 100; this.score = 0; this.hits = 0; this.misses = 0; this.perfects = 0; this.combo = 0;
    this.meshes.forEach((m) => { this.scene.remove(m); });
    this.meshes.clear();
    this.notes.forEach((n) => { n.hit = false; n.missed = false; });
    this.startSong();
  }

  async finish() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.ctx.audio.stopChart();
    const total = this.notes.length;
    const acc = total ? (this.hits / total) * 100 : 0;
    let grade = 'D';
    if (acc >= 95) grade = 'S';
    else if (acc >= 88) grade = 'A';
    else if (acc >= 75) grade = 'B';
    else if (acc >= 60) grade = 'C';
    this.ctx.ui.banner(`GRADE ${grade}`, `${this.hits}/${total} notes · ${this.score} points`);
    this.ctx.audio.sfx('win');
    this.ctx.ui.setCombo(0);
    this.ctx.ui.showLyrics(false);
    this.ctx.save.flags.rhythmGrade = grade;
    this.ctx.save.stats.notesHit = this.hits;
    await new Promise((r) => setTimeout(r, 2600));
    await new Promise((res) => this.ctx.ui.say(STORY.ch3Outro, res));
    this.ctx.game.completeChapter(3);
  }

  exit() {
    this.ctx.audio.stopChart();
    this.ctx.audio.stopMusic();
    this.ctx.ui.setCombo(0);
    this.ctx.ui.showLyrics(false);
    this.ctx.ui.showPads(false);
  }
}
