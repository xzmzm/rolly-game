// Layout of the Lantern Hall. Visible surfaces and colliders share these transforms.
// Each bay is a full arch span. The paths between stations are deliberately open.
import { Vector3 as V, Quaternion, Euler } from 'three';
import { Box, Cyl, Tri } from './collide.js';

export const BAY = 22, NX = 3, NZ = 4, XMAX = (NX + .5) * BAY, ZMAX = (NZ + .5) * BAY;
const q = (yaw, pitch = 0, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
const PI = Math.PI;
export const SPRING = 7.6, ARCH_HEIGHT = 7.95;
// The higher of two crossing elliptic vaults over each square bay.
export function ceilingAt(x, z) {
  const dx = x / BAY - Math.round(x / BAY), dz = z / BAY - Math.round(z / BAY);
  return SPRING + ARCH_HEIGHT * Math.sqrt(Math.max(0, 1 - 4 * Math.min(dx * dx, dz * dz)));
}
export function hall() {
  const statics = [], pieces = [], bells = [], stations = [], doors = [];
  const box = (x, y, z, w, h, l, surf = 'stone', yaw = 0, pitch = 0, roll = 0) => {
    const c = new Box(new V(x, y, z), q(yaw, pitch, roll), new V(w / 2, h / 2, l / 2), { surf });
    statics.push(c);
    return c;
  };
  const cyl = (x, y, z, r, h, surf = 'stone') => {
    const c = new Cyl(new V(x, y, z), r, h / 2, { surf });
    statics.push(c);
    return c;
  };
  const add = (type, c, opts = {}) => { pieces.push({ type, c, ...opts }); return c; };
  const station = (name, x, z, yaw = 0) => {
    const a = { name, pos: new V(x, 0, z), yaw };
    stations.push(a);
    return a;
  };
  const bell = (x, y, z) => bells.push({ pos: new V(x, y + 1.32, z), name: stations.at(-1).name });
  const ramp = (x, z, y0, y1, w, depth, yaw = 0, surf = 'wood', h = .16) => {
    const pitch = Math.atan2(y1 - y0, depth);
    const c = box(x, (y1 + y0) * .5, z, w, h, Math.hypot(depth, y1 - y0), surf, yaw, pitch);
    c.c.addScaledVector(c.Y, -h / 2);
    return c;
  };
  function ribbon(type, rows, surf, opts = {}) {
    const triangles = [];
    for (let j = 1; j < rows.length; j++) {
      for (let k = 1; k < rows[j].length; k++) {
        const a = rows[j - 1][k - 1], b = rows[j - 1][k], c = rows[j][k], d = rows[j][k - 1];
        for (const t of [new Tri(a, b, d), new Tri(b, c, d)]) {
          t.surf = surf; t.platform = true;
          if (opts.twoSided) t.twoSided = true;
          triangles.push(t);
          statics.push(t);
        }
      }
    }
    pieces.push({ type, rows, triangles, ...opts });
  }
  box(0, -1, 0, XMAX * 2 + 4, 2, ZMAX * 2 + 4);
  for (const s of [-1, 1]) {
    box(s * (XMAX + .7), 10, 0, 2, 20, ZMAX * 2, 'brick');
    box(0, 10, s * (ZMAX + .7), XMAX * 2, 20, 2, 'brick');
  }
  for (let i = -NX; i < NX; i++) for (let j = -NZ; j < NZ; j++) {
    const x = (i + .5) * BAY, z = (j + .5) * BAY;
    cyl(x, 5.6, z, .87, 11.2, 'pillar');
    cyl(x, .33, z, 1.28, .66, 'pillar');
  }

  station('Grand aisle', 0, 37);
  // A deck bridge. Flat cards overhang the ramps, forming a tunnel underneath.
  station('House of cards', 0, 24);
  add('card', ramp(0, 12, -.045, 4.9, 7.2, 12, 0, 'paper', .11), { face: 0 });
  add('card', ramp(0, .05, 4.9, 4.9, 7.2, 12.1, 0, 'paper', .11), { face: 1 });
  add('card', ramp(0, -12, 4.9, -.045, 7.2, 12, 0, 'paper', .11), { face: 2 });
  for (const s of [-1, 1]) {
    add('card', ramp(s * 4.12, 0, -.05, 4.78, 7.2, 2.2, s * PI / 2, 'paper', .1), { face: 3 });
    add('card', ramp(s * 6.7, 10 * s, .018, .018, 5.6, 9.4, .26 * s, 'paper', .06), { face: s > 0 ? 4 : 2 });
  }
  bell(0, 4.9, 0);

  station('Ribbon spiral', -15, 15);
  const spiral = [];
  for (let i = 0; i <= 132; i++) {
    const t = i / 132, a = -t * PI * 3;
    spiral.push([4.55, 9.45].map((r) => new V(-22 + Math.cos(a) * r, t * 9.9 - .04, Math.sin(a) * r)));
  }
  ribbon('spiral', spiral, 'ribbon');
  add('spool', cyl(-22, 4.65, 0, 2.1, 9.3, 'wood'));
  bell(-29, 9.86, 0);

  station('Macaron steps', 22, -15, PI);
  const colors = ['#c54145', '#f48242', '#ffc955', '#88be62', '#50b4bd', '#8765bd'];
  for (let i = 0; i < 6; i++) add('macaron', cyl(22, i * .95 + .475, 0, 9 - i * 1.38, .95, 'sugar'), { color: colors[i] });
  bell(22, 5.7, 0);

  station('Piano run', -20.85, 52);
  // The ivory keys form a single sloping keyboard. A continuous contact face
  // avoids trapping a small cap between two adjacent notes.
  const keyboard = ramp(-22, 37.925, -.018, 3.86, 8, 19.8, 0, 'ivory', 3.92);
  for (let i = 0; i < 12; i++) {
    const h = -.018 + (i + .5) * 3.878 / 12;
    const c = new Box(new V(-22,h,47-i*1.65),keyboard.q,new V(4,.087,keyboard.h.z / 12),{surf:'ivory'});
    c.c.addScaledVector(c.Y,-c.h.y);
    add('key', c, { i,h });
    if ([0, 1, 3, 4, 5].includes(i % 7) && i !== 11)
      add('blackKey', box(-24.15, h + .39, 46.18 - i * 1.65, 3.7, .78, .85, 'ebony'), { i });
  }
  add('book', box(-22, 1.93, 22, 9.8, 3.86, 9, 'leather'), { color: '#275a58', title: 'NOCTURNES' });
  bell(-20.85, 3.86, 22);

  station('Breakfast pan', 22, 45);
  add('pan', cyl(22, .34, 25, 7.8, .68, 'iron'));
  add('handle', ramp(22, 37, -.05, .69, 3.2, 9.4, 0, 'iron', .24));
  for (let i = 2; i < 31; i++) {
    const a = i * PI / 16;
    box(22 + 7.6 * Math.sin(a), .87, 25 + 7.6 * Math.cos(a), 1.53, .42, .24, 'iron', a);
  }
  bell(22, .68, 21);

  station('Copper chute', 0, -24);
  // A set of open-ended half pipes with flared exits.
  for (const [x, z, depth, width] of [[0, -44, 28, 8], [-44, 21, 22, 6.6], [44, -43, 20, 7]]) {
    const rows = [];
    for (let j = 0; j <= 24; j++) {
      const f = j / 24, flare = Math.min(1, f * 5, (1 - f) * 5);
      const base = Math.sin(f * PI) ** 2 * 1.55 - .01;
      rows.push(Array.from({ length: 17 }, (_, k) => {
        const a = (k / 8 - 1) * 1.32;
        return new V(x + Math.sin(a) * width * .5, base + (1 - Math.cos(a)) * width * .5 * flare, z + (.5 - f) * depth);
      }));
    }
    ribbon('chute', rows, 'copper');
  }
  bell(0, .65, -52);

  station('The archives', -22, -18);
  for (let i = 0; i < 3; i++) {
    const z = -34 - i * 17, h = 1.8 + 1.7 * i;
    add('book', box(-22, h / 2, z, 9.2, h, 10, 'leather'), { title: ['A FIELD GUIDE', 'THE NIGHT SHIFT', 'MOON & RIND'][i], color: ['#354964', '#87453a', '#2c625e'][i] });
    add('ruler', ramp(-22, z + 8.5, i ? h - 1.7 : -.03, h, 3.9, 7.15, 0, 'wood'), { color: '#e9b346' });
  }
  bell(-22, 5.2, -68);

  station('Thimble slalom', 22, -18);
  for (let i = 0; i < 7; i++)
    add('thimble', cyl(22 + (i % 2 ? 2.3 : -2.3), 1.95, -24 - 7 * i, 2, 3.9, 'copper'), { i });
  bell(22, 0, -72);

  station('Domino row', 44, 42).dominoes = true;
  for (let i = 0; i < 13; i++) {
    const x = 44 + 3.2 * Math.sin(i * .42), z = 32 - i * 3.9;
    const c = add('domino', box(x, 2.4, z, 3.1, 4.8, .72, 'ivory'), { i, yaw: 0 });
    c.index = i;
    // The standing tile stays in the static grid. Its falling face uses the
    // moving-collider list and follows the same hinge as the visible tile.
    c.face = new Box(c.c, c.q, c.h, { surf: 'ivoryTile', on: false });
    doors.push(c);
  }
  bell(44, 0, -21);

  station('Long jump', 0, 48, PI);
  add('ruler', ramp(0, 60, -.03, 3.5, 6, 14, PI, 'wood'), { color: '#f0a030' });
  add('book', box(0, 1.25, 80, 12, 2.5, 12, 'leather'), { title: 'DISTANCE', color: '#843947' });
  bell(0, 2.5, 80);

  station('Marble break', -44, -24).rack = true;
  const marbles = [];
  for (let row = 0; row < 4; row++) {
    for (let j = 0; j <= row; j++) {
      const home = new V(-44 + (j - row / 2) * 2.18, 1.04, -39 - row * 1.91);
      marbles.push({ home, p: home.clone(), v: new V(), q: new Quaternion(), r: home.y });
    }
  }
  for (const side of [-1, 1]) {
    const x = -44 + side * 7.54;
    add('rail', box(x, .46, -46, .66, .92, 31, 'wood'));
  }
  bell(-44, 0, -64);

  station('Emerald arches', -44, 85);
  // Cruise through the canopies lengthwise, or ride up and over from the side.
  for (const [z, height, width] of [[72, 6.9, 8.2], [55, 6.12, 10]]) {
    const rows = [];
    for (let i = 0; i <= 48; i++) {
      const f = i / 24 - 1;
      const x = -44 + 9.6 * f, y = height * (.5 + .5 * Math.cos(f * PI)) - .012;
      rows.push([new V(x, y, z - width / 2), new V(x, y, z + width / 2)]);
    }
    ribbon('arch', rows, 'enamel', { twoSided: true });
  }
  bell(-44, 0, 44);

  // Low workshops and hurdles around the outside lanes.
  for (const x of [-65, -44, 44, 65]) for (const z of [-80, -54, -22, 0, 22, 52, 78]) {
    if (x === 44 && z <= 22 && z >= -54 || x === -44 && z !== -80 && z !== 0) continue;
    const i = pieces.length;
    const yaw = (i % 4) * PI / 2;
    if (i % 3 === 0) {
      add('card', ramp(x, z, -.03, 3.55, 7, 11, yaw, 'paper', .12), { face: i % 5 });
    } else if (i % 3 === 1) {
      add('spool', cyl(x, 2.2, z, 3.6, 4.4, 'wood'), { color: colors[i % 6] });
    } else {
      add('book', box(x, .75, z, 10, 1.5, 13, 'leather', yaw), { title: 'LANTERN HALL', color: '#723032' });
    }
  }
  return {
    hall: true, statics, pieces, bells, stations, doors, marbles, ents: [], cheese: [], gold: [], hints: [],
    cps: [stations[0]], path: [{ p: stations[0].pos.clone() }, { p: new V() }],
  };
}
