import * as THREE from 'three';

const texCache = new Map();

export function textTexture(text, opts = {}) {
  const {
    w = 512, h = 128, fg = '#ffffff', bg = 'transparent', font = 'bold 54px "Bungee", sans-serif',
    letterSpacing = 2, border = null, shadow = null, glow = null,
  } = opts;
  const key = JSON.stringify([text, opts]);
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  const lines = String(text).split('\n');
  if (bg !== 'transparent') { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
  if (border) { c.strokeStyle = border; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); }
  c.font = font;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (letterSpacing !== 'normal' && 'letterSpacing' in c) c.letterSpacing = `${letterSpacing}px`;
  // shrink to fit
  const longest = lines.reduce((m, ln) => Math.max(m, ln.length), 1);
  const baseSize = parseInt(String(font).match(/(\d+)px/)?.[1] || 40);
  const approxW = longest * baseSize * 0.62 + longest * letterSpacing;
  if (approxW > w * 0.92) {
    const size = baseSize * (w * 0.92) / approxW;
    c.font = String(font).replace(/(\d+)px/, `${Math.max(10, Math.floor(size))}px`);
  }
  if (glow) { c.shadowColor = glow; c.shadowBlur = 26; }
  if (shadow) { c.shadowColor = shadow; c.shadowBlur = 14; c.shadowOffsetY = 4; }
  c.fillStyle = fg;
  const lh = h / (lines.length + 0.6);
  lines.forEach((ln, i) => c.fillText(ln, w / 2, lh * (i + 0.8)));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  texCache.set(key, t);
  return t;
}

/** vertical gradient used as a scene background (equirect) */
export function makeSky(top = 0x2f7fd8, mid = 0x8fc9ff, bottom = 0xffe6c8) {
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  const cv = document.createElement('canvas');
  cv.width = 8; cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, hex(top));
  g.addColorStop(0.52, hex(mid));
  g.addColorStop(0.8, hex(mid));
  g.addColorStop(1, hex(bottom));
  c.fillStyle = g;
  c.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

/** big inverted sphere with a painted gradient — used as a real sky dome */
export function makeSkyDome(top = 0x2f7fd8, mid = 0x8fc9ff, bottom = 0xffe6c8, radius = 260) {
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, hex(top));
  g.addColorStop(0.46, hex(mid));
  g.addColorStop(0.62, hex(mid));
  g.addColorStop(1, hex(bottom));
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

/** cube with a different texture on the +Z face */
export function faceBox(w, h, d, tex, matOpts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const base = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, ...matOpts });
  const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, ...matOpts });
  const mats = [base, base, base, base, front, base];
  return new THREE.Mesh(geo, mats);
}

