/* ============================================================
   EPILOGUE — the twist, the stats, the promotion
   ============================================================ */
import * as THREE from 'three';
import { Chapter, buildPlatform, buildWall, buildPillar } from '../core/chapter.js';
import { Player } from '../core/player.js';
import { makePerson, makeRaccoon } from '../core/character.js';
import { box, cyl, neon, mat, PAL, rand, textSprite, glowSprite, clamp, tickGrid } from '../core/util.js';
import { EPILOGUE, rankFor } from '../story.js';
import { MOODS } from '../core/audio.js';

export class EpilogueChapter extends Chapter {
  constructor(game) {
    super(game);
    this.mood = 'victory';
    this.step = 0;
  }

  async enter() {
    const g = this.root;
    const plat = buildPlatform(g, { w: 26, d: 22, cell: 2, base: 0x0d0f1c, line: 0x34506e, glow: PAL.lime });
    this.gridMat = plat.gridMat;
    buildWall(g, { w: 26, h: 8, d: 1, x: 0, z: -11, color: 0x0c0e18, accent: PAL.lime });

    // a door, which was not there before
    const door = new THREE.Group();
    door.add(box(2.8, 5.2, 0.4, 0x1b2338, { pos: [0, 2.6, 0] }));
    const glow = box(2.4, 0.1, 0.46, PAL.lime, { material: neon(PAL.lime), pos: [0, 4.7, 0], cast: false });
    door.add(glow);
    const doorSign = textSprite('EXIT', { color: '#9dff3c', size: 44, scale: 0.016 });
    doorSign.position.set(0, 5.4, 0.3);
    door.add(doorSign);
    door.position.set(-2.4, 0, -4.6);
    door.visible = false;
    g.add(door);
    this.door = door;

    // Kevin
    this.player = new Player(this.game, { speed: 0, scale: 1.45 });
    this.player.place(-1.5, 1.9);
    this.player.rig.group.rotation.y = -0.55;
    g.add(this.player.root);

    // younger Kevin
    this.kevin2 = makePerson({ shirt: PAL.shirt, pants: 0x2b3358, accent: PAL.pink, tie: true, badge: true });
    this.kevin2.group.scale.setScalar(1.35);
    this.kevin2.group.position.set(-2.4, 0, -3.2);
    this.kevin2.group.rotation.y = Math.PI;
    this.kevin2.group.visible = false;
    g.add(this.kevin2.group);

    // Chet
    this.chet = makeRaccoon();
    this.chet.group.scale.setScalar(2.1);
    this.chet.group.position.set(1.9, 1.46, 1.2);
    g.add(this.chet.group);
    const desk = box(3.8, 0.18, 2, 0x2a3352, { pos: [1.9, 1.37, 1.2] });
    g.add(desk);
    const deskEdge = box(3.9, 0.05, 2.1, PAL.lime, { material: neon(PAL.lime, { transparent: true, opacity: 0.4 }), pos: [1.9, 1.46, 1.2], cast: false });
    g.add(deskEdge);
    for (const sx of [-1.6, 1.6]) {
      g.add(box(0.18, 1.3, 1.6, 0x161c33, { pos: [1.9 + sx, 0.68, 1.2] }));
    }
    const chetGlow = glowSprite(PAL.lime, 3.2, 0.35);
    chetGlow.position.set(1.9, 2.1, 1.2);
    g.add(chetGlow);

    // spotlight
    const spot = new THREE.SpotLight(0xfff0d0, 70, 24, 0.6, 0.55, 1.5);
    spot.position.set(0.5, 10, 3);
    spot.target.position.set(0.6, 1.2, 0.8);
    g.add(spot);
    g.add(spot.target);
    const fill = new THREE.PointLight(0x33507f, 26, 26, 2);
    fill.position.set(-4, 6, -4);
    g.add(fill);

    const sign = textSprite('QUARTER 1 — CLOSED', { color: '#9dff3c', size: 60, scale: 0.013, stroke: '#0a1a05' });
    sign.position.set(0, 6.4, -10.4);
    g.add(sign);

    this.game.camTarget.set(0, 0, 0.4);
    this.game.camLook.set(0.1, 1.5, -0.8);
    this.game.camOffset.set(0, 3.8, 7.2);
    this.game.ui.setChapter('EPILOGUE');
    this.game.ui.setObjective('End of quarter.');
    this.game.audio.setMood(MOODS.victory);

    await this.game.playBeats(EPILOGUE.slice(0, 2));
    // the door appears
    this.door.visible = true;
    await this.game.playBeats(EPILOGUE.slice(2, 7));
    // the twist: the replacement steps through the door
    this.game.fx.flash(0.35, '#dfffe8');
    this.game.fx.shake(0.45, 0.4);
    this.game.audio.stamp();
    this.kevin2.group.visible = true;
    this.game.audio.tone({ freq: 220, type: 'sawtooth', dur: 0.6, vol: 0.18, slideTo: 90 });
    await this.game.playBeats(EPILOGUE.slice(7));
    await this.showStats();
  }

  update(dt) {
    super.update(dt);
    tickGrid(this.gridMat, this.time);
    if (this.player) this.player.rig.update(dt, 0, false);
    if (this.kevin2 && this.kevin2.group.visible) this.kevin2.update(dt, 0, false);
    if (this.chet) this.chet.update(dt, 0, false);
  }

  async showStats() {
    const G = this.game;
    const s = G.stats;
    const acc = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 100;
    const mins = Math.floor(G.stats.time / 60);
    const secs = Math.floor(G.stats.time % 60);
    const rank = rankFor(G.score);
    G.ui.setObjective('');
    G.ui.showEnd({
      title: 'QUARTER CLOSED',
      sub: 'The universe has been filed under RECYCLED. The sun is re-hired. Your replacement is you.',
      stats: [
        { k: 'FINAL SCORE', v: G.score.toLocaleString() },
        { k: 'FILES PROCESSED', v: s.files },
        { k: 'ACCURACY', v: acc + '%' },
        { k: 'BEST COMBO', v: 'x' + G.bestCombo },
        { k: 'TIME ON SHIFT', v: `${mins}:${String(secs).padStart(2, '0')}` },
        { k: 'MORALE LEFT', v: G.morale + '/' + G.maxMorale },
      ],
      rank: `${rank.title} — ${rank.note}`,
    });
    G.audio.victory();
  }
}
