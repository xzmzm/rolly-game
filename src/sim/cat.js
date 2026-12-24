// The cat. Sleeps, wakes, hunts, pounces, misses, and falls for every trick in
// the house. Decides and moves here; how it looks doing so is render/catrig.js.
import { Vector3 as V3, MathUtils } from 'three';
import { rayCol } from './collide.js';
const { clamp, lerp } = MathUtils, { abs, max, min, hypot, atan2, sin, cos, sqrt, exp, PI, floor } = Math, UP = new V3(0, 1, 0);
const wrap = (a) => atan2(sin(a), cos(a)), a = new V3(), b = new V3(), n = new V3(), q = new V3(), down = new V3(0, -1, 0);
export const CAT = { TALL: 6.2, R: 1.2, RUN: 12, EYE: 4.7, REACH: 1.75, SPH: [[2.3, 1.2], [4.7, 1.3]] };
// how long each mishap keeps it busy
export const OUCH = { pancake: 2.3, trap: 2.6, rake: 2, slip: 2.5, pan: 2.3, flour: 2.2, anvil: 3.2, pie: 2.4, food: 1.7, bonk: 2.2, hat: 5.2, skate: 9, vacuum: 3, belly: 1.8, alarm: 2, bite: 2, lift: 1.4, machine: 3.2, doodle: 0 };

