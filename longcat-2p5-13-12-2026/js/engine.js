// engine.js — rendering, input, audio, particles, tweens, text planes
import * as THREE from '../lib/three.module.js';

export const $ = id => document.getElementById(id);

export const U = {
  rand: (a, b) => a + Math.random() * (b - a),
  randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: arr => arr[Math.floor(Math.random() * arr.length)],
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp: (a, b, t) => a + (b - a) * t,
  damp: (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)),
  easeOut: t => 1 - Math.pow(1 - t, 3),
  easeIn: t => t * t * t,
  easeInOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  easeOutBack: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

// ---------------------------------------------------------------- audio
export const Audio = {
  ctx: null, master: null, sfxBus: null, musBus: null,
  muted: false, ready: false,
  music: { mode: null, step: 0, timer: 0, bpm: 100 },

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = .55; this.sfxBus.connect(this.master);
      this.musBus = this.ctx.createGain(); this.musBus.gain.value = .16; this.musBus.connect(this.master);
      this.ready = true;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .02);
  },
  tone(freq, dur, o = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + (o.delay || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.vol || .2, t + (o.attack || .008));
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    osc.connect(g); g.connect(o.bus || this.sfxBus);
    osc.start(t); osc.stop(t + dur + .05);
  },
  noise(dur, o = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + (o.delay || 0);
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 1200, t);
    if (o.slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(o.vol || .2, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t);
  },
  sfx(name, opt = {}) {
    if (!this.ready) return;
    const p = opt.pitch || 1;
    const T = (f, d, o) => this.tone(f * p, d, o);
    const N = (d, o) => this.noise(d, o);
    switch (name) {
      case 'click': T(880, .06, { type: 'square', vol: .08 }); break;
      case 'hover': T(1320, .04, { type: 'sine', vol: .04 }); break;
      case 'type': T(1900 + Math.random() * 500, .025, { type: 'square', vol: .03 }); break;
      case 'good': T(660, .09, { type: 'triangle', vol: .16 }); T(990, .12, { type: 'triangle', vol: .14, delay: .07 }); break;
      case 'great': [523, 659, 784, 1046].forEach((f, i) => T(f, .16, { type: 'triangle', vol: .15, delay: i * .07 })); break;
      case 'bad': T(220, .18, { type: 'sawtooth', vol: .14, slide: 110 }); T(160, .22, { type: 'sawtooth', vol: .1, delay: .08, slide: 70 }); break;
      case 'stamp': N(.12, { vol: .3, freq: 900 }); T(140, .15, { type: 'sine', vol: .25, slide: 60 }); break;
      case 'portal': T(440, .25, { type: 'sine', vol: .15, slide: 1320 }); T(660, .2, { type: 'sine', vol: .08, delay: .05, slide: 1760 }); break;
      case 'whoosh': N(.3, { vol: .16, freq: 600, slide: 2400 }); break;
      case 'laser': T(1200, .12, { type: 'square', vol: .09, slide: 300 }); break;
      case 'hit': N(.1, { vol: .2, freq: 2000 }); T(300, .1, { type: 'square', vol: .1, slide: 120 }); break;
      case 'boom': N(.6, { vol: .4, freq: 900, slide: 90 }); T(90, .5, { type: 'sine', vol: .35, slide: 40 }); break;
      case 'alarm': for (let i = 0; i < 3; i++) { T(880, .12, { type: 'square', vol: .1, delay: i * .22 }); T(660, .12, { type: 'square', vol: .1, delay: i * .22 + .11 }); } break;
      case 'coin': T(1046, .07, { type: 'square', vol: .1 }); T(1568, .14, { type: 'square', vol: .09, delay: .06 }); break;
      case 'seal': T(180, .4, { type: 'sine', vol: .3, slide: 90 }); N(.3, { vol: .2, freq: 500 }); break;
      case 'choir': [261, 329, 392, 523].forEach((f, i) => T(f, .8, { type: 'sine', vol: .06, delay: i * .05, attack: .2 })); break;
      case 'thunder': N(1.1, { vol: .4, freq: 400, slide: 60 }); break;
      case 'pop': T(500, .05, { type: 'sine', vol: .12, slide: 900 }); break;
      case 'splat': N(.18, { vol: .25, freq: 1400, slide: 300 }); break;
      case 'step': T(200 + Math.random() * 60, .05, { type: 'sine', vol: .06 }); break;
      case 'caught': T(392, .15, { type: 'sawtooth', vol: .16 }); T(311, .2, { type: 'sawtooth', vol: .16, delay: .14 }); T(233, .35, { type: 'sawtooth', vol: .16, delay: .28 }); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => T(f, .3, { type: 'triangle', vol: .14, delay: i * .1 })); break;
      case 'lose': [392, 370, 349, 311].forEach((f, i) => T(f, .4, { type: 'sawtooth', vol: .1, delay: i * .22 })); break;
      case 'deal': T(523, .12, { type: 'triangle', vol: .14 }); T(784, .12, { type: 'triangle', vol: .14, delay: .09 }); T(1046, .25, { type: 'triangle', vol: .14, delay: .18 }); break;
      case 'nope': T(196, .2, { type: 'square', vol: .12 }); T(185, .3, { type: 'square', vol: .12, delay: .12 }); break;
      case 'sunhit': T(1567, .1, { type: 'triangle', vol: .14 }); T(2093, .14, { type: 'triangle', vol: .1, delay: .05 }); break;
      case 'flare': N(.4, { vol: .25, freq: 3000, slide: 500 }); break;
    }
  },
  setMusic(mode, bpm = 100) { this.music.mode = mode; this.music.bpm = bpm; this.music.step = 0; this.music.timer = 0; },
  update(dt) {
    if (!this.ready || !this.music.mode || this.muted) return;
    this.music.timer -= dt;
    if (this.music.timer > 0) return;
    const spb = 60 / this.music.bpm / 2; // eighth notes
    this.music.timer += spb;
    const s = this.music.step++;
    const M = this.music;
    const play = (f, d, type, vol) => this.tone(f, d, { type, vol, bus: this.musBus, attack: .01 });
    const modes = {
      title: { bass: [110, 0, 110, 0, 87.3, 0, 98, 0], arp: [440, 523, 659, 523, 440, 523, 659, 784] },
      office: { bass: [130.8, 0, 0, 130.8, 98, 0, 0, 98], arp: [523, 0, 659, 0, 587, 0, 523, 0] },
      tension: { bass: [82.4, 82.4, 0, 82.4, 77.8, 0, 87.3, 0], arp: [329, 0, 311, 0, 329, 0, 392, 0] },
      hell: { bass: [65.4, 0, 65.4, 69.3, 65.4, 0, 73.4, 0], arp: [261, 311, 261, 349, 261, 311, 392, 349] },
      finale: { bass: [98, 0, 110, 0, 87.3, 0, 130.8, 0], arp: [392, 494, 587, 740, 587, 494, 392, 370] },
      raid: { bass: [73.4, 73.4, 0, 73.4, 82.4, 0, 69.3, 0], arp: [293, 370, 440, 370, 587, 440, 370, 293] },
    };
    const m = modes[M.mode];
    if (!m) return;
    if (m.bass[s % 8]) play(m.bass[s % 8], spb * 1.8, 'triangle', .5);
    if (m.arp[s % 8] && s % 2 === 0) play(m.arp[s % 8], spb * 1.4, 'sine', .3);
  },
};

