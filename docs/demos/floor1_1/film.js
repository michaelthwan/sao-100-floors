// 畫面後製。場景先畫到高動態範圍的底片，再加接觸陰影、空氣透視、光暈、光束和調色。
import * as THREE from 'three';
import { airGLSL } from './light.js?v=5';

export function createFilm(renderer, light) {
  const type = THREE.HalfFloatType, target = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer:false, ...more });
  let film = null;
  const shade = target(2, 2), glow = target(2, 2), soft = target(2, 2), wide = target(2, 2), blur = target(2, 2), still = target(2, 2);
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  plane.frustumCulled = false; scene.add(plane);
  const shared = { picture:{ value:null }, depth:{ value:null }, texel:{ value:new THREE.Vector2() }, stretch:{ value:new THREE.Vector2() }, reach:{ value:new THREE.Vector2() } };
  const eye = `
    uniform sampler2D depth; uniform vec2 texel,stretch,reach;
    float zAt(vec2 p){float d=textureLod(depth,p,0.).r;return reach.x*reach.y/(reach.y+d*(reach.x-reach.y));}
    // 對準像素中心，半解像度取樣才不會落在兩格之間而出現條紋
    vec3 eyeAt(vec2 p){p=(floor(p/texel)+.5)*texel;return vec3((p-.5)*stretch,-1.)*zAt(p);}`;
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, toneMapped:false, uniforms:{ ...shared, ...uniforms },
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader:'varying vec2 at;\n' + fragmentShader });
  const contact = pass({}, `${eye}
    vec2 home;
    vec3 slope(vec3 p,vec2 d){vec3 a=eyeAt(home+d)-p,b=p-eyeAt(home-d);return abs(a.z)<abs(b.z)?a:b;}
    void main(){
      home=(floor(at/texel-.25)+.5)*texel; // 半解像度的中心落在格線上，固定取左下一格
      vec3 p=eyeAt(home); float far=-p.z;
      if(far>620.){gl_FragColor=vec4(1.,far,0.,1.);return;}
      vec3 n=normalize(cross(slope(p,vec2(texel.x,0.)),slope(p,vec2(0.,texel.y))));
      // 近處看牆腳和窗框，遠處看整條巷
      float r=clamp(far*.085,.45,7.), sum=0., turn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*6.2832;
      vec2 way=vec2(cos(turn),sin(turn));
      for(int i=0;i<12;i++){
        float s=(float(i)+1.)/12.; vec2 q=home+way*(.05+.95*s*s)*r/(far*stretch);
        vec3 d=eyeAt(q)-p; float l=max(length(d),1e-4);
        sum+=max(0.,dot(n,d)/l-.09)*(1.-smoothstep(.2*r,r,l));
        way=mat2(-.7374,.6755,-.6755,-.7374)*way;
      }
      gl_FragColor=vec4(1.-min(.80,sum*.24)*(1.-smoothstep(380.,620.,far)),far,0.,1.);
    }`);
  const bright = pass({ floorAt:{ value:1 } }, `${eye} uniform sampler2D picture; uniform float floorAt;
    void main(){
      vec3 c=vec3(0.);
      for(int i=0;i<4;i++){vec3 s=min(textureLod(picture,at+texel*(vec2(i%2,i/2)*2.-1.),0.).rgb,vec3(8.));float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(floorAt,floorAt*2.2,l);}
      // 第四格記錄天空，光束由此散出
      gl_FragColor=vec4(c*.25,step(reach.y*.98,zAt(at)));
    }`);
  const smear = pass({ from:{ value:null }, along:{ value:new THREE.Vector2() } }, `uniform sampler2D from; uniform vec2 along;
    void main(){ vec4 c=textureLod(from,at,0.)*.227;
      c+=(textureLod(from,at+along*1.385,0.)+textureLod(from,at-along*1.385,0.))*.316; c+=(textureLod(from,at+along*3.231,0.)+textureLod(from,at-along*3.231,0.))*.0703; gl_FragColor=c; }`);
  const U = light.uniforms;
  const grade = pass({ shade:{ value:shade.texture }, glow:{ value:soft.texture }, wide:{ value:blur.texture }, eyeToWorld:{ value:new THREE.Matrix4() }, air:light.film.air, exposure:light.film.exposure,
    uSun:U.uSun, uSunTint:U.uSunTint, uZenith:U.uZenith, uHorizon:U.uHorizon, uNight:U.uNight, sunAt:{ value:new THREE.Vector3() }, indoor:{ value:0 }, contactOn:{ value:1 }, nearHaze:{ value:0 }, half_:{ value:new THREE.Vector2() } }, `${eye} ${airGLSL}
    uniform sampler2D picture,shade,glow,wide; uniform mat4 eyeToWorld; uniform float air,exposure,uNight,indoor,contactOn,nearHaze; uniform vec3 sunAt; uniform vec2 half_;
    vec3 aces(vec3 x){ // Hill 的擬合，保留暖色層次
      const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.);
    }
    void main(){
      vec3 c=textureLod(picture,at,0.).rgb; vec3 p=eyeAt(at); float far=-p.z; bool sky=far>reach.y*.98;
      if(!sky){
        float sum=0.,all=0.;
        if(contactOn>0.) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 s=textureLod(shade,at+vec2(i,j)*half_*1.35,0.).rg; float w=1./(.02+abs(s.g-far)/far); sum+=s.r*w; all+=w; }
        float ao=contactOn>0.?sum/all:1.;
        // 暗部偏藍，亮處只減少少許
        float lum=dot(c,vec3(.2126,.7152,.0722));
        ao=mix(ao,1.,.35*smoothstep(.5,1.6,lum));
        c*=mix(vec3(.80,.90,1.12)*ao,vec3(1.),ao);
        // 空氣：低處較濃，愈遠愈接近地平線的顏色
        vec3 path=mat3(eyeToWorld)*p; float l=length(path), h=eyeToWorld[3].y, k=path.y/90.;
        float density=exp(-max(h,0.)/90.)*(abs(k)<.001?1.:(1.-exp(-k))/k);
        float thick=air*.00048*max(0.,l-60.)*clamp(density,0.,1.3)+air*.00006*l+air*.0011*max(0.,l-1500.);
        thick+=nearHaze*(1.-.45*uNight)*(.0044*max(0.,l-9.)*exp(-max(l-120.,0.)/160.)*clamp(density,0.,1.2)); // street sample: buildings fade in layers from 9 m on
        vec3 way=path/l; way.y=abs(way.y)*.35;
        vec3 veil=mix(airColour(normalize(way)),uZenith*1.5+uHorizon*.25,.38*(1.-uNight)*exp(-thick*1.2));
        c=mix(c,veil,(1.-exp(-thick))*(1.-indoor));
      }
      vec4 g=textureLod(glow,at,0.), w=textureLod(wide,at,0.);
      c+=g.rgb*mix(.10,.34,uNight)+w.rgb*mix(.08,.30,uNight);
      // 光束：由太陽在畫面的位置向外抹開天空的亮部
      if(sunAt.z>0.){
        float beam=0.; vec2 q=at,step_=(sunAt.xy-at)/18.; float jit=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));
        q+=step_*jit; for(int i=0;i<18;i++){ beam+=textureLod(glow,q,0.).a*(1.-float(i)/22.); q+=step_; }
        float fall=1.-smoothstep(.0,1.15,length((at-sunAt.xy)*vec2(stretch.x/stretch.y,1.)));
        c+=uSunTint*beam/18.*fall*fall*.30*sunAt.z*(1.-indoor);
      }
      c*=mix(vec3(1.),vec3(.88,1.02,1.34),indoor); // 眼睛在室內會適應暖燈
      c=aces(c*exposure*1.45);
      // 分色：亮部奶油色，暗部青藍。中間調略增飽和
      float v=dot(c,vec3(.2126,.7152,.0722));
      c+=mix(vec3(-.012,.002,.022),vec3(.020,.006,-.020),smoothstep(.06,.75,v))*4.*v*(1.-v)*.55;
      // 夜間眼睛難辨綠和藍，只有燈光保留暖色
      c=mix(vec3(v)*mix(vec3(1.),vec3(.88,.98,1.22),uNight),c,mix(1.10,mix(.52,1.05,smoothstep(.0,.16,c.r-c.b)),uNight*(1.-indoor)));
      c=max(c,0.); c=mix(c,c*c*(3.-2.*c),.16);
      vec2 r=at-.5; c*=1.03-.42*dot(r,r);
      gl_FragColor=vec4(c,max(1.,textureLod(picture,at,0.).a)); // 玩家的身體寫 2，見下
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))-.5)/255.;
    }`);
  // 動態模糊：由深度算出每點在上一幀的位置，沿移動方向取樣。只計鏡頭移動，在調色之後進行。
  // 玩家的身體跟着鏡頭走，不當作景物：身體本身不模糊，背景取樣時也跳過身體
  const streak = pass({ from:{ value:still.texture }, back:{ value:new THREE.Matrix4() }, shutter:{ value:0 }, open_:{ value:0 } }, `${eye}
    uniform sampler2D from; uniform mat4 back; uniform float shutter,open_;
    void main(){
      vec4 was=back*vec4(eyeAt(at),1.); vec2 way=vec2(0.);
      if(was.w>.05) way=(at-(was.xy/was.w*.5+.5))*shutter;
      float l=length(way*vec2(stretch.x/stretch.y,1.)); way*=min(1.,(.03+.05*open_)/max(l,1e-5));
      vec4 mid=textureLod(from,at,0.); vec3 c=mid.rgb; float self=clamp(mid.a-1.,0.,1.);
      if(length(way/texel)>.7&&self<.99){
        float jit=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))-.5; vec4 sum=vec4(0.);
        for(int i=0;i<24;i++){vec4 s=textureLod(from,at+way*((float(i)+jit)/23.-.5),0.);sum+=vec4(s.rgb,1.)*clamp(2.-s.a,0.,1.);}
        c=mix(sum.a>.5?sum.rgb/sum.a:c,c,self);
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))-.5)/255.;
    }`);
  const before = { view:new THREE.Matrix4(), lens:new THREE.Matrix4(), at:new THREE.Vector3(), ready:false };
  let shutter = 0;
  const size = new THREE.Vector2(), spot = new THREE.Vector3();
  let samples = 4;
  function run(material, into) { plane.material = material; renderer.setRenderTarget(into); renderer.render(scene, lens); }
  function fit(w, h) {
    if (film && film.width === w && film.height === h && film.samples === samples) return;
    film?.depthTexture.dispose(); film?.dispose();
    film = new THREE.WebGLRenderTarget(w, h, { type, samples });
    film.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    shared.picture.value = film.texture; shared.depth.value = film.depthTexture; shared.texel.value.set(1 / w, 1 / h);
    const a = Math.ceil(w / 2), b = Math.ceil(h / 2), c = Math.ceil(w / 4), d = Math.ceil(h / 4), e = Math.ceil(w / 16), f = Math.ceil(h / 16);
    shade.setSize(a, b); glow.setSize(c, d); soft.setSize(c, d); wide.setSize(e, f); blur.setSize(e, f);
    grade.uniforms.half_.value.set(1 / a, 1 / b);
    still.setSize(shutter ? w : 2, shutter ? h : 2);
  }
  return {
    grade,
    // 著色器依輸出的底片編譯，所以先切換到底片
    compile(group, world, camera) {
      renderer.getDrawingBufferSize(size); fit(size.x, size.y);
      renderer.setRenderTarget(film);
      const wait = renderer.compileAsync(group, camera, world);
      renderer.setRenderTarget(null);
      // compileAsync 等到平行編譯完成，這時先讀取 uniform 和屬性，避免第一次轉向時才取。
      return wait.then(materials => {
        group.traverse(o => {
          if (!o.material) return;
          for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
            const program = renderer.properties.get(material).currentProgram;
            program?.getUniforms(); program?.getAttributes();
          }
        });
        return materials;
      });
    },
    // 後製各步的著色器同時送出編譯
    prepare() {
      const send = (into, ...list) => { renderer.setRenderTarget(into); for (const m of list) { plane.material = m; renderer.compile(scene, lens); } };
      send(shade, contact, bright, smear, grade); send(null, grade, streak);
      renderer.setRenderTarget(null);
    },
    quality(name) { samples = name === '流暢' ? 2 : 4; grade.uniforms.contactOn.value = name === '流暢' ? 0 : 1; },
    // 快門時間佔一幀（以每秒 60 幀計）的倍數，0 為關閉，可大於 1
    motion(amount) { shutter = amount; if (film) still.setSize(amount ? film.width : 2, amount ? film.height : 2); },
    // dt 為距上一幀的秒數，省略時不加動態模糊
    render(world, camera, dt = 0) {
      renderer.getDrawingBufferSize(size); fit(size.x, size.y);
      const m = camera.projectionMatrix.elements;
      shared.stretch.value.set(2 / m[0], 2 / m[5]); shared.reach.value.set(camera.near, camera.far);
      renderer.setRenderTarget(film); renderer.render(world, camera);
      const cost = [renderer.info.render.calls, renderer.info.render.triangles];
      grade.uniforms.eyeToWorld.value.copy(camera.matrixWorld);
      spot.copy(U.uSun.value).multiplyScalar(1000).add(camera.position).project(camera);
      const ahead = spot.z < 1 ? 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(spot.x), Math.abs(spot.y)), .9, 1.7) : 0;
      grade.uniforms.sunAt.value.set(spot.x * .5 + .5, spot.y * .5 + .5, ahead * (1 - U.uNight.value));
      bright.uniforms.floorAt.value = THREE.MathUtils.lerp(1.7, .55, U.uNight.value);
      if (grade.uniforms.contactOn.value) run(contact, shade);
      run(bright, glow);
      const s = smear.uniforms, go = (from, into, x, y) => { s.from.value = from.texture; s.along.value.set(x, y); run(smear, into); };
      go(glow, blur, 0, 0); // 先縮小，再左右、上下各抹兩次
      go(blur, wide, 1.4 / wide.width, 0); go(wide, blur, 0, 1.4 / wide.height); go(blur, wide, 2.6 / wide.width, 0); go(wide, blur, 0, 2.6 / wide.height);
      go(glow, soft, 1 / glow.width, 1 / glow.height);
      // 瞬移、改變視角或停頓之後的一幀不模糊
      const moving = shutter > 0 && dt > 0 && dt < .1 && before.ready && before.lens.equals(camera.projectionMatrix) && before.at.distanceTo(camera.position) < 1000 * dt;
      if (moving) {
        streak.uniforms.back.value.multiplyMatrices(before.lens, before.view).multiply(camera.matrixWorld);
        streak.uniforms.shutter.value = shutter / 60 / dt; streak.uniforms.open_.value = shutter;
        run(grade, still); run(streak, null);
      } else run(grade, null);
      before.view.copy(camera.matrixWorldInverse); before.lens.copy(camera.projectionMatrix); before.at.copy(camera.position); before.ready = true;
      return cost;
    },
  };
}
