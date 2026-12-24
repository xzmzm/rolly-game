// The whole game, minus pixels. Fixed 120 Hz, deterministic, runs in Node.
import { Vector3 as V3, MathUtils } from 'three';
import { Grid, rayCol } from './collide.js';
import { Yarn, Paw } from './entities.js';

const { clamp, lerp } = MathUtils;
export const DT = 1 / 120;
export const K = {
  R: .8, HW: .33, G: 27, RUN: 13, REV: 6, ACC: 17, JUMP: 9.3, HOLD: .27, HOLDG: .42,
  COYOTE: .11, BUFFER: .13, FLIP: .5, HOP: 6.6, TOP: 27,
};
const UP = new V3(0, 1, 0);
const q = new V3(), d = new V3(), n = new V3(), r = new V3(), a = new V3(), b = new V3(), vs = new V3(), gn = new V3(), g = new V3(), down = new V3();

// Arc-length parameterised course line: used for progress, yarn, bot and kill height.
export class Path {
  constructor(pts) {
    this.pts = pts; this.len = [0];
    for (let i = 1; i < pts.length; i++) this.len.push(this.len[i - 1] + pts[i].p.distanceTo(pts[i - 1].p));
    this.total = this.len[this.len.length - 1];
  }
  at(s, out) {
    const L = this.len; let i = 1; while (i < L.length - 1 && L[i] < s) i++;
    const k = clamp((s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), 0, 1);
    return out.lerpVectors(this.pts[i - 1].p, this.pts[i].p, k);
  }
  // Nearest arc length to p, searching near a previous answer.
  near(p, s0, span = 40) {
    const L = this.len; let best = Infinity, bs = s0;
    for (let i = 1; i < L.length; i++) {
      if (L[i] < s0 - span || L[i - 1] > s0 + span) continue;
      a.subVectors(this.pts[i].p, this.pts[i - 1].p); const ll = a.lengthSq() || 1e-6;
      const k = clamp(b.subVectors(p, this.pts[i - 1].p).dot(a) / ll, 0, 1);
      const dd = b.copy(this.pts[i - 1].p).addScaledVector(a, k).distanceToSquared(p);
      if (dd < best) { best = dd; bs = lerp(L[i - 1], L[i], k); }
    }
    return bs;
  }
}

