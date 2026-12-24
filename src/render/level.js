// Turns level data into carpentry.
import * as T from 'three';
import { MB, mat4, off, hash } from './mb.js';
import { mats, geo, col, patch, tex, GU } from './core.js';
const V = T.Vector3, ID = new T.Matrix4(), WOODD = '#8a5a38', PAINT = { yellow: '#f0b62c', blue: '#2f7fae', red: '#d23b26', cream: '#f3e7cf' };
const D = new T.Object3D(), up = new V(0, 1, 0), bulbs = [];
const C = (r, g, b) => new T.Color(r, g, b);
const plankCol = (b, t = 1) => { const a = .8 + b.rnd() * .38, h = b.rnd() * .1 - .05; return C(a * t * (1 + h), a * t, a * t * (1 - h * 1.4)); };

export function planks(b, m, w, l, o = {}) {
  const n = Math.max(2, Math.round((w + .2) / 1.12)), pw = (w + .22) / n, L = l + .22;
  for (let i = 0; i < n; i++) {
    let z = -L / 2 - (i % 2 ? b.rnd() * 2 : 0), first = true; const x = -(w + .22) / 2 + pw * (i + .5);
    while (z < L / 2 - .02) {
      let e = z + 3.4 + b.rnd() * 3.2; const s = Math.max(z, -L / 2); if (L / 2 - e < 1.5) e = L / 2; e = Math.min(e, L / 2);
      if (e - s > .1) {
        const mm = off(m, x, -.06 + (b.rnd() - .5) * .014, (s + e) / 2, 0, 0, 0), end = o.ends && (s < -L / 2 + .01 || e > L / 2 - .01);
        b.box('wood', mm, pw / 2 - .012, .062, (e - s) / 2 - .012, plankCol(b, o.tint || 1), { ch: .018 });
        for (const q of [s + .17, e - .17]) for (const k of [-.27, .27]) b.geo('paint', NAIL, off(m, x + k * pw, .0105, q, -Math.PI / 2), '#3a2415');
      } z = e; first = false;
    }
  }
}
const NAIL = new T.CircleGeometry(.034, 7);
function platform(b, m, { w, l, th = .9, stripe = 'yellow', tint, style }) {
  planks(b, m, w, l, { tint }); const h = (th - .12) / 2, y = -.12 - h, dk = '#b87a4c';
  for (const s of [-1, 1]) {
    b.box('wood', off(m, s * (w / 2 - .13), y, 0), .13, h, l / 2 - .05, dk); b.box('wood', off(m, 0, y, s * (l / 2 - .13)), w / 2 - .02, h, .13, dk, { grain: 0 });
    if (stripe) b.box('paint', off(m, 0, -.12 - Math.min(.2, h * .8), s * (l / 2 + .012)), w / 2 - .42, Math.min(.12, h * .55), .03, PAINT[stripe], { ch: .02 });
    if (th > .5) for (const x of [-1, 1]) b.box('wood', off(m, x * (w / 2 - .14), y - .03, s * (l / 2 - .14)), .2, h + .05, .2, '#a86c42', { grain: 1 });
  }
  b.box('paint', off(m, 0, -.15, 0), w / 2 - .2, .02, l / 2 - .2, '#2a170c', { ch: .005 });
  for (let z = -l / 2 + 2.4; z < l / 2 - 1.4; z += 2.6) b.box('wood', off(m, 0, -.24, z), w / 2 - .2, .12, .12, dk, { grain: 0 });
  if (style === 'beam') for (const s of [-1, 1]) b.box('paint', off(m, 0, .004, s * (l / 2 - .3)), w / 2 + .06, .03, .34, PAINT.yellow, { ch: .02 });
}
function toyBlock(b, m, s, face, hs = s, sides = [0, 1, 2, 3]) {
  b.box('paint', m, s / 2, hs / 2, s / 2, '#3a86b0', { ch: .07 });
  for (const k of sides) { const r = off(m, 0, 0, 0, 0, k * Math.PI / 2), q = off(r, 0, 0, s / 2 + .006); b.decal(q, s * .8, hs * .8, 5, PAINT.cream); b.decal(off(r, 0, 0, s / 2 + .016), Math.min(s, hs) * .74, Math.min(s, hs) * .74, face); }
}
function post(b, m, x, z, h = 1.05) { b.cyl('wood', off(m, x, h / 2, z), .125, .1, h, '#b0754a', 10); b.cyl('brass', off(m, x, h + .02, z), .13, .13, .07, '#d9a13c', 12); b.ball('brass', off(m, x, h + .13, z), .125, '#e8b04a', 12); }
function rope(b, m, a, c, sag = .24) { const p = []; for (let i = 0; i <= 8; i++) { const k = i / 8; p.push(new V().lerpVectors(a, c, k).add(new V(0, -4 * sag * k * (1 - k), 0)).applyMatrix4(m)); } b.tube('rope', p, .042, '#d9ab63', 12, 6); }
export function lampPost(b, m, x, z, h = 3) {
  b.cyl('wood', off(m, x, h / 2, z), .12, .085, h, '#a56a40', 10); b.cyl('brass', off(m, x, .12, z), .2, .16, .24, '#c98f35', 12); b.cyl('brass', off(m, x, h, z), .15, .2, .16, '#d9a13c', 12);
  b.ball('bulb', off(m, x, h + .27, z), .2, '#ffffff', 14); b.cyl('brass', off(m, x, h + .5, z), .2, .05, .12, '#d9a13c', 12); bulbs.push(new V(x, h + .27, z).applyMatrix4(m));
}
function fences(b, m, { w, l, fence, lamps }) {
  const x = w / 2 - .3, z = l / 2 - .3, side = { l: [[-x, z], [-x, -z]], r: [[x, z], [x, -z]], f: [[-x, -z], [x, -z]], b: [[-x, z], [x, z]] }, done = new Set();
  const lampAt = new Set(); if (lamps?.includes('f')) lampAt.add(`${-x},${-z}`).add(`${x},${-z}`); if (lamps === 'lr') for (const s of [-1, 1]) lampAt.add(`${s * x},${z}`).add(`${s * x},${-z}`);
  for (const k of lampAt) { const [a, c] = k.split(',').map(Number); lampPost(b, m, a, c); done.add(k); }
  for (const k of fence || '') {
    const [[x0, z0], [x1, z1]] = side[k], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3)); let prev = null;
    for (let i = 0; i <= n; i++) { const px = x0 + (x1 - x0) * i / n, pz = z0 + (z1 - z0) * i / n, key = `${px},${pz}`; if (!done.has(key)) { post(b, m, px, pz); done.add(key); } const h = new V(px, .93, pz); if (prev) rope(b, m, prev, h); prev = h; }
  }
}
function ribbon(b, { rows, w, cheese, rail }) {
  const s = b.sub(cheese ? 'fondue' : 'wood'), quad = (P, N, U, c) => { const k = s.p.length / 3; for (let i = 0; i < 4; i++) { s.p.push(P[i].x, P[i].y, P[i].z); s.n.push(N[i].x, N[i].y, N[i].z); s.u.push(U[i][0], U[i][1]); s.c.push(c.r, c.g, c.b); } s.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const nrm = rows.map((r, i) => { const f = r.f; return r.pts.map((p, k) => { const a = r.pts[Math.max(0, k - 1)], c = r.pts[Math.min(8, k + 1)]; return new V().subVectors(c, a).cross(f).normalize(); }); });
  if (cheese) {
    const gold = C(1.0, .49, .055), dark = C(.95, .34, .02), T_ = .42, un = rows.map((r, i) => r.pts.map((p, k) => { const e = Math.abs(k / 4 - 1), dr = e > .9 ? .25 + .9 * hash(i * .37 + k) ** 3 * (Math.sin(i * .9 + k) > .2 ? 1 : .2) : 0; return p.clone().addScaledVector(r.u, -T_ * (1 - e * .25)).add(new V(0, r.u.y > .4 ? -dr * .6 : 0, 0)); }));
    for (let i = 1; i < rows.length; i++) { const A = rows[i - 1], B = rows[i];
      for (let k = 0; k < 8; k++) { const u0 = (k / 8 - .5) * w, u1 = ((k + 1) / 8 - .5) * w; quad([A.pts[k], A.pts[k + 1], B.pts[k + 1], B.pts[k]], [nrm[i - 1][k], nrm[i - 1][k + 1], nrm[i][k + 1], nrm[i][k]], [[u0, A.d], [u1, A.d], [u1, B.d], [u0, B.d]], gold);
        const a = un[i - 1][k], c = un[i - 1][k + 1], d = un[i][k + 1], e = un[i][k], n1 = nrm[i - 1][k].clone().negate(), n2 = nrm[i][k].clone().negate(); quad([a, e, d, c], [n1, n2, n2, n1], [[u0, A.d], [u0, B.d], [u1, B.d], [u1, A.d]], dark); }
      for (const k of [0, 8]) { const sg = k ? 1 : -1, o = new V().subVectors(A.pts[8], A.pts[0]).normalize().multiplyScalar(sg), P = [A.pts[k], B.pts[k], un[i][k], un[i - 1][k]], U = [[sg * w / 2, A.d], [sg * w / 2, B.d], [sg * w / 2 + .5, B.d], [sg * w / 2 + .5, A.d]]; const a = nrm[i - 1][k].clone().add(o).normalize(); sg > 0 ? quad(P, [a, a, o, o], U, gold) : quad([P[0], P[3], P[2], P[1]], [a, o, o, a], [U[0], U[3], U[2], U[1]], gold); } }
    return;
  }
  for (let i = 1; i < rows.length; i++) { // one board per step
    const A = rows[i - 1], B = rows[i], c = plankCol(b), vr = Math.floor(b.rnd() * 4), v0 = b.rnd(), g = .03; const lerp = (k, t) => new V().lerpVectors(A.pts[k], B.pts[k], t); const t0 = g, t1 = 1 - g, dn = A.u.clone().multiplyScalar(-.12), dk = c.clone().multiplyScalar(.55);
    for (let k = 0; k < 8; k++) { const p = [lerp(k, t0), lerp(k + 1, t0), lerp(k + 1, t1), lerp(k, t1)], n = [nrm[i - 1][k], nrm[i - 1][k + 1], nrm[i][k + 1], nrm[i][k]], x = (q) => v0 + q / 8 * w / 6.4; quad(p, n, [[vr / 4 + .02, x(k)], [vr / 4 + .02, x(k + 1)], [vr / 4 + .16, x(k + 1)], [vr / 4 + .16, x(k)]], c);
      const q = p.map((e) => e.clone().add(dn)); const f = A.f.clone(), bk = f.clone().negate(), dd = A.u.clone().negate(), uv = [[vr / 4, 0], [vr / 4 + .02, 0], [vr / 4 + .02, .1], [vr / 4, .1]]; quad([q[0], q[1], p[1], p[0]], [bk, bk, bk, bk], uv, dk); quad([p[3], p[2], q[2], q[3]], [f, f, f, f], uv, dk); quad([q[3], q[2], q[1], q[0]], [dd, dd, dd, dd], uv, dk); }
    if (i % 5 === 0) for (const k of [0, 8]) { const p = A.pts[k].clone().addScaledVector(A.u, .16); b.ball('brass', new T.Matrix4().setPosition(p), .13, '#e8b04a', 8); }
  }
  for (const k of [0, 8]) { b.tube('paint', rows.filter((_, i) => i % 2 === 0 || i === rows.length - 1).map((r) => r.pts[k].clone().addScaledVector(r.u, .05)), .12, '#d23b26', rows.length, 7); }
  for (const q of [.28, .72]) { const L = rows.filter((_, i) => i % 3 === 0 || i === rows.length - 1).map((r) => new V().lerpVectors(r.pts[2], r.pts[6], q > .5 ? 1 : 0).addScaledVector(r.u, -.28)); b.tube('wood', L, .13, '#b0754a', rows.length, 5); }
}

function finishArch(b, F) {
  const m = mat4(F.pos, F.yaw), R = F.w / 2 + .5, g = new T.TorusGeometry(R, .62, 14, 40, Math.PI); b.geo('cheese', g, off(m, 0, 1.6, 0), C(1, .62, .12)); for (const s of [-1, 1]) { b.cyl('cheese', off(m, s * R, .8, 0), .62, .62, 1.6, C(1, .62, .12), 16); b.cyl('paint', off(m, s * R, .12, 0), .85, .8, .24, '#6b3219', 18); }
  for (let i = 0; i < 15; i++) { const a = .15 + i / 14 * 2.84, s = hash(i) * 1.4 - .7, r = .13 + hash(i + 9) * .14; b.ball('paint', off(m, Math.cos(a) * (R + Math.sin(s) * .2), 1.6 + Math.sin(a) * (R + Math.sin(s) * .2), (i % 2 ? 1 : -1) * .5), r, '#d9861a', 10); }
  b.box('paint', off(m, 0, R + 1.35, .74), 2.3, .62, .08, '#6b3219'); for (const s of [-1, 1]) for (const k of [-1, 0, 1]) b.decal(off(m, k * 1.12, R + 1.35, s > 0 ? .826 : .655, 0, s > 0 ? 0 : Math.PI), 1.04, 1.04, k ? 3 : 0);
  for (let i = -4; i < 4; i++) for (let j = 0; j < 2; j++) b.box('paint', off(m, (i + .5) * F.w / 8, .012, (j - .5) * F.w / 8 - 1), F.w / 16 - .01, .012, F.w / 16 - .01, (i + j) & 1 ? '#2b1c17' : '#fbf3e2', { ch: .004 });
}

// ------------------------------------------------------------------ dynamics --
const yarnGeo = () => { const b = new MB(); for (let k = 0; k < 9; k++) { const ax = new V(hash(k) - .5, hash(k + 20) - .5, hash(k + 40) - .5).normalize(), q = new T.Quaternion().setFromUnitVectors(up, ax); for (let j = -2; j <= 2; j++) { const p = [], t = j * .17; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, r = Math.cos(t) * (1 + .02 * hash(k * 5 + j)); p.push(new V(Math.cos(a) * r, Math.sin(t) + .02 * Math.sin(a * 3 + k), Math.sin(a) * r).applyQuaternion(q)); } b.tube('rope', p, .058, ['#e2517a', '#d33f6b', '#f06d92'][(k + j + 9) % 3], 44, 5); } } b.ball('rope', ID, .97, '#a82b54', 24); return b.build(); };
const pinGeo = () => { const pts = [[0, 0], [.13, 0], [.2, .16], [.25, .42], [.22, .66], [.12, .92], [.105, 1.02], [.15, 1.16], [.15, 1.28], [.1, 1.37], [0, 1.41]].map((p) => new T.Vector2(...p)), g = new T.LatheGeometry(new T.SplineCurve(pts).getPoints(30), 16), P = g.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i), r = (y > .93 && y < .99) || (y > 1.02 && y < 1.08); c.push(...(r ? [.7, .03, .02] : [.95, .9, .8])); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
const lib = {}; const shared = (k, f) => lib[k] ||= f();

