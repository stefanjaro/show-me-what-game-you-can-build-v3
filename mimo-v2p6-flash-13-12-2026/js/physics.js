/* =========================================================================
   COO-COO 2026 — tiny AABB character physics
   ========================================================================= */
import * as THREE from 'three';

export function makeActor(x, y, z, r = .5, h = 1) {
  return {
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(),
    r, h, onGround: false, coyote: 0, wasGround: false
  };
}

export function box3(cx, cy, cz, w, h, d) {
  return new THREE.Box3(
    new THREE.Vector3(cx - w / 2, cy - h / 2, cz - d / 2),
    new THREE.Vector3(cx + w / 2, cy + h / 2, cz + d / 2)
  );
}

/** roof slab: top surface at `top`, extends downward `h` */
export function slab(cx, top, cz, w, d, h = 12) {
  return new THREE.Box3(
    new THREE.Vector3(cx - w / 2, top - h, cz - d / 2),
    new THREE.Vector3(cx + w / 2, top, cz + d / 2)
  );
}

function overlaps(b, x, y, z, r, h) {
  return b.min.x < x + r && b.max.x > x - r &&
    b.min.y < y + h && b.max.y > y &&
    b.min.z < z + r && b.max.z > z - r;
}

/**
 * Integrate + resolve an actor against a list of THREE.Box3 colliders.
 * a.pos.y is the FEET position. opts: {gravity, dt}
 */
export function moveActor(a, dt, boxes, opts = {}) {
  const g = opts.gravity || 0;
  if (g) a.vel.y -= g * dt;
  if (opts.maxFall) a.vel.y = Math.max(a.vel.y, -opts.maxFall);

  const r = a.r, h = a.h;
  let px = a.pos.x, py = a.pos.y, pz = a.pos.z;

  /* ---- X ---- */
  a.pos.x += a.vel.x * dt;
  for (const b of boxes) {
    if (!overlaps(b, a.pos.x, a.pos.y, a.pos.z, r, h)) continue;
    if (a.vel.x > 0 && px + r <= b.min.x + .02) a.pos.x = b.min.x - r;
    else if (a.vel.x < 0 && px - r >= b.max.x - .02) a.pos.x = b.max.x + r;
    else {
      const pushL = b.max.x - (a.pos.x - r), pushR = (a.pos.x + r) - b.min.x;
      a.pos.x = pushL < pushR ? b.max.x + r : b.min.x - r;
    }
    a.vel.x = 0;
  }
  px = a.pos.x;

  /* ---- Z ---- */
  a.pos.z += a.vel.z * dt;
  for (const b of boxes) {
    if (!overlaps(b, a.pos.x, a.pos.y, a.pos.z, r, h)) continue;
    if (a.vel.z > 0 && pz + r <= b.min.z + .02) a.pos.z = b.min.z - r;
    else if (a.vel.z < 0 && pz - r >= b.max.z - .02) a.pos.z = b.max.z + r;
    else {
      const pushL = b.max.z - (a.pos.z - r), pushR = (a.pos.z + r) - b.min.z;
      a.pos.z = pushL < pushR ? b.max.z + r : b.min.z - r;
    }
    a.vel.z = 0;
  }
  pz = a.pos.z;

  /* ---- Y ---- */
  a.pos.y += a.vel.y * dt;
  a.wasGround = a.onGround;
  a.onGround = false;
  for (const b of boxes) {
    if (!overlaps(b, a.pos.x, a.pos.y, a.pos.z, r, h)) continue;
    if (a.vel.y <= 0 && py >= b.max.y - .06) { a.pos.y = b.max.y; a.vel.y = 0; a.onGround = true; }
    else if (a.vel.y > 0 && py + h <= b.min.y + .06) { a.pos.y = b.min.y - h; a.vel.y = 0; }
    else {
      const pushD = b.max.y - a.pos.y, pushU = (a.pos.y + h) - b.min.y;
      if (pushD < pushU) { a.pos.y = b.max.y; a.vel.y = 0; a.onGround = true; }
      else { a.pos.y = b.min.y - h; a.vel.y = 0; }
    }
  }

  a.coyote = a.onGround ? .12 : Math.max(0, a.coyote - dt);
  return a;
}

/** flat top-down movement (no gravity), used by arena / stealth chapters */
export function moveFlat(a, dt, boxes) {
  a.pos.x += a.vel.x * dt;
  a.pos.z += a.vel.z * dt;
  const r = a.r;
  for (const b of boxes) {
    if (!(b.min.x < a.pos.x + r && b.max.x > a.pos.x - r &&
      b.min.z < a.pos.z + r && b.max.z > a.pos.z - r)) continue;
    if (b.min.y > a.pos.y + a.h || b.max.y < a.pos.y) continue;
    const pl = b.max.x - (a.pos.x - r), pr = (a.pos.x + r) - b.min.x;
    const pu = b.max.z - (a.pos.z - r), pd = (a.pos.z + r) - b.min.z;
    const m = Math.min(pl, pr, pu, pd);
    if (m === pl) a.pos.x = b.max.x + r;
    else if (m === pr) a.pos.x = b.min.x - r;
    else if (m === pu) a.pos.z = b.max.z + r;
    else a.pos.z = b.min.z - r;
  }
  return a;
}

/** 2D line-of-sight test against axis-aligned boxes (x/z plane) */
export function los(x0, z0, x1, z1, boxes, y = 1.2) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < .001) return true;
  const steps = Math.ceil(len / .5);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x0 + dx * t, z = z0 + dz * t;
    for (const b of boxes) {
      if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z &&
        y > b.min.y && y < b.max.y) return false;
    }
  }
  return true;
}

/** circle vs circle */
export function hit2(ax, az, ar, bx, bz, br) {
  const dx = ax - bx, dz = az - bz, rr = ar + br;
  return dx * dx + dz * dz < rr * rr;
}