export function faceTexture(kind = 'neutral', opts = {}) {
  const {
    skin = '#f0c8a4', hair = '#3a2a22', eye = '#1a1626', brow = '#3a2a22',
    mouth = 'flat', w = 256, h = 256, bg = null,
  } = opts;
  const key = 'face:' + JSON.stringify([kind, opts]);
  if (texCache.has(key)) return texCache.get(key);
  const bgCss = typeof bg === 'number' ? '#' + (bg >>> 0).toString(16).padStart(6, '0').slice(-6) : bg;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  if (bgCss) { c.fillStyle = bgCss; c.fillRect(0, 0, w, h); }
  const ex = w * 0.3, ex2 = w * 0.7, ey = h * 0.42, r = w * 0.085;
  if (kind === 'x') {
    c.strokeStyle = eye; c.lineWidth = w * 0.05; c.lineCap = 'round';
    c.beginPath(); c.moveTo(ex - r, ey - r); c.lineTo(ex + r, ey + r); c.moveTo(ex + r, ey - r); c.lineTo(ex - r, ey + r); c.stroke();
    c.beginPath(); c.moveTo(ex2 - r, ey - r); c.lineTo(ex2 + r, ey + r); c.moveTo(ex2 + r, ey - r); c.lineTo(ex2 - r, ey + r); c.stroke();
    c.beginPath(); c.moveTo(w * 0.26, h * 0.66);
    for (let i = 0; i < 6; i++) c.lineTo(w * 0.26 + i * w * 0.08, h * 0.66 + (i % 2 ? h * 0.07 : 0));
    c.stroke();
  } else if (kind === 'enemy') {
    c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(ex, ey, r * 1.15, r * 1.3, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(ex2, ey, r * 1.15, r * 1.3, 0, 0, 7); c.fill();
    c.fillStyle = eye;
    c.beginPath(); c.arc(ex + r * 0.15, ey, r * 0.55, 0, 7); c.fill();
    c.beginPath(); c.arc(ex2 + r * 0.15, ey, r * 0.55, 0, 7); c.fill();
    c.strokeStyle = '#1a1626'; c.lineWidth = w * 0.03; c.lineCap = 'round';
    c.beginPath(); c.moveTo(w * 0.3, h * 0.7);
    for (let i = 0; i < 5; i++) c.lineTo(w * 0.3 + i * w * 0.1, h * 0.7 + (i % 2 ? h * 0.05 : 0));
    c.stroke();
  } else if (kind === 'tutor') {
    c.fillStyle = '#f6ffe9';
    c.beginPath(); c.ellipse(w / 2, h * 0.45, w * 0.26, h * 0.3, 0, 0, 7); c.fill();
    c.fillStyle = '#1d3a16';
    c.beginPath(); c.arc(w / 2, h * 0.47, w * 0.12, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(w / 2 - w * 0.04, h * 0.42, w * 0.035, 0, 7); c.fill();
    c.strokeStyle = '#1d3a16'; c.lineWidth = w * 0.03;
    c.beginPath(); c.moveTo(w * 0.32, h * 0.72); c.quadraticCurveTo(w / 2, h * 0.84, w * 0.68, h * 0.72); c.stroke();
  } else {
    // human face
    c.fillStyle = skin; c.fillRect(0, 0, w, h);
    c.fillStyle = hair;
    c.beginPath();
    c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.2);
    c.quadraticCurveTo(w * 0.5, h * 0.34, 0, h * 0.22);
    c.closePath(); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(ex, ey, r, r * 1.15, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(ex2, ey, r, r * 1.15, 0, 0, 7); c.fill();
    c.fillStyle = eye;
    c.beginPath(); c.arc(ex + r * 0.12, ey + r * 0.1, r * 0.5, 0, 7); c.fill();
    c.beginPath(); c.arc(ex2 + r * 0.12, ey + r * 0.1, r * 0.5, 0, 7); c.fill();
    c.strokeStyle = brow; c.lineWidth = w * 0.022; c.lineCap = 'round';
    c.beginPath(); c.moveTo(ex - r * 1.2, ey - r * 1.5); c.lineTo(ex + r * 1.2, ey - r * 1.5); c.stroke();
    c.beginPath(); c.moveTo(ex2 - r * 1.2, ey - r * 1.5); c.lineTo(ex2 + r * 1.2, ey - r * 1.5); c.stroke();
    c.strokeStyle = '#8a4a42'; c.lineWidth = w * 0.022;
    c.beginPath();
    if (mouth === 'smile') { c.moveTo(w * 0.38, h * 0.66); c.quadraticCurveTo(w / 2, h * 0.76, w * 0.62, h * 0.66); }
    else if (mouth === 'open') { c.arc(w / 2, h * 0.66, w * 0.07, 0, Math.PI * 2); }
    else if (mouth === 'flat') { c.moveTo(w * 0.42, h * 0.67); c.lineTo(w * 0.58, h * 0.67); }
    else { c.moveTo(w * 0.4, h * 0.68); c.quadraticCurveTo(w / 2, h * 0.63, w * 0.6, h * 0.68); }
    c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

/**
 * Low-poly humanoid built from primitives.
 * Returns { group, parts } where parts has armL/armR/legL/legR/head/body.
 */
export function makeHumanoid(opts = {}) {
  const {
    skin = '#f0c8a4', jacket = '#3a4a6b', pants = '#2a3350', shoes = '#1d2233',
    hair = '#3a2a22', mouth = 'flat', scale = 1,
  } = opts;
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacket, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.76, 0.42), jacketMat);
  body.position.y = 1.02;
  body.castShadow = true;
  g.add(body);

  const headTex = faceTexture('human', { skin, hair, mouth });
  const headSide = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 });
  const headTop = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 });
  const faceMat = new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.75 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.48), [
    headSide, headSide, headTop, headSide, faceMat, headSide,
  ]);
  head.position.y = 1.66;
  head.castShadow = true;
  g.add(head);

  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.52), new THREE.MeshStandardMaterial({ color: hair, roughness: 0.9 }));
  hairMesh.position.y = 1.94;
  g.add(hairMesh);

  const mkArm = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.42, 1.32, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.54, 0.19), jacketMat);
    m.position.y = -0.27;
    m.castShadow = true;
    piv.add(m);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.2), skinMat);
    h.position.y = -0.58;
    piv.add(h);
    g.add(piv);
    return piv;
  };
  const mkLeg = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.17, 0.66, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), pantsMat);
    m.position.y = -0.28;
    m.castShadow = true;
    piv.add(m);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.32), shoeMat);
    s.position.set(0, -0.6, 0.05);
    piv.add(s);
    g.add(piv);
    return piv;
  };
  const armL = mkArm(-1), armR = mkArm(1), legL = mkLeg(-1), legR = mkLeg(1);
  g.scale.setScalar(scale);
  g.userData.parts = { armL, armR, legL, legR, head, body, hair: hairMesh };
  return g;
}

