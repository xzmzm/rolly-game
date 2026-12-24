// Tileable relief, baked contact shade and a live planar reflection for the hall.
import * as T from 'three';
import { BAY, XMAX, ZMAX } from '../sim/hall.js';
import { bake, patch, mats, tex, NOISE } from './core.js';

const u = { uLamp: { value: 1 }, uNoise: { value: null }, uStone: { value: null } };
const HEADER = `
  uniform sampler2D uNoise, uStone;
  uniform float uLamp;
  vec2 cell(vec2 p) { return mod(p + ${BAY / 2}., ${BAY}.) - ${BAY / 2}.; }
  float falloff(vec2 p, float spread){ return exp(-dot(p,p) / spread); }
  // Two small brass sconces flank each gate, 7.5 units from the center.
  float wallLight(vec2 p){
    vec2 edge = vec2(${XMAX}., ${ZMAX}.) - abs(p);
    vec2 side = abs(cell(p)) - 7.5;
    return exp(-min(dot(vec2(edge.x,side.y),vec2(edge.x,side.y)),dot(vec2(edge.y,side.x),vec2(edge.y,side.x))) * .24);
  }`;

// Eight by eight flagstones, with broken edges, porous faces and fine fissures.
// R height, G albedo, B weathering, A distance from the grout.
const STONE = `
  void main(){
    vec2 p = vUv * 8.;
    float a = fbm(p * 3.,vec2(24.)), b = fbm(p * 15.,vec2(120.));
    float c = vn(p*195.,vec2(1560.));
    vec2 g = p + (vec2(b, fbm(p.yx * 11. + 3., vec2(88.))) - .5) * .045;
    vec2 edge = .5 - abs(fract(g)-.5);
    float d = min(edge.x, edge.y);
    float id = h21(mod(floor(g),8.));
    float rim = smoothstep(.002, .033+pow(b,5.)*.12, d);
    float crackline = abs(vn(p * 1.5 + (a-.5)*.4 + (b-.5)*.15, vec2(12.))-.49);
    float fissure = (1.-smoothstep(.001,.007,crackline)) * smoothstep(.46,.7,a);
    float pore = smoothstep(.686,.8,b*.49+c*.51);
    float wear = (a-.5)*.28 + (b-.5)*.22 + (c-.5)*.10;
    float stain = smoothstep(.56,.67,b*.66+a*.34);
    float chip = (1.-smoothstep(.01,.095,d)) * smoothstep(.5,.65,b+.13*(c-.5));
    float h = .41 + wear*.53 + .18 * rim - .14*fissure - .15*pore + id*.07 - chip*.13;
    float value = (.58+id*.27+wear*1.55) * (.58 + rim*.42) - .28*fissure - .26*pore - .18*stain - .21*chip;
    gl_FragColor=vec4(h,value,b,smoothstep(.004,.09,d));
  }`;

