import * as T from 'three';
import { MOVES } from './combat-data.js?v=23';

// 固定木樁只接收傷害，不還手、不給獎勵。
export function dummies(homes, parent) {
  const animals = homes.map(home => {
    const root = new T.Group(), disk = new T.Group(); parent.add(root); root.add(disk); disk.position.y = 1;
    function part(group, r, h, y, color, z = 0) {
      const m = new T.Mesh(new T.CylinderGeometry(r,r,h,24), new T.MeshStandardMaterial({color}));
      if (group === disk) m.rotation.x = Math.PI/2;
      m.position.set(0,y,z); group.add(m);
    }
    part(root,.38,.16,.08,0x393c43); part(root,.12,1.4,.75,0x905638);
    part(root,.16,.14,.28,0xd6ae62); part(root,.16,.12,1.44,0xd6ae62);
    for (const [i,c] of [0x53362b,0xd0a66a,0x9a3832,0xffe3a5,0xa3302c].entries()) part(disk,.48-i*.096,i ? .016:.14,0,c,i ? .19+i*.012:.12);
    const stats = { name:'練習木樁', level:1, hp:99999, half:0, brain(a,id) {
      return { id, hp:stats.hp, max:stats.hp, state:'near', t:0, look:{burst:0},
        hurt(damage) { this.t=0; return {damage,kill:false}; },
        think(dt) { this.t+=dt; disk.rotation.x=-.32*Math.sin(this.t*32)*Math.exp(-this.t*9); },
        after(){}, leave(){}, rest(){}, wake(x,z){ a.x=x; a.z=z; this.t=1; },
      };
    }};
    return { home, kind:'dummy', stats, x:home[0], z:home[1], y:0, top:1.65, size:1, yaw:0, root, step(){} };
  });
  return { animals, begin(){}, end(){}, draw(a){ a.root.position.set(a.x,0,a.z); a.root.rotation.y=a.yaw; } };
}

// 判定輪廓只讀戰鬥資料。白色為受擊區、藍色為劍弧、紅色為衝刺區。
export function guides(kit, foes, read) {
  const {scene,hero,fight} = kit, group = new T.Group(); scene.add(group);
  const {sin,cos,PI,max} = Math;
  function line(color) {
    const g = new T.BufferGeometry(), m = new T.Line(g,new T.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:.92}));
    const p = new T.BufferAttribute(new Float32Array(3*72),3);
    g.setAttribute('position',p); m.frustumCulled=false; m.renderOrder=9; group.add(m);
    return (a,points,tone=color) => {
      m.visible=!!points; if (!points) return; m.material.color.set(tone);
      m.position.set(a.x,.05,a.z); m.rotation.y=a.yaw;
      points.forEach(([x,z],i)=>p.setXYZ(i,x,0,z)); p.needsUpdate=true; g.setDrawRange(0,points.length);
    };
  }
  const capsule=(r,back,front)=>Array.from({length:67},(_,i)=>{
    const a=PI*((i%33)/32 + (i>=33 && i<66?1:0));
    return [cos(a)*r,sin(a)*r+(i>=33 && i<66?-back:front)];
  });
  const arc=line(0x69dcff), safe=line(0xbdff89), outlines=foes.map(()=>[line(0xffffff),line(0xff4937)]);
  return show=>{
    group.visible=show; read.hidden=!show; if(!show)return;
    const w=fight.swing,M=MOVES[w?.move??'slash'];
    const pts=Array.from({length:49},(_,i)=>{const t=M.arc*(i/24-1)*PI/180;return [sin(t)*M.reach,-cos(t)*M.reach];});
    arc(hero,[[0,0],...pts,[0,0]],w && w.t>=w.touch && w.phase==='active'?0xffe256:0x69dcff);
    safe(hero,fight.immunity>0 && capsule(.45,0,0));
    const text=['無敵 '+fight.immunity.toFixed(2)+' 秒', w?'命中窗 '+max(0,w.touch-w.t).toFixed(2)+' – '+max(0,w.start+w.active-w.t).toFixed(2)+' 秒':'劍距 '+M.reach+' m'];
    foes.forEach((a,i)=>{
      const {stats:F,state:s,t}=a.foe,[body,dash]=outlines[i],h=(F.half??.6)*a.size;
      body(a,s!=='dead' && capsule(.28*a.size,h,h));
      const warn=s==='warn',run=s==='charge',left=max(0,(warn?F.warn:F.charge)-t);
      dash(a,(warn||run) && F.touch && capsule(F.touch,0,h+(F.dash||0)*(warn?F.charge:left)));
      if (warn||run) text.push(F.name+' '+(warn?'預警':'衝刺')+' '+left.toFixed(2)+' 秒');
    });
    read.textContent=text.join('\n');
  };
}
