// A romp through the house: the ride, plus loose things, gadgets, a cat, and a
// long list of ways to make a fool of it. No graphics; runs in Node.
import { Vector3 as V3, MathUtils } from 'three';
import { Ride, NOKEYS } from './ride.js';
import { Ball, rayCol } from './collide.js';
import { Toys } from './toys.js';
import { CatMind, CAT } from './cat.js';
import { Gags } from './gags.js';
import { Tune } from './tuning.js';
import { PRANKS, GOAL, TOTAL } from './pranks.js';
const { clamp } = MathUtils, { abs, max, min, hypot, atan2, sin, cos, sqrt, PI } = Math, a = new V3(), b = new V3(), n = new V3(), q = new V3(), arm = new V3(), DOWN = new V3(0, -1, 0), UP = new V3(0, 1, 0);

export { PRANKS, GOAL, TOTAL };
export const NOPLAY = { ...NOKEYS, yaw: 0, pitch: 0 };

// A mouse with a cat behind it does not stroll: as quick off the mark as on the courses, nimble, springy.
// Turning, braking and what a wall may do grow with the speed, so the rooms stay as easy to steer through.
const QUICK = { camDist: 1.5, camHeight: 1.5, camSpeed: .8, pushStart: 4.6, pushBuild: 5, push: 3.7, top: 1.55, turn: 1.6, turnFast: 1.5, turnBuild: 1.25, leanTurn: .64, jumpBoost: 1.75, charge: .66, tipAngle: 1.3, wobble: .7, knock: 2, brake: 2.5, coast: 3.6, airSide: 2, airAcc: 2 };
export class HomeTune extends Tune { get(k) { const v = super.get(k), m = QUICK[k]; return m ? k === 'pushStart' ? min(1, v * m) : v * m : v; } }

export class Romp extends Ride {
  constructor(house, tune = new HomeTune()) {
    super(house, tune); this.house = house; this.kin = []; this.mix = []; this.wish = new V3(); this.toys = new Toys(this); this.gold = house.gold; this.belly = Object.assign(new Ball(new V3(), 2.1, { surf: 'cat', bounce: 9 }), { ent: { type: 'belly' } }); this.kin.push(this.belly); this.belly.on = false;
    for (const [kind, x, y, z, o] of house.toys) this.toys.add(kind, x, y, z, o); const by = (k) => this.toys.list.filter((t) => t.o.as === k);
    this.gags = new Gags(this, house.gags); for (const g of this.gags.list) { if (g.type === 'toaster') g.toast = by('toast'); if (g.type === 'machine') { g.dom = by('dom'); g.ball = by('mball')[0]; } } this.cat = new CatMind(this, house); this.reset();
  }
  reset() {
    this.toys.reset(); this.gags.reset(); this.cat.reset(); this.pranks = new Map(); this.got = new Set(); this.gotGold = new Set(); this.open = new Set(this.gold.map((g, i) => i).filter((i) => !this.gold[i].hidden)); Object.assign(this, { score: 0, combo: 0, comboT: 0, clock: 0, dark: 0, broken: 0, catches: 0, holding: null, tauntT: 0, finished: false, best: 0, loud: 0, hopT: -9, slick: 1, knocks: 0, loft: -9 }); this.home(); this.events.length = 0;
  }
  home(to = this.house.start) { this.spawn(to); const P = this.pl; P.safe2 = 1.5; P.hole = null; P.wrig = 0; }

  // ------------------------------------------------------------- the world --
  near(p) { const M = this.mix; if (!this.kin) return super.near(p); M.length = 0; for (const c of this.grid.at(p)) M.push(c); for (const c of this.kin) if (c.on && c.c.distanceToSquared(p) < (c.rad + 3) ** 2) M.push(c); if (this.toys) for (const t of this.toys.list) if (t.col.on && t.p.distanceToSquared(p) < (t.rad + 2.2) ** 2) M.push(t.col); return M; }
  ray(p, d, far) { // walls and furniture only
    let best = far; const id = this.rid = (this.rid || 0) + 1; for (let s = 0; ; s += 3.5) { q.copy(p).addScaledVector(d, min(s, best)); for (const c of this.grid.at(q)) { if (c._r === id) continue; c._r = id; if (c.surf === 'post' || c.rad < 1.3) continue; const t = rayCol(c, p, d, best); if (t < best) best = t; } if (s >= best) return best; }
  }
  fall(p, far) { let best = far; for (const c of this.grid.at(p)) { if (!c.on) continue; const t = rayCol(c, p, DOWN, best); if (t < best) best = t; } return best; }
  noise(p, k) { this.cat.hear(p, k); this.gags.dog?.hear(p, k); }
  air(soft) { const P = this.pl; P.grounded = false; P.coyote = 0; P.noG = max(P.noG, soft ? .04 : .12); if (!soft) { P.airT = 0; P.squashV += 5; } }

