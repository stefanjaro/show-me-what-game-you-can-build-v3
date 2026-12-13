import * as THREE from 'three';

const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 900 || ('ontouchstart' in window);

// ---------- globals ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d1a);
scene.fog = new THREE.Fog(0x0b0d1a, 20, 60);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// lights
const amb = new THREE.AmbientLight(0x8899ff, 0.6);
scene.add(amb);
const dir = new THREE.DirectionalLight(0xffffff, 0.9);
dir.position.set(10, 20, 10);
scene.add(dir);

const levelGroup = new THREE.Group();
scene.add(levelGroup);

// ---------- state ----------
const STATE = { title: 'title', playing: 'playing', transition: 'transition', gameover: 'gameover', victory: 'victory' };
let state = STATE.title;
let currentActIndex = 0;
let acts = [];
let player = null;
let input = { moveX: 0, moveZ: 0, jump: false, action: false, crouch: false, actionPressed: false, jumpPressed: false };
let health = 100;
let score = 0;
let actData = {};
let audioCtx = null;
let shakeTimer = 0;
function ensureAudio(){ if(!audioCtx){ try{ audioCtx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ audioCtx=null; } } if(audioCtx && audioCtx.state==='suspended') audioCtx.resume(); }
function beep(freq=440,dur=0.1,type='square',vol=0.06){ if(!audioCtx) return; try{ const o=audioCtx.createOscillator(); const g=audioCtx.createGain(); o.type=type; o.frequency.value=freq; g.gain.value=vol; o.connect(g); g.connect(audioCtx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime+dur); o.stop(audioCtx.currentTime+dur); }catch(e){} }

// ---------- helpers ----------
function clearLevel() {
  while (levelGroup.children.length) {
    const c = levelGroup.children[0];
    levelGroup.remove(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
      else c.material.dispose();
    }
  }
}

function makeBox(w, h, d, color, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y + h / 2, z);
  levelGroup.add(mesh);
  return { mesh, min: new THREE.Vector3(x - w / 2, y, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h, z + d / 2), cx: x, cz: z, w, h, d };
}

function makeSphere(r, color, x, y, z) {
  const g = new THREE.SphereGeometry(r, 16, 16);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  levelGroup.add(mesh);
  return mesh;
}

// ---------- player ----------
function createPlayer() {
  const g = new THREE.CapsuleGeometry(0.35, 0.9, 8, 16);
  const m = new THREE.MeshStandardMaterial({ color: 0x7aa2ff, roughness: 0.5 });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(0, 0.65, 0);
  scene.add(mesh);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3 }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  return { mesh, shadow, pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(0, 0, 0), radius: 0.35, height: 1.6, onGround: false, facing: 0 };
}

function resetPlayer(pos) {
  player.pos.copy(pos);
  player.vel.set(0, 0, 0);
  player.mesh.position.copy(pos);
  player.mesh.position.y = pos.y + 0.65;
}

// ---------- movement/collision ----------
const GRAVITY = -18;
const MOVE_SPEED = 5;
const JUMP_VEL = 7.5;

