import * as THREE from 'three';
import { clamp, damp, angLerp, dist2, rnd, pick, TAU } from './util.js';
import { hasLOS } from './house.js';

const skinTones = [0xf2c9a0, 0xe0a878, 0xc98d5f, 0x9a6b4f];

export function actorMesh(def) {
  const grp = new THREE.Group();
  const skin = def.skin ?? pick(skinTones);
  const bodyMat = new THREE.MeshLambertMaterial({ color: def.color });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 0.52, 4, 10), bodyMat);
  body.position.y = 0.72;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), new THREE.MeshLambertMaterial({ color: skin }));
  head.position.y = 1.36;
  const eyeW = new THREE.SphereGeometry(0.055, 6, 5);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x11121c });
  const e1 = new THREE.Mesh(eyeW, eyeM), e2 = new THREE.Mesh(eyeW, eyeM);
  e1.position.set(-0.09, 1.4, 0.24); e2.position.set(0.09, 1.4, 0.24);
  grp.add(body, head, e1, e2);

  const box = (w, h, d, c, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z); m.rotation.x = rx;
    grp.add(m);
    return m;
  };
  const hat = def.hat;
  if (hat === 'cap') { box(0.44, 0.1, 0.44, 0x31609e, 0, 1.6, 0.02); box(0.4, 0.05, 0.22, 0x31609e, 0, 1.56, 0.34); }
  if (hat === 'bun') { const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshLambertMaterial({ color: def.hair || 0x6e4a35 })); s.position.set(0, 1.62, -0.1); grp.add(s); box(0.5, 0.06, 0.1, 0xa4463c, 0, 1.42, 0.1); }
  if (hat === 'headphones') { box(0.1, 0.12, 0.1, 0x22232e, -0.3, 1.45, 0.02); box(0.1, 0.12, 0.1, 0x22232e, 0.3, 1.45, 0.02); box(0.56, 0.07, 0.08, 0x22232e, 0, 1.66, 0); box(0.06, 0.28, 0.06, 0x22232e, 0.02, 1.12, 0.33); }
  if (hat === 'kidcap') { box(0.4, 0.12, 0.4, 0xd98e2b, 0, 1.6, 0); box(0.3, 0.06, 0.25, 0xd98e2b, 0, 1.57, -0.28); }
  if (hat === 'blazer') { box(0.66, 0.5, 0.4, 0xd8cfe0, 0, 0.95, 0.02); box(0.18, 0.12, 0.02, 0xffffff, 0.18, 1.1, 0.22); box(0.24, 0.3, 0.03, 0xf0e6d2, 0.3, 0.9, 0.26, -0.4); }
  if (hat === 'prof') {
    box(0.52, 0.08, 0.52, 0x2e2a44, 0, 1.68, 0);
    box(0.34, 0.16, 0.34, 0x2e2a44, 0, 1.78, 0);
    box(0.14, 0.04, 0.04, 0xffcf5c, 0.3, 1.7, 0.1, 0.6);
    const mag = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 10), new THREE.MeshLambertMaterial({ color: 0x9a8a3f }));
    mag.position.set(0.36, 1.05, 0.2); grp.add(mag);
    box(0.05, 0.3, 0.05, 0x9a8a3f, 0.36, 0.85, 0.2);
  }
  if (hat === 'nanabun') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xcfc8c0 }));
    s.position.set(0, 1.64, -0.08); grp.add(s);
    box(0.62, 0.55, 0.42, 0x7a4f63, 0, 0.92, 0.01);
    box(0.26, 0.2, 0.12, 0x443a58, -0.34, 0.66, 0.16);
  }
  if (def.torch) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x22232e }));
    t.rotation.x = Math.PI / 2;
    t.position.set(0.3, 1.02, 0.35);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }));
    glow.position.set(0.3, 1.02, 0.52);
    grp.add(t, glow);
  }
  // blob shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshBasicMaterial({ color: 0x0a0814, transparent: true, opacity: 0.45 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  grp.add(shadow);
  const sc = def.size || 1;
  grp.scale.setScalar(sc);
  return grp;
}

