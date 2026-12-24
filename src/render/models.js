// The sculpted models. Rolly.html carries all of them; the web version (WEB, see tools/web.mjs) fetches them in
// packs when a place first needs one: 'core' for the title screen, then 'cat', 'paw' and 'house'.
import BIN from '../../assets/meshes.bin'; import HEAD from '../../assets/meshes.json';
export { HEAD };
export const buf = WEB ? new ArrayBuffer(BIN.size) : BIN.buffer.slice(BIN.byteOffset, BIN.byteOffset + BIN.byteLength);

// every number in a model, as [list, how many belong together]
export function* lists(buffer, head, names) {
  for (const name of names) for (const [k, n] of [['p', 3], ['n', 3], ['c', 4], ['i', 1], ['j', 4], ['w', 4]]) { const h = head[name][k]; if (h) yield [new (k === 'i' && head[name].p[1] / 3 >= 65536 ? Uint32Array : k === 'i' || k === 'p' ? Uint16Array : Uint8Array)(buffer, ...h), n]; }
}
// a pack holds differences, sorted by component and by byte: the same numbers, but they squeeze much better
export function unpack(bytes, buffer, head, names) {
  let at = 0; for (const [a, n] of lists(buffer, head, names)) { const S = a.BYTES_PER_ELEMENT, L = a.length; if (at + L * S > bytes.length) throw new Error('model data cut short'); let q = at; for (let c = 0; c < n; c++) for (let i = c, v = 0; i < L; i += n, q++) { for (let j = 0; j < S; j++) v += bytes[q + j * L] << (j * 8); a[i] = v; } at += L * S; }
  if (at !== bytes.length) throw new Error('model data too long');
}
const get = async (url) => { for (let k = 0; ; k++) { try { const r = await fetch(url); if (r.ok) return r; if (r.status < 500 || k > 1) throw new Error(`${url}: ${r.status}`); } catch (e) { if (k > 1) throw e; } await new Promise((r) => setTimeout(r, 400 * (k + 1))); } }; // a busy network gets two more chances
const have = {};
export const models = async (...packs) => {
  if (!WEB) return; await Promise.all(packs.map((k) => have[k] ??= (async () => {
    const r = await get(BIN.packs[k].url), raw = typeof DecompressionStream === 'function' ? new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : (await import('three/addons/libs/fflate.module.js')).gunzipSync(new Uint8Array(await r.arrayBuffer())); unpack(raw, buf, HEAD, BIN.packs[k].names);
  })().catch((e) => { delete have[k]; throw e; })));
};