// Rough plaster and dressed stone share lamp positions with the ceiling pendants.
export function initStone() {
  if (u.uStone.value) return;
  u.uStone.value = bake(2048, 2048, STONE, {}, T.UnsignedByteType);
  u.uNoise.value = tex.noise;
  const common = { vertexColors: true, side: T.DoubleSide, roughness: .8 };
  for (const name of ['vault', 'wall', 'ashlar']) {
    const brick = name !== 'ashlar';
    mats[name] = patch(new T.MeshStandardMaterial(common), {
      key: name, uniforms: u, vHead: 'varying vec2 vBrick;', vBody: 'vBrick=uv;',
      fHead: 'varying vec2 vBrick;' + HEADER + NOISE,
      fColor: `
        vec2 bUV = vBrick;
        vec2 wallUV = vec2(vWP.x+vWP.z, vWP.y);
        vec4 weather = texture2D(uNoise, wallUV * vec2(.077,.035));
        float dust = texture2D(uNoise, wallUV * .4).r;
        float stain = weather.r * .62 + weather.g * .38;
        float grit = texture2D(uStone, wallUV*.19).g;
        float mortar = 1.;
        ${brick ? `
          bUV += (texture2D(uNoise, bUV*.23).rg-.5)*.057;
          bUV.x+=mod(floor(bUV.y),2.)*.5;
          vec2 edge=.5-abs(fract(bUV)-.5);
          float dist = min(edge.x*2.,edge.y);
          float aa = clamp(fwidth(bUV.x)+fwidth(bUV.y),.008,.65);
          mortar = smoothstep(.028-aa*.42,.07+aa*.42,dist);
          float vary = h21(floor(bUV));
          diffuseColor.rgb *= vec3(.63+.58*vary,.66+.49*vary,.62+.49*vary);
          diffuseColor.rgb *= mix(.38,1.,mortar);
        ` : '' }
        diffuseColor.rgb *= (.53 + .42*stain+.35*dust) * (.67 + .49*grit);
        diffuseColor.rgb *= mix(vec3(.57,.50,.45),vec3(1.),smoothstep(.0,2.6,vWP.y));`,
      fRough: 'roughnessFactor=clamp(.45+.34*weather.r+.18*grit,.39,1.);',
      fNormal: `
        vec3 d1 = dFdx(-vViewPosition), d2 = dFdy(-vViewPosition);
        vec3 a1 = cross(d2,normal), a2=cross(normal,d1);
        float det=dot(d1,a1);
        float relief = .019*mortar+.022*grit+.006*dust;
        vec3 grad = sign(det)*(dFdx(relief)*a1+dFdy(relief)*a2);
        normal = normalize(max(abs(det),.000001)*normal - grad);`,
      fEnd: `
        vec2 bay = cell(vWP.xz);
        float radial = length(bay);
        float ceiling = smoothstep(5.5,14.,vWP.y);
        float pool = falloff(bay,18.6) * ceiling;
        float atWall = max(abs(vWP.x)/${XMAX}., abs(vWP.z)/${ZMAX}.);
        float arch = smoothstep(.93,.999,atWall);
        float sconce = exp(-.097*pow(abs(vWP.y-4.48),2.)) * wallLight(vWP.xz) * arch;
        vec3 tint = mix(vec3(.686,.694,.65), vec3(.463,.458,.42),ceiling);
        outgoingLight = outgoingLight*tint*(1.-pool*.36);
        outgoingLight += diffuseColor.rgb * uLamp * vec3(1.,.75,.48)
          * (pool*4.23+ceiling*.19+sconce*2.82+.039);
        // Broad grazing light along the ribs, with a darker spring line.
        outgoingLight += diffuseColor.rgb * vec3(.64,.57,.45) * uLamp *
          (${brick ? '.062' : '.241'} + .114*ceiling) * smoothstep(1.,7.,vWP.y);
        outgoingLight *= .66+.34*smoothstep(.0,.4,vWP.y);`,
    });
  }
  mats.bronze = patch(new T.MeshStandardMaterial({ metalness: .72, roughness: .31, vertexColors: true, side: T.DoubleSide }),
    { key: 'bronze', uniforms: u, fHead: HEADER,
      fRough: 'roughnessFactor += .23*(texture2D(uNoise, vWP.xz*.09+vWP.y*.11).r-.33);',
      fEnd: 'outgoingLight += diffuseColor.rgb*vec3(.11,.055,.024)*uLamp;' });
  // Thin thread on the outer reels is smaller than a pixel at riding distance.
  // Fade the helical ridges to a continuous strand instead of aliasing the rings.
  mats.thread = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .79 }), {
    key: 'thread', uniforms: u, fHead: HEADER, fColor: `
      float turn = (vWP.y + .04*sin(vWP.z*1.25 + .35*vWP.x)) * 26.;
      float band = .5 + .5*cos(turn);
      float detail = 1. - smoothstep(.48,3.,fwidth(turn));
      diffuseColor.rgb *= mix(.82,.45+.55*sqrt(band),detail);
      diffuseColor.rgb *= .86 + texture2D(uNoise,vWP.xy*1.8).r*.29;`,
  });
  mats.lumen = patch(new T.MeshBasicMaterial({ vertexColors: true }), { key: 'lumen', uniforms: u, fHead: HEADER,
    fEnd: 'outgoingLight *= .25+uLamp*4.7;' });
  mats.lacquer = patch(new T.MeshStandardMaterial({ metalness: .08, roughness: .37, vertexColors: true, side: T.DoubleSide }), {
    key: 'lacquer', fHead: HEADER, uniforms: u, fRough: 'roughnessFactor += texture2D(uNoise,vWP.xz*.3+vWP.y*.32).r*.17;' });
}

