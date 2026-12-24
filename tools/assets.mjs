// Sculpts every character as a signed distance field, meshes it with surface
// nets, and bakes normals, colour, ambient occlusion and bone weights.
import { writeFileSync } from 'node:fs';
const V = (x, y, z) => [x, y, z], { hypot, abs, max, min, sqrt, exp, sin, cos, PI, floor } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const hex = (h) => [16, 8, 0].map((s) => { const c = (h >> s & 255) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hash = (n) => { const x = sin(n * 127.1 + 3.7) * 43758.5453; return x - floor(x); };

const sph = (c, r) => (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r;
const ell = (c, r, rot) => (x, y, z) => { // rot: [ax, ay, az] applied inversely
  x -= c[0]; y -= c[1]; z -= c[2];
  if (rot) { let s = sin(-rot[2]), k = cos(-rot[2]), t = x * k - y * s; y = x * s + y * k; x = t; s = sin(-rot[1]); k = cos(-rot[1]); t = x * k + z * s; z = -x * s + z * k; x = t; s = sin(-rot[0]); k = cos(-rot[0]); t = y * k - z * s; z = y * s + z * k; y = t; }
  const a = hypot(x / r[0], y / r[1], z / r[2]), b = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return b < 1e-6 ? -min(...r) : a * (a - 1) / b;
};
const cap = (a, b, r0, r1 = r0) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const h = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l); return hypot(x - a[0] - d[0] * h, y - a[1] - d[1] * h, z - a[2] - d[2] * h) - mix(r0, r1, h); }; };
const mir = (f) => [(x, y, z) => f(x, y, z), (x, y, z) => f(-x, y, z)];

function mesh({ f, lo, hi, h, color, weights, fur, aoR = .12, aoK = 1 }) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), N = n[0] * n[1] * n[2], g = new Float32Array(N), at = (i, j, k) => i + n[0] * (j + n[1] * k);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) g[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  // A surface-net face exists exactly where a grid edge crosses zero.
  // Store the grid signs as alternating outside/inside runs. A zero run
  // lets a span longer than one byte continue with the same sign.
  const runs = [], P = [];
  let inside = false, length = 0, faces = 0;
  for (const value of g) {
    if ((value < 0) !== inside) { runs.push(length); length = 0; inside = !inside; }
    if (length === 255) { runs.push(255, 0); length = 0; }
    length++;
  }
  runs.push(length);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const v = []; for (let q = 0; q < 8; q++) v.push(g[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) if (!(q & b)) { const a = v[q], e = v[q | b]; if (a < 0 !== e < 0) { const t = a / (a - e); x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++; } }
    if (!c) continue;
    P.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
    if (i && j && k) for (const b of [1, 2, 4]) if ((v[0] < 0) !== (v[b] < 0)) faces++;
  }
  const nv = P.length / 3, Nn = new Float32Array(nv * 3), C = new Uint8Array(nv * 4), J = weights && new Uint8Array(nv * 4), W = weights && new Uint8Array(nv * 4), e = h * .6;
  const grad = (x, y, z, e) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    for (let q = 0; q < 2; q++) { const d = clamp(f(x, y, z), -h * .5, h * .5), G = grad(x, y, z, e); x -= G[0] * d * .8; y -= G[1] * d * .8; z -= G[2] * d * .8; }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; const G = grad(x, y, z, h); Nn.set(G, v * 3);
    let occ = 0; for (let q = 1; q <= 5; q++) { const d = aoR * q / 5; occ += max(0, d - f(x + G[0] * d, y + G[1] * d, z + G[2] * d)) / d / 5; }
    const ao = 1 - clamp(occ * aoK) * .75, c = color(x, y, z, G);
    for (let q = 0; q < 3; q++) C[v * 4 + q] = Math.round(255 * clamp(sqrt(c[q] * (q ? ao : mix(ao, 1, .25))))); // stored gamma 2
    C[v * 4 + 3] = Math.round(255 * clamp(fur ? fur(x, y, z, G) : 1));
    if (weights) { const w = weights(x, y, z).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((a, b) => a + b[1], 0); let sum = 0; w.forEach(([b, q], i) => { J[v * 4 + i] = b; const u = Math.round(255 * q / t); W[v * 4 + i] = u; sum += u; }); W[v * 4] += 255 - sum; }
  }
  return { P: new Float32Array(P), N: Nn, C, J, W, grid: n, runs: Uint8Array.from(runs), faces };
}

