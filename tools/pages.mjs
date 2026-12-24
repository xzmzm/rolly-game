// Build a static Pages release from source. Never upload the workspace or
// the general dist directory, which can also contain local gameplay videos.
import { build, transform } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { pageTemplate } from './build.mjs';
import { rideIcon } from '../src/icons.js';
import { attributes } from '../src/render/meshData.js';
import { INFO } from '../src/sim/catalog.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(join(root, file));
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 16);

export function packModels(buffer, layout, names) {
  const parts = [];
  for (const [array, stride, kind] of attributes(buffer, layout, names)) {
    // Vertex coordinates are interleaved in the GPU buffer. Grouping the
    // low and high bytes of each component's deltas makes them compressible.
    const bytes = Buffer.alloc(array.byteLength);
    let pos = 0;
    for (let c = 0; c < stride; c++) {
      let previous = 0;
      for (let i = c; i < array.length; i += stride) {
        let value = array[i];
        // Adjacent colour channels are close. The four skin weights sum
        // to 255, so replace the largest weight with that predictable sum.
        if (kind === 'c' && (c === 1 || c === 2)) value -= array[i-1];
        if (kind === 'w' && c === 0) value += array[i+1] + array[i+2] + array[i+3];
        const delta = value - previous;
        for (let j = 0; j < array.BYTES_PER_ELEMENT; j++) {
          bytes[pos + j * array.length] = delta >>> (j * 8);
        }
        if (kind !== 'runs' && kind !== 'j') previous = value;
        pos++;
      }
    }
    parts.push(bytes);
  }
  return gzipSync(Buffer.concat(parts), { level: 9 });
}

function mp3(dir, input, bitrate) {
  // FFmpeg needs seekable output to save encoder delay and padding. Otherwise
  // the music loop and the boundaries of the 300 ms squeaks would drift.
  const file = join(dir, input + '.mp3');
  execFileSync('ffmpeg', [
    '-n', '-nostdin', '-v', 'error', '-i', join(root, 'assets/audio', input),
    '-map_metadata', '-1', '-ar', '32000', '-codec:a', 'libmp3lame', '-b:a', bitrate, file,
  ]);
  return readFileSync(file);
}

