// Turtle-style level kit. A cursor sits on the front edge of the last piece;
// each call adds colliders, a render description, and the racing line.
import { Vector3 as V3, Quaternion, MathUtils } from 'three';
import { Box, Cyl, Tri } from './collide.js';
import * as E from './entities.js';
const D = MathUtils.degToRad;

export class Builder {
  constructor() {
    this.c = new V3(); this.yaw = 0; this.statics = []; this.ents = []; this.pieces = []; this.path = []; this.cheese = []; this.gold = []; this.cps = []; this.hints = []; this.props = [];
    this.last = null;
  }
  get F() { return new V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  get S() { return new V3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }
  pt(s, d, h = 0) { return this.c.clone().addScaledVector(this.S, s).addScaledVector(this.F, d).add(new V3(0, h, 0)); }
  way(s, d, h = 0, o = {}) { this.path.push({ p: this.pt(s, d, h + .8), ...o }); return this; }
  box(p, yaw, hx, hy, hz, o = {}, pitch = 0) { const b = new Box(p, E.yawQ(yaw, pitch), new V3(hx, hy, hz), o); this.statics.push(b); return b; }

  // --- pickups -------------------------------------------------------------
  ch(...list) { for (const [s, d, h = 0] of list) this.cheese.push(this.pt(s, d, h + .95)); return this; }
  row(s, d0, d1, n, h = 0) { for (let i = 0; i < n; i++) this.cheese.push(this.pt(s, d0 + (d1 - d0) * (n > 1 ? i / (n - 1) : 0), h + .95)); return this; }
  au(s, d, h = 0) { this.gold.push(this.pt(s, d, h + 1.2)); return this; }
  hint(keys, text, s = 0, d = 0, r = 9) { this.hints.push({ p: this.pt(s, d), keys, text, r }); return this; }

  // --- platforms -----------------------------------------------------------
  // fence: any of l r f b (sides), under: 'blocks' puts toy blocks beneath.
  plat(o) {
    const { w = 10, l = 10, th = .9, side = 0, fence = '', exit = 'f', at = .5 } = o;
    this.c.addScaledVector(this.S, side);
    const mid = this.pt(0, l / 2), deep = o.under ? Math.max(th, (o.uh || 1.7) + .3) : th; this.box(mid.clone().add(new V3(0, -deep / 2, 0)), this.yaw, w / 2, deep / 2, l / 2); // block fronts are solid, or you wedge under the lip
    this.pieces.push({ type: 'plat', pos: mid, yaw: this.yaw, w, l, th, stripe: o.stripe || 'yellow', under: o.under, uh: o.uh || 1.7, fence, exit, lamps: o.lamps, tint: o.tint });
    const rope = (p, yaw, hl) => this.box(p.add(new V3(0, .55, 0)), yaw, hl, .55, .06, { surf: 'rope' });
    if (fence.includes('l')) rope(this.pt(-w / 2 + .3, l / 2), this.yaw + Math.PI / 2, l / 2);
    if (fence.includes('r')) rope(this.pt(w / 2 - .3, l / 2), this.yaw + Math.PI / 2, l / 2);
    if (fence.includes('b')) rope(this.pt(0, .3), this.yaw, w / 2);
    if (fence.includes('f')) rope(this.pt(0, l - .3), this.yaw, w / 2);
    if (!o.noway) this.way(0, Math.min(1.2, l * .3));
    this.last = { w, l, yaw: this.yaw, mid };
    if (o.with) o.with(this, l, w); // decorate in local coordinates before the cursor moves
    if (exit === 'f') { if (!o.noway) this.way(0, l - .9, 0, o.edge || {}); this.c.copy(this.pt(0, l)); }
    else {
      const sgn = exit === 'r' ? 1 : -1; this.way(0, l * at); this.c.copy(this.pt(sgn * w / 2, l * at)); this.yaw -= sgn * Math.PI / 2; this.way(0, -.9, 0, o.edge || {});
    }
    return this;
  }
  // Empty air. Marks the previous edge as a jump for the racing line.
  gap(d, dh = 0, o = {}) {
    const e = this.path[this.path.length - 1]; if (o.jump !== false) { e.jump = o.hold ?? .3; if (o.flip) e.flip = o.flip; if (o.v) e.v = o.v; if (o.back) e.p.addScaledVector(this.F, -o.back); }
    if (o.cheese) for (let i = 0; i < o.cheese; i++) { const k = (i + .5) / o.cheese; this.cheese.push(this.pt(0, d * k, dh * k + .95 + 4 * k * (1 - k) * (o.arc ?? 1.9))); }
    this.c.copy(this.pt(o.side || 0, d, dh)); return this;
  }
  // A block-fronted ledge you hop up onto.
  step(rise, o = {}) { this.gap(0, rise, { back: o.back ?? 3.2, hold: .3 }); return this.plat({ under: 'blocks', uh: rise, th: .55, ...o }); }
  ramp({ w = 6, l = 8, rise = 2, th = .5, stripe = 'red', style, edge }) {
    const pitch = Math.atan2(rise, l), len = Math.hypot(rise, l), mid = this.pt(0, l / 2, rise / 2), q = E.yawQ(this.yaw, pitch);
    const up = new V3(0, 1, 0).applyQuaternion(q); this.box(mid.clone().addScaledVector(up, -th / 2), this.yaw, w / 2, th / 2, len / 2, {}, pitch);
    this.pieces.push({ type: 'plat', pos: mid, yaw: this.yaw, pitch, w, l: len, th, stripe, fence: '', style });
    this.way(0, l * .2, rise * .2); this.c.copy(this.pt(0, l, rise)); this.way(0, -.4, 0, edge || {}); return this;
  }
  beam(w, l, o = {}) { return this.plat({ w, l, th: .45, style: 'beam', stripe: 'yellow', tint: 1.08, ...o }); }

  // Coaster-style ribbon. segs: {l, turn, pitch, roll, bank, shift} in degrees.
  ribbon({ w = 6, lip = .9, cheese = false, segs, step = .75, rail = true, coins }) {
    const P = this.c.clone(), F = this.F, U = new V3(0, 1, 0), R = this.S, rows = []; const q = new Quaternion(), start = this.path.length;
    let dist = 0, cum = 0; const total = segs.reduce((a, s) => a + s.l, 0);
    const row = (bank) => {
      const u = U.clone().applyAxisAngle(F, bank), rr = new V3().crossVectors(F, u).normalize(), pts = [];
      const fade = Math.min(1, dist / 5, (total - dist) / 5); // flat at both ends so it joins platforms
      for (let i = 0; i <= 8; i++) { const x = i / 4 - 1; pts.push(P.clone().addScaledVector(rr, x * w / 2).addScaledVector(u, lip * Math.abs(x) ** 2.6 * Math.max(0, fade))); }
      rows.push({ pts, u: u.clone(), f: F.clone(), p: P.clone(), d: dist });
    };
    row(0);
    for (const s of segs) {
      const n = Math.max(2, Math.round(s.l / step)), ds = s.l / n, side = R.clone();
      for (let i = 1; i <= n; i++) {
        if (s.turn) q.setFromAxisAngle(U, -D(s.turn) / n), F.applyQuaternion(q), R.applyQuaternion(q);
        if (s.wturn) q.setFromAxisAngle(new V3(0, 1, 0), -D(s.wturn) / n), F.applyQuaternion(q), R.applyQuaternion(q), U.applyQuaternion(q);
        if (s.pitch) q.setFromAxisAngle(R, D(s.pitch) / n), F.applyQuaternion(q), U.applyQuaternion(q);
        if (s.roll) q.setFromAxisAngle(F, D(s.roll) / n), U.applyQuaternion(q), R.applyQuaternion(q);
        F.normalize(); R.crossVectors(F, U).normalize(); U.crossVectors(R, F).normalize();
        P.addScaledVector(F, ds); if (s.shift) P.addScaledVector(side, s.shift / n);
        dist += ds; row(s.bank ? D(s.bank) * Math.sin(Math.PI * i / n) ** .7 : 0);
        cum += ds; if (cum > 2.6) { cum = 0; this.path.push({ p: P.clone().addScaledVector(rows[rows.length - 1].u, .8), rib: true, v: s.v }); }
        if (s.coins && i % s.coins === 0) this.cheese.push(P.clone().addScaledVector(rows[rows.length - 1].u, .95 + (s.ch || 0)).addScaledVector(R, s.cs || 0));
        if (s.gold && i === Math.round(n * s.gold)) this.gold.push(P.clone().addScaledVector(rows[rows.length - 1].u, 1.2).addScaledVector(R, s.gs || 0));
      }
    }
    for (let i = 1; i < rows.length; i++) for (let k = 0; k < 8; k++) {
      const a = rows[i - 1].pts[k], b = rows[i - 1].pts[k + 1], c = rows[i].pts[k + 1], d = rows[i].pts[k], o = { sticky: cheese, surf: cheese ? 'cheese' : 'wood' };
      this.statics.push(new Tri(a, b, c, o), new Tri(a, c, d, o));
    }
    this.pieces.push({ type: 'ribbon', rows, w, cheese, rail });
    this.c.copy(P); this.yaw = Math.atan2(-F.x, -F.z); this.path[this.path.length - 1].p.copy(this.pt(0, -.6, .8)); return this;
  }

  // --- set dressing with collision ----------------------------------------
  hurdle(s, d, w = 4, h = .75, yaw = 0) { const p = this.pt(s, d, h / 2); this.box(p, this.yaw + yaw, w / 2, h / 2, .16, { surf: 'post' }); this.pieces.push({ type: 'hurdle', pos: this.pt(s, d), yaw: this.yaw + yaw, w, h }); return this; }
  bollard(s, d, h = 1.5) { const p = this.pt(s, d, h / 2); this.statics.push(new Cyl(p, .26, h / 2)); this.pieces.push({ type: 'bollard', pos: this.pt(s, d), h }); return this; }
  blocks(s, d, n = 1, size = 1.7, yaw = 0, stack = 1) {
    for (let j = 0; j < stack; j++) for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * size, y = this.yaw + yaw, p = this.pt(s, d, size / 2 + j * size).add(new V3(Math.cos(y) * off, 0, -Math.sin(y) * off));
      this.box(p, y, size / 2, size / 2, size / 2, { surf: 'block' }); this.pieces.push({ type: 'block', pos: p, yaw: y, size, face: (i + j) % 3 });
    } return this;
  }
  arch(s, d, w = 5, h = 4.6, yaw = 0) { for (const k of [-1, 1]) { const y = this.yaw + yaw, p = this.pt(s, d, h / 2).add(new V3(Math.cos(y) * k * w / 2, 0, -Math.sin(y) * k * w / 2)); this.statics.push(new Cyl(p, .24, h / 2)); } this.pieces.push({ type: 'arch', pos: this.pt(s, d), yaw: this.yaw + yaw, w, h }); return this; }
  wall(s, d, w, h, yaw = 0) { this.box(this.pt(s, d, h / 2), this.yaw + yaw, w / 2, h / 2, .3, { surf: 'block' }); this.pieces.push({ type: 'wall', pos: this.pt(s, d), yaw: this.yaw + yaw, w, h }); return this; }

