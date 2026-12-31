// 遺跡狗頭人：斧兵和哨兵。node kobold.mjs [trooper|sentinel|lord]
import {save,egg,cone,unit,cross,add,dot,smooth as S,mix,clamp,seeded,noise,slope,nets,simplify,hex,toward as C,basket,lock,loft,curve,horn} from './make.mjs';
import {J} from '../../shared/creatures/foe-kobold-rig.js';
const {hypot,min,max,sin,cos,PI,exp,abs,sqrt}=Math, TAU=PI*2;
const kind=process.argv[2]||'trooper', boss=kind==='sentinel', lord=kind==='lord';
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n)), matte=[0,0,0,0], gloss=[0,0,1,0], fur=[0,0,0,1], semi=[0,0,.5,0];
const right=b=>b===6?7:b===8||b===9||b===10?b+3:b===14||b===15||b===16?b+3:b;
const h=c=>hex('#'+c);
const pal=lord?{fur:h('7a2f24'),dark:h('3a1614'),belly:h('c98d62'),nose:h('1d1014'),skin:h('a8564a')}:boss?{fur:h('5c4a4c'),dark:h('33282f'),belly:h('a8917f'),nose:h('241a20'),skin:h('8a5a55')}:{fur:h('8f5636'),dark:h('4d2c24'),belly:h('d8ad7c'),nose:h('2a1a1a'),skin:h('bf7a62')};
const [leather,strap,iron,steel,light,edge,gold,red,redDark,bone,cloth,wood,eyeC,pupil,mouth,gum,gleam]=['584a40','30241f','59636f','8996a8','c3cedb','eef6ff','d9a441','a8332a','5e1c20','efe2c0','7d6a4c','70492f','ffd23c','2b0d08','2b1114','b8545a','fffbe8'].map(h);
// ---- 身體
const flesh=[
  egg(0,[0,.73,-.01],[.142,.12,.118],.05), egg(0,[0,.83,.012],[.148,.13,.13],.06), egg(1,[0,.99,.0],[.182,.165,.142],.06), egg(1,[.10,1.05,.05],[.10,.09,.09],.05),
  cone(2,[0,1.09,.0],.105,[0,1.22,.07],.088,.05), egg(3,[0,1.375,.075],[.150,.138,.148],.04), egg(3,[.085,1.33,.115],[.07,.065,.08],.04),
  cone(3,[0,1.335,.19],.078,[0,1.315,.335],.047,.035,1.12), egg(3,[0,1.345,.342],[.04,.032,.032],.02), cone(3,[.035,1.425,.185],.026,[.115,1.445,.13],.024,.025),
  egg(3,[.078,1.392,.198],[.040,.028,.030],.012,0,true),
  egg(8,[.205,1.075,.0],[.082,.082,.078],.05), cone(8,J[8],.066,J[9],.050,.035), cone(9,J[9],.052,J[10],.042,.03), egg(10,J[10],[.056,.062,.060],.03),
  egg(14,[.105,.66,.0],[.100,.13,.11],.05), cone(14,J[14],.092,J[15],.060,.04), cone(15,J[15],.058,[.139,.16,-.02],.040,.03), egg(15,[.137,.30,.0],[.052,.10,.056],.03), egg(16,[.145,.055,.045],[.064,.052,.118],.035),
  ...(lord?[egg(0,[0,.865,.075],[.238,.195,.205],.07),egg(1,[0,1.03,.015],[.235,.165,.160],.07),egg(1,[.10,1.09,-.03],[.15,.12,.13],.06),cone(2,[0,1.10,-.01],.135,[0,1.24,.05],.112,.06),cone(8,J[8],.092,J[9],.066,.04),cone(9,J[9],.074,J[10],.054,.03),egg(10,J[10],[.066,.070,.066],.03),egg(3,[.092,1.318,.12],[.085,.075,.09],.05),cone(4,[0,1.268,.16],.074,[0,1.262,.32],.050,.03,1.15)]:[]),
];
function union(parts){return (x,y,z)=>{let d=5;x=abs(x);for(const p of parts){let e=p.f(x,y,z);const k=p.k;if(p.clip)e=max(e,p.clip(x,y,z));if(p.cut)d=max(d,-e)+max(k-abs(d+e),0)**2/(4*k);else d=min(e,d)-max(k-abs(d-e),0)**2/(4*k);}return d;};}
function weights(parts,sharp=.02){return (x,y,z)=>{const w={};for(const p of parts){if(p.cut)continue;let e=p.f(abs(x),y,z);if(p.clip)e=max(e,p.clip(abs(x),y,z));const k=exp(-max(0,e)/sharp);if(k<.003)continue;const b=x<0?right(p.bone):p.bone;w[b]=(w[b]||0)+k;}
  const l=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),s=l.reduce((a,b)=>a+b[1],0)||1;return l.length?l.map(([i,k])=>[+i,k/s]):[[1,1]];};}