/** animate a humanoid: speed drives walk cycle, state: idle|walk|jump|attack|hurt */
export function animateHumanoid(g, dt, state = {}) {
  const p = g.userData.parts;
  if (!p) return;
  const spd = state.speed ?? 0;
  const t = state.t ?? 0;
  p.legL.rotation.x = Math.sin(t * 9) * Math.min(0.85, spd * 0.85);
  p.legR.rotation.x = -Math.sin(t * 9) * Math.min(0.85, spd * 0.85);
  p.armL.rotation.x = -Math.sin(t * 9) * Math.min(0.7, spd * 0.7);
  p.armR.rotation.x = Math.sin(t * 9) * Math.min(0.7, spd * 0.7);
  p.armL.rotation.z = 0.12; p.armR.rotation.z = -0.12;
  if (state.jump) {
    p.legL.rotation.x = 0.5; p.legR.rotation.x = -0.3;
    p.armL.rotation.x = -2.2; p.armR.rotation.x = -2.2;
  }
  if (state.attack !== undefined) {
    p.armR.rotation.x = -2.4 + state.attack * 4.2;
    p.armR.rotation.z = -0.4;
    p.armL.rotation.x = -1.1;
  }
  if (state.hurt) {
    p.head.rotation.z = Math.sin(t * 40) * 0.14;
  } else p.head.rotation.z = 0;
  if (state.cheer) {
    p.armL.rotation.x = -2.6 + Math.sin(t * 10) * 0.3;
    p.armR.rotation.x = -2.6 + Math.sin(t * 10) * 0.3;
  }
  if (state.look !== undefined) p.head.rotation.y = state.look;
}

/** floating green tutorial orb */
export function makeTutor() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.9, 0.9),
    [
      new THREE.MeshStandardMaterial({ color: 0x4fbf45, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: 0x4fbf45, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: 0x63e257, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: 0x4fbf45, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ map: faceTexture('tutor', { bg: 0x63e257 }), roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: 0x4fbf45, roughness: 0.5 }),
    ]
  );
  body.castShadow = true;
  g.add(body);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.05, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x8dff5a, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const light = new THREE.PointLight(0x8dff5a, 1.1, 8);
  g.add(light);
  g.userData.ring = ring;
  g.userData.body = body;
  return g;
}

