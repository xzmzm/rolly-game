// Moving and reactive things. Each owns colliders and/or a trigger volume.
// `pose` data is read by the renderer; nothing here knows about graphics.
import { Vector3 as V3, Quaternion, MathUtils } from 'three';
import { Box, Cyl } from './collide.js';

const Y = new V3(0, 1, 0), tmp = new V3(), tmp2 = new V3(), q1 = new Quaternion(), q2 = new Quaternion();
const { clamp, smoothstep, lerp } = MathUtils;
export const yawQ = (yaw, pitch = 0) => new Quaternion().setFromAxisAngle(Y, yaw).multiply(q2.setFromAxisAngle(tmp.set(1, 0, 0), pitch));

class Ent {
  constructor(type, o) { this.type = type; Object.assign(this, o); this.cols = []; this.q = yawQ(this.yaw || 0); this.right = new V3(1, 0, 0).applyQuaternion(this.q); this.fwd = new V3(0, 0, -1).applyQuaternion(this.q); }
  local(p, out) { out.subVectors(p, this.pos); return out.set(out.dot(this.right), out.y, out.dot(this.fwd)); }
  update() {} reset() {} touch() {} sense() {}
}

// Platform that glides between two points.
export class Mover extends Ent {
  constructor(o) {
    super('mover', { period: 5, phase: 0, th: .7, ...o });
    this.a = this.pos.clone(); this.b = this.pos.clone().add(this.move); this.cur = this.a.clone();
    this.box = new Box(this.cur, this.q, new V3(this.w / 2, this.th / 2, this.l / 2), { ent: this }); this.cols.push(this.box);
    this.update({ t: 0 }, 1 / 120);
  }
  at(t) { const c = Math.cos((t / this.period + this.phase) * Math.PI * 2); return .5 - .5 * c * (1.5 - .5 * c * c); } // lingers at both ends
  update(sim, dt) {
    const k0 = this.at(sim.t), k1 = this.at(sim.t + dt);
    this.cur.lerpVectors(this.a, this.b, k0);
    this.box.c.copy(this.cur).y -= this.th / 2;
    this.box.v.subVectors(this.b, this.a).multiplyScalar((k1 - k0) / dt);
  }
}

// Bars sweeping around an axis. Horizontal axis = windmill, vertical = sweeper.
export class Spinner extends Ent {
  constructor(o) {
    super('spinner', { arms: 2, len: 5, speed: 1.4, phase: 0, thick: .28, tall: .28, hub: true, axis: 'y', inner: 0, ...o });
    this.ax = this.axis === 'y' ? Y.clone() : this.fwd.clone();
    for (let i = 0; i < this.arms; i++) this.cols.push(new Box(this.pos, this.q, new V3((this.len - this.inner) / 2, this.tall, this.thick), { ent: this, surf: 'hazard' }));
    if (this.axis === 'y' && this.hub) this.post = new Cyl(this.pos.clone().add(new V3(0, -.1, 0)), .5, 1.1, { ent: this, surf: 'post' }), this.cols.push(this.post);
    this.update({ t: 0 }, 1 / 120);
  }
  ang(t) { return this.phase * Math.PI * 2 + t * this.speed; }
  update(sim) {
    const a = this.ang(sim.t);
    for (let i = 0; i < this.arms; i++) {
      const b = this.cols[i];
      q1.setFromAxisAngle(this.ax, a + i * Math.PI * 2 / this.arms).multiply(this.q); b.setQ(q1);
      tmp.copy(b.X).multiplyScalar((this.len + this.inner) / 2);
      b.c.copy(this.pos).add(tmp);
      b.w.copy(this.ax).multiplyScalar(this.speed);
      b.v.crossVectors(b.w, tmp);
    }
  }
  touch(sim, col, n, rel) { if (col !== this.post && rel > 4.5) sim.bail('whack', n, 5.5); }
}

// Pendulum mallet.
export class Hammer extends Ent {
  constructor(o) {
    super('hammer', { len: 6, amp: 1.05, period: 2.6, phase: 0, size: 1, ...o });
    this.head = new Box(this.pos, this.q, new V3(1.15 * this.size, .72 * this.size, .72 * this.size), { ent: this, surf: 'hazard' });
    this.cols.push(this.head); this.update({ t: 0 }, 1 / 120);
  }
  ang(t) { return Math.sin((t / this.period + this.phase) * Math.PI * 2) * this.amp; }
  update(sim, dt) {
    const a = this.ang(sim.t), w = (this.ang(sim.t + dt) - a) / dt, b = this.head;
    q1.setFromAxisAngle(this.fwd, a).multiply(this.q); b.setQ(q1);
    tmp.copy(b.Y).multiplyScalar(-this.len); b.c.copy(this.pos).add(tmp);
    b.w.copy(this.fwd).multiplyScalar(w); b.v.crossVectors(b.w, tmp); this.angle = a;
    if (this.last !== undefined && this.last * a < 0) sim.emit?.('whoosh', { pos: b.c });
    this.last = a;
  }
  touch(sim, col, n, rel) { if (rel > 2.5) sim.bail('whack', n, 13); }
}

