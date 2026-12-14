/* ============================================================
   player controller (top-down, twin-stick friendly)
   ============================================================ */
import * as THREE from 'three';
import { makePerson } from './character.js';
import { PAL, damp, dampAngle, clamp, TAU, glowSprite } from './util.js';

export class Player {
  constructor(game, opts = {}) {
    const o = Object.assign({
      speed: 7.6, radius: 0.55, shirt: PAL.shirt, pants: 0x2b3358, accent: PAL.pink,
      visor: false, badge: true, tie: true, scale: 1,
    }, opts);
    this.game = game;
    this.rig = makePerson(o);
    this.rig.group.scale.setScalar(o.scale);
    // soft ground marker so the player is never lost in the noise
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 28),
      new THREE.MeshBasicMaterial({ color: PAL.cyan, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    ring.renderOrder = 2;
    this.ring = ring;
    // guidance arrow
    const arrowGeo = new THREE.ConeGeometry(0.22, 0.52, 5);
    arrowGeo.rotateX(Math.PI / 2);
    const arrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: PAL.amber, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false })
    );
    arrow.position.y = 2.35;
    arrow.visible = false;
    this.arrow = arrow;
    // soft pool of light so the player never gets lost
    const pool = glowSprite(PAL.cyan, 2.4, 0.28);
    pool.position.y = 0.25;
    this.pool = pool;
    this.root = new THREE.Group();
    this.root.add(this.rig.group);
    this.root.add(ring);
    this.root.add(arrow);
    this.root.add(pool);
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3();
    this.speed = o.speed;
    this.radius = o.radius;
    this.facing = 0;
    this.dashT = 0;
    this.dashCd = 0;
    this.dashDir = new THREE.Vector3();
    this.invuln = 0;
    this.moving = false;
    this.stunned = 0;
    this.scale = o.scale;
    this.groundY = 0;
  }

  place(x, z) {
    this.pos.set(x, 0, z);
    this.rig.group.position.copy(this.pos);
    return this;
  }

  tryDash(dirX, dirZ, audio) {
    if (this.dashCd > 0 || this.stunned > 0) return false;
    let dx = dirX, dz = dirZ;
    if (Math.abs(dx) + Math.abs(dz) < 0.1) { dx = Math.sin(this.facing); dz = Math.cos(this.facing); }
    const l = Math.hypot(dx, dz) || 1;
    this.dashDir.set(dx / l, 0, dz / l);
    this.dashT = 0.19;
    this.dashCd = 0.85;
    this.invuln = Math.max(this.invuln, 0.3);
    this.game.fx.burst(this.pos.clone().setY(0.4), PAL.cyan, 14, { speed: 4, life: 0.4, size: 11, gravity: -2, dir: { x: -this.dashDir.x, y: 0, z: -this.dashDir.z } });
    audio?.dash();
    return true;
  }

  hurt(n = 1) {
    if (this.invuln > 0 || this.game.dead) return false;
    this.game.damage(n);
    this.invuln = 1.1;
    return true;
  }

  update(dt, move, opts = {}) {
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.dashT = Math.max(0, this.dashT - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.stunned = Math.max(0, this.stunned - dt);

    const target = new THREE.Vector3(move.x, 0, move.y);
    const mag = target.length();
    if (mag > 1) target.multiplyScalar(1 / mag);

    if (this.dashT > 0) {
      this.vel.copy(this.dashDir).multiplyScalar(this.speed * 3.1);
    } else if (this.stunned > 0) {
      this.vel.multiplyScalar(0.86);
    } else {
      const spd = this.speed * (opts.speedMul ?? 1);
      const desired = target.multiplyScalar(spd);
      this.vel.lerp(desired, 1 - Math.exp(-16 * dt));
    }

    this.pos.addScaledVector(this.vel, dt);
    if (this.bounds) {
      this.pos.x = clamp(this.pos.x, this.bounds.x0, this.bounds.x1);
      this.pos.z = clamp(this.pos.z, this.bounds.z0, this.bounds.z1);
    }
    this.moving = this.vel.lengthSq() > 0.4;

    if (this.moving) {
      const want = Math.atan2(this.vel.x, this.vel.z);
      this.facing = dampAngle(this.facing, want, 18, dt);
    }
    this.rig.group.position.set(this.pos.x, this.groundY, this.pos.z);
    this.rig.group.rotation.y = this.facing;
    this.ring.position.set(this.pos.x, this.groundY + 0.04, this.pos.z);
    this.pool.position.set(this.pos.x, this.groundY + 0.2, this.pos.z);
    this.ring.scale.setScalar(1 + Math.sin(this.game ? 0 : 0) * 0);
    const squash = this.dashT > 0 ? 1.12 : 1;
    const sc = this.scale ?? 1;
    this.rig.group.scale.set(sc, sc / squash, sc / squash);
    this.rig.update(dt, this.vel.length(), this.moving);
    if (this.invuln > 0) this.rig.group.visible = Math.floor(this.invuln * 18) % 2 === 0 ? true : this.rig.group.visible;
  }

  /** point the guidance arrow at a world position */
  pointAt(target) {
    if (!target) { this.arrow.visible = false; return; }
    this.arrow.visible = true;
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    if (dx * dx + dz * dz < 0.04) { this.arrow.visible = false; return; }
    this.arrow.position.set(this.pos.x, 2.35, this.pos.z);
    this.arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx, 0, dz).normalize());
  }

  /** blue flash when hit */
  flashHit() {
    this.rig.group.traverse((o) => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0xff2040); });
    setTimeout(() => {
      this.rig.group.traverse((o) => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0x000000); });
    }, 90);
  }
}
