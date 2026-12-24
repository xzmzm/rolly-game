import { readFileSync } from 'node:fs';
import { link, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { rideIcon } from '../../src/icons.js';
import { RIDES } from '../../src/sim/tuning.js';
import { fps, inputAt, shots } from './shots.mjs';
import { numbered } from './record.mjs';

function font(name, path, weight) {
  const file = new URL('../../node_modules/' + path + '.woff2', import.meta.url);
  return `@font-face{font-family:"${name}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(file).toString('base64')})}`;
}
export const fonts = font('Rubik', '@fontsource-variable/rubik/files/rubik-latin-wght-normal', '300 900') +
  font('Bowlby One', '@fontsource/bowlby-one/files/bowlby-one-latin-400-normal', '400');

const bars = `<!doctype html><meta charset="utf-8"><style>
${fonts}
*{box-sizing:border-box}
body{margin:0;color:#fff4df;background:#171311;font:500 25px Rubik}
header,footer,section,aside{display:flex;align-items:center}
header,footer{height:90px;padding:0 32px;justify-content:space-between}
header{border-bottom:2px solid #41332b}
footer{border-top:2px solid #41332b}
section{width:920px;gap:22px}
section+section{padding-left:8px}
small,label{color:#c9b9aa;font-size:24px;font-weight:450}
b{font-weight:620;font-size:33px}
strong{color:#ffc35e;font:400 34px "Bowlby One";text-transform:uppercase}
aside{margin-left:auto;gap:11px}
aside svg{width:32px;height:32px}
#chapter{display:flex;gap:8px}
#chapter i{width:32px;height:7px;border-radius:6px;background:#584e48}
#chapter .on{background:#ffc35e}
#ride{display:flex;align-items:center;gap:16px}
#ride svg{height:56px;width:56px}
#number{color:#fec35f;font-variant-numeric:tabular-nums;font-size:26px}
#keys{display:flex;gap:9px;align-items:center}
label{margin-right:10px}
kbd{display:grid;place-items:center;min-width:48px;padding:0 12px;height:46px;font:560 24px Rubik;
border-radius:9px;background:#28231f;color:#bcac9c;box-shadow:inset 0 0 0 2px #574b43,0 3px #39302a}
kbd.on{color:#241a13;background:#ffc35e;box-shadow:inset 0 0 0 2px #ffdc9c,0 3px #bb7d29}
</style>
<header>
  <section><b>Reference</b><small id="range"></small></section>
  <section><strong>Rolly</strong><small id="version"></small><aside>
    <svg viewBox="0 0 32 32" stroke="#ffc35e" stroke-width="3" stroke-linecap="round">
      <path d="M4 13v6m6-12v18m6-22v26m6-19v12m6-9v6"/>
    </svg><small>Game audio</small></aside>
  </section>
</header>
<footer>
  <section><div id="ride"></div><span id="number"></span><b id="action"></b><small id="name"></small></section>
  <div id="chapter">${shots.map(() => '<i></i>').join('')}</div>
  <aside id="keys"><label>Rolly controls</label>${[...'WSADQEJ'].map(k =>
    '<kbd data-key="' + k + '">' + (k === 'J' ? 'Space' : k) + '</kbd>').join('')}</aside>
</footer>`;

const timestamp = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + (s % 60).toFixed(1).padStart(4, '0');

// Most adjacent frames share labels. Only render each combination once.
export async function labels(browser, dir, version) {
  await mkdir(dir);
  const page = await browser.newPage({ viewport: { width: 1920, height: 180 }, offline: true });
  try {
    await page.setContent(bars);
    await page.evaluate(async v => {
      document.querySelector('#version').textContent = v + ' build';
      await document.fonts.ready;
    }, version);
    let n = 0;
    for (const [i, s] of shots.entries()) {
      const range = timestamp(s.ref) + ' – ' + timestamp(s.ref + s.length / fps);
      await page.evaluate(({ i, title, name, svg, range }) => {
        const el = id => document.getElementById(id);
        el('ride').innerHTML = svg;
        el('number').textContent = String(i + 1).padStart(2, '0');
        el('action').textContent = title;
        el('name').textContent = name;
        el('range').textContent = range;
        document.querySelectorAll('i').forEach((node, j) => node.classList.toggle('on', i === j));
      }, { i, title: s.title, name: RIDES[s.ride - 1].name, svg: rideIcon(s.ride - 1), range });
      const cache = new Map();
      for (let f = 0; f < s.length; f++, n++) {
        const { keys } = inputAt(i, f);
        const path = join(dir, numbered(n) + '.png');
        if (cache.has(keys)) await link(cache.get(keys), path);
        else {
          await page.evaluate(k => document.querySelectorAll('kbd').forEach(el =>
            el.classList.toggle('on', k.includes(el.dataset.key))), keys);
          await page.screenshot({ path });
          cache.set(keys, path);
        }
      }
    }
  } finally {
    await page.close();
  }
}
