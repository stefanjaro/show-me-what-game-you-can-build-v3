/* =========================================================================
   COO-COO 2026 — unified input (keyboard / mouse / touch)
   ========================================================================= */
import { $, clamp } from './core.js';

export class Input {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouse = { x: 0, y: 0, nx: 0, ny: 0, down: false, justDown: false, justUp: false };
    this.stick = { active: false, id: null, dx: 0, dy: 0, ox: 0, oy: 0 };
    this.btn1 = { held: false, just: false };
    this.btn2 = { held: false, just: false };
    this.enabled = true;
    this.anyPress = false;
    this.touchMode = false;
    this.onPause = null;
    this._sticking = false;
  }

  attach(canvas) {
    this.canvas = canvas;
    this.touchMode = window.matchMedia('(pointer: coarse)').matches;
    if (this.touchMode) document.body.classList.add('coarse');

    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      const c = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault();
      this.keys.add(c);
      this.justPressed.add(c);
      this.anyPress = true;
      if ((c === 'Escape' || c === 'KeyP') && this.onPause) this.onPause();
    }, { passive: false });

    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.btn1.held = this.btn2.held = false; this._setBtn(this.btn1El, false); this._setBtn(this.btn2El, false); });

    canvas.addEventListener('pointermove', e => this._mouse(e));
    canvas.addEventListener('pointerdown', e => {
      this._mouse(e);
      if (e.pointerType === 'mouse') {
        if (e.button === 0) { this.btn1.held = true; this.mouse.down = true; }
        if (e.button === 2) this.btn2.held = true;
      }
      this.anyPress = true;
    });
    window.addEventListener('pointerup', e => {
      if (e.pointerType === 'mouse') {
        if (e.button === 0) { this.btn1.held = false; this.mouse.down = false; }
        if (e.button === 2) this.btn2.held = false;
      }
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    this._bindTouch();
  }

  _mouse(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.x = e.clientX - r.left;
    this.mouse.y = e.clientY - r.top;
    this.mouse.nx = (this.mouse.x / r.width) * 2 - 1;
    this.mouse.ny = -(this.mouse.y / r.height) * 2 + 1;
    this.lastMouseT = performance.now();
  }

  _bindTouch() {
    this.touchEl = $('#touch');
    this.stickEl = $('#stick');
    this.knobEl = $('#knob');
    this.btn1El = $('#btn1');
    this.btn2El = $('#btn2');

    const startStick = (id, x, y) => {
      this.stick.active = true; this.stick.id = id;
      this.stick.ox = x; this.stick.oy = y; this.stick.dx = this.stick.dy = 0;
      const pad = 70;
      this.stickEl.style.left = (x - pad) + 'px';
      this.stickEl.style.top = (y - pad) + 'px';
      this.stickEl.style.bottom = 'auto';
      this.stickEl.style.transition = 'none';
      this.knobEl.style.transform = 'translate(-50%,-50%)';
    };
    const moveStick = (x, y) => {
      const r = this.stickEl.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const max = r.width * .34;
      let dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const k = d > max ? max / d : 1;
      dx *= k; dy *= k;
      this.stick.dx = dx / max; this.stick.dy = dy / max;
      this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };
    const endStick = () => {
      this.stick.active = false; this.stick.id = null; this.stick.dx = this.stick.dy = 0;
      this.knobEl.style.transform = 'translate(-50%,-50%)';
      this.stickEl.style.transition = 'left .18s ease, top .18s ease';
      this.stickEl.style.left = ''; this.stickEl.style.top = ''; this.stickEl.style.bottom = '';
    };

    this.touchEl.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      if (e.target.closest('.abtn')) return;
      if (e.clientX > window.innerWidth * .48) return;
      this.anyPress = true;
      this._sticking = true;
      startStick(e.pointerId, e.clientX, e.clientY);
      this.touchEl.setPointerCapture(e.pointerId);
    });
    this.touchEl.addEventListener('pointermove', e => {
      if (this._sticking && this.stick.id === e.pointerId) moveStick(e.clientX, e.clientY);
    });
    const stop = e => { if (this.stick.id === e.pointerId) { this._sticking = false; endStick(); } };
    this.touchEl.addEventListener('pointerup', stop);
    this.touchEl.addEventListener('pointercancel', stop);

    const bindBtn = (el, obj) => {
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        if (!this.enabled) return;
        obj.held = true; obj.just = true; this.anyPress = true;
        el.classList.add('on');
        el.setPointerCapture(e.pointerId);
      });
      const up = e => { obj.held = false; el.classList.remove('on'); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    bindBtn(this.btn1El, this.btn1);
    bindBtn(this.btn2El, this.btn2);
  }

  _setBtn(el, on) { if (el) el.classList.toggle('on', on); }

  /* per-frame edge flags, called at end of each frame */
  endFrame() {
    this.justPressed.clear();
    this.btn1.just = false;
    this.btn2.just = false;
    this.mouse.justDown = false;
    this.mouse.justUp = false;
    this.anyPress = false;
  }

  /* --- queries --- */
  get left() { return this.keys.has('KeyA') || this.keys.has('ArrowLeft'); }
  get right() { return this.keys.has('KeyD') || this.keys.has('ArrowRight'); }
  get up() { return this.keys.has('KeyW') || this.keys.has('ArrowUp'); }
  get down() { return this.keys.has('KeyS') || this.keys.has('ArrowDown'); }

  get mx() { return this.enabled ? clamp((this.right ? 1 : 0) - (this.left ? 1 : 0) + this.stick.dx, -1, 1) : 0; }
  get my() { return this.enabled ? clamp((this.up ? 1 : 0) - (this.down ? 1 : 0) - this.stick.dy, -1, 1) : 0; }

  get aHeld() { return this.enabled && (this.btn1.held || this.keys.has('Space') || this.keys.has('KeyJ')); }
  get aJust() { return this.enabled && (this.btn1.just || this.justPressed.has('Space') || this.justPressed.has('KeyJ')); }
  get bHeld() { return this.enabled && (this.btn2.held || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyK')); }
  get bJust() { return this.enabled && (this.btn2.just || this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight') || this.justPressed.has('KeyK') || this.justPressed.has('KeyE')); }

  setLabels(a, b) {
    const la = this.btn1El?.querySelector('.abtn-l');
    if (la && la.textContent !== a) la.textContent = a;
    const lb = this.btn2El?.querySelector('.abtn-l');
    if (lb && lb.textContent !== b) lb.textContent = b;
  }

  showTouch(v) {
    if (!this.touchEl) return;
    this.touchEl.classList.toggle('hidden', !v);
  }
}
