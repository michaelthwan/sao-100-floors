// 任務用的月見草和微光。任務邏輯在 quests/quests.js，畫面在 quests/quest-ui.js。
import * as THREE from 'three';
import { HERBS, NEPENTS } from '../../play/cast.js';
import { createQuests } from '../../quests/quests.js';
import { createQuestUi } from '../../quests/quest-ui.js';
import { buildProps } from './quests-props.js';

const { PI, sin, cos } = Math, EACH = 4;

// 由橫切面連成的長葉或花瓣。path(t) 傳回 [向外, 高, 半寬]
function blade(out, turn, cuts, path, inner, outer, cup = .3, tip = true) {
  const a = new THREE.Color(inner), b = new THREE.Color(outer), c = new THREE.Color(), s = sin(turn), k = cos(turn), rows = [];
  for (let i = 0; i <= cuts; i++) {
    const t = i / cuts, [r, y, w] = path(t);
    c.lerpColors(a, b, t);
    // 中脈較低，兩邊翹起
    rows.push([[-w, y + w * cup], [0, y], [w, y + w * cup]].map(([u, h], j) => ({ p:[r * s + u * k, h, r * k - u * s], c:c.toArray().map(v => v * (j === 1 ? .82 : 1)) })));
  }
  const tri = (...v) => { for (const q of v) { out.p.push(...q.p); out.c.push(...q.c); } };
  for (let i = 0; i < cuts; i++) for (let j = 0; j < 2; j++) {
    const [p, q, r, t] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
    if (tip && i === cuts - 1) tri(p, q, rows[cuts][1]); else { tri(p, q, r); tri(p, r, t); }
  }
}
function solid(out, move) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
  if (move) g.applyMatrix4(move);
  g.computeVertexNormals();
  return g;
}
function plant(random) {
  const green = { p:[], c:[] }, flower = { p:[], c:[] };
  for (let i = 0; i < 9; i++) {
    const long = .2 + random() * .13, up = .05 + random() * .09;
    blade(green, i * 2.4 + random() * .3, 3, t => [t * long, .015 + sin(t * 2.3) * up, .036 * sin(.35 + t * 2.7)], '#4f7d43', '#86ad63');
  }
  for (let i = 0; i < 4; i++) {
    const turn = i * 1.75 + random() * .6, lean = .07 + random() * .1, tall = .34 + random() * .2 - i * .03, s = sin(turn), k = cos(turn);
    const at = t => [lean * t * t * s, tall * t, lean * t * t * k];
    // 莖：三面細柱，兩段
    const color = [new THREE.Color('#7ba05a').toArray(), new THREE.Color('#b3b072').toArray()];
    for (let j = 0; j < 2; j++) for (let f = 0; f < 3; f++) {
      const ring = (t, n) => { const [x, y, z] = at(t), a = n * PI * 2 / 3, r = .0085 - t * .003; return [x + r * cos(a), y, z + r * sin(a)]; };
      const [p, q, r, u] = [ring(j / 2, f), ring(j / 2, f + 1), ring((j + 1) / 2, f + 1), ring((j + 1) / 2, f)];
      green.p.push(...p, ...r, ...q, ...p, ...u, ...r); for (let n = 0; n < 6; n++) green.c.push(...color[j]);
    }
    // 莖上的小葉
    for (const t of [.35, .62]) {
      const leaf = { p:[], c:[] }, [x, y, z] = at(t);
      blade(leaf, turn + t * 9, 2, v => [v * .1, y + v * .045, .017 * sin(.4 + v * 2.6)], '#5a8748', '#8fb56a');
      for (let n = 0; n < leaf.p.length; n += 3) green.p.push(leaf.p[n] + x, leaf.p[n + 1], leaf.p[n + 2] + z);
      green.c.push(...leaf.c);
    }
    // 四片心形花瓣，淺杯狀，末端有凹口。每片略為重疊
    const head = { p:[], c:[] }, size = .062 + random() * .016, heart = new THREE.Color('#d8c63a').toArray(), rim = new THREE.Color('#ffef8e').toArray();
    for (let n = 0; n < 4; n++) {
      const a = n * PI / 2 + .3, on = (r, side, y) => [size * r * sin(a + side), size * y + (n % 2) * .002, size * r * cos(a + side)];
      const root = on(.06, 0, .1), mid = on(.55, 0, .2), notch = on(.93, 0, .5), edge = [on(.5, -.62, .3), on(.98, -.52, .62), on(1.08, -.24, .6), notch, on(1.08, .24, .6), on(.98, .52, .62), on(.5, .62, .3)];
      const add = (...v) => { for (const q of v) { head.p.push(...q); head.c.push(...(q === root ? heart : rim)); } };
      add(root, mid, edge[0]); add(root, edge[6], mid);
      for (let e = 0; e < 6; e++) add(mid, edge[e + 1], edge[e]);
    }
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at(1)), new THREE.Quaternion().setFromEuler(new THREE.Euler(k * .5, 0, -s * .5)), new THREE.Vector3(1, 1, 1));
    const v = new THREE.Vector3();
    for (let n = 0; n < head.p.length; n += 3) flower.p.push(...v.fromArray(head.p, n).applyMatrix4(m));
    flower.c.push(...head.c);
  }
  // 花瓣很薄，兩面都透光：法線一律朝上，不分正反面
  const petals = solid(flower), n = petals.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return [solid(green), petals];
}

