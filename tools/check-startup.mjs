import assert from 'node:assert/strict';

// Pause the entry download before any game code runs. A real network error
// on this page is intentional, so watch only the retry for game errors.
export async function checkLoader(browser, url) {
  const p = await browser.newPage({ locale: 'zh-TW', viewport: { width: 390, height: 780 } });
  await p.clock.install();
  const pending = new Promise(resolve => {
    p.route('**/assets/rolly-*.js', route => resolve(route), { times: 1 });
  });
  await p.goto(url, { waitUntil: 'commit' });
  await p.locator('#loadTitle').filter({hasText: '遊戲載入中'}).waitFor();
  assert.equal(await p.locator('#loadCount').innerText(), '1 / 4');
  assert.equal(await p.evaluate(() => !!window.__r), false);
  assert.ok(await p.locator('#load').evaluate(n => n.getAnimations({subtree:true}).some(a => a.playState === 'running')));
  const route = await pending;
  await p.clock.fastForward(8000);
  assert.match(await p.locator('#loadNote').innerText(), /仍在載入/);
  assert.ok(await p.locator('#loadRetry').isHidden());
  await p.clock.fastForward(18000);
  assert.ok(await p.locator('#loadRetry').isVisible());
  await route.abort();
  await p.locator('#load.failed #loadRetry').waitFor();
  assert.ok(await p.locator('#loadStage').innerText().then(s => s.includes('網路')));
  await p.locator('#loadRetry').click();
  await p.locator('.mainPlay').waitFor({timeout:60000});
  await p.locator('#load').waitFor({state:'hidden'});
  assert.equal(await p.locator('html').getAttribute('lang'), 'zh-Hant');
  await p.close();
  console.log('Loading · first paint, slow download notice, localized network error and retry passed');
}

export async function checkLanguageAndAudio(p, open) {
  // Simulate the Macintosh-style identity exposed by iPad Safari. Use the
  // browser's real Web Audio context with a test double for session routing.
  await p.addInitScript(() => {
    Object.defineProperties(navigator, {
      platform: { value: 'MacIntel' },
      maxTouchPoints: { value: 5 },
      audioSession: { value: { type: 'auto' } },
    });
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function() {
      window.firstWake ??= navigator.userActivation.isActive;
      return resume.call(this);
    };
  });
  const tap = s => p.locator(s).tap();
  const select = async (id, expected = id) => {
    await p.locator('select[data-language]').selectOption(id);
    await p.waitForFunction(expected => document.documentElement.lang === expected, expected);
    assert.equal(await p.locator('select[data-language]').inputValue(), id);
  };
  await open(p);
  assert.equal(await p.locator('.venue').textContent(), '灯笼大厅');
  assert.equal(await p.locator('select[data-language]').inputValue(), 'auto');
  await select('en');
  await open(p);
  assert.equal(await p.locator('.venue').textContent(), 'Lantern Hall');
  await select('zh-Hant');
  assert.equal(await p.locator('.venue').textContent(), '燈籠大廳');
  await tap('.mainPlay');
  await p.waitForFunction(() => __r.state === 'play' && __r.audio.c.state === 'running');
  assert.ok(await p.evaluate(() => !__r.input.looking && !document.pointerLockElement));
  await p.evaluate(() => __r.audio.ready);
  assert.ok(await p.evaluate(() => firstWake && __r.audio.bed && __r.audio.chirps && navigator.audioSession.type === 'playback'));
  await p.evaluate(() => {
    const audio = __r.audio;
    window.meter = audio.c.createAnalyser();
    audio.out.connect(meter);
  });
  const audible = () => p.waitForFunction(() => {
    const samples = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    return samples.some(v => Math.abs(v) > .0001);
  });
  await audible();
  await p.evaluate(() => {
    __r.tuning.change('speed', 453);
    __r.act.station(3);
    __r.tick(1/60);
  });
  await tap('[data-tool=pause]');
  await p.waitForFunction(() => __r.audio.c.state === 'suspended');
  await select('auto', 'zh-Hans');
  assert.equal(await p.locator('.pauseHeading h2').textContent(), '已暂停');
  assert.ok(await p.evaluate(() => __r.sim.station === 3 && __r.tuning.values.speed === 453 &&
    __r.audio.c.state === 'suspended' && navigator.audioSession.type === 'auto'));
  await tap('[data-a=resume]');
  await p.waitForFunction(() => __r.audio.c.state === 'running');
  await p.evaluate(() => __r.audio.c.suspend());
  await tap('#c');
  await p.waitForFunction(() => __r.audio.c.state === 'running');
  await audible();
  await tap('[data-tool=tune]');
  await tap('[data-group=Jump]');
  assert.match(await p.locator('[data-row=jump]').innerText(), /跳跃力度/);
  await tap('[data-close]');
  await tap('[data-tool=map]');
  assert.match(await p.locator('.stationList').innerText(), /马卡龙阶梯/);
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'language', { value: 'zh-HK' });
    window.dispatchEvent(new Event('languagechange'));
  });
  await p.locator('.stationList').filter({ hasText: '馬卡龍階梯' }).waitFor();
  assert.equal(await p.evaluate(() => navigator.audioSession.type), 'auto');
  await p.close();
  console.log('Languages · both scripts, stored choice, live system changes, ride state and audio recovery passed');
}