function movePlayer(dt, boxes) {
  // input direction in world space based on camera? Use raw
  let mx = input.moveX;
  let mz = input.moveZ;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const speed = input.crouch ? MOVE_SPEED * 0.45 : MOVE_SPEED;
  player.vel.x = mx * speed;
  player.vel.z = mz * speed;
  if (input.jump) {
    if (player.onGround) {
      player.vel.y = JUMP_VEL;
      player.onGround = false;
      beep(660,0.08,'square',0.05);
    }
    input.jump = false;
  }
  player.vel.y += GRAVITY * dt;

  // facing
  if (len > 0.1) {
    player.facing = Math.atan2(mx, mz);
    player.mesh.rotation.y = player.facing;
  }

  // X
  player.pos.x += player.vel.x * dt;
  for (const b of boxes) {
    if (player.pos.y < b.max.y && player.pos.y + player.height > b.min.y) {
      const zOverlap = Math.abs(player.pos.z - b.cz) < (b.d / 2 + player.radius);
      if (zOverlap) {
        if (player.vel.x > 0 && player.pos.x + player.radius > b.min.x && player.pos.x - player.radius < b.min.x) {
          player.pos.x = b.min.x - player.radius; player.vel.x = 0;
        } else if (player.vel.x < 0 && player.pos.x - player.radius < b.max.x && player.pos.x + player.radius > b.max.x) {
          player.pos.x = b.max.x + player.radius; player.vel.x = 0;
        }
      }
    }
  }
  // Z
  player.pos.z += player.vel.z * dt;
  for (const b of boxes) {
    if (player.pos.y < b.max.y && player.pos.y + player.height > b.min.y) {
      const xOverlap = Math.abs(player.pos.x - b.cx) < (b.w / 2 + player.radius);
      if (xOverlap) {
        if (player.vel.z > 0 && player.pos.z + player.radius > b.min.z && player.pos.z - player.radius < b.min.z) {
          player.pos.z = b.min.z - player.radius; player.vel.z = 0;
        } else if (player.vel.z < 0 && player.pos.z - player.radius < b.max.z && player.pos.z + player.radius > b.max.z) {
          player.pos.z = b.max.z + player.radius; player.vel.z = 0;
        }
      }
    }
  }
  // Y
  player.pos.y += player.vel.y * dt;
  player.onGround = false;
  for (const b of boxes) {
    const xOverlap = Math.abs(player.pos.x - b.cx) < (b.w / 2 + player.radius);
    const zOverlap = Math.abs(player.pos.z - b.cz) < (b.d / 2 + player.radius);
    if (xOverlap && zOverlap) {
      if (player.vel.y <= 0) {
        if (player.pos.y >= b.max.y - 0.35 && player.pos.y <= b.max.y + 0.5) {
          player.pos.y = b.max.y; player.vel.y = 0; player.onGround = true;
        }
      } else {
        if (player.pos.y + player.height >= b.min.y - 0.3 && player.pos.y + player.height <= b.min.y + 0.5) {
          player.pos.y = b.min.y - player.height; player.vel.y = 0;
        }
      }
    }
  }
  if (player.pos.y <= 0) { player.pos.y = 0; player.vel.y = 0; player.onGround = true; }

  player.mesh.position.set(player.pos.x, player.pos.y + 0.65, player.pos.z);
  player.shadow.position.set(player.pos.x, 0.01, player.pos.z);
  // crouch visual
  player.mesh.scale.y = input.crouch ? 0.7 : 1;
}

// ---------- UI helpers ----------
const $ = id => document.getElementById(id);
function showScreen(id) {
  ['titleScreen', 'transition', 'gameover', 'victory'].forEach(s => $(s).classList.add('hidden'));
  if (id) $(id).classList.remove('hidden');
}
function setHudVisible(v) { $('hud').classList.toggle('hidden', !v); }
function setMobileVisible(v) { $('mobileControls').classList.toggle('hidden', !v); }
function updateHud() {
  $('healthFill').style.width = Math.max(0, health) + '%';
  $('score').textContent = 'Score: ' + score;
}

function showStory(text, ms = 4000) {
  const box = $('storyBox');
  box.textContent = text;
  box.classList.remove('hidden');
  clearTimeout(box._t);
  box._t = setTimeout(() => box.classList.add('hidden'), ms);
}

// ---------- Act framework ----------
function transitionToAct(i) {
  if (i >= acts.length) {
    // victory
    state = STATE.victory;
    $('vicText').textContent = 'You climbed all five rungs of corporate hell and became CEO of Existential Dread. Your reward: more meetings. Forever. (Score: ' + score + ')';
    showScreen('victory');
    setHudVisible(false);
    setMobileVisible(false);
    return;
  }
  currentActIndex = i;
  const act = acts[i];
  if (act) $('actTitle').textContent = act.title;
  $('transTitle').textContent = act.title;
  $('transText').textContent = act.intro;
  state = STATE.transition;
  input.actionPressed = false;
  input.jump = false;
  showScreen('transition');
}

// ---------- damage ----------
function damage(n) {
  health -= n;
  shakeTimer = 0.4;
  beep(180,0.2,'sawtooth',0.08);
  if (health <= 0) {
    health = 0;
    state = STATE.gameover;
    $('goText').textContent = 'You were restructured. Score: ' + score;
    showScreen('gameover');
    setMobileVisible(false);
  }
  updateHud();
}

