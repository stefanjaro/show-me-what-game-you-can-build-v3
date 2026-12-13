import * as THREE from 'three';
import {
  clamp, lerp, damp, rand, TAU, wait, tween, Ease, fmtTime,
  makeSky, addLights, makeIsland, makeCloud, makeTree, makeRock, makeSign,
  Particles, Motes, toon, flat, glyphSprite, glowSprite, makeGlowTexture,
} from './core.js';
import { createGary } from './player.js';
import { audio } from './audio.js';

/* ================================================================ */
/*  PATCH 1.0.2 — WELCOME TO THE MEADOW                              */
/* ================================================================ */
export async function runChapter1(app) {
  const { ui, input } = app;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#e8d9c8', 36, 110);
  const camera = new THREE.PerspectiveCamera(52, 1, .1, 260);

  const sky = makeSky(scene, {
    top: '#6fb7e8', bottom: '#ffd9a8', sun: '#fff3c9', sunDir: [-.35, .32, -.88],
    exponent: .72, stars: 0,
  });
  const skyTop = new THREE.Color('#6fb7e8'), skyBottom = new THREE.Color('#ffd9a8');
  const stormTop = new THREE.Color('#241a3f'), stormBottom = new THREE.Color('#a63d55');
  const skyMats = sky.material.uniforms;
  const lights = addLights(scene, { sky: '#d8efff', ground: '#8d6a86', hemi: 1.05, sun: 2.1, sunPos: [14, 22, 10], shadowSize: 24, shadowMap: app.isMobile ? 1024 : 2048 });
  const fogBase = new THREE.Color('#e8d9c8');

  const particles = new Particles(scene, app.isMobile ? 420 : 750);
  const motes = new Motes(scene, app.isMobile ? 60 : 110, { x: 30, y: 24, yMin: 2, z: 22 }, '#fff7c9', .18, 0.7);

  /* ---------------- level platforms ---------------- */
  const platforms = [];
  function addPlatform(x, z, radius, topY, opts = {}) {
    const group = makeIsland({ radius, depth: opts.depth ?? radius * 1.2, top: opts.top ?? '#7ec96a', side: opts.side ?? '#a97a4f', rock: opts.rock ?? '#735b8a', tufts: opts.tufts ?? Math.round(radius * 3) });
    group.position.set(x, topY, z);
    scene.add(group);
    const p = { x, z, baseX: x, baseZ: z, radius, topY, baseY: topY, group, dx: 0, dz: 0, dy: 0, prevX: x, prevZ: z, prevY: topY, moving: !!opts.moving, movingY: opts.movingY, phase: opts.phase ?? rand(0, TAU), speed: opts.speed ?? 1, isStart: !!opts.isStart };
    platforms.push(p);
    return p;
  }

  const startIsland = addPlatform(0, 9, 8, 0, { isStart: true, top: '#83cf6e', depth: 10 });
  const platA = addPlatform(-5, -1, 2.3, .5, { top: '#7ec96a', depth: 4 });
  const platB = addPlatform(.5, -6, 2.3, 1.8, { top: '#78c76d', depth: 4 });
  const platC = addPlatform(6.4, -2.2, 2.2, 3.0, { top: '#84d072', depth: 4.5 });
  const movingP = addPlatform(1.5, -7.5, 1.15, 4.8, { top: '#a2d976', depth: 3, movingY: 1.1, phase: 1.2, speed: 1.25, tufts: 3 });
  const platD = addPlatform(4.0, -10.5, 2.6, 6.2, { top: '#8edb77', depth: 5 });
  movingP.moving = true;
  movingP.movingAxis = 'y';

  /* decorations on start island */
  function decorateStart() {
    const positions = [
      [-3.2, 1.2], [4.5, 2.8], [5.8, 5.4], [-5.8, 3.2], [-6.3, 5.8], [2.5, 6.8], [6.2, 9.2], [-2.2, 12.2],
    ];
    positions.forEach(([x, z], i) => {
      const tr = makeTree({ color: ['#4fa84d', '#5db85a', '#459c44'][i % 3] });
      tr.position.set(x, 0, z);
      tr.scale.setScalar(rand(.8, 1.25));
      scene.add(tr);
    });
    for (let i = 0; i < 26; i++) {
      const a = rand(0, TAU), r = rand(.8, 7.4);
      const x = Math.cos(a) * r, z = 9 + Math.sin(a) * r;
      if (Math.hypot(x + 4.5, z - 6.5) < 2 || Math.hypot(x - .5, z - 2.4) < 1.5) continue;
      const flower = new THREE.Mesh(new THREE.SphereGeometry(.07, 5, 4), toon(['#ff9aa8', '#ffd166', '#c7a8ff', '#fff'][i % 4]));
      flower.position.set(x, .13, z);
      scene.add(flower);
    }
    for (let i = 0; i < 5; i++) {
      const r = makeRock({ color: '#8d7fa8', size: rand(.2, .45) });
      r.position.set(rand(-6, 6), 0, 9 + rand(-6, 6));
      scene.add(r);
    }
    /* distant scenery islands */
    const far = [
      [-26, 8, -34, 4.2], [22, 5, -42, 5.5], [35, 12, -18, 3.2], [-30, 16, 2, 3.6],
      [12, 18, -58, 4], [-14, 22, -50, 3],
    ];
    far.forEach(([x, y, z, r]) => {
      const isl = makeIsland({ radius: r, depth: r * 1.6, top: '#79b96d', side: '#8e6a5e', rock: '#5f4b7d', tufts: 2 });
      isl.position.set(x, y, z);
      isl.userData.floatY = y;
      isl.userData.floatPhase = rand(0, TAU);
      isl.userData.far = true;
      scene.add(isl);
      farIslands.push(isl);
      for (let i = 0; i < 2; i++) {
        const tr = makeTree({});
        tr.position.set(rand(-r * .5, r * .5), 0, rand(-r * .5, r * .5));
        tr.scale.setScalar(rand(.7, 1.3));
        isl.add(tr);
      }
    });
  }
  const farIslands = [];
  decorateStart();
  /* wandering path from spawn to the sign */
  for (let i = 0; i < 8; i++) {
    const z = 11.3 - i * 1.15;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(rand(.42, .6), rand(.48, .66), .09, 7), flat(i % 2 ? '#c9b38a' : '#bda57b'));
    stone.position.set(Math.sin(i * .9) * .55, .02, z);
    stone.rotation.y = rand(0, TAU);
    stone.receiveShadow = true;
    scene.add(stone);
  }
  for (let i = 0; i < 2; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .9, 5), toon('#8a5a3b'));
    post.position.set(2.7 + i * 1.8, .45, 1.4 - i * .2);
    scene.add(post);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.9, .09, .08), toon('#a97a4f'));
    rail.position.set(3.6 + i * 1.8, .72, 1.3 - i * .2);
    rail.rotation.y = -.08;
    scene.add(rail);
  }

  const clouds = [];
  for (let i = 0; i < (app.isMobile ? 7 : 12); i++) {
    const c = makeCloud({ scale: rand(.8, 1.8), puffs: 4 });
    c.position.set(rand(-55, 55), rand(12, 32), rand(-65, -10));
    c.userData.drift = rand(.3, .9);
    scene.add(c);
    clouds.push(c);
  }

  /* sky whale */
  const whale = new THREE.Group();
  {
    const bodyMat = toon('#8fa6d9');
    const body = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), bodyMat);
    body.scale.set(1.6, .72, 1);
    whale.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.3, 3), bodyMat);
    tail.rotation.z = Math.PI / 2;
    tail.position.set(-5.4, .2, 0);
    whale.add(tail);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.5, 3), bodyMat);
    fin.rotation.z = -.9;
    fin.position.set(1, -1.3, 1.6);
    whale.add(fin);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.12, 5, 4), new THREE.MeshBasicMaterial({ color: '#1b1330' }));
    eye.position.set(3.2, .2, 1.6);
    whale.add(eye);
    whale.position.set(-34, 24, -44);
    whale.rotation.y = .3;
    scene.add(whale);
  }

  /* ---------------- forge & brenda ---------------- */
  const forge = new THREE.Group();
  forge.position.set(-6.1, 0, 6.9);
  function buildForge() {
    const stone = flat('#7d6d8f');
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, .7, 1.4), stone);
    base.position.set(0, .35, 0); base.castShadow = base.receiveShadow = true;
    forge.add(base);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.6, .7), stone);
    chimney.position.set(.55, 1.45, -.2); chimney.castShadow = true;
    forge.add(chimney);
    const furnace = new THREE.Mesh(new THREE.BoxGeometry(.9, .8, .8), flat('#5b4d6e'));
    furnace.position.set(-.5, .95, 0);
    forge.add(furnace);
    const coal = new THREE.Mesh(new THREE.IcosahedronGeometry(.36, 0), new THREE.MeshStandardMaterial({ color: '#ff8c42', emissive: '#ff5e00', emissiveIntensity: 1.8, flatShading: true }));
    coal.position.set(-.5, .92, .36);
    forge.add(coal);
    forge.userData.coal = coal;
    const light = new THREE.PointLight('#ff8c42', 3, 7, 2);
    light.position.set(-.5, 1.4, .5);
    forge.add(light);
    forge.userData.light = light;
    const anvil = new THREE.Group();
    const aBase = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .4), flat('#3d3d4d'));
    aBase.position.y = .2;
    const aTop = new THREE.Mesh(new THREE.BoxGeometry(.85, .18, .3), flat('#585868'));
    aTop.position.y = .46;
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.14, .5, 4), flat('#585868'));
    horn.rotation.z = -Math.PI / 2;
    horn.position.set(.6, .46, 0);
    anvil.add(aBase, aTop, horn);
    anvil.position.set(2.1, 0, -.2);
    anvil.traverse(o => { if (o.isMesh) o.castShadow = true; });
    forge.add(anvil);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(.06, .9, .12), new THREE.MeshStandardMaterial({ color: '#cfd5e4', metalness: .8, roughness: .25, emissive: '#30343f', emissiveIntensity: .3 }));
    sword.position.set(2.1, .95, -.2);
    sword.rotation.z = .5;
    forge.add(sword);
  }
  buildForge();
  scene.add(forge);

  function makeBrenda() {
    const g = new THREE.Group();
    const feet = [];
    const bootMat = toon('#3a2b2b');
    for (let i = 0; i < 2; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(.16, 6, 5), bootMat);
      f.scale.set(1, .6, 1.3); f.position.set(i ? .2 : -.2, .12, 0);
      g.add(f); feet.push(f);
    }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.36, .5, 1.15, 8), toon('#6b4a3a'));
    body.position.y = .9; body.castShadow = true; g.add(body);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(.55, .8, .1), toon('#3c2d2a'));
    apron.position.set(0, .82, .38); apron.rotation.x = -.06; g.add(apron);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.36, 9, 7), toon('#d9a06b'));
    head.position.y = 1.75; head.castShadow = true; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(.4, 8, 6), toon('#b34a26'));
    hair.position.set(0, 1.9, -.06); hair.scale.set(1.03, .7, 1); g.add(hair);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(.2, 6, 5), toon('#b34a26'));
    bun.position.set(0, 1.75, -.36); g.add(bun);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .12, 10), toon('#2d2838'));
    band.position.y = 1.97; g.add(band);
    for (let i = 0; i < 2; i++) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.045, 5, 4), new THREE.MeshBasicMaterial({ color: '#1b1330' }));
      eye.position.set(i ? .12 : -.12, 1.79, .32); g.add(eye);
    }
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(.24, .07, 4, 10), toon('#c25a2e'));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.5; g.add(scarf);
    const armPivot = new THREE.Group();
    armPivot.position.set(.45, 1.35, .05);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .45, 3, 6), toon('#d9a06b'));
    arm.position.y = -.22; armPivot.add(arm);
    const hammer = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .9, 5), toon('#8a5a3b'));
    handle.position.y = -.7;
    const headM = new THREE.Mesh(new THREE.BoxGeometry(.5, .26, .26), flat('#737a8c'));
    headM.position.y = -1.14;
    hammer.add(handle, headM);
    hammer.rotation.z = -.3;
    armPivot.add(hammer);
    g.add(armPivot);
    g.userData.armPivot = armPivot;
    g.userData.hammer = hammer;
    return g;
  }
  const brenda = makeBrenda();
  brenda.position.set(-4.1, 0, 5.6);
  brenda.rotation.y = .95;
  scene.add(brenda);

  function makeSheep() {
    const g = new THREE.Group();
    const woolMat = toon('#fff8ec');
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(rand(.25, .34), 6, 5), woolMat);
      p.position.set(rand(-.35, .35), rand(.4, .8), rand(-.25, .25));
      p.castShadow = true;
      g.add(p);
    }
    const face = new THREE.Mesh(new THREE.SphereGeometry(.23, 6, 5), toon('#3a3540'));
    face.position.set(0, .68, .35);
    g.add(face);
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .35, 4), toon('#3a3540'));
      leg.position.set(i < 2 ? -.2 : .2, .2, i % 2 ? .15 : -.15);
      g.add(leg);
    }
    for (let i = 0; i < 2; i++) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.035, 4, 3), new THREE.MeshBasicMaterial({ color: '#fff' }));
      eye.position.set(i ? .08 : -.08, .72, .54); g.add(eye);
    }
    g.scale.setScalar(1.1);
    return g;
  }
  const sheep = makeSheep();
  sheep.position.set(5.1, 0, 4.8);
  scene.add(sheep);

  /* signs */
  function addSign(x, z, text, rot = 0, w = 2.4) {
    const sign = makeSign(text, { worldW: w, worldH: 1.25 });
    sign.position.set(x, 1.35, z);
    sign.rotation.y = rot;
    scene.add(sign);
    const postMat = toon('#8a5a3b');
    for (const off of [-w / 2 + .2, w / 2 - .2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.5, 5), postMat);
      post.position.set(x + Math.cos(rot) * off, .75, z - Math.sin(rot) * off);
      post.castShadow = true;
      scene.add(post);
    }
    return sign;
  }
  addSign(.2, .6, ['MEADOW OF DESTINY', 'STARTING ZONE 1'], .02, 2.8);
  addSign(-8.2, -1, ['GUILD NOTICE', 'NOW HIRING (UNPAID)'], -.7, 2.2);
  addSign(7.0, 3.4, ['NO FALLING', 'OFF THE EDGE'], .25, 2.1);

  /* crack vfx */
  const crack = new THREE.Group();
  const crackMat = new THREE.MeshBasicMaterial({ color: '#2b1238' });
  for (let i = 0; i < 10; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(rand(2, 5), .35, .2), crackMat);
    seg.position.set(-22 + i * 4.5, 20 + Math.sin(i * 1.7) * 3 + i * .4, -48);
    seg.rotation.z = rand(-.5, .5) + (i % 2 ? .45 : -.45);
    crack.add(seg);
  }
  crack.visible = false;
  scene.add(crack);

  /* ---------------- crystals ---------------- */
  const crystalDefs = [
    { x: 3.6, z: 11.6, top: 0, color: '#65e6ff' },
    { x: -5.3, z: 11.9, top: 0, color: '#ff9ae0' },
    { x: -5, z: -1, top: .5, color: '#ffe066' },
    { x: .5, z: -6, top: 1.8, color: '#a9f76d' },
    { x: 6.4, z: -2.2, top: 3.0, color: '#ffb86b' },
    { x: 4, z: -10.5, top: 6.2, color: '#ff7ee0' },
  ];
  const crystalGeo = new THREE.OctahedronGeometry(.44, 0);
  const crystalRingGeo = new THREE.TorusGeometry(.68, .035, 4, 20);
  const crystals = [];
  crystalDefs.forEach((def, idx) => {
    const group = new THREE.Group();
    const isLast = idx === crystalDefs.length - 1;
    const mat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: .75, roughness: .18, metalness: .35, flatShading: true });
    const gem = new THREE.Mesh(crystalGeo, mat);
    gem.castShadow = true;
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(.24, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const ring = new THREE.Mesh(crystalRingGeo, new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: .9 }));
    ring.rotation.x = Math.PI / 2.4;
    const glow = glowSprite(def.color, 1.3, .42);
    group.add(gem, inner, ring, glow);
    group.position.set(def.x, def.top + 1.35, def.z);
    scene.add(group);
    crystals.push({ group, gem, ring, glow, def, collected: false, baseY: def.top + 1.35, idx, spin: rand(-1, 1) });
  });

  /* big pickups? no. */

  /* ---------------- player ---------------- */
  const gary = createGary();
  gary.root.position.set(0, 0, 12);
  scene.add(gary.root);
  const player = {
    pos: gary.root.position,
    vel: new THREE.Vector3(),
    vy: 0,
    grounded: true,
    standing: startIsland,
    jumps: 0,
    coyote: 0,
    jumpBuffer: 0,
    safe: new THREE.Vector3(0, 0, 12),
    speed: 6.7,
  };
  let respawning = false;
  let deaths = 0;
  let totalMoved = 0;
  let jumpedOnce = false;
  let playedJumpHint = false;
  let phase = 'intro';
  let storm = 0;
  let finaleStarted = false;
  let droneGroup = null;
  let shake = 0;
  let elapsed = 0;
  let timeLeft = 30 * 60;
  let timerGlitching = false;
  let glitchTimer = 0;
  let interactiveDone = false;
  let resolveChapter;
  const chapterDone = new Promise(res => { resolveChapter = res; });

  const camRig = {
    offset: new THREE.Vector3(0, 10.4, 14.2),
    look: new THREE.Vector3(),
    cinematic: false,
    cinePos: new THREE.Vector3(),
    cineLook: new THREE.Vector3(),
  };

  function applyResize() {
    const aspect = window.innerWidth / window.innerHeight;
    camera.aspect = aspect;
    const portrait = aspect < .85;
    camRig.offset.set(0, portrait ? 12.5 : 10.4, portrait ? 16.8 : 14.2);
    camera.fov = portrait ? 55 : 52;
    camera.updateProjectionMatrix();
  }
  applyResize();
  camera.position.copy(player.pos).add(camRig.offset);
  camera.lookAt(player.pos.x, player.pos.y + 1.2, player.pos.z - 2);

  /* ---------------- tutorial state ---------------- */
  const barks = [
    { x: 5.1, z: 4.8, r: 2.2, done: false, fn: () => ui.toast('<b>KEVIN:</b> That sheep is Sheep #77. Walked off the map in 2016. Found peace. Don\'t tell management.', 4200) },
    { x: 7, z: 3.4, r: 2.2, done: false, fn: () => ui.toast('<b>KEVIN:</b> "\'No falling off the edge.\'" Bold words from a sign the edge has never once respected.', 3600) },
    { x: -3.4, z: 6.5, r: 3.0, done: false, fn: () => ui.toast('<b>BRENDA:</b> Careful near the gap. The physics is held together with tape and hope. Mostly tape.', 4200) },
    { x: -2.4, z: 1, r: 3.2, done: false, fn: () => ui.toast('<b>KEVIN:</b> Jumping is free. Falling is also free. We are, if nothing else, generous.', 3600) },
  ];

  app.setWorld({
    scene, camera, update, particles,
    resize: applyResize,
    showTouch: () => { if (phase === 'play') ui.setTouchVisible(true); },
    dispose: () => {},
  });

  /* ---------------- chapter flow ---------------- */
  ui.showHUD();
  ui.setTouchVisible(!ui.busy);
  ui.setQuest('COLLECT ENGAGEMENT CRYSTALS <b>0/6</b>');
  ui.setTimer(true, fmtTime(timeLeft));
  ui.setHearts(null);
  ui.showSecondary(false);
  ui.setTouchActionsVisible(true);
  ui.setActionLabels('▲', '✦');
  ui.showSecondary(false);
  ui.setControlHint('WASD / STICK — move &nbsp;·&nbsp; SPACE / A — jump &nbsp;·&nbsp; double-jump: enabled (allegedly)');
  audio.music('meadow');

  const intro = [
    { who: 'kevin', text: 'Okay. Testing, testing. Is this on? Hey. Little quest guy. The one with the exclamation mark.' },
    { who: 'gary', text: 'Oh! A voice! Are you the weather?' },
    { who: 'kevin', text: "I'm Kevin. Live-ops. I'm nineteen and my job ends in thirty minutes, so let's make this quick. The game is being deleted." },
    { who: 'gary', text: 'Deleted? Like... a bug fix?' },
    { who: 'kevin', text: "Like a bug they've decided not to fix. Listen. I need six Engagement Crystals. If the metrics look alive, maybe corporate delays the shutdown. Maybe I keep my job. Maybe we both keep... existing." },
    { who: 'gary', text: 'That is a lot of maybes.' },
    { who: 'kevin', text: "It's a lot of maybes. I've patched in some legs. Legally, you're not supposed to have those. Try not to make eye contact with the sky." },
    { who: 'brenda', text: 'New legs, huh? I\'ve been standing in the same spot since 2008. This sword was supposed to be a door.' },
    { who: 'gary', text: 'Why do you keep hammering it?' },
    { who: 'brenda', text: "If I stop, I have to think about my life. Off you go. Crystals are the shiny ones. Don't think about what they're made of." },
    { who: 'kevin', text: "They're made of server memory. Mostly thoughts about soup." },
    { who: 'gary', text: 'I love soup.' },
    { who: 'kevin', text: 'Yeah, buddy. I know. Six crystals. Go be a player.' },
  ];

  app.debug.ch1 = {
    get pos() { return { x: player.pos.x, y: player.pos.y, z: player.pos.z }; },
    get count() { return crystals.filter(c => c.collected).length; },
    get playing() { return phase === 'play'; },
    teleport(x, y, z) { player.pos.set(x, y, z); player.vy = 0; player.grounded = false; },
    collectAll() { crystals.forEach(c => { if (!c.collected) collectCrystal(c); }); },
    collect(n = 1) { crystals.slice(0, n).forEach(c => { if (!c.collected) collectCrystal(c); }); },
    jump() { jump(false); },
    finish() { if (!finaleStarted) { collectCrystal(crystals.find(c => !c.collected) || crystals[5]); } },
  };

  await ui.say(intro, { canSkip: true });
  phase = 'play';
  ui.setTouchVisible(!ui.busy);

  /* ---------------- helpers ---------------- */
  function collectCrystal(c) {
    if (c.collected) return;
    c.collected = true;
    const pos = c.group.position;
    particles.burst(pos.x, pos.y, pos.z, c.def.color, 26, { speed: 5.5, life: .8, size: 8, gravity: 3 });
    particles.burst(pos.x, pos.y, pos.z, '#ffffff', 10, { speed: 2.5, life: .5, size: 6, gravity: 1 });
    audio.sfx('collect');
    gary.state.celebrating = true;
    setTimeout(() => { gary.state.celebrating = false; }, 450);
    tween({ duration: .36, ease: Ease.inQuad, onUpdate: (k) => { c.group.scale.setScalar(1 - k); c.group.position.y = c.baseY + k * .9; }, onComplete: () => { c.group.visible = false; } });
    const count = crystals.filter(x => x.collected).length;
    ui.setQuest(`COLLECT ENGAGEMENT CRYSTALS <b>${count}/6</b>`);
    player.safe.copy(player.pos);
    player.safe.y = player.pos.y;
    if (count === 1) setTimeout(() => !ui.busy && ui.toast('<b>KEVIN:</b> One crystal. That\'s one slightly happier line on a graph. Great work.', 3200), 600);
    if (count === 3) setTimeout(() => !ui.busy && ui.toast('<b>KEVIN:</b> Fun fact: these used to power the 2019 Christmas event. Now they power the current market value of hope.', 4200), 600);
    if (count === 5) setTimeout(() => {
      if (ui.busy) return;
      timerGlitching = true;
      ui.toast('<b>KEVIN:</b> One left. Also, the timer just started going sideways. Probably nothing.', 3800);
    }, 600);
    if (count >= 6 && !finaleStarted) {
      phase = 'finaleSoon';
      setTimeout(() => startFinale(), 1100);
    }
  }

  async function respawn() {
    if (respawning) return;
    respawning = true;
    deaths++;
    app.stats.deaths++;
    audio.sfx('hurt');
    ui.flash();
    gary.state.hurt = .4;
    await wait(.28);
    player.pos.copy(player.safe);
    player.vel.set(0, 0, 0);
    player.vy = 0;
    player.grounded = true;
    player.standing = platforms.find(p => Math.hypot(player.safe.x - p.x, player.safe.z - p.z) < p.radius) || startIsland;
    player.jumps = 0;
    camera.position.copy(player.pos).add(camRig.offset);
    particles.burst(player.pos.x, player.pos.y + .3, player.pos.z, '#b8f2e6', 18, { speed: 4, life: .6, gravity: 2 });
    respawning = false;
    ui.toast(deaths === 1 ? '<b>KEVIN:</b> You\'re fine. Respawn is free. Unlike the battle pass.' : '<b>KEVIN:</b> The floor is gone. The respawn button is emotional support. You\'re welcome.', 3200);
  }

  function jump(isDouble) {
    player.vy = isDouble ? 10.6 : 11.6;
    player.grounded = false;
    player.standing = null;
    player.jumps = isDouble ? 2 : 1;
    gary.state.grounded = false;
    audio.sfx(isDouble ? 'double' : 'jump');
    particles.burst(player.pos.x, player.pos.y + .2, player.pos.z, isDouble ? '#ffe066' : '#ffffff', isDouble ? 12 : 7, { speed: isDouble ? 4 : 2.4, life: .45, size: 3.2, gravity: 2 });
    if (!jumpedOnce) {
      jumpedOnce = true;
      setTimeout(() => {
        if (ui.busy) return;
        ui.toast('<b>KEVIN:</b> Lovely. That was a jump. The bar for today is on the floor.', 3000);
      }, 500);
    }
  }

  /* ---------------- final cutscene ---------------- */
  async function startFinale() {
    if (finaleStarted) return;
    finaleStarted = true;
    phase = 'cutscene';
    interactiveDone = true;
    ui.setTouchVisible(false);
    ui.setQuest('STRUCTURAL INTEGRITY: <b>LOL</b>');
    timerGlitching = true;
    phase = 'cutscene';
    /* camera pushes in */
    camRig.cinematic = true;
    camRig.cinePos.set(player.pos.x + 4, player.pos.y + 5.5, player.pos.z + 8);
    camRig.cineLook.set(player.pos.x, player.pos.y + 1.5, player.pos.z);
    gary.state.celebrating = false;
    await wait(1);
    audio.sfx('glitch');
    crack.visible = true;
    shake = .4;
    ui.setGlitch(true);
    ui.banner('STRUCTURAL INTEGRITY', { sub: 'LOL' });
    await wait(1.2);
    /* drones rise */
    droneGroup = new THREE.Group();
    scene.add(droneGroup);
    const drones = [];
    for (let i = 0; i < 7; i++) {
      const d = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.38, 0), flat('#241a33'));
      core.castShadow = true;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.12, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff3355' }));
      eye.position.z = .32;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .035, 4, 16), new THREE.MeshBasicMaterial({ color: '#ff6b6b', transparent: true, opacity: .8 }));
      ring.rotation.x = Math.PI / 2;
      const glow = glowSprite('#ff3355', 1.2, .5);
      d.add(core, eye, ring, glow);
      d.userData = { angle: (i / 7) * TAU, radius: 6.5 + rand(-.6, .8), y: 2.5 + rand(0, 3), spin: rand(1, 3.4) };
      d.position.set(player.pos.x + Math.cos(d.userData.angle) * d.userData.radius, player.pos.y + d.userData.y, player.pos.z + Math.sin(d.userData.angle) * d.userData.radius);
      droneGroup.add(d);
      drones.push(d);
    }

    await ui.say([
      { who: 'gary', text: 'I found the last one! It says "DO NOT GRAB" on the side.' },
      { who: 'kevin', text: 'It says WHAT?' },
      { who: 'gary', text: 'I have already grabbed it.' },
      { who: 'kevin', text: "Okay. So. That crystal was holding up the sky. Specifically, the part labeled 'sky'." },
      { who: 'brenda', text: 'That is the sky falling, alright. I grew up in a sky. You never expect to see the ceiling go.' },
      { who: 'kevin', text: "I'm patching in combat. Don't panic." },
      { who: 'gary', text: 'What happens to us when the server is deleted?' },
      { who: 'kevin', text: "I'm sure it's fine." },
      { who: 'system', text: 'HELLO. YOU HAVE BEEN SCHEDULED FOR REMOVAL. PLEASE REMAIN STILL.' },
      { who: 'gary', text: 'I would rather not.' },
      { who: 'kevin', text: "Combat patch is live! It's from a game I used to work on. Legally I can't say which one. It's Frogger." },
      { who: 'brenda', text: 'That is not Frogger.' },
      { who: 'kevin', text: "Important thing is that you're moving. Next patch: violence." },
    ], { canSkip: true });

    ui.setGlitch(false);
    await ui.fade(true);
    resolveChapter();
  }

  /* ---------------- main update ---------------- */
  function update(dt) {
    elapsed += dt;
    /* timer */
    if (!timerGlitching) timeLeft = Math.max(0, timeLeft - dt);
    if (timerGlitching) {
      glitchTimer += dt;
      const weird = ['00:01', '∞:∞', 'LOL', '29:99', 'PATCHING', 'NO', '00:00', '???'];
      ui.setTimer(true, weird[Math.floor(glitchTimer * 5) % weird.length]);
      ui.el.timer.classList.add('urgent');
    } else {
      ui.setTimer(true, fmtTime(timeLeft));
    }

    /* ambient */
    motes.update(dt);
    particles.update(dt);
    const t = elapsed;
    clouds.forEach(c => {
      c.position.x += c.userData.drift * dt;
      c.position.y += Math.sin(t * .4 + c.position.z) * dt * .08;
      if (c.position.x > 60) c.position.x = -60;
      c.rotation.y += dt * .01;
    });
    farIslands.forEach(isl => {
      isl.position.y = isl.userData.floatY + Math.sin(t * .35 + isl.userData.floatPhase) * .5;
      isl.rotation.y += dt * .006;
    });
    whale.position.x += dt * .7;
    whale.position.y = 24 + Math.sin(t * .3) * 1.2;
    whale.rotation.z = Math.sin(t * .3) * .04;
    if (whale.position.x > 60) whale.position.x = -70;
    forge.userData.coal.scale.setScalar(1 + Math.sin(t * 8) * .08);
    forge.userData.light.intensity = 2.6 + Math.sin(t * 9) * .7;
    if (Math.random() < dt * 4) {
      particles.spawn(forge.position.x - .5, 1.1, forge.position.z + .4, '#ff9d45', { speed: .9, up: 1.4, life: .9, size: 4, gravity: -1.2, spread: .4 });
    }
    brenda.userData.armPivot.rotation.x = Math.sin(t * 4.2) * .4;
    sheep.rotation.y = Math.sin(t * .5) * .8 + .6;
    sheep.position.x = 5.1 + Math.sin(t * .33) * .7;
    sheep.position.z = 4.8 + Math.cos(t * .27) * .5;

    crystalLoop(t);
    if (!ui.busy) barks.forEach(b => {
      if (b.done) return;
      if (Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < b.r) { b.done = true; b.fn(); }
    });

    /* player control */
    if (!ui.busy && (phase === 'play') && !respawning) {
      controls(dt);
      if (phase === 'play') {
        for (const c of crystals) {
          if (c.collected) continue;
          const dx = c.group.position.x - player.pos.x, dz = c.group.position.z - player.pos.z;
          if (dx * dx + dz * dz < 1.5 * 1.5 && Math.abs(c.group.position.y - (player.pos.y + .9)) < 1.6) collectCrystal(c);
        }
      }
    } else if (!ui.busy) {
      /* ambient character idle but still animate */
      gary.state.speed = damp(gary.state.speed, 0, 8, dt);
    }

    /* storm */
    if (finaleStarted) {
      storm = Math.min(1, storm + dt * .7);
      skyMats.topColor.value.lerpColors(skyTop, stormTop, storm * .85);
      skyMats.bottomColor.value.lerpColors(skyBottom, stormBottom, storm * .85);
      scene.fog.color.lerpColors(fogBase, new THREE.Color('#33243d'), storm * .9);
      lights.hemi.intensity = lerp(1.05, .45, storm);
      lights.dir.intensity = lerp(2.1, .8, storm);
      crack.position.y = Math.sin(t * 2) * .2;
      crack.scale.y = .8 + Math.sin(t * 3) * .2;
      if (Math.random() < dt * 5) {
        particles.spawn(rand(-18, 18), rand(8, 16), rand(-40, -25), pick(['#ff6b6b', '#4ecdc4', '#ffd166']), { speed: 2, up: -1, life: 1.4, size: 7, gravity: 6 });
      }
    }

    /* camera */
    const portrait = camera.aspect < .85;
    const targetCam = new THREE.Vector3(
      player.pos.x,
      player.pos.y + camRig.offset.y,
      player.pos.z + camRig.offset.z
    );
    if (camRig.cinematic) {
      camera.position.lerp(camRig.cinePos, 1 - Math.exp(-2.4 * dt));
      camRig.look.lerp(camRig.cineLook, 1 - Math.exp(-2.4 * dt));
    } else {
      camera.position.lerp(targetCam, 1 - Math.exp(-6.5 * dt));
      const look = new THREE.Vector3(player.pos.x + player.vel.x * .12, player.pos.y + 1.3, player.pos.z - 1.4);
      camRig.look.lerp(look, 1 - Math.exp(-8 * dt));
    }
    shake = Math.max(0, shake - dt * 1.6);
    const sh = shake;
    camera.position.x += (Math.random() - .5) * sh * 2;
    camera.position.y += (Math.random() - .5) * sh * 2;
    camera.lookAt(camRig.look);
    if (finaleStarted) {
      gary.faceCamera(camera);
    }
    gary.update(dt);
    gary.state.grounded = player.grounded;
    if (!finaleStarted) gary.setFacing(new THREE.Vector3(player.vel.x, 0, player.vel.z), dt);

    /* drones orbit */
    if (finaleStarted && droneGroup) {
      droneGroup.children.forEach((d, i) => {
        d.userData.angle += dt * .3;
        d.position.x = player.pos.x + Math.cos(d.userData.angle) * d.userData.radius;
        d.position.z = player.pos.z + Math.sin(d.userData.angle) * d.userData.radius;
        d.position.y = player.pos.y + d.userData.y + Math.sin(t * 1.5 + i) * .3;
        d.rotation.y += dt * 2;
        d.rotation.x += dt * 1.2;
      });
    }
  }

  function crystalLoop(t) {
    crystals.forEach(c => {
      if (!c.group.visible) return;
      c.group.rotation.y += 0.02;
      c.group.position.y = c.baseY + Math.sin(t * 2 + c.idx) * .14;
      c.gem.rotation.x = Math.sin(t * .8 + c.idx) * .2;
      c.ring.rotation.z += 0.02;
      c.ring.rotation.y += 0.01;
      c.glow.material.opacity = .3 + Math.sin(t * 3 + c.idx) * .1;
    });
  }

  function updatePlatforms(dt) {
    const t = elapsed;
    platforms.forEach(p => {
      p.prevX = p.x; p.prevZ = p.z; p.prevY = p.topY;
      if (p === movingP) {
        p.topY = p.baseY + Math.sin(t * p.speed + p.phase) * p.movingY;
        p.group.position.y = p.topY;
        p.dy = p.topY - p.prevY;
      }
      p.dx = p.x - p.prevX;
      p.dz = p.z - p.prevZ;
    });
  }

  function controls(dt) {
    updatePlatforms(dt);
    const move = input.moveVec();
    const speed = player.speed;
    const accel = player.grounded ? 42 : 25;
    const targetVx = move.x * speed;
    const targetVz = -move.y * speed;
    player.vel.x = damp(player.vel.x, targetVx, player.grounded ? 14 : 7, dt);
    player.vel.z = damp(player.vel.z, targetVz, player.grounded ? 14 : 7, dt);

    /* coyote / jump buffer */
    if (player.grounded) player.coyote = .12; else player.coyote = Math.max(0, player.coyote - dt);
    if (input.primaryJust() || (input.isTouch && input.pointerJust)) player.jumpBuffer = .14;
    else player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

    /* ride platform */
    if (player.standing) {
      const p = player.standing;
      player.pos.x += p.dx;
      player.pos.z += p.dz;
      player.pos.y = p.topY;
      if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) > p.radius - .15) {
        player.grounded = false;
        player.standing = null;
      }
    }

    /* horizontal */
    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;
    totalMoved += Math.hypot(player.vel.x, player.vel.z) * dt;
    if (totalMoved > 12 && !playedJumpHint) {
      playedJumpHint = true;
      if (!ui.busy) ui.toast('<b>KEVIN:</b> Perfect walk cycle. It\'s 11% legs. Nobody will notice.', 3000);
    }

    /* jump */
    if (player.jumpBuffer > 0) {
      if (player.grounded || player.coyote > 0) {
        player.jumpBuffer = 0;
        jump(false);
        player.coyote = 0;
      } else if (player.jumps < 2) {
        player.jumpBuffer = 0;
        jump(true);
      }
    }

    const prevY = player.pos.y;
    if (!player.grounded) {
      player.vy -= 30 * dt;
      player.pos.y += player.vy * dt;
      gary.state.vy = player.vy;
    }

    /* landing */
    if (!player.grounded) {
      let best = null;
      for (const p of platforms) {
        const top = p.topY;
        const within = Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < p.radius - .1;
        if (within && player.vy <= 0 && prevY >= top - .02 && player.pos.y <= top + .02) {
          if (!best || top > best.topY) best = p;
        }
      }
      if (best) {
        player.pos.y = best.topY;
        player.vy = 0;
        player.grounded = true;
        player.standing = best;
        player.jumps = 0;
        gary.state.grounded = true;
        particles.burst(player.pos.x, player.pos.y + .1, player.pos.z, '#f4e6c8', 8, { speed: 2.2, up: .8, life: .35, size: 2.6, gravity: 1.4 });
        audio.sfx('land');
        if (!best.moving) player.safe.set(player.pos.x, player.pos.y, player.pos.z);
      }
    }

    /* no-support check */
    if (player.grounded && player.standing) {
      const p = player.standing;
      if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) > p.radius - .1) {
        player.grounded = false;
        player.standing = null;
      }
    }

    /* fall */
    if (player.pos.y < -20 && !respawning) respawn();

    gary.root.position.copy(player.pos);
    gary.state.speed = damp(gary.state.speed, Math.min(1, Math.hypot(player.vel.x, player.vel.z) / speed), 10, dt);
    gary.state.grounded = player.grounded;
  }

  await chapterDone;
  ui.setGlitch(false);
  ui.setTimer(false);
  ui.hideHUD();
  app.stats.crystals += 6;
  app.stats.deaths += deaths;
  return;
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
