import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const canvas = document.getElementById("game-canvas");
const shell = document.getElementById("game-shell");
const hud = document.getElementById("hud");
const startScreen = document.getElementById("start-screen");
const storyScreen = document.getElementById("story-screen");
const endScreen = document.getElementById("end-screen");
const bossHud = document.getElementById("boss-hud");
const startButton = document.getElementById("start-button");
const storyButton = document.getElementById("story-button");
const replayButton = document.getElementById("replay-button");
const muteButton = document.getElementById("mute-button");
const touchAction = document.getElementById("touch-action");
const touchActionLabel = document.getElementById("touch-action-label");
const touchDash = document.getElementById("touch-dash");

const ui = {
  chapter: document.getElementById("chapter-label"),
  mission: document.getElementById("mission-title"),
  detail: document.getElementById("mission-detail"),
  progressLabel: document.getElementById("progress-label"),
  progressCount: document.getElementById("progress-count"),
  progressFill: document.getElementById("progress-fill"),
  score: document.getElementById("score-value"),
  time: document.getElementById("time-value"),
  hearts: document.getElementById("heart-value"),
  bossFill: document.getElementById("boss-fill"),
  bossCount: document.getElementById("boss-count"),
  energyPips: [...document.querySelectorAll("#energy-pips span")],
  toast: document.getElementById("toast"),
  storyKicker: document.getElementById("story-kicker"),
  storyTitle: document.getElementById("story-title"),
  storyCopy: document.getElementById("story-copy"),
  storyObjective: document.getElementById("story-objective"),
  endTitle: document.getElementById("end-title"),
  endCopy: document.getElementById("end-copy"),
  finalScore: document.getElementById("final-score-value"),
};

const TAU = Math.PI * 2;
const WORLD = { minX: -12.25, maxX: 12.25, minZ: -8.1, maxZ: 8.1 };
const palette = {
  ink: 0xf7f4ed,
  roof: 0x1b1d44,
  roofLight: 0x2b2d62,
  cyan: 0x66f4e3,
  cyanDark: 0x218e9b,
  violet: 0x806aff,
  purple: 0x4d3d9d,
  yellow: 0xffd35a,
  red: 0xff607b,
  orange: 0xffa45f,
  pigeon: 0xc3c7d8,
  pigeonDark: 0x6d718d,
  cat: 0x9b6bce,
  night: 0x090b1f,
};

const chapterData = [
  {
    label: "CHAPTER 01 / ROOFTOP",
    title: "Find the missing moon",
    detail: "Collect the shards before the owls notice.",
    progress: "MOON SHARDS",
    storyKicker: "NIGHT SHIFT MEMO 01",
    storyTitle: "A moon in the hand is worth two in the bush.",
    storyCopy: "Last night the moon emailed: OUT OF OFFICE. The city has 90 seconds before owls begin running customer support.",
    objective: "OBJECTIVE: RETRIEVE THE SHARDS",
    action: "COO",
    total: 8,
    time: 75,
  },
  {
    label: "CHAPTER 02 / LOGISTICS",
    title: "Deliver the moon",
    detail: "Three chimneys. One tiny courier. Zero insurance.",
    progress: "DELIVERIES",
    storyKicker: "NIGHT SHIFT MEMO 02",
    storyTitle: "The moon has been repossessed.",
    storyCopy: "The shards are heavier than they look and the cat's legal team has installed wind walls. Deliver the light to three chimneys. Flap when common sense fails.",
    objective: "OBJECTIVE: RESTART THE CITY LIGHTS",
    action: "DELIVER",
    total: 3,
    time: 82,
  },
  {
    label: "CHAPTER 03 / BOARDROOM",
    title: "Fire the coo cannon",
    detail: "Charge your voice. Make the executive reconsider darkness.",
    progress: "COO CHARGE",
    storyKicker: "NIGHT SHIFT MEMO 03",
    storyTitle: "The boardroom has entered zoomies.",
    storyCopy: "The Cat CEO has patented darkness and scheduled a 4 a.m. synergy summit. Collect good ideas, then weaponize your most authoritative coo.",
    objective: "OBJECTIVE: REJECT THE PIVOT",
    action: "COO BLAST",
    total: 3,
    time: 105,
  },
];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
} catch (error) {
  console.error(error);
}

if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(palette.night);
scene.fog = new THREE.Fog(palette.night, 27, 60);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(0, 19.5, 17.5);
camera.lookAt(0, 0, 0);

const ambient = new THREE.HemisphereLight(0x95a3ff, 0x101229, 1.7);
scene.add(ambient);

const moonLight = new THREE.DirectionalLight(0x9aa9ff, 2.5);
moonLight.position.set(-7, 18, 8);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.camera.left = -18;
moonLight.shadow.camera.right = 18;
moonLight.shadow.camera.top = 18;
moonLight.shadow.camera.bottom = -18;
moonLight.shadow.camera.near = 1;
moonLight.shadow.camera.far = 45;
scene.add(moonLight);

const cyanLight = new THREE.PointLight(palette.cyan, 3.1, 13, 2);
cyanLight.position.set(-7, 3, 5);
scene.add(cyanLight);

const purpleLight = new THREE.PointLight(palette.violet, 3.8, 17, 2);
purpleLight.position.set(8, 4, -5);
scene.add(purpleLight);

const worldRoot = new THREE.Group();
const stageRoot = new THREE.Group();
const effectsRoot = new THREE.Group();
scene.add(worldRoot, stageRoot, effectsRoot);

const solidMaterials = new Map();
function material(color, options = {}) {
  const key = `${color}-${JSON.stringify(options)}`;
  if (solidMaterials.has(key)) return solidMaterials.get(key);
  const params = {
    color,
    roughness: options.roughness ?? 0.72,
    metalness: options.metalness ?? 0.05,
  };
  if (options.emissive) {
    params.emissive = options.emissive;
    params.emissiveIntensity = options.emissiveIntensity ?? 1;
  }
  if (options.transparent) {
    params.transparent = true;
    params.opacity = options.opacity ?? 0.5;
    params.depthWrite = false;
  }
  if (options.side) params.side = options.side;
  const result = new THREE.MeshStandardMaterial(params);
  solidMaterials.set(key, result);
  return result;
}

function mesh(geometry, color, options = {}) {
  const object = new THREE.Mesh(geometry, material(color, options));
  object.castShadow = options.castShadow ?? true;
  object.receiveShadow = options.receiveShadow ?? false;
  return object;
}

function addBox(parent, size, position, color, options = {}) {
  const object = mesh(new THREE.BoxGeometry(...size), color, options);
  object.position.set(...position);
  parent.add(object);
  return object;
}

function addGlowDot(parent, position, color, size = 0.08) {
  const dot = mesh(new THREE.SphereGeometry(size, 8, 8), color, {
    emissive: color,
    emissiveIntensity: 2.4,
    castShadow: false,
  });
  dot.position.set(...position);
  parent.add(dot);
  return dot;
}

function makeLabel(text, color = "#66f4e3") {
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const context = labelCanvas.getContext("2d");
  context.clearRect(0, 0, 256, 64);
  context.font = "700 21px Arial";
  context.letterSpacing = "3px";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = color;
  context.fillText(text, 128, 32);
  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  }));
  sprite.scale.set(2.15, 0.54, 1);
  return sprite;
}

