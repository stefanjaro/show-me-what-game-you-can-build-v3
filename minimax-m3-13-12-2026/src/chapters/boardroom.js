/* ============================================================
   CHAPTER 5 — THE BOARDROOM
   A turn-based card duel against regional management.
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildPillar, neonOutline } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { makePerson } from '../core/character.js';
import { box, cyl, sphere, neon, mat, PAL, rand, randInt, pick, textSprite, glowSprite, clamp, damp, tickGrid, TAU } from '../core/util.js';
import { CH5 } from '../story.js';
import { MOODS } from '../core/audio.js';

const CARDS = [
  { n: 'Requisition a Titanium Travel Mug', t: 'POLICY', c: 1, d: 7, b: 3, x: 'Deal 7 damage. Gain 3 Block.' },
  { n: 'Schedule a Town Hall (Nobody Attends)', t: 'DIRECTIVE', c: 2, d: 12, self: 1, x: 'Deal 12 damage. Lose 1 Morale.' },
  { n: 'Invoke the Dad Factor', t: 'PROCEDURE', c: 2, d: 9, b: 4, x: 'Deal 9 damage. Gain 4 Block.' },
  { n: 'CC the Recipient', t: 'POLICY', c: 1, d: 4, draw: 2, x: 'Deal 4 damage. Draw 2 cards.' },
  { n: 'Freedom of Information Request', t: 'POLICY', c: 1, draw: 3, en: 1, x: 'Draw 3 cards. Gain 1 Energy.' },
  { n: 'Whistleblow to Anonymous Intern', t: 'PANIC', c: 1, d: 15, miss: 0.4, x: 'Deal 15 damage. 40% chance it bounces.' },
  { n: "Let's Take This Offline", t: 'REMEDY', c: 1, b: 8, x: 'Gain 8 Block.' },
  { n: "I'm Following Up", t: 'POLICY', c: 1, d: 6, draw: 1, x: 'Deal 6 damage. Draw 1 card.' },
  { n: 'Per My Last Email (x47)', t: 'DIRECTIVE', c: 2, d: 15, exhaust: true, x: 'Deal 15 damage. Card is spent forever.' },
  { n: 'URGENT: (Not Urgent)', t: 'POLICY', c: 0, d: 3, en: 2, x: 'Deal 3 damage. Gain 2 Energy.' },
  { n: 'This Is Not a Drill', t: 'PANIC', c: 3, d: 22, x: 'Deal 22 damage.' },
  { n: 'We Missed You', t: 'REMEDY', c: 1, heal: 6, x: 'Restore 6 Morale.' },
  { n: 'Moving On', t: 'PROCEDURE', c: 0, draw: 2, en: 1, x: 'Draw 2 cards. Gain 1 Energy.' },
  { n: 'Escalate to God', t: 'PANIC', c: 2, d: 19, self: 2, x: 'Deal 19 damage. Lose 2 Morale.' },
  { n: 'Mute the Microphone', t: 'DIRECTIVE', c: 1, d: 6, stun: true, x: 'Deal 6 damage. Cancels her next action.' },
  { n: 'Office Space', t: 'DIRECTIVE', c: 2, d: 10, x: 'Deal 10 damage. If she is below half, gain 2 Energy.' },
  { n: 'Carbon Copy: HR', t: 'POLICY', c: 1, d: 5, b: 5, x: 'Deal 5 damage. Gain 5 Block.' },
  { n: 'Annual Review', t: 'PROCEDURE', c: 2, d: 8, draw: 2, x: 'Deal 8 damage. Draw 2 cards.' },
  { n: 'Forwarded Without Comment', t: 'POLICY', c: 1, d: 8, enNext: 2, x: 'Deal 8 damage. Gain 2 Energy next turn.' },
  { n: 'Do Not Forward', t: 'REMEDY', c: 0, b: 5, draw: 1, x: 'Gain 5 Block. Draw 1 card.' },
  { n: 'Performance Improvement Plan', t: 'DIRECTIVE', c: 1, d: 7, weaken: true, x: 'Deal 7 damage. Her next action hits for less.' },
  { n: 'The Coffee Is Poison', t: 'PANIC', c: 1, d: 9, x: 'Deal 9 damage. Double it if she is Unbothered.' },
  { n: 'Ask About the Weather', t: 'PROCEDURE', c: 0, d: 3, draw: 1, x: 'Deal 3 damage. Draw 1 card.' },
  { n: 'Remote Work', t: 'DIRECTIVE', c: 1, d: 3, b: 10, x: 'Deal 3 damage. Gain 10 Block.' },
];

const INTENTS = [
  { n: 'Conduct a Disciplinary Meeting', d: 6 },
  { n: 'Schedule a 45-Minute Meeting', d: 9 },
  { n: "Deploy 'Per My Last Email'", d: 8 },
  { n: 'Circulate a Survey', d: 3 },
  { n: 'Block Your Calendar, Then Ignore It', d: 10 },
  { n: 'Bring in HR', d: 7 },
  { n: 'Passive-Aggressive Email', d: 5 },
  { n: 'The Raptapezoid', d: 12 },
  { n: "Request Your Manager's Manager", d: 5, selfBlock: 6 },
  { n: 'Circulate a Memo (Actually A Threat)', d: 10 },
];

export class BoardroomChapter extends Chapter {
  constructor(game) {
    super(game);
    this.mood = 'tense2';
    this.hand = [];
    this.deck = [];
    this.discard = [];
    this.energy = 3;
    this.block = 0;
    this.enemyHp = 40;
    this.enemyMax = 40;
    this.enemyBlock = 0;
    this.enemyWeak = 0;
    this.playerHp = 18;
    this.playerMax = 18;
    this.turn = 1;
    this.phase = 'intro';
    this.intent = null;
    this.enemyStunned = false;
    this.nextEnergy = 0;
    this.logT = 0;
    this.mood2 = false;
  }

  async enter() {
    const g = this.root;
    const diff = this.game.difficulty === 'hard' ? 1 : 0.92;
    this.diff = diff;

    const plat = buildPlatform(g, { w: 26, d: 22, cell: 2, base: 0x120c1c, line: 0x5c3618, glow: PAL.amber });
    this.gridMat = plat.gridMat;

    // boardroom walls + window
    buildWall(g, { w: 26, h: 9, d: 1, x: 0, z: -11, color: 0x130c1e, accent: PAL.amber });
    const win = box(16, 6, 0.3, 0x1a2c55, { material: mat(0x1a2c55, { emissive: 0x2a4a8a, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.4 }), pos: [0, 4.6, -10.6] });
    g.add(win);
    const city = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const h = rand(1, 5.5);
      const b = box(rand(0.5, 1.4), h, 0.4, 0x0a1430, { pos: [rand(-8, 8), h / 2 - 0.4, -0.2] });
      city.add(b);
      for (let l = 0; l < 4; l++) {
        const lx = b.position.x + rand(-0.4, 0.4);
        const ly = rand(0.4, h - 0.4);
        const lit = box(0.12, 0.18, 0.05, rand() > 0.4 ? PAL.amber : PAL.cyan, { material: neon(rand() > 0.4 ? PAL.amber : PAL.cyan, { transparent: true, opacity: 0.9 }), pos: [lx, ly, 0.22] });
        city.add(lit);
      }
    }
    city.position.set(0, 0, -10.2);
    g.add(city);

    // table
    const table = box(9, 0.35, 4.4, 0x2b2038, { pos: [0, 1.35, 0] });
    g.add(table);
    g.add(neonOutline(9.1, 4.5, 1.53, PAL.amber, 0.09, 0.5));
    for (const sx of [-3.6, 3.6]) {
      const leg = box(0.4, 1.35, 3.4, 0x171021, { pos: [sx, 0.67, 0] });
      g.add(leg);
    }

    // chairs
    for (let i = 0; i < 3; i++) {
      const x = -3 + i * 3;
      const ch = box(1.5, 0.25, 1.5, 0x1d1630, { pos: [x, 0.7, 5.6] });
      g.add(ch);
      const back = box(1.5, 1.5, 0.25, 0x241a38, { pos: [x, 1.4, 6.3] });
      g.add(back);
      const c2 = box(1.5, 0.25, 1.5, 0x1d1630, { pos: [x, 0.7, -5.6] });
      g.add(c2);
      const back2 = box(1.5, 1.5, 0.25, 0x241a38, { pos: [x, 1.4, -6.3] });
      g.add(back2);
    }

    // Kevin (player, seen from behind) + Candace
    this.player = new Player(this.game, { speed: 0, scale: 1.2 });
    this.player.place(-3.1, 2.4);
    this.player.rig.group.rotation.y = Math.PI - 0.5;
    g.add(this.player.root);
    this.player.rig.group.visible = true;

    this.candace = makePerson({ shirt: 0x4a3470, pants: 0x241b3a, skin: 0xe0b492, accent: PAL.amber, tie: true, hair: 0x2b1f3a, bulk: 1.05, height: 1.05 });
    this.candace.group.scale.setScalar(1.55);
    this.candace.group.position.set(0, 0.2, -3.6);
    this.candace.group.rotation.y = 0;
    g.add(this.candace.group);
    // coffee cup (never empty)
    const cup = cyl(0.13, 0.1, 0.22, PAL.white, 10, { pos: [0.62, 2.28, -3.2] });
    g.add(cup);
    this.candaceCup = cup;
    const steam = glowSprite(PAL.white, 1.1, 0.25);
    steam.position.set(0.62, 2.66, -3.2);
    g.add(steam);
    this.steam = steam;

    // deck pile on the table
    const pile = box(1.1, 1.4, 0.12, 0x1b2340, { pos: [-3.4, 1.62, 0] });
    g.add(pile);
    const pileGlow = box(1.14, 0.08, 0.14, PAL.cyan, { material: neon(PAL.cyan), pos: [-3.4, 2.3, 0], cast: false });
    g.add(pileGlow);
    const pileSign = textSprite('POLICY', { color: '#26e6ff', size: 30, scale: 0.008 });
    pileSign.position.set(-3.4, 2.75, 0.2);
    g.add(pileSign);

    // a warm lamp over the table
    const lamp = new THREE.PointLight(PAL.amber, 2.4, 15, 2);
    lamp.position.set(0, 4.4, -0.6);
    g.add(lamp);
    const cord = box(0.05, 3.2, 0.05, 0x1a2138, { pos: [0, 6.2, -0.6], cast: false });
    g.add(cord);
    const shade = cyl(0.15, 0.85, 0.7, 0x2a3352, 12, { pos: [0, 4.55, -0.6], cast: false });
    g.add(shade);
    const bulb = sphere(0.2, PAL.gold, { material: neon(PAL.gold), pos: [0, 4.25, -0.6], cast: false });
    g.add(bulb);
    const halo = glowSprite(PAL.gold, 2.4, 0.4);
    halo.position.set(0, 4.25, -0.6);
    g.add(halo);

    // a potted plant + filing cabinet for flavour
    const cab = box(1.4, 2.2, 0.9, 0x232c4c, { pos: [-10, 1.1, -7] });
    g.add(cab);
    for (let i = 0; i < 3; i++) {
      const h = box(1.3, 0.05, 0.95, 0x3a4878, { pos: [-10, 0.4 + i * 0.7, -6.98] });
      g.add(h);
      const hn = box(0.25, 0.06, 0.06, PAL.amber, { material: neon(PAL.amber), pos: [-10, 0.4 + i * 0.7, -6.93], cast: false });
      g.add(hn);
    }

    this.game.camTarget.set(0, 0, -2.2);
    this.game.camLook.set(0, 1.6, -3.4);
    this.game.camOffset.set(0, 5.4, 9.6);

    await this.game.ui.chapterCard(CH5.card.num, CH5.card.title, CH5.card.sub);
    this.game.ui.setChapter('CHAPTER 5 · THE BOARDROOM');
    this.game.ui.hideHP();
    await this.game.playBeats(CH5.intro);
    this.game.audio.setMood(MOODS.tense2);

    // build deck
    this.deck = [];
    for (let i = 0; i < 2; i++) for (const c of CARDS) this.deck.push({ ...c });
    this.shuffle(this.deck);

    document.getElementById('battle-ui').classList.remove('hidden');
    this.hud = {
      enemyBar: document.getElementById('enemy-bar'),
      enemyHp: document.getElementById('enemy-hp'),
      intent: document.getElementById('intent-text'),
      enemyBlock: document.getElementById('enemy-block'),
      playerBar: document.getElementById('player-bar'),
      playerHp: document.getElementById('player-hp'),
      energy: document.querySelector('#energy b'),
      blockPip: document.getElementById('block-pip'),
      deckCount: document.getElementById('deck-count'),
      hand: document.getElementById('hand'),
      endTurn: document.getElementById('end-turn'),
      log: document.getElementById('battle-log'),
    };
    this.hud.endTurn.addEventListener('click', () => this.endTurn());
    this.rollIntent();
    this.startPlayerTurn(true);
  }

  exit() {
    document.getElementById('battle-ui').classList.add('hidden');
    super.exit();
  }

  update(dt) {
    super.update(dt);
    if (this.candace) {
      this.candace.update(dt, 0, false);
      this.candace.group.position.y = Math.sin(this.time * 1.4) * 0.03;
      if (this.steam) this.steam.material.opacity = 0.16 + Math.sin(this.time * 3) * 0.08;
    }
  }

  shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
  }

  /* ---------------- deck ---------------- */
  draw(n) {
    for (let i = 0; i < n; i++) {
      if (this.hand.length >= 8) break;
      if (this.deck.length === 0) {
        if (this.discard.length === 0) break;
        this.deck = this.shuffledCopy(this.discard);
        this.discard = [];
      }
      const c = this.deck.pop();
      this.hand.push(c);
    }
    this.renderHand();
  }

  shuffledCopy(a) {
    const c = a.slice();
    this.shuffle(c);
    return c;
  }

  renderHand() {
    const h = this.hud.hand;
    h.innerHTML = '';
    this.hand.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'card';
      el.dataset.type = c.t;
      el.innerHTML = `<div class="c-cost">${c.c}</div><div class="c-type">${c.t}</div><div class="c-name">${c.n}</div><div class="c-art"></div><div class="c-text">${c.x}</div>`;
      if (c.c > this.energy) el.classList.add('unaffordable');
      el.addEventListener('click', () => this.playCard(i));
      h.appendChild(el);
    });
    this.updateBars();
  }

  updateBars() {
    const u = this.hud;
    u.enemyBar.style.width = `${clamp(this.enemyHp / this.enemyMax, 0, 1) * 100}%`;
    u.enemyHp.textContent = `VOLUME ${Math.max(0, this.enemyHp)}`;
    u.playerBar.style.width = `${clamp(this.playerHp / this.playerMax, 0, 1) * 100}%`;
    u.playerHp.textContent = `MORALE ${Math.max(0, this.playerHp)}`;
    u.energy.textContent = this.energy;
    u.deckCount.textContent = `DECK ${this.deck.length} · DISCARD ${this.discard.length}`;
    u.enemyBlock.classList.toggle('hidden', this.enemyBlock <= 0);
    u.enemyBlock.textContent = `BLOCK ${this.enemyBlock}`;
    u.blockPip.classList.toggle('hidden', this.block <= 0);
    u.blockPip.textContent = `BLOCK ${this.block}`;
  }

  log(text, color = '#ffffff') {
    this.hud.log.textContent = text;
    this.hud.log.style.color = color;
    this.hud.log.classList.add('show');
    clearTimeout(this.logT);
    this.logT = setTimeout(() => this.hud.log.classList.remove('show'), 1400);
  }

  /* ---------------- turn flow ---------------- */
  startPlayerTurn(first = false) {
    this.phase = 'player';
    this.energy = 3 + this.nextEnergy;
    this.nextEnergy = 0;
    this.block = 0;
    this.draw(5 - this.hand.length > 0 ? 5 - this.hand.length : 0);
    this.renderHand();
    this.hud.endTurn.disabled = false;
    this.game.ui.setObjective('Your turn. Play policy, or end your turn.');
    if (this.enemyHp <= this.enemyMax / 2 && !this.mood2) {
      this.mood2 = true;
      this.game.ui.radio(CH5.events.phase2.who, CH5.events.phase2.text, CH5.events.phase2.color);
    }
    void first;
  }

  rollIntent() {
    const pool = this.enemyHp <= this.enemyMax / 2 ? INTENTS.slice(3) : INTENTS;
    this.intent = pick(pool);
    if (this.enemyWeak > 0) {
      this.intent = { ...this.intent, d: Math.max(1, Math.round(this.intent.d * 0.6)) };
    }
    this.hud.intent.textContent = this.intent.n;
  }

  endTurn() {
    if (this.phase !== 'player') return;
    this.phase = 'enemy';
    this.hud.endTurn.disabled = true;
    this.renderHand();
    setTimeout(() => this.enemyTurn(), 420);
  }

  async enemyTurn() {
    const G = this.game;
    if (this.enemyStunned) {
      this.enemyStunned = false;
      G.ui.radio('CANDACE', 'Her microphone is muted. She mouths something that is not professional.', '#ffb020');
      this.log('MUTED', '#26e6ff');
      await new Promise((r) => setTimeout(r, 700));
      this.rollIntent();
      this.startPlayerTurn();
      return;
    }
    const dmg = Math.round(this.intent.d * this.diff);
    G.ui.radio('CANDACE', `${this.intent.n}.`, '#ffb020');
    this.log(`-${dmg}`, '#ff4d5e');
    await new Promise((r) => setTimeout(r, 620));
    const dealt = Math.max(0, dmg - this.block);
    this.block = 0;
    this.playerHp -= dealt;
    G.audio.hurt();
    G.fx.shake(0.4, 0.3);
    if (this.intent.selfBlock) this.enemyBlock += this.intent.selfBlock;
    this.enemyWeak = Math.max(0, this.enemyWeak - 1);
    G.ui.setHP(Math.max(0, this.playerHp), this.playerMax);
    this.updateBars();
    if (this.playerHp <= 0) {
      G.gameOver('You were managed out of your own meeting.', 'PERFORMANCE: UNACCEPTABLE');
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
    this.rollIntent();
    this.startPlayerTurn();
  }

  /* ---------------- cards ---------------- */
  async playCard(i) {
    if (this.phase !== 'player') return;
    const c = this.hand[i];
    if (!c) return;
    if (c.c > this.energy) { this.game.audio.error(); this.game.ui.toast('NOT ENOUGH ENERGY', '#ff4d5e'); return; }
    this.energy -= c.c;
    this.game.stats.cards++;
    this.hand.splice(i, 1);
    if (!c.exhaust) this.discard.push(c);
    this.renderHand();
    this.game.audio.card();
    await this.resolveCard(c);
    this.updateBars();
    if (this.enemyHp <= 0) { this.win(); return; }
    if (this.playerHp <= 0) { this.game.gameOver('You were managed out of your own meeting.', 'PERFORMANCE: UNACCEPTABLE'); return; }
  }

  async resolveCard(c) {
    const G = this.game;
    let dmg = c.d || 0;
    if (c.miss && Math.random() < c.miss) {
      this.log('BOUNCED', '#8ea3c0');
      G.ui.radio('BEEP-7', 'It bounced. Anonymous Interns have a strict no-liability policy.', '#26e6ff');
      this.enemyBlock += 5;
      G.audio.error();
      await new Promise((r) => setTimeout(r, 500));
      return;
    }
    if (c.n === 'The Coffee Is Poison' && this.enemyBlock === 0 && this.enemyHp > this.enemyMax / 2) dmg *= 2;
    if (c.n === 'Office Space' && this.enemyHp <= this.enemyMax / 2) this.energy += 2;

    if (dmg > 0) {
      await this.throwAtCandace(dmg, c.n);
    } else {
      G.audio.blip(420, 0.1);
    }
    if (c.b) { this.block += c.b; G.ui.toast(`+${c.b} BLOCK`, '#26e6ff'); }
    if (c.heal) { this.playerHp = Math.min(this.playerMax, this.playerHp + c.heal); G.ui.setHP(this.playerHp, this.playerMax); G.ui.toast(`+${c.heal} MORALE`, '#9dff3c'); }
    if (c.self) { this.playerHp = Math.max(0, this.playerHp - c.self); G.ui.setHP(this.playerHp, this.playerMax); G.ui.toast(`-${c.self} MORALE`, '#ff4d5e'); }
    if (c.draw) { this.draw(c.draw); }
    if (c.en) this.energy += c.en;
    if (c.enNext) this.nextEnergy += c.enNext;
    if (c.stun) this.enemyStunned = true;
    if (c.weaken) this.enemyWeak = 2;
    this.updateBars();
  }

  async throwAtCandace(dmg, name) {
    const G = this.game;
    this.log(`-${dmg}`, '#ff2e88');
    // projectile: a spinning folder flying at Candace
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.95), new THREE.MeshStandardMaterial({ color: PAL.paper, roughness: 0.85, flatShading: true, emissive: 0x443322 }));
    const from = new THREE.Vector3(0, 2.0, 3.4);
    const to = new THREE.Vector3(0, 1.5, -3.9);
    mesh.position.copy(from);
    this.root.add(mesh);
    const glow = glowSprite(PAL.pink, 2.4, 0.7);
    glow.position.copy(from);
    this.root.add(glow);
    G.audio.whoosh();
    const t0 = performance.now();
    const dur = 340;
    await new Promise((res) => {
      const tick = () => {
        const k = clamp((performance.now() - t0) / dur, 0, 1);
        mesh.position.lerpVectors(from, to, k);
        mesh.position.y += Math.sin(k * Math.PI) * 1.6;
        mesh.rotation.x += 0.28;
        mesh.rotation.z += 0.2;
        glow.position.copy(mesh.position);
        if (k >= 1) res();
        else requestAnimationFrame(tick);
      };
      tick();
    });
    this.root.remove(mesh);
    this.root.remove(glow);
    G.fx.burst(to.clone(), PAL.pink, 22, { speed: 6, life: 0.55, size: 12, gravity: -8 });
    G.fx.chunk(to.clone(), 0xd8c9a0, 5, 0.13);
    G.fx.shake(0.35, 0.25);
    G.audio.stamp();
    const applied = Math.max(0, dmg - this.enemyBlock);
    this.enemyBlock = Math.max(0, this.enemyBlock - applied);
    this.enemyHp -= applied;
    this.updateBars();
    this.candace.group.rotation.x = -0.08;
    setTimeout(() => { this.candace.group.rotation.x = 0; }, 220);
    G.fx.text(to.clone().setY(2.6), `-${applied}`, PAL.pink, { scale: 1.2, life: 0.9 });
    void name;
    await new Promise((r) => setTimeout(r, 200));
  }

  win() {
    this.phase = 'won';
    this.game.audio.victory();
    this.game.ui.radio('CANDACE', 'Fine. FINE. Take the master file.', '#ffb020');
    this.finish();
  }

  async finish() {
    const G = this.game;
    this.phase = 'done';
    document.getElementById('battle-ui').classList.add('hidden');
    G.ui.setHP(G.morale, G.maxMorale);
    G.ui.setObjective('Meeting adjourned.');
    await G.playBeats(CH5.outro);
    G.nextChapter();
  }
}
