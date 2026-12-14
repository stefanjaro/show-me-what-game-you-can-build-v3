/* ============================================================
   unified input: keyboard + mouse + touch + gamepad
   ============================================================ */
import { clamp } from './util.js';

const KEY_ACTION = new Set(['Space', 'KeyE', 'Enter', 'NumpadEnter']);
const KEY_DASH = new Set(['ShiftLeft', 'ShiftRight', 'KeyQ']);
const KEY_FIRE = new Set(['KeyF', 'KeyJ']);
const KEY_PAUSE = new Set(['Escape', 'KeyP']);

export class Input {
  constructor() {
    this.keys = new Set();
    this.justKeys = new Set();
    this.mouse = { x: 0, y: 0 };         // NDC
    this.mouseDown = false;
    this.mouseJust = false;
    this.touchMode = false;
    this.hasTouch = false;

    this.moveVec = { x: 0, y: 0 };
    this.aimVec = { x: 0, y: 0 };
    this.aimOrigin = { x: 0, y: 0 };     // set by the game (screen px) each frame

    this._stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
    this._aimStick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
    this.tap = { x: 0, y: 0, justDown: false };
    this.suppress = false;
    this._btns = { fire: false, act: false, dash: false };
    this._btnJust = { fire: false, act: false, dash: false };
    this._pad = null;

    this._bind();
  }

