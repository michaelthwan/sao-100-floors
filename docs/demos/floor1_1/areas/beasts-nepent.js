// 小食人花。一人高的瓶子草，靠六條藤腳站立。五株共用一個網格，花苞和花由每株的數值切換。
// 頂點帶 rig：x 為搖擺量，y 為瓶蓋，z 為頂飾（1 花、2 苞、3 花心），w 為藤臂。
import * as THREE from 'three';
import { bin, tube, fromThree, clamp, smooth } from './beasts-shapes.js?v=3';

const { sin, cos, PI, hypot, max, min, abs, exp } = Math, V = THREE.Vector3;
const HINGE = [1.50, -.20], CROWN = [0, 1.87, -.38];   // 蓋的轉軸 y、z；花的中心

function grid(nu, nv, at, flip = false) {
  const pos = [], index = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...at(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; if (flip) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  return fromThree(g);
}
// 瓶身剖面：半徑、高度。先沿外側向上，翻過唇，再向內向下
const OUT = [[.07, .50], [.17, .55], [.275, .66], [.335, .82], [.335, .98], [.285, 1.14], [.235, 1.27], [.225, 1.37], [.262, 1.46], [.315, 1.50]];
const IN = [[.300, 1.50], [.232, 1.465], [.200, 1.38], [.215, 1.22], [.235, 1.05], [.15, .90], [.01, .86]];
const line = pts => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V(p[0], p[1], 0))); return t => c.getPoint(t); };
// 瓶口向前傾，正面較低，看得見內部
const lean = (x, y, z) => [x, y - z * .55 * smooth(1.02, 1.46, y), z + .055 * smooth(.9, 1.5, y)];
const bodySway = y => clamp((y - .25) / 1.3) ** 1.4;

// 會打人的一種，藤臂改用曲線座標：position 為沿臂的位置（0 至 1）、橫向、厚度，normal 同理，side 為哪一邊（0 不是臂）
export const BLADE = .72;
function vines(out, mix) {
  for (const s of [1, -1]) {
    const N = 26, K = 7, pos = [], nor = [], index = [], quad = (a, b, c, d, to = index) => to.push(a, b, c, c, b, d);
    for (let i = 0; i <= N; i++) for (let j = 0; j < K; j++) { const a = j / K * PI * 2, t = i / N * (BLADE + .02), r = .052 * (1 - t * .72); pos.push(t, cos(a) * r, sin(a) * r); nor.push(0, cos(a), sin(a)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) quad(i * K + j, i * K + (j + 1) % K, i * K + K + j, i * K + K + (j + 1) % K);
    out.add({ pos, nor, index }, t => mix('#4c7d34', '#9cbf50', t * 1.3), () => [0, 0, 0, s * 2]);
    // 刺，向梢傾斜
    for (let i = 0; i < 13; i++) { const t = .14 + i * .045, a = i * 2.4, r = .052 * (1 - t * .72), ca = cos(a), sa = sin(a), w = .012; out.add({ pos:[t - w, ca * r * .8 - sa * w, sa * r * .8 + ca * w, t - w, ca * r * .8 + sa * w, sa * r * .8 - ca * w, t + w, ca * r * .8, sa * r * .8, t + .02, ca * (r + .062), sa * (r + .062)], nor:[-.5, ca, sa, -.5, ca, sa, .5, ca, sa, 0, ca, sa], index:[0, 1, 3, 1, 2, 3, 2, 0, 3] }, (x, y, z, n, m, d, k) => k === 3 ? '#e8d49a' : '#7c4a34', () => [0, 0, 0, s * 2]); }
    // 葉刃：鋸齒邊，中脈凸起
    const U = 14, W = 6, bp = [], bn = [], bi = [];
    for (const face of [1, -1]) { const base = bp.length / 3; for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const u = i / U, q = j / W * 2 - 1, edge = abs(q) === 1, w = .125 * sin(PI * min(1, .13 + u * .87)) ** .75 * (edge && i % 2 ? .76 : 1); bp.push(BLADE + u * (1 - BLADE), q * w, face * (.018 * (1 - abs(q)) * (1 - u) + .003) + q * q * .02); bn.push(0, q * .45, face); } for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = base + i * (W + 1) + j; face > 0 ? quad(a, a + 1, a + W + 1, a + W + 2, bi) : quad(a + 1, a, a + W + 2, a + W + 1, bi); } }
    out.add({ pos:bp, nor:bn, index:bi }, (x, y, z, n, m, d, k) => { const j = k % (W + 1); return j === 0 || j === W ? mix('#c23a55', '#e8765c', x) : j === W / 2 ? '#dbe48a' : mix('#5f9438', '#b4cb58', (x - BLADE) / (1 - BLADE)); }, () => [0, 0, 0, s * 2]);
  }
}

