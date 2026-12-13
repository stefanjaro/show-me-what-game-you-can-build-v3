import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#07131c');
scene.fog = new THREE.Fog('#07131c', 34, 64);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const camera = new THREE.OrthographicCamera(-12, 12, 12, -12, 0.1, 110);
camera.position.set(0, 25, 27);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight('#b8fff0', '#14202c', 2.15));
const keyLight = new THREE.DirectionalLight('#fff0cb', 3.2);
keyLight.position.set(-11, 20, 13);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -18;
keyLight.shadow.camera.right = 18;
keyLight.shadow.camera.top = 18;
keyLight.shadow.camera.bottom = -18;
keyLight.shadow.bias = -0.0007;
scene.add(keyLight);
const tealLight = new THREE.PointLight('#3ae5c2', 24, 20, 2);
tealLight.position.set(-8, 6, 1);
scene.add(tealLight);
const amberLight = new THREE.PointLight('#ff9d67', 17, 18, 2);
amberLight.position.set(9, 5, -4);
scene.add(amberLight);

const materialCache = new Map();
function material(color, options = {}) {
  const key = `${color}|${options.emissive || ''}|${options.emissiveIntensity || 0}|${options.roughness ?? 0.78}|${options.metalness || 0}|${options.opacity ?? 1}|${options.transparent || false}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...options }));
  }
  return materialCache.get(key);
}

function box(parent, x, y, z, width, height, depth, color, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), options.material || material(color, options.materialOptions || {}));
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow !== false;
  mesh.receiveShadow = options.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

function sphere(parent, x, y, z, rx, ry, rz, color, options = {}) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, options.segments || 14, options.rings || 10), options.material || material(color, options.materialOptions || {}));
  mesh.position.set(x, y, z);
  mesh.scale.set(rx, ry, rz);
  mesh.castShadow = options.castShadow !== false;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, x, y, z, radiusTop, radiusBottom, height, color, segments = 12, options = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), options.material || material(color, options.materialOptions || {}));
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow !== false;
  mesh.receiveShadow = options.receiveShadow !== false;
  parent.add(mesh);
  return mesh;
}

function addGlow(parent, x, y, z, radius, color, opacity = 0.18) {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const floorColors = ['#142c34', '#17313a', '#122830', '#19343a'];
let roomFloorMaterial = null;
let levelGroup = new THREE.Group();
scene.add(levelGroup);
let effectGroup = new THREE.Group();
scene.add(effectGroup);
let obstacles = [];
let collectibles = [];
let pads = [];
let enemies = [];
let particles = [];
let floaters = [];
let stage = 1;
let state = 'story';
let health = 3;
const MAX_HEALTH = 3;
const BEST_TIME_KEY = 'the-last-shift-best-seconds-v1';
const ENDING_ARCHIVE_KEY = 'the-last-shift-endings-v1';
const ENDING_IDS = ['fridays', 'promotion', 'replyall'];
function readBestShift() {
  try {
    const stored = window.localStorage?.getItem(BEST_TIME_KEY);
    if (stored === null || stored === undefined || stored === '') return null;
    const value = Number(stored);
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch (_) {
    return null;
  }
}
function readEndingArchive() {
  try {
    const stored = window.localStorage?.getItem(ENDING_ARCHIVE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    const found = new Set(parsed.filter((ending) => ENDING_IDS.includes(ending)));
    return ENDING_IDS.filter((ending) => found.has(ending));
  } catch (_) {
    return [];
  }
}
function fileEnding(ending) {
  if (!ENDING_IDS.includes(ending) || endingArchive.includes(ending)) return false;
  endingArchive = [...endingArchive, ending];
  try {
    window.localStorage?.setItem(ENDING_ARCHIVE_KEY, JSON.stringify(endingArchive));
  } catch (_) {
    // Discovered endings remain counted for this page session when storage is disabled.
  }
  return true;
}
function formatShift(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}
let bestShiftSeconds = readBestShift();
let endingArchive = readEndingArchive();
let collectedPages = 0;
let hasForm = false;
let stampedCount = 0;
let shiftSeconds = 0;
let stageSeconds = 0;
let invulnerable = 0;
let dashCooldown = 0;
let dashTimer = 0;
let dashVector = new THREE.Vector2(0, -1);
let playerMove = new THREE.Vector2();
let lastMove = new THREE.Vector2(0, -1);
let player;
let playerParts = {};
let trayNode = null;
let exitNode = null;
let laserMesh = null;
let laserGlow = null;
let boss = null;
let bossMarker = null;
let bossHealth = 3;
let muted = false;
let toastTimeout = 0;
let audioContext = null;
let masterGain = null;
let musicTimer = null;
let musicStep = 0;
let joystickVector = new THREE.Vector2();
let joystickActive = false;
const keys = new Set();
const bounds = { minX: -12.15, maxX: 12.15, minZ: -9.15, maxZ: 9.15 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ui = {
  health: $('#health'),
  shiftTime: $('#shift-time'),
  actLabel: $('#act-label'),
  missionTitle: $('#mission-title'),
  missionCopy: $('#mission-copy'),
  progressFill: $('#progress-fill'),
  progressValue: $('#progress-value'),
  wayfinderArrow: $('#wayfinder-arrow'),
  wayfinderTarget: $('#wayfinder-target'),
  wayfinderDistance: $('#wayfinder-distance'),
  toast: $('#toast'),
  toastCopy: $('#toast-copy'),
  actionPrompt: $('#action-prompt'),
  actionCopy: $('#action-copy'),
  actionKey: $('#action-key'),
  actionButtonLabel: $('#action-button small'),
  dashButton: $('#dash-button'),
  dashButtonLabel: $('#dash-button-label'),
  dashStatus: $('#dash-status'),
  bossStatus: $('#boss-status'),
  bossHealthFill: $('#boss-health-fill'),
  overlay: $('#modal-backdrop'),
  modalEyebrow: $('#modal-eyebrow'),
  modalTitle: $('#modal-title'),
  modalBody: $('#modal-body'),
  modalExtra: $('#modal-extra'),
  modalControls: $('#modal-controls'),
  modalActions: $('#modal-actions')
};

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 760 ? 1.45 : 1.7));
  renderer.setSize(width, height, false);
  const aspect = width / Math.max(1, height);
  const viewHeight = width < 760 ? 19 : 17.5;
  camera.left = -viewHeight * aspect * 0.5;
  camera.right = viewHeight * aspect * 0.5;
  camera.top = viewHeight * 0.5;
  camera.bottom = -viewHeight * 0.5;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize, { passive: true });
resize();

function disposeGroup(group) {
  const cachedMaterials = new Set(materialCache.values());
  group.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of materials) {
        if (cachedMaterials.has(mat)) continue;
        if (mat.map) mat.map.dispose();
        mat.dispose();
      }
    }
  });
  group.clear();
}

function addFloorAndRoom() {
  box(levelGroup, 0, -0.48, 0, 27, 0.62, 20.7, '#091922', { castShadow: false });
  if (!roomFloorMaterial) {
    const tileSize = 48;
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 27 * tileSize;
    floorCanvas.height = 21 * tileSize;
    const context = floorCanvas.getContext('2d');
    for (let x = 0; x < 27; x += 1) {
      for (let z = 0; z < 21; z += 1) {
        const tone = floorColors[(Math.abs((x - 13) * 3 + (z - 10) * 5) + (x > 13 ? 1 : 0)) % floorColors.length];
        const px = x * tileSize;
        const py = z * tileSize;
        context.fillStyle = tone;
        context.fillRect(px, py, tileSize, tileSize);
        context.fillStyle = 'rgba(3, 12, 17, .32)';
        context.fillRect(px, py + tileSize - 2, tileSize, 2);
        context.fillRect(px + tileSize - 2, py, 2, tileSize);
        if ((x + z) % 7 === 0) {
          context.fillStyle = 'rgba(115, 245, 208, .2)';
          context.fillRect(px + 5, py + 5, 3, 3);
        }
      }
    }
    const texture = new THREE.CanvasTexture(floorCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    roomFloorMaterial = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92, metalness: 0.02 });
    materialCache.set('__roomFloorMaterial', roomFloorMaterial);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(27, 21), roomFloorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.145, 0);
  floor.receiveShadow = true;
  levelGroup.add(floor);

  const railMat = material('#42cfae', { emissive: '#1aa88e', emissiveIntensity: 0.38, roughness: 0.4 });
  for (const x of [-13.25, 13.25]) {
    const rail = box(levelGroup, x, 0.28, 0, 0.2, 0.58, 20.5, '#183a42', { castShadow: false });
    box(levelGroup, x, 0.61, 0, 0.055, 0.055, 20.2, '#42cfae', { material: railMat, castShadow: false });
    box(levelGroup, x, 0.2, 0, 0.29, 0.9, 0.1, '#16404a', { castShadow: false }).rotation.y = Math.PI / 2;
  }
  for (const z of [-10.15, 10.15]) {
    box(levelGroup, 0, 0.28, z, 26.55, 0.58, 0.22, '#183a42', { castShadow: false });
    box(levelGroup, 0, 0.61, z, 26.25, 0.055, 0.055, '#42cfae', { material: railMat, castShadow: false });
  }

  // A porthole to the outside, where the Sun has put up an out-of-office reply.
  const porthole = new THREE.Group();
  porthole.position.set(8.7, 3.1, -9.78);
  levelGroup.add(porthole);
  const planet = sphere(porthole, 0, 0, 0, 1.28, 1.28, 0.38, '#eb926f', { materialOptions: { roughness: 0.55, emissive: '#78394e', emissiveIntensity: 0.25 } });
  planet.rotation.z = -0.2;
  const planetStripe = box(porthole, 0, 0.22, 0.33, 1.95, 0.13, 0.08, '#ffc77b', { materialOptions: { emissive: '#d97b47', emissiveIntensity: 0.8 } });
  planetStripe.rotation.z = -0.25;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.11, 10, 48), material('#61e4cf', { metalness: 0.55, emissive: '#238f8b', emissiveIntensity: 0.6 }));
  rim.position.z = 0.42;
  porthole.add(rim);
  const portholeLight = new THREE.PointLight('#fd9f78', 7, 9, 2);
  portholeLight.position.set(0, 0, 1.2);
  porthole.add(portholeLight);
  floaters.push({ mesh: planet, baseY: 0, phase: 1.5, bob: 0.035, spin: 0.06 });

  // A pair of impossible little filing moons make the office feel pleasantly too large.
  for (let i = 0; i < 17; i += 1) {
    const star = sphere(levelGroup, (Math.random() - 0.5) * 25, 5.2 + Math.random() * 5, (Math.random() - 0.5) * 18, 0.035 + Math.random() * 0.035, 0.035 + Math.random() * 0.035, 0.035 + Math.random() * 0.035, i % 3 === 0 ? '#ffd879' : '#8be9d2', {
      materialOptions: { emissive: i % 3 === 0 ? '#d38c37' : '#3f9f92', emissiveIntensity: 0.7 }
    });
    floaters.push({ mesh: star, baseY: star.position.y, phase: i * 0.71, bob: 0.11, spin: 0.12 });
  }
}

function addObstacle(x, z, width, depth, color = '#36505a', height = 1.35) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  levelGroup.add(root);
  box(root, 0, height / 2, 0, width, height, depth, color, { materialOptions: { roughness: 0.67 } });
  box(root, 0, height + 0.035, 0, width + 0.08, 0.07, depth + 0.08, '#7ce9ce', {
    materialOptions: { emissive: '#2a9e8a', emissiveIntensity: 0.55, roughness: 0.42 }
  });
  const light = box(root, 0, height + 0.15, depth / 2 + 0.06, Math.min(0.7, width * 0.55), 0.06, 0.035, '#f9c979', {
    materialOptions: { emissive: '#d08542', emissiveIntensity: 1.1 }
  });
  light.castShadow = false;
  obstacles.push({ minX: x - width / 2 - 0.08, maxX: x + width / 2 + 0.08, minZ: z - depth / 2 - 0.08, maxZ: z + depth / 2 + 0.08 });
  return root;
}

function addDesk(x, z, accent = '#e5b879') {
  const desk = new THREE.Group();
  desk.position.set(x, 0, z);
  levelGroup.add(desk);
  const wood = material('#674f48', { roughness: 0.74 });
  const darkWood = material('#3e4144', { roughness: 0.68 });
  box(desk, 0, 0.68, 0, 2.15, 0.18, 1.48, '#755f52', { material: wood });
  for (const dx of [-0.88, 0.88]) {
    for (const dz of [-0.54, 0.54]) box(desk, dx, 0.32, dz, 0.12, 0.65, 0.12, '#66534d', { material: darkWood });
  }
  box(desk, 0, 0.82, -0.15, 0.95, 0.11, 0.55, '#263e47', { materialOptions: { roughness: 0.45 } });
  box(desk, 0, 1.19, -0.33, 0.79, 0.66, 0.11, '#1d333b', { materialOptions: { roughness: 0.5 } });
  box(desk, 0, 1.2, -0.266, 0.65, 0.49, 0.022, '#234a50', {
    materialOptions: { emissive: '#318b80', emissiveIntensity: 0.42, roughness: 0.4 }
  });
  box(desk, -0.48, 1.2, -0.24, 0.23, 0.038, 0.025, accent, { materialOptions: { emissive: accent, emissiveIntensity: 0.45 } });
  box(desk, -0.43, 1.09, -0.24, 0.32, 0.024, 0.025, '#84b2a7', { materialOptions: { emissive: '#3e8075', emissiveIntensity: 0.35 } });
  cylinder(desk, 0.76, 0.9, 0.35, 0.14, 0.12, 0.28, '#d98d68', 10);
  cylinder(desk, 0.76, 1.05, 0.35, 0.09, 0.1, 0.035, '#fff0d3', 10);
  box(desk, -0.64, 0.82, 0.38, 0.48, 0.07, 0.55, '#e8d4a0', { materialOptions: { roughness: 0.98 } }).rotation.y = -0.1;
  const pen = cylinder(desk, -0.89, 0.93, 0.38, 0.025, 0.025, 0.42, '#75e7c7', 7);
  pen.rotation.z = -0.24;
  obstacles.push({ minX: x - 1.14, maxX: x + 1.14, minZ: z - 0.84, maxZ: z + 0.84 });
  return desk;
}

function makeLabel(parent, text, color = '#71f1ce') {
  const canvasLabel = document.createElement('canvas');
  canvasLabel.width = 512;
  canvasLabel.height = 128;
  const ctx = canvasLabel.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(5, 19, 26, .93)';
  ctx.beginPath();
  ctx.roundRect(11, 12, 490, 104, 22);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = '700 31px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), 256, 65, 455);
  const texture = new THREE.CanvasTexture(canvasLabel);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.44), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  sign.position.set(0, 1.47, 0.57);
  parent.add(sign);
  return sign;
}

function createPageVisual(color = '#f6dfaa') {
  const page = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.61, 0.78), material(color, { roughness: 0.91, side: THREE.DoubleSide, emissive: '#6f5430', emissiveIntensity: 0.12 }));
  paper.position.z = 0.015;
  page.add(paper);
  for (let i = 0; i < 3; i += 1) {
    box(page, 0, 0.17 - i * 0.17, 0.033, 0.37 - (i % 2) * 0.06, 0.018, 0.012, '#b48f61', { castShadow: false, receiveShadow: false });
  }
  const fold = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.12, 4), material('#d6bd8b'));
  fold.position.set(0.245, 0.29, 0.03);
  fold.rotation.z = -Math.PI / 4;
  page.add(fold);
  return page;
}

function addCollectible(x, z, index) {
  const root = new THREE.Group();
  root.position.set(x, 1.12, z);
  levelGroup.add(root);
  const color = index % 2 === 0 ? '#f6dfaa' : '#f8c898';
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.42, 3.45, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffd879', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
  );
  beacon.position.set(0, -0.07, 0);
  root.add(beacon);
  const page = createPageVisual(color);
  page.rotation.z = (index % 2 ? -1 : 1) * 0.12;
  root.add(page);
  addGlow(root, 0, -0.96, 0, 0.85, '#ffd879', 0.14);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 7, 32), material('#ffd879', { emissive: '#d89b37', emissiveIntensity: 1.3 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.92;
  root.add(ring);
  collectibles.push({ group: root, x, z, collected: false, phase: index * 1.3, ring });
  floaters.push({ mesh: root, baseY: 1.12, phase: index * 1.3, bob: 0.21, spin: 0.22 });
}

function addDeskBeacon(x, z, label, color) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  levelGroup.add(root);
  cylinder(root, 0, 0.2, 0, 0.76, 0.86, 0.4, '#243c42', 12);
  cylinder(root, 0, 0.46, 0, 0.72, 0.72, 0.14, '#46615d', 12);
  cylinder(root, 0, 0.56, 0, 0.58, 0.62, 0.08, color, 12, { materialOptions: { emissive: color, emissiveIntensity: 0.6 } });
  const top = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.055, 8, 32), material(color, { emissive: color, emissiveIntensity: 1.1 }));
  top.rotation.x = Math.PI / 2;
  top.position.y = 0.62;
  root.add(top);
  cylinder(root, 0, 0.9, 0, 0.1, 0.1, 0.6, '#526b69', 8);
  const light = sphere(root, 0, 1.24, 0, 0.16, 0.16, 0.16, color, { materialOptions: { emissive: color, emissiveIntensity: 1.7 } });
  light.material.color.set(color);
  light.material.emissive.set(color);
  light.material.emissiveIntensity = 1.7;
  const sign = makeLabel(root, label, color);
  sign.position.set(0, 1.61, 0.67);
  const glow = addGlow(root, 0, 0.015, 0, 1.24, color, 0.08);
  return { group: root, x, z, color, light, top, glow, done: false, label };
}

function addTrayNode(x, z) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  levelGroup.add(root);
  box(root, 0, 0.36, 0, 1.8, 0.72, 1.15, '#364d53');
  box(root, 0, 0.76, 0, 1.9, 0.13, 1.25, '#6d7768');
  const edge = box(root, 0, 0.84, 0, 1.78, 0.035, 1.12, '#69ead0', { materialOptions: { emissive: '#259c88', emissiveIntensity: 0.75 } });
  edge.castShadow = false;
  const page = createPageVisual('#e6f4d0');
  page.position.set(0, 1.2, 0);
  page.rotation.z = 0.1;
  root.add(page);
  const label = makeLabel(root, 'INTAKE', '#73f5d0');
  label.position.set(0, 1.67, 0.65);
  addGlow(root, 0, 0.02, 0, 1.5, '#73f5d0', 0.1);
  floaters.push({ mesh: page, baseY: 1.2, phase: 0.4, bob: 0.1, spin: 0.08 });
  return { group: root, x, z, page };
}

function addExit(x, z, label, color = '#65edc9') {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  levelGroup.add(root);
  box(root, -0.62, 1.05, 0, 0.18, 2.1, 0.36, '#34515a');
  box(root, 0.62, 1.05, 0, 0.18, 2.1, 0.36, '#34515a');
  box(root, 0, 2.04, 0, 1.43, 0.2, 0.38, '#34515a');
  const door = box(root, 0, 0.96, -0.12, 1.08, 1.68, 0.12, '#142932', { materialOptions: { emissive: '#113c3a', emissiveIntensity: 0.28 } });
  door.material.color.set('#142932');
  door.material.emissive.set('#113c3a');
  door.material.emissiveIntensity = 0.28;
  box(root, 0.34, 0.98, -0.035, 0.045, 0.13, 0.04, '#ffd879', { materialOptions: { emissive: '#e8a648', emissiveIntensity: 0.8 } });
  const topLight = box(root, 0, 2.22, 0, 0.68, 0.07, 0.28, color, { materialOptions: { emissive: color, emissiveIntensity: 1.4 } });
  topLight.material.color.set(color);
  topLight.material.emissive.set(color);
  topLight.material.emissiveIntensity = 1.4;
  const sign = makeLabel(root, label, color);
  sign.position.set(0, 2.6, 0.23);
  addGlow(root, 0, 0.02, 0, 1.35, color, 0.12);
  return { group: root, x, z, door, topLight, color, unlocked: false };
}

function createPlayer() {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.49, 24), new THREE.MeshBasicMaterial({ color: '#06141a', transparent: true, opacity: 0.48, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);
  const torsoMat = material('#42cfae', { roughness: 0.54, emissive: '#126b5c', emissiveIntensity: 0.14 });
  const headMat = material('#e9c79d', { roughness: 0.8 });
  const bagMat = material('#c97f57', { roughness: 0.72 });
  const legMat = material('#345c62', { roughness: 0.75 });
  const torso = box(root, 0, 0.78, 0, 0.57, 0.68, 0.43, '#42cfae', { material: torsoMat });
  const head = sphere(root, 0, 1.48, 0.02, 0.4, 0.37, 0.36, '#e9c79d', { material: headMat });
  const eyeWhiteMat = material('#fff8e4', { roughness: 0.46 });
  const eyeMat = material('#102b34', { roughness: 0.36 });
  for (const x of [-0.14, 0.14]) {
    sphere(root, x, 1.5, 0.325, 0.09, 0.105, 0.052, '#fff8e4', { material: eyeWhiteMat });
    sphere(root, x + 0.018, 1.49, 0.368, 0.045, 0.061, 0.033, '#102b34', { material: eyeMat });
  }
  const smile = box(root, 0, 1.31, 0.36, 0.12, 0.025, 0.018, '#965e49', { castShadow: false, receiveShadow: false });
  smile.rotation.z = -0.06;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 4), material('#f4d379', { roughness: 0.72 }));
  hat.position.set(0, 1.79, 0.01);
  hat.rotation.y = Math.PI / 4;
  hat.rotation.z = 0.15;
  hat.castShadow = true;
  root.add(hat);
  box(root, 0, 0.83, 0.228, 0.12, 0.32, 0.035, '#f48468', { materialOptions: { emissive: '#a43b38', emissiveIntensity: 0.18 } }).rotation.z = 0.04;
  box(root, 0.43, 0.74, -0.03, 0.26, 0.43, 0.34, '#c97f57', { material: bagMat });
  box(root, 0.43, 0.96, 0.0, 0.16, 0.045, 0.36, '#f4d379', { materialOptions: { emissive: '#bd8441', emissiveIntensity: 0.45 } });
  const leftLeg = box(root, -0.17, 0.25, 0, 0.18, 0.34, 0.2, '#345c62', { material: legMat });
  const rightLeg = box(root, 0.17, 0.25, 0, 0.18, 0.34, 0.2, '#345c62', { material: legMat });
  box(root, -0.17, 0.075, 0.075, 0.25, 0.12, 0.35, '#253944', { materialOptions: { roughness: 0.75 } });
  box(root, 0.17, 0.075, 0.075, 0.25, 0.12, 0.35, '#253944', { materialOptions: { roughness: 0.75 } });
  root.userData.shadow = shadow;
  playerParts = { torso, head, leftLeg, rightLeg, torsoMat, carried: null };
  return root;
}

function createPrinterEnemy(x, z, path, type = 'printer', speed = 1.5, aggro = 6.4) {
  const root = new THREE.Group();
  levelGroup.add(root);
  const isClip = type === 'clip';
  const bodyMat = material(isClip ? '#f09f74' : '#59747a', { roughness: 0.5, emissive: isClip ? '#6d3029' : '#172d35', emissiveIntensity: 0.22, metalness: isClip ? 0.14 : 0.28 });
  if (isClip) {
    const body = sphere(root, 0, 0.88, 0, 0.42, 0.36, 0.36, '#f09f74', { material: bodyMat });
    body.scale.set(0.42, 0.34, 0.38);
    const clip = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 7, 20, Math.PI * 1.55), material('#d8e6d9', { metalness: 0.78, roughness: 0.27 }));
    clip.position.set(0, 1.0, -0.03);
    clip.rotation.z = Math.PI * 0.2;
    root.add(clip);
    box(root, 0.04, 0.58, -0.06, 0.38, 0.22, 0.28, '#f6d69d', { materialOptions: { roughness: 0.68 } });
    const eyeZ = 0.31;
    sphere(root, -0.13, 0.91, eyeZ, 0.09, 0.1, 0.05, '#fff4db');
    sphere(root, 0.13, 0.91, eyeZ, 0.09, 0.1, 0.05, '#fff4db');
    sphere(root, -0.11, 0.9, eyeZ + 0.04, 0.044, 0.06, 0.027, '#202d37');
    sphere(root, 0.15, 0.9, eyeZ + 0.04, 0.044, 0.06, 0.027, '#202d37');
  } else {
    box(root, 0, 0.66, 0, 1.12, 0.76, 0.94, '#59747a', { material: bodyMat });
    box(root, 0, 1.08, -0.03, 0.76, 0.16, 0.72, '#b7c9ba', { materialOptions: { roughness: 0.88 } });
    box(root, 0, 1.24, -0.03, 0.6, 0.08, 0.7, '#f2e7c8', { materialOptions: { emissive: '#827a5d', emissiveIntensity: 0.12 } });
    box(root, 0, 0.73, 0.489, 0.73, 0.16, 0.035, '#263a42', { materialOptions: { roughness: 0.44 } });
    const eyeMat = material('#d9f1dc', { emissive: '#5cb79e', emissiveIntensity: 0.6 });
    sphere(root, -0.18, 0.76, 0.526, 0.09, 0.06, 0.027, '#d9f1dc', { material: eyeMat });
    sphere(root, 0.18, 0.76, 0.526, 0.09, 0.06, 0.027, '#d9f1dc', { material: eyeMat });
    sphere(root, -0.16, 0.76, 0.555, 0.035, 0.04, 0.02, '#1c3339');
    sphere(root, 0.2, 0.76, 0.555, 0.035, 0.04, 0.02, '#1c3339');
    const alert = sphere(root, 0, 1.42, 0, 0.12, 0.12, 0.12, '#ff6977', { materialOptions: { emissive: '#ff374e', emissiveIntensity: 2 } });
    alert.userData.enemyAlert = true;
    const wheelMat = material('#192b33', { metalness: 0.25, roughness: 0.6 });
    for (const wx of [-0.38, 0.38]) {
      const wheel = cylinder(root, wx, 0.22, 0.04, 0.15, 0.15, 0.19, '#192b33', 10, { material: wheelMat });
      wheel.rotation.z = Math.PI / 2;
    }
  }
  const shadow = addGlow(root, 0, 0.015, 0, isClip ? 0.85 : 1.1, isClip ? '#ff8b76' : '#e15f70', 0.095);
  root.position.set(x, 0, z);
  enemies.push({ group: root, x, z, path: path.map((p) => ({ x: p[0], z: p[1] })), waypoint: 0, speed, aggro, type, stun: 0, hitCooldown: 0, phase: Math.random() * 6.28, shadow });
}

function createBoss() {
  const root = new THREE.Group();
  root.position.set(0, 0, -6.5);
  levelGroup.add(root);
  const suitMat = material('#59405c', { roughness: 0.57, emissive: '#3b193d', emissiveIntensity: 0.22 });
  suitMat.color.set('#59405c');
  suitMat.emissive.set('#3b193d');
  suitMat.emissiveIntensity = 0.22;
  const faceMat = material('#e7c39e', { roughness: 0.82 });
  box(root, 0, 0.85, 0, 1.45, 1.55, 1.0, '#59405c', { material: suitMat });
  box(root, 0, 0.71, 0.525, 0.23, 0.52, 0.045, '#f27870', { materialOptions: { emissive: '#873e4d', emissiveIntensity: 0.22 } });
  sphere(root, 0, 2.03, 0.06, 0.71, 0.66, 0.57, '#e7c39e', { material: faceMat });
  box(root, 0, 2.55, -0.02, 1.45, 0.19, 1.05, '#293d47');
  box(root, 0, 2.69, -0.02, 0.82, 0.12, 0.74, '#f0d182', { materialOptions: { emissive: '#bd8746', emissiveIntensity: 0.42 } });
  for (const x of [-0.24, 0.24]) {
    sphere(root, x, 2.12, 0.53, 0.11, 0.105, 0.05, '#fff1d1');
    sphere(root, x + 0.02, 2.1, 0.57, 0.052, 0.062, 0.035, '#382c38');
  }
  box(root, 0, 1.85, 0.59, 0.2, 0.035, 0.025, '#9d6257', { castShadow: false });
  const armLeft = box(root, -0.92, 0.88, 0.02, 0.3, 0.87, 0.38, '#684966');
  const armRight = box(root, 0.92, 0.88, 0.02, 0.3, 0.87, 0.38, '#684966');
  armLeft.rotation.z = -0.18;
  armRight.rotation.z = 0.18;
  cylinder(root, 1.02, 0.38, 0.26, 0.16, 0.19, 0.27, '#413348', 10);
  const stamp = box(root, 1.02, 0.17, 0.26, 0.52, 0.15, 0.5, '#f06e72', { materialOptions: { emissive: '#bd3548', emissiveIntensity: 0.55 } });
  stamp.rotation.y = -0.2;
  const desk = box(root, 0, 0.57, 0.92, 3.7, 0.3, 1.35, '#775a4c', { materialOptions: { roughness: 0.64 } });
  box(root, 0, 0.41, 1.45, 0.17, 0.54, 0.17, '#453a3d');
  box(root, -1.5, 0.82, 1.14, 0.62, 0.11, 0.35, '#b19b7c', { materialOptions: { roughness: 0.9 } });
  const nameplate = box(root, 0, 0.76, 1.61, 1.25, 0.18, 0.055, '#d8b27f', { materialOptions: { emissive: '#79543c', emissiveIntensity: 0.25 } });
  nameplate.rotation.x = -0.12;
  const shadow = addGlow(root, 0, 0.02, 0.3, 2.9, '#e16c85', 0.12);

  const marker = new THREE.Group();
  levelGroup.add(marker);
  const circleFill = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), new THREE.MeshBasicMaterial({ color: '#ff716d', transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false }));
  circleFill.rotation.x = -Math.PI / 2;
  circleFill.position.y = 0.055;
  marker.add(circleFill);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.075, 8, 56), new THREE.MeshBasicMaterial({ color: '#ffd879', transparent: true, opacity: 0.9 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  marker.add(ring);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(25, 0.06, 0.62), new THREE.MeshBasicMaterial({ color: '#ffcf79', transparent: true, opacity: 0.85 }));
  stripe.position.y = 0.07;
  marker.add(stripe);
  marker.visible = false;

  bossMarker = { group: marker, circleFill, ring, stripe };
  boss = { group: root, x: 0, z: -6.5, mode: 'waiting', timer: 0, attackIndex: 0, attackType: 'stamp', targetX: 0, targetZ: 0, health: 3, suitMat, armLeft, armRight, shadow };
}

function addLaser() {
  laserMesh = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.085, 0.27), new THREE.MeshBasicMaterial({ color: '#f7c96d', transparent: true, opacity: 0.7, depthWrite: false }));
  laserMesh.position.set(0, 0.13, 1.1);
  laserMesh.visible = false;
  levelGroup.add(laserMesh);
  laserGlow = addGlow(levelGroup, 0, 0.035, 1.1, 12, '#ff706c', 0.07);
  laserGlow.visible = false;
  for (const x of [-12.5, 12.5]) {
    const emitter = box(levelGroup, x, 0.45, 1.1, 0.26, 0.8, 0.6, '#344c50');
    cylinder(levelGroup, x, 0.95, 1.1, 0.12, 0.12, 0.22, '#f0bb70', 10, { materialOptions: { emissive: '#bc6e3d', emissiveIntensity: 0.7 } });
    emitter.castShadow = true;
  }
}

function createStage(stageNumber) {
  stage = stageNumber;
  disposeGroup(levelGroup);
  disposeGroup(effectGroup);
  levelGroup = new THREE.Group();
  effectGroup = new THREE.Group();
  scene.add(levelGroup, effectGroup);
  obstacles = [];
  collectibles = [];
  pads = [];
  enemies = [];
  particles = [];
  floaters = [];
  trayNode = null;
  exitNode = null;
  laserMesh = null;
  laserGlow = null;
  boss = null;
  bossMarker = null;
  collectedPages = 0;
  hasForm = false;
  stampedCount = 0;
  stageSeconds = 0;
  invulnerable = 0;
  dashCooldown = 0;
  dashTimer = 0;
  health = MAX_HEALTH;
  bossHealth = 3;
  if (playerParts.carried) {
    player.remove(playerParts.carried);
    playerParts.carried = null;
  }

  addFloorAndRoom();
  if (!player) {
    player = createPlayer();
    scene.add(player);
  }

  if (stageNumber === 1) {
    addDesk(-5.4, -2.7, '#ff9c73');
    addDesk(5.1, -2.7, '#80d8b9');
    addDesk(-5.4, 3.1, '#f1c873');
    addDesk(5.1, 3.1, '#b69bff');
    addObstacle(0, -3.2, 1.75, 1.6, '#314952', 1.5);
    exitNode = addExit(0, -8.45, 'OUTBOX / 09');
    [[-10, -6.5], [10, -6.5], [-10, 6.2], [10, 6.2]].forEach((p, index) => addCollectible(p[0], p[1], index));
    createPrinterEnemy(-10.2, 0.1, [[-10.2, 0.1], [-9.7, -3.8], [-10.1, -7.5], [10.1, -7.5], [10.2, 0], [10.2, 7.3], [-9.8, 7.3]], 'printer', 1.22, 5.7);
    player.position.set(0, 0, 7.55);
  } else if (stageNumber === 2) {
    addDesk(-6.5, -1.7, '#ff9c73');
    addDesk(6.5, -1.7, '#82dfc4');
    addObstacle(0, 3.2, 2.8, 1.05, '#344d55', 1.4);
    addObstacle(-9.7, 3.7, 1.1, 1.6, '#3e4a55', 1.2);
    addObstacle(9.7, 3.7, 1.1, 1.6, '#3e4a55', 1.2);
    trayNode = addTrayNode(0, 7.1);
    pads = [
      addDeskBeacon(-9.1, -5.35, '01 · EVIDENCE', '#6ee6cc'),
      addDeskBeacon(0, -6.4, '02 · NOT MINE', '#ffd879'),
      addDeskBeacon(9.1, -5.35, '03 · APPROVED', '#ff8991')
    ];
    exitNode = addExit(0, -8.55, 'OUTBOX / FINAL', '#b69bff');
    createPrinterEnemy(-9.5, 0.1, [[-9.5, 0.1], [-9.5, -4.4], [-4.3, -4.4], [-4.3, 5.8], [-9.5, 5.8]], 'clip', 1.42, 6.0);
    createPrinterEnemy(9.4, -0.3, [[9.4, -0.3], [9.4, -4.4], [4.1, -4.4], [4.1, 5.7], [9.4, 5.7]], 'clip', 1.35, 6.0);
    addLaser();
    player.position.set(0, 0, 8.15);
  } else {
    addObstacle(-8.8, 0.3, 1.7, 2.5, '#344851', 1.2);
    addObstacle(8.8, 0.3, 1.7, 2.5, '#344851', 1.2);
    addObstacle(-5.6, 5.2, 2.3, 1.05, '#344851', 1.05);
    addObstacle(5.6, 5.2, 2.3, 1.05, '#344851', 1.05);
    createBoss();
    player.position.set(0, 0, 7.35);
  }

  player.position.y = 0;
  player.rotation.set(0, 0, 0);
  player.visible = true;
  playerMove.set(0, 0);
  lastMove.set(0, -1);
  updateHUD();
  if (stageNumber === 3) updateBossHealth();
}

function addModalButton(label, callback, className = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', callback);
  ui.modalActions.append(button);
  return button;
}

function showModal({ eyebrow, title, titleHTML, body, extra = '', controls = '', buttons = [], modalState = 'story' }) {
  state = modalState;
  ui.modalEyebrow.textContent = eyebrow;
  if (titleHTML) ui.modalTitle.innerHTML = titleHTML;
  else ui.modalTitle.textContent = title;
  ui.modalBody.textContent = body;
  ui.modalExtra.textContent = extra;
  ui.modalControls.textContent = controls;
  ui.modalControls.hidden = !controls;
  ui.modalActions.replaceChildren();
  for (const button of buttons) addModalButton(button.label, button.onClick, button.className || '');
  ui.overlay.classList.remove('hidden');
}

function hideModal() {
  ui.overlay.classList.add('hidden');
  state = 'playing';
}

function showEndingArchive() {
  const entries = {
    fridays: 'FILED / FRIDAYS OFF — Golden-hour sunsets, no inbox, and the Moon’s new podcast.',
    promotion: 'FILED / THE CIRCLE OF MANAGEMENT — Seven billion meetings later, the Sun resigns again.',
    replyall: 'FILED / REPLY ALL DELETED — One tasteful supernova and a peaceful global nap.'
  };
  const contents = ENDING_IDS.map((id) => endingArchive.includes(id)
    ? entries[id]
    : 'SEALED / OUTCOME UNKNOWN — Complete a shift to retrieve this file.');
  showModal({
    eyebrow: 'PERSONNEL RECORDS / CONFIDENTIAL-ISH',
    title: 'The ending archive',
    body: 'Three possible outcomes were filed. The universe has requested one copy of each, in triplicate.',
    extra: contents.join('\n\n'),
    buttons: [{ label: 'BACK TO CLOCK-IN', className: 'secondary', onClick: showIntro }],
    modalState: 'story'
  });
}

function showIntro() {
  const recordLine = bestShiftSeconds === null
    ? 'PERSONNEL RECORD / NO PREVIOUS SURVIVORS'
    : `PERSONAL BEST / ${formatShift(bestShiftSeconds)}`;
  const touchControls = window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 760px)').matches;
  const buttons = [{ label: 'CLOCK IN  /  BEGIN SHIFT', onClick: () => { hideModal(); startMusic(); showToast('Your badge works. The elevator does not. You are already learning.'); } }];
  if (endingArchive.length > 0) {
    buttons.push({ label: `ENDING ARCHIVE  /  ${endingArchive.length} OF 3`, className: 'secondary', onClick: showEndingArchive });
  }
  showModal({
    eyebrow: 'A COSMIC TEMPORARY ASSIGNMENT',
    titleHTML: 'THE LAST SHIFT<br><em>AT THE END OF THE WORLD</em>',
    body: 'The Sun has resigned. HR has forwarded its two-week notice to a printer that only speaks in legalese. Your badge says TEMP; reality says TODAY.',
    extra: `Recover the missing paperwork, survive three thrilling departments, and stop Regional Management from making Monday permanent.\n${recordLine}\nENDING ARCHIVE / ${endingArchive.length} OF 3`,
    controls: touchControls ? 'MOVE / JOYSTICK     DASH / DASH BUTTON     INTERACT / USE BUTTON' : 'MOVE / WASD OR ARROWS     DASH / SHIFT OR SPACE     INTERACT / E',
    buttons,
    modalState: 'story'
  });
}

function showChapterTwo() {
  showModal({
    eyebrow: 'SHIFT 02 / COMPLIANCE',
    title: 'The form must be stamped in order.',
    body: 'The pages have assembled themselves into Form 8-B: Notice of Solar Resignation (Allegedly). Take it to each glowing desk in sequence, then feed it to the outbox.',
    extra: 'Your route is printed on the form. The paperclips have formed a union and are currently ignoring the dress code.',
    buttons: [{ label: 'PICK UP THE FORM', onClick: () => { hideModal(); showToast('A paperclip has requested to speak to your manager. You are the manager.'); } }],
    modalState: 'story'
  });
}

function showChapterThree() {
  showModal({
    eyebrow: 'SHIFT 03 / PERFORMANCE REVIEW',
    title: 'Regional Management would like a word.',
    body: 'The Regional Manager has entered the arena. He has three attacks, four calendars, and absolutely no direct reports who like him.',
    extra: 'Watch the floor: gold means MOVE. When his stamp gets stuck and he starts checking the ink, get close and press E to counter-stamp.',
    buttons: [{ label: 'REQUEST A BRIEF EXTENSION', onClick: () => { hideModal(); if (boss && boss.mode === 'waiting') startBossAttack(); showToast('Extension denied. He has, however, opened a 90-minute meeting about it.'); } }],
    modalState: 'story'
  });
}

function showGameOver() {
  const location = stage === 1 ? 'Recovery' : stage === 2 ? 'Compliance' : 'Performance Review';
  showModal({
    eyebrow: 'PERSONNEL FILE / TEMPORARILY INCOMPLETE',
    title: 'Your shift has been put on hold.',
    body: 'You are not dead. You have been placed in a meeting that could have been an email.',
    extra: `Chapter checkpoint: ${location}. Your badge is still warm, and the universe has not noticed the paperwork is missing.`,
    buttons: [
      { label: 'RETRY THIS CHAPTER', onClick: () => { createStage(stage); hideModal(); if (stage === 3 && boss) startBossAttack(); showToast('Welcome back. The printer has no memory of your previous performance.'); } },
      { label: 'RESTART THE SHIFT', className: 'secondary', onClick: () => { shiftSeconds = 0; createStage(1); showIntro(); } }
    ],
    modalState: 'gameover'
  });
}

function showEndingChoices() {
  showModal({
    eyebrow: 'CONGRATULATIONS / PLEASE SELECT AN OUTCOME',
    title: 'The end of the world has been postponed.',
    body: 'The Manager is down. The paperwork is complete. There is only one box left to tick, and this one has consequences for everybody.',
    extra: `SHIFT DURATION  ${formatShift(shiftSeconds)}     ·     VITALITY  ${health}/${MAX_HEALTH}${bestShiftSeconds === null ? '' : `\nPERSONAL BEST  ${formatShift(bestShiftSeconds)}`}\nENDINGS FILED  ${endingArchive.length}/3`,
    buttons: [
      { label: '01  /  GIVE THE SUN FRIDAYS OFF', className: 'choice', onClick: () => finishEnding('fridays') },
      { label: '02  /  PROMOTE THE SUN TO MANAGER', className: 'choice', onClick: () => finishEnding('promotion') },
      { label: '03  /  DELETE “REPLY ALL”', className: 'choice', onClick: () => finishEnding('replyall') }
    ],
    modalState: 'ending'
  });
}

function finishEnding(choice) {
  const endings = {
    fridays: {
      title: 'FRIDAYS ARE NOW A SOLAR HOLIDAY.',
      body: 'Every Friday, Earth gets a golden-hour sunset and no inbox. The Sun starts a pottery class. The Moon starts a podcast called Half-Light. Your exit interview is scheduled for yesterday.',
      extra: 'ENDING UNLOCKED  /  WORK-LIFE BALANCE, COSMIC EDITION'
    },
    promotion: {
      title: 'THE SUN IS NOW YOUR BOSS.',
      body: 'The Sun is thrilled by its new title and immediately schedules seven billion one-to-ones. Then it sees the calendar and resigns again. This time, the notice is addressed to you.',
      extra: 'ENDING UNLOCKED  /  THE CIRCLE OF MANAGEMENT'
    },
    replyall: {
      title: 'THE UNIVERSE HAS FOUND PEACE.',
      body: 'The Sun keeps its job, but the reply-all button vanishes in a small, tasteful supernova. Earth celebrates with a global nap. Your inbox is now just one message: “Thanks!”',
      extra: 'ENDING UNLOCKED  /  THE MOST POWERFUL BUTTON IN EXISTENCE'
    }
  }[choice];
  const isNewEnding = fileEnding(choice);
  const isNewRecord = bestShiftSeconds === null || shiftSeconds < bestShiftSeconds;
  if (isNewRecord) {
    bestShiftSeconds = shiftSeconds;
    try {
      window.localStorage?.setItem(BEST_TIME_KEY, String(shiftSeconds));
    } catch (_) {
      // The record still lasts for this page session when browser storage is disabled.
    }
  }
  playSound('win');
  showModal({
    eyebrow: 'THE UNIVERSE HAS BEEN NOTIFIED',
    title: endings.title,
    body: endings.body,
    extra: `${endings.extra}\n${isNewEnding ? 'NEW ENDING FILED' : 'ENDING ALREADY FILED'}  /  ${endingArchive.length}/3\n${isNewRecord ? 'NEW PERSONAL BEST' : 'PERSONAL BEST'}  /  ${formatShift(bestShiftSeconds)}\nSHIFT COMPLETE  /  ${formatShift(shiftSeconds)}  /  ${health} VITALITY REMAINING`,
    buttons: [{ label: 'START ANOTHER SHIFT', onClick: () => { shiftSeconds = 0; createStage(1); showIntro(); } }],
    modalState: 'complete'
  });
}

function startMusic() {
  try {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioContext = new AudioContextClass();
      masterGain = audioContext.createGain();
      masterGain.gain.value = muted ? 0 : 0.12;
      masterGain.connect(audioContext.destination);
    }
    if (audioContext.state === 'suspended') audioContext.resume();
    if (musicTimer) return;
    const notes = [261.63, 329.63, 392, 493.88, 392, 329.63, 293.66, 369.99, 440, 554.37, 440, 369.99];
    musicTimer = window.setInterval(() => {
      if (!audioContext || muted || state === 'paused') return;
      const root = notes[musicStep % notes.length];
      playNote(root, 0.38, 'triangle', 0.026);
      if (musicStep % 3 === 0) playNote(root / 2, 0.55, 'sine', 0.022);
      musicStep += 1;
    }, 465);
  } catch (error) {
    console.info('Audio is unavailable in this browser session.', error);
  }
}

function playNote(frequency, duration = 0.18, type = 'sine', volume = 0.05, slide = 0) {
  if (!audioContext || !masterGain || muted) return;
  try {
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, frequency), now);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.025);
  } catch (_) {
    // Audio is decorative; gameplay remains fully functional when it is blocked.
  }
}

function playSound(name) {
  if (!audioContext || muted) return;
  const sounds = {
    pickup: [[620, 0.13, 'sine', 0.055, 170], [880, 0.2, 'triangle', 0.036, 120]],
    stamp: [[410, 0.12, 'square', 0.035, -120], [650, 0.18, 'triangle', 0.04, 130]],
    dash: [[240, 0.17, 'sawtooth', 0.022, 240]],
    hit: [[180, 0.23, 'sawtooth', 0.045, -85]],
    boss: [[260, 0.3, 'square', 0.047, -130], [380, 0.36, 'triangle', 0.035, 180]],
    win: [[392, 0.35, 'triangle', 0.04, 100], [523.25, 0.42, 'sine', 0.04, 140], [659.25, 0.54, 'triangle', 0.035, 160]]
  };
  for (const note of sounds[name] || []) playNote(...note);
}

function toggleSound() {
  muted = !muted;
  $('#sound-toggle').textContent = muted ? '♪̸' : '♪';
  $('#sound-toggle').setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  if (audioContext && masterGain) masterGain.gain.setTargetAtTime(muted ? 0 : 0.12, audioContext.currentTime, 0.06);
  if (!muted) startMusic();
  showToast(muted ? 'Sound off. The paperwork is still loud.' : 'Sound on. A tiny orchestra has joined your temp contract.');
}

function showToast(message) {
  ui.toastCopy.textContent = message;
  ui.toast.classList.add('visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => ui.toast.classList.remove('visible'), 2500);
}

function updateHealth() {
  ui.health.innerHTML = '';
  for (let i = 0; i < MAX_HEALTH; i += 1) {
    const heart = document.createElement('span');
    heart.className = i < health ? 'heart-on' : 'heart-off';
    heart.textContent = '♥';
    ui.health.append(heart);
  }
}

function updateBossHealth() {
  ui.bossStatus.hidden = stage !== 3;
  ui.bossHealthFill.style.width = `${Math.max(0, bossHealth / 3) * 100}%`;
}

function getWayfinderTarget() {
  if (!player) return null;
  if (stage === 1) {
    const remaining = collectibles.filter((item) => !item.collected);
    if (remaining.length) {
      const nearest = remaining.reduce((best, item) => {
        const range = distance(player.position.x, player.position.z, item.x, item.z);
        return !best || range < best.range ? { item, range } : best;
      }, null);
      return { x: nearest.item.x, z: nearest.item.z, label: 'RESIGNATION PAGE' };
    }
    return exitNode ? { x: exitNode.x, z: exitNode.z, label: 'OUTBOX / FILE NOTICE' } : null;
  }
  if (stage === 2) {
    if (!hasForm && trayNode) return { x: trayNode.x, z: trayNode.z, label: 'FORM 8-B INTAKE' };
    if (stampedCount < 3 && pads[stampedCount]) {
      return { x: pads[stampedCount].x, z: pads[stampedCount].z, label: `NEXT / ${pads[stampedCount].label.replace(/^\d+ · /, '')}` };
    }
    return exitNode ? { x: exitNode.x, z: exitNode.z, label: 'FINAL OUTBOX' } : null;
  }
  if (boss) return { x: boss.x, z: boss.z + 1.1, label: 'REGIONAL MANAGER' };
  return null;
}

function updateWayfinder() {
  const target = getWayfinderTarget();
  if (!target) return;
  const dx = target.x - player.position.x;
  const dz = target.z - player.position.z;
  const range = Math.hypot(dx, dz);
  const arrows = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
  const sector = (Math.round(Math.atan2(-dz, dx) / (Math.PI / 4)) + 8) % 8;
  ui.wayfinderArrow.textContent = range < 0.65 ? '✦' : arrows[sector];
  ui.wayfinderTarget.textContent = target.label;
  ui.wayfinderDistance.textContent = range < 0.65 ? 'HERE' : `${Math.ceil(range)}M`;
}

function updateHUD() {
  updateHealth();
  ui.bossStatus.hidden = stage !== 3;
  if (stage === 1) {
    ui.actLabel.textContent = 'SHIFT 01 / RECOVERY';
    const complete = collectedPages >= 4;
    ui.missionTitle.textContent = complete ? 'The outbox is that way.' : 'Find the resignation letter';
    ui.missionCopy.textContent = complete ? 'Four pages recovered. The outbox is glowing with suspicious optimism.' : 'The Sun left four very important pages somewhere in this office.';
    ui.progressValue.textContent = `${collectedPages} / 4`;
    ui.progressFill.style.width = `${collectedPages / 4 * 100}%`;
  } else if (stage === 2) {
    ui.actLabel.textContent = 'SHIFT 02 / COMPLIANCE';
    if (!hasForm) {
      ui.missionTitle.textContent = 'Retrieve Form 8-B';
      ui.missionCopy.textContent = 'Pick up the solar resignation form from the glowing intake tray.';
      ui.progressValue.textContent = 'FILE';
      ui.progressFill.style.width = '0%';
    } else if (stampedCount < 3) {
      ui.missionTitle.textContent = 'Stamp it in the correct order';
      ui.missionCopy.textContent = `Next: ${pads[stampedCount]?.label?.replace(/^\d+ · /, '') || 'NOTHING, APPARENTLY'}. The form is judging you.`;
      ui.progressValue.textContent = `${stampedCount} / 3`;
      ui.progressFill.style.width = `${stampedCount / 3 * 100}%`;
    } else {
      ui.missionTitle.textContent = 'Deliver the paperwork';
      ui.missionCopy.textContent = 'All three stamps! Put the form in the outbox before it unionizes.';
      ui.progressValue.textContent = 'READY';
      ui.progressFill.style.width = '100%';
    }
  } else {
    ui.actLabel.textContent = 'SHIFT 03 / PERFORMANCE REVIEW';
    ui.missionTitle.textContent = 'Counter-stamp the manager';
    ui.missionCopy.textContent = 'Dodge his tell. When he is exposed, get close and press E.';
    ui.progressValue.textContent = `${3 - bossHealth} / 3`;
    ui.progressFill.style.width = `${(3 - bossHealth) / 3 * 100}%`;
  }
  updateWayfinder();
}

function showActionPrompt(text) {
  ui.actionCopy.textContent = text;
  ui.actionPrompt.hidden = !text;
  if (ui.actionButtonLabel) ui.actionButtonLabel.textContent = text ? (text.split(' ')[0] || 'USE') : 'USE';
}

function distance(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function findInteractable() {
  if (!player || state !== 'playing') return null;
  if (stage === 1 && exitNode && distance(player.position.x, player.position.z, exitNode.x, exitNode.z) < 2.45) {
    return { type: 'exit', label: collectedPages >= 4 ? 'FILE THE NOTICE' : 'CHECK THE OUTBOX' };
  }
  if (stage === 2) {
    if (!hasForm && trayNode && distance(player.position.x, player.position.z, trayNode.x, trayNode.z) < 2.4) return { type: 'tray', label: 'TAKE THE FORM' };
    if (hasForm && stampedCount < 3) {
      const nearby = pads.map((pad, index) => ({ pad, index, range: distance(player.position.x, player.position.z, pad.x, pad.z) })).filter((item) => item.range < 2.25).sort((a, b) => a.range - b.range)[0];
      if (nearby) return { type: 'pad', index: nearby.index, label: nearby.index === stampedCount ? 'APPLY STAMP' : 'TRY THIS TRAY' };
    }
    if (hasForm && stampedCount >= 3 && exitNode && distance(player.position.x, player.position.z, exitNode.x, exitNode.z) < 2.45) return { type: 'outbox', label: 'FILE THE FORM' };
  }
  if (stage === 3 && boss && boss.mode === 'exposed' && distance(player.position.x, player.position.z, boss.x, boss.z + 1.1) < 3.35) return { type: 'boss', label: 'COUNTER-STAMP' };
  return null;
}

function updatePrompt() {
  const interactable = findInteractable();
  if (interactable) {
    showActionPrompt(interactable.label);
    const touchInput = window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 760px)').matches;
    ui.actionKey.textContent = touchInput ? '↥' : 'E';
  } else {
    showActionPrompt('');
  }
}

function interact() {
  if (state !== 'playing') return;
  const action = findInteractable();
  if (!action) {
    if (stage === 3 && boss && boss.mode !== 'exposed' && distance(player.position.x, player.position.z, boss.x, boss.z + 1.1) < 4.3) {
      showToast('Wait for the stamp to stick. Even his office supplies are underperforming.');
    }
    return;
  }
  if (action.type === 'exit') {
    if (collectedPages < 4) {
      showToast('Outbox rejected. It has standards, somehow. Find the four golden pages first.');
      return;
    }
    playSound('stamp');
    createStage(2);
    showChapterTwo();
    return;
  }
  if (action.type === 'tray') {
    hasForm = true;
    if (trayNode?.page) trayNode.page.visible = false;
    playerParts.carried = createPageVisual('#e8f4d8');
    playerParts.carried.position.set(0, 2.0, -0.02);
    playerParts.carried.rotation.y = 0.14;
    player.add(playerParts.carried);
    playSound('pickup');
    updateHUD();
    showToast('Form acquired. It is warm, like it has recently been passed around.');
    return;
  }
  if (action.type === 'pad') {
    if (action.index !== stampedCount) {
      const expected = pads[stampedCount]?.label?.replace(/^\d+ · /, '').toLowerCase();
      showToast(`Wrong desk. The form requires “${expected}” next. It is very particular for a piece of paper.`);
      return;
    }
    pads[action.index].done = true;
    pads[action.index].light.material.emissiveIntensity = 2.7;
    pads[action.index].group.scale.set(1.08, 1.08, 1.08);
    stampedCount += 1;
    playSound('stamp');
    spawnBurst(pads[action.index].x, pads[action.index].z, pads[action.index].color, 16);
    if (stampedCount === 1) showToast('EVIDENCE filed. It is evidence that you are doing your job. Awkward.');
    else if (stampedCount === 2) showToast('“NOT MY DEPARTMENT” accepted. The department has been renamed “Everyone.”');
    else showToast('APPROVED. In theory. In practice, please proceed to the outbox.');
    updateHUD();
    return;
  }
  if (action.type === 'outbox') {
    playSound('stamp');
    createStage(3);
    showChapterThree();
    return;
  }
  if (action.type === 'boss') {
    bossHealth = Math.max(0, bossHealth - 1);
    boss.health = bossHealth;
    boss.mode = 'recoil';
    boss.timer = 0.84;
    bossMarker.group.visible = false;
    boss.suitMat.emissive.set('#6cbd79');
    boss.suitMat.emissiveIntensity = 0.5;
    updateBossHealth();
    updateHUD();
    playSound('boss');
    spawnBurst(boss.x, boss.z + 0.6, '#ffd879', 26);
    if (bossHealth <= 0) {
      boss.suitMat.color.set('#8bcea0');
      showToast('Counter-stamp accepted. Regional Management has been downgraded to a calendar invite.');
      window.setTimeout(showEndingChoices, 900);
    } else {
      showToast(['He has been briefly inconvenienced.', 'His confidence has taken a small, billable hit.'][3 - bossHealth] || 'That will require a follow-up meeting.');
    }
  }
}

function isBlocked(x, z, radius) {
  if (x < bounds.minX + radius || x > bounds.maxX - radius || z < bounds.minZ + radius || z > bounds.maxZ - radius) return true;
  for (const obstacle of obstacles) {
    const nearestX = THREE.MathUtils.clamp(x, obstacle.minX, obstacle.maxX);
    const nearestZ = THREE.MathUtils.clamp(z, obstacle.minZ, obstacle.maxZ);
    const dx = x - nearestX;
    const dz = z - nearestZ;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

function moveWithCollisions(object, x, z, radius = 0.35) {
  if (!isBlocked(x, object.position.z, radius)) object.position.x = x;
  if (!isBlocked(object.position.x, z, radius)) object.position.z = z;
}

function beginDash() {
  if (state !== 'playing' || dashCooldown > 0) return;
  const direction = playerMove.lengthSq() > 0.05 ? playerMove.clone().normalize() : lastMove.clone().normalize();
  if (direction.lengthSq() < 0.01) direction.set(0, -1);
  dashVector.copy(direction);
  dashTimer = 0.2;
  dashCooldown = 1.05;
  playSound('dash');
  spawnBurst(player.position.x, player.position.z, '#71f5d1', 5);
}

function damage(sourceX, sourceZ, reason = 'A workplace hazard got you.') {
  if (invulnerable > 0 || state !== 'playing') return;
  health = Math.max(0, health - 1);
  invulnerable = 1.3;
  updateHealth();
  playSound('hit');
  const dx = player.position.x - sourceX;
  const dz = player.position.z - sourceZ;
  const mag = Math.hypot(dx, dz) || 1;
  moveWithCollisions(player, player.position.x + (dx / mag) * 0.95, player.position.z + (dz / mag) * 0.95, 0.34);
  spawnBurst(player.position.x, player.position.z, '#ff7180', 9);
  showToast(reason);
  if (health <= 0) window.setTimeout(showGameOver, 520);
}

function spawnBurst(x, z, color, amount = 12) {
  if (reduceMotion) amount = 0;
  for (let i = 0; i < amount; i += 1) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.055 + Math.random() * 0.075, 0.055 + Math.random() * 0.075, 0.055 + Math.random() * 0.075), material(color, { emissive: color, emissiveIntensity: 0.55, roughness: 0.45 }));
    mesh.position.set(x + (Math.random() - 0.5) * 0.32, 0.45 + Math.random() * 0.9, z + (Math.random() - 0.5) * 0.32);
    mesh.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    effectGroup.add(mesh);
    particles.push({ mesh, vx: (Math.random() - 0.5) * 4.4, vy: 1 + Math.random() * 3.2, vz: (Math.random() - 0.5) * 4.4, life: 0.64 + Math.random() * 0.38, maxLife: 1 });
  }
}

function collectPage(item) {
  item.collected = true;
  item.group.visible = false;
  collectedPages += 1;
  playSound('pickup');
  spawnBurst(item.x, item.z, '#ffd879', 13);
  const lines = [
    'Page 1: “I am burning out.” The Sun has a flair for understatement.',
    'Page 2: “Please stop asking me to rise before 9.” Fair.',
    'Page 3: “Annual leave request: one small, quiet eclipse.”',
    'Page 4: “I have been here 4.6 billion years. Please respect my boundaries.”'
  ];
  showToast(lines[collectedPages - 1] || 'The paperwork is developing a personality.');
  updateHUD();
  if (collectedPages === 4) {
    exitNode.unlocked = true;
    exitNode.topLight.material.color.set('#ffd879');
    exitNode.topLight.material.emissive.set('#ffb952');
    exitNode.door.material.emissive.set('#63442b');
    spawnBurst(exitNode.x, exitNode.z, '#ffd879', 22);
    window.setTimeout(() => showToast('All pages recovered. The outbox has begun to glow. It is doing its best.'), 700);
  }
}

function startBossAttack() {
  if (!boss || state !== 'playing') return;
  boss.mode = 'tell';
  boss.attackType = boss.attackIndex % 2 === 0 ? 'stamp' : 'paper-cut';
  boss.targetX = THREE.MathUtils.clamp(player.position.x, -10.6, 10.6);
  boss.targetZ = THREE.MathUtils.clamp(player.position.z, -7.7, 7.7);
  boss.timer = Math.max(0.9, 1.22 - (3 - bossHealth) * 0.12);
  boss.attackIndex += 1;
  bossMarker.group.position.set(boss.targetX, 0, boss.targetZ);
  bossMarker.circleFill.visible = boss.attackType === 'stamp';
  bossMarker.ring.visible = boss.attackType === 'stamp';
  bossMarker.stripe.visible = boss.attackType === 'paper-cut';
  if (boss.attackType === 'paper-cut') bossMarker.stripe.position.z = 0;
  bossMarker.group.visible = true;
  boss.suitMat.emissive.set('#7b3454');
  boss.suitMat.emissiveIntensity = 0.45;
  showToast(boss.attackType === 'stamp' ? 'Incoming: surprise performance feedback.' : 'Incoming: a horizontal line of criticism.');
}

function triggerBossImpact() {
  if (!boss) return;
  boss.mode = 'active';
  boss.timer = 0.42;
  bossMarker.circleFill.material.color.set('#ff4d62');
  bossMarker.circleFill.material.opacity = 0.29;
  bossMarker.ring.material.color.set('#ff5666');
  bossMarker.ring.material.opacity = 1;
  bossMarker.stripe.material.color.set('#ff5362');
  bossMarker.stripe.material.opacity = 0.97;
  const hit = boss.attackType === 'stamp'
    ? distance(player.position.x, player.position.z, boss.targetX, boss.targetZ) < 2.05
    : Math.abs(player.position.z - boss.targetZ) < 0.58;
  if (hit && dashTimer <= 0) {
    damage(boss.targetX, boss.targetZ, boss.attackType === 'stamp' ? 'Stampede! He has marked you “needs improvement.”' : 'Paper cut! HR has classified it as a “minor interaction.”');
  } else {
    showToast('You dodged the feedback. It will be sent as an email instead.');
  }
}

function updateBoss(dt) {
  if (!boss || state !== 'playing') return;
  boss.group.position.y = reduceMotion ? 0 : Math.sin(stageSeconds * 2.3) * 0.035;
  boss.armLeft.rotation.z = reduceMotion ? -0.18 : -0.18 + Math.sin(stageSeconds * 2.1) * 0.045;
  boss.armRight.rotation.z = reduceMotion ? 0.18 : 0.18 - Math.sin(stageSeconds * 2.1) * 0.045;
  if (boss.mode === 'waiting') return;
  boss.timer -= dt;
  if (boss.mode === 'tell') {
    bossMarker.ring.scale.setScalar(reduceMotion ? 1 : 1 + Math.sin(stageSeconds * 12) * 0.04);
    if (boss.timer <= 0) triggerBossImpact();
  } else if (boss.mode === 'active') {
    if (boss.timer <= 0) {
      boss.mode = 'exposed';
      boss.timer = 1.85;
      bossMarker.group.visible = false;
      boss.suitMat.emissive.set('#81d389');
      boss.suitMat.emissiveIntensity = 0.78;
      showToast('His stamp is stuck. He is checking the ink. COUNTER-STAMP NOW!');
    }
  } else if (boss.mode === 'exposed') {
    if (boss.timer <= 0) startBossAttack();
  } else if (boss.mode === 'recoil') {
    if (boss.timer <= 0 && bossHealth > 0) startBossAttack();
  }
}

function updateEnemy(enemy, dt) {
  enemy.phase += dt;
  enemy.hitCooldown = Math.max(0, enemy.hitCooldown - dt);
  if (enemy.stun > 0) {
    enemy.stun = Math.max(0, enemy.stun - dt);
    enemy.group.rotation.z = reduceMotion ? 0 : Math.sin(enemy.phase * 17) * 0.12;
    return;
  }
  enemy.group.rotation.z *= 0.8;
  let tx;
  let tz;
  const playerDistance = distance(enemy.group.position.x, enemy.group.position.z, player.position.x, player.position.z);
  if (playerDistance < enemy.aggro && enemy.hitCooldown <= 0) {
    tx = player.position.x;
    tz = player.position.z;
  } else {
    const waypoint = enemy.path[enemy.waypoint];
    tx = waypoint.x;
    tz = waypoint.z;
    if (distance(enemy.group.position.x, enemy.group.position.z, tx, tz) < 0.48) enemy.waypoint = (enemy.waypoint + 1) % enemy.path.length;
  }
  const dx = tx - enemy.group.position.x;
  const dz = tz - enemy.group.position.z;
  const length = Math.hypot(dx, dz);
  if (length > 0.04) {
    const speed = enemy.speed * (playerDistance < enemy.aggro ? 1.12 : 0.74);
    const old = enemy.group.position.clone();
    moveWithCollisions(enemy.group, old.x + dx / length * speed * dt, old.z + dz / length * speed * dt, enemy.type === 'clip' ? 0.36 : 0.43);
    enemy.group.rotation.y = Math.atan2(dx, dz);
  }
  enemy.group.position.y = reduceMotion ? 0 : Math.sin(enemy.phase * (enemy.type === 'clip' ? 4.5 : 3.2)) * (enemy.type === 'clip' ? 0.12 : 0.035);

  const contact = distance(enemy.group.position.x, enemy.group.position.z, player.position.x, player.position.z);
  if (contact < (enemy.type === 'clip' ? 0.87 : 0.92)) {
    if (dashTimer > 0 && enemy.hitCooldown <= 0) {
      enemy.stun = 1.25;
      enemy.hitCooldown = 1.3;
      enemy.group.position.x = THREE.MathUtils.clamp(enemy.group.position.x + dashVector.x * 1.35, bounds.minX, bounds.maxX);
      enemy.group.position.z = THREE.MathUtils.clamp(enemy.group.position.z + dashVector.y * 1.35, bounds.minZ, bounds.maxZ);
      spawnBurst(enemy.group.position.x, enemy.group.position.z, enemy.type === 'clip' ? '#ffd879' : '#73f5d0', 7);
      showToast('Temporary reassignment successful. The printer is reconsidering its career.');
    } else if (enemy.hitCooldown <= 0) {
      enemy.hitCooldown = 1.15;
      damage(enemy.group.position.x, enemy.group.position.z, enemy.type === 'clip' ? 'Union-mandated paperclip tackle!' : 'Printer collision. You have been added to the queue.');
    }
  }
}

function updateLaser() {
  if (!laserMesh || stage !== 2) return;
  const cycle = stageSeconds % 5.2;
  const warning = cycle > 3.05 && cycle <= 4.05;
  const active = cycle > 4.05 && cycle <= 4.62;
  laserMesh.visible = warning || active;
  laserGlow.visible = active;
  if (warning) {
    laserMesh.material.color.set('#ffcf79');
    laserMesh.material.opacity = reduceMotion ? 0.62 : 0.48 + Math.sin(stageSeconds * 14) * 0.16;
  } else if (active) {
    laserMesh.material.color.set('#ff5967');
    laserMesh.material.opacity = 0.95;
    if (Math.abs(player.position.z - 1.1) < 0.6 && dashTimer <= 0) damage(0, 1.1, 'Laser! The copy room has a strict no-crossing policy.');
  }
}

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.life -= dt;
    particle.vy -= 6.6 * dt;
    particle.mesh.position.x += particle.vx * dt;
    particle.mesh.position.y += particle.vy * dt;
    particle.mesh.position.z += particle.vz * dt;
    if (!reduceMotion) {
      particle.mesh.rotation.x += dt * 5;
      particle.mesh.rotation.y += dt * 6;
    }
    particle.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 1.9));
    if (particle.life <= 0) {
      effectGroup.remove(particle.mesh);
      particle.mesh.geometry.dispose();
      particles.splice(i, 1);
    }
  }
}

function updateFloaters(time) {
  for (const floater of floaters) {
    const mesh = floater.mesh;
    if (!mesh || !mesh.parent) continue;
    if (mesh === levelGroup.children[0]) continue;
    const baseY = floater.baseY ?? mesh.position.y;
    if (reduceMotion) {
      mesh.position.y = baseY;
      continue;
    }
    mesh.position.y = baseY + Math.sin(time * (floater.speed || 1.45) + floater.phase) * floater.bob;
    if (floater.spin) mesh.rotation.y += floater.spin * 0.008;
  }
}

function updatePlayer(dt) {
  const keyboardX = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const keyboardY = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  playerMove.set(keyboardX + joystickVector.x, keyboardY + joystickVector.y);
  if (playerMove.lengthSq() > 1) playerMove.normalize();
  if (playerMove.lengthSq() > 0.03) lastMove.copy(playerMove).normalize();
  if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);
  if (dashTimer > 0) dashTimer = Math.max(0, dashTimer - dt);
  if (invulnerable > 0) invulnerable = Math.max(0, invulnerable - dt);
  const dashReady = dashCooldown <= 0.01;
  ui.dashButton.setAttribute('data-ready', dashReady ? 'true' : 'false');
  ui.dashButton.setAttribute('aria-label', dashReady ? 'Dash' : 'Dash recharging');
  ui.dashButtonLabel.textContent = dashReady ? 'DASH' : `${dashCooldown.toFixed(1)}S`;
  if (ui.dashStatus) ui.dashStatus.textContent = dashReady ? 'DASH READY' : `RECHARGING ${dashCooldown.toFixed(1)}S`;

  let speed = 5.05;
  let dx = playerMove.x;
  let dz = playerMove.y;
  if (dashTimer > 0) {
    dx = dashVector.x;
    dz = dashVector.y;
    speed = 14.2;
  }
  if (hasForm && stage === 2) speed *= 0.93;
  if (Math.abs(dx) + Math.abs(dz) > 0.01) {
    const oldX = player.position.x;
    const oldZ = player.position.z;
    moveWithCollisions(player, oldX + dx * speed * dt, oldZ + dz * speed * dt, 0.36);
    player.rotation.y = Math.atan2(dx, dz);
  }
  const walking = playerMove.lengthSq() > 0.03 && dashTimer <= 0;
  const step = reduceMotion ? 0 : walking ? Math.sin(stageSeconds * 14) * 0.12 : Math.sin(stageSeconds * 2.2) * 0.025;
  player.position.y = Math.abs(step) * 0.45;
  playerParts.leftLeg.rotation.x = walking ? step * 3 : 0;
  playerParts.rightLeg.rotation.x = walking ? -step * 3 : 0;
  playerParts.torso.rotation.z = reduceMotion ? 0 : walking ? -playerMove.x * 0.055 : 0;
  playerParts.head.rotation.z = reduceMotion ? 0 : walking ? -playerMove.x * 0.06 : Math.sin(stageSeconds * 1.2) * 0.018;
  if (playerParts.carried) playerParts.carried.rotation.z = reduceMotion ? 0 : Math.sin(stageSeconds * 4) * 0.055;
  player.visible = reduceMotion || invulnerable <= 0 || Math.floor(stageSeconds * 17) % 2 === 0;
}

function updateCamera(dt) {
  if (!player) return;
  const desired = new THREE.Vector3(player.position.x, 23.8, player.position.z + 25.8);
  camera.position.lerp(desired, 1 - Math.exp(-dt * 3.6));
  camera.lookAt(player.position.x, 0, player.position.z - 0.25);
}

function updateStage(dt) {
  if (state !== 'playing') return;
  stageSeconds += dt;
  shiftSeconds += dt;
  updatePlayer(dt);
  if (stage === 1) {
    for (const item of collectibles) {
      if (!item.collected && distance(player.position.x, player.position.z, item.x, item.z) < 0.92) collectPage(item);
    }
  }
  for (const enemy of enemies) updateEnemy(enemy, dt);
  if (stage === 2) updateLaser();
  if (stage === 3) updateBoss(dt);
  updateEffects(dt);
  updatePrompt();
  updateWayfinder();
  ui.shiftTime.textContent = formatShift(shiftSeconds);
}

function togglePause() {
  if (state === 'playing') {
    showModal({
      eyebrow: 'BREAK ROOM / CLOSED FOR RENOVATIONS',
      title: 'Paused. You have earned 30 seconds.',
      body: 'The office continues to exist in your absence. It is being very normal about it.',
      buttons: [
        { label: 'BACK TO THE SHIFT', onClick: () => { hideModal(); startMusic(); } },
        { label: 'RESTART THIS CHAPTER', className: 'secondary', onClick: () => { createStage(stage); hideModal(); if (stage === 3 && boss) startBossAttack(); } }
      ],
      modalState: 'paused'
    });
  } else if (state === 'paused') {
    hideModal();
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(key)) event.preventDefault();
  keys.add(key);
  if ((key === 'ShiftLeft' || key === 'ShiftRight' || key === 'Space') && !event.repeat) beginDash();
  if ((key === 'KeyE' || key === 'Enter') && !event.repeat) interact();
  if (key === 'Escape' && !event.repeat) togglePause();
  if (key === 'KeyM' && !event.repeat) toggleSound();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

$('#sound-toggle').addEventListener('click', toggleSound);
$('#pause-button').addEventListener('click', togglePause);
$('#action-button').addEventListener('pointerdown', (event) => { event.preventDefault(); interact(); });
$('#dash-button').addEventListener('pointerdown', (event) => { event.preventDefault(); beginDash(); });

const joystick = $('#joystick');
const joystickKnob = $('#joystick-knob');
let joystickPointer = null;
function updateJoystick(event) {
  const rect = joystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = event.clientX - centerX;
  const dy = event.clientY - centerY;
  const max = rect.width * 0.31;
  const magnitude = Math.hypot(dx, dy);
  const scale = magnitude > max ? max / magnitude : 1;
  const x = dx * scale;
  const y = dy * scale;
  joystickKnob.style.transform = `translate(${x}px, ${y}px)`;
  joystickVector.set(x / max, y / max);
}
joystick.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  joystickPointer = event.pointerId;
  joystick.setPointerCapture(event.pointerId);
  joystickActive = true;
  updateJoystick(event);
});
joystick.addEventListener('pointermove', (event) => {
  if (joystickActive && event.pointerId === joystickPointer) updateJoystick(event);
});
function releaseJoystick(event) {
  if (event.pointerId !== joystickPointer) return;
  joystickActive = false;
  joystickPointer = null;
  joystickVector.set(0, 0);
  joystickKnob.style.transform = 'translate(0, 0)';
}
joystick.addEventListener('pointerup', releaseJoystick);
joystick.addEventListener('pointercancel', releaseJoystick);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') togglePause();
});

let previousTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0, (now - previousTime) / 1000));
  previousTime = now;
  updateStage(dt);
  updateFloaters(now / 1000);
  updateCamera(Math.max(dt, 0.001));
  renderer.render(scene, camera);
}

createStage(1);
showIntro();
requestAnimationFrame(animate);