  // the wheel meets something that is not nailed down
  touch(c, n, dep) {
    const t = c.toy, P = this.pl; if (!t) { if (c.ent.type === 'dog' && n.y < .7) return false; return false; } if (n.y > .6 && t.m > .3) { arm.copy(P.p).addScaledVector(n, -P.R).sub(t.p); const v = P.v.dot(n); a.copy(n).multiplyScalar(-min(2.2, (v < 0 ? -v * .5 : 0) + .16) * (P.R + .4)); if (v < -3 || !t.on && t.awake) t.wake(); if (t.awake) t.push(a, arm); if (t.K.brk && v < -t.K.brk) { this.toys.smash(t, -v); return true; } return false; }
    const mp = .9 + P.R, k = t.fixed ? 0 : mp / (mp + t.m); P.p.addScaledVector(n, dep * (1 - k)); if (!t.fixed) { t.wake(); t.p.addScaledVector(n, -dep * k); } arm.copy(P.p).addScaledVector(n, -P.R).sub(t.p); t.at(arm, b); const vn = P.v.dot(n) - b.dot(n); if (vn >= 0) return true; const J = -vn * 1.25 / (1 / mp + (t.fixed ? 0 : t.soft(arm, n))); P.v.addScaledVector(n, J / mp); a.copy(n).multiplyScalar(-J); if (!t.fixed) { t.push(a, arm); if (t.K.sh !== 'ball') t.v.y += min(1.2, -vn * .12) / max(1, t.m); }
    if (-vn > 1.6) this.knock(t, -vn, null, null, true); if (t.K.brk && -vn > t.K.brk * 1.1) this.toys.smash(t, -vn); if (t.kind === 'bowl' && -vn > 5) this.emit('bonk', { v: -vn * .5 }); return true;
  }
  sprung(g, v, was) { const P = this.pl, jump = P.held; if (was || (v < 2.2 && !jump)) return; P.v.y = min(g.surf === 'cat' ? 14 : 14.6, v * .84 + (jump ? 4.6 : g.surf === 'cat' ? 6 : 1)); this.air(); P.jumped = true; this.emit('boing', { v: P.v.y, surf: g.surf }); if (g.surf === 'cat') { this.noise(P.p, .2); const C = this.cat; if (C.st === 'sleep') C.ouch('belly', { sure: true }); else this.prank('belly', C.p); } }
  land(v) { super.land(v); if (v > 2.4) this.hopT = this.t; if (this.gags) { for (const s of this.gags.seesaws) s.land(v, this.pl.p); if (v > 5) this.noise(this.pl.p, .05 + v * .012); } }
  landed(p) { void p; }
  knock(t, v, col, B, mouse) { if (this.knocks++ > 4) return; this.emit('knock', { snd: t.K.snd, v, m: t.m, pos: t.p, mouse }); this.noise(t.p, min(.5, v * t.m * .022)); if (t.K.ring && v > 2.2 && t.ringT <= 0) this.ring(t); }
  ring(t) { t.ringT = 2.6; this.emit('alarm', { pos: t.p }); this.noise(t.p, .5); const C = this.cat; if (C.st === 'sleep' && t.p.distanceTo(C.p) < 7.5) C.ouch('alarm', { sure: true }); else this.noise(t.p, 1.2); }
  smashed(t, v, n) { this.broken++; this.emit('smash', { kind: t.kind, splat: t.K.splat, pos: t.p, v: t.v.clone() }); this.noise(t.p, t.K.splat ? .15 : .55); if (t.K.splat && n.y > -.3 && t.p.y < 20) this.gags.puddle(t.p, t.K.splat, t.kind === 'pie' ? 1.7 : 1.15); if (!t.K.splat) this.points(25); if (this.holding === t) this.holding = null; }
  spill(t) { this.gags.puddle(t.p, 'milk', 2.9); this.emit('spill', { pos: t.p }); }
  gift() { const i = this.gold.findIndex((g) => g.hidden); if (i >= 0) { this.open.add(i); this.emit('gift', { pos: this.gold[i].p }); } }
  points(k) { this.score += Math.round(k * max(1, this.combo)); }

