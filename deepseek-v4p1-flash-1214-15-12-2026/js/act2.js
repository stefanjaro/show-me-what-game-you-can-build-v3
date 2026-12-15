import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Particles, addSkyDome, addLights, makeNebula, makeStarfield, makeStylizedPlanet, makeGlowSprite } from './fx.js';
import { clamp, lerp, damp, rand, pick, TAU, mulberry32, shuffle, ease, formatClock, screenToYPlane, pointerNdc, glowTexture, softBlobTexture } from './utils.js';

const STEP = 1.32;
const TILE_SIZE = 1.22;
const BASE_H = 0.52;
const PIPE_HALF = 0.665;
const PIPE_R = 0.085;
const PIPE_TOP = 0.17;
const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];
const ELEV = (50 * Math.PI) / 180;
const SIN_E = Math.sin(ELEV);
const COS_E = Math.cos(ELEV);
const CAM_DIST = 20;

const LEVELS = [
  { name: 'THE KITCHEN SINK', sub: 'A small leak. A manageable amount of denial.', rows: 4, cols: 4, minLen: 7, maxLen: 9, decoyProb: 0.46, budget: 70, seed: 0xc0ffee },
  { name: 'THE PACIFIC ACCOUNT', sub: 'Bigger ocean. Bigger pipes. Same rubber duck.', rows: 5, cols: 4, minLen: 9, maxLen: 11, decoyProb: 0.64, budget: 86, seed: 0x51ea5 },
  { name: 'THE GREAT BARRIER GAFFE', sub: 'Every pipe is a suspect. The tide is not waiting.', rows: 5, cols: 5, minLen: 11, maxLen: 14, decoyProb: 0.74, budget: 102, seed: 0xb4d1e },
];

function rotateMask(mask, r) {
  const rr = ((r % 4) + 4) % 4;
  if (rr === 0) return mask;
  let out = 0;
  for (let d = 0; d < 4; d++) if (mask & (1 << d)) out |= 1 << ((d + rr) & 3);
  return out;
}
function dirOf(dr, dc) {
  for (let d = 0; d < 4; d++) if (DR[d] === dr && DC[d] === dc) return d;
  return -1;
}
function maskOf(...dirs) {
  let m = 0;
  for (const d of dirs) m |= 1 << d;
  return m;
}
function computeFlow(rows, cols, maskAt) {
  const wet = new Set();
  const sinkKey = (rows - 1) * cols + (cols - 1);
  const queue = [[0, 0]];
  wet.add(0);
  let reachedSink = rows === 1 && cols === 1;
  while (queue.length) {
    const [r, c] = queue.shift();
    const m = maskAt(r, c) || 0;
    for (let d = 0; d < 4; d++) {
      if (!(m & (1 << d))) continue;
      const nr = r + DR[d];
      const nc = c + DC[d];
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
      const nm = maskAt(nr, nc) || 0;
      if (!(nm & (1 << ((d + 2) & 3)))) continue;
      const nk = nr * cols + nc;
      if (wet.has(nk)) continue;
      wet.add(nk);
      if (nk === sinkKey) reachedSink = true;
      queue.push([nr, nc]);
    }
  }
  return { wet, reachedSink };
}

function findPath(rows, cols, rng, minLen, maxLen) {
  const total = rows * cols;
  const targetKey = (rows - 1) * cols + (cols - 1);
  const visited = new Uint8Array(total);
  const path = [];
  function dfs(r, c) {
    const key = r * cols + c;
    visited[key] = 1;
    path.push({ r, c });
    if (key === targetKey) {
      if (path.length >= minLen) return true;
      visited[key] = 0;
      path.pop();
      return false;
    }
    if (path.length < maxLen) {
      const remaining = maxLen - path.length;
      const dist = rows - 1 - r + (cols - 1 - c);
      if (dist <= remaining) {
        const dirs = [0, 1, 2, 3];
        shuffle(dirs, rng);
        for (const d of dirs) {
          const nr = r + DR[d];
          const nc = c + DC[d];
          if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
          const nk = nr * cols + nc;
          if (visited[nk]) continue;
          const rem = maxLen - (path.length + 1);
          const nd = rows - 1 - nr + (cols - 1 - nc);
          if (nd > rem) continue;
          if (dfs(nr, nc)) return true;
        }
      }
    }
    visited[key] = 0;
    path.pop();
    return false;
  }
  for (let tries = 0; tries < 400; tries++) {
    visited.fill(0);
    path.length = 0;
    if (dfs(0, 0)) {
      if (path.length >= minLen && path.length <= maxLen) return path.map((p) => ({ ...p }));
    }
  }
  return null;
}

function generateLevel(cfg) {
  const rng = mulberry32(cfg.seed);
  for (let attempt = 0; attempt < 800; attempt++) {
    const path = findPath(cfg.rows, cfg.cols, rng, cfg.minLen, cfg.maxLen);
    if (!path) continue;
    const indexOf = new Map();
    path.forEach((p, i) => indexOf.set(p.r * cfg.cols + p.c, i));
    const correct = new Map();
    for (let i = 0; i < path.length; i++) {
      const dirs = [];
      if (i > 0) dirs.push(dirOf(path[i - 1].r - path[i].r, path[i - 1].c - path[i].c));
      if (i < path.length - 1) dirs.push(dirOf(path[i + 1].r - path[i].r, path[i + 1].c - path[i].c));
      correct.set(path[i].r * cfg.cols + path[i].c, maskOf(...dirs));
    }
    const cells = [];
    const shapes = [maskOf(0, 2), maskOf(1, 3), maskOf(0, 1), maskOf(1, 2), maskOf(2, 3), maskOf(3, 0)];
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const key = r * cfg.cols + c;
        const pi = indexOf.get(key);
        const cell = { r, c, key, row: r, col: c };
        if (pi !== undefined) {
          const fixed = pi === 0 ? 'source' : pi === path.length - 1 ? 'sink' : null;
          cell.path = true;
          cell.fixed = fixed;
          cell.correctMask = correct.get(key);
          cell.baseMask = cell.correctMask;
          if (fixed) {
            cell.rot = 0;
            cell.targetRot = 0;
          } else {
            cell.rot = 1 + Math.floor(rng() * 3);
            cell.targetRot = cell.rot;
          }
          cell.hasPipe = true;
          cell.isPath = true;
        } else {
          cell.path = false;
          cell.fixed = null;
          cell.isPath = false;
          if (rng() < cfg.decoyProb) {
            cell.baseMask = shapes[Math.floor(rng() * shapes.length)];
            cell.rot = Math.floor(rng() * 4);
            cell.targetRot = cell.rot;
            cell.hasPipe = true;
            cell.correctMask = cell.baseMask;
          } else {
            cell.baseMask = 0;
            cell.rot = 0;
            cell.targetRot = 0;
            cell.hasPipe = false;
            cell.correctMask = 0;
          }
        }
        cells.push(cell);
      }
    }
    const flow = computeFlow(cfg.rows, cfg.cols, (r, c) => {
      const cell = cells[r * cfg.cols + c];
      return cell.hasPipe ? rotateMask(cell.baseMask, cell.targetRot) : 0;
    });
    if (flow.reachedSink) continue;
    return { rows: cfg.rows, cols: cfg.cols, cells, cfg, path };
  }
  // extremely unlikely fallback
  throw new Error('Could not generate pond puzzle');
}