const body=union(flesh), bodyW=weights(flesh);
const shade=(f,p,n)=>1-.62*clamp([.03,.08,.16].reduce((q,r)=>q+clamp(1-f(...add(p,n,r))/r),0)/2.1);
function skin([x,y,z],n){
  const a=abs(x),v=noise(13*a,20*y,13*z)-.45; let c=C(pal.fur,pal.dark,S(-.02,-.13,z+.03*v)*.75);
  c=C(c,pal.belly,S(.10,.03,a+.03*v)*S(.02,.10,z)*S(1.16,1.05,y)*.9);
  if(y>1.2){ c=C(pal.fur,pal.dark,S(1.42,1.50,y+.04*v)*.7); c=C(c,pal.belly,S(1.37,1.325,y-.10*max(0,z-.2)+.02*v)*S(.06,.16,z)); c=C(c,pal.belly,S(.016,.006,abs(y-1.452-.10*(a-.07)))*S(.03,.05,a)*S(.13,.09,a)*S(.12,.16,z)*.75);
    c=C(c,pal.dark,S(.055,.028,hypot(a-.082,(y-1.392)*1.5))*S(.15,.18,z)); c=C(c,pal.dark,S(.03,.008,a)*S(1.36,1.40,y)*S(.13,.2,z)*.6); }
  if(a>.24&&y<1.05)c=C(c,pal.dark,S(.88,.72,y)*.8); if(y<.45)c=C(c,pal.dark,S(.34,.10,y)*.85);
  return c.map(e=>e*(.98+.26*v)*shade(allF,[x,y,z],n)*(1-.2*S(-.05,-1,n[1])));
}
// ---- 甲。按骨分配，隨身體彎曲
const over=(bone,c,r,k,clip,tilt=0)=>({...egg(bone,c,r,k,tilt),clip}), tube=(bone,a,ra,b,rb,k,clip,wide=1)=>({...cone(bone,a,ra,b,rb,k,wide),clip});
const guard=[over(8,[.245,1.115,.0],[.150,.128,.140],.008,(x,y,z)=>1.045-y+.30*(x-.24)), over(8,[.282,1.040,-.002],[.132,.11,.125],.006,(x,y,z)=>max(.965-y+.3*(x-.27),y-1.085)),
  tube(9,[.336,.85,-.012],.092,[.385,.715,.06],.076,.01,(x,y,z)=>max(y-.865,.70-y)), tube(15,[.135,.375,.055],.080,[.140,.15,-.015],.064,.01,(x,y,z)=>max(y-.40,.135-y)), over(15,[.134,.40,.075],[.074,.070,.068],.01,(x,y,z)=>.04-z)];
