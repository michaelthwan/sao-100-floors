// 深林的氣氛：小徑、日光光束和夜裡的螢火。只在附近顯示，最多三次繪製。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { trailMaterial } from '../../shared/terrain/terrain-detail.js';
import { TRAILS, GLADES, GIANT } from '../../shared/plants/forest-plan.js';
import { HOLES } from '../../shared/plants/forest-shapes.js';

const { hypot, sin, cos, PI, min, max, abs, sqrt } = Math;

function path(kit) {
  const xyz = [], normal = [], colour = [], index = [], n = new THREE.Vector3(), c = new THREE.Color(), dirt = ['#6f6146', '#8d7c58', '#a8966c'].map(h => new THREE.Color(h));
  for (const [order, line] of TRAILS.entries()) {
    const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), steps = Math.round(curve.getLength() / 1.2), across = 6;
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps), end = min(1, min(i, steps - i) / 5), base = xyz.length / 3, wide = 1.3 + .28 * sin(i * .39 + order * 2) + .16 * sin(i * 1.27), slip = .25 * sin(i * .29 + order);
      for (let k = 0; k <= across; k++) {
        const e = k / across * 2 - 1, s = e * wide * (1 + .14 * sin(i * 2.1 + k * 3.7)) + slip, x = p.x - t.z * s, z = p.z + t.x * s, v = .5 + .5 * sin(i * .83 + k * 1.9 + order) * cos(i * .37 - k);
        xyz.push(x, kit.height(x, z) + .05, z); kit.terrain.normal(x, z, n); normal.push(n.x, n.y, n.z);
        c.copy(dirt[0]).lerp(dirt[1], min(1, v * 1.6)).lerp(dirt[2], max(0, 1 - abs(e) * 1.6) * .6);
        colour.push(c.r, c.g, c.b, k === 0 || k === across ? 0 : (abs(e) > .5 ? .6 + .25 * v : .92) * end);
        if (i && k) { const a = base + k, b = a - across - 1; index.push(b - 1, b, a, b - 1, a, a - 1); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', xyz, 3], ['normal', normal, 3], ['color', colour, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, trailMaterial(useGround(kit), kit));
  mesh.receiveShadow = true; mesh.name = 'forest-path';
  return mesh;
}

function beams(kit, random) {
  const list = [];
  for (const [x, z, r] of GLADES) for (let i = 0; i < (r > 12 ? 8 : 4); i++) { const a = random() * PI * 2, q = r * .9 * sqrt(random()); list.push([x + q * cos(a), z + q * sin(a), .5 + 1.1 * random(), random(), 17]); }
  // 小徑兩旁也有零星的光
  for (const t of TRAILS) for (let i = 1; i < t.length; i++) list.push([t[i][0] + (random() - .5) * 9, t[i][1] + (random() - .5) * 9, .4 + .6 * random(), random(), 14]);
  // 由巨木的破洞射入
  for (const [h, r] of HOLES) for (const s of [-.45, .3]) list.push([GIANT.x + (h + s * r) * cos(GIANT.turn), GIANT.z - (h + s * r) * sin(GIANT.turn), .34, random(), 9]);
  const g = new THREE.InstancedBufferGeometry(), home = new Float32Array(list.length * 3), form = new Float32Array(list.length * 3);
  list.forEach(([x, z, w, s, l], i) => { home.set([x, kit.height(x, z), z], i * 3); form.set([w, s, l], i * 3); });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3)); g.setAttribute('form', new THREE.InstancedBufferAttribute(form, 3)); g.instanceCount = list.length;
  const uniforms = { toSun:{ value:kit.aim }, tint:{ value:kit.sun.color }, power:{ value:0 }, clock:{ value:0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, toneMapped:false, fog:false,
    vertexShader:`attribute vec3 home,form; uniform vec3 toSun; uniform float clock; varying vec3 way; varying float seen;
      void main(){
        vec3 axis=normalize(toSun+vec3(0.,.35,0.)), at=home+axis*position.y*form.z, eye=cameraPosition-at, side=normalize(cross(axis,eye));
        float far=distance(cameraPosition.xz,home.xz);
        seen=smoothstep(2.5,8.,far)*(1.-smoothstep(50.,90.,far))*(.72+.28*sin(clock*.35+form.y*30.));
        way=vec3(position.x,position.y,form.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(at+side*position.x*form.x*(.7+.5*position.y),1.);
      }`,
    fragmentShader:`uniform vec3 tint; uniform float power; varying vec3 way; varying float seen;
      void main(){ float edge=1.-way.x*way.x; edge*=edge; float bands=.72+.28*sin(way.x*7.+way.z*40.);
        gl_FragColor=vec4(tint*edge*bands*seen*power*smoothstep(0.,.16,way.y)*(1.-smoothstep(.45,1.,way.y)),1.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'forest-beams';
  return { mesh, uniforms };
}

function sparks(kit, random) {
  const at = [], own = [], put = (u, v) => { at.push(u, kit.height(u, v) + .35 + 2.1 * random(), v); own.push(random()); };
  for (const [x, z, r] of GLADES) for (let i = 0; i < r * 1.5; i++) { const a = random() * PI * 2, q = r * sqrt(random()); put(x + q * cos(a), z + q * sin(a)); }
  for (const t of TRAILS) for (let i = 1; i < t.length; i++) for (let k = 0; k < 6; k++) { const s = random(); put(t[i - 1][0] + (t[i][0] - t[i - 1][0]) * s + (random() - .5) * 10, t[i - 1][1] + (t[i][1] - t[i - 1][1]) * s + (random() - .5) * 10); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 1));
  const uniforms = { clock:{ value:0 }, lamp:kit.lamp, tall:{ value:720 } };
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false,
    vertexShader:`attribute float own; uniform float clock,lamp,tall; varying float glow;
      void main(){
        float t=clock*(.25+.2*own)+own*40.; vec3 p=position+vec3(sin(t)*1.1,sin(t*1.7+own*9.)*.4,cos(t*.8+own*5.)*1.1);
        vec4 eye=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*eye;
        glow=lamp*(smoothstep(.1,.7,sin(clock*(.8+own)+own*50.))*.5+.5)*(1.-smoothstep(45.,85.,-eye.z));
        gl_PointSize=clamp(tall*.17/max(.5,-eye.z),2.,34.);
      }`,
    // 深林的螢火偏青，和霍倫卡西面的不同
    fragmentShader:`varying float glow; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.42,1.,.72)*glow*(1.6*exp(-d*d*14.)+.35*max(0.,1.-d)),1.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'forest-sparks';
  return { mesh, uniforms };
}

export function createAir(kit) {
  const random = kit.randomizer(83), trail = path(kit), sun = beams(kit, random), fly = sparks(kit, random), spots = [...GLADES, ...TRAILS.flat()];
  return {
    parts:[trail, sun.mesh, fly.mesh],
    update(elapsed, camera) {
      const p = camera.position; let near = 1e9;
      if (p.z < -200 && p.y < 160) for (const [x, z] of spots) near = min(near, hypot(p.x - x, p.z - z));
      trail.visible = near < 220 && p.x > -900 && p.x < 400;
      const day = (1 - kit.lamp.value) * max(0, min(1, (kit.aim.y - .1) * 5));
      sun.mesh.visible = near < 95 && day > .02; fly.mesh.visible = near < 95 && kit.lamp.value > .02;
      sun.uniforms.power.value = .17 * day; sun.uniforms.clock.value = fly.uniforms.clock.value = elapsed; fly.uniforms.tall.value = innerHeight;
    },
  };
}