  prank(kind, pos, o = {}) {
    if (kind === 'slip' && o.on) kind = 'marbles'; if (!PRANKS[kind] || this.finished) return; const first = !this.pranks.has(kind); this.pranks.set(kind, (this.pranks.get(kind) || 0) + 1); this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 9; this.best = max(this.best, this.combo); const pts = (first ? 500 : 150) * this.combo; this.score += pts; this.cat.rage = min(1, this.cat.rage + .06);
    this.emit('prank', { kind, first, pts, combo: this.combo, n: this.pranks.size, pos }); if (first && GOAL.includes(this.pranks.size)) this.emit('goal', { i: GOAL.indexOf(this.pranks.size) });
  }

  tipOver(side, why) { if (!this.pl.grounded && this.t < this.loft) return; super.tipOver(side, why); } // shot into the air: no landing on the face up there

  // ---------------------------------------------------------- mouse and cat --
  caught() { const P = this.pl; if ((P.state !== 'ride' && P.state !== 'tip') || P.safe2 > 0 || this.finished) return; if (this.holding) this.drop(); P.state = 'held'; P.tip = null; P.lean = P.leanV = 0; P.charge = 0; P.held = false; P.wrig = 0; P.heldT = 0; P.u.copy(UP); this.cat.set('held'); this.cat.air = false; this.catches++; this.combo = 0; this.comboT = 0; this.emit('caught'); }
  freed() { const P = this.pl; if (P.state !== 'held') return; P.state = 'ride'; P.safe2 = 2.4; P.safe = 1.5; const f = this.cat.fwd(a); P.v.set(-f.x * 6 + f.z * 3, 7, -f.z * 6 - f.x * 3); P.f.set(P.v.x, 0, P.v.z).normalize(); P.tip = null; this.air(); this.emit('free'); }
  heldStep(dt, inp) {
    const P = this.pl, C = this.cat; P.heldT += dt; C.head(b); C.fwd(a); P.p.copy(b).setY(b.y - 1.55 + sin(P.heldT * 13) * .1); P.p.addScaledVector(a, clamp(this.ray(P.p, a, 2.4 + P.R) - P.R - .05, 0, 2.35)); // never pushed into the wall the cat is facing
    P.v.set(0, 0, 0); P.f.copy(a).negate(); P.u.copy(UP); P.gn.copy(UP); P.grounded = false; P.airT = 1; P.spin += dt * 9; P.speed = P.vf = 0;
    const press = (inp.jump && !P.pj) || (inp.q && !P.pq) || (inp.e && !P.pe) || (hypot(inp.x, inp.z) > .5 && inp.x * (P.px || 0) + inp.z * (P.pz || 0) < -.2); P.px = inp.x; P.pz = inp.z; if (press) { P.wrig++; this.emit('wrig', { k: P.wrig }); }
    if (P.wrig >= 6) { this.freed(); C.ouch('bite', { sure: true }); } else if (P.heldT > 3.6) { P.state = 'ride'; const lose = [...this.got].slice(-5); for (const i of lose) this.got.delete(i); this.emit('thrown', { n: lose.length }); this.home(this.house.door); C.set('seek'); C.t = 0; C.seen.copy(C.p); C.tired = 26; C.rage *= .5; }
  }
  enter(h) {
    const P = this.pl; if (h.home) { if (this.pranks.size >= GOAL[0] && !this.finished) { this.finished = true; P.state = 'gone'; this.emit('finish', { pos: h.pos }); } else if (h.wait <= 0) { h.wait = 3; this.emit('notyet', { n: GOAL[0] - this.pranks.size, pos: h.pos }); } return; }
    if (this.holding) this.drop(); const C = this.cat; if (C.awake && (C.st === 'hunt' || C.st === 'leap' || C.st === 'crouch') && C.near < 13) this.prank('hole', h.pos); const l = this.gags.holes.filter((x) => !x.home); P.hole = { to: l[(l.indexOf(h) + 1) % l.length] }; P.state = 'hole'; P.holeT = 0; P.v.set(0, 0, 0); this.emit('hole', { pos: h.pos });
  }
  holeStep(dt) { const P = this.pl; P.holeT += dt; P.v.set(0, 0, 0); if (P.holeT > .5) { const h = P.hole.to; a.copy(h.pos).addScaledVector(h.fwd, -(P.R + 1.6)); this.spawn({ pos: a.clone(), yaw: h.yaw + PI }); P.safe2 = 1; P.v.copy(h.fwd).multiplyScalar(-9); P.speed = 9; h.wait = 1.2; for (const x of this.gags.holes) x.wait = max(x.wait, .8); P.hole = null; this.emit('out', { pos: P.p, yaw: h.yaw + PI }); } }

