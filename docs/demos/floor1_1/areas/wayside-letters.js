// 路牌上的字。全部寫在一張畫布上，所有字面合成一個網格。
import * as THREE from 'three';

const COLS = 2, ROWS = 8, SIZE = 1024;
export function buildLetters(kit, letters, face) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), names = [...new Set(letters.map(l => l.text))], w = SIZE / COLS, h = 112;
  canvas.width = SIZE; canvas.height = SIZE;
  // 黑底白字，只作透明度，縮小後字邊不會發黑
  g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineJoin = 'round';
  names.forEach((text, i) => {
    const x = (i % COLS) * w + 12, y = (i / COLS | 0) * SIZE / ROWS + h / 2, [place, ...rest] = text.split(' ');
    const font = n => { g.font = `700 ${n}px "DFKai-SB","BiauKai","標楷體","Kaiti TC","Microsoft JhengHei",serif`; }, more = rest.join(' ');
    font(84); const a = g.measureText(place).width; font(46); const fit = Math.min(1, (w - 24) / (a + 14 + g.measureText(more).width));
    g.save(); g.translate(x, y); g.scale(fit, 1);
    font(84); g.fillText(place, 0, 0); g.strokeText(place, 0, 0); font(46); g.fillText(more, a + 14, 9); g.strokeText(more, a + 14, 9); g.restore();
  });
  const map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  const pos = [], uv = [], normal = [], v = new THREE.Vector3(), n = new THREE.Vector3(), W = 1.36, H = W * h / w;
  for (const l of letters) for (const back of [0, 1]) {
    const i = names.indexOf(l.text), u0 = (i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - (i / COLS | 0) / ROWS, v0 = v1 - h / SIZE, s = back ? -1 : 1, z = back ? face.back : face.front;
    n.set(0, 0, s).transformDirection(l.matrix);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set(face.x + s * (a - .5) * W, (b - .5) * H, z).applyMatrix4(l.matrix); pos.push(v.x, v.y, v.z); normal.push(n.x, n.y, n.z); uv.push(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // 夜裡靠牌頂的小燈，字仍可讀
  const material = new THREE.MeshStandardMaterial({ color:'#fff3d6', alphaMap:map, transparent:true, depthWrite:false, roughness:.8, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
  material.onBeforeCompile = s => { s.uniforms.wayLamp = kit.lamp; s.fragmentShader = 'uniform float wayLamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.12+wayLamp*vec3(.5,.3,.14));'); };
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'wayside-letters'; mesh.receiveShadow = true;
  return { mesh, names };
}