// ---------------------------------------------------------------- particles
export class Particles {
  constructor(scene, max = 900) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxlife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.baseCol = new Float32Array(max * 3);
    this.head = 0;
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -9999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({ size: .16, vertexColors: true, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this._c = new THREE.Color();
  }
  spawn(x, y, z, o = {}) {
    const n = o.n || 10;
    this._c.set(o.color === undefined ? 0xffd76a : o.color);
    const c2 = o.color2 === undefined ? null : new THREE.Color(o.color2);
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (this.head + 1) % this.max;
      const i3 = i * 3;
      this.pos[i3] = x + U.rand(-.05, .05); this.pos[i3 + 1] = y + U.rand(-.05, .05); this.pos[i3 + 2] = z + U.rand(-.05, .05);
      const sp = (o.speed || 2.2) * U.rand(.4, 1.1);
      let dx = U.rand(-1, 1), dy = U.rand(-1, 1), dz = U.rand(-1, 1);
      if (o.dir) { dx = o.dir.x + dx * (o.spread ?? .5); dy = o.dir.y + dy * (o.spread ?? .5); dz = o.dir.z + dz * (o.spread ?? .5); }
      const L = Math.hypot(dx, dy, dz) || 1;
      this.vel[i3] = dx / L * sp; this.vel[i3 + 1] = dy / L * sp + (o.up || 0); this.vel[i3 + 2] = dz / L * sp;
      const c = (c2 && Math.random() < .5) ? c2 : this._c;
      this.baseCol[i3] = c.r; this.baseCol[i3 + 1] = c.g; this.baseCol[i3 + 2] = c.b;
      this.life[i] = this.maxlife[i] = (o.life || .7) * U.rand(.6, 1.2);
      this.grav[i] = o.grav ?? 3;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const i3 = i * 3;
      if (this.life[i] <= 0) { this.pos[i3 + 1] = -9999; this.col[i3] = this.col[i3 + 1] = this.col[i3 + 2] = 0; continue; }
      this.vel[i3 + 1] -= this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const k = this.life[i] / this.maxlife[i];
      this.col[i3] = this.baseCol[i3] * k; this.col[i3 + 1] = this.baseCol[i3 + 1] * k; this.col[i3 + 2] = this.baseCol[i3 + 2] * k;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- text planes
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapText(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
export function makeTextPlane(o = {}) {
  const w = o.w || 2.4, h = o.h || 1.2;
  const cw = o.canvasW || 512, ch = o.canvasH || 256;
  const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 4;
  function redraw(lines, opt = {}) {
    ctx.clearRect(0, 0, cw, ch);
    if (opt.bg !== null) {
      ctx.fillStyle = opt.bg || 'rgba(12,10,30,.85)';
      roundRect(ctx, 4, 4, cw - 8, ch - 8, opt.radius ?? 26); ctx.fill();
      if (opt.border) { ctx.strokeStyle = opt.border; ctx.lineWidth = 6; ctx.stroke(); }
    }
    const size = opt.size || 44;
    ctx.font = `${opt.weight || 800} ${size}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = opt.align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = opt.fg || '#fff';
    const arr = Array.isArray(lines) ? lines : [lines];
    const lh = size * 1.2;
    const total = arr.length * lh;
    let y = ch / 2 - total / 2 + lh / 2 - (opt.dy || 0);
    for (const ln of arr) { ctx.fillText(ln, cw / 2, y); y += lh; }
    if (opt.sub) {
      ctx.font = `600 ${(opt.subSize || 30)}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
      ctx.fillStyle = opt.subColor || '#b9b3d9';
      ctx.fillText(opt.sub, cw / 2, ch - (opt.subY || 44));
    }
    tex.needsUpdate = true;
  }
  redraw(o.lines || o.text || '', o);
  mesh.userData.redraw = redraw;
  return mesh;
}

// ---------------------------------------------------------------- input
export const Input = {
  x: 0, y: 0, down: false, justDown: false, justUp: false, downX: 0, downY: 0,
  keys: new Set(), justKeys: new Set(),
  pointers: new Map(),
  init(el) {
    const setPos = e => { this.x = e.clientX; this.y = e.clientY; };
    el.addEventListener('pointerdown', e => {
      Audio.ensure();
      setPos(e); this.down = true; this.justDown = true; this.downX = e.clientX; this.downY = e.clientY;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, down: true, t: performance.now() });
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      setPos(e);
      const p = this.pointers.get(e.pointerId);
      if (p) { p.x = e.clientX; p.y = e.clientY; }
    });
    const up = e => {
      setPos(e); this.down = false; this.justUp = true;
      const p = this.pointers.get(e.pointerId);
      if (p) { p.down = false; p.x = e.clientX; p.y = e.clientY; }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys.add(e.code); this.justKeys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.down = false; });
  },
  key(c) { return this.keys.has(c); },
  pressed(c) { return this.justKeys.has(c); },
  endFrame() { this.justDown = false; this.justUp = false; this.justKeys.clear(); },
};

