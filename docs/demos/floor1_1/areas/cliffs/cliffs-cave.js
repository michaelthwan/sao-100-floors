// 北之洞窟內部：岩壁、地面、鐘乳石、水晶和發光的蕈。光照烘焙在頂點，外面的日光只照到洞口附近。
import * as THREE from 'three';
import { MOUTH, smooth, noise } from '../../shared/terrain/cliffs-plan.js';
import { tunnel, NICHE, HALL } from './cliffs-tunnel.js';

const { sin, cos, PI, min, max, abs, hypot, exp } = Math;
const BLUE = [.30, .95, 1.5], VIOLET = [.85, .5, 1.5], MOSS = [.55, 1.15, .35], WARM = [1.6, .8, .3];

export function build(kit, P, solids) {
  const cave = tunnel(P), random = kit.randomizer(6120), parts = [], lights = [], spread = (a, b) => a + (b - a) * random();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  // glow 為自發光的倍數
  function add(tris, colour, glow = 0, smoothN = null) { parts.push({ tris, colour, glow, smoothN }); }
  const floorY = (x, z) => P.ground(x, z) + .1 + .1 * (noise(x / 2.1, z / 2.1) - .4);

  // ---- 岩壁。斷面由西腳越過拱頂到東腳
  const zs = []; for (let z = MOUTH.south + .6; z > MOUTH.north - .6; z -= 2.1) zs.push(z); zs.push(MOUTH.north - .6);
  const wall = [], N = 26;
  for (const z of zs) {
    const q = cave.at(z), row = [];
    for (let i = 0; i <= N; i++) {
      const a = PI * i / N, c = -cos(a), s = max(0, sin(a)), hall = q.inside, e = 1 - .28 * hall, w = c < 0 ? q.west : q.east + q.niche * smooth(.62, .3, s);
      // 門口為半圓拱，向內變成不規則的岩洞
      const arch = s * (MOUTH.half + .15) + (MOUTH.spring + .1) * min(1, s * 6), rock = q.high * s ** .8, y = arch + (rock - arch) * hall;
      const bump = hall * (2.2 * (noise(z / 5.5 + 9, i * .45) - .5) + 1.1 * (noise(z / 2.1, i * .9 + 5) - .5) + .5 * (sin(y * 1.7) > .3 ? 1 : -.3));
      row.push([q.x + Math.sign(c) * abs(c) ** e * w + c * bump, q.y - .4 + y + s * bump * .7, z]);
    }
    wall.push(row);
  }
  const rockTone = p => { const n = noise(p[0] / 4 + p[2] / 5, p[1] / 1.6), m = noise(p[2] / 11, p[1] / 5 + 3); return [.36 + .16 * n + .06 * m, .32 + .14 * n + .05 * m, .29 + .10 * n + .08 * m]; };
  { const t = []; for (let j = 1; j < wall.length; j++) for (let i = 1; i <= N; i++) { const a = wall[j - 1][i - 1], b = wall[j - 1][i], c = wall[j][i], d = wall[j][i - 1]; t.push(a, b, c, a, c, d); } add(t, rockTone); }
  // ---- 地面：泥路居中，兩旁碎石，低處有積水
  const puddles = [[-689, -246, 2.2], [-681, -283, 3.4], [-692, -300, 4.6], [-680.5, -309, 2], [-687, -345, 2.4]];
  const pool = (x, z) => puddles.reduce((v, [u, w, r]) => max(v, 1 - hypot(x - u, (z - w) * .8) / r + .3 * (noise(x, z) - .5)), 0);
  { const t = [], M = 16, row = z => { const q = cave.at(z), w = q.west + 1.4, e = q.east + q.niche + 1.4; return Array.from({ length:M + 1 }, (_, i) => { const x = q.x - w + (w + e) * i / M, wet = pool(x, z); return [x, wet > .05 ? P.ground(x, z) + .07 : floorY(x, z) + .35 * smooth(.62, 1, abs(i / M * 2 - 1)) * q.inside, z]; }); };
    let last = row(zs[0] + 1); for (const z of zs.slice(1)) { const next = row(z); for (let i = 1; i <= M; i++) t.push(last[i - 1], last[i], next[i], last[i - 1], next[i], next[i - 1]); last = next; }
    add(t, p => { const d = abs(p[0] - P.caveX(p[2])), n = noise(p[0] / 1.3, p[2] / 1.3), wet = pool(p[0], p[2]), way = 1 - smooth(2.2, 3.8, d + n), k = wet > 0 ? .7 : 1; return [.36 + .20 * way + .12 * n, .31 + .13 * way + .09 * n, .25 + .05 * way + .06 * n].map(v => v * k); });
    for (const [x, z, r] of puddles) { const at = i => { const a = i / 26 * PI * 2, w = r * (.8 + .22 * sin(a * 2 + x) + .12 * sin(a * 5 + z)); return [x + cos(a) * w * 1.15, P.ground(x, z) + .19, z + sin(a) * w * 1.38]; }, t = []; for (let i = 0; i < 26; i++) t.push([x, P.ground(x, z) + .19, z], at(i + 1), at(i)); add(t, p => [.3, .3, .3, p[0] === x && p[2] === z ? 0 : 1]); } }

  // ---- 石筍和鐘乳石
  function spike(x, y, z, r, h, down, sides = 7) {
    const t = [], rows = [[1.35, -.3], [1, .05], [.62, .3], [.34, .62], [.04, 1]], k = random() * 9, dir = down ? -1 : 1;
    const at = (j, i) => { const a = i / sides * PI * 2, w = r * rows[j][0] * (1 + .25 * sin(a * 2 + k + j)); return [x + cos(a) * w + .12 * h * sin(k) * rows[j][1] ** 2 * .3, y + dir * h * rows[j][1], z + sin(a) * w]; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < sides; i++) { const a = at(j - 1, i), b = at(j - 1, i + 1), c = at(j, i + 1), d = at(j, i); down ? t.push(a, b, c, a, c, d) : t.push(a, c, b, a, d, c); }
    add(t, p => { const n = noise(p[1] * 2.3, x + z), f = abs(p[1] - y) / h; return [.42 + .14 * n + .1 * f, .38 + .13 * n + .1 * f, .33 + .11 * n + .1 * f]; });
  }
  const roof = (x, z) => { const q = cave.at(z), w = x < q.x ? q.west : q.east, c = min(.98, abs(x - q.x) / w); return q.y - .4 + q.high * max(0, 1 - c ** 2.7) ** .42; };
  for (let i = 0; i < 95; i++) {
    const z = spread(-358, -243), q = cave.at(z), x = q.x + spread(-.82, .82) * (random() < .5 ? q.west : q.east), y = roof(x, z), h = min(spread(.8, 3.4) * (1 + q.hall), y - q.y - 5.2);
    if (h > .5) spike(x, y + .5, z, .16 + h * .11, h, true, i % 3 ? 5 : 7);
  }
  for (let i = 0; i < 44; i++) {
    const z = spread(-358, -243), q = cave.at(z), side = random() < .5 ? -1 : 1, x = q.x + side * (side < 0 ? q.west : q.east) * spread(.74, .97);
    if (abs(z - NICHE.z) < 6 && side > 0 || kit.terrain.roadAll(x, z) < 4.6 || pool(x, z) > .05) continue;
    const h = spread(.5, 2.4); spike(x, floorY(x, z), z, .2 + h * .17, h, false, 6); if (h > 1) solids.push({ kind:'drum', x, z, r:.2 + h * .15, y0:P.ground(x, z) - 1, y1:P.ground(x, z) + h });
  }
  // 大廳的石柱：上下相接
  for (const [dx, dz, r] of [[-11, 7, 1.3], [-13, -9, 1.05], [10, 9, .95]]) {
    const z = HALL + dz, x = P.caveX(z) + dx, y = P.ground(x, z), top = roof(x, z) + 1;
    spike(x, y - .2, z, r * 1.25, (top - y) * .62, false, 9); spike(x, top, z, r * 1.5, (top - y) * .66, true, 9);
    solids.push({ kind:'drum', x, z, r:r * 1.15, y0:y - 1, y1:top });
  }

  // ---- 水晶叢和蕈
  const spots = [];
  function crystals(x, y, z, size, tint, count, lean = 0, solid = true) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + random(), out = i ? .35 + .5 * random() : .08, h = size * (i ? spread(.4, .8) : 1.15), r = h * .14, dir = new THREE.Vector3(cos(a) * out + lean, 1, sin(a) * out).normalize(), u = new THREE.Vector3(1, 0, 0).cross(dir).normalize(), v = dir.clone().cross(u), t = [];
      const at = (k, f, w) => { const b = k / 6 * PI * 2, q = new THREE.Vector3(x + cos(a) * r * 1.3 * !!i, y - .15, z + sin(a) * r * 1.3 * !!i).addScaledVector(dir, h * f).addScaledVector(u, cos(b) * r * w).addScaledVector(v, sin(b) * r * w); return q.toArray(); };
      for (let k = 0; k < 6; k++) { t.push(at(k, 0, .8), at(k + 1, .78, 1), at(k + 1, 0, .8), at(k, 0, .8), at(k, .78, 1), at(k + 1, .78, 1), at(k, .78, 1), at(0, 1, 0), at(k + 1, .78, 1)); }
      const shade = .55 + .5 * random(); add(t, p => { const f = max(0, min(1, (p[1] - y) / h)); return tint.map(c => c * (.16 + .55 * f) * shade); }, 1);
    }
    lights.push([x, y + size * .6, z, tint, size * 5.2]); spots.push([x, y, z, size, tint]);
    if (solid) solids.push({ kind:'drum', x, z, r:size * .32, y0:y - 1, y1:y + size * .9 });
  }
  const sideAt = (z, side, k) => { const q = cave.at(z), x = q.x + side * (side < 0 ? q.west : q.east) * k; return [x, floorY(x, z), z]; };
  for (const [z, side, k, size, tint] of [[-250, -1, .86, 1.3, BLUE], [-263, 1, .86, 1.7, BLUE], [-276, -1, .8, 2.4, VIOLET], [-292, -1, .86, 4.2, BLUE], [-286, 1, .82, 2.6, BLUE], [-304, 1, .84, 2.1, VIOLET], [-311, -1, .84, 2.6, BLUE], [-333, -1, .84, 1.5, BLUE], [-345, 1, .84, 1.8, VIOLET], [-354, -1, .86, 1.2, BLUE]]) crystals(...sideAt(z, side, k), size, tint, size > 2 ? 9 : 6);
  // 大廳頂上倒掛的一簇
  { const z = HALL, x = P.caveX(z) - 1.5, y = roof(x, z); for (let i = 0; i < 7; i++) spike(x + spread(-1.6, 1.6), y + .8, z + spread(-1.6, 1.6), .32, spread(2, 4.2), true, 6); for (const q of parts.slice(-7)) { q.glow = 1; q.colour = p => BLUE.map(c => c * (.18 + .1 * max(0, y - p[1]))); } lights.push([x, y - 3, z, BLUE, 17]); spots.push([x, y - 2, z, 4, BLUE]); }
  function mushrooms(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = random() * PI * 2, u = x + cos(a) * .22 * i ** .7, v = z + sin(a) * .22 * i ** .7, y = floorY(u, v), h = spread(.12, .42), r = h * .55, t = [], s = [];
      for (let k = 0; k < 7; k++) { const p = f => k => [u + cos(k / 7 * PI * 2) * f, 0, v + sin(k / 7 * PI * 2) * f], lift = (q, d) => [q[0], y + d, q[2]], stem = p(r * .2), rim = p(r); s.push(lift(stem(k), -.05), lift(stem(k), h), lift(stem(k + 1), h), lift(stem(k), -.05), lift(stem(k + 1), h), lift(stem(k + 1), -.05)); t.push(lift(rim(k), h * .92), [u, y + h * 1.4, v], lift(rim(k + 1), h * .92), lift(rim(k + 1), h * .92), [u, y + h * .98, v], lift(rim(k), h * .92)); }
      add(s, () => [.42, .46, .34], .6); add(t, p => MOSS.map(c => c * (p[1] > y + h * 1.2 ? .55 : .95)), 1);
    }
    lights.push([x, floorY(x, z) + .5, z, MOSS, 3.6]); spots.push([x, floorY(x, z), z, .7, MOSS]);
  }
  for (const [z, side, k] of [[-240, 1, .84], [-256, -1, .86], [-270, 1, .86], [-298, -1, .72], [-318, -1, .86], [-338, 1, .86], [-351, 1, .8], [-361, -1, .86]]) { const [x, , w] = sideAt(z, side, k); mushrooms(x, w, 9); }

  // ---- 側室：旅人留下的石座和小燈
  {
    const q = cave.at(NICHE.z), x = q.x + q.east + 5.4, z = NICHE.z, y = P.ground(x, z);
    const block = (cx, cy, cz, w, h, d, c, glow = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().attributes.position, t = []; for (let i = 0; i < g.count; i++) t.push([cx + g.getX(i) * (1 - .06 * (g.getY(i) > 0)), cy + g.getY(i), cz + g.getZ(i) * (1 - .06 * (g.getY(i) > 0))]); add(t, () => c, glow); };
    block(x + 1.6, y + .5, z, 1.1, 1, 2.6, [.46, .43, .37]); block(x + 1.6, y + 1.08, z, 1.4, .2, 3, [.55, .51, .44]); block(x + 1.9, y + 1.9, z, .5, 1.5, 1, [.5, .47, .41]);
    for (const s of [-1, 1]) { block(x + 1.5, y + 1.3, z + s, .16, .28, .16, [1.9, .95, .35], 1); block(x - .6, y + .22, z + s * 2.3, 1.5, .44, .5, [.40, .29, .19]); solids.push({ kind:'box', x:x - .6, z:z + s * 2.3, w:1.5, d:.5, turn:0, y0:y - 1, y1:y + .44 }); }
    solids.push({ kind:'box', x:x + 1.7, z, w:1.4, d:3, turn:0, y0:y - 1, y1:y + 1.2 }); lights.push([x + .9, y + 1.8, z, WARM, 8]);
    kit.play?.target?.({ id:'cliffs.niche', x:x + .4, z, y, range:2.6, prompt:'看石座', use:() => kit.play.notice('石座上刻著：由此向北，請把燈留給後來的人。') });
  }

  // ---- 組成網格並烘焙光
  const count = parts.reduce((n, p) => n + p.tris.length, 0), pos = new Float32Array(count * 3), col = new Float32Array(count * 3), day = new Float32Array(count * 2); let o = 0;
  // 岩壁和地面用平滑後的受光，避免一塊塊色差
  const shine = (p, n) => {
    const sum = [0, 0, 0];
    for (const [x, y, z, c, r] of lights) { const u = x - p[0], v = y - p[1], w = z - p[2], d = hypot(u, v, w); if (d > r * 3.2) continue; const k = (.35 + .65 * max(0, (u * n.x + v * n.y + w * n.z) / (d + .01))) * 1.5 / (1 + (d / r * 2.6) ** 2) * (1 - smooth(r * 2, r * 3.2, d)); for (let i = 0; i < 3; i++) sum[i] += c[i] * k; }
    return sum;
  };
  for (const { tris, colour, glow } of parts) for (let i = 0; i < tris.length; i += 3) {
    const [p, q, r] = [tris[i], tris[i + 1], tris[i + 2]]; A.fromArray(p); B.fromArray(q).sub(A); C.fromArray(r).sub(A); B.cross(C).normalize();
    for (const v of [p, q, r]) {
      const c = colour(v), l = glow ? [1, 1, 1] : shine(v, B), out = [MOUTH.south - v[2], v[2] - MOUTH.north].map((d, k) => { d = max(0, d); return exp(-d / 13) * (.55 + .45 * max(0, B.z * (k ? -1 : 1))) + .05 * exp(-d / 50); });
      pos.set(v, o * 3); col.set(glow ? c : c.slice(0, 3).map((e, k) => e * (l[k] * [.62, .50, .46][k] + [.040, .042, .050][k])), o * 3);
      day[o * 2] = glow ? 0 : (out[0] + out[1]) * .9 * (c[0] + c[1] + c[2]) / 3; day[o * 2 + 1] = glow ? 1 : c.length > 3 ? .5 : 0; if (c.length > 3) day[o * 2] = c[3]; o++;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('day', new THREE.BufferAttribute(day, 2)); g.computeBoundingSphere();
  const clock = { value:0 }, gems = lights.filter(l => l[3] === BLUE || l[3] === VIOLET), m = new THREE.ShaderMaterial({ vertexColors:true, side:THREE.DoubleSide, uniforms:{ sky:kit.daylight, lamp:kit.lamp, clock, gemAt:{ value:gems.map(l => new THREE.Vector3(l[0], l[1], l[2])) }, gemTone:{ value:gems.map(l => new THREE.Vector3(...l[3])) } },
    vertexShader:'attribute vec2 day; varying vec3 tone, at; varying vec2 vDay; void main(){ tone=color; vDay=day; at=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec3 tone, at; varying vec2 vDay; uniform vec3 sky; uniform float clock,lamp; uniform vec3 gemAt[${gems.length}],gemTone[${gems.length}];
      float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float grain(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);}
      void main(){
        float far=distance(at,cameraPosition), near=1.-smoothstep(14.,45.,far), rough=grain(at*vec3(1.1,2.6,1.1))*.6+grain(at*5.)*.4;
        float k=vDay.y>.4?1.:mix(1.,.55+.9*rough,.35+.65*near);
        bool wet=vDay.y>.2&&vDay.y<.8; vec3 c=(tone+(wet?0.:vDay.x)*sky*vec3(1.,.96,.88))*k;
        if(wet){ // 積水：岸線不規則；水面映出水晶、洞口和暗的岩頂
          float shore=vDay.x+.34*(grain(vec3(at.xz*1.3,2.))-.5)+.14*(grain(vec3(at.xz*4.3,7.))-.5);
          if(shore>.86) discard;
          vec3 v=normalize(at-cameraPosition); float e=.05, a0=grain(vec3(at.xz*2.2,clock*.5));
          vec2 slope=vec2(grain(vec3((at.xz+vec2(e,0.))*2.2,clock*.5))-a0,grain(vec3((at.xz+vec2(0.,e))*2.2,clock*.5))-a0)*.55;
          vec3 r=normalize(reflect(v,normalize(vec3(-slope.x,1.,-slope.y)))); float f=.14+.70*pow(1.-max(0.,-v.y),3.);
          vec3 mirror=vec3(.045,.055,.075)*(.5+grain(vec3(at.xz*.35+r.xz*3.,r.y*4.)))+tone*.35;
          for(int i=0;i<${gems.length};i++){ vec3 to=gemAt[i]-at; float d=length(to), k=max(0.,dot(r,to/d)); mirror+=gemTone[i]*(2.6*pow(k,70.)+.5*pow(k,8.))/(1.+d*.06); }
          // 兩端洞口的天光
          mirror+=sky*.16*smoothstep(.985,.998,abs(r.z))*smoothstep(.0,.03,r.y);
          mirror/=1.+2.2*max(mirror.r,max(mirror.g,mirror.b)); // 遠看時不會過亮
          float deep=1.-smoothstep(.55,.86,shore);
          c=mix(tone*.8,vec3(dot(tone,vec3(.33)))*vec3(.24,.27,.27),deep)+mirror*f*mix(.45,1.,deep);
        } else if(vDay.y>.8) c*=1.+.10*sin(clock*1.1+at.x*.7+at.z*.5);
        gl_FragColor=vec4(c*(1.-.34*lamp),1.); // 夜間曝光較高
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'cliffs-cave';
  // 發光點的柔光
  const hp = [], hc = [], hs = []; for (const [x, y, z, size, c] of spots) { hp.push(x, y + size * .5, z); hc.push(...c); hs.push(size * 3.4 + .8); }
  for (let i = 0; i < 60; i++) { const z = spread(-350, -248), q = cave.at(z); hp.push(q.x + spread(-.7, .7) * q.west, q.y + spread(.6, 6), z); hc.push(...BLUE.map(v => v * 1.6)); hs.push(-.16); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); hg.setAttribute('size', new THREE.Float32BufferAttribute(hs, 1));
  const tall = { value:720 }, halo = new THREE.Points(hg, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, vertexColors:true, uniforms:{ clock, tall },
    vertexShader:'attribute float size; uniform float clock,tall; varying vec4 tone; void main(){ vec3 p=position; float s=abs(size); if(size<0.) p+=vec3(sin(clock*.3+p.z),.5*sin(clock*.23+p.x*3.),cos(clock*.27+p.x))*.7; vec4 e=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; gl_PointSize=min(tall*s*projectionMatrix[1][1]*.5/max(.6,-e.z),420.); tone=vec4(color,size<0.?.9*(.5+.5*sin(clock+p.z*3.)):.15); }',
    fragmentShader:'varying vec4 tone; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(tone.rgb*tone.a*pow(max(0.,1.-d),2.),1.); }' }));
  halo.name = 'cliffs-cave-glow';
  const q = cave.at(HALL), town = ['gate', 'houses', 'garden', 'plaza', 'palace', 'street', 'parks', 'life', 'shops'];
  return {
    parts:[mesh, halo], cave,
    rooms:[{ name:'north-cave', x:q.x, z:-300, w:56, d:118, turn:0, y0:0, y1:24, hide:town, lights:[] }],
    update(elapsed, camera) {
      const p = camera.position, d = hypot(max(0, abs(p.x + 685) - 20), max(0, abs(p.z + 300) - 74));
      mesh.visible = d < 420 && p.y < 160; halo.visible = d < 60 && p.y < 30; clock.value = elapsed; tall.value = innerHeight;
    },
  };
}