/** enemy cube */
export function makeEnemy(kind = 'grumble', color = 0xb34bd6) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.86, 0.86),
    [
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: faceTexture('enemy', { bg: color }), roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
    ]
  );
  body.position.y = 0.46;
  body.castShadow = true;
  g.add(body);
  const eye = new THREE.PointLight(color, 1.1, 6);
  eye.position.y = 0.7;
  g.add(eye);
  g.userData.body = body;
  return g;
}

/** macguffin: spinning gold cube + label */
export function makeMacGuffin() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffc23d, emissive: 0xff8a00, emissiveIntensity: 0.5, metalness: 0.75, roughness: 0.22,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), mat);
  box.position.y = 0.75;
  box.castShadow = true;
  g.add(box);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.035, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.85 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.75;
  g.add(halo);
  const label = new THREE.Sprite(new THREE.SpriteMaterial({
    map: textTexture('MACGUFFIN', { w: 512, h: 128, fg: '#ffe6a0', font: 'bold 60px "Bungee",sans-serif', glow: 'rgba(255,180,60,.9)' }),
    transparent: true, depthTest: false,
  }));
  label.scale.set(1.9, 0.48, 1);
  label.position.y = 1.45;
  g.add(label);
  const light = new THREE.PointLight(0xffc23d, 1.4, 7);
  light.position.y = 0.9;
  g.add(light);
  g.userData.box = box;
  g.userData.halo = halo;
  return g;
}

/** goal portal */
export function makePortal() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.11, 12, 40),
    new THREE.MeshBasicMaterial({ color: 0x3ef2ff })
  );
  ring.position.y = 1.6;
  g.add(ring);
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(1.18, 36),
    new THREE.MeshBasicMaterial({ color: 0x0a2b3a, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  inner.position.y = 1.6;
  g.add(inner);
  const light = new THREE.PointLight(0x3ef2ff, 2.2, 12);
  light.position.y = 1.6;
  g.add(light);
  g.userData.ring = ring;
  g.userData.inner = inner;
  return g;
}

/** GAME OVER card (thrown grenade) */
export function makeGameOverCard() {
  const tex = textTexture('GAME\nOVER', {
    w: 256, h: 256, fg: '#ff4d6d', bg: '#0b0a16', font: 'bold 56px "Bungee",sans-serif', border: '#ff4d6d',
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
  );
  return m;
}

/** floating billboard text */
export function makeLabel(text, opts = {}) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: textTexture(text, opts), transparent: true, depthWrite: false, depthTest: opts.depthTest !== false,
  }));
  const scale = opts.scale ?? 3.2;
  s.scale.set(scale, scale * (opts.aspect ?? 0.25), 1);
  return s;
}

/** simple ground/platform block */
export function makeBlock(w, h, d, color = 0x7bd66a, opts = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0 })
  );
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** particle burst helper */
export function burst(scene, pos, color = 0xffffff, count = 18, speed = 4, life = 0.7) {
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.14, transparent: true, opacity: 1, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.position.copy(pos);
  scene.add(pts);
  const vel = [];
  for (let i = 0; i < count; i++) {
    vel.push(new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed));
  }
  let t = 0;
  const tick = () => {
    t += 1 / 60;
    const p = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      p[i * 3] += vel[i].x * 0.016;
      p[i * 3] += vel[i * 3 + 1] * 0.016 - 3.2 * 0.016 * 0.016 * 60 * 0.16;
      p[i * 3 + 2] += vel[i + 1 + 2] * 0.016;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = Math.max(0, 1 - t / life);
    if (t < life) requestAnimationFrame(tick);
    else { scene.remove(pts); geo.dispose(); mat.dispose(); }
  };
  tick();
}