export function nepentGeometry(random, fighter = false) {
  const out = bin(), c = new THREE.Color(), mix = (a, b, k) => c.set(a).lerp(new THREE.Color(b), clamp(k)).clone();
  const still = (x, y) => [bodySway(y), 0, 0, 0];
  // ---- 瓶身
  const shell = line(OUT), inner = line(IN), N = fighter ? 60 : 32, R = fighter ? 10 : 6;   // 會打人的一種會近看，網格較密
  const spin = (f, rib) => (u, v) => { const p = f(u), a = v * PI * 2, r = p.x * (1 + rib * cos(a * 10) * smooth(.52, .75, p.y) * smooth(1.42, 1.15, p.y)); return lean(sin(a) * r, p.y, cos(a) * r); };
  const weld = part => { for (let i = 0; i < part.nor.length; i += (N + 1) * 3) for (let k = 0; k < 3; k++) { const m = (part.nor[i + k] + part.nor[i + N * 3 + k]) / 2; part.nor[i + k] = part.nor[i + N * 3 + k] = m; } return part; };
  const spots = Array.from({ length:34 }, () => [random() * PI * 2, .72 + random() * .68, .035 + random() * .05]);
  out.add(weld(grid(fighter ? 46 : 20, N, spin(shell, .045), true)), (x, y, z) => {
    const a = Math.atan2(x, z), q = mix('#4f8a35', '#a9c654', smooth(.55, 1.3, y));
    q.lerp(new THREE.Color('#2f6330'), .5 * smooth(-.3, -1, cos(a * 10)) * smooth(1.45, 1.2, y));
    for (const [b, h, r] of spots) { const d = hypot(Math.atan2(sin(a - b), cos(a - b)) * .3, y - h); if (d < r) q.lerp(new THREE.Color('#7b2450'), .8 * smooth(r, r * .45, d)); }
    return q.lerp(new THREE.Color('#a5304a'), smooth(1.40, 1.50, y + z * .4) * .9);
  }, still);
  out.add(weld(grid(fighter ? 16 : 10, N, spin(inner, 0), true)), (x, y) => mix('#2a0714', '#9c2b45', smooth(1.0, 1.42, y)), still);
  // ---- 唇和牙
  const rim = Array.from({ length:N + 1 }, (_, i) => { const a = i / N * PI * 2; return new V(...lean(sin(a) * .300, 1.492, cos(a) * .300)); });
  out.add(grid(N, R, (u, v) => { const i = Math.round(u * N), p = rim[i], a = u * PI * 2, b = v * PI * 2, r = .034 * (1 + .16 * (fighter ? cos(a * 20) : cos(i * PI))); return [p.x + sin(a) * cos(b) * r, p.y + sin(b) * r, p.z + cos(a) * cos(b) * r]; }), (x, y, z, a, b, d, i) => mix('#8e1f3a', '#dd5a4c', fighter ? .5 + .35 * sin(Math.floor(i / (R + 1)) / N * PI * 40) : Math.floor(i / 7) % 2 ? .85 : .2), still);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17 - .5) * PI * 1.72 + .02, long = .085 + .035 * ((i * 7 % 5) / 4), p = new V(...lean(sin(a) * .285, 1.50, cos(a) * .285)), q = p.clone().add(new V(-sin(a) * .022, long, -cos(a) * .022)), m = p.clone().lerp(q, .5).add(new V(sin(a) * .014, 0, cos(a) * .014));
    out.add(tube([p, m, q], t => .019 * (1 - t * .94), 5, 4), (x, y) => mix('#d9c78c', '#fffbe8', smooth(p.y, p.y + .05, y)), still);
  }
  // 舌：由口內伸出，搭在下唇
  out.add(tube([new V(0, 1.12, .02), new V(0, 1.30, .16), new V(.01, 1.385, .335), new V(.02, 1.27, .435), new V(.045, 1.13, .425)], t => .062 * (1 - t * .15) * (t > .82 ? Math.sqrt(max(.02, 1 - ((t - .82) / .18) ** 2)) : 1), fighter ? 12 : 8, fighter ? 26 : 12, .34), (x, y) => mix('#c4445a', '#7c1b38', abs(x - .015) < .014 ? .7 : 0), (x, y) => [bodySway(y), 0, 0, .12 * smooth(1.35, 1.1, y)]);
  // ---- 瓶蓋：由後面拱向前方的葉
  const lid = (u, v) => { const s = v * 2 - 1, w = .30 * sin(PI * min(1, u * .93 + .07)) ** .75 * (1 + .05 * sin(u * 22)), y = HINGE[0] + .40 * sin(u * 1.75) - .12 * u - .10 * s * s * sin(PI * u) + .02 * cos(s * 9), z = HINGE[1] - .06 * sin(u * PI) + .58 * u * u ** .25; return [s * w, y, z]; };
  const lidRig = () => [1, 1, 0, 0];
  out.add(grid(10, 8, lid, false), (x, y, z) => mix('#5d9a3c', '#c3cf5c', smooth(-.1, .35, z)).lerp(new THREE.Color('#33682f'), abs(x) < .02 ? .6 : 0), lidRig);
  out.add(grid(10, 8, (u, v) => { const p = lid(u, v); p[1] -= .008; return p; }, true), (x, y, z) => mix('#9c2b45', '#d8675a', smooth(-.1, .4, z)).lerp(new THREE.Color('#5c1730'), abs(x) < .02 ? .6 : 0), lidRig);
  // ---- 六條藤腳：拱起、落地、末端捲起
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * PI * 2 + .35 + (random() - .5) * .3, r = .54 + random() * .16, tall = .60 + random() * .08, curl = (random() < .5 ? -1 : 1) * (.5 + random() * .4), at = (q, y, b = 0) => new V(sin(a + b) * q, y, cos(a + b) * q);
    out.add(tube([at(.03, .62), at(.17, tall), at(.33, .46), at(.44, .16), at(r, .030), at(r + .17, .026, curl * .22), at(r + .20, .024, curl * .55), at(r + .10, .034, curl * .66)], t => .068 * (1 - t) ** .75 + .008, 6, 16), (x, y) => mix('#3a5a2a', '#6d9a40', smooth(.05, .6, y)), (x, y) => [bodySway(y) + .12 * smooth(.05, .5, y) * (i % 2 ? 1 : -1) * .5, 0, 0, 0]);
    for (const k of [.24, .40]) { const p = at(k, k < .3 ? .56 : .30), q = p.clone().add(at(.05, .055)); out.add(tube([p, p.clone().lerp(q, .5), q], t => .012 * (1 - t * .9), 4, 2), '#8a5a3c', still); }
  }
  // ---- 腰間的闊葉
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * PI * 2 + random() * .4, long = .34 + random() * .12, wide = .085 + random() * .03;
    const leaf = off => (u, v) => { const s = v * 2 - 1, w = wide * sin(PI * min(1, .12 + u * .88)) ** .8, q = .10 + long * u, y = .60 + .10 * sin(u * 2.4) - .22 * u * u - abs(s) * -.035 + off; return [sin(a) * q + cos(a) * s * w, y, cos(a) * q - sin(a) * s * w]; };
    for (const [off, flip] of [[0, false], [-.005, true]]) out.add(grid(7, 4, leaf(off), flip), (x, y, z, n, m, d, k) => mix('#3f7a34', '#86b34a', k % 5 === 2 ? .1 : clamp(Math.floor(k / 5) / 7)), (x, y) => [bodySway(y), 0, 0, .06]);
  }
  // ---- 兩條藤臂，末端為葉刃
  if (fighter) vines(out, mix); else for (const s of [1, -1]) {
    const pts = [new V(s * .26, 1.02, .02), new V(s * .46, 1.08, .06), new V(s * .62, 1.30, .12), new V(s * .70, 1.52, .20), new V(s * .64, 1.68, .30)], arm = (x, y) => [bodySway(y), 0, 0, s * smooth(.28, .72, abs(x)) * (.4 + .6 * smooth(1.05, 1.6, y))];
    out.add(tube(pts, t => .034 * (1 - t * .62), 6, 14), (x, y) => mix('#4c7d34', '#8fb64a', smooth(1, 1.6, y)), arm);
    const tip = pts[4], way = new V(-s * .30, .50, .55).normalize(), side = new V(.8, .1 * s, .5 * s).normalize();
    const blade = off => (u, v) => { const q = v * 2 - 1, w = .075 * sin(PI * min(1, .1 + u * .9)) ** .9 * (1 + .12 * cos(u * 40)), p = tip.clone().addScaledVector(way, u * .34 - .02).addScaledVector(side, q * w); return [p.x + off, p.y - .10 * u * u, p.z + .05 * u * u + off + abs(q) * .02]; };
    for (const [off, flip] of [[0, false], [.004, true]]) out.add(grid(9, 4, blade(off), flip), (x, y, z, n, m, d, k) => k % 5 === 0 || k % 5 === 4 ? mix('#a5304a', '#a5304a', 0) : mix('#6fa03f', '#c0cf62', Math.floor(k / 5) / 9), () => arm(s * .8, 1.7));
  }
  // ---- 頂飾：短梗、青苞、粉紅花
  const top = [1, 0, 0, 0]; if (fighter) return out.geometry();
  out.add(tube([new V(0, 1.44, -.24), new V(0, 1.62, -.41), new V(...CROWN)], t => .026 * (1 - t * .3), 6, 7), '#4c7d34', (x, y) => [bodySway(min(y, 1.55)), 0, 0, 0]);
  const O = new V(...CROWN);
  out.add(tube([O.clone().add(new V(0, -.02, 0)), O.clone().add(new V(0, .06, .005)), O.clone().add(new V(0, .15, .02)), O.clone().add(new V(0, .21, .035))], t => .062 * sin(PI * min(1, .18 + t * .82)) ** .8 + .002, 9, 9), (x, y) => mix('#4b7f36', '#a8bd58', smooth(1.87, 2.07, y)), () => [1, 0, 2, 0]);
  const tilt = new THREE.Matrix4().makeRotationX(.62).setPosition(O);
  for (const [n, long, lift, wide, dye, turn] of [[6, .25, .10, .098, '#ff7fb4', 0], [6, .185, .15, .075, '#ffa3cb', .52]]) for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2 + turn, petal = off => (u, v) => { const s = v * 2 - 1, w = wide * sin(PI * min(1, .10 + u * .80)) ** .7, q = .015 + long * u, p = new V(sin(a) * q + cos(a) * s * w, lift * u ** .7 - .09 * u ** 3 + s * s * .035 + off, cos(a) * q - sin(a) * s * w).applyMatrix4(tilt); return [p.x, p.y, p.z]; };
    for (const [off, flip] of [[0, false], [-.004, true]]) out.add(grid(7, 5, petal(off), flip), (x, y, z, p, q, r, k) => mix('#e0337f', dye, .15 + Math.floor(k / 6) / 7 * 1.1), () => [1, 0, 1, 0]);
  }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .012 + .034 * Math.sqrt(i / 9), p = new V(sin(a) * r, 0, cos(a) * r), q = new V(sin(a) * r * 1.9, .115 - r, cos(a) * r * 1.9); out.add(tube([p.applyMatrix4(tilt), p.clone().lerp(q.applyMatrix4(tilt), .5), q], t => t > .74 ? .014 : .0055, 5, 5), (x, y, z) => new V(x, y, z).distanceTo(q) < .035 ? '#ffd65c' : '#f7a9c8', () => [1, 0, 3, 0]); }
  return out.geometry();
}

