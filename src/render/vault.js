import * as T from 'three';
import { BAY, NX, NZ, XMAX, ZMAX, SPRING, ARCH_HEIGHT as HEIGHT } from '../sim/hall.js';
import { MB, mat4, off, hash } from './mb.js';
import { mats } from './core.js';

const V = T.Vector3, PI = Math.PI, HALF = BAY / 2;
const id = new T.Matrix4(), bronze = '#b57d43', trim = '#9b816a', black = '#463225';
const tr = (x, y, z) => mat4(new V(x, y, z));

// One mesh per material per element, repeated with instancing. There are no
// shadow maps for the ceiling. Its warm pools come from the nearest pendant.
function repeated(o, b, transforms, shadow = false, range) {
  const group = b.build(shadow);
  for (const m of group.children) {
    const inst = new T.InstancedMesh(m.geometry, m.material, transforms.length);
    transforms.forEach((x, j) => {
      inst.setMatrixAt(j, x);
      const t = .87 + hash(j * 23) * .19;
      inst.setColorAt(j, new T.Color(t, t, t));
    });
    // Instance-level visibility keeps the far half of the room out of both passes.
    inst.frustumCulled = false;
    inst.userData.range = range;
    m.geometry.computeBoundingSphere();
    inst.userData.placements = transforms.map((matrix, i) => {
      const sphere = m.geometry.boundingSphere.clone().applyMatrix4(matrix);
      const color = new T.Color(); inst.getColorAt(i, color);
      return { matrix, sphere, color };
    });
    inst.castShadow = m.castShadow && m.material !== mats.lumen;
    inst.receiveShadow = false;
    o.add(inst);
  }
}

function vault(b, far = false) {
  // Groin vault, the union of two perpendicular elliptical barrels.
  const surface = b.sub('vault'), n = far ? 14 : 24;
  for (let j = 0; j < 4; j++) {
    const angle = j * PI / 2, cos = Math.cos(angle), sin = Math.sin(angle);
    const start = surface.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n - .5) * PI;
      const x = HALF * Math.sin(a), y = SPRING + HEIGHT * Math.cos(a);
      const normal = new V(-HEIGHT * Math.sin(a), -HALF * Math.cos(a), 0).normalize();
      for (const z of [Math.abs(x), HALF]) {
        surface.p.push(x * cos - z * sin, y, x * sin + z * cos);
        surface.n.push(normal.x * cos, normal.y, normal.x * sin);
        surface.u.push(a * 7.7, z * 1.96);
        surface.c.push(.238, .152, .101);
      }
      if (i > 0) {
        const a = start + (i - 1) * 2;
        surface.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  for (const [x, z, dx, dz, w] of [[0, 11, 1, 0, .27], [11, 0, 0, 1, .27], [0, 0, 1, 1, .18], [0, 0, 1, -1, .18]]) {
    const arc = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n - .5) * PI, t = HALF * Math.sin(a);
      arc.push(new V(x + t * dx, SPRING + HEIGHT * Math.cos(a) - .03, z + t * dz));
    }
    b.tube('ashlar', arc, w, trim, n, far ? 4 : 7);
    if (far) continue;
    b.tube('bronze', arc.map((p) => p.clone().add(new V(0, -w * .9, 0))), .058, bronze, n, 5);
    if (w > .2) {
      for (const k of [-1, 1]) {
        const edge = arc.map((p, i) => {
          const a = (i / n - .5) * PI;
          return p.clone().add(new V(dz * k * .38 - dx * Math.sin(a) * .12, -.02, dx * k * .38 - dz * Math.sin(a) * .12));
        });
        b.tube('ashlar', edge, .116, '#71604d', n, 6);
      }
    }
  }
  // Pendant, fluted rose and lower brass shade.
  const h = SPRING + HEIGHT;
  b.cyl('bronze', tr(0, h - .26, 0), .53, .86, .42, bronze, 20);
  b.cyl('bronze', tr(0, h - 1.4, 0), .042, .042, 2.1, black, 8);
  b.cyl('bronze', tr(0, 13.38, 0), .18, .13, .49, bronze);
  b.cyl('bronze', tr(0, 13.1, 0), .79, .22, .38, '#805331', 24);
  b.cyl('bronze', tr(0, 12.93, 0), .86, .86, .09, '#f2ac52', 24);
  b.ball('lumen', tr(0, 12.91, 0).scale(new V(1, .5, 1)), .665, '#ffdc9a', 18);
  b.cyl('bronze', tr(0, 12.6, 0), .15, .21, .095, bronze);
}
function pier(b) {
  for (const [y, h, r, top, color] of [
    [.15, .3, 1.36, 1.34, '#554436'], [.41, .23, 1.32, 1.19, '#756254'], [.6, .2, 1.2, 1.17, '#998570'],
    [.84, .28, 1.15, .91, '#7c6652'], [1.08, .24, .94, .9, trim],
    [3.9, 5.52, .818, .696, '#a38d74'], [6.8, .4, .84, .96, trim],
    [7.1, .16, .99, 1.04, '#71543a'], [7.42, .5, 1.05, 1.38, trim],
    [7.77, .22, 1.42, 1.42, '#74573f'], [7.98, .23, 1.34, 1.29, trim],
  ]) b.cyl('ashlar', tr(0, y, 0), r, top, h, color, 12);
  for (const [y, r] of [[.34, 1.33], [.66, 1.22], [1.2, .93], [3.42, .815], [5.6, .785], [6.69, .89], [7.19, 1.1], [7.81, 1.46]]) {
    b.cyl('bronze', tr(0, y, 0), r, r, .067, bronze, 12);
  }
  for (let i = 0; i < 8; i++) {
    const p = mat4(new V(), i * PI / 4);
    b.cyl('ashlar', off(p, 0, 3.92, .715), .118, .095, 5.46, '#a88f72', 7);
    b.box('bronze', off(p, 0, 7.38, 1.156), .115, .26, .097, '#c99860');
  }
}
function endWall(b) {
  const wall = new T.PlaneGeometry(BAY + .02, 16.6);
  const uv = wall.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 16, uv.getY(i) * 26);
  b.geo('wall', wall, tr(0, 8.25, -.04), '#9d6141');
  for (const [y, h, d, color] of [[.47,.94,.39,black],[1.01,.15,.48,trim],[1.29,.45,.16,'#725741'],[6.45,.19,.17,trim],[12.18,.22,.15,trim]]) {
    b.box('ashlar', tr(0, y, 0), HALF, h * .5, d, color);
  }
  // Blind arcades with sunken ironwork.
  const r = 4.75, y = 5.7;
  const opening = new T.Shape();
  opening.moveTo(-r, 0); opening.lineTo(-r, y);
  opening.absarc(0, y, r, PI, 0, true); opening.lineTo(r, 0);
  b.geo('lacquer', new T.ShapeGeometry(opening, 22), tr(0, 0, .19), '#241917');
  for (const s of [-1, 1]) {
    b.box('ashlar', tr(s * 4.98, y/2, .275), .41, y/2, .32, trim, { ch: .09 });
    b.box('ashlar', tr(s * 5, y, .335), .6, .26, .45, '#ad8861');
    for (let j = 0; j < 3; j++) b.box('ashlar', tr(s * 4.98, 1.35 * (j + 1), .279), .42, .047, .32, '#443326');
  }
  for (let j = 0; j < 19; j++) {
    const a = (j + .5) * PI / 19;
    b.box('ashlar', off(id, Math.cos(a) * 5, y + Math.sin(a) * 5, .27, 0, 0, a), j===9?.64:.41, .392, .4, j===9?'#d3ad79':trim);
  }
  for (let j = -6; j <= 6; j++) {
    const x = j * .695;
    const h = y + Math.sqrt(r * r - x * x);
    b.cyl('bronze', tr(x, h/2, .398), .058, .058, h, black, 7);
  }
  for (const h of [2.5, 5.4, 7.95]) b.box('bronze', tr(0, h, .4), h > 7 ? 4.2 : r, .083, .092, '#7d5330');
  for (const x of [-7.5, 7.5]) {
    b.cyl('bronze', tr(x, 3.88, .65), .51, .36, .22, '#7f532e');
    b.cyl('lumen', tr(x, 4.48, .65), .33, .39, 1.04, '#ffb05e');
    b.cyl('bronze', tr(x, 5.17, .65), .58, .15, .4, bronze);
    for (let j = 0; j < 6; j++) b.cyl('bronze', tr(x + .39*Math.sin(j*PI/3),4.5,.65 + .39*Math.cos(j*PI/3)), .04,.04,1.2, black, 6);
  }
}

