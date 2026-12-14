// game.js — combat engine: player, enemies, waves, hazards, bosses, floor flow.
import * as THREE from 'three';
import { rand, randi, pick, clamp, TAU, angleTo, dist, angleDiff, shuffle } from './common.js';
import { audio } from './audio.js';
import { toonMat, boxGeo, cylGeo, sphGeo } from './world.js';
import { FLOORS, BOSS_SCENES, QUIZZES, QUIZ_INTRO, QUIZ_RESULT, TAUNTS, SPAWN_LINES, PERKS, DIFFS, GAMEOVER_JOKES, RANK_JOKES } from './story.js';

const ENEMY = {
  intern: { hp: 34, r: 0.55, speed: 2.7, dmg: 10, lungeSpd: 9.5 },
  ghost: { hp: 26, r: 0.62, speed: 2.1, dmg: 9, projSpd: 7.5, fireCd: 2.7 },
  imp: { hp: 22, r: 0.45, speed: 4.4, dmg: 8, hopCd: 2.6 },
  elite: { hp: 80, r: 0.62, speed: 1.9, dmg: 13 }
};
const BOSS_HP = { brad: 240, ethel: 290, coffee: 360, quinn: 560, lich: 1000 };
const ONOS = ['BONK!', 'WHACK!', 'CRUNCH!', 'KA-POW!', 'OOF!'];
const GHOST_ONOS = ['SPLAT!', 'WHOOSH!', 'FIRED!'];

export class Game {
  constructor(world, ui) {
    this.world = world; this.ui = ui;
    this.cam = world.cam;
    this.ray = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
    this.aimPoint = new THREE.Vector3();
    this.input = { keys: {}, mouse: { x: 0, y: 0 }, touch: null, isTouch: false, atkHeld: false, dashQueued: false, throwQueued: false };
    this.state = 'idle'; // idle | play | cutscene | dead
    this.enemies = []; this.boss = null; this.hazards = []; this.vortices = [];
    this.forms = 0; this.perkIds = []; this.diffKey = 'normal';
    this._t = 0; this.freezeT = 0; this._spawnQueue = null;
    window.__game = this; // debug hook
  }

  // ---------------------------------------------------------------- setup
  baseStats(diff) {
    return {
      maxHp: diff.hp, hp: diff.hp, speed: 6.3, dmg: 13, arc: Math.PI * 0.83, range: 2.15,
      dashCd: 0.95, throwDmg: 11, throwCd: 1.15, throwUnlocked: false,
      lifesteal: 0, soulHeal: 2, meleeCd: 0.42, dmgReduce: 0
    };
  }
  applyPerks(stats) {
    for (const id of this.perkIds) {
      const p = PERKS.find(p => p.id === id);
      if (p) p.stat(stats);
    }
    stats.hp = Math.min(stats.hp, stats.maxHp);
  }

  clearFloor() {
    for (const e of this.enemies) { this.world.scene.remove(e.mesh); if (e.blob) this.world.releaseBlob(e.blob); }
    this.enemies.length = 0;
    if (this.boss) { this.world.scene.remove(this.boss.mesh); if (this.boss.blob) this.world.releaseBlob(this.boss.blob); this.boss = null; }
    this.world.clearProjectiles();
    for (const h of this.hazards) if (h.mesh) this.world.scene.remove(h.mesh);
    this.hazards.length = 0;
    for (const v of (this.vortices || [])) this._killVortex(v);
    this.vortices = [];
    this.world._soulPool.forEach(s => { s.life = 0; s.m.visible = false; });
    this.world._bonePool.forEach(b => { b.life = 0; b.m.visible = false; });
    this._removeScythe();
    if (this._rim) { this._rim.forEach(m => this.world.scene.remove(m)); this._rim = null; }
    if (this._miniLich) { this.world.scene.remove(this._miniLich); this._miniLich = null; }
    this._ventT = undefined;
    this._spawnQueue = null; this._waveActive = false; this._waveDone = null; this._bossDone = null;
    this.ui.updateHUD({ boss: null });
    this.ui.clearFX();
  }

  // ---------------------------------------------------------------- mesh factories
  _mkBlob(r) { const b = this.world.blob(); b.scale.setScalar(r * 2.6); return b; }

