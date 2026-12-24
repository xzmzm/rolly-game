// node tools/shot.mjs out level t1,t2,... [WxH]  — bot-driven screenshots at given sim times
import { chromium } from 'playwright-core';
const [out, lv, ts, wh = '1280x720', pre = ''] = process.argv.slice(2), [w, h] = wh.split('x').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('[' + m.type() + ']', m.text().slice(0, 900))); p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900)));
await p.goto(new URL('../Rolly.html?debug&dpr=1', import.meta.url).href); await p.waitForFunction(() => window.__r, null, { timeout: 30000 });
if (lv === 'title') { await p.evaluate(() => { __r.manual = true; for (let i = 0; i < 40; i++) __r.tick(1 / 60); }); await p.waitForTimeout(500); if (pre) await p.evaluate(pre); await p.waitForTimeout(300); await p.screenshot({ path: `${out}.png` }); }
else {
  await p.evaluate(([i, pre]) => { __r.manual = true; __r.jump(i); __r.bot(); if (pre) (0, eval)(pre); }, [+lv, pre]);
  for (const t of ts.split(',').map(Number)) {
    const info = await p.evaluate((t) => { const s = __r.sim; let n = 0; if (t - s.t > .7) __r.fast(t - .6); while (s.t < t && n < 200) { __r.tick(1 / 60); n++; } const i = __r.R.info.render; return `t ${s.t.toFixed(1)} v ${s.pl.speed.toFixed(1)} ${s.pl.state} calls ${i.calls} tris ${i.triangles}`; }, t);
    console.log(info); await p.screenshot({ path: `${out}_${t}.png` });
  }
}
await b.close();