export class Sim {
  constructor(level) {
    this.level = level; this.path = new Path(level.path); this.ents = level.ents;
    this.radius = K.R; this.half = K.HW; this.wallBounce = .32;
    this.grid = new Grid(level.statics); this.kin = [];
    for (const e of this.ents) { for (const c of e.cols) this.kin.push(c); if (e instanceof Yarn) e.bind(this.path); }
    this.crates = this.ents.filter((e) => e.pre);
    this.events = []; this.t = 0; this.seed = 7;
    for (const c of level.cps) c.s = this.path.near(c.pos, c.hintS ?? 0, 1e9);
    this.pl = {
      p: new V3(), v: new V3(), f: new V3(), u: new V3(), gn: new V3(), vsPrev: new V3(), shadow: new V3(), shadowN: new V3(),
    };
    this.reset();
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  emit(type, o = {}) { this.events.push({ type, ...o, pos: o.pos ? o.pos.clone() : null }); }

  reset() {
    this.t = 0; this.clock = 0; this.running = false; this.finished = false; this.cp = 0; this.falls = 0; this.bails = 0;
    this.got = new Set(); this.gotGold = new Set(); this.style = 0; this.combo = 0; this.comboT = 0; this.maxSpeed = 0; this.trickCount = 0;
    this.level.cps.forEach((c, i) => c.lit = i === 0);
    for (const e of this.ents) e.reset();
    this.spawn(true);
  }
  spawn(first) {
    const c = this.level.cps[this.cp], pl = this.pl;
    pl.p.copy(c.pos).y += K.R + (first ? .02 : 2.2); pl.v.set(0, 0, 0);
    pl.f.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); pl.u.copy(UP); pl.gn.copy(UP); pl.vsPrev.set(0, 0, 0);
    Object.assign(pl, {
      state: 'ride', grounded: first, coyote: 0, airT: 0, lean: 0, leanV: 0, spin: 0, steer: 0, face: 1, jumpHold: 0, jumping: false, noG: 0,
      trick: null, tricks: 0, hopped: false, wob: 0, squash: 0, squashV: 0, buf: 0, drift: 0, driftDir: 0, charge: 0, boostT: 0,
      bail: null, fallT: 0, sticky: false, stickN: null, prog: c.s, speed: 0, thr: 0, surf: 'wood', prevJump: true, idle: 0, seam: 0, safe: .6, edge: 0,
    });
    this.fallNow = 0;
    for (const e of this.ents) {
      if (e instanceof Yarn) { e.reset(); if (c.s > e.from) e.begin(c.s - 17); }
      if (!first && (e.type === 'crumble' || e.type === 'trap')) e.reset();
    }
    if (!first) this.emit('respawn', { pos: pl.p });
  }
  launch() { const pl = this.pl; pl.grounded = false; pl.coyote = 0; pl.noG = .1; pl.airT = 0; pl.jumping = false; pl.tricks = 0; pl.trick = null; pl.hopped = false; pl.sticky = false; }
  boost(pow, why) {
    const pl = this.pl, s = pl.v.dot(pl.f); pl.boostT = Math.max(pl.boostT, .35 + pow * .07);
    pl.v.addScaledVector(pl.f, Math.max(0, Math.min(K.TOP, Math.max(s, 7) + pow) - s)); this.emit('boost', { pos: pl.p, pow, why });
  }
  award(name, pts) { this.combo++; this.comboT = 3.2; const v = pts * this.combo; this.style += v; this.emit('style', { name, pts: v, combo: this.combo }); }
  bail(kind, nrm, kick) {
    const pl = this.pl; if (pl.state !== 'ride' || pl.safe > 0) return;
    pl.state = 'bail'; pl.bail = { t: 0, kind, side: pl.lean >= 0 ? 1 : -1 }; pl.trick = null; pl.tricks = 0; pl.drift = 0; pl.charge = 0; this.bails++;
    this.combo = 0;
    if (kick) { pl.v.multiplyScalar(.35).addScaledVector(nrm, kick); pl.v.y = Math.max(pl.v.y, 5); pl.grounded = false; pl.noG = .1; }
    this.emit('bail', { kind, pos: pl.p });
  }

  step(dt, inp) {
    this.t += dt; if (this.running && !this.finished) this.clock += dt;
    const pl = this.pl;
    for (const e of this.ents) e.update(this, dt);
    if (!this.running && (inp.throttle || inp.jump || inp.steer)) { this.running = true; this.emit('go'); }
    const press = inp.jump && !pl.prevJump; pl.prevJump = inp.jump; if (press) pl.buf = K.BUFFER; else pl.buf -= dt;
    this.comboT -= dt; if (this.comboT < 0) this.combo = 0;
    pl.safe -= dt; pl.noG -= dt; pl.coyote -= dt; pl.boostT -= dt; pl.wob = Math.max(0, pl.wob - dt * .8);

    if (this.fallNow > 0 && (this.fallNow -= dt) <= 0) this.startFall();
    if (pl.state === 'fall') { pl.v.y = Math.max(pl.v.y - 14 * dt, -26); pl.p.addScaledVector(pl.v, dt); pl.fallT += dt; if (pl.fallT > .75) this.spawn(false); return; }

    r.crossVectors(pl.f, pl.u).normalize();
    const riding = pl.state === 'ride', st = riding ? clamp(inp.steer, -1, 1) : 0, th = riding && !this.finished ? clamp(inp.throttle, -1, 1) : 0;
    pl.steer += (st - pl.steer) * Math.min(1, dt * 11); pl.thr = th;

    if (pl.grounded) this.ground(dt, inp, th); else this.air(dt, inp, th, press);
    if (riding && pl.buf > 0 && (pl.grounded || pl.coyote > 0) && !this.finished) this.jump();

    // gravity: towards sticky cheese when on it, otherwise down
    g.copy(UP).multiplyScalar(-K.G);
    if (pl.stickN) g.copy(pl.stickN).multiplyScalar(-K.G * 1.15);
    if (pl.jumping) { pl.jumpHold += dt; if (inp.jump && pl.jumpHold < K.HOLD) g.multiplyScalar(K.HOLDG); else pl.jumping = false; }
    pl.v.addScaledVector(g, dt); const sp = pl.v.length(); if (sp > 42) pl.v.multiplyScalar(42 / sp);
    pl.p.addScaledVector(pl.v, dt);

    for (const c of this.crates) c.pre(this);
    this.collide(dt);
    this.finish(dt);
  }