// ---------------------------------------------------------------- the mouse --
const B = { hips: 0, chest: 1, head: 2, earL: 3, earR: 4, armUL: 5, armLL: 6, armUR: 7, armLR: 8, legUL: 9, legLL: 10, footL: 11, legUR: 12, legLR: 13, footR: 14 };
const earRot = [.12, .32, -.22]; // right ear (+x)
const parts = []; const add = (bone, f, k = .05, tag) => parts.push({ bone, f, k, tag });
add('hips', ell(V(0, .36, .045), [.265, .25, .25]), .1); add('hips', ell(V(0, .27, .07), [.23, .16, .22]), .08);
add('chest', ell(V(0, .60, .01), [.2, .2, .18]), .16);
add('head', ell(V(0, 1.05, .0), [.365, .325, .335]), .05); add('head', ell(V(0, .955, -.27), [.19, .135, .16]), .12);
add('head', ell(V(0, .93, -.36), [.105, .085, .1]), .06); add('head', cap(V(0, .8, .01), V(0, .74, .01), .13), .08);
for (const s of [1, -1]) {
  const L = s > 0 ? 'R' : 'L', x = (a) => a * s;
  add('head', ell(V(x(.2), .95, -.13), [.17, .16, .17]), .1);
  add('ear' + L, ell(V(x(.345), 1.405, .045), [.265, .275, .062], [earRot[0], earRot[1] * -s, earRot[2] * s]), .05);
  add('ear' + L, cap(V(x(.2), 1.22, .04), V(x(.27), 1.3, .045), .08, .07), .07);
  add('armU' + L, cap(V(x(.15), .655, -.02), V(x(.3), .555, -.05), .082, .066), .06); add('armL' + L, cap(V(x(.3), .555, -.05), V(x(.4), .43, -.12), .064, .052), .035);
  add('armL' + L, ell(V(x(.418), .4, -.137), [.055, .055, .055]), .02, 'pink');
  for (const [a, b, c] of [[.4, .345, -.16], [.438, .345, -.175], [.468, .365, -.15], [.375, .39, -.175]]) add('armL' + L, cap(V(x(.418), .4, -.137), V(x(a), b, c), .024, .02), .012, 'pink');
  add('legU' + L, cap(V(x(.135), .28, .02), V(x(.17), .17, -.06), .13, .1), .08); add('legL' + L, cap(V(x(.17), .17, -.06), V(x(.165), .07, .03), .08, .055), .045);
  add('foot' + L, cap(V(x(.165), .045, .05), V(x(.17), .042, -.1), .046, .058), .03, 'pink');
  for (const t of [-.042, 0, .042]) add('foot' + L, cap(V(x(.17) + t * .7, .04, -.11), V(x(.17) + t * 1.25, .034, -.175), .03, .026), .012, 'pink');
}
add('head', ell(V(0, .975, -.452), [.052, .042, .04]), .006, 'nose');
const eyeC = [.158, 1.075, -.285];
const socket = mir(ell(V(...eyeC), [.105, .125, .07], [-.12, -.5, 0]));
const inner = mir(ell(V(.352, 1.4, -.012), [.2, .21, .058], [earRot[0], -earRot[1], earRot[2]]));
const body = (x, y, z) => { let d = 9; for (const p of parts) { const q = p.f(x, y, z); d = d === 9 ? q : smin(d, q, p.k); } d = smax(d, -min(inner[0](x, y, z), inner[1](x, y, z)), .03); return smax(d, -min(socket[0](x, y, z), socket[1](x, y, z)) - .055, .03); };
const pinkD = (x, y, z) => { let d = 9; for (const p of parts) if (p.tag === 'pink') d = min(d, p.f(x, y, z)); return d; };
const furD = (x, y, z) => { let d = 9; for (const p of parts) if (!p.tag) d = min(d, p.f(x, y, z)); return d; };
const noseF = parts.find((p) => p.tag === 'nose').f, WHITE = hex(0xfbf4ea), PINK = hex(0xf6a79c), DEEP = hex(0xe97f7d), NOSE = hex(0xe8617a), BLUSH = hex(0xf9c3b5);
const earIn = (x, y, z) => { const e = min(inner[0](x, y, z), inner[1](x, y, z)); return 1 - sst(.004, .026, e); };
const mouth = (x, y, z) => { const a = abs(x), yy = .905 - .02 * sin(clamp(a / .075) * PI * .5) + (a > .03 ? (a - .03) * .35 : 0); return z < -.3 && a < .085 ? 1 - sst(.004, .012, abs(y - yy)) : 0; };
const isPink = (x, y, z) => 1 - sst(-.012, .012, pinkD(x, y, z) - furD(x, y, z));
const mouse = mesh({
  f: body, lo: [-.72, -.03, -.56], hi: [.72, 1.74, .4], h: .021, aoR: .16, aoK: 1.15,
  color(x, y, z) {
    let c = WHITE; const s = min(hypot(abs(x) - .27, (y - .955) * 1.3, z + .27)); c = lerp3(c, BLUSH, (1 - sst(.03, .12, s)) * .75);
    c = lerp3(c, PINK, isPink(x, y, z)); c = lerp3(c, lerp3(DEEP, PINK, sst(.0, .2, hypot(abs(x) - .35, y - 1.36))), earIn(x, y, z));
    c = lerp3(c, NOSE, 1 - sst(.002, .012, noseF(x, y, z))); return lerp3(c, hex(0x9c5b55), mouth(x, y, z) * .8);
  },
  fur(x, y, z) {
    const e = min(socket[0](x, y, z), socket[1](x, y, z)), nz = noseF(x, y, z);
    return (1 - isPink(x, y, z)) * (1 - earIn(x, y, z)) * sst(.0, .05, e) * sst(.01, .09, nz) * mix(.55, 1, sst(1.1, .7, y)) * (1 - mouth(x, y, z));
  },
  weights(x, y, z) { const m = {}; let dm = 9; const ds = parts.map((p) => { const d = p.f(x, y, z); dm = min(dm, d); return d; }); parts.forEach((p, i) => { const w = exp(-(ds[i] - dm) / (p.k > .1 ? .045 : .03)); m[p.bone] = max(m[p.bone] || 0, w); }); return Object.entries(m).map(([b, w]) => [B[b], w]); },
});

