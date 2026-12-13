import * as THREE from 'three';

const geo = {};
function G(name, make) { if (!geo[name]) geo[name] = make(); return geo[name]; }

function blobShadow(r) {
  const g = G('sh' + r, () => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,0.45)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return new THREE.PlaneGeometry(r * 2, r * 2);
  });
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.85 }));
  m.material.map = geo.shadowTex || (geo.shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  })());
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

function softTex() {
  if (geo._soft) return geo._soft;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  geo._soft = new THREE.CanvasTexture(c);
  return geo._soft;
}

const faceCache = {};
function faceTex(state) {
  if (faceCache[state]) return faceCache[state];
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  x.strokeStyle = '#33294a'; x.fillStyle = '#33294a';
  x.lineWidth = 7; x.lineCap = 'round';
  const E = 38;
  if (state === 'normal') {
    x.beginPath(); x.ellipse(64 - E, 52, 6, 9, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(64 + E, 52, 6, 9, 0, 0, 7); x.fill();
    x.beginPath(); x.arc(64, 74, 12, 0.15, Math.PI - 0.15); x.stroke();
  } else if (state === 'panic') {
    x.beginPath(); x.ellipse(64 - E, 52, 9, 12, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(64 + E, 52, 9, 12, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(64, 82, 10, 13, 0, 0, 7); x.fill();
  } else if (state === 'happy') {
    x.lineWidth = 8;
    x.beginPath(); x.arc(64 - E, 56, 10, Math.PI + 0.3, -0.3); x.stroke();
    x.beginPath(); x.arc(64 + E, 56, 10, Math.PI + 0.3, -0.3); x.stroke();
    x.beginPath(); x.arc(64, 70, 14, 0.2, Math.PI - 0.2); x.stroke();
  } else if (state === 'dizzy') {
    x.lineWidth = 8;
    for (const sx of [-1, 1]) {
      x.beginPath(); x.moveTo(64 + sx * E - 8, 44); x.lineTo(64 + sx * E + 8, 60); x.stroke();
      x.beginPath(); x.moveTo(64 + sx * E + 8, 44); x.lineTo(64 + sx * E - 8, 60); x.stroke();
    }
    x.beginPath(); x.arc(64, 82, 8, Math.PI, 0); x.stroke();
  } else if (state === 'angry') {
    x.lineWidth = 9;
    x.beginPath(); x.moveTo(64 - E - 10, 40); x.lineTo(64 - E + 6, 50); x.stroke();
    x.beginPath(); x.moveTo(64 + E + 10, 40); x.lineTo(64 + E - 6, 50); x.stroke();
    x.beginPath(); x.ellipse(64 - E, 58, 7, 8, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(64 + E, 58, 7, 8, 0, 0, 7); x.fill();
    x.beginPath(); x.moveTo(48, 80); x.lineTo(56, 74); x.lineTo(64, 80); x.lineTo(72, 74); x.lineTo(80, 80); x.stroke();
  } else {
    x.beginPath(); x.ellipse(64 - E, 50, 10, 14, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(64 + E, 50, 10, 14, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(64, 84, 12, 16, 0, 0, 7); x.fill();
    x.lineWidth = 5;
    x.beginPath(); x.moveTo(30, 66); x.lineTo(44, 70); x.stroke();
    x.beginPath(); x.moveTo(98, 66); x.lineTo(84, 70); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  faceCache[state] = t;
  return t;
}

export class Particles {
  constructor(scene, n) {
    this.n = n || 700;
    this.pos = new Float32Array(this.n * 3);
    this.col = new Float32Array(this.n * 3);
    this.base = new Float32Array(this.n * 3);
    this.vel = new Float32Array(this.n * 3);
    this.life = new Float32Array(this.n);
    this.maxLife = new Float32Array(this.n);
    this.grav = new Float32Array(this.n);
    this.head = 0;
    for (let i = 0; i < this.n; i++) { this.pos[i * 3 + 1] = -100; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({ size: 0.42, map: softTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geometry = g;
    this.cTmp = new THREE.Color();
  }
  spawn(p, opts) {
    const o = opts || {};
    const n = o.n || 8, speed = o.speed || 4, up = o.up || 1.5, spread = o.spread || 1;
    const life = o.life || 0.7, grav = o.grav === undefined ? -3 : o.grav;
    this.cTmp.set(o.color || '#7ef0d0');
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (this.head + 1) % this.n;
      const i3 = i * 3;
      this.pos[i3] = p.x + (Math.random() - 0.5) * spread;
      this.pos[i3 + 1] = p.y + (Math.random() - 0.5) * spread;
      this.pos[i3 + 2] = p.z + (Math.random() - 0.5) * spread;
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      this.vel[i3] = Math.cos(a) * s;
      this.vel[i3 + 1] = up * (0.5 + Math.random());
      this.vel[i3 + 2] = Math.sin(a) * s;
      this.base[i3] = this.cTmp.r; this.base[i3 + 1] = this.cTmp.g; this.base[i3 + 2] = this.cTmp.b;
      this.life[i] = life * (0.7 + Math.random() * 0.6);
      this.maxLife[i] = this.life[i];
      this.grav[i] = grav;
    }
  }
  beam(from, to, n, color) {
    this.cTmp.set(color || '#7ef0d0');
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (this.head + 1) % this.n;
      const i3 = i * 3;
      const f = Math.random();
      this.pos[i3] = from.x + (to.x - from.x) * f;
      this.pos[i3 + 1] = from.y + (to.y - from.y) * f;
      this.pos[i3 + 2] = from.z + (to.z - from.z) * f;
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
      const L = Math.hypot(dx, dy, dz) || 1;
      const s = 6 + Math.random() * 6;
      this.vel[i3] = dx / L * s; this.vel[i3 + 1] = dy / L * s; this.vel[i3 + 2] = dz / L * s;
      this.base[i3] = this.cTmp.r; this.base[i3 + 1] = this.cTmp.g; this.base[i3 + 2] = this.cTmp.b;
      this.life[i] = 0.3 + Math.random() * 0.2;
      this.maxLife[i] = this.life[i];
      this.grav[i] = 0;
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const i3 = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i3 + 1] = -100; continue; }
      this.vel[i3 + 1] += this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      this.col[i3] = this.base[i3] * f;
      this.col[i3 + 1] = this.base[i3 + 1] * f;
      this.col[i3 + 2] = this.base[i3 + 2] * f;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}

const KIND_DEF = {
  docile: { scale: 1, color: '#7ef0d0', patience: 1, speed: 1.2, score: 1 },
  jogger: { scale: 0.95, color: '#7ee8f0', patience: 0.9, speed: 3.0, score: 1 },
  lawyer: { scale: 1, color: '#9fd8f0', patience: 0.85, speed: 1.4, score: 1 },
  bro: { scale: 1.18, color: '#8fd0ff', patience: 0.9, speed: 1.6, score: 1 },
  singer: { scale: 1, color: '#ff9fd0', patience: 1.1, speed: 0, score: 1 },
  food: { scale: 0.72, color: '#7ef0d0', patience: 1, speed: 1, score: 1 },
  cursed: { scale: 0.9, color: '#ff5c4d', patience: 0, speed: 3.4, score: 0 }
};

export class Soul {
  constructor(kind, pos, opts, scene) {
    const def = KIND_DEF[kind];
    this.kind = kind;
    this.opts = opts || {};
    this.pos = new THREE.Vector3(pos.x, 0, pos.z);
    this.vel = new THREE.Vector3();
    this.patienceMax = (opts.patience || 40);
    this.patience = this.patienceMax;
    this.state = 'live';
    this.pullStr = 0;
    this.spinT = 0;
    this.wanderT = 0;
    this.wander = new THREE.Vector3();
    this.scale = def.scale;
    this.bob = Math.random() * 6;
    this.faceState = 'normal';
    this.colT = 0;
    this.lungeT = 0;
    this.dizzyT = 0;
    this.noteT = Math.random() * 2;
    this.noteWin = 0;
    this.life = 14;
    this.link = null;
    this.speedMul = opts.speedMul || 1;
    this.group = new THREE.Group();
    const col = new THREE.Color(def.color);
    this.baseColor = col.clone();
    this.bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, emissive: col.clone().multiplyScalar(0.35), transparent: true, opacity: 0.92 });
    this.body = new THREE.Mesh(G('soulBody', () => new THREE.SphereGeometry(0.55, 14, 12)), this.bodyMat);
    this.body.scale.set(1, 0.92, 1);
    this.tail = new THREE.Mesh(G('soulTail', () => new THREE.ConeGeometry(0.32, 0.55, 10)), this.bodyMat);
    this.tail.rotation.x = Math.PI;
    this.tail.position.y = -0.62;
    this.face = new THREE.Mesh(G('soulFace', () => new THREE.PlaneGeometry(0.72, 0.72)), new THREE.MeshBasicMaterial({ map: faceTex('normal'), transparent: true, depthWrite: false }));
    this.face.position.set(0, 0.06, 0.5);
    this.group.add(this.body, this.tail, this.face);
    this.group.scale.setScalar(def.scale);
    this.ticket = this.makeTicket();
    this.ticket.position.y = 1.75;
    this.group.add(this.ticket);
    this.shadow = blobShadow(0.5);
    this.group.add(this.shadow);
    this.group.position.copy(this.pos);
    this.ticketT = 0;
    if (scene) scene.add(this.group);
  }
  makeTicket() {
    this.tCanvas = document.createElement('canvas');
    this.tCanvas.width = 160; this.tCanvas.height = 96;
    this.tCtx = this.tCanvas.getContext('2d');
    const t = new THREE.CanvasTexture(this.tCanvas);
    t.colorSpace = THREE.SRGBColorSpace;
    this.tTex = t;
    const m = new THREE.SpriteMaterial({ map: t, depthTest: true });
    const s = new THREE.Sprite(m);
    s.scale.set(1.6, 0.96, 1);
    s.center.set(0.5, 0);
    this.drawTicket(1);
    this.lastFrac = 1;
    return s;
  }
  dispose() {
    this.bodyMat.dispose();
    this.tTex.dispose();
    this.face.material.dispose();
  }
  drawTicket(frac) {
    const x = this.tCtx;
    x.clearRect(0, 0, 160, 96);
    x.fillStyle = '#f6ecd9';
    x.strokeStyle = '#33294a';
    x.lineWidth = 5;
    roundRect(x, 6, 6, 148, 60, 10);
    x.fill(); x.stroke();
    x.fillStyle = '#33294a';
    x.font = '900 30px Nunito, sans-serif';
    x.textAlign = 'center';
    x.fillText('#' + (this.opts.num || '0000'), 80, 44);
    x.strokeStyle = '#33294a';
    x.lineWidth = 3;
    roundRect(x, 18, 74, 124, 14, 7);
    x.stroke();
    const w = Math.max(0, Math.min(1, frac)) * 118;
    x.fillStyle = frac > 0.5 ? '#43d6a4' : frac > 0.25 ? '#ffcf5c' : '#ff5c4d';
    roundRect(x, 21, 77, w, 8, 4);
    x.fill();
    if (this.kind === 'food') {
      x.fillStyle = '#43d6a4';
      x.font = '900 14px Nunito, sans-serif';
      x.fillText('snack', 80, 26);
    }
    this.tTex.needsUpdate = true;
  }
  setFace(s) { if (this.faceState !== s) { this.faceState = s; this.face.material.map = faceTex(s); } }
  beginPull(str) { this.pullStr = str; }
  endPull() { if (this.state !== 'collected') { this.pullStr = 0; this.collectedOnce = false; } else { this.pullStr = 0; } }
  collect() { if (this.state === 'live' || this.state === 'rage') { this.state = 'collected'; this.colT = 0; this.setFace('happy'); this.endPull(); } }
  banish() { this.state = 'banish'; this.colT = 0; }
  expire() {
    if (this.state !== 'live') return;
    this.state = 'rage';
    this.setFace('angry');
    this.endPull();
  }
  update(dt, ctx) {
    const p = this.pos, v = this.vel;
    if (this.state === 'collected' || this.state === 'banish') {
      this.colT += dt;
      const f = this.colT / 0.28;
      const target = ctx.player ? ctx.player.pos : p;
      this.group.position.lerp(new THREE.Vector3(target.x, 1.2, target.z), 0.35);
      this.group.scale.setScalar(this.scale * Math.max(0.01, 1 - f));
      if (this.colT > 0.28) this.state = 'dead';
      return;
    }
    if (this.state === 'dead') return;
    if (this.kind === 'cursed') {
      this.life -= dt;
      if (this.life <= 0) { this.state = 'banish'; this.colT = 0; return; }
      const pl = ctx.player;
      if (pl) {
        const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.1) { v.x = dx / d * KIND_DEF.cursed.speed; v.z = dz / d * KIND_DEF.cursed.speed; }
      }
      this.group.rotation.y += dt * 3;
      this.pos.addScaledVector(v, dt);
      ctx.world.collide(p, 0.5);
      const pl2 = ctx.player;
      if (pl2 && Math.hypot(pl2.pos.x - p.x, pl2.pos.z - p.z) < 0.95 && !pl2.iframes) {
        ctx.damagePlayer(1, 'cursed');
        pl2.knockFrom(p.x, p.z, 9);
      }
      this.group.position.set(p.x, 0.85 + Math.sin(ctx.time * 6 + this.bob) * 0.1, p.z);
      this.bodyMat.color.lerp(new THREE.Color('#ff5c4d'), 0.1);
      return;
    }
    if (this.state === 'rage') {
      const ex = ctx.world.exit;
      const dx = ex.x - p.x, dz = ex.z - p.z, d = Math.hypot(dx, dz);
      const sp = 5.2 * this.speedMul;
      if (d > 1.0) {
        v.x = dx / d * sp; v.z = dz / d * sp;
        p.addScaledVector(v, dt);
        ctx.world.collide(p, 0.5);
      } else {
        ctx.onExpire(this);
        return;
      }
    } else if (this.pullStr > 0 && this.spinT <= 0) {
      const pl = ctx.player.pos;
      const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz) || 1;
      const sp = 7 + (1 - Math.min(1, d / 6.5)) * 12;
      v.x = dx / d * sp; v.z = dz / d * sp;
      v.x += Math.sin(ctx.time * 22 + this.bob) * 1.4;
      v.z += Math.cos(ctx.time * 19 + this.bob) * 1.4;
      p.addScaledVector(v, dt);
      ctx.world.collide(p, 0.4);
      this.setFace('vac');
      if (d < 1.15 && !this.collectedOnce) { this.collectedOnce = true; ctx.onVacuumed(this); }
    } else {
      this.patience -= dt * (this.link && this.link.state === 'collected' ? 3 : 1);
      if (this.patience <= 0) {
        if (this.kind === 'food') { ctx.onFoodExpire(this); this.state = 'dead'; return; }
        ctx.onExpire(this);
      }
      this.behave(dt, ctx);
    }
    if (this.patience / this.patienceMax < 0.4 && this.state === 'live') this.setFace('panic');
    else if (this.state === 'live' && this.faceState === 'panic') this.setFace(this.dizzyT > 0 ? 'dizzy' : 'normal');
    if (this.dizzyT > 0) { this.dizzyT -= dt; this.setFace('dizzy'); }
    this.ticketT += dt;
    const frac = this.patience / this.patienceMax;
    if (this.ticketT > 0.22 && Math.abs(this.lastFrac - frac) > 0.03) {
      this.ticketT = 0; this.lastFrac = frac;
      this.drawTicket(frac);
    }
    const near = ctx.player ? Math.hypot(ctx.player.pos.x - p.x, ctx.player.pos.z - p.z) : 99;
    if (near < 5 && this.state !== 'collected' && this.pullStr <= 0) {
      const ang = Math.atan2(ctx.player.pos.x - p.x, ctx.player.pos.z - p.z);
      this.group.rotation.y += (shortAngle(ang - this.group.rotation.y)) * Math.min(1, dt * 8);
    }
    if (this.state === 'rage') this.group.rotation.y += dt * 2;
    this.spinT = Math.max(0, this.spinT - dt);
    const squash = 1 + Math.sin(ctx.time * 5 + this.bob) * 0.05;
    this.body.scale.set(1 / Math.sqrt(squash), 0.92 * squash, 1 / Math.sqrt(squash));
    const hoverY = (this.state === 'rage' ? 0.35 : 0.85) + Math.sin(ctx.time * 3 + this.bob) * 0.12;
    this.group.position.set(p.x, hoverY, p.z);
    if (this.state === 'rage') {
      this.bodyMat.color.lerp(new THREE.Color('#ff5c4d'), Math.min(1, dt * 5));
      this.bodyMat.emissive.set('#ff5c4d').multiplyScalar(0.4);
    }
  }
  behave(dt, ctx) {
    const p = this.pos, v = this.vel;
    const def = KIND_DEF[this.kind];
    const pl = ctx.player;
    const pdx = pl ? pl.pos.x - p.x : 0, pdz = pl ? pl.pos.z - p.z : 0;
    const pd = Math.hypot(pdx, pdz);
    if (this.kind === 'docile' || this.kind === 'food') {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = 2 + Math.random() * 2.5;
        this.wander.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().multiplyScalar(def.speed * this.speedMul);
      }
      v.lerp(this.wander, dt * 2);
    } else if (this.kind === 'jogger') {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = 2.5 + Math.random() * 2;
        const bx = ctx.world.bounds.x - 2, bz = ctx.world.bounds.z - 2;
        this.wander.set((Math.random() * 2 - 1) * bx, 0, (Math.random() * 2 - 1) * bz).sub(p).setY(0).normalize().multiplyScalar(def.speed * this.speedMul);
      }
      let sp = def.speed * this.speedMul;
      if (pd < 4.5 && ctx.vacuum && ctx.vacuum.active) sp *= 1.4;
      this.wander.setLength(sp);
      v.lerp(this.wander, dt * 3);
      this.setFace(pd < 3 ? 'panic' : 'normal');
    } else if (this.kind === 'lawyer') {
      if (this.lungeT > 0) {
        this.lungeT -= dt;
        p.addScaledVector(this.wander, dt);
        ctx.world.collide(p, 0.5);
      } else {
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 2 + Math.random() * 2;
          this.wander.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().multiplyScalar(def.speed * this.speedMul);
        }
        v.lerp(this.wander, dt * 2);
        if (pd < 6 && this.wanderT < 1.7) {
          const side = Math.random() > 0.5 ? 1 : -1;
          this.wander.set(-pdz / (pd || 1) * side, 0, pdx / (pd || 1) * side).multiplyScalar(9);
          this.lungeT = 0.32;
          this.wanderT = 1.2 + Math.random() * 0.6;
        }
      }
      this.setFace(pd < 4 ? 'panic' : 'normal');
    } else if (this.kind === 'bro') {
      if (this.dizzyT > 0) {
        this.dizzyT -= dt;
        v.multiplyScalar(0.9);
        return;
      }
      if (this.lungeT > 0) {
        this.lungeT -= dt;
        p.addScaledVector(this.wander, dt);
        ctx.world.collide(p, 0.5);
        this.setFace('angry');
        if (pd < 0.95 && pl && !pl.iframes) {
          ctx.damagePlayer(1, 'bro');
          pl.knockFrom(p.x, p.z, 12);
          this.dizzyT = 2.4;
          this.lungeT = 0;
        }
        if (this.lungeT <= 0) { this.dizzyT = Math.max(this.dizzyT, 1.4); this.setFace('dizzy'); }
      } else {
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 3 + Math.random() * 3;
          this.wander.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().multiplyScalar(def.speed * this.speedMul);
        }
        v.lerp(this.wander, dt * 2);
        if (pd < 8 && this.wanderT < 1.2) {
          this.wander.set(pdx / (pd || 1), 0, pdz / (pd || 1)).multiplyScalar(11);
          this.lungeT = 0.5;
          this.wanderT = 4 + Math.random() * 3;
          ctx.audio.note();
        }
      }
    } else if (this.kind === 'singer') {
      const k = ctx.karaokePos;
      if (k && Math.hypot(k.x - p.x, k.z - p.z) > 0.6) {
        const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz);
        v.x = dx / d * 2; v.z = dz / d * 2;
        p.addScaledVector(v, dt);
        ctx.world.collide(p, 0.5);
      } else {
        v.set(0, 0, 0);
        this.noteT -= dt;
        if (this.noteWin > 0) this.noteWin -= dt;
        if (this.noteT <= 0) {
          this.noteT = 2.8;
          this.noteWin = 0.9;
          ctx.onNote(this);
        }
      }
    }
    const sepX = 0, sepZ = 0;
    for (const s of ctx.souls) {
      if (s === this || s.state === 'dead' || s.state === 'collected') continue;
      const dx = p.x - s.pos.x, dz = p.z - s.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 1.1 && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        v.x += dx / d * 2.2; v.z += dz / d * 2.2;
      }
    }
    p.addScaledVector(v, dt);
    ctx.world.collide(p, 0.5);
  }
}