  ground(dt, inp, th) {
    const pl = this.pl, vf = pl.v.dot(pl.f) - pl.vsPrev.dot(pl.f), vr = pl.v.dot(r) - pl.vsPrev.dot(r);
    // The mouse must turn round before it can push the other way.
    const want = th < -.1 ? -1 : th > .1 ? 1 : pl.face > 0 ? 1 : (Math.abs(vf) < .5 ? 1 : -1);
    pl.face = clamp(pl.face + Math.sign(want - pl.face) * dt * 9, -1, 1);
    let ac = 0; const grip01 = clamp(pl.face * Math.sign(th || 1), 0, 1);
    if (th > 0) ac = (vf < 0 ? 26 : vf < K.RUN ? K.ACC * (1 - (vf / K.RUN) ** 2) + 1 : 0) * th * grip01;
    if (th < 0) ac = (vf > 0 ? 24 : vf > -K.REV ? 11 * (1 - (vf / K.REV) ** 2) : 0) * th * grip01;
    const over = Math.max(0, vf - K.RUN);
    let res = Math.abs(vf) * .05 + (th ? 0 : Math.min(3.2, 1.1 + Math.abs(vf) * .5)) + over * (pl.boostT > 0 ? .12 : .75);
    if (pl.state !== 'ride') res = 5 + Math.abs(vf) * 2.2; if (this.finished) res = 9;
    res = Math.min(res * dt, Math.abs(vf)) * Math.sign(vf);
    // drift: hold to carve, release to pop
    if (inp.drift && pl.state === 'ride' && vf > 6 && (pl.drift || Math.abs(pl.steer) > .35)) {
      if (!pl.drift) { pl.drift = 1; pl.driftDir = Math.sign(pl.steer); pl.charge = 0; this.emit('drift', { pos: pl.p }); }
      pl.charge += dt * (.55 + .6 * Math.max(0, pl.steer * pl.driftDir));
    } else if (pl.drift) this.endDrift();
    const grip = pl.state !== 'ride' ? 2 : pl.drift ? 3.6 : 9, v2 = vr * Math.exp(-grip * dt), s0 = Math.hypot(vf, vr);
    let nf = vf; if (Math.abs(vr) < Math.abs(vf)) nf = lerp(vf, Math.sign(vf) * Math.sqrt(Math.max(0, s0 * s0 - v2 * v2)), pl.drift ? .96 : .85);
    pl.v.addScaledVector(pl.f, nf - vf + ac * dt - res).addScaledVector(r, v2 - vr);
    const s01 = clamp(Math.abs(vf) / 14, 0, 1);
    let yaw = pl.steer * lerp(3.3, 2.05, s01) * (vf < -1.2 ? -1 : 1);
    if (pl.drift) yaw = pl.driftDir * (1.55 + 1.15 * pl.steer * pl.driftDir);
    pl.f.applyAxisAngle(pl.u, -yaw * dt); pl.yawRate = yaw;
    pl.fwdSpeed = nf; pl.spin += nf * dt / K.R;
    // Hollow clack each time a plank seam passes under the wheel.
    pl.seam += Math.abs(nf) * dt; if (pl.seam > 2.35) { pl.seam = 0; if (Math.abs(nf) > 2) this.emit('seam', { v: Math.abs(nf) }); }
    const lat = clamp(pl.yawRate * nf / 26, -.62, .62) * (pl.drift ? 1.35 : 1), idle = clamp(1 - Math.abs(nf) / 3, 0, 1);
    this.leanTo(dt, lat + pl.steer * .1 + idle * Math.sin(this.t * 2.3) * .035 + pl.wob * Math.sin(this.t * 17) * .3);
  }
  endDrift() {
    const pl = this.pl; pl.drift = 0;
    if (pl.charge > 1.25) { this.boost(8, 'drift2'); this.award('Grate drift!', 60); } else if (pl.charge > .55) { this.boost(4.5, 'drift'); this.award('Drift', 25); }
    pl.charge = 0;
  }
  leanTo(dt, x) { const pl = this.pl; pl.leanV += ((x - pl.lean) * 150 - pl.leanV * 15) * dt; pl.lean += pl.leanV * dt; }