  // --- entities ------------------------------------------------------------
  ent(e) { this.ents.push(e); return this; }
  spinner(s, d, h, o) { return this.ent(new E.Spinner({ pos: this.pt(s, d, h), yaw: this.yaw, ...o })); }
  hammer(s, d, o = {}) { const len = o.len || 6; return this.ent(new E.Hammer({ pos: this.pt(s, d, len + 1.05 * (o.size || 1)), yaw: this.yaw, ...o })); }
  boost(s, d, o = {}) { return this.ent(new E.Boost({ pos: this.pt(s, d), yaw: this.yaw + D(o.turn || 0), ...o })); }
  trap(s, d, o = {}) { return this.ent(new E.Trap({ pos: this.pt(s, d), yaw: this.yaw, ...o })); }
  // Launcher aimed at a landing spot: dist ahead, rise, apex height.
  trapTo(s, d, dist, rise, apex, o = {}) { const G = 27, up = Math.sqrt(2 * G * apex), T = up / G + Math.sqrt(2 * (apex - rise) / G); return this.trap(s, d, { up, out: dist / T, aim: true, ...o }); }
  bumper(s, d, o = {}) { return this.ent(new E.Bumper({ pos: this.pt(s, d), yaw: this.yaw, ...o })); }
  pins(s, d, o = {}) { return this.ent(new E.Pins({ pos: this.pt(s, d), yaw: this.yaw, ...o })); }
  crate(s, d, h = 0, o = {}) { return this.ent(new E.Crate({ pos: this.pt(s, d, h), yaw: this.yaw + (o.turn || 0), ...o })); }
  crates(s, d, nx, ny = 1, size = .8) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) this.crate(s + (i - (nx - 1) / 2) * size * 2.08, d, j * size * 2.02, { s: size, turn: ((i * 7 + j * 3) % 5 - 2) * .03 }); return this; }
  paw(s, d, o = {}) { return this.ent(new E.Paw({ pos: this.pt(s, d), yaw: this.yaw, ...o })); }
  // These occupy the path, so they advance the cursor like plat().
  mover({ w = 5, l = 5, move, period, phase, edge }) {
    const m = this.S.multiplyScalar(move[0]).addScaledVector(this.F, move[1]).add(new V3(0, move[2] || 0, 0)), pos = this.pt(0, l / 2);
    const e = new E.Mover({ pos, yaw: this.yaw, w, l, move: m, period: period ?? 5, phase: phase ?? 0 }); this.ents.push(e);
    this.path[this.path.length - 1].wait = e; this.path.push({ p: this.pt(0, l * .5, .8), ride: e, ent: e }); this.way(0, l - .8, 0, edge || { jump: .2 }); this.path[this.path.length - 1].ent = e;
    this.c.copy(this.pt(0, l)); return this;
  }
  seesaw(o = {}) { const l = o.l || 13; this.ents.push(new E.Seesaw({ pos: this.pt(0, l / 2), yaw: this.yaw, ...o })); this.way(0, 1); this.way(0, l - .8, 0, o.edge || {}); this.c.copy(this.pt(0, l)); return this; }
  crumble(n, { w = 3, l = 3, gap = .12, zig = 0 } = {}) {
    for (let i = 0; i < n; i++) { const s = zig ? (i % 2 ? zig : -zig) : 0; this.ents.push(new E.Crumble({ pos: this.pt(s, l / 2 + i * (l + gap)), yaw: this.yaw, w, l })); this.way(s, l / 2 + i * (l + gap)); }
    this.c.copy(this.pt(0, n * (l + gap))); return this;
  }

  // --- flow ----------------------------------------------------------------
  cp(s = 0, d = 0, r = 5, yaw = 0) { this.cps.push({ pos: this.pt(s, d), yaw: this.yaw + D(yaw), r, lit: false }); return this; }
  finish(s = 0, d = 0, w = 7) { this.fin = { pos: this.pt(s, d), yaw: this.yaw, fwd: this.F, right: this.S, w }; this.way(s, d - 2); this.way(s, d + 1.6); for (const k of [-1, 1]) this.statics.push(new Cyl(this.pt(s + k * (w / 2 + .5), d, 2), .6, 2)); return this; }
  yarn(o) { this._yarn = { trigD: o.trigger ?? 0, startI: this.path.length - 1, o }; const e = new E.Yarn({ pos: this.c.clone(), yaw: this.yaw, from: 0, trig: 0, to: 0, ...o }); this._y = e; this.ents.push(e); return this; }
  yarnEnd() { this._yarn.endI = this.path.length - 1; const y = this._y; (this._ys ||= []).push([y, this._yarn]); return this; }

  build(meta) {
    const len = [0]; for (let i = 1; i < this.path.length; i++) len.push(len[i - 1] + this.path[i].p.distanceTo(this.path[i - 1].p));
    // yarn rides on the surface, so its path is the racing line lowered to the floor
    for (const [y, o] of this._ys || []) { y.from = len[o.startI]; y.trig = y.from + o.trigD; y.to = len[o.endI]; y.floor = -.8; }
    return { ...meta, statics: this.statics, ents: this.ents, pieces: this.pieces, path: this.path, cheese: this.cheese, gold: this.gold, cps: this.cps, hints: this.hints, finish: this.fin, length: len[len.length - 1] };
  }
}
