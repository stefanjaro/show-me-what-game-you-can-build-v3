/* =========================================================================
   COO-COO 2026 — HUD, dialogue, portraits, menus
   ========================================================================= */
import { $, clamp01, rand, chance } from './core.js';
import { audio } from './audio.js';

/* ------------------------------------------------------------ portraits -- */
function bg(ctx, a, b) {
  const g = ctx.createLinearGradient(0, 0, 0, 180);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 180, 180);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 14; i++) ctx.fillRect(rand(0, 180), rand(0, 180), 3, 3);
}
function ell(ctx, x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function poly(ctx, pts, fill) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function glint(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); }

const FACE = {
  sircoo(c, mood) {
    bg(c, '#ff3ea5', '#5c1560');
    ell(c, 90, 118, 62, 56, '#6b7794');
    ell(c, 90, 96, 56, 54, '#93a1bd');
    ell(c, 90, 112, 44, 40, '#c9d3e6');
    // cere
    ell(c, 90, 118, 17, 11, '#f0f2f7');
    // beak
    poly(c, [[76, 124], [104, 124], [90, 156]], '#ffa62b');
    poly(c, [[78, 130], [102, 130], [90, 140]], '#e08a12');
    // eyes
    for (const s of [-1, 1]) {
      ell(c, 90 + 24 * s, 94, 13, 14, '#fff');
      ell(c, 90 + 25 * s, 95, 7.5, 8.5, '#14121f');
      glint(c, 90 + 27 * s, 91, 3);
    }
    // brows
    c.strokeStyle = '#3b4360'; c.lineWidth = 7; c.lineCap = 'round';
    const tilt = mood === 'angry' ? 9 : mood === 'sad' ? -7 : 3;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(90 + 36 * s, 76 - tilt * .4);
      c.lineTo(90 + 12 * s, 80 + tilt * .5);
      c.stroke();
    }
    if (mood === 'crazy') { c.strokeStyle = '#37f7ff'; c.lineWidth = 4; c.beginPath(); c.arc(90, 95, 74, 0, Math.PI * 2); c.stroke(); }
  },
  nuts(c, mood) {
    bg(c, '#37f7ff', '#0a5b6b');
    // tail
    ell(c, 150, 120, 42, 56, '#9e6033');
    ell(c, 150, 118, 26, 40, '#c98a4f');
    // ears
    for (const s of [-1, 1]) poly(c, [[90 + 34 * s, 66], [90 + 52 * s, 26], [90 + 20 * s, 52]], '#b5713d');
    ell(c, 90, 100, 50, 52, '#b5713d');
    ell(c, 90, 116, 30, 30, '#e2c39b');
    ell(c, 90, 92, 15, 13, '#e2c39b');
    ell(c, 90, 88, 7, 6, '#5a3216');
    for (const s of [-1, 1]) { ell(c, 90 + 24 * s, 84, 11, 12, '#fff'); ell(c, 90 + 25 * s, 85, 6, 7, '#14121f'); glint(c, 90 + 27 * s, 81, 2.5); }
    // teeth
    c.fillStyle = '#fff'; c.fillRect(82, 124, 7, 14); c.fillRect(91, 124, 7, 14);
    c.strokeStyle = '#c9b393'; c.lineWidth = 1.5; c.strokeRect(82, 124, 7, 14); c.strokeRect(91, 124, 7, 14);
    c.strokeStyle = '#7a4a22'; c.lineWidth = 5; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(90 + 40 * s, 68); c.lineTo(90 + 48 * s, 44); c.stroke(); }
    if (mood === 'angry') { c.strokeStyle = '#5a3216'; c.lineWidth = 6; c.beginPath(); c.moveTo(64, 70); c.lineTo(84, 78); c.moveTo(116, 70); c.lineTo(96, 78); c.stroke(); }
  },
  cluck(c, mood) {
    bg(c, '#ff4d5e', '#5c0d18');
    // hat
    c.fillStyle = '#15131f'; c.fillRect(52, 18, 76, 40); c.fillRect(34, 54, 112, 12);
    c.fillStyle = '#ffd166'; c.fillRect(52, 46, 76, 7);
    ell(c, 90, 108, 54, 52, '#fff6e8');
    // comb
    for (const x of [66, 90, 114]) ell(c, x, 60 - (x === 90 ? 8 : 0), 13, 15, '#ff3b5c');
    // eyes
    for (const s of [-1, 1]) {
      ell(c, 90 + 24 * s, 100, 13, 13, '#fff');
      ell(c, 90 + 25 * s, 101, 6, 7, '#14121f');
      glint(c, 90 + 27 * s, 97, 2.5);
    }
    // monocle
    c.strokeStyle = '#ffd166'; c.lineWidth = 4;
    c.beginPath(); c.arc(90 + 24, 100, 20, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(114, 118); c.lineTo(124, 150); c.stroke();
    // brows
    c.strokeStyle = '#c9b393'; c.lineWidth = 7; c.lineCap = 'round';
    const t = mood === 'angry' ? 12 : mood === 'smug' ? -6 : 4;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(90 + 38 * s, 84 - t * .3); c.lineTo(90 + 12 * s, 86 + t * .5); c.stroke(); }
    // beak
    poly(c, [[72, 116], [108, 116], [90, 148]], '#ffb300');
    poly(c, [[74, 126], [106, 126], [90, 134]], '#e09400');
    // wattle
    ell(c, 78, 146, 10, 14, '#ff6b7a'); ell(c, 102, 146, 10, 14, '#ff6b7a');
    if (mood === 'smug') { c.strokeStyle = '#e0a000'; c.lineWidth = 5; c.beginPath(); c.arc(90, 132, 22, .2, Math.PI - .2); c.stroke(); }
  },
  kid(c, mood) {
    bg(c, '#3a0a14', '#000');
    ell(c, 60, 140, 46, 40, '#5c3a22');
    ell(c, 90, 104, 54, 54, '#ffcfa8');
    // hair
    ell(c, 90, 66, 56, 34, '#6b4423');
    for (let i = 0; i < 6; i++) poly(c, [[44 + i * 18, 76], [53 + i * 18, 56], [62 + i * 18, 76]], '#6b4423');
    // huge eyes
    for (const s of [-1, 1]) {
      ell(c, 90 + 24 * s, 100, 18, 19, '#fff');
      ell(c, 90 + 24 * s, 102, 9, 10, '#14121f');
      glint(c, 90 + 27 * s, 97, 3.5);
      c.fillStyle = 'rgba(255,45,85,.55)';
      c.beginPath(); c.arc(90 + 24 * s, 102, 18, 0, Math.PI * 2); c.fill();
    }
    // grin
    c.fillStyle = '#7a2233';
    c.beginPath(); c.arc(90, 132, 26, 0, Math.PI); c.fill();
    c.fillStyle = '#fff';
    c.fillRect(68, 132, 44, 8);
    c.strokeStyle = '#5a1522'; c.lineWidth = 3;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(68 + i * 7.3, 132); c.lineTo(68 + i * 7.3, 140); c.stroke(); }
    // balloon
    c.fillStyle = '#ff2d55'; c.beginPath(); c.arc(150, 46, 26, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(143, 38, 10, Math.PI, Math.PI * 1.6); c.stroke();
    c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(150, 72); c.quadraticCurveTo(140, 110, 156, 150); c.stroke();
  },
  owl(c, mood) {
    bg(c, '#ffd166', '#7a4a00');
    ell(c, 90, 104, 58, 54, '#a5763f');
    ell(c, 90, 118, 44, 40, '#e0c9a0');
    for (const s of [-1, 1]) {
      ell(c, 90 + 26 * s, 94, 24, 24, '#fff');
      ell(c, 90 + 26 * s, 95, 11, 12, '#14121f');
      glint(c, 90 + 29 * s, 90, 4);
      c.strokeStyle = '#2b2b3d'; c.lineWidth = 4;
      c.beginPath(); c.arc(90 + 26 * s, 94, 24, 0, Math.PI * 2); c.stroke();
    }
    c.strokeStyle = '#2b2b3d'; c.lineWidth = 4; c.beginPath(); c.moveTo(90 - 2, 94); c.lineTo(90 + 2, 94); c.stroke();
    poly(c, [[78, 116], [102, 116], [90, 140]], '#ffb300');
    for (const s of [-1, 1]) poly(c, [[90 + 54 * s, 74], [90 + 66 * s, 48], [90 + 34 * s, 62]], '#a5763f');
    if (mood === 'angry') { c.strokeStyle = '#5a3a12'; c.lineWidth = 6; c.beginPath(); c.moveTo(62, 74); c.lineTo(84, 84); c.moveTo(118, 74); c.lineTo(96, 84); c.stroke(); }
    // bowtie
    poly(c, [[90, 154], [66, 144], [66, 166]], '#ff3ea5');
    poly(c, [[90, 154], [114, 144], [114, 166]], '#ff3ea5');
  },
  weasel(c, mood) {
    bg(c, '#8bff3f', '#1d5a0a');
    ell(c, 90, 110, 48, 46, '#c9a06a');
    ell(c, 90, 132, 30, 34, '#c9a06a');
    ell(c, 90, 144, 24, 20, '#f0e0c0');
    ell(c, 90, 140, 9, 7, '#2b2b3d');
    for (const s of [-1, 1]) { ell(c, 90 + 22 * s, 100, 11, 12, '#fff'); ell(c, 90 + 23 * s, 101, 5.5, 6.5, '#14121f'); }
    for (const s of [-1, 1]) ell(c, 90 + 34 * s, 74, 13, 13, '#a5763f');
    c.strokeStyle = '#7a4a1a'; c.lineWidth = 3;
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(90 + 16 * s, 146 + i * 5); c.lineTo(90 + 52 * s, 140 + i * 8); c.stroke(); }
    // mic
    c.fillStyle = '#333'; c.fillRect(132, 96, 12, 54);
    ell(c, 138, 92, 15, 17, '#8f9ab0');
    c.fillStyle = '#ff3ea5'; c.fillRect(134, 146, 20, 14);
    if (mood === 'smug') { c.strokeStyle = '#5a3a12'; c.lineWidth = 5; c.beginPath(); c.arc(90, 138, 18, .1, Math.PI - .1); c.stroke(); }
  }
};