  air(dt, inp, th, press) {
    const pl = this.pl, vf = pl.v.dot(pl.f), vr = pl.v.dot(r); pl.airT += dt;
    if (pl.drift) this.endDrift();
    pl.face = clamp(pl.face + (th < -.3 ? 0 : 1) * dt * 6, -1, 1);
    if (pl.state === 'ride') {
      let ac = th > 0 ? (vf < K.RUN ? 9 : 0) : th < 0 ? (vf > -3 ? -13 : 0) : 0;
      const k = Math.exp(-2.4 * dt);
      pl.v.addScaledVector(pl.f, ac * dt).addScaledVector(r, vr * k - vr + pl.steer * 5 * dt);
      pl.f.applyAxisAngle(pl.u, -pl.steer * 2.3 * dt);
      if (press && pl.coyote <= 0 && pl.airT > .06) this.trick(inp);
      if (pl.trick) {
        pl.trick.t += dt / K.FLIP;
        if (pl.trick.t >= 1) { const name = pl.trick.name; pl.tricks++; this.trickCount++; pl.trick = pl.trick.next ? this.newTrick(pl.trick.next) : null; this.emit('trick', { name, n: pl.tricks, pos: pl.p }); }
      }
    }
    pl.spin += (pl.fwdSpeed || 0) * dt / K.R;
    this.leanTo(dt, pl.steer * .22 + pl.wob * Math.sin(this.t * 17) * .3);
  }
  newTrick(name) { this.emit('flip', { name, pos: this.pl.p }); return { name, t: 0, next: null }; }
  trick(inp) {
    const pl = this.pl, name = inp.throttle < -.3 ? 'kick' : Math.abs(inp.steer) > .4 ? (inp.steer > 0 ? 'spinR' : 'spinL') : 'flip';
    if (pl.trick) { if (pl.trick.t > .45) pl.trick.next = name; return; }
    if (!pl.hopped) { // first trick doubles as an air hop
      pl.hopped = true; const up = pl.stickN || UP, vu = pl.v.dot(up); pl.v.addScaledVector(up, Math.max(vu, K.HOP) - vu);
    }
    pl.trick = this.newTrick(name); pl.buf = 0; pl.jumping = false;
  }
  jump() {
    const pl = this.pl, vn = pl.v.dot(pl.gn); if (vn < 0) pl.v.addScaledVector(pl.gn, -vn);
    a.copy(pl.stickN || UP).lerp(pl.gn, .3).normalize(); pl.v.addScaledVector(a, K.JUMP);
    if (pl.drift) this.endDrift();
    Object.assign(pl, { jumping: true, jumpHold: 0, grounded: false, coyote: 0, buf: 0, noG: .08, airT: 0, trick: null, tricks: 0, hopped: false, squashV: 7 });
    this.emit('jump', { pos: pl.p });
  }