// ---------- Projectiles ----------
const projectiles = [];
function spawnProjectile(pos, dir, color = 0xffe08a, speed = 12) {
  const mesh = makeSphere(0.18, color, pos.x, pos.y, pos.z);
  // remove from levelGroup? keep
  projectiles.push({ mesh, pos: mesh.position.clone(), vel: dir.clone().multiplyScalar(speed), life: 2 });
}
function updateProjectiles(dt, onHit) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.pos.addScaledVector(p.vel, dt);
    p.mesh.position.copy(p.pos);
    p.life -= dt;
    let remove = p.life <= 0;
    if (onHit) remove = remove || onHit(p);
    if (remove) {
      levelGroup.remove(p.mesh);
      if (p.mesh.geometry) p.mesh.geometry.dispose();
      if (p.mesh.material) p.mesh.material.dispose();
      projectiles.splice(i, 1);
    }
  }
}

// ============================================================
// ACTS
// ============================================================

// ---------- Act 1: Internship (platformer) ----------
const act1 = {
  title: 'Act 1: The Internship',
  intro: 'You are an intern. Your job: collect 5 coffees and reach the exit door. The office has no floor in places. HR says this is "agile".',
  boxes: [],
  coffees: [],
  collected: 0,
  exit: null,
  setup() {
    clearLevel();
    projectiles.length = 0;
    health = 100; score = 0; updateHud();
    this.boxes = []; this.coffees = []; this.collected = 0;
    // platforms
    const plats = [
      [4, 0.4, 4, 0, 0, 0],
      [2, 0.4, 2, 5, 1.2, 0],
      [2, 0.4, 2, 8, 2.4, 2],
      [2, 0.4, 2, 6, 3.6, 5],
      [3, 0.4, 3, 2, 4.8, 6],
      [2, 0.4, 2, -2, 5.8, 4],
      [2, 0.4, 2, -5, 6.8, 1],
      [4, 0.4, 4, -3, 7.8, -3],
    ];
    for (const p of plats) {
      const b = makeBox(p[0], p[1], p[2], 0x3a4a7a, p[3], p[4], p[5]);
      this.boxes.push(b);
    }
    // ground start
    const g = makeBox(6, 0.4, 6, 0x2a3a5a, 0, 0, 0); this.boxes.push(g);
    // coffees
    const cpos = [[5, 1.6, 0], [8, 2.8, 2], [6, 4.0, 5], [2, 5.2, 6], [-5, 7.2, 1]];
    for (const c of cpos) {
      const m = makeSphere(0.25, 0x8b4513, c[0], c[1], c[2]);
      this.coffees.push({ mesh: m, pos: new THREE.Vector3(...c), taken: false });
    }
    // exit door
    const door = makeBox(1.2, 2.2, 1.2, 0x4aff7a, -3, 7.8, -3);
    this.exit = door;
    this.exit.mesh.material.color.set(0x4aff7a);
    resetPlayer(new THREE.Vector3(0, 0.4, 0));
    $('objective').textContent = 'Collect 5 coffees, reach green exit door.';
    showStory('Act 1: The Internship. Collect coffees. Do not fall. Falling is "feedback".');
  },
  update(dt) {
    movePlayer(dt, this.boxes);
    // collect coffees
    for (const c of this.coffees) {
      if (c.taken) continue;
      if (player.pos.distanceTo(c.pos) < 0.9) {
        c.taken = true; levelGroup.remove(c.mesh); this.collected++; score += 10; updateHud();
        beep(880,0.12,'sine',0.07);
        showStory('Coffee acquired. You feel 3% more alive.', 1500);
      }
    }
    // fall death
    if (player.pos.y < -5) { damage(20); resetPlayer(new THREE.Vector3(0, 0.4, 0)); }
    // exit
    if (this.collected >= 5) {
      const d = player.pos.distanceTo(new THREE.Vector3(this.exit.cx, this.exit.min.y, this.exit.cz));
      if (d < 1.2) {
        score += 50; updateHud();
        actComplete();
      }
    }
    $('objective').textContent = 'Coffees: ' + this.collected + '/5' + (this.collected >= 5 ? ' -> reach green door' : '');
  }
};

