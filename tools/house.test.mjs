// npm test — Rude Awakening: every prank can be pulled off, every golden wedge can be reached. No browser needed; the long runs are in chaos.test.mjs.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { Vector3 as V } from 'three';
import { PRANKS, GOAL, TOTAL } from '../src/sim/romp.js'; import { make, put, cat, run, to } from './housekit.mjs'; const { hypot, atan2 } = Math;
const path = (S, pts) => { let i = 0; return (inp) => { if (i < pts.length && to(S, inp, ...pts[i]) < 1.4) i++; }; }, toy = (S, k, f = () => true) => S.toys.list.find((t) => t.kind === k && f(t.home));
const fetch = (S, t) => { let e = false; run(S, 3, (inp) => { if (S.holding) return true; to(S, inp, t.p.x, t.p.z); inp.e = !(e = !e); }); assert.equal(S.holding?.kind, t.kind, 'picked it up'); }, only = (S, keep) => S.toys.list.forEach((t) => { if (!keep(t)) { t.gone = true; t.col.on = false; } });
const lob = (S, k) => run(S, 5, (i, t) => { to(S, i, S.cat.p.x, S.cat.p.z, .01); i.e = t > .3 && t < .4; return S.pranks.has(k); });

// one little scene per prank: where the mouse and the cat stand, and what the mouse does about it
const SCENE = {
  wake: (S) => { put(S, -12, -30.5); run(S, 8, (i, t) => { i.q = t % 1.3 < .1; to(S, i, -8.6, -29); return S.pranks.has('wake'); }); },
  razz: (S) => { put(S, -20, -3); cat(S, -20, -9); run(S, 3, (i, t) => { i.z = 1; i.q = t > .3 && t < .4; }); },
  trap: (S) => { put(S, -21.4, -3); cat(S, -21.6, -11.5); run(S, 6, (i) => { to(S, i, -23, 6); return S.pranks.has('trap'); }); },
  rake: (S) => { S.gags.vac.p.set(35, 0, 4); put(S, 10, 6.1); cat(S, 20, 6.4); run(S, 6, (i) => { i.x = -1; return S.pranks.has('rake'); }); },
  slip: (S) => { put(S, 10.6, -9.5); cat(S, 10.6, -17); run(S, 6, (i) => { to(S, i, 2, -7); return S.pranks.has('slip'); }); },
  marbles: (S) => { put(S, -11.2, -17); cat(S, -11.2, -27.5); run(S, 6, (i) => { to(S, i, -14, -8); return S.pranks.has('marbles'); }); },
  skate: (S) => { put(S, 14, 9.4, { v: [6, 0] }); S.gags.vac.p.set(-30, 0, 4); cat(S, 1, 9.4); run(S, 6, (i) => { i.x = 1; return S.pranks.has('skate'); }); },
  hole: (S) => { put(S, -38, -5.4, { yaw: 1.57 }); cat(S, -30, -11); run(S, 5, (i) => { to(S, i, -44, -5.4); return S.pranks.has('hole') && S.pl.state === 'ride'; }); assert.ok(S.pl.p.x > 20, 'comes out at the other end of the house'); },
  anvil: (S) => { put(S, -18, 4.4, { v: [8, 0] }); cat(S, -25, 4.4); const p = path(S, [[-.9, 4.4], [14, 4], [22, 6]]); run(S, 9, (i) => { p(i); return S.pranks.has('anvil'); }); },
  flour: (S) => { put(S, 28, -25.4, { v: [-8, 0] }); S.gags.list.filter((g) => g.type === 'trap').forEach((g) => { g.set = false; g.arm = 99; }); cat(S, 36, -25); const p = path(S, [[16.8, -25.8], [9.8, -24], [9.6, -10]]); run(S, 9, (i) => { p(i); return S.pranks.has('flour'); }); },
  pan: (S) => { put(S, -2, -7.5, { v: [8, 0] }); cat(S, -9, -8); const p = path(S, [[7, -5.5], [15.4, -4.2], [24, -4], [27, 5]]); run(S, 9, (i) => { p(i); return S.pranks.has('pan'); }); },
  vacuum: (S) => { put(S, 25, 6); cat(S, 13, 9); run(S, 14, (i) => { const v = S.gags.vac.p, a = atan2(S.cat.p.z - v.z, S.cat.p.x - v.x) + Math.PI; to(S, i, v.x + Math.cos(a) * 5, v.z + Math.sin(a) * 5, .8); return S.pranks.has('vacuum'); }); },
  pie: (S) => { put(S, 4, -11.5); cat(S, 12, -4); fetch(S, toy(S, 'pie', (h) => h.x === 2.5)); lob(S, 'pie'); },
  food: (S) => { put(S, 33, -2); cat(S, 26, -8, 'seek'); fetch(S, toy(S, 'tomato', (h) => h.x > 35 && h.y < 2)); lob(S, 'food'); },
  bonk: (S) => { put(S, 14, -25); cat(S, 25, -25); fetch(S, toy(S, 'tin', (h) => h.y > 3)); lob(S, 'bonk'); },
  doodle: (S) => { put(S, -14, -33); fetch(S, toy(S, 'pen')); run(S, 5, (i, t) => { to(S, i, -8, -29, .5); i.e = S.cat.near < 3.6 && t % .4 < .1; return S.pranks.has('doodle'); }); assert.equal(S.cat.st, 'sleep', 'and it sleeps on'); },
  belly: (S) => { put(S, -13.5, -31.4); run(S, 6, (i) => { const d = to(S, i, -6.4, -30.6); i.jump = d > 4.2; return S.pranks.has('belly'); }); },
  alarm: (S) => { put(S, -23.2, -17.4, { y: 4.4, yaw: -2.2 }); only(S, (t) => t.kind === 'alarm' || t.home.x > 0); fetch(S, toy(S, 'alarm')); const go = path(S, [[-15.5, -20], [-15.5, -27.5], [-12, -30]]); run(S, 9, (i) => { go(i); }); run(S, 4, (i, t) => { to(S, i, -6.4, -30.6, .1); i.e = t > .2 && t < .3; return S.pranks.has('alarm'); }); },
  machine: (S) => { put(S, -10.6, -25.2); run(S, 20, (i, t) => { if (t < 1.2) i.x = -1; return S.pranks.has('machine'); }); },
  dog: (S) => { put(S, 28, 9); cat(S, 20, 4); run(S, 9, (i) => { to(S, i, 25.6, 13); return S.pranks.has('dog'); }); },
  dark: (S) => { put(S, -38, -27); cat(S, -39, -20); run(S, 5, (i) => { to(S, i, -43, -29); return S.pranks.has('dark'); }); assert.ok(S.dark > 0); },
  tune: (S) => { put(S, -20, -9.4); let d = 1; run(S, 60, (i) => { if (S.pl.p.x > -5.5) d = -1; if (S.pl.p.x < -18.6) d = 1; to(S, i, S.pl.p.x + d * 4, -9.4, .7); return S.pranks.has('tune'); }); },
  bite: (S) => { put(S, -20, -3, { safe: 0 }); cat(S, -22, -4); S.cat.near = 1; S.caught(); assert.equal(S.pl.state, 'held'); run(S, 5, (i, t) => { i.jump = t % .3 < .12; return S.pranks.has('bite'); }); assert.equal(S.pl.state, 'ride'); },
  lift: (S) => { put(S, 5.4, -26.2); cat(S, 5.4, -10); run(S, 9, (i) => { const up = S.pranks.has('lift'); to(S, i, 5.4, up ? -33 : -26.3, up ? (S.pl.p.y > 16.6 || S.pl.p.z < -29.6 ? 1 : .01) : .3); return S.gotGold.has(2); }); assert.ok(S.gotGold.has(2), 'and the golden wedge on the fridge with it'); },
  // the last two come out of the thick of a chase, so they set the moment up by hand
  pancake: (S) => { put(S, 30, 9); cat(S, 36, 2, 'flop', { yaw: -1.57 }); S.cat.v.set(14, 0, 0); run(S, 2, () => S.pranks.has('pancake')); },
  hat: (S) => { put(S, 20, -12); cat(S, 20, -5.5, 'seek', { cool: 9 }); const t = toy(S, 'pot'); t.p.copy(S.cat.head(new V())); t.p.y += 2.5; t.v.set(0, -4, 0); t.wake(); run(S, 2, () => S.pranks.has('hat')); },
};
test('there is a scene for every prank', () => { assert.deepEqual(Object.keys(PRANKS).filter((k) => !SCENE[k]), []); assert.equal(TOTAL, Object.keys(PRANKS).length); assert.ok(GOAL[2] < TOTAL); });
for (const [k, play] of Object.entries(SCENE)) test(`prank: ${PRANKS[k][0]}`, () => { const S = make(); play(S); assert.ok(S.pranks.has(k), `${k}: cat ${S.cat.st} ${S.cat.gag}, mouse ${S.pl.state}, got ${[...S.pranks.keys()]}`); });

