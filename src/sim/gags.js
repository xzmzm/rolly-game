// Everything in the house that does something: traps, rakes, falling anvils,
// a swinging pan, a seesaw, a toaster, a dog. Each owns its state and timing;
// colliders that move go into sim.kin, so wheel and loose things feel them.
import { Vector3 as V3, Quaternion, MathUtils } from 'three';
import { Box, Cyl, Ball } from './collide.js';
const { clamp, lerp, smoothstep } = MathUtils, { abs, max, min, hypot, sin, cos, PI, exp, sign, floor, sqrt } = Math, UP = new V3(0, 1, 0), a = new V3(), b = new V3(), q1 = new Quaternion(), q2 = new Quaternion();
const yawQ = (y) => new Quaternion().setFromAxisAngle(UP, y), flat = (p, q) => hypot(p.x - q.x, p.z - q.z);

class Gag {
  constructor(S, o) { this.S = S; const { at, ...rest } = o; Object.assign(this, rest); this.pos = new V3(...at); this.yaw = o.yaw || 0; this.q = yawQ(this.yaw); this.right = new V3(1, 0, 0).applyQuaternion(this.q); this.fwd = new V3(0, 0, -1).applyQuaternion(this.q); }
  reset() {} step() {}
  kin(c, moving = true) { c.ent = this; c.surf = c.surf || 'gag'; c.moving = moving; this.S.kin.push(c); return c; }
  local(p, out) { out.subVectors(p, this.pos); return out.set(out.dot(this.right), out.y, out.dot(this.fwd)); }
  // is the mouse rolling about here?
  mouse(r, h = .7, p = this.pos) { const P = this.S.pl; return (P.state === 'ride' || P.state === 'tip') && flat(P.p, p) < r && P.p.y - P.R - p.y < h && P.p.y - P.R - p.y > -.8; }
  paw(r, h = .8, p = this.pos) { const c = this.S.cat; return c.awake && c.st !== 'held' && flat(c.p, p) < r && c.p.y - p.y < h && c.p.y - p.y > -.8; }
  // will the cat be on this spot t seconds from now?
  due(t, r, p = this.pos) { const c = this.S.cat; return c.awake && c.st !== 'held' && c.st !== 'leap' && hypot(c.p.x + c.v.x * t - p.x, c.p.z + c.v.z * t - p.z) < r; }
  toss(vy, vx = 0, vz = 0) { const S = this.S, P = S.pl; P.v.y = vy; P.v.x += vx; P.v.z += vz; S.air(); }
}

