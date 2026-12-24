// Free riding: one mouse balancing on one round thing, steered towards wherever
// the camera looks. Fixed 120 Hz, no graphics, runs in Node. Every number that
// matters comes from the tuning table, so the debug menu can change it live.
import { Vector3 as V3, MathUtils } from 'three';
import { Grid, rayCol } from './collide.js';
import { THINGS, Tune } from './tuning.js';

const { clamp, lerp, degToRad: rad } = MathUtils, UP = new V3(0, 1, 0), G0 = 14.5, HARD = .6; // how much a yanked turn adds to the lean // a touch heavier than life: small things look small when they fall fast
const q = new V3(), d = new V3(), n = new V3(), r = new V3(), a = new V3(), b = new V3(), gn = new V3(), w = new V3(), down = new V3(), wallN = new V3();
const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const NOKEYS = { x: 0, z: 0, jump: false, q: false, e: false };

export class Ride {
  constructor(hall, tune = new Tune()) {
    this.hall = hall; this.T = tune; this.grid = new Grid(hall.statics, 2.2); this.events = []; this.t = 0; this.seed = 11; this.hit = null; this.slick = 1;
    this.pl = { p: new V3(), v: new V3(), f: new V3(), u: new V3(), gn: new V3(), ground: new V3(), groundN: new V3() };
    this.thing(tune.i); this.spawn();
  }
  // for modes with moving things in them: what is close by, what a touch does, what springs back
  near(p) { return this.grid.at(p); }
  touch() { return false; }
  sprung() {}
  drift(c, m) { a.copy(this.pl.p).addScaledVector(m, -this.pl.R).sub(c.c); return b.crossVectors(c.w, a).add(c.v).dot(m); } // how fast a moving thing comes at the rim
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  emit(type, o = {}) { this.events.push({ type, ...o, pos: (o.pos || this.pl.p).clone() }); }
  thing(i) {
    const s = THINGS[i], P = this.pl, old = P.R; this.T.i = this.i = i; P.R = s.R; P.HW = s.HW; this.spec = s;
    if (old !== undefined) { P.p.addScaledVector(P.u.lengthSq() ? P.u : UP, s.R - old + .02); P.squashV = 3; P.lean = 0; P.leanV = 0; P.tip = null; P.state = 'ride'; P.charge = 0; P.safe = .6; this.emit('swap', { i }); }
  }
  spawn(at = this.hall.start) {
    const P = this.pl; P.p.copy(at.pos).setY(at.pos.y + P.R + .02); P.v.set(0, 0, 0); P.f.set(-Math.sin(at.yaw), 0, -Math.cos(at.yaw)); P.u.copy(UP); P.gn.copy(UP); P.ground.copy(at.pos); P.groundN.copy(UP);
    Object.assign(P, { state: 'ride', tip: null, grounded: true, coyote: 0, airT: 0, noG: 0, om: 0, lean: 0, leanV: 0, spin: 0, spinV: 0, side: 1, turned: 0, push: 0, want: 0, delta: 0, charge: 0, held: false, buf: 0, bufK: 0, hard: 0, squash: 0, squashV: 0, safe: 1, speed: 0, vf: 0, seam: 0, idle: 0, high: at.pos.y, takeoff: at.pos.y, height: 0, lastJump: 0, footL: 0, footR: 0, step: 0, prevQ: false, prevE: false, surf: 'stone', slope: 0, flipT: 0 });
  }

