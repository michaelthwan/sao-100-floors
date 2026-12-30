// 一天的光。太陽、月亮、天空、環境光和空氣的顏色都由時刻決定。
// dress() 為材質補上三樣東西：雲影、窄巷的天光遮蔽、夜燈的光圈。都來自俯視圖，不佔繪製次數。
import * as THREE from 'three';
import { paintedClouds } from './clouds.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const { sin, cos, PI, hypot, floor } = Math, SPAN = 1080;
// 時刻、日光、強度、天頂光、地面反光、強度、環境反射、天頂、地平線、空氣濃度、曝光
const KEYS = [
  [0, '#a9c4f6', 1, '#7690c4', '#2c3242', .46, .05, '#060d1f', '#22395a', .8, 1.55],
  [5.2, '#a9c4f6', .7, '#7690c4', '#2c3242', .45, .05, '#0c1a34', '#34496c', 1, 1.32],
  [5.8, '#ffb080', 0, '#8d9ac8', '#5c5560', .46, .08, '#274674', '#c79c8c', 1.4, 1.2],
  [6.8, '#ffbd88', 3, '#9cb8e2', '#9c8674', .52, .13, '#3470b0', '#f2cba8', 1.5, 1.12],
  [8.5, '#ffe2bb', 4.5, '#a9cbf5', '#a08d70', .54, .2, '#237ac8', '#c4dfe8', 1, 1.08],
  [12, '#fff4e2', 4.9, '#b4d4f6', '#a39678', .58, .24, '#1c70c6', '#aed6ea', .75, 1.04],
  [15, '#ffeac8', 5, '#a9cbf5', '#a48f6e', .52, .2, '#2078c8', '#bcdbe6', .85, 1.06],
  [16.6, '#ffd3a0', 4.8, '#96b8ec', '#a6866a', .48, .16, '#2873bf', '#cfdcdc', 1, 1.1],
  [17.7, '#ffb878', 4.2, '#8facdc', '#94786a', .46, .12, '#30629f', '#f0c08c', 1.15, 1.16],
  [18.3, '#ff9760', 2, '#8299cc', '#6e6064', .46, .09, '#2a4a80', '#dc9674', 1.2, 1.24],
  [18.8, '#ff8858', 0, '#7a92c4', '#4c4858', .46, .07, '#1b3560', '#8a6c84', 1.1, 1.32],
  [20, '#a9c4f6', 1, '#7690c4', '#2c3242', .47, .05, '#081128', '#283f60', .9, 1.55],
  [24, '#a9c4f6', 1, '#7690c4', '#2c3242', .46, .05, '#060d1f', '#22395a', .8, 1.55],
].map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v));

// 可重複的柔和雜訊，雲和雲影共用
function noiseMap(size = 256) {
  const data = new Uint8Array(size * size * 4);
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(size * size);
    for (let n = 4 << (c > 1 ? 1 : 0), w = .5; n <= 128; n *= 2, w *= .55) {
      const g = Float32Array.from({ length:n * n }, random);
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        const x = i / size * n, y = j / size * n, a = floor(x), b = floor(y), s = x - a, t = y - b, u = s * s * (3 - 2 * s), v = t * t * (3 - 2 * t);
        const at = (p, q) => g[q % n * n + p % n];
        sum[j * size + i] += w * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v);
      }
    }
    let low = 1e9, high = -1e9;
    for (const v of sum) { low = Math.min(low, v); high = Math.max(high, v); }
    for (let i = 0; i < sum.length; i++) data[i * 4 + c] = (sum[i] - low) / (high - low) * 255;
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// 某方向的空氣顏色。天空和遠景共用，山和城牆才會融入地平線
export const airGLSL = `
  uniform vec3 uSun, uSunTint, uZenith, uHorizon;
  vec3 airColour(vec3 d){
    float up=max(d.y,0.), near=max(dot(d,uSun),0.), low=1.-smoothstep(.0,.55,uSun.y);
    vec3 c=mix(uHorizon,uZenith,1.-exp(-up*mix(3.6,4.6,low)));
    // 太陽一側較暖，背光一側較冷
    float side=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz+1e-4));
    c=mix(c,c*mix(vec3(.80,.90,1.10),vec3(1.12,1.02,.90),side),.8*low*(1.-smoothstep(.1,.6,up)));
    return c+uSunTint*(pow(near,6.)*.07+pow(near,40.)*.12);
  }`;

