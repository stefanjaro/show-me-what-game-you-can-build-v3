/* ============================================================
   CHAPTER 2 — THE MAILROOM
   Grab parcels off the belt, throw them into the right chute.
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildPillar, neonOutline } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { makeStapler } from '../core/character.js';
import { box, cyl, neon, mat, PAL, rand, randInt, pick, textSprite, glowSprite, badgeTexture, clamp, damp, tickGrid, TAU } from '../core/util.js';
import { CH2 } from '../story.js';
import { MOODS } from '../core/audio.js';

const DECK = [
  { id: 'A', color: PAL.cyan, hex: '#26e6ff', label: 'STANDARD' },
  { id: 'B', color: PAL.pink, hex: '#ff2e88', label: 'EXPRESS' },
  { id: 'C', color: PAL.amber, hex: '#ffb020', label: 'DO NOT OPEN' },
];

const BELT_Z = 0;
const BELT_H = 0.42;
const BELT_X0 = -17;
const BELT_X1 = 17;

export class MailroomChapter extends Chapter {
  constructor(game) {
    super(game);
    this.mood = 'tense';
    this.parcels = [];
    this.golems = [];
    this.held = null;
    this.needed = 12;
    this.filed = 0;
    this.lost = 0;
    this.spawnTimer = 1.2;
    this.golemTimer = 5;
    this.timeLeft = 0;
    this.beltSpeed = 3.4;
    this.shots = 0;
    this.hits = 0;
  }

  async enter() {
    const g = this.root;
    const diff = this.game.difficulty === 'hard' ? 0.86 : 1;
    this.diff = diff;
    this.timeLeft = 92 * diff;

    const plat = buildPlatform(g, { w: 34, d: 24, cell: 2, base: 0x0e1226, line: 0x3f66a8, glow: PAL.amber });
    this.gridMat = plat.gridMat;
    buildWall(g, { w: 34, h: 7, d: 1, x: 0, z: -12.5, color: 0x101632, accent: PAL.amber });
    for (let i = -1; i <= 1; i += 2) buildPillar(g, { h: 7, r: 0.6, x: i * 15.5, z: -10.5, accent: PAL.cyan });

    /* ---------- conveyor belt ---------- */
    const beltW = 3.6;
    const beltLen = BELT_X1 - BELT_X0;
    const belt = new THREE.Group();
    // rollers
    for (let i = 0; i < 22; i++) {
      const r = cyl(0.28, 0.28, beltW - 0.2, 0x2b3350, 10, { pos: [BELT_X0 + 0.8 + i * (beltLen / 22), 0.14, BELT_Z], rot: [Math.PI / 2, 0, 0] });
      belt.add(r);
    }
    // belt surface (scrolling stripes)
    const cvs = document.createElement('canvas');
    cvs.width = 128; cvs.height = 32;
    const cx = cvs.getContext('2d');
    cx.fillStyle = '#2a3352'; cx.fillRect(0, 0, 128, 32);
    cx.fillStyle = '#3d4a76';
    for (let i = 0; i < 8; i++) cx.fillRect(i * 16, 0, 8, 32);
    cx.fillStyle = '#6d80b8';
    for (let i = 0; i < 8; i++) cx.fillRect(i * 16, 0, 2, 32);
    const beltTex = new THREE.CanvasTexture(cvs);
    beltTex.wrapS = THREE.RepeatWrapping;
    beltTex.repeat.set(beltLen / 1.6, 1);
    beltTex.colorSpace = THREE.SRGBColorSpace;
    const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8, metalness: 0.05, emissive: 0x111830, emissiveIntensity: 0.6 });
    const beltTop = new THREE.Mesh(new THREE.PlaneGeometry(beltLen, beltW), beltMat);
    beltTop.rotation.x = -Math.PI / 2;
    beltTop.position.set((BELT_X0 + BELT_X1) / 2, BELT_H, BELT_Z);
    beltTop.receiveShadow = true;
    belt.add(beltTop);
    this.beltTex = beltTex;
    // side rails
    for (let s = -1; s <= 1; s += 2) {
      const rail = box(beltLen, 0.26, 0.18, 0x1a2138, { pos: [(BELT_X0 + BELT_X1) / 2, BELT_H + 0.05, BELT_Z + s * (beltW / 2)] });
      belt.add(rail);
      const strip = box(beltLen, 0.03, 0.1, PAL.amber, { material: neon(PAL.amber, { transparent: true, opacity: 0.45 }), pos: [(BELT_X0 + BELT_X1) / 2, BELT_H + 0.19, BELT_Z + s * (beltW / 2)], cast: false });
      belt.add(strip);
    }
    // return pit at the left end
    const pit = box(2.2, 0.5, beltW + 0.8, 0x05070f, { pos: [BELT_X0 - 0.6, 0.25, BELT_Z] });
    belt.add(pit);
    const pitGlow = box(2.0, 0.05, beltW + 0.6, PAL.red, { material: neon(PAL.red, { transparent: true, opacity: 0.6 }), pos: [BELT_X0 - 0.6, 0.52, BELT_Z], cast: false });
    belt.add(pitGlow);
    const pitSign = textSprite('RETURN TO SENDER', { color: '#ff4d5e', size: 34, scale: 0.012 });
    pitSign.position.set(BELT_X0 - 0.6, 1.3, BELT_Z + 2.6);
    belt.add(pitSign);
    // end roller at the right
    const endRoller = cyl(0.42, 0.42, beltW - 0.2, 0x39456b, 12, { pos: [BELT_X1 + 0.2, 0.2, BELT_Z], rot: [Math.PI / 2, 0, 0] });
    belt.add(endRoller);
    const endSign = textSprite('OUTBOUND', { color: '#ffb020', size: 34, scale: 0.012 });
    endSign.position.set(BELT_X1 + 0.2, 1.3, BELT_Z - 2.6);
    belt.add(endSign);
    g.add(belt);

    /* ---------- chutes ---------- */
    this.chutes = [];
    const layout = [
      { x: -9, z: -7.4, deck: 0 }, { x: 0, z: -7.4, deck: 1 }, { x: 9, z: -7.4, deck: 2 },
      { x: 9, z: 7.4, deck: 0 }, { x: 0, z: 7.4, deck: 1 }, { x: -9, z: 7.4, deck: 2 },
    ];
    for (const L of layout) {
      const d = DECK[L.deck];
      const grp = new THREE.Group();
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.34, 2.4), new THREE.MeshStandardMaterial({ color: 0x1a2138, roughness: 0.7, flatShading: true }));
      mouth.position.y = 0.17;
      grp.add(mouth);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 1.9), new THREE.MeshBasicMaterial({ color: d.color, toneMapped: false, transparent: true, opacity: 0.85 }));
      inner.position.y = 0.34;
      grp.add(inner);
      for (let s = -1; s <= 1; s += 2) {
        const wall = box(0.28, 1.8, 2.4, 0x252f52, { pos: [s * 1.4, 0.9, 0] });
        grp.add(wall);
        const wt = box(0.1, 1.8, 2.5, d.color, { material: neon(d.color, { transparent: true, opacity: 0.5 }), pos: [s * 1.55, 0.9, 0], cast: false });
        grp.add(wt);
      }
      const back = box(3.1, 1.8, 0.28, 0x252f52, { pos: [0, 0.9, -1.15] });
      grp.add(back);
      const rim = box(3.1, 0.12, 2.7, d.color, { material: neon(d.color), pos: [0, 1.82, 0], cast: false });
      grp.add(rim);
      const lip = box(2.9, 0.1, 0.3, d.color, { material: neon(d.color), pos: [0, 0.42, 1.25], cast: false });
      grp.add(lip);
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(d.id, d.hex, '#05070f'), transparent: true, depthWrite: false, toneMapped: false }));
      badge.scale.set(0.9, 0.9, 1);
      badge.position.set(0, 2.1, 0);
      grp.add(badge);
      const glow = glowSprite(d.color, 4.2, 0.3);
      glow.position.set(0, 0.6, 0);
      grp.add(glow);
      grp.position.set(L.x, 0, L.z);
      if (L.z > 0) grp.rotation.y = Math.PI;
      g.add(grp);
      this.chutes.push({ ...d, x: L.x, z: L.z, group: grp, glow });
    }

    // big overhead sign
    const sign = textSprite('MAILROOM', { color: '#ffb020', size: 80, scale: 0.022, stroke: '#160c02' });
    sign.position.set(0, 6.2, -12);
    g.add(sign);
    const sub = textSprite('CORRESPONDENCE WITH THE DAMNED', { color: '#8ea3c0', size: 34, scale: 0.012 });
    sub.position.set(0, 5.3, -11.9);
    g.add(sub);

    // props
    for (let i = 0; i < 4; i++) {
      buildPillar(g, { h: 6, r: 0.45, x: -14 + i * 9.3, z: 10.5, accent: PAL.violet });
    }
    const crate = box(2, 1.4, 1.6, 0x2a3352, { pos: [-14, 0.7, -9.5] });
    g.add(crate);
    const crate2 = box(1.4, 1, 1.4, 0x36406a, { pos: [-14.6, 1.9, -9.2], rot: [0, 0.5, 0.1] });
    g.add(crate2);

    // player
    this.player = new Player(this.game, { speed: 8.6, scale: 1.25 });
    this.player.bounds = { x0: -15.6, x1: 15.6, z0: -11.4, z1: 11.4 };
    this.player.place(0, 6);
    g.add(this.player.root);
    this.game.camTarget.set(0, 0, 4);
    this.game.camLook.set(0, 1, 3);
    this.game.camOffset.set(0, 15, 12);

    await this.game.ui.chapterCard(CH2.card.num, CH2.card.title, CH2.card.sub);
    this.game.ui.setChapter('CHAPTER 2 · THE MAILROOM');
    this.game.ui.setHP(this.game.morale, this.game.maxMorale);
    this.game.ui.setTimer(this.timeLeft);
    await this.game.playBeats(CH2.intro);
    this.game.ui.setObjective(`File ${this.needed} parcels before the shift ends.`);
    this.game.audio.setMood(MOODS.tense);
  }

  /* ---------------- parcels ---------------- */
  makeParcel(deck, express = false) {
    const grp = new THREE.Group();
    const body = box(0.92, 0.66, 0.74, 0xcbb994, { pos: [0, 0.33, 0] });
    grp.add(body);
    const tape = box(0.24, 0.68, 0.76, deck.color, { material: neon(deck.color, { transparent: true, opacity: 0.9 }), pos: [0, 0.33, 0], cast: false });
    grp.add(tape);
    const lid = box(0.96, 0.07, 0.78, 0xb8a37c, { pos: [0, 0.68, 0] });
    grp.add(lid);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(deck.id, deck.hex, '#05070f'), transparent: true, depthWrite: false, toneMapped: false }));
    badge.scale.set(0.62, 0.62, 1);
    badge.position.set(0, 1.12, 0);
    grp.add(badge);
    if (express) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 20), neon(PAL.amber));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.75;
      grp.add(ring);
      grp.userData.ring = ring;
    }
    const halo = glowSprite(deck.color, 2.1, 0.4);
    halo.position.y = 0.4;
    grp.add(halo);
    grp.userData.deck = deck;
    grp.userData.halo = halo;
    return grp;
  }

  spawnParcel() {
    const deck = pick(DECK);
    const express = Math.random() < 0.3;
    const mesh = this.makeParcel(deck, express);
    const p = {
      mesh, deck, express, state: 'belt', x: BELT_X0 + rand(0, 1.5), z: BELT_Z + rand(-0.6, 0.6),
      y: BELT_H, vx: 0, vy: 0, vz: 0, ttl: express ? 12 : 22, timer: 0, spin: rand(0, 6),
    };
    mesh.position.set(p.x, p.y, p.z);
    this.root.add(mesh);
    this.parcels.push(p);
  }

  spawnGolem() {
    const rig = makeStapler(0x59637f);
    const g = {
      rig, x: BELT_X0 + rand(1, 4), z: BELT_Z + rand(-0.8, 0.8), dir: 1, carry: null, state: 'walk', t: 0,
    };
    this.root.add(rig.group);
    this.golems.push(g);
  }

  /* ---------------- update ---------------- */
  update(dt) {
    super.update(dt);
    tickGrid(this.gridMat, this.time);
    const G = this.game;
    if (G.locked) return;

    // timer
    this.timeLeft -= dt;
    G.ui.setTimer(Math.max(0, this.timeLeft));
    if (this.timeLeft <= 0) {
      G.gameOver('The shift ended with ' + (this.needed - this.filed) + ' parcels still unfiled. The mail does not wait.', 'SHIFT OVER');
      return;
    }

    // belt
    this.beltSpeed = 3.4 + (this.filed / this.needed) * 3.0;
    this.beltTex.offset.x -= this.beltSpeed * dt * 0.5;

    // player
    const mv = this.input.moveVec;
    this.player.update(dt, mv, { speedMul: this.held ? 0.72 : 1 });
    // stand on the belt
    const onBelt = Math.abs(this.player.pos.z - BELT_Z) < 1.9 && this.player.pos.x > BELT_X0 && this.player.pos.x < BELT_X1;
    this.player.groundY = onBelt ? BELT_H : 0;

    // spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnParcel();
      this.spawnTimer = Math.max(1.5, 3.1 - this.filed * 0.11) * this.diff;
    }
    this.golemTimer -= dt;
    if (this.golemTimer <= 0 && this.golems.length < 3) {
      this.spawnGolem();
      this.golemTimer = rand(7, 12) * this.diff;
    }

    // parcels
    for (let i = this.parcels.length - 1; i >= 0; i--) {
      const p = this.parcels[i];
      p.timer += dt;
      if (p.state === 'belt') {
        p.x += this.beltSpeed * dt;
        if (p.mesh.userData.halo) p.mesh.userData.halo.material.opacity = 0.3 + Math.sin(this.time * 5 + p.spin) * 0.12;
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y = Math.sin(this.time * 2 + p.spin) * 0.05;
        if (p.x > BELT_X1 - 0.2) { this.loseParcel(p, i, 'LOST OUTBOUND'); continue; }
      } else if (p.state === 'held') {
        p.mesh.position.set(this.player.pos.x, 1.85 + Math.sin(this.time * 7) * 0.05, this.player.pos.z);
        p.mesh.rotation.y = this.player.facing;
        p.mesh.rotation.z = Math.sin(this.time * 5) * 0.08;
        if (p.timer > p.ttl) { this.loseParcel(p, i, 'EXPIRED IN TRANSIT'); continue; }
      } else if (p.state === 'air') {
        p.vy -= 20 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        // homing toward a matching chute
        if (p.homing) {
          const dx = p.homing.x - p.x, dz = p.homing.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.5) { this.fileParcel(p, i); continue; }
          p.vx += (dx / d) * 26 * dt;
          p.vz += (dz / d) * 26 * dt;
          p.vx = clamp(p.vx, -16, 16); p.vz = clamp(p.vz, -16, 16);
        }
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.x += dt * 6;
        p.mesh.rotation.z += dt * 4;
        if (p.y <= BELT_H + 0.28) {
          // landed
          const chute = this.chuteNear(p.x, p.z, 2.6);
          if (chute) {
            if (chute.id === p.deck.id) { this.fileParcel(p, i); continue; }
            else { this.loseParcel(p, i, 'WRONG CHUTE'); continue; }
          }
          p.state = 'floor';
          p.timer = 0;
          p.mesh.rotation.x = 0; p.mesh.rotation.z = 0;
          p.vy = 0;
        }
      } else if (p.state === 'floor') {
        if (p.timer > 1.6) {
          p.state = 'belt';
          p.x = BELT_X0 + 0.4;
          p.y = BELT_H;
          p.timer = 0;
          p.mesh.rotation.set(0, 0, 0);
        }
      }
      // express ring spin
      if (p.express && p.mesh.userData.ring) {
        p.mesh.userData.ring.rotation.z += dt * 4;
        const left = clamp(1 - p.timer / p.ttl, 0, 1);
        p.mesh.userData.ring.scale.setScalar(0.6 + left * 0.7);
        p.mesh.userData.ring.material.color.setHex(left > 0.4 ? PAL.amber : PAL.red);
      }
    }

    // golems
    for (let i = this.golems.length - 1; i >= 0; i--) {
      const g = this.golems[i];
      g.t += dt;
      g.x += g.dir * 2.6 * dt;
      if (g.x > BELT_X1 - 0.5) { g.dir = -1; }
      if (g.x < BELT_X0 + 0.4) {
        if (g.carry) { this.loseParcel(g.carry, this.parcels.indexOf(g.carry), 'STOLEN BY A STAPLER'); g.carry = null; }
        this.removeGolem(i);
        continue;
      }
      // grab parcels
      if (!g.carry) {
        for (const p of this.parcels) {
          if (p.state !== 'belt') continue;
          if (Math.abs(p.x - g.x) < 1.3 && Math.abs(p.z - g.z) < 1.2) {
            g.carry = p;
            p.state = 'stolen';
            this.game.audio.error();
            break;
          }
        }
      }
      if (g.carry) {
        g.carry.mesh.position.set(g.x, BELT_H + 0.6, g.z);
        g.carry.mesh.rotation.y += dt * 3;
      }
      // contact damage with the player
      const d = Math.hypot(this.player.pos.x - g.x, this.player.pos.z - g.z);
      if (d < 1.3 && this.player.dashT <= 0) {
        if (this.player.hurt(1)) { this.player.flashHit(); this.game.fx.shake(0.4, 0.3); }
      }
      g.rig.group.position.set(g.x, BELT_H, g.z);
      g.rig.group.rotation.y = g.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.rig.update(dt, 2.6, true);
    }

    // interactions
    if (this.input.pressed('action')) {
      if (this.held) this.throwHeld();
      else this.tryGrab();
    }
    if (this.input.pressed('dash')) {
      const dx = this.input.aimVec.x, dz = this.input.aimVec.y;
      this.player.tryDash(mv.x, mv.y);
      void dx; void dz;
    }

    // dash knocks golems off the belt
    if (this.player.dashT > 0) {
      for (let i = this.golems.length - 1; i >= 0; i--) {
        const g = this.golems[i];
        if (Math.hypot(this.player.pos.x - g.x, this.player.pos.z - g.z) < 2.0) {
          this.game.fx.burst(new THREE.Vector3(g.x, BELT_H + 0.6, g.z), PAL.cyan, 18, { speed: 6, life: 0.5, size: 11 });
          this.game.audio.thud();
          if (g.carry) { g.carry.state = 'belt'; g.carry = null; }
          this.removeGolem(i);
          G.addScore(25);
        }
      }
    }

    // progress
    G.ui.setProgress(this.filed / this.needed);
    G.camTarget.set(this.player.pos.x * 0.8, 0, this.player.pos.z * 0.72);
    G.camLook.set(this.player.pos.x * 0.72, 1, this.player.pos.z * 0.68);

    // guidance arrow
    let target = null;
    if (this.held) {
      let bd = 1e9;
      for (const c of this.chutes) {
        if (c.id !== this.held.deck.id) continue;
        const d = Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z);
        if (d < bd) { bd = d; target = new THREE.Vector3(c.x, 0, c.z); }
      }
    }
    this.player.pointAt(target);

    // idle chatter
    this.idleT = (this.idleT || 0) - dt;
    if (this.idleT <= 0) { this.idleT = rand(18, 30); G.ui.radio('BEEP-7', pick(CH2.idle), '#26e6ff'); }

    if (this.filed >= this.needed && !this.finishing) { this.finishing = true; this.finish(); }
  }

  chuteNear(x, z, r) {
    for (const c of this.chutes) {
      if (Math.hypot(c.x - x, c.z - z) < r) return c;
    }
    return null;
  }

  removeGolem(i) {
    const g = this.golems[i];
    this.root.remove(g.rig.group);
    this.golems.splice(i, 1);
  }

  tryGrab() {
    let best = null, bd = 2.4;
    for (const p of this.parcels) {
      if (p.state !== 'belt' && p.state !== 'floor') continue;
      const d = Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) { this.game.audio.blip(220, 0.07); return; }
    best.state = 'held';
    this.held = best;
    this.game.audio.pickup();
  }

  throwHeld() {
    const p = this.held;
    if (!p) return;
    this.held = null;
    p.state = 'air';
    // aim
    let ax = this.input.aimVec.x, az = this.input.aimVec.y;
    if (this.game.isTouch) {
      // auto-aim at the nearest matching chute
      let bd = 1e9, tgt = null;
      for (const c of this.chutes) {
        if (c.id !== p.deck.id) continue;
        const d = Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z);
        if (d < bd) { bd = d; tgt = c; }
      }
      if (tgt) { ax = tgt.x - this.player.pos.x; az = tgt.z - this.player.pos.z; }
    }
    let l = Math.hypot(ax, az);
    if (l < 0.05) { ax = Math.sin(this.player.facing); az = Math.cos(this.player.facing); l = 1; }
    p.vx = (ax / l) * 11;
    p.vz = (az / l) * 11;
    p.vy = 5.4;
    // homing target
    let best = null, bd = 8;
    for (const c of this.chutes) {
      if (c.id !== p.deck.id) continue;
      const d = Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z);
      if (d < bd) { bd = d; best = c; }
    }
    p.homing = best;
    this.game.audio.whoosh();
  }

  fileParcel(p, i) {
    p.mesh.position.set(p.homing ? p.homing.x : p.x, 0.4, p.homing ? p.homing.z : p.z);
    this.root.remove(p.mesh);
    this.parcels.splice(i, 1);
    this.filed++;
    this.hits++;
    this.game.stats.files++;
    this.game.stats.shots++;
    this.game.stats.hits++;
    this.game.addCombo();
    const speed = Math.round(clamp(1 - p.timer / p.ttl, 0, 1) * 70);
    this.game.addScore(120 + speed);
    this.game.audio.coin();
    const c = p.deck;
    this.game.fx.burst(p.mesh.position.clone(), c.color, 24, { speed: 5, life: 0.55, size: 11, gravity: -7 });
    this.game.fx.ring(p.mesh.position.clone().setY(0.12), c.color, { from: 0.5, to: 4.5, life: 0.45 });
    this.game.ui.toast(p.express ? 'EXPRESS DELIVERED!' : 'FILED', c.hex);
    this.game.ui.setObjective(`File ${this.needed - this.filed} more parcel${this.needed - this.filed === 1 ? '' : 's'}.`);
    if (this.filed === 6 && !this.flag6) { this.flag6 = true; this.game.ui.radio(CH2.events.combo4.who, CH2.events.combo4.text, CH2.events.combo4.color); }
  }

  loseParcel(p, i, msg) {
    if (i < 0) i = this.parcels.indexOf(p);
    if (i >= 0) { this.root.remove(p.mesh); this.parcels.splice(i, 1); }
    if (this.held === p) this.held = null;
    this.lost++;
    this.game.breakCombo();
    this.game.audio.error();
    this.game.ui.toast(msg, '#ff4d5e');
    this.game.fx.burst(new THREE.Vector3(p.x, 1, p.z), PAL.red, 16, { speed: 4, life: 0.5, size: 10 });
  }

  async finish() {
    const G = this.game;
    G.ui.setObjective('Shift complete.');
    G.ui.hideTimer();
    await G.playBeats(CH2.outro);
    G.nextChapter();
  }
}