function roundRect(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b);
  x.arcTo(a + w, b, a + w, b + h, r);
  x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r);
  x.arcTo(a, b, a + w, b, r);
  x.closePath();
}
function shortAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

export class Skeleton {
  constructor(pos) {
    this.pos = pos.clone();
    this.state = 'walk';
    this.t = 0;
    this.hp = 2;
    this.speed = 3.1;
    this.cool = 0;
    this.alive = true;
    this.group = new THREE.Group();
    const boneM = new THREE.MeshStandardMaterial({ color: '#f0ead8', roughness: 0.7 });
    this.spine = mesh(cyl(0.16, 0.16, 0.9, 8), boneM, 0, 1.0, 0);
    this.skull = new THREE.Mesh(G('skull', () => new THREE.SphereGeometry(0.3, 10, 8)), boneM);
    this.skull.position.y = 1.7;
    const eyeM = new THREE.MeshBasicMaterial({ color: '#ff5c4d' });
    this.eyeL = mesh(sph(0.06, 6), eyeM, -0.12, 1.74, 0.26);
    this.eyeR = mesh(sph(0.06, 6), eyeM, 0.12, 1.74, 0.26);
    this.armL = mesh(cyl(0.05, 0.05, 0.7, 6), boneM, -0.4, 1.2, 0);
    this.armR = mesh(cyl(0.05, 0.05, 0.7, 6), boneM, 0.4, 1.2, 0);
    this.legL = mesh(cyl(0.07, 0.07, 0.6, 6), boneM, -0.15, 0.3, 0);
    this.legR = mesh(cyl(0.07, 0.07, 0.6, 6), boneM, 0.15, 0.3, 0);
    this.ribbon = mesh(box(0.12, 0.35, 0.02), mat('#e05545'), 0, 1.45, -0.3);
    this.group.add(this.spine, this.skull, this.eyeL, this.eyeR, this.armL, this.armR, this.legL, this.legR, this.ribbon);
    this.shadow = blobShadow(0.45);
    this.group.add(this.shadow);
    this.group.position.copy(this.pos);
    this.deadT = 0;
    this.tele = 0;
  }
  update(dt, ctx) {
    if (this.state === 'ko') {
      this.deadT += dt;
      this.group.scale.y = Math.max(0.12, 1 - this.deadT * 2.4);
      this.group.rotation.z += dt * 4;
      if (this.deadT > 0.8) { this.alive = false; return; }
      return;
    }
    this.t += dt;
    const p = this.pos, pl = ctx.player.pos;
    const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz);
    const walk = Math.sin(this.t * 9) * 0.06;
    this.legL.rotation.x = walk; this.legR.rotation.x = -walk;
    this.armL.rotation.x = -walk * 0.6;
    if (this.cool > 0) this.cool -= dt;
    if (this.state === 'walk') {
      if (d > 2.0) {
        p.x += dx / d * this.speed * dt;
        p.z += dz / d * this.speed * dt;
        ctx.world.collide(p, 0.45);
      } else if (this.cool <= 0) {
        this.state = 'wind';
        this.t = 0;
        ctx.audio.note();
      }
      this.group.rotation.y = Math.atan2(dx, dz);
    } else if (this.state === 'wind') {
      this.armL.rotation.x = this.armR.rotation.x = -Math.min(1.6, this.t * 4);
      if (this.t > 0.55) {
        this.state = 'strike';
        this.t = 0;
        ctx.audio.whack();
        if (d < 2.7) {
          const a = Math.atan2(dx, dz);
          const pa = Math.atan2(pl.x - p.x, pl.z - p.z);
          if (Math.abs(shortAngle(pa - a)) < 1.1) ctx.damagePlayer(1, 'skeleton');
        }
      }
      this.group.rotation.y = Math.atan2(dx, dz);
    } else if (this.state === 'strike') {
      this.armL.rotation.x = this.armR.rotation.x = 1.2 - this.t * 4;
      if (this.t > 0.5) { this.state = 'walk'; this.cool = 1.3; }
    }
    this.eyeL.material.color.setHex(this.state === 'wind' ? 0xffffff : 0xff5c4d);
    this.eyeR.material.color.setHex(this.state === 'wind' ? 0xffffff : 0xff5c4d);
    this.group.position.set(p.x, Math.abs(Math.sin(this.t * 9)) * 0.06, p.z);
  }
  takeHit() {
    if (this.state === 'ko') return false;
    this.hp--;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.deadT = 0;
      return true;
    }
    return false;
  }
}

