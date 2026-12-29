// 玩家在地上的影子。全鎮的陰影圖平時不重畫，所以另由太陽方向畫一張 192 像素的剪影，再貼在腳下的小地毯上。
// 地毯按腳邊的地面高低起伏，樓梯上也貼得住。站在屋影或室內時淡去，只留腳下的接觸陰影。
import * as THREE from 'three';

const { sin, cos, min, max, abs, exp, hypot } = Math, COLS = 9, ROWS = 17, WIDE = 1.5;

export function createShade(kit, ...parts) {
  const target = new THREE.WebGLRenderTarget(192, 192, { depthBuffer:false }), lens = new THREE.OrthographicCamera(-1.15, 1.15, 1.15, -1.15, .1, 20), stage = new THREE.Scene(), flat = new THREE.MeshBasicMaterial({ color:'#ffffff', side:THREE.DoubleSide });
  const ghosts = parts.map(p => { const g = new THREE.SkinnedMesh(p.userData.flat ?? p.geometry, flat); g.skeleton = p.skeleton; g.bindMatrix.copy(p.bindMatrix); g.matrixAutoUpdate = g.matrixWorldAutoUpdate = g.frustumCulled = false; stage.add(g); return g; });
  const geometry = new THREE.PlaneGeometry(1, 1, COLS - 1, ROWS - 1), spots = geometry.attributes.position; spots.setUsage(THREE.DynamicDrawUsage);
  const uniforms = { uShape:{ value:target.texture }, uTo:{ value:new THREE.Matrix4() }, uSunny:{ value:0 }, uFoot:{ value:new THREE.Vector4() }, uAll:{ value:1 }, uFeet:{ value:[new THREE.Vector3(), new THREE.Vector3()] } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4,
    vertexShader:'uniform mat4 uTo; varying vec3 vAt; varying vec4 vSun; void main(){ vAt=position; vSun=uTo*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform sampler2D uShape; uniform vec4 uFoot; uniform vec3 uFeet[2]; uniform float uSunny,uAll; varying vec3 vAt; varying vec4 vSun;
      void main(){
        vec2 p=vSun.xy*.5+.5; float far=length(vAt.xz-uFoot.xz), sum=0., wide=mix(.0045,.02,clamp(far*.35,0.,1.));
        for(int i=0;i<12;i++){ float a=float(i)*2.4,r=sqrt((float(i)+.5)/12.); sum+=texture2D(uShape,p+vec2(cos(a),sin(a))*r*wide).r; }
        float edge=step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);
        float sunny=sum/12.*edge*uSunny*(1.-smoothstep(2.2,3.6,far));
        float touch=0.; for(int i=0;i<2;i++){ vec3 d=vAt-uFeet[i]; touch=max(touch,(1.-smoothstep(.04,.24,length(d.xz)))*(1.-smoothstep(.02,.3,abs(d.y)))); }
        float body=(1.-smoothstep(.1,.62,far))*.24;
        gl_FragColor=vec4(.025,.035,.07,max(sunny,max(touch*.5,body))*uAll);
      }` }));
  mesh.name = '玩家影子'; mesh.frustumCulled = false; mesh.renderOrder = 1;
  let lit = 1, wait = 0; const mid = new THREE.Vector3(), clear = new THREE.Color();
  return {
    mesh,
    update(renderer, hero, shown) {
      mesh.visible = shown > .02; if (!mesh.visible) return;
      const aim = kit.aim, { x, y, z } = hero, flatWay = hypot(aim.x, aim.z) || 1, dx = -aim.x / flatWay, dz = -aim.z / flatWay;
      // 由胸口望向太陽，被牆擋住便沒有日影
      if (--wait < 0) { wait = 5; const far = 34; uniforms.want = kit.inside || aim.y < .06 ? 0 : kit.walk.sight(x, y + 1.2, z, aim.x * far, aim.y * far, aim.z * far, .1, 1) > .999 ? 1 : 0; }
      lit += (uniforms.want - lit) * .12;
      const power = kit.sun?.intensity ?? 1; uniforms.uSunny.value = lit * (power > 1.5 ? min(.6, .2 + power * .09) : .3 * power); uniforms.uAll.value = shown;
      const long = lit > .02 ? min(3.4, 1.8 * flatWay / max(.12, aim.y) + .5) : .7;
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
        const u = (i / (COLS - 1) - .5) * WIDE, w = -.72 + (long + .72) * j / (ROWS - 1), px = x + dz * u + dx * w, pz = z - dx * u + dz * w, g = kit.walk.ground(px - kit.TX, pz - kit.TZ, y, .5);
        spots.setXYZ(j * COLS + i, px, (abs(g - y) < .9 ? g : y - .4) + .012, pz);
      }
      spots.needsUpdate = true;
      uniforms.uFoot.value.set(x, y, z, 0); hero.feet.forEach((f, i) => uniforms.uFeet.value[i].set(f.x, f.y, f.z));
      if (uniforms.uSunny.value < .01) return;
      mid.set(x, y + .9, z); lens.position.copy(aim).multiplyScalar(8).add(mid); lens.up.set(0, 1, 0); if (aim.y > .99) lens.up.set(0, 0, 1); lens.lookAt(mid); lens.updateMatrixWorld();
      uniforms.uTo.value.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse);
      ghosts.forEach((g, i) => { g.matrixWorld.copy(parts[i].matrixWorld); g.visible = parts[i].visible; });
      const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.getClearColor(clear);
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(stage, lens); renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha);
    },
  };
}
