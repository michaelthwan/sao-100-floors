// 開發用演練場。只保留本次戰鬥的資料，不開遊戲存檔。human_reviewed: false
import * as T from 'three';
import { createKit } from '../kit.js?v=5';
import { createLight } from '../light.js?v=5';
import { createFilm } from '../film.js?v=8';
import { createTerrain } from '../terrain.js?v=5';
import { createHero } from './hero.js?v=25';
import { createFollow } from './follow.js?v=24';
import { createCombat } from './combat.js?v=28';
import { FOES } from './combat-data.js?v=23';
import { createSounder } from '../areas/boar-troop.js?v=6';
import { bindFoes } from '../areas/beasts-fight.js?v=23';
import { createShards } from '../areas/beasts-shards.js?v=1';
import { createMarks } from '../areas/lord-marks.js?v=3';
import { court } from './arena-ring.js?v=1';
import { dummies, guides } from './arena-target.js?v=14';

const $=id=>document.getElementById(id), form=$('config'), fields=form.elements, url=new URL(location.href), q=url.searchParams;
const {min,max,sin,cos,exp,hypot,PI}=Math, canvas=$('view');
for(const [id,F] of Object.entries(FOES)) if(id==='boar'||F.arena) fields.kind.add(new Option(F.name,id));
fields.kind.add(new Option('練習木樁','dummy'));
for(const el of fields) if(el.name && q.has(el.name)){
  if(el.type==='checkbox') el.checked=q.get(el.name)==='1';
  else { const old=el.value; el.value=q.get(el.name); if(!el.value||!el.validity.valid) el.value=old; }
}
fields.kind.onchange=()=>{fields.enemy.value=FOES[fields.kind.value]?.level??1;};
if(!q.has('enemy'))fields.kind.onchange();
if([...$('rate').options].some(o=>o.value===q.get('rate'))) $('rate').value=q.get('rate');
$('ranges').checked=q.get('ranges')==='1';
$('panel').open=innerWidth>980;
const kind=fields.kind.value, F=FOES[kind], count=+fields.count.value, waves=+fields.waves.value, gap=+fields.gap.value;
const weapon=fields.weapon.value, level=+fields.level.value, enemy=+fields.enemy.value;
const save=()=>{
  for(const el of fields) if(el.name) q.set(el.name,el.type==='checkbox'?+el.checked:el.value);
  q.set('ranges',+$('ranges').checked); q.set('rate',$('rate').value);
};
form.onsubmit=e=>{e.preventDefault();save();if(url.href===location.href) location.reload();else location.assign(url);};
$('share').onclick=async()=>{
  if(!form.reportValidity())return;
  save();
  try {await navigator.clipboard.writeText(url.href);$('share').textContent='已複製';setTimeout(()=>$('share').textContent='分享',1800);}
  catch {prompt('複製演練網址',url.href);}
};
let clock=0, start=null, damage=0, hits=0, wave=1, killed=0, finish=null, next=0, stopAt=0;
const training={hp:fields.hp.checked,sp:fields.sp.checked,record(name,e){
  if(name==='swing'||name==='hurt') start??=clock;
  if(name==='hurt')hits++;
  if(name==='hit'){
    damage+=e.damage;
    if(e.kill && ++killed===count) {
      finish=clock; $('ttk').textContent=(finish-start).toFixed(2)+' s';
      if(wave<waves) next=clock+1.5;
    }
  }
}};
$('cheats').textContent=[training.hp?'無限生命':'',training.sp?'無限體力':''].filter(Boolean).join(' · ');
if($('cheats').textContent) $('cheats').prepend('作弊 · ');
const plan=await (await fetch('../layout.json?v=1')).json(),stats=fetch('../../../shared/stats/stats-rules.json').then(r=>r.json());
const renderer=new T.WebGLRenderer({canvas,antialias:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,6000);
renderer.info.autoReset=false;renderer.shadowMap.enabled=true; renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
const fit=()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};
addEventListener('resize',()=>{fit();if(globalThis.arena?.paused)globalThis.arena.draw();});fit();
const terrain={...createTerrain(plan),height:()=>0,wild:()=>true,road:()=>99,brook:()=>99,pond:()=>9,normal:(x,z,to)=>to.set(0,1,0)};
const kit=createKit({plan,renderer,scene,camera,terrain}),light=createLight(renderer,scene,kit),film=createFilm(renderer,light);
const heard={},play={ITEMS:{},panel:null,on(n,f){(heard[n]??=[]).push(f);},emit(n,e){for(const f of heard[n]??[]) f(e);},
  count:id=>+(id===weapon),add:()=>true,pay(){},data:()=>({v:1,weapon,level,xp:0}),setData(){},notice(){}};