// ---------- Act 2: Email Apocalypse (shooter) ----------
const act2 = {
  title: 'Act 2: The Email Apocalypse',
  intro: 'Your inbox has achieved sentience. It is angry. Throw paper balls (ACT) to destroy emails. Survive the onslaught.',
  boxes: [],
  emails: [],
  spawnTimer: 0,
  destroyed: 0,
  target: 25,
  setup() {
    clearLevel();
    projectiles.length = 0;
    health = 100; updateHud();
    this.boxes = []; this.emails = []; this.spawnTimer = 0; this.destroyed = 0;
    const floor = makeBox(22, 0.4, 22, 0x2a2a4a, 0, 0, 0); this.boxes.push(floor);
    // walls
    const w1=makeBox(22, 2, 0.4, 0x444466, 0, 0, 11); this.boxes.push(w1);
    const w2=makeBox(22, 2, 0.4, 0x444466, 0, 0, -11); this.boxes.push(w2);
    const w3=makeBox(0.4, 2, 22, 0x444466, 11, 0, 0); this.boxes.push(w3);
    const w4=makeBox(0.4, 2, 22, 0x444466, -11, 0, 0); this.boxes.push(w4);
    resetPlayer(new THREE.Vector3(0, 0.4, 0));
    $('objective').textContent = 'Destroy 25 emails. Don\'t die.';
    showStory('Act 2: The Email Apocalypse. Shoot emails with paper balls.');
  },
  spawnEmail() {
    const side = Math.floor(Math.random() * 4);
    let x, z;
    if (side === 0) { x = (Math.random() - 0.5) * 20; z = 10; }
    else if (side === 1) { x = (Math.random() - 0.5) * 20; z = -10; }
    else if (side === 2) { x = 10; z = (Math.random() - 0.5) * 20; }
    else { x = -10; z = (Math.random() - 0.5) * 20; }
    const mesh = makeSphere(0.4, 0xff5a7a, x, 1.0, z);
    // envelope-ish: scale
    mesh.scale.set(1.4, 0.6, 1);
    const email = { mesh, pos: mesh.position.clone(), speed: 2.5 + Math.random() * 1.5, alive: true };
    this.emails.push(email);
  },
  update(dt) {
    movePlayer(dt, this.boxes);
    // spawn
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) { this.spawnEmail(); this.spawnTimer = 0.7; }
    // move emails toward player
    for (const e of this.emails) {
      if (!e.alive) continue;
      const dir = new THREE.Vector3().subVectors(player.pos, e.pos); dir.y = 0; const d = dir.length();
      if (d > 0.01) { dir.normalize(); e.pos.addScaledVector(dir, e.speed * dt); e.mesh.position.copy(e.pos); }
      // hit player
      if (d < 1.0) {
        e.alive = false; levelGroup.remove(e.mesh); damage(8);
      }
    }
    // shooting
    if (input.actionPressed) {
      input.actionPressed = false;
      beep(520,0.06,'square',0.05);
      const dir = new THREE.Vector3(Math.sin(player.facing), 0.2, Math.cos(player.facing));
      spawnProjectile(new THREE.Vector3(player.pos.x, player.pos.y + 0.8, player.pos.z), dir, 0xffe08a, 14);
    }
    // projectile hit emails
    updateProjectiles(dt, (p) => {
      for (const e of this.emails) {
        if (!e.alive) continue;
        if (p.pos.distanceTo(e.pos) < 0.9) {
          e.alive = false; levelGroup.remove(e.mesh); this.destroyed++; score += 5; updateHud();
          beep(740,0.08,'triangle',0.06);
          return true;
        }
      }
      return false;
    });
    // cleanup dead emails array
    this.emails = this.emails.filter(e => e.alive);
    $('objective').textContent = 'Destroyed: ' + this.destroyed + '/' + this.target + '  Health:' + Math.round(health);
    if (this.destroyed >= this.target) {
      score += 100; updateHud(); actComplete();
    }
  }
};