// ---------------------------------------------------------------- engine
export const E = {
  renderer: null, scene: null, camera: null, canvas: null,
  tickers: [], tweens: [], particles: null,
  shakeAmp: 0, shakeT: 0, time: 0,
  camHome: { pos: new THREE.Vector3(0, 0, 8), look: new THREE.Vector3(0, 0, 0) },
  _look: new THREE.Vector3(0, 0, 0),
  camFree: false,
  bg: new THREE.Color(0x0b0a1a),

  init(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: innerWidth > 560, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, .1, 400);
    this.camera.position.copy(this.camHome.pos);
    this.particles = new Particles(this.scene);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    Input.init(canvas);
    const loop = (t) => {
      requestAnimationFrame(loop);
      const dt = Math.min(.05, this.clockDelta(t));
      this.time += dt;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      Input.endFrame();
    };
    requestAnimationFrame(loop);
  },
  clockDelta(t) {
    if (!this._last) this._last = t;
    const dt = (t - this._last) / 1000; this._last = t;
    return dt;
  },
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  },
  aspect() { return this.camera.aspect; },
  distForHeight(h, fov) {
    const f = fov || this.camera.fov * Math.PI / 180;
    return (h / 2) / Math.tan(f / 2);
  },
  setScene(group) {
    const keep = this.particles ? this.particles.points : null;
    while (this.scene.children.length) {
      const c = this.scene.children[0];
      this.scene.remove(c);
      if (c !== keep) this.disposeObj(c);
    }
    this.tweens.length = 0;
    this.scene.add(group);
    if (keep && !keep.parent) this.scene.add(keep);
  },
  disposeObj(o) {
    o.traverse ? o.traverse(n => {
      if (n.geometry) n.geometry.dispose();
      if (n.material) {
        (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    }) : null;
  },
  setBg(color, fog) {
    this.bg.set(color);
    this.scene.background = new THREE.Color(color);
    if (fog) { this.scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]); }
    else this.scene.fog = null;
  },
  addTicker(fn) { this.tickers.push(fn); return () => { const i = this.tickers.indexOf(fn); if (i >= 0) this.tickers.splice(i, 1); }; },
  onTick(fn) { return this.addTicker(fn); },
  tween(o) {
    // {dur, ease, update(k), done, delay}
    o.t = -(o.delay || 0); o.dead = false;
    this.tweens.push(o);
    return o;
  },
  wait(sec) {
    return new Promise(res => { this.tween({ dur: sec, update() { }, done: res }); });
  },
  until(fn) {
    return new Promise(res => {
      let h;
      h = this.addTicker(() => { if (fn()) { h && h(); res(); return true; } return false; });
    });
  },
  shake(amp, dur) { this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeT = Math.max(this.shakeT, dur); },
  camTo(pos, look, dur = .8, ease = U.easeInOut) {
    const p0 = this.camera.position.clone(), l0 = this._look.clone();
    const p1 = new THREE.Vector3(...pos), l1 = new THREE.Vector3(...look);
    this.tween({
      dur, ease,
      update: k => {
        this.camera.position.lerpVectors(p0, p1, k);
        this._look.lerpVectors(l0, l1, k);
      },
      done: () => { this.camHome.pos.copy(p1); this.camHome.look.copy(l1); }
    });
  },
  sparkle(pos, color, n = 12, opt = {}) { this.particles.spawn(pos.x, pos.y, pos.z, { color, n, ...opt }); },
  update(dt) {
    Audio.update(dt);
    this.particles.update(dt);
    for (let i = this.tickers.length - 1; i >= 0; i--) {
      if (this.tickers[i](dt) === true) this.tickers.splice(i, 1);
    }
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      if (tw.t < 0) continue;
      const k = Math.min(1, tw.t / tw.dur);
      tw.update && tw.update((tw.ease || U.easeInOut)(k), k);
      if (k >= 1) { this.tweens.splice(i, 1); tw.done && tw.done(); }
    }
    // camera shake
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.min(1, this.shakeT * 3);
      this.camera.position.x += U.rand(-a, a) * .1;
      this.camera.position.y += U.rand(-a, a) * .1;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    if (!this.camFree) this.camera.lookAt(this._look);
  },
};

