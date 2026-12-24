// Bundles everything into one self-contained HTML file.
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const at = (p) => new URL('../' + p, import.meta.url).pathname;

// Both builds carry their license notices even when distributed on their own.
export function template() {
  const notices = ['LICENSE', 'THIRD_PARTY_NOTICES.txt']
    .map(file => readFileSync(at(file), 'utf8').trim()).join('\n\n');
  return readFileSync(at('src/index.html'), 'utf8')
    .replace('<!--LICENSES-->', () => '<!--\n' + notices + '\n-->');
}

export async function bundle({ minify = true } = {}) {
  if (!existsSync(at('assets/meshes.bin'))) execFileSync('node', [at('tools/assets.mjs')], { stdio: 'inherit' });
  const r = await build({ entryPoints: [at('src/main.js')], bundle: true, minify, write: false, format: 'iife', target: 'es2022', loader: { '.bin': 'binary', '.woff2': 'dataurl', '.css': 'text' }, define: { WEB: 'false' }, legalComments: 'none', logLevel: 'error' });
  const font = (p) => 'data:font/woff2;base64,' + readFileSync(at('node_modules/' + p)).toString('base64');
  const css = readFileSync(at('src/style.css'), 'utf8').replace('$BOWLBY', font('@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2')).replace('$RUBIK', font('@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2'));
  return template().replace('<!--HEAD-->', '').replace('/*CSS*/', () => css).replace('/*JS*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const h = await bundle(); mkdirSync(at('dist'), { recursive: true }); writeFileSync(at('dist/index.html'), h); writeFileSync(at('Rolly.html'), h); console.log(`Rolly.html ${(h.length / 1e6).toFixed(2)} MB`); }