function buildWorld() {
  const roof = addBox(worldRoot, [29, 0.55, 20], [0, -0.5, 0], palette.roof, { receiveShadow: true });
  roof.castShadow = false;

  const roofTop = mesh(new THREE.PlaneGeometry(29, 20), palette.roofLight, { receiveShadow: true });
  roofTop.rotation.x = -Math.PI / 2;
  roofTop.position.y = -0.205;
  worldRoot.add(roofTop);

  const grid = new THREE.GridHelper(29, 29, palette.cyanDark, palette.purple);
  grid.position.y = -0.19;
  grid.scale.z = 0.68;
  grid.material.transparent = true;
  grid.material.opacity = 0.19;
  worldRoot.add(grid);

  const edgeMaterial = material(palette.violet, { emissive: palette.violet, emissiveIntensity: 0.95 });
  const edgePositions = [
    [0, -0.17, -10.02, 29, 0.06, 0.12],
    [0, -0.17, 10.02, 29, 0.06, 0.12],
    [-14.52, -0.17, 0, 0.12, 0.06, 20],
    [14.52, -0.17, 0, 0.12, 0.06, 20],
  ];
  edgePositions.forEach(([x, y, z, sx, sy, sz]) => {
    const edge = addBox(worldRoot, [sx, sy, sz], [x, y, z], palette.violet, { castShadow: false });
    edge.material = edgeMaterial;
  });

  const ventPositions = [
    [-9, -0.04, -5.7, 1.1, 1.3],
    [7.6, -0.04, 4.9, 1.4, 1.1],
    [-5.7, -0.04, 5.1, 0.85, 1.8],
    [9.5, -0.04, -3.1, 1.2, 0.9],
  ];
  ventPositions.forEach(([x, y, z, sx, sz], index) => {
    const vent = new THREE.Group();
    vent.position.set(x, y, z);
    addBox(vent, [sx, 0.72, sz], [0, 0.36, 0], palette.purple, { roughness: 0.9 });
    addBox(vent, [sx * 0.72, 0.09, sz * 0.72], [0, 0.76, 0], palette.pigeonDark, { castShadow: false });
    const strips = 3 + (index % 2);
    for (let i = 0; i < strips; i += 1) {
      addBox(vent, [0.035, 0.02, sz * 0.72], [(-sx * 0.32) + i * (sx * 0.2), 0.83, 0], palette.cyanDark, { castShadow: false });
    }
    worldRoot.add(vent);
  });

  const cratePositions = [
    [-10.5, -0.05, 2.6],
    [-9.7, -0.05, 2.6],
    [10.6, -0.05, 1.2],
    [10.6, -0.05, 2.0],
    [4.1, -0.05, 6.2],
  ];
  cratePositions.forEach(([x, y, z], index) => {
    const crate = new THREE.Group();
    crate.position.set(x, y, z);
    addBox(crate, [0.72, 0.7, 0.72], [0, 0.35, 0], index % 2 ? palette.purple : palette.roofLight, { roughness: 0.9 });
    addBox(crate, [0.76, 0.045, 0.045], [0, 0.37, -0.36], palette.cyanDark, { castShadow: false });
    addBox(crate, [0.045, 0.72, 0.045], [0, 0.37, -0.36], palette.cyanDark, { castShadow: false });
    crate.rotation.y = index * 0.22;
    worldRoot.add(crate);
  });

  buildSkyline();
  buildStars();
  buildMoon();
}

function buildSkyline() {
  const buildings = [
    [-19, -10, 7, 5, 7], [-14.5, -11.8, 4.3, 7, 3.4], [-8.5, -13.2, 5, 11, 4],
    [0, -14.3, 6, 8, 4], [8, -13.5, 5.4, 12, 4], [16, -12, 4.6, 7, 3],
    [-18, 9.5, 8, 5, 4], [-12, 11.6, 4.6, 8, 3], [15, 10.6, 7, 7, 4],
  ];
  buildings.forEach(([x, z, width, height, depth], index) => {
    const tower = new THREE.Group();
    tower.position.set(x, 0, z);
    const body = addBox(tower, [width, height, depth], [0, height / 2 - 0.4, 0], index % 2 ? 0x111332 : 0x14173a, { castShadow: false });
    body.receiveShadow = false;
    const windowColor = index % 3 === 0 ? palette.cyanDark : palette.purple;
    const rows = Math.max(2, Math.floor(height / 1.5));
    const cols = Math.max(2, Math.floor(width / 1.2));
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if ((row * 3 + col + index) % 4 === 0) continue;
        const window = addBox(tower, [0.13, 0.28, 0.025], [
          -width / 2 + 0.55 + col * 1.05,
          0.62 + row * 1.27,
          -depth / 2 - 0.02,
        ], windowColor, { emissive: windowColor, emissiveIntensity: 0.45, castShadow: false });
        window.material.opacity = 0.5;
        window.material.transparent = true;
      }
    }
    worldRoot.add(tower);
  });
}

function buildStars() {
  const starRoot = new THREE.Group();
  const starGeometry = new THREE.SphereGeometry(0.045, 5, 5);
  const starMaterials = [
    material(0xa6b5ff, { emissive: 0xa6b5ff, emissiveIntensity: 2, castShadow: false }),
    material(0x66f4e3, { emissive: 0x66f4e3, emissiveIntensity: 2, castShadow: false }),
    material(0xffd35a, { emissive: 0xffd35a, emissiveIntensity: 1.5, castShadow: false }),
  ];
  for (let index = 0; index < 85; index += 1) {
    const star = new THREE.Mesh(starGeometry, starMaterials[index % starMaterials.length]);
    const angle = index * 2.399;
    const radius = 15 + (index % 9) * 1.7;
    star.position.set(Math.cos(angle) * radius, 4.5 + (index % 7) * 1.55, Math.sin(angle) * radius - 4);
    star.scale.setScalar(0.55 + (index % 4) * 0.24);
    starRoot.add(star);
  }
  starRoot.userData.twinkle = starMaterials;
  worldRoot.add(starRoot);
}

let moonGroup;
let moonCore;
function buildMoon() {
  moonGroup = new THREE.Group();
  moonGroup.position.set(10.8, 13.2, -15.5);
  const glow = mesh(new THREE.SphereGeometry(3.55, 24, 24), 0xdcd386, {
    emissive: 0x9b8b45,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.16,
    castShadow: false,
  });
  moonGroup.add(glow);
  moonCore = mesh(new THREE.SphereGeometry(2.45, 28, 28), 0xf0df8a, {
    emissive: 0x8e7d37,
    emissiveIntensity: 0.55,
    castShadow: false,
  });
  moonGroup.add(moonCore);
  const craters = [
    [-0.9, 0.6, 2.27, 0.36], [0.6, 1.1, 2.16, 0.27], [0.9, -0.62, 2.12, 0.45], [-0.65, -1.05, 2.15, 0.22],
  ];
  craters.forEach(([x, y, z, size]) => {
    const crater = mesh(new THREE.CircleGeometry(size, 16), 0xb9a85d, { castShadow: false });
    crater.position.set(x, y, z);
    crater.rotation.y = Math.PI;
    moonGroup.add(crater);
  });
  const moonRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.15, 0.035, 6, 64),
    material(palette.yellow, { emissive: palette.yellow, emissiveIntensity: 0.9, transparent: true, opacity: 0.35, castShadow: false }),
  );
  moonRing.rotation.x = 0.66;
  moonRing.rotation.z = -0.34;
  moonGroup.add(moonRing);
  worldRoot.add(moonGroup);
}

