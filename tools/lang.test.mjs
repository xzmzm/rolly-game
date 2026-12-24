// npm test — languages: everything the game says has a Chinese text, and the system decides which one you see.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import ZH from '../src/zh.js'; import { tr, zh, speak, system } from '../src/lang.js';
import { INFO, make } from '../src/sim/levels.js'; import { PRANKS } from '../src/sim/romp.js'; import { THINGS, TABS, PARAMS } from '../src/sim/tuning.js'; import { makeHall } from '../src/sim/hall.js'; import { TOYS } from '../src/sim/toys.js';
const at = (p) => new URL('../src/' + p, import.meta.url), src = Object.fromEntries(['', 'render/', 'sim/'].flatMap((d) => readdirSync(at(d || '.')).filter((f) => f.endsWith('.js') && f !== 'zh.js').map((f) => [d + f, readFileSync(at(d + f), 'utf8')])));
const strings = (s) => [...s.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1] ?? m[2]), between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i + a.length, s.indexOf(b, i + a.length)); };

const said = new Set(), say = (...l) => l.forEach((s) => said.add(s));
for (const [f, s] of Object.entries(src)) if (f !== 'lang.js') for (const m of s.matchAll(/\btr\(/g)) { // every string in the first argument
  for (let d = 1, i = m.index + 3; d && s[i] !== '{'; i++) if (s[i] === "'" || s[i] === '"') { const e = s.indexOf(s[i], i + 1), x = s.slice(i + 1, e); if (/[a-z?]/i.test(x)) say(x); i = e; } else d += s[i] === '(' ? 1 : s[i] === ')' ? -1 : 0;
}
INFO.forEach((l, i) => { say(l.name, l.tag); for (const h of make(i).hints) say(h.text); }); for (const p of Object.values(PRANKS)) say(...p);
for (const t of THINGS) say(t.name); say(...TABS); for (const p of PARAMS) say(p.n, p.h, ...(p.pick || [])); for (const t of makeHall().texts) say(t.s.replace(/^[A-Z]\d*  +/, ''));
say(...[...between(src['render/mouse.js'], 'const WHEELS = [', '];').matchAll(/name: '([^']+)'/g)].map((m) => m[1]), ...strings(between(src['sim/sim.js'], 'this.award([', ']')), ...[...src['sim/sim.js'].matchAll(/award\('([^']+)'/g)].map((m) => m[1]));
say(...[...src['house.js'].matchAll(/this\.word\((?:e\.kind === 'flour' \? '([^']+)' : )?'([^']+)'/g)].flatMap((m) => [m[1], m[2]]).filter((x) => /[A-Z]/.test(x || '')), ...strings(between(src['house.js'], 'const WORD = {', '};')), ...strings(between(src['house.js'], 'const GRAB = {', '};')), ...['mousetraps', 'more mousetraps', 'BIGGER ones', 'plasters'], 'Space', 'No medal yet', 'Gold', 'Silver', 'Bronze', 'Click', ...strings(between(src['ui.js'], ' TK = {', '};')));
say('Left stick', 'Right stick', 'look around'); for (const [f, n] of [['house.js', 'HINTS'], ['cellar.js', 'HINTS'], ['ui.js', 'KEYS']]) say(...[...between(src[f], `const ${n} = [`, '];\n').matchAll(/\], '([^']+)'/g)].map((m) => m[1]));

test('everything the game says exists in Chinese', () => { assert.ok(said.size > 400, `${said.size} texts found`); assert.deepEqual([...said].filter((s) => !(s in ZH)), []); });
test('nothing in the dictionary is left over', () => assert.deepEqual(Object.keys(ZH).filter((s) => !said.has(s)), []));
test('the Chinese is Chinese, and keeps its blanks', () => { for (const [k, x] of Object.entries(ZH)) { assert.match(x, /[\u4e00-\u9fff？]/, k); assert.deepEqual((x.match(/\{\w+\}/g) || []).sort(), (k.match(/\{\w+\}/g) || []).sort(), k); } });
test('everything the mouse can pick up has a name', () => { const names = between(src['house.js'], 'const GRAB = {', '};'); for (const [k, t] of Object.entries(TOYS)) if (t.grab) assert.match(names, new RegExp(`\\b${k}:`), k); });
test('the system language decides', () => { for (const [l, x] of [[['zh-CN', 'en'], 'zh'], [['zh-Hant-TW'], 'zh'], [['zh'], 'zh'], [['en-GB', 'zh-CN'], 'en'], [['fr-FR', 'zh-CN'], 'zh'], [['de'], 'en'], [[], 'en'], [[undefined], 'en']]) assert.equal(system(l), x, String(l)); });
test('blanks are filled in, in both languages', () => { speak('en'); assert.equal(tr('{n} pins', { n: 4 }), '4 pins'); speak('zh'); assert.ok(zh()); assert.equal(tr('{n} pins', { n: 4 }), '4 个球瓶'); assert.equal(tr('no such text'), 'no such text'); speak('en'); });