// Plank balanced on a barrel.
export class Seesaw extends Ent {
  constructor(o) {
    super('seesaw', { w: 3.4, l: 13, max: .24, ang: 0, ...o }); this.start = this.ang;
    this.av = 0; this.th = .5; this.box = new Box(this.pos, this.q, new V3(this.w / 2, this.th / 2, this.l / 2), { ent: this }); this.cols.push(this.box);
    this.load = 0; this.update({ t: 0 }, 1 / 120);
  }
  reset() { this.ang = this.start; this.av = 0; }
  update(sim, dt) {
    this.av += (this.load * .55 - this.ang * .8 - this.av * 1.6) * dt; this.load = 0;
    this.ang += this.av * dt;
    if (Math.abs(this.ang) > this.max) { this.ang = Math.sign(this.ang) * this.max; if (Math.abs(this.av) > .5) sim.emit?.('thud', { pos: this.pos }); this.av *= -.15; }
    q1.copy(this.q).multiply(q2.setFromAxisAngle(tmp.set(1, 0, 0), this.ang)); this.box.setQ(q1);
    this.box.c.copy(this.pos).addScaledVector(this.box.Y, -this.th / 2);
    this.box.w.copy(this.right).multiplyScalar(this.av);
    this.box.v.crossVectors(this.box.w, tmp.subVectors(this.box.c, this.pos));
  }
  touch(sim) { this.load = -clamp(this.local(sim.pl.p, tmp).z, -6, 6); }
}

// Plank that drops shortly after you touch it.
export class Crumble extends Ent {
  constructor(o) {
    super('crumble', { w: 3, l: 3, delay: .55, back: 3.5, ...o });
    this.box = new Box(this.pos.clone().add(new V3(0, -.2, 0)), this.q, new V3(this.w / 2, .2, this.l / 2), { ent: this }); this.cols.push(this.box);
    this.home = this.box.c.clone(); this.reset();
  }
  reset() { this.tt = -1; this.drop = 0; this.box.on = true; }
  touch(sim) { if (this.tt < 0) { this.tt = 0; sim.emit('creak', { pos: this.pos }); } }
  update(sim, dt) {
    if (this.tt < 0) return;
    this.tt += dt;
    if (this.tt > this.delay) { if (this.box.on) sim.emit('crack', { pos: this.pos }); this.box.on = false; this.drop = 14 * (this.tt - this.delay) ** 2; }
    if (this.tt > this.delay + this.back) { this.reset(); sim.emit('unpop', { pos: this.pos }); }
  }
}

export class Boost extends Ent {
  constructor(o) { super('boost', { w: 3, l: 3.4, power: 9, cd: 0, ...o }); }
  update(sim, dt) { this.cd -= dt; }
  sense(sim, p) {
    const l = this.local(p, tmp);
    if (this.cd < 0 && Math.abs(l.x) < this.w / 2 + .2 && Math.abs(l.z) < this.l / 2 + .3 && l.y > 0 && l.y < 1.5) {
      this.cd = .5; const pl = sim.pl, s = Math.max(pl.v.dot(this.fwd), 6);
      pl.v.lerp(tmp2.copy(this.fwd).multiplyScalar(s), .75); sim.boost(this.power, 'pad');
    }
  }
}

// Mousetrap that flings you. Harmless, dignified it is not.
export class Trap extends Ent {
  constructor(o) { super('trap', { up: 15, out: 12, cd: 0, snap: -9, ...o }); }
  reset() { this.cd = 0; this.snap = -9; }
  update(sim, dt) { this.cd -= dt; }
  sense(sim, p) {
    const l = this.local(p, tmp);
    if (this.cd < 0 && Math.abs(l.x) < 1.6 && Math.abs(l.z) < 1.5 && l.y > -.2 && l.y < 1.25) {
      this.cd = .8; this.snap = sim.t; const pl = sim.pl;
      pl.v.copy(this.fwd).multiplyScalar(this.out).y = this.up;
      if (this.aim) { pl.f.copy(this.fwd); pl.v.addScaledVector(this.right, -l.x * .9); }
      sim.launch(); sim.emit('trap', { pos: this.pos });
    }
  }
}