// ---------------------------------------------------------- the scarf collar --
const RED = hex(0xc8202f);
const collar = mesh({
  f: (x, y, z) => { const a = Math.atan2(z - .01, x), wob = .012 * sin(a * 3 + 1) + .007 * sin(a * 7), r = hypot(x, z - .01) - .185 - wob, yy = y - .765 - .02 * sin(a * 2); let d = hypot(r, max(0, abs(yy - .012) - .035)) - .062 - .008 * sin(yy * 95 + a * 2.5); d = smin(d, ell(V(-.1, .74, .2), [.075, .068, .06])(x, y, z), .03); return d; },
  lo: [-.34, .6, -.32], hi: [.34, .92, .34], h: .017, aoR: .06, color: () => RED,
});

// ---------------------------------------------------------- the cheese wheel --
const R = .8, HW = .33, craters = [];
for (let side of [-1, 1]) for (let i = 0, t = 0; i < 26 && t < 900; t++) {
  const a = hash(t * 3.1 + side) * PI * 2, r = .3 + hash(t * 5.7 + side * 9) * .4, s = i < 5 ? .1 + hash(t) * .03 : i < 12 ? .06 + hash(t) * .025 : .028 + hash(t) * .02, y = r * cos(a), z = r * sin(a);
  if (r + s > .74 || craters.some((c) => c.side === side && hypot(c.y - y, c.z - z) < c.s + s + .018)) continue; craters.push({ side, y, z, s }); i++;
}
const crat = (x, y, z) => { let d = 9; for (const c of craters) if (x * c.side > 0) d = min(d, hypot((x - c.side * (HW + c.s * .25)) * .95, y - c.y, z - c.z) - c.s); return d; };
const wheelF = (x, y, z) => { const r = hypot(y, z), rr = .075, a = r - (R - rr), b = abs(x) - (HW - rr); let d = hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - rr; d += .004 * sin(y * 9 + x * 5) * sin(z * 11); d = smax(d, -(hypot(max(0, abs(x) - .17), r - R) - .012), .008); return smax(d, -crat(x, y, z), .022); };
const wheel = mesh({ f: wheelF, lo: [-.36, -.84, -.84], hi: [.36, .84, .84], h: .0245, aoR: .1, color: (x, y, z) => { const k = 1 - sst(-.004, .014, crat(x, y, z)), r = hypot(y, z), n = .5 + .5 * sin(y * 13 + sin(z * 9) * 2) * sin(z * 12 + x * 8); return [k, sst(.55, .8, r) * .7 + n * .3, 0].map((v, i) => i === 2 ? .8 : v * v * .999 + .0004); } });

