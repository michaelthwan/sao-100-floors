// 固定為晴朗上午的天空、陽光、環境反射和遠景霧氣。
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const HAZE = new THREE.Color('#c3e2ea');

export function hang(renderer, scene, toSun) {
  scene.background = HAZE;
  scene.fog = new THREE.Fog(HAZE, 500, 4600);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 20), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, depthTest:false, fog:false,
    uniforms:{ haze:{ value:HAZE }, sun:{ value:toSun.clone().normalize() } },
    vertexShader:'varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform vec3 haze, sun; varying vec3 way;
      float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*noise(p);p=p*2.03+7.1;w*=.5;}return a;}
      void main(){
        vec3 d=normalize(way);
        float up=max(d.y,0.), near=max(dot(d,sun),0.);
        vec3 c=mix(haze,vec3(.16,.42,.80),1.-exp(-up*3.4));
        vec2 at=d.xz/(up+.16)*1.5;
        float body=smoothstep(.50,.78,fbm(at)), lit=smoothstep(.35,.8,fbm(at+sun.xz*.12));
        c=mix(c,mix(vec3(.80,.87,.93),vec3(1.05,1.03,.99),1.-lit*.6),body*.8*smoothstep(.03,.22,up));
        c+=vec3(1.,.86,.62)*(pow(near,9.)*.16+pow(near,1400.)*6.);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  const sun = new THREE.DirectionalLight('#ffefd2', 3.4), sky = new THREE.HemisphereLight('#d3e8fb', '#9a8f72', 1.15);
  scene.add(dome, sky, sun, sun.target);
  // 沿用第 1 層的 CC0 天空圖作環境反射。載入前後亮度相若。
  scene.environmentIntensity = .45;
  new RGBELoader().load(new URL('../floor-001/textures/pbr/aincrad_sky_1k.hdr?v=1', import.meta.url).href, map => {
    const maker = new THREE.PMREMGenerator(renderer);
    scene.environment = maker.fromEquirectangular(map).texture;
    map.dispose();
    maker.dispose();
  }, undefined, error => console.warn('環境圖未能載入', error));
  return { sun, sky, dome, follow:camera => dome.position.copy(camera.position) };
}
