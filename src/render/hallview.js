// What the cellar looks like: brick vaults on stone columns, a lamp under each,
// a wet flagstone floor that mirrors all of it, and every prop from sim/hall.js.
import { tr } from '../lang.js';
import * as T from 'three';
import { H, columns } from '../sim/hall.js';
import { patch, bake, tex, NOISE, canvas } from './core.js';
import { LAMPS, HU, CAST, bakeShadows } from './lamplight.js';
import { PRINTS } from './prints.js';
const V = T.Vector3, { sin, cos, PI, max, min, sqrt, abs, hypot } = Math, v = (x, y, z) => new V(x, y, z), HB = H.BAY / 2;

// ------------------------------------------------------------ geometry bits --
export function merge(list) { // [{ g, m, c, ro, me, k }] -> one geometry with per-vertex material
  let n = 0, ni = 0; for (const p of list) { n += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n * 3), L = new Float32Array(n * 3), I = new Uint32Array(ni), a = v(0, 0, 0), nm = new T.Matrix3(), col = new T.Color(); let o = 0, oi = 0;
  for (const p of list) {
    const q = p.g.attributes.position, w = p.g.attributes.normal, cnt = q.count; nm.getNormalMatrix(p.m); col.set(p.c); const flip = p.m.determinant() < 0;
    p.g.computeBoundingBox(); const s = p.g.boundingBox.getSize(v(0, 0, 0)), ax = [0, 1, 2].sort((i, j) => s.getComponent(j) - s.getComponent(i)), off = (o % 97) * 1.37; // longest side first: that is where the grain runs
    for (let i = 0; i < cnt; i++) { a.fromBufferAttribute(q, i); const b = [a.x, a.y, a.z]; L.set([b[ax[0]] + off, b[ax[1]] + off * .7, b[ax[2]]], (o + i) * 3); a.applyMatrix4(p.m).toArray(P, (o + i) * 3); a.fromBufferAttribute(w, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3); col.toArray(C, (o + i) * 3); M[(o + i) * 3] = p.ro; M[(o + i) * 3 + 1] = p.me; M[(o + i) * 3 + 2] = p.k; }
    const x = p.g.index, k = x ? x.count : cnt; for (let i = 0; i < k; i += 3) { const t = [0, flip ? 2 : 1, flip ? 1 : 2]; for (let j = 0; j < 3; j++) I[oi + i + j] = o + (x ? x.getX(i + t[j]) : i + t[j]); } o += cnt; oi += k;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aM', new T.BufferAttribute(M, 3)); g.setAttribute('aL', new T.BufferAttribute(L, 3)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
}
class Geo { // positions, normals, metre-uvs and a "k": 0 brick, 1 cut stone
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.i = []; }
  grid(nu, nv, f, k, flip) { const o = this.p.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, n, u] = f(i / nu, j / nv); this.p.push(...p); this.n.push(...n); this.u.push(...u); this.k.push(k); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; flip ? this.i.push(a, a + 1, b, b, a + 1, b + 1) : this.i.push(a, b, a + 1, b, b + 1, a + 1); } return this; }
  add(g, k, m) { const o = this.p.length / 3, a = v(0, 0, 0), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, nm = new T.Matrix3(); if (m) nm.getNormalMatrix(m); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); if (m) a.applyMatrix4(m); this.p.push(a.x, a.y, a.z); a.fromBufferAttribute(N, i); if (m) a.applyMatrix3(nm).normalize(); this.n.push(a.x, a.y, a.z); this.u.push(U.getX(i), U.getY(i)); this.k.push(k); } const I = g.index; for (let i = 0; i < (I ? I.count : P.count); i++) this.i.push(o + (I ? I.getX(i) : i)); return this; }
  done() { // wind every triangle the way its normals look
    const P = this.p, N = this.n, I = this.i, a = v(0, 0, 0), b = v(0, 0, 0), c = v(0, 0, 0); for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; a.fromArray(P, x); b.fromArray(P, y).sub(a); c.fromArray(P, z).sub(a); b.cross(c); if (b.x * (N[x] + N[y] + N[z]) + b.y * (N[x + 1] + N[y + 1] + N[z + 1]) + b.z * (N[x + 2] + N[y + 2] + N[z + 2]) < 0) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; }
    const g = new T.BufferGeometry(); for (const [n, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['aK', this.k, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g; }
}
// a stone rib along a curve: inward normal D, sideways S, half widths a (one side) and b (other), depth d
function rib(G, n, curve, a, b, d) {
  const prof = [[-a, 0], [-a, d * .62], [-a * .55, d], [b * .55, d], [b, d * .62], [b, 0]].filter(([x], i, l) => a > 0 || i > 1); let len = 0, last = null;
  for (let s = 0; s < prof.length - 1; s++) { const [x0, y0] = prof[s], [x1, y1] = prof[s + 1], L = hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L; len = 0; last = null; G.grid(n, 1, (t, q) => { const { P, D, S } = curve(t); if (!q) { if (last) len += last.distanceTo(P); last = P.clone(); } const x = q ? x1 : x0, y = q ? y1 : y0; return [[P.x + S.x * x + D.x * y, P.y + S.y * x + D.y * y, P.z + S.z * x + D.z * y], [S.x * nx + D.x * ny, S.y * nx + D.y * ny, S.z * nx + D.z * ny], [len, x + y]]; }, 1); }
}
function bayGeo() {
  const G = new Geo(), S = H.SPRING, R = H.RISE, h = PI / 2;
  for (const s of [-1, 1]) for (const ax of [0, 1]) G.grid(26, 5, (u, w) => { const t = -h + PI * u, x = HB * sin(t), y = S + R * cos(t), z = s * (abs(x) + (HB - abs(x)) * w), n = v(-sin(t) / HB, -cos(t) / R, 0).normalize(); return ax ? [[z, y, x], [0, n.y, n.x], [z, t * 4.05]] : [[x, y, z], [n.x, n.y, 0], [z, t * 4.05]]; }, 0, false);
  const arc = (t) => { const a = -h * .985 + PI * .985 * t; return [HB * sin(a), S + R * cos(a), v(-sin(a) / HB, -cos(a) / R, 0).normalize()]; };
  for (const s of [-1, 1]) rib(G, 30, (t) => { const [x, y] = arc(t), a = -h * .985 + PI * .985 * t, D = v(-sin(a) * .7071, -cos(a), -sin(a) * .7071 * s).normalize(); return { P: v(x, y, x * s), D, S: v(.7071, 0, -.7071 * s) }; }, .13, .13, .24);
  for (const s of [-1, 1]) for (const ax of [0, 1]) rib(G, 30, (t) => { const [x, y, n] = arc(t); return ax ? { P: v(s * HB, y, x), D: v(0, n.y, n.x), S: v(-s, 0, 0) } : { P: v(x, y, s * HB), D: n, S: v(0, 0, -s) }; }, 0, .27, .34);
  const boss = new T.CylinderGeometry(.34, .2, .22, 12); G.add(boss, 1, new T.Matrix4().makeTranslation(0, S + R - .22, 0)); return G.done();
}
function columnGeo() {
  const G = new Geo(), part = (pts, seg, rot = 0) => { const g = new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), seg), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3.6, p.getY(i)); const m = new T.Matrix4().makeRotationY(rot); if (seg === 8) { const f = g.toNonIndexed(); f.computeVertexNormals(); return G.add(f, 1, m); } return G.add(g, 1, m); };