// ---------- Act 3: Meeting Maze (stealth) ----------
const act3 = {
  title: 'Act 3: The Meeting Maze',
  intro: 'Navigate the cubicle maze. Avoid managers. They have vision cones. Crouch (CROUCH) to sneak. Getting caught = restructuring.',
  boxes: [],
  managers: [],
  exitPos: null,
  setup() {
    clearLevel();
    projectiles.length = 0;
    health = 100; updateHud();
    this.boxes = []; this.managers = [];
    // maze walls
    const wallColor = 0x4a4a6a;
    // outer
    const o1=makeBox(24, 2, 0.4, wallColor, 0, 0, 12); this.boxes.push(o1);
    const o2=makeBox(24, 2, 0.4, wallColor, 0, 0, -12); this.boxes.push(o2);
    const o3=makeBox(0.4, 2, 24, wallColor, 12, 0, 0); this.boxes.push(o3);
    const o4=makeBox(0.4, 2, 24, wallColor, -12, 0, 0); this.boxes.push(o4);
    // internal cubicle walls
    const walls = [
      [8, 2, 0.4, -4, 0, -6],
      [0.4, 2, 8, 4, 0, -2],
      [6, 2, 0.4, 7, 0, 3],
      [0.4, 2, 6, -7, 0, 4],
      [10, 2, 0.4, 0, 0, 0],
      [0.4, 2, 5, 2, 0, 7],
    ];
    for (const w of walls) { const b = makeBox(w[0], w[1], w[2], wallColor, w[3], w[4], w[5]); this.boxes.push(b); }
    const floor = makeBox(24, 0.4, 24, 0x2a2a3a, 0, 0, 0); this.boxes.push(floor);
    // managers patrol
    const mgrData = [
      { path: [[-8, 0, -8], [8, 0, -8], [8, 0, 8], [-8, 0, 8]], speed: 2.5 },
      { path: [[0, 0, -4], [0, 0, 4]], speed: 1.8 },
    ];
    for (const md of mgrData) {
      const mesh = makeSphere(0.45, 0xffaa44, md.path[0][0], 0.9, md.path[0][2]);
      mesh.scale.set(1, 1.3, 1);
      // vision cone
      const coneGeo = new THREE.ConeGeometry(4, 6, 16, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.15, side: THREE.DoubleSide });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, 0, 3);
      mesh.add(cone);
      const m = { mesh, path: md.path, speed: md.speed, idx: 0, t: 0, cone };
      this.managers.push(m);
    }
    this.exitPos = new THREE.Vector3(10, 0.4, 10);
    const exit = makeBox(1.5, 0.4, 1.5, 0x4aff7a, 10, 0.4, 10);
    this.boxes.push(exit);
    resetPlayer(new THREE.Vector3(-10, 0.4, -10));
    $('objective').textContent = 'Reach green exit. Avoid managers.';
    showStory('Act 3: The Meeting Maze. Crouch to sneak. Managers smell fear.');
  },
  update(dt) {
    movePlayer(dt, this.boxes);
    // move managers
    for (const m of this.managers) {
      const target = new THREE.Vector3(...m.path[m.idx]);
      const dir = new THREE.Vector3().subVectors(target, m.mesh.position); dir.y = 0;
      const d = dir.length();
      if (d < 0.2) { m.idx = (m.idx + 1) % m.path.length; }
      else {
        dir.normalize();
        m.mesh.position.addScaledVector(dir, m.speed * dt);
        m.mesh.rotation.y = Math.atan2(dir.x, dir.z);
      }
      // detection
      // vector from manager to player
      const toP = new THREE.Vector3().subVectors(player.pos, m.mesh.position); toP.y = 0;
      const dist = toP.length();
      const forward = new THREE.Vector3(Math.sin(m.mesh.rotation.y), 0, Math.cos(m.mesh.rotation.y));
      const ang = Math.acos(Math.max(-1, Math.min(1, toP.clone().normalize().dot(forward))));
      const coneAngle = Math.PI / 3;
      const range = input.crouch ? 3.5 : 7;
      if (dist < range && ang < coneAngle) {
        showStory('Caught by a manager! Restarting act...', 2000);
        transitionToAct(currentActIndex);
      }
    }
    if (player.pos.distanceTo(this.exitPos) < 1.2) {
      score += 100; updateHud(); actComplete();
    }
    $('objective').textContent = 'Reach green exit. Crouch to sneak. Managers:' + this.managers.length;
  }
};

