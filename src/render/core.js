// Shared uniforms, GPU-baked textures, patched materials and mesh decoding.
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buf, HEAD } from './models.js';
import { HU, HALL_F, HALL_L } from './lamplight.js';
import { HM, HOME_F, HOME_BEGIN, HOME_L } from './homelight.js';

export const col = (h) => new T.Color(h);
export const GU = {
  uTime: { value: 0 }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uFogCol: { value: col('#cdd3dc') }, uFogSun: { value: col('#ffe9c8') }, uFogD: { value: .0042 },
  uCloudY: { value: -30 }, uCloudCol: { value: col('#c9cfdd') }, uRim: { value: col('#ffffff') },
};
const FOG_V = '#include <common>\nvarying vec3 vWP;', FOG_V2 = '#include <project_vertex>\n{ vec4 wp4 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4;\n#endif\n vWP = (modelMatrix * wp4).xyz; }';
const FOG_F = `#include <common>
varying vec3 vWP; uniform vec3 uFogCol, uFogSun, uCloudCol, uSunDir; uniform float uFogD, uCloudY, uTime;
vec3 airlight(vec3 c) { vec3 d = vWP - cameraPosition; float l = length(d); d /= l; float f = 1. - exp(-pow(l * uFogD, 1.25));
  vec3 fc = mix(uFogCol, uFogSun, pow(max(dot(d, uSunDir), 0.), 8.) * .7); c = mix(c, fc, f); return mix(c, uCloudCol, smoothstep(uCloudY + 12., uCloudY - 1., vWP.y)); }`;
// One pixel that is not a number is enough to turn the whole picture black and white: mirrors, blur and bloom hand it on to everything around it.
// Some graphics cards make them where others do not. Told by its bits, because a driver may drop a check like x != x.
export const SANE = 'vec3 sane(vec3 c) { return (floatBitsToUint(c.r + c.g + c.b) & 0x7fffffffu) > 0x7f800000u ? vec3(0.) : clamp(c, 0., 1000.); }\n';
const UNIT = 'vec3 unit(vec3 v, vec3 o) { float d = dot(v, v); return d > 1e-30 && d < 1e30 ? v * inversesqrt(d) : o; }\n'; // o: what to use when there is no direction
export const mode = { hall: false }; // materials made while this is on are lit by the cellar lamps (true, 'rider') or by the house's windows ('house') instead of the open sky
export function patch(m, o = {}) {
  const home = mode.hall === 'house', hall = !home && mode.hall, rider = hall === 'rider';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, GU, hall ? HU : {}, home ? HM : {}, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', FOG_V + (o.vHead || '')).replace('#include <project_vertex>', FOG_V2);
    if (o.vBody) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vBody);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', (rider ? '#define RIDER\n' : '') + (home ? HOME_F : hall ? HALL_F : FOG_F) + SANE + UNIT + (o.fHead || '')).replace('#include <opaque_fragment>', (o.fEnd || '') + '\n#include <opaque_fragment>\ngl_FragColor.rgb = sane(airlight(gl_FragColor.rgb));');
    if (o.fColor) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.fRough) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.fRough);
    if (o.fNormal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fNormal);
    if (o.fEmit) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.fEmit);
    if (home) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', HOME_BEGIN + HOME_L);
    if (hall) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + HALL_L).replace('#include <lights_fragment_maps>', 'vec3 irr_ = irradiance;\n#include <lights_fragment_maps>\nirradiance = irr_; radiance *= .25 + .9 * min(hLoc, 1.1);\n#ifdef USE_CLEARCOAT\nclearcoatRadiance *= .25 + .9 * min(hLoc, 1.1);\n#endif');
  };
  m.customProgramCacheKey = () => (o.key || 'air') + (home ? '|home' : hall ? '|' + (rider ? 'rider' : 'hall') : ''); return m;
}