  collide(dt, tread = null) {
    const pl = this.pl, was = pl.grounded, radius = this.radius; let ground = null, impact = 0, wallN = null, wallV = 0, sticky = false; gn.set(0, 0, 0);
    const hub = tread ? tread.center : pl.p;
    const near = this.grid.at(hub);
    for (let it = 0; it < 4; it++) {
      let best = 0, bc = null; r.crossVectors(pl.f, pl.u).normalize();
      for (let li = 0; li < 2; li++) {
        const list = li ? this.kin : near;
        for (let i = 0; i < list.length; i++) {
          const c = list[i]; if (!c.on) continue;
          const dx = hub.x - c.c.x, dy = hub.y - c.c.y, dz = hub.z - c.c.z, R = c.rad + radius + this.half; if (dx * dx + dy * dy + dz * dz > R * R) continue;
          let dep; const out = c.closest(hub, q); d.subVectors(hub, q); let L = d.length();
          if (!out) { const e = c.eject(hub, d); dep = (tread ? tread.extent(d.dot(tread.axle)) : radius) + e; L = 1; }
          else if (c.tri && !c.twoSided && d.dot(c.n) < 0) { if (L > .45 || c.platform) continue; d.copy(c.n); dep = (tread ? tread.extent(d.dot(tread.axle)) : radius) + L; }
          else {
            if (L < 1e-6) continue;
            d.divideScalar(L);
            if (tread) dep = tread.extent(d.dot(tread.axle)) - L;
            else {
              const s = Math.abs(d.dot(r));
              dep = radius * Math.sqrt(Math.max(0, 1 - s * s)) + this.half * s - L;
            }
          }
          if (dep > best) { best = dep; bc = c; n.copy(d); a.copy(q); }
        }
      }
      if (!bc || best < 1e-5) break;
      hub.addScaledVector(n, best);
      vs.crossVectors(bc.w, b.subVectors(hub, bc.c)).add(bc.v);
      const vn = b.subVectors(pl.v, vs).dot(n), isG = n.dot(pl.stickN || UP) > .55 || (bc.sticky && n.dot(pl.u) > .3);
      if (vn < 0) {
        const s0 = Math.sqrt(Math.max(0, b.lengthSq()));
        if (bc.ent && bc.ent.touch(this, bc, n, -vn) === true) continue; // it set the velocity itself
        if (pl.state === 'bail' && pl.bail.t === 0 && pl.noG > 0) return; // just got whacked
        const e = isG ? (pl.state === 'bail' && vn < -4 ? .3 : 0) : this.wallBounce;
        pl.v.addScaledVector(n, -vn * (1 + e));
        if (isG && was && n.dot(pl.gn) > .8) { // rolling onto a new slope keeps its speed
          b.subVectors(pl.v, vs); const s1 = b.length(); if (s1 > 1) pl.v.addScaledVector(b, clamp(s0 / s1, 1, 1.25) - 1);
        }
        if (isG) impact = Math.max(impact, -vn); else if (-vn > wallV) { wallV = -vn; wallN = b.copy(n).clone(); wallN.surf = bc.surf; }
      } else if (bc.ent) bc.ent.touch(this, bc, n, 0);
      if (isG) { ground = bc; gn.add(n); if (bc.sticky) sticky = true; pl.surf = bc.surf; g.copy(vs); }
    }
    if (pl.noG > 0) ground = null;
    // Hug the ground over crests instead of skipping.
    if (!ground && was && pl.noG <= 0) {
      down.copy(pl.gn).negate();
      const depth = tread ? tread.extent(down.dot(tread.axle)) : radius;
      const t = this.cast(hub, down, depth + .34, n);
      if (t < depth + .34 && n.dot(pl.gn) > .86 && pl.v.dot(n) < 3.5) {
        hub.addScaledVector(down, t - depth); ground = this.hit; gn.copy(n); const vn = pl.v.dot(n); pl.v.addScaledVector(n, -vn); sticky = !!ground.sticky; g.copy(ground.v);
      }
    }
    if (tread) pl.p.subVectors(hub, tread.offset);
    if (ground) {
      gn.normalize();
      if (!was) this.land(impact);
      // ride moving surfaces: inherit their change in velocity
      if (was) pl.v.add(b.subVectors(g, pl.vsPrev)); pl.vsPrev.copy(g);
      pl.grounded = true; pl.gn.copy(gn); pl.airT = 0; pl.coyote = K.COYOTE; pl.sticky = sticky; pl.stickN = sticky ? (pl.stickN || new V3()).copy(gn) : null;
    } else {
      if (was) { pl.airT = 0; pl.coyote = Math.max(pl.noG > 0 ? 0 : K.COYOTE, 0); pl.tricks = 0; pl.trick = null; pl.hopped = false; }
      pl.grounded = false; pl.vsPrev.set(0, 0, 0);
      if (pl.stickN) { // stay loyal to nearby cheese while hopping along it
        let bd = 5.2 ** 2; for (const c of near) if (c.sticky) { c.closest(pl.p, q); const dd = q.distanceToSquared(pl.p); if (dd < bd && b.subVectors(pl.p, q).dot(c.n) > 0) { bd = dd; n.copy(c.n); } }
        if (bd < 5.2 ** 2) pl.stickN.lerp(n, .2).normalize(); else pl.stickN = null;
      }
    }
    if (wallN && pl.state === 'ride' && wallN.surf !== 'bumper') {
      this.wallHit(wallN, wallV);
    }
    // frame: up follows the surface, forward stays tangent
    const tu = ground ? pl.gn : pl.stickN || UP; pl.u.lerp(tu, 1 - Math.exp(-(ground ? 16 : 5) * dt)).normalize();
    pl.f.addScaledVector(pl.u, -pl.f.dot(pl.u)); if (pl.f.lengthSq() < 1e-6) pl.f.set(0, 0, -1); pl.f.normalize();
  }
  wallHit(wallN, wallV) {
    const pl = this.pl;
    if (wallV > 10.5 && wallN.surf !== 'rope') this.bail('bonk', wallN, 5.5);
    else if (wallV > 3) { pl.wob = Math.min(1, pl.wob + wallV * .07); this.emit('bonk', { v: wallV, surf: wallN.surf, pos: pl.p }); }
  }
  land(impact) {
    const pl = this.pl; pl.squashV -= Math.min(9, impact * .55); this.emit('land', { v: impact, pos: pl.p });
    if (pl.state !== 'ride') return;
    if (pl.trick) { if (pl.trick.t < .7) { this.bail('flop', UP, 0); return; } pl.tricks++; this.trickCount++; pl.trick = null; }
    if (pl.tricks > 0) { const k = pl.tricks; pl.tricks = 0; this.boost(2.5 + k * 2, 'land'); this.award(['Nice', 'Cheesy!', 'Gouda!', 'Un-brie-lievable!', 'Parme-SAN!'][Math.min(4, k - 1)], [30, 80, 160, 300, 500][Math.min(4, k - 1)]); this.emit('stomp', { n: k, pos: pl.p }); }
    r.crossVectors(pl.f, pl.u); const side = Math.abs(pl.v.dot(r)); if (side > 6) pl.wob = Math.min(1, pl.wob + .5);
    if (impact > 25) pl.wob = 1;
  }
  cast(p, dir, max, nOut) {
    let best = max; this.hit = null;
    for (const list of [this.grid.at(p), this.kin]) for (const c of list) {
      if (c.surf === 'rope') continue; const t = rayCol(c, p, dir, best);
      if (t < best) { best = t; this.hit = c; }
    }
    if (this.hit && nOut) {
      const c = this.hit; if (c.tri) nOut.copy(c.n); else if (!c.h) nOut.set(0, 1, 0);
      else { q.copy(p).addScaledVector(dir, best - .02); c.closest(q, a); nOut.subVectors(q, a); if (nOut.lengthSq() < 1e-9) nOut.copy(c.Y); nOut.normalize(); }
    }
    return best;
  }

