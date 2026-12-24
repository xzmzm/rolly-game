// Loose things: a small rigid-body world. Balls, boxes and cans that roll, topple,
// stack, bounce, break and spill. Everything sleeps until something touches it.
import { Vector3 as V3, Quaternion } from 'three';
import { Box, Rod, Ball } from './collide.js';
const { abs, max, min, sqrt, hypot, exp, cos, sin, PI } = Math, GRAV = 17, UP = new V3(0, 1, 0);

// sh: ball | box | can (r, hh). m mass, mu friction, e bounce, brk the knock that breaks it, grab: small enough to carry
export const TOYS = {
  domino: { sh: 'box', h: [.5, 1.02, .16], m: .34, mu: .42, e: .05, snd: 'wood' },
  block: { sh: 'box', h: [.72, .72, .72], m: .45, mu: .6, e: .12, snd: 'wood' },
  dice: { sh: 'box', h: [.4, .4, .4], m: .28, mu: .5, e: .35, grab: 1, snd: 'wood' },
  sugar: { sh: 'box', h: [.34, .34, .34], m: .2, mu: .6, e: .1, grab: 1, snd: 'soft' },
  toast: { sh: 'box', h: [.78, .13, .78], m: .3, mu: .5, e: .15, grab: 1, snd: 'soft' },
  book: { sh: 'box', h: [1.5, .3, 1.05], m: 1.3, mu: .6, e: .03, snd: 'soft' },
  skate: { sh: 'box', h: [.62, .42, 1.45], m: 1.8, mu: .5, e: .2, roll: 1, snd: 'metal' },
  beach: { sh: 'ball', r: 1.25, m: .35, mu: .5, e: .72, air: .5, snd: 'soft' },
  rubber: { sh: 'ball', r: .46, m: .3, mu: .7, e: .78, grab: 1, snd: 'soft' },
  yarn: { sh: 'ball', r: .95, m: .5, mu: .8, e: .25, snd: 'soft' },
  bowl: { sh: 'ball', r: .86, m: 7, mu: .4, e: .1, snd: 'heavy' },
  marble: { sh: 'ball', r: .3, m: .16, mu: .4, e: .45, snd: 'glass', slip: 1 },
  apple: { sh: 'ball', r: .46, m: .4, mu: .6, e: .25, grab: 1, snd: 'soft' },
  walnut: { sh: 'ball', r: .34, m: .3, mu: .5, e: .35, grab: 1, snd: 'wood' },
  egg: { sh: 'ball', r: .4, m: .25, mu: .5, e: .1, grab: 1, brk: 3.2, splat: 'egg', snd: 'soft' },
  tomato: { sh: 'ball', r: .46, m: .35, mu: .6, e: .1, grab: 1, brk: 5.2, splat: 'tomato', snd: 'soft' },
  pie: { sh: 'can', r: .95, hh: .24, m: .55, mu: .6, e: 0, grab: 1, brk: 3.8, splat: 'cream', snd: 'soft' },
  cup: { sh: 'can', r: .46, hh: .44, m: .32, mu: .5, e: .1, grab: 1, brk: 6, snd: 'china' },
  plate: { sh: 'can', r: 1, hh: .08, m: .4, mu: .4, e: .05, grab: 1, brk: 5.2, snd: 'china' },
  vase: { sh: 'can', r: .62, hh: 1.15, m: .9, mu: .5, e: .05, brk: 5.5, snd: 'china' },
  milk: { sh: 'can', r: .56, hh: 1.2, m: 1, mu: .5, e: .1, spill: 'milk', snd: 'glass' },
  pot: { sh: 'can', r: 1.02, hh: .62, m: 1.2, mu: .5, e: .2, grab: 1, hat: 1, snd: 'metal' },
  tin: { sh: 'can', r: .56, hh: .74, m: 1, mu: .5, e: .2, grab: 1, snd: 'metal' },
  alarm: { sh: 'can', r: .62, hh: .3, m: .6, mu: .5, e: .3, grab: 1, ring: 1, snd: 'metal' },
  pen: { sh: 'can', r: .15, hh: 1.05, m: .2, mu: .5, e: .2, grab: 1, snd: 'wood' },
  pin: { sh: 'can', r: .3, hh: .86, m: .42, mu: .4, e: .25, snd: 'wood' },
};
const a = new V3(), b = new V3(), c1 = new V3(), n1 = new V3(), t1 = new V3(), q1 = new Quaternion();

