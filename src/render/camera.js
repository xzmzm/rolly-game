// Chase camera with lag, look-around, gravity-aware up, and a few set moves.
import * as T from 'three';
import { rayCol } from '../sim/collide.js';
const V = T.Vector3, { lerp, clamp, smoothstep: sst } = T.MathUtils, UP = new V(0, 1, 0);
export class Cam {
  constructor() { this.c = new T.PerspectiveCamera(60, 1, .25, 1400); this.f = new V(0, 0, -1); this.u = new V(0, 1, 0); this.pos = new V(); this.look = new V(); this.trauma = 0; this.oy = 0; this.op = 0; this.idle = 0; this.fov = 62; this.dist = 6; this.t = 0; this.snap = true; }
  drag(dx, dy) { this.oy -= dx * .005; this.op = clamp(this.op + dy * .004, -.5, 1.0); this.idle = 0; }
  shake(x) { this.trauma = Math.min(1, this.trauma + x); }
  update(dt, S, sim, mode) {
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
