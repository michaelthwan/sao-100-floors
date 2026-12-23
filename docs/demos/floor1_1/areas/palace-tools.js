// 黑鐵宮的建模工具。所有零件按材質合併，UV 以公尺為單位，供鐵板接縫使用。
import * as THREE from 'three';

const { sin, cos, tan, acos, hypot, PI } = Math;
const LEAN = .28;   // 尖拱的偏心

export const at = (x, y, z, yaw = 0, pitch = 0) =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')).setPosition(x, y, z);

// 尖拱輪廓，由右下角經拱頂到左下角。
export function archLine(r, spring, n = 4) {
  const c = LEAN * r, R = r + c, end = acos(c / R), right = [[r, 0]];
  for (let i = 0; i <= n; i++) right.push([R * cos(end * i / n) - c, spring + R * sin(end * i / n)]);
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
}
const shapeOf = points => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

// tones: { 名稱:{ mat, color?, plates? } }。同一材質的不同色調用頂點色分開。
// tone.make：四個數，寫入頂點屬性 make。第四個數由 pen.tag 提供，用來分開每扇窗。
export function sculptor(tones) {
  const pen = { tag:0 };
  const bins = new Map(), v = new THREE.Vector3(), w = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  function face(name, m, points, uvs, normals) {
    const tone = tones[name];
    if (!bins.has(tone.mat)) bins.set(tone.mat, { p:[], n:[], u:[], c:[], k:[] });
    const bin = bins.get(tone.mat);
    turn.setFromMatrix4(m);
    e1.set(...points[1]).sub(v.set(...points[0])); e2.set(...points[2]).sub(v);
    w.crossVectors(e1, e2);
    if (w.lengthSq() < 1e-12 && points[3]) w.crossVectors(e2, e1.set(...points[3]).sub(v));
    const flat = w.normalize().toArray();
    for (const i of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      v.set(...points[i]).applyMatrix4(m); bin.p.push(v.x, v.y, v.z);
      v.set(...(normals?.[i] ?? flat)).applyMatrix3(turn).normalize(); bin.n.push(v.x, v.y, v.z);
      // 沒有接縫的零件用負值標記
      if (tone.plates) bin.u.push(...(uvs?.[i] ?? points[i].slice(0, 2))); else bin.u.push(-99, -99);
      if (tone.color) bin.c.push(tone.color.r, tone.color.g, tone.color.b);
      if (tone.make) bin.k.push(...tone.make, pen.tag);
    }
  }
  // 底面置於 y 的長方體。faces 只列出看得見的面：f 前、b 後、l 左、r 右、t 頂、u 底
  function box(name, m, bw, bh, bd, faces = 'fblrt', x = 0, y = 0, z = 0, cap = 1) {
    const X = bw / 2, Z = bd / 2, P = (sx, up, sz) => [x + sx * X * (up ? cap : 1), y + up * bh, z + sz * Z * (up ? cap : 1)];
    const rect = (a, b) => [[0, 0], [a, 0], [a, b], [0, b]];
    const all = {
      f:[[P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1)], rect(bw, bh)], b:[[P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1)], rect(bw, bh)],
      r:[[P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1)], rect(bd, bh)], l:[[P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1)], rect(bd, bh)],
      t:[[P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], rect(bw, bd)], u:[[P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1)], rect(bw, bd)],
    };
    for (const f of faces) face(name, m, ...all[f]);
  }
  // 旋轉體。profile 由下而上列出 [半徑, 高]。soft 令圓周平滑，round 令剖面平滑。
  function lathe(name, m, profile, { n = 12, from = 0, to = PI * 2, soft = false, round = false, unit = 0, inside = false } = {}) {
    const up = profile.map(p => p[1]), seg = [], big = Math.max(...profile.map(p => p[0]));
    let length = 0;
    const along = [0];
    for (let j = 1; j < profile.length; j++) {
      const dr = profile[j][0] - profile[j - 1][0], dy = up[j] - up[j - 1], l = hypot(dr, dy) || 1;
      seg.push([dy / l, -dr / l]); along.push(length += l);
    }
    const mean = (a, b) => { const l = hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    for (let j = 0; j < seg.length; j++) {
      const lo = round && j ? mean(seg[j - 1], seg[j]) : seg[j], hi = round && j + 1 < seg.length ? mean(seg[j], seg[j + 1]) : seg[j];
      const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
      for (let i = 0; i < n; i++) {
        const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n, k = unit ? unit / (PI * 2) : big;
        const P = (r, y, t) => [r * sin(t), y, r * cos(t)], N = (q, t) => [q[0] * sin(t), q[1], q[0] * cos(t)];
        const pts = [P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a)], uv = [[a * k, along[j]], [b * k, along[j]], [b * k, along[j + 1]], [a * k, along[j + 1]]];
        const ns = soft ? [N(lo, a), N(lo, b), N(hi, b), N(hi, a)] : null;
        // inside：面向軸心，用於室內
        if (inside) { pts.reverse(); uv.reverse(); if (ns) { ns.reverse(); for (const q of ns) for (let t = 0; t < 3; t++) q[t] *= -1; } if (r1 < .002) face(name, m, pts.slice(1), uv.slice(1), ns?.slice(1)); else face(name, m, pts, uv, ns); }
        else if (r0 < .002) face(name, m, [pts[0], pts[2], pts[3]], [uv[0], uv[2], uv[3]], ns && [ns[0], ns[2], ns[3]]);
        else if (r1 < .002) face(name, m, pts.slice(0, 3), uv.slice(0, 3), ns?.slice(0, 3));
        else face(name, m, pts, uv, ns);
      }
    }
  }
  function sheet(name, m, points, z = 0, holes = []) {
    const shape = shapeOf(points);
    for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ShapeGeometry(shape), p = g.attributes.position, idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) face(name, m, [0, 1, 2].map(k => [p.getX(idx[i + k]), p.getY(idx[i + k]), z]));
  }
  // 沿拱線的一圈：正面、外側、內側。d 為內側向牆內的深度。
  function hoop(name, m, { x = 0, y = 0, r, s, n = 4 }, wide, z1, z0, inner = null) {
    const a = archLine(r, s, n), b = archLine(r + wide, s, n), q = ([px, py], z) => [px + x, py + y, z];
    for (let i = 1; i < a.length; i++) {
      face(name, m, [q(a[i - 1], z1), q(b[i - 1], z1), q(b[i], z1), q(a[i], z1)]);
      face(name, m, [q(b[i - 1], z1), q(b[i - 1], z0), q(b[i], z0), q(b[i], z1)]);
      if (inner !== null) face(name, m, [q(a[i - 1], z1), q(a[i], z1), q(a[i], inner), q(a[i - 1], inner)]);
    }
  }
  // 有深度的窗：拱邊、窗框、玻璃、窗台。
  function light(m, o) {
    const { x = 0, y, r, s, n = 4, d = .6, rim = .3, bars = 2 } = o;
    pen.tag = (pen.tag * 7.13 + .2137) % 1;
    hoop('pale', m, o, rim, .2, 0, -d);
    sheet('glass', m, archLine(r, s, n).map(([a, b]) => [a + x, b + y]), -d);
    box('dark', m, .14 + r * .05, s + r * .95, .16, 'flr', x, y, -d + .08);
    for (let i = 1; i <= bars; i++) box('dark', m, r * 2, .13, .1, 'ft', x, y + s * i / bars - .06, -d + .05);
    box('pale', m, (r + rim) * 2 + .3, .3, .5, 'flrtu', x, y - .3, .12);
    // 窗台內側。缺了這面會透出後方的地面
    box('pale', m, r * 2, .02, d, 't', x, y - .02, -d / 2);
  }
  // 平面牆身，連窗洞。
  function wall(name, m, width, y0, y1, lights = []) {
    const X = width / 2, holes = lights.map(o => archLine(o.r, o.s, o.n ?? 4).map(([a, b]) => [a + (o.x ?? 0), b + o.y]));
    sheet(name, m, [[-X, y0], [X, y0], [X, y1], [-X, y1]], 0, holes);
    for (const o of lights) light(m, o);
  }
  // 沿圓頂的一條肋。width 隨半徑收窄。
  function rib(name, m, profile, angle, width, high) {
    const s = sin(angle), c = cos(angle), big = Math.max(...profile.map(p => p[0]));
    const P = ([r, y], side, lift) => { const k = width / 2 * (.35 + .65 * r / big) * side, R = r + lift; return [R * s + k * c, y + lift * .5, R * c - k * s]; };
    // 頂面法線沿弧線平滑，避免逐段反光
    const N = j => { const p = profile[Math.max(0, j - 1)], q = profile[Math.min(profile.length - 1, j + 1)], dr = q[0] - p[0], dy = q[1] - p[1], l = hypot(dr, dy); return [dy / l * s, -dr / l, dy / l * c]; };
    for (let j = 1; j < profile.length; j++) {
      const a = profile[j - 1], b = profile[j], lo = N(j - 1), hi = N(j);
      face(name, m, [P(a, -1, high), P(a, 1, high), P(b, 1, high), P(b, -1, high)], null, [lo, lo, hi, hi]);
      face(name, m, [P(a, 1, high), P(a, 1, -.1), P(b, 1, -.1), P(b, 1, high)]);
      face(name, m, [P(a, -1, -.1), P(a, -1, high), P(b, -1, high), P(b, -1, -.1)]);
    }
  }
  // 沿多邊形外牆的線腳。profile 以離牆距離和高度列出。
  function band(name, m, apothem, n, first, last, profile) {
    const step = PI * 2 / n;
    lathe(name, m, profile.map(([o, y]) => [(apothem + o) / cos(PI / n), y]), { n:last - first + 1, from:(first - .5) * step, to:(last + .5) * step });
  }
  // buried：回傳某點是否藏在建築內部。三個角都藏住的面不建立
  function finish(group, buried = null) {
    for (const [mat, b] of bins) {
      if (buried) {
        const kept = [];
        for (let t = 0; t < b.p.length / 9; t++) if (![0, 3, 6].every(v => buried(b.p[t * 9 + v], b.p[t * 9 + v + 1], b.p[t * 9 + v + 2]))) kept.push(t);
        for (const [key, size] of [['p', 9], ['n', 9], ['u', 6], ['c', 9], ['k', 12]]) if (b[key].length) b[key] = kept.flatMap(t => b[key].slice(t * size, t * size + size));
      }
      const g = new THREE.BufferGeometry(), put = (key, data, size) => g.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
      put('position', b.p, 3); put('normal', b.n, 3); put('uv', b.u, 2);
      if (b.c.length) put('color', b.c, 3);
      if (b.k.length) put('make', b.k, 4);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return { face, box, lathe, sheet, hoop, light, wall, rib, band, finish, pen };
}

export const side = (apothem, n) => 2 * apothem * tan(PI / n);

export const NOISE = `
  float ironHash(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float ironNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(ironHash(i),ironHash(i+vec2(1.,0.)),f.x),mix(ironHash(i+vec2(0.,1.)),ironHash(i+vec2(1.)),f.x),f.y);}
  vec3 ironBump(vec3 at,vec3 n,float h){
    vec3 sx=dFdx(at),sy=dFdy(at),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1);
    return normalize(abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2)+1e-9*n);
  }`;
function weave(mat, key, varyings, vertex, paint, normal) {
  mat.vertexColors = true;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = s => {
    s.vertexShader = varyings + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex);
    s.fragmentShader = varyings + NOISE + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat relief=0.;' + paint)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal ?? ''}\nnormal=ironBump(-vViewPosition,normal,relief);`);
  };
  return mat;
}
// 鉚接鐵板：接縫、每塊深淺不同，近看有鉚釘和鍛痕。
// 屬性 make 為 [粗糙度, 金屬感, 種類, 標籤]。種類：0 金屬、1 窗、2 火焰、3 燈罩、4 遠看時的門內景。
export const KIND = { metal:0, window:1, flame:2, lantern:3, plug:4 };
export function plated(kit, state) {
  const mat = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:1, metalness:1 });
  weave(mat, 'palace-plates', 'varying vec2 plateAt; varying vec4 vMake;\n', `plateAt=make.z>3.5?position.xy:uv; vMake=make;
    // 殿堂顯示時，收起遠看用的門內景
    if(make.z>3.5&&uHall>.5) transformed=vec3(0.,-50.,0.);
    if(make.z>1.5&&make.z<2.5) transformed.xz+=vec2(sin(uTime*7.+make.w*40.),cos(uTime*5.3+make.w*70.))*.05*uv.y;`, `
    if(plateAt.x>-90.||plateAt.y>-90.){
      const vec2 size=vec2(1.37,3.1);
      vec2 cell=plateAt/size; float row=floor(cell.y); 
      vec2 id=floor(cell), in_=(cell-id)*size, edge=min(in_,size-in_);
      float px=max(fwidth(plateAt.x),fwidth(plateAt.y)), near=1.-smoothstep(.12,.5,px), close=1.-smoothstep(.012,.05,px);
      float gap=min(edge.x,edge.y), seam=smoothstep(.014,.034+px,gap);
      float tone=ironHash(id+3.7);
      diffuseColor.rgb*=mix(1.,.93+.14*tone,near);
      diffuseColor.rgb*=mix(1.,mix(.6,1.,seam),near);
      diffuseColor.rgb*=1.+.2*(1.-smoothstep(.0,.05+px,abs(gap-.09)))*near;
      diffuseColor.rgb*=.93+.14*ironNoise(plateAt*vec2(1.7,.28));
      vec2 along=edge.x<edge.y?vec2(edge.x-.16,fract(in_.y/.31)*.31-.155):vec2(edge.y-.16,fract(in_.x/.3417)*.3417-.171);
      float stud=1.-smoothstep(.028,.05,length(along));
      diffuseColor.rgb*=1.+.28*stud*close;
      relief=(smoothstep(0.,.05,gap)*.014+stud*.016+.004*ironNoise(plateAt*9.))*close;
    }`);
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = shader => {
    before(shader);
    Object.assign(shader.uniforms, { uLamp:kit.lamp, uTime:state.time, uHall:state.hall, uSky:kit.daylight });
    shader.vertexShader = 'attribute vec4 make; uniform float uTime, uHall;\n' + shader.vertexShader;
    shader.fragmentShader = 'uniform float uLamp, uTime; uniform vec3 uSky;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vMake.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vMake.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float kind=vMake.z, tag=vMake.w;
        if(kind>.5&&kind<1.5){
          // 殿內燈火：約五成半的窗有光，冷暖和明暗不一
          float lit=step(.45,fract(tag*5.17+.13)), warm=step(.38,fract(tag*11.3));
          vec3 hue=mix(vec3(.30,.46,.78),vec3(1.,.56,.24),warm);
          totalEmissiveRadiance+=hue*lit*(.35+.75*fract(tag*23.7))*(.75+.5*ironNoise(plateAt*vec2(1.9,.8)+tag*9.))*uLamp*.8;
        }else if(kind>1.5&&kind<2.5){
          float beat=.86+.14*sin(uTime*11.+tag*50.)*sin(uTime*6.7+tag*31.);
          totalEmissiveRadiance+=mix(vec3(1.,.62,.22),vec3(1.,.30,.07),smoothstep(.1,.9,plateAt.y))*beat*(1.6+2.6*uLamp);
        }else if(kind>2.5&&kind<3.5) totalEmissiveRadiance+=vec3(1.,.60,.27)*(.12+3.*uLamp);
        else if(kind>3.5){
          // 遠看的門內景：紅毯、發光的碑、後殿高窗、兩排燭火，比例照門前六十米所見
          vec2 q=vec2(abs(plateAt.x),plateAt.y-2.0); float w=fwidth(plateAt.y)+.02, warm=.3+.7*uLamp;
          float up=smoothstep(-w,w,q.y), top=3.75+.012*q.x*q.x, stele=up*(1.-smoothstep(top-w,top+w,q.y));
          vec3 scene=vec3(.055,.058,.080)*(.35+uSky)+vec3(.06,.032,.013)*warm;
          float rug=1.-smoothstep(-w,w,q.x-(.30-q.y*1.3));
          scene=mix(mix(vec3(.05,.045,.05),vec3(.26,.018,.014),rug)*(.5*warm+.6*uSky),scene,up);
          float text=smoothstep(.35,.75,ironNoise(vec2(plateAt.x*3.4,q.y*17.)))*(1.-.35*smoothstep(.38,.46,abs(fract(q.x/.44)-.5)));
          scene=mix(scene,vec3(.40,.295,.185)*warm*(.16+.75*exp(-q.y*1.2)+.75*text),stele);
          scene+=vec3(.9,.52,.2)*warm*(1.-smoothstep(.03,.03+w,abs(q.y-top)));
          float bay=abs(fract(q.x/1.36+.5)-.5)*1.36, head=6.35-bay*bay*3.2;
          scene=mix(scene,uSky*vec3(.56,.62,.78)*(.72+.28*smoothstep(.02,.02+w,abs(bay-.012))),(1.-smoothstep(.36,.36+w,bay))*smoothstep(4.2-w,4.2+w,q.y)*(1.-smoothstep(head-w,head+w,q.y)));
          scene=mix(scene,vec3(.16,.13,.11)*(.4*warm+.7*uSky),smoothstep(4.3-w,4.3+w,q.x)*up);
          vec2 c1=vec2(q.x-1.35,q.y-.42), c2=vec2(q.x-2.05,q.y-.62);
          totalEmissiveRadiance+=scene+vec3(1.8,1.0,.38)*warm*(exp(-dot(c1,c1)*70.)+exp(-dot(c2,c2)*45.));
          diffuseColor.rgb=vec3(0.);
        }`);
  };
  return mat;
}
// 共用石材由螢幕微分求法線，離原點遠時精度不足，會出現雜點。這裡改用模型法線，顏色不變。
export function steady(base) {
  const mat = base.clone(), key = base.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-steady';
  mat.onBeforeCompile = (s, renderer) => {
    base.onBeforeCompile(s, renderer);
    // 石紋起伏直接向貼圖取斜率。對貼圖結果用 dFdx，每 2x2 像素會跳動，近看就是雜點。
    let f = s.fragmentShader;
    for (const [from, to] of [['normalize(cross(dFdx(fabAt),dFdy(fabAt)))', 'normalize(fabUp)'],
      ['fabRelief = .017 * smoothstep(.38,1.28,level);', `{
        vec2 gx=dFdx(baseUV), gy=dFdy(baseUV);
        steadySlope=vec2(steadyLevel(stoneUV+gx,gx,gy)-steadyLevel(stoneUV-gx,gx,gy),steadyLevel(stoneUV+gy,gx,gy)-steadyLevel(stoneUV-gy,gx,gy))*.5*.010*(1.-smoothstep(.012,.05,max(fwidth(fab.x),fwidth(fab.y))));
      }`],
      ['normal=fabBump(-vViewPosition,normal,fabRelief);', `{
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
        float det=dot(sx,r1);
        normal=normalize(abs(det)*normal-sign(det)*(steadySlope.x*r1+steadySlope.y*r2)+1e-9*normal);
      }`],
      ['void main() {', `vec2 steadySlope=vec2(0.);
      float steadyLevel(vec2 uv,vec2 gx,vec2 gy){return smoothstep(.38,1.28,dot(textureGrad(hewnMap,uv,gx,gy).rgb/vec3(.63,.58,.52),vec3(.3,.6,.1)));}
      void main() {`]]) f = f.replace(from, to);
    s.fragmentShader = f;
  };
  return mat;
}
// 草地和修剪過的樹籬。頂點色決定底色。
export function leafy(base) {
  const mat = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:base.roughness, metalness:0 });
  return weave(mat, 'palace-green', 'varying vec3 leafAt,leafUp;\n', 'leafAt=position;leafUp=normal;', `
    vec3 lf=abs(leafUp); vec2 lp=lf.y>.6?leafAt.xz:lf.x>lf.z?leafAt.zy:leafAt.xy;
    float lx=max(fwidth(lp.x),fwidth(lp.y)), fine=1.-smoothstep(.02,.12,lx);
    vec2 t1=mat2(.8,.6,-.6,.8)*lp, t2=mat2(.36,.93,-.93,.36)*lp;
    float tuft=ironNoise(t1*11.+2.*ironNoise(t2*3.))*.5+ironNoise(t2*24.)*.5;
    diffuseColor.rgb*=.84+.2*ironNoise(t1*.32)+.14*ironNoise(t2*1.7);
    diffuseColor.rgb*=mix(1.,.62+.76*tuft,fine);
    relief=.05*tuft*fine;`);
}