const vest=lord?guard:boss?[
  over(1,[0,1.0,.004],[.222,.20,.182],.012,(x,y,z)=>max(y-1.145+.5*max(0,.10-x)*(z>0?1:.4),.835-y)), over(0,[0,.80,.008],[.185,.15,.165],.012,(x,y,z)=>max(y-.875,.70-y+.22*x)),
  over(8,[.245,1.115,.0],[.135,.115,.130],.008,(x,y,z)=>1.045-y+.30*(x-.24)), over(8,[.275,1.045,-.002],[.118,.10,.115],.006,(x,y,z)=>max(.975-y+.3*(x-.27),y-1.085)), 
  tube(9,[.336,.85,-.012],.074,[.385,.715,.06],.064,.01,(x,y,z)=>max(y-.865,.70-y)), tube(15,[.135,.375,.055],.078,[.140,.15,-.015],.062,.01,(x,y,z)=>max(y-.40,.135-y)), over(15,[.134,.40,.075],[.074,.070,.068],.01,(x,y,z)=>.04-z),
  tube(14,[.112,.64,.012],.128,[.128,.47,.045],.098,.01,(x,y,z)=>max(y-.70,.47-y)),
  over(3,[0,1.388,.072],[.186,.178,.190],.01,(x,y,z)=>max(1.285-y+.5*max(0,z-.05),-(hypot((x-.082)*.62,(y-1.392)*1.5)-.036)*(z>.1?1:-1))),
  tube(3,[0,1.375,.20],.098,[0,1.335,.36],.052,.02,(x,y,z)=>max(1.322-y-.02*(z-.2),-(hypot((x-.082)*.62,(y-1.392)*1.5)-.036))),
]:[
  over(1,[0,1.0,.002],[.206,.19,.166],.02,(x,y,z)=>max(y-1.115+.75*max(0,.09-x)*(z>0?1:.35),.80-y)), over(0,[0,.80,.004],[.172,.15,.15],.02,(x,y,z)=>max(y-.86,.70-y)),
  tube(9,[.336,.85,-.012],.066,[.387,.715,.062],.056,.01,(x,y,z)=>max(y-.86,.712-y)), tube(15,[.135,.34,.05],.066,[.140,.15,-.015],.054,.01,(x,y,z)=>max(y-.33-.05*sin(x*40+z*50),.14-y)),
  over(3,[0,1.405,.066],[.172,.158,.172],.01,(x,y,z)=>1.432-y+.10*(z-.07)),
];
const armour=union(vest), armourW=weights(vest,.012);
const allF=(x,y,z)=>min(body(x,y,z),armour(x,y,z));
function plate([x,y,z],n){
  const a=abs(x),v=noise(17*x,17*y,17*z)-.45,w=armourW(x,y,z)[0][0]; let c,g=1;
  const metal=()=>{let m=C(iron,steel,S(-.5,.6,n[1]+.5*n[2]));m=C(m,light,S(.45,.95,n[1]*.7+n[2]*.45));return C(m,iron,S(.5,.8,noise(9*x+4,9*y,9*z))*.5);};
  if(boss||lord){ c=metal();
    if(w===1){ const trim=S(.016,.007,abs(y-1.135+.5*max(0,.10-a)*(z>0?1:.4)))+S(.013,.006,abs(y-.85)); c=C(c,gold,clamp(trim)); c=C(c,iron,S(.010,.003,a)*S(0,.05,z)*.8); const d=abs(a*1.2)+abs(y-1.0); if(z>0)c=C(c,gold,S(.062,.056,d)),c=C(c,red,S(.044,.039,d)); }
    if(w===8||w===11){ const e=y-1.045-.30*(a-.24),q=y-.975-.3*(a-.27); c=C(c,gold,S(.017,.008,min(abs(e),abs(q)))); }
    if(w===3){ c=C(c,gold,S(.014,.006,abs(hypot((a-.082)*.62,(y-1.392)*1.5)-.047))*S(.08,.12,z)); c=C(c,gold,S(.013,.006,a)*S(1.40,1.44,y)); c=C(c,iron,z>.24&&y<1.375&&abs((z*24)%1-.5)<.17?.85:0); c=C(c,gold,S(.012,.005,abs(y-1.292-.5*max(0,z-.05)))*(z<.12?1:0)); }
    if(w===0||w===14||w===17)c=C(c,gold,S(.012,.005,abs(y-.49))+S(.014,.006,abs(y-.71+.22*a)));
    if(w===15||w===18)c=C(c,gold,S(.012,.005,abs(y-.155))+S(.012,.005,abs(y-.385)));
  } else if(w===3){ c=metal(); c=C(c,strap,S(.028,.02,abs(y-1.445-.10*(z-.07)+.0)-.0)); c=C(c,iron,S(.014,.006,a)); if(abs(y-1.445-.10*(z-.07))<.012&&(Math.atan2(x,z-.06)*5/PI+10)%1<.22)c=gold; }
  else { c=C(leather,strap,.55*S(.5,.75,noise(8*x,8*y,8*z))); g=.25; c=C(c,strap,S(.012,.005,abs(y-1.105+.75*max(0,.09-a)*(z>0?1:.35)))*.9); if(z>0&&w<=1){ c=C(c,strap,S(.007,.003,a)); if(a<.055&&y>.86&&y<1.05){ const q=(y*22)%1; c=C(c,cloth,S(.12,.06,abs(q-.5-(a-.02)*5*(x>0?1:-1)))*.95); } } if(y<.76)c=C(c,strap,S(.02,.01,abs(((Math.atan2(x,z)*6/PI+20)%1)-.5)-.43+.0)*.0); if(w===15||w===18||w===9||w===12)c=C(cloth,strap,S(.30,.18,abs(((y*26+x*3)%1)-.5))*.75); }
  return {c:c.map(e=>e*(.97+.22*v)*shade(allF,[x,y,z],n)*(1-.22*S(-.05,-1,n[1]))),g};
}
// ---- 零件
const hue=(...stops)=>t=>{const q=clamp(t)*(stops.length-1),i=min(stops.length-2,Math.floor(q));return C(stops[i],stops[i+1],q-i);};
function ball(o,c,r,col,w,info=matte,m=8,n=5,spin=0){loft(o,Array.from({length:n+1},(_,i)=>{const t=(i/n-.5)*(PI-.05);return ring(m,a=>{const x=cos(a)*cos(t)*r[0],y=sin(t)*r[1],z=sin(a)*cos(t)*r[2];return add(c,[x*cos(spin)+z*sin(spin),y,z*cos(spin)-x*sin(spin)]);});}),()=>col,w,info,false);}
// 沿 a→b 的柱。r 可為每段的半徑
function pole(o,a,b,rs,n,col,w,info=matte){const d=unit(add(b,a,-1)),u=unit(cross(d,abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u),l=hypot(...add(b,a,-1));loft(o,rs.map(([t,r,s=r])=>ring(n,k=>add(add(add(a,d,t*l),u,cos(k)*r),v,sin(k)*s))),typeof col==='function'?col:()=>col,w,info);}
// 平放的厚片：outline 為 [y, z]，中間厚、刃口薄
function slab(o,line,x0,thick,col,w,info,mid){const n=line.length,c=mid,pts=line.map(([y,z])=>[y,z]);for(const s of [1,-1]){const m=o.vertex([x0+s*thick,c[0],c[1]],[s,0,0],col(0),w,info(0));const id=pts.map(([y,z,e=0],i)=>{const q=line[i][2]??0;return o.vertex([x0+s*thick*(1-q),y,z],unit([s,(y-c[0])*q*3,(z-c[1])*q*3]),col(q),w,info(q));});for(let i=0;i<n;i++){const a=id[i],b=id[(i+1)%n];const pa=pts[i],pb=pts[(i+1)%n],k=(pa[0]-c[0])*(pb[1]-c[1])-(pa[1]-c[1])*(pb[0]-c[0]);(k*s>0)?o.index.push(m,a,b):o.index.push(m,b,a);}}
  for(let i=0;i<n;i++){const p=line[i],q=line[(i+1)%n],e=(p[2]??0)>.9&&(q[2]??0)>.9;if(e)continue;const N=unit([0,(p[0]+q[0])/2-c[0],(p[1]+q[1])/2-c[1]]),ta=thick*(1-(p[2]??0)),tb=thick*(1-(q[2]??0)),A=o.vertex([x0-ta,p[0],p[1]],N,col(.2),w,info(0)),B=o.vertex([x0+ta,p[0],p[1]],N,col(.2),w,info(0)),D=o.vertex([x0-tb,q[0],q[1]],N,col(.2),w,info(0)),E=o.vertex([x0+tb,q[0],q[1]],N,col(.2),w,info(0));o.index.push(A,B,E,A,E,D,A,E,B,A,D,E);}}
// 布：左右和上下的格，雙面
function sheet(o,nu,nv,fn,col,w,info=matte){const id=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,p=fn(u,v),e=.01,n=unit(cross(add(fn(min(1,u+e),v),fn(max(0,u-e),v),-1),add(fn(u,min(1,v+e)),fn(u,max(0,v-e)),-1)));id.push(o.vertex(p,n,col(u,v),w(u,v),info));}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=id[j*(nu+1)+i],b=id[j*(nu+1)+i+1],c=id[(j+1)*(nu+1)+i],d=id[(j+1)*(nu+1)+i+1];o.index.push(a,b,d,a,d,c,a,d,b,a,c,d);}}

