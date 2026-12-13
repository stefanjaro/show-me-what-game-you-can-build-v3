import * as THREE from 'three';

const geoCache = {};
function box(w, h, d) {
  const k = `b${w}_${h}_${d}`;
  if (!geoCache[k]) geoCache[k] = new THREE.BoxGeometry(w, h, d);
  return geoCache[k];
}
function cyl(rt, rb, h, seg) {
  const k = `c${rt}_${rb}_${h}_${seg}`;
  if (!geoCache[k]) geoCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg);
  return geoCache[k];
}
function sph(r, seg) {
  const k = `s${r}_${seg}`;
  if (!geoCache[k]) geoCache[k] = new THREE.SphereGeometry(r, seg, seg);
  return geoCache[k];
}
function mat(color, opts) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, metalness: 0.05 }, opts || {}));
}
function mesh(g, m, x, y, z) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x || 0, y || 0, z || 0);
  return o;
}

function textTex(text, opts) {
  const o = opts || {};
  const c = document.createElement('canvas');
  c.width = o.w || 256; c.height = o.h || 96;
  const x = c.getContext('2d');
  x.fillStyle = o.bg || '#f6ecd9';
  x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = o.frame || '#33294a';
  x.lineWidth = 8;
  x.strokeRect(4, 4, c.width - 8, c.height - 8);
  x.fillStyle = o.color || '#33294a';
  x.font = `900 ${o.size || 40}px Nunito, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 24);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tileTex(base, alt) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  x.fillStyle = alt;
  x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
  x.globalAlpha = 0.14;
  for (let i = 0; i < 90; i++) {
    x.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#000000';
    x.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 8, 2 + Math.random() * 5);
  }
  x.globalAlpha = 0.55;
  x.strokeStyle = '#000000';
  x.lineWidth = 3;
  x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 128, 128, 128);
  x.strokeRect(128, 0, 128, 128); x.strokeRect(0, 128, 128, 128);
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function rugTex(color, border) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 256, 160);
  x.strokeStyle = border; x.lineWidth = 10;
  x.strokeRect(10, 10, 236, 140);
  x.lineWidth = 4;
  x.strokeRect(26, 26, 204, 108);
  x.globalAlpha = 0.12;
  for (let i = 0; i < 40; i++) { x.fillStyle = '#000'; x.fillRect(Math.random() * 256, Math.random() * 160, 6, 3); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const P = {};
function makePropSets() {
  P.couch = (col) => {
    const g = new THREE.Group();
    const m = mat(col), m2 = mat(col, { color: new THREE.Color(col).multiplyScalar(0.85) });
    g.add(mesh(box(3.4, 0.7, 1.5), m, 0, 0.35, 0));
    g.add(mesh(box(3.4, 1.1, 0.5), m2, 0, 0.95, -0.5));
    g.add(mesh(box(0.5, 1.0, 1.5), m2, -1.45, 0.85, 0));
    g.add(mesh(box(0.5, 1.0, 1.5), m2, 1.45, 0.85, 0));
    g.add(mesh(box(1.4, 0.28, 1.2), mat('#f6ecd9'), -0.75, 0.82, 0.08));
    g.add(mesh(box(1.4, 0.28, 1.2), mat('#f6ecd9'), 0.75, 0.82, 0.08));
    return g;
  };
  P.plant = (s) => {
    const g = new THREE.Group();
    g.add(mesh(cyl(0.34 * s, 0.26 * s, 0.5 * s, 10), mat('#b0654a'), 0, 0.25 * s, 0));
    const leafM = mat('#3e7d5a'), leafM2 = mat('#54a877');
    g.add(mesh(sph(0.42 * s, 8), leafM, 0, 0.85 * s, 0));
    g.add(mesh(sph(0.3 * s, 8), leafM2, 0.25 * s, 0.65 * s, 0.12 * s));
    g.add(mesh(sph(0.28 * s, 8), leafM2, -0.24 * s, 0.62 * s, -0.1 * s));
    return g;
  };
  P.stanchion = () => {
    const g = new THREE.Group();
    g.add(mesh(cyl(0.32, 0.36, 0.08, 10), mat('#574b76'), 0, 0.04, 0));
    g.add(mesh(cyl(0.05, 0.05, 1.0, 8), mat('#c9a227'), 0, 0.55, 0));
    g.add(mesh(sph(0.09, 8), mat('#e05545'), 0, 1.1, 0));
    return g;
  };
  P.desk = (w, d, col) => {
    const g = new THREE.Group();
    g.add(mesh(box(w, 0.85, d), mat(col), 0, 0.42, 0));
    g.add(mesh(box(w + 0.2, 0.1, d + 0.2), mat('#f6ecd9'), 0, 0.9, 0));
    for (let i = 0; i < 3; i++) g.add(mesh(box(0.5, 0.06, 0.7), mat('#f6ecd9'), -w / 3 + i * (w / 3), 0.98, 0));
    return g;
  };
  P.vending = (glowCol) => {
    const g = new THREE.Group();
    g.add(mesh(box(1.5, 2.3, 0.9), mat('#574b76'), 0, 1.15, 0));
    const fm = new THREE.MeshStandardMaterial({ color: glowCol || '#7ef0d0', emissive: new THREE.Color(glowCol || '#7ef0d0'), emissiveIntensity: 0.8, roughness: 0.4 });
    g.add(mesh(box(1.2, 1.7, 0.08), fm, 0, 1.3, 0.47));
    g.add(mesh(box(1.2, 0.35, 0.12), mat('#33294a'), 0, 0.25, 0.47));
    return g;
  };
  P.cooler = () => {
    const g = new THREE.Group();
    g.add(mesh(box(0.7, 1.0, 0.7), mat('#8898c8'), 0, 0.5, 0));
    g.add(mesh(cyl(0.32, 0.32, 0.7, 10), new THREE.MeshStandardMaterial({ color: '#9fd8f0', transparent: true, opacity: 0.7, roughness: 0.2 }), 0, 1.35, 0));
    g.add(mesh(box(0.08, 0.3, 0.08), mat('#33294a'), 0.18, 0.95, 0.36));
    return g;
  };
  P.ticketPillar = () => {
    const g = new THREE.Group();
    g.add(mesh(cyl(0.45, 0.55, 2.2, 12), mat('#e0d4bb'), 0, 1.1, 0));
    const sm = new THREE.MeshStandardMaterial({ color: '#ff5c4d', emissive: new THREE.Color('#ff5c4d'), emissiveIntensity: 0.9 });
    g.add(mesh(box(0.7, 0.5, 0.1), sm, 0, 1.6, 0.5));
    g.add(mesh(box(0.9, 0.15, 0.9), mat('#33294a'), 0, 2.28, 0));
    return g;
  };
  P.door = (label, col) => {
    const g = new THREE.Group();
    g.add(mesh(box(0.4, 2.6, 0.5), mat('#33294a'), -1.1, 1.3, 0));
    g.add(mesh(box(0.4, 2.6, 0.5), mat('#33294a'), 1.1, 1.3, 0));
    g.add(mesh(box(2.6, 0.4, 0.5), mat('#33294a'), 0, 2.6, 0));
    const glow = new THREE.MeshStandardMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 1.1, transparent: true, opacity: 0.75 });
    g.add(mesh(box(2.2, 2.4, 0.12), glow, 0, 1.2, 0));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.7), new THREE.MeshBasicMaterial({ map: textTex(label, { color: '#33294a' }), transparent: false }));
    sign.position.set(0, 3.15, 0);
    g.add(sign);
    g.userData.glow = glow;
    return g;
  };
  P.sign = (label, w) => {
    const t = textTex(label, { w: 512, h: 128, size: 52, bg: '#33294a', color: '#f6ecd9', frame: '#f6ecd9' });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w || 5, (w || 5) / 4), new THREE.MeshBasicMaterial({ map: t }));
    return s;
  };
  P.cabinet = () => {
    const g = new THREE.Group();
    g.add(mesh(box(1.1, 1.9, 0.8), mat('#8898c8'), 0, 0.95, 0));
    for (let i = 0; i < 3; i++) g.add(mesh(box(0.9, 0.4, 0.04), mat('#5f6d99'), 0, 0.5 + i * 0.55, 0.41));
    return g;
  };
  P.karaoke = () => {
    const g = new THREE.Group();
    const st = new THREE.MeshStandardMaterial({ color: '#b0654a', emissive: new THREE.Color('#ff5c8a'), emissiveIntensity: 0.35 });
    g.add(mesh(cyl(1.6, 1.8, 0.25, 14), st, 0, 0.12, 0));
    g.add(mesh(cyl(0.05, 0.05, 1.3, 6), mat('#33294a'), 0.7, 0.9, 0.3));
    g.add(mesh(sph(0.14, 8), mat('#c9a227'), 0.7, 1.6, 0.3));
    g.add(mesh(box(0.9, 1.1, 0.7), mat('#33294a'), -1.4, 0.8, 0.2));
    g.add(mesh(box(0.7, 0.5, 0.05), mat('#7ef0d0', { emissive: new THREE.Color('#7ef0d0'), emissiveIntensity: 0.7 }), -1.4, 0.9, 0.56));
    return g;
  };
  P.bag = () => {
    const g = new THREE.Group();
    g.add(mesh(cyl(0.45, 0.28, 1.6, 10), mat('#c05a4a'), 0, 1.9, 0));
    g.add(mesh(cyl(0.06, 0.06, 1.2, 6), mat('#33294a'), 0, 3.2, 0));
    return g;
  };
  P.rubble = (r) => {
    const g = new THREE.Group();
    const rm = mat('#5a4a78');
    for (let i = 0; i < 4; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.3), rm);
      rock.position.set((Math.random() - 0.5) * r, 0.2, (Math.random() - 0.5) * r);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      g.add(rock);
    }
    return g;
  };
  P.puddle = (col, r) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.1 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.02;
    return m;
  };
  P.lamp = (col) => {
    const g = new THREE.Group();
    g.add(mesh(box(0.1, 0.5, 0.1), mat('#33294a'), 0, 1.9, 0));
    g.add(mesh(sph(0.16, 8), new THREE.MeshStandardMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 1.4 }), 0, 1.6, 0));
    return g;
  };
}

makePropSets();

const PALETTES = [
  { f1: '#3b3058', f2: '#453a68', wall: '#2c2444', trim: '#f6ecd9', couch: '#e0705c', rug: '#8a5fc0', rugB: '#f6ecd9' },
  { f1: '#2e4a46', f2: '#375a54', wall: '#25393a', trim: '#f6ecd9', couch: '#7ec4a8', rug: '#5fae8f', rugB: '#f6ecd9' },
  { f1: '#3d3a52', f2: '#48445f', wall: '#2d2a40', trim: '#f6ecd9', couch: '#8898c8', rug: '#6f7fae', rugB: '#f6ecd9' },
  { f1: '#332a42', f2: '#3b314e', wall: '#231b30', trim: '#5a4a78', couch: '#5a4a78', rug: '#4a2f6e', rugB: '#a86bd8' }
];

function buildWorld(i) {
  const pal = PALETTES[i];
  const g = new THREE.Group();
  const swayers = [];
  const glows = [];
  const obstacles = [];
  const BX = 21, BZ = 15;
  const addObs = (x, z, hx, hz) => obstacles.push({ x, z, hx, hz });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BX * 2 + 2, BZ * 2 + 2), new THREE.MeshStandardMaterial({ map: tileTex(pal.f1, pal.f2), roughness: 0.95 }));
  floor.material.map.repeat.set((BX * 2 + 2) / 4, (BZ * 2 + 2) / 4);
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);

  const wallM = mat(pal.wall), trimM = mat(pal.trim);
  const wallGeoX = box(BX * 2 + 1.2, 2.8, 0.7);
  const wallGeoZ = box(0.7, 2.8, BZ * 2 + 1.2);
  g.add(mesh(wallGeoX, wallM, 0, 1.4, -BZ - 0.35));
  g.add(mesh(wallGeoX, wallM, 0, 1.4, BZ + 0.35));
  g.add(mesh(wallGeoZ, wallM, -BX - 0.35, 1.4, 0));
  g.add(mesh(wallGeoZ, wallM, BX + 0.35, 1.4, 0));
  g.add(mesh(box(BX * 2 + 1.2, 0.28, 0.8), trimM, 0, 1.0, -BZ - 0.35));
  g.add(mesh(box(BX * 2 + 1.2, 0.28, 0.8), trimM, 0, 1.0, BZ + 0.35));
  g.add(mesh(box(0.8, 0.28, BZ * 2 + 1.2), trimM, -BX - 0.35, 1.0, 0));
  g.add(mesh(box(0.8, 0.28, BZ * 2 + 1.2), trimM, BX + 0.35, 1.0, 0));

  const spawn = new THREE.Vector3(0, 0, -BZ + 2.2);
  const exit = new THREE.Vector3(BX - 1.6, 0, 6);

  const spawnDoor = P.door('ARRIVALS', '#7ef0d0');
  spawnDoor.position.set(0, 0, -BZ + 0.2);
  g.add(spawnDoor); glows.push(spawnDoor.userData.glow);
  const exitDoor = P.door('EXPRESS LANE', '#ffcf5c');
  exitDoor.position.set(BX - 0.2, 0, 6);
  exitDoor.rotation.y = -Math.PI / 2;
  g.add(exitDoor); glows.push(exitDoor.userData.glow);

  const vending = P.vending(i === 3 ? '#a86bd8' : '#7ef0d0');
  const cooler = P.cooler();
  const karaoke = P.karaoke();
  let vendingPos = new THREE.Vector3(-BX + 2, 0, -BZ + 3.5);

  if (i === 0) {
    const s1 = P.sign('THE GREAT WAITING ROOM™', 7);
    s1.position.set(0, 3.4, -BZ + 0.75);
    g.add(s1);
    const desk = P.desk(5, 1.4, '#8a5fc0');
    desk.position.set(-4, 0, 6);
    g.add(desk); addObs(-4, 6, 2.7, 0.9);
    const bell = mesh(sph(0.18, 8), mat('#c9a227'), -5.5, 1.15, 6);
    g.add(bell);
    const tp = P.ticketPillar();
    tp.position.set(5.5, 0, -BZ + 4);
    g.add(tp); addObs(5.5, -BZ + 4, 0.6, 0.6);
    const c1 = P.couch(pal.couch); c1.position.set(-9, 0, -4); c1.rotation.y = Math.PI / 2; g.add(c1); addObs(-9, -4, 0.9, 2.0);
    const c2 = P.couch(pal.couch); c2.position.set(-9, 0, 1.5); c2.rotation.y = Math.PI / 2; g.add(c2); addObs(-9, 1.5, 0.9, 2.0);
    const c3 = P.couch(pal.couch); c3.position.set(9, 0, -5); c3.rotation.y = -Math.PI / 2; g.add(c3); addObs(9, -5, 0.9, 2.0);
    for (let k = 0; k < 5; k++) { const st = P.stanchion(); st.position.set(-2 + k * 1.6, 0, -3.5); g.add(st); }
    const plantA = P.plant(1); plantA.position.set(-BX + 2.2, 0, BZ - 2.5); g.add(plantA); swayers.push(plantA);
    const plantB = P.plant(1.2); plantB.position.set(BX - 2.2, 0, -BZ + 2.5); g.add(plantB); swayers.push(plantB);
    vending.position.copy(vendingPos); g.add(vending); addObs(vendingPos.x, vendingPos.z, 0.8, 0.5);
    cooler.position.set(-BX + 2.2, 0, 10); g.add(cooler); addObs(-BX + 2.2, 10, 0.4, 0.4);
    const lamp1 = P.lamp('#ffcf5c'); lamp1.position.set(-BX + 0.9, 0, 0); lamp1.rotation.y = Math.PI / 2; g.add(lamp1);
    const lamp2 = P.lamp('#ffcf5c'); lamp2.position.set(BX - 0.9, 0, -4); lamp2.rotation.y = -Math.PI / 2; g.add(lamp2);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.6), new THREE.MeshStandardMaterial({ map: rugTex(pal.rug, pal.rugB), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-4, 0.02, 2);
    g.add(rug);
  }
  if (i === 1) {
    const s1 = P.sign('WELLNESS LOUNGE', 6.5);
    s1.position.set(0, 3.4, -BZ + 0.75);
    g.add(s1);
    for (let k = 0; k < 3; k++) {
      const mt = mesh(box(1.2, 0.08, 3.2), mat(['#ff8a5c', '#7ef0d0', '#ffcf5c'][k]), -6 + k * 4.4, 0.05, -7);
      g.add(mt);
    }
    const bag1 = P.bag(); bag1.position.set(-12, 0, 2); g.add(bag1); swayers.push(bag1); addObs(-12, 2, 0.5, 0.5);
    const bar = mesh(cyl(0.06, 0.06, 3.4, 6), mat('#33294a'), -12, 3.4, 2);
    bar.rotation.z = Math.PI / 2; g.add(bar);
    const c1 = P.couch(pal.couch); c1.position.set(9, 0, 3); c1.rotation.y = -Math.PI / 2; g.add(c1); addObs(9, 3, 0.9, 2.0);
    const c2 = P.couch(pal.couch); c2.position.set(9, 0, 8); c2.rotation.y = -Math.PI / 2; g.add(c2); addObs(9, 8, 0.9, 2.0);
    const juice = P.desk(4, 1.2, '#5fae8f'); juice.position.set(2, 0, 9.5); g.add(juice); addObs(2, 9.5, 2.2, 0.8);
    const plantA = P.plant(1.3); plantA.position.set(-BX + 2.4, 0, BZ - 2.6); g.add(plantA); swayers.push(plantA);
    const plantB = P.plant(1); plantB.position.set(BX - 2.4, 0, BZ - 2.6); g.add(plantB); swayers.push(plantB);
    const plantC = P.plant(0.9); plantC.position.set(14, 0, -BZ + 3); g.add(plantC); swayers.push(plantC);
    vending.position.copy(vendingPos); g.add(vending); addObs(vendingPos.x, vendingPos.z, 0.8, 0.5);
    cooler.position.set(-3.5, 0, 4); g.add(cooler); addObs(-3.5, 4, 0.4, 0.4);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshStandardMaterial({ map: rugTex(pal.rug, pal.rugB), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-2, 0.02, -1);
    g.add(rug);
    const lamp1 = P.lamp('#7ef0d0'); lamp1.position.set(-BX + 0.9, 0, -4); lamp1.rotation.y = Math.PI / 2; g.add(lamp1);
    const lamp2 = P.lamp('#7ef0d0'); lamp2.position.set(BX - 0.9, 0, 0); lamp2.rotation.y = -Math.PI / 2; g.add(lamp2);
  }
  if (i === 2) {
    const s1 = P.sign('DEPT. OF DMV SERVICES', 7.5);
    s1.position.set(0, 3.4, -BZ + 0.75);
    g.add(s1);
    for (let r = 0; r < 2; r++) {
      for (let k = 0; k < 3; k++) {
        const d = P.desk(2.6, 1.0, '#6f7fae');
        d.position.set(-11 + k * 7, 0, -2 + r * 5.5);
        g.add(d); addObs(-11 + k * 7, -2 + r * 5.5, 1.4, 0.7);
      }
    }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.1), new THREE.MeshBasicMaterial({ map: textTex('NOW: #0002', { w: 384, h: 128, size: 44, bg: '#33294a', color: '#ff5c4d', frame: '#f6ecd9' }) }));
    board.position.set(6, 3.2, -BZ + 0.75);
    g.add(board);
    karaoke.position.set(-13, 0, -BZ + 5.5);
    g.add(karaoke); addObs(-13, -BZ + 5.5, 1.8, 1.8);
    for (let k = 0; k < 4; k++) { const st = P.stanchion(); st.position.set(2 + k * 1.7, 0, 2.5); g.add(st); }
    for (let k = 0; k < 4; k++) { const st = P.stanchion(); st.position.set(2 + k * 1.7, 0, 4.5); g.add(st); }
    const cab1 = P.cabinet(); cab1.position.set(BX - 2, 0, -BZ + 3); cab1.rotation.y = -Math.PI / 2; g.add(cab1); addObs(BX - 2, -BZ + 3, 0.5, 0.7);
    const cab2 = P.cabinet(); cab2.position.set(BX - 2, 0, -BZ + 4.6); cab2.rotation.y = -Math.PI / 2; g.add(cab2); addObs(BX - 2, -BZ + 4.6, 0.5, 0.7);
    const plantA = P.plant(1.1); plantA.position.set(-BX + 2.3, 0, BZ - 2.5); g.add(plantA); swayers.push(plantA);
    vending.position.set(-BX + 2, 0, 11); vendingPos.set(-BX + 2, 0, 11);
    g.add(vending); addObs(-BX + 2, 11, 0.8, 0.5);
    cooler.position.set(-6.5, 0, 9); g.add(cooler); addObs(-6.5, 9, 0.4, 0.4);
    const lamp1 = P.lamp('#8898c8'); lamp1.position.set(-BX + 0.9, 0, 0); lamp1.rotation.y = Math.PI / 2; g.add(lamp1);
    const lamp2 = P.lamp('#ff5c4d'); lamp2.position.set(BX - 0.9, 0, 8); lamp2.rotation.y = -Math.PI / 2; g.add(lamp2);
  }
  if (i === 3) {
    const s1 = P.sign('EAST WING — NO', 6.5);
    s1.position.set(0, 3.4, -BZ + 0.75);
    g.add(s1);
    const nest = P.puddle('#4a2f6e', 5);
    nest.position.set(0, 0.02, -6);
    g.add(nest);
    const nest2 = P.puddle('#5f3a99', 3);
    nest2.position.set(2, 0.025, -4);
    g.add(nest2);
    for (let k = 0; k < 6; k++) {
      const rb = P.rubble(1.6);
      rb.position.set(-16 + (k % 3) * 15, 0, -10 + Math.floor(k / 3) * 18 + (k * 2.7) % 5);
      g.add(rb);
    }
    const c1 = P.couch('#5a4a78'); c1.position.set(-9, 0, 4); c1.rotation.y = Math.PI / 2; g.add(c1); addObs(-9, 4, 0.9, 2.0);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(44, 2), new THREE.MeshBasicMaterial({ map: hazardTex() }));
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 0.03, -11.4);
    g.add(stripe);
    const plantA = P.plant(1.15);
    plantA.position.set(BX - 2.4, 0, BZ - 2.6);
    g.add(plantA); swayers.push(plantA);
    vending.position.copy(vendingPos); g.add(vending); addObs(vendingPos.x, vendingPos.z, 0.8, 0.5);
    const dennis = P.plant(1.5);
    dennis.position.set(-BX + 2.6, 0, BZ - 3);
    g.add(dennis); swayers.push(dennis);
    dennis.userData.isDennis = true;
    const lamp1 = P.lamp('#a86bd8'); lamp1.position.set(-BX + 0.9, 0, -2); lamp1.rotation.y = Math.PI / 2; g.add(lamp1);
    const lamp2 = P.lamp('#a86bd8'); lamp2.position.set(BX - 0.9, 0, 10); lamp2.rotation.y = -Math.PI / 2; g.add(lamp2);
  }

  const world = {
    group: g, index: i, obstacles, spawn, exit,
    vendingPos, karaokePos: karaoke.position.clone(),
    bounds: { x: BX - 1.2, z: BZ - 1.2 },
    dennis: i === 3,
    update(dt, t) {
      swayers.forEach((s, k) => {
        s.rotation.z = Math.sin(t * 1.3 + k * 2) * 0.05;
        if (s.userData.isDennis) s.rotation.z = Math.sin(t * 0.7 + k) * 0.02;
      });
      glows.forEach((gl, k) => { gl.emissiveIntensity = 0.9 + Math.sin(t * 2.4 + k * 1.7) * 0.35; });
    },
    collide(pos, r) {
      for (const o of obstacles) {
        const dx = pos.x - o.x, dz = pos.z - o.z;
        const ex = o.hx + r, ez = o.hz + r;
        if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
          const px = ex - Math.abs(dx), pz = ez - Math.abs(dz);
          if (px < pz) pos.x = o.x + Math.sign(dx || 1) * ex;
          else pos.z = o.z + Math.sign(dz || 1) * ez;
        }
      }
      const bx = this.bounds.x - r * 0.4, bz = this.bounds.z - r * 0.4;
      pos.x = Math.max(-bx, Math.min(bx, pos.x));
      pos.z = Math.max(-bz, Math.min(bz, pos.z));
    }
  };
  return world;
}

function hazardTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#33294a'; x.fillRect(0, 0, 128, 64);
  x.fillStyle = '#ffcf5c';
  for (let i = -2; i < 6; i++) {
    x.beginPath();
    x.moveTo(i * 32, 64); x.lineTo(i * 32 + 16, 64); x.lineTo(i * 32 + 48, 0); x.lineTo(i * 32 + 32, 0);
    x.closePath(); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(6, 1);
  return t;
}

export function buildWorlds(scene) {
  const list = [0, 1, 2, 3].map(i => {
    const w = buildWorld(i);
    w.group.visible = false;
    scene.add(w.group);
    return w;
  });
  return {
    list,
    get(i) { return list[i]; },
    show(i) { list.forEach((w, k) => w.group.visible = k === i); }
  };
}