// Which squares of the floor the cat can stand on, and the way to anywhere.
export class Nav {
  constructor(house) {
    const [x0, z0, x1, z1] = house.area; this.x0 = x0; this.z0 = z0; this.W = x1 - x0; this.D = z1 - z0; const N = this.W * this.D; this.no = new Uint8Array(N); this.dist = new Float32Array(N); this.goal = -1;
    const tall = house.statics.filter((c) => c.rad < 90 && !c.low); for (let j = 0; j < this.D; j++) for (let i = 0; i < this.W; i++) { const x = x0 + i + .5, z = z0 + j + .5; for (const c of tall) { const R = c.rad + 1.5; if ((c.c.x - x) ** 2 + (c.c.z - z) ** 2 > R * R) continue; let hit = false; for (const y of [1.5, 3, 4.6, 5.6]) { q.set(x, y, z); if (!c.closest(q, n) || n.distanceToSquared(q) < 1.55 ** 2 && abs(n.y - y) < .75) { hit = true; break; } } if (hit) { this.no[j * this.W + i] = 1; break; } } }
  }
  cell(x, z) { const i = floor(x - this.x0), j = floor(z - this.z0); return i < 0 || j < 0 || i >= this.W || j >= this.D ? -1 : j * this.W + i; }
  free(x, z) { const c = this.cell(x, z); return c >= 0 && !this.no[c]; }
  nearest(x, z, R = 14) { if (this.free(x, z)) return this.cell(x, z); let best = -1, bd = 1e9; const i0 = floor(x - this.x0), j0 = floor(z - this.z0); for (let j = max(0, j0 - R); j < min(this.D, j0 + R + 1); j++) for (let i = max(0, i0 - R); i < min(this.W, i0 + R + 1); i++) { const c = j * this.W + i; if (this.no[c]) continue; const d = (i - i0) ** 2 + (j - j0) ** 2; if (d < bd) { bd = d; best = c; } } return best; }
  mid(c, out) { return out.set(this.x0 + c % this.W + .5, 0, this.z0 + floor(c / this.W) + .5); }
  clear(x0, z0, x1, z1) { const d = hypot(x1 - x0, z1 - z0), k = Math.ceil(d / .45); for (let i = 1; i <= k; i++) if (!this.free(lerp(x0, x1, i / k), lerp(z0, z1, i / k))) return false; return true; }
  flow(c) { // steps to c from every square
    if (c === this.goal) return; this.goal = c; const D = this.dist.fill(1e9), W = this.W, no = this.no, Q = [c]; D[c] = 0;
    for (let h = 0; h < Q.length; h++) { const k = Q[h], i = k % W, d = D[k]; for (const [di, dj, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) { const ii = i + di, m = k + di + dj * W; if (ii < 0 || ii >= W || m < 0 || m >= no.length || no[m] || D[m] <= d + w) continue; if (w > 1 && (no[k + di] || no[k + dj * W])) continue; if (D[m] > 1e8) Q.push(m); D[m] = d + w; } }
  }
  // where to head now to get from p to t
  toward(p, t, out) {
    const goal = this.nearest(t.x, t.z), here = this.nearest(p.x, p.z, 8); if (goal < 0 || here < 0) return out.copy(t); if (this.free(p.x, p.z) && this.free(t.x, t.z) && this.clear(p.x, p.z, t.x, t.z)) return out.copy(t);
    this.flow(goal); let c = here, best = this.mid(c, out.clone()); if (!this.free(p.x, p.z)) return out.copy(best); const D = this.dist, W = this.W; for (let s = 0; s < 22 && c !== goal; s++) { let m = -1, md = D[c]; for (const o of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const k = c + o; if (k >= 0 && k < D.length && abs(k % W - c % W) < 2 && D[k] < md) { md = D[k]; m = k; } } if (m < 0) break; c = m; this.mid(c, a); if (this.clear(p.x, p.z, a.x, a.z)) best.copy(a); else if (s > 6) break; } return out.copy(best);
  }
  far(t) { return this.dist[this.cell(t.x, t.z)] ?? 1e9; }
}

export class CatMind {
  constructor(sim, house) { this.sim = sim; this.bed = house.bed; this.nav = new Nav(house); this.p = new V3(); this.v = new V3(); this.seen = new V3(); this.from = new V3(); this.to = new V3(); this.way = new V3(); this.look = new V3(); this.wear = {}; this.reset(); }
  reset() { this.p.copy(this.bed.pos); this.v.set(0, 0, 0); Object.assign(this, { yaw: this.bed.yaw, st: 'sleep', t: 0, gag: null, nap: 0, rage: 0, lost: 0, cool: 0, hop: 0, vy: 0, air: false, safe: 0, skid: 0, speed: 0, wayT: 0, dur: 0, side: 1, tease: 0, stomp: 0, spinA: 0, near: 0, tired: 0, seenT: -99, ph: 0, dizzy: 0 }); this.wear = { flour: 0, hat: null, face: null, faceT: 0, doodle: false, lump: 0, singe: 0 }; }
  set(st) { this.st = st; this.t = 0; }
  get awake() { return this.st !== 'sleep'; }
  get busy() { return this.st === 'ouch' || this.st === 'flee' || this.st === 'sleep' || this.st === 'held'; }
get down() { return this.st === 'sleep' || (this.st === 'ouch' && this.t > .75 && ['slip', 'anvil', 'belly'].includes(this.gag)); } // flat on its back
  head(out) { const f = this.fwd(b), low = this.down; return out.copy(this.p).addScaledVector(f, low ? -2.2 : .35).setY(this.p.y + this.hop + (low ? 1.1 : 4.8)); }
  fwd(out) { return out.set(-sin(this.yaw), 0, -cos(this.yaw)); }
  // a noise somewhere
  hear(p, k) { if (this.st !== 'sleep') { if (k > .4 && (this.st === 'seek' || this.st === 'home') && p.distanceTo(this.p) < 40) { this.seen.copy(p); this.lost = 0; } return; } const d = p.distanceTo(this.p); this.nap += k * clamp(1.25 - d / 38, 0, 1); if (this.nap > 1) this.wakeUp(); else if (k > .1 && this.nap > .3) this.sim.emit('stir', { pos: this.p, k: this.nap }); }
  wakeUp(why) { if (this.st !== 'sleep') return; this.set('wake'); this.seen.copy(this.sim.pl.p); this.lost = 0; this.tired = 0; this.sim.emit('wake', { pos: this.p, why }); if (!why) this.sim.prank('wake', this.p); }

