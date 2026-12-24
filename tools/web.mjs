// The web version: a small page, plus scripts, models and fonts under names that contain a fingerprint of what
// is inside, so that a CDN and the browser may keep them for good. Everything goes to dist/web, and only that
// folder is ever published.   node tools/web.mjs [--serve] [--deploy]
import { build, transform } from 'esbuild'; import { createHash } from 'node:crypto'; import { gzipSync, brotliCompressSync } from 'node:zlib'; import { execFileSync } from 'node:child_process';
import { template } from './build.mjs';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, renameSync, existsSync } from 'node:fs'; import { createServer } from 'node:http'; import { extname, join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { tmpdir } from 'node:os';
const root = fileURLToPath(new URL('../', import.meta.url)), read = (p) => readFileSync(join(root, p)), print = (b) => createHash('sha256').update(b).digest('hex').slice(0, 12), out = join(root, 'dist/web');
export const PACKS = { core: ['mouse', 'collar', 'wheel', 'wedge'], cat: ['cat'], paw: ['paw'], house: ['catbody', 'dog', 'dogjaw', 'dogbody'] };

// the opposite of unpack() in src/render/models.js
export function pack(lists) { const all = []; for (const [a, n] of lists) { const S = a.BYTES_PER_ELEMENT, L = a.length, b = Buffer.alloc(L * S); let q = 0; for (let c = 0; c < n; c++) for (let i = c, last = 0; i < L; i += n, q++) { const d = a[i] - last; last = a[i]; for (let j = 0; j < S; j++) b[q + j * L] = d >>> (j * 8); } all.push(b); } return Buffer.concat(all); }

const models = async () => { // src/render/models.js, loaded without its models
  const r = await build({ entryPoints: [join(root, 'src/render/models.js')], bundle: true, write: false, format: 'esm', platform: 'node', define: { WEB: 'true' }, external: ['three/*'], plugins: [{ name: 'none', setup: (b) => b.onLoad({ filter: /\.bin$/ }, () => ({ contents: '{"size":0,"packs":{}}', loader: 'json' })) }] }); return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64')); };
export async function web() {
  const files = new Map(), put = (name, ext, b) => { const p = `assets/${name}-${print(b)}.${ext}`; files.set(p, Buffer.from(b)); return '/' + p; };
  const src = read('assets/meshes.bin'), buf = src.buffer.slice(src.byteOffset, src.byteOffset + src.length), head = JSON.parse(read('assets/meshes.json')), { lists, unpack } = await models(), back = new ArrayBuffer(buf.byteLength), packs = {};
  for (const [k, names] of Object.entries(PACKS)) { const raw = pack(lists(buf, head, names)); unpack(raw, back, head, names); packs[k] = { names, url: put(k, 'bin', gzipSync(raw, { level: 9 })) }; }
  for (const [k, names] of Object.entries(PACKS)) { const x = [...lists(buf, head, names)], y = [...lists(back, head, names)]; if (!x.every(([a], i) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(y[i][0].buffer, y[i][0].byteOffset, y[i][0].byteLength)) === 0)) throw new Error(`the ${k} models do not survive packing`); }
  if (Object.values(PACKS).flat().sort().join() !== Object.keys(head).sort().join()) throw new Error('a model is in no pack');

  // a second entry point that only wants three.js puts it in a file of its own, which stays the same when the game changes
  const js = await build({ absWorkingDir: root, entryPoints: { rolly: 'src/main.js' }, stdin: { contents: 'export { WebGLRenderer } from "three"', resolveDir: root }, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', outdir: 'assets', format: 'esm', target: 'es2022', splitting: true, bundle: true, write: false, minify: true, metafile: true, legalComments: 'none', define: { WEB: 'true' }, logLevel: 'error',
    plugins: [{ name: 'packs', setup: (b) => b.onLoad({ filter: /\.bin$/ }, () => ({ contents: JSON.stringify({ size: buf.byteLength, packs }), loader: 'json' })) }] });
  const made = js.metafile.outputs, entry = Object.keys(made).find((k) => made[k].entryPoint === 'src/main.js'), need = new Set(), walk = (k) => { for (const i of made[k].imports) if (i.kind === 'import-statement' && !need.has(i.path)) { need.add(i.path); walk(i.path); } }; walk(entry);
  for (const f of js.outputFiles) { const k = 'assets/' + f.path.split('/').pop(); if (!k.startsWith('assets/stdin-')) files.set(k, Buffer.from(f.contents)); }

  const bowlby = put('bowlby', 'woff2', read('node_modules/@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2')), rubik = put('rubik', 'woff2', read('node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2'));
  const css = (await transform(read('src/style.css').toString().replace('$BOWLBY', bowlby).replace('$RUBIK', rubik), { loader: 'css', minify: true })).code.trim();
  const ahead = [...[bowlby, rubik].map((u) => `<link rel="preload" as="font" type="font/woff2" href="${u}" crossorigin>`), `<link rel="preload" as="fetch" href="${packs.core.url}" crossorigin>`, ...[...need].map((p) => `<link rel="modulepreload" href="/${p}">`)].join('\n');
  files.set('index.html', Buffer.from(template().replace('<!--HEAD-->', ahead + '\n').replace('/*CSS*/', () => css).replace('<script>/*JS*/</script>', `<script type="module" src="/${entry}" onerror="lost()"></script>`))); // the style is in the page, so the loading screen is there at once
  files.set('404.html', Buffer.from('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Rolly</title><p><a href="/">Play Rolly</a></p></html>\n'));
  files.set('_headers', Buffer.from('/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n')); return { files, first: ['index.html', entry, ...need, ...[bowlby, rubik, packs.core.url].map((u) => u.slice(1))] };
}

const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
export const serve = (files, port = 0) => new Promise((ok) => { const s = createServer((q, r) => { const k = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html', b = k !== '_headers' && files.get(k); if (!b) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[extname(k)] || 'application/octet-stream', 'cache-control': k.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }).end(b); }).listen(port, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}/` })); });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const deploy = process.argv.includes('--deploy');
  const worker = process.env.CLOUDFLARE_WORKER_NAME?.trim();
  if (deploy && !worker) throw new Error('Set CLOUDFLARE_WORKER_NAME to your Worker name before deploying.');
  const { files, first } = await web(), size = (k) => { const b = files.get(k); return /\.(js|html)$/.test(k) ? brotliCompressSync(b).length : b.length; }; for (const k of files.keys()) console.log(String(files.get(k).length).padStart(9), String(size(k)).padStart(8), first.includes(k) ? '*' : ' ', k); console.log(`${(first.reduce((n, k) => n + size(k), 0) / 1024).toFixed(0)} KB for the first visit (*), compressed`);
  const next = mkdtempSync(join(tmpdir(), 'rolly-web-')); for (const [k, b] of files) { mkdirSync(dirname(join(next, k)), { recursive: true }); writeFileSync(join(next, k), b); }
  mkdirSync(dirname(out), { recursive: true }); if (existsSync(out)) renameSync(out, mkdtempSync(join(tmpdir(), 'rolly-old-')) + '/web'); renameSync(next, out); console.log(out); // always a clean folder: nothing left over from an earlier build goes online
  if (process.argv.includes('--serve')) console.log((await serve(files, +process.env.PORT || 5189)).url);
  if (deploy) execFileSync('wrangler', ['deploy', '--name', worker], { cwd: root, stdio: 'inherit' });
}
