import * as THREE from 'three';

let scene, renderer, camera, worldGroup;
let shake = 0, flashT = 0;
const wisps = [];
const WISP_MAX = 220;

export function initFX(sc, ren, cam, world) {
  scene = sc; renderer = ren; camera = cam; worldGroup = world;
}

export function addShake(a) { shake = Math.min(shake + a, 0.9); }
export function flash(a = 0.35) {
  flashT = Math.max(flashT, a);
}

const wispGeo = new THREE.SphereGeometry(0.09, 6, 5);
export function wisp(x, y, z, color = 0x7de8a0, n = 6, spd = 1.4, up = 0.9, life = 1.1, size = 1) {
  for (let i = 0; i < n; i++) {
    if (wisps.length >= WISP_MAX) {
      const old = wisps.shift();
      scene.remove(old.m);
      old.m.material.dispose();
    }
    const m = new THREE.Mesh(wispGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    m.scale.setScalar(size * (0.6 + Math.random() * 0.8));
    m.position.set(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.3);
    scene.add(m);
    wisps.push({
      m,
      vx: (Math.random() - 0.5) * spd,
      vy: Math.random() * up,
      vz: (Math.random() - 0.5) * spd,
      t: 0, life: life * (0.7 + Math.random() * 0.6),
    });
  }
}

const floatLayer = () => document.getElementById('meters');
export function floatText(x, y, z, text, cls = '', screenCam = null) {
  const cam = screenCam || camera;
  const d = document.createElement('div');
  d.className = 'fl ' + cls;
  d.textContent = text;
  const v = new THREE.Vector3(x, y + 0.6, z).project(cam);
  d.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
  d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
  floatLayer().appendChild(d);
  setTimeout(() => d.remove(), 1450);
}

export function updateFX(dt) {
  for (let i = wisps.length - 1; i >= 0; i--) {
    const w = wisps[i];
    w.t += dt;
    if (w.t >= w.life) {
      scene.remove(w.m); w.m.material.dispose();
      wisps.splice(i, 1);
      continue;
    }
    const k = 1 - w.t / w.life;
    w.m.position.x += w.vx * dt;
    w.m.position.y += w.vy * dt;
    w.m.position.z += w.vz * dt;
    w.vy += dt * 0.4;
    w.m.material.opacity = k * 0.9;
    w.m.scale.multiplyScalar(1 - dt * 0.7);
  }
  if (flashT > 0) {
    flashT = Math.max(0, flashT - dt * 1.6);
    document.getElementById('flash').style.opacity = flashT;
  }
  return { shake };
}

export function applyShake(camObj, dt) {
  if (shake > 0.001) {
    camObj.position.x += (Math.random() - 0.5) * shake;
    camObj.position.y += (Math.random() - 0.5) * shake;
    shake *= Math.exp(-5.5 * dt);
  }
}