const NAMES = {
  sircoo: ['SIR COO', '#37f7ff'],
  nuts: ['NUTS, MANAGER', '#8bff3f'],
  cluck: ['CHAIRMAN CLUCKINGTON', '#ff4d5e'],
  kid: ['???', '#ff2d55'],
  owl: ['MODERATOR BRENDA', '#ffd166'],
  weasel: ['CHASED BY A WEASEL', '#8bff3f'],
  narrator: ['ANNOUNCER', '#ff3ea5']
};

/* ------------------------------------------------------------------ UI -- */
export class UI {
  constructor() {
    this.el = {
      hud: $('#hud'), hearts: $('#hearts'), objective: $('#objective'), score: $('#score'),
      bossbar: $('#bossbar'), bossname: $('#bossname'), bossfill: $('#bossfill'),
      combo: $('#combo'), warn: $('#warn'),
      ab1: $('#ab1'), ab2: $('#ab2'), ab1f: $('#ab1f'), ab2f: $('#ab2f'),
      ab1l: document.querySelector('#ab1 .ablab'), ab2l: document.querySelector('#ab2 .ablab'),
      dialog: $('#dialog'), speaker: $('#speaker'), line: $('#line'), portrait: $('#portrait'),
      hint: $('#dialog-hint'),
      banner: $('#banner'), bnum: $('#banner-num'), btitle: $('#banner-title'), bsub: $('#banner-sub'),
      floaters: $('#floaters'), fade: $('#fade'), flash: $('#flash'),
      title: $('#title'), menu: $('#menu'), controls: $('#controls'), pause: $('#pause'),
      stats: $('#stats'), statsH: $('#stats-h'), statsP: $('#stats-p'), statsGrid: $('#stats-grid'),
      loading: $('#loading'), loadFill: $('#load-fill'), loadTip: $('#load-tip')
    };
    this.pctx = this.el.portrait.getContext('2d');
    this.floatList = [];
    this.typing = null;
    this._dialogResolve = null;
    this._bannerResolve = null;
    this._warnT = 0;
    this._maxHearts = 5;
    this._hearts = -1;
  }