  // Something happened to it. Returns false when it is already busy with the last thing.
  ouch(kind, o = {}) {
    if (this.st === 'held' && kind !== 'bite') this.sim.freed?.(); if (this.st === 'ouch' && !(this.gag === 'slip' && kind === 'pancake') && !(this.gag === 'skate' && kind === 'pancake') && !(this.gag === 'hat' && kind === 'pancake' && this.t > 1) && !(this.gag === 'flee')) return false; if (this.st !== 'ouch' && this.safe > 0 && !o.sure) return false;
    const slept = this.st === 'sleep'; if (slept) this.sim.emit('wake', { pos: this.p, why: kind }); this.set('ouch'); this.gag = kind; this.dur = OUCH[kind]; this.cool = 1.2; this.dir = o.dir ? this.dir2(o.dir) : this.yaw; this.tired = 0; this.side = this.sim.rnd() < .5 ? -1 : 1; this.seen.copy(this.sim.pl.p); this.lost = 0; this.skid = 0;
    if (kind === 'trap') { this.vy = 12.5; this.air = true; this.v.multiplyScalar(.15); } else if (kind === 'slip') { const s = hypot(this.v.x, this.v.z); this.v.setY(0); if (s < 5) this.v.copy(this.fwd(a)).multiplyScalar(5); else this.v.multiplyScalar(min(1.15, 12 / s)); } else if (kind === 'pan') this.v.copy(o.dir).setY(0).multiplyScalar(.75); else if (kind === 'skate') { this.v.copy(o.dir); } else if (kind === 'bonk' || kind === 'pie' || kind === 'food') this.v.multiplyScalar(.2).addScaledVector(o.dir || a.set(0, 0, 0), .12).setY(0); else if (kind === 'lift') { this.vy = 5; this.air = true; } else if (kind === 'alarm' || kind === 'machine') { this.vy = 15; this.air = true; this.v.set(0, 0, 0); } else if (kind === 'bite') { this.vy = 8; this.air = true; this.v.multiplyScalar(.2); } else if (kind !== 'vacuum' && kind !== 'hat') this.v.set(0, 0, 0);
    if (kind === 'flour') this.wear.flour = 26; if (kind === 'pie') { this.wear.face = 'cream'; this.wear.faceT = 7; } if (kind === 'food') { this.wear.face = o.what; this.wear.faceT = 6; } if (kind === 'hat') this.wear.hat = o.what; if (kind === 'bonk' || kind === 'pan' || kind === 'anvil') this.wear.lump = 6;
    if (!o.silent) this.sim.prank(kind, this.p, o); return true;
  }
  dir2(d) { return atan2(-d.x, -d.z); }
  scare(from, t = 6) { if (this.st === 'ouch' || this.st === 'flee') return false; if (this.st === 'held') this.sim.freed(); const was = this.st === 'sleep'; this.set('flee'); this.dur = t; this.vy = 11; this.air = true; this.from.copy(from); this.v.set(0, 0, 0); if (was) this.sim.emit('wake', { pos: this.p }); return true; }

  sees() {
    const P = this.sim.pl; if (P.state === 'hole' || P.state === 'gone') return false; const e = a.copy(this.p).setY(this.p.y + CAT.EYE), d = b.subVectors(P.p, e), L = d.length(); if (L > 60) return false; if (this.sim.dark > 0) return L < 4.4; if (this.wear.hat) return false; if (L < 3) return true; d.divideScalar(L); if (this.st !== 'hunt' && this.st !== 'crouch' && d.dot(this.fwd(n)) < -.35 && L > 9) return false;
    return this.sim.ray(e, d, L - 1.5) >= L - 1.5;
  }
  // turn and run towards a spot; the paws only grip so well, so fast turns slide
  go(t, speed, dt, grip = 1) {
    const want = atan2(-(t.x - this.p.x), -(t.z - this.p.z)), s = hypot(this.v.x, this.v.z), rate = lerp(7.4, 3.9, clamp(s / 14, 0, 1)) * lerp(1, .82, this.rage), dy = wrap(want - this.yaw); this.yaw = wrap(this.yaw + clamp(dy * 7, -rate, rate) * dt); const f = this.fwd(a), slow = lerp(1, .35, clamp((abs(dy) - .6) / 1.6, 0, 1));
    const tx = f.x * speed * slow - this.v.x, tz = f.z * speed * slow - this.v.z, L = hypot(tx, tz) || 1, k = min(1, lerp(23, 17.5, this.rage) * grip * dt / L); this.v.x += tx * k; this.v.z += tz * k; const al = s > 4 ? (this.v.x * f.x + this.v.z * f.z) / s : 1; if (al < .72 && s > 7) { if (!this.skid) this.sim.emit('skid', { pos: this.p, v: s }); this.skid = .25; }
  }
  stop(dt, k = 9) { const e = exp(-k * dt); this.v.x *= e; this.v.z *= e; }
  face(t, dt, k = 8) { const want = atan2(-(t.x - this.p.x), -(t.z - this.p.z)); this.yaw = wrap(this.yaw + wrap(want - this.yaw) * (1 - exp(-k * dt))); }