function makePigeon() {
  const pigeon = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.72, 16, 12), palette.pigeon, { roughness: 0.82 });
  body.scale.set(0.82, 0.92, 1.14);
  body.position.y = 0.76;
  pigeon.add(body);

  const breast = mesh(new THREE.SphereGeometry(0.56, 14, 10), 0xdee2ea, { roughness: 0.8 });
  breast.scale.set(0.7, 0.82, 0.5);
  breast.position.set(0, 0.77, -0.42);
  pigeon.add(breast);

  const head = mesh(new THREE.SphereGeometry(0.5, 14, 12), palette.pigeonDark, { roughness: 0.78 });
  head.position.set(0, 1.37, -0.26);
  pigeon.add(head);

  const eyeMaterial = material(0x101326, { roughness: 0.3, metalness: 0.2 });
  [-0.19, 0.19].forEach((x) => {
    const eye = mesh(new THREE.SphereGeometry(0.09, 8, 8), 0x15152b, { emissive: palette.yellow, emissiveIntensity: 1.5 });
    eye.position.set(x, 1.48, -0.67);
    pigeon.add(eye);
  });

  const beak = mesh(new THREE.ConeGeometry(0.18, 0.48, 4), palette.yellow, { roughness: 0.65 });
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 1.28, -0.78);
  pigeon.add(beak);

  const wingMaterial = material(palette.pigeonDark, { roughness: 0.85 });
  const leftWing = mesh(new THREE.SphereGeometry(0.48, 12, 10), wingMaterial.color, { roughness: 0.85 });
  leftWing.scale.set(0.25, 0.68, 0.85);
  leftWing.position.set(-0.58, 0.82, 0.02);
  leftWing.rotation.z = -0.3;
  pigeon.add(leftWing);
  const rightWing = leftWing.clone();
  rightWing.material = wingMaterial;
  rightWing.position.x = 0.58;
  rightWing.rotation.z = 0.3;
  pigeon.add(rightWing);

  const tie = mesh(new THREE.ConeGeometry(0.17, 0.62, 4), palette.red, { roughness: 0.68 });
  tie.rotation.x = -Math.PI / 2;
  tie.rotation.z = Math.PI / 4;
  tie.scale.y = 0.72;
  tie.position.set(0, 0.93, -0.67);
  pigeon.add(tie);
  const tieKnot = mesh(new THREE.SphereGeometry(0.14, 8, 8), palette.red, { roughness: 0.65 });
  tieKnot.position.set(0, 1.13, -0.67);
  pigeon.add(tieKnot);

  const footMaterial = material(palette.orange, { roughness: 0.7 });
  [-0.23, 0.23].forEach((x) => {
    const foot = mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.3, 6), footMaterial.color, { roughness: 0.7 });
    foot.rotation.z = 0.18;
    foot.position.set(x, 0.2, -0.1);
    pigeon.add(foot);
  });

  const shadow = mesh(new THREE.CircleGeometry(0.76, 20), 0x050611, { transparent: true, opacity: 0.42, castShadow: false });
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  pigeon.add(shadow);

  pigeon.userData.wings = [leftWing, rightWing];
  pigeon.userData.shadow = shadow;
  return pigeon;
}

function makeDrone(color = palette.red) {
  const drone = new THREE.Group();
  const body = mesh(new THREE.OctahedronGeometry(0.43, 0), color, { emissive: color, emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.42 });
  body.position.y = 0.72;
  drone.add(body);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.035, 6, 18),
    material(color, { emissive: color, emissiveIntensity: 1.4, transparent: true, opacity: 0.72, castShadow: false }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.72;
  drone.add(ring);
  addGlowDot(drone, [0, 0.73, -0.35], palette.yellow, 0.08);
  return drone;
}

function makeCat() {
  const cat = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(1.2, 20, 15), palette.cat, { roughness: 0.56, metalness: 0.08 });
  body.scale.set(1.12, 1.08, 0.92);
  body.position.y = 1.08;
  cat.add(body);

  const head = mesh(new THREE.SphereGeometry(0.88, 18, 14), 0xc38ce5, { roughness: 0.58 });
  head.scale.set(1, 0.92, 0.92);
  head.position.set(0, 2.02, -0.18);
  cat.add(head);

  const earMaterial = material(0xc38ce5, { roughness: 0.58 });
  [-0.58, 0.58].forEach((x) => {
    const ear = mesh(new THREE.ConeGeometry(0.4, 0.8, 3), earMaterial.color, { roughness: 0.58 });
    ear.position.set(x, 2.7, -0.16);
    ear.rotation.z = x < 0 ? -0.23 : 0.23;
    cat.add(ear);
  });

  [-0.3, 0.3].forEach((x) => {
    const eye = mesh(new THREE.SphereGeometry(0.13, 10, 10), palette.yellow, { emissive: palette.yellow, emissiveIntensity: 2.2, roughness: 0.3 });
    eye.position.set(x, 2.08, -0.94);
    cat.add(eye);
  });

  const muzzle = mesh(new THREE.SphereGeometry(0.32, 12, 10), 0xe7b3ed, { roughness: 0.62 });
  muzzle.scale.set(1.1, 0.62, 0.62);
  muzzle.position.set(0, 1.79, -0.84);
  cat.add(muzzle);
  addGlowDot(cat, [0, 1.82, -1.12], palette.red, 0.065);

  const tie = mesh(new THREE.ConeGeometry(0.23, 0.74, 4), palette.red, { roughness: 0.62 });
  tie.rotation.x = -Math.PI / 2;
  tie.position.set(0, 1.27, -0.96);
  cat.add(tie);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.86, 0.72, 0.35),
    new THREE.Vector3(1.65, 1.0, 0.48),
    new THREE.Vector3(1.77, 1.72, 0.12),
    new THREE.Vector3(1.38, 2.05, -0.18),
  ]);
  // TubeGeometry keeps the tail soft without adding an imported model.
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.14, 8, false), material(palette.cat, { roughness: 0.58 }));
  cat.add(tailMesh);

  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.045, 8, 50),
    material(palette.red, { emissive: palette.red, emissiveIntensity: 1.4, transparent: true, opacity: 0.52, castShadow: false }),
  );
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.16;
  cat.add(aura);

  cat.userData.aura = aura;
  cat.userData.head = head;
  return cat;
}

const player = {
  group: makePigeon(),
  x: 0,
  z: 5.4,
  velocity: new THREE.Vector3(),
  lastDirection: new THREE.Vector3(0, 0, -1),
  dashVelocity: new THREE.Vector3(),
  dashTimer: 0,
  dashCooldown: 0,
  actionCooldown: 0,
  invulnerable: 0,
  flapTimer: 0,
  hearts: 3,
};
stageRoot.add(player.group);

let chapter = 0;
let gameState = "menu";
let pendingChapter = 0;
let stageTime = chapterData[0].time;
let score = 0;
let combo = 0;
let comboTimer = 0;
let energy = 0;
let activeTarget = 0;
let boss;
let elapsed = 0;
let toastTimer = 0;
let transitionLock = false;
let soundEnabled = true;
let audioContext;

let collectibles = [];
let hazards = [];
let drones = [];
let targets = [];
let projectiles = [];
const particles = [];

const heldKeys = new Set();
let actionQueued = false;
let dashQueued = false;

buildWorld();

function formatScore(value) {
  return Math.max(0, Math.floor(value)).toString().padStart(6, "0");
}

function showOnly(screen) {
  [startScreen, storyScreen, endScreen].forEach((element) => {
    element.classList.toggle("visible", element === screen);
    element.setAttribute("aria-hidden", element === screen ? "false" : "true");
  });
}

function showStory(chapterIndex) {
  pendingChapter = chapterIndex;
  const data = chapterData[chapterIndex];
  ui.storyKicker.textContent = data.storyKicker;
  ui.storyTitle.textContent = data.storyTitle;
  ui.storyCopy.textContent = data.storyCopy;
  ui.storyObjective.textContent = data.objective;
  storyButton.querySelector("span").textContent = chapterIndex === 2 ? "ENTER THE BOARDROOM" : chapterIndex === 1 ? "DELIVER THE LIGHT" : "GET TO WORK";
  showOnly(storyScreen);
  shell.classList.remove("playing");
  gameState = "story";
}

