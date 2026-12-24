// 樹換精細度時的交替淡化。新舊兩個形狀短暫並存，用同一組顆粒互補地露出，看不到跳換。
// 進度寫在批次顏色的藍色分量：原值 + 4 × 步數。步數 1–8 為淡入，9–16 為淡出，0 為平常。
const STEPS = 8, TIME = 480;

export function fadeSkin(shader) {
  shader.vertexShader = 'varying float vSwap;\n' + shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
    vSwap = 0.;
    #ifdef USE_BATCHING_COLOR
      vSwap = floor(batchingColor.b * .25);
      if (vSwap > .5) vColor.b *= (batchingColor.b - 4. * vSwap) / batchingColor.b;
    #endif`);
  shader.fragmentShader = 'varying float vSwap;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    if (vSwap > .5) {
      float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))), swapAt = floor(vSwap + .5);
      if (swapAt < 8.5 ? grain >= swapAt / 9. : grain < (swapAt - 8.) / 9.) discard;
    }`);
}

// spare 為備用的實體編號，平時隱藏。用完時直接換，不淡化。
export function fader(mesh, spare) {
  const active = [], free = [...spare];
  for (const id of free) mesh.setVisibleAt(id, false);
  const paint = (id, tint, step) => { const b = tint.b; tint.b = b + 4 * step; mesh.setColorAt(id, tint); tint.b = b; };
  const end = f => { mesh.setColorAt(f.id, f.tint); mesh.setVisibleAt(f.ghost, false); free.push(f.ghost); };
  // 陰影只畫現在的形狀，換級時才不會多投一份
  const before = mesh.onBeforeShadow, after = mesh.onAfterShadow;
  mesh.onBeforeShadow = function (...a) { for (const f of active) mesh.setVisibleAt(f.ghost, false); before.apply(this, a); };
  mesh.onAfterShadow = function (...a) { for (const f of active) mesh.setVisibleAt(f.ghost, true); after.apply(this, a); };
  return {
    add(ids) { for (const id of ids) { mesh.setVisibleAt(id, false); free.push(id); } },
    swap(id, from, to, matrix, tint, hard) {
      const old = active.findIndex(f => f.id === id);
      if (old >= 0) end(active.splice(old, 1)[0]);
      mesh.setGeometryIdAt(id, to);
      if (hard || !free.length) return;
      const ghost = free.pop();
      mesh.setGeometryIdAt(ghost, from); mesh.setMatrixAt(ghost, matrix); mesh.setVisibleAt(ghost, true);
      paint(id, tint, 1); paint(ghost, tint, STEPS + 1);
      active.push({ id, ghost, tint, since:performance.now(), step:1 });
    },
    stop() { while (active.length) end(active.pop()); },
    tick() {
      const now = performance.now();
      for (let i = active.length - 1; i >= 0; i--) {
        const f = active[i], step = 1 + Math.floor((now - f.since) / TIME * STEPS);
        if (step > STEPS) { active.splice(i, 1); end(f); }
        else if (step !== f.step) { f.step = step; paint(f.id, f.tint, step); paint(f.ghost, f.tint, STEPS + step); }
      }
    },
  };
}

// 月夜的樹：原來的葉色和樹皮色偏淺，月光下會發白，像結霜和水泥。入夜後壓成深藍綠和深褐，樹冠邊緣留一線月光。
// lamp 為夜燈的強度，白天 0、入夜 1。
export function moonlit(shader, lamp) {
  shader.uniforms.treeNight = lamp;
  shader.fragmentShader = 'uniform float treeNight;\n' + shader.fragmentShader.replace('#include <lights_lambert_fragment>', `
    if (treeNight > 0.) {
      bool isLeaf = vMapUv.x > .0285, isWood = vMapUv.x < .02;   // 兩者之間是花瓣和草，不變
      diffuseColor.rgb *= mix(vec3(1.), isLeaf ? vec3(.21, .39, .42) : isWood ? vec3(.42, .32, .25) : vec3(1.), treeNight);
      if (isLeaf) {
        // 淺色的葉尖在月光下最易發白，亮部另外壓低
        float leafTone = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
        diffuseColor.rgb *= mix(1., 1. / (1. + 9. * leafTone), treeNight);
        float edge = 1. - abs(dot(normal, normalize(vViewPosition))), up = dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)) * .5 + .5;
        totalEmissiveRadiance += treeNight * vec3(.010, .026, .034) * edge * edge * edge * edge * edge * edge * smoothstep(.45, .95, up);
      }
    }
    #include <lights_lambert_fragment>`);
}
