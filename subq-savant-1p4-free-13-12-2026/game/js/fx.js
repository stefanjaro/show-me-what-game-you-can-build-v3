import * as THREE from 'three';
import { sharedGlow, makeTextTexture, rand, clamp } from './util.js';

export class ParticleField {
  constructor(scene, max = 400) {
    this.max = max;
    this.pool = [];
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.55,
      map: sharedGlow(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < max; i++) {
      this.pool.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 1, g: 1, b: 1, drag: 0, grav: 0 });
      this.pos[i * 3 + 1] = -9999;
    }
  }

  burst(pos, opts = {}) {
    const {
      count = 14, color = 0x7cf5d0, speed = 3, spread = 0.4,
      life = 0.7, gravity = 0, drag = 2, sizeJitter = true,
    } = opts;
    const c = new THREE.Color(color);
    for (let n = 0; n < count; n++) {
      const p = this.pool.find((q) => !q.alive);
      if (!p) break;
      const a = rand(0, Math.PI * 2);
      const b = rand(-1, 1);
      const s = speed * rand(0.35, 1);
      p.alive = true;
      p.x = pos.x + rand(-spread, spread);
      p.y = pos.y + rand(-spread, spread);
      p.z = pos.z + rand(-spread, spread);
      p.vx = Math.cos(a) * Math.sqrt(1 - b * b) * s;
      p.vy = b * s + rand(0, speed * 0.4);
      p.vz = Math.sin(a) * Math.sqrt(1 - b * b) * s;
      p.life = 0;
      p.maxLife = life * rand(0.6, 1.3);
      p.r = c.r * rand(0.8, 1.2);
      p.g = c.g * rand(0.8, 1.2);
      p.b = c.b * rand(0.8, 1.2);
      p.drag = drag;
      p.grav = gravity;
      if (sizeJitter) p.vy += rand(-0.2, 0.2);
    }
  }

  update(dt) {
    let i = 0;
    for (const p of this.pool) {
      if (p.alive) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.alive = false;
          this.pos[i * 3 + 1] = -9999;
          this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0;
        } else {
          const k = Math.exp(-p.drag * dt);
          p.vx *= k; p.vz *= k;
          p.vy = p.vy * k - p.grav * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          const f = 1 - p.life / p.maxLife;
          this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
          this.col[i * 3] = p.r * f; this.col[i * 3 + 1] = p.g * f; this.col[i * 3 + 2] = p.b * f;
        }
      }
      i++;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

export class Shake {
  constructor() { this.mag = 0; this.t = 0; }
  add(mag) { this.mag = Math.min(1.4, this.mag + mag); }
  update(dt) { this.mag = Math.max(0, this.mag - dt * 2.2); }
  applyObject(obj) {
    if (this.mag <= 0.001) return;
    const m = this.mag * this.mag;
    obj.position.x += rand(-1, 1) * m * 0.5;
    obj.position.y += rand(-1, 1) * m * 0.5;
    obj.rotation.z += rand(-1, 1) * m * 0.02;
  }
}

export function makeSky(top, bottom, radius = 260) {
  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) },
      bottom: { value: new THREE.Color(bottom) },
      exponent: { value: 0.85 },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 bottom;
      uniform float exponent;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y * 0.5 + 0.5;
        vec3 c = mix(bottom, top, pow(h, exponent));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function makeStars(count = 500, radius = 140, palette = ['#ffffff', '#ffe9b0', '#b9a0ff', '#7cf5d0']) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const r = radius * (0.7 + Math.random() * 0.3);
    const s = Math.sqrt(1 - u * u);
    positions[i * 3] = Math.cos(th) * s * r;
    positions[i * 3 + 1] = u * r;
    positions[i * 3 + 2] = Math.sin(th) * s * r;
    c.set(palette[Math.floor(Math.random() * palette.length)]);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 1.4, sizeAttenuation: true, vertexColors: true,
    transparent: true, opacity: 0.9, depthWrite: false, map: sharedGlow(),
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

const textTexCache = new Map();

export class ComicPops {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.cache = textTexCache;
  }

  pop(text, pos, opts = {}) {
    const { color = '#ffe27a', scale = 1, vy = 1.6, life = 0.9 } = opts;
    const key = text + color;
    let tex = this.cache.get(key);
    if (!tex) {
      const { tex: t, w, h } = makeTextTexture(text, {
        font: '900 72px "Avenir Next", "Trebuchet MS", sans-serif',
        color, stroke: 'rgba(10,6,20,0.9)', strokeWidth: 10, pad: 18,
      });
      tex = { t, aspect: w / h };
      this.cache.set(key, tex);
    }
    const mat = new THREE.SpriteMaterial({ map: tex.t, transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(pos);
    sp.scale.set(tex.aspect * scale, scale, 1);
    this.scene.add(sp);
    this.items.push({ sp, life: 0, maxLife: life, vy });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life += dt;
      const f = it.life / it.maxLife;
      if (f >= 1) {
        this.scene.remove(it.sp);
        it.sp.material.dispose();
        this.items.splice(i, 1);
        continue;
      }
      it.sp.position.y += it.vy * dt;
      it.sp.material.opacity = clamp(1 - f * f * 1.2, 0, 1);
      const s = 1 + f * 0.25;
      it.sp.scale.multiplyScalar(1 + (s - 1) * dt * 2);
    }
  }
}

export function softLight(color, intensity, distance = 20) {
  const l = new THREE.PointLight(color, intensity, distance, 1.6);
  return l;
}