function shadeMap(L) {
  // Low-frequency occlusion beneath the large objects. Each footprint fades out
  // across its bevel so unlit undersides still have a visible point of contact.
  const c = document.createElement('canvas'); c.width = 1536; c.height = 1920;
  const g = c.getContext('2d');
  g.fillStyle = 'white'; g.fillRect(0, 0, c.width, c.height);
  const sx = c.width / (XMAX * 2), sz = c.height / (ZMAX * 2);
  g.translate(c.width / 2, c.height / 2); g.scale(sx, sz);
  const stamp = (a, alpha) => {
    g.save();
    g.translate(a.c.x, a.c.z);
    if (a.h) g.rotate(Math.atan2(a.X.z, a.X.x));
    const x = a.h ? a.h.x : a.r, z = a.h ? a.h.z : a.r;
    for (let k = 0; k <= 8; k++) {
      const r = k * k * .032;
      g.fillStyle = 'rgba(0,0,0,' + alpha / 9 + ')';
      if (a.h) g.fillRect(-x - r, -z - r, (x + r) * 2, (z + r) * 2);
      else { g.beginPath(); g.arc(0, 0, x + r, 0, 2 * Math.PI); g.fill(); }
    }
    g.restore();
  };
  for (const a of L.statics) {
    if (a.tri || a.c.y < 0 || a.index !== undefined) continue;
    if (a.surf === 'pillar' && a.hh > 1) continue;
    if (a.surf === 'sugar' && a.c.y > 1) continue;
    if (a.surf === 'iron' && a.h && a.h.x < 1) continue;
    if (a.h && a.h.y < 1 && a.c.y > .4) stamp(a, .35);
    else stamp(a, a.surf === 'pillar' ? 1.7 : 1.25);
  }
  const map = new T.CanvasTexture(c);
  map.flipY = false;
  return map;
}

