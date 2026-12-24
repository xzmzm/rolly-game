import * as T from 'three';
import { MB, mat4, off, hash } from './mb.js';
import { initStone, Flagstones } from './masonry.js';
import { makeVault } from './vault.js';
import { stationArt, signTexture, drawSign } from './stationArt.js';
import { patch } from './core.js';
import { BAY } from '../sim/hall.js';

const V = T.Vector3, PI = Math.PI, TAU = PI * 2;
const GOLD = '#e3aa50', IRON = '#3b3536', PAPER = '#ecdbba';
const at = (c) => new T.Matrix4().compose(c.c, c.q || new T.Quaternion(), new V(1, 1, 1));
const torus = (b,m,r,tube,color,mat='bronze') => b.geo(mat, new T.TorusGeometry(r,tube,7,60), off(m,0,0,0,PI/2), color);
function book(b, p, m) {
  const { x, y, z } = p.c.h;
  b.box('lacquer',m,x,y,z,p.color,{ ch: .12 });
  const page = new T.PlaneGeometry(x*1.95,2*y-.43);
  for (const s of [-1,1]) {
    b.geo('spines',page,off(m,0,0,s*(z+.01),0,s<0?PI:0), PAPER);
    b.box('lacquer',off(m,0,y-.07,0),x+.1,.12,z+.07,p.color);
    b.box('lacquer',off(m,0,.07-y,0),x+.1,.12,z+.07,p.color);
  }
  const titles = ['NOCTURNES','A FIELD GUIDE','THE NIGHT SHIFT','MOON & RIND','DISTANCE','LANTERN HALL'];
  const k = titles.indexOf(p.title), face = new T.PlaneGeometry(1.22*x,.196*x);
  const u = face.attributes.uv;
  for (let i=0;i<4;i++) u.setY(i,1-(k+1-u.getY(i))*170/1024);
  b.geo('books', face, off(m,0,y+.062,0,-PI/2));
  for (const s of [-1,1]) {
    b.box('bronze', off(m,s*(x-.55),y+.057,0),.024,.012,z-.55,GOLD);
    b.box('bronze', off(m,0,y+.057,s*(z-.55)),x-.55,.012,.024,GOLD);
    b.box('bronze', off(m,0,y+.057,s*(z-.75)),x-.75,.012,.018,GOLD);
  }
}
function kitchen(b, p, m) {
  const {r,hh} = p.c;
  if (p.type === 'pan') {
    b.cyl('bronze',m,r,r,hh*2,IRON,88);
    for (const s of [0,1]) {
      const rim = new T.TorusGeometry(r-.19,s?.08:.175,8,72,TAU*.903);
      b.geo('bronze',rim,off(m,0,hh+(s?.31:.14),0,PI/2,0,PI*.597),s?'#af4330':IRON);
    }
    // Fried egg. The white's edge is uneven so it pools like a real cracked egg.
    const egg = new T.Shape();
    for (let i=0;i<=64;i++) {
      const a = i/64*TAU, d = 3.2+.38*Math.sin(3*a)+.19*Math.sin(5*a)+.12*Math.cos(7*a);
      const x=d*Math.cos(a),z=d*Math.sin(a);
      if (i) egg.lineTo(x,z);
      else egg.moveTo(x,z);
    }
    b.geo('lacquer',new T.ShapeGeometry(egg),off(m,1,hh+.025,.3,-PI/2),'#fff4da');
    b.ball('lacquer',off(m,.7,hh+.02,.5).scale(new V(1,.32,1)),1.3,'#ffa811',28);
    for (let i=0;i<32;i++) b.ball('lacquer',off(m,hash(i)*3.7-.85,hh+.055,hash(i+32)*3.2-1.15),.022,'#4e2f15',6);
  } else if (p.type === 'macaron') {
    const fill = new T.Color(p.color).lerp(new T.Color('#fff3bb'),.42);
    b.cyl('lacquer',m,r-.09,r-.09,.33,fill,64);
    for (const s of [-1,1]) {
      b.cyl('lacquer',off(m,0,s*.29,0),r-.12,r-.12,.37,p.color,64);
      torus(b,off(m,0,s*.278,0),r-.173,.19,p.color,'lacquer');
      torus(b,off(m,0,s*.132,0),r-.064,.052,fill,'lacquer');
    }
  } else if (p.type === 'thimble') {
    b.cyl('bronze',m,r,r*.79,hh*2,p.i%2?'#729697':'#c67a47',36);
    for (const [y,d] of [[-1.7,2],[-1.34,1.91],[1.72,1.6]]) torus(b,off(m,0,y,0),d,.08,GOLD);
    for (let j=0;j<6;j++) for (let k=0;k<22;k++) {
      const a=(k+j*.5)*TAU/22, d=1.88-j*.044;
      b.geo('bronze',new T.CircleGeometry(.124,8),off(m, d*Math.sin(a),-.91+j*.435, d*Math.cos(a),-.09,a),IRON);
    }
  }
}
function spool(b, p, m) {
  const {r,hh} = p.c;
  b.cyl('wood',m,r*.78,r*.78,hh*2,'#ebba75',36);
  for (const s of [-1,1]) {
    b.cyl('wood',off(m,0,s*(hh-.16),0),r,r,.31,'#d98e51',48);
    torus(b, off(m,0,s*(hh-.095),0),r,.045,GOLD);
  }
  const n = Math.round(hh*8), color = p.color || '#d33230';
  if (p.color) {
    b.cyl('thread',m,r*.804+.145,r*.804+.145,hh*2-.58,color,48);
  } else {
    // The red reel is within touching distance of the spiral. Keep the
    // silhouette of its individual strands without hidden inner tubes.
    const profile = [];
    for (let i=0;i<n;i++) {
      const y=(i+.5)/n*(hh*2-.52)-hh+.26;
      for (const [depth, h] of [[.04,-.12],[.135,-.06],[.145,.025],[.12,.09]])
        profile.push(new T.Vector2(r*.804+depth,y+h));
    }
    b.geo('lacquer',new T.LatheGeometry(profile,40),m,color);
  }
}
function ribbon(b,p) {
  const spiral=p.type==='spiral', arch=p.type==='arch';
  const surface=spiral||arch?'lacquer':'bronze';
  const rows=p.rows, color=spiral?'#b51e21':arch?'#19826c':'#ab603c';
  // The visible ribbon is built directly from the contact triangles.
  const sub=b.sub(surface), base=sub.p.length/3, cols=rows[0].length;
  const C=new T.Color(color);
  for (let j=0;j<rows.length;j++) for(let i=0;i<cols;i++) {
    const x=rows[j][i];
    const across=rows[j][Math.min(cols-1,i+1)].clone().sub(rows[j][Math.max(0,i-1)]);
    const forward=rows[Math.min(rows.length-1,j+1)][i].clone().sub(rows[Math.max(j-1,0)][i]);
    const n=across.cross(forward).normalize();
    sub.p.push(...x); sub.n.push(...n); sub.u.push(i/cols,j/rows.length); sub.c.push(C.r,C.g,C.b);
    if (i && j) {
      const d=base+j*cols+i,a=d-cols-1;
      sub.i.push(a,a+1,d-1, a+1,d,d-1);
    }
  }
  for (const i of [0,cols-1]) {
    const pts=rows.map((r)=>r[i]);
    b.tube('bronze',pts,spiral?.104:.13,GOLD,pts.length,9);
    if (spiral || arch) b.tube('bronze',pts.map((v,j)=>v.clone().lerp(rows[j][1-i],.057).add(new V(0,.016,0))),.021,GOLD,pts.length,6);
  }
  if (arch) {
    for (const k of [3,6,42,45]) b.tube('bronze',rows[k],.053,GOLD,8,6);
    for (const i of [0,1]) {
      const lip = rows.map(row=>row[i].clone().add(new V(0,-.15,0)));
      b.tube('lacquer',lip,.15,'#184938',rows.length,7);
    }
  } else if (!spiral) for(const row of [rows[5],rows[12],rows.at(-6)]) b.tube('bronze',row,.045,'#ffe1a2',18,6);
}
function panels(b,p,m) {
  const {x,y,z}=p.c.h;
  const card=p.type==='card', ruler=p.type==='ruler';
  b.box(card?'lacquer':ruler?'wood':'bronze',m,x,y,z,card?PAPER:ruler?p.color:IRON,{ch:.055});
  if (!ruler && !card) {
    b.box('lacquer',off(m,0,.06,0),x*.93,y,z*.92,'#ba2826');
    return;
  }
  const mat=card?'card'+p.face:'ruler';
  const face=new T.PlaneGeometry(x*2-.055,z*2-.055);
  b.geo(mat,face,off(m,0,y+.006,0,-PI/2));
  if (card) b.geo('card3',face,off(m,0,-y-.006,0,PI/2));
}
function domino(o,i) {
  const b = new MB();
  b.box('lacquer',mat4(new V(0,2.4,0)),1.55,2.4,.36,'#eee3c6',{ch:.108});
  for (const s of [-1,1]) {
    const m = mat4(new V(0,2.4,s*.37),s<0?PI:0);
    b.box('bronze',m,1.29,.021,.024,'#ab6a38');
    for (const k of [-1,1]) {
      const n = (i + (k===1?3:0))%6+1;
      for(const x of [-1,0,1]) for(const y of [-1,0,1]) {
        if (x===0 && y===0 ? n%2===0 : !x || (y===0 ? n<6 : x===y ? n<2 : n<4)) continue;
        b.geo('lacquer',new T.CircleGeometry(.208,16),off(m,x*.79,k*1.09+y*.63,0),s<0?'#341e1e':'#aa2019');
      }
    }
  }
  const tile = b.build();
  o.add(tile);
  return tile;
}
function makeBell() {
  const b=new MB(), m = new T.Matrix4();
  const points=[[.03,.44],[.16,.43],[.29,.35],[.36,.23],[.39,-.04],[.46,-.19],[.57,-.26],[.58,-.33],[.48,-.35],[.4,-.28],[.3,-.12],[.19,.26],[0,.35]];
  b.geo('bronze',new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),32),m,'#ffb733');
  torus(b,off(m,0,-.268,0),.55,.026,'#fff7b0');
  b.ball('bronze',off(m,0,-.355,0),.155,GOLD);
  b.geo('bronze',new T.TorusGeometry(.12,.046,8,24),off(m,0,.53,0),GOLD);
  torus(b,off(m,0,-.135,0),.429,.031,'#ad1624','lacquer');
  torus(b,off(m,0,.118,0),.375,.018,'#ffe890','lumen');
  for(const s of [-1,1]) {
    const m=mat4(new V(s*.67,.14,0),0,0,-s*.24);
    b.box('lacquer',m,.17,.103,.074,'#e42b23');
    b.box('lacquer',off(m,s*.107,-.034,0,0,0,-s*.48),.104,.31,.032,'#dc2320');
  }
  return b.build(false);
}