export class Toy {
  constructor(kind, p, o = {}) {
    const K = this.K = TOYS[kind]; this.kind = kind; this.m = K.m; this.o = o; const o2 = { toy: this, ent: this, surf: 'toy' }; this.q = new Quaternion();
    const pos = p.clone(); if (K.sh === 'ball') { this.col = new Ball(pos, K.r, o2); this.low = K.r; const i = .4 * K.m * K.r * K.r; this.I = [i, i, i]; } else if (K.sh === 'box') { this.col = new Box(pos, this.q, new V3(...K.h), o2); this.low = K.h[1]; const [x, y, z] = K.h; this.I = [y * y + z * z, x * x + z * z, x * x + y * y].map((s) => K.m * s / 3); } else { this.col = new Rod(pos, this.q, K.r, K.hh, o2); this.low = K.hh; const s = K.m * (3 * K.r * K.r + 4 * K.hh * K.hh) / 12; this.I = [s, K.m * K.r * K.r / 2, s]; }
    this.p = this.col.c; this.v = this.col.v; this.w = this.col.w; this.rad = this.col.rad; this.home = p.clone(); this.home.y += o.lift ? 0 : this.low; this.hq = new Quaternion().setFromAxisAngle(UP, o.yaw || 0); if (o.flat) this.hq.multiply(q1.setFromAxisAngle(a.set(1, 0, 0), PI / 2)); if (o.flat) this.home.y = p.y + (K.r ?? K.h[2]);
    this.reset();
  }
  reset() { this.p.copy(this.home); this.turnTo(this.hq); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.gone = false; this.held = false; this.fixed = !!this.o.fixed; this.awake = false; this.calm = 0; this.on = null; this.goneT = 0; this.spilt = false; this.ringT = 0; this.thrown = 0; this.col.on = true; }
  turnTo(q) { this.q.copy(q); this.col.setQ ? this.col.setQ(q) : (this.col.X ||= new V3(), this.col.Y ||= new V3(), this.col.Z ||= new V3(), this.col.X.set(1, 0, 0).applyQuaternion(q), this.col.Y.set(0, 1, 0).applyQuaternion(q), this.col.Z.set(0, 0, 1).applyQuaternion(q)); }
  wake() { if (!this.awake && !this.fixed && !this.gone) this.awake = true; this.calm = 0; }
  // turning response of the body to a torque x, in world space
  spin(x, out) { const { X, Y, Z } = this.col, i = this.I, u = x.dot(X) / i[0], v = x.dot(Y) / i[1], w = x.dot(Z) / i[2]; return out.set(X.x * u + Y.x * v + Z.x * w, X.y * u + Y.y * v + Z.y * w, X.z * u + Y.z * v + Z.z * w); }
  soft(arm, n) { a.crossVectors(arm, n); this.spin(a, b); return 1 / this.m + b.dot(a); }
  push(J, arm) { if (this.fixed) return; this.v.addScaledVector(J, 1 / this.m); a.crossVectors(arm, J); this.w.add(this.spin(a, b)); }
  at(arm, out) { return out.crossVectors(this.w, arm).add(this.v); }
  get upright() { return this.col.Y ? this.col.Y.y : 1; }
}
// the points of a body that can touch something, found afresh so that cans roll smoothly
const PTS = Array.from({ length: 12 }, () => new V3());
function points(t) {
  const c = t.col, K = t.K; if (K.sh === 'box') { let i = 0; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) PTS[i++].copy(t.p).addScaledVector(c.X, x * K.h[0]).addScaledVector(c.Y, y * K.h[1]).addScaledVector(c.Z, z * K.h[2]); return 8; }
  const Y = c.Y; t1.set(-Y.x * Y.y, 1 - Y.y * Y.y, -Y.z * Y.y); if (t1.lengthSq() < 1e-4) t1.copy(c.X); t1.normalize().negate(); a.crossVectors(Y, t1); let i = 0; for (const s of [-1, 1]) for (const [f, g] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) PTS[i++].copy(t.p).addScaledVector(Y, s * K.hh).addScaledVector(t1, f * K.r).addScaledVector(a, g * K.r); return 8;
}

