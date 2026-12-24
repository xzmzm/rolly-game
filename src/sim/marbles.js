import { MathUtils, Vector3 as V, Quaternion } from 'three';
import { DONUT_RING, DONUT_WIDTH } from './tread.js';

const { clamp } = MathUtils;
const n = new V(), nearest = new V(), turn = new Quaternion(), axis = new V();
const restitution = .79;

export function rack(marbles) {
  for (const m of marbles) {
    m.p.copy(m.home);
    m.v.set(0, 0, 0);
    m.q.identity();
    m.moving = false;
    m.lastSound = -1;
  }
}

function sound(sim, m, closing) {
  if (closing < 1.8 || sim.t - m.lastSound < .08 || m.p.distanceToSquared(sim.pl.p) > 30 ** 2) return;
  m.lastSound = sim.t;
  sim.emit('marble', { pos: m.p, v: closing });
}

// Closest point on the banking wheel, including edge-on side swipes.
// The mass ratio changes with the radius and width of the selected ride.
function wheel(sim, m) {
  const p = sim.pl;
  const { center, axle, round } = sim.tread;
  n.subVectors(m.p, center);
  if (n.lengthSq() > (sim.radius + sim.half + m.r) ** 2) return;
  const x = n.dot(axle);
  n.addScaledVector(axle, -x);
  const r = n.length();
  let reach = m.r;
  if (round) {
    // Nearest section of the ring, including the inside of the hole.
    if (r < 1e-6) n.copy(p.f).multiplyScalar(-DONUT_RING);
    else n.multiplyScalar(1 - DONUT_RING / r);
    n.addScaledVector(axle, x);
    const dist = n.length();
    reach += (sim.radius - DONUT_RING) *
      (dist < 1e-6 ? 1 : Math.hypot(r - DONUT_RING, x * DONUT_WIDTH) / dist);
  } else {
    n.multiplyScalar(r > sim.radius ? 1 - sim.radius / r : 0);
    n.addScaledVector(axle, x - clamp(x, -sim.half, sim.half));
  }
  const d = n.length();
  if (d >= reach) return;
  if (d < 1e-6) n.copy(p.f);
  else n.divideScalar(d);
  const share = 1 / (2.5 + sim.radius * sim.radius + sim.half);
  center.addScaledVector(n, -(reach - d) * share);
  m.p.addScaledVector(n, (reach - d) * (1 - share));
  m.moving = true;
  const closing = p.v.dot(n) - m.v.dot(n);
  if (closing <= 0) return;
  const impulse = closing * (1.36 + sim.wallBounce * .3);
  p.v.addScaledVector(n, -impulse * share);
  m.v.addScaledVector(n, impulse * (1 - share));
  p.leanV += n.dot(axle) * impulse * .17 * sim.tuning.values.bump;
  sound(sim, m, closing);
}

// Equal mass hard spheres. Resolve both the overlap and the normal impulse.
function pair(sim, a, b) {
  n.subVectors(b.p, a.p);
  const r = a.r + b.r;
  if (n.lengthSq() >= r * r) return;
  const d = n.length();
  if (d < 1e-6) n.set(1, 0, 0);
  else n.divideScalar(d);
  a.p.addScaledVector(n, -.5 * (r - d));
  b.p.addScaledVector(n, .5 * (r - d));
  a.moving = b.moving = true;
  const closing = a.v.dot(n) - b.v.dot(n);
  if (closing <= 0) return;
  const impulse = closing * (1 + restitution) * .5;
  a.v.addScaledVector(n, -impulse);
  b.v.addScaledVector(n, impulse);
  sound(sim, a, closing);
}

function roll(sim, m, dt) {
  let grounded = false;
  for (const shape of sim.grid.at(m.p)) {
    if (!shape.on || m.p.distanceToSquared(shape.c) > (shape.rad + m.r) ** 2) continue;
    let depth;
    if (shape.closest(m.p, nearest)) {
      n.subVectors(m.p, nearest);
      const d = n.length();
      if (d < 1e-7 || d >= m.r || (shape.tri && !shape.twoSided && n.dot(shape.n) < 0)) continue;
      n.divideScalar(d);
      depth = m.r - d;
    } else depth = shape.eject(m.p, n) + m.r;
    m.p.addScaledVector(n, depth);
    const vn = m.v.dot(n);
    if (vn < 0) {
      const bounce = n.y > .55 ? -vn > 2 ? .4 : 0 : .7;
      m.v.addScaledVector(n, -vn * (1 + bounce));
      sound(sim, m, -vn);
    }
    grounded ||= n.y > .7;
  }
  if (!grounded) return;
  const speed = Math.hypot(m.v.x, m.v.z);
  if (speed < .035 && Math.abs(m.v.y) < .1) {
    m.v.set(0,0,0);
    m.moving = false;
    return;
  }
  if (speed > .0001) {
    axis.set(m.v.z, 0, -m.v.x).normalize();
    m.q.premultiply(turn.setFromAxisAngle(axis, speed * dt / m.r)).normalize();
    const drag = Math.max(0, 1 - (.72 / speed + .2) * dt);
    m.v.x *= drag;
    m.v.z *= drag;
  }
}

export function moveMarbles(sim, dt, gravity) {
  const marbles = sim.level.marbles;
  let active = false;
  for (const m of marbles) {
    if (m.moving) {
      m.v.y -= gravity * dt;
      m.p.addScaledVector(m.v, dt);
    }
    wheel(sim, m);
    active ||= m.moving;
  }
  if (!active) return;
  for (let i = 0; i < marbles.length; i++) {
    for (let j = i + 1; j < marbles.length; j++) {
      const a = marbles[i], b = marbles[j];
      if (a.moving || b.moving) pair(sim, a, b);
    }
  }
  for (const m of marbles) if (m.moving) roll(sim, m, dt);
}