function makeProp(type, rng, mats) {
  const g = new THREE.Group();
  if (type === 'palm') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.52, 7), mats.trunk);
    trunk.position.y = 0.26;
    trunk.rotation.z = 0.12;
    g.add(trunk);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 5), mats.leaf);
      const a = (i / 5) * TAU;
      leaf.position.set(Math.cos(a) * 0.22, 0.56, Math.sin(a) * 0.22);
      leaf.rotation.z = Math.cos(a) * 1.25;
      leaf.rotation.x = -Math.sin(a) * 1.25;
      leaf.scale.set(0.55, 1, 1.0);
      g.add(leaf);
    }
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), mats.trunkDark);
    coco.position.set(0.08, 0.5, 0.04);
    g.add(coco);
  } else if (type === 'rocks') {
    const c = pickM([0x8d83c8, 0x6f68ae, 0xa596d9], rng);
    for (let i = 0; i < 3; i++) {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 + rng() * 0.1, 0), mats.rock.clone());
      rock.material.color.setHex(i === 0 ? c : pickM([0x8d83c8, 0x6f68ae, 0xa596d9], rng));
      rock.position.set((rng() - 0.5) * 0.22, 0.08 + rng() * 0.08, (rng() - 0.5) * 0.22);
      rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      rock.castShadow = true;
      g.add(rock);
    }
  } else if (type === 'crystal') {
    const c = pickM([0x6ff2c1, 0x54e6ff, 0xff8fd4], rng);
    for (let i = 0; i < 2; i++) {
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(i === 0 ? 0.17 : 0.11, 0), mats.crystal.clone());
      cr.material.color.setHex(c);
      cr.material.emissive.setHex(c);
      cr.position.set(i === 0 ? 0 : 0.17, i === 0 ? 0.18 : 0.11, i === 0 ? 0 : 0.08);
      cr.rotation.z = (rng() - 0.5) * 0.5;
      cr.scale.y = 1.5;
      g.add(cr);
    }
  } else if (type === 'coral') {
    const c = pickM([0xff8a9a, 0xff5d9e, 0xffb15c], rng);
    for (let i = 0; i < 3; i++) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.28 + i * 0.08, 6), mats.coral.clone());
      stem.material.color.setHex(c);
      const a = (i / 3) * TAU + 0.4;
      stem.position.set(Math.cos(a) * 0.08, 0.16 + i * 0.03, Math.sin(a) * 0.08);
      stem.rotation.z = Math.cos(a) * 0.35;
      stem.rotation.x = -Math.sin(a) * 0.35;
      g.add(stem);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mats.coral.clone());
      knob.material.color.setHex(c);
      knob.position.set(Math.cos(a) * 0.16, 0.32 + i * 0.08, Math.sin(a) * 0.16);
      g.add(knob);
    }
  } else if (type === 'lighthouse') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.48, 10), mats.lighthouse);
    body.position.y = 0.24;
    g.add(body);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.09, 10), mats.coralBase);
    stripe.position.y = 0.27;
    g.add(stripe);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 10), mats.roof);
    cap.position.y = 0.57;
    g.add(cap);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mats.lamp);
    lamp.position.y = 0.49;
    g.add(lamp);
  }
  return g;
}
function pickM(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function makeMiniDuck() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.42 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), yellow);
  body.scale.set(1.12, 0.86, 1.35);
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), yellow);
  head.position.set(0, 0.17, 0.13);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 8), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.15, 0.26);
  g.add(beak);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.17, 6), yellow);
  tail.rotation.x = -0.9;
  tail.position.set(0, 0.07, -0.22);
  g.add(tail);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), new THREE.MeshStandardMaterial({ color: 0x1b1540 }));
    eye.position.set(sx * 0.052, 0.2, 0.225);
    g.add(eye);
  }
  return g;
}

function buildCloud() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.9, emissive: 0x9fc4ff, emissiveIntensity: 0.28 });
  const blobs = [
    [0, 0, 0, 0.34],
    [-0.32, -0.05, 0.02, 0.25],
    [0.32, -0.04, 0.0, 0.26],
    [-0.14, 0.16, -0.02, 0.24],
    [0.16, 0.16, 0.02, 0.22],
    [0.44, -0.04, -0.06, 0.18],
    [-0.48, -0.07, 0.0, 0.19],
  ];
  for (const [x, y, z, r] of blobs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    m.position.set(x, y, z);
    m.scale.z = 0.8;
    g.add(m);
  }
  const glow = makeGlowSprite(0xbfe6ff, 2.5, 0.22);
  glow.position.set(0, 0, -0.4);
  g.add(glow);
  return g;
}

export class Act2 {
  constructor(game) {
    this.game = game;
    this.bloomStrength = 0.42;
    this.bloomRadius = 0.5;
    this.bloomThreshold = 0.68;
    this.scene = null;
    this.camera = null;
    this.state = 'preview';
    this.levelIndex = 0;
    this.levelCfg = LEVELS[0];
    this.rows = 4;
    this.cols = 4;
    this.cells = [];
    this.cellMap = new Map();
    this.w = 1280;
    this.h = 720;
    this.viewW = 10;
    this.viewH = 7;
    this.camShift = 0.5;
    this.timeLeft = 0;
    this.levelBudget = 1;
    this.moves = 0;
    this.totalMoves = 0;
    this.solveDelay = 0;
    this.hintTimer = 0;
    this.hoverCell = null;
    this.downPos = null;
    this.rainAcc = 0;
    this.sparkAcc = 0;
    this.bgItems = [];
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._pointerDown = (e) => this.onPointerDown(e);
    this._pointerMove = (e) => this.onPointerMove(e);
    this._pointerUp = (e) => this.onPointerUp(e);
    this._pointerLeave = (e) => this.onPointerLeave(e);
  }

  canInteract() {
    return this.state === 'play' && this.game.state === 'playing' && !this.game.paused;
  }

  _bgPos(sx, sy, depth = 5) {
    return new THREE.Vector3(sx, COS_E * sy - SIN_E * depth, -SIN_E * sy - COS_E * depth);
  }

