// world.js — three.js renderer, themed arenas, camera, and all visual effect pools.
import * as THREE from 'three';
import { rand, clamp, TAU } from './common.js';

// ---- shared material helpers ----
const _gradTex = (() => {
  const d = new Uint8Array([70, 150, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const matCache = new Map();
export function toonMat(color, opt = {}) {
  const key = 't' + color + (opt.emissive || '') + (opt.emissiveIntensity || '') + (opt.transparent ? 'tr' + opt.opacity : '');
  if (!matCache.has(key)) {
    const m = new THREE.MeshToonMaterial({ color, gradientMap: _gradTex });
    if (opt.emissive) { m.emissive = new THREE.Color(opt.emissive); m.emissiveIntensity = opt.emissiveIntensity ?? 1; }
    if (opt.transparent) { m.transparent = true; m.opacity = opt.opacity ?? 0.7; }
    matCache.set(key, m);
  }
  return matCache.get(key);
}
const geoCache = new Map();
export function boxGeo(w, h, d) {
  const k = `b${w},${h},${d}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(k);
}
export function cylGeo(rt, rb, h, s = 8) {
  const k = `c${rt},${rb},${h},${s}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(rt, rb, h, s));
  return geoCache.get(k);
}
export function sphGeo(r, s = 10) {
  const k = `s${r},${s}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, s, Math.max(6, s - 2)));
  return geoCache.get(k);
}

export const THEMES = {
  basement:   { fog: 0x1b1428, floor: '#3a3050', tile: '#463a5e', accent: '#584a78', light: 0x9a7cff },
  accounting:{ fog: 0x16241a, floor: '#2a422e', tile: '#32503a', accent: '#7df29b', light: 0x7df29b },
  breakroom: { fog: 0x2a1c0e, floor: '#54402c', tile: '#63503a', accent: '#f5c95c', light: 0xffb45c },
  management:{ fog: 0x33161f, floor: '#6b3a52', tile: '#7d4a64', accent: '#ff9ecb', light: 0xff9ecb },
  office:    { fog: 0x1a1230, floor: '#383058', tile: '#443c68', accent: '#f5c95c', light: 0xf5c95c }
};

function groundTexture(theme) {
  const T = THEMES[theme];
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = T.floor; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = T.tile; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 512); x.stroke();
    x.beginPath(); x.moveTo(0, i * 64); x.lineTo(512, i * 64); x.stroke();
  }
  // stains / scuffs
  for (let i = 0; i < 26; i++) {
    x.globalAlpha = 0.12;
    x.fillStyle = i % 3 ? T.accent : '#000';
    x.beginPath(); x.ellipse(rand(0, 512), rand(0, 512), rand(6, 26), rand(4, 16), rand(0, 3), 0, TAU); x.fill();
  }
  x.globalAlpha = 0.5; x.fillStyle = T.accent;
  if (theme === 'basement') { x.font = '28px monospace'; x.fillText('FORM 66B OR BUST', 40, 470); x.font = '14px monospace'; x.fillText('(moral support)', 120, 490); }
  if (theme === 'breakroom') { for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(rand(50, 460), rand(50, 460), rand(10, 22), 0, TAU); x.strokeStyle = '#5a3a1a'; x.lineWidth = 3; x.stroke(); } }
  if (theme === 'management') { x.font = '22px serif'; x.fillText('SYNERGY', 200, 260); x.fillText('(mandatory)', 210, 300); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function posterTexture(lines, bg, fg) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(10, 10, 236, 236);
  x.fillStyle = fg; x.textAlign = 'center';
  let y = 84;
  for (const l of lines) { x.font = (l.length > 14 ? 20 : 26) + 'px Space Grotesk, sans-serif'; x.fillText(l, 128, y); y += 34; }
  x.font = '16px monospace'; x.fillText('— MGMT', 128, 236);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class World {
  constructor(container) {
    this.isMobile = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.isMobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.isMobile ? 1.75 : 2));
    this.renderer.setSize(innerWidth, innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();          // gameplay scene
    this.titleScene = new THREE.Scene();     // title/intro castle scene
    this.mode = 'title';
    this.cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 120);
    this.cam.position.set(0, 30, 40);
    this.camTarget = { x: 0, z: 0 };
    this.shakeAmp = 0;
    this.lightningT = rand(2, 5);
    this.lightning = 0;
    this.arena = null;
    this.arenaDim = { w: 20, h: 14 };
    this._t = 0;

    // pools
    this._initPools();
    this._buildTitle();
    addEventListener('resize', () => this._resize());
  }

  _resize() {
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.fov = this.cam.aspect < 1 ? 66 : 52;
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  // =============== TITLE SCENE ===============
  _buildTitle() {
    const s = this.titleScene;
    s.background = new THREE.Color(0x0a0716);
    s.fog = new THREE.FogExp2(0x0a0716, 0.011);
    s.add(new THREE.HemisphereLight(0x5848a8, 0x0a0716, 1.1));
    const moonL = new THREE.DirectionalLight(0xcfd2ff, 0.9); moonL.position.set(-20, 30, -40); s.add(moonL);
    // moon
    const moon = new THREE.Mesh(sphGeo(6, 20), new THREE.MeshBasicMaterial({ color: 0xf2ecd8 }));
    moon.position.set(-24, 30, -70); s.add(moon);
    const glow = new THREE.Mesh(sphGeo(9, 16), new THREE.MeshBasicMaterial({ color: 0xf2ecd8, transparent: true, opacity: 0.14 }));
    glow.position.copy(moon.position); s.add(glow);
    // hill + castle
    const hill = new THREE.Mesh(cylGeo(30, 42, 10, 8), toonMat(0x1a1430));
    hill.position.set(0, -5, -30); s.add(hill);
    this.castle = new THREE.Group();
    const stone = toonMat(0x241c3e), dark = toonMat(0x181230), roof = toonMat(0x3a2b5e);
    const towers = [[-14, -2], [-7, -8], [0, -12], [7, -8], [14, -2]];
    for (const [tx, tz] of towers) {
      const h = rand(14, 26);
      const t = new THREE.Mesh(boxGeo(7, h, 7), stone);
      t.position.set(tx, h / 2, tz); this.castle.add(t);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(5.4, 8, 4), roof);
      cone.position.set(tx, h + 4, tz); cone.rotation.y = Math.PI / 4; this.castle.add(cone);
      for (let wy = 4; wy < h; wy += 6) {
        const win = new THREE.Mesh(boxGeo(1, 1.6, 0.4), new THREE.MeshBasicMaterial({ color: wy % 3 ? 0x7df29b : 0xf5c95c }));
        win.position.set(tx, wy, tz + 3.6); this.castle.add(win);
        const win2 = win.clone(); win2.rotation.y = Math.PI / 2; win2.position.set(tx + 3.6, wy, tz); this.castle.add(win2);
      }
    }
    const keep = new THREE.Mesh(boxGeo(12, 34, 12), dark);
    keep.position.set(0, 17, -10); this.castle.add(keep);
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(9, 14, 4), roof);
    keepRoof.position.set(0, 40, -10); keepRoof.rotation.y = Math.PI / 4; this.castle.add(keepRoof);
    const green = new THREE.Mesh(boxGeo(1.6, 2.4, 0.4), new THREE.MeshBasicMaterial({ color: 0x7df29b }));
    green.position.set(0, 26, -3.8); this.castle.add(green);
    this.castle.position.set(0, 5, -30); s.add(this.castle);
    // gate torches
    for (const gx of [-6, 6]) {
      const fl = new THREE.PointLight(0xff9a3c, 8, 24); fl.position.set(gx, 8, -22); s.add(fl);
      const flick = new THREE.Mesh(sphGeo(0.5), new THREE.MeshBasicMaterial({ color: 0xffb45c }));
      flick.position.copy(fl.position); s.add(flick); (this._flames = this._flames || []).push({ light: fl, mesh: flick, base: 8 });
    }
    // bats
    this.bats = [];
    const batM = new THREE.MeshBasicMaterial({ color: 0x0b0913, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7), batM);
      b.userData = { r: rand(14, 42), a: rand(0, TAU), sp: rand(0.15, 0.5) * (Math.random() < 0.5 ? 1 : -1), y: rand(16, 34), fl: rand(6, 14) };
      s.add(b); this.bats.push(b);
    }
    // clouds
    const cloudM = new THREE.MeshBasicMaterial({ color: 0x241c3e, transparent: true, opacity: 0.5 });
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      const cl = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const p = new THREE.Mesh(sphGeo(rand(3, 6), 8), cloudM);
        p.position.set(rand(-6, 6), rand(-1, 1), rand(-2, 2)); cl.add(p);
      }
      cl.position.set(rand(-60, 60), rand(18, 40), rand(-90, -40));
      s.add(cl); this.clouds.push(cl);
    }
  }

  updateTitle(dt, introCam = false) {
    this._t += dt;
    const s = this.titleScene, cam = this.cam;
    if (introCam) {
      // slow push-in toward the green window
      const k = clamp(this._t / 46, 0, 1) % 1;
      const a = -0.6 + Math.sin(this._t * 0.05) * 0.1;
      cam.position.set(Math.sin(a) * (46 - k * 14), 24 - k * 6, 36 - k * 10);
      cam.lookAt(0, 14 - k * 4, -30);
    } else {
      const a = this._t * 0.045;
      cam.position.set(Math.sin(a) * 38, 22 + Math.sin(this._t * 0.1) * 2, Math.cos(a) * 38);
      cam.lookAt(0, 12, -30);
    }
    // bats
    for (const b of this.bats) {
      const u = b.userData;
      u.a += u.sp * dt;
      b.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(this._t * u.fl) * 1.5, -30 + Math.sin(u.a) * u.r * 0.7);
      b.lookAt(cam.position); b.rotateY(Math.sin(this._t * u.fl * 2) * 0.3);
    }
    for (const cl of this.clouds) cl.position.x += dt * 0.6;
    if (this._flames) for (const f of this._flames) {
      f.light.intensity = f.base + Math.sin(this._t * 11 + f.base) * 2 + rand(-0.5, 0.5);
      f.mesh.scale.setScalar(0.9 + Math.sin(this._t * 13) * 0.2);
    }
    // occasional lightning
    this.lightningT -= dt;
    if (this.lightningT <= 0) { this.lightning = 0.5; this.lightningT = rand(3, 9); }
    if (this.lightning > 0) {
      this.lightning -= dt * 2;
      const k = Math.max(0, this.lightning) * (Math.random() < 0.5 ? 1 : 0.4);
      s.background.setHex(0x0a0716).lerp(new THREE.Color(0x5848a8), k);
    }
  }

  // =============== ARENA ===============
  disposeArena() {
    if (this.arena) { this.scene.remove(this.arena); this.arena = null; }
  }

  buildArena(theme, w = 20, h = 14) {
    this.disposeArena();
    const T = THEMES[theme];
    const s = this.scene;
    s.background = new THREE.Color(T.fog);
    s.fog = new THREE.FogExp2(T.fog, 0.02);
    // clear lights
    this._arenaLights = this._arenaLights || [];
    this._arenaLights.forEach(l => s.remove(l)); this._arenaLights.length = 0;
    const hemi = new THREE.HemisphereLight(0xcfc4ff, T.fog, 1.7); s.add(hemi); this._arenaLights.push(hemi);
    const dir = new THREE.DirectionalLight(0xf5eaff, 1.9); dir.position.set(6, 18, 4); s.add(dir); this._arenaLights.push(dir);

    const g = new THREE.Group(); this.arena = g; s.add(g);
    this.arenaDim = { w, h };
    const gt = groundTexture(theme); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(w / 10, h / 10);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: gt, gradientMap: _gradTex }));
    floor.rotation.x = -Math.PI / 2; g.add(floor);

    // walls
    const wallM = toonMat(parseInt(T.tile.slice(1), 16));
    const wallH = 2.6;
    const mk = (pw, x, z, ry) => {
      const m = new THREE.Mesh(boxGeo(pw, wallH, 0.8), wallM);
      m.position.set(x, wallH / 2, z); m.rotation.y = ry; g.add(m);
    };
    mk(w + 1.6, 0, -h / 2 - 0.4, 0); mk(w + 1.6, 0, h / 2 + 0.4, 0);
    mk(h + 1.6, -w / 2 - 0.4, 0, Math.PI / 2); mk(h + 1.6, w / 2 + 0.4, 0, Math.PI / 2);
    // corner pillars
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(boxGeo(1.2, 3.6, 1.2), wallM);
      p.position.set(px * (w / 2 + 0.4), 1.8, pz * (h / 2 + 0.4)); g.add(p);
    }

    // ---------- theme decor ----------
    const addPoster = (lines, bg, fg, x, z, ry) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: posterTexture(lines, bg, fg) }));
      p.position.set(x, 1.9, z); p.rotation.y = ry; g.add(p);
    };
    if (theme === 'basement') {
      for (let i = 0; i < 5; i++) {
        const cr = new THREE.Mesh(boxGeo(1.4, 1.4, 1.4), toonMat(0x4a3a24));
        cr.position.set(rand(-w / 2 + 2, w / 2 - 2), 0.7, -h / 2 + 1.6); cr.rotation.y = rand(0, 1); g.add(cr);
      }
      const barrel = new THREE.Mesh(cylGeo(0.8, 0.8, 1.5, 10), toonMat(0x3a3020));
      barrel.position.set(-w / 2 + 2, 0.75, h / 2 - 2); g.add(barrel);
      const torch = new THREE.PointLight(T.light, 9, 16); torch.position.set(0, 4.5, 0); g.add(torch); this._arenaLights.push(torch);
      this._flicker = { light: torch };
      addPoster(['ORIENTATION', '"you die,', 'you file', 'Form DEAD-1"'], '#241c3e', '#7df29b', -w / 2 + 0.45, -2, Math.PI / 2);
    }
    if (theme === 'accounting') {
      for (let i = 0; i < 4; i++) {
        const cx = -w / 2 + 3 + i * ((w - 6) / 3);
        const cub = new THREE.Mesh(boxGeo(2.6, 2, 2.6), toonMat(0x2c3e2c));
        cub.position.set(cx, 1, -h / 2 + 2); g.add(cub);
        const mon = new THREE.Mesh(boxGeo(1.4, 0.9, 0.15), new THREE.MeshBasicMaterial({ color: 0x9dfcb0 }));
        mon.position.set(cx, 1.7, -h / 2 + 3.34); g.add(mon);
        if (i % 2 === 0) {
          const desk = new THREE.Mesh(boxGeo(2.2, 0.1, 1.2), toonMat(0x3e2c1c));
          desk.position.set(cx, 0.85, h / 2 - 2.2); g.add(desk);
          for (const lx of [-0.9, 0.9]) { const leg = new THREE.Mesh(boxGeo(0.12, 0.85, 0.12), toonMat(0x241c14)); leg.position.set(cx + lx, 0.42, h / 2 - 2.2); g.add(leg); }
        }
      }
      addPoster(['Q3 SOUL FLOW:', '"numbers', 'up.*"', '*source: fear'], '#1c2b1e', '#9dfcb0', w / 2 - 0.45, 2, -Math.PI / 2);
      const gl = new THREE.PointLight(T.light, 7, 22); gl.position.set(0, 5, 0); g.add(gl); this._arenaLights.push(gl);
    }
    if (theme === 'breakroom') {
      // THE machine
      const mach = new THREE.Group(); mach.position.set(-w / 2 + 3, 0, -h / 2 + 2);
      const body = new THREE.Mesh(boxGeo(2.4, 3.4, 2), toonMat(0x513618)); body.position.y = 1.7; mach.add(body);
      const spout = new THREE.Mesh(cylGeo(0.35, 0.35, 0.8, 8), toonMat(0x241c14)); spout.position.set(0.4, 1.3, 1.1); mach.add(spout);
      const btn = new THREE.Mesh(sphGeo(0.22), new THREE.MeshBasicMaterial({ color: 0xff5470 })); btn.position.set(-0.7, 2.1, 1.05); mach.add(btn);
      const drip = new THREE.Mesh(cylGeo(0.12, 0.12, 0.5, 6), toonMat(0x2a1208, { emissive: 0xff5a2a, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 })); drip.position.set(0.4, 0.8, 1.1); mach.add(drip);
      g.add(mach);
      this.coffeeMachine = { x: -w / 2 + 3, z: -h / 2 + 2 };
      const ml = new THREE.PointLight(0xffb45c, 6, 14); ml.position.set(-w / 2 + 3, 2.4, -h / 2 + 3.4); g.add(ml); this._arenaLights.push(ml);
      // microwave
      const mw = new THREE.Mesh(boxGeo(1.8, 1.4, 1.4), toonMat(0x777788));
      mw.position.set(w / 2 - 2.5, 0.7, -h / 2 + 2); g.add(mw);
      const mwWin = new THREE.Mesh(boxGeo(1, 0.8, 0.1), new THREE.MeshBasicMaterial({ color: 0x9dfcb0 }));
      mwWin.position.set(w / 2 - 2.5, 0.8, -h / 2 + 2.75); g.add(mwWin);
      // table + chairs
      const table = new THREE.Mesh(cylGeo(1.6, 1.6, 0.15, 10), toonMat(0x6b4a2a));
      table.position.set(w / 2 - 4, 0.85, h / 2 - 3.5); g.add(table);
      const tleg = new THREE.Mesh(cylGeo(0.12, 0.12, 0.85, 8), toonMat(0x3a2c1c)); tleg.position.set(w / 2 - 4, 0.42, h / 2 - 3.5); g.add(tleg);
      addPoster(['BREAK ROOM', 'RULES:', '1. no screaming', '2. see rule 1'], '#3a2c1c', '#f5c95c', w / 2 - 0.45, -2, -Math.PI / 2);
      addPoster(['MACHINE IS', 'OUT OF ORDER', 'IT IS ALSO', 'OUT OF MERCY'], '#3a2c1c', '#ff5470', -w / 2 + 0.45, 2, Math.PI / 2);
    }
    if (theme === 'management') {
      for (let i = 0; i < 3; i++) {
        const pl = new THREE.Mesh(cylGeo(0.5, 0.4, 1, 8), toonMat(0x2e6b34));
        pl.position.set(-w / 2 + 2.5 + i * ((w - 5) / 2), 0.5, -h / 2 + 1.6); g.add(pl);
        const dead = new THREE.Mesh(sphGeo(0.5, 8), toonMat(0x4a4030));
        dead.position.set(-w / 2 + 2.5 + i * ((w - 5) / 2), 1.2, -h / 2 + 1.6); g.add(dead);
      }
      addPoster(['"HANG IN', 'THERE"', '(skeleton,', 'unpaid)'], '#4a2438', '#ff9ecb', -w / 2 + 0.45, 0, Math.PI / 2);
      addPoster(['TEAMWORK:', 'it\'s like evil', 'but with', 'MEETINGS'], '#4a2438', '#f5c95c', w / 2 - 0.45, 0, -Math.PI / 2);
      const printer = new THREE.Mesh(boxGeo(1.6, 1.2, 1.2), toonMat(0x666677));
      printer.position.set(0, 0.6, -h / 2 + 2); g.add(printer);
      const pl2 = new THREE.PointLight(T.light, 6, 18); pl2.position.set(0, 5, 0); g.add(pl2); this._arenaLights.push(pl2);
    }
    if (theme === 'office') {
      // throne desk
      const desk = new THREE.Group(); desk.position.set(0, 0, -h / 2 + 2.6);
      const top = new THREE.Mesh(boxGeo(5, 0.3, 2.4), toonMat(0x3a2c1c)); top.position.y = 1.5; desk.add(top);
      for (const lx of [-2.1, 2.1]) { const leg = new THREE.Mesh(boxGeo(0.3, 1.5, 1.8), toonMat(0x241c14)); leg.position.set(lx, 0.75, 0); desk.add(leg); }
      const papers = new THREE.Mesh(boxGeo(1.6, 0.06, 1.1), new THREE.MeshBasicMaterial({ color: 0xefe6d0 }));
      papers.position.set(0.8, 1.7, 0.2); papers.rotation.y = 0.3; desk.add(papers);
      g.add(desk);
      // candelabras
      for (const cx of [-w / 2 + 2, w / 2 - 2]) {
        const c = new THREE.Group(); c.position.set(cx, 0, -h / 2 + 2);
        const stick = new THREE.Mesh(cylGeo(0.09, 0.14, 2.2, 6), toonMat(0xf5c95c)); stick.position.y = 1.1; c.add(stick);
        const f = new THREE.Mesh(sphGeo(0.22), new THREE.MeshBasicMaterial({ color: 0xffd27a })); f.position.y = 2.3; c.add(f);
        const li = new THREE.PointLight(0xffb45c, 6, 12); li.position.y = 2.5; c.add(li);
        g.add(c); this._arenaLights.push(li); (this._candles = this._candles || []).push(f);
      }
      addPoster(['PERFORMANCE', 'REVIEW:', 'it\'s you.'], '#241c38', '#f5c95c', -w / 2 + 0.45, 0, Math.PI / 2);
      addPoster(['"THE CORNER', 'OFFICE"', '— corner not', 'included'], '#241c38', '#c73b6e', w / 2 - 0.45, 0, -Math.PI / 2);
      this._flicker = null;
    }
    return { w, h };
  }

  // =============== CAMERA ===============
  follow(x, z, dt) {
    const c = this.cam;
    const off = this.cam.aspect < 1 ? { y: 17.5, z: 12.5 } : { y: 13.2, z: 9.6 };
    const tx = x * 0.55, tz = z * 0.55;
    this.camTarget.x += (tx - this.camTarget.x) * Math.min(1, dt * 6);
    this.camTarget.z += (tz - this.camTarget.z) * Math.min(1, dt * 6);
    const sx = (Math.random() - 0.5) * this.shakeAmp, sy = (Math.random() - 0.5) * this.shakeAmp;
    c.position.set(this.camTarget.x + sx, off.y + sy * 0.6, this.camTarget.z + off.z + sy);
    c.lookAt(this.camTarget.x + sx * 0.5, 0.4, this.camTarget.z - 1.2);
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 9);
  }
  shake(a) { this.shakeAmp = Math.min(1.6, this.shakeAmp + a); }

  // =============== POOLS ===============
  _initPools() {
    this.parts = []; this.bones = []; this.poofs = []; this.souls = []; this.teles = []; this.projectiles = []; this.blobs = [];
    const partGeo = new THREE.TetrahedronGeometry(1);
    this._partPool = { geo: partGeo };
    for (let i = 0; i < 240; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      m.visible = false; m.scale.setScalar(0.12);
      this.scene.add(m);
      this.parts.push({ m, v: new THREE.Vector3(), life: 0, max: 1, spin: 0 });
    }
    this._bonePool = [];
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(boxGeo(0.3, 0.09, 0.09), toonMat(0xefe6d0));
      m.visible = false; this.scene.add(m);
      this._bonePool.push({ m, v: new THREE.Vector3(), life: 0, rv: rand(-8, 8) });
    }
    this._poofPool = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(sphGeo(1, 8), new THREE.MeshBasicMaterial({ color: 0xcfc4e8, transparent: true, opacity: 0.5 }));
      m.visible = false; this.scene.add(m);
      this._poofPool.push({ m, life: 0 });
    }
    this._soulPool = [];
    const soulCore = new THREE.IcosahedronGeometry(0.16);
    for (let i = 0; i < 30; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(soulCore, new THREE.MeshBasicMaterial({ color: 0x9dfcb0 }));
      g.add(core);
      const glow = new THREE.Mesh(sphGeo(0.34, 8), new THREE.MeshBasicMaterial({ color: 0x7df29b, transparent: true, opacity: 0.3 }));
      g.add(glow);
      g.visible = false; this.scene.add(g);
      this._soulPool.push({ m: g, life: 0 });
    }
    this._telePool = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 28), new THREE.MeshBasicMaterial({ color: 0xff5470, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m);
      this._telePool.push({ m, life: 0, dur: 1, r: 1 });
    }
    this._projPool = [];
    this.scene.userData.nothing = 0;
  }

  blob() {
    if (!this._blobTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d');
      const gr = x.createRadialGradient(32, 32, 4, 32, 32, 30);
      gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      this._blobTex = new THREE.CanvasTexture(c);
      this._blobGeo = new THREE.PlaneGeometry(1, 1);
      this._blobMat = new THREE.MeshBasicMaterial({ map: this._blobTex, transparent: true, depthWrite: false });
    }
    const m = new THREE.Mesh(this._blobGeo, this._blobMat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.visible = true;
    this.scene.add(m); this.blobs.push(m);
    return m;
  }
  releaseBlob(b) { this.scene.remove(b); const i = this.blobs.indexOf(b); if (i >= 0) this.blobs.splice(i, 1); }

  burst(x, y, z, { n = 8, color = 0xffffff, spread = 3, up = 4, size = 0.12, life = 0.5 } = {}) {
    for (let i = 0; i < n; i++) {
      const p = this.parts.find(p => p.life <= 0);
      if (!p) return;
      p.m.material.color.setHex(color);
      p.m.material.opacity = 1;
      p.m.visible = true;
      p.m.position.set(x, y, z);
      p.m.scale.setScalar(size * rand(0.6, 1.6));
      p.v.set(rand(-spread, spread), rand(1, up), rand(-spread, spread));
      p.life = p.max = life * rand(0.7, 1.3);
      p.spin = rand(-10, 10);
    }
  }
  bonesBurst(x, z, n = 7) {
    for (let i = 0; i < n; i++) {
      const b = this._bonePool.find(b => b.life <= 0);
      if (!b) return;
      b.m.visible = true; b.m.position.set(x, 1, z);
      b.v.set(rand(-4, 4), rand(3, 7), rand(-4, 4));
      b.life = rand(1.2, 2);
    }
  }
  poof(x, z, scale = 1, color = 0xcfc4e8) {
    const p = this._poofPool.find(p => p.life <= 0);
    if (!p) return;
    p.m.visible = true; p.m.material.color.setHex(color);
    p.m.position.set(x, 0.9 * scale, z);
    p.m.scale.setScalar(0.4);
    p.life = 0.45; p.scale = scale;
  }
  spawnSoul(x, z) {
    const s = this._soulPool.find(s => s.life <= 0);
    if (!s) return;
    s.m.visible = true;
    s.m.position.set(x, 0.5, z);
    s.life = 12;
    s.vy = rand(1.5, 3);
  }
  tele(x, z, r, dur, color = 0xff5470) {
    const t = this._telePool.find(t => t.life <= 0);
    if (!t) return null;
    t.m.visible = true; t.m.material.color.setHex(color);
    t.m.position.set(x, 0.06, z);
    t.life = t.dur = dur; t.r = r;
    return t;
  }
  swingArc(x, z, angle, arc, r, color = 0xefe6d0) {
    const geo = new THREE.RingGeometry(0.6, r, 12, 1, -arc / 2 + angle, arc);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.7, z);
    this.scene.add(m);
    this._arcs = this._arcs || [];
    this._arcs.push({ m, life: 0.16 });
  }
  // line telegraph for charges
  lineTele(x, z, angle, len, width, dur, color = 0xff5470) {
    const geo = new THREE.PlaneGeometry(len, width);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = -angle;
    m.position.set(x + Math.cos(angle) * len / 2, 0.06, z + Math.sin(angle) * len / 2);
    this.scene.add(m);
    this._lines = this._lines || [];
    this._lines.push({ m, life: dur, dur });
  }

  // =============== PROJECTILES ===============
  spawnProj(kind, x, z, angle, speed, opt = {}) {
    let m;
    if (kind === 'invoice') {
      m = new THREE.Mesh(boxGeo(0.5, 0.02, 0.36), new THREE.MeshBasicMaterial({ color: 0xefe6d0 }));
    } else if (kind === 'stapler') {
      m = new THREE.Group();
      const b = new THREE.Mesh(boxGeo(0.34, 0.22, 0.22), toonMat(0x38d9d0, { emissive: 0x1a8a86, emissiveIntensity: 0.7 })); m.add(b);
    } else if (kind === 'mug') {
      m = new THREE.Group();
      const cup = new THREE.Mesh(cylGeo(0.26, 0.2, 0.34, 8), toonMat(0x8a5a30)); m.add(cup);
    } else if (kind === 'orb') {
      m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3), new THREE.MeshBasicMaterial({ color: opt.color || 0x7df29b }));
    } else if (kind === 'darkorb') {
      m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: opt.color || 0xa06bff }));
      const glow = new THREE.Mesh(sphGeo(0.5, 8), new THREE.MeshBasicMaterial({ color: 0xa06bff, transparent: true, opacity: 0.3 }));
      m.add(glow);
    } else if (kind === 'feather') {
      m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshBasicMaterial({ color: 0xff9ecb, side: THREE.DoubleSide }));
    } else {
      m = new THREE.Mesh(sphGeo(0.2, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    }
    m.position.set(x, opt.y ?? 0.9, z);
    this.scene.add(m);
    const p = {
      m, kind, x, z, y: opt.y ?? 0.9, vy: opt.vy ?? 0, gravity: opt.gravity ?? 0, land: opt.land || null,
      vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
      from: opt.from || 'enemy', dmg: opt.dmg || 10, r: opt.r || 0.35, life: opt.life || 4,
      spin: opt.spin ?? rand(4, 9)
    };
    this.projectiles.push(p);
    return p;
  }
  killProj(p, fx = true) {
    p.dead = true;
    if (p.m) this.scene.remove(p.m);
    const i = this.projectiles.indexOf(p);
    if (i >= 0) this.projectiles.splice(i, 1);
    if (fx) this.burst(p.x, p.y, p.z, { n: 5, color: 0xefe6d0, spread: 2, up: 2, size: 0.08, life: 0.3 });
  }
  clearProjectiles() { [...this.projectiles].forEach(p => this.killProj(p, false)); }

  // =============== UPDATE ===============
  update(dt) {
    // particles
    for (const p of this.parts) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.m.visible = false; continue; }
      p.v.y -= 9 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.spin * dt; p.m.rotation.z += p.spin * 0.7 * dt;
      p.m.material.opacity = p.life / p.max;
    }
    // bones
    for (const b of this._bonePool) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) { b.m.visible = false; continue; }
      b.v.y -= 13 * dt;
      b.m.position.addScaledVector(b.v, dt);
      if (b.m.position.y < 0.06 && b.v.y < 0) { b.m.position.y = 0.06; b.v.y *= -0.35; b.v.x *= 0.7; b.v.z *= 0.7; }
      b.m.rotation.x += b.rv * dt; b.m.rotation.y += b.rv * 0.6 * dt;
    }
    // poofs
    for (const p of this._poofPool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.m.visible = false; continue; }
      const k = 1 - p.life / 0.45;
      p.m.scale.setScalar((0.4 + k * 2.6) * p.scale);
      p.m.material.opacity = 0.5 * (1 - k);
    }
    // souls
    for (const s of this._soulPool) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.m.visible = false; continue; }
      s.m.position.y = 0.45 + Math.sin(performance.now() * 0.004 + s.m.position.x * 3) * 0.12;
      s.m.rotation.y += dt * 4;
    }
    // telegraphs
    for (const t of this._telePool) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.m.visible = false; continue; }
      const k = 1 - t.life / t.dur;
      t.m.scale.setScalar(Math.max(0.01, t.r * k));
      t.m.material.opacity = 0.25 + Math.sin(k * Math.PI) * 0.45;
    }
    // swing arcs
    if (this._arcs) for (let i = this._arcs.length - 1; i >= 0; i--) {
      const a = this._arcs[i]; a.life -= dt;
      a.m.material.opacity = Math.max(0, a.life / 0.16) * 0.55;
      if (a.life <= 0) { this.scene.remove(a.m); a.m.geometry.dispose(); a.m.material.dispose(); this._arcs.splice(i, 1); }
    }
    // line telegraphs
    if (this._lines) for (let i = this._lines.length - 1; i >= 0; i--) {
      const l = this._lines[i]; l.life -= dt;
      l.m.material.opacity = 0.2 + Math.max(0, l.life / l.dur) * 0.25 * (Math.sin(performance.now() * 0.02) > 0 ? 1.6 : 0.7);
      if (l.life <= 0) { this.scene.remove(l.m); l.m.geometry.dispose(); l.m.material.dispose(); this._lines.splice(i, 1); }
    }
    // projectiles motion
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) { this.killProj(p, false); continue; }
      if (p.gravity) {
        p.vy -= p.gravity * dt;
        p.y += p.vy * dt;
        if (p.land && p.y <= 0.1) { p.land(p); this.killProj(p, false); continue; }
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.m.position.set(p.x, p.y, p.z);
      p.m.rotation.y += p.spin * dt; p.m.rotation.z += p.spin * 0.4 * dt;
      // arena bounds
      const { w, h } = this.arenaDim;
      if (Math.abs(p.x) > w / 2 + 0.6 || Math.abs(p.z) > h / 2 + 0.6) {
        if (p.land) { p.land(p); }
        this.killProj(p, false); continue;
      }
    }
    // ambient flicker + candles
    if (this._flicker && this._flicker.light) this._flicker.light.intensity = 9 + Math.sin(this._t * 17) * 1.6 + rand(-0.6, 0.6);
    if (this._candles) for (const f of this._candles) f.scale.setScalar(0.9 + Math.sin(this._t * 9 + f.position.x) * 0.18);
    // lightning on the office floor
    if (this.scene.background && this.arena && this.arenaDim.lightning) {
      this.lightningT -= dt;
      if (this.lightningT <= 0) { this.lightning = 0.6; this.lightningT = rand(2.5, 7); }
      if (this.lightning > 0) {
        this.lightning -= dt * 1.7;
        const k = Math.max(0, this.lightning) * (Math.random() < 0.5 ? 1 : 0.5);
        this.scene.background.setHex(THEMES.office.fog).lerp(new THREE.Color(0x8a7cff), k);
      }
    }
    this._t += dt;
  }

  enableLightning(on) { if (this.arenaDim) this.arenaDim.lightning = on; }

  render() {
    this.renderer.render(this.mode === 'title' ? this.titleScene : this.scene, this.cam);
  }
}