function updateHud() {
  const data = chapterData[chapter];
  ui.chapter.textContent = data.label;
  ui.mission.textContent = data.title;
  ui.detail.textContent = data.detail;
  ui.progressLabel.textContent = data.progress;
  ui.score.textContent = formatScore(score);
  ui.time.textContent = Math.max(0, stageTime).toFixed(1);
  ui.hearts.textContent = "*".repeat(Math.max(0, player.hearts)) + "-".repeat(Math.max(0, 3 - player.hearts));
  touchActionLabel.textContent = data.action;

  let progress = 0;
  let count = "0 / 0";
  if (chapter === 0) {
    progress = (data.total - collectibles.length) / data.total;
    count = `${data.total - collectibles.length} / ${data.total}`;
  } else if (chapter === 1) {
    progress = activeTarget / data.total;
    count = `${activeTarget} / ${data.total}`;
  } else {
    progress = energy / data.total;
    count = `${energy} / ${data.total}`;
  }
  ui.progressCount.textContent = count;
  ui.progressFill.style.width = `${Math.min(100, Math.max(0, progress * 100))}%`;
  ui.energyPips.forEach((pip, index) => pip.classList.toggle("filled", index < energy));

  if (boss) {
    ui.bossFill.style.width = `${Math.max(0, boss.hp / boss.maxHp) * 100}%`;
    ui.bossCount.textContent = `${Math.max(0, boss.hp)} / ${boss.maxHp}`;
  }
}

function clearStage() {
  while (stageRoot.children.length > 1) {
    stageRoot.remove(stageRoot.children[0]);
  }
  collectibles = [];
  hazards = [];
  drones = [];
  targets = [];
  projectiles = [];
  boss = undefined;
  energy = 0;
  activeTarget = 0;
}

function beginChapter(index) {
  chapter = index;
  stageTime = chapterData[index].time;
  transitionLock = false;
  clearStage();
  player.x = 0;
  player.z = index === 0 ? 5.4 : 6.1;
  player.velocity.set(0, 0, 0);
  player.lastDirection.set(0, 0, -1);
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.actionCooldown = 0;
  player.flapTimer = 0;
  player.invulnerable = 0.6;
  if (index > 0) player.hearts = Math.min(3, player.hearts + 1);
  if (index === 0) buildChapterOne();
  if (index === 1) buildChapterTwo();
  if (index === 2) buildChapterThree();
  player.group.visible = true;
  updateHud();
  bossHud.classList.toggle("visible", index === 2);
  shell.classList.add("playing");
  showOnly(null);
  gameState = "playing";
}

function buildChapterOne() {
  const shardPositions = [
    [-9.2, -5.6], [-5.7, -2.3], [-1.4, -6.3], [3.7, -4.7],
    [8.7, -6.2], [9.3, 3.9], [3.1, 5.7], [-7.2, 5.1],
  ];
  shardPositions.forEach(([x, z], index) => {
    const shard = makeCollectible("shard", x, z, index);
    collectibles.push(shard);
    stageRoot.add(shard.group);
  });

  const laserData = [
    [-5.2, 0.4, 3.5, 0.58, 0],
    [5.4, 1.4, 4.1, -0.43, 1.7],
    [0.1, -5.1, 3.8, 0.76, 3.4],
  ];
  laserData.forEach(([x, z, length, speed, phase]) => {
    const laser = makeLaser(x, z, length, speed, phase);
    hazards.push(laser);
    stageRoot.add(laser.group);
  });

  [[-1.6, 2.1, 0], [7, -1.7, 2.3]].forEach(([x, z, phase]) => {
    const drone = makeDrone(palette.red);
    drone.baseX = x;
    drone.baseZ = z;
    drone.group.position.set(x, 0, z);
    drone.phase = phase;
    drone.mode = "orbit";
    drones.push(drone);
    stageRoot.add(drone.group);
  });
}

function buildChapterTwo() {
  const targetPositions = [[-8.5, -5.7], [8.7, -2.1], [1.1, 6.2]];
  targetPositions.forEach(([x, z], index) => {
    const target = makeBeacon(x, z, index);
    targets.push(target);
    stageRoot.add(target.group);
  });

  const windData = [
    { x: -1.8, z: -0.2, axis: "x", range: 3.2, speed: 0.72, phase: 0.3 },
    { x: 5.1, z: 4.4, axis: "z", range: 2.1, speed: 0.93, phase: 1.9 },
    { x: -7.2, z: 2.5, axis: "z", range: 1.7, speed: 0.68, phase: 2.5 },
  ];
  windData.forEach((data) => {
    const wall = makeWindWall(data);
    hazards.push(wall);
    stageRoot.add(wall.group);
  });

  [[0.5, -0.8, 1.6], [4.2, 2.1, 0.2], [-3.1, 4.2, 2.8]].forEach(([x, z, phase]) => {
    const drone = makeDrone(palette.orange);
    drone.baseX = x;
    drone.baseZ = z;
    drone.group.position.set(x, 0, z);
    drone.phase = phase;
    drone.mode = "chase";
    drones.push(drone);
    stageRoot.add(drone.group);
  });
}

function buildChapterThree() {
  const cat = makeCat();
  cat.position.set(0, 0, -3.8);
  stageRoot.add(cat);
  boss = { group: cat, hp: 5, maxHp: 5, attackTimer: 1.1, radialTimer: 4.5, time: 0 };

  const orbPositions = [[-9.2, 5.2], [-6.4, -5.8], [-0.4, 5.9], [6.6, 5], [9.3, -5.4], [4.4, -1.4]];
  orbPositions.forEach(([x, z], index) => {
    const orb = makeCollectible("idea", x, z, index);
    collectibles.push(orb);
    stageRoot.add(orb.group);
  });
  const floorRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.15, 0.035, 8, 64),
    material(palette.red, { emissive: palette.red, emissiveIntensity: 1.1, transparent: true, opacity: 0.4, castShadow: false }),
  );
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.set(0, 0.01, -3.8);
  stageRoot.add(floorRing);
}

function makeCollectible(kind, x, z, index) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  let core;
  let ring;
  if (kind === "shard") {
    core = mesh(new THREE.OctahedronGeometry(0.25, 0), palette.yellow, { emissive: palette.yellow, emissiveIntensity: 1.7, metalness: 0.22, roughness: 0.26 });
    core.scale.set(0.8, 1.35, 0.8);
    core.position.y = 0.82;
    ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 6, 20), material(palette.yellow, { emissive: palette.yellow, emissiveIntensity: 1.2, transparent: true, opacity: 0.78, castShadow: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.82;
  } else {
    core = mesh(new THREE.IcosahedronGeometry(0.28, 1), palette.cyan, { emissive: palette.cyan, emissiveIntensity: 1.5, metalness: 0.18, roughness: 0.25 });
    core.position.y = 0.82;
    ring = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.035, 6, 20), material(palette.cyan, { emissive: palette.cyan, emissiveIntensity: 1.2, transparent: true, opacity: 0.7, castShadow: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.82;
  }
  group.add(core, ring);
  const groundGlow = mesh(new THREE.CircleGeometry(0.65, 20), kind === "shard" ? palette.yellow : palette.cyan, { emissive: kind === "shard" ? palette.yellow : palette.cyan, emissiveIntensity: 0.65, transparent: true, opacity: 0.1, castShadow: false });
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.015;
  group.add(groundGlow);
  group.userData = { kind, core, ring, groundGlow, baseY: 0.82, phase: index * 1.17 };
  return { group, x, z, kind, collected: false };
}

function makeLaser(x, z, length, speed, phase) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const glow = addBox(group, [length, 0.12, 0.28], [0, 0.36, 0], palette.red, { emissive: palette.red, emissiveIntensity: 0.75, transparent: true, opacity: 0.23, castShadow: false });
  const beam = addBox(group, [length, 0.055, 0.1], [0, 0.36, 0], 0xff91a5, { emissive: palette.red, emissiveIntensity: 2, castShadow: false });
  glow.material.depthWrite = false;
  group.rotation.y = phase;
  return { group, kind: "laser", length, speed, phase, beam };
}

