// 人物頭上的名牌。全部合成一次繪製；大小隨距離調整，畫面上保持一致，會被牆遮住。
import * as THREE from 'three';

const W = 512, H = 128, NEAR = 10.4, FAR = 12;

export function buildNames(kit, people) {
  const rows = Math.ceil(people.length / 2), c = document.createElement('canvas'), g = c.getContext('2d'), n = people.length;
  c.width = W * 2; c.height = H * rows;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const cell = new Float32Array(n * 2), shown = new Float32Array(n);
  people.forEach((p, i) => {
    const x = (i % 2 + .5) * W, y = Math.floor(i / 2) * H, write = (text, size, top, fill) => { g.font = `700 ${size}px "Microsoft JhengHei","PingFang TC",sans-serif`; g.lineWidth = size * .22; g.strokeStyle = '#0d2536'; g.strokeText(text, x, y + top); g.fillStyle = fill; g.fillText(text, x, y + top); };
    write(p.name, 54, 40, '#fffdf4'); write(p.role, 32, 94, '#ffdc94');
    cell.set([i % 2, rows - 1 - Math.floor(i / 2)], i * 2);
  });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.premultiplyAlpha = true;
  const quad = new THREE.PlaneGeometry(4, 1).translate(0, .5, 0), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index; geometry.setAttribute('position', quad.attributes.position); geometry.setAttribute('uv', quad.attributes.uv);
  const at = new Float32Array(n * 3);
  people.forEach((p, i) => at.set([p.x, p.y + p.tall, p.z], i * 3));
  geometry.setAttribute('at', new THREE.InstancedBufferAttribute(at, 3)); geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
  const show = new THREE.InstancedBufferAttribute(shown, 1); show.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('shown', show);
  geometry.instanceCount = n;
  const material = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, toneMapped:false, premultipliedAlpha:true, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
    uniforms:{ map:{ value:map }, lamp:kit.lamp },
    vertexShader:`attribute vec3 at; attribute vec2 cell; attribute float shown; varying vec2 vUv; varying float vShown;
      void main(){ vec4 eye=viewMatrix*vec4(at,1.); float far=length(eye.xyz), size=max(.115,far*.066)*min(1.,.62*projectionMatrix[1][1]);
        eye.xy+=position.xy*size*step(.001,shown); eye.xyz*=1.-.15/max(far,.5); vUv=(uv+cell)/vec2(2.,${rows}.); vShown=shown; gl_Position=projectionMatrix*eye; }`,
    fragmentShader:`uniform sampler2D map; uniform float lamp; varying vec2 vUv; varying float vShown;
      void main(){ vec4 c=texture2D(map,vUv)*vShown; if(c.a<.01) discard; gl_FragColor=vec4(c.rgb*mix(1.05,.62,lamp),c.a); }` });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'folk-names'; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
  return { mesh,
    place(i, y) { at[i * 3 + 1] = y; geometry.attributes.at.needsUpdate = true; },
    // away 為各人與鏡頭的距離
    update(away) {
      let any = false, changed = false;
      for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(1, (FAR - away[i]) / (FAR - NEAR))); if (v > 0) any = true; if (Math.abs(v - shown[i]) > .004 || !v !== !shown[i]) { shown[i] = v; changed = true; } }
      if (changed) show.needsUpdate = true;
      mesh.visible = any;
    },
  };
}