// random 3D helpers for chapters
export function camScaleFor(aspect, target = 1.5, max = 2.6) {
  return U.clamp(target / aspect, 1, max);
}
export function cloudMesh(w = 3, color = 0xffffff, opacity = .92) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, transparent: true, opacity });
  const n = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const s = U.rand(.5, 1.1) * (w / 3);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), mat);
    m.position.set(U.rand(-w * .45, w * .45), U.rand(-.2, .25), U.rand(-w * .2, w * .2));
    m.scale.y = .55;
    g.add(m);
  }
  return g;
}
export function starField(n = 400, spread = 120, y = -10) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = U.rand(-spread, spread);
    pos[i * 3 + 1] = U.rand(y, spread * .6);
    pos[i * 3 + 2] = U.rand(-spread, -10);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xbfd8ff, size: .35, sizeAttenuation: true, transparent: true, opacity: .9 });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}
export function glowTexture() {
  if (glowTexture._t) return glowTexture._t;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(.35, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  glowTexture._t = t;
  return t;
}
export function glowSprite(color, size = 2) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}
export function box(w, h, d, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? .8, metalness: opts.metal ?? 0, flatShading: true, emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 1, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1 }));
  return m;
}
export function cyl(rt, rb, h, color, seg = 12, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg),
    new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? .6, metalness: opts.metal ?? .1, flatShading: true, emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 1, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1 }));
  return m;
}
export function sph(r, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, opts.seg || 18, opts.seg || 14),
    new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? .5, metalness: opts.metal ?? 0, flatShading: true, emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 1, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1 }));
  return m;
}
