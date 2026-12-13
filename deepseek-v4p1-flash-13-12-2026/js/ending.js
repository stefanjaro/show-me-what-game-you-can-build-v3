import * as THREE from 'three';
import {
  clamp, damp, rand, TAU, wait, tween, Ease, makeSky, addLights, makeIsland, makeCloud, makeTree,
  makeSign, toon, flat, glowSprite, glyphSprite, shadowify, Particles, Motes, disposeObject3D, angleLerp,
} from './core.js';
import { createGary } from './player.js';
import { audio } from './audio.js';

/* ================================================================ */
/*  THE RECYCLE BIN                                                  */
/* ================================================================ */
export async function runEnding(app) {
  const { ui } = app;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#f3cfae', 28, 90);
  const camera = new THREE.PerspectiveCamera(46, 1, .1, 400);
  makeSky(scene, { top: '#5a5a9e', bottom: '#ffc596', sun: '#fff0c0', sunDir: [-.2, .16, -.97], exponent: .62, stars: 220, starColor: '#fff3cf' });
  addLights(scene, { sky: '#ffdfc0', ground: '#6b4c68', hemi: 1.15, sun: 2.2, sunColor: '#ffdba0', sunPos: [-8, 12, 10], shadowSize: 16, shadowMap: app.isMobile ? 1024 : 2048 });

  const particles = new Particles(scene, app.isMobile ? 450 : 750);
  const motes = new Motes(scene, app.isMobile ? 45 : 90, { x: 18, y: 12, yMin: 0, z: 14 }, '#ffe7a8', .12, .6);

  /* island of discarded things */
  const island = makeIsland({ radius: 7.4, depth: 7, top: '#9fce7a', side: '#a2764b', rock: '#6a5585', tufts: 22 });
  island.position.y = -1.1;
  scene.add(island);
  const bin = new THREE.Group();
  const binBody = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, 2.6, 12, 1, true), flat('#3d6b78'));
  binBody.position.y = 1.3;
  const binRim = new THREE.Mesh(new THREE.TorusGeometry(1.5, .1, 6, 20), flat('#72c7b8'));
  binRim.rotation.x = Math.PI / 2;
  binRim.position.y = 2.6;
  const recycle = glyphSprite('♻', { color: '#9dffc4', scale: 1.4, strokeWidth: .02 });
  recycle.position.set(0, 1.4, 1.55);
  bin.add(binBody, binRim, recycle);
  bin.position.set(5.2, -1.1, -2.4);
  bin.rotation.y = -.5;
  scene.add(bin);
  const binSign = makeSign(['RECYCLE BIN', "IT'S FINE. THEY'RE FINE."], { worldW: 2.4, worldH: 1.15, bg: '#e9dcc4' });
  binSign.position.set(6.0, .8, -.2);
  binSign.rotation.y = -.25;
  scene.add(binSign);

  /* cozy campfire */
  const fire = new THREE.Group();
  fire.position.set(-.6, -1.1, -1.2);
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, 1.4, 5), toon('#6b4a2f'));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = i * .7;
    log.position.y = .18;
    fire.add(log);
  }
  const coals = new THREE.Mesh(new THREE.SphereGeometry(.4, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff7a2f' }));
  coals.position.y = .2;
  coals.scale.y = .4;
  fire.add(coals);
  const fireLight = new THREE.PointLight('#ff9c4a', 9, 12, 1.5);
  fireLight.position.y = 1.2;
  fire.add(fireLight);
  const pot = new THREE.Group();
  const potBowl = new THREE.Mesh(new THREE.CylinderGeometry(.62, .45, .55, 10), flat('#4b4440'));
  potBowl.position.y = .5;
  const soup = new THREE.Mesh(new THREE.CircleGeometry(.56, 12), new THREE.MeshBasicMaterial({ color: '#ffb35c' }));
  soup.rotation.x = -Math.PI / 2;
  soup.position.y = .78;
  pot.add(potBowl, soup);
  pot.position.set(.9, -.7, -.7);
  const potLabel = makeSign(['SOUP', 'FROM MEMORY'], { worldW: 1.2, worldH: .7, bg: '#fff2d8' });
  potLabel.position.set(.9, .2, -.1);
  potLabel.rotation.x = -.5;
  scene.add(fire, pot, potLabel);

  /* junk and papers */
  const junkColors = ['#ff6b6b', '#4ecdc4', '#ffd166', '#ff8fe0', '#b8f2e6', '#c7a8ff'];
  for (let i = 0; i < 30; i++) {
    const a = rand(0, TAU), r = rand(1.2, 7);
    const isPaper = Math.random() < .55;
    let m;
    if (isPaper) {
      m = new THREE.Mesh(new THREE.PlaneGeometry(rand(.35, .9), rand(.3, .8)), new THREE.MeshStandardMaterial({ color: '#f4ecd8', roughness: .9, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2 + rand(-.1, .1);
      m.rotation.z = rand(0, TAU);
      m.position.set(Math.cos(a) * r, -1.08, Math.sin(a) * r);
    } else {
      m = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(.14, .35), 0), flat(junkColors[i % junkColors.length]));
      m.position.set(Math.cos(a) * r, -1.02, Math.sin(a) * r);
      m.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    }
    scene.add(m);
  }
  /* floating lanterns */
  const lanterns = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const glow = glowSprite('#ffd68a', 1.6, .55);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff0b8' }));
    g.add(glow, bulb);
    g.position.set(rand(-10, 10), rand(2, 8), rand(-8, 4));
    g.userData = { ph: rand(0, TAU), speed: rand(.15, .4), baseY: g.position.y };
    scene.add(g);
    lanterns.push(g);
  }
  /* floating pages */
  const pages = [];
  for (let i = 0; i < 20; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(rand(.4, .9), rand(.3, .7)), new THREE.MeshBasicMaterial({ color: '#fff3df', transparent: true, opacity: .55, side: THREE.DoubleSide }));
    p.position.set(rand(-11, 11), rand(1, 9), rand(-9, 4));
    p.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    p.userData = { spin: rand(-.5, .5), ph: rand(0, TAU), baseY: p.position.y };
    scene.add(p);
    pages.push(p);
  }
  /* distant island with the boat & piano */
  const boatIsle = makeIsland({ radius: 2.6, depth: 3.4, top: '#7fbf74', side: '#8b6a55', rock: '#5d4c78', tufts: 5 });
  boatIsle.position.set(-6.2, -.2, -5.2);
  boatIsle.userData = { ph: 1.2, baseY: -.2 };
  scene.add(boatIsle);
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(.3, .9, .7, 8, 1, false, 0, Math.PI), toon('#8a5a3b'));
  hull.rotation.x = Math.PI / 2;
  hull.rotation.z = Math.PI / 2;
  hull.scale.z = 2.2;
  hull.position.y = .2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.6, .06, 5, 16, Math.PI), toon('#b08050'));
  rim.position.y = .35;
  rim.rotation.z = Math.PI;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 1.5, 5), toon('#6b4a2f'));
  mast.position.set(0, 1, 0);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.2, 3), toon('#fff2d0'));
  sail.position.set(0, 1.35, 0);
  const piano = new THREE.Group();
  const pianoBody = new THREE.Mesh(new THREE.BoxGeometry(.7, .35, .45), flat('#201c28'));
  const keys = new THREE.Mesh(new THREE.BoxGeometry(.62, .06, .1), new THREE.MeshBasicMaterial({ color: '#fff5dd' }));
  keys.position.set(0, .2, .2);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(.7, .05, .45), new THREE.MeshStandardMaterial({ color: '#201c28', metalness: .3, roughness: .4 }));
  lid.position.y = .38;
  lid.rotation.z = .25;
  piano.add(pianoBody, keys, lid);
  piano.position.set(0, .6, .1);
  boat.add(hull, rim, mast, sail, piano);
  boat.position.set(0, .35, 0);
  boat.rotation.y = .6;
  boatIsle.add(boat);
  const boatLabel = glyphSprite('THE PIANO BOAT', { color: '#ffe7a8', scale: .9, strokeWidth: .02 });
  boatLabel.position.set(0, 3.2, 0);
  boatIsle.add(boatLabel);

  /* background clouds */
  const clouds = [];
  for (let i = 0; i < 8; i++) {
    const c = makeCloud({ scale: rand(.8, 1.7), color: '#ffd6ba' });
    c.position.set(rand(-30, 30), rand(7, 16), rand(-30, -10));
    scene.add(c);
    clouds.push(c);
  }

  /* ---------------- characters ---------------- */
  const gary = createGary({ tunicColor: '#2f9e8f', trimColor: '#ffd166' });
  gary.root.position.set(.4, -1.1, 3.3);
  gary.root.rotation.y = .2;
  gary.showMarker(true);
  gary.setIcon('!');
  scene.add(gary.root);

  function makeBrenda() {
    const g = new THREE.Group();
    const feet = [];
    for (let i = 0; i < 2; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(.16, 6, 5), toon('#3a2b2b'));
      f.scale.set(1, .6, 1.3); f.position.set(i ? .2 : -.2, .12, 0); g.add(f);
    }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.36, .5, 1.15, 8), toon('#6b4a3a'));
    body.position.y = .9; body.castShadow = true; g.add(body);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(.55, .8, .1), toon('#3c2d2a'));
    apron.position.set(0, .82, .38); g.add(apron);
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
    const smile = new THREE.Mesh(new THREE.TorusGeometry(.09, .018, 4, 8, Math.PI), toon('#7a3d2c'));
    smile.position.set(0, 1.65, .34); smile.rotation.z = Math.PI; g.add(smile);
    const armPivot = new THREE.Group();
    armPivot.position.set(.45, 1.35, .05);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .45, 3, 6), toon('#d9a06b'));
    arm.position.y = -.22; armPivot.add(arm);
    const hammer = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .8, 5), toon('#8a5a3b'));
    handle.position.y = -.65;
    const headM = new THREE.Mesh(new THREE.BoxGeometry(.42, .22, .22), flat('#737a8c'));
    headM.position.y = -1.03;
    hammer.add(handle, headM);
    hammer.rotation.z = -.3;
    armPivot.add(hammer);
    g.add(armPivot);
    g.userData.arm = armPivot;
    return g;
  }
  const brenda = makeBrenda();
  brenda.position.set(-2.7, -1.1, 2.1);
  brenda.rotation.y = .75;
  scene.add(brenda);

  function makeDeepLore() {
    const g = new THREE.Group();
    const bob = new THREE.Group();
    g.add(bob);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.5, 9), toon('#62488f'));
    robe.position.y = .75;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.33, 10, 8), toon('#f2ecda'));
    skull.position.y = 1.72; skull.scale.set(1, 1.05, .95);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(.32, .14, .24), toon('#f2ecda'));
    jaw.position.set(0, 1.48, .09);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(.075, 6, 5), new THREE.MeshBasicMaterial({ color: '#0b1a1e' }));
    eyeL.position.set(-.12, 1.78, .28);
    const eyeR = eyeL.clone(); eyeR.position.x = .12;
    const glowL = glowSprite('#7effe8', .35, .8); glowL.position.set(-.12, 1.78, .3);
    const glowR = glowL.clone(); glowR.position.x = .12;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.55, .6, .1, 10), toon('#2c2140'));
    brim.position.y = 2.0;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(.45, .95, 8), toon('#2c2140'));
    hat.position.set(0, 2.45, -.05); hat.rotation.z = -.1;
    const star = glyphSprite('✦', { color: '#ffd166', scale: .35, strokeWidth: 0 });
    star.position.set(.12, 2.5, .3);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(.3, .035, 5, 10, Math.PI), toon('#e8e1cc'));
      rib.position.y = .78 + i * .17; rib.rotation.z = Math.PI; rib.rotation.x = .2; g.add(rib);
    }
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .7, 5), toon('#e8e1cc'));
    armL.position.set(-.48, 1.1, .08); armL.rotation.z = .7;
    const armR = armL.clone(); armR.position.x = .48; armR.rotation.z = -.7;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, 2.4, 5), toon('#6b4a2f'));
    staff.position.set(.66, 1.1, .12); staff.rotation.z = -.12;
    const lantern = new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 0), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
    lantern.position.set(.83, 2.25, .16);
    const lg = glowSprite('#ffd166', 1.1, .5); lg.position.copy(lantern.position);
    bob.add(robe, skull, jaw, eyeL, eyeR, glowL, glowR, brim, hat, star, armL, armR, staff, lantern, lg);
    shadowify(g, true, false);
    return { group: g, bob, armR };
  }
  const deepLore = makeDeepLore();
  deepLore.group.position.set(2.25, -1.1, .7);
  deepLore.group.rotation.y = -.35;
  scene.add(deepLore.group);

  function makeQA() {
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, .16), new THREE.MeshStandardMaterial({ color: '#e9e4d5', roughness: .8 }));
    const clip = new THREE.Mesh(new THREE.BoxGeometry(.42, .2, .22), flat('#8c94a8'));
    clip.position.y = .75;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff6b6b' }));
    eye.position.set(0, .22, .16);
    eye.scale.z = .4;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), new THREE.MeshBasicMaterial({ color: '#241b3a' }));
    pupil.position.set(0, .22, .26);
    const mug = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.2, .17, .38, 8), toon('#fff2d8'));
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(.17, 8), new THREE.MeshBasicMaterial({ color: '#4b2b17' }));
    coffee.rotation.x = -Math.PI / 2; coffee.position.y = .2;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(.12, .035, 4, 8, Math.PI), toon('#fff2d8'));
    handle.position.set(.23, .04, 0); handle.rotation.z = -.4;
    const label = makeSign(['WORKING AS', 'INTENDED'], { worldW: .62, worldH: .34, bg: '#fff2d8', fontPx: 34 });
    label.position.set(0, 0, .1);
    mug.add(cup, coffee, handle);
    mug.position.set(.72, -.42, .25);
    const thruster = glowSprite('#4ecdc4', .8, .4);
    thruster.position.y = -.9;
    g.add(board, clip, eye, pupil, mug, thruster);
    const sign = makeSign(['WORKING AS', 'INTENDED'], { worldW: .9, worldH: .45, bg: '#fff2d8' });
    sign.position.set(0, -.55, .2);
    g.add(sign);
    return g;
  }
  const qa = makeQA();
  qa.position.set(4.2, .35, 2.1);
  qa.rotation.y = -.5;
  scene.add(qa);

  function makeSheep() {
    const g = new THREE.Group();
    const wool = toon('#fff8ec');
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(rand(.25, .34), 6, 5), wool);
      p.position.set(rand(-.35, .35), rand(.4, .8), rand(-.25, .25));
      g.add(p);
    }
    const face = new THREE.Mesh(new THREE.SphereGeometry(.23, 6, 5), toon('#3a3540'));
    face.position.set(.2, .68, .32);
    const legMat = toon('#3a3540');
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .35, 4), legMat);
      leg.position.set(i < 2 ? -.2 : .2, .2, i % 2 ? .15 : -.15);
      g.add(leg);
    }
    g.scale.setScalar(1.05);
    return g;
  }
  const sheep = makeSheep();
  sheep.position.set(-3.6, -1.1, 3.6);
  sheep.rotation.y = .8;
  scene.add(sheep);

  /* tiny publisher in the bin */
  const tinyPub = new THREE.Group();
  const tpBody = new THREE.Mesh(new THREE.BoxGeometry(.7, .5, .35), new THREE.MeshStandardMaterial({ color: '#f2ead6', roughness: .9 }));
  tpBody.position.y = .25;
  for (const sx of [-.15, .15]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.06, 5, 4), new THREE.MeshBasicMaterial({ color: '#241b3a' }));
    eye.position.set(sx, .35, .2);
    tinyPub.add(eye);
  }
  const tpTag = makeSign(['RECYCLED', '(BUT SORRY)'], { worldW: .7, worldH: .36, bg: '#fff2d8' });
  tpTag.position.set(0, .9, 0);
  tinyPub.add(tpBody, tpTag);
  tinyPub.position.set(-4.8, -1.1, 1.3);
  tinyPub.rotation.y = .4;
  scene.add(tinyPub);

  /* campfire particles and soup steam */
  function ambientBurst() {
    particles.spawn(fire.position.x + rand(-.3, .3), fire.position.y + .5, fire.position.z + rand(-.3, .3), pickColorFire(), { speed: .8, up: 1.1, life: .8, size: 2.2, gravity: -.5 });
  }
  function pickColorFire() { return ['#ffb35c', '#ff8a4a', '#ffd166'][Math.floor(Math.random() * 3)]; }

  /* ---------------- camera ---------------- */
  const camRig = { base: new THREE.Vector3(0, 5.6, 13.4), look: new THREE.Vector3(0, 1.2, .8), zoom: 1 };
  function applyResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    const portrait = camera.aspect < .85;
    camera.fov = portrait ? 54 : 46;
    camRig.base.set(0, portrait ? 7 : 5.6, portrait ? 15.8 : 13.4);
    camera.updateProjectionMatrix();
  }
  applyResize();

  /* ---------------- update ---------------- */
  let elapsed = 0;
  let finaleMode = false;
  const worldLive = { value: true };
  function update(dt) {
    elapsed += dt;
    particles.update(dt);
    motes.update(dt);
    if (Math.random() < dt * 18) ambientBurst();
    fireLight.intensity = 7 + Math.sin(elapsed * 11) * 2.2;
    coals.scale.setScalar(1 + Math.sin(elapsed * 9) * .06);
    lanterns.forEach(l => {
      l.position.y = l.userData.baseY + Math.sin(elapsed * .3 + l.userData.ph) * .5 + (finaleMode ? dt * 0 : 0);
      l.rotation.y += dt * .2;
    });
    pages.forEach(p => {
      p.rotation.z += p.userData.spin * dt;
      p.rotation.x += p.userData.spin * .4 * dt;
      p.position.y = p.userData.baseY + Math.sin(elapsed * .4 + p.userData.ph) * .5;
    });
    clouds.forEach(c => { c.position.x += dt * .2; if (c.position.x > 32) c.position.x = -32; });
    boatIsle.position.y = boatIsle.userData.baseY + Math.sin(elapsed * .5) * .12;
    boat.rotation.z = Math.sin(elapsed * .4) * .04;
    gary.update(dt);
    gary.state.speed = 0;
    gary.head.rotation.z = .05 + Math.sin(elapsed * .8) * .05;
    brenda.userData.arm.rotation.x = Math.sin(elapsed * 2.6) * .25;
    deepLore.bob.position.y = Math.sin(elapsed * 1.4) * .1;
    deepLore.group.rotation.y = -.6 + Math.sin(elapsed * .4) * .15;
    qa.position.y = .4 + Math.sin(elapsed * 1.6) * .12;
    qa.rotation.y = -.3 + Math.sin(elapsed * .3) * .12;
    sheep.rotation.y = .8 + Math.sin(elapsed * .5) * .2;
    tinyPub.rotation.y = .4 + Math.sin(elapsed * .9) * .2;
    if (Math.random() < dt * .8) {
      particles.spawn(rand(-7, 7), rand(-.8, .3), rand(-5, 4), '#ffe7a8', { speed: .3, up: .4, life: 1.6, size: 1.8, gravity: -.2 });
    }
    /* camera drift */
    const t = elapsed;
    camera.position.lerp(new THREE.Vector3(
      camRig.base.x + Math.sin(t * .12) * .8,
      camRig.base.y + Math.sin(t * .18) * .15,
      camRig.base.z
    ), 1 - Math.exp(-2 * dt));
    camRig.look.x = Math.sin(t * .1) * .35;
    camera.lookAt(camRig.look);
  }

  ui.hideHUD();
  ui.setTouchVisible(false);
  ui.setTouchActionsVisible(false);
  ui.setHint('');
  audio.music('ending');
  app.setWorld({ scene, camera, update, particles, resize: applyResize, dispose: () => {} });
  await wait(.4);
  await ui.unfade();
  await wait(.6);

  /* final conversation */
  gary.setIcon('?');
  await ui.say([
    { who: 'system', name: 'SOMEWHERE', text: 'SOMEWHERE BETWEEN DELETION AND A HARD DRIVE, THERE IS A PLACE THE PUBLISHER NEVER BOTHERED TO INDEX.' },
    { who: 'gary', text: 'Is this... the void?' },
    { who: 'brenda', text: "It's the Recycle Bin. It's nicer than the office." },
    { who: 'gary', text: 'Brenda! You are not deleted!' },
    { who: 'brenda', text: "I was deleted. This is the bin. They serve soup." },
    { who: 'gary', text: "The soup from the game's memory?" },
    { who: 'brenda', text: "Don't think about it." },
    { who: 'deep', text: '—and THAT is why the boat had a piano.' },
    { who: 'sheep', text: 'Baa.' },
    { who: 'deep', text: 'A discerning audience. Finally.' },
    { who: 'qa', text: "I have logged your survival as 'working as intended.' I also brought a mug." },
    { who: 'kevin', text: "Gary. There's a window." },
    { who: 'gary', text: 'Is that the sky?' },
    { who: 'kevin', text: "That's the player. They've been here the whole time." },
    { who: 'gary', text: 'The whole time?' },
    { who: 'kevin', text: 'The servers only stay on while someone is playing. Someone has been playing.' },
    { who: 'gary', text: 'Hello. I do not know who you are. But thank you for playing. And if your day is not nice, I have a quest. It is to be kind to yourself. Rewards: one (1) warm feeling. No subscription required.' },
    { who: 'kevin', text: "That's the best quest this game has ever had." },
    { who: 'brenda', text: 'I named the sword Gary, by the way.' },
    { who: 'gary', text: 'Wait. After me?' },
    { who: 'brenda', text: 'No. It was always Gary. That is why I liked you.' },
    { who: 'deep', text: 'Now. Who wants to hear about the second boat?' },
    { who: 'brenda', text: 'No.' },
    { who: 'qa', text: "Logged as 'too long.'" },
  ], { canSkip: true });

  gary.setIcon('♥');
  ui.banner('QUEST COMPLETE', { sub: 'ONE (1) WARM FEELING · NO SUBSCRIPTION REQUIRED', tiny: true });
  audio.sfx('solve');
  await wait(2.3);

  await showReconnectWindow();

  /* confetti and credits */
  finaleMode = true;
  ui.toast('<b>THE PLAYER:</b> connected. <b>ELDERSTONE ONLINE</b> will remain online for as long as someone is playing.', 5200);
  audio.sfx('victory');
  for (let i = 0; i < 5; i++) {
    particles.burst(rand(-5, 5), rand(3, 7), rand(-1, 4), ['#ffd166', '#ff6b6b', '#4ecdc4', '#ff8fe0', '#9dffc4'][i], 26, { speed: 4, life: 1.5, size: 3, gravity: 1.2 });
    await wait(.22);
  }
  gary.setIcon('♥');
  gary.showMarker(true);
  gary.state.celebrating = true;
  await wait(1.2);

  ui.hideToast();
  await new Promise(resolve => {
    ui.showCredits(app.stats, () => {
      gary.state.celebrating = false;
      resolve();
    });
  });
  ui.setHint('');
  return;
}