  step(dt) {
    const S = this.sim, P = S.pl, W = this.wear; this.t += dt; this.cool -= dt; this.safe -= dt; this.skid = max(0, this.skid - dt); this.tease = max(0, this.tease - dt); this.rage = max(0, this.rage - dt * .012); W.flour = max(0, W.flour - dt); W.lump = max(0, W.lump - dt); W.faceT -= dt; if (W.faceT <= 0) W.face = null;
    const dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = this.near = hypot(dx, dz), feet = P.p.y - P.R, dy = feet - this.p.y; (this.st === 'ouch' ? this.mishap : this[this.st]).call(this, dt, d, dy); this.move(dt); this.speed = hypot(this.v.x, this.v.z); this.ph += this.speed * dt;
  }
  sleep(dt) { this.nap = max(0, this.nap - dt * .16); this.v.set(0, 0, 0); this.p.lerp(this.bed.pos, 1 - exp(-6 * dt)); }
  wake(dt) { this.stop(dt); if (this.t > .5) this.face(this.sim.pl.p, dt, 5); if (this.t > 1.35) { this.set('hunt'); this.cool = 1.5; } }
  angry(dt) { this.stop(dt); this.face(this.sim.pl.p, dt, 6); if (this.t > .75) { this.set('hunt'); this.safe = .8; this.cool = max(this.cool, .7); } }