const d1 = new V3(), reach = (t, n) => { const c = t.col, K = t.K; if (K.sh === 'box') return abs(n.dot(c.X)) * K.h[0] + abs(n.dot(c.Y)) * K.h[1] + abs(n.dot(c.Z)) * K.h[2]; const y = n.dot(c.Y); return abs(y) * K.hh + K.r * sqrt(max(0, 1 - y * y)); };

export class Toys {
  constructor(sim) { this.sim = sim; this.list = []; this.hits = []; this.pool = []; this.awakeN = 0; }
  add(kind, x, y, z, o = {}) { const t = new Toy(kind, new V3(x, y, z), o); t.id = this.list.length; this.list.push(t); return t; }
  reset() { for (const t of this.list) t.reset(); }
  // everything with its middle within r of p
  near(p, r, out = []) { out.length = 0; for (const t of this.list) if (!t.gone && !t.held && t.p.distanceToSquared(p) < (r + t.rad) ** 2) out.push(t); return out; }
  wakeAll(p, r) { for (const t of this.list) if (!t.gone && !t.held && t.p.distanceToSquared(p) < (r + t.rad) ** 2) t.wake(); }
  hit(A, B, col, n, dep, p) { const h = this.pool.pop() || { n: new V3(), ra: new V3(), rb: new V3() }; h.A = A; h.B = B; h.col = col; h.n.copy(n); h.dep = dep; h.ra.subVectors(p, A.p); if (B) h.rb.subVectors(p, B.p); h.jn = 0; h.jt = 0; this.hits.push(h); return h; }

