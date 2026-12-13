import * as THREE from 'three';
import { shortAngle, inCone } from './entities.js';

function labelTex(text, opts) {
  const o = opts || {};
  const c = document.createElement('canvas');
  c.width = o.w || 256; c.height = o.h || 128;
  const x = c.getContext('2d');
  x.clearRect(0, 0, c.width, c.height);
  x.fillStyle = o.color || '#33294a';
  x.font = `900 ${o.size || 60}px Nunito, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const BOSS_GEO = {};
function sph(r, s) { const k = 'bs' + r + '_' + s; if (!BOSS_GEO[k]) BOSS_GEO[k] = new THREE.SphereGeometry(r, s, s); return BOSS_GEO[k]; }
function box(w, h, d) { const k = 'bb' + w + '_' + h + '_' + d; if (!BOSS_GEO[k]) BOSS_GEO[k] = new THREE.BoxGeometry(w, h, d); return BOSS_GEO[k]; }
function cyl(rt, rb, h, s) { const k = 'bc' + rt + '_' + rb + '_' + h + '_' + s; if (!BOSS_GEO[k]) BOSS_GEO[k] = new THREE.CylinderGeometry(rt, rb, h, s); return BOSS_GEO[k]; }
function mstd(color, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.8 }, opts || {})); }
function mk(g, m, x, y, z) { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }

class BaseBoss {
  constructor(scene, ctx, cfg) {
    this.ctx = ctx;
    this.scene = scene;
    this.cfg = cfg;
    this.hp = cfg.hp;
    this.maxHp = cfg.hp;
    this.name = cfg.name;
    this.sub = cfg.sub;
    this.radius = cfg.radius;
    this.pos = new THREE.Vector3(cfg.x, 0, cfg.z);
    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    scene.add(this.group);
    this.stagger = 0;
    this.flashT = 0;
    this.dead = false;
    this.gone = false;
    this.deathT = 0;
    this.patternT = 1.2;
    this.patternIdx = 0;
    this.mats = [];
    this.t = 0;
    this.coreExposed = false;
    this.coreT = 0;
    scene.traverse && null;
  }
  collectMats() {
    this.mats = [];
    this.group.traverse(o => { if (o.isMesh && o.material && o.material.emissive) this.mats.push(o.material); });
  }
  addFace(size, y, z) {
    this.faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.faceMat);
    f.position.set(0, y, z);
    this.group.add(f);
    return f;
  }
  setFace(state) {
    if (!this.faceMat) return;
    if (!this.faceCache) this.faceCache = {};
    if (!this.faceCache[state]) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const x = c.getContext('2d');
      x.strokeStyle = '#33294a'; x.fillStyle = '#33294a';
      x.lineWidth = 7; x.lineCap = 'round';
      if (state === 'angry') {
        x.lineWidth = 9;
        x.beginPath(); x.moveTo(20, 34); x.lineTo(46, 46); x.stroke();
        x.beginPath(); x.moveTo(108, 34); x.lineTo(82, 46); x.stroke();
        x.beginPath(); x.ellipse(36, 58, 8, 10, 0, 0, 7); x.fill();
        x.beginPath(); x.ellipse(92, 58, 8, 10, 0, 0, 7); x.fill();
        x.beginPath(); x.moveTo(40, 92); x.lineTo(50, 84); x.lineTo(60, 92); x.lineTo(70, 84); x.lineTo(80, 92); x.stroke();
      } else if (state === 'hurt') {
        x.lineWidth = 8;
        x.beginPath(); x.moveTo(26, 40); x.lineTo(44, 56); x.stroke();
        x.beginPath(); x.moveTo(44, 40); x.lineTo(26, 56); x.stroke();
        x.beginPath(); x.moveTo(84, 40); x.lineTo(102, 56); x.stroke();
        x.beginPath(); x.moveTo(102, 40); x.lineTo(84, 56); x.stroke();
        x.beginPath(); x.arc(64, 92, 10, Math.PI, 0); x.stroke();
      } else if (state === 'gloat') {
        x.beginPath(); x.ellipse(36, 54, 7, 9, 0, 0, 7); x.fill();
        x.beginPath(); x.ellipse(92, 54, 7, 9, 0, 0, 7); x.fill();
        x.beginPath(); x.arc(64, 80, 18, 0.2, Math.PI - 0.2); x.stroke();
        x.lineWidth = 6;
        x.beginPath(); x.arc(24, 66, 8, Math.PI + 0.4, -0.4); x.stroke();
        x.beginPath(); x.arc(104, 66, 8, Math.PI + 0.4, -0.4); x.stroke();
      } else {
        x.beginPath(); x.ellipse(36, 52, 7, 10, 0, 0, 7); x.fill();
        x.beginPath(); x.ellipse(92, 52, 7, 10, 0, 0, 7); x.fill();
        x.beginPath(); x.arc(64, 78, 12, 0.15, Math.PI - 0.15); x.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.faceCache[state] = t;
    }
    this.faceMat.map = this.faceCache[state];
    this.faceMat.needsUpdate = true;
  }
  takeHit(dmg, hitPos) {
    if (this.dead || this.stagger > 0) return 0;
    const eff = this.coreExposed ? 2 : (this.cfg.coreOnly ? 0 : dmg);
    if (eff <= 0) {
      this.ctx.audio.clang();
      this.ctx.ui.ftext({ x: this.pos.x, y: 3, z: this.pos.z }, 'ineffective!', '#9d93b8', 15);
      return 0;
    }
    this.hp -= eff;
    this.stagger = 0.3;
    this.flashT = 0.22;
    this.ctx.audio.bonk();
    const dx = this.pos.x - hitPos.x, dz = this.pos.z - hitPos.z;
    const d = Math.hypot(dx, dz) || 1;
    this.pos.x += dx / d * 0.4;
    this.pos.z += dz / d * 0.4;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.setFace('hurt');
      this.ctx.audio.roar();
    }
    return eff;
  }
  update(dt, ctx) {
    this.t += dt;
    if (this.dead) {
      this.deathT += dt;
      const f = Math.min(1, this.deathT / 1.4);
      this.group.position.y = -f * 3;
      this.group.scale.setScalar(1 - f * 0.85);
      this.group.rotation.y += dt * 5;
      if (Math.random() < dt * 30) {
        this.ctx.particles.spawn({ x: this.pos.x + (Math.random() - 0.5) * 3, y: 1 + Math.random() * 2, z: this.pos.z + (Math.random() - 0.5) * 3 }, { n: 4, color: '#7ef0d0', speed: 5, up: 3, life: 0.8, grav: -2 });
      }
      if (this.deathT > 1.4) this.gone = true;
      return;
    }
    this.stagger = Math.max(0, this.stagger - dt);
    if (this.flashT > 0) {
      this.flashT -= dt;
      const on = this.flashT > 0;
      this.mats.forEach(m => { m.emissive.setHex(on ? 0xffffff : (m.userData.baseEmissive || 0x000000)); });
    } else if (this.mats.length && !this.mats[0].userData.init) {
      this.mats.forEach(m => { m.userData.baseEmissive = m.emissive.getHex(); m.userData.init = true; });
    }
    this.behave(dt, ctx);
    this.group.position.set(this.pos.x, this.group.position.y, this.pos.z);
  }
  behave() {}
  clampPos() {
    const b = this.ctx.world.bounds;
    this.pos.x = Math.max(-b.x + 1, Math.min(b.x - 1, this.pos.x));
    this.pos.z = Math.max(-b.z + 1, Math.min(b.z - 1, this.pos.z));
  }
  moveTowardPlayer(dt, speed) {
    const pl = this.ctx.player.pos;
    const dx = pl.x - this.pos.x, dz = pl.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 3.2) {
      this.pos.x += dx / d * speed * dt;
      this.pos.z += dz / d * speed * dt;
      this.clampPos();
    }
    const a = Math.atan2(dx, dz);
    this.group.rotation.y += shortAngle(a - this.group.rotation.y) * Math.min(1, dt * 4);
  }
}

export class TicketBot extends BaseBoss {
  constructor(scene, ctx, x, z) {
    super(scene, ctx, { hp: 6, name: 'TICKETBOT-9000', sub: 'now serving: violence', radius: 1.6, x, z, coreOnly: false });
    const bodyM = mstd('#e0d4bb');
    this.body = mk(box(2.0, 2.6, 1.3), bodyM, 0, 1.5, 0);
    const screenM = mstd('#33294a');
    this.screen = mk(box(1.5, 1.0, 0.12), screenM, 0, 1.9, 0.72);
    this.head = mk(box(1.1, 0.5, 0.9), mstd('#c9a227'), 0, 3.05, 0);
    this.armL = mk(box(0.4, 1.6, 0.4), mstd('#c9a227'), -1.35, 1.6, 0);
    this.armR = mk(box(0.4, 1.6, 0.4), mstd('#c9a227'), 1.35, 1.6, 0);
    this.slot = mk(box(1.1, 0.2, 0.1), mstd('#33294a'), 0, 0.9, 0.7);
    this.group.add(this.body, this.screen, this.head, this.armL, this.armR, this.slot);
    this.faceMat = new THREE.MeshBasicMaterial({ transparent: true });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), this.faceMat);
    face.position.set(0, 1.9, 0.8);
    this.group.add(face);
    this.setFace('normal');
    this.collectMats();
    this.state = 'idle';
    this.stateT = 0;
    this.spinDir = null;
  }
  behave(dt) {
    this.stateT -= dt;
    if (this.state === 'idle') {
      this.moveTowardPlayer(dt, 1.3);
      this.group.position.y = Math.abs(Math.sin(this.t * 3)) * 0.12;
      if (this.stateT <= 0) {
        const order = ['spit', 'dispense', 'spit', 'spin'];
        this.state = order[this.patternIdx % 4];
        this.patternIdx++;
        this.stateT = this.state === 'spin' ? 0.75 : 0.55;
        if (this.state === 'spit') this.setFace('angry');
        if (this.state === 'spin') { this.setFace('gloat'); this.ctx.audio.buzz(); }
        if (this.state === 'dispense') this.ctx.audio.ticket();
      }
    } else if (this.state === 'spit') {
      this.group.position.y = Math.sin(this.t * 30) * 0.05;
      if (this.stateT <= 0) {
        const pl = this.ctx.player.pos;
        for (let k = -1; k <= 1; k++) {
          const a = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) + k * 0.3;
          this.ctx.projectiles.spawn('paper', { x: this.pos.x, y: 1.9, z: this.pos.z }, { x: Math.sin(a), z: Math.cos(a) }, { speed: 7.5 });
        }
        this.ctx.audio.ticket();
        this.setFace('normal');
        this.state = 'idle';
        this.stateT = 1.4;
      }
    } else if (this.state === 'dispense') {
      if (this.stateT <= 0) {
        for (const sx of [-1.6, 1.6]) {
          this.ctx.spawnSoul('docile', { x: this.pos.x + sx, z: this.pos.z + 0.5 }, { patience: 9.5 });
        }
        this.state = 'idle';
        this.stateT = 1.6;
      }
    } else if (this.state === 'spin') {
      this.armL.rotation.z = Math.sin(this.t * 20) * 0.5;
      this.armR.rotation.z = -Math.sin(this.t * 20) * 0.5;
      if (this.stateT <= 0 && !this.spinDir) {
        const pl = this.ctx.player.pos;
        const a = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        this.spinDir = { x: Math.sin(a), z: Math.cos(a) };
        this.stateT = 0.55;
        this.ctx.audio.roar();
      } else if (this.spinDir) {
        const oldX = this.pos.x, oldZ = this.pos.z;
        this.pos.x += this.spinDir.x * 13 * dt;
        this.pos.z += this.spinDir.z * 13 * dt;
        const b = this.ctx.world.bounds;
        if (Math.abs(this.pos.x) > b.x - 1.5 || Math.abs(this.pos.z) > b.z - 1.5) {
          this.pos.x = oldX; this.pos.z = oldZ;
          this.state = 'dizzy';
          this.stateT = 0.9;
          this.spinDir = null;
          this.ctx.audio.shock();
          this.ctx.ui.shake(0.4);
        }
        const pl = this.ctx.player.pos;
        if (Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z) < this.radius + 0.4) {
          if (!this.ctx.player.iframes) this.ctx.damagePlayer(1, 'botspin');
        }
      }
    } else if (this.state === 'dizzy') {
      this.setFace('hurt');
      this.group.rotation.z = Math.sin(this.t * 10) * 0.1;
      if (this.stateT <= 0) {
        this.group.rotation.z = 0;
        this.setFace('normal');
        this.state = 'idle';
        this.stateT = 0.8;
      }
    }
  }
}

export class Gerald extends BaseBoss {
  constructor(scene, ctx, x, z) {
    super(scene, ctx, { hp: 8, name: 'GERALD THE ETERNAL', sub: 'waiting since 1987', radius: 1.9, x, z, coreOnly: false });
    const chairM = mstd('#b0654a');
    this.chair = new THREE.Group();
    this.chair.add(mk(box(2.6, 0.5, 2.2), chairM, 0, 0.55, 0));
    this.chair.add(mk(box(2.6, 1.4, 0.4), chairM, 0, 1.4, -0.95));
    this.chair.add(mk(box(0.5, 0.9, 0.4), chairM, -1.35, 1.1, 0.3));
    this.chair.add(mk(box(0.5, 0.9, 0.4), chairM, 1.35, 1.1, 0.3));
    this.chair.add(mk(cyl(0.25, 0.25, 0.35, 8), mstd('#33294a'), 0, 0.2, 0));
    const col = new THREE.Color('#b9a2ff');
    this.bodyM = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, emissive: col.clone().multiplyScalar(0.3) });
    this.body = mk(sph(1.15, 16), this.bodyM, 0, 2.0, 0);
    this.body.scale.set(1.15, 0.95, 1);
    this.armL = mk(sph(0.4, 10), this.bodyM, -1.3, 1.9, 0.5);
    this.armR = mk(sph(0.4, 10), this.bodyM, 1.3, 1.9, 0.5);
    const remote = mk(box(0.35, 0.12, 0.18), mstd('#33294a'), 1.55, 2.15, 0.5);
    remote.rotation.z = 0.4;
    this.remote = remote;
    this.group.add(this.chair, this.body, this.armL, this.armR, remote);
    this.addFace(1.1, 2.25, 1.19);
    this.setFace('normal');
    this.collectMats();
    this.hopT = 0;
    this.hopY = 0;
    this.hopV = 0;
  }
  behave(dt) {
    this.hopT -= dt;
    if (this.hopT <= 0) {
      this.hopT = 1.15;
      this.hopV = 5.2;
      const pl = this.ctx.player.pos;
      const a = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
      this.hopDir = { x: Math.sin(a) * 2.4, z: Math.cos(a) * 2.4 };
    }
    if (this.hopV !== 0 || this.hopY > 0) {
      this.hopV -= 16 * dt;
      this.hopY = Math.max(0, this.hopY + this.hopV * dt);
      if (this.hopY <= 0 && this.hopV < 0) {
        this.hopV = 0;
        this.ctx.ui.shake(0.15);
        this.ctx.audio.whack();
        if (Math.hypot(this.ctx.player.pos.x - this.pos.x, this.ctx.player.pos.z - this.pos.z) < 2.6 && !this.ctx.player.iframes) {
          this.ctx.damagePlayer(1, 'geraldhop');
        }
        this.ctx.particles.spawn({ x: this.pos.x, y: 0.3, z: this.pos.z }, { n: 8, color: '#b9a2ff', speed: 4, up: 1, life: 0.5 });
      }
      this.pos.x += (this.hopDir ? this.hopDir.x : 0) * dt;
      this.pos.z += (this.hopDir ? this.hopDir.z : 0) * dt;
      this.clampPos();
    }
    this.group.position.y = this.hopY;
    this.patternT -= dt;
    if (this.patternT <= 0) {
      const order = ['stomps', 'remotes', 'stomps', 'remotes'];
      const act = order[this.patternIdx % 4];
      this.patternIdx++;
      this.patternT = 2.4;
      if (act === 'stomps') {
        const pl = this.ctx.player.pos;
        const spots = [{ x: pl.x, z: pl.z }];
        for (let k = 0; k < 2; k++) {
          spots.push({ x: pl.x + (Math.random() - 0.5) * 7, z: pl.z + (Math.random() - 0.5) * 7 });
        }
        spots.forEach(s => {
          this.ctx.ground.tele(s.x, s.z, 2.3, 0.85, () => {
            if (Math.hypot(this.ctx.player.pos.x - s.x, this.ctx.player.pos.z - s.z) < 2.1) {
              this.ctx.damagePlayer(1, 'stomp');
            }
          });
        });
        this.setFace('gloat');
        this.ctx.audio.roar();
        setTimeout(() => !this.dead && this.setFace('normal'), 900);
      } else {
        const pl = this.ctx.player.pos;
        const base = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        for (let k = -2; k <= 2; k++) {
          const a = base + k * 0.26;
          this.ctx.projectiles.spawn('remote', { x: this.pos.x, y: 2.2, z: this.pos.z }, { x: Math.sin(a), z: Math.cos(a) }, { speed: 5.6, life: 3.4 });
        }
        this.ctx.audio.note();
      }
    }
    this.body.scale.y = 0.95 + Math.sin(this.t * 4) * 0.04;
  }
}

export class ChiefBones extends BaseBoss {
  constructor(scene, ctx, x, z) {
    super(scene, ctx, { hp: 10, name: 'SECURITY CHIEF BONES', sub: 'cites you to death', radius: 1.4, x, z, coreOnly: false });
    const boneM = mstd('#f0ead8');
    this.body = mk(cyl(0.5, 0.35, 2.2, 10), boneM, 0, 1.35, 0);
    this.skull = mk(sph(0.62, 12), boneM, 0, 2.7, 0);
    const eyeM = new THREE.MeshBasicMaterial({ color: '#ff5c4d' });
    this.eyeL = mk(sph(0.12, 8), eyeM, -0.24, 2.78, 0.5);
    this.eyeR = mk(sph(0.12, 8), eyeM, 0.24, 2.78, 0.5);
    this.armL = mk(cyl(0.12, 0.12, 1.4, 8), boneM, -0.85, 1.9, 0);
    this.armR = mk(cyl(0.12, 0.12, 1.4, 8), boneM, 0.85, 1.9, 0);
    this.baton = mk(box(0.14, 0.9, 0.14), mstd('#33294a'), 1.2, 2.2, 0.3);
    this.baton.rotation.z = 0.5;
    this.cape = mk(box(1.5, 1.9, 0.08), mstd('#e05545'), 0, 1.6, -0.55);
    this.legL = mk(cyl(0.14, 0.14, 1.0, 8), boneM, -0.3, 0.5, 0);
    this.legR = mk(cyl(0.14, 0.14, 1.0, 8), boneM, 0.3, 0.5, 0);
    this.badge = mk(sph(0.16, 8), mstd('#ffcf5c', { emissive: new THREE.Color('#ffcf5c'), emissiveIntensity: 0.6 }), 0, 2.1, 0.5);
    this.group.add(this.body, this.skull, this.eyeL, this.eyeR, this.armL, this.armR, this.baton, this.cape, this.legL, this.legR, this.badge);
    this.addFace(0.95, 2.72, 0.67);
    this.setFace('normal');
    this.collectMats();
    this.state = 'idle';
    this.stateT = 1;
  }
  behave(dt) {
    this.stateT -= dt;
    if (this.state === 'idle') {
      this.moveTowardPlayer(dt, 3.4);
      const walk = Math.sin(this.t * 8);
      this.legL.rotation.x = walk * 0.5;
      this.legR.rotation.x = -walk * 0.5;
      if (this.stateT <= 0) {
        const order = ['boomerang', 'slam', 'whistle', 'dash'];
        this.state = order[this.patternIdx % 4];
        this.patternIdx++;
        this.stateT = this.state === 'dash' ? 0.7 : 0.55;
        this.setFace('angry');
        if (this.state === 'whistle') this.ctx.audio.note();
        if (this.state === 'dash') this.ctx.audio.buzz();
      }
    } else if (this.state === 'boomerang') {
      this.armR.rotation.x = -2.4;
      if (this.stateT <= 0) {
        const pl = this.ctx.player.pos;
        const a = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        this.ctx.projectiles.spawn('bone', { x: this.pos.x, y: 1.8, z: this.pos.z }, { x: Math.sin(a), z: Math.cos(a) }, { speed: 9.5, life: 3.2 });
        this.ctx.audio.dash();
        this.state = 'idle';
        this.stateT = 1.6;
        this.setFace('normal');
      }
    } else if (this.state === 'slam') {
      this.armR.rotation.x = -2.2 + (1 - this.stateT / 0.55) * 2.2;
      if (this.stateT <= 0) {
        this.ctx.ground.shock(this.pos.x, this.pos.z, 6.5, 0xffcf5c, () => {
          if (Math.hypot(this.ctx.player.pos.x - this.pos.x, this.ctx.player.pos.z - this.pos.z) < 6.0) {
            this.ctx.damagePlayer(1, 'slam');
          }
        });
        this.ctx.audio.shock();
        this.ctx.ui.shake(0.5);
        this.state = 'idle';
        this.stateT = 1.7;
        this.setFace('normal');
      }
    } else if (this.state === 'whistle') {
      if (this.stateT <= 0) {
        const n = this.ctx.skeletonCount() >= 2 ? 1 : 2;
        for (let k = 0; k < n; k++) {
          const a = Math.random() * Math.PI * 2;
          this.ctx.spawnSkeleton(this.pos.x + Math.sin(a) * 4, this.pos.z + Math.cos(a) * 4);
        }
        this.state = 'idle';
        this.stateT = 2.0;
        this.setFace('normal');
      }
    } else if (this.state === 'dash') {
      this.armL.rotation.x = this.armR.rotation.x = -1.8;
      if (this.stateT <= 0 && !this.dashDir) {
        const pl = this.ctx.player.pos;
        const a = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        this.dashDir = { x: Math.sin(a), z: Math.cos(a) };
        this.stateT = 0.5;
        this.ctx.audio.roar();
      } else if (this.dashDir) {
        this.pos.x += this.dashDir.x * 13.5 * dt;
        this.pos.z += this.dashDir.z * 13.5 * dt;
        this.clampPos();
        if (Math.hypot(this.ctx.player.pos.x - this.pos.x, this.ctx.player.pos.z - this.pos.z) < this.radius + 0.4) {
          if (!this.ctx.player.iframes) this.ctx.damagePlayer(1, 'bonedash');
        }
        if (this.stateT <= 0) {
          this.dashDir = null;
          this.state = 'idle';
          this.stateT = 1.5;
          this.setFace('normal');
        }
      }
    }
  }
}

export class TheBacklog extends BaseBoss {
  constructor(scene, ctx, x, z) {
    super(scene, ctx, { hp: 12, name: 'THE BACKLOG', sub: "every 'I'll do it tomorrow', ever", radius: 2.7, x, z, coreOnly: true });
    const sludgeM = mstd('#5f3a99', { roughness: 0.6 });
    this.bodyM = sludgeM;
    this.mound = mk(sph(2.2, 16), sludgeM, 0, 1.8, 0);
    this.mound.scale.set(1.25, 1.0, 1.1);
    this.bump1 = mk(sph(1.2, 12), sludgeM, -1.5, 2.6, 0.4);
    this.bump2 = mk(sph(1.0, 12), sludgeM, 1.3, 2.9, -0.3);
    this.bump3 = mk(sph(0.8, 12), sludgeM, 0.2, 3.4, 0.6);
    this.armL = mk(sph(0.7, 10), sludgeM, -2.6, 1.6, 0.6);
    this.armR = mk(sph(0.7, 10), sludgeM, 2.6, 1.6, 0.6);
    this.handL = mk(sph(0.45, 10), sludgeM, -3.1, 1.3, 0.9);
    this.handR = mk(sph(0.45, 10), sludgeM, 3.1, 1.3, 0.9);
    this.group.add(this.mound, this.bump1, this.bump2, this.bump3, this.armL, this.armR, this.handL, this.handR);
    for (let k = 0; k < 5; k++) {
      const s = mk(sph(0.32, 8), mstd('#7ef0d0', { emissive: new THREE.Color('#43d6a4'), emissiveIntensity: 0.7 }), -1.6 + Math.random() * 3.2, 1.2 + Math.random() * 2.4, 1.6);
      s.userData.w = Math.random() * 6;
      this.embedded = this.embedded || [];
      this.embedded.push(s);
      this.group.add(s);
    }
    this.coreMat = new THREE.MeshStandardMaterial({ color: '#7ef0d0', emissive: new THREE.Color('#43d6a4'), emissiveIntensity: 0.3 });
    this.core = mk(sph(0.85, 14), this.coreMat, 0, 2.2, 2.45);
    this.core.scale.setScalar(0.01);
    this.group.add(this.core);
    this.addFace(2.0, 2.6, 2.42);
    this.setFace('angry');
    this.collectMats();
    this.surgeT = 0;
    this.surgeDir = null;
  }
  exposeCore(dur) {
    this.coreExposed = true;
    this.coreT = dur || 5;
    this.core.scale.setScalar(1);
    this.setFace('hurt');
    this.ctx.audio.charge();
    this.ctx.ui.ftext({ x: this.pos.x, y: 4.2, z: this.pos.z }, 'CORE EXPOSED!', '#ffcf5c', 26);
  }
  behave(dt) {
    if (this.coreExposed) {
      this.coreT -= dt;
      this.coreMat.emissiveIntensity = 1.6 + Math.sin(this.t * 14) * 0.7;
      this.core.position.z = 2.45 + Math.sin(this.t * 5) * 0.25;
      if (this.coreT <= 0) {
        this.coreExposed = false;
        this.core.scale.setScalar(0.01);
        this.coreMat.emissiveIntensity = 0.3;
        this.setFace('angry');
      }
      this.moveTowardPlayer(dt, 0.7);
      return;
    }
    const ph = this.hp > 8 ? 1 : this.hp > 4 ? 2 : 3;
    const spd = ph === 1 ? 1.15 : ph === 2 ? 1.5 : 1.85;
    if (this.surgeT > 0) {
      this.surgeT -= dt;
      this.pos.x += this.surgeDir.x * 7.2 * dt;
      this.pos.z += this.surgeDir.z * 7.2 * dt;
      this.clampPos();
      if (Math.hypot(this.ctx.player.pos.x - this.pos.x, this.ctx.player.pos.z - this.pos.z) < this.radius + 0.4) {
        if (!this.ctx.player.iframes) this.ctx.damagePlayer(1, 'backlog');
      }
    } else {
      this.moveTowardPlayer(dt, spd);
    }
    this.patternT -= dt;
    if (this.patternT <= 0) {
      this.patternT = ph === 3 ? 1.7 : 2.3;
      const pool = ['food', 'surge'];
      if (ph >= 2) pool.push('slam', 'tornado', 'wail');
      if (ph >= 3) pool.push('cursed', 'surge');
      const act = pool[Math.floor(Math.random() * pool.length)];
      const pl = this.ctx.player.pos;
      if (act === 'food') {
        const n = ph >= 3 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const a = Math.random() * Math.PI * 2;
          this.ctx.spawnSoul('food', { x: this.pos.x + Math.sin(a) * 2.5, z: this.pos.z + Math.cos(a) * 2.5 }, { patience: 8.5 });
        }
        this.ctx.audio.gulp();
      } else if (act === 'surge') {
        const a = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z);
        this.surgeDir = { x: Math.sin(a), z: Math.cos(a) };
        this.surgeT = 0.75;
        this.ctx.audio.roar();
        this.ctx.ui.shake(0.3);
      } else if (act === 'slam') {
        const spots = [{ x: pl.x, z: pl.z }];
        for (let k = 0; k < 2; k++) spots.push({ x: pl.x + (Math.random() - 0.5) * 8, z: pl.z + (Math.random() - 0.5) * 8 });
        spots.forEach(s => {
          this.ctx.ground.tele(s.x, s.z, 2.5, 0.8, () => {
            if (Math.hypot(this.ctx.player.pos.x - s.x, this.ctx.player.pos.z - s.z) < 2.3) this.ctx.damagePlayer(1, 'slam');
          });
        });
        this.ctx.audio.roar();
      } else if (act === 'tornado') {
        this.ctx.spawnTornado(this.pos.x + (Math.random() - 0.5) * 6, this.pos.z + (Math.random() - 0.5) * 6);
      } else if (act === 'wail') {
        this.ctx.ground.shock(this.pos.x, this.pos.z, 7.5, 0xa86bd8, () => {
          if (Math.hypot(this.ctx.player.pos.x - this.pos.x, this.ctx.player.pos.z - this.pos.z) < 7.0) {
            this.ctx.damagePlayer(1, 'wail');
          }
        });
        this.ctx.audio.shock();
      } else if (act === 'cursed') {
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * Math.PI * 2;
          this.ctx.spawnSoul('cursed', { x: this.pos.x + Math.sin(a) * 3, z: this.pos.z + Math.cos(a) * 3 }, {});
        }
        this.ctx.audio.rage();
      }
    }
    if (this.embedded) {
      this.embedded.forEach((s, k) => {
        s.position.y = 1.2 + ((k * 0.7 + this.t * 0.4) % 2.4);
        s.position.x = Math.sin(this.t + s.userData.w) * 1.6;
      });
    }
    this.armL.position.y = 1.6 + Math.sin(this.t * 2.4) * 0.3;
    this.armR.position.y = 1.6 + Math.cos(this.t * 2.1) * 0.3;
  }
}

export function createBoss(kind, scene, ctx, x, z) {
  if (kind === 'ticketbot') return new TicketBot(scene, ctx, x, z);
  if (kind === 'gerald') return new Gerald(scene, ctx, x, z);
  if (kind === 'bones') return new ChiefBones(scene, ctx, x, z);
  return new TheBacklog(scene, ctx, x, z);
}
export { inCone };
