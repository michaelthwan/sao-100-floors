import * as THREE from 'three';
import { paintedClouds } from '../clouds.js';

export function createSky(uniforms, airGLSL) {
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
  return { dome, clouds:() => paintedClouds(uniforms, airGLSL) };
}
