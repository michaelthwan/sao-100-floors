// 浮雕圖集：把石塊、木料原件的細部拍進兩張共用貼圖，讓輕量方塊讀回倒角、起伏、缺角、邊緣磨損和縫邊遮蔽。
// 全部店鋪共用同一份。用法：
//   import { relief } from './fine-relief.js';
//   const R = relief(THREE, renderer);        // 只準備，不佔時間
//   R.dress(shader);                          // 在材質 onBeforeCompile 的最後呼叫；材質需有 vDat、vP（見 fine-skin.js）
//   await R.bake();                           // 第一幀之後呼叫；每幀只做幾毫秒。完成前方塊顯示為平面
// 幾何用 fine-relief-shapes.js 的 lightBlock，並把 rel 當作四個數的頂點屬性。沒有浮雕的件填 0。
//
// 圖集一：法線 x、法線 y、遮蔽、邊緣。圖集二（要用才開，relief(THREE, renderer, { tint:true })）：色調三色、凹陷。
// 圖集二由 relB 讀取，材質自行決定用法。精細店鋪的石色由像素端算出，不需要它，所以預設不建，省一半記憶體。
import { KINDS, MASTERS, SIZE, solid } from './fine-relief-shapes.js';

const N = MASTERS.length;
const HEAD = `
flat in vec4 vRel; in vec2 vRelAt; uniform sampler2D uRelA, uRelB; uniform vec4 uRelRect[${N}]; uniform vec3 uRelHalf[${N}]; uniform vec4 uRelOn;
vec4 relA, relB; bool relOk;
float relSlice(float t,float h,float H,float rim){ float R=min(rim,min(h,H)*.5), a=abs(t), d=h-a; return sign(t)*(d<R?H-max(d,0.):a/max(h-R,1e-3)*(H-R)); }
void relRead(){
  relA=vec4(.5,.5,1.,0.); relB=vec4(.5,.5,.5,.5); relOk=vRel.w>0.&&uRelOn.x>0.; vec2 gx=dFdx(vRelAt), gy=dFdy(vRelAt); if(!relOk) return;
  int id=int(floor(vRel.z/1024.)); float hl=vRel.z-float(id)*1024.; vec4 r=uRelRect[id]; vec3 H=uRelHalf[id];
  vec2 at=vec2(relSlice(vRelAt.x,hl,H.x,H.z),relSlice(vRelAt.y,vRel.w,H.y,H.z))/H.xy, k=r.zw/H.xy;
  relA=textureGrad(uRelA,r.xy+at*r.zw,gx*k,gy*k); 
#ifdef REL_TINT
  relB=textureGrad(uRelB,r.xy+at*r.zw,gx*k,gy*k);
#endif
}
vec3 relNormal(vec3 n,vec3 at){
  vec3 a=dFdx(at), b=dFdy(at); vec2 s=dFdx(vRelAt), t=dFdy(vRelAt); if(!relOk) return n;
  vec3 p=cross(b,n), q=cross(n,a), T=p*s.x+q*t.x, B=p*s.y+q*t.y; float m=max(dot(T,T),dot(B,B)); if(!(m>1e-20)) return n;
  T*=inversesqrt(max(dot(T,T),1e-20)); B*=inversesqrt(max(dot(B,B),1e-20)); vec2 v=(relA.xy*2.-1.)*uRelOn.y;
  return normalize(T*v.x+B*v.y+n*sqrt(max(1.-dot(v,v),.02)));
}
`;
const shelf = new WeakMap();
export function relief(THREE, renderer, { tint = false } = {}) { if (!shelf.has(renderer)) shelf.set(renderer, create(THREE, renderer, tint)); return shelf.get(renderer); }