  /* ---------- loading ---------- */
  setLoad(p, tip) {
    this.el.loadFill.style.width = Math.round(clamp01(p) * 100) + '%';
    if (tip) this.el.loadTip.textContent = tip;
  }
  hideLoading() { this.el.loading.classList.add('out'); setTimeout(() => this.el.loading.style.display = 'none', 600); }

  /* ---------- screens ---------- */
  show(id) { const e = $('#' + id); if (e) e.classList.remove('hidden'); }
  hide(id) { const e = $('#' + id); if (e) e.classList.add('hidden'); }
  hideAllScreens() { ['title', 'controls', 'pause', 'stats'].forEach(s => this.hide(s)); }

  buildMenu(items) {
    const m = this.el.menu; m.innerHTML = '';
    items.forEach(it => {
      const b = document.createElement('button');
      b.className = 'btn ' + (it.cls || '');
      b.textContent = it.label;
      b.addEventListener('click', () => { audio.sfx('uiBig'); it.cb(b); });
      m.appendChild(b);
    });
  }

  /* ---------- hud ---------- */
  showHud(v) { this.el.hud.classList.toggle('hidden', !v); }
  hearts(n, max = 5) {
    if (n === this._hearts && max === this._maxHearts) return;
    const changed = n !== this._hearts;
    this._hearts = n; this._maxHearts = max;
    let html = '';
    for (let i = 0; i < max; i++) html += `<span class="h${i >= n ? ' off' : ''}${changed && i === Math.max(n, this._prevN ?? n) ? ' pop' : ''}">❤️</span>`;
    this._prevN = n;
    this.el.hearts.innerHTML = html;
  }
  setObjective(html) { if (this.el.objective.innerHTML !== html) this.el.objective.innerHTML = html; }
  setScore(html) { if (this.el.score.innerHTML !== html) this.el.score.innerHTML = html; }
  showBoss(name) { this.el.bossbar.classList.remove('hidden'); this.el.bossname.textContent = name; this.el.bossfill.style.width = '100%'; }
  bossHp(f) { this.el.bossfill.style.width = (clamp01(f) * 100).toFixed(1) + '%'; }
  hideBoss() { this.el.bossbar.classList.add('hidden'); }

