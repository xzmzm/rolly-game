// Browser regression checks run against the file users open. Use a fresh
// browser context so existing course records and tuning stay untouched.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { checkLoader, checkLanguageAndAudio } from './check-startup.mjs';
import { checkController } from './check-controller.mjs';
import { RIDES } from '../src/sim/tuning.js';

const web = process.argv[2] === '--pages';
const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
});
const errors = [];
function watch(p) {
  p.setDefaultTimeout(12000);
  p.on('pageerror', e => errors.push(e.message.slice(0,400)));
  p.on('console', m => {
    if (m.type() === 'error' || /GL_INVALID|shader error|context lost/i.test(m.text()))
      errors.push(m.text().slice(0,400));
  });
}
let base = new URL('../Rolly.html', import.meta.url).href, server;
const url = query => base + '?debug&dpr=1' + query;
async function open(p, query = '') {
  await p.goto(url(query));
  await p.waitForFunction(() => !!window.__r, null, { timeout: 60000 });
  await p.evaluate(() => { __r.manual = true; });
}
async function checkFullscreen(p, full) {
  const name = full ? 'Exit fullscreen' : 'Enter fullscreen';
  await p.getByRole('button', { name, exact: true }).waitFor();
  assert.ok(await p.evaluate(full => document.fullscreenElement === (full ? document.documentElement : null), full),
    'fullscreen includes both the game canvas and its controls');
}
async function offline() {
  // Exercise the public entry point with animation frames, no debug interface
  // and no network connection, just as it runs from Finder.
  const p = await browser.newPage({ locale: 'en-US', viewport: { width: 960, height: 600 }, offline: true });
  watch(p);
  const network = [];
  p.on('request', r => { if (r.url().startsWith('http')) network.push(r.url()); });
  await p.goto(new URL('../Rolly.html', import.meta.url).href);
  await p.locator('.mainPlay').waitFor({timeout:60000});
  assert.equal(await p.evaluate(() => typeof window.__r), 'undefined');
  await p.locator('.mainPlay').click();
  await p.locator('#free').waitFor();
  await p.keyboard.press('Tab');
  await p.locator('#tuner').waitFor();
  await p.locator('[data-group=Mouse]').click();
  await p.locator('[data-stride-preset]').click();
  assert.equal(await p.locator('[data-num=body]').inputValue(), '0.635');
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await p.locator('.pauseMenu').waitFor();
  assert.equal(await p.locator('#tuner').isVisible(),false);
  await p.locator('[data-a=resume]').click();
  await p.locator('#free').waitFor();
  assert.deepEqual(network, []);
  await p.close();
  console.log('Offline · title, free ride, tuning, focus loss and resume passed without the debug API');
}