function makeWindWall(data) {
  const group = new THREE.Group();
  group.position.set(data.x, 0, data.z);
  const vertical = data.axis === "x";
  const width = vertical ? 0.34 : 5.2;
  const depth = vertical ? 5.2 : 0.34;
  const glow = addBox(group, [width, 1.9, depth], [0, 0.92, 0], palette.orange, { emissive: palette.orange, emissiveIntensity: 0.32, transparent: true, opacity: 0.15, castShadow: false });
  glow.material.depthWrite = false;
  addBox(group, [width * 0.65, 1.75, depth * 0.65], [0, 0.92, 0], palette.yellow, { emissive: palette.orange, emissiveIntensity: 0.75, transparent: true, opacity: 0.22, castShadow: false });
  for (let i = -2; i <= 2; i += 1) {
    const streak = addBox(group, [vertical ? 0.05 : 0.13, 0.035, vertical ? 0.13 : 0.05], [vertical ? 0 : i * 0.83, 0.45 + (i + 2) * 0.21, vertical ? i * 0.83 : 0], palette.yellow, { emissive: palette.yellow, emissiveIntensity: 1.8, castShadow: false });
    streak.rotation.y = vertical ? 0 : Math.PI / 4;
  }
  group.userData.baseX = data.x;
  group.userData.baseZ = data.z;
  return { group, kind: "wind", axis: data.axis, range: data.range, speed: data.speed, phase: data.phase, width, depth };
}

function makeBeacon(x, z, index) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const base = mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.16, 8), palette.purple, { roughness: 0.55, metalness: 0.18 });
  base.position.y = 0.08;
  group.add(base);
  const pillar = mesh(new THREE.CylinderGeometry(0.12, 0.17, 1.28, 8), palette.cyanDark, { emissive: palette.cyanDark, emissiveIntensity: 0.65, transparent: true, opacity: 0.8 });
  pillar.position.y = 0.72;
  group.add(pillar);
  const cap = mesh(new THREE.OctahedronGeometry(0.25, 0), palette.cyan, { emissive: palette.cyan, emissiveIntensity: 1.7 });
  cap.position.y = 1.47;
  group.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 6, 32), material(palette.cyan, { emissive: palette.cyan, emissiveIntensity: 1.2, transparent: true, opacity: 0.78, castShadow: false }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.13;
  group.add(ring);
  const beam = addBox(group, [0.035, 3.2, 0.035], [0, 1.8, 0], palette.cyan, { emissive: palette.cyan, emissiveIntensity: 1.8, transparent: true, opacity: 0.18, castShadow: false });
  beam.material.depthWrite = false;
  const label = makeLabel(index === 0 ? "CHIMNEY 01" : index === 1 ? "CHIMNEY 02" : "CHIMNEY 03");
  label.position.y = 2.95;
  group.add(label);
  group.userData = { ring, cap, beam, label, delivered: false, index };
  return { group, x, z, delivered: false };
}

function resetTargetVisual(target, isActive) {
  target.group.userData.ring.material.opacity = isActive ? 0.95 : 0.22;
  target.group.userData.beam.material.opacity = isActive ? 0.3 : 0.07;
  target.group.userData.cap.material.emissiveIntensity = isActive ? 2 : 0.28;
  target.group.userData.label.material.opacity = isActive ? 1 : 0.33;
}

function makePlayerProjectile() {
  const group = new THREE.Group();
  const core = mesh(new THREE.SphereGeometry(0.16, 10, 10), palette.cyan, { emissive: palette.cyan, emissiveIntensity: 2.2, castShadow: false });
  group.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 5, 16), material(palette.cyan, { emissive: palette.cyan, emissiveIntensity: 1.4, transparent: true, opacity: 0.75, castShadow: false }));
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return group;
}

function makeEnemyProjectile() {
  const group = new THREE.Group();
  const core = mesh(new THREE.IcosahedronGeometry(0.2, 0), palette.red, { emissive: palette.red, emissiveIntensity: 1.55, castShadow: false });
  group.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 5, 16), material(palette.orange, { emissive: palette.orange, emissiveIntensity: 1.2, transparent: true, opacity: 0.7, castShadow: false }));
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return group;
}

function spawnBossProjectile(direction, radial = false) {
  const origin = boss.group.position.clone();
  origin.y = 0.85;
  const velocity = direction.clone().setY(0).normalize().multiplyScalar(radial ? 4.15 : 5.2);
  const group = makeEnemyProjectile();
  group.position.copy(origin);
  stageRoot.add(group);
  projectiles.push({ group, velocity, fromPlayer: false, life: 6 });
}

function fireCoo() {
  if (player.actionCooldown > 0) return;
  if (energy <= 0) {
    toast("NO CHARGE. ONLY EMOTIONAL NOISE.", "yellow");
    tone(120, 0.12, "square", 0.025);
    return;
  }
  player.actionCooldown = 0.52;
  energy -= 1;
  const direction = new THREE.Vector3(boss.group.position.x - player.x, 0, boss.group.position.z - player.z).normalize();
  const group = makePlayerProjectile();
  group.position.set(player.x, 1.05, player.z);
  stageRoot.add(group);
  projectiles.push({ group, velocity: direction.multiplyScalar(9.4), fromPlayer: true, life: 2.5 });
  spawnRing(new THREE.Vector3(player.x, 0.65, player.z), palette.cyan, 0.8);
  tone(480, 0.15, "triangle", 0.05, 820);
}

function handleAction() {
  if (gameState !== "playing") return;
  if (chapter === 0) useCooPulse();
  if (chapter === 1) handleDeliveryAction();
  if (chapter === 2) fireCoo();
}

function useCooPulse() {
  if (player.actionCooldown > 0) return;
  player.actionCooldown = 0.5;
  spawnRing(new THREE.Vector3(player.x, 0.52, player.z), palette.yellow, 1.25);
  tone(265, 0.15, "sine", 0.04, 410);
  let pulled = 0;
  collectibles.slice().forEach((item) => {
    if (distance2D(player.x, player.z, item.x, item.z) < 2.35) {
      collectItem(item);
      pulled += 1;
    }
  });
  if (!pulled) toast("COO ECHO: ABSOLUTELY NO ONE IMPRESSED.", "yellow");
}

function handleDeliveryAction() {
  if (player.actionCooldown > 0) return;
  const target = targets[activeTarget];
  if (target && distance2D(player.x, player.z, target.x, target.z) < 1.65) {
    player.actionCooldown = 0.55;
    target.delivered = true;
    target.group.userData.delivered = true;
    target.group.userData.cap.material = target.group.userData.cap.material.clone();
    target.group.userData.ring.material = target.group.userData.ring.material.clone();
    target.group.userData.cap.material.color.setHex(palette.yellow);
    target.group.userData.cap.material.emissive.setHex(palette.yellow);
    target.group.userData.ring.material.color.setHex(palette.yellow);
    target.group.userData.ring.material.emissive.setHex(palette.yellow);
    spawnBurst(new THREE.Vector3(target.x, 0.8, target.z), palette.yellow, 15, 1.15);
    spawnRing(new THREE.Vector3(target.x, 0.2, target.z), palette.yellow, 1.15);
    score += 450;
    activeTarget += 1;
    tone(330, 0.12, "triangle", 0.045, 620);
    toast(activeTarget === targets.length ? "THE CITY HAS A NIGHTLIGHT AGAIN." : "DELIVERED. THE CHIMNEY SIGNED FOR IT.", "cyan");
    targets.forEach((targetItem, index) => resetTargetVisual(targetItem, index === activeTarget && !targetItem.delivered));
    if (activeTarget >= targets.length) completeChapter();
    return;
  }
  flap();
}

