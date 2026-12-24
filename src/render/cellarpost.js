// Grading for the cellar: contact shadows and motion blur out of the depth buffer, bloom, grain.
import * as T from 'three';
import { Post } from './post.js'; import { SANE } from './core.js';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const sm = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + f, uniforms: u, depthTest: false, depthWrite: false }), V2 = () => ({ value: new T.Vector2() });
export class CellarPost extends Post {
  constructor(r) {
    super(r); const d = this.main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter; const ao = () => new T.WebGLRenderTarget(4, 4, { format: T.RedFormat, type: T.UnsignedByteType, depthBuffer: false }); this.a0 = ao(); this.a1 = ao();
    this.iv = { value: new T.Matrix4() }; this.pj = { value: new T.Vector4() }; // iv: clip to world, pj: near, far, and half-angle tangents
    const Z = 'uniform sampler2D d; uniform vec4 pj; float lz(vec2 u){ float z = texture2D(d, u).r * 2. - 1.; return 2. * pj.x * pj.y / (pj.y + pj.x - z * (pj.y - pj.x)); }';
    this.ao = sm(Z + `uniform vec2 px; vec3 vp(vec2 u){ float z = lz(u); return vec3((u * 2. - 1.) * pj.zw * z, -z); }
      void main(){ vec3 p = vp(vUv); if (-p.z > 45.) { gl_FragColor = vec4(1.); return; } vec3 a = vp(vUv + vec2(px.x, 0.)) - p, b = p - vp(vUv - vec2(px.x, 0.)), c = vp(vUv + vec2(0., px.y)) - p, e = p - vp(vUv - vec2(0., px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
        vec2 q = mod(gl_FragCoord.xy, 4.); float r0 = fract(q.x * .25 + q.y * .3125 + .5 * mod(q.x + q.y, 2.)), W = .62, s = 0.; float sr = min(W / (-p.z * pj.w * 2.), .22); vec2 as = vec2(pj.w / pj.z, 1.);
        for (int i = 0; i < 11; i++) { float k = (float(i) + r0 + .3) / 11.5, t = (float(i) + r0) * 2.39996; vec3 v = vp(vUv + vec2(cos(t), sin(t)) * k * k * sr * as) - p; float vv = dot(v, v), vn = dot(v, n) + p.z * .0025; float f = max(0., W * W - vv) / (W * W); s += f * f * max(0., vn - .008) / (sqrt(vv) + .015); }
        gl_FragColor = vec4(clamp(1. - s * 2.3 / 11., 0., 1.)); }`, { d: { value: d }, pj: this.pj, px: V2() });
    this.bl = sm(Z + 'uniform sampler2D t; uniform vec2 px; void main(){ float z = lz(vUv), s = 0., w = 0.; for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 u = vUv + (vec2(i, j) + .5) * px; float k = max(.001, 1. - abs(lz(u) - z) * 3. / (1. + z * .3)); s += texture2D(t, u).r * k; w += k; } gl_FragColor = vec4(s / w); }', { d: { value: d }, pj: this.pj, t: { value: this.a0.texture }, px: V2() });
    this.fin2 = sm(SANE + `uniform sampler2D t, b, ao, d; uniform mat4 iv, pv; uniform vec3 uRP, uRD, uCam; uniform float uExp, uTime, uAsp, uBlur, uRR; uniform vec2 px;
      const mat3 I = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
      vec3 tone(vec3 c){ c = I * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(O * c, 0., 1.); }
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      vec4 wpos(vec2 u, out float z){ z = texture2D(d, u).r; vec4 q = iv * vec4(vec3(u, z) * 2. - 1., 1.); return q / q.w; }
      float rid(vec3 w){ return 1. - smoothstep(uRR * .85, uRR, distance(w, uRP)); }
      void main(){ float z, z2; vec4 w = wpos(vUv, z); float m = rid(w.xyz); vec4 q = pv * vec4(w.xyz - uRD * m, 1.); vec2 vel = (vUv - (q.xy / q.w * .5 + .5)) * uBlur; float L = length(vel * vec2(uAsp, 1.)); vel *= min(1., .075 / max(L, 1e-5)); vec3 c;
        if (L > .0012) { c = vec3(0.); float n = 0., j = h(gl_FragCoord.xy) - .5; for (int i = 0; i < 12; i++) { vec2 u = vUv + vel * ((float(i) + .5 + j) / 12. - .5); float k = 1.; if (m < .5) { vec4 o = wpos(u, z2); k = 1. - rid(o.xyz) * .97; } c += min(sane(texture2D(t, u).rgb), vec3(8.)) * k; n += k; } c /= n; } else c = sane(texture2D(t, vUv).rgb);
        float a = texture2D(ao, vUv).r; c *= mix(1., a, .92); c += texture2D(b, vUv).rgb * .20; vec2 dv = (vUv - .5) * vec2(uAsp, 1.); float r = length(dv);
        c = tone(c * uExp); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, .94); c = mix(c, c * c * (3. - 2. * c), .16); c *= 1. - smoothstep(.35, 1.15, r) * .42; c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
        float g = h(gl_FragCoord.xy + fract(uTime * 7.13) * 317.) - .5; c += g * .030 * (1. - .6 * l); gl_FragColor = vec4(c, 1.); }`,
      { t: { value: this.main.texture }, b: { value: null }, ao: { value: this.a1.texture }, d: { value: d }, iv: this.iv, pv: { value: new T.Matrix4() }, uRP: { value: new T.Vector3() }, uRD: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uExp: { value: 1 }, uTime: { value: 0 }, uAsp: { value: 1 }, uBlur: { value: 0 }, uRR: { value: 1.6 }, px: V2() });
    this.pv = new T.Matrix4(); this.first = true;
  }
  size(w, h) { super.size(w, h); this.a0.setSize(w >> 1 || 1, h >> 1 || 1); this.a1.setSize(w >> 1 || 1, h >> 1 || 1); this.ao.uniforms.px.value.set(1 / w, 1 / h); this.bl.uniforms.px.value.set(2 / w, 2 / h); this.fin2.uniforms.uAsp.value = w / h; }
  // o: { time, blur, dt, rider: centre, moved: its step since the last frame, reach }
  render(scene, cam, o) {
    const F = this.fin2.uniforms, th = Math.tan(T.MathUtils.degToRad(cam.fov) / 2); this.r.setRenderTarget(this.main); this.r.render(scene, cam); this.pj.value.set(cam.near, cam.far, th * cam.aspect, th); this.pass(this.ao, this.a0); this.pass(this.bl, this.a1); this.bloom();
    const vp = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.iv.value.copy(vp).invert(); F.pv.value.copy(this.first ? vp : this.pv); this.pv.copy(vp); this.first = false; F.uRP.value.copy(o.rider); F.uRD.value.copy(o.moved); F.uRR.value = o.reach; F.uTime.value = o.time; F.uBlur.value = o.blur * Math.min(2, .5 / 60 / Math.max(o.dt, .004)) * 1.3; this.pass(this.fin2, null);
  }
}
