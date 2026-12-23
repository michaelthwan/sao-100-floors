// 廣場專用材質。石材沿用共用的琢石圖案，另加頂點顏色和重複件的位置修正。
import * as THREE from 'three';

export function stoneMaterial(kit) {
  const mat = kit.ashlar('#ece3cd', 1.2, .55), before = mat.onBeforeCompile;
  mat.vertexColors = true;
  mat.customProgramCacheKey = () => 'plaza-stone';
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(mat, shader, renderer);
    // 圖案座標在建模時已寫入頂點。重複件按位置錯開，石縫才不會格格相同。
    shader.vertexShader = 'attribute vec3 fab; varying vec3 fabUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      fabUV=fab;
      #ifdef USE_INSTANCING
        fabUV.x+=(1.-fab.z)*instanceMatrix[3].x*1.37;
      #endif`);
    shader.fragmentShader = 'varying vec3 fabUV;\n' + shader.fragmentShader
      .replace('vec2 fab=vec2(dot(fabAt,ft),dot(fabAt,cross(fn,ft)));', 'vec2 fab=fabUV.xy;')
      .replace('stoneUV.x += ', 'stoneUV.x += (1.-step(.5,fabUV.z))*')
      // 起點之鎮的石材較潔淨，減低石紋的明暗差
      .replace('vec3(1.55)', 'vec3(.72)').replace('.017 *', '.007 *');
  };
  return mat;
}

