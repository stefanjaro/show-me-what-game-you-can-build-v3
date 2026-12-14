// ui.js — DOM overlay: title, dialogue, HUD, meters, toasts, chapter cards, endings
import { $, U, E, Audio } from './engine.js';

export const UI = {
  busy: false,
  _dlg: null,
  _toastTimer: null,

  init() {
    E.onTick((dt) => this.update(dt));
    $('dialogue').addEventListener('pointerdown', (e) => {
      if (e.target.closest('.choice-btn')) return;
      this._advance();
    });
    $('btn-mute').addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    $('btn-mute').addEventListener('click', () => {
      Audio.ensure();
      Audio.setMuted(!Audio.muted);
      $('btn-mute').textContent = Audio.muted ? '🔇' : '🔊';
    });
  },

  // ---------- HUD ----------
  showHUD(v) { $('hud').classList.toggle('hidden', !v); },
  setChapter(title, sub = 'Heaven, Inc.') {
    $('hud-chapter').textContent = title;
    $('hud-sub').textContent = sub;
  },
  setChaos(pct) {
    $('hud-chaos').textContent = Math.round(pct) + '%';
    $('hud-chaos').style.color = pct > 66 ? '#ff5d5d' : pct > 33 ? '#ffd76a' : '#59ffa0';
  },
  setMiracles(n) { $('hud-miracles').textContent = n; },
  meter(label, v, invert = false) {
    if (label === null) { $('meter-wrap').classList.add('hidden'); return; }
    $('meter-wrap').classList.remove('hidden');
    $('meter-label').textContent = label;
    const pct = U.clamp(v * 100, 0, 100);
    $('meter-fill').style.width = pct + '%';
    const f = $('meter-fill');
    f.style.filter = invert ? `hue-rotate(${180 - pct * 1.8}deg)` : 'none';
  },
  prompt(text) {
    const p = $('prompt');
    if (!text) { p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    p.textContent = text;
  },
  toast(text, dur = 2200) {
    const t = $('toast');
    t.classList.remove('hidden');
    t.textContent = text;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), dur);
  },

  // ---------- chapter card ----------
  chapterCard(kicker, title, sub, hold = 1900) {
    return new Promise(res => {
      $('cc-kicker').textContent = kicker;
      $('cc-title').textContent = title;
      $('cc-sub').textContent = sub;
      const c = $('chaptercard');
      c.classList.remove('hidden');
      c.style.animation = 'none'; void c.offsetWidth; c.style.animation = 'toast-in .3s ease-out';
      Audio.sfx('choir');
      setTimeout(() => {
        c.classList.add('hidden');
        res();
      }, hold);
    });
  },

  // ---------- fade ----------
  fadeThrough(fn) {
    const f = $('fade');
    f.classList.add('on');
    return new Promise(res => setTimeout(() => {
      fn && fn();
      setTimeout(() => { f.classList.remove('on'); res(); }, 90);
    }, 480));
  },

  // ---------- dialogue ----------
  say(lines, opts = {}) {
    return new Promise(res => {
      const box = $('dialogue');
      box.classList.remove('hidden');
      $('dlg-choices').classList.add('hidden');
      $('dlg-choices').innerHTML = '';
      this.busy = true;
      this._dlg = {
        lines: lines.slice(), i: 0, shown: 0, resolve: res, speed: opts.speed || 46,
        holdLast: opts.holdLast || 0,
      };
      this._showLine();
    });
  },
  _showLine() {
    const d = this._dlg; if (!d) return;
    const ln = d.lines[d.i];
    const nameEl = $('dlg-name');
    nameEl.textContent = ln.who || '';
    nameEl.className = ln.cls || '';
    $('dlg-text').textContent = '';
    $('dlg-next').style.visibility = 'hidden';
    d.shown = 0;
    d.typing = true;
  },
  _advance() {
    const d = this._dlg; if (!d) return;
    if (d.typing) {
      d.shown = d.lines[d.i].text.length;
      $('dlg-text').textContent = d.lines[d.i].text;
      d.typing = false;
      $('dlg-next').style.visibility = 'visible';
      return;
    }
    Audio.sfx('click');
    d.i++;
    if (d.i >= d.lines.length) {
      this._endDialogue();
    } else {
      this._showLine();
    }
  },
  _endDialogue() {
    const d = this._dlg; if (!d) return;
    this._dlg = null;
    this.busy = false;
    $('dialogue').classList.add('hidden');
    d.resolve && d.resolve();
  },
  update(dt) {
    const d = this._dlg; if (!d || !d.typing) return;
    const text = d.lines[d.i].text;
    const prev = d.shown;
    d.shown = Math.min(text.length, d.shown + d.speed * dt);
    const n = Math.floor(d.shown);
    if (n !== Math.floor(prev)) {
      $('dlg-text').textContent = text.slice(0, n);
      if (n % 2 === 0) Audio.sfx('type');
    }
    if (d.shown >= text.length) {
      d.typing = false;
      $('dlg-text').textContent = text;
      $('dlg-next').style.visibility = 'visible';
    }
  },

  choose(promptText, options, opts = {}) {
    return new Promise(res => {
      const box = $('dialogue');
      box.classList.remove('hidden');
      const nameEl = $('dlg-name');
      nameEl.textContent = opts.who || 'DECISION TIME';
      nameEl.className = opts.cls || 'pink';
      $('dlg-text').textContent = promptText;
      $('dlg-next').style.visibility = 'hidden';
      const cont = $('dlg-choices');
      cont.innerHTML = '';
      cont.classList.remove('hidden');
      this.busy = true;
      let done = false;
      const finish = (idx) => {
        if (done) return; done = true;
        this.busy = false;
        cont.classList.add('hidden');
        box.classList.add('hidden');
        Audio.sfx('click');
        res(idx);
      };
      options.forEach((op, i) => {
        const b = document.createElement('button');
        b.className = 'choice-btn';
        b.innerHTML = (op.tag ? `<span class="tag">${op.tag}</span>` : '') + op.label;
        b.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
        b.addEventListener('click', () => finish(i));
        cont.appendChild(b);
      });
      if (opts.timeout) {
        const t0 = performance.now();
        const tick = () => {
          if (done) return;
          const k = (performance.now() - t0) / opts.timeout;
          if (k >= 1) { finish(opts.default ?? options.length - 1); return; }
          cont.style.opacity = String(1 - k * .4);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    });
  },
  hideDialogue() {
    if (this._dlg) { this._dlg = null; this.busy = false; }
    $('dialogue').classList.add('hidden');
    $('dlg-choices').classList.add('hidden');
  },

  // ---------- title ----------
  showTitle(hasSave, onStart, onContinue) {
    $('title').classList.remove('hidden');
    $('btn-continue').classList.toggle('hidden', !hasSave);
    const start = () => { Audio.ensure(); Audio.sfx('stamp'); $('title').classList.add('hidden'); onStart(); };
    $('btn-start').addEventListener('click', start);
    if (hasSave) $('btn-continue').addEventListener('click', () => { Audio.ensure(); Audio.sfx('stamp'); $('title').classList.add('hidden'); onContinue(); });
  },
  hideTitle() { $('title').classList.add('hidden'); },

  // ---------- ending ----------
  showEnding(data) {
    return new Promise(res => {
      $('end-kicker').textContent = data.kicker || 'EPILOGUE';
      $('end-title').textContent = data.title;
      $('end-text').textContent = data.text;
      const st = $('end-stats');
      st.innerHTML = '';
      (data.stats || []).forEach(s => {
        const c = document.createElement('div');
        c.className = 'stat-chip';
        c.innerHTML = s;
        st.appendChild(c);
      });
      $('ending').classList.remove('hidden');
      Audio.sfx(data.win ? 'win' : 'lose');
      $('btn-again').onclick = () => { Audio.sfx('click'); res(); };
    });
  },
  hideEnding() { $('ending').classList.add('hidden'); },

  // ---------- joystick ----------
  joy: { active: false, id: -1, sx: 0, sy: 0, dx: 0, dy: 0, mag: 0 },
  joyStart(x, y, id) {
    const j = this.joy;
    j.active = true; j.id = id; j.sx = x; j.sy = y; j.dx = 0; j.dy = 0; j.mag = 0;
    const base = $('joy-base');
    base.style.display = 'block';
    base.style.left = (x - 55) + 'px';
    base.style.top = (y - 55) + 'px';
    this.joyMove(x, y, id);
  },
  joyMove(x, y, id) {
    const j = this.joy;
    if (!j.active || j.id !== id) return;
    let dx = x - j.sx, dy = y - j.sy;
    const max = 52;
    const L = Math.hypot(dx, dy);
    if (L > max) { dx = dx / L * max; dy = dy / L * max; }
    j.dx = dx / max; j.dy = dy / max; j.mag = Math.min(1, L / max);
    $('joy-knob').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  },
  joyEnd(id) {
    const j = this.joy;
    if (j.id !== id) return;
    j.active = false; j.id = -1; j.dx = 0; j.dy = 0; j.mag = 0;
    $('joy-base').style.display = 'none';
    $('joy-knob').style.transform = 'translate(-50%,-50%)';
  },
  showJoy(v) { $('joy').classList.toggle('hidden', !v); if (!v) this.joyEnd(this.joy.id); },
  showFire(v) { $('fire-btn').classList.toggle('hidden', !v); },
};
