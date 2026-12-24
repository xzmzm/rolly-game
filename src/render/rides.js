// Five distinct rolling profiles, all aligned along the local X axle.
import * as T from 'three';
import { patch, NOISE, mouseFace } from './core.js';
import { Wheel } from './mouse.js';
import { DONUT_RING, DONUT_WIDTH } from '../sim/tread.js';
import { RIDES } from '../sim/tuning.js';
import { hash } from './mb.js';

const TAU = Math.PI * 2;
const enamel = (color, metalness = .28, roughness = .29) =>
  patch(new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide }));

// Sample a curved cross-section around the axle. A profile may change with angle,
// which lets the crown crimp, icing drips and jar knurling follow the tread.
function lathe(profile, count = 128) {
  const p = [], uv = [], ix = [];
  for (let i = 0; i <= count; i++) {
    const a = i / count * TAU;
    const row = typeof profile === 'function' ? profile(a) : profile;
    for (let j = 0; j < row.length; j++) {
      const [x, r] = row[j];
      p.push(x, r * Math.cos(a), r * Math.sin(a));
      uv.push(i / count, j / (row.length - 1));
      if (i && j) {
        const d = i * row.length + j, b = d - row.length;
        ix.push(b - 1, d - 1, d, b - 1, d, b);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  // Join the duplicate vertices on the UV seam.
  const n = geo.attributes.normal, len = n.count / (count + 1);
  const v = new T.Vector3(), b = new T.Vector3();
  for (let i = 0; i < len; i++) {
    const j = i + count * len;
    v.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize();
    n.setXYZ(i, ...v); n.setXYZ(j, ...v);
  }
  return geo;
}
function mesh(o, g, m) {
  const b = new T.Mesh(g, m);
  b.castShadow = b.receiveShadow = true;
  o.add(b);
  return b;
}
function ring(o, x, r, tube, m) {
  const b = mesh(o, new T.TorusGeometry(r, tube, 8, 100), m);
  b.position.x = x;
  b.rotation.y = Math.PI / 2;
}
function face(o, x, r, mat, side = Math.sign(x)) {
  const b = mesh(o, new T.CircleGeometry(r, 112), mat);
  b.rotation.y = side * Math.PI / 2;
  b.position.x = x;
  return b;
}
const CREAM = '#fff0bd', GOLD = '#f8bb52';
function label(bg, paint, metalness = .18) {
  const c = document.createElement('canvas'); c.width = c.height = 768;
  const g = c.getContext('2d');
  g.scale(1.5, 1.5);
  g.translate(256, 256);
  const circle = (x, y, r, color, width) => {
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    if (width) { g.lineWidth = width; g.strokeStyle = color; g.stroke(); }
    else { g.fillStyle = color; g.fill(); }
  };
  const text = (s, y, size, color) => {
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = size + 'px "RollyDisplay", sans-serif'; g.fillText(s, 0, y, 420);
  };
  circle(0, 0, 364, bg); paint(g, circle, text);
  for (let i = 0; i < 6000; i++) {
    g.fillStyle = i % 2 ? '#ffffff11' : '#00000010';
    g.fillRect(hash(i) * 512 - 256, hash(i + 7) * 512 - 256, 1 + hash(i + 23), 1.5);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return patch(new T.MeshStandardMaterial({ map, roughness: .34, metalness }));
}
function cap() {
  const o = new T.Group(), red = enamel('#c81723', .42, .337), steel = enamel('#e4c5a2', .8);
  mesh(o, lathe((a) => {
    const f = .5 + .5 * Math.cos(a * 21);
    const d = .052 * f, edge = -.185 - .012 * f;
    return [[.147, .399], [.141, .422], [.08, .436], [edge + .024, .447 + d],
      [edge, .455 + d], [edge, .472 + d], [edge + .016, .48 + d], [-.067, .474 + .66 * d],
      [.091, .466 + .09 * d], [.144, .462], [.18, .445], [.194, .412], [.194, .36]];
  }, 210), red);
  face(o, .195, .414, label('#d51e2a', (g, circle, text) => {
    circle(0, 0, 220, CREAM, 8); circle(0, 0, 204, CREAM, 2.5);
    for (let j = 0; j < 10; j++) {
      circle(Math.cos(j * TAU / 10) * 178, Math.sin(j * TAU / 10) * 178, 6, CREAM);
    }
    g.rotate(-.14);
    text('POP', 12, 136, '#7a171f'); text('POP', 3, 136, CREAM);
    text('SODA', 98, 32, CREAM); mouseFace(g, 0, -103, 48, CREAM, '#ff7672');
  }));
  face(o, .145, .414, enamel('#ffdeaa', .02, .58), -1);
  ring(o, .137, .38, .017, steel); ring(o, .188, .428, .008, red);
  return o;
}
function lid() {
  const o = new T.Group(), blue = enamel('#217fb2', .055, .29), dark = enamel('#10577e', .03, .33);
  mesh(o, lathe((a) => {
    const r = .699 + .011 * Math.cos(a * 112);
    return [[.122, .601], [.121, .64], [-.161, .656], [-.176, .66], [-.176, .684], [-.155, .70],
      [-.135, r], [.103, r], [.139, .70], [.165, .678], [.174, .645], [.146, .619], [.145, .48]];
  }, 448), blue);
  ring(o, -.16, .679, .018, blue); ring(o, .161, .641, .014, blue);
  for (let j = 0; j < 3; j++) ring(o, -.125 + j * .07, .644, .013, dark);
  face(o, .117, .642, label('#efdfbf', (g, circle) => {
    // A shallow paper seal and a little peanut butter left in the grooves.
    const seal = g.createRadialGradient(-34, -57, 62, 0, 0, 257);
    seal.addColorStop(0, '#fff4d7'); seal.addColorStop(.78, '#ead8b7'); seal.addColorStop(1, '#96633a');
    circle(0, 0, 257, seal);
    for (let i = 0; i < 6; i++) circle(0, 0, 195 + i * 8, '#ba875e5a', 2.3);
    for (let i = 0; i < 18; i++) circle(0, 0, 170 - i * 7, '#efdbb6', 1.25);
    for (let i = 0; i < 124; i++) {
      const edge = i < 76;
      g.beginPath();
      const a = edge ? 2.77 + hash(i) * .6 : .36 + hash(i) * .22;
      g.arc(edge ? 0 : 13, edge ? 0 : -38, (edge ? 210 : 147) + hash(i * 5) * 35,
        a, a + .43 + .72 * hash(i * 3));
      g.lineWidth = 1 + hash(i + 8) * 7;
      g.strokeStyle = i % 2 ? '#9242193e' : '#b46c3530';
      g.stroke();
    }
  }, .02), -1);
  face(o, .147, .623, label('#247ba2', (g, circle, text) => {
    circle(0, 0, 222, '#125397', 10);
    for (let i = 0; i < 32; i++) {
      g.rotate(TAU / 32); circle(0, 195, 4.5, '#6fb2e2');
    }
    g.rotate(-.14);
    circle(-20, -102, 37, '#f5b96c'); circle(18, -77, 35, '#f5b96c');
    text('Peanut', 20, 76, '#edcf8d'); text('BUTTER', 98, 39, '#ffc769');
  }, .01));
  o.rotation.y = Math.PI;
  return o;
}
function donut() {
  const o = new T.Group(), n = 72;
  const crust = patch(new T.MeshStandardMaterial({ color: '#e9a667', roughness: .74 }), {
    key: 'pastry', vHead: 'varying vec3 local;', vBody: 'local = position;',
    fHead: 'varying vec3 local;' + NOISE,
    fColor: `float bake = vn(local.yz * 14. + local.x * 11., vec2(500.));
      float crumb = vn(local.yz * 154. + local.x * 168., vec2(500.));
      diffuseColor.rgb *= (.72 + .4*bake) * (.8 + .34*crumb);
      diffuseColor.rgb += vec3(.21,.169,.103) * (1. - smoothstep(.073,.177,abs(local.x))); `,
  });
  const glaze = patch(new T.MeshPhysicalMaterial({ color: '#ffe3c7', roughness: .4, clearcoat: .24, clearcoatRoughness: .3, side: T.DoubleSide }));
  const section = (a, t, iced) => {
    const bump = .005 * Math.sin(a * 7 + t * 3) + .004 * Math.cos(a * 13 - t * 4);
    const d = (iced ? .283 : .268) + bump;
    return [d * DONUT_WIDTH * Math.cos(t), DONUT_RING + d * Math.sin(t)];
  };
  mesh(o, lathe((a) => Array.from({ length: n + 1 }, (_, i) => section(a, -i / n * TAU, false))), crust);
  mesh(o, lathe((a) => {
    const drip = .39 + .08 * Math.cos(a * 8) + .11 * Math.sin(a * 13) + .29 * Math.max(0, Math.cos(a * 21)) ** 6;
    const end = Math.PI * .5 + drip, start = -1.65 - .14 * Math.cos(a * 11);
    const row = Array.from({ length: 36 }, (_, i) => section(a, T.MathUtils.lerp(end, start, i / 35), true));
    row.unshift(section(a, end, false)); row.push(section(a, start, false));
    return row;
  }, 192), glaze);
  const palette = ['#fff9d8', '#1466c4', '#5fc1c7', '#e63358', '#8d3251', '#ffd841', '#823bb5'];
  const sprinkles = new T.InstancedMesh(new T.CapsuleGeometry(.0097, .053, 3, 6), enamel('#ffffff', .03, .39), 245);
  const d = new T.Object3D(), normal = new T.Vector3(), along = new T.Vector3();
  for (let i = 0; i < sprinkles.count; i++) {
    const a = hash(i * 37 + 6) * TAU, t = (hash(i * 53) - .49) * 2.42;
    const [x, r] = section(a, t, true);
    normal.set(Math.cos(t), Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a));
    along.set(0, -Math.sin(a), Math.cos(a)).applyAxisAngle(normal, hash(i * 19) * TAU);
    d.position.set(x, r * Math.cos(a), r * Math.sin(a)).addScaledVector(normal, .006);
    d.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, along);
    d.scale.y = .7 + .5 * hash(i + 14);
    d.updateMatrix(); sprinkles.setMatrixAt(i, d.matrix);
    sprinkles.setColorAt(i, new T.Color(palette[i % palette.length]));
  }
  o.add(sprinkles);
  o.rotation.y = Math.PI;
  return o;
}
function tin() {
  const o = new T.Group(), gold = enamel('#f8be64', .75, .22), ink = enamel('#4c3287', .37, .26);
  mesh(o, lathe([[-.327,.9],[-.319,.962],[-.292,.982],[.17,.982],[.187,1],[.285,1.006],[.318,.975],[.328,.92],[.304,.86]]), ink);
  for (const [x, r, w] of [[-.31,.966,.019],[-.236,.981,.008],[.13,.982,.01],[.184,.997,.013],[.316,.968,.014]])
    ring(o, x, r, w, gold);
  for (const s of [-1, 1]) face(o, s === 1 ? .316 : -.327, .94, label('#402771', (g, circle, text) => {
    for (const r of [141, 149, 221, 233]) circle(0, 0, r, GOLD, r === 233 ? 7 : 3);
    for (let i = 0; i < 16; i++) {
      g.rotate(TAU / 16);
      g.save(); g.translate(0, 185);
      for (let j = 0; j < 6; j++) { g.rotate(TAU / 6); circle(0, 15, 9, '#ead4fa'); }
      circle(0, 0, 9, GOLD); g.restore(); circle(37, 180, 4, GOLD);
    }
    mouseFace(g, 0, -64, 43, GOLD, '#a35784');
    text('Butter', 10, 70, CREAM); text('COOKIES', 70, 34, GOLD);
  }, .28));
  const bead = new T.InstancedMesh(new T.SphereGeometry(.045, 10, 7), gold, 36);
  for (let i = 0; i < bead.count; i++) {
    const a = i * TAU / bead.count;
    bead.setMatrixAt(i, new T.Matrix4().makeRotationX(a).scale(new T.Vector3(1.3, .3, 1)).setPosition(-.045, .982 * Math.cos(a), .982 * Math.sin(a)));
  }
  o.add(bead);
  return o;
}

export class Rides {
  constructor() {
    this.o = new T.Group();
    this.skinIndex = 0;
    this.models = [cap(), lid(), donut(), tin()];
    this.o.add(...this.models);
  }
  skin(i) { this.skinIndex = i; this.cheese?.skin(i); }
  choose(i, free) {
    if (i === 4 && !this.cheese) {
      this.cheese = new Wheel();
      this.cheese.skin(this.skinIndex);
      this.models[i] = this.cheese.o;
      this.o.add(this.cheese.o);
    }
    this.index = i;
    const ride = RIDES[i];
    this.models.forEach((m, j) => { m.visible = i === j; });
    const m = this.models[i], r = i === 4 ? .8 : ride.r, half = i === 4 ? .33 : ride.half;
    const scale = (free ? ride.r : .8) / r;
    m.scale.set((free ? ride.half : .33) / half, scale, scale);
  }
}
