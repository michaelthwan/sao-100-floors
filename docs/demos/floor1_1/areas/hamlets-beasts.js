// 村裡的牲口：牛、綿羊、山羊。一個物種一次畫完，低頭吃草、甩尾由著色器推動。前方為 +Z，單位公尺。
import * as THREE from 'three';
import { bin, fromThree, tube } from './beasts-shapes.js?v=1';

const { sin, cos, PI, hypot, min, max } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const bend = (stops, t) => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, p] = stops[i - 1], [b, q] = stops[i], k = (t - a) / (b - a), s = k * k * (3 - 2 * k); return p + (q - p) * s; } return stops.at(-1)[1]; };
const ball = (x, y, z, a, b, c, w = 8, h = 6) => fromThree(new THREE.SphereGeometry(1, w, h).scale(a, b, c).translate(x, y, z));
// rig：x 為頭頸的跟隨量，y 為尾
const SPEC = {
  cow:{ back:1.18, len:.82, girth:.40, neck:[1.12, .72], head:[1.26, 1.18], hue:(x, y, z) => { const n = sin(x * 5 + 1.3) + sin(y * 6.1 + z * 4.3 + 2) + sin(z * 5.2 - x * 3); return n > .35 ? '#7c4526' : '#f0e6d4'; }, face:'#7c4526', muzzle:'#dba992', leg:'#ece2d0', hoof:'#3a2f28', horn:'#e8dcbc', pivot:[1.12, .66] },
  sheep:{ back:.66, len:.46, girth:.30, neck:[.68, .42], head:[.80, .66], hue:(x, y, z) => sin(x * 31 + y * 17) * sin(z * 27 + y * 23) > .1 ? '#f4ecda' : '#e3d8c0', face:'#4a3c34', muzzle:'#3a2f2a', leg:'#4a3c34', hoof:'#2a221e', pivot:[.66, .38], wool:true },
  goat:{ back:.68, len:.46, girth:.21, neck:[.70, .42], head:[.94, .68], hue:(x, y, z) => z > .16 ? '#8a5a36' : y > .78 ? '#b98a56' : '#d9bd91', face:'#8a5a36', muzzle:'#e6d3b0', leg:'#6b4a30', hoof:'#2a221e', horn:'#8d8068', pivot:[.68, .36], beard:true },
};
function shape(kind) {
  const s = SPEC[kind], o = bin(), k = s.back / 1.18, H = [1, 0, 0, 0], N = [0, 0, 0, 0], G = s.girth;
  // 軀幹：臀、腹、肩
  o.add(tube([V(0, s.back * .98, -s.len), V(0, s.back, -s.len * .6), V(0, s.back * .96, 0), V(0, s.back * .98, s.len * .6), V(0, s.back * .98, s.len)], t => G * bend([[0, .22], [.08, .72], [.3, .98], [.55, 1.06], [.8, .92], [.95, .66], [1, .2]], t), 12, 16, 1.12), s.hue, N);
  if (s.wool) for (let i = 0; i < 46; i++) { const a = i * 2.4, z = -s.len * .95 + i / 45 * s.len * 1.9, r = G * (1 - .5 * (z / s.len) ** 4); o.add(ball(sin(a) * r * .95, s.back + cos(a) * r * .92, z, .085, .08, .085, 6, 4), i % 3 ? '#f4ecda' : '#e6dcc6', N); }
  // 頸和頭
  o.add(tube([V(0, s.back, s.len * .7), V(0, s.neck[0] + (s.head[0] - s.neck[0]) * .5, (s.neck[1] + s.head[1]) / 2), V(0, s.head[0], s.head[1])], t => G * (.62 - .28 * t), 9, 6), kind === 'cow' ? s.hue : s.wool ? '#eee4d0' : s.face, (x, y, z) => [min(1, max(0, (z - s.pivot[1]) / (s.head[1] - s.pivot[1]))), 0, 0, 0]);
  const [hy, hz] = s.head; o.add(tube([V(0, hy + .06 * k, hz - .06 * k), V(0, hy, hz + .14 * k), V(0, hy - .14 * k, hz + .40 * k)], t => k * bend([[0, .10], [.2, .185], [.6, .15], [1, .09]], t), 9, 7), (x, y, z) => kind === 'cow' && Math.abs(x) < .045 ? '#f0e6d4' : s.face, H);
  o.add(ball(0, hy - .15 * k, hz + .41 * k, .115 * k, .095 * k, .08 * k), s.muzzle, H);
  for (const e of [1, -1]) {
    o.add(ball(e * .27 * k, hy + .06 * k, hz + .01, .13 * k, .035 * k, .06 * k, 6, 4), s.face, H); o.add(ball(e * .15 * k, hy + .03 * k, hz + .13 * k, .028 * k, .032 * k, .032 * k, 6, 4), '#15110f', H);
    if (s.horn) o.add(kind === 'cow' ? tube([V(e * .10 * k, hy + .15 * k, hz), V(e * .27 * k, hy + .19 * k, hz + .02), V(e * .32 * k, hy + .33 * k, hz + .05)], t => .034 * (1 - t * .85), 6, 6) : tube([V(e * .05, hy + .09, hz), V(e * .08, hy + .24, hz - .08), V(e * .11, hy + .22, hz - .20)], t => .024 * (1 - t * .85), 6, 6), s.horn, H);
    // 腿：上粗下細，有膝和蹄
    for (const z of [s.len * .68, -s.len * .72]) { const x = e * G * .56, back = z < 0 ? -.06 * k : .02 * k; o.add(tube([V(x, s.back * .86, z), V(x, s.back * .5, z - back * .5), V(x, s.back * .27, z + back), V(x, .05, z)], t => k * bend([[0, .15], [.35, .10], [.6, .062], [.85, .05], [1, .062]], t), 7, 8), s.leg, N); o.add(fromThree(new THREE.CylinderGeometry(.06 * k, .078 * k, .09 * k, 7).translate(x, .045 * k, z + .01)), s.hoof, N); }
  }
  if (s.beard) o.add(fromThree(new THREE.ConeGeometry(.035, .17, 5).rotateX(PI).translate(0, hy - .24, hz + .14)), '#e6d3b0', H);
  if (kind === 'cow') { o.add(ball(0, .80, -.36, .17, .12, .19), '#e3b3a0', N); o.add(fromThree(new THREE.CylinderGeometry(.055, .085, .14, 8).translate(0, 1.02, 1.03)), '#d39a3e', [.6, 0, 0, 0]); o.add(fromThree(new THREE.TorusGeometry(.235, .02, 5, 14).rotateX(.5).translate(0, 1.2, .98)), '#8f3126', [.55, 0, 0, 0]); }
  const tz = -s.len; o.add(tube(kind === 'cow' ? [V(0, 1.3, tz + .02), V(0, 1.22, tz - .09), V(0, .85, tz - .12), V(0, .52, tz - .10)] : [V(0, s.back + .05, tz), V(0, s.back - (s.wool ? .06 : -.08), tz - .08), V(0, s.back - (s.wool ? .2 : -.12), tz - .09)], t => kind === 'cow' ? .024 + (t > .8 ? .03 * sin((t - .8) * 5 * PI) : 0) : .035 * (1 - t * .4), 5, 8), (x, y) => kind === 'cow' ? y < .7 ? '#5a3019' : '#f0e6d4' : s.wool ? '#eee4d0' : '#6b4a30', (x, y) => [0, min(1, max(0, (s.back + .1 - y) * 1.6)), 0, 0]);
  return o.geometry('rig');
}
// spots：[x, z, 朝向, 大小]。graze 為低頭的角度
export function herd(kit, kind, spots, g, clock) {
  const s = SPEC[kind], m = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }); m.customProgramCacheKey = () => 'hamlets-' + kind;
  m.onBeforeCompile = q => { q.uniforms.uTime = clock; q.vertexShader = 'attribute vec4 rig; uniform float uTime;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { float id=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3, t=uTime*.16+id, down=smoothstep(-.25,.35,sin(t))*rig.x, a=down*${kind === 'cow' ? '1.02' : '.88'}+rig.x*.05*sin(uTime*1.9+id), c=cos(a), n=sin(a), yw=rig.x*.32*(1.-down)*sin(uTime*.37+id*3.);
      vec3 p=transformed-vec3(0.,${s.pivot[0].toFixed(2)},${s.pivot[1].toFixed(2)}); if(rig.x>0.){ p=vec3(p.x,p.y*c-p.z*n,p.z*c+p.y*n); p.xz=mat2(cos(yw),-sin(yw),sin(yw),cos(yw))*p.xz; transformed=p+vec3(0.,${s.pivot[0].toFixed(2)},${s.pivot[1].toFixed(2)}); }
      transformed.x+=rig.y*rig.y*.16*sin(uTime*1.6+id)*(.5+.5*sin(uTime*.43+id)); }`); };
  const mesh = new THREE.InstancedMesh(shape(kind), m, spots.length), d = new THREE.Object3D();
  spots.forEach(([x, z, a, k = 1], i) => { d.position.set(x, g(x, z), z); d.rotation.set(0, a, 0); d.scale.setScalar(k); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); });
  mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 2; mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'hamlets-' + kind;
  return mesh;
}
export const herdSolids = (kind, spots, g) => spots.map(([x, z, , k = 1]) => ({ kind:'drum', x, z, r:(kind === 'cow' ? .75 : .42) * k, y0:g(x, z) - .5, y1:g(x, z) + (kind === 'cow' ? 1.5 : .9) * k }));