  hunt(dt, d, dy) {
    const S = this.sim, P = S.pl; if (this.sees()) { this.seen.copy(P.p); this.lost = 0; this.seenT = S.t; this.tired = 0; } else { this.lost += dt; if (this.lost < .9) this.seen.copy(P.p); } if (this.lost > 2.4) return this.set('seek');
    // a spot to run to: straight at it when close, otherwise round the furniture
    if ((this.wayT -= dt) < 0 || this.p.distanceTo(this.way) < 1.2) { this.wayT = .11; a.copy(this.seen); if (this.lost === 0 && d > 5) a.addScaledVector(P.v, clamp(d / 26, 0, .5)); if (this.p.y > 1.2) this.way.copy(a); else this.nav.toward(this.p, a, this.way); }
    const up = dy > 3.2, top = CAT.RUN + this.rage * 1.5 + (this.tease > 0 ? 1.2 : 0) + clamp((d - 12) * .15, 0, 3) - (d < 4.5 ? .7 : 0), ground = !this.air;
    if (up && d < 9 && this.lost === 0) { // out of reach: stamp about underneath, then jump for it
      if (hypot(this.way.x - this.p.x, this.way.z - this.p.z) > 1.4 && d > 3.4) this.go(this.way, top * .7, dt); else { this.stop(dt); this.face(P.p, dt); if (!this.stomp) { this.stomp = 1; S.emit('fume', { pos: this.p }); } }
      if (this.cool <= 0 && ground && d < 8.5 && dy < 11.5 && P.state !== 'held') { this.set('crouch'); return; }
    } else { this.stomp = 0; this.go(this.way, top, dt); }
    if (this.lost === 0 && ground && P.state !== 'held' && P.state !== 'hole') {
      const f = this.fwd(a), al = ((P.p.x - this.p.x) * f.x + (P.p.z - this.p.z) * f.z) / (d || 1); if (!up && dy > -1.5 && this.cool <= 0 && d > 2.6 && d < 8.4 && al > .93 && this.speed > 3) return this.set('crouch');
      if (d < CAT.REACH + P.R * .5 && dy > -1 && dy < 3.4 && al > .1 && P.safe2 <= 0) { this.grabT = (this.grabT || 0) + dt; if (this.grabT > .3) { this.grabT = 0; S.caught(); } } else this.grabT = max(0, (this.grabT || 0) - dt);
    }
  }
  crouch(dt, d, dy) { // the wiggle before the pounce: your warning
    const S = this.sim, P = S.pl; this.stop(dt, 5); this.face(P.p, dt, 6); if (this.t < dt * 1.5 && this.t >= dt * .5 && !this.wig) S.emit('wiggle', { pos: this.p }); if (this.t < lerp(.44, .33, this.rage)) return;
    const T = this.leapT = clamp(d / 20 + max(0, dy) * .035 + .16, .3, .85); this.from.copy(this.p); this.to.copy(P.p).addScaledVector(P.v, T * .22).setY(0); a.subVectors(this.to, this.p).setY(0); let L = a.length() || 1; a.divideScalar(L); L = min(L, 15); b.copy(this.p); b.y += 2.6; const hit = S.ray(b, a, L + 1.2); this.wall = hit < L + 1.1; if (this.wall) L = max(0, hit - 1.2);
    this.to.copy(this.p).addScaledVector(a, L); this.to.y = this.floorAt(this.to, max(this.p.y, P.p.y - P.R) + 1.6); this.peak = max(1.5, (this.to.y - this.p.y) * .4 + 1.6); this.yaw = this.dir2(a); this.set('leap'); this.air = true; S.emit('leap', { pos: this.p });
  }
  leap(dt, d, dy) {
    const S = this.sim, P = S.pl, k = clamp(this.t / this.leapT, 0, 1); const ox = this.p.x, oz = this.p.z; this.p.lerpVectors(this.from, this.to, k); this.p.y = lerp(this.from.y, this.to.y, k) + this.peak * 4 * k * (1 - k); this.v.set((this.p.x - ox) / dt, 0, (this.p.z - oz) / dt);
    if (k > .4 && d < 1.6 && abs(P.p.y - this.p.y - 1.6) < 2.7 && P.safe2 <= 0 && (P.state === 'ride' || P.state === 'tip')) { this.air = false; this.vy = 0; this.p.y = max(this.to.y, 0); return S.caught(); }
    if (k >= 1) { this.air = false; this.cool = lerp(3.4, 2, this.rage); if (this.wall) { this.v.set(0, 0, 0); this.air = this.p.y > .1; return this.ouch('pancake', { sure: true }); } S.emit('flop', { pos: this.p }); this.v.multiplyScalar(.85); S.landed?.(this.p); if (this.st === 'leap') this.set('flop'); }
  }
  flop(dt) { this.stop(dt, 2.6); if (this.t > .9) this.set('hunt'); }
  seek(dt) { // lost it: go and look
    const S = this.sim; if (this.sees()) { this.set('hunt'); S.emit('spot', { pos: this.p }); return; } this.tired += dt; const d = hypot(this.seen.x - this.p.x, this.seen.z - this.p.z); if (this.t < .8) { this.stop(dt); return; }
    if (this.t > 5.2) { this.t = .81; const P = S.pl, r = 5 + S.rnd() * 9, an = S.rnd() * 6.28; this.seen.set(P.p.x + cos(an) * r, 0, P.p.z + sin(an) * r); const c = this.nav.nearest(this.seen.x, this.seen.z); if (c >= 0) this.nav.mid(c, this.seen); }
    if (d > 2.4) { if ((this.wayT -= dt) < 0) { this.wayT = .2; this.nav.toward(this.p, this.seen, this.way); } this.go(this.way, 7, dt); } else this.stop(dt); if (this.tired > 40) this.set('home');
  }
  home(dt) { if (this.sees() && this.near < 24) { this.set('hunt'); this.sim.emit('spot', { pos: this.p }); return; } const t = this.bed.pos; if (hypot(t.x - this.p.x, t.z - this.p.z) < 2.2) { this.set('sleep'); this.nap = 0; this.yaw = this.bed.yaw; this.rage = 0; this.sim.emit('nap', { pos: this.p }); return; } if ((this.wayT -= dt) < 0) { this.wayT = .2; this.nav.toward(this.p, t, this.way); } this.go(this.way, 4.2, dt); }
  flee(dt) { // tail between the legs
    const S = this.sim; if (this.air) return; if (this.t > this.dur) { this.set('seek'); this.t = 1; this.seen.copy(this.p); this.safe = .5; return; } if (this.t < .9) { this.stop(dt); return; }
    if ((this.wayT -= dt) < 0) { this.wayT = .35; let best = -1e9; for (let i = 0; i < 12; i++) { const an = i / 12 * 2 * PI, x = this.p.x + cos(an) * 13, z = this.p.z + sin(an) * 13; if (!this.nav.free(x, z)) continue; const e = hypot(x - this.from.x, z - this.from.z) - abs(wrap(atan2(-(x - this.p.x), -(z - this.p.z)) - this.yaw)) * 3; if (e > best) { best = e; this.to.set(x, 0, z); } } this.nav.toward(this.p, this.to, this.way); } this.go(this.way, 15.5, dt);
  }
  held(dt) { // lifts the mouse towards the open room, not into the wallpaper
    if (this.t <= dt * 1.5) { let best = -1e9; a.copy(this.p).setY(this.p.y + 3.2); for (let i = 0; i < 12; i++) { const y = this.yaw + i / 12 * 2 * PI, r = min(6, this.sim.ray(a, n.set(-sin(y), 0, -cos(y)), 6)) - abs(wrap(y - this.yaw)) * .6; if (r > best) { best = r; this.open = y; } } }
    this.stop(dt); this.yaw = wrap(this.yaw + wrap(this.open - this.yaw) * (1 - exp(-7 * dt)));
  }
  mishap(dt) {
    const S = this.sim, g = this.gag, t = this.t, W = this.wear;
    if (g === 'slip') { if (t > .12) this.spinA += dt * 9 * exp(-t * 1.4) * this.side; this.stop(dt, t < 1.1 ? .75 : 5); }
    else if (g === 'skate') { if (t > 5 || this.speed < 2) { S.gags.skateOff(); this.dur = 0; this.stop(dt, 9); } }
    else if (g === 'hat') { if (t < .5) this.stop(dt); else { const an = t * 2.1 + sin(t * 3.3) * 1.6; a.copy(this.p); a.x += cos(an) * 5; a.z += sin(an) * 5; this.go(a, 6.4, dt); } if (t > this.dur) W.hat = null; }
    else if (g === 'vacuum') { const v = S.gags.vac; this.p.x += (v.p.x - v.fx * 2.2 - this.p.x) * (1 - exp(-10 * dt)); this.p.z += (v.p.z - v.fz * 2.2 - this.p.z) * (1 - exp(-10 * dt)); this.v.set(0, 0, 0); this.yaw = wrap(this.yaw + dt * 7); }
    else if (!this.air) this.stop(dt, g === 'pan' ? 3 : 6);
    if (t > this.dur && !this.air) { this.set('angry'); this.gag = null; this.spinA = 0; W.hat = null; this.rage = min(1, this.rage + .1); this.safe = 1.1; }
  }
  floorAt(p, y) { q.set(p.x, y, p.z); const t = this.sim.fall(q, y + 3); return y - t; }

