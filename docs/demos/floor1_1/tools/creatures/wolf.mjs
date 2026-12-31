// 草原灰狼。node wolf.mjs
import {save,egg,cone,unit,cross,add,dot,smooth as S,mix,clamp,seeded,noise,slope,nets,simplify,hex,toward as C,basket,lock,loft,curve,horn} from './make.mjs';
import {B,RAW as J} from '../../shared/creatures/foe-wolf-rig.js';
const {hypot,min,max,sin,cos,PI,exp,abs,sqrt}=Math;
const T=-1, H=B.head, h=[[H,1]], j=[[5,1]], f=B.legs[0], b=B.legs[2], bone=(m,i,r,t,k=.04)=>cone(m,J[i],r,J[i+1],t,k);
const parts=[
  egg(T,[0,.738,.196],[.225,.318,.353],.087,-.12),
  egg(T,[0,.767,-.144],[.153,.147,.318],.07,-.15),
  egg(T,[0,.785,-.419],[.162,.195,.219],.085),
  cone(T,[0,.938,.33],.099,[0,.908,-.394],.074,.08),
  egg(T,[.126,.805,.34],[.139,.255,.16],.06,.34),
  egg(T,[0,.718,.456],[.221,.315,.19],.081,.35),
  cone(T,[0,.86,.376],.253,[0,.975,.67],.178,.08,.94),
  egg(T,[0,.978,.39],[.19,.194,.309],.091,.24),
  egg(H,[0,1.006,.760],[.177,.167,.207],.08),
  egg(H,[.099,.965,.777],[.097,.125,.146],.04),
  cone(H,[.041,1.034,.920],.034,[.154,1.066,.849],.023,.023),
  egg(H,[0,.96,.935],[.089,.070,.14],.033,-.22),
  cone(H,[0,.941,.921],.082,[0,.934,1.066],.056,.029,1.39),
  egg(H,[.042,.921,1.041],[.058,.048,.079],.02),
  egg(H,[.116,1.010,.921],[.048,.031,.038],.013,0,true),
  bone(f,f,.129,.082,.057),bone(f+1,f+1,.078,.049,.032),bone(f+2,f+2,.049,.051,.021),
  egg(f+2,[.157,.194,.351],[.056,.052,.055],.02),cone(f+1,[.188,.439,.325],.032,[.17,.217,.391],.016,.022),
  egg(f+1,[.158,.385,.31],[.052,.15,.062],.021,.26),
  egg(f+3,[.157,.064,.410],[.073,.063,.098],.028),
  egg(b,[.122,.711,-.386],[.110,.206,.171],.06,.45),bone(b,b,.131,.087,.035),
  bone(b+1,b+1,.072,.037,.032),egg(b+1,[.158,.448,-.339],[.067,.061,.128],.03,.59),
  cone(b+1,[.161,.523,-.377],.053,[.165,.326,-.537],.021,.022),egg(b+2,[.166,.312,-.512],[.05,.058,.055],.018),
  cone(b+2,[.168,.301,-.544],.015,[.165,.116,-.474],.024,.017),
  bone(b+2,b+2,.046,.045,.022),egg(b+3,[.156,.064,-.425],[.071,.061,.095],.028)
];
function body(x,y,z) {
  let d=5;x=abs(x);
  for(const p of parts) {
    const e=p.f(x,y,z),k=p.k;
    if(p.cut) d=max(d,-e)+max(k-abs(d+e),0)**2/(4*k);
    else d=min(e,d)-max(k-abs(d-e),0)**2/(4*k);
  }return max(d,.009-y);
}
const surf=p=>{for(let i=0;i<7;i++)p=add(p,slope(body,...p),-body(...p)*.98);return p;};
const flow=(x,y,z)=>S(.35,.68,y)*S(1,.74,z)*(noise(28*x,23*y-z*12,z*8)-.53);
const field=(x,y,z)=>body(x,y,z)+.012*flow(x,y,z);
function weigh(x,y,z) {
  const w={},put=(b,k)=>w[b]=(w[b]||0)+k;
  for(const p of parts) {
    if(p.cut)continue;
    const k=exp(-max(0,p.f(abs(x),y,z))/.021);if(k<.002)continue;
    if(p.bone===T){
      const v=z+.20*(y-.83),q=[-.425,-.074,.307,.51,.718];
      let i=0;while(i<3&&v>q[i+1])i++;
      const a=S(q[i],q[i+1],v);put(i,k*(1-a));put(i+1,k*a);
    }else put(p.bone+(p.bone>=12&&x<0?4:0),k);
  }
  const arr=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=arr.reduce((a,b)=>a+b[1],0);
  return arr.map(([i,k])=>[+i,k/sum]);
}
const [ink,night,slate,storm,ash,frost,ivory,taupe,bronze,clay,teeth,mouth,gum,eye,amber,gleam]=['121524','242b43','394863','566d8a','899db1','cfdbdf','f7edd5','b1977f','916249','c08174','fff2d8','200f1e','b65555','ff9219','ffe23a','fffbe4'].map(x=>hex('#'+x));
function paint([x,y,z],n){
  const a=abs(x),v=noise(12*a,22*y-9*z,6*z)-.45,l=y+.085*v;
  const shoulder=S(.10,.28,z),face=S(.62,.765,z),belly=S(.805,.556,l-.06*sin(7*z)),bib=S(.51,.66,z+.36*(.89-y))*(1-face);
  let c=C(ash,slate,S(.751,.994,l+.04*n[1]));
  c=C(c,night,S(.117,.048,a)*S(.79,1.02,l)*.92);
  c=C(c,ivory,belly*.94);c=C(c,frost,bib*S(1.015,.91,l));
  c=C(c,night,S(.57,.31,l)*S(.67,.41,z)); c=C(c,taupe,S(.218,.08,l)*.73);
  c=C(c,ink,S(.092,.016,y)*.75);
  const stripe=S(.04,.006,abs(z-.278+.36*(y-.82)+v*.048))*S(.55,.75,y)*S(1.055,.89,y);
  c=C(c,ash,stripe*.72);
  if(face>0){
    const mask=1.018-.53*(a-.06)-.33*max(0,z-.89)+.01*v;
    let head=C(slate,storm,S(1.12,1.04,y));
    head=C(head,ivory,S(.016,-.016,y-mask)*S(.936,.89,z));
    head=C(head,frost,S(.055,.004,a-.015*S(1.064,.98,y))*S(.927,1.04,y));
    head=C(head,ivory,S(.881,.984,z)*S(.995,.939,y));
    head=C(head,night,S(.05,.01,abs(y-1.002-.26*(a-.11)))*S(.041,.096,a)*S(.765,.875,z));
    head=C(head,ink,S(.071,.033,hypot((y-1.01)*1.55+.23*(z-.915),z-.915))*S(.036,.084,a));
    head=C(head,ash,S(.028,.004,abs(y-1.065-.28*(a-.115)))*S(.07,.106,a)*S(.81,.89,z));
    head=C(head,ink,S(.898,.874,y)*S(.87,.94,z));
    c=C(c,head,face);
  }
  const occl=[.036,.092,.19].reduce((q,r)=>q+clamp(1-body(...add([x,y,z],n,r))/r),0);
  return c.map(a=>a*(.98+.23*v)*(1-.63*clamp(occl/2.2))*(1-.24*S(-.05,-1,n[1])));
}
const TAU=PI*2, ring=(count,fn)=>Array.from({length:count},(_,i)=>fn(i*TAU/count));
const solid=c=>()=>c, gloss=[0,0,1,0], matte=[0,0,0,0],fur=[0,0,0,1];
function ball(o,center,rad,col,w,info=matte,m=8,n=5,spin=0,tilt=0){
  const rings=Array.from({length:n+1},(_,i)=>{const t=(i/n-.5)*(PI-.05);return ring(m,a=>{
    const x=cos(a)*cos(t)*rad[0], y=sin(t)*rad[1]+tilt*x,z=sin(a)*cos(t)*rad[2];
    return add(center,[x*cos(spin)+z*sin(spin),y,z*cos(spin)-x*sin(spin)]);
  });});
  loft(o,rings,solid(col),w,info,false);
}
function face(o,near) {
  // 下頜、上顎、舌、牙床
  const muzzle=(rows,col,w,info=matte)=>loft(o,rows.map(([z,y,rx,ry])=>ring(near?16:6,a=>[rx*cos(a),y+ry*sin(a),z])),col,w,info);
  muzzle([[.776,.894,.092,.07],[.854,.86,.097,.059],[.97,.842,.069,.034],[1.053,.842,.07,.033],[1.087,.854,.054,.024],[1.102,.856,.019,.008]],(t,p,n)=>C(C(ivory,taupe,S(.6,.98,t)*.65),ink,S(-.18,.18,n[1])*S(.852,.875,p[1])),j,fur);
  muzzle([[.82,.887,.084,.054],[.93,.884,.085,.019],[1.072,.883,.074,.014],[1.11,.89,.042,.012]],solid(mouth),h);
  ball(o,[0,.863,.974],[.053,.019,.111],gum,j,gloss,near?10:6,4);
  ball(o,[0,.883,.865],[.081,.035,.063],mouth,j,matte,6,3);
  muzzle([[1.095,.956,.047,.032],[1.114,.95,.060,.039],[1.13,.947,.056,.037],[1.142,.945,.039,.029],[1.147,.943,.021,.015],[1.148,.943,.003,.004]],(t,p,n)=>C(ink,night,S(.3,1,n[1])),h,gloss);
  for(const s of [-1,1]){
    if(near){
      ball(o,[s*.036,.945,1.142],[.016,.011,.007],mouth,h,matte,7,4,s*.45,s*.17);
      ball(o,[s*.032,.958,1.141],[.013,.002,.003],ash,h,gloss,6,3,s*.45,s*.22);
      for(let k=0;k<3;k++)ball(o,[s*(.085-.003*k),.915+.008*(k%2),1.042+.015*k],[.004,.003,.006],slate,h,matte,4,2);
    }
    // 狼眼。尖的外眼角、深眼線，琥珀虹膜
    const eyePart=(x,y,z,w,r,d,c,info=matte,k=near?9:6)=>ball(o,[s*x,y,z],[w,r,d],c,h,info,k,near?5:3,s*.70,.26*s);
    eyePart(.111,1.010,.903,.060,.028,.020,ink);
    eyePart(.118,1.010,.919,.045,.018,.011,eye,[1,0,.96,0]);
    if(near){
      eyePart(.122,1.009,.925,.021,.016,.008,amber,[1,0,1,0]);
      eyePart(.126,1.011,.93,.007,.015,.005,ink,gloss,6);
      eyePart(.133,1.018,.931,.004,.004,.004,gleam,[1,0,1,0],5);
      eyePart(.121,1.029,.923,.057,.007,.007,ink);
    }
    horn(o,[[s*.074,.896,1.051],[s*.073,.852,1.052],[s*.071,.804,1.029]],.016,near?7:4,near?4:2,solid(teeth),h);
    if(near){
      horn(o,[[s*.058,.85,1.078],[s*.053,.878,1.079],[s*.052,.896,1.073]],.011,6,3,solid(teeth),j);
      for(let i=0;i<4;i++)horn(o,[[s*.067,.885,.963+.017*i],[s*.071,.852,.956+.017*i]],.009,4,1,solid(teeth),h);
    }
    const w=[[s>0?6:7,1]], rows=[[.125,1.055,.749,.092,.062],[.150,1.143,.729,.079,.049],[.173,1.191,.703,.05,.037],[.194,1.238,.68,.024,.023],[.201,1.259,.676,.008,.008]];
    const ear=rows.map(([x,y,z,r,d])=>[[-1,0],[-.9,.5],[-.77,.72],[-.56,.65],[.07,.51],[.52,.56],[.74,.68],[.92,.49],[1,0],[.67,-.74],[-.05,-.94],[-.74,-.68]].map(([a,b])=>[s*(x+r*a),y,z+b*d-.32*a*r]));
    loft(o,ear,(t,p,n,k)=>k>=3&&k<=5?C(night,clay,S(.10,.68,t)):k===1||k===2||k===6?C(ash,ivory,S(.88,.44,t)):C(storm,ink,S(.05,.7,t)),w,fur);
    if(near)for(let i=0;i<5;i++)lock(o,[s*(.096+i*.017),1.08,.782-i*.005],[s*(.30-.06*i),1,-.20],[s*.4,0,1],{w,wide:.019,long:.041+(i%3)*.012,root:slate,tip:frost,bend:-.10,sway:0,under:true,steps:2});
  }
}
function dress(o,near) {
  face(o,near);
  const rand=seeded(99),roll=(a,b)=>mix(a,b,rand());
  // 蓬鬆披肩由頭頰一路往肩胛長，層層錯開
  function plume(p,v,wide,long,tip,k=1,bind=null) {
    p=surf(p);const u=slope(body,...p),c=paint(p,u);
    lock(o,add(p,u,bind?-.024:-.039),v,u,{long,wide,lift:roll(.19,.31),bend:roll(-.23,-.1),root:c,tip:C(c,tip,k),w:bind??weigh(...p),under:true,steps:near?3:2,sway:.64,soft:false});
  }
  for(const s of [1,-1]) {
    for(let i=0;i<7;i++){
      const t=i/6;
      plume([s*(.135+.061*sin(PI*t)),1.069-.201*t,.792+.028*t],[s*(.69-.37*t+roll(-.07,.06)),.04-1.22*t+roll(-.16,.12),-.83],roll(.035,.062),roll(.169,.261),t<.27?storm:ivory,.72,h);
    }
    for(let i=0;i<10;i++){
      const t=i/9;
      plume([s*(.076+.13*sin(PI*t)),1.153-.55*t,.59-.08*t],[s*(.10+.32*sin(t*PI)),.18-.95*t,-.9+roll(-.12,.12)],roll(.055,.084),roll(.19,.335),t<.5?storm:frost,.49);
    }
    for(let i=0;i<8;i++){
      const t=i/7;
      plume([s*(.06+.2*sin(PI*t)),1.168-.655*t,.404+.07*t],[s*roll(.11,.32),.24-1.25*t,-1],roll(.051,.077),roll(.184,.295),t<.68?night:ash,.5);
    }
    for(let i=0;i<5;i++)plume([s*(.02+.042*i),.84-.05*i,.65-.026*i],[s*roll(-.17,.37),-1,roll(-.34,.23)],.065,roll(.19,.266),ivory,.63);
    for(let i=0;i<6;i++)plume([s*roll(.115,.193),.886-.067*i,-.59],[s*.05,-1,-.57],.053,roll(.175,.229),storm,.29);
    for(let i=0;i<4;i++)plume([s*(.11+.032*i),.578-.033*i,.255],[s*.07,-1,-.64],.038,.135+.05*rand(),taupe,.42,[[s===1?12:16,1]]);
    if(near){
      for(let i=0;i<10;i++)plume([s*roll(.045,.139),.45,roll(-.037,.34)],[s*.08,-.5,-1],.049,roll(.115,.15),ivory,.24);
    }
  }
  // 趾、爪
  if(near)for(const l of B.legs){
    if(l<20){
      const s=l===12?1:-1,w=[[l+2,1]];
      ball(o,[s*.119,.154,.351],[.021,.030,.022],night,w,fur,6,3);
      horn(o,[[s*.110,.159,.352],[s*.101,.141,.342],[s*.109,.119,.333]],.012,5,3,solid(ink),w);
    }
    const w=[[l+3,1]],[x,y,z]=J[l+3];
    for(let k=-1.5;k<=1.5;k++){
      const u=x+k*.031,v=z+.091-.017*abs(k)**1.5;
      ball(o,[u,.038,v],[.026,.037,.051],C(taupe,night,.26),w,fur,6,3);
      horn(o,[[u,.038,v+.04],[u+.002*k,.009,v+.058]],.009,4,2,solid(ink),w);
    }
  }
  // 尾椎，粗至細四節
  const path=[...J.slice(8,12),[0,.419,-1.345]], tw=t=>{const q=t*4,i=min(2,Math.floor(q)),f=S(i+.05,i+.97,q);return [[8+i,1-f],[9+i,f]];};
  const tail=t=>C(C(storm,frost,S(.25,.70,t)),night,S(.66,.90,t));
  const rows=near?14:8,brush=(t,a)=>{const p=curve(path,t),d=unit(add(curve(path,min(1,t+.025)),curve(path,max(0,t-.025)),-1)),u=[cos(a),-d[2]*sin(a),d[1]*sin(a)],r=.048+.068*sin(t*PI)-.045*S(.62,1,t);return {p,u,r,d,q:add(p,u,r)};};
  loft(o,Array.from({length:rows+1},(_,i)=>ring(near?10:6,a=>brush(i/rows,a).q)),(t,p,n)=>C(tail(t),night,S(.5,.95,n[1])*.42),tw,fur,false);
  for(let i=0;i<(near?42:14);i++){
    const t=roll(.06,.82),{p,u,r,d}=brush(t,roll(0,TAU));
    lock(o,add(p,u,r*.64),add(d,u,.31),u,{w:tw(t+.07),wide:roll(.038,.057),long:roll(.122,.176),root:tail(t),tip:tail(t+.20),lift:.22,bend:-.24,steps:2,under:true,sway:.05});
  }
}
const raw=nets([-.36,-.04,-.755],[.36,1.25,1.21],.0145,field);
console.log('surface',raw.index.length/3);
const files=[5150,1500].map((count,k)=>{
  const o=basket(),m=simplify(raw.pos,raw.index,count,(x,y,z)=>z>.69?8:y<.48?2.3:1);
  for(let i=0;i<m.pos.length;i+=3){
    const p=m.pos.slice(i,i+3),n=slope(field,...p,k?.018:.011);
    o.vertex(p,n,paint(p,n),weigh(...p),fur);
  }
  o.index.push(...m.index);dress(o,!k);
  for(let i=0;i<o.pos.length;i+=3) {
    const [x,y,z]=o.pos.slice(i,i+3);
    const extra=S(.09,.68,y)*(.130+.048*S(.04,.3,z))*(1-S(.31,.79,z));
    o.pos[i+1]=y+extra-.026*S(.41,.71,z)-.231*S(-.54,-1.17,z);
    o.pos[i+2]=z+.085*S(.46,.86,z)+.162*S(-.54,-1.17,z);
  }
  return o;
});
save('wolf',files);