  buildPlayerMesh() {
    const g = new THREE.Group();
    const robe = new THREE.Mesh(cylGeo(0.34, 0.52, 0.95, 8), toonMat(0x1e1a2e));
    robe.position.y = 0.5; g.add(robe);
    const chest = new THREE.Mesh(boxGeo(0.5, 0.4, 0.34), toonMat(0x2a2440));
    chest.position.y = 1.18; g.add(chest);
    const head = new THREE.Mesh(sphGeo(0.27, 10), toonMat(0x171225));
    head.position.set(0.05, 1.62, 0); g.add(head);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 8), toonMat(0x1e1a2e));
    hood.position.set(0.02, 1.86, 0); hood.rotation.z = -0.25; g.add(hood);
    for (const ez of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(boxGeo(0.06, 0.05, 0.02), new THREE.MeshBasicMaterial({ color: 0xdfe6ff }));
      eye.position.set(0.3, 1.64, ez); g.add(eye);
    }
    const strap = new THREE.Mesh(boxGeo(0.06, 0.5, 0.06), toonMat(0xc22545));
    strap.position.set(0.12, 1.1, 0.1); strap.rotation.z = 0.5; g.add(strap);
    const badge = new THREE.Mesh(boxGeo(0.18, 0.24, 0.03), toonMat(0xf5c95c));
    badge.position.set(0.26, 0.95, 0.14); g.add(badge);
    const mop = new THREE.Group();
    const stick = new THREE.Mesh(cylGeo(0.045, 0.045, 1.15, 6), toonMat(0x8a6b3f));
    stick.rotation.z = -0.9; stick.position.set(0.34, 1.2, 0.28); mop.add(stick);
    const mopHead = new THREE.Group();
    const base = new THREE.Mesh(boxGeo(0.1, 0.1, 0.1), toonMat(0x8a6b3f)); mopHead.add(base);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(boxGeo(0.05, 0.3, 0.05), toonMat(0xd8d0b8));
      s.position.set(0, -0.18, (i - 2) * 0.075); s.rotation.x = (i - 2) * 0.1; mopHead.add(s);
    }
    mopHead.position.set(0.78, 1.72, 0.28); mopHead.rotation.z = -0.9; mop.add(mopHead);
    g.add(mop);
    g.userData.mop = mop; g.userData.mopHead = mopHead;
    return g;
  }

  buildSkeletonMesh(scale = 1, tint = 0xefe6d0, badge = 0x7df29b) {
    const g = new THREE.Group();
    const bone = toonMat(tint), dark = toonMat(0x0b0913);
    const pelvis = new THREE.Mesh(boxGeo(0.36, 0.14, 0.22), bone); pelvis.position.y = 0.62; g.add(pelvis);
    const spine = new THREE.Mesh(boxGeo(0.1, 0.44, 0.1), bone); spine.position.y = 0.92; g.add(spine);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(boxGeo(0.4 - i * 0.04, 0.07, 0.26), bone);
      rib.position.y = 1.06 - i * 0.14; g.add(rib);
    }
    const skull = new THREE.Mesh(sphGeo(0.24, 10), bone); skull.position.y = 1.42; g.add(skull);
    const jaw = new THREE.Mesh(boxGeo(0.2, 0.1, 0.18), bone); jaw.position.set(0.02, 1.3, 0); g.add(jaw);
    for (const ez of [-0.09, 0.09]) {
      const eye = new THREE.Mesh(sphGeo(0.05, 6), dark); eye.position.set(0.16, 1.45, ez); g.add(eye);
    }
    const strap = new THREE.Mesh(boxGeo(0.05, 0.4, 0.05), toonMat(badge));
    strap.position.set(0.05, 1.0, 0.08); strap.rotation.z = 0.45; g.add(strap);
    const bd = new THREE.Mesh(boxGeo(0.16, 0.2, 0.03), toonMat(badge));
    bd.position.set(0.16, 0.85, 0.12); g.add(bd);
    const legL = new THREE.Mesh(boxGeo(0.09, 0.62, 0.09), bone); legL.position.set(0, 0.31, 0.1); g.add(legL);
    const legR = new THREE.Mesh(boxGeo(0.09, 0.62, 0.09), bone); legR.position.set(0, 0.31, -0.1); g.add(legR);
    const armL = new THREE.Mesh(boxGeo(0.08, 0.5, 0.08), bone); armL.position.set(0.05, 1.0, 0.24); armL.rotation.x = 0.5; g.add(armL);
    const armR = new THREE.Mesh(boxGeo(0.08, 0.5, 0.08), bone); armR.position.set(0.05, 1.0, -0.24); armR.rotation.x = -0.5; g.add(armR);
    g.userData.legs = [legL, legR]; g.userData.arms = [armL, armR]; g.userData.skull = skull;
    g.scale.setScalar(scale);
    return g;
  }

  buildGhostMesh(scale = 1, bun = false, glasses = false, tie = false) {
    const g = new THREE.Group();
    const sheet = new THREE.Mesh(cylGeo(0.4, 0.52, 1.0, 10), toonMat(0xdfe6ee, { transparent: true, opacity: 0.82 }));
    sheet.position.y = 0.5; g.add(sheet);
    const top = new THREE.Mesh(sphGeo(0.4, 12), toonMat(0xdfe6ee, { transparent: true, opacity: 0.82 }));
    top.position.y = 1.0; g.add(top);
    for (const ez of [-0.13, 0.13]) {
      const eye = new THREE.Mesh(boxGeo(0.09, 0.11, 0.03), toonMat(0x0b0913));
      eye.position.set(0.32, 1.02, ez); g.add(eye);
    }
    const mouth = new THREE.Mesh(boxGeo(0.1, 0.06, 0.02), toonMat(0x0b0913));
    mouth.position.set(0.38, 0.84, 0); g.add(mouth);
    if (glasses) {
      const gl = new THREE.Mesh(boxGeo(0.02, 0.02, 0.4), toonMat(0x0b0913)); gl.position.set(0.34, 1.02, 0); g.add(gl);
      const gl2 = new THREE.Mesh(boxGeo(0.02, 0.02, 0.12), toonMat(0x0b0913)); gl2.position.set(0.34, 1.02, 0.2); g.add(gl2);
    }
    if (tie) {
      const tie1 = new THREE.Mesh(boxGeo(0.05, 0.3, 0.02), toonMat(0xc22545)); tie1.position.set(0.42, 0.7, 0); tie1.rotation.z = 0.2; g.add(tie1);
    }
    if (bun) {
      const b = new THREE.Mesh(sphGeo(0.16, 8), toonMat(0xb9ae94)); b.position.set(0, 1.42, 0); g.add(b);
    }
    g.userData.sheet = sheet; g.userData.top = top;
    g.scale.setScalar(scale);
    return g;
  }

  buildImpMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(sphGeo(0.3, 10), toonMat(0x5a3a20)); body.position.y = 0.32; g.add(body);
    const cup = new THREE.Mesh(cylGeo(0.13, 0.1, 0.18, 8), toonMat(0x8a5a30)); cup.position.set(0.05, 0.62, 0); g.add(cup);
    for (const ez of [-0.07, 0.07]) {
      const eye = new THREE.Mesh(sphGeo(0.05, 6), new THREE.MeshBasicMaterial({ color: 0xffb45c })); eye.position.set(0.24, 0.36, ez); g.add(eye);
    }
    const legL = new THREE.Mesh(boxGeo(0.07, 0.3, 0.07), toonMat(0x5a3a20)); legL.position.set(0, 0.15, 0.1); g.add(legL);
    const legR = new THREE.Mesh(boxGeo(0.07, 0.3, 0.07), toonMat(0x5a3a20)); legR.position.set(0, 0.15, -0.1); g.add(legR);
    g.userData.legs = [legL, legR];
    return g;
  }

  buildEliteMesh() {
    const g = this.buildSkeletonMesh(1.15, 0xd8d0b8, 0xf5c95c);
    const helm = new THREE.Mesh(sphGeo(0.28, 10), toonMat(0x38d9d0));
    helm.position.y = 1.46; helm.scale.y = 0.7; g.add(helm);
    const shield = new THREE.Group();
    const plate = new THREE.Mesh(boxGeo(0.12, 0.95, 0.72), toonMat(0x2a2440));
    shield.add(plate);
    const trim = new THREE.Mesh(boxGeo(0.13, 0.1, 0.72), toonMat(0xf5c95c));
    trim.position.y = 0.48; shield.add(trim);
    const skull = new THREE.Mesh(sphGeo(0.1, 8), toonMat(0xefe6d0));
    skull.position.set(0.08, 0, 0); shield.add(skull);
    shield.position.set(0.55, 0.9, 0);
    g.add(shield); g.userData.shield = shield;
    return g;
  }

  buildBossMesh(kind) {
    if (kind === 'brad') {
      const g = this.buildSkeletonMesh(1.55, 0xefe6d0, 0xf5c95c);
      const tie = new THREE.Mesh(boxGeo(0.08, 0.34, 0.03), toonMat(0xc22545));
      tie.position.set(0.24, 0.95, 0); g.add(tie);
      const clip = new THREE.Mesh(boxGeo(0.04, 0.4, 0.3), toonMat(0x6b4a2a));
      clip.position.set(0.3, 0.9, -0.3); g.add(clip);
      const paper = new THREE.Mesh(boxGeo(0.02, 0.34, 0.24), new THREE.MeshBasicMaterial({ color: 0xefe6d0 }));
      paper.position.set(0.34, 0.9, -0.3); g.add(paper);
      return g;
    }
    if (kind === 'ethel') {
      const g = this.buildGhostMesh(1.8, true, true, true);
      const ledger = new THREE.Mesh(boxGeo(0.06, 0.42, 0.32), toonMat(0x3a2c1c));
      ledger.position.set(0.55, 0.8, -0.3); g.add(ledger);
      return g;
    }
    if (kind === 'coffee') {
      const g = new THREE.Group();
      const body = new THREE.Mesh(cylGeo(0.75, 0.6, 1.5, 12), toonMat(0x8a5a30));
      body.position.y = 0.8; g.add(body);
      const liq = new THREE.Mesh(cylGeo(0.7, 0.7, 0.12, 12), toonMat(0x2a1208, { emissive: 0xff5a2a, emissiveIntensity: 0.9 }));
      liq.position.y = 1.56; g.add(liq);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 14), toonMat(0x6b3f1d));
      handle.position.set(0, 0.85, -0.72); g.add(handle);
      for (const ez of [-0.22, 0.22]) {
        const eye = new THREE.Mesh(boxGeo(0.14, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: 0xf5c95c }));
        eye.position.set(0.66, 1.05, ez); g.add(eye);
      }
      const brow = new THREE.Mesh(boxGeo(0.06, 0.05, 0.5), toonMat(0x2a1208));
      brow.position.set(0.72, 1.2, 0); brow.rotation.x = 0.2; g.add(brow);
      const mouth = new THREE.Mesh(boxGeo(0.14, 0.08, 0.3), toonMat(0x2a1208));
      mouth.position.set(0.68, 0.7, 0); g.add(mouth);
      for (let i = 0; i < 3; i++) {
        const st = new THREE.Mesh(cylGeo(0.05, 0.16, 0.7, 6), toonMat(0xcfc4e8, { transparent: true, opacity: 0.5 }));
        st.position.set(rand(-0.3, 0.3), 1.9 + i * 0.3, rand(-0.3, 0.3)); st.rotation.z = rand(-0.3, 0.3); g.add(st);
      }
      const legL = new THREE.Mesh(boxGeo(0.1, 0.14, 0.1), toonMat(0x6b3f1d)); legL.position.set(0, 0.07, 0.2); g.add(legL);
      const legR = legL.clone(); legR.position.z = -0.2; g.add(legR);
      g.userData.legs = [legL, legR];
      return g;
    }
    if (kind === 'quinn') {
      const g = new THREE.Group();
      const torso = new THREE.Mesh(cylGeo(0.34, 0.46, 0.9, 10), toonMat(0xe86aa0));
      torso.position.y = 0.75; g.add(torso);
      const collar = new THREE.Mesh(cylGeo(0.4, 0.34, 0.14, 10), toonMat(0xf2d4c0));
      collar.position.y = 1.22; g.add(collar);
      const head = new THREE.Mesh(sphGeo(0.34, 12), toonMat(0xf2d4c0));
      head.position.set(0.05, 1.55, 0); g.add(head);
      const hair = new THREE.Mesh(sphGeo(0.38, 10), toonMat(0xe8c96a));
      hair.position.set(-0.05, 1.68, 0); hair.scale.set(1.05, 0.72, 1.05); g.add(hair);
      const bun = new THREE.Mesh(sphGeo(0.14, 8), toonMat(0xe8c96a)); bun.position.set(-0.1, 1.95, 0); g.add(bun);
      for (const ez of [-0.12, 0.12]) {
        const eye = new THREE.Mesh(sphGeo(0.055, 6), toonMat(0x171225)); eye.position.set(0.3, 1.58, ez); g.add(eye);
      }
      const gl = new THREE.Mesh(boxGeo(0.02, 0.02, 0.34), toonMat(0x171225)); gl.position.set(0.32, 1.58, 0); g.add(gl);
      const beakMouth = new THREE.Mesh(boxGeo(0.08, 0.05, 0.16), toonMat(0xc22545)); beakMouth.position.set(0.36, 1.42, 0); g.add(beakMouth);
      const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), toonMat(0xff9ecb, { transparent: true, opacity: 0.95 }));
      wingL.position.set(0, 1.0, 0.4); g.add(wingL);
      const wingR = wingL.clone(); wingR.position.z = -0.4; g.add(wingR);
      g.userData.wings = [wingL, wingR];
      const clip = new THREE.Mesh(boxGeo(0.05, 0.4, 0.3), toonMat(0xc22545)); clip.position.set(0.3, 0.8, 0.2); g.add(clip);
      return g;
    }
    if (kind === 'lich') {
      const g = new THREE.Group();
      const robe = new THREE.Mesh(cylGeo(0.42, 0.72, 1.7, 10), toonMat(0x2a1b4a));
      robe.position.y = 0.85; g.add(robe);
      const trim = new THREE.Mesh(cylGeo(0.44, 0.42, 0.1, 10), toonMat(0xf5c95c));
      trim.position.y = 1.68; g.add(trim);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.6, 8), toonMat(0x2a1b4a));
      hood.position.set(0, 2.05, 0); g.add(hood);
      const face = new THREE.Mesh(sphGeo(0.26, 10), toonMat(0x0b0913));
      face.position.set(0.14, 1.95, 0); g.add(face);
      for (const ez of [-0.1, 0.1]) {
        const eye = new THREE.Mesh(sphGeo(0.06, 6), new THREE.MeshBasicMaterial({ color: 0x7df29b }));
        eye.position.set(0.34, 1.98, ez); g.add(eye);
      }
      const crown = new THREE.Mesh(cylGeo(0.2, 0.22, 0.14, 8), toonMat(0xf5c95c));
      crown.position.set(0, 2.4, 0); g.add(crown);
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), toonMat(0xf5c95c));
        const a = i / 5 * TAU; spike.position.set(Math.cos(a) * 0.18, 2.5, Math.sin(a) * 0.18); g.add(spike);
      }
      const cape = new THREE.Mesh(boxGeo(0.1, 1.2, 0.85), toonMat(0x181230));
      cape.position.set(-0.32, 1.1, 0); g.add(cape);
      const staff = new THREE.Group();
      const pole = new THREE.Mesh(cylGeo(0.05, 0.05, 2.4, 6), toonMat(0x3a2c1c)); pole.rotation.z = 1.2; staff.add(pole);
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0x7df29b }));
      orb.position.set(0.62, 1.1, 0.5); staff.add(orb);
      g.add(staff); g.userData.staff = staff; g.userData.orb = orb;
      return g;
    }
    return new THREE.Group();
  }

  // ---------------------------------------------------------------- floor flow
  async runFloor(floorIdx, { fresh = true } = {}) {
    this.clearFloor();
    this.floorIdx = floorIdx;
    const meta = FLOORS[floorIdx];
    const diff = DIFFS[this.diffKey];
    this.stats = this.baseStats(diff);
    this.applyPerks(this.stats);
    this.stats.throwUnlocked = floorIdx >= 1;
    this.dmgTaken = 0;
    this.ui.setThrowUnlocked(this.stats.throwUnlocked);
    this.world.mode = 'game';
    this.world.buildArena(meta.theme, floorIdx === 4 ? 23 : 20, floorIdx >= 3 ? 15 : 14);
    this.world.enableLightning(meta.theme === 'office');

    // player
    this.player = {
      x: 0, z: 4, hp: this.stats.hp, r: 0.5, facing: Math.PI, vx: 0, vz: 0,
      dashT: 0, dashCdT: 0, atkCdT: 0, throwCdT: 0, iT: 0, swingT: 0, swingHit: false, dead: false, t: 0
    };
    if (!this.pMesh) { this.pMesh = this.buildPlayerMesh(); this.world.scene.add(this.pMesh); }
    this.pMesh.visible = true;
    this.pBlob = this.pBlob || this._mkBlob(0.55);
    this.state = 'cutscene';

    this._floorDone = null;
    this._floorAborted = false;
    const resultPromise = new Promise(res => this._floorDone = res);

    this.ui.hud(true);
    this.ui.showTouch(true);
    this.ui.updateHUD({ floor: meta.num, forms: this.forms, wave: '', hp: this.player.hp, maxHp: this.stats.maxHp, dashReady: true });

    await this.ui.floorCard(meta);
    this.ui.banner(meta.num, meta.name);
    audio.play(meta.music);
    this.state = 'play';
    this._bossDefeated = false;

    if (meta.waves.length) {
      for (let w = 0; w < meta.waves.length; w++) {
        await this._runWave(meta.waves[w], w + 1, meta.waves.length);
        if (this.player.dead) break;
      }
      if (!this.player.dead) await this._runBoss(meta.boss);
    } else {
      await this._runBoss(meta.boss);
    }

    const r = await resultPromise;
    if (r.died) {
      this.state = 'dead';
      this.ui.hud(false); this.ui.showTouch(false);
      audio.stop(); audio.setBossMode(false);
      return { died: true, aborted: r.aborted };
    }
    // boss defeated path finished inside _runBoss; gather rank
    const rank = this.dmgTaken === 0 ? 'S' : this.dmgTaken <= 20 ? 'A' : this.dmgTaken <= 50 ? 'B' : 'C';
    audio.sfx('jingle');
    await this.ui.rankCard(rank, RANK_JOKES[rank], Math.round(this.dmgTaken));
    this.state = 'idle';
    this.ui.hud(false); this.ui.showTouch(false);
    audio.stop(); audio.setBossMode(false);
    return { cleared: true, dmgTaken: this.dmgTaken, rank };
  }

  async _runWave(wave, wi, total) {
    this.ui.banner('WAVE ' + wi, wi < total ? pick(['the interns smell fear', 'they smell mop water too', 'morale is complicated here', 'synergy incoming']) : 'last one. probably.');
    audio.sfx('wave');
    this.ui.updateHUD({ wave: `WAVE ${wi}/${total}` });
    const spawns = [];
    for (const s of wave) {
      for (let i = 0; i < s.n; i++) spawns.push({ t: s.t, delay: (s.delay || 0) + i * 0.55 });
    }
    spawns.sort((a, b) => a.delay - b.delay);
    this._spawnQueue = spawns;
    this._waveActive = true;
    this._waveClock = this._t;
    await new Promise(res => this._waveDone = res);
  }

  async _runBoss(kind) {
    const scene = BOSS_SCENES[kind];
    audio.setBossMode(true);
    if (scene && scene.intro.length) {
      this.state = 'cutscene';
      await this.ui.dialogue(scene.intro);
    }
    this.ui.banner(pick({
      brad: ['BRAD', '"your onboarding begins NOW"'],
      ethel: ['ETHEL', '"audit in progress"'],
      coffee: ['THE COFFEE ELEMENTAL', '"free refills of pain"'],
      quinn: ['QUINN, HEAD OF HR', '"do you have a moment to chat"'],
      lich: ['MORTIMER, THE LICH, MBA', '"final performance review"']
    }[kind]), pick({ brad: 'senior onboarding specialist', ethel: 'auditor of souls', coffee: 'brew of darkness', quinn: 'she has a moment', lich: 'evil, credentialed' }[kind]));
    audio.sfx('roar');
    this.spawnBoss(kind);
    this.state = 'play';
    await new Promise(res => this._bossDone = res);
  }

  // ---------------------------------------------------------------- spawning
  _edgePoint() {
    const { w, h } = this.world.arenaDim;
    const side = randi(0, 3);
    if (side === 0) return { x: rand(-w / 2 + 1.5, w / 2 - 1.5), z: -h / 2 + 1.5 };
    if (side === 1) return { x: rand(-w / 2 + 1.5, w / 2 - 1.5), z: h / 2 - 1.5 };
    if (side === 2) return { x: -w / 2 + 1.5, z: rand(-h / 2 + 1.5, h / 2 - 1.5) };
    return { x: w / 2 - 1.5, z: rand(-h / 2 + 1.5, h / 2 - 1.5) };
  }

  spawnEnemy(type) {
    const diff = DIFFS[this.diffKey];
    const base = ENEMY[type];
    const p = this._edgePoint();
    let mesh;
    if (type === 'intern') mesh = this.buildSkeletonMesh(1, 0xefe6d0, 0x8ab6ff);
    else if (type === 'ghost') mesh = this.buildGhostMesh(1, false, false, true);
    else if (type === 'imp') mesh = this.buildImpMesh();
    else mesh = this.buildEliteMesh();
    mesh.position.set(p.x, -1.6, p.z);
    this.world.scene.add(mesh);
    const e = {
      type, x: p.x, z: p.z, hp: base.hp * diff.enemyHp, maxHp: base.hp * diff.enemyHp,
      r: base.r, speed: base.speed * diff.enemySpeed, dmg: base.dmg * diff.enemyDmg,
      state: 'spawn', t: 0, atkT: rand(0.5, 1.5), mesh, blob: this._mkBlob(base.r), flash: 0, hopT: rand(1, 2.4), stagger: 0, dir: rand(0, TAU)
    };
    this.world.tele(p.x, p.z, 1.4, 0.7, 0x7df29b);
    audio.sfx('spawn');
    this.world.burst(p.x, 0.5, p.z, { n: 6, color: 0x7df29b, spread: 2, up: 3, size: 0.09, life: 0.4 });
    if (Math.random() < 0.3) this.ui.spawnOno(new THREE.Vector3(p.x, 2.2, p.z), pick(SPAWN_LINES), 'green');
    this.enemies.push(e);
    return e;
  }

  spawnBoss(kind) {
    const diff = DIFFS[this.diffKey];
    const mesh = this.buildBossMesh(kind);
    const zc = this.world.arenaDim.h / 2 - 2.5;
    mesh.position.set(0, 0, -zc);
    this.world.scene.add(mesh);
    const hp = BOSS_HP[kind] * diff.bossHp;
    this.boss = {
      kind, x: 0, z: -zc, hp, maxHp: hp, r: kind === 'coffee' ? 0.9 : kind === 'lich' ? 0.75 : 0.8,
      mesh, blob: this._mkBlob(0.9), t: 0, state: 'idle', atkT: 1.2, dir: 0, flash: 0,
      phase: 1, saidMid: false, saidMid2: false, quizIdx: 0, stunT: 0, rageT: 0, step: 0, stepT: 0, tele: null, speed: 1,
      strafeDir: Math.random() < 0.5 ? 1 : -1, quizPause: false, quizPending: false, saidTaunt: false
    };
    this.ui.updateHUD({ boss: kind === 'lich' ? 'MORTIMER, THE LICH, MBA' : kind === 'quinn' ? 'QUINN, HEAD OF HR' : kind === 'coffee' ? 'THE COFFEE ELEMENTAL' : kind === 'ethel' ? 'ETHEL, AUDITOR OF SOULS' : 'BRAD, ONBOARDING', bossHp: 1 });
  }

  // ---------------------------------------------------------------- player
  abortFloor(kind) {
    if (!this._floorDone || this._floorAborted) return;
    this._floorAborted = true;
    if (this.player) this.player.dead = true;
    if (this.pMesh) { this.pMesh.visible = false; if (this.pBlob) this.pBlob.visible = false; }
    this._waveActive = false;
    if (this._waveDone) { const cb = this._waveDone; this._waveDone = null; cb(); }
    if (this._bossDone) { const cb = this._bossDone; this._bossDone = null; cb(); }
    this.state = 'idle';
    audio.stop(); audio.setBossMode(false);
    this._floorDone({ died: true, aborted: kind });
  }

  resetToTitle() {
    this.state = 'idle';
    this.clearFloor();
    this.world.disposeArena();
    if (this.pMesh) this.pMesh.visible = false;
    if (this.pBlob) this.pBlob.visible = false;
    if (this._miniLich) { this.world.scene.remove(this._miniLich); this._miniLich = null; }
    this.ui.updateHUD({ boss: null });
  }

  _aimVec() {
    const p = this.player;
    if (this.input.isTouch) {
      if (Math.hypot(this.input.touch.mx, this.input.touch.my) > 0.15) {
        return Math.atan2(this.input.touch.my, this.input.touch.mx);
      }
      const near = this._nearestEnemy(p.x, p.z);
      if (near) return angleTo(p.x, p.z, near.x, near.z);
      return p.facing;
    }
    return angleTo(p.x, p.z, this.aimPoint.x, this.aimPoint.z);
  }
  _nearestEnemy(x, z) {
    let best = null, bd = 1e9;
    for (const e of this.enemies) { const d = dist(x, z, e.x, e.z); if (d < bd) { bd = d; best = e; } }
    if (this.boss) { const d = dist(x, z, this.boss.x, this.boss.z); if (d < bd) { bd = d; best = this.boss; } }
    return best;
  }

  _tryMelee() {
    const p = this.player, s = this.stats;
    if (p.atkCdT > 0 || p.dashT > 0) return;
    p.atkCdT = s.meleeCd;
    p.swingT = 0.16; p.swingHit = false;
    p.facing = this._aimVec();
    // mobile aim assist
    if (this.input.isTouch) {
      const near = this._nearestEnemy(p.x, p.z);
      if (near && dist(p.x, p.z, near.x, near.z) < s.range * 1.4) p.facing = angleTo(p.x, p.z, near.x, near.z);
    }
    audio.sfx('swing');
    this.world.swingArc(p.x, p.z, p.facing, s.arc, s.range);
    this._swingApply();
  }
  _swingApply() {
    const p = this.player, s = this.stats;
    const targets = [...this.enemies, ...(this.boss ? [this.boss] : [])];
    let hitAny = false;
    for (const e of targets) {
      if (e.hp <= 0 || e.state === 'spawn') continue;
      const d = dist(p.x, p.z, e.x, e.z);
      if (d > s.range + e.r) continue;
      const a = angleTo(p.x, p.z, e.x, e.z);
      if (Math.abs(angleDiff(p.facing, a)) > s.arc / 2) continue;
      // elite shield block
      if (e.type === 'elite' && e.stagger <= 0) {
        const eFace = angleTo(e.x, e.z, p.x, p.z);
        if (Math.abs(angleDiff(eFace, a + Math.PI)) < 1.1) {
          audio.sfx('clang');
          this.ui.spawnOno(new THREE.Vector3(e.x, 2, e.z), 'CLANG!', 'white');
          this.world.burst(e.x + Math.cos(a) * 0.6, 1.2, e.z + Math.sin(a) * 0.6, { n: 6, color: 0xffd977, spread: 2, up: 3, size: 0.07, life: 0.3 });
          continue;
        }
      }
      this._damageEnemy(e, s.dmg, a);
      hitAny = true;
    }
    if (hitAny) {
      this.freezeT = 0.045; this.world.shake(0.14);
      if (s.lifesteal) this._healPlayer(s.dmg * s.lifesteal, true);
    }
  }
  _tryThrow() {
    const p = this.player, s = this.stats;
    if (!s.throwUnlocked || p.throwCdT > 0) return;
    p.throwCdT = s.throwCd;
    let a;
    if (this.input.isTouch) {
      const near = this._nearestEnemy(p.x, p.z);
      a = near ? angleTo(p.x, p.z, near.x, near.z) : p.facing;
    } else a = this._aimVec();
    audio.sfx('zip');
    this.world.spawnProj('stapler', p.x + Math.cos(a) * 0.6, p.z + Math.sin(a) * 0.6, a, 16, { from: 'player', dmg: s.throwDmg, r: 0.4, life: 2.2 });
  }
  _tryDash() {
    const p = this.player;
    if (p.dashCdT > 0 || p.dashT > 0) return;
    const mv = this._moveVec();
    p.facing = p.facing;
    const a = (mv.x || mv.y) ? Math.atan2(mv.y, mv.x) : this._aimVec();
    p.dashT = 0.22; p.dashCdT = this.stats.dashCd; p.iT = Math.max(p.iT, 0.26);
    p.vx = Math.cos(a) * 13.5; p.vz = Math.sin(a) * 13.5;
    audio.sfx('dash');
    this.world.burst(p.x, 0.4, p.z, { n: 7, color: 0xcfc4e8, spread: 2, up: 2, size: 0.08, life: 0.3 });
  }
  _moveVec() {
    const k = this.input.keys;
    let x = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
    let y = (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - (k['KeyW'] || k['ArrowUp'] ? 1 : 0);
    if (this.input.isTouch && (this.input.touch.mx || this.input.touch.my)) { x = this.input.touch.mx; y = this.input.touch.my; }
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    return { x, y };
  }

  _healPlayer(v, silent = false) {
    const p = this.player, s = this.stats;
    const was = p.hp;
    p.hp = Math.min(s.maxHp, p.hp + v);
    if (!silent && p.hp > was) { audio.sfx('soul'); this.ui.healFlash(); }
  }

  _damagePlayer(v, srcX, srcZ) {
    const p = this.player;
    if (p.dead || p.iT > 0 || this.state !== 'play') return;
    if (this.boss && this.boss.quizPause) return;
    const dealt = v * (1 - (this.stats.dmgReduce || 0));
    p.hp -= dealt; p.iT = 0.7;
    this.dmgTaken += dealt;
    audio.sfx('hurt'); audio.sfx('grunt');
    this.world.shake(0.5);
    this.ui.hurtFlash();
    this.ui.spawnDmg(new THREE.Vector3(p.x, 1.8, p.z), Math.round(dealt), 'hurt');
    if (srcX !== undefined) {
      const a = angleTo(srcX, srcZ, p.x, p.z);
      p.vx += Math.cos(a) * 5; p.vz += Math.sin(a) * 5;
    }
    if (p.hp <= 0) this._playerDie();
  }
  _playerDie() {
    const p = this.player;
    if (p.dead) return;
    p.hp = 0; p.dead = true;
    this.world.poof(p.x, p.z, 1.2, 0x8a7cff);
    this.world.bonesBurst(p.x, p.z, 9);
    this.pMesh.visible = false; this.pBlob.visible = false;
    audio.sfx('poof'); audio.sfx('sting');
    audio.stop(); audio.setBossMode(false);
    // unblock any pending wave/boss awaits
    this._waveActive = false;
    if (this._waveDone) { const cb = this._waveDone; this._waveDone = null; cb(); }
    if (this._bossDone) { const cb = this._bossDone; this._bossDone = null; cb(); }
    setTimeout(() => { if (this._floorDone) this._floorDone({ died: true }); }, 900);
  }

  // ---------------------------------------------------------------- damage to enemies
  _damageEnemy(e, v, fromAngle, opts = {}) {
    if (e.hp <= 0 || (e.state === 'spawn' && !opts.ignoreSpawn)) return;
    let dmg = v;
    if (e.stunT > 0 || e.stagger > 0) dmg *= 2;
    e.hp -= dmg;
    e.flash = 0.12;
    if (e.hp > 0 && fromAngle !== undefined && !opts.noKnock) {
      e.x += Math.cos(fromAngle) * 0.22; e.z += Math.sin(fromAngle) * 0.22;
    }
    audio.sfx(e.type === 'ghost' ? 'thwack' : e.type === 'imp' ? 'bonk' : 'crunch');
    this.ui.spawnDmg(new THREE.Vector3(e.x, 1.6 + (e.kind ? 0.6 : 0), e.z), Math.round(dmg), dmg >= 20 ? 'big' : '');
    this.world.burst(e.x, 1.1, e.z, { n: 5, color: e.type === 'ghost' ? 0xdfe6ee : e.kind ? 0xff9ecb : 0xefe6d0, spread: 2.5, up: 3, size: 0.08, life: 0.35 });
    if (!e.kind && Math.random() < 0.3) this.ui.spawnOno(new THREE.Vector3(e.x, 2, e.z), pick(e.type === 'ghost' ? GHOST_ONOS : ONOS));
    if (e.hp <= 0) this._killEnemy(e);
  }
  _killEnemy(e) {
    if (e.kind) { this._bossPhaseDeath(e); return; }
    e.hp = -1;
    const i = this.enemies.indexOf(e);
    if (i >= 0) this.enemies.splice(i, 1);
    this.world.scene.remove(e.mesh);
    if (e.blob) this.world.releaseBlob(e.blob);
    this.world.poof(e.x, e.z, 1, e.type === 'ghost' ? 0xdfe6ee : 0xcfc4e8);
    audio.sfx('poof'); audio.sfx('bones');
    if (e.type !== 'ghost') this.world.bonesBurst(e.x, e.z, 7);
    const dropChance = e.type === 'elite' ? 1 : e.type === 'imp' ? 0.4 : 0.55;
    const nSouls = e.type === 'elite' ? 4 : 1;
    for (let i = 0; i < nSouls; i++) if (Math.random() < dropChance) this.world.spawnSoul(e.x + rand(-0.5, 0.5), e.z + rand(-0.5, 0.5));
  }
  _bossPhaseDeath(b) {
    // called when boss hp hits 0 — run death sequence
    b.hp = 0; b.state = 'dead'; b.quizPause = true;
    this.ui.updateHUD({ bossHp: 0 });
    this.world.clearProjectiles();
    // clear remaining adds so they can't hit you during the victory lap
    for (const e of [...this.enemies]) this._killEnemy(e);
    for (const h of this.hazards) { this.world.scene.remove(h.mesh); this.world.scene.remove(h.rim); }
    this.hazards.length = 0;
    for (const v of this.vortices.slice()) this._killVortex(v);
    this._removeScythe();
    this.world.poof(b.x, b.z, 1.6);
    this.world.burst(b.x, 1.5, b.z, { n: 16, color: 0xffd977, spread: 5, up: 6, size: 0.14, life: 0.7 });
    this.world.shake(0.8);
    audio.sfx('roar'); audio.sfx('bones'); audio.setBossMode(false);
    const scene = BOSS_SCENES[b.kind];
    (async () => {
      await new Promise(r => setTimeout(r, 700));
      // lich shrinks into a sad intern
      if (b.kind === 'lich') {
        this.world.scene.remove(b.mesh);
        const mini = this.buildSkeletonMesh(0.9, 0xa89bd8, 0xcfc4e8);
        mini.position.set(b.x, 0, b.z); mini.rotation.y = Math.PI;
        this.world.scene.add(mini);
        this._miniLich = mini;
      } else {
        this.world.scene.remove(b.mesh);
      }
      if (b.blob) this.world.releaseBlob(b.blob);
      this.boss = null;
      this.ui.updateHUD({ boss: null });
      this.forms = Math.min(5, this.forms + 1);
      this.ui.updateHUD({ forms: this.forms });
      this.ui.banner('FORM 66B', `section ${this.forms}/5 filed`);
      if (scene && scene.death.length) await this.ui.dialogue(scene.death);
      this.ui.banner('FLOOR CLEARED', 'please collect your belongings (they are souls)');
      if (this._bossDone) this._bossDone();
      if (this._floorDone) this._floorDone({ cleared: true });
    })();
  }

  // ---------------------------------------------------------------- hazards
  createPuddle(x, z, r = 1.1, life = 5, dps = 8) {
    const diff = DIFFS[this.diffKey];
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshBasicMaterial({ color: 0x3a1c08, transparent: true, opacity: 0.75 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z);
    this.world.scene.add(m);
    const rim = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.14, 16), new THREE.MeshBasicMaterial({ color: 0xffb45c, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    rim.rotation.x = -Math.PI / 2; rim.position.set(x, 0.06, z);
    this.world.scene.add(rim);
    this.hazards.push({ x, z, r, life, dps: dps * diff.enemyDmg, tickT: 0, mesh: m, rim });
  }
  _updateHazards(dt) {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) { this.world.scene.remove(h.mesh); this.world.scene.remove(h.rim); this.hazards.splice(i, 1); continue; }
      h.mesh.material.opacity = Math.min(0.75, h.life * 0.6);
      if (dist(p.x, p.z, h.x, h.z) < h.r + 0.35) {
        h.tickT -= dt;
        if (h.tickT <= 0) { h.tickT = 0.35; this._damagePlayer(h.dps * 0.35, h.x, h.z); }
      }
    }
    // coffee machine floor hazard (floor 2)
    if (this.floorIdx === 2 && this.world.coffeeMachine && !this._ventT) this._ventT = rand(4, 7);
    if (this.floorIdx === 2 && this._ventT !== undefined && this.state === 'play') {
      this._ventT -= dt;
      if (this._ventT <= 0) {
        this._ventT = rand(5.5, 9);
        const cm = this.world.coffeeMachine;
        const a = angleTo(cm.x, cm.z, p.x, p.z) + rand(-0.2, 0.2);
        this.world.lineTele(cm.x, cm.z - 1, a, 10, 1.4, 0.9, 0xffb45c);
        audio.sfx('coffee');
        setTimeout(() => {
          if (this.state !== 'play') return;
          const tx = cm.x + Math.cos(a) * rand(4, 8), tz = cm.z - 1 + Math.sin(a) * rand(4, 8);
          this.world.burst(tx, 0.5, tz, { n: 12, color: 0x6b3f1d, spread: 2.5, up: 4, size: 0.12, life: 0.5 });
          this.createPuddle(tx, tz, 1.2, 4.5, 9);
        }, 900);
      }
    }
    // vortices (quinn)
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.life -= dt; v.t += dt;
      const spd = 2.2;
      const a = angleTo(v.x, v.z, p.x, p.z);
      v.x += Math.cos(a) * spd * dt; v.z += Math.sin(a) * spd * dt;
      v.mesh.position.set(v.x, 0.5 + Math.sin(v.t * 5) * 0.15, v.z);
      v.mesh.rotation.y += dt * 7;
      const k = v.life < 1 ? v.life : 1;
      v.mesh.scale.setScalar(0.9 + Math.sin(v.t * 3) * 0.08);
      if (v.life <= 0) { this._killVortex(v); continue; }
      if (dist(p.x, p.z, v.x, v.z) < v.r + 0.4) {
        v.tickT -= dt;
        if (v.tickT <= 0) { v.tickT = 0.4; this._damagePlayer(5 * DIFFS[this.diffKey].enemyDmg, v.x, v.z); }
      }
    }
    // lich rim fire (phase 3)
    if (this.boss && this.boss.kind === 'lich' && this.boss.phase === 3 && this.state === 'play') {
      const { w, h } = this.world.arenaDim;
      const edge = 1.6;
      if (Math.abs(p.x) > w / 2 - edge || Math.abs(p.z) > h / 2 - edge) {
        this._rimT = (this._rimT || 0) - dt;
        if (this._rimT <= 0) { this._rimT = 0.4; this._damagePlayer(7, undefined); }
      }
    }
  }
  _killVortex(v) {
    const i = this.vortices.indexOf(v);
    if (i >= 0) this.vortices.splice(i, 1);
    this.world.scene.remove(v.mesh);
  }

  // ---------------------------------------------------------------- souls
  _updateSouls(dt) {
    const p = this.player;
    for (const s of this.world._soulPool) {
      if (s.life <= 0) continue;
      const d = dist(p.x, p.z, s.m.position.x, s.m.position.z);
      if (d < 5.5) {
        const a = angleTo(s.m.position.x, s.m.position.z, p.x, p.z);
        const spd = 7 + (5.5 - d) * 2;
        s.m.position.x += Math.cos(a) * spd * dt;
        s.m.position.z += Math.sin(a) * spd * dt;
      }
      if (d < 0.7 && !p.dead) {
        s.life = 0; s.m.visible = false;
        this._healPlayer(this.stats.soulHeal, true);
        audio.sfx('soul');
      }
    }
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    if (this.freezeT > 0) { this.freezeT -= dt; return; }
    this._t += dt;
    const p = this.player;
    if (!p) return;

    // aim point from mouse (desktop)
    if (!this.input.isTouch && this.input.mouse.has) {
      this.ray.setFromCamera({ x: this.input.mouse.x, y: this.input.mouse.y }, this.cam);
      const hit = this.ray.ray.intersectPlane(this.groundPlane, this.aimPoint);
      if (hit) this.aimPoint.copy(hit);
    }

    const playing = this.state === 'play';
    let moving = false;
    if (playing) {
      // ---- input actions
      // consume touch button flags
      if (this.input.isTouch && this.input.touch) {
        if (this.input.touch.dash) { this.input.touch.dash = false; this.input.dashQueued = true; }
        if (this.input.touch.throw) { this.input.touch.throw = false; this.input.throwQueued = true; }
      }
      if (this.input.atkHeld) this._tryMelee();
      if (this.input.dashQueued) { this.input.dashQueued = false; this._tryDash(); }
      if (this.input.throwQueued) { this.input.throwQueued = false; this._tryThrow(); }

      // ---- movement
      const mv = this._moveVec();
      moving = mv.x !== 0 || mv.y !== 0;
      if (p.dashT > 0) {
        p.dashT -= dt;
      } else {
        const spd = this.stats.speed;
        p.vx = mv.x * spd; p.vz = mv.y * spd;
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      const { w, h } = this.world.arenaDim;
      p.x = clamp(p.x, -w / 2 + 0.6, w / 2 - 0.6);
      p.z = clamp(p.z, -h / 2 + 0.6, h / 2 - 0.6);
      if (p.dashT <= 0 && !moving) { p.vx *= 0.72; p.vz *= 0.72; }
      if (moving) p.facing = this._aimVec();
      // timers
      p.dashCdT = Math.max(0, p.dashCdT - dt);
      p.atkCdT = Math.max(0, p.atkCdT - dt);
      p.throwCdT = Math.max(0, p.throwCdT - dt);
      p.iT = Math.max(0, p.iT - dt);
      if (p.swingT > 0) p.swingT -= dt;
      p.t += dt * (moving ? 1 : 0.3);
    }

    // ---- player mesh
    if (p && !p.dead) {
      const bob = Math.abs(Math.sin(p.t * 9)) * 0.07;
      this.pMesh.position.set(p.x, bob, p.z);
      const lean = p.dashT > 0 ? 0.3 : 0.08;
      this.pMesh.rotation.y = -p.facing + Math.PI;
      this.pMesh.rotation.z = moving || p.dashT > 0 ? -0.06 : 0;
      this.pBlob.position.set(p.x, 0.02, p.z);
      this.pBlob.visible = p.iT > 0 ? (Math.sin(this._t * 30) > -0.4) : true;
      // mop swing animation
      const mop = this.pMesh.userData.mop;
      if (p.swingT > 0) {
        const k = 1 - p.swingT / 0.16;
        mop.rotation.y = (k - 0.5) * 3.2;
      } else mop.rotation.y *= 0.8;
    }

    // ---- spawn queue
    if (playing && this._spawnQueue && this._spawnQueue.length) {
      while (this._spawnQueue.length && this._spawnQueue[0].delay <= (this._t - this._waveClock) && this.enemies.length < 8) {
        const s = this._spawnQueue.shift();
        this.spawnEnemy(s.t);
      }
    }
    if (playing && this._waveActive && this._spawnQueue && !this._spawnQueue.length && !this.enemies.length) {
      this._waveActive = false;
      if (this._waveDone) { const cb = this._waveDone; this._waveDone = null; cb(); }
    }

    if (playing) {
      for (let i = this.enemies.length - 1; i >= 0; i--) this._updateEnemy(this.enemies[i], dt);
      if (this.boss) this._updateBoss(this.boss, dt);
      this._updateHazards(dt);
      this._updateSouls(dt);
      this._updateProjectiles(dt);
      this._bossTriggers();
    }

    // ---- HUD
    if (p) this.ui.updateHUD({
      hp: Math.max(0, p.hp), maxHp: this.stats.maxHp,
      dashReady: p.dashCdT <= 0,
      bossHp: this.boss ? this.boss.hp / this.boss.maxHp : undefined
    });
  }

  _bossTriggers() {
    const b = this.boss;
    if (!b || b.state === 'dead') return;
    const frac = b.hp / b.maxHp;
    // mid-fight one-liners for non-scripted bosses
    if (!b.saidTaunt && !['lich', 'quinn'].includes(b.kind) && frac < 0.55 && !b.quizPending) {
      b.saidTaunt = true;
      this._sayMid(BOSS_SCENES[b.kind].mid);
    }
    if (b.kind === 'lich') {
      if (b.phase === 1 && frac < 0.66) {
        b.phase = 2;
        this._sayMid(BOSS_SCENES.lich.mid, () => { this.ui.banner('PHASE 2', 'the bones attend the meeting'); audio.sfx('roar'); this._lichSummon(); });
      } else if (b.phase === 2 && frac < 0.33) {
        b.phase = 3;
        this._sayMid(BOSS_SCENES.lich.mid2, () => {
          this.ui.banner('FINAL REVIEW', 'the office is on fire (metaphorically) (also literally)');
          audio.sfx('roar'); this._lichRimFire();
        });
      }
    }
    if (b.kind === 'quinn' && !b.quizPending && b.state !== 'dead') {
      if (b.quizIdx === 0 && frac < 0.66) this._quinnQuiz(0);
      else if (b.quizIdx === 1 && frac < 0.33) this._quinnQuiz(1);
    }
  }
  _sayMid(items, after) {
    if (!items || !items.length) { if (after) after(); return; }
    const b = this.boss;
    b.quizPause = true;
    const prevState = this.state;
    this.state = 'cutscene';
    audio.sfx('pa');
    (async () => {
      await this.ui.dialogue(items);
      if (b.state !== 'dead') b.quizPause = false;
      this.state = prevState;
      if (after) after();
    })();
  }
  _quinnQuiz(i) {
    const b = this.boss;
    b.quizPending = true; b.quizIdx = i + 1; b.quizPause = true;
    const prevState = this.state;
    this.state = 'cutscene';
    (async () => {
      const q = QUIZZES[i];
      audio.sfx('pa');
      const res = await this.ui.dialogue([QUIZ_INTRO, { who: 'quinn', text: q.q, choices: q.choices }]);
      if (b.state === 'dead') return;
      b.quizPause = false; b.quizPending = false;
      this.state = prevState;
      if (res.ok) {
        b.stunT = 2.8;
        this.ui.spawnOno(new THREE.Vector3(b.x, 2.6, b.z), 'STUNNED BY COMPLIANCE!', 'pink');
        this.ui.banner('COMPLIANT!', 'she takes double damage — read the room');
      } else {
        b.rageT = 18;
        this.ui.spawnOno(new THREE.Vector3(b.x, 2.6, b.z), 'ENRAGED!', 'pink');
        this.ui.banner('ENRAGED!', 'per her last scream — she\'s faster now');
        audio.sfx('roar');
      }
    })();
  }

  // ---------------------------------------------------------------- enemies
  _updateEnemy(e, dt) {
    const p = this.player;
    e.t += dt;
    if (e.flash > 0) { e.flash -= dt; e.mesh.scale.setScalar((e.type === 'elite' ? 1.15 : 1) * (1 + e.flash * 1.2)); }
    else e.mesh.scale.setScalar(e.type === 'elite' ? 1.15 : 1);

    if (e.state === 'spawn') {
      const k = Math.min(1, e.t / 0.7);
      e.mesh.position.y = -1.6 + k * 1.6;
      if (k >= 1) { e.state = 'chase'; e.mesh.position.y = 0; }
      e.mesh.rotation.y = -angleTo(e.x, e.z, p.x, p.z) + Math.PI;
      e.blob.position.set(e.x, 0.02, e.z);
      return;
    }
    if (e.stagger > 0) {
      e.stagger -= dt;
      if (e.mesh.userData.shield) e.mesh.userData.shield.visible = false;
      e.mesh.rotation.z = Math.sin(this._t * 30) * 0.12;
      if (e.stagger <= 0) { e.mesh.rotation.z = 0; if (e.mesh.userData.shield) e.mesh.userData.shield.visible = true; }
      e.blob.position.set(e.x, 0.02, e.z);
      return;
    }

    const dP = dist(e.x, e.z, p.x, p.z);
    const toP = angleTo(e.x, e.z, p.x, p.z);

    // shared melee-lunge logic for interns/elites
    if (e.type === 'intern' || e.type === 'elite') {
      e.atkT -= dt;
      if (e.state === 'chase') {
        const spd = e.speed;
        e.x += Math.cos(toP) * spd * dt; e.z += Math.sin(toP) * spd * dt;
        this._separate(e);
        e.mesh.rotation.y = -toP + Math.PI;
        // walk anim
        const legs = e.mesh.userData.legs;
        if (legs) { const sw = Math.sin(e.t * 8) * 0.5; legs[0].rotation.x = sw; legs[1].rotation.x = -sw; }
        if (dP < (e.type === 'elite' ? 2.3 : 1.6) && e.atkT <= 0) {
          e.state = 'windup'; e.wT = e.type === 'elite' ? 0.7 : 0.5; e.wAim = toP;
        }
      } else if (e.state === 'windup') {
        e.wT -= dt;
        e.mesh.position.y = Math.sin(e.t * 40) * 0.04;
        e.wAim = toP; // track
        e.mesh.rotation.y = -e.wAim + Math.PI;
        if (e.wT <= 0) {
          e.state = 'lunge'; e.lT = e.type === 'elite' ? 0.3 : 0.34;
          e.lvx = Math.cos(e.wAim) * ENEMY[e.type].lungeSpd; e.lvz = Math.sin(e.wAim) * ENEMY[e.type].lungeSpd;
          audio.sfx('dash');
        }
      } else if (e.state === 'lunge') {
        e.lT -= dt;
        e.x += e.lvx * dt; e.z += e.lvz * dt;
        e.mesh.position.y = Math.abs(Math.sin(e.lT * 20)) * 0.15;
        if (dist(e.x, e.z, p.x, p.z) < e.r + p.r + 0.15) this._damagePlayer(e.dmg, e.x, e.z);
        if (e.lT <= 0) { e.state = 'recover'; e.rT = 0.6; e.mesh.position.y = 0; e.atkT = e.type === 'elite' ? 2.2 : rand(1.4, 2.4); }
      } else if (e.state === 'recover') {
        e.rT -= dt;
        if (e.rT <= 0) e.state = 'chase';
      }
      // elite shield faces player
      if (e.type === 'elite') {
        const sh = e.mesh.userData.shield;
        if (sh) { sh.position.set(Math.cos(toP) * 0.55, 0.9, Math.sin(toP) * 0.55); sh.rotation.y = -toP + Math.PI / 2; }
      }
    } else if (e.type === 'ghost') {
      const ideal = 6.5;
      const strafe = e.dir;
      e.mesh.position.y = 0.55 + Math.sin(e.t * 3) * 0.15;
      if (e.state !== 'shoot' && dP < 4) { // teleport away
        this.world.poof(e.x, e.z, 0.8, 0xdfe6ee);
        const np = this._edgePoint();
        e.x = np.x; e.z = np.z;
        this.world.poof(e.x, e.z, 0.8, 0xdfe6ee);
        audio.sfx('swoosh');
      }
      // orbit
      const radial = dP > ideal ? 1 : dP < ideal - 1.5 ? -0.7 : 0;
      const a = toP + Math.PI / 2 * strafe;
      e.x += (Math.cos(toP) * radial * e.speed + Math.cos(a) * e.speed * 0.8) * dt;
      e.z += (Math.sin(toP) * radial * e.speed + Math.sin(a) * e.speed * 0.8) * dt;
      e.mesh.rotation.y = -toP + Math.PI;
      if (Math.random() < 0.005) e.dir *= -1;
      e.atkT -= dt;
      if (e.atkT <= 0 && dP < 11) {
        e.atkT = ENEMY.ghost.fireCd * rand(0.85, 1.2);
        e.state = 'shoot';
        const aim = toP;
        this.world.spawnProj('invoice', e.x, e.z, aim, ENEMY.ghost.projSpd, { from: 'enemy', dmg: e.dmg, life: 4, y: 0.9 });
        audio.sfx('zip');
        e.state = 'chase';
      }
    } else if (e.type === 'imp') {
      e.hopT -= dt;
      if (e.state === 'chase') {
        e.x += Math.cos(toP) * e.speed * dt; e.z += Math.sin(toP) * e.speed * dt;
        this._separate(e);
        e.mesh.rotation.y = -toP + Math.PI;
        const legs = e.mesh.userData.legs;
        if (legs) { const sw = Math.sin(e.t * 16) * 0.6; legs[0].rotation.x = sw; legs[1].rotation.x = -sw; }
        if (dP < 1.3 && e.hopT <= 0) { e.state = 'windup'; e.wT = 0.3; e.wAim = toP; }
        if (e.hopT <= 0 && dP < 6 && dP > 2.5) { e.state = 'windup'; e.wT = 0.3; e.wAim = toP; }
      } else if (e.state === 'windup') {
        e.wT -= dt; e.wAim = toP;
        e.mesh.position.y = -Math.max(0, e.wT) * 0.4;
        if (e.wT <= 0) {
          e.state = 'lunge'; e.lT = 0.32;
          e.lvx = Math.cos(e.wAim) * 11; e.lvz = Math.sin(e.wAim) * 11;
          audio.sfx('dash');
        }
      } else if (e.state === 'lunge') {
        e.lT -= dt;
        e.x += e.lvx * dt; e.z += e.lvz * dt;
        e.mesh.position.y = Math.sin((0.32 - e.lT) / 0.32 * Math.PI) * 0.8;
        if (dist(e.x, e.z, p.x, p.z) < e.r + p.r + 0.15) this._damagePlayer(e.dmg, e.x, e.z);
        if (e.lT <= 0) {
          e.state = 'chase'; e.hopT = rand(1.8, 2.8);
          e.mesh.position.y = 0;
          if (Math.random() < 0.45) this.createPuddle(e.x, e.z, 0.9, 3.5, 7);
          this.world.burst(e.x, 0.3, e.z, { n: 4, color: 0x6b3f1d, spread: 1.5, up: 2, size: 0.08, life: 0.3 });
        }
      }
    }
    // arena clamp
    const { w, h } = this.world.arenaDim;
    e.x = clamp(e.x, -w / 2 + 0.7, w / 2 - 0.7);
    e.z = clamp(e.z, -h / 2 + 0.7, h / 2 - 0.7);
    e.mesh.position.x = e.x; e.mesh.position.z = e.z;
    if (e.type === 'ghost') { /* y handled */ }
    e.blob.position.set(e.x, 0.02, e.z);
  }

  _separate(e) {
    for (const o of this.enemies) {
      if (o === e || o.state === 'spawn') continue;
      const d = dist(e.x, e.z, o.x, o.z);
      if (d < 1.1 && d > 0.001) {
        const push = (1.1 - d) * 0.5;
        const a = angleTo(o.x, o.z, e.x, e.z);
        e.x += Math.cos(a) * push * 0.1; e.z += Math.sin(a) * push * 0.1;
      }
    }
  }

  // ---------------------------------------------------------------- projectiles & collisions
  _updateProjectiles(dt) {
    const p = this.player;
    const projs = this.world.projectiles;
    for (let i = projs.length - 1; i >= 0; i--) {
      const pr = projs[i];
      if (!pr || pr.dead) continue; // array may be cleared mid-loop (boss death)
      if (pr.from === 'enemy') {
        if (!p.dead && dist(pr.x, pr.z, p.x, p.z) < pr.r + p.r) {
          if (p.iT <= 0 && p.dashT <= 0) {
            this._damagePlayer(pr.dmg, pr.x, pr.z);
            this.world.killProj(pr);
          }
          continue;
        }
      } else {
        let hit = null;
        for (const e of this.enemies) {
          if (e.state === 'spawn') continue;
          if (dist(pr.x, pr.z, e.x, e.z) < pr.r + e.r) { hit = e; break; }
        }
        if (!hit && this.boss && this.boss.state !== 'dead' && dist(pr.x, pr.z, this.boss.x, this.boss.z) < pr.r + this.boss.r) hit = this.boss;
        if (hit) {
          // elite shield break
          if (hit.type === 'elite' && hit.stagger <= 0) {
            hit.stagger = 1.7;
            this.ui.spawnOno(new THREE.Vector3(hit.x, 2, hit.z), 'SHIELD BROKE!', 'white');
          }
          this._damageEnemy(hit, pr.dmg, Math.atan2(pr.vz, pr.vx));
          this.world.killProj(pr);
          continue;
        }
      }
    }
    // boss scythe sweep contact
    if (this._scythe && this.boss) {
      const b = this.boss;
      const d = dist(p.x, p.z, b.x, b.z);
      if (Math.abs(d - 3.6) < 0.95 && p.iT <= 0 && p.dashT <= 0) {
        this._damagePlayer(14 * DIFFS[this.diffKey].enemyDmg, b.x, b.z);
      }
    }
    // boss body contact for charges
    if (this.boss && (this.boss.state === 'charge')) {
      if (dist(p.x, p.z, this.boss.x, this.boss.z) < this.boss.r + p.r) this._damagePlayer(this.boss.chargeDmg || 15, this.boss.x, this.boss.z);
    }
  }

  // ---------------------------------------------------------------- bosses
  _updateBoss(b, dt) {
    const p = this.player;
    b.t += dt;
    if (b.flash > 0) { b.flash -= dt; b.mesh.scale.setScalar(1 + b.flash * 0.8); }
    else b.mesh.scale.setScalar(1);
    if (b.state === 'dead') return;
    if (b.quizPause) { b.mesh.position.x = b.x; b.mesh.position.z = b.z; return; }
    if (b.stunT > 0) {
      b.stunT -= dt;
      b.mesh.rotation.z = Math.sin(this._t * 25) * 0.1;
      b.blob.position.set(b.x, 0.02, b.z);
      return;
    }
    b.mesh.rotation.z = 0;
    if (b.rageT > 0) b.rageT -= dt;
    const rage = b.rageT > 0 ? 1.35 : 1;

    const toP = angleTo(b.x, b.z, p.x, p.z);
    const dP = dist(b.x, b.z, p.x, p.z);
    const { w, h } = this.world.arenaDim;
    b.atkT -= dt * rage;

    switch (b.kind) {
      case 'brad': this._brad(b, dt, toP, dP, rage); break;
      case 'ethel': this._ethel(b, dt, toP, dP, rage); break;
      case 'coffee': this._coffee(b, dt, toP, dP, rage); break;
      case 'quinn': this._quinn(b, dt, toP, dP, rage); break;
      case 'lich': this._lich(b, dt, toP, dP, rage); break;
    }
    // clamp
    b.x = clamp(b.x, -w / 2 + 1, w / 2 - 1);
    b.z = clamp(b.z, -h / 2 + 1, h / 2 - 1);
    b.mesh.position.x = b.x; b.mesh.position.z = b.z;
    b.blob.position.set(b.x, 0.02, b.z);
    this.ui.updateHUD({ bossHp: b.hp / b.maxHp });
  }

  _walk(b, dt, toP, spd) {
    b.x += Math.cos(toP) * spd * dt; b.z += Math.sin(toP) * spd * dt;
    b.mesh.rotation.y = -toP + Math.PI;
    const legs = b.mesh.userData.legs;
    if (legs) { const sw = Math.sin(b.t * 7) * 0.5; legs[0].rotation.x = sw; legs[1].rotation.x = -sw; }
  }

  // --- Brad: lunges + line sweep + summons
  _brad(b, dt, toP, dP, rage) {
    const diff = DIFFS[this.diffKey];
    if (b.state === 'idle') {
      if (dP > 2.2) this._walk(b, dt, toP, 2.2 * rage);
      if (b.atkT <= 0) {
        const frac = b.hp / b.maxHp;
        if (frac < 0.5 && !b.summoned) {
          b.summoned = true;
          this.ui.banner('BRAD', 'is flagging you to his manager (two interns)');
          for (let i = 0; i < 2; i++) this.spawnEnemy('intern');
        }
        const roll = Math.random();
        if (roll < 0.55 || dP < 3) {
          // triple lunge
          b.state = 'windup'; b.step = 0; b.wT = 0.55;
          b.tele = this.world.tele(b.x, b.z, 2, 0.55);
          audio.sfx('grunt');
        } else {
          // sweep dash across arena
          b.state = 'sweepTele'; b.sT = 0.8;
          b.sweepA = toP;
          this.world.lineTele(b.x, b.z, toP, 14, 2.2, 0.8);
          audio.sfx('pa');
        }
        b.atkT = rand(2.4, 3.4) / rage;
      }
    } else if (b.state === 'windup') {
      b.wT -= dt;
      if (b.wT <= 0) {
        const a = angleTo(b.x, b.z, this.player.x, this.player.z);
        b.lvx = Math.cos(a) * 11; b.lvz = Math.sin(a) * 11;
        b.chargeDmg = 14 * diff.enemyDmg;
        b.state = 'charge'; b.cT = 0.4;
        audio.sfx('dash');
      }
    } else if (b.state === 'charge') {
      b.cT -= dt;
      b.x += b.lvx * dt; b.z += b.lvz * dt;
      if (b.cT <= 0) {
        b.step++;
        if (b.step < 3) { b.state = 'windup'; b.wT = 0.4; this.world.tele(b.x, b.z, 2, 0.4); }
        else b.state = 'recover', b.rT = 0.8;
      }
    } else if (b.state === 'sweepTele') {
      b.sT -= dt;
      if (b.sT <= 0) {
        b.state = 'charge'; b.cT = 0.75;
        b.lvx = Math.cos(b.sweepA) * 15; b.lvz = Math.sin(b.sweepA) * 15;
        b.chargeDmg = 15 * diff.enemyDmg;
        audio.sfx('roar');
      }
    } else if (b.state === 'recover') {
      b.rT -= dt;
      if (b.rT <= 0) b.state = 'idle';
    }
    b.mesh.position.y = b.state === 'charge' ? Math.abs(Math.sin(b.t * 20)) * 0.2 : 0;
  }

  // --- Ethel: bullet patterns
  _ethel(b, dt, toP, dP, rage) {
    const diff = DIFFS[this.diffKey];
    const frac = b.hp / b.maxHp;
    // hover-strafe away from player
    const ideal = 6;
    const away = dP < ideal ? -1 : dP > ideal + 2 ? 0.6 : 0;
    const strafeA = toP + Math.PI / 2 * (b.strafeDir || 1);
    b.x += (Math.cos(toP + Math.PI) * away * 2.4 + Math.cos(strafeA) * 2.2) * dt * rage;
    b.z += (Math.sin(toP + Math.PI) * away * 2.4 + Math.sin(strafeA) * 2.2) * dt * rage;
    b.mesh.position.y = 0.8 + Math.sin(b.t * 2.5) * 0.25;
    b.mesh.rotation.y = -toP + Math.PI;
    if (b.atkT <= 0) {
      const roll = Math.random();
      if (roll < 0.4) {
        // radial burst
        const n = frac < 0.5 ? 14 : 10;
        for (let k = 0; k < n; k++) {
          const a = k / n * TAU + rand(0, 0.4);
          this.world.spawnProj('invoice', b.x, b.z, a, 6.5, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 5 });
        }
        audio.sfx('zip'); audio.sfx('thwack');
      } else if (roll < 0.75) {
        // aimed spread
        for (let k = -1; k <= 1; k++) {
          this.world.spawnProj('invoice', b.x, b.z, toP + k * 0.22, 8, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 5 });
        }
        audio.sfx('zip');
      } else {
        // audit sweep: rotating spray
        b.state = 'sweep'; b.sT = 2.4; b.sA = rand(0, TAU); b.sDir = Math.random() < 0.5 ? 1 : -1;
        b.mesh.rotation.y = -toP + Math.PI;
      }
      b.atkT = rand(1.7, 2.4) / rage;
    }
    if (b.state === 'sweep') {
      b.sT -= dt;
      b.sA += dt * 2.4 * b.sDir;
      if (!b.sAcc) b.sAcc = 0;
      b.sAcc -= dt;
      if (b.sAcc <= 0) {
        b.sAcc = 0.13;
        this.world.spawnProj('invoice', b.x, b.z, b.sA, 6, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 5 });
        this.world.spawnProj('invoice', b.x, b.z, b.sA + Math.PI, 6, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 5 });
      }
      if (b.sT <= 0) b.state = 'idle';
    }
  }

  // --- Coffee Elemental: charges + mug lobs + steam burst
  _coffee(b, dt, toP, dP, rage) {
    const diff = DIFFS[this.diffKey];
    const frac = b.hp / b.maxHp;
    if (frac < 0.5 && !b.enraged) {
      b.enraged = true; rage = 1.4;
      this.ui.spawnOno(new THREE.Vector3(b.x, 2.6, b.z), 'ENRAGED!', 'pink');
      audio.sfx('roar');
    }
    if (b.state === 'idle') {
      if (dP > 2.5) this._walk(b, dt, toP, 2.6 * (b.enraged ? 1.4 : 1));
      if (b.atkT <= 0) {
        const roll = Math.random();
        if (roll < 0.5) {
          b.state = 'chargeTele'; b.sT = 0.85;
          b.sweepA = toP;
          this.world.lineTele(b.x, b.z, toP, 12, 2, 0.85, 0xffb45c);
          audio.sfx('coffee');
        } else if (roll < 0.8 || dP > 5) {
          // mug lobs
          b.state = 'idle';
          for (let k = 0; k < 3; k++) {
            const a = toP + rand(-0.35, 0.35) + k * 0.18;
            const pr = this.world.spawnProj('mug', b.x, b.z, a, 8.5, {
              from: 'enemy', dmg: 9 * diff.enemyDmg, life: 5, y: 1.8,
              gravity: 9.5, vy: 4.2 + k,
              land: (m) => {
                audio.sfx('shatter');
                this.world.burst(m.x, 0.5, m.z, { n: 10, color: 0x6b3f1d, spread: 3, up: 3.5, size: 0.11, life: 0.4 });
                if (dist(this.player.x, this.player.z, m.x, m.z) < 1) this._damagePlayer(8 * diff.enemyDmg, m.x, m.z);
                this.createPuddle(m.x, m.z, 1, 4, 8);
              }
            });
          }
        } else {
          // steam radial burst
          const n = b.enraged ? 10 : 7;
          for (let k = 0; k < n; k++) {
            const a = k / n * TAU;
            this.world.spawnProj('orb', b.x, b.z, a, 5.5, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 3, color: 0xffb45c, y: 0.8 });
          }
          audio.sfx('fire');
        }
        b.atkT = rand(2.2, 3.2) / (b.enraged ? 1.4 : 1);
      }
    } else if (b.state === 'chargeTele') {
      b.sT -= dt;
      if (b.sT <= 0) {
        b.state = 'charge'; b.cT = 0.65;
        b.lvx = Math.cos(b.sweepA) * 13.5; b.lvz = Math.sin(b.sweepA) * 13.5;
        b.chargeDmg = 15 * diff.enemyDmg;
        audio.sfx('roar');
      }
    } else if (b.state === 'charge') {
      b.cT -= dt;
      b.x += b.lvx * dt; b.z += b.lvz * dt;
      b.mesh.position.y = Math.abs(Math.sin(b.t * 22)) * 0.22;
      if (b.cT <= 0) {
        b.state = 'recover'; b.rT = 0.7;
        this.world.burst(b.x, 0.4, b.z, { n: 8, color: 0x6b3f1d, spread: 2.5, up: 2.5, size: 0.1, life: 0.4 });
        if (b.enraged) this.createPuddle(b.x, b.z, 1.1, 4, 8);
      }
    } else if (b.state === 'recover') {
      b.rT -= dt;
      if (b.rT <= 0) b.state = 'idle';
    }
    // steam wisps
    if (Math.random() < 0.06) this.world.burst(b.x + rand(-0.4, 0.4), 1.7, b.z + rand(-0.4, 0.4), { n: 1, color: 0xcfc4e8, spread: 0.3, up: 1.5, size: 0.09, life: 0.8 });
  }

  // --- Quinn: swoops + feathers + vortex + quizzes
  _quinn(b, dt, toP, dP, rage) {
    const diff = DIFFS[this.diffKey];
    const wings = b.mesh.userData.wings;
    if (wings) { const fl = Math.sin(b.t * 9) * 0.5; wings[0].rotation.x = fl; wings[1].rotation.x = -fl; }
    const r = rage * (b.rageT > 0 ? 1.3 : 1);
    if (b.state === 'idle') {
      // hover toward mid-range
      const ideal = 4.5;
      const away = dP < ideal - 1 ? -1.4 : dP > ideal + 1 ? 1.2 : 0;
      const strafeA = toP + Math.PI / 2 * (b.strafeDir || 1);
      b.x += (Math.cos(toP) * away + Math.cos(strafeA) * 1.6) * dt * 2.2 * r;
      b.z += (Math.sin(toP) * away + Math.sin(strafeA) * 1.6) * dt * 2.2 * r;
      b.mesh.position.y = 0.4 + Math.sin(b.t * 3) * 0.2;
      b.mesh.rotation.y = -toP + Math.PI;
      if (b.atkT <= 0) {
        const roll = Math.random();
        if (roll < 0.4) {
          b.state = 'swoopTele'; b.sT = 0.6;
          b.sweepA = toP;
          this.world.lineTele(b.x, b.z, toP, 12, 1.8, 0.6, 0xff9ecb);
        } else if (roll < 0.75) {
          // feather spread
          const n = 9 + (b.rageT > 0 ? 3 : 0);
          for (let k = 0; k < n; k++) {
            const a = k / n * TAU + rand(0, 0.3);
            this.world.spawnProj('feather', b.x, b.z, a, 6.5, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 4 });
          }
          audio.sfx('zip');
        } else {
          // paperwork vortex
          this._spawnVortex(b.x + Math.cos(toP) * 3, b.z + Math.sin(toP) * 3);
          audio.sfx('fire');
        }
        b.atkT = rand(2.0, 2.9) / r;
      }
    } else if (b.state === 'swoopTele') {
      b.sT -= dt;
      b.mesh.rotation.y = -b.sweepA + Math.PI;
      if (b.sT <= 0) {
        b.state = 'charge'; b.cT = 0.55;
        b.lvx = Math.cos(b.sweepA) * 14; b.lvz = Math.sin(b.sweepA) * 14;
        b.chargeDmg = 14 * diff.enemyDmg;
        audio.sfx('dash');
      }
    } else if (b.state === 'charge') {
      b.cT -= dt;
      b.x += b.lvx * dt; b.z += b.lvz * dt;
      b.mesh.position.y = 0.4 + Math.abs(Math.sin(b.t * 18)) * 0.25;
      if (b.cT <= 0) { b.state = 'recover'; b.rT = 0.5; b.mesh.position.y = 0.4; }
    } else if (b.state === 'recover') {
      b.rT -= dt;
      if (b.rT <= 0) b.state = 'idle';
    }
  }
  _spawnVortex(x, z) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const paper = new THREE.Mesh(boxGeo(0.5, 0.02, 0.36), new THREE.MeshBasicMaterial({ color: 0xefe6d0 }));
      paper.position.y = i * 0.3; paper.rotation.y = i * 0.8;
      g.add(paper);
    }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9ecb, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    cone.position.y = 0.6; g.add(cone);
    g.position.set(x, 0.5, z);
    this.world.scene.add(g);
    this.vortices.push({ mesh: g, x, z, r: 0.8, life: 6, t: 0, tickT: 0 });
    this.ui.spawnOno(new THREE.Vector3(x, 2, z), 'PAPERWORK TORNADO', 'pink');
  }

  // --- Mortimer: rings, aimed, curse zones, summons, scythe, rim fire
  _lich(b, dt, toP, dP, rage) {
    const diff = DIFFS[this.diffKey];
    const orb = b.mesh.userData.orb;
    // hover away
    const ideal = 6.5;
    const away = dP < ideal ? -2 : 0;
    const strafeA = toP + Math.PI / 2 * (b.strafeDir || 1);
    b.x += (Math.cos(toP) * away + Math.cos(strafeA) * 2.6) * dt * rage;
    b.z += (Math.sin(toP) * away + Math.sin(strafeA) * 2.6) * dt * rage;
    b.mesh.position.y = 0.3 + Math.sin(b.t * 2) * 0.15;
    b.mesh.rotation.y = -toP + Math.PI;
    if (orb) orb.rotation.y += dt * 6;
    if (b.atkT <= 0) {
      const phase = b.phase;
      const roll = Math.random();
      if (phase === 1) {
        if (roll < 0.4) this._lichRing(b, 14, 6.2);
        else if (roll < 0.72) { for (let k = 0; k < 3; k++) setTimeout(() => b.state !== 'dead' && this.world.spawnProj('darkorb', b.x, b.z, angleTo(b.x, b.z, this.player.x, this.player.z) + rand(-0.1, 0.1), 8.5, { from: 'enemy', dmg: 9 * diff.enemyDmg, life: 5 }), k * 160); audio.sfx('zip'); }
        else this._lichCurse(b);
        b.atkT = rand(1.9, 2.6);
      } else if (phase === 2) {
        if (roll < 0.3) this._lichRing(b, 16, 6.5);
        else if (roll < 0.5) this._lichScythe(b);
        else if (roll < 0.72) this._lichCurse(b);
        else { this._lichSummon(); audio.sfx('roar'); }
        b.atkT = rand(2.1, 2.8);
      } else {
        if (roll < 0.28) this._lichRing(b, 18, 7);
        else if (roll < 0.48) this._lichSpiral(b);
        else if (roll < 0.68) this._lichScythe(b);
        else if (roll < 0.85) { for (let k = 0; k < 4; k++) setTimeout(() => b.state !== 'dead' && this.world.spawnProj('darkorb', b.x, b.z, angleTo(b.x, b.z, this.player.x, this.player.z) + rand(-0.15, 0.15), 9.5, { from: 'enemy', dmg: 9 * diff.enemyDmg, life: 5 }), k * 130); audio.sfx('zip'); }
        else this._lichCurse(b);
        b.atkT = rand(1.7, 2.3);
      }
    }
  }
  _lichRing(b, n, spd) {
    const off = rand(0, TAU);
    for (let k = 0; k < n; k++) {
      this.world.spawnProj('darkorb', b.x, b.z, off + k / n * TAU, spd, { from: 'enemy', dmg: 9 * DIFFS[this.diffKey].enemyDmg, life: 6 });
    }
    audio.sfx('zip'); audio.sfx('fire');
  }
  _lichSpiral(b) {
    if (b.spiralT) return;
    b.spiralT = 2.2; b.spiralA = rand(0, TAU);
  }
  _lichCurse(b) {
    const p = this.player;
    const tx = p.x + rand(-1, 1), tz = p.z + rand(-1, 1);
    this.world.tele(tx, tz, 2.2, 1.0, 0x7df29b);
    audio.sfx('spawn');
    setTimeout(() => {
      if (b.state === 'dead') return;
      this.world.burst(tx, 0.6, tz, { n: 14, color: 0x7df29b, spread: 1.5, up: 8, size: 0.13, life: 0.5 });
      audio.sfx('fire');
      if (dist(this.player.x, this.player.z, tx, tz) < 2.2) this._damagePlayer(18 * DIFFS[this.diffKey].enemyDmg, tx, tz);
    }, 1000);
  }
  _lichSummon() {
    this.ui.spawnOno(new THREE.Vector3(0, 3, -2), 'SKELETON SURGE!', 'white');
    const n = 3 + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) setTimeout(() => {
      if (!this.boss || this.boss.state === 'dead') return;
      this.spawnEnemy(pick(['intern', 'intern', 'imp']));
    }, i * 260);
  }
  _lichScythe(b) {
    if (this._scythe) return;
    audio.sfx('roar');
    const g = new THREE.Group();
    const pole = new THREE.Mesh(cylGeo(0.05, 0.05, 3.6, 6), toonMat(0x3a2c1c));
    pole.rotation.z = Math.PI / 2; g.add(pole);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 4), toonMat(0xdfe6ff, { emissive: 0x8a7cff, emissiveIntensity: 0.5 }));
    blade.rotation.z = Math.PI; blade.position.set(1.9, 0, 0); g.add(blade);
    g.position.set(b.x, 1, b.z);
    this.world.scene.add(g);
    this._scythe = { mesh: g, t: 0, dur: 4.6, ang: rand(0, TAU) };
  }
  _removeScythe() {
    if (this._scythe) { this.world.scene.remove(this._scythe.mesh); this._scythe = null; }
  }
  _lichRimFire() {
    const { w, h } = this.world.arenaDim;
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(boxGeo(w * 2, 0.1, 1.4), new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.4 }));
      m.position.set(0, 0.05, (i < 2 ? -1 : 1) * (h / 2 - 0.7));
      this.world.scene.add(m);
      this._rim = this._rim || []; this._rim.push(m);
    }
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(boxGeo(1.4, 0.1, h * 2), new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.4 }));
      m.position.set((i < 1 ? -1 : 1) * (w / 2 - 0.7), 0.05, 0);
      this.world.scene.add(m);
      this._rim.push(m);
    }
    this.world.shake(1);
  }

  // extra per-frame boss fx (called from main loop)
  bossFX(dt) {
    if (this.state !== 'play') return;
    const b = this.boss;
    if (b && b.spiralT > 0) {
      b.spiralT -= dt;
      b.spiralA += dt * 3.4;
      b._spAcc = (b._spAcc || 0) - dt;
      if (b._spAcc <= 0) {
        b._spAcc = 0.11;
        const diff = DIFFS[this.diffKey];
        this.world.spawnProj('darkorb', b.x, b.z, b.spiralA, 6.8, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 6 });
        this.world.spawnProj('darkorb', b.x, b.z, b.spiralA + Math.PI / 2, 6.8, { from: 'enemy', dmg: 8 * diff.enemyDmg, life: 6 });
      }
      if (b.spiralT <= 0) b.spiralT = 0;
    }
    if (this._scythe) {
      const s = this._scythe;
      s.t += dt;
      s.ang += dt * 1.5;
      const b2 = this.boss;
      s.mesh.position.set(b2.x, 1, b2.z);
      s.mesh.rotation.y = -s.ang;
      s.mesh.rotation.x = Math.sin(s.t * 3) * 0.1;
      if (s.t > s.dur) this._removeScythe();
    }
  }
}