// ----------------------------------------------------------------- textures --
export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(h21(a), h21(vec2(b.x, a.y)), f.x), mix(h21(vec2(a.x, b.y)), h21(b), f.x), f.y); }
float fbm(vec2 p, vec2 per){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p, per); p *= 2.; per *= 2.; a *= .5; } return s; }`;
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
let rnd; const quad = new FullScreenQuad();
export function bake(w, h, frag, uniforms = {}, type = T.HalfFloatType) {
  const rt = new T.WebGLRenderTarget(w, h, { type, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8, depthBuffer: false });
  const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + NOISE + frag, uniforms, depthTest: false }); quad.material = m;
  const old = rnd.getRenderTarget(); rnd.setRenderTarget(rt); quad.render(rnd); rnd.setRenderTarget(old); m.dispose(); rt.texture.free = () => rt.dispose(); return rt.texture;
}
const WOOD = `
// four plank variants side by side; tiles vertically
vec3 wood(vec2 uv) { float s = floor(uv.x * 4.), x = fract(uv.x * 4.) - .5, y = uv.y, ph = s * 1.7 + .6;
  float wob = fbm(vec2(uv.x * 12., y * 5.), vec2(64., 5.)) - .5;
  float z = .30 + .26 * sin(6.2832 * y + ph * 2.) + .10 * sin(12.566 * y + ph * 5.) + wob * .16, xc = x + .16 * sin(6.2832 * y + ph) + (s - 1.5) * .12 + wob * .05;
  float r = sqrt(xc * xc * 1.7 + z * z) * (15. + s * 2.) + vn(vec2(uv.x * 40., y * 14.), vec2(160., 14.)) * .22;
  float ring = fract(r), late = smoothstep(.12, .82, ring) * (1. - smoothstep(.86, 1., ring));
  float fib = vn(vec2(uv.x * 620., y * 26.), vec2(620., 26.)) * .6 + vn(vec2(uv.x * 260., y * 9.), vec2(260., 9.)) * .4;
  float pore = smoothstep(.78, .95, vn(vec2(uv.x * 480., y * 60.), vec2(480., 60.))) ;
  return vec3(late, fib, pore); }`;
export const tex = {};
export function initCore(renderer) {
  rnd = renderer;
  tex.wood = bake(2048, 2048, WOOD + `void main(){ vec3 w = wood(vUv); float b = fbm(vUv * vec2(20., 6.), vec2(20., 6.));
    vec3 c = mix(vec3(.62, .375, .185), vec3(.40, .205, .088), w.x * .55); c *= .92 + .13 * w.y; c *= .82 + .36 * b; c *= 1. - w.z * .3; gl_FragColor = vec4(c, 1.); }`);
  const woodH = bake(2048, 2048, WOOD + 'void main(){ vec3 w = wood(vUv); gl_FragColor = vec4(w.x * .55 + w.y * .35 - w.z * .6); }');
  tex.woodN = bake(2048, 2048, 'uniform sampler2D h; void main(){ vec2 e = vec2(1./2048., 0.); float a = texture2D(h, vUv + e).r - texture2D(h, vUv - e).r, b = texture2D(h, vUv + e.yx).r - texture2D(h, vUv - e.yx).r; gl_FragColor = vec4(normalize(vec3(-a * 1.1, -b * 1.1, 1.)) * .5 + .5, 1.); }', { h: { value: woodH } }, T.UnsignedByteType);
  tex.woodR = bake(1024, 1024, WOOD + 'void main(){ vec3 w = wood(vUv); float b = fbm(vUv * vec2(9., 9.), vec2(9.)); gl_FragColor = vec4(1., clamp(.36 + b * .36 + w.x * .1 + w.z * .2, 0., 1.), 0., 1.); }', {}, T.UnsignedByteType);
  // R: large billows, G: medium, B: small, A: wisps
  tex.noise = bake(512, 512, 'void main(){ vec2 p = vUv; float a = fbm(p * 6., vec2(6.)), b = 1. - abs(2. * fbm(p * 11. + 3.3, vec2(11.)) - 1.), c = 1. - abs(2. * fbm(p * 19. + 7.7, vec2(19.)) - 1.), d = fbm(p * vec2(8., 40.), vec2(8., 40.)); gl_FragColor = vec4(a, b, c, d); }');
  tex.atlas = atlas(); tex.band = band(); tex.chev = chevron(); tex.soft = soft();
}
export const canvas = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
export function mouseFace(g, x, y, s, main, inner, eye = '#fff', nose = '#f2b632') {
  const C = (a, b, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, 7); g.fill(); };
  for (const k of [-1, 1]) { C(k * .52, -.42, .4, main); C(k * .52, -.42, .24, inner); }
  g.fillStyle = main; g.beginPath(); g.ellipse(x, y + .22 * s, .56 * s, .54 * s, 0, 0, 7); g.fill();
  for (const k of [-1, 1]) { C(k * .22, .12, .15, eye); C(k * .2, .14, .075, '#2a1a16'); }
  g.fillStyle = nose; g.beginPath(); g.ellipse(x, y + .45 * s, .14 * s, .11 * s, 0, 0, 7); g.fill();
}
function wedge(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round'; g.fillStyle = '#f2a81d'; g.strokeStyle = '#f2a81d'; g.lineWidth = .12;
  g.beginPath(); g.moveTo(-.75, .1); g.lineTo(.7, -.5); g.quadraticCurveTo(.85, -.1, .78, .1); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffd04d'; g.strokeStyle = '#ffd04d'; g.fillRect(-.75, .14, 1.52, .5); g.strokeRect(-.75, .14, 1.52, .5);
  g.fillStyle = '#d98a12'; for (const [a, b, r] of [[-.4, .4, .12], [.1, .32, .09], [.45, .5, .13], [.3, -.12, .1]]) { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); } g.restore();
}
function atlas() { // 4 x 2 cells of 256: face, wedge, paw, checker, hub, red face on dark, stripes
  return canvas(1024, 512, (g) => {
    g.fillStyle = '#f3e7cf'; g.fillRect(0, 0, 1024, 512);
    mouseFace(g, 128, 132, 100, '#d8402a', '#f3e7cf'); wedge(g, 384, 124, 104);
    g.fillStyle = '#2f7fae'; for (const [a, b, r, q] of [[640, 160, 52, 42], [578, 96, 22, 28], [618, 62, 22, 28], [662, 62, 22, 28], [702, 96, 22, 28]]) { g.beginPath(); g.ellipse(a, b, r, q, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) & 1 ? '#2b1c17' : '#fbf3e2'; g.fillRect(768 + i * 32, j * 32, 32, 32); }
    g.fillStyle = '#5a2c17'; g.fillRect(0, 256, 256, 256); g.strokeStyle = '#f0b53c'; g.lineWidth = 9; g.beginPath(); g.arc(128, 384, 112, 0, 7); g.stroke(); mouseFace(g, 128, 380, 74, '#f3c55a', '#5a2c17', '#5a2c17', '#5a2c17');
    g.fillStyle = '#fff'; g.fillRect(256, 256, 256, 256);
  });
}
function band() { return canvas(2048, 256, (g, w, h) => {
  g.fillStyle = '#6b3219'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,190,120' : '30,8,0'},.05)`; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 1 + Math.random() * 3); }
  g.strokeStyle = '#e9a93a'; g.lineWidth = 7; for (const y of [12, h - 12]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = '#f0b850'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '132px "Bowlby One", Impact, sans-serif'; g.letterSpacing = '8px';
  for (let i = 0; i < 3; i++) { const x = (i + .5) * w / 3; g.fillText('ROLLY', x - 60, h / 2 + 6); mouseFace(g, x + 268, h / 2 + 4, 52, '#f0b850', '#6b3219', '#6b3219', '#6b3219'); }
}); }
function chevron() { const t = canvas(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 26; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-10, 118); g.lineTo(64, 44); g.lineTo(138, 118); g.stroke(); }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
function soft() { return canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }, false); }