// ---------- Act 4: Restructuring (puzzle push blocks) ----------
const act4 = {
  title: 'Act 4: The Restructuring',
  intro: 'The floor is gone. Push crates (ACT near a crate while facing it) to build bridges. Reach the far side.',
  boxes: [],
  crates: [],
  gaps: [],
  setup() {
    clearLevel();
    projectiles.length = 0;
    health = 100; updateHud();
    this.boxes = []; this.crates = [];
    // platforms / ledges
    const floorA = makeBox(6, 0.4, 6, 0x2a3a5a, -8, 0, 0); this.boxes.push(floorA);
    const floorB = makeBox(6, 0.4, 6, 0x2a3a5a, 8, 0, 0); this.boxes.push(floorB);
    // gap in between (y=0) no floor
    // crates
    const cratePositions = [[-8, 0.4, 3], [-8, 0.4, -2], [-5, 0.4, 0]];
    for (const cp of cratePositions) {
      const b = makeBox(1.2, 1.2, 1.2, 0xb08040, cp[0], cp[1], cp[2]);
      this.crates.push({ box: b, pos: new THREE.Vector3(cp[0], cp[1], cp[2]) });
      this.boxes.push(b);
    }
    // exit
    const exit = makeBox(1.5, 0.4, 1.5, 0x4aff7a, 8, 0.4, 0);
    this.boxes.push(exit);
    this.exitPos = new THREE.Vector3(8, 0.4, 0);
    resetPlayer(new THREE.Vector3(-8, 0.4, 0));
    $('objective').textContent = 'Push crates to bridge gap, reach green exit.';
    showStory('Act 4: The Restructuring. Crates are your only friends now.');
  },
  update(dt) {
    movePlayer(dt, this.boxes);
    // push crates on action
    if (input.actionPressed) {
      input.actionPressed = false;
      // find nearest crate within 1.5
      for (const c of this.crates) {
        const d = player.pos.distanceTo(c.pos);
        if (d < 1.6) {
          // push in facing direction
          const fx = Math.sin(player.facing);
          const fz = Math.cos(player.facing);
          const newPos = c.pos.clone().add(new THREE.Vector3(fx, 0, fz).multiplyScalar(1.3));
          // check not overlapping other boxes too badly: simple allow
          // update box mesh & min/max
          c.pos.copy(newPos);
          c.box.mesh.position.set(newPos.x, newPos.y + 0.6, newPos.z);
          c.box.min.set(newPos.x - 0.6, newPos.y, newPos.z - 0.6);
          c.box.max.set(newPos.x + 0.6, newPos.y + 1.2, newPos.z + 0.6);
          c.box.cx = newPos.x; c.box.cz = newPos.z;
        }
      }
    }
    if (player.pos.y < -5) { damage(20); resetPlayer(new THREE.Vector3(-8, 0.4, 0)); }
    if (player.pos.distanceTo(this.exitPos) < 1.2) {
      score += 100; updateHud(); actComplete();
    }
    $('objective').textContent = 'Push crates to bridge the gap. Reach green exit.';
  }
};