// The colored swirls are evaluated in each ball's local coordinates, so a
// glancing strike produces visible rolling motion even in a wide shot.
class MarbleView {
  constructor(o, balls) {
    const paint = patch(new T.MeshStandardMaterial({ roughness: .19, metalness: .14 }), {
      key: 'marbles',
      vHead: 'varying vec3 vBall;',
      vBody: 'vBall = position;',
      fHead: 'varying vec3 vBall;',
      fColor: `
        float twist = vBall.y * 2.75 + vBall.z;
        float wave = (vBall.x * cos(twist) + vBall.z * sin(twist)) * .85 + vBall.y * .28;
        float vein = .82 - .82 * smoothstep(.066,.102,abs(wave));
        vein += .57 - .57 * smoothstep(.009,.025,abs(abs(wave)-.151));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.81,.49),vein);
        diffuseColor.rgb *= .5+.5*smoothstep(.0,.76,vWP.y);`,
      fEnd: `
        float rim = 1. - max(0.,dot(normalize(vViewPosition),normal));
        outgoingLight += vec3(.14,.09,.055)*pow(rim,4.);
        outgoingLight += diffuseColor.rgb*.17;`,
    });
    const ball = this.ball = new T.InstancedMesh(new T.SphereGeometry(1,36,22),paint,balls.length);
    ball.castShadow = ball.receiveShadow = true;
    const colors = ['#ff4050','#2590cc','#ffba41','#7048ac','#16ad92','#9d2128','#4590ed','#61ae4d','#dc556a','#ff8d32'];
    colors.forEach((c,i) => ball.setColorAt(i,new T.Color(c)));
    const shade = this.shade = new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-PI/2),new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv;
        void main(){vUv = uv;gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;
        void main(){float d = length(vUv-.5);
          gl_FragColor=vec4(.023,.011,.01, .68*(1.-smoothstep(.02,.48,d)));}`,
    }),balls.length);
    this.matrix = new T.Matrix4();
    this.scale = new V();
    this.origin = new V();
    this.up = new T.Quaternion();
    this.balls = balls;
    o.add(ball,shade);
  }
  update() {
    const { ball, shade, matrix, scale, origin } = this;
    this.balls.forEach(({ p, q, r }, i) => {
      matrix.compose(p,q,scale.setScalar(r));
      ball.setMatrixAt(i,matrix);
      matrix.compose(origin.set(p.x,.018,p.z),this.up,scale.setScalar(1.62*r/Math.max(1,p.y)));
      shade.setMatrixAt(i,matrix);
    });
    for (const m of [ball,shade]) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }
  dispose() { this.ball.material.dispose(); this.shade.material.dispose(); }
}

export class HallView {
  constructor(L) {
    initStone(); stationArt(); this.span=BAY;
    const o = this.o = new T.Group();
    this.floor = new Flagstones(L);
    o.add(this.floor.o);
    this.glow = makeVault(o);
    this.marbles = new MarbleView(o, L.marbles);
    this.architecture = o.children.filter((m) => m.userData.placements);
    this.frustum = new T.Frustum();
    this.vp = new T.Matrix4();
    const b=new MB();
    this.keys = []; this.dominoes=[];
    for (const p of L.pieces) {
      if (p.rows) { ribbon(b,p); continue; }
      const m=at(p.c);
      if (p.type==='book') book(b,p,m);
      else if (p.type==='spool') spool(b,p,m);
      else if (p.type==='rail') {
        const h=p.c.h;
        b.box('wood',m,h.x,h.y,h.z,'#ac4331',{ch:.09});
        b.box('bronze',off(m,0,h.y,0),.08,.019,h.z-.15,GOLD);
        for (let k=-3;k<=3;k++) b.box('bronze',off(m,0,0,k*4.7),h.x+.025,h.y+.023,.08,GOLD);
      } else if (p.type==='key') {
        const key=new MB(), h=p.c.h;
        key.box('lacquer',m,h.x,h.y,h.z-.019,'#fff1d0',{ch:.044});
        // Dark mahogany frame beneath the keybed.
        if (p.h > .3) {
          const base = mat4(new V(p.c.c.x,(p.h-.22)*.5,p.c.c.z));
          b.box('wood',base,3.91,(p.h-.22)*.5,.83,'#804831');
        }
        this.keys[p.i] = key.build(); o.add(this.keys[p.i]);
      } else if (p.type==='blackKey') {
        const h=p.c.h, key=new MB();
        key.box('lacquer',m,h.x,h.y,h.z,'#291d1b',{ch:.068});
        this.keys[12+p.i] = key.build(); o.add(this.keys[12+p.i]);
      } else if (p.type==='domino') {
        const d=domino(o,p.i); d.position.copy(p.c.c).y=0; this.dominoes.push(d);
      } else if (p.c.r) kitchen(b,p,m);
      else panels(b,p,m);
    }
    // Hanging directional plaques, readable well before reaching a station.
    this.signs=[];
    for (const [k,s] of L.stations.entries()) {
      if (!k) continue;
      const name=signTexture(s.name); this.signs.push(name);
      const group = new T.Group();
      group.position.copy(s.pos);
      group.rotation.y=s.yaw;
      const panel = new T.PlaneGeometry(7.25,.91);
      panel.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(1),3));
      const label=new T.Mesh(panel,name);
      label.position.set(0,8.86,-3.7);
      group.add(label);
      o.add(group);
      for (const x of [-3.25,3.25]) {
        const tr = mat4(s.pos,s.yaw);
        b.cyl('bronze',off(tr,x,12.25,-3.7),.025,.025,6.15,GOLD,6);
        b.ball('bronze',off(tr,x,9.31,-3.7),.09,GOLD,10);
      }
    }
    const bell = makeBell();
    this.bells = L.bells.map((data,i)=>{
      const item = i ? bell.clone() : bell;
      item.position.copy(data.pos);
      o.add(item);
      return item;
    });
    const detail=b.build();
    o.add(detail);
    // Flecks suspended in the lamp cones.
    const points=[];
    for (let i=0;i<2100;i++) points.push((hash(i+5)-.5)*145,hash(i+100)*12,(hash(i+353)-.5)*185);
    const geom=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));
    this.motes=new T.Points(geom,new T.PointsMaterial({color:'#ffce7e',size:.032,depthWrite:false,transparent:true,opacity:.18,blending:T.AdditiveBlending}));
    o.add(this.motes);
  }
  update(sim, dt, time) {
    this.time = time;
    this.ride = sim.ride;
    this.marbles.update();
    for (const [i,b] of this.bells.entries()) {
      b.visible=!sim.rung.has(i);
      if (b.visible) {
        b.position.y=sim.level.bells[i].pos.y+.13*Math.sin(time*2.5+i);
        b.rotation.set(0,time*.65,Math.sin(time*3+i)*.19);
      }
    }
    for (let i=0;i<this.dominoes.length;i++) {
      const o=this.dominoes[i], d=sim.level.doors[i];
      o.rotation.x=-d.angle;
      o.position.y=d.offset;
    }
    this.keys.forEach((key,i) => {
      key.position.y=sim.pl.key===i?-.055*Math.exp(-(sim.t-sim.pl.keyTime)*10):0;
    });
    this.motes.position.set(Math.sin(time*.06)*.94,Math.sin(time*.17)*.35,Math.cos(time*.11)*1.1);
  }
  light(r,scene,cam,sky,post,t) {
    const c = cam.c;
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const m of this.architecture) {
      let count = 0;
      for (const { matrix, sphere, color } of m.userData.placements) {
        const center = sphere.center;
        const range = m.userData.range;
        // Base all parts of a vault bay on its origin, including the pendant
        // and decorative ribs, so detail tiers never leave a gap.
        if (range) {
          const dx = matrix.elements[12] - c.position.x, dz = matrix.elements[14] - c.position.z;
          if ((dx * dx + dz * dz < 54 ** 2) !== (range === 'near')) continue;
        }
        const real = this.frustum.intersectsSphere(sphere);
        center.y *= -1;
        const mirror = t.wet && this.frustum.intersectsSphere(sphere);
        center.y *= -1;
        if (!real && !mirror && (!m.castShadow || center.distanceToSquared(c.position) > 35 ** 2)) continue;
        m.setMatrixAt(count, matrix); m.setColorAt(count, color); count++;
      }
      m.count = count;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
    sky.sun.intensity=sky.theme.si*(.54+.46*t.lamps);
    this.glow.material.uniforms.uLamp.value=t.lamps;
    this.glow.material.uniforms.uScale.value=r.domElement.height;
    post.fin.uniforms.uExp.value=sky.theme.exp*t.exposure;
    post.fin.uniforms.uBloom.value=t.glow;
    this.floor.reflect(r,scene,cam.c,t,this.time,this.ride);
  }
  localize(stations) {
    this.signs.forEach((material, i) => drawSign(material.map, stations[i+1].name));
  }
  dispose() {
    const seen=new Set();
    this.o.traverse((o)=>{
      if(o.geometry&&!seen.has(o.geometry)){o.geometry.dispose();seen.add(o.geometry);}
      if(o.isInstancedMesh) o.dispose();
    });
    this.signs.forEach((m)=>{ m.map.dispose(); m.dispose(); });
    this.motes.material.dispose(); this.glow.material.dispose();
    this.floor.dispose();
    this.marbles.dispose();
  }
}
