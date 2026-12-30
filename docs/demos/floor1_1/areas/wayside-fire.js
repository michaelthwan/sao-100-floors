// 營火的火焰和煙，以及燈火照在地上的光。各一次繪製，不用 THREE 燈。
import * as THREE from 'three';

const noise = `float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.)),f.x),f.y);}`;

export function buildFire(kit, camp, fires) {
  const clock = { value:0 }, { height, lamp, daylight } = kit;
  // ---- 火焰：三片繞著垂直軸轉向鏡頭的面，前後錯開
  const flameShape = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), flameGeo = new THREE.InstancedBufferGeometry();
  flameGeo.index = flameShape.index; flameGeo.setAttribute('position', flameShape.attributes.position); flameGeo.setAttribute('uv', flameShape.attributes.uv);
  flameGeo.setAttribute('leaf', new THREE.InstancedBufferAttribute(new Float32Array([0, .10, 0, .80, -.13, .02, .09, .56, .14, .02, -.06, .62]), 4)); flameGeo.instanceCount = 3;
  const flame = new THREE.Mesh(flameGeo, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, uniforms:{ clock, lamp },
    vertexShader:`attribute vec4 leaf; varying vec2 at; varying float own; void main(){ at=uv; own=leaf.x*17.+leaf.w*5.;
      vec4 base=modelMatrix*vec4(leaf.xyz,1.); vec3 side=normalize(cross(vec3(0.,1.,0.),cameraPosition-base.xyz));
      base.xyz+=side*position.x*leaf.w*.86+vec3(0.,position.y*leaf.w*1.35,0.); gl_Position=projectionMatrix*viewMatrix*base; }`,
    fragmentShader:`uniform float clock,lamp; varying vec2 at; varying float own; ${noise}
      void main(){ float y=at.y, x=at.x-.5; x+=(n2(vec2(own+x*2.,y*2.6-clock*2.3))-.5)*.42*y; float licks=n2(vec2(x*7.+own,y*3.2-clock*3.1));
        float wide=.36*pow(1.-y,.62)*smoothstep(-.04,.16,y); float body=1.-smoothstep(wide*.35,wide,abs(x)+.10*licks*y); body*=smoothstep(1.,.55,y+.35*licks);
        vec3 c=mix(vec3(1.5,.24,.02),vec3(2.6,1.25,.22),smoothstep(.25,.95,body*(1.15-y*.7))); gl_FragColor=vec4(c*body*mix(.75,1.35,lamp),1.); }`,
  }));
  flame.position.set(camp.x, camp.y, camp.z); flame.name = 'wayside-flame'; flame.renderOrder = 3;

  // ---- 煙：十二片，升起時散開
  const N = 12, smokeGeo = new THREE.InstancedBufferGeometry(); smokeGeo.index = flameShape.index; smokeGeo.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); smokeGeo.setAttribute('uv', flameShape.attributes.uv);
  smokeGeo.setAttribute('phase', new THREE.InstancedBufferAttribute(Float32Array.from({ length:N }, (_, i) => i / N), 1)); smokeGeo.instanceCount = N;
  const smoke = new THREE.Mesh(smokeGeo, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ clock, lamp, daylight },
    vertexShader:`uniform float clock; attribute float phase; varying vec2 at; varying float age,own; void main(){ age=fract(phase+clock*.055); own=phase*37.; at=uv-.5;
      vec4 c=viewMatrix*modelMatrix*vec4(1.9*age*age+.35*sin(age*7.+own),1.+age*11.,.5*sin(age*5.+own*2.)*age,1.); float a=own+age*1.6; vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
      c.xy+=p*(.8+3.4*age); gl_Position=projectionMatrix*c; }`,
    fragmentShader:`uniform float lamp; uniform vec3 daylight; varying vec2 at; varying float age,own; ${noise}
      void main(){ float r=length(at)*2., soft=smoothstep(1.,.1,r+.55*(n2(at*4.+own+age*2.)-.5)); vec3 c=vec3(.72,.76,.80)*daylight+vec3(.16,.06,.02)*lamp*(1.-smoothstep(0.,.3,age));
        gl_FragColor=vec4(c,soft*.13*smoothstep(0.,.16,age)*(1.-smoothstep(.35,1.,age))); }`,
  }));
  smoke.position.copy(flame.position); smoke.name = 'wayside-smoke'; smoke.renderOrder = 4;

  // ---- 地上的光：圓片貼著地形，中心最亮
  const pos = [], fall = [], index = [];
  for (const [x, , z, r] of fires) {
    const start = pos.length / 3, rings = r > 6 ? 7 : 4, around = 18, R = r * .95; pos.push(x, height(x, z) + .05, z); fall.push(1);
    for (let i = 1; i <= rings; i++) for (let j = 0; j < around; j++) { const e = i / rings, a = j / around * Math.PI * 2, px = x + R * e * Math.sin(a), pz = z + R * e * Math.cos(a); pos.push(px, height(px, pz) + .05, pz); fall.push(1 - e); }
    for (let j = 0; j < around; j++) { const k = (j + 1) % around; index.push(start, start + 1 + j, start + 1 + k); for (let i = 0; i < rings - 1; i++) { const a = start + 1 + i * around + j, b = start + 1 + i * around + k; index.push(a, a + around, b, b, a + around, b + around); } }
  }
  const poolGeo = new THREE.BufferGeometry(); poolGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); poolGeo.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 1)); poolGeo.setIndex(index);
  const pools = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, side:THREE.DoubleSide, uniforms:{ clock, lamp },
    vertexShader:'attribute float fall; varying float f; void main(){ f=fall; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform float clock,lamp; varying float f; void main(){ gl_FragColor=vec4(vec3(.30,.135,.035)*f*f*lamp*(.92+.05*sin(clock*9.1)+.04*sin(clock*14.7)),1.); }' }));
  pools.name = 'wayside-glow'; pools.renderOrder = 2;
  return {
    parts:[flame, smoke, pools],
    update(elapsed, camera, k) {
      clock.value = elapsed;
      const d = Math.hypot(camera.position.x - camp.x, camera.position.z - camp.z);
      flame.visible = d < 160 * Math.max(1, k); smoke.visible = d < 420 && k > .3; pools.visible = lamp.value > .01 && k > .3;
    },
  };
}