  // n always points out of the other thing, into A
  against(A, col, B, np) {
    if (A.K.sh === 'ball') {
      const out = col.closest(A.p, c1); let dep; n1.subVectors(A.p, c1); const L = n1.length(); if (!out) dep = A.K.r + col.eject(A.p, n1); else if (col.tri && n1.dot(col.n) < 0) { if (L > .3) return; n1.copy(col.n); dep = A.K.r + L; } else { if (L < 1e-6) return; n1.divideScalar(L); dep = A.K.r - L; }
      if (dep > 0) this.hit(A, B, col, n1, dep, t1.copy(A.p).addScaledVector(n1, -(A.K.r - dep * .5))); return;
    }
    if (col.tri) return;
    for (let i = 0; i < np; i++) if (!col.closest(PTS[i], c1)) { const dep = col.eject(PTS[i], n1); if (dep < .8) this.hit(A, B, col, n1, dep, PTS[i]); }
  }
  // two things with edges: find the direction in which they overlap least, then every corner that pokes in
  pair(A, B) {
    d1.subVectors(A.p, B.p); let best = 9, n = 0; for (const T of [A, B]) { const c = T.col; for (let k = 0; k < (T.K.sh === 'box' ? 3 : 2); k++) { if (T.K.sh === 'box') a.copy(k === 0 ? c.X : k === 1 ? c.Y : c.Z); else if (k === 0) a.copy(c.Y); else { a.copy(d1).addScaledVector(c.Y, -d1.dot(c.Y)); if (a.lengthSq() < 1e-4) continue; a.normalize(); }
      const s = d1.dot(a), o = reach(A, a) + reach(B, a) - abs(s); if (o <= 0) return; if (o < best - 1e-3) { best = o; n1.copy(a).multiplyScalar(s < 0 ? -1 : 1); n = 1; } } } if (!n) return;
    let hits = 0; const eB = reach(B, n1), eA = reach(A, n1); for (let i = 0, m = points(A); i < m; i++) { const out = B.col.closest(PTS[i], c1); if (out && c1.distanceToSquared(PTS[i]) > 9e-4) continue; const dep = eB - n1.dot(t1.subVectors(PTS[i], B.p)); if (dep > 0) { this.hit(A, B, B.col, n1, min(dep, best), PTS[i]); hits++; } }
    for (let i = 0, m = points(B); i < m; i++) { const out = A.col.closest(PTS[i], c1); if (out && c1.distanceToSquared(PTS[i]) > 9e-4) continue; const dep = eA + n1.dot(t1.subVectors(PTS[i], A.p)); if (dep > 0) { this.hit(A, B, B.col, n1, min(dep, best), PTS[i]); hits++; } }
    if (!hits && best < .3) this.hit(A, B, B.col, n1, best * .5, t1.copy(A.p).add(B.p).multiplyScalar(.5));
  }
  step(dt) {
    const S = this.sim, L = this.list, act = []; for (const h of this.hits) this.pool.push(h); this.hits.length = 0;
    for (const t of L) { if (t.gone) { t.goneT += dt; continue; } if (t.held) continue; if (t.awake && t.on && (t.on.gone || t.on.held)) t.on = null; if (!t.awake && !t.fixed && t.on && (t.on.awake || t.on.gone || t.on.held)) { t.wake(); t.on = null; } if (t.awake) act.push(t); }
    this.awakeN = act.length;
    for (const t of act) {
      t.thrown = max(0, t.thrown - dt); t.v.y -= GRAV * dt; if (t.K.air) t.v.multiplyScalar(exp(-t.K.air * dt)); const sp = t.v.length(); if (sp > 32) t.v.multiplyScalar(32 / sp); t.w.multiplyScalar(exp(-.5 * dt)); const ws = t.w.length(); if (ws > 40) t.w.multiplyScalar(40 / ws);
      const np = t.K.sh === 'ball' ? 0 : points(t), M = t.rad + .05;
      for (const c of S.grid.at(t.p)) { if (!c.on) continue; const R = c.rad + M; if (t.p.distanceToSquared(c.c) < R * R) this.against(t, c, null, np); }
      for (const c of S.kin) if (c.on && t.p.distanceToSquared(c.c) < (c.rad + M) ** 2) this.against(t, c, null, np);
      for (const o of L) { if (o === t || o.gone || o.held || (o.awake && o.id < t.id)) continue; const R = o.rad + t.rad; if (t.p.distanceToSquared(o.p) > R * R) continue; if (t.K.sh === 'ball') this.against(t, o.col, o, 0); else if (o.K.sh === 'ball') this.against(o, t.col, t, 0); else this.pair(t, o); }
    }
    const H = this.hits; for (const h of H) {
      const { A, B, n } = h; A.at(h.ra, a.set(0, 0, 0)); c1.copy(A.v).add(t1.crossVectors(A.w, h.ra)); if (B) c1.sub(t1.crossVectors(B.w, h.rb)).sub(B.v); else if (h.col.ent) { t1.copy(A.p).add(h.ra).sub(h.col.c); t1.crossVectors(h.col.w, t1).add(h.col.v); c1.sub(t1); }
      const vn = c1.dot(n); h.vn0 = vn; h.e = vn < -1.4 ? max(A.K.e, B ? B.K.e : 0) : 0; if (B && !B.awake && !B.fixed && (vn < -.12 || h.dep > .06)) B.wake(); if (B) { if (n.y > .5) A.on = B; else if (n.y < -.5) B.on = A; } const k = B && B.awake ? A.soft(h.ra, n) + B.soft(h.rb, n) : A.soft(h.ra, n); h.k = 1 / k; h.mu = sqrt(A.K.mu * (B ? B.K.mu : .8)) * (h.col.slick && !B ? .15 : 1);
    }
    for (let it = 0; it < 5; it++) for (const h of H) {
      const { A, B, n } = h, two = B && B.awake; c1.copy(A.v).add(t1.crossVectors(A.w, h.ra)); if (two) c1.sub(t1.crossVectors(B.w, h.rb)).sub(B.v); else if (!B && h.col.ent) { t1.copy(A.p).add(h.ra).sub(h.col.c); t1.crossVectors(h.col.w, t1).add(h.col.v); c1.sub(t1); }
      const vn = c1.dot(n); let j = (-(vn + h.e * h.vn0)) * h.k; const o = h.jn; h.jn = max(0, o + j); j = h.jn - o; t1.copy(n).multiplyScalar(j); A.push(t1, h.ra); if (two) { t1.negate(); B.push(t1, h.rb); }
      c1.addScaledVector(n, -vn); const vt = c1.length(); if (vt > 1e-4) { c1.divideScalar(vt); const kt = A.soft(h.ra, c1) + (two ? B.soft(h.rb, c1) : 0); let mu = h.mu; if (A.K.roll && n.y > .5) mu *= abs(c1.dot(A.col.Z)) > .7 ? .03 : 1.2; const jt = min(vt / kt, max(0, mu * h.jn - h.jt)); h.jt += jt; t1.copy(c1).multiplyScalar(-jt); A.push(t1, h.ra); if (two) { t1.negate(); B.push(t1, h.rb); } }
    }
    for (const h of H) { const { A, B, n } = h, d = max(0, h.dep - .006) * .3; if (B && B.awake) { const s = A.m + B.m; A.p.addScaledVector(n, d * B.m / s); B.p.addScaledVector(n, -d * A.m / s); } else A.p.addScaledVector(n, d); if (h.vn0 < -2.2 && h.jn > 0) this.bang(h, -h.vn0); }
    for (const t of act) {
      if (t.gone) continue; t.p.addScaledVector(t.v, dt); const w = t.w.length(); if (w > 1e-5) { q1.setFromAxisAngle(a.copy(t.w).divideScalar(w), w * dt); t.turnTo(t.q.premultiply(q1).normalize()); }
      if (t.K.sh === 'ball' && t.v.lengthSq() < 9) { t.w.multiplyScalar(exp(-.9 * dt)); } const s = t.v.lengthSq() + t.w.lengthSq() * t.rad * t.rad * .3; if (s < .4) { const k = exp(-2.5 * dt); t.v.multiplyScalar(k); t.w.multiplyScalar(k); } t.calm = s < .14 ? t.calm + dt : 0; if (t.calm > .55) { t.awake = false; t.v.set(0, 0, 0); t.w.set(0, 0, 0); }
      if (t.K.spill && !t.spilt && t.upright < .45) { t.spilt = true; S.spill?.(t); }
      if (t.p.y < -4 || !Number.isFinite(t.p.x + t.p.y + t.p.z)) t.reset();
    }
  }
  // something struck something: noise, and maybe pieces
  bang(h, v) {
    const { A, B } = h, S = this.sim; if (A.quiet > S.t) return; A.quiet = S.t + .09; S.knock?.(A, v, h.col, B); if (A.K.brk && v > A.K.brk) this.smash(A, v, h.n); if (B && B.K.brk && v > B.K.brk && !B.gone) this.smash(B, v, h.n);
  }
  smash(t, v = 6, n = UP) { if (t.gone) return; t.gone = true; t.goneT = 0; t.awake = false; t.col.on = false; this.sim.smashed?.(t, v, n); }
}