  step(dt, inp) {
    const P = this.pl, T = this.T; this.t += dt; const R = P.R; P.safe -= dt; P.noG -= dt; P.coyote -= dt; P.flipT -= dt; P.buf -= dt; P.footL = Math.max(0, P.footL - dt * 4); P.footR = Math.max(0, P.footR - dt * 4);
    const tq = inp.q && !P.prevQ, te = inp.e && !P.prevE; P.prevQ = inp.q; P.prevE = inp.e;
    const riding = P.state === 'ride'; w.set(inp.x, 0, inp.z); let th = riding ? Math.min(1, w.length()) : 0; if (th > .05) w.normalize(); else { th = 0; w.copy(P.f); }
    if (!riding) this.tipped(dt, inp, tq || te);
    else if (th < .05 && inp.q && inp.e) th = 1; // both feet running
    w.addScaledVector(P.u, -w.dot(P.u)); if (w.lengthSq() < 1e-4) w.copy(P.f); w.normalize();

    // which way: turn towards the wish, or spin the mouse round and run the wheel backwards
    let del = Math.atan2(a.crossVectors(P.f, w).dot(P.u), clamp(P.f.dot(w), -1, 1));
    if (th && Math.abs(del) > 2 && P.flipT <= 0) { P.f.negate(); P.turned += Math.PI * (del > 0 ? 1 : -1); P.lean *= -1; P.leanV *= -1; P.side *= -1; P.om = 0; P.push *= .3; P.flipT = .3; del -= Math.PI * Math.sign(del); this.emit('turn'); }
    P.delta = th ? del : 0; P.want = th;
    // asking for a much sharper turn than the wheel can roll: it throws itself into the bend. Builds at once, fades slowly.
    const yank = th && riding && P.grounded && P.flipT <= 0 ? MathUtils.smoothstep(Math.abs(del), 1.1, 1.5) : 0; P.hard += (yank - P.hard) * damp(yank > P.hard ? 16 : 3, dt);
    const top = T.get('top') / 100, vf0 = P.v.dot(P.f), s01 = clamp(Math.abs(vf0) / top, 0, 1), turn = rad(T.get('turn')) * lerp(1, T.get('turnFast') / 100, s01) * (P.grounded ? 1 : T.get('airTurn'));
    const omT = th ? clamp(del * 5.5, -turn, turn) * Math.min(1, th * 1.4) : 0; P.om += (omT - P.om) * damp(9 * T.get('turnBuild'), dt); P.f.applyAxisAngle(P.u, P.om * dt);
    r.crossVectors(P.f, P.u).normalize();

    this.jumping(dt, inp, riding);
    if (P.grounded) this.roll(dt, th, tq, te, inp, top); else this.fly(dt, th, top);
    this.balance(dt, riding, top);

    // falling
    const g = G0 * T.get('gravity') * (!P.grounded && P.v.y < 0 ? T.get('fallFast') : 1); P.v.y -= g * dt;
    const sp = P.v.length(); if (sp > 34) P.v.multiplyScalar(34 / sp);
    const was = P.grounded; P.p.addScaledVector(P.v, dt); this.collide(dt, was);
    P.speed = P.v.length(); P.vf = P.v.dot(P.f); if (P.grounded) P.spinV = P.side * P.vf / R; P.spin += P.spinV * dt;
    P.idle = P.speed < .3 && !th && riding ? P.idle + dt : 0;
    if (!P.grounded) { P.high = Math.max(P.high, P.p.y - R); }
    if ((this.tick = (this.tick | 0) + 1) % 3 === 0) { const t = this.cast(P.p, down.set(0, -1, 0), 30, n); P.height = Math.max(0, t - R); P.ground.copy(P.p).setY(P.p.y - t); P.groundN.copy(t < 30 ? n : UP); }

    // squash and stretch
    const ss = T.get('squashSpring'), sd = T.get('squashDamp'), aim = -P.charge * .13; P.squashV += ((aim - P.squash) * 300 * ss - P.squashV * 15 * sd) * dt; P.squash = clamp(P.squash + P.squashV * dt, -.5, .45);
    if (P.p.y < -6 || !Number.isFinite(P.p.x + P.p.y + P.p.z)) { this.spawn(); this.emit('lost'); }
  }

