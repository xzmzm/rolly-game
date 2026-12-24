// Mouse and vehicle in the cellar: how it runs, hugs, wobbles, flops and sulks.
import * as T from 'three';
import { Mouse, blank } from './mouse.js';
import { vehicles } from './vehicles.js';
import { RIDER } from './lamplight.js';
import { THINGS } from '../sim/tuning.js';
const V = T.Vector3, Q = T.Quaternion, { lerp, clamp, smoothstep: sst } = T.MathUtils, { sin, cos, abs, max, min, PI, exp, sqrt } = Math, X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), m4 = new T.Matrix4();
const mixP = (a, b, k) => { for (const q in b) a[q] = lerp(a[q], b[q], k); return a; };

class CellarMouse extends Mouse {
  constructor(scene, white) {
    super(scene, 11); this.tongue = new T.Mesh(new T.SphereGeometry(1, 14, 10), new T.MeshStandardMaterial({ color: '#ff7d86', roughness: .35 })); this.tongue.position.set(0, .845, -.42).sub(this.b.head.getWorldPosition(new V())); this.tongue.visible = false; this.b.head.add(this.tongue); if (white) { this.wide = .55; this.scarfM.color.set('#d0212f'); } else this.lidM.color.set('#a98052'), this.tl.m.material.color.set('#a8544c'), this.scM.color.set('#d8b0a8'), this.scarfM.color.set('#a5141f');
    this.wa = 0; this.turnA = 0; this.strain = 0; this.lid0 = this.lidM.color.clone(); this.lid1 = new T.Color('#c44c3a');
  }
  // st: v surface speed under the feet, lean, tip phase, charge, air, vy, tune getter ...
  ride(dt, st, g) {
    this.t += dt; const t = this.t, w = g('wiggle'), bw = [.42, .6, 1][w] * g('bodyMoves'), fw = [.62, 1, 1.18][w] * g('stepSpeed'), R = this.R = st.R, sp = abs(st.v), P = blank(), r1 = min(1, R / .62); let snap = 14, lid = 0, low = 0;
    const str = .24 * g('stride') * lerp(.86, 1.1, r1), lift = .15 * g('lift'), run = sst(sp, .25, 1.3), fast = sst(sp, 3, 8), dirn = st.v < 0 ? -1 : 1; this.ph += dt * min(4.6, .95 + sp / (str * 6.4)) * fw * 6.2832 * dirn * (sp > .12 ? 1 : 0);
    const a = this.ph, c = cos(a), s = sin(a), tw = this.t * lerp(.55, 1, bw);
    if ((this.lookT -= dt) < 0) { this.lookT = 1.2 + Math.random() * 2.4; this.ly = (Math.random() - .5) * 1.7; }
    // standing: breathe, look about, save itself with an arm or a foot
    const sway = sin(tw * 2.1), wob = min(1, abs(st.leanV) * .9 + abs(st.lean) * 2.2), up = (k) => max(0, sin(tw * .9 + k)) ** 3; Object.assign(P, { hy: -.015 + sin(tw * 2.6) * .008 * bw, np: -.02, ny: this.ly * .8 * min(1, bw * 1.4), nr: sway * .05 * bw, tw: sway * .06 * bw, lx: -.46, rx: .46, ly: .50 + sin(tw * 2.7) * .07 * bw, ry: .50 + sin(tw * 2.7 + 1.9) * .07 * bw, lz: -.08 + cos(tw * 2.1) * .05 * bw, rz: -.08 - cos(tw * 2.1) * .05 * bw, flz: .04, frz: -.02, fly: up(0) * .10 * bw, fry: up(PI) * .10 * bw, tail: .5 + sway * .15, ear: 0 });
    // running upright, arms out like on a tightrope
    const arm = g('arms'), j = { hy: -.035 + abs(s) * .032 * bw, hz: .01, hp: lerp(-.10, -.34, fast), cp: lerp(-.16, -.50, fast), np: lerp(-.03, -.12, fast), tw: c * .15 * bw, nr: s * .06 * bw, ny: st.look * .5, lx: lerp(-.44, -.50, .5 * arm), rx: lerp(.44, .50, .5 * arm), ly: .46 + c * .075 * bw + .06 * arm, ry: .46 - c * .075 * bw + .06 * arm, lz: -.12 - c * .13 * bw, rz: -.12 + c * .13 * bw, flz: c * str - .01, fly: max(0, -s) * lift, frz: -c * str - .01, fry: max(0, s) * lift, fp: 0, tail: .75, ear: .15 + fast * .3 }; mixP(P, j, run); snap = lerp(14, 34, run);
    if (st.v < -.6) { P.hp += .22; P.cp += .30; P.np += .1; low = max(low, .25); } // rolling backwards: lean against it
    // arms and hips against the lean
    const L = clamp(st.lean / .72, -1, 1), k = abs(L) * arm, z = t * 19; P.ro = -st.lean * .30; P.nr -= st.lean * .55; P.ly += (L > 0 ? .30 : -.10) * k + sin(z) * .12 * wob * bw * arm; P.ry += (L < 0 ? .30 : -.10) * k - sin(z) * .12 * wob * bw * arm; P.lx -= .04 * k; P.rx += .04 * k; if (abs(L) > .5) { const q = (abs(L) - .5) * 2; L > 0 ? (P.flx -= .13 * q, P.fly += .12 * q) : (P.frx += .13 * q, P.fry += .12 * q); }
    // down on the rim with a hand gripping either side, ready to spring; the longer it holds on, the redder it gets
    const sf = (q) => sqrt(max(0, R * R - q * q)) - R, thin = st.HW < .32, gz = -min(.27, R * .55), gx = thin ? max(.17, st.HW + .02) : .26, gy = (thin ? -.03 : .06) + sf(gz), hug = { hy: -.14, hz: .20, hp: -1.35, cp: -1.98, np: .02, tw: 0, nr: -st.lean * .4, lx: -gx, rx: gx, lz: gz, rz: gz, ly: gy, ry: gy, flz: min(.20, R * .4), frz: min(.20, R * .4), fly: 0, fry: 0, tail: 1.15, ear: -.35 };
    const ch = st.charge > 0 ? sst(st.charge, 0, .35) : 0; if (ch) { hug.hy -= .035 * st.charge; hug.flz += c * .07 * run; hug.frz -= c * .07 * run; mixP(P, hug, ch); snap = lerp(snap, 24, ch); }
    const E = this.strain += (st.charge - this.strain) * (1 - exp(-(st.charge > this.strain ? 6 : 5) * dt)), hot = sst(E, .45, .95); this.flush.value = hot * (.86 + .14 * sin(t * 15)); this.lidM.color.lerpColors(this.lid0, this.lid1, this.flush.value); this.curl = sst(E, .25, .8); if (st.charge && hot) { P.nr += sin(t * 47) * .035 * hot; P.hy += sin(t * 61) * .006 * hot; lid = max(lid, .80 * hot); low = max(low, .80 * hot); }
    if (st.air) { const f = sst(-st.vy, 2, 8), h = { ...hug, hy: -.05, hp: lerp(-1.15, -.45, f), cp: lerp(-1.6, -.55, f), np: lerp(0, -.10, f), ear: -.2 - f * .8, tail: 1.2, ly: hug.ly + f * .30, ry: hug.ry + f * .30, lx: -gx - f * .2, rx: gx + f * .2, lz: gz + f * .1, rz: gz + f * .1, fly: .05 * f, fry: .05 * f }; P.ro = 0; mixP(P, h, sst(st.airT, .04, .16)); snap = 20; }
    if (st.tip) {
      const B = st.tip, f = t * 26; if (B.ph === 'fall') { const q = sst(B.t, 0, .12); mixP(P, { hy: .02, hp: -.1, cp: .05, np: .12, ro: 0, nr: 0, lx: -.42, rx: .42, ly: .92 + sin(f) * .20, ry: .92 - sin(f) * .20, lz: -.08 + cos(f) * .22, rz: -.08 - cos(f) * .22, flz: sin(f * .8) * .18, frz: -sin(f * .8) * .18, fly: .10, fry: .10, tail: 1, ear: -.8 }, q); snap = 30; lid = 0; low = 0; }
      else if (B.ph === 'sit') { const i = sst(B.t, 0, .18), br = sin(t * 2.4) * .012; this.R = 60; Object.assign(P, { hy: -.235 + br * .5, hz: .06, hp: .10, cp: -.10 + br, np: -.14 + br, ny: .30 * B.side + sin(t * 1.1) * .08, nr: .20 * B.side, tw: 0, ro: 0, lx: -.25, rx: .25, ly: .13, ry: .13, lz: -.20, rz: -.20, flx: -.16, frx: .16, flz: -min(.31, st.R - .30), frz: -min(.31, st.R - .30), fly: .02, fry: .02, fp: .75, tail: 0, ear: .55 }); snap = lerp(30, 14, i); lid = 0; this.sulk = 1; }
      else { this.R = lerp(60, R, sst(B.k, .4, .9)); Object.assign(P, { hy: .06, hp: -.15, cp: -.12, np: .06, lx: -.40, rx: .40, ly: .84, ry: .84, lz: -.18, rz: -.18, flz: .05, frz: -.05, fly: .10, fry: .10, tail: 1, ear: -.5 }); snap = 22; }
    }
    if (st.mod) { snap = st.mod(P, snap, t) || snap; if (P.squint) { lid = max(lid, P.squint); low = max(low, P.squint * 1.3); } }
    this.sulk = max(0, (this.sulk || 0) - (st.tip?.ph === 'sit' ? 0 : dt * 1.6)); const sk = min(1, this.sulk); this.apply(P, snap, 0, sk * .33, max(low, sk * .16), { v: st.v * .4, vy: st.air ? st.vy : 0, steer: st.look * .6, mode: st.tip?.ph === 'fall' ? 'fall' : '' }, dt);
    const fl = g('ears'); this.b.earL.rotation.x *= fl; this.b.earR.rotation.x *= fl; this.b.earL.rotation.z *= fl; this.b.earR.rotation.z *= fl; if (st.tip?.ph === 'sit') { this.b.earL.rotation.z = -.38; this.b.earR.rotation.z = .38; }
  }
}