export function createLight(renderer, scene, kit) {
  const { TX, TZ } = kit, noise = noiseMap();
  const uniforms = {
    uSun:{ value:new THREE.Vector3(0, 1, 0) }, uSunTint:{ value:new THREE.Color() }, uZenith:{ value:new THREE.Color() }, uHorizon:{ value:new THREE.Color() },
    uClock:{ value:0 }, uNoise:{ value:noise }, uNight:{ value:0 }, uMoon:{ value:0 }, uPaint:{ value:new URLSearchParams(location.search).get('sky') === 'old' ? 0 : 1 },
  };
  const film = { air:{ value:1 }, exposure:{ value:1 } };
  scene.background = null; scene.fog = null;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 20), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, depthTest:false, fog:false, uniforms,
    vertexShader:'varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`${airGLSL}
      uniform float uClock,uNight,uMoon,uPaint; uniform sampler2D uNoise; varying vec3 way;
      float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
      vec3 stars(vec3 d,float cells,float share){
        vec3 cell=floor(d*cells); if(hash(cell)<1.-share) return vec3(0.);
        vec3 o=vec3(hash(cell+3.1),hash(cell+7.7),hash(cell+13.3)), s=normalize(cell+.25+.5*o);
        float size=mix(.0009,.0019,pow(o.x,5.)), power=(.25+1.6*pow(o.y,6.))*(.8+.2*sin(uClock*(1.+3.*o.z)+o.x*40.));
        return mix(vec3(.65,.82,1.),vec3(1.,.84,.66),o.z)*power*(1.-smoothstep(size*.35,size,length(d-s)));
      }
      void main(){
        vec3 d=normalize(way); float up=max(d.y,0.);
        vec3 c=airColour(d); c=mix(c,mix(c,uZenith*vec3(.72,.92,1.16),.6*smoothstep(.10,.62,up)),uPaint*(1.-uNight)*smoothstep(.12,.4,uSun.y)); float near=max(dot(d,uSun),0.);
        c+=(stars(d,62.,.17)+stars(d,118.,.07)*.6)*uNight*smoothstep(.02,.25,up);
        // 太陽或月亮
        c+=mix(mix(uSunTint*vec3(1.5,.85,.4),vec3(9.,8.1,6.5),smoothstep(.12,.5,uSun.y))*smoothstep(.99955,.99985,near),vec3(.80,.90,1.)*1.6*smoothstep(.99940,.99955,near),uMoon)*step(0.,d.y);
        // 兩層雲：低層厚而有明暗，高層細長
        vec2 p=d.xz/(up+.13)*.10+vec2(uClock*.00045,0.), toSun=normalize(uSun.xz+1e-4)*.022;
        float body=texture2D(uNoise,p).r*.68+texture2D(uNoise,p*3.7+.3).g*.22+texture2D(uNoise,p*9.1).b*.10;
        float ahead=texture2D(uNoise,p+toSun).r*.68+texture2D(uNoise,(p+toSun)*3.7+.3).g*.22+texture2D(uNoise,p*9.1).b*.10;
        float cover=smoothstep(.50,.66,body)*smoothstep(.015,.16,up)*(1.-uPaint), lit=clamp(.5+(body-ahead)*5.,0.,1.);
        vec3 dark=mix(uZenith,uHorizon,.55)*.92+uSunTint*.03, bright=uSunTint*.30+uHorizon*.42;
        vec3 cloud=mix(dark,bright,lit*(.55+.45*smoothstep(.85,.5,body)))+uSunTint*pow(near,10.)*.35*(1.-cover*.6);
        c=mix(c,cloud,cover*mix(.9,.55,uNight));
        float wisp=smoothstep(.52,.9,texture2D(uNoise,p*vec2(.55,2.2)+.6).b)*smoothstep(.1,.4,up);
        c+=(uSunTint*.10+uHorizon*.06)*wisp*(1.-cover);
        // 浮城下方的雲海
        if(d.y<0.){
          vec2 q=d.xz/(.07-d.y)*.16+vec2(uClock*.0003,.4), sunward=normalize(uSun.xz+1e-4)*.02;
          float heap=texture2D(uNoise,q).r*.62+texture2D(uNoise,q*3.1+.2).g*.26+texture2D(uNoise,q*8.3).b*.12;
          float lift=heap-texture2D(uNoise,q+sunward).r*.62-texture2D(uNoise,(q+sunward)*3.1+.2).g*.26-texture2D(uNoise,q*8.3).b*.12;
          vec3 deep=mix(uZenith,uHorizon,.42)*.85, crest=uHorizon*.62+uSunTint*.24;
          vec3 bank=mix(deep,crest,clamp(smoothstep(.34,.68,heap)*.8+lift*4.,0.,1.));
          c=mix(c,bank,smoothstep(.0,.16,-d.y)*.9);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -100; dome.frustumCulled = false;
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight();
  const clouds = paintedClouds(uniforms, airGLSL);
  scene.add(dome, clouds, hemi, sun, sun.target);
  let skyDone; const sky = new Promise(done => { skyDone = done; });
  new RGBELoader().load(new URL('../floor-001/textures/pbr/aincrad_sky_1k.hdr?v=1', import.meta.url).href, map => {
    const maker = new THREE.PMREMGenerator(renderer);
    scene.environment = maker.fromEquirectangular(map).texture;
    map.dispose(); maker.dispose(); skyDone();
  }, undefined, error => { console.warn('環境圖未能載入', error); skyDone(); });

  // ---- 時刻。太陽由東面升起，經北面，向西落下，主要建築的北面整天都有側光。
  const aim = new THREE.Vector3(), next = new THREE.Vector3(), tint = new THREE.Color();
  let target = kit.hour.value, moved = true;
  function apply() {
    const h = kit.hour.value, i = Math.max(1, KEYS.findIndex(k => k[0] >= h)), a = KEYS[i - 1], b = KEYS[i], t = (h - a[0]) / (b[0] - a[0]);
    const n = j => a[j] + (b[j] - a[j]) * t, c = (j, into) => into.copy(a[j]).lerp(b[j], t);
    const day = h > 5.8 && h < 18.8, w = day ? (h - 5.6) / 13.4 * PI : 0;
    if (day) next.set(cos(w), .06 + sin(w) * 1.02, -.18 - .5 * sin(w)).normalize(); else next.set(-.55, .62, -.42).normalize();
    // 陰影方向累積超過 0.6 度才改，避免每幀重畫陰影
    if (next.dot(aim) < .99995) { aim.copy(next); moved = true; }
    c(1, sun.color); sun.intensity = n(2);
    c(3, hemi.color); c(4, hemi.groundColor); hemi.intensity = n(5) * 2.1;
    scene.environmentIntensity = n(6);
    uniforms.uSun.value.copy(next); uniforms.uSunTint.value.copy(sun.color).multiplyScalar(Math.min(1.6, sun.intensity * .36));
    c(7, uniforms.uZenith.value); c(8, uniforms.uHorizon.value);
    uniforms.uNight.value = 1 - Math.min(THREE.MathUtils.smoothstep(h, 4.6, 5.8), 1 - THREE.MathUtils.smoothstep(h, 18.6, 20));
    uniforms.uMoon.value = day ? 0 : 1;
    film.air.value = n(9); film.exposure.value = n(10);
    kit.lamp.value = 1 - Math.min(THREE.MathUtils.smoothstep(h, 6, 6.9), 1 - THREE.MathUtils.smoothstep(h, 17.4, 18.5));
    // 給不受光的著色器：天光相對正午的顏色
    kit.daylight.value.copy(hemi.color).multiplyScalar(hemi.intensity * .45).add(tint.copy(sun.color).multiplyScalar(sun.intensity * .16));
  }
  apply();

  // ---- 俯視圖：天光遮蔽和夜燈
  const world = { value:new THREE.Matrix4() }, open = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer:false, type:THREE.HalfFloatType, generateMipmaps:false });
  const lampCanvas = document.createElement('canvas'); lampCanvas.width = lampCanvas.height = 2048;
  const lampMap = new THREE.CanvasTexture(lampCanvas);
  lampMap.flipY = false; lampMap.generateMipmaps = false; lampMap.minFilter = THREE.LinearFilter;
  const extra = { day_Open:{ value:open.texture }, day_LampMap:{ value:lampMap }, day_Lamp:kit.lamp, day_EyeToWorld:world, day_Sun:uniforms.uSun, day_SunTint:uniforms.uSunTint, day_Clock:uniforms.uClock, day_Noise:uniforms.uNoise, day_OpenOn:{ value:0 }, day_Cloud:{ value:1 }, day_Night:uniforms.uNight, day_Moon:{ value:new THREE.Vector3(.8, 1.4, 1.5) } };
  // 由上方畫一次全鎮的深度，再向十六個方向找最高的遮擋
  function survey(areas) {
    const camera = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 200), shot = new THREE.WebGLRenderTarget(2048, 2048);
    shot.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
    camera.position.set(TX, 150, TZ); camera.up.set(0, 0, -1); camera.lookAt(TX, 0, TZ); camera.updateMatrixWorld();
    const skip = [dome, clouds], shadow = renderer.shadowMap.needsUpdate;
    for (const a in areas) if (a !== 'life') areas[a].update?.(0, 0, camera);
    scene.traverse(o => { if (o.isSprite || o.isPoints) skip.push(o); });
    const seen = skip.map(o => o.visible);
    skip.forEach(o => { o.visible = false; });
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(shot); renderer.render(scene, camera);
    const pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:{ depth:{ value:shot.depthTexture } },
      vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 at;uniform sampler2D depth;
        float high(vec2 p){return clamp(149.-texture2D(depth,p).r*199.,0.,120.);}
        void main(){
          vec2 sky=vec2(0.); 
          for(int i=0;i<16;i++){ float a=float(i)*.3927; vec2 way=vec2(cos(a),sin(a)), top=vec2(0.);
            for(int j=1;j<=8;j++){ float r=1.1*pow(1.62,float(j)); float h=high(at+way*r/${SPAN}.); top=max(top,vec2(h-1.,h-7.)/r); }
            sky+=1./(1.+top*top); }
          gl_FragColor=vec4(sky/16.,high(at)/64.,1.);
        }` }));
    pass.frustumCulled = false;
    renderer.setRenderTarget(open); renderer.render(new THREE.Scene().add(pass), new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(null);
    skip.forEach((o, i) => { o.visible = seen[i]; });
    renderer.shadowMap.needsUpdate = shadow;
    shot.depthTexture.dispose(); shot.dispose(); pass.geometry.dispose(); pass.material.dispose();
    extra.day_OpenOn.value = 1;
  }
  function paintLamps() {
    const g = lampCanvas.getContext('2d'), k = 2048 / SPAN;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048);
    g.globalCompositeOperation = 'lighter';
    for (const l of kit.lamps) {
      const x = (l.x + SPAN / 2) * k, y = (l.z + SPAN / 2) * k, r = l.radius * k, c = new THREE.Color(l.color).convertLinearToSRGB(), glow = g.createRadialGradient(x, y, 0, x, y, r);
      const rgb = new THREE.Color(l.color), v = q => `rgba(${[rgb.r, rgb.g, rgb.b].map(e => Math.round(e * 255)).join()},${Math.min(1, q * l.power * .5)})`;
      for (const [s, q] of [[0, 1], [.16, .74], [.4, .3], [.7, .07], [1, 0]]) glow.addColorStop(s, v(q));
      g.fillStyle = glow; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    lampMap.needsUpdate = true;
  }

  const done = new WeakSet();
  function dress(root) {
    root.traverse(o => {
      for (const m of [o.material].flat()) {
        if (!m || done.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) continue;
        done.add(m);
        const before = m.onBeforeCompile, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => before.toString();
        m.customProgramCacheKey = () => key.call(m) + '|lit';
        m.onBeforeCompile = (s, r) => {
          before.call(m, s, r);
          Object.assign(s.uniforms, extra);
          s.fragmentShader = `uniform sampler2D day_Open,day_LampMap,day_Noise; uniform mat4 day_EyeToWorld; uniform vec3 day_Sun,day_SunTint; uniform float day_Lamp,day_Clock,day_OpenOn,day_Cloud,day_Night; uniform vec3 day_Moon;\n` + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          {
            vec3 litAt=(day_EyeToWorld*vec4(-vViewPosition,1.)).xyz, litUp=inverseTransformDirection(normal,viewMatrix);
            // 雲影，沿陽光方向投到地面
            vec2 drift=(litAt.xz-litAt.y*day_Sun.xz/max(day_Sun.y,.12))/1500.+vec2(day_Clock*.0007,.21);
            float veil=1.-day_Cloud*.62*smoothstep(.50,.66,texture2D(day_Noise,drift,2.).r*.8+texture2D(day_Noise,drift*3.1,2.).g*.2);
            reflectedLight.directDiffuse*=veil; reflectedLight.directSpecular*=veil;
            vec2 plan=litAt.xz-vec2(${TX.toFixed(1)},${TZ.toFixed(1)}), spot=(plan+litUp.xz*1.3)/${SPAN}.+.5;
            float dim=smoothstep(${(kit.R + 6).toFixed(1)},${(kit.R + 60).toFixed(1)},length(plan)), hidden=0.;
            if(all(greaterThan(spot,vec2(.001)))&&all(lessThan(spot,vec2(.999)))){
              // 貼圖的上方為北
              vec4 sky=texture2D(day_Open,vec2(spot.x,1.-spot.y));
              float seen=mix(mix(sky.r,sky.g,smoothstep(1.,7.,litAt.y)),1.,smoothstep(7.,16.,litAt.y));
              seen=mix(1.,seen,day_OpenOn);
              float shut=1.-seen; hidden=shut;
              reflectedLight.indirectDiffuse*=1.-mix(.80,.42,day_Lamp)*shut; reflectedLight.indirectSpecular*=1.-.65*shut;
              // 對面白牆反射的暖光
              reflectedLight.indirectDiffuse+=diffuseColor.rgb*day_SunTint*veil*shut*(1.-shut)*.16*(1.-day_Lamp);
            }
            // 夜燈。霍倫卡村的燈畫在貼圖東北角，鎮外的位置不受該角影響
            vec2 away=litAt.xz-vec2(${kit.terrain.VILLAGE.x.toFixed(1)},${kit.terrain.VILLAGE.z.toFixed(1)});
            bool there=max(abs(away.x),abs(away.y))<74.;
            if(there||dot(plan,plan)<280900.){
              vec3 lamp=texture2D(day_LampMap,there?(away+litUp.xz*1.3+vec2(465.,-465.))/${SPAN}.+.5:spot).rgb;
              float over=litAt.y-(there?${kit.terrain.VILLAGE.y.toFixed(1)}:0.);
              reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamp*vec3(.95,1.18,.72)*day_Lamp*exp(-.24*max(over-2.5,0.))*(.78+.22*litUp.y)*1.5;
            }
            // 月夜：眼睛適應黑暗後看得見樹幹和草的暗部。深色物提得較多，已照亮的淺色路面少提。
            // day_Moon 為暗部、樹冠邊緣光、鎮內樹蔭的強度
            if(day_Night>0.){
              float pale=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)), facing=dot(litUp,day_Sun)*.5+.5, edge=1.-abs(dot(normal,normalize(vViewPosition)));
              float wild=mix(day_Moon.z*smoothstep(.12,.62,hidden)*(1.-smoothstep(.22,.42,pale)),1.,dim);
              vec3 fill=diffuseColor.rgb*vec3(.105,.165,.250)*(.20+1.25*facing*facing)*day_Moon.x/(.26+3.9*pale);
              vec3 rim=vec3(.40,.60,1.)*(.012+.10*pale)*edge*edge*edge*smoothstep(.35,.85,facing)*day_Moon.y;
              reflectedLight.indirectDiffuse+=(fill+rim)*wild*day_Night;
            }
          }`);
        };
        m.needsUpdate = true;
      }
    });
  }
  return {
    // 天空的反射貼圖載入後（或失敗後）完成。之前編譯的材質會因反射改變而要重新編譯
    sky, sun, aim, film, uniforms, dress, survey, paintLamps, extra,
    setHour(h, now = false) { target = (h % 24 + 24) % 24; if (now) { kit.hour.value = target; apply(); } },
    // 回傳陽光方向是否改變，改變時要重畫陰影
    update(dt, elapsed, camera, drift = 0) {
      dome.position.copy(camera.position); clouds.position.copy(camera.position); clouds.visible = uniforms.uPaint.value > 0;
      camera.updateMatrixWorld(); world.value.copy(camera.matrixWorld);
      uniforms.uClock.value = elapsed;
      if (drift) target = (target + drift * dt) % 24;
      if (kit.hour.value !== target) {
        const gap = (target - kit.hour.value + 24) % 24, stride = Math.max(gap * Math.min(1, dt * 2.2), Math.min(gap, .002));
        kit.hour.value = gap < .003 ? target : (kit.hour.value + stride) % 24;
        apply();
      }
      const was = moved; moved = false;
      return was;
    },
  };
}