function head(o,near){
  const H=[[3,1]],K=[[4,1]];
  // 下頜和牙
  const row=(rows,col,w,info=matte)=>loft(o,rows.map(([z,y,rx,ry])=>ring(near?12:6,a=>[rx*cos(a),y+ry*sin(a),z])),col,w,info);
  row([[.12,1.272,.066,.028],[.20,1.258,.062,.026],[.29,1.262,.044,.021],[.335,1.270,.030,.016],[.347,1.276,.010,.006]],(t,p,n)=>C(C(pal.belly,pal.fur,S(.3,-.4,n[1])*.4),mouth,S(.1,.6,n[1])),K,fur);
  row([[.14,1.292,.058,.018],[.25,1.292,.048,.012],[.325,1.297,.030,.008]],()=>mouth,H);
  ball(o,[0,1.281,.245],[.028,.010,.062],gum,K,gloss,6,4);
  ball(o,[0,1.347,.372],[.028,.021,.018],pal.nose,H,gloss,near?9:6,5);
  for(const s of [-1,1]){
    const eye=(x,y,z,r,c,i,n=8)=>ball(o,[s*x,y,z],r,c,H,i,near?n:6,near?5:3,s*.42);
    eye(.080,1.392,.186,[.040,.024,.016],pal.nose,matte); eye(.082,1.392,.193,[.031,.018,.013],eyeC,[1,0,.9,0]);
    if(near){eye(.081,1.391,.2045,[.007,.0165,.004],pupil,gloss,6);eye(.090,1.399,.206,[.005,.005,.003],gleam,[1,0,1,0],5);
      if(!boss)pole(o,[s*.030,1.412,.222],[s*.128,1.432,.172],[[0,.008],[.4,.014],[1,.005]],6,pal.dark,H,fur); }
    for(const [x,z,l,r] of [[.040,.322,.046,.0115],[.052,.27,.024,.008],[.056,.24,.021,.008]])horn(o,[[s*x,1.305,z],[s*(x+.004),1.302-l*.5,z+.003],[s*x,1.302-l,z-.004]],r,near?6:4,near?3:1,()=>bone,H);
    horn(o,[[s*.034,1.270,.318],[s*.040,1.293,.324],[s*.041,1.316,.320]],.0095,near?6:4,near?3:1,()=>bone,K);
    // 大耳，內側淺色，尖端缺一角
    const b=s>0?6:7,W=[[b,1]],rows=boss?[[0,.050],[.3,.058],[.62,.043],[.88,.018],[1,.002]]:[[0,.058],[.28,.074],[.58,.058],[.84,.027],[1,.002]],L=boss?.215:.265;
    const ear=rows.map(([t,r])=>{const c=[s*(.118+.62*L*t),1.440+.80*L*t-.10*t*t,.045-.05*t];return [[-1,0],[-.86,.42],[-.55,.42],[0,.10],[.55,.36],[.86,.42],[1,0],[.6,-.5],[0,-.66],[-.6,-.5]].map(([a,k])=>add(add(c,[s*.72,-.60,.0],a*r),[s*.10,0,1],k*r*.72));});
    loft(o,ear,(t,p,n,k)=>k>=2&&k<=4?C(pal.skin,pal.dark,S(.5,1,t)*.7):C(pal.fur,pal.dark,S(.25,.95,t)),W,fur);
    const rnd=seeded(31+s);
    if(near&&!boss)for(let i=0;i<7;i++)lock(o,[s*(.118+.012*(i%2)),1.40-.030*i,.085-.012*i],[s*(.55-.05*i),-.55-.09*i,-.42],[s,0,.2],{long:.075+.03*rnd(),wide:.026,lift:.16,bend:-.2,root:pal.fur,tip:pal.belly,w:H,sway:0,under:true,steps:2});
  }
  if(!boss)for(let i=0;i<(near?9:4);i++){const q=i/(near?8:3);lock(o,[0,1.33-.20*q,-.075-.02*q],[.35*sin(i*2.4),-.55-.3*q,-1],[0,.4,-1],{long:.12-.03*q,wide:.040,lift:.2,bend:-.2,root:pal.dark,tip:pal.fur,w:q<.4?H:[[2,1]],sway:0,under:true,steps:2});}
}
function crown(o,near){
  const H=[[3,1]],n=near?20:10;
  loft(o,[[1.455,.158,.150],[1.452,.170,.162],[1.500,.172,.163],[1.505,.158,.150]].map(([y,a,b])=>ring(n,k=>[a*sin(k),y+.018*cos(k),.055+b*cos(k)])),()=>C(iron,steel,.35),H,gloss,false);
  for(let i=0;i<(near?9:5);i++){const a=i*TAU/(near?9:5),q=[.165*sin(a),1.495+.018*cos(a),.055+.156*cos(a)],up=i?.085:.15;horn(o,[q,add(q,[.035*sin(a),up*.5,.035*cos(a)]),add(q,[.045*sin(a),up,.045*cos(a)])],i?.018:.027,near?6:4,near?3:1,()=>i%3?steel:gold,H);}
  if(near)ball(o,[0,1.500,.222],[.022,.028,.012],red,H,[.35,0,1,0],8,5);
  // 頸上一圈鬃毛
  for(let j=0;j<(near?3:1);j++)for(let i=0;i<(near?18:9);i++){const a=i*TAU/(near?18:9)+j*.18,s=sin(a),c=cos(a);if(c>.72)continue;lock(o,[.150*s,1.255-.055*j,.035+.135*c],[s*.8,-.55-.12*j,c*.8-.15],[s,.3,c],{long:.17+.03*(i%3)-.02*j,wide:.062,lift:.25,bend:-.28,root:pal.dark,tip:C(pal.fur,pal.dark,.2*(i%2)),w:[[2,.6],[1,.4]],sway:0,under:true,steps:near?3:2});}
  // 上翹的獠牙
  for(const s of [-1,1])horn(o,[[s*.050,1.262,.300],[s*.078,1.300,.325],[s*.076,1.372,.318]],.0175,near?8:5,near?5:2,t=>C(bone,cloth,S(.5,0,t)*.4),[[4,1]]);
  // 臉上一道舊疤
  if(near)pole(o,[.052,1.455,.205],[.108,1.335,.200],[[0,.003],[.5,.007],[1,.003]],5,pal.skin,H);
}
function regalia(o,near){
  // 雙肩的尖刺、獸骨項圈、破披風
  for(const s of [-1,1])for(let i=0;i<(near?4:2);i++){const a=-.9+.6*i,b=[[s>0?8:11,1]],q=[s*(.275+.03*i),1.225-.030*i,.085*sin(a)+.02];horn(o,[q,add(q,[s*.045,.06,.03*sin(a)]),add(q,[s*.060,.135-.015*i,.05*sin(a)])],.024,near?7:4,near?3:1,t=>C(bone,strap,S(.4,0,t)*.6),b);}
  // 一條繩串着三枚爪和幾顆骨珠
  const cord=q=>{const a=(q-.5)*2.9;return [.200*sin(a),1.150-.115*cos(a)**2,.02+.200*cos(a)];},n=near?14:6;
  loft(o,Array.from({length:n+1},(_,i)=>{const c=cord(i/n);return ring(near?5:3,k=>add(c,[0,.009*cos(k),.009*sin(k)]));}),()=>strap,[[1,1]],semi,false);
  for(const [q,l] of [[.36,.055],[.5,.080],[.64,.055]]){const c=cord(q);horn(o,[c,add(c,[0,-l*.5,.014]),add(c,[0,-l,.004])],.014,near?7:4,near?3:1,()=>bone,[[1,1]]);}
  if(near)for(const q of [.29,.43,.57,.71])ball(o,cord(q),[.016,.016,.014],gold,[[1,1]],gloss,6,4);
  sheet(o,near?10:4,near?10:4,(u,v)=>{const a=(u-.5)*2.5,r=.235+.13*v,rag=v>.9?.09*abs(((u*6.3)%1)-.5)+.05*(sin(u*31)>.3):0;return [r*1.10*sin(a),1.165-.82*v+rag,-(.19+.15*v)*cos(a)-.03-.03*sin(u*17)*v];},(u,v)=>C(C(red,redDark,S(.05,.9,v)),gold,v<.05?.8:0).map(e=>e*(.66+.34*abs(sin(u*17)))),(u,v)=>[[1,1-.6*v],[0,.6*v]]);
}
function wear(o,near){
  const n=near?12:7, P=[[0,1]], CH=[[1,1]];
  // 皮帶和扣
  const belt=(y,rx,rz,hgt,t,col,w,info)=>loft(o,[[-1,0],[-1,1],[1,1],[1,0]].map(([a,b])=>ring(near?22:10,k=>[(rx+b*t)*sin(k),y+a*hgt,(rz+b*t)*cos(k)+.006])),()=>col,w,info,false);
  belt(lord?.765:boss?.865:.845,lord?.226:boss?.180:.166,lord?.222:boss?.160:.146,lord?.034:.024,.016,strap,[[0,.6],[1,.4]],semi);
  const by=lord?.765:boss?.865:.845,bz=lord?.250:boss?.186:.172; pole(o,[0,by,bz-.02],[0,by,bz+.012],[[0,.038,.034],[.7,.040,.036],[1,.030,.026]],near?10:6,gold,[[0,.6],[1,.4]],gloss);
  // 前後的布，兩側的皮片
  const flap=(sgn,wd,len,top,bot)=>sheet(o,near?4:2,near?5:2,(u,v)=>{const x=(u-.5)*wd*(1-.12*v);return [x,.80-len*v-.022*abs(((u*3)%1)-.5)*(v>.95?2:0),sgn*((lord?.232:boss?.176:.160)+.028*sin(v*2.4)+.012*sin(u*9)-.6*x*x)];},(u,v)=>C(C(top,bot,S(.35,1,v)),gold,(boss||lord)&&(u<.13||u>.87||v>.93)?.95:0).map(e=>e*(1-.35*S(.16,0,v))),(u,v)=>[[0,1]]);
  flap(1,lord?.24:boss?.20:.19,boss||lord?.40:.27,boss||lord?red:cloth,boss||lord?redDark:strap); flap(-1,lord?.26:boss?.22:.20,boss||lord?.42:.25,boss||lord?red:cloth,boss||lord?redDark:strap);
  if(!boss&&!lord)for(let i=0;i<(near?8:4);i++){const a=(i<(near?4:2)?1:-1)*(.62+(i%(near?4:2))*(near?.42:.7)),s=a>0?1:-1;const c=[.166*sin(a),.795,.148*cos(a)];sheet(o,1,2,(u,v)=>[c[0]*(1+.17*v)+cos(a)*(u-.5)*.088,c[1]-.155*v,c[2]*(1+.17*v)-sin(a)*(u-.5)*.088],(u,v)=>C(leather,strap,.3+.6*v),()=>[[0,.72],[s>0?14:17,.28]],semi);}
  if(lord){crown(o,near);regalia(o,near);}
  else if(!boss){
    // 右肩的鐵片、斜背的皮帶、腰包、骨鏈
    loft(o,[[0,.0],[.16,.052],[.5,.088],[.85,.112],[1,.122],[.94,.112]].map(([t,r])=>ring(n,k=>[-.250-.062*t+r*.62*cos(k)*.9,1.158-.085*t+.40*r*cos(k),.002+r*sin(k)])),t=>C(light,iron,S(.1,.9,t)),[[11,.65],[1,.35]],gloss,false);
    for(let i=0;i<3;i++)horn(o,[[-.262-.012*i,1.15-.004*i,-.055+.055*i],[-.300-.012*i,1.20,-.060+.058*i],[-.310-.012*i,1.235,-.064+.062*i]],.017,near?6:4,near?3:1,()=>bone,[[11,.65],[1,.35]]);
    sheet(o,1,near?12:6,(u,v)=>{const a=mix(-2.35,.95,v),r=1.06;return [.196*r*sin(a)+.0,1.115-.255*v+(u-.5)*.052,.160*r*cos(a)+.004];},()=>strap,()=>CH,semi);
    ball(o,[.165,.775,.075],[.046,.056,.040],leather,P,semi,near?9:6,5); ball(o,[.170,.800,.082],[.048,.030,.042],strap,P,semi,near?9:6,4);
    if(near)for(let i=0;i<9;i++){const a=(i/8-.5)*2;ball(o,[.115*sin(a*1.5),1.115-.075*cos(a*1.57),.128+.035*cos(a*1.5)],[.013,.018,.012],i===4?gold:bone,CH,semi,6,4);}
  } else {
    // 盔頂的紅纓和雙角
    for(const s of [-1,1])horn(o,[[s*.135,1.475,.05],[s*.215,1.540,.055],[s*.245,1.640,.085],[s*.215,1.725,.120]],.036,near?9:5,near?7:3,t=>C(bone,strap,S(.35,1,t)*.8),[[3,1]]);
    for(let i=0;i<(near?13:6);i++){const q=i/(near?12:5),a=-.45+2.35*q;lock(o,[0,1.392+.182*cos(a),.072-.188*sin(a)],[.16*sin(i*2.2),cos(a)*.62,-sin(a)*.6-.75],[0,cos(a),-sin(a)],{long:.17-.03*q,wide:.036,lift:.30,bend:-.42,root:redDark,tip:red,w:[[3,1]],sway:0,under:true,steps:near?3:2});}
    if(near)for(const s of [-1,1])for(let i=0;i<4;i++)ball(o,[s*(.215+.052*sin(i)),1.150-.02*i,-.07+.045*i],[.010,.010,.010],gold,[[s>0?8:11,1]],gloss,5,3);
    // 短披風
    sheet(o,near?6:3,near?7:3,(u,v)=>{const a=(u-.5)*2.3,r=.205+.085*v;return [r*1.06*sin(a),1.13-.56*v-.035*(((u*5)%1)>.5?v:0),-(.178+.10*v)*cos(a)-.02];},(u,v)=>C(C(red,redDark,S(.1,.95,v)),gold,v<.07?.8:0).map(e=>e*(.72+.28*abs(sin(u*15)))),(u,v)=>[[1,1-.45*v],[0,.45*v]]);
  }
  // 指、趾和爪
  for(const s of [-1,1]){const w=[[s>0?10:13,1]],[x,y,z]=J[10];
    for(let i=0;i<4;i++){const f=y+.032-.021*i;if(near)pole(o,[s*(x+.036),f,z-.012],[s*(x+.012),f-.004,z+.056],[[0,.016],[.55,.0165],[1,.011]],6,C(pal.dark,pal.fur,.35),w,fur);horn(o,[[s*(x+.008),f-.003,z+.054],[s*(x-.018),f-.006,z+.052],[s*(x-.034),f-.012,z+.040]],.0085,near?5:3,near?2:1,()=>pal.nose,w);}
    const q=[[s>0?16:19,1]];for(let i=-1;i<=1;i++){const cx=s*.145+i*.036,cz=.140-.012*abs(i);if(near)ball(o,[cx,.034,cz],[.024,.030,.036],C(pal.dark,pal.fur,.3),q,fur,7,4);horn(o,[[cx,.036,cz+.022],[cx,.030,cz+.050],[cx,.008,cz+.066]],.011,near?5:3,near?3:1,()=>pal.nose,q);}}
  // 尾
  const T=[[0,.735,-.10],[0,.705,-.205],[.01,.63,-.30],[.03,.57,-.395],[.035,.575,-.47]],rows=near?9:4;
  loft(o,Array.from({length:rows+1},(_,i)=>{const t=i/rows,c=curve(T,t),d=unit(add(curve(T,min(1,t+.04)),curve(T,max(0,t-.04)),-1)),u=unit(cross(d,[1,0,0])),r=mix(.044,.012,t**.8);return ring(near?8:5,a=>add(add(c,[1,0,0],cos(a)*r),u,sin(a)*r));}),t=>C(pal.fur,pal.dark,t),[[5,1]],fur);
}
function arms(o,near){
  const [gx,gy,gz]=J[20],W=[[20,1]],hot=q=>[0,q>.5?1:.25*q,1,0],at=(y,z=0)=>[gx,gy+y,gz+z];
  const steelC=q=>q>.9?edge:q>.4?light:C(iron,steel,.6);
  if(boss){
    pole(o,at(-.62),at(1.0),[[0,.019],[.02,.023],[.98,.021],[1,.012]],near?9:5,wood,W,semi); ball(o,at(-.64),[.032,.045,.032],gold,W,gloss,near?8:5,4);
    for(const y of [-.08,.42])pole(o,at(y-.055),at(y+.055),[[0,.026],[.5,.027],[1,.026]],near?9:5,redDark,W); for(const y of [.62,.985])pole(o,at(y-.018),at(y+.018),[[0,.034],[.5,.038],[1,.034]],near?9:5,gold,W,gloss);
    // 斧刃、背鉤、槍尖
    slab(o,[[.70,.02],[.665,.12,.4],[.575,.215,1],[.665,.265,1],[.785,.285,1],[.905,.265,1],[.990,.210,1],[.905,.12,.4],[.870,.02]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.020,steelC,W,hot,[gy+.785,gz+.09]);
    slab(o,[[.72,-.02],[.735,-.09,.3],[.665,-.195,1],[.785,-.165,1],[.845,-.085,.4],[.85,-.02]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.018,steelC,W,hot,[gy+.785,gz-.06]);
    slab(o,[[1.0,-.028],[1.07,-.052,.8],[1.34,0,1],[1.07,.052,.8],[1.0,.028]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.017,steelC,W,hot,[gy+1.08,gz]);
    for(let i=0;i<(near?6:3);i++){const a=i/(near?6:3)*TAU;lock(o,at(.60),[cos(a)*.35,-1,sin(a)*.35],[cos(a),0,sin(a)],{long:.17,wide:.026,lift:.1,bend:.1,root:red,tip:redDark,w:W,sway:0,under:true,steps:2});}
  } else if(lord){
    pole(o,at(-.24),at(.66),[[0,.026],[.1,.022],[.5,.020],[.9,.024],[1,.028]],near?9:5,t=>C(bone,cloth,.35+.4*noise(t*30,2,1)),W,semi); ball(o,at(-.25),[.036,.030,.036],bone,W,semi,near?8:5,4); pole(o,at(-.08),at(.09),[[0,.028],[.5,.030],[1,.028]],near?8:5,redDark,W);
    for(const y of [.40,.60])pole(o,at(y-.014),at(y+.014),[[0,.034],[1,.034]],near?8:5,gold,W,gloss);
    slab(o,[[.44,.018],[.395,.10,.4],[.265,.20,1],[.33,.262,1],[.44,.296,1],[.55,.298,1],[.585,.262,.7],[.625,.286,1],[.735,.225,1],[.625,.11,.4],[.575,.018]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.028,steelC,W,hot,[gy+.51,gz+.10]);
    slab(o,[[.45,-.018],[.455,-.10,.4],[.36,-.20,1],[.51,-.165,1],[.645,-.215,1],[.57,-.10,.4],[.565,-.018]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.026,steelC,W,hot,[gy+.51,gz-.06]);
    const [sx,sy,sz]=J[21],V=[[21,1]],zc=sz+.075,disc=(r,z)=>ring(near?22:10,a=>[sx+r*cos(a),sy+r*sin(a),zc+z]);
    loft(o,[disc(.002,.036),disc(.09,.030),disc(.18,.008),disc(.215,-.014)],(t,p)=>C(C(leather,cloth,.6*noise(p[0]*26,p[1]*26,3)),redDark,S(.012,.004,abs(hypot(p[0]-sx,p[1]-sy)-.135))),V,semi,false);
    loft(o,[disc(.204,.002),disc(.212,.016),disc(.236,.004),disc(.238,-.020),disc(.212,-.028)],t=>C(light,iron,S(0,.8,t)),V,gloss,false); loft(o,[disc(.213,-.026),disc(.10,-.031),disc(.002,-.034)],()=>strap,V,matte,false);
    for(let i=0;i<(near?6:3);i++){const a=i*TAU/(near?6:3)+.3;horn(o,[[sx+.14*cos(a),sy+.14*sin(a),zc+.018],[sx+.145*cos(a),sy+.145*sin(a),zc+.055],[sx+.15*cos(a),sy+.15*sin(a),zc+.085]],.016,near?6:4,near?2:1,()=>bone,V);}
    horn(o,[[sx,sy,zc+.028],[sx,sy,zc+.09],[sx,sy,zc+.150]],.036,near?9:5,near?3:1,()=>steel,V);
    // 長刀：微彎，刃口在 +Z。鍔在 .10
    const K=[[22,1]],bend=y=>-.115*((y-.1)/1.35)**2,m2=near?9:4; pole(o,at(-.36),at(.09),[[0,.022],[.5,.020],[1,.022]],near?8:5,t=>((t*9)%1)<.5?redDark:strap,K,semi); ball(o,at(-.37),[.028,.020,.028],gold,K,gloss,near?8:5,4);
    loft(o,[disc2(.012,.085),disc2(.058,.088),disc2(.060,.104),disc2(.012,.108)],()=>gold,K,gloss,false);
    function disc2(r,y){return ring(near?12:6,a=>[gx+r*cos(a),gy+y,gz+1.25*r*sin(a)]);}
    // 逐段做成薄片，彎的刀身才不會折疊
    for(let i=0;i<m2;i++){const a=.10+1.30*i/m2,b=.10+1.30*(i+1)/m2,A=[gy+a,gz+bend(a)],B=[gy+b,gz+bend(b)],w0=.040-.010*i/m2,w1=.040-.010*(i+1)/m2;
      for(const s of [1,-1]){const v=(y,z,e,c)=>o.vertex([gx+s*e,y,z],unit([s,0,c]),e?C(steel,light,.45):edge,K,[0,e?.35:1,1,0]),q=[v(A[0],A[1]-.022,.011,-.2),v(A[0],A[1]+.006,.012,.2),v(A[0],A[1]+w0,.0008,.5),v(B[0],B[1]-.022,.011,-.2),v(B[0],B[1]+.006,.012,.2),v(B[0],B[1]+w1,.0008,.5)];
        for(const [i0,i1,i2] of [[0,1,4],[0,4,3],[1,2,5],[1,5,4]])s>0?o.index.push(q[i0],q[i2],q[i1]):o.index.push(q[i0],q[i1],q[i2]);}
      const u=[[-.011,A],[.011,A],[.011,B],[-.011,B]].map(([e,P])=>o.vertex([gx+e,P[0],P[1]-.022],[0,0,-1],iron,K,gloss)); o.index.push(u[0],u[2],u[1],u[0],u[3],u[2]);}
    { const y=1.40,A=[gy+y,gz+bend(y)],T=[gx,gy+1.53,gz+bend(1.53)-.012]; for(const s of [1,-1]){const n=[s,.2,.2],q=[[gx+s*.011,A[0],A[1]-.022],[gx,A[0],A[1]+.030],T].map(p=>o.vertex(p,unit(n),C(steel,light,.6),K,[0,.5,1,0]));s>0?o.index.push(q[0],q[2],q[1]):o.index.push(q[0],q[1],q[2]);} }
  } else {
    pole(o,at(-.15),at(.50),[[0,.018],[.05,.022],[.7,.018],[1,.021]],near?8:5,(t)=>C(wood,strap,S(.3,.1,t)*.6),W,semi); pole(o,at(-.05),at(.055),[[0,.024],[.5,.025],[1,.024]],near?8:5,strap,W);
    slab(o,[[.365,.015],[.340,.085,.4],[.245,.155,1],[.300,.196,1],[.395,.215,1],[.455,.203,1],[.462,.178,.7],[.488,.194,1],[.540,.168,1],[.480,.085,.4],[.470,.015]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.020,steelC,W,hot,[gy+.415,gz+.075]);
    slab(o,[[.375,-.015],[.385,-.075,.5],[.36,-.135,1],[.440,-.080,.5],[.465,-.015]].map(([y,z,q])=>[gy+y,gz+z,q]),gx,.018,steelC,W,hot,[gy+.42,gz-.04]);
    if(near)for(const y of [.35,.485])pole(o,at(y-.008),at(y+.008),[[0,.027],[1,.027]],8,strap,W);
    // 圓盾：木板、鐵邊、中央的凸釘，三道爪痕
    const [sx,sy,sz]=J[21],V=[[21,1]],zc=sz+.075,disc=(r,z,b=0)=>ring(near?20:10,a=>[sx+r*cos(a),sy+r*sin(a),zc+z+b]);
    loft(o,[disc(.002,.030),disc(.08,.026),disc(.165,.008),disc(.205,-.012)],(t,p)=>{const k=(p[0]-sx)*16;return C(C(wood,cloth,.45*noise(p[0]*40,p[1]*5,2)),strap,abs(((k%1)+1)%1-.5)>.42?.8:0);},V,semi,false);
    loft(o,[disc(.196,.002),disc(.202,.013),disc(.220,.004),disc(.222,-.018),disc(.200,-.024)],(t)=>C(light,iron,S(0,.8,t)),V,gloss,false); loft(o,[disc(.201,-.022),disc(.10,-.027),disc(.002,-.030)],(t,p)=>C(C(wood,strap,.35),strap,abs(((((p[0]-sx)*16)%1)+1)%1-.5)>.42?.9:.3*noise(p[0]*40,p[1]*5,7)),V,matte,false);
    loft(o,[disc(.062,.022),disc(.056,.036),disc(.034,.056),disc(.003,.064)],(t)=>C(iron,light,S(.1,.8,t)),V,gloss,false);
    if(near)for(let i=0;i<8;i++){const a=i*TAU/8;ball(o,[sx+.208*cos(a),sy+.208*sin(a),zc+.008],[.009,.009,.007],gold,V,gloss,5,3);}
  }
}
// ---- 合成兩級
const rawA=nets([-.50,-.03,-.24],[.50,1.60,.43],.0125,(x,y,z)=>body(x,y,z)+.006*(noise(34*x,26*y,34*z)-.5)), rawB=nets([-.50,.08,-.26],[.50,1.60,.44],boss||lord?.0108:.0115,armour);
console.log('raw',rawA.index.length/3,rawB.index.length/3);
const files=[[lord?4600:2700,lord?2600:boss?3300:2100],[lord?900:620,lord?700:boss?760:480]].map(([na,nb],k)=>{
  const o=basket();
  const layer=(raw,count,field,fn)=>{const m=simplify(raw.pos,raw.index,count,(x,y,z)=>y>1.24&&z>0?4:abs(x)>.34?2:1),base=o.pos.length/3;for(let i=0;i<m.pos.length;i+=3){const p=m.pos.slice(i,i+3),n=slope(field,...p,k?.016:.008);fn(p,n);}for(const i of m.index)o.index.push(i+base);};
  layer(rawA,na,body,(p,n)=>o.vertex(p,n,skin(p,n),bodyW(...p),fur));
  layer(rawB,nb,armour,(p,n)=>{const {c,g}=plate(p,n);o.vertex(p,n,c,armourW(...p),[0,0,g,0]);});
  head(o,!k);wear(o,!k);arms(o,!k);return o;
});
save(kind,files);
