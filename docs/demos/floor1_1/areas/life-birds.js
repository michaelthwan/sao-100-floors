// 鴿子的形狀和飛行路線。路線寫成一段著色器函式，鴿身和地上的影子共用。
import * as THREE from 'three';

export const FLIGHT = 25;            // 一次飛行的秒數
export const GROUPS = [{ n:15 }, { n:13 }, { n:12 }, { n:13, roof:true }, { n:11, roof:true }];
export const flockUniforms = () => ({ from:GROUPS.map(() => new THREE.Vector4()), to:GROUPS.map(() => new THREE.Vector4()), clock:new Float32Array(GROUPS.length).fill(-1), sense:new Float32Array(GROUPS.length).fill(1) });

// seat 為 [組別, 隨機值, 組內次序 0..1, 組內距離 0..1]
export const flightCode = `
  uniform vec4 from[${GROUPS.length}], to[${GROUPS.length}]; uniform float clock[${GROUPS.length}], sense[${GROUPS.length}], time;
  float dice(float n){return fract(sin(n*127.1)*4375.85);}
  vec3 spotOf(vec4 g,vec4 s){
    if(g.y>9.){float a=atan(g.x,g.z)+(s.z-.5)*g.w;return vec3(sin(a)*${(88.2).toFixed(1)},g.y,cos(a)*${(88.2).toFixed(1)});}
    float a=s.z*6.2832*2.618+s.y;return g.xyz+vec3(cos(a),0.,sin(a))*sqrt(s.w)*g.w;}
  vec3 pathOf(vec4 f,vec4 t,float sense_,vec4 s,float at){
    float T=${FLIGHT.toFixed(1)}, a=atan(f.x,f.z)+sense_*.40*at+(dice(s.y)-.5)*.75, R=27.+13.*dice(s.y+3.)+3.*sin(at*.5+s.y*20.);
    vec3 ring=vec3(sin(a)*R,17.+11.*dice(s.y+5.)+1.6*sin(at*.7+s.y*30.),cos(a)*R), A=spotOf(f,s), B=spotOf(t,s);
    float up=smoothstep(0.,6.,at), rise=smoothstep(0.,4.,at), down=smoothstep(T-7.,T,at), sink=smoothstep(T-6.5,T,at);
    vec3 p=vec3(mix(A.x,ring.x,up),mix(A.y,ring.y,rise),mix(A.z,ring.z,up));
    return vec3(mix(p.x,B.x,down),mix(p.y,B.y,sink),mix(p.z,B.z,down));}
  // 傳回位置、朝向和離地程度 0..1
  void fly(vec4 s,out vec3 place,out vec3 ahead,out float air){
    int g=int(s.x+.5); float T=${FLIGHT.toFixed(1)}, late=s.y*1.3, at=clamp(clock[g]-late,0.,T), on=step(0.,clock[g]);
    vec4 f=from[g], t=to[g];
    air=on*smoothstep(0.,.35,at)*(1.-smoothstep(T-.45,T,at));
    // 地面：走幾步，停下啄食，再換方向
    float beat=time*.24+s.y*7., k=floor(beat), m=smoothstep(0.,.42,fract(beat)), wide=f.y>9.?.0:.55;
    vec2 h0=vec2(dice(k+s.y*91.),dice(k+s.y*57.))-.5, h1=vec2(dice(k+1.+s.y*91.),dice(k+1.+s.y*57.))-.5, h2=vec2(dice(k-1.+s.y*91.),dice(k-1.+s.y*57.))-.5;
    vec2 way=mix(normalize(h0-h2+1e-4),normalize(h1-h0+1e-4),smoothstep(0.,.10,fract(beat)));
    if(f.y>9.)way=normalize(vec2(-f.x,-f.z)+h0*70.*step(.5,s.y));
    vec3 rest=spotOf(on>.5&&at>T*.5?t:f,s)+vec3(mix(h0,h1,m)*wide,0.).xzy;
    vec3 here=pathOf(f,t,sense[g],s,at), next=pathOf(f,t,sense[g],s,at+.12);
    float loose=on*smoothstep(0.,1.2,at)*(1.-smoothstep(T-1.5,T,at));
    place=mix(rest,here+(rest-spotOf(at>T*.5?t:f,s))*(1.-loose),on);
    vec3 go=next-here;
    ahead=mix(vec3(way.x,0.,way.y),normalize(go+vec3(0.,1e-5,1e-5)),air);
    ahead=normalize(ahead+vec3(1e-4,0.,0.));
  }
`;