// Bouncy cheese drum.
export class Bumper extends Ent {
  constructor(o) { super('bumper', { r: 1, h: 1.5, hit: -9, ...o }); this.cols.push(new Cyl(this.pos.clone().add(new V3(0, this.h / 2, 0)), this.r, this.h / 2, { ent: this, surf: 'bumper' })); }
  reset() { this.hit = -9; }
  touch(sim, col, n) {
    if (Math.abs(n.y) > .7 || sim.t - this.hit < .12) return;
    this.hit = sim.t; const pl = sim.pl, vn = pl.v.dot(n);
    pl.v.addScaledVector(n, 11 - vn); pl.v.y = Math.max(pl.v.y, 4.5); sim.launch(); pl.wob = Math.min(1, pl.wob + .5);
    sim.emit('bumper', { pos: col.c }); return true;
  }
}

// Ten little pins. Physics is a cheat: ballistic bodies on a flat floor.
export class Pins extends Ent {
  constructor(o) {
    super('pins', { rows: 4, gap: 1.15, ...o }); this.pins = [];
    for (let r = 0; r < this.rows; r++) for (let i = 0; i <= r; i++)
      this.pins.push({ home: this.pos.clone().addScaledVector(this.right, (i - r / 2) * this.gap * 1.1).addScaledVector(this.fwd, r * this.gap), p: new V3(), v: new V3(), q: new Quaternion(), w: new V3(), down: false, rest: false });
    this.reset();
  }
  reset() { for (const k of this.pins) { k.p.copy(k.home); k.v.set(0, 0, 0); k.w.set(0, 0, 0); k.q.identity(); k.down = k.rest = false; } this.count = 0; this.called = false; this.first = -1; }
  knock(sim, k, v, pow) {
    k.down = true; this.count++; if (this.first < 0) this.first = sim.t;
    const s = v.length() * pow;
    k.v.copy(v).multiplyScalar(pow * (.8 + sim.rnd() * .5)); k.v.x += (sim.rnd() - .5) * s * .7; k.v.z += (sim.rnd() - .5) * s * .7; k.v.y = 2.5 + sim.rnd() * s * .45;
    k.w.set(sim.rnd() - .5, (sim.rnd() - .5) * .5, sim.rnd() - .5).multiplyScalar(s * 1.6);
    sim.emit('pin', { pos: k.p, n: this.count });
  }
  update(sim, dt) {
    const pl = sim.pl;
    for (const k of this.pins) {
      if (k.down) {
        if (k.rest) continue;
        k.v.y -= 24 * dt; k.p.addScaledVector(k.v, dt);
        const a = k.w.length(); if (a > .01) k.q.premultiply(q1.setFromAxisAngle(tmp.copy(k.w).divideScalar(a), a * dt));
        const l = this.local(k.p, tmp), over = Math.abs(l.x) < (this.fw || 5) && l.z > -6 && l.z < (this.fl || 9);
        if (over && l.y < .25 && l.y > -1 && k.v.y < 0) { k.p.y = this.pos.y + .25; k.v.y *= -.35; k.v.x *= .7; k.v.z *= .7; k.w.multiplyScalar(.6); if (k.v.lengthSq() < .3) k.rest = true; }
        if (k.p.y < this.pos.y - 40) k.rest = true;
        continue;
      }
      if (pl.p.distanceToSquared(tmp.copy(k.p).setY(k.p.y + .7)) < 1.05) { this.knock(sim, k, pl.v, 1.05); pl.v.multiplyScalar(.985); continue; }
      for (const m of this.pins) if (m.down && !m.rest && m.v.lengthSq() > 6 && m.p.distanceToSquared(k.p) < .55) { this.knock(sim, k, m.v, .75); m.v.multiplyScalar(.75); break; }
    }
    if (!this.called && this.first > 0 && (this.count === this.pins.length || sim.t - this.first > 1.6)) {
      this.called = true; const strike = this.count === this.pins.length;
      sim.emit('bowl', { n: this.count, strike, pos: this.pos }); if (strike) sim.boost(5, 'strike');
    }
  }
}

