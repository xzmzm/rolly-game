// The star. One skinned skin, procedural animation, shell fur, springy ears, tail and scarf.
import * as T from 'three';
import { geo, patch, mats, tex, GU, NOISE, col } from './core.js';
const V = T.Vector3, Q = T.Quaternion, { lerp, clamp, smoothstep: sst } = T.MathUtils, R = .8;
const v = (x, y, z) => new V(x, y, z), X = v(1, 0, 0), UP = v(0, 1, 0);
const J = { hips: v(0, .34, .03), chest: v(0, .56, .01), head: v(0, .8, 0), earL: v(-.24, 1.2, .03), earR: v(.24, 1.2, .03), armUL: v(-.15, .655, -.02), armLL: v(-.3, .555, -.05), armUR: v(.15, .655, -.02), armLR: v(.3, .555, -.05), legUL: v(-.135, .28, .02), legLL: v(-.17, .17, -.06), footL: v(-.165, .07, .04), legUR: v(.135, .28, .02), legLR: v(.17, .17, -.06), footR: v(.165, .07, .04) };
const PAR = { chest: 'hips', head: 'chest', earL: 'head', earR: 'head', armUL: 'chest', armLL: 'armUL', armUR: 'chest', armLR: 'armUR', legUL: 'hips', legLL: 'legUL', footL: 'legLL', legUR: 'hips', legLR: 'legUR', footR: 'legLR' };
const NAMES = Object.keys(J), HAND = { L: v(-.418, .4, -.137), R: v(.418, .4, -.137) };
const surf = (z, r = R) => Math.sqrt(Math.max(0, r * r - z * z)) - r;
export const blank = () => ({ hy: 0, hz: 0, hp: 0, cp: 0, np: 0, ny: 0, nr: 0, tw: 0, ro: 0, lx: -.46, ly: .5, lz: -.12, rx: .46, ry: .5, rz: -.12, flx: -.15, fly: 0, flz: 0, frx: .15, fry: 0, frz: 0, fp: 0, ear: 0, tail: .3 });

export const WHEELS = [
  { id: 'gouda', name: 'Gouda', need: 0, rind: '#eda52c', hot: '#c8741a', pit: '#b5651a', band: '#ffffff' },
  { id: 'edam', name: 'Edam', need: 3, rind: '#c5281d', hot: '#8f150f', pit: '#f3c257', band: '#ffe2c4' },
  { id: 'brie', name: 'Brie', need: 6, rind: '#f4ead6', hot: '#d9c6a4', pit: '#f0c878', band: '#f2e6ff' },
  { id: 'blue', name: 'Roquefort', need: 9, rind: '#dfe0d2', hot: '#9fb0b0', pit: '#2f5f8a', band: '#a9cfff' },
  { id: 'mint', name: 'Sage Derby', need: 12, rind: '#9cc07a', hot: '#5f8f4d', pit: '#3f6f3b', band: '#e6ffd0' },
  { id: 'gold', name: 'The Big Cheese', need: 16, rind: '#ffd24a', hot: '#ff9d1a', pit: '#c56a08', band: '#ffe08a', metal: 1 },
];

