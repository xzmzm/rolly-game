import test from 'node:test';
import assert from 'node:assert/strict';
import { systemLanguage } from '../src/locale.js';
import zh from '../src/zh.js';
import { FIELDS, GROUPS, RIDES } from '../src/sim/tuning.js';
import { INFO, make } from '../src/sim/levels.js';
import { Practice } from '../src/sim/practice.js';

test('Chinese language preference uses script first, then region, then English fallback', () => {
  for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-MY', 'zh-Hans-TW', 'zh_Hans']) {
    assert.equal(systemLanguage([tag]), 'zh-Hans', tag);
  }
  for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant-CN', 'yue-HK']) {
    assert.equal(systemLanguage([tag]), 'zh-Hant', tag);
  }
  assert.equal(systemLanguage(['fr', 'zh-Hant', 'en-US']), 'zh-Hant');
  assert.equal(systemLanguage(['en-MY', 'zh-CN']), 'en');
  assert.equal(systemLanguage(['de-DE']), 'en');
  assert.equal(systemLanguage([]), 'en');
});

test('both Chinese scripts cover every ride, setting, tooltip, station, course and hint', () => {
  const text = [
    ...RIDES.flatMap(r => [r.name, r.short, r.note]),
    ...Object.keys(GROUPS),
    ...Object.values(FIELDS).flatMap(f => [f.label, f.help, ...f.choices || []]),
    ...new Practice().level.stations.map(s => s.name),
    ...INFO.flatMap((c,i) => [c.name, c.tag, ...make(i).hints.map(h => h.text)]),
  ];
  for (const key of text) assert.ok(zh[key], key);
  for (const [key,entry] of Object.entries(zh)) {
    const placeholders = s => (s.match(/\{\w+\}/g) || []).sort();
    const copies = Array.isArray(entry) ? entry : [entry,entry];
    assert.equal(copies.length, 2, key);
    for (const copy of copies) {
      assert.match(copy, /\p{Script=Han}/u, key);
      // Both Chinese forms use the same measure word for one or many wedges.
      assert.deepEqual(placeholders(copy), placeholders(key).filter(p => p !== '{wedges}'), key);
    }
  }
});
