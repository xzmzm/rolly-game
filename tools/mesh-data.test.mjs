import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshData, unpack } from '../src/render/meshData.js';
import { packModels } from './pages.mjs';

const raw = readFileSync(new URL('../assets/meshes.bin', import.meta.url));
const layout = JSON.parse(readFileSync(new URL('../assets/meshes.json', import.meta.url)));
const source = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
const cat = ['cat', 'paw'], core = ['mouse', 'collar'];

test('independently loaded model packs restore the exact original GPU data', () => {
  const result = new ArrayBuffer(raw.length);
  for (const names of [core, ['wheel'], ['wedge'], cat]) {
    const packed = packModels(source, layout, names);
    const bytes = gunzipSync(packed);
    if (names === core) assert.ok(packed.length < 150000, 'first-visit mesh budget');
    unpack(bytes, result, layout, names);
    assert.throws(() => unpack(bytes.subarray(1), new ArrayBuffer(raw.length), layout, names), /Truncated/);
  }
  assert.ok(raw.equals(Buffer.from(result)));

  // Snapshot of the six baked models before the surface-grid conversion.
  // Includes index order and winding as well as all vertex attributes.
  const models = new MeshData(new Uint8Array(result), layout);
  const hash = createHash('sha256');
  for (const [name, h] of Object.entries(layout)) {
    const indices = models.index(name);
    assert.equal(models.index(name), indices, 'reuse the index buffer for ghosts');
    assert.equal(indices.length, h.faces * 6);
    for (const key of ['p', 'n', 'c', 'i', 'j', 'w']) {
      if (key === 'i') hash.update(indices);
      else if (h[key]) {
        const [start, count] = h[key];
        hash.update(new Uint8Array(result, start, count * (key === 'p' ? 2 : 1)));
      }
    }
  }
  assert.equal(hash.digest('hex'), 'e1c321fd1195a4e98abd20570942b90fbfb9d923cc91e16ca65c0e53c1cf9348');
});

test('an incomplete or mismatched surface is rejected before rendering', () => {
  const bytes = new Uint8Array(source.slice(0));
  const models = new MeshData(bytes, layout);
  const start = layout.mouse.runs[0];
  bytes[start]--;
  assert.throws(() => models.index('mouse'), /Invalid surface grid/);
  bytes[start]++;
  const invalid = new MeshData(bytes, { mouse: { ...layout.mouse, faces: 1 } });
  assert.throws(() => invalid.index('mouse'), /does not match/);
});

test('a shared download retries after an error and only decodes once', async t => {
  const url = '/assets/cat.bin';
  const packed = packModels(source, layout, cat);
  const data = new MeshData({ size: raw.length, packs: { cat: { url, names: cat } } }, layout);
  let count = 0;
  t.mock.method(globalThis, 'fetch', async target => {
    assert.equal(target, url);
    if (++count === 1) return new Response(null, { status: 404 });
    if (count === 2) return new Response(null, { status: 522 });
    return new Response(packed);
  });
  await assert.rejects(data.load('cat'), /404/);
  assert.equal(count, 1);
  const pending = data.load('cat');
  assert.equal(pending, data.load('cat'));
  await pending;
  const offset = layout.cat.p[0];
  assert.ok(raw.subarray(offset).equals(Buffer.from(data.buffer, offset)));
  assert.equal(data.load('cat'), undefined);
  assert.equal(count, 3);
});

test('standalone meshes are available synchronously without requests', () => {
  const data = new MeshData(new Uint8Array(source), layout);
  assert.equal(data.load('core'), undefined);
  assert.equal(data.load('cat'), undefined);
  assert.equal(data.buffer, source);
});
