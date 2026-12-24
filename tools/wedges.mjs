// node tools/wedges.mjs [level] [trials]  — can a mouse actually grab each golden wedge?
// Rides from the checkpoint before it, then tries random approaches (speed, jump point, hold, flip).
import { MathUtils, Vector3 as V3 } from 'three'; import { make, INFO } from '../src/sim/levels.js'; import { Sim, DT } from '../src/sim/sim.js'; import { Bot } from '../src/sim/bot.js';
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + (b - a) * rnd(), v = new V3(), r = new V3();
export function hunt(i, g, trials = 160, enough = 3) {
  const L = make(i), W = L.gold[g], s = new Sim(L); let ws = 0, bd = 1e9; for (let q = 0; q <= L.length; q += .5) { s.path.at(q, v); const d = v.distanceTo(W); if (d < bd) { bd = d; ws = q; } }
  let k = 0; L.cps.forEach((c, j) => { if (c.s < ws - 2) k = j; }); let got = 0, safe = 0, near = 1e9, how = null, n = 0;
  for (; n < trials && safe < enough; n++) {
    s.reset(); s.cp = Math.max(0, k - (n % 4 === 3 ? 1 : 0)); s.spawn(false); s.events.length = 0; s.t = rr(0, 6); const b = new Bot(s); b.need = true; b.falls = s.falls;
    const o = { D: rr(3, 15), v: rr(2, 14), dj: rnd() < .2 ? -1 : rr(.8, 9), h: rr(.03, .3), tf: rnd() < .4 ? 9 : rr(.2, .85) }; let ph = 0, t0 = 0, hold = 0, air = 0, tg = 0; const f0 = s.falls;
    for (let q = 0; q < 120 * 26; q++) {
      const pl = s.pl; let inp = b.step(); v.subVectors(W, pl.p); near = Math.min(near, v.length()); v.addScaledVector(pl.u, -v.dot(pl.u)); const d = v.length();
      if (ph === 0 && d < o.D && Math.abs(W.y - pl.p.y) < 9 && s.pl.state === 'ride') { ph = 1; t0 = s.t; }
      if (ph === 1) { r.crossVectors(pl.f, pl.u); const an = Math.atan2(v.dot(r), v.dot(pl.f)), vf = pl.v.dot(pl.f), want = Math.abs(an) > 1 ? 2 : o.v; inp = { steer: MathUtils.clamp(an * 2.6, -1, 1), throttle: vf < want ? 1 : -1, jump: false, drift: false };
        if (o.dj > 0 && d < o.dj && pl.grounded && !hold && Math.abs(an) < .5) { hold = 1; air = 0; } if (hold) { air += DT; inp.jump = air < o.h || (air > o.tf && air < o.tf + .1); if (air > .3 && pl.grounded) hold = 0; } if (s.t - t0 > 4.5) break; }
      s.step(DT, inp); s.events.length = 0; if (s.falls > f0 && ph < 2) break;
      if (ph < 2 && s.gotGold.has(g)) { ph = 2; tg = s.t; got++; how ||= o; } if (ph === 2 && (s.t - tg > 2 || s.falls > f0 || s.finished)) { if (s.falls === f0) { safe++; how = o; } break; }
    }
  }
  return { got, safe, n, near, how };
}
if (process.argv[1].endsWith('wedges.mjs')) { const only = process.argv[2] ? +process.argv[2] : -1; for (let i = 0; i < INFO.length; i++) if (only < 0 || only === i) for (let g = 0; g < make(i).gold.length; g++) { const x = hunt(i, g, +process.argv[3] || 160); console.log(`${INFO[i].name.padEnd(14)} wedge ${g} ${x.safe ? 'OK  ' : x.got ? 'DIES' : 'MISS'} got ${x.got}, survived ${x.safe} of ${x.n} tries, nearest ${x.near.toFixed(2)}`, x.how ? Object.entries(x.how).map(([a, b]) => a + ' ' + b.toFixed(2)).join(' ') : ''); } }
