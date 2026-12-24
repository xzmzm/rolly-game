// Themes, the raymarched cloud sea, image-based light and the sun.
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GU, NOISE, tex, col, mats } from './core.js';

export const THEMES = {
  hall: { top: '#655451', mid: '#a99287', hor: '#503832', lit: '#edbc8a', shade: '#412636', sun: '#ffe3bc', si: .35, el: 63, az: 38, env: .265, fog: .0078, exp: .84, sat: .96, hall: true },
  morning: { top: '#4f7ea6', mid: '#9fb6c9', hor: '#e9e2dc', lit: '#fbf0ea', shade: '#8294b8', sun: '#ffdcae', si: 4.3, el: 27, az: 128, env: .62, fog: .0021, exp: .9, sat: 1.06 },
  noon: { top: '#2f7fc4', mid: '#7fb9e2', hor: '#dcebf2', lit: '#ffffff', shade: '#8fb0d6', sun: '#fff0d0', si: 4.6, el: 46, az: 140, env: .7, fog: .0018, exp: .92, sat: 1.1 },
  sunset: { top: '#4a5590', mid: '#c98a92', hor: '#ffc78a', lit: '#ffd2ad', shade: '#7c6a9c', sun: '#ffab62', si: 4.6, el: 16, az: 150, env: .62, fog: .0024, exp: .95, sat: 1.1 },
  fondue: { top: '#3a7cb8', mid: '#a5cbd8', hor: '#ffe3b0', lit: '#fff2d8', shade: '#8fa9c6', sun: '#ffe08e', si: 4.4, el: 34, az: 125, env: .72, fog: .0017, exp: .94, sat: 1.1 },
  night: { top: '#0a1230', mid: '#1d2c5c', hor: '#4c5a94', lit: '#7485bd', shade: '#1b2650', sun: '#a9c0ff', si: 1.9, el: 38, az: 205, env: .55, fog: .0028, exp: 1.2, sat: 1.05, night: 1 },
  dawn: { top: '#3f4f8c', mid: '#b594bd', hor: '#ffd3b8', lit: '#ffd9d2', shade: '#8a82b8', sun: '#ffc593', si: 4.1, el: 20, az: 138, env: .64, fog: .0022, exp: .94, sat: 1.08, night: .25 },
};
const FS = `varying vec2 vUv; uniform mat4 uInv; uniform vec3 uCam, uTop, uMid, uHor, uLit, uShade, uSunCol, uSunDir; uniform float uTime, uCloudY, uNight; uniform sampler2D uNoise;` + NOISE + `
float hgt(vec2 p){ float t = uTime * .0011; vec2 pr = mat2(.8, .6, -.6, .8) * p; vec4 a = texture2D(uNoise, p * .00147 + vec2(t, t * .4)), a2 = texture2D(uNoise, pr * .00083 - t * .5), b = texture2D(uNoise, pr * .0041 + vec2(-t * 1.4, t)), c = texture2D(uNoise, p * .0151 + vec2(t * 3., -t));
  return a.r * 26. + a2.r * 22. + b.g * 12. + c.b * 3.8 - 40.; }
vec3 sky(vec3 d){ float h = max(d.y, 0.); vec3 c = mix(uHor, uMid, smoothstep(0., .22, h)); c = mix(c, uTop, smoothstep(.1, .75, h));
  float s = max(dot(d, uSunDir), 0.); c += uSunCol * (pow(s, 9.) * .13 + pow(s, 90.) * .3) * (1. - uNight * .6);
  float ci = texture2D(uNoise, d.xz / (h + .16) * .055 + uTime * .0004).a, cj = texture2D(uNoise, d.zx / (h + .16) * .021).r; c = mix(c, uLit, smoothstep(.46, .8, ci * .55 + cj * .5) * smoothstep(.02, .25, h) * .5 * (1. - uNight * .7));
  if (uNight > .5) { vec2 g = vec2(atan(d.z, d.x) * 60., d.y * 95.); vec2 id = floor(g); float r = h21(id); vec2 o = vec2(h21(id + 3.), h21(id + 7.)) - .5; float st = smoothstep(.12, .0, length(fract(g) - .5 - o * .7)) * step(.86, r); c += st * (.5 + .5 * sin(uTime * (1. + r * 3.) + r * 40.)) * smoothstep(.03, .3, h) * vec3(.9, .95, 1.1);
    vec3 m = uSunDir; vec3 mx = normalize(cross(vec3(0., 1., 0.), m)), my = cross(m, mx); vec2 q = vec2(dot(d, mx), dot(d, my)) / .115; float R = length(q); // the moon is, of course, cheese
    float hole = 1.; for (int i = 0; i < 6; i++) { vec2 hp = vec2(h21(vec2(i, 1.)), h21(vec2(i, 9.))) * 1.5 - .75; hole = min(hole, smoothstep(-.02, .06, length(q - hp) - .1 - .11 * h21(vec2(i, 4.)))); }
    float disc = smoothstep(1., .97, R); c = mix(c, vec3(1.5, 1.2, .62) * (.78 + .3 * sqrt(max(0., 1. - R * R))) * mix(.72, 1., hole), disc) + vec3(.34, .34, .3) * exp(-max(0., R - 1.) * 1.6) * (1. - disc) * .6; }
  else c += uSunCol * smoothstep(.9993, .9997, s) * 9.; return c; }
void main(){
  vec4 f = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(f.xyz / f.w - uCam); vec3 c = sky(d);
  if (d.y < -.002) {
    float t0 = max(0., (uCam.y - uCloudY - 6.) / -d.y), jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 acc = vec3(0.); float A = 0., t = t0, st = max(1.4, t0 * .02);
    if (t0 < 2600.) { t += st * jit;
      for (int i = 0; i < 34; i++) { vec3 p = uCam + d * t; float hh = hgt(p.xz), dep = hh - (p.y - uCloudY);
        if (dep > 0.) { float a = 1. - exp(-dep * .16 * st); float hs = hgt(p.xz + uSunDir.xz * 9.); float lit = clamp(.52 + (hh - hs) * .055, 0., 1.) * smoothstep(-20., 4., hh) ; float amb = smoothstep(-22., 3., hh);
          vec3 cc = mix(uShade * (.62 + .45 * amb), uLit * 1.06, lit * .85 + .1 * amb); acc += (1. - A) * a * cc; A += (1. - A) * a; if (A > .98) break; }
        t += st; st *= 1.085; }
      vec3 fl = mix(uShade, uLit, .55); acc += (1. - A) * fl; vec3 cl = acc; float fg = 1. - exp(-pow(t0 * .00105, 1.35)); vec3 hz = uHor + uSunCol * pow(max(dot(normalize(vec3(d.x, .02, d.z)), uSunDir), 0.), 9.) * .13; c = mix(cl, hz, clamp(fg, 0., 1.)); } else c = uHor;
  }
  gl_FragColor = vec4(c, 1.); }`;

