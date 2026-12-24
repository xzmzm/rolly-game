// Collision shapes. Every shape answers one question: "what is your closest
// point to p?" The wheel is then tested as a cylinder via its support function,
// which gives smooth rolling over edges, seams, ramps and loops.
import { Vector3 as V3, Quaternion } from 'three';

const t1 = new V3(), t2 = new V3(), t3 = new V3(), t4 = new V3(), t5 = new V3();

export class Box {
  constructor(c, q, h, o = {}) {
    this.c = c.clone(); this.h = h.clone();
    this.X = new V3(); this.Y = new V3(); this.Z = new V3();
    this.v = new V3(); this.w = new V3();
    this.q = new Quaternion();
    this.setQ(q); this.rad = h.length(); this.on = true;
    this.surf = 'wood'; this.ent = null; this.bounce = 0;
    Object.assign(this, o);
  }
  setQ(q) {
    this.q.copy(q);
    this.X.set(1, 0, 0).applyQuaternion(q);
    this.Y.set(0, 1, 0).applyQuaternion(q);
    this.Z.set(0, 0, 1).applyQuaternion(q);
  }
  // Writes the closest point to `out`; returns false if p is inside the box.
  closest(p, out) {
    t1.subVectors(p, this.c);
    const h = this.h;
    let x = t1.dot(this.X), y = t1.dot(this.Y), z = t1.dot(this.Z);
    const inside = Math.abs(x) < h.x && Math.abs(y) < h.y && Math.abs(z) < h.z;
    x = Math.max(-h.x, Math.min(h.x, x));
    y = Math.max(-h.y, Math.min(h.y, y));
    z = Math.max(-h.z, Math.min(h.z, z));
    out.copy(this.c).addScaledVector(this.X, x).addScaledVector(this.Y, y).addScaledVector(this.Z, z);
    return !inside;
  }
  // p is inside: shortest way out. Returns penetration depth, writes normal.
  eject(p, n) {
    t1.subVectors(p, this.c);
    const x = t1.dot(this.X), y = t1.dot(this.Y), z = t1.dot(this.Z), h = this.h;
    const dx = h.x - Math.abs(x), dy = h.y - Math.abs(y), dz = h.z - Math.abs(z);
    if (dy <= dx && dy <= dz) { n.copy(this.Y).multiplyScalar(y < 0 ? -1 : 1); return dy; }
    if (dx <= dz) { n.copy(this.X).multiplyScalar(x < 0 ? -1 : 1); return dx; }
    n.copy(this.Z).multiplyScalar(z < 0 ? -1 : 1); return dz;
  }
  bounds() {
    const a = this, e = (k) => Math.abs(a.X[k]) * a.h.x + Math.abs(a.Y[k]) * a.h.y + Math.abs(a.Z[k]) * a.h.z;
    return [this.c.x - e('x'), this.c.z - e('z'), this.c.x + e('x'), this.c.z + e('z')];
  }
}

export class Cyl { // upright cylinder
  constructor(c, r, hh, o = {}) {
    this.c = c.clone(); this.r = r; this.hh = hh;
    this.v = new V3(); this.w = new V3(); this.rad = Math.hypot(r, hh); this.on = true;
    this.surf = 'post'; this.ent = null; this.bounce = 0;
    Object.assign(this, o);
  }
  closest(p, out) {
    const dx = p.x - this.c.x, dy = p.y - this.c.y, dz = p.z - this.c.z;
    const d = Math.hypot(dx, dz), inside = d < this.r && Math.abs(dy) < this.hh;
    const k = d > this.r ? this.r / d : 1;
    out.set(this.c.x + dx * k, this.c.y + Math.max(-this.hh, Math.min(this.hh, dy)), this.c.z + dz * k);
    return !inside;
  }
  eject(p, n) {
    const dx = p.x - this.c.x, dy = p.y - this.c.y, dz = p.z - this.c.z, d = Math.hypot(dx, dz);
    if (this.hh - Math.abs(dy) < this.r - d) { n.set(0, dy < 0 ? -1 : 1, 0); return this.hh - Math.abs(dy); }
    if (d < 1e-4) n.set(1, 0, 0); else n.set(dx / d, 0, dz / d);
    return this.r - d;
  }
  bounds() { return [this.c.x - this.r, this.c.z - this.r, this.c.x + this.r, this.c.z + this.r]; }
}

