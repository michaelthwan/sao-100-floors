// 殿堂的材質。戶外的太陽和天光照不到室內，所以由著色器逐點計算：高窗和門口的冷光、燈火的暖光、射入的日光。
import * as THREE from 'three';
import { NOISE } from '../../shared/buildings/palace-tools.js';

// [x, y, z, 範圍, 顏色, 是否天光]，以宮殿中心為原點
const SOURCES = [
  [0, 47, 0, 30, [.62, .80, 1.12], 1], [0, 19, 49, 13, [.50, .68, 1.0], 1], [45, 17, 0, 12, [.46, .62, .92], 1], [-45, 17, 0, 12, [.56, .70, .96], 1], [0, 6, -54, 8, [1.0, 1.0, .98], 1],
  [0, 16.5, 0, 10, [1.25, .70, .30], 0], [21, 8, 21, 8, [1.05, .55, .22], 0], [-21, 8, 21, 8, [1.05, .55, .22], 0], [21, 8, -21, 8, [1.05, .55, .22], 0], [-21, 8, -21, 8, [1.05, .55, .22], 0],
  [0, 2.6, 44, 9, [1.9, 1.12, .56], 0], [0, 12, -41, 8, [1.0, .56, .25], 0],
];
export const INSIDE = { stone:0, iron:1, plain:2, floor:3, stele:4, window:5, flame:6, carpet:7, banner:8 };

