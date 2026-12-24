// HDR target -> dual-filter bloom -> filmic composite with speed lines.
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const sm = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
export class Post {
  constructor(r) {
    this.r = r; this.q = new FullScreenQuad(); this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.mips = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false })); this.ups = this.mips.slice(0, 4).map(() => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
    this.down = sm('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; if (first > .5) { c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= max(0., l - .95) / max(l, 1e-4); } return c; } void main(){ gl_FragColor = vec4(s(vec2(0.)) * .25 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.))) * .0625, 1.); }', { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = sm('varying vec2 vUv; uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) c += texture2D(t, vUv + vec2(i, j) * px).rgb * float((2 - abs(i)) * (2 - abs(j))) / 16.; gl_FragColor = vec4(texture2D(b, vUv).rgb + c * .85, 1.); }', { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
    this.fin = sm(`varying vec2 vUv; uniform sampler2D t, b; uniform float uExp, uSat, uSpeed, uTime, uAsp, uHall, uBloom; uniform vec2 uC, uPan;
      vec3 aces(vec3 x){ x *= mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777); x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return x * mat3(1., 0., 0., 0., 1., 0., 0., 0., 1.); }
      const mat3 I = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
      vec3 tone(vec3 c){ c = I * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(O * c, 0., 1.); }
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){ vec2 d = vUv - uC; float r = length(d * vec2(uAsp, 1.)); vec3 c = vec3(0.); float bl = uSpeed * smoothstep(.22, .95, r) * .035;
        // Orbit blur follows the pan. Retain detail on the mouse and on
        // the contact patch, where the player reads lean and takeoff.
        if (uHall > .5) {
          float edge = smoothstep(.147,.478,length(d * vec2(uAsp, .59)));
          vec2 stepUV = (uPan / vec2(uAsp,1.) + d * uSpeed * .021) * edge;
          if (dot(stepUV,stepUV) > .00000075) {
            for (int i=-3;i<=3;i++) c+=texture2D(t,vUv+stepUV*(float(i)/3.)).rgb;
            c /= 7.;
          } else c = texture2D(t,vUv).rgb;
        } else if (bl > .0005) { for (int i = 0; i < 7; i++) c += texture2D(t, vUv - d * bl * float(i)).rgb; c /= 7.; } else c = texture2D(t, vUv).rgb;
        c += texture2D(b, vUv).rgb * .16 * uBloom; float a = atan(d.y, d.x * uAsp) * 26., id = floor(a), tt = uTime * 5. + h(id) * 9., ph = fract(tt), ln = smoothstep(.5, .1, abs(fract(a) - .5) * (1.2 + h(id + floor(tt)) * 2.)) * step(.62, h(id * 3.1 + floor(tt) * 7.7)); ln *= smoothstep(.42 + ph * .25, .75 + ph * .3, r) * (1. - ph); c += ln * max(0., uSpeed - .35) * .55 * (1.-uHall);
        c = tone(c * uExp * 1.55); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uSat); c *= 1. - smoothstep(.45, 1.25, r) * .26; c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
        c += (h(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`,
      { t: { value: this.main.texture }, b: { value: null }, uExp: { value: 1 }, uSat: { value: 1.05 }, uSpeed: { value: 0 }, uTime: { value: 0 }, uAsp: { value: 1 }, uPan: { value: new T.Vector2() }, uHall: { value: 0 }, uBloom: { value: 1 }, uC: { value: new T.Vector2(.5, .52) } });
  }
  size(w, h) { this.main.setSize(w, h); let a = w, b = h; this.mips.forEach((m, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); this.ups[i]?.setSize(a, b); }); this.fin.uniforms.uAsp.value = w / h; }
  pass(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.q.render(this.r); }
  render(scene, cam) {
    this.r.setRenderTarget(this.main); this.r.render(scene, cam); const D = this.down.uniforms, U = this.up.uniforms; let src = this.main;
    this.mips.forEach((m, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = 3; i >= 0; i--) { U.t.value = src.texture; U.b.value = this.mips[i].texture; U.px.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.ups[i]); src = this.ups[i]; }
    this.fin.uniforms.b.value = src.texture; this.pass(this.fin, null);
  }
}
