// 一群同種的動物：建立近、遠兩個網格，每幀把 beasts-mind.js 算出的位置和姿勢寫進實例。
import * as THREE from 'three';
import { beast } from '../../shared/creatures/beasts-shapes.js';
import { BOAR } from './beasts-boar.js';
import { furry } from './beasts-skin.js';
import { createAnimal } from '../../shared/creatures/beasts-mind.js';

const FORMS = { boar:BOAR };   // 其他種類的形狀在 beasts-shapes.js
const m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler(), at = new THREE.Vector3(), big = new THREE.Vector3(), v = new THREE.Vector3();

// list 為各隻的住處 [x, z, 半徑, 可否走進樹林]
export function createTroop(kind, list, parent, ground, kit, random) {
  const form = FORMS[kind] ?? kind, close = beast(form, random, 1), material = furry(close, kind, kit.lamp);
  const levels = [close, beast(form, random, .74)].map(shape => {
    const g = shape.geometry, mesh = new THREE.InstancedMesh(g, material, list.length), feet = [0, 1, 2, 3].map(() => new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3).setUsage(THREE.DynamicDrawUsage)), pose = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(THREE.DynamicDrawUsage), burn = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('burn', burn); feet.forEach((f, i) => g.setAttribute('foot' + i, f)); g.setAttribute('pose', pose);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true;
    for (let i = 0; i < list.length; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    parent.add(mesh); return { mesh, feet, pose, burn, n:0 };
  });
  const animals = list.map(home => createAnimal(kind, home, ground, kit, random, close.feet));
  animals.forEach(a => { a.dye = new THREE.Color().setScalar(.88 + .22 * random()); a.dye.r *= .97 + .08 * random(); });
  const rest = close.feet;
  return {
    kind, levels, animals,
    begin() { for (const l of levels) l.n = 0; },
    // 畫一隻。fine 為用近看的網格，grow 為大小
    draw(a, fine, grow) {
      const l = levels[fine ? 0 : 1], i = l.n++, foe = a.foe;
      m4.compose(at.set(a.x, a.y + a.bob + a.act.bob, a.z), quat.setFromEuler(euler.set(a.pitch + a.tip + a.act.tip, a.yaw, a.roll + a.act.roll, 'YXZ')), big.setScalar(grow * (1 + (foe?.look.burst ?? 0) * .07)));
      l.mesh.setMatrixAt(i, m4); l.mesh.setColorAt(i, a.dye); inv.copy(m4).invert();
      for (let k = 0; k < 4; k++) { const f = a.feet[k], q = k === 0 && f.down ? a.act : null; v.set(f.x, f.y, f.z).applyMatrix4(inv); if (q) { v.y += q.pawY; v.z += q.pawZ; } l.feet[k].setXYZ(i, v.x - rest[k][0], v.y, v.z - rest[k][1]); }
      l.pose.setXYZW(i, a.head + a.act.head, a.look + a.act.look, a.tail, a.lift);
      if (foe) l.burn.setXYZ(i, foe.look.flash, foe.look.burst, foe.look.rage);
    },
    end() { for (const l of levels) { l.mesh.count = l.n; l.mesh.visible = l.n > 0; if (l.n) { l.mesh.instanceMatrix.needsUpdate = l.mesh.instanceColor.needsUpdate = l.pose.needsUpdate = l.burn.needsUpdate = true; for (const f of l.feet) f.needsUpdate = true; } } },
  };
}
