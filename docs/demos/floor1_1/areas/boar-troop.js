// 狂暴野豬群。介面和 beasts-troop.js 的 createTroop() 相同，網格由 boar.bin 載入，骨架每幀由 boar-rig.js 算出。
// 載入失敗時拋出錯誤，由 beasts.js 改用舊的野豬。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { createAnimal } from './beasts-mind.js?v=11';
import { createBody, FEET } from './boar-rig.js?v=1';
import { loadBoar, boarPose, boarMaterial, WIDE } from './boar-skin.js?v=1';

const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), at = new THREE.Vector3(), big = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const SWAP = [.76, .80], FADE = 300;   // 走出第二項（佔 near 的比例）換遠看版，走回第一項換近看版。換的 0.3 秒內兩級以網點互補，所以看不到跳變；其他時間只畫一級

export async function createSounder(list, parent, ground, kit, random) {
  const shapes = await loadBoar(), { data, map } = boarPose(list.length), material = boarMaterial(map, kit.lamp);
  for (let i = 0; i < 690; i++) random();   // 保持狼、鳥和食人花的位置和舊版相同
  const levels = shapes.map(g => {
    const mesh = new THREE.InstancedMesh(g, material, list.length), slot = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('slot', slot); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true;
    for (let i = 0; i < list.length; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    parent.add(mesh); return { mesh, slot, n:0 };
  });
  const animals = list.map(home => createAnimal('boar', home, ground, kit, random, FEET));
  animals.forEach((a, i) => { a.dye = new THREE.Color().setScalar(.88 + .22 * random()); a.dye.r *= .97 + .08 * random(); a.row = i; a.body = createBody(a); });
  // slot：資料圖的第幾行；網點的比例，正數為近看版佔多少，負數為遠看版佔多少
  const put = (l, a, part) => { const i = l.n++; l.mesh.setMatrixAt(i, m4); l.mesh.setColorAt(i, a.dye); l.slot.setXY(i, a.row, part); };
  return {
    kind:'boar', levels, animals,
    begin() { for (const l of levels) l.n = 0; },
    draw(a, fine, grow, far = fine ? 0 : 1) {
      m4.compose(at.set(a.x, a.y, a.z), quat.setFromAxisAngle(up, a.yaw + (a.show ?? 0)), big.setScalar(grow));
      const now = a.time ?? 0, gone = now - (a.seenAt ?? -1e9); a.seenAt = now;
      a.near1 = a.near1 ? far < SWAP[1] : far < SWAP[0]; const to = a.near1 ? 1 : 0;
      a.blend = gone > 500 || a.blend === undefined ? to : Math.min(1, Math.max(0, a.blend + (to ? 1 : -1) * gone / FADE)); const k = a.blend;
      if (k > 0) put(levels[0], a, k); if (k < 1) put(levels[1], a, k - 1);
      data.set(a.body.out, a.row * WIDE * 4); map.needsUpdate = true;
    },
    end() { for (const l of levels) { l.mesh.count = l.n; l.mesh.visible = l.n > 0; if (l.n) l.mesh.instanceMatrix.needsUpdate = l.mesh.instanceColor.needsUpdate = l.slot.needsUpdate = true; } },
  };
}
