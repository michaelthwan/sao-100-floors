// 廣場專用材質。石材沿用共用的琢石圖案，另加頂點顏色和重複件的位置修正。
import * as THREE from 'three';

// 橙瓦和石材同一個網格。fab.z 為 2 的面改用瓦片圖案，顏色與 kit.tileOrange 相同。
export const STONE = '#ece3cd', TILE = '#d9743f';
const swap = (text, from, to) => { if (!text.includes(from)) console.warn('廣場石材：找不到著色器片段', from.slice(0, 40)); return text.replace(from, to); };
export function stoneMaterial(kit) {
  const mat = kit.ashlar(STONE, 1.2, .55), before = mat.onBeforeCompile;
  mat.vertexColors = true;
  mat.customProgramCacheKey = () => 'plaza-stone-tile';
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(mat, shader, renderer);
    // 圖案座標在建模時已寫入頂點。重複件按位置錯開，石縫才不會格格相同。
    shader.vertexShader = 'attribute vec3 fab; varying vec3 fabUV;\n' + swap(shader.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
      fabUV=fab;
      #ifdef USE_INSTANCING
        fabUV.x+=(1.-fab.z)*instanceMatrix[3].x*1.37;
      #endif`);
    let f = shader.fragmentShader;
    f = swap(f, 'vec2 fab=vec2(dot(fabAt,ft),dot(fabAt,cross(fn,ft)));', 'vec2 fab=fabUV.xy, fabPx=fwidth(fab);');
    f = swap(f, 'vec2 baseUV = fab /', `if(fabUV.z>1.5){
        const float W=.34, H=.36;
        float row=floor(fab.y/H), v=fab.y/H-row, along=fab.x/W+.5*mod(row,2.)+.07*fabHash(vec2(row,5.)), col=floor(along), u=along-col-.5;
        float lip=.30*(1.-sqrt(max(0.,1.-3.4*u*u))), px=max(fabPx.x/W,fabPx.y/H), sharp=1.-smoothstep(.25,.95,px);
        float under=smoothstep(lip-.02,lip+.10+px*.5,v), tone=fabHash(vec2(col,row));
        diffuseColor.rgb*=mix(1.,.72+.50*tone,.25+.75*sharp)*(.86+.24*fabNoise(fab*.8));
        diffuseColor.rgb*=mix(1.,mix(.40,1.,under)*(1.10-.22*v),sharp);
        diffuseColor.rgb*=mix(1.,.80,smoothstep(.40,.5,abs(u))*sharp);
        fabRelief=(under*.03+(1.-v)*.045)*sharp;
      }else{
        vec2 baseUV = fab /`);
    f = swap(f, 'stoneUV.x += ', 'stoneUV.x += (1.-step(.5,fabUV.z))*');
    // 起點之鎮的石材較潔淨，減低石紋的明暗差
    f = swap(f, 'vec3(1.55)', 'vec3(.72)');
    // 石紋的起伏直接向貼圖取斜率。用 dFdx 求貼圖起伏會每 2x2 像素跳動，近看就是雜點。
    f = swap(f, 'fabRelief = .017 * smoothstep(.38,1.28,level);', `{
        vec2 gx=dFdx(baseUV), gy=dFdy(baseUV);
        fabSlope=vec2(fabLevel(stoneUV+gx,gx,gy)-fabLevel(stoneUV-gx,gx,gy),fabLevel(stoneUV+gy,gx,gy)-fabLevel(stoneUV-gy,gx,gy))*.5*.009*(1.-smoothstep(.012,.05,max(fabPx.x,fabPx.y)));
      }`);
    f = swap(f, '.12*fabNoise(fab*1.3);', '.12*fabNoise(fab*1.3);\n      }');
    f = swap(f, 'normal=fabBump(-vViewPosition,normal,fabRelief);', `{
        vec2 rise=fabUV.z>1.5?vec2(dFdx(fabRelief),dFdy(fabRelief)):fabSlope;
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
        float det=dot(sx,r1);
        normal=normalize(abs(det)*normal-sign(det)*(rise.x*r1+rise.y*r2)+1e-9*normal);
      }`);
    f = swap(f, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(fabUV.z>1.5)roughnessFactor=.72;');
    f = swap(f, 'void main() {', `vec2 fabSlope=vec2(0.);
      float fabLevel(vec2 uv,vec2 gx,vec2 gy){return smoothstep(.38,1.28,dot(textureGrad(hewnMap,uv,gx,gy).rgb/vec3(.63,.58,.52),vec3(.3,.6,.1)));}
      void main() {`);
    shader.fragmentShader = 'varying vec3 fabUV;\n' + f;
  };
  return mat;
}

// 金屬、木、玻璃、燈和鐘面。trait 為 [金屬感, 發光強度, 種類]。種類 0 為暖光，1 為鐘面，2 為藍光。
export const DIAL = { y:32.9, r:1.78 };
export function mixedMaterial(kit) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.7, metalness:1 });
  mat.customProgramCacheKey = () => 'plaza-mixed';
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uHour:kit.hour, uLamp:kit.lamp });
    shader.vertexShader = 'attribute vec3 trait; varying vec3 vTrait, vAt;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrait=trait; vAt=position;')
      // 這些零件都貼在石面外。遠看深度不足以分辨，向鏡頭推前少許，900 公尺外仍不閃爍。
      .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z-=6e-7*gl_Position.w;');
    shader.fragmentShader = `varying vec3 vTrait, vAt; uniform float uHour, uLamp; vec3 dialGlow=vec3(0.);
      const float TURN=6.2831853;
      // 指針：由軸心向 a 方向伸展，w 為半闊，尖端收窄
      float hand(vec2 p,float a,float l,float w,float px){
        float c=cos(a),s=sin(a);vec2 q=vec2(p.x*c-p.y*s,p.x*s+p.y*c);
        float half_=w*(q.y<l*.62?mix(.55,1.,clamp(q.y/(l*.62),0.,1.)):(l-q.y)/(l*.38));
        return (1.-smoothstep(-px,px,abs(q.x)-half_))*smoothstep(-l*.2-px,-l*.2+px,q.y)*(1.-smoothstep(l-px,l+px,q.y));}
      ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(vTrait.z>.5&&vTrait.z<1.5){
          vec2 p=vec2(abs(vAt.x)>abs(vAt.z)?-sign(vAt.x)*vAt.z:sign(vAt.z)*vAt.x,vAt.y-${DIAL.y.toFixed(2)})/${DIAL.r.toFixed(2)};
          float r=length(p), px=max(length(dFdx(p)),length(dFdy(p)))*.8+.0005, th=atan(p.x,p.y)/TURN;
          float m=(fract(th*60.+.5)-.5)*TURN/60.*r, h=(fract(th*12.+.5)-.5)*TURN/12.*r, q=(fract(th*4.+.5)-.5)*TURN/4.*r;
          #define BAND(a,b) (smoothstep((a)-px,(a)+px,r)*(1.-smoothstep((b)-px,(b)+px,r)))
          #define BAR(v,w) (1.-smoothstep((w)-px,(w)+px,abs(v)))
          float ink=max(max(BAR(m,.007)*BAND(.88,.935),BAR(h,.024)*BAND(.73,.935)),max(BAR(q,.042)*BAND(.67,.935),BAND(.60,.622)));
          float hour=uHour/12.*TURN, minute=fract(uHour)*TURN;
          vec2 fall=vec2(-.02,.028);
          float shadow_=max(hand(p+fall,hour,.57,.06,px+.012),hand(p+fall,minute,.84,.042,px+.012));
          float hands=max(max(hand(p,hour,.57,.06,px),hand(p,minute,.84,.042,px)),1.-smoothstep(.07-px,.07+px,r));
          vec3 face=mix(vec3(.96,.92,.82),vec3(.70,.80,.85),1.-smoothstep(.30-px,.30+px,r));
          face*=1.-.10*smoothstep(.8,1.,r);
          face=mix(face,vec3(.035,.06,.09),ink*.94);
          dialGlow=face*mix(1.,.55,smoothstep(0.,1.,r))*(1.-hands)*vec3(1.,.70,.36);
          face=mix(face*(1.-.35*shadow_),vec3(.02,.055,.13),hands);
          face=mix(face,vec3(.72,.45,.12),1.-smoothstep(.035-px,.035+px,r));
          diffuseColor.rgb=face;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.72,.42,step(.3,vTrait.x));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vTrait.x;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(vTrait.z<.5)totalEmissiveRadiance+=vec3(1.,.43,.13)*vTrait.y*uLamp;
        else if(vTrait.z<1.5)totalEmissiveRadiance+=dialGlow*vTrait.y*uLamp;
        else totalEmissiveRadiance+=vec3(.05,.42,1.)*vTrait.y*(.35+uLamp);`);
  };
  return mat;
}