  mount() {
    const scene = new THREE.Scene();
    this.scene = scene;
    this.camera = new THREE.OrthographicCamera(-5, 5, 4, -4, 0.1, 1400);

    addSkyDome(scene, 0x07051e, 0x22104f, 700);
    this.stars = makeStarfield({ count: 760, rMin: 45, rMax: 180, size: 0.28, seed: 41 });
    scene.add(this.stars);
    this.stars2 = makeStarfield({ count: 120, rMin: 18, rMax: 42, size: 0.13, seed: 53, colors: [0xffffff, 0x9fe8ff, 0xffe8a8] });
    scene.add(this.stars2);

    const nebCols = [[0xff4fc3, -4.6, 2.8, 12, 0.13], [0x3f7dff, 4.8, 0.4, 13, 0.15], [0x5ce6d2, -3.6, -2.9, 10, 0.1], [0xffb01e, 3.4, 3.0, 8, 0.07]];
    for (const [col, sx, sy, sc, op] of nebCols) {
      const n = makeNebula(col, sc, op);
      n.position.copy(this._bgPos(sx, sy, 13));
      scene.add(n);
    }

    const lights = addLights(scene, {
      hemiSky: 0xa9b6ff,
      hemiGround: 0x3a1f76,
      hemiIntensity: 0.95,
      keyColor: 0xfff2dc,
      keyIntensity: 2.0,
      keyPos: [5, 11, 7],
      rimColor: 0xff67c8,
      rimIntensity: 0.75,
      rimPos: [-6, 4, -5],
    });
    lights.key.castShadow = false;

    // ---- shared geometry & materials ----
    const tagG = (g) => { g.userData.shared = true; return g; };
    const tagM = (m) => { m.userData.shared = true; return m; };
    this.geos = {
      base: tagG(new RoundedBoxGeometry(TILE_SIZE, BASE_H, TILE_SIZE, 3, 0.17)),
      arm: tagG(new THREE.CylinderGeometry(PIPE_R, PIPE_R, PIPE_HALF, 10, 1).rotateX(Math.PI / 2)),
      hub: tagG(new THREE.SphereGeometry(0.135, 14, 10)),
      blob: tagG(new THREE.SphereGeometry(1, 10, 8)),
    };
    this.baseMats = [0x3f9aa0, 0x4a78c9, 0x7d63d6, 0xcf7196, 0x3b82ab, 0x4ca789].map((c) => tagM(new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.04, emissive: new THREE.Color(c).multiplyScalar(0.16), emissiveIntensity: 0.45 })));
    this.emptyMats = [0x4b4a9c, 0x5a4aa8, 0x3d5896].map((c) => tagM(new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0.04, emissive: new THREE.Color(c).multiplyScalar(0.12), emissiveIntensity: 0.4 })));
    this.sourceBaseMat = tagM(new THREE.MeshStandardMaterial({ color: 0xf0d6a2, roughness: 0.7, metalness: 0.06, emissive: 0x7a5b23, emissiveIntensity: 0.25 }));
    this.sinkBaseMat = tagM(new THREE.MeshStandardMaterial({ color: 0x2e7aac, roughness: 0.72, metalness: 0.06, emissive: 0x0f4d78, emissiveIntensity: 0.45 }));
    this.dryMat = tagM(new THREE.MeshStandardMaterial({ color: 0x3f5d9c, roughness: 0.42, metalness: 0.3, emissive: 0x153465, emissiveIntensity: 0.6 }));
    this.wetMat = tagM(new THREE.MeshStandardMaterial({ color: 0x5ee8ff, roughness: 0.25, metalness: 0.15, emissive: 0x27d4ff, emissiveIntensity: 1.55 }));
    this.wetSpriteMat = tagM(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x46dcff, transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.cloudMat = tagM(new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.9, emissive: 0x9fc4ff, emissiveIntensity: 0.3 }));
    this.waterMat = tagM(new THREE.MeshStandardMaterial({ color: 0x44d9ff, roughness: 0.2, metalness: 0.1, emissive: 0x27c9ff, emissiveIntensity: 1.2 }));
    this.rimMat = tagM(new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4, metalness: 0.35, emissive: 0xffb01e, emissiveIntensity: 0.5 }));
    this.rainMat = tagM(new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.decoMats = {
      trunk: tagM(new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.85 })),
      trunkDark: tagM(new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.9 })),
      leaf: tagM(new THREE.MeshStandardMaterial({ color: 0x4fd491, roughness: 0.75, emissive: 0x0d4f31, emissiveIntensity: 0.4 })),
      rock: tagM(new THREE.MeshStandardMaterial({ color: 0x8d83c8, roughness: 0.9, flatShading: true })),
      crystal: tagM(new THREE.MeshStandardMaterial({ color: 0x6ff2c1, roughness: 0.3, emissive: 0x6ff2c1, emissiveIntensity: 0.9 })),
      coral: tagM(new THREE.MeshStandardMaterial({ color: 0xff8a9a, roughness: 0.7 })),
      coralBase: tagM(new THREE.MeshStandardMaterial({ color: 0xff5d5d, roughness: 0.65 })),
      lighthouse: tagM(new THREE.MeshStandardMaterial({ color: 0xfff4dc, roughness: 0.7 })),
      roof: tagM(new THREE.MeshStandardMaterial({ color: 0xff5d5d, roughness: 0.6 })),
      lamp: tagM(new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.3, emissive: 0xffd23f, emissiveIntensity: 1.5 })),
    };

    // hover + hint
    const hoverMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.hoverMesh = new THREE.Mesh(new RoundedBoxGeometry(TILE_SIZE + 0.14, 0.06, TILE_SIZE + 0.14, 3, 0.2), hoverMat);
    this.hoverMesh.visible = false;
    this.hoverMesh.renderOrder = 3;
    scene.add(this.hoverMesh);
    this.hintGroup = new THREE.Group();
    const hintMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 8, 36), hintMat);
    ring.rotation.x = Math.PI / 2;
    this.hintGroup.add(ring);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 4), hintMat);
    arrow.rotation.x = Math.PI;
    arrow.position.y = 1.05;
    this.hintGroup.add(arrow);
    const hg = makeGlowSprite(0xffd23f, 2.2, 0.35);
    hg.position.y = 0.1;
    this.hintGroup.add(hg);
    this.hintGroup.visible = false;
    this.hintArrow = arrow;
    scene.add(this.hintGroup);

    this._buildBackground();

    this.boardGroup = null;
    this.particles = new Particles(scene, this.camera, { max: 380 });

    this._bindInput();
    this._loadLevel(0);
    this.state = 'preview';
    this._resizeCamera();
  }

  _buildBackground() {
    const scene = this.scene;
    const addItem = (group, pos, phase, bob = 0.12, rot = 0.06, scale = 1) => {
      group.position.copy(pos);
      group.scale.setScalar(scale);
      scene.add(group);
      this.bgItems.push({ group, base: pos.clone(), phase, bob, rot });
    };

    // big ringed planet, top-left behind the board
    {
      const g = new THREE.Group();
      const p = makeStylizedPlanet(1.45, { colors: [0x3024a0, 0xe05cbc, 0xffc8f0], detail: 2, seed: 8, bands: true, roughness: 0.88 });
      g.add(p);
      const glow = makeGlowSprite(0xff5fc8, 5.2, 0.16);
      glow.position.z = -0.6;
      g.add(glow);
      const rg = new THREE.Group();
      rg.rotation.set(1.2, 0.25, 0.3);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.055, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      rg.add(ring);
      g.add(rg);
      addItem(g, this._bgPos(-4.65, 2.95, 12), 0.4, 0.05, 0.04);
    }
    // small teal planet, right side
    {
      const g = new THREE.Group();
      const p = makeStylizedPlanet(0.72, { colors: [0x145e76, 0x3fc9b3, 0xbdf4e8], detail: 2, seed: 12, roughness: 0.9 });
      g.add(p);
      const glow = makeGlowSprite(0x54e6ff, 3.0, 0.14);
      g.add(glow);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: 0x54e6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      ring.rotation.set(1.15, 0.2, 0.35);
      g.add(ring);
      addItem(g, this._bgPos(4.75, 2.55, 12), 2.1, 0.07, -0.05);
    }
    // tiny golden moon
    {
      const g = new THREE.Group();
      const p = makeStylizedPlanet(0.36, { colors: [0xa26a1e, 0xffc531, 0xffeaa0], detail: 2, seed: 4, roughness: 0.85 });
      g.add(p);
      g.add(makeGlowSprite(0xffd23f, 1.8, 0.18));
      addItem(g, this._bgPos(3.35, 3.25, 12), 1.1, 0.08, 0.06);
    }
    // floating diorama islands around the board
    const islandDefs = [
      { sx: -4.5, sy: -2.0, depth: 4, scale: 0.95, col: 0x4f9c8f, prop: 'palm', phase: 0.3 },
      { sx: 4.55, sy: -1.35, depth: 4, scale: 0.8, col: 0x8b6fd8, prop: 'crystal', phase: 1.7 },
      { sx: -4.35, sy: 0.35, depth: 6.5, scale: 0.72, col: 0xc97497, prop: 'coral', phase: 3.3 },
      { sx: 4.5, sy: 0.35, depth: 6.5, scale: 0.62, col: 0x4a80c4, prop: 'lighthouse', phase: 4.4 },
    ];
    for (const d of islandDefs) {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.34, 0.9, 3, 0.14), new THREE.MeshStandardMaterial({ color: d.col, roughness: 0.8, emissive: new THREE.Color(d.col).multiplyScalar(0.14), emissiveIntensity: 0.5 }));
      top.castShadow = false;
      g.add(top);
      const rockM = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x2d2360, roughness: 0.95, flatShading: true }));
      rockM.rotation.x = Math.PI;
      rockM.position.y = -0.66;
      g.add(rockM);
      const prop = makeProp(d.prop, Math.random, this.decoMats);
      prop.position.set(0.16, 0.17, 0.05);
      prop.scale.setScalar(0.85);
      g.add(prop);
      g.add(makeGlowSprite(d.col, 2.6, 0.16));
      addItem(g, this._bgPos(d.sx, d.sy, d.depth), d.phase, 0.16, 0.05, d.scale);
    }
    // soft cloud sprites far back
    const cloudMat = new THREE.SpriteMaterial({ map: softBlobTexture(), color: 0x9fb7ff, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    for (const [sx, sy, sc] of [[-2.6, -2.55, 9], [2.7, -2.45, 10], [0.5, 3.45, 7]]) {
      const sp = new THREE.Sprite(cloudMat);
      sp.scale.set(sc, sc * 0.55, 1);
      sp.position.copy(this._bgPos(sx, sy, 12));
      this.scene.add(sp);
    }
  }

  _bindInput() {
    const c = this.game.dom.canvas;
    c.addEventListener('pointerdown', this._pointerDown);
    c.addEventListener('pointermove', this._pointerMove);
    c.addEventListener('pointerup', this._pointerUp);
    c.addEventListener('pointercancel', this._pointerLeave);
    c.addEventListener('pointerleave', this._pointerLeave);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this._resizeCamera();
  }

  _resizeCamera() {
    if (!this.camera) return;
    const aspect = this.w / this.h;
    const rows = this.rows || 4;
    const cols = this.cols || 4;
    const boardW = (cols - 1) * STEP + TILE_SIZE;
    const boardD = (rows - 1) * STEP + TILE_SIZE;
    const projH = boardD * SIN_E;
    const cloudTop = (projH / 2) + 0.05 + 1.55 * COS_E + 0.5 * COS_E;
    const bottom = projH / 2 + 0.18;
    const contentH = cloudTop + bottom;
    const portrait = aspect < 0.82;
    const short = this.h < 560 && aspect > 1.5;
    const availFrac = short ? 0.72 : portrait ? 0.54 : 0.58;
    const needW = boardW + 1.2;
    const viewH = Math.max(contentH / availFrac, needW / aspect);
    const viewW = viewH * aspect;
    const targetFrac = short ? 0.58 : portrait ? 0.52 : 0.48;
    const shift = (cloudTop - bottom) / 2 + (targetFrac - 0.5) * viewH + (portrait ? 0.05 : 0.03);
    this.viewW = viewW;
    this.viewH = viewH;
    this.camShift = shift;
    this.camera.left = -viewW / 2;
    this.camera.right = viewW / 2;
    this.camera.top = viewH / 2 + shift;
    this.camera.bottom = -viewH / 2 + shift;
    this.camera.near = 0.1;
    this.camera.far = 1400;
    const tx = 0;
    const ty = 0.15;
    const tz = 0;
    this.camBase = new THREE.Vector3(tx, ty + SIN_E * CAM_DIST, tz + COS_E * CAM_DIST);
    this.camLook = new THREE.Vector3(tx, ty, tz);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camLook);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    if (this.particles) {
      const pr = this.game.renderer ? this.game.renderer.getPixelRatio() : 1;
      this.particles.mat.uniforms.uPixelScale.value = ((this.h * pr) / viewH) * CAM_DIST;
    }
    if (this.state === 'preview' && this.game.state === 'story') {
      // keep background tick positions stable
    }
  }

  _tilePos(r, c) {
    return { x: (c - (this.cols - 1) / 2) * STEP, z: (r - (this.rows - 1) / 2) * STEP };
  }

  _setupHud() {
    const hud = this.game.hud;
    hud.begin({
      kicker: 'ACT II · CELESTIAL PLUMBING',
      name: 'THE OCEANS ARE LEAKING',
      objective: '<b>Plumbing 101:</b> Tap or click a tile to rotate its pipes. Join the storm cloud to the sea before the tide runs out.',
      hearts: 0,
      meters: [{ id: 'tide', label: 'TIDE METER', icon: 'clock', value: '1:10', pct: 100, bar: 'cyan' }],
      extra: [
        { id: 'level', html: `LEAK <b>${this.levelIndex + 1} / ${LEVELS.length}</b>` },
        { id: 'moves', html: 'TURNS <b>0</b>' },
      ],
      actions: [{ id: 'hint', label: 'ASK CHERYL', sub: 'HINT · COSTS 5 SEC', icon: 'bulb', cls: 'pink', aria: 'Ask Cheryl for a hint' }],
    });
    hud.root.classList.add('act2');
    this.btnHint = hud.actions.hint;
    if (this.btnHint) {
      this.btnHint.addEventListener('click', (e) => {
        e.stopPropagation();
        this._useHint();
      });
    }
  }

  _updateHud() {
    const hud = this.game.hud;
    const pct = clamp((this.timeLeft / this.levelBudget) * 100, 0, 100);
    hud.setMeter('tide', formatClock(Math.max(0, this.timeLeft)), pct, this.timeLeft <= 15);
    hud.setExtra('level', `LEAK <b>${this.levelIndex + 1} / ${LEVELS.length}</b>`);
    hud.setExtra('moves', `TURNS <b>${this.moves}</b>`);
  }

  _clearBoard() {
    if (this.boardGroup) {
      this.scene.remove(this.boardGroup);
      this.boardGroup.traverse((o) => {
        if (o.isMesh) {
          if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (m && !(m.userData && m.userData.shared)) m.dispose();
          });
        }
      });
      this.boardGroup = null;
    }
    if (this.hoverMesh) this.hoverMesh.visible = false;
    if (this.hintGroup) this.hintGroup.visible = false;
    this.cellMap = new Map();
    this.cells = [];
    this.sourceCell = null;
    this.sinkCell = null;
    this.cloudGroup = null;
    this.rainBeam = null;
    this.duckGroup = null;
    this.sinkWater = null;
    this.sinkGlow = null;
    this.wetSprites = [];
    this.hoverCell = null;
    this.hintTile = null;
    this.hintTimer = 0;
    this.downPos = null;
    if (this.game.dom.canvas) this.game.dom.canvas.style.cursor = '';
  }

  _loadLevel(index) {
    this._clearBoard();
    this.levelIndex = index;
    const cfg = LEVELS[index];
    this.levelCfg = cfg;
    const lvl = generateLevel(cfg);
    this.level = lvl;
    this.rows = lvl.rows;
    this.cols = lvl.cols;
    this.cells = lvl.cells;
    this.sinkKey = (this.rows - 1) * this.cols + (this.cols - 1);
    this.timeLeft = cfg.budget;
    this.levelBudget = cfg.budget;
    this.moves = 0;
    this.solveDelay = 0;
    this.betweenT = 0;
    this.hintTimer = 0;
    this.hintTile = null;
    this.rainAcc = 0;
    this.sprayAcc = 0;
    this.shake = 0;
    this.solvedBursts = 0;

    const decoRng = mulberry32((cfg.seed ^ 0x51f15e) >>> 0);
    const bg = new THREE.Group();
    this.boardGroup = bg;
    this.scene.add(bg);
    const propTypes = ['palm', 'rocks', 'crystal', 'coral', 'lighthouse', 'rocks', 'palm'];
    for (const cell of this.cells) {
      const { x, z } = this._tilePos(cell.row, cell.col);
      const tile = { ...cell, x, z, visRot: cell.rot, wet: false, pipeMeshes: [], wetSprite: null, base: null, pipeGroup: null };
      let mat;
      if (cell.fixed === 'source') mat = this.sourceBaseMat;
      else if (cell.fixed === 'sink') mat = this.sinkBaseMat;
      else if (cell.hasPipe) mat = this.baseMats[(cell.r * 3 + cell.c * 2 + Math.floor(decoRng() * 2)) % this.baseMats.length];
      else mat = this.emptyMats[(cell.r + cell.c) % this.emptyMats.length];
      const base = new THREE.Mesh(this.geos.base, mat);
      base.position.set(x, -BASE_H / 2, z);
      bg.add(base);
      tile.base = base;

      if (cell.hasPipe) {
        const pg = new THREE.Group();
        pg.position.set(x, PIPE_TOP, z);
        pg.rotation.y = (-cell.rot * Math.PI) / 2;
        for (let d = 0; d < 4; d++) {
          if (!(cell.baseMask & (1 << d))) continue;
          const arm = new THREE.Mesh(this.geos.arm, this.dryMat);
          if (d === 0) {
            arm.position.z = -PIPE_HALF / 2;
            arm.rotation.y = Math.PI;
          } else if (d === 1) {
            arm.position.x = PIPE_HALF / 2;
            arm.rotation.y = Math.PI / 2;
          } else if (d === 2) {
            arm.position.z = PIPE_HALF / 2;
          } else {
            arm.position.x = -PIPE_HALF / 2;
            arm.rotation.y = -Math.PI / 2;
          }
          pg.add(arm);
          tile.pipeMeshes.push(arm);
        }
        const hub = new THREE.Mesh(this.geos.hub, this.dryMat);
        pg.add(hub);
        tile.pipeMeshes.push(hub);
        bg.add(pg);
        tile.pipeGroup = pg;
        if (cell.fixed !== 'source') {
          const sp = new THREE.Sprite(this.wetSpriteMat);
          sp.position.set(x, 0.34, z);
          sp.scale.setScalar(cell.fixed === 'sink' ? 1.9 : 1.3);
          sp.visible = false;
          bg.add(sp);
          tile.wetSprite = sp;
          this.wetSprites.push(sp);
        }
      }

      // props on empty tiles & tiny corner trinkets on loose pipe tiles
      let propType = null;
      let corner = null;
      let pscale = 0.86;
      if (!cell.hasPipe) {
        propType = propTypes[Math.floor(decoRng() * propTypes.length)];
        corner = [(decoRng() < 0.5 ? -1 : 1) * 0.2, (decoRng() < 0.5 ? -1 : 1) * 0.2 - 0.03];
        pscale = 0.92;
      } else if (cell.fixed !== 'source' && cell.fixed !== 'sink' && decoRng() < 0.32) {
        propType = ['rocks', 'crystal', 'coral'][Math.floor(decoRng() * 3)];
        corner = [(decoRng() < 0.5 ? -1 : 1) * 0.41, (decoRng() < 0.5 ? -1 : 1) * 0.41];
        pscale = 0.56;
      }
      if (propType) {
        const prop = makeProp(propType, decoRng, this.decoMats);
        prop.position.set(x + corner[0], 0.0, z + corner[1]);
        prop.scale.setScalar(pscale);
        prop.rotation.y = decoRng() * TAU;
        bg.add(prop);
        tile.prop = prop;
      }
      this.cellMap.set(cell.key, tile);
    }

    this.sourceCell = this.cellMap.get(0);
    this.sinkCell = this.cellMap.get(this.sinkKey);

    // storm cloud over the source
    if (this.sourceCell) {
      const src = this.sourceCell;
      const cloud = buildCloud();
      cloud.position.set(src.x, 1.2, src.z - 0.04);
      bg.add(cloud);
      this.cloudGroup = cloud;
      this.cloudBaseY = 1.2;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.82, 8, 1, true), this.rainMat);
      beam.position.set(src.x, 0.64, src.z);
      bg.add(beam);
      this.rainBeam = beam;
    }
    // ocean pool & rubber duck on the sink
    if (this.sinkCell) {
      const sk = this.sinkCell;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.07, 8, 28), this.rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sk.x, 0.06, sk.z);
      rim.castShadow = false;
      bg.add(rim);
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.44, 30), this.waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.set(sk.x, 0.075, sk.z);
      bg.add(water);
      this.sinkWater = water;
      const sglow = makeGlowSprite(0x54e6ff, 2.1, 0.24);
      sglow.position.set(sk.x, 0.26, sk.z);
      bg.add(sglow);
      this.sinkGlow = sglow;
      const duck = makeMiniDuck();
      duck.scale.setScalar(1.05);
      duck.position.set(sk.x + 0.06, 0.17, sk.z - 0.02);
      duck.rotation.y = -0.3;
      bg.add(duck);
      this.duckGroup = duck;
      this.duckBase = { x: sk.x + 0.06, y: 0.17, z: sk.z - 0.02 };
    }

    this._applyFlow(true);
    this.state = 'play';
    this._resizeCamera();
    this._setupHud();
    this._updateHud();
  }

  _applyFlow(initial = false) {
    const flow = computeFlow(this.rows, this.cols, (r, c) => {
      const t = this.cellMap.get(r * this.cols + c);
      return t && t.hasPipe ? rotateMask(t.baseMask, t.targetRot) : 0;
    });
    this.flow = flow;
    for (const t of this.cellMap.values()) {
      const wet = !!flow.wet.has(t.key) && t.hasPipe;
      if (initial || wet !== t.wet) {
        t.wet = wet;
        for (const m of t.pipeMeshes) m.material = wet ? this.wetMat : this.dryMat;
        if (t.wetSprite) t.wetSprite.visible = wet;
      }
    }
    this.sinkWet = !!flow.wet.has(this.sinkKey);
    return flow;
  }

  _pickCellAt(e) {
    if (!this.cellMap.size) return null;
    const rect = this.game.rect;
    const p = screenToYPlane(this.camera, e.clientX, e.clientY, rect, 0.06, this._tmpV);
    if (!p) return null;
    const cols = this.cols;
    const rows = this.rows;
    const c = Math.round(p.x / STEP + (cols - 1) / 2);
    const r = Math.round(p.z / STEP + (rows - 1) / 2);
    if (r < 0 || c < 0 || r >= rows || c >= cols) return null;
    const x = (c - (cols - 1) / 2) * STEP;
    const z = (r - (rows - 1) / 2) * STEP;
    if (Math.abs(p.x - x) > TILE_SIZE / 2 + 0.03 || Math.abs(p.z - z) > TILE_SIZE / 2 + 0.03) return null;
    return this.cellMap.get(r * cols + c) || null;
  }

  _setHover(cell) {
    if (cell === this.hoverCell) return;
    this.hoverCell = cell;
    const canvas = this.game.dom.canvas;
    if (cell && cell.hasPipe && this.canInteract()) {
      this.hoverMesh.position.set(cell.x, 0.05, cell.z);
      this.hoverMesh.visible = true;
      canvas.style.cursor = cell.fixed ? 'not-allowed' : 'pointer';
    } else {
      this.hoverMesh.visible = false;
      canvas.style.cursor = '';
    }
  }

  onPointerDown(e) {
    if (!this.canInteract()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.downPos = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() };
    try {
      this.game.dom.canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
  }

  onPointerMove(e) {
    if (e.pointerType !== 'mouse' || !this.cellMap.size) return;
    if (!this.canInteract()) {
      this._setHover(null);
      return;
    }
    const cell = this._pickCellAt(e);
    this._setHover(cell);
  }

  onPointerUp(e) {
    const dp = this.downPos;
    this.downPos = null;
    if (!dp || dp.id !== e.pointerId) return;
    if (!this.canInteract()) return;
    const dist = Math.hypot(e.clientX - dp.x, e.clientY - dp.y);
    if (dist > 16) return;
    const cell = this._pickCellAt(e);
    if (cell) this._rotateCell(cell);
    if (e.pointerType === 'mouse') this._setHover(this._pickCellAt(e));
  }

  onPointerLeave(e) {
    if (e.type === 'pointerleave' && e.pointerType !== 'mouse') return;
    if (e.type === 'pointercancel') this.downPos = null;
    if (e.pointerType === 'mouse') {
      this.hoverCell = null;
      if (this.hoverMesh) this.hoverMesh.visible = false;
      if (this.game.dom.canvas) this.game.dom.canvas.style.cursor = '';
    }
  }

  _rotateCell(cell) {
    if (!this.canInteract()) return;
    if (cell.fixed) {
      this.game.audio.sfx('locked');
      this.game.floatTextWorld(cell.fixed === 'source' ? 'CLOUD: FIXED' : 'SEA: FIXED', this._tmpV.set(cell.x, 0.8, cell.z), 'coral');
      return;
    }
    if (!cell.hasPipe) return;
    const before = this.flow ? this.flow.wet.size : 0;
    cell.targetRot = (cell.targetRot || 0) + 1;
    this.moves += 1;
    this.game.audio.sfx('rotate', { pitch: (cell.row + cell.col) * 22 });
    this.particles.burst(cell.x, 0.32, cell.z + 0.05, { count: 7, colors: [0xfff4dc, 0x9fe8ff, 0x7d9bff], speed: 2.2, size: 0.2, life: 0.38, drag: 2.2, gravity: 1.5 });
    const flow = this._applyFlow();
    if (flow.wet.size > before) {
      this.game.audio.sfx('bloop', { pitch: Math.min(280, (flow.wet.size - before) * 50) });
    }
    this._updateHud();
    if (flow.reachedSink && this.state === 'play') {
      this.state = 'solving';
      this.solveDelay = 0.42;
      this.hintGroup.visible = false;
      this.hintTile = null;
      this.hintTimer = 0;
      this._setHover(null);
      this.hoverMesh.visible = false;
      this.game.dom.canvas.style.cursor = '';
    }
  }

  _useHint() {
    if (!this.canInteract()) return;
    const candidates = [];
    for (const t of this.cellMap.values()) {
      if (t.path && !t.fixed && ((t.targetRot % 4) + 4) % 4 !== 0) candidates.push(t);
    }
    if (!candidates.length) return;
    const tile = candidates[Math.floor(Math.random() * candidates.length)];
    if (this.timeLeft > 12) {
      this.timeLeft -= 5;
      this.game.floatTextWorld('-5s CONSULTATION FEE', this._tmpV.set(tile.x, 0.9, tile.z), 'coral');
    }
    this.hintTile = tile;
    this.hintTimer = 3.2;
    this.hintGroup.position.set(tile.x, 0.09, tile.z);
    this.hintGroup.scale.setScalar(1);
    this.hintGroup.visible = true;
    this.game.audio.sfx('charge');
    this.game.comms('That tile needs a clockwise nudge. Probably. I’m in HR, not plumbing.', 'cheryl', 3.2);
  }

  _splashBurst(big) {
    if (!this.sinkCell) return;
    const sk = this.sinkCell;
    this.particles.burst(sk.x, 0.35, sk.z + 0.12, {
      count: big ? 70 : 18,
      colors: [0x54e6ff, 0x9fe8ff, 0xffffff, 0x6ff2c1, 0xfff4dc],
      speed: big ? 7.2 : 3.2,
      speedMin: 0.2,
      size: big ? 0.48 : 0.26,
      sizeEnd: 0.02,
      life: big ? 1.05 : 0.55,
      lifeVar: 0.5,
      gravity: 5.2,
      drag: 1.25,
      vz: big ? 2.4 : 0.9,
    });
    if (big) {
      for (const t of this.cellMap.values()) {
        if (t.wet && Math.random() < 0.75) {
          this.particles.burst(t.x, 0.32, t.z + 0.06, { count: 5, colors: [0x54e6ff, 0x9fe8ff, 0xffffff], speed: 2.4, size: 0.24, life: 0.6, gravity: 3.4, drag: 1.2 });
        }
      }
      this.shake = 0.3;
    }
  }

  _onSolvedLevel() {
    this.state = 'between';
    this.betweenT = 0;
    this.totalMoves += this.moves;
    this._updateHud();
    this.game.audio.sfx('splash');
    this.game.audio.sfx('solved');
    this._splashBurst(true);
    this.game.showBanner('TIDE RESTORED', `${this.levelCfg.name} is flowing again`, '', 1.9, '');
    const last = this.levelIndex >= LEVELS.length - 1;
    const restored = [
      'The Mediterranean is back! Well, a puddle of it. Keep going.',
      'Splendid! The sharks have stopped sending me LinkedIn requests.',
      '',
    ];
    if (!last) this.game.comms(restored[this.levelIndex], 'cheryl', 2.9);
  }

  _fail() {
    if (this.state !== 'play') return;
    this.state = 'failed';
    this.onPause();
    this.game.failAct({
      kicker: 'TIDE WENT OUT',
      title: 'THE OCEAN HAS LEFT THE CHAT',
      text: 'The tide meter hit zero before the pipes were connected. Even the rubber duck looks disappointed in you. It’s the eyebrows. Ducks have eyebrows; you just can’t see them.',
      retryLabel: 'RETRY THIS LEAK',
      stats: [
        { label: 'LEAK', value: `${this.levelIndex + 1} / ${LEVELS.length}` },
        { label: 'TURNS', value: this.moves },
        { label: 'TIDE LEFT', value: '0%' },
      ],
    });
  }

  begin() {
    this.totalMoves = 0;
    this._loadLevel(0);
    this.state = 'play';
    this._applyCamera(0, 0, 0);
    this.game.showBanner('LEAK 1 OF 3', this.levelCfg.name, this.levelCfg.sub, 2.0);
    this.game.comms(LEVEL_QUIPS[0], 'cheryl', 4.8);
  }

  retry() {
    this._loadLevel(this.levelIndex);
    this.state = 'play';
    this._applyCamera(0, 0, 0);
    this.game.comms('Take two. The tide is forgiving. The rubber duck is not.', 'cheryl', 3.2);
  }

  onPause() {
    this.downPos = null;
    this.hoverCell = null;
    if (this.hoverMesh) this.hoverMesh.visible = false;
    if (this.game.dom.canvas) this.game.dom.canvas.style.cursor = '';
  }

  onFailStart() {
    this.state = 'failed';
    this.onPause();
  }

  onCompleteStart() {
    this.state = 'done';
    this.onPause();
    this.hintGroup.visible = false;
    this.game.hud.root.classList.remove('act2');
  }

  _animateTiles(dt) {
    for (const t of this.cellMap.values()) {
      if (!t.pipeGroup) continue;
      if (Math.abs(t.targetRot - t.visRot) > 0.0005) {
        t.visRot = damp(t.visRot, t.targetRot, 19, dt);
        t.pipeGroup.rotation.y = (-t.visRot * Math.PI) / 2;
      }
    }
  }

  _animateEnv(dt, t, excited = 1) {
    const wet = this.sinkWet;
    this.wetMat.emissiveIntensity = 1.22 + Math.sin(t * 4.2) * 0.28 + (excited > 1.2 ? 0.28 : 0);
    this.wetSpriteMat.opacity = 0.24 + Math.sin(t * 3.4) * 0.09;
    if (this.cloudGroup) {
      this.cloudGroup.position.y = this.cloudBaseY + Math.sin(t * 1.7) * 0.075;
      this.cloudGroup.rotation.z = Math.sin(t * 0.8) * 0.035;
      this.cloudGroup.rotation.y = Math.sin(t * 0.5) * 0.08;
    }
    if (this.rainBeam) {
      this.rainBeam.scale.x = 1 + Math.sin(t * 4.5) * 0.22;
      this.rainBeam.scale.z = 1 + Math.cos(t * 4.5) * 0.22;
    }
    this.rainMat.opacity = 0.28 + Math.sin(t * 3.2) * 0.08;
    if (this.duckGroup) {
      const e = excited;
      const hop = e > 1.2 ? Math.max(0, Math.sin(t * 6.1)) * 0.12 : 0;
      this.duckGroup.position.y = this.duckBase.y + Math.sin(t * 3.0 * e) * 0.032 * e + hop;
      this.duckGroup.rotation.z = Math.sin(t * 2.4 * e) * 0.09 * e;
      this.duckGroup.rotation.y = -0.3 + Math.sin(t * 1.3) * 0.2;
    }
    if (this.sinkWater) {
      this.waterMat.emissiveIntensity = wet ? 1.45 + Math.sin(t * 5) * 0.35 : 0.12;
      this.waterMat.color.setHex(wet ? 0x4fdcff : 0x224d7a);
    }
    if (this.sinkGlow) this.sinkGlow.material.opacity = wet ? 0.28 + Math.sin(t * 4) * 0.1 : 0.05;

    const src = this.sourceCell;
    const sk = this.sinkCell;
    if (src) {
      this.rainAcc += dt * (excited > 1.2 ? 22 : 13);
      let guard = 0;
      while (this.rainAcc >= 1 && guard++ < 5) {
        this.rainAcc -= 1;
        this.particles.emit({
          x: src.x + (Math.random() - 0.5) * 0.48,
          y: 1.04,
          z: src.z - 0.04 + (Math.random() - 0.5) * 0.26,
          vx: (Math.random() - 0.5) * 0.2,
          vy: -2.6 - Math.random() * 1.0,
          vz: (Math.random() - 0.5) * 0.2,
          color: pick([0x54e6ff, 0x9fe8ff, 0xffffff]),
          size: 0.16 + Math.random() * 0.08,
          sizeEnd: 0.04,
          life: 0.46,
          alpha: 0.9,
          gravity: 3.2,
        });
      }
    }
    if (sk && wet) {
      this.sprayAcc += dt * (excited > 1.2 ? 24 : 7);
      let guard = 0;
      while (this.sprayAcc >= 1 && guard++ < 5) {
        this.sprayAcc -= 1;
        this.particles.emit({
          x: sk.x + (Math.random() - 0.5) * 0.55,
          y: 0.22,
          z: sk.z + (Math.random() - 0.5) * 0.45,
          vx: (Math.random() - 0.5) * 1.2,
          vy: 1.5 + Math.random() * 1.6,
          vz: (Math.random() - 0.5) * 0.8,
          color: pick([0x54e6ff, 0x9fe8ff, 0xffffff, 0x6ff2c1]),
          size: 0.15 + Math.random() * 0.1,
          sizeEnd: 0.03,
          life: 0.5 + Math.random() * 0.2,
          alpha: 0.9,
          gravity: 4.4,
          drag: 0.6,
        });
      }
    }
    for (const it of this.bgItems) {
      it.group.position.y = it.base.y + Math.sin(t * 0.55 + it.phase) * it.bob;
      it.group.rotation.y += dt * it.rot;
    }
    this.stars.rotation.z += dt * 0.002;
    this.stars2.rotation.z -= dt * 0.004;
    this.particles.update(dt);
  }

  _animateHint(dt, t) {
    if (!this.hintGroup || !this.hintGroup.visible) return;
    if (this.state !== 'play' && this.state !== 'preview') {
      if (this.state !== 'preview') {
        this.hintGroup.visible = false;
      }
      return;
    }
    this.hintTimer -= dt;
    if (this.hintTimer <= 0) {
      this.hintGroup.visible = false;
      this.hintTile = null;
      return;
    }
    const s = 1 + Math.sin(t * 5.2) * 0.07;
    this.hintGroup.scale.setScalar(s);
    this.hintArrow.position.y = 1.02 + Math.sin(t * 4.2) * 0.08;
  }

  _applyCamera(shake = 0, dx = 0, dy = 0) {
    if (!this.camera || !this.camBase) return;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    this.camera.position.set(this.camBase.x + dx + sx, this.camBase.y + COS_E * dy + sy, this.camBase.z - SIN_E * dy);
    this.camera.lookAt(this.camLook.x + dx + sx * 0.5, this.camLook.y + COS_E * dy + sy * 0.5, this.camLook.z - SIN_E * dy);
  }

  update(dt, t) {
    if (this.state === 'play') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this._updateHud();
        this._fail();
        return;
      }
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this._animateTiles(dt);
    this._animateEnv(dt, t, this.state === 'solving' || this.state === 'between' ? 1.7 : 1);
    this._animateHint(dt, t);
    if (this.state !== 'play' && this.hoverMesh && this.hoverMesh.visible) this.hoverMesh.visible = false;
    this._updateHud();
    this._applyCamera(this.shake > 0 ? this.shake * 0.55 : 0, 0, 0);

    if (this.state === 'solving') {
      this.solveDelay -= dt;
      if (this.solveDelay <= 0) this._onSolvedLevel();
    } else if (this.state === 'between') {
      this.betweenT += dt;
      if (this.betweenT > 2.25) {
        if (this.levelIndex >= LEVELS.length - 1) {
          this.state = 'done';
          this.game.completeAct({ pipes: this.totalMoves });
        } else {
          const next = this.levelIndex + 1;
          this._loadLevel(next);
          this.state = 'play';
          this._applyCamera(0, 0, 0);
          this.game.showBanner(`LEAK ${next + 1} OF ${LEVELS.length}`, this.levelCfg.name, this.levelCfg.sub, 1.9);
          this.game.comms(LEVEL_QUIPS[next], 'cheryl', 4.2);
        }
      }
    }
  }

  updateAmbient(dt, t) {
    this._animateTiles(dt);
    this._animateEnv(dt, t, this.state === 'done' ? 1.8 : 0.8);
    this._animateHint(dt, t);
    this._applyCamera(0, Math.sin(t * 0.3) * 0.2, Math.sin(t * 0.22) * 0.12);
  }

  debugSolve() {
    if (this.state !== 'play') return false;
    for (const t of this.cellMap.values()) {
      if (t.path && !t.fixed) {
        t.targetRot = 4 * Math.ceil((t.targetRot || 0) / 4);
        t.visRot = t.targetRot;
        if (t.pipeGroup) t.pipeGroup.rotation.y = (-t.visRot * Math.PI) / 2;
      }
    }
    const flow = this._applyFlow();
    if (flow.reachedSink) {
      this.state = 'solving';
      this.solveDelay = 0.12;
      this.hintGroup.visible = false;
      this._setHover(null);
      return true;
    }
    return false;
  }

  debugCellScreen(r, c) {
    const { x, z } = this._tilePos(r, c);
    this._tmpV2.set(x, 0.06, z).project(this.camera);
    const rect = this.game.rect;
    return { x: rect.left + (this._tmpV2.x * 0.5 + 0.5) * rect.width, y: rect.top + (-this._tmpV2.y * 0.5 + 0.5) * rect.height };
  }

  dispose() {
    const c = this.game.dom.canvas;
    c.removeEventListener('pointerdown', this._pointerDown);
    c.removeEventListener('pointermove', this._pointerMove);
    c.removeEventListener('pointerup', this._pointerUp);
    c.removeEventListener('pointercancel', this._pointerLeave);
    c.removeEventListener('pointerleave', this._pointerLeave);
    c.style.cursor = '';
    if (this.game.hud && this.game.hud.root) this.game.hud.root.classList.remove('act2');
    this._clearBoard();
    if (this.particles) this.particles.dispose();
    if (this.scene) {
      this.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
  }
}

const LEVEL_QUIPS = [
  'Leak one: The Kitchen Sink. Tap a tile to rotate its pipes. Connect the cloud to the sea. Please do not drink the water; it is mostly ancient shipwrecks.',
  'Leak two: The Pacific Account. Bigger pipes, more decoys. The kraken has filed a noise complaint.',
  'Final leak: The Great Barrier Gaffe. The tide is going out, Gary. Rotate like you mean it.',
];