  ability(slot, { label, icon, fill = 1, ready = true }) {
    const wrap = slot === 1 ? this.el.ab1 : this.el.ab2;
    const fillEl = slot === 1 ? this.el.ab1f : this.el.ab2f;
    const lab = slot === 1 ? this.el.ab1l : this.el.ab2l;
    if (label && lab.textContent !== label) lab.textContent = label;
    if (icon) { const i = wrap.querySelector('.abico'); if (i.textContent !== icon) i.textContent = icon; }
    fillEl.style.height = (clamp01(fill) * 100) + '%';
    wrap.classList.toggle('ready', ready);
    wrap.classList.toggle('cool', !ready);
  }

  warn(text, dur = 2) {
    const w = this.el.warn;
    w.textContent = text; w.classList.remove('hidden');
    w.style.animation = 'none'; void w.offsetWidth; w.style.animation = '';
    this._warnT = dur;
  }

  combo(text) {
    const c = this.el.combo;
    c.textContent = text; c.classList.remove('hidden', 'show'); void c.offsetWidth; c.classList.add('show');
    clearTimeout(this._comboT);
    this._comboT = setTimeout(() => c.classList.add('hidden'), 1200);
  }

  /* ---------- floating world text ---------- */
  float(worldPos, camera, text, color = '#ffd166', size = 1) {
    if (!worldPos || !camera) return;
    const v = worldPos.clone ? worldPos.clone() : worldPos;
    const p = v.clone().project(camera);
    if (p.z > 1) return;
    const x = (p.x * .5 + .5) * window.innerWidth;
    const y = (-p.y * .5 + .5) * window.innerHeight;
    this.floatXY(x, y, text, color, size);
  }
  floatXY(x, y, text, color = '#ffd166', size = 1) {
    const e = document.createElement('div');
    e.className = 'float';
    e.textContent = text;
    e.style.color = color;
    e.style.left = x + 'px';
    e.style.top = y + 'px';
    e.style.fontSize = `calc(clamp(13px, 2.2vw, 24px) * ${size})`;
    this.el.floaters.appendChild(e);
    this.floatList.push({ e, x, y, t: 0, life: 1.05, vx: rand(-30, 30), vy: -70 - rand(0, 40) });
  }

  /* ---------- effects ---------- */
  flash(kind = 'hit') {
    const f = this.el.flash;
    f.className = ''; void f.offsetWidth;
    f.classList.add(kind);
    requestAnimationFrame(() => requestAnimationFrame(() => { f.className = ''; }));
  }
  fade(on) { this.el.fade.classList.toggle('on', on); }
  async fadeOut(dur = 450) { this.fade(true); await wait(dur); }
  async fadeIn(dur = 450) { this.fade(false); await wait(dur); }

  /* ---------- dialogue ---------- */
  drawPortrait(who, mood = 'happy') {
    const c = this.pctx;
    c.clearRect(0, 0, 180, 180);
    const fn = FACE[who] || FACE.sircoo;
    fn(c, mood);
  }

