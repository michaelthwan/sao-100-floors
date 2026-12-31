// 村裡的牲口：牛、綿羊、山羊。會低頭吃草、抬頭、轉身和走幾步，不離開圍欄。前方為 +Z，單位公尺。
// 一村的牲口一次畫完，影子一次。姿勢存在一張小貼圖，由著色器擺腿；踏地的腳相對地面不動。
import * as THREE from 'three';
import { animal, FACE, FORM } from '../creatures/herd-shapes.js';

const { sin, cos, PI, hypot, min, max, abs, atan2 } = Math;
// 背高、半身長、半身寬，用於影子和步幅
const SPEC = { cow:{ back:1.18, len:.82, girth:.40 }, sheep:{ back:.66, len:.46, girth:.30 }, goat:{ back:.68, len:.46, girth:.21 } };
// 形體只算一次，各村共用
const made = new Map(), shape = (kind, level) => { const key = kind + level; if (!made.has(key)) made.set(key, animal(kind, level)); return made.get(key); };
// 走路的尺寸：腿前後的位置、步幅、抬腳高度、速度、轉身快慢、離欄距離、碰撞半徑、鼻尖和臀部
const GAIT = Object.fromEntries(Object.entries(SPEC).map(([kind, s]) => { const k = s.back / 1.18, F = FORM[kind], [, fz, bz] = F.home; return [kind, { hip:(fz - bz) / 2, step:.50 * k, lift:.09 * k, speed:kind === 'cow' ? .55 : .48, turn:kind === 'cow' ? .5 : .85, keep:kind === 'cow' ? 1.75 : 1.05, r:kind === 'cow' ? .75 : .42, nose:F.poll[1] + F.long * cos(F.tip) + .05 * k, rump:s.len * .8, tall:kind === 'cow' ? 1.5 : .9 }]; }));
const DUTY = .65, STRIDE = 24, LAG = [.25, .75, 0, .5], LEVELS = 3, REACH = [10, 28], wrap = a => a - PI * 2 * Math.round(a / (PI * 2)), limit = (v, k) => max(-k, min(k, v));
// 在多邊形內離邊的距離，外面為負
function margin(pen, x, z) {
  let d = 1e9, inside = false;
  for (let i = 0, j = pen.length - 1; i < pen.length; j = i++) {
    const [ax, az] = pen[j], [bx, bz] = pen[i], dx = bx - ax, dz = bz - az, t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = min(d, hypot(x - ax - dx * t, z - az - dz * t));
    if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside ? d : -d;
}

const posing = `
  int who=int(getIndirectIndex(gl_DrawID)); vec4 go=texelFetch(herd,ivec2(0,who),0), mood=texelFetch(herd,ivec2(1,who),0), form=texelFetch(herd,ivec2(2,who),0), self=texelFetch(herd,ivec2(3,who),0);
  vCoat=vec4(position,step(.1,fract(rig.z))); vSelf=vec3(self.xy,rig.x);
  float t=uTime+mood.z*9.;
  if(rig.x>0.){ // 頭頸：低頭、嚼草、左右看
    float a=(mood.x*form.w+.05*sin(t*1.9)*(1.-mood.x)+.045*mood.x*sin(t*5.2)*step(.7,rig.x))*rig.x, c=cos(a), n=sin(a), yw=rig.x*mood.y, cy=cos(yw), sy=sin(yw);
    vec3 p=transformed-vec3(0.,form.xy); p=vec3(p.x,p.y*c-p.z*n,p.z*c+p.y*n); p.xz=vec2(p.x*cy+p.z*sy,p.z*cy-p.x*sy); transformed=p+vec3(0.,form.xy); transformed.y-=self.w*mood.x*rig.x;
    vec3 o=normal; o=vec3(o.x,o.y*c-o.z*n,o.z*c+o.y*n); o.xz=vec2(o.x*cy+o.z*sy,o.z*cy-o.x*sy); vNormal=normalize(normalMatrix*(mat3(batchingMatrix)*o)); // 光照跟著頭轉
  }
  transformed.x+=rig.y*rig.y*.16*sin(t*1.6)*(.5+.5*sin(t*.43));
  float bob=go.w*.16*cos(go.x*2.);
  if(rig.z>.5){
    // 腳的位移由程式算：踏地時鎖在世界的一點，抬起時移到下一個落腳點
    int leg=int(rig.z+.5)-1; float u=fract(go.x/6.28318+(leg==2?0.:leg==0?.25:leg==3?.5:.75)), up=u<${DUTY}?0.:sin((u-${DUTY})/${(1 - DUTY).toFixed(2)}*3.14159); vec4 pair=texelFetch(herd,ivec2(4+leg/2,who),0); vec2 shift=leg%2==0?pair.xy:pair.zw; float home=leg<2?form.z:-form.z;
    transformed.xz+=shift*rig.w; transformed.z+=up*go.w*(leg<2?1.2:.6)*sin(rig.w*3.14159); // 抬腳時膝向前，蹄尖向下
    transformed.y-=up*go.w*5.*(position.z-home)*smoothstep(.72,.95,rig.w); transformed.y+=up*go.w*smoothstep(.1,1.,rig.w)+bob*(1.-rig.w);
  } else transformed.y+=bob;`;
// 毛色按未擺動的身體位置在著色器算，邊緣清楚。每隻的斑塊不同
const COAT = `
  if(vCoat.w>.5){
    int kind=int(vSelf.x+.5); vec3 q=vCoat.xyz, own=q+vec3(vSelf.y*17.,vSelf.y*5.,vSelf.y*31.), paint=vec3(1.);
    vec4 F=face[kind]; vec2 d=q.yz-F.xy; float a=(d.y*cos(F.z)-d.x*sin(F.z))/F.w, n=(d.x*cos(F.z)+d.y*sin(F.z))/F.w, side=abs(q.x)/F.w, head=smoothstep(.985,.999,vSelf.z);
    float px=length(fwidth(q))+.0005, ragged=(fur(own*vec3(70.,26.,70.))-.5)*.05;
    if(kind==0){
      vec3 cream=vec3(.83,.74,.60), brown=mix(vec3(.235,.074,.024),vec3(.105,.036,.017),step(.6,vSelf.y));
      vec3 w=own+.22*vec3(fur(own*3.1),fur(own*3.1+9.),fur(own*3.1+21.)); float f=fur(w*vec3(2.1,2.3,2.5))-.47+ragged;
      f+=.45*smoothstep(.45,1.,vSelf.z)-.5*smoothstep(.62,.42,q.y)-.25*smoothstep(.95,.75,q.y);
      f=mix(f,min(side-.085-.16*smoothstep(.45,.85,a)-.05*sin(a*7.+vSelf.y*20.),.78-a)+ragged*.6,head);
      paint=mix(cream,brown,smoothstep(-px*1.2,px*1.2,f));
      paint=mix(paint,vec3(.60,.33,.27),head*smoothstep(.84,.90,a+ragged)); paint*=1.-.65*head*smoothstep(.80,.86,a)*smoothstep(.010,.004,abs(n+.235-.05*side)); // 嘴縫
    }else if(kind==2){
      vec3 tan_=mix(vec3(.55,.36,.18),vec3(.66,.52,.34),step(.55,vSelf.y)), dark=vec3(.125,.055,.026), pale=vec3(.76,.66,.48); paint=tan_;
      paint=mix(paint,pale,smoothstep(-.03,.03,.545+ragged-q.y)*(1.-head)*step(.40,q.y));
      paint=mix(paint,dark,(1.-head)*smoothstep(.012,-.012,abs(q.x)-.030-ragged*.4)*smoothstep(.70,.74,q.y));
      paint=mix(paint,dark,smoothstep(-.02,.02,q.z-.20-.10*sin(q.y*9.)+ragged)*smoothstep(.50,.56,q.y)*(1.-head)*step(.35,vSelf.y));
      paint=mix(paint,dark,smoothstep(.02,-.02,q.y-.33+ragged)*(1.-head));
      paint=mix(paint,mix(dark,pale,smoothstep(.03,-.03,abs(side-.15-.05*a)-.045)*smoothstep(.12,.2,a)),head*smoothstep(-.05,.08,a+ragged));
      paint=mix(paint,vec3(.70,.58,.42),head*smoothstep(.82,.90,a+ragged));
    }
    else if(kind==1){ // 羊毛的捲紋
      float curl=fur(q*vec3(34.,46.,34.)+2.5*fur(q*19.)), crimp=.5+.5*sin(q.y*260.+9.*curl+q.z*60.); paint*=mix(1.,.70+.36*curl+.12*crimp*smoothstep(.006,.002,px),(1.-head)*smoothstep(.02,.006,px));
    }
    // 順毛的細紋，遠看時淡出
    float hair=fur(own*vec3(150.,38.,75.)); paint*=1.+(hair-.5)*.30*smoothstep(.012,.002,px);
    diffuseColor.rgb*=paint;
  }`;
const FUR = `varying vec4 vCoat; varying vec3 vSelf; uniform vec4 face[3];
  float grain(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float fur(vec3 p){ p+=40.; vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0.,1.);
    return mix(mix(mix(grain(i),grain(i+e.yxx),f.x),mix(grain(i+e.xyx),grain(i+e.yyx),f.x),f.y),mix(mix(grain(i+e.xxy),grain(i+e.yxy),f.x),mix(grain(i+e.xyy),grain(i+e.yyy),f.x),f.y),f.z); }
`;

// 地上的影子：身體沿陽光方向投下，腳邊另有接觸影
function shadeSkin(cast) {
  const m = new THREE.MeshLambertMaterial({ color:'#fff', transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
  Object.assign(m, { blending:THREE.CustomBlending, blendSrc:THREE.DstColorFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor });
  m.onBeforeCompile = q => {
    q.uniforms.sunward = cast;
    q.vertexShader = 'attribute vec4 body; uniform vec2 sunward; varying vec2 vAt; flat varying vec4 vBody;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      // 平面只蓋住影子的範圍
      vec2 slide=sunward*body.z; float half_=body.x+body.y+.25; vec2 at=position.xz*(vec2(half_)+abs(slide)*.5)+slide*.5; transformed=vec3(at.x,0.,at.y);
      float c=cos(body.w), s=sin(body.w); vec2 d=at; vAt=vec2(d.x*c-d.y*s,d.x*s+d.y*c); vBody=body;`);
    q.fragmentShader = 'uniform vec2 sunward; varying vec2 vAt; flat varying vec4 vBody;\n' + q.fragmentShader.replace('#include <opaque_fragment>', `
      float c=cos(vBody.w), s=sin(vBody.w); vec2 slide=vec2(sunward.x*c-sunward.y*s,sunward.x*s+sunward.y*c)*vBody.z; float L=vBody.x-vBody.y*.4, R=vBody.y, soft=.10+.05*length(slide);
      vec2 p=vAt-slide; float trunk=1.-smoothstep(R-soft,R+soft,length(vec2(p.x,p.y-clamp(p.y,-L,L))));
      vec2 h=p-vec2(0.,vBody.x*1.45); float head=1.-smoothstep(R*.3,R*.8,length(h*vec2(1.,.6)));
      float k=dot(vAt,slide)/max(dot(slide,slide),.01), legs=0.; // 四條腿的影
      vec2 w=vAt-slide*clamp(k,0.,1.); for(int i=0;i<4;i++){ vec2 f=vec2(i%2==0?1.:-1.,i<2?1.:-1.)*vec2(R*.56,vBody.x*.7), o=vAt-f; float e=clamp(dot(o,slide)/max(dot(slide,slide),.01),0.,1.); legs=max(legs,1.-smoothstep(R*.12,R*.34,length(o-slide*e))); }
      float touch=.30*(1.-smoothstep(.2,1.15,length(vAt/vec2(R*1.35,vBody.x*1.25)))), lit=clamp(reflectedLight.directDiffuse.g*1.6,0.,1.);
      diffuseColor.a=max(max(max(trunk,head*.9),legs*.8)*.50*lit,touch); outgoingLight=vec3(.13,.145,.21)*diffuseColor.a;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'herd-shade-1';
  return m;
}

// herds：[種類, [[x, z, 朝向, 大小]…]]。pens 為圍欄的多邊形；欄外的牲口繫在原地附近。座標以 at（[x, z, 地面高度]）為原點
export function flock(kit, at, herds, pens, clock, name) {
  const [OX, OZ, OY] = at, random = kit.randomizer(7100 + herds.length * 31 + (OX | 0)), between = (a, b) => a + (b - a) * random(), g = (x, z) => kit.height(x + OX, z + OZ) - OY;
  const kinds = herds.map(h => h[0]), shapes = kinds.map(kind => Array.from({ length:LEVELS }, (_, l) => shape(kind, l))), all = shapes.flat(), facts = Object.fromEntries(kinds.map((k, i) => [k, shapes[i].map(q => q.index.count / 3)]));
  const list = herds.flatMap(([kind, spots], form) => spots.map(([x, z, yaw, size = 1]) => ({ kind, form, x, z, y:0, yaw, size, G:GAIT[kind], S:SPEC[kind], F:FORM[kind], pen:null, v:0, w:0, phase:random() * 6, down:random() < .75 ? 1 : 0, look:0, goal:null, wait:between(2, 16), mood:'eat', level:-1, seen:false })));
  for (const a of list) { a.pen = pens.find(p => margin(p, a.x, a.z) > 0) ?? [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]].map(([x, z]) => [a.x + x, a.z + z]); a.keep = a.G.keep * max(.7, a.size); a.y = g(a.x, a.z); }
  const n = list.length, data = new Float32Array(n * STRIDE), texture = new THREE.DataTexture(data, STRIDE / 4, n, THREE.RGBAFormat, THREE.FloatType);
  list.forEach((a, i) => { a.i = i; data.set([a.phase, 0, 0, 0, a.down, 0, random(), 0, ...a.F.pivot, a.G.hip, a.F.bow, ['cow', 'sheep', 'goat'].indexOf(a.kind), (i * .618 + .13) % 1, a.F.home[0], a.F.reach], i * STRIDE); }); texture.needsUpdate = true;
  const skin = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }), herd = { value:texture }, cast = { value:new THREE.Vector2() };
  skin.onBeforeCompile = q => { q.uniforms.uTime = clock; q.uniforms.herd = herd; q.uniforms.face = { value:FACE.map(f => new THREE.Vector4(...f)) }; q.vertexShader = 'attribute vec4 rig; varying vec4 vCoat; varying vec3 vSelf; uniform float uTime; uniform highp sampler2D herd;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + posing); q.fragmentShader = FUR + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + COAT).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vCoat.w>.5) normal=normalize(vNormal);'); };
  skin.customProgramCacheKey = () => 'herd-2';
  const mesh = new THREE.BatchedMesh(n, all.reduce((s, q) => s + q.attributes.position.count, 0), all.reduce((s, q) => s + q.index.count, 0), skin), forms = shapes.map(l => l.map(q => mesh.addGeometry(q)));
  mesh.name = name + '-herd'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), body = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); plane.setAttribute('body', body);
  const shade = new THREE.InstancedMesh(plane, shadeSkin(cast), n); shade.name = name + '-herd-shade'; shade.receiveShadow = true; shade.frustumCulled = false; shade.renderOrder = 2;
  const matrix = new THREE.Matrix4(), lean = new THREE.Quaternion(), spin = new THREE.Quaternion(), place = new THREE.Vector3(), scale = new THREE.Vector3(), up = THREE.Object3D.DEFAULT_UP, normal = new THREE.Vector3();
  function stand(a) {
    lean.setFromUnitVectors(up, kit.terrain.normal(a.x + OX, a.z + OZ, normal));
    shade.setMatrixAt(a.i, matrix.compose(place.set(a.x, a.y + .03, a.z), lean, scale.setScalar(1)));
    mesh.setMatrixAt(a.i, matrix.compose(place.set(a.x, a.y, a.z), lean.multiply(spin.setFromAxisAngle(up, a.yaw)), scale.setScalar(a.size)));
    body.setXYZW(a.i, a.S.len * a.size, a.S.girth * a.size, a.S.back * a.size, a.yaw); body.needsUpdate = shade.instanceMatrix.needsUpdate = true;
  }
  for (const a of list) { mesh.addInstance(forms[a.form][LEVELS - 1]); stand(a); }
  const movers = list.map(a => ({ get x() { return a.x + OX; }, get z() { return a.z + OZ; }, get y() { return a.y + OY; }, r:a.G.r * a.size, tall:a.G.tall * a.size }));

  // 站在這裡會否碰到欄杆、水槽或其他牲口
  const solid = (x, z, y) => kit.walk?.blocked(x + OX - kit.TX, z + OZ - kit.TZ, y + OY) ?? false;
  function fits(a, x, z, yaw, from) {
    const m = margin(a.pen, x, z); if (m < a.keep && m < from) return false;
    const s = sin(yaw), c = cos(yaw), y = g(x, z), k = a.size;
    for (const d of [a.G.nose * k, 0, -a.G.rump * k]) if (solid(x + s * d, z + c * d, y)) return false;
    for (const b of list) if (b !== a) { const far = hypot(b.x - x, b.z - z), need = (a.G.rump * k + b.G.rump * b.size) * 1.15 + .35; if (far < need && far < hypot(b.x - a.x, b.z - a.z)) return false; }
    return true;
  }
  const steer = (a, x, z, yaw) => { const [tx, tz] = a.goal, far = hypot(tx - x, tz - z), off = wrap(atan2(tx - x, tz - z) - yaw); return [min(a.G.speed * (1 - min(.8, abs(off) / 1.3)), .12 + far * .7), limit(off * 1.6, a.G.turn), far]; };
  // 先在心裡走一遍，全程沒有阻礙才出發
  function plan(a) {
    for (let i = 0; i < 9; i++) {
      const way = a.yaw + between(-1, 1) * (i < 5 ? 1.1 : 2.8), far = between(1.6, a.kind === 'cow' ? 5.5 : 4); a.goal = [a.x + sin(way) * far, a.z + cos(way) * far];
      let { x, z, yaw } = a, good = margin(a.pen, ...a.goal) > a.keep, last = margin(a.pen, x, z);
      for (let k = 0; good && k < 90; k++) { const [v, w, d] = steer(a, x, z, yaw); if (d < .3) break; yaw += w * .2; x += sin(yaw) * v * .2; z += cos(yaw) * v * .2; if (k % 2) { good = fits(a, x, z, yaw, last); last = margin(a.pen, x, z); } if (k === 89) good = false; }
      if (good) return true;
    }
    a.goal = null; return false;
  }
  // 四隻腳。f.x、f.z 為踏地點，f.sx、f.sz 為離原位的位移（未計大小）
  function pace(a, need, dt, o) {
    const beat = need > 0 ? max(.45, need * DUTY / a.G.step) : .7, hold = DUTY / beat, c = cos(a.yaw), s = sin(a.yaw), hx = a.F.home[0], hz = a.G.hip;
    a.feet ??= LAG.map(() => ({ sx:0, sz:0, air:false, x:null }));
    a.phase = (a.phase + beat * dt * PI * 2) % (PI * 2); data[o] = a.phase; data[o + 3] = a.G.lift * (need > 0 ? min(1, .45 + need * 2.5) : .45);
    a.feet.forEach((f, i) => {
      const X = i % 2 ? -hx : hx, Z = i < 2 ? hz : -hz, u = (a.phase / (PI * 2) + LAG[i]) % 1, place = () => { const x = (X + f.sx) * a.size, z = (Z + f.sz) * a.size; f.x = a.x + x * c + z * s; f.z = a.z - x * s + z * c; };
      if (u < DUTY) { if (f.air || f.x === null) { if (f.air) { f.sx = f.gx; f.sz = f.gz; } f.air = false; place(); } const x = f.x - a.x, z = f.z - a.z; f.sx = (x * c - z * s) / a.size - X; f.sz = (x * s + z * c) / a.size - Z; }
      else {
        if (!f.air) { f.air = true; f.fx = f.sx; f.fz = f.sz; }
        const q = (u - DUTY) / (1 - DUTY), k = q * q * (3 - 2 * q), b = a.w * hold * .5; f.gx = X * cos(b) + Z * sin(b) - X; f.gz = Z * cos(b) - X * sin(b) - Z + a.v * hold * .5 / a.size; f.sx = f.fx + (f.gx - f.fx) * k; f.sz = f.fz + (f.gz - f.fz) * k;
      }
      data[o + 16 + i * 2] = f.sx; data[o + 17 + i * 2] = f.sz;
    });
  }
  let still = false;
  function live(a, dt, eye, night) {
    const px = eye.x - OX - a.x, pz = eye.z - OZ - a.z, near = abs(eye.y - 1.7 - OY - a.y) < 2 ? hypot(px, pz) : 1e9, ahead = near < 2.6 * max(.7, a.S.back) && cos(atan2(px, pz) - a.yaw) > .1;
    let v = 0, w = 0, head = 0;
    if (a.mood === 'eat') { head = 1; if ((a.wait -= dt) < 0) { a.mood = 'rest'; a.wait = between(1.6, 5) * (night ? 6 : 1); } }
    else if (a.mood === 'rest') { if ((a.wait -= dt) < 0) { if (random() < (night ? .25 : .8) && !ahead && plan(a)) { a.mood = 'walk'; a.wait = 40; } else { a.mood = 'eat'; a.wait = between(8, 22); } } }
    else {
      const [sv, sw, far] = steer(a, a.x, a.z, a.yaw); v = sv; w = sw;
      const block = list.some(b => b !== a && hypot(b.x - a.x, b.z - a.z) < (a.G.r * a.size + b.G.r * b.size) * 1.5 && cos(atan2(b.x - a.x, b.z - a.z) - a.yaw) > .2);
      if (far < .3 || ahead || block || (a.wait -= dt) < 0) { v = w = 0; a.mood = random() < .75 ? 'eat' : 'rest'; a.wait = between(6, 20); }
    }
    a.v += limit(v - a.v, .5 * dt); a.w += limit(w - a.w, 1.4 * dt); if (a.v < .004 && !v) a.v = 0; if (abs(a.w) < .004 && !w) a.w = 0;
    const need = hypot(a.v, a.w * a.G.hip * a.size) / a.size, o = a.i * STRIDE;
    if (need > 0) { a.yaw = wrap(a.yaw + a.w * dt); a.x += sin(a.yaw) * a.v * dt; a.z += cos(a.yaw) * a.v * dt; a.y = g(a.x, a.z); stand(a); }
    // 停下後，未回到原位的腳各補一步
    if (need > 0 || a.feet?.some(f => f.air || hypot(f.sx, f.sz) > .02)) pace(a, need, dt, o); else data[o + 3] = 0;
    a.down += limit(head - a.down, .9 * dt);
    // 抬頭時望向走近的人
    const glance = near < 7 ? limit(wrap(atan2(px, pz) - a.yaw), .8) : .3 * sin(clock.value * .37 + a.i * 3); a.look += (glance * (1 - a.down) - a.look) * min(1, 2.5 * dt);
    data[o + 4] = a.down * a.down * (3 - 2 * a.down); data[o + 5] = a.look;
  }
  let wait = 0;
  return { meshes:[mesh, shade], movers, facts, list,
    update(dt, eye, shown) {
      mesh.visible = shade.visible = shown; if (!shown) return;
      const k = kit.detail.value, night = kit.lamp.value > .5;
      if (abs(cast.value.x * kit.aim.y + kit.aim.x) + abs(cast.value.y * kit.aim.y + kit.aim.z) > .002) { const l = hypot(kit.aim.x, kit.aim.z), h = min(2.6, l / max(.05, kit.aim.y)) / max(l, .01); cast.value.set(-kit.aim.x * h, -kit.aim.z * h); }
      if ((wait -= dt) < 0) { wait = .25; for (const a of list) { const d = hypot(a.x + OX - eye.x, a.y + OY - eye.y, a.z + OZ - eye.z); let l = 0; while (l < LEVELS - 1 && d - (a.level > l ? 0 : 1.2) > REACH[l] * k) l++; if (l !== a.level) { a.level = l; mesh.setGeometryIdAt(a.i, forms[a.form][l]); } } }
      if (still) return;
      for (const a of list) live(a, min(dt, .1), eye, night);
      texture.needsUpdate = true;
    }, hold(on) { still = on; } };
}
