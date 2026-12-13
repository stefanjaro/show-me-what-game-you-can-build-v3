import * as THREE from 'three';
import { clamp, damp, rand, randInt, pick, TAU, easeInCubic, easeOutCubic, glowSprite, canvasTexture } from './util.js';
import { mat, makeBlobShadow, makeBarb, animateBarb, makeVoid, animateVoid, makeSign } from './models.js';
import { ParticleField, Shake, makeSky, makeStars, ComicPops } from './fx.js';

const ARENA_R = 11.2;
const m = (geo, material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, material);
  o.position.set(x, y, z);
  return o;
};

const PHASES = {
  1: { duration: 22, label: 'THE CUSTOMER · LONELINESS', events: [[1, 'slam'], [5.5, 'slam'], [8.5, 'tears'], [12.5, 'slam'], [16, 'tears'], [19.5, 'slam']] },
  2: { duration: 24, label: 'THE CUSTOMER · DENIAL', events: [[1, 'beam'], [4.5, 'heart'], [7.5, 'gravity'], [9, 'tears'], [13, 'beam'], [16.5, 'heart'], [19, 'slam'], [21.5, 'tears']] },
  3: { duration: 25, label: 'THE CUSTOMER · ACCEPTANCE', events: [[1, 'spiral'], [6.5, 'slam'], [8.5, 'tears'], [11.5, 'spiral'], [17.5, 'beam'], [20, 'slam'], [22.5, 'tears']] },
};

export class Act3 {
  constructor(G) {
    this.G = G;
    this.onComplete = G.onComplete;
    this.onFail = G.onFail;
    this.disposed = false;
  }