// --------------------------------------------------------------- baked meshes --
export function geo(name) {
  const h = HEAD[name], g = new T.BufferGeometry(), p = new Int16Array(buf, ...h.p), n = p.length / 3, c = new Uint8Array(buf, ...h.c);
  const P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] / 32767 * h.s;
  const C = new Float32Array(n * 3), F = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) C[i * 3 + k] = (c[i * 4 + k] / 255) ** 2; F[i] = c[i * 4 + 3] / 255; }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, ...h.n), 3, true));
  g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aFur', new T.BufferAttribute(F, 1));
  if (h.j) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(buf, ...h.j), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(buf, ...h.w), 4, true)); }
  g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(buf, ...h.i) : new Uint32Array(buf, ...h.i), 1)); return g;
}

// ----------------------------------------------------------------- materials --
export const mats = {};
export function initMats() {
  mats.wood = patch(new T.MeshStandardMaterial({ map: tex.wood, normalMap: tex.woodN, normalScale: new T.Vector2(.42, .42), roughnessMap: tex.woodR, vertexColors: true, envMapIntensity: .75 }));
  mats.paint = patch(new T.MeshStandardMaterial({ normalMap: tex.woodN, normalScale: new T.Vector2(.22, .22), roughness: .42, vertexColors: true }), { key: 'paint', fHead: NOISE, fColor: 'diffuseColor.rgb *= .88 + .2 * vn(vWP.xz * 3. + vWP.y * 2., vec2(1e4));', fRough: 'roughnessFactor += .25 * vn(vWP.xz * 7. + vWP.y * 5., vec2(1e4)) - .1;' });
  mats.brass = patch(new T.MeshStandardMaterial({ roughness: .24, metalness: 1, vertexColors: true }));
  mats.rope = patch(new T.MeshStandardMaterial({ roughness: .9, vertexColors: true }), { key: 'rope', vHead: 'varying vec2 vRU;', vBody: 'vRU = uv;', fHead: 'varying vec2 vRU;', fColor: 'diffuseColor.rgb *= .72 + .42 * abs(sin(vRU.y * 42. + vRU.x * 6.2832));' });
  mats.decal = patch(new T.MeshStandardMaterial({ map: tex.atlas, roughness: .5, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  mats.bulb = patch(new T.MeshStandardMaterial({ color: '#fff2d0', emissive: '#ffc56a', emissiveIntensity: 1, roughness: .2 }));
  // melted cheese track: pits, slow glossy ripples, travelling glints
  mats.fondue = patch(new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: .3, clearcoat: .8, clearcoatRoughness: .18, vertexColors: true, side: T.DoubleSide }), {
    key: 'fondue', vHead: 'varying vec2 vRU;', vBody: 'vRU = uv;', fHead: 'varying vec2 vRU;' + NOISE + `
    float pit(vec2 p){ vec2 i = floor(p), f = fract(p) - .5; float d = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 o = vec2(a, b); float h = h21(i + o + 9.); if (h < .52) continue; vec2 q = o + (vec2(h21(i + o), h21(i + o + 5.)) - .5) * .6 - f; d = min(d, length(q) - .1 - h * .16); } return d; }`,
    fColor: 'float pd = pit(vRU * vec2(1., .9)); float pm = 1. - smoothstep(-.03, .05, pd); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.92, .62, .3), pm); diffuseColor.rgb *= .92 + .16 * vn(vRU * 2. + 3., vec2(1e4));',
    fNormal: 'float e_ = .03; vec2 gp = vec2(pit(vRU * vec2(1., .9) + vec2(e_, 0.)) - pd, pit(vRU * vec2(1., .9) + vec2(0., e_)) - pd) / e_; float rim = smoothstep(-.09, 0., pd) * (1. - smoothstep(0., .1, pd)); vec3 wv = vec3(dFdx(vWP.x), dFdx(vWP.y), dFdx(vWP.z)); normal = normalize(normal + (cross(dFdy(-vViewPosition), normal) * dFdx(gp.x + gp.y) + cross(normal, dFdx(-vViewPosition)) * dFdy(gp.x + gp.y)) * rim * .0 + vec3(gp * rim * .45, 0.) + vec3(sin(vRU.y * 1.7 - uTime * .9 + sin(vRU.x * 2.)) * .05, cos(vRU.x * 2.3 + uTime * .5) * .05, 0.));',
    fEmit: 'float gl = smoothstep(.93, 1., sin(vRU.y * .42 - uTime * 3.2)) * (1. - pm); totalEmissiveRadiance += vec3(1., .5, .08) * (.13 + .4 * gl);',
  });
  mats.cheese = patch(new T.MeshPhysicalMaterial({ roughness: .42, vertexColors: true, clearcoat: .25, clearcoatRoughness: .4 }), { key: 'chz', fEmit: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.10, .055, .0);' });
  mats.gold = patch(new T.MeshStandardMaterial({ color: '#ffd25a', roughness: .2, metalness: .85, emissive: '#ff9d1c', emissiveIntensity: .35 }));
  mats.pad = patch(new T.MeshStandardMaterial({ color: '#7c1f12', roughness: .4 }), { key: 'pad', uniforms: { uChev: { value: tex.chev } }, vHead: 'varying vec2 vRU;', vBody: 'vRU = uv;', fHead: 'varying vec2 vRU; uniform sampler2D uChev;', fEmit: 'float cv = texture2D(uChev, vec2(vRU.x, vRU.y * 2.4 - uTime * 1.9)).r; float edge = smoothstep(.0, .06, min(min(vRU.x, 1. - vRU.x), min(vRU.y, 1. - vRU.y))); totalEmissiveRadiance += vec3(1., .55, .09) * (cv * 2.3 + (1. - edge) * .8) * edge;' });
}
