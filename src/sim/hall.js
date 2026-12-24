// The cellar: a huge vaulted hall full of lost things, all of them rideable.
// Each prop builds what you see and what you bump into in the same breath.
// Runs in Node too, so the tests can ride it without a browser.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Box, Cyl, Tri, Rod, Ball } from './collide.js';
const V = T.Vector3, Q = T.Quaternion, M4 = T.Matrix4, ONE = new V(1, 1, 1), { sin, cos, PI, abs, min, max, sqrt, atan2, hypot } = Math, v = (x, y, z) => new V(x, y, z);

export const H = { BAY: 9, NX: 13, NZ: 10, X: 58.5, Z: 90, LAMP: 6.95, SPRING: 4.7, RISE: 3.35, COL: .40, TW: 2.75, TL: 17, TS: 1.9 }; // T*: entrance tunnel half width, length, springing
export const columns = () => { const o = []; for (let i = 0; i < H.NX - 1; i++) for (let j = 1; j < H.NZ; j++) o.push([-H.X + H.BAY * (i + 1), -H.BAY * j]); return o; };
export const trs = (x, y, z, rx = 0, ry = 0, rz = 0) => new M4().compose(v(x, y, z), new Q().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), ONE);
export const hash = (n) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class Kit {
  constructor() { this.statics = []; this.parts = []; this.prints = []; this.texts = []; this.m = new M4(); this.items = []; }
  at(x, z, yaw = 0, y = 0) { this.m = trs(x, y, z, 0, yaw); return this; }
  w(m) { return this.m.clone().multiply(m); }
  // o: c colour, ro roughness, me metalness, k surface kind (0 plain, 1 card, 2 wood, 3 rust, 4 cloth, 5 cork, 6 fur felt)
  vis(g, m, o) { this.parts.push({ g, m: this.w(m), c: o.c ?? '#888', ro: o.ro ?? .5, me: o.me ?? 0, k: o.k ?? 0 }); return this; }
  solid(C, m, ...a) { const w = this.w(m), p = v(0, 0, 0), q = new Q(), s = v(0, 0, 0); w.decompose(p, q, s); this.statics.push(C === Ball ? new Ball(p, ...a) : new C(p, q, ...a)); return this; }
  box(x, y, z, hx, hy, hz, o = {}) { const m = trs(x, y, z, o.rx, o.ry, o.rz), r = min(o.b ?? .06, hx * .9, hy * .9, hz * .9); this.vis(new RoundedBoxGeometry(hx * 2, hy * 2, hz * 2, 2, r), m, o); if (!o.ghost) this.solid(Box, m, v(hx, hy, hz), { surf: o.s || 'block' }); return this; }
  rod(x, y, z, r, len, o = {}) { const m = trs(x, y, z, o.rx, o.ry, o.rz); this.vis(new T.CylinderGeometry(o.r1 ?? r, r, len, o.seg ?? 28), m, o); if (!o.ghost) this.solid(Rod, m, max(r, o.r1 ?? r), len / 2, { surf: o.s || 'post' }); return this; }
  ball(x, y, z, r, o = {}) { const m = trs(x, y, z, o.rx, o.ry, o.rz); if (o.sc) m.scale(v(...o.sc)); this.vis(new T.SphereGeometry(r, o.seg ?? 24, 16), m, o); if (!o.ghost) this.solid(Ball, trs(x, y, z), r * (o.sc ? min(...o.sc) : 1), { surf: 'post' }); return this; }
  tris(g, m, two, surf = 'block', flip) { // triangle colliders from any geometry
    const w = this.w(m), P = g.attributes.position, I = g.index, n = I ? I.count : P.count, at = (i) => new V().fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(w);
    for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (new V().subVectors(b, a).cross(new V().subVectors(c, a)).length() < 1e-6) continue; if (!flip || two) this.statics.push(new Tri(a, b, c, { surf })); if (two || flip) this.statics.push(new Tri(a, c, b, { surf })); }
    return this;
  }
  // Surface from a function of (u, v) in 0..1. Seen and solid from both sides.
  sheet(f, nu, nv, o = {}) {
    const g = grid(f, nu, nv), m = trs(0, 0, 0); if (o.vflip) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); } if (o.print) this.prints.push({ n: o.print, g, m: this.w(m) }); else this.vis(g, m, o);
    if (!o.ghost) this.tris(o.cu ? grid(f, o.cu, o.cv) : g, m, true, o.s); return this;
  }
  lathe(pts, x, y, z, o = {}) { const m = trs(x, y, z, o.rx, o.ry, o.rz), p = pts.map(([a, b]) => new T.Vector2(a, b)); this.vis(new T.LatheGeometry(p, o.seg ?? 48), m, o); if (!o.ghost) this.tris(new T.LatheGeometry(p, 28), m, false, o.s || 'metal', o.flip); return this; }
  // Bent rod through points: smooth to look at, short straight pieces to hit.
  wire(pts, r, o = {}) {
    const c = new T.CatmullRomCurve3(pts.map((p) => v(...p)), !!o.closed), L = c.getLength(), n = max(4, Math.round(L / (o.step ?? .45))); this.vis(new T.TubeGeometry(c, n * 3, r, o.seg ?? 12, !!o.closed), trs(0, 0, 0), o); if (o.ghost) return this;
    const p = c.getSpacedPoints(n); for (let i = 0; i < n; i++) { const a = p[i], b = p[i + 1], d = new V().subVectors(b, a), m = new M4().compose(new V().addVectors(a, b).multiplyScalar(.5), new Q().setFromUnitVectors(v(0, 1, 0), d.clone().normalize()), ONE); this.solid(Rod, m, r, d.length() / 2 + r * .3, { surf: o.s || 'post' }); } return this;
  }
  // Pipe along a flat-ish path: inside, outside and rims. hole(s, angle) leaves gaps.
  pipe(path, R, o = {}) {
    const th = o.th ?? .13, L = path.getLength(), n = Math.round(L / .5), rad = 32, hole = o.hole;
    const ring = (s, r) => { const p = path.getPointAt(s), t = path.getTangentAt(s), sd = new V().crossVectors(t, v(0, 1, 0)).normalize(), up = new V().crossVectors(sd, t); return (a) => p.clone().addScaledVector(sd, cos(a) * r).addScaledVector(up, sin(a) * r); };
    const skin = (r, nn, nr, dir, gaps) => { const P = [], I = []; for (let i = 0; i <= nn; i++) { const f = ring(i / nn, r); for (let j = 0; j <= nr; j++) { const p = f(j / nr * 2 * PI); P.push(p.x, p.y, p.z); } } for (let i = 0; i < nn; i++) for (let j = 0; j < nr; j++) { if (gaps && gaps((i + .5) / nn, (j + .5) / nr)) continue; const a = i * (nr + 1) + j, b = a + 1, c = a + nr + 1, d = c + 1; dir > 0 ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
    const id = trs(0, 0, 0);
    if (!o.unseen) { this.vis(skin(R, n, rad, -1, hole), id, { ...o, c: o.ci ?? o.c }).vis(skin(R + th, n, rad, 1, hole), id, o); for (const s of [0, 1]) { const f0 = ring(s, R), f1 = ring(s, R + th), P = [], I = []; for (let j = 0; j <= rad; j++) { const a = f0(j / rad * 2 * PI), b = f1(j / rad * 2 * PI); P.push(a.x, a.y, a.z, b.x, b.y, b.z); if (j) { const k = j * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.vis(g, id, o); } }
    const cn = Math.ceil(L / .95); this.tris(skin(R, cn, 22, -1, hole), id, false, o.s || 'metal').tris(skin(R + th, cn, 18, 1, hole), id, false, o.s || 'metal');
    for (const s of o.flange || []) { const f = path.getPointAt(s), t = path.getTangentAt(s), m = new M4().compose(f, new Q().setFromUnitVectors(v(0, 1, 0), t), ONE), g = new T.LatheGeometry([[R + th * .5, -.16], [R + th + .2, -.16], [R + th + .2, .16], [R + th * .5, .16]].map(([a, b]) => new T.Vector2(a, b)), 40); this.vis(g, m, o); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, mm = m.clone().multiply(trs(cos(a) * (R + th + .1), 0, sin(a) * (R + th + .1))); this.vis(new T.CylinderGeometry(.055, .055, .42, 6), mm, { ...o, c: '#2a1c14' }); } }
    return this;
  }
  print(n, x, y, z, w, h, o = {}) { this.prints.push({ n, g: new T.PlaneGeometry(w, h), m: this.w(trs(x, y, z, o.rx, o.ry, o.rz)) }); return this; }
  text(s, x, y, z, h, o = {}) { this.texts.push({ s, h, m: this.w(trs(x, y, z, o.rx, o.ry, o.rz)), dim: o.dim ?? 1 }); return this; }
  // One exhibit: place it, build it, put its name in front.
  item(id, name, x, z, yaw, build, lx, lz, ly = .27) { this.at(x, z, yaw); build(this); this.text(`${id}  ${name}`, lx, ly, lz, .36); this.items.push({ id, name, pos: v(x, 0, z) }); return this; }
}
export function grid(f, nu, nv) {
  const P = [], U = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); P.push(p[0], p[1], p[2]); U.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const line = (...p) => new T.CatmullRomCurve3(p.map((a) => v(...a)), false, 'centripetal');
const RUST = { c: '#6b4630', ci: '#3a241a', ro: .5, me: .55, k: 3 }, WOOD = { c: '#b98b56', ro: .62, k: 2 }, STEEL = { c: '#b9b4aa', ro: .24, me: .95 }, CREAM = '#e8dcbc';

export function makeHall() {
  const K = new Kit(), { X, Z, BAY, TW, TL } = H, wall = (x, y, z, hx, hy, hz) => K.statics.push(new Box(v(x, y, z), new Q(), v(hx, hy, hz), { surf: 'stone', arch: true }));
  // the building itself (its looks live in render/hall.js)
  wall(0, -1, -Z / 2 + TL / 2, X + 3, 1, Z / 2 + TL / 2 + 3); wall(-X - 1, 5, -Z / 2, 1, 6, Z / 2 + 2); wall(X + 1, 5, -Z / 2, 1, 6, Z / 2 + 2); wall(0, 5, -Z - 1, X + 2, 6, 1);
  for (const s of [-1, 1]) { wall(s * (TW + (X - TW) / 2), 5, 1, (X - TW) / 2, 6, 1); wall(s * (TW + 1), 3, TL / 2, 1, 4, TL / 2 + 1); } wall(0, 8.6, 1, X, 4, 1); wall(0, 3, TL + 1, TW + 2, 4, 1); wall(0, 5.6, TL / 2, TW + 2, .9, TL / 2);
  for (const [x, z] of columns()) { K.statics.push(new Cyl(v(x, 3, z), H.COL + .03, 3, { surf: 'stone' }), new Cyl(v(x, .25, z), .78, .25, { surf: 'stone' }), new Cyl(v(x, .62, z), .6, .13, { surf: 'stone' })); }

  // signs hanging over each part of the hall
  for (const [s, z] of [['C   CANS AND BOXES', -2.2], ['L   LOST THINGS', -18.6], ['K   THINGS TO CLIMB', -36.6], ['V   CURVED AND RUSTED PIPES', -54.6], ['T   TUBES TO RIDE INSIDE', -72.6]]) for (const x of [-36, -18, 0, 18, 36]) K.at(0, 0).text(s, x, z < -10 ? 4.6 : 4.9, z, .52, { dim: .8 });
  K.at(0, 0).text('OBJECTS  >', -1.72, .62, 6.4, .70, { ry: 1.02, dim: .62 });

  cans(K); lost(K); climb(K); pipes(K); tubes(K);
  return { statics: K.statics, parts: K.parts, prints: K.prints, texts: K.texts, items: K.items, start: { pos: v(0, 0, TL - 5), yaw: 0 } };
}

// ------------------------------------------------------------ C: cans, boxes --
function cans(K) {
  K.item('C15', 'Noodle box', -6.6, -5.4, .1, (k) => {
    const o = { c: '#d9c79c', ro: .72, k: 1, b: .03 }, dk = { ...o, c: '#6b5a40' }; k.box(-2.1, 1.65, 0, .05, 1.65, 2.6, o).box(2.1, 1.65, 0, .05, 1.65, 2.6, o).box(0, 3.27, 0, 2.1, .05, 2.6, o).box(0, .05, 0, 2.1, .05, 2.6, dk).box(0, 1.65, -2.6, 2.1, 1.65, .05, dk);
    k.box(0, .03, 3.45, 2.05, .025, .85, { ...o, c: '#cfc8ba', rx: .02 }).box(-2.75, 1.6, 3.05, .03, 1.55, .72, { ...o, ry: -1.0 }).box(2.6, 1.6, 3.15, .03, 1.55, .66, { ...o, ry: .7 });
    k.print('noodle', 2.165, 1.65, 0, 5.1, 3.2, { ry: PI / 2 }).print('noodle', -2.165, 1.65, 0, 5.1, 3.2, { ry: -PI / 2 }).print('noodle', 0, 3.335, 0, 4.1, 5.1, { rx: -PI / 2 });
  }, 0, 4.6);
  K.item('C25', 'Chips bag', 7.4, -6.4, -.24, (k) => {
    const h = (u, w) => .04 + .42 * (max(0, 1 - (2 * w - 1) ** 6) * max(0, 1 - (2 * u - 1) ** 4)) * (.78 + .22 * sin(u * 9 + w * 5) * cos(w * 7)); k.sheet((u, w) => [(u - .5) * 5.4, h(u, w), (w - .5) * 7.4], 36, 40, { print: 'chips', vflip: 1, cu: 12, cv: 14, s: 'foil' });
  }, -.4, 4.05);
  K.item('C23', 'Spray can', 18, -11.7, .05, (k) => {
    k.rod(1.1, 1.05, 0, 1, 5.4, { rz: PI / 2, c: '#17130f', ro: .28, me: .3 }).rod(-2.55, 1.05, 0, .98, .36, { rz: PI / 2, c: '#d8c8a0', ro: .2, me: .9 }).rod(-3.6, 1.05, 0, 1.03, 1.8, { rz: PI / 2, c: '#a80f16', ro: .3 }).rod(-1.72, 1.05, 0, 1.02, .16, { rz: PI / 2, c: '#c9c2b4', ro: .25, me: .9, ghost: 1 }).rod(3.9, 1.05, 0, 1.02, .2, { rz: PI / 2, c: '#c9c2b4', ro: .25, me: .9, ghost: 1 });
    k.prints.push({ n: 'spray', g: new T.CylinderGeometry(1.008, 1.008, 4.6, 48, 1, true, 0, PI * 1.3), m: k.w(trs(1.1, 1.05, 0, 0, 0, PI / 2)) });
  }, -1, 1.5);
  K.item('C30', 'Juice box, sucked flat', -11, -15.4, .5, (k) => { // a wedge you can ride up
    const w = 1.7, L = 3.6, hi = 2.3, lo = .06, P = (x, y, z) => [x, y, z], o = { c: '#c4471d', ro: .42 };
    const top = (u, t) => P(-L + 2 * L * t, hi + (lo - hi) * t + .07 * sin(t * 8) * sin(PI * t), -w + 2 * w * u); k.sheet(top, 4, 14, { print: 'juicetop' });
    for (const s of [1, -1]) k.sheet((u, t) => P(-L + 2 * L * (s > 0 ? u : 1 - u), t * (hi + (lo - hi) * (s > 0 ? u : 1 - u)), s * w), 10, 2, s > 0 ? { print: 'juiceside' } : o); k.sheet((u, t) => P(-L, t * hi, -w + 2 * w * u), 2, 2, { c: '#2c6a34', ro: .5 });
    k.wire([[-3.3, 2.2, .6], [-3.7, 3.2, .7], [-4.1, 3.6, 1.0]], .1, { c: '#e9e2d0', ro: .4, ghost: 1 });
  }, .1, 2.0);
  K.item('C26', 'Cork', 0, -15.8, .06, (k) => { k.rod(0, .98, 0, .94, 3.6, { rz: PI / 2, r1: 1, c: '#a9713f', ro: .85, k: 5, s: 'cork' }); }, 0, 1.35);
  K.item('C12', 'Soup can', 9.4, -14.6, -.5, (k) => {
    k.pipe(line([-2.6, 1.72, 0], [0, 1.72, 0], [2.6, 1.72, 0]), 1.6, { th: .07, c: '#b3aa98', ci: '#8f8877', ro: .28, me: .9 }); k.prints.push({ n: 'soup', g: new T.CylinderGeometry(1.685, 1.685, 4.3, 56, 1, true), m: k.w(trs(0, 1.72, 0, 0, 0, PI / 2)) });
    for (const x of [-2.55, 2.55]) k.vis(new T.TorusGeometry(1.67, .07, 8, 48), trs(x, 1.72, 0, 0, PI / 2), STEEL); k.lathe([[0, 0], [1.5, .02], [1.55, .08]], 4.1, .1, .9, { ...STEEL, rz: -.1 });
  }, 0, 2.2);
  K.item('C18', 'Sardine tin', -19, -13.6, -.3, (k) => {
    const o = { c: '#c9b173', ro: .26, me: .9, b: .05 }; k.box(0, .06, 0, 2.9, .06, 1.9, o); for (const s of [-1, 1]) { k.box(0, .42, s * 1.86, 2.9, .4, .05, o).box(s * 2.86, .42, 0, .05, .4, 1.9, o); }
    for (let i = 0; i < 5; i++) k.ball(-1.9 + i * .95, .34, 0, .42, { sc: [.9, .62, 3.4], c: i % 2 ? '#7d8a91' : '#8f9aa0', ro: .18, me: .5, ghost: 1 }); K.solid(Box, trs(0, .3, 0), v(2.8, .2, 1.8), { surf: 'cheese' });
    k.sheet((u, t) => { const a = t * 4.4, r = .75 - t * .22; return [2.9 + (t < .25 ? t * 4 * 2.4 : 2.4 + sin((t - .25) * 5.2) * r), t < .25 ? .82 - t * 2.9 : .1 + r * (1 - cos((t - .25) * 5.2)), -1.8 + 3.6 * u]; }, 6, 30, { ...o, cu: 2, cv: 14 });
  }, -1.4, 2.4);
  K.item('C7', 'Breakfast, tipped over', 27.4, -5.2, .2, (k) => {
    const o = { c: '#d8a226', ro: .55, k: 1, b: .04 }; k.box(0, .75, 0, 2.6, .75, 3.4, o).print('cereal', 0, 1.515, 0, 5.1, 6.7, { rx: -PI / 2 }); k.box(0, .76, 5.2, 2.1, .05, 2.05, { ...o, c: '#cbb58a', rx: .385 });
    for (let i = 0; i < 9; i++) k.vis(new T.TorusGeometry(.3, .13, 10, 20), trs(3.6 + hash(i) * 2.2, .13 + (i % 3 === 0 ? .2 : 0), -2.6 + hash(i + 40) * 5, PI / 2 + (i % 3 === 0 ? .5 : 0)), { c: '#c08a3e', ro: .85, k: 5 });
  }, -3.6, 3.7);
  K.item('C21', 'Matchbox', -28, -5.6, .35, (k) => {
    const o = { c: '#2e4d7a', ro: .6, k: 1, b: .03 }; k.box(0, 1.22, 0, 2.2, .04, 1.7, o).box(0, .04, 0, 2.2, .04, 1.7, o).box(0, .62, 1.68, 2.2, .6, .04, { ...o, c: '#4d2c20', ro: .95 }).box(0, .62, -1.68, 2.2, .6, .04, { ...o, c: '#4d2c20', ro: .95 }).print('match', 0, 1.27, 0, 4.3, 3.3, { rx: -PI / 2 });
    k.box(2.6, .14, 0, 1.5, .04, 1.55, { ...o, c: '#cbbd9d' }); for (const s of [-1, 1]) k.box(2.6, .55, s * 1.55, 1.5, .42, .04, { ...o, c: '#cbbd9d' }); k.box(4.1, .55, 0, .04, .42, 1.55, { ...o, c: '#cbbd9d' });
    for (let i = 0; i < 7; i++) { const z = -1.2 + i * .4; k.box(2.3, .3 + (i % 2) * .12, z, 1.5, .06, .06, { c: '#dcc08a', ro: .8, k: 2, ghost: 1 }).ball(3.78, .3 + (i % 2) * .12, z, .13, { c: '#a3271c', ro: .9, ghost: 1 }); }
  }, .4, 2.4);
  K.item('C9', 'Fizz, two of them', 36.4, -14, 0, (k) => {
    const can = (x, y, z, o) => { k.rod(x, y, z, 1.1, 3.6, { ...o, c: '#1f7a72', ro: .22, me: .75 }); const m = trs(x, y, z, o.rx, o.ry, o.rz); for (const s of [-1, 1]) k.vis(new T.CylinderGeometry(s > 0 ? .92 : 1.1, s > 0 ? 1.1 : .9, .24, 36), m.clone().multiply(trs(0, s * 1.9, 0)), STEEL); k.prints.push({ n: 'fizz', g: new T.CylinderGeometry(1.106, 1.106, 3.4, 48, 1, true), m: k.w(m) }); };
    can(-2, 2.02, -1, {}); can(1.6, 1.1, .8, { rz: PI / 2, ry: .4 });
  }, 0, 2.7);
  K.item('C4', 'Shoebox lid', 45, -5.4, -.2, (k) => { const o = { c: '#8c3b2a', ro: .65, k: 1, b: .04 }; k.box(0, .05, 0, 3, .05, 2, o); for (const s of [-1, 1]) k.box(0, .3, s * 2, 3, .3, .05, o).box(s * 3, .3, 0, .05, .3, 2, o); }, 0, 2.6);
  K.item('C2', 'Six-pack rings', -45, -13, .2, (k) => { for (let i = 0; i < 6; i++) k.vis(new T.TorusGeometry(1.05, .1, 8, 36), trs((i % 3 - 1) * 2.1, .1, (i < 3 ? -1 : 1) * 1.05, PI / 2), { c: '#cfd6cf', ro: .2 }); }, 0, 2.8);
  K.item('C16', 'Egg box', -37, -13.4, -.15, (k) => { for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 1.7, z = (i < 3 ? -1 : 1) * .85; k.lathe([[.2, .1], [.62, .2], [.84, .8], [.92, .82], [.7, .1], [.5, 0]], x, 0, z, { c: '#8d8c80', ro: .95, k: 1 }); if (i !== 1 && i !== 5) k.ball(x, .95, z, .66, { sc: [1, 1.28, 1], c: i % 2 ? '#d9b48c' : '#e9dcc4', ro: .5 }); } }, 0, 2.3);
}

// ----------------------------------------------------------- L: lost things ---
function lost(K) {
  K.item('L3', 'Lost sneaker', 9.6, -23, -.5, sneaker, 0, 2.05);
  K.item('L33', 'Cotton buds', -5, -22.4, .12, (k) => { for (let i = 0; i < 4; i++) { const z = -1.8 + i * 1.1, a = (hash(i) - .5) * .3; const e = (x) => [cos(a) * x, -sin(a) * x + z]; k.rod(0, .16, z, .1, 5.2, { rz: PI / 2, ry: 0, rx: 0, c: '#e7e0cf', ro: .6 }); for (const s of [-1, 1]) k.ball(s * 2.85, .27, z, .27, { sc: [1.75, 1, 1], c: i === 2 && s > 0 ? '#c06a2c' : '#efe8d8', ro: 1, k: 6 }); } }, -2.2, 2.35);
  K.item('L7', 'Broken glasses', 2.6, -29.8, .1, (k) => {
    const o = { c: '#15100d', ro: .22 }; for (const s of [-1, 1]) { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; p.push([s * 1.75 + cos(a) * 1.5, .22 + (s > 0 ? .3 * (1 + sin(a)) * .4 : 0), sin(a) * 1.2]); } k.wire(p, .19, { ...o, closed: true }); }
    k.wire([[-.35, .3, -.2], [0, .42, -.35], [.35, .3, -.2]], .13, o).wire([[-3.2, .25, -.4], [-3.5, .3, -2], [-3.3, .3, -4.2], [-3.1, .14, -5]], .14, o).wire([[3.7, .15, 1.6], [4.6, .15, .2], [5.2, .15, -2.2]], .14, o); k.sheet((u, t) => { const a = t * 2 * PI; return [-1.75 + cos(a) * 1.4 * u, .2, sin(a) * 1.1 * u]; }, 3, 24, { c: '#5b6a66', ro: .04, me: .2, ghost: 1 });
  }, -.4, 1.75);
  K.item('L37', 'Smartphone, still on', -8.4, -31.4, 0, (k) => { k.box(0, .23, 0, 3.7, .2, 1.95, { c: '#1a1a1d', ro: .16, me: .7, b: .14, s: 'glass' }).print('phone', 0, .437, 0, 7.1, 3.6, { rx: -PI / 2 }); for (const x of [-2.9, -2.1]) k.box(x, .24, 1.96, .3, .07, .03, { c: '#555', ro: .3, me: .8, ghost: 1 }); }, -1.1, 2.35);
  K.item('L2', 'False teeth', -17.6, -23.4, .35, (k) => {
    for (const up of [0, 1]) { const y = up ? 1.75 : .5, tilt = up ? .16 : 0, p = []; for (let i = 0; i <= 12; i++) { const a = PI * (i / 12); p.push([cos(a) * 2.1, y + (up ? sin(a) * tilt * 4 : 0), sin(a) * 2.1 - .8]); } k.wire(p, .5, { c: '#9c1a22', ro: .16, step: .6 });
      for (let i = 0; i < 10; i++) { const a = PI * (.06 + .88 * i / 9), big = i > 2 && i < 7 ? 1.12 : 1; k.box(cos(a) * 2.18, y + (up ? -.42 + sin(a) * tilt * 4 : .5), sin(a) * 2.18 - .8, .28 * big, .34 * big, .2, { ry: PI / 2 - a, c: '#e9dcb6', ro: .16, b: .14, ghost: up }); } }
  }, .3, 2.15);
  K.item('L30', 'Fork', 17.4, -30.6, .22, (k) => { k.wire([[-4.2, .2, 0], [-1.5, .34, 0], [.8, .16, 0], [1.6, .2, 0]], .17, STEEL).box(2.1, .24, 0, .75, .07, .62, { ...STEEL, b: .07 }); for (let i = 0; i < 4; i++) k.wire([[2.7, .25, -.5 + i / 3], [3.6, .14, -.5 + i / 3], [4.7, .42, -.5 + i / 3]], .085, STEEL); }, -1.4, 1.15);
  K.item('L35', 'Hair clip', 27, -23.4, .5, (k) => { k.wire([[-2.6, .16, .3], [0, .3, .36], [2.4, .16, .3], [2.9, .16, 0], [2.4, .16, -.3], [0, .16, -.34], [-2.6, .16, -.3]], .13, { c: '#1d2a50', ro: .25, me: .6 }); }, -.6, 1.05);
  K.item('L9', 'Toothbrush', -27.4, -31.4, -.12, (k) => { k.wire([[-4.6, .3, 0], [-2, .36, 0], [.6, .22, 0], [2, .26, 0]], .27, { c: '#2c8a57', ro: .25 }).box(3, .28, 0, 1.15, .17, .42, { c: '#2c8a57', ro: .25, b: .15 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) k.rod(2.1 + i * .26, .72, -.26 + j * .26, .1, .62, { c: j === 1 ? '#4c9fc4' : '#ece7da', ro: .8, seg: 8, ghost: 1, rz: (hash(i * 3 + j) - .5) * .3 }); K.solid(Box, trs(3, .62, 0), v(1.05, .36, .36), { surf: 'cork' }); }, -1, 1);
  K.item('L12', 'Rubber duck', 18.6, -22.4, -.7, (k) => { const y = { c: '#e0a01c', ro: .24 }; k.ball(0, 1.05, .1, 1.35, { ...y, sc: [1.02, .82, 1.32] }).ball(0, 2.35, 1.0, .82, y).ball(0, 1.45, -1.4, .55, { ...y, sc: [.8, .7, 1.2], rx: .5 }).ball(0, 2.28, 1.8, .36, { c: '#c4501a', ro: .3, sc: [1.15, .42, 1.1] }); for (const s of [-1, 1]) k.ball(s * .42, 2.6, 1.62, .13, { c: '#120c08', ro: .08, ghost: 1 }).ball(s * 1.18, 1.25, -.1, .7, { ...y, sc: [.4, .62, 1.15], ghost: 1 }); }, 0, 2.35);
  K.item('L5', 'Tennis ball', -36.6, -22.2, 0, (k) => { k.ball(0, 1.5, 0, 1.5, { c: '#9fae3a', ro: 1, k: 6 }); const p = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, x = cos(a) + .33 * cos(3 * a), z = sin(a) - .33 * sin(3 * a), y = .94 * sin(2 * a), l = hypot(x, y, z); p.push([x / l * 1.5, 1.5 + y / l * 1.5, z / l * 1.5]); } k.wire(p, .045, { closed: true, c: '#e6e2cc', ro: .9, ghost: 1 }); }, 0, 1.9);
  K.item('L6', 'Pawn', -33.2, -31.2, 0, (k) => { k.lathe([[0, 3.6], [.3, 3.55], [.56, 3.3], [.62, 3], [.5, 2.66], [.36, 2.5], [.62, 2.42], [.62, 2.3], [.34, 2.2], [.4, 1.5], [.72, .8], [1, .62], [1, .4], [1.16, .3], [1.16, 0]].reverse(), 0, 0, 0, { c: '#b7814c', ro: .28, k: 2, seg: 40 }); }, 0, 1.6);
  K.item('L11', 'Lucky coin', 36.6, -23, .3, (k) => { k.rod(0, .1, 0, 1.9, .2, { c: '#b5762f', ro: .3, me: .9, seg: 64 }).rod(1.9, .42, .9, 1.4, .18, { rz: -.27, c: '#bfb8a8', ro: .26, me: .95, seg: 56 }).print('coin', 0, .206, 0, 3.6, 3.6, { rx: -PI / 2 }); }, 0, 2.3);
  K.item('L14', 'Dice', 27.4, -31.4, 0, (k) => { for (const [x, z, a, n] of [[-1.1, 0, .3, 5], [1.5, .5, -.5, 2]]) { k.box(x, .95, z, .95, .95, .95, { ry: a, c: '#e4d8bd', ro: .22, b: .2 }); const m = trs(x, .95, z, 0, a); const pip = (f, u, w) => k.vis(new T.SphereGeometry(.17, 14, 8), m.clone().multiply(f).multiply(trs(u, w, .87)), { c: '#241410', ro: .3 }); const F = [trs(0, 0, 0), trs(0, 0, 0, 0, PI / 2), trs(0, 0, 0, -PI / 2), trs(0, 0, 0, 0, PI), trs(0, 0, 0, 0, -PI / 2)]; const P = { 1: [[0, 0]], 2: [[-.45, -.45], [.45, .45]], 3: [[-.45, -.45], [0, 0], [.45, .45]], 5: [[-.45, -.45], [.45, .45], [0, 0], [.45, -.45], [-.45, .45]], 6: [[-.45, -.5], [-.45, 0], [-.45, .5], [.45, -.5], [.45, 0], [.45, .5]] }; [n, 3, 6, 1, 2].forEach((c, i) => P[c].forEach(([u, w]) => pip(F[i], u, w))); } }, 0, 1.9);
  K.item('L19', 'A jack without a king', 36, -31.4, .4, (k) => k.box(0, .035, 0, 1.65, .025, 2.3, { c: '#dcc994', ro: .5, b: .02 }).print('cja', 0, .064, 0, 3.26, 4.56, { rx: -PI / 2 }), 0, 2.75);
  K.item('L21', 'Pencil stub', 45, -31.2, .3, (k) => { k.rod(0, .42, 0, .42, 5, { rz: PI / 2, seg: 6, c: '#c98a1c', ro: .35 }).rod(3.1, .42, 0, .42, 1.2, { rz: -PI / 2, r1: .1, seg: 12, c: '#d6b07c', ro: .8, k: 2 }).rod(3.8, .42, 0, .1, .3, { rz: -PI / 2, r1: .01, seg: 10, c: '#22201f', ro: .4, ghost: 1 }).rod(-2.75, .42, 0, .43, .6, { rz: PI / 2, ...STEEL }).rod(-3.3, .42, 0, .4, .6, { rz: PI / 2, c: '#c0605c', ro: .9 }); }, 0, 1);
  K.item('L24', 'Lonely sock', -45, -23, .4, (k) => { const R = [[-2.8, .5, -.9], [-1.2, .52, -.5], [.3, .5, 0], [1.3, .5, 1], [1.5, .46, 2.3]]; const c = line(...R); k.vis(new T.TubeGeometry(c, 40, .75, 16), trs(0, 0, 0).scale(v(1, .7, 1)), { c: '#6a7c8c', ro: 1, k: 4 }); for (let i = 0; i < 6; i++) { const p = c.getPointAt(i / 5); k.solid(Ball, trs(p.x, p.y * .7, p.z), .55, { surf: 'cloth' }); } }, 0, 3.4);
}
function sneaker(k) { // lofted from heel (s = 0) to toe (s = 1)
  const L = 7.4, mixK = (a, s) => { let i = 1; while (i < a.length - 1 && a[i][0] < s) i++; const [s0, x0] = a[i - 1], [s1, x1] = a[i], t = min(1, max(0, (s - s0) / (s1 - s0))); return x0 + (x1 - x0) * t * t * (3 - 2 * t); };
  const wid = [[0, .55], [.08, 1.0], [.3, 1.02], [.62, 1.3], [.85, 1.22], [.96, .85], [1, .35]], hgt = [[0, 2.3], [.05, 2.5], [.28, 2.35], [.42, 2.15], [.62, 1.25], [.85, .85], [.96, .62], [1, .3]], X = (s) => -L / 2 + L * s;
  const up = (u, s) => { const a = PI * u, c = cos(a), w = mixK(wid, s), h = mixK(hgt, s); return [X(s), .35 + (h - .1) * abs(sin(a)) ** .62, Math.sign(c) * abs(c) ** .7 * w]; };
  k.sheet(up, 28, 40, { c: '#3c4042', ro: .9, k: 4, cu: 10, cv: 14, s: 'cloth' });
  k.sheet((u, s) => { const a = 2 * PI * u, w = mixK(wid, s) + .13, c = cos(a), q = sin(a); return [X(s) * 1.02, .26 + .26 * Math.sign(q) * min(1, abs(q) * 1.6), Math.sign(c) * min(1, abs(c) * 1.5) * w]; }, 24, 40, { c: '#d9d0ba', ro: .7, ghost: 1 }).solid(Box, trs(-.2, .26, 0), v(3.2, .26, 1.1), { surf: 'cloth' });
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) k.sheet((u, t) => { const s = .2 + i * .1 + t * .22, b = up(z > 0 ? .06 + .34 * t : .94 - .34 * t, s + u * .045); return [b[0], b[1] + .012, b[2] * 1.012 + z * .012]; }, 2, 12, { c: '#b3261c', ro: .7, ghost: 1 });
  k.ball(-2.35, 2.42, 0, .92, { sc: [1.1, .16, .82], c: '#120c0a', ro: 1, ghost: 1 }); for (let i = 0; i < 5; i++) { const s = .43 + i * .05, a = up(.3, s), b = up(.5, s), c = up(.7, s + .02); k.wire([a, [b[0], b[1] + .06, 0], c], .06, { c: '#b3261c', ro: .9, k: 4, ghost: 1 }); }
}