  roll(dt, th, tq, te, inp, top) {
    const P = this.pl, T = this.T, vf = P.v.dot(P.f), vr = P.v.dot(r), slope = Math.acos(clamp(P.gn.y, -1, 1)), full = rad(T.get('gripSlope')); P.slope = slope;
    const grip = (1 - clamp((slope - full) / .3, 0, 1)) * this.slick, one = P.state === 'ride';
    // the first steps are weak; the push grows into a run
    if (th) P.push = Math.min(1, P.push + dt * T.get('pushBuild') * (vf < 0 ? 2 : 1)); else P.push = Math.max(0, P.push - dt * 2.2);
    const full01 = lerp(T.get('pushStart'), 1, P.push), aim = Math.max(0, Math.cos(P.delta)), crouch = lerp(1, T.get('chargeSlow'), P.charge);
    let ac = 0; if (th) ac = vf < -.05 ? T.get('brake') / 100 * th : T.get('push') / 100 * full01 * th * aim * crouch * Math.max(0, 1 - (vf / (top * lerp(.35, 1, th))) ** 2);
    if (vf > top) ac = 0;
    // one foot at a time
    if (one && !(inp.q && inp.e)) for (const [hit, on, s] of [[tq, inp.q, -1], [te, inp.e, 1]]) {
      if (hit) { if (vf < top * .7) P.v.addScaledVector(P.f, T.get('footPush') / 100 * grip); P.f.applyAxisAngle(P.u, s * rad(T.get('footTurn'))); P.leanV += s * .5 * T.get('wobble'); P[s < 0 ? 'footL' : 'footR'] = 1; this.emit('foot', { s }); }
      else if (on && !th) { ac += T.get('push') / 100 * .22 * Math.max(0, 1 - vf / (top * .35)); P.f.applyAxisAngle(P.u, s * rad(T.get('footTurn')) * 1.6 * dt); }
    }
    let res = one ? (th ? 0 : T.get('coast') / 100) + Math.max(0, Math.abs(vf) - top) * .9 : 5; res = Math.min(res * dt, Math.abs(vf)) * Math.sign(vf);
    const v2 = vr * Math.exp(-(one ? 8.5 * T.get('side') : 3) * grip * dt); let nf = vf; if (Math.abs(vr) < Math.abs(vf)) nf = lerp(vf, Math.sign(vf) * Math.sqrt(Math.max(0, vf * vf + vr * vr - v2 * v2)), T.get('keep') / 100);
    P.v.addScaledVector(P.f, nf - vf + ac * grip * dt - res).addScaledVector(r, v2 - vr);
    // steps, and the joints between the stones
    P.step += Math.abs(vf) * dt; P.seam += Math.abs(vf) * dt;
    if (P.seam > 2.3) { P.seam = this.rnd() * .9; const k = clamp(Math.abs(vf) / 8, 0, 1) * T.get('bump'); P.leanV += (this.rnd() - .5) * 1.5 * k * T.get('wobble'); P.squashV -= k * 1.1; if (Math.abs(vf) > 1) this.emit('seam', { v: Math.abs(vf) }); }
  }

  fly(dt, th, top) {
    const P = this.pl, T = this.T; P.airT += dt; P.push = Math.max(0, P.push - dt * .4); if (P.state !== 'ride') return;
    const k = Math.exp(-T.get('airDrag') / 100 * dt); P.v.x *= k; P.v.z *= k; if (!th) return;
    const along = Math.cos(P.delta), across = -Math.sin(P.delta), vf = P.v.dot(P.f), vr = P.v.dot(r);
    const ac = T.get('airAcc') / 100 * along * th; if (!(ac > 0 && vf > top)) P.v.addScaledVector(P.f, ac * dt); const as = T.get('airSide') / 100 * across * th; if (!(Math.sign(as) === Math.sign(vr) && Math.abs(vr) > top * .6)) P.v.addScaledVector(r, as * dt);
  }

  jumping(dt, inp, riding) {
    const P = this.pl, T = this.T;
    if (riding && inp.jump) { if (!P.held) this.emit('crouch'); P.held = true; P.charge = Math.min(1, P.charge + dt / T.get('charge')); return; }
    if (P.held) { P.held = false; if (riding) { P.buf = .14; P.bufK = P.charge; } }
    if (P.buf > 0 && riding && (P.grounded || P.coyote > 0)) {
      const h = T.get('jump') / 100 * T.get('jumpBoost') * lerp(T.get('tap') / 100, 1, P.bufK), vy = Math.sqrt(2 * G0 * T.get('gravity') * h);
      a.copy(UP).lerp(P.gn, .35); if (P.want > .05) { b.set(w.x, 0, w.z).normalize(); a.addScaledVector(b, -Math.min(0, a.dot(b))); const back = P.v.dot(b); if (back < 0) P.v.addScaledVector(b, -back); } a.normalize(); // never kicked back off the very step you are hopping onto
      P.v.addScaledVector(a, vy - Math.min(vy, Math.max(0, P.v.dot(a))) * .7 - Math.min(0, P.v.dot(a)));
      Object.assign(P, { grounded: false, coyote: 0, noG: .1, airT: 0, buf: 0, takeoff: P.p.y - P.R, high: P.p.y - P.R, jumped: true }); P.squashV += (4 + 5 * P.bufK) * T.get('squashAll') * T.get('squash'); this.emit('jump', { k: P.bufK });
    }
    P.charge = Math.max(0, P.charge - dt * 7);
  }