function halo(points) {
  const geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uScale: { value: 600 }, uLamp: { value: 1 } },
    vertexShader: `
      uniform float uScale;
      varying float alpha;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        alpha=1.-smoothstep(23.,125.,-p.z);
        gl_PointSize=clamp(7.2*uScale/max(1.,-p.z),2.,340.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying float alpha;
      uniform float uLamp;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float k=pow(max(0.,1.-d),3.)*.36;
        gl_FragColor=vec4(1.,.52,.18, k*alpha*uLamp);
      }`,
  });
  return new T.Points(geometry, mat);
}

export function makeVault(o) {
  const span = new MB(), col = new MB(), border = new MB();
  const distant = new MB();
  vault(span); vault(distant, true); pier(col); endWall(border);
  const centers = [], columns = [], walls = [], lights = [];
  for (let i = -NX; i <= NX; i++) for (let j = -NZ; j <= NZ; j++) {
    const x = i * BAY, z = j * BAY;
    centers.push(tr(x, 0, z));
    lights.push(x, 12.42, z);
    if (i < NX && j < NZ) columns.push(tr(x + HALF, 0, z + HALF));
  }
  for (const s of [-1, 1]) {
    for (let i = -NX; i <= NX; i++)
      walls.push(mat4(new V(i * BAY, 0, ZMAX * s), s === 1 ? PI : 0));
    for (let j = -NZ; j <= NZ; j++)
      walls.push(mat4(new V(XMAX * s, 0, j * BAY), -s * PI/2));
  }
  repeated(o, span, centers, false, 'near');
  repeated(o, distant, centers, false, 'far');
  repeated(o, col, columns, true);
  repeated(o, border, walls);
  const glow = halo(lights);
  o.add(glow);
  return glow;
}
