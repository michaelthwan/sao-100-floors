// 林中的小徑、日光光束和夜裡的螢火。共三次繪製，只在樹林附近顯示。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { trailMaterial } from '../../shared/terrain/terrain-detail.js';
import { TRAILS, GLADES } from '../../shared/plants/woods-plan.js';

const { hypot, sin, cos, PI, min, max } = Math;

function path(kit) {
  const xyz = [], normal = [], colour = [], index = [], n = new THREE.Vector3(), c = new THREE.Color(), dirt = ['#7f7050', '#998a64', '#b3a47c'].map(h => new THREE.Color(h));
  for (const [order, line] of TRAILS.entries()) {
    const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), steps = Math.round(curve.getLength() / 1.1), across = 6;
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps), end = min(1, min(i, steps - i) / 4), base = xyz.length / 3;
      const wide = 1.35 + .28 * sin(i * .43 + order * 2) + .16 * sin(i * 1.27), slip = .22 * sin(i * .31 + order);
      for (let k = 0; k <= across; k++) {
        const e = k / across * 2 - 1, s = e * wide * (1 + .14 * sin(i * 2.1 + k * 3.7)) + slip, x = p.x - t.z * s, z = p.z + t.x * s;
        xyz.push(x, kit.height(x, z) + .045, z); kit.terrain.normal(x, z, n); normal.push(n.x, n.y, n.z);
        const v = .5 + .5 * sin(i * .83 + k * 1.9 + order) * cos(i * .37 - k);
        c.copy(dirt[0]).lerp(dirt[1], min(1, v * 1.6)).lerp(dirt[2], max(0, 1 - Math.abs(e) * 1.6) * .7);
        colour.push(c.r, c.g, c.b, k === 0 || k === across ? 0 : (Math.abs(e) > .5 ? .62 + .25 * v : .92) * end);
        if (i && k) { const a = base + k, b = a - across - 1; index.push(b - 1, b, a, b - 1, a, a - 1); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', xyz, 3], ['normal', normal, 3], ['color', colour, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, trailMaterial(useGround(kit), kit));
  mesh.receiveShadow = true; mesh.name = 'woods-path';
  return mesh;
}

// 光束：沿陽光方向的長條，繞自己的軸轉向鏡頭
function beams(kit, random) {
  const list = [];
  for (const [x, z, r] of GLADES) for (let i = 0; i < (r > 10 ? 6 : 3); i++) { const a = random() * PI * 2, q = r * .85 * Math.sqrt(random()); list.push([x + q * cos(a), z + q * sin(a), .45 + .95 * random(), random()]); }
  const g = new THREE.InstancedBufferGeometry(), home = new Float32Array(list.length * 3), form = new Float32Array(list.length * 2);
  list.forEach(([x, z, w, s], i) => { home.set([x, kit.height(x, z), z], i * 3); form.set([w, s], i * 2); });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3)); g.setAttribute('form', new THREE.InstancedBufferAttribute(form, 2));
  g.instanceCount = list.length;
  const uniforms = { toSun:{ value:kit.aim }, tint:{ value:kit.sun.color }, power:{ value:0 }, clock:{ value:0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, toneMapped:false, fog:false,
    vertexShader:`attribute vec3 home; attribute vec2 form; uniform vec3 toSun; uniform float clock; varying vec3 way; varying float seen;
      void main(){
        vec3 axis=normalize(toSun*vec3(1.,1.,1.)+vec3(0.,.35,0.)); vec3 at=home+axis*position.y*15.;
        vec3 eye=cameraPosition-at, side=normalize(cross(axis,eye));
        float far=distance(cameraPosition.xz,home.xz);
        seen=smoothstep(2.5,8.,far)*(1.-smoothstep(45.,80.,far))*(.72+.28*sin(clock*.35+form.y*30.));
        way=vec3(position.x,position.y,form.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(at+side*position.x*form.x*(.7+.5*position.y),1.);
      }`,
    fragmentShader:`uniform vec3 tint; uniform float power; varying vec3 way; varying float seen;
      void main(){
        float edge=1.-way.x*way.x; edge*=edge;
        float bands=.72+.28*sin(way.x*7.+way.z*40.);
        gl_FragColor=vec4(tint*edge*bands*seen*power*smoothstep(0.,.16,way.y)*(1.-smoothstep(.45,1.,way.y)),1.);
      }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'woods-beams';
  return { mesh, uniforms };
}

function sparks(kit, random) {
  const at = [], own = [];
  for (const [x, z, r] of GLADES) for (let i = 0; i < (r > 10 ? 26 : 13); i++) { const a = random() * PI * 2, q = r * Math.sqrt(random()), u = x + q * cos(a), v = z + q * sin(a); at.push(u, kit.height(u, v) + .35 + 1.9 * random(), v); own.push(random()); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 1));
  const uniforms = { clock:{ value:0 }, lamp:kit.lamp, tall:{ value:720 } };
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false,
    vertexShader:`attribute float own; uniform float clock,lamp,tall; varying float glow;
      void main(){
        float t=clock*(.25+.2*own)+own*40.; vec3 p=position+vec3(sin(t)*1.1,sin(t*1.7+own*9.)*.4,cos(t*.8+own*5.)*1.1);
        vec4 eye=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*eye;
        glow=lamp*smoothstep(.1,.7,sin(clock*(.8+own)+own*50.)*.5+.5)*(1.-smoothstep(40.,75.,-eye.z));
        gl_PointSize=clamp(tall*.17/max(.5,-eye.z),2.,34.);
      }`,
    fragmentShader:`varying float glow; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.75,1.,.32)*glow*(1.6*exp(-d*d*14.)+.35*max(0.,1.-d)),1.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'woods-sparks';
  return { mesh, uniforms };
}

export function createAir(kit) {
  const random = kit.randomizer(77), trail = path(kit), sun = beams(kit, random), fly = sparks(kit, random);
  return {
    parts:[trail, sun.mesh, fly.mesh],
    update(elapsed, camera) {
      const p = camera.position, near = hypot(p.x + 840, p.z - 110);
      trail.visible = near < 260 && p.y < 120;
      const day = (1 - kit.lamp.value) * max(0, min(1, (kit.aim.y - .1) * 5));
      sun.mesh.visible = near < 200 && day > .02; fly.mesh.visible = near < 200 && kit.lamp.value > .02;
      sun.uniforms.power.value = .16 * day; sun.uniforms.clock.value = fly.uniforms.clock.value = elapsed;
      fly.uniforms.tall.value = innerHeight;
    },
  };
}
