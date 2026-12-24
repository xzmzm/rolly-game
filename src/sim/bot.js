// A patient mouse. Follows the racing line; used to prove levels are finishable,
// to set par times, and to drive the title screen.
import { Vector3 as V3, MathUtils } from 'three';
const v = new V3(), r = new V3();
export class Bot {
  constructor(sim, o = {}) { this.sim = sim; this.o = o; this.reset(); }
  reset() { this.i = 1; this.hold = 0; this.cp = 0; this.falls = 0; this.hop = false; this.stuck = 0; }
  step() {
    const s = this.sim, P = s.level.path, pl = s.pl, inp = { steer: 0, throttle: 1, jump: false, drift: false };
    if (s.falls !== this.falls || (s.cp !== this.cp && pl.state === 'fall')) { this.falls = s.falls; this.need = true; }
    if (this.need && pl.state === 'ride') { this.need = false; let b = 1e9; const c = s.level.cps[s.cp]; const at = c.s; let acc = 0; this.i = 1; for (let k = 1; k < P.length; k++) { acc += P[k].p.distanceTo(P[k - 1].p); if (acc > at + 1) { this.i = k; break; } } }
    this.cp = s.cp;
    if (pl.state !== 'ride') { inp.jump = pl.state === 'bail' && pl.bail.t > .5; return inp; }
    let w = P[this.i]; const pos = (q) => q.ent ? v.copy(q.p).add(r.copy(q.ent.cur).sub(q.ent.a)) : v.copy(q.p);
    let stop = false;
    for (let k = 0; k < 6 && w; k++) {
      pos(w).sub(pl.p); const d = v.length(), nx = P[this.i + 1], along = nx ? r.subVectors(nx.p, w.p).normalize().dot(v) : 9;
      if (d < (w.rib ? 2.6 : w.ride && pl.grounded ? 2.7 : 1.1) || (along < .15 && d < 5)) {
        if (w.wait && (w.wait.at(s.t + .85) > .06)) { stop = true; break; }
        if (w.ride && w.ride.at(s.t + .25) < .93) { stop = true; break; }
        if (w.jump && (pl.grounded || pl.coyote > 0)) { this.hold = w.jump; this.flip = w.flip; }
        this.i++; w = P[this.i];
      } else break;
    }
    if (!w) return inp;
    pos(w); v.sub(pl.p); v.addScaledVector(pl.u, -v.dot(pl.u)); const d = v.length();
    r.crossVectors(pl.f, pl.u); const ang = Math.atan2(v.dot(r), v.dot(pl.f)); inp.steer = MathUtils.clamp(ang * 2.6, -1, 1);
    const vf = pl.v.dot(pl.f) - pl.vsPrev.dot(pl.f); let want = 14;
    if (Math.abs(ang) > .5 && !w.rib) want = Math.abs(ang) > 1.2 ? 2.5 : 6;
    if (!w.rib && d < 7) { const nx = P[this.i + 1]; if (nx && !w.jump) { const a = r.subVectors(nx.p, w.p).normalize().dot(v.clone().normalize()); if (a < .6) want = Math.min(want, 5 + d * .8); } }
    if (w.ride && pl.grounded && pl.gn.y > .9 && v.copy(w.ride.cur).sub(pl.p).setY(0).length() < 2.6 && Math.abs(pl.p.y - .8 - w.ride.cur.y) < .3) { inp.steer = 0; want = 0; } else if (w.ride) want = d < .8 ? 0 : 3; else if (w.ent) want = 8;
    if ((w.ham || w.paw || w.wait) && d < 7) want = Math.min(want, 2.2 + d);
    if (w.ham && d < 1.8) { const e = w.ham; let hit = false; for (let t = .2; t < .8; t += .04) if (Math.abs(e.ang(s.t + t)) < .3) hit = true; if (hit) want = 0; }
    if (w.paw && d < 1.5) { const k = ((s.t / w.paw.period + w.paw.phase) % 1 + 1) % 1; if (k > .4 && k < .76) want = 0; }
    if (stop) want = 0; else if (!pl.grounded && w.ride) want = 14;
    if (want < 13.5) inp.throttle = vf > want + .4 ? -1 : vf < want - .2 ? 1 : 0; if (want === 0 && Math.abs(vf) < .5) inp.throttle = 0;
    // hop spinner bars
    for (const e of s.ents) if (e.type === 'spinner' && e.axis === 'y' && pl.grounded && e.pos.distanceTo(pl.p) < e.len + 1.5) for (const b of e.cols) if (b.h && b !== e.post) { b.closest(pl.p, r); const dd = r.distanceTo(pl.p); if (dd < (this.o.look || 2.4) && (!this.nohop || s.t > this.nohop)) { this.hold = .3; this.nohop = s.t + .5; } }
    if (this.hold > 0) { inp.jump = true; this.hold -= 1 / 120; if (this.hold <= 0 && this.flip) { this.hop = .16; this.flip = 0; } }
    else if (this.hop > 0) { this.hop -= 1 / 120; inp.jump = this.hop < .06; }
    // wedged against something: hop
    if (pl.speed < 1 && want > 3) { if ((this.stuck += 1 / 120) > .6) { this.stuck = 0; this.hold = .28; } } else this.stuck = 0;
    if (Math.abs(ang) > .5 && vf > 10 && w.rib && this.o.drift) inp.drift = true;
    return inp;
  }
}