function flap() {
  if (player.actionCooldown > 0) return;
  player.actionCooldown = 0.45;
  player.flapTimer = 0.95;
  player.invulnerable = Math.max(player.invulnerable, 0.5);
  spawnRing(new THREE.Vector3(player.x, 0.55, player.z), palette.violet, 1.0);
  spawnBurst(new THREE.Vector3(player.x, 0.48, player.z), palette.violet, 6, 0.5);
  tone(190, 0.1, "sine", 0.035, 370);
}

function performDash(direction) {
  if (player.dashCooldown > 0) return;
  const dashDirection = direction.lengthSq() > 0 ? direction.clone() : player.lastDirection.clone();
  player.dashCooldown = 0.82;
  player.dashTimer = 0.25;
  player.invulnerable = Math.max(player.invulnerable, 0.52);
  player.dashVelocity.copy(dashDirection).multiplyScalar(14.5);
  player.lastDirection.copy(dashDirection);
  spawnBurst(new THREE.Vector3(player.x, 0.52, player.z), palette.violet, 9, 0.8);
  spawnRing(new THREE.Vector3(player.x, 0.25, player.z), palette.violet, 0.75);
  tone(145, 0.11, "sawtooth", 0.032, 290);
}

function collectItem(item) {
  if (!item || item.collected) return;
  item.collected = true;
  const index = collectibles.indexOf(item);
  if (index !== -1) collectibles.splice(index, 1);
  item.group.visible = false;
  const color = item.kind === "shard" ? palette.yellow : palette.cyan;
  spawnBurst(new THREE.Vector3(item.x, 0.82, item.z), color, 12, 0.9);
  spawnRing(new THREE.Vector3(item.x, 0.2, item.z), color, 0.78);
  combo = Math.min(9, combo + 1);
  comboTimer = 2.65;
  score += (item.kind === "shard" ? 110 : 160) * Math.max(1, combo);
  tone(item.kind === "shard" ? 620 + combo * 25 : 510 + combo * 25, 0.11, "triangle", 0.035, 920 + combo * 28);
  if (combo > 1) toast(`${combo}X COMBO / TINY WINGS, BIG BUSINESS`, "cyan");
  if (chapter === 2) energy = Math.min(3, energy + 1);
}

function completeChapter() {
  if (transitionLock) return;
  transitionLock = true;
  score += Math.floor(Math.max(0, stageTime) * 12);
  spawnBurst(new THREE.Vector3(player.x, 0.7, player.z), palette.cyan, 32, 1.5);
  tone(420, 0.22, "triangle", 0.06, 720);
  setTimeout(() => {
    if (chapter < 2) {
      showStory(chapter + 1);
    } else {
      winGame();
    }
  }, 650);
}

function winGame() {
  gameState = "won";
  shell.classList.remove("playing");
  bossHud.classList.remove("visible");
  ui.endTitle.textContent = "The moon is back on the clock.";
  ui.endCopy.textContent = "The city survived. The cat has pivoted into a podcast. Your performance review says: \"surprisingly pigeon-shaped.\"";
  ui.finalScore.textContent = formatScore(score + player.hearts * 250);
  showOnly(endScreen);
  spawnBurst(new THREE.Vector3(0, 1.5, 0), palette.yellow, 70, 2.2);
  tone(310, 0.22, "triangle", 0.06, 520);
  setTimeout(() => tone(520, 0.28, "triangle", 0.05, 860), 180);
}

function gameOver(reason = "The cat sent a calendar invite.") {
  gameState = "gameover";
  shell.classList.remove("playing");
  bossHud.classList.remove("visible");
  ui.endTitle.textContent = reason;
  ui.endCopy.textContent = "The night shift has been reassigned to a raccoon with a forklift license. You were brave, stylish, and just a little too close to the lasers.";
  ui.finalScore.textContent = formatScore(score);
  showOnly(endScreen);
  tone(170, 0.25, "sawtooth", 0.05, 70);
}

function damagePlayer(reason) {
  if (player.invulnerable > 0 || gameState !== "playing") return;
  player.hearts -= 1;
  player.invulnerable = 1.35;
  player.dashTimer = 0;
  player.x = 0;
  player.z = chapter === 0 ? 5.4 : 5.8;
  player.velocity.set(0, 0, 0);
  spawnBurst(new THREE.Vector3(player.x, 0.75, player.z), palette.red, 18, 1);
  shakeCamera();
  tone(110, 0.18, "sawtooth", 0.045, 55);
  toast(reason || "A VERY PROFESSIONAL BONK.", "red");
  if (player.hearts <= 0) gameOver("The pigeon has left the building.");
  else stageTime = Math.max(stageTime, 22);
}

function updatePlayer(delta) {
  const direction = getMoveDirection();
  if (dashQueued) {
    performDash(direction);
    dashQueued = false;
  }
  if (actionQueued) {
    handleAction();
    actionQueued = false;
  }

  player.dashCooldown = Math.max(0, player.dashCooldown - delta);
  player.actionCooldown = Math.max(0, player.actionCooldown - delta);
  player.invulnerable = Math.max(0, player.invulnerable - delta);
  player.flapTimer = Math.max(0, player.flapTimer - delta);

  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - delta);
    player.x += player.dashVelocity.x * delta;
    player.z += player.dashVelocity.z * delta;
  } else {
    if (direction.lengthSq() > 0) {
      player.lastDirection.lerp(direction, Math.min(1, delta * 9));
      player.velocity.lerp(direction.multiplyScalar(5.25), Math.min(1, delta * 12));
    } else {
      player.velocity.multiplyScalar(Math.max(0, 1 - delta * 9));
    }
    player.x += player.velocity.x * delta;
    player.z += player.velocity.z * delta;
  }

  player.x = THREE.MathUtils.clamp(player.x, WORLD.minX + 0.75, WORLD.maxX - 0.75);
  player.z = THREE.MathUtils.clamp(player.z, WORLD.minZ + 0.75, WORLD.maxZ - 0.75);
  const flapHeight = player.flapTimer > 0 ? 0.8 + Math.sin((0.95 - player.flapTimer) * 15) * 0.08 : 0;
  const bob = Math.sin(elapsed * 8) * 0.035;
  player.group.position.set(player.x, flapHeight + bob, player.z);
  if (player.lastDirection.lengthSq() > 0.01) player.group.rotation.y = Math.atan2(player.lastDirection.x, player.lastDirection.z);
  const wingWave = player.dashTimer > 0 || player.flapTimer > 0 ? 0.65 : Math.sin(elapsed * 9) * 0.16;
  player.group.userData.wings[0].rotation.z = -0.3 - wingWave;
  player.group.userData.wings[1].rotation.z = 0.3 + wingWave;
  player.group.userData.shadow.scale.setScalar(player.flapTimer > 0 ? 0.72 : 1);
  player.group.userData.shadow.material.opacity = player.flapTimer > 0 ? 0.2 : 0.42;
  player.group.visible = player.invulnerable <= 0 || Math.floor(elapsed * 16) % 2 === 0;
}

function updateChapter(delta) {
  if (chapter === 0) updateChapterOne(delta);
  if (chapter === 1) updateChapterTwo(delta);
  if (chapter === 2) updateChapterThree(delta);
}

