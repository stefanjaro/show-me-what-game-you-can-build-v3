const KEYMAP = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  action: ['KeyJ', 'Enter'],
  special: ['KeyK', 'ShiftLeft', 'ShiftRight'],
  interact: ['KeyE'],
  pause: ['Escape'],
  retry: ['KeyR'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.edges = new Set();      // action names pressed this frame
    this.anyEdge = false;        // any key or pointer pressed this frame
    this.stick = { x: 0, y: 0, active: false };
    this.touchButtons = { jump: false, action: false, special: false, interact: false };
    this.pointer = { x: 0, y: 0, ndcX: 0, ndcY: 0, down: false, justDown: false, justUp: false };
    this.look = { x: 0, y: 0 };   // accumulated drag delta this frame
    this.hasTouch = false;
    this.enabled = true;
    this.isTouch = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) ||
      ('ontouchstart' in window && navigator.maxTouchPoints > 0);

    this._bindKeyboard();
    this._bindPointer();
    this._bindTouchUI();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { e.preventDefault?.(); return; }
      // don't swallow browser shortcuts
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.edges.add(e.code);
      this.anyEdge = true;
      for (const [act, codes] of Object.entries(KEYMAP)) if (codes.includes(e.code)) this.edges.add(act);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.stick.x = this.stick.y = 0; });
  }

  _bindPointer() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      this.pointer.down = true;
      this.pointer.justDown = true;
      this.anyEdge = true;
      this._last = { x: e.clientX, y: e.clientY };
      if (e.button === 2) this.edges.add('special');
      else if (e.button === 0) this.edges.add('action');
      try { c.setPointerCapture(e.pointerId); } catch (_) { }
    });
    c.addEventListener('pointermove', (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
      if (this.pointer.down && this._last) {
        this.look.x += (e.clientX - this._last.x) * 0.0042;
        this.look.y += (e.clientY - this._last.y) * 0.0032;
      }
      if (this.pointer.down) this._last = { x: e.clientX, y: e.clientY };
    });
    const up = (e) => {
      if (this.pointer.down) { this.pointer.justUp = true; this.edges.add('action'); }
      this.pointer.down = false;
      this._last = null;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _bindTouchUI() {
    const root = document.getElementById('touch');
    if (!root) return;
    const base = document.getElementById('stickBase');
    const knob = document.getElementById('stickKnob');
    const zone = document.getElementById('stickZone');
    let stickId = null;
    let cx = 0, cy = 0, R = 56;

    const start = (e) => {
      if (stickId !== null) return;
      stickId = e.pointerId;
      const r = base.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width / 2;
      this.hasTouch = true;
      base.classList.add('active');
      move(e);
      e.preventDefault();
    };
    const move = (e) => {
      if (e.pointerId !== stickId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      const max = R * 0.86;
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      this.stick.x = dx / max; this.stick.y = dy / max;
      this.stick.active = true;
      this.anyEdge = true;
      e.preventDefault();
    };
    const end = (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      this.stick.x = 0; this.stick.y = 0; this.stick.active = false;
      knob.style.transform = '';
      base.classList.remove('active');
    };
    zone.addEventListener('pointerdown', start, { passive: false });
    zone.addEventListener('pointermove', move, { passive: false });
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('pointerleave', end);

    root.querySelectorAll('.tbtn').forEach((btn) => {
      const name = btn.dataset.btn;
      const down = (e) => {
        this.touchButtons[name] = true;
        this.edges.add(name);
        this.anyEdge = true;
        btn.classList.add('held');
        e.preventDefault();
      };
      const up = (e) => { this.touchButtons[name] = false; btn.classList.remove('held'); e.preventDefault(); };
      btn.addEventListener('pointerdown', down, { passive: false });
      btn.addEventListener('pointerup', up, { passive: false });
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    });

    // rhythm lane pads
    const pads = document.getElementById('rhythmPads');
    if (pads) {
      pads.querySelectorAll('[data-lane]').forEach((btn) => {
        const lane = 'lane' + btn.dataset.lane;
        const down = (e) => {
          this.edges.add(lane);
          this.anyEdge = true;
          btn.classList.add('held');
          e.preventDefault();
        };
        const up = (e) => { btn.classList.remove('held'); e.preventDefault(); };
        btn.addEventListener('pointerdown', down, { passive: false });
        btn.addEventListener('pointerup', up, { passive: false });
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
      });
    }
  }

  /** call once per frame BEFORE consumers */
  update() {
    for (const [act, codes] of Object.entries(KEYMAP)) {
      if (codes.some((c) => this.keys.has(c))) this.edges.add(act);
    }
  }

  /** call once per frame AFTER consumers */
  endFrame() {
    this.edges.clear();
    this.anyEdge = false;
    this.pointer.justDown = false;
    this.pointer.justUp = false;
    this.look.x = 0; this.look.y = 0;
  }

  down(action) {
    if (!this.enabled) return false;
    if (this.touchButtons[action]) return true;
    const codes = KEYMAP[action];
    return codes ? codes.some((c) => this.keys.has(c)) : false;
  }

  pressed(action) {
    return this.enabled && this.edges.has(action);
  }

  /** edge check that ignores the enable flag (used by UI layers) */
  pressedRaw(action) {
    return this.edges.has(action);
  }

  /** normalized move vector (x = right, y = forward/up) */
  axis() {
    let x = this.stick.x, y = -this.stick.y;
    if (this.down('left')) x -= 1;
    if (this.down('right')) x += 1;
    if (this.down('up')) y += 1;
    if (this.down('down')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  releaseAll() {
    this.keys.clear();
    this.edges.clear();
    this.stick.x = this.stick.y = 0;
    this.stick.active = false;
    for (const k in this.touchButtons) this.touchButtons[k] = false;
  }
}