export class Actor {
  constructor(house, def, game) {
    this.house = house;
    this.def = def;
    this.game = game;
    this.id = def.id;
    this.name = def.name;
    this.emoji = def.emoji;
    this.fear = def.startFear || 0;
    this.immune = !!def.immune;
    this.state = 'act';
    this.pos = new THREE.Vector3();
    const start = house.nodeById(def.start || 'hall');
    this.pos.set(start.x, start.y, start.z);
    this.yaw = rnd(TAU);
    this.targetYaw = this.yaw;
    this.path = null;
    this.pathIdx = 0;
    this.actT = rnd(0.5, 1.5);
    this.actDur = this.actT;
    this.stepIdx = 0;
    this.plan = def.plan || [];
    this.actionEmoji = '';
    this.lookTarget = null;
    this.lookT = 0;
    this.investT = 0;
    this.lastRational = 0;
    this.bubbleT = 0;
    this.walkPhase = 0;
    this.gone = false;
    this.fledAt = 0;
    this.ambientT = rnd(1, 6);
    this.possessed = false;
    this.flashlight = null;
    this.visionMul = 1;
    this.mesh = actorMesh(def);
    this.mesh.position.copy(this.pos);
    if (def.torch) {
      this.flashlight = new THREE.SpotLight(0xfff2c8, 60, 16, 0.42, 0.5, 1.4);
      this.flashlight.position.set(0.3, 1.02, 0.4);
      const tgt = new THREE.Object3D();
      this.flashlightTarget = tgt;
      this.mesh.add(this.flashlight, tgt);
      this.flashlight.target = tgt;
    }
  }

  seeRange() {
    const base = this.def.range ?? 8;
    if (this.def.torch) return base * 1.1;
    const dark = this.game.roomDarkAt(this.pos);
    return base * (dark ? 0.62 : 1) * (1 + this.fear * 0.45) * this.visionMul;
  }