const VIEW = {
  mover(e) { const b = new MB(); b.seed = e.pos.x + 3; platform(b, ID, { w: e.w, l: e.l, th: e.th, stripe: 'blue' }); for (const s of [-1, 1]) b.decal(off(ID, 0, -.45, s * (e.l / 2 + .06), 0, s < 0 ? Math.PI : 0), .5, .5, 1); const o = b.build(); o.quaternion.copy(e.q); return { o, up: () => o.position.copy(e.cur) }; },
  seesaw(e) { const b = new MB(); b.seed = e.pos.z + 5; planks(b, ID, e.w, e.l, { tint: 1.05 }); for (const s of [-1, 1]) { b.box('paint', off(ID, 0, .004, s * (e.l / 2 - .3)), e.w / 2 + .06, .03, .34, PAINT.yellow, { ch: .02 }); b.box('wood', off(ID, s * (e.w / 2 - .2), -.28, 0), .12, .16, e.l / 2 - .2, '#b87a4c'); } const o = b.build(), d = new MB(); d.cyl('paint', off(ID, 0, -1.2, 0, 0, 0, Math.PI / 2), .75, .75, e.w + .3, '#d23b26', 24); for (const s of [-1, 1]) { d.cyl('paint', off(ID, s * (e.w / 2 + .17), -1.2, 0, 0, 0, Math.PI / 2), .55, .55, .06, '#f3e7cf', 24); d.decal(off(ID, s * (e.w / 2 + .21), -1.2, 0, 0, s * Math.PI / 2), .8, .8, 0); } const w = new T.Group(); w.add(o, d.build()); w.position.copy(e.pos); w.quaternion.copy(e.q); return { o: w, up: () => o.rotation.x = e.ang }; },
  crumble(e) { const b = new MB(); b.seed = e.pos.x * 7 + e.pos.z; planks(b, ID, e.w, e.l, { tint: .92 }); for (const s of [-1, 1]) b.box('rope', off(ID, s * e.w * .3, -.2, 0), .1, .08, e.l / 2 - .1, '#b98a4a'); const o = b.build(); o.quaternion.copy(e.q); return { o, up: (s) => { const t = e.tt, k = t >= 0 && t < e.delay ? 1 : 0; o.position.copy(e.pos).y -= e.drop + k * .06; o.position.x += k * Math.sin(s.t * 70) * .035; o.rotation.z = e.drop * .05; o.visible = e.drop < 60; } }; },
  spinner(e) {
    const b = new MB(), L = e.len - e.inner, mid = (e.len + e.inner) / 2;
    for (let i = 0; i < e.arms; i++) { const a = i * Math.PI * 2 / e.arms, m = e.axis === 'y' ? off(ID, 0, 0, 0, 0, a) : off(ID, 0, 0, 0, 0, 0, -a);
      if (e.axis === 'y') { const n = Math.round(L / .62); for (let k = 0; k < n; k++) b.cyl('paint', off(m, e.inner + (k + .5) * L / n, 0, 0, 0, 0, Math.PI / 2), e.thick, e.thick, L / n * .98, k & 1 ? '#fbf3e2' : '#d23b26', 16); b.ball('brass', off(m, e.len, 0, 0), e.thick * 1.1, '#e8b04a', 14); }
      else { b.box('wood', off(m, mid, 0, 0), L / 2, .1, .1, '#b0754a', { grain: 0 }); for (let k = 0; k < 7; k++) b.box('paint', off(m, e.inner + (k + .5) * L / 7, 0, .06), L / 14 - .05, e.tall, .05, k & 1 ? '#fbf3e2' : '#d23b26', { grain: 1 }); for (const s of [-1, 1]) b.box('wood', off(m, mid, s * e.tall, 0), L / 2, .07, .1, '#b0754a', { grain: 0 }); } }
    const o = b.build(), w = new T.Group(); w.add(o); const d = new MB(); if (e.axis === 'y') { d.cyl('wood', off(ID, 0, -.2, 0), .46, .4, 1.1, '#b0754a', 18); d.ball('brass', off(ID, 0, .5, 0), .42, '#e8b04a', 18); } else { d.cyl('brass', off(ID, 0, 0, 0, Math.PI / 2), .75, .75, .5, '#d9a13c', 24); d.decal(off(ID, 0, 0, .27), 1.2, 1.2, 0); for (const s of [-1, 1]) d.box('wood', off(ID, s * 2.7, -4.6, -.75, 0, 0, s * .32), .2, 5.4, .2, '#a86c42', { grain: 1 }); d.box('wood', off(ID, 0, -.4, -.75), 1.3, .2, .22, '#a86c42', { grain: 0 }); }
    w.add(d.build()); w.position.copy(e.pos); w.quaternion.copy(e.q); return { o: w, up: (s) => { const a = e.ang(s.t); e.axis === 'y' ? o.rotation.y = a : o.rotation.z = -a; } };
  },
  hammer(e) {
    const b = new MB(), z = e.size; for (let i = 0; i < 9; i++) b.cyl('paint', off(ID, 0, -(i + .5) * e.len / 9, 0), .11, .11, e.len / 9, i & 1 ? '#fbf3e2' : '#2f7fae', 12);
    b.cyl('wood', off(ID, 0, -e.len, 0, 0, 0, Math.PI / 2), .74 * z, .74 * z, 1.7 * z, C(1.1, .95, .8), 28); for (const s of [-1, 1]) { b.cyl('paint', off(ID, s * z, -e.len, 0, 0, 0, Math.PI / 2), .8 * z, .8 * z, .32 * z, '#d23b26', 28); b.decal(off(ID, s * 1.17 * z, -e.len, 0, 0, s * Math.PI / 2), 1.05 * z, 1.05 * z, 0); }
    const o = b.build(), w = new T.Group(); w.add(o); const d = new MB(), H = e.len + 1.05 * z, X = 3.6 * z; for (const s of [-1, 1]) { d.box('wood', off(ID, s * X, -H / 2 - .6, 0), .17, H / 2 + .8, .17, '#a86c42', { grain: 1 }); d.ball('brass', off(ID, s * X, .35, 0), .22, '#e8b04a', 12); } d.box('wood', off(ID, 0, 0, 0), X + .3, .17, .2, '#b0754a', { grain: 0 }); d.box('wood', off(ID, 0, -H - .75, 0), X + .3, .15, .3, '#a86c42', { grain: 0 }); d.cyl('brass', off(ID, 0, 0, 0, Math.PI / 2), .3, .3, .6, '#d9a13c', 16);
    w.add(d.build()); w.position.copy(e.pos); w.quaternion.copy(e.q); return { o: w, up: (s) => o.rotation.z = -e.ang(s.t) };
  },
  boost(e) { const w = new T.Group(), g = new T.BoxGeometry(e.w, .07, e.l), m = new T.Mesh(g, mats.pad); const u = g.attributes.uv; m.receiveShadow = true; w.add(m); const b = new MB(); for (const s of [-1, 1]) b.box('brass', off(ID, s * (e.w / 2 + .06), .01, 0), .07, .06, e.l / 2 + .1, '#d9a13c'); w.add(b.build()); w.position.copy(e.pos).y += .03; w.quaternion.copy(e.q); return { o: w }; },
  trap(e) {
    const b = new MB(); b.box('wood', off(ID, 0, .07, 0), 1.55, .08, 1.5, C(1.15, 1.02, .85)); b.decal(off(ID, 0, .16, -.75, -Math.PI / 2), 1, 1, 0); for (const x of [-1.35, 1.35]) b.cyl('brass', off(ID, x, .26, 0, 0, 0, Math.PI / 2), .13, .13, .3, '#b8bcc4', 12); for (let i = 0; i < 9; i++) b.geo('brass', new T.TorusGeometry(.14, .032, 6, 12), off(ID, -.62 + i * .155, .28, 0, 0, Math.PI / 2), '#c9ccd2');
    const w = new T.Group(); w.add(b.build()); const wedge = new T.Mesh(shared('wedge', () => geo('wedge')), mats.cheese); wedge.position.set(0, .3, .72); wedge.scale.setScalar(.75); w.add(wedge); const a = new MB(), P = [[-1.2, 0, 0], [-1.2, 0, 1.28], [1.2, 0, 1.28], [1.2, 0, 0]].map((p) => new V(...p)); for (let i = 0; i < 3; i++) a.tube('brass', [P[i], P[i].clone().lerp(P[i + 1], .5), P[i + 1]], .055, '#d0d4da', 4, 8); const arm = a.build(); arm.position.y = .28; w.add(arm);
    w.position.copy(e.pos); w.quaternion.copy(e.q); return { o: w, up: (s) => { const t = s.t - e.snap; const k = t < 0 || t > 3 ? 0 : t < .09 ? t / .09 : t < .9 ? 1 + .06 * Math.sin(t * 60) * Math.exp(-t * 8) : 1 - T.MathUtils.smoothstep(t, .9, 2); arm.rotation.x = -k * (Math.PI - .1) - .05; } };
  },
  bumper(e) { const b = new MB(); b.cyl('cheese', off(ID, 0, e.h / 2, 0), e.r, e.r, e.h, C(1, .62, .12), 32); for (const y of [.12, e.h - .12]) b.cyl('paint', off(ID, 0, y, 0), e.r + .07, e.r + .07, .24, '#d23b26', 32); b.decal(off(ID, 0, e.h + .01, 0, -Math.PI / 2), e.r * 1.3, e.r * 1.3, 0); const o = b.build(); o.position.copy(e.pos); o.quaternion.copy(e.q); return { o, up: (s) => { const t = s.t - e.hit, k = t >= 0 && t < .6 ? Math.sin(t * 28) * Math.exp(-t * 7) * .32 : 0; o.scale.set(1 + k, 1 - k * .6, 1 + k); } }; },
  pins(e) { const o = new T.InstancedMesh(shared('pin', pinGeo), mats.paint, e.pins.length); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const c = new V(); return { o, up: () => { e.pins.forEach((k, i) => { c.set(0, k.down ? -.25 : 0, 0).applyQuaternion(k.q); D.position.copy(k.p).add(c); D.quaternion.copy(k.q); D.scale.setScalar(1); D.updateMatrix(); o.setMatrixAt(i, D.matrix); }); o.instanceMatrix.needsUpdate = true; } }; },
  crate(e) { const b = new MB(); toyBlock(b, ID, e.s * 2, [0, 1, 2][Math.floor(hash(e.pos.x * 3 + e.pos.y) * 3)]); const o = b.build(); o.position.copy(e.box.c); o.quaternion.copy(e.q); return { o, up: () => o.visible = !e.broken }; },
  paw(e) {
    const w = new T.Group(), p = new T.Mesh(shared('paw', () => geo('paw')), shared('catM', catMat)); const s = e.r / .86; p.scale.setScalar(s); p.castShadow = p.receiveShadow = true; p.quaternion.copy(e.q).multiply(new T.Quaternion().setFromAxisAngle(up, hash(e.pos.z) > .5 ? 1.2 : -1.2)); w.add(p);
    const sh = new T.Mesh(new T.CircleGeometry(1, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float k, t; void main(){ float r = length(u); float a = smoothstep(1., .55, r) * .62 * k; float ring = smoothstep(.06, .0, abs(r - .93)) * k * (.55 + .45 * sin(t * 26.)); gl_FragColor = vec4(mix(vec3(.10, .03, .05), vec3(1., .16, .06), ring), max(a, ring)); }' })); sh.rotation.x = -Math.PI / 2; sh.scale.setScalar(e.r * 1.25); sh.position.y = .03; w.add(sh); w.position.copy(e.pos);
    return { o: w, up: (S) => { p.position.y = e.lift * 17 + (e.state === 'rest' ? 0 : 0); const sq = e.state === 'rest' ? Math.max(0, 1 - ((e.k - .71) / .03)) * .14 : 0; p.scale.set(s * (1 + sq), s * (1 - sq), s * (1 + sq)); p.visible = e.lift < .999; sh.material.uniforms.k.value = e.state === 'rest' ? .6 : e.warn; sh.material.uniforms.t.value = S.t; sh.visible = sh.material.uniforms.k.value > .01; } };
  },
  yarn(e) { const o = shared('yarn', yarnGeo).clone(), w = new T.Group(); w.add(o); o.scale.setScalar(e.r); const last = new V(), ax = new V(), q = new T.Quaternion(); return { o: w, up: (s, dt) => { w.visible = !e.done && (e.live || e.wait > 0) && !!e.path; if (!w.visible) { last.copy(e.p); return; } w.position.copy(e.p); ax.subVectors(e.p, last); const d = ax.length(); if (d > .001 && d < 2) { ax.normalize(); q.setFromAxisAngle(new V().crossVectors(up, ax).normalize(), d / e.r); o.quaternion.premultiply(q); } last.copy(e.p); } }; },
};
function catMat() { return patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), { key: 'cat', fEnd: 'float fr = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 2.5); outgoingLight += diffuseColor.rgb * fr * .5;' }); }

