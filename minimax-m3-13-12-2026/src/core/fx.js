/* ============================================================
   effects: particles, debris, rings, floating text, screen fx
   ============================================================ */
import * as THREE from 'three';
import { rand, randInt, glowTexture, ringTexture, textTexture, PAL } from './util.js';

const MAX_P = 1600;

const pVert = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
void main(){
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (320.0 / max(0.001, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;
const pFrag = `
precision mediump float;
varying float vAlpha;
varying vec3 vColor;
void main(){
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d);
  float a = smoothstep(0.5, 0.02, r);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a * vAlpha);
}`;

export class FX {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.shakeAmt = 0;
    this.shakeTime = 0;
    this.time = 0;
    this.hitStop = 0;

    // particles
    const geo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAX_P * 3);
    this.pCol = new Float32Array(MAX_P * 3);
    this.pSize = new Float32Array(MAX_P);
    this.pAlpha = new Float32Array(MAX_P);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));
    geo.setDrawRange(0, MAX_P);
    const pm = new THREE.ShaderMaterial({
      vertexShader: pVert, fragmentShader: pFrag,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, pm);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);

    this.parts = [];
    for (let i = 0; i < MAX_P; i++) this.parts.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, g: 0, drag: 0.98, r: 1, g2: 1, b: 1 });
    this.pCursor = 0;

    // debris pool
    this.debris = [];
    this.debrisGroup = new THREE.Group();
    scene.add(this.debrisGroup);

    // ring pool
    this.rings = [];
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ringTexture(), color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      s.visible = false;
      s.renderOrder = 6;
      scene.add(s);
      this.rings.push({ sprite: s, life: 0, max: 1, from: 1, to: 4, flat: false });
    }

    // floating text pool
    this.texts = [];
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      s.visible = false;
      s.renderOrder = 20;
      scene.add(s);
      this.texts.push({ sprite: s, life: 0, max: 1, vy: 1.6, base: 1 });
    }

    this.flashEl = document.getElementById('flash');
    this.dmgEl = document.getElementById('damage-vignette');
  }

  /* ---------------- particles ---------------- */
  _alloc() {
    for (let i = 0; i < MAX_P; i++) {
      const idx = (this.pCursor + i) % MAX_P;
      if (!this.parts[idx].alive) { this.pCursor = (idx + 1) % MAX_P; return idx; }
    }
    return -1;
  }

  burst(pos, color = 0xffffff, count = 18, opts = {}) {
    const { speed = 4, life = 0.7, size = 14, gravity = -9, spread = 1, up = 0.4, drag = 0.965, dir = null, sizeVar = 0.5 } = opts;
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const idx = this._alloc();
      if (idx < 0) return;
      const p = this.parts[idx];
      p.alive = true;
      p.x = pos.x; p.y = pos.y; p.z = pos.z;
      let vx, vy, vz;
      if (dir) {
        const sp = speed * rand(0.4, 1.3);
        vx = dir.x * sp + rand(-spread, spread);
        vy = dir.y * sp + rand(-spread, spread) + up;
        vz = dir.z * sp + rand(-spread, spread);
      } else {
        const a = rand(0, Math.PI * 2);
        const updown = rand(-0.2, 1);
        const sp = speed * rand(0.35, 1.25);
        vx = Math.cos(a) * sp * spread;
        vz = Math.sin(a) * sp * spread;
        vy = updown * sp * 0.9 + up;
      }
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.life = 0;
      p.max = life * rand(0.7, 1.3);
      p.size = size * rand(1 - sizeVar, 1 + sizeVar);
      p.g = gravity;
      p.drag = drag;
      p.r = c.r; p.g2 = c.g; p.b = c.b;
    }
  }

  spark(pos, dir, color = 0xffffff, count = 6) {
    this.burst(pos, color, count, { dir, speed: 7, life: 0.35, size: 9, gravity: -4, spread: 0.5, up: 0 });
  }

  /* ---------------- debris (chunky bits) ---------------- */
  chunk(pos, color = 0xffffff, count = 6, scale = 0.18, opts = {}) {
    for (let i = 0; i < count; i++) {
      let m = this.debris.find((d) => !d.active);
      if (!m) {
        const geo = new THREE.BoxGeometry(scale, scale, scale);
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, emissive: new THREE.Color(color).multiplyScalar(0.18) }));
        mesh.castShadow = true;
        this.debrisGroup.add(mesh);
        m = { mesh, active: false, life: 0, max: 1, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0 };
        this.debris.push(m);
      }
      m.active = true;
      m.life = 0;
      m.max = rand(0.9, 1.6);
      m.mesh.visible = true;
      m.mesh.material.color.set(color);
      m.mesh.position.copy(pos);
      const a = rand(0, Math.PI * 2);
      const s = rand(2, 6.5);
      m.vx = Math.cos(a) * s; m.vz = Math.sin(a) * s; m.vy = rand(3, 8);
      m.rx = rand(-9, 9); m.ry = rand(-9, 9);
      m.mesh.scale.setScalar(rand(0.6, 1.6));
    }
  }

  /* ---------------- rings ---------------- */
  ring(pos, color = 0xffffff, { from = 0.6, to = 5, life = 0.5, flat = true, opacity = 0.9 } = {}) {
    const r = this.rings.find((x) => !x.sprite.visible) || this.rings[0];
    r.sprite.visible = true;
    r.sprite.position.copy(pos);
    r.sprite.material.color.set(color);
    r.sprite.material.opacity = opacity;
    r.life = 0; r.max = life; r.from = from; r.to = to;
    r.sprite.scale.set(from, from, 1);
    r.flat = flat;
    return r;
  }

  /* ---------------- floating text ---------------- */
  text(pos, str, color = '#ffffff', opts = {}) {
    const t = this.texts.find((x) => !x.sprite.visible) || this.texts[0];
    const css = typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color;
    const tex = opts.tex || textTexture(str, { color: css, size: 72, stroke: '#0a0c18' });
    const mat = t.sprite.material;
    if (mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
    mat.color.setHex(0xffffff);
    mat.opacity = 1;
    const sc = (opts.scale ?? 1) * 0.011;
    t.sprite.scale.set(tex.image.width * sc, tex.image.height * sc, 1);
    t.sprite.visible = true;
    t.sprite.position.copy(pos);
    t.life = 0;
    t.max = opts.life ?? 0.9;
    t.vy = opts.vy ?? 2.2;
    return t;
  }

  /* ---------------- screen fx ---------------- */
  shake(amount = 0.35, time = 0.35) {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
    this.shakeTime = Math.max(this.shakeTime, time);
    this.shakeDur = this.shakeTime;
  }
  flash(alpha = 0.5, color = '#fff') {
    if (!this.flashEl) return;
    this.flashEl.style.background = color;
    this.flashEl.style.opacity = String(alpha);
    setTimeout(() => { if (this.flashEl) this.flashEl.style.opacity = '0'; }, 90);
  }
  damageFlash() {
    if (!this.dmgEl) return;
    this.dmgEl.style.opacity = '1';
    clearTimeout(this._dmgT);
    this._dmgT = setTimeout(() => { if (this.dmgEl) this.dmgEl.style.opacity = '0'; }, 220);
  }
  hitStop(t = 0.06) { this.hitStop = Math.max(this.hitStop, t); }

  /* ---------------- update ---------------- */
  update(dt) {
    this.time += dt;
    let anyAlive = false;

    for (let i = 0; i < MAX_P; i++) {
      const p = this.parts[i];
      const o = i * 3;
      if (!p.alive) { this.pAlpha[i] = 0; this.pSize[i] = 0; continue; }
      anyAlive = true;
      p.life += dt;
      if (p.life >= p.max) { p.alive = false; this.pAlpha[i] = 0; this.pSize[i] = 0; continue; }
      p.vy += p.g * dt;
      p.vx *= p.drag; p.vz *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
      const t = p.life / p.max;
      this.pPos[o] = p.x; this.pPos[o + 1] = p.y; this.pPos[o + 2] = p.z;
      this.pCol[o] = p.r; this.pCol[o + 1] = p.g2; this.pCol[o + 2] = p.b;
      this.pSize[i] = p.size * (1 - t * 0.55);
      this.pAlpha[i] = (1 - t) * (t < 0.08 ? t / 0.08 : 1);
    }
    if (anyAlive || this._hadAlive) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.aColor.needsUpdate = true;
      this.points.geometry.attributes.aSize.needsUpdate = true;
      this.points.geometry.attributes.aAlpha.needsUpdate = true;
    }
    this._hadAlive = anyAlive;

    for (const m of this.debris) {
      if (!m.active) continue;
      m.life += dt;
      if (m.life >= m.max) { m.active = false; m.mesh.visible = false; continue; }
      m.vy -= 22 * dt;
      m.mesh.position.x += m.vx * dt;
      m.mesh.position.y += m.vy * dt;
      m.mesh.position.z += m.vz * dt;
      if (m.mesh.position.y < 0.1) { m.mesh.position.y = 0.1; m.vy *= -0.4; m.vx *= 0.6; m.vz *= 0.6; }
      m.mesh.rotation.x += m.rx * dt;
      m.mesh.rotation.y += m.ry * dt;
      const t = m.life / m.max;
      m.mesh.scale.setScalar(Math.max(0.01, (1 - t * 0.4) * (m.mesh.scale.x > 0 ? 1 : 1)));
    }

    for (const r of this.rings) {
      if (!r.sprite.visible) continue;
      r.life += dt;
      const t = r.life / r.max;
      if (t >= 1) { r.sprite.visible = false; continue; }
      const s = r.from + (r.to - r.from) * (1 - Math.pow(1 - t, 2));
      r.sprite.scale.set(s, s, 1);
      r.sprite.material.opacity = (1 - t) * 0.9;
    }

    for (const t of this.texts) {
      if (!t.sprite.visible) continue;
      t.life += dt;
      const k = t.life / t.max;
      if (k >= 1) { t.sprite.visible = false; continue; }
      t.sprite.position.y += t.vy * dt;
      t.sprite.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const s = 1 + Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * 0.25;
      t.sprite.scale.multiplyScalar(1 + (s - 1) * dt * 6);
    }
  }

  shakeOffset(out) {
    if (this.shakeTime <= 0) { out.set(0, 0, 0); return out; }
    const k = this.shakeTime / (this.shakeDur || 1);
    out.set(rand(-1, 1) * this.shakeAmt * k, rand(-1, 1) * this.shakeAmt * k, rand(-1, 1) * this.shakeAmt * k * 0.5);
    return out;
  }
}