export class CellarRider { // o: { white } the mouse as everyone knows it, not in lamplight
  constructor(scene, o = {}) {
    this.o = new T.Group(); this.wg = new T.Group(); this.ax = new T.Group(); this.wg.add(this.ax); this.v = vehicles(); for (const v of this.v) this.ax.add(v); this.mouse = new CellarMouse(scene, o.white); this.face = 0; this.faceTo = 0; this.o.add(this.wg, this.mouse.root); scene.add(this.o);
    this.vel = new V(); this.yaw = 0; this.turned = 0; this.i = -1; this.top = new V(); this.c = new V(); const M = this.mouse; M.flip.position.set(0, 0, 0);
    this.o.traverse((x) => { if (x.isMesh && x.castShadow) x.layers.enable(RIDER); }); for (const s of [...M.sc, M.tl]) s.m.layers.enable(RIDER); this.extra = [...M.shells];
  }
  pick(i) { this.v.forEach((v, k) => v.visible = k === i); this.i = i; }
  update(dt, S, sim, g) {
    if (this.i !== sim.i) { this.pick(sim.i); this.pop = 1; } const { p, u, f } = S, P = sim.pl, o = this.o, M = this.mouse, spec = THINGS[sim.i], R = spec.R, HW = spec.HW, r = new V().crossVectors(f, u).normalize(); m4.makeBasis(r, u, new V().copy(f).negate()); o.quaternion.setFromRotationMatrix(m4);
    const B = P.tip, lean = S.lean, al = abs(lean), soft = g('squashAll') * g('squash'), sq = S.squash * soft, ms = S.squash * .55 * g('squashAll'), flat = sst(al, .5, 1.45); this.pop = max(0, (this.pop || 0) - dt * 4);
    o.position.copy(p).addScaledVector(u, -R); const hub = new V(sin(lean) * R, cos(lean) * R + abs(sin(lean)) * HW, 0); if (al < .75) hub.y -= abs(sin(lean)) * HW * .35;
    const wy = max(.4, 1 + sq * (1 - flat)), wx = 1 - sq * .45 * (1 - flat); this.wg.position.set(hub.x, hub.y * wy, 0); this.wg.quaternion.setFromAxisAngle(Z, -lean); this.wg.scale.set(wx * (1 + sq * flat), wy, wx).multiplyScalar(1 - this.pop * .35); this.ax.rotation.set(0, S.side < 0 ? PI : 0, 0); this.v[sim.i].rotation.x = -S.spin;
    // where the feet are: on top of the tread, or on whichever side ends up on top
    const tread = new V(sin(lean) * R, cos(lean) * R * (1 + sq * (1 - flat)), 0).add(this.wg.position), closed = -Math.sign(lean || 1) * S.side > 0, lid = !closed && spec.recess ? HW * 2 * .82 : 0, face = new V(-Math.sign(lean || 1) * cos(lean) * HW, abs(sin(lean)) * HW, 0).add(this.wg.position); face.y -= lid * flat;
    let on = 0, hop = 0; if (B) { if (B.ph === 'fall') { on = sst(al, .85, 1.5); hop = sin(on * PI) * .22; } else if (B.ph === 'sit') on = 1; else { on = 1 - sst(B.k, .15, .8); hop = sin(sst(B.k, 0, 1) * PI) * .42; } } if (S.on === undefined) S.on = on;
    const top = tread.lerp(face, on); top.y += hop; M.root.position.copy(top);
    // turning round to run the other way
    if (P.turned !== this.turned) { this.yaw -= P.turned - this.turned; this.turned = P.turned; } this.yaw *= exp(-11 * dt); if (abs(this.yaw) > 7) this.yaw = 0; const spinhop = min(1, abs(this.yaw) / PI) ; M.root.position.y += sin(spinhop * PI) * .10;
    M.root.quaternion.setFromAxisAngle(Z, -lean * lerp(.80, 0, on)).multiply(new Q().setFromAxisAngle(Y, this.yaw + (this.face += (this.faceTo - this.face) * (1 - exp(-14 * dt))))); M.root.scale.set(1 - ms * .5, 1 + ms, 1 - ms * .5);
    const vy = P.v.dot(u), air = !P.grounded && P.airT > .05 && !B; this.look = lerp(this.look || 0, clamp((P.delta || 0) * .8 + P.om * .22, -1, 1), 1 - exp(-7 * dt));
    M.ride(dt, { v: P.grounded ? S.vf : S.vf * .35, R, HW, lean: lerp(lean, 0, on), leanV: P.leanV, tip: B, charge: P.charge, air, airT: P.airT, vy, look: this.look, mod: this.mod }, g);
    this.vel.lerp(P.v, 1 - exp(-10 * dt)); o.updateMatrixWorld(true); M.trail(dt, this.vel); M.fz.value.set(clamp(-this.vel.x * .02, -.3, .3), -.28, clamp(-this.vel.z * .02, -.3, .3)); this.c.copy(o.position).addScaledVector(u, R + .45);
  }
  get reach() { return THINGS[max(0, this.i)].R + 1.25; }
}
