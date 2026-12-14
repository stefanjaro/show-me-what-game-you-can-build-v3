// ch4_union.js — Union Negotiations: timed choices with the demon rep, Local 666
import * as THREE from '../lib/three.module.js';
import { E, U, Audio, makeTextPlane, glowSprite, box, sph, cyl, camScaleFor } from './engine.js';
import { UI } from './ui.js';
import { makeDemon, makeVendingMachine } from './actors.js';

export function create(ctx) {
  const { STORY, Game } = ctx;
  let offs = [];
  let kevin, tail, cup, lightPanel, light, vend, clockHands = [];
  let t = 0, turn = 0, deal = 0, busy = true;
  let coffeeTimer = 0;

  function build() {
    const g = new THREE.Group();
    E.setBg(0x2a2620, [0x2a2620, 25, 90]);
    // liminal breakroom: beige room floating in a grey void
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xcfc4a8, roughness: .95 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, .5, 12), floorMat);
    floor.position.y = -.25; g.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xbfb49a, roughness: 1 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(16, 6, .4), wallMat);
    back.position.set(0, 3, -4); g.add(back);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(.4, 6, 12), wallMat);
      w.position.set(s * 8, 3, 0); g.add(w);
    }
    // carpet squares
    for (let i = 0; i < 12; i++) {
      const c = box(1.2, .02, 1.2, [0xb8a98c, 0xc2b398, 0xb0a184][i % 3]);
      c.position.set(-6 + (i % 4) * 3.4, .02, -3 + Math.floor(i / 4) * 3);
      g.add(c);
    }
    // table
    const table = new THREE.Group();
    const top = box(2.6, .12, 1.4, 0x8a6b4a); top.position.y = .78; table.add(top);
    for (const s of [-1, 1]) {
      const leg = box(.12, .78, 1.2, 0x6b4f35); leg.position.set(s * 1.1, .39, 0); table.add(leg);
    }
    table.position.set(0, 0, .8); g.add(table);
    // chairs
    for (const s of [-1, 1]) {
      const ch = new THREE.Group();
      const seat = box(.7, .1, .7, 0x7a5a3a); seat.position.y = .45; ch.add(seat);
      const backr = box(.7, .8, .1, 0x7a5a3a); backr.position.set(0, .85, -.32); ch.add(backr);
      for (const [dx, dz] of [[-.28, -.28], [.28, -.28], [-.28, .28], [.28, .28]]) {
        const leg = box(.07, .45, .07, 0x5a4028); leg.position.set(dx, .22, dz); ch.add(leg);
      }
      ch.position.set(s * 1.9, 0, .8); ch.rotation.y = s > 0 ? Math.PI : 0;
      g.add(ch);
    }
    // Kevin
    kevin = makeDemon({ tie: true, scale: 1.1 });
    kevin.position.set(-1.9, 0, .8); kevin.rotation.y = Math.PI / 2 + .25;
    g.add(kevin);
    tail = kevin.children[kevin.children.length - 1];
    // coffee cup on table
    cup = cyl(.07, .055, .13, 0xd9b38c, 8); cup.position.set(-.5, .9, .8); g.add(cup);
    // vending machine
    vend = makeVendingMachine(); vend.position.set(6.4, 0, -2.6); vend.rotation.y = -.5; g.add(vend);
    // water cooler
    const wc = new THREE.Group();
    const wbody = box(.5, 1.1, .5, 0xd8d8e0, { rough: .4 }); wbody.position.y = .55; wc.add(wbody);
    const wbot = cyl(.3, .3, .5, 0x7ae7ff, 12, { rough: .2, opacity: .7 }); wbot.position.y = 1.35; wc.add(wbot);
    wc.position.set(-6.6, 0, -2.8); g.add(wc);
    // clock (shows 6:00, end of quarter)
    const clock = new THREE.Group();
    const face = cyl(.5, .5, .06, 0xf0ead8, 20); face.rotation.x = Math.PI / 2; clock.add(face);
    const h1 = box(.06, .3, .02, 0x333344); h1.position.set(0, .1, .05); clock.add(h1);
    const h2 = box(.05, .4, .02, 0x333344); h2.position.set(0, -.15, .05); h2.rotation.z = Math.PI; clock.add(h2);
    clock.position.set(0, 3.6, -3.7); g.add(clock); clockHands = [h1, h2];
    // fluorescent light
    lightPanel = box(2.4, .06, .8, 0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.4 });
    lightPanel.position.set(0, 5.6, 0); g.add(lightPanel);
    light = new THREE.PointLight(0xfff2d8, 1.6, 20); light.position.set(0, 5.2, 0); g.add(light);
    // posters
    const p1 = makeTextPlane({ lines: ['LOCAL 666', 'UNION YES'], w: 2.2, h: 1.1, size: 44, fg: '#ffd76a', bg: 'rgba(40,10,10,.9)', border: '#ff5d5d' });
    p1.position.set(-4.5, 2.6, -3.75); g.add(p1);
    const p2 = makeTextPlane({ lines: ['BREAKROOM', 'NEUTRAL TERRITORY'], w: 3.0, h: 1.2, size: 40, fg: '#7ae7ff', bg: 'rgba(10,20,40,.9)', border: '#7ae7ff' });
    p2.position.set(4.2, 2.8, -3.75); g.add(p2);
    // ambient
    g.add(new THREE.AmbientLight(0xfff0dd, .55));
    const key = new THREE.DirectionalLight(0xfff0d0, .8); key.position.set(3, 8, 5); g.add(key);
    ctx.addScene(g);
  }

  async function runTurn(turnData) {
    const idx = await UI.choose(turnData.q, turnData.options.map(o => ({ tag: o.tag, label: o.label })), {
      who: 'NEGOTIATION — Local 666', cls: 'pink', timeout: 20000,
      default: turnData.options.length - 1,
    });
    const opt = turnData.options[idx];
    deal = U.clamp(deal + opt.deal, 0, 100);
    Game.deal = deal;
    UI.meter('DEAL PROGRESS', deal / 100);
    Audio.sfx(opt.deal >= 20 ? 'deal' : opt.deal >= 0 ? 'click' : 'nope');
    if (opt.deal < 0) E.shake(.4, .25);
    await UI.say([{ who: 'KEVIN', cls: 'pink', text: opt.reply }]);
  }

  async function enter() {
    build();
    const portrait = E.aspect() < 0.85;
    E.camTo(portrait ? [0, 5.5, 8.5] : [0, 2.1, 5.4], portrait ? [-0.7, .7, .5] : [0, 1.15, .6], 1.2);
    Audio.setMusic('hell', 96);
    UI.meter('DEAL PROGRESS', 0);
    await UI.say(STORY.CH4_INTRO);
    busy = false;
    UI.prompt('Choose your responses. Clock is ticking. So is Kevin.');
    for (turn = 0; turn < STORY.CH4_TURNS.length; turn++) {
      await runTurn(STORY.CH4_TURNS[turn]);
    }
    await runTurn(STORY.CH4_FINAL);
    UI.prompt(null);
    let outro;
    if (deal >= 66) outro = STORY.CH4_OUTRO_GOOD;
    else if (deal >= 33) outro = STORY.CH4_OUTRO_MID;
    else outro = STORY.CH4_OUTRO_BAD;
    if (deal <= 5) outro = [{ who: 'KEVIN', cls: 'pink', text: 'Kevin: Well. This was the most productive failure of my career. My people will be thrilled. They love a picket line.' }, ...outro];
    await UI.say(outro);
    ctx.done();
  }

  function update(dt) {
    t += dt;
    if (!kevin) return;
    kevin.position.y = Math.sin(t * 1.5) * .04;
    if (tail) tail.rotation.x = .7 + Math.sin(t * 2.2) * .25;
    // kevin sips coffee
    coffeeTimer -= dt;
    if (coffeeTimer <= 0) {
      coffeeTimer = U.rand(3, 6);
      E.tween({ dur: .8, update: k => { cup.position.y = .9 + Math.sin(k * Math.PI) * .25; } });
    }
    // fluorescent flicker
    const flick = Math.random() < .04 ? U.rand(.2, .7) : 1;
    lightPanel.material.emissiveIntensity = 1.4 * flick;
    light.intensity = 1.6 * flick;
    // vending machine glow
    vend.children.forEach(c => { if (c.material && c.material.emissiveIntensity !== undefined && c.geometry.type === 'BoxGeometry') c.material.emissiveIntensity = .4 + Math.sin(t * 3) * .15; });
    if (clockHands[1]) clockHands[1].rotation.z = Math.PI + Math.sin(t * .5) * .05;
  }

  function exit() {
    offs.forEach(f => f()); offs = [];
    UI.prompt(null); UI.meter(null);
  }

  return { enter, exit, update, debugInfo: () => ({ deal, turn }) };
}
