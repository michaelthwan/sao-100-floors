// 雲上的練劍庭。石板分圈砌，金屬嵌線標出距離。欄外留足鏡頭迴旋距離。
import * as T from 'three';

const { sin, cos, PI, floor } = Math, tau = PI * 2;
export function court(kit) {
  const rand = kit.randomizer(115), root = new T.Group(), positions = [], colors = [], c = new T.Color();
  const polar = (a,r,h) => [r*sin(a),h,r*cos(a)];
  const stone = 0xb5b3a9, trim = 0x586b70, gold = 0xd8aa56, blue = 0x166587;
  function face(a,b,d,e,colour,f = 1) {
    c.set(colour).multiplyScalar(f);
    for (const p of e ? [a,b,d,d,e,a] : [a,b,d]) { positions.push(...p); colors.push(c.r,c.g,c.b); }
  }
  function band(r,s,y,h,n,colour,shift = 0, joint = 0) {
    for (let i = 0; i < n; i++) {
      const a = shift + i*tau/n, b = a+tau/n-joint, k = joint ? .89 + rand()*.18 : 1;
      face(polar(a,r,y),polar(b,r,y),polar(b,s,h),polar(a,s,h),colour,k);
    }
  }
  band(0,20,-.025,-.025,120,0x757975);
  for (let i=0; i<17; i++) {
    const n = 16 + i*5, r=i+.006, s=i+.994;
    for (let j=0; j<n; j++) {
      const a = (j+(i%2)*.5)*tau/n, b = a+tau/n-.009/s;
      const base = [polar(a,r,-.018),polar(b,r,-.018),polar(b,s,-.018),polar(a,s,-.018)];
      const edge = [polar(a+.012/s,r+.013,0),polar(b-.012/s,r+.013,0),polar(b-.012/s,s-.013,0),polar(a+.012/s,s-.013,0)];
      const k = .86 + rand()*.16, col = i===16 || i===0 ? trim : i%4 === 3 ? 0x9caaa9 : stone;
      face(...edge,col,k);
      for (let l=0;l<4;l++) face(base[l],base[(l+1)%4],edge[(l+1)%4],edge[l],col,k*.86);
    }
  }
  for (const r of [1,4,8,12,15.9]) {
    band(r-.075,r+.075,.003,.003,192,trim);
    band(r-.033,r+.033,.005,.005,192,gold);
    for (let i=0; i<32; i++) {
      const a=i*tau/32, w = (i%4 ? .04 : .115)/r, l = i%4 ? .17 : .5;
      face(polar(a,r-l,.008),polar(a+w,r,.008),polar(a,r+l,.008),polar(a-w,r,.008),gold);
    }
  }
  for (let i=0;i<8;i++) {
    const a=i*PI/4;
    for (const side of [-1,1]) face(polar(a,.12,.012),polar(a+side*.36,.66,.012),polar(a,i%2 ? 1.45 : 2.9,.012),null,side>0 ? gold : trim);
  }
  // 低欄、柱腳和拱券，方位交錯。外圈在玩家的活動範圍之外。
  band(16.98,16.98,0,.53,96,trim); band(16.8,17.2,.53,.53,96,stone,0,.0009);
  band(16.8,16.8,.42,.53,96,gold);
  function block(at,w,d,h,y,col,top=1,n=8) {
    const p=(i,r,t)=>[at[0]+w*r*sin(i*tau/n),y+t,at[2]+d*r*cos(i*tau/n)];
    for(let i=0;i<n;i++){
      face(p(i,1,0),p(i+1,1,0),p(i+1,top,h),p(i,top,h),col,.94+rand()*.1);
      face(p(i,top,h),p(i+1,top,h),[at[0],y+h,at[2]],null,col);
    }
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24, at=polar(a,18,0);
    let y=0;
    for(const [r,t,h,col] of [[1,.95,.6,trim],[.94,.7,.32,stone],[.7,.69,.14,gold],[.62,.49,3.8,stone],[.56,.57,.12,gold],[.58,.8,.42,stone],[.85,.85,.25,trim]]) {
      block(at,r,r,h,y,col,t/r); y+=h;
    }
    if(i%3===0) {
      block(at,.57,.57,1.6,y,blue,.03,6);
      for(const [w,bottom,offset,col] of [[.49,1.38,0,gold],[.44,1.47,.02,blue],[.08,1.7,.04,gold]]) {
        const p=(x,y)=>polar(a+x/17,17.23-offset,y);
        face(p(-w,4.95),p(w,4.95),p(w,bottom),p(-w,bottom),col);
        face(p(-w,bottom),p(w,bottom),p(0,bottom-.45),null,col);
      }
    }
    if(i%3!==1) for(let j=0;j<15;j++){
      const p=(k,r,d)=>{ const t=PI*k/15; return polar(a+PI/24-cos(t)*r/18,d,5.5+sin(t)*r); };
      const k=j+.986;
      for(const d of [17.57,18.43]) face(p(j,1.97,d),p(k,1.97,d),p(k,2.52,d),p(j,2.52,d),j===7?gold:stone,.84+rand()*.21);
      for(const r of [1.97,2.52]) face(p(j,r,17.57),p(k,r,17.57),p(k,r,18.43),p(j,r,18.43),r<2?trim:stone);
    }
  }
  for(let i=0;i<180;i++){
    const t=rand()*tau,r=80+rand()*125,h=rand()*rand()*22,at=polar(t,r,0);
    block(at,10+rand()*20,12,60+h,-63,0xadc6d2,.05+rand()*.4,9);
    if(i%4===0) { block(at,2,2,12,h-7,0xd5d8d4,.75); block(at,2,2,6,h+5,0x698ea2,.01); }
  }
  // 一棵樹分幾簇冠，葉下暗、頂端發黃，讓拱後的輪廓有深淺。
  const leaf=new T.IcosahedronGeometry(1,1).attributes.position;
  function crown(at,r,y,col) {
    const p=k=>[at[0]+r*leaf.getX(k),y+r*.78*leaf.getY(k),at[2]+r*leaf.getZ(k)];
    for(let i=0;i<leaf.count;i+=3) face(p(i),p(i+1),p(i+2),null,col,.87+leaf.getY(i)*.3+rand()*.16);
  }
  for(let i=0;i<65;i++){
    const at=polar(rand()*tau,22+rand()*10,0), h=1+rand()*5;
    block(at,.19,.19,h,-1,0x725646,.7);
    for(let j=0;j<9;j++) {
      const p=[at[0]+rand()*4-2,0,at[2]+rand()*4-2];
      const y=h-1+rand()*1.6;
      crown(p,1.3+rand()*.7,y,0x4a8467);
      crown(p,1+rand()*.4,y+1.1,j%2?0x83ad65:0x9aba64);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3)); geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83});
  const mesh=new T.Mesh(geo,mat); mesh.receiveShadow=true; root.add(mesh); return root;
}