// Big sleepy (then less sleepy) cat behind the clouds.
export class Cat {
  constructor() {
    this.o = new T.Group(); const h = new T.Mesh(geo('cat'), shared('catM', catMat)); this.o.add(h); this.eyes = [];
    for (const s of [-1, 1]) { const g = new T.Group(); g.position.set(s * .38, .1, -.69); g.rotation.set(.12, -s * .42, 0); g.scale.set(.19, .19, .1); const m = new T.Mesh(new T.SphereGeometry(1, 28, 20), new T.ShaderMaterial({ uniforms: { open: { value: .3 }, look: { value: new T.Vector2() }, lit: { value: col('#fff') } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; uniform float open; uniform vec2 look; uniform vec3 lit, uFogCol; void main(){ vec2 q = p.xy; float lid = smoothstep(-.03, .03, open * 1.02 - abs(q.y + (1. - open) * .12) - q.x * q.x * .25 * (1. - open)); vec2 e = q - look * .32; vec3 c = mix(vec3(.96, .78, .12), vec3(.35, .62, .1), smoothstep(.2, .85, length(e))); float pu = smoothstep(.03, -.03, length(e * vec2(2.6 - open * .9, 1.)) - .62); c = mix(c, vec3(.02), pu); c += smoothstep(.17, .13, length(e - vec2(-.24, .32))) * .9; c = mix(vec3(.72, .33, .09), c * 1.15, lid); c = mix(c, vec3(.12, .05, .03), smoothstep(.09, .02, abs(open * 1.02 - abs(q.y + (1. - open) * .12) - q.x * q.x * .25 * (1. - open))) * .9); gl_FragColor = vec4(mix(c * lit * .82, uFogCol, .12), 1.); }' })); m.material.uniforms.uFogCol = GU.uFogCol; g.add(m); this.o.add(g); this.eyes.push(m.material.uniforms); }
    const wm = new T.MeshBasicMaterial({ color: '#fff7ea' }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const w = new T.Mesh(new T.CylinderGeometry(.004, .011, 1.15, 5), wm); w.position.set(s * .92, -.28 + (i - 1) * .1, -.8); w.rotation.set(0, s * .25, Math.PI / 2 + s * (i - 1) * .16); this.o.add(w); }
    this.o.scale.setScalar(17); this.up = 0; this.spot = null; this.wait = 0; this.open = .12; this.q = new T.Quaternion(); this.v = new V();
  }
  // Peeks out of the clouds wherever the course leaves room, and ducks to move.
  place(dt, path, p, f) {
    const clear = (x, z) => { let d = 1e9; for (const w of path) d = Math.min(d, Math.hypot(w.p.x - x, w.p.z - z)); return d; }; this.wait -= dt;
    const o = this.o.position, s = this.spot; if (s) { const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz), ahead = (dx * f.x + dz * f.z) / d; if (d > 118 || d < 40 || (ahead < -.1 && this.wait < 0)) this.leave = true; }
    if (!s || (this.leave && this.up < .02)) { let best = null, bs = -1e9; const a0 = Math.atan2(f.z, f.x); for (let i = 0; i < 40; i++) { const a = a0 + (Math.random() - .5) * 2.1, r = 62 + Math.random() * 38, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, c = clear(x, z); if (c < 34) continue; const k = -Math.abs(Math.abs(a - a0) - .42) * 40 - r * .2; if (k > bs) { bs = k; best = new V(x, p.y - 5, z); } } this.spot = best; this.leave = false; this.wait = 3; if (best) { o.x = best.x; o.z = best.z; } }
    this.up += ((this.spot && !this.leave ? 1 : 0) - this.up) * Math.min(1, dt * (this.leave ? 3.2 : 1.5)); if (this.leave && this.up < .06) this.up = 0; if (this.spot) o.y = lerpN(GU.uCloudY.value - 22, this.spot.y, this.up); this.o.visible = this.up > .01 && !!this.spot;
  }
  update(dt, t, target, awake) { // turn to face the mouse
    this.open += (awake - this.open) * Math.min(1, dt * 1.6); const bl = (t % 5.3) < .16 ? .1 : 1, o = this.o; D.position.copy(o.position); D.up.set(0, 1, 0); D.lookAt(this.v.copy(o.position).multiplyScalar(2).sub(target)); o.quaternion.slerp(D.quaternion, Math.min(1, dt * 1.4)); for (const e of this.eyes) { e.open.value = Math.max(.02, this.open * bl); e.look.value.set(Math.sin(t * .7) * .12, -.25); }
  }
}

const lerpN = (a, b, k) => a + (b - a) * k;
export class LevelView {
  constructor(level) {
    this.o = new T.Group(); this.level = level; bulbs.length = 0; const b = new MB(); b.seed = 11;
    for (const p of level.pieces) {
      const m = p.pos ? mat4(p.pos, p.yaw || 0, p.pitch || 0) : ID;
      if (p.type === 'plat') { platform(b, m, p); fences(b, m, p);
        if (p.under) { const H = p.uh - p.th + (p.uh > 3 ? 0 : 0), h = Math.max(.6, H), nx = Math.max(2, Math.round((p.w - .4) / 1.9)), sx = (p.w - .5) / nx, nz = Math.max(2, Math.round((p.l - .5) / 1.9)), sz = (p.l - .5) / nz, y = -p.th - h / 2 + .01;
          for (let i = 0; i < nx; i++) for (const s of [1, -1]) panel(b, off(m, -p.w / 2 + .25 + sx * (i + .5), y, s * (p.l / 2 - .3), 0, s < 0 ? Math.PI : 0), sx, h, i % 5 === 4 ? 1 : 0); for (let i = 1; i < nz; i++) for (const s of [1, -1]) panel(b, off(m, s * (p.w / 2 - .3), y, -p.l / 2 + .25 + sz * (i + .5) - sz * .5, 0, s * Math.PI / 2), sz, h, (i % 3) ? 0 : 1); } }
      else if (p.type === 'ribbon') ribbon(b, p);
      else if (p.type === 'block') toyBlock(b, m, p.size, p.face);
      else if (p.type === 'bollard') { b.cyl('wood', off(m, 0, p.h / 2, 0), .24, .2, p.h, '#b0754a', 14); for (const y of [.35, .8]) b.cyl('paint', off(m, 0, p.h * y, 0), .245, .24, .2, '#d23b26', 14); b.ball('brass', off(m, 0, p.h + .1, 0), .23, '#e8b04a', 14); }
      else if (p.type === 'hurdle') { for (const s of [-1, 1]) b.box('wood', off(m, s * (p.w / 2 - .12), p.h / 2 + .08, 0), .13, p.h / 2 + .08, .2, '#b0754a', { grain: 1 }); const n = Math.max(3, Math.round(p.w / .8)); for (let i = 0; i < n; i++) b.box('paint', off(m, -p.w / 2 + (i + .5) * p.w / n, p.h * .66, 0), p.w / n / 2 - .003, p.h * .3, .1, i & 1 ? '#fbf3e2' : '#d23b26', { ch: .012 }); }
      else if (p.type === 'arch') { const n = 7; for (const s of [-1, 1]) for (let i = 0; i < n; i++) b.cyl('paint', off(m, s * p.w / 2, (i + .5) * p.h / n, 0), .22, .22, p.h / n, i & 1 ? '#fbf3e2' : '#d23b26', 16); b.box('paint', off(m, 0, p.h + .2, 0), p.w / 2 + .5, .34, .2, '#2f7fae'); for (const s of [-1, 1]) for (const x of [-1.2, 0, 1.2]) b.decal(off(m, x, p.h + .2, s * .21, 0, s < 0 ? Math.PI : 0), .58, .58, x ? 1 : 0, x ? '#fff' : '#fff'); }
      else if (p.type === 'wall') b.box('paint', off(m, 0, p.h / 2, 0), p.w / 2, p.h / 2, .3, PAINT.cream);
    }
    if (level.finish) finishArch(b, level.finish);
    this.cps = level.cps.map((c, i) => { if (!i) return null; const g = new T.Group(), m = mat4(new V(), 0), k = new MB(); for (const s of [-1, 1]) { k.cyl('wood', off(m, s * 2.7, 1.2, 0), .1, .08, 2.4, '#a56a40', 10); k.cyl('brass', off(m, s * 2.7, .1, 0), .2, .15, .2, '#c98f35', 12); k.ball('brass', off(m, s * 2.7, 2.5, 0), .13, '#e8b04a', 12); } g.add(k.build()); const flags = [-1, 1].map((s) => { const f = new T.Mesh(new T.PlaneGeometry(1.15, .72, 10, 1).translate(.575, 0, 0), shared('flag', flagMat)); f.position.set(s * 2.7, .9, 0); f.rotation.y = s < 0 ? Math.PI : 0; f.castShadow = true; g.add(f); return f; }); g.position.copy(c.pos); g.rotation.y = c.yaw; this.o.add(g); return { c, flags, k: 0 }; });
    this.o.add(b.build()); this.bulbs = bulbs.slice();
    this.views = level.ents.map((e) => { const v = VIEW[e.type](e); this.o.add(v.o); return [e, v]; });
    this.ch = new T.InstancedMesh(shared('wedge', () => geo('wedge')), mats.cheese, Math.max(1, level.cheese.length)); this.ch.castShadow = true; this.ch.frustumCulled = false; this.o.add(this.ch);
    this.au = new T.InstancedMesh(shared('wedge'), mats.gold, Math.max(1, level.gold.length)); this.au.castShadow = true; this.au.frustumCulled = false; this.o.add(this.au);
  }
  update(sim, dt, t) {
    for (const [e, v] of this.views) v.up?.(sim, dt);
    const put = (im, list, got, s, y) => { list.forEach((p, i) => { D.position.copy(p); D.position.y += Math.sin(t * 2.4 + i * .7) * .09 + y; D.rotation.set(.32, t * 1.9 + i * .55, 0); D.scale.setScalar(got.has(i) ? 0 : s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }); im.instanceMatrix.needsUpdate = true; };
    put(this.ch, this.level.cheese, sim.got, .92, 0); put(this.au, this.level.gold, sim.gotGold, 1.75, .1);
    for (const c of this.cps) if (c) { c.k += ((c.c.lit ? 1 : 0) - c.k) * Math.min(1, dt * 5); for (const f of c.flags) { f.position.y = .85 + c.k * 1.2; f.scale.x = .35 + c.k * .65; } }
  }
  dispose() { this.o.traverse((m) => { if (m.isMesh && !Object.values(lib).includes(m.geometry) && !m.parent?.userData.keep) m.geometry.dispose(); }); }
}
function panel(b, m, w, h, face) { b.box('paint', off(m, 0, 0, 0), w / 2 - .012, h / 2, .26, '#3a86b0', { ch: .05 }); b.decal(off(m, 0, 0, .266), w - .42, h - .36, 5, PAINT.cream); const s = Math.min(w, h) * .74; b.decal(off(m, 0, 0, .274), s, s, face); }
function flagMat() { const t = tex.atlas; return patch(new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .8, color: '#ffffff' }), { key: 'flag', vHead: 'uniform float uTime;', vBody: 'transformed.z += sin(position.x * 5. - uTime * 7.) * .11 * position.x;', fColor: 'vec2 fu = vMapUv; diffuseColor.rgb = mix(vec3(.72, .05, .03), texture2D(map, vec2(.005 + fu.x * .24, .505 + fu.y * .49)).rgb, step(.12, fu.x) * step(fu.x, .88) * step(.06, fu.y) * step(fu.y, .94));' }); }
