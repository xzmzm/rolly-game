// MeshBuilder: merges bevelled boxes, cylinders, tubes and decals per material.
import * as T from 'three';
import { mats } from './core.js';
const M = new T.Matrix4(), v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), C = new T.Color();
const FACES = [[0, 1, 2], [0, -1, 2], [1, 1, 0], [1, -1, 0], [2, 1, 0], [2, -1, 0]]; // axis, sign, grain axis
export const hash = (x) => { x = Math.sin(x * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class MB {
  constructor() { this.s = {}; this.seed = 1; }
  sub(k) { return this.s[k] ||= { p: [], n: [], u: [], c: [], i: [] }; }
  rnd() { return hash(this.seed++); }
  // Bevelled box; the bevel shares face normals so it shades like rounded wood.
  box(mat, m, hx, hy, hz, color, { ch = .035, grain = 2, uv = null } = {}) {
    const s = this.sub(mat), h = [hx, hy, hz], b = s.p.length / 3; nm.getNormalMatrix(m); C.set(color); const vr = Math.floor(this.rnd() * 4), off = this.rnd(); ch = Math.min(ch, hx * .8, hy * .8, hz * .8);
    const at = {};
    for (const [ax, sg] of FACES) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, g = ax === grain ? (hx > hy ? 1 : 0) : grain, o = 3 - ax - g; n.set(0, 0, 0).setComponent(ax, sg).applyMatrix3(nm).normalize();
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
        v.setComponent(ax, sg * h[ax]); v.setComponent(a1, s1 * (h[a1] - ch)); v.setComponent(a2, s2 * (h[a2] - ch));
        const L = v.getComponent(g), W = v.getComponent(o); at[`${ax}${sg}${s1}${s2}`] = s.p.length / 3; s.c.push(C.r, C.g, C.b);
        s.u.push((vr + .5 + W / Math.max(1.15, h[o] * 2) * .94) / 4, off + L / 6.4); v.applyMatrix4(m); s.p.push(v.x, v.y, v.z); s.n.push(n.x, n.y, n.z);
      }
    }
    const id = (ax, sg, o) => { const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; return at[`${ax}${sg}${o[a1]}${o[a2]}`]; };
    const tri = (a, b2, c) => { const P = s.p, q = (k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], A = q(a), B = q(b2), D = q(c); // orient outward from centre
      const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], cx = m.elements[12], cy = m.elements[13], cz = m.elements[14];
      const w = (e[1] * f[2] - e[2] * f[1]) * (A[0] - cx) + (e[2] * f[0] - e[0] * f[2]) * (A[1] - cy) + (e[0] * f[1] - e[1] * f[0]) * (A[2] - cz); w > 0 ? s.i.push(a, b2, c) : s.i.push(a, c, b2); };
    for (const [ax, sg] of FACES) { const k = (s1, s2) => at[`${ax}${sg}${s1}${s2}`]; tri(k(-1, -1), k(1, -1), k(1, 1)); tri(k(-1, -1), k(1, 1), k(-1, 1)); }
    for (let ax = 0; ax < 3; ax++) { const b1 = (ax + 1) % 3, b2 = (ax + 2) % 3; for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { const o0 = [0, 0, 0], o1 = [0, 0, 0]; o0[b1] = o1[b1] = s1; o0[b2] = o1[b2] = s2; o0[ax] = -1; o1[ax] = 1; const p = id(b1, s1, o0), q = id(b1, s1, o1), r = id(b2, s2, o0), t = id(b2, s2, o1); tri(p, q, t); tri(p, t, r); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const o = [x, y, z]; tri(id(0, x, o), id(1, y, o), id(2, z, o)); }
    return this;
  }
  // Any three geometry, transformed.
  geo(mat, g, m, color) {
    const s = this.sub(mat), b = s.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color; nm.getNormalMatrix(m); C.set(color ?? '#fff');
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); s.p.push(v.x, v.y, v.z); s.n.push(n.x, n.y, n.z); s.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (K && color === undefined) s.c.push(K.getX(i), K.getY(i), K.getZ(i)); else s.c.push(C.r, C.g, C.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) s.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) s.i.push(b + i); return this;
  }
  cyl(mat, m, r0, r1, h, color, seg = 14) { return this.geo(mat, new T.CylinderGeometry(r1, r0, h, seg), m, color); }
  ball(mat, m, r, color, seg = 14) { return this.geo(mat, new T.SphereGeometry(r, seg, Math.ceil(seg * .7)), m, color); }
  // Atlas cell on a quad facing +Z of m.
  decal(m, w, h, cell, color = '#fff') { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv, cx = cell % 4, cy = cell >> 2; for (let i = 0; i < 4; i++) u.setXY(i, (cx + .02 + u.getX(i) * .96) / 4, 1 - (cy + .02 + (1 - u.getY(i)) * .96) / 2); return this.geo('decal', g, m, color); }
  tube(mat, pts, r, color, seg = 24, rad = 6) { return this.geo(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, rad), M.identity(), color); }
  build(shadow = true) {
    const G = new T.Group();
    for (const [k, s] of Object.entries(this.s)) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(s.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(s.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(s.c, 3)); g.setIndex(s.i);
      const m = new T.Mesh(g, mats[k]); m.castShadow = shadow && k !== 'decal' && k !== 'bulb'; m.receiveShadow = true; G.add(m);
    }
    return G;
  }
}
const Yx = new T.Vector3(0, 1, 0), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1);
export const mat4 = (p, yaw = 0, pitch = 0, roll = 0) => new T.Matrix4().compose(p, new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')), one);
export const off = (m, x, y, z, rx = 0, ry = 0, rz = 0) => m.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), one));