  // Sideways balance: a spring that wants the lean a turn asks for, pushed about by everything else.
  balance(dt, riding, top) {
    const P = this.pl, T = this.T; if (!riding) return;
    const wob = T.get('wobble'), bal = T.get('balance'), v01 = clamp(Math.abs(P.vf) / top, 0, 1), still = (1 - v01) ** 3, max = rad(T.get('tipAngle'));
    const lat = P.v.dot(P.f) * P.om / (G0 * T.get('gravity') * 1.42), t = this.t; let aim = -Math.atan(lat * (1 + P.hard * HARD * wob / bal ** 3)) * T.get('leanTurn') * (P.grounded ? 1 : .35);
    aim += T.get('idleSway') * still * (.045 * Math.sin(t * 1.7) + .03 * Math.sin(t * 2.9 + 1)) / bal;
    const k = 62 * bal * (.8 + .4 * v01), c = 8.2 * Math.sqrt(bal) * T.get('damp');
    P.leanV += ((aim - P.lean) * k - P.leanV * c) * dt; P.lean += P.leanV * dt * (1 + (wob - 1) * .25);
    if (Math.abs(P.lean) > max) {
      if (T.get('canFall') && P.safe <= 0) this.tipOver(Math.sign(P.lean));
      else { P.lean = clamp(P.lean, -max, max); P.leanV *= -.2; }
    }
  }
  tipOver(side, why = 'lean') { const P = this.pl; if (P.state !== 'ride') return; P.state = 'tip'; P.tip = { t: 0, side, ph: 'fall', k: 0, from: P.lean }; P.leanV = Math.max(1.6, Math.abs(P.leanV)) * side; P.charge = 0; P.held = false; P.push = 0; P.hard = 0; this.emit('tip', { why, side }); }
  tipped(dt, inp, foot) {
    const P = this.pl, B = P.tip, T = this.T, flat = Math.PI / 2; B.t += dt; const any = foot || inp.jump || Math.hypot(inp.x, inp.z) > .5;
    if (B.ph === 'fall') {
      P.leanV += B.side * 21 * Math.max(.35, Math.sin(Math.abs(P.lean))) * dt; P.lean += P.leanV * dt;
      if (Math.abs(P.lean) >= flat) { P.lean = flat * B.side; if (Math.abs(P.leanV) > 2.4) { this.emit('flat', { v: Math.abs(P.leanV) }); P.squashV -= 3; P.leanV *= -.22; } else { P.leanV = 0; B.ph = 'sit'; B.t = 0; } }
    } else if (B.ph === 'sit') { P.lean = flat * B.side; if ((B.t > T.get('sit') || (B.t > .45 && any)) && P.grounded) { B.ph = 'up'; B.t = 0; P.v.y = Math.max(P.v.y, 2.6 * Math.sqrt(T.get('gravity'))); P.grounded = false; P.noG = .08; this.emit('hop'); } }
    else { B.k = clamp(B.t / .36, 0, 1); const e = B.k * B.k * (3 - 2 * B.k); P.lean = flat * B.side * (1 - e); P.leanV = 0; if (B.k >= 1) { P.state = 'ride'; P.tip = null; P.safe = .7; P.leanV = -B.side * .5; P.lean = 0; P.held = false; this.emit('remount'); } }
  }