// ---------- Act 5: Boss ----------
const act5 = {
  title: 'Act 5: The Boardroom',
  intro: 'The CEO of Existential Dread. Dodge his "synergy blasts". Hit his weak point when his guard drops. You are the synergy now.',
  boxes: [],
  boss: null,
  bossHealth: 10,
  state: 'idle',
  timer: 0,
  weakOpen: false,
  setup() {
    clearLevel();
    projectiles.length = 0;
    health = 100; updateHud();
    this.boxes = [];
    const floor = makeBox(20, 0.4, 20, 0x3a2a4a, 0, 0, 0); this.boxes.push(floor);
    // boss
    const mesh = makeSphere(1.2, 0xff3366, 0, 1.5, -6);
    mesh.scale.set(1, 1.2, 1);
    this.boss = { mesh, pos: mesh.position.clone(), health: 10, state: 'idle', timer: 2, weakOpen: false, weakMesh: null };
    const weak = makeSphere(0.4, 0xffff44, 0, 1.5, -6);
    weak.visible = false;
    this.boss.weakMesh = weak;
    resetPlayer(new THREE.Vector3(0, 0.4, 4));
    this.bossHealth = 10;
    $('objective').textContent = 'Defeat the CEO. Health: ' + this.bossHealth;
    showStory('Act 5: The Boardroom. The CEO attacks. Dodge and strike.');
  },
  update(dt) {
    movePlayer(dt, this.boxes);
    const b = this.boss;
    b.timer -= dt;
    // boss faces player
    const toP = new THREE.Vector3().subVectors(player.pos, b.pos); toP.y = 0;
    if (toP.length() > 0.01) b.mesh.rotation.y = Math.atan2(toP.x, toP.z);
    if (b.state === 'idle') {
      if (b.timer <= 0) {
        // attack: synergy blast toward player
        b.state = 'attack';
        b.timer = 0.8;
        const dir = toP.clone().normalize();
        dir.y = 0.1;
        // telegraph handled by timer; spawn blast after 0.8? spawn now for simplicity moving slow
        spawnProjectile(b.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), dir, 0xff3366, 6);
      }
    } else if (b.state === 'attack') {
      if (b.timer <= 0) {
        b.state = 'vulnerable';
        b.timer = 1.6;
        b.weakOpen = true;
        b.weakMesh.visible = true;
        b.weakMesh.position.copy(b.pos);
      }
    } else if (b.state === 'vulnerable') {
      b.weakMesh.position.copy(b.pos);
      if (b.timer <= 0) {
        b.state = 'idle';
        b.timer = 2;
        b.weakOpen = false;
        b.weakMesh.visible = false;
      }
    }
    // weak point hit by player action
    if (input.actionPressed) {
      input.actionPressed = false;
      if (b.weakOpen && player.pos.distanceTo(b.pos) < 2.2) {
        b.health--; this.bossHealth = b.health; score += 20; updateHud();
        beep(440,0.1,'square',0.07);
        showStory('Hit! Synergy disrupted.', 1000);
        if (b.health <= 0) {
          score += 200; updateHud(); actComplete();
        }
      }
    }
    // projectile hits player (synergy blasts) handled in updateProjectiles? check here
    // We'll check projectiles with color red
    updateProjectiles(dt, (p) => {
      // if red-ish and near player -> damage
      if (p.mesh.material && p.mesh.material.color && p.mesh.material.color.getHex() === 0xff3366) {
        if (p.pos.distanceTo(player.pos.clone().add(new THREE.Vector3(0, 0.6, 0))) < 0.9) {
          damage(12); return true;
        }
      }
      return false;
    });
    $('objective').textContent = 'Boss HP: ' + b.health + ' | ' + (b.weakOpen ? 'WEAK POINT OPEN - press ACT nearby' : 'Dodge! Wait for opening');
    // fall not possible
  }
};

acts = [act1, act2, act3, act4, act5];

function actComplete() {
  beep(990,0.15,'sine',0.08);
  const next = currentActIndex + 1;
  transitionToAct(next);
}

// ---------- main flow ----------
function startGame() {
  ensureAudio();
  state = STATE.playing;
  currentActIndex = 0;
  health = 100; score = 0; updateHud();
  showScreen(null);
  setHudVisible(true);
  setMobileVisible(isMobile);
  transitionToAct(0);
}

// transition continue
$('transBtn').addEventListener('click', () => {
  if (state === STATE.transition) {
    // if act not set up yet? transitionToAct sets state transition then we need setup on continue
    const act = acts[currentActIndex];
    // setup act
    act.setup();
    state = STATE.playing;
    showScreen(null);
    setHudVisible(true);
  }
});

$('startBtn').addEventListener('click', startGame);
$('retryBtn').addEventListener('click', () => {
  // restart current act
  acts[currentActIndex].setup();
  health = 100; updateHud();
  state = STATE.playing;
  showScreen(null);
  setMobileVisible(isMobile);
});
$('replayBtn').addEventListener('click', () => {
  // restart game
  health = 100; score = 0; updateHud();
  state = STATE.title;
  showScreen('titleScreen');
  setHudVisible(false);
  setMobileVisible(false);
});