export class Flagstones {
  constructor(L) {
    this.target = new T.WebGLRenderTarget(4, 4, {
      type: T.HalfFloatType, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true,
    });
    this.cam = new T.PerspectiveCamera();
    this.source = new T.PerspectiveCamera();
    this.size = new T.Vector2();
    this.lastDraw = -Infinity;
    this.shade = shadeMap(L);
    this.uniforms = {
      ...u, uShadow: { value: this.shade }, uWet: { value: 1 },
      uMirror: { value: this.target.texture }, uMirrorMatrix: { value: new T.Matrix4() },
    };
    const mat = patch(new T.MeshStandardMaterial({ color: '#9b8869', roughness: .52, bumpMap: u.uStone.value, bumpScale: .029, envMapIntensity: .15 }), {
      key: 'flagstones', uniforms: this.uniforms,
      fHead: HEADER + `
        uniform sampler2D uShadow, uMirror;
        uniform mat4 uMirrorMatrix;
        uniform float uWet;`,
      fColor: `
        vec2 p = vWP.xz;
        vec4 rock = texture2D(uStone,p/vec2(29.6,22.4));
        vec4 macro = texture2D(uNoise, p * .0135);
        vec4 stain = texture2D(uNoise,p*.044);
        float grit = texture2D(uNoise,p*.6).r;
        float ao = texture2D(uShadow,p/vec2(${XMAX * 2}.,${ZMAX * 2}.)+.5).r;
        float pool = macro.r*.53 + stain.r*.35 + rock.b*.15 + grit*.04;
        float water = smoothstep(.525,.568,pool) * uWet;
        diffuseColor.rgb *= rock.g * (.61 + macro.g*.39+stain.b*.27);
        diffuseColor.rgb *= (1.-.434*min(water,1.));
        diffuseColor.rgb *= mix(vec3(.80,.84,.81), vec3(1.07,.98,.93),stain.g);
      `,
      fRough: 'roughnessFactor = mix(.48+grit*.23,.22+rock.b*.095, min(water,1.));',
      fEnd: `
        vec3 dir = normalize(cameraPosition-vWP);
        float facing = 1.-max(0.,dir.y);
        vec2 bay = cell(p);
        float poolLight = falloff(bay, 53.);
        float ao2 = ao * (.78+.22*smoothstep(.0,.22,rock.r));
        float gate = wallLight(p);
        vec3 illumination = outgoingLight * vec3(.98,1.,.92) * (1.-.421*poolLight) +
          diffuseColor.rgb * vec3(.76,.57,.35)*uLamp*(poolLight*.077+gate*1.27+.066);
        vec4 clip = uMirrorMatrix*vec4(vWP,1.);
        vec2 q = clip.xy / max(.0001, clip.w) * .5 + .5;
        vec2 grad = (vec2(dFdx(rock.r),dFdy(rock.r))+.025*(stain.rb-.5));
        q += grad * mix(.14,.079,min(1.,water));
        float lod = mix(3.7, 1.45, min(water,1.)) + (1.-rock.a);
        vec3 refl = textureLod(uMirror,clamp(q,vec2(.007),vec2(.993)),lod).rgb;
        float fresnel = .060 + .39 * pow(facing,3.);
        float wet = (.163*uWet + 1.17*water) * fresnel * (.43+.57*rock.a);
        outgoingLight = illumination * ao2 + refl * wet * ao;
      `,
    });
    const g = new T.PlaneGeometry(XMAX * 2, ZMAX * 2);
    g.rotateX(-Math.PI / 2);
    const { uv, position } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 29.6, position.getZ(i) / 22.4);
    this.o = new T.Mesh(g, mat);
    this.o.receiveShadow = true;
    this.o.renderOrder = 2;
  }
  reflect(renderer, scene, c, settings, time, ride) {
    this.uniforms.uWet.value = settings.wet;
    u.uLamp.value = settings.lamps;
    if (!settings.wet) { this.lastDraw = -Infinity; return; }
    const size = renderer.getDrawingBufferSize(this.size);
    const scale = Math.min(.455, 800 / size.x, 640 / size.y);
    const w = Math.max(4, Math.round(size.x * scale)), h = Math.max(4, Math.round(size.y * scale));
    // Reproject the most recent reflection in world space. Keep the original
    // matrix and color buffer together until the next draw. A stationary camera
    // only needs occasional refreshes for the rider and moving scenery.
    const last = this.source, moved = last.position.distanceToSquared(c.position);
    const samePose = moved < .0001 && last.quaternion.angleTo(c.quaternion) < .002;
    const age = time - this.lastDraw;
    if (age >= 0 && age < (samePose ? 1/12 : 1/24) && moved < .32 ** 2 &&
      last.quaternion.angleTo(c.quaternion) < .025 && Math.abs(last.fov - c.fov) < 1.1 &&
      Math.abs(last.projectionMatrix.elements[8] - c.projectionMatrix.elements[8]) < .04 &&
      Math.abs(last.projectionMatrix.elements[9] - c.projectionMatrix.elements[9]) < .04 &&
      this.lamps === settings.lamps && this.ride === ride &&
      this.target.width === w && this.target.height === h) return;
    this.lastDraw = time;
    this.lamps = settings.lamps;
    this.ride = ride;
    last.position.copy(c.position);
    last.quaternion.copy(c.quaternion);
    last.projectionMatrix.copy(c.projectionMatrix);
    last.fov = c.fov;
    this.target.setSize(w, h);
    const m = this.cam;
    // Reflect the camera across the y=0 floor. A second reflection in local X
    // restores handedness. Off-axis views need their lens shift mirrored too.
    m.matrixWorld.makeScale(1, -1, 1).multiply(c.matrixWorld).scale(new T.Vector3(-1, 1, 1));
    m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(c.projectionMatrix);
    // Allow a small margin for rippled UVs and motion between refreshes.
    m.projectionMatrix.elements[0] *= .945;
    m.projectionMatrix.elements[5] *= .945;
    m.projectionMatrix.elements[8] *= -.945;
    m.projectionMatrix.elements[9] *= .945;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.uniforms.uMirrorMatrix.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    const old = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    this.o.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, m);
    renderer.setRenderTarget(old);
    renderer.shadowMap.autoUpdate = shadows;
    this.o.visible = true;
  }
  dispose() { this.target.dispose(); this.shade.dispose(); this.o.material.dispose(); }
}
