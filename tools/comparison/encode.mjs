import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { shots, fps, frames } from './shots.mjs';

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-n', ...args.map(String)], { stdio: 'inherit' });
const series = (dir, ext) => join(dir, '%04d.' + ext);
const seconds = frames / fps;

// Only the middle of the gameplay viewport is needed. Leave the presenter,
// chat, subtitles and the entire reference soundtrack out of the export.
export function reference(input, dir) {
  mkdirSync(dir);
  let n = 0;
  for (const shot of shots) {
    ffmpeg('-threads', 4, '-ss', shot.ref, '-i', input, '-map', '0:v:0',
      '-vf', 'fps=' + fps + ',scale=1920:1080,crop=960:912:480:0',
      '-frames:v', shot.length, '-q:v', 2, '-start_number', n, series(dir, 'jpg'));
    n += shot.length;
  }
}

export function chapters(dir) {
  let n = 0;
  const file = join(dir, 'chapters.txt');
  const data = shots.map(s => {
    const start = n;
    n += s.length;
    return `[CHAPTER]\nTIMEBASE=1/${fps}\nSTART=${start}\nEND=${n}\ntitle=${s.title}\n`;
  });
  writeFileSync(file, ';FFMETADATA1\n' + data.join(''));
  return file;
}

// Keep both views at the same pixel scale. The browser's JPEGs use full
// range BT.601 and the bars are RGB. Convert all three to the output space.
const convert = 'scale=iw:ih:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1';
const panel = x => 'crop=928:900:' + x + ':0,' + convert + ',pad=944:900:8:0:color=0x171311';
const pair = [
  '[0:v]' + panel(16) + '[l]',
  '[1:v]' + panel(496) + '[r]',
  '[l][r]hstack,pad=1920:900:16:0:color=0x171311[view]',
  '[2:v]scale=1920:180:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,split[h][f]',
  '[h]crop=1920:90:0:0[top]', '[f]crop=1920:90:0:90[bottom]',
  '[top][view][bottom]vstack=inputs=3[v]',
].join(';');

export function encode({ game, ref, bars, metadata, output }) {
  console.log('Encoding', output);
  const pictures = (dir, ext = 'jpg') => ['-threads', 2, '-framerate', fps, '-start_number', 0, '-i', series(dir, ext)];
  const video = ref ? [...pictures(ref), ...pictures(game), ...pictures(bars, 'png')] : pictures(game);
  const sound = ref ? 3 : 1;
  const mix = 'volume=10dB,afade=t=in:d=0.035,afade=t=out:st=' + (seconds - .35) + ':d=0.35';
  ffmpeg(...video, '-f', 'f32le', '-ar', 48000, '-ac', 2, '-i', join(game, 'sound.pcm'),
    '-f', 'ffmetadata', '-i', metadata, '-filter_complex_threads', 3,
    '-filter_complex', ref ? pair : '[0:v]' + convert + '[v]',
    '-map', '[v]', '-map', sound + ':a', '-map_chapters', sound + 1, '-t', seconds,
    '-c:v', 'libx264', '-threads', 4, '-preset', 'fast', '-crf', 17, '-g', fps, '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-colorspace', 'bt709', '-color_trc', 'bt709',
    '-af', mix, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', output);
}