export function hallMaterial(state) {
  const n = SOURCES.length, tint = SOURCES.map(s => new THREE.Vector3(...s[4]));
  const u = {
    uHome:{ value:new THREE.Vector3() }, uSrc:{ value:SOURCES.map(s => new THREE.Vector4(s[0], s[1], s[2], s[3])) }, uTint:{ value:tint },
    uDay:{ value:new THREE.Color(1, 1, 1) }, uSunDir:{ value:new THREE.Vector3(-.478, .637, -.605) }, uSunHue:{ value:new THREE.Color() }, uTime:state.time,
  };
  const mat = new THREE.MeshBasicMaterial({ vertexColors:true });
  mat.customProgramCacheKey = () => 'palace-hall-' + n;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 make; varying vec4 vMake; varying vec3 hAt,hUp; varying vec2 hUV; uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vMake=make; hAt=position; hUp=normal; hUV=uv;
      if(make.z>5.5&&make.z<6.5) transformed.xz+=vec2(sin(uTime*7.+make.w*40.),cos(uTime*5.3+make.w*70.))*.06*uv.y;
      if(make.z>7.5) transformed.xz+=normal.xz*.014*sin(uTime*.8+position.x+position.z)*uv.y;`);
    s.fragmentShader = `varying vec4 vMake; varying vec3 hAt,hUp; varying vec2 hUV;
      uniform vec3 uHome,uSunDir,uSunHue,uDay,uTint[${n}]; uniform vec4 uSrc[${n}]; uniform float uTime;
      ${NOISE}
      float line_(float d,float w,float px){return 1.-smoothstep(w,w+px,abs(d));}
      // 八芒星，與門外徽章相同
      float star8(vec2 p,float R){vec2 a=abs(p),b=abs(vec2(p.x+p.y,p.x-p.y))*.7071;float w=.20;
        return R*w*(1.-min(min(a.x/(w*R)+a.y/R,a.y/(w*R)+a.x/R),min(b.x/(w*R)+b.y/(R*.62),b.y/(w*R)+b.x/(R*.62))));}
      // 由 p 向太陽望去，是否穿過鼓座的窗
      float sunOn(vec3 p){
        vec2 d=uSunDir.xz; float a=dot(d,d),b=dot(p.xz,d),c=dot(p.xz,p.xz)-961.,q=b*b-a*c;
        if(q<0.||uSunDir.y<.05) return 0.;
        float t=(-b+sqrt(q))/a; vec3 h=p+uSunDir*t; if(h.y<34.||h.y>41.) return 0.;
        float s=atan(h.x,h.z)/.19634954, k=floor(s+.5), w=(s-k)*6.09, m=mod(k,8.);
        if(m<2.5||m>5.5) return 0.;
        float soft=.10+t*.006, side_=1.5*(1.-smoothstep(38.,40.6,h.y));
        return smoothstep(-soft,soft,side_-abs(w))*smoothstep(-soft,soft,h.y-34.6)*(.35+.65*smoothstep(.02,.02+soft,abs(w)));
      }
      // 地面反射中看到的光：遠端石碑、高窗、門口、鼓座和天眼
      vec3 mirror(vec3 p,vec3 r){
        vec3 c=vec3(0.);
        if(r.z>.02){vec3 h=p+r*((49.-p.z)/r.z);float o=.07*length(h-p),f=smoothstep(13.+o,9.-o,abs(h.x));
          c+=vec3(1.,.56,.25)*1.15*f*smoothstep(1.,2.5,h.y)*exp(-max(0.,h.y-2.)*.17);
          c+=vec3(.5,.7,1.)*uDay*.95*smoothstep(12.+o,8.-o,abs(h.x))*smoothstep(12.-o,14.5+o,h.y)*smoothstep(22.+o,18.-o,h.y)*(.6+.4*smoothstep(-.2,.8,cos(h.x*1.05)));}
        if(r.z<-.02){vec3 h=p+r*((-53.-p.z)/r.z);float o=.09*length(h-p);c+=vec3(1.05,1.05,1.)*uDay*.7*smoothstep(4.7+o,4.5-o,abs(h.x))*smoothstep(10.+o,9.-o,h.y);}
        float a=dot(r.xz,r.xz)+1e-5,b=dot(p.xz,r.xz),q=b*b-a*(dot(p.xz,p.xz)-961.);
        if(q>0.){vec3 h=p+r*(-b+sqrt(q))/a;float s=atan(h.x,h.z)/.19634954;
          c+=vec3(.6,.78,1.05)*uDay*smoothstep(32.5,35.,h.y)*smoothstep(42.,38.,h.y)*(.3+.7*smoothstep(-.1,.7,cos(s*6.2831853)));}
        if(r.y>.1){vec3 h=p+r*((67.-p.y)/r.y);c+=vec3(.8,.95,1.15)*uDay*1.6*smoothstep(5.5,2.5,length(h.xz));}
        return c;
      }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 P=hAt, N=normalize(hUp), V=normalize(cameraPosition-uHome-P), base=diffuseColor.rgb, glow=vec3(0.);
        float rough=vMake.x, metal=vMake.y, kind=vMake.z, relief=0., gild=0.;
        vec2 q=hUV; float px=max(fwidth(q.x),fwidth(q.y)), near=1.-smoothstep(.10,.45,px), close=1.-smoothstep(.012,.05,px);
        if(kind<.5){
          vec2 size=vec2(1.7,.85), c=q/size; c.x+=.5*mod(floor(c.y),2.);
          vec2 id=floor(c), f=(c-id)*size, e=min(f,size-f); float gap=min(e.x,e.y);
          base*=mix(1.,.86+.24*ironHash(id+1.3),near)*mix(1.,mix(.55,1.,smoothstep(.008,.03+px,gap)),near);
          base*=.86+.22*ironNoise(q*.7)+.08*ironNoise(q*5.); relief=(smoothstep(0.,.05,gap)*.012+.003*ironNoise(q*14.))*close;
        }else if(kind<1.5){
          vec2 size=vec2(1.37,2.6), c=q/size, id=floor(c), f=(c-id)*size, e=min(f,size-f); float gap=min(e.x,e.y);
          base*=mix(1.,.9+.2*ironHash(id+3.7),near)*mix(1.,mix(.5,1.,smoothstep(.012,.03+px,gap)),near);
          base*=1.+.3*(1.-smoothstep(0.,.05+px,abs(gap-.09)))*near;
          relief=smoothstep(0.,.05,gap)*.014*close;
        }else if(kind<2.5) base*=.92+.14*ironNoise(P.xz*1.3+P.y*.9);
        else if(kind<3.5){
          // 地面：大方磚、環形鑲嵌和中央八芒星
          vec2 p=P.xz; float w=max(fwidth(p.x),fwidth(p.y)), fine=1.-smoothstep(.15,.8,w), r=length(p);
          vec2 c=p/2.2, id=floor(c), f=(c-id)*2.2, e=min(f,2.2-f); float gap=min(e.x,e.y);
          base*=mix(1.,mod(id.x+id.y,2.)<.5?1.22:.84,fine)*(.88+.22*ironHash(id));
          float vein=ironNoise(p*.9+3.*ironNoise(p*.45)); base*=.86+.30*smoothstep(.35,.75,vein);
          vec3 pale=vec3(.42,.41,.38)*(.85+.25*vein);
          float ring=max(max(line_(r-9.6,.75,w),line_(r-19.,.5,w)),line_(r-27.4,.9,w)); base=mix(base,pale,ring);
          gild=max(max(line_(r-8.7,.07,w),line_(r-10.5,.07,w)),max(line_(r-18.35,.05,w),line_(r-19.65,.05,w)));
          float st=star8(p,8.2); base=mix(base,pale,smoothstep(-w,w,st)); gild=max(gild,line_(st,.07,w)); gild=max(gild,smoothstep(-w,w,star8(p,3.)));
          base*=mix(1.,smoothstep(.006,.02+w,gap)*.4+.6,fine*(1.-ring)); base=mix(base,vec3(.62,.40,.15),gild); metal=gild*.8; rough=mix(.16+.10*ironNoise(p*2.3),.3,gild);
        }else if(kind<4.5){
          // 石碑：橫行小刻痕，代表名字，不是真實文字
          q.x=-q.x; vec2 cell=vec2(1.55,.19), c=q/cell, id=floor(c), f=c-id; float has=step(.05,ironHash(id+5.)), wide=.45+.42*ironHash(id+11.);
          vec2 g=vec2(f.x*21.,f.y*7.), gi=floor(g), gf=g-gi; float ink=step(.5,ironHash(gi+id*37.))*step(1.,gi.y)*step(gi.y,4.)*step(f.x,wide)*step(.04,f.x);
          float stroke=ink*smoothstep(.34,.16,abs((ironHash(gi+id*13.)>.5?gf.x:gf.y)-.5)), detail=1.-smoothstep(.02,.06,px);
          float rowOn=smoothstep(.10,.2,f.y)*smoothstep(.80,.68,f.y)*step(f.x,wide)*has, mark=mix(rowOn*.24*(1.-smoothstep(.25,.7,px))+.10*smoothstep(.25,.7,px),stroke*has,detail);
          float body=smoothstep(.55,.75,q.y)*smoothstep(10.2,9.9,q.y); mark*=body;
          float frame=max(line_(q.y-.42,.05,px),line_(q.y-10.35,.05,px));
          // 近腳處的燈光最亮，向上漸暗
          float wash=exp(-max(0.,q.y)*.17), low=exp(-max(0.,q.y)*.6); base*=.8+.5*ironNoise(q*vec2(.5,.9)); base=mix(base,vec3(.6,.38,.15),frame);
          glow+=vec3(1.,.60,.30)*(mark*(2.1*wash+.34)+base*(low*7.+wash*1.6)+low*.14+wash*wash*.34*smoothstep(.03,.10,px)); relief=-stroke*has*body*.006*detail; rough=.12;
        }else if(kind<5.5){
          float h=ironNoise(q*vec2(1.3,.5)+vMake.w*9.); glow=mix(vec3(.50,.72,1.08),vec3(.86,.98,1.12),h)*uDay*(P.z>31.?.85:1.35)*mix(.35,1.,smoothstep(.25,.9,uDay.g))+vec3(.008,.014,.028); base=vec3(0.);
        }else if(kind<6.5){
          float beat=.88+.12*sin(uTime*11.+vMake.w*50.)*sin(uTime*6.7+vMake.w*31.);
          glow=mix(vec3(1.,.62,.24),vec3(1.,.27,.05),smoothstep(.15,1.1,q.y))*beat*mix(4.2,2.4,clamp(q.y,0.,1.)); base=vec3(0.);
        }else if(kind<7.5){
          float x=abs(q.x), w=fwidth(q.x)+.002; float trim=max(line_(x-1.86,.05,w),line_(x-1.62,.025,w));
          vec2 d=abs(fract(vec2(q.x,q.y)/1.1+.5)-.5); float loz=line_(d.x+d.y-.32,.03,px)*(1.-smoothstep(1.4,1.5,x));
          base*=mix(1.,.82+.36*ironNoise(q*vec2(60.,60.)),close)*(.92+.16*ironNoise(q*.8)); base=mix(base,vec3(.50,.30,.09),max(trim,loz*.55)); rough=.9;
        }else{
          // 旗：深色布、金邊、八芒星
          float w=px+.004; vec2 p=vec2(q.x,q.y); float H=vMake.w; float edge=line_(abs(p.x)-.86,.045,w);
          float s=star8(vec2(p.x,p.y-H*.36)*1.,.62); base=mix(base,vec3(.62,.40,.13),max(max(edge,smoothstep(-w,w,s)),line_(length(vec2(p.x,p.y-H*.36))-.74,.028,w)));
          base*=.74+.34*(.5+.5*sin(p.x*9.+sin(p.y*.7)*1.2)); rough=.9;
        }
        if(kind>4.5&&kind<6.5) diffuseColor.rgb=glow;
        else{
          if(relief!=0.) N=ironBump(P,N,relief);
          float ao=kind>2.5&&kind<3.5?1.:.58+.42*smoothstep(1.1,3.2,P.y);
          vec3 sum=mix(vec3(.070,.058,.056),vec3(.075,.095,.13)*(.30+.70*uDay),N.y*.5+.5)*1.1, spec=vec3(0.), F0=mix(vec3(.04),base,metal);
          float a2=max(rough*rough,.02); a2*=a2;
          for(int i=0;i<${n};i++){
            vec3 to=uSrc[i].xyz-P; float d2=dot(to,to), s=uSrc[i].w; vec3 L=to*inversesqrt(d2);
            float fall=s*s/(d2+s*s), nl=dot(N,L); vec3 c=uTint[i]*fall;
            sum+=c*max(0.,(nl+.22)/1.22);
            // 光源本身有大小，粗糙度按距離加寬
            vec3 h=normalize(L+V); float nh=max(dot(N,h),0.), wide=a2+.0025, k=nh*nh*(wide-1.)+1.;
            spec+=c*max(nl,0.)*min(wide/(3.14*k*k),14.)*.22;
          }
          float sun=sunOn(P)*max(dot(N,uSunDir),0.); sum+=uSunHue*sun; ao=mix(ao,1.,sun);
          float fres=pow(1.-max(dot(N,V),0.),5.); vec3 F=F0+(1.-F0)*fres*(1.-rough);
          vec3 light=base*(1.-metal*.75)*sum*ao+spec*F*ao+base*metal*sum*.35;
          if(kind>2.5&&kind<4.5){vec3 r=reflect(-V,normalize(mix(N,hUp,.6)));light+=mirror(P,r)*(F0+(1.-F0)*fres)*(kind<3.5?.85:.3);}
          diffuseColor.rgb=light+glow;
        }
      }`);
  };
  mat.userData.u = u;
  mat.userData.day = SOURCES.map(s => s[5]);
  return mat;
}

// 日光柱：每扇開着的鼓座窗一條，再加天眼一條。頂點著色器令平面朝向鏡頭。
export function shafts(u, state) {
  const p = [], t = [], push = (x, y, z, w, kind) => { for (const [a, b] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { p.push(x, y, z); t.push(a, b, w, kind); } };
  for (let k = 0; k < 32; k++) if (k % 8 > 2 && k % 8 < 6) { const a = k * Math.PI / 16; push(31 * Math.sin(a), 37.2, 31 * Math.cos(a), 1.75, 0); }
  push(0, 66.5, 0, 3.4, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ray', new THREE.Float32BufferAttribute(t, 4));
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false,
    uniforms:{ uHome:u.uHome, uSunDir:u.uSunDir, uSunHue:u.uSunHue, uDay:u.uDay, uTime:state.time },
    vertexShader:`attribute vec4 ray; uniform vec3 uHome,uSunDir; varying vec3 vRay; varying vec3 vP; varying float vKind,vPower;
      void main(){
        vec3 dir=ray.w>.5?vec3(0.,-1.,0.):-uSunDir; float down=max(-dir.y,.05), flat_=max(length(dir.xz),.001);
        float L=ray.w>.5?65.:min((position.y-1.2)/down,57./flat_);
        // 只有向陽的窗有光柱
        vPower=ray.w>.5?.45:smoothstep(.15,.55,dot(normalize(position.xz),normalize(uSunDir.xz)))*smoothstep(.05,.2,uSunDir.y);
        vec3 c=position+dir*L*ray.x, eye=cameraPosition-uHome-c, across=normalize(cross(dir,eye)+vec3(1e-5));
        float w=ray.z*(1.+ray.x*(ray.w>.5?1.1:.35)); vec3 at_=c+across*w*ray.y;
        vRay=vec3(ray.x,ray.y,L); vP=at_; vKind=ray.w; vPower*=smoothstep(1.,7.,length(eye));
        gl_Position=projectionMatrix*viewMatrix*vec4(at_+uHome,1.);
      }`,
    fragmentShader:`uniform vec3 uSunHue,uDay; uniform float uTime; varying vec3 vRay,vP; varying float vKind,vPower;
      ${NOISE}
      void main(){
        float edge=1.-vRay.y*vRay.y, body=edge*edge*smoothstep(0.,.04,vRay.x)*(1.-smoothstep(.55,1.,vRay.x)*.75);
        float dust=.72+.5*ironNoise(vec2(vP.x+vP.z,vP.y)*.35+vec2(uTime*.05,-uTime*.03));
        vec3 c=vKind>.5?vec3(.7,.86,1.1)*uDay*.11:uSunHue*.075;
        gl_FragColor=vec4(c*body*dust*vPower,1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}
