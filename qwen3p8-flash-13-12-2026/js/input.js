import { clamp } from './util.js';

export const input = {
  move: { x: 0, z: 0 },
  look: { dx: 0, dy: 0 },
  wheel: 0,
  flyUp: false,
  flyDn: false,
  isTouch: false,
  cbs: { press: () => {}, release: () => {}, pause: () => {}, any: () => {} },
};

const ABILITIES_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

export function initInput() {
  input.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  const kd = e => {
    if (e.repeat) return;
    input.cbs.any(e);
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Space') { input.flyUp = true; return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { input.flyDn = true; return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { input.cbs.pause(); return; }
    const ai = ABILITIES_KEYS.indexOf(e.code);
    if (ai >= 0) { input.cbs.press(ai + 1); return; }
    if (e.code === 'KeyE') { input.cbs.press(4); return; }
    if (e.code === 'KeyR') { input.cbs.press(6); return; } // exit possession / misc
    if (e.code === 'KeyF') { input.cbs.press(7); return; } // context interact
  };
  const ku = e => {
    if (e.code === 'Space') input.flyUp = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.flyDn = false;
    const ai = ABILITIES_KEYS.indexOf(e.code);
    if (ai >= 0) input.cbs.release(ai + 1);
    if (e.code === 'KeyE') input.cbs.release(4);
    if (e.code === 'KeyR') input.cbs.release(6);
    if (e.code === 'KeyF') input.cbs.release(7);
  };
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);

  // ---------- mouse ----------
  let dragging = false, lastX = 0, lastY = 0;
  const cv = document.getElementById('c');
  cv.addEventListener('mousedown', e => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    input.cbs.any({ synthetic: true });
  });
  addEventListener('mousemove', e => {
    if (dragging) {
      input.look.dx += (e.clientX - lastX) * 0.0042;
      input.look.dy += (e.clientY - lastY) * 0.0042;
      lastX = e.clientX; lastY = e.clientY;
    }
  });
  addEventListener('mouseup', () => dragging = false);
  cv.addEventListener('wheel', e => { input.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- touch ----------
  const stickBase = document.getElementById('stickBase');
  const stickKnob = document.getElementById('stickKnob');
  let stickId = null, lookId = null, sx = 0, sy = 0, lx = 0, ly = 0;
  const R = 46;

  const setStick = (cx, cy) => {
    const dx = cx - sx, dy = cy - sy;
    const len = Math.hypot(dx, dy);
    const k = len > R ? R / len : 1;
    stickKnob.style.left = (55 + dx * k - 23) + 'px';
    stickKnob.style.top = (55 + dy * k - 23) + 'px';
    input.move.x = clamp(dx * k / R, -1, 1);
    input.move.z = clamp(dy * k / R, -1, 1);
  };
  const endStick = () => {
    stickId = null;
    input.move.x = 0; input.move.z = 0;
    stickBase.style.opacity = 0;
    stickKnob.style.left = '32px'; stickKnob.style.top = '32px';
  };

  const el = document.getElementById('touch');
  el.addEventListener('touchstart', e => {
    for (const t of e.changedTouches) {
      const isLeft = t.clientX < innerWidth * 0.45;
      const hit = document.elementFromPoint(t.clientX, t.clientY);
      const onUI = !!hit && (hit.tagName === 'BUTTON' || !!hit.closest('button'));
      if (isLeft && stickId === null && !onUI) {
        stickId = t.identifier;
        sx = t.clientX; sy = t.clientY;
        stickBase.style.left = (sx - 55) + 'px';
        stickBase.style.top = (sy - 55) + 'px';
        stickBase.style.opacity = 1;
        stickKnob.style.left = '32px'; stickKnob.style.top = '32px';
      } else if (!isLeft && lookId === null && !onUI) {
        lookId = t.identifier; lx = t.clientX; ly = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  el.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) setStick(t.clientX, t.clientY);
      else if (t.identifier === lookId) {
        input.look.dx += (t.clientX - lx) * 0.006;
        input.look.dy += (t.clientY - ly) * 0.006;
        lx = t.clientX; ly = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const tEnd = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) endStick();
      if (t.identifier === lookId) lookId = null;
    }
  };
  el.addEventListener('touchend', tEnd);
  el.addEventListener('touchcancel', tEnd);

  // keyboard-equivalent WASD integrated per frame
  const keys = new Set();
  addEventListener('keydown', e => keys.add(e.code));
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  input.pollKeys = () => {
    let mx = 0, mz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (input.isTouch && (input.move.x || input.move.z)) return; // touch joystick authoritative
    if (mx || mz) {
      const l = Math.hypot(mx, mz);
      input.move.x = mx / l;
      input.move.z = mz / l;
    } else if (!stickId) { input.move.x = 0; input.move.z = 0; }
    if (keys.has('Space')) input.flyUp = true; else if (!stickId) input.flyUp = false;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) input.flyDn = true; else if (!stickId) input.flyDn = false;
  };
}

export function bindAbilityButtons(onDown, onUp) {
  document.querySelectorAll('.abtn[data-ab]').forEach(b => {
    const id = +b.dataset.ab;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); onDown(id); });
    b.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); onUp(id); });
    b.addEventListener('pointercancel', () => onUp(id));
    b.addEventListener('pointerleave', () => onUp(id));
  });
}
