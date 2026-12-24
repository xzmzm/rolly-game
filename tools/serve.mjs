// Rebuilds on each page load. PORT defaults to 5188.
import { createServer } from 'node:http'; import { bundle } from './build.mjs';
const port = +process.env.PORT || 5188;
createServer(async (q, r) => { if (q.url !== '/' && !q.url.startsWith('/?')) { r.writeHead(404).end(); return; } try { const h = await bundle({ minify: false }); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(h); } catch (e) { r.writeHead(500, { 'content-type': 'text/plain' }).end(String(e.message)); } }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