// golden wedges, each by the road it was put there for (the one on the fridge comes with the seesaw above)
const steer = (S, i, x, z, k = .8) => { const P = S.pl; i.x = (x - P.p.x) * .7 - P.v.x * .45; i.z = (z - P.p.z) * .7 - P.v.z * .45; const l = hypot(i.x, i.z); if (l > k) { i.x *= k / l; i.z *= k / l; } if (l < .12) i.x = i.z = 0; };
const GOLD = {
  0: ['up the fan, along the mantelpiece', 14, (S) => { put(S, -41.2, -22.7); let up = 0; return (i) => { if (S.pl.p.y > 11.6) up = 1; if (up) to(S, i, -41.4, -9); else to(S, i, -41.2, -22.7, .4); }; }],
  1: ['on the piano, once it has been played', 60, (S) => { put(S, -20, -9.4); let d = 1; return (i) => { if (S.pl.p.x > -5.5) d = -1; if (S.pl.p.x < -18.6) d = 1; to(S, i, S.pl.p.x + d * 4, -9.4, .7); }; }],
  3: ['off the toaster, onto the shelf', 14, (S) => { put(S, 17.4, -26, { y: 9.2 }); let k = 0; const w = [[17.8, -30.9], [20.6, -30.9], [20.6, -32.5], [18.6, -32.6], [15, -32.5]]; return (i) => { if (S.pl.p.y > 13.4) to(S, i, 13.7, S.pl.p.y > 15.7 ? -34.6 : -32, .6); else if (k < w.length) { if (to(S, i, ...w[k], .7) < .8) k++; } else steer(S, i, 13.7, -32.3); }; }],
  4: ['up the stairs, hop by hop', 20, (S) => { put(S, -17, 12.3, { yaw: 1.57 }); return (i, t) => { to(S, i, -42, S.pl.p.x < -37 ? 12.8 : 12.3, .8); i.jump = t % .58 < .28; }; }],
  5: ['up the plank, onto the kennel', 12, (S) => { put(S, 18.8, 8.3, { yaw: -1.57 }); return (i, t) => { const x = S.pl.p.x; if (x < 30.6) to(S, i, x + 2, 8.3, x > 26 ? .6 : 1); else if (x < 33) to(S, i, 34, 10.4, .6); else { to(S, i, 36.6, 12.2, .6); i.jump = t % .58 < .28; } }; }],
};
for (const [k, [n, sec, way]] of Object.entries(GOLD)) test(`golden wedge ${n}`, () => { const S = make(), d = way(S); run(S, sec, (i, t) => { d(i, t); return S.gotGold.has(+k); }); assert.ok(S.gotGold.has(+k), `mouse ${S.pl.state} at ${S.pl.p.toArray().map((x) => x.toFixed(1))}`); });