  reachable() { const P = this.pl; let best = null, bd = 1e9; for (const t of this.toys.list) { if (!t.K.grab || t.gone || t.held || t.fixed) continue; const d = hypot(t.p.x - P.p.x, t.p.z - P.p.z); if (d > P.R + 1.5 + t.rad * .5 || abs(t.p.y - P.p.y) > 2.4) continue; const s = d - 1.3 * ((t.p.x - P.p.x) * P.f.x + (t.p.z - P.p.z) * P.f.z) / (d || 1); if (s < bd) { bd = s; best = t; } } return best; }
  carry(t) { t.held = true; t.col.on = false; t.awake = false; this.holding = t; this.emit('grab', { kind: t.kind, pos: t.p }); }
  drop() { const t = this.holding; if (!t) return; this.holding = null; t.held = false; t.col.on = true; t.wake(); t.v.copy(this.pl.v); t.v.y += 3; }
  throwIt(inp) {
    const P = this.pl, C = this.cat, t = this.holding; if (t.kind === 'pen' && C.head(b).distanceTo(P.p) < 5.6 && (C.st === 'sleep' || C.st === 'ouch')) { if (!C.wear.doodle) { C.wear.doodle = true; this.emit('scribble', { pos: b }); this.prank('doodle', C.p); } return; }
    this.drop(); let vx = -sin(inp.yaw), vz = -cos(inp.yaw), sp = 16.5, vy = 4 + clamp(-inp.pitch, -.2, .6) * 10; const from = t.p, aim = C.near < 24 && C.st !== 'held' ? C.head(b) : null, ahead = aim ? ((aim.x - from.x) * vx + (aim.z - from.z) * vz) / (hypot(aim.x - from.x, aim.z - from.z) || 1) : 0;
    if (aim && (ahead > .72 || (C.awake && C.near < 13)) && this.ray(from, n.subVectors(aim, from).normalize(), max(0, from.distanceTo(aim) - 1.6)) >= from.distanceTo(aim) - 1.7) { let T = hypot(aim.x - from.x, aim.z - from.z) / sp; T = clamp(T, .16, 1.6); const tx = aim.x + C.v.x * T, tz = aim.z + C.v.z * T; vx = (tx - from.x) / T; vz = (tz - from.z) / T; vy = (aim.y + .1 - from.y) / T + 8.5 * T; t.v.set(vx, vy, vz); } else t.v.set(vx * sp + P.v.x * .4, vy, vz * sp + P.v.z * .4);
    t.w.set((this.rnd() - .5) * 12, 6, (this.rnd() - .5) * 12); t.thrown = 2.2; t.grace = this.t + .12; if (t.K.ring) this.ring(t); this.emit('throw', { kind: t.kind, pos: t.p });
  }
  taunt() { const C = this.cat, d = C.near; this.tauntT = 1.05; this.emit('taunt', { near: d }); if (C.st === 'sleep') { if (d < 7) { C.nap += .4; this.noise(this.pl.p, .3); } return; } if (d < 34) { C.rage = min(1, C.rage + .2); C.tease = 5; if (C.st === 'seek' || C.st === 'home') { C.seen.copy(this.pl.p); C.set('hunt'); C.lost = 0; } if (d < 7.5 && !C.busy) this.prank('razz', this.pl.p); else this.points(40); } }