// ---------- input ----------
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { input.jump = true; input.jumpPressed = true; }
  if (e.code === 'KeyE' || e.code === 'Enter') { input.action = true; input.actionPressed = true; }
  if (e.code === 'ShiftLeft' || e.code === 'ControlLeft') input.crouch = true;
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'ShiftLeft' || e.code === 'ControlLeft') input.crouch = false;
});

function updateKeyboardInput() {
  let x = 0, z = 0;
  if (keys['KeyW'] || keys['ArrowUp']) z += 1;
  if (keys['KeyS'] || keys['ArrowDown']) z -= 1;
  if (keys['KeyA'] || keys['ArrowLeft']) x -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) x += 1;
  // if joystick active, override? combine
  if (!isMobile) {
    input.moveX = x;
    input.moveZ = z;
  }
}

// Mobile joystick
let joyActive = false, joyStart = null;
const joystick = $('joystick');
const knob = $('stickKnob');
function joyPos(e) {
  const t = e.touches ? e.touches[0] : e;
  const rect = joystick.getBoundingClientRect();
  return { x: t.clientX - (rect.left + rect.width / 2), y: t.clientY - (rect.top + rect.height / 2) };
}
joystick.addEventListener('touchstart', e => { e.preventDefault(); joyActive = true; joyStart = joyPos(e); }, { passive: false });
window.addEventListener('touchmove', e => {
  if (!joyActive) return;
  const p = joyPos(e);
  const dx = p.x, dy = p.y;
  const len = Math.hypot(dx, dy);
  const max = 40;
  const cl = Math.min(len, max);
  const nx = len > 0 ? (dx / len) * cl : 0;
  const ny = len > 0 ? (dy / len) * cl : 0;
  knob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
  input.moveX = nx / max;
  input.moveZ = ny / max;
}, { passive: false });
window.addEventListener('touchend', e => {
  if (joyActive) {
    joyActive = false;
    knob.style.transform = 'translate(-50%,-50%)';
    input.moveX = 0; input.moveZ = 0;
  }
});

$('btnJump').addEventListener('touchstart', e => { e.preventDefault(); input.jump = true; input.jumpPressed = true; });
$('btnAction').addEventListener('touchstart', e => { e.preventDefault(); input.action = true; input.actionPressed = true; });
$('btnCrouch').addEventListener('touchstart', e => { e.preventDefault(); input.crouch = true; });
$('btnCrouch').addEventListener('touchend', e => { input.crouch = false; });

// desktop mouse click = action
window.addEventListener('mousedown', e => { if (state === STATE.playing) { input.actionPressed = true; } });

// ---------- camera follow ----------
function updateCamera() {
  if (shakeTimer > 0) { shakeTimer -= 0.016; }
  const shk = shakeTimer > 0 ? (Math.random()-0.5)*shakeTimer*0.8 : 0;
  const offset = new THREE.Vector3(shk, 12, 10+ (shakeTimer>0?(Math.random()-0.5)*shakeTimer*0.8:0));
  const desired = player.pos.clone().add(offset);
  camera.position.lerp(desired, 0.1);
  camera.lookAt(player.pos.clone().add(new THREE.Vector3(0, 0.6, 0)));
}

// ---------- resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- main loop ----------
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;
  if (state === STATE.playing) {
    updateKeyboardInput();
    const act = acts[currentActIndex];
    if (act && act.update) act.update(dt);
    updateCamera();
  }
  renderer.render(scene, camera);
}
// reset transient input flags after consumed? Keep actionPressed until consumed by act; acts set false. Jump handled.
requestAnimationFrame(loop);

// init player
player = createPlayer();
// hide player until game start
player.mesh.visible = false;
player.shadow.visible = false;

// wrap startGame to show player
const _start = startGame;
// redefine startGame show player
function startGame2() {
  player.mesh.visible = true;
  player.shadow.visible = true;
  _start();
}
// replace
// (rebind)
$('startBtn').removeEventListener('click', startGame);
$('startBtn').addEventListener('click', startGame2);
// also retry/replay need player visible (already)
