// Painted cumulus for the sky, one draw call. Own shapes, grown and lit by bake/cauli.py. The layered painted look follows Grove, no Grove code.
// baked once into clouds.webp: red = light from the left, green = light from the right, blue = thickness, alpha = cover.
// The sun, the hour and the air colour come from light.js, so the clouds follow the whole day.
import * as THREE from 'three';
const RANGE = 4600, DEG = Math.PI / 180;
// bearing, elevation of the flat base, width (degrees), shape, haze
const far = [], mid = [], near = [];
let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 17; i++) far.push([i / 17 * 360 + r() * 12, .3 + r() * 1.6, 17 + r() * 13, [1, 3, 5][r() * 3 | 0], .66 + r() * .12]);
for (let i = 0; i < 9; i++) mid.push([i / 9 * 360 + 14 + r() * 20, 3.6 + r() * 2.6, 25 + r() * 12, [2, 3, 5, 0][r() * 4 | 0], .30 + r() * .14]);
for (const [b, e, w, s] of [[338, 6.5, 50, 0], [52, 8, 44, 4], [118, 7, 52, 2], [196, 6, 54, 4], [268, 8.5, 48, 0]]) near.push([b, e, w, s, .06]);
export function paintedClouds(uniforms, airGLSL) {
  const at = [], uv = [], cell = [], more = [], index = [];
  for (const [bearing, base, wide, shape, haze] of [...far, ...mid, ...near]) {
    const a = bearing * DEG, out = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const W = 2 * Math.tan(wide * DEG / 2), H = W * 682 / 1024, y = Math.tan(base * DEG) - H * 32 / 682, n = at.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = out.clone().addScaledVector(side, (u - .5) * W); p.y = y + v * H; p.multiplyScalar(RANGE);
      at.push(p.x, p.y, p.z); uv.push(u, v); cell.push(shape % 2, shape >> 1); more.push(haze, bearing * .37 % 1);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('cell', new THREE.Float32BufferAttribute(cell, 2)); g.setAttribute('more', new THREE.Float32BufferAttribute(more, 2));
  const map = new THREE.TextureLoader().load(new URL('./clouds.webp', import.meta.url).href); map.premultiplyAlpha = false; map.anisotropy = 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, depthTest:true, fog:false, side:THREE.DoubleSide,
    uniforms:{ ...uniforms, uMap:{ value:map } },
    vertexShader:`attribute vec2 cell,more; varying vec2 at,box,info; varying vec3 way; uniform float uClock;
      void main(){ at=uv; box=cell; info=more; float t=uClock*mix(.00050,.00016,more.x); mat2 m=mat2(cos(t),sin(t),-sin(t),cos(t));
        way=position; way.xz=m*way.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(way,1.); }`,
    fragmentShader:`${airGLSL} uniform sampler2D uMap,uNoise; uniform float uClock,uNight,uMoon; varying vec2 at,box,info; varying vec3 way;
      void main(){
        vec3 d=normalize(way);
        // the outline boils very slowly
        vec2 n=texture2D(uNoise,at*.6+info.y+vec2(uClock*.0011,-uClock*.0016)).rg-.5, p=clamp(at+n*.022*smoothstep(.05,.3,at.y),0.,1.);
        vec4 c=texture2D(uMap,vec2((box.x+p.x)/2.,1.-(box.y*682.+(1.-p.y)*682.)/2048.)); if(c.a<.004) discard;
        vec2 flat_=normalize(d.xz), sunward=normalize(uSun.xz+1e-4);
        float side=dot(sunward,vec2(-flat_.y,flat_.x)), front=dot(sunward,flat_), near=max(dot(d,uSun),0.);
        float lit=mix(c.r,c.g,smoothstep(-.45,.45,side));
        // clouds in front of the sun show their shaded side, clouds opposite it are fully lit
        lit=clamp(lit+(-.20*smoothstep(.2,1.,front)+.10*smoothstep(-.2,-1.,front)),0.,1.);
        float low=1.-smoothstep(.05,.5,uSun.y);
        vec3 dark=mix(uZenith,uHorizon,mix(.50,.62,low))*mix(.80,.74,low)+uSunTint*.06, bright=mix(uSunTint*.66+uHorizon*.46,mix(uSunTint,vec3(dot(uSunTint,vec3(.35,.4,.25))),.28)*.60+uHorizon*.30,low);
        vec3 k=mix(dark,bright,pow(smoothstep(.02,1.,lit),mix(1.5,1.35,low)));
        // thin edges glow when the sun stands behind them
        k+=uSunTint*(pow(near,14.)*.75+pow(near,90.)*1.2)*(1.-smoothstep(.25,.95,c.b))*(1.-uMoon*.75);
        k=mix(k,dark*1.1+bright*.12,uNight*.45);
        vec3 air=airColour(normalize(vec3(d.x,abs(d.y)*.5+.01,d.z)));
        float haze=clamp(info.x+.45*(1.-smoothstep(.0,.13,d.y)),0.,.93);
        gl_FragColor=vec4(mix(k,air*1.03,haze),c.a*mix(1.,.72,uNight)*smoothstep(-.01,.035,d.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  mesh.name = 'painted clouds'; mesh.frustumCulled = false; mesh.renderOrder = -99;
  return mesh;
}