  // paws and tails against loose things
  bump() {
    const C = this.cat, low = C.down, sph = low ? [[1.2, 2]] : C.st === 'ouch' && C.gag === 'pancake' ? [[2.3, 1], [4.7, 1]] : [[.95, .95], [2.5, 1.15], [4.8, 1.35]], CV = C.v;
    for (const t of this.toys.list) {
      if (t.gone || t.held || t.fixed || t.K.roll && C.speed > 4 && !C.busy) continue; const dx = t.p.x - C.p.x, dz = t.p.z - C.p.z, R = t.rad + 2.6; if (dx * dx + dz * dz > R * R || t.p.y - C.p.y > 7.6 + t.rad || t.p.y < C.p.y - 1) continue;
      if (t.K.sh === 'ball' && t.K.r < 1 && t.kind !== 'bowl' && C.st !== 'sleep' && !C.air && !C.busy && C.speed > 4.6 && t.thrown <= 0 && dx * dx + dz * dz < 1.5 && t.p.y - C.p.y < 1.1) { a.copy(C.v).multiplyScalar(-.8).setY(3); t.wake(); t.v.copy(a); if (C.ouch('slip', { on: t.kind })) continue; }
      for (let i = 0; i < sph.length; i++) {
        const [h, r] = sph[i]; a.set(C.p.x, C.p.y + C.hop + h, C.p.z); const out = t.col.closest(a, q); n.subVectors(q, a); const L = n.length(); if (out && L > r) continue; if (L < 1e-4) n.set(0, 1, 0); else n.divideScalar(L); if (!out) n.subVectors(t.p, a).normalize();
        const vin = -(t.v.dot(n) - CV.dot(n)), own = t.v.length(); if ((t.thrown > 0 || t.v.y < -5.5 || own > 8.5) && vin > 3.6 && own > 3.6 && (t.grace || 0) < this.t) this.strike(t, vin, i === sph.length - 1 && !low, n); if (t.gone || t.held) break;
        t.wake(); t.p.addScaledVector(n, (r - L) * .6); const want = CV.dot(n) * 1.15 + 1.2, vn = t.v.dot(n); if (vn < want) t.v.addScaledVector(n, want - vn); if (CV.lengthSq() > 9 && t.m < 2) t.v.y += .5; t.w.x += (this.rnd() - .5) * 2; t.w.z += (this.rnd() - .5) * 2; if (t.K.brk && own > t.K.brk && t.thrown <= 0) this.toys.smash(t, own); break;
      }
    }
    // hats come off by themselves
    if (this.hat && !C.wear.hat) { const t = this.hat; this.hat = null; t.held = false; t.col.on = true; C.head(t.p); t.p.y += 1.6; t.v.set((this.rnd() - .5) * 6, 9, (this.rnd() - .5) * 6); t.w.set(5, 3, 6); t.wake(); this.emit('hatoff', { pos: t.p }); } if (this.hat) C.head(this.hat.p);
  }
  strike(t, v, head, n) {
    const C = this.cat, K = t.K, dir = a.copy(t.v).clone(); t.grace = this.t + .5; if (t.kind === 'pie') { if (C.ouch('pie', { dir })) this.toys.smash(t, v, UP); return; } if (K.splat) { if (C.ouch('food', { dir, what: K.splat })) this.toys.smash(t, v, UP); return; }
    if (K.hat && head && n.y > -.4) { if (C.ouch('hat', { what: t.kind, sure: true })) { this.hat = t; t.held = true; t.col.on = false; this.noise(C.p, .4); this.emit('clang', { pos: C.p }); } return; } if (K.ring) { this.ring(t); if (C.st === 'ouch') return; }
    if (t.m * v > 3.3 || (K.brk && v > K.brk * .8)) { if (C.ouch('bonk', { dir, what: t.kind })) { if (K.brk) this.toys.smash(t, v, UP); this.emit('thwack', { pos: t.p, v }); } } else { this.emit('poke', { pos: t.p }); if (C.st === 'sleep') this.noise(C.p, .55); else C.rage = min(1, C.rage + .05); }
  }