  dialog(lines, opts = {}) {
    return new Promise(resolve => {
      this._dialogResolve = resolve;
      this._dlgLines = lines;
      this._dlgIdx = -1;
      this._dlgOpts = opts;
      this.el.dialog.classList.remove('hidden');
      this._nextLine();
    });
  }

  get dialogOpen() { return !this.el.dialog.classList.contains('hidden'); }
  get bannerOpen() { return !this.el.banner.classList.contains('hidden'); }

  _nextLine() {
    this._dlgIdx++;
    if (this._dlgIdx >= this._dlgLines.length) {
      this.el.dialog.classList.add('hidden');
      const r = this._dialogResolve; this._dialogResolve = null;
      if (r) r();
      return;
    }
    const L = this._dlgLines[this._dlgIdx];
    const who = L.who || 'narrator';
    const [name, col] = NAMES[who] || NAMES.narrator;
    this.el.speaker.textContent = L.name || name;
    this.el.speaker.style.color = col;
    this.drawPortrait(who, L.mood || 'happy');
    this.typing = { full: L.text || '', shown: 0, t: 0, speed: opts_speed(L), done: false };
    this.el.line.innerHTML = '<span class="cursor"></span>';
    if (L.sfx) audio.sfx(L.sfx);
  }

  advanceDialog() {
    if (!this.dialogOpen) return false;
    if (this.typing && !this.typing.done) {
      this.typing.shown = this.typing.full.length;
      this.typing.done = true;
      this._renderLine();
      audio.sfx('click');
      return true;
    }
    audio.sfx('ui');
    this._nextLine();
    return true;
  }

  _renderLine() {
    const t = this.typing;
    if (!t) return;
    const txt = t.full.slice(0, Math.floor(t.shown));
    this.el.line.innerHTML = formatLine(txt) + (t.done ? '' : '<span class="cursor"></span>');
  }

  /* ---------- banner ---------- */
  banner(num, title, sub) {
    return new Promise(resolve => {
      this._bannerResolve = resolve;
      this.el.bnum.textContent = num;
      this.el.btitle.textContent = title;
      this.el.bsub.textContent = sub || '';
      this.el.banner.classList.remove('hidden', 'out');
      audio.sfx('uiBig');
      this._bannerT = 0;
    });
  }

  /* ---------- stats ---------- */
  showStats(head, para, items) {
    this.el.statsH.textContent = head;
    this.el.statsP.textContent = para;
    this.el.statsGrid.innerHTML = items.map(i =>
      `<div class="stat"><div class="sv">${i.v}</div><div class="sl">${i.l}</div></div>`).join('');
    this.show('stats');
  }

  /* ---------- per-frame ---------- */
  update(dt) {
    // typewriter
    if (this.typing) {
      const t = this.typing;
      if (!t.done) {
        t.t += dt;
        const target = Math.min(t.full.length, t.t * t.speed);
        if (target > t.shown) {
          t.shown = target;
          this._renderLine();
          if (Math.floor(t.shown) % 3 === 0) audio.sfx('typewriter', { vol: .5 });
        }
        if (t.shown >= t.full.length) { t.done = true; this._renderLine(); }
      }
    }
    // floaters
    for (let i = this.floatList.length - 1; i >= 0; i--) {
      const f = this.floatList[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { f.e.remove(); this.floatList.splice(i, 1); continue; }
      f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 90 * dt;
      f.e.style.transform = `translate(-50%,-50%) translateY(${0}px) scale(${1 + k * .25})`;
      f.e.style.left = f.x + 'px'; f.e.style.top = f.y + 'px';
      f.e.style.opacity = k > .6 ? String(1 - (k - .6) / .4) : '1';
    }
    // warn
    if (this._warnT > 0) {
      this._warnT -= dt;
      if (this._warnT <= 0) this.el.warn.classList.add('hidden');
    }
    // banner auto-close
    if (this._bannerResolve && this._bannerT !== undefined) {
      this._bannerT += dt;
      if (this._bannerT > 2.3) {
        this.el.banner.classList.add('out');
        const r = this._bannerResolve; this._bannerResolve = null; this._bannerT = undefined;
        setTimeout(() => { this.el.banner.classList.add('hidden'); this.el.banner.classList.remove('out'); }, 500);
        r();
      }
    }
  }

  dismissBanner() {
    if (this._bannerResolve) {
      this._bannerT = 99;
    }
  }
}

function opts_speed(L) { return L.speed || 54; }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function formatLine(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*(.+?)\*/g, '<em>$1</em>');
}