export class Tri { // one-sided triangle, used for curved tracks
  constructor(a, b, c, o = {}) {
    this.a = a; this.b = b; this.cc = c;
    this.n = new V3().subVectors(b, a).cross(t1.subVectors(c, a)).normalize();
    this.c = new V3().add(a).add(b).add(c).multiplyScalar(1 / 3);
    this.v = new V3(); this.w = new V3(); this.on = true; this.tri = true;
    this.rad = Math.max(a.distanceTo(this.c), b.distanceTo(this.c), c.distanceTo(this.c));
    this.surf = 'wood'; this.ent = null; this.bounce = 0; this.sticky = false;
    Object.assign(this, o);
  }
  closest(p, out) { // Ericson, Real-Time Collision Detection 5.1.5
    const a = this.a, b = this.b, c = this.cc;
    const ab = t1.subVectors(b, a), ac = t2.subVectors(c, a), ap = t3.subVectors(p, a);
    const d1 = ab.dot(ap), d2 = ac.dot(ap);
    if (d1 <= 0 && d2 <= 0) { out.copy(a); return true; }
    const bp = t4.subVectors(p, b), d3 = ab.dot(bp), d4 = ac.dot(bp);
    if (d3 >= 0 && d4 <= d3) { out.copy(b); return true; }
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { out.copy(a).addScaledVector(ab, d1 / (d1 - d3)); return true; }
    const cp = t5.subVectors(p, c), d5 = ab.dot(cp), d6 = ac.dot(cp);
    if (d6 >= 0 && d5 <= d6) { out.copy(c); return true; }
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { out.copy(a).addScaledVector(ac, d2 / (d2 - d6)); return true; }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      out.copy(b).lerp(c, (d4 - d3) / (d4 - d3 + d5 - d6)); return true;
    }
    const k = 1 / (va + vb + vc);
    out.copy(a).addScaledVector(ab, vb * k).addScaledVector(ac, vc * k);
    return true;
  }
  bounds() {
    const { a, b, cc: c } = this;
    return [Math.min(a.x, b.x, c.x), Math.min(a.z, b.z, c.z), Math.max(a.x, b.x, c.x), Math.max(a.z, b.z, c.z)];
  }
}

export class Rod { // cylinder lying at any angle, axis along its local Y
  constructor(c, q, r, hh, o = {}) {
    this.c = c.clone(); this.r = r; this.hh = hh; this.q = q.clone();
    this.X = new V3(1, 0, 0).applyQuaternion(q); this.Y = new V3(0, 1, 0).applyQuaternion(q); this.Z = new V3(0, 0, 1).applyQuaternion(q);
    this.v = new V3(); this.w = new V3(); this.rad = Math.hypot(r, hh); this.on = true;
    this.surf = 'post'; this.ent = null; this.bounce = 0;
    Object.assign(this, o);
  }
  setQ(q) { this.q.copy(q); this.X.set(1, 0, 0).applyQuaternion(q); this.Y.set(0, 1, 0).applyQuaternion(q); this.Z.set(0, 0, 1).applyQuaternion(q); }
  closest(p, out) {
    t1.subVectors(p, this.c);
    const x = t1.dot(this.X), y = t1.dot(this.Y), z = t1.dot(this.Z), d = Math.hypot(x, z), inside = d < this.r && Math.abs(y) < this.hh, k = d > this.r ? this.r / d : 1;
    out.copy(this.c).addScaledVector(this.X, x * k).addScaledVector(this.Y, Math.max(-this.hh, Math.min(this.hh, y))).addScaledVector(this.Z, z * k);
    return !inside;
  }
  eject(p, n) {
    t1.subVectors(p, this.c);
    const x = t1.dot(this.X), y = t1.dot(this.Y), z = t1.dot(this.Z), d = Math.hypot(x, z);
    if (this.hh - Math.abs(y) < this.r - d) { n.copy(this.Y).multiplyScalar(y < 0 ? -1 : 1); return this.hh - Math.abs(y); }
    if (d < 1e-4) n.copy(this.X); else n.copy(this.X).multiplyScalar(x / d).addScaledVector(this.Z, z / d);
    return this.r - d;
  }
  ray(p, d, max) {
    t1.subVectors(p, this.c);
    const ox = t1.dot(this.X), oy = t1.dot(this.Y), oz = t1.dot(this.Z), dx = d.dot(this.X), dy = d.dot(this.Y), dz = d.dot(this.Z);
    let lo = 0, hi = max; const A = dx * dx + dz * dz, B = ox * dx + oz * dz, C = ox * ox + oz * oz - this.r * this.r;
    if (A > 1e-8) { const D = B * B - A * C; if (D < 0) return Infinity; const s = Math.sqrt(D); lo = Math.max(lo, (-B - s) / A); hi = Math.min(hi, (-B + s) / A); } else if (C > 0) return Infinity;
    if (Math.abs(dy) > 1e-6) { const a = (-this.hh - oy) / dy, b = (this.hh - oy) / dy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } else if (Math.abs(oy) > this.hh) return Infinity;
    return lo <= hi ? lo : Infinity;
  }
  bounds() { const e = (k) => Math.abs(this.Y[k]) * this.hh + this.r; return [this.c.x - e('x'), this.c.z - e('z'), this.c.x + e('x'), this.c.z + e('z')]; }
}