test('a quiet house stays quiet', () => { const S = make(); run(S, 12); assert.equal(S.cat.st, 'sleep'); assert.equal(S.pranks.size, 0); assert.ok(S.toys.list.every((t) => !t.awake || t.v.length() < .3), 'nothing rolls away by itself'); assert.equal(S.idea().kind, 'belly', 'the first tip is the cat in front of you'); });
test('home opens at eight different pranks, not before', () => { const S = make(), hole = S.gags.holes.find((h) => h.home), ks = Object.keys(PRANKS); const tryIt = () => { put(S, hole.pos.x, hole.pos.z - 4); hole.wait = 0; run(S, 3, (i) => { to(S, i, hole.pos.x, hole.pos.z); return S.finished; }); return S.finished; }; ks.slice(0, 7).forEach((k) => S.prank(k, S.cat.p)); assert.equal(tryIt(), false); assert.ok(S.log.some((e) => e.type === 'notyet')); S.prank(ks[0], S.cat.p); assert.equal(tryIt(), false, 'the same one twice does not count'); S.prank(ks[7], S.cat.p); assert.equal(tryIt(), true); });
test('every idea is a prank', () => { const S = make(); S.cat.wakeUp(); for (let i = 0; i < TOTAL + 5; i++) { for (const [x, z] of [[-24, 5], [26, 5], [9, -14], [-20, -24], [30, -24]]) { put(S, x, z); const k = S.idea().kind; if (k) { assert.ok(PRANKS[k], k); assert.ok(!S.pranks.has(k)); S.pranks.set(k, 1); } } } });
test('you start in front of the sleeping cat, close enough to hop on it, on the smallest ride', () => {
  const S = make(0), P = S.pl.p, C = S.cat, eye = P.clone().setY(4), d = new V().subVectors(C.p, eye), L = d.length(); assert.equal(C.st, 'sleep'); assert.ok(L < 11, `${L.toFixed(1)} m away`); assert.ok(S.ray(eye, d.divideScalar(L), L - 3) >= L - 3, 'nothing in between'); assert.ok(S.pl.f.dot(d.setY(0).normalize()) > .98, 'facing it');
  for (const [from, to] of [[0, .4], [.2, .7], [.5, .9], [.9, 1.4]]) { const S = make(0), y = S.house.start.yaw; run(S, 3, (i, t) => { i.x = -Math.sin(y); i.z = -Math.cos(y); i.jump = t >= from && t < to; return S.pranks.has('belly'); }); assert.ok(S.pranks.has('belly'), `crouch at ${from}, jump at ${to}`); }
});
test('thrown out, you land in the hall, not back in front of the cat', () => { const S = make(); S.cat.wakeUp(); put(S, -20, -5, { safe: 0 }); cat(S, -20, -7); S.caught(); run(S, 5, () => S.log.some((e) => e.type === 'thrown')); assert.ok(S.pl.p.distanceTo(S.house.door.pos) < 3); assert.ok(S.pl.p.z > 0); });
