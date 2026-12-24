// Bundles everything into one self-contained HTML file.
import { build, transform } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const at = (p) => new URL('../' + p, import.meta.url).pathname;

// Both builds carry their license notices even when distributed on their own.
export function template() {
  const notices = ['LICENSE', 'THIRD_PARTY_NOTICES.txt']
    .map(file => readFileSync(at(file), 'utf8').trim()).join('\n\n');
  return readFileSync(at('src/index.html'), 'utf8')
    .replace('<!--LICENSES-->', () => '<!--\n' + notices + '\n-->');
}

export async function pageTemplate() {
  const [css, js] = await Promise.all([
    transform(readFileSync(at('src/loading.css'), 'utf8'), { loader: 'css', minify: true }),
    build({ entryPoints: [at('src/loading.js')], bundle: true, minify: true, write: false, target: 'es2022' }),
  ]);
  return template()
    .replace('/*LOADING_STYLES*/', () => css.code)
    .replace('/*LOADING_SCRIPT*/', () => js.outputFiles[0].text);
}

export async function bundle({ minify = true } = {}) {
  if (!existsSync(at('assets/meshes.bin'))) execFileSync('node', [at('tools/assets.mjs')], { stdio: 'inherit' });
  const r = await build({ entryPoints: [at('src/main.js')], bundle: true, minify, write: false, format: 'iife', target: 'es2022', loader: { '.bin': 'binary', '.mp3': 'binary', '.wav': 'binary', '.woff2': 'dataurl', '.css': 'text' }, legalComments: 'none', logLevel: 'error' });
  const font = (name) => 'data:font/woff2;base64,' + readFileSync(at('assets/fonts/' + name + '.woff2')).toString('base64');
  const css = ['style', 'hall', 'tuner'].map((name) => readFileSync(at('src/' + name + '.css'), 'utf8')).join('\n')
    .replace('$DISPLAY', font('display')).replace('$TEXT', font('text'));
  return (await pageTemplate()).replace('<!--HEAD-->', '').replace('/*CSS*/', () => css).replace('/*JS*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const h = await bundle(); mkdirSync(at('dist'), { recursive: true }); writeFileSync(at('dist/index.html'), h); writeFileSync(at('Rolly.html'), h); console.log(`Rolly.html ${(h.length / 1e6).toFixed(2)} MB`); }