// 一隻鴿。position 為收翼，open 為展翼。limb：0 身，1 頭，2 翼，3 腳。color 為毛色分區。
export function birdGeometry(random) {
  const position = [], open = [], normal = [], color = [], limb = [];
  const BODY = [1, 1, 0], WING = [.8, 1, 0], BAR = [.45, 1, 0], DARK = [0, 0, 0], RED = [0, 0, 1];
  function part(geometry, tint, kind) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { position.push(p[i], p[i + 1], p[i + 2]); open.push(p[i], p[i + 1], p[i + 2]); normal.push(n[i], n[i + 1], n[i + 2]); color.push(...tint); limb.push(kind); }
  }
  // 身：胸圓尾尖，微向上仰
  const body = new THREE.SphereGeometry(1, 9, 7).rotateX(Math.PI / 2), b = body.attributes.position;
  for (let i = 0; i < b.count; i++) { const z = b.getZ(i), k = z < 0 ? 1 + z * .45 : 1; b.setXYZ(i, b.getX(i) * .062 * k, b.getY(i) * .064 * k + .135 + z * .025, z * .135); }
  body.computeVertexNormals();
  part(body, BODY, 0);
  part(new THREE.CylinderGeometry(.027, .046, .085, 7, 1, true).rotateX(.42).translate(0, .205, .115), DARK, 1);
  part(new THREE.SphereGeometry(.034, 8, 6).scale(.92, 1, 1.12).translate(0, .25, .137), DARK, 1);
  part(new THREE.ConeGeometry(.010, .036, 4).rotateX(Math.PI / 2 + .2).translate(0, .246, .188), RED, 1);
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(.008, .075, .010).translate(s * .024, .038, .005), RED, 3);
  const both = (shut, spread, tint, kind) => {
    for (const s of [1, -1]) for (const [i, j, k] of s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) {
      const a = [shut[i], shut[j], shut[k]].map(v => [v[0] * s, v[1], v[2]]), o = [spread[i], spread[j], spread[k]].map(v => [v[0] * s, v[1], v[2]]);
      a.forEach((v, q) => { position.push(...v); open.push(...o[q]); normal.push(s * .55, .83, 0); color.push(...tint); limb.push(kind); });
    }
  };
  // 翼：內段、外段，收起時貼在身側
  both([[.045, .178, .075], [.066, .135, .06], [.064, .118, -.07], [.030, .172, -.085]], [[.03, .165, .075], [.17, .17, .095], [.165, .165, -.045], [.03, .16, -.075]], WING, 2);
  both([[.066, .135, .06], [.069, .115, -.02], [.052, .112, -.12], [.064, .118, -.07]], [[.17, .17, .095], [.27, .17, .055], [.255, .165, -.065], [.165, .165, -.045]], WING, 2);
  both([[.066, .125, -.02], [.046, .118, -.17], [.026, .124, -.20], [.040, .150, -.09]], [[.27, .17, .055], [.375, .168, -.045], [.33, .165, -.085], [.255, .165, -.065]], BAR, 2);
  // 尾：飛行時張開
  both([[0, .142, -.10], [.028, .138, -.10], [.030, .118, -.225], [0, .122, -.235]], [[0, .142, -.10], [.035, .14, -.10], [.085, .138, -.215], [0, .14, -.24]], BAR, 0);
  const g = new THREE.InstancedBufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['open', open, 3], ['normal', normal, 3], ['color', color, 3], ['limb', limb, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const seats = new Float32Array(GROUPS.reduce((n, q) => n + q.n, 0) * 4);
  let o = 0;
  GROUPS.forEach((q, i) => { for (let k = 0; k < q.n; k++) { seats.set([i, random(), (k + .3 + .4 * random()) / q.n, (k + .5) / q.n], o); o += 4; } });
  g.setAttribute('seat', new THREE.InstancedBufferAttribute(seats, 4));
  g.instanceCount = seats.length / 4;
  return { geometry:g, seats };
}
