// Places wheel + mouse in the world from the simulation state, including the slapstick.
import * as T from 'three';
import { bankFollow } from './stance.js';
import { Tread } from '../sim/tread.js';
import { Mouse } from './mouse.js';
import { Rides } from './rides.js';
const V = T.Vector3, Q = T.Quaternion, R = .8, { lerp, clamp, smoothstep: sst } = T.MathUtils, X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), m = new T.Matrix4();
export class Rider {
  constructor(scene) { this.tread = new Tread(); this.o = new T.Group(); this.w = new Rides(); this.mouse = new Mouse(scene); this.wg = new T.Group(); this.wg.add(this.w.o); this.o.add(this.wg, this.mouse.root); scene.add(this.o); this.yaw = 0; this.r = new V(); this.vel = new V(); this.sq = 0; this.pan = 0; }
  practice(dt, S, sim, showcase) {
    const p = sim.pl, M = this.mouse, t = sim.tuning.values, o = this.o;
    const radius = sim.radius, edge = sim.half, a = S.lean;
    const right = this.r.crossVectors(S.f, S.u).normalize();
    o.position.copy(S.p).addScaledVector(S.u, -radius);
    o.quaternion.setFromRotationMatrix(m.makeBasis(right, S.u, S.f.clone().negate()));
    const { flat, x, height: h } = this.tread.bank(sim.ride, a);
    const soft = [ .26, .34, .92, .22, .48 ][sim.tuning.ride];
    const sq = clamp((S.squash * t.squash - p.charge * .078 * t.crouch) * soft, -.22, .22);
    o.scale.set(1 - sq * .32, 1 + sq, 1 - sq * .32);
    const { id } = sim.ride;
    const sway = radius * this.tread.sin;
    this.wg.position.set(x, h, 0);
    this.wg.rotation.set(0, 0, -a);
    this.w.o.rotation.set(-S.spin, p.reversed ? Math.PI : 0, 0);
    const phase = p.tip?.progress || 0;
    // The hub drops first, the rider lands a beat later. On recovery
    // spring clear of the face before the rim swings back underneath.
    const arc = (a, b) => Math.sin(Math.PI * clamp((phase - a) / (b - a), 0, 1));
    const hop = p.tip ? (arc(.09, .315) * .64 + arc(.738, .984) * .79) * (1 - .92 * p.duck) : 0;
    const side = p.reversed ? -a : a;
    const hollow = (side > 0 && id === 'cap') || (side < 0 && id === 'lid');
    const inside = hollow ? flat ** 4 * edge : 0;
    // Feet stand between the raised crimps or on either side of the glaze.
    const inset = id === 'cap' ? .049 : id === 'donut' ? .058 : 0;
    const reach = 1 - flat;
    M.root.position.set(this.wg.position.x + sway * reach * .93,
      h + lerp((radius - inset) * Math.cos(a), h, flat) + hop - inside, 0);
    const turn = p.turnSide * Math.PI * sst(p.turnStep, 0, 1);
    M.root.rotation.set(0, p.tip ? p.tip.side * .22 * flat : turn, -a * bankFollow(a) * reach, 'ZXY');
    M.flip.position.set(0, .55, 0); M.flip.rotation.set(0, 0, 0);
    M.body.position.set(0, -.55, 0);
    const mode = !p.grounded && p.airT > .05 ? 'air' : 'ride';
    M.update(dt, {
      mode, v: S.vf * (1 - flat), vy: p.grounded ? 0 : p.v.y, face: 1, steer: p.steer,
      wob: p.wob, tuning: t, radius, half: edge, lean: a, flat, phase: p.stepPhase,
      air: mode === 'air', single: p.single, charge: p.charge, tuck: Math.max(p.tuck, p.duck), duck: p.duck, tip: p.tip,
      turnStep: p.turnStep, turnSide: p.turnSide,
      pivot: p.pivot, impact: p.impact, push: p.push, brake: p.brake, brace: p.brace, showcase,
    });
    this.vel.lerp(p.v, 1 - Math.exp(-10 * dt));
    o.updateMatrixWorld(true); M.trail(dt, this.vel);
    M.fz.value.set(-p.steer * .2, -.2, Math.min(.58, p.speed * .03));
  }
  // S is an interpolated snapshot of the player
  update(dt, S, sim, showcase = false) {
    if (sim.level.hall) return this.practice(dt, S, sim, showcase);
    const { p, u, f } = S, pl = sim.pl, r = this.r.crossVectors(f, u).normalize(), o = this.o, M = this.mouse, bail = pl.state === 'bail' ? pl.bail : null, fin = sim.finished && pl.speed < 6;
    m.makeBasis(r, u, new V().copy(f).negate()); o.quaternion.setFromRotationMatrix(m); const lean = S.lean, sq = S.squash, pancake = bail?.kind === 'squash' ? sst(bail.t, 0, .06) * (1 - sst(bail.t, .7, .95)) : 0; this.pan = pancake;
    o.position.copy(p).addScaledVector(u, -R); o.scale.set(1 - sq * .5 + pancake * .45, (1 + sq) * (1 - pancake * .86), 1 - sq * .5 + pancake * .45);
    const tr = pl.trick, tk = tr ? clamp(S.trick, 0, 1) : 0, te = tk * tk * (3 - 2 * tk); let spinY = 0, roll = 0, flip = 0, hop = 0;
    if (tr) { if (tr.name === 'flip') { flip = -te * 6.2832; hop = Math.sin(tk * Math.PI) * .55; } else if (tr.name === 'kick') { roll = te * 6.2832; hop = Math.sin(tk * Math.PI) * 1.15; } else spinY = (tr.name === 'spinR' ? -1 : 1) * te * 6.2832; }
    const flat = clamp(Math.abs(lean) / 1.5, 0, 1), dz = pl.drift ? -pl.driftDir * .3 : 0; this.dy = lerp(this.dy || 0, dz, 1 - Math.exp(-9 * dt));
    this.wg.position.set(Math.sin(lean) * R * (1 - flat * .1), lerp(Math.cos(lean) * R, .34, flat ** 6), 0); this.wg.quaternion.setFromAxisAngle(Y, spinY + this.dy).multiply(new Q().setFromAxisAngle(Z, -lean - roll)); this.w.o.rotation.set(-S.spin, 0, 0);
    // mouse root: top of the wheel, or on the floor looking for its dignity
    const top = new V(0, R + hop, 0).applyAxisAngle(Z, -lean * .92).add(this.wg.position), q = new Q().setFromAxisAngle(Y, spinY + this.dy); this.fa = lerp(this.fa ?? 0, pl.face < 0 ? Math.PI : 0, 1 - Math.exp(-15 * dt)); if (fin) this.fa = lerp(this.fa, Math.PI, .2);
    let mode = 'ride'; if (sim.finished) mode = fin ? 'joy' : 'ride'; else if (pl.state === 'fall') mode = 'fall'; else if (bail) mode = 'bail'; else if (!pl.grounded && pl.airT > .07) mode = 'air';
    if (bail && !pancake && bail.kind !== 'squash') { const t = bail.t, a = sst(t, 0, .34), back = sst(t, .68, .93), k = a * (1 - back), sd = bail.side; top.lerp(new V(sd * 1.5, .12, -.35), k); top.y += Math.sin(clamp(t / .34, 0, 1) * Math.PI) * .75 + Math.sin(clamp((t - .68) / .25, 0, 1) * Math.PI) * .9; q.multiply(new Q().setFromAxisAngle(Y, -sd * k * .7)).multiply(new Q().setFromAxisAngle(X, -(1 - a) * a * 9)); if (back > .1) mode = 'air'; }
    M.root.position.copy(top); M.root.quaternion.copy(q).multiply(new Q().setFromAxisAngle(Z, -lean * (bail ? 0 : .55))).multiply(new Q().setFromAxisAngle(Y, this.fa)); M.flip.position.set(0, .55, 0); M.flip.rotation.x = flip; M.body.position.set(0, -.55, 0);
    const vy = pl.v.dot(u); M.update(dt, { mode, v: pl.grounded ? S.vf : S.vf * .6, vy: pl.grounded ? 0 : vy, face: pl.face, wob: pl.wob, trick: tr, boost: pl.boostT > 0, steer: pl.steer }); this.vel.lerp(pl.v, 1 - Math.exp(-10 * dt)); o.updateMatrixWorld(true); M.trail(dt, this.vel);
    M.fz.value.set(0, -.25, .0);
  }
}