function mat(color, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9 }, opts || {})); }
function cyl(rt, rb, h, seg) { return new THREE.CylinderGeometry(rt, rb, h, seg); }
function sph(r, seg) { return new THREE.SphereGeometry(r, seg, seg); }
function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
function mesh(g, m, x, y, z) { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }

export class Roomba {
  constructor(pos) {
    this.pos = pos.clone();
    this.dir = Math.random() * Math.PI * 2;
    this.turnT = 1;
    this.stun = 0;
    this.alive = true;
    this.t = 0;
    this.group = new THREE.Group();
    const m = mat('#574b76');
    this.base = mesh(cyl(0.62, 0.7, 0.26, 14), m, 0, 0.16, 0);
    this.button = mesh(sph(0.1, 8), new THREE.MeshStandardMaterial({ color: '#7ef0d0', emissive: new THREE.Color('#7ef0d0'), emissiveIntensity: 1 }), 0, 0.32, 0);
    this.knife = mesh(box(0.1, 0.08, 0.9), mat('#e8e8f0', { metalness: 0.6, roughness: 0.3 }), 0, 0.36, 0);
    this.knifeTip = mesh(cyl(0.0, 0.12, 0.24, 4), mat('#e8e8f0', { metalness: 0.6, roughness: 0.3 }), 0, 0.36, 0.55);
    this.knifeTip.rotation.x = -Math.PI / 2;
    this.shadow = blobShadow(0.6);
    this.group.add(this.base, this.button, this.knife, this.knifeTip, this.shadow);
    this.group.position.copy(this.pos);
  }
  update(dt, ctx) {
    this.t += dt;
    const p = this.pos;
    if (this.stun > 0) {
      this.stun -= dt;
      this.group.rotation.z = Math.PI * Math.min(1, this.stun * 4);
      this.group.position.set(p.x, 0.18 + Math.abs(Math.sin(this.t * 10)) * 0.1, p.z);
      this.group.rotation.y += dt * 2;
      if (this.stun <= 0) this.group.rotation.z = 0;
      return;
    }
    this.turnT -= dt;
    if (this.turnT <= 0) {
      this.turnT = 1.4 + Math.random() * 2;
      this.dir += (Math.random() - 0.5) * 2.4;
    }
    const sp = 4.2;
    p.x += Math.sin(this.dir) * sp * dt;
    p.z += Math.cos(this.dir) * sp * dt;
    const b = ctx.world.bounds;
    if (Math.abs(p.x) > b.x || Math.abs(p.z) > b.z) {
      p.x = Math.max(-b.x, Math.min(b.x, p.x));
      p.z = Math.max(-b.z, Math.min(b.z, p.z));
      this.dir += Math.PI + (Math.random() - 0.5);
      ctx.audio.buzz();
    }
    ctx.world.collide(p, 0.7);
    const pl = ctx.player.pos;
    if (Math.hypot(pl.x - p.x, pl.z - p.z) < 0.95) {
      if (!ctx.player.iframes) {
        ctx.damagePlayer(1, 'roomba');
        ctx.player.knockFrom(p.x, p.z, 14);
        this.dir += Math.PI;
      }
    }
    this.knife.rotation.y += dt * 8;
    this.knifeTip.rotation.y = this.knife.rotation.y;
    this.group.position.set(p.x, Math.abs(Math.sin(this.t * 14)) * 0.04, p.z);
    this.group.rotation.y = this.dir + Math.PI / 2;
  }
  stunHit() {
    this.stun = 7;
    this.button.material.emissiveIntensity = 0.1;
  }
}

