// Small helpers the house tests share: put the mouse or the cat somewhere, then play for a few seconds.
import { Vector3 as V } from 'three'; import { makeHouse } from '../src/sim/house.js'; import { Romp, NOPLAY } from '../src/sim/romp.js';
const { hypot, atan2 } = Math;
export const make = (ride = 4) => { const S = new Romp(makeHouse()); S.thing(ride); S.log = []; return S; };
export const put = (S, x, z, o = {}) => { S.spawn({ pos: new V(x, o.y || 0, z), yaw: o.yaw || 0 }); S.pl.safe2 = o.safe ?? 1; if (o.v) { S.pl.v.set(o.v[0], 0, o.v[1]); S.pl.f.copy(S.pl.v).normalize(); S.pl.push = 1; } S.pl.wrig = 0; };
export const cat = (S, x, z, st = 'hunt', o = {}) => { const C = S.cat; C.p.set(x, o.y || 0, z); C.v.set(0, 0, 0); C.yaw = o.yaw ?? C.yaw; C.set(st); C.air = false; C.cool = o.cool ?? 1.5; C.lost = 0; C.safe = 0; C.seen.copy(S.pl.p); };
export const run = (S, sec, drive) => { for (let i = 0; i < sec * 120; i++) { const inp = { ...NOPLAY }, r = drive?.(inp, i / 120); S.step(1 / 120, inp); for (const e of S.events.splice(0)) S.log.push(e); if (r === true) return true; } return false; };
export const to = (S, inp, x, z, k = 1) => { const dx = x - S.pl.p.x, dz = z - S.pl.p.z, L = hypot(dx, dz) || 1; inp.x = dx / L * k; inp.z = dz / L * k; inp.yaw = atan2(-dx, -dz); return L; };
