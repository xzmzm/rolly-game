// node tools/cellar.mjs out [WxH] name=js name=js ...  — screenshots of the cellar. Each js runs in the page with
// C = the mode, S = its simulation, P = the player, at(x, z, yaw, camYaw, camPitch), go(seconds, { x, z, jump, q, e }).
import { chromium } from 'playwright-core'; import { mkdirSync, writeFileSync } from 'node:fs'; import { bundle } from './build.mjs';
const T0 = Date.now(), lap = (n) => process.env.TIME && console.log(`${((Date.now() - T0) / 1000).toFixed(1)}s ${n}`);
const [out, wh = '1280x720', ...shots] = process.argv.slice(2), [w, h] = wh.split('x').map(Number), dist = new URL('../dist/', import.meta.url);
mkdirSync(dist, { recursive: true }); writeFileSync(new URL('cellar.html', dist), await bundle({ minify: false }));
lap('bundled'); const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', (m) => ['error', 'warning', 'log'].includes(m.type()) && console.log('[' + m.type() + ']', m.text().slice(0, 1800))); p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900)));
lap('browser up'); await p.goto(new URL('cellar.html?debug&dpr=1&cellar', dist).href); await p.waitForFunction(() => window.__r?.cellar?.on, null, { timeout: 60000 });
lap('cellar built'); await p.evaluate(() => { __r.manual = true; const C = window.C = __r.cellar, S = window.S = C.sim, P = window.P = S.pl; C.known = new Set(['move', 'feet', 'jump', 'menu', 'swap']); C.learn();
  window.go = (t, i = {}) => { C.auto = typeof i === 'function' ? i : () => ({ x: 0, z: 0, jump: false, q: false, e: false, ...i }); for (let k = 0; k < t * 60; k++) __r.tick(1 / 60); };
  window.at = (x, z, yaw = 0, cy = yaw, cp = .2, y = 0) => { S.spawn({ pos: P.p.clone().set(x, y, z), yaw }); C.sync(); C.cam.reset(cy); C.cam.pitch = cp; C.cam.idle = -99; go(.4); C.cam.idle = -99; }; });
for (const s of shots) { const i = s.indexOf('='), n = s.slice(0, i); const r = await p.evaluate((c) => (0, eval)(c), s.slice(i + 1)).catch((e) => 'ERR ' + e.message); const info = await p.evaluate(() => { const i = __r.R.info.render; return `calls ${i.calls} tris ${i.triangles} state ${P.state} at ${P.p.toArray().map((v) => v.toFixed(1))} v ${P.speed.toFixed(1)}`; }); await p.waitForTimeout(60); await p.screenshot({ path: `${out}_${n}.png` }); console.log(n, info, r ?? ''); lap(n); }
await b.close();
