// A free camera on a string: the mouse turns it, the wheel drags it along.
import * as T from 'three';
import { rayCol } from '../sim/collide.js';
const V = T.Vector3, { lerp, clamp } = T.MathUtils, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class CellarCam {
  constructor() { this.c = new T.PerspectiveCamera(60, 1, .12, 160); this.yaw = 0; this.pitch = .2; this.at = new V(); this.zoom = 1; this.dist = 4; this.idle = 9; this.trauma = 0; this.t = 0; this.snap = true; this.vy = 0; this.vp = 0; this.far = 0; }
  reset(yaw) { this.yaw = yaw; this.pitch = .2; this.snap = true; this.zoom = 1; }
  turn(dx, dy, sens) { this.vy -= dx * .0024 * sens; this.vp += dy * .0021 * sens; this.idle = 0; }
  scroll(d) { this.zoom = clamp(this.zoom * Math.exp(d * .0011), .35, 2.6); }
  update(dt, S, sim, T_) {
    const c = this.c, P = sim.pl, g = (k) => T_.get(k), k = (r) => this.snap ? 1 : 1 - Math.exp(-r * dt), fol = g('camSmooth'); this.t += dt; this.idle += dt; this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const e = 1 - Math.exp(-38 * dt); this.yaw += this.vy * e; this.pitch = clamp(this.pitch + this.vp * e, -.42, 1.35); this.vy *= 1 - e; this.vp *= 1 - e;
    // left alone, it slowly swings round behind the way you roll
    const sp = Math.hypot(P.v.x, P.v.z); if (this.idle > .5 && sp > 1.2 && P.state === 'ride') { const d = wrap(Math.atan2(-P.v.x, -P.v.z) - this.yaw); if (Math.abs(d) < 2.5) this.yaw += d * (1 - Math.exp(-g('camTurn') * clamp(sp / 5, 0, 1) * 1.9 * dt)); this.pitch += (.2 - this.pitch) * (1 - Math.exp(-.35 * dt)) * (this.idle > 2.5 ? 1 : 0); }
    this.at.x = lerp(this.at.x, S.p.x, k(15 * fol)); this.at.z = lerp(this.at.z, S.p.z, k(15 * fol)); this.at.y = lerp(this.at.y, S.p.y, k((P.grounded ? 9 : 6) * fol)); if (Math.abs(this.at.y - S.p.y) > 1.6) this.at.y = S.p.y + 1.6 * Math.sign(this.at.y - S.p.y);
    this.far = lerp(this.far, clamp(sp / 9, 0, 1.6) * g('camSpeed'), k(2.2)); const want = g('camDist') / 100 * this.zoom + (P.R - .45) * 1.25 + this.far * .95 - (this.duck || 0), cp = Math.cos(this.pitch), dir = new V(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp), aim = this.at.clone(); aim.y += g('camHeight') / 100 + (this.duck || 0) * .10;
    // keep walls and big things out of the lens
    let hit = want; const from = S.p.clone().setY(aim.y), eye = new V(), seen = new Set(); for (const f of [0, .34, .67, 1]) { eye.copy(aim).addScaledVector(dir, want * f); for (const q of sim.grid.at(eye)) { if (seen.has(q)) continue; seen.add(q); if (q.surf !== 'post') hit = Math.min(hit, rayCol(q, from, dir, hit)); } }
    if (hit < want) hit = Math.max(.9, hit - .3); this.dist = this.snap ? hit : hit < this.dist ? lerp(this.dist, hit, k(22)) : lerp(this.dist, hit, k(3.2));
    c.position.copy(aim).addScaledVector(dir, this.dist); if (c.position.y < .22) c.position.y = .22; c.up.set(0, 1, 0); c.lookAt(aim);
    const s = this.trauma ** 2 * g('camShake'), n = (a) => Math.sin(this.t * a) * .5 + Math.sin(this.t * a * 1.7 + 1) * .5; c.rotateX(n(41) * s * .035); c.rotateY(n(37) * s * .03); c.rotateZ(n(33) * s * .035); this.fast = lerp(this.fast || 0, this.rush ? clamp((sp - 6) / 9, 0, 1) * this.rush : 0, k(3)); const fov = g('camFov') + this.far * 3 + this.fast; if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); this.snap = false;
  }
}
