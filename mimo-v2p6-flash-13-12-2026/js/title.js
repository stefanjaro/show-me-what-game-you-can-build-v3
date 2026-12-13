/* =========================================================================
   COO-COO 2026 — title screen scene
   ========================================================================= */
import * as THREE from 'three';
import { makePigeon, makeBuilding, makeGridFloor, glow, ring, animateCharacter, PAL } from './art.js';
import { rand, TAU, damp } from './core.js';

export function createTitle() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a1e);
  scene.fog = new THREE.Fog(0x1b1140, 60, 260);

  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .1, 600);

  scene.add(new THREE.HemisphereLight(0x8f7bff, 0x160f36, 1.05));
  const dir = new THREE.DirectionalLight(0xffb98a, 1.15);
  dir.position.set(-30, 40, 20);
  dir.castShadow = false;
  scene.add(dir);

  /* neon floor */
  const floor = makeGridFloor(320, 0x0d0a24, 0xff3ea5);
  scene.add(floor);

  /* retro sun */
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xff5fa8, fog: false, transparent: true, opacity: .95 });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(52, 56), sunMat);
  sun.position.set(0, 20, -230);
  scene.add(sun);
  // sun slats
  for (let i = 0; i < 7; i++) {
    const slat = new THREE.Mesh(new THREE.PlaneGeometry(130, 4.4), new THREE.MeshBasicMaterial({ color: 0x0b0a1e, fog: false }));
    slat.position.set(0, 4 + i * 9.5, -229);
    scene.add(slat);
  }
  const sunGlow = glow(0xff3ea5, 240, .34);
  sunGlow.position.set(0, 20, -232);
  scene.add(sunGlow);
  const sunGlow2 = glow(0xff8c42, 110, .3);
  sunGlow2.position.set(0, 16, -231);
  scene.add(sunGlow2);

  /* skyline */
  const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4242);
  for (let i = 0; i < 52; i++) {
    const a = rng() * TAU;
    const r = 70 + rng() * 130;
    const h = 20 + rng() * 70;
    const b = makeBuilding(12 + rng() * 14, h, 12 + rng() * 14,
      new THREE.Color().setHSL(.66 + rng() * .1, .45, .18 + rng() * .18), i * 17 + 3, .4 + rng() * .4);
    b.position.set(Math.cos(a) * r, -1, Math.sin(a) * r);
    scene.add(b);
  }

  /* podium + pigeon */
  const podium = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 1.4, 10), new THREE.MeshLambertMaterial({ color: 0x2f2a5e, flatShading: true }));
  base.position.y = .7; podium.add(base);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(3.3, .14, 6, 40), new THREE.MeshLambertMaterial({ color: 0xff3ea5, emissive: 0xff3ea5, emissiveIntensity: 1 }));
  trim.rotation.x = Math.PI / 2; trim.position.y = 1.4; podium.add(trim);
  const trim2 = ring(0x37f7ff, 5.4, .05);
  trim2.position.y = .06; trim2.material.opacity = .8;
  podium.add(trim2);
  scene.add(podium);

  const bird = makePigeon();
  bird.position.set(0, 1.4, 0);
  bird.scale.setScalar(2.1);
  scene.add(bird);

  const birdGlow = glow(0x37f7ff, 8, .4);
  birdGlow.position.set(0, 4, 0);
  scene.add(birdGlow);

  /* orbiting crumbs */
  const crumbs = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.34, 0), new THREE.MeshLambertMaterial({ color: 0xf0c877, emissive: 0xffb347, emissiveIntensity: .8, flatShading: true }));
    const gl = glow(0xffd166, 2.4, .7); m.add(gl);
    scene.add(m);
    crumbs.push({ mesh: m, a: (i / 10) * TAU, r: 6 + (i % 3), y: 2 + (i % 4) * .8, s: .4 + (i % 3) * .15 });
  }

  /* floating dust */
  const dustGeo = new THREE.BufferGeometry();
  const N = 260;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rand(-90, 90);
    pos[i * 3 + 1] = rand(0, 55);
    pos[i * 3 + 2] = rand(-90, 40);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0x9fe8ff, size: .5, transparent: true, opacity: .65,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  }));
  scene.add(dust);

  let t = 0, camYaw = 0, flapT = 0;
  const _target = new THREE.Vector3(), _dir = new THREE.Vector3(), _right = new THREE.Vector3();

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }

  function update(dt) {
    t += dt;
    camYaw += dt * .1;
    const r = 14, h = 6.0 + Math.sin(t * .35) * .6;
    _target.set(0, 3.2, 0);
    _dir.set(Math.sin(camYaw), 0, Math.cos(camYaw));
    _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
    camera.position.set(_target.x + _dir.x * r, h, _target.z + _dir.z * r + 3);
    // push the subject clear of the logo/menu so the UI stays readable
    const portrait = camera.aspect < 1.15;
    const off = portrait ? 0 : -9;
    camera.lookAt(_target.x + _right.x * off, _target.y + (portrait ? -2.4 : 1.4), _target.z + _right.z * off);

    bird.rotation.y = camYaw + Math.sin(t * .5) * .35;
    flapT -= dt;
    if (flapT <= 0) { flapT = rand(2.4, 5); }
    const flapK = flapT < .7 ? 1 : 0;
    animateCharacter(bird, { t: t * 3, speed: .15, flap: flapK, air: flapK > 0 });
    bird.position.y = 1.4 + (flapK ? Math.abs(Math.sin(t * 18)) * .7 : Math.sin(t * 2) * .06);
    birdGlow.position.y = 4 + Math.sin(t * 2) * .3;
    birdGlow.material.opacity = .3 + Math.sin(t * 3) * .12;

    trim2.rotation.z += dt * .5;
    for (const c of crumbs) {
      c.a += dt * c.s;
      c.mesh.position.set(Math.cos(c.a) * c.r, c.y + Math.sin(t * 2 + c.a) * .5, Math.sin(c.a) * c.r);
      c.mesh.rotation.y += dt * 2;
      c.mesh.rotation.x += dt * 1.3;
    }

    const p = dustGeo.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = p.getY(i) + dt * (1.2 + (i % 5) * .35);
      if (y > 58) y = 0;
      p.setY(i, y);
    }
    p.needsUpdate = true;
  }

  return { scene, camera, update, resize, dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } }); } };
}