function updateChapterOne(delta) {
  hazards.forEach((hazard) => {
    if (hazard.kind !== "laser") return;
    hazard.group.rotation.y += hazard.speed * delta;
    hazard.beam.material.emissiveIntensity = 1.7 + Math.sin(elapsed * 9) * 0.45;
    if (player.flapTimer <= 0 && distanceToLaser(player.x, player.z, hazard) < 0.52) damagePlayer("LASER POINTER. VERY RUDE.");
  });
  updateDrones(delta);
  collectibles.forEach((item) => animateCollectible(item, delta));
  collectibles.slice().forEach((item) => {
    if (distance2D(player.x, player.z, item.x, item.z) < 0.82) collectItem(item);
  });
  if (collectibles.length === 0) completeChapter();
}

function updateChapterTwo(delta) {
  hazards.forEach((hazard) => {
    if (hazard.kind !== "wind") return;
    const offset = Math.sin(elapsed * hazard.speed + hazard.phase) * hazard.range;
    if (hazard.axis === "x") hazard.group.position.x = hazard.group.userData.baseX + offset;
    else hazard.group.position.z = hazard.group.userData.baseZ + offset;
    hazard.group.rotation.y += delta * 0.25;
    if (player.flapTimer <= 0) {
      const dx = Math.abs(player.x - hazard.group.position.x);
      const dz = Math.abs(player.z - hazard.group.position.z);
      if (dx < (hazard.width > hazard.depth ? 2.65 : 0.65) && dz < (hazard.depth > hazard.width ? 2.65 : 0.65)) damagePlayer("WIND WALL. ZERO HATS SURVIVED.");
    }
  });
  targets.forEach((target, index) => {
    const { ring, cap } = target.group.userData;
    ring.rotation.z += delta * (index === activeTarget ? 1.8 : 0.55);
    cap.rotation.y += delta * (index === activeTarget ? 2.3 : 0.7);
    resetTargetVisual(target, index === activeTarget && !target.delivered);
  });
  updateDrones(delta);
  if (activeTarget >= targets.length) completeChapter();
}

function updateChapterThree(delta) {
  if (!boss) return;
  boss.time += delta;
  boss.group.position.x = Math.sin(boss.time * 0.7) * 7.15;
  boss.group.position.z = -3.7 + Math.cos(boss.time * 0.54) * 1.65;
  boss.group.rotation.y += delta * 0.8;
  boss.group.userData.aura.rotation.z += delta * 0.85;
  boss.group.userData.head.position.y = 2.02 + Math.sin(boss.time * 2.6) * 0.05;
  boss.attackTimer -= delta;
  boss.radialTimer -= delta;
  if (boss.attackTimer <= 0) {
    const direction = new THREE.Vector3(player.x - boss.group.position.x, 0, player.z - boss.group.position.z);
    spawnBossProjectile(direction);
    boss.attackTimer = Math.max(0.68, 1.35 - (boss.maxHp - boss.hp) * 0.08);
    tone(88, 0.08, "square", 0.017, 66);
  }
  if (boss.radialTimer <= 0) {
    for (let index = 0; index < 4; index += 1) {
      const direction = new THREE.Vector3(Math.cos(index * TAU / 4 + boss.time), 0, Math.sin(index * TAU / 4 + boss.time));
      spawnBossProjectile(direction, true);
    }
    boss.radialTimer = 5.8;
    toast("THE CAT HAS DECLARED A SYNERGY CIRCLE.", "red");
  }
  collectibles.forEach((item) => animateCollectible(item, delta));
  collectibles.slice().forEach((item) => {
    if (distance2D(player.x, player.z, item.x, item.z) < 0.84) collectItem(item);
  });
  if (distance2D(player.x, player.z, boss.group.position.x, boss.group.position.z) < 1.45 && player.flapTimer <= 0) damagePlayer("THE CEO REQUESTS A HUG. DECLINED.");
  updateProjectiles(delta);
  if (boss.hp <= 0) completeChapter();
}

function updateDrones(delta) {
  drones.forEach((drone, index) => {
    let targetX = drone.baseX + Math.sin(elapsed * (0.7 + index * 0.08) + drone.phase) * 2.1;
    let targetZ = drone.baseZ + Math.cos(elapsed * (0.85 + index * 0.06) + drone.phase) * 1.35;
    if (drone.mode === "chase") {
      const chase = new THREE.Vector3(player.x - drone.group.position.x, 0, player.z - drone.group.position.z);
      if (chase.length() > 2.2) {
        chase.normalize().multiplyScalar(delta * 1.05);
        drone.group.position.x += chase.x;
        drone.group.position.z += chase.z;
      }
      targetX = drone.group.position.x + Math.sin(elapsed * 2 + drone.phase) * 0.04;
      targetZ = drone.group.position.z + Math.cos(elapsed * 2.2 + drone.phase) * 0.04;
    }
    if (drone.mode === "orbit") {
      drone.group.position.x = targetX;
      drone.group.position.z = targetZ;
    }
    drone.group.position.y = 0.15 + Math.sin(elapsed * 3 + drone.phase) * 0.11;
    drone.group.rotation.y += delta * 2.8;
    if (player.flapTimer <= 0 && distance2D(player.x, player.z, drone.group.position.x, drone.group.position.z) < 0.87) damagePlayer("A CLIPBOARD DRONE HAS BECOME SENTIENT.");
  });
}

function updateProjectiles(delta) {
  for (let index = projectiles.length - 1; index >= 0; index -= 1) {
    const projectile = projectiles[index];
    projectile.life -= delta;
    projectile.group.position.addScaledVector(projectile.velocity, delta);
    projectile.group.rotation.y += delta * 7;
    const outside = Math.abs(projectile.group.position.x) > 16 || Math.abs(projectile.group.position.z) > 13;
    if (projectile.life <= 0 || outside) {
      removeProjectile(index);
      continue;
    }
    if (projectile.fromPlayer) {
      if (boss && distance2D(projectile.group.position.x, projectile.group.position.z, boss.group.position.x, boss.group.position.z) < 1.15) {
        boss.hp -= 1;
        score += 700;
        spawnBurst(projectile.group.position.clone(), palette.cyan, 18, 1.1);
        spawnRing(new THREE.Vector3(boss.group.position.x, 0.28, boss.group.position.z), palette.cyan, 1.1);
        tone(250, 0.15, "sawtooth", 0.045, 620);
        removeProjectile(index);
      }
    } else if (player.flapTimer <= 0 && distance2D(projectile.group.position.x, projectile.group.position.z, player.x, player.z) < 0.78) {
      removeProjectile(index);
      damagePlayer("SYNERGY HAS MADE CONTACT.");
    }
  }
}

function removeProjectile(index) {
  const projectile = projectiles[index];
  if (!projectile) return;
  stageRoot.remove(projectile.group);
  projectiles.splice(index, 1);
}

function animateCollectible(item, delta) {
  const data = item.group.userData;
  data.core.rotation.x += delta * 1.7;
  data.core.rotation.y += delta * 2.1;
  data.ring.rotation.z += delta * 1.25;
  data.core.position.y = data.baseY + Math.sin(elapsed * 3.1 + data.phase) * 0.12;
  data.ring.position.y = data.core.position.y;
  data.groundGlow.material.opacity = 0.08 + Math.sin(elapsed * 3.1 + data.phase) * 0.025;
}

function distance2D(x1, z1, x2, z2) {
  return Math.hypot(x1 - x2, z1 - z2);
}

function distanceToLaser(x, z, hazard) {
  const angle = hazard.group.rotation.y;
  const dx = x - hazard.group.position.x;
  const dz = z - hazard.group.position.z;
  const along = THREE.MathUtils.clamp(dx * Math.cos(angle) + dz * Math.sin(angle), -hazard.length / 2, hazard.length / 2);
  const closestX = hazard.group.position.x + along * Math.cos(angle);
  const closestZ = hazard.group.position.z + along * Math.sin(angle);
  return distance2D(x, z, closestX, closestZ);
}

