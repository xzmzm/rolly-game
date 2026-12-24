// Optional offline comparison tool. The reference and recordings stay out
// of the single-file game and each run gets its own output directory.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { accessSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { record } from './record.mjs';
import { fonts, labels } from './labels.mjs';
import { chapters, encode, reference } from './encode.mjs';
import { fps, frames, shots } from './shots.mjs';

export function review(output, previous) {
  let start = 0;
  const items = shots.map(({ title, length }) => {
    const shot = { title, start };
    start += length;
    return shot;
  });
  const data = JSON.stringify({ shots: items, fps, frames, previous });
  const page = readFileSync(new URL('review.html', import.meta.url), 'utf8')
    .replace('/* fonts */', () => fonts).replace('/* data */', () => data);
  writeFileSync(join(output, 'Rolly-review.html'), page);
}

async function main(input, old) {
  if (!input) throw new Error('Usage: npm run compare -- reference.mp4 [previous-build.html]');
  const file = resolve('Rolly.html');
  for (const path of [input, file, old].filter(Boolean)) accessSync(path);
  const tmp = parent => execFileSync('mktemp', ['-d', join(parent, 'rolly-compare.XXXXXXXX')], { encoding: 'utf8' }).trim();
  mkdirSync('dist', {recursive: true});
  const output = tmp(resolve('dist')), work = tmp(tmpdir());
  console.log('Working frames', work);
  const ref = join(work, 'ref'), game = join(work, 'game'), bars = join(work, 'bars');
  const before = join(work, 'previous'), beforeBars = join(work, 'old-bars');
  reference(resolve(input), ref);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
    '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling',
  ] });
  try {
    await record(browser, file, game);
    await labels(browser, bars, 'Current');
    if (old) {
      await record(browser, resolve(old), before);
      await labels(browser, beforeBars, 'Previous');
    }
  } finally {
    await browser.close();
  }
  const metadata = chapters(work);
  encode({ game, ref, bars, metadata, output: join(output, 'Rolly-comparison.mp4') });
  encode({ game, metadata, output: join(output, 'Rolly-ride.mp4') });
  if (old) encode({ game: before, ref, bars: beforeBars, metadata, output: join(output, 'Rolly-previous.mp4') });
  review(output, !!old);
  console.log('Open', join(output, 'Rolly-review.html'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(...process.argv.slice(2));
