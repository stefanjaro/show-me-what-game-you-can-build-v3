/* ============================================================
   CHAPTER 1 — RECEPTION
   Carry the folder. File the folder. Do not think about it.
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildWindow, buildDesk, buildPillar } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { makeVisitor } from '../core/character.js';
import { box, cyl, neon, mat, PAL, rand, randInt, pick, textSprite, textTexture, glowSprite, badgeTexture, clamp, damp, tickGrid, TAU, flatLabel } from '../core/util.js';
import { CH1 } from '../story.js';

const DECK = [
  { id: 'A', color: PAL.cyan, hex: '#26e6ff', label: 'INTAKE' },
  { id: 'B', color: PAL.pink, hex: '#ff2e88', label: 'ESCALATION' },
  { id: 'C', color: PAL.amber, hex: '#ffb020', label: 'OTHER' },
];

const QUIPS = [
  'Form G-7. For the dragon. Yes, really.',
  'I wish to file a complaint about the sun.',
  'Is this the desk for appeals against physics?',
  'My universe ended on a Tuesday. I have paperwork.',
  'I am a tourist. My timeline is closed.',
  'Please advise: does eternity count as overtime?',
  'I have brought a small god. It is in the bag.',
  'My paperwork was eaten. It was a very hungry filing system.',
];

export class ReceptionChapter extends Chapter {
  constructor(game) {
    super(game);
    this.total = 14;
    this.processed = 0;
    this.visitors = [];
    this.carrying = null;
    this.mood = 'lobby';
    this.spawnTimer = 0.6;
    this.slotBusy = [false, false, false];
    this.nextSlot = 0;
    this.eventFlags = {};
    this.idleTimer = 0;
  }

  async enter() {
    const g = this.root;
    const diff = this.game.difficulty === 'hard' ? 0.8 : 1;
    this.diff = diff;

    const plat = buildPlatform(g, { w: 34, d: 28, cell: 2, base: 0x0d1226, line: 0x2f6cb4, glow: PAL.cyan });
    this.gridMat = plat.gridMat;

    // back wall + signage
    buildWall(g, { w: 34, h: 8, d: 1, x: 0, z: -14, color: 0x121834, accent: PAL.pink });
    const sign = textSprite('RECEPTION', { color: '#ff2e88', size: 92, scale: 0.026, stroke: '#12030c' });
    sign.position.set(0, 6.3, -13.4);
    g.add(sign);

    // service windows
    this.windows = [];
    DECK.forEach((d, i) => {
      const x = (i - 1) * 10;
      const win = buildWindow(g, { w: 4.4, h: 3.4, x, z: -12.4, color: d.color });
      const glass = win.userData.glass;
      const rim = win.userData.rim;
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(d.id, d.hex, '#05070f'), transparent: true, depthWrite: false, toneMapped: false }));
      badge.scale.set(1.15, 1.15, 1);
      badge.position.set(x, 5.35, -11.6);
      g.add(badge);
      const lab = textSprite(d.label, { color: d.hex, size: 44, scale: 0.016 });
      lab.position.set(x, 4.35, -11.4);
      g.add(lab);
      // light above window
      const lamp = new THREE.PointLight(d.color, 0.85, 14, 2);
      lamp.position.set(x, 4.2, -10);
      g.add(lamp);
      const glow = glowSprite(d.color, 5.5, 0.32);
      glow.position.set(x, 1.9, -11.6);
      g.add(glow);
      this.windows.push({ ...d, x, z: -11.6, badge, glass, rim, lamp, glow, labelSprite: lab });
    });

    // side pillars
    for (let i = -1; i <= 1; i += 2) {
      buildPillar(g, { h: 8, r: 0.75, x: i * 15.5, z: -11.5, accent: PAL.violet });
      buildPillar(g, { h: 7, r: 0.6, x: i * 15.5, z: 7, accent: PAL.violet });
    }

    // entrance markers (kept low so they never occlude the player)
    for (let i = -1; i <= 1; i += 2) {
      const post = box(0.55, 2.6, 0.55, 0x141b34, { pos: [i * 8.5, 1.3, 12.4] });
      g.add(post);
      const cap = box(0.75, 0.12, 0.75, PAL.violet, { material: neon(PAL.violet), pos: [i * 8.5, 2.65, 12.4], cast: false });
      g.add(cap);
    }
    g.add(flatLabel(g, 'ENTRANCE', 0, 11.4, '#a56bff', 4.2, 0));
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 4), neon(PAL.violet, { transparent: true, opacity: 0.55 }));
    arrow.rotation.x = Math.PI;
    arrow.position.set(0, 0.6, 10.4);
    g.add(arrow);

    // floor decals: queue marks
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 24), new THREE.MeshBasicMaterial({ color: PAL.violet, transparent: true, opacity: 0.35, toneMapped: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set((i - 1) * 7, 0.03, 4.6);
      g.add(m);
    }
    g.add(flatLabel(g, 'WAIT HERE', 0, 8.2, '#a56bff', 3.4, 0));

    // props
    buildDesk(g, { w: 3.2, d: 1.6, x: -13.5, z: 2, rotY: Math.PI / 2, accent: PAL.cyan });
    buildDesk(g, { w: 3.2, d: 1.6, x: 13.5, z: 2, rotY: -Math.PI / 2, accent: PAL.pink });
    // plant
    const pot = cyl(0.45, 0.32, 0.6, 0x2a3352, 10, { pos: [12.4, 0.3, -7] });
    g.add(pot);
    for (let i = 0; i < 6; i++) {
      const leaf = box(0.2, 1.4, 0.45, 0x1f7a55, { pos: [12.4 + rand(-0.3, 0.3), 1.1, -7 + rand(-0.3, 0.3)], rot: [rand(-0.4, 0.4), rand(0, 3), rand(-0.5, 0.5)] });
      g.add(leaf);
    }
    // hanging light panels
    for (let i = 0; i < 4; i++) {
      const p = box(5, 0.12, 1.2, 0x1b2440, { pos: [(i % 2 ? 8 : -8), 7.4, -7 + i * 5.5], cast: false });
      g.add(p);
      const l = box(4.7, 0.06, 0.9, PAL.white, { material: neon(PAL.white, { transparent: true, opacity: 0.75 }), pos: [(i % 2 ? 8 : -8), 7.32, -7 + i * 5.5], cast: false });
      g.add(l);
    }

    // player
    this.player = new Player(this.game, { speed: 8.0, scale: 1.3 });
    this.player.bounds = { x0: -15.4, x1: 15.4, z0: -12.6, z1: 13.2 };
    this.player.place(0, 9);
    g.add(this.player.root);
    this.game.camTarget.set(0, 0, 4);
    this.game.camLook.set(0, 1, 2);
    this.game.camOffset.set(0, 15, 12.5);

    // card + intro
    await this.game.ui.chapterCard(CH1.card.num, CH1.card.title, CH1.card.sub);
    this.game.ui.setChapter('CHAPTER 1 · RECEPTION');
    await this.game.playBeats(CH1.intro);
    this.game.ui.setObjective('Take a folder from a visitor and file it in the matching window.');
    this.game.ui.setHP(this.game.morale, this.game.maxMorale);
  }

  /* ---------------- helpers ---------------- */
  makeFolder(deck) {
    const grp = new THREE.Group();
    const body = box(0.66, 0.11, 0.46, deck.color, { pos: [0, 0.055, 0], receive: false, cast: true });
    grp.add(body);
    const lid = box(0.7, 0.03, 0.5, deck.color, { material: neon(deck.color, { transparent: true, opacity: 0.55 }), pos: [0, 0.12, 0], cast: false });
    grp.add(lid);
    const clip = box(0.16, 0.06, 0.1, 0xffffff, { material: neon(0xffffff, { transparent: true, opacity: 0.8 }), pos: [0, 0.14, 0.2], cast: false });
    grp.add(clip);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(deck.id, deck.hex, '#05070f'), transparent: true, depthWrite: false, toneMapped: false }));
    badge.scale.set(0.62, 0.62, 1);
    badge.position.set(0, 0.78, 0);
    grp.add(badge);
    // patience bar
    const bar = new THREE.Group();
    const bg = box(0.7, 0.09, 0.02, 0x0a0e1e, { pos: [0, 0, 0], cast: false });
    const fill = box(0.66, 0.06, 0.03, PAL.lime, { material: neon(PAL.lime), pos: [0, 0, 0.01], cast: false });
    bar.add(bg); bar.add(fill);
    bar.position.set(0, 0.42, 0);
    grp.add(bar);
    grp.userData = { badge, fill, deck };
    return grp;
  }

  spawnVisitor() {
    const slot = this.findSlot();
    if (slot < 0) return null;
    const deck = pick(DECK);
    const kind = randInt(0, 4);
    const rig = makeVisitor(deck.color, kind);
    const folder = this.makeFolder(deck);
    const maxP = Math.max(8, (15.5 - this.processed * 0.45)) * this.diff;
    const v = {
      rig, folder, deck, kind,
      pos: new THREE.Vector3(rand(-8, 8), 0, 14),
      slot,
      state: 'incoming',
      timer: 0,
      patience: maxP,
      maxPatience: maxP,
      phase: rand(0, 6),
      quip: pick(QUIPS),
    };
    this.root.add(rig.group);
    this.root.add(folder);
    this.visitors.push(v);
    this.slotBusy[slot] = true;
    return v;
  }

  findSlot() {
    for (let i = 0; i < 3; i++) {
      const s = (this.nextSlot + i) % 3;
      if (!this.slotBusy[s]) { this.nextSlot = (s + 1) % 3; return s; }
    }
    return -1;
  }

  slotPos(i) { return new THREE.Vector3((i - 1) * 7, 0, 4.6); }

  /** the department reorganises itself: windows change colour */
  reshuffleWindows() {
    const perm = [0, 1, 2];
    for (let i = perm.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    this.windows.forEach((w, i) => {
      const d = DECK[perm[i]];
      w.id = d.id; w.color = d.color; w.hex = d.hex; w.label = d.label;
      if (w.glass) w.glass.material.color.setHex(d.color);
      if (w.rim) w.rim.material.color.setHex(d.color);
      if (w.lamp) w.lamp.color.setHex(d.color);
      if (w.glow) w.glow.material.color.setHex(d.color);
      if (w.badge) { w.badge.material.map = badgeTexture(d.id, d.hex, '#05070f'); w.badge.material.needsUpdate = true; }
      if (w.labelSprite) { w.labelSprite.material.map = textTexture(d.label, { color: d.hex, size: 44 }); w.labelSprite.material.needsUpdate = true; }
    });
    this.game.audio.stamp();
    this.game.fx.shake(0.3, 0.25);
    this.game.ui.toast('THE DEPARTMENT REORGANISED ITSELF', '#ffb020');
    this.game.ui.radio('BEEP-7', 'The windows have been reassigned. For reasons. I have attached no reason.', '#26e6ff');
  }

  tickPatience(v, dt) {
    v.patience -= dt;
    const frac = clamp(v.patience / v.maxPatience, 0, 1);
    const fill = v.folder.userData.fill;
    fill.scale.x = Math.max(0.001, frac);
    fill.position.x = -(1 - frac) * 0.33;
    const col = frac > 0.5 ? PAL.lime : frac > 0.22 ? PAL.amber : PAL.red;
    fill.material.color.setHex(col);
    if (v.patience <= 0) { this.failVisitor(v); return false; }
    return true;
  }

  /* ---------------- update ---------------- */
  update(dt) {
    super.update(dt);
    tickGrid(this.gridMat, this.time);
    const G = this.game;

    if (G.locked) { this.animateVisitors(dt); return; }

    // --- player ---
    const mv = this.input.moveVec;
    this.player.update(dt, mv);

    // --- spawning ---
    this.spawnTimer -= dt;
    const maxVisitors = this.processed < 5 ? 1 : this.processed < 9 ? 2 : 3;
    if (this.spawnTimer <= 0 && this.visitors.length < maxVisitors && this.processed < this.total) {
      const v = this.spawnVisitor();
      this.spawnTimer = v ? Math.max(1.6, 4.8 - this.processed * 0.24) * this.diff : 0.4;
      if (this.processed >= 4 && !this.eventFlags.halfway) { this.eventFlags.halfway = true; G.ui.toast('MOON CORE ARRIVED', '#ffb020'); }
    }

    // --- carried folder deadline ---
    if (this.carrying) {
      if (!this.tickPatience(this.carrying, dt)) { this.carrying = null; }
    }

    // --- visitors ---
    this.animateVisitors(dt);
    for (const v of this.visitors) {
      if (v.state === 'done') continue;
      if (v.state === 'incoming') {
        const target = this.slotPos(v.slot);
        const d = target.clone().sub(v.pos);
        if (d.length() < 0.25) { v.state = 'waiting'; v.timer = 0; }
        else {
          const step = Math.min(d.length(), 3.4 * dt);
          v.pos.addScaledVector(d.normalize(), step);
        }
      } else if (v.state === 'waiting') {
        v.timer += dt;
        if (v.timer > 1.2) {
          this.tickPatience(v, dt);
        }
      } else if (v.state === 'leaving') {
        const d = new THREE.Vector3(v.pos.x, 0, 17).sub(v.pos);
        if (d.length() < 0.3) { v.state = 'done'; }
        else { v.pos.addScaledVector(d.normalize(), Math.min(d.length(), 4.2 * dt)); }
      }
      // folder position
      if (this.carrying === v) {
        v.folder.position.set(this.player.pos.x, 1.62, this.player.pos.z);
        v.folder.rotation.y = this.player.facing;
        v.folder.position.y = 1.62 + Math.sin(this.time * 6) * 0.04;
      } else if (v.state === 'waiting' || v.state === 'incoming') {
        v.folder.position.set(v.pos.x, 1.45, v.pos.z);
        v.folder.rotation.y = this.time * 0.6 + v.phase;
      }
      // visitor rig
      v.rig.group.position.set(v.pos.x, 0, v.pos.z);
      const toPlayer = Math.atan2(this.player.pos.x - v.pos.x, this.player.pos.z - v.pos.z);
      if (v.state === 'incoming' || v.state === 'leaving') {
        v.rig.group.rotation.y = toPlayer;
        v.rig.update(dt, 3.4, true);
      } else {
        v.rig.group.rotation.y = damp(v.rig.group.rotation.y, toPlayer, 4, dt);
        v.rig.update(dt, 0, false);
      }
    }

    // remove finished visitors
    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      if (v.state === 'done') {
        this.root.remove(v.rig.group);
        this.root.remove(v.folder);
        this.slotBusy[v.slot] = false;
        this.visitors.splice(i, 1);
      }
    }

    // --- interaction ---
    if (this.input.pressed('action')) {
      if (this.carrying) this.tryFile();
      else this.tryPickup();
    }

    // --- idle chatter ---
    this.idleTimer -= dt;
    if (this.idleTimer <= 0 && this.visitors.length) {
      this.idleTimer = rand(17, 27);
      G.ui.radio('BEEP-7', pick(CH1.idle), '#26e6ff');
    }

    // combo events
    if (G.combo === 3 && !this.eventFlags.c3) { this.eventFlags.c3 = true; G.ui.radio(CH1.events.combo3.who, CH1.events.combo3.text, CH1.events.combo3.color); }
    if (G.combo === 6 && !this.eventFlags.c6) { this.eventFlags.c6 = true; G.ui.radio(CH1.events.combo6.who, CH1.events.combo6.text, CH1.events.combo6.color); }

    G.camTarget.set(this.player.pos.x * 0.78, 0, this.player.pos.z * 0.74);
    G.camLook.set(this.player.pos.x * 0.7, 1, this.player.pos.z * 0.72 - 0.6);

    // guidance arrow
    let target = null;
    if (this.carrying) {
      const w = this.windows.find((x) => x.id === this.carrying.deck.id);
      if (w) target = new THREE.Vector3(w.x, 0, w.z);
    } else {
      let bd = 1e9;
      for (const v of this.visitors) {
        if (v.state !== 'waiting') continue;
        const d = v.pos.distanceToSquared(this.player.pos);
        if (d < bd) { bd = d; target = v.pos; }
      }
    }
    this.player.pointAt(target);

    // complete?
    if (this.processed >= this.total && this.visitors.length === 0 && !this.finishing) {
      this.finishing = true;
      this.finish();
    }
  }

  animateVisitors(dt) {
    for (const v of this.visitors) {
      if (v.state === 'done') continue;
      v.rig.group.position.set(v.pos.x, 0, v.pos.z);
    }
  }

  tryPickup() {
    let best = null, bd = 2.1;
    for (const v of this.visitors) {
      if (v.state !== 'waiting') continue;
      const d = v.pos.distanceTo(this.player.pos);
      if (d < bd) { bd = d; best = v; }
    }
    if (!best) { this.game.audio.blip(220, 0.08); return; }
    best.state = 'leaving';
    this.carrying = best;
    this.game.audio.pickup();
    this.game.fx.burst(best.folder.position.clone(), best.deck.color, 12, { speed: 3, life: 0.4, size: 9, gravity: -3 });
  }

  tryFile() {
    const v = this.carrying;
    if (!v) return;
    const p = this.player.pos;
    let target = null;
    for (const w of this.windows) {
      if (Math.abs(p.x - w.x) < 3.0 && p.z < -8.5) { target = w; break; }
    }
    if (!target) { this.game.audio.blip(220, 0.08); return; }
    if (target.id !== v.deck.id) {
      this.game.audio.error();
      this.game.fx.shake(0.25, 0.2);
      this.game.ui.toast('WRONG WINDOW', '#ff4d5e');
      this.game.breakCombo();
      v.patience -= 3.5;
      if (v.patience <= 0) this.failVisitor(v);
      return;
    }
    // success
    this.processed++;
    this.game.stats.files++;
    this.game.addCombo();
    const speedBonus = Math.round(clamp(v.patience / v.maxPatience, 0, 1) * 60);
    this.game.addScore(100 + speedBonus);
    this.game.audio.coin();
    this.game.fx.burst(new THREE.Vector3(target.x, 1.4, -12.4), target.color, 26, { speed: 5, life: 0.6, size: 12, gravity: -6 });
    this.game.fx.ring(new THREE.Vector3(target.x, 0.1, -12.2), target.color, { from: 0.6, to: 6, life: 0.5 });
    this.game.ui.toast(v.quip, '#e8f4ff');
    if (clamp(v.patience / v.maxPatience, 0, 1) > 0.55) { this.game.stats.perfect++; this.game.ui.toast('PERFECT +60', '#9dff3c'); }
    // visitor leaves happy
    v.state = 'leaving';
    v.folder.visible = false;
    this.carrying = null;
    if (this.processed > 0 && this.processed % 4 === 0 && !this.shuffled?.includes(this.processed)) {
      (this.shuffled ||= []).push(this.processed);
      this.reshuffleWindows();
    }
    this.game.ui.setProgress(this.processed / this.total);
    this.game.ui.setObjective(this.processed < this.total
      ? `File ${this.total - this.processed} more folder${this.total - this.processed === 1 ? '' : 's'}.`
      : 'Shift complete.');
  }

  failVisitor(v) {
    if (v.state === 'done') return;
    v.state = 'leaving';
    v.folder.visible = false;
    if (this.carrying === v) this.carrying = null;
    this.game.breakCombo();
    this.game.damage(1);
    this.game.audio.error();
    this.game.fx.burst(v.pos.clone().setY(1.2), PAL.red, 22, { speed: 5, life: 0.7, size: 12, gravity: -8 });
    this.game.ui.toast('VISITOR LEFT UNFILED', '#ff4d5e');
    v.patience = 999;
    v.maxPatience = 999;
  }

  async finish() {
    const G = this.game;
    G.ui.setObjective('Shift complete.');
    await G.playBeats(CH1.outro);
    G.nextChapter();
  }
}