// --------------------------------------------------------------- pickup wedge --
const wh = [[.02, .1, -.12, .075], [.12, .02, .1, .06], [-.13, .1, .1, .055], [.02, -.1, .02, .06], [-.05, .12, .27, .06], [.15, -.04, -.1, .045]];
const wedge = mesh({
  f: (x, y, z) => { const rr = .035, w = hypot(x, z + .42) - .84, t = 0.44, a = abs(x) * cos(t) - (z + .42) * sin(t); let d = max(w, a, abs(y) - .16); d = smax(smax(w + rr, a + rr, .04), abs(y) - .16 + rr, .04) - rr; for (const [a, b, c, r] of wh) d = smax(d, -(hypot(x - a, y - b * 1.5, z - c) - r), .02); return d; },
  lo: [-.46, -.22, -.5], hi: [.46, .22, .5], h: .047, aoR: .08, color: (x, y, z) => { const rind = sst(.36, .4, z + .0 + hypot(x, 0) * .3); let k = 0; for (const [a, b, c, r] of wh) k = max(k, 1 - sst(0, .02, hypot(x - a, y - b * 1.5, z - c) - r)); return lerp3(lerp3(hex(0xffcf4a), hex(0xe8860f), rind), hex(0xe59a1c), k); },
});

// ------------------------------------------------------------------- the cat --
const OR = hex(0xe9963c), DK = hex(0xb85f1c), WH = hex(0xfdf3e2), CP = hex(0xef9a94);
const catParts = [ell(V(0, 0, 0), [1.08, .86, .88]), ell(V(0, -.3, -.55), [.55, .36, .42])];
const catF = (x, y, z) => { const a = abs(x); let d = smin(catParts[0](x, y, z), ell(V(.19, -.27, -.78), [.27, .21, .2])(a, y, z), .12); d = smin(d, ell(V(0, -.47, -.66), [.24, .13, .18])(x, y, z), .1); d = smin(d, ell(V(.55, -.2, -.35), [.45, .4, .42])(a, y, z), .2);
  let e = cap(V(.6, .5, .02), V(.78, 1.12, .06), .34, .04)(a, y, (z - .03) * 1.7 + .03) * .8; e = smax(e, -(cap(V(.62, .52, -.2), V(.77, 1.02, -.13), .2, .02)(a, y, (z + .1) * 1.4 - .1)), .05); d = smin(d, e, .1); return smin(d, ell(V(0, -.14, -.955), [.1, .07, .06])(x, y, z), .01); };