  start() {
    const { ui, audio } = this.G;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0d0620, 0.012);
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 300);
    this.time = 0;
    this.hearts = 3;
    this.invuln = 0;
    this.fighting = false;
    this.phase = 0;
    this.phaseT = 0;
    this.transitionT = 0;
    this.gravityTimer = 0;
    this.spiral = null;
    this.hazards = [];
    this.phaseEvents = [];
    this.phaseBarkIdx = 0;
    this.voidShrink = null;
    this.tossAnim = null;
    this.endingStarted = false;
    this.done = false;

    this.particles = new ParticleField(this.scene, 420);
    this.shake = new Shake();
    this.pops = new ComicPops(this.scene);
    this.playerVel = new THREE.Vector2();

    this.buildArena();
    this.G.director.setScene(this.scene, this.camera);
    this.resize(window.innerWidth, window.innerHeight);

    ui.showHUD(true);
    ui.showScore(false);
    ui.setCombo('');
    ui.setHearts(3);
    ui.hideBoss();
    ui.setObjective(null);
    audio.setMusic('void');
    ui.controlsHint('MOVE: WASD / ARROWS / DRAG  ·  DODGE THE AFFECTION', 6000);
    this.beginIntro();
  }

  wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

  async beginIntro() {
    if (!this.G.retry) {
      await this.G.ui.dialogue(this.G.story.act3Intro);
      if (this.disposed) return;
    }
    this.startFight();
  }

  buildArena() {
    const scene = this.scene;
    scene.add(makeSky('#06020e', '#2a1040', 260));
    const stars = makeStars(600, 180, ['#ffffff', '#ffd9ec', '#b9a0ff', '#7cf5d0']);
    scene.add(stars);
    this.stars = stars;

    scene.add(new THREE.HemisphereLight(0xffb8d9, 0x241038, 1.3));
    const dir = new THREE.DirectionalLight(0xffe6c9, 1.5);
    dir.position.set(5, 14, 8);
    scene.add(dir);

    const platformM = new THREE.MeshStandardMaterial({ color: 0x241435, roughness: 0.65, metalness: 0.2 });
    const platform = m(new THREE.CylinderGeometry(13, 13.8, 1.6, 56), platformM, 0, -0.8, 0);
    scene.add(platform);
    const rim = m(new THREE.TorusGeometry(13, 0.16, 8, 72), mat(0xff7bc6, { emissive: 0xff7bc6, emissiveIntensity: 1.5 }), 0, 0.03, 0);
    rim.rotation.x = Math.PI / 2;
    scene.add(rim);
    for (const r of [4.2, 8.2]) {
      const ring = m(new THREE.RingGeometry(r, r + 0.06, 64), new THREE.MeshBasicMaterial({ color: 0x7cf5d0, transparent: true, opacity: 0.16, side: THREE.DoubleSide }), 0, 0.02, 0);
      ring.rotation.x = -Math.PI / 2;
      scene.add(ring);
    }

    const bench = new THREE.Group();
    bench.add(m(new THREE.BoxGeometry(3, 0.2, 1), mat(0x8a5a3b), 0, 0.7, 0));
    bench.add(m(new THREE.BoxGeometry(3, 0.2, 0.3), mat(0x8a5a3b), 0, 1.2, -0.4));
    for (const dx of [-1.2, 1.2]) {
      bench.add(m(new THREE.BoxGeometry(0.2, 0.7, 0.8), mat(0x5c3b28), dx, 0.35, 0));
    }
    bench.position.set(7.5, 0, 7.5);
    bench.rotation.y = -Math.PI / 4;
    scene.add(bench);

    const mailbox = new THREE.Group();
    mailbox.add(m(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 6), mat(0x5c3b28), 0, 0.6, 0));
    const box = m(new THREE.BoxGeometry(1.1, 0.7, 0.8), mat(0x7cf5d0), 0, 1.5, 0);
    mailbox.add(box);
    const roof = m(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 10, 1, false, 0, Math.PI), mat(0x5be0b8), 0, 1.85, 0);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    mailbox.add(roof);
    const flag = m(new THREE.BoxGeometry(0.08, 0.5, 0.3), mat(0xff7bc6), 0.6, 1.8, 0);
    mailbox.add(flag);
    const mailSign = makeSign('VOID', { bg: '#12342c', color: '#7cf5d0', font: '700 60px sans-serif' });
    mailSign.position.set(0, 1.5, 0.42);
    mailSign.scale.setScalar(0.5);
    mailbox.add(mailSign);
    mailbox.position.set(-7.5, 0, 7.5);
    mailbox.rotation.y = Math.PI / 4;
    scene.add(mailbox);

    const rockM = mat(0x3a2457);
    this.rocks = [];
    for (let i = 0; i < 14; i++) {
      const rock = m(new THREE.IcosahedronGeometry(rand(0.4, 1.6), 0), rockM);
      const a = rand(0, TAU);
      const r = rand(16, 34);
      rock.position.set(Math.cos(a) * r, rand(-6, 14), Math.sin(a) * r);
      rock.userData.spin = rand(-0.3, 0.3);
      rock.userData.baseY = rock.position.y;
      rock.userData.phase = rand(0, TAU);
      scene.add(rock);
      this.rocks.push(rock);
    }

    const v = makeVoid();
    v.group.position.set(0, 6.4, -35);
    v.group.scale.setScalar(1.15);
    scene.add(v.group);
    this.void = v;

    const barb = makeBarb();
    barb.parts.pkg.visible = true;
    barb.group.position.set(0, 0, 4);
    barb.group.rotation.y = Math.PI;
    scene.add(barb.group);
    this.barb = barb;

    const shadow = makeBlobShadow(2.4, 0.45);
    scene.add(shadow);
    this.playerShadow = shadow;

    this.pinkLight = new THREE.PointLight(0xff7bc6, 60, 70, 1.6);
    this.pinkLight.position.set(0, 4, -20);
    scene.add(this.pinkLight);
  }

  startFight() {
    const { ui, audio } = this.G;
    this.fighting = true;
    audio.setMusic('boss');
    ui.setObjective('SURVIVE THE HUG');
    this.startPhase(1);
  }

  startPhase(n) {
    const { ui } = this.G;
    this.phase = n;
    this.phaseT = 0;
    this.phaseBarkIdx = 0;
    this.phaseEvents = PHASES[n].events.map(([t, kind]) => ({ t, kind, done: false }));
    ui.setBoss((n - 1) / 3, PHASES[n].label);
    ui.bark('GARY', n === 1 ? 'Round one: it loves you.' : n === 2 ? 'It is trying to remember how to be gentle.' : 'Last round. Be kind.', 3);
  }

  update(dt) {
    if (this.disposed) return;
    this.time += dt;
    this.shake.update(dt);
    this.particles.update(dt);
    this.pops.update(dt);
    this.updateAmbient(dt);

    if (this.G.ui.blocking || this.paused) {
      this.updateCamera(dt);
      return;
    }

    if (this.invuln > 0) this.invuln -= dt;
    if (this.fighting) this.updateFight(dt);
    this.updateHazards(dt);
    this.updatePlayerVisual();
    this.updateCamera(dt);
  }

  updateAmbient(dt) {
    animateVoid(this.void, this.time, this.fighting ? 1.4 : 0.5);
    const iris = this.void.parts.iris;
    iris.position.x = clamp(this.barb.group.position.x * 0.045, -0.5, 0.5);
    this.pinkLight.intensity = 50 + Math.sin(this.time * 2) * 10 + (this.fighting ? 20 : 0);
    for (const rock of this.rocks) {
      rock.rotation.y += rock.userData.spin * dt;
      rock.position.y = rock.userData.baseY + Math.sin(this.time * 0.7 + rock.userData.phase) * 0.4;
    }
    if (this.stars) this.stars.rotation.y += dt * 0.004;
    if (this.voidShrink) {
      const s = this.voidShrink;
      s.t += dt;
      const k = clamp(s.t / 2.6, 0, 1);
      const e = easeOutCubic(k);
      this.void.group.scale.setScalar(1.15 + (0.3 - 1.15) * e);
      this.void.group.position.y = 6.4 + (1.8 - 6.4) * e;
      this.void.group.position.z = -35 + (-11 - -35) * e;
    }
    if (this.tossAnim) {
      const a = this.tossAnim;
      a.t += dt;
      const k = clamp(a.t / 0.9, 0, 1);
      const p = a.mesh.position;
      p.lerpVectors(a.from, a.to, k);
      p.y += Math.sin(k * Math.PI) * 6;
      a.mesh.rotation.x += dt * 8;
      a.mesh.rotation.y += dt * 5;
      if (k >= 1 && !a.done) {
        a.done = true;
        this.particles.burst(a.to, { count: 26, color: 0xffe27a, speed: 4, spread: 0.5, life: 0.8 });
        this.G.audio.play('sparkle');
      }
    }
    if (this.candleFlame && this.candleLit) {
      this.candleFlame.scale.y = 1 + Math.sin(this.time * 18) * 0.2;
      this.candleFlame.scale.x = 1 + Math.sin(this.time * 13) * 0.1;
    }
    if (this.newStar) {
      const s = this.newStar;
      s.userData.t += dt;
      const k = clamp(s.userData.t / 2.5, 0, 1);
      s.scale.setScalar(0.2 + easeOutCubic(k) * 6);
      s.children[0].material.opacity = 0.9 * (1 - k * 0.4);
    }
  }

  updateFight(dt) {
    const { input, ui, audio } = this.G;
    this.phaseT += dt;
    if (this.transitionT > 0) {
      this.transitionT -= dt;
    } else {
      for (const ev of this.phaseEvents) {
        if (!ev.done && this.phaseT >= ev.t) {
          ev.done = true;
          this.firePattern(ev.kind);
        }
      }
    }

    const barks = this.G.story.bossBarks['p' + this.phase];
    if (barks && this.phaseBarkIdx < barks.length && this.phaseT >= barks[this.phaseBarkIdx][0]) {
      ui.bark(barks[this.phaseBarkIdx][1], barks[this.phaseBarkIdx][2], 3.4);
      this.phaseBarkIdx++;
    }

    if (this.spiral) {
      const s = this.spiral;
      s.t += dt;
      s.timer -= dt;
      s.theta += dt * 2.6;
      if (s.timer <= 0) {
        s.timer = 0.16;
        for (const off of [0, Math.PI]) {
          this.spawnBullet(s.theta + off);
        }
      }
      if (s.t > s.duration) this.spiral = null;
    }

    if (this.gravityTimer > 0) {
      this.gravityTimer -= dt;
      const p = this.barb.group.position;
      const d = Math.hypot(p.x, p.z) || 1;
      this.playerVel.x += (-p.x / d) * 7.5 * dt;
      this.playerVel.y += (-p.z / d) * 7.5 * dt;
      if (Math.random() < dt * 30) {
        const a = rand(0, TAU);
        const r = rand(3, 11);
        this.particles.burst(new THREE.Vector3(Math.cos(a) * r, rand(0.3, 2), Math.sin(a) * r), { count: 1, color: 0xff7bc6, speed: 3, spread: 0.2, life: 0.9 });
      }
    }

    const speed = 8.4;
    const mx = input.moveX;
    const mz = input.moveY;
    const len = Math.hypot(mx, mz);
    const nx = len > 1 ? mx / len : mx;
    const nz = len > 1 ? mz / len : mz;
    this.playerVel.x = damp(this.playerVel.x, nx * speed, 12, dt);
    this.playerVel.y = damp(this.playerVel.y, nz * speed, 12, dt);
    const p = this.barb.group.position;
    p.x += this.playerVel.x * dt;
    p.z += this.playerVel.y * dt;
    const dist = Math.hypot(p.x, p.z);
    if (dist > ARENA_R) {
      p.x *= ARENA_R / dist;
      p.z *= ARENA_R / dist;
    }

    if (Math.hypot(nx, nz) > 0.2) {
      this.facing = Math.atan2(this.playerVel.x, this.playerVel.y);
    }
    this.barb.group.rotation.y = this.facing ?? Math.PI;

    ui.setBoss(((this.phase - 1) + clamp(this.phaseT / PHASES[this.phase].duration, 0, 1)) / 3, PHASES[this.phase].label);

    if (this.phaseT >= PHASES[this.phase].duration) {
      this.nextPhase();
    }
  }

  nextPhase() {
    const { ui, audio } = this.G;
    this.clearHazards();
    this.spiral = null;
    this.gravityTimer = 0;
    this.hearts = Math.min(3, this.hearts + 1);
    ui.setHearts(this.hearts);
    audio.play('heart');
    if (this.phase >= 3) {
      this.fighting = false;
      ui.hideBoss();
      ui.setObjective(null);
      this.beginDelivery();
      return;
    }
    ui.toast("A MEMORY. IT'S WARM.", '#ff7bc6');
    this.startPhase(this.phase + 1);
    this.transitionT = 1;
  }

  firePattern(kind) {
    switch (kind) {
      case 'slam': this.spawnSlam(); break;
      case 'tears': this.spawnTears(randInt(7, 10)); break;
      case 'beam': this.spawnBeam(); break;
      case 'heart': this.spawnHeart(); break;
      case 'gravity': this.gravityTimer = 3.2; this.G.audio.play('hug'); this.G.ui.bark('THE VOID', 'LET ME HOLD YOU.', 2.6); break;
      case 'spiral': this.spiral = { t: 0, timer: 0, theta: rand(0, TAU), duration: 5 }; this.G.audio.play('telegraph'); break;
      default: break;
    }
  }

  makeTelegraph(radius, color = 0xff5f7a) {
    const g = new THREE.Group();
    const ring = m(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), 0, 0.06, 0);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(radius);
    g.add(ring);
    const fill = m(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), 0, 0.05, 0);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.setScalar(radius);
    g.add(fill);
    return { group: g, ring, fill };
  }

  makeHand() {
    const g = new THREE.Group();
    const handM = mat(0x34204f, { rough: 1 });
    const palm = m(new THREE.SphereGeometry(2.3, 12, 10), handM, 0, 1.1, 0);
    palm.scale.set(1, 0.5, 0.9);
    g.add(palm);
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.6;
      const f = m(new THREE.CapsuleGeometry(0.42, 0.9, 4, 6), handM, Math.cos(a) * 1.9, 1.15, Math.sin(a) * 1.6 + 0.5);
      f.rotation.x = 0.9;
      g.add(f);
    }
    const wrist = m(new THREE.CylinderGeometry(1.1, 1.4, 18, 8), handM, 0, 10, 0);
    g.add(wrist);
    const glow = glowSprite('#ff7bc6', 6, 0.35);
    glow.position.y = 1.2;
    g.add(glow);
    return g;
  }

  spawnSlam() {
    const p = this.barb.group.position;
    let x = clamp(p.x + this.playerVel.x * 0.4, -ARENA_R + 2, ARENA_R - 2);
    let z = clamp(p.z + this.playerVel.y * 0.4, -ARENA_R + 2, ARENA_R - 2);
    const d = Math.hypot(x, z);
    if (d > ARENA_R - 2.2) { x *= (ARENA_R - 2.2) / d; z *= (ARENA_R - 2.2) / d; }
    const tel = this.makeTelegraph(2.65);
    tel.group.position.set(x, 0, z);
    this.scene.add(tel.group);
    const hand = this.makeHand();
    hand.position.set(x, 20, z);
    hand.visible = false;
    this.scene.add(hand);
    this.hazards.push({ kind: 'slam', x, z, t: 0, telegraph: 0.95, struck: false, tel, hand });
    this.G.audio.play('telegraph');
  }

  spawnTears(n) {
    const p = this.barb.group.position;
    for (let i = 0; i < n; i++) {
      let x;
      let z;
      if (i < n * 0.55) {
        const a = rand(0, TAU);
        const r = rand(1.6, 4.6);
        x = p.x + Math.cos(a) * r;
        z = p.z + Math.sin(a) * r;
      } else {
        const a = rand(0, TAU);
        const r = rand(0, ARENA_R - 1);
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
      const d = Math.hypot(x, z);
      if (d > ARENA_R - 0.8) { x *= (ARENA_R - 0.8) / d; z *= (ARENA_R - 0.8) / d; }
      const tel = this.makeTelegraph(1.05, 0x8fd0ff);
      tel.group.position.set(x, 0, z);
      this.scene.add(tel.group);
      const drop = m(new THREE.SphereGeometry(0.55, 8, 6), mat(0x8fd0ff, { emissive: 0x4fa8ff, emissiveIntensity: 0.8 }), x, 14, z);
      drop.scale.y = 1.5;
      drop.visible = false;
      this.scene.add(drop);
      this.hazards.push({ kind: 'tear', x, z, t: -i * 0.06, telegraph: 0.9, struck: false, impacted: false, tel, drop, fallT: 0 });
    }
  }

  spawnBeam() {
    const p = this.barb.group.position;
    const angle = Math.atan2(p.x, p.z);
    const geo = new THREE.BoxGeometry(1, 0.06, 30);
    const mm = new THREE.MeshBasicMaterial({ color: 0xff5f7a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const beam = m(geo, mm, 0, 0.1, 0);
    beam.rotation.y = angle;
    this.scene.add(beam);
    this.hazards.push({ kind: 'beam', angle, t: 0, telegraph: 1.05, fired: false, beam, mm });
    this.G.audio.play('telegraph');
  }

  distToLine(x, z, angle) {
    return Math.abs(Math.cos(angle) * x - Math.sin(angle) * z);
  }

  spawnHeart() {
    const a = rand(0, TAU);
    const x = Math.cos(a) * (ARENA_R + 1.5);
    const z = Math.sin(a) * (ARENA_R + 1.5);
    const g = new THREE.Group();
    const hm = mat(0xff5fa8, { emissive: 0xff2f8a, emissiveIntensity: 0.9 });
    const s1 = m(new THREE.SphereGeometry(0.36, 8, 6), hm, -0.17, 0.18, 0);
    const s2 = m(new THREE.SphereGeometry(0.36, 8, 6), hm, 0.17, 0.18, 0);
    const cone = m(new THREE.ConeGeometry(0.5, 0.7, 8), hm, 0, -0.22, 0);
    cone.rotation.x = Math.PI;
    g.add(s1, s2, cone);
    const glow = glowSprite('#ff7bc6', 2.2, 0.8);
    g.add(glow);
    g.position.set(x, 1.2, z);
    this.scene.add(g);
    this.hazards.push({ kind: 'heart', pos: new THREE.Vector2(x, z), t: 0, life: 8, group: g });
    this.G.audio.play('telegraph');
  }

  spawnBullet(angle) {
    const g = m(new THREE.SphereGeometry(0.3, 6, 5), mat(0xff7bc6, { emissive: 0xff4fae, emissiveIntensity: 1 }), Math.cos(angle) * 1.6, 0.85, Math.sin(angle) * 1.6);
    this.scene.add(g);
    this.hazards.push({ kind: 'bullet', pos: new THREE.Vector2(Math.cos(angle) * 1.6, Math.sin(angle) * 1.6), dir: new THREE.Vector2(Math.cos(angle), Math.sin(angle)), speed: 5.4, mesh: g });
  }

  updateHazards(dt) {
    const p = this.barb.group.position;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h) continue;
      let dead = false;
      switch (h.kind) {
        case 'slam': {
          h.t += dt;
          if (h.t < h.telegraph) {
            const k = h.t / h.telegraph;
            h.tel.ring.scale.setScalar(2.65 * (0.6 + k * 0.4));
            h.tel.ring.material.opacity = 0.4 + k * 0.5;
            h.tel.fill.material.opacity = 0.08 + k * 0.12;
          } else {
            const ht = h.t - h.telegraph;
            if (!h.struck) {
              h.struck = true;
              h.hand.visible = true;
              this.G.audio.play('slam');
              this.shake.add(0.75);
              this.pops.pop('HUG!', new THREE.Vector3(h.x, 3, h.z), { color: '#ff7bc6', scale: 1 });
              this.particles.burst(new THREE.Vector3(h.x, 0.5, h.z), { count: 30, color: 0xff7bc6, speed: 7, spread: 0.6, life: 0.7, gravity: 4 });
              if (Math.hypot(p.x - h.x, p.z - h.z) < 2.7) this.damagePlayer();
              this.scene.remove(h.tel.group);
            }
            if (ht < 0.16) h.hand.position.y = 20 * (1 - easeInCubic(ht / 0.16)) + 0.2;
            else if (ht < 0.55) h.hand.position.y = 0.2;
            else if (ht < 0.95) h.hand.position.y = 0.2 + ((ht - 0.55) / 0.4) * 20;
            else { this.scene.remove(h.hand); dead = true; }
          }
          break;
        }
        case 'tear': {
          h.t += dt;
          if (h.t < 0) break;
          if (h.t < h.telegraph) {
            const k = h.t / h.telegraph;
            h.tel.ring.material.opacity = 0.5 + k * 0.5;
            h.tel.fill.material.opacity = 0.08 + k * 0.15;
          } else if (!h.struck) {
            h.struck = true;
            h.drop.visible = true;
            this.scene.remove(h.tel.group);
          }
          if (h.struck) {
            h.fallT += dt;
            if (h.fallT < 0.16) {
              h.drop.position.y = 14 * (1 - easeInCubic(h.fallT / 0.16)) + 0.4;
            } else if (!h.impacted) {
              h.impacted = true;
              h.drop.visible = false;
              this.particles.burst(new THREE.Vector3(h.x, 0.3, h.z), { count: 10, color: 0x8fd0ff, speed: 3.5, spread: 0.3, life: 0.4 });
              this.G.audio.play('tick');
              if (Math.hypot(p.x - h.x, p.z - h.z) < 1.05) this.damagePlayer();
            } else if (h.fallT > 0.45) {
              this.scene.remove(h.drop);
              dead = true;
            }
          }
          break;
        }
        case 'beam': {
          h.t += dt;
          if (h.t < h.telegraph) {
            h.mm.opacity = 0.3 + Math.sin(h.t * 30) * 0.2;
            h.beam.scale.x = 0.22;
          } else if (!h.fired) {
            h.fired = true;
            h.mm.color.set(0xff7bc6);
            h.mm.opacity = 0.95;
            h.beam.scale.x = 1.35;
            this.G.audio.play('hug');
            this.shake.add(0.4);
            this.particles.burst(new THREE.Vector3(0, 0.5, 0), { count: 30, color: 0xff7bc6, speed: 10, spread: 2, life: 0.6 });
          }
          if (h.fired) {
            if (h.t < h.telegraph + 0.55) {
              if (this.distToLine(p.x, p.z, h.angle) < 0.95) this.damagePlayer();
            } else {
              h.mm.opacity -= dt * 2;
              if (h.mm.opacity <= 0) { this.scene.remove(h.beam); dead = true; }
            }
          }
          break;
        }
        case 'heart': {
          h.t += dt;
          const dir = new THREE.Vector2(p.x - h.pos.x, p.z - h.pos.y);
          const d = dir.length() || 1;
          dir.divideScalar(d);
          const sp = 3.1 + h.t * 0.12;
          h.pos.x += dir.x * sp * dt;
          h.pos.y += dir.y * sp * dt;
          h.group.position.set(h.pos.x, 1.2 + Math.sin(h.t * 5) * 0.15, h.pos.y);
          h.group.rotation.y += dt * 2;
          if (d < 1.05) {
            this.damagePlayer();
            this.particles.burst(h.group.position.clone(), { count: 20, color: 0xff5fa8, speed: 5, spread: 0.4, life: 0.6 });
            this.scene.remove(h.group);
            dead = true;
          } else if (h.t > h.life) {
            this.particles.burst(h.group.position.clone(), { count: 8, color: 0xff5fa8, speed: 2, spread: 0.3, life: 0.5 });
            this.scene.remove(h.group);
            dead = true;
          }
          break;
        }
        case 'bullet': {
          h.pos.x += h.dir.x * h.speed * dt;
          h.pos.y += h.dir.y * h.speed * dt;
          h.mesh.position.set(h.pos.x, 0.85, h.pos.y);
          if (h.pos.length() > 15) { this.scene.remove(h.mesh); dead = true; }
          else if (Math.hypot(p.x - h.pos.x, p.z - h.pos.y) < 0.62) {
            this.damagePlayer();
            this.particles.burst(h.mesh.position.clone(), { count: 8, color: 0xff7bc6, speed: 3, spread: 0.2, life: 0.4 });
            this.scene.remove(h.mesh);
            dead = true;
          }
          break;
        }
        default: break;
      }
      if (dead) this.hazards.splice(i, 1);
    }
  }

  damagePlayer() {
    if (this.invuln > 0 || !this.fighting) return;
    const { ui, audio } = this.G;
    this.hearts--;
    this.invuln = 1.7;
    this.shake.add(0.9);
    ui.flash('red', 280);
    ui.setHearts(this.hearts);
    audio.play('hit');
    this.G.stats.hits++;
    this.particles.burst(this.barb.group.position.clone().setY(1.2), { count: 26, color: 0xff5f7a, speed: 6, spread: 0.5, life: 0.7, gravity: 3 });
    this.pops.pop(pick(['HUGGED!', 'TOO WARM!', 'SQUISH!']), this.barb.group.position.clone().setY(2.4), { color: '#ff5f7a', scale: 0.9 });
    if (this.hearts <= 0) this.fail();
  }

  fail() {
    this.fighting = false;
    this.clearHazards();
    this.G.audio.play('sad');
    this.G.ui.hideBoss();
    this.G.ui.bark('THE VOID', 'OH NO. OH NO, I BROKE YOU. I ALWAYS DO THIS.', 3.4);
    setTimeout(() => {
      if (!this.disposed) this.onFail();
    }, 1700);
  }

  clearHazards() {
    for (const h of this.hazards) {
      if (h.tel) this.scene.remove(h.tel.group);
      if (h.hand) this.scene.remove(h.hand);
      if (h.drop) this.scene.remove(h.drop);
      if (h.beam) this.scene.remove(h.beam);
      if (h.group) this.scene.remove(h.group);
      if (h.mesh) this.scene.remove(h.mesh);
    }
    this.hazards.length = 0;
    this.spiral = null;
    this.gravityTimer = 0;
  }

  updatePlayerVisual() {
    const p = this.barb.group.position;
    this.playerShadow.position.set(p.x, 0.02, p.z);
    const moving = this.playerVel.length() > 0.4;
    animateBarb(this.barb, this.time, moving ? 1 : 0.25);
    if (this.invuln > 0) this.barb.group.visible = Math.floor(this.time * 14) % 2 === 0;
    else this.barb.group.visible = true;
  }

  updateCamera(dt) {
    const cam = this.camera;
    const p = this.barb.group.position;
    const portrait = this.h > this.w;
    const cx = p.x * 0.28;
    cam.position.x = damp(cam.position.x, cx, 4, dt);
    cam.position.y = damp(cam.position.y, portrait ? 15.5 : 12, 3, dt);
    cam.position.z = damp(cam.position.z, (portrait ? 19 : 16) + p.z * 0.15, 3, dt);
    cam.lookAt(p.x * 0.3, portrait ? 4.2 : 3.2, -4);
    this.shake.applyObject(cam);
  }

  async beginDelivery() {
    const { ui, audio, story } = this.G;
    this.voidShrink = { t: 0 };
    this.barb.group.rotation.y = Math.PI;
    audio.setMusic('ending');
    await this.wait(1200);
    if (this.disposed) return;
    await ui.dialogue(story.delivery);
    if (this.disposed) return;
    const idx = await ui.choice(story.deliveryChoice.prompt, story.deliveryChoice.options);
    if (this.disposed) return;
    await ui.dialogue(story.deliveryChoice.reactions[idx]);
    if (this.disposed) return;

    let tossed = false;
    while (!tossed) {
      const acc = await ui.timingGame({ title: story.tossPrompt, hint: 'Tap or press SPACE when the ring meets the target.' });
      if (this.disposed) return;
      if (acc >= 0.55) {
        tossed = true;
      } else {
        await ui.dialogue(story.tossMiss);
        if (this.disposed) return;
      }
    }

    this.barb.parts.pkg.visible = false;
    const pkg = new THREE.Group();
    pkg.add(m(new THREE.BoxGeometry(0.6, 0.45, 0.55), mat(0xc79a63), 0, 0, 0));
    pkg.add(m(new THREE.BoxGeometry(0.62, 0.08, 0.16), mat(0xffe27a), 0, 0.18, 0));
    pkg.position.copy(this.barb.group.position).setY(1.4);
    this.scene.add(pkg);
    this.tossAnim = { t: 0, mesh: pkg, from: pkg.position.clone(), to: new THREE.Vector3(-0.5, 1.2, -9), done: false };
    audio.play('whoosh');
    await this.wait(1100);
    if (this.disposed) return;
    this.tossAnim = null;
    this.scene.remove(pkg);

    this.makeCake();
    await ui.dialogue(story.ending);
    if (this.disposed) return;
    await ui.mashGame({ title: 'MAKE A WISH', label: 'BLOW', target: 9, hint: 'Tap BLOW (or press SPACE) until the candle gives up.' });
    if (this.disposed) return;
    this.blowCandle();
    await this.wait(900);
    if (this.disposed) return;
    await ui.dialogue(story.afterWish);
    if (this.disposed) return;
    this.rebirth();
    await this.wait(1600);
    if (this.disposed) return;
    await ui.dialogue(story.outro);
    if (this.disposed) return;
    if (!this.done) {
      this.done = true;
      this.onComplete();
    }
  }

  makeCake() {
    const g = new THREE.Group();
    const plate = m(new THREE.CylinderGeometry(3.4, 3.6, 0.18, 20), mat(0xfff1dd), 0, 0.09, 0);
    g.add(plate);
    const layer1 = m(new THREE.CylinderGeometry(2.6, 2.7, 1.1, 20), mat(0xffb8c9), 0, 0.73, 0);
    g.add(layer1);
    const frost1 = m(new THREE.TorusGeometry(2.6, 0.18, 8, 24), mat(0xfff1dd), 0, 1.28, 0);
    frost1.rotation.x = Math.PI / 2;
    g.add(frost1);
    const layer2 = m(new THREE.CylinderGeometry(1.7, 1.8, 0.9, 18), mat(0xffe27a), 0, 1.72, 0);
    g.add(layer2);
    const frost2 = m(new THREE.TorusGeometry(1.7, 0.15, 8, 20), mat(0xff7bc6), 0, 2.16, 0);
    frost2.rotation.x = Math.PI / 2;
    g.add(frost2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const cherry = m(new THREE.SphereGeometry(0.18, 8, 6), mat(0xff5f7a), Math.cos(a) * 2.1, 1.4, Math.sin(a) * 2.1);
      g.add(cherry);
    }
    const candle = m(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 8), mat(0x8fd0ff), 0, 2.7, 0);
    g.add(candle);
    const flame = m(new THREE.ConeGeometry(0.22, 0.55, 8), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.95 }), 0, 3.45, 0);
    g.add(flame);
    const flameGlow = glowSprite('#ffb066', 1.8, 0.9);
    flameGlow.position.y = 3.45;
    g.add(flameGlow);
    this.candleFlame = flame;
    this.candleGlow = flameGlow;
    this.candleLit = true;
    g.position.set(0, 0, -2.5);
    g.scale.setScalar(1.2);
    this.scene.add(g);
    this.cake = g;

    const hat = new THREE.Group();
    const cone = m(new THREE.ConeGeometry(0.9, 2, 12), mat(0xff7bc6), 0, 1, 0);
    hat.add(cone);
    const pompom = m(new THREE.SphereGeometry(0.3, 8, 6), mat(0xffe27a), 0, 2.1, 0);
    hat.add(pompom);
    hat.position.set(0, 4.4, -11);
    hat.scale.setScalar(0.9);
    this.scene.add(hat);
    this.partyHat = hat;
  }

  blowCandle() {
    this.candleLit = false;
    this.candleFlame.visible = false;
    this.candleGlow.visible = false;
    this.G.audio.play('blow');
    this.particles.burst(new THREE.Vector3(0, 4.2, -2.5), { count: 24, color: 0xcccccc, speed: 2.5, spread: 0.2, life: 1.4, gravity: -1 });
  }

  rebirth() {
    const { ui, audio } = this.G;
    audio.play('delivery');
    ui.flash('#ffffff', 900);
    const star = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0.95 }));
    star.add(core);
    const glow = glowSprite('#ffe9a8', 12, 0.9);
    star.add(glow);
    star.position.set(rand(-30, 30), rand(16, 26), -60);
    star.userData.t = 0;
    this.scene.add(star);
    this.newStar = star;
    this.scene.fog.color.set(0x1a0f30);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.disposed = true;
    const { ui } = this.G;
    ui.clearBarks();
    ui.setObjective(null);
    ui.hideBoss();
    this.clearHazards();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((mm) => { if (!(mm.userData && mm.userData.cached)) mm.dispose(); });
      }
    });
  }
}
