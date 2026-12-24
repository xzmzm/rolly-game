// The house: living room, kitchen and hall joined in a ring, so a chase never has
// to end. Looks and colliders are built together, as in the cellar; loose things
// and gadgets are only listed here and brought to life by sim/romp.js.
// Surface kinds: 0 paint, 1 wood, 2 cloth, 3 enamel and china, 4 plush, 5 brushed metal, 6 glows, 7 brick, 8 wicker.
import * as T from 'three';
import { Kit, trs, hash } from './hall.js';
import { Box, Rod } from './collide.js';
const V = T.Vector3, Q = T.Quaternion, v = (x, y, z) => new V(x, y, z), { PI, sin, cos, atan2, floor } = Math, HP = PI / 2;
export const HOUSE = { X0: -44, X1: 40, Z0: -36, Z1: 15, TOP: 22, T: .4, DOOR: 12 };
export const WINDOWS = [[-33, 12, 9.5, 11], [-13, 12, 9.5, 11], [23, 15, 11, 8]]; // on the north wall: middle x, y, width, height
const C = { oak: '#b98350', dark: '#6d4427', white: '#f4ecdc', cream: '#efe0c0', red: '#c23a2c', mint: '#9fceb8', mustard: '#e0a92e', brass: '#d9a441', steel: '#c4c9cd', black: '#26221f', rose: '#cf7d76', green: '#5d8c50', sky: '#8fc4d8' };

