// 草和花的形狀與材質。一塊 4 公尺見方，每株的位置由塊的種子轉換，看不出重複。
// position 存放：沿葉的比例、左右、先後次序。次序小的留到遠處才消失，切換精細度時不會跳動。
import { SPAN, CELL } from './meadow-field.js';
import { BED_GLSL, BEDS, bed } from './meadow-lands.js';
import { useGround } from '../../shared/terrain/terrain-colour.js';

const { PI, sin, cos, floor, hypot, sqrt } = Math;

export function createPlants(kit, field) {
  const { THREE, randomizer } = kit;
  const shared = { mField:{ value:field.field }, mTone:{ value:field.tone }, mTime:{ value:0 }, mEye:{ value:new THREE.Vector3() }, mSun:{ value:kit.aim }, mReach:{ value:88 }, mThick:{ value:1 }, mLamp:kit.lamp, mBloom:{ value:1 }, mLake:{ value:0 } }, SAND = kit.terrain.PADS.raizel;

  // 各株的次序、位置、所屬草叢
  const BLADES = 900, FLOWERS = 64;
  const random = randomizer(41), tufts = Array.from({ length:74 }, () => [random(), random(), random()]);
  const blades = Array.from({ length:BLADES }, (_, i) => {
    const t = tufts[i % tufts.length], a = random() * PI * 2, loose = i % 9 < 4, r = loose ? 0 : .05 * sqrt(random()) * (.6 + t[2]);
    const x = loose ? random() : t[0] + cos(a) * r, z = loose ? random() : t[1] + sin(a) * r;
    return { rank:(i + .5) / BLADES, at:[x - floor(x), z - floor(z)], lean:[cos(a), sin(a)], loose, tuft:loose ? random() * .55 : .35 + .65 * t[2], a:random(), b:random() };
  });
  function bladeShape(count, full) {
    const pos = [], seed = [], lean = [], index = [];
    for (const b of blades.slice(0, count)) {
      const rows = b.loose && full.length > 3 ? [0, .5, 1] : full, base = pos.length / 3;
      rows.forEach((t, r) => {
        for (const s of r === rows.length - 1 ? [0] : [-1, 1]) { pos.push(t, s, b.rank); seed.push(...b.at, b.a, b.b); lean.push(...b.lean, b.tuft); }
        if (r < rows.length - 2) index.push(base + r * 2, base + r * 2 + 1, base + r * 2 + 2, base + r * 2 + 2, base + r * 2 + 1, base + r * 2 + 3);
        else if (r === rows.length - 2) index.push(base + r * 2, base + r * 2 + 1, base + r * 2 + 2);
      });
    }
    return shape({ position:[pos, 3], seed:[seed, 4], lean:[lean, 3] }, index);
  }
  // 花：莖、花瓣、花心。part 為種類、角度、在莖上的層次
  const blossoms = Array.from({ length:FLOWERS }, (_, i) => ({ rank:(i + .5) / FLOWERS, at:[random(), random()], a:random(), b:random() }));
  function flowerShape(count, petals, full) {
    const pos = [], seed = [], part = [], index = [];
    for (const f of blossoms.slice(0, count)) {
      const put = (u, v, type, angle, level) => { pos.push(u, v, f.rank); seed.push(...f.at, f.a, f.b); part.push(type, angle, level); return pos.length / 3 - 1; };
      if (full) {
        const a = put(0, -1, 0, 0, 0), b = put(0, 1, 0, 0, 0), c = put(.55, -1, 0, 0, 0), d = put(.55, 1, 0, 0, 0), e = put(1, 0, 0, 0, 0);
        index.push(a, b, c, c, b, d, c, d, e);
      }
      for (let i = 0; i < petals; i++) {
        const angle = i / petals * PI * 2, level = (i * 3 % petals) / (petals - 1), q = [put(0, 0, 1, angle, level), put(.62, -1, 1, angle, level), put(.62, 1, 1, angle, level), put(1, 0, 1, angle, level)];
        index.push(q[0], q[1], q[2], q[2], q[1], q[3]);
      }
      if (full) {
        const top = put(0, 0, 2, 0, 0), ring = Array.from({ length:5 }, (_, i) => put(1, 0, 2, i / 5 * PI * 2, 0));
        ring.forEach((r, i) => index.push(top, r, ring[(i + 1) % 5]));
      }
    }
    return shape({ position:[pos, 3], seed:[seed, 4], part:[part, 3] }, index);
  }
  function shape(attributes, index) {
    const g = new THREE.InstancedBufferGeometry();
    for (const [name, [list, size]] of Object.entries(attributes)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(index); g.instanceCount = 0;
    return g;
  }

  const head = `
    uniform sampler2D mField,mTone; uniform float mTime,mReach,mThick,mLamp,mBloom,mLake; uniform vec3 mEye,mSun;
    attribute vec4 cell,seed; varying vec3 vTint;
    vec2 mTurn(vec2 v,float q){ if(q>=2.) v=v.yx; if(mod(q,2.)>=1.) v.x=-v.x; return v; }
    // 塊內位置：先轉向再平移，超出的一邊補回另一邊
    vec2 mPlace(vec2 p){ float own=fract(cell.z); return cell.xy+fract(mTurn(p-.5,floor(own*4.))+.5+fract(own*vec2(13.73,31.37)))*${CELL}.; }
    vec4 mGround(vec2 p){ return textureLod(mField,p/${SPAN}.,0.); }
    vec3 mUp(vec2 p,float h){ return normalize(vec3(h-mGround(p+vec2(1.,0.)).r,1.,h-mGround(p+vec2(0.,1.)).r)); }
    // 風浪：寬而彎的波前，向東南推進
    float mGust(vec2 p){
      float a=dot(p,vec2(.86,.51)), b=dot(p,vec2(-.51,.86));
      float w=.5+.5*sin(a*.17-mTime*1.25+1.5*sin(b*.061+mTime*.11)+.8*sin(b*.17-a*.05));
      float v=.5+.5*sin(a*.41-mTime*2.1+2.*sin(b*.13));
      return w*w*(.72+.28*v);
    }
    ${BED_GLSL}
    // 雷傑爾沙地的乾燥程度；北面樹林
    float mDry(vec2 p){ return 1.-smoothstep(130.,215.,distance(p,vec2(${SAND[0]}.,${SAND[1]}.))); }
    float mWood(vec2 p){ return 1.-smoothstep(-430.,-370.,p.y); }
    float mGrow(){ return smoothstep(0.,1.,(mTime-cell.w)*2.4); }`;
  const grass = `
    vec2 at=mPlace(seed.xy), lie=mTurn(lean.xy,floor(cell.z*4.));
    vec4 g=mGround(at); vec4 tone=textureLod(mTone,at/${SPAN}.,0.); vec3 soil=tone.rgb*tone.rgb, up=mUp(at,g.r);
    float t=position.x, far=distance(mEye,vec3(at.x,g.r,at.y));
    float keep=pow(min(1.,6./far),1.44)*1.22*mThick;
    // 草由遠而近時，高度不變，只由細變寬，看不出由地面長出。最外圍逐葉減少，沒有整齊的邊
    float most=keep*(1.-smoothstep(mReach*.50,mReach*.98,far)), show=(1.-smoothstep(most*.78,most+1e-5,position.z))*mGrow();
    float live=1.;
    live*=smoothstep(seed.w*.8,seed.w*.8+.22,g.g*1.04);
    live*=smoothstep(.25,.8,distance(mEye,vec3(at.x,g.r+.4,at.y)));
    float tall=mix(.17,.92,g.b)*mix(.62,1.2,lean.z)*(.72+.56*seed.z)*live;
    float gust=mGust(at), wave=sin(mTime*(2.6+seed.z*1.7)+seed.w*6.28+at.x*.7);
    vec2 bend=lie*(.20+.34*seed.w)+vec2(.86,.51)*(.10+.62*gust)+vec2(-.51,.86)*wave*.07;
    float b2=min(dot(bend,bend),1.);
    vec2 aside=vec2(cos(seed.z*6.283+cell.z*9.),sin(seed.z*6.283+cell.z*9.));
    vec2 view=normalize(at-mEye.xz+1e-3), across=vec2(-view.y,view.x);
    aside=normalize(aside+across*(dot(aside,across)<0.?-1.:1.)*.9);
    float widen=clamp(pow(max(keep,.02),-.60),1.,7.);
    float wide=.0185*(.65+.6*seed.w)*(1.+.6*g.b)*widen*(1.-pow(t,1.7))*mix(.72,1.,min(1.,t*4.))*step(.004,live*show)*show;
    vec3 gPos=vec3(at.x,g.r-.03,at.y);
    gPos.xz+=bend*tall*t*t*.95+aside*position.y*wide;
    gPos.y+=tall*t*(1.-.36*b2*t)+.03*t;
    vec3 objectNormal=normalize(up+vec3(aside.x,0.,aside.y)*position.y*.34*(1.-t*.5)+vec3(lie.x,0.,lie.y)*.22*t);
    // 根部較暗並接近地面色，葉尖帶黃；每叢略有冷暖
    float away=smoothstep(7.,mReach*.66,far), warm=lean.z*.55+tone.a*.45;
    vec3 leaf=soil*mix(vec3(.58,.88,.72),vec3(1.10,1.08,.62),warm);
    float dry=mDry(at); leaf=mix(leaf,mix(vec3(.46,.36,.15),vec3(.60,.49,.24),warm),dry*.85);
    vec3 beds=bedAt(at); vec3 sheet=mix(soil,mix(vec3(.30,.22,.52),vec3(.72,.10,.05),smoothstep(-.25,.25,beds.z)),beds.x*.62); sheet=mix(sheet,vec3(.74,.77,.66),beds.y*.55);
    vec3 tip=mix(leaf*1.34+vec3(.045,.055,.0),vec3(.62,.54,.27),step(.93,seed.w)*.55);
    vTint=mix(leaf*mix(.56,.74,tone.a),tip,smoothstep(0.,.85,t));
    vTint*=1.+t*(.30*gust-.06);
    float back=pow(max(dot(normalize(gPos-mEye),mSun),0.),3.)*(1.-mLamp);
    vTint*=1.+back*t*.75*vec3(1.1,1.05,.6);
    vTint=mix(vTint,sheet*(1.+.10*gust*t),away);`;
  const flower = `
    vec2 at=mPlace(seed.xy); vec4 g=mGround(at); vec3 up=mUp(at,g.r);
    vec4 tone=textureLod(mTone,at/${SPAN}.,0.);
    float far=distance(mEye,vec3(at.x,g.r,at.y)), over=floor(cell.z);
    // 密度在 44 公尺內不變，走近時不會多出花。再遠才逐朵減少，每朵在一段長距離內由小變大
    float keep=.80*pow(min(1.,44./far),1.25)*max(.7,min(1.,mThick)), size0=1.-smoothstep(keep*.45,keep,position.z);
    size0*=1.-smoothstep(mReach*.55,mReach*.96,far+seed.w*14.);
    // 花田加疊的塊由近至遠慢慢變小
    if(over>.5) size0*=1.-smoothstep(over>1.5?20.:34.,over>1.5?44.:72.,far+seed.w*6.);
    // 花：在花帶內按次序出現。路邊和水邊的高草另有穗
    float ear=step(.62,seed.z)*smoothstep(.46,.60,g.b), show=max(g.a,ear*.6*g.g)*mBloom;
    float live=smoothstep(position.z*.80,position.z*.80+.12,show);
    float show2=size0*mGrow(); live*=smoothstep(.3,.9,far);
    // 花種成片，邊緣互相混雜
    float kind=sin(at.x*.047+1.9*sin(at.y*.029+.6))+sin(at.y*.053+1.4*sin(at.x*.037))+(seed.w-.5)*.9;
    float s=kind<-.75?0.:kind<.12?1.:kind<.85?2.:3.;
    if(seed.z<.13) s=0.;
    // 林中只有藍紫花穗和白花
    if(mWood(at)>seed.w) s=seed.z<.6?2.:0.;
    if(ear>.5&&g.a<seed.w) s=4.;
    // 花田：第二張同位的塊以 cell.z 分出，花更密
    vec3 beds=bedAt(at);
    if(beds.x>.5) s=beds.z+(seed.w-.5)*.7>0.?5.:6.;
    if(beds.y>.5) s=seed.z<.86?7.:2.;
    vec3 petal,heart,deep; float size,elev,slim,spire;
    if(s<.5){petal=vec3(.90,.90,.84);deep=vec3(.74,.78,.68);heart=vec3(.86,.50,.04);size=.052;elev=.16;slim=.40;spire=0.;}        // 白雛菊
    else if(s<1.5){petal=vec3(.95,.62,.045);deep=vec3(.82,.38,.02);heart=vec3(.70,.36,.03);size=.040;elev=.72;slim=.62;spire=0.;}  // 金鳳花
    else if(s<2.5){petal=vec3(.40,.33,.84);deep=vec3(.22,.16,.60);heart=petal;size=.056;elev=.35;slim=.62;spire=.46;}             // 藍紫花穗
    else if(s<3.5){petal=vec3(.93,.36,.44);deep=vec3(.72,.12,.24);heart=vec3(.88,.66,.16);size=.058;elev=.36;slim=.60;spire=0.;}   // 粉紅波斯菊
    else if(s>6.5){petal=vec3(.93,.93,.90);deep=vec3(.80,.84,.80);heart=vec3(.80,.62,.10);size=.068;elev=.50;slim=.66;spire=0.;}   // 白銀蓮花
    else if(s>5.5){petal=vec3(.50,.36,.84);deep=vec3(.26,.16,.58);heart=petal;size=.050;elev=.62;slim=.55;spire=.52;}               // 薰衣草
    else if(s>4.5){petal=vec3(.90,.13,.055);deep=vec3(.50,.03,.02);heart=vec3(.05,.03,.04);size=.074;elev=.52;slim=.80;spire=0.;}   // 罌粟
    else{petal=vec3(.70,.60,.33);deep=vec3(.50,.45,.22);heart=petal;size=.075;elev=1.05;slim=.16;spire=.34;}                       // 草穗
    if(s>4.5) deep=mix(deep,heart,.75);
    float tall=(mix(.17,.92,g.b)*.85+.14+.12*seed.w+spire*.22)*live;
    float gust=mGust(at), wave=sin(mTime*(2.1+seed.z)+seed.w*6.28);
    vec2 bend=vec2(cos(seed.w*40.),sin(seed.w*40.))*.16+vec2(.86,.51)*(.06+.40*gust)+vec2(-.51,.86)*wave*.06;
    float grown=smoothstep(.0,.5,live)*step(.004,live)*show2, widen=mix(1.,3.4,smoothstep(12.,120.,far));
    float u=position.x, along=part.x<.5?u:1.-spire*part.z;
    vec3 gPos=vec3(at.x,g.r-.02,at.y);
    gPos.xz+=bend*tall*along*along; gPos.y+=tall*along*(1.-.3*dot(bend,bend)*along)+.02*along;
    vec2 view=normalize(at-mEye.xz+1e-3); vec3 objectNormal=up;
    if(part.x<.5){
      gPos.xz+=vec2(-view.y,view.x)*position.y*.0055*(1.-.5*u)*grown; vTint=tone.rgb*tone.rgb*mix(.5,.95,u);
    } else {
      float turn=part.y+seed.z*6.283, r=size*(.8+.45*seed.w)*grown*widen*(spire>0.?mix(.55,1.,part.z):1.);
      vec3 ray=vec3(cos(turn),0.,sin(turn)), cross_=vec3(-ray.z,0.,ray.x), tilt=vec3(bend.x*.5-view.x*.55,0.,bend.y*.5-view.y*.55);
      if(part.x<1.5){
        vec3 way=ray*cos(elev)+vec3(0.,sin(elev),0.);
        vec3 p=way*r*u+cross_*position.y*r*slim*(1.-step(.99,u))*step(.01,u); p.y-=dot(p,tilt); p.y-=r*.16*u*u*(1.-step(.001,spire));
        gPos+=p; objectNormal=normalize(up+ray*(.35-.3*elev)*u); vTint=mix(deep,petal,smoothstep(0.,.75,u));
      } else {
        vec3 p=ray*r*.30*u+vec3(0.,r*(.20-.14*u),0.); p.y-=dot(p,tilt); gPos+=p*(1.-step(.001,spire)); vTint=heart*(1.-.25*u);
      }
    }
    float back=pow(max(dot(normalize(gPos-mEye),mSun),0.),3.)*(1.-mLamp); vTint*=1.+.45*back;
    vTint=mix(vTint,tone.rgb*tone.rgb,.75*smoothstep(mReach*.45,mReach*.92,far)*(1.-.6*max(beds.x,beds.y)));`;
  // 蝴蝶和草絮，入夜換成螢火。圍繞鏡頭 44 公尺循環
  const mote = `
    #define FAR_WATER ${kit.terrain.FAR_WATER}.
    float moth=step(cell.w,.5), fly=step(1.5,cell.w)*step(cell.w,2.5); vec2 roam=cell.xy*44.;
    roam+=moth>.5?vec2(sin(mTime*.31*(.6+cell.z)+cell.z*50.),cos(mTime*.27+cell.z*31.))*4.5:vec2(.86,.51)*mTime*(.5+.5*cell.z);
    // 蜻蜓：停一會，再直線飛往另一處
    if(fly>.5){ float n=mTime*(.45+.3*cell.z)+cell.z*9., i=floor(n), k=smoothstep(.55,1.,fract(n)); roam=cell.xy*44.+mix(sin(vec2(i,i+4.)*2.4+cell.z*40.),sin(vec2(i+1.,i+5.)*2.4+cell.z*40.),k)*5.; }
    vec2 at=mod(roam-mEye.xz+22.,44.)-22.+mEye.xz; vec4 g=mGround(at);
    float far=distance(mEye.xz,at), show=smoothstep(.15,.4,g.g)*(1.-smoothstep(15.,21.,far))*smoothstep(.8,1.8,far);
    if(fly>.5) show=mLake*(1.-smoothstep(16.,21.,far))*smoothstep(1.2,2.4,far);
    // 樹林和水邊的螢火較多較亮
    float damp=max(mWood(at),mLake);
    if(cell.w>2.5) show=damp*smoothstep(.55,.95,mLamp)*(1.-smoothstep(16.,21.,far))*smoothstep(1.5,3.,far)*smoothstep(.02,.15,g.g);
    float night=smoothstep(.55,.95,mLamp), bob=sin(mTime*(1.3+cell.z)+cell.z*70.);
    vec3 gPos=vec3(at.x,max(g.r,fly*FAR_WATER)+.45+.55*g.b+.45*cell.z+.22*bob,at.y);
    float flap=fly>.5?.12+.22*sin(mTime*60.+cell.z*20.):moth>.5?.25+1.05*abs(sin(mTime*(9.+4.*cell.z)+cell.z*20.)):.5, turn=mTime*.4*(cell.z-.3)+cell.z*40.;
    float size=(fly>.5?mix(.075,.040,night):moth>.5?mix(.055,.045,night):mix(.012,.034,night))*show*mix(1.,1.6,night*damp);
    vec3 way=vec3(cos(turn),0.,sin(turn)), side=vec3(-way.z,0.,way.x)*cos(flap)*position.y+vec3(0.,abs(position.y)*sin(flap),0.);
    // 翅膀和身體。蝴蝶和草絮沒有獨立的身體
    float along=position.z>.5?position.x*fly:position.x*mix(1.,.42,fly*(1.-night)), body=position.z*fly;
    gPos+=(way*along+(body>.5?vec3(-way.z,0.,way.x)*position.y:side*(1.-position.z)))*size; vec3 objectNormal=vec3(0.,1.,0.);
    vec3 wing=cell.z<.35?vec3(.95,.93,.86):cell.z<.7?vec3(.96,.74,.16):vec3(.42,.62,.95);
    vTint=mix(moth>.5?wing*mix(.45,1.,min(1.,abs(position.y)*1.6)):vec3(.95),vec3(1.),night);
    if(fly>.5) vTint=mix(position.z>.5?(cell.z<.5?vec3(.03,.36,.62):vec3(.70,.12,.05)):vec3(.72,.86,.90),vec3(1.),night);
    vGlow=night*(.35+.65*smoothstep(-.2,.9,sin(mTime*(.7+cell.z*.8)+cell.z*90.)));`;

  function material(name, body, glow) {
    const m = new THREE.MeshLambertMaterial({ side:THREE.DoubleSide });
    m.name = 'meadow-' + name;
    m.customProgramCacheKey = () => 'meadow-' + name;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared);
      const extra = name === 'blade' ? 'attribute vec3 lean;' : name === 'flower' || name === 'fern' ? 'attribute vec3 part;' : 'varying float vGlow;';
      s.vertexShader = head + extra + "\n" + s.vertexShader.replace('#include <beginnormal_vertex>', body).replace('#include <begin_vertex>', 'vec3 transformed=gPos;');
      // 葉片兩面都用朝上的柔和法線，背面不會變黑
      s.fragmentShader = `varying vec3 vTint; ${glow ? 'varying float vGlow;' : ''}\n` + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb*=vTint;')
        .replace('#include <emissivemap_fragment>', glow ? 'totalEmissiveRadiance+=vec3(1.,.44,.12)*vGlow*3.2;' : '');
    };
    return m;
  }
  const wings = shape({ position:[[-.5, 0, 0, .1, 1, 0, .75, .75, 0, .5, 0, 0, .1, -1, 0, .75, -.75, 0, -1.5, -.05, 1, -1.5, .05, 1, .5, -.09, 1, .5, .09, 1], 3], seed:[new Array(40).fill(0), 4] }, [0, 1, 3, 1, 2, 3, 0, 3, 4, 4, 3, 5, 6, 7, 8, 8, 7, 9]);

  // 蕨：每株五片拱形的葉，兩側為鋸齒小葉。position 為沿葉比例、左右、次序；part 為葉的方向和長短
  function fernShape(count) {
    const pos = [], seed = [], part = [], index = [], rand = randomizer(97);
    for (let n = 0; n < count; n++) {
      const own = [rand(), rand(), rand(), rand()];
      for (let k = 0; k < 5; k++) {
        const angle = (k + .35 * rand()) / 5 * PI * 2, long = .75 + .4 * rand();
        const put = (u, v) => { pos.push(u, v, (n + .5) / count); seed.push(...own); part.push(angle, long, 0); return pos.length / 3 - 1; };
        for (let q = 0; q < 5; q++) {
          const a = .12 + q * .175, wide = [.20, .27, .24, .17, .09][q], root = put(a, 0), next = put(a + .175, 0);
          for (const side of [-1, 1]) index.push(root, next, put(a + .15, side * wide));
        }
      }
    }
    return shape({ position:[pos, 3], seed:[seed, 4], part:[part, 3] }, index);
  }
  const fern = `
    vec2 at=mPlace(seed.xy); vec4 g=mGround(at); vec3 up=mUp(at,g.r); vec4 tone=textureLod(mTone,at/${SPAN}.,0.); vec3 soil=tone.rgb*tone.rgb;
    float far=distance(mEye,vec3(at.x,g.r,at.y)), patch_=.5+.5*sin(at.x*.19+1.8*sin(at.y*.11))*sin(at.y*.17+1.3*sin(at.x*.13));
    float live=smoothstep(.10,.30,g.g)*smoothstep(position.z*.7,position.z*.7+.16,patch_)*(1.-smoothstep(24.,42.,far+seed.z*8.))*mWood(at)*mGrow()*smoothstep(.5,1.2,far);
    float turn=part.x+seed.z*6.283, u=position.x, r=(.42+.42*seed.w)*part.y*live;
    vec3 ray=vec3(cos(turn),0.,sin(turn)), aside=vec3(-ray.z,0.,ray.x);
    float sway=.03*sin(mTime*1.7+seed.w*20.+part.x)*u+.05*mGust(at)*u;
    vec3 gPos=vec3(at.x,g.r-.02,at.y)+ray*r*u*(1.-.12*u)+aside*(position.y*r*.9+sway*r)+vec3(0.,r*(1.25*u-1.05*u*u-abs(position.y)*.22),0.);
    vec3 objectNormal=normalize(up+ray*(.6*u-.25)+aside*position.y);
    vTint=mix(soil*vec3(.34,.62,.42),mix(vec3(.13,.30,.055),vec3(.27,.42,.09),seed.z),.35+.65*u)*(.8+.7*abs(position.y));
    vTint=mix(vTint,soil,.6*smoothstep(18.,40.,far));`;

  // 花田的底色，供遠看。一次繪製，貼著地面
  function sheet() {
    const ground = useGround(kit), pos = [], normal = [], show = [], index = [], n = new THREE.Vector3(), GRID = 6;
    for (const [k, f] of BEDS.entries()) {
      const half = Math.max(f.a, f.b) * 1.2, m = Math.ceil(half * 2 / GRID), base = pos.length / 3;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const x = f.x - half + i * GRID, z = f.z - half + j * GRID; pos.push(x, kit.height(x, z) + .10, z); kit.terrain.normal(x, z, n); normal.push(n.x, n.y, n.z); show.push(Math.min(1, Math.max(0, (kit.terrain.roadAll(x, z) - 4.5) / 4))); }
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const a = base + j * (m + 1) + i, x = f.x - half + i * GRID, z = f.z - half + j * GRID;
        if ([0, GRID].some(u => [0, GRID].some(v => bed(k, x + u, z + v) > 0))) index.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geometry.setAttribute('show', new THREE.Float32BufferAttribute(show, 1)); geometry.setIndex(index);
    const m = new THREE.MeshLambertMaterial({ transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8 });
    m.name = 'meadow-sheet';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, ground.uniforms);
      s.vertexShader = 'varying vec3 bedPos; varying float bedShow; attribute float show;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbedPos=position; bedShow=show;');
      s.fragmentShader = 'varying vec3 bedPos; varying float bedShow;\n' + s.fragmentShader.replace('#include <common>', `#include <common>\n${ground.glsl}\n${BED_GLSL}`).replace('#include <color_fragment>', `
        vec3 beds=bedAt(bedPos.xz); vec4 soil=groundColour(bedPos.xz);
        float speck=texture2D(gr_Noise,bedPos.xz/21.).b*.5+texture2D(gr_Noise,bedPos.zx/6.7).g*.5, far=distance(cameraPosition,bedPos);
        vec3 tint=mix(mix(vec3(.24,.17,.46),vec3(.66,.075,.035),smoothstep(-.25,.25,beds.z)),vec3(.74,.77,.66),step(beds.x,beds.y));
        diffuseColor=vec4(mix(soil.rgb,tint,.55+.45*speck),max(beds.x,beds.y)*bedShow*smoothstep(.15,.8,soil.a)*smoothstep(.12,.62,speck+.12)*mix(.10,.80,smoothstep(18.,75.,far)));`);
    };
    const mesh = new THREE.Mesh(geometry, m); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'meadow-sheet';
    return mesh;
  }
  return { shared, BLADES, FLOWERS, bladeShape, flowerShape, fernShape, wings, sheet, fern:material('fern', fern), blade:material('blade', grass), flower:material('flower', flower), mote:material('mote', mote, true) };
}