function getMoveDirection() {
  let x = 0;
  let z = 0;
  if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA") || heldKeys.has("a")) x -= 1;
  if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD") || heldKeys.has("d")) x += 1;
  if (heldKeys.has("ArrowUp") || heldKeys.has("KeyW") || heldKeys.has("w")) z -= 1;
  if (heldKeys.has("ArrowDown") || heldKeys.has("KeyS") || heldKeys.has("s")) z += 1;
  const direction = new THREE.Vector3(x, 0, z);
  if (direction.lengthSq() > 0) direction.normalize();
  return direction;
}

function spawnBurst(position, color, amount = 10, scale = 1) {
  for (let index = 0; index < amount; index += 1) {
    const particle = mesh(new THREE.SphereGeometry(0.045 + Math.random() * 0.04, 5, 5), color, { emissive: color, emissiveIntensity: 1.8, transparent: true, opacity: 0.9, castShadow: false });
    particle.position.copy(position);
    const velocity = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.15, Math.random() - 0.5).normalize().multiplyScalar((0.8 + Math.random() * 2.2) * scale);
    effectsRoot.add(particle);
    particles.push({ object: particle, velocity, life: 0.45 + Math.random() * 0.55, maxLife: 1, gravity: 1.4 });
  }
}

function spawnRing(position, color, scale = 1) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 28), material(color, { emissive: color, emissiveIntensity: 1.8, transparent: true, opacity: 0.85, castShadow: false }));
  ring.position.copy(position);
  ring.rotation.x = Math.PI / 2;
  ring.scale.setScalar(0.4 * scale);
  effectsRoot.add(ring);
  particles.push({ object: ring, velocity: new THREE.Vector3(), life: 0.48, maxLife: 0.48, ring: true, growth: 5 * scale });
}

function updateParticles(delta) {
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.life -= delta;
    if (particle.ring) {
      particle.object.scale.addScalar(delta * particle.growth);
      particle.object.material.opacity = Math.max(0, particle.life / particle.maxLife) * 0.85;
    } else {
      particle.velocity.y -= particle.gravity * delta;
      particle.object.position.addScaledVector(particle.velocity, delta);
      particle.object.material.opacity = Math.max(0, particle.life / particle.maxLife) * 0.9;
      particle.object.scale.multiplyScalar(0.985);
    }
    if (particle.life <= 0) {
      effectsRoot.remove(particle.object);
      particles.splice(index, 1);
    }
  }
}

let cameraShake = 0;
function shakeCamera() {
  cameraShake = 0.23;
}

function updateCamera(delta) {
  const targetX = THREE.MathUtils.clamp(player.x * 0.24, -2.4, 2.4);
  const targetZ = THREE.MathUtils.clamp(player.z * 0.16, -1.2, 1.2);
  const desired = new THREE.Vector3(targetX, 19.5, 17.5 + targetZ);
  camera.position.lerp(desired, Math.min(1, delta * 2.5));
  if (cameraShake > 0) {
    cameraShake = Math.max(0, cameraShake - delta);
    camera.position.x += (Math.random() - 0.5) * cameraShake * 0.65;
    camera.position.y += (Math.random() - 0.5) * cameraShake * 0.35;
  }
  camera.lookAt(targetX * 0.28, 0, targetZ * 0.25);
}

function updateAmbient() {
  if (moonGroup) {
    moonGroup.rotation.y = Math.sin(elapsed * 0.08) * 0.08;
    moonCore.scale.setScalar(1 + Math.sin(elapsed * 1.3) * 0.012);
  }
  cyanLight.intensity = 2.8 + Math.sin(elapsed * 1.7) * 0.25;
  purpleLight.intensity = 3.5 + Math.cos(elapsed * 1.1) * 0.35;
}

function toast(message, color = "cyan") {
  ui.toast.textContent = message;
  ui.toast.classList.toggle("red", color === "red");
  ui.toast.classList.toggle("yellow", color === "yellow");
  ui.toast.classList.add("visible");
  toastTimer = 2.1;
}

function updateToast(delta) {
  if (toastTimer <= 0) return;
  toastTimer -= delta;
  if (toastTimer <= 0) ui.toast.classList.remove("visible");
}

function initAudio() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;
  if (!audioContext) audioContext = new AudioContextConstructor();
  if (audioContext.state === "suspended") audioContext.resume();
}

function tone(frequency, duration, type = "sine", volume = 0.03, endFrequency = frequency) {
  if (!soundEnabled || !audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), audioContext.currentTime + duration);
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, audioContext.currentTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration + 0.03);
}

function resetRun() {
  score = 0;
  combo = 0;
  comboTimer = 0;
  player.hearts = 3;
  player.group.visible = true;
  elapsed = 0;
}

function startRun() {
  initAudio();
  resetRun();
  startScreen.classList.remove("visible");
  showStory(0);
  tone(260, 0.16, "triangle", 0.035, 420);
}

function onKeyDown(event) {
  const code = event.code || event.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "ShiftLeft", "ShiftRight"].includes(code)) event.preventDefault();
  heldKeys.add(code);
  heldKeys.add(event.key);
  if (event.repeat) return;
  if (code === "Space") actionQueued = true;
  if (code === "ShiftLeft" || code === "ShiftRight") dashQueued = true;
}

function onKeyUp(event) {
  heldKeys.delete(event.code || event.key);
  heldKeys.delete(event.key);
}

function bindTouchKey(button) {
  const key = button.dataset.key;
  const press = (event) => {
    event.preventDefault();
    heldKeys.add(key);
    button.classList.add("pressed");
    button.setPointerCapture?.(event.pointerId);
  };
  const release = (event) => {
    event.preventDefault();
    heldKeys.delete(key);
    button.classList.remove("pressed");
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
}

document.querySelectorAll(".touch-key").forEach(bindTouchKey);
touchAction.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  actionQueued = true;
  touchAction.classList.add("pressed");
  initAudio();
});
touchAction.addEventListener("pointerup", () => touchAction.classList.remove("pressed"));
touchAction.addEventListener("pointercancel", () => touchAction.classList.remove("pressed"));
touchDash.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  dashQueued = true;
  touchDash.classList.add("pressed");
  initAudio();
});
touchDash.addEventListener("pointerup", () => touchDash.classList.remove("pressed"));
touchDash.addEventListener("pointercancel", () => touchDash.classList.remove("pressed"));

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
window.addEventListener("blur", () => {
  heldKeys.clear();
  actionQueued = false;
  dashQueued = false;
});

startButton.addEventListener("click", startRun);
storyButton.addEventListener("click", () => {
  initAudio();
  beginChapter(pendingChapter);
  tone(330, 0.11, "triangle", 0.03, 540);
});
replayButton.addEventListener("click", startRun);
muteButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  muteButton.textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  if (soundEnabled) {
    initAudio();
    tone(440, 0.11, "sine", 0.025, 660);
  }
});

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(width, height, false);
}

window.addEventListener("resize", resize);
resize();
updateHud();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  elapsed += delta;
  updateAmbient();
  updateParticles(delta);
  updateToast(delta);
  if (gameState === "playing") {
    stageTime -= delta;
    if (comboTimer > 0) comboTimer -= delta;
    else combo = 0;
    if (stageTime <= 0) {
      damagePlayer("THE NIGHT SHIFT HAS EXPIRED.");
      if (gameState === "playing") stageTime = 28;
    }
    updatePlayer(delta);
    updateChapter(delta);
    updateCamera(delta);
    updateHud();
  } else {
    updateCamera(delta * 0.55);
  }
  if (renderer) renderer.render(scene, camera);
}

animate();
