import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { buildPages } from './pages.mjs';
import { installPad } from './check-controller.mjs';

export async function preview() {
  const files = await buildPages();
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
    '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
  const server = createServer((req, res) => {
    const key = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    const bytes = files.get(key);
    if (!bytes || key === '_headers') return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': types[extname(key)] || 'application/octet-stream',
      'Cache-Control': key.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }).end(bytes);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, base: 'http://127.0.0.1:' + server.address().port + '/' };
}

export async function checkPages(p, base) {
  const requests = [];
  p.on('request', req => requests.push(new URL(req.url()).pathname));
  const files = part => requests.filter(s => s.startsWith('/assets/' + part + '-'));
  const page = await p.goto(base);
  assert.equal(page.status(), 200);
  await p.locator('.mainPlay').waitFor({ timeout: 60000 });
  assert.equal(await p.evaluate(() => typeof window.__r), 'undefined');
  assert.equal(files('core').length, 1, 'preload reused by model loader');
  for (const name of ['wheel', 'wedge', 'cat', 'courses']) {
    assert.equal(files(name).length, 0, name + ' is not needed on the title screen');
  }
  assert.equal(files('zh').length, 0, 'English play skips the Chinese download');
  assert.equal(files('gunzip').length, 0);
  assert.equal(requests.some(s => s.endsWith('.mp3')), false);
  const transfer = await p.evaluate(() => {
    const html = performance.getEntriesByType('navigation')[0].encodedBodySize;
    return performance.getEntriesByType('resource')
      .filter(entry => entry.name.startsWith(location.origin + '/assets/'))
      .reduce((n, entry) => n + entry.encodedBodySize, html);
  });
  console.log('Pages · title including HTML', transfer, 'encoded bytes');

  // A muted hall must be network silent after the initial game download.
  await p.evaluate(() => localStorage.setItem('rolly.v1', JSON.stringify({ mv: 0, sv: 0 })));
  // Exercise the deferred decoder on the second visit.
  await p.addInitScript(() => { window.DecompressionStream = undefined; });
  await p.goto(base + '?debug&dpr=1');
  await p.waitForFunction(() => !!window.__r, null, { timeout: 60000 });
  await p.evaluate(() => { __r.manual = true; });
  assert.equal(files('gunzip').length, 1);
  await p.locator('.mainPlay').click();
  await p.waitForFunction(() => __r.state === 'play');
  await p.evaluate(async () => { await __r.audio.ready; });
  assert.equal(requests.some(s => s.endsWith('.mp3')), false);
  const decode = await p.evaluate(async () => {
    const a = __r.audio;
    a.sv = .7;
    a.vol();
    await a.ready;
    return [a.chirps?.duration, a.wheel?.src.loop, !!a.score];
  });
  assert.ok(Math.abs(decode[0] - 1.5) < .002 && decode[1] && !decode[2]);
  assert.equal(files('lantern').length, 0);
  assert.equal(files('mouse').length, 1);
  assert.equal(files('tread').length, 1);
  await p.evaluate(async () => {
    const a = __r.audio;
    a.mv = .35;
    a.vol();
    a.vol();
    await a.ready;
  });
  assert.equal(files('lantern').length, 1);
  assert.equal(files('tread').length, 1, 'volume changes reuse the wheel recording');
  assert.equal(files('cat').length, 0);

  await p.keyboard.press('p');
  await p.evaluate(() => __r.tick(1/30));
  await p.locator('[data-a=levels]').click();
  assert.equal(await p.locator('.lv [data-a=play]').count(), 6);
  assert.equal(files('courses').length, 0, 'the course picker only needs the catalog');
  await p.locator('.lv [data-v="5"]').click();
  await p.waitForFunction(() => __r.state === 'play' && !!__r.sim.level.cat, null, { timeout: 30000 });
  await p.evaluate(() => __r.tick(1/30));
  assert.equal(files('cat').length, 1);
  assert.equal(files('courses').length, 1);
  assert.equal(files('wedge').length, 1);
  assert.equal(files('wheel').length, 0, 'a first race has no ghost to draw');
  assert.ok(await p.evaluate(() => !__r.audio.bed && !__r.R.getContext().getError()));

  // A bad download leaves the old ride intact. Retrying clears the error.
  await p.evaluate(() => __r.hall());
  await p.route('**/assets/wheel-*.bin', route => route.fulfill({
    status: 200, contentType: 'application/octet-stream', body: 'truncated',
  }), { times: 1 });
  await p.evaluate(() => __r.act.ride(4));
  assert.match(await p.locator('#screenHint').textContent(), /Couldn’t load Big cheese wheel/);
  assert.equal(await p.evaluate(() => __r.sim.ride.id), 'cap');

  // A later selection wins even if the original request finishes last.
  let resume;
  const held = new Promise(resolve => { resume = resolve; });
  await p.route('**/assets/wheel-*.bin', async route => {
    await held;
    await route.continue();
  }, { times: 1 });
  await p.evaluate(() => { window.selectWheel = __r.act.ride(4); });
  await p.locator('#screenHint').filter({ hasText: 'Loading Big cheese wheel' }).waitFor();
  assert.equal(await p.evaluate(() => __r.sim.ride.id), 'cap');
  // X should advance past the pending wheel, then on to the lid.
  await p.evaluate(installPad);
  const nextRide = () => p.evaluate(() => { padFrame(2); padFrame(); return __r.sim.ride.id; });
  assert.equal(await nextRide(), 'cap');
  assert.equal(await nextRide(), 'lid');
  assert.equal(await p.locator('#screenHint').textContent(), '');
  resume();
  await p.evaluate(() => window.selectWheel);
  assert.equal(await p.evaluate(() => __r.sim.ride.id), 'lid');
  await p.evaluate(() => __r.act.ride(4));
  assert.equal(await p.evaluate(() => __r.sim.ride.id), 'wheel');
  assert.equal(files('wheel').length, 2, 'the successful retry is reused');
  await p.reload();
  await p.waitForFunction(() => !!window.__r, null, { timeout: 60000 });
  assert.ok(await p.evaluate(() => __r.sim.ride.id === 'wheel' && __r.rider.w.cheese.o.visible));
  await p.close();
  console.log('Pages · preload, both decoders, lazy courses, ride cancellation, saved wheel and audio passed');
}
