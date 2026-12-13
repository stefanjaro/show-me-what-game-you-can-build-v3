import * as THREE from 'three';
import { shortAngle } from './entities.js';

function fanGeo(radius, half, inner) {
  const segs = 20;
  const verts = [];
  const idx = [];
  const ir = inner || 0.35;
  verts.push(0, 0, 0);
  for (let i = 0; i <= segs; i++) {
    const a = -half + (2 * half * i) / segs;
    verts.push(Math.sin(a) * radius, 0, Math.cos(a) * radius);
    verts.push(Math.sin(a) * ir, 0, Math.cos(a) * ir);
  }
  for (let i = 0; i < segs; i++) {
    const c = 0, a1 = 1 + i * 2, b1 = 2 + i * 2;
    idx.push(c, b1, a1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  return g;
}

export class Player {
  constructor(scene) {
    this.pos = new THREE.Vector3(0, 0, 8);
    this.vel = new THREE.Vector3();
    this.facing = Math.PI;
    this.hp = 5;
    this.maxHp = 5;
    this.iframes = 0;
    this.dashT = 0;
    this.dashCd = 0;
    this.swingCd = 0;
    this.swingT = 0;
    this.swingId = 0;
    this.vacActive = false;
    this.dead = false;
    this.jarFill = 0;
    this.bobT = 0;
    this.group = new THREE.Group();
    this.build();
    scene.add(this.group);
    this.fanMesh = new THREE.Mesh(fanGeo(6.8, 0.62, 0.5), new THREE.MeshBasicMaterial({ color: 0x7ef0d0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.fanMesh.position.y = 0.25;
    this.fanMesh.visible = false;
    scene.add(this.fanMesh);
    this.swingMesh = new THREE.Mesh(fanGeo(3.4, 1.95, 1.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    this.swingMesh.position.y = 0.35;
    this.swingMesh.visible = false;
    scene.add(this.swingMesh);
    this.aimAssist = 0;
  }
  build() {
    const robeM = new THREE.MeshStandardMaterial({ color: '#2b2838', roughness: 0.85 });
    const trimM = new THREE.MeshStandardMaterial({ color: '#f6ecd9', roughness: 0.7 });
    const skinM = new THREE.MeshStandardMaterial({ color: '#f3ead9', roughness: 0.55 });
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(new THREE.Vector2(0.12 + Math.pow(t, 1.4) * 0.62, t * 1.5));
    }
    this.robe = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), robeM);
    this.robe.position.y = 0.02;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 14), trimM);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 1.28;
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), skinM);
    this.head.position.y = 1.78;
    const eyeM = new THREE.MeshStandardMaterial({ color: '#33294a', roughness: 0.3 });
    this.eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeM);
    this.eyeL.position.set(-0.15, 1.82, 0.36);
    this.eyeR = this.eyeL.clone();
    this.eyeR.position.x = 0.15;
    this.hood = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.55, 10), robeM);
    this.hood.position.set(0, 2.1, -0.16);
    this.hood.rotation.x = 0.35;
    this.armR = new THREE.Group();
    this.armR.position.set(0.55, 1.45, 0.1);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.35, 4, 8), robeM);
    armMesh.position.y = -0.2;
    this.armR.add(armMesh);
    const scythe = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 8), new THREE.MeshStandardMaterial({ color: '#574b76', roughness: 0.6 }));
    pole.position.y = 0.7;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 18, Math.PI * 0.95), new THREE.MeshStandardMaterial({ color: '#e8ecf2', roughness: 0.25, metalness: 0.55 }));
    blade.position.set(0.18, 1.75, 0);
    blade.rotation.z = Math.PI * 0.55;
    const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), new THREE.MeshStandardMaterial({ color: '#e8ecf2', roughness: 0.25, metalness: 0.55 }));
    bladeTip.position.set(0.68, 1.9, 0);
    scythe.add(pole, blade, bladeTip);
    scythe.position.set(0.05, -0.35, 0.18);
    scythe.rotation.z = -0.35;
    this.armR.add(scythe);
    this.scythePivot = this.armR;
    this.armL = this.armR.clone();
    this.armL.position.x = -0.55;
    this.armL.children[1] && this.armL.remove(this.armL.children[1]);
    while (this.armL.children.length > 1) this.armL.remove(this.armL.children[1]);
    this.jar = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#dfeef2', transparent: true, opacity: 0.35, roughness: 0.1 }));
    this.jar.position.set(0, 1.15, -0.55);
    this.jarGoo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshStandardMaterial({ color: '#7ef0d0', emissive: new THREE.Color('#43d6a4'), emissiveIntensity: 0.9 }));
    this.jarGoo.position.set(0, 1.05, -0.55);
    this.jarGoo.scale.set(0.01, 0.01, 0.01);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.04;
    this.group.add(this.robe, trim, this.head, this.eyeL, this.eyeR, this.hood, this.armR, this.armL, this.jar, this.jarGoo, this.shadow);
  }
  get swingCone() {
    return { x: this.pos.x, z: this.pos.z, angle: this.facing, half: 2.0, radius: 3.45, id: this.swingId };
  }
  trySwing() {
    if (this.swingCd > 0 || this.vacActive) return false;
    this.swingCd = 0.34;
    this.swingT = 0.16;
    this.swingId++;
    return true;
  }
  tryDash(mx, mz) {
    if (this.dashCd > 0) return false;
    this.dashCd = 1.45;
    this.dashT = 0.21;
    this.dashDir = new THREE.Vector3(mx, 0, mz);
    if (this.dashDir.lengthSq() < 0.01) {
      this.dashDir.set(Math.sin(this.facing), 0, Math.cos(this.facing));
    }
    this.dashDir.normalize();
    return true;
  }
  knockFrom(x, z, str) {
    const dx = this.pos.x - x, dz = this.pos.z - z;
    const d = Math.hypot(dx, dz) || 1;
    this.vel.x += dx / d * str;
    this.vel.z += dz / d * str;
  }
  hurt(n) {
    if (this.iframes > 0 || this.dead) return false;
    this.hp -= n;
    this.iframes = 1.1;
    return true;
  }
  heal() { if (this.hp < this.maxHp) { this.hp++; return true; } return false; }
  update(dt, input, ctx) {
    this.iframes = Math.max(0, this.iframes - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.swingCd = Math.max(0, this.swingCd - dt);
    this.swingT = Math.max(0, this.swingT - dt);
    const acc = 46;
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vel.copy(this.dashDir).multiplyScalar(21);
    } else {
      const tv = new THREE.Vector3(input.mx, 0, input.mz);
      if (tv.lengthSq() > 1) tv.normalize();
      const speed = this.vacActive ? 6.4 : 8.6;
      tv.multiplyScalar(speed);
      this.vel.x += (tv.x - this.vel.x) * Math.min(1, dt * acc * 0.28);
      this.vel.z += (tv.z - this.vel.z) * Math.min(1, dt * acc * 0.28);
    }
    this.pos.addScaledVector(this.vel, dt);
    ctx.world.collide(this.pos, 0.5);
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (spd > 0.6) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      this.facing += shortAngle(target - this.facing) * Math.min(1, dt * 12);
    }
    if (input.aimAt && this.vacActive) {
      const a = Math.atan2(input.aimAt.x - this.pos.x, input.aimAt.z - this.pos.z);
      const off = shortAngle(a - this.facing);
      if (Math.abs(off) < 0.75) this.facing += off * Math.min(1, dt * 10);
    }
    this.bobT += dt * (spd > 1 ? 11 : 4);
    const bob = spd > 1 ? Math.abs(Math.sin(this.bobT)) * 0.09 : Math.sin(this.bobT) * 0.04;
    const lean = Math.min(0.16, spd * 0.016);
    this.group.position.set(this.pos.x, bob, this.pos.z);
    this.group.rotation.y = this.facing;
    this.group.rotation.x = lean * (this.dashT > 0 ? 3 : 1);
    this.robe.rotation.y = Math.sin(this.bobT) * 0.08;
    const blink = this.iframes > 0 && Math.floor(this.iframes * 14) % 2 === 0;
    this.group.visible = !blink || this.dashT > 0;
    if (this.swingT > 0) {
      const f = 1 - this.swingT / 0.16;
      this.armR.rotation.x = -2.4 + f * 3.2;
      this.armR.rotation.z = -0.5 + f * 1.1;
      this.swingMesh.visible = true;
      this.swingMesh.material.opacity = 0.7 * (1 - f);
      this.swingMesh.rotation.y = this.facing;
      this.swingMesh.position.set(this.pos.x, 0.35, this.pos.z);
      this.swingMesh.scale.setScalar(0.7 + f * 0.5);
    } else {
      this.swingMesh.visible = false;
      this.armR.rotation.x = this.vacActive ? -0.9 + Math.sin(this.bobT * 2) * 0.08 : Math.sin(this.bobT) * 0.12;
      this.armR.rotation.z = this.vacActive ? 0.35 : 0;
    }
    this.armL.rotation.x = Math.sin(this.bobT) * 0.12;
    const jarS = 0.35 + this.jarFill * 0.75;
    this.jarGoo.scale.setScalar(Math.max(0.01, jarS));
    this.jarGoo.position.y = 1.0 + this.jarFill * 0.22;
    this.fanMesh.visible = this.vacActive;
    if (this.vacActive) {
      this.fanMesh.rotation.y = this.facing;
      this.fanMesh.position.set(this.pos.x, 0.25, this.pos.z);
      this.fanMesh.material.opacity = 0.2 + Math.sin(ctx.time * 30) * 0.08;
    }
  }
}
