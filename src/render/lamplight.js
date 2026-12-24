// Light for the cellar. A lamp hangs in every bay, so each pixel only ever asks
// its four nearest lamps. Shadows of everything that stands still are drawn once
// into one big atlas; the rider gets four small shadow maps of its own per frame.
import * as T from 'three';
import { H } from '../sim/hall.js';
const V = T.Vector3, hash = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
export const NI = H.NX, NJ = H.NZ + 2, TH = 1.75, NEAR = .3, FAR = 13; // two extra rows hold the lamps of the entrance tunnel
const TILE = 320, RT = 512;

export const LAMPS = []; for (let j = -2; j < H.NZ; j++) for (let i = 0; i < NI; i++) {
  const n = (j + 2) * NI + i, h = hash(n), wall = j < 0; let p = new V(-54 + 9 * i, H.LAMP, -4.5 - 9 * j), I = .74 + .5 * h; if (hash(n + 500) < .12) I *= .3; if (i === 6 && j < 3) I = 1.05;
  if (wall) { I = 0; if (i === 6) { p = j === -1 ? new V(-H.TW + .62, 2.35, 3.4) : new V(H.TW - .62, 2.35, 12.6); I = j === -1 ? .20 : .17; } }
  LAMPS.push({ p, I, i, j, wall });
}
const table = () => { const t = new T.DataTexture(new Float32Array(LAMPS.flatMap((l) => [l.p.x, l.p.y, l.p.z, l.I])), NI, NJ, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; };
export const HU = {
  uLamp: { value: table() }, uSA: { value: null }, uRA: { value: null }, uRM: { value: [0, 1, 2, 3].map(() => new T.Matrix4()) }, uRC: { value: new T.Vector2(-9, -9) }, uFast: { value: 0 }, // 1 while the floor's mirror is drawn
  uLI: { value: new V(1, .735, .46).multiplyScalar(190) }, uAmb: { value: new V(.27, .185, .112) }, uHaze: { value: new T.Vector4(.040, .0255, .0145, .0120) },
};
export const HALL_F = `#include <common>
varying vec3 vWP; uniform vec3 uFogCol, uFogSun, uCloudCol, uSunDir, uLI, uAmb; uniform vec4 uHaze; uniform float uFogD, uCloudY, uTime; uniform highp sampler2D uLamp; uniform highp sampler2DShadow uSA, uRA; uniform mat4 uRM[4]; uniform vec2 uRC; uniform float uFast;
float hLoc = 0.; bool hF = false; // hF: far off or only a reflection, so one shadow tap will do
vec3 airlight(vec3 c) { float l = distance(vWP, cameraPosition), f = 1. - exp(-l * uHaze.w); return mix(c, uHaze.rgb * (.6 + .5 * smoothstep(0., 7., vWP.y)), f); }
float hStat(vec2 ij, vec3 L, vec3 P, vec3 N) { // what stands between this lamp and here
  vec3 d = P + N * .07 - L; float z = -d.y; if (z < .4) return 1.; vec2 q = vec2(d.x, -d.z) / (z * ${TH.toFixed(3)}); float m = max(abs(q.x), abs(q.y)); if (m > .97) return 1.;
  float ref = ${(FAR / (FAR - NEAR)).toFixed(6)} * (1. - ${NEAR.toFixed(3)} / z) - .00022; vec2 S = vec2(${NI}., ${NJ}.), uv = (vec2(ij.x, ij.y + 2.) + q * .5 + .5) / S, e = 1.05 / (S * ${TILE}.);
#ifndef RIDER
  if (hF)
#endif
    return mix(texture(uSA, vec3(uv, ref)), 1., smoothstep(.86, .97, m));
#ifndef RIDER
  float s = texture(uSA, vec3(uv + e * vec2(-1.3, -.5), ref)) + texture(uSA, vec3(uv + e * vec2(.5, -1.3), ref)) + texture(uSA, vec3(uv + e * vec2(1.3, .5), ref)) + texture(uSA, vec3(uv + e * vec2(-.5, 1.3), ref));
  return mix(s * .25, 1., smoothstep(.86, .97, m));
#endif
}
float hRide(vec2 ij, vec3 P, vec3 N) { // and the mouse
  vec2 a = ij - uRC; if (a.x < -.5 || a.x > 1.5 || a.y < -.5 || a.y > 1.5) return 1.; int k = int(a.x + .5) + 2 * int(a.y + .5); vec4 q = uRM[k] * vec4(P + N * .025, 1.); if (q.w < .1) return 1.; vec3 s = q.xyz / q.w; float m = max(abs(s.x), abs(s.y)); if (m > .97 || s.z > 1.) return 1.;
  vec2 uv = (vec2(k & 1, k >> 1) + s.xy * .5 + .5) * .5; float ref = s.z * .5 + .5 - .0006, e = 2.3 / ${RT * 2}., v = 0.; for (int i = 0; i < 6; i++) { float t = float(i) * 2.39996 + .4, r = sqrt((float(i) + .5) / 6.); v += texture(uRA, vec3(uv + vec2(cos(t), sin(t)) * r * e, ref)); } return v / 6.; }`;
// goes after <lights_fragment_begin>, where three has directLight and irradiance ready
export const HALL_L = `
{ vec3 hN = inverseTransformDirection(geometryNormal, viewMatrix); vec2 g_ = vec2((vWP.x + 54.) / 9., (-vWP.z - 4.5) / 9.), b_ = floor(g_); hF = uFast > .5 || dot(vWP - cameraPosition, vWP - cameraPosition) > 480.;
  for (int k = 0; k < 4; k++) { vec2 ij = b_ + vec2(k & 1, k >> 1); if (ij.x < 0. || ij.x > ${NI - 1}. || ij.y < -2. || ij.y > ${NJ - 3}.) continue; vec4 L = texelFetch(uLamp, ivec2(ij.x, ij.y + 2.), 0); if (L.w <= 0.) continue;
    vec2 t = g_ - ij; t = max(vec2(0.), 1. - t * t); float w = t.x * t.x * t.y * t.y * L.w; if (ij.y < -.5) w *= smoothstep(-5., 1., vWP.z); else w *= 1. - smoothstep(.0, 7., vWP.z); if (w < .004) continue; hLoc += w;
    vec3 D = L.xyz - vWP; float d2 = dot(D, D); D /= sqrt(d2); float pr = D.y > 0. ? mix(.5, 1., D.y) : .34 + .3 * smoothstep(0., -1., D.y); if (ij.y < -.5) pr = 1.; float nl = dot(D, hN);
    
#ifdef RIDER
    irradiance += uLI * w * pr / (d2 + 4.5) * (nl * .5 + .5) * (nl * .5 + .5) * .13;
#else
    irradiance += uLI * w * pr / (d2 + 4.5) * (nl * .5 + .5) * (1.25 - hN.y) * .085; // light the floor throws back at upright things
#endif
    float vis = nl > -.15 ? (ij.y < -.5 ? 1. : hStat(ij, L.xyz, vWP, hN)) * (hF ? 1. : hRide(ij, vWP, hN)) : 0.; if (vis <= 0.) continue;
    directLight.color = uLI * w * pr * vis / (d2 + 4.5); directLight.direction = normalize((viewMatrix * vec4(D, 0.)).xyz); directLight.visible = true;
    if (uFast > .5) { reflectedLight.directDiffuse += max(nl, 0.) * directLight.color * BRDF_Lambert(material.diffuseColor); continue; }
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
  irradiance += uAmb * (.22 + 1.05 * min(hLoc, 1.2)) * mix(vec3(.72, .56, .44), vec3(1.05, 1.05, 1.1), hN.y * .5 + .5);
#ifdef RIDER
  irradiance += uAmb * vec3(.80, .74, .66) * (.5 + .5 * dot(hN, normalize(cameraPosition - vWP + vec3(0., 1.5, 0.)))) * (.45 + .9 * min(hLoc, 1.2)); // a little help so the star always reads
#endif
}`;

const depthOnly = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false });
function shadowTarget(w, h) {
  const rt = new T.WebGLRenderTarget(w, h, { format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), d = new T.DepthTexture(w, h, T.UnsignedShortType);
  d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; rt.depthTexture = d; rt.scissorTest = true; return rt;
}
const tile = (R, rt, x, y, s, scene, cam) => { rt.viewport.set(x * s, y * s, s, s); rt.scissor.set(x * s, y * s, s, s); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); };
export const CAST = 1, RIDER = 2; // layers: still things that throw shadows, and the rider
export function bakeShadows(R, scene) {
  const rt = shadowTarget(NI * TILE, NJ * TILE), c = new T.PerspectiveCamera(T.MathUtils.radToDeg(Math.atan(TH)) * 2, 1, NEAR, FAR), old = scene.overrideMaterial; c.layers.set(CAST); c.up.set(0, 0, -1); scene.overrideMaterial = depthOnly;
  for (const l of LAMPS) { if (!l.I) { rt.viewport.set(l.i * TILE, (l.j + 2) * TILE, TILE, TILE); rt.scissor.copy(rt.viewport); R.setRenderTarget(rt); R.clear(); continue; } c.position.copy(l.p); c.lookAt(l.p.x, l.p.y - 1, l.p.z); c.updateMatrixWorld(); tile(R, rt, l.i, l.j + 2, TILE, scene, c); }
  R.setRenderTarget(null); scene.overrideMaterial = old; HU.uSA.value = rt.depthTexture; return rt;
}
export class RiderShadow {
  constructor() { this.rt = shadowTarget(RT * 2, RT * 2); HU.uRA.value = this.rt.depthTexture; this.c = [0, 1, 2, 3].map(() => { const c = new T.PerspectiveCamera(30, 1, .5, 20); c.layers.set(RIDER); return c; }); this.far = new T.PerspectiveCamera(1, 1, .1, .2); this.far.layers.set(31); }
  render(R, scene, at, rad) {
    const gx = Math.floor((at.x + 54) / 9), gy = Math.floor((-at.z - 4.5) / 9), old = scene.overrideMaterial; HU.uRC.value.set(gx, gy); scene.overrideMaterial = depthOnly;
    this.c.forEach((c, k) => {
      const i = gx + (k & 1), j = gy + (k >> 1), l = i >= 0 && i < NI && j >= -2 && j < H.NZ ? LAMPS[(j + 2) * NI + i] : null; if (!l || !l.I) { HU.uRM.value[k].set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); return; }
      const d = l.p.distanceTo(at); c.position.copy(l.p); c.up.set(0, Math.abs(l.p.y - at.y) > d * .98 ? 0 : 1, Math.abs(l.p.y - at.y) > d * .98 ? -1 : 0); c.lookAt(at); c.fov = T.MathUtils.radToDeg(Math.asin(Math.min(.95, rad / d))) * 2; c.near = Math.max(.15, d - rad * 1.1); c.far = d + 9; c.updateProjectionMatrix(); c.updateMatrixWorld();
      HU.uRM.value[k].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); tile(R, this.rt, k & 1, k >> 1, RT, scene, c);
    }); R.setRenderTarget(null); scene.overrideMaterial = old;
  }
}
