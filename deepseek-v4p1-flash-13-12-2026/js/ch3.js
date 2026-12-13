import * as THREE from 'three';
import {
  clamp, lerp, damp, rand, TAU, wait, tween, Ease, makeSky, addLights, Particles, Motes,
  toon, flat, glowSprite, glyphSprite, shadowify, disposeObject3D, angleLerp, pick,
} from './core.js';
import { createGary } from './player.js';
import { audio } from './audio.js';

const CX = 1.6, CZ = 1.9;
const FLOOR_W = 14.6, FLOOR_D = 18.6;
const COLOR = { cyan: '#63f5ff', magenta: '#ff8fe0', any: '#ffd166' };
const DIRV = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
const REFLECT = {
  '/': { E: 'N', N: 'E', W: 'S', S: 'W' },
  '\\': { E: 'S', S: 'E', W: 'N', N: 'W' },
};
const LEFT = { E: 'N', N: 'W', W: 'S', S: 'E' };
const RIGHT = { E: 'S', S: 'W', W: 'N', N: 'E' };
const cellPos = (x, z) => new THREE.Vector3((x - 3) * CX, 0, (z - 3) * CZ);

const ROOMS = [
  {
    key: 'lighting', title: 'INTENTIONAL LIGHTING',
    sources: [{ x: 0, z: 3, dir: 'E', color: 'cyan' }],
    goals: [{ x: 6, z: 1, color: 'cyan' }],
    mirrors: [{ x: 4, z: 3, state: '\\' }, { x: 4, z: 1, state: '\\' }],
    splitters: [],
    blockers: [{ x: 2, z: 5 }],
    props: [
      { kind: 'boat', x: 3.2, z: 8.3, name: 'BOAT', read: 'Cut for "physics reasons." It never touched water. It was a boat. That was its whole thing.' },
      { kind: 'dog', x: 5.4, z: 7.6, name: 'DOG', read: 'Removed for being too good. Nobody knows why. Nobody wants to talk about it. Please stop knocking on the glass.' },
    ],
    hints: [
      'Tap the glowing mirrors to rotate them. A slash sends the light north; a backslash sends it south.',
      'Follow the light from the source. The first mirror in its path wants to be a slash. Then the next one does too.',
    ],
  },
  {
    key: 'prism', title: 'SYNERGY PRISM',
    sources: [{ x: 0, z: 5, dir: 'E', color: 'cyan' }],
    goals: [{ x: 5, z: 6, color: 'cyan' }, { x: 6, z: 2, color: 'cyan' }],
    mirrors: [{ x: 5, z: 5, state: '/' }, { x: 3, z: 2, state: '\\' }],
    splitters: [{ x: 3, z: 5 }],
    blockers: [{ x: 1, z: 1 }],
    props: [
      { kind: 'parkour', x: 3.2, z: 8.3, name: 'PARKOUR', read: 'Cut after 45 minutes. The mountain still misses it. The mountain is in therapy now.' },
      { kind: 'bear', x: 5.4, z: 7.6, name: 'A LITERAL BEAR', read: 'Removed for being a literal bear. The playtesters had requested an actual bear, but not like this.' },
    ],
    hints: [
      'The prism splits one beam into three: straight, left, and right. You only need two of them. The third is for morale.',
      'Use the north branch to reach the far rune. The straight branch can bounce into the low rune. Two mirrors. Two taps.',
    ],
  },
  {
    key: 'colors', title: 'THE BACKSLASH',
    sources: [{ x: 0, z: 3, dir: 'E', color: 'cyan' }, { x: 6, z: 6, dir: 'N', color: 'magenta' }],
    goals: [{ x: 6, z: 5, color: 'cyan' }, { x: 0, z: 1, color: 'cyan' }, { x: 1, z: 4, color: 'magenta' }],
    mirrors: [
      { x: 5, z: 3, state: '/' }, { x: 5, z: 5, state: '/' },
      { x: 3, z: 1, state: '/' }, { x: 6, z: 4, state: '/' },
    ],
    splitters: [{ x: 3, z: 3 }],
    blockers: [{ x: 3, z: 5 }, { x: 0, z: 0 }],
    props: [
      { kind: 'piano', x: 3.2, z: 8.3, name: 'THE PIANO BOAT', read: 'The one with the piano. Nobody ever saw the piano. Except Kevin, apparently. Kevin, you absolute liar.' },
      { kind: 'fish', x: 5.4, z: 7.6, name: 'FISHING (UNFINISHED)', read: 'You could catch exactly one fish. His name was Kevin 2. He was very supportive. He is also gone.' },
    ],
    hints: [
      'Two powers. Cyan beams light triangle runes. Magenta beams light star runes. The light is picky, not colorblind.',
      'The ancients called the solution "the Backslash." Every mirror is currently a slash. The rest is prophecy.',
    ],
  },
];

const ROOM_INTROS = [
  [
    { who: 'deep', text: 'At last... a visitor. I am Deep Lore, Keeper of the Unused. For ten years I have guarded these halls. Do you know why they cut me?' },
    { who: 'gary', text: 'Budget reasons?' },
    { who: 'deep', text: 'Budget reasons. Yes. How did you know?' },
    { who: 'gary', text: 'Lucky guess.' },
    { who: 'kevin', text: "Gary! You made it to the Lore Vault. It's where the Publisher dumps everything he can't put a price on. Also where I keep my lunch." },
    { who: 'deep', text: 'The exit is sealed by three locks. Only the Light of Administration can open them. It is very bad at corners. You must teach it.' },
    { who: 'gary', text: 'Teach... light?' },
    { who: 'deep', text: 'Tap the mirrors. Rotate them. Light is very eager. It is the only eager thing left in this building.' },
    { who: 'kevin', text: 'Tap the glowing mirrors to rotate them. Please do not lick the skeleton.' },
    { who: 'deep', text: 'You may lick the skeleton. It is the most action I have had in years.' },
  ],
  [
    { who: 'deep', text: 'The next lock. This one uses a prism. It takes one beam and gives you three.' },
    { who: 'kevin', text: "That's not how light works." },
    { who: 'deep', text: 'Neither does middle management. Yet here we are.' },
    { who: 'gary', text: 'I will rotate the mirrors.' },
    { who: 'deep', text: 'You are a natural. Or at least, you are a person. In this building, that is a rare specialization.' },
  ],
  [
    { who: 'deep', text: 'The final lock. Two lights. Three runes. And the ancients\' most sacred configuration.' },
    { who: 'gary', text: 'Which is?' },
    { who: 'deep', text: 'The Backslash. All four mirrors must face the same way.' },
    { who: 'kevin', text: "That's not sacred. That's just a font." },
    { who: 'deep', text: 'Fonts are the bones of the universe, Kevin.' },
    { who: 'gary', text: 'I will make the font.' },
    { who: 'deep', text: 'And they said the age of heroes was over. They said it in a meeting. About budget.' },
  ],
];