export class Wheel {
  constructor() {
    this.o = new T.Group(); this.g = geo('wheel'); this.raw = this.g.attributes.color.array.slice(); this.mat = patch(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .46, clearcoat: .3, clearcoatRoughness: .35 }), { key: 'whl', fHead: NOISE, fEmit: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.08, .04, .01);' });
    const m = new T.Mesh(this.g, this.mat); m.castShadow = m.receiveShadow = true; this.o.add(m);
    this.band = patch(new T.MeshStandardMaterial({ map: tex.band, roughness: .55 })); const b = new T.CylinderGeometry(R + .002, R + .002, .335, 96, 1, true); const bm = new T.Mesh(b, this.band); bm.rotation.z = Math.PI / 2; bm.receiveShadow = true; this.o.add(bm);
    for (const s of [-1, 1]) { const g = new T.CircleGeometry(.17, 32), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (.03 + u.getX(i) * .94) / 4, (.03 + u.getY(i) * .94) / 2); const d = new T.Mesh(g, mats.decal); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(u.count * 3).fill(1), 3)); d.position.x = s * .335; d.rotation.y = s * Math.PI / 2; this.o.add(d); }
    this.skin(0);
  }
  skin(i) { const w = WHEELS[i], a = col(w.rind), h = col(w.hot), p = col(w.pit), C = this.g.attributes.color, r = this.raw, c = new T.Color(); for (let k = 0; k < C.count; k++) { const ao = r[k * 3 + 2] / .8, pit = Math.min(1, r[k * 3] ** .5 / Math.sqrt(Math.max(.2, ao))), n = Math.sqrt(r[k * 3 + 1]); c.copy(a).lerp(h, n * .75).lerp(p, clamp(pit, 0, 1)); const q = .35 + .65 * ao; C.setXYZ(k, c.r * q, c.g * q, c.b * q); } C.needsUpdate = true; this.band.color.set(w.band); this.mat.metalness = w.metal ? .75 : 0; this.mat.roughness = w.metal ? .24 : .46; }
}

export class Strand { // springy chain rendered as tube or ribbon
  constructor(n, len, width, mat, ribbon) {
    this.n = n; this.l = len / (n - 1); this.p = Array.from({ length: n }, () => v(0, 0, 0)); this.w = width; this.rib = ribbon; this.k = ribbon ? 4 : 7; this.fresh = true;
    const g = new T.BufferGeometry(), c = n * this.k; g.setAttribute('position', new T.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(c * 3), 3)); const uv = new Float32Array(c * 2), ix = []; for (let i = 0; i < n; i++) for (let j = 0; j < this.k; j++) { uv[(i * this.k + j) * 2] = j / (this.k - 1); uv[(i * this.k + j) * 2 + 1] = i / (n - 1); if (i) { const a = (i - 1) * this.k + j, b = (i - 1) * this.k + (j + 1) % this.k; ix.push(a, b, b + this.k, a, b + this.k, a + this.k); } }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix); this.m = new T.Mesh(g, mat); this.m.frustumCulled = false; this.m.castShadow = true; this.m.receiveShadow = true; this.t = v(0, 0, 0); this.side = v(1, 0, 0);
  }
  step(root, dir, side, dt, stiff, floor) { // dir(i, out) gives the rest direction of segment i
    const p = this.p; if (this.fresh || p[0].distanceToSquared(root) > 9) { p.forEach((q, i) => i ? q.copy(p[i - 1]).addScaledVector(dir(i, this.t), this.l) : q.copy(root)); this.fresh = false; }
    p[0].copy(root); for (let i = 1; i < this.n; i++) { dir(i, this.t).multiplyScalar(this.l).add(p[i - 1]); p[i].lerp(this.t, 1 - Math.exp(-stiff * (1 - i / this.n * .55) * dt)); this.t.subVectors(p[i], p[i - 1]); p[i].copy(p[i - 1]).addScaledVector(this.t, this.l / (this.t.length() || 1)); }
    const P = this.m.geometry.attributes.position, N = this.m.geometry.attributes.normal, a = v(0, 0, 0), b = v(0, 0, 0), d = v(0, 0, 0);
    for (let i = 0; i < this.n; i++) { d.subVectors(p[Math.min(this.n - 1, i + 1)], p[Math.max(0, i - 1)]).normalize(); a.copy(side).addScaledVector(d, -side.dot(d)).normalize(); b.crossVectors(d, a);
      for (let j = 0; j < this.k; j++) { const q = i * this.k + j; let x, y; const f = i / (this.n - 1); if (this.rib) { x = (j === 0 || j === 3 ? -1 : 1) * this.w * (.8 + .35 * f); y = (j < 2 ? 1 : -1) * .012; } else { const an = j / this.k * 6.2832, r = this.w * (1 - f * .72); x = Math.cos(an) * r; y = Math.sin(an) * r; }
        P.setXYZ(q, p[i].x + a.x * x + b.x * y, p[i].y + a.y * x + b.y * y, p[i].z + a.z * x + b.z * y); const nl = this.rib ? 0 : 1; N.setXYZ(q, a.x * x * nl + b.x * y, a.y * x * nl + b.y * y, a.z * x * nl + b.z * y); } }
    P.needsUpdate = N.needsUpdate = true;
  }
}

