import { clamp } from './util.js';

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export class Input {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.locked = false;
    this.joystickEnabled = false;
    this.onPause = opts.onPause || null;
    this.onMute = opts.onMute || null;

    this.drag = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0, moved: 0, t0: 0 };
    this.dragVec = { x: 0, y: 0 };
    this.tapped = false;
    this.lastTap = { x: 0, y: 0 };

    this.joyEl = document.getElementById('joystick');
    this.joyKnob = document.getElementById('joy-knob');
    this.joyBase = document.getElementById('joy-base');

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') this.onPause && this.onPause();
      if (e.code === 'KeyM') this.onMute && this.onMute();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.endDrag();
    });

    canvas.addEventListener('pointerdown', (e) => this.pointerDown(e));
    window.addEventListener('pointermove', (e) => this.pointerMove(e));
    window.addEventListener('pointerup', (e) => this.pointerUp(e));
    window.addEventListener('pointercancel', (e) => this.pointerUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  pointerDown(e) {
    if (this.locked) return;
    if (this.drag.active) return;
    this.drag.active = true;
    this.drag.id = e.pointerId;
    this.drag.ox = e.clientX;
    this.drag.oy = e.clientY;
    this.drag.x = e.clientX;
    this.drag.y = e.clientY;
    this.drag.moved = 0;
    this.drag.t0 = performance.now();
    this.dragVec.x = 0;
    this.dragVec.y = 0;
    if (this.joystickEnabled) this.showJoystick(e.clientX, e.clientY, e.clientX, e.clientY);
    if (this.canvas.setPointerCapture) {
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    }
    e.preventDefault();
  }

  pointerMove(e) {
    if (!this.drag.active || e.pointerId !== this.drag.id) return;
    this.drag.x = e.clientX;
    this.drag.y = e.clientY;
    const dx = e.clientX - this.drag.ox;
    const dy = e.clientY - this.drag.oy;
    this.drag.moved = Math.max(this.drag.moved, Math.hypot(dx, dy));
    const maxR = 56;
    const len = Math.hypot(dx, dy);
    const k = len > maxR ? maxR / len : 1;
    this.dragVec.x = clamp((dx * k) / maxR, -1, 1);
    this.dragVec.y = clamp((dy * k) / maxR, -1, 1);
    if (this.joystickEnabled) this.showJoystick(this.drag.ox, this.drag.oy, this.drag.ox + dx * k, this.drag.oy + dy * k);
  }

  pointerUp(e) {
    if (!this.drag.active || e.pointerId !== this.drag.id) return;
    const dt = performance.now() - this.drag.t0;
    if (this.drag.moved < 14 && dt < 420) {
      this.tapped = true;
      this.lastTap.x = e.clientX;
      this.lastTap.y = e.clientY;
      this.pressed.add('Tap');
    }
    this.endDrag();
  }

  endDrag() {
    this.drag.active = false;
    this.drag.id = null;
    this.dragVec.x = 0;
    this.dragVec.y = 0;
    this.hideJoystick();
  }

  showJoystick(bx, by, kx, ky) {
    if (!this.joyEl) return;
    this.joyEl.classList.remove('hidden');
    this.joyBase.style.left = bx + 'px';
    this.joyBase.style.top = by + 'px';
    this.joyKnob.style.left = kx + 'px';
    this.joyKnob.style.top = ky + 'px';
  }

  hideJoystick() {
    if (this.joyEl) this.joyEl.classList.add('hidden');
  }

  get moveX() {
    let v = 0;
    for (const k of this.keys) if (MOVE_KEYS[k]) v += MOVE_KEYS[k][0];
    if (this.drag.active && Math.abs(this.dragVec.x) > 0.08) v = this.dragVec.x;
    return clamp(v, -1, 1);
  }

  get moveY() {
    let v = 0;
    for (const k of this.keys) if (MOVE_KEYS[k]) v += MOVE_KEYS[k][1];
    if (this.drag.active && Math.abs(this.dragVec.y) > 0.08) v = this.dragVec.y;
    return clamp(v, -1, 1);
  }

  get action() {
    return this.consume('Space') || this.consume('Enter') || this.consume('Tap');
  }

  consume(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
    this.tapped = false;
  }
}