// Stack of toy blocks you can smash through if you are fast enough.
export class Crate extends Ent {
  constructor(o) {
    super('crate', { s: .8, ...o });
    this.box = new Box(this.pos.clone().add(new V3(0, this.s, 0)), this.q, new V3(this.s, this.s, this.s), { ent: this, surf: 'crate' }); this.cols.push(this.box); this.reset();
  }
  reset() { this.broken = false; this.box.on = true; }
  pre(sim) { // tested before collision so smashing costs almost no speed
    if (this.broken) return; const pl = sim.pl;
    if (pl.v.lengthSq() < 64 || pl.p.distanceToSquared(this.box.c) > (this.s * 1.25 + .8) ** 2) return;
    this.broken = true; this.box.on = false; pl.v.multiplyScalar(.96); sim.emit('smash', { pos: this.box.c, v: pl.v.clone() });
  }
}

// Giant cat paw: shadow, SLAM, rest, lift.
export class Paw extends Ent {
  constructor(o) {
    super('paw', { period: 4.2, phase: 0, r: 2.1, ...o }); this.lift = 1; this.state = 'up';
    this.cyl = new Cyl(this.pos.clone(), this.r, 1.6, { ent: this, surf: 'paw' }); this.cols.push(this.cyl); this.update({ t: 0, pl: null }, 1 / 120);
  }
  // Fraction of cycle: 0-.45 away, .45-.68 warning, .68-.71 slam, .71-.9 rest, .9-1 lift
  h(t) {
    const k = ((t / this.period + this.phase) % 1 + 1) % 1; this.k = k;
    if (k < .45) return 1; if (k < .68) return 1 - .12 * smoothstep(k, .45, .6); if (k < .71) return .88 * (1 - ((k - .68) / .03) ** 2);
    if (k < .9) return 0; return smoothstep(k, .9, 1);
  }
  update(sim, dt) {
    const h = this.h(sim.t), k = this.k, was = this.state; this.warn = k > .45 && k < .71 ? clamp((k - .45) / .2, 0, 1) : 0;
    this.state = k < .45 ? 'up' : k < .68 ? 'warn' : k < .71 ? 'slam' : k < .9 ? 'rest' : 'lift';
    this.lift = h; this.cyl.c.copy(this.pos).y += 1.6 + h * 17;
    if (was === 'slam' && this.state === 'rest') {
      sim.emit?.('slam', { pos: this.pos }); const pl = sim.pl;
      if (pl && pl.state === 'ride') {
        const d = Math.hypot(pl.p.x - this.pos.x, pl.p.z - this.pos.z), dy = pl.p.y - this.pos.y;
        if (d < this.r + .35 && dy < 3 && dy > -1) sim.bail('squash', Y, 0);
        else if (d < this.r + 3.5 && pl.grounded && dy < 2 && dy > -1) { pl.v.y = 5; sim.launch(); pl.wob = Math.min(1, pl.wob + .4); }
      }
    }
    this.cyl.on = this.state !== 'slam' && h < .8;
  }
}

// Runaway ball of yarn that chases along the course.
export class Yarn extends Ent {
  constructor(o) { super('yarn', { r: 2.6, speed: 10.4, ...o }); this.p = new V3(); this.spin = 0; this.reset(); }
  reset() { this.s = this.from || 0; this.live = false; this.wait = 0; this.vy = 0; this.done = false; this.gap = 99; }
  bind(path) { this.path = { at: (s, out) => { path.at(s, out); out.y -= .8; return out; } }; this.path.at(this.from, this.p); this.p.y += this.r; }
  begin(s) { this.s = Math.max(this.from, s); this.wait = 1.1; this.live = false; }
  update(sim, dt) {
    if (this.done || !this.path) return; const pl = sim.pl, ps = pl.prog;
    if (!this.live) {
      if (ps < this.trig || ps > this.to || pl.state === 'fall') return;
      if (this.wait <= 0) this.wait = 1.1;
      this.wait -= dt; this.path.at(this.s, this.p); this.p.y += this.r + Math.max(0, this.wait) ** 2 * 26;
      if (this.wait <= 0) { this.live = true; sim.emit('yarn', { pos: this.p }); } return;
    }
    const gap = this.gap = ps - this.s;
    const sp = gap > 26 ? this.speed + 7 : gap > 15 ? this.speed + 2.2 : gap < 8 ? this.speed - 1 : this.speed;
    this.s += sp * dt; this.spin += sp * dt / this.r; this.path.at(this.s, this.p); this.p.y += this.r;
    if (this.s > this.to) { this.done = true; this.live = false; sim.emit('yarnend', { pos: this.p }); return; }
    if (pl.state === 'ride' && this.p.distanceTo(pl.p) < this.r + .5) { sim.bail('squash', Y, 0); sim.fallNow = .75; }
  }
}
