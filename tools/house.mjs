// node tools/house.mjs out [WxH] name=js name=js ...  - screenshots of the house. Each js runs in the page with
// H = the mode, S = its simulation, P = the mouse, C = the cat, at(x, z, camYaw, camPitch, y), cat(x, z, state, yaw), go(seconds, { x, z, jump, q, e }).
import { chromium } from 'playwright-core'; import { mkdirSync, writeFileSync } from 'node:fs'; import { bundle } from './build.mjs';
const T0 = Date.now(), lap = (n) => process.env.TIME && console.log(`${((Date.now() - T0) / 1000).toFixed(1)}s ${n}`);
const [out, wh = '1280x720', ...shots] = process.argv.slice(2), [w, h] = wh.split('x').map(Number), dist = new URL('../dist/', import.meta.url);
mkdirSync(dist, { recursive: true }); writeFileSync(new URL('house.html', dist), await bundle({ minify: false }));
lap('bundled'); const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', (m) => ['error', 'warning', 'log'].includes(m.type()) && console.log('[' + m.type() + ']', m.text().slice(0, 1800))); p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900)));
lap('browser up'); await p.goto(new URL('house.html?debug&dpr=1&house&nointro', dist).href); await p.waitForFunction(() => window.__r?.house?.on, null, { timeout: 60000 });
lap('house built'); await p.evaluate(() => { __r.manual = true; const H = window.H = __r.house, S = window.S = H.sim, P = window.P = S.pl, C = window.C = S.cat; const N = { x: 0, z: 0, jump: false, q: false, e: false, yaw: 0, pitch: 0 };
  window.go = (t, i = {}) => { H.auto = typeof i === 'function' ? i : () => ({ ...N, yaw: H.cam.yaw, ...i }); for (let k = 0; k < t * 60; k++) __r.tick(1 / 60); };
  window.at = (x, z, cy = 0, cp = .3, y = 0) => { S.spawn({ pos: P.p.clone().set(x, y, z), yaw: cy }); P.safe2 = 0; H.sync(); H.cam.reset(cy); H.cam.pitch = cp; H.cam.idle = -99; go(.35); H.cam.idle = -99; };
  window.cat = (x, z, st, yaw = C.yaw) => { C.p.set(x, 0, z); C.v.set(0, 0, 0); C.yaw = yaw; C.air = false; C.set(st); if (st === 'hunt') { C.lost = 0; C.seen.copy(P.p); } H.grab(H.a); H.grab(H.S); };
  window.cam = (x, y, z, tx, ty, tz, fov = 50) => { const f = H.shots; H.shots = () => { const c = H.cam.c; c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); }; __r.tick(1 / 60); __r.tick(1 / 60); H.shots = f; }; go(.2); });
for (const s of shots) { const i = s.indexOf('='), n = s.slice(0, i); const r = await p.evaluate((c) => (0, eval)(c), s.slice(i + 1)).catch((e) => 'ERR ' + e.message); const info = await p.evaluate(() => { const i = __r.R.info.render; return `calls ${i.calls} tris ${i.triangles} state ${P.state} at ${P.p.toArray().map((v) => v.toFixed(1))} v ${P.speed.toFixed(1)}`; }); await p.waitForTimeout(60); await p.screenshot({ path: `${out}_${n}.png` }); console.log(n, info, r ?? ''); lap(n); }
await b.close();