export async function build(kit) {
  const quests = createQuests(kit), ui = createQuestUi(kit, quests), random = kit.randomizer(4107), clock = { value:0 };
  const group = new THREE.Group(), near = new THREE.Group(); group.add(near);
  const sway = s => {
    s.uniforms.questClock = clock;
    s.vertexShader = 'uniform float questClock;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.xz+=vec2(sin(questClock*1.5+instanceMatrix[3].x*2.),cos(questClock*1.1+instanceMatrix[3].z*2.))*.055*transformed.y*transformed.y;`);
  };
  const petal = s => { sway(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
  const [leafShape, bloomShape] = plant(random), total = HERBS.length * EACH;
  const leafPaint = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.8, side:THREE.DoubleSide, onBeforeCompile:sway });
  const bloomPaint = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.6, side:THREE.DoubleSide, emissive:'#ffe06a', onBeforeCompile:petal });
  const leaves = new THREE.InstancedMesh(leafShape, leafPaint, total), blooms = new THREE.InstancedMesh(bloomShape, bloomPaint, total);
  leaves.receiveShadow = true;
  const seats = [];
  HERBS.forEach(([x, z], i) => {
    const start = random() * 6.28;
    for (let j = 0; j < EACH; j++) {
      const a = start + j * 2.1 + random() * .5, r = j ? .3 + random() * .3 : .04, u = x + r * sin(a), v = z + r * cos(a);
      seats.push({ at:new THREE.Vector3(u, kit.height(u, v) - .012, v), turn:new THREE.Quaternion().setFromEuler(new THREE.Euler(0, random() * 6.28, 0)), size:(j ? .85 : 1.25) + random() * .35 });
    }
  });
  const m = new THREE.Matrix4(), scale = new THREE.Vector3(), grow = new Float32Array(HERBS.length);
  // full 為 0 至 1。採過後留下矮葉，花再長出來
  function place(i, full) {
    for (let j = 0; j < EACH; j++) {
      const n = i * EACH + j, s = seats[n];
      leaves.setMatrixAt(n, m.compose(s.at, s.turn, scale.setScalar(s.size * (.45 + .55 * full))));
      blooms.setMatrixAt(n, m.compose(s.at, s.turn, scale.setScalar(Math.max(1e-4, s.size * full))));
    }
    leaves.instanceMatrix.needsUpdate = blooms.instanceMatrix.needsUpdate = true;
  }
  // 微光：月見草和開花的小食人花，一次畫完。永遠面向鏡頭
  const spots = [...HERBS.map(([x, z]) => [x, .5, z, 1.1]), [...NEPENTS.filter(n => n.bloom).map(n => [n.at[0], 1.62, n.at[1], 1.8])[0]]];
  const quad = new THREE.InstancedBufferGeometry(); quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, y, z, r]) => [x, kit.height(x, z) + y, z, r])), 4));
  const power = new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1); quad.setAttribute('power', power); quad.instanceCount = spots.length;
  const halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, fog:false, uniforms:{ lamp:kit.lamp, clock },
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 seat; attribute float power; varying vec2 at; varying vec3 tint; uniform float lamp,clock;
      void main(){ at=position.xy; float pink=step(1.6,seat.w);
        tint=mix(vec3(1.,.88,.42),vec3(1.,.42,.62),pink)*power*mix(.07,.24,lamp)*(.86+.14*sin(clock*1.7+seat.x));
        vec4 eye=viewMatrix*vec4(seat.xyz,1.); eye.xy+=position.xy*seat.w*.8; eye.z+=1.1; gl_Position=projectionMatrix*eye; }`,
    fragmentShader:`varying vec2 at; varying vec3 tint;
      void main(){ float r=1.-min(1.,length(at)); gl_FragColor=vec4(tint*r*r*(.35+.65*r),0.); }`,
  }));
  halo.frustumCulled = false;
  near.add(leaves, blooms, halo);
  HERBS.forEach((_, i) => { grow[i] = quests.grown(i) ? 1 : 0; place(i, grow[i]); power.array[i] = grow[i]; });
  const props = buildProps(kit, quests); group.add(props.group);
  leaves.computeBoundingSphere(); leaves.frustumCulled = blooms.frustumCulled = false;

  return {
    group, world:true, quests, ui,
    update(dt, elapsed, camera) {
      quests.approach(dt, camera); ui.update(dt); props.update(dt, elapsed, camera);
      const p = camera.position;
      near.visible = Math.hypot(p.x + 816, p.z - 122, p.y) < 90 + 110 * kit.detail.value;
      if (!near.visible) return;
      clock.value = elapsed % 6283;
      bloomPaint.emissiveIntensity = .12 + .3 * kit.lamp.value;
      for (let i = 0; i < grow.length; i++) {
        const to = quests.grown(i) ? 1 : 0;
        if (grow[i] === to) continue;
        grow[i] = to ? Math.min(1, grow[i] + dt * .4) : Math.max(0, grow[i] - dt * 4);
        place(i, grow[i]); power.array[i] = grow[i]; power.needsUpdate = true;
      }
      const wanted = quests.wants() && !quests.shut ? 1 : 0, last = spots.length - 1;
      if (power.array[last] !== wanted) { const d = wanted - power.array[last]; power.array[last] = Math.abs(d) < .02 ? wanted : power.array[last] + d * Math.min(1, dt * 3); power.needsUpdate = true; }
    },
  };
}

export default { name:'quests', group:'outer', priority:11, visible:distance => true, space:'world', build };