export async function buildPages() {
  const output = new Map();
  function asset(name, ext, bytes) {
    const path = 'assets/' + name + '-' + hash(bytes) + '.' + ext;
    output.set(path, bytes);
    return '/' + path;
  }

  const source = read('assets/meshes.bin');
  const buffer = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
  const layout = JSON.parse(read('assets/meshes.json'));
  const packs = {};
  for (const [key, names] of Object.entries({ core: ['mouse', 'collar'], wheel: ['wheel'], wedge: ['wedge'], cat: ['cat', 'paw'] })) {
    packs[key] = { names, url: asset(key, 'bin', packModels(buffer, layout, names)) };
  }
  const audio = execFileSync('mktemp', ['-d', join(tmpdir(), 'rolly-audio.XXXXXXXX')], { encoding: 'utf8' }).trim();
  const manifest = {
    'meshes.bin': { size: buffer.byteLength, packs },
    'lantern.mp3': asset('lantern', 'mp3', mp3(audio, 'lantern.mp3', '64k')),
    'mouse.wav': asset('mouse', 'mp3', mp3(audio, 'mouse.wav', '56k')),
    'tread.mp3': asset('tread', 'mp3', read('assets/audio/tread.mp3')),
  };

  const js = await build({
    absWorkingDir: root, entryPoints: { rolly: 'src/main.js' },
    // A second entry makes the tree-shaken engine a reusable shared chunk.
    // Only the game entry and its dependencies are published.
    stdin: { contents: 'export { WebGLRenderer } from "three"', resolveDir: root },
    entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', outdir: 'assets',
    format: 'esm', target: 'es2022', splitting: true, bundle: true, write: false,
    minify: true, legalComments: 'none', metafile: true,
    plugins: [{
      name: 'cdn-assets',
      setup(b) {
        b.onLoad({ filter: /\/sim\/catalog\.js$/ }, () => ({
          contents: 'export const INFO = ' + JSON.stringify(INFO),
        }));
        b.onLoad({ filter: /\.(bin|mp3|wav)$/ }, ({ path }) => {
          const item = manifest[basename(path)];
          if (!item) throw new Error('Unknown game asset ' + path);
          return { contents: JSON.stringify(item), loader: 'json' };
        });
      },
    }],
  });
  const outputs = Object.entries(js.metafile.outputs);
  const [entry, meta] = outputs.find(([, m]) => m.entryPoint === 'src/main.js');
  const imports = meta.imports.filter(m => m.kind === 'import-statement').map(m => m.path);
  for (const file of js.outputFiles) {
    const key = 'assets/' + basename(file.path);
    if (!key.startsWith('assets/stdin-')) output.set(key, file.contents);
  }

  const display = asset('display', 'woff2', read('assets/fonts/display.woff2'));
  const text = asset('text', 'woff2', read('assets/fonts/text.woff2'));
  const styles = ['style', 'hall', 'tuner'].map(s => read('src/' + s + '.css')).join('\n')
    .replace('$DISPLAY', display).replace('$TEXT', text);
  const css = await transform(styles, { loader: 'css', minify: true, legalComments: 'none' });
  const sheet = asset('rolly', 'css', css.code);
  const icon = asset('cheese', 'svg', rideIcon(4).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const head = [
    '<meta name="theme-color" content="#211611">',
    '<link rel="icon" type="image/svg+xml" href="' + icon + '">',
    '<link rel="preload" as="style" href="' + sheet + '">',
    ...[display, text].map(url => '<link rel="preload" as="font" type="font/woff2" href="' + url + '" crossorigin>'),
    '<link rel="preload" as="fetch" href="' + packs.core.url + '" crossorigin>',
    ...imports.map(path => '<link rel="modulepreload" href="/' + path + '">'),
  ];
  const html = (await pageTemplate()).replace('<!--HEAD-->', head.join('\n'))
    .replace('<style>/*CSS*/</style>', '<link rel="stylesheet" href="' + sheet + '" onerror="rollyLoader.fail()">')
    .replace('<script>/*JS*/</script>', '<script type="module" src="/' + entry + '" onerror="rollyLoader.fail()"></script>').replace(/>\s+</g, '><');
  output.set('index.html', html);
  output.set('404.html', '<!doctype html><title>Rolly</title><a href="/">Play Rolly</a>');
  output.set('_headers', read('tools/pages-headers.txt'));
  return output;
}

export function writeRelease(files) {
  const key = hash([...files].map(([name, bytes]) => name + ':' + hash(bytes)).sort().join('\n'));
  const folder = join(root, 'dist/pages', key);
  mkdirSync(join(folder, 'assets'), { recursive: true });
  for (const [path, bytes] of files) writeFileSync(join(folder, path), bytes);
  for (const item of readdirSync(folder, { recursive: true })) {
    if (item !== 'assets' && !files.has(item)) throw new Error('Unexpected file in release: ' + item);
  }
  return folder;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const deploy = process.argv.includes('--deploy');
  const project = process.env.CLOUDFLARE_PAGES_PROJECT?.trim();
  if (deploy && !project) throw new Error('Set CLOUDFLARE_PAGES_PROJECT to your Pages project name before deploying.');
  const files = await buildPages(), folder = writeRelease(files);
  for (const [name, data] of files) console.log(String(Buffer.byteLength(data)).padStart(9), name);
  console.log('Pages release', folder);
  if (deploy) {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    execFileSync('wrangler', ['pages', 'deploy', folder, '--project-name', project,
      '--branch', 'main', '--commit-hash', commit], { cwd: root, stdio: 'inherit' });
  }
}