part([[.80, 0], [.80, .42], [.74, .5], [.6, .5]], 8, PI / 8); part([[.63, .5], [.63, .66], [.57, .74], [.4, .74]], 8, PI / 8); part([[.53, .74], [.55, .80], [.51, .86], [.42, .89], [H.COL, .97], [H.COL, 3.86]], 24); part([[H.COL, 3.86], [.48, 3.9], [.49, 3.96], [.43, 4], [.43, 4.06], [.50, 4.24], [.72, 4.5]], 24); part([[.70, 4.48], [.80, 4.52], [.80, 4.70], [.3, 4.76]], 8, PI / 8); return G.done();
}
function shellGeo() { // outer walls, the tunnel, its mouth
  const G = new Geo(), { X, Z, TW, TS, TL } = H, top = 8.2, face = (a, b, n, y0 = 0, y1 = top) => G.grid(1, 1, (u, w) => { const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = y0 + (y1 - y0) * w; return [[x, y, z], n, [abs(n[0]) > .5 ? z : x, y]]; }, 0);
  face([-X, 0], [-X, -Z], [1, 0, 0]); face([X, -Z], [X, 0], [-1, 0, 0]); face([-X, -Z], [X, -Z], [0, 0, 1]); face([-X, 0], [-TW, 0], [0, 0, -1]); face([TW, 0], [X, 0], [0, 0, -1]);
  G.grid(30, 1, (u, w) => { const a = PI * u, x = cos(a) * TW, y = TS + sin(a) * TW; return [[x, w ? top : y, 0], [0, 0, -1], [x, w ? top : y]]; }, 0);
  G.grid(30, 30, (u, w) => { const a = PI * u; return [[cos(a) * TW, TS + sin(a) * TW, w * TL], [-cos(a), -sin(a), 0], [w * TL * .6, (a * TW + TS) * .6]]; }, 0); for (const s of [-1, 1]) G.grid(20, 1, (u, w) => [[s * TW, w * TS, u * TL], [-s, 0, 0], [u * TL * .6, w * TS * .6]], 0);
  G.grid(24, 1, (u, w) => { const a = PI * u; return [[cos(a) * TW * w, w ? TS + sin(a) * TW : TS * .5, TL], [0, 0, -1], [cos(a) * TW * w, w ? TS + sin(a) * TW : 1]]; }, 0); G.grid(1, 1, (u, w) => [[-TW + 2 * TW * u, w * TS, TL], [0, 0, -1], [2 * TW * u, w * TS]], 0);
  const mouth = (z, d) => { rib(G, 34, (t) => { const a = PI * t; return { P: v(cos(a) * (TW + .36), TS + sin(a) * (TW + .36), z), D: v(0, 0, d), S: v(-cos(a), -sin(a), 0) }; }, 0, .46, .2); for (const s of [-1, 1]) G.add(new T.BoxGeometry(.5, TS, .4), 1, new T.Matrix4().makeTranslation(s * (TW + .16), TS / 2, z)); }; mouth(-.02, -1); for (const z of [5.6, 11.2]) rib(G, 30, (t) => { const a = PI * t; return { P: v(cos(a) * TW, TS + sin(a) * TW, z), D: v(-cos(a), -sin(a), 0), S: v(0, 0, 1) }; }, .2, .2, .16);
  for (const [a, b, c, d] of [[-X, -Z / 2, .16, Z / 2], [X, -Z / 2, .16, Z / 2], [0, -Z, X, .16], [-(X + TW) / 2 - .3, 0, (X - TW) / 2 - .3, .16], [(X + TW) / 2 + .3, 0, (X - TW) / 2 - .3, .16]]) { const g = new T.BoxGeometry(c * 2, .5, d * 2), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, c > d ? p.getX(i) : p.getZ(i), p.getY(i)); G.add(g, 1, new T.Matrix4().makeTranslation(a, .25, b)); }
  return G.done();
}