export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.u = { uInv: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uTop: { value: col('#fff') }, uMid: { value: col('#fff') }, uHor: { value: col('#fff') }, uLit: { value: col('#fff') }, uShade: { value: col('#fff') }, uSunCol: { value: col('#fff') }, uSunDir: GU.uSunDir, uTime: GU.uTime, uCloudY: GU.uCloudY, uNight: { value: 0 }, uNoise: { value: tex.noise } };
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }';
    this.q = new FullScreenQuad(new T.ShaderMaterial({ vertexShader: vs, fragmentShader: FS, uniforms: this.u, depthTest: false, depthWrite: false }));
    this.bg = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vUv); }', uniforms: { t: { value: this.rt.texture } }, depthTest: false, depthWrite: false }));
    this.bg.frustumCulled = false; this.bg.renderOrder = -1000; scene.add(this.bg);
    this.sun = new T.DirectionalLight('#fff', 4); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(4096, 4096); s.camera.near = 10; s.camera.far = 190; const k = 34; Object.assign(s.camera, { left: -k, right: k, top: k, bottom: -k }); s.bias = -.0004; s.normalBias = .035; s.radius = 2.4; this.ext = k;
    scene.add(this.sun, this.sun.target); this.hemi = new T.HemisphereLight('#fff', '#fff', .35); scene.add(this.hemi);
    this.pm = new T.PMREMGenerator(renderer); this.inv = new T.Matrix4();
    // Four fixed light cones surround each aisle. Shadow maps are square,
    // centred on the real pendants rather than following the camera.
    const side = Math.min(this.r.capabilities.maxTextureSize, 1280);
    this.pendants = Array.from({ length: 4 }, () => {
      const lamp = new T.SpotLight('#ffd59a', 0, 23, 1.045, .38, 2);
      lamp.castShadow = true;
      lamp.visible = false;
      const shadow = lamp.shadow;
      shadow.mapSize.set(side, side);
      shadow.camera.near = 1.5;
      shadow.camera.up.set(0, 0, -1);
      shadow.bias = -.00021;
      shadow.normalBias = .016;
      shadow.radius = 2.35;
      scene.add(lamp, lamp.target);
      return lamp;
    });
    this.lamps = Array.from({ length: 4 }, () => { const l = new T.PointLight('#ffb35c', 0, 15, 1.7); l.visible = false; scene.add(l); return l; });
  }
  set(name, cloudY) {
    const t = this.theme = THEMES[name], u = this.u;
    this.sun.castShadow = !t.hall;
    for (const lamp of this.pendants) lamp.visible = !!t.hall;
    const shadow = this.sun.shadow;
    const size = Math.min(this.r.capabilities.maxTextureSize, 4096);
    if (shadow.mapSize.x !== size) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.set(size, size);
    }
    this.bg.visible = !t.hall; this.scene.background = t.hall ? col('#432726') : null; for (const [k, v] of [['uTop', t.top], ['uMid', t.mid], ['uHor', t.hor], ['uLit', t.lit], ['uShade', t.shade], ['uSunCol', t.sun]]) u[k].value.set(v);
    u.uNight.value = t.night || 0; const el = T.MathUtils.degToRad(t.el), az = T.MathUtils.degToRad(t.az); GU.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    GU.uCloudY.value = cloudY; GU.uFogCol.value.set(t.hor).lerp(col(t.mid), .35); GU.uFogSun.value.set(t.hor).lerp(col(t.sun), .4); GU.uFogD.value = t.fog; GU.uCloudCol.value.set(t.lit).lerp(col(t.shade), .3); GU.uRim.value.set(t.lit);
    this.sun.color.set(t.sun); this.sun.intensity = t.si; this.hemi.color.set(t.mid); this.hemi.groundColor.set(t.lit).lerp(col(t.shade), .4); this.hemi.intensity = .5 * t.env;
    for (const l of this.lamps) {
      l.visible = t.night > .5; l.color.set('#ffb35c'); l.distance = 15; l.decay = 1.7;
    } mats.bulb.emissiveIntensity = t.night > .5 ? 7 : 1.6;
    if (t.hall) {
      GU.uFogCol.value.set('#37281e'); GU.uFogSun.value.set('#453322');
      GU.uRim.value.set('#cb8654');
      this.hemi.color.set('#ffe6c0'); this.hemi.groundColor.set('#cb9869'); this.hemi.intensity = .365;
    }
    const es = new T.Scene(), g = new T.SphereGeometry(50, 48, 24), m = new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', uniforms: u,
      fragmentShader: 'varying vec3 p; uniform vec3 uTop, uMid, uHor, uLit, uShade, uSunCol, uSunDir; void main(){ vec3 d = normalize(p); vec3 c = d.y > 0. ? mix(mix(uHor, uMid, smoothstep(0., .25, d.y)), uTop, smoothstep(.1, .8, d.y)) : mix(uHor, mix(uLit, uShade, .45), smoothstep(0., -.3, d.y)); float s = max(dot(d, uSunDir), 0.); c += uSunCol * (pow(s, 8.) * .4 + pow(s, 200.) * 8.); gl_FragColor = vec4(c, 1.); }' });
    if (t.hall) m.fragmentShader = `
      varying vec3 p;
      void main(){
        vec3 d = normalize(p);
        float phi = atan(d.x,d.z);
        float h = max(0., d.y);
        float rib = pow(abs(sin(phi*5.+.8)),12.);
        vec3 c = mix(vec3(.052,.027,.019), vec3(.22,.14,.108), h);
        c += vec3(.65,.28,.10) * exp(-45.*(h-.35)*(h-.35)) * rib;
        c += vec3(9.,5.8,3.2)*pow(h,135.);
        c += vec3(3.9,2.4,1.3)*exp(-640.*(h-.62)*(h-.62))*pow(rib,4.);
        c += vec3(.28,.4,.63)*pow(max(0.,dot(d,normalize(vec3(-1.,.35,.1)))),16.);
        gl_FragColor = vec4(c,1.);
      }`;
    es.add(new T.Mesh(g, m)); this.env?.dispose(); this.env = this.pm.fromScene(es, .02); this.scene.environment = this.env.texture; this.scene.environmentIntensity = t.env; g.dispose(); m.dispose();
  }
  size(w, h) { const k = Math.min(.5, 860 / Math.max(w, h)); this.rt.setSize(Math.ceil(w * k), Math.ceil(h * k)); } // clouds are soft: more pixels would not show
  render(cam) {
    if (this.theme.hall) return;
    this.inv.copy(cam.projectionMatrixInverse).premultiply(cam.matrixWorld); this.u.uInv.value.copy(this.inv); this.u.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    this.r.setRenderTarget(this.rt); this.q.render(this.r); this.r.setRenderTarget(null);
  }
  follow(p, f, bulbs) { // snap the shadow box to texels so shadows do not swim
    const s = this.sun, t = s.target.position, px = this.ext * 2 / s.shadow.mapSize.x, d = GU.uSunDir.value; t.copy(p).addScaledVector(f, 16);
    const x = new T.Vector3(0, 1, 0).cross(d).normalize(), y = new T.Vector3().crossVectors(d, x); const a = t.dot(x), b = t.dot(y), c = t.dot(d); t.set(0, 0, 0).addScaledVector(x, Math.round(a / px) * px).addScaledVector(y, Math.round(b / px) * px).addScaledVector(d, c);
    s.position.copy(t).addScaledVector(d, 95); s.target.updateMatrixWorld();
    if (this.theme.hall) {
      // Four corners of the current square. A light has faded out completely
      // by the time its slot is reused in the next square.
      const span = this.span, x = Math.floor(p.x / span), z = Math.floor(p.z / span);
      this.pendants.forEach((l, i) => {
        l.position.set((x + i % 2) * span, 12.45, (z + (i >> 1)) * span);
        l.target.position.set(l.position.x, 0, l.position.z);
        l.target.updateMatrixWorld();
        const d = Math.hypot(p.x - l.position.x, p.z - l.position.z);
        l.intensity = (this.lightLevel ?? 1) * 326 * (1 - T.MathUtils.smoothstep(d, 11, span));
        l.shadow.autoUpdate = l.intensity > .05;
      });
      return;
    }
    if (bulbs && this.theme.night > .5) { const near = bulbs.map((b) => [b.distanceToSquared(p) - 20 * (b.clone().sub(p).dot(f) > 0), b]).sort((a, b) => a[0] - b[0]); this.lamps.forEach((l, i) => { const b = near[i]; if (!b) { l.intensity = 0; return; } l.position.copy(b[1]); l.intensity = 34 * T.MathUtils.smoothstep(24 - Math.sqrt(Math.max(0, b[0])), 0, 8); }); } else for (const l of this.lamps) l.intensity = 0;
  }
}
