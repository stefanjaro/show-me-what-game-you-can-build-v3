import * as THREE from 'three';
import { rnd, TAU } from './util.js';

const WT = 0.24;
const FH = 3;

export const P = {
  wall: 0xc4b294, floorG: 0x6e4f36, floorG2: 0x5f4a63, floor2: 0x7c5c40,
  ceil: 0x504463, ceil2: 0x463c57, wood: 0x4a3527, wood2: 0x5a4632,
};

export function buildWorld(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const walls = [];
  const lamps = [];

  const boxMat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

  const addBox = (x1, y1, x2, y2, z1, z2, mat, collideFloor = null) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1), Math.abs(y2 - y1), Math.abs(z2 - z1)), mat);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    g.add(m);
    if (collideFloor !== null) walls.push({ minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2), floor: collideFloor, mesh: m });
    return m;
  };

  // wall along axis from (x1,z1)->(x2,z2) on floor f, skipping door gaps (gaps = sorted along-axis intervals)
  const wallGaps = (x1, z1, x2, z2, f, gaps = [], mat, opts = {}) => {
    mat = mat || boxMat(P.wall);
    const horiz = Math.abs(z2 - z1) < 0.01;
    const a0 = Math.min(horiz ? x1 : z1, horiz ? x2 : z2);
    const a1 = Math.max(horiz ? x1 : z1, horiz ? x2 : z2);
    const cuts = [];
    gaps.forEach(([s, e]) => cuts.push(s, e));
    cuts.sort((a, b) => a - b);
    const pieces = [];
    let cur = a0;
    for (let i = 0; i < cuts.length; i += 2) { pieces.push([cur, cuts[i]]); cur = cuts[i + 1]; }
    pieces.push([cur, a1]);
    const y1 = f * FH, y2 = y1 + FH;
    if (!horiz) {
      for (const [s, e] of pieces) {
        if (e - s < 0.05) continue;
        addBox(x1 - WT / 2, y1, x1 + WT / 2, y2, s, e, mat, opts.nocollide ? null : f);
      }
    } else {
      for (const [s, e] of pieces) {
        if (e - s < 0.05) continue;
        addBox(s, y1, e, y2, z1 - WT / 2, z1 + WT / 2, mat, opts.nocollide ? null : f);
      }
    }
    // door headers (visual only)
    if (opts.headers !== false) {
      for (const [s, e] of gaps) {
        const hm = horiz ? addBox(s, y1 + 2.25, e, y2, z1 - WT / 2, z1 + WT / 2, mat, null)
          : addBox(x1 - WT / 2, y1 + 2.25, x1 + WT / 2, y2, s, e, mat, null);
        walls.push({ minX: Math.min(x1, x2) - WT, maxX: Math.max(x1, x2) + WT, minZ: Math.min(z1, z2) - WT, maxZ: Math.max(z1, z2) + WT, floor: f, mesh: hm, noLos: true });
      }
    }
  };

  // ---------- slabs / floors ----------
  const caps = [];
  addBox(-8.5, -0.35, 8.5, 0, -6.5, 6.5, boxMat(0x231d33));                    // base
  addBox(-8, 0, 8, 0.05, -6, 0, boxMat(P.floorG), null);                        // f1 wood
  addBox(-8, 0, 8, 0.05, 0, 6, boxMat(P.floorG2), null);                        // f1 tile-ish
  caps.push({ m: addBox(-8, 2.95, 5, 3.0, -1.5, 6, boxMat(P.floor2), null), y: 3 });   // f2 (void hole x[5,8]z[-1.5,0])
  caps.push({ m: addBox(5, 2.95, 8, 3.0, 0, 6, boxMat(P.floor2), null), y: 3 });
  caps.push({ m: addBox(-8, 2.95, 8, 3.0, -6, -1.5, boxMat(P.floor2), null), y: 3 });
  caps.push({ m: addBox(-8, 2.9, 5, 2.95, -1.5, 6, boxMat(P.ceil), null), y: 3 });     // f1 ceiling pieces (no ceiling over void)
  caps.push({ m: addBox(5, 2.9, 8, 2.95, 0, 6, boxMat(P.ceil), null), y: 3 });
  caps.push({ m: addBox(-8, 2.9, 8, 2.95, -6, -1.5, boxMat(P.ceil), null), y: 3 });
  caps.push({ m: addBox(-8, 5.9, 8, 5.95, -6, 6, boxMat(P.ceil2), null), y: 6 });      // f2 ceiling

  // ---------- ground walls ----------
  wallGaps(-8, -6, 8, -6, 0);
  wallGaps(-8, 6, 1, 6, 0, [], boxMat(0xbfa887));
  wallGaps(2.5, 6, 8, 6, 0, [], boxMat(0xbfa887));
  wallGaps(1, 6, 2.5, 6, 0, [[1, 2.5]], boxMat(0xbfa887), { headers: false }); // (zero-length, just for door frame visuals)
  walls.push({ minX: 1, maxX: 2.5, minZ: 5.8, maxZ: 6.2, floor: 0, mesh: addBox(1, 2.25, 2.5, 3, 6 - WT / 2, 6 + WT / 2, boxMat(0xbfa887), null), noLos: true });
  walls.push({ minX: 1, maxX: 2.5, minZ: 5.8, maxZ: 6.2, floor: 0, mesh: addBox(1.02, 0.02, 2.48, 2.25, 6 - 0.05, 6 + 0.05, boxMat(0x2e2340), null), noLos: true });
  walls.push({ minX: 1, maxX: 2.5, minZ: 5.8, maxZ: 6.2, floor: 0, mesh: addBox(1.05, 0.02, 1.35, 2.2, 5.62, 5.78, boxMat(0xffcf5c), null), noLos: true });
  wallGaps(-8, -6, -8, 6, 0);
  wallGaps(8, -6, 8, 0, 0);
  wallGaps(8, 0, 8, 6, 0, [], boxMat(0x9fd8cf, { transparent: true, opacity: 0.22 })); // conservatory glass
  wallGaps(-1, -6, -1, 0, 0, [[-3.5, -2.5]]);
  wallGaps(-1, 0, -1, 6, 0, [[2.5, 3.5]]);
  wallGaps(-8, 0, -1, 0, 0, [[-4.5, -3.5]]);
  wallGaps(-1, 0, 4, 0, 0, [[1, 2]]);
  wallGaps(4, -6, 4, 0, 0, [[-4.5, -3.5]]);
  wallGaps(4, 0, 8, 0, 0, [[5.5, 6.5]]);
  wallGaps(4, 0, 4, 6, 0, [[2, 3]]);

  // ---------- upper walls ----------
  wallGaps(-8, 6, 8, 6, 1);
  wallGaps(-8, -6, 8, -6, 1);
  wallGaps(-8, -6, -8, 6, 1);
  wallGaps(8, -6, 8, 6, 1);
  wallGaps(-1, -6, -1, 0, 1);
  wallGaps(-1, 0, -1, 6, 1, [[2.5, 3.5]]);
  wallGaps(-8, 0, -1, 0, 1, [[-4.5, -3.5]]);
  wallGaps(-1, 0, 4, 0, 1, [[1.5, 2.5]]);
  wallGaps(4, -6, 4, -1.5, 1);
  wallGaps(4, -1.5, 5, -1.5, 1);

  // void railing
  const rail = boxMat(P.wood);
  addBox(4.94, 3, 5.06, 3.92, -1.5, 0.05, rail);
  addBox(5, 3.8, 8, 3.92, -0.06, 0.06, rail);
  addBox(5.05, 3.4, 5.15, 3.9, 0.0, 0.08, rail);

  // ---------- stairs ----------
  for (let i = 0; i < 14; i++) {
    addBox(5.35, i * 0.213, 7.65, i * 0.213 + 0.22, -5.7 + i * 0.36, -5.34 + i * 0.36, boxMat(P.wood2));
  }
  addBox(5.35, 2.88, 7.65, 3.0, -0.6, 0.05, boxMat(P.wood2));
  addBox(7.72, 0.6, 7.82, 3.35, -5.7, -0.4, rail);
  addBox(5.2, 0.6, 5.3, 3.35, -5.7, -0.4, rail);

  // ---------- rooms ----------
  const rooms = [
    { id: 'kitchen', floor: 0, x1: -8, x2: -1, z1: 0, z2: 6 },
    { id: 'living', floor: 0, x1: -8, x2: -1, z1: -6, z2: 0 },
    { id: 'hall', floor: 0, x1: -1, x2: 4, z1: 0, z2: 6 },
    { id: 'study', floor: 0, x1: -1, x2: 4, z1: -6, z2: 0 },
    { id: 'stairs', floor: 0, x1: 4, x2: 8, z1: -6, z2: 0 },
    { id: 'conservatory', floor: 0, x1: 4, x2: 8, z1: 0, z2: 6 },
    { id: 'master', floor: 1, x1: -8, x2: -1, z1: -6, z2: 0 },
    { id: 'kids', floor: 1, x1: -8, x2: -1, z1: 0, z2: 6 },
    { id: 'bath', floor: 1, x1: -1, x2: 4, z1: -6, z2: 0 },
    { id: 'landing', floor: 1, x1: -1, x2: 8, z1: 0, z2: 6 },
    { id: 'spare', floor: 1, x1: 4, x2: 8, z1: -6, z2: -1.5 },
    { id: 'void', floor: 1, x1: 5, x2: 8, z1: -1.5, z2: 0 },
  ];
  const roomAt = (x, z, y) => {
    const f = y >= 3 ? 1 : 0;
    for (const r of rooms) {
      if (r.floor !== f) continue;
      if (x >= r.x1 - 0.4 && x <= r.x2 + 0.4 && z >= r.z1 - 0.4 && z <= r.z2 + 0.4) return r.id;
    }
    return f === 0 ? 'front garden' : 'roof';
  };

  // ---------- lamps ----------
  const lamp = (x, y, z, floor, room) => {
    const grp = new THREE.Group();
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.46, 8),
      new THREE.MeshLambertMaterial({ color: 0xffe9b0, emissive: 0xffce6b, emissiveIntensity: 1.1 }));
    shade.rotation.x = Math.PI;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
    bulb.position.y = -0.24;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 4), boxMat(0x22202e));
    cord.position.y = 0.36;
    grp.add(cord, shade, bulb);
    grp.position.set(x, y, z);
    g.add(grp);
    lamps.push({ x, y, z, floor, room, mesh: grp, shade, bulb, on: true, light: null, killT: 0, flick: 0, baseY: y });
  };
  lamp(-4.5, 2.55, -3, 0, 'living');
  lamp(-4.5, 2.55, 3, 0, 'kitchen');
  lamp(1.5, 2.55, 3, 0, 'hall');
  lamp(1.5, 2.55, -3, 0, 'study');
  lamp(6, 2.55, -3, 0, 'stairs');
  lamp(6, 2.3, 3, 0, 'conservatory');
  lamp(-4.5, 5.55, -3, 1, 'master');
  lamp(-4.5, 5.55, 3, 1, 'kids');
  lamp(1.5, 5.55, -3, 1, 'bath');
  lamp(3.4, 5.55, 3, 1, 'landing');
  lamp(6.4, 5.55, -3.5, 1, 'spare');
  {
    const grp = new THREE.Group();
    const shade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.22),
      new THREE.MeshLambertMaterial({ color: 0xffe9b0, emissive: 0xffce6b, emissiveIntensity: 1.1 }));
    grp.add(shade);
    grp.position.set(0.55, 2.3, 5.7);
    g.add(grp);
    lamps.push({ x: 0.55, y: 2.3, z: 5.7, floor: 0, room: 'front garden', mesh: grp, shade, bulb: shade, on: true, light: null, killT: 0, flick: 0, baseY: 2.3 });
  }

  // ---------- furniture ----------
  const prop = (x, y, z, w, h, d, color, rot = 0, opts = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat(color, opts));
    m.position.set(x, y + h / 2, z);
    m.rotation.y = rot;
    g.add(m);
    return m;
  };
  const cyl = (x, y, z, r, h, color) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), boxMat(color));
    m.position.set(x, y + h / 2, z);
    g.add(m);
    return m;
  };

  // living
  prop(-6.9, 0, -3, 1.3, 0.7, 3.4, 0x8e4a5e);
  prop(-6.75, 0.7, -3, 0.9, 0.5, 3.2, 0xa75a70);
  prop(-4.5, 0, -5.55, 2.6, 1.1, 0.5, 0x37304a);
  prop(-4.5, 1.1, -5.5, 1.4, 0.55, 0.3, 0xff7b3d, 0, { emissive: 0xd94f1f, emissiveIntensity: 0.7 });
  prop(-2.4, 0, -3, 1.1, 0.42, 1.9, 0x5a4632);
  prop(-3.6, 0, -1.5, 0.5, 0.85, 0.5, 0x6e3f52);
  prop(-1.6, 0, -5.5, 0.8, 1.5, 0.8, 0x37304a);
  // kitchen
  prop(-7.5, 0, 3.4, 0.9, 1.9, 1.4, 0x67a9b5);
  prop(-2.1, 0, 5.3, 1.4, 0.95, 0.8, 0x4d4436);
  prop(-4.5, 0, 3, 1.7, 0.14, 1.1, 0x6b5233, 0.5);
  prop(-4.5, 0.14, 3, 0.16, 0.85, 0.16, P.wood2);
  prop(-3.5, 0, 2.2, 0.5, 0.95, 0.5, 0x7a5c3e);
  prop(-5.5, 0, 3.8, 0.5, 0.95, 0.5, 0x7a5c3e);
  prop(-7.3, 0, 0.9, 1.2, 0.9, 0.7, 0x4d4436);
  prop(-7.3, 0.9, 0.9, 0.7, 0.08, 0.5, 0xb8b2a4);
  // hall
  prop(0.1, 0, 5.5, 2.2, 1.05, 0.5, P.wood);
  prop(2.6, 0, 5.72, 1.5, 2.4, 0.14, 0x8fb7d9, 0.06, { emissive: 0x27405e, emissiveIntensity: 0.5 });
  prop(3.5, 0, 1.1, 0.5, 1.75, 0.5, 0x6e3f52);
  prop(3.5, 1.75, 1.1, 0.7, 0.1, 0.7, 0x37304a);
  // study
  prop(0.6, 0, -5.35, 2.0, 0.85, 0.9, P.wood);
  prop(0.6, 0.85, -5.35, 1.6, 0.08, 0.7, 0xd8ccb0);
  prop(3.1, 0, -5.3, 0.5, 2.5, 2.4, P.wood2);
  for (let i = 0; i < 6; i++) prop(2.83, 0.2 + (i % 3) * 0.78, -4.4 - Math.floor(i / 3) * 1.1, 0.24, 0.55, 0.38, [0x8f3a3a, 0x3a5f8f, 0x4a7d3f, 0x7d5f3f, 0x584a7d, 0x7d4a58][i]);
  prop(1.6, 0.9, -5.3, 0.36, 0.4, 0.36, 0x2e7d6b);
  prop(2.15, 0.9, -5.15, 0.26, 0.5, 0.26, 0xffcf5c);
  prop(0.2, 0, -4.2, 0.5, 0.9, 0.5, 0x6e3f52);
  // stairs
  prop(4.35, 0, -5.5, 0.45, 1.15, 0.45, 0x4d4436);
  // conservatory
  for (const [px, pz] of [[4.85, 0.85], [7.55, 0.8], [4.85, 5.5], [7.5, 5.4], [6.1, 4.5]]) {
    cyl(px, 0, pz, 0.38, 0.75, 0x6b4a3a);
    cyl(px, 0.65, pz, 0.55, 0.95, 0x4a8f5c);
  }
  prop(6.3, 0, 2.3, 1.6, 0.72, 1.0, 0xf0e6d2, 0.2);
  // master
  prop(-6.2, 3, -2.6, 3.0, 0.65, 2.4, 0x4d3b63);
  prop(-6.2, 3.65, -2.6, 2.6, 0.25, 1.8, 0x8a6f9e);
  prop(-7.4, 3, -4.4, 1.4, 0.55, 0.5, 0x7a5c8f);
  prop(-1.75, 3, -5.1, 1.1, 2.2, 1.3, P.wood);
  prop(-4, 3, -5.5, 1.4, 0.75, 0.5, P.wood2);
  // kids
  prop(-6.3, 3, 4.7, 2.4, 0.6, 1.6, 0x3f6bb0);
  prop(-6.3, 3.6, 4.7, 1.8, 0.3, 1.2, 0x5f8bd0);
  prop(-2.15, 3, 1.3, 1.5, 1.3, 0.8, 0x7a5c3e);
  prop(-4.8, 3, 2.4, 1.3, 0.08, 1.3, 0x4a8f5c);
  prop(-7.4, 3, 1.2, 0.6, 1.7, 0.6, 0x4d3b63);
  // bath
  prop(0.8, 3, -5, 2.2, 0.7, 1.0, 0xdfe9e6);
  prop(3.35, 3, -5.2, 0.5, 0.8, 0.6, 0xdfe9e6);
  prop(1.8, 3, -0.85, 1.2, 0.85, 0.5, 0x9fb7c9);
  prop(0.2, 3, -1.2, 0.8, 1.6, 0.45, 0x4a5c6e);
  // landing
  prop(6.9, 3, 5.5, 1.3, 1.9, 0.6, 0x6e5b8f);
  prop(-0.72, 3.2, 4.6, 0.12, 1.5, 1.1, 0x37304a, 0.05);
  // spare
  prop(6.3, 3, -4.9, 1.8, 1.1, 1.2, 0x8a6a4a);
  prop(5.4, 3, -2.5, 1.1, 0.9, 0.6, 0xb0764f);
  prop(5.4, 3.9, -2.8, 0.3, 0.45, 0.5, 0xb0764f);
  prop(7, 3, -2.8, 1.3, 1.9, 1.0, 0x8f8fa2, 0, { transparent: true, opacity: 0.5 }); // draped sheet

  // ---------- nav ----------
  const N = {};
  const nodes = [];
  const edges = [];
  const node = (id, x, y, z, room) => { N[id] = { id, x, y, z, floor: y >= 3 ? 1 : 0, room }; nodes.push(N[id]); };
  const link = (a, b) => edges.push([a, b]);

  node('kitchen', -4.4, 0, 3.1, 'kitchen');
  node('kitchen2', -6.9, 0, 1.7, 'kitchen');
  node('living', -4.6, 0, -2.9, 'living');
  node('living2', -2.5, 0, -1.6, 'living');
  node('hall', 1.4, 0, 3, 'hall');
  node('hallDoor', 1.75, 0, 5.1, 'hall');
  node('study', 1.5, 0, -2.5, 'study');
  node('study2', 2.7, 0, -1, 'study');
  node('stairsR', 4.75, 0, -2.9, 'stairs');
  node('stairBot', 6.5, 0, -4.5, 'stairs');
  node('conserv', 6.2, 0, 2.8, 'conservatory');
  node('conserv2', 6.4, 0, 5, 'conservatory');
  node('dLS', -1, 0, -3, 'living');
  node('dKH', -1, 0, 3, 'kitchen');
  node('dLK', -4, 0, 0, 'living');
  node('dHS', 1.5, 0, 0, 'hall');
  node('dStSt', 4, 0, -4, 'stairs');
  node('dStC', 6, 0, 0, 'stairs');
  node('dHC', 4, 0, 2.5, 'hall');
  node('garden', 1.75, 0, 8.6, 'front garden');
  node('stairTop', 6.5, 3, -0.25, 'void');
  node('voidN', 6.5, 3, -1.15, 'void');
  node('spare', 6.2, 3, -3.3, 'spare');
  node('landing', 3.2, 3, 3, 'landing');
  node('landing2', 6.2, 3, 2.4, 'landing');
  node('bath', 1.6, 3, -2.6, 'bath');
  node('kids', -4.4, 3, 3.2, 'kids');
  node('kids2', -3.1, 3, 1.4, 'kids');
  node('master', -4.8, 3, -2.4, 'master');
  node('master2', -2.6, 3, -4, 'master');
  node('dMK', -4, 3, 0, 'kids');
  node('dKL', -1, 3, 3, 'kids');
  node('dBL', 2, 3, 0, 'bath');

  link('kitchen', 'kitchen2'); link('kitchen', 'dKH'); link('kitchen', 'dLK'); link('kitchen2', 'dLK');
  link('living', 'living2'); link('living', 'dLK'); link('living', 'dLS'); link('living2', 'dLS');
  link('hall', 'hallDoor'); link('hall', 'dKH'); link('hall', 'dHS'); link('hall', 'dHC');
  link('study', 'study2'); link('study', 'dLS'); link('study', 'dHS'); link('study', 'dStSt');
  link('stairsR', 'stairBot'); link('stairsR', 'dStSt'); link('stairsR', 'dStC');
  link('conserv', 'conserv2'); link('conserv', 'dStC'); link('conserv', 'dHC');
  link('stairBot', 'stairTop'); link('stairTop', 'voidN');
  link('voidN', 'spare'); link('voidN', 'landing');
  link('landing', 'landing2'); link('landing', 'dKL'); link('landing', 'dBL');
  link('bath', 'dBL'); link('kids', 'kids2'); link('kids', 'dKL'); link('kids', 'dMK');
  link('master', 'master2'); link('master', 'dMK');
  link('hallDoor', 'garden');

  const adj = {};
  nodes.forEach(n => adj[n.id] = []);
  edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });

  const nodeById = id => N[id];
  const nearestNode = (x, y, z) => {
    let best = null, bd = 1e9;
    for (const n of nodes) {
      const d = (n.x - x) ** 2 + (n.y - y) ** 2 * 3 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  };
  function path(fromId, toId) {
    if (!N[fromId] || !N[toId]) return null;
    if (fromId === toId) return [N[toId]];
    const prev = { [fromId]: null };
    const q = [fromId];
    while (q.length) {
      const cur = q.shift();
      for (const nb of adj[cur]) {
        if (!(nb in prev)) {
          prev[nb] = cur;
          if (nb === toId) {
            const out = [N[toId]];
            let c = toId;
            while (prev[c]) { out.unshift(N[prev[c]]); c = prev[c]; }
            return out;
          }
          q.push(nb);
        }
      }
    }
    return null;
  }

  // ---------- throwables ----------
  const throws = [];
  const DEF = [
    ['vase', 1.7, 0.05, 5.45, 0x4aa3c7, 0.16, true],
    ['vase', 2.35, 1.1, 5.5, 0xc74a8f, 0.15, true],
    ['plate', -4.0, 0.2, 2.75, 0xe8e2d0, 0.15, true],
    ['plate', -4.25, 0.2, 3.3, 0xe8e2d0, 0.15, true],
    ['plate', -4.9, 0.2, 3.0, 0xd8d2c0, 0.15, true],
    ['apple', -7.3, 1.0, 0.9, 0xd03535, 0.11, false],
    ['trophy', 2.15, 0.9, -5.15, 0xffcf5c, 0.13, false],
    ['book', 2.85, 1.0, -4.4, 0x8f3a3a, 0.16, false],
    ['book', 2.85, 2.55, -5.7, 0x3a5f8f, 0.16, false],
    ['globe', 1.6, 0.9, -5.3, 0x2e7d6b, 0.2, true],
    ['teddy', -2.15, 1.35, 1.3, 0xb0764f, 0.18, false],
    ['phone', -7.3, 1.0, 1.05, 0x22242e, 0.1, false],
    ['roll', 3.35, 0.85, -5.15, 0xf4f0e6, 0.13, false],
    ['cake', 6.3, 0.75, 2.3, 0xffb6c1, 0.17, false],
    ['umbrella', 4.35, 1.15, -5.5, 0x5566aa, 0.15, false],
    ['vase2', -2.4, 0.45, -3.6, 0x9a6fd0, 0.14, true],
    ['duvet', -6.2, 3.9, -2.6, 0x8a6f9e, 0.2, false],
  ];
  for (const [type, x, y, z, color, r, shatter] of DEF) {
    let mesh;
    const T = type === 'vase2' ? 'vase' : type === 'duvet' ? 'book' : type;
    if (T === 'plate' || T === 'roll') mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.07, 10), boxMat(color));
    else if (T === 'apple' || T === 'globe') mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), boxMat(color));
    else if (T === 'teddy') {
      mesh = new THREE.Group();
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), boxMat(color)));
      const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), boxMat(color));
      const e2 = e1.clone();
      e1.position.set(-0.11, 0.14, 0.05); e2.position.set(0.11, 0.14, 0.05);
      const sn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), boxMat(0x5a3a22));
      sn.position.set(0, 0.03, 0.15);
      mesh.add(e1, e2, sn);
    }
    else if (T === 'umbrella') mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.85, 6), boxMat(color));
    else if (T === 'vase') mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.9, r * 2.4, 8), boxMat(color));
    else if (T === 'trophy') {
      mesh = new THREE.Group();
      mesh.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 0.24, 6), boxMat(color)));
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), boxMat(color));
      cup.position.y = 0.18;
      mesh.add(cup);
    }
    else mesh = new THREE.Mesh(new THREE.BoxGeometry(r * 1.8, T === 'book' ? r * 0.6 : r * 1.4, r * 1.3), boxMat(color));
    mesh.position.set(x, y + r, z);
    g.add(mesh);
    throws.push({
      type, mesh, pos: mesh.position, vel: new THREE.Vector3(), r, held: false, flying: false,
      home: new THREE.Vector3(x, y + r, z), shatter: shatter && T !== 'book', respawnT: 0,
    });
  }

  // ---------- outdoors ----------
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(80, 70), boxMat(0x1e3018));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.36;
  scene.add(grass);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 7), boxMat(0x3a3448));
  walk.position.set(1.75, -0.3, 10);
  scene.add(walk);
  for (let i = 0; i < 10; i++) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(rnd(1.2, 2.4), rnd(0.7, 1.2), rnd(1, 2)), boxMat(0x27401f));
    const side = i % 2 ? 1 : -1;
    hedge.position.set(side * rnd(9.5, 13.5), rnd(-0.2, 0.4), rnd(-7, 12));
    scene.add(hedge);
  }
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf4efdc, fog: false }));
  moonMesh.position.set(-20, 15, -28);
  scene.add(moonMesh);
  {
    const geo = new THREE.BufferGeometry();
    const pts = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      const a = rnd(TAU), y = rnd(6, 40), rr = rnd(24, 46);
      pts[i * 3] = Math.cos(a) * rr;
      pts[i * 3 + 1] = y;
      pts[i * 3 + 2] = Math.sin(a) * rr;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 0.16, sizeAttenuation: true })));
  }
  // mailbox + sign
  cyl(3.4, -0.3, 11.5, 0.06, 1.1, 0x3a3448);
  prop(3.4, 0.7, 11.5, 0.4, 0.3, 0.25, 0x4aa3c7);
  prop(-1.2, 0.1, 11.2, 2.4, 1.5, 0.12, 0x37304a, -0.12, { emissive: 0x11101f, emissiveIntensity: 0.3 });

  return { group: g, walls, caps, rooms, lamps, nodes, adj, throws, nodeById, nearestNode, path, roomAt, frontDoor: { x: 1.75, z: 6.5 } };
}

export function hasLOS(walls, ax, az, bx, bz, floor) {
  for (const w of walls) {
    if (w.floor !== floor) continue;
    if (segHits(ax, az, bx, bz, w.minX, w.maxX, w.minZ, w.maxZ)) return false;
  }
  return true;
}
function segHits(x1, z1, x2, z2, minX, maxX, minZ, maxZ) {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dz = z2 - z1;
  const p = [-dx, dx, -dz, dz];
  const q = [x1 - minX, maxX - x1, z1 - minZ, maxZ - z1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) { if (q[i] < 0) return false; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 > t0 + 1e-9;
}

export function floorOfY(y) { return y >= 3 ? 1 : 0; }
export function roomIsDark(house, roomId) {
  for (const l of house.lamps) if (l.room === roomId && l.on && l.killT <= 0) return false;
  return true;
}
