// Capture actual WebGL frames and the Web Audio mix, even when GPU rendering
// is slower than real time. The offline audio clock follows the same inputs.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fps, frames, inputAt, shots } from './shots.mjs';

export const numbered = i => String(i).padStart(4, '0');

function prepareAudio({ frames, fps }) {
  const r = window.__r, rate = 48000;
  let seed = 44365;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const ctx = window.mix = new OfflineAudioContext(2, rate * (1 + frames / fps), rate);
  window.movieTime = 0;
  window.AudioContext = function () { return ctx; };
  Object.defineProperties(ctx, {
    currentTime: { get: () => window.movieTime, configurable: true },
    state: { get: () => 'running', configurable: true },
  });
  r.audio.start();
  clearInterval(r.audio.iv);
  r.audio.setSong('hall');
  const play = r.audio.play.bind(r.audio);
  // Suppress the menu chime when cutting from one take to another.
  r.audio.play = (e, s) => { if (e.type !== 'vehicle') play(e, s); };
  return r.audio.ready?.then(() => undefined);
}

async function renderAudio() {
  const ctx = window.mix;
  // Restore the native audio clock for rendering.
  delete ctx.currentTime;
  delete ctx.state;
  const mix = await ctx.startRendering();
  const l = mix.getChannelData(0), r = mix.getChannelData(1);
  const stereo = new Float32Array(mix.length * 2);
  for (let i = 0; i < mix.length; i++) {
    stereo[i * 2] = l[i];
    stereo[i * 2 + 1] = r[i];
  }
  const bytes = new Uint8Array(stereo.buffer), chunks = [];
  for (let i = 0; i < bytes.length; i += 32766) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 32766))));
  }
  return chunks;
}

function place({ shot, fps }) {
  const { act, cam, input, rider, sim, tuning } = window.__r;
  act.station(0);
  act.ride(shot.ride - 1);
  tuning.reset();
  if (shot.distance) tuning.change('distance', shot.distance);
  if (shot.slow) {
    tuning.change('steps', .482);
    tuning.change('body', .635);
    tuning.change('motion', 2);
  }
  sim.t = cam.t = 0;
  rider.mouse.blink = 2.36;
  const p = sim.pl;
  p.p.set(shot.x, sim.radius, shot.z);
  p.f.set(Math.sin(shot.heading || 0), 0, -Math.cos(shot.heading || 0));
  p.reversed = !!shot.reverse;
  for (let i = 0; i < (shot.runup || 0); i++) sim.step(1/120, { left: true, right: true });
  sim.events.length = 0;
  cam.oy = cam.orbit = shot.yaw;
  cam.snap = true;
  cam.ty = null;
  cam.idle = cam.op = 0;
  rider.mouse.t = rider.mouse.lookT = 0;
  document.querySelector('#free').hidden = true;
  input.k = new Set(shot.runup ? ['KeyQ', 'KeyE'] : []);
  for (let i = 0; i < 9; i++) window.__r.tick(1 / fps);
}

function draw({ n, fps, keys, pitch, yaw }) {
  const r = window.__r;
  window.movieTime = n / fps;
  r.cam.oy = yaw;
  r.cam.op = pitch;
  r.input.k = new Set([...keys].map(c => c === 'J' ? 'Space' : 'Key' + c));
  r.tick(1 / fps);
  if (r.audio.on) r.audio.seq();
  return r.R.domElement.toDataURL('image/jpeg', .966).split(',')[1];
}

export async function record(browser, html, dir) {
  await mkdir(dir);
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, offline: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e));
  try {
    await page.goto(pathToFileURL(html) + '?debug&dpr=1&hall');
    await page.waitForFunction(() => window.__r, null, { timeout: 90000 });
    await page.evaluate(() => { window.__r.manual = true; });
    await page.evaluate(prepareAudio, { frames, fps });
    let n = 0;
    for (const [index, shot] of shots.entries()) {
      await page.evaluate(place, { shot, fps });
      for (let t = 0; t < shot.length; t++, n++) {
        const data = await page.evaluate(draw, { n, fps, ...inputAt(index, t) });
        if (errors.length) throw errors[0];
        await writeFile(join(dir, numbered(n) + '.jpg'), Buffer.from(data, 'base64'));
      }
      console.log(shot.title, n + '/' + frames);
    }
    const samples = await page.evaluate(renderAudio);
    await writeFile(join(dir, 'sound.pcm'), Buffer.concat(samples.map(s => Buffer.from(s, 'base64'))));
  } finally {
    await page.close();
  }
}
