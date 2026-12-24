import { fetchAsset } from '../fetchAsset.js';

// The web build stores deltas grouped by component and byte. The offline
// build already has the original typed arrays. Both use the same mesh layout.
export function* attributes(buffer, layout, names) {
  for (const name of names) {
    const h = layout[name];
    for (const [key, stride] of Object.entries({ p: 3, n: 3, c: 4, runs: 1, j: 4, w: 4 })) {
      if (!h[key]) continue;
      const Type = key === 'p' ? Uint16Array : Uint8Array;
      // Wheel colours are three independent skin masks. Other models use RGB.
      const kind = name === 'wheel' && key === 'c' ? 'mask' : key;
      yield [new Type(buffer, ...h[key]), stride, kind];
    }
  }
}

// Recreate just the triangle indices. The vertices, normals, colours and
// bone weights are baked at full precision and never estimated from the grid.
function surfaceIndices(buffer, h) {
  const [width, height, depth] = h.grid, slice = width * height;
  const signs = new Uint8Array(slice * depth);
  let pos = 0, inside = false;
  for (const run of new Uint8Array(buffer, ...h.runs)) {
    if (inside) signs.fill(1, pos, pos + run);
    pos += run;
    inside = !inside;
  }
  if (pos !== signs.length) throw new Error('Invalid surface grid');

  const count = h.p[1] / 3, Index = count < 65536 ? Uint16Array : Uint32Array;
  const id = new Index(signs.length), out = new Index(h.faces * 6);
  let vertex = 0, index = 0;
  function quad(a, b, c, d, inward) {
    out[index++] = a; out[index++] = inward ? c : b; out[index++] = inward ? b : c;
    out[index++] = a; out[index++] = inward ? d : c; out[index++] = inward ? c : d;
  }
  // The bake visits cells in x, y, z order. Each mixed cell has one vertex.
  // Crossings along the three axes join four cells already visited here.
  for (let z = 0; z < depth - 1; z++) for (let y = 0; y < height - 1; y++) {
    for (let x = 0, p = z * slice + y * width; x < width - 1; x++, p++) {
      const s = signs[p], up = p + width, back = p + slice;
      if (s === signs[p+1] && s === signs[up] && s === signs[up+1] &&
          s === signs[back] && s === signs[back+1] &&
          s === signs[back+width] && s === signs[back+width+1]) continue;
      const c = id[p] = vertex++;
      if (!x || !y || !z) continue;
      if (s !== signs[p+1]) quad(id[p-width-slice], id[p-slice], c, id[p-width], !s);
      if (s !== signs[up]) quad(id[p-1-slice], id[p-1], c, id[p-slice], !s);
      if (s !== signs[back]) quad(id[p-1-width], id[p-width], c, id[p-1], !s);
    }
  }
  if (index !== out.length || vertex !== count) throw new Error('Model does not match surface grid');
  return out;
}

export function unpack(bytes, buffer, layout, names) {
  let pos = 0;
  for (const [array, stride, kind] of attributes(buffer, layout, names)) {
    if (pos + array.byteLength > bytes.length) throw new Error('Truncated model data');
    for (let c = 0; c < stride; c++) {
      let value = 0;
      for (let i = c; i < array.length; i += stride) {
        // High bytes live in subsequent planes. Integer overflow wraps in
        // the same typed array used for the original vertex attributes.
        if (kind === 'runs' || kind === 'j') value = 0;
        for (let j = 0; j < array.BYTES_PER_ELEMENT; j++) {
          value += bytes[pos + j * array.length] << (j * 8);
        }
        array[i] = value;
        pos++;
      }
    }
    if (kind === 'c') for (let i = 0; i < array.length; i += 4) {
      array[i+1] += array[i];
      array[i+2] += array[i+1];
    }
    if (kind === 'w') for (let i = 0; i < array.length; i += 4) {
      array[i] -= array[i+1] + array[i+2] + array[i+3];
    }
    pos += array.byteLength - array.length;
  }
  if (pos !== bytes.length) throw new Error('Unexpected model data');
}

export class MeshData {
  constructor(source, layout) {
    this.layout = layout;
    this.indices = {};
    if (ArrayBuffer.isView(source)) {
      this.buffer = source.byteOffset ? source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength) : source.buffer;
      return;
    }
    this.packs = {};
    for (const [key, pack] of Object.entries(source.packs)) this.packs[key] = { ...pack };
    this.buffer = new ArrayBuffer(source.size);
  }

  index(name) {
    return this.indices[name] ??= surfaceIndices(this.buffer, this.layout[name]);
  }

  // Already decoded packs and the standalone game are synchronous.
  load(key) {
    const pack = this.packs?.[key];
    if (!pack || pack.loaded) return;
    return pack.pending ??= this.read(pack).finally(() => { pack.pending = null; });
  }

  async read(pack) {
    const res = await fetchAsset(pack.url);
    if (!res.ok) throw new Error('Missing models (' + res.status + ')');
    let bytes;
    if (typeof DecompressionStream === 'function') {
      const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      // Older WebGL 2 browsers fetch this small decoder only if needed.
      const { gunzipSync } = await import('./gunzip.js');
      bytes = gunzipSync(new Uint8Array(await res.arrayBuffer()));
    }
    unpack(bytes, this.buffer, this.layout, pack.names);
    pack.loaded = true;
  }
}