  // ------------------------------------------------------------------- step --
  step(dt, inp) {
    const P = this.pl, C = this.cat, G = this.gags; this.knocks = 0; if (!this.finished) this.clock += dt; this.wish.set(inp.x, 0, inp.z); P.safe2 = (P.safe2 || 0) - dt; this.tauntT -= dt; if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0; if (this.dark > 0 && (this.dark -= dt) <= 0) this.emit('light');
    const lying = C.down; this.belly.on = lying; if (lying) this.belly.c.copy(C.p).setY(C.p.y + .1);
    if (P.state === 'held') { this.t += dt; this.heldStep(dt, inp); } else if (P.state === 'hole') { this.t += dt; this.holeStep(dt); } else if (P.state === 'gone') { this.t += dt; P.v.set(0, 0, 0); }
    else {
      super.step(dt, { x: inp.x, z: inp.z, jump: inp.jump, q: false, e: false }); const c = P.grounded && this.under; if (c && c.ent && c.moving) { a.subVectors(P.p, c.c); b.crossVectors(c.w, a).add(c.v); P.p.x += b.x * dt; P.p.z += b.z * dt; if (c.w.y) P.f.applyAxisAngle(UP, c.w.y * dt); }
      if (inp.e && !P.pe && P.state === 'ride') { if (this.holding) this.throwIt(inp); else { const t = this.reachable(); if (t) this.carry(t); } } if (inp.q && !P.pq && this.tauntT <= 0 && P.state === 'ride') this.taunt(); if (P.state === 'tip' && this.holding) this.drop();
    }
    P.pe = inp.e; P.pq = inp.q; P.pj = inp.jump; if (this.holding) { const t = this.holding; t.p.copy(P.p).addScaledVector(P.u, P.R + 1.62 + t.low); t.v.copy(P.v); }
    this.toys.step(dt); G.step(dt); C.step(dt); this.bump(); this.loose(dt);
    if (P.state === 'ride' || P.state === 'tip') { const H = this.house, r2 = (P.R + 1.15) ** 2; H.cheese.forEach((c, i) => { if (!this.got.has(i) && (c.x - P.p.x) ** 2 + (c.z - P.p.z) ** 2 + (c.y - P.p.y - .5) ** 2 < r2) { this.got.add(i); this.points(10); this.emit('cheese', { pos: c }); } }); this.gold.forEach((g, i) => { if (!this.gotGold.has(i) && this.open.has(i) && g.p.distanceToSquared(P.p) < (P.R + 1.6) ** 2) { this.gotGold.add(i); this.points(250); this.emit('gold', { pos: g.p, i }); } }); }
  }
  // the nearest trouble not yet made, for whoever is short of ideas: { kind, d }
  idea() {
    const P = this.pl.p, C = this.cat, out = { kind: null, d: 26 }, add = (kind, p, k = 1) => { if (this.pranks.has(kind)) return; const d = P.distanceTo(p) * k; if (d < out.d) { out.kind = kind; out.d = d; } }, nap = C.st === 'sleep';
    if (nap) { add('belly', C.p, .2); add('wake', C.p, .25); if (!this.pranks.has('wake')) { if (!out.kind) out.kind = 'wake'; return out; } for (const g of this.gags.list) if (g.type === 'machine') add('machine', g.pos); }
    const TOY = nap ? { pen: 'doodle', alarm: 'alarm' } : { pie: 'pie', egg: 'food', tomato: 'food', skate: 'skate', marble: 'marbles', pot: 'hat', tin: 'bonk' }, GAG = nap ? { piano: 'tune' } : { trap: 'trap', rake: 'rake', pan: 'pan', vac: 'vacuum', seesaw: 'lift', piano: 'tune', dog: 'dog', cord: 'dark', hole: 'hole', peel: 'slip' };
    for (const t of this.toys.list) if (!t.gone && TOY[t.kind]) add(TOY[t.kind], t.p); for (const g of this.gags.list) if (g.type === 'btn') { if (!nap && (g.to === 'anvil' || g.to === 'flour')) add(g.to, g.pos); } else if (GAG[g.type] && !g.home) add(GAG[g.type], g.type === 'dog' ? g.bell : g.pos);
    if (!nap && C.near < 14) add('razz', P, 0); return out;
  }
  // clocks wind down, broken things quietly come back
  loose(dt) { const P = this.pl; for (const t of this.toys.list) { if (t.ringT > 0) t.ringT -= dt; if (t.gone && t.K.grab && t.goneT > 20 && t.inn === undefined && t.home.distanceTo(P.p) > 9) t.reset(); if (t.inn !== undefined && !t.gone) t.inn = undefined; } }
}