// 著色器：mood 為 倒向 x、倒向 z、合攏、開花。每株的相位由位置取得
export function nepentMotion(clock) {
  const head = `attribute vec4 rig, mood; uniform float beastTime; varying float vGlow;
    void nepent(inout vec3 p, inout vec3 n, vec3 seat){
      float T=beastTime, s=seat.x*1.7+seat.z*.9, shut=mood.z, bloom=mood.w;
      // 頂飾：花合攏時收向梗，苞只在沒有花時出現
      vec3 O=vec3(${CROWN.map(v => v.toFixed(2)).join()}), axis=normalize(vec3(0.,.81,.58));
      if(rig.z>.5){ vec3 q=p-O; float open=1.-.86*shut;
        if(rig.z>1.5&&rig.z<2.5) q*=1.-bloom; else { float up=dot(q,axis); vec3 out_=q-axis*up; q=axis*(up+length(out_)*(1.-open)*.75)+out_*open; q*=bloom; }
        p=O+q; }
      // 蓋：平時輕輕開合，受驚時蓋上
      if(rig.y>.5){ float a=.07*sin(T*.9+s)+.05*pow(max(0.,sin(T*.43+s*1.3)),12.)*sin(T*17.)+.62*shut, c=cos(a), d=sin(a); vec2 q=p.yz-vec2(${HINGE.map(v => v.toFixed(2)).join()});
        p.yz=vec2(${HINGE.map(v => v.toFixed(2)).join()})+vec2(q.x*c-q.y*d,q.x*d+q.y*c); n.yz=vec2(n.y*c-n.z*d,n.y*d+n.z*c); }
      // 瓶身呼吸
      p.xz*=1.+.018*sin(T*1.7+s)*smoothstep(.5,.8,p.y)*(1.-smoothstep(1.1,1.4,p.y));
      // 藤臂
      float w=rig.w; p+=vec3(sin(T*1.3+s+p.y*2.)*.07,sin(T*1.05+s*1.4+w)*.09,cos(T*.9+s)*.08)*w*vec3(1.,sign(w),1.); p.x-=w*shut*.14;
      // 整株搖擺，根部不動
      vec2 lean=mood.xy+vec2(sin(T*.8+s)+.35*sin(T*1.9+s*2.),.7*sin(T*.67+s+1.3))*.045;
      p.xz+=lean*rig.x; p.y-=dot(lean,lean)*rig.x*.4;
      n.y-=dot(lean,n.xz)*.7*step(.05,rig.x); vGlow=rig.z>.5?(rig.z>2.5?1.:.42)*bloom:0.;
    }`;
  return s => {
    s.uniforms.beastTime = clock;
    s.vertexShader = head + '\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 npPos=position; nepent(npPos,objectNormal,instanceMatrix[3].xyz);')
      .replace('#include <begin_vertex>', s.vertexShader.includes('#include <beginnormal_vertex>') && !s.isDepth ? 'vec3 transformed=npPos;' : 'vec3 transformed=position, npN=vec3(0.,1.,0.); nepent(transformed,npN,instanceMatrix[3].xyz);');
  };
}