export class Tornado {
  constructor(pos) {
    this.pos = pos.clone();
    this.dir = Math.random() * Math.PI * 2;
    this.turnT = 0.5;
    this.alive = true;
    this.t = 0;
    this.group = new THREE.Group();
    const pm = new THREE.MeshStandardMaterial({ color: '#f6ecd9', roughness: 0.8, transparent: true, opacity: 0.85 });
    this.discs = [];
    for (let i = 0; i < 5; i++) {
      const d = mesh(cyl(0.35 + i * 0.18, 0.45 + i * 0.18, 0.12, 10), pm, 0, 0.35 + i * 0.42, 0);
      this.discs.push(d);
      this.group.add(d);
    }
    this.shadow = blobShadow(0.7);
    this.group.add(this.shadow);
    this.group.position.copy(this.pos);
  }
  update(dt, ctx) {
    this.t += dt;
    const p = this.pos;
    this.turnT -= dt;
    if (this.turnT <= 0) { this.turnT = 0.6 + Math.random() * 1.2; this.dir += (Math.random() - 0.5) * 3; }
    const sp = 5.6;
    p.x += Math.sin(this.dir) * sp * dt;
    p.z += Math.cos(this.dir) * sp * dt;
    const b = ctx.world.bounds;
    if (Math.abs(p.x) > b.x - 1 || Math.abs(p.z) > b.z - 1) { this.dir += Math.PI * (0.7 + Math.random() * 0.6); }
    p.x = Math.max(-b.x, Math.min(b.x, p.x));
    p.z = Math.max(-b.z, Math.min(b.z, p.z));
    ctx.world.collide(p, 0.7);
    for (const s of ctx.souls) {
      if (s.state !== 'live') continue;
      if (Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < 2.0) s.spinT = 0.3;
    }
    const pl = ctx.player.pos;
    if (Math.hypot(pl.x - p.x, pl.z - p.z) < 1.1 && !ctx.player.iframes) {
      ctx.damagePlayer(1, 'tornado');
      ctx.player.knockFrom(p.x, p.z, 10);
    }
    this.discs.forEach((d, i) => {
      d.rotation.y += dt * (6 + i * 2);
      d.position.y = 0.35 + i * 0.42 + Math.sin(this.t * 7 + i) * 0.08;
    });
    this.group.position.set(p.x, 0, p.z);
    this.group.rotation.y += dt * 4;
  }
}

