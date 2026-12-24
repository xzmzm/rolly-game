import assert from 'node:assert/strict';

// Poll a standard-mapping pad through the same path as a physical controller.
// Include a vacant slot so the controller needn't be the first one connected.
export function installPad() {
  const pad = { index: 1, axes: [0,0,0,0], buttons: [] };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [null, pad] });
  window.padFrame = (button, axes = [0,0,0,0]) => {
    pad.buttons = Array.from({length: 16}, (_, i) => ({ pressed: i === button }));
    pad.axes = axes;
    __r.tick(1/30);
  };
}

export async function checkController(p, open) {
  await p.addInitScript(installPad);
  const A = 0, B = 1, X = 2, LB = 4, RB = 5, select = 8, start = 9, up = 12, down = 13, left = 14, right = 15;
  const press = (...buttons) => p.evaluate(buttons => {
    for (const b of buttons) { padFrame(b); padFrame(); }
  }, buttons);
  const frame = (button, axes) => p.evaluate(([b,a]) => padFrame(b,a), [button, axes]);
  const focus = async selector => assert.ok(await p.evaluate(s => document.activeElement.matches(s), selector), selector);
  const state = name => p.waitForFunction(s => __r.state === s, name);
  const ride = i => p.waitForFunction(i => __r.tuning.ride === i, i);
  const cycleHint = async () => assert.equal(await p.locator('.padHints span').filter({ hasText: 'Next ride' }).locator('kbd').innerText(), 'X');
  await open(p);
  await press(up);
  await focus('[data-language]');
  for (const id of ['en','zh-Hans','zh-Hant','auto']) {
    await press(A);
    await p.waitForFunction(id => localStorage.getItem('rolly.language') === id, id);
    await focus('[data-language]');
    assert.equal(await p.locator('[data-language]').inputValue(), id);
  }
  await press(down);
  await focus('.mainPlay');
  await press(down);
  await focus('[data-a=levels]');
  await frame(null, [1,0,0,0]);
  await focus('[data-a=garage]');
  await press(A, right, A);
  await ride(1);
  await focus('[data-a=equip][data-v="1"]');
  await press(down, A, right);
  await focus('[data-a=wheel]:enabled');
  await press(B, B);
  await focus('[data-a=garage]');
  await press(up);
  await frame(A);
  await state('play');
  await frame(A);
  assert.ok(await p.evaluate(() => !__r.sim.pl.charging && !__r.input.looking));
  await frame();
  const guide = () => p.locator('#guide').innerText();
  assert.match(await guide(), /Right stick/);
  assert.doesNotMatch(await guide(), /WASD|Space|Tab|mouse/i);
  await p.keyboard.press('c');
  await frame();
  assert.match(await guide(), /WASD/);
  await frame(X);
  await frame(X);
  await ride(2);
  await frame();
  for (const i of [3,4,0]) { await press(X); await ride(i); }

  await press(select, A, down);
  await focus('[data-range=body]');
  await press(right);
  assert.ok(await p.evaluate(() => __r.tuning.values.body > 1 && __r.sim.pl.speed === 0));
  await press(X);
  await ride(1);
  await focus('[data-range=body]');
  await press(B, start, down, down, down, right);
  await cycleHint();
  await focus('[data-s=mv]');
  assert.equal(await p.locator('[data-s=mv]').inputValue(), '0.55');
  await press(down, left);
  assert.equal(await p.locator('[data-s=sv]').inputValue(), '0.75');
  await press(B, start, down, right, A, down, right);
  await focus('[data-a=station][data-v="2"]');
  assert.ok(await p.locator('.floorPlan .pin.linked[data-v="2"]').isVisible());
  await press(A);
  assert.ok(await p.evaluate(() => __r.state === 'play' && __r.sim.station === 2));

  await press(start, down, down, down, down, down, A, down, right);
  await focus('.lv [data-v="4"]');
  await press(B);
  await focus('[data-a=levels]');
  await press(A, A);
  await state('play');
  await frame();
  const hint = () => p.locator('#hint kbd').allTextContents();
  assert.deepEqual(await hint(), ['Left stick up']);
  await p.keyboard.press('c');
  await frame();
  assert.deepEqual(await hint(), ['W']);
  await frame(null, [0,0,1,0]);
  assert.deepEqual(await hint(), ['Left stick up']);
  assert.ok(await p.evaluate(() => __r.cam.oy < 0));
  // Exercise the real jump, steering, brake, double jump and drift signs.
  assert.deepEqual(await p.evaluate(() => {
    const {sim, ui} = __r, pos = sim.pl.p.clone();
    const labels = sim.level.hints.map(h => {
      sim.pl.p.copy(h.p);
      ui.tick(sim);
      return [...document.querySelectorAll('#hint kbd')].map(k => k.textContent);
    });
    sim.pl.p.copy(pos);
    ui.tick(sim);
    return labels;
  }), [['Left stick up'], ['A'], ['Left stick'], ['Left stick down'], ['A','A'], ['B']]);
  await frame(X);
  await frame(X);
  assert.ok(await p.evaluate(() => __r.tuning.ride === 2 && !__r.input.s.drift));
  await press(LB);
  assert.equal(await p.evaluate(() => __r.tuning.ride), 2);
  for (const button of [B, RB]) {
    await frame(button);
    assert.ok(await p.evaluate(() => __r.input.s.drift && __r.tuning.ride === 2));
    await frame();
  }
  await press(start);
  await cycleHint();
  await press(X);
  assert.ok(await p.evaluate(() => __r.state === 'pause' && __r.tuning.ride === 3));
  await frame(B);
  await frame(B);
  assert.ok(await p.evaluate(() => __r.state === 'play' && !__r.input.s.drift));
  await p.evaluate(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [] }); });
  await frame();
  assert.deepEqual(await hint(), ['W']);
  await p.close();
  console.log('Controller · menus, focus, tuning, ride cycle, stations, course camera and device-specific tips passed');
}
