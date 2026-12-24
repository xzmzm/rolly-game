// The cellar: a free-riding mode next to the courses. Owns its own scene, rules and debug menu.
import * as T from 'three';
import { mode } from './render/core.js'; import { HallView } from './render/hallview.js'; import { CellarRider } from './render/cellarrider.js'; import { CellarCam } from './render/cellarcam.js'; import { CellarPost } from './render/cellarpost.js'; import { RiderShadow } from './render/lamplight.js'; import { FX } from './render/fx.js';
import { makeHall } from './sim/hall.js'; import { Ride, NOKEYS } from './sim/ride.js'; import { Tune, THINGS } from './sim/tuning.js'; import { DebugMenu } from './debug.js'; import { save, persist } from './save.js'; import { look } from './look.js'; import { tips } from './keys.js';
const V = T.Vector3, DT = 1 / 120, { lerp, clamp } = T.MathUtils, { random, abs, sin, cos, min, max, PI } = Math;
const CRUMBS = { grit: ['#5a4a3a', '#3f342a', '#7a6650'], crumb: ['#c98a3e', '#e8a0ac', '#d9a860', '#b9702c'], cookie: ['#c98f45', '#a9702c', '#e0b268'], cheese: ['#e8a83a', '#f2c862', '#c07a1e'] };
const HINTS = [['move', ['W A S D'], 'run where the camera looks', ['Left stick']], ['feet', ['Q E'], 'left foot, right foot, both run', ['Y', 'B']], ['jump', ['Space'], 'hold, let go to jump', ['A']], ['look', ['Click'], 'look around, click again for the cursor', ['Right stick'], 'look around'], ['menu', ['Tab'], 'debug menu', ['View']], ['swap', ['1 - 5'], 'change what you ride', ['LB', 'X']]];
export class Cellar {
  constructor(R, input, audio, canvas) { this.R = R; this.input = input; this.audio = audio; this.el = canvas; this.t = 0; this.acc = 0; this.stop = 0; }
  *build() { // in steps, so that the loading screen can say how far it is
    const { audio, el: canvas } = this, saved = save.cellar || {}; this.T = new Tune(saved.tune); this.T.i = clamp(saved.i | 0, 0, THINGS.length - 1); this.hall = makeHall(); yield .2; this.sim = new Ride(this.hall, this.T); this.known = new Set(saved.known || []); yield .3;
    const s = this.scene = new T.Scene(), make = (m, f) => { mode.hall = m; try { f(); } finally { mode.hall = false; } }; make(true, () => { this.view = new HallView(this.R, s, this.hall); }); yield .75; make('rider', () => { this.rider = new CellarRider(s); }); make(true, () => { this.fx = new FX(s); }); yield .9; this.fx.mk.visible = this.fx.tr.visible = false; this.cam = new CellarCam(); this.post = new CellarPost(this.R); this.post.fin2.uniforms.uExp.value = 1.32; this.sh = new RiderShadow(); s.matrixWorldAutoUpdate = false;
    this.menu = new DebugMenu({ tune: this.T, pick: (i) => this.pick(i), save: () => this.store(true), sound: () => audio.play({ type: 'ui' }, this.sim) }); this.menu.onclose = () => this.toggle(false); this.S = this.blank(); this.a = this.blank(); this.b = this.blank(); this.grab(this.a); this.grab(this.S); this.moved = new V(); this.last = new V();
    const h = this.hud = document.createElement('div'); h.id = 'keys'; h.hidden = true; h.innerHTML = tips(HINTS); document.body.append(h); this.learn();
    addEventListener('wheel', (e) => { if (this.on && !e.target.closest?.('#dbg')) this.cam.scroll(e.deltaY); }, { passive: true });
    canvas.addEventListener('pointerdown', (e) => { if (this.on && this.menu.open && e.button === 2) look.hold(); }); addEventListener('pointerup', (e) => { if (this.on && this.menu.open && e.button === 2) look.rest(); });
  }
  blank() { return { p: new V(), u: new V(0, 1, 0), f: new V(0, 0, -1), lean: 0, spin: 0, squash: 0, vf: 0, side: 1 }; }
  grab(o) { const p = this.sim.pl; o.p.copy(p.p); o.u.copy(p.u); o.f.copy(p.f); o.lean = p.lean; o.spin = p.spin; o.squash = p.squash; o.vf = p.vf; o.side = p.side; }
  look(dx, dy) { this.cam.turn(dx, dy, this.T.get('camSens')); }
  enter() { this.on = this.running = true; this.hud.hidden = false; this.sim.events.length = 0; this.post.first = true; this.spawn(); }
  async warm(step) { const N = { steer: 0, throttle: 0, jump: false, drift: false }; for (let k = 1; k <= 3; k++) { this.tick(1 / 60, N, false); await step(k / 3); } this.sync(); this.post.first = true; } // the first pictures are the slow ones
  leave() { this.on = this.running = false; this.hud.hidden = true; this.menu.show(false); document.body.classList.remove('dbg'); look.rest(); }
  spawn() { this.sim.spawn(); this.cam.reset(this.hall.start.yaw); this.sync(); }
  sync() { this.acc = 0; this.grab(this.a); this.grab(this.S); this.last.copy(this.S.p); this.post.first = true; }
  size(w, h) { this.post.size(w, h); this.view.size(w, h); this.cam.c.aspect = w / h; this.frame(); }
  // in a narrow window the menu would sit right on top of the mouse, so look past it
  frame() { const c = this.cam.c, W = innerWidth, H = innerHeight, m = this.menu.open ? min(H / 1080, 1.1) * 490 : 0; if (m > W * .3) c.setViewOffset(W, H, m / 2, 0, W, H); else c.clearViewOffset(); c.updateProjectionMatrix(); this.post.first = true; }
  store(tune) { save.cellar = { ...save.cellar, i: this.sim.i, known: [...this.known], ...(tune ? { tune: this.T.save() } : {}) }; persist(); }
  pick(i) { if (i === this.sim.i) return; this.sim.thing(i); this.grab(this.a); this.did('swap'); this.store(); }
  toggle(x = !this.menu.open) { this.did('menu'); this.menu.show(x); document.body.classList.toggle('dbg', x); this.frame(); if (x) look.rest(); else look.back(); }
  did(k) { if (!this.known.has(k)) { this.known.add(k); this.learn(); this.store(); } }
  learn() { for (const e of this.hud.children) e.classList.toggle('off', this.known.has(e.dataset.h)); }
  keys(I) {
    const k = this.input.k, y = this.cam.yaw, x = I.steer, z = I.throttle, o = this.inp ||= { ...NOKEYS }; o.x = -sin(y) * z + cos(y) * x; o.z = -cos(y) * z - sin(y) * x; const l = Math.hypot(o.x, o.z); if (l > 1) { o.x /= l; o.z /= l; } o.jump = I.jump; o.q = k.has('KeyQ') || k.has('PadY'); o.e = k.has('KeyE') || k.has('PadB');
    if (l > .1) this.mv = (this.mv || 0) + 1; if (this.mv > 90) this.did('move'); if (o.q || o.e) this.did('feet'); return o;
  }
  events() {
    const P = this.sim.pl, fx = this.fx, foot = P.p.clone().addScaledVector(P.gn, -P.R + .03), cr = CRUMBS[THINGS[this.sim.i].crumb], dust = [.13, .095, .06];
    for (const e of this.sim.events) {
      this.audio.cellar?.(e, this.sim); switch (e.type) {
        case 'jump': fx.dust(foot, 5, 1.2, .16, dust); fx.chips(foot, 5, P.v.clone().multiplyScalar(.2), cr, .030, 1.6); this.did('jump'); break;
        case 'land': if (e.v > 2) { fx.dust(foot, min(12, 2 + e.v), .9 + e.v * .1, .14 + e.v * .012, dust); fx.chips(foot, min(9, e.v), P.v.clone().multiplyScalar(.2), cr, .030, 1.5); this.cam.trauma = min(1, this.cam.trauma + max(0, e.v - 3) * .06); } break;
        case 'flat': this.cam.trauma = min(1, this.cam.trauma + .42); fx.dust(foot, 14, 1.8, .20, dust); fx.chips(foot, 14, P.v.clone().multiplyScalar(.3), cr, .034, 2.2); break;
        case 'bonk': this.cam.trauma = min(1, this.cam.trauma + e.v * .05); fx.dust(P.p, 3, 1, .16, dust); break; case 'swap': fx.dust(P.p, 9, 1.3, .16, dust); break; case 'turn': fx.chips(foot, 4, P.v.clone().multiplyScalar(.4), cr, .026, 1); break; case 'lost': this.sync(); break;
      }
    } this.sim.events.length = 0;
  }
  tick(dt, I, active = true) {
    const inn = this.input, sim = this.sim, P = sim.pl, S = this.S; this.t += dt; this.running = active;
    if (active) { if (inn.take('Tab')) this.toggle(); const i = inn.ride(sim.i, THINGS.length); if (i !== sim.i) { this.pick(i); if (this.menu.open) this.menu.draw(); } if (inn.take('KeyR', 'PadHome')) this.spawn(); }
    if (active) { this.acc += min(dt, .05); const inp = this.auto ? this.auto(sim) : this.keys(I); while (this.acc >= DT) { this.grab(this.a); sim.step(DT, inp); this.acc -= DT; } const k = this.acc / DT, n = this.b, a = this.a; this.grab(n); S.p.lerpVectors(a.p, n.p, k); S.u.lerpVectors(a.u, n.u, k).normalize(); if (a.f.dot(n.f) > -.2) S.f.lerpVectors(a.f, n.f, k).normalize(); else S.f.copy(n.f); S.lean = a.side === n.side ? lerp(a.lean, n.lean, k) : n.lean; S.spin = lerp(a.spin, n.spin, k); S.squash = lerp(a.squash, n.squash, k); S.vf = n.vf; S.side = n.side; }
    const d = active ? max(dt, 1e-4) : 1e-4, g = (k) => this.T.get(k); this.events(); this.rider.update(d, S, sim, g); this.cam.update(d, S, sim, this.T);
    if (active && P.grounded && P.speed > 1.6 && random() < P.speed * .055) { const w = THINGS[sim.i], foot = S.p.clone().addScaledVector(P.gn, -P.R + .02).add(new V((random() - .5) * w.HW, 0, (random() - .5) * w.HW)); this.fx.chips(foot, 1, S.f.clone().multiplyScalar(-P.speed * .10).setY(.9 + random() * P.speed * .14), CRUMBS[w.crumb], .024, .8); }
    const E = this.rider.mouse.strain; if (active && P.charge > .6 && random() < d * 46 * E) { const a = random() * PI * 2, h = this.rider.mouse.b.head.getWorldPosition(new V()), o = new V().crossVectors(S.f, S.u).multiplyScalar(cos(a)).addScaledVector(S.u, .45 + .55 * sin(a)).addScaledVector(S.f, random() - .5).normalize(), v = P.v.clone().multiplyScalar(.94).addScaledVector(o, .7 + random() * 1.1); h.addScaledVector(o, .30); this.fx.add({ x: h.x, y: h.y, z: h.z, vx: v.x, vy: v.y, vz: v.z, g: -2.2, life: .35 + random() * .4, s0: .020 + random() * .022, s1: .012, r: 1.3, gg: 1.2, bb: 1 }); }
    this.fx.update(d); this.view.update(this.t, this.cam.c); this.moved.subVectors(S.p, this.last); this.last.copy(S.p); if (this.moved.length() > 1.5) this.moved.set(0, 0, 0); this.audio.cellarRoll?.(P, sim, active, dt); this.menu.live(P);
    const R = this.R, sc = this.scene, c = this.cam.c; R.info.reset(); sc.updateMatrixWorld(true); const M = this.rider; M.mouse.coat(c.position.distanceTo(M.c) < 3.4); this.view.see(c, M.c, M.reach * .82, d); this.sh.render(R, sc, M.c, M.reach); this.view.mirror(sc, c, [...M.mouse.shells, this.fx.sp]); this.post.render(sc, c, { time: this.t, dt, blur: active ? this.T.get('camBlur') : 0, rider: M.c, moved: this.moved, reach: M.reach + .15 });
  }
}