// 放射鋪地。石縫沿同心圓和半徑排列，色帶與石縫對齊。
export function floorMaterial() {
  const stone = new THREE.TextureLoader().load(new URL('../../floor-001/textures/hewn-limestone.jpg', import.meta.url).href);
  stone.wrapS = stone.wrapT = THREE.MirroredRepeatWrapping;
  stone.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ color:'#dfd2b8', roughness:.86 });
  mat.customProgramCacheKey = () => 'plaza-floor';
  mat.onBeforeCompile = shader => {
    shader.uniforms.hewn = { value:stone };
    shader.vertexShader = 'varying vec3 at;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nat=position;');
    shader.fragmentShader = `varying vec3 at;
      uniform sampler2D hewn;
      const float RING=.9, TURN=6.2831853;
      float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
      float band(float v,float a,float b,float px){return smoothstep(a-px,a+px,v)*(1.-smoothstep(b-px,b+px,v));}
      ` + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float relief=0.;
        {
          vec2 p=at.xz; float r=max(length(p),.01), px=max(length(dFdx(p)),length(dFdy(p)));
          // 近看清楚，遠看收為平均色，避免閃爍
          float sharp=1.-smoothstep(.12,.75,px), th=atan(p.x,-p.y);
          float row=floor(r/RING), n=16.*max(1.,floor((row+.5)*RING*TURN/1.35/16.+.5));
          float u=th/TURN*n+.5*mod(row,2.), col=mod(floor(u),n), fu=fract(u), fr=fract(r/RING);
          float du=min(fu,1.-fu)*TURN*r/n, dr=min(fr,1.-fr)*RING, edge=min(du,dr);
          // 十六條放射線，正方向較闊
          float ray=mod(th/TURN*16.+.5,1.)-.5, side=ray*TURN/16.*r, line=abs(side);
          float main=step(.5,mod(floor(th/TURN*16.+.5)+16.,2.)), half_=mix(.62,.34,main);
          float spoke=band(r,14.4,77.4,px)*(1.-smoothstep(half_-px*.6,half_+px*.6,line));
          float border=band(line,half_,half_+.05,px*.5)*band(r,14.4,77.4,px);
          float rose=(28.8-r)/14.4*mix(2.7,1.5,main), star=band(r,14.4,28.8,px)*(1.-smoothstep(rose-px*.6,rose+px*.6,line));
          float rings=band(r,13.5,14.4,px)+band(r,28.8,30.6,px)+band(r,49.5,51.3,px)+band(r,69.3,71.1,px)+band(r,77.4,79.4,px);
          float trim=band(line,rose,rose+.05,px*.5)*band(r,14.4,28.7,px);
          border*=1.-star;
          trim+=band(r,28.72,28.86,px*.5)+band(r,30.54,30.68,px*.5)+band(r,49.42,49.56,px*.5)+band(r,51.24,51.38,px*.5)+band(r,69.22,69.36,px*.5)+band(r,71.04,71.18,px*.5);
          vec2 id=vec2(col,row);
          if(spoke>.5||star>.5){id=vec2(floor(th/TURN*16.+.5)*3.+step(0.,side),floor(r/1.8));float f=fract(r/1.8);edge=min(min(abs(line-(star>.5&&spoke<.5?rose:half_)),star>.5?line:9.),min(f,1.-f)*1.8);}
          if(r>14.4&&r<28.8)edge=min(edge,abs(line-rose));
          if(r>14.4&&r<77.4)edge=min(edge,abs(line-half_)+step(.5,star));
          float tint=hash(id), seam=smoothstep(.006,.02+px*.8,edge);
          vec3 c=vec3(1.);
          // 圈與圈之間的底色稍有分別，俯瞰時看得出層次
          c*=mix(1.,.965,band(r,30.6,49.5,px)+band(r,71.1,77.4,px));
          c=mix(c,vec3(.74,.63,.47),clamp(rings,0.,1.)*.85);
          c=mix(c,side>0.?vec3(.55,.60,.62):vec3(.86,.72,.51),star);
          c=mix(c,vec3(.70,.60,.46),spoke*(1.-star)*.9);
          c=mix(c,vec3(.52,.50,.47),clamp(trim+border*.7,0.,1.)*.8);
          vec2 q=p/2.6+vec2(hash(id+3.1),hash(id+8.7))*7.;
          vec3 grain=textureGrad(hewn,q,dFdx(p)/2.6,dFdy(p)/2.6).rgb/vec3(.63,.58,.52);
          float level=dot(grain,vec3(.3,.6,.1));
          c*=mix(vec3(1.),pow(max(mix(vec3(level),grain,.5),vec3(.3)),vec3(.6)),.32);
          c*=mix(1.,.87+.22*tint,.3+.7*sharp);
          c*=mix(vec3(1.),mix(vec3(.96,.99,1.03),vec3(1.04,1.,.94),hash(id+5.)),.7);
          c*=.90+.09*noise(p*.16)+.05*noise(p*.9)+(.05*noise(p*7.)+.05*noise(p*23.))*sharp;
          c*=mix(1.,mix(.55,1.,seam),.15+.85*sharp);
          diffuseColor.rgb*=c;
          relief=(smoothstep(0.,.045,edge)*.014+.002*smoothstep(.4,1.3,level)+.0025*noise(p*9.))*sharp;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 pos=-vViewPosition, sx=dFdx(pos), sy=dFdy(pos), r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1);
          normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2)+1e-9*normal);
        }`);
  };
  return mat;
}

// 轉移門。kind 0 為地面光紋，1 為側邊光帶，2 為淡光柱。只作緩慢明暗，不閃爍。
export function sealMaterial() {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    uniforms:{ time:{ value:0 } },
    vertexShader:`attribute float kind; varying float k; varying vec3 at, eye;
      void main(){k=kind;at=position;eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float k; varying vec3 at, eye; uniform float time;
      const float TURN=6.2831853;
      float line(float d,float w,float px){return 1.-smoothstep(w-px,w+px,abs(d));}
      float hash(float n){return fract(sin(n*91.7)*4371.3);}
      // 正多邊形邊線的距離
      float poly(vec2 p,float n,float turn,float r){float a=atan(p.x,p.y)+turn,s=TURN/n;return cos(floor(.5+a/s)*s-a)*length(p)-r;}
      void main(){
        vec2 p=at.xz; float r=length(p), px=max(length(dFdx(p)),length(dFdy(p)))*.7+.004;
        float calm=.90+.10*sin(time*.8), a=0.; vec3 c=vec3(.10,.50,1.);
        if(k<.5){
          float spin=time*.05, th=atan(p.x,p.y);
          float d=line(r-4.02,.07,px)+line(r-3.28,.045,px)+line(r-1.55,.05,px)+line(r-1.28,.03,px);
          d+=line(poly(p,3.,spin,1.62),.04,px)*step(r,3.28)+line(poly(p,3.,spin+TURN/6.,1.62),.04,px)*step(r,3.28);
          // 外圈的符記，由短直線組成
          float n=36., u=(th-spin)/TURN*n, id=mod(floor(u),n), f=(fract(u)-.5)*TURN*r/n, v=r-3.65;
          float glyph=line(f+.14*(hash(id)-.5),.028,px)*step(abs(v),.2);
          glyph+=line(v-.2*(hash(id+7.)-.5)*2.,.028,px)*step(abs(f),.17);
          glyph+=line(f*.7+v*(hash(id+13.)>.5?1.:-1.),.028,px)*step(abs(f),.15)*step(abs(v),.17)*step(.4,hash(id+21.));
          d+=glyph;
          float s=8.,w=mod(th/TURN*s+.5,1.)-.5; d+=line(w*TURN/s*r,.035*(1.2-r/1.4),px)*step(r,1.2);
          d=clamp(d,0.,1.);
          float wash=.74+.14*exp(-abs(r-3.65)*1.8)+.10*exp(-r*.9);
          float wave=.06*sin(r*2.2-time*.7);
          a=mix((wash+wave)*(1.-smoothstep(4.15,4.2,r)),.97,d)*calm;
          c=mix(vec3(.015,.15,.55)+vec3(.02,.20,.42)*exp(-abs(r-2.4)*.8),vec3(.75,1.5,2.4),d);
        }else if(k<1.5){a=.95*calm;c=vec3(.35,.92,1.7);}
        else{float h=clamp((at.y-.8)/4.4,0.,1.);float face=abs(dot(normalize(vec3(at.x,0.,at.z)),normalize(eye)));a=.55*pow(1.-h,2.)*smoothstep(0.,.75,face)*calm;c=vec3(.10,.55,1.5);}
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
