import * as THREE from 'three';
import { glowTexture, softBlobTexture, rand, pick, clamp, lerp } from './utils.js';

const PARTICLE_VERT = /* glsl */ `
  uniform float uPixelScale;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelScale / max(0.25, -mv.z), 1.0, 260.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float a = smoothstep(0.5, 0.02, d);
    a = pow(a, 1.7);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

export class Particles {
  constructor(scene, camera, { max = 500, fov = 55 } = {}) {
    this.scene = scene;
    this.camera = camera;
    this.max = max;
    this.cursor = 0;
    this.fov = fov;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.a0 = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.alive = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uPixelScale: { value: 800 } },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this.setViewport(900, 55);
  }

  setViewport(heightPx, fovDeg = this.fov) {
    this.fov = fovDeg;
    this.mat.uniforms.uPixelScale.value = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
  }

  emit({ x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, color = 0xffffff, size = 0.16, sizeEnd = 0.02, life = 0.6, alpha = 1, drag = 0, gravity = 0 }) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const c = color && color.isColor ? color : new THREE.Color(color);
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.col[i * 3] = c.r;
    this.col[i * 3 + 1] = c.g;
    this.col[i * 3 + 2] = c.b;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.s0[i] = size;
    this.s1[i] = sizeEnd;
    this.a0[i] = alpha;
    this.drag[i] = drag;
    this.grav[i] = gravity;
    this.size[i] = size;
    this.alpha[i] = alpha;
  }

  burst(x, y, z, opts = {}) {
    const {
      count = 14,
      colors = [0xffd23f, 0xfff4dc],
      speed = 4,
      speedMin = 0.25,
      size = 0.2,
      sizeEnd = 0.02,
      life = 0.65,
      lifeVar = 0.35,
      gravity = 0,
      drag = 1.4,
      spread = 1,
      dir = null,
      alpha = 1,
      vz = 0,
    } = opts;
    for (let i = 0; i < count; i++) {
      let vx, vy, vzv;
      if (dir) {
        const s = speed * (speedMin + Math.random() * (1 - speedMin));
        const jx = (Math.random() - 0.5) * spread;
        const jy = (Math.random() - 0.5) * spread;
        vx = (dir.x + jx) * s;
        vy = (dir.y + jy) * s;
        vzv = (dir.z || 0) * s + (Math.random() - 0.5) * spread * s * 0.5;
      } else {
        const ang = Math.random() * Math.PI * 2;
        const s = speed * (speedMin + Math.random() * (1 - speedMin));
        const up = Math.random() * 2 - 1;
        vx = Math.cos(ang) * s * spread;
        vy = Math.sin(ang) * s * spread;
        vzv = up * s * 0.5 * spread + vz;
      }
      this.emit({
        x, y, z,
        vx, vy, vz: vzv,
        color: pick(colors),
        size: size * (0.6 + Math.random() * 0.8),
        sizeEnd,
        life: life * (0.65 + Math.random() * lifeVar * 2),
        alpha,
        drag,
        gravity,
      });
    }
  }

  update(dt) {
    let count = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        if (this.alpha[i] !== 0) this.alpha[i] = 0;
        continue;
      }
      count++;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      const k = this.life[i] / this.maxLife[i];
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= d;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = lerp(this.s1[i], this.s0[i], k);
      this.alpha[i] = this.a0[i] * Math.min(1, k * 2.2);
    }
    this.alive = count;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.points);
    this.geo.dispose();
    this.mat.dispose();
  }
}

export function makeStarfield({ count = 600, rMin = 40, rMax = 130, size = 1.2, colors = [0xffffff, 0xcfe4ff, 0xffe9b8, 0xffc7f2], seed = 1 } = {}) {
  const rng = (() => {
    let s = seed * 9301 + 49297;
    return () => {
      s = (s * 233280 + 49297) % 233280;
      return s / 233280;
    };
  })();
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = rng() * 2 - 1;
    const th = rng() * Math.PI * 2;
    const r = rMin + rng() * (rMax - rMin);
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = Math.cos(th) * s * r;
    pos[i * 3 + 1] = u * r;
    pos[i * 3 + 2] = Math.sin(th) * s * r;
    tmp.set(colors[Math.floor(rng() * colors.length)]);
    const br = 0.55 + rng() * 0.45;
    col[i * 3] = tmp.r * br;
    col[i * 3 + 1] = tmp.g * br;
    col[i * 3 + 2] = tmp.b * br;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size,
    map: glowTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -2;
  return pts;
}

export function addSkyDome(scene, top, bottom, radius = 420) {
  const geo = new THREE.SphereGeometry(1, 32, 24);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uBottom: { value: new THREE.Color(bottom) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        float t = smoothstep(-0.55, 0.75, h);
        vec3 c = mix(uBottom, uTop, t);
        float glow = smoothstep(-0.2, -0.65, h) * 0.25;
        c += uBottom * glow;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(radius);
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

export function makeNebula(color = 0x8b5cf6, scale = 60, opacity = 0.35) {
  const mat = new THREE.SpriteMaterial({
    map: softBlobTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.setScalar(scale);
  return sp;
}

export function makeGlowSprite(color = 0xffd23f, scale = 2, opacity = 0.9) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.setScalar(scale);
  return sp;
}

export function addLights(scene, { hemiSky = 0x9db8ff, hemiGround = 0x2b174f, hemiIntensity = 1.1, keyColor = 0xfff0d0, keyIntensity = 2.2, keyPos = [6, 10, 7], rimColor = 0xff6ec7, rimIntensity = 1.0, rimPos = [-7, 4, -6] } = {}) {
  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, hemiIntensity);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(keyColor, keyIntensity);
  key.position.set(...keyPos);
  scene.add(key);
  const rim = new THREE.DirectionalLight(rimColor, rimIntensity);
  rim.position.set(...rimPos);
  scene.add(rim);
  return { hemi, key, rim };
}

// low-poly planet with blobby continents / bands
export function makeStylizedPlanet(radius = 1, { colors = [0x2c5cbf, 0x35b6a4, 0x6ff2c1], detail = 3, seed = 1, freq = 2.4, threshold = 0.28, roughness = 0.82, bands = false, metalness = 0.05 } = {}) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const colAttr = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(colors[0]);
  const cB = new THREE.Color(colors[1]);
  const cC = new THREE.Color(colors[2] || colors[1]);
  const tmp = new THREE.Color();
  const v = new THREE.Vector3();
  for (let f = 0; f < pos.count; f += 3) {
    const cx = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3 / radius;
    const cy = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3 / radius;
    const cz = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3 / radius;
    let n;
    if (bands) {
      n = Math.sin(cy * 8 * seed + Math.sin(cx * 3 + seed) * 1.3) * 0.7 + Math.sin(cx * 2.5 + cz * 1.7 + seed) * 0.3;
      const t = clamp(0.5 + n * 0.5, 0, 1);
      tmp.copy(cA).lerp(cB, t);
      if (t > 0.72) tmp.lerp(cC, (t - 0.72) * 2.2);
    } else {
      n =
        Math.sin(cx * freq + seed * 1.7) * Math.cos(cy * freq * 1.4 + seed) +
        Math.sin(cz * freq * 1.2 + seed * 2.1) * 0.8 +
        Math.sin((cx + cz) * freq * 2.2 + seed * 0.7) * 0.35;
      tmp.copy(cA);
      if (n > threshold) tmp.copy(cB);
      if (n > threshold + 0.5) tmp.copy(cC);
    }
    const jitter = 0.93 + ((f * 37) % 13) * 0.012;
    tmp.multiplyScalar(jitter);
    for (let k = 0; k < 3; k++) {
      colAttr[(f + k) * 3] = tmp.r;
      colAttr[(f + k) * 3 + 1] = tmp.g;
      colAttr[(f + k) * 3 + 2] = tmp.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colAttr, 3));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness,
    metalness,
    emissive: new THREE.Color(colors[0]).multiplyScalar(0.08),
    emissiveIntensity: 0.5,
  });
  const mesh = new THREE.Mesh(g, mat);
  return mesh;
}

export function makeCapsuleBetween(p1, p2, radius, material) {
  const start = new THREE.Vector3(...p1);
  const end = new THREE.Vector3(...p2);
  const dir = end.clone().sub(start);
  const len = dir.length();
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.001, len), 4, 8);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function makeCylinderBetween(p1, p2, radius, material, radialSegments = 8) {
  const start = new THREE.Vector3(...p1);
  const end = new THREE.Vector3(...p2);
  const dir = end.clone().sub(start);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function glowMaterial(color, opacity = 0.9) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
}

export function randomSeed() {
  return Math.floor(rand(1, 99999));
}