// ------------------------------------------------------- K: things to climb ---
const ramp = (k, x, z, w, l, h, o = {}) => { const a = atan2(h, l), y = h / 2 - .05; return k.box(x, y, z, w / 2, .05, hypot(h, l) / 2, { rx: a, ...o }); }; // rises towards -z
function climb(K) {
  K.item('K13', 'Frying pan', 0, -41.2, 0, (k) => {
    k.lathe([[0, .16], [2.7, .16], [3.1, .3], [3.42, .72], [3.55, .74]], 0, 0, 0, { c: '#14100e', ro: .34, me: .4, seg: 72 }).lathe([[3.55, .74], [3.5, .66], [3.2, .2], [2.8, .02], [0, 0]], 0, 0, 0, { c: '#a01218', ro: .22, seg: 72 }); k.vis(new T.TorusGeometry(3.52, .06, 8, 72), trs(0, .74, 0, PI / 2), { c: '#a01218', ro: .22 });
    k.box(5.1, .95, -.6, 1.75, .13, .34, { ry: .12, rz: .1, c: '#17110e', ro: .4, b: .12 }).print('egg', -1.0, .175, .5, 2.9, 2.5, { rx: -PI / 2 }).ball(-1.0, .2, .5, .5, { sc: [1, .36, 1], c: '#d9771a', ro: .12, ghost: 1 });
  }, .8, 4.15);
  K.item('K7', 'Block stairs', -9.6, -41, 0, (k) => { const n = 15, r = 1.5; for (let i = 0; i < n; i++) { const a = i * .3 + .2, h = .15; k.box(sin(a) * r, .15 + i * .3, cos(a) * r, 1.45, h, .5, { ry: a + PI / 2, c: ['#cfa56a', '#c39657', '#d8b27c'][i % 3], ro: .7, k: 2, b: .03 }); if (i > 1) for (let y = i - 2; y >= 0; y -= 2) k.box(sin(a) * (r + .1), .15 + y * .3, cos(a) * (r + .1), 1.25, h, .42, { ry: a + PI / 2 + (hash(i * 9 + y) - .5) * .12, c: ['#c39657', '#cfa56a'][y & 1], ro: .7, k: 2, b: .03 }); } }, 0, 3.6);
  K.item('K2', 'House of cards', 17.4, -41.4, 0, (k) => {
    const c = { c: '#dcc994', ro: .5, b: .02 }, W = 1.65, Y = 2.75, A = .42, l = Y / sin(A); // two cards long, up to a platform
    for (const s of [1, -1]) { const z = s * (1.6 + cos(A) * l / 2); k.box(0, Y / 2, z, W, .025, l / 2, { ...c, rx: s * A }); for (const q of [0, 1]) { const f = (q + .5) / 2, zz = s * (1.6 + cos(A) * l * (1 - f)), yy = Y * f; k.print(s > 0 ? ['c7s', 'cah'][q] : ['c5c', 'cja'][q], 0, yy + .034 * cos(A) + .004, zz + s * .034 * sin(A), W * 1.98, l / 2 - .03, { rx: -PI / 2 + s * A }); } k.box(0, .99, s * 2.62, W * .9, .025, 1.06, { ...c, rx: s * (-PI / 2 + .42) + (s < 0 ? PI : 0) }); }
    k.box(0, Y + .02, 0, 2.35, .025, 1.72, c).print('ckc', 0, Y + .049, 0, 3.4, 4.66, { rx: -PI / 2, rz: PI / 2 });
    for (const x of [-1.5, 1.5]) k.box(x, Y / 2, 0, .025, Y / 2 - .02, 1.5, { ...c, rz: x < 0 ? .07 : -.07 }); for (const [n, x, z, a] of [['c5c', 4.0, 2.4, .5], ['cab', -4.5, 1.2, -.35]]) k.box(x, .035, z, 1.65, .025, 2.3, { ...c, ry: a }).print(n, x, .064, z, 3.26, 4.56, { rx: -PI / 2, rz: a });
  }, -2.6, 8.4);
  K.item('K9', 'Spirit level', -19.4, -40.4, .1, (k) => { k.box(0, .7, 0, 3.7, .7, .62, { c: '#c98a14', ro: .3, b: .05 }).print('level', 0, .7, .626, 7.2, 1.3).print('level', 0, .7, -.626, 7.2, 1.3, { ry: PI }); for (const s of [-1, 1]) k.box(s * 5.35, .67, 0, 1.78, .05, .85, { rz: -s * .405, c: '#98201a', ro: .5 }).box(s * 4.6, .4, 0, .8, .4, .5, { c: '#98201a', ro: .6, rz: -s * .3 }); }, 0, 1.4);
  K.item('K4', 'Ring stacker', 27, -41.4, 0, (k) => { ['#a31419', '#c4581a', '#c79a1c', '#2e7d3c', '#1f5c86'].forEach((c, i) => { const r = 3.3 - i * .55; k.statics.push(new Cyl(v(27, .22 + i * .44, -41.4), r, .22, { surf: 'plastic' })); k.lathe([[0, .02], [r - .2, .02], [r - .04, .1], [r, .22], [r - .04, .34], [r - .2, .43], [0, .43]], 0, i * .44, 0, { c, ro: .26, seg: 64, ghost: 1 }); }); k.rod(0, 2.6, 0, .24, .9, { c: '#e3d8bf', ro: .4 }).ball(0, 3.1, 0, .34, { c: '#e3d8bf', ro: .3 }); }, 0, 3.8);
  K.item('K5', 'Race track, going up', 27.2, -50, 0, (k) => {
    const R = 3.0, w = 1.0, turns = 1.75, top = 4.6, f = (t) => [PI * .5 + t * turns * 2 * PI, .05 + top * min(1, t * 1.02)]; const o = { c: '#b5431a', ro: .36, s: 'plastic' };
    k.sheet((u, t) => { const [a, y] = f(t), x = (u - .5) * 2; return [cos(a) * (R + x * w), y + .2 * abs(x) ** 5, sin(a) * (R + x * w)]; }, 8, 110, { ...o, cu: 4, cv: 54 }); for (let i = 1; i < 8; i++) { const [a, y] = f(i / 8 + .06); k.rod(cos(a) * (R + 1.1), y / 2, sin(a) * (R + 1.1), .07, y, { c: '#3a2a1e', ro: .5, me: .3, seg: 8 }); }
  }, 0, 4.4);
  K.item('K17', 'Pool sandal', -27.8, -49.6, .3, (k) => {
    const wd = (t) => 1.35 * (.78 + .22 * sin(PI * min(1, t * 1.15))) * sqrt(max(0, 1 - abs(2 * t - 1) ** 6)); for (const y of [.02, .5]) k.sheet((u, t) => [(u - .5) * 2 * wd(t), y, 3.4 - 6.8 * t], 6, 40, { c: '#d6c79c', ro: .8, k: 5, ghost: 1 }); k.sheet((u, t) => { const a = t * 2 * PI, s = .5 - .5 * cos(a), side = a < PI ? 1 : -1; return [side * wd(s), .02 + .48 * u, 3.4 - 6.8 * s]; }, 3, 90, { c: '#d6c79c', ro: .8, ghost: 1 }).solid(Box, trs(0, .25, 0), v(1.18, .25, 3.1), { surf: 'cork' });
    k.sheet((u, t) => { const a = PI * t; return [cos(a) * 1.62, .12 + sin(a) * 2.45, -.1 - u * 2.5 + sin(a) * .25]; }, 6, 28, { c: '#17683c', ro: .35, cu: 3, cv: 12, s: 'plastic' }).sheet((u, t) => { const a = PI * t; return [cos(a) * 1.54, .1 + sin(a) * 2.36, -.1 - u * 2.5 + sin(a) * .25]; }, 6, 28, { c: '#0f4a2a', ro: .7, ghost: 1 });
  }, 0, 4.0);
  K.item('K8', 'Record on a reel', 9.4, -49.6, .2, (k) => { k.rod(0, .7, -1.7, .75, 1.1, { c: '#8c1a18', ro: .4 }).rod(0, .12, -1.7, 1.25, .24, { c: '#8c1a18', ro: .4 }).rod(0, 1.3, -1.7, 1.25, .2, { c: '#8c1a18', ro: .4 }); const m = { rx: .3, c: '#0e0c0c', ro: .2, me: .3, seg: 72, s: 'plastic' }; k.rod(0, .86, .55, 2.85, .07, m).print('record', 0, .905, .565, 5.6, 5.6, { rx: -PI / 2 + .3 }); }, 0, 3.8);
  K.item('K10', 'Tape measure', 36, -49.8, -.25, (k) => { k.box(0, 1.35, 0, 1.55, 1.35, .75, { c: '#1a1614', ro: .4, b: .42 }).box(0, 1.35, 0, .62, 1.37, .78, { c: '#c88a16', ro: .35, b: .12, ghost: 1 }).print('longway', -.95, 1.4, .762, 1.1, 1.5); k.sheet((u, t) => [1.4 + t * 6, .05 + .05 * (2 * u - 1) ** 2, (u - .5) * 1.0], 4, 12, { print: 'tape' }).box(7.4, .14, 0, .03, .14, .5, STEEL); }, 1.6, 1.5);
  K.item('K15', 'Paper plane', -17.8, -50, .7, (k) => { const o = { c: '#e2dac4', ro: .85, k: 1 }; for (const s of [-1, 1]) k.sheet((u, t) => [s * u * 1.9 * t, .75 + u * .28, -2.7 + 5.4 * t], 3, 8, o).sheet((u, t) => [s * (1 - u) * .05, .1 + (.65 * u) * (.35 + .65 * t) + (1 - t) * .3 * (1 - u), -2.7 + 5.4 * t], 2, 8, { ...o, c: '#bfb69e' }); }, 0, 3.4);
  K.item('K11', 'Ironing board', -36.6, -41, .1, (k) => {
    const wd = (t) => 1.25 * sqrt(max(0, 1 - max(0, 2 * t - 1) ** 3)); k.sheet((u, t) => [(u - .5) * 2 * wd(t), 2.2, 4 - 8 * t], 6, 32, { c: '#4a6270', ro: .95, k: 4, cu: 2, cv: 12, s: 'cloth' }).sheet((u, t) => [(u - .5) * 1.96 * wd(t), 2.08, 4 - 8 * t], 4, 32, { c: '#777', ro: .5, me: .6, ghost: 1 }); for (const s of [-1, 1]) for (const e of [-1, 1]) k.wire([[s * .75, .05, e * 2.4], [s * .5, 1.1, 0], [s * .4, 2.05, -e * 2]], .06, { ...STEEL, ghost: 1 }); ramp(k, 0, 6.6, 1.7, 5.3, 2.2, { c: '#c79a4a', ro: .45, k: 2, b: .02 }); k.print('ruler', 0, 1.107, 6.602, 1.68, 5.72, { rx: -PI / 2 + atan2(2.2, 5.3) });
  }, -2.3, 8.6);
  K.item('K1', 'Three good books', 45.4, -41.2, -.15, (k) => { let y = 0; for (const [w, h, l, c, a] of [[2.9, .42, 3.6, '#5a2320', 0], [2.6, .36, 3.0, '#1f4a52', .2], [2.2, .4, 2.4, '#7a6a2c', -.15]]) { k.box(0, y + h, 0, w, h, l, { ry: a, c, ro: .6, k: 4, b: .05 }).box(.09, y + h, 0, w - .06, h - .07, l + .015, { ry: a, c: '#d8cba6', ro: .9, k: 1, b: .02, ghost: 1 }); y += h * 2; } ramp(k, 0, 5.6, 2, 4.2, .84, { c: '#cfa56a', k: 2, ro: .7 }); }, 0, 8);
  K.item('K12', 'Stepping buttons', -45, -50, 0, (k) => { ['#7a1f2b', '#c9a24a', '#2f5f4a', '#31456e', '#b9b0a0'].forEach((c, i) => { const h = .3 + i * .42, x = -2.4 + i * 1.25, z = i % 2 ? .9 : -.9; k.rod(x, h / 2, z, .95, h, { c, ro: .24, seg: 40 }); for (const [a, b] of [[-.22, -.22], [.22, .22], [-.22, .22], [.22, -.22]]) k.rod(x + a, h + .003, z + b, .09, .01, { c: '#100a08', ro: 1, seg: 12, ghost: 1 }); }); }, 0, 2.7);
}