// Mousetraps. For once they catch the right animal.
class Trap extends Gag {
  constructor(S, o) { super(S, o); this.type = 'trap'; this.reset(); }
  reset() { this.snap = -99; this.set = true; this.arm = 0; }
  go(who) { const S = this.S; this.set = false; this.snap = S.t; this.arm = 9; S.emit('snap', { pos: this.pos, who }); S.noise(this.pos, .7); }
  step(dt) {
    const S = this.S, C = S.cat; if (!this.set) { if ((this.arm -= dt) < 0 && !this.mouse(3, 9) && !this.paw(4, 9)) { this.set = true; S.emit('arm', { pos: this.pos }); } return; }
    if (this.paw(2.3, .5) && !C.air && !C.busy) { if (C.ouch('trap')) this.go('cat'); return; }
    if (this.mouse(1.2, .4) && S.hopT > S.t - .05) { // a mouse is too light to set it off, unless it jumps on it
      this.go('mouse'); const P = S.pl; a.set(P.v.x, 0, P.v.z); this.toss(11, a.x * .15, a.z * .15); return; }
    for (const t of S.toys.list) if (t.awake && !t.gone && !t.held && t.p.y - this.pos.y < 1.1 && flat(t.p, this.pos) < 1.2 && t.v.lengthSq() > 3) { this.go('toy'); t.v.set((S.rnd() - .5) * 8, 13, (S.rnd() - .5) * 8); t.w.set(S.rnd() * 9, S.rnd() * 9, 4); break; }
  }
}
// A rake lying teeth up. Step on it and the handle says hello.
class Rake extends Gag {
  constructor(S, o) { super(S, o); this.type = 'rake'; this.reset(); }
  reset() { this.ang = 0; this.av = 0; this.up = -99; this.cd = 0; }
  step(dt) {
    const S = this.S, C = S.cat; this.cd -= dt; if (this.cd < 0 && this.paw(1.9, .5) && !C.air && !C.busy) { this.cd = 5; this.up = S.t; C.yaw = Math.atan2(-this.fwd.x, -this.fwd.z); S.emit('rake', { pos: this.pos }); }
    const t = S.t - this.up; if (t >= 0 && t < 2.2) { const k = t < .13 ? (t / .13) ** 2 : t < .5 ? 1 : max(0, 1 - ((t - .5) / .5) ** 2); this.ang = k * 1.5; if (t >= .13 && !this.hitDone) { this.hitDone = true; if (this.paw(2.8, 1)) { C.ouch('rake', { sure: true }); S.noise(this.pos, .5); } } } else { this.ang = 0; this.hitDone = false; }
  }
}
// A big red button. Something, somewhere, is wired to it.
class Btn extends Gag {
  constructor(S, o) { super(S, o); this.type = 'btn'; this.r = o.r || 1.25; this.reset(); }
  reset() { this.down = false; this.k = 0; this.wait = 0; }
  step(dt) {
    const S = this.S; let on = this.mouse(this.r, .45); if (!on) for (const t of S.toys.list) if (!t.gone && !t.held && t.m > .9 && flat(t.p, this.pos) < this.r && t.p.y - t.low - this.pos.y < .5) { on = true; break; }
    if (on && !this.down) { const g = S.gags.get(this.to); S.emit('click', { pos: this.pos, ok: g?.ready ?? true }); g?.press?.(); } this.down = on; this.k += ((on ? 1 : 0) - this.k) * (1 - exp(-22 * dt));
  }
}
// Anvil, flour sack: hangs up high, comes down on the cross.
class Drop extends Gag {
  constructor(S, o) { super(S, o); this.type = 'drop'; this.reset(); }
  reset() { this.st = 'up'; this.y = this.high; this.vy = 0; this.t = 0; }
  get ready() { return this.st === 'up'; }
  press() { if (this.st === 'up') { this.st = 'fray'; this.t = 0; this.S.emit('creak', { pos: a.copy(this.pos).setY(this.high) }); } } // the rope gives way at the best possible moment
  step(dt) {
    const S = this.S, C = S.cat, P = S.pl; this.t += dt; if (this.st === 'fray' && this.t > .06) { const v2 = C.v.x ** 2 + C.v.z ** 2, ta = v2 > 4 ? ((this.pos.x - C.p.x) * C.v.x + (this.pos.z - C.p.z) * C.v.z) / v2 : flat(C.p, this.pos) < 2.4 ? .3 : 9, T = clamp(ta, .2, .55), near = this.paw(9) && ta > -.15 && ta < .55 && this.due(ta, 2.5); if (near || this.t > 2.4) { this.st = 'fall'; this.vy = -((this.high - 5) / (near ? T : .55) - 22 * (near ? T : .55)); S.emit('whistle', { pos: a.copy(this.pos).setY(this.high) }); } } if (this.st === 'fall') { this.vy -= 44 * dt; this.y += this.vy * dt;
      if (this.y < 5.6 && !this.done && this.paw(3, 1.5) && !['leap', 'ouch'].includes(C.st)) { this.done = true; C.p.x += (this.pos.x - C.p.x) * .7; C.p.z += (this.pos.z - C.p.z) * .7; C.ouch(this.kind, { sure: true }); this.y = 2.2; }
      if (this.y <= this.pos.y) { this.y = this.pos.y; this.st = 'down'; this.t = 0; S.emit('drop', { pos: this.pos, kind: this.kind, cat: !!this.done }); S.noise(this.pos, 1.1); this.done = false; if (this.mouse(1.7, 3)) { P.squashV -= 6; S.tipOver(1, 'wall'); if (this.kind === 'flour') S.emit('puff', { pos: P.p }); else S.emit('squash', { pos: P.p }); } } }
    else if (this.st === 'down' && this.t > (this.kind === 'flour' ? 1.2 : 2.6)) { this.st = 'rise'; this.t = 0; } else if (this.st === 'rise') { const k = clamp(this.t / 6, 0, 1); this.y = lerp(this.pos.y, this.high, k * k * (3 - 2 * k)); if (k >= 1) { this.st = 'up'; S.emit('ready', { pos: this.pos }); } }
  }
}
// Frying pan on a hinge.
class Pan extends Gag {
  constructor(S, o) { super(S, o); this.type = 'pan'; this.L = o.L || 6.4; this.col = this.kin(new Ball(this.pos, 1.5, { surf: 'pan' })); this.reset(); this.place(0); }
  reset() { this.ang = -1.35; this.t = 99; this.w = 0; this.wait = 0; }
  get ready() { return this.t > 3.4 && !this.wait; }
  press() { if (this.ready) { this.wait = .001; this.S.emit('creak', { pos: this.pos }); } }
  place(dt) { const o = this.ang; this.ang = this.t < .18 ? -1.35 : this.t < .62 ? lerp(-1.35, 1.35, ((this.t - .18) / .44) ** 1.35) : this.t < 1.3 ? 1.35 * cos((this.t - .62) * 3.2) : lerp(1.35 * cos(.68 * 3.2), -1.35, smoothstep(this.t, 1.3, 3.2)); this.w = dt ? (this.ang - o) / dt : 0; a.copy(this.fwd).multiplyScalar(sin(this.ang) * this.L); this.col.v.subVectors(b.copy(this.pos).add(a).setY(this.pos.y - cos(this.ang) * this.L), this.col.c).divideScalar(dt || 1); this.col.c.copy(b); if (this.col.v.length() > 60) this.col.v.set(0, 0, 0); }
  step(dt) {
    const S = this.S, C = S.cat; this.t += dt; if (this.wait && ((this.wait += dt) > 1.6 || (this.wait > .08 && this.due(.4, 2)))) { this.wait = 0; this.t = 0; this.hit = false; S.emit('whoosh', { pos: this.pos }); } this.place(dt); this.col.on = this.t < 1.2; if (this.t > .2 && this.t < .75 && !this.hit) { const c = this.col.c; if (flat(c, C.p) < 2.7 && c.y - C.p.y < 6.5 && C.awake) { this.hit = true; C.ouch('pan', { dir: a.copy(this.fwd).multiplyScalar(13), sure: true }); S.noise(this.pos, 1); }
      const P = S.pl; if (P.state === 'ride' && P.p.distanceTo(c) < 1.5 + P.R) { this.hit = true; P.v.copy(this.fwd).multiplyScalar(13).setY(6); S.air(); S.tipOver(1, 'wall'); S.emit('clang', { pos: P.p }); } }
  }
}
// Robot vacuum: trundles about, turns at walls, likes tails.
class Vac extends Gag {
  constructor(S, o) { super(S, o); this.type = 'vac'; this.r = 1.85; this.home = this.pos.clone(); this.p = this.pos; this.col = this.kin(new Cyl(this.pos.clone().setY(.45), this.r, .4, { surf: 'vac' })); this.reset(); }
  reset() { this.p.copy(this.home); this.dir = 1.2; this.turn = 0; this.cd = 0; this.eat = 0; this.fx = 0; this.fz = -1; this.t = 0; }
  step(dt) {
    const S = this.S, C = S.cat; this.t += dt; this.cd -= dt; this.eat = max(0, this.eat - dt); this.fx = -sin(this.dir); this.fz = -cos(this.dir); const v = this.eat ? 4.4 : this.turn > 0 ? 0 : 2.9;
    if (this.turn > 0) { this.turn -= dt; this.dir += this.way * 2.1 * dt; } else { a.set(this.p.x, .8, this.p.z); b.set(this.fx, 0, this.fz); let hit = S.ray(a, b, this.r + .9); for (const s of [-1, 1]) { a.set(this.p.x - this.fz * s * 1.5, .8, this.p.z + this.fx * s * 1.5); hit = min(hit, S.ray(a, b, this.r + .7)); } if (hit < this.r + .7 || !S.cat.nav.free(this.p.x + this.fx * 1.4, this.p.z + this.fz * 1.4) && this.t % 1 < .02) { this.turn = .5 + S.rnd() * .9; this.way = S.rnd() < .5 ? -1 : 1; S.emit('vacbump', { pos: this.p }); } }
    this.p.x += this.fx * v * dt; this.p.z += this.fz * v * dt; this.col.c.x = this.p.x; this.col.c.z = this.p.z; this.col.v.set(this.fx * v, 0, this.fz * v); this.col.w.set(0, this.turn > 0 ? this.way * 2.1 : 0, 0);
    if (this.cd < 0 && this.paw(2.7, .8) && !C.air && !C.busy && C.st !== 'leap') { this.cd = 14; if (C.ouch('vacuum')) this.eat = 3; }
    for (const t of S.toys.list) if (!t.awake && !t.gone && !t.fixed && t.p.y < 2.4 && flat(t.p, this.p) < this.r + t.rad) t.wake();
  }
}
// Record player: hop on, it plays. Hop on again, it stops.
class Disc extends Gag {
  constructor(S, o) { super(S, o); this.type = 'disc'; this.r = 2.9; this.col = this.kin(new Cyl(this.pos.clone().setY(this.pos.y + .08), this.r, .1, { surf: 'disc' })); this.reset(); }
  reset() { this.on = false; this.w = 0; this.ang = 0; this.was = false; }
  step(dt) { const S = this.S, here = this.mouse(this.r, .6) && S.pl.grounded; if (here && !this.was) { this.on = !this.on; S.emit('disc', { pos: this.pos, on: this.on }); } if (!here && this.mouse(this.r + 1, 3)) { /* still about */ } else this.was = here; this.w += ((this.on ? 1.7 : 0) - this.w) * (1 - exp(-1.6 * dt)); this.ang += this.w * dt; this.col.w.set(0, this.w, 0); this.col.moving = this.w > .05; }
}
// Ruler over a cotton reel. What goes down must send something up.
class Seesaw extends Gag {
  constructor(S, o) { super(S, o); this.type = 'seesaw'; this.L = o.L || 5.6; this.H = o.H || 1.35; this.max = Math.asin(this.H / this.L * .97); this.box = this.kin(new Box(this.pos.clone().setY(this.H), this.q, new V3(1.35, .12, this.L), { surf: 'wood' })); this.reset(); this.place(0); }
  reset() { this.ang = this.max; this.av = 0; } // + : the front end (fwd) is down
  place() { q1.copy(this.q).multiply(q2.setFromAxisAngle(a.set(1, 0, 0), -this.ang)); this.box.setQ(q1); this.box.c.copy(this.pos).setY(this.pos.y + this.H + .12); this.box.w.copy(this.right).multiplyScalar(-this.av); this.box.v.set(0, 0, 0); }
  end(p, reach = 1.7) { const l = this.local(p, a); return abs(l.x) < reach && abs(l.z) < this.L + .6 ? l.z / this.L : 0; }
  slam(k, v) { this.av = sign(k) * v / this.L; this.S.emit('seesaw', { pos: this.pos, v }); }
  step(dt) {
    const S = this.S, P = S.pl, C = S.cat; let load = -.15 * sign(-this.ang); if (P.state === 'ride' && P.grounded) { const k = this.end(P.p); if (k && P.p.y - P.R < this.H * 2.6) load += k * 1.15; }
    if (!C.air && C.awake && C.st !== 'held' && C.p.y < 1.5) { const k = this.end(C.p, 2.4); if (abs(k) > .25 && k * this.ang < 0 && (this.cd || 0) < S.t) { this.cd = S.t + 1.5; const up = P.state === 'ride' && this.end(P.p) * k < -.12 && P.p.y < 3.4; this.slam(k, up ? 22.4 / clamp(abs(this.end(P.p)), .55, 1) : 15); if (up) { S.prank('lift', C.p); S.emit('thanks', { pos: P.p }); this.lift = S.t; S.loft = S.t + 3; P.v.x *= .2; P.v.z *= .2; } } }
    for (const t of S.toys.list) if (!t.gone && !t.held && t.p.y < this.H * 2 + 2.2 && t.m > .15) { const k = this.end(t.p); if (k) load += k * t.m * .45 * (t.awake && t.v.y < -4 ? 3 : 1); if (k && abs(this.av) > .4) t.wake(); }
    this.av += (load * 9 - this.av * .8) * dt; this.ang += this.av * dt; if (abs(this.ang) > this.max) { this.ang = sign(this.ang) * this.max; if (abs(this.av) > .5) S.emit('thud', { pos: this.pos, v: abs(this.av) }); this.av = 0; } this.place();
  }
  land(v, p) { const k = this.end(p); if (abs(k) > .3 && k * this.ang < 0 && v > 3.5) this.slam(k, min(20, v * 2.1)); }
}
// Push the lever, or sit on the bread, and wait for the ding.
const TOAST = 2.2;
class Toaster extends Gag {
  constructor(S, o) { super(S, o); this.type = 'toaster'; this.top = o.top; this.reset(); }
  reset() { this.t = 99; this.hot = 0; }
  get ready() { return this.t > 4; }
  press() { if (this.ready) { this.t = 0; this.S.emit('lever', { pos: this.pos }); for (const [i, t] of this.toast.entries()) { t.reset(); t.gone = true; t.col.on = false; t.inn = i; } } }
  sat(P) { return P.state === 'ride' && flat(P.p, this.pos) < 2 && abs(P.p.y - P.R - this.top) < .8; }
  step(dt) { const was = this.t; this.t += dt; if (this.ready && this.sat(this.S.pl) && this.S.pl.grounded) this.press(); this.hot = this.t < TOAST ? this.t / TOAST : max(0, this.hot - dt); if (was < TOAST && this.t >= TOAST) { const S = this.S, P = S.pl; S.emit('ding', { pos: this.pos }); S.noise(this.pos, .5); for (const t of this.toast) { t.reset(); t.fixed = false; t.wake(); t.v.set((S.rnd() - .5) * 5 + this.fwd.x * 4, 14.5, (S.rnd() - .5) * 5 + this.fwd.z * 4); t.w.set(S.rnd() * 6, 2, S.rnd() * 6); t.thrown = 3; } if (this.sat(P)) { this.toss(14); S.loft = S.t + 2; S.emit('toasted', { pos: P.p }); } } }
}
// A fan on its back: a lift made of wind.
class Fan extends Gag {
  constructor(S, o) { super(S, o); this.type = 'fan'; this.r = 2.5; this.ang = 0; }
  step(dt) { const S = this.S, P = S.pl; this.ang += dt * 21; const lift = (p, v, low) => { const d = flat(p, this.pos), h = p.y - low - this.pos.y; if (d > this.r || h > this.h || h < -.5) return false; const want = 7.6 * (1 - (h / this.h) ** 3) - 1; if (v.y < want) v.y += min(62 * dt, want - v.y); const k = 1.1 * dt; v.x += (this.pos.x - p.x) * k; v.z += (this.pos.z - p.z) * k; return true; };
    this.on = P.state === 'ride' && lift(P.p, P.v, P.R); if (this.on) S.air(true); for (const t of S.toys.list) if (t.awake && !t.gone && !t.held && t.m < 1.5) lift(t.p, t.v, t.low); }
}
// Floor piano. The lit key is the next note of an old tune about three mice.
export const TUNE = [4, 2, 0, 4, 2, 0, 7, 5, 4, 7, 5, 4]; // white keys counted from C: mi re do, mi re do, so fa mi, so fa mi (as semitones below)
class Piano extends Gag {
  constructor(S, o) { super(S, o); this.type = 'piano'; this.N = o.N || 12; this.kw = o.kw || 1.3; this.dep = o.dep || 4.6; this.reset(); }
  reset() { this.key = -1; this.ck = -1; this.i = 0; this.done = false; this.press = new Float32Array(this.N); }
  static NOTE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
  keyAt(p, y) { const l = this.local(p, a); return abs(l.x) < this.N * this.kw / 2 && abs(l.z) < this.dep / 2 && abs(y - this.pos.y - this.top) < .5 ? clamp(floor(l.x / this.kw + this.N / 2), 0, this.N - 1) : -1; }
  play(k, who) { const S = this.S; this.press[k] = 1; S.emit('note', { pos: a.copy(this.pos).addScaledVector(this.right, (k + .5 - this.N / 2) * this.kw).clone(), n: Piano.NOTE[k], who }); S.noise(this.pos, .06); if (who === 'mouse' && !this.done && Piano.NOTE[k] === TUNE[this.i]) { this.i++; S.emit('lit', { i: this.i, n: TUNE.length, pos: this.pos }); if (this.i >= TUNE.length) { this.done = true; S.prank('tune', this.pos); S.gift?.(); } } }
  get lit() { return this.done ? -1 : Piano.NOTE.indexOf(TUNE[this.i]); }
  step(dt) { const S = this.S, P = S.pl, C = S.cat, k = P.state === 'ride' && P.grounded ? this.keyAt(P.p, P.p.y - P.R) : -1; if (k !== this.key) { if (k >= 0) this.play(k, 'mouse'); this.key = k; } const c = C.awake && !C.air ? this.keyAt(C.p, C.p.y) : -1; if (c !== this.ck) { if (c >= 0) for (const j of [c, min(this.N - 1, c + 1), max(0, c - 2)]) this.play(j, 'cat'); this.ck = c; } for (let i = 0; i < this.N; i++) this.press[i] = max(i === this.key || i === this.ck ? .7 : 0, this.press[i] - dt * 3.4); }
}
// The machine: dominoes, a lever, a bowling ball, a chute, a gong. And a cat bed.
class Machine extends Gag {
  constructor(S, o) { super(S, o); this.type = 'machine'; this.lever = new V3(...o.lever); this.gong = new V3(...o.gong); this.reset(); }
  reset() { this.st = 'set'; this.t = 0; this.k = 0; this.rang = -99; this.ran = false; }
  step(dt) {
    const S = this.S, B = this.ball; this.t += dt; if (this.st === 'set') {
      this.k = max(0, this.k - dt * 2); if (this.t % .1 < dt) { let hit = false, down = 0; for (const d of this.dom) { if (d.upright < .75) down++; if (!d.gone && d.upright < .8 && flat(d.p, this.lever) < 1.9) hit = true; } if (down && !this.down) S.emit('topple', { pos: this.dom[0].p }); this.down = down; if (this.mouse(1.2, .8, this.lever)) hit = true; if (hit) { this.ran = down > this.dom.length * .6; this.st = 'run'; this.t = 0; S.emit('lever', { pos: this.lever }); B.fixed = false; B.wake(); B.v.set(2.4, 0, 0); } } }
    else if (this.st === 'run') { this.k = min(1, this.k + dt * 5); if (flat(B.p, this.gong) < 2.3 || (this.t > 4 && B.p.x > this.gong.x - 2.4)) { this.st = 'done'; this.t = 0; this.rang = S.t; S.emit('gong', { pos: this.gong }); S.noise(this.gong, 3); if (this.ran) S.prank('machine', this.gong); const C = S.cat; if (flat(C.p, this.gong) < 9 && C.st !== 'held') { if (C.st === 'sleep' || this.ran) C.ouch('machine', { sure: true, silent: true }); } } else if (this.t > 14) { this.st = 'done'; this.t = 0; } }
    else if (this.t > 22 && !this.dom.some((d) => flat(d.p, S.pl.p) < 7 || flat(d.home, S.pl.p) < 7) && flat(S.cat.p, this.pos) > 6) { for (const d of this.dom) d.reset(); B.reset(); this.st = 'set'; this.t = 0; this.down = 0; S.emit('ready', { pos: this.pos }); }
  }
}
// Big dog, small house, light sleeper when the bell rings.
class Dog extends Gag {
  constructor(S, o) { super(S, o); this.type = 'dog'; this.bell = new V3(...o.bell); this.col = this.kin(new Ball(this.pos.clone().setY(2), 1.9, { surf: 'dog' })); this.reset(); }
  reset() { this.st = 'sleep'; this.t = 0; this.out = 0; this.barks = 0; this.was = false; this.ding = -99; this.k = 0; }
  hear(p, n) { if (this.st === 'sleep' && flat(p, this.pos) < 9) { this.k += n * .55; if (this.k > 1) this.wake(); } }
  wake() { if (this.st !== 'sleep') return; this.st = 'up'; this.t = 0; this.barks = 0; this.k = 0; this.S.emit('dogup', { pos: this.pos }); }
  step(dt) {
    const S = this.S, C = S.cat; this.t += dt; this.k = max(0, this.k - dt * .2); const on = this.mouse(1.3, .9, this.bell); if (on && !this.was) { this.ding = S.t; S.emit('bell', { pos: this.bell }); this.wake(); } this.was = on;
    if (this.st === 'up') { const n = floor((this.t - .45) / .62); this.out += ((this.t < 4.6 ? 1 : 0) - this.out) * (1 - exp(-9 * dt)); if (this.t > .45 && n >= this.barks && this.t < 4.4) { this.barks = n + 1; S.emit('bark', { pos: this.at3(a) }); if (flat(C.p, this.pos) < 17 && C.st !== 'sleep' && C.p.y < 5) { if (C.scare(this.pos)) S.prank('dog', C.p); } } if (this.t > 5.6) { this.st = 'sleep'; this.t = 0; } } else this.out *= exp(-4 * dt);
    this.col.c.copy(this.at3(a)); }
  at3(o) { return o.copy(this.pos).addScaledVector(this.fwd, .6 + this.out * 3.1).setY(2); }
}
// Curtain cord: lights out. Cats see in the dark, but not this one.
class Cord extends Gag {
  constructor(S, o) { super(S, o); this.type = 'cord'; this.reset(); }
  reset() { this.k = 0; this.cd = 0; this.was = false; }
  step(dt) { const S = this.S, C = S.cat, on = this.mouse(1.45, 3); this.cd -= dt; this.k = max(0, this.k - dt * 1.4); if (on && !this.was && this.cd <= 0) { this.cd = 13; this.k = 1; S.dark = 9.5; S.emit('dark', { pos: this.pos }); if (C.awake && (C.st === 'hunt' || C.st === 'crouch' || C.st === 'leap') && C.near < 34) S.prank('dark', C.p); } this.was = on; }
}
// Mouse holes. In here, out somewhere else.
class Hole extends Gag {
  constructor(S, o) { super(S, o); this.type = 'hole'; this.wait = 0; }
  reset() { this.wait = 0; }
  step(dt) { this.wait -= dt; const S = this.S, P = S.pl; if (P.state !== 'ride' || this.wait > 0) return; const l = this.local(P.p, a); if (abs(l.x) < 1.15 && l.z > -(P.R + .55) && P.p.y - P.R < .8 && (P.v.dot(this.fwd) > .3 || S.wish.dot(this.fwd) > .4)) S.enter(this); }
}
class Peel extends Gag {
  constructor(S, o) { super(S, o); this.type = 'peel'; this.reset(); }
  reset() { this.gone = 0; }
  step(dt) { this.gone -= dt; const S = this.S, C = S.cat; if (this.gone > 0) return; if (this.paw(1.6, .5) && !C.air && !C.busy && C.speed > 2) { if (C.ouch('slip')) { this.gone = 14; S.emit('peel', { pos: this.pos }); } } }
}