const cat = mesh({
  f: catF, lo: [-1.3, -1, -1.2], hi: [1.3, 1.3, 1], h: .046, aoR: .3, color(x, y, z, G) {
    const a = abs(x); let c = OR; const st = z < .1 ? sst(.25, .5, sin(a * 15 + (y > .3 ? 0 : 1.6)) * sst(.2, .5, y) * (a < .55 ? 1 : 0)) : sst(.3, .6, sin(z * 9 + y * 2)); const cheek = a > .62 && y < .1 && y > -.6 ? sst(.35, .6, sin(y * 17 + a * 3)) * sst(.62, .8, a) : 0;
    c = lerp3(c, DK, max(st, cheek) * .85); c = lerp3(c, WH, (1 - sst(.34, .56, hypot(a * .9, (y + .38) * 1.1, z + .85)))); const inn = cap(V(.62, .52, -.2), V(.77, 1.02, -.13), .2, .02)(a, y, (z + .1) * 1.4 - .1); c = lerp3(c, CP, 1 - sst(.02, .06, inn)); const nose = ell(V(0, -.14, -.955), [.1, .07, .06])(x, y, z); return lerp3(c, hex(0xd9607a), 1 - sst(.005, .03, nose));
  },
});
const beans = [[0, .03, -.15, .3], [-.42, .05, -.78, .13], [-.15, .03, -.95, .14], [.15, .03, -.95, .14], [.42, .05, -.78, .13]];
const pawF = (x, y, z) => { let d = smin(cap(V(0, 5, .25), V(0, .7, .12), .62, .56)(x, y, z), ell(V(0, .45, -.15), [.8, .46, .86])(x, y, z), .35); for (const [tx, tz] of [[-.5, -.72], [-.18, -.93], [.18, -.93], [.5, -.72]]) d = smin(d, ell(V(tx, .36, tz), [.25, .33, .3])(x, y, z), .09); for (const [a, b, c, r] of beans) d = smin(d, ell(V(a, b + .02, c), [r, .07, r * (a || c < -.5 ? 1 : .8)])(x, y, z), .015); return d; };
const paw = mesh({ f: pawF, lo: [-.95, -.1, -1.35], hi: [.95, 5.1, .95], h: .058, aoR: .28, color(x, y, z) { let c = lerp3(OR, DK, sst(.35, .6, sin(y * 5.2 + sin(x * 3) * .4)) * .85); c = lerp3(WH, c, sst(1.25, 1.5, y + .1 * sin(x * 9 + z * 7))); let b = 9; for (const [a, q, d, r] of beans) b = min(b, ell(V(a, q + .02, d), [r, .07, r * (a || d < -.5 ? 1 : .8)])(x, y, z)); return lerp3(c, CP, y < .12 ? 1 - sst(.0, .02, b) : 0); } });

// --------------------------------------------------------------------- write --
const chunks = [], head = {}; let off = 0;
const push = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, r = [off, a.length]; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return r; };
for (const [k, m] of Object.entries({ mouse, collar, wheel, wedge, cat, paw })) {
  let s = 0; for (const v of m.P) s = max(s, abs(v)); const nv = m.P.length / 3;
  head[k] = { s, p: push(Int16Array.from(m.P, (v) => Math.round(v / s * 32767))), n: push(Int8Array.from(m.N, (v) => Math.round(v * 127))), c: push(m.C), grid: m.grid, runs: push(m.runs), faces: m.faces };
  if (m.J) { head[k].j = push(m.J); head[k].w = push(m.W); }
  console.log(k.padEnd(7), nv, 'verts', m.faces * 2, 'tris');
}
const js = JSON.stringify(head);
writeFileSync(new URL('../assets/meshes.bin', import.meta.url), Buffer.concat(chunks)); writeFileSync(new URL('../assets/meshes.json', import.meta.url), js);
console.log((off / 1024).toFixed(0), 'KB');