  collide(dt, was) {
    const P = this.pl, T = this.T, R = P.R, HW = P.HW, near = this.near(P.p), arc = Math.cos(rad(T.get('gripArc')) / 2); let ground = null, impact = 0, wallV = 0; gn.set(0, 0, 0);
    for (let it = 0; it < 5; it++) {
      let best = 0, bc = null; r.crossVectors(P.f, P.u).normalize();
      for (let i = 0; i < near.length; i++) {
        const c = near[i]; if (!c.on) continue; const dx = P.p.x - c.c.x, dy = P.p.y - c.c.y, dz = P.p.z - c.c.z, M = c.rad + R + HW; if (dx * dx + dy * dy + dz * dz > M * M) continue;
        const out = c.closest(P.p, q); let dep; d.subVectors(P.p, q); let L = d.length();
        if (!out) dep = R + c.eject(P.p, d);
        else if (c.tri && d.dot(c.n) < 0) { if (L > Math.min(.3, R * .5)) continue; d.copy(c.n); dep = R + L; }
        else { if (L < 1e-6) continue; d.divideScalar(L); const s = Math.abs(d.dot(r)); dep = R * Math.sqrt(Math.max(0, 1 - s * s)) + HW * s - L; }
        if (dep > best) { best = dep; bc = c; n.copy(d); }
      }
      if (!bc || best < 1e-5) break;
      if (bc.ent && this.touch(bc, n, best)) continue;
      P.p.addScaledVector(n, best); const vn = P.v.dot(n) - (bc.ent ? this.drift(bc, n) : 0), isG = n.y > .3 || (was && n.dot(P.gn) > .8);
      if (vn < 0) {
        const s0 = P.v.length(), e = isG ? (vn < -4 ? T.get('bounce') / 100 : 0) : T.get('wallBounce') / 100; P.v.addScaledVector(n, -vn * (1 + e));
        // a grippy rim turns a bump into a climb, and rolling onto a slope keeps its speed
        const low = n.dot(P.u) >= arc - 1e-3; if (isG && low && was) { const s1 = P.v.length(); if (s1 > .6) P.v.multiplyScalar(clamp(s0 / s1, 1, n.y > .8 ? 1.2 : 1.06)); }
        if (isG) impact = Math.max(impact, -vn); else if (-vn > wallV) { wallV = -vn; wallN.copy(n); this.wallSurf = bc.surf; }
      }
      if (isG) { ground = bc; gn.add(n); P.surf = bc.surf; }
    }
    if (P.noG > 0) ground = null;
    if (!ground && was && P.noG <= 0) { // hug the ground over crests instead of skipping
      down.copy(P.gn).negate(); const t = this.cast(P.p, down, R + .2, n);
      if (t < R + .2 && n.dot(P.gn) > .88 && P.v.dot(n) < 2.2) { P.p.addScaledVector(down, t - R); ground = this.hit; gn.copy(n); P.v.addScaledVector(n, -P.v.dot(n)); }
    }
    this.under = ground; if (ground) {
      gn.normalize(); if (!was) this.land(impact); P.grounded = true; P.gn.copy(gn); P.airT = 0; P.coyote = T.get('coyote'); P.takeoff = P.high = P.p.y - R; P.jumped = false; if (ground.bounce) this.sprung(ground, impact, was);
    } else { if (was && P.noG <= 0) P.takeoff = P.high = P.p.y - R; P.grounded = false; }
    if (wallV > 1.2 && P.state === 'ride') {
      const s = Math.sign(wallN.dot(r)) || 1; P.leanV += s * Math.min(3.2, wallV * .32) * T.get('wobble') * Math.abs(wallN.dot(r)); P.push *= .4; this.emit('bonk', { v: wallV, surf: this.wallSurf });
      if (wallV * 100 > T.get('knock') && T.get('canFall') && P.safe <= 0) this.tipOver(this.rnd() < .5 ? -1 : 1, 'wall');
    }
    P.u.lerp(ground ? P.gn : UP, damp(ground ? 15 : 4, dt)).normalize(); P.f.addScaledVector(P.u, -P.f.dot(P.u)); if (P.f.lengthSq() < 1e-6) P.f.set(0, 0, -1); P.f.normalize();
  }
  land(v) {
    const P = this.pl, T = this.T; if (P.high - P.takeoff > .04 && P.jumped) P.lastJump = P.high - P.takeoff; if (v < 1) return;
    P.squashV -= Math.min(7, v * .62) * T.get('squashAll') * T.get('squash'); r.crossVectors(P.f, P.u); const slip = P.v.dot(r); P.leanV += (clamp(-slip * .5, -2.2, 2.2) + (this.rnd() - .5) * Math.min(1.8, v * .16)) * T.get('wobble'); this.emit('land', { v });
  }
  cast(p, dir, max, nOut) {
    let best = max; this.hit = null; for (const c of this.near(p)) { const t = rayCol(c, p, dir, best); if (t < best) { best = t; this.hit = c; } }
    if (this.hit && nOut) { const c = this.hit; if (c.tri) { nOut.copy(c.n); if (nOut.dot(dir) > 0) nOut.negate(); } else { q.copy(p).addScaledVector(dir, best - .02); c.closest(q, a); nOut.subVectors(q, a); if (nOut.lengthSq() < 1e-9) nOut.copy(UP); nOut.normalize(); } }
    return best;
  }
}
