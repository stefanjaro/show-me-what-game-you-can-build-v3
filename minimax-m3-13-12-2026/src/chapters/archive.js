/* ============================================================
   CHAPTER 4 — THE ARCHIVE
   Watch the filing pattern. Repeat it. The archive forgets fast.
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildPillar, neonOutline } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { box, cyl, neon, mat, PAL, rand, randInt, pick, textSprite, textTexture, glowSprite, clamp, damp, tickGrid, TAU } from '../core/util.js';
import { CH4 } from '../story.js';
import { MOODS } from '../core/audio.js';

const GRID = 3;
const CELL = 2.5;
const TOTAL_ROUNDS = 6;

export class ArchiveChapter extends Chapter {
  constructor(game) {
    super(game);
    this.mood = 'tense2';
    this.cells = [];
    this.seq = [];
    this.inputSeq = [];
    this.phase = 'idle';
    this.round = 0;
    this.showT = 0;
    this.showIdx = 0;
    this.pressT = 0;
    this.timeLeft = 0;
    this.erasureZ = -12.4;
    this.misfiled = -1;
    this.finishedRounds = 0;
    this.timerRunning = false;
  }

  async enter() {
    const g = this.root;
    const diff = this.game.difficulty === 'hard' ? 0.8 : 1;
    this.diff = diff;

    const plat = buildPlatform(g, { w: 32, d: 26, cell: 2, base: 0x0d1124, line: 0x31709f, glow: PAL.cyan });
    this.gridMat = plat.gridMat;
    buildWall(g, { w: 32, h: 8, d: 1, x: 0, z: -13.6, color: 0x111a38, accent: PAL.cyan });
    for (let i = -1; i <= 1; i += 2) buildPillar(g, { h: 8, r: 0.6, x: i * 14.5, z: -11, accent: PAL.violet });

    // shelf walls either side
    for (let i = -1; i <= 1; i += 2) {
      for (let s = 0; s < 3; s++) {
        const shelf = box(1.2, 4.4, 7.5, 0x18213f, { pos: [i * 11.5, 2.2, -6 + s * 7.2] });
        g.add(shelf);
        for (let r = 0; r < 4; r++) {
          const row = box(1.4, 0.1, 7.4, 0x2b3760, { pos: [i * 11.5, 0.7 + r * 1.05, -6 + s * 7.2] });
          g.add(row);
        }
      }
    }

    // a low plinth under the filing grid
    const plinth = box(7.6, 0.14, 7.6, 0x1b2440, { pos: [0, 0.07, 0] });
    g.add(plinth);
    g.add(neonOutline(7.8, 7.8, 0.15, PAL.cyan, 0.09, 0.5));

    // folders in a 3x3 grid on the floor
    const start = -((GRID - 1) / 2) * CELL;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const i = r * GRID + c;
        const x = start + c * CELL;
        const z = start + r * CELL;
        const grp = new THREE.Group();
        const cover = box(1.7, 0.34, 1.35, 0x38456f, { pos: [0, 0.17, 0] });
        grp.add(cover);
        const paper = box(1.5, 0.08, 1.15, PAL.paper, { pos: [0, 0.32, 0] });
        grp.add(paper);
        const spine = box(0.24, 0.4, 1.38, PAL.cyan, { pos: [-0.78, 0.19, 0] });
        grp.add(spine);
        const tab = box(0.55, 0.12, 0.36, 0x3a4878, { pos: [0.42, 0.36, 0.5] });
        grp.add(tab);
        const num = new THREE.Mesh(
          new THREE.PlaneGeometry(0.5, 0.5),
          new THREE.MeshBasicMaterial({ map: textTexture(String(i + 1), { color: '#3a4a70', size: 90 }), transparent: true, depthWrite: false, toneMapped: false })
        );
        num.rotation.x = -Math.PI / 2;
        num.position.set(0.36, 0.37, -0.18);
        grp.add(num);
        const glow = glowSprite(PAL.cyan, 2.6, 0);
        glow.position.y = 0.7;
        grp.add(glow);
        grp.position.set(x, 0, z);
        g.add(grp);
        this.cells.push({ i, r, c, x, z, group: grp, cover, paper, glow, spine, num, lit: 0, color: PAL.cyan, trap: false });
      }
    }

    // erasure wall
    this.erasure = new THREE.Group();
    const wall = box(30, 9, 1.2, 0x02030a, { pos: [0, 4.5, 0] });
    this.erasure.add(wall);
    // redaction streaks
    for (let i = 0; i < 22; i++) {
      const streak = box(rand(0.12, 0.4), rand(1.2, 6), 0.08, 0x220011, { material: neon(0x330022, { transparent: true, opacity: 0.8 }), pos: [rand(-14.5, 14.5), rand(1, 7.5), 0.64], cast: false });
      this.erasure.add(streak);
    }
    const edge = box(30, 0.34, 1.3, PAL.red, { material: neon(PAL.red, { transparent: true, opacity: 0.9 }), pos: [0, 0.17, 0], cast: false });
    this.erasure.add(edge);
    const edge2 = box(30, 0.1, 1.3, PAL.red, { material: neon(PAL.red, { transparent: true, opacity: 0.5 }), pos: [0, 0.45, 0], cast: false });
    this.erasure.add(edge2);
    const esign = textSprite('ERASURE', { color: '#ff4d5e', size: 60, scale: 0.02 });
    esign.position.set(0, 6.4, 0.8);
    this.erasure.add(esign);
    this.erasure.position.z = -12.4;
    g.add(this.erasure);

    const sign = textSprite('THE ARCHIVE', { color: '#26e6ff', size: 72, scale: 0.019, stroke: '#02121a' });
    sign.position.set(0, 6.9, -13.1);
    g.add(sign);

    // player
    this.player = new Player(this.game, { speed: 7.4, scale: 1.25 });
    this.player.bounds = { x0: -14.6, x1: 14.6, z0: -11.5, z1: 11.5 };
    this.player.place(0, 7.2);
    g.add(this.player.root);
    this.game.camTarget.set(0, 0, 2);
    this.game.camLook.set(0, 1, 0.5);
    this.game.camOffset.set(0, 13.5, 10.5);

    await this.game.ui.chapterCard(CH4.card.num, CH4.card.title, CH4.card.sub);
    this.game.ui.setChapter('CHAPTER 4 · THE ARCHIVE');
    this.game.ui.setHP(this.game.morale, this.game.maxMorale);
    await this.game.playBeats(CH4.intro);
    this.game.ui.setObjective('Repeat the filing pattern.');
    this.game.audio.setMood(MOODS.tense2);
    this.startRound();
  }

  /* ---------------- rounds ---------------- */
  startRound() {
    this.round++;
    this.seq = [];
    const len = Math.min(GRID * GRID, 2 + this.round);
    let last = -1;
    for (let i = 0; i < len; i++) {
      let n;
      do { n = randInt(0, GRID * GRID); } while (n === last);
      last = n;
      this.seq.push(n);
    }
    this.misfiled = this.round >= 4 ? randInt(0, GRID * GRID) : -1;
    if (this.misfiled >= 0) {
      // the trap must not appear in the sequence — swap it for a free cell
      const hit = this.seq.indexOf(this.misfiled);
      if (hit >= 0) {
        const free = [];
        for (let k = 0; k < GRID * GRID; k++) if (k !== this.misfiled && !this.seq.includes(k)) free.push(k);
        if (free.length) this.seq[hit] = free[randInt(0, free.length)];
        else this.misfiled = -1;
      }
    }
    for (const c of this.cells) {
      c.trap = false;
      c.cover.material.emissive.setHex(0x000000);
      c.cover.material.color.setHex(0x2a3352);
      c.glow.material.opacity = 0;
    }
    this.inputSeq = [];
    this.phase = 'show';
    this.showIdx = 0;
    this.showT = 0.55;
    this.timeLeft = (4.5 + this.seq.length * 1.15) * this.diff;
    this.game.ui.setObjective(`Round ${this.round}/${TOTAL_ROUNDS} \u2014 memorise the pattern (${this.seq.length} steps).`);
    this.game.audio.blip(520, 0.1);
  }

  showStep() {
    const idx = this.seq[this.showIdx];
    const cell = this.cells[idx];
    const isTrap = this.misfiled >= 0 && idx === this.misfiled;
    cell.lit = 1;
    cell.color = isTrap ? PAL.red : PAL.cyan;
    this.game.audio.tone({ freq: isTrap ? 180 : 420 + this.showIdx * 70, type: isTrap ? 'sawtooth' : 'triangle', dur: isTrap ? 0.3 : 0.18, vol: 0.16 });
    if (isTrap) this.game.fx.burst(cell.group.position.clone().setY(0.5), PAL.red, 8, { speed: 2.5, life: 0.35, size: 8 });
  }

  playerPress(idx) {
    if (this.phase !== 'input') return;
    const cell = this.cells[idx];
    if (this.misfiled >= 0 && idx === this.misfiled) {
      this.failRound('MISFILED FILE');
      return;
    }
    cell.lit = 1;
    cell.color = PAL.lime;
    this.game.audio.blip(660 + this.inputSeq.length * 60, 0.14);
    this.game.fx.burst(cell.group.position.clone().setY(0.5), PAL.lime, 8, { speed: 2.5, life: 0.35, size: 8 });
    this.inputSeq.push(idx);
    const k = this.inputSeq.length - 1;
    if (this.inputSeq[k] !== this.seq[k]) { this.failRound('PATTERN MISMATCH'); return; }
    if (this.inputSeq.length === this.seq.length) {
      this.phase = 'done';
      this.finishedRounds++;
      this.game.addCombo();
      const timeBonus = Math.round(this.timeLeft * 22);
      this.game.addScore(140 + timeBonus);
      this.game.audio.victory();
      this.game.ui.toast(`ROUND ${this.round} FILED  +${140 + timeBonus}`, '#9dff3c');
      this.game.ui.setProgress(this.finishedRounds / TOTAL_ROUNDS);
      // the erasure recedes a little when you succeed
      this.erasureZ = Math.max(-12.4, this.erasureZ - 1.0);
      setTimeout(() => {
        if (this.round >= TOTAL_ROUNDS) { this.finish(); }
        else {
          if (this.round === 3) this.game.ui.radio(CH4.events.found.who || 'BEEP-7', CH4.events.found.text, '#26e6ff');
          this.startRound();
        }
      }, 1200);
    }
  }

  failRound(reason) {
    this.phase = 'fail';
    this.game.breakCombo();
    this.game.damage(1);
    this.game.audio.error();
    this.game.fx.shake(0.5, 0.4);
    this.game.ui.toast(reason, '#ff4d5e');
    this.game.fx.ring(this.player.pos.clone().setY(0.1), PAL.red, { from: 0.5, to: 5, life: 0.5 });
    setTimeout(() => {
      if (this.phase !== 'fail') return;
      if (this.round >= TOTAL_ROUNDS) { this.finish(); return; }
      this.startRound();
    }, 1400);
  }

  /* ---------------- update ---------------- */
  update(dt) {
    super.update(dt);
    tickGrid(this.gridMat, this.time);
    const G = this.game;
    if (G.locked) return;

    // player movement
    const mv = this.input.moveVec;
    this.player.update(dt, mv);

    // cells decay
    for (const c of this.cells) {
      c.lit = Math.max(0, c.lit - dt * 2.6);
      const target = c.lit;
      c.glow.material.opacity = target * 0.85;
      c.glow.scale.setScalar(2.2 + target * 0.9);
      c.cover.material.emissive.setHex(c.color);
      c.cover.material.emissiveIntensity = target * 1.5;
      if (c.spine) c.spine.material.color.setHex(target > 0.05 ? c.color : (this.misfiled >= 0 && c.i === this.misfiled ? 0x5a2030 : PAL.cyan));
      c.group.scale.setScalar(1 + target * 0.1);
    }

    if (this.phase === 'show') {
      this.showT -= dt;
      if (this.showT <= 0) {
        this.showIdx++;
        if (this.showIdx >= this.seq.length) {
          this.phase = 'input';
          this.game.ui.setObjective(`Round ${this.round}/${TOTAL_ROUNDS} \u2014 repeat the pattern (${this.seq.length} steps).`);
          this.game.audio.blip(880, 0.12);
        } else {
          this.showStep();
          this.showT = 0.55 / (this.round >= 5 ? 1.35 : 1);
        }
      }
    } else if (this.phase === 'input') {
      this.timeLeft -= dt;
      G.ui.setTimer(Math.max(0, this.timeLeft));
      // the erasure creeps forward
      this.erasureZ += dt * (0.85 + this.round * 0.14);
      if (this.erasureZ > -1.4) { this.failRound('ERASED'); }
      else if (this.timeLeft <= 0) { this.failRound('TIME EXPIRED'); }
    }
    this.erasure.position.z = this.erasureZ;

    // input: click/tap a folder, or stand on it and press USE
    let pressed = -1;
    if (this.input.tap.justDown) {
      const hit = this.pickCell();
      if (hit >= 0) pressed = hit;
    }
    if (this.input.pressed('action')) {
      // nearest cell to the player
      let best = -1, bd = 1.7;
      for (const c of this.cells) {
        const d = Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z);
        if (d < bd) { bd = d; best = c.i; }
      }
      if (best >= 0) pressed = best;
    }
    if (pressed >= 0) this.playerPress(pressed);

    G.camTarget.set(this.player.pos.x * 0.5, 0, this.player.pos.z * 0.45);
    G.camLook.set(this.player.pos.x * 0.35, 1, this.player.pos.z * 0.3);

    this.idleT = (this.idleT || 0) - dt;
    if (this.idleT <= 0) { this.idleT = rand(18, 28); G.ui.radio('BEEP-7', pick(CH4.idle), '#26e6ff'); }
    if (this.round === 3 && !this.flag3) { this.flag3 = true; setTimeout(() => G.ui.radio('BEEP-7', CH4.events.level3.text, '#26e6ff'), 500); }
  }

  pickCell() {
    const G = this.game;
    if (!this._ray) { this._ray = new THREE.Raycaster(); this._ndc = new THREE.Vector2(); }
    this._ndc.set(this.input.tap.x, this.input.tap.y);
    this._ray.setFromCamera(this._ndc, G.camera);
    const hits = this._ray.intersectObjects(this.cells.map((c) => c.cover), false);
    if (hits.length) {
      const p = hits[0].point;
      let best = -1, bd = 1e9;
      for (const c of this.cells) {
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < bd) { bd = d; best = c.i; }
      }
      return best;
    }
    return -1;
  }

  async finish() {
    const G = this.game;
    this.phase = 'done';
    G.ui.hideTimer();
    G.ui.setObjective('Archive indexed.');
    await G.playBeats(CH4.outro);
    G.nextChapter();
  }
}