/* ---------------- reconnect window ---------------- */
function showReconnectWindow() {
  return new Promise(resolve => {
    const win = document.createElement('div');
    win.className = 'ending-window';
    win.innerHTML = `
      <div class="winbar"><span><span class="dot"></span>ELDERSTONE ONLINE — RECONNECT.EXE</span><span class="x">✕</span></div>
      <div class="winbody">
        <div>A player is still connected.</div>
        <div style="margin-top:6px">Keep the realm online?</div>
        <div class="status">PLAYERS ONLINE: 1 (YOU) · SERVER STATUS: EMOTIONALLY STABLE</div>
      </div>
      <div class="buttons">
        <button class="yes" id="end-yes">YES, KEEP PLAYING</button>
        <button class="feel" id="end-feel">YES, BUT WITH FEELING</button>
        <button class="no" id="end-no">NOT NOW</button>
        <div class="fake-cursor">➤</div>
      </div>
      <div class="winfoot">BY CLICKING YES YOU AGREE TO EXIST. TERMS ARE JUST A VIBE.</div>`;
    document.getElementById('app').appendChild(win);
    const yes = win.querySelector('#end-yes');
    const feel = win.querySelector('#end-feel');
    const no = win.querySelector('#end-no');
    let clicked = false;
    const finish = (withFeeling) => {
      if (clicked) return;
      clicked = true;
      audio.sfx('collect');
      win.querySelector('.winbody').innerHTML = `<div>${withFeeling ? 'KEEPING THE SERVERS ON. WITH FEELING.' : 'KEEPING THE SERVERS ON...'}</div><div class="status">PLAYERS ONLINE: 2 (YOU + A GUY NAMED GARY)</div><div style="margin-top:10px;height:14px;border:2px solid #241b3a;background:#c8d8b8;border-radius:3px;overflow:hidden"><div style="height:100%;width:100%;background:repeating-linear-gradient(90deg,#7ee787 0 12px,#4ecdc4 12px 24px);animation:none"></div></div>`;
      win.querySelector('.buttons').innerHTML = '<span style="font-size:11px;font-weight:900;letter-spacing:.1em;color:#4b5c3a">CONNECTED. THANK YOU FOR PLAYING.</span>';
      setTimeout(() => {
        win.style.transition = 'transform .4s ease, opacity .4s ease';
        win.style.transform = 'translate(-50%, -50%) scale(1.08)';
        win.style.opacity = '0';
        setTimeout(() => { win.remove(); resolve(); }, 420);
      }, 1600);
    };
    yes.addEventListener('click', () => finish(false));
    feel.addEventListener('click', () => finish(true));
    const notNow = () => {
      audio.sfx('deny');
      const body = win.querySelector('.winbody');
      body.innerHTML = '<div>The server will wait.</div><div style="margin-top:6px">It is very patient. It has nothing but time.</div><div class="status">PLAYERS ONLINE: 1 (STILL YOU) · SERVER STATUS: DON\'T LEAVE ME HERE</div>';
    };
    no.addEventListener('click', notNow);
    win.querySelector('.x').addEventListener('click', notNow);
  });
}
