// Sprites, debris, trail and the landing marker.
import * as T from 'three';
import { mats, tex, GU, patch } from './core.js';
const V = T.Vector3, N = 700, M = 160, D = new T.Object3D(), Z = new V(0, 0, 1);
export class FX {
  constructor(scene) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.b = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.c = new T.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.setAttribute('c', this.c); g.instanceCount = N;
    this.sp = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 a, b; attribute vec2 c; varying vec4 vB; varying vec2 u, vC; void main(){ u = position.xy; vB = b; vC = c; float s = sin(c.x), k = cos(c.x); vec4 p = viewMatrix * vec4(a.xyz, 1.); vB.a *= smoothstep(.28,1.35+min(a.w,1.75),-p.z); p.xy += mat2(k, s, -s, k) * position.xy * a.w; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec4 vB; varying vec2 u, vC; void main(){ float r = length(u), k; float ty = floor(vC.y); if (ty < .5) k = smoothstep(1., .1, r); else if (ty < 1.5) { vec2 q = abs(u); k = smoothstep(.0, .25, .16 / (.05 + q.x * q.y * 16.) * (1. - r) - .35); } else if (ty < 2.5) k = smoothstep(.12, .04, abs(r - .8)); else k = smoothstep(1., .9, max(abs(u.x), abs(u.y) * 2.)); float add = fract(vC.y); k *= vB.a; gl_FragColor = vec4(vB.rgb * k * (1. + add * 2.), k * (1. - add * 1.6)); }' }));
    this.sp.frustumCulled = false; this.sp.renderOrder = 5; scene.add(this.sp); this.p = Array.from({ length: N }, () => ({ life: 0 })); this.i = 0;
    this.db = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), patch(new T.MeshStandardMaterial({ roughness: .55 })), M); this.db.castShadow = true; this.db.frustumCulled = false; scene.add(this.db); this.d = Array.from({ length: M }, () => ({ life: 0, p: new V(), v: new V(), r: new V(), w: new V(), s: new V() })); this.di = 0; D.scale.setScalar(0); D.updateMatrix(); for (let i = 0; i < M; i++) { this.db.setMatrixAt(i, D.matrix); this.db.setColorAt(i, new T.Color('#fff')); }
    // trail
    this.K = 46; const tg = new T.BufferGeometry(); this.tp = new T.BufferAttribute(new Float32Array(this.K * 6), 3); this.tc = new T.BufferAttribute(new Float32Array(this.K * 8), 4); tg.setAttribute('position', this.tp); tg.setAttribute('color', this.tc); const ix = []; for (let i = 0; i < this.K - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix);
    const sd = new Float32Array(this.K * 2).map((_, i) => i & 1 ? 1 : -1); tg.setAttribute('sd', new T.BufferAttribute(sd, 1)); this.tr = new T.Mesh(tg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 color; attribute float sd; varying vec4 c; varying float s; void main(){ c = color; s = sd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec4 c; varying float s; void main(){ float a = abs(s); float k = smoothstep(1., .86, a) * (.16 + 1.5 * smoothstep(.45, .85, a)); gl_FragColor = vec4(c.rgb * (1. + k), c.a * k); }' })); this.tr.frustumCulled = false; scene.add(this.tr); this.hist = [];
    this.mk = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { k: { value: 0 }, h: { value: 0 }, guide: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float k, h, guide; void main(){ float r = length(u); float a = smoothstep(.75, .1, r) * .42 * (1. - h * .6), g = smoothstep(.07, .0, abs(r - .86)) * h * .8 * guide; gl_FragColor = vec4(mix(vec3(.05, .02, .01), vec3(1., .95, .8), step(a, g)), max(a, g) * k); }' })); this.mk.renderOrder = 2; scene.add(this.mk); this.q = new T.Quaternion(); this.across = new V();
  }
  add(o) { const p = this.p[this.i = (this.i + 1) % N]; Object.assign(p, { floor: -Infinity, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, t: 0, s0: .2, s1: .2, r: 1, gg: 1, bb: 1, al: 1, rot: Math.random() * 6.3, vr: 0, ty: 0, add: 0 }, o); p.max = p.life; }
  burst(pos, n, o, sp = 3, up = 1.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, y = Math.random() * 2 - 1, q = Math.sqrt(1 - y * y), v = sp * (.4 + Math.random() * .8); this.add({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * q * v, vy: y * v + up, vz: Math.sin(a) * q * v, ...o, life: (o.life || .6) * (.7 + Math.random() * .6), s0: (o.s0 ?? .2) * (.6 + Math.random() * .8), s1: (o.s1 ?? 0) * (.6 + Math.random() * .8) }); } }
  dust(pos, n, sp = 2, size = .35, c = [.93, .82, .68]) { this.burst(pos, n, { r: c[0], gg: c[1], bb: c[2], al: .38, life: .65, s0: size * .5, s1: size * 1.7, drag: 3, vr: 1 }, sp, .7); }
  // Small impacts throw grit from the contact patch. Pastry leaves
  // discrete toasted crumbs which bounce once and settle on the floor.
  scatter(p, pos, amount, pastry, burst = false) {
    const speed = Math.hypot(p.v.x, p.v.z);
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (.42 + Math.random() * 1.6) * (burst ? 1.35 : .68);
      const size = (.018 + Math.random() * .029) * (pastry ? 1 : .67);
      const brown = Math.random();
      this.add({
        x: pos.x, y: pos.y + .03, z: pos.z,
        vx: Math.cos(a) * v + p.v.x * .11, vz: Math.sin(a) * v + p.v.z * .11,
        vy: .6 + Math.random() * (burst ? 3.3 : 1.1), g: -15,
        floor: pos.y - .03, drag: .65, life: (pastry ? 1.25 : .43) + Math.random() * .46,
        s0: size, s1: size * .61, vr: 12 + speed, ty: 3, al: pastry ? .93 : .62,
        r: .27 + .55 * brown, gg: .135 + .39 * brown, bb: .049 + .19 * brown,
      });
    }
  }
  contact(dt, sim) {
    const p = sim.pl;
    if (!p.grounded || p.tip) return;
    const pastry = sim.ride.id === 'donut';
    this.debris = (this.debris || 0) + dt * (Math.min(20, p.speed) * (pastry ? .98 : .34)
      + Math.min(24, Math.abs(p.slip) * 4.5));
    if (this.debris >= 1) {
      const base = p.shadow.clone().addScaledVector(p.shadowN, .05);
      base.addScaledVector(this.across.crossVectors(p.f, p.shadowN).normalize(), sim.tread.contactX);
      this.scatter(p, base, Math.floor(this.debris), pastry);
      this.debris %= 1;
    }
    if (p.charge > .64) {
      this.flecks = (this.flecks || 0) + dt * p.charge * 51;
      while (this.flecks >= 1) {
        this.flecks--;
        const a = Math.random() * Math.PI * 2;
        this.add({ x: p.p.x + .38 * Math.sin(a), z: p.p.z + .38 * Math.cos(a),
          y: p.p.y + sim.radius + .32, vx: Math.sin(a) * 1.8 + p.v.x * .83,
          vz: Math.cos(a) * 1.8 + p.v.z * .83, vy: .9 + Math.random() * 2.8, g: -11,
          life: .31, s0: .025, s1: .011, ty: 3, vr: 8, add: .22, r: 1, gg: .69, bb: .31 });
      }
    }
  }
  spark(pos, n, c = [1, .72, .2], sp = 5) { this.burst(pos, n, { r: c[0], gg: c[1], bb: c[2], ty: 1, add: .6, life: .7, s0: .28, s1: 0, g: -7, vr: 4 }, sp, 2); }
  ring(pos, c = [1, .85, .4], s = 2.2, life = .4) { this.add({ x: pos.x, y: pos.y, z: pos.z, ty: 2, add: .6, life, s0: .3, s1: s, r: c[0], gg: c[1], bb: c[2] }); }
  chips(pos, n, vel, cols, s = .22, sp = 5) { for (let i = 0; i < n; i++) { const d = this.d[this.di = (this.di + 1) % M]; d.life = d.max = 1.5 + Math.random() * .8; d.p.copy(pos).add(new V(Math.random() - .5, Math.random() - .5, Math.random() - .5)); d.v.set(Math.random() - .5, Math.random() * .9, Math.random() - .5).multiplyScalar(sp).addScaledVector(vel, .6 + Math.random() * .5); d.r.set(Math.random() * 6, Math.random() * 6, 0); d.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(18); d.s.set(.5 + Math.random(), .3 + Math.random() * .7, .5 + Math.random()).multiplyScalar(s); this.db.setColorAt(this.di, new T.Color(cols[Math.floor(Math.random() * cols.length)])); } this.db.instanceColor.needsUpdate = true; }
  confetti(pos, n) { const C = [[.95, .2, .12], [1, .75, .1], [.2, .55, .85], [.98, .93, .8], [.3, .75, .4]]; for (let i = 0; i < n; i++) { const c = C[i % 5], a = Math.random() * 6.283, s = 2 + Math.random() * 7; this.add({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * s, vy: 6 + Math.random() * 9, vz: Math.sin(a) * s, g: -9, drag: 1.1, life: 2.6 + Math.random() * 1.6, s0: .13, s1: .12, r: c[0], gg: c[1], bb: c[2], ty: 3, vr: 9 * (Math.random() - .5) }); } }
  trail(p, r, k, dt, c) { this.hist.unshift([p.clone(), r.clone(), k, c]); if (this.hist.length > this.K) this.hist.pop(); for (let i = 0; i < this.K; i++) { const h = this.hist[Math.min(i, this.hist.length - 1)], f = 1 - i / this.K, w = .3 * f, C = h[3]; for (const s of [0, 1]) { const q = i * 2 + s, sg = s ? w : -w; this.tp.setXYZ(q, h[0].x + h[1].x * sg, h[0].y + h[1].y * sg, h[0].z + h[1].z * sg); this.tc.setXYZW(q, C[0], C[1], C[2], h[2] * f * f * .55); } } this.tp.needsUpdate = this.tc.needsUpdate = true; }
  marker(sim) {
    const p = sim.pl, d = p.shadowD ?? 40;
    const h = T.MathUtils.clamp((d - sim.radius - .15) / 2, 0, 1);
    this.mk.visible = d < 30 && p.state !== 'fall';
    if (!this.mk.visible) return;
    this.mk.position.copy(p.shadow).addScaledVector(p.shadowN, .025);
    if (sim.level.hall) {
      const side = this.across.crossVectors(p.f, p.shadowN).normalize();
      this.mk.position.addScaledVector(side, sim.tread.contactX * (1 - h));
    }
    this.mk.quaternion.setFromUnitVectors(Z, p.shadowN);
    const size = sim.level.hall ? .82 * sim.radius + .23 + sim.tread.flat * sim.radius * .78 : .62;
    this.mk.scale.setScalar(size + h * .4);
    const u = this.mk.material.uniforms;
    u.k.value = sim.level.hall ? 1.5 + .22 * sim.tread.flat : 1;
    u.h.value = h;
    u.guide.value = !sim.level.hall || sim.tuning.values.landing ? 1 : 0;
  }
  update(dt) {
    for (let i = 0; i < N; i++) { const p = this.p[i]; if (p.life <= 0) { if (this.a.array[i * 4 + 3]) this.a.setW(i, 0); continue; } p.life -= dt; const k = Math.max(0, p.life / p.max), e = Math.exp(-p.drag * dt); p.vy += p.g * dt; p.vx *= e; p.vy *= e; p.vz *= e; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) {
        p.y = p.floor;
        p.vy = p.vy < -1 ? -p.vy * .29 : 0;
        p.vx *= .25; p.vz *= .25; p.vr *= .32;
      }
      p.rot += p.vr * dt; const s = p.life <= 0 ? 0 : T.MathUtils.lerp(p.s1, p.s0, k); this.a.setXYZW(i, p.x, p.y, p.z, s); this.b.setXYZW(i, p.r, p.gg, p.bb, p.al * Math.min(1, k * 2.5)); this.c.setXY(i, p.rot, p.ty + Math.min(.6, p.add)); }
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
    this.d.forEach((d, i) => { if (d.life <= 0) return; d.life -= dt; d.v.y -= 22 * dt; d.p.addScaledVector(d.v, dt); d.r.addScaledVector(d.w, dt); D.position.copy(d.p); D.rotation.set(d.r.x, d.r.y, d.r.z); D.scale.copy(d.s).multiplyScalar(d.life <= 0 ? 0 : Math.min(1, d.life * 3)); D.updateMatrix(); this.db.setMatrixAt(i, D.matrix); }); this.db.instanceMatrix.needsUpdate = true;
  }
}
