// npm test — Rude Awakening, the long runs: any keys at all, and the cat in every corner. In a file of its own so that it runs alongside the others.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { HOUSE } from '../src/sim/house.js'; import { NOPLAY } from '../src/sim/romp.js'; import { make, put, cat, run } from './housekit.mjs';
const { abs } = Math;

const chaos = (seed, sec) => { // any keys at all, with an angry cat about
  let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, S = make(); S.cat.wakeUp(); let a = 0, inp = { ...NOPLAY }, sum = 0; const out = [];
  run(S, sec, (i, t) => { if (rnd() < 1 / 70) { a = rnd() * 6.283; inp = { ...NOPLAY, x: Math.cos(a), z: Math.sin(a), jump: rnd() < .4, q: rnd() < .2, e: rnd() < .5, yaw: a }; } Object.assign(i, inp); const p = S.pl.p; sum += p.x * 3 + p.y * 5 + p.z * 7 + S.cat.p.x; assert.ok(Number.isFinite(sum), 'numbers stay numbers at ' + t); if (p.y < -1 || p.x < HOUSE.X0 - 2 || p.x > HOUSE.X1 + 2 || p.z < HOUSE.Z0 - 2 || p.z > HOUSE.Z1 + 2) out.push('mouse ' + p.toArray()); });
  for (const t of S.toys.list) if (!t.gone && (t.p.y < -1 || t.p.x < HOUSE.X0 - 1 || t.p.x > HOUSE.X1 + 1 || t.p.z < HOUSE.Z0 - 1 || t.p.z > HOUSE.Z1 + 1)) out.push(t.kind + ' ' + t.p.toArray()); const c = S.cat.p; if (abs(c.y) > 9 || c.x < HOUSE.X0 || c.x > HOUSE.X1 || c.z < HOUSE.Z0 || c.z > HOUSE.Z1) out.push('cat ' + c.toArray()); return { S, sum, out, lost: S.log.filter((e) => e.type === 'lost').length };
};
for (const seed of [11, 42, 77]) test(`nothing leaves the house, whatever the keys (${seed})`, () => { const r = chaos(seed, 60); assert.deepEqual(r.out, []); assert.equal(r.lost, 0, 'never has to be fetched back'); });
test('same keys, same run', () => { assert.equal(chaos(5, 25).sum, chaos(5, 25).sum); });
test('caught anywhere along the walls, the mouse is never held inside one', () => {
  const { X0, X1, Z0, Z1 } = HOUSE, S = make(), nav = S.cat.nav, spots = []; for (let x = X0 + 1; x < X1; x += 1.5) for (let z = Z0 + 1; z < Z1; z += 1.5) if (nav.free(x, z) && [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => !nav.free(x + a, z + b))) spots.push([x, z]); assert.ok(spots.length > 100, `${spots.length} spots`);
  spots.forEach(([x, z], n) => { if (n % 4) return; const k = n / 4 % 8; let since = 0; const at = `cat at ${x}, ${z} facing ${k}`; S.reset(); S.events.length = S.log.length = 0; S.cat.wakeUp(); put(S, x, z, { safe: 0 }); cat(S, x, z, 'hunt', { yaw: k * Math.PI / 4 }); S.caught(); assert.equal(S.pl.state, 'held'); let last = false;
    run(S, 2.6, (i, t) => { const p = S.pl.p; assert.ok(p.x > X0 && p.x < X1 && p.z > Z0 && p.z < Z1, `${at}: mouse at ${p.toArray().map((q) => q.toFixed(1))}, ${S.pl.state}`); i.jump = t > .15 * (1 + n % 3) && !(last = !last); return S.pl.state !== 'held' && ++since > 50; }); assert.ok(S.log.some((e) => e.type === 'free'), at + ' got away'); });
});
