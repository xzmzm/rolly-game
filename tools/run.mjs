// node tools/run.mjs [level] [-v]  — bot playthrough report
import { make, INFO } from '../src/sim/levels.js'; import { Sim, DT } from '../src/sim/sim.js'; import { Bot } from '../src/sim/bot.js';
const only = process.argv[2] && process.argv[2] !== '-v' ? +process.argv[2] : -1, verb = process.argv.includes('-v');
for (let i = 0; i < INFO.length; i++) {
  if (only >= 0 && i !== only) continue; const t0 = performance.now();
  const L = make(i), s = new Sim(L), b = new Bot(s); let n = 0;
  while (!s.finished && s.t < 220 && s.falls < 40) { s.step(DT, b.step()); n++;
    for (const e of s.events) if (verb && ['fall', 'bail', 'checkpoint', 'finish', 'bowl', 'yarn', 'style'].includes(e.type)) console.log(`  ${s.clock.toFixed(2)} ${e.type} ${e.kind || e.name || e.i || e.n || ''} @${e.pos ? e.pos.toArray().map((x) => x.toFixed(1)) : ''} way ${b.i}/${L.path.length} prog ${s.pl.prog.toFixed(0)}`);
    s.events.length = 0; }
  console.log(`${i} ${INFO[i].name.padEnd(15)} ${s.finished ? 'OK  ' : 'FAIL'} ${s.clock.toFixed(2)}s falls ${s.falls} bails ${s.bails} cps ${s.cp + 1}/${L.cps.length} cheese ${s.got.size}/${L.cheese.length} gold ${s.gotGold.size}/${L.gold.length} vmax ${s.maxSpeed.toFixed(1)} len ${L.length.toFixed(0)} y ${Math.min(...L.path.map((p) => p.p.y)).toFixed(0)}..${Math.max(...L.path.map((p) => p.p.y)).toFixed(0)} statics ${L.statics.length} | ${((performance.now() - t0) / n * 1000).toFixed(0)}us/step`);
}
