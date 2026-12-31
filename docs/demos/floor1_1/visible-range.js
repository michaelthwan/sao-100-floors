// 一種材質仍只畫一次。保留第一個到最後一個可見區塊之間的完整範圍。
// 每個區塊在合併前用 userData.block 標記。陰影和俯視圖各用自己的鏡頭。
import * as THREE from 'three';

export function visibleRange(mesh, parts) {
  const spans = [];
  let end = 0;
  for (const part of parts) {
    const id = part.userData.block;
    if (!spans.length || spans.at(-1).id !== id) spans.push({ id, start:end, box:new THREE.Box3() });
    const span = spans.at(-1);
    if (!part.boundingBox) part.computeBoundingBox();
    span.box.union(part.boundingBox);
    end += (part.index ?? part.attributes.position).count;
    span.end = end;
  }
  if (spans.length < 2) return;
  for (const span of spans) span.box.expandByScalar(.03);   // 布幔隨風移動
  const view = new THREE.Frustum(), matrix = new THREE.Matrix4(), g = mesh.geometry;
  function trim(camera) {
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld));
    let a = 0, b = spans.length - 1;
    while (a <= b && !view.intersectsBox(spans[a].box)) a++;
    while (b > a && !view.intersectsBox(spans[b].box)) b--;
    if (a > b) g.setDrawRange(0, 0);
    else g.setDrawRange(spans[a].start, spans[b].end - spans[a].start);
  }
  mesh.onBeforeRender = (_, scene, camera) => trim(camera);
  mesh.onBeforeShadow = (_, object, camera, shadowCamera) => trim(shadowCamera);
  mesh.onAfterRender = mesh.onAfterShadow = () => g.setDrawRange(0, Infinity);
}