  move(dt) {
    const S = this.sim, p = this.p; if (this.st === 'sleep') return; if (this.st === 'leap') return;
    p.x += this.v.x * dt; p.z += this.v.z * dt; let hitV = 0, hitN = null;
    for (const [h, R] of CAT.SPH) for (let it = 0; it < 3; it++) { // walls and furniture
      a.set(p.x, p.y + h, p.z); let best = 0; for (const c of S.grid.at(a)) { if (!c.on || c.low) continue; const M = c.rad + R; if (a.distanceToSquared(c.c) > M * M) continue; const out = c.closest(a, q); let dep; b.subVectors(a, q); if (!out) dep = R + c.eject(a, b); else { const L = b.length(); if (L < 1e-5) continue; b.divideScalar(L); dep = R - L; } if (dep > best && abs(b.y) < .75) { best = dep; n.copy(b); this.hitC = c; } }
      if (best < 1e-4) break; n.y = 0; n.normalize(); p.addScaledVector(n, best); const vn = this.v.x * n.x + this.v.z * n.z; if (vn < 0) { if (-vn > hitV) { hitV = -vn; hitN = (hitN || new V3()).copy(n); } this.v.addScaledVector(n, -vn); }
    }
    // up and down
    const g = this.floorAt(p, p.y + 1.7); if (this.air) { this.vy -= 30 * dt; p.y += this.vy * dt; if (p.y <= g && this.vy <= 0) { const v = -this.vy; p.y = g; this.vy = 0; this.air = false; S.emit('thump', { pos: p, v }); S.landed?.(p); } } else if (g < p.y - .5) { this.air = true; this.vy = 0; } else p.y += (g - p.y) * (1 - exp(-18 * dt));
    if (hitV > 7.2 && this.hitC.rad > 1.6 && (this.st === 'hunt' || this.st === 'flop' || this.st === 'flee' || (this.st === 'ouch' && this.gag !== 'pancake')) && !this.air) { this.yaw = atan2(hitN.x, hitN.z); this.v.set(0, 0, 0); if (this.gag === 'skate') S.gags.skateOff(); this.ouch('pancake', { sure: true }); this.p.addScaledVector(hitN, -.35); }
  }
}
