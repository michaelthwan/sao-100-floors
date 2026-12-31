// 擋在鏡頭和主角之間的樹葉以網點淡出，貼近鏡頭的葉片也一樣。樹幹和影子不變。
import * as THREE from 'three';

const hero = { value:new THREE.Vector3(0, 0, 0) };
export const veilUniforms = { veilHero:hero };
export const veilHead = 'uniform vec3 veilHero;\n';
// vViewPosition 為鏡頭空間的反向位置。t 為沿鏡頭至主角的進度，1 為主角
export const veilBody = `
        if(vMapUv.x>.028){
          vec3 leafAt=-vViewPosition; float leafNear=1.-smoothstep(.8,1.9,length(leafAt));
          float span2=dot(veilHero,veilHero);
          if(span2>.01){ float t=dot(leafAt,veilHero)/span2, r=length(leafAt-veilHero*t); leafNear=max(leafNear,(1.-smoothstep(.75,1.45,r))*(1.-smoothstep(.9,1.12,t))*step(0.,t)); }
          if(fract(woodDot*7.13+.37)<leafNear*1.03) discard;
        }`;
// 每幀更新。飛行和第一人稱沒有要看清的主角，只淡出貼近鏡頭的葉片
export function follow(kit, camera) {
  const h = kit.hero, d = h ? Math.hypot(h.x - camera.position.x, h.y + 1.1 - camera.position.y, h.z - camera.position.z) : 99;
  if (d < .8 || d > 14) hero.value.set(0, 0, 0); else hero.value.set(h.x, h.y + 1.1, h.z).applyMatrix4(camera.matrixWorldInverse);
}
