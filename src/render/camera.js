// Chase camera with lag, look-around, gravity-aware up, and a few set moves.
import * as T from 'three';
import { rayCol } from '../sim/collide.js';
import { ceilingAt } from '../sim/hall.js';
import { CM } from '../sim/tuning.js';
const PI = Math.PI, V = T.Vector3, { lerp, clamp, smoothstep: sst } = T.MathUtils, UP = new V(0, 1, 0);
const sample = new V(), ray = new V(), alternate = new V(), probe = new V(), future = new V();
// Raycast each crossed spatial cell once. The eye looks slightly above the hub.
function traceBoom(sim, eye, want, pad = .25) {
  ray.subVectors(want, eye);
  const l = ray.length();
  ray.normalize();
  let hit = l, last;
  for (let d = 0; d < hit + 2; d += 2) {
    sample.copy(eye).addScaledVector(ray, Math.min(d, l));
    const cell = sim.grid.at(sample);
    if (cell === last) continue;
    last = cell;
    for (const shape of cell) {
      const t = rayCol(shape, eye, ray, hit, pad);
      if (t > .07) hit = Math.min(hit, t);
    }
  }
  for (const moving of sim.kin) {
    const t = rayCol(moving, eye, ray, hit, pad);
    if (t > .07) hit = Math.min(hit, t);
  }
  for (const m of sim.level.marbles) {
    sample.subVectors(m.p, eye);
    const along = sample.dot(ray);
    if (along < 0 || along > hit + m.r) continue;
    const d = (m.r + pad) ** 2 - (sample.lengthSq() - along * along);
    if (d > 0 && along > Math.sqrt(d)) hit = Math.min(hit, along - Math.sqrt(d));
  }
  if (hit < l) {
    hit = Math.max(.12, hit - .24);
    want.copy(eye).addScaledVector(ray, hit);
  }
  return hit;
}
export class Cam {
  constructor() { this.c = new T.PerspectiveCamera(60, 1, .25, 1400); this.f = new V(0, 0, -1); this.u = new V(0, 1, 0); this.pos = new V(); this.look = new V(); this.trauma = 0; this.oy = 0; this.op = 0; this.idle = 0; this.fov = 62; this.dist = 6; this.t = 0; this.snap = true;
    this.track = new V(); this.drift = new V(); this.panSpeed = this.pitchSpeed = 0;
  }
  drag(dx, dy) {
    if (this.settings) {
      this.oy += dx * .0065 * this.settings.sensitivity;
      this.op = clamp(this.op + dy * .005 * this.settings.sensitivity, -.8, 1.06);
      this.idle = 0;
      return;
    }
    this.oy -= dx * .005; this.op = clamp(this.op + dy * .004, -.5, 1.0); this.idle = 0; }
  shake(x) { this.trauma = Math.min(1, this.trauma + x); }
  hall(dt, S, sim, title) {
    const c = this.c, t = this.settings = sim.tuning.values, pl = sim.pl;
    const k = (n) => this.snap ? 1 : 1 - Math.exp(-n * dt);
    const aspect = c.aspect, portrait = aspect < .96, radius = sim.radius;
    const subject = S.p.clone();
    this.lower = lerp(this.lower ?? 0, this.lowerInset || 0, k(13));
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.t += dt;
    const speed = Math.hypot(pl.v.x, pl.v.z), pace = sst(speed, 2, 18);
    const g = sst(Math.abs(S.lean), .74, 1.5);
    // Enter a low passage at the rider's height, leaving room for the
    // lower rim and for a seated recovery under the deck.
    const duck = pl.duck;
    const center = radius + t.aim / CM - (radius - sim.half) * g * 1.19 - .33 * duck;
    if (title) {
      this.panSpeed = this.pitchSpeed = 0;
      // A slow, close dolly around the parked mouse.
      const yaw = .27 + .11 * Math.sin(this.t * .18);
      subject.y += .79;
      const distance = (radius * 2 + 1.68) / (portrait ? .39 : .76) / (2 * Math.tan(PI * 21 / 180));
      this.pos.copy(subject).add(new V(Math.sin(yaw) * distance, .49 + Math.sin(this.t * .28) * .18, Math.cos(yaw) * distance));
      this.look.copy(subject);
      this.fov = 42;
    } else {
      this.idle += dt;
      if (t.autoCam && pl.thr > 0 && this.idle > 1.4 && speed > 2) {
        const diff = Math.atan2(pl.f.x, -pl.f.z) - this.oy;
        this.oy += Math.atan2(Math.sin(diff), Math.cos(diff)) * k(2.2);
      }
      // Interpolate angles on the shortest arc. Blending two camera positions
      // directly would pass through the mouse during a fast half-turn.
      const yawError = this.oy - (this.orbit ?? this.oy);
      const travel = Math.atan2(Math.sin(yawError), Math.cos(yawError)) * k(19 * t.follow);
      this.orbit = this.snap ? this.oy : (this.orbit ?? this.oy) + travel;
      this.panSpeed = this.snap ? 0 : lerp(this.panSpeed, travel / Math.max(.001, dt), k(18));
      sim.lookYaw = this.orbit;
      this.f.set(Math.sin(this.orbit), 0, -Math.cos(this.orbit));
      this.u.copy(UP);
      // Drag the target in world space, independently of orbital yaw. The
      // short cap keeps the rider framed even in a sideways high-speed skid.
      const lag = this.drift;
      if (this.snap || this.track.distanceToSquared(S.p) > 49) this.track.copy(S.p);
      this.track.lerp(S.p, k(12 * t.follow));
      lag.subVectors(this.track, S.p).setY(0).clampLength(0, .95).multiplyScalar(t.inertia);
      lag.addScaledVector(this.f, -lag.dot(this.f) * .73);
      subject.addScaledVector(lag, .23);
      const pivotY = S.p.y - radius + center;
      const rise = !pl.grounded && pl.v.y > 0;
      const followY = pl.grounded ? 13 : rise ? 7.8 : 9.6;
      this.ty = lerp(this.ty ?? pivotY, pivotY, k(followY * t.follow));
      // Reserve headroom for the launch pose, including the largest ride.
      const headroom = clamp((t.distance / CM * Math.tan(t.fov * PI / 360)) * .91 - center, .15, 1.08);
      const slack = 1 - .82 * sst(this.lower, 0, .6);
      this.ty = clamp(this.ty, pivotY - headroom * slack, pivotY + Math.min(.72, headroom) * slack);
      subject.y = this.ty;
      const push = t.zoom * pace * .31;
      const distance = Math.max(2.5, t.distance / CM + (radius - .78) * 1.72 + push) *
        (portrait ? 1.23 + this.lower * 1.3 : 1);
      this.dist = lerp(this.dist, distance, k(4.6 * t.follow));
      const pitch = clamp(Math.atan2(t.height / CM - center + push * .81 - .94 * duck, this.dist) + this.op, -.24, 1.35);
      const lastPitch = this.pitch ?? pitch;
      this.pitch = lerp(lastPitch, pitch, k(18 * t.follow));
      this.pitchSpeed = this.snap ? 0 : lerp(this.pitchSpeed,
        (this.pitch - lastPitch) / Math.max(.001, dt), k(18));
      const eye = S.p.clone().addScaledVector(UP, .65 - .42 * duck);
      const desired = subject.clone().addScaledVector(this.f, -this.dist * Math.cos(this.pitch));
      desired.addScaledVector(lag, .47);
      const roof = ceilingAt(desired.x, desired.z) - .45;
      desired.y = clamp(subject.y + this.dist * Math.sin(this.pitch), .36, roof);
      // Sweep the lens as well as its centre. Predict a pillar crossing
      // before the camera gets trapped, then ease back down behind it.
      const minView = Math.min(this.dist, (radius + .94) * 1.22 / Math.tan(t.fov * PI / 360));
      let free = this.dist;
      if (speed > 1) {
        for (const horizon of [.085, .17]) {
          future.copy(eye).addScaledVector(pl.v, horizon);
          probe.copy(desired).addScaledVector(pl.v, horizon);
          free = Math.min(free, traceBoom(sim, future, probe) + horizon * 6);
        }
      }
      let length = traceBoom(sim, eye, desired);
      const room = Math.min(this.dist, length, free);
      // A tapered sweep prevents a sudden dive back down on the far
      // edge of a column. Retraction must always win over smoothing.
      this.room = Math.min(length, lerp(this.room ?? room, room, k((room < this.room ? 14 : 5) * t.follow)));
      // A deliberately short zoom must not be mistaken for a blocked lens.
      const blocked = 1 - sst(this.room / this.dist, .81, .98);
      const reach = Math.max(.08, this.room * (1 - .16 * blocked));
      const lift = Math.sqrt(Math.max(0, minView * minView - reach * reach)) * blocked;
      this.lift = lerp(this.lift ?? 0, lift, k((lift > this.lift ? 16 : 7) * t.follow));
      const height = Math.max(this.lift, blocked * Math.sqrt(Math.max(0, minView * minView - this.room * this.room)));
      if (height > .05) {
        const arm = Math.min(length, this.room) * lerp(1, .88, sst(height, 0, minView));
        alternate.copy(eye).addScaledVector(this.f, -arm);
        alternate.y = Math.min(ceilingAt(alternate.x, alternate.z) - .48, desired.y + height);
        const lifted = traceBoom(sim, eye, alternate);
        if (lifted > length || lifted > minView * .93) { desired.copy(alternate); length = lifted; }
      }
      this.boom = Math.min(length, lerp(this.boom ?? length, length, k(10 * t.follow)));
      this.pos.copy(eye).lerp(desired, this.boom / Math.max(.001, length));
      const centered = 1 - sst(this.boom, 2.5, 4.4);
      this.look.copy(subject).lerp(eye, centered).addScaledVector(this.f, (.24 + push * .33) * (1 - centered));
      const cramped = clamp(minView / Math.max(1, this.boom), 1, 1.85);
      const fit = 360 / PI * Math.atan(Math.tan((t.fov + push * 5) * PI / 360) * cramped);
      this.fov = lerp(this.fov, fit, k((cramped > 1 ? 25 : 4) * t.follow));
    }
    c.position.copy(this.pos); c.up.copy(UP); c.lookAt(this.look);
    if (!title) {
      const kick = t.shock * this.trauma ** 2;
      c.rotateZ(-.019 * S.lean * (1 - g) + kick * Math.sin(this.t * 42) * .04);
      c.rotateX(kick * Math.sin(this.t * 35) * .04);
    }
    c.fov = this.fov;
    const shift = title ? (portrait ? 0 : -.186) : (this.inset || 0);
    this.offset = lerp(this.offset ?? 0, shift, k(12));
    const w = 1000 * aspect;
    c.setViewOffset(w, 1000, this.offset * w, title && portrait ? 97 : this.lower * 500, w, 1000);
    c.updateMatrixWorld(); this.snap = false;
  }
  update(dt, S, sim, mode) {
    if (sim.level.hall) return this.hall(dt, S, sim, mode === 'title');
    if (this.settings) { this.settings = null; this.c.clearViewOffset(); this.offset = 0; }
    const c = this.c, pl = sim.pl, k = (r) => this.snap ? 1 : 1 - Math.exp(-r * dt); this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.7); const sp = pl.speed;
    if (mode === 'title') { const a = -1.08 + Math.sin(this.t * .16) * .42, t = S.p.clone().addScaledVector(UP, .75); const side = new V(Math.cos(a), 0, Math.sin(a)); this.pos.lerp(t.clone().addScaledVector(side, 5.1).addScaledVector(UP, .75 + Math.sin(this.t * .2) * .35), k(2)); const r = new V().crossVectors(side, UP); this.look.lerp(t.addScaledVector(r, this.shift ?? 1.5).addScaledVector(UP, -.05), k(3)); c.position.copy(this.pos); c.up.copy(UP); c.lookAt(this.look); this.fov = lerp(this.fov, 44, k(3)); }
    else {
      this.idle += dt; if (this.idle > 1 && sp > 2) { this.oy *= 1 - k(2.4); this.op *= 1 - k(2.4); }
      const fall = pl.state === 'fall', dead = pl.state === 'bail'; const fg = S.f.clone(); // look a little into the velocity so drifts and jumps read
      if (sp > 5 && !dead) { const vd = pl.v.clone().addScaledVector(S.u, -pl.v.dot(S.u)); if (vd.lengthSq() > 9 && vd.dot(S.f) > 0) fg.lerp(vd.normalize(), .3).normalize(); }
      const up = pl.stickN || pl.sticky ? S.u : UP; this.u.lerp(up, k(pl.sticky ? 7 : 3.4)).normalize(); if (!fall) this.f.lerp(fg, k(dead ? 1 : 3.4 + sp * .16)); this.f.addScaledVector(this.u, -this.f.dot(this.u)).normalize();
      const fd = this.f.clone().applyAxisAngle(this.u, this.oy), dw = lerp(5.4, 6.9, sst(sp, 4, 24)) + (pl.grounded ? 0 : .4); this.dist = lerp(this.dist, dw, k(3)); let hgt = 2.55 + this.op * 5;
      if (sim.finished) { this.oy += dt * .55; this.idle = 0; hgt = 1.7; }
      // follow height softly so jumps feel tall
      const tgt = S.p.clone(); this.ty ??= S.p.y; if (up === UP) { this.ty = lerp(this.ty, S.p.y, k(pl.grounded ? 9 : 5.5)); if (Math.abs(this.ty - S.p.y) > 3) this.ty = S.p.y + 3 * Math.sign(this.ty - S.p.y); tgt.y = this.ty; } else this.ty = S.p.y;
      const want = tgt.clone().addScaledVector(fd, -this.dist).addScaledVector(this.u, hgt); const eye = S.p.clone().addScaledVector(this.u, 1.1); // keep walls out of the lens
      const d = want.clone().sub(eye), L = d.length(); d.divideScalar(L); let hit = L; for (const list of [sim.grid.at(want), sim.grid.at(eye), sim.kin]) for (const q of list) if (q.surf !== 'rope' && q.surf !== 'post' && q.surf !== 'hazard' && q.surf !== 'crate' && q.surf !== 'paw') hit = Math.min(hit, rayCol(q, eye, d, hit)); if (hit < L) want.copy(eye).addScaledVector(d, Math.max(1.6, hit - .35));
      if (!fall) this.pos.lerp(want, k(13)); this.look.lerp(tgt.addScaledVector(this.u, 1.25).addScaledVector(fd, sim.finished ? 0 : 1.8), k(fall ? 7 : 18));
      c.position.copy(this.pos); c.up.copy(this.u); c.lookAt(this.look); this.fov = lerp(this.fov, (sim.finished ? 50 : 60) + 20 * sst(sp, 9, 27) + (pl.boostT > 0 ? 5 : 0), k(4));
      const roll = -S.lean * .1 * sst(sp, 3, 14); c.rotateZ(roll);
    }
    const s = this.trauma ** 2, n = (a) => Math.sin(this.t * a) * .5 + Math.sin(this.t * a * 1.7 + 1) * .5; c.rotateX(n(41) * s * .055); c.rotateY(n(37) * s * .055); c.rotateZ(n(33) * s * .06); if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); this.snap = false;
  }
}