const X=-568,Z=408, walk={lift:0,ground:()=>0,sight:()=>1,step(p,dx,dz){
  const x=p.x+dx-X,z=p.z+dz-Z,k=min(1,12/max(.01,hypot(x,z))); p.x=X+k*x;p.z=Z+k*z;return 0;
}};
const compile=async g=>{await light.sky;return film.compile(g,scene,camera);};
Object.assign(kit,{sun:light.sun,aim:light.aim,play,ui:{root:$('play')},areas:{},walk,training,compile,warm:g=>{light.dress(g);return compile(g);}});
const ring=court(kit);ring.position.set(X,0,Z);scene.add(ring);light.dress(ring);light.setHour(15.6,true);film.motion(0);
const hero=kit.hero=createHero(kit,scene),follow=kit.follow=createFollow(kit,{list:[]});
const combat=kit.combat=createCombat({kit,play,ui:kit.ui,stats,fall(){finish=clock;stopAt=clock+1.4;}});
const ground={free:(x,z)=>hypot(x-X,z-Z)<11.7}, herd=new T.Group(),random=kit.randomizer(8172);
const homes=Array.from({length:count},(_,i)=>{
  const a=(i-(count-1)/2)*min(1.16,2.12/gap);
  return [X+gap*sin(a),Z-gap*cos(a),2,true];
});
const troop=kind==='dummy'?dummies(homes,herd):await (F.arena??createSounder)(homes,herd,ground,kit,random);
const foes=troop.animals,shards=createShards(random);scene.add(herd,shards.mesh);
for(const a of foes) {
  a.others=foes;
  if(F){
    // 自訂等級只供壓力測試。原等級使用原值。
    const delta=enemy-F.level;
    a.stats={...F,level:enemy,hp:Math.round(F.hp*1.15**delta),damage:Math.round(F.damage*1.1**delta)};
  }else a.rooted=true;
  const pad=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float f=max(0.,1.-dot(v,v));gl_FragColor=vec4(.02,.03,.05,.67*f*f);}'}));
  a.pad=pad;scene.add(pad);
}
const pack=kit.areas.beasts=bindFoes(kit,foes,ground,random);
const marks=kind==='lord'?foes.map(()=>createMarks(scene)):[];
light.dress(herd);await Promise.all([hero.loaded,stats,compile(scene)]);if(!hero.ready||!kit.fight)throw Error('角色載入失敗');
const guide=guides(kit,foes,$('read')),eye=new T.Vector3(),move=new T.Vector3(),pace=new T.Vector3(),keys=new Set();
let yaw=0,pitch=-.32,paused=false,drag=null;
function spawn(){
  eye.set(X,1.7,Z);pace.setScalar(0);yaw=0;pitch=-.32;follow.set(4.6);follow.snap();hero.reset();hero.turnTo(0);hero.takePush();
  hero.update(0,{x:X,y:0,z:Z},0,0,{yaw,pitch,grounded:true,show:true,fade:1});
  foes.forEach((a,i)=>{
    if(kind==='lord')a.phase=1;
    const [x,z]=homes[i];a.yaw=a.aim=Math.atan2(X-x,Z-z);a.foe.wake(x,z,0);a.wait=600;a.burst=false;
  });
  $('wave').textContent='第 '+wave+' / '+waves+' 波';
  start=finish=null;damage=hits=killed=next=0;
}
function tick(dt){
  clock+=dt;pack.time(clock);
  if(next && clock>=next) {wave++;combat.leave();spawn();}
  const held=(a,b)=>+(keys.has(a)||keys.has(b));
  move.set(held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),0,held('KeyS','ArrowDown')-held('KeyW','ArrowUp')).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw);
  const act=combat.update(dt,true,move,yaw);if(!drag)yaw+=act.turn;
  if(!act.free){move.setScalar(0);pace.multiplyScalar(exp(-22*dt));}
  move.multiplyScalar((held('ShiftLeft','ShiftRight')||combat.running?8.4:4.6)*hero.slow/max(1,move.length()));
  pace.lerp(move,1-exp(-(move.lengthSq()?14:18)*dt));if(!move.lengthSq() && pace.length()<.12)pace.setScalar(0);
  const [dx,dz]=hero.takePush(),wx=eye.x,wz=eye.z;
  eye.y=combat.step(walk,eye,pace.x*dt+dx,pace.z*dt+dz,dt)+1.7;
  camera.position.copy(follow.update(eye,yaw,pitch,dt));
  const lead=follow.lead,off=lead?lead.yaw-yaw:0;
  camera.rotation.set(pitch,yaw+(lead?Math.atan2(sin(off),cos(off))*lead.k:0),0,'YXZ');
  hero.floor=0;hero.update(act.dt,{x:eye.x,y:0,z:eye.z},eye.x-wx,eye.z-wz,{yaw,pitch,grounded:true,show:true,fade:1});
  camera.updateMatrixWorld();
  const j=combat.after(dt,camera,true);camera.position.x+=j.x;camera.position.y+=j.y;camera.rotation.z=j.roll;camera.fov=60-j.fov;camera.updateProjectionMatrix();
  const who={x:hero.x,z:hero.z,near:true,roll:!!kit.fight.roll},d=kit.hold?0:dt*kit.slow;
  shards.update(d);
  if(d) for(const a of foes) {
    const {foe:f,x,z}=a;
    if(kind==='lord'&&a.phase===1&&f.state!=='dead'&&f.hp<=f.max/4){a.phase=2;f.roar();}   // 與守層房相同：最後一條血換長刀
    f.think(d,who);if(f.state!=='dead')a.step(d,who.x,who.z,true);
    f.after(d,x,z);a.body?.step(d);
    if(f.state==='dead' && f.look.burst>=1 && !a.burst){a.burst=true;shards.burst(a);}
  }
  if(stopAt && clock>=stopAt)pause(true);
}
function draw(){
  troop.begin();
  for(const a of foes){
    if(a.pad.visible=!a.burst){
      troop.draw(a,true,a.size,0);a.pad.position.set(a.x,.023,a.z);a.pad.scale.set(1.3*a.size,1,(a.rooted?1.3:2.5)*a.size);a.pad.rotation.y=a.yaw;
    }
  }
  troop.end();marks.forEach((m,i)=>m.show(foes[i].foe.state==='dead'?null:foes[i],0,hero));guide($('ranges').checked);
  light.update(0,clock,camera,0);renderer.shadowMap.needsUpdate=false;renderer.info.reset();hero.shadow(renderer);film.render(scene,camera,0);
  $('taken').textContent=hits;
  $('dps').textContent=start===null?'—':(damage/max(.1,(finish??clock)-start)).toFixed(1);
  $('state').textContent=stopAt?'倒下了 · 重置再試':next?'下一波準備中':finish?'演練完成':paused?'暫停':'';
}
function pause(value){paused=value;$('pause').textContent=paused?'繼續 P':'暫停 P';draw();}
function step(){pause(true);tick(1/60);draw();}
$('pause').onclick=()=>{pause(!paused);canvas.focus();};$('step').onclick=()=>{step();canvas.focus();};
for(const id of ['rate','ranges']) $(id).onchange=()=>{q.set(id,id==='rate'?$('rate').value:+$('ranges').checked);history.replaceState(null,'',url);canvas.focus();draw();};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.target!==canvas&&e.target!==document.body)return;
  if(e.code==='KeyP'||e.code==='Period'){if(!e.repeat)e.code==='KeyP'?pause(!paused):step();return;}
  keys.add(e.code);if(combat.press(e.code,e.repeat))e.preventDefault();
});
addEventListener('keyup',e=>{keys.delete(e.code);combat.release(e.code);});
addEventListener('blur',()=>{keys.clear();drag=null;combat.release();if(!paused)pause(true);});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  canvas.focus();canvas.setPointerCapture(e.pointerId);
  if(e.button===2)combat.press('Mouse2');else drag=e;
};
canvas.onpointermove=e=>{
  if(!drag)return;
  yaw-=e.movementX*.005;pitch=max(-1.14,min(.15,pitch-e.movementY*.004));
};
canvas.onpointerup=e=>{
  if(e.button===2)combat.release('Mouse2');
  else if(drag && hypot(e.clientX-drag.clientX,e.clientY-drag.clientY)<10)combat.strike('slash');
  drag=null;
};
canvas.onpointercancel=()=>{drag=null;combat.release();};
canvas.onwheel=e=>{e.preventDefault();follow.set(max(2,min(5,follow.zoom+Math.sign(e.deltaY)*.5)));};
spawn();tick(1/60);draw();canvas.focus();
globalThis.arena={kit,hero,combat,foes,renderer,scene,camera,follow,tick,draw,step,pause,get clock(){return clock;},get paused(){return paused;}};
let last=performance.now();
renderer.setAnimationLoop(now=>{
  const dt=min(.05,max(0,(now-last)/1000));last=now;
  if(!paused&&dt){tick(dt*+$('rate').value);draw();}
});