async function desktop() {
  const p = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 720 } });
  watch(p);
  const key = p.keyboard;
  const tick = (n = 1, dt = 1/30) => p.evaluate(([n,dt]) => {
    for (let i = 0; i < n; i++) __r.tick(dt);
  }, [n, dt]);
  const press = async k => { await key.press(k); await tick(); };
  const click = q => p.locator(q).click();
  const state = s => p.waitForFunction(s => __r.state === s, s);
  const look = active => p.waitForFunction(active => {
    const canvas = document.getElementById('c');
    return (document.pointerLockElement === canvas) === active &&
      (getComputedStyle(canvas).cursor === 'none') === active;
  }, active);
  const value = k => p.evaluate(k => __r.tuning.values[k], k);
  const group = g => click('[data-group="' + g + '"]');
  const gauge = () => p.evaluate(() => __r.sim.telemetry());
  const ride = () => p.evaluate(() => __r.sim.ride.id);
  const edit = async (k, n) => {
    await p.locator('[data-num="' + k + '"]').fill(String(n));
    await key.press('Enter');
    await tick();
    assert.equal(await value(k), n);
  };
  await open(p);
  await state('title');
  await click('.launch #fullscreen');
  await checkFullscreen(p, true);
  await p.evaluate(() => document.exitFullscreen()); // Browser-controlled exit.
  await checkFullscreen(p, false);
  await click('[data-a=garage]');
  assert.equal(await p.locator('.vehicles button').count(), RIDES.length);
  await click('[data-a=equip][data-v="3"]');
  await click('[data-a=wheels]');
  await state('locker');
  await press('Escape');
  await state('garage');
  await press('Escape');
  await state('title');
  assert.equal(await ride(), RIDES[3].id);
  await press('Enter');
  await state('play');
  await look(true);
  await tick();
  const media = await p.evaluate(async () => {
    const a = __r.audio;
    await a.ready;
    return [a.score?.duration, a.chirps?.duration, a.bed?.src.loopStart, a.bed?.src.loopEnd,
      a.bed?.src.loop, a.song === undefined];
  });
  assert.ok(media[0] > 90.5 && media[0] < 90.7 && Math.abs(media[1] - 1.5) < .002,
    'the local score and five mouse reactions decode');
  assert.deepEqual(media.slice(2), [.5, 90.11, true, false]);
  // With manual ticks we can hold one contact state while Web Audio settles.
  const roll = (grounded, slip) => p.evaluate(([grounded, slip]) => {
    __r.audio.roll(16, grounded, 'stone', 0, 1/60, __r.sim.ride, slip);
  }, [grounded, slip]);
  assert.ok(await p.evaluate(() => {
    const a = __r.audio;
    return a.wheel?.src.loop && a.wheel.src.loopEnd < a.tread.duration;
  }), 'the wheel loop ends before the tap samples');
  await roll(true, 0);
  await p.waitForFunction(() => __r.audio.wheel.level.value > .01);
  assert.ok(await p.evaluate(() => !__r.audio.rg.gain.value && !__r.audio.wg.gain.value),
    'straight rolling has no continuous noise layer');
  await roll(true, 4);
  await p.waitForFunction(() => __r.audio.rg.gain.value > .01);
  await roll(false, 4);
  await p.waitForFunction(() => __r.audio.wheel.level.value < .0001 && __r.audio.rg.gain.value < .0001);
  for (const [i,r] of RIDES.entries()) {
    await press(String(i+1));
    await p.waitForFunction(id => __r.sim.ride.id === id, r.id);
    assert.equal(await ride(), r.id);
  }
  await press('3');
  await press('h');
  assert.equal(await p.locator('#free').isVisible(), false);
  await press('h');
  assert.ok(await p.locator('#free').isVisible());
  await press('Tab');
  await look(false);
  assert.ok(await p.locator('#tuner').isVisible());
  await group('Mouse');
  await click('[data-stride-preset]');
  assert.equal(await value('body'), .635);
  assert.equal(await value('steps'), .482);
  assert.equal(await value('motion'), 2);
  await edit('body', .764);
  await p.locator('[data-num=body]').focus();
  await key.type('.523');
  await press('Escape');
  assert.equal(await value('body'), .764);
  assert.equal(await ride(), RIDES[2].id);
  const rail = await p.locator('[data-range=body]').boundingBox();
  const drag = async fine => {
    await p.mouse.move(rail.x + rail.width * .5, rail.y + rail.height * .5);
    if (fine) await key.down('Shift');
    await p.mouse.down();
    await p.mouse.move(rail.x + rail.width * .7, rail.y + rail.height * .5, { steps: 5 });
    await p.mouse.up();
    if (fine) await key.up('Shift');
  };
  await drag(true);
  assert.ok(Math.abs(await value('body') - .795) < .005, 'shift-drag nudges the value');
  await drag(false);
  assert.ok(Math.abs(await value('body') - 1.06) < .025);
  await click('[data-reset=body]');
  assert.equal(await value('body'), 1);
  await edit('body', .635);
  await group('Speed');
  await click('[data-scope=speed]');
  await edit('speed', 444);
  await press('4');
  assert.equal(await value('speed'), 370);
  await press('3');
  assert.equal(await value('speed'), 444);
  await group('Changed');
  assert.equal(await p.locator('[data-row]').count(), 4);
  await click('[data-save]');
  assert.equal(await p.evaluate(() => __r.tuning.dirty), false);
  await key.down('w');
  await tick(13);
  await key.up('w');
  assert.ok((await gauge()).speed > 100, 'driving stays live while tuning');
  await press('Tab');
  await look(true);
  await press('m');
  await state('map');
  await look(false);
  await press('m');
  await state('play');
  await look(true);
  await press('Escape');
  await look(false);
  await state('play');
  await click('[data-tool=map]');
  assert.equal(await p.locator('.floorPlan .pin').count(), 12);
  await p.locator('.floorPlan [data-v="4"]').hover();
  assert.ok(await p.locator('.stationList [data-v="4"].linked').isVisible());
  await click('[data-a=pin][data-v="4"]');
  await state('play');
  await key.down('q');
  await key.down('e');
  await tick(79);
  await key.up('q');
  await key.up('e');
  await tick();
  assert.equal(await p.evaluate(() => __r.sim.rung.has(3)), true);
  await press('r');
  await p.waitForFunction(() => __r.sim.station === 0);
  await tick();
  assert.equal(await p.evaluate(() => __r.sim.rung.size), 0);
  await key.down('Space');
  await tick(24);
  assert.equal((await gauge()).charge, 100);
  assert.equal((await gauge()).height, 0);
  await key.up('Space');
  await tick(14);
  assert.ok((await gauge()).height > 95);
  await tick(24);
  assert.equal((await gauge()).jump, 102);
  await look(true);
  await p.evaluate(() => document.exitPointerLock()); // Browser-controlled unlock.
  await look(false);
  const angle = await p.evaluate(() => __r.cam.oy);
  await p.mouse.move(280,315);
  assert.equal(await p.evaluate(() => __r.cam.oy), angle, 'free cursor does not rotate the camera');
  await p.mouse.click(280,315);
  await look(true);
  await p.mouse.move(456,337, { steps: 4 });
  await tick(6);
  assert.ok(await p.evaluate(() => __r.sim.lookYaw > .9 && __r.cam.op > .05), 'look without holding a mouse button');
  assert.match(await p.locator('#lookGuide').textContent(), /Click \/ Esc Show cursor/);
  await p.mouse.click(456,337);
  await look(false);
  await tick();
  await state('play');
  assert.equal(await p.locator('#lookGuide').textContent(), 'Click Look');
  const releasedAngle = await p.evaluate(() => __r.cam.oy);
  await p.mouse.move(320,315);
  assert.equal(await p.evaluate(() => __r.cam.oy), releasedAngle, 'click releases mouse look without pausing');
  await p.mouse.click(320,315);
  await look(true);
  await press('c');
  await tick(12);
  assert.ok(await p.evaluate(() => Math.abs(__r.sim.lookYaw) < .02));
  await press('Escape');
  await look(false);
  await state('play');
  await press('Escape');
  await state('pause');
  const clock = await p.evaluate(() => __r.sim.t);
  await click('.pauseHeading #fullscreen');
  await checkFullscreen(p, true);
  await tick(5);
  assert.equal(await p.evaluate(() => __r.sim.t), clock);
  await click('[data-a=levels]');
  await click('[data-a=closeLevels]');
  await state('pause');
  await click('[data-a=levels]');
  await click('.lv [data-v="0"]');
  await state('play');
  await tick(3);
  assert.equal(await p.evaluate(() => __r.sky.sun.shadow.map.width), 4096);
  assert.ok(await p.evaluate(() => !__r.audio.bed && !__r.audio.wheel && __r.sky.pendants.every(l => !l.visible)),
    'course audio and shadows replace the hall');
  assert.ok(await p.locator('#hud').isVisible());
  assert.equal(await p.locator('#free').isVisible(), false);
  await checkFullscreen(p, true);
  await look(true);
  await p.mouse.click(320,315);
  await look(false);
  await checkFullscreen(p, true);
  await p.mouse.click(320,315);
  await look(true);
  await press('Escape');
  await look(false);
  await state('play');
  await click('#hud #fullscreen');
  await checkFullscreen(p, false);
  await press('f');
  await checkFullscreen(p, true);
  await press('Escape');
  await click('.pauseHeading #fullscreen');
  await checkFullscreen(p, false);
  await click('[data-a=home]');
  await state('title');
  await tick(3);
  assert.ok(await p.evaluate(() => !__r.sky.sun.castShadow &&
    __r.sky.pendants.every(l => l.castShadow && l.visible && (!l.intensity || l.shadow.map?.width === 1280))),
    'the hall restores its own pendant shadows');
  assert.equal(await ride(), RIDES[2].id);
  await open(p,'&tune');
  assert.ok(await p.locator('#tuner').isVisible());
  assert.equal(await ride(), RIDES[2].id);
  assert.equal(await value('speed'), 444);
  assert.equal(await value('steps'), .482);
  await click('[data-reset-all]');
  assert.equal(await value('speed'), 370);
  assert.equal(await value('body'), 1);
  await click('[data-save]');
  assert.equal(await p.evaluate(() => __r.R.getContext().getError()), 0);
  await p.close();
  console.log('Desktop · fullscreen, click to toggle mouse look, Esc release, rides, live tuning, profile reload, driving, bells, jump and courses passed');
}