// 放射鋪地。石縫沿同心圓和半徑排列，色帶與石縫對齊。
export function floorMaterial() {
  const stone = new THREE.TextureLoader().load(new URL('../../../floor-001/textures/hewn-limestone.jpg', import.meta.url).href);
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
      // 雜訊對 p 的斜率
      vec2 noiseSlope(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);
        float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),e=hash(i+vec2(1.));
        return d*vec2(mix(b-a,e-c,u.y),mix(c-a,e-b,u.x));}
      // 正負號，零當作正，方向才不會變成零向量
      float side_(float v){return v<0.?-1.:1.;}
      // 石縫的截面高度，v 為離縫中線的距離
      float groove(float v){return .014*smoothstep(0.,.045,abs(v));}
      // 取較近的縫，並記下離開縫的方向
      void nearer(inout float edge,inout vec2 away,float d,vec2 dir){if(d<edge){edge=d;away=dir;}}
      float band(float v,float a,float b,float px){return smoothstep(a-px,a+px,v)*(1.-smoothstep(b-px,b+px,v));}
      ` + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 slope=vec2(0.);
        {
          vec2 p=at.xz; float r=max(length(p),.01), px=max(length(dFdx(p)),length(dFdy(p)));
          // 近看清楚，遠看收為平均色，避免閃爍
          float sharp=1.-smoothstep(.12,.75,px), th=atan(p.x,-p.y);
          float row=floor(r/RING), n=16.*max(1.,floor((row+.5)*RING*TURN/1.35/16.+.5));
          float u=th/TURN*n+.5*mod(row,2.), col=mod(floor(u),n), fu=fract(u), fr=fract(r/RING);
          vec2 out_=p/r, round_=vec2(-out_.y,out_.x), away=out_*side_(.5-fr);
          float edge=min(fr,1.-fr)*RING;
          nearer(edge,away,min(fu,1.-fu)*TURN*r/n,round_*side_(.5-fu));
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
          // 放射線和星形尖角兩邊的方向
          vec2 wayLine=side_(side)*(round_+ray*TURN/16.*out_), wayRose=wayLine+out_*mix(2.7,1.5,main)/14.4;
          if(spoke>.5||star>.5){id=vec2(floor(th/TURN*16.+.5)*3.+step(0.,side),floor(r/1.8));float f=fract(r/1.8);edge=min(f,1.-f)*1.8;away=out_*side_(.5-f);
            float gap=line-(star>.5&&spoke<.5?rose:half_);nearer(edge,away,abs(gap),(star>.5&&spoke<.5?wayRose:wayLine)*side_(gap));if(star>.5)nearer(edge,away,line,wayLine);}
          if(r>14.4&&r<28.8)nearer(edge,away,abs(line-rose),wayRose*side_(line-rose));
          if(r>14.4&&r<77.4&&star<.5)nearer(edge,away,abs(line-half_),wayLine*side_(line-half_));
          away=normalize(away);
          // 一個像素橫跨石縫的闊度。斜看時遠大於沿縫的闊度
          vec2 px1=dFdx(p), px2=dFdy(p); float wide=abs(dot(away,px1))+abs(dot(away,px2));
          float tint=hash(id), seam=smoothstep(.006,.02+wide*.8,edge);
          vec3 c=vec3(1.);
          // 圈與圈之間的底色稍有分別，俯瞰時看得出層次
          c*=mix(1.,.965,band(r,30.6,49.5,px)+band(r,71.1,77.4,px));
          c=mix(c,vec3(.74,.63,.47),clamp(rings,0.,1.)*.85);
          c=mix(c,side>0.?vec3(.55,.60,.62):vec3(.86,.72,.51),star);
          c=mix(c,vec3(.70,.60,.46),spoke*(1.-star)*.9);
          c=mix(c,vec3(.52,.50,.47),clamp(trim+border*.7,0.,1.)*.8);
          vec2 q=p/2.6+vec2(hash(id+3.1),hash(id+8.7))*7.;
          vec3 grain=textureGrad(hewn,q,px1/2.6,px2/2.6).rgb/vec3(.63,.58,.52);
          float level=dot(grain,vec3(.3,.6,.1));
          c*=mix(vec3(1.),pow(max(mix(vec3(level),grain,.5),vec3(.3)),vec3(.6)),.32);
          c*=mix(1.,.87+.22*tint,.3+.7*sharp);
          c*=mix(vec3(1.),mix(vec3(.96,.99,1.03),vec3(1.04,1.,.94),hash(id+5.)),.7);
          c*=.90+.09*noise(p*.16)+.05*noise(p*.9)+(.05*noise(p*7.)+.05*noise(p*23.))*sharp;
          c*=mix(1.,mix(.55,1.,seam),.15+.85*sharp);
          diffuseColor.rgb*=c;
          // 起伏的斜率由算式求得，並取整個像素的平均。用 dFdx 求起伏會每 2x2 像素跳動，細縫便斷成虛線。
          float w=max(wide*1.5,.004);
          slope=away*(groove(edge+w*.5)-groove(edge-w*.5))/w*(1.-smoothstep(.045,.16,wide));
          float fine=1.-smoothstep(.012,.05,px);
          if(fine>0.){
            const float E=.012; const vec3 L=vec3(.3,.6,.1)/vec3(.63,.58,.52);
            vec2 g1=px1/2.6, g2=px2/2.6;
            vec2 rise=vec2(dot(textureGrad(hewn,q+vec2(E,0.)/2.6,g1,g2).rgb,L),dot(textureGrad(hewn,q+vec2(0.,E)/2.6,g1,g2).rgb,L))-level;
            slope+=(.0022*rise/E+.0225*noiseSlope(p*9.))*fine;
          }
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 lean=(viewMatrix*vec4(slope.x,0.,slope.y,0.)).xyz;
          normal=normalize(normal-lean+dot(lean,normal)*normal);
        }`);
  };
  return mat;
}

// 轉移門。kind 0 為地面光紋，1 為側邊光帶，2 為淡光柱。只作緩慢明暗，不閃爍。
export function sealMaterial(kit) {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    uniforms:{ time:{ value:0 }, lamp:kit.lamp },
    vertexShader:`attribute float kind; varying float k; varying vec3 at, eye;
      void main(){k=kind;at=position;eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float k; varying vec3 at, eye; uniform float time, lamp;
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
        else{float h=clamp((at.y-.8)/4.4,0.,1.);float face=abs(dot(normalize(vec3(at.x,0.,at.z)),normalize(eye)));a=.55*pow(1.-h,2.-.7*lamp)*smoothstep(0.,.75,face)*calm;c=vec3(.10,.55,1.5);}
        // 夜裏曝光較高，所以光紋和光柱的數值較低
        c*=1.-lamp*(k<.5?.45:k<1.5?.30:.55);
        gl_FragColor=vec4(c,min(1.,a*(k>1.5?1.-.4*lamp:1.)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