const KIND = { trap: Trap, rake: Rake, btn: Btn, drop: Drop, pan: Pan, vac: Vac, disc: Disc, seesaw: Seesaw, toaster: Toaster, fan: Fan, piano: Piano, machine: Machine, dog: Dog, cord: Cord, hole: Hole, peel: Peel };
export class Gags {
  constructor(S, list) { this.S = S; this.list = list.map((o) => { const g = new KIND[o.type](S, o); return g; }); this.by = Object.fromEntries(this.list.filter((g) => g.id).map((g) => [g.id, g])); this.vac = this.list.find((g) => g.type === 'vac'); this.holes = this.list.filter((g) => g.type === 'hole'); this.dog = this.list.find((g) => g.type === 'dog'); this.piano = this.list.find((g) => g.type === 'piano'); this.fan = this.list.find((g) => g.type === 'fan'); this.seesaws = this.list.filter((g) => g.type === 'seesaw'); this.puddles = []; this.ride = null; }
  get(id) { return this.by[id]; }
  reset() { for (const g of this.list) g.reset(); this.puddles.length = 0; this.ride = null; }
  puddle(p, kind, r = 2) { const S = this.S, y = p.y - S.fall(p, 12) + .015; this.puddles.push({ p: new V3(p.x, y, p.z), kind, r, t: 0, life: kind === 'milk' ? 40 : 22 }); if (this.puddles.length > 14) this.puddles.shift(); }
  skateOff() { const t = this.ride; this.ride = null; if (!t) return; t.held = false; t.col.on = true; t.wake(); const C = this.S.cat; t.v.copy(C.v); t.p.y = C.p.y + t.low; }
  step(dt) {
    const S = this.S, C = S.cat, P = S.pl; for (const g of this.list) g.step(dt);
    for (let i = this.puddles.length - 1; i >= 0; i--) { const d = this.puddles[i]; d.t += dt; if (d.t > d.life) this.puddles.splice(i, 1); }
    // slippery underfoot
    S.slick = 1; for (const d of this.puddles) { const r = d.r * min(1, d.t * 2.5) * min(1, (d.life - d.t) * .5); if (P.grounded && flat(P.p, d.p) < r && abs(P.p.y - P.R - d.p.y) < .4) S.slick = .12; if (C.awake && !C.air && !C.busy && C.speed > 3.4 && flat(C.p, d.p) < r + .5 && abs(C.p.y - d.p.y) < .6) C.ouch('slip', { wet: d.kind }); }
    // the cat on wheels
    if (this.ride) { const t = this.ride; t.p.copy(C.p).setY(C.p.y + t.low); q1.setFromAxisAngle(UP, C.yaw); t.turnTo(q1); C.v.normalize().multiplyScalar(18); if (C.st !== 'ouch') this.skateOff(); }
    else if (C.awake && !C.air && !C.busy && C.speed > 4) for (const t of S.toys.list) if (t.K.roll && !t.gone && !t.held && flat(t.p, C.p) < 1.9 && abs(t.p.y - t.low - C.p.y) < .5) { a.copy(C.v).setY(0).normalize().multiplyScalar(18); if (C.ouch('skate', { dir: a.clone() })) { this.ride = t; t.held = true; t.col.on = false; C.yaw = Math.atan2(-a.x, -a.z); } break; }
  }
}