  canSee(x, z, y) {
    if (this.gone || this.state === 'flee') return false;
    if (Math.abs((y >= 3 ? 1 : 0) - (this.pos.y >= 3 ? 1 : 0)) > 0) return false;
    const d = dist2(this.pos.x, this.pos.z, x, z);
    if (d > this.seeRange()) return false;
    const ang = Math.atan2(x - this.pos.x, z - this.pos.z);
    let diff = Math.abs(((ang - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI);
    const fov = (this.def.fov ?? 1.9) * (this.def.torch ? 0.55 : 1);
    if (diff > fov / 2) return false;
    const f = this.pos.y >= 3 ? 1 : 0;
    return hasLOS(this.house.walls, this.pos.x, this.pos.z, x, z, f);
  }

  // true if the point is anywhere "in front-ish" and visible (peripheral awareness)
  canSense(x, z, y) {
    if (this.gone || this.state === 'flee') return false;
    if ((y >= 3 ? 1 : 0) !== (this.pos.y >= 3 ? 1 : 0)) return false;
    if (dist2(this.pos.x, this.pos.z, x, z) > this.seeRange() * 1.5) return false;
    const f = this.pos.y >= 3 ? 1 : 0;
    return hasLOS(this.house.walls, this.pos.x, this.pos.z, x, z, f);
  }

  addFear(amount, game, opts = {}) {
    if (this.immune) return 0;
    if (game.funt && !game.funt.gone && !this.def.boss && !opts.direct &&
        dist2(this.pos.x, this.pos.z, game.funt.pos.x, game.funt.pos.z) < game.funAuraR) {
      amount *= 0.15;
      if (Math.random() < 0.5) game.debuff(this);
    }
    if (this.def.boss) amount *= opts.direct ? 1 : (opts.storm ? 2.2 : 0.16);
    if (opts.head) amount *= 1.5;
    this.fear = clamp(this.fear + amount, 0, 1);
    return this.fear;
  }

  walkTo(x, y, z, fast = false) {
    const from = this.house.nearestNode(this.pos.x, this.pos.y, this.pos.z);
    const to = this.house.nearestNode(x, Math.max(0, y), z);
    const p = this.house.path(from.id, to.id);
    if (!p || p.length === 0) { this.state = 'act'; this.actT = 0.6; this.actDur = 0.6; return false; }
    this.path = p.map(n => ({ x: n.x, y: n.y, z: n.z }));
    this.path.push({ x, y: Math.max(0, y), z });
    this.pathIdx = 0;
    this.state = 'walk';
    this.fast = fast;
    return true;
  }

  update(dt, all, game) {
    if (this.gone) return;
    this.bubbleT = Math.max(0, this.bubbleT - dt);
    this.ambientT -= dt;
    if (this.ambientT <= 0 && !game.talking) {
      this.ambientT = rnd(7, 16);
      if (this.def.ambient && Math.random() < 0.6 && !this.def.immune) {
        game.showBubble(this, pick(this.def.ambient), 3.4);
      } else if (this.def.ambient) {
        game.showBubble(this, pick(this.def.ambient), 3.4);
      }
    }

    if (this.possessed) { this.possessUpdate(dt, game); return; }

    if (this.state === 'walk') {
      this.doWalk(dt, game);
    } else if (this.state === 'act') {
      this.actT -= dt;
      if (this.lookTarget && this.lookT > 0) {
        this.lookT -= dt;
        this.targetYaw = Math.atan2(this.lookTarget.x - this.pos.x, this.lookTarget.z - this.pos.z);
      } else this.lookTarget = null;
      if (this.actT <= 0) this.advancePlan(game);
    } else if (this.state === 'investigate') {
      this.doWalk(dt, game);
      if (this.state !== 'walk') { // arrived
        this.state = 'investigateLook';
        this.investT = 2.2 + (this.fear < 0.25 ? 1.2 : 0);
      }
    } else if (this.state === 'investigateLook') {
      this.investT -= dt;
      if (this.lookTarget) this.targetYaw = Math.atan2(this.lookTarget.x - this.pos.x, this.lookTarget.z - this.pos.z);
      else this.targetYaw += dt * 1.9;
      if (this.investT <= 0) {
        this.state = 'act';
        this.actT = rnd(0.4, 1); this.actDur = this.actT;
        if (this.fear > 0.82) this.startFlee(game);
      }
    } else if (this.state === 'flee') {
      this.doWalk(dt, game);
      if (this.state !== 'flee' && this.pos.z > 5.9) this.escape(game);
    } else if (this.state === 'follow') {
      this.doFollow(dt, game);
    }

    // fear decay
    if (!this.immune && !this.def.boss) {
      let others = 0;
      for (const a of all) if (a !== this && !a.gone && dist2(a.pos.x, a.pos.z, this.pos.x, this.pos.z) < 3.2 && !a.def.child) others++;
      let decay = game.fearDecay * (1 + Math.min(others, 2) * 0.65);
      if (game.funt && !game.funt.gone) {
        const df = dist2(game.funt.pos.x, game.funt.pos.z, this.pos.x, this.pos.z);
        if (df < game.funAuraR) decay *= 2.4;
      }
      this.fear = clamp(this.fear - decay * dt, 0, 1);
    }
    if (this.fear > 0.82 && !this.immune && !this.def.child && this.state !== 'flee' && !this.def.boss) this.startFlee(game);
    if (this.def.boss && this.fear >= 0.999 && this.state !== 'flee') this.startFlee(game);

    // mesh transform
    const bob = this.state === 'walk' || this.state === 'flee' ? Math.sin(this.walkPhase) * 0.045 : Math.sin(game.time * 2.4 + this.id.length) * 0.018;
    this.mesh.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    const tremble = this.fear > 0.5 && this.state !== 'flee' ? 1 : 0;
    if (tremble) this.mesh.position.x += Math.sin(game.time * 40) * 0.02;
    this.yaw = angLerp(this.yaw, this.targetYaw, 1 - Math.exp(-7 * dt));
    this.mesh.rotation.y = this.yaw;
    if (this.flashlightTarget) {
      this.flashlightTarget.position.set(Math.sin(this.yaw) * 4, 1, Math.cos(this.yaw) * 4);
      const lx = this.mesh.worldToLocal(this.flashlightTarget.position.clone());
      this.flashlightTarget.position.copy(lx);
      this.flashlightTarget.updateMatrixWorld();
    }
  }

  doWalk(dt, game) {
    if (!this.path) { this.state = 'act'; this.actT = 0.5; return; }
    const tgt = this.path[this.pathIdx];
    const sp = (this.def.speed || 1.8) * (this.state === 'flee' ? 2.4 : 1) * (this.fear > 0.5 ? 1.25 : 1);
    const dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, dy = tgt.y - this.pos.y;
    const d = Math.hypot(dx, dz);
    if (d < 0.16) {
      this.pos.x = tgt.x; this.pos.z = tgt.z; this.pos.y = damp(this.pos.y, tgt.y, 8, dt);
      this.pathIdx++;
      if (this.pathIdx >= this.path.length) {
        this.path = null;
        if (this.state === 'flee') { if (this.pos.z > 5.9) this.escape(game); else { this.state = 'act'; this.actT = 0.4; } }
        else if (this.pendingAct) {
          const s = this.pendingAct;
          this.pendingAct = null;
          this.state = 'act';
          this.actT = s.dur || 4; this.actDur = this.actT;
          this.actionEmoji = s.act || '';
        } else if (this.state !== 'investigate') {
          this.state = 'act';
          this.actT = rnd(0.8, 1.8); this.actDur = this.actT;
        }
      }
      return;
    }
    if (Math.abs(dy) > 0.02) this.pos.y = damp(this.pos.y, tgt.y, 6, dt);
    this.pos.x += dx / d * sp * dt;
    this.pos.z += dz / d * sp * dt;
    this.targetYaw = Math.atan2(dx, dz);
    this.walkPhase += dt * (this.state === 'flee' ? 22 : 11);
    this.pos.y = this.path && this.path[this.pathIdx] ? damp(this.pos.y, tgt.y, 6, dt) : this.pos.y;
  }

  advancePlan(game) {
    if (!this.plan.length) {
      this.actionEmoji = this.def.idleAct || '';
      const cands = this.house.nodes.filter(n => n.room && n.floor === (this.pos.y >= 3 ? 1 : 0) && n.id !== 'garden');
      const t = pick(cands);
      if (!this.walkTo(t.x, t.y, t.z)) {
        this.state = 'act';
        this.actT = rnd(1.5, 3.5); this.actDur = this.actT;
      }
      return;
    }
    const step = this.plan[this.stepIdx % this.plan.length];
    this.stepIdx++;
    if (step.node) {
      const n = this.house.nodeById(step.node);
      if (n) {
        const arrived = dist2(n.x, n.z, this.pos.x, this.pos.z) < 0.6 && Math.abs(n.y - this.pos.y) < 1;
        if (!arrived) {
          this.pendingAct = step;
          this.walkTo(n.x, n.y, n.z);
          return;
        }
      }
    }
    this.actionEmoji = step.act || '';
    this.state = 'act';
    this.actT = step.dur || 4; this.actDur = this.actT;
  }

  startFlee(game) {
    if (this.state === 'flee' || this.gone) return;
    if (!this.walkTo(this.house.frontDoor.x, 0, 8.6, true)) { this.escape(game); return; }
    this.state = 'flee';
    if (this.def.fleeLines) game.showBubble(this, pick(this.def.fleeLines), 3);
    game.onFleeStarted(this);
  }

  escape(game) {
    if (this.gone) return;
    this.gone = true;
    this.state = 'gone';
    this.actionEmoji = '';
    this.mesh.visible = false;
    this.game.onActorGone(this);
  }

  startInvestigate(x, y, z, game) {
    if (this.gone || this.possessed) return;
    if (this.state === 'flee') return;
    if (this.def.child && this.state === 'follow') return;
    this.lookTarget = { x, y, z };
    const inFront = Math.abs(((Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI) < 0.6;
    if (inFront && dist2(x, z, this.pos.x, this.pos.z) < 2.2) {
      this.lookT = 1.6;
      if (this.state === 'walk') { /* stop walking */ this.path = null; this.state = 'act'; this.actT = 1.4; this.actDur = 1.4; }
      return;
    }
    if (this.state === 'act' && dist2(x, z, this.pos.x, this.pos.z) < this.seeRange()) {
      this.lookT = 1.8;
      this.targetYaw = Math.atan2(x - this.pos.x, z - this.pos.z);
      return;
    }
    if (Math.random() < this.investigateProb()) {
      if (this.walkTo(x, y >= 3 ? y : Math.round(y / 3) * 3, z)) {
        this.state = 'investigate';
        this.resumeAfterInvest = true;
        if (this.def.noticeLines && this.bubbleT <= 0) game.showBubble(this, pick(this.def.noticeLines), 2.6);
      }
    } else if (this.def.noticeLines && this.bubbleT <= 0 && Math.random() < 0.5) {
      game.showBubble(this, pick(this.def.noticeLines), 2.4);
      this.lookT = 1.2;
    }
  }

  investigateProb() {
    return clamp(0.25 + this.fear * 0.75, 0.2, 0.95);
  }

  doFollow(dt, game) {
    const p = game.playerPos();
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const sameFloor = Math.abs(p.y - this.pos.y) < 3.4;
    if (d > 2.6 && sameFloor) {
      this.pos.x += dx / d * (this.def.speed || 1.4) * dt;
      this.pos.z += dz / d * (this.def.speed || 1.4) * dt;
      this.targetYaw = Math.atan2(dx, dz);
      this.walkPhase += dt * 10;
      if (d < 4 && Math.random() < dt * 0.12 && this.def.childLines) game.showBubble(this, pick(this.def.childLines), 2.6);
    }
    const ty = game.groundY(p.x, p.z, p.y);
    this.pos.y = damp(this.pos.y, ty, 4, dt);
  }

  possessUpdate(dt, game) {
    const m = game.inputMove();
    const spd = (this.def.speed || 1.8) * 2.6;
    if (m.x || m.z) {
      const ca = game.camYaw;
      const vx = m.x * Math.cos(ca) + m.z * Math.sin(ca);
      const vz = -m.x * Math.sin(ca) + m.z * Math.cos(ca);
      const l = Math.hypot(vx, vz);
      this.pos.x += vx / l * spd * dt * l;
      this.pos.z += vz / l * spd * dt * l;
      this.pos.x = clamp(this.pos.x, -7.8, 7.8);
      this.pos.z = clamp(this.pos.z, -5.8, 5.8);
      const gy = game.groundY(this.pos.x, this.pos.z, this.pos.y);
      this.pos.y = damp(this.pos.y, gy, 10, dt);
      this.targetYaw = Math.atan2(vx, vz);
      this.walkPhase += dt * 16;
    }
  }

  // called by game after possession ends
  postPossess(game) {
    this.possessed = false;
    this.fear = clamp(this.fear + 0.18, 0, 1);
    this.path = null;
    this.stepIdx = 0;
    this.state = 'act';
    this.actT = 0.2;
    this.actionEmoji = '❗';
    if (this.def.wakeLines) game.showBubble(this, pick(this.def.wakeLines), 3);
  }
}