function create(THREE, renderer, tint) {
  const [W, H] = SIZE, target = () => new THREE.WebGLRenderTarget(W, H, { generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter, magFilter:THREE.LinearFilter, depthBuffer:false, anisotropy:8 });
  const A = target(), B = tint ? target() : null, on = { value:new THREE.Vector4(0, 1, 1, 1) };
  // on：x 開關，y 法線強度，z 遮蔽強度，w 邊緣強度
  const uniforms = { uRelA:{ value:A.texture }, uRelB:{ value:B?.texture ?? null }, uRelOn:on,
    uRelRect:{ value:MASTERS.map(m => new THREE.Vector4((m.x + m.pw / 2) / W, (m.y + m.ph / 2) / H, m.pw / 2 / W, m.ph / 2 / H)) },
    uRelHalf:{ value:MASTERS.map(m => new THREE.Vector3(m.w / 2 / KINDS[m.kind].b, m.h / 2 / KINDS[m.kind].b, KINDS[m.kind].rim)) } };
  function dress(s) {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('varying vec4 vDat;', 'varying vec4 vDatIn; attribute vec4 rel; flat out vec4 vRel; out vec2 vRelAt;').replace('vDat=dat;', 'vDatIn=dat; vRel=rel; vRelAt=rel.xy;');
    s.fragmentShader = s.fragmentShader.replace('varying vec4 vDat;', 'varying vec4 vDatIn; vec4 vDat;\n' + (B ? '#define REL_TINT\n' : '') + HEAD)
      .replace('void main() {', 'void main() {\n relRead(); vDat=max(vDatIn,0.); if(relOk){ vDat.x*=mix(1.,relA.z,uRelOn.z); vDat.z=mix(vDat.z,relA.w,uRelOn.w); }')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=relNormal(normal,-vViewPosition);');
    if (!s.fragmentShader.includes('relRead(); vDat')) throw new Error('浮雕：材質沒有 vDat');
  }
  let job = null; const facts = { mib:+(W * H * 4 * 4 / 3 * (tint ? 2 : 1) / 1048576).toFixed(1), masters:N, used:MASTERS.used };
  const pause = () => new Promise(ok => typeof requestAnimationFrame === 'function' && !document.hidden ? requestAnimationFrame(() => ok()) : setTimeout(ok, 0));

  // slice 每幀最多毫秒；0 為一次做完
  async function run({ slice = 5 } = {}) {
    const began = performance.now(); let busy = 0, frames = 0, tris = 0, t = performance.now();
    const G = new THREE.WebGLRenderTarget(W, H, { type:THREE.HalfFloatType, magFilter:THREE.NearestFilter, minFilter:THREE.NearestFilter });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(); quad.frustumCulled = false; flat.add(quad);
    const shot = new THREE.ShaderMaterial({ uniforms:{ half_:{ value:new THREE.Vector2() }, kind:{ value:0 } }, vertexShader:'uniform vec2 half_; attribute float edge; varying vec3 n; varying float z,e; void main(){ n=normal; e=edge; z=position.z; gl_Position=vec4(position.xy/half_,-position.z*4.,1.); }', fragmentShader:'uniform float kind; varying vec3 n; varying float z,e; void main(){ vec3 v=normalize(n+vec3(0.,0.,1e-6)); gl_FragColor=vec4(v.xy,e,z+1.+kind*2.); }' });
    // 借用畫布的繪圖器，做完便還原它的狀態
    const held = f => { const was = renderer.getRenderTarget(), auto = renderer.autoClear, c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), info = renderer.info.autoReset; renderer.info.autoReset = false; renderer.autoClear = false; f(); renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.setClearColor(c, a); renderer.info.autoReset = info; };
    held(() => { renderer.setClearColor(0, 0); renderer.setRenderTarget(G); renderer.clear(); });
    for (const m of MASTERS) {
      const p = solid(m), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3)); g.setAttribute('edge', new THREE.BufferAttribute(new Float32Array(p.edge), 1)); g.setIndex(p.idx); tris += p.idx.length / 3;
      const o = new THREE.Mesh(g, shot), sc = new THREE.Scene(); o.frustumCulled = false; sc.add(o); shot.uniforms.half_.value.set(m.w / 2, m.h / 2); shot.uniforms.kind.value = m.kind; shot.uniformsNeedUpdate = true;
      held(() => { G.viewport.set(m.x, m.y, m.pw, m.ph); G.scissor.set(m.x, m.y, m.pw, m.ph); renderer.setRenderTarget(G); renderer.render(sc, cam); }); g.dispose();
      if (slice && performance.now() - t > slice) { busy += performance.now() - t; frames++; await pause(); t = performance.now(); }
    }
    G.viewport.set(0, 0, W, H); G.scissor.set(0, 0, W, H);
    const FULL = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', READ = `uniform sampler2D g; uniform vec4 box[${N}]; vec4 at(ivec2 p){ return texelFetch(g,clamp(p,ivec2(0),ivec2(${W - 1},${H - 1})),0); }
      // 邊外幾格沿用最近的像素，縮小時不會滲入空白
      ivec2 home(ivec2 c){ if(at(c).w>.5) return c; for(int r=1;r<${7};r++) for(int k=0;k<8;k++){ float t=float(k)*.7854; ivec2 q=c+ivec2(round(vec2(cos(t),sin(t))*float(r))); if(at(q).w>.5) return q; } return ivec2(-1); }
      float dip(ivec2 c,float z){ float s=0.; for(int k=0;k<8;k++){ float t=float(k)*.7854+.3; for(int j=1;j<4;j++){ vec4 b=at(c+ivec2(round(vec2(cos(t),sin(t))*float(j*j)*3.))); if(b.w>.5) s+=clamp((b.w-z)/(float(j*j)*.0054),-1.,1.); } } return s/24.; }`;
    const uv = MASTERS.map(m => new THREE.Vector4(m.x, m.y, m.pw, m.ph));
    const pass = (into, body) => held(() => { quad.material = new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:{ g:{ value:G.texture }, box:{ value:uv } }, vertexShader:FULL, fragmentShader:READ + body }); renderer.setRenderTarget(into); renderer.render(flat, cam); quad.material.dispose(); });
    const step = async () => { busy += performance.now() - t; frames++; if (slice) await pause(); t = performance.now(); };
    await step();
    // 遮蔽：精細版的遮蔽按頂點方向往外探路，傾斜的倒角因此較暗；係數 .84 由精細版正面石塊的頂點量得。這裡用同一關係，再加原件自身的凹陷
    pass(A, `void main(){ ivec2 c=home(ivec2(gl_FragCoord.xy)); if(c.x<0){ gl_FragColor=vec4(.5,.5,1.,0.); return; } vec4 a=at(c); float nz=sqrt(max(1.-dot(a.xy,a.xy),0.)); gl_FragColor=vec4(a.xy*.5+.5,clamp(1.-(1.-nz)*(a.w<2.?.84:.5)-max(dip(c,a.w),0.)*.35,.08,1.),a.z); }`);
    await step();
    if (B) pass(B, `float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ ivec2 c=home(ivec2(gl_FragCoord.xy)); if(c.x<0){ gl_FragColor=vec4(.5); return; } vec4 a=at(c); float d=dip(c,a.w), e=a.z; vec3 p=vec3(vec2(c)*.0065,floor(gl_FragCoord.y/9999.)); float n=vn(p)*.6+vn(p*2.7)*.4;
        vec3 k=vec3(1.)*(1.+(n-.5)*.35)*(1.+e*.12-max(d,0.)*.5)*mix(vec3(.94,.98,1.04),vec3(1.06,1.,.92),vn(p*.6+9.)); gl_FragColor=vec4(clamp(k*.5,0.,1.),d*.5+.5); }`);
    renderer.initRenderTarget?.(A); shot.dispose(); quad.geometry.dispose(); G.dispose();
    // 讀回一點，等繪圖卡真正做完才停錶
    const one = new Uint8Array(4); renderer.readRenderTargetPixels(A, 0, 0, 1, 1, one); busy += performance.now() - t;
    on.value.x = 1; Object.assign(facts, { busy:Math.round(busy), wall:Math.round(performance.now() - began), frames:frames + 1, triangles:tris });
    return facts;
  }
  return { uniforms, dress, facts, textures:[A, B].filter(Boolean).map(t => t.texture), targets:[A, B].filter(Boolean), on:on.value, bake:o => job ??= run(o), key:tint ? '|relief1t' : '|relief1' };
}