async function touch() {
  const p = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  watch(p);
  await open(p,'&hall&ride=3');
  const tick = (n = 1) => p.evaluate(n => { for (let i = 0; i < n; i++) __r.tick(1/30); },n);
  const tap = q => p.locator(q).tap();
  const target = await p.locator('#tools #fullscreen').boundingBox();
  assert.ok(target.width >= 44 && target.height >= 44);
  await tap('#tools #fullscreen');
  await checkFullscreen(p, true);
  const session = await p.context().newCDPSession(p);
  const touch = (type, x, y) => session.send('Input.dispatchTouchEvent', { type,
    touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 310, 620);
  await tick(23);
  assert.equal(await p.evaluate(() => __r.sim.telemetry().charge), 100);
  await touch('touchEnd');
  await tick(14);
  assert.ok(await p.evaluate(() => __r.sim.telemetry().height > 90));
  await tick(24);
  await touch('touchStart', 75, 526);
  await touch('touchMove', 75, 419);
  await tick(12);
  await touch('touchEnd');
  assert.ok(await p.evaluate(() => __r.sim.pl.speed > 3));
  await touch('touchStart', 215, 205);
  await touch('touchMove', 325, 205);
  await touch('touchEnd');
  await tick(9);
  assert.ok(await p.evaluate(() => __r.sim.lookYaw > .5));
  await tap('[data-tool=tune]');
  await tap('.rides [data-ride="4"]');
  await p.waitForFunction(() => __r.sim.ride.id === 'wheel');
  await tick(19);
  const fits = await p.evaluate(() => {
    const rect = __r.panel.el.getBoundingClientRect();
    const hub = __r.sim.pl.p.clone().project(__r.cam.c);
    const y = (1 - hub.y) * innerHeight / 2;
    return y > 0 && y < rect.y && rect.bottom <= innerHeight && rect.right <= innerWidth;
  });
  assert.ok(fits, 'the rider remains above the phone panel');
  await p.setViewportSize({ width: 812, height: 375 });
  await p.waitForFunction(() => innerWidth === 812);
  await tick(14);
  const landscape = await p.evaluate(() => {
    const rect = __r.panel.el.getBoundingClientRect();
    const settings = __r.panel.settings.getBoundingClientRect();
    return rect.left > innerWidth * .45 && settings.height > 100 && rect.bottom <= innerHeight;
  });
  assert.ok(landscape);
  await tap('[data-close]');
  await checkFullscreen(p, true);
  await tap('#tools #fullscreen');
  await checkFullscreen(p, false);
  await tap('[data-tool=map]');
  assert.equal(await p.locator('.floorPlan').isVisible(), false);
  await tap('[data-a=station][data-v="1"]');
  assert.ok(await p.evaluate(() => __r.sim.station === 1));
  await p.setViewportSize({ width: 320, height: 568 });
  await p.evaluate(() => __r.jump(0));
  await tick();
  assert.ok(await p.evaluate(() => {
    const [count, clock, expand, pause] = ['count', 'clock', 'fullscreen', 'pause']
      .map(id => document.getElementById(id).getBoundingClientRect());
    return count.right < clock.left && clock.right < expand.left && expand.right < pause.left && pause.right <= innerWidth;
  }), 'the timer and both controls fit on a narrow phone');
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'standalone', { value: false });
    document.documentElement.requestFullscreen = () => Promise.reject(new TypeError('denied'));
  });
  await tap('#hud #fullscreen');
  await p.getByRole('status').filter({ hasText: 'Add to Home Screen' }).waitFor();
  await checkFullscreen(p, false);
  assert.equal(await p.evaluate(() => __r.state), 'play');
  await p.close();
  console.log('Touch · fullscreen, fallback, jump, steering, orbit, tuning, station picker and both orientations passed');
}
try {
  if (web) {
    const { checkPages, preview } = await import('./check-pages.mjs');
    if (process.argv[3]) base = new URL('/', process.argv[3]).href;
    else ({ server, base } = await preview());
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 960, height: 600 } });
    watch(page);
    await checkPages(page, base);
    await checkLoader(browser, base);
  } else await offline();
  const ipad = await browser.newPage({ locale: 'zh-CN', hasTouch:true, isMobile:true, viewport:{width:820,height:1024} });
  watch(ipad);
  await checkLanguageAndAudio(ipad, open);
  const pad = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 720 } });
  watch(pad);
  await checkController(pad, open);
  await desktop();
  await touch();
  assert.deepEqual(errors, []);
} finally {
  if (errors.length) console.error(errors);
  server?.close();
  await browser.close();
}