  finish(dt) {
    const pl = this.pl, L = this.level; pl.speed = pl.v.length(); this.maxSpeed = Math.max(this.maxSpeed, pl.speed);
    pl.squashV += (-pl.squash * 260 - pl.squashV * 17) * dt; pl.squash = clamp(pl.squash + pl.squashV * dt, -.42, .35);
    for (const e of this.ents) e.sense(this, pl.p);
    if (pl.state === 'bail') {
      const B = pl.bail; B.t += dt; const over = B.t > (B.kind === 'squash' ? 1.15 : .95);
      this.leanTo(dt, B.t < .7 ? B.side * 1.5 : 0);
      if ((over || (B.t > .42 && pl.buf > 0)) && (pl.grounded || B.t > 2)) { pl.state = 'ride'; pl.bail = null; pl.safe = .5; pl.buf = 0; pl.face = 1; if (pl.grounded) { pl.v.y = 4; this.launch(); } this.emit('remount', { pos: pl.p }); }
    }
    // progress and kill height
    if ((this.tick = (this.tick | 0) + 1) % 4 === 0) {
      pl.prog = this.path.near(pl.p, pl.prog, 30); this.path.at(pl.prog, a); this.low = Math.min(a.y, this.path.at(pl.prog + 12, b).y);
      pl.shadowD = this.cast(pl.p, b.copy(pl.stickN || UP).negate(), 40, pl.shadowN); pl.shadow.copy(pl.p).addScaledVector(b, pl.shadowD);
    }
    if (pl.p.y < (this.low ?? 0) - 9 && !pl.stickN) this.startFall();
    for (let i = 0; i < L.cheese.length; i++) if (!this.got.has(i) && L.cheese[i].distanceToSquared(pl.p) < 2.1) { this.got.add(i); this.emit('cheese', { i, pos: L.cheese[i] }); }
    for (let i = 0; i < L.gold.length; i++) if (!this.gotGold.has(i) && L.gold[i].distanceToSquared(pl.p) < 2.9) { this.gotGold.add(i); this.emit('gold', { i, pos: L.gold[i] }); }
    for (let i = this.cp + 1; i < L.cps.length; i++) { const c = L.cps[i]; if (pl.state === 'ride' && pl.p.y > c.pos.y - .2 && pl.p.y < c.pos.y + 6 && Math.hypot(pl.p.x - c.pos.x, pl.p.z - c.pos.z) < c.r) { this.cp = i; for (let j = 0; j <= i; j++) L.cps[j].lit = true; this.emit('checkpoint', { i, pos: c.pos }); } }
    const F = L.finish; if (!this.finished && Math.abs(pl.p.y - F.pos.y) < 6) {
      a.subVectors(pl.p, F.pos); const z = a.dot(F.fwd), x = a.dot(F.right);
      if (Math.abs(x) < F.w / 2 && z > 0 && z < 3) { this.finished = true; pl.safe = 1e9; pl.drift = 0; this.emit('finish', { pos: F.pos, clock: this.clock }); }
    }
  }
  startFall() { const pl = this.pl; if (pl.state === 'fall' || this.finished) return; pl.state = 'fall'; pl.fallT = 0; pl.stickN = null; this.falls++; this.combo = 0; this.emit('fall', { pos: pl.p }); }
}
export { UP, Paw };
