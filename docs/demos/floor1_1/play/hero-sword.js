// 劍和劍鞘：手上和背上的位置、握劍的手指、劍身兩端的座標。AI 協作，human_reviewed: false。
import * as THREE from 'three';

const HAND = 'HandR', BACK = 'Chest';
// 在手，以手骨的座標計（+Y 為指節，+X 為掌心，-Z 為拇指一側）：at 為握點（公尺），out 為劍尖的方向，劍刃朝指節。換劍或換模型時只改這裡
// 手指繞 Z 軸向掌心收，各骨為整個轉向；拇指由 rest 轉到指向 to
const GRIP = { at:[.032, .058, .016], out:[0, .1, -1], fingers:{ FingersR:-1.1, TipsR:-2 }, thumb:{ bone:'ThumbR', rest:[-.252, .141, -.055, .956], to:[.70, .66, -.25] } };
// 在背：以站姿的模型座標計。劍柄在右肩後，劍尖向左腰。sink 為劍插入鞘口的深度。離身體多遠由模型決定，見 hero-assets.js 的 back
const REST = { mouth:[-.155, 1.40], way:[.36, -.9, -.03], sink:.072 };
const EDGE = [.09, 1.02];   // 刀光由劍身的哪裡到哪裡，沿劍身的公尺數

export function createSword() {
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0), home = new THREE.Matrix4(), mesh = new THREE.Object3D(), grip = new THREE.Matrix4(), rest = new THREE.Matrix4(), curl = {};
  let blade = null, sheath = null, hand = null, back = null, held = false;
  return {
    get mesh() { return mesh; }, get held() { return held; }, hold(on) { held = on; },
    // 劍和鞘在身體的網格內，各由一根骨頭帶動。mesh 只記住是否顯示。body 為模型的場景，by 為骨名到骨頭的 Map
    bind(sword, body, by) {
      blade = by.get(sword.blade); sheath = by.get(sword.sheath); blade.matrixAutoUpdate = sheath.matrixAutoUpdate = false;
      hand = by.get(HAND); back = by.get(BACK); back.add(sheath);
      // 先在模型座標定位，再換到胸骨
      body.updateMatrixWorld(true);
      const mouth = new THREE.Vector3(...REST.mouth, sword.back), dir = new THREE.Vector3(...REST.way).normalize(), wide = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1)).normalize(), out = new THREE.Vector3().crossVectors(wide, dir).normalize(), inv = back.matrixWorld.clone().invert();
      home.multiplyMatrices(inv, new THREE.Matrix4().makeBasis(wide.clone(), dir.clone().negate(), out.clone().negate()).setPosition(mouth));
      rest.multiplyMatrices(inv, new THREE.Matrix4().makeBasis(wide.clone().negate(), dir.clone(), out.clone().negate()).setPosition(mouth.clone().addScaledVector(dir, -REST.sink)));
      const long = new THREE.Vector3(...GRIP.out).normalize(), edge = new THREE.Vector3(0, 1, 0).addScaledVector(long, -long.y).normalize();
      grip.makeBasis(edge, long, new THREE.Vector3().crossVectors(edge, long)).setPosition(...GRIP.at);
      const { thumb } = GRIP, q = new THREE.Quaternion(...thumb.rest).normalize(); for (const n in GRIP.fingers) curl[n] = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, GRIP.fingers[n]));
      curl[thumb.bone] = q.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0).applyQuaternion(q), new THREE.Vector3(...thumb.to).normalize()));
      back.add(blade);
    },
    // 每幀，在骨頭的姿勢寫好之後
    fingers(pose) { if (held) for (const name in curl) pose.set(name, curl[name]); },
    place() { const at = held ? hand : back; if (blade.parent !== at) at.add(blade); blade.matrix.copy(!mesh.visible ? NONE : held ? grip : rest); sheath.matrix.copy(mesh.visible ? home : NONE); },
    // 劍身兩端的世界座標
    points(base, tip) { blade.updateWorldMatrix(true, false); base.set(0, EDGE[0], 0).applyMatrix4(blade.matrixWorld); tip.set(0, EDGE[1], 0).applyMatrix4(blade.matrixWorld); },
  };
}
