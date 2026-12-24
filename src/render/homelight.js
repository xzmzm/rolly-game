// Daylight for the house. The sun is one shadowed light that follows the mouse; where
// it may fall is worked out per pixel by looking back along the ray to see whether it
// came through a window pane. A second, soft light from above gives everything a
// shadow to stand on, and windows and ceiling lamps fill in the rest.
import * as T from 'three';
import { HOUSE, WINDOWS } from '../sim/house.js';
const V = T.Vector3, V4 = T.Vector4, f = (x) => x.toFixed(3);
export const SUN = new V(-.36, .66, -1).normalize(), KEY = new V(.24, 1, .34).normalize();
export const HM = { uWin: { value: WINDOWS.map(([x, y, w, h]) => new V4(x, y, w / 2 - .35, h / 2 - .3)) }, uDark: { value: 0 }, uCat: { value: 1 }, uSee: { value: new V(0, -99, 0) }, uSky: { value: new T.Color('#bcd6f2').multiplyScalar(1.5) }, uLampC: { value: new T.Color('#ffd9a0').multiplyScalar(26) } };
export const HOME_F = `#include <common>
varying vec3 vWP; uniform vec3 uFogCol, uFogSun, uCloudCol, uSunDir, uSee, uSky, uLampC; uniform vec4 uWin[3]; uniform float uFogD, uCloudY, uTime, uDark, uCat;
vec3 airlight(vec3 c) { float l = distance(vWP, cameraPosition); c = mix(c, vec3(.62, .52, .40), 1. - exp(-l * .0021)); return c * mix(vec3(1.), vec3(.46, .60, .98), uDark); }
float sunIn(vec3 p) { // 1 where the sun comes straight through a pane
  if (p.z > ${f(-.4)}) return 0.; float t = p.z - ${f(HOUSE.Z0)}; vec2 h = p.xy + vec2(${f(-SUN.x / SUN.z)}, ${f(-SUN.y / SUN.z)}) * t; if (h.x * p.x < 0.) return 0.; float s = .05 + .016 * t, m = 0.;
  for (int i = 0; i < 3; i++) { vec2 q = h - uWin[i].xy, d = abs(q) - uWin[i].zw; m += smoothstep(s, -s, d.x) * smoothstep(s, -s, d.y) * smoothstep(.13 - s, .13 + s, abs(q.x)) * smoothstep(.12 - s, .12 + s, abs(q.y - .6)); } return m; }
float seeThrough(vec3 p) { // things between camera and mouse go thin
  vec3 ab = uSee - cameraPosition, ap = p - cameraPosition; float L = dot(ab, ab), t = dot(ap, ab) / L; if (t > .93 || t < 0.) return smoothstep(.4, 1.5, length(ap)); return min(smoothstep(.35, 1.35, length(ap - ab * t)), smoothstep(.4, 1.5, length(ap))); }
float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; int b = q.x ^ q.y; return (float(((b & 1) << 3) | ((q.y & 1) << 2) | (b & 2) | ((q.y & 2) >> 1)) + .5) / 16.; }`;
export const HOME_BEGIN = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color *= sunIn(vWP);\n#endif');
export const HOME_L = `
{ vec3 hN = inverseTransformDirection(geometryNormal, viewMatrix), P = vWP, hA = vec3(0.);
  if (P.z < .2) for (int i = 0; i < 3; i++) { vec3 D = vec3(uWin[i].xy, ${f(HOUSE.Z0)}) - P; if (D.x * P.x < 0. && abs(D.x) > abs(P.x) && abs(P.x) > .3 && sign(uWin[i].x) != sign(P.x)) continue; float d2 = dot(D, D); D /= sqrt(d2); hA += uSky * (max(0., dot(D, hN)) + .18) * (.25 - .75 * min(0., D.z)) * uWin[i].z * uWin[i].w * 4. / (d2 + 60.); }
  vec3 L = P.z > 0. ? vec3(clamp(P.x, -26., 26.) * .72, 19., 7.5) : P.x < 0. ? vec3(-22., 19.5, -17.) : vec3(20., 19.5, -14.); vec3 D = L - P; float d2 = dot(D, D); D /= sqrt(d2); float nl = dot(D, hN) * .5 + .5; hA += uLampC * nl * nl * (P.z > 0. ? 1.35 : .8) / (6. + sqrt(d2)) * vec3(1., P.z > 0. ? .94 : .98, P.z > 0. ? .82 : .95);
  hA += vec3(.34, .25, .17) * (.55 - .45 * hN.y); // the floor gives some back
  irradiance += hA * mix(vec3(1.), vec3(.10, .15, .30), uDark);
}`;
export function homeLights(scene) {
  const make = (c, i, dir, size, far, res) => { const l = new T.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(res, res); Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: .5, far }); l.shadow.bias = -.0004; l.shadow.normalBias = .045; l.dir = dir; l.half = size; l.away = far * .5; scene.add(l, l.target); return l; };
  const sun = make('#ffdfae', 7.2, SUN, 19, 90, 2048), key = make('#fff0da', 1.35, KEY, 15, 60, 2048); sun.shadow.radius = 2.2; key.shadow.radius = 5; key.shadow.intensity = .82; const hemi = new T.HemisphereLight('#dfe6ee', '#a98a68', .42); scene.add(hemi);
  const x = new V(), y = new V(), z = new V(), at = new V(), up = new V(0, 1, 0);
  key.shadow.autoUpdate = false; let odd = 0; return { sun, key, hemi, follow(p) { key.shadow.needsUpdate = !!(odd ^= 1); for (const l of [sun, key]) { z.copy(l.dir); x.crossVectors(up, z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); y.crossVectors(z, x); const s = l.half * 2 / l.shadow.mapSize.x, sn = (v) => Math.round(v / s) * s; at.copy(x).multiplyScalar(sn(p.dot(x))).addScaledVector(y, sn(p.dot(y))).addScaledVector(z, p.dot(z)); l.target.position.copy(at); l.position.copy(at).addScaledVector(z, l.away); } } };
}
