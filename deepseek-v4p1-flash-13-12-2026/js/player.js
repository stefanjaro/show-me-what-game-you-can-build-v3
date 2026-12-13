import * as THREE from 'three';
import { toon, glyphSprite, glyphTexture, makeGlowTexture, clamp, lerp, damp, angleLerp, rand, TAU } from './core.js';

const EYE_WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const EYE_BLACK = new THREE.MeshBasicMaterial({ color: '#1c1330' });
const BLUSH = new THREE.MeshBasicMaterial({ color: '#ff9aa8', transparent: true, opacity: .6 });
const PAPER = new THREE.MeshStandardMaterial({ color: '#fff2d8', roughness: .9 });
const INK = new THREE.MeshBasicMaterial({ color: '#3a2d59' });

let exclamationTex = null;
function exclamationTexture() {
  if (exclamationTex) return exclamationTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#241b3a';
  ctx.lineWidth = 32;
  ctx.beginPath(); ctx.moveTo(128, 54); ctx.lineTo(128, 142); ctx.stroke();
  ctx.beginPath(); ctx.arc(128, 218, 27, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd54a';
  ctx.lineWidth = 19;
  ctx.beginPath(); ctx.moveTo(128, 54); ctx.lineTo(128, 142); ctx.stroke();
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(128, 218, 18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(121, 68); ctx.lineTo(121, 126); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.arc(122, 212, 4.5, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  exclamationTex = tex;
  return tex;
}

let softShadowTex = null;
function softShadow() {
  if (!softShadowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(20,10,35,.42)');
    g.addColorStop(1, 'rgba(20,10,35,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    softShadowTex = new THREE.CanvasTexture(c);
  }
  const mat = new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = .015;
  m.renderOrder = 1;
  return m;
}

export function createGary(opts = {}) {
  const root = new THREE.Group();
  const shadow = softShadow();
  shadow.scale.setScalar(.9);
  root.add(shadow);

  const bob = new THREE.Group();
  root.add(bob);

  const tunicColor = opts.tunicColor ?? '#2f9e8f';
  const trimColor = opts.trimColor ?? '#ffd166';
  const skin = opts.skin ?? '#9fe36a';
  const skinDark = opts.skinDark ?? '#7ecb4f';

  const mTunic = toon(tunicColor);
  const mTrim = toon(trimColor);
  const mSkin = toon(skin);
  const mSkinDark = toon(skinDark);
  const mDark = toon('#4a3a63');
  const mBoot = toon('#3a2d59');
  const mCap = toon('#ff6b6b');

  /* feet */
  const footGeo = new THREE.SphereGeometry(.155, 7, 5);
  const feet = [];
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Mesh(footGeo, mBoot);
    f.scale.set(1, .62, 1.35);
    f.position.set(i === 0 ? -.19 : .19, .11, .04);
    f.castShadow = true;
    bob.add(f);
    feet.push(f);
  }

  /* body — little acorn-shaped tunic */
  const body = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 8), mTunic);
  body.scale.set(1, .88, .82);
  body.position.y = .85;
  body.castShadow = true;
  bob.add(body);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(.52, .55, 10), mTunic);
  skirt.position.y = .52;
  skirt.castShadow = true;
  bob.add(skirt);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(.43, .46, .11, 10), mDark);
  belt.position.y = .64;
  bob.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(.14, .12, .05), mTrim);
  buckle.position.set(0, .64, .4);
  bob.add(buckle);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(.3, .38, .1, 8), mTrim);
  collar.position.y = 1.1;
  bob.add(collar);

  /* arms */
  const arms = [];
  for (let i = 0; i < 2; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(i === 0 ? -.42 : .42, 1.0, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.085, .3, 3, 6), mSkin);
    arm.position.y = -.18;
    arm.castShadow = true;
    pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), mSkinDark);
    hand.position.y = -.38;
    pivot.add(hand);
    bob.add(pivot);
    arms.push(pivot);
  }

  /* clipboard */
  const clip = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(.3, .4, .04), toon('#8a5a3b'));
  const paper = new THREE.Mesh(new THREE.BoxGeometry(.24, .32, .012), PAPER);
  paper.position.z = .026;
  const clipTop = new THREE.Mesh(new THREE.BoxGeometry(.12, .05, .045), mTrim);
  clipTop.position.set(0, .2, .02);
  for (let i = 0; i < 3; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(.15, .014, .006), INK);
    line.position.set(0, .08 - i * .07, .034);
    clip.add(line);
  }
  clip.add(board, paper, clipTop);
  clip.position.set(-.36, .72, .34);
  clip.rotation.set(-.25, .2, -.25);
  bob.add(clip);
  clip.userData.hideMaybe = true;

  /* head */
  const head = new THREE.Group();
  head.position.y = 1.48;
  bob.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.43, 12, 10), mSkin);
  skull.scale.set(1, .95, .95);
  skull.castShadow = true;
  head.add(skull);

  /* ears */
  for (let i = 0; i < 2; i++) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.14, .42, 6), mSkin);
    ear.position.set(i === 0 ? -.46 : .46, .04, 0);
    ear.rotation.z = i === 0 ? Math.PI / 2 : -Math.PI / 2;
    ear.rotation.y = i === 0 ? .3 : -.3;
    ear.castShadow = true;
    head.add(ear);
  }

  /* face */
  const face = new THREE.Group();
  face.position.z = .37;
  head.add(face);
  const eyes = [];
  for (let i = 0; i < 2; i++) {
    const eg = new THREE.Group();
    eg.position.set(i === 0 ? -.16 : .16, .05, 0);
    const white = new THREE.Mesh(new THREE.SphereGeometry(.125, 8, 6), EYE_WHITE);
    white.scale.set(.85, 1, .45);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.058, 6, 5), EYE_BLACK);
    pupil.position.z = .075;
    const shine = new THREE.Mesh(new THREE.SphereGeometry(.019, 4, 4), EYE_WHITE);
    shine.position.set(.02, .025, .11);
    eg.add(white, pupil, shine);
    face.add(eg);
    eyes.push(eg);
  }
  const blushL = new THREE.Mesh(new THREE.CircleGeometry(.075, 8), BLUSH);
  blushL.position.set(-.28, -.115, .02);
  blushL.scale.y = .7;
  const blushR = blushL.clone();
  blushR.position.x = .28;
  face.add(blushL, blushR);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.09, .018, 4, 8, Math.PI), matInk());
  mouth.position.set(0, -.12, .015);
  mouth.rotation.z = Math.PI;
  face.add(mouth);

  /* eyebrows (little floating dashes) */
  for (let i = 0; i < 2; i++) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.13, .03, .03), mSkinDark);
    brow.position.set(i === 0 ? -.16 : .16, .21, .035);
    brow.rotation.z = i === 0 ? -.15 : .15;
    face.add(brow);
  }

  /* cap */
  const cap = new THREE.Group();
  const capBase = new THREE.Mesh(new THREE.CylinderGeometry(.33, .43, .17, 8), mCap);
  const capPoint = new THREE.Mesh(new THREE.ConeGeometry(.33, .5, 8), mCap);
  capPoint.position.y = .32;
  const capTip = new THREE.Mesh(new THREE.SphereGeometry(.08, 6, 5), mTrim);
  capTip.position.y = .6;
  cap.add(capBase, capPoint, capTip);
  cap.position.y = .42;
  cap.rotation.z = -.14;
  head.add(cap);

  /* satchel */
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(.26, .28, .14), mDark);
  satchel.position.set(.38, .55, .05);
  satchel.rotation.z = .12;
  bob.add(satchel);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(.44, .035, 4, 12, Math.PI), toon('#a97a4f'));
  strap.position.y = .92;
  strap.rotation.z = -.35;
  strap.rotation.y = .1;
  bob.add(strap);

  /* quest marker */
  const markerGroup = new THREE.Group();
  markerGroup.position.y = 2.85;
  const glowTex = makeGlowTexture('rgba(255,209,102,.8)', 'rgba(255,209,102,0)');
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffd166', transparent: true, opacity: .18, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(1.15);
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: exclamationTexture(), transparent: true, depthWrite: false }));
  marker.scale.set(1.6, 1.6, 1);
  markerGroup.add(glow, marker);
  root.add(markerGroup);

  /* soft ground shadow already added */
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  skull.castShadow = true;

  let t = rand(0, 10);
  let blinkAt = rand(1.5, 4);
  let blinkT = 0;
  let lean = 0;
  let markerIcon = '!';
  const state = { speed: 0, vy: 0, grounded: true, dashing: false, hurt: 0, celebrating: false };
  let facing = 0;
  const g = {
    root, bob, head, marker, markerGroup, glow, clip, arms, feet, eyes,
    state,
    setIcon(icon) {
      if (icon === markerIcon) return;
      markerIcon = icon;
      if (icon === '!') {
        marker.material.map = exclamationTexture();
      } else {
        marker.material.map = glyphTexture(icon, { color: icon === '♥' ? '#ff8fa3' : '#ffd166', scale: .95, glow: true, strokeWidth: .06, font: "'Nunito', sans-serif", weight: 1000 });
      }
      marker.material.needsUpdate = true;
    },
    showMarker(v) { markerGroup.visible = v; },
    faceCamera(cam) {
      root.rotation.y = Math.atan2(cam.position.x - root.position.x, cam.position.z - root.position.z);
    },
    update(dt, controlled = false) {
      t += dt;
      blinkAt -= dt;
      if (blinkAt <= 0) { blinkT = .12; blinkAt = rand(2.2, 5.2); }
      if (blinkT > 0) { blinkT -= dt; eyes.forEach(e => e.scale.y = .12); }
      else eyes.forEach(e => e.scale.y = 1);

      const sp = clamp(state.speed, 0, 1);
      const idle = Math.sin(t * 2.2) * .025;
      const runBob = Math.sin(t * (9 + sp * 4)) * .06 * sp;
      bob.position.y = idle + runBob + (state.grounded ? 0 : .02);
      bob.rotation.x = damp(bob.rotation.x, sp * .11 + (state.dashing ? .22 : 0), 10, dt);
      bob.rotation.z = Math.sin(t * (4 + sp * 3)) * .035 * (1 - sp * .5);

      const swing = Math.sin(t * (8 + sp * 5)) * (.22 * sp + .06);
      feet[0].position.z = .04 + swing * .35;
      feet[1].position.z = .04 - swing * .35;
      feet[0].position.y = .11 + Math.max(0, -swing) * .2;
      feet[1].position.y = .11 + Math.max(0, swing) * .2;

      arms[0].rotation.x = swing * .9;
      arms[1].rotation.x = -swing * .9;
      arms[0].rotation.z = .12;
      arms[1].rotation.z = -.12;

      head.rotation.z = Math.sin(t * 1.7) * .03;
      head.rotation.y = Math.sin(t * .9) * .05;
      clip.rotation.z = -.25 + Math.sin(t * 2) * .02;

      if (!state.grounded) {
        bob.scale.y = damp(bob.scale.y, 1.06, 8, dt);
        bob.scale.x = damp(bob.scale.x, .95, 8, dt);
      } else {
        bob.scale.y = damp(bob.scale.y, 1, 12, dt);
        bob.scale.x = damp(bob.scale.x, 1, 12, dt);
      }
      if (state.hurt > 0) {
        state.hurt -= dt;
        root.visible = Math.sin(t * 50) > -.2;
        if (state.hurt <= 0) root.visible = true;
      }
      markerGroup.position.y = 2.85 + Math.sin(t * 2.6) * .1;
      marker.material.rotation = Math.sin(t * 1.8) * .07;
      glow.material.opacity = .36 + Math.sin(t * 3) * .1;
      if (state.celebrating) {
        bob.rotation.y = Math.sin(t * 6) * .18;
        bob.position.y = idle + Math.max(0, Math.sin(t * 6)) * .18;
      }
    },
    setFacing(dir, dt) {
      if (Math.hypot(dir.x, dir.z) > .01) {
        const target = Math.atan2(dir.x, dir.z);
        root.rotation.y = angleLerp(root.rotation.y, target, 1 - Math.exp(-14 * dt));
      }
    },
  };
  return g;
}

function matInk() {
  return new THREE.MeshBasicMaterial({ color: '#3a2d59' });
}

/* small floating health pip world-space for enemies */
export function sparkleRing(scene, pos, color, count = 10, radius = .5) {
  return { pos, color, count, radius };
}