// ------------------------------------------------------------------ textures --
const BR = 3.36, FL = 20; // metres one tile covers
function textures() {
  const N = (hgt, k, px) => bake(px, px, `uniform sampler2D h; void main(){ vec2 e = vec2(1. / ${px}., 0.); float a = texture2D(h, vUv + e).r - texture2D(h, vUv - e).r, b = texture2D(h, vUv + e.yx).r - texture2D(h, vUv - e.yx).r; vec4 c = texture2D(h, vUv); gl_FragColor = vec4(normalize(vec3(-a * ${k}, -b * ${k}, 1.)) * .5 + .5, c.g); }`, { h: { value: hgt } }, T.UnsignedByteType);
  const brick = `vec4 br(vec2 uv){ vec2 q = uv * vec2(8., 24.); q += (vec2(fbm(uv * 26., vec2(26.)), fbm(uv * 26. + 7., vec2(26.))) - .5) * vec2(.10, .22); float r = floor(q.y); q.x += mod(r, 2.) * .5 + (h21(vec2(mod(r, 24.), 3.)) - .5) * .16; vec2 i = vec2(mod(floor(q.x), 8.), mod(r, 24.)), f = fract(q); float e = min(min(f.x, 1. - f.x) * .42, min(f.y, 1. - f.y) * .14); return vec4(i, e, 0.); }`;
  const bh = bake(1024, 1024, brick + `void main(){ vec4 b = br(vUv); float e = smoothstep(.004, .022, b.z), g = fbm(vUv * 60., vec2(60.)), p = smoothstep(.62, .75, vn(vUv * 130., vec2(130.))); float chip = smoothstep(.6, .75, fbm(vUv * 34. + 3., vec2(34.))) * .35; gl_FragColor = vec4(e * (.62 + .2 * h21(b.xy + 5.) - chip) + g * .22 - p * .10, mix(.95, .62 + .25 * g, e), 0., 1.); }`);
  tex.brickN = N(bh, '3.2', 1024);
  tex.brick = bake(1024, 1024, brick + `void main(){ vec4 b = br(vUv); float e = smoothstep(.004, .016, b.z), g = fbm(vUv * 44., vec2(44.)), h = h21(b.xy + 1.), h2 = h21(b.xy + 9.); vec3 c = mix(vec3(.270, .128, .068), vec3(.355, .205, .112), h); c = mix(c, vec3(.105, .064, .044), step(.84, h2) * .75); c = mix(c, vec3(.42, .29, .17), step(h2, .10) * .6); c *= .62 + .75 * g; vec3 m = vec3(.24, .185, .13) * (.6 + .7 * g); gl_FragColor = vec4(sqrt(mix(m, c, e)), 1.); }`, {}, T.UnsignedByteType);
  // irregular flagstones: rows of uneven height, uneven cuts, everything warped a little
  const stone = `float hh(float a, float b){ return h21(vec2(a * 1.31 + 4.7, b * 2.17 + 1.9)); }
    void st(vec2 uv, out vec3 id, out float e, out vec2 lc) { vec2 w = vec2(fbm(uv * 7., vec2(7.)), fbm(uv * 7. + 3.7, vec2(7.))) - .5; vec2 u = uv + w * .052 + (vec2(vn(uv * 60., vec2(60.)), vn(uv * 60. + 9., vec2(60.))) - .5) * .0022; u = fract(u);
      const float R = 13.; float y = u.y * R, r = floor(y); float b0 = r + (hh(mod(r, R), 1.) - .5) * .56, b1 = r + 1. + (hh(mod(r + 1., R), 1.) - .5) * .62; if (y < b0) { r -= 1.; b1 = b0; b0 = r + (hh(mod(r + R, R), 1.) - .5) * .62; } else if (y > b1) { r += 1.; b0 = b1; b1 = r + 1. + (hh(mod(r + 1., R), 1.) - .5) * .62; } r = mod(r + R, R);
      float M = 7. + floor(hh(r, 7.) * 5.), sk = (y - (b0 + b1) * .5) / (b1 - b0), x = fract(u.x + hh(r, 9.)) * M, k = floor(x); float c0, c1;
      #define CUT(K) ((K) + (hh(r * 13. + 2., mod((K) + M, M)) - .5) * .66 + sk * (hh(r * 7. + 5., mod((K) + M, M)) - .5) * .5)
      c0 = CUT(k); c1 = CUT(k + 1.); if (x < c0) { k -= 1.; c1 = c0; c0 = CUT(k); } else if (x > c1) { k += 1.; c0 = c1; c1 = CUT(k + 1.); } k = mod(k + M, M); id = vec3(r, k, hh(r * 17. + 1., k * 3. + 2.)); lc = vec2((x - c0) / (c1 - c0), (y - b0) / (b1 - b0)); e = min(min(x - c0, c1 - x) * ${FL}. / M, min(y - b0, b1 - y) * ${FL}. / R); }`;
  const fh = bake(2048, 2048, stone + `void main(){ vec3 id; float e; vec2 lc; st(vUv, id, e, lc); float g = fbm(vUv * 34., vec2(34.)), f = fbm(vUv * 150., vec2(150.)), big = fbm(vUv * 9. + 2., vec2(9.)); e += (g - .5) * .042;
    float cr = abs(fbm(vUv * 13. + 5., vec2(13.)) - .5), ck = (1. - smoothstep(.0, .0042, cr)) * smoothstep(.55, .66, fbm(vUv * 5. + 1.3, vec2(5.))) ; float edge = smoothstep(-.004, .024, e), dome = smoothstep(.0, .34, e);
    float h = edge * (.50 + dome * .12 + (id.z - .5) * .10 + dot(lc - .5, vec2(hh(id.x, id.y + 40.), hh(id.x + 9., id.y)) - .5) * .16) + (big - .5) * .16 + (g - .5) * .20 + (f - .5) * .07 - ck * .16 - smoothstep(.70, .82, vn(vUv * 190., vec2(190.))) * .05; gl_FragColor = vec4(h, clamp(.60 + (g - .5) * .5 + (1. - edge) * .2 + ck * .2, 0., 1.), 0., 1.); }`);
  tex.floorN = N(fh, '4.2', 2048);
  tex.floor = bake(2048, 2048, stone + `uniform sampler2D h; void main(){ vec3 id; float e; vec2 lc; st(vUv, id, e, lc); float g = fbm(vUv * 34., vec2(34.)), f = fbm(vUv * 120., vec2(120.)), big = fbm(vUv * 6., vec2(6.)), H = texture2D(h, vUv).r; vec3 c = mix(vec3(.172, .124, .072), vec3(.285, .208, .124), id.z); c = mix(c, vec3(.185, .152, .104), step(.72, hh(id.x + 3., id.y + 6.)) * .6);
    c *= .24 + .98 * g + .50 * f; c *= .62 + .72 * big; float sp = smoothstep(.60, .72, fbm(vUv * 21. + 4., vec2(21.))); c *= 1. - .45 * sp; c *= mix(.36, 1., smoothstep(.12, .44, H)); gl_FragColor = vec4(sqrt(c), clamp(H, 0., 1.)); }`, { h: { value: fh } }, T.UnsignedByteType);
  bh.free(); fh.free();
}