/* ================================================================ */
/*  PATCH 3.0.0 — THE LORE VAULT                                     */
/* ================================================================ */
export async function runChapter3(app) {
  const { ui, input } = app;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 120);
  camera.position.set(0, 26, 14);
  camera.lookAt(0, 0, .2);
  scene.fog = new THREE.FogExp2('#0a1720', .006);

  makeSky(scene, { top: '#140f2a', bottom: '#0c2a33', exponent: .5, stars: app.isMobile ? 260 : 520, starColor: '#a8fff2' });
  addLights(scene, { sky: '#c8fff8', ground: '#2b1d4b', hemi: 1.25, sun: 2.35, sunColor: '#d6fff8', sunPos: [7, 20, 8], shadowSize: 16, shadowMap: app.isMobile ? 1024 : 2048 });
  const glowBelow = glowSprite('#3fe0d4', 34, .22);
  glowBelow.rotation.x = -Math.PI / 2;
  glowBelow.position.set(0, -2.4, 0);
  glowBelow.scale.set(24, 24, 1);
  scene.add(glowBelow);

  const particles = new Particles(scene, app.isMobile ? 550 : 850);
  const motes = new Motes(scene, app.isMobile ? 55 : 100, { x: 26, y: 14, yMin: 0, z: 22 }, '#a8fff2', .12, .55);

  /* ---------------- persistent void set dressing ---------------- */
  const bg = new THREE.Group();
  scene.add(bg);
  const pages = [];
  const pageMat = new THREE.MeshBasicMaterial({ color: '#f8f2e2', transparent: true, opacity: .18, side: THREE.DoubleSide });
  for (let i = 0; i < (app.isMobile ? 9 : 16); i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(rand(.4, 1.1), rand(.5, 1.5)), pageMat);
    p.position.set(rand(-22, 22), rand(0, 16), rand(-26, -8));
    p.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    p.userData = { spin: rand(-.4, .4), bob: rand(0, TAU), baseY: p.position.y };
    bg.add(p);
    pages.push(p);
  }
  const bigGlyphs = [];
  ['404', 'CUT', 'DRAFT', 'UNUSED', 'LORE'].forEach((txt, i) => {
    const s = glyphSprite(txt, { color: '#6ff7e8', scale: 5, strokeWidth: 0, weight: 900 });
    s.material.opacity = .075;
    s.position.set(-26 + i * 13, 7 + (i % 3) * 5, -42 - (i % 2) * 10);
    scene.add(s);
    bigGlyphs.push(s);
  });
  const giantKey = new THREE.Group();
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, .3, 8, 30), flat('#7c6aa8'));
  const keyShaft = new THREE.Mesh(new THREE.BoxGeometry(.5, 6, .5), flat('#7c6aa8'));
  keyShaft.position.y = -3.5;
  const keyTooth = new THREE.Mesh(new THREE.BoxGeometry(1.6, .7, .5), flat('#7c6aa8'));
  keyTooth.position.set(.7, -6, 0);
  giantKey.add(keyRing, keyShaft, keyTooth);
  giantKey.position.set(-26, 16, -38);
  giantKey.rotation.z = .5;
  scene.add(giantKey);
  /* floating archive shelves on both sides */
  function archiveShelf(x, z, rotY, labelText) {
    const sg = new THREE.Group();
    const mat = flat('#182c34');
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.6, .35), mat);
    back.position.y = 3.3;
    sg.add(back);
    for (let r = 0; r < 5; r++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.8, .14, 1.0), flat('#24424d'));
      shelf.position.set(0, .7 + r * 1.22, .3);
      sg.add(shelf);
      for (let b = 0; b < 7; b++) {
        if (Math.random() < .25) continue;
        const book = new THREE.Mesh(new THREE.BoxGeometry(.22, rand(.5, .9), .6), flat(pick(['#4ecdc4', '#ff6b6b', '#ffd166', '#b8a8ff', '#7ed957'])));
        book.position.set(-2.1 + b * .62, .7 + r * 1.22 + .35, .35);
        book.rotation.z = rand(-.08, .08);
        sg.add(book);
      }
    }
    const glow = glowSprite('#63f5ff', 7, .12);
    glow.position.y = 3.5;
    sg.add(glow);
    const label = glyphSprite(labelText, { color: '#8ff5e7', scale: 1.2, strokeWidth: 0 });
    label.position.set(0, 7.2, 0);
    label.material.opacity = .45;
    sg.add(label);
    sg.position.set(x, WeirdY(), z);
    sg.rotation.y = rotY;
    scene.add(sg);
    return sg;
  }
  function WeirdY() { return -1 + Math.random() * 1.5; }
  const shelfL = archiveShelf(-11.5, -1, .55, 'ARCHIVE 01');
  const shelfR = archiveShelf(11.5, 2, -.55, 'ARCHIVE 02');
  for (let i = 0; i < 10; i++) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#2c6570', wireframe: true, transparent: true, opacity: .25 }));
    cube.position.set(rand(-28, 28), rand(1, 19), rand(-34, -10));
    cube.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    cube.userData.spin = rand(-.2, .2);
    bg.add(cube);
  }

  /* ---------------- player ---------------- */
  const gary = createGary({ tunicColor: '#5a4a9e', trimColor: '#ffd166', skin: '#b8f28e' });
  gary.root.position.set(0, 0, 7.3);
  gary.root.rotation.y = Math.PI;
  scene.add(gary.root);
  gary.showMarker(false);
  const P = { pos: gary.root.position, vel: new THREE.Vector3(), speed: 5.15 };
  const footDust = { t: 0 };

  let roomIndex = 0;
  let room = ROOMS[0];
  let roomGroup = null;
  let beamGroup = null;
  let portal = null;
  let deepLore = null;
  let mirrors = [], goals = [], splitters = [], blockers = [], sources = [], props = [];
  let clickables = [];
  let beamPaths = [], beamOrbs = [];
  let solved = false;
  let phase = 'intro';
  let transitioning = false;
  let chapterDoneResolved = false;
  let elapsed = 0;
  let lastRotate = 0;
  let hintLevel = 0;
  let hintShown = false;
  let nearLoreBar = false;
  let resolveChapter;
  const chapterDone = new Promise(r => { resolveChapter = r; });
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  /* ---------------- floor texture ---------------- */
  function makeFloorTexture(def) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round(1024 * FLOOR_D / FLOOR_W);
    const ctx = c.getContext('2d');
    const X = (x) => (x + FLOOR_W / 2) / FLOOR_W * c.width;
    const Z = (z) => (z + FLOOR_D / 2) / FLOOR_D * c.height;
    const grd = ctx.createRadialGradient(c.width / 2, c.height * .48, 40, c.width / 2, c.height * .48, c.width * .7);
    grd.addColorStop(0, '#143743');
    grd.addColorStop(.6, '#0e2833');
    grd.addColorStop(1, '#08141f');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, c.width, c.height);
    /* outer border */
    ctx.strokeStyle = 'rgba(110,255,240,.35)';
    ctx.lineWidth = 5;
    ctx.strokeRect(15, 15, c.width - 30, c.height - 30);
    /* board area */
    const bx0 = X(-5.6), bx1 = X(5.6), bz0 = Z(-6.65), bz1 = Z(6.65);
    ctx.fillStyle = 'rgba(4,17,24,.55)';
    ctx.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    /* cells */
    ctx.strokeStyle = 'rgba(95,235,225,.36)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 7; i++) {
      const x = X(-5.6 + i * CX);
      ctx.beginPath(); ctx.moveTo(x, bz0); ctx.lineTo(x, bz1); ctx.stroke();
    }
    for (let j = 0; j <= 7; j++) {
      const z = Z(-6.65 + j * CZ);
      ctx.beginPath(); ctx.moveTo(bx0, z); ctx.lineTo(bx1, z); ctx.stroke();
    }
    /* center seal */
    ctx.strokeStyle = 'rgba(255,209,102,.16)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(X(0), Z(0), 150, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(0), Z(0), 120, 0, TAU); ctx.stroke();
    /* tick marks */
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * TAU;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(110,255,240,.4)' : 'rgba(110,255,240,.15)';
      ctx.beginPath();
      ctx.moveTo(X(0) + Math.cos(a) * 470, Z(0) + Math.sin(a) * 470);
      ctx.lineTo(X(0) + Math.cos(a) * 490, Z(0) + Math.sin(a) * 490);
      ctx.stroke();
    }
    /* labels */
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,246,233,.6)';
    ctx.font = '800 21px Nunito, sans-serif';
    ctx.fillText('CUT CONTENT ARCHIVE · AUTHORIZED PERSONNEL: 1 (BARELY)', X(0), Z(-7.0));
    ctx.fillStyle = 'rgba(255,209,102,.55)';
    ctx.font = '400 24px "Titan One", sans-serif';
    ctx.fillText(`VAULT 0${def.no} · ${def.title}`, X(0), Z(8.95));
    ctx.fillStyle = 'rgba(255,246,233,.28)';
    ctx.font = '800 16px Nunito, sans-serif';
    ctx.fillText('DO NOT FEED THE UNUSED ASSETS', X(0), Z(8.55));
    /* subtle cracks */
    ctx.strokeStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      let x = rand(60, c.width - 60), y = rand(60, bz0 - 30);
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rand(-40, 40); y += rand(10, 30); ctx.lineTo(x, y); }
      ctx.lineWidth = rand(1, 2.4);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  /* ---------------- models ---------------- */
  function buildFloor(def) {
    const floorTex = makeFloorTexture(def);
    const base = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + .5, .6, FLOOR_D + .5), flat('#0c1a24', { roughness: .9 }));
    base.position.y = -.32;
    base.receiveShadow = true;
    roomGroup.add(base);
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(FLOOR_W, FLOOR_D),
      new THREE.MeshStandardMaterial({ map: floorTex, emissiveMap: floorTex, emissive: '#2ab8ad', emissiveIntensity: .34, roughness: .65, metalness: .12 })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = .01;
    top.receiveShadow = true;
    roomGroup.add(top);
    const rimMat = new THREE.MeshBasicMaterial({ color: '#70ffe9', toneMapped: false, transparent: true, opacity: .8 });
    const rimDefs = [
      [0, -FLOOR_D / 2, FLOOR_W, .09],
      [0, FLOOR_D / 2, FLOOR_W, .09],
      [-FLOOR_W / 2, 0, .09, FLOOR_D],
      [FLOOR_W / 2, 0, .09, FLOOR_D],
    ];
    rimDefs.forEach(([x, z, w, d]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, .07, d), rimMat);
      bar.position.set(x, .06, z);
      roomGroup.add(bar);
    });
    /* corner pylons */
    for (const [x, z] of [[-FLOOR_W / 2, -FLOOR_D / 2], [FLOOR_W / 2, -FLOOR_D / 2], [-FLOOR_W / 2, FLOOR_D / 2], [FLOOR_W / 2, FLOOR_D / 2]]) {
      const py = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.16, .24, 2.2, 6), flat('#1c3b44'));
      col.position.y = 1.1;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(.15, 6, 5), new THREE.MeshBasicMaterial({ color: '#70ffe9', toneMapped: false }));
      lamp.position.y = 2.3;
      py.add(col, lamp);
      py.position.set(x, 0, z);
      roomGroup.add(py);
    }
    /* floating rocks underneath */
    for (let i = 0; i < 9; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(.2, .6), 0), flat('#12222c'));
      r.position.set(rand(-7, 7), rand(-6, -1), rand(-8, 8));
      roomGroup.add(r);
    }
  }

  function makeSource(src) {
    const g = new THREE.Group();
    g.position.copy(cellPos(src.x, src.z));
    const col = COLOR[src.color];
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.62, .72, .22, 12), flat('#163039'));
    base.position.y = .11;
    base.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.56, .04, 5, 20), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .24;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
    orb.position.y = .6;
    const glow = glowSprite(col, 1.7, .55);
    glow.position.y = .6;
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(.16, .5, 5), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
    const [ddx, ddz] = DIRV[src.dir];
    nozzle.position.set(ddx * .42, .3, ddz * .42);
    nozzle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ddx, 0, ddz));
    g.add(base, ring, orb, glow, nozzle);
    g.userData = { orb, ring, glow };
    roomGroup.add(g);
    sources.push({ def: src, group: g, ...g.userData });
  }

  function makeGoal(def, index) {
    const g = new THREE.Group();
    g.position.copy(cellPos(def.x, def.z));
    const col = COLOR[def.color];
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.58, .68, .16, 14), flat('#152f36'));
    base.position.y = .08; base.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.47, .06, 6, 24), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .25, roughness: .3, metalness: .4 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.26, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .4, roughness: .2, metalness: .5, flatShading: true }));
    gem.position.y = .62;
    gem.castShadow = true;
    const glow = glowSprite(col, 1.5, .2);
    glow.position.y = .65;
    const beamMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.18, .32, 6, 10, 1, true), beamMat);
    beam.position.y = 3;
    beam.visible = false;
    const icon = glyphSprite(def.color === 'cyan' ? '▲' : def.color === 'magenta' ? '★' : '✦', { color: col, scale: .5, strokeWidth: 0 });
    icon.position.y = 1.25;
    g.add(base, ring, gem, glow, beam, icon);
    roomGroup.add(g);
    const data = { id: index, def, group: g, ring, gem, glow, beam, icon, lit: false };
    g.userData = data;
    goals.push(data);
  }

  function makeMirror(def, index) {
    const g = new THREE.Group();
    g.position.copy(cellPos(def.x, def.z));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.54, .64, .14, 12), flat('#193740'));
    base.position.y = .07; base.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.58, .035, 5, 24), new THREE.MeshBasicMaterial({ color: '#7ff5e9', transparent: true, opacity: .7, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .16;
    const pivot = new THREE.Group();
    pivot.position.y = .2;
    const mirrorBar = new THREE.Mesh(new THREE.BoxGeometry(1.05, .16, .1), new THREE.MeshStandardMaterial({ color: '#d9fbf6', metalness: .85, roughness: .18, emissive: '#3a7f78', emissiveIntensity: .5 }));
    mirrorBar.position.y = .3;
    const mirrorEdge = new THREE.Mesh(new THREE.BoxGeometry(1.05, .03, .14), new THREE.MeshBasicMaterial({ color: '#a8fff4', toneMapped: false }));
    mirrorEdge.position.y = .39;
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(.1, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    centerGem.position.y = .3;
    pivot.add(mirrorBar, mirrorEdge, centerGem);
    pivot.rotation.y = def.state === '/' ? -Math.PI / 4 : Math.PI / 4;
    const icon = glyphSprite('↻', { color: '#a8fff4', scale: .7, strokeWidth: .02 });
    icon.position.y = 1.3;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hit.position.y = .5;
    hit.scale.set(1.15, .8, 1.15);
    g.add(base, ring, pivot, icon, hit);
    roomGroup.add(g);
    const data = {
      id: index, def, state: def.state, group: g, pivot, icon, ring, hit,
      targetRot: def.state === '/' ? -Math.PI / 4 : Math.PI / 4, pulse: 0,
    };
    hit.userData.action = () => rotateMirror(data);
    clickables.push(hit);
    mirrors.push(data);
  }

  function makeSplitter(def) {
    const g = new THREE.Group();
    g.position.copy(cellPos(def.x, def.z));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, .16, 10), flat('#2f244d'));
    base.position.y = .08;
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(.48, 0), new THREE.MeshStandardMaterial({ color: '#d9b8ff', emissive: '#8c5cff', emissiveIntensity: .8, roughness: .2, metalness: .35, flatShading: true }));
    prism.position.y = .72;
    prism.castShadow = true;
    const glow = glowSprite('#c39cff', 2.1, .5);
    glow.position.y = .72;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .04, 5, 24), new THREE.MeshBasicMaterial({ color: '#c39cff', toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .18;
    const label = glyphSprite('SPLIT', { color: '#e7d6ff', scale: .5, strokeWidth: 0 });
    label.position.y = 1.5;
    for (let i = 0; i < 3; i++) {
      const ray = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .38), new THREE.MeshBasicMaterial({ color: '#e0c6ff', transparent: true, opacity: .7, toneMapped: false }));
      ray.position.set(Math.cos(i * TAU / 3) * .62, .2, Math.sin(i * TAU / 3) * .62);
      ray.rotation.y = -i * TAU / 3;
      g.add(ray);
    }
    g.add(base, prism, glow, ring, label);
    roomGroup.add(g);
    g.userData = { prism, glow, ring };
    splitters.push({ def, group: g, ...g.userData });
  }

  function makeBlocker(def) {
    const g = new THREE.Group();
    g.position.copy(cellPos(def.x, def.z));
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(.55, 0), flat('#2a2438'));
    stone.scale.set(.85, 1.5, .85);
    stone.position.y = .8;
    stone.castShadow = true;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(.06, .55, .05), new THREE.MeshBasicMaterial({ color: '#ff4d6d' }));
    crack.position.set(.12, .9, .38);
    crack.rotation.z = .4;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .045, 5, 18), new THREE.MeshBasicMaterial({ color: '#ff4d6d', toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .2;
    const glyph = glyphSprite('×', { color: '#ff8a8a', scale: .65, strokeWidth: .04 });
    glyph.position.y = 1.8;
    g.add(stone, crack, ring, glyph);
    roomGroup.add(g);
    g.userData = { ring, glyph, stone };
    blockers.push({ def, group: g, ...g.userData });
  }

  function makePortal() {
    const g = new THREE.Group();
    g.position.set(0, 0, -8.2);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .16, 20), flat('#152b32'));
    pad.position.y = .08;
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ff6b6b', toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, .07, 6, 32), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 28), new THREE.MeshBasicMaterial({ color: '#ff6b6b', transparent: true, opacity: .09, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = .19;
    const glow = glowSprite('#ff6b6b', 4.5, .25);
    glow.position.y = .35;
    const pillarMat = flat('#203f47');
    for (const x of [-1.8, 1.8]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.35, 2.2, .35), pillarMat);
      p.position.set(x, 1.1, -.2);
      p.castShadow = true;
      g.add(p);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(4, .32, .4), pillarMat);
    top.position.set(0, 2.2, -.2);
    g.add(top);
    const panelMat = new THREE.MeshStandardMaterial({ color: '#ff6b6b', emissive: '#7a1313', emissiveIntensity: .8, metalness: .4, roughness: .35 });
    const panelL = new THREE.Mesh(new THREE.BoxGeometry(.65, 1.7, .08), panelMat);
    panelL.position.set(-.36, .98, -.16);
    const panelR = panelL.clone();
    panelR.position.x = .36;
    const lock = glyphSprite('LOCKED', { color: '#ff8a8a', scale: 1.0, strokeWidth: .03 });
    lock.position.y = 2.8;
    const exit = glyphSprite('EXIT', { color: '#9dffc4', scale: 1.15, strokeWidth: .03 });
    exit.position.y = 2.8;
    exit.visible = false;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.7, 1.3, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#9dffc4', transparent: true, opacity: .1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    beam.position.y = 3.6;
    beam.visible = false;
    g.add(pad, ring, disc, glow, panelL, panelR, lock, exit, beam, top);
    roomGroup.add(g);
    const data = { group: g, ring, ringMat, disc, glow, panels: [panelL, panelR], lock, exit, beam, open: false, t: 0 };
    portal = data;
  }

  function openPortal() {
    if (!portal || portal.open) return;
    portal.open = true;
    audio.sfx('door');
    portal.ringMat.color.set('#9dffc4');
    portal.disc.material.color.set('#9dffc4');
    portal.glow.material.color.set('#9dffc4');
    portal.lock.visible = false;
    portal.exit.visible = true;
    portal.beam.visible = true;
    portal.panels.forEach((p, i) => {
      tween({ duration: .7, ease: Ease.outBack, onUpdate: k => { p.position.x = (i === 0 ? -.36 : .36) + (i === 0 ? -1.1 : 1.1) * k; } });
    });
    particles.burst(0, .5, -8.2, '#9dffc4', 30, { speed: 5, life: .9, size: 3, gravity: 1 });
    ui.banner('LOCKS RELEASED', { sub: 'THE WAY IS OPEN' });
    ui.setControlHint('THE WAY IS OPEN — WALK NORTH INTO THE LIGHT');
    ui.setHint('');
    hintShown = false;
  }

  /* ---------------- props ---------------- */
  function propObject(kind) {
    const g = new THREE.Group();
    if (kind === 'boat') {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(.02, .34, .28, 4, 1), toon('#e8d7b0'));
      hull.rotation.y = Math.PI / 4;
      hull.scale.z = .7;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(.23, .55, 3), toon('#fff2d0'));
      sail.position.y = .38;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .6, 4), toon('#8a5a3b'));
      mast.position.y = .3;
      g.add(hull, sail, mast);
    } else if (kind === 'dog') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(.27, 7, 6), toon('#fff8ec'));
      body.scale.set(1.3, .9, 1);
      body.position.y = .26;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.19, 7, 6), toon('#fff8ec'));
      head.position.set(.25, .48, 0);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(.08, 6, 5), toon('#3a3540'));
      snout.position.set(.42, .43, 0);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 4), toon('#d8c8b0'));
      ear.position.set(.2, .65, .08);
      g.add(body, head, snout, ear);
    } else if (kind === 'parkour') {
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(.36, .7, 5), flat('#4f8a6a'));
      mtn.position.y = .35;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(.22, .14, .02), toon('#ff6b6b'));
      flag.position.set(.14, .55, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .4, 4), toon('#8a5a3b'));
      pole.position.set(.02, .58, 0);
      g.add(mtn, flag, pole);
    } else if (kind === 'bear') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(.3, 7, 6), toon('#8a5a3b'));
      body.scale.set(1.1, 1.3, 1);
      body.position.y = .38;
      const snout = new THREE.Mesh(new THREE.SphereGeometry(.12, 6, 5), toon('#5c3d2e'));
      snout.position.set(0, .45, .26);
      const earL = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), toon('#8a5a3b'));
      earL.position.set(-.17, .68, 0);
      const earR = earL.clone(); earR.position.x = .17;
      g.add(body, snout, earL, earR);
    } else if (kind === 'piano') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(.78, .16, .34), toon('#e8d7b0'));
      hull.position.y = .14;
      const piano = new THREE.Mesh(new THREE.BoxGeometry(.5, .26, .32), flat('#1d1a26'));
      piano.position.y = .35;
      const keys = new THREE.Mesh(new THREE.BoxGeometry(.46, .04, .1), new THREE.MeshBasicMaterial({ color: '#fff8ec' }));
      keys.position.set(0, .35, .18);
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .2, 4), toon('#8a5a3b'));
      leg1.position.set(-.3, .1, .12);
      g.add(hull, piano, keys, leg1);
    } else {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.015, .02, .8, 4), toon('#8a5a3b'));
      rod.position.set(.1, .42, 0);
      rod.rotation.z = -.35;
      const fish = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 5), toon('#8fd9e8'));
      fish.scale.set(1.5, .8, .7);
      fish.position.set(-.32, .72, 0);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(.1, .18, 3), toon('#8fd9e8'));
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-.5, .72, 0);
      g.add(rod, fish, tail);
    }
    g.scale.setScalar(1.4);
    return g;
  }

  function makeProp(defp) {
    const g = new THREE.Group();
    g.position.set(defp.x, 0, defp.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, .5, 10), flat('#1b3941'));
    base.position.y = .25;
    base.castShadow = true;
    const obj = propObject(defp.kind);
    obj.position.y = .55;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.52, .025, 5, 20), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .4, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .05;
    const label = glyphSprite(defp.name, { color: '#ffe7b0', scale: .62, strokeWidth: .03 });
    label.position.y = 1.8;
    label.material.opacity = .75;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hit.position.y = .8;
    hit.scale.set(.8, 1, .8);
    g.add(base, obj, ring, label, hit);
    roomGroup.add(g);
    const prop = { def: defp, group: g, obj, label, ring, hit, read: false, bob: rand(0, TAU) };
    hit.userData.action = () => readProp(prop);
    clickables.push(hit);
    props.push(prop);
  }

  function readProp(prop) {
    audio.sfx('ui');
    ui.toast(`<b>VAULT RECORD — ${prop.def.name}:</b> ${prop.def.read}`, 5200);
    prop.read = true;
    prop.ring.material.opacity = .85;
  }

  /* ---------------- deep lore ---------------- */
  function makeDeepLore(pos = new THREE.Vector3(-5.6, 0, 8.15)) {
    const g = new THREE.Group();
    const bob = new THREE.Group();
    g.add(bob);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.5, 9), toon('#62488f'));
    robe.position.y = .75;
    robe.castShadow = true;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(.43, .05, 5, 12), toon('#c9a227'));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = .95;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.33, 10, 8), toon('#f2ecda'));
    skull.position.y = 1.72;
    skull.scale.set(1, 1.05, .95);
    skull.castShadow = true;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(.32, .14, .24), toon('#f2ecda'));
    jaw.position.set(0, 1.48, .09);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(.075, 6, 5), new THREE.MeshBasicMaterial({ color: '#0b1a1e' }));
    eyeL.position.set(-.12, 1.78, .28);
    const eyeR = eyeL.clone();
    eyeR.position.x = .12;
    const eyeGlowL = glowSprite('#7effe8', .3, .8);
    eyeGlowL.position.set(-.12, 1.78, .3);
    const eyeGlowR = eyeGlowL.clone();
    eyeGlowR.position.x = .12;
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(.55, .6, .1, 10), toon('#2c2140'));
    hatBrim.position.y = 2.0;
    hatBrim.rotation.z = .08;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(.45, .95, 8), toon('#2c2140'));
    hat.position.set(0, 2.45, -.05);
    hat.rotation.z = -.1;
    const star = glyphSprite('✦', { color: '#ffd166', scale: .35, strokeWidth: 0 });
    star.position.set(.12, 2.5, .3);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(.3, .035, 5, 10, Math.PI), toon('#e8e1cc'));
      rib.position.y = .78 + i * .17;
      rib.rotation.z = Math.PI;
      rib.rotation.x = .2;
      g.add(rib);
    }
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .7, 5), toon('#e8e1cc'));
    armL.position.set(-.48, 1.1, .08);
    armL.rotation.z = .7;
    const armR = armL.clone();
    armR.position.x = .48;
    armR.rotation.z = -.7;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, 2.4, 5), toon('#6b4a2f'));
    staff.position.set(.66, 1.1, .12);
    staff.rotation.z = -.12;
    const lantern = new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 0), new THREE.MeshBasicMaterial({ color: '#ffd166', toneMapped: false }));
    lantern.position.set(.83, 2.25, .16);
    const lanternGlow = glowSprite('#ffd166', 1.2, .5);
    lanternGlow.position.copy(lantern.position);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .03, 5, 20), new THREE.MeshBasicMaterial({ color: '#9dffc4', transparent: true, opacity: .45, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .04;
    const nameLabel = glyphSprite('DEEP LORE', { color: '#c9fff6', scale: .7, strokeWidth: .02 });
    nameLabel.position.y = 3.15;
    nameLabel.material.opacity = .6;
    const halo = glowSprite('#9dffc4', 2.4, .18);
    halo.position.y = .5;
    bob.add(robe, belt, skull, jaw, eyeL, eyeR, eyeGlowL, eyeGlowR, hatBrim, hat, star, armL, armR, staff, lantern, lanternGlow, ring, nameLabel, halo);
    g.position.copy(pos);
    roomGroup.add(g);
    shadowify(g, true, false);
    return { group: g, bob, skull, jaw, hat, lantern, lanternGlow, nameLabel, eyeGlowL, eyeGlowR, halo };
  }

  /* ---------------- puzzle logic ---------------- */
  function traceBeams() {
    const mirStates = new Map(mirrors.map(m => [`${m.def.x},${m.def.z}`, m.state]));
    const splitterSet = new Set(splitters.map(s => `${s.def.x},${s.def.z}`));
    const blockerSet = new Set(blockers.map(b => `${b.def.x},${b.def.z}`));
    const goalMap = new Map(goals.map(g => [`${g.def.x},${g.def.z}`, g]));
    const lit = new Set();
    const paths = [];
    const fizzles = [];
    const inside = (x, z) => x >= 0 && x < 7 && z >= 0 && z < 7;
    const pushPath = (points, color) => {
      if (points.length > 1) paths.push({ points: points.slice(), color });
    };
    for (const src of room.sources) {
      const stack = [{
        x: src.x, z: src.z, dir: src.dir, color: src.color,
        points: [cellPos(src.x, src.z)], visited: new Set(),
      }];
      while (stack.length) {
        const b = stack.pop();
        let { x, z, dir, points, visited } = b;
        let guard = 0;
        while (guard++ < 200) {
          const key = `${x},${z},${dir}`;
          if (visited.has(key)) { pushPath(points, b.color); break; }
          visited = new Set(visited);
          visited.add(key);
          const goal = goalMap.get(`${x},${z}`);
          if (goal && (goal.def.color === 'any' || goal.def.color === b.color)) lit.add(goal.id);
          if (blockerSet.has(`${x},${z}`)) {
            fizzles.push({ x, z, color: b.color });
            pushPath(points, b.color);
            break;
          }
          const mstate = mirStates.get(`${x},${z}`);
          if (mstate) dir = REFLECT[mstate][dir];
          if (splitterSet.has(`${x},${z}`)) {
            pushPath(points, b.color);
            for (const nd of [dir, LEFT[dir], RIGHT[dir]]) {
              const [dx, dz] = DIRV[nd];
              const nx = x + dx, nz = z + dz;
              if (inside(nx, nz)) {
                stack.push({
                  x: nx, z: nz, dir: nd, color: b.color,
                  points: [cellPos(x, z), cellPos(nx, nz)],
                  visited: new Set(visited),
                });
              }
            }
            break;
          }
          const [dx, dz] = DIRV[dir];
          const nx = x + dx, nz = z + dz;
          if (!inside(nx, nz)) { pushPath(points, b.color); break; }
          points.push(cellPos(nx, nz));
          x = nx; z = nz;
        }
      }
    }
    return { lit, paths, fizzles };
  }

  function rebuildBeams(announce = false) {
    const result = traceBeams();
    const prevLit = new Set(goals.filter(g => g.lit).map(g => g.id));
    for (const g of goals) g.lit = result.lit.has(g.id);
    for (const g of goals) {
      g.gem.material.emissiveIntensity = g.lit ? 1.7 : .4;
      g.glow.material.opacity = g.lit ? .8 : .2;
      g.beam.visible = g.lit;
      g.ring.material.emissiveIntensity = g.lit ? 1.4 : .25;
      g.icon.material.opacity = g.lit ? 1 : .55;
      if (g.lit && !prevLit.has(g.id)) {
        audio.sfx('collect');
        particles.burst(g.group.position.x, .7, g.group.position.z, COLOR[g.def.color], 18, { speed: 4, life: .8, size: 3, gravity: 2 });
      }
    }
    if (result.fizzles.length && announce) {
      audio.sfx('deny');
      result.fizzles.forEach(f => {
        const p = cellPos(f.x, f.z);
        particles.burst(p.x, .6, p.z, '#ff8a8a', 10, { speed: 2.5, life: .4, size: 2.4, gravity: 0 });
      });
    }
    if (beamGroup) {
      roomGroup.remove(beamGroup);
      disposeObject3D(beamGroup);
    }
    beamGroup = new THREE.Group();
    roomGroup.add(beamGroup);
    beamOrbs = [];
    beamPaths = result.paths;
    const materials = new Map();
    const getMat = (color, opacity, th = 1) => {
      const key = color + opacity;
      if (materials.has(key)) return materials.get(key);
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      materials.set(key, m);
      return m;
    };
    for (const path of result.paths) {
      const color = COLOR[path.color] || path.color;
      for (let i = 0; i < path.points.length - 1; i++) {
        const a = path.points[i], b = path.points[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < .001) continue;
        const angle = Math.atan2(-dz, dx);
        const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
        const core = new THREE.Mesh(new THREE.BoxGeometry(len, .025, .11), getMat(color, .95));
        core.position.set(x, .17, z);
        core.rotation.y = angle;
        const halo = new THREE.Mesh(new THREE.BoxGeometry(len, .012, .38), getMat(color, .18));
        halo.position.set(x, .155, z);
        halo.rotation.y = angle;
        beamGroup.add(core, halo);
        const corner = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        corner.rotation.x = -Math.PI / 2;
        corner.position.set(a.x, .16, a.z);
        beamGroup.add(corner);
      }
      const last = path.points[path.points.length - 1];
      const endGlow = glowSprite(color, 1.1, .55);
      endGlow.position.set(last.x, .3, last.z);
      beamGroup.add(endGlow);
      if (path.points.length > 1) {
        for (let k = 0; k < 2; k++) {
          const orb = glowSprite(color, .5, .8);
          orb.position.set(path.points[0].x, .35, path.points[0].z);
          beamGroup.add(orb);
          beamOrbs.push({ sprite: orb, path: path.points, progress: k * .5 + rand(0, .2), speed: rand(.45, .72) });
        }
      }
    }
    const count = goals.filter(g => g.lit).length;
    ui.setQuest(`LIGHT THE RUNES <b>${count}/${goals.length}</b>`);
    if (!solved && goals.length && count === goals.length) {
      solveRoom();
    }
  }

  function solveRoom() {
    if (solved) return;
    solved = true;
    app.stats.puzzles++;
    audio.sfx('solve');
    ui.setHint('');
    hintShown = false;
    openPortal();
    particles.burst(P.pos.x, 1.4, P.pos.z, '#ffd166', 26, { speed: 5, life: 1, size: 3.5, gravity: 2 });
    mirrors.forEach(m => { m.icon.visible = false; });
    setTimeout(() => {
      if (roomIndex === 0) ui.toast('<b>DEEP LORE:</b> Yes! The light remembers corners. Kevin, look! It remembers!', 4400);
      else if (roomIndex === 1) ui.toast('<b>DEEP LORE:</b> Three beams! The prism has learned synergy. It will be insufferable at parties.', 4400);
      else ui.toast('<b>DEEP LORE:</b> The three locks are open. Come. The master key is... somewhere under my skull.', 4600);
    }, 500);
  }

  function rotateMirror(m) {
    if (solved || phase !== 'play' || ui.busy) return;
    m.state = m.state === '/' ? '\\' : '/';
    m.targetRot = m.state === '/' ? -Math.PI / 4 : Math.PI / 4;
    m.pulse = 1;
    audio.sfx('rotate');
    audio.sfx('beam');
    lastRotate = elapsed;
    hintLevel = 0;
    hintShown = false;
    ui.setHint('');
    rebuildBeams(true);
  }

  /* ---------------- room load ---------------- */
  function loadRoom(index) {
    roomIndex = index;
    room = ROOMS[index];
    room.no = index + 1;
    if (roomGroup) {
      scene.remove(roomGroup);
      disposeObject3D(roomGroup);
    }
    roomGroup = new THREE.Group();
    scene.add(roomGroup);
    mirrors = []; goals = []; splitters = []; blockers = []; sources = []; props = []; clickables = []; beamOrbs = [];
    solved = false;
    portal = null;
    deepLore = null;
    buildFloor(room);
    makePortal();
    room.sources.forEach(makeSource);
    room.goals.forEach((g, i) => makeGoal(g, i));
    room.blockers.forEach(makeBlocker);
    room.splitters.forEach(makeSplitter);
    room.mirrors.forEach((m, i) => makeMirror(m, i));
    room.props.forEach(makeProp);
    deepLore = makeDeepLore(new THREE.Vector3(-5.6, 0, 8.15));
    P.pos.set(0, 0, 7.1);
    P.vel.set(0, 0, 0);
    gary.root.rotation.y = Math.PI;
    gary.state.speed = 0;
    phase = 'intro';
    lastRotate = elapsed;
    hintLevel = 0;
    hintShown = false;
    ui.setHint('');
    ui.setBoss(false);
    ui.setTimer(false);
    ui.setHearts(null);
    ui.setTouchActionsVisible(false);
    ui.setQuest(`LIGHT THE RUNES <b>0/${room.goals.length}</b>`);
    ui.setWave(`ROOM ${index + 1}/3`);
    ui.setControlHint('WASD / STICK — walk &nbsp;·&nbsp; TAP MIRRORS — rotate the light &nbsp;·&nbsp; TAP RELICS — lore');
    rebuildBeams(false);
    ui.banner(room.title, { sub: `VAULT ROOM 0${index + 1}`, tiny: true });
  }

  async function enterDoor() {
    if (transitioning || !solved) return;
    transitioning = true;
    phase = 'transition';
    ui.setTouchVisible(false);
    audio.sfx('door');
    particles.burst(P.pos.x, 1, P.pos.z, '#9dffc4', 18, { speed: 4, life: .6, size: 3, gravity: 1 });
    await ui.fade(true, true);
    if (roomIndex < 2) {
      loadRoom(roomIndex + 1);
      await ui.unfade();
      phase = 'intro';
      ui.setTouchVisible(false);
      await ui.say(ROOM_INTROS[roomIndex], { canSkip: true });
      if (chapterDoneResolved) return;
      phase = 'play';
      ui.setTouchVisible(true);
      ui.setTouchActionsVisible(false);
      transitioning = false;
    } else {
      await finale();
    }
  }

  async function finale() {
    phase = 'finale';
    transitioning = true;
    ui.setTouchVisible(false);
    ui.setHint('');
    audio.music('sadlad');
    tween({
      duration: 2.2, ease: Ease.inOutSine,
      onUpdate: k => {
        camera.zoom = 1 + .18 * k;
        camera.updateProjectionMatrix();
      },
    });
    const target = new THREE.Vector3(P.pos.x - 1.4, 0, P.pos.z - .8);
    tween({ duration: 1.6, ease: Ease.inOutCubic, onUpdate: k => {
      deepLore?.group.position.lerpVectors(new THREE.Vector3(-5.6, 0, 8.15), target, k);
    } });
    await wait(.5);
    ui.setGlitch(true);
    audio.sfx('glitch');
    await wait(.3);
    ui.setGlitch(false);
    await ui.say([
      { who: 'deep', text: 'The path is open. The Publisher waits beyond that door, in the oldest arena of all: the Boardroom.' },
      { who: 'gary', text: 'Will there be a fight?' },
      { who: 'deep', text: 'There is always a fight. That is what makes it a boardroom.' },
      { who: 'kevin', text: "I've got a backdoor into the arena. It's not a real backdoor. It's a window I bookmarked." },
      { who: 'deep', text: 'Gary. The master key. LORE_REAL_FINAL_v3_REAL. It was under my skull the whole time.' },
      { who: 'gary', text: 'Why did you not look?' },
      { who: 'deep', text: 'I was busy being dramatic. A curse I share with many skeletons.' },
      { who: 'kevin', text: "Door's opening. Gary, the Publisher is... a lot. He's not evil, exactly. He's just quarterly." },
      { who: 'deep', text: 'When you get out there... tell them about the boat.' },
      { who: 'gary', text: 'Which boat?' },
      { who: 'deep', text: 'The one with the piano! It had a piano! Nobody ever saw the piano!' },
      { who: 'kevin', text: 'I saw the piano, Deep Lore.' },
      { who: 'deep', text: 'You... you saw it?' },
      { who: 'kevin', text: 'It was beautiful.' },
      { who: 'deep', text: "I... thank you, Kevin. I'm going to cry. I don't have tear ducts. It's making it worse." },
    ], { canSkip: true });
    ui.flash('#fff');
    audio.sfx('victory');
    await wait(.6);
    await ui.fade(true);
    chapterDoneResolved = true;
    resolveChapter();
  }

  /* ---------------- interactions ---------------- */
  const unsubscribe = input.onPointer((p) => {
    if (phase !== 'play' || ui.busy) return;
    ndc.set(p.x, p.y);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    if (!hits.length) return;
    const action = hits[0].object.userData.action;
    if (action) action();
  });

  /* ---------------- movement ---------------- */
  function updatePlayer(dt) {
    const move = input.moveVec();
    const targetX = move.x * P.speed;
    const targetZ = -move.y * P.speed;
    P.vel.x = damp(P.vel.x, targetX, 14, dt);
    P.vel.z = damp(P.vel.z, targetZ, 14, dt);
    P.pos.x += P.vel.x * dt;
    P.pos.z += P.vel.z * dt;
    P.pos.x = clamp(P.pos.x, -FLOOR_W / 2 + .5, FLOOR_W / 2 - .5);
    P.pos.z = clamp(P.pos.z, -FLOOR_D / 2 + .5, FLOOR_D / 2 - .5);
    const sp = Math.hypot(P.vel.x, P.vel.z);
    if (sp > .1) gary.setFacing(new THREE.Vector3(P.vel.x, 0, P.vel.z), dt);
    gary.state.speed = damp(gary.state.speed, Math.min(1, sp / P.speed), 12, dt);
    gary.state.grounded = true;
    gary.root.position.y = 0;
    gary.update(dt);
    if (sp > 1) {
      footDust.t += dt;
      if (footDust.t > .16) {
        footDust.t = 0;
        particles.spawn(P.pos.x + rand(-.2, .2), .08, P.pos.z + rand(-.2, .2), '#8fe8df', { speed: .6, up: .4, life: .4, size: 1.6, gravity: -.4 });
      }
    }
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    elapsed += dt;
    particles.update(dt);
    motes.update(dt);
    bg.rotation.y += dt * .006;
    pages.forEach(p => {
      p.rotation.z += p.userData.spin * dt;
      p.rotation.x += p.userData.spin * .4 * dt;
      p.position.y = p.userData.baseY + Math.sin(elapsed * .4 + p.userData.bob) * .4;
    });
    bg.children.forEach(ch => { if (ch.userData.spin) ch.rotation.y += ch.userData.spin * dt; });
    giantKey.rotation.y += dt * .05;
    giantKey.position.y = 16 + Math.sin(elapsed * .3) * .5;
    glowBelow.material.opacity = .18 + Math.sin(elapsed * 1.4) * .05;

    if (!ui.busy && phase === 'play') updatePlayer(dt);
    else {
      gary.state.speed = damp(gary.state.speed, 0, 8, dt);
      gary.update(dt);
    }

    /* mirror visuals */
    mirrors.forEach(m => {
      m.pivot.rotation.y = damp(m.pivot.rotation.y, m.targetRot, 14, dt);
      m.icon.position.y = 1.3 + Math.sin(elapsed * 2 + m.id) * .1;
      m.icon.material.rotation = Math.sin(elapsed * 1.5 + m.id) * .1;
      m.ring.material.opacity = solved ? .25 : .45 + Math.sin(elapsed * 2.5 + m.id) * .25;
      if (m.pulse > 0) { m.pulse = Math.max(0, m.pulse - dt * 3); m.ring.scale.setScalar(1 + m.pulse * .4); }
    });
    goals.forEach(g => {
      g.gem.rotation.y += dt * 1.2;
      g.gem.position.y = .62 + Math.sin(elapsed * 2 + g.id) * .06;
      if (g.lit) {
        g.beam.material.opacity = .16 + Math.sin(elapsed * 4 + g.id) * .05;
        if (Math.random() < dt * 6) particles.spawn(g.group.position.x + rand(-.25, .25), .5, g.group.position.z + rand(-.25, .25), COLOR[g.def.color], { speed: .5, up: 1.4, life: .8, size: 2, gravity: -.4 });
      }
      g.icon.position.y = 1.25 + Math.sin(elapsed * 2 + g.id) * .08;
    });
    sources.forEach(s => {
      s.orb.position.y = .6 + Math.sin(elapsed * 2.4 + s.def.x) * .08;
      s.glow.material.opacity = .4 + Math.sin(elapsed * 3 + s.def.z) * .12;
    });
    splitters.forEach(s => {
      s.prism.rotation.y += dt * .6;
      s.prism.position.y = .72 + Math.sin(elapsed * 2) * .06;
      s.glow.material.opacity = .4 + Math.sin(elapsed * 3) * .15;
    });
    if (deepLore) {
      deepLore.bob.position.y = Math.sin(elapsed * 1.3) * .12;
      deepLore.skull.rotation.y = Math.sin(elapsed * .5) * .1;
      deepLore.hat.rotation.z = -.1 + Math.sin(elapsed * .7) * .04;
      deepLore.lanternGlow.material.opacity = .4 + Math.sin(elapsed * 3.4) * .15;
      const target = Math.atan2(P.pos.x - deepLore.group.position.x, P.pos.z - deepLore.group.position.z);
      deepLore.group.rotation.y = angleLerp(deepLore.group.rotation.y, target, 1 - Math.exp(-2.2 * dt));
      if (!ui.busy && phase === 'play' && !nearLoreBar) {
        const d = Math.hypot(P.pos.x - deepLore.group.position.x, P.pos.z - deepLore.group.position.z);
        if (d < 2.6) {
          nearLoreBar = true;
          audio.sfx('ui');
          ui.toast('<b>DEEP LORE:</b> The relics are safe to touch. They are only memories. Some of them bite.', 3600);
        }
      }
    }
    props.forEach(p => {
      p.obj.position.y = .55 + Math.sin(elapsed * 1.6 + p.bob) * .05;
      p.obj.rotation.y = Math.sin(elapsed * .6 + p.bob) * .3;
      p.label.position.y = 1.8 + Math.sin(elapsed * 1.5 + p.bob) * .06;
      p.ring.material.opacity = (p.read ? .75 : .35) + Math.sin(elapsed * 2 + p.bob) * .12;
    });
    if (portal) {
      portal.ring.rotation.z += dt * (portal.open ? 1.6 : .4);
      portal.disc.material.opacity = portal.open ? .16 + Math.sin(elapsed * 4) * .06 : .07 + Math.sin(elapsed * 2) * .03;
      if (portal.open) {
        portal.glow.material.opacity = .28 + Math.sin(elapsed * 3) * .08;
        if (Math.random() < dt * 7) particles.spawn(rand(-1, 1), .4, -8.2 + rand(-1, 1), '#9dffc4', { speed: .6, up: 1.6, life: 1, size: 2.2, gravity: -.3 });
      }
    }
    /* beam orbs */
    for (const orb of beamOrbs) {
      orb.progress = (orb.progress + orb.speed * dt) % 1;
      const pts = orb.path;
      let total = 0;
      const lens = [];
      for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); lens.push(l); total += l; }
      let dist = orb.progress * total;
      let idx = 0;
      while (idx < lens.length - 1 && dist > lens[idx]) { dist -= lens[idx]; idx++; }
      const t = lens[idx] ? dist / lens[idx] : 0;
      orb.sprite.position.lerpVectors(pts[idx], pts[idx + 1], clamp(t, 0, 1));
      orb.sprite.position.y = .38;
    }
    /* hints */
    if (!ui.busy && phase === 'play' && !solved) {
      const idle = elapsed - lastRotate;
      if (hintLevel === 0 && idle > 20) {
        ui.setHint(room.hints[0]);
        hintLevel = 1;
      } else if (hintLevel === 1 && idle > 48) {
        ui.setHint(room.hints[1]);
        hintLevel = 2;
      }
    }
    /* door trigger */
    if (!transitioning && solved && phase === 'play') {
      const d = Math.hypot(P.pos.x - 0, P.pos.z - (-8.2));
      if (d < 1.35) enterDoor();
    }
    /* resize-safe camera idle breathing (very subtle) */
    camera.position.x = Math.sin(elapsed * .12) * .12;
  }

  function applyResize() {
    const w = window.innerWidth, h = window.innerHeight;
    const aspect = w / h;
    const viewH = Math.max(19.8, 16.2 / aspect) * 1.04;
    camera.left = -viewH * aspect / 2;
    camera.right = viewH * aspect / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
  }
  applyResize();

  /* ---------------- init ---------------- */
  ui.showHUD();
  ui.setTimer(false);
  ui.setHearts(null);
  ui.setBoss(false);
  ui.setTouchVisible(true);
  ui.setTouchActionsVisible(false);
  ui.setActionLabels('▲', '✦');
  ui.setControlHint('WASD / STICK — walk &nbsp;·&nbsp; TAP MIRRORS — rotate the light &nbsp;·&nbsp; TAP RELICS — lore');
  audio.music('puzzle');

  loadRoom(0);
  app.setWorld({
    scene, camera, update, particles,
    resize: applyResize,
    showTouch: () => { ui.setTouchVisible(true); ui.setTouchActionsVisible(false); },
    dispose: () => {},
  });

  app.debug.ch3 = {
    get room() { return roomIndex; },
    get playing() { return phase === 'play'; },
    get solved() { return solved; },
    get lit() { return goals.filter(g => g.lit).length; },
    get total() { return goals.length; },
    get mirrorStates() { return mirrors.map(m => ({ x: m.def.x, z: m.def.z, state: m.state })); },
    rotate(i = 0) { if (mirrors[i]) rotateMirror(mirrors[i]); },
    solve() {
      mirrors.forEach(m => {
        const key = `${m.def.x},${m.def.z}`;
        const sol = room.key === 'lighting' ? { '4,3': '/', '4,1': '/' }
          : room.key === 'prism' ? { '5,5': '\\', '3,2': '/' }
            : { '5,3': '\\', '5,5': '\\', '3,1': '\\', '6,4': '\\' };
        if (sol[key]) { m.state = sol[key]; m.targetRot = m.state === '/' ? -Math.PI / 4 : Math.PI / 4; }
      });
      lastRotate = elapsed;
      rebuildBeams(true);
    },
    toDoor() { P.pos.set(0, 0, -7.0); P.vel.set(0, 0, 0); },
    mirrorScreen(i = 0) {
      const m = mirrors[i];
      if (!m) return null;
      const v = new THREE.Vector3();
      m.group.getWorldPosition(v);
      v.y += .4;
      v.project(camera);
      return { x: (v.x * .5 + .5) * window.innerWidth, y: (-v.y * .5 + .5) * window.innerHeight };
    },
    hint() { if (!solved) ui.setHint(room.hints[0]); },
    get idle() { return elapsed - lastRotate; },
    get hintLevel() { return hintLevel; },
  };

  phase = 'intro';
  ui.setTouchVisible(false);
  await ui.say(ROOM_INTROS[0], { canSkip: true });
  if (chapterDoneResolved) return;
  phase = 'play';
  ui.setTouchVisible(true);
  ui.setTouchActionsVisible(false);
  lastRotate = elapsed;

  await chapterDone;
  unsubscribe();
  ui.setHint('');
  ui.setControlHint('');
  ui.hideHUD();
  return;
}