// -------------------------------------------------------------- V, T: pipes ---
const arcPath = (cx, cz, r, a0, a1, y, lead = 0, tail = 0) => { const p = [], n = 14, at = (a) => [cx + cos(a) * r, y, cz + sin(a) * r], dir = Math.sign(a1 - a0), T0 = [-sin(a0) * dir, cos(a0) * dir], T1 = [-sin(a1) * dir, cos(a1) * dir], s = at(a0), e = at(a1); if (lead) p.push([s[0] - T0[0] * lead, y, s[2] - T0[1] * lead], [s[0] - T0[0] * lead / 2, y, s[2] - T0[1] * lead / 2]); for (let i = 0; i <= n; i++) p.push(at(a0 + (a1 - a0) * i / n)); if (tail) p.push([e[0] + T1[0] * tail / 2, y, e[2] + T1[1] * tail / 2], [e[0] + T1[0] * tail, y, e[2] + T1[1] * tail]); return line(...p); };
function pipes(K) {
  const R = 1.95, Y = R + .13; const P = (path, o = {}) => (k) => k.pipe(path, o.R || R, { ...RUST, flange: [.004, .996], ...o });
  K.item('V7', 'Huge dip', 0, -58.5, 0, P(line(...Array.from({ length: 25 }, (_, i) => { const t = i / 24, x = -11.5 + 23 * t; return [x, Y + 1.25 * sin(2 * PI * t) ** 2 * (t > .03 && t < .97 ? 1 : 0), 0]; })), { flange: [.004, .5, .996] }), 0, 2.6);
  K.item('V5', 'Big S-bend', 0, -67.5, 0, P(line(...Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [-9.5 + 19 * t, Y, 1.0 * sin(t * 2 * PI)]; }))), 0, 3.4);
  K.item('V9', 'Big U-turn', -22.5, -63, 0, P(arcPath(0, 0, 4.5, PI / 2, PI * 1.5, Y, 5.4, 5.4), { flange: [.004, .3, .7, .996] }), 2.4, 7.1);
  K.item('V16', 'Huge rusted bend 45', 20.8, -58.6, 0, P(arcPath(0, 7.4, 7.4, -PI * .72, -PI * .34, 2.2), { R: 2.05, c: '#5a2c1a', ci: '#4a1f12', hole: (s, a) => { const n = sin(s * 17 + a * 23) * sin(a * 31 - s * 9) + .35 * sin(s * 41 + a * 60); return a > .1 && a < .95 && !(a > .6 && a < .9) && n > .52; } }), 0, 3.7);
  K.item('V3', 'Huge wide bend 45', 27.2, -67.4, 0, P(arcPath(0, -7, 7, PI * .3, PI * .7, 2.35), { R: 2.2 }), 0, 3.3);
  K.item('V2', 'Big wide bend 90', 40.5, -63, 0, P(arcPath(0, 0, 4.5, PI / 2, 0, Y, 3.6, 3.6)), 1.4, 7.1);
  K.item('V11', 'Iron wheel', -38, -58.4, .3, (k) => { k.vis(new T.TorusGeometry(2.3, .3, 14, 60), trs(0, .32, 0, PI / 2), RUST).ball(0, .5, 0, .6, RUST); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; k.rod(cos(a) * 1.3, .36, sin(a) * 1.3, .15, 2, { ...RUST, rz: PI / 2, ry: -a }); } K.solid(Cyl2, trs(0, .3, 0), 2.55, .28, { surf: 'metal' }); }, 0, 3.1);
  K.item('V12', 'Elbow, let go', -46, -67.4, -.4, P(arcPath(-2, 2.6, 3.4, -PI / 2, 0, 1.5), { R: 1.35 }), 0, 3);
  K.item('V14', 'Old drain with windows', 47, -76.4, 0, P(line([-8, 2.2, 0], [0, 2.2, 0], [8, 2.2, 0]), { R: 2.05, hole: (s, a) => { const w = s * 6 % 1; return a > .12 && a < .38 && w > .22 && w < .78; } }), 0, 2.8);
}
const Cyl2 = Rod; // same shape, clearer at the call site
function tubes(K) {
  const straight = (l, y) => line([-l / 2, y, 0], [0, y, 0], [l / 2, y, 0]);
  K.item('T2', 'Loo roll', -9.2, -76.6, .25, (k) => k.pipe(straight(4.6, 1.76), 1.68, { th: .08, c: '#a9835a', ci: '#9b7850', ro: .9, k: 1, s: 'cork' }), 0, 2.3);
  K.item('T4', 'Wire tunnel', 9, -76.5, 0, (k) => { const L = 11, R = 1.95; k.pipe(straight(L, R + .1), R, { th: .1, unseen: true, s: 'metal' }); const o = { c: '#4a3a2c', ro: .35, me: .85 }; for (let i = 0; i <= 11; i++) k.vis(new T.TorusGeometry(R + .05, .07, 8, 40), trs(-L / 2 + i * L / 11, R + .1, 0, 0, PI / 2), o); for (let j = 0; j < 12; j++) { const a = j / 12 * 2 * PI; k.vis(new T.CylinderGeometry(.05, .05, L, 8), trs(0, R + .1 + sin(a) * (R + .06), cos(a) * (R + .06), 0, 0, PI / 2), o); } }, 0, 2.6);
  K.item('T1', 'Half pipe', -22, -76.6, 0, (k) => { const L = 13; k.sheet((u, t) => { const a = PI * (1.02 + .96 * u); return [-L / 2 + L * t, 2.3 + sin(a) * 2.2, cos(a) * 2.9]; }, 20, 16, { c: '#6d6a62', ro: .55, me: .4, k: 3, cu: 14, cv: 13, s: 'metal' }); for (const s of [-1, 1]) for (const x of [-5, 0, 5]) k.box(x, .9, s * 2.55, .12, .95, .3, { ...WOOD, c: '#5b4029' }); }, 0, 3.6);
  K.item('T6', 'Concrete drain', 26, -76.6, 0, (k) => k.pipe(straight(12, 2.2), 1.95, { th: .24, c: '#7c766a', ci: '#5f5a50', ro: .92, k: 1, s: 'stone' }), 0, 2.8);
  K.item('T8', 'Slinky', -36, -76.6, .15, (k) => { const L = 7.5, R = 1.8, n = 15, p = []; for (let i = 0; i <= n * 20; i++) { const a = i / 20 * 2 * PI; p.push(v(-L / 2 + L * i / (n * 20), R + .1 + sin(a) * R, cos(a) * R)); } k.vis(new T.TubeGeometry(new T.CatmullRomCurve3(p), n * 28, .08, 8), trs(0, 0, 0), STEEL).pipe(straight(L, R + .1), R - .04, { th: .1, unseen: true, s: 'metal' }); }, 0, 2.3);
  K.item('T9', 'Long way through', 0, -85.4, 0, (k) => k.pipe(line([-20, 2.1, 0], [-10, 2.1, .6], [0, 2.1, -.5], [10, 2.1, .6], [20, 2.1, 0]), 1.95, { ...RUST, c: '#57504a', flange: [.003, .25, .5, .75, .997] }), 0, 3.1);
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = s * (30 + hash(i) * 24), z = -83 - hash(i + 9) * 5.5; K.at(x, z, hash(i + 3) * 6).box(0, .2 + (i % 5 === 0 ? .3 : 0), 0, .55, .2, .27, { c: ['#7a3a26', '#8a4a30', '#5e3022'][i % 3], ro: .95, k: 1, b: .04, rz: (hash(i + 7) - .5) * .5 }); }
  K.at(-42, -86).text('G   GUNK AND RUBBLE', 0, 4.4, 1.4, .5, { dim: .8 });
}