export function makeHouse() {
  const BED = { pos: v(-6.4, .35, -30.6), yaw: -2.3 }, K = new Kit(), { X0, X1, Z0, Z1, TOP, T: TH, DOOR } = HOUSE, faces = [], toys = [], gags = [], cheese = [], gold = [];
  const last = () => K.statics[K.statics.length - 1], toy = (k, x, y, z, o = {}) => toys.push([k, x, y, z, o]), gag = (type, at, o = {}) => gags.push({ type, at, ...o }), ch = (...p) => p.forEach(([x, y, z]) => cheese.push(v(x, y + .75, z)));
  const row = (x0, y0, z0, x1, y1, z1, k) => { for (let i = 0; i < k; i++) { const f = k > 1 ? i / (k - 1) : 0; ch([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f]); } };
  // ------------------------------------------------------------ the building --
  const solid = (x, y, z, hx, hy, hz) => K.statics.push(new Box(v(x, y, z), new Q(), v(hx, hy, hz), { surf: 'stone', arch: true }));
  solid((X0 + X1) / 2, -1, (Z0 + Z1) / 2, 50, 1, 34);
  const wall = (ax, at, a, b, r0, r1, y0 = 0, y1 = TOP) => { const m = (a + b) / 2, h = (b - a) / 2, y = (y0 + y1) / 2, hy = (y1 - y0) / 2; ax === 'x' ? solid(at, y, m, TH, hy, h) : solid(m, y, at, h, hy, TH); if (r0) faces.push({ ax, at: at - TH, a, b, y0, y1, s: -1, room: r0 }); if (r1) faces.push({ ax, at: at + TH, a, b, y0, y1, s: 1, room: r1 }); };
  wall('x', X0, Z0, 0, null, 'living'); wall('x', X0, 0, Z1, null, 'hall'); wall('x', X1, Z0, 0, 'kitchen', null); wall('x', X1, 0, Z1, 'hall', null); wall('z', Z1, X0, X1, 'hall', null);
  { const roomAt = (x) => x < 0 ? 'living' : 'kitchen'; let x = X0; for (const [wx, wy, ww, wh] of WINDOWS) { const l = wx - ww / 2, r = wx + ww / 2, room = roomAt(wx); if (x < 0 && l > 0) { wall('z', Z0, x, 0, null, 'living'); x = 0; } wall('z', Z0, x, l, null, room); wall('z', Z0, l, r, null, room, 0, wy - wh / 2); wall('z', Z0, l, r, null, room, wy + wh / 2, TOP); solid(wx, wy, Z0 - .5, ww / 2, wh / 2, .1); x = r; } wall('z', Z0, x, X1, null, 'kitchen'); }
  wall('x', 0, Z0, -12, 'living', 'kitchen'); wall('x', 0, -4, 0, 'living', 'kitchen'); wall('x', 0, -12, -4, 'living', 'kitchen', DOOR);
  wall('z', 0, X0, -28, 'living', 'hall'); wall('z', 0, -28, -20, 'living', 'hall', DOOR); wall('z', 0, -20, 0, 'living', 'hall'); wall('z', 0, 0, 22, 'kitchen', 'hall'); wall('z', 0, 22, 30, 'kitchen', 'hall', DOOR); wall('z', 0, 30, X1, 'kitchen', 'hall');
  const trim = { c: C.white, ro: .45, k: 0, ghost: 1, b: .05 }, G = (x, y, z, hx, hy, hz, o) => K.box(x, y, z, hx, hy, hz, { ...trim, ...o });
  K.at(0, 0); for (const [ax, at, c] of [['x', 0, -8], ['z', 0, -24], ['z', 0, 26]]) { const w = 4; for (const s of [-1, 1]) ax === 'x' ? G(at, DOOR / 2, c + s * (w + .1), TH + .16, DOOR / 2 + .1, .42) : G(c + s * (w + .1), DOOR / 2, at, .42, DOOR / 2 + .1, TH + .16); ax === 'x' ? G(at, DOOR + .3, c, TH + .22, .42, w + .75) : G(c, DOOR + .3, at, w + .75, .42, TH + .22); }
  for (const f of faces) { if (f.y0 > 0) continue; const m = (f.a + f.b) / 2, h = (f.b - f.a) / 2, p = f.at + f.s * .09, bar = (y, hy, d) => f.ax === 'x' ? G(p + f.s * (d - .09), y, m, d, hy, h) : G(m, y, p + f.s * (d - .09), h, hy, d); bar(.55, .55, .11); if (f.room !== 'kitchen') bar(5.3, .16, .14); }
  for (const f of faces) { const m = (f.a + f.b) / 2, h = (f.b - f.a) / 2, p = f.at + f.s * .2; if (f.y1 === TOP) f.ax === 'x' ? G(p, TOP - .5, m, .22, .5, h) : G(m, TOP - .5, p, h, .5, .22); }
  for (const [x, y, w, h] of WINDOWS) { const z = Z0 + TH, o = { ro: .4 }; for (const s of [-1, 1]) { G(x + s * w / 2, y, z, .36, h / 2 + .3, .3, o); G(x, y + s * h / 2, z, w / 2 + .5, .32, .3, o); } G(x, y, z - .3, .13, h / 2, .12, o); G(x, y + .6, z - .3, w / 2, .12, .12, o); K.box(x, y - h / 2 - .35, z + .75, w / 2 + .9, .14, .95, { ...trim, ghost: 0 }); }

  living(); kitchen(); hall();

  // -------------------------------------------------------------- living room --
  function living() {
    K.at(-24, -30); { const c = '#3e7f8c', d = '#336c78', O = (o) => ({ c, k: 2, ro: .85, ...o });
      K.box(0, 1, 0, 8, 1, 3, O({ c: d, b: .25 })); K.box(0, 4, -2.4, 7.9, 3.4, .75, O({ b: .5 }));
      for (const s of [-1, 1]) { K.box(s * 7.5, 2.4, .2, .85, 2.4, 3, O({ b: .5 })); K.box(s * 3.3, 2.65, .55, 3.25, .62, 2.35, O({ c: '#478d9a', b: .42 })); last().bounce = 9; K.box(s * 3.3, 5, -1.25, 3.1, 1.75, .55, O({ c: '#478d9a', b: .5, rx: -.16 })); }
      K.box(-5.2, 4.1, .1, 1.25, 1.15, .42, { c: C.mustard, k: 2, ro: .9, b: .4, rx: -.35, ry: .3, ghost: 1 }); K.box(5, 4.1, -.1, 1.2, 1.2, .42, { c: C.rose, k: 2, ro: .9, b: .4, rx: -.35, ry: -.25, ghost: 1 }); }
    // low table, with a ramp up from the record player and a ruler across to the sofa
    K.at(-24, -17.5); { const w = { c: '#8a5530', k: 1, ro: .42 }; K.box(0, 4.18, 0, 5, .22, 3, { ...w, b: .12 }); for (const x of [-1, 1]) for (const z of [-1, 1]) K.rod(x * 4.3, 1.98, z * 2.3, .22, 3.96, { ...w, r1: .34 }); K.box(0, 1.1, 0, 4.3, .08, 2.2, { ...w, ghost: 1 }); }
    slope(-10.6, 0, -17.5, -19, 4.4, -17.5, 1.45, { c: '#c79a63', k: 1, ro: .6 }); slope(-26.5, 4.4, -20, -26.5, 3.35, -27.6, .8, { c: C.mustard, k: 1, ro: .5 }, .06);
    K.at(-26.5, -23.8); for (let i = 0; i < 15; i++) K.box(-.55, 3.95 - (i - 7) * .0683, 3.4 - i * .48, i % 5 ? .16 : .3, .012, .03, { c: C.black, ghost: 1, rx: -.137 });
    // fireplace; the fan beside it lifts you onto the mantelpiece
    K.at(-41.8, -14); { const b = { c: '#a4553f', k: 7, ro: .9, b: .05 };
      for (const s of [-1, 1]) K.box(0, 3.1, s * 3.85, 1.8, 3.1, 1.15, b); K.box(0, 7.3, 0, 1.8, 1.1, 5, b); K.box(-.9, 14.6, 0, 1, 7.4, 3.8, { ...b, c: '#9c5140' }); K.box(.25, 8.72, 0, 2.3, .3, 5.8, { c: '#7a4a2a', k: 1, ro: .45, b: .1 }); K.box(-1.3, 3.1, 0, .4, 3.1, 2.8, { c: '#2a1f1b', k: 7, ro: 1 }); K.box(2.4, .12, 0, 1.6, .12, 5.4, { c: '#6b6460', ro: .5, k: 3 }); last().low = true;
      for (const s of [-1, 1]) K.rod(-.1, .75, s * .5, .38, 4.2, { c: '#5b3a22', k: 1, rx: HP, rz: s * .1, ro: .9 }); K.rod(0, 1.4, 0, .34, 3.6, { c: '#6b4427', k: 1, rx: HP, rz: .25, ro: .9 }); for (let i = -4; i <= 4; i++) K.rod(1.7, 1.5, i * .62, .06, 2.7, { c: C.black, me: .8, ro: .4 }); K.rod(1.7, 2.85, 0, .09, 5.6, { c: C.brass, me: 1, ro: .3, rx: HP });
      G(-.8, 13.2, 0, 1.02, 2.6, 2.3, { c: C.brass, me: .8, ro: .35 }); }
    for (const [i, z] of [-17.4, -15, -11.8].entries()) toy('vase', -40.5, 9.02, z, { yaw: i, tint: i });
    gag('fan', [-41.2, 0, -22.7], { h: 12.4 }); gold.push({ p: v(-41.5, 10.2, -9.2) }); row(-40.4, 9.02, -16.2, -40.4, 9.02, -13.2, 2);
    // the big chair
    K.at(-33.2, -4.8, .5); { const c = '#b9574c', O = (o) => ({ c, k: 2, ro: .85, ...o }); K.box(0, 1, 0, 3.1, 1, 2.9, O({ b: .25, c: '#9f483f' })); K.box(0, 2.7, -.3, 2.3, .7, 2.5, O({ b: .45, c: '#c96a5e' })); last().bounce = 9; K.box(0, 4.2, 2.3, 3, 3.6, .75, O({ b: .55 })); for (const s of [-1, 1]) K.box(s * 2.7, 2.4, -.1, .7, 2.3, 2.8, O({ b: .45 })); }
    // bookshelf
    K.at(-8.5, -1.95); { const w = { c: '#7d4c2b', k: 1, ro: .5, b: .06 }; for (const s of [-1, 1]) K.box(s * 5.4, 7, 0, .16, 7, 1.5, w); for (const y of [.35, 4, 7.4, 10.8, 13.95]) K.box(0, y, 0, 5.4, .16, 1.5, w); K.box(0, 7, 1.42, 5.4, 7, .08, { ...w, c: '#63391f' });
      const col = ['#a83a32', '#2f6f7a', '#d8a63a', '#4b6a45', '#7a4a7a', '#e0cfa8', '#27496b', '#c46a34']; let n = 3;
      for (const y of [.51, 4.16, 7.56, 10.96]) { let x = -5; while (x < 4.7) { const t = .2 + hash(n) * .22, h = 1.05 + hash(n + 9) * .38; if (hash(n + 4) > .1) K.box(x + t, y + h, -.1 - hash(n + 2) * .3, t - .015, h, 1, { c: col[floor(hash(n + 7) * 8)], k: 2, ro: .7, b: .05, ghost: 1 }); else x += .7; x += t * 2; n++; } K.statics.push(new Box(v(-8.5, y + 1.2, -2.1), new Q(), v(5, 1.2, 1), { surf: 'block' })); } }
    for (const [i, x] of [-12.4, -9.4, -5.2].entries()) toy('vase', x, 14.11, -2.1, { tint: i + 3 });
    // the machine: dominoes along the sofa, lever, ball, chute, gong, cat
    { const pts = []; for (let x = -14.2; x > -33; x -= 1.02) pts.push([x, -25.2, HP]); const cx = -33.2, cz = -28.9, r = 3.7; for (let i = 1; i <= 5; i++) { const a = i / 5 * HP * .98; pts.push([cx - sin(a) * r, cz + cos(a) * r, HP - a]); } for (let i = 1; i <= 3; i++) pts.push([cx - r - .02, cz - i * 1.02, 0]); pts.forEach(([x, z, y], i) => toy('domino', x, 0, z, { yaw: y, as: 'dom', tint: i })); }
    const A = v(-35.4, 14.8, -34.55), B = v(-11.4, 5.9, -34.55), sl = atan2(A.y - B.y, B.x - A.x), L = A.distanceTo(B); K.m = trs((A.x + B.x) / 2, (A.y + B.y) / 2, A.z, 0, 0, -sl); for (const s of [-1, 1]) K.box(0, .02, s * .62, L / 2, .06, .82, { c: '#c79a63', k: 1, ro: .55, rx: -s * .62, b: .03 }); K.box(-L / 2 - .1, .6, 0, .1, .9, 1.1, { c: C.red, ro: .4 });
    K.at(0, 0); for (const f of [.04, .35, .66, .95]) { const x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f; K.box(x, y - .75, -35.2, .14, .1, .55, { c: C.brass, me: .9, ro: .35, ghost: 1 }); K.box(x, y - 1, -35.52, .14, .5, .06, { c: C.brass, me: .9, ro: .35, ghost: 1 }); }
    toy('bowl', A.x + .75, A.y + .23, A.z, { as: 'mball', fixed: 1, lift: 1, tint: 2 }); gag('machine', [-24, 0, -27], { lever: [-37.2, 0, -34], gong: [-8.4, 3.6, -34] });
    K.at(-8.2, -33.9); K.rod(.15, 3.7, 0, 1.75, .16, { c: C.brass, me: 1, ro: .26, rz: HP }); for (const s of [-1, 1]) K.box(.15, 3, s * 1.65, .14, 3, .14, { c: C.dark, k: 1, ghost: s > 0 ? 0 : 1 }); K.box(.15, 5.95, 0, .18, .16, 1.9, { c: C.dark, k: 1, ghost: 1 });
    // record player, floor piano, marbles, blocks
    K.at(-5.2, -17.6); K.box(0, .1, 0, 3.4, .1, 3.4, { c: '#7d4c2b', k: 1, ro: .4, b: .08 }); last().low = true; K.rod(2.9, .5, -2.9, .3, .7, { c: C.brass, me: 1, ro: .3 }); last().low = true; K.wire([[2.9, .85, -2.9], [2.7, 1.05, -1.2], [1.6, .75, .1]], .09, { c: C.steel, me: 1, ro: .25, ghost: 1 }); gag('disc', [-5.2, .2, -17.6]);
    K.at(-12, -9.4); { const N = 12, kw = 1.3, hw = N * kw / 2 + .5; K.box(0, .22, 0, hw, .22, 2.6, { c: C.red, ro: .35, k: 3, b: .1 }); last().low = true; slope(-12, 0, -13.3, -12, .44, -12, hw, { c: '#a8301f', ro: .5 }, .05); last().low = true; slope(-12, 0, -5.5, -12, .44, -6.8, hw, { c: '#a8301f', ro: .5 }, .05); last().low = true; gag('piano', [-12, 0, -9.4], { N, kw, dep: 5, top: .44 }); }
    gold.push({ p: v(-12, 1.9, -9.4), hidden: true });
    K.at(-7.2, -23.4, .7); K.lathe([[0, 0], [.95, 0], [1.05, .3], [1.05, 1.9], [.8, 2.2], [.8, 2.5], [.88, 2.55]], .2, 1.05, 0, { rz: HP + .1, c: '#bfe0e0', ro: .08, ghost: 1 }); K.solid(Box, trs(-.9, .9, 0), v(1.2, .9, .9), { surf: 'block' });
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = .4 + .4 * Math.sqrt(i); toy('marble', -11.2 + cos(a) * r * 1.2, 0, -22.7 + sin(a) * r, { tint: i }); }
    for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) toy('block', -34.4, y * 1.44, -14.8 + i * 1.5 + y * .75, { tint: y * 4 + i, yaw: (hash(i + y * 5) - .5) * .12 });
    toy('dice', -31.4, 0, -10.6, { yaw: .5 }); toy('dice', -32.6, 0, -9.7, { yaw: 1.1, tint: 1 }); toy('beach', -37.4, 0, -21.5); toy('yarn', -10.6, 0, -28.6, { tint: 1 }); toy('yarn', -23.2, 0, -10.6); toy('rubber', -30.2, 0, -22.4); toy('pen', -13.6, 0, -31.4, { flat: 1, yaw: .8 });
    toy('cup', -21.4, 4.4, -15.8, { tint: 0 }); toy('cup', -26.8, 4.4, -16, { tint: 1 }); toy('plate', -24.4, 4.4, -17.2, { tint: 0 }); toy('pie', -24.4, 4.57, -17.2); toy('alarm', -21.6, 4.4, -18.8); toy('vase', -27.7, 4.4, -18.9, { tint: 6 }); toy('walnut', -22.9, 4.4, -19.2); toy('walnut', -20.4, 4.4, -17.4);
    gag('cord', [-43, 0, -29]); gag('hole', [-43.6, 0, -5.4], { yaw: HP }); gag('trap', [-22.8, 0, -5], { yaw: .3 }); gag('peel', [-37.4, 0, -11.2], { yaw: 2 });
    K.at(-41.8, -33.4); K.rod(0, .2, 0, 1.2, .4, { c: C.black, me: .7, ro: .35 }); K.rod(0, 8, 0, .1, 15.2, { c: C.brass, me: 1, ro: .35 }); K.lathe([[.6, 1.9], [1.7, -.4], [1.62, -.42], [.55, 1.85]], 0, 14.5, 0, { c: '#f3d9a4', k: 6, ghost: 1 });
    row(-30.7, 0, -23, -18, 0, -23, 5); row(-12.4, .7, -17.5, -17.6, 3.5, -17.5, 3); ch([-28, 4.4, -17.4], [-20.2, 4.4, -16]); row(-29, 3.3, -29.2, -19, 3.3, -29.2, 4); row(-32, 0, -34.2, -17, 0, -34.2, 5); row(-17.4, .5, -9.4, -6.6, .5, -9.4, 5); ch([-33.4, 3.5, -5], [-42, 0, -32], [-38.6, 0, -30.6]);
  }

  // ------------------------------------------------------------------ kitchen --
  function kitchen() {
    K.at(5.5, -32.9); { const w = { c: '#e9efe9', k: 3, ro: .22, b: .5 }; K.box(0, 8.1, 0, 3.5, 7.9, 2.7, w); K.box(0, 11, 2.75, 3.35, 4.7, .16, { ...w, ghost: 1, b: .15 }); K.box(0, 3.4, 2.75, 3.35, 2.6, .16, { ...w, ghost: 1, b: .15 }); for (const [y, h] of [[8.2, 1.2], [4.9, .8]]) K.rod(-2.7, y, 3.3, .16, h * 2, { c: C.steel, me: 1, ro: .2, ghost: 1 }); K.box(1.3, 13.6, 2.95, .75, .3, .05, { c: C.red, ro: .3, ghost: 1 }); for (const [x, y, c] of [[.4, 11.4, C.mustard], [1.6, 10.4, C.sky], [-.6, 9.8, C.rose], [2, 12, C.green]]) K.box(x, y, 2.98, .42, .5, .03, { c, ghost: 1, rz: x * .1 }); }
    gold.push({ p: v(5.5, 17.2, -33) });
    // counters, sink, stove
    K.at(25, -33); { K.box(0, 4.1, 0, 14.9, 4.1, 2.35, { c: C.mint, ro: .4, k: 0, b: .06 }); K.box(0, .35, .1, 14.9, .35, 2.1, { c: '#4c4238', ghost: 1 }); K.box(0, 8.6, .12, 15, .4, 2.62, { c: '#eee3cd', k: 3, ro: .25, b: .12 });
      for (let i = 0; i < 10; i++) { const x = -13.4 + i * 2.98; if (i === 6 || i === 7) continue; K.box(x, 3.7, 2.4, 1.36, 2.6, .1, { c: '#b3dcc9', ghost: 1, b: .08 }); K.box(x, 7.25, 2.4, 1.36, .75, .1, { c: '#b3dcc9', ghost: 1, b: .08 }); K.ball(x, 7.25, 2.62, .17, { c: C.brass, me: 1, ro: .25, ghost: 1 }); K.ball(x + 1, 5.4, 2.62, .17, { c: C.brass, me: 1, ro: .25, ghost: 1 }); }
      K.box(-3, 8.95, .1, 2.6, .07, 1.6, { c: '#7d8488', me: .8, ro: .3, ghost: 1 }); K.wire([[-3, 9, -1.7], [-3, 11.4, -1.7], [-3, 11.9, -.9], [-3, 11.2, -.3]], .16, { c: C.steel, me: 1, ro: .15, ghost: 1 });
      K.box(6, 4.3, .3, 2.98, 4.3, 2.35, { c: '#f1ece2', k: 3, ro: .25, b: .1, ghost: 1 }); K.box(6, 3.4, 2.62, 2.3, 1.7, .08, { c: '#3a3330', ro: .12, k: 3, ghost: 1 }); K.rod(6, 5.7, 2.9, .13, 4.4, { c: C.steel, me: 1, ro: .2, rz: HP, ghost: 1 }); for (const x of [-1.6, -.5, .6, 1.7]) K.rod(6 + x, 7.4, 2.75, .26, .3, { c: C.red, ro: .3, rx: HP, ghost: 1 }); for (const [x, z] of [[4.7, -.8], [7.3, -.8], [4.7, 1], [7.3, 1]]) K.wire([[x + .8, 9.06, z], [x, 9.06, z + .8], [x - .8, 9.06, z], [x, 9.06, z - .8]], .09, { c: C.black, me: .6, ro: .5, closed: 1, ghost: 1 }); }
    // shelf, toaster, and what stands about up there
    K.at(13.7, -34.5); K.box(0, 14.3, 0, 3.6, .16, 1.1, { c: C.oak, k: 1, ro: .5 }); for (const s of [-1, 1]) K.box(s * 3, 13.6, -.5, .1, .6, .55, { c: C.brass, me: .9, ro: .3, ghost: 1 }); gold.push({ p: v(13.7, 15.7, -34.3) });
    K.at(13.7, -32.3); K.box(0, 10.15, 0, 1.65, 1.12, 1.05, { c: '#d9584a', k: 3, ro: .2, b: .4 }); for (const s of [-1, 1]) K.box(0, 11.24, s * .36, 1.15, .06, .16, { c: '#1d1613', ghost: 1 }); K.box(0, 9.12, 0, 1.75, .12, 1.12, { c: C.black, ghost: 1 }); gag('toaster', [13.7, 9, -32.3], { id: 'toaster', top: 11.27 }); gag('btn', [22.4, 9, -31.5], { to: 'toaster', r: 1.05 }); slope(19.6, 9, -32.6, 15.2, 11.22, -32.5, .72, { c: C.steel, k: 5, me: .85, ro: .25 }, .06); for (const s of [-1, 1]) toy('toast', 13.7, 11.3, -32.3 + s * .36, { as: 'toast', lift: 1, fixed: 1 });
    for (let i = 0; i < 4; i++) toy('plate', 27.6, 9 + i * .16, -32, { tint: i % 2 }); toy('cup', 25.5, 9, -31.6, { tint: 2 }); toy('cup', 25.4, 9, -33, { tint: 3 }); toy('pot', 29.8, 9.12, -32, { tint: 1 }); toy('egg', 37, 9, -32); toy('egg', 38, 9, -31.7); toy('tomato', 36.6, 9, -33.2); toy('pie', 34.8, 9, -31.8); toy('milk', 38.6, 9, -33.8); toy('tin', 24, 9, -34, { tint: 0 }); toy('sugar', 23.6, 9, -31.2);
    row(20, 9, -31.4, 24, 9, -31.4, 3); row(31, 9, -31.3, 33.6, 9, -31.3, 2); ch([12.2, 14.5, -34.4], [15.3, 14.5, -34.4]);
    // table and two chairs
    K.at(20, -14.5); { const w = { c: '#f2ead8', ro: .4, b: .1 }; K.box(0, 7.8, 0, 7, .2, 4.3, { ...w, c: '#f6f0e2' }); K.box(0, 7.1, 0, 6.6, .5, 3.9, { ...w, ghost: 1 }); for (const x of [-1, 1]) for (const z of [-1, 1]) K.rod(x * 6.2, 3.8, z * 3.5, .28, 7.6, { ...w, r1: .46 }); }
    slope(31, 0, -20.05, 19, 8, -20.05, 1.15, { c: C.oak, k: 1, ro: .55 }); slope(17.2, 8, -18.4, 17.2, 9, -30.6, .85, { c: C.mustard, k: 1, ro: .5 }, .07);
    for (const x of [16.6, 23.6]) { K.at(x, -9.6); const w = { c: '#4f8f8a', ro: .45 }; K.box(0, 4.7, -.6, 1.8, .2, 1.8, { ...w, b: .15 }); for (const a of [-1, 1]) { K.rod(a * 1.55, 2.3, -2.1, .16, 4.6, w); K.rod(a * 1.55, 5, 1.05, .17, 10, w); } for (const y of [6.6, 8, 9.4]) K.box(0, y, 1.05, 1.45, .32, .1, { ...w, b: .08, ghost: y < 9 ? 0 : 1 }); }
    toy('pie', 15.2, 8, -13); toy('pie', 23, 8, -16.8); toy('plate', 17.4, 8, -11.9, { tint: 1 }); toy('plate', 23.6, 8, -11.9, { tint: 0 }); toy('cup', 19.6, 8, -11.6, { tint: 2 }); toy('cup', 25.8, 8, -12.2, { tint: 0 }); toy('pot', 20, 8, -14.6, { tint: 0 }); toy('tomato', 25.2, 8, -15.4); toy('tomato', 26, 8, -14.4); toy('egg', 14.4, 8, -16.2); toy('egg', 15.4, 8, -17); toy('milk', 21.6, 8, -11.4); toy('sugar', 18, 8, -16.4); toy('sugar', 18.9, 8, -16.9);
    row(29, 1.4, -20.05, 21, 6.7, -20.05, 4); row(17.2, 8.2, -20.5, 17.2, 8.9, -28.5, 4); ch([14.4, 8, -14.6], [25.4, 8, -17.4], [22.6, 8, -14.4]);
    // the way in: pan over the door, flour by the back wall
    gag('pan', [8.4, 9.4, -6.4], { id: 'pan', yaw: HP, L: 6.4 }); K.at(8.4, -6.4); K.rod(0, 15.6, 0, .09, 12.4, { c: C.steel, me: 1, ro: .3, ghost: 1 }); gag('btn', [15.4, 0, -4.2], { to: 'pan' });
    gag('drop', [24.6, 0, -25.8], { id: 'flour', kind: 'flour', high: 15 }); gag('btn', [16.8, 0, -25.8], { to: 'flour' }); K.at(24.6, -25.8); K.rod(0, 19.6, 0, .08, 4.6, { c: '#8a6a44', ghost: 1 }); gag('trap', [30.8, 0, -25.6], { yaw: 1.2 }); gag('peel', [10.6, 0, -13.4]); gag('hole', [39.6, 0, -16.6], { yaw: -HP }); gag('seesaw', [5.4, 0, -21.6]);
    for (const [x, z] of [[36.8, -27], [38, -26], [36.9, -24.9]]) toy('milk', x, 0, z); for (let y = 0; y < 3; y++) for (let i = 0; i < 3 - y; i++) toy('tin', 12.4 + i * 1.22 + y * .61, y * 1.48, -27.8, { tint: i + y }); toy('apple', 36.8, 0, -2.4, { tint: 1 }); toy('apple', 37.8, 0, -3.4); toy('tomato', 35.7, 0, -1.9); toy('egg', 38.1, 0, -1.8); toy('egg', 36.6, 0, -3.7); toy('pie', 2.5, 0, -14.6); toy('walnut', 3, 0, -2.2); toy('walnut', 4, 0, -1.7); toy('book', 37.4, 0, -21.6, { yaw: .4 });
    K.at(37.4, -12.2); K.lathe([[0, 0], [1.4, 0], [1.75, 4.6], [1.85, 4.7], [1.6, 4.7], [1.3, .2]], 0, 0, 0, { c: C.steel, me: .7, ro: .4, ghost: 1 }); K.solid(Box, trs(0, 2.35, 0), v(1.4, 2.35, 1.4), { surf: 'metal' });
    row(3, 0, -8, 12, 0, -8, 4); row(29.6, 0, -8, 29.6, 0, -18, 4); row(10.8, 0, -18, 10.8, 0, -26, 3); row(20, 0, -25.6, 28, 0, -25.6, 3); ch([5.4, 0, -28.6], [20, 0, -14.5], [38, 0, -29]);
  }

  // --------------------------------------------------------------------- hall --
  function hall() {
    // stairs to a landing
    const w = { c: '#8d5a35', k: 1, ro: .45, b: .07 }, N = 10, st = .85, dp = 1.45, red = { c: '#8c2f2b', k: 4, ghost: 1 }; K.at(0, 0);
    for (let i = 0; i < N; i++) { const x = -21.5 - (i + .5) * dp, y = (i + 1) * st; K.box(x, y / 2, 12.3, dp / 2, y / 2, 2.3, w); K.box(x + .12, y - .1, 12.3, dp / 2 + .12, .11, 2.36, { ...w, c: '#b07a4a', ghost: 1 }); K.box(x, y + .012, 12.3, dp / 2, .02, 1.25, red); K.box(x + dp / 2 - .01, y - .43, 12.3, .02, .42, 1.25, red); K.rod(x, y + 1.7, 9.9, .1, 3.4, { c: C.white, ro: .4 }); }
    K.box(-39.8, 4.25, 12.3, 3.85, 4.25, 2.3, w); K.box(-39.8, 8.42, 12.2, 3.9, .1, 2.45, { ...w, c: '#b07a4a', ghost: 1 }); K.wire([[-22, 4.3, 9.9], [-29, 8.45, 9.9], [-36, 12.6, 9.9], [-39.5, 12.6, 9.9], [-43.4, 12.6, 9.9]], .2, { c: '#6d4427', k: 1, ro: .35 }); for (let x = -37; x > -43.4; x -= 1.4) K.rod(x, 10.5, 9.9, .1, 4.1, { c: C.white, ro: .4 }); gold.push({ p: v(-42, 10, 12.6) }); row(-26, 4.25, 12.3, -34, 8, 12.3, 3); ch([-38.4, 8.5, 12.4]);
    // bowling, anvil, rake, skate
    for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) toy('pin', -38 - r * 1.15, 0, 7 + (i - r / 2) * 1.32); toy('bowl', -26, 0, 7, { tint: 0 }); gag('drop', [-8.4, 0, 4.4], { id: 'anvil', kind: 'anvil', high: 14.5 }); gag('btn', [-.9, 0, 4.4], { to: 'anvil' }); K.at(-8.4, 4.4); K.rod(0, 19.6, 0, .08, 5, { c: '#8a6a44', ghost: 1 });
    gag('rake', [15.6, 0, 6.2], { yaw: -HP + .15 }); toy('skate', 9, 0, 9.4, { yaw: HP }); gag('vac', [18, 0, 10.6]); gag('trap', [-17.2, 0, 7.6], { yaw: -.5 }); gag('peel', [-19.4, 0, 2.2], { yaw: 1 });
    // kennel, bell, plank to the roof
    K.at(35.2, 11.2, HP); { const r = { c: '#b8463a', k: 1, ro: .6, b: .05 }; for (const s of [-1, 1]) K.box(s * 2.95, 2.9, .3, .16, 2.9, 3, r); K.box(0, 2.9, 3.2, 3, 2.9, .16, r); for (const s of [-1, 1]) K.box(s * 2.45, 2.9, -2.6, .5, 2.9, .14, r); K.box(0, 5.2, -2.6, 2, .6, .14, r); K.box(0, 6.05, .2, 3.5, .22, 3.6, { c: '#3f6d79', k: 1, ro: .6, b: .08 }); K.box(0, 5.1, -2.78, 1.6, .5, .05, { c: C.cream, ghost: 1 }); K.print('dumpling', 0, 5.1, -2.84, 3, .86, { ry: PI }); K.box(0, .05, .3, 2.8, .05, 2.8, { c: '#6d5a48', k: 2, ghost: 1 }); K.rod(3.6, .3, -4.4, .9, .55, { c: C.sky, k: 3, ro: .3, r1: .75 }); last().low = true; }
    gag('dog', [34.6, 0, 11.2], { yaw: HP, bell: [25.6, 0, 13] }); slope(20.6, 0, 8.3, 31.5, 6.25, 8.3, 1, { c: C.oak, k: 1, ro: .6 }); gold.push({ p: v(36.4, 7.6, 12) }); row(23, 1.2, 8.3, 29.6, 5, 8.3, 3); ch([33.8, 6.3, 10]);
    // clock, side table, coats, front door
    K.at(9.6, 1.5); { const c = { c: '#6d3f22', k: 1, ro: .38, b: .1 }; K.box(0, 1.2, 0, 1.75, 1.2, 1, c); K.box(0, 6, 0, 1.35, 3.8, .8, c); K.box(0, 11.4, 0, 1.75, 1.8, 1, c); K.box(0, 13.5, 0, 1.3, .35, .8, { ...c, ghost: 1 }); K.box(0, 6, .82, .95, 3, .03, { c: '#2a1a12', ro: .2, ghost: 1 }); K.print('clock', 0, 11.4, 1.03, 2.7, 2.7); }
    K.at(15, 13.4); { const c = { c: '#7d4c2b', k: 1, ro: .4 }; K.box(0, 5.4, 0, 3.6, .18, 1.15, { ...c, b: .1 }); for (const s of [-1, 1]) for (const z of [-1, 1]) K.rod(s * 3.2, 2.6, z * .8, .13, 5.2, { ...c, r1: .22 }); K.box(-1.9, 5.95, 0, .95, .38, .65, { c: '#1f1c1b', ro: .22, k: 3, b: .2, ghost: 1 }); K.rod(-1.9, 6.6, 0, .22, 1.9, { c: '#1f1c1b', ro: .22, k: 3, rz: HP, ghost: 1 }); } toy('vase', 14.6, 5.58, 13.4, { tint: 1 }); toy('vase', 17.4, 5.58, 13.4, { tint: 4 });
    K.at(-16.6, 1.7); K.rod(0, 5, 0, .16, 10, { c: C.dark, k: 1 }); K.rod(0, .12, 0, 1.1, .24, { c: C.dark, k: 1 }); last().low = true; for (const [i, c] of ['#3f5f4a', '#b58a3a', '#7d2f38'].entries()) { const a = i * 2.1 + .4; K.rod(sin(a) * .5, 9.4, cos(a) * .5, .07, 1.2, { c: C.brass, me: 1, rx: cos(a) * .9, rz: -sin(a) * .9, ghost: 1 }); K.lathe([[.12, 0], [.5, -.5], [.85, -4.4], [.75, -4.4], [.4, -.6]], sin(a) * .85, 9.2, cos(a) * .85, { c, k: 2, ro: .95, ghost: 1, seg: 14 }); }
    K.at(5, 13.9); for (const s of [-1, 1]) { const o = { c: '#d8a52e', k: 3, ro: .25 }; K.rod(s * .85, 1.7, 0, .62, 3, { ...o, r1: .72 }); K.box(s * .85, .5, -.75, .6, .5, 1.15, { ...o, b: .35 }); }
    K.at(39.4, 6.1); { const d = { c: '#3c6e63', ro: .38, b: .06, ghost: 1 }; K.box(0, 6, 0, .16, 6, 3.3, d); for (const s of [-1, 1]) { K.box(0, 6.2, s * 3.6, .28, 6.4, .34, trim); K.box(-.14, 2.9, s * 1.5, .08, 2, 1.1, { ...d, c: '#4b8276' }); K.box(-.14, 7.3, s * 1.5, .08, 1.6, 1.1, { ...d, c: '#4b8276' }); } K.box(0, 12.4, 0, .28, .36, 4, trim); K.box(-.14, 10.4, 0, .06, .8, 2.4, { c: '#fff1cf', k: 6, ghost: 1 }); K.ball(-.4, 5.6, -2.7, .28, { c: C.brass, me: 1, ro: .2, ghost: 1 }); K.box(-2.6, .05, 0, 2, .05, 3.2, { c: '#8a6b45', k: 4, ghost: 1 }); }
    gag('hole', [-43.6, 0, 4.4], { yaw: HP }); gag('hole', [-6, 0, 14.6], { yaw: PI, home: true }); toy('rubber', 7.4, 0, 11.4, { tint: 1 }); toy('tomato', -10.4, 0, 12.6); toy('tomato', -11.4, 0, 12); toy('dice', 1.8, 0, 12.4, { tint: 2 }); toy('book', -13.6, 0, 13, { yaw: .2, tint: 2 }); toy('pie', 24.6, 0, 2.2); toy('walnut', -9.4, 0, 13.3);
    row(-6, 0, 9.6, -3, 0, 6.4, 3); row(-22, 0, 4.4, -34, 0, 4.4, 4); row(5, 0, 6.6, 20, 0, 4.6, 4); ch([26, 0, 3], [38, 0, 3], [30.4, 0, 11.4], [-24, 0, 1.4], [-24, 0, -2.4], [26, 0, -2.6]);
  }
  // a board from one point to another, its top surface running through both
  function slope(x0, y0, z0, x1, y1, z1, hw, o, th = .12) { const d = v(x1 - x0, y1 - y0, z1 - z0), L = d.length(), yaw = atan2(-d.x, -d.z), p = Math.asin(d.y / L), save = K.m; K.m = trs((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p, yaw).multiply(trs(0, -th, 0)); K.box(0, 0, 0, hw, th, L / 2, { b: .05, ...o }); K.m = save; }
  K.at(BED.pos.x, BED.pos.z).solid(Rod, trs(0, .24, 0), 3.15, .24, { surf: 'cat' }); last().low = true; // the cat's bed
  return { statics: K.statics, parts: K.parts, prints: K.prints, faces, toys, gags, cheese, gold, start: { pos: v(-3.4, 0, -22.2), yaw: .34 }, door: { pos: v(-8.5, 0, 10.4), yaw: 1.3 }, bed: BED, area: [X0, Z0, X1, Z1] };
}