// ----------------------------------------------------------------- materials --
// see: a copy for columns that hide the mouse, melting away in a cone between the lens and the rider
const ARCH = (see) => patch(new T.MeshStandardMaterial({ roughness: 1, normalMap: tex.brickN, normalScale: new T.Vector2(1, 1), side: T.DoubleSide, alphaToCoverage: !!see }), {
  key: see ? 'archsee' : 'arch', uniforms: { ...see, uBr: { value: tex.brick }, uNz: { value: tex.noise } }, vHead: 'attribute float aK; varying float vK; varying vec2 vMU;', vBody: `vK = aK; vMU = uv; vNormalMapUv = uv / ${BR.toFixed(2)};`, fHead: 'varying float vK; varying vec2 vMU; uniform sampler2D uBr, uNz;' + (see ? 'uniform vec4 uSee; uniform float uSeeK;' : ''),
  fEnd: see ? 'if (uFast < .5) { vec3 s0_ = uSee.xyz - cameraPosition, s1_ = vWP - cameraPosition; float st_ = dot(s1_, s0_) / dot(s0_, s0_), sd_ = length(s1_ - s0_ * st_), sr_ = uSee.w * max(st_, .12); diffuseColor.a = 1. - uSeeK * (1. - smoothstep(sr_ * .82, sr_ * 1.22, sd_)) * step(st_, .93); if (diffuseColor.a < .02) discard; }' : '',
  fColor: `vec3 bc_ = texture2D(uBr, vMU / ${BR.toFixed(2)}).rgb; bc_ *= bc_; vec4 n1_ = texture2D(uNz, vWP.xz * .031 + vWP.y * .043), n2_ = texture2D(uNz, vMU * vec2(.21, .19)), n3_ = texture2D(uNz, vMU * vec2(.13, .011) + .3);
    float jy_ = fract(vMU.y / .92), jt_ = smoothstep(.0, .012, min(jy_, 1. - jy_)); vec3 sc_ = vec3(.305, .235, .160) * (.55 + .8 * n2_.r) * mix(.45, 1., jt_) * (.8 + .4 * n2_.b); vec3 ac_ = mix(bc_, sc_, vK);
    ac_ *= .55 + .85 * n1_.r; float dr_ = smoothstep(.44, .72, n3_.r) * smoothstep(8., 2.5, vWP.y); ac_ *= 1. - .55 * dr_; ac_ *= mix(.42, 1., smoothstep(.0, 1.1, vWP.y + n2_.g * .5)); diffuseColor.rgb = ac_;`,
  fRough: 'roughnessFactor = mix(.86 - .30 * dr_, .74, vK);', fNormal: 'normal = normalize(mix(normal, nonPerturbedNormal, vK * .9));',
});
const PROP = () => patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .5 }), {
  key: 'prop', uniforms: { uNz: { value: tex.noise } }, vHead: 'attribute vec3 aM, aL; varying vec3 vM, vL;', vBody: 'vM = aM; vL = aL;', fHead: `varying vec3 vM, vL; uniform sampler2D uNz; float bmp_ = 0.;
    vec4 tri(vec3 p, vec3 n) { n = abs(n); n /= n.x + n.y + n.z; return texture2D(uNz, p.yz) * n.x + texture2D(uNz, p.xz) * n.y + texture2D(uNz, p.xy) * n.z; }`,
  fColor: `vec3 fn_ = unit(cross(dFdx(vWP), dFdy(vWP)), vec3(0., 1., 0.)); float k_ = vM.z, ro_ = vM.x, me_ = vM.y; vec4 t1_ = tri(vWP * .11 + vL.x * .013, fn_), t2_ = tri(vWP * .53, fn_); vec3 c_ = diffuseColor.rgb;
    if (k_ < .5) { c_ *= .80 + .34 * t1_.r; ro_ += (t2_.r - .42) * .22; c_ *= 1. - .25 * smoothstep(.5, .75, t2_.r); }
    else if (k_ < 1.5) { float w_ = smoothstep(.52, .70, t2_.r); c_ = mix(c_ * (.74 + .5 * t1_.r), c_ * 1.12, w_ * .5); c_ *= .93 + .14 * t2_.a; ro_ += .1 * w_; }
    else if (k_ < 2.5) { vec2 q_ = vec2(vL.x * .09, vL.y * 1.1 + vL.z * .9); float g_ = texture2D(uNz, q_).r, f_ = texture2D(uNz, q_ * vec2(5., 3.1)).r; c_ *= .52 + .95 * mix(g_, f_, .4); c_ *= .8 + .3 * t1_.r; ro_ += .14 * (f_ - .5); bmp_ = f_ * .010 + g_ * .006; }
    else if (k_ < 3.5) { float a_ = smoothstep(.36, .60, t1_.r + (t2_.r - .5) * .7), b_ = smoothstep(.46, .66, t2_.g * .5 + t1_.r * .5); vec3 r_ = mix(vec3(.13, .045, .016), vec3(.36, .150, .050), t2_.r); c_ = mix(c_ * (.35 + .7 * t2_.r), r_, a_ * .85); c_ *= mix(1., .38, b_ * (1. - a_)); me_ *= 1. - a_ * .85; ro_ = mix(ro_, .88, a_); bmp_ = t2_.r * .035 * a_ + t2_.g * .01; }
    else if (k_ < 4.5) { vec2 q_ = vL.xy * 34. + vL.z * 20.; float w_ = .5 + .5 * sin(q_.x) * sin(q_.y); c_ *= .62 + .45 * w_ * (1. - clamp(fwidth(q_.x) * .4, 0., 1.)) + .3 * t1_.r; }
    else if (k_ < 5.5) { float p_ = smoothstep(.58, .70, t2_.r), s_ = smoothstep(.52, .66, tri(vWP * 1.7, fn_).r); c_ *= .82 + .35 * t1_.r; c_ *= 1. - .45 * p_ - .3 * s_; bmp_ = -p_ * .02 - s_ * .01; }
    else { float s_ = tri(vWP * 2.4, fn_).r; c_ *= .5 + 1.0 * s_; bmp_ = s_ * .03; }
    c_ *= mix(.5, 1., smoothstep(.0, .45, vWP.y)); diffuseColor.rgb = c_;`,
  fRough: 'roughnessFactor = clamp(ro_, .05, 1.); metalnessFactor_ = me_;',
  fNormal: 'if (bmp_ != 0.) { vec3 sx_ = dFdx(-vViewPosition), sy_ = dFdy(-vViewPosition), r1_ = cross(sy_, normal), r2_ = cross(normal, sx_); float dt_ = dot(sx_, r1_) * faceDirection; float hx_ = dFdx(bmp_), hy_ = dFdy(bmp_); vec3 gr_ = sign(dt_) * (hx_ * r1_ + hy_ * r2_); float fd_ = 1. - smoothstep(9., 24., length(vViewPosition)); normal = unit(abs(dt_) * normal - gr_ * fd_, normal); }',
});
export const metal = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float metalnessFactor_ = 0.;\n#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalnessFactor_;'); }; return m; };
const PRINT = (p) => patch(new T.MeshStandardMaterial({ map: p.tex, roughness: p.ro ?? .5, metalness: p.me ?? 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, transparent: !!p.cut, alphaTest: p.cut ? .5 : 0 }), {
  key: 'print' + (p.glow ? 'g' : '') + (p.clean ? 'c' : ''), uniforms: { uNz: { value: tex.noise } }, fHead: 'uniform sampler2D uNz;', fColor: p.clean ? '' : 'vec2 du_ = vMapUv * vec2(1., 1.3); float d1_ = texture2D(uNz, du_ * .9).r, d2_ = texture2D(uNz, du_ * 2.7 + .4).r; diffuseColor.rgb *= .62 + .58 * d1_; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66, .56, .44), smoothstep(.36, .78, d2_) * .62);',
  fRough: p.clean ? '' : 'roughnessFactor += (d2_ - .42) * .5;', fEmit: p.glow ? 'totalEmissiveRadiance += diffuseColor.rgb * 1.5;' : '',
});
const FLOOR = (u) => patch(new T.MeshStandardMaterial({ roughness: .6 }), {
  key: 'flag', uniforms: { uFA: { value: tex.floor }, uFN: { value: tex.floorN }, uNz: { value: tex.noise }, ...u }, fHead: `uniform sampler2D uFA, uFN, uNz, uRefl; uniform mat4 uRMx; uniform float uWet;
    vec3 rfl(vec2 uv, float lod) { vec3 c = textureLod(uRefl, uv, lod).rgb; float m = max(c.r, max(c.g, c.b)); return c * (m > 1. ? (1. + (m - 1.) * .22) / m : 1.); }`,
  fColor: `vec2 fu_ = vWP.xz / ${FL}.; vec4 fa_ = texture2D(uFA, fu_), fn_ = texture2D(uFN, fu_); float m1_ = texture2D(uNz, vWP.xz / 43.).r, m2_ = texture2D(uNz, vWP.zx / 17. + .37).r, m3_ = texture2D(uNz, vWP.xz / 5.3).r;
    float lv_ = (m1_ - .47) * .75 + (m2_ - .47) * .62 + (m3_ - .47) * .26 + uWet; float pud_ = smoothstep(.0, .016, lv_ - (fa_.a - .52) * .34 - .012), damp_ = smoothstep(-.115, .02, lv_ - (fa_.a - .5) * .2);
    vec3 fc_ = fa_.rgb * fa_.rgb; fc_ *= .80 + .4 * m2_; fc_ *= mix(.96, .66, damp_) * mix(1., .46, pud_); diffuseColor.rgb = fc_;`,
  fRough: 'float fr_ = mix(fn_.a, .30, damp_ * .8); roughnessFactor = max(.20, mix(fr_, .12, pud_));',
  fNormal: `vec3 wn_ = fn_.xyz * 2. - 1.; float fl_ = 1. - pud_ * .96; vec2 rp_ = vec2(sin(vWP.x * 3.1 + uTime * .7 + m3_ * 9.), cos(vWP.z * 2.7 - uTime * .6 + m3_ * 9.)) * .0028 * pud_; vec3 W_ = normalize(vec3(wn_.x * fl_ + rp_.x, max(wn_.z, .2), wn_.y * fl_ + rp_.y)); normal = normalize((viewMatrix * vec4(W_, 0.)).xyz);`,
  fEnd: `{ vec4 rq_ = uRMx * vec4(vWP, 1.); vec2 ru_ = rq_.xy / rq_.w; float dv_ = length(vViewPosition), k_ = 1. / (1. + dv_ * .10); ru_ += W_.xz * vec2(.16, .42) * mix(1., .35, pud_) * k_; float ro_ = mix(fr_, .0, pud_), ld_ = mix(4.6 * smoothstep(.05, .75, ro_), .0, pud_ * .9);
    vec2 st_ = vec2(0., .010 + .055 * ro_) * k_ * (1. - pud_ * .93); vec3 rc_ = (rfl(ru_, ld_) * 2. + rfl(ru_ + st_, ld_) + rfl(ru_ - st_, ld_) + rfl(ru_ + st_ * 2.1, ld_ + .6) + rfl(ru_ - st_ * 2.1, ld_ + .6)) / 6.;
    float nv_ = clamp(dot(normalize(vViewPosition), normal), 0., 1.), F_ = mix(.035, .075, pud_) + .93 * pow(1. - nv_, mix(5., 3.6, pud_)); F_ *= mix(mix(.17, .62, damp_), 1., pud_) * (1. - .6 * ro_); outgoingLight += rc_ * F_ * mix(.62, 1., smoothstep(.2, .5, fa_.a)) * 1.25; }`,
});