export class Pickup {
  constructor(pos, kind) {
    this.pos = pos.clone();
    this.kind = kind || 'coffee';
    this.t = 0;
    this.alive = true;
    this.group = new THREE.Group();
    const m = mat('#f6ecd9');
    this.cup = mesh(cyl(0.22, 0.18, 0.34, 10), m, 0, 0.2, 0);
    this.lid = mesh(cyl(0.23, 0.23, 0.06, 10), mat('#c9a227'), 0, 0.4, 0);
    this.band = mesh(cyl(0.225, 0.225, 0.1, 10), mat('#e05545'), 0, 0.16, 0);
    this.shadow = blobShadow(0.3);
    this.group.add(this.cup, this.lid, this.band, this.shadow);
    this.group.position.copy(this.pos);
  }
  update(dt, ctx) {
    this.t += dt;
    this.group.position.set(this.pos.x, 0.3 + Math.sin(this.t * 3) * 0.15, this.pos.z);
    this.group.rotation.y += dt * 2;
    const pl = ctx.player.pos;
    if (Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z) < 1.2) {
      this.alive = false;
      ctx.onPickup(this);
    }
  }
}

export class Projectiles {
  constructor(scene) {
    this.list = [];
    this.scene = scene;
    this.paperGeo = new THREE.PlaneGeometry(0.55, 0.42);
    this.paperMat = new THREE.MeshStandardMaterial({ color: '#f6ecd9', roughness: 0.7, side: THREE.DoubleSide });
    this.remoteGeo = box(0.36, 0.1, 0.16);
    this.remoteMat = mat('#33294a');
    this.boneGeo = cyl(0.06, 0.06, 0.7, 6);
    this.boneMat = mat('#f0ead8');
  }
  spawn(type, from, dir, opts) {
    const o = opts || {};
    const m = new THREE.Mesh(
      type === 'paper' ? this.paperGeo : type === 'remote' ? this.remoteGeo : this.boneGeo,
      type === 'paper' ? this.paperMat : type === 'remote' ? this.remoteMat : this.boneMat
    );
    m.position.set(from.x, from.y || 1.2, from.z);
    if (type === 'paper') m.rotation.x = -Math.PI / 2;
    this.scene.add(m);
    const p = {
      type, mesh: m,
      x: from.x, y: from.y || 1.2, z: from.z,
      vx: dir.x * (o.speed || 7), vz: dir.z * (o.speed || 7),
      vy: dir.y * (o.speed || 7) || 0,
      life: o.life || 3.5, r: o.r || 0.45, dmg: 1,
      spin: Math.random() * 6, speed: o.speed || 7,
      origin: { x: from.x, z: from.z },
      phase: 'out', hitCd: 0
    };
    this.list.push(p);
    return p;
  }
  update(dt, ctx) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      p.hitCd -= dt;
      if (p.type === 'remote') {
        const pl = ctx.player.pos;
        const ang = Math.atan2(pl.x - p.x, pl.z - p.z);
        const cur = Math.atan2(p.vz, p.vx);
        const na = cur + shortAngle(ang - cur) * dt * 1.1;
        const s = Math.hypot(p.vx, p.vz);
        p.vx = Math.sin(na) * s; p.vz = Math.cos(na) * s;
      }
      if (p.type === 'bone') {
        if (p.phase === 'out') {
          const s = Math.max(3, p.speed * (1 - (3.2 - p.life) * 0.8));
          const L = Math.hypot(p.vx, p.vz) || 1;
          p.vx = p.vx / L * s; p.vz = p.vz / L * s;
          if (p.life < 1.9) { p.phase = 'back'; }
        } else {
          const dx = p.origin.x - p.x, dz = p.origin.z - p.z, d = Math.hypot(dx, dz) || 1;
          p.vx = dx / d * 10; p.vz = dz / d * 10;
          if (d < 0.8) { p.life = 0; }
        }
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.spin += dt * (p.type === 'paper' ? 9 : 6);
      const b = ctx.world.bounds;
      if (Math.abs(p.x) > b.x + 0.5 || Math.abs(p.z) > b.z + 0.5) p.life = 0;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y = p.spin;
      if (p.type === 'paper') p.mesh.rotation.x = -Math.PI / 2 + Math.sin(p.spin * 2) * 0.3;
      const pl = ctx.player;
      if (p.hitCd <= 0 && Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < p.r + 0.45) {
        if (!pl.iframes) {
          ctx.damagePlayer(1, p.type);
          p.hitCd = 0.6;
        }
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.list.splice(i, 1);
      }
    }
  }
  checkSwing(cone) {
    let hit = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (inCone(p.x, p.z, cone)) {
        hit++;
        this.scene.remove(p.mesh);
        this.list.splice(i, 1);
      }
    }
    return hit;
  }
  clear() {
    this.list.forEach(p => this.scene.remove(p.mesh));
    this.list.length = 0;
  }
}