// the cellar mouse wears a sandy coat; pink stays pink, only darker
const TAN = '\n#ifdef RIDER\n{ float pk_ = clamp((diffuseColor.g / max(diffuseColor.r, .001) - .60) * 3.6, 0., 1.); diffuseColor.rgb *= mix(vec3(.42, .44, .50), vec3(.47, .335, .215), pk_); }\n{ float fl_ = uFlush * smoothstep(.76, .90, vB.y); diffuseColor.rgb *= mix(vec3(1.), vec3(1.22, .33, .29), fl_); }\n#endif\n'; // uFlush: the head going red with effort, cellar only
const EYE = `
#ifdef RIDER
#define HL_ .09
#else
#define HL_ 0.
#endif
varying vec3 vE; uniform float uMood; uniform vec2 uLook;`;
export class Mouse {
  coat(full) { this.shells.forEach((m, i) => m.visible = full || i % 2 === 0); } // from the chase camera every other fur layer is plenty
  constructor(scene, shells = 11) {
    this.root = new T.Group(); this.flip = new T.Group(); this.body = new T.Group(); this.root.add(this.flip); this.flip.add(this.body);
    const g = geo('mouse'), bones = {}; for (const n of NAMES) { const b = bones[n] = new T.Bone(); b.name = n; }
    for (const n of NAMES) { const p = PAR[n]; if (p) { bones[p].add(bones[n]); bones[n].position.subVectors(J[n], J[p]); } else bones[n].position.copy(J[n]); }
    this.b = bones; this.body.add(bones.hips); this.body.updateMatrixWorld(true); const sk = this.sk = new T.Skeleton(NAMES.map((n) => bones[n]), NAMES.map((n) => new T.Matrix4().makeTranslation(J[n].clone().negate())));
    const add = (mat, sh) => { const m = new T.SkinnedMesh(g, mat); m.bind(sk, new T.Matrix4()); m.frustumCulled = false; m.castShadow = sh; m.receiveShadow = true; this.body.add(m); return m; };
    this.fz = { value: v(0, -.3, 0) }; this.flush = { value: 0 }; this.curl = 0; const rim = 'float fr_ = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); outgoingLight += diffuseColor.rgb * uRim * fr_ * .5;';
    this.skin = add(patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), { key: 'mskin', uniforms: { uFlush: this.flush }, vHead: 'varying vec3 vB;', vBody: 'vB = position;', fHead: 'varying vec3 vB; uniform vec3 uRim; uniform float uFlush;', fColor: TAN, fEmit: 'totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * vec3(.10, .055, .045);', fEnd: rim }), true); this.shells = [];
    for (let i = 1; i <= shells; i++) { const h = i / shells, m = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, alphaToCoverage: true }), { key: 'fur', uniforms: { uH: { value: h }, uW: this.fz, uFlush: this.flush }, vHead: 'attribute float aFur; varying float vF; varying vec3 vB; uniform float uH; uniform vec3 uW;', vBody: 'vF = aFur; vB = position; transformed += (normal * uH + uW * uH * uH * .8) * .036 * aFur;', fHead: 'varying float vF; varying vec3 vB; uniform float uH, uFlush; uniform vec3 uRim; float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
      fColor: 'if (vF < .06) discard; vec3 c_ = vB * 82., i_ = floor(c_); vec3 o_ = vec3(hh(i_), hh(i_ + 7.), hh(i_ + 13.)) * .5 + .25; float d_ = length(fract(c_) - o_), l_ = .35 + .65 * hh(i_ + 3.); float px_ = clamp(length(fwidth(c_)) * .55 - .15, 0., 1.), rad_ = mix(.64 * (1. - uH / l_ * .85), .8 * (1. - uH * .9), px_), aw_ = .06 + fwidth(d_); float al_ = smoothstep(rad_ + aw_, rad_ - aw_, d_) * step(uH, mix(l_, 1., px_)); if (al_ < .04) discard; diffuseColor.rgb *= mix(mix(.86, 1.12, uH), 1.04, px_); ' + TAN, fEmit: 'totalEmissiveRadiance += diffuseColor.rgb * uRim * .13;', fEnd: rim + ' diffuseColor.a = al_;' }); this.shells.push(add(m, false)); }
    // eyes: painted on an ellipsoid in the fragment shader
    this.mood = { value: 0 }; this.look = { value: new T.Vector2() }; this.eyes = [];
    const em = patch(new T.MeshPhysicalMaterial({ roughness: .06, clearcoat: 1, clearcoatRoughness: .03 }), { key: 'eye', uniforms: { uMood: this.mood, uLook: this.look }, vHead: 'varying vec3 vE;', vBody: 'vE = position;', fHead: EYE, fColor: `vec2 e = vE.xy - uLook * .2; float r = length(e); vec3 iris = mix(vec3(.62, .27, .045), vec3(.13, .042, .012), smoothstep(-.35, .55, e.y + .15)); iris *= .75 + .25 * sin(atan(e.y, e.x) * 34.);
#ifdef RIDER
      iris = mix(vec3(.95, .42, .07), vec3(.36, .13, .02), smoothstep(-.35, .6, e.y + .1)) * (.8 + .2 * sin(atan(e.y, e.x) * 34.)); r *= 1.08; r += .06 * (1. - smoothstep(.5, .7, r));
#endif
      vec3 c = mix(iris, vec3(.012, .007, .006), smoothstep(.6, .54, r)); c = mix(c, vec3(.03, .012, .008), smoothstep(.76, .88, r));
      float hl = smoothstep(.245, .205, length((vE.xy - vec2(-.24, .34)) * vec2(1., .9)) + HL_) + smoothstep(.12, .085, length(vE.xy - vec2(.27, -.3)) + HL_ * .5) * .7; c = mix(c, vec3(1.), min(1., hl)); if (uMood > .5) { float a = atan(e.y, e.x), s = sin(r * 21. - a - uTime * 13.); c = mix(vec3(.97, .94, .88), vec3(.09, .04, .03), smoothstep(-.15, .15, s)); } diffuseColor.rgb = c;`, fEmit: 'if (uMood < .5) totalEmissiveRadiance += diffuseColor.rgb * .35;' });
    const lm = this.lidM = patch(new T.MeshStandardMaterial({ color: '#f1ddd0', roughness: .8 })), sg = new T.SphereGeometry(1, 32, 22), lg = new T.SphereGeometry(1.07, 28, 14, 0, 6.2832, 0, 1.62), ink = new T.MeshStandardMaterial({ color: '#2a1614', roughness: .7 });
    for (const s of [-1, 1]) { const e = new T.Group(); e.position.copy(v(s * .158, 1.075, -.287)).sub(J.head); e.rotation.set(-.1, -s * .5, 0, 'YXZ'); e.scale.set(.113, .135, .072); const flipZ = new T.Group(); flipZ.rotation.y = Math.PI; e.add(flipZ); const m = new T.Mesh(sg, em); flipZ.add(m); const lid = new T.Mesh(lg, lm); e.add(lid); const low = new T.Mesh(lg, lm); e.add(low); bones.head.add(e); this.eyes.push({ e, lid, low, s });
      for (let i = 0; i < 3; i++) { const l = new T.Mesh(new T.ConeGeometry(.0085, .066, 5).translate(0, .033, 0), ink); l.position.copy(v(s * (.215 + i * .014), 1.165 - i * .026, -.305 + i * .02)).sub(J.head); l.rotation.set(-.55, 0, -s * (.75 + i * .24)); bones.head.add(l); }
      for (let i = 0; i < 3; i++) { const w = new T.Mesh(new T.CylinderGeometry(.0012, .0036, .34, 4).translate(0, .17, 0), new T.MeshStandardMaterial({ color: '#d8cfc8', roughness: .6 })); w.position.copy(v(s * .13, .935 + (i - 1) * .025, -.36)).sub(J.head); w.rotation.set(0, s * .35, -s * (1.42 + (1 - i) * .2)); bones.head.add(w); } }
    const tm = new T.MeshStandardMaterial({ color: '#fffaf0', roughness: .3 }); for (const s of [-1, 1]) { const t = new T.Mesh(new T.BoxGeometry(.024, .036, .012), tm); t.position.copy(v(s * .0135, .868, -.428)).sub(J.head); t.rotation.x = -.15; bones.head.add(t); }
    // scarf
    this.scM = patch(new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .88 }), { key: 'collar', fRough: 'roughnessFactor = .88;' }); const cg = geo('collar'); const cc = this.collar = new T.Mesh(cg, this.scM); cc.castShadow = cc.receiveShadow = true; cc.position.copy(J.chest).negate(); bones.chest.add(cc);
    const stripe = patch(new T.MeshStandardMaterial({ color: '#d0212f', roughness: .88, side: T.DoubleSide }), { key: 'scarf', vHead: 'varying vec2 vRU;', vBody: 'vRU = uv;', fHead: 'varying vec2 vRU;', fColor: 'float s_ = step(.5, fract(vRU.y * 7.5)) * step(.52, vRU.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .88, .8), s_);' }); this.scarfM = stripe;
    this.sc = [new Strand(8, .62, .062, stripe, true), new Strand(7, .48, .055, stripe, true)]; const tail = patch(new T.MeshStandardMaterial({ color: '#f0948c', roughness: .6 })); this.tl = new Strand(13, 1.02, .034, tail, false); for (const s of [...this.sc, this.tl]) scene.add(s.m);
    this.pose = blank(); this.ph = 0; this.earV = 0; this.earA = 0; this.t = 0; this.blink = 2; this.face = 1; this.gz = 0; this.joy = 0; this.lookT = 0; this.ly = 0;
  }
  visible(x) { this.root.visible = x; for (const s of [...this.sc, this.tl]) s.m.visible = x; }

  // st: { mode, v, vy, air, face, wob, trick, bail, thr, joy }
  update(dt, st) {
    this.t += dt; const t = this.t, sp = Math.abs(st.v), P = blank(); let snap = 13, mood = 0, lid = 0, low = 0;
    const gal = sst(sp, 2.6, 7.5) * (st.face > 0 ? 1 : .35), run = sst(sp, .25, 1.4); this.ph += dt * Math.min(9.2, 1.9 + sp * .52) * 6.2832 * (st.v * st.face < 0 ? -1 : 1) * (run > .02 ? 1 : 0);
    if (st.mode === 'ride') {
      // idle: look about, breathe, shuffle for balance
      if ((this.lookT -= dt) < 0) { this.lookT = 1 + Math.random() * 2.2; this.ly = (Math.random() - .5) * 1.9; } const br = Math.sin(t * 2.6) * .008;
      Object.assign(P, { hy: br, cp: br * 2, ny: this.ly * (1 - run), np: -.04, lz: -.1 + Math.sin(t * 1.7) * .03, ly: .47 + Math.sin(t * 2.3) * .04, ry: .47 + Math.sin(t * 2.3 + 1.5) * .04, flz: .03 + Math.sin(t * 2.3) * .03, frz: .03 - Math.sin(t * 2.3) * .03 });
      const a = this.ph, c = Math.cos(a), s = Math.sin(a), jog = { hy: -.03 + Math.abs(s) * .035, hp: -.22, cp: -.4, np: -.06, tw: c * .16, lx: -.33, ly: .5 + c * .08, lz: -.24 - c * .2, rx: .33, ry: .5 - c * .08, rz: -.24 + c * .2, flz: c * .23, fly: Math.max(0, -s) * .13, frz: -c * .23, fry: Math.max(0, s) * .13, fp: 0, tail: .5, ear: .15, ny: 0, nr: s * .05 };
      const b = a * .92, k = Math.cos(b), q = Math.sin(b), bob = Math.sin(b + .6), gl = { hy: -.1 + bob * .035, hz: .2 + k * .035, hp: -1.0 + bob * .11, cp: -1.22 - bob * .1, np: -.12 + bob * .06, tw: 0, lx: -.17, lz: -.46 - k * .19, ly: .06 + Math.max(0, q) * .15, rx: .17, rz: -.46 - Math.cos(b + .75) * .19, ry: .06 + Math.max(0, Math.sin(b + .75)) * .15, flz: .24 + k * .19, fly: Math.max(0, -q) * .13, frz: .24 + Math.cos(b + .75) * .19, fry: Math.max(0, -Math.sin(b + .75)) * .13, tail: 1, ear: .5, ny: 0, nr: 0 };
      gl.ly += surf(gl.lz); gl.ry += surf(gl.rz); for (const key in jog) P[key] = lerp(P[key], jog[key], run); for (const key in gl) P[key] = lerp(P[key], gl[key], gal * run); snap = lerp(13, 30, run);
      if (st.face < 0 && st.v > 1) Object.assign(P, { np: .12, hp: -.05, cp: .06, lx: -.5, rx: .5, ly: .66 + c * .1, ry: .66 - c * .1 }), low = .25;
      if (st.wob > .05) { const w = Math.min(1, st.wob * 1.6), z = t * 21; P.lx = lerp(P.lx, -.5, w); P.rx = lerp(P.rx, .5, w); P.ly = lerp(P.ly, .72 + Math.sin(z) * .24, w); P.ry = lerp(P.ry, .72 - Math.sin(z) * .24, w); P.lz = lerp(P.lz, -.05 + Math.cos(z) * .2, w); P.rz = lerp(P.rz, -.05 - Math.cos(z) * .2, w); P.hp *= 1 - w * .7; P.cp *= 1 - w * .7; }
      if (st.boost) { low = .42; }
    } else if (st.mode === 'air') {
      const f = sst(-st.vy, -4, 9), z = t * 17; Object.assign(P, { hy: .1 - f * .02, hp: -.35 + f * .25, cp: -.35 + f * .3, np: .1 + f * -.15, lx: -.44, rx: .44, ly: lerp(.86, .8 + Math.sin(z) * .13, f), ry: lerp(.86, .8 - Math.sin(z) * .13, f), lz: -.22, rz: -.22, fly: .1 + f * .03, fry: .1 + f * .03, flz: lerp(.17, .02, f), frz: lerp(-.06, .02, f), tail: .8 - f * .5, ear: -.15 - f * .55 });
      if (st.trick) Object.assign(P, { hy: .1, hp: -1.05, cp: -1.45, np: -1.05, lx: -.16, rx: .16, ly: .16, ry: .16, lz: -.26, rz: -.26, fly: .18, fry: .18, flz: -.03, frz: -.03, ear: .7 }), snap = 26, low = .3;
    } else if (st.mode === 'bail') { const z = t * 15; Object.assign(P, { hy: -.2, hp: -1.45, cp: -1.5, np: -.75, lx: -.42, rx: .42, ly: .12 + Math.abs(Math.sin(z)) * .05, ry: .12, lz: -.42, rz: -.42, flx: -.26, frx: .26, flz: .42, frz: .42, fly: .06, fry: .06, tail: 0, ear: .3 }); mood = 1; snap = 20; }
    else if (st.mode === 'joy') { const z = Math.abs(Math.sin(t * 7)); Object.assign(P, { hy: z * .2, np: .12, lx: -.4, rx: .4, ly: 1.02 + z * .12, ry: 1.02 + z * .12, lz: -.08, rz: -.08, fly: Math.max(0, z * .2 - .05), fry: Math.max(0, z * .2 - .05), nr: Math.sin(t * 7) * .12, ear: -.2, tail: .9 }); lid = 0; low = .62; }
    else if (st.mode === 'fall') { const z = t * 24; Object.assign(P, { hp: -.2, np: .3, lx: -.44, rx: .44, ly: .9 + Math.sin(z) * .2, ry: .9 - Math.sin(z) * .2, lz: -.1 + Math.cos(z) * .2, rz: -.1 - Math.cos(z) * .2, flz: Math.sin(z) * .2, frz: -Math.sin(z) * .2, fly: .08, fry: .08, ear: -.9, tail: 1 }); }
    this.apply(P, snap, mood, lid, low, st, dt);
  }
  // ease into a pose, then ears, blinking and expression
  apply(P, snap, mood, lid, low, st, dt) {
    const t = this.t, sp = Math.abs(st.v);
    const k = 1 - Math.exp(-snap * dt), C = this.pose; for (const key in P) C[key] += (P[key] - C[key]) * k; C.ny += (st.lookYaw || 0) * k; this.solve(C);
    // ears: springs driven by vertical speed and wind
    const et = C.ear + clamp(-st.vy * .035, -.6, .6) + sp * .012; this.earV += ((et - this.earA) * 210 - this.earV * 13) * dt; this.earA += this.earV * dt; const ea = clamp(this.earA, -1, 1.15);
    this.b.earL.rotation.set(ea * .75, ea * .35, ea * .3); this.b.earR.rotation.set(ea * .75, -ea * .35, -ea * .3);
    // blink and expression
    this.blink -= dt; if (this.blink < 0) this.blink = 1.4 + Math.random() * 3.4; const bl = this.blink < .13 ? Math.sin(this.blink / .13 * Math.PI) : 0; if (mood) { lid = 0; low = 0; }
    this.mood.value = mood; this.look.value.set(clamp(-C.ny * .5 + (st.steer || 0) * .5, -1, 1), .05); this.lv = lerp(this.lv ?? 0, lid, .25); this.lw = lerp(this.lw ?? 0, low, .25);
    for (const e of this.eyes) { e.lid.rotation.x = lerp(1.12 + (this.wide || 0), -1.62, Math.max(bl, this.lv)); e.low.rotation.x = Math.PI + lerp(-1.16 - (this.wide || 0), 1.25, this.lw); e.e.scale.y = .135 * (st.mode === 'fall' ? 1.16 : 1); }
  }
  solve(C) {
    const q = (x, y, z) => new Q().setFromEuler(new T.Euler(x, y, z, 'YXZ')), b = this.b, H = q(C.hp, C.tw * -.6, C.ro), K = q(C.cp, C.tw, C.ro * .6), N = q(C.np, C.ny, C.nr), inv = (a) => a.clone().invert();
    const hp = v(0, J.hips.y + C.hy, J.hips.z + C.hz); b.hips.position.copy(hp); b.hips.quaternion.copy(H); b.chest.quaternion.copy(inv(H).multiply(K)); b.head.quaternion.copy(inv(K).multiply(N)); const cp = v(0, 0, 0).subVectors(J.chest, J.hips).applyQuaternion(H).add(hp);
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? -1 : 1, l = s === 'L' ? 'l' : 'r', sh = v(0, 0, 0).subVectors(J['armU' + s], J.chest).applyQuaternion(K).add(cp); const [a, e] = ik(sh, v(C[l + 'x'], C[l + 'y'], C[l + 'z']), J['armU' + s], J['armL' + s], HAND[s], v(sg * .7, -.25, .6)); b['armU' + s].quaternion.copy(inv(K).multiply(a)); b['armL' + s].quaternion.copy(inv(a).multiply(e));
      const lh = v(0, 0, 0).subVectors(J['legU' + s], J.hips).applyQuaternion(H).add(hp), fx = C['f' + l + 'x'], fz = C['f' + l + 'z'], rr = this.R ?? R, fy = C['f' + l + 'y'] + surf(fz, rr), pitch = Math.asin(clamp(fz / rr, -1, 1)) + fy * -1.2 + C.fp; const [c, d] = ik(lh, v(fx, fy + .07, fz + .04), J['legU' + s], J['legL' + s], J['foot' + s], v(sg * .5, .1, -1)); b['legU' + s].quaternion.copy(inv(H).multiply(c)); b['legL' + s].quaternion.copy(inv(c).multiply(d)); b['foot' + s].quaternion.copy(inv(d).multiply(q(pitch, -sg * .16, 0)));
    }
  }
  // after root matrices are final: world-space strands
  trail(dt, vel, hidden) {
    this.body.updateWorldMatrix(true, true); const h = this.b.hips, c = this.b.chest, qw = new Q(), hq = h.getWorldQuaternion(new Q()), rq = this.body.getWorldQuaternion(qw), side = v(1, 0, 0).applyQuaternion(rq), wind = vel.clone().multiplyScalar(-.045), t = this.t, sc = this.root.scale.x;
    const root = h.localToWorld(v(0, .29, .27).sub(J.hips)), T_ = this.pose.tail, cl = v(0, 0, 0); if (this.curl > .01 && !this.tl.fresh) { cl.subVectors(root, this.tl.p[0]); if (cl.length() < 1) for (const q of this.tl.p) q.addScaledVector(cl, this.curl); } this.tl.step(root, (i, o) => { const f = i / 12; o.set(Math.sin(t * 3.1 - i * .55) * .22 * (.4 + f), lerp(-.35, .2, Math.min(1, f * 2)) + T_ * (.35 + 1.5 * f * (1.35 - f)), 1 - f * .5 - T_ * .35).applyQuaternion(f < .3 ? hq : rq).addScaledVector(wind, .12); if (this.curl > .01) { const a = 1.45 + 4.7 * f ** 1.15; o.normalize().lerp(cl.set(Math.cos(a), Math.sin(a), .3 - f * .5).applyQuaternion(rq), this.curl); } return o.normalize(); }, side, dt, 24);
    const cw = (x, y, z) => c.localToWorld(v(x, y, z).sub(J.chest)), spd = Math.min(1, vel.length() / 10); for (const [i, s] of this.sc.entries()) s.step(cw(-.1 - i * .035, .735 - i * .02, .225), (k, o) => { const f = k / 7; o.set((i ? -.3 : .12) + Math.sin(t * (4 + spd * 12) - k * 1.1 + i * 2) * (.1 + spd * .5), lerp(-1, .12 + Math.sin(t * 13 - k * 1.3 + i) * .55, spd * .85), k < 2 ? .75 : .22 + spd).applyQuaternion(rq).addScaledVector(wind, .5); return o.normalize(); }, side, dt, 17);
  }
}
const _o = v(0, 0, 0);
export function ik(S, Tg, j0, j1, j2, pole) {
  const d1 = v(0, 0, 0).subVectors(j1, j0), d2 = v(0, 0, 0).subVectors(j2, j1), a = d1.length(), b = d2.length(), t = v(0, 0, 0).subVectors(Tg, S); let L = clamp(t.length(), Math.abs(a - b) + .02, a + b - .002); t.normalize();
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)), p = pole.addScaledVector(t, -pole.dot(t)).normalize(), e = v(0, 0, 0).copy(t).multiplyScalar(x).addScaledVector(p, h), f = t.multiplyScalar(L).sub(e);
  return [new Q().setFromUnitVectors(d1.normalize(), e.clone().normalize()), new Q().setFromUnitVectors(d2.normalize(), f.normalize())];
}