// -------------------------------------------------------------------- the view --
export class HallView {
  constructor(R, scene, hall) {
    this.R = R; this.o = new T.Group(); scene.add(this.o); this.still = []; textures(); const add = (m, cast = true) => { m.matrixAutoUpdate = false; m.updateMatrix(); if (cast) m.layers.enable(CAST); this.o.add(m); return m; };
    // building
    const arch = this.arch = ARCH(), D = new T.Object3D(), bg = bayGeo(), CH = 3; for (let a = 0; a < H.NX; a += CH) for (let b = 0; b < H.NZ; b += CH) { // vaults in blocks of nine, so whole blocks drop out of view
      const l = []; for (let i = a; i < Math.min(H.NX, a + CH); i++) for (let j = b; j < Math.min(H.NZ, b + CH); j++) l.push([i, j]); const bay = new T.InstancedMesh(bg, arch, l.length); l.forEach(([i, j], n) => { D.position.set(-H.X + H.BAY * (i + .5), 0, -H.BAY * (j + .5)); D.updateMatrix(); bay.setMatrixAt(n, D.matrix); }); bay.computeBoundingSphere(); add(bay, false); }
    const cs = columns(); for (let i = 0; i <= H.NX; i++) { cs.push([-H.X + H.BAY * i, -H.Z]); cs.push([-H.X + H.BAY * i, 0]); } for (let j = 1; j < H.NZ; j++) cs.push([-H.X, -H.BAY * j], [H.X, -H.BAY * j]); const cg = columnGeo(), rows = new Map(); for (const c of cs) { const k = Math.round(c[1] / 18) + ',' + Math.floor((c[0] + 60) / 30); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(c); }
    this.su = { uSee: { value: new T.Vector4() }, uSeeK: { value: 0 } }; this.cols = []; this.clear = ARCH(this.su);
    for (const l of rows.values()) { const m = new T.InstancedMesh(cg, arch, l.length); l.forEach(([x, z], i) => { D.position.set(x, 0, z); D.rotation.y = (i * 7 % 8) * PI / 4; D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); D.rotation.y = 0; m.computeBoundingSphere(); add(m); this.cols.push({ m, l, k: 0 }); }
    add(new T.Mesh(shellGeo(), arch));
    // lamps
    const lit = LAMPS.filter((l) => l.I && !l.wall), bm = this.bulb = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying vec3 c; varying vec2 u; void main(){ c = instanceColor; u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 c; varying vec2 u; void main(){ gl_FragColor = vec4(c * mix(1., .55, smoothstep(.2, .5, length(u))), 1.); }' });
    const disc = new T.InstancedMesh(new T.CircleGeometry(.5, 28).rotateX(PI / 2), bm, lit.length), dark = patch(new T.MeshStandardMaterial({ color: '#241a12', roughness: .45, metalness: .7, side: T.DoubleSide }), { key: 'dark' }), sh = new T.Object3D(), parts = [new T.LatheGeometry([[.06, .3], [.1, .24], [.2, .2], [.52, .06], [.62, -.02], [.62, -.05]].map(([a, b]) => new T.Vector2(a, b)), 28), new T.CylinderGeometry(.018, .018, 1.2, 6).translate(0, .8, 0)];
    lit.forEach((l, i) => { sh.position.set(l.p.x, l.p.y + .16, l.p.z); sh.updateMatrix(); disc.setMatrixAt(i, sh.matrix); disc.setColorAt(i, new T.Color(9.5, 6.4, 3.3).multiplyScalar(.25 + .75 * l.I)); }); add(disc, false); for (const g of parts) { const m = new T.InstancedMesh(g, dark, lit.length); lit.forEach((l, i) => { sh.position.set(l.p.x, l.p.y + .19, l.p.z); sh.updateMatrix(); m.setMatrixAt(i, sh.matrix); }); add(m, false); }
    for (const l of LAMPS) if (l.wall && l.I) this.cage(add, l, dark);
    // everything lying about, in chunks so that what is behind you is not drawn
    const chunks = new Map(); for (const p of hall.parts) { p.g.computeBoundingSphere(); const c = p.g.boundingSphere.center.clone().applyMatrix4(p.m), k = `${Math.floor((c.x + 58.5) / 20)},${Math.floor(-c.z / 18)}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(p); }
    const pm = this.prop = metal(PROP()); for (const l of chunks.values()) { const g = merge(l); g.computeBoundingSphere(); add(new T.Mesh(g, pm)); } const made = {};
    for (const p of hall.prints) { const d = PRINTS[p.n]; if (!d) { console.warn('no print called', p.n); continue; } made[p.n] ??= PRINT({ ...d, tex: canvas(d.w, d.h, d.draw) }); const m = new T.Mesh(p.g, made[p.n]); m.matrix.copy(p.m); m.matrixAutoUpdate = false; m.layers.enable(CAST); this.o.add(m); }
    this.labels(hall.texts);
    // floor and its mirror
    this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); this.fu = { uRefl: { value: this.rt.texture }, uRMx: { value: new T.Matrix4() }, uWet: { value: -.150 } };
    const fg = new T.PlaneGeometry(2 * H.X, H.Z + H.TL).rotateX(-PI / 2).translate(0, 0, (H.TL - H.Z) / 2); this.floor = add(new T.Mesh(fg, FLOOR(this.fu)), false); this.mc = new T.PerspectiveCamera(); this.motes(scene); this.o.updateMatrixWorld(true);
    this.shadow = bakeShadows(R, scene);
    // glossy things mirror a soft picture of the hall
    this.mt.visible = false; const pg = new T.PMREMGenerator(R), hide = [this.floor, this.txt]; hide.forEach((m) => m.visible = false); scene.environment = pg.fromScene(scene, .02, .2, 90, { position: v(0, 2.4, -22.5), size: 256 }).texture; hide.forEach((m) => m.visible = true); this.mt.visible = true; pg.dispose();
  }
  cage(add, l, dark) {
    const s = Math.sign(l.p.x), g = new T.Group(), M = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new T.Mesh(geo, m); q.position.set(l.p.x + x, l.p.y + y, l.p.z + z); q.rotation.set(rx, 0, rz); return add(q, false); }; const glow = new T.MeshBasicMaterial({ color: new T.Color(5.2, 3.0, 1.25) });
    M(new T.CapsuleGeometry(.15, .16, 6, 16), glow, s * .08, 0, 0); M(new T.CylinderGeometry(.24, .24, .1, 20), dark, s * .32, 0, 0, 0, PI / 2); M(new T.BoxGeometry(.24, .09, .09), dark, s * .46, 0, 0); M(new T.BoxGeometry(.06, .46, .26), dark, s * .575, 0, 0); for (const y of [-.2, 0, .2]) M(new T.TorusGeometry(.25, .013, 6, 24), dark, s * .08, y, 0, PI / 2); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; M(new T.CylinderGeometry(.012, .012, .5, 5), dark, s * .08 + cos(a) * .25, 0, sin(a) * .25); }
  }
  labels(texts) { // every word on one sheet, two columns
    texts = texts.map((t) => ({ ...t, s: t.s.replace(/^([A-Z]\d*  +)?(.+)$/, (_, id = '', name) => id + tr(name)) })); const W = 2048, RH = 56, uniq = [...new Set(texts.map((t) => t.s))], at = {}, c = canvas(W, Math.ceil(uniq.length / 2) * RH, (g) => { g.font = '600 38px Rubik, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.letterSpacing = '1.5px'; uniq.forEach((s, i) => { const x = (i & 1) * W / 2 + 8, y = (i >> 1) * RH + RH / 2; g.fillText(s, x, y + 2); at[s] = [x - 6, (i >> 1) * RH, Math.min(W / 2 - 4, g.measureText(s).width + 12)]; }); }), CH = Math.ceil(uniq.length / 2) * RH;
    const P = [], U = [], C = [], I = [], a = v(0, 0, 0); for (const t of texts) { const [x, y, w] = at[t.s], hh = t.h * .72, hw = hh * w / RH, o = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.set(i * hw, j * hh, 0).applyMatrix4(t.m); P.push(a.x, a.y, a.z); U.push((x + (i + 1) / 2 * w) / W, 1 - (y + (1 - j) / 2 * RH) / CH); C.push(t.dim); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('d', new T.Float32BufferAttribute(C, 1)); g.setIndex(I);
    this.txt = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: c } }, vertexShader: 'attribute float d; varying vec2 u; varying float k, l; void main(){ u = uv; k = d; vec4 p = modelViewMatrix * vec4(position, 1.); l = length(p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform sampler2D t; varying vec2 u; varying float k, l; void main(){ float a = texture2D(t, u).a; gl_FragColor = vec4(vec3(.74, .585, .37) * k * (.35 + .65 * exp(-l * .025)), a); }' })); this.txt.renderOrder = 3; this.txt.frustumCulled = false; this.o.add(this.txt);
  }
  motes(scene) { // dust in the lamplight; the box of motes travels with the camera
    const n = 420, P = new Float32Array(n * 3), S = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) P[i] = Math.random(); for (let i = 0; i < n; i++) { S[i * 2] = Math.random(); S[i * 2 + 1] = Math.random(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('s', new T.BufferAttribute(S, 2));
    this.mu = { t: { value: 0 }, px: { value: 700 }, c: { value: v(0, 0, 0) } }; this.mt = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: this.mu, vertexShader: `attribute vec2 s; uniform float t, px; uniform vec3 c; varying float k; void main(){ vec3 B = vec3(15., 7.5, 15.), p = position * B + vec3(sin(t * .11 + s.x * 40.) * .7 + t * .05, sin(t * .17 + s.y * 30.) * .4 - t * .03, cos(t * .13 + s.x * 20.) * .7); p = mod(p - c, B) + c - B * .5; p.y = max(p.y, -1.); vec4 e = modelViewMatrix * vec4(p, 1.); float z = -e.z, r = .006 + .010 * s.x * s.x, blur = .013 * abs(1. - 4.4 / max(z, .3)); gl_Position = projectionMatrix * e; float w = (r + min(blur, .035)) * px / max(z, .25); gl_PointSize = clamp(w, 1.5, 26.);
      vec2 q = abs(fract((p.xz + vec2(4.5, 0.)) / 9.) - .5) * 2.; float pool = (1. - q.x * q.x) * (1. - q.y * q.y); k = (.10 + 1.3 * pool) * (r * r) / ((r + min(blur, .035)) * (r + min(blur, .035))) * smoothstep(.35, 1.1, z) * (1. - smoothstep(6., 9., z)) * step(0., p.y) * (.4 + .6 * sin(t * (.6 + s.y) + s.x * 50.) * sin(t * .9 + s.y * 9.)); }`, fragmentShader: 'varying float k; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1.5, .98, .5) * max(k, 0.) * smoothstep(1., .72, r), 1.); }' })); this.mt.frustumCulled = false; this.mt.renderOrder = 6; scene.add(this.mt);
  }
  size(w, h) { this.rt.setSize(max(2, w * .42 | 0), max(2, h * .42 | 0)); this.mu.px.value = h; }
  mirror(scene, cam, hide) { // the hall upside down, for the puddles
    const c = this.mc, q = v(0, 0, -1).applyQuaternion(cam.quaternion), u = v(0, 1, 0).applyQuaternion(cam.quaternion), p = cam.position; c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.position.set(p.x, -p.y, p.z); c.up.set(u.x, -u.y, u.z); c.lookAt(p.x + q.x, -(p.y + q.y), p.z + q.z); c.updateMatrixWorld();
    this.fu.uRMx.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); hide = hide.filter((m) => m.visible); this.floor.visible = this.mt.visible = false; hide.forEach((m) => m.visible = false); HU.uFast.value = 1; this.R.setRenderTarget(this.rt); this.R.clear(); this.R.render(scene, c); HU.uFast.value = 0; this.floor.visible = this.mt.visible = true; hide.forEach((m) => m.visible = true); this.R.setRenderTarget(null);
  }
  update(t, cam) { this.mu.t.value = t; this.mu.c.value.copy(cam.position); }
  // columns between the lens and the rider step aside
  see(cam, at, rad, dt) {
    const c = cam.position, dx = at.x - c.x, dz = at.z - c.z, L = dx * dx + dz * dz || 1; let any = false; this.su.uSee.value.set(at.x, at.y, at.z, rad);
    for (const g of this.cols) { g.k = Math.max(0, g.k - dt); for (const [x, z] of g.l) { const t = ((x - c.x) * dx + (z - c.z) * dz) / L; if (t > -.05 && t < 1 && Math.abs((x - c.x) * dz - (z - c.z) * dx) / Math.sqrt(L) < rad * Math.max(t, .1) * 1.25 + .75) { g.k = .5; any = true; break; } } g.m.material = g.k ? this.clear : this.arch; }
    const k = this.su.uSeeK; k.value += ((any ? 1 : 0) - k.value) * (1 - Math.exp(-(any ? 11 : 6) * dt));
  }
  get env() { return HU; }
}