function inCone(x, z, cone) {
  const dx = x - cone.x, dz = z - cone.z;
  const d = Math.hypot(dx, dz);
  if (d > cone.radius) return false;
  const ang = Math.atan2(dx, dz);
  return Math.abs(shortAngle(ang - cone.angle)) < cone.half;
}
export { inCone, shortAngle };

export class GroundFx {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.teleGeo = new THREE.CircleGeometry(1, 22);
    this.ringGeo = new THREE.RingGeometry(0.9, 1, 30);
  }
  tele(x, z, r, dur, cb) {
    const m = new THREE.Mesh(this.teleGeo, new THREE.MeshBasicMaterial({ color: 0xff4b3a, transparent: true, opacity: 0.4, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.06, z);
    m.scale.setScalar(r);
    this.scene.add(m);
    this.items.push({ kind: 'tele', mesh: m, t: 0, dur, r, cb });
  }
  shock(x, z, R, color, cb) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: color || 0xffcf5c, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.1, z);
    this.scene.add(m);
    this.items.push({ kind: 'shock', mesh: m, t: 0, dur: 0.55, R, cb });
    if (cb) cb();
  }
  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const o = this.items[i];
      o.t += dt;
      if (o.kind === 'tele') {
        const f = o.t / o.dur;
        o.mesh.scale.setScalar(o.r * (1 - f * 0.75));
        o.mesh.material.opacity = 0.3 + Math.sin(o.t * 18) * 0.15 + f * 0.3;
        if (o.t >= o.dur) {
          this.scene.remove(o.mesh);
          this.items.splice(i, 1);
          this.shock(o.mesh.position.x, o.mesh.position.z, o.r * 1.1, 0xff4b3a, o.cb);
        }
      } else {
        const f = o.t / o.dur;
        o.mesh.scale.setScalar(0.3 + f * o.R);
        o.mesh.material.opacity = 0.9 * (1 - f);
        if (o.t >= o.dur) {
          this.scene.remove(o.mesh);
          this.items.splice(i, 1);
        }
      }
    }
  }
  clear() {
    this.items.forEach(o => this.scene.remove(o.mesh));
    this.items.length = 0;
  }
}