export class Ball {
  constructor(c, r, o = {}) {
    this.c = c.clone(); this.r = this.rad = r; this.v = new V3(); this.w = new V3(); this.on = true;
    this.surf = 'post'; this.ent = null; this.bounce = 0; Object.assign(this, o);
  }
  closest(p, out) { out.subVectors(p, this.c); const l = out.length(); if (l < 1e-6) out.set(0, this.r, 0); else out.multiplyScalar(this.r / l); out.add(this.c); return l >= this.r; }
  eject(p, n) { n.subVectors(p, this.c); const l = n.length(); if (l < 1e-6) n.set(0, 1, 0); else n.divideScalar(l); return this.r - l; }
  ray(p, d, max) { t1.subVectors(p, this.c); const b = t1.dot(d), D = b * b - t1.lengthSq() + this.r * this.r; if (D < 0) return Infinity; const s = Math.sqrt(D); if (-b + s < 0) return Infinity; const t = Math.max(0, -b - s); return t <= max ? t : Infinity; }
  bounds() { return [this.c.x - this.r, this.c.z - this.r, this.c.x + this.r, this.c.z + this.r]; }
}

const CELL = 6, PAD = 1.4;
export class Grid {
  constructor(cols, PAD_ = PAD) {
    const PAD = PAD_;
    this.m = new Map(); this.empty = [];
    for (const c of cols) {
      const [x0, z0, x1, z1] = c.bounds();
      for (let i = Math.floor((x0 - PAD) / CELL); i <= Math.floor((x1 + PAD) / CELL); i++)
        for (let j = Math.floor((z0 - PAD) / CELL); j <= Math.floor((z1 + PAD) / CELL); j++) {
          const k = i * 73856093 ^ j * 19349663;
          let a = this.m.get(k); if (!a) this.m.set(k, a = []);
          a.push(c);
        }
    }
  }
  at(p) { return this.m.get(Math.floor(p.x / CELL) * 73856093 ^ Math.floor(p.z / CELL) * 19349663) || this.empty; }
}

// Ray vs box/cylinder/triangle; returns distance or Infinity.
const o = new V3();
export function rayCol(col, p, d, max) {
  if (!col.on) return Infinity;
  if (col.ray) return col.ray(p, d, max);
  if (col.tri) {
    const den = d.dot(col.n); if (Math.abs(den) < 1e-5) return Infinity;
    const t = o.subVectors(col.a, p).dot(col.n) / den;
    if (t < 0 || t > max) return Infinity;
    o.copy(p).addScaledVector(d, t);
    const c1 = t1.subVectors(col.b, col.a).cross(t2.subVectors(o, col.a)).dot(col.n);
    const c2 = t1.subVectors(col.cc, col.b).cross(t2.subVectors(o, col.b)).dot(col.n);
    const c3 = t1.subVectors(col.a, col.cc).cross(t2.subVectors(o, col.cc)).dot(col.n);
    return c1 >= 0 && c2 >= 0 && c3 >= 0 ? t : Infinity;
  }
  let lo = 0, hi = max;
  if (col.h) {
    o.subVectors(p, col.c);
    for (const [A, h] of [[col.X, col.h.x], [col.Y, col.h.y], [col.Z, col.h.z]]) {
      const e = o.dot(A), f = d.dot(A);
      if (Math.abs(f) < 1e-6) { if (Math.abs(e) > h) return Infinity; continue; }
      const a = (-h - e) / f, b = (h - e) / f;
      lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      if (lo > hi) return Infinity;
    }
    return lo;
  }
  const ox = p.x - col.c.x, oz = p.z - col.c.z, A = d.x * d.x + d.z * d.z, B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - col.r * col.r;
  if (A > 1e-8) {
    const D = B * B - A * C; if (D < 0) return Infinity;
    const s = Math.sqrt(D); lo = Math.max(lo, (-B - s) / A); hi = Math.min(hi, (-B + s) / A);
  } else if (C > 0) return Infinity;
  if (Math.abs(d.y) > 1e-6) {
    const a = (col.c.y - col.hh - p.y) / d.y, b = (col.c.y + col.hh - p.y) / d.y;
    lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
  } else if (Math.abs(p.y - col.c.y) > col.hh) return Infinity;
  return lo <= hi ? lo : Infinity;
}