  _bind() {
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.justKeys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });

    addEventListener('mousemove', (e) => {
      this.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      this.mouse.y = -((e.clientY / innerHeight) * 2 - 1);
    });
    addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouseDown = true; this.mouseJust = true; } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; });
    addEventListener('contextmenu', (e) => { if (e.target.id === 'scene' || e.target.tagName === 'CANVAS') e.preventDefault(); });

    addEventListener('touchstart', () => { this.hasTouch = true; }, { passive: true, once: true });

    addEventListener('pointerdown', (e) => {
      const t = e.target;
      if (t && (t.tagName === 'CANVAS' || t.id === 'scene')) {
        this.tap.x = (e.clientX / innerWidth) * 2 - 1;
        this.tap.y = -((e.clientY / innerHeight) * 2 - 1);
        this.tap.justDown = true;
      }
    }, true);
  }

  attachTouch(zoneEl, baseEl, knobEl, buttons) {
    this.hasTouch = true;
    const rect = () => zoneEl.getBoundingClientRect();

    zoneEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      this.touchMode = true;
      this._stick.id = e.pointerId;
      const r = rect();
      this._stick.ox = e.clientX - r.left;
      this._stick.oy = e.clientY - r.top;
      this._stick.x = 0; this._stick.y = 0;
      baseEl.style.left = this._stick.ox + 'px';
      baseEl.style.top = this._stick.oy + 'px';
      baseEl.classList.add('on');
      zoneEl.setPointerCapture(e.pointerId);
      e.preventDefault();
    }, { passive: false });

    zoneEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._stick.id) return;
      const r = rect();
      const dx = (e.clientX - r.left) - this._stick.ox;
      const dy = (e.clientY - r.top) - this._stick.oy;
      const len = Math.hypot(dx, dy) || 1;
      const max = 52;
      const cl = Math.min(len, max);
      this._stick.x = (dx / len) * (cl / max);
      this._stick.y = (dy / len) * (cl / max);
      knobEl.style.transform = `translate(${this._stick.x * max}px, ${this._stick.y * max}px)`;
      e.preventDefault();
    }, { passive: false });

    const endStick = (e) => {
      if (e.pointerId !== this._stick.id) return;
      this._stick.id = -1; this._stick.x = 0; this._stick.y = 0;
      knobEl.style.transform = 'translate(0px, 0px)';
      baseEl.classList.remove('on');
    };
    zoneEl.addEventListener('pointerup', endStick);
    zoneEl.addEventListener('pointercancel', endStick);
    zoneEl.addEventListener('lostpointercapture', endStick);

    // right-half drag = aim stick (touch only)
    const aimZone = document.getElementById('stage');
    aimZone.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      if (e.target.closest('button') || e.target.closest('#dialogue') || e.target.closest('.overlay') || e.target.closest('#title-screen')) return;
      if (e.clientX < innerWidth * 0.5) return;
      this._aimStick.id = e.pointerId;
      this._aimStick.ox = e.clientX;
      this._aimStick.oy = e.clientY;
      this._aimStick.x = 0; this._aimStick.y = 0;
    }, { passive: true });
    aimZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._aimStick.id) return;
      const dx = e.clientX - this._aimStick.ox;
      const dy = e.clientY - this._aimStick.oy;
      const len = Math.hypot(dx, dy) || 1;
      const max = 60;
      const cl = Math.min(len, max);
      this._aimStick.x = (dx / len) * (cl / max);
      this._aimStick.y = (dy / len) * (cl / max);
    }, { passive: true });
    const endAim = (e) => { if (e.pointerId === this._aimStick.id) { this._aimStick.id = -1; this._aimStick.x = 0; this._aimStick.y = 0; } };
    aimZone.addEventListener('pointerup', endAim);
    aimZone.addEventListener('pointercancel', endAim);

    for (const [name, el] of Object.entries(buttons)) {
      if (!el) continue;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.touchMode = true;
        this._btns[name] = true;
        this._btnJust[name] = true;
        el.classList.add('pulse');
        setTimeout(() => el.classList.remove('pulse'), 200);
      });
      el.addEventListener('pointerup', () => { this._btns[name] = false; });
      el.addEventListener('pointercancel', () => { this._btns[name] = false; });
      el.addEventListener('pointerleave', () => { this._btns[name] = false; });
    }
  }

  setPad(pad) { this._pad = pad; }

  /* ---------- per-frame update ---------- */
  update() {
    // movement from keys
    let mx = 0, my = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    // touch stick overrides
    if (this._stick.id >= 0) { mx = this._stick.x; my = this._stick.y; }
    let len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    this.moveVec.x = mx; this.moveVec.y = my;

    // aim: mouse relative to origin, or right stick, or gamepad
    let ax = 0, ay = 0;
    if (this._aimStick.id >= 0) { ax = this._aimStick.x; ay = this._aimStick.y; }
    else {
      const dx = (this.mouse.x * 0.5 + 0.5) * innerWidth - this.aimOrigin.x;
      const dy = -(this.mouse.y * 0.5 + 0.5) * innerHeight - this.aimOrigin.y;
      const l = Math.hypot(dx, dy);
      if (l > 6) { ax = dx / l; ay = dy / l; }
    }
    const pad = this._pad;
    if (pad) {
      const [rx, ry] = [pad.axes[2] || 0, pad.axes[3] || 0];
      const l = Math.hypot(rx, ry);
      if (l > 0.25) { ax = rx / l; ay = ry / l; }
      const [lx, ly] = [pad.axes[0] || 0, pad.axes[1] || 0];
      const ll = Math.hypot(lx, ly);
      if (ll > 0.25 && Math.abs(mx) + Math.abs(my) < 0.01) { mx = lx / ll; my = ly / ll; }
      this.moveVec.x = mx; this.moveVec.y = my;
    }
    this.aimVec.x = ax; this.aimVec.y = ay;
  }

  endFrame() {
    this.justKeys.clear();
    this.mouseJust = false;
    this.tap.justDown = false;
    this._btnJust.fire = false;
    this._btnJust.act = false;
    this._btnJust.dash = false;
  }

  key(code) { return this.keys.has(code); }
  just(code) { return this.justKeys.has(code); }

  down(action) {
    if (this.suppress) return false;
    if (action === 'action') {
      if (this._btns.act) return true;
      for (const k of KEY_ACTION) if (this.keys.has(k)) return true;
      return false;
    }
    if (action === 'dash') {
      if (this._btns.dash) return true;
      for (const k of KEY_DASH) if (this.keys.has(k)) return true;
      return false;
    }
    if (action === 'fire') {
      if (this._btns.fire) return true;
      if (this.mouseDown) return true;
      for (const k of KEY_FIRE) if (this.keys.has(k)) return true;
      const pad = this._pad;
      if (pad && (pad.buttons[7]?.pressed || pad.buttons[5]?.pressed || pad.buttons[0]?.pressed)) return true;
      return false;
    }
    if (action === 'pause') {
      for (const k of KEY_PAUSE) if (this.keys.has(k)) return true;
      return false;
    }
    return false;
  }

  pressed(action) {
    if (this.suppress) return false;
    if (action === 'action') {
      if (this._btnJust.act) return true;
      for (const k of KEY_ACTION) if (this.justKeys.has(k)) return true;
      const pad = this._pad;
      if (pad && this._padPrev && (pad.buttons[0]?.pressed && !this._padPrev.buttons[0]?.pressed)) return true;
      return false;
    }
    if (action === 'dash') {
      if (this._btnJust.dash) return true;
      for (const k of KEY_DASH) if (this.justKeys.has(k)) return true;
      return false;
    }
    if (action === 'fire') {
      if (this._btnJust.fire) return true;
      if (this.mouseJust) return true;
      for (const k of KEY_FIRE) if (this.justKeys.has(k)) return true;
      return false;
    }
    if (action === 'pause') {
      for (const k of KEY_PAUSE) if (this.justKeys.has(k)) return true;
      return false;
    }
    return false;
  }
}
